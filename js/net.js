/* 香山登顶记 3D — 联机客户端（SSE，每房间最多 500 人同时在线）与离线 23 位随机昵称生肖队友模拟（连同玩家共 24 人） */
(function (global) {
  'use strict';

  var MAX_PLAYERS = 500;
  var DEFAULT_ROOM = 'DUST2';
  var DEFAULT_NAME = '登山小白';

  var room = '', selfId = '', online = false, es = null;
  var listeners = {};
  var players = [];
  var lastStatePush = 0;

  // 23 位组队生肖队友的随机昵称池（每局随机抽取 23 个，不重复）
  var AI_NAMES = [
    '山野清风', '云海漫步', '松间小鹿', '背包客阿杰', '晨雾行者', '石阶小跳蛙', '红叶信使', '雪线向导',
    '峰顶等风', '苔藓小径', '溪畔听松', '岩羊轻步', '竹影行者', '越野小满', '拾光旅人', '野径琴声',
    '云端漫步', '林间小鹿', '风铃旅人', '月下登山客', '草甸牧云', '山雀与风', '石上清泉', '北纬行者',
    '徒步阿木', '小满上山', '鹿鸣山涧', '雾里看松', '雪松旅人', '快乐登山家', '山腰烤肠王', '冲锋小分队',
    '慢慢爬的蜗牛', '野花收集者', '指南针小北', '松果收藏家', '清晨第一缕', '落日山脊线', '溪谷踏歌', '背包里的猫',
    '板栗小松鼠', '观云小站', '拾级而上', '山风快递员', '不迷路小羊', '峰回路转'
  ];
  var COMPANION_COUNT = 23; // 组队生肖队友数量（加上玩家共 24 人）
  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function on(evt, fn) {
    (listeners[evt] = listeners[evt] || []).push(fn);
  }
  function emit(evt, data) {
    (listeners[evt] || []).forEach(function (fn) {
      try { fn(data); } catch (e) { console.warn(e); }
    });
  }

  function post(path, body) {
    return fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) {
      return r.json().then(function (j) { return { status: r.status, data: j }; });
    });
  }

  function probe() {
    if (typeof fetch !== 'function') return Promise.resolve(false);
    var timer = null;
    return Promise.race([
      fetch('/api/ping').then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { return !!(j && j.ok); }).catch(function () { return false; }),
      new Promise(function (resolve) {
        timer = setTimeout(function () { resolve(false); }, 900);
      })
    ]).then(function (ok) { clearTimeout(timer); return ok; });
  }

  function handleSnapshot(data) {
    players = data.players || [];
    emit('players', players);
    if (data.disaster) emit('disaster', data.disaster);
  }

  function join(cfg) {
    cfg = cfg || {};
    return post('/api/join', {
      room: cfg.room || DEFAULT_ROOM,
      name: cfg.name || DEFAULT_NAME,
      zodiacId: cfg.zodiacId || 'rat',
      kitId: cfg.kitId || 'balanced',
      mountainId: cfg.mountainId || 'xiangshan'
    }).then(function (res) {
      if (res.status !== 200 || !res.data.ok) {
        return { ok: false, error: res.data.error || '加入失败' };
      }
      online = true;
      selfId = res.data.id;
      room = res.data.room;
      players = res.data.players || [];
      if (typeof EventSource === 'function') {
        if (es) es.close();
        es = new EventSource('/api/stream?room=' + encodeURIComponent(room) + '&id=' + encodeURIComponent(selfId));
        es.addEventListener('players', function (e) { handleSnapshot(JSON.parse(e.data)); });
        es.addEventListener('disaster', function (e) {
          var d = e.data === 'null' ? null : JSON.parse(e.data);
          emit('disaster', d);
        });
        es.addEventListener('chat', function (e) { emit('chat', JSON.parse(e.data)); });
        es.addEventListener('notice', function (e) { emit('notice', JSON.parse(e.data)); });
      }
      emit('status', { online: true, room: room, id: selfId });
      return { ok: true, id: selfId, room: room, players: players, maxPlayers: res.data.maxPlayers || MAX_PLAYERS, disaster: res.data.disaster };
    }).catch(function () {
      return { ok: false, error: '无法连接联机服务器' };
    });
  }

  function sync(state, force) {
    if (!online || !state) return;
    var t = Date.now();
    if (!force && t - lastStatePush < 250) return;
    lastStatePush = t;
    post('/api/state', {
      room: room, id: selfId,
      progress: state.progress, stamina: Math.round(state.stamina),
      water: Math.round(state.water), morale: Math.round(state.morale),
      status: state.status, inSafeHouse: state.inSafeHouse || null,
      ended: state.ended, outcome: state.outcome, downed: !!state.downed,
      failReason: state.failReason || state.fatalReason || '',
      minutes: Math.round(state.minutes || 0),
      score: state.score !== undefined ? state.score : (state.outcome === 'summit' ? 100 : Math.round(state.progress)),
      zodiacId: state.zodiacId, name: state.playerName,
      mountainId: state.mountainId || 'xiangshan'
    }).catch(function () { /* 短暂断线忽略 */ });
  }

  function triggerDisaster(disasterId, stepsLeft) {
    if (!online) return;
    post('/api/disaster', { room: room, id: selfId, action: 'trigger', disasterId: disasterId, stepsLeft: stepsLeft })
      .catch(function () {});
  }
  function clearDisaster() {
    if (!online) return;
    post('/api/disaster', { room: room, id: selfId, action: 'clear' }).catch(function () {});
  }
  function sendChat(type, text) {
    if (!online) return;
    post('/api/chat', { room: room, id: selfId, type: type, text: text }).catch(function () {});
  }
  function leave() {
    if (online) post('/api/leave', { room: room, id: selfId }).catch(function () {});
    if (es) { es.close(); es = null; }
    online = false; selfId = ''; players = [];
    emit('status', { online: false });
  }

  // 离线模式：23 位组队生肖队友同行（连同玩家共 24 人）；昵称每局从昵称池随机抽取，生肖随机（12 生肖至少各 1 位）
  // 规则：每局必抽 1 位生肖在中途倒地（歇几回合再爬起），并在终点前随机抽 2 位生肖倒地（一直躺在冲顶路旁）
  var companions = [];
  var offlinePlan = null;
  function startOfflineCompanions(myZodiacId, mountainId) {
    var Z = global.XS_ZODIAC;
    companions = [];
    var zids = Z.ZODIACS.map(function (z) { return z.id; });
    var zodiacPool = zids.slice();
    while (zodiacPool.length < COMPANION_COUNT) zodiacPool.push(zids[Math.floor(Math.random() * zids.length)]);
    shuffle(zodiacPool);
    var namePool = shuffle(AI_NAMES.slice());
    var used = {};
    for (var idx = 0; idx < COMPANION_COUNT; idx++) {
      var nm = namePool[idx % namePool.length];
      if (used[nm]) nm = nm + (idx + 1);
      used[nm] = true;
      var zid = zodiacPool[idx];
      var pace = 0.62 + (idx % 5) * 0.14;
      companions.push({
        id: 'ai_' + idx + '_' + zid,
        name: nm,
        zodiacId: zid,
        mountainId: mountainId || (global.XS_DATA && global.XS_DATA.current && global.XS_DATA.current().id) || 'xiangshan',
        progress: 0, // 与玩家统一起跑线：所有生肖都从山脚 0% 出发
        stamina: 100,
        water: 100,
        morale: 100,
        pace: pace,
        inSafeHouse: null,
        ended: false,
        downed: false,
        downTicks: 0,
        downHold: false,
        downReason: '',
        online: true
      });
    }
    // 预先随机抽取：第 1 位「中途必倒」，第 2、3 位「终点前随机倒地」
    var ids = companions.map(function (c) { return c.id; });
    for (var i = ids.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = ids[i]; ids[i] = ids[j]; ids[j] = tmp;
    }
    offlinePlan = {
      ticks: 0,
      midId: ids[0] || '',
      midDone: false,
      lateIds: [ids[1] || '', ids[2] || ''].filter(Boolean),
      lateDone: false
    };
    emit('players', getPlayers());
    return companions;
  }

  function forceDown(c, ticks, hold, reason) {
    if (!c || c.ended) return;
    c.downed = true;
    c.downTicks = ticks;
    c.downHold = !!hold;
    c.downReason = reason || '';
    c.inSafeHouse = null;
  }

  function tickOfflineCompanions(playerProgress, disasterId) {
    var D = global.XS_DATA;
    var houses = D.SAFE_HOUSES || [];
    if (offlinePlan) offlinePlan.ticks = (offlinePlan.ticks || 0) + 1;
    companions.forEach(function (c, i) {
      if (c.ended) return;
      // 倒地休息中：停在原地侧躺，缓慢回体力；mid 过几回合爬起，终点前倒下的 2 位保持躺到本局结束
      if (c.downed) {
        if (c.downHold) {
          c.stamina = Math.min(100, c.stamina + 4);
          c.inSafeHouse = null;
          return;
        }
        c.downTicks = (c.downTicks || 0) - 1;
        c.stamina = Math.min(100, c.stamina + 7);
        c.inSafeHouse = null;
        if (c.downTicks <= 0) {
          c.downed = false;
          c.downHold = false;
          c.stamina = Math.max(c.stamina, 36);
        }
        return;
      }
      if (playerProgress - c.progress > 22) c.progress = Math.min(playerProgress - 6, c.progress + 8);
      if (Math.random() < c.pace) {
        var step = 4 + Math.floor(Math.random() * 8);
        c.progress = Math.min(100, c.progress + step);
        c.stamina = Math.max(4, c.stamina - (disasterId ? 9 : 4) - (i % 3));
        c.water = Math.max(15, c.water - (disasterId ? 5 : 2));
        c.morale = Math.max(20, c.morale - (disasterId ? 4 : 0) + (Math.random() < 0.35 ? 2 : 0));
      }
      c.inSafeHouse = null;
      for (var h = 0; h < houses.length; h++) {
        if (Math.abs(c.progress - houses[h].progress) <= houses[h].range && Math.random() < 0.45) {
          c.inSafeHouse = houses[h].name;
          c.stamina = Math.min(100, c.stamina + 14);
          break;
        }
      }
      if (disasterId && Math.random() < 0.18) c.stamina = Math.max(4, c.stamina - 6);
      // 体力见底、遇灾害硬撑，或山道上不小心崴脚：可能随机倒地歇一会儿（不抢「必倒」名额）
      if (!c.inSafeHouse && c.progress > 8 && c.progress < 88) {
        var downChance = c.stamina <= 30 ? 0.42 : (disasterId && c.stamina <= 52 ? 0.35 : 0.055);
        if (Math.random() < downChance) forceDown(c, 2 + (i % 2), false, '体力不支倒地');
      }
      // 终点前还有 2 位生肖要倒地：伙伴先在山顶下等候，不抢在剧情前冲线
      if (offlinePlan && !offlinePlan.lateDone && c.progress >= 92) c.progress = 92;
      if (c.progress >= 100) { c.ended = true; c.outcome = 'summit'; }
    });

    if (offlinePlan) {
      // 必倒 1：玩家走到约三分之一山道后，指定生肖一定倒地歇息（约 3 个回合后自己爬起）
      var mid = null, lateA = null, lateB = null;
      companions.forEach(function (c) {
        if (c.id === offlinePlan.midId) mid = c;
        if (c.id === offlinePlan.lateIds[0]) lateA = c;
        if (c.id === offlinePlan.lateIds[1]) lateB = c;
      });
      if (!offlinePlan.midDone && mid && playerProgress >= 28 && playerProgress < 96) {
        if (mid.progress >= 97) mid.progress = 95;
        forceDown(mid, 3, false, '半山体力不支倒地，歇一会儿再爬起');
        offlinePlan.midDone = true;
      }
      // 终点前随机 2 位：玩家进度到 78% 以上（或伙伴已到冲顶前）时同时倒下，一直躺到本局结束
      if (!offlinePlan.lateDone && playerProgress >= 78) {
        [lateA, lateB].forEach(function (c) {
          if (c && !c.ended) {
            if (c.progress > 96) c.progress = 96;
            forceDown(c, 99, true, '冲顶前体力不支倒地');
          }
        });
        offlinePlan.lateDone = true;
      }
    }
    var list = getPlayers();
    emit('players', list);
    return list;
  }

  function getOfflinePlan() { return offlinePlan; }

  // 存档用：导出 / 恢复离线 12 生肖同伴与「必倒」计划快照
  function exportOfflineState() {
    if (online) return null;
    if (!companions || !companions.length) return null;
    return {
      companions: companions.map(function (c) { return Object.assign({}, c); }),
      offlinePlan: offlinePlan ? {
        ticks: offlinePlan.ticks || 0,
        midId: offlinePlan.midId || '',
        midDone: !!offlinePlan.midDone,
        lateIds: (offlinePlan.lateIds || []).slice(),
        lateDone: !!offlinePlan.lateDone
      } : null
    };
  }

  function importOfflineState(snap) {
    if (!snap || !snap.companions || !snap.companions.length) return false;
    companions = snap.companions.map(function (c) { return Object.assign({}, c); });
    offlinePlan = snap.offlinePlan ? {
      ticks: snap.offlinePlan.ticks || 0,
      midId: snap.offlinePlan.midId || '',
      midDone: !!snap.offlinePlan.midDone,
      lateIds: (snap.offlinePlan.lateIds || []).slice(),
      lateDone: !!snap.offlinePlan.lateDone
    } : null;
    emit('players', getPlayers());
    return true;
  }

  function getPlayers() {
    if (online) return players;
    return companions;
  }

  function getTeammatesInHouse(houseName) {
    return getPlayers().filter(function (p) { return p.inSafeHouse === houseName && p.id !== selfId; }).length;
  }

  global.XS_NET = {
    MAX_PLAYERS: MAX_PLAYERS,
    COMPANION_COUNT: COMPANION_COUNT,
    AI_NAMES: AI_NAMES,
    DEFAULT_ROOM: DEFAULT_ROOM,
    DEFAULT_NAME: DEFAULT_NAME,
    probe: probe,
    join: join,
    on: on,
    sync: sync,
    triggerDisaster: triggerDisaster,
    clearDisaster: clearDisaster,
    sendChat: sendChat,
    leave: leave,
    isOnline: function () { return online; },
    getRoom: function () { return room || '离线同行'; },
    getId: function () { return selfId; },
    getPlayers: getPlayers,
    getTeammatesInHouse: getTeammatesInHouse,
    startOfflineCompanions: startOfflineCompanions,
    tickOfflineCompanions: tickOfflineCompanions,
    getOfflinePlan: getOfflinePlan,
    exportOfflineState: exportOfflineState,
    importOfflineState: importOfflineState
  };
})(window);
