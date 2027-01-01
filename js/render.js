/* 香山登顶记 — 视图渲染层（HUD、生肖选择、灾害、安全屋、同行队伍、弹窗与结算） */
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

  var MOUNTAIN_GROUPS = [
    { id: 'beijing', label: '🏙 北京 · 15 座' },
    { id: 'sanyue', label: '⛩ 三山五岳 · 8 座' },
    { id: 'province', label: '🗺 全国 31 省 · 315 座' },
    { id: 'hidden', label: '🗝 隐藏山 · 待定' }
  ];

  function buildMountains(selectedId, onPick, nav) {
    var grid = $('mountainGrid');
    if (!grid || !M) return;
    nav = nav || {};
    var cur = M.byId(selectedId) || {};
    var group = nav.group || cur.group || 'beijing';
    var province = nav.province || cur.province || '北京';
    // 31 省雪山逐级解锁：未解锁时隐藏（0 次登顶 0 省，1 座 10 省，2 座 20 省，3 座 30 省，5 座 31 省含西藏）
    var unlockedProv = S.unlockedProvinces ? S.unlockedProvinces(S.loadTotalSummits ? S.loadTotalSummits() : 0) : (M.PROVINCES || []).slice();
    var totalSummits = S.loadTotalSummits ? S.loadTotalSummits() : 0;
    var isKids = document.body.classList.contains('kids');
    var gmActive = !!(S.isGmActive && S.isGmActive());
    var unlockedHidden = S.loadHiddenUnlocked ? S.loadHiddenUnlocked() : [];
    var hiddenAll = (M.HIDDEN && M.HIDDEN.length) ? M.HIDDEN : M.LIST.filter(function (m) { return m.group === 'hidden'; });
    if (gmActive) unlockedHidden = hiddenAll.map(function (m) { return m.id; }); // GM 可进入任何隐藏山

    // 分组标签：北京 / 三山五岳 / 全国 31 省 / 隐藏山
    var tabs = $('mountainTabs');
    if (tabs) {
      tabs.innerHTML = '';
      MOUNTAIN_GROUPS.forEach(function (g) {
        var label = g.label;
        if (g.id === 'province') {
          label = unlockedProv.length
            ? '🗺 全国 31 省 · 已解锁 ' + unlockedProv.length + '/31'
            : (isKids ? '🗺 全国 31 省 · 🔒 登顶 1 座山开启' : '🗺 全国 31 省 · 🔒 待解锁');
        } else if (g.id === 'hidden') {
          label = '🗝 隐藏山 · ' + (unlockedHidden.length ? ('已开启 ' + unlockedHidden.length + '/' + hiddenAll.length) : '待定 🪙' + ((S.HIDDEN_COST) || 20));
        } else if (isKids && !gmActive && totalSummits < 1) {
          if (g.id === 'beijing') label = '🏙 北京 · 先登香山';
          else if (g.id === 'sanyue') label = '⛩ 三山五岳 · 🔒 登顶 1 座山开启';
        }
        var b = el('button', 'm-group-btn' + (g.id === group ? ' selected' : ''), label);
        b.type = 'button';
        b.dataset.group = g.id;
        b.addEventListener('click', function () { if (nav.onGroup) nav.onGroup(g.id); });
        tabs.appendChild(b);
      });
    }
    // 省份下拉（选中「全国 31 省」时显示）：只列出已解锁的省份
    var row = $('provinceRow'), sel = $('provinceSelect');
    if (row) row.hidden = group !== 'province';
    if (sel && M.PROVINCES) {
      if (sel.options.length !== Math.max(1, unlockedProv.length)) {
        sel.innerHTML = '';
        if (unlockedProv.length) {
          unlockedProv.forEach(function (pn) {
            var o = document.createElement('option');
            o.value = pn; o.textContent = pn;
            sel.appendChild(o);
          });
        } else {
          var o0 = document.createElement('option');
          o0.value = ''; o0.textContent = '🔒 暂无已解锁省份';
          sel.appendChild(o0);
        }
      }
      if (unlockedProv.indexOf(province) >= 0) sel.value = province;
      else if (unlockedProv.length) sel.value = unlockedProv[0];
      sel.onchange = function () { if (nav.onProvince) nav.onProvince(sel.value); };
    }

    var list = M.LIST.filter(function (m) {
      if (group === 'province') return m.province === province && unlockedProv.indexOf(m.province) >= 0;
      if (isKids && !gmActive && totalSummits < 1) {
        if (group === 'beijing') return m.id === 'xiangshan'; // 第一次登山只开放北京香山
        if (group === 'sanyue') return false;                   // 登顶 1 座山后开启三山五岳
      }
      return m.group === group;
    });
    grid.innerHTML = '';
    if (!list.length && group === 'province') {
      var hint = el('div', 'grid-locked');
      hint.appendChild(el('b', '', isKids ? '🔒 全国 31 省名山还没开启' : '🔒 全国 31 省雪山尚未解锁'));
      hint.appendChild(el('span', '', isKids
        ? '现在已登顶 ' + totalSummits + ' 座山 · 再登顶 ' + Math.max(0, 1 - totalSummits) + ' 座就开启全国 31 省所有名山啦'
        : '目前累计登顶 ' + totalSummits + ' 座 · 已解锁 ' + unlockedProv.length + ' 个省份（由北向南、由东向西依次解锁）'));
      if (!isKids) hint.appendChild(el('span', '', '成功登顶 1 座解锁 10 个省份 · 2 座解锁 20 个 · 3 座解锁 30 个 · 5 座解锁最后的西藏（共 31 省）'));
      grid.appendChild(hint);
    }
    if (!list.length && isKids && !gmActive && totalSummits < 1 && group === 'sanyue') {
      var syHint = el('div', 'grid-locked');
      syHint.appendChild(el('b', '', '🔒 三山五岳还没开启'));
      syHint.appendChild(el('span', '', '登顶北京香山获得 1 枚金币后，就会同时开启三山五岳和北京全部名山啦'));
      grid.appendChild(syHint);
    }
    if (isKids && !gmActive && totalSummits < 1 && group === 'beijing') {
      var bjHint = el('div', 'grid-locked');
      bjHint.appendChild(el('b', '', '🍁 第一次登山，先从北京香山出发吧'));
      bjHint.appendChild(el('span', '', '登顶香山获得 1 枚金币后，开启北京全部名山 + 三山五岳 + 全国 31 省 + 赛车场'));
      grid.appendChild(bjHint);
    }
    if (group === 'hidden' && list.length) {
      var hHint = el('div', 'grid-locked hidden-hint');
      hHint.appendChild(el('b', '', '🗝 隐藏山 · 待定'));
      hHint.appendChild(el('span', '', '每座隐藏山需花费 ' + ((S.HIDDEN_COST) || 20) + ' 枚金币开启；已开启 ' + unlockedHidden.length + '/' + list.length + ' 座'));
      grid.appendChild(hHint);
    }
    list.forEach(function (m) {
      var hiddenLocked = group === 'hidden' && unlockedHidden.indexOf(m.id) < 0;
      var btn = el('button', 'mountain-card' + (m.id === selectedId ? ' selected' : '') + (hiddenLocked ? ' hidden-locked' : ''));
      btn.type = 'button';
      btn.dataset.mountain = m.id;
      btn.style.setProperty('--sel', m.css || '#d05a3a');
      btn.title = m.name + ' · ' + m.tag + '：' + m.summary;
      if (m.id === selectedId) btn.appendChild(el('span', 'mc-check', '✓'));
      var top = el('div', 'mc-top');
      top.appendChild(el('span', 'mc-icon', m.icon));
      top.appendChild(el('b', '', m.name));
      btn.appendChild(top);
      if (hiddenLocked) {
        btn.appendChild(el('span', 'mc-alt', '🔒 未开启'));
        btn.appendChild(el('span', 'mc-tag', '🪙 ' + ((S.HIDDEN_COST) || 20) + ' 金币开启'));
        btn.appendChild(el('span', 'mc-diff', '待定'));
      } else {
        btn.appendChild(el('span', 'mc-alt', m.altTop + ' m'));
        btn.appendChild(el('span', 'mc-tag', m.tag));
        btn.appendChild(el('span', 'mc-diff', difficultyStars(m.difficulty)));
        var fee = D.coinFeeFor ? D.coinFeeFor(m) : 0;
        if (fee > 0) {
          var freeTry = S.freePeakLeft && S.freePeakLeft(m.altTop);
          btn.appendChild(el('span', 'mc-fee', freeTry ? '🎫 首次免费 · 原 🪙 ' + fee : '🪙 进山 ' + fee));
        }
      }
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
      ' · 本山原地休整限 ' + (m.restLimit || 0) + ' 次 · ' + m.landmarks.length + ' 处著名景点 · ' + m.stations.length + ' 座补给站'));
    box.appendChild(head);
    var fee = D.coinFeeFor ? D.coinFeeFor(m) : 0;
    var diffs = D.allowedDifficulties ? D.allowedDifficulties(m).map(function (d) { return d.icon + d.name; }).join(' / ') : '';
    var tags = [];
    if (m.snowZone || (D.isSnowMountain && D.isSnowMountain(m))) tags.push('🏔 雪山 · 白雪茫茫');
    if (fee > 0) tags.push('🪙 高海拔进山费 ' + fee + ' 金币（每登顶一座山奖励 1 金币）' +
      ((S.freePeakLeft && S.freePeakLeft(m.altTop)) ? ' · 🎫 本档高峰首次可免金币尝试 1 次' : ''));
    if (diffs) tags.push('⛰ 可选难度：' + diffs);
    if (m.landmarks && m.landmarks.length && m.landmarks[0].icon === '🏕️') {
      tags.push('⛺ 沿途高山营地：' + m.landmarks.map(function (l) { return l.name; }).join(' → '));
    }
    if (tags.length) box.appendChild(el('div', 'md-tags', tags.join(' ｜ ')));
    // 山峰介绍更短：只显示一句话摘要，详细山峰介绍 / 缆车 / 开场旁白默认隐藏，点击展开
    var shortText = m.summary || '';
    if (shortText.length > 34) shortText = shortText.slice(0, 34) + '…';
    box.appendChild(el('p', 'md-short', shortText));
    var cwText = m.cableways && m.cableways.length
      ? '🚡 缆车：' + m.cableways.map(function (c) {
        return c.name + '（下站 ' + c.fromP + '% → 上站 ' + c.toP + '% · ' + c.note + '）';
      }).join('；')
      : '🚡 本山暂无缆车';
    var rrText = m.restrooms && m.restrooms.length
      ? '🚻 洗手间 ' + m.restrooms.length + ' 处：' + m.restrooms.map(function (r) { return r.name; }).join('、')
      : '';
    var details = document.createElement('details');
    details.className = 'md-more';
    details.open = false;
    var sum = document.createElement('summary');
    sum.textContent = '展开山峰介绍 · 缆车 · 开场旁白';
    details.appendChild(sum);
    var body = el('div', 'md-body');
    body.appendChild(el('p', '', m.summary));
    body.appendChild(el('div', 'md-safety', '⚠ ' + m.safety));
    body.appendChild(el('div', 'md-facility', cwText + (rrText ? ' ｜ ' + rrText : '')));
    body.appendChild(el('div', 'md-voice', '🎧 开场旁白：' + m.introVoice));
    details.appendChild(body);
    box.appendChild(details);
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  var zodiacExpanded = false; // 生肖卡片默认只显示前 6 个，其余折叠

  function buildZodiacs(selectedId, onPick, unlocked) {
    var grid = $('zodiacGrid');
    if (!grid) return;
    grid.innerHTML = '';
    // 生肖解锁：开局只有一只（默认机灵鼠），每成功登顶一座山解锁一只；未解锁的卡片显示 🔒 不可选
    var lockedIds = [];
    if (unlocked && Z && Z.ZODIACS) {
      Z.ZODIACS.forEach(function (z) { if (unlocked.indexOf(z.id) < 0) lockedIds.push(z.id); });
    }
    function isLocked(id) { return lockedIds.indexOf(id) >= 0; }
    var selIdx = -1;
    Z.ZODIACS.forEach(function (z, i) { if (z.id === selectedId) selIdx = i; });
    if (selIdx >= 6) zodiacExpanded = true; // 选中的生肖在被折叠的后半区时自动展开
    var shown = zodiacExpanded ? Z.ZODIACS : Z.ZODIACS.slice(0, 6);
    shown.forEach(function (z) {
      var lock = isLocked(z.id);
      var btn = el('button', 'zodiac-card' + (z.id === selectedId ? ' selected' : '') + (lock ? ' zodiac-locked' : ''));
      btn.type = 'button';
      btn.dataset.zodiac = z.id;
      btn.title = lock
        ? (z.name + ' · 🔒 尚未解锁：每成功登顶一座山解锁一只新生肖')
        : (z.name + ' · ' + z.tag + '：' + z.desc);
      if (lock) btn.appendChild(el('span', 'zodiac-lock', '🔒'));
      if (z.id === selectedId) btn.appendChild(el('span', 'zodiac-check', '✓'));
      var wrap = document.createElement('span');
      wrap.innerHTML = Z.avatarSVG(z.id, 52);
      btn.appendChild(wrap.firstChild);
      btn.appendChild(el('b', '', z.name));
      btn.appendChild(el('small', '', lock ? '登顶解锁' : z.tag));
      btn.addEventListener('click', function () { onPick(z.id); });
      grid.appendChild(btn);
    });
    // 折叠 / 展开其余 6 个生肖
    var more = el('button', 'zodiac-card zodiac-more-btn');
    more.type = 'button';
    more.title = zodiacExpanded ? '收起后半区生肖' : '展开其余 6 个生肖';
    more.appendChild(el('b', '', zodiacExpanded ? '收起 ▴' : '展开其余 6 个'));
    more.appendChild(el('small', '', zodiacExpanded ? '只显示前 6 个' : '还有 6 个生肖'));
    more.addEventListener('click', function () { zodiacExpanded = !zodiacExpanded; buildZodiacs(selectedId, onPick, unlocked); });
    grid.appendChild(more);
    // 生肖之后追加 GM 账号入口（单独输入密码 888 登录）
    var gm = Z.GM_ACCOUNT || { id: 'gm', name: 'GM 管理员', tag: '全满 · 无视灾害' };
    var gmBtn = el('button', 'zodiac-card zodiac-card-gm' + (selectedId === 'gm' ? ' selected' : ''));
    gmBtn.type = 'button';
    gmBtn.dataset.zodiac = 'gm';
    gmBtn.title = gm.name + ' · ' + gm.tag + '：' + gm.desc;
    if (selectedId === 'gm') gmBtn.appendChild(el('span', 'zodiac-check', '✓'));
    var gmLogged = !!(S && S.isGmActive && S.isGmActive());
    var gmWrap = document.createElement('span');
    gmWrap.innerHTML = Z.avatarSVG('gm', 52);
    gmBtn.appendChild(gmWrap.firstChild);
    gmBtn.appendChild(el('b', '', 'GM 账号'));
    gmBtn.appendChild(el('small', '', gmLogged ? '👑 已登录 · 任选山与生肖' : '👑 管理员'));
    gmBtn.addEventListener('click', function () { onPick('gm'); });
    grid.appendChild(gmBtn);
    // 徒步大佬账号：花 5 金币更换，权利等同 GM 账号
    var hk = Z.HIKER_ACCOUNT;
    if (hk) {
      var hkBtn = el('button', 'zodiac-card zodiac-card-hiker' + (selectedId === 'hiker' ? ' selected' : ''));
      hkBtn.type = 'button';
      hkBtn.dataset.zodiac = 'hiker';
      hkBtn.title = hk.name + ' · ' + hk.tag + '：' + hk.desc;
      if (selectedId === 'hiker') hkBtn.appendChild(el('span', 'zodiac-check', '✓'));
      var hkWrap = document.createElement('span');
      hkWrap.innerHTML = Z.avatarSVG('hiker', 52);
      hkBtn.appendChild(hkWrap.firstChild);
      hkBtn.appendChild(el('b', '', hk.name));
      hkBtn.appendChild(el('small', '', '🪙' + (hk.cost || 5) + ' · GM 同等权利'));
      hkBtn.addEventListener('click', function () { onPick('hiker'); });
      grid.appendChild(hkBtn);
    }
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
    if (z.gm) {
      box.appendChild(el('b', '', (z.id === 'hiker' ? '🥾 ' : '👑 ') + z.name + ' · ' + z.tag));
      box.appendChild(el('span', '', z.desc));
      return;
    }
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
    // 儿童版步数固定（按海拔 7–18 步），生肖不再提供每步进度加成，这里也不展示
    if (b.progressBonus && !(document.body && document.body.classList.contains('kids'))) out.push('每步进度 +' + b.progressBonus);
    if (b.moraleBonus) out.push('初始兴致 +' + b.moraleBonus);
    if (b.safeHouseBonus) out.push('安全屋恢复 +' + Math.round((b.safeHouseBonus - 1) * 100) + '%');
    return out.join(' · ') || '均衡天赋';
  }

  function buildKits(selectedId, onPick) {
    var grid = $('kitGrid');
    if (!grid) return;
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
    if ($('raceScreen')) $('raceScreen').hidden = name !== 'race';
    if ($('boxingScreen')) $('boxingScreen').hidden = name !== 'boxing';
    var onlyHome = document.querySelectorAll('[data-only="home"]');
    var onlyRun = document.querySelectorAll('[data-only="playing"]');
    for (var i = 0; i < onlyHome.length; i++) onlyHome[i].hidden = name !== 'home';
    for (var j = 0; j < onlyRun.length; j++) onlyRun[j].hidden = name !== 'playing';
    // 第二十八轮：进入登山页面，顶栏只保留时间与音乐，山名 / 白天模式 / 三套 UI 等全部隐藏
    var audioBtn = $('audioBtn');
    if (audioBtn) audioBtn.textContent = name === 'playing' ? '🎵' : '🎧';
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
    var closed = !!(state && state.closedHouses && state.closedHouses[house.id]);
    var btn = $('safeHouseBtn');
    if (closed) {
      $('safeHouseTip').textContent = '今日不开门（每站 50% 概率关门）· 只能继续向上';
      if (btn) { btn.disabled = true; btn.textContent = '今日未开门'; }
      return;
    }
    if (btn) { btn.disabled = false; btn.innerHTML = '进站补给 <kbd>F</kbd>'; }
    $('safeHouseTip').textContent = used
      ? '已领过补给，仍可避险休整' + (teammatesInHouse ? ' · ' + teammatesInHouse + ' 位队友同站' : '')
      : '可补给、解除灾害并恢复状态（每站 50% 概率开门）' + (teammatesInHouse ? ' · ' + teammatesInHouse + ' 位队友同站' : '');
  }

  function renderCarnival(state) {
    var bar = $('carnivalBar');
    if (!bar) return;
    if (!state || !state.carnival || state.carnivalUsed || state.ended) { bar.hidden = true; return; }
    var near = S.nearCarnival ? S.nearCarnival(state) : null;
    var diff = state.carnival.progress - (state.progress || 0);
    if (Math.abs(diff) > 9) { bar.hidden = true; return; }
    bar.hidden = false;
    $('carnivalName').textContent = '🎪 ' + state.carnival.name;
    var btn = $('carnivalBtn');
    if (near) {
      $('carnivalTip').textContent = '按 F 进入嘉年华 · 体力 / 水分 / 兴致全满';
      if (btn) { btn.disabled = false; btn.innerHTML = '进入嘉年华 <kbd>F</kbd>'; }
    } else {
      var tip = diff > 0 ? ('就在前方 ' + diff + '% 处 · 走近后按 F 进入') : ('刚走过 ' + (-diff) + '% · 返回或在附近时可进入');
      $('carnivalTip').textContent = tip;
      if (btn) { btn.disabled = true; btn.textContent = '走近可进入'; }
    }
  }

  function renderDifficulty(state) {
    var pill = $('diffPill');
    if (!pill) return;
    if (!state) {
      pill.textContent = '⚪ 难度待选';
      pill.dataset.diff = '';
      pill.disabled = true;
      return;
    }
    if (state.gm) {
      pill.textContent = '👑 GM 模式';
      pill.dataset.diff = 'gm';
      pill.disabled = true;
      pill.title = 'GM 账号：全参数满值、无视灾害、体力 / 水分 / 时间锁定、免费直接上缆车';
      return;
    }
    var id = state.difficulty || 'normal';
    var def = D.difficultyById ? D.difficultyById(id) : null;
    if (state.difficultyChosen && def) {
      pill.textContent = def.icon + ' ' + def.name;
      pill.dataset.diff = def.id;
      pill.disabled = false;
      pill.title = '本局难度：' + def.name + ' · 点击切换难度';
    } else {
      var walks = state.walkSteps || 0;
      pill.textContent = walks >= 5 ? '⚪ 选择难度' : '⚪ 待选 ' + walks + '/5';
      pill.dataset.diff = '';
      pill.disabled = walks < 5;
      pill.title = walks >= 5 ? '已走满 5 步，点击选择本局难度' : '先完成 5 步行走，走完后才会弹出难度选择';
    }
  }

  // 缆车提示条：每局只在缆车上行的起始站（下站）提示一次（普通账号与 GM 账号一致）
  function renderCable(state) {
    var bar = $('cableBar');
    if (!bar) return;
    var cw = (D.CABLEWAYS || [])[0];
    if (!state || !cw || state.ended) { bar.hidden = true; return; }
    var gm = !!state.gm;
    var p = state.progress || 0;
    if (state.cableUsed || p >= cw.toP) { bar.hidden = true; return; }
    if (!state.cablePrompted) { bar.hidden = true; return; }
    // 只在起始站附近（下站起 20% 进度内，约可再走 1–2 步）显示，过了就不再提示
    if (p < cw.fromP - 1 || p > cw.fromP + 20) { bar.hidden = true; return; }
    bar.hidden = false;
    var coins = S.loadCoins ? S.loadCoins() : 0;
    $('cableName').textContent = '🚡 ' + cw.name + ' · 下站 ' + cw.fromP + '% → 上站 ' + cw.toP + '%';
    var btn = $('cableBtn');
    if (gm) {
      $('cableTip').textContent = '👑 GM 直接上缆车 · 免费直达 ' + cw.toP + '% 上站（时间已锁定）';
      if (btn) { btn.disabled = false; btn.innerHTML = '直接上缆车 <kbd>C</kbd>'; }
    } else if (!state.cableOpen) {
      // 索道每局随机开放 20%：未开放时提示停运（GM 不受限）
      $('cableTip').textContent = '🎲 今日索道未开放（每局 20% 概率随机开放，本局暂停运营）';
      if (btn) { btn.disabled = true; btn.innerHTML = '索道未开放 <kbd>C</kbd>'; }
    } else if (coins >= 1) {
      $('cableTip').textContent = '🪙 1 金币乘缆车直达 ' + cw.toP + '% 上站（现有 ' + coins + ' 枚）';
      if (btn) { btn.disabled = false; btn.innerHTML = '乘缆车 🪙1 <kbd>C</kbd>'; }
    } else {
      $('cableTip').textContent = '🪙 金币不足（现有 0 枚）· 每通关一次奖励 1 枚，可免死或乘缆车';
      if (btn) { btn.disabled = true; btn.innerHTML = '金币不足 <kbd>C</kbd>'; }
    }
  }

  function renderTeam(players, selfId, online) {
    var list = $('teamList');
    list.innerHTML = '';
    var Zd = global.XS_ZODIAC;
    var total = players.length;
    var shown = online ? players.slice(0, 12) : players.slice();
    function downOf(p) { return !!(p && (p.downed || (p.ended && p.outcome && p.outcome !== 'summit'))); }
    if (online && total > 12) {
      // 在线房间最多 500 人：展示前 12 位，同时保证自己与倒地/失败的队友都在列表里
      var picked = [], seen = {};
      function addP(p) {
        if (!p || seen[p.id] || picked.length >= 12) return;
        seen[p.id] = true;
        picked.push(p);
      }
      for (var mi = 0; mi < players.length; mi++) if (players[mi].id === selfId) { addP(players[mi]); break; }
      for (var di = 0; di < players.length; di++) if (downOf(players[di])) addP(players[di]);
      for (var ti = 0; ti < players.length; ti++) addP(players[ti]);
      shown = picked;
    }
    shown.forEach(function (p) {
      var z = Zd.byId(p.zodiacId);
      var isDown = !!(p.downed || (p.ended && p.outcome && p.outcome !== 'summit'));
      var li = el('li', 'team-row' + (p.id === selfId ? ' me' : '') + (isDown ? ' down' : ''));
      li.appendChild(el('span', 'team-avatar', z.emoji));
      li.appendChild(el('span', 'team-name', p.name + (p.id === selfId ? '(我)' : '')));
      var bar = el('span', 'team-prog');
      var fill = el('i', '');
      fill.style.width = Math.round(p.progress || 0) + '%';
      bar.appendChild(fill);
      li.appendChild(bar);
      li.appendChild(el('span', 'team-pct', Math.round(p.progress || 0) + '%'));
      if (isDown) li.appendChild(el('span', 'team-tag', '😵'));
      else if (p.inSafeHouse) li.appendChild(el('span', 'team-tag', '🏠'));
      else if (p.disaster || p.status && p.status.injured) li.appendChild(el('span', 'team-tag', '⚠'));
      list.appendChild(li);
    });
    if (online) {
      var downCount = 0;
      for (var dc = 0; dc < players.length; dc++) if (downOf(players[dc])) downCount++;
      $('teamCount').textContent = total + ' 人在线' + (downCount ? ' · ' + downCount + ' 人倒地' : '') +
        (total > 12 ? ' · 展示前 12 位 / 最多 500 人' : ' · 最多 500 人');
    } else {
      var offDown = 0, hasGm = false;
      for (var od = 0; od < shown.length; od++) {
        if (downOf(shown[od])) offDown++;
        if (shown[od].zodiacId === 'gm' || shown[od].zodiacId === 'hiker') hasGm = true;
      }
      var zodiacCount = 0;
      for (var zc = 0; zc < shown.length; zc++) if (shown[zc].id !== 'me') zodiacCount++;
      $('teamCount').textContent = zodiacCount + ' 位生肖队友同行（随机名）' + (hasGm ? ' · 👑 特权账号加入' : '') +
        (offDown ? ' · ' + offDown + ' 位倒地' : '');
    }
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
    renderCarnival(state);
    renderCable(state);
    renderDifficulty(state);
    var gmNow = !!(state && state.gm);
    var altNow = S.altitudeAt(state.progress);
    if ($('gmTravelBar')) $('gmTravelBar').hidden = !gmNow;
    if ($('descendBtn')) $('descendBtn').hidden = gmNow;
    if ($('gmDescendBtn')) $('gmDescendBtn').hidden = !gmNow;
    if ($('oxygenBtn')) $('oxygenBtn').hidden = !(state && !gmNow && altNow >= 6000);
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
    if (altNow >= 6000) chips.appendChild(el('span', 'chip chip-warn', '🫁 海拔 6000m+ 吸氧区'));
    else if (altNow >= 5000) chips.appendChild(el('span', 'chip chip-good', '⛺ 海拔 5000m+ 高海拔营地'));
    if (state.services) {
      if (state.services.team) chips.appendChild(el('span', 'chip chip-good', '🧗 专业团队协作中'));
      else if (state.services.sherpa) chips.appendChild(el('span', 'chip chip-good', '🏔 夏尔巴人协作中'));
      else if (state.services.guide) chips.appendChild(el('span', 'chip chip-good', '🧭 向导带路中'));
      if (state.services.tent) chips.appendChild(el('span', 'chip chip-good', '⛺ 已搭帐篷'));
    }
    var restMax = S.restLimitOf ? S.restLimitOf(state) : 0;
    var restLeft = S.restsLeft ? S.restsLeft(state) : 0;
    if (restMax > 0 && restLeft <= 0) chips.appendChild(el('span', 'chip chip-bad', '🪨 原地休整已用完'));
    if (!chips.children.length) chips.appendChild(el('span', 'chip chip-good', '状态良好'));
    $('statusTag').textContent = state.disaster ? '避险中' :
      (state.status.injured ? '带伤攀登' : (state.stamina <= 25 ? '体力吃紧' : '状态良好'));
    $('nextNodeTip').textContent = '下一站：' + seg.to.name;

    var danger = $('dangerWarn');
    if (danger) {
      var warn = state.gm ? '' : (state.disaster ? '⚠ 灾害中严禁「加快脚步」：先避险、休整或进补给站' :
        (seg.to.grade >= 4 ? '⚠ 前方' + D.GRADE_TEXT[seg.to.grade] + '严禁「加快脚步」：请慢行或稳步' :
          (state.status.injured ? '⚠ 脚踝扭伤未处理，严禁「加快脚步」' : '')));
      danger.textContent = warn;
      danger.hidden = !warn;
      var rushBtn = document.querySelector('[data-pace="rush"]');
      if (rushBtn) rushBtn.classList.toggle('pace-danger', !!warn);
    }

    // 原地休整次数上限（按山道长短设定）：角标显示剩余次数，用尽后禁用按钮；GM 账号不受限
    var restBtn = document.querySelector('[data-pace="rest"]');
    if (restBtn) {
      var restBadge = restBtn.querySelector('.rest-left');
      var restSmall = restBtn.querySelector('small');
      if (state.gm) {
        if (restBadge) restBadge.textContent = '∞';
        if (restSmall) restSmall.textContent = 'GM · 无限休整 · 数值锁定';
        restBtn.disabled = false;
        restBtn.classList.remove('rest-empty');
        restBtn.title = 'GM 账号：体力 / 水分 / 时间锁定，可无限休整';
      } else {
        if (restBadge) restBadge.textContent = '×' + restLeft;
        if (restSmall) {
          restSmall.textContent = restLeft > 0
            ? ('恢复体力 · 本山限 ' + restMax + ' 次 · 余 ' + restLeft + ' 次')
            : '本山原地休整次数已用完';
        }
        restBtn.disabled = restLeft <= 0;
        restBtn.classList.toggle('rest-empty', restLeft <= 0);
        restBtn.title = restLeft > 0
          ? ('原地休整：恢复体力、耗时 16 分钟；本山（' + state.mountainName + '）最多 ' + restMax + ' 次，已用 ' + (state.restUsed || 0) + ' 次')
          : ('本山原地休整 ' + restMax + ' 次已用完，只能继续向上或进补给站休整');
      }
    }

    // 第二十七轮：GM 账号不再显示「往后倒退 · GM 无提示」与四个随身补给，避免遮挡 3D 画面
    var backBtn = $('backBtn');
    if (backBtn) backBtn.hidden = true;
    var supplyTitle = document.querySelector('.supply-title');
    if (supplyTitle) supplyTitle.hidden = !!state.gm;
    var supplyGrid = $('supplyGrid');
    if (supplyGrid) supplyGrid.hidden = !!state.gm;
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
    if (!state.log.length) logList.appendChild(el('li', 'log-item log-empty', '从山脚出发，红叶、灾害与 24 只生肖伙伴都在前面等你。'));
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
      var btn = el('button', 'choice-btn' + (c.safeChoice ? ' safe-choice' : '') +
        (c.fatalChoice ? ' fatal-choice' : '') + (c.diffClass ? ' diff-' + c.diffClass : '') +
        (c.retreatChoice ? ' retreat-choice' : '') + (c.descendChoice ? ' descend-choice' : '') +
        (c.disabled ? ' disabled' : ''));
      btn.type = 'button';
      if (c.disabled) btn.setAttribute('aria-disabled', 'true');
      var head = el('div', 'choice-head');
      head.appendChild(el('span', 'choice-num', String(idx + 1)));
      head.appendChild(el('b', '', c.label));
      btn.appendChild(head);
      if (c.hint) btn.appendChild(el('small', '', c.hint));
      btn.addEventListener('click', function () { c.onClick(); });
      choices.appendChild(btn);
    });
    choices.hidden = !(cfg.choices && cfg.choices.length);

    // 「知道了」只保留在没有选项的纯说明弹窗（如玩法说明）；爬山提示（事件 / 灾害 / 分岔 / 高海拔 / 嘉年华等带选项弹窗）删除「知道了」
    var foot = $('modalFoot');
    var readBtn = $('modalReadBtn');
    var closeBtn = $('modalCloseBtn');
    var hasChoices = !!(cfg.choices && cfg.choices.length);
    var showClose = !!cfg.footLabel || !hasChoices;
    if (closeBtn) {
      closeBtn.hidden = !showClose;
      closeBtn.textContent = cfg.footLabel || '知道了';
    }
    foot.hidden = !showClose && !cfg.readText;
    if (readBtn) {
      readBtn.hidden = !cfg.readText;
      readBtn.onclick = cfg.readText && A ? function () { A.unlock(); A.speak(cfg.readText); } : null;
    }
    box.classList.toggle('has-read', !!cfg.readText);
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
    var rank = result.rank || 24;
    var total = result.rankTotal || 24;
    var medalEmoji = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : '🎖';
    $('resultBadge').textContent = summit ? '登顶领奖台 · 结算' : '操作失误 · 行程结束';
    $('resultBadge').className = 'result-badge ' + (summit ? 'win' : 'lose');
    $('resultGrade').textContent = result.grade;
    $('resultGrade').dataset.grade = result.grade;
    $('resultTitle').textContent = result.title;
    $('resultDesc').textContent = result.desc;

    // 小窗口 1：名次（登顶显示第几名，未登顶显示未登顶）
    var rankMedal = $('resultRankMedal');
    if (rankMedal) {
      rankMedal.hidden = false;
      rankMedal.textContent = summit ? (medalEmoji + ' 第 ' + rank + ' 名') : '未登顶';
      rankMedal.dataset.rank = summit ? (rank <= 3 ? String(rank) : 'other') : 'none';
    }
    var rankSub = $('resultRankMiniSub');
    if (rankSub) {
      rankSub.textContent = summit
        ? ('共 ' + total + ' 人 · 积分第 ' + rank + ' 名')
        : ('本局进度 ' + (result.progress || 0) + '% · 共 ' + total + ' 人');
    }
    // 小窗口 2：登山失败（仅未登顶时显示失败原因小窗）
    var failMini = $('resultFailMini');
    if (failMini) {
      failMini.hidden = summit;
      if (!summit) {
        var failTitle = $('resultFailMiniTitle');
        var failSub = $('resultFailMiniSub');
        if (failTitle) failTitle.textContent = result.title || '登山失败';
        var failExplain = (result.failReason && result.failReason !== result.title)
          ? result.failReason
          : ('未能登顶 · 完成进度 ' + (result.progress || 0) + '%');
        if (failSub) failSub.textContent = failExplain;
      }
    }
    // 其他内容默认折叠（每次结算都收起）
    ['resultFoldDetail', 'resultFoldBoard', 'resultFoldHistory', 'resultFoldQuote'].forEach(function (fid) {
      var d = $(fid);
      if (d) d.open = false;
    });
    var stageCaption = $('stageCaption');
    if (stageCaption) stageCaption.textContent = summit ? '🏆 站上第 ' + rank + ' 名登讲台' : '⚠ 未登顶 · 已下撤';
    var stageNote = $('stageNote');
    if (stageNote) stageNote.textContent = summit
      ? '用时 ' + result.minutes + ' 分钟 · ' + result.score + ' 分 · 24 位登山者同台合影'
      : (result.failReason || '调整节奏与操作，再冲一次顶峰');

    var items = [
      ['总分', result.score + ' 分（' + result.grade + ' 级）'],
      ['本次用时', result.minutes + ' 分钟 · ' + result.clock],
      ['登顶名次', summit ? ('第 ' + rank + ' 名 / ' + total + ' 人') : '未登顶'],
      ['时间 / 名次加分', '+' + (result.timeBonus || 0) + ' / +' + (result.rankBonus || 0)],
      ['攀登山峰', (result.mountainName || '香山') + ' · ' + result.altitude + ' m'],
      ['本局难度', result.gm ? ((result.zodiacId === 'hiker' ? '🥾 徒步大佬' : '👑 GM 模式') + '（全满 · 无视灾害）') : ((result.difficultyIcon || '🟡') + ' ' + (result.difficultyName || '中等'))],
      ['金币', result.coinsEarned ? ('🪙 +' + result.coinsEarned + '（现有 ' + (result.coinsTotal || 0) + ' 枚）') : ('🪙 现有 ' + (result.coinsTotal || 0) + ' 枚')],
      ['金币积分', '🏅 ' + (result.coinPoints !== undefined ? result.coinPoints : (result.coinsTotal || 0)) + ' 分'],
      ['卡通生肖', result.zodiacName || '机灵鼠'],
      ['完成进度', result.progress + '%'],
      ['补给站休整', (result.safeHouses || 0) + ' 次'],
      ['文明值', result.merit],
      ['装备方案', result.kitName],
      ['剩余体力 / 水分', Math.round(result.stamina) + ' / ' + Math.round(result.water)],
      ['同行人数', total + ' 人']
    ];
    // 登山者名字与完成时间（登顶成功时写入最佳成绩与历史记录）
    if (result.playerName) items.splice(2, 0, ['登山者', result.playerName]);
    if (result.rescued) items.push(['🛩 飞机救援', '已乘救援飞机直达山顶']);
    if (result.totalSummits !== undefined) items.push(['🏔 累计登顶', result.totalSummits + ' 座']);
    if (result.unlockedZodiac) items.push(['🎉 解锁新生肖', result.unlockedZodiac.emoji + ' ' + result.unlockedZodiac.name + '（下局可选用）']);
    if (result.unlockedProvinces && result.unlockedProvinces.length) {
      var up = result.unlockedProvinces;
      items.push(['🗺 解锁省份 +' + up.length, up.slice(0, 7).join('、') + (up.length > 7 ? ' 等（共 ' + (result.provinceTotal || up.length) + ' 省）' : '')]);
    }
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
        // 金币积分排行榜（金币即积分，记录本机历史登顶的金币积分）
        var boardRows = result.leaderboard || [];
        if (boardRows.length) {
          var lbTitle = el('div', 'board-title');
          lbTitle.appendChild(el('span', '', '🏅 金币积分排行榜'));
          lbTitle.appendChild(el('small', '', '金币即积分 · 前 ' + Math.min(5, boardRows.length) + ' 名'));
          board.appendChild(lbTitle);
          boardRows.slice(0, 5).forEach(function (r, bi) {
            var line = el('div', 'board-row' + (r.name === result.playerName && r.points === (result.coinPoints !== undefined ? result.coinPoints : result.coinsTotal) ? ' me' : ''));
            line.appendChild(el('span', 'board-pos', (bi === 0 ? '🥇' : bi === 1 ? '🥈' : bi === 2 ? '🥉' : String(bi + 1))));
            line.appendChild(el('span', 'board-name', r.name + (r.mountain ? '（' + r.mountain + '）' : '')));
            line.appendChild(el('span', 'board-meta', '🪙 ' + r.points + ' 分' + (r.minutes ? ' · ' + r.minutes + ' 分' : '')));
            board.appendChild(line);
          });
        }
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
          var left = el('span', '', (h.playerName ? h.playerName + ' · ' : '') + (h.at || '') +
            (h.clock ? ' ' + h.clock : '') + ' · ' + (h.outcome === 'summit' ? ('第 ' + h.rank + ' 名') : '未登顶'));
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
        (record.best.clock ? '（' + record.best.clock + ' 完成）' : '') +
        (record.best.playerName ? ' · 登山者 ' + record.best.playerName : '') +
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
    renderCarnival: renderCarnival,
    renderCable: renderCable,
    renderDifficulty: renderDifficulty,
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
