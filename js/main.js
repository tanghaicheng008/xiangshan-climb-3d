/* 北京名山登顶记 — 控制器：14 座山切换、景点手册、同款配音、生肖、灾害、补给站与 12 人联机 */
(function (global) {
  'use strict';

  var D = global.XS_DATA;
  var S = global.XS_STATE;
  var E = global.XS_ENGINE;
  var R = global.XS_RENDER;
  var W = global.XS_WORLD;
  var N = global.XS_NET;
  var Z = global.XS_ZODIAC;
  var A = global.XS_AUDIO;
  var MU = global.XS_MUSIC;
  var M = global.XS_MOUNTAINS;
  var scenicMode = null;

  var state = null;
  var selectedKit = 'balanced';
  var selectedZodiac = 'tiger';
  var selectedMountain = 'xiangshan';
  var onlineMode = false;
  var serverAvailable = false;
  var modalMode = null;
  var modalChoices = [];
  var activeChoiceSource = null;

  function $(id) { return document.getElementById(id); }

  function playerName() {
    return ($('nameInput') && $('nameInput').value || '香山旅人').trim() || '香山旅人';
  }

  function refreshTeam() {
    var list = (N.getPlayers() || []).slice(0, 12);
    if (!N.isOnline()) {
      list = [{
        id: 'me', name: playerName(), zodiacId: selectedZodiac,
        progress: state ? state.progress : 0, inSafeHouse: state ? state.inSafeHouse : null,
        status: state ? state.status : {}
      }].concat(list);
    } else {
      list.sort(function (a, b) { return (b.progress || 0) - (a.progress || 0); });
    }
    R.renderTeam(list, N.isOnline() ? N.getId() : 'me', N.isOnline());
    var others = state ? list.filter(function (p) {
      return p.id !== N.getId() && p.id !== 'me';
    }) : [];
    if (W) W.setTeammates(others);
  }

  function syncWorld() {
    if (!W || !state) return;
    W.setProgress(state.progress);
    W.setWeather(state.weather);
    W.setDisaster(state.disaster ? state.disaster.id : null);
    W.setTime(state.minutes);
  }

  function musicScene() {
    if (document.body.dataset.screen !== 'playing') return 'home';
    if (scenicMode === 'station') return 'station';
    if (scenicMode === 'rest' || scenicMode === 'view') return 'rest';
    if (state && state.disaster) return 'disaster';
    return 'climb';
  }

  function syncMusic() {
    if (!A) return;
    A.setScene(state ? state.weather : 'sunny', state && state.disaster ? state.disaster.id : null, musicScene());
  }

  function syncAll() {
    var house = S.nearSafeHouse(state ? state.progress : -1);
    R.renderState(state, house ? N.getTeammatesInHouse(house.name) : 0);
    syncWorld();
    syncMusic();
    refreshTeam();
    N.sync(state);
  }

  function updateBestLine() {
    var rec = S.loadRecord(selectedMountain);
    var m = M.byId(selectedMountain);
    if (rec && rec.best) {
      $('bestLine').textContent = m.icon + ' ' + m.name + ' 最佳成绩：' + rec.best.score + ' 分（' +
        rec.best.grade + '级 · 第 ' + (rec.best.rank || '-') + ' 名）· 用时 ' + Math.round(rec.best.minutes) + ' 分钟' +
        (rec.bestTime ? ' · 最快 ' + Math.round(rec.bestTime.minutes) + ' 分钟' : '') +
        ' · 累计出行 ' + rec.runs + ' 次';
    } else {
      $('bestLine').textContent = m.icon + ' ' + m.name + ' 还没有登顶记录，去留下第一份吧';
    }
  }

  function selectMountain(id) {
    if (!M.byId(id)) return;
    selectedMountain = id;
    var m = D.setMountain(id);
    R.buildMountains(selectedMountain, selectMountain);
    R.buildProfile();
    $('homeSub').textContent = m.summary + ' ' + m.introVoice;
    if (W) {
      W.setMountain(m);
      W.setShowcase(true);
      W.setProgress(0);
      W.setWeather('sunny');
      W.setDisaster(null);
      W.setZodiac(selectedZodiac, '');
      W.setMood('normal');
      if (W.setPodium) W.setPodium(false);
    }
    if (N.isOnline()) {
      N.leave();
      onlineMode = false;
      N.startOfflineCompanions(selectedZodiac, selectedMountain);
      updateNetLabels();
      R.toast('已切换山峰，联机房间已退出；离线 12 生肖伙伴继续同行');
    }
    updateBestLine();
    refreshTeam();
  }

  function showHome() {
    R.closeModal();
    R.closeSpotManual();
    setScenic(null);
    if (A) { A.stop(); A.hideSubtitle(); }
    syncMusic();
    modalMode = null;
    R.setScreen('home');
    R.setWeather('sunny');
    R.renderDisaster(null);
    var m = D.setMountain(selectedMountain);
    if (W) {
      W.setMountain(m);
      W.setProgress(0); W.setWeather('sunny'); W.setDisaster(null); W.setTime(0);
      W.setZodiac(selectedZodiac, ''); W.setShowcase(true); W.setMood('normal');
      if (W.setPodium) W.setPodium(false);
    }
    updateBestLine();
    refreshTeam();
  }

  function startGame() {
    var name = playerName();
    if ($('lobbyName')) $('lobbyName').value = name;
    var m = D.setMountain(selectedMountain);
    state = S.createState(selectedKit, selectedZodiac, name, onlineMode && N.isOnline(), selectedMountain);
    if (!onlineMode || !N.isOnline()) N.startOfflineCompanions(selectedZodiac, selectedMountain);
    state.inSafeHouse = null;
    var first = D.ROUTE[0], last = D.ROUTE[D.ROUTE.length - 1];
    S.addLog(state, '以「' + Z.byId(selectedZodiac).name + '」从' + first.name + '出发，目标：' +
      last.name + '（海拔 ' + m.altTop + ' m）。', 'landmark');
    R.closeModal();
    R.closeSpotManual();
    modalMode = null;
    R.setScreen('playing');
    if (W) {
      if (W.setMountain) W.setMountain(m);
      W.setShowcase(false);
      W.setZodiac(selectedZodiac, name);
      W.setMood('normal');
      W.setProgress(0);
      if (W.setPodium) W.setPodium(false);
    }
    syncAll();
    N.sync(state, true);
    if (A) {
      A.unlock();
      A.play('landmark');
      A.speakAuto(m.introVoice);
    }
    syncMusic();
    R.toast((onlineMode ? '🌐 联机同行' : '👥 12 生肖同行') + ' · ' + m.icon + ' ' + m.name + ' 出发！');
  }

  function finish(result) {
    var rec = S.saveRecord(result, result.mountainId || selectedMountain);
    R.closeModal();
    modalMode = null;
    if (scenicMode) setScenic(null);
    if (W) {
      W.setShowcase(false);
      W.setMood(result.outcome === 'summit' ? 'happy' : 'scared');
      if (W.setPodium) W.setPodium(result.outcome === 'summit', result);
    }
    R.renderDisaster(null);
    R.renderResult(result, rec);
    updateBestLine();
    state.score = result.score;
    state.finishMinutes = result.minutes;
    N.sync(state, true);
    if (A) {
      A.play(result.outcome === 'summit' ? 'summit' : 'fail');
      var endText = result.voice || (result.title + '。' + result.desc);
      A.speakAuto(endText);
    }
    if (MU) MU.setScene('home', 'sunny', result.outcome === 'summit' ? 'summit' : 'home');
  }

  function openChoiceModal(cfg, source, mode) {
    modalMode = mode || 'choice';
    activeChoiceSource = source;
    modalChoices = cfg.choices || [];
    R.renderModal(cfg);
  }

  // 自动旁白：默认关闭，仅当声音面板切到「自动旁白」才发声
  function narrate(text) {
    if (A && text) A.speakAuto(text);
  }

  // 手动朗读：由页面上的朗读按钮触发，默认即可使用
  function manualSpeak(text) {
    if (!A || !text) return false;
    A.unlock();
    if (A.speak(text)) return true;
    R.toast(A.isSupported() ? '语音已关闭，可在 🎧 声音设置中开启「手动点读」' : '当前浏览器不支持语音朗读');
    return false;
  }

  function showEvent(ev) {
    narrate(ev.title + '。' + ev.desc);
    openChoiceModal({
      tag: ev.icon + ' 山中遭遇',
      title: ev.title,
      desc: ev.desc,
      readText: ev.title + '。' + ev.desc,
      choices: ev.choices.map(function (c, idx) {
        return { label: c.label, hint: c.hint, onClick: function () { applyChoice(idx); } };
      })
    }, ev.choices, 'choice');
  }

  function showFork(fork) {
    narrate(fork.title + '。' + fork.desc);
    openChoiceModal({
      tag: '🧭 路线分岔',
      title: fork.title,
      desc: fork.desc,
      readText: fork.title + '。' + fork.desc,
      choices: fork.choices.map(function (c, idx) {
        return { label: c.label, hint: c.hint, onClick: function () { applyChoice(idx); } };
      })
    }, fork.choices, 'choice');
  }

  function showDisaster(dis) {
    if (!dis) return;
    var text = dis.name + '！' + dis.desc;
    if (A) A.play('disaster');
    narrate(text);
    openChoiceModal({
      tag: dis.icon + ' ' + dis.name + ' · 突发灾害',
      disaster: true,
      title: dis.name,
      desc: dis.desc + '（灾害将持续 ' + dis.persist + ' 步，进入补给站可立即解除）',
      readText: text,
      choices: dis.choices.map(function (c, idx) {
        return {
          label: c.label,
          hint: c.hint + (c.preferSafeHouse ? ' · 推荐在补给站附近选择' : ''),
          safeChoice: !!c.preferSafeHouse,
          fatalChoice: !!c.fatal,
          onClick: function () { applyChoice(idx); }
        };
      })
    }, dis.choices, 'disaster');
  }

  function applyChoice(idx) {
    var choice = activeChoiceSource && activeChoiceSource[idx];
    if (!choice || !state) return;
    var hadDisaster = !!state.disaster;
    var res = E.resolveChoice(state, choice, N.getPlayers());
    if (hadDisaster && !state.disaster && N.isOnline()) N.clearDisaster();
    R.closeModal();
    modalMode = null;
    activeChoiceSource = null;
    modalChoices = [];
    syncAll();
    if (res.kind === 'result') finish(res.result);
  }

  // 观景 / 歇脚实景：镜头推近到山道景致与营火茶烟，不自动朗读
  function setScenic(mode) {
    scenicMode = mode || null;
    if (W && W.setScenicMode) W.setScenicMode(scenicMode);
    var veil = $('sceneryVeil');
    if (!veil) { syncMusic(); return; }
    if (!scenicMode) {
      veil.hidden = true;
      syncMusic();
      return;
    }
    var m = D.current ? D.current() : null;
    var node = state ? S.currentNode(state) : { name: m ? m.landmarks[0].name : '山脚' };
    var alt = state ? S.altitudeAt(state.progress) : (m ? m.altStart : 150);
    var clock = state ? S.clockText(state.minutes) : '08:00';
    var tag = $('sceneryTag'), title = $('sceneryTitle'), text = $('sceneryText');
    if (scenicMode === 'station') {
      tag.textContent = '🏠 补给站歇脚';
      title.textContent = '炉火、热茶与山风';
      text.textContent = (m ? m.name : '山间') + '的补给站里飘着姜茶香，木檐挡住山风，队友陆续在此汇合。歇够这一阵，再向「' +
        node.name + '」出发。当前海拔 ' + alt + ' m，时间 ' + clock + '。';
      if (MU) MU.play('tea');
    } else if (scenicMode === 'rest') {
      tag.textContent = '🪨 就地歇脚';
      title.textContent = '靠在石阶旁，听一会儿山';
      text.textContent = '你在「' + node.name + '」附近的背风石阶坐下，松开鞋带，看云影从' +
        (m ? m.name : '山脊') + '缓缓掠过。风里有草木和泥土的味道，体力正在一点点回来。海拔 ' + alt + ' m，' + clock + '。';
      if (MU) MU.play('fire');
    } else {
      tag.textContent = '🌄 山间观景';
      title.textContent = (m ? m.name : '山间') + ' · ' + node.name;
      text.textContent = '远处的山脊一层叠着一层，' + (m ? m.summary : '') +
        ' 不妨慢慢呼吸，把此刻的云、光与风留在眼里。海拔 ' + alt + ' m，' + clock + '。';
    }
    veil.hidden = false;
    syncMusic();
  }

  function setMobileDetail(open) {
    document.body.classList.toggle('mobile-detail-open', !!open);
    var btn = $('mobileDetailBtn');
    if (btn) {
      btn.textContent = open ? '✕ 收起' : '📋 详情';
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
  }

  function doAdvance(paceId) {
    if (!state || state.ended || R.isModalOpen() || R.isSpotOpen()) return;
    setMobileDetail(false);
    if (scenicMode && scenicMode !== 'view') setScenic(null);
    state.soloRoom = onlineMode && N.getPlayers().length <= 1;
    if (A) A.unlock();
    if (paceId !== 'rest' && A) A.play('step');
    var res = E.advance(state, paceId, N.getPlayers());
    if (!N.isOnline()) N.tickOfflineCompanions(state.progress, state.disaster && state.disaster.id);
    if (paceId === 'rest' && !state.ended) setScenic('rest');
    syncAll();

    if (res.landmarks && res.landmarks.length) {
      var node = res.landmarks[res.landmarks.length - 1];
      if (A) A.play('landmark');
      narrate(node.voice || (node.name + '。' + node.scene));
      R.toast('📍 抵达景点「' + node.name + '」 · 按 M 查看介绍');
    }
    if (res.stations && res.stations.length) {
      if (A) A.play('station');
      var st = res.stations[res.stations.length - 1];
      R.toast('🏠 到达补给站「' + st.name + '」 · 按 F 进站补给');
    }

    if (res.kind === 'result') {
      if (res.result.outcome !== 'summit' && res.result.failReason) R.toast('⚠ ' + res.result.failReason);
      finish(res.result);
    } else if (res.kind === 'disaster') {
      if (N.isOnline()) N.triggerDisaster(res.disaster.id, res.disaster.persist);
      showDisaster(res.disaster);
    } else if (res.kind === 'fork') {
      showFork(res.fork);
    } else if (res.kind === 'event') {
      showEvent(res.event);
    }
  }

  function useSupply(id) {
    if (!state || state.ended || R.isModalOpen()) return;
    var res = E.useSupply(state, id);
    if (!res.ok) { R.toast(res.msg); return; }
    if (A) A.play('supply');
    narrate(res.msg);
    syncAll();
    R.toast(res.msg);
  }

  function enterSafeHouse() {
    if (!state || state.ended || R.isModalOpen()) return;
    var house = S.nearSafeHouse(state.progress);
    if (!house) { R.toast('尚未到达补给站范围（留意路线上的 🏠 标记）'); return; }
    var mates = N.getTeammatesInHouse(house.name);
    var res = E.enterSafeHouse(state, mates);
    if (!res.ok) { R.toast(res.msg); return; }
    state.inSafeHouse = house.name;
    if (N.isOnline()) N.clearDisaster();
    if (!res.result) setScenic('station');
    syncAll();
    if (A) A.play('station');
    narrate('已进入' + house.name + '。' + res.msg);
    R.toast(res.msg);
    if (res.result) finish(res.result);
  }

  function dismissModal() {
    if (modalMode === 'help') {
      R.closeModal();
      modalMode = null;
      if (!state || state.ended) showHome();
    }
  }

  function showHelp() {
    modalMode = 'help';
    modalChoices = [];
    var m = D.current();
    R.renderModal({
      tag: '📖 玩法说明',
      title: '如何带着十二生肖登顶' + (m ? m.name : '北京名山'),
      desc: '先从 14 座北京名山与长城中选一条路线，再挑一只可爱的卡通生肖和出发装备。每次「推进」都会沿三维山道向上，消耗体力、水分与时间，伴随自适应山野配乐与风景变化。',
      extra:
        '<ul class="help-list">' +
        '<li><b>目标</b>：在 15:30 清场前抵达 100% 的' + (m ? m.landmarks[m.landmarks.length - 1].name : '山顶') + '（海拔 ' + (m ? m.altTop : 575) + ' m），与 12 位登山者竞速排名。</li>' +
        '<li><b>正确操作才安全</b>：灾害持续、险陡坡或扭伤时<b>严禁「加快脚步」</b>，否则直接失足失败；灾害弹窗里标有 ⚠ 的错误处置（山脊抗雷、顶风硬闯、冲碎石坡、冒雨赶路）也会立刻判负。</li>' +
        '<li><b>登顶领奖台</b>：成功登顶后角色站上 3D 一二三名领奖台，按用时与总分评出第 1/2/3 名；本机保存最佳分数、最快用时与历史成绩。</li>' +
        '<li><b>著名景点</b>：路线剖面上的每个圆点都是真实景点，按 <b>M</b> 打开景点手册查看介绍并点「🔊 朗读介绍」听讲解。</li>' +
        '<li><b>卡通生肖</b>：12 只 Q 版萌宠各有天赋，会随你在 3D 山道上攀登，并做出眨眼、惊讶与登顶欢呼表情。</li>' +
        '<li><b>四大灾害</b>：雷电、暴风雪、山体震动、暴雨会突然袭来并持续数步，消耗加剧，可就近躲进补给站解除。</li>' +
        '<li><b>补给站</b>：路过 🏠 标记的驿站时按 <b>F</b> 进站补给休整、解除灾害并领取物资；与队友同站可获结伴减耗。</li>' +
        '<li><b>配音与配乐</b>：<b>默认不自动朗读介绍</b>；点 🔊 按钮可手动朗读景点／事件／结语，或在上角 🎧 面板切换「自动旁白」。内置五声音阶配乐与风、雨、溪流、鸟鸣、炉火环境音，可开关与调音量。</li>' +
        '<li><b>观景与歇脚</b>：按 <b>G</b> 或点 🌄 进入实景观景；「原地休整」「进站补给」会自动切到石阶歇脚／木屋炉火的近景镜头，天光随时间推移变化。</li>' +
        '<li><b>12 人同行</b>：启动 <code>node server.js</code> 后可在同一房间最多 12 人在线同屏；直接打开页面则自动匹配 11 位生肖 AI 伙伴。</li>' +
        '<li><b>操作</b>：空格前进 · ↑ 快走 · ↓ 慢行 · R 休整 · F 进站 · 1–4 补给 · M 景点 · G 观景 · P 声音设置 · V 视角 · H 帮助。</li>' +
        '</ul>',
      choices: [],
      footLabel: '知道了'
    });
  }

  function openLobby() {
    if ($('lobbyName')) $('lobbyName').value = playerName();
    if ($('lobbyRoom')) $('lobbyRoom').value = ($('roomInput') && $('roomInput').value) || 'XIANGSHAN';
    $('lobbyError').hidden = true;
    $('lobbyOverlay').hidden = false;
  }
  function closeLobby() { $('lobbyOverlay').hidden = true; }

  function joinOnline() {
    var name = ($('lobbyName').value || '香山旅人').trim() || '香山旅人';
    var room = ($('lobbyRoom').value || 'XIANGSHAN').trim().toUpperCase() || 'XIANGSHAN';
    $('nameInput').value = name;
    $('roomInput').value = room;
    N.join({ room: room, name: name, zodiacId: selectedZodiac, kitId: selectedKit, mountainId: selectedMountain })
      .then(function (res) {
        if (!res.ok) {
          $('lobbyError').textContent = res.error || '加入失败';
          $('lobbyError').hidden = false;
          return;
        }
        onlineMode = true;
        closeLobby();
        updateNetLabels();
        refreshTeam();
        R.toast('🌐 已加入房间 ' + res.room + '，当前 ' + res.players.length + ' / 12 人');
      });
  }

  function goOffline() {
    N.leave();
    onlineMode = false;
    N.startOfflineCompanions(selectedZodiac, selectedMountain);
    closeLobby();
    updateNetLabels();
    refreshTeam();
    R.toast('已切换：11 位卡通生肖 AI 伙伴同行');
  }

  function updateNetLabels() {
    if ($('netModeLine')) {
      $('netModeLine').textContent = onlineMode
        ? '🌐 已连接房间 ' + N.getRoom() + ' · 最多 12 人实时同行'
        : (serverAvailable
          ? '🟢 联机服务可用（点击按钮加入房间）；当前为 12 生肖离线同行'
          : '👥 离线 12 生肖同行（运行 node server.js 可开启 12 人在线联机）');
    }
    if ($('netPill')) $('netPill').textContent = onlineMode ? '🌐 房间 ' + N.getRoom() : '👥 12 人同行';
  }

  function paintSoundPanel() {
    if (!A) return;
    var mode = A.getVoiceMode();
    var btns = document.querySelectorAll('#voiceModeBtns .sp-mode');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('selected', btns[i].dataset.voice === mode);
    }
    if ($('musicToggle')) $('musicToggle').checked = !!(MU && MU.isEnabled());
    if ($('ambToggle')) $('ambToggle').checked = !!(MU && MU.isAmbient());
    if ($('musicVolume')) $('musicVolume').value = Math.round((MU ? MU.getVolume() : 0.55) * 100);
    if ($('soundStatus')) $('soundStatus').textContent = A.statusText();
    if ($('audioBtn')) {
      $('audioBtn').textContent = mode === 'mute' && !(MU && MU.isEnabled()) ? '🔇' : '🎧';
      $('audioBtn').title = A.statusText() + ' · P';
    }
  }

  function toggleAudio() {
    var panel = $('soundPanel');
    if (!panel) return;
    panel.hidden = !panel.hidden;
    if (!panel.hidden) {
      if (A) A.unlock();
      paintSoundPanel();
    }
  }

  function bindSoundPanel() {
    var panel = $('soundPanel');
    if (!panel) return;
    if ($('soundCloseBtn')) $('soundCloseBtn').addEventListener('click', function () { panel.hidden = true; });
    var modes = document.querySelectorAll('#voiceModeBtns .sp-mode');
    for (var i = 0; i < modes.length; i++) {
      modes[i].addEventListener('click', function () {
        if (A) A.setVoiceMode(this.dataset.voice);
        if (A) A.unlock();
        paintSoundPanel();
        if (A) R.toast(A.voiceModeText());
      });
    }
    if ($('musicToggle')) $('musicToggle').addEventListener('change', function () {
      if (MU) MU.setEnabled(this.checked);
      paintSoundPanel();
    });
    if ($('ambToggle')) $('ambToggle').addEventListener('change', function () {
      if (MU) MU.setAmbient(this.checked);
      paintSoundPanel();
    });
    if ($('musicVolume')) $('musicVolume').addEventListener('input', function () {
      if (MU) MU.setVolume(Number(this.value) / 100);
      paintSoundPanel();
    });
    if ($('musicPreviewBtn')) $('musicPreviewBtn').addEventListener('click', function () {
      if (!MU || !MU.preview()) R.toast('当前浏览器不支持音频播放');
      else R.toast('🎵 正在试听五声音阶山野配乐');
    });
    document.addEventListener('click', function (ev) {
      if (panel.hidden) return;
      var t = ev.target;
      if (t && (t.id === 'audioBtn' || panel.contains(t))) return;
      panel.hidden = true;
    });
    paintSoundPanel();
  }

  function bindNetEvents() {
    N.on('players', function () {
      refreshTeam();
      if (state && !state.ended) {
        var house = S.nearSafeHouse(state.progress);
        R.renderSafeHouse(state, house ? N.getTeammatesInHouse(house.name) : 0);
      }
    });
    N.on('disaster', function (d) {
      if (!state || state.ended) return;
      if (!d) {
        if (state.disaster) {
          state.disaster = null;
          S.addLog(state, '队伍已离开灾害区域，警报解除。', 'good');
        }
        R.renderDisaster(null);
        W && W.setDisaster(null);
        if (modalMode === 'disaster') {
          R.closeModal(); modalMode = null; activeChoiceSource = null; modalChoices = [];
          R.toast('🏠 灾害已解除');
        }
        syncAll();
      } else if (!state.disaster || state.disaster.id !== d.id) {
        E.setSharedDisaster(state, d.id, d.stepsLeft);
        var def = S.disasterById(d.id);
        S.addLog(state, def ? '⚠ 全队遭遇「' + def.name + '」！' : '⚠ 灾害来袭！', 'bad');
        R.renderDisaster(state.disaster);
        W && W.setDisaster(d.id);
        if (A) A.play('disaster');
        if (document.body.dataset.screen === 'playing' && !R.isModalOpen() && def) showDisaster(def);
        else syncAll();
      }
    });
    N.on('chat', function (msg) {
      R.renderChat(msg);
      if (!state || state.ended || !msg || msg.name === state.playerName) return;
      if (msg.type === 'cheer') {
        state.morale = S.clamp(state.morale + 2, 0, 100);
        R.toast('💪 收到 ' + msg.name + ' 的加油：兴致 +2');
        syncAll();
      } else if (msg.type === 'water') {
        state.water = S.clamp(state.water + 5, 0, 100);
        R.toast('💧 收到 ' + msg.name + ' 分享的水：水分 +5');
        syncAll();
      }
    });
    N.on('notice', function (data) { if (data && data.text) R.toast('👥 ' + data.text); });
  }

  function bind() {
    function paintZodiacs() {
      R.buildZodiacs(selectedZodiac, function (id) {
        selectedZodiac = id;
        paintZodiacs();
        if (W) W.setZodiac(id, '');
        if (!N.isOnline() && !state) { N.startOfflineCompanions(id, selectedMountain); refreshTeam(); }
      });
    }
    function paintKits() {
      R.buildKits(selectedKit, function (id) { selectedKit = id; paintKits(); });
    }
    R.buildMountains(selectedMountain, selectMountain);
    paintZodiacs();
    paintKits();
    R.buildProfile();
    var m = D.current();
    $('homeSub').textContent = m.summary + ' ' + m.introVoice;
    bindSoundPanel();

    if (!W || !W.init($('world'))) {
      $('webglFallback').hidden = false;
    } else {
      W.setShowcase(true);
      W.setZodiac(selectedZodiac, '');
    }

    $('previewVoiceBtn').addEventListener('click', function () {
      var mm = D.current();
      if (A) { A.unlock(); A.play('landmark'); manualSpeak(mm.introVoice); }
      else R.toast('当前浏览器不支持语音朗读');
    });
    $('audioBtn').addEventListener('click', toggleAudio);
    if ($('mobileDetailBtn')) {
      $('mobileDetailBtn').addEventListener('click', function () {
        setMobileDetail(!document.body.classList.contains('mobile-detail-open'));
      });
    }
    $('narrateBtn').addEventListener('click', function () {
      if (!state) return;
      var node = S.currentNode(state);
      var text = node.voice || (node.name + '。' + (node.intro || node.scene || ''));
      manualSpeak(text);
    });
    $('resultVoiceBtn').addEventListener('click', function () {
      var m = D.current ? D.current() : null;
      manualSpeak((m ? m.summitVoice + ' ' : '') + (m ? m.quote : ''));
    });
    $('sceneryBtn').addEventListener('click', function () {
      if (scenicMode === 'view') setScenic(null);
      else setScenic('view');
    });
    $('sceneryExitBtn').addEventListener('click', function () { setScenic(null); });
    $('spotBtn').addEventListener('click', function () { R.openSpotManual(D.current(), state); });
    $('spotCloseBtn').addEventListener('click', function () { R.closeSpotManual(); });
    $('spotOverlay').addEventListener('click', function (ev) {
      if (ev.target === $('spotOverlay')) R.closeSpotManual();
    });
    $('nodeLabels').addEventListener('click', function (ev) {
      var target = ev.target;
      if (!target || !target.classList || !target.classList.contains('node-label')) return;
      var p = Number(target.dataset.progress);
      var nodes = D.ROUTE;
      for (var i = 0; i < nodes.length; i++) {
        if (nodes[i].progress === p) {
          R.openSpotManual(D.current(), state);
          var items = $('spotList').children;
          if (items[i]) items[i].click();
          break;
        }
      }
    });

    $('viewBtn').addEventListener('click', function () {
      if (!W) return;
      var mode = W.toggleView();
      R.toast(mode === 'fpv' ? '已切换：第一人称视角' : '已切换：跟随视角');
    });

    $('startBtn').addEventListener('click', startGame);
    $('restartBtn').addEventListener('click', startGame);
    $('backHomeBtn').addEventListener('click', showHome);
    $('resultNextBtn').addEventListener('click', function () {
      var list = M.LIST, idx = 0;
      for (var i = 0; i < list.length; i++) if (list[i].id === selectedMountain) { idx = (i + 1) % list.length; break; }
      showHome();
      selectMountain(list[idx].id);
    });
    $('helpBtn').addEventListener('click', showHelp);
    $('safeHouseBtn').addEventListener('click', enterSafeHouse);
    $('lobbyBtn').addEventListener('click', openLobby);
    $('lobbyJoinBtn').addEventListener('click', joinOnline);
    $('lobbyOfflineBtn').addEventListener('click', goOffline);
    $('cheerBtn').addEventListener('click', function () { N.sendChat('cheer', '加油！'); R.toast('💪 已为队友加油'); });
    $('waterBtn').addEventListener('click', function () { N.sendChat('water', '分你一瓶水'); R.toast('💧 已向队友分享补给'); });
    $('modalCloseBtn').addEventListener('click', dismissModal);
    $('modalOverlay').addEventListener('click', function (ev) {
      if (ev.target === $('modalOverlay')) dismissModal();
    });

    var paceBtns = document.querySelectorAll('.pace-btn');
    for (var i = 0; i < paceBtns.length; i++) {
      paceBtns[i].addEventListener('click', function () { doAdvance(this.dataset.pace); });
    }

    document.addEventListener('keydown', function (ev) {
      if (ev.repeat) return;
      var key = ev.key;
      var screen = document.body.dataset.screen;

      if (key === 'h' || key === 'H' || key === '?') {
        ev.preventDefault();
        if (R.isModalOpen() && $('lobbyOverlay').hidden) dismissModal();
        else if ($('lobbyOverlay').hidden) showHelp();
        return;
      }
      if (key === 'p' || key === 'P') { ev.preventDefault(); toggleAudio(); return; }
      if (key === 'm' || key === 'M') {
        ev.preventDefault();
        if (R.isSpotOpen()) R.closeSpotManual();
        else if (screen === 'playing') R.openSpotManual(D.current(), state);
        return;
      }
      if (!$('lobbyOverlay').hidden) {
        if (key === 'Escape') { ev.preventDefault(); closeLobby(); }
        return;
      }
      if (R.isSpotOpen()) {
        if (key === 'Escape') { ev.preventDefault(); R.closeSpotManual(); }
        return;
      }
      if (scenicMode === 'view' && key === 'Escape') { ev.preventDefault(); setScenic(null); return; }
      if (R.isModalOpen()) {
        if (key === 'Escape') { ev.preventDefault(); dismissModal(); return; }
        if (/^[1-9]$/.test(key)) {
          var idx = Number(key) - 1;
          if (modalChoices[idx] && modalChoices[idx].onClick) {
            ev.preventDefault();
            modalChoices[idx].onClick();
          }
        }
        return;
      }
      if (screen === 'home') {
        if (key === 'Enter' || key === ' ') { ev.preventDefault(); startGame(); }
        return;
      }
      if (screen === 'result') {
        if (key === 'Enter' || key === ' ' || key === 'r' || key === 'R') { ev.preventDefault(); startGame(); }
        return;
      }
      if (screen !== 'playing' || !state || state.ended) return;
      if (key === ' ' || key === 'Enter' || key === 'ArrowRight') { ev.preventDefault(); doAdvance('steady'); }
      else if (key === 'ArrowUp') { ev.preventDefault(); doAdvance('rush'); }
      else if (key === 'ArrowDown') { ev.preventDefault(); doAdvance('slow'); }
      else if (key === 'r' || key === 'R') { ev.preventDefault(); doAdvance('rest'); }
      else if (key === 'f' || key === 'F') { ev.preventDefault(); enterSafeHouse(); }
      else if (key === 'v' || key === 'V') { ev.preventDefault(); $('viewBtn').click(); }
      else if (key === 'g' || key === 'G') { ev.preventDefault(); $('sceneryBtn').click(); }
      else if (key === '1') useSupply('water');
      else if (key === '2') useSupply('snack');
      else if (key === '3') useSupply('tea');
      else if (key === '4') useSupply('bandage');
    });

    bindNetEvents();
    N.probe().then(function (ok) {
      serverAvailable = ok;
      N.startOfflineCompanions(selectedZodiac, selectedMountain);
      updateNetLabels();
      refreshTeam();
      if (ok) openLobby();
    });
  }

  global.XS_MAIN = {
    startGame: startGame,
    doAdvance: doAdvance,
    useSupply: useSupply,
    enterSafeHouse: enterSafeHouse,
    showHome: showHome,
    selectMountain: selectMountain,
    toggleAudio: toggleAudio,
    getState: function () { return state; }
  };

  bind();
  showHome();
})(window);
