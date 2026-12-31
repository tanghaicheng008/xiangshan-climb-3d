/* 香山登顶记 — 核心规则引擎：推进、生肖加成、灾害、补给站、事件与结算 */
(function (global) {
  'use strict';

  var D = global.XS_DATA;
  var S = global.XS_STATE;
  var C = D.CONFIG;

  function rand() { return Math.random(); }

  function rollWeather(state) {
    var high = state.progress >= 55;
    var pool = D.WEATHER_POOL.slice();
    if (high) pool.push('windy', 'fog');       // 山腰以上更易起风起雾
    var next = pool[Math.floor(rand() * pool.length)];
    if (next === state.weather && rand() < 0.65) {
      next = pool[Math.floor(rand() * pool.length)];
    }
    state.weather = next;
    return next;
  }

  // 统一结算事件 / 分岔 / 补给 / 灾害选项的数值影响
  // stepCall=true 表示这是「行走按钮」本身带来的推进（儿童版只有它能改变进度，事件 / 分岔的进度增减不改变总步数）
  function applyEffects(state, effects, stepCall) {
    if (!effects) return [];
    var messages = [];
    var e = effects;
    var gm = !!state.gm;
    var b = S.getZodiacBonus(state);
    var resist = b.disasterResist || 0;

    // 路线长度按 CONFIG.lengthMul 缩放（第二十三轮起为 1 = 原距离的 50%）：事件 / 分岔带来的进度增减同步按比例缩放
    // 儿童版：每座山步数按海拔分档（7–18 步），进度只由行走按钮（稳步 / 快走 / 慢行）推进
    var kidsMul = (D.kidsProgressMul ? D.kidsProgressMul() : 1);
    var kidsNoEventProgress = !!(D.kidsModeOn && D.kidsModeOn()) && !stepCall;
    if (e.progress && !kidsNoEventProgress) state.progress = S.clamp(state.progress + e.progress * kidsMul / (C.lengthMul || 1), 0, 100);
    // GM 账号：体力 / 水分 / 兴致 / 时间全部锁定，不增不减
    if (e.stamina && !gm) state.stamina = S.clamp(state.stamina + e.stamina, 0, C.maxStat);
    if (e.water && !gm) state.water = S.clamp(state.water + e.water, 0, C.maxStat);
    if (e.morale && !gm) {
      var mm = e.morale < 0 ? e.morale * (b.moraleDecayMul || 1) : e.morale;
      state.morale = S.clamp(state.morale + mm, 0, C.maxStat);
    }
    if (e.merit) state.merit += e.merit;
    if (e.minutes && !gm) state.minutes = Math.max(0, state.minutes + e.minutes);

    if (e.supply) {
      Object.keys(e.supply).forEach(function (id) {
        if (state.supplies[id] !== undefined) {
          state.supplies[id] = Math.max(0, state.supplies[id] + e.supply[id]);
        }
      });
    }
    if (e.status === 'injured' && !state.status.injured && !gm) {
      state.status.injured = true;
      messages.push('脚踝有些扭伤：之后体力消耗增加 35%，可用创可贴处理。');
    }
    if (e.clearStatus && state.status.injured) {
      state.status.injured = false;
      messages.push('扭伤已妥善处理，步子重新稳了。');
    }
    if (e.riskSlip && !gm && rand() < e.riskSlip * (1 - resist * 0.6)) {
      state.status.injured = true;
      state.stamina = S.clamp(state.stamina - 12, 0, C.maxStat);
      messages.push('脚下打滑扭到了脚踝！体力 -12，后续体力消耗增加。');
    }
    if (e.riskInjury && !gm && rand() < e.riskInjury * (1 - resist)) {
      state.status.injured = true;
      state.stamina = S.clamp(state.stamina - 14, 0, C.maxStat);
      state.morale = S.clamp(state.morale - 5, 0, C.maxStat);
      messages.push('被碎石或闷雷波及受了伤：体力 -14、兴致 -5，之后体力消耗增加。');
    }
    if (e.riskLost && !gm && rand() < e.riskLost) {
      state.minutes += 24;
      state.water = S.clamp(state.water - 8, 0, C.maxStat);
      state.morale = S.clamp(state.morale - 6, 0, C.maxStat);
      messages.push('雾里绕了远路：多花 24 分钟、水分 -8、兴致 -6。');
    }
    return messages;
  }

  function checkEnd(state) {
    if (state.progress >= 100) return 'summit';
    // GM 账号无视灾害、体力 / 水分 / 兴致 / 时间锁定：除登顶外不会失败
    if (state.gm) return null;
    if (state.fatalOutcome) return state.fatalOutcome;
    if (state.stamina <= 0) return 'exhausted';
    if (state.water <= 0) return 'dehydrated';
    if (state.morale <= 0) return 'giveup';
    if (state.minutes >= C.closeMinute - C.startHour * 60) return 'closed';
    return null;
  }

  // 关键操作失误：立刻结束本局并记下明确原因
  function fatalFail(state, outcome, reason, roster) {
    state.fatalOutcome = outcome;
    state.fatalReason = reason;
    state.stamina = 0;
    S.addLog(state, '⚠ ' + reason, 'bad');
    return { kind: 'result', result: settle(state, outcome, roster) };
  }

  function pickEvent(state) {
    var candidates = D.EVENTS.filter(function (ev) {
      var w = ev.when || {};
      if (w.minProgress !== undefined && state.progress < w.minProgress) return false;
      if (w.maxProgress !== undefined && state.progress > w.maxProgress) return false;
      if (w.weather && w.weather.indexOf(state.weather) < 0) return false;
      if (state.recentEvents.slice(-3).indexOf(ev.id) >= 0) return false;
      return true;
    });
    if (!candidates.length) return null;
    var total = candidates.reduce(function (sum, ev) { return sum + ev.weight; }, 0);
    var r = rand() * total;
    for (var i = 0; i < candidates.length; i++) {
      r -= candidates[i].weight;
      if (r <= 0) return candidates[i];
    }
    return candidates[candidates.length - 1];
  }

  function pickDisaster(state) {
    var mountain = D.current ? D.current() : null;
    var snowMtn = D.isSnowMountain ? D.isSnowMountain(mountain) : false;
    var candidates = (D.DISASTERS || []).filter(function (d) {
      if (state.progress < (d.minProgress || 0)) return false;
      if (d.id === (state.lastDisasterId || '')) return false;
      // 暴风雪 / 雪崩只出现在雪山（终年积雪或 3500 m 以上）；普通山不会下雪崩
      if (d.snowOnly && !snowMtn) return false;
      return true;
    });
    if (!candidates.length) return null;
    var total = candidates.reduce(function (sum, d) { return sum + d.weight; }, 0);
    var r = rand() * total;
    for (var i = 0; i < candidates.length; i++) {
      r -= candidates[i].weight;
      if (r <= 0) return candidates[i];
    }
    return candidates[candidates.length - 1];
  }

  // ===== 高海拔提示与协作服务（5000 搭帐篷 / 6000 吸氧+向导 1 金币 / 7000 夏尔巴人 2 金币 / 8000 团队 5 金币） =====
  var ALT_THRESHOLDS = [
    { id: 'tent', alt: 5000, service: 'tent', cost: 0,
      title: '海拔 5000 米 · 该搭帐篷了',
      desc: '已经进入终年积雪的雪线以上，空气稀薄、风雪随时可能袭来。登山队通常会在营地搭起高山帐篷：扎营休整、挡风保暖、适应海拔，再继续向上。',
      hint: '识别 5000 m 雪线 · 建议搭帐篷休整' },
    { id: 'guide', alt: 6000, service: 'guide', cost: 1,
      title: '海拔 6000 米 · 开始考虑吸氧，找向导带路',
      desc: '超过 6000 米后含氧量只有海平面的一半左右，开始需要考虑吸氧，也建议花 1 枚金币请一位熟悉冰川裂缝的当地向导带路。',
      hint: '6000 m 以上开始考虑吸氧 · 向导 1 金币' },
    { id: 'sherpa', alt: 7000, service: 'sherpa', cost: 2,
      title: '海拔 7000 米 · 找夏尔巴人协作',
      desc: '7000 米以上进入死亡地带，缺氧与暴风雪叠加。建议花 2 枚金币请夏尔巴人背运补给、架设路绳，同时注意吸氧。',
      hint: '7000 m 以上找夏尔巴人 2 金币' },
    { id: 'team', alt: 8000, service: 'team', cost: 5,
      title: '海拔 8000 米 · 雇佣专业登山团队',
      desc: '8000 米以上是 8000 米级极高山的冲顶区域，建议花 5 枚金币雇佣专业登山团队：向导、夏尔巴、氧气与路线绳全套配齐。',
      hint: '8000 m 以上雇佣团队 5 金币' }
  ];
  var ALT_SERVICES = {
    tent: { id: 'tent', name: '高山帐篷', cost: 0, effects: { stamina: 18, morale: 12, minutes: 15 }, supply: { tea: 1 },
      log: '⛺ 在雪线以上搭起高山帐篷，挡风保暖、适应海拔：体力 +18、兴致 +12，之后体力消耗 -5%。' },
    guide: { id: 'guide', name: '当地向导', cost: 1, effects: { stamina: 8, morale: 6, minutes: 10 },
      log: '🧭 请当地向导带路并开始吸氧：体力 +8、兴致 +6，之后体力 / 水分消耗 -8%。' },
    sherpa: { id: 'sherpa', name: '夏尔巴人', cost: 2, effects: { stamina: 10, water: 10, morale: 6, minutes: 8 }, supply: { snack: 1, water: 1 },
      log: '🏔 夏尔巴人背运补给并架好路绳：体力 +10、水分 +10，补给 +1，之后体力 / 水分消耗 -15%。' },
    team: { id: 'team', name: '专业登山团队', cost: 5, effects: { stamina: 14, water: 10, morale: 10, minutes: 8 }, supply: { tea: 1, bandage: 1, snack: 1 },
      log: '👨‍👩‍👧 雇佣专业登山团队：氧气、向导、夏尔巴与路绳全员就位，体力 +14、水分 +10、补给 +1，之后体力 / 水分消耗 -20%。' }
  };
  function altitudePromptFor(state) {
    if (!state || state.ended || state.gm) return null;
    var m = D.current ? D.current() : null;
    if (!m || (m.altTop || 0) < 5000) return null;
    var alt = S.altitudeAt(state.progress);
    state.altPrompted = state.altPrompted || {};
    for (var i = 0; i < ALT_THRESHOLDS.length; i++) {
      var th = ALT_THRESHOLDS[i];
      if (alt >= th.alt && !state.altPrompted[th.id]) {
        state.altPrompted[th.id] = true;
        return th;
      }
    }
    return null;
  }
  function altitudeService(state, id) {
    if (!state || state.ended) return { ok: false, msg: '本局已结束' };
    if (state.gm) return { ok: false, msg: '👑 GM 无需协作服务' };
    var def = ALT_SERVICES[id];
    if (!def) return { ok: false, msg: '未知协作服务' };
    state.services = state.services || { tent: false, guide: false, sherpa: false, team: false };
    if (state.services[id]) return { ok: false, msg: '已经安排过「' + def.name + '」了' };
    if (def.cost > 0) {
      var c = S.loadCoins ? S.loadCoins() : 0;
      if (c < def.cost) return { ok: false, msg: '🪙 金币不足：「' + def.name + '」需要 ' + def.cost + ' 枚金币（现有 ' + c + ' 枚，每登顶一座山 +1 枚）' };
      if (S.spendCoins && !S.spendCoins(def.cost)) return { ok: false, msg: '🪙 金币不足' };
    }
    state.services[id] = true;
    applyEffects(state, def.effects);
    if (def.supply) {
      Object.keys(def.supply).forEach(function (sid) {
        if (state.supplies[sid] !== undefined) state.supplies[sid] += def.supply[sid];
      });
    }
    S.addLog(state, def.log + (def.cost ? '（消耗 ' + def.cost + ' 枚金币）' : ''), 'good');
    var outcome = checkEnd(state);
    return {
      ok: true,
      service: id,
      msg: def.log + (def.cost ? '（消耗 ' + def.cost + ' 枚金币，剩余 ' + (S.loadCoins ? S.loadCoins() : 0) + ' 枚）' : ''),
      result: outcome ? settle(state, outcome) : null
    };
  }
  // 吸氧休息：不高海拔服务也能随时吸氧缓一口气（不消耗金币）
  function oxygenBreak(state) {
    if (!state || state.ended) return { ok: false, msg: '本局已结束' };
    if (state.gm) return { ok: true, msg: 'GM 无需吸氧' };
    var alt = S.altitudeAt(state.progress);
    if (alt < 6000) return { ok: false, msg: '海拔 6000 米以上才需要吸氧' };
    state.oxygenBreaks = (state.oxygenBreaks || 0) + 1;
    applyEffects(state, { stamina: 10, morale: 3, minutes: 6 });
    S.addLog(state, '🫁 停下来吸氧休息：体力 +10、兴致 +3，耗时 +6 分钟。', 'good');
    var outcome = checkEnd(state);
    return { ok: true, msg: '🫁 吸氧休息片刻：体力 +10、兴致 +3（耗时 +6 分钟）', result: outcome ? settle(state, outcome) : null };
  }

  // 开局装备方案（轻装速登 / 稳妥登山 / 重装周全）：只在开局弹窗选择，不显示在主界面
  function chooseKit(state, kitId) {
    if (!state || state.ended) return { ok: false, msg: '本局已结束' };
    var kit = D.KITS.filter(function (k) { return k.id === kitId; })[0];
    if (!kit) return { ok: false, msg: '未知装备方案' };
    state.kitId = kit.id;
    state.kitName = kit.name;
    state.kitChosen = true;
    if (!state.gm) {
      var b = S.getZodiacBonus(state);
      state.supplies = Object.assign({}, kit.supplies);
      // 新手首局超简单：选定出发装备后仍保留「四种随身补给各 +1」的额外奖励
      if (state.easyFirst) {
        ['water', 'snack', 'tea', 'bandage'].forEach(function (k) { state.supplies[k] = (state.supplies[k] || 0) + 1; });
      }
      state.stamina = S.clamp(kit.startStats.stamina, 0, C.maxStat);
      state.water = S.clamp(kit.startStats.water, 0, C.maxStat);
      state.morale = S.clamp(kit.startStats.morale + (b.startMorale || 0) + (b.moraleBonus || 0), 0, C.maxStat);
    }
    S.addLog(state, '🎒 开局选择「' + kit.icon + ' ' + kit.name + '」：' + kit.desc, 'normal');
    return { ok: true, kit: kit, msg: '已选择「' + kit.icon + ' ' + kit.name + '」：' + kit.tag };
  }

  // ===== 飞机救援：上山失败时可呼叫救援飞机直达山顶 =====
  // 规则：海拔 6000 m 以上雪山每局首次免费，7000 m 以上每次消耗 1 金币，其余山峰每次 1 金币；每局限 1 次
  function rescueFee(state) {
    if (!state) return 1;
    var m = D.current ? D.current() : null;
    var alt = m ? (m.altTop || 0) : 0;
    if (alt >= 7000) return 1;
    if (alt >= 6000) return state.freeRescueUsed ? 1 : 0;
    return 1;
  }
  function rescueInfo(state) {
    if (!state || state.gm) return { available: false, fee: 0, free: false, reason: 'GM 无需救援' };
    if (state.rescueUsed) return { available: false, fee: 0, free: false, reason: '本局已使用过飞机救援' };
    var fee = rescueFee(state);
    return { available: true, fee: fee, free: fee === 0 };
  }
  // feePaid=true：界面已在呼叫时扣过金币（飞行动画前扣费），这里不再重复扣费
  function planeRescue(state, feePaid) {
    if (!state) return { ok: false, msg: '没有进行中的登山' };
    if (state.gm) return { ok: false, msg: '👑 GM 账号无需飞机救援' };
    if (state.rescueUsed) return { ok: false, msg: '本局已使用过飞机救援' };
    var fee = rescueFee(state);
    if (fee > 0) {
      if (!feePaid) {
        var c = S.loadCoins ? S.loadCoins() : 0;
        if (c < fee) return { ok: false, msg: '🪙 金币不足：飞机救援需要 ' + fee + ' 枚金币（现有 ' + c + ' 枚，每登顶一座山 +1 枚）' };
        if (S.spendCoins && !S.spendCoins(fee)) return { ok: false, msg: '🪙 金币不足' };
      }
    } else {
      state.freeRescueUsed = true;
    }
    state.rescueUsed = true;
    state.rescued = true;
    state.ended = false;
    state.outcome = null;
    state.fatalOutcome = null;
    state.fatalReason = '';
    state.downed = false;
    state.disaster = null;
    state.status.injured = false;
    state.stamina = Math.max(state.stamina, 70);
    state.water = Math.max(state.water, 70);
    state.morale = Math.max(state.morale, 70);
    state.progress = 100;
    S.addLog(state, '🛩 呼叫飞机救援：救援飞机沿山道飞来，直接送达山顶（' +
      (fee > 0 ? '消耗 ' + fee + ' 枚金币，剩余 ' + (S.loadCoins ? S.loadCoins() : 0) + ' 枚' : '6000 m 以上雪山免费救援 1 次') + '）。', 'good');
    var result = settle(state, 'summit');
    return {
      ok: true,
      fee: fee,
      msg: '🛩 飞机救援成功！已直接抵达山顶（' + (fee > 0 ? '消耗 ' + fee + ' 枚金币' : '本山免费救援 1 次') + '）',
      result: result
    };
  }

  // 联机房间统一灾害应用到本地状态
  function setSharedDisaster(state, disasterId, stepsLeft) {
    if (!state) return null;
    if (!disasterId) { state.disaster = null; return null; }
    var def = S.disasterById(disasterId);
    if (!def) { state.disaster = null; return null; }
    state.disaster = { id: def.id, stepsLeft: stepsLeft || def.persist, shared: true };
    state.lastDisasterId = def.id;
    state.lastDisasterStep = state.steps;
    return def;
  }

  // 推进一次；返回给控制器一个描述对象
  function advance(state, paceId, roster) {
    var pace = D.PACES[paceId];
    if (!pace || state.ended) return { kind: 'noop' };

    var mountain = D.current ? D.current() : null;
    // 原地休整次数上限（按山道长短设定，每座山不同）：用尽后不能再休整
    // 与状态模块保持同一口径（S.restLimitOf 会加上新手首局额外 +2 次）
    var restLimit = (S.restLimitOf ? S.restLimitOf(state) : (mountain && mountain.restLimit !== undefined ? mountain.restLimit : 0));
    if (paceId === 'rest' && !state.gm && (state.restUsed || 0) >= restLimit) {
      return { kind: 'noop', blocked: 'restLimit', restLimit: restLimit };
    }
    var diff = mountain ? (mountain.difficulty || 2) : 2;
    var topAlt = mountain ? mountain.altTop : 575;
    // 全国极高海拔名山（>2303 m）在游戏内按北京最高峰同档计算体力消耗，避免 7000–8800 m 峰不可通关
    var effTopAlt = Math.min(topAlt, 2303);
    // 每座山独立难度系数（中等档）+ 所选难度系数（简单 / 地狱）
    // 儿童版：同一档难度所有名山使用同一消耗倍率（香山大样本标定：第一次简单 90% / 中等 60% / 地狱 5%），不再叠加旧的山体标定
    var kidsMode = !!(D.kidsModeOn && D.kidsModeOn());
    var levelMul;
    if (kidsMode) {
      levelMul = D.kidsDiffMul ? D.kidsDiffMul(state.difficulty || 'easy', !!state.easyFirst) : 1;
    } else {
      levelMul = mountain && mountain.levelMul ? mountain.levelMul : 1;
      if (D.diffFactor) levelMul *= D.diffFactor(mountain, state.difficulty || 'normal');
    }
    var heightMul = 1 + Math.log(Math.max(1, effTopAlt / 575)) * 0.07 + Math.max(0, diff - 2) * 0.025;
    var lengthMul = C.lengthMul || 1; // 路线长度系数（第二十三轮起 = 1：所有爬山距离为原来的 50%）
    var crossed = [], passed = [];
    function done(res) { res.landmarks = crossed; res.stations = passed; return res; }

    // 儿童版：原地休整不算「一步」（结算里的步数 = 实际攀登步数，按海拔档位 7–18 步走完）
    var kidsRestOnly = paceId === 'rest' && kidsMode;
    if (!kidsRestOnly) state.steps += 1;
    if (paceId !== 'rest') state.walkSteps = (state.walkSteps || 0) + 1;
    var seg = S.currentSegment(state);
    var kit = D.KITS.filter(function (k) { return k.id === state.kitId; })[0] || D.KITS[1];
    var b = S.getZodiacBonus(state);
    var w = D.WEATHERS[state.weather];
    var df = C.difficulty || {};
    var gainAlt = Math.min(1400, Math.max(0, seg.to.altitude - (mountain ? mountain.altStart : 150)));
    var altitudeFactor = Math.min(2.5, (1 + gainAlt / 1300) * heightMul);
    if (kidsMode) altitudeFactor = 1 + (altitudeFactor - 1) * 0.25; // 儿童版海拔差异温和：高山略难一点，简单档每座山都能爬
    var injureMul = state.status.injured ? 1.35 : 1;
    var groupMul = state.groupBonus ? 0.85 : 1;
    state.groupBonus = false;

    // 高难度操作判定：灾害 / 险陡坡 / 扭伤状态下严禁加快脚步（GM 账号无视限制，可一直加快脚步）
    if (paceId === 'rush' && !state.gm) {
      if (state.disaster) {
        var dName = S.disasterById(state.disaster.id) ? S.disasterById(state.disaster.id).name : '灾害';
        return done(fatalFail(state, 'disaster_rush', dName + '中强行加快脚步，脚下失控滚落山道。应先慢行、休整或进补给站避险。', roster));
      }
      if (seg.to.grade >= 4) {
        return done(fatalFail(state, 'slip_fall', '在' + (D.GRADE_TEXT[seg.to.grade] || '陡坡') + '上加速冲刺，踩空滑坠。陡坡必须选择慢行或稳步攀登。', roster));
      }
      if (state.status.injured) {
        return done(fatalFail(state, 'slip_fall', '脚踝扭伤未处理仍加速冲刺，再度失足。先用创可贴或进补给站处理伤势。', roster));
      }
    }

    if (paceId === 'rest') {
      var restGain = Math.round(pace.stamina * (b.restBonus || 1));
      state.restUsed = (state.restUsed || 0) + 1;
      applyEffects(state, { stamina: restGain, water: pace.water, morale: pace.morale, minutes: pace.minutes });
      S.addLog(state, '在石阶旁歇脚 ' + pace.minutes + ' 分钟，体力 +' + restGain +
        '（本山原地休整 ' + state.restUsed + '/' + restLimit + ' 次）。', 'good');
    } else {
      // 长度系数 lengthMul：每步进度与单步体力 / 水分消耗同比例缩放（总预算不变）；第二十三轮起 lengthMul = 1，距离为原来 50%、时限同步缩短
      // 儿童版路线步数按海拔分档（7–18 步）：步数越少单步消耗越大、步数越多单步消耗越小，走完全程的总消耗与基准保持一致
      var kidsStepMul = (D.kidsProgressMul ? D.kidsProgressMul() : 1);
      var svc = state.services || {};
      var svcStamina = (svc.tent ? 0.95 : 1) * (svc.guide ? 0.92 : 1) * (svc.sherpa ? 0.85 : 1) * (svc.team ? 0.80 : 1);
      var svcWater = (svc.guide ? 0.92 : 1) * (svc.sherpa ? 0.85 : 1) * (svc.team ? 0.80 : 1);
      var staminaCost = (5.6 + seg.to.grade * 3.1) * altitudeFactor * pace.staminaMul * w.stamina *
        kit.staminaMul * injureMul * (b.staminaMul || 1) * groupMul * (df.staminaMul || 1) * levelMul / lengthMul * svcStamina * kidsStepMul * (state.kidsForm || 1);
      var waterCost = (3.4 + seg.to.grade * 1.05) * pace.waterMul * w.water * (b.waterMul || 1) *
        groupMul * (df.waterMul || 1) * levelMul / lengthMul * svcWater * kidsStepMul;
      var timeCost = (10 + seg.to.grade * 3.2) * pace.timeMul * w.time * kit.timeMul *
        (b.timeMul || 1) * (df.timeMul || 1) * levelMul * kidsStepMul;

      var before = state.progress;
      // 进度同样在 applyEffects 内按 lengthMul 缩放，这里传原始值即可（避免重复除）
      // 儿童版步数固定：忽略生肖的每步进度加成，严格按 9 / 14 / 6 × kidsMul 推进
      var kidsFixedSteps = !!(D.kidsModeOn && D.kidsModeOn());
      applyEffects(state, {
        progress: pace.progress + (kidsFixedSteps ? 0 : (b.progressBonus || 0)),
        stamina: -staminaCost,
        water: -waterCost,
        morale: pace.morale + w.morale * 0.35,
        minutes: timeCost
      }, true);
      S.addLog(
        state,
        state.gm
          ? '👑 GM ' + pace.label + '至 ' + S.altitudeAt(state.progress) + ' m（体力 / 水分 / 时间已锁定，无视灾害）。'
          : (pace.label + '至 ' + S.altitudeAt(state.progress) + ' m，体力 -' + Math.round(staminaCost) +
            '、水分 -' + Math.round(waterCost) + '。'),
        'normal'
      );

      D.ROUTE.forEach(function (node) {
        if (node.progress > before && node.progress <= state.progress && node.progress < 100) {
          crossed.push(node);
          S.addLog(state, '抵达景点「' + node.name + '」（海拔 ' + node.altitude + ' m）：' + node.scene, 'landmark');
        }
      });
      (D.SAFE_HOUSES || []).forEach(function (h) {
        if (before < h.progress && state.progress >= h.progress) {
          passed.push(h);
          S.addLog(state, '前方抵达补给站「' + h.name + '」，可进站补给并避险休整。', 'good');
        }
      });
      (D.RESTROOMS || []).forEach(function (r) {
        if (before < r.p && state.progress >= r.p) {
          S.addLog(state, '🚻 抵达洗手间「' + r.name + '」：' + (r.note || '可整理装备') + '。', 'good');
        }
      });
      (D.CABLEWAYS || []).forEach(function (cw) {
        if (before < cw.fromP && state.progress >= cw.fromP) {
          S.addLog(state, '🚡 经过「' + cw.name + '」下站：' + cw.note + '。', 'landmark');
        }
      });

      if (pace.injuryRisk && !state.gm && rand() < pace.injuryRisk * (1 - (b.disasterResist || 0))) {
        applyEffects(state, { status: 'injured' });
        S.addLog(state, '脚步太快踩上松石，扭了一下脚踝！', 'bad');
      }
    }

    // 灾害持续影响
    var newHouse = S.nearSafeHouse(state.progress);
    if (state.disaster && !state.gm) {
      if (newHouse) {
        S.addLog(state, '已到「' + newHouse.name + '」檐下，' + S.disasterById(state.disaster.id).name + '的影响被挡在了门外。', 'good');
        state.disaster = null;
      } else {
        var def = S.disasterById(state.disaster.id);
        var resistMul = 1 - (b.disasterResist || 0) * 0.5;
        if (def && def.perStep) {
          var eff = {};
          Object.keys(def.perStep).forEach(function (k) { eff[k] = Math.round(def.perStep[k] * resistMul); });
          applyEffects(state, eff);
          S.addLog(state, def.icon + ' ' + def.name + '持续中（剩余 ' + state.disaster.stepsLeft + ' 步），消耗加剧。', 'bad');
        }
        state.disaster.stepsLeft -= 1;
        if (state.disaster.stepsLeft <= 0) {
          S.addLog(state, def ? def.name + '终于过去，山间重新安静下来。' : '灾害过去，山间重新安静下来。', 'good');
          state.disaster = null;
        }
      }
    }

    // GM 账号：无视所有灾害，且体力 / 水分 / 兴致 / 时间锁定
    if (state.gm) {
      state.stamina = C.maxStat;
      state.water = C.maxStat;
      state.morale = C.maxStat;
      state.minutes = 0;
      state.status.injured = false;
      state.disaster = null;
    }

    var outcome = checkEnd(state);
    if (outcome) return done({ kind: 'result', result: settle(state, outcome, roster) });

    // 天气按「等效步数」切换，随长度系数保持相同的变天节奏
    if (state.steps % (C.weatherShiftEvery * lengthMul) === 0) {
      var nw = rollWeather(state);
      S.addLog(state, '天气转为「' + D.WEATHERS[nw].name + '」：' + D.WEATHERS[nw].note + '。', 'weather');
    }

    if (paceId !== 'rest') {
      // 高海拔节点提示（5000 搭帐篷 / 6000 吸氧找向导 / 7000 夏尔巴人 / 8000 团队），优先于其他随机事件
      var altTh = altitudePromptFor(state);
      if (altTh) return done({ kind: 'altitude', altitude: altTh });
      var crossedFork = null;
      Object.keys(D.FORKS).forEach(function (key) {
        var nodeP = Number(key);
        var fork = D.FORKS[key];
        if (!state.seenForks[key] && before < nodeP && state.progress >= nodeP) {
          crossedFork = { key: key, data: fork };
        }
      });
      if (crossedFork) {
        state.seenForks[crossedFork.key] = true;
        return done({ kind: 'fork', fork: crossedFork.data, forkKey: crossedFork.key });
      }

      // 突发灾害：多人联机时由服务器统一广播；单人房间或离线时本地掷出（GM 账号无视所有灾害）
      // 按「等效步数」掷灾害（每 lengthMul 步掷一次、冷却 ×lengthMul）
      // 使灾害出现的里程间隔与全程总消耗与加长前保持一致，不因路程翻倍而让难度失控。
      var canDisaster = !state.gm && !state.easyFirst && (!state.online || state.soloRoom) && !state.disaster &&
        (state.steps - state.lastDisasterStep) >= C.disasterCooldown * lengthMul &&
        (state.steps % lengthMul === 0);
      if (canDisaster) {
        var p = C.disasterChance + (state.progress / 100) * (df.disasterAlt !== undefined ? df.disasterAlt : 0.24) -
          (b.disasterResist || 0) * 0.35;
        if (rand() < p) {
          var dis = pickDisaster(state);
          if (dis) {
            state.lastDisasterId = dis.id;
            state.lastDisasterStep = state.steps;
            state.disaster = { id: dis.id, stepsLeft: dis.persist };
            return done({ kind: 'disaster', disaster: dis });
          }
        }
      }

      var guaranteed = C.guaranteedEventSteps.indexOf(state.steps) >= 0;
      if (guaranteed || rand() < C.eventChance) {
        var ev = pickEvent(state);
        if (ev) {
          state.recentEvents.push(ev.id);
          return done({ kind: 'event', event: ev });
        }
      }
    }

    return done({ kind: 'step' });
  }

  function resolveChoice(state, choice, roster) {
    if (!choice || !state) return { kind: 'resolved' };
    if (choice.fatal) {
      // GM 账号无视所有灾害与致命失误
      if (state.gm) {
        S.addLog(state, '👑 GM 无视了这次危险：' + (choice.log || '继续前行。'), 'good');
        return { kind: 'resolved' };
      }
      return fatalFail(state, choice.fatal, choice.log || '处置不当，发生了致命意外。', roster);
    }
    var house = S.nearSafeHouse(state.progress);
    var extra = [];
    if (choice.preferSafeHouse && !house) {
      extra = applyEffects(state, { stamina: -8, minutes: 8 });
      S.addLog(state, '附近没有补给站，慌乱中绕了一段回头路：体力 -8、耗时 +8 分钟。', 'bad');
      if (state.disaster) state.disaster.stepsLeft = Math.max(1, state.disaster.stepsLeft - 1);
    } else {
      extra = applyEffects(state, choice.effects) || [];
      if (choice.preferSafeHouse && state.disaster) {
        state.disaster = null;
        S.addLog(state, '躲进补给站，' + (S.disasterById(state.lastDisasterId) || { name: '灾害' }).name + '被彻底隔开。', 'good');
      }
    }
    if (choice.log) S.addLog(state, choice.log, 'event');
    extra.forEach(function (m) { S.addLog(state, m, 'bad'); });
    var outcome = checkEnd(state);
    if (outcome) return { kind: 'result', result: settle(state, outcome, roster) };
    return { kind: 'resolved' };
  }

  // 进入补给站休整：解除灾害与扭伤，恢复状态并领取屋内补给
  function enterSafeHouse(state, teammatesInHouse) {
    var house = S.nearSafeHouse(state.progress);
    if (!house || state.ended) return { ok: false, msg: '附近没有补给站' };
    // 今日不开门：每处补给站第一次上门有 50% 概率关门，关门后本局不能再用（只能继续向前）；GM 无视关门
    if (!state.gm && state.closedHouses && state.closedHouses[house.id]) {
      return { ok: false, closed: true, msg: '🏚「' + house.name + '」今日不开门，只能继续向上到下一处补给站' };
    }
    var closedChance = C.stationClosedChance !== undefined ? C.stationClosedChance : 0.5;
    if (!state.gm && !state.visitedHouses[house.id] && rand() < closedChance) {
      state.closedHouses = state.closedHouses || {};
      state.closedHouses[house.id] = true;
      state.minutes += 3;
      S.addLog(state, '🏚 「' + house.name + '」今日铁门紧锁、无人值守（不开门），白跑一趟耗时 +3 分钟。', 'bad');
      return { ok: false, closed: true, msg: '🏚 今日「' + house.name + '」不开门（补给站 50% 概率关门），只能继续向前' };
    }
    var b = S.getZodiacBonus(state);
    var firstVisit = !state.visitedHouses[house.id];
    var diff = D.current ? (D.current().difficulty || 2) : 2;
    var altScale = 1 + Math.max(0, diff - 2) * 0.22;
    var df = C.difficulty || {};
    var mul = (b.safeHouseBonus || 1) * (firstVisit ? 1 : 0.6) * (df.houseMul || 1);
    var recover = {
      stamina: Math.round(22 * mul * altScale),
      water: Math.round(15 * mul * Math.min(1.4, altScale)),
      morale: Math.round(12 * mul),
      minutes: 20
    };
    applyEffects(state, recover);
    state.status.injured = false;
    state.disaster = null;
    state.visitedHouses[house.id] = true;
    var giftText = '';
    if (firstVisit && house.gift) {
      Object.keys(house.gift).forEach(function (id) {
        if (state.supplies[id] !== undefined) state.supplies[id] += house.gift[id];
      });
      var inv = [];
      D.SUPPLIES.forEach(function (s) { if (house.gift[s.id]) inv.push(s.icon + '×' + house.gift[s.id]); });
      giftText = '，补给 ' + inv.join(' ');
    }
    if ((teammatesInHouse || 0) >= 1) {
      state.groupBonus = true;
      state.merit += 3;
      S.addLog(state, '与同屋队友结伴同行：下一次推进消耗 -15%，文明值 +3。', 'good');
    }
    S.addLog(state, '进入「' + house.name + '」避险休整：体力 +' + recover.stamina +
      '、水分 +' + recover.water + '、兴致 +' + recover.morale + '，灾害解除' + giftText + '。', 'good');
    var outcome = checkEnd(state);
    if (outcome) return { ok: true, msg: '补给站休整完成', result: settle(state, outcome) };
    return { ok: true, msg: '已在「' + house.name + '」避险休整，状态回升、灾害解除' + giftText };
  }

  // 进入 3% 概率出现的美食嘉年华：体力、水分、兴致全满，解除扭伤与灾害，补给各 +1，耗时 8 分钟
  function enterCarnival(state) {
    if (!state || state.ended) return { ok: false, msg: '本局已结束' };
    if (state.carnivalUsed) return { ok: false, msg: '已经在嘉年华吃饱喝足了' };
    var c = S.nearCarnival ? S.nearCarnival(state) : null;
    if (!c) return { ok: false, msg: '还没走到美食嘉年华所在的山腰（留意路线上的 🎪 标记）' };
    state.stamina = C.maxStat;
    state.water = C.maxStat;
    state.morale = C.maxStat;
    state.status.injured = false;
    state.disaster = null;
    if (!state.gm) state.minutes += 8;
    state.merit += 8;
    D.SUPPLIES.forEach(function (s) {
      if (state.supplies[s.id] !== undefined) state.supplies[s.id] += 1;
    });
    state.carnivalUsed = true;
    state.groupBonus = true;
    S.addLog(state, '🎪 进入「' + c.name + '」：糖葫芦、烤串、热汤与爆米花管够，体力 / 水分 / 兴致全满，补给各 +1！', 'good');
    var outcome = checkEnd(state);
    return {
      ok: true,
      msg: '🎪 在「' + c.name + '」吃饱喝足：体力、水分、兴致全满，补给各 +1！',
      carnival: c,
      result: outcome ? settle(state, outcome) : null
    };
  }

  // 乘坐缆车：直达上站（普通玩家每局 1 次，按索道单程增加耗时；GM 免费、时间锁定、可重复）
  function rideCableway(state, cw) {
    if (!state || state.ended) return { ok: false, msg: '本局已结束' };
    if (!cw) return { ok: false, msg: '本山暂无缆车' };
    // 索道每局 20% 概率随机开放：未开放时普通玩家不可乘坐（GM 不受限）
    if (!state.gm && state.cableOpen === false) return { ok: false, msg: '🎲 今日索道未开放（每局 20% 概率随机开放），本局请徒步登顶' };
    if (!state.gm && state.cableUsed) return { ok: false, msg: '🚡 本局已乘坐过缆车' };
    if (state.progress >= (cw.toP || 100)) return { ok: false, msg: '已在缆车上站之上，无需再乘' };
    state.cableUsed = true;
    state.progress = S.clamp(Math.max(state.progress, cw.toP), 0, 100);
    if (!state.gm) state.minutes += (cw.minutes || 10);
    S.addLog(state, '🚡 乘坐「' + cw.name + '」凌空直达上站（' + cw.toP + '% 处）' +
      (state.gm ? '，GM 免费直接上缆车。' : '，耗时 ' + (cw.minutes || 10) + ' 分钟。'), 'good');
    var outcome = checkEnd(state);
    return {
      ok: true,
      msg: '🚡 已乘「' + cw.name + '」到达 ' + cw.toP + '% 上站' + (state.gm ? '（GM 免费直达）' : ''),
      result: outcome ? settle(state, outcome) : null
    };
  }

  // GM 专属交通工具：火车 / 汽车 / 飞机 / 火箭，直接登上山顶（普通玩家调用无效）
  var GM_TRAVEL = {
    train: { icon: '🚄', name: '火车', line: '高铁专列沿盘山铁轨一路直达山顶站台' },
    car:   { icon: '🚗', name: '汽车', line: '越野观光车沿盘山公路一路开到山顶停车场' },
    plane: { icon: '✈️', name: '飞机', line: '观光小飞机越过云海直接降落在山顶停机坪' },
    rocket:{ icon: '🚀', name: '火箭', line: '火箭点火升空，眨眼间把你送上山顶' }
  };
  function travelToSummit(state, kind) {
    if (!state || state.ended) return { ok: false, msg: '本局已结束' };
    if (!state.gm) return { ok: false, msg: '👑 仅 GM 账号可使用直达交通工具' };
    var t = GM_TRAVEL[kind];
    if (!t) return { ok: false, msg: '未知交通工具' };
    state.progress = 100;
    S.addLog(state, t.icon + ' GM 乘坐「' + t.name + '」直达山顶：' + t.line + '！', 'good');
    var outcome = checkEnd(state);
    return {
      ok: true,
      msg: t.icon + ' 已乘「' + t.name + '」直达山顶（GM 专属）',
      travel: kind,
      result: outcome ? settle(state, outcome) : null
    };
  }

  // 山林遇虎（5% 概率）：无条件下山，直接以 tiger 结局结算（随后播放担架抬下山动画）
  function tigerDescend(state) {
    if (!state) return { ok: false, msg: '没有进行中的登山' };
    state.tigerDown = true;
    state.disaster = null;
    state.status.injured = false;
    state.downed = true;
    S.addLog(state, '🐅 山林中突然窜出一只老虎！无条件下山，两位救援队员抬起担架把你送下山……', 'bad');
    return { ok: true, result: settle(state, 'tiger') };
  }

  function useSupply(state, id) {
    if (state.ended) return { ok: false, msg: '本局已结束' };
    if (!state.supplies[id]) return { ok: false, msg: '补给已用完' };
    var map = {
      water:   { effects: { water: 30 },                 log: '喝下一瓶水，水分 +30。' },
      snack:   { effects: { stamina: 26 },               log: '嚼完一根能量棒，体力 +26。' },
      tea:     { effects: { stamina: 12, morale: 14 },   log: '捧着热姜茶暖了暖身，体力 +12、兴致 +14。' },
      bandage: { effects: { stamina: 10, clearStatus: true }, log: '贴好创可贴，体力 +10 并解除扭伤。' }
    };
    var item = map[id];
    if (!item) return { ok: false, msg: '未知补给' };
    if (!state.gm) state.supplies[id] -= 1;
    applyEffects(state, item.effects);
    S.addLog(state, item.log, 'good');
    return { ok: true, msg: item.log };
  }

  function gradeOf(score) {
    return score >= 90 ? 'S' : score >= 78 ? 'A' : score >= 62 ? 'B' : score >= 45 ? 'C' : 'D';
  }

  function settle(state, outcome, roster) {
    state.ended = true;
    state.outcome = outcome;
    var minima = (C.closeMinute - C.startHour * 60) - state.minutes;
    var timeBonus = outcome === 'summit' ? Math.max(0, 28 - state.minutes / (12 * (C.lengthMul || 1))) : 0;
    var baseScore = Math.round(
      state.progress * 0.30 +
      state.stamina * 0.24 +
      state.water * 0.18 +
      state.morale * 0.10 +
      state.merit * 0.30 +
      Object.keys(state.visitedHouses || {}).length * 3 +
      timeBonus -
      (state.status.injured ? 10 : 0)
    );
    var score = Math.max(0, Math.min(100, baseScore));
    var R = global.XS_RANK;
    var prelim = {
      outcome: outcome,
      score: score,
      minutes: Math.round(state.minutes),
      progress: Math.round(state.progress),
      playerName: state.playerName,
      zodiacName: state.zodiacName
    };
    var ranking = R ? R.buildRanking(prelim, state, roster) : { rank: 1, total: 12, rows: [], top3: [] };
    if (outcome === 'summit') {
      var rankBonus = ranking.rank === 1 ? 12 : ranking.rank === 2 ? 8 : ranking.rank === 3 ? 4 : 0;
      score = Math.max(0, Math.min(100, score + rankBonus));
      prelim.score = score;
      if (R) ranking = R.buildRanking(prelim, state, roster);
    }
    var grade = gradeOf(score);

    var mountain = D.current ? D.current() : null;
    var mName = mountain ? mountain.name : '香山';
    var diffDef = D.difficultyById ? D.difficultyById(state.difficulty || 'normal') : null;
    var lastNode = D.ROUTE[D.ROUTE.length - 1];
    var summitName = lastNode ? lastNode.name : '山顶';
    var medal = ranking.rank === 1 ? '🥇 第 1 名' : ranking.rank === 2 ? '🥈 第 2 名' :
      ranking.rank === 3 ? '🥉 第 3 名' : '第 ' + ranking.rank + ' 名';

    var titles = {
      summit: '登顶' + mName + '！' + medal,
      exhausted: '体力耗尽，折返下山',
      dehydrated: '严重缺水，提前下撤',
      giveup: '兴致全无，转身返程',
      closed: '景区清场，未能登顶',
      lightning_strike: '开阔山脊遭直击雷，紧急下撤',
      hypothermia: '白毛风失温，停止攀登',
      rockfall: '余震落石，被迫撤离',
      flash_flood: '暴雨山洪，紧急撤退',
      gale_blown: '暴风卷落山道，紧急下撤',
      avalanche_buried: '雪崩掩埋，紧急下撤',
      slip_fall: '陡坡失足，滑坠受伤',
      disaster_rush: '灾害中冒进，失控下撤',
      tiger: '遇见老虎，无条件紧急下山',
      descend: '主动下山离开'
    };
    var descs = {
      summit: '海拔 ' + (mountain ? mountain.altTop : 575) + ' m 的「' + summitName + '」就在脚下，用时 ' +
        Math.round(state.minutes) + ' 分钟，在 ' + ranking.total + ' 位登山者中列第 ' + ranking.rank + ' 名。' +
        (lastNode ? lastNode.intro : '') + '这一路的节奏、补给与抉择，都值了。',
      exhausted: '双腿再也迈不上山道，在半山腰选择安全下撤。下次记得早些休整、备足干粮。',
      dehydrated: '水壶见底，口干发晕，只能沿原路慢慢返回。' + mName + '的路程别低估补水节奏。',
      giveup: '灾害、陡坡与疲惫磨掉了兴致，你决定留着力气改日再来。登山不必硬撑。',
      closed: '看了一眼手机，已是闭园清场时间。没能在天黑前登顶，安全下撤才是第一选择。',
      lightning_strike: '雷电天气切忌停留在开阔山脊或高举金属登山杖，应立即放下杖、撤至低洼背风处或进补给站。',
      hypothermia: '暴风雪中硬顶风前行会迅速失温，应进补给站烤火或退回岩壁背风处等待风势减弱。',
      rockfall: '山体震动时碎石坡与崖壁下最危险，应迅速撤到开阔石台或进补给站暂避。',
      flash_flood: '暴雨时排水沟与低洼谷地易暴发山洪，应穿好雨衣扶栏慢行或就近进补给站避雨。',
      gale_blown: '暴风天气切忌迎风硬冲或直立快走，应压低重心抓住护栏背风慢行，或就近进补给站躲避。',
      avalanche_buried: '雪崩来临时切忌沿雪坡继续硬闯，应立即向侧方横切躲到岩石后，或冲进就近的营地补给站避险。',
      slip_fall: '陡坡、灾害持续或扭伤时严禁加快脚步，请改用慢行 / 稳步，先用补给处理伤势或进站休整。',
      disaster_rush: '灾害持续期间强行加速极易滑坠，须先避险、休整或进补给站解除灾害再继续攀登。',
      tiger: '山林里突然窜出一只老虎，按登山安全规则必须无条件立即下山——两位救援队员用担架把你抬回了山脚。',
      descend: '你主动选择下山离开，救援队员用担架把你安全抬回山脚。'
    };

    return {
      outcome: outcome,
      score: score,
      timeBonus: Math.round(timeBonus),
      rankBonus: outcome === 'summit' ? (ranking.rank === 1 ? 12 : ranking.rank === 2 ? 8 : ranking.rank === 3 ? 4 : 0) : 0,
      grade: grade,
      rank: ranking.rank,
      rankTotal: ranking.total,
      ranking: ranking,
      failReason: state.fatalReason || '',
      mountainId: state.mountainId || (mountain && mountain.id) || 'xiangshan',
      mountainName: mName,
      difficulty: state.difficulty || 'normal',
      difficultyName: diffDef ? diffDef.name : '中等',
      difficultyIcon: diffDef ? diffDef.icon : '🟡',
      difficultyRate: diffDef ? diffDef.rate : 30,
      summitName: summitName,
      quote: mountain ? mountain.quote : '',
      voice: outcome === 'summit' && mountain ? mountain.summitVoice : '',
      title: titles[outcome] || '行程结束',
      desc: descs[outcome] || descs.exhausted,
      minutes: Math.round(state.minutes),
      clock: S.clockText(state.minutes),
      progress: Math.round(state.progress),
      altitude: S.altitudeAt(state.progress),
      stamina: Math.round(state.stamina),
      water: Math.round(state.water),
      morale: Math.round(state.morale),
      merit: state.merit,
      steps: state.steps,
      kitName: state.kitName,
      zodiacId: state.zodiacId,
      zodiacName: state.zodiacName,
      playerName: state.playerName,
      gm: !!state.gm,
      rescued: !!state.rescued,
      safeHouses: Object.keys(state.visitedHouses || {}).length,
      remainingToClose: Math.max(0, minima),
      injured: state.status.injured
    };
  }

  global.XS_ENGINE = {
    advance: advance,
    resolveChoice: resolveChoice,
    useSupply: useSupply,
    enterSafeHouse: enterSafeHouse,
    enterCarnival: enterCarnival,
    rideCableway: rideCableway,
    travelToSummit: travelToSummit,
    GM_TRAVEL: GM_TRAVEL,
    checkEnd: checkEnd,
    setSharedDisaster: setSharedDisaster,
    settle: settle,
    rollWeather: rollWeather,
    altitudePromptFor: altitudePromptFor,
    altitudeService: altitudeService,
    oxygenBreak: oxygenBreak,
    chooseKit: chooseKit,
    rescueFee: rescueFee,
    rescueInfo: rescueInfo,
    planeRescue: planeRescue,
    tigerDescend: tigerDescend,
    ALT_THRESHOLDS: ALT_THRESHOLDS,
    ALT_SERVICES: ALT_SERVICES
  };
})(window);
