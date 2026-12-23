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
  function applyEffects(state, effects) {
    if (!effects) return [];
    var messages = [];
    var e = effects;
    var b = S.getZodiacBonus(state);
    var resist = b.disasterResist || 0;

    if (e.progress) state.progress = S.clamp(state.progress + e.progress, 0, 100);
    if (e.stamina) state.stamina = S.clamp(state.stamina + e.stamina, 0, C.maxStat);
    if (e.water) state.water = S.clamp(state.water + e.water, 0, C.maxStat);
    if (e.morale) {
      var mm = e.morale < 0 ? e.morale * (b.moraleDecayMul || 1) : e.morale;
      state.morale = S.clamp(state.morale + mm, 0, C.maxStat);
    }
    if (e.merit) state.merit += e.merit;
    if (e.minutes) state.minutes = Math.max(0, state.minutes + e.minutes);

    if (e.supply) {
      Object.keys(e.supply).forEach(function (id) {
        if (state.supplies[id] !== undefined) {
          state.supplies[id] = Math.max(0, state.supplies[id] + e.supply[id]);
        }
      });
    }
    if (e.status === 'injured' && !state.status.injured) {
      state.status.injured = true;
      messages.push('脚踝有些扭伤：之后体力消耗增加 35%，可用创可贴处理。');
    }
    if (e.clearStatus && state.status.injured) {
      state.status.injured = false;
      messages.push('扭伤已妥善处理，步子重新稳了。');
    }
    if (e.riskSlip && rand() < e.riskSlip * (1 - resist * 0.6)) {
      state.status.injured = true;
      state.stamina = S.clamp(state.stamina - 12, 0, C.maxStat);
      messages.push('脚下打滑扭到了脚踝！体力 -12，后续体力消耗增加。');
    }
    if (e.riskInjury && rand() < e.riskInjury * (1 - resist)) {
      state.status.injured = true;
      state.stamina = S.clamp(state.stamina - 14, 0, C.maxStat);
      state.morale = S.clamp(state.morale - 5, 0, C.maxStat);
      messages.push('被碎石或闷雷波及受了伤：体力 -14、兴致 -5，之后体力消耗增加。');
    }
    if (e.riskLost && rand() < e.riskLost) {
      state.minutes += 24;
      state.water = S.clamp(state.water - 8, 0, C.maxStat);
      state.morale = S.clamp(state.morale - 6, 0, C.maxStat);
      messages.push('雾里绕了远路：多花 24 分钟、水分 -8、兴致 -6。');
    }
    return messages;
  }

  function checkEnd(state) {
    if (state.progress >= 100) return 'summit';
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
    var candidates = (D.DISASTERS || []).filter(function (d) {
      return state.progress >= (d.minProgress || 0) && d.id !== (state.lastDisasterId || '');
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
    var diff = mountain ? (mountain.difficulty || 2) : 2;
    var topAlt = mountain ? mountain.altTop : 575;
    var heightMul = 1 + Math.log(Math.max(1, topAlt / 575)) * 0.07 + Math.max(0, diff - 2) * 0.025;
    var crossed = [], passed = [];
    function done(res) { res.landmarks = crossed; res.stations = passed; return res; }

    state.steps += 1;
    var seg = S.currentSegment(state);
    var kit = D.KITS.filter(function (k) { return k.id === state.kitId; })[0] || D.KITS[1];
    var b = S.getZodiacBonus(state);
    var w = D.WEATHERS[state.weather];
    var df = C.difficulty || {};
    var gainAlt = Math.max(0, seg.to.altitude - (mountain ? mountain.altStart : 150));
    var altitudeFactor = Math.min(2.5, (1 + gainAlt / 1300) * heightMul);
    var injureMul = state.status.injured ? 1.35 : 1;
    var groupMul = state.groupBonus ? 0.85 : 1;
    state.groupBonus = false;

    // 高难度操作判定：灾害 / 险陡坡 / 扭伤状态下严禁加快脚步
    if (paceId === 'rush') {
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
      applyEffects(state, { stamina: restGain, water: pace.water, morale: pace.morale, minutes: pace.minutes });
      S.addLog(state, '在石阶旁歇脚 ' + pace.minutes + ' 分钟，体力 +' + restGain + '。', 'good');
    } else {
      var staminaCost = (5.6 + seg.to.grade * 3.1) * altitudeFactor * pace.staminaMul * w.stamina *
        kit.staminaMul * injureMul * (b.staminaMul || 1) * groupMul * (df.staminaMul || 1);
      var waterCost = (3.4 + seg.to.grade * 1.05) * pace.waterMul * w.water * (b.waterMul || 1) *
        groupMul * (df.waterMul || 1);
      var timeCost = (10 + seg.to.grade * 3.2) * pace.timeMul * w.time * kit.timeMul *
        (b.timeMul || 1) * (df.timeMul || 1);

      var before = state.progress;
      applyEffects(state, {
        progress: pace.progress + (b.progressBonus || 0),
        stamina: -staminaCost,
        water: -waterCost,
        morale: pace.morale + w.morale * 0.35,
        minutes: timeCost
      });
      S.addLog(
        state,
        pace.label + '至 ' + S.altitudeAt(state.progress) + ' m，体力 -' + Math.round(staminaCost) +
        '、水分 -' + Math.round(waterCost) + '。',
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

      if (pace.injuryRisk && rand() < pace.injuryRisk * (1 - (b.disasterResist || 0))) {
        applyEffects(state, { status: 'injured' });
        S.addLog(state, '脚步太快踩上松石，扭了一下脚踝！', 'bad');
      }
    }

    // 灾害持续影响
    var newHouse = S.nearSafeHouse(state.progress);
    if (state.disaster) {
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

    var outcome = checkEnd(state);
    if (outcome) return done({ kind: 'result', result: settle(state, outcome, roster) });

    if (state.steps % C.weatherShiftEvery === 0) {
      var nw = rollWeather(state);
      S.addLog(state, '天气转为「' + D.WEATHERS[nw].name + '」：' + D.WEATHERS[nw].note + '。', 'weather');
    }

    if (paceId !== 'rest') {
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

      // 突发灾害：多人联机时由服务器统一广播；单人房间或离线时本地掷出
      var canDisaster = (!state.online || state.soloRoom) && !state.disaster &&
        (state.steps - state.lastDisasterStep) >= C.disasterCooldown;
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
    state.supplies[id] -= 1;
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
    var timeBonus = outcome === 'summit' ? Math.max(0, 28 - state.minutes / 12) : 0;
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
      slip_fall: '陡坡失足，滑坠受伤',
      disaster_rush: '灾害中冒进，失控下撤'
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
      slip_fall: '陡坡、灾害持续或扭伤时严禁加快脚步，请改用慢行 / 稳步，先用补给处理伤势或进站休整。',
      disaster_rush: '灾害持续期间强行加速极易滑坠，须先避险、休整或进补给站解除灾害再继续攀登。'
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
      zodiacName: state.zodiacName,
      playerName: state.playerName,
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
    setSharedDisaster: setSharedDisaster,
    settle: settle,
    rollWeather: rollWeather
  };
})(window);
