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
    return {
      mountainId: mountain ? mountain.id : 'xiangshan',
      mountainName: mountain ? mountain.name : '香山',
      kitId: kit.id,
      kitName: kit.name,
      zodiacId: zodiac ? zodiac.id : 'tiger',
      zodiacName: zodiac ? zodiac.name : '山林虎',
      playerName: playerName || '登山者',
      online: !!isOnline,
      progress: 0,
      stamina: kit.startStats.stamina,
      water: kit.startStats.water,
      morale: startMorale,
      merit: 0,
      minutes: 0,
      weather: 'cloudy',
      steps: 0,
      supplies: Object.assign({}, kit.supplies),
      status: { injured: false },
      disaster: null,           // { id, stepsLeft }
      lastDisasterStep: -99,
      visitedHouses: {},        // 已使用过完整补给的安全屋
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
    disasterById: disasterById,
    currentSegment: currentSegment,
    currentNode: currentNode,
    altitudeAt: altitudeAt,
    clockText: clockText,
    addLog: addLog,
    loadRecord: loadRecord,
    saveRecord: saveRecord
  };
})(window);
