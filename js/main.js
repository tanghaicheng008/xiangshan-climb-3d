/* 中国名山登顶记 — 控制器：全国名山切换（北京 / 三山五岳 / 31 省）、景点手册、同款配音、生肖、灾害、补给站与 500 人联机 */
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
  var SP = global.XS_SPORTS;
  var TR = global.XS_TRACKS;
  var scenicMode = null;

  var state = null;
  var selectedKit = 'balanced';
  var selectedZodiac = 'rat';   // 上来只有一个生肖：从机灵鼠开始，每登顶一座山解锁一只
  var selectedMountain = 'xiangshan';
  var mountainGroup = 'beijing';   // 选山分组：beijing | sanyue | province | hidden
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
  var climbFullTimer = null; // 儿童版全屏爬山动作计时器
  var pendingPromptTimer = null; // 走完 5 步动画并等待 1 秒后才弹提示
  var cableRideActive = false; // 缆车乘坐动画播放中
  var gmTravelActive = false; // GM 交通工具行进动画中
  var gmTravelTimer = null;
  var finishTimer = null; // 登顶 360° 环绕后再进入结算
  var MUSIC_TRACKS = ['penta', 'aotai', 'fresh']; // 儿童版仅保留前 3 首：山野无声 / 松林奇趣 / 清新微风
  var TIGER_CHANCE = 0.05;         // 山林遇虎概率 5%：遇见老虎无条件下山
  var STRETCHER_MS = 2600;         // 两位救援队员用担架抬下山动画时长（随后进入结算）
  var UI_KEY = 'xs_ui_v1';         // 界面皮肤存档：classic 原版 | apple 质感版 | tech 科技大数据
  var stretcherTimer = null;
  var stretcherActive = false;
  var nightWatchTimer = null;
  // 第二十五轮：登顶第一名下山奖励 / 山脚赛车场 / 拳击馆
  var descentChoice = { kind: 'plane', cameraMode: 'chase', driveMode: 'cruise', finalize: null, active: false };
  var raceProvince = '北京';
  var PROMPT_EXTRA_WAIT = 1000; // 动画结束后的等待时间（毫秒）
  var RETREAT_PCT = 20; // 提示中「往后退」的回退幅度（普通玩家）
  var RETREAT_CHANCE = 0.10; // 每次爬山提示随机出现「往后退 20%」的概率（10%，不再是可选项）
  var ROOM_COST = 2; // 更改房间号名称消耗的金币
  var HIKER_COST = 5; // 更换徒步大佬账号消耗的金币
  var rescueActive = false; // 飞机救援动画播放中
  var rescueTimer = null;
  var TUTORIAL_KEY = 'xs_tutorial_v1';

  // 首次开局的新手指导：按顺序指向所有按键 / 控件（走满 5 步后才轮到难度选择）
  var TUTORIAL_STEPS = [
    { sel: '.pace-btn[data-pace="steady"]', title: '稳步攀登 · 空格 / 回车', text: '按「空格」（或点这里）向上攀登，人物会一步一步（走 5 步 / 蹦 3 步）向前走，稳步攀登不再弹出中途提示；想中途放弃就点下面单独的「⛰ 下山离开」按钮。' },
    { sel: '.pace-btn[data-pace="rush"]', title: '加快脚步 · ↑', text: '按「↑」快走：进度更多，但体力与水分消耗大增，还有扭伤风险。灾害中、陡坡（4 星以上）或扭伤时千万别用，会直接失足失败！' },
    { sel: '.pace-btn[data-pace="slow"]', title: '慢行赏景 · ↓', text: '按「↓」慢行：省力省水、兴致略升，适合陡坡、体力吃紧或灾害持续时稳着走。' },
    { sel: '.pace-btn[data-pace="rest"]', title: '原地休整 · R', text: '按「R」在石阶旁歇脚：恢复体力并少量补水，但每座山有次数上限（按钮左上角显示剩余次数），用完禁用。' },
    { sel: '#descendBtn', title: '下山离开 · 独立按钮', text: '普通生肖玩家想中途退出时，点这个单独的「⛰ 下山离开」按钮立即结束本局、返回选山界面——没有二次提示，也不计通关金币。' },
    { sel: '#supplyGrid', title: '随身补给 · 1 / 2 / 3 / 4', text: '按「1」饮用水（水分 +30）、「2」能量棒（体力 +26）、「3」热姜茶（体力 +12 · 兴致 +14）、「4」创可贴（解除扭伤），也可以直接点击按钮。' },
    { sel: '#progressPct', title: '补给站 / 嘉年华 · F', text: '走到路线上 🏠 补给站附近按「F」进站休整、解除灾害并领补给（每站 50% 概率不开门）；撞见 3% 概率的 🎪 美食嘉年华时按「F」进入，体力 / 水分 / 兴致全满。' },
    { sel: '#cableBar', altSel: '#progressPct', title: '乘坐缆车 · C', text: '每座山都有缆车：走到缆车下站附近（约 12%–25% 处），路线面板会出现缆车条，按「C」或点按钮花 1 枚金币（通关一次奖励 1 枚）即可乘坐吊箱凌空直达上站，乘坐时有专属动画特效；GM 账号任意进度都能免费直接上缆车。' },
    { sel: '#spotBtn', title: '景点手册 · M', text: '按「M」打开景点手册：查看本山全部真实景点 / 高山营地介绍，还能点「🔊 朗读介绍」听讲解。' },
    { sel: '#sceneryBtn', title: '观景 / 歇脚 · G', text: '按「G」进入观景与歇脚实景镜头，看看云海山色；再按一次返回登山。' },
    { sel: '#viewBtn', title: '切换视角 · V', text: '按「V」在跟随视角与第一人称视角之间切换，方便看清前方山道。' },
    { sel: '#audioBtn', title: '声音设置 · P', text: '按「P」打开声音面板：切换手动点读 / 自动旁白 / 关闭；内置 13 首配乐（山野五声、松林奇趣、清新微风，以及钢琴曲卡农 / 菊次郎的夏天 / 月光奏鸣曲 / 夜曲 / 搁浅 / 蒲公英的约定 / 晴天 / 七里香 / 爱在西元前 与 夜间巡航）每局开始随机播放一首，也可手动切换，并可调整音量与环境音。' },
    { sel: '#helpBtn', title: '玩法说明 · H', text: '按「H」随时打开玩法说明；也可以点击右上角的「?」按钮。' },
    { sel: null, title: '环顾四周 · 难度 / 海报 / 解锁', text: '按住画面拖动环顾四周，滚轮或双指缩放。开局先在弹窗里选出发方案（轻装速登 / 稳妥登山 / 重装周全）；走满 5 步并完成走路动作后会弹出难度选择（简单档且跨局最多选 3 次 / 中等 / 困难；5000 m 以上雪山只有中等 / 困难，6000 m 以上只有困难）。上来只有机灵鼠 1 只生肖，每登顶一座山解锁一只新生肖并奖励 1 枚金币（金币即排行榜积分）；31 省名山由北向南、由东向西依次解锁（1 座 10 省、2 座 20 省、3 座 30 省、5 座解锁最后的西藏），隐藏山写着「待定」、每座 20 金币开启。山上会有野猪 / 兔子 / 羚羊 / 鹿 / 老虎 / 熊猫 / 猴子与飞鸟，有的山有瀑布、吊桥和山洞；每走一步有 5% 概率遇见老虎，遇见即无条件下山，两位救援队员会用担架把你抬下山后再进入结算（主动「下山离开」同样有担架动画）。进入游戏环境默认白天、明亮有太阳、云朵与彩虹，只有游戏时钟 16:00 以后才自动进入夜间模式（环境变黑变暗），主页右上角「☀ 白天模式 / 🌙 夜间模式」可点击手动切换但默认不开启；暴雨伴随打雷闪电、暴雪会下雪；新手第一次玩首局超简单（无灾害 / 不遇老虎 / 补给与休整更多）。右上角可随时切换「原版 / 质感版 / 科技大数据」三套界面；登顶与下山失败的结算卡片再缩小 50%。登顶第一名可坐飞机或开越野车下山（定速巡航 / 手动，普通 / 第一人称车内 / 远处视角）；登顶 2 座山解锁赛车场（31 省著名赛道，北京按金港实际地图制作，2 金币与最多 11 位生肖选手同场（共 12 人）跑一圈可碰撞，起跑红绿灯、赛道树木、起终点观众看台，左下角左右方向、右下角油门/后退/刹车），赛车前三名、5 金币永久解锁或 3 金币体验一场均可进入拳击馆（馆内 20 秒 1V1 擂台）；GM 账号金币锁定 999 不减少且所有赛道直接第一。' }
  ];

  function $(id) { return document.getElementById(id); }

  // ===== 新手指导 =====
  // 儿童版首次登山指引：只保留小朋友最需要认识的几个大按钮
  var KIDS_TUTORIAL_STEPS = [
    { sel: '.pace-btn[data-pace="steady"]', title: '稳步攀登 · 点这里', text: '点一下「稳步攀登」（或按空格），小登山家就会一步一步往上爬！' },
    { sel: '.pace-btn[data-pace="rush"]', title: '加快脚步 · 走快一点', text: '想走快一点就点「加快脚步」，不过体力会用得快一些哦。' },
    { sel: '.pace-btn[data-pace="slow"]', title: '慢行赏景 · 慢慢走', text: '累了就点「慢行赏景」，省力气又能看看风景。' },
    { sel: '#supplyGrid', title: '补充能量和水分', text: '口渴了、没力气了，就点下面的饮用水和能量棒，马上恢复活力！' },
    { sel: '#kidsDescendBtn', title: '下山离开 · 右上角', text: '想回家的时候就点右上角这个「下山离开」按钮，救援队员会抬你下山。' },
    { sel: null, title: '准备好了吗？', text: '按「下一步」或「开始登山」，我们出发去爬大山啦！' }
  ];
  function tutorialSteps() { return isKids() ? KIDS_TUTORIAL_STEPS : TUTORIAL_STEPS; }
  function tutorialSeen() {
    try { return global.localStorage.getItem(TUTORIAL_KEY) === '1'; } catch (e) { return false; }
  }
  function markTutorialSeen() {
    try { global.localStorage.setItem(TUTORIAL_KEY, '1'); } catch (e) {}
  }
  function tutTarget() {
    var step = tutorialSteps()[tutorialStep];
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
    var step = tutorialSteps()[tutorialStep];
    if (!step) return;
    var card = $('tutCard'), spot = $('tutSpot'), svg = $('tutArrow');
    var target = tutTarget();
    var vw = global.innerWidth || 1280, vh = global.innerHeight || 760;
    var cw = Math.min(340, vw - 24);
    card.style.width = cw + 'px';
    if (target) {
      try { target.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {}
      // 儿童版部分卡片带 zoom（如底部操作栏 zoom: .5），getBoundingClientRect 会返回放大后的坐标，需按 zoom 折算成屏幕坐标
      var r = (function (node) {
        var raw = node.getBoundingClientRect();
        var z = 1, n = node;
        while (n && n !== document.documentElement) {
          var cz = parseFloat(global.getComputedStyle(n).zoom);
          if (cz && !isNaN(cz) && cz !== 1) z *= cz;
          n = n.parentElement;
        }
        if (z === 1) return raw;
        return { left: raw.left * z, top: raw.top * z, right: raw.right * z, bottom: raw.bottom * z, width: raw.width * z, height: raw.height * z };
      })(target);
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
    var step = tutorialSteps()[tutorialStep];
    if (!step) return;
    $('tutStep').textContent = (tutorialStep + 1) + ' / ' + tutorialSteps().length;
    $('tutTitle').textContent = step.title;
    $('tutText').textContent = step.text;
    $('tutPrevBtn').disabled = tutorialStep === 0;
    $('tutNextBtn').textContent = tutorialStep === tutorialSteps().length - 1 ? '开始登山 →' : '下一步 →';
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
    if (next >= tutorialSteps().length) { closeTutorial(); return; }
    tutorialStep = next;
    renderTutorialStep();
  }
  function closeTutorial() {
    $('tutorialLayer').hidden = true;
    if (!tutorialActive) return;
    tutorialActive = false;
    markTutorialSeen();
    if (state && !state.ended) {
      if (isKids()) {
        R.toast('👆 点「稳步攀登」，一步一步往上爬吧！');
      } else {
        R.toast('🎓 先按空格或点「稳步攀登」走满 5 步，走完会弹出难度选择');
        maybeScheduleDifficulty(250);
      }
    }
  }

  // ===== 三档难度（儿童版：前 2 座山只能简单 90%；登顶 2 座山后可选中等 50% / 地狱 10%） =====
  function allowedDifficultyList() {
    var m = D.current ? D.current() : null;
    var allowed = (D.allowedDifficulties && m) ? D.allowedDifficulties(m) : null;
    if (!allowed) return D.DIFFICULTIES.slice();
    var ids = allowed.map(function (d) { return d.id; });
    return D.DIFFICULTIES.filter(function (d) { return ids.indexOf(d.id) >= 0; });
  }
  function showDifficultyModal(isSwitch) {
    if (!state || state.ended || state.gm) return;
    var cur = state.difficulty || 'normal';
    var list = allowedDifficultyList();
    var m = D.current ? D.current() : null;
    var altNote = '';
    if (!isKids() && list.length < D.DIFFICULTIES.length && m) {
      altNote = list.length === 1
        ? '⛰ 海拔 ' + m.altTop + ' m 的极高山只开放「' + list[0].icon + ' ' + list[0].name + '」难度。'
        : '⛰ 海拔 ' + m.altTop + ' m 的高山只开放「' + list.map(function (d) { return d.icon + ' ' + d.name; }).join(' / ') + '」难度。';
    }
    var easyLeft = S.simpleLeft ? S.simpleLeft() : 3;
    var choices = list.map(function (d) {
      var isEasy = d.id === 'easy';
      var noLeft = !isKids() && isEasy && easyLeft <= 0;
      var label = isKids()
        ? d.icon + ' ' + d.name + (isSwitch && d.id === cur ? '（当前）' : '')
        : d.icon + ' ' + d.name + (isEasy ? '（更轻松 · 跨局剩余 ' + easyLeft + '/3 次）' : '') + (isSwitch && d.id === cur ? '（当前）' : '') + (noLeft ? ' · 已用完' : '');
      return {
        label: label,
        hint: noLeft ? '简单模式跨局最多可选 3 次，本机已用完 3 次，请选择中等 / 困难' : d.desc,
        diffClass: d.id,
        disabled: noLeft,
        onClick: function () { chooseDifficulty(d.id); }
      };
    });
    modalMode = 'difficulty';
    activeChoiceSource = null;
    modalChoices = withCommonChoices(choices, { retreat: false });
    R.renderModal({
      tag: '⛰ 选择难度',
      title: isSwitch ? '切换本局难度' : '选择本局登山难度',
      desc: isKids()
        ? '挑一个你喜欢的难度吧：' + list.map(function (d) { return d.icon + ' ' + d.name; }).join('、') + '。'
        : (isSwitch
          ? '切换后从下一步起按新难度计算体力、水分与时间消耗。'
          : '已经走满 5 步，山道就在脚下。挑一个适合自己的难度开始正式挑战——' +
            list.map(function (d) { return d.icon + ' ' + d.name; }).join('、') + '。之后也可点击顶部难度标签随时切换。') +
          (altNote ? ' ' + altNote : ''),
      extra: isKids()
        ? '<p class="diff-note">🟢 简单最轻松，🟡 中等刚刚好，🔴 地狱是大挑战，选一个你喜欢的吧。</p>'
        : '<p class="diff-note">⛰ 海拔 5000 m 以上只有中等 / 困难；6000 m 以上只有困难。🟢 简单模式更轻松，跨局最多可选 3 次（本机剩余 ' + easyLeft + '/3 次）' +
          '；难度只影响体力、水分与时间消耗，不改变灾害规则与补给站开门概率。</p>',
      choices: modalChoices
    });
  }
  function chooseDifficulty(id) {
    if (!state || state.ended || state.gm) return;
    var allowed = allowedDifficultyList();
    var okAllowed = allowed.some(function (d) { return d.id === id; });
    if (!okAllowed) {
      R.toast(isKids() ? '🌱 先登顶 2 座山，就能选择中等和地狱难度啦' : ('⛰ 本山海拔限制：只能选择 ' + allowed.map(function (d) { return d.name; }).join(' / ')));
      return;
    }
    if (!isKids() && id === 'easy' && S.simpleLeft && S.simpleLeft() <= 0) {
      R.toast('⛰ 简单模式跨局最多可选 3 次，本机已用完，请选择中等 / 困难');
      showDifficultyModal(!!state.difficultyChosen);
      return;
    }
    var def = D.difficultyById ? D.difficultyById(id) : null;
    state.difficulty = def ? def.id : allowed[0].id;
    state.difficultyChosen = true;
    // 简单模式每次开局只计 1 次（同一局内来回切换不重复计数），跨局最多 3 次（儿童版不限次数）
    var easyMsg = '';
    if (!isKids() && state.difficulty === 'easy' && !state.easyUsed) {
      state.easyUsed = true;
      if (S.addSimpleUse) S.addSimpleUse();
      easyMsg = '（简单模式剩余 ' + (S.simpleLeft ? S.simpleLeft() : 0) + '/3 次）';
    }
    if (pendingDifficultyTimer) { clearTimeout(pendingDifficultyTimer); pendingDifficultyTimer = null; }
    R.closeModal();
    modalMode = null;
    activeChoiceSource = null;
    modalChoices = [];
    S.addLog(state, '本局难度设为「' + (def ? def.name : state.difficulty) + '」' + easyMsg + '。', 'event');
    syncAll();
    R.toast('⛰ 本局难度：' + (def ? def.icon + ' ' + def.name : state.difficulty) + easyMsg);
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
    var gm = S.isGmActive && S.isGmActive();
    var line = $('coinLine');
    if (line) line.textContent = gm
      ? '👑 GM 账号 · 🪙 金币 × 999（锁定不减少）· 所有赛道直接第一名、速度比其他车快两倍'
      : '🪙 金币 × ' + n + ' · 金币即排行榜积分（每通关一次 +1）；可开启隐藏山（20 枚）、免死、乘缆车 / 飞机救援（1 枚）、改房间号或赛车场一圈体验（2 枚）、拳击馆 5 枚永久解锁 / 3 枚体验一场、更换徒步大佬（5 枚）';
  }

  // ===== 界面皮肤：原版（classic）/ 质感版（apple）/ 科技大数据（tech），右上角一键切换并记住选择 =====
  var UI_SKIN_NAMES = { classic: '原版', apple: '质感版', tech: '科技大数据风格' };
  function loadUiSkin() {
    try {
      var v = global.localStorage.getItem(UI_KEY);
      return (v === 'apple' || v === 'tech') ? v : 'classic';
    } catch (e) { return 'classic'; }
  }
  function setUiSkin(skin, silent) {
    var next = (skin === 'apple' || skin === 'tech') ? skin : 'classic';
    document.body.dataset.ui = next;
    try { global.localStorage.setItem(UI_KEY, next); } catch (e) { /* 忽略 */ }
    var btns = document.querySelectorAll('#uiSwitch .ui-switch-btn');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].dataset.ui === next;
      btns[i].classList.toggle('selected', on);
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    if (!silent) R.toast('🖥 已切换界面：' + (UI_SKIN_NAMES[next] || '原版'));
    return next;
  }
  function getUiSkin() { return document.body.dataset.ui || 'classic'; }

  // ===== 夜间模式：默认白天，主页按钮可点击切换，游戏时钟 16:00 后自动夜间 =====
  function syncNightUI() {
    var night = false;
    try { night = !!(W && W.isNightMode && W.isNightMode()); } catch (e) { night = false; }
    document.body.classList.toggle('night-mode', night);
    var pill = $('nightPill');
    if (pill) {
      pill.hidden = false;
      pill.classList.toggle('on', night);
      pill.textContent = night ? '🌙 夜间模式' : '☀ 白天模式';
      pill.setAttribute('aria-pressed', night ? 'true' : 'false');
    }
    return night;
  }
  function toggleNightUI() {
    var cur = false;
    try { cur = !!(W && W.isNightMode && W.isNightMode()); } catch (e) { cur = false; }
    var next = !cur;
    if (W && W.setNightMode) W.setNightMode(next);
    syncNightUI();
    R.toast(next ? '🌙 已手动开启夜间模式（再点可切回白天）' : '☀ 已切回白天模式');
    return next;
  }

  // ===== 下山动画：两位救援队员用担架抬下山，动画结束后再进入结算画面 =====
  function hideStretcher() {
    if (stretcherTimer) { clearTimeout(stretcherTimer); stretcherTimer = null; }
    stretcherActive = false;
    var ov = $('stretcherOverlay');
    if (ov) { ov.hidden = true; ov.classList.remove('show'); }
  }
  function playStretcher(text, done) {
    var ov = $('stretcherOverlay');
    if (!ov) { if (done) done(); return; }
    if ($('stretcherText')) $('stretcherText').textContent = text || '🛏 两名救援队员用担架抬你下山…';
    if (W && W.playLocomotion) { try { W.playLocomotion('walk'); } catch (e) {} }
    if (W && W.setMood) { try { W.setMood('scared'); } catch (e) {} }
    if (A && A.play) { try { A.play('step'); } catch (e) {} }
    if (stretcherTimer) { clearTimeout(stretcherTimer); stretcherTimer = null; }
    ov.hidden = false;
    ov.classList.remove('show');
    void ov.offsetWidth; // 重启动画
    ov.classList.add('show');
    stretcherActive = true;
    stretcherTimer = setTimeout(function () {
      stretcherTimer = null;
      stretcherActive = false;
      ov.classList.remove('show');
      ov.hidden = true;
      if (done) done();
    }, STRETCHER_MS);
  }

  // ===== 第二十五轮：白天场景 / 冠军下山奖励 / 山脚赛车场 / 拳击馆 =====
  function hideDescentOverlay() {
    var ov = $('descentOverlay');
    if (ov) { ov.hidden = true; ov.classList.remove('show'); }
    document.body.dataset.descent = '';
    descentChoice.finalize = null;
    descentChoice.active = false;
    if (W && W.cancelChampionDescent) W.cancelChampionDescent();
  }
  function syncDescentControls() {
    var isJeep = descentChoice.kind === 'jeep';
    var drvRow = $('descentDriveBtns'), pedals = $('descentPedals');
    if (drvRow) drvRow.hidden = !isJeep;
    if (pedals) pedals.hidden = !(isJeep && descentChoice.driveMode === 'manual');
    document.querySelectorAll('#descentCamBtns button').forEach(function (b) {
      b.classList.toggle('selected', b.dataset.cam === descentChoice.cameraMode);
    });
    document.querySelectorAll('#descentDriveBtns button').forEach(function (b) {
      b.classList.toggle('selected', b.dataset.drive === descentChoice.driveMode);
    });
  }
  function updateDescentTick(st) {
    if (!st) return;
    var status = $('descentStatus'), speed = $('descentSpeed'), fill = $('descentFill');
    if (status) status.textContent = (st.kind === 'plane' ? '✈ 坐飞机下山' : '🚙 越野车下山 · ' + (st.driveMode === 'manual' ? '手动驾驶' : '定速巡航')) +
      ' · 已下山 ' + Math.round(100 - st.progress) + '%';
    if (speed) speed.textContent = st.speedKmh + ' km/h';
    if (fill) fill.style.width = Math.round(100 - st.progress) + '%';
  }
  function openChampionDescent(finalize) {
    hideDescentOverlay();
    descentChoice = { kind: 'plane', cameraMode: 'chase', driveMode: 'cruise', finalize: finalize, active: false };
    var ov = $('descentOverlay');
    if (!ov || !W || !W.playChampionDescent) { if (finalize) finalize(); return; }
    R.setScreen('descent');
    document.body.dataset.descent = 'choose';
    $('descentVehicleBtns').hidden = false;
    $('descentGoBtn').hidden = false;
    $('descentSkipBtn').hidden = false;
    $('descentControls').hidden = true;
    var status = $('descentStatus'), speed = $('descentSpeed'), fill = $('descentFill');
    if (status) status.textContent = '🥇 登顶第一名！选择坐飞机或开越野车下山';
    if (speed) speed.textContent = '0 km/h';
    if (fill) fill.style.width = '0%';
    syncDescentControls();
    ov.hidden = false;
    ov.classList.remove('show');
    void ov.offsetWidth;
    ov.classList.add('show');
  }
  function startChampionDescent() {
    if (!descentChoice.finalize || !W || !W.playChampionDescent) return;
    var kind = descentChoice.kind;
    descentChoice.active = true;
    document.body.dataset.descent = 'ride';
    $('descentVehicleBtns').hidden = true;
    $('descentGoBtn').hidden = true;
    $('descentControls').hidden = false;
    syncDescentControls();
    W.playChampionDescent(kind, {
      driveMode: descentChoice.driveMode,
      cameraMode: descentChoice.cameraMode,
      onTick: updateDescentTick,
      done: function (st) {
        updateDescentTick(st);
        var fin = descentChoice.finalize;
        hideDescentOverlay();
        if (fin) fin();
      }
    });
    if (A && A.play) A.play('step');
  }
  function isGmSession() {
    return !!((state && state.gm && !state.ended) || (S.isGmActive && S.isGmActive()));
  }
  // 儿童版识别：body.kids
  function isKids() { return document.body.classList.contains('kids'); }
  // 儿童版小星星
  function updateStarUI() {
    var line = $('kidsStarLine');
    if (line && S.loadStars) line.textContent = '⭐ 小星星 × ' + S.loadStars();
  }
  function kidsPraise(msg) {
    if (!isKids()) return;
    R.toast(msg || '👍 真棒！继续加油！');
    if (A && A.play) { try { A.play('supply'); } catch (e) {} }
  }
  function updateSportEntries() {
    var total = S.loadTotalSummits ? S.loadTotalSummits() : 0;
    var gm = isGmSession();
    var unlocked = isKids() ? (total >= 1 || gm) : (S.raceUnlocked ? S.raceUnlocked(total) : false);
    var btn = $('raceEntryBtn'), hint = $('raceEntryHint');
    if (btn) btn.disabled = !unlocked;
    if (hint) hint.textContent = unlocked
      ? (isKids() ? '🪙 已开启 · 和生肖小伙伴比赛' : '已解锁 · 🪙2 开赛 · 31 省著名赛道')
      : '登顶 1 座山开启';
    var boxBtn = $('boxingEntryBtn'), boxHint = $('boxingEntryHint');
    var boxOpen = (S.isBoxingUnlocked && S.isBoxingUnlocked()) || gm;
    if (boxBtn) { boxBtn.hidden = false; boxBtn.disabled = false; }
    if (boxHint) boxHint.textContent = isKids()
      ? (boxOpen ? '🪙 已开启 · 和生肖小伙伴比一比' : '🪙2 开启 · 登顶 2 座山得 2 金币')
      : (boxOpen ? '已解锁 · 馆内擂台 1V1（20 秒）' : '🪙5 解锁 / 🪙3 体验 · 赛车前三免费');
    var gate = $('boxingGate');
    if (gate && !isKids()) gate.hidden = true;
  }
  function renderRaceTrack() {
    if (!TR || !$('raceProvinceSelect')) return;
    var tr = TR.byProvince(raceProvince);
    var sel = $('raceProvinceSelect');
    if (sel.value !== tr.province) sel.value = tr.province;
    var mp = TR.svgPath(tr, 300, 210);
    var start = mp.start || [20, 20];
    var map = $('raceMap');
    if (map) {
      map.innerHTML = '<svg viewBox="0 0 ' + mp.width + ' ' + mp.height + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + tr.name + ' 赛道示意图">' +
        '<defs><linearGradient id="raceTrackGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#00e5ff"/><stop offset="1" stop-color="#3a8dff"/></linearGradient></defs>' +
        '<path d="' + mp.d + '" fill="none" stroke="#0a2038" stroke-width="15" stroke-linejoin="round" stroke-linecap="round"/>' +
        '<path d="' + mp.d + '" fill="none" stroke="url(#raceTrackGrad)" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/>' +
        '<circle cx="' + start[0].toFixed(1) + '" cy="' + start[1].toFixed(1) + '" r="7" fill="#e94b3c" stroke="#fff" stroke-width="2"/>' +
        '<text x="12" y="20" fill="#9fdcff" font-size="11" font-weight="bold">' + tr.province + ' · ' + tr.lengthKm + ' km</text></svg>';
    }
    if ($('raceTrackName')) $('raceTrackName').textContent = tr.name;
    if ($('raceTrackMeta')) $('raceTrackMeta').textContent = tr.city + ' · 全长 ' + tr.lengthKm + ' km · ' + tr.turns + ' 个弯道 · 建成 ' + tr.built +
      (tr.isGoldenport ? ' · 按实际地图轮廓制作' : '');
    if ($('raceTrackDesc')) $('raceTrackDesc').textContent = tr.desc;
  }
  function openRaceScreen() {
    if (isKids() && !isGmSession() && !(S.raceUnlocked && S.raceUnlocked())) {
      R.toast('🔒 先登顶 1 座山，获得 1 枚金币就能开启赛车场啦');
      return;
    }
    if (!isKids() && S.raceUnlocked && !S.raceUnlocked()) { R.toast('🔒 赛车场需先登顶 2 座山才能进入'); return; }
    if (SP && SP.cancelRace) SP.cancelRace();
    var sel = $('raceProvinceSelect');
    if (sel && !sel.options.length) {
      (S.PROVINCE_ORDER || []).forEach(function (p) {
        var op = document.createElement('option'); op.value = p; op.textContent = p + ' · ' + (TR ? TR.byProvince(p).name : '');
        sel.appendChild(op);
      });
    }
    R.setScreen('race');
    document.body.dataset.racing = '';
    if ($('raceSetup')) $('raceSetup').hidden = false;
    if ($('raceLive')) $('raceLive').hidden = true;
    if ($('raceResult')) $('raceResult').hidden = true;
    if ($('raceFeeNote')) $('raceFeeNote').textContent = isKids()
      ? '和最多 11 位生肖小伙伴一起比赛；比赛时点右上角「退出比赛」随时离开'
      : isGmSession()
      ? 'GM / 徒步大佬免金币，金币锁定 999 不减少，所有赛道直接第一名；体验赛与正式赛使用完全相同的赛道'
      : '体验赛花 2 金币与 11 位生肖同场（最多 12 位选手），赛道与正式赛完全一样；GM / 徒步大佬免金币';
    renderRaceTrack();
  }
  function updateRaceHud(st) {
    if (!st) return;
    if ($('raceRankPill')) $('raceRankPill').textContent = (st.rank === 1 ? '🥇 ' : '') + '第 ' + st.rank + ' / ' + st.total + ' 名';
    if ($('raceSpeedPill')) $('raceSpeedPill').textContent = st.speedKmh + ' km/h';
    if ($('raceLapPill')) $('raceLapPill').textContent = '第 ' + st.lap + ' / ' + st.lap + ' 圈';
    if ($('raceCollPill')) $('raceCollPill').textContent = '碰撞 ' + st.collisions + ' 次';
    if ($('raceTrackPill')) $('raceTrackPill').textContent = st.province + ' · ' + st.track;
    if ($('raceProgressFill')) $('raceProgressFill').style.width = st.progress + '%';
    var light = $('raceStartLight');
    if (light) {
      var counting = st.countdown > 0;
      light.hidden = !counting;
      light.dataset.light = st.lightPhase || '';
      if (counting) {
        var txt = $('raceStartLightText');
        if (txt) txt.textContent = st.lightPhase === 'green' ? 'GO!' : String(Math.max(1, st.countdown));
      }
    }
    var showPedals = st.driveMode === 'manual';
    if ($('racePedalsLeft')) $('racePedalsLeft').hidden = !showPedals;
    if ($('racePedalsRight')) $('racePedalsRight').hidden = !showPedals;
    document.querySelectorAll('#raceCamBtns button').forEach(function (b) { b.classList.toggle('selected', b.dataset.cam === st.cameraMode); });
    document.querySelectorAll('#raceDriveBtns button').forEach(function (b) { b.classList.toggle('selected', b.dataset.drive === st.driveMode); });
  }
  function startRaceNow() {
    if (!SP || !TR) return;
    var tr = TR.byProvince(raceProvince);
    var isGm = isGmSession();
    if (!isKids() && !isGm && (!S.spendCoins || !S.spendCoins(S.RACE_COST || 2))) {
      R.toast('🪙 金币不足：与 11 位生肖体验一圈（最多 12 位选手）需 2 枚金币（完成登顶可获金币）');
      return;
    }
    updateCoinUI();
    if ($('raceSetup')) $('raceSetup').hidden = true;
    if ($('raceResult')) $('raceResult').hidden = true;
    if ($('raceLive')) $('raceLive').hidden = false;
    if ($('raceProgressFill')) $('raceProgressFill').style.width = '0%';
    var ok = SP.startRace(tr, {
      zodiac: selectedZodiac, cameraMode: 'chase', driveMode: 'cruise', gm: isGm,
      onTick: updateRaceHud,
      onEvent: function (ev) {
        if (!ev || ev.type !== 'crash') return;
        if (ev.isPlayer) R.toast('💥 撞车了！你的车撞到护栏坏在路上了…');
        else R.toast('💥 ' + (ev.name || '生肖小伙伴') + ' 的车撞到护栏，坏在路上了！');
      },
      done: function (res) { onRaceDone(res); }
    });
    if (!ok) { if ($('raceSetup')) $('raceSetup').hidden = false; if ($('raceLive')) $('raceLive').hidden = true; return; }
    document.body.dataset.racing = '1';
  }
  function onRaceDone(res) {
    if (!res) return;
    document.body.dataset.racing = 'done';
    if ($('raceLive')) $('raceLive').hidden = true;
    if ($('raceResult')) $('raceResult').hidden = false;
    var top3 = res.rank <= 3 && !res.crashed;
    var gm = isGmSession();
    if (!isKids() && top3) S.unlockBoxing();
    if (isKids() && gm) S.unlockBoxing();
    if (res.first && !res.crashed) S.addRaceWin();
    if (res.crashed) {
      // 中途撞车：车坏在路上，本局没有跑完
      if ($('raceResultBadge')) $('raceResultBadge').textContent = '💥 撞车了';
      if ($('raceResultTitle')) $('raceResultTitle').textContent = '车坏在路上了…';
      if ($('raceResultDesc')) $('raceResultDesc').textContent = isKids()
        ? (res.track + ' 一圈赛中撞到了护栏，车坏在路上没能跑完（用时 ' + res.seconds + ' 秒）。别灰心，再来一次一定更棒！')
        : (res.track + ' 一圈赛中撞到了护栏，车坏在路上未能完赛（用时 ' + res.seconds + ' 秒）。再来一次吧！');
      if ($('raceToBoxingBtn')) $('raceToBoxingBtn').hidden = isKids() ? !((S.isBoxingUnlocked && S.isBoxingUnlocked()) || gm) : !(S.isBoxingUnlocked && S.isBoxingUnlocked());
    } else if (top3) {
      if ($('raceResultBadge')) $('raceResultBadge').textContent = res.first ? '🥇 赛车第一名' : '🥉 赛车前三名';
      if ($('raceResultTitle')) $('raceResultTitle').textContent = res.first ? '冠军！第 1 名' : '第 ' + res.rank + ' 名！';
      if ($('raceResultDesc')) $('raceResultDesc').textContent = isKids()
        ? (res.track + ' 一圈赛（碰撞 ' + res.collisions + ' 次 · 用时 ' + res.seconds + ' 秒）。你跑得真快！')
        : (res.track + ' 一圈赛（碰撞 ' + res.collisions + ' 次 · 用时 ' + res.seconds + ' 秒）。赛车前三名已免费解锁 🥊 拳击馆 1V1 擂台赛！');
      if ($('raceToBoxingBtn')) $('raceToBoxingBtn').hidden = isKids() ? !((S.isBoxingUnlocked && S.isBoxingUnlocked()) || gm) : false;
    } else {
      if ($('raceResultBadge')) $('raceResultBadge').textContent = '🏁 一圈完赛';
      if ($('raceResultTitle')) $('raceResultTitle').textContent = '第 ' + res.rank + ' 名 / 共 ' + res.total + ' 人';
      if ($('raceResultDesc')) $('raceResultDesc').textContent = isKids()
        ? (res.track + ' 一圈赛结束（碰撞 ' + res.collisions + ' 次 · 用时 ' + res.seconds + ' 秒）。再来一次一定更棒！')
        : (res.track + ' 一圈赛结束（碰撞 ' + res.collisions + ' 次 · 用时 ' + res.seconds + ' 秒）。拿到前三名可免费解锁拳击馆，也可花 5 金币解锁 / 3 金币体验。');
      if ($('raceToBoxingBtn')) $('raceToBoxingBtn').hidden = isKids() ? !((S.isBoxingUnlocked && S.isBoxingUnlocked()) || gm) : !(S.isBoxingUnlocked && S.isBoxingUnlocked());
    }
    updateSportEntries();
    updateCoinUI();
    if (isKids() && top3) kidsPraise('🏆 赛车好厉害！继续加油！');
  }
  function closeRaceScreen() {
    if (SP && SP.cancelRace) SP.cancelRace();
    document.body.dataset.racing = '';
    showHome();
  }
  function updateBoxHud(st) {
    if (!st) return;
    if ($('boxTimer')) $('boxTimer').textContent = st.remaining + ' 秒';
    if ($('boxPlayerHpBar')) $('boxPlayerHpBar').style.width = st.playerHp + '%';
    if ($('boxOppHpBar')) $('boxOppHpBar').style.width = st.opponentHp + '%';
    if ($('boxPlayerHpText')) $('boxPlayerHpText').textContent = '血量 ' + st.playerHp;
    if ($('boxOppHpText')) $('boxOppHpText').textContent = '血量 ' + st.opponentHp;
    if ($('boxTip')) $('boxTip').textContent = st.dodging ? '💨 闪躲中：本轮免疫伤害，下一拳触发反击 ×1.35'
      : (st.counterReady ? '⚡ 反击就绪：下一拳伤害 ×1.35' : '20 秒内谁掉血多谁失败 · 重拳 / 组合拳 / 闪躲');
    document.querySelectorAll('#boxActions button').forEach(function (b) { b.disabled = st.locked; });
  }
  function openBoxingGate() {
    var gate = $('boxingGate');
    if ((S.isBoxingUnlocked && S.isBoxingUnlocked()) || isGmSession()) { enterBoxingNow(); return; }
    if (gate) { gate.hidden = false; gate.scrollIntoView && gate.scrollIntoView({ block: 'nearest' }); }
    if (isKids()) R.toast('🥊 用 2 枚金币就能开启拳击馆啦（登顶 2 座山得 2 枚金币）');
  }
  function enterBoxingWithCoins(cost, permanent) {
    var gm = isGmSession();
    if (gm) { if (permanent && S.unlockBoxing) S.unlockBoxing(); updateCoinUI(); updateSportEntries(); enterBoxingNow(); return; }
    if (isKids()) {
      var need = S.BOXING_UNLOCK_COST || 2;
      var have = S.loadCoins ? S.loadCoins() : 0;
      if ((S.isBoxingUnlocked && S.isBoxingUnlocked())) { enterBoxingNow(); return; }
      if (have < need || !S.spendCoins || !S.spendCoins(need)) {
        R.toast('🪙 金币不足：开启拳击馆需要 2 枚金币（现有 ' + have + ' 枚，登顶 2 座山就有 2 枚啦）');
        return;
      }
      if (S.unlockBoxing) S.unlockBoxing();
      updateCoinUI();
      updateSportEntries();
      if ($('boxingGate')) $('boxingGate').hidden = true;
      R.toast('🥊 已用 2 枚金币开启拳击馆！');
      enterBoxingNow();
      return;
    }
    if (!gm && (!S.spendCoins || !S.spendCoins(cost))) {
      R.toast('🪙 金币不足：需要 ' + cost + ' 枚金币（现有 ' + S.loadCoins() + ' 枚）');
      return;
    }
    if (permanent && S.unlockBoxing) S.unlockBoxing();
    updateCoinUI();
    updateSportEntries();
    enterBoxingNow();
  }
  function openBoxingScreen() {
    if (!((S.isBoxingUnlocked && S.isBoxingUnlocked()) || isGmSession())) { openBoxingGate(); return; }
    enterBoxingNow();
  }
  function enterBoxingNow() {
    if ($('boxingGate')) $('boxingGate').hidden = true;
    if (SP && SP.cancelBoxing) SP.cancelBoxing();
    // 修复：从赛车结算进入拳馆时，彻底清掉赛车 HUD / 结算残留
    document.body.dataset.racing = '';
    if ($('raceLive')) $('raceLive').hidden = true;
    if ($('raceResult')) $('raceResult').hidden = true;
    if ($('raceSetup')) $('raceSetup').hidden = true;
    R.setScreen('boxing');
    if ($('boxResult')) $('boxResult').hidden = true;
    if ($('boxActions')) $('boxActions').hidden = false;
    var ok = SP.startBoxing(selectedZodiac, null, { onTick: updateBoxHud, done: onBoxDone });
    if (!ok) { R.toast('拳击馆场景启动失败'); showHome(); return; }
    var st = SP.getBoxingStatus();
    if (st) {
      if ($('boxPlayerAvatar')) $('boxPlayerAvatar').innerHTML = Z.avatarSVG(st.playerZodiac, 56);
      if ($('boxOppAvatar')) $('boxOppAvatar').innerHTML = Z.avatarSVG(st.opponentZodiac, 56);
      if ($('boxPlayerName')) $('boxPlayerName').textContent = st.playerName;
      if ($('boxOppName')) $('boxOppName').textContent = st.opponentName;
      updateBoxHud(st);
    }
  }
  function onBoxDone(res) {
    if (!res) return;
    if ($('boxActions')) $('boxActions').hidden = true;
    if ($('boxResult')) $('boxResult').hidden = false;
    if (res.win) {
      S.addBoxingWin();
      S.addCoins && S.addCoins(1);
      if (isKids() && S.addStars) { S.addStars(1); updateStarUI(); }
      updateCoinUI();
      if ($('boxResultBadge')) $('boxResultBadge').textContent = '🏆 擂台获胜';
      if ($('boxResultTitle')) $('boxResultTitle').textContent = '你赢了！对手 ' + res.opponentName;
      if ($('boxResultDesc')) $('boxResultDesc').textContent = '血量 ' + res.playerHp + ' : ' + res.opponentHp + ' · 命中 ' + res.hits + ' 拳 · 奖励 🪙1 金币';
      R.toast('🏆 拳击擂台获胜！奖励 1 枚金币');
    } else {
      if ($('boxResultBadge')) $('boxResultBadge').textContent = '⛔ 擂台落败';
      if ($('boxResultTitle')) $('boxResultTitle').textContent = '惜败于 ' + res.opponentName;
      if ($('boxResultDesc')) $('boxResultDesc').textContent = '血量 ' + res.playerHp + ' : ' + res.opponentHp + '（掉血更多者失败）· 命中 ' + res.hits + ' 拳，再来一局吧';
    }
    updateSportEntries();
  }
  function closeBoxingScreen() {
    if (SP && SP.cancelBoxing) SP.cancelBoxing();
    showHome();
  }

  // 儿童版默认配乐固定为「山野无声」（仍可在声音设置里手动切换）
  function randomizeMusic() {
    if (!MU || !MU.setTrack) return;
    var pick = 'penta'; // 山野无声
    try { MU.setTrack(pick); } catch (e) {}
    if ($('musicTrackBtns')) {
      var btns = document.querySelectorAll('#musicTrackBtns .sp-mode');
      for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('selected', btns[i].dataset.track === pick);
    }
  }

  function totalSummitsNow() {
    return S.loadTotalSummits ? S.loadTotalSummits() : 0;
  }
  function unlockedProvinceList() {
    var all = (M && M.PROVINCES) ? M.PROVINCES.slice() : [];
    if (isGmSession()) return all; // GM 可登录任何山峰
    if (!S.unlockedProvinces) return all;
    return S.unlockedProvinces(totalSummitsNow());
  }
  // 儿童版：0 座山时只开放北京香山；登顶 1 座后开启北京全部名山 + 三山五岳 + 全国 31 省全部名山（GM 不限）
  function kidsCanPickMountain(m) {
    if (!isKids() || isGmSession() || !m) return true;
    var total = totalSummitsNow();
    if (m.group === 'beijing') return total >= 1 || m.id === 'xiangshan';
    if (m.group === 'sanyue') return total >= 1;
    if (m.group === 'province') return total >= 1 && unlockedProvinceList().indexOf(m.province) >= 0;
    return true;
  }

  function paintZodiacs() {
    var gmOn = !!(S.isGmActive && S.isGmActive());
    var unlocked = S.loadUnlockedZodiacs ? S.loadUnlockedZodiacs() : null;
    if (gmOn) unlocked = null; // GM 账号登录后：任意生肖都可以直接选择
    if (unlocked && unlocked.indexOf(selectedZodiac) < 0 && selectedZodiac !== 'gm' && selectedZodiac !== 'hiker') {
      selectedZodiac = unlocked[0] || 'rat';
    }
    R.buildZodiacs(selectedZodiac, function (id) {
      if (id === 'gm') { openGmLogin(); return; }
      if (id === 'hiker') { activateHiker(); return; }
      var gmWas = !!(S.isGmActive && S.isGmActive());
      var curUnlocked = S.loadUnlockedZodiacs ? S.loadUnlockedZodiacs() : null;
      var needGm = !!(curUnlocked && curUnlocked.indexOf(id) < 0);
      if (needGm && !gmWas) {
        R.toast('🔒 该生肖尚未解锁：每成功登顶一座山，解锁一只新生肖');
        return;
      }
      selectedZodiac = id;
      // GM 账号期间选择未解锁的生肖：保留 GM 权限一起出发；选回已解锁的生肖：退出 GM 恢复普通账号
      if (S && S.setGmActive) S.setGmActive(gmWas && needGm);
      closeGmLogin();
      updateCoinUI();
      paintZodiacs();
      if (isKids()) refreshKidsPickAfterGm();
      if (W) W.setZodiac(id, '');
      if (!N.isOnline() && !state) { N.startOfflineCompanions(id, selectedMountain); refreshTeam(); }
    }, unlocked);
    if (selectedZodiac !== 'gm' && selectedZodiac !== 'hiker' && $('gmLogin')) $('gmLogin').hidden = true;
  }

  // GM 登录 / 退出后刷新儿童版「选山 · 生肖」页：GM 可选任意山与生肖；退出 GM 后若当前山已不可选则回落到香山
  function refreshKidsPickAfterGm() {
    if (!isKids()) return;
    if (!isGmSession()) {
      var curM = M.byId(selectedMountain);
      if (curM && !kidsCanPickMountain(curM)) {
        selectedMountain = 'xiangshan'; mountainGroup = 'beijing'; mountainProvince = '北京';
        var xm = D.setMountain('xiangshan');
        if (W) { W.setMountain(xm); W.setShowcase(true); W.setProgress(0); W.setZodiac(selectedZodiac, ''); }
        updateBestLine();
        R.buildProfile();
      }
    }
    if ($('kidsPick') && !$('kidsPick').hidden) R.buildMountains(selectedMountain, selectMountain, mountainsNav());
    updateKidsCurrentMountain();
    updateKidsPickBtn();
  }

  // ===== 徒步大佬账号：花 5 金币更换一次，权利等同 GM 账号 =====
  function activateHiker() {
    if (selectedZodiac === 'hiker') { R.toast('🥾 当前已是徒步大佬账号'); return; }
    if (S && S.setGmActive) S.setGmActive(false); // 退出 GM 锁定后再结算徒步大佬费用
    var cost = (Z.HIKER_ACCOUNT && Z.HIKER_ACCOUNT.cost) || HIKER_COST;
    var coins = S.loadCoins ? S.loadCoins() : 0;
    if (coins < cost) {
      R.toast('🪙 金币不足：更换「徒步大佬」账号需要 ' + cost + ' 枚金币（现有 ' + coins + ' 枚，每登顶一座山 +1 枚）');
      return;
    }
    if (!S.spendCoins(cost)) { R.toast('🪙 金币不足'); return; }
    selectedZodiac = 'hiker';
    closeGmLogin();
    paintZodiacs();
    if (W) W.setZodiac('hiker', '');
    if (!N.isOnline() && !state) { N.startOfflineCompanions('hiker', selectedMountain); refreshTeam(); }
    updateCoinUI();
    R.toast('🥾 已消耗 ' + cost + ' 枚金币更换为「徒步大佬」账号：权利等同 GM（全满 · 无视灾害 · 数值锁定 · 免费缆车与直达交通工具）');
  }
  function isGmLike(zid) { return zid === 'gm' || zid === 'hiker'; }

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
    var isOneShot = val === '001'; // 儿童版：001 = 一次 GM 权限（本局登山结束前有效）
    if (val !== gmPassword() && !isOneShot) {
      if (msg) msg.textContent = '❌ 密码错误，请重新输入';
      if (input) { input.value = ''; try { input.focus(); } catch (e) {} }
      return false;
    }
    selectedZodiac = 'gm';
    if (S && S.setGmActive) S.setGmActive(true);
    if (S && S.setGmOneShot) S.setGmOneShot(isOneShot);
    closeGmLogin();
    paintZodiacs();
    updateCoinUI();
    updateSportEntries();
    if (W) W.setZodiac('gm', '');
    if (!N.isOnline() && !state) { N.startOfflineCompanions('gm', selectedMountain); refreshTeam(); }
    R.toast(isOneShot
      ? '👑 GM 体验权限已开启：本局登山结束前有效（赛车速度是别人 2 倍 · 金币 999 · 全参数满值）'
      : '👑 GM 账号登录成功：金币锁定 999 不减少 · 全参数满值 · 所有赛道直接第一');
    if (isKids()) refreshKidsPickAfterGm();
    return true;
  }

  // ===== 儿童版：换山 / 生肖 / GM 面板（登顶 1 座山或已登录 GM 后可用）=====
  function kidsPickAllowed() {
    return isKids(); // 开局即可进入换山 / 生肖 / GM 面板（山与生肖仍按解锁进度显示）
  }
  function updateKidsCurrentMountain() {
    var elc = $('kidsCurrentMountain');
    if (!elc || !isKids()) return;
    var m = (D && D.current) ? D.current() : null;
    if (!m) { elc.textContent = '今天要爬：⛰ 北京 · 香山'; return; }
    var place = m.group === 'province' ? (m.province || '全国') : (m.group === 'sanyue' ? '三山五岳' : (m.group === 'hidden' ? '隐藏山峰' : '北京'));
    elc.textContent = '今天要爬：⛰ ' + place + ' · ' + m.name;
  }
  function updateKidsPickBtn() {
    var b = $('kidsPickBtn');
    var st = $('startBtn');
    if (!isKids()) { if (b) b.hidden = true; return; }
    var total = totalSummitsNow();
    // 第一次登顶后（或已登录 GM 账号）：全国 31 省已开启，主页主按钮由「登山出发」变为「继续攀登」，点开直达选山 · 生肖页
    var openAll = total >= 1 || isGmSession();
    if (b) {
      b.hidden = false; // 开局登录就有：换一座山 / 生肖 / GM 按钮常驻
      b.textContent = openAll
        ? '⛰ 换一座山（全国 31 省已开启）· 🐰 生肖 · 👑 GM'
        : '⛰ 换一座山 · 🐰 生肖伙伴 · 👑 GM 登录';
    }
    if (st) {
      st.textContent = openAll ? '⛰ 继续攀登' : '🚀 登山出发';
      st.dataset.mode = openAll ? 'kids-continue' : 'kids-start';
    }
  }
  function setKidsPick(show) {
    var pick = $('kidsPick'), area = $('kidsStartArea');
    if (!pick || !area) return;
    if (!isKids()) { pick.hidden = true; area.hidden = false; return; }
    if (show && !kidsPickAllowed()) {
      R.toast('🌱 先登顶 1 座山，就能换山、选生肖和登录 GM 啦');
      show = false;
    }
    pick.hidden = !show;
    area.hidden = !!show;
    if (show) {
      R.buildMountains(selectedMountain, selectMountain, mountainsNav());
      paintZodiacs();
      updateKidsCurrentMountain();
    } else {
      closeGmLogin();
      updateKidsCurrentMountain();
      updateKidsPickBtn();
    }
    var hs = document.querySelector('.screen-home');
    if (hs) hs.scrollTop = 0;
  }
  function paintKits() {
    if (!$('kitGrid')) return;
    R.buildKits(selectedKit, function (id) { selectedKit = id; paintKits(); });
  }

  function playerName() {
    return ($('nameInput') && $('nameInput').value || '登山小白').trim() || '登山小白';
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
    // 在线房间最多 500 人：3D 同屏只渲染离自己最近的 24 位，倒地/失败的队友优先展示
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

  // 缆车提示每局只提示一次：到达缆车上行起始站（下站）时提示（普通账号 / GM 账号一致）
  function checkCablePrompt() {
    if (!state || state.ended || !isKids()) return;
    var cw = (D.CABLEWAYS || [])[0];
    if (!cw || state.cableUsed || state.cablePrompted) return;
    if (state.progress < cw.fromP || state.progress >= cw.toP) return;
    state.cablePrompted = true;
    var msg = '🚡 到达「' + cw.name + '」缆车起始站 · ' +
      (state.gm ? '按 C 免费乘缆车直达上站' : (state.cableOpen === false ? '今日索道未开放，本局请徒步登顶' : '按 C 乘缆车直达上站'));
    var delay = Math.max(0, locomotionEndAt - Date.now());
    if (delay > 80) setTimeout(function () { if (state && !state.ended && document.body.dataset.screen === 'playing') R.toast(msg); }, delay + 60);
    else R.toast(msg);
  }

  function syncAll() {
    checkCablePrompt();
    var house = S.nearSafeHouse(state ? state.progress : -1);
    R.renderState(state, house ? N.getTeammatesInHouse(house.name) : 0);
    syncWorld();
    syncMusic();
    refreshTeam();
    N.sync(state);
    saveProgress();
    positionKidsDescendBtn();
  }

  function updateBestLine() {
    var rec = S.loadRecord(selectedMountain);
    var m = M.byId(selectedMountain);
    if (rec && rec.best) {
      $('bestLine').textContent = m.icon + ' ' + m.name + ' 最佳成绩：' + rec.best.score + ' 分（' +
        rec.best.grade + '级 · 第 ' + (rec.best.rank || '-') + ' 名）· 用时 ' + Math.round(rec.best.minutes) + ' 分钟' +
        (rec.best.clock ? '（' + rec.best.clock + ' 完成）' : '') +
        (rec.best.playerName ? ' · 登山者 ' + rec.best.playerName : '') +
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
    var unlocked = unlockedProvinceList();
    return M.LIST.filter(function (m) {
      if (mountainGroup === 'province') return m.province === mountainProvince && unlocked.indexOf(m.province) >= 0 && kidsCanPickMountain(m);
      return m.group === mountainGroup && kidsCanPickMountain(m);
    });
  }
  function pickMountainGroup(g) {
    mountainGroup = g;
    if (g === 'province') {
      var unlocked = unlockedProvinceList();
      if (unlocked.indexOf(mountainProvince) < 0) mountainProvince = unlocked[0] || '';
    }
    // 隐藏山（待定）：只有已花 20 金币开启的山才能进入，未开启时仅展示卡片
    if (g === 'hidden') {
      var unlockedH = S.loadHiddenUnlocked ? S.loadHiddenUnlocked() : [];
      if (unlockedH.length) selectMountain(unlockedH[0], true);
      else R.buildMountains(selectedMountain, selectMountain, mountainsNav());
      return;
    }
    var list = mountainsInView();
    if (!list.length) { R.buildMountains(selectedMountain, selectMountain, mountainsNav()); return; }
    if (!list.some(function (m) { return m.id === selectedMountain; })) selectMountain(list[0].id, true);
    else R.buildMountains(selectedMountain, selectMountain, mountainsNav());
  }
  function pickProvince(name) {
    if (!name) return;
    var unlocked = unlockedProvinceList();
    if (unlocked.indexOf(name) < 0) {
      R.toast(isKids() ? '🔒 登顶 1 座山后，就能开启全国 31 省所有名山啦' : '🔒 该省雪山尚未解锁：成功登顶 1 座山解锁 10 个省份');
      R.buildMountains(selectedMountain, selectMountain, mountainsNav());
      return;
    }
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
    // 儿童版解锁限制：0 座山只能爬香山；登顶 1 座开启北京全部 + 三山五岳 + 全国 31 省（GM 不限）
    if (isKids() && !isGmSession() && !kidsCanPickMountain(m)) {
      var kt = totalSummitsNow();
      if (m.group === 'sanyue') R.toast('🔒 登顶 1 座山后，就会开启三山五岳啦');
      else if (m.group === 'province') R.toast(kt < 1 ? '🔒 登顶 1 座山后，就会开启全国 31 省所有名山啦' : '🔒 先去解锁这个省份吧');
      else R.toast('🔒 先登顶北京香山，就会开启北京所有名山啦');
      R.buildMountains(selectedMountain, selectMountain, mountainsNav());
      return;
    }
    // 隐藏山（待定）：每座需花 20 金币开启，未开启时点击即尝试开启（GM 可直接进入任何山）
    if (m.group === 'hidden' && !isGmSession()) {
      var hUnlocked = S.loadHiddenUnlocked ? S.loadHiddenUnlocked() : [];
      if (hUnlocked.indexOf(m.id) < 0) {
        var ur = S.unlockHidden ? S.unlockHidden(m.id) : { ok: false, msg: '🪙 无法开启隐藏山' };
        if (!ur.ok) {
          R.toast(ur.msg || '🪙 金币不足：开启隐藏山需要 20 枚金币');
          R.buildMountains(selectedMountain, selectMountain, mountainsNav());
          updateCoinUI();
          return;
        }
        updateCoinUI();
        R.toast('🗝 已消耗 ' + (S.HIDDEN_COST || 20) + ' 枚金币开启隐藏山「' + m.name + '（待定）」，剩余 ' + (S.loadCoins ? S.loadCoins() : 0) + ' 枚');
      }
    }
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
    if ($('homeSub')) $('homeSub').textContent = m.summary + ' ' + m.introVoice;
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
      R.toast('已切换山峰，联机房间已退出；离线 23 位随机队友继续同行');
    }
    updateBestLine();
    refreshTeam();
    updateKidsCurrentMountain();
  }

  function showHome() {
    if (pendingDifficultyTimer) { clearTimeout(pendingDifficultyTimer); pendingDifficultyTimer = null; }
    if (finishTimer) { clearTimeout(finishTimer); finishTimer = null; }
    hideStretcher();
    hideDescentOverlay();
    cancelPendingPrompt();
    cancelGmTravel();
    cancelRescue();
    cableRideActive = false;
    gmTravelActive = false;
    locomotionEndAt = 0;
    endClimbFullscreen();
    if (tutorialActive) { tutorialActive = false; if ($('tutorialLayer')) $('tutorialLayer').hidden = true; }
    R.closeModal();
    R.closeSpotManual();
    setScenic(null);
    if (SP) { SP.cancelRace(); SP.cancelBoxing(); }
    if (A) { A.stop(); A.hideSubtitle(); }
    syncMusic();
    modalMode = null;
    if (state) state.ended = true; // 回到主页即视为本局已结束，避免残留的 GM 本局状态影响主页解锁判断
    R.setScreen('home');
    R.setWeather('sunny');
    R.renderDisaster(null);
    if (isKids()) {
      var kTotal = totalSummitsNow();
      var kGm = isGmSession();
      // 第一次登山默认北京香山；登顶 1 座前只开放香山
      if (kTotal < 1 && !kGm) { selectedMountain = 'xiangshan'; mountainGroup = 'beijing'; mountainProvince = '北京'; }
      // 开局登录就有：生肖伙伴与 GM 登录入口常驻（未解锁的生肖仍显示上锁）
      var zsec = document.querySelector('.zodiac-section');
      if (zsec) zsec.hidden = false;
      // 回到主页默认展示最简单的第一步；换山 / 生肖 / GM 收进「换一座山」面板
      if ($('kidsPick')) $('kidsPick').hidden = true;
      if ($('kidsStartArea')) $('kidsStartArea').hidden = false;
    }
    var m = D.setMountain(selectedMountain);
    if (W) {
      W.setMountain(m);
      W.setProgress(0); W.setWeather('sunny'); W.setDisaster(null); W.setTime(0);
      if (W.setNightMode) W.setNightMode(false); // 默认白天，主页夜间模式仅点击开启
      W.setZodiac(selectedZodiac, ''); W.setShowcase(true); W.setMood('normal');
      if (W.setPodium) W.setPodium(false);
      if (W.setCarnival) W.setCarnival(null);
    }
    updateBestLine();
    refreshTeam();
    updateResumeUI();
    updateCoinUI();
    updateStarUI();
    updateSportEntries();
    syncNightUI();
    paintZodiacs();
    R.buildMountains(selectedMountain, selectMountain, mountainsNav());
    R.buildProfile();
    closeGmLogin();
    updateKidsCurrentMountain();
    updateKidsPickBtn();
  }

  function startGame() {
    // 安全兜底：儿童版非 GM 账号不能带着已上锁的山（如退出 GM 后仍是高山）出发
    if (isKids() && !isGmSession() && !kidsCanPickMountain(M.byId(selectedMountain))) {
      selectedMountain = 'xiangshan'; mountainGroup = 'beijing'; mountainProvince = '北京';
    }
    // GM 账号登录期间（输入 888 / 001）：可选择任意生肖一起爬山，并保留 GM 特权
    var gmLogged = !!(S.isGmActive && S.isGmActive());
    var isGm = isGmLike(selectedZodiac) || gmLogged;
    var gmAccount = selectedZodiac === 'gm' ? 'GM 管理员' : (selectedZodiac === 'hiker' ? '徒步大佬' : (isGm ? 'GM 管理员' : ''));
    var name = isGm ? gmAccount : playerName();
    if ($('lobbyName')) $('lobbyName').value = name;
    var m = D.setMountain(selectedMountain);
    // 高海拔进山费：5000m+ 需 5 金币、6000m+ 6 枚、7000m+ 7 枚、8000m+ 8 枚（GM 免收；金币不足无法进山）
    // 第二十三轮：普通玩家在 5000 / 6000 / 7000 / 8000 m+ 每一档高峰各有 1 次免金币（免进山费）尝试登山
    var fee = (!isGm && D.coinFeeFor) ? D.coinFeeFor(m) : 0;
    var freePeakTier = 0;
    if (fee > 0 && S.freePeakLeft && S.freePeakLeft(m.altTop)) {
      var peakTier = S.peakTierOf ? S.peakTierOf(m.altTop) : 0;
      if (peakTier) { freePeakTier = peakTier; fee = 0; }
    }
    if (fee > 0) {
      var coinsNow = S.loadCoins ? S.loadCoins() : 0;
      if (coinsNow < fee) {
        R.toast('🪙 进山费不足：' + m.name + '（海拔 ' + m.altTop + ' m）需 ' + fee + ' 枚金币，现有 ' + coinsNow + ' 枚 · 先登顶较低的山峰赚金币');
        if (document.body.dataset.screen !== 'home') showHome();
        updateCoinUI();
        return;
      }
      S.spendCoins(fee);
    }
    if (pendingDifficultyTimer) { clearTimeout(pendingDifficultyTimer); pendingDifficultyTimer = null; }
    if (finishTimer) { clearTimeout(finishTimer); finishTimer = null; }
    hideStretcher();
    hideDescentOverlay();
    cancelPendingPrompt();
    cancelGmTravel();
    cancelRescue();
    cableRideActive = false;
    gmTravelActive = false;
    pendingReviveResult = null;
    cancelSaveTimer();
    tutorialActive = false;
    locomotionEndAt = 0;
    endClimbFullscreen();
    if ($('tutorialLayer')) $('tutorialLayer').hidden = true;
    if (S.clearGame) S.clearGame();
    // 13 首配乐随机：每局开始随机播放其中一首
    randomizeMusic();
    // GM 账号强制离线体验，避免影响联机房间与排行榜
    if (isGm && onlineMode && N.isOnline()) {
      N.leave();
      onlineMode = false;
      notifiedDown = {};
      updateNetLabels();
      R.toast((selectedZodiac === 'hiker' ? '🥾 徒步大佬' : '👑 GM 账号') + '为离线体验模式，已退出联机房间');
    }
    state = S.createState(selectedKit, selectedZodiac, name, onlineMode && N.isOnline(), selectedMountain);
    if (isGm && !state.gm) {
      // GM 账号期间选了普通生肖：本局按 GM 特权进行（全参数满值 · 无视灾害 · 免进山费）
      state.gm = true;
      state.kitChosen = true;
      state.difficultyChosen = true;
      state.playerName = name;
      state.stamina = D.CONFIG.maxStat; state.water = D.CONFIG.maxStat; state.morale = D.CONFIG.maxStat;
      state.merit = 999;
      state.cableOpen = true;
      state.supplies = { water: 99, snack: 99, tea: 99, bandage: 99 };
      state.easyFirst = false;
      state.gmCompanion = true;
    }
    // 新手第一次玩尽量简单：首局无灾害 / 不遇老虎 / 补给各 +1 / 原地休整 +2 次 / 默认按简单难度计费
    if (state.easyFirst) {
      ['water', 'snack', 'tea', 'bandage'].forEach(function (k) { state.supplies[k] = (state.supplies[k] || 0) + 1; });
      var allowEasy = allowedDifficultyList().some(function (d) { return d.id === 'easy'; });
      if (allowEasy) state.difficulty = 'easy';
      state.easyUsed = false;
    }
    if (state.easyUsed === undefined) state.easyUsed = false;
    pendingCarnivalResult = null;
    if (!onlineMode || !N.isOnline()) N.startOfflineCompanions(selectedZodiac, selectedMountain);
    state.inSafeHouse = null;
    var first = D.ROUTE[0], last = D.ROUTE[D.ROUTE.length - 1];
    S.addLog(state, '以「' + Z.byId(selectedZodiac).name + '」从' + first.name + '出发，目标：' +
      last.name + '（海拔 ' + m.altTop + ' m）。', 'landmark');
    if (isGm) {
      S.addLog(state, (selectedZodiac === 'hiker' ? '🥾 徒步大佬账号（权利等同 GM）' : '👑 GM 账号') + '特权已启用：全参数满值 · 体力 / 水分 / 时间锁定 · 无视所有灾害 · 免费直接上缆车 · 可一直加快脚步 · 可乘 🚄 火车 / 🚗 汽车 / ✈️ 飞机 / 🚀 火箭 沿山道一步步带特效直达山顶。', 'good');
    } else {
      if (freePeakTier > 0) {
        if (S.useFreePeak) S.useFreePeak(m.altTop);
        S.addLog(state, '🎫 海拔 ' + freePeakTier + ' m+ 高峰首次免费尝试：本次免收进山费（每档高峰 1 次，本档已使用）。', 'good');
        R.toast('🎫 海拔 ' + freePeakTier + ' m+ 高峰首次免金币尝试：本次免收进山费');
      }
      if (fee > 0) S.addLog(state, '🪙 已支付高海拔进山费 ' + fee + ' 枚金币（剩余 ' + S.loadCoins() + ' 枚）。', 'normal');
      if (state.easyFirst) {
        S.addLog(state, '🌱 新手首局超简单：本局无灾害、不遇老虎，四种随身补给各 +1，原地休整额外 +2 次，默认按简单难度计费。', 'good');
        R.toast('🌱 新手首局超简单：无灾害 · 不遇老虎 · 补给各 +1 · 休整 +2 次');
      }
      S.addLog(state, '💾 已开启自动存档；走满 5 步并完成走路动作后弹出难度选择（简单更轻松、跨局最多选 3 次；海拔 5000m+ 只有中等 / 困难，6000m+ 只有困难）。', 'normal');
    }
    R.closeModal();
    R.closeSpotManual();
    modalMode = null;
    R.setScreen('playing');
    if (W) {
      if (W.setMountain) W.setMountain(m);
      if (W.setNightMode) W.setNightMode(false); // 进入游戏环境必须是白天
      W.setShowcase(false);
      W.setZodiac(selectedZodiac, name);
      W.setMood('normal');
      W.setProgress(0);
      if (W.setPodium) W.setPodium(false);
      if (W.setTravel) W.setTravel(null);
    }
    syncAll();
    N.sync(state, true);
    if (A) {
      A.unlock();
      A.play('landmark');
      A.speakAuto(m.introVoice);
    }
    syncMusic();
    R.toast((isGm ? (selectedZodiac === 'hiker' ? '🥾 徒步大佬' : '👑 GM 账号') : (onlineMode ? '🌐 联机同行' : '👥 23 位随机队友同行（共 24 人）')) + ' · ' + m.icon + ' ' + m.name + ' 出发！');
    updateResumeUI();
    updateCoinUI();
    // 开局选择出发方案（轻装速登 / 稳妥登山 / 重装周全）：只在开局弹窗选择，不显示在主界面；GM / 徒步大佬无需选择
    if (isKids()) {
      // 儿童版：自动选稳妥装备；前 2 座山默认「简单」难度（更轻松），登顶 2 座山后可在开局选择中等 / 地狱
      // 先全屏播放小登山家走向大山的动画，走完后才显示界面（动画比原版慢 30%），首次登山还会弹出小朋友专属指引
      var kTotalStart = totalSummitsNow();
      if (!state.gm) {
        try { E.chooseKit(state, 'balanced'); } catch (e) {}
        state.kitChosen = true;
        state.difficulty = 'easy';
        state.difficultyChosen = kTotalStart < 2;
        S.addLog(state, '🌱 儿童版：稳妥登山装备 · ' + (kTotalStart < 2 ? '简单难度' : '开局可选难度') + '。', 'good');
      }
      var banner = $('kidsIntroBanner');
      var introMs = 1000; // 「出发咯」界面约 1 秒后进入登山界面
      if (banner) {
        banner.hidden = false;
        document.body.classList.add('kids-walking'); // 隐藏登山 HUD，全屏只看走路动画
      }
      setTimeout(function () {
        if (banner) banner.hidden = true;
        document.body.classList.remove('kids-walking');
        if (!state || state.ended || document.body.dataset.screen !== 'playing') return;
        syncAll();
        if (!state.gm && !state.difficultyChosen) {
          showDifficultyModal(false);
          return;
        }
        if (!tutorialSeen()) {
          showTutorial();
          return;
        }
        kidsPraise('🚀 出发咯！点「稳步攀登」就能一步一步往上爬！');
      }, introMs);
    } else if (!isGm) {
      showLoadoutModal();
      // 第一次开始游戏：弹出新手指导（全部按键 + 箭头指向）；若到时正有装备弹窗 / 事件或页面极慢，稍后重试
      if (!tutorialSeen()) {
        var tryShowTutorial = function () {
          if (!state || state.ended || tutorialSeen() || document.body.dataset.screen !== 'playing') return;
          if (tutorialActive || R.isModalOpen() || !$('lobbyOverlay').hidden) { setTimeout(tryShowTutorial, 450); return; }
          showTutorial();
        };
        setTimeout(tryShowTutorial, 450);
      }
    }
  }

  // ===== 开局装备弹窗：轻装速登 / 稳妥登山 / 重装周全（不在主界面显示） =====
  function showLoadoutModal() {
    if (!state || state.ended || state.gm || state.kitChosen) return;
    var choices = D.KITS.map(function (k) {
      return {
        label: k.icon + ' ' + k.name + ' · ' + k.tag,
        hint: k.desc,
        loadoutChoice: k.id,
        onClick: function () { chooseLoadout(k.id); }
      };
    });
    modalMode = 'loadout';
    activeChoiceSource = null;
    modalChoices = choices;
    R.renderModal({
      tag: '🎒 开局装备',
      title: '选择本局出发方案',
      desc: '开局先选一套出发装备：轻装速登（灵活 · 低容错）、稳妥登山（均衡 · 推荐）、重装周全（容错高 · 较慢）。只在开局选择，不显示在主界面。',
      extra: '<p class="diff-note">🎒 装备只影响体力 / 水分消耗、初始水分与随身补给数量，不改变灾害与难度规则。</p>',
      choices: choices
    });
  }
  function chooseLoadout(id) {
    if (!state || state.ended) return;
    var res = E.chooseKit ? E.chooseKit(state, id) : { ok: false, msg: '无法选择装备' };
    if (!res.ok) { R.toast(res.msg); return; }
    selectedKit = id;
    closeReviveModal();
    if (A) A.play('supply');
    syncAll();
    R.toast('🎒 已选择「' + res.kit.icon + ' ' + res.kit.name + '」：' + res.kit.tag);
    if (!tutorialSeen() && !state.gm) {
      var tryShowTutorial = function () {
        if (!state || state.ended || tutorialSeen() || document.body.dataset.screen !== 'playing') return;
        if (tutorialActive || R.isModalOpen() || !$('lobbyOverlay').hidden) { setTimeout(tryShowTutorial, 450); return; }
        showTutorial();
      };
      setTimeout(tryShowTutorial, 300);
    } else {
      maybeScheduleDifficulty(350);
    }
  }

  // 读取自动存档：还原山峰、生肖、装备、状态、难度与离线 24 生肖同伴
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
    if (state.zodiacId === 'gm' || state.zodiacId === 'hiker') state.gm = true;
    if (state.gm) state.difficultyChosen = true;
    if (state.kitChosen === undefined) state.kitChosen = true;
    if (state.rescueUsed === undefined) state.rescueUsed = false;
    if (state.freeRescueUsed === undefined) state.freeRescueUsed = false;
    if (state.rescued === undefined) state.rescued = false;
    if (!state.difficulty) state.difficulty = 'normal';
    if (state.difficultyChosen === undefined) state.difficultyChosen = false;
    if (state.walkSteps === undefined) state.walkSteps = 0;
    if (state.easyUsed === undefined) state.easyUsed = false;
    if (state.easyFirst === undefined) state.easyFirst = false;
    if (state.tigerDown === undefined) state.tigerDown = false;
    if (state.cableUsed === undefined) state.cableUsed = false;
    if (state.reviveUsed === undefined) state.reviveUsed = false;
    pendingReviveResult = null;
    closeGmLogin();
    if ($('nameInput')) $('nameInput').value = state.playerName || '登山小白';
    if ($('lobbyName')) $('lobbyName').value = state.playerName || '登山小白';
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
      if (W.setNightMode) W.setNightMode(false); // 进入游戏环境必须是白天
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

  var toastQueueTimer = null;
  function queueToasts(msgs, gap) {
    if (toastQueueTimer) clearTimeout(toastQueueTimer);
    var i = 0;
    var show = function () {
      if (i >= msgs.length) { toastQueueTimer = null; return; }
      R.toast(msgs[i++]);
      toastQueueTimer = setTimeout(show, gap || 2500);
    };
    toastQueueTimer = setTimeout(show, 400);
  }

  function finish(result) {
    if (pendingDifficultyTimer) { clearTimeout(pendingDifficultyTimer); pendingDifficultyTimer = null; }
    if (finishTimer) { clearTimeout(finishTimer); finishTimer = null; }
    cancelPendingPrompt();
    cancelGmTravel();
    cancelRescue();
    cableRideActive = false;
    gmTravelActive = false;
    pendingReviveResult = null;
    cancelSaveTimer();
    locomotionEndAt = 0;
    endClimbFullscreen();
    if (tutorialActive) { tutorialActive = false; if ($('tutorialLayer')) $('tutorialLayer').hidden = true; }
    if (S.clearGame) S.clearGame();
    if (state) state.ended = true;
    var summit = result.outcome === 'summit';
    // 通关奖励与解锁：每登顶一座山 +1 金币、累计登顶 +1、解锁下一只生肖；按累计登顶数解锁 31 省雪山
    if (summit) {
      result.coinsEarned = 1;
      result.coinsTotal = S.addCoins ? S.addCoins(1) : (S.loadCoins ? S.loadCoins() : 0);
      var beforeTotal = S.loadTotalSummits ? S.loadTotalSummits() : 0;
      var afterTotal = S.addTotalSummits ? S.addTotalSummits(1) : beforeTotal;
      result.totalSummits = afterTotal;
      if (S.unlockNextZodiac) {
        var newZid = S.unlockNextZodiac();
        if (newZid && Z && Z.byId) {
          var nz = Z.byId(newZid);
          if (nz) result.unlockedZodiac = { id: newZid, name: nz.name, emoji: nz.emoji };
        }
      }
      if (S.unlockedProvinces) {
        var beforeProv = S.unlockedProvinces(beforeTotal);
        var afterProv = S.unlockedProvinces(afterTotal);
        if (afterProv.length > beforeProv.length) {
          result.unlockedProvinces = afterProv.slice(beforeProv.length);
          result.provinceTotal = afterProv.length;
        }
      }
    } else {
      result.coinsEarned = 0;
      result.coinsTotal = S.loadCoins ? S.loadCoins() : 0;
      result.totalSummits = S.loadTotalSummits ? S.loadTotalSummits() : 0;
    }
    // 记录成绩：保存用时、完成时刻与登山者名字
    result.playerName = result.playerName || (state && state.playerName) || playerName();
    // 金币即排行榜积分：登顶成功后把当前金币积分写入本机排行榜（保留前 20 名），结算页展示金币积分榜
    result.coinPoints = result.coinsTotal;
    if (summit && S.recordLeaderboard) {
      var curM = M.byId(result.mountainId || selectedMountain);
      result.leaderboard = S.recordLeaderboard({
        name: result.playerName,
        points: result.coinsTotal,
        coins: result.coinsTotal,
        mountain: (curM && curM.name) || result.mountainName || '',
        minutes: result.minutes,
        zodiac: result.zodiacName || (state && state.zodiacName) || ''
      });
    } else if (S.loadLeaderboard) {
      result.leaderboard = S.loadLeaderboard();
    }
    var rec = S.saveRecord(result, result.mountainId || selectedMountain);
    R.closeModal();
    modalMode = null;
    activeChoiceSource = null;
    modalChoices = [];
    if (scenicMode) setScenic(null);
    R.renderDisaster(null);
    var orbitMs = 0;
    if (W) {
      W.setShowcase(false);
      if (W.setTravel) W.setTravel(null);
      if (W.setProgress) W.setProgress(summit ? 100 : (result.progress || 0));
      if (W.setScenicMode) W.setScenicMode(null);
      W.setMood(summit ? 'happy' : 'scared');
      if (W.setPodium) W.setPodium(false);
      // 登顶：先来一段 360° 环绕山顶的旋转镜头，再进入结算并站上领奖台
      if (summit && W.playSummitOrbit) orbitMs = W.playSummitOrbit() || 0;
    }
    if (A) A.play(summit ? 'summit' : 'fail');
    if (MU) MU.setScene('home', 'sunny', summit ? 'summit' : 'home');
    state.score = result.score;
    state.finishMinutes = result.minutes;
    state.failReason = summit ? '' : (result.title || result.failReason || '');
    state.downed = !summit;
    N.sync(state, true);

    var finalize = function () {
      finishTimer = null;
      // 儿童版：001 一次性 GM 权限在登山结束后失效；登顶奖励小星星 +1
      if (S.isGmOneShot && S.isGmOneShot()) {
        if (S.setGmActive) S.setGmActive(false);
        if (S.setGmOneShot) S.setGmOneShot(false);
        if (selectedZodiac === 'gm') { selectedZodiac = (S.loadUnlockedZodiacs ? S.loadUnlockedZodiacs() : ['rat'])[0] || 'rat'; if (W) W.setZodiac(selectedZodiac, ''); }
      }
      if (isKids() && summit && S.addStars) { S.addStars(1); updateStarUI(); }
      if (W && W.setPodium) W.setPodium(summit, result);
      R.renderResult(result, rec);
      if (summit) {
        var msgs = [];
        if (result.rescued) msgs.push('🛩 飞机救援成功：救援飞机已把你送到山顶，按登顶结算');
        if (result.unlockedZodiac) msgs.push('🎉 解锁新生肖：' + result.unlockedZodiac.emoji + ' ' + result.unlockedZodiac.name + '（下一局可选用）');
        if (isKids()) {
          var kt = result.totalSummits || 0;
          msgs.push('🪙 获得 1 枚金币（现有 ' + result.coinsTotal + ' 枚）');
          if (kt === 1) {
            msgs.push('🏁 1 枚金币开启：赛车场 + 北京全部名山 + 三山五岳！');
            msgs.push('🗺 全国 31 省所有名山也开启啦！');
            msgs.push('👑 生肖伙伴界面与 GM 账号入口也开启啦！');
          } else if (kt === 2) {
            msgs.push('🌋 登顶 2 座山：开启中等 / 地狱难度！');
            msgs.push('🥊 用 2 枚金币就能开启拳击馆！');
          } else if (kt > 2) {
            msgs.push('🗺 全国 31 省名山任你选，真厉害！');
          }
          msgs.push('⭐ 小星星 +1！小登山家你真棒！');
        } else {
          msgs.push('🪙 登顶奖励金币 +1（现有 ' + result.coinsTotal + ' 枚）');
          if (result.unlockedProvinces && result.unlockedProvinces.length) {
            var names = result.unlockedProvinces;
            msgs.push('🗺 31 省雪山解锁 ' + names.length + ' 个省份（共 ' + result.provinceTotal + ' 省）：' +
              names.slice(0, 8).join('、') + (names.length > 8 ? ' 等' : ''));
          }
        }
        queueToasts(msgs, 2600);
      }
      updateBestLine();
      updateCoinUI();
      updateResumeUI();
      if (A) {
        var endText = result.voice || (result.title + '。' + result.desc);
        A.speakAuto(endText);
      }
    };
    if (summit && orbitMs > 0) {
      R.toast('🏔 登顶成功！先环绕山顶 360° 欣赏风光，再进入结算…');
      finishTimer = setTimeout(function () {
        finishTimer = null;
        // 登顶第一名奖励：坐飞机下山或开越野车下山，抵达山脚后再进入结算画面
        if (result.rank === 1) openChampionDescent(finalize);
        else finalize();
      }, orbitMs + 200);
    } else if (!summit) {
      // 下山动画：两位救援队员用担架把你抬下山，动画结束后再进入结算画面
      var stText = result.outcome === 'tiger'
        ? '🐅 山林遇虎 · 无条件下山：两位救援队员用担架把你抬下山…'
        : (result.outcome === 'descend'
          ? '⛰ 主动下山离开：两位救援队员用担架把你抬下山，随后结算…'
          : '🛏 两位救援队员用担架把你抬下山，随后进入结算…');
      playStretcher(stText, function () { finishTimer = null; finalize(); });
    } else {
      finalize();
    }
  }

  // ===== 上山失败：可选择飞机救援（直达山顶，带飞行动画）或金币免死 =====
  function closeReviveModal() {
    R.closeModal();
    modalMode = null;
    activeChoiceSource = null;
    modalChoices = [];
  }
  function cancelRescue() {
    if (rescueTimer) { clearTimeout(rescueTimer); rescueTimer = null; }
    rescueActive = false;
    if (W && W.setTravel) W.setTravel(null);
  }
  function handleResult(result) {
    if (!result) return;
    // 遇见老虎：无条件下山（不提供飞机救援 / 金币免死），直接播担架动画后按 tiger 结局结算
    if (result.outcome === 'summit' || result.outcome === 'tiger' || !state || state.gm) { finish(result); return; }
    var coins = S.loadCoins ? S.loadCoins() : 0;
    var info = E.rescueInfo ? E.rescueInfo(state) : { available: false, fee: 0 };
    var canRevive = !state.reviveUsed && coins >= 1;
    if (!info.available && !canRevive) { finish(result); return; }
    pendingReviveResult = result;
    modalMode = 'revive';
    activeChoiceSource = null;
    var choices = [];
    if (info.available) {
      var afford = info.fee <= 0 || coins >= info.fee;
      choices.push({
        label: (info.fee <= 0 ? '🛩 呼叫飞机救援（本山免费 1 次）· 直接登顶' : ('🛩 呼叫飞机救援（🪙 ' + info.fee + ' 金币）· 直接登顶' + (afford ? '' : '（金币不足）'))),
        hint: '救援飞机沿山道飞上山顶（带飞行动画），直接抵达峰顶并按登顶结算' + (info.fee <= 0 ? '；海拔 6000 m 以上雪山每局首次免费' : '；7000 m 以上每次 1 金币'),
        rescueChoice: true,
        onClick: function () { callPlaneRescue(); }
      });
    }
    if (canRevive) {
      choices.push({
        label: '🪙 使用 1 枚金币免死一次（余 ' + (coins - 1) + ' 枚）',
        hint: '体力 / 水分 / 兴致恢复到 70，解除灾害与扭伤，继续本局（每局限 1 次）',
        reviveChoice: true,
        onClick: function () { useCoinRevive(); }
      });
    }
    choices.push({
      label: '结束本局',
      hint: '本局按失败结算，保留现有 ' + coins + ' 枚金币',
      onClick: function () { var r = pendingReviveResult; closeReviveModal(); if (r) finish(r); }
    });
    modalChoices = withCommonChoices(choices, { retreat: false });
    var rescueTxt = info.available
      ? (info.fee <= 0 ? '本山海拔 6000 m 以上，飞机救援本局免费 1 次；' : '飞机救援需 ' + info.fee + ' 枚金币；')
      : '';
    R.renderModal({
      tag: '🛩 登山失败 · 飞机救援',
      title: '本局即将失败 · 呼叫飞机救援？',
      desc: '本局因「' + (result.title || '行程结束') + '」即将结束。你现有 ' + coins + ' 枚金币（每通关一次奖励 1 枚）。' + rescueTxt +
        '呼叫救援飞机可直接飞抵山顶，救援后不再额外消耗金币。',
      extra: '<p class="diff-note">🛩 飞机救援：每局限 1 次，直接到达山顶并按登顶结算（带救援飞行动画）；一般山峰 1 金币，6000 m 以上雪山每局首次免费，7000 m 以上每次 1 金币。' +
        (result.failReason ? '<br>⚠ ' + result.failReason : '') + '</p>',
      choices: modalChoices
    });
  }
  // 呼叫飞机救援：扣费 → 飞机沿山道飞行动画 → 直达山顶并结算
  function callPlaneRescue() {
    var result = pendingReviveResult;
    if (!state) { closeReviveModal(); return; }
    var info = E.rescueInfo ? E.rescueInfo(state) : { available: false, fee: 0 };
    if (!info.available) { closeReviveModal(); if (result) finish(result); return; }
    var coins = S.loadCoins ? S.loadCoins() : 0;
    if (info.fee > 0 && coins < info.fee) {
      R.toast('🪙 金币不足：飞机救援需要 ' + info.fee + ' 枚金币（现有 ' + coins + ' 枚，每登顶一座山 +1 枚）');
      return;
    }
    if (info.fee > 0 && S.spendCoins && !S.spendCoins(info.fee)) { R.toast('🪙 金币不足'); return; }
    pendingReviveResult = null;
    closeReviveModal();
    if (pendingDifficultyTimer) { clearTimeout(pendingDifficultyTimer); pendingDifficultyTimer = null; }
    cancelPendingPrompt();
    cancelGmTravel();
    cableRideActive = false;
    gmTravelActive = false;
    rescueActive = true;
    state.ended = false;
    if (W && W.setShowcase) W.setShowcase(false);
    if (W && W.setDisaster) W.setDisaster(null);
    var durMs = 2400;
    if (W && W.playTravel) W.playTravel('plane', state.progress || 0, durMs);
    if (A) { A.unlock(); A.play('landmark'); }
    updateCoinUI();
    R.toast('🛩 飞机救援起飞！救援飞机正沿山道飞向山顶…' + (info.fee > 0 ? '（消耗 ' + info.fee + ' 枚金币）' : '（本山免费救援 1 次）'));
    var finishRescue = function () {
      rescueTimer = null;
      rescueActive = false;
      if (W && W.setTravel) W.setTravel(null);
      if (!state || document.body.dataset.screen !== 'playing') return;
      var res = E.planeRescue ? E.planeRescue(state, info.fee > 0) : { ok: false, msg: '无法呼叫救援' };
      if (!res.ok) { R.toast(res.msg); return; }
      syncAll();
      updateCoinUI();
      R.toast(res.msg);
      if (res.result) handleResult(res.result);
    };
    rescueTimer = setTimeout(finishRescue, durMs + 120);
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
  // 爬山提示框不再追加「下山离开」或「往后退」选项：「往后退 20%」改为 10% 概率随机自动出现
  function withCommonChoices(choices, opts) {
    return (choices || []).slice();
  }
  // 随机后退：每次爬山提示出现时有 10% 概率自动往回退 20%（不是选项）
  function maybeRandomRetreat() {
    if (!state || state.ended || state.gm || rescueActive) return false;
    if (Math.random() >= RETREAT_CHANCE) return false;
    var pct = RETREAT_PCT;
    var before = state.progress;
    state.progress = Math.max(0, Math.round((state.progress - pct) * 10) / 10);
    state.minutes += 3;
    S.addLog(state, '⬅ 山道突发状况：随机往回退了 ' + pct + '%（' + Math.round(before) + '% → ' + Math.round(state.progress) + '%，耗时 +3 分钟）。', 'bad');
    if (W && W.playLocomotion) W.playLocomotion('walk');
    syncAll();
    R.toast('⬅ 随机后退 ' + pct + '%：' + Math.round(before) + '% → ' + Math.round(state.progress) + '%');
    return true;
  }
  // 下山离开：无二次提示，立即结束本局并返回选山界面
  function descendMountain() {
    cancelPendingPrompt();
    cancelGmTravel();
    cancelRescue();
    if (finishTimer) { clearTimeout(finishTimer); finishTimer = null; }
    cableRideActive = false;
    gmTravelActive = false;
    if (pendingDifficultyTimer) { clearTimeout(pendingDifficultyTimer); pendingDifficultyTimer = null; }
    pendingReviveResult = null;
    pendingCarnivalResult = null;
    if (!state || state.ended) return;
    state.failReason = '主动下山离开';
    S.addLog(state, '⛰ 选择「下山离开」：两位救援队员用担架抬你下山，随后进入结算。', 'normal');
    var res = E.settle ? E.settle(state, 'descend', N.getPlayers()) : null;
    if (res) {
      res.failReason = '主动下山离开';
      finish(res);
    } else {
      state.ended = true;
      state.outcome = 'descend';
      state.downed = false;
      N.sync(state, true);
      if (S.clearGame) S.clearGame();
      finish({
        outcome: 'descend', title: '主动下山离开', desc: '你主动选择下山离开。',
        minutes: Math.round(state.minutes), progress: Math.round(state.progress), score: 0,
        stamina: state.stamina, water: state.water, rank: 1, rankTotal: 24, ranking: { rows: [] },
        mountainId: state.mountainId, mountainName: state.mountainName, zodiacName: state.zodiacName,
        playerName: state.playerName, difficulty: state.difficulty
      });
    }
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
    if (!state || state.ended || !state.gm || R.isModalOpen() || R.isSpotOpen() || cableRideActive || gmTravelActive || rescueActive) return;
    retreatStep(6);
  }
  // ===== 高海拔提示：5000 搭帐篷 / 6000 吸氧 + 找向导 1 金币 / 7000 夏尔巴人 2 金币 / 8000 团队 5 金币 =====
  function showAltitudePrompt(th) {
    if (!state || state.ended || !th || R.isModalOpen()) return;
    var svc = (E.ALT_SERVICES || {})[th.service || th.id];
    var coins = S.loadCoins ? S.loadCoins() : 0;
    var choices = [];
    if (svc) {
      var can = svc.cost <= 0 || coins >= svc.cost;
      choices.push({
        label: (svc.cost > 0 ? ('🪙 ' + svc.cost + ' 金币 · ') : '🆓 ') + svc.name + (svc.cost > 0 && !can ? '（金币不足）' : ''),
        hint: svc.log + (svc.cost > 0 && !can ? ' · 现有 ' + coins + ' 枚，每登顶一座山 +1 枚' : ''),
        safeChoice: true,
        onClick: function () { takeAltitudeService(th.service || th.id); }
      });
    }
    if (S.altitudeAt(state.progress) >= 6000) {
      choices.push({
        label: '🫁 停下来吸氧休息（免费）',
        hint: '含氧量不足海平面一半：吸氧片刻，体力 +10 · 兴致 +3 · 耗时 +6 分钟，可随时重复',
        onClick: function () { useOxygen(); }
      });
    }
    choices.push({
      label: '先不用，继续向上',
      hint: '不购买协作服务，直接关闭这条高海拔提示',
      onClick: function () { closeChoiceOnly(); }
    });
    if (A) A.play('landmark');
    narrate(th.title + '。' + th.desc);
    openChoiceModal({
      tag: '🏔 高海拔提示 · ' + th.alt + ' m',
      title: th.title,
      desc: th.desc,
      readText: th.title + '。' + th.desc,
      extra: '<p class="diff-note">🏔 登山提示：' + th.hint + '。海拔 5000 m 以上均为终年积雪的雪山；搭帐篷免费，向导 1 金币、夏尔巴人 2 金币、专业团队 5 金币，均会永久提升本局后续的体力 / 水分消耗折扣。</p>',
      choices: withCommonChoices(choices, { retreat: true })
    }, th, 'altitude');
  }
  function takeAltitudeService(id) {
    if (!state || state.ended) return;
    var res = E.altitudeService(state, id);
    if (!res.ok) { R.toast(res.msg); return; }
    closeChoiceOnly();
    if (A) A.play('supply');
    narrate(res.msg);
    syncAll();
    updateCoinUI();
    R.toast(res.msg);
    if (res.result) handleResult(res.result);
  }
  function useOxygen() {
    if (!state || state.ended) return;
    var res = E.oxygenBreak(state);
    if (!res.ok) { R.toast(res.msg); return; }
    if (R.isModalOpen()) closeChoiceOnly();
    setMobileDetail(false);
    syncAll();
    R.toast(res.msg);
    if (res.result) handleResult(res.result);
  }

  // ===== 缆车：普通玩家走到下站附近花 1 金币乘坐；GM 任意进度免费直接上；乘坐带吊箱滑行动画特效 =====
  function takeCableway() {
    if (!state || state.ended || R.isModalOpen() || R.isSpotOpen() || cableRideActive || gmTravelActive || rescueActive) return;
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
    if (A) A.play('landmark');
    updateCoinUI();
    var rideMs = (W && W.playCableRide) ? (W.playCableRide() || 0) : 0;
    if (W && W.playLocomotion) W.playLocomotion();
    var finishRide = function () {
      cableRideActive = false;
      if (!state || state.ended || document.body.dataset.screen !== 'playing') return;
      syncAll();
      updateCoinUI();
      R.toast(res.msg + (gm ? '' : '（已消耗 1 枚金币，剩余 ' + S.loadCoins() + ' 枚）'));
      if (res.result) handleResult(res.result);
    };
    if (rideMs > 0) {
      cableRideActive = true;
      R.toast('🚡 缆车启动！吊箱正沿钢索滑向 ' + cw.toP + '% 上站…');
      setTimeout(finishRide, rideMs);
    } else {
      finishRide();
    }
  }

  // ===== GM 专属交通工具：火车 / 汽车 / 飞机 / 火箭，带特效沿山道一步一步冲向山顶 =====
  var TRAVEL_NAMES = { train: '🚄 火车', car: '🚗 汽车', plane: '✈️ 飞机', rocket: '🚀 火箭' };
  var gmTravelSoundTimer = null;
  function stopGmTravelSound() {
    if (gmTravelSoundTimer) { clearInterval(gmTravelSoundTimer); gmTravelSoundTimer = null; }
  }
  function cancelGmTravel() {
    if (gmTravelTimer) { clearTimeout(gmTravelTimer); gmTravelTimer = null; }
    stopGmTravelSound();
    gmTravelActive = false;
    if (W && W.setTravel) W.setTravel(null);
  }
  function gmTravel(kind) {
    if (!state || state.ended) return;
    if (!state.gm) { R.toast('👑 仅 GM 账号可使用直达交通工具'); return; }
    if (R.isModalOpen() || R.isSpotOpen() || gmTravelActive || cableRideActive || rescueActive) return;
    if (state.progress >= 100) return;
    cancelPendingPrompt();
    if (pendingDifficultyTimer) { clearTimeout(pendingDifficultyTimer); pendingDifficultyTimer = null; }
    if (W && W.setShowcase) W.setShowcase(false);
    gmTravelActive = true;
    var name = TRAVEL_NAMES[kind] || '交通工具';
    var segs = kind === 'rocket' ? 12 : kind === 'plane' ? 14 : 16;
    var durMs = kind === 'rocket' ? 1900 : kind === 'plane' ? 2400 : 2800;
    // 3D 世界按渲染帧把进度分成小段，一步一步（每小段一次蹦跳 + 脚步声 + 车身特效）冲向山顶
    if (W && W.playTravel) W.playTravel(kind, state.progress || 0, durMs, segs);
    else if (W && W.setTravel) W.setTravel(kind);
    if (A) { A.unlock(); A.play('landmark'); }
    stopGmTravelSound();
    var segMs = Math.max(90, Math.round(durMs / segs));
    gmTravelSoundTimer = setInterval(function () {
      if (!gmTravelActive) { stopGmTravelSound(); return; }
      if (A && A.play) { try { A.play('step'); } catch (e) {} }
    }, segMs);
    var finishTravel = function () {
      if (!gmTravelActive) return;
      gmTravelTimer = null;
      stopGmTravelSound();
      gmTravelActive = false;
      if (W && W.setTravel) W.setTravel(null);
      if (!state || state.ended || document.body.dataset.screen !== 'playing') return;
      var res = E.travelToSummit(state, kind);
      if (!res.ok) { R.toast(res.msg); return; }
      syncAll();
      R.toast(res.msg);
      if (res.result) handleResult(res.result);
    };
    gmTravelTimer = setTimeout(finishTravel, durMs + 140);
  }

  function openChoiceModal(cfg, source, mode) {
    modalMode = mode || 'choice';
    activeChoiceSource = source;
    modalChoices = cfg.choices || [];
    // 爬山提示（事件 / 灾害 / 分岔 / 高海拔）出现时：10% 概率随机往回退 20%
    if (mode !== 'carnival') maybeRandomRetreat();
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

  // 儿童版全屏爬山动作：隐藏顶栏与上下所有按钮，只显示 3D 人物爬山画面（普通账号 / GM 账号、电脑 / 手机一致）
  function startClimbFullscreen(ms) {
    if (!isKids()) return;
    if (climbFullTimer) { clearTimeout(climbFullTimer); climbFullTimer = null; }
    document.body.classList.add('kids-climb-full');
    try { global.dispatchEvent(new Event('resize')); } catch (e) {}
    climbFullTimer = setTimeout(function () {
      climbFullTimer = null;
      endClimbFullscreen();
    }, Math.max(120, ms || 0));
  }
  function endClimbFullscreen() {
    if (climbFullTimer) { clearTimeout(climbFullTimer); climbFullTimer = null; }
    if (document.body.classList.contains('kids-climb-full')) {
      document.body.classList.remove('kids-climb-full');
      try { global.dispatchEvent(new Event('resize')); } catch (e) {}
    }
  }

  function setMobileDetail(open) {
    document.body.classList.toggle('mobile-detail-open', !!open);
    var btn = $('mobileDetailBtn');
    if (btn) {
      btn.textContent = open ? '✕ 收起' : '📋 详情';
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    positionKidsDescendBtn();
    setTimeout(positionKidsDescendBtn, 60);
  }

  // 儿童版手机端：右上角「下山离开」始终贴在顶部 HUD 下方，避免遮挡路线 / 状态卡片
  function positionKidsDescendBtn() {
    if (!isKids()) return;
    var btn = $('kidsDescendBtn');
    if (!btn) return;
    if ((global.innerWidth || 1280) > 720) { btn.style.removeProperty('top'); return; }
    var hud = document.querySelector('.hud-left');
    if (!hud) return;
    var bottom = Math.round(hud.getBoundingClientRect().bottom);
    var top = Math.max(168, bottom + 10);
    btn.style.setProperty('top', top + 'px', 'important');
  }

  function doAdvance(paceId) {
    if (!state || state.ended || R.isModalOpen() || R.isSpotOpen() || pendingPromptTimer) return;
    if (cableRideActive || gmTravelActive || rescueActive || finishTimer) return;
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
    // 儿童版首次指引：玩家已经直接点按钮开始爬山，自动收起指引，保持全屏画面干净
    if (isKids() && tutorialActive) closeTutorial();
    setMobileDetail(false);
    if (scenicMode && scenicMode !== 'view') setScenic(null);
    state.soloRoom = onlineMode && N.getPlayers().length <= 1;
    if (A) A.unlock();
    if (paceId !== 'rest' && A) A.play('step');
    // 每次行走都播放走路动画：稳步「走 5 步 ↔ 蹦 3 步」交替，快走 / 慢行也用行走动作
    var animMs = 0;
    if (paceId !== 'rest' && W && W.playLocomotion) animMs = W.playLocomotion() || 0;
    if (animMs > 0) locomotionEndAt = Date.now() + animMs;
    // 点击稳步攀登 / 加快脚步 / 慢行赏景：全屏只显示人物爬山动作，上下按钮与顶栏全部隐藏
    if (isKids() && paceId !== 'rest' && animMs > 0) startClimbFullscreen(animMs);
    var res = E.advance(state, paceId, N.getPlayers());
    if (!N.isOnline()) N.tickOfflineCompanions(state.progress, state.disaster && state.disaster.id);
    if (paceId === 'rest' && !state.ended && !isKids()) setScenic('rest'); // 儿童版原地休整即时生效，不弹观景遮罩
    syncAll();

    // 山林遇虎（5% 概率，新手首局 / GM 不触发）：遇见老虎无条件下山 → 担架动画 → 结算
    if (!state.ended && res.kind !== 'result' && paceId !== 'rest' && !state.gm && !state.easyFirst && !state.tigerDown &&
        Math.random() < TIGER_CHANCE && E.tigerDescend) {
      var tigerRes = E.tigerDescend(state);
      if (tigerRes && tigerRes.result) {
        cancelPendingPrompt();
        if (A && A.play) A.play('disaster');
        if (W && W.setDisaster) W.setDisaster(null);
        R.toast('🐅 山林里突然窜出一只老虎！无条件下山…');
        handleResult(tigerRes.result);
        return;
      }
    }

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
        } else if (res.kind === 'altitude') {
          showAltitudePrompt(res.altitude);
        }
        // 稳步攀登 / 加快脚步：走完动作后不再弹「稳定攀登」提示，山道继续向前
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
    } else if (res.kind === 'altitude') {
      showAltitudePrompt(res.altitude);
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
    if (!res.result && !isKids()) setScenic('station'); // 儿童版进站补给即时完成，不弹观景遮罩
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
    if (modalMode === 'difficulty' || modalMode === 'revive' || modalMode === 'loadout') return;
    if (modalMode === 'altitude') { closeChoiceOnly(); return; }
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
        '<li><b>目标</b>：在 ' + closeTxt + ' 清场前抵达 100% 的' + (m ? m.landmarks[m.landmarks.length - 1].name : '山顶') + '（海拔 ' + (m ? m.altTop : 575) + ' m），与同行登山者竞速排名。所有山的路线距离已缩短为原来的 50%（时限同步缩短）。</li>' +
        '<li><b>开局装备 · 新手指导 · 三档难度</b>：开局先在弹窗里选择出发方案——🎒 轻装速登 / 🥾 稳妥登山 / 🧗 重装周全（只在开局选择，不显示在主界面）；第一次开始游戏会显示新手指导，逐一用箭头说明全部按键；<b>走满 5 步并完成走路动作后</b>才弹出难度选择（🟢 简单更轻松、跨局最多可选 3 次 / 🟡 中等 / 🔴 困难），也可点顶部难度标签随时切换。海拔 <b>5000 m 以上只有中等 / 困难</b>，<b>6000 m 以上只有困难</b>。<b>新手第一次玩首局超简单</b>：本局无灾害、不遇老虎、四种补给各 +1、原地休整额外 +2 次、默认按简单难度计费。离线由 <b>23 位随机昵称与随机生肖的队友</b>同行（连同你共 24 人，全部从 0% 同一起跑线出发）。</li>' +
        '<li><b>自动存档</b>：每一步都会把当前局（进度、难度、离线同伴位置）自动保存到本机；刷新或关闭页面后，首页点「📂 继续上次攀登」即可接着爬；结算后存档自动清除。</li>' +
        '<li><b>正确操作才安全</b>：灾害持续、险陡坡或扭伤时<b>严禁「加快脚步」</b>，否则直接失足失败；灾害弹窗里标有 ⚠ 的错误处置（山脊抗雷、顶风硬闯、冲碎石坡、冒雨赶路）也会立刻判负。</li>' +
        '<li><b>登顶领奖台</b>：成功登顶后角色站上 3D 一二三名领奖台，按用时与总分评出第 1/2/3 名；本机保存最佳分数、最快用时与历史成绩。</li>' +
        '<li><b>著名景点</b>：路线剖面上的每个圆点都是真实景点，按 <b>M</b> 打开景点手册查看介绍并点「🔊 朗读介绍」听讲解。</li>' +
        '<li><b>卡通生肖</b>：12 只 Q 版萌宠各有小幅辅助天赋（已整体削弱），会随你在 3D 山道上攀登，并做出眨眼、惊讶与登顶欢呼表情。离线同行时<b>每局必有一位生肖在半山倒地</b>歇几回合再爬起，<b>终点前还会随机有两位生肖倒地</b>一直躺在路旁；路边也能看到其他累倒的生肖。</li>' +
        '<li><b>原地休整次数</b>：每座山「原地休整」有次数上限（按山道长短设定，小山 1–2 次、大山最多 8 次），次数用尽后按钮禁用；越往后关卡坡度消耗越重，需靠补给站与合理节奏登顶。</li>' +
        '<li><b>六类灾害</b>：雷电、暴风雪、山体震动、暴雨、<b>暴风</b>与<b>雪崩</b>会突然袭来并持续数步，消耗加剧，可就近躲进补给站解除；暴风 / 雪崩等雪地灾害更常出现在雪山，红叶类事件只会在有红叶的山出现。灾害弹窗里标 ⚠ 的错误处置会直接判负。</li>' +
        '<li><b>补给站与关门</b>：路过 🏠 标记的驿站时按 <b>F</b> 进站补给休整、解除灾害并领取物资，但<b>每处补给站首次上门有 50% 概率不开门</b>（铁门上锁、白跑一趟耗时 +3 分钟），只能继续向前到下一处；与队友同站可获结伴减耗。</li>' +
        '<li><b>美食嘉年华</b>：每局有 <b>3% 概率</b> 在山腰出现 🎪 美食嘉年华（路线与提示条会有标记），走到附近按 <b>F</b> 进入即可让体力、水分、兴致全满，解除扭伤与灾害，四种补给各 +1。</li>' +
        '<li><b>缆车与洗手间</b>：<b>每座名山都设有缆车 / 索道</b>（3D 吊椅 / 吊箱循环运行），但<b>每局只有 20% 概率随机开放</b>：开局未开放时本局暂停运营，不能乘坐（GM 不受限）。索道开放时走到缆车下站附近（约 12%–25% 处），路线面板会出现缆车条，按 <b>C</b> 或点按钮花 <b>1 枚金币</b>即可乘坐：吊箱沿钢索滑向上站并带速度抖动特效，随后角色到达上站；GM 账号任意进度都能免费直接上缆车。每座名山的入口与半山补给点旁都设有生态洗手间，路线详情里可查看。</li>' +
        '<li><b>高海拔进山费</b>：海拔 5000 m 以上雪山进山需 5 枚金币、6000 m 以上 6 枚、7000 m 以上 7 枚、8000 m 以上 8 枚（GM 免收）；金币不足时会提示先去登顶较低山峰攒金币。每成功登顶一座山奖励 1 枚金币。</li>' +
        '<li><b>金币与进山费 · 金币即排行榜积分</b>：<b>每成功登顶一座山奖励 1 枚金币</b>（本机永久保存），金币同时就是排行榜积分——结算页「🏅 金币积分排行榜」记录本机前 20 名。金币用途：① 高海拔进山费——海拔 5000 m 以上雪山需 <b>5 枚</b>、6000 m 以上 <b>6 枚</b>、7000 m 以上 <b>7 枚</b>、8000 m 以上 <b>8 枚</b>（GM / 徒步大佬免收；<b>普通玩家在每一档高峰各有 1 次免金币尝试登山</b>，用完后金币不足无法进山）；② 本局即将失败时花 1 枚<b>免死一次</b>（状态恢复 70，每局限 1 次）；③ 在缆车下站花 1 枚<b>乘缆车</b>直达上站（每局限 1 次）；④ <b>飞机救援</b>：上山失败时可呼叫救援飞机直达山顶（带飞行动画）——一般山峰 1 金币，6000 m 以上雪山每局首次免费，7000 m 以上每次 1 金币，每局限 1 次；⑤ 花 <b>2 枚金币</b>更改房间号名称；⑥ 花 <b>5 枚金币</b>更换「徒步大佬」账号（权利等同 GM，每次更换消耗 5 枚）；⑦ 花 <b>20 枚金币</b>开启一座 <b>🗝 隐藏山（待定）</b>。</li>' +
        '<li><b>雪山与高山营地</b>：海拔 5000 m 以上全部为白雪茫茫的雪山（红叶只属于香山等秋色名山，喜马拉雅等雪山没有红叶）；珠峰、乔戈里、贡嘎、梅里、玉龙等真实雪山沿途设有<b>大本营 → 前进营地 → 一号营地 → 二号营地 → 三号营地 → 四号营地 → 突击营地 → 顶峰</b>等真实营地节点。海拔 <b>5000 m</b> 起提示<b>搭帐篷</b>（免费），<b>6000 m</b> 起提示开始吸氧并花 1 金币<b>找向导</b>，<b>7000 m</b> 起花 2 金币<b>找夏尔巴人</b>，<b>8000 m</b> 起花 5 金币<b>雇佣专业登山团队</b>——协作服务会提升后续体力 / 水分消耗折扣；6000 m 以上还可随时按 <b>O</b> 或点「🫁 吸氧休息」回体力。</li>' +
        '<li><b>生肖解锁与 31 省雪山解锁</b>：上来只有 <b>1 只生肖——机灵鼠</b>，<b>每成功登顶一座山解锁一只新生肖</b>并弹出提示；全国 31 省名山初始<b>全部上锁</b>，按<b>由北向南、由东向西</b>的顺序依次解锁——登顶 1 座解锁 10 个省份、2 座解锁 20 个、3 座解锁 30 个、<b>5 座解锁最后的西藏</b>（共 31 省）。另有 <b>🗝 隐藏山（写着「待定」）</b>，每座花 <b>20 枚金币</b>开启。登顶成功会记录<b>完成时间、登山者名字与金币积分</b>到本机最佳成绩、金币积分排行榜与历史记录。</li>' +
        '<li><b>GM 账号与徒步大佬</b>：生肖选择区末尾有「👑 GM 账号」卡片（<b>单独输入密码 888</b> 登录）与「🥾 徒步大佬」卡片（花 <b>5 枚金币</b>更换一次，权利等同 GM）。GM 账号所有参数全满（体力 / 水分 / 兴致 100、补给 99）、无视所有灾害、体力 / 水分 / 时间全部锁定，可以一直前进与加快脚步且<b>前进无提示</b>，可按 <b>←</b> 或点「⬅ 往后倒退」自由后退（无提示），旁边还有独立的「<b>⛰ 离开 · 下山</b>」按钮；免费直接上缆车。<b>GM 专属交通工具</b>：操作区「👑 GM 直达山顶」里的 🚄 火车 / 🚗 汽车 / ✈️ 飞机 / 🚀 火箭 会带着专属特效（车体颠簸、螺旋桨旋转、火箭喷焰、镜头震动）像走步一样<b>一步一步沿山道冲向山顶</b>，抵达后同样有登顶 360° 环绕（离线体验，不参与联机房间）。</li>' +
        '<li><b>缆车特效与登顶环绕</b>：乘坐缆车时吊箱沿钢索加速滑向上站并带速度抖动特效；成功登顶后镜头会绕山顶与角色 <b>360° 旋转一周</b>，再进入结算界面并站上领奖台。</li>' +
        '<li><b>✨ 第 29 轮赛事人数与退出按钮升级</b>：① <b>赛车每场最多 12 位选手同场</b>（玩家 + 11 位生肖车手，席位与名次上限同步改为 12）；② <b>赛车场与拳击馆右上角「退出比赛」按钮统一加大</b>，位置更醒目、点击更容易，手机端同步放大。</li>' +
        '<li><b>✨ 第 28 轮赛事与顶栏升级</b>：① <b>赛车场 / 拳击馆</b>更名，赛道两侧新增<b>树木</b>、起点与终点新增<b>观众看台</b>、开赛先有<b>红绿灯倒计时</b>提醒；赛车控件改为<b>左下角左右方向、右下角油门 / 后退 / 最右刹车</b>，右上角「退出比赛」加大；② <b>拳击馆</b>：20 秒组合拳界面缩小且<b>只在拳馆内显示</b>；<b>5 金币永久解锁</b>或 <b>3 金币体验一场</b>，<b>赛车前三名免费解锁</b>；③ <b>GM 账号金币 999 锁定不减少</b>，所有赛道<b>直接第一名</b>、速度比其他车快两倍；④ 进入登山页面后顶栏只保留<b>时间与音乐</b>，山名 / 白天模式 / 三套 UI 等自动隐藏；⑤ 13 首配乐（卡农 / 菊次郎的夏天 / 月光奏鸣曲 / 夜曲 / 搁浅 / 蒲公英的约定 / 晴天 / 七里香 / 爱在西元前 / 夜间巡航等）<b>速度加快一倍</b>；⑥ 每座山均出现<b>野猪、兔子、羚羊、鹿、老虎、熊猫、猴子与天空飞鸟</b>。</li>' +
        '<li><b>✨ 第 27 轮画面无遮挡与操控升级</b>：① <b>全屏真实 3D 观看</b>：下山（飞机 / 越野车）、结算领奖台、山脚赛车场、山脚拳击馆与 GM 的 🚄 火车 / 🚗 汽车 / ✈️ 飞机 / 🚀 火箭 均为完整实景，所有操作控件贴在<b>底部</b>、提示缩小贴角落，<b>画面中央零遮挡</b>；② 结算卡再缩小并移至左下角，3D 领奖台与山景完整可见；③ 赛车手动驾驶补齐 <b>◀ 左转 / ⬆ 前进 / ⬇ 后退 / ▶ 右转 / 最右侧 🛑 刹车</b>（键盘 W/S/X/A/D 同步支持）；④ 主页「<b>整装出发 / 🏁 山脚赛车场 / 🥊 山脚拳击馆</b>」三个入口<b>等大</b>，拳击馆常驻显示、未拿到赛车第一时置灰上锁；⑤ <b>GM 账号删除饮用水 / 能量棒 / 热姜茶 / 创可贴与「⬅ 往后倒退 · GM 无提示」按钮</b>，避免遮挡画面；⑥ 所有<b>亮色背景上的白色字体统一改为黑色</b>。</li>' +
        '<li><b>✨ 第 26 轮界面与配色调整</b>：① <b>不默认夜间模式</b>：主页与进入游戏的环境一律<b>白天明亮</b>，主页右上角「☀ 白天模式 / 🌙 夜间模式」<b>可以点击切换但不是默认开启</b>，仅游戏时钟 <b>16:00 以后</b>自动进入夜间模式；② 右上角「仿苹果」正式改名为<b>「质感版」</b>；③ 原版 / 质感版下「试听山峰解说、更改房间号、切换联机 / 离线同行、登录 GM、取消、下山离开、往后倒退 GM 无提示、离开 · 下山、火车 / 汽车 / 飞机 / 火箭、返回选山界面、挑战下一座山、朗读结语」全部改为<b>黑色字体</b>。</li>' +
        '<li><b>✨ 第 25 轮新玩法</b>：① <b>白天模式</b>明亮通透，天空有太阳、云朵与七色彩虹，仅游戏时钟 <b>16:00 以后</b>开启夜间模式；暴雨依然打雷闪电；② <b>登顶第一名奖励</b>：可<b>坐飞机下山</b>或<b>开越野车下山</b>，越野车支持<b>定速巡航 / 手动开下去</b>，并可选<b>普通视角、第一人称车内视角、远处视角</b>；③ <b>山脚赛车场</b>：<b>登顶 2 座山</b>后进入，31 省各有一条著名赛道（<b>北京按金港汽车公园实际地图轮廓制作</b>），花 <b>2 金币</b>与 <b>23 位生肖</b>同场跑一圈（<b>体验赛与正式赛道完全一样</b>、可碰撞其他车辆）；④ 拿到<b>赛车比赛第一</b>解锁 <b>🥊 拳击馆</b>：擂台 <b>1V1 随机对打</b>，<b>重拳 / 组合拳 / 闪躲</b>，<b>20 秒</b>内谁掉血多谁失败。</li>' +
        '<li><b>✨ 第 24 轮新玩法</b>：① <b>登顶结算</b>与<b>下山失败结算</b>整体再缩小 <b>50%</b>（小窗、标题、按钮、领奖台区域同比例紧凑化）；② 右上角界面切换扩为 <b>「原版 / 质感版 / 科技大数据」三套</b>，新增深蓝青色发光、数据栅格与等宽数字的<b>科技大数据风格</b>，选择自动保存到本机。</li>' +
        '<li><b>✨ 第 23 轮新玩法</b>：① 结算页的<b>名次</b>与<b>登山失败</b>都改成小窗口，详细成绩 / 排行榜 / 历史 / 结语默认折叠（点击展开）；② 登山提示弹窗删除「知道了」，带选项直接选择即可；「🔊 朗读这段」移到弹窗右上角；③ 账号统一改名为「<b>徒步大佬</b>」（🥾 图标 · 5 金币更换 · 权利等同 GM 不变）；④ 海拔 <b>5000 / 6000 / 7000 / 8000 m 以上</b>高峰，普通玩家每一档各有 <b>1 次免金币尝试登山</b>（免收该档进山费）；⑤ 所有爬山距离缩短为原来的 <b>50%</b>（时限同步缩短，08:00 出发、15:30 清场）。</li>' +
        '<li><b>✨ 第 22 轮新玩法</b>：① 31 省名山初始全部上锁，按<b>由北向南、由东向西</b>解锁（1 座 10 省、2 座 20 省、3 座 30 省、5 座解锁最后的西藏）；② 上来只有 <b>机灵鼠</b> 1 只生肖，每登顶一座山解锁 1 只；③ 离线 <b>23 位随机昵称与随机生肖的队友</b>（共 24 人）组队；④ <b>简单难度更轻松，跨局最多可选 3 次</b>，新手首局超简单（无灾害 / 不遇老虎 / 补给与休整更多）；⑤ 金币即<b>排行榜积分</b>，结算页展示金币积分排行榜；⑥ <b>隐藏山</b>（写着「待定」）每座花 <b>20 金币</b>开启；⑦ 游戏时钟 <b>16:00 以后自动夜间模式</b>（环境变黑变暗）；暴雨伴随<b>打雷闪电</b>、暴雪会下雪；⑧ <b>下山担架动画</b>：主动下山 / 遇虎 / 失败时，两位救援队员用担架把你抬下山后再进入结算；⑨ 山上有可爱的<b>野猪、兔子、羚羊、鹿、老虎、熊猫、猴子</b>与天空飞鸟，有的山有<b>瀑布、吊桥、山洞</b>；每步 <b>5% 概率遇见老虎</b>，遇见即无条件下山；⑩ 右上角可切换<b>原版 / 质感版</b>两套界面；⑪ 配乐新增钢琴曲：卡农、菊次郎的夏天、月光奏鸣曲、夜曲、搁浅、蒲公英的约定、晴天、七里香、爱在西元前 与 夜间巡航（共 13 首）。</li>' +
        '<li><b>体验风景</b>：按 <b>G</b> 或点 🌄 观景；F 进站补给 · C 乘缆车 · M 景点 · P 声音设置 · V 视角 · H 帮助。</li>' +
        '<li><b>下山离开 · 提示框规则</b>：普通生肖玩家点击「稳步攀登」或「加快脚步」时人物会一步一步前进（走 5 步 ↔ 蹦 3 步），<b>稳步攀登不弹出中途提示</b>；想放弃登山时点操作区独立的「<b>⛰ 下山离开</b>」按钮即可（无二次提示，不计通关金币）。<b>爬山提示框（事件 / 灾害 / 分岔 / 高海拔 / 难度）里不再出现「下山离开」和「往后退」选项</b>——「往后退 20%」改为每次提示有 <b>10% 概率随机自动触发</b>。</li>' +
        '<li><b>配音与配乐</b>：<b>默认不自动朗读介绍</b>；点 🔊 按钮可手动朗读景点／事件／结语，或在上角 🎧 面板切换「自动旁白」。内置 <b>13 首配乐</b>（山野五声、松林奇趣、清新微风，以及钢琴曲 卡农 / 菊次郎的夏天 / 月光奏鸣曲 / 夜曲 / 搁浅 / 蒲公英的约定 / 晴天 / 七里香 / 爱在西元前 与 夜间巡航）<b>每局开始随机播放一首</b>，也可在声音面板手动切换，以及风、雨、溪流、鸟鸣、炉火、暴风环境音，可开关与调音量。</li>' +
        '<li><b>观景与歇脚</b>：按 <b>G</b> 或点 🌄 进入实景观景；「原地休整」「进站补给」会自动切到石阶歇脚／木屋炉火的近景镜头，天光随时间推移变化。</li>' +
        '<li><b>联机与离线同行</b>：启动 <code>node server.js</code> 后同一房间最多 <b>500 人</b>在线同屏（3D 同屏渲染离你最近的 24 位）；挑战失败的玩家会<b>倒在路旁</b>被同房间的人看到并弹出提示。昵称默认「登山小白」、房间默认 <b>dust2</b>，拥有 2 枚金币可更改房间号。离线或直接打开页面则由 <b>23 位随机昵称与随机生肖的队友</b>同行（连同你共 24 人）。</li>' +
        '<li><b>操作</b>：空格稳步前进 · ↑ 加快脚步 · ↓ 慢行 · R 休整 · F 进站 / 进入嘉年华 · C 乘缆车 · O 吸氧休息（6000 m+）· ←（GM 往后倒退）· 1–4 补给 / 弹窗选项 · M 景点 · G 观景 · P 声音设置 · V 视角 · H 帮助 · 顶部难度标签可切换可选难度 · 行动卡下方「⛰ 下山离开」按钮随时退出。</li>' +
        '</ul>',
      choices: [],
      footLabel: '知道了'
    });
  }

  function openLobby() {
    // 儿童版：默认离线 24 生肖同行，绝不弹出登录 / 房间弹窗
    if (isKids()) { closeLobby(); onlineMode = false; return; }
    if ($('lobbyName')) $('lobbyName').value = playerName();
    if ($('lobbyRoom')) $('lobbyRoom').value = currentRoomName();
    $('lobbyError').hidden = true;
    $('lobbyOverlay').hidden = false;
  }
  function closeLobby() { $('lobbyOverlay').hidden = true; }

  // ===== 房间号：默认 dust2；拥有 2 枚金币可更改房间号名称 =====
  var ROOM_KEY = 'xs_room_name_v1';
  function loadRoomName() {
    try {
      var v = global.localStorage.getItem(ROOM_KEY);
      if (v) return String(v).toLowerCase();
    } catch (e) { /* 忽略 */ }
    return String((N && N.DEFAULT_ROOM) || 'dust2').toLowerCase();
  }
  function saveRoomName(v) { try { global.localStorage.setItem(ROOM_KEY, v); } catch (e) { /* 忽略 */ } }
  function currentRoomName() {
    return (($('roomInput') && $('roomInput').value) || loadRoomName() || 'dust2').trim();
  }
  function normalizeRoom(v) {
    return String(v || '').trim().toUpperCase().replace(/[^A-Z0-9:_-]/g, '').slice(0, 12);
  }
  function showRoomEdit(show) {
    var row = $('roomEditRow');
    if (!row) return;
    row.hidden = !show;
    if (show) {
      if ($('roomNewInput')) {
        $('roomNewInput').value = currentRoomName();
        try { $('roomNewInput').focus(); } catch (e) {}
      }
    }
  }
  function confirmRoomChange() {
    var next = normalizeRoom($('roomNewInput') ? $('roomNewInput').value : '');
    if (!next) { R.toast('请输入房间号（字母 / 数字，如 dust2）'); return; }
    var cur = normalizeRoom(currentRoomName());
    if (next === cur) { R.toast('房间号未变化：' + next.toLowerCase()); return; }
    var coins = S.loadCoins ? S.loadCoins() : 0;
    if (coins < ROOM_COST) {
      R.toast('🪙 金币不足：更改房间号需要 ' + ROOM_COST + ' 枚金币（现有 ' + coins + ' 枚，每登顶一座山 +1 枚）');
      return;
    }
    if (!S.spendCoins(ROOM_COST)) { R.toast('🪙 金币不足'); return; }
    if ($('roomInput')) $('roomInput').value = next.toLowerCase();
    if ($('lobbyRoom')) $('lobbyRoom').value = next.toLowerCase();
    saveRoomName(next.toLowerCase());
    showRoomEdit(false);
    if (onlineMode && N.isOnline()) {
      N.leave();
      onlineMode = false;
      notifiedDown = {};
      R.toast('🪙 已消耗 ' + ROOM_COST + ' 枚金币，房间号改为 ' + next.toLowerCase() + '（已退出原房间，可重新加入新房间）');
    } else {
      R.toast('🪙 已消耗 ' + ROOM_COST + ' 枚金币，房间号改为 ' + next.toLowerCase());
    }
    updateCoinUI();
    updateNetLabels();
  }

  function joinOnline() {
    var name = ($('lobbyName').value || '登山小白').trim() || '登山小白';
    var room = normalizeRoom($('lobbyRoom').value || currentRoomName() || 'dust2') || 'DUST2';
    $('nameInput').value = name;
    if ($('roomInput')) $('roomInput').value = room.toLowerCase();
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
        R.toast('🌐 已加入房间 ' + res.room + '，当前 ' + res.players.length + ' / ' + (res.maxPlayers || 500) + ' 人');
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
    R.toast('已切换：23 位随机昵称与生肖的离线队友同行（连同你共 24 人）');
  }

  function updateNetLabels() {
    if ($('netModeLine')) {
      $('netModeLine').textContent = onlineMode
        ? '🌐 已连接房间 ' + N.getRoom() + ' · 最多 500 人实时同行'
        : (serverAvailable
          ? '🟢 联机服务可用（点击按钮加入房间，最多 500 人）；当前为 23 位随机队友离线同行（共 24 人）'
          : '👥 离线 23 位随机昵称 / 生肖队友同行（连同你共 24 人；运行 node server.js 可开启 500 人在线联机）');
    }
    if ($('netPill')) $('netPill').textContent = onlineMode ? '🌐 房间 ' + N.getRoom() : '👥 24 人同行';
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
        var piano = MU.PIANO_TRACKS && MU.PIANO_TRACKS[tn];
        var tdesc = piano
          ? '（钢琴曲 · ' + (piano.bpm || 72) + ' BPM' + (piano.synth ? ' · 夜间巡逻合成器铺底' : '') + '）'
          : (tn === 'fresh' ? '（空灵玻璃铃音 + 竹笛 + 轻拨弦的清晨山野）' : (tn === 'aotai' ? '（松林晨曲 + 奇趣游行）' : '（原五声音阶山野配乐）'));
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
    if ($('homeSub')) $('homeSub').textContent = m.summary + ' ' + m.introVoice;
    // 房间号默认 dust2（本机可花 2 金币更改，记住上次使用的房间号）
    if ($('roomInput')) $('roomInput').value = loadRoomName();
    if ($('lobbyRoom')) $('lobbyRoom').value = loadRoomName();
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
    randomizeMusic();
    bindSoundPanel();
    // 右上角界面切换：原版 / 质感版 / 科技大数据（记住上次选择）
    setUiSkin(loadUiSkin(), true);
    var uiBtns = document.querySelectorAll('#uiSwitch .ui-switch-btn');
    for (var ui = 0; ui < uiBtns.length; ui++) {
      uiBtns[ui].addEventListener('click', function () { setUiSkin(this.dataset.ui); });
    }
    // 夜间模式：默认白天、主页按钮可点击切换；游戏时钟 16:00 后自动变黑变暗
    var nightBtn = $('nightPill');
    if (nightBtn) nightBtn.addEventListener('click', toggleNightUI);
    syncNightUI();
    if (nightWatchTimer) clearInterval(nightWatchTimer);
    nightWatchTimer = setInterval(syncNightUI, 20000);

    if (!W || !W.init($('world'))) {
      $('webglFallback').hidden = false;
    } else {
      W.setShowcase(true);
      W.setZodiac(selectedZodiac, '');
      syncNightUI();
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

    // ===== 第二十五轮交互：三套界面下的冠军下山 / 赛车场 / 拳击馆 =====
    function bindHoldButtons(containerId, attr, apply) {
      var box = $(containerId);
      if (!box) return;
      box.querySelectorAll('button[' + attr + ']').forEach(function (btn) {
        var key = btn.getAttribute(attr);
        var on = function (ev) { ev.preventDefault(); var p = {}; p[key] = true; apply(p); };
        var off = function () { var p = {}; p[key] = false; apply(p); };
        btn.addEventListener('pointerdown', on);
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (e) { btn.addEventListener(e, off); });
      });
    }
    function bindSegmented(containerId, attr, apply) {
      var box = $(containerId);
      if (!box) return;
      box.querySelectorAll('button[' + attr + ']').forEach(function (btn) {
        btn.addEventListener('click', function () {
          box.querySelectorAll('button[' + attr + ']').forEach(function (x) { x.classList.toggle('selected', x === btn); });
          apply(btn.getAttribute(attr));
        });
      });
    }
    bindSegmented('descentVehicleBtns', 'data-kind', function (v) { descentChoice.kind = v; syncDescentControls(); });
    bindSegmented('descentCamBtns', 'data-cam', function (v) {
      descentChoice.cameraMode = v;
      if (W && W.setChampionCamera) W.setChampionCamera(v);
      syncDescentControls();
    });
    bindSegmented('descentDriveBtns', 'data-drive', function (v) {
      descentChoice.driveMode = v;
      if (W && W.setChampionDriveMode) W.setChampionDriveMode(v);
      syncDescentControls();
    });
    bindHoldButtons('descentPedals', 'data-input', function (p) { if (W && W.setChampionInput) W.setChampionInput(p); });
    if ($('descentGoBtn')) $('descentGoBtn').addEventListener('click', startChampionDescent);
    if ($('descentSkipBtn')) $('descentSkipBtn').addEventListener('click', function () {
      var fin = descentChoice.finalize;
      hideDescentOverlay();
      if (fin) fin();
    });
    if ($('raceEntryBtn')) $('raceEntryBtn').addEventListener('click', openRaceScreen);
    if ($('boxingEntryBtn')) $('boxingEntryBtn').addEventListener('click', openBoxingScreen);
    if ($('raceProvinceSelect')) $('raceProvinceSelect').addEventListener('change', function () {
      raceProvince = this.value || '北京';
      renderRaceTrack();
    });
    if ($('raceStartBtn')) $('raceStartBtn').addEventListener('click', startRaceNow);
    if ($('raceBackBtn')) $('raceBackBtn').addEventListener('click', closeRaceScreen);
    if ($('raceResultBackBtn')) $('raceResultBackBtn').addEventListener('click', closeRaceScreen);
    if ($('raceQuitBtn')) $('raceQuitBtn').addEventListener('click', closeRaceScreen);
    if ($('raceAgainBtn')) $('raceAgainBtn').addEventListener('click', openRaceScreen);
    if ($('raceToBoxingBtn')) $('raceToBoxingBtn').addEventListener('click', openBoxingScreen);
    bindSegmented('raceCamBtns', 'data-cam', function (v) {
      if (SP) { SP.setRaceCamera(v); updateRaceHud(SP.getRaceStatus()); }
    });
    bindSegmented('raceDriveBtns', 'data-drive', function (v) {
      if (SP) { SP.setRaceDriveMode(v); updateRaceHud(SP.getRaceStatus()); }
    });
    bindHoldButtons('racePedalsLeft', 'data-input', function (p) { if (SP) SP.setRaceInput(p); });
    bindHoldButtons('racePedalsRight', 'data-input', function (p) { if (SP) SP.setRaceInput(p); });
    if ($('boxUnlockBtn')) $('boxUnlockBtn').addEventListener('click', function () { enterBoxingWithCoins(S.BOXING_UNLOCK_COST || 5, true); });
    if ($('boxTryBtn')) $('boxTryBtn').addEventListener('click', function () { enterBoxingWithCoins(S.BOXING_TRY_COST || 3, false); });
    if ($('boxGateCancelBtn')) $('boxGateCancelBtn').addEventListener('click', function () {
      if ($('boxingGate')) $('boxingGate').hidden = true;
    });
    if ($('boxActions')) $('boxActions').querySelectorAll('button[data-act]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!SP) return;
        var r = SP.boxingAction(btn.dataset.act);
        updateBoxHud(SP.getBoxingStatus());
        if (r && r.ok && r.action !== 'dodge') {
          R.toast((r.action === 'heavy' ? '👊 重拳' : '🥊 组合拳') + '命中！造成 ' + r.damage + ' 点伤害' + (r.counter ? '（反击加成）' : ''));
        } else if (r && r.ok) {
          R.toast('💨 闪躲成功！下一拳触发反击 ×1.35');
        }
      });
    });
    if ($('boxAgainBtn')) $('boxAgainBtn').addEventListener('click', openBoxingScreen);
    if ($('boxBackBtn')) $('boxBackBtn').addEventListener('click', closeBoxingScreen);
    if ($('boxQuitBtn')) $('boxQuitBtn').addEventListener('click', closeBoxingScreen);

    $('startBtn').addEventListener('click', function () {
      // 第一次完成登山后（或 GM 登录后）：主按钮「继续攀登」直接进入换一座山 · 生肖页面
      if (isKids() && (totalSummitsNow() >= 1 || isGmSession())) { setKidsPick(true); return; }
      startGame();
    });
    if ($('kidsPickBtn')) $('kidsPickBtn').addEventListener('click', function () { setKidsPick(true); });
    if ($('kidsPickBackBtn')) $('kidsPickBackBtn').addEventListener('click', function () { setKidsPick(false); });
    if ($('kidsPickGoBtn')) $('kidsPickGoBtn').addEventListener('click', function () {
      setKidsPick(false);
      startGame();
    });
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
    if ($('gmDescendBtn')) $('gmDescendBtn').addEventListener('click', descendMountain);
    if ($('descendBtn')) $('descendBtn').addEventListener('click', descendMountain);
    if ($('kidsDescendBtn')) $('kidsDescendBtn').addEventListener('click', descendMountain);
    if ($('oxygenBtn')) $('oxygenBtn').addEventListener('click', useOxygen);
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
    global.addEventListener('resize', function () {
      if (tutorialActive) renderTutorialStep();
      positionKidsDescendBtn();
    });
    if (global.ResizeObserver) {
      try {
        var hudObs = document.querySelector('.hud-left');
        if (hudObs) new global.ResizeObserver(function () { positionKidsDescendBtn(); }).observe(hudObs);
      } catch (e) { /* 忽略 */ }
    }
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
    if ($('roomChangeBtn')) $('roomChangeBtn').addEventListener('click', function () { showRoomEdit($('roomEditRow') && $('roomEditRow').hidden); });
    if ($('roomConfirmBtn')) $('roomConfirmBtn').addEventListener('click', confirmRoomChange);
    if ($('roomCancelBtn')) $('roomCancelBtn').addEventListener('click', function () { showRoomEdit(false); });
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
        if (key === 'Enter' && ev.target.id === 'roomNewInput') { ev.preventDefault(); confirmRoomChange(); }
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
      // 赛车场 / 拳击馆 / 冠军下山期间的键盘驾驶与出招
      if (SP && SP.isRacing()) {
        var rInp = {};
        if (key === 'w' || key === 'W' || key === 'ArrowUp') rInp.throttle = true;
        else if (key === 's' || key === 'S' || key === 'ArrowDown') rInp.brake = true;
        else if (key === 'x' || key === 'X') rInp.reverse = true;
        else if (key === 'a' || key === 'A' || key === 'ArrowLeft') rInp.left = true;
        else if (key === 'd' || key === 'D' || key === 'ArrowRight') rInp.right = true;
        else if (key === 'c' || key === 'C') {
          var rs = SP.getRaceStatus(), ri = SP.CAMERA_MODES.indexOf(rs.cameraMode);
          SP.setRaceCamera(SP.CAMERA_MODES[(ri + 1) % SP.CAMERA_MODES.length]);
          updateRaceHud(SP.getRaceStatus());
        } else if (key === 'm' || key === 'M') {
          var rs2 = SP.getRaceStatus();
          SP.setRaceDriveMode(rs2.driveMode === 'manual' ? 'cruise' : 'manual');
          updateRaceHud(SP.getRaceStatus());
        }
        if (Object.keys(rInp).length) { ev.preventDefault(); SP.setRaceInput(rInp); }
        return;
      }
      if (SP && SP.isBoxing()) {
        if (key === 'j' || key === 'J') SP.boxingAction('heavy');
        else if (key === 'k' || key === 'K') SP.boxingAction('combo');
        else if (key === 'l' || key === 'L') SP.boxingAction('dodge');
        updateBoxHud(SP.getBoxingStatus());
        return;
      }
      if (descentChoice.active) {
        var dInp = {};
        if (key === 'w' || key === 'W' || key === 'ArrowUp') dInp.throttle = true;
        else if (key === 's' || key === 'S' || key === 'ArrowDown') dInp.brake = true;
        else if (key === 'x' || key === 'X') dInp.reverse = true;
        else if (key === 'a' || key === 'A' || key === 'ArrowLeft') dInp.left = true;
        else if (key === 'd' || key === 'D' || key === 'ArrowRight') dInp.right = true;
        else if (key === 'c' || key === 'C') {
          var modes = ['chase', 'fpv', 'far'];
          descentChoice.cameraMode = modes[(modes.indexOf(descentChoice.cameraMode) + 1) % modes.length];
          if (W && W.setChampionCamera) W.setChampionCamera(descentChoice.cameraMode);
          syncDescentControls();
        }
        if (Object.keys(dInp).length) { ev.preventDefault(); if (W && W.setChampionInput) W.setChampionInput(dInp); }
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
        if (key === 'Escape') { ev.preventDefault(); if (modalMode !== 'difficulty' && modalMode !== 'revive' && modalMode !== 'loadout') dismissModal(); return; }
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
      else if (key === 'o' || key === 'O') { ev.preventDefault(); useOxygen(); }
      else if ((key === 'ArrowLeft' || key === 'b' || key === 'B') && state.gm) { ev.preventDefault(); goBackward(); }
      else if (key === '1') useSupply('water');
      else if (key === '2') useSupply('snack');
      else if (key === '3') useSupply('tea');
      else if (key === '4') useSupply('bandage');
    });
    document.addEventListener('keyup', function (ev) {
      var key = ev.key;
      var inp = {};
      if (key === 'w' || key === 'W' || key === 'ArrowUp') inp.throttle = false;
      else if (key === 's' || key === 'S' || key === 'ArrowDown') inp.brake = false;
      else if (key === 'x' || key === 'X') inp.reverse = false;
      else if (key === 'a' || key === 'A' || key === 'ArrowLeft') inp.left = false;
      else if (key === 'd' || key === 'D' || key === 'ArrowRight') inp.right = false;
      else return;
      if (SP && SP.isRacing()) SP.setRaceInput(inp);
      if (W && W.setChampionInput) W.setChampionInput(inp);
    });

    bindNetEvents();
    N.probe().then(function (ok) {
      serverAvailable = ok;
      N.startOfflineCompanions(selectedZodiac, selectedMountain);
      updateNetLabels();
      refreshTeam();
      // 儿童版默认离线 24 生肖同行，不自动弹出登录 / 房间弹窗
      if (ok && !isKids()) openLobby();
      else closeLobby();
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
    setKidsPick: setKidsPick,
    useOxygen: useOxygen,
    showAltitudePrompt: showAltitudePrompt,
    takeAltitudeService: takeAltitudeService,
    randomizeMusic: randomizeMusic,
    chooseLoadout: chooseLoadout,
    showLoadoutModal: showLoadoutModal,
    activateHiker: activateHiker,
    callPlaneRescue: callPlaneRescue,
    confirmRoomChange: confirmRoomChange,
    showRoomEdit: showRoomEdit,
    setUiSkin: setUiSkin,
    getUiSkin: getUiSkin,
    loadUiSkin: loadUiSkin,
    playStretcher: playStretcher,
    hideStretcher: hideStretcher,
    syncNightUI: syncNightUI,
    toggleNightUI: toggleNightUI,
    finish: finish,
    handleResult: handleResult,
    pickMountainGroup: pickMountainGroup,
    isRescueActive: function () { return rescueActive; },
    isTutorialActive: function () { return tutorialActive; },
    isCableRideActive: function () { return cableRideActive; },
    isGmTravelActive: function () { return gmTravelActive; },
    isStretcherActive: function () { return stretcherActive; },
    isFinishing: function () { return !!finishTimer || stretcherActive; },
    getTigerChance: function () { return TIGER_CHANCE; },
    getStretcherMs: function () { return STRETCHER_MS; },
    getState: function () { return state; },
    getSelectedZodiac: function () { return selectedZodiac; },
    getMusicTracks: function () { return MUSIC_TRACKS.slice(); },
    updateSportEntries: updateSportEntries,
    openRaceScreen: openRaceScreen,
    startRaceNow: startRaceNow,
    renderRaceTrack: renderRaceTrack,
    closeRaceScreen: closeRaceScreen,
    openBoxingScreen: openBoxingScreen,
    closeBoxingScreen: closeBoxingScreen,
    openChampionDescent: openChampionDescent,
    startChampionDescent: startChampionDescent,
    hideDescentOverlay: hideDescentOverlay,
    syncDescentControls: syncDescentControls,
    getRaceProvince: function () { return raceProvince; },
    setRaceProvince: function (p) { raceProvince = p || '北京'; renderRaceTrack(); }
  };

  bind();
  showHome();
})(window);
