/* 中国名山登顶记系列 — 全局配置、装备、天气、通用随机事件与灾害；路线/景点/补给站由当前山峰提供 */
(function (global) {
  'use strict';

  var M = global.XS_MOUNTAINS;
  var current = M ? M.byId('xiangshan') : null;

  var CONFIG = {
    startHour: 8,
    closeMinute: 15 * 60 + 30, // 15:30 景区清场（高难度收紧，原 16:30）
    maxStat: 100,
    eventChance: 0.7,        // 每次推进触发事件/弹窗的概率（70%）
    guaranteedEventSteps: [], // 不再保底触发，完全按 70% 概率随机弹窗
    lengthMul: 1,            // 第二十三轮：所有山的路线距离缩短为原来的 50%（同步缩放单步消耗与时限，保持三档通过率）
    cableOpenChance: 0.2,    // 索道 / 缆车每局随机开放的概率（20%；GM 不受限制）
    weatherShiftEvery: 3,     // 每 3 次推进重新掷天气
    disasterChance: 0.40,     // 基础灾害触发概率（随海拔上升）
    disasterCooldown: 3,      // 两次灾害之间的最小推进步数
    stationClosedChance: 0.5, // 进站补给：每处补给站第一次上门有 50% 概率「今日不开门」
    carnivalChance: 0.03,     // 每局出发时 3% 概率在山腰出现美食嘉年华（按 F 进入，数值全满）
    carnivalSpots: ['红叶美食嘉年华', '山腰美食嘉年华', '松林美食嘉年华', '云顶美食嘉年华'],
    // 统一难度调节系数：数值越高越难，集中在此便于平衡（谨慎玩法整体通关率约 35%）
    difficulty: {
      staminaMul: 1.36,       // 攀登体力消耗
      waterMul: 1.26,         // 水分消耗
      timeMul: 1.22,          // 时间消耗
      houseMul: 0.82,         // 安全屋恢复折扣
      disasterAlt: 0.32       // 高海拔灾害概率加成
    },
    storageKey: 'bj_climb_record_v4_xiangshan',
    roomStorageKey: 'xiangshan_climb_player_v1'
  };

  function storageKeyFor(id) { return 'bj_climb_record_v4_' + (id || (current && current.id) || 'xiangshan'); }

  // 8 个地标，进度 0 → 100（随所选山峰切换）
  var ROUTE = [];

  var GRADE_TEXT = ['', '平缓', '缓坡', '石阶', '陡坡', '险坡'];

  var PACES = {
    steady: { label: '稳步攀登', progress: 9,  staminaMul: 1.0,  waterMul: 1.0,  timeMul: 1.0,  morale: 1 },
    rush:   { label: '加快脚步', progress: 14, staminaMul: 1.95, waterMul: 1.50, timeMul: 0.72, morale: -1, injuryRisk: 0.18 },
    slow:   { label: '慢行赏秋', progress: 6,  staminaMul: 0.62, waterMul: 0.72, timeMul: 1.42, morale: 4 },
    rest:   { label: '原地休整', progress: 0,  stamina: 18, water: -3, morale: 4, minutes: 16 }
  };

  // 三档难度（儿童版）：内部目标通关率 简单 90%（第一次进入游戏）/ 中等 60% / 地狱 5%（界面不显示百分比）
  var DIFFICULTIES = [
    { id: 'easy', name: '简单', icon: '🟢', rate: 90, desc: '体力、水分与时间消耗明显更轻，适合小朋友轻松登山。', tone: 'easy' },
    { id: 'normal', name: '中等', icon: '🟡', rate: 60, desc: '标准山道消耗，记得及时补给和休息。', tone: 'normal' },
    { id: 'hell', name: '地狱', icon: '🔴', rate: 5, desc: '消耗陡增、容错极低，是勇气大挑战。', tone: 'hell' }
  ];
  // 儿童版难度系数：直接作为每步体力 / 水分 / 耗时倍率（不叠加山体 levelMul / diffMul）
  // 以默认香山大样本模拟标定：第一次进入游戏（简单·首局）约 90%、之后简单约 90%、中等约 60%、地狱约 5%
  var KIDS_DIFF = { easyFirst: 0.87, easy: 0.805, normal: 0.882, hell: 1.032 };
  function kidsDiffMul(id, easyFirst) {
    if (id === 'easy' && easyFirst) return KIDS_DIFF.easyFirst; // 第一次进入游戏的「简单」档（首局无灾害等新手保护）
    return KIDS_DIFF[id] !== undefined ? KIDS_DIFF[id] : KIDS_DIFF.normal;
  }
  // 难度系数：乘在每座山的 levelMul 上（简单 / 困难系数由模拟标定；单山可用 m.diffMul 覆盖）
  var DIFF_MUL = { easy: 0.78, normal: 0.86, hell: 1.3 };
  function difficultyById(id) {
    for (var i = 0; i < DIFFICULTIES.length; i++) if (DIFFICULTIES[i].id === id) return DIFFICULTIES[i];
    return DIFFICULTIES[1];
  }
  function diffFactor(mountain, id) {
    var k = id || 'normal';
    var base = (mountain && mountain.diffMul && mountain.diffMul[k] !== undefined)
      ? mountain.diffMul[k]
      : (DIFF_MUL[k] !== undefined ? DIFF_MUL[k] : 1);
    if (kidsModeOn()) {
      // 儿童版引擎直接使用 KIDS_DIFF（见 engine.advance）；这里兜底保证 levelMul × diffFactor 仍等于同一档倍率
      var lm = (mountain && mountain.levelMul) ? mountain.levelMul : 1;
      return kidsDiffMul(k) / lm;
    }
    return base;
  }
  // 儿童版路线步数：只按山峰海拔分档（稳步攀登恰好走完）——
  // 3000 米以下 7 步、4000 米以下 8 步、5000 米以下 10 步、6000 米以下 12 步、7000 米以下 14 步、8000 米以下 16 步、8000 米以上 18 步
  function kidsTargetSteps(mountain) {
    var m = mountain || (typeof current !== 'undefined' ? current : null);
    var alt = (m && m.altTop !== undefined) ? m.altTop : 575;
    if (alt < 3000) return 7;
    if (alt < 4000) return 8;
    if (alt < 5000) return 10;
    if (alt < 6000) return 12;
    if (alt < 7000) return 14;
    if (alt < 8000) return 16;
    return 18;
  }
  // 每步进度倍率 = 100 / (稳步每步进度 9 × 目标步数)：稳步恰好目标步数登顶；单步体力 / 水分 / 耗时同倍率放大缩小，全程总预算不变
  function kidsProgressMul() {
    if (!kidsModeOn()) return 1;
    var base = (PACES && PACES.steady && PACES.steady.progress) || 9;
    // ×(1+1e-9) 消除浮点累加误差：走满目标步数时进度恰好 ≥100（少一步仍差 5%–14%，不会提前登顶）
    return (100 / (base * kidsTargetSteps())) * (1 + 1e-9);
  }
  // 儿童版：前 2 座山默认只能选简单；登顶 2 座山后开放简单 / 中等 / 地狱
  function kidsModeOn() {
    return typeof document !== 'undefined' && document.body && document.body.classList.contains('kids');
  }
  function allowedDifficulties(mountain) {
    if (kidsModeOn()) {
      var S2 = global.XS_STATE;
      var total = (S2 && S2.loadTotalSummits) ? S2.loadTotalSummits() : 0;
      if (total < 2) return [DIFFICULTIES[0]];
      return DIFFICULTIES.slice();
    }
    var alt = mountain ? (mountain.altTop || 0) : 0;
    if (alt >= 6000) return [DIFFICULTIES[2]];
    if (alt >= 5000) return [DIFFICULTIES[1], DIFFICULTIES[2]];
    return DIFFICULTIES.slice();
  }
  // 高海拔进山费（登顶一次 +1 金币）：≥5000 m 需 5 金币，≥6000 m 需 6 金币，≥7000 m 需 7 金币，≥8000 m 需 8 金币
  function coinFeeFor(mountain) {
    var alt = mountain ? (mountain.altTop || 0) : 0;
    if (alt >= 8000) return 8;
    if (alt >= 7000) return 7;
    if (alt >= 6000) return 6;
    if (alt >= 5000) return 5;
    return 0;
  }
  // 是否为雪山（可触发暴风雪 / 雪崩）
  function isSnowMountain(mountain) {
    if (!mountain) return false;
    if (mountain.snowZone) return true;
    if ((mountain.altTop || 0) >= 3500) return true;
    return !!(mountain.terrain && (mountain.terrain.snow || 0) >= 0.45);
  }

  var SUPPLIES = [
    { id: 'water',   key: '1', icon: '💧', name: '饮用水',   effect: '水分 +30',     desc: '补水，缓解口渴' },
    { id: 'snack',   key: '2', icon: '🍫', name: '能量棒',   effect: '体力 +26',     desc: '快速补充攀登体力' },
    { id: 'tea',     key: '3', icon: '🍵', name: '热姜茶',   effect: '体力 +12 兴致 +14', desc: '驱寒提神，山风天尤佳' },
    { id: 'bandage', key: '4', icon: '🩹', name: '创可贴',   effect: '体力 +10 解除扭伤', desc: '处理擦伤与脚踝扭伤' }
  ];

  var KITS = [
    {
      id: 'light', name: '轻装速登', icon: '🎒', tag: '灵活 · 低容错',
      desc: '双杖 + 500ml 水，负重最轻，体力消耗 -12%，补给最少。',
      staminaMul: 0.88, timeMul: 0.92,
      supplies: { water: 2, snack: 1, tea: 0, bandage: 0 },
      startStats: { stamina: 100, water: 88, morale: 100 }
    },
    {
      id: 'balanced', name: '稳妥登山', icon: '🥾', tag: '均衡 · 推荐',
      desc: '登山杖 + 防风外套 + 足量水与干粮，攻守兼备。',
      staminaMul: 1.0, timeMul: 1.0,
      supplies: { water: 3, snack: 2, tea: 1, bandage: 1 },
      startStats: { stamina: 100, water: 100, morale: 100 }
    },
    {
      id: 'heavy', name: '重装周全', icon: '🧗', tag: '容错高 · 较慢',
      desc: '雨衣、护膝、急救包一应俱全，但负重使体力消耗 +10%、耗时 +8%。',
      staminaMul: 1.10, timeMul: 1.08,
      supplies: { water: 4, snack: 3, tea: 2, bandage: 2 },
      startStats: { stamina: 100, water: 100, morale: 100 }
    }
  ];

  var WEATHERS = {
    sunny: {
      name: '晴朗', icon: '☀', stamina: 0.92, water: 1.18, time: 0.95, morale: 2,
      note: '秋阳和煦，注意补水'
    },
    cloudy: {
      name: '多云', icon: '⛅', stamina: 1.0, water: 1.0, time: 1.0, morale: 1,
      note: '凉爽舒适，适合攀登'
    },
    windy: {
      name: '山风', icon: '🌬', stamina: 1.16, water: 1.02, time: 1.06, morale: -2,
      note: '山脊阵风，体感偏冷'
    },
    fog: {
      name: '山雾', icon: '🌫', stamina: 1.05, water: 0.9, time: 1.2, morale: -2,
      note: '能见度下降，留意路标'
    },
    rain: {
      name: '秋雨', icon: '🌧', stamina: 1.28, water: 0.82, time: 1.18, morale: -4,
      note: '石阶湿滑，谨防滑倒'
    }
  };

  var WEATHER_POOL = ['sunny', 'sunny', 'cloudy', 'cloudy', 'windy', 'fog', 'rain'];

  // 通用路线分岔：没有专属分岔的山峰自动套用，并按山名本地化
  var GENERIC_FORKS = {
    '34': {
      title: '山间岔路', icon: '🧭',
      desc: '走到 %M% 的岔口：左边是平缓盘山道，右边是山友常走的碎石近道。',
      choices: [
        { label: '走平缓盘山道', hint: '进度 +4 · 体力 -6 · 兴致 +2',
          effects: { progress: 4, stamina: -6, morale: 2 }, log: '顺着盘山道慢慢绕行，视野开阔，脚下也稳。' },
        { label: '抄碎石近道', hint: '进度 +9 · 体力 -14 · 有扭伤风险',
          effects: { progress: 9, stamina: -14 }, riskSlip: 0.20, log: '踩着碎石直切上坡，省了路程却费了腿脚。' }
      ]
    },
    '70': {
      title: '冲顶前的抉择', icon: '⛰️',
      desc: '%M% 顶段风更急了，是在背风处调整呼吸，还是趁天色尚早一鼓作气？',
      choices: [
        { label: '背风处调整', hint: '体力 +10 · 水分 -4 · 耗时 +12 分钟',
          effects: { stamina: 10, water: -4, minutes: 12, morale: 3 }, log: '在背风的岩壁下缓了口气，重新系紧鞋带。' },
        { label: '趁势冲顶', hint: '进度 +8 · 体力 -16 · 兴致 +4',
          effects: { progress: 8, stamina: -16, morale: 4 }, log: '咬牙迎着山风往上登，离峰顶又近了一截。' }
      ]
    }
  };

  // 路线分岔、补给站、索道与洗手间由当前山峰提供
  var FORKS = {};
  var SAFE_HOUSES = [];
  var CABLEWAYS = [];
  var RESTROOMS = [];

  // 随机事件模板：effects 支持 stamina / water / morale / merit / minutes / progress / supply / status / clearStatus
  var EVENTS_RAW = [
    {
      id: 'maple_photo', icon: '📷', title: '红叶打卡点', weight: 10, autumnOnly: true,
      desc: '一株火红的黄栌立在石阶旁，游人排着队等合影。同行的阿姨热情地招呼你帮忙拍一张。',
      when: { minProgress: 8, maxProgress: 65 },
      choices: [
        { label: '帮忙拍照', hint: '体力 -4 · 文明值 +5 · 兴致 +6', effects: { stamina: -4, merit: 5, morale: 6, minutes: 6 }, log: '替阿姨拍好红叶合影，换来一句道谢与一块巧克力。', supply: { snack: 1 } },
        { label: '稍作停留自己赏景', hint: '兴致 +8 · 耗时 +8 分钟', effects: { morale: 8, minutes: 8 }, log: '站在黄栌下看了会儿红叶，心也静了下来。' },
        { label: '赶路要紧', hint: '进度 +3 · 兴致 -3', effects: { progress: 3, morale: -3 }, log: '错过这株红叶，继续向上赶路。' }
      ]
    },
    {
      id: 'squirrel', icon: '🐿', title: '松鼠抢零食', weight: 9,
      desc: '一只肥硕的松鼠蹲在护栏上，盯着你背包侧袋里的能量棒，跃跃欲试。',
      when: { minProgress: 10, maxProgress: 80 },
      choices: [
        { label: '收好背包继续走', hint: '无消耗 · 文明值 +2', effects: { merit: 2 }, log: '把干粮塞进内袋，松鼠悻悻地窜上松枝。' },
        { label: '分它一小块', hint: '能量棒 -1 · 兴致 +10 · 文明值 +4', effects: { supply: { snack: -1 }, morale: 10, merit: 4, minutes: 3 }, log: '掰了一小块递过去，松鼠抱着跑了，逗得旁人直笑。' }
      ]
    },
    {
      id: 'sausage', icon: '🌭', title: '山腰烤肠摊', weight: 8,
      desc: '石阶转角飘来炭火香，小摊上写着「%M%烤肠，登顶补给」。队伍不长，但钱包和热量都得掂量。',
      when: { minProgress: 20, maxProgress: 85 },
      choices: [
        { label: '买一根热烤肠', hint: '体力 +18 · 兴致 +8 · 耗时 +10 分钟', effects: { stamina: 18, morale: 8, minutes: 10 }, log: '一根热烤肠下肚，登顶的底气回来不少。' },
        { label: '只买瓶水', hint: '水分 +22 · 耗时 +4 分钟', effects: { water: 22, minutes: 4 }, log: '在摊前补了瓶水，稍作停歇便继续上路。' },
        { label: '不为所动', hint: '进度 +2 · 体力 -2', effects: { progress: 2, stamina: -2 }, log: '路过烤肠摊，忍住香气继续爬坡。' }
      ]
    },
    {
      id: 'slippery', icon: '🪨', title: '湿滑石阶', weight: 10,
      desc: '背阴处的石阶覆着一层薄苔与落叶，脚下一滑，险些失去平衡。',
      when: { minProgress: 25, maxProgress: 95, weather: ['rain', 'fog'] },
      choices: [
        { label: '扶稳护栏慢慢通过', hint: '体力 -6 · 耗时 +8 分钟', effects: { stamina: -6, minutes: 8 }, log: '抓紧护栏，一寸一寸挪过湿滑路段。' },
        { label: '加快步子冲过去', hint: '进度 +5 · 扭伤风险 45%', effects: { progress: 5, riskSlip: 0.45 }, log: '企图快步冲过，脚下却打了个趔趄。' }
      ]
    },
    {
      id: 'gust', icon: '🌬', title: '山脊阵风', weight: 9, autumnOnly: true,
      desc: '一阵狂风卷着红叶扑面而来，帽子几乎被吹走，体感温度骤降。',
      when: { minProgress: 45, maxProgress: 100, weather: ['windy', 'rain', 'cloudy'] },
      choices: [
        { label: '背风处整理衣领', hint: '体力 +6 · 兴致 +4 · 耗时 +9 分钟', effects: { stamina: 6, morale: 4, minutes: 9 }, log: '躲在岩壁背风侧缓了口气，重新扣紧外套。' },
        { label: '顶风继续攀登', hint: '进度 +6 · 体力 -14 · 水分 -5', effects: { progress: 6, stamina: -14, water: -5 }, log: '压低身子顶着风往前挪，脸上的风像小刀。' }
      ]
    },
    {
      id: 'hiker_help', icon: '🤝', title: '山友求助', weight: 8,
      desc: '前方一位登山者坐在台阶上喘气，脸色发白，问能不能匀一点水，或帮忙拎一段包。',
      when: { minProgress: 18, maxProgress: 88 },
      choices: [
        { label: '分他半瓶水并陪走一段', hint: '水分 -14 · 体力 -8 · 文明值 +10', effects: { water: -14, stamina: -8, merit: 10, morale: 5, minutes: 8 }, log: '把水递给山友，陪他慢慢挪到下一处凉亭。' },
        { label: '指路后自行先行', hint: '文明值 +2 · 耗时 +2 分钟', effects: { merit: 2, minutes: 2 }, log: '指了指前方休息亭的方向，继续自己的节奏。' }
      ]
    },
    {
      id: 'ranger', icon: '🛡', title: '护林员提醒', weight: 7,
      desc: '护林员在路口检查防火与路线，顺手递来一张手绘的%M%登山导图。',
      when: { minProgress: 5, maxProgress: 70 },
      choices: [
        { label: '认真听取并收好导图', hint: '兴致 +6 · 文明值 +5 · 耗时 +5 分钟', effects: { morale: 6, merit: 5, minutes: 5 }, log: '记下护林员叮嘱的防火与下撤要点。' },
        { label: '道谢后快速通过', hint: '进度 +3', effects: { progress: 3 }, log: '道了声谢，按自己的计划继续上行。' }
      ]
    },
    {
      id: 'fog_sign', icon: '🧭', title: '雾中岔路', weight: 8,
      desc: '山雾忽然浓了起来，路旁的指示牌被水汽糊住，隐约能看见两条上坡的石阶。',
      when: { minProgress: 40, maxProgress: 92, weather: ['fog', 'rain'] },
      choices: [
        { label: '停下来辨认路标', hint: '体力 +4 · 耗时 +12 分钟 · 文明值 +3', effects: { stamina: 4, minutes: 12, merit: 3 }, log: '等雾稍散，对照石阶方向与路标确认了主路。' },
        { label: '凭直觉选一条', hint: '可能省时，也可能绕远',
          effects: { riskLost: 0.5 }, log: '凭直觉拐进一条石阶，运气好坏只能等会儿见分晓。' }
      ]
    },
    {
      id: 'lost_item', icon: '🎒', title: '遗失的保温杯', weight: 7,
      desc: '石凳上落着一只印着「%M%」字样的保温杯，里面还有温热的姜茶，四下不见失主。',
      when: { minProgress: 22, maxProgress: 80 },
      choices: [
        { label: '交到附近服务点', hint: '文明值 +12 · 兴致 +5 · 耗时 +10 分钟', effects: { merit: 12, morale: 5, minutes: 10 }, log: '把保温杯送到服务点，登记好失物招领。' },
        { label: '喝掉姜茶留在原地', hint: '体力 +14 · 兴致 +5 · 文明值 -6', effects: { stamina: 14, morale: 5, merit: -6 }, log: '说了声抱歉，借着温热姜茶暖了暖身。' }
      ]
    },
    {
      id: 'cableway', icon: '🚡', title: '索道站的抉择', weight: 6,
      // 仅原 4 座真实索道山保留该随机事件，保持三档难度标定的事件池不变（其余山仍可主动乘缆车）
      only: ['xiangshan', 'yunmengshan', 'badaling', 'mutianyu'],
      desc: '路过索道下站，工作人员说排队约 40 分钟即可直达山顶附近，但攀登的乐趣也就此跳过。',
      when: { minProgress: 30, maxProgress: 72 },
      choices: [
        { label: '继续用自己的双脚登顶', hint: '兴致 +10 · 文明值 +4', effects: { morale: 10, merit: 4 }, log: '摆摆手继续往上，把脚印留在石阶上。' },
        { label: '坐索道轻松上山', hint: '进度 +28 · 体力 +20 · 耗时 +40 分钟 · 兴致 -20', effects: { progress: 28, stamina: 20, minutes: 40, morale: -20 }, log: '坐上索道凌空而过，省了力气，却少了爬坡的痛快。' }
      ]
    },
    {
      id: 'rest_pavilion', icon: '⛺', title: '半山凉亭', weight: 9,
      desc: '一座飞檐凉亭藏在两株古松之间，石桌上刻着棋局，风从这里穿过去格外凉爽。',
      when: { minProgress: 15, maxProgress: 90 },
      choices: [
        { label: '坐下歇够再走', hint: '体力 +22 · 水分 -6 · 耗时 +22 分钟', effects: { stamina: 22, water: -6, minutes: 22, morale: 4 }, log: '在凉亭里歇了半刻钟，腿脚重新轻快起来。' },
        { label: '只短暂补水', hint: '体力 +8 · 水分 -2 · 耗时 +6 分钟', effects: { stamina: 8, water: -2, minutes: 6 }, log: '站在亭边喝了口水，随即继续赶路。' }
      ]
    },
    {
      id: 'illustration', icon: '🏯', title: '「鬼见愁」石刻', weight: 7, only: ['xiangshan'],
      desc: '路边石壁上刻着「鬼见愁」三个字，几个刚下山的游客笑着安慰你：只剩最后一段了。',
      when: { minProgress: 76, maxProgress: 98 },
      choices: [
        { label: '合影留念再冲顶', hint: '兴致 +12 · 体力 +6 · 耗时 +7 分钟', effects: { morale: 12, stamina: 6, minutes: 7 }, log: '在石刻前拍了张照，心里默念：最后一段，上！' },
        { label: '一鼓作气登顶', hint: '进度 +7 · 体力 -10', effects: { progress: 7, stamina: -10 }, log: '攒了口气，绕过石刻直奔峰顶。' }
      ]
    },
    {
      id: 'thirst', icon: '🥵', title: '口干舌燥', weight: 8,
      desc: '连续爬了几段石阶，汗水顺着额角往下淌，水壶已经晃起来发空。',
      when: { minProgress: 30, maxProgress: 95 },
      choices: [
        { label: '立刻补水', hint: '水分 -8 · 体力 +4 · 耗时 +4 分钟', effects: { water: -8, stamina: 4, minutes: 4 }, log: '仰头灌了几口水，喉咙终于不那么发紧。' },
        { label: '再忍到下一处水源', hint: '进度 +5 · 水分 -14 · 体力 -8', effects: { progress: 5, water: -14, stamina: -8 }, log: '咬牙多撑了一段，嘴唇开始起皮。' }
      ]
    },
    {
      id: 'stranger', icon: '🗺', title: '同路的老登山客', weight: 8,
      desc: '一位常来%M%的大爷与你并肩走了几步，指着山脊讲起早年间%M%的老故事。',
      when: { minProgress: 10, maxProgress: 75 },
      choices: [
        { label: '边走边聊', hint: '兴致 +10 · 体力 -3 · 耗时 +8 分钟', effects: { morale: 10, stamina: -3, minutes: 8 }, log: '听大爷讲完一段旧事，连石阶都显得没那么长。' },
        { label: '点头致意继续赶路', hint: '进度 +3', effects: { progress: 3 }, log: '笑着道别，按自己的步频继续攀登。' }
      ]
    },
    {
      id: 'leaf_storm', icon: '🍁', title: '红叶旋风', weight: 8, autumnOnly: true,
      desc: '一阵风把满坡黄栌叶卷上半空，漫天红叶扑在脸上，视野一时全是秋色。',
      when: { minProgress: 35, maxProgress: 100, weather: ['sunny', 'windy', 'cloudy'] },
      choices: [
        { label: '驻足看一会儿', hint: '兴致 +14 · 耗时 +6 分钟', effects: { morale: 14, minutes: 6 }, log: '站在石阶上看了场红叶雨，觉得这一趟值了。' },
        { label: '护住眼睛快步通过', hint: '进度 +4 · 体力 -5', effects: { progress: 4, stamina: -5 }, log: '抬手挡住飞叶，快步穿出这片叶浪。' }
      ]
    },
    {
      id: 'cramp', icon: '🦵', title: '小腿抽筋', weight: 7,
      desc: '坡度陡然变急，小腿猛地一紧，不得不在台阶边停下拉伸。',
      when: { minProgress: 50, maxProgress: 96 },
      choices: [
        { label: '停下拉伸并补充体力', hint: '体力 +6 · 耗时 +14 分钟 · 可能解除扭伤', effects: { stamina: 6, minutes: 14, clearStatus: true }, log: '扶着栏杆慢慢拉伸，紧绷的肌肉终于松开。' },
        { label: '揉两下硬撑上去', hint: '进度 +5 · 体力 -14 · 扭伤风险 30%', effects: { progress: 5, stamina: -14, riskSlip: 0.3 }, log: '咬牙揉了两下继续爬，之后每步都得留神。' }
      ]
    },
    {
      id: 'summit_stele', icon: '🪨', title: '峰顶摩崖石刻', weight: 7, except: ['xiangshan'],
      desc: '路边石壁上留着前人的题刻，几个刚下山的游客笑着朝你挥手：只剩最后一段了。',
      when: { minProgress: 76, maxProgress: 98 },
      choices: [
        { label: '合影留念再冲顶', hint: '兴致 +12 · 体力 +6 · 耗时 +7 分钟', effects: { morale: 12, stamina: 6, minutes: 7 }, log: '在石刻前拍了张照，心里默念：最后一段，上！' },
        { label: '一鼓作气登顶', hint: '进度 +7 · 体力 -10', effects: { progress: 7, stamina: -10 }, log: '攒了口气，绕过石刻直奔峰顶。' }
      ]
    }
  ];

  var EVENTS = [];

  function localize(text, name) {
    return String(text || '').replace(/%M%/g, name);
  }

  function buildEvents(mountain) {
    var name = mountain ? mountain.name : '香山';
    var cw0 = mountain && mountain.cableways && mountain.cableways[0];
    var hasAutumn = !!(mountain && (mountain.theme === 'autumn' || (mountain.terrain && mountain.terrain.theme === 'autumn')));
    var snowMtn = isSnowMountain(mountain);
    return EVENTS_RAW.filter(function (ev) {
      if (ev.only && ev.only.indexOf(mountain.id) < 0) return false;
      if (ev.except && ev.except.indexOf(mountain.id) >= 0) return false;
      // 红叶类事件只属于现实中以红叶闻名的山（香山等秋色主题山），雪山与普通林区不会出现红叶
      if (ev.autumnOnly && !hasAutumn) return false;
      // 只有真正有客运索道的山场才会遇到「索道站的抉择」
      if (ev.id === 'cableway' && !cw0) return false;
      return true;
    }).map(function (ev) {
      var copy = Object.assign({}, ev);
      if (copy.id === 'cableway' && cw0) {
        copy.title = cw0.name + '的抉择';
        copy.desc = '路过「' + cw0.name + '」下站：' + cw0.note + '。工作人员说排队即可直达山顶附近，但攀登的乐趣也就此跳过。';
      }
      copy.desc = localize(copy.desc, name);
      copy.choices = (copy.choices || []).map(function (c) {
        var c2 = Object.assign({}, c);
        c2.log = localize(c2.log, name);
        return c2;
      });
      return copy;
    });
  }

  function setMountain(id) {
    current = M ? M.byId(id) : current;
    // 所有山路线距离为原来的 50%：时限随山长度按 CONFIG.lengthMul 同步缩放（08:00 出发，原 23:00 清场 → 15:30）
    var lenMul = CONFIG.lengthMul || 1;
    CONFIG.closeMinute = CONFIG.startHour * 60 + Math.round(450 * lenMul);
    ROUTE = current.landmarks.map(function (n) {
      return { progress: n.p, name: n.name, alt: n.alt, altitude: n.alt, grade: n.grade, scene: n.scene,
        intro: n.intro, voice: n.voice, icon: n.icon, type: n.type };
    });
    SAFE_HOUSES = (current.stations || []).map(function (h, i) {
      var st = Object.assign({ id: current.id + '_st' + i }, h);
      if (st.progress === undefined) st.progress = st.p;
      return st;
    });
    var generic = {};
    Object.keys(GENERIC_FORKS).forEach(function (k) {
      if (current.forks && current.forks[k]) return;
      var f = GENERIC_FORKS[k];
      var copy = Object.assign({}, f);
      copy.desc = localize(f.desc, current.name);
      copy.choices = f.choices.map(function (c) {
        var c2 = Object.assign({}, c);
        c2.log = localize(c2.log, current.name);
        return c2;
      });
      generic[k] = copy;
    });
    CABLEWAYS = current.cableways || [];
    RESTROOMS = current.restrooms || [];
    FORKS = Object.assign({}, generic, current.forks || {});
    EVENTS = buildEvents(current);
    CONFIG.storageKey = storageKeyFor(current.id);
    if (global.XS_DATA) {
      global.XS_DATA.ROUTE = ROUTE;
      global.XS_DATA.SAFE_HOUSES = SAFE_HOUSES;
      global.XS_DATA.CABLEWAYS = CABLEWAYS;
      global.XS_DATA.RESTROOMS = RESTROOMS;
      global.XS_DATA.FORKS = FORKS;
      global.XS_DATA.EVENTS = EVENTS;
      global.XS_DATA.CONFIG = CONFIG;
    }
    return current;
  }

  setMountain('xiangshan');

  // 四类突发灾害：触发后持续若干步，进入安全屋可立即解除
  var DISASTERS = [
    {
      id: 'lightning', name: '雷电交加', icon: '⚡', persist: 2, minProgress: 22, weight: 10,
      desc: '闷雷在山谷间滚过，一道闪电劈亮了前方山脊，金属登山杖开始发麻。',
      perStep: { stamina: -7, morale: -4, minutes: 5 },
      choices: [
        { label: '放下登山杖，撤到低洼背风处', hint: '体力 -10 · 进度 -2 · 耗时 +10 · 稳妥',
          effects: { stamina: -10, progress: -2, minutes: 10, merit: 3 },
          log: '立刻远离山脊和高树，蹲在低洼处等这阵雷过去。' },
        { label: '快步进安全屋躲避', hint: '需处在安全屋附近 · 解除灾害并恢复体力',
          preferSafeHouse: true,
          effects: { stamina: -4, minutes: 6, merit: 4 },
          log: '循着屋檐灯光冲进安全屋，把雷声关在门外。' },
        { label: '咬牙沿开阔山脊冲过去', hint: '⚠ 错误操作：开阔山脊遭直击雷，直接失败',
          effects: { progress: 5, stamina: -22, riskInjury: 0.50 }, fatal: 'lightning_strike',
          log: '在闪电间隙一路快跑，一道落地雷劈亮了整条山脊。' }
      ]
    },
    {
      id: 'blizzard', name: '暴风雪', icon: '❄', persist: 3, minProgress: 38, weight: 9, snowOnly: true,
      desc: '山腰忽然卷起白毛风，雪粒横着打在脸上，石阶与护栏眨眼间覆上一层白。',
      perStep: { stamina: -9, water: -4, morale: -5, minutes: 8 },
      choices: [
        { label: '躲进安全屋烤火等风停', hint: '需处在安全屋附近 · 立即解除灾害',
          preferSafeHouse: true,
          effects: { stamina: 6, morale: 8, minutes: 14, merit: 3 },
          log: '推门进屋，炉火把冻僵的手指一点点暖了回来。' },
        { label: '裹紧外套顶风慢行', hint: '⚠ 错误操作：白毛风失温，直接失败',
          effects: { stamina: -14, water: -6, morale: -6, minutes: 12 }, fatal: 'hypothermia',
          log: '把帽檐压低顶着白毛风硬闯，体温迅速被风雪抽干。' },
        { label: '原地抱团等待风势减弱', hint: '体力 +5 · 耗时 +26 分钟',
          effects: { stamina: 5, minutes: 26, merit: 1 },
          log: '靠在岩壁背风处等了半阵，风雪终于稍缓。' }
      ]
    },
    {
      id: 'earthquake', name: '山体震动', icon: '🌋', persist: 2, minProgress: 18, weight: 8,
      desc: '脚下的石阶猛地一颤，崖壁传来碎石滚落的闷响，尘土沿着古道扑下来。',
      perStep: { stamina: -5, morale: -4, minutes: 4 },
      choices: [
        { label: '迅速离开崖壁，撤到开阔石台', hint: '进度 -3 · 体力 -8 · 耗时 +10 · 较安全',
          effects: { progress: -3, stamina: -8, minutes: 10, merit: 4 },
          log: '避开落石区，退到开阔石台等余震过去。' },
        { label: '进安全屋暂避落石', hint: '需处在安全屋附近 · 解除灾害',
          preferSafeHouse: true,
          effects: { stamina: -3, minutes: 8, merit: 4 },
          log: '闪身进屋，屋梁轻响了几下，碎石被挡在了外面。' },
        { label: '护住头部快速穿过碎石坡', hint: '⚠ 错误操作：余震落石，直接失败',
          effects: { progress: 6, stamina: -15, riskInjury: 0.55 }, fatal: 'rockfall',
          log: '低头冲进碎石坡，余震震松的岩块应声滚落。' }
      ]
    },
    {
      id: 'downpour', name: '暴雨倾盆', icon: '⛈', persist: 3, minProgress: 12, weight: 11,
      desc: '乌云压低了整片山脊，豆大的雨点砸得石阶噼啪作响，排水沟里已经泛起浑水。',
      perStep: { stamina: -6, water: -2, morale: -3, minutes: 6 },
      choices: [
        { label: '穿好雨衣扶栏慢行', hint: '体力 -10 · 水分 -4 · 耗时 +10 · 稳步通过',
          effects: { stamina: -10, water: -4, minutes: 10, merit: 2 },
          log: '拉紧雨衣帽绳，扶着护栏小心避开积水石阶。' },
        { label: '就近进安全屋避雨', hint: '需处在安全屋附近 · 解除灾害并恢复',
          preferSafeHouse: true,
          effects: { stamina: 8, morale: 6, minutes: 12, merit: 3 },
          log: '进屋拧干袖口，听着窗外雨声歇了口气。' },
        { label: '冒雨赶路抢时间', hint: '⚠ 错误操作：山洪与湿滑陡阶，直接失败',
          effects: { progress: 7, stamina: -18, riskSlip: 0.50 }, fatal: 'flash_flood',
          log: '冒雨沿排水沟急行，浑水夹着碎石猛地冲下山谷。' }
      ]
    },
    {
      id: 'gale', name: '暴风来袭', icon: '🌪', persist: 2, minProgress: 15, weight: 9,
      desc: '山脊上忽然刮起暴风，松涛像潮水一样压过来，落叶与砂石横着抽在脸上，人几乎站不稳脚跟。',
      perStep: { stamina: -7, water: -3, morale: -4, minutes: 5 },
      choices: [
        { label: '压低重心，抓住护栏背风慢行', hint: '体力 -8 · 进度 -2 · 耗时 +8 · 稳妥',
          effects: { stamina: -8, progress: -2, minutes: 8, morale: 2, merit: 2 },
          log: '缩低身子抓住护栏，等最猛的一阵风过去再挪步。' },
        { label: '就近进补给站躲避暴风', hint: '需处在安全屋附近 · 解除灾害',
          preferSafeHouse: true,
          effects: { stamina: -3, minutes: 6, merit: 3 },
          log: '侧身顶到屋檐下，推门进屋把呼啸的暴风关在门外。' },
        { label: '迎风硬冲过风口', hint: '⚠ 错误操作：暴风卷落山道，直接失败',
          effects: { progress: 6, stamina: -16, riskInjury: 0.50 }, fatal: 'gale_blown',
          log: '迎风直起身猛冲，一阵横风把人掀离石阶，滚落山道。' }
      ]
    },
    {
      id: 'avalanche', name: '雪崩', icon: '🏔️', persist: 2, minProgress: 30, weight: 9, snowOnly: true,
      desc: '头顶雪坡传来一声闷响，成片积雪像白色巨浪一样倾泻而下，气浪卷起漫天雪雾，脚下的雪面开始颤动。',
      perStep: { stamina: -10, water: -5, morale: -6, minutes: 9 },
      choices: [
        { label: '立刻向侧方横切，躲到岩石后', hint: '体力 -12 · 进度 -3 · 耗时 +10 · 较安全',
          effects: { stamina: -12, progress: -3, minutes: 10, merit: 3 },
          log: '迅速横切离开雪崩路径，缩在岩石背后，雪浪轰隆着从身旁冲下。' },
        { label: '冲进就近补给站躲避雪崩', hint: '需处在安全屋附近 · 解除灾害',
          preferSafeHouse: true,
          effects: { stamina: -4, minutes: 6, merit: 4 },
          log: '砸开营地门帘冲进补给站，雪雾拍打着篷布，里面炉火还亮着。' },
        { label: '继续沿雪坡硬闯过去', hint: '⚠ 错误操作：被雪崩掩埋，直接失败',
          effects: { progress: 5, stamina: -20, morale: -8 }, fatal: 'avalanche_buried',
          log: '硬着头皮沿雪坡上冲，整面雪坡轰然垮下，瞬间被白色雪浪吞没。' }
      ]
    }
  ];

  global.XS_DATA = {
    CONFIG: CONFIG,
    ROUTE: ROUTE,
    GRADE_TEXT: GRADE_TEXT,
    PACES: PACES,
    DIFFICULTIES: DIFFICULTIES,
    DIFF_MUL: DIFF_MUL,
    kidsProgressMul: kidsProgressMul,
    kidsTargetSteps: kidsTargetSteps,
    kidsModeOn: kidsModeOn,
    KIDS_DIFF: KIDS_DIFF,
    kidsDiffMul: kidsDiffMul,
    difficultyById: difficultyById,
    diffFactor: diffFactor,
    allowedDifficulties: allowedDifficulties,
    coinFeeFor: coinFeeFor,
    isSnowMountain: isSnowMountain,
    SUPPLIES: SUPPLIES,
    KITS: KITS,
    WEATHERS: WEATHERS,
    WEATHER_POOL: WEATHER_POOL,
    FORKS: FORKS,
    EVENTS: EVENTS,
    SAFE_HOUSES: SAFE_HOUSES,
    CABLEWAYS: CABLEWAYS,
    RESTROOMS: RESTROOMS,
    DISASTERS: DISASTERS,
    setMountain: setMountain,
    current: function () { return current; },
    storageKeyFor: storageKeyFor,
    MOUNTAINS: M ? M.LIST : []
  };
})(window);
