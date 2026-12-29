/* 登顶排名（离线 24 只生肖对手 + 玩家 / 联机成绩排序） */
(function (global) {
  'use strict';

  var SPEED = {
    horse: 0.82, rabbit: 0.86, dragon: 0.88, monkey: 0.92, tiger: 0.95,
    rooster: 0.99, snake: 1.01, dog: 1.04, rat: 1.06, ox: 1.10,
    goat: 1.13, pig: 1.16
  };

  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < String(str).length; i++) {
      h ^= String(str).charCodeAt(i);
      h = Math.imul ? Math.imul(h, 16777619) : (h * 16777619);
    }
    return Math.abs(h) % 10000;
  }

  function baseMinutes(mountain) {
    var diff = mountain ? (mountain.difficulty || 2) : 2;
    var alt = mountain ? (mountain.altTop || 575) : 575;
    return 325 + diff * 10 + Math.max(0, alt - 575) * 0.04;
  }

  // 为 24 只离线生肖同伴（12 生肖各 2 只）生成可复现的预计完赛时间/分数
  function companionPlans(mountain, myZodiacId, seed) {
    var Z = global.XS_ZODIAC;
    var list = Z ? (Z.LIST || Z.ZODIACS || []) : [];
    var base = baseMinutes(mountain);
    var seedNum = hash((mountain && mountain.id ? mountain.id : 'xiangshan') + ':' + (seed || ''));
    var plans = [];
    var seq = 0;
    for (var i = 0; i < list.length; i++) {
      var z = list[i];
      for (var copy = 0; copy < 2; copy++) {
        seq += 1;
        var jitter = ((hash(z.id + ':' + copy + ':' + seedNum) % 29) - 14) / 100; // ±14%
        var factor = (SPEED[z.id] || 1.0) + jitter + copy * 0.02;
        var minutes = Math.max(45, Math.round(base * factor));
        var score = Math.max(55, Math.min(96, Math.round(96 - (minutes - base * 0.82) * 0.19)));
        plans.push({
          id: 'ai_' + z.id + '_' + (copy + 1),
          name: '登山小白' + seq,
          zodiacId: z.id,
          isAI: true,
          finishMin: minutes,
          score: score
        });
      }
    }
    return plans;
  }

  // 生成最终榜单；玩家登顶按用时优先，未登顶按进度排后
  function buildRanking(result, state, roster) {
    var Z = global.XS_ZODIAC;
    var mountain = global.XS_DATA && global.XS_DATA.current ? global.XS_DATA.current() : null;
    var myZodiac = state && state.zodiacId ? state.zodiacId : 'tiger';
    var rows = [];
    var online = !!(state && state.online && !state.soloRoom && roster && roster.length > 1);

    rows.push({
      id: 'me',
      name: (result && result.playerName) || '登山者',
      zodiacName: (result && result.zodiacName) || (Z && Z.byId(myZodiac) ? Z.byId(myZodiac).name : '山林虎'),
      isMe: true,
      outcome: result ? result.outcome : 'exhausted',
      minutes: result ? Math.round(result.minutes) : 0,
      score: result ? result.score : 0,
      progress: result ? result.progress : 0
    });

    if (online) {
      roster.forEach(function (p) {
        if (!p || String(p.id) === String(state.id) || p.isMe) return;
        var z = Z && Z.byId ? Z.byId(p.zodiacId || 'rabbit') : null;
        rows.push({
          id: p.id,
          name: p.name || '山友',
          zodiacName: z ? z.name : '生肖伙伴',
          isMe: false,
          outcome: p.outcome === 'summit' || (p.progress || 0) >= 100 ? 'summit' : 'climbing',
          minutes: p.minutes || 0,
          score: p.score || 0,
          progress: Math.round(p.progress || 0)
        });
      });
    } else {
      var plans = companionPlans(mountain, myZodiac, (state && state.playerName) || '');
      var playerMinutes = result ? result.minutes : 0;
      var playerSummit = result && result.outcome === 'summit';
      plans.forEach(function (p) {
        var z = Z && Z.byId ? Z.byId(p.zodiacId) : null;
        var finished = playerSummit && p.finishMin <= playerMinutes;
        rows.push({
          id: p.id,
          name: p.name,
          zodiacName: z ? z.name : '生肖伙伴',
          isMe: false,
          outcome: finished ? 'summit' : 'climbing',
          minutes: finished ? p.finishMin : 0,
          score: finished ? p.score : 0,
          progress: finished ? 100 : Math.max(0, Math.min(99, Math.round(20 + p.finishMin * 0.32)))
        });
      });
    }

    rows.sort(function (a, b) {
      var as = a.outcome === 'summit' ? 1 : 0;
      var bs = b.outcome === 'summit' ? 1 : 0;
      if (as !== bs) return bs - as;
      if (as) {
        var am = a.minutes || 9999, bm = b.minutes || 9999;
        if (am !== bm) return am - bm;
        return (b.score || 0) - (a.score || 0);
      }
      return (b.progress || 0) - (a.progress || 0);
    });

    var myRank = 1;
    for (var i = 0; i < rows.length; i++) {
      rows[i].rank = i + 1;
      if (rows[i].isMe) myRank = i + 1;
    }
    return { rank: myRank, total: rows.length, rows: rows, top3: rows.slice(0, 3) };
  }

  global.XS_RANK = {
    baseMinutes: baseMinutes,
    companionPlans: companionPlans,
    buildRanking: buildRanking
  };
})(window);
