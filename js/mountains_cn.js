/* 中国名山 — 三山五岳专区（8 座独立详细路线）与全国 31 省名山（每省 10 座，共 310 座自动生成完整路线）
   数据来源：各省自然资源/文旅部门公布的高程与常见名山榜单（按知名度整理，海拔为常用公开数据，仅供游戏体验参考）。 */
(function (global) {
  'use strict';

  var M = global.XS_MOUNTAINS;
  if (!M) return;

  // ===================== 通用工具 =====================
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function round1(v) { return Math.round(v * 10) / 10; }
  function summitNameOf(name) { return /[山峰顶岭尖]$/.test(name) ? name : name + '主峰'; }

  var TERRAINS = {
    alpine: { relief: 132, ridgeAmp: 16, rugged: 1.45, trees: 180, pine: 0.72, snow: 0.52, grass: 0.62, water: true, wall: false,
      low: 0x456345, mid: 0x7f8c56, high: 0xb8b9a2, rock: 0x8a8c84, skyTop: 0x2f6ea8, skyHorizon: 0xe4e8e5, theme: 'alpine' },
    forest: { relief: 112, ridgeAmp: 14, rugged: 1.18, trees: 320, pine: 0.55, snow: 0, grass: 0.35, water: true, wall: false,
      low: 0x35603c, mid: 0x4f7a3c, high: 0x6f7f4a, rock: 0x76796f, skyTop: 0x5286b8, skyHorizon: 0xdfe8dc, theme: 'autumn' },
    autumn: { relief: 98, ridgeAmp: 13, rugged: 1.0, trees: 340, pine: 0.42, snow: 0, grass: 0.08, water: false, wall: false,
      low: 0x3e5e43, mid: 0xb98a3b, high: 0xb44a2c, rock: 0x76786f, skyTop: 0x5d8fb5, skyHorizon: 0xe9dcc6, theme: 'autumn' },
    imperial: { relief: 84, ridgeAmp: 10, rugged: 0.85, trees: 300, pine: 0.5, snow: 0, grass: 0.16, water: false, wall: false,
      low: 0x3e6244, mid: 0x8c7a3e, high: 0x9a4a2c, rock: 0x7c7d72, skyTop: 0x5f8fbf, skyHorizon: 0xefe3cd, theme: 'imperial' }
  };
  function terrainOf(kind, seed) {
    var base = TERRAINS[kind] || TERRAINS.autumn;
    var t = {};
    Object.keys(base).forEach(function (k) { t[k] = base[k]; });
    // 每座山做小幅随机化，避免千山一面
    t.relief = base.relief + (seed % 5) * 4;
    t.ridgeAmp = base.ridgeAmp + (seed % 3);
    t.trees = base.trees + (seed % 4) * 15;
    return t;
  }

  var ICONS = ['🏔️', '⛰️', '🌄', '🗻', '🏞️', '🌲', '🌸', '🪨', '🌋', '🏯'];
  var CSS_COLORS = ['#4f87a8', '#6a8f4a', '#b0713a', '#8a6fb0', '#3f8f86', '#b05a5a', '#5a7fb0', '#a8863a', '#4f9a6a', '#9a5fa8'];
  var TAGS = ['登高望远', '云海日出', '森林氧吧', '奇峰怪石', '人文胜境', '避暑胜地', '赏花踏青', '观星露营', '古道徒步', '祈福名山'];
  var STATION_GIFTS = [
    { water: 1, snack: 1 }, { water: 1, tea: 1 }, { tea: 1, bandage: 1 },
    { water: 2, snack: 1 }, { snack: 1, bandage: 1 }, { water: 1, snack: 1, tea: 1 }
  ];

  // ===================== 通用生成器（8 景点 / 3 补给站 / 洗手间 / 缆车） =====================
  var LM_TPL = [
    { p: 0, label: '山门', type: 'gate', icon: '🏯', grade: 1, scene: '入口石碑与登山步道的起点', tail: '游客中心、导览图与登山登记处都设在这里，从山门正式踏上登山古道。', say: '山门到了，整理好装备，向山顶出发。' },
    { p: 14, label: '石阶古道', type: 'hall', icon: '🪨', grade: 2, scene: '青石台阶在林荫间一路向上', tail: '古道沿山脊缓缓抬升，两旁古树与山花相伴，是登山途中的第一段热身路程。', say: '石阶从这里开始变陡，控制好节奏。' },
    { p: 28, label: '半山亭', type: 'pavilion', icon: '🏮', grade: 2, scene: '半山腰的歇脚凉亭，山风穿堂而过', tail: '亭柱上系满登山者的祈愿牌，是歇脚补水、回望来路的好地方。', say: '半山亭到了，歇口气再往上。' },
    { p: 44, label: '溪谷栈道', type: 'cave', icon: '🌊', grade: 3, scene: '山泉绕石而流，栈道贴着岩壁延伸', tail: '溪水清冽，雨后水量更盛，石面湿滑处要扶稳护栏慢行。', say: '溪谷栈道，水声很凉快，小心脚下。' },
    { p: 58, label: '云海观景台', type: 'pavilion', icon: '☁️', grade: 3, scene: '开阔的观景平台，脚下云雾聚散', tail: '雨后初晴时最容易见到云海，远处群山像浮在浪上的岛屿。', say: '云海观景台，快看看脚下的云。' },
    { p: 72, label: '古刹遗址', type: 'temple', icon: '⛩️', grade: 4, scene: '山中古寺的钟声与残碑', tail: '古寺始建于数百年前，香火几经兴废，如今仍能在残碑与古柏间想象当年的格局。', say: '古刹遗址，钟声一响，整条山路都静了。' },
    { p: 86, label: '登顶石阶', type: 'villa', icon: '🪜', grade: 4, scene: '冲顶前最后一段长坡，石阶陡然拔高', tail: '这是冲顶前的最后补给点，坡陡风大，放慢脚步稳步上行。', say: '最后一道长坡，稳住，山顶就在前面。' },
    { p: 100, label: '主峰', type: 'summit', icon: '🏔️', grade: 5, scene: '山巅极目远眺，群山层叠', tail: '站在山巅，四野风光尽收眼底，所有的汗水与坚持都有了回答。', say: '登顶了！整片山川都在脚下。' }
  ];

  function makeStations(name, province, seed) {
    return [
      { p: 30, range: 6, name: name + '·山脚驿站', icon: '🏠', desc: province + name + '山脚的第一处补给站，热水、干粮与雨衣都有准备。', gift: Object.assign({}, STATION_GIFTS[seed % 6]) },
      { p: 56, range: 6, name: name + '·半山补给站', icon: '🏡', desc: '半山腰的护林驿站，可歇脚补给，也能躲避突来的风雨。', gift: Object.assign({}, STATION_GIFTS[(seed + 1) % 6]) },
      { p: 82, range: 6, name: name + '·冲顶前驿站', icon: '🏠', desc: '冲顶前最后一处补给与避险点，补齐体力再向主峰进发。', gift: Object.assign({}, STATION_GIFTS[(seed + 2) % 6]) }
    ];
  }
  function makeCableway(name, altTop, altStart, seed) {
    var type = seed % 2 === 0 ? 'cabin' : 'chair';
    var fromP = 18 + (seed % 5) * 2;   // 18% ~ 26%
    var toP = 84 + (seed % 5);         // 84% ~ 88%
    return {
      name: name + (type === 'cabin' ? '观光缆车' : '观光索道'), fromP: fromP, toP: toP,
      side: seed % 2 ? 1 : -1, type: type,
      lengthM: Math.round(500 + altTop * 0.9),
      climbM: Math.round(Math.max(60, (altTop - altStart) * 0.55)),
      minutes: clamp(Math.round(4 + altTop / 600), 4, 16),
      note: '游戏体验缆车：直达 ' + toP + '% 上站，省去最费腿的下半程（每局 20% 概率开放）'
    };
  }
  function makeRestrooms(mtn, stations) {
    var first = mtn.landmarks[0];
    var mid = stations[1] || stations[0];
    return [
      { p: 4, name: first.name + '游客中心洗手间', note: '入口游客中心旁，带无障碍与母婴设施' },
      { p: Math.max(20, mid.p - 3), name: mid.name + '旁洗手间', note: '半山补给点旁的生态洗手间，可洗手整理装备' }
    ];
  }

  // ===================== 三山五岳（8 座独立详细路线） =====================
  function buildSanyue(def) {
    var name = def.name;
    var altStart = def.altStart, altTop = def.altTop;
    var landmarks = def.spots.map(function (sp, i) {
      var p = [0, 14, 28, 44, 58, 72, 86, 100][i];
      var alt = Math.round(sp[1]);
      var lmName = i === 0 ? name + '·' + sp[0] : (i === 7 ? (sp[0] || summitNameOf(name)) : sp[0]);
      return {
        p: p, name: lmName, alt: alt, grade: sp[2], icon: sp[3], type: sp[4],
        scene: sp[5],
        intro: '「' + lmName + '」位于' + def.region + '的' + name + '约海拔 ' + alt + ' 米处。' + sp[5] + '，是' + name + '沿线最具代表性的景点之一。',
        voice: lmName + '到了，海拔 ' + alt + ' 米。' + sp[5] + '。'
      };
    });
    var stations = makeStations(name, def.region.split(' · ')[0], def.seed);
    var cw = makeCableway(name, altTop, altStart, def.seed);
    var mtn = {
      id: def.id, name: name, region: def.region, icon: def.icon, tag: def.tag, badge: def.badge,
      difficulty: def.difficulty, restLimit: def.restLimit, levelMul: def.levelMul,
      diffMul: def.diffMul || { easy: 0.715, hell: 1.295 },
      altStart: altStart, altTop: altTop, theme: def.theme,
      summary: def.summary, safety: def.safety, introVoice: def.introVoice, summitVoice: def.summitVoice, quote: def.quote,
      css: def.css,
      terrain: terrainOf(def.terrainKind || 'alpine', def.seed),
      landmarks: landmarks,
      stations: stations,
      forks: {},
      cableways: [cw],
      restrooms: makeRestrooms({ landmarks: landmarks }, stations),
      group: 'sanyue', province: def.province, special: '三山五岳'
    };
    return mtn;
  }

  var SANYUE_DEFS = [
    {
      id: 'sy_huangshan', name: '黄山', region: '安徽 · 黄山', province: '安徽', icon: '⛰️', tag: '三山之首', badge: '1864.8 m · 天下第一奇山',
      altStart: 600, altTop: 1864.8, theme: 'alpine', terrainKind: 'alpine', css: '#3f7ba8', difficulty: 4, restLimit: 4, levelMul: 0.814, diffMul: { easy: 0.802, hell: 1.207 }, seed: 1,
      summary: '黄山以奇松、怪石、云海、温泉、冬雪「五绝」闻名，主峰莲花峰海拔 1864.8 米，徐霞客曾叹「五岳归来不看山，黄山归来不看岳」。',
      safety: '黄山多雷暴与湿滑石阶，雷雨天请远离峰顶与迎客松等高地，听从景区预警与工作人员指引。',
      introVoice: '欢迎来到安徽黄山。从慈光阁起，经迎客松、光明顶，一路奇松怪石与云海相伴，目标海拔一千八百六十四点八米的莲花峰。',
      summitVoice: '你登上了黄山莲花峰！云海在脚下翻涌，奇松怪石尽收眼底，难怪古人说黄山归来不看岳。',
      quote: '「五岳归来不看山，黄山归来不看岳」——莲花峰上，云海正好。',
      spots: [
        ['南大门', 600, 1, '🏯', 'gate', '汤口镇登山起点，徽派白墙黛瓦'],
        ['慈光阁', 830, 2, '🏛', 'hall', '黄山南麓古寺，登山古道由此拾级而上'],
        ['半山寺', 1050, 2, '🏮', 'pavilion', '山腰小寺，可观天都峰与莲花峰'],
        ['迎客松', 1250, 3, '🌲', 'temple', '玉屏楼旁的千年名松，枝干如臂迎客'],
        ['玉屏楼', 1380, 3, '⛩️', 'temple', '玉屏峰上的观景楼，天都、莲花两峰在望'],
        ['光明顶', 1860, 4, '☁️', 'pavilion', '黄山第二高峰，视野开阔可望云海日出'],
        ['飞来石', 1650, 4, '🪨', 'cave', '立于崖边的巨石，传说自天外飞来'],
        ['莲花峰', 1864.8, 5, '🏔️', 'summit', '黄山最高峰，峰顶如莲花绽放']
      ]
    },
    {
      id: 'sy_lushan', name: '庐山', region: '江西 · 九江', province: '江西', icon: '🌄', tag: '三山之一', badge: '1473.4 m · 匡庐奇秀甲天下',
      altStart: 300, altTop: 1473.4, theme: 'forest', terrainKind: 'forest', css: '#4f8f6a', difficulty: 3, restLimit: 3, levelMul: 0.797, diffMul: { easy: 0.761, hell: 1.195 }, seed: 2,
      summary: '庐山北临长江、东偎鄱阳湖，以瀑布、云雾与别墅群著称，汉阳峰海拔 1473.4 米，自古有「匡庐奇秀甲天下」之誉。',
      safety: '庐山多雾多雨，锦绣谷与五老峰崖壁陡峭，雾中请勿越出步道，雷雨天远离峰顶。',
      introVoice: '欢迎来到江西庐山。从牯岭镇出发，穿过花径与锦绣谷，经五老峰与含鄱口，目标是海拔一千四百七十三点四米的汉阳峰。',
      summitVoice: '你登上了庐山汉阳峰！鄱阳湖的波光在天际闪烁，云雾从脚下流过，匡庐奇秀尽在眼前。',
      quote: '「不识庐山真面目，只缘身在此山中」——登上汉阳峰，方识庐山真面。',
      spots: [
        ['牯岭镇', 1160, 1, '🏡', 'gate', '云中山城，红瓦别墅藏在松林间'],
        ['如琴湖', 1160, 1, '🌊', 'pavilion', '形如提琴的湖面，晨雾里如镜'],
        ['花径', 1180, 2, '🌸', 'hall', '白居易题「花径」处，桃花与古亭相映'],
        ['锦绣谷', 1240, 3, '🪨', 'cave', '崖壁栈道穿行，谷中花木繁茂'],
        ['仙人洞', 1280, 3, '⛩️', 'cave', '悬崖天然石洞，吕洞宾修炼传说'],
        ['五老峰', 1350, 4, '🗻', 'pavilion', '五座并列山峰如五位老人并坐'],
        ['含鄱口', 1210, 4, '☁️', 'pavilion', '形如张口含住鄱阳湖，日出云海胜景'],
        ['汉阳峰', 1473.4, 5, '🏔️', 'summit', '庐山主峰，可远眺长江与鄱阳湖']
      ]
    },
    {
      id: 'sy_yandangshan', name: '雁荡山', region: '浙江 · 温州', province: '浙江', icon: '🗻', tag: '三山之一', badge: '1108 m · 东南第一山',
      altStart: 120, altTop: 1108, theme: 'alpine', terrainKind: 'forest', css: '#5a86b0', difficulty: 3, restLimit: 3, levelMul: 1.017, diffMul: { easy: 0.802, hell: 1.207 }, seed: 3,
      summary: '雁荡山以火山岩峰林、飞瀑与夜色灵峰闻名，素有「海上名山、寰中绝胜」「东南第一山」之称，主峰百岗尖海拔 1108 米。',
      safety: '雁荡山峰高崖陡，灵峰夜景与栈道处请勿攀爬护栏；雨后石阶湿滑，注意防滑。',
      introVoice: '欢迎来到浙江雁荡山。从灵峰出发，过灵岩与大龙湫瀑布，沿方洞栈道一路向上，目标海拔一千一百零八米的百岗尖。',
      summitVoice: '你登上了雁荡山百岗尖！奇峰在云雾间列队，大小龙湫的水声仿佛还在耳边。',
      quote: '「枕中云气千峰近，床底松声万壑哀」——雁荡之夜，峰峰皆画。',
      spots: [
        ['灵峰', 120, 1, '🏯', 'gate', '雁荡山东大门，奇峰夜色最著名'],
        ['灵岩', 230, 2, '🏛', 'hall', '古刹灵岩寺坐落于群峰环抱之中'],
        ['大龙湫', 320, 2, '🌊', 'cave', '落差近两百米的飞瀑，如白龙入潭'],
        ['方洞栈道', 450, 3, '🪜', 'cave', '贴着崖壁的悬空铁索栈道'],
        ['显胜门', 520, 3, '⛩️', 'temple', '两壁夹峙如门，谷中风声回荡'],
        ['仙桥', 680, 4, '🌉', 'pavilion', '天然石梁横跨深涧，传说仙人由此过'],
        ['雁湖岗', 880, 4, '☁️', 'pavilion', '山顶草甸与雁湖遗址，芦苇摇曳'],
        ['百岗尖', 1108, 5, '🏔️', 'summit', '雁荡山主峰，东海云涛尽收眼底']
      ]
    },
    {
      id: 'sy_taishan', name: '泰山', region: '山东 · 泰安', province: '山东', icon: '⛰️', tag: '五岳之首', badge: '1532.7 m · 五岳独尊',
      altStart: 200, altTop: 1532.7, theme: 'imperial', terrainKind: 'imperial', css: '#b0532f', difficulty: 4, restLimit: 4, levelMul: 0.756, diffMul: { easy: 0.748, hell: 1.207 }, seed: 4,
      summary: '泰山为五岳之首，历代帝王封禅之地，主峰玉皇顶海拔 1532.7 米，以旭日东升、晚霞夕照、黄河金带、云海玉盘四大奇观著称。',
      safety: '十八盘石阶陡峻，雨雪天需扶稳栏杆慢行；观日出请注意保暖，避免夜间单独攀爬陡段。',
      introVoice: '欢迎来到山东泰山。从红门宫出发，一路古柏石阶，过中天门与十八盘，直抵海拔一千五百三十二点七米的玉皇顶。',
      summitVoice: '你登上了泰山玉皇顶！五岳独尊的石刻就在眼前，云海在脚下铺展，天地辽阔。',
      quote: '「会当凌绝顶，一览众山小」——泰山之巅，五岳独尊。',
      spots: [
        ['红门宫', 250, 1, '🏯', 'gate', '泰山经典登山道起点，红墙古柏夹道'],
        ['中天门', 847, 2, '🏛', 'hall', '东西两路交汇处，盘山道与索道在此相会'],
        ['云步桥', 1000, 3, '🌉', 'pavilion', '石桥横跨深涧，瀑布从桥下飞泻'],
        ['十八盘', 1180, 4, '🪜', 'cave', '陡峻石阶层层叠叠，直上南天门'],
        ['南天门', 1460, 4, '⛩️', 'temple', '十八盘尽头，天街的门户'],
        ['天街', 1490, 3, '🏮', 'villa', '南天门内的街市，庙宇与商铺相连'],
        ['碧霞祠', 1510, 4, '⛩️', 'temple', '供奉泰山女神碧霞元君，香火千年不绝'],
        ['玉皇顶', 1532.7, 5, '🏔️', 'summit', '泰山之巅，可望日出、云海与黄河金带']
      ]
    },
    {
      id: 'sy_huashan', name: '华山', region: '陕西 · 渭南', province: '陕西', icon: '🗻', tag: '五岳之西', badge: '2154.9 m · 奇险天下第一山',
      altStart: 400, altTop: 2154.9, theme: 'alpine', terrainKind: 'alpine', css: '#7a6a56', difficulty: 5, restLimit: 5, levelMul: 0.772, diffMul: { easy: 0.788, hell: 1.228 }, seed: 5,
      summary: '华山为五岳之西，以「奇险天下第一山」闻名，主峰南峰（落雁峰）海拔 2154.9 米，长空栈道、鹞子翻身令人心惊。',
      safety: '华山千尺幢、百尺峡、苍龙岭等处极为险峻，务必抓紧铁链、不要在峭壁边停留拍照，大风雷雨时听从景区封闭指引。',
      introVoice: '欢迎来到陕西华山。从玉泉院出发，过回心石、千尺幢与苍龙岭，经金锁关直取海拔两千一百五十四点九米的南峰。',
      summitVoice: '你登上了华山南峰！脚下群峰如刀削斧劈，云海在悬崖下翻涌，奇险天下第一山名不虚传。',
      quote: '「只有天在上，更无山与齐」——华山之巅，手可摘星辰。',
      spots: [
        ['玉泉院', 400, 1, '🏯', 'gate', '华山北麓古道观，登山起点'],
        ['回心石', 650, 2, '🪨', 'cave', '巨石挡道，古人劝人量力而行的「回心」处'],
        ['千尺幢', 900, 4, '🪜', 'cave', '近三百级陡阶，近乎垂直地嵌在崖缝中'],
        ['百尺峡', 1050, 4, '🪨', 'cave', '两壁夹峙的险峡，石阶仅容一人'],
        ['北峰', 1614, 3, '🏮', 'pavilion', '云台峰，华山五峰中最矮却最秀'],
        ['苍龙岭', 1400, 5, '🌉', 'cave', '山脊如龙背，两侧皆为深谷'],
        ['金锁关', 1600, 4, '⛩️', 'temple', '挂满金锁的关隘，通往南峰之门户'],
        ['南峰', 2154.9, 5, '🏔️', 'summit', '华山最高峰落雁峰，长空栈道就在崖下']
      ]
    },
    {
      id: 'sy_hengshan', name: '衡山', region: '湖南 · 衡阳', province: '湖南', icon: '🌲', tag: '五岳之南', badge: '1300.2 m · 南岳独秀',
      altStart: 150, altTop: 1300.2, theme: 'forest', terrainKind: 'forest', css: '#4f8f4f', difficulty: 3, restLimit: 3, levelMul: 0.862, diffMul: { easy: 0.788, hell: 1.228 }, seed: 6,
      summary: '衡山为五岳之南，林木葱茏、四季常青，主峰祝融峰海拔 1300.2 米，以「南岳独秀」与祝融峰观日出闻名。',
      safety: '衡山登山道香客较多，石阶湿滑处注意避让；雷雨天气请勿在祝融峰顶停留。',
      introVoice: '欢迎来到湖南衡山。从南岳大庙出发，沿梵音谷与半山亭一路向上，经南天门直抵海拔一千三百点二米的祝融峰。',
      summitVoice: '你登上了南岳衡山祝融峰！湘南的云海在脚下翻涌，松涛阵阵，南岳独秀名副其实。',
      quote: '「南岳独秀」——祝融峰上，云海与松涛共舞。',
      spots: [
        ['南岳大庙', 150, 1, '🏯', 'gate', '江南最大古建筑群之一，佛道共存的庙宇'],
        ['忠烈祠', 250, 2, '🏛', 'hall', '为纪念抗日阵亡将士而建的庄严祠堂'],
        ['梵音谷', 400, 2, '🌊', 'cave', '溪谷幽深，瀑布与古木掩映'],
        ['半山亭', 650, 3, '🏮', 'pavilion', '半山腰的歇脚亭，雾起时如在云中'],
        ['穿岩诗林', 780, 3, '🪨', 'cave', '奇石林立，岩壁间题满历代诗刻'],
        ['南天门', 1050, 4, '⛩️', 'temple', '祝融峰前的牌坊，云海常在此翻涌'],
        ['望日台', 1260, 4, '☁️', 'pavilion', '观日出云海的平台，凌晨便有人等候'],
        ['祝融峰', 1300.2, 5, '🏔️', 'summit', '南岳最高峰，祭祀火神祝融之处']
      ]
    },
    {
      id: 'sy_hengshanbei', name: '恒山', region: '山西 · 大同', province: '山西', icon: '⛰️', tag: '五岳之北', badge: '2016.1 m · 人天北柱',
      altStart: 500, altTop: 2016.1, theme: 'alpine', terrainKind: 'alpine', css: '#8a7050', difficulty: 4, restLimit: 4, levelMul: 0.756, diffMul: { easy: 0.802, hell: 1.207 }, seed: 7,
      summary: '恒山为五岳之北，主峰天峰岭海拔 2016.1 米，悬空寺与道教宫观群依崖而建，素有「人天北柱」「绝塞名山」之称。',
      safety: '恒山气候干冷、山风强劲，悬空寺等崖壁建筑处请勿拥挤攀爬，听从景区限流安排。',
      introVoice: '欢迎来到山西恒山。从恒宗山门出发，过大字湾与虎风口，经朝殿与九天宫，直抵海拔两千零一十六点一米的北岳主峰天峰岭。',
      summitVoice: '你登上了北岳恒山天峰岭！塞外的风从耳边掠过，群峰苍茫，人天北柱就在脚下。',
      quote: '「绝塞名山，人天北柱」——北岳恒山，雄踞塞上。',
      spots: [
        ['恒宗山门', 500, 1, '🏯', 'gate', '北岳山门，石刻「恒宗」二字苍劲有力'],
        ['大字湾', 800, 2, '🪨', 'cave', '崖壁上刻着「恒山」两个大字'],
        ['虎风口', 1150, 2, '🌬', 'cave', '山风穿谷而过，风声如虎啸'],
        ['朝殿', 1400, 3, '🏛', 'hall', '恒山主庙朝殿，依山势层层抬升'],
        ['九天宫', 1650, 3, '⛩️', 'temple', '供奉九天玄女的道教宫观'],
        ['贞元殿', 1750, 4, '🏮', 'pavilion', '山腰古殿，回望群峰如浪'],
        ['会仙府', 1850, 4, '⛩️', 'temple', '传说群仙聚会的洞府，崖壁题刻众多'],
        ['天峰岭', 2016.1, 5, '🏔️', 'summit', '恒山主峰，可北眺塞外高原']
      ]
    },
    {
      id: 'sy_songshan', name: '嵩山', region: '河南 · 郑州', province: '河南', icon: '🗻', tag: '五岳之中', badge: '1491.7 m · 中岳嵩山',
      altStart: 200, altTop: 1491.7, theme: 'imperial', terrainKind: 'imperial', css: '#8a6a3a', difficulty: 3, restLimit: 3, levelMul: 0.944, diffMul: { easy: 0.802, hell: 1.207 }, seed: 8,
      summary: '嵩山为五岳之中，由太室山与少室山组成，是少林武术与禅宗祖庭所在，主峰峻极峰海拔 1491.7 米，天地之中历史建筑群列入世界遗产。',
      safety: '嵩山少室山三皇寨栈道陡峻，石阶磨损处注意防滑；古刹寺院内请文明游览。',
      introVoice: '欢迎来到河南嵩山。从少林寺出发，过塔林与达摩洞，沿三皇寨栈道上行，经书册崖与峻极宫直抵海拔一千四百九十一点七米的峻极峰。',
      summitVoice: '你登上了中岳嵩山峻极峰！少林钟声隐约传来，太室、少室两山尽收眼底，天地之中气象万千。',
      quote: '「嵩高维岳，峻极于天」——中岳嵩山，天地之中。',
      spots: [
        ['少林寺', 200, 1, '🏯', 'gate', '禅宗祖庭与少林功夫发源地'],
        ['塔林', 260, 1, '🏛', 'hall', '历代高僧墓塔林立，形态各异'],
        ['初祖庵', 350, 2, '⛩️', 'temple', '达摩面壁传说相关古庵，宋代木构珍贵'],
        ['达摩洞', 600, 2, '🪨', 'cave', '达摩面壁九年的山洞，藏在五乳峰下'],
        ['三皇寨', 850, 3, '🪜', 'cave', '贴着少室山崖壁的悬空栈道'],
        ['书册崖', 1100, 3, '📚', 'cave', '岩层如书册般垂直排布的地质奇观'],
        ['峻极宫', 1350, 4, '🏮', 'pavilion', '太室山腰的道观，冲顶前最后一处歇脚地'],
        ['峻极峰', 1491.7, 5, '🏔️', 'summit', '嵩山主峰，北望黄河、南眺群峰']
      ]
    }
  ];

  var SANYUE = SANYUE_DEFS.map(buildSanyue);

  // ===================== 全国 31 省：每省 10 座名山 =====================
  // [省名, 省份代码, 10 座山：[名称, 海拔 m]]
  var PROVINCES = [
    ['北京', 'bj', null],
    ['天津', 'tj', [['九山顶', 1078.5], ['八仙山', 1052], ['梨木台山', 997], ['盘山挂月峰', 864.4], ['黄崖关', 700], ['黄花岭', 558.4], ['九龙山', 400], ['车神架', 450], ['府君山', 302], ['南翠屏', 52]]],
    ['河北', 'he', [['小五台山', 2882], ['驼梁', 2281], ['雾灵山', 2118], ['白石山', 2096], ['长城岭', 2010], ['嶂石岩', 1774], ['苍岩山', 1000], ['天桂山', 1054], ['狼牙山', 1105], ['祖山', 1428]]],
    ['山西', 'sx', [['五台山', 3061.1], ['关帝山', 2831], ['芦芽山', 2739], ['中条山', 2358], ['五老峰', 1809.3], ['王莽岭', 1700], ['历山', 2358], ['绵山', 2566.6], ['太岳山', 2346.8], ['恒山', 2016.1]]],
    ['内蒙古', 'nmg', [['贺兰山', 3556.1], ['阴山', 2365], ['苏木山', 2334.7], ['大青山', 2271.6], ['大兴安岭', 1711.8], ['乌拉山', 2322], ['狼山', 2364], ['大马群山', 2000], ['蛮汉山', 2304.7], ['乌兰哈达火山', 1600]]],
    ['辽宁', 'ln', [['岗山', 1373.1], ['花脖子山', 1336], ['老秃顶子山', 1325], ['摩天岭', 1000], ['凤凰山', 836.4], ['千山', 708.5], ['大黑山', 663.1], ['医巫闾山', 866.6], ['四方顶子山', 1270.5], ['辉山', 265.9]]],
    ['吉林', 'jl', [['长白山', 2691], ['望天鹅山', 2051.4], ['老爷岭', 1284.7], ['拉法山', 886.2], ['吉林哈达岭', 1000], ['龙岗山', 1000], ['老岭', 1300], ['大秃顶子山', 1690], ['七星山', 800], ['五女峰', 1337]]],
    ['黑龙江', 'hlj', [['大秃顶子山', 1690], ['凤凰山', 1696.2], ['帽儿山', 805], ['香炉山', 790], ['二龙山', 300], ['威虎山', 900], ['完达山', 831], ['张广才岭', 1600], ['小兴安岭', 1429], ['大兴安岭', 1528.7]]],
    ['上海', 'sh', [['大金山', 103.4], ['西佘山', 99.26], ['天马山', 98.2], ['东佘山', 68], ['薛山', 74.1], ['辰山', 69.8], ['横山', 68], ['小昆山', 54.3], ['凤凰山', 51.1], ['北竿山', 40.4]]],
    ['江苏', 'js', [['云台山', 624.4], ['黄塔顶', 611.6], ['大桅尖', 601], ['锅底山', 541.6], ['太华山', 539.2], ['铜官山', 527.7], ['石门尖山', 507.2], ['龙池山', 488.4], ['紫金山', 448.2], ['老山', 442.8]]],
    ['浙江', 'zj', [['黄茅尖', 1929], ['百山祖', 1856.7], ['清凉峰', 1787.4], ['白云尖', 1611.1], ['龙王山', 1587.4], ['天目山', 1506], ['大洋山', 1500.6], ['括苍山', 1382.6], ['大盘山', 1245], ['雁荡山', 1108]]],
    ['安徽', 'ah', [['黄山', 1864.8], ['白马尖', 1777], ['天堂寨', 1729.13], ['万佛山', 1539], ['天柱山', 1489.8], ['九华山', 1344.4], ['天都峰', 1810], ['齐云山', 585], ['琅琊山', 321], ['敬亭山', 317]]],
    ['福建', 'fj', [['武夷山', 2160.8], ['戴云山', 1856], ['玉女峰', 380], ['大王峰', 530], ['太姥山', 917.3], ['鼓山', 969], ['冠豸山', 660.8], ['清源山', 498], ['福安白云山', 1449.2], ['青云山', 1059]]],
    ['江西', 'jx', [['武功山', 1918.3], ['三清山', 1819.9], ['庐山', 1473.4], ['井冈山', 1597.6], ['明月山', 1735.6], ['龙虎山', 247.4], ['齐云山', 2061.3], ['南风面', 2120.4], ['独竖尖', 2128], ['军峰山', 1761]]],
    ['山东', 'sd', [['泰山', 1532.7], ['蒙山', 1156], ['崂山', 1132.7], ['鲁山', 1108], ['沂山', 1032], ['徂徕山', 1028], ['昆嵛山', 923], ['九顶山', 834], ['艾山', 814], ['牙山', 806]]],
    ['河南', 'ha', [['老鸦岔垴', 2413.8], ['老君山', 2217], ['白云山', 2216], ['尧山', 2153.1], ['嵩山', 1512.4], ['云台山', 1308], ['鸡公山', 768], ['神农山', 1028], ['嵖岈山', 500], ['王屋山', 1715.3]]],
    ['湖北', 'hb', [['神农顶', 3106.2], ['天堂寨', 1729.13], ['九宫山', 1656.7], ['武当山', 1612.1], ['薄刀峰', 1404], ['大洪山', 1055], ['龟峰山', 1320], ['大别山', 1777], ['武陵山', 2000], ['荆山', 1852]]],
    ['湖南', 'hun', [['酃峰', 2115.2], ['壶瓶山', 2098.7], ['八面山', 2042], ['二宝顶', 2021], ['韭菜岭', 2009], ['苏宝顶', 1934], ['莽山', 1902], ['舜皇山', 1882], ['衡山', 1300.2], ['天门山', 1518.6]]],
    ['广东', 'gd', [['石坑崆', 1902], ['罗浮山', 1296], ['鼎湖山', 1000.3], ['白云山', 382], ['西樵山', 344], ['丹霞山', 618], ['凤凰山', 600], ['阴那山', 1298], ['七目嶂', 1318], ['大夫山', 226.6]]],
    ['广西', 'gx', [['猫儿山', 2141.5], ['真宝顶', 2123], ['元宝山', 2081], ['岑王老山', 2062.5], ['圣堂山', 1979], ['大明山', 1760], ['姑婆山', 1000], ['大容山', 1275.6], ['青秀山', 289], ['十万大山', 1462]]],
    ['海南', 'hi', [['五指山', 1867], ['鹦哥岭', 1811.6], ['俄鬃岭', 1517], ['猴猕岭', 1654.8], ['雅加大岭', 1500], ['吊罗山', 1499.9], ['黎母山', 1411.7], ['尖峰岭', 1412.5], ['霸王岭', 1560], ['铜鼓岭', 338]]],
    ['重庆', 'cq', [['阴条岭', 2796.8], ['金佛山', 2251], ['仙女山', 2033], ['武陵山', 1980], ['黑山谷', 1973], ['白马山', 1951], ['四面山', 1709.4], ['华蓥山', 1590.8], ['缙云山', 951], ['南山', 500]]],
    ['四川', 'sc', [['贡嘎山', 7508.9], ['四姑娘山', 6250], ['格聂神山', 6204], ['雀儿山', 6168], ['仙乃日', 6032], ['央迈勇', 5958], ['夏诺多吉', 5958], ['峨眉山', 3079.3], ['青城山', 1260], ['西岭雪山', 5364]]],
    ['贵州', 'gz', [['韭菜坪', 2900.6], ['梵净山', 2572], ['雷公山', 2178], ['佛顶山', 1869], ['娄山关', 1444], ['云台山', 1066], ['万峰林', 1600], ['黔灵山', 1396], ['斗篷山', 1961], ['大娄山', 2251]]],
    ['云南', 'yn', [['梅里雪山', 6740], ['玉龙雪山', 5590.2], ['格宗雪山', 5545], ['白马雪山', 5429], ['哈巴雪山', 5396], ['天宝雪山', 4750], ['石卡雪山', 4449.5], ['轿子雪山', 4344.1], ['大理苍山', 4122], ['高黎贡山', 3300]]],
    ['西藏', 'xz', [['珠穆朗玛峰', 8848.86], ['洛子峰', 8516], ['马卡鲁峰', 8463], ['卓奥友峰', 8201], ['希夏邦马峰', 8027], ['南迦巴瓦峰', 7782], ['卓木拉日峰', 7350], ['念青唐古拉峰', 7162], ['加拉白垒峰', 7294], ['冈仁波齐峰', 6638]]],
    ['陕西', 'sn', [['太白山', 3771.2], ['麦秸磊', 2903], ['牛背梁', 2802.1], ['终南山', 2604], ['紫柏山', 2610], ['华山', 2154.9], ['翠华山', 2131], ['南五台', 1688], ['骊山', 1301.9], ['活人坪梁顶', 3071]]],
    ['甘肃', 'gs', [['团结峰', 5808], ['祁连山', 5547], ['阿尔金山', 5798], ['露骨山', 3941], ['扎尕那', 3970], ['莲花山', 3578], ['兴隆山', 2500], ['贵清山', 2340], ['崆峒山', 2123.5], ['麦积山', 1742]]],
    ['青海', 'qh', [['布喀达坂峰', 6860], ['阿尼玛卿', 6282], ['玉珠峰', 6178], ['玉虚峰', 5980], ['巴颜喀拉山', 5369], ['岗什卡雪峰', 5254.5], ['格拉丹东', 6621], ['阿咪东索', 4667], ['阿米夏琼山', 4767], ['年钦夏格日山', 4385]]],
    ['宁夏', 'nx', [['贺兰山', 3556.1], ['六盘山', 2942], ['灵光顶', 2908], ['罗山', 2624], ['南华山', 2955], ['须弥山', 2000], ['火石寨', 2400], ['北山', 1800], ['寺口子', 1700], ['鸣沙山', 1700]]],
    ['新疆', 'xj', [['乔戈里峰', 8611], ['加舒尔布鲁木Ⅰ峰', 8080], ['布洛阿特峰', 8051], ['加舒尔布鲁木Ⅱ峰', 8028], ['公格尔峰', 7649], ['慕士塔格峰', 7546], ['托木尔峰', 7443], ['汗腾格里峰', 6995], ['博格达峰', 5445], ['友谊峰', 4373]]]
  ];

  function buildProvinceMountain(province, code, idx, name, altTop, provIdx) {
    var id = code + (idx + 1);
    var alt = Math.max(20, Math.round(altTop));
    var altStart = Math.max(5, Math.round(alt * 0.35));
    var diff = alt < 300 ? 1 : alt < 800 ? 2 : alt < 1500 ? 3 : alt < 2500 ? 4 : 5;
    var restLimit = alt < 400 ? 1 : alt < 1000 ? 2 : alt < 1600 ? 3 : alt < 2200 ? 4 : alt < 3200 ? 5 : 6;
    var seed = provIdx * 10 + idx;
    var themeKind = alt >= 2800 ? 'alpine' : (seed % 4 === 0 ? 'forest' : seed % 4 === 1 ? 'autumn' : seed % 4 === 2 ? 'imperial' : 'forest');
    var summitName = summitNameOf(name);

    var landmarks = LM_TPL.map(function (t, i) {
      var p = t.p;
      var lmAlt = Math.round(altStart + (alt - altStart) * (p / 100));
      var lmName;
      if (i === 0) lmName = name + '山门';
      else if (i === 7) lmName = summitName;
      else lmName = name + '·' + t.label;
      var scene = t.scene + '（' + province + '）';
      return {
        p: p, name: lmName, alt: lmAlt, grade: t.grade, icon: t.icon, type: t.type, scene: scene,
        intro: '「' + lmName + '」位于' + province + name + '约海拔 ' + lmAlt + ' 米处。' + t.tail,
        voice: lmName + '到了，海拔 ' + lmAlt + ' 米。' + t.say
      };
    });

    var stations = makeStations(name, province, seed);
    var tag = TAGS[(seed + provIdx) % TAGS.length];
    var mtn = {
      id: id, name: name, region: '中国 · ' + province + ' · ' + province + '名山', icon: ICONS[seed % ICONS.length],
      tag: tag, badge: province + ' · ' + alt + ' m',
      difficulty: diff, restLimit: restLimit, levelMul: 0.96,
      diffMul: { easy: 0.715, hell: 1.295 },
      altStart: altStart, altTop: alt, theme: themeKind,
      summary: name + '位于' + province + '，主峰' + summitName + '海拔约 ' + alt + ' 米，' + tag + '，是' + province + '知名的登山目的地之一。',
      safety: '登山前请关注' + province + '当地天气与景区开放公告，量力而行；深山路段注意防火、防滑与环保，不进入未开放区域。',
      introVoice: '欢迎来到' + province + name + '。主峰' + summitName + '海拔约 ' + alt + ' 米，从' + altStart + ' 米的山门出发，一路石阶、溪谷与云海相伴，祝你登顶顺利。',
      summitVoice: '你登上了' + province + name + '！海拔 ' + alt + ' 米的' + summitName + '就在脚下，' + province + '的山川尽收眼底。',
      quote: '「山高人为峰」——' + province + name + '，海拔 ' + alt + ' 米。',
      css: CSS_COLORS[(seed + provIdx) % CSS_COLORS.length],
      terrain: terrainOf(themeKind, seed),
      landmarks: landmarks,
      stations: stations,
      forks: {},
      cableways: [makeCableway(name, alt, altStart, seed)],
      restrooms: makeRestrooms({ landmarks: landmarks }, stations),
      group: 'province', province: province
    };
    return mtn;
  }

  var PROVINCE_MOUNTAINS = {};
  var provinceNames = [];
  PROVINCES.forEach(function (p, provIdx) {
    var pName = p[0], code = p[1], list = p[2];
    provinceNames.push(pName);
    if (!list) { PROVINCE_MOUNTAINS[pName] = null; return; } // 北京复用北京专区 15 座
    PROVINCE_MOUNTAINS[pName] = list.map(function (it, idx) {
      return buildProvinceMountain(pName, code, idx, it[0], it[1], provIdx);
    });
  });

  // 给北京原有 14 座 + 新增阳台山打上分组标记
  M.LIST.forEach(function (m) {
    if (!m.group) { m.group = 'beijing'; m.province = '北京'; }
  });

  // 追加三山五岳与各省名山
  SANYUE.forEach(function (m) { M.LIST.push(m); });
  provinceNames.forEach(function (pn) {
    var arr = PROVINCE_MOUNTAINS[pn];
    if (arr) arr.forEach(function (m) { M.LIST.push(m); });
  });
  M.count = M.LIST.length;
  M.SANYUE = SANYUE;
  M.PROVINCES = provinceNames;
  M.PROVINCE_MOUNTAINS = PROVINCE_MOUNTAINS;
  M.GROUPS = {
    beijing: { label: '北京 · 京郊名山', list: M.LIST.filter(function (m) { return m.group === 'beijing'; }) },
    sanyue: { label: '三山五岳 · 独立专区', list: SANYUE },
    province: { label: '全国 31 省 · 名山', list: [] }
  };
})(window);
