/* 中国名山登顶记 — 控制器：全国名山切换（北京 / 三山五岳 / 31 省）、景点手册、同款配音、生肖、灾害、补给站与 100 人联机 */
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
  var mountainGroup = 'beijing';   // 选山分组：beijing | sanyue | province
  var mountainProvince = '北京';    // 分组为 province 时当前选择的省份
  var onlineMode = false;
  var serverAvailable = false;
  var modalMode = null;
  var modalChoices = [];
  var activeChoiceSource = null;
  var notifiedDown = {};
  var tutorialActive = false;
  var tutorialStep = 0;
  var pendingDifficultyTimer = null;
  var pendingReviveResult = null; // 金币免死弹窗暂存的失败结算
  var saveTimer = null;
  var locomotionEndAt = 0; // 当前走路动画结束的时间戳：难度弹窗必须等动作播完
  var pendingPromptTimer = null; // 走完 5 步动画并等待 1 秒后才弹提示
  var PROMPT_EXTRA_WAIT = 1000; // 动画结束后的等待时间（毫秒）
  var RETREAT_PCT = 20; // 提示中「往后退」的回退幅度（普通玩家）
  var RETREAT_CHANCE = 0.35; // 普通玩家每次提示随机出现「往后退」的概率
  var TUTORIAL_KEY = 'xs_tutorial_v1';

  // 首次开局的新手指导：按顺序指向所有按键 / 控件（走满 5 步后才轮到难度选择）
  var TUTORIAL_STEPS = [
    { sel: '.pace-btn[data-pace="steady"]', title: '稳步攀登 · 空格 / 回车', text: '按「空格」（或点这里）向上攀登，消耗均衡。人物先走完 5 步动作并等待 1 秒后才弹出提示：可「继续向上」或「下山离开」（下山没有二次提示），有时还会随机出现「往后退 20%」；走满 5 步并选难度后进入正式挑战。' },
    { sel: '.pace-btn[data-pace="rush"]', title: '加快脚步 · ↑', text: '按「↑」快走：进度更多，但体力与水分消耗大增，还有扭伤风险。同样先走完走路动作并等 1 秒才出提示；灾害中、陡坡（4 星以上）或扭伤时千万别用，会直接失足失败！' },
    { sel: '.pace-btn[data-pace="slow"]', title: '慢行赏景 · ↓', text: '按「↓」慢行：省力省水、兴致略升，适合陡坡、体力吃紧或灾害持续时稳着走。' },
    { sel: '.pace-btn[data-pace="rest"]', title: '原地休整 · R', text: '按「R」在石阶旁歇脚：恢复体力并少量补水，但每座山有次数上限（按钮左上角显示剩余次数），用完禁用。' },
    { sel: '#supplyGrid', title: '随身补给 · 1 / 2 / 3 / 4', text: '按「1」饮用水（水分 +30）、「2」能量棒（体力 +26）、「3」热姜茶（体力 +12 · 兴致 +14）、「4」创可贴（解除扭伤），也可以直接点击按钮。' },
    { sel: '#progressPct', title: '补给站 / 嘉年华 · F', text: '走到路线上 🏠 补给站附近按「F」进站休整、解除灾害并领补给（每站 50% 概率不开门）；撞见 3% 概率的 🎪 美食嘉年华时按「F」进入，体力 / 水分 / 兴致全满。' },
    { sel: '#cableBar', altSel: '#progressPct', title: '乘坐缆车 · C', text: '每座山都有缆车：走到缆车下站附近（约 12%–25% 处），路线面板会出现缆车条，按「C」或点按钮花 1 枚金币（通关一次奖励 1 枚）即可凌空直达上站；GM 账号任意进度都能免费直接上缆车。' },
    { sel: '#spotBtn', title: '景点手册 · M', text: '按「M」打开景点手册：查看本山全部真实景点介绍，还能点「🔊 朗读介绍」听讲解。' },
    { sel: '#sceneryBtn', title: '观景 / 歇脚 · G', text: '按「G」进入观景与歇脚实景镜头，看看云海山色；再按一次返回登山。' },
    { sel: '#viewBtn', title: '切换视角 · V', text: '按「V」在跟随视角与第一人称视角之间切换，方便看清前方山道。' },
    { sel: '#audioBtn', title: '声音设置 · P', text: '按「P」打开声音面板：切换手动点读 / 自动旁白 / 关闭，配乐二选一（山野五声 / 松林奇趣），调整音量与环境音。' },
    { sel: '#helpBtn', title: '玩法说明 · H', text: '按「H」随时打开玩法说明；也可以点击右上角的「?」按钮。' },
    { sel: null, title: '环顾四周 · 难度与 GM', text: '按住画面拖动环顾四周，滚轮或双指缩放。走满 5 步并完成走路动作后会弹出简单 / 中等 / 地狱三档难度选择（约 70% / 30% / 5%），每次提示都有「下山离开」，并随机出现「往后退 20%」。GM 账号前进无提示，可按 ← 或点「往后倒退」随时后退，并免费直接上缆车。' }
  ];

  function $(id) { return document.getElementById(id); }

  // ===== 新手指导 =====
  function tutorialSeen() {
    try { return global.localStorage.getItem(TUTORIAL_KEY) === '1'; } catch (e) { return false; }
  }
  function markTutorialSeen() {
    try { global.localStorage.setItem(TUTORIAL_KEY, '1'); } catch (e) {}
  }
  function tutTarget() {
    var step = TUTORIAL_STEPS[tutorialStep];
    if (!step) return null;
    var sels = [step.sel, step.altSel];
    for (var i = 0; i < sels.length; i++) {
      if (!sels[i]) continue;
      var node = document.querySelector(sels[i]);
      if (!node || node.hidden) continue;
      var rect = node.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      return node;
    }
    return null;
  }
  // 箭头完全按几何量绘制（卡片左缘/宽度/朝向起点 y → 光斑边缘），不依赖测高
  function drawTutArrow(cardLeft, cardW, sy, sr, cardBelow) {
    var line = $('tutArrowLine'), head = $('tutArrowHead'), svg = $('tutArrow');
    if (!line || !head || !svg) return;
    var anchorX = sr.left + (sr.right - sr.left) / 2;
    var sx = Math.max(cardLeft + 22, Math.min(cardLeft + cardW - 22, anchorX));
    var ex = Math.max(sr.left + 6, Math.min(sr.right - 6, sx));
    var ey = cardBelow ? sr.bottom : sr.top;
    var dx = ex - sx, dy = ey - sy;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len < 8) { svg.style.display = 'none'; return; }
    svg.style.display = '';
    var ux = dx / len, uy = dy / len;
    var bx = ex - ux * 11, by = ey - uy * 11;
    line.setAttribute('x1', sx.toFixed(1));
    line.setAttribute('y1', sy.toFixed(1));
    line.setAttribute('x2', bx.toFixed(1));
    line.setAttribute('y2', by.toFixed(1));
    var px = -uy, py = ux;
    var tip = (ex - ux * 1).toFixed(1) + ',' + (ey - uy * 1).toFixed(1);
    var l = (bx + px * 6.5).toFixed(1) + ',' + (by + py * 6.5).toFixed(1);
    var rr = (bx - px * 6.5).toFixed(1) + ',' + (by - py * 6.5).toFixed(1);
    head.setAttribute('points', tip + ' ' + l + ' ' + rr);
  }
  function layoutTutorialStep() {
    var layer = $('tutorialLayer');
    if (!layer || layer.hidden) return;
    var step = TUTORIAL_STEPS[tutorialStep];
    if (!step) return;
    var card = $('tutCard'), spot = $('tutSpot'), svg = $('tutArrow');
    var target = tutTarget();
    var vw = global.innerWidth || 1280, vh = global.innerHeight || 760;
    var cw = Math.min(340, vw - 24);
    card.style.width = cw + 'px';
    if (target) {
      try { target.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {}
      var r = target.getBoundingClientRect();
      var pad = 7, gap = 30;
      var sx0 = r.left - pad, sy0 = r.top - pad;
      var sw = r.width + pad * 2, sh = r.height + pad * 2;
      if (sx0 < 2) sx0 = 2;
      if (sy0 < 2) sy0 = 2;
      if (sx0 + sw > vw - 2) sx0 = Math.max(2, vw - 2 - sw);
      if (sy0 + sh > vh - 2) sy0 = Math.max(2, vh - 2 - sh);
      spot.hidden = false;
      spot.style.left = sx0 + 'px';
      spot.style.top = sy0 + 'px';
      spot.style.width = sw + 'px';
      spot.style.height = sh + 'px';
      var sr = { left: sx0, top: sy0, right: sx0 + sw, bottom: sy0 + sh };
      var ch = card.offsetHeight || 150;
      var belowTop = sr.bottom + gap;
      var fitsBelow = belowTop + ch <= vh - 6;
      var fitsAbove = sr.top - gap - ch >= 6;
      var below;
      if (fitsBelow) below = true;
      else if (fitsAbove) below = false;
      else below = (vh - sr.bottom) >= sr.top;
      var left = r.left + r.width / 2 - cw / 2;
      left = Math.max(10, Math.min(vw - cw - 10, left));
      card.style.left = left + 'px';
      if (below) {
        card.style.bottom = 'auto';
        card.style.top = belowTop + 'px';
      } else {
        // 目标上方：用 bottom 锚定，卡片底边恒与光斑保持 gap，不受文字行数与测高时机影响
        card.style.top = 'auto';
        card.style.bottom = (vh - (sr.top - gap)) + 'px';
      }
      drawTutArrow(left, cw, below ? belowTop : (sr.top - gap), sr, below);
    } else {
      spot.hidden = true;
      svg.style.display = 'none';
      var ch2 = card.offsetHeight || 160;
      card.style.bottom = 'auto';
      card.style.left = Math.max(10, (vw - cw) / 2) + 'px';
      card.style.top = Math.max(60, (vh - ch2) / 2) + 'px';
    }
  }
  var tutRelayoutTimer = null;
  function renderTutorialStep() {
    var layer = $('tutorialLayer');
    if (!layer || layer.hidden) return;
    var step = TUTORIAL_STEPS[tutorialStep];
    if (!step) return;
    $('tutStep').textContent = (tutorialStep + 1) + ' / ' + TUTORIAL_STEPS.length;
    $('tutTitle').textContent = step.title;
    $('tutText').textContent = step.text;
    $('tutPrevBtn').disabled = tutorialStep === 0;
    $('tutNextBtn').textContent = tutorialStep === TUTORIAL_STEPS.length - 1 ? '开始登山 →' : '下一步 →';
    layoutTutorialStep();
    // 低帧率环境（如软件渲染）下文字换行后的高度可能延后一帧才反映到测高：下一帧与 300ms 后再校正一次
    var myStep = tutorialStep;
    if (typeof global.requestAnimationFrame === 'function') {
      global.requestAnimationFrame(function () {
        if (tutorialActive && tutorialStep === myStep) layoutTutorialStep();
      });
    }
    if (tutRelayoutTimer) clearTimeout(tutRelayoutTimer);
    tutRelayoutTimer = setTimeout(function () {
      tutRelayoutTimer = null;
      if (tutorialActive && tutorialStep === myStep) layoutTutorialStep();
    }, 300);
  }
  function showTutorial() {
    if (!state || document.body.dataset.screen !== 'playing' || R.isModalOpen()) return;
    tutorialActive = true;
    tutorialStep = 0;
    $('tutorialLayer').hidden = false;
    renderTutorialStep();
  }
  function tutorialGo(delta) {
    if (!tutorialActive) return;
    var next = tutorialStep + delta;
    if (next < 0) return;
    if (next >= TUTORIAL_STEPS.length) { closeTutorial(); return; }
    tutorialStep = next;
    renderTutorialStep();
  }
  function closeTutorial() {
    $('tutorialLayer').hidden = true;
    if (!tutorialActive) return;
    tutorialActive = false;
    markTutorialSeen();
    if (state && !state.ended) {
      R.toast('🎓 先按空格或点「稳步攀登」走满 5 步，走完会弹出难度选择');
      maybeScheduleDifficulty(250);
    }
  }

  // ===== 三档难度（走满 5 步且走完动作后才弹出） =====
  function showDifficultyModal(isSwitch) {
    if (!state || state.ended || state.gm) return;
    var cur = state.difficulty || 'normal';
    var choices = D.DIFFICULTIES.map(function (d) {
      return {
        label: d.icon + ' ' + d.name + ' · 通过率约 ' + d.rate + '%' + (isSwitch && d.id === cur ? '（当前）' : ''),
        hint: d.desc,
        diffClass: d.id,
        onClick: function () { chooseDifficulty(d.id); }
      };
    });
    modalMode = 'difficulty';
    activeChoiceSource = null;
    modalChoices = withCommonChoices(choices, { retreat: true });
    R.renderModal({
      tag: '⛰ 选择难度',
      title: isSwitch ? '切换本局难度' : '选择本局登山难度',
      desc: isSwitch
        ? '切换后从下一步起按新难度计算体力、水分与时间消耗。'
        : '已经走满 5 步，山道就在脚下。挑一个适合自己的难度开始正式挑战——简单约 70% 能登顶，中等约 30%，地狱只有约 5%。之后也可点击顶部难度标签随时切换。',
      extra: '<p class="diff-note">🎯 通过率为模拟统计：🟢 简单约 70% · 🟡 中等约 30% · 🔴 地狱约 5%。难度只影响体力、水分与时间消耗，不改变灾害规则与补给站开门概率。</p>',
      choices: modalChoices
    });
  }
  function chooseDifficulty(id) {
    if (!state || state.ended || state.gm) return;
    var def = D.difficultyById ? D.difficultyById(id) : null;
    state.difficulty = def ? def.id : 'normal';
    state.difficultyChosen = true;
    if (pendingDifficultyTimer) { clearTimeout(pendingDifficultyTimer); pendingDifficultyTimer = null; }
    R.closeModal();
    modalMode = null;
    activeChoiceSource = null;
    modalChoices = [];
    S.addLog(state, '本局难度设为「' + (def ? def.name : state.difficulty) + '」（模拟通过率约 ' + (def ? def.rate : 30) + '%）。', 'event');
    syncAll();
    R.toast('⛰ 本局难度：' + (def ? def.icon + ' ' + def.name : state.difficulty) + ' · 通过率约 ' + (def ? def.rate : 30) + '%');
  }
  function maybeScheduleDifficulty(delay) {
    if (!state || state.ended || state.difficultyChosen || state.gm) return;
    if ((state.walkSteps || 0) < 5) return;
    if (pendingDifficultyTimer) clearTimeout(pendingDifficultyTimer);
    // 必须等这一步的走路动作播完（至少到 locomotionEndAt 之后）才弹出难度选择
    var remain = Math.max(0, locomotionEndAt - Date.now()) + 120;
    var wait = Math.max(delay === undefined ? 300 : delay, remain);
    pendingDifficultyTimer = setTimeout(function () {
      pendingDifficultyTimer = null;
      if (!state || state.ended || state.difficultyChosen) return;
      if (document.body.dataset.screen !== 'playing') return;
      if (tutorialActive || R.isModalOpen() || R.isSpotOpen() || !$('lobbyOverlay').hidden) {
        maybeScheduleDifficulty(420);
        return;
      }
      if (scenicMode) setScenic(null);
      showDifficultyModal(false);
    }, wait);
  }

  // ===== 自动存档 =====
  function doSaveNow() {
    if (!state || state.ended) return;
    if (document.body.dataset.screen !== 'playing') return;
    if (S.saveGame) S.saveGame(state, N.exportOfflineState ? N.exportOfflineState() : null);
  }
  function saveProgress() {
    if (!state || state.ended) return;
    if (document.body.dataset.screen !== 'playing') return;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { saveTimer = null; doSaveNow(); }, 100);
  }
  function cancelSaveTimer() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  }
  function updateResumeUI() {
    var btn = $('resumeBtn'), line = $('resumeLine');
    var save = S.loadGame ? S.loadGame() : null;
    if (!save || !save.state) {
      if (btn) btn.hidden = true;
      if (line) { line.hidden = true; line.textContent = ''; }
      return;
    }
    var st = save.state;
    var m = M.byId(st.mountainId);
    if (!m || m.id !== st.mountainId) {
      if (btn) btn.hidden = true;
      if (line) { line.hidden = true; line.textContent = ''; }
      return;
    }
    var diff = D.difficultyById ? D.difficultyById(st.difficulty || 'normal') : null;
    if (btn) {
      btn.hidden = false;
      btn.textContent = '📂 继续上次攀登（' + (st.gm ? '👑 GM · ' : '') + m.icon + ' ' + m.name + ' ' + Math.round(st.progress || 0) + '%）';
    }
    if (line) {
      line.hidden = false;
      var when = save.at ? new Date(save.at) : null;
      var hhmm = when ? ((when.getHours() < 10 ? '0' : '') + when.getHours() + ':' + (when.getMinutes() < 10 ? '0' : '') + when.getMinutes()) : '';
      line.textContent = '💾 上次存档：' + (st.gm ? '👑 GM · ' : '') + m.icon + ' ' + m.name + ' · 走到 ' + Math.round(st.progress || 0) + '%（已走 ' + (st.walkSteps || 0) + ' 步）· 难度 ' +
        (st.gm ? '👑 GM 模式' : (st.difficultyChosen && diff ? diff.icon + ' ' + diff.name : '待选')) + ' · 体力 ' + Math.round(st.stamina) + ' / 水分 ' + Math.round(st.water) +
        ' · 已用时 ' + Math.round(st.minutes || 0) + ' 分钟' + (hhmm ? ' · 存于 ' + hhmm : '');
    }
  }
  function updateCoinUI() {
    var n = S.loadCoins ? S.loadCoins() : 0;
    var line = $('coinLine');
    if (line) line.textContent = '🪙 金币 × ' + n + ' · 每通关一次 +1，可免死一次或乘缆车';
  }

  function paintZodiacs() {
    R.buildZodiacs(selectedZodiac, function (id) {
      if (id === 'gm') { openGmLogin(); return; }
      selectedZodiac = id;
      closeGmLogin();
      paintZodiacs();
      if (W) W.setZodiac(id, '');
      if (!N.isOnline() && !state) { N.startOfflineCompanions(id, selectedMountain); refreshTeam(); }
    });
    if (selectedZodiac !== 'gm' && $('gmLogin')) $('gmLogin').hidden = true;
  }

  // ===== GM 账号登录（生肖区末尾的 GM 卡片，单独输入密码 888） =====
  function gmPassword() {
    return (Z && Z.GM_ACCOUNT && Z.GM_ACCOUNT.password) || '888';
  }
  function openGmLogin() {
    var box = $('gmLogin');
    if (!box) return;
    box.hidden = false;
    if ($('gmLoginMsg')) $('gmLoginMsg').textContent = selectedZodiac === 'gm' ? '已登录 GM 账号（重新输入密码可保持登录）' : '';
    var input = $('gmPassInput');
    if (input) {
      input.value = '';
      try { input.focus(); } catch (e) {}
    }
  }
  function closeGmLogin() {
    if ($('gmLogin')) $('gmLogin').hidden = true;
    if ($('gmPassInput')) $('gmPassInput').value = '';
    if ($('gmLoginMsg')) $('gmLoginMsg').textContent = '';
  }
  function submitGmLogin() {
    var input = $('gmPassInput');
    var msg = $('gmLoginMsg');
    var val = input ? String(input.value || '').trim() : '';
    if (val !== gmPassword()) {
      if (msg) msg.textContent = '❌ 密码错误，请重新输入';
      if (input) { input.value = ''; try { input.focus(); } catch (e) {} }
      return false;
    }
    selectedZodiac = 'gm';
    closeGmLogin();
    paintZodiacs();
    if (W) W.setZodiac('gm', '');
    if (!N.isOnline() && !state) { N.startOfflineCompanions('gm', selectedMountain); refreshTeam(); }
    R.toast('👑 GM 账号登录成功：全参数满值 · 无视灾害 · 免费直接上缆车');
    return true;
  }
  function paintKits() {
    R.buildKits(selectedKit, function (id) { selectedKit = id; paintKits(); });
  }

  function playerName() {
    return ($('nameInput') && $('nameInput').value || '香山旅人').trim() || '香山旅人';
  }

  function isDownedPlayer(p) {
    return !!(p && (p.downed || (p.ended && p.outcome && p.outcome !== 'summit')));
  }

  function refreshTeam() {
    var all = (N.getPlayers() || []);
    var list;
    if (!N.isOnline()) {
      list = [{
        id: 'me', name: playerName(), zodiacId: selectedZodiac,
        progress: state ? state.progress : 0, inSafeHouse: state ? state.inSafeHouse : null,
        status: state ? state.status : {}
      }].concat(all);
    } else {
      list = all.slice();
      list.sort(function (a, b) { return (b.progress || 0) - (a.progress || 0); });
    }
    R.renderTeam(list, N.isOnline() ? N.getId() : 'me', N.isOnline());
    var others = state ? list.filter(function (p) {
      return p.id !== N.getId() && p.id !== 'me';
    }) : [];
    // 在线房间最多 100 人：3D 同屏只渲染离自己最近的 24 位，倒地/失败的队友优先展示
    if (N.isOnline() && others.length > 24) {
      var myP = state.progress || 0;
      others = others.slice().sort(function (a, b) {
        var da = Math.abs((a.progress || 0) - myP) - (isDownedPlayer(a) ? 80 : 0);
        var db = Math.abs((b.progress || 0) - myP) - (isDownedPlayer(b) ? 80 : 0);
        return da - db;
      }).slice(0, 24);
    }
    if (W) W.setTeammates(others);
  }

  function syncWorld() {
    if (!W || !state) return;
    W.setProgress(state.progress);
    W.setWeather(state.weather);
    W.setDisaster(state.disaster ? state.disaster.id : null);
    W.setTime(state.minutes);
    if (W.setCarnival) W.setCarnival(state.carnival || null);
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
    saveProgress();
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

  function mountainsNav() {
    return { group: mountainGroup, province: mountainProvince, onGroup: pickMountainGroup, onProvince: pickProvince };
  }
  function mountainsInView() {
    return M.LIST.filter(function (m) {
      if (mountainGroup === 'province') return m.province === mountainProvince;
      return m.group === mountainGroup;
    });
  }
  function pickMountainGroup(g) {
    mountainGroup = g;
    if (g === 'province' && M.PROVINCES && M.PROVINCES.indexOf(mountainProvince) < 0) mountainProvince = '北京';
    var list = mountainsInView();
    if (!list.length) return;
    if (!list.some(function (m) { return m.id === selectedMountain; })) selectMountain(list[0].id, true);
    else R.buildMountains(selectedMountain, selectMountain, mountainsNav());
  }
  function pickProvince(name) {
    mountainProvince = name;
    mountainGroup = 'province';
    var list = mountainsInView();
    if (!list.length) return;
    selectMountain(list[0].id, true);
  }
  // keepGroup=true：从分组导航进入时（如切到「全国 31 省 · 北京」复用北京 15 座）保持当前分组视图不被山自身的 group 覆盖
  function selectMountain(id, keepGroup) {
    var m = M.byId(id);
    if (!m) return;
    selectedMountain = m.id;
    var stayProvince = mountainGroup === 'province' && m.province === mountainProvince;
    if (keepGroup) {
      if (m.group === 'province' && m.province) mountainProvince = m.province;
    } else if (stayProvince) {
      // 在「全国 31 省」当前省份视图内换山：保持省份分组与下拉不变
    } else {
      if (m.group) mountainGroup = m.group;
      if (m.group === 'province' && m.province) mountainProvince = m.province;
    }
    m = D.setMountain(m.id);
    R.buildMountains(selectedMountain, selectMountain, mountainsNav());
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
    if (pendingDifficultyTimer) { clearTimeout(pendingDifficultyTimer); pendingDifficultyTimer = null; }
    cancelPendingPrompt();
    locomotionEndAt = 0;
    if (tutorialActive) { tutorialActive = false; if ($('tutorialLayer')) $('tutorialLayer').hidden = true; }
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
      if (W.setCarnival) W.setCarnival(null);
    }
    updateBestLine();
    refreshTeam();
    updateResumeUI();
    updateCoinUI();
    closeGmLogin();
  }

  function startGame() {
    var isGm = selectedZodiac === 'gm';
    var name = isGm ? 'GM 管理员' : playerName();
    if ($('lobbyName')) $('lobbyName').value = name;
    var m = D.setMountain(selectedMountain);
    if (pendingDifficultyTimer) { clearTimeout(pendingDifficultyTimer); pendingDifficultyTimer = null; }
    cancelPendingPrompt();
    pendingReviveResult = null;
    cancelSaveTimer();
    tutorialActive = false;
    locomotionEndAt = 0;
    if ($('tutorialLayer')) $('tutorialLayer').hidden = true;
    if (S.clearGame) S.clearGame();
    // GM 账号强制离线体验，避免影响联机房间与排行榜
    if (isGm && onlineMode && N.isOnline()) {
      N.leave();
      onlineMode = false;
      notifiedDown = {};
      updateNetLabels();
      R.toast('👑 GM 账号为离线体验模式，已退出联机房间');
    }
    state = S.createState(selectedKit, selectedZodiac, name, onlineMode && N.isOnline(), selectedMountain);
    pendingCarnivalResult = null;
    if (!onlineMode || !N.isOnline()) N.startOfflineCompanions(selectedZodiac, selectedMountain);
    state.inSafeHouse = null;
    var first = D.ROUTE[0], last = D.ROUTE[D.ROUTE.length - 1];
    S.addLog(state, '以「' + Z.byId(selectedZodiac).name + '」从' + first.name + '出发，目标：' +
      last.name + '（海拔 ' + m.altTop + ' m）。', 'landmark');
    if (isGm) {
      S.addLog(state, '👑 GM 账号特权已启用：全参数满值 · 体力 / 水分 / 时间锁定 · 无视所有灾害 · 免费直接上缆车 · 可一直加快脚步 · 可乘 🚄 火车 / 🚗 汽车 / ✈️ 飞机 / 🚀 火箭 直达山顶。', 'good');
    } else {
      S.addLog(state, '💾 已开启自动存档；走满 5 步并完成走路动作后弹出难度选择（简单 / 中等 / 地狱）。', 'normal');
    }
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
    R.toast((isGm ? '👑 GM 账号' : (onlineMode ? '🌐 联机同行' : '👥 12 生肖同行')) + ' · ' + m.icon + ' ' + m.name + ' 出发！');
    updateResumeUI();
    updateCoinUI();
    // 第一次开始游戏：弹出新手指导（全部按键 + 箭头指向）；GM 账号直接开始
    // 若到时正有事件/弹窗或页面极慢，稍后重试，避免新手指导被错过
    if (!tutorialSeen() && !isGm) {
      var tryShowTutorial = function () {
        if (!state || state.ended || tutorialSeen() || document.body.dataset.screen !== 'playing') return;
        if (tutorialActive || R.isModalOpen() || !$('lobbyOverlay').hidden) { setTimeout(tryShowTutorial, 450); return; }
        showTutorial();
      };
      setTimeout(tryShowTutorial, 450);
    }
  }

  // 读取自动存档：还原山峰、生肖、装备、状态、难度与离线 12 生肖同伴
  function resumeGame() {
    var save = S.loadGame ? S.loadGame() : null;
    if (!save || !save.state) { R.toast('没有可继续的存档'); updateResumeUI(); return; }
    var st = save.state;
    var m = M.byId(st.mountainId);
    if (!m || m.id !== st.mountainId) { if (S.clearGame) S.clearGame(); updateResumeUI(); return; }
    if (pendingDifficultyTimer) { clearTimeout(pendingDifficultyTimer); pendingDifficultyTimer = null; }
    cancelPendingPrompt();
    cancelSaveTimer();
    locomotionEndAt = 0;
    if (N.isOnline()) N.leave();
    onlineMode = false;
    notifiedDown = {};
    selectedMountain = m.id;
    if (m.group) mountainGroup = m.group;
    if (m.group === 'province' && m.province) mountainProvince = m.province;
    selectedZodiac = st.zodiacId || selectedZodiac;
    selectedKit = st.kitId || selectedKit;
    D.setMountain(m.id);
    state = st;
    state.online = false;
    state.soloRoom = false;
    state.inSafeHouse = null;
    state.ended = false;
    if (state.zodiacId === 'gm') state.gm = true;
    if (state.gm) state.difficultyChosen = true;
    if (!state.difficulty) state.difficulty = 'normal';
    if (state.difficultyChosen === undefined) state.difficultyChosen = false;
    if (state.walkSteps === undefined) state.walkSteps = 0;
    if (state.cableUsed === undefined) state.cableUsed = false;
    if (state.reviveUsed === undefined) state.reviveUsed = false;
    pendingReviveResult = null;
    closeGmLogin();
    if ($('nameInput')) $('nameInput').value = state.playerName || '香山旅人';
    if ($('lobbyName')) $('lobbyName').value = state.playerName || '香山旅人';
    paintZodiacs();
    paintKits();
    R.buildMountains(selectedMountain, selectMountain, mountainsNav());
    R.buildProfile();
    var restoredOffline = false;
    if (save.offline && N.importOfflineState) restoredOffline = N.importOfflineState(save.offline);
    if (!restoredOffline) N.startOfflineCompanions(state.zodiacId || selectedZodiac, selectedMountain);
    R.closeModal();
    R.closeSpotManual();
    setScenic(null);
    modalMode = null;
    activeChoiceSource = null;
    modalChoices = [];
    tutorialActive = false;
    if ($('tutorialLayer')) $('tutorialLayer').hidden = true;
    R.setScreen('playing');
    if (W) {
      W.setMountain(m);
      W.setShowcase(false);
      W.setZodiac(state.zodiacId || selectedZodiac, state.playerName || '');
      W.setMood('normal');
      if (W.setPodium) W.setPodium(false);
      W.setProgress(state.progress || 0);
    }
    if (A) A.unlock();
    syncAll();
    updateResumeUI();
    updateCoinUI();
    R.toast('📂 已读取存档：' + (state.gm ? '👑 GM · ' : '') + m.icon + ' ' + m.name + ' · ' + Math.round(state.progress || 0) + '%，继续向上！');
    maybeScheduleDifficulty(650);
  }

  function finish(result) {
    if (pendingDifficultyTimer) { clearTimeout(pendingDifficultyTimer); pendingDifficultyTimer = null; }
    cancelPendingPrompt();
    pendingReviveResult = null;
    cancelSaveTimer();
    locomotionEndAt = 0;
    if (tutorialActive) { tutorialActive = false; if ($('tutorialLayer')) $('tutorialLayer').hidden = true; }
    if (S.clearGame) S.clearGame();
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
    // 通关奖励：每登顶一次奖励 1 枚金币（全局持久化）
    var earned = result.outcome === 'summit' ? 1 : 0;
    result.coinsEarned = earned;
    result.coinsTotal = earned ? S.addCoins(earned) : S.loadCoins();
    R.renderResult(result, rec);
    updateBestLine();
    updateCoinUI();
    state.score = result.score;
    state.finishMinutes = result.minutes;
    state.failReason = result.outcome === 'summit' ? '' : (result.title || result.failReason || '');
    // 挑战失败：标记为倒地并同步到房间，其他玩家能在山道旁看到倒下的你
    state.downed = result.outcome !== 'summit';
    N.sync(state, true);
    if (A) {
      A.play(result.outcome === 'summit' ? 'summit' : 'fail');
      var endText = result.voice || (result.title + '。' + result.desc);
      A.speakAuto(endText);
    }
    if (MU) MU.setScene('home', 'sunny', result.outcome === 'summit' ? 'summit' : 'home');
    updateResumeUI();
    updateCoinUI();
  }

  // ===== 金币免死：本局即将失败时询问是否消耗 1 枚金币免死一次（每局限 1 次） =====
  function closeReviveModal() {
    R.closeModal();
    modalMode = null;
    activeChoiceSource = null;
    modalChoices = [];
  }
  function handleResult(result) {
    if (!result) return;
    if (result.outcome === 'summit' || !state || state.gm || state.reviveUsed) { finish(result); return; }
    var coins = S.loadCoins ? S.loadCoins() : 0;
    if (coins < 1) { finish(result); return; }
    pendingReviveResult = result;
    modalMode = 'revive';
    activeChoiceSource = null;
    var choices = [
      {
        label: '🪙 使用 1 枚金币免死一次（余 ' + (coins - 1) + ' 枚）',
        hint: '体力 / 水分 / 兴致恢复到 70，解除灾害与扭伤，继续本局（每局限 1 次）',
        reviveChoice: true,
        onClick: function () { useCoinRevive(); }
      },
      {
        label: '不用金币，结束本局',
        hint: '本局按失败结算，保留现有 ' + coins + ' 枚金币',
        onClick: function () { var r = pendingReviveResult; closeReviveModal(); if (r) finish(r); }
      }
    ];
    modalChoices = withCommonChoices(choices, { retreat: false });
    R.renderModal({
      tag: '🪙 金币免死',
      title: '本局即将失败 · 使用金币免死？',
      desc: '本局因「' + (result.title || '行程结束') + '」即将结束。你现有 ' + coins + ' 枚金币（每通关一次奖励 1 枚），可消耗 1 枚免死一次继续攀登。',
      extra: '<p class="diff-note">🪙 金币用途二选一：① 免死一次（每局限 1 次）② 在缆车下站花 1 枚乘缆车直达上站。' +
        (result.failReason ? '<br>⚠ ' + result.failReason : '') + '</p>',
      choices: modalChoices
    });
  }
  function useCoinRevive() {
    var result = pendingReviveResult;
    if (!state || !result) { closeReviveModal(); return; }
    if (!S.spendCoins || !S.spendCoins(1)) { closeReviveModal(); finish(result); return; }
    pendingReviveResult = null;
    state.reviveUsed = true;
    state.ended = false;
    state.outcome = null;
    state.fatalOutcome = null;
    state.fatalReason = '';
    state.downed = false;
    state.stamina = 70;
    state.water = 70;
    state.morale = 70;
    state.status.injured = false;
    state.disaster = null;
    var limit = D.CONFIG.closeMinute - D.CONFIG.startHour * 60;
    if (state.minutes >= limit - 30) state.minutes = Math.max(0, limit - 45);
    if (state.progress >= 100) state.progress = 99;
    S.addLog(state, '🪙 消耗 1 枚金币免死一次：体力 / 水分 / 兴致恢复到 70，解除灾害与扭伤，继续向上！（剩余 ' + S.loadCoins() + ' 枚）', 'good');
    closeReviveModal();
    if (N.isOnline()) N.clearDisaster();
    if (A) A.play('landmark');
    syncAll();
    updateCoinUI();
    R.toast('🪙 已使用 1 枚金币免死，状态恢复，继续攀登！（剩余 ' + S.loadCoins() + ' 枚）');
    maybeScheduleDifficulty(400);
  }

  // ===== 走完走路动画 + 等待 1 秒后弹提示；每次提示追加「往后退 / 下山离开」 =====
  function cancelPendingPrompt() {
    if (pendingPromptTimer) { clearTimeout(pendingPromptTimer); pendingPromptTimer = null; }
  }
  function scheduleAfterWalk(fn, animMs) {
    cancelPendingPrompt();
    pendingPromptTimer = setTimeout(function () {
      pendingPromptTimer = null;
      if (!state || state.ended || document.body.dataset.screen !== 'playing') return;
      fn();
    }, Math.max(0, animMs || 0) + PROMPT_EXTRA_WAIT);
  }
  function closeChoiceOnly() {
    R.closeModal();
    modalMode = null;
    activeChoiceSource = null;
    modalChoices = [];
  }
  // 通用追加选项：每次提示都多一个「下山离开」；「往后退 20%」按概率随机出现
  function withCommonChoices(choices, opts) {
    opts = opts || {};
    var list = (choices || []).slice();
    if (opts.retreat && Math.random() < RETREAT_CHANCE) {
      var pct = opts.retreatPct || RETREAT_PCT;
      list.push({
        label: '⬅ 往后退（回退 ' + pct + '%）',
        hint: '沿来路往下退一段，不判失败、不再弹提示',
        retreatChoice: true,
        onClick: function () { retreatStep(pct); }
      });
    }
    list.push({
      label: '⛰ 下山离开',
      hint: '直接结束本局回到选山界面，没有二次确认提示，不计通关金币',
      descendChoice: true,
      onClick: function () { descendMountain(); }
    });
    return list;
  }
  // 下山离开：无二次提示，立即结束本局并返回选山界面
  function descendMountain() {
    cancelPendingPrompt();
    if (pendingDifficultyTimer) { clearTimeout(pendingDifficultyTimer); pendingDifficultyTimer = null; }
    pendingReviveResult = null;
    pendingCarnivalResult = null;
    if (state && !state.ended) {
      state.ended = true;
      state.outcome = 'descend';
      state.downed = false;
      state.failReason = '主动下山离开';
      S.addLog(state, '⛰ 选择「下山离开」，不带额外提示直接结束本局。', 'normal');
      N.sync(state, true);
    }
    if (S.clearGame) S.clearGame();
    showHome();
    R.toast('⛰ 已下山离开，返回选山界面');
  }
  // 往后退：普通玩家从提示中选择；GM 也可直接按按钮 / ← 键倒退，均无额外提示
  function retreatStep(pct) {
    if (!state || state.ended) return;
    cancelPendingPrompt();
    if (pendingDifficultyTimer) { clearTimeout(pendingDifficultyTimer); pendingDifficultyTimer = null; }
    closeChoiceOnly();
    var back = pct || (state.gm ? 6 : RETREAT_PCT);
    var before = state.progress;
    state.progress = Math.max(0, Math.round((state.progress - back) * 10) / 10);
    if (!state.gm) state.minutes += 3;
    S.addLog(state, (state.gm ? '👑 GM ' : '⬅ ') + '往后倒退至 ' + Math.round(state.progress) +
      '%（不判失败、无额外提示' + (state.gm ? '，数值锁定' : '，耗时 +3 分钟') + '）。', 'normal');
    if (W && W.playLocomotion) W.playLocomotion('walk');
    syncAll();
    R.toast('⬅ 已往后退：' + Math.round(before) + '% → ' + Math.round(state.progress) + '%');
  }
  function goBackward() {
    if (!state || state.ended || !state.gm || R.isModalOpen() || R.isSpotOpen()) return;
    retreatStep(6);
  }
  // 普通玩家「稳步攀登 / 加快脚步」走完动作并等待 1 秒后的登山提示
  function showStepPrompt(paceId) {
    var isRush = paceId === 'rush';
    var loco = W && W.getLocomotion ? W.getLocomotion() : 'walk';
    var stepsText = loco === 'hop' ? '蹦 3 步' : '走 5 步';
    var continueBtn = {
      label: '✅ 继续向上攀登',
      hint: '保持「' + (isRush ? '加快脚步' : '稳步攀登') + '」节奏，继续向山顶前进（按 1 或空格）',
      onClick: function () {
        closeChoiceOnly();
        if (state && !state.ended && !state.difficultyChosen && (state.walkSteps || 0) >= 5) maybeScheduleDifficulty(180);
      }
    };
    var cfg = {
      tag: '🥾 登山提示 · 走完动作后 1 秒',
      title: (isRush ? '加快脚步' : '稳步攀登') + ' · 接下来？',
      desc: '角色已' + stepsText + '并稍作停顿，当前进度 ' + Math.round(state.progress) +
        '%。可以继续向上，或直接下山离开（下山不再弹任何提示）；有时还会随机出现「往后退 20%」的返程选项。',
      choices: withCommonChoices([continueBtn], { retreat: true })
    };
    openChoiceModal(cfg, null, 'step');
  }

  // ===== 缆车：普通玩家走到下站附近花 1 金币乘坐；GM 任意进度免费直接上 =====
  function takeCableway() {
    if (!state || state.ended || R.isModalOpen() || R.isSpotOpen()) return;
    var cw = (D.CABLEWAYS || [])[0];
    if (!cw) { R.toast('本山暂无缆车'); return; }
    var gm = !!state.gm;
    if (!gm) {
      if (state.cableOpen === false) { R.toast('🎲 今日索道未开放（每局 20% 概率随机开放），本局请徒步登顶'); return; }
      if (state.cableUsed) { R.toast('🚡 本局已乘坐过缆车'); return; }
      if (state.progress < cw.fromP - 6 || state.progress >= cw.toP) {
        R.toast('🚡 需走到「' + cw.name + '」下站附近（约 ' + cw.fromP + '% 处）才能乘缆车');
        return;
      }
      var coins = S.loadCoins ? S.loadCoins() : 0;
      if (coins < 1) {
        R.toast('🪙 金币不足（现有 ' + coins + ' 枚）：每通关一次奖励 1 枚，可用于免死或乘缆车');
        return;
      }
      S.spendCoins(1);
    }
    var res = E.rideCableway(state, cw);
    if (!res.ok) {
      if (!gm) S.addCoins(1); // 乘坐失败退还金币
      R.toast(res.msg);
      return;
    }
    if (W && W.playLocomotion) W.playLocomotion();
    if (A) A.play('landmark');
    syncAll();
    updateCoinUI();
    R.toast(res.msg + (gm ? '' : '（已消耗 1 枚金币，剩余 ' + S.loadCoins() + ' 枚）'));
    if (res.result) handleResult(res.result);
  }

  // ===== GM 专属交通工具：火车 / 汽车 / 飞机 / 火箭直接上山顶 =====
  function gmTravel(kind) {
    if (!state || state.ended) return;
    if (!state.gm) { R.toast('👑 仅 GM 账号可使用直达交通工具'); return; }
    if (R.isModalOpen() || R.isSpotOpen()) return;
    cancelPendingPrompt();
    if (pendingDifficultyTimer) { clearTimeout(pendingDifficultyTimer); pendingDifficultyTimer = null; }
    var res = E.travelToSummit(state, kind);
    if (!res.ok) { R.toast(res.msg); return; }
    if (W && W.playLocomotion) W.playLocomotion();
    if (A) A.play('landmark');
    syncAll();
    R.toast(res.msg);
    if (res.result) handleResult(res.result);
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
      choices: withCommonChoices(ev.choices.map(function (c, idx) {
        return { label: c.label, hint: c.hint, onClick: function () { applyChoice(idx); } };
      }), { retreat: true })
    }, ev.choices, 'choice');
  }

  function showFork(fork) {
    narrate(fork.title + '。' + fork.desc);
    openChoiceModal({
      tag: '🧭 路线分岔',
      title: fork.title,
      desc: fork.desc,
      readText: fork.title + '。' + fork.desc,
      choices: withCommonChoices(fork.choices.map(function (c, idx) {
        return { label: c.label, hint: c.hint, onClick: function () { applyChoice(idx); } };
      }), { retreat: true })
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
      choices: withCommonChoices(dis.choices.map(function (c, idx) {
        return {
          label: c.label,
          hint: c.hint + (c.preferSafeHouse ? ' · 推荐在补给站附近选择' : ''),
          safeChoice: !!c.preferSafeHouse,
          fatalChoice: !!c.fatal,
          onClick: function () { applyChoice(idx); }
        };
      }), { retreat: true })
    }, dis.choices, 'disaster');
  }

  function applyChoice(idx) {
    cancelPendingPrompt();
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
    if (res.kind === 'result') handleResult(res.result);
    else maybeScheduleDifficulty(260);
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
    if (!state || state.ended || R.isModalOpen() || R.isSpotOpen() || pendingPromptTimer) return;
    // 走满 5 步后必须先选定难度：未选定时再按行走键不推进步数，改为尽快弹出难度选择（等走路动作结束）；GM 无需选难度
    if (!state.gm && !state.difficultyChosen && (state.walkSteps || 0) >= 5) {
      maybeScheduleDifficulty(120);
      return;
    }
    // 原地休整有次数上限（按山道长短设定），用尽后不能再休整（GM 不受限）
    if (paceId === 'rest' && !state.gm && S.restsLeft && S.restsLeft(state) <= 0) {
      R.toast('🪨 本山原地休整次数已用完（限 ' + S.restLimitOf(state) + ' 次），继续向上或到补给站歇脚吧');
      return;
    }
    setMobileDetail(false);
    if (scenicMode && scenicMode !== 'view') setScenic(null);
    state.soloRoom = onlineMode && N.getPlayers().length <= 1;
    if (A) A.unlock();
    if (paceId !== 'rest' && A) A.play('step');
    // 每次行走都播放走路动画：稳步「走 5 步 ↔ 蹦 3 步」交替，快走 / 慢行也用行走动作
    var animMs = 0;
    if (paceId !== 'rest' && W && W.playLocomotion) animMs = W.playLocomotion() || 0;
    if (animMs > 0) locomotionEndAt = Date.now() + animMs;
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

    var isMainAdvance = paceId === 'steady' || paceId === 'rush';
    var delayedPrompt = isMainAdvance && !state.gm;
    // GM 前进：无提示（无事件 / 灾害 / 分岔 / 步骤弹窗），只播放走路动画与数值锁定
    if (isMainAdvance && state.gm && res.kind !== 'result') return;
    if (delayedPrompt) {
      // 普通生肖玩家：先播完 5 步（或 3 步蹦跳）动作，再等 1 秒，然后才出现提示
      if (res.kind === 'result') {
        cancelPendingPrompt();
        pendingPromptTimer = setTimeout(function () {
          pendingPromptTimer = null;
          if (!state || document.body.dataset.screen !== 'playing') return;
          if (res.result.outcome !== 'summit' && res.result.failReason) R.toast('⚠ ' + res.result.failReason);
          handleResult(res.result);
        }, Math.max(0, animMs || 0) + PROMPT_EXTRA_WAIT);
        return;
      }
      scheduleAfterWalk(function () {
        if (res.kind === 'disaster') {
          if (N.isOnline()) N.triggerDisaster(res.disaster.id, res.disaster.persist);
          showDisaster(res.disaster);
        } else if (res.kind === 'fork') {
          showFork(res.fork);
        } else if (res.kind === 'event') {
          showEvent(res.event);
        } else {
          showStepPrompt(paceId);
        }
      }, animMs);
      return;
    }
    if (res.kind === 'result') {
      if (res.result.outcome !== 'summit' && res.result.failReason) R.toast('⚠ ' + res.result.failReason);
      handleResult(res.result);
    } else if (res.kind === 'disaster') {
      if (N.isOnline()) N.triggerDisaster(res.disaster.id, res.disaster.persist);
      showDisaster(res.disaster);
    } else if (res.kind === 'fork') {
      showFork(res.fork);
    } else if (res.kind === 'event') {
      showEvent(res.event);
    }
    // 走满 5 步且这一步没有弹出事件：等走路动作播放完，再弹出难度选择
    if (!state.ended && !state.difficultyChosen && (state.walkSteps || 0) >= 5 && res.kind === 'step') {
      maybeScheduleDifficulty(animMs + 180);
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
    if (!res.ok) { R.toast(res.msg); syncAll(); return; }
    state.inSafeHouse = house.name;
    if (N.isOnline()) N.clearDisaster();
    if (!res.result) setScenic('station');
    syncAll();
    if (A) A.play('station');
    narrate('已进入' + house.name + '。' + res.msg);
    R.toast(res.msg);
    if (res.result) handleResult(res.result);
  }

  // 3% 隐藏奇遇：走到山腰美食嘉年华附近按 F 进入，体力 / 水分 / 兴致全满、补给各 +1
  var pendingCarnivalResult = null;
  function enterCarnival() {
    if (!state || state.ended || R.isModalOpen()) return;
    if (!state.carnival) { R.toast('这一局山腰没有美食嘉年华（每局 3% 概率出现）'); return; }
    if (state.carnivalUsed) { R.toast('已经在美食嘉年华吃饱喝足了'); return; }
    if (!S.nearCarnival(state)) {
      R.toast('还没走到美食嘉年华（' + state.carnival.name + ' 在 ' + state.carnival.progress + '% 山腰处）');
      return;
    }
    var res = E.enterCarnival(state);
    if (!res.ok) { R.toast(res.msg); return; }
    if (N.isOnline()) N.clearDisaster();
    setMobileDetail(false);
    syncAll();
    if (A) A.play('summit');
    narrate(res.msg);
    R.toast(res.msg);
    pendingCarnivalResult = res.result || null;
    function closeCarnival() {
      R.closeModal();
      modalMode = null;
      activeChoiceSource = null;
      modalChoices = [];
      var pr = pendingCarnivalResult;
      pendingCarnivalResult = null;
      if (pr) handleResult(pr);
    }
    var btn = {
      label: '吃饱喝足，继续冲顶', hint: '体力 100 · 水分 100 · 兴致 100 · 补给各 +1',
      onClick: closeCarnival
    };
    openChoiceModal({
      tag: '🎪 美食嘉年华 · 3% 隐藏奇遇',
      title: res.carnival.name,
      desc: '山腰忽然热闹起来——彩旗、气球与一排冒着热气的小吃摊。凭登山号码布可以免费入场，糖葫芦、炭火烤串、热汤面、爆米花管够，吃饱喝足再冲顶！',
      extra:
        '<div class="carnival-menu">' +
        '<div><i>🍡</i>冰糖葫芦 · 酸甜开胃</div>' +
        '<div><i>🍢</i>炭火烤串 · 滋滋冒油</div>' +
        '<div><i>🍜</i>山泉热汤面 · 暖胃驱寒</div>' +
        '<div><i>🍿</i>焦糖爆米花 · 甜到心里</div>' +
        '</div>' +
        '<p class="carnival-note">🎁 体力 100 · 水分 100 · 兴致 100 · 四种补给各 +1 · 解除扭伤与灾害（耗时 +8 分钟）</p>',
      readText: res.carnival.name + '！' + res.msg,
      choices: withCommonChoices([btn], { retreat: false })
    }, [btn], 'carnival');
  }

  function dismissModal() {
    if (modalMode === 'difficulty' || modalMode === 'revive') return;
    if (modalMode === 'help') {
      R.closeModal();
      modalMode = null;
      if (!state || state.ended) showHome();
      else maybeScheduleDifficulty(240);
    } else if (modalMode === 'carnival') {
      R.closeModal();
      modalMode = null;
      activeChoiceSource = null;
      modalChoices = [];
      var pr = pendingCarnivalResult;
      pendingCarnivalResult = null;
      if (pr) handleResult(pr);
      else maybeScheduleDifficulty(240);
    }
  }

  function showHelp() {
    modalMode = 'help';
    modalChoices = [];
    var m = D.current();
    var closeC = D.CONFIG.closeMinute || (15 * 60 + 30);
    var closeTxt = (closeC < 600 ? '0' : '') + Math.floor(closeC / 60) + ':' + ((closeC % 60) < 10 ? '0' : '') + (closeC % 60);
    R.renderModal({
      tag: '📖 玩法说明',
      title: '如何带着十二生肖登顶' + (m ? m.name : '中国名山'),
      desc: '先从全国 31 省 300+ 座名山、⛩ 三山五岳专区与北京 15 座名山中选一条路线，再挑一只可爱的卡通生肖（默认展示前 6 只，其余可折叠展开）和出发装备。每次「推进」都会沿三维山道向上，消耗体力、水分与时间，伴随自适应山野配乐与风景变化。',
      extra:
        '<ul class="help-list">' +
        '<li><b>目标</b>：在 ' + closeTxt + ' 清场前抵达 100% 的' + (m ? m.landmarks[m.landmarks.length - 1].name : '山顶') + '（海拔 ' + (m ? m.altTop : 575) + ' m），与同行登山者竞速排名。所有山的路线长度与用时均为加长版（×2）。</li>' +
        '<li><b>新手指导与三档难度</b>：第一次开始游戏会显示新手指导，逐一用箭头说明全部按键；<b>走满 5 步并完成走路动作后</b>才弹出 <b>简单 / 中等 / 地狱</b> 三档难度选择（模拟通过率约 70% / 30% / 5%），也可点顶部难度标签随时切换。离线 12 生肖 NPC 与你<b>同一起跑线</b>，全部从 0% 出发。</li>' +
        '<li><b>自动存档</b>：每一步都会把当前局（进度、难度、离线同伴位置）自动保存到本机；刷新或关闭页面后，首页点「📂 继续上次攀登」即可接着爬；结算后存档自动清除。</li>' +
        '<li><b>正确操作才安全</b>：灾害持续、险陡坡或扭伤时<b>严禁「加快脚步」</b>，否则直接失足失败；灾害弹窗里标有 ⚠ 的错误处置（山脊抗雷、顶风硬闯、冲碎石坡、冒雨赶路）也会立刻判负。</li>' +
        '<li><b>登顶领奖台</b>：成功登顶后角色站上 3D 一二三名领奖台，按用时与总分评出第 1/2/3 名；本机保存最佳分数、最快用时与历史成绩。</li>' +
        '<li><b>著名景点</b>：路线剖面上的每个圆点都是真实景点，按 <b>M</b> 打开景点手册查看介绍并点「🔊 朗读介绍」听讲解。</li>' +
        '<li><b>卡通生肖</b>：12 只 Q 版萌宠各有小幅辅助天赋（已整体削弱），会随你在 3D 山道上攀登，并做出眨眼、惊讶与登顶欢呼表情。离线同行时<b>每局必有一位生肖在半山倒地</b>歇几回合再爬起，<b>终点前还会随机有两位生肖倒地</b>一直躺在路旁；路边也能看到其他累倒的生肖。</li>' +
        '<li><b>原地休整次数</b>：每座山「原地休整」有次数上限（按山道长短设定，小山 1–2 次、大山最多 8 次），次数用尽后按钮禁用；越往后关卡坡度消耗越重，需靠补给站与合理节奏登顶。</li>' +
        '<li><b>五类灾害</b>：雷电、暴风雪、山体震动、暴雨与<b>暴风</b>会突然袭来并持续数步，消耗加剧，可就近躲进补给站解除；灾害弹窗里标 ⚠ 的错误处置会直接判负。</li>' +
        '<li><b>补给站与关门</b>：路过 🏠 标记的驿站时按 <b>F</b> 进站补给休整、解除灾害并领取物资，但<b>每处补给站首次上门有 50% 概率不开门</b>（铁门上锁、白跑一趟耗时 +3 分钟），只能继续向前到下一处；与队友同站可获结伴减耗。</li>' +
        '<li><b>美食嘉年华</b>：每局有 <b>3% 概率</b> 在山腰出现 🎪 美食嘉年华（路线与提示条会有标记），走到附近按 <b>F</b> 进入即可让体力、水分、兴致全满，解除扭伤与灾害，四种补给各 +1。</li>' +
        '<li><b>缆车与洗手间</b>：<b>每座名山都设有缆车 / 索道</b>（3D 吊椅 / 吊箱循环运行），但<b>每局只有 20% 概率随机开放</b>：开局未开放时本局暂停运营，不能乘坐（GM 不受限）。索道开放时走到缆车下站附近（约 12%–25% 处），路线面板会出现缆车条，按 <b>C</b> 或点按钮花 <b>1 枚金币</b>即可凌空直达上站；GM 账号任意进度都能免费直接上缆车。每座名山的入口与半山补给点旁都设有生态洗手间，路线详情里可查看。</li>' +
        '<li><b>金币与免死</b>：<b>每通关（登顶）一次奖励 1 枚金币</b>（本机永久保存）。金币有两种用途：① 本局即将失败时弹出询问，可花 1 枚<b>免死一次</b>（体力 / 水分 / 兴致恢复到 70 并解除灾害与扭伤，每局限 1 次）；② 在缆车下站花 1 枚<b>乘缆车</b>直达上站（每局限 1 次）。</li>' +
        '<li><b>GM 账号</b>：生肖选择区末尾有「👑 GM 账号」卡片，点击后<b>单独输入密码 888</b> 登录。GM 账号所有参数全满（体力 / 水分 / 兴致 100、补给 99）、无视所有灾害、体力 / 水分 / 时间全部锁定，可以一直前进与加快脚步且<b>前进无提示</b>，可按 <b>←</b> 或点「⬅ 往后倒退」自由后退（无提示），并可免费直接上缆车（离线体验，不参与联机房间）。<b>本轮新增 GM 专属交通工具</b>：操作区「👑 GM 直达山顶」里的 🚄 火车 / 🚗 汽车 / ✈️ 飞机 / 🚀 火箭，点一下直接登顶结算。</li>' +
        '<li><b>✨ 本轮新玩法</b>：① 游戏更名为<b>「中国名山登顶记」</b>，新增<b>阳台山</b>，全国 <b>31 省</b>各收录 10 座名山（共 300+ 座），并把<b>三山五岳</b>单独做成专区；② 所有山的<b>长度与用时 ×2</b>；③ 每次推进<b>弹窗概率 50%</b>；④ 索道<b>每局 20% 概率随机开放</b>；⑤ 内置<b>三套配乐</b>，新增「🌿 清新微风」。</li>' +
        '<li><b>体验风景</b>：按 <b>G</b> 或点 🌄 观景；F 进站补给 · C 乘缆车 · M 景点 · P 声音设置 · V 视角 · H 帮助。</li>' +
        '<li><b>走 5 步后等 1 秒出提示 · 随机往后退 20% · 下山离开</b>：12 生肖玩家点击「稳步攀登」或「加快脚步」时，人物先播完走路动作（走 5 步 ↔ 蹦 3 步交替），<b>再等待 1 秒</b>才弹出提示。每次提示都会多一个「<b>⛰ 下山离开</b>」选项（直接返回选山界面，<b>下山没有二次提示</b>，不计通关金币）；提示中还<b>随机出现</b>「<b>⬅ 往后退（回退 20%）</b>」，不判失败、不再弹提示。</li>' +
        '<li><b>配音与配乐</b>：<b>默认不自动朗读介绍</b>；点 🔊 按钮可手动朗读景点／事件／结语，或在上角 🎧 面板切换「自动旁白」。内置三套配乐可三选一：<b>山野五声（默认）</b>、<b>松林奇趣</b>与<b>清新微风</b>，以及风、雨、溪流、鸟鸣、炉火、暴风环境音，可开关与调音量。</li>' +
        '<li><b>观景与歇脚</b>：按 <b>G</b> 或点 🌄 进入实景观景；「原地休整」「进站补给」会自动切到石阶歇脚／木屋炉火的近景镜头，天光随时间推移变化。</li>' +
        '<li><b>联机与离线同行</b>：启动 <code>node server.js</code> 后同一房间最多 100 人在线同屏（3D 同屏渲染离你最近的 24 位）；挑战失败的玩家会<b>倒在路旁</b>被同房间的人看到并弹出提示。离线或直接打开页面则由 12 生肖同行（11 位 AI 伙伴）。</li>' +
        '<li><b>操作</b>：空格稳步前进 · ↑ 加快脚步 · ↓ 慢行 · R 休整 · F 进站 / 进入嘉年华 · C 乘缆车 · ←（GM 往后倒退）· 1–4 补给 / 弹窗选项 · M 景点 · G 观景 · P 声音设置 · V 视角 · H 帮助 · 顶部难度标签可切换简单 / 中等 / 地狱。</li>' +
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
        notifiedDown = {};
        closeLobby();
        updateNetLabels();
        refreshTeam();
        R.toast('🌐 已加入房间 ' + res.room + '，当前 ' + res.players.length + ' / ' + (res.maxPlayers || 100) + ' 人');
      });
  }

  function goOffline() {
    N.leave();
    notifiedDown = {};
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
        ? '🌐 已连接房间 ' + N.getRoom() + ' · 最多 100 人实时同行'
        : (serverAvailable
          ? '🟢 联机服务可用（点击按钮加入房间，最多 100 人）；当前为 12 生肖离线同行'
          : '👥 离线 12 生肖同行（运行 node server.js 可开启 100 人在线联机）');
    }
    if ($('netPill')) $('netPill').textContent = onlineMode ? '🌐 房间 ' + N.getRoom() : '👥 12 生肖同行';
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
    var trackBtns = document.querySelectorAll('#musicTrackBtns .sp-mode');
    for (var t = 0; t < trackBtns.length; t++) {
      trackBtns[t].classList.toggle('selected', !!(MU && trackBtns[t].dataset.track === MU.getTrack()));
    }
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
    var trackBtns = document.querySelectorAll('#musicTrackBtns .sp-mode');
    for (var t = 0; t < trackBtns.length; t++) {
      trackBtns[t].addEventListener('click', function () {
        if (!MU) return;
        MU.unlock();
        MU.setTrack(this.dataset.track);
        paintSoundPanel();
        var tn = MU.getTrack();
        var tdesc = tn === 'fresh' ? '（空灵玻璃铃音 + 竹笛 + 轻拨弦的清晨山野）' : (tn === 'aotai' ? '（松林晨曲 + 奇趣游行）' : '（原五声音阶山野配乐）');
        R.toast('🎵 已切换配乐：' + MU.trackName() + tdesc);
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
      else R.toast('🎵 正在试听「' + MU.trackName() + '」');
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
      if (N.isOnline() && state) {
        var plist = N.getPlayers() || [];
        for (var pi = 0; pi < plist.length; pi++) {
          var rp = plist[pi];
          if (!rp || rp.id === N.getId() || !isDownedPlayer(rp) || notifiedDown[rp.id]) continue;
          notifiedDown[rp.id] = true;
          if ((rp.progress || 0) > 0.5) {
            R.toast('😵 ' + rp.name + ' 挑战失败，倒在了 ' + Math.round(rp.progress || 0) + '% 山道旁');
          }
        }
      }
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
        if (state.gm) { syncAll(); return; } // GM 无视所有灾害，也不弹灾害提示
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
    R.buildMountains(selectedMountain, selectMountain, mountainsNav());
    paintZodiacs();
    paintKits();
    R.buildProfile();
    var m = D.current();
    $('homeSub').textContent = m.summary + ' ' + m.introVoice;
    // 首页统计按实际数据动态计算
    if (M && M.LIST) {
      var nSpots = 0, nStations = 0;
      for (var si = 0; si < M.LIST.length; si++) {
        nSpots += (M.LIST[si].landmarks || []).length;
        nStations += (M.LIST[si].stations || []).length;
      }
      if ($('statMountains')) $('statMountains').textContent = M.LIST.length;
      if ($('statSpots')) $('statSpots').textContent = nSpots;
      if ($('statStations')) $('statStations').textContent = nStations;
    }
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
    if ($('resumeBtn')) $('resumeBtn').addEventListener('click', resumeGame);
    if ($('cableBtn')) $('cableBtn').addEventListener('click', takeCableway);
    if ($('gmTravelBar')) {
      var travelBtns = document.querySelectorAll('#gmTravelBar .gm-travel-btn');
      for (var ti = 0; ti < travelBtns.length; ti++) {
        travelBtns[ti].addEventListener('click', function () { gmTravel(this.dataset.travel); });
      }
    }
    if ($('backBtn')) $('backBtn').addEventListener('click', goBackward);
    if ($('gmLoginBtn')) $('gmLoginBtn').addEventListener('click', submitGmLogin);
    if ($('gmCancelBtn')) $('gmCancelBtn').addEventListener('click', closeGmLogin);
    $('backHomeBtn').addEventListener('click', showHome);
    if ($('tutNextBtn')) $('tutNextBtn').addEventListener('click', function () { tutorialGo(1); });
    if ($('tutPrevBtn')) $('tutPrevBtn').addEventListener('click', function () { tutorialGo(-1); });
    if ($('tutSkipBtn')) $('tutSkipBtn').addEventListener('click', closeTutorial);
    if ($('diffPill')) $('diffPill').addEventListener('click', function () {
      if (!state || state.ended || R.isModalOpen() || state.gm) return;
      if (!state.difficultyChosen && (state.walkSteps || 0) < 5) {
        R.toast('先走满 5 步（当前 ' + (state.walkSteps || 0) + '/5），走完后会弹出难度选择');
        return;
      }
      showDifficultyModal(!!state.difficultyChosen);
    });
    global.addEventListener('resize', function () { if (tutorialActive) renderTutorialStep(); });
    global.addEventListener('beforeunload', function () { if (state && !state.ended && document.body.dataset.screen === 'playing') { cancelSaveTimer(); doSaveNow(); } });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && state && !state.ended && document.body.dataset.screen === 'playing') { cancelSaveTimer(); doSaveNow(); }
    });
    $('resultNextBtn').addEventListener('click', function () {
      var list = M.LIST, idx = 0;
      for (var i = 0; i < list.length; i++) if (list[i].id === selectedMountain) { idx = (i + 1) % list.length; break; }
      showHome();
      selectMountain(list[idx].id);
    });
    $('helpBtn').addEventListener('click', showHelp);
    $('safeHouseBtn').addEventListener('click', enterSafeHouse);
    if ($('carnivalBtn')) $('carnivalBtn').addEventListener('click', enterCarnival);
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
      // 输入框内不触发全局快捷键；GM 密码框回车提交
      var tag = ev.target && ev.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        if (key === 'Enter' && ev.target.id === 'gmPassInput') { ev.preventDefault(); submitGmLogin(); }
        return;
      }

      // 新手指导开启时：仅响应下一步 / 上一步 / 跳过，避免误触其他按键
      if (tutorialActive) {
        ev.preventDefault();
        if (key === 'Escape') closeTutorial();
        else if (key === 'Enter' || key === ' ' || key === 'ArrowRight') tutorialGo(1);
        else if (key === 'ArrowLeft') tutorialGo(-1);
        return;
      }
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
        if (key === 'Escape') { ev.preventDefault(); if (modalMode !== 'difficulty' && modalMode !== 'revive') dismissModal(); return; }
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
      else if (key === 'f' || key === 'F') {
        ev.preventDefault();
        // F 键优先进入身边的美食嘉年华，其次才是进补给站
        if (S.nearCarnival && S.nearCarnival(state)) enterCarnival();
        else enterSafeHouse();
      }
      else if (key === 'v' || key === 'V') { ev.preventDefault(); $('viewBtn').click(); }
      else if (key === 'g' || key === 'G') { ev.preventDefault(); $('sceneryBtn').click(); }
      else if (key === 'c' || key === 'C') { ev.preventDefault(); takeCableway(); }
      else if ((key === 'ArrowLeft' || key === 'b' || key === 'B') && state.gm) { ev.preventDefault(); goBackward(); }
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
    resumeGame: resumeGame,
    doAdvance: doAdvance,
    useSupply: useSupply,
    enterSafeHouse: enterSafeHouse,
    enterCarnival: enterCarnival,
    showHome: showHome,
    selectMountain: selectMountain,
    toggleAudio: toggleAudio,
    showTutorial: showTutorial,
    closeTutorial: closeTutorial,
    showDifficultyModal: showDifficultyModal,
    chooseDifficulty: chooseDifficulty,
    takeCableway: takeCableway,
    gmTravel: gmTravel,
    goBackward: goBackward,
    retreatStep: retreatStep,
    descendMountain: descendMountain,
    useCoinRevive: useCoinRevive,
    submitGmLogin: submitGmLogin,
    openGmLogin: openGmLogin,
    isTutorialActive: function () { return tutorialActive; },
    getState: function () { return state; }
  };

  bind();
  showHome();
})(window);
