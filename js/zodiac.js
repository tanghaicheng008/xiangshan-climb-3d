/* 香山登顶记 3D — 十二生肖卡通角色数据、属性加成与 SVG 头像 */
(function (global) {
  'use strict';

  // 生肖天赋：只保留小幅辅助效果（已整体削弱，不再明显降低登山难度）
  var ZODIACS = [
    { id: 'rat',    name: '机灵鼠', emoji: '🐭', color: '#9aa3ad', accent: '#f2b8c6', tag: '灵巧省时',
      desc: '脚步轻快，最会找近道', bonus: { timeMul: 0.96, staminaMul: 0.98 } },
    { id: 'ox',     name: '稳力牛', emoji: '🐮', color: '#b98a68', accent: '#f1dfd1', tag: '体力充沛',
      desc: '耐力惊人，陡坡也不慌', bonus: { staminaMul: 0.92, startMorale: 2 } },
    { id: 'tiger',  name: '山林虎', emoji: '🐯', color: '#f0a442', accent: '#fff2dc', tag: '抗险强健',
      desc: '不怕突发灾害，脚踝更稳', bonus: { staminaMul: 0.95, disasterResist: 0.12 } },
    { id: 'rabbit', name: '敏捷兔', emoji: '🐰', color: '#f4e6da', accent: '#f4b7c4', tag: '休整高效',
      desc: '歇一口气就能回满状态', bonus: { restBonus: 1.12, timeMul: 0.98 } },
    { id: 'dragon', name: '祥云龙', emoji: '🐲', color: '#57b59a', accent: '#ffd479', tag: '灾害克星',
      desc: '风雨雷电皆能从容应对', bonus: { disasterResist: 0.16, moraleBonus: 2 } },
    { id: 'snake',  name: '巧行蛇', emoji: '🐍', color: '#79b56b', accent: '#e7f0b8', tag: '省力省水',
      desc: '步法绵长，水分消耗更低', bonus: { waterMul: 0.90, staminaMul: 0.98 } },
    { id: 'horse',  name: '追风马', emoji: '🐴', color: '#c98a55', accent: '#6d4a34', tag: '健步如飞',
      desc: '推进更快，赶时间的一把好手', bonus: { progressBonus: 1.5, timeMul: 0.97 } },
    { id: 'goat',   name: '温绵羊', emoji: '🐑', color: '#f5efe4', accent: '#c9b59c', tag: '心态平和',
      desc: '兴致不掉，一路赏秋不累', bonus: { moraleBonus: 3, moraleDecayMul: 0.8 } },
    { id: 'monkey', name: '顽皮猴', emoji: '🐵', color: '#c78a5b', accent: '#f5dcc0', tag: '机变为乐',
      desc: '山路灵便，兴致与进度兼顾', bonus: { progressBonus: 1, moraleBonus: 2 } },
    { id: 'rooster',name: '报晓鸡', emoji: '🐔', color: '#f5d16c', accent: '#e2644a', tag: '早起利落',
      desc: '出发从容，时间利用更优', bonus: { timeMul: 0.95, staminaMul: 0.985 } },
    { id: 'dog',    name: '忠伴犬', emoji: '🐶', color: '#d8a86e', accent: '#fff0d8', tag: '结伴同心',
      desc: '互助加成更高，安全屋恢复更快', bonus: { safeHouseBonus: 1.15, disasterResist: 0.08 } },
    { id: 'pig',    name: '福气猪', emoji: '🐷', color: '#f3aebd', accent: '#ffe3ea', tag: '从容耐渴',
      desc: '不急不躁，水分消耗低', bonus: { waterMul: 0.91, moraleBonus: 2 } }
  ];

  // GM 账号：不是生肖、不进入 12 生肖 NPC 列表；在生肖选择区末尾单独出现，需输入密码 888 登录
  // 特权：所有参数全满、体力 / 水分 / 时间锁定、无视所有灾害、可一直前进与加快脚步、免费直接上缆车
  var GM_ACCOUNT = {
    id: 'gm', name: 'GM 管理员', emoji: '👑', color: '#f2c14e', accent: '#fff3c4',
    tag: '全满 · 无视灾害', password: '888', gm: true,
    desc: '管理员账号：所有参数全满、无视所有灾害，体力 / 水分 / 时间全部锁定；可一直前进与加快脚步，免费直接上缆车。',
    bonus: {}
  };

  // 超级徒步大佬账号：花费 5 金币更换，权利等同 GM 账号；同样不进入 12 生肖 NPC 列表
  var HIKER_ACCOUNT = {
    id: 'hiker', name: '超级徒步大佬', emoji: '🥾', color: '#3f7fbf', accent: '#e3f2ff',
    tag: '5 金币 · GM 同等权利', gm: true, cost: 5,
    desc: '花费 5 枚金币更换的「超级徒步大佬」账号：权利等同 GM 账号——所有参数全满、无视所有灾害，体力 / 水分 / 时间全部锁定，可一直前进与加快脚步，免费直接上缆车，并可用火车 / 汽车 / 飞机 / 火箭直达山顶。',
    bonus: {}
  };

  function byId(id) {
    if (id === 'gm') return GM_ACCOUNT;
    if (id === 'hiker') return HIKER_ACCOUNT;
    for (var i = 0; i < ZODIACS.length; i++) if (ZODIACS[i].id === id) return ZODIACS[i];
    return ZODIACS[1];
  }

  // 卡通 SVG 头像：不同生肖的头饰、耳朵、鼻子与表情
  function avatarSVG(id, size) {
    var z = byId(id);
    var s = size || 64;
    if (id === 'gm') {
      return '<svg viewBox="0 0 64 64" width="' + s + '" height="' + s + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<path d="M12 26 L16 10 L26 19 L32 7 L38 19 L48 10 L52 26 Z" fill="#f7c631" stroke="#6b4a12" stroke-width="2.4" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="9" r="3.2" fill="#e85a3a" stroke="#6b4a12" stroke-width="1.6"/>' +
        '<circle cx="32" cy="37" r="22" fill="' + z.color + '" stroke="#4a433e" stroke-width="2.4"/>' +
        '<rect x="15" y="29" width="34" height="10" rx="5" fill="#2c2f3a" stroke="#4a433e" stroke-width="2"/>' +
        '<rect x="18" y="31" width="12" height="5" rx="2.4" fill="#7fd0ff" opacity=".85"/>' +
        '<rect x="34" y="31" width="12" height="5" rx="2.4" fill="#7fd0ff" opacity=".85"/>' +
        '<path d="M25 47 Q32 53 39 47" fill="none" stroke="#6b4a12" stroke-width="2.6" stroke-linecap="round"/>' +
        '<circle cx="22" cy="45" r="3.4" fill="#f38e9b" opacity=".7"/><circle cx="42" cy="45" r="3.4" fill="#f38e9b" opacity=".7"/>' +
        '</svg>';
    }
    if (id === 'hiker') {
      return '<svg viewBox="0 0 64 64" width="' + s + '" height="' + s + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<path d="M14 25 Q32 6 50 25 Z" fill="#2f6fb0" stroke="#1d3f66" stroke-width="2.2" stroke-linejoin="round"/>' +
        '<path d="M10 25 H54" stroke="#1d3f66" stroke-width="3" stroke-linecap="round"/>' +
        '<circle cx="32" cy="37" r="21" fill="#f6c89a" stroke="#4a433e" stroke-width="2.4"/>' +
        '<rect x="15" y="30" width="14" height="9" rx="4" fill="#2c2f3a" stroke="#4a433e" stroke-width="1.8"/>' +
        '<rect x="35" y="30" width="14" height="9" rx="4" fill="#2c2f3a" stroke="#4a433e" stroke-width="1.8"/>' +
        '<path d="M29 33 H35" stroke="#4a433e" stroke-width="2"/>' +
        '<path d="M24 46 Q32 53 40 46" fill="none" stroke="#7a3d2a" stroke-width="2.6" stroke-linecap="round"/>' +
        '<path d="M8 48 L18 40 L22 46 L12 54 Z" fill="#e2644a" stroke="#4a433e" stroke-width="1.6"/>' +
        '<circle cx="45" cy="47" r="3.2" fill="#f38e9b" opacity=".65"/>' +
        '</svg>';
    }
    var ears = '';
    var extra = '';
    switch (id) {
      case 'rat':
        ears = '<circle cx="15" cy="18" r="10" fill="' + z.color + '" stroke="#4a433e" stroke-width="2"/><circle cx="49" cy="18" r="10" fill="' + z.color + '" stroke="#4a433e" stroke-width="2"/><circle cx="15" cy="18" r="5.5" fill="' + z.accent + '"/><circle cx="49" cy="18" r="5.5" fill="' + z.accent + '"/>';
        extra = '<path d="M56 44 Q66 46 62 58" fill="none" stroke="#e6a8b4" stroke-width="3" stroke-linecap="round"/>';
        break;
      case 'ox':
        ears = '<ellipse cx="15" cy="24" rx="7" ry="5" fill="' + z.color + '" stroke="#4a433e" stroke-width="2"/><ellipse cx="49" cy="24" rx="7" ry="5" fill="' + z.color + '" stroke="#4a433e" stroke-width="2"/><path d="M17 17 Q12 5 22 9" fill="none" stroke="#e8d8b5" stroke-width="4" stroke-linecap="round"/><path d="M47 17 Q52 5 42 9" fill="none" stroke="#e8d8b5" stroke-width="4" stroke-linecap="round"/>';
        extra = '<ellipse cx="32" cy="45" rx="10" ry="7" fill="' + z.accent + '" stroke="#4a433e" stroke-width="1.6"/><circle cx="28.5" cy="45" r="1.6" fill="#4a433e"/><circle cx="35.5" cy="45" r="1.6" fill="#4a433e"/>';
        break;
      case 'tiger':
        ears = '<circle cx="16" cy="18" r="8" fill="' + z.color + '" stroke="#4a433e" stroke-width="2"/><circle cx="48" cy="18" r="8" fill="' + z.color + '" stroke="#4a433e" stroke-width="2"/><circle cx="16" cy="18" r="4" fill="#4a433e"/><circle cx="48" cy="18" r="4" fill="#4a433e"/>';
        extra = '<path d="M25 15 L32 21 L39 15 M29 21 L35 21" stroke="#4a433e" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M13 32 L21 34 M43 34 L51 32 M20 12 L22 17 M42 12 L40 17" stroke="#4a433e" stroke-width="2.2" stroke-linecap="round"/><path d="M27 45 L32 48 L37 45" stroke="#4a433e" stroke-width="2" fill="none"/>';
        break;
      case 'rabbit':
        ears = '<ellipse cx="21" cy="10" rx="5.5" ry="14" fill="' + z.color + '" stroke="#4a433e" stroke-width="2" transform="rotate(-12 21 10)"/><ellipse cx="43" cy="10" rx="5.5" ry="14" fill="' + z.color + '" stroke="#4a433e" stroke-width="2" transform="rotate(12 43 10)"/><ellipse cx="21" cy="11" rx="2.5" ry="9" fill="' + z.accent + '" transform="rotate(-12 21 11)"/><ellipse cx="43" cy="11" rx="2.5" ry="9" fill="' + z.accent + '" transform="rotate(12 43 11)"/>';
        extra = '<path d="M29 45 L32 48 L35 45" stroke="#c46a78" stroke-width="2" fill="none" stroke-linecap="round"/>';
        break;
      case 'dragon':
        ears = '<path d="M18 20 L12 6 L22 14 M46 20 L52 6 L42 14" fill="#ffd479" stroke="#4a433e" stroke-width="2" stroke-linejoin="round"/><path d="M14 24 L6 18 M50 24 L58 18" stroke="' + z.accent + '" stroke-width="3" stroke-linecap="round"/>';
        extra = '<path d="M28 45 Q32 49 36 45" stroke="#4a433e" stroke-width="2" fill="none"/><circle cx="32" cy="29" r="2" fill="#ffd479"/>';
        break;
      case 'snake':
        ears = '<path d="M16 28 Q10 12 22 14" fill="none" stroke="' + z.color + '" stroke-width="6" stroke-linecap="round"/><circle cx="43" cy="11" r="4" fill="' + z.accent + '" stroke="#4a433e" stroke-width="1.5"/>';
        extra = '<path d="M26 45 Q32 50 38 45" stroke="#4a433e" stroke-width="2" fill="none"/><circle cx="24" cy="39" r="3.5" fill="' + z.accent + '" opacity=".7"/><circle cx="40" cy="39" r="3.5" fill="' + z.accent + '" opacity=".7"/>';
        break;
      case 'horse':
        ears = '<path d="M17 23 L14 7 L24 16 Z M47 23 L50 7 L40 16 Z" fill="' + z.color + '" stroke="#4a433e" stroke-width="2" stroke-linejoin="round"/><path d="M22 12 Q32 4 42 12" fill="none" stroke="' + z.accent + '" stroke-width="6" stroke-linecap="round"/>';
        extra = '<ellipse cx="32" cy="46" rx="9" ry="6.5" fill="' + z.accent + '" stroke="#4a433e" stroke-width="1.5"/><circle cx="29" cy="45" r="1.4" fill="#4a433e"/><circle cx="35" cy="45" r="1.4" fill="#4a433e"/>';
        break;
      case 'goat':
        ears = '<ellipse cx="14" cy="26" rx="6" ry="4" fill="' + z.accent + '" stroke="#4a433e" stroke-width="1.8"/><ellipse cx="50" cy="26" rx="6" ry="4" fill="' + z.accent + '" stroke="#4a433e" stroke-width="1.8"/><path d="M20 16 Q10 8 14 21 M44 16 Q54 8 50 21" fill="none" stroke="#b99b73" stroke-width="4" stroke-linecap="round"/>';
        extra = '<circle cx="22" cy="18" r="6" fill="#fffaf0"/><circle cx="42" cy="18" r="6" fill="#fffaf0"/><path d="M29 46 Q32 49 35 46" stroke="#4a433e" stroke-width="1.8" fill="none"/>';
        break;
      case 'monkey':
        ears = '<circle cx="12" cy="32" r="8" fill="' + z.color + '" stroke="#4a433e" stroke-width="2"/><circle cx="52" cy="32" r="8" fill="' + z.color + '" stroke="#4a433e" stroke-width="2"/><circle cx="12" cy="32" r="4" fill="' + z.accent + '"/><circle cx="52" cy="32" r="4" fill="' + z.accent + '"/>';
        extra = '<ellipse cx="32" cy="38" rx="14" ry="12" fill="' + z.accent + '"/><path d="M26 45 Q32 50 38 45" stroke="#4a433e" stroke-width="2" fill="none" stroke-linecap="round"/>';
        break;
      case 'rooster':
        ears = '<path d="M25 15 Q27 4 32 12 Q36 4 39 15 Z" fill="#e2644a" stroke="#4a433e" stroke-width="1.6"/><path d="M14 26 L7 22 M50 26 L57 22" stroke="#e2644a" stroke-width="3" stroke-linecap="round"/>';
        extra = '<path d="M28 43 L32 49 L36 43 Z" fill="#f0953a" stroke="#4a433e" stroke-width="1.4" stroke-linejoin="round"/>';
        break;
      case 'dog':
        ears = '<ellipse cx="13" cy="30" rx="6" ry="13" fill="#9c6b42" stroke="#4a433e" stroke-width="2" transform="rotate(-14 13 30)"/><ellipse cx="51" cy="30" rx="6" ry="13" fill="#9c6b42" stroke="#4a433e" stroke-width="2" transform="rotate(14 51 30)"/>';
        extra = '<ellipse cx="32" cy="44" rx="10" ry="7" fill="' + z.accent + '" stroke="#4a433e" stroke-width="1.5"/><ellipse cx="32" cy="41" rx="3.6" ry="2.6" fill="#4a433e"/><path d="M29 47 Q32 50 35 47" stroke="#4a433e" stroke-width="1.6" fill="none"/>';
        break;
      case 'pig':
        ears = '<path d="M15 24 L11 11 L24 18 Z M49 24 L53 11 L40 18 Z" fill="' + z.color + '" stroke="#4a433e" stroke-width="2" stroke-linejoin="round"/>';
        extra = '<ellipse cx="32" cy="44" rx="10.5" ry="7.5" fill="#f7c8d3" stroke="#4a433e" stroke-width="1.8"/><ellipse cx="28.5" cy="44" rx="1.8" ry="2.6" fill="#a85d6d"/><ellipse cx="35.5" cy="44" rx="1.8" ry="2.6" fill="#a85d6d"/>';
        break;
    }

    return '<svg viewBox="0 0 64 64" width="' + s + '" height="' + s + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      ears +
      '<circle cx="32" cy="34" r="22" fill="' + z.color + '" stroke="#4a433e" stroke-width="2.2"/>' +
      '<ellipse cx="20" cy="41" rx="5" ry="2.9" fill="#f38e9b" opacity=".72"/>' +
      '<ellipse cx="44" cy="41" rx="5" ry="2.9" fill="#f38e9b" opacity=".72"/>' +
      '<circle cx="23.5" cy="32" r="4.4" fill="#fff"/><circle cx="40.5" cy="32" r="4.4" fill="#fff"/>' +
      '<circle cx="23.6" cy="32.4" r="3.1" fill="#3c3532"/><circle cx="40.6" cy="32.4" r="3.1" fill="#3c3532"/>' +
      '<circle cx="22.3" cy="30.8" r="1.4" fill="#fff"/><circle cx="39.3" cy="30.8" r="1.4" fill="#fff"/>' +
      '<circle cx="24.7" cy="33.7" r="0.7" fill="#fff"/><circle cx="41.7" cy="33.7" r="0.7" fill="#fff"/>' +
      '<path d="M28 44 Q32 48 36 44" fill="none" stroke="#c45d66" stroke-width="2" stroke-linecap="round"/>' +
      extra +
      '</svg>';
  }

  global.XS_ZODIAC = {
    ZODIACS: ZODIACS,
    GM_ACCOUNT: GM_ACCOUNT,
    HIKER_ACCOUNT: HIKER_ACCOUNT,
    byId: byId,
    avatarSVG: avatarSVG
  };
})(window);
