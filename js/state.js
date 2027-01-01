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
    var zodiac = global.XS_ZODIAC ? global.XS_ZODIAC.byId(zodiacId || 'rat') : null;
    var b = zodiac ? zodiac.bonus : {};
    var startMorale = clamp(kit.startStats.morale + (b.startMorale || 0) + (b.moraleBonus || 0), 0, C.maxStat);
    // 3% 概率在山腰随机出现「美食嘉年华」：按 F 进入，体力 / 水分 / 兴致全满
    var carnival = null;
    if (global.Math.random() < (C.carnivalChance !== undefined ? C.carnivalChance : 0.03)) {
      var spots = (C.carnivalSpots || ['山腰美食嘉年华']).filter(function (nm) {
        // 「红叶美食嘉年华」只出现在现实红叶名山（秋色主题），雪山/普通林区不出现红叶主题
        return nm.indexOf('红叶') < 0 || !!(mountain && (mountain.theme === 'autumn' || (mountain.terrain && mountain.terrain.theme === 'autumn')));
      });
      if (!spots.length) spots = ['山腰美食嘉年华'];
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
    var gmName = (zodiac && zodiac.id === 'hiker') ? '徒步大佬' : 'GM 管理员';
    // 海拔难度限制：≥6000 m 只有困难（hell）一档，初始即按困难计费；≥5000 m 只有中等 / 困难
    var allowedDiffs = (D.allowedDifficulties ? D.allowedDifficulties(mountain) : D.DIFFICULTIES) || [];
    var initDiff = 'normal';
    if (allowedDiffs.length && !allowedDiffs.some(function (d) { return d.id === 'normal'; })) initDiff = allowedDiffs[0].id;
    return {
      mountainId: mountain ? mountain.id : 'xiangshan',
      mountainName: mountain ? mountain.name : '香山',
      kitId: kit.id,
      kitName: kit.name,
      kitChosen: isGm,          // 开局是否已在弹窗里选择装备方案（轻装速登 / 稳妥登山 / 重装周全）
      zodiacId: zodiac ? zodiac.id : 'rat',
      zodiacName: zodiac ? zodiac.name : '机灵鼠',
      gm: isGm,                  // GM / 徒步大佬账号：全参数全满、无视灾害、体力 / 水分 / 时间锁定、免费直接上缆车
      playerName: isGm ? gmName : (playerName || '登山小白'),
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
      difficulty: initDiff,     // easy | normal | hell（按海拔限制初值；选择前按该档计费）
      difficultyChosen: isGm,   // 是否已经在弹窗里选择了难度（GM 无需选择难度）
      altPrompted: {},          // 已提示过的高海拔节点（5000 搭帐篷 / 6000 吸氧找向导 / 7000 夏尔巴人 / 8000 团队）
      services: { tent: false, guide: false, sherpa: false, team: false }, // 本局已安排的高海拔协作（影响消耗）
      restUsed: 0,              // 本局已用「原地休整」次数（上限由每座山的 restLimit 决定）
      cableUsed: false,         // 本局是否已乘坐过缆车（普通玩家每局 1 次，GM 不限）
      cableOpen: isGm ? true : (global.Math.random() < (C.cableOpenChance !== undefined ? C.cableOpenChance : 0.2)), // 本局索道是否随机开放（20%）
      cablePrompted: false,      // 缆车提示是否已在本局提示过（每局仅在缆车上行起始站提示一次）
      reviveUsed: false,        // 本局是否已用金币免死（每局限 1 次）
      rescueUsed: false,        // 本局是否已使用飞机救援（每局限 1 次）
      freeRescueUsed: false,    // 6000 m 以上雪山每局 1 次免费飞机救援是否已用
      rescued: false,           // 本局是否通过飞机救援登顶
      easyFirst: !isGm && loadTotalSummits() === 0, // 新手第一次玩尽量简单：首局无灾害 / 无老虎 / 额外补给与休整次数
      // 儿童版每局「小状态」起伏：体力消耗在 92%–108% 之间随机，让三档通关率（90% / 60% / 5%）平滑可控
      kidsForm: (D.kidsModeOn && D.kidsModeOn()) ? (0.92 + global.Math.random() * 0.16) : 1,
      easyUsed: false,          // 本局是否已把「简单难度」计入跨局 3 次上限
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
    var base = m && m.restLimit !== undefined ? m.restLimit : 0;
    return base + (state && state.easyFirst ? 2 : 0); // 新手首局额外 +2 次原地休整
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
      clock: result.clock || '',
      playerName: result.playerName || '',
      zodiacName: result.zodiacName,
      rank: result.rank || 0,
      rankTotal: result.rankTotal || 12,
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
          kitName: result.kitName,
          playerName: result.playerName || '',
          zodiacName: result.zodiacName || ''
        };
      }
      if (!rec.bestTime || result.minutes < rec.bestTime.minutes) {
        rec.bestTime = {
          minutes: result.minutes,
          score: result.score,
          grade: result.grade,
          rank: result.rank,
          clock: result.clock,
          playerName: result.playerName || '',
          zodiacName: result.zodiacName || ''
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
  var GM_COINS = 999;
  var GM_ACTIVE_KEY = 'xs_gm_active_v1';

  // GM 账号登录状态：金币锁定 999，任何消费 / 奖励都不改变数值
  function isGmActive() {
    try { return global.localStorage.getItem(GM_ACTIVE_KEY) === '1'; } catch (e) { return false; }
  }
  function setGmActive(on) {
    try { global.localStorage.setItem(GM_ACTIVE_KEY, on ? '1' : '0'); } catch (e) { /* 忽略 */ }
    return !!on;
  }
  // 金币（全局持久化，不随单局结束清空）：每通关一次 +1，可用于免死一次或乘缆车
  function loadCoins() {
    if (isGmActive()) return GM_COINS;
    try {
      var v = parseInt(global.localStorage.getItem(COINS_KEY), 10);
      return (isNaN(v) || v < 0) ? 0 : v;
    } catch (e) { return 0; }
  }
  function saveCoins(n) {
    n = Math.max(0, Math.floor(Number(n) || 0));
    if (!isGmActive()) {
      try { global.localStorage.setItem(COINS_KEY, String(n)); } catch (e) { /* 隐私模式忽略 */ }
    }
    return isGmActive() ? GM_COINS : n;
  }
  function addCoins(n) { return saveCoins(loadCoins() + (Number(n) || 0)); }
  function spendCoins(n) {
    var c = loadCoins();
    if (c < n) return false;
    if (!isGmActive()) saveCoins(c - n);
    return true;
  }

  // ===== 儿童版：GM 一次性权限（输入 001，本局登山结束前有效） =====
  var GM_ONE_KEY = 'xs_gm_oneshot_v1';
  function isGmOneShot() {
    try { return global.localStorage.getItem(GM_ONE_KEY) === '1'; } catch (e) { return false; }
  }
  function setGmOneShot(on) {
    try { global.localStorage.setItem(GM_ONE_KEY, on ? '1' : '0'); } catch (e) { /* 忽略 */ }
    return !!on;
  }

  // ===== 儿童版：小星星奖励（每登顶一座山 / 每次拳击获胜 +1） =====
  var KIDS_STAR_KEY = 'kids_star_v1';
  function loadStars() {
    try {
      var v = parseInt(global.localStorage.getItem(KIDS_STAR_KEY), 10);
      return (isNaN(v) || v < 0) ? 0 : v;
    } catch (e) { return 0; }
  }
  function addStars(n) {
    var v = Math.max(0, loadStars() + (Number(n) || 0));
    try { global.localStorage.setItem(KIDS_STAR_KEY, String(v)); } catch (e) { /* 忽略 */ }
    return v;
  }

  // ===== 累计登顶次数 / 生肖解锁 / 省份解锁 =====
  var TOTAL_SUMMITS_KEY = 'bj_climb_total_summits_v1';
  var ZODIAC_KEY = 'xs_zodiac_unlocked_v1';
  // 省份解锁顺序：从中国北部向南、同纬度带由东向西依次解锁；西藏始终最后（第 5 次登顶解锁）
  var PROVINCE_ORDER = [
    '黑龙江', '吉林', '内蒙古', '辽宁', '新疆', '北京', '天津', '河北', '山西', '宁夏',
    '青海', '山东', '甘肃', '陕西', '河南', '江苏', '安徽', '上海', '湖北', '四川',
    '浙江', '重庆', '江西', '湖南', '贵州', '福建', '云南', '广西', '广东', '海南', '西藏'
  ];
  function unlockedProvinceCount(total) {
    var n = Number(total) || 0;
    if (n < 1) return 0;   // 儿童版：第一次登顶后即开启全国 31 省全部名山
    return 31;
  }
  function unlockedProvinces(total) {
    if (isGmActive()) return PROVINCE_ORDER.slice(); // GM 可登录任何山峰
    var t = total === undefined ? loadTotalSummits() : total;
    return PROVINCE_ORDER.slice(0, unlockedProvinceCount(t));
  }
  function isProvinceUnlocked(name, total) {
    return unlockedProvinces(total).indexOf(name) >= 0;
  }
  function loadTotalSummits() {
    try {
      var raw = global.localStorage.getItem(TOTAL_SUMMITS_KEY);
      if (raw !== null && raw !== '') {
        var v = parseInt(raw, 10);
        return (isNaN(v) || v < 0) ? 0 : v;
      }
    } catch (e) { /* 隐私模式 */ }
    // 兼容旧版本：从各山历史记录累计登顶次数
    var sum = 0;
    try {
      if (global.XS_MOUNTAINS && global.XS_MOUNTAINS.LIST) {
        for (var i = 0; i < global.XS_MOUNTAINS.LIST.length; i++) {
          var rec = loadRecord(global.XS_MOUNTAINS.LIST[i].id);
          if (rec && rec.summits) sum += rec.summits;
        }
      }
      global.localStorage.setItem(TOTAL_SUMMITS_KEY, String(sum));
    } catch (e) { /* 忽略 */ }
    return sum;
  }
  function addTotalSummits(n) {
    var v = loadTotalSummits() + (Number(n) || 0);
    if (v < 0) v = 0;
    try { global.localStorage.setItem(TOTAL_SUMMITS_KEY, String(v)); } catch (e) { /* 忽略 */ }
    return v;
  }
  // 生肖解锁：开局只有 1 个（默认机灵鼠），每登顶一座山解锁 1 个
  function loadUnlockedZodiacs() {
    try {
      var raw = global.localStorage.getItem(ZODIAC_KEY);
      if (raw) {
        var arr = JSON.parse(raw);
        if (Object.prototype.toString.call(arr) === '[object Array]' && arr.length) return arr;
      }
    } catch (e) { /* 忽略 */ }
    return ['rat'];
  }
  function saveUnlockedZodiacs(arr) {
    try { global.localStorage.setItem(ZODIAC_KEY, JSON.stringify(arr || ['rat'])); } catch (e) { /* 忽略 */ }
    return arr || ['rat'];
  }
  function unlockNextZodiac() {
    var list = loadUnlockedZodiacs().slice();
    var all = (global.XS_ZODIAC && global.XS_ZODIAC.ZODIACS) || [];
    for (var i = 0; i < all.length; i++) {
      if (list.indexOf(all[i].id) < 0) {
        list.push(all[i].id);
        saveUnlockedZodiacs(list);
        return all[i].id;
      }
    }
    return null;
  }

  // ===== 简单模式最多可选 3 次（跨局记录） =====
  var SIMPLE_KEY = 'xs_simple_used_v1';
  var SIMPLE_MAX = 3;
  function loadSimpleUsed() {
    try { var v = parseInt(global.localStorage.getItem(SIMPLE_KEY), 10); return (isNaN(v) || v < 0) ? 0 : v; } catch (e) { return 0; }
  }
  function addSimpleUse() {
    var v = Math.min(SIMPLE_MAX, loadSimpleUsed() + 1);
    try { global.localStorage.setItem(SIMPLE_KEY, String(v)); } catch (e) { /* 忽略 */ }
    return v;
  }
  function simpleLeft() { return Math.max(0, SIMPLE_MAX - loadSimpleUsed()); }

  // ===== 隐藏山：每座 20 金币开启（名称待定） =====
  var HIDDEN_KEY = 'xs_hidden_unlocked_v1';
  var HIDDEN_COST = 20;
  function loadHiddenUnlocked() {
    try {
      var raw = global.localStorage.getItem(HIDDEN_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Object.prototype.toString.call(arr) === '[object Array]' ? arr : [];
    } catch (e) { return []; }
  }
  function unlockHidden(id) {
    var list = loadHiddenUnlocked();
    if (list.indexOf(id) >= 0) return { ok: true, already: true, list: list };
    if (loadCoins() < HIDDEN_COST) return { ok: false, msg: '🪙 金币不足：开启隐藏山需要 ' + HIDDEN_COST + ' 枚金币（现有 ' + loadCoins() + ' 枚）' };
    if (!spendCoins(HIDDEN_COST)) return { ok: false, msg: '🪙 金币不足' };
    list.push(id);
    try { global.localStorage.setItem(HIDDEN_KEY, JSON.stringify(list)); } catch (e) { /* 忽略 */ }
    return { ok: true, list: list };
  }

  // ===== 排行榜积分（金币积分）：每局登顶后记录玩家金币积分 =====
  var BOARD_KEY = 'xs_leaderboard_v1';
  function loadLeaderboard() {
    try {
      var raw = global.localStorage.getItem(BOARD_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Object.prototype.toString.call(arr) === '[object Array]' ? arr : [];
    } catch (e) { return []; }
  }
  function recordLeaderboard(entry) {
    if (!entry) return loadLeaderboard();
    var list = loadLeaderboard();
    list.push({
      name: entry.name || '登山小白',
      points: Math.max(0, Math.floor(Number(entry.points) || 0)),
      coins: Math.max(0, Math.floor(Number(entry.coins) || 0)),
      mountain: entry.mountain || '',
      minutes: Math.round(Number(entry.minutes) || 0),
      zodiac: entry.zodiac || '',
      at: entry.at || ((typeof Date !== 'undefined' && Date.now) ? new Date().toISOString().slice(0, 10) : ''),
      ts: (typeof Date !== 'undefined' && Date.now) ? Date.now() : 0
    });
    list.sort(function (a, b) {
      if (b.points !== a.points) return b.points - a.points;
      if (a.minutes !== b.minutes) return a.minutes - b.minutes;
      return (b.ts || 0) - (a.ts || 0);
    });
    if (list.length > 20) list.length = 20;
    try { global.localStorage.setItem(BOARD_KEY, JSON.stringify(list)); } catch (e) { /* 忽略 */ }
    return list;
  }

  // ===== 5000 / 6000 / 7000 / 8000 m+ 高峰：普通玩家每档可免金币（免进山费）尝试登山 1 次 =====
  var FREE_PEAK_KEY = 'xs_free_peak_v1';
  var PEAK_TIERS = [5000, 6000, 7000, 8000];
  function peakTierOf(alt) {
    var a = Number(alt) || 0;
    var tier = 0;
    for (var i = 0; i < PEAK_TIERS.length; i++) if (a >= PEAK_TIERS[i]) tier = PEAK_TIERS[i];
    return tier;
  }
  function loadFreePeakUsed() {
    try {
      var raw = global.localStorage.getItem(FREE_PEAK_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Object.prototype.toString.call(arr) === '[object Array]' ? arr : [];
    } catch (e) { return []; }
  }
  function freePeakLeft(alt) {
    var tier = peakTierOf(alt);
    if (!tier) return false;
    return loadFreePeakUsed().indexOf(tier) < 0;
  }
  function useFreePeak(alt) {
    var tier = peakTierOf(alt);
    if (!tier) return 0;
    var list = loadFreePeakUsed();
    if (list.indexOf(tier) < 0) {
      list.push(tier);
      try { global.localStorage.setItem(FREE_PEAK_KEY, JSON.stringify(list)); } catch (e) { /* 忽略 */ }
    }
    return tier;
  }

  // ===== 儿童版解锁：登顶 1 座 → 1 金币开启卡通赛车场 + 北京全部名山 + 三山五岳 + 全国 31 省全部名山；登顶 2 座 → 2 金币开启卡通拳击馆 + 中等 / 地狱难度 =====
  var RACE_COST = 0;                      // 儿童版赛车场解锁后免费畅玩
  var BOXING_UNLOCK_COST = 2;             // 2 金币开启卡通拳击馆
  var BOXING_TRY_COST = 2;                // 儿童版不再区分体验场，统一 2 金币开启
  var BOXING_KEY = 'xs_boxing_unlocked_v1';
  var RACE_WIN_KEY = 'xs_race_wins_v1';     // 赛车第一名次数
  var BOXING_WIN_KEY = 'xs_boxing_wins_v1'; // 拳击获胜次数
  var KIDS_BEIJING_TOTAL = 1;             // 登顶 1 座解锁北京全部名山 + 三山五岳
  function raceUnlocked(total) {
    var t = total === undefined ? loadTotalSummits() : (Number(total) || 0);
    return t >= 1;
  }
  function kidsBeijingUnlocked(total) {
    var t = total === undefined ? loadTotalSummits() : (Number(total) || 0);
    return t >= KIDS_BEIJING_TOTAL;
  }
  function isBoxingUnlocked() {
    try { return global.localStorage.getItem(BOXING_KEY) === '1'; } catch (e) { return false; }
  }
  function unlockBoxing() {
    var was = isBoxingUnlocked();
    try { global.localStorage.setItem(BOXING_KEY, '1'); } catch (e) { /* 忽略 */ }
    return !was;
  }
  function loadRaceWins() {
    try { return Math.max(0, parseInt(global.localStorage.getItem(RACE_WIN_KEY), 10) || 0); } catch (e) { return 0; }
  }
  function addRaceWin() {
    var n = loadRaceWins() + 1;
    try { global.localStorage.setItem(RACE_WIN_KEY, String(n)); } catch (e) { /* 忽略 */ }
    return n;
  }
  function loadBoxingWins() {
    try { return Math.max(0, parseInt(global.localStorage.getItem(BOXING_WIN_KEY), 10) || 0); } catch (e) { return 0; }
  }
  function addBoxingWin() {
    var n = loadBoxingWins() + 1;
    try { global.localStorage.setItem(BOXING_WIN_KEY, String(n)); } catch (e) { /* 忽略 */ }
    return n;
  }

  function normalizeState(s) {
    if (!s) return s;
    if (!s.difficulty) s.difficulty = 'normal';
    if (s.difficultyChosen === undefined) s.difficultyChosen = false;
    if (s.walkSteps === undefined) s.walkSteps = 0;
    if (s.cableUsed === undefined) s.cableUsed = false;
    if (s.cablePrompted === undefined) s.cablePrompted = false;
    if (s.cableOpen === undefined) s.cableOpen = true;
    if (s.reviveUsed === undefined) s.reviveUsed = false;
    if (s.rescueUsed === undefined) s.rescueUsed = false;
    if (s.freeRescueUsed === undefined) s.freeRescueUsed = false;
    if (s.rescued === undefined) s.rescued = false;
    if (s.easyFirst === undefined) s.easyFirst = false;
    if (s.easyUsed === undefined) s.easyUsed = false;
    if (s.tigerDown === undefined) s.tigerDown = false;
    if (s.kitChosen === undefined) s.kitChosen = true;
    if (s.gm === undefined) s.gm = s.zodiacId === 'gm' || s.zodiacId === 'hiker';
    if (!s.closedHouses) s.closedHouses = {};
    if (!s.visitedHouses) s.visitedHouses = {};
    if (!s.seenForks) s.seenForks = {};
    if (!s.log) s.log = [];
    if (!s.recentEvents) s.recentEvents = [];
    if (!s.status) s.status = { injured: false };
    if (!s.supplies) s.supplies = { water: 0, snack: 0, tea: 0, bandage: 0 };
    if (!s.altPrompted) s.altPrompted = {};
    if (!s.services) s.services = { tent: false, guide: false, sherpa: false, team: false };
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
    GM_COINS: GM_COINS,
    isGmActive: isGmActive,
    setGmActive: setGmActive,
    isGmOneShot: isGmOneShot,
    setGmOneShot: setGmOneShot,
    loadStars: loadStars,
    addStars: addStars,
    loadCoins: loadCoins,
    saveCoins: saveCoins,
    addCoins: addCoins,
    spendCoins: spendCoins,
    TOTAL_SUMMITS_KEY: TOTAL_SUMMITS_KEY,
    ZODIAC_KEY: ZODIAC_KEY,
    PROVINCE_ORDER: PROVINCE_ORDER,
    unlockedProvinceCount: unlockedProvinceCount,
    unlockedProvinces: unlockedProvinces,
    isProvinceUnlocked: isProvinceUnlocked,
    loadTotalSummits: loadTotalSummits,
    addTotalSummits: addTotalSummits,
    loadUnlockedZodiacs: loadUnlockedZodiacs,
    saveUnlockedZodiacs: saveUnlockedZodiacs,
    unlockNextZodiac: unlockNextZodiac,
    SIMPLE_KEY: SIMPLE_KEY,
    SIMPLE_MAX: SIMPLE_MAX,
    loadSimpleUsed: loadSimpleUsed,
    addSimpleUse: addSimpleUse,
    simpleLeft: simpleLeft,
    HIDDEN_KEY: HIDDEN_KEY,
    HIDDEN_COST: HIDDEN_COST,
    loadHiddenUnlocked: loadHiddenUnlocked,
    unlockHidden: unlockHidden,
    BOARD_KEY: BOARD_KEY,
    loadLeaderboard: loadLeaderboard,
    recordLeaderboard: recordLeaderboard,
    FREE_PEAK_KEY: FREE_PEAK_KEY,
    PEAK_TIERS: PEAK_TIERS,
    peakTierOf: peakTierOf,
    loadFreePeakUsed: loadFreePeakUsed,
    freePeakLeft: freePeakLeft,
    useFreePeak: useFreePeak,
    RACE_COST: RACE_COST,
    BOXING_UNLOCK_COST: BOXING_UNLOCK_COST,
    BOXING_TRY_COST: BOXING_TRY_COST,
    BOXING_KEY: BOXING_KEY,
    RACE_WIN_KEY: RACE_WIN_KEY,
    BOXING_WIN_KEY: BOXING_WIN_KEY,
    raceUnlocked: raceUnlocked,
    kidsBeijingUnlocked: kidsBeijingUnlocked,
    KIDS_BEIJING_TOTAL: KIDS_BEIJING_TOTAL,
    isBoxingUnlocked: isBoxingUnlocked,
    unlockBoxing: unlockBoxing,
    loadRaceWins: loadRaceWins,
    addRaceWin: addRaceWin,
    loadBoxingWins: loadBoxingWins,
    addBoxingWin: addBoxingWin
  };
})(window);
