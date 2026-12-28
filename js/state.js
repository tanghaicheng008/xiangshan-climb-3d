/* 香山登顶记 — 游戏状态与工具函数 */
(function (global) {
  'use strict';

  var D = global.XS_DATA;
  var C = D.CONFIG;

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function round1(v) {
    return Math.round(v * 10) / 10;
  }

  function createState(kitId, zodiacId, playerName, isOnline, mountainId) {
    var mountain = D.current ? D.current() : null;
    if (mountainId && mountain && mountain.id !== mountainId) mountain = D.setMountain(mountainId);
    var kit = D.KITS.filter(function (k) { return k.id === kitId; })[0] || D.KITS[1];
    var zodiac = global.XS_ZODIAC ? global.XS_ZODIAC.byId(zodiacId || 'tiger') : null;
    var b = zodiac ? zodiac.bonus : {};
    var startMorale = clamp(kit.startStats.morale + (b.startMorale || 0) + (b.moraleBonus || 0), 0, C.maxStat);
    // 3% 概率在山腰随机出现「美食嘉年华」：按 F 进入，体力 / 水分 / 兴致全满
    var carnival = null;
    if (global.Math.random() < (C.carnivalChance !== undefined ? C.carnivalChance : 0.03)) {
      var spots = C.carnivalSpots || ['山腰美食嘉年华'];
      var houses = D.SAFE_HOUSES || [];
      var cands = [34, 38, 42, 46, 50, 54, 58, 62, 66, 70];
      cands = cands.filter(function (p) {
        for (var i = 0; i < houses.length; i++) if (Math.abs(p - houses[i].progress) <= 8) return false;
        return true;
      });
      if (!cands.length) cands = [44, 62];
      var cp = cands[Math.floor(global.Math.random() * cands.length)];
      carnival = {
        progress: cp,
        name: spots[Math.floor(global.Math.random() * spots.length)],
        icon: '🎪'
      };
    }
    var isGm = !!(zodiac && zodiac.gm);
    return {
      mountainId: mountain ? mountain.id : 'xiangshan',
      mountainName: mountain ? mountain.name : '香山',
      kitId: kit.id,
      kitName: kit.name,
      zodiacId: zodiac ? zodiac.id : 'tiger',
      zodiacName: zodiac ? zodiac.name : '山林虎',
      gm: isGm,                  // GM 账号：全参数全满、无视灾害、体力 / 水分 / 时间锁定、免费直接上缆车
      playerName: isGm ? 'GM 管理员' : (playerName || '登山者'),
      online: !!isOnline,
      progress: 0,
      stamina: isGm ? C.maxStat : kit.startStats.stamina,
      water: isGm ? C.maxStat : kit.startStats.water,
      morale: isGm ? C.maxStat : startMorale,
      merit: isGm ? 999 : 0,
      minutes: 0,
      weather: 'cloudy',
      steps: 0,
      walkSteps: 0,             // 已完成的行走步数（不含原地休整）：走满 5 步后才弹出难度选择
      difficulty: 'normal',     // easy | normal | hell（选择前按 normal 计费）
      difficultyChosen: isGm,   // 是否已经在弹窗里选择了难度（GM 无需选择难度）
      restUsed: 0,              // 本局已用「原地休整」次数（上限由每座山的 restLimit 决定）
      cableUsed: false,         // 本局是否已乘坐过缆车（普通玩家每局 1 次，GM 不限）
      cableOpen: isGm ? true : (global.Math.random() < (C.cableOpenChance !== undefined ? C.cableOpenChance : 0.2)), // 本局索道是否随机开放（20%）
      reviveUsed: false,        // 本局是否已用金币免死（每局限 1 次）
      supplies: isGm ? { water: 99, snack: 99, tea: 99, bandage: 99 } : Object.assign({}, kit.supplies),
      status: { injured: false },
      disaster: null,           // { id, stepsLeft }
      lastDisasterStep: -99,
      visitedHouses: {},        // 已使用过完整补给的安全屋
      closedHouses: {},         // 今日「不开门」的补给站（每站第一次上门 50% 概率关门）
      carnival: carnival,       // 3% 概率出现的美食嘉年华 { progress, name }
      carnivalUsed: false,      // 本局是否已进入嘉年华
      groupBonus: false,        // 安全屋与队友结伴，下一次推进减耗
      log: [],
      recentEvents: [],
      seenForks: {},
      ended: false,
      outcome: null,
      fatalOutcome: null,
      fatalReason: '',
      realStartMs: Date.now ? Date.now() : 0
    };
  }

  function getZodiacBonus(state) {
    if (!global.XS_ZODIAC || !state) return {};
    return global.XS_ZODIAC.byId(state.zodiacId).bonus || {};
  }

  // 当前是否处在某处安全屋范围内
  function nearSafeHouse(progress) {
    var houses = D.SAFE_HOUSES || [];
    for (var i = 0; i < houses.length; i++) {
      if (Math.abs(progress - houses[i].progress) <= houses[i].range) return houses[i];
    }
    return null;
  }

  // 当前是否走到美食嘉年华附近（±6% 可进入）
  function nearCarnival(state) {
    if (!state || !state.carnival || state.carnivalUsed) return null;
    if (Math.abs(state.progress - state.carnival.progress) <= 6) return state.carnival;
    return null;
  }

  // 本山「原地休整」次数上限（按山道长短设定）与剩余次数
  function restLimitOf(state) {
    var m = D.current ? D.current() : null;
    return m && m.restLimit !== undefined ? m.restLimit : 0;
  }
  function restsLeft(state) {
    if (!state) return 0;
    return Math.max(0, restLimitOf(state) - (state.restUsed || 0));
  }

  function disasterById(id) {
    var list = D.DISASTERS || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  // 当前所处的路线段（两个地标之间）
  function currentSegment(state) {
    var route = D.ROUTE;
    for (var i = 0; i < route.length - 1; i++) {
      if (state.progress < route[i + 1].progress) return { index: i, from: route[i], to: route[i + 1] };
    }
    return { index: route.length - 2, from: route[route.length - 2], to: route[route.length - 1] };
  }

  // 到达过的最后一个地标
  function currentNode(state) {
    var route = D.ROUTE;
    var found = route[0];
    for (var i = 0; i < route.length; i++) {
      if (state.progress >= route[i].progress) found = route[i];
    }
    return found;
  }

  function altitudeAt(progress) {
    var route = D.ROUTE;
    var p = clamp(progress, 0, 100);
    for (var i = 0; i < route.length - 1; i++) {
      if (p <= route[i + 1].progress) {
        var t = (p - route[i].progress) / (route[i + 1].progress - route[i].progress);
        return Math.round(route[i].altitude + (route[i + 1].altitude - route[i].altitude) * t);
      }
    }
    return route[route.length - 1].altitude;
  }

  function clockText(minutes) {
    var total = C.startHour * 60 + Math.round(minutes);
    var h = Math.floor(total / 60);
    var m = total % 60;
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  function addLog(state, text, kind) {
    state.log.unshift({ text: text, kind: kind || 'normal', time: clockText(state.minutes) });
    if (state.log.length > 30) state.log.length = 30;
  }

  function keyFor(mountainId) {
    return D.storageKeyFor ? D.storageKeyFor(mountainId || (D.current && D.current().id)) : C.storageKey;
  }

  function loadRecord(mountainId) {
    try {
      var raw = global.localStorage.getItem(keyFor(mountainId));
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveRecord(result, mountainId) {
    var key = keyFor(mountainId || (result && result.mountainId));
    var rec = loadRecord(mountainId || (result && result.mountainId)) ||
      { runs: 0, summits: 0, best: null, bestTime: null, history: [] };
    rec.runs += 1;
    rec.history = rec.history || [];
    rec.history.unshift({
      at: (Date && Date.now ? new Date().toISOString().slice(0, 10) : ''),
      outcome: result.outcome,
      score: result.score,
      grade: result.grade,
      minutes: result.minutes,
      rank: result.rank || 0,
      rankTotal: result.rankTotal || 12,
      zodiacName: result.zodiacName,
      failReason: result.failReason || ''
    });
    if (rec.history.length > 12) rec.history.length = 12;
    if (result.outcome === 'summit') {
      rec.summits += 1;
      if (!rec.best || result.score > rec.best.score ||
        (result.score === rec.best.score && result.minutes < rec.best.minutes)) {
        rec.best = {
          score: result.score,
          grade: result.grade,
          minutes: result.minutes,
          rank: result.rank,
          rankTotal: result.rankTotal,
          clock: result.clock,
          merit: result.merit,
          kitName: result.kitName
        };
      }
      if (!rec.bestTime || result.minutes < rec.bestTime.minutes) {
        rec.bestTime = {
          minutes: result.minutes,
          score: result.score,
          grade: result.grade,
          rank: result.rank,
          clock: result.clock
        };
      }
    }
    try {
      global.localStorage.setItem(key, JSON.stringify(rec));
    } catch (e) { /* 隐私模式下忽略存储失败 */ }
    return rec;
  }

  var SAVE_KEY = 'bj_climb_save_v1';
  var COINS_KEY = 'bj_climb_coins_v1';

  // 金币（全局持久化，不随单局结束清空）：每通关一次 +1，可用于免死一次或乘缆车
  function loadCoins() {
    try {
      var v = parseInt(global.localStorage.getItem(COINS_KEY), 10);
      return (isNaN(v) || v < 0) ? 0 : v;
    } catch (e) { return 0; }
  }
  function saveCoins(n) {
    n = Math.max(0, Math.floor(Number(n) || 0));
    try { global.localStorage.setItem(COINS_KEY, String(n)); } catch (e) { /* 隐私模式忽略 */ }
    return n;
  }
  function addCoins(n) { return saveCoins(loadCoins() + (Number(n) || 0)); }
  function spendCoins(n) {
    var c = loadCoins();
    if (c < n) return false;
    saveCoins(c - n);
    return true;
  }

  function normalizeState(s) {
    if (!s) return s;
    if (!s.difficulty) s.difficulty = 'normal';
    if (s.difficultyChosen === undefined) s.difficultyChosen = false;
    if (s.walkSteps === undefined) s.walkSteps = 0;
    if (s.cableUsed === undefined) s.cableUsed = false;
    if (s.cableOpen === undefined) s.cableOpen = true;
    if (s.reviveUsed === undefined) s.reviveUsed = false;
    if (s.gm === undefined) s.gm = s.zodiacId === 'gm';
    if (!s.closedHouses) s.closedHouses = {};
    if (!s.visitedHouses) s.visitedHouses = {};
    if (!s.seenForks) s.seenForks = {};
    if (!s.log) s.log = [];
    if (!s.recentEvents) s.recentEvents = [];
    if (!s.status) s.status = { injured: false };
    if (!s.supplies) s.supplies = { water: 0, snack: 0, tea: 0, bandage: 0 };
    return s;
  }

  // 自动存档：保存当前局状态与离线 12 生肖同伴快照（联机局返回 null，恢复时改用离线同伴）
  function saveGame(state, offline) {
    if (!state || state.ended) return false;
    try {
      global.localStorage.setItem(SAVE_KEY, JSON.stringify({
        v: 1,
        at: (typeof Date !== 'undefined' && Date.now) ? Date.now() : 0,
        state: state,
        offline: offline || null
      }));
      return true;
    } catch (e) {
      return false;
    }
  }

  function loadGame() {
    try {
      var raw = global.localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      var p = JSON.parse(raw);
      if (!p || p.v !== 1 || !p.state || p.state.ended) return null;
      if (!p.state.mountainId) return null;
      if (global.XS_MOUNTAINS) {
        var mm = global.XS_MOUNTAINS.byId(p.state.mountainId);
        if (!mm || mm.id !== p.state.mountainId) return null;
      }
      normalizeState(p.state);
      return p;
    } catch (e) {
      return null;
    }
  }

  function clearGame() {
    try { global.localStorage.removeItem(SAVE_KEY); } catch (e) { /* 隐私模式忽略 */ }
  }

  function landmarkByProgress(p) {
    var route = D.ROUTE;
    for (var i = 0; i < route.length; i++) if (route[i].progress === p) return route[i];
    return null;
  }

  global.XS_STATE = {
    clamp: clamp,
    round1: round1,
    createState: createState,
    landmarkByProgress: landmarkByProgress,
    getZodiacBonus: getZodiacBonus,
    nearSafeHouse: nearSafeHouse,
    nearCarnival: nearCarnival,
    restLimitOf: restLimitOf,
    restsLeft: restsLeft,
    disasterById: disasterById,
    currentSegment: currentSegment,
    currentNode: currentNode,
    altitudeAt: altitudeAt,
    clockText: clockText,
    addLog: addLog,
    loadRecord: loadRecord,
    saveRecord: saveRecord,
    saveGame: saveGame,
    loadGame: loadGame,
    clearGame: clearGame,
    normalizeState: normalizeState,
    SAVE_KEY: SAVE_KEY,
    COINS_KEY: COINS_KEY,
    loadCoins: loadCoins,
    saveCoins: saveCoins,
    addCoins: addCoins,
    spendCoins: spendCoins
  };
})(window);
