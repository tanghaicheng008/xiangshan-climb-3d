/* 香山登顶记 3D — 12 人联机客户端（SSE）与离线 12 生肖同伴模拟 */
(function (global) {
  'use strict';

  var room = '', selfId = '', online = false, es = null;
  var listeners = {};
  var players = [];
  var lastStatePush = 0;

  var AI_NAMES = {
    rat: '机灵阿鼠', ox: '稳山老牛', tiger: '山林小虎', rabbit: '蹦蹦阿兔',
    dragon: '云游小龙', snake: '青谷小蛇', horse: '追风阿马', goat: '温绵小羊',
    monkey: '顽皮阿猴', rooster: '报晓小鸡', dog: '忠伴阿犬', pig: '乐天福猪'
  };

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
      room: cfg.room || 'XIANGSHAN',
      name: cfg.name || '香山旅人',
      zodiacId: cfg.zodiacId || 'tiger',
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
      return { ok: true, id: selfId, room: room, players: players, disaster: res.data.disaster };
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
      ended: state.ended, outcome: state.outcome,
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

  // 离线模式：12 生肖全员同行，自动补足 11 位卡通 AI 队友
  var companions = [];
  function startOfflineCompanions(myZodiacId, mountainId) {
    var Z = global.XS_ZODIAC;
    companions = [];
    Z.ZODIACS.forEach(function (z, idx) {
      if (z.id === myZodiacId) return;
      var pace = 0.72 + (idx % 5) * 0.14;
      companions.push({
        id: 'ai_' + z.id,
        name: AI_NAMES[z.id] || z.name,
        zodiacId: z.id,
        mountainId: mountainId || (global.XS_DATA && global.XS_DATA.current && global.XS_DATA.current().id) || 'xiangshan',
        progress: 0,
        stamina: 100,
        water: 100,
        morale: 100,
        pace: pace,
        inSafeHouse: null,
        ended: false,
        online: true
      });
    });
    emit('players', getPlayers());
    return companions;
  }

  function tickOfflineCompanions(playerProgress, disasterId) {
    var D = global.XS_DATA;
    var houses = D.SAFE_HOUSES || [];
    companions.forEach(function (c, i) {
      if (c.ended) return;
      if (playerProgress - c.progress > 22) c.progress = Math.min(playerProgress - 6, c.progress + 8);
      if (Math.random() < c.pace) {
        var step = 4 + Math.floor(Math.random() * 8);
        c.progress = Math.min(100, c.progress + step);
        c.stamina = Math.max(12, c.stamina - (disasterId ? 8 : 3) - (i % 3));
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
      if (disasterId && Math.random() < 0.18) c.stamina = Math.max(10, c.stamina - 6);
      if (c.progress >= 100) { c.ended = true; c.outcome = 'summit'; }
    });
    var list = getPlayers();
    emit('players', list);
    return list;
  }

  function getPlayers() {
    if (online) return players;
    return companions;
  }

  function getTeammatesInHouse(houseName) {
    return getPlayers().filter(function (p) { return p.inSafeHouse === houseName && p.id !== selfId; }).length;
  }

  global.XS_NET = {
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
    tickOfflineCompanions: tickOfflineCompanions
  };
})(window);
