/* 香山登顶记 — 视图渲染层（HUD、生肖选择、灾害、安全屋、12 人队伍、弹窗与结算） */
(function (global) {
  'use strict';

  var D = global.XS_DATA;
  var S = global.XS_STATE;
  var Z = global.XS_ZODIAC;
  var M = global.XS_MOUNTAINS;
  var A = global.XS_AUDIO;
  var $ = function (id) { return document.getElementById(id); };

  function profileBounds() {
    var route = D.ROUTE || [];
    var lo = route.length ? route[0].altitude - 20 : 130;
    var hi = route.length ? route[route.length - 1].altitude + 10 : 600;
    return { lo: lo, span: Math.max(40, hi - lo) };
  }
  function profileY(alt) {
    var b = profileBounds();
    return 126 - ((alt - b.lo) / b.span) * 100;
  }
  function difficultyStars(n) {
    return '★'.repeat(Math.max(1, Math.min(5, n || 1))) + '☆'.repeat(Math.max(0, 5 - (n || 1)));
  }

  function buildMountains(selectedId, onPick) {
    var grid = $('mountainGrid');
    if (!grid || !M) return;
    grid.innerHTML = '';
    M.LIST.forEach(function (m) {
      var btn = el('button', 'mountain-card' + (m.id === selectedId ? ' selected' : ''));
      btn.type = 'button';
      btn.dataset.mountain = m.id;
      btn.style.setProperty('--sel', m.css || '#d05a3a');
      btn.title = m.name + ' · ' + m.tag + '：' + m.summary;
      if (m.id === selectedId) btn.appendChild(el('span', 'mc-check', '✓'));
      var top = el('div', 'mc-top');
      top.appendChild(el('span', 'mc-icon', m.icon));
      top.appendChild(el('b', '', m.name));
      btn.appendChild(top);
      btn.appendChild(el('span', 'mc-alt', m.altTop + ' m'));
      btn.appendChild(el('span', 'mc-tag', m.tag));
      btn.appendChild(el('span', 'mc-diff', difficultyStars(m.difficulty)));
      btn.addEventListener('click', function () { onPick(m.id); });
      grid.appendChild(btn);
    });
    paintMountainDetail(selectedId);
  }

  function paintMountainDetail(id) {
    var box = $('mountainDetail');
    var m = M && M.byId(id);
    if (!box || !m) return;
    if ($('mountainPill')) $('mountainPill').textContent = m.icon + ' ' + m.name;
    box.innerHTML = '';
    var head = el('div', 'md-head');
    head.appendChild(el('b', '', m.icon + ' ' + m.name + ' · ' + m.badge));
    head.appendChild(el('span', '', m.region + ' · 难度 ' + difficultyStars(m.difficulty) +
      ' · ' + m.landmarks.length + ' 处著名景点 · ' + m.stations.length + ' 座补给站'));
    box.appendChild(head);
    box.appendChild(el('p', '', m.summary));
    box.appendChild(el('div', 'md-safety', '⚠ ' + m.safety));
    box.appendChild(el('div', 'md-voice', '🎧 开场旁白：' + m.introVoice));
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function buildZodiacs(selectedId, onPick) {
    var grid = $('zodiacGrid');
    grid.innerHTML = '';
    Z.ZODIACS.forEach(function (z) {
      var btn = el('button', 'zodiac-card' + (z.id === selectedId ? ' selected' : ''));
      btn.type = 'button';
      btn.dataset.zodiac = z.id;
      btn.title = z.name + ' · ' + z.tag + '：' + z.desc;
      if (z.id === selectedId) btn.appendChild(el('span', 'zodiac-check', '✓'));
      var wrap = document.createElement('span');
      wrap.innerHTML = Z.avatarSVG(z.id, 52);
      btn.appendChild(wrap.firstChild);
      btn.appendChild(el('b', '', z.name));
      btn.appendChild(el('small', '', z.tag));
      btn.addEventListener('click', function () { onPick(z.id); });
      grid.appendChild(btn);
    });
    paintZodiacDetail(selectedId);
  }

  function paintZodiacDetail(id) {
    var z = Z.byId(id);
    var box = $('zodiacDetail');
    if (!box || !z) return;
    box.innerHTML = '';
    var span = document.createElement('span');
    span.innerHTML = Z.avatarSVG(z.id, 30);
    box.appendChild(span.firstChild);
    box.appendChild(el('b', '', z.name + ' · ' + z.tag));
    box.appendChild(el('span', '', z.desc + '（' + bonusText(z.bonus) + '）'));
  }

  function bonusText(b) {
    var out = [];
    if (b.staminaMul) out.push('体力消耗 ' + Math.round((1 - b.staminaMul) * 100) + '%');
    if (b.waterMul) out.push('水分消耗 ' + Math.round((1 - b.waterMul) * 100) + '%');
    if (b.timeMul) out.push('用时 ' + Math.round((1 - b.timeMul) * 100) + '%');
    if (b.restBonus) out.push('休整 +' + Math.round((b.restBonus - 1) * 100) + '%');
    if (b.disasterResist) out.push('灾害抗性 +' + Math.round(b.disasterResist * 100) + '%');
    if (b.progressBonus) out.push('每步进度 +' + b.progressBonus);
    if (b.moraleBonus) out.push('初始兴致 +' + b.moraleBonus);
    if (b.safeHouseBonus) out.push('安全屋恢复 +' + Math.round((b.safeHouseBonus - 1) * 100) + '%');
    return out.join(' · ') || '均衡天赋';
  }

  function buildKits(selectedId, onPick) {
    var grid = $('kitGrid');
    grid.innerHTML = '';
    D.KITS.forEach(function (kit) {
      var btn = el('button', 'kit-card' + (kit.id === selectedId ? ' selected' : ''));
      btn.type = 'button';
      btn.dataset.kit = kit.id;
      var top = el('div', 'kit-top');
      top.appendChild(el('span', 'kit-icon', kit.icon));
      top.appendChild(el('b', '', kit.name));
      btn.appendChild(top);
      btn.appendChild(el('div', 'kit-tag', kit.tag));
      btn.appendChild(el('p', 'kit-desc', kit.desc));
      var inv = [];
      D.SUPPLIES.forEach(function (s) {
        if (kit.supplies[s.id]) inv.push(s.icon + '×' + kit.supplies[s.id]);
      });
      btn.appendChild(el('div', 'kit-inv', inv.join('　')));
      btn.addEventListener('click', function () { onPick(kit.id); });
      grid.appendChild(btn);
    });
  }

  function buildProfile() {
    var svg = $('profileSvg');
    var pts = D.ROUTE.map(function (n) {
      var x = 20 + (n.progress / 100) * 760;
      var y = profileY(n.altitude);
      return { x: x, y: y, node: n };
    });
    var line = pts.map(function (p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ');
    var area = '20,146 ' + line + ' 780,146';
    var houses = (D.SAFE_HOUSES || []).map(function (h) {
      var hx = 20 + (h.progress / 100) * 760;
      var hy = profileY(S.altitudeAt(h.progress));
      return '<g><line x1="' + hx.toFixed(1) + '" y1="' + (hy - 14).toFixed(1) +
        '" x2="' + hx.toFixed(1) + '" y2="126" stroke="#d8943a" stroke-width="1.2" stroke-dasharray="3 3" opacity=".7"/>' +
        '<text x="' + hx.toFixed(1) + '" y="' + (hy - 18).toFixed(1) + '" text-anchor="middle" font-size="14">🏠</text></g>';
    }).join('');
    svg.innerHTML =
      '<polygon points="' + area + '" fill="rgba(184,92,58,.16)"/>' +
      '<polyline points="' + line + '" fill="none" stroke="#d05a3a" stroke-width="3" stroke-linejoin="round"/>' +
      houses +
      pts.map(function (p, i) {
        return '<circle id="profNode' + i + '" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) +
          '" r="4.5" fill="#fdf6e9" stroke="#b4472c" stroke-width="2"/>';
      }).join('') +
      '<circle id="profHiker" cx="20" cy="126" r="8" fill="#e8593c" stroke="#fff6e5" stroke-width="2.5"/>';

    var labels = $('nodeLabels');
    labels.innerHTML = '';
    D.ROUTE.forEach(function (n, i) {
      var span = el('span', 'node-label spot', n.icon + ' ' + n.name);
      span.style.left = (2.5 + n.progress * 0.95) + '%';
      span.dataset.node = i;
      span.dataset.progress = String(n.progress);
      span.title = '查看景点介绍：' + n.name;
      if (i === 0 || i === D.ROUTE.length - 1) span.classList.add('edge');
      labels.appendChild(span);
    });
  }

  function setScreen(name) {
    document.body.dataset.screen = name;
    $('homeScreen').hidden = name !== 'home';
    $('playScreen').hidden = name !== 'playing';
    $('resultScreen').hidden = name !== 'result';
    var onlyHome = document.querySelectorAll('[data-only="home"]');
    var onlyRun = document.querySelectorAll('[data-only="playing"]');
    for (var i = 0; i < onlyHome.length; i++) onlyHome[i].hidden = name !== 'home';
    for (var j = 0; j < onlyRun.length; j++) onlyRun[j].hidden = name !== 'playing';
  }

  function setWeather(weatherId) {
    document.body.dataset.weather = weatherId;
    var w = D.WEATHERS[weatherId];
    $('weatherPill').textContent = w.icon + ' ' + w.name;
    $('weatherPill').title = w.note;
    var route = D.ROUTE || [];
    var start = route.length ? route[0].name : '山脚';
    var end = route.length ? route[route.length - 1].name : '山顶';
    $('routeTip').textContent = start + ' → ' + end + ' · ' + w.note;
  }

  function renderDisaster(disaster) {
    var banner = $('disasterBanner');
    document.body.dataset.disaster = disaster ? disaster.id : '';
    if (!disaster) {
      banner.hidden = true;
      return;
    }
    var def = S.disasterById(disaster.id);
    if (!def) { banner.hidden = true; return; }
    banner.hidden = false;
    $('disasterIcon').textContent = def.icon;
    $('disasterName').textContent = def.name;
    $('disasterTip').textContent = '全队共同应对 · 躲进补给站可立即解除';
    $('disasterSteps').textContent = '持续 ' + Math.max(1, disaster.stepsLeft || def.persist) + ' 步';
  }

  function renderSafeHouse(state, teammatesInHouse) {
    var bar = $('safeHouseBar');
    var house = state ? S.nearSafeHouse(state.progress) : null;
    if (!house || (state && state.ended)) {
      bar.hidden = true;
      state && (state.inSafeHouse = null);
      return;
    }
    bar.hidden = false;
    $('safeHouseName').textContent = house.icon + ' ' + house.name;
    var used = state && state.visitedHouses && state.visitedHouses[house.id];
    $('safeHouseTip').textContent = used
      ? '已领过补给，仍可避险休整' + (teammatesInHouse ? ' · ' + teammatesInHouse + ' 位队友同站' : '')
      : '可补给、解除灾害并恢复状态' + (teammatesInHouse ? ' · ' + teammatesInHouse + ' 位队友同站' : '');
  }

  function renderTeam(players, selfId, online) {
    var list = $('teamList');
    list.innerHTML = '';
    var Zd = global.XS_ZODIAC;
    var shown = players.slice(0, 12);
    shown.forEach(function (p) {
      var z = Zd.byId(p.zodiacId);
      var li = el('li', 'team-row' + (p.id === selfId ? ' me' : ''));
      li.appendChild(el('span', 'team-avatar', z.emoji));
      li.appendChild(el('span', 'team-name', p.name + (p.id === selfId ? '(我)' : '')));
      var bar = el('span', 'team-prog');
      var fill = el('i', '');
      fill.style.width = Math.round(p.progress || 0) + '%';
      bar.appendChild(fill);
      li.appendChild(bar);
      li.appendChild(el('span', 'team-pct', Math.round(p.progress || 0) + '%'));
      if (p.inSafeHouse) li.appendChild(el('span', 'team-tag', '🏠'));
      else if (p.disaster || p.status && p.status.injured) li.appendChild(el('span', 'team-tag', '⚠'));
      list.appendChild(li);
    });
    $('teamCount').textContent = shown.length + ' / 12 人' + (online ? ' · 在线' : ' · 离线同行');
    $('teamTools').hidden = !online;
  }

  function renderChat(msg) {
    var box = $('teamLog');
    if (!box) return;
    var text = msg.type === 'cheer' ? '💪 ' + msg.name + ' 为队伍加油！'
      : msg.type === 'water' ? '💧 ' + msg.name + ' 分享了补给！'
      : '💬 ' + msg.name + '：' + msg.text;
    var div = el('div', '', text);
    box.appendChild(div);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    box.scrollTop = box.scrollHeight;
  }

  function statBar(id, val) {
    $(id + 'Val').textContent = Math.round(val);
    $(id + 'Bar').style.width = S.clamp(val, 0, 100) + '%';
    var stat = $(id + 'Bar').closest('.stat');
    stat.classList.toggle('low', val <= 25);
    stat.classList.toggle('mid', val > 25 && val <= 50);
  }

  function renderState(state, teammatesInHouse) {
    var seg = S.currentSegment(state);
    var node = S.currentNode(state);
    var w = D.WEATHERS[state.weather];

    setWeather(state.weather);
    renderDisaster(state.disaster);
    renderSafeHouse(state, teammatesInHouse || 0);
    var mountain = D.current ? D.current() : null;
    if ($('mountainPill') && mountain) $('mountainPill').textContent = mountain.icon + ' ' + mountain.name;
    $('placePill').textContent = (node.leaf || node.icon || '📍') + ' ' + node.name;
    $('altPill').textContent = '海拔 ' + S.altitudeAt(state.progress) + ' m';
    $('clockPill').textContent = S.clockText(state.minutes);
    $('progressPct').textContent = Math.round(state.progress) + '%';
    $('progressFill').style.width = state.progress + '%';
    $('progressHiker').style.left = state.progress + '%';

    var hiker = $('profHiker');
    if (hiker) {
      var x = 20 + (state.progress / 100) * 760;
      var y = profileY(S.altitudeAt(state.progress));
      hiker.setAttribute('cx', x.toFixed(1));
      hiker.setAttribute('cy', y.toFixed(1));
    }
    D.ROUTE.forEach(function (n, i) {
      var dot = $('profNode' + i);
      if (dot) dot.setAttribute('fill', state.progress >= n.progress ? '#e8593c' : '#fdf6e9');
      var label = document.querySelector('.node-label[data-node="' + i + '"]');
      if (label) label.classList.toggle('passed', state.progress >= n.progress);
    });

    statBar('stamina', state.stamina);
    statBar('water', state.water);
    statBar('morale', state.morale);
    $('elapsedVal').textContent = Math.round(state.minutes) + ' 分钟';
    $('meritVal').textContent = state.merit;
    $('altitudeVal').textContent = S.altitudeAt(state.progress) + ' m';
    $('gradeVal').textContent = D.GRADE_TEXT[seg.to.grade] + ' ↑';

    var chips = $('statusChips');
    chips.innerHTML = '';
    if (state.disaster) {
      var d = S.disasterById(state.disaster.id);
      chips.appendChild(el('span', 'chip chip-bad', d ? d.icon + ' ' + d.name : '⚠ 灾害中'));
    }
    if (state.status.injured) chips.appendChild(el('span', 'chip chip-bad', '🩹 脚踝扭伤'));
    if (state.groupBonus) chips.appendChild(el('span', 'chip chip-good', '🤝 结伴减耗'));
    if (w.stamina > 1.2 && !state.disaster) chips.appendChild(el('span', 'chip chip-warn', '⚠ 恶劣天气'));
    if (state.progress >= 72) chips.appendChild(el('span', 'chip chip-good', '🍁 高海拔区'));
    if (!chips.children.length) chips.appendChild(el('span', 'chip chip-good', '状态良好'));
    $('statusTag').textContent = state.disaster ? '避险中' :
      (state.status.injured ? '带伤攀登' : (state.stamina <= 25 ? '体力吃紧' : '状态良好'));
    $('nextNodeTip').textContent = '下一站：' + seg.to.name;

    var danger = $('dangerWarn');
    if (danger) {
      var warn = state.disaster ? '⚠ 灾害中严禁「加快脚步」：先避险、休整或进补给站' :
        (seg.to.grade >= 4 ? '⚠ 前方' + D.GRADE_TEXT[seg.to.grade] + '严禁「加快脚步」：请慢行或稳步' :
          (state.status.injured ? '⚠ 脚踝扭伤未处理，严禁「加快脚步」' : ''));
      danger.textContent = warn;
      danger.hidden = !warn;
      var rushBtn = document.querySelector('[data-pace="rush"]');
      if (rushBtn) rushBtn.classList.toggle('pace-danger', !!warn);
    }

    var supplyGrid = $('supplyGrid');
    supplyGrid.innerHTML = '';
    D.SUPPLIES.forEach(function (s) {
      var count = state.supplies[s.id];
      var btn = el('button', 'supply-btn' + (count === 0 ? ' empty' : ''));
      btn.type = 'button';
      btn.disabled = count === 0;
      btn.title = s.desc;
      btn.appendChild(el('kbd', '', s.key));
      btn.appendChild(el('span', 'supply-icon', s.icon));
      btn.appendChild(el('b', '', s.name));
      btn.appendChild(el('small', '', s.effect));
      btn.appendChild(el('em', '', '×' + count));
      btn.addEventListener('click', function () { global.XS_MAIN.useSupply(s.id); });
      supplyGrid.appendChild(btn);
    });

    var logList = $('logList');
    logList.innerHTML = '';
    state.log.slice(0, 8).forEach(function (item) {
      var li = el('li', 'log-item log-' + item.kind);
      li.appendChild(el('span', 'log-time', item.time));
      li.appendChild(el('span', 'log-text', item.text));
      logList.appendChild(li);
    });
    if (!state.log.length) logList.appendChild(el('li', 'log-item log-empty', '从东宫门出发，红叶、灾害与 11 位生肖伙伴都在前面等你。'));
  }

  function renderModal(cfg) {
    var overlay = $('modalOverlay');
    var box = $('modalBox');
    var tag = $('modalTag');
    tag.textContent = cfg.tag || '山中遭遇';
    tag.className = 'modal-tag' + (cfg.disaster ? ' disaster' : '');
    $('modalTitle').textContent = cfg.title || '';
    $('modalDesc').textContent = cfg.desc || '';
    var extra = $('modalExtra');
    extra.innerHTML = cfg.extra || '';
    extra.hidden = !cfg.extra;

    var choices = $('modalChoices');
    choices.innerHTML = '';
    (cfg.choices || []).forEach(function (c, idx) {
      var btn = el('button', 'choice-btn' + (c.safeChoice ? ' safe-choice' : '') + (c.fatalChoice ? ' fatal-choice' : ''));
      btn.type = 'button';
      var head = el('div', 'choice-head');
      head.appendChild(el('span', 'choice-num', String(idx + 1)));
      head.appendChild(el('b', '', c.label));
      btn.appendChild(head);
      if (c.hint) btn.appendChild(el('small', '', c.hint));
      btn.addEventListener('click', function () { c.onClick(); });
      choices.appendChild(btn);
    });
    choices.hidden = !(cfg.choices && cfg.choices.length);

    var foot = $('modalFoot');
    var readBtn = $('modalReadBtn');
    foot.hidden = !cfg.footLabel && !cfg.readText;
    $('modalCloseBtn').textContent = cfg.footLabel || '知道了';
    if (readBtn) {
      readBtn.hidden = !cfg.readText;
      readBtn.onclick = cfg.readText && A ? function () { A.unlock(); A.speak(cfg.readText); } : null;
    }
    overlay.hidden = false;
    box.classList.remove('pop');
    void box.offsetWidth;
    box.classList.add('pop');
  }

  function closeModal() {
    $('modalOverlay').hidden = true;
  }
  function isModalOpen() {
    return !$('modalOverlay').hidden || !$('lobbyOverlay').hidden;
  }

  var toastTimer = null;
  function toast(msg) {
    var node = $('toast');
    node.textContent = msg;
    node.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { node.hidden = true; }, 2400);
  }

  function renderResult(result, record) {
    var summit = result.outcome === 'summit';
    var rank = result.rank || 12;
    var total = result.rankTotal || 12;
    var medalEmoji = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : '🎖';
    $('resultBadge').textContent = summit ? '登顶领奖台 · 结算' : '操作失误 · 行程结束';
    $('resultBadge').className = 'result-badge ' + (summit ? 'win' : 'lose');
    $('resultGrade').textContent = result.grade;
    $('resultGrade').dataset.grade = result.grade;
    $('resultTitle').textContent = result.title;
    $('resultDesc').textContent = result.desc;

    var rankMedal = $('resultRankMedal');
    if (rankMedal) {
      rankMedal.hidden = !summit;
      rankMedal.textContent = medalEmoji + ' 第 ' + rank + ' 名 / 共 ' + total + ' 人';
      rankMedal.dataset.rank = rank <= 3 ? String(rank) : 'other';
    }
    var stageCaption = $('stageCaption');
    if (stageCaption) stageCaption.textContent = summit ? '🏆 站上第 ' + rank + ' 名登讲台' : '⚠ 未登顶 · 已下撤';
    var stageNote = $('stageNote');
    if (stageNote) stageNote.textContent = summit
      ? '用时 ' + result.minutes + ' 分钟 · ' + result.score + ' 分 · 12 位登山者同台合影'
      : (result.failReason || '调整节奏与操作，再冲一次顶峰');

    var items = [
      ['总分', result.score + ' 分（' + result.grade + ' 级）'],
      ['本次用时', result.minutes + ' 分钟 · ' + result.clock],
      ['登顶名次', summit ? ('第 ' + rank + ' 名 / ' + total + ' 人') : '未登顶'],
      ['时间 / 名次加分', '+' + (result.timeBonus || 0) + ' / +' + (result.rankBonus || 0)],
      ['攀登山峰', (result.mountainName || '香山') + ' · ' + result.altitude + ' m'],
      ['卡通生肖', result.zodiacName || '山林虎'],
      ['完成进度', result.progress + '%'],
      ['补给站休整', (result.safeHouses || 0) + ' 次'],
      ['文明值', result.merit],
      ['装备方案', result.kitName],
      ['剩余体力 / 水分', Math.round(result.stamina) + ' / ' + Math.round(result.water)],
      ['同行人数', total + ' 人']
    ];
    var grid = $('resultGrid');
    grid.innerHTML = '';
    items.forEach(function (it) {
      var cell = el('div', 'result-cell');
      cell.appendChild(el('span', '', it[0]));
      cell.appendChild(el('b', '', String(it[1])));
      grid.appendChild(cell);
    });

    var board = $('resultRankList');
    if (board) {
      board.innerHTML = '';
      var rows = (result.ranking && result.ranking.rows) || [];
      if (rows.length) {
        var title = el('div', 'board-title');
        title.appendChild(el('span', '', '🏆 本次登顶排行'));
        title.appendChild(el('small', '', '登顶按用时排序，同时间看分数'));
        board.appendChild(title);
        var show = rows.slice(0, 3);
        if (rank > 3 && rows[rank - 1]) show = show.concat([rows[rank - 1]]);
        show.forEach(function (r) {
          var line = el('div', 'board-row' + (r.isMe ? ' me' : ''));
          line.appendChild(el('span', 'board-pos', (r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : r.rank === 3 ? '🥉' : String(r.rank))));
          line.appendChild(el('span', 'board-name', (r.isMe ? '我 · ' : '') + r.name + '（' + (r.zodiacName || '山友') + '）'));
          line.appendChild(el('span', 'board-meta', r.outcome === 'summit'
            ? (r.minutes + ' 分 · ' + r.score + ' 分') : ('进度 ' + r.progress + '%')));
          board.appendChild(line);
        });
        board.hidden = false;
      } else board.hidden = true;
    }

    var hist = $('resultHistory');
    if (hist) {
      hist.innerHTML = '';
      var list = (record && record.history) || [];
      if (list.length) {
        var hTitle = el('div', 'board-title');
        hTitle.appendChild(el('span', '', '📒 本山历史成绩（本机保存）'));
        hTitle.appendChild(el('small', '', '累计 ' + (record.runs || 0) + ' 次 · 登顶 ' + (record.summits || 0) + ' 次'));
        hist.appendChild(hTitle);
        list.slice(0, 3).forEach(function (h) {
          var line = el('div', 'history-row');
          var left = el('span', '', (h.at || '') + ' · ' + (h.outcome === 'summit' ? ('第 ' + h.rank + ' 名') : '未登顶'));
          var right = el('b', '', (h.minutes || 0) + ' 分 / ' + (h.score || 0) + ' 分（' + (h.grade || '-') + '）');
          line.appendChild(left);
          line.appendChild(right);
          hist.appendChild(line);
        });
        hist.hidden = false;
      } else hist.hidden = true;
    }

    var quote = summit
      ? (result.quote || '每一步都算数，山顶的风值得这一路攀登。')
      : '操作失误也会让人成长：灾害先避险，陡坡慢行，及时进补给站，再冲一次顶峰。';
    $('resultQuote').textContent = quote;

    if (record && record.best) {
      $('bestLine').textContent = '最佳成绩：' + record.best.score + ' 分（' + record.best.grade + '级 · 第 ' +
        (record.best.rank || '-') + ' 名）· 用时 ' + Math.round(record.best.minutes) + ' 分钟' +
        (record.bestTime ? ' · 最快 ' + Math.round(record.bestTime.minutes) + ' 分钟' : '') +
        ' · 累计出行 ' + record.runs + ' 次';
    }
    setScreen('result');
  }

  function openSpotManual(mountain, state) {
    var m = mountain || (D.current ? D.current() : null);
    if (!m || !$('spotList')) return;
    var progress = state ? state.progress : -1;
    $('spotTitle').textContent = m.icon + ' ' + m.name + ' · ' + m.landmarks.length + ' 处著名景点';
    $('spotDetail').hidden = true;
    var list = $('spotList');
    list.innerHTML = '';
    var activeBtn = null;
    function select(node, btn) {
      if (activeBtn) activeBtn.classList.remove('active');
      activeBtn = btn;
      btn.classList.add('active');
      $('spotDetail').hidden = false;
      $('spotDetailName').textContent = node.icon + ' ' + node.name;
      $('spotDetailAlt').textContent = '海拔 ' + node.alt + ' m · ' + node.scene;
      $('spotDetailText').textContent = node.intro;
      $('spotReadBtn').onclick = A ? function () { A.unlock(); A.speak(node.name + '。' + node.intro); } : null;
    }
    m.landmarks.forEach(function (node) {
      var passed = progress >= node.p;
      var btn = el('button', 'spot-item' + (passed ? ' passed' : ''));
      btn.type = 'button';
      btn.appendChild(el('span', 'si-icon', node.icon));
      btn.appendChild(el('span', 'si-name', node.name));
      btn.appendChild(el('span', 'si-alt', node.alt + ' m'));
      btn.appendChild(el('span', 'si-state', passed ? '✓ 已抵达' : '未抵达'));
      btn.addEventListener('click', function () { select(node, btn); });
      list.appendChild(btn);
    });
    $('spotOverlay').hidden = false;
  }
  function closeSpotManual() { if ($('spotOverlay')) $('spotOverlay').hidden = true; }
  function isSpotOpen() { return !($('spotOverlay') && $('spotOverlay').hidden); }

  global.XS_RENDER = {
    el: el,
    buildMountains: buildMountains,
    paintMountainDetail: paintMountainDetail,
    openSpotManual: openSpotManual,
    closeSpotManual: closeSpotManual,
    isSpotOpen: isSpotOpen,
    buildZodiacs: buildZodiacs,
    paintZodiacDetail: paintZodiacDetail,
    buildKits: buildKits,
    buildProfile: buildProfile,
    setScreen: setScreen,
    setWeather: setWeather,
    renderDisaster: renderDisaster,
    renderSafeHouse: renderSafeHouse,
    renderTeam: renderTeam,
    renderChat: renderChat,
    renderState: renderState,
    renderModal: renderModal,
    closeModal: closeModal,
    isModalOpen: isModalOpen,
    toast: toast,
    renderResult: renderResult
  };
})(window);
