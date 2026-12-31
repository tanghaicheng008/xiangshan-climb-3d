/* 十二生肖超萌 Q 版 3D 角色（魔兽奇幻版）：更大头身比、更亮配色、更粗墨线、小披风，稳步攀登时走 5 步 ↔ 蹦 3 步交替 */
(function (global) {
  'use strict';

  var T = global.THREE;
  var Z = global.XS_ZODIAC;
  var TOON = global.XS_TOON;
  var OUTLINE = 0x2b1e19;

  // WoW 式提饱和 + 压暗（补偿 ACES + sRGB 输出提亮）：让生肖配色更鲜亮浓郁
  function satColor(color, k) {
    var c = new T.Color(color);
    var hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    c.setHSL(hsl.h, Math.min(0.95, hsl.s * (k || 1.5)), Math.max(0.03, hsl.l * 0.86));
    return c;
  }

  var matCache = {};
  function mat(color, rough) {
    var key = color + '_' + (rough === undefined ? 0.76 : rough);
    if (!matCache[key]) {
      var c = satColor(color, 1.45);
      var m = new T.MeshStandardMaterial({
        color: c, roughness: rough === undefined ? 0.76 : rough, metalness: 0,
        emissive: c.clone().multiplyScalar(0.05)
      });
      if (TOON) TOON.patch(m, { cel: true, edge: 0.44, soft: 0.02, shadowTint: 0x5a73c8, saturation: 1.14, shadowFloor: 0.30 });
      matCache[key] = m;
    }
    return matCache[key];
  }
  var outlineMat = new T.MeshBasicMaterial({ color: OUTLINE, side: T.BackSide });

  function mesh(geo, color, withOutline) {
    var m = new T.Mesh(geo, mat(color));
    m.castShadow = true;
    m.receiveShadow = true;
    if (withOutline) {
      var o = new T.Mesh(geo, outlineMat);
      o.scale.setScalar(1.075);
      o.castShadow = false;
      o.receiveShadow = false;
      m.add(o);
    }
    return m;
  }

  function ball(r, color, outline, seg) {
    return mesh(new T.SphereGeometry(r, seg || 16, seg ? Math.max(10, seg - 4) : 12), color, outline);
  }
  function capsule(r, len, color, outline) {
    return mesh(new T.CapsuleGeometry(r, len, 5, 12), color, outline);
  }
  function cone(r, h, color, sides, outline) {
    return mesh(new T.ConeGeometry(r, h, sides || 8), color, outline);
  }
  function box(w, h, d, color) {
    return mesh(new T.BoxGeometry(w, h, d), color, false);
  }
  function torus(r, tube, color, arc) {
    return mesh(new T.TorusGeometry(r, tube, 8, 18, arc === undefined ? Math.PI * 2 : arc), color, false);
  }
  function cyl(rt, rb, h, color) {
    return mesh(new T.CylinderGeometry(rt, rb, h, 10), color, false);
  }

  function nameTag(text, color) {
    try {
      var cv = document.createElement('canvas');
      if (!cv.getContext) return null;
      var ctx = cv.getContext('2d');
      if (!ctx) return null;
      cv.width = 256; cv.height = 68;
      ctx.fillStyle = 'rgba(38,34,30,0.80)';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(6, 8, 244, 48, 20);
      else ctx.rect(6, 8, 244, 48);
      ctx.fill();
      ctx.strokeStyle = color || '#e8a04a';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.font = 'bold 27px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#fff9ec';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(text).slice(0, 12), 128, 33);
      var tex = new T.CanvasTexture(cv);
      var spr = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, opacity: 0.80, depthTest: true }));
      spr.scale.set(1.8, 0.48, 1);
      spr.position.y = 3.72;
      spr.renderOrder = 6;
      return spr;
    } catch (e) { return null; }
  }

  // 大眼 + 双高光 + 腮红 + 微笑嘴；返回眼睛部件供眨眼/表情使用
  function addFace(head, y, sep, z) {
    var white = mat(0xffffff, 0.28);
    var iris = mat(0x33231d, 0.32);
    var parts = { eyes: [], pupils: [], mouth: null, blush: [] };
    [-1, 1].forEach(function (s) {
      var eye = new T.Mesh(new T.SphereGeometry(0.215, 14, 12), white);
      eye.position.set(s * sep, y, z);
      head.add(eye);
      parts.eyes.push(eye);

      var pupil = new T.Mesh(new T.SphereGeometry(0.152, 12, 10), iris);
      pupil.position.set(s * sep, y - 0.012, z + 0.112);
      head.add(pupil);
      parts.pupils.push(pupil);

      var shine = new T.Mesh(new T.SphereGeometry(0.062, 8, 6), white);
      shine.position.set(s * sep - 0.052, y + 0.062, z + 0.222);
      head.add(shine);
      var shine2 = new T.Mesh(new T.SphereGeometry(0.028, 6, 5), white);
      shine2.position.set(s * sep + 0.052, y - 0.052, z + 0.222);
      head.add(shine2);

      var blush = new T.Mesh(new T.SphereGeometry(0.165, 10, 8), mat(0xff8ea0, 0.9));
      blush.scale.set(1.35, 0.68, 0.35);
      blush.position.set(s * (sep + 0.27), y - 0.27, z - 0.02);
      head.add(blush);
      parts.blush.push(blush);
    });
    // 微笑小嘴：粉色弧线
    var smile = torus(0.115, 0.03, 0xd05a64, Math.PI);
    smile.rotation.z = Math.PI;
    smile.position.set(0, y - 0.30, z + 0.06);
    head.add(smile);
    parts.mouth = smile;
    return parts;
  }

  function addZodiacFeatures(head, body, tailPivot, z) {
    var c = z.color, a = z.accent, id = z.id;
    switch (id) {
      case 'rat':
        [-1, 1].forEach(function (s) {
          var ear = ball(0.34, c, true); ear.scale.set(1, 1, 0.36);
          ear.position.set(s * 0.50, 0.74, -0.04); head.add(ear);
          var inner = ball(0.20, a); inner.scale.set(1, 1, 0.30);
          inner.position.set(s * 0.50, 0.74, 0.10); head.add(inner);
        });
        addTail(tailPivot, 0xdfa3ad, 'curve');
        break;
      case 'ox':
        [-1, 1].forEach(function (s) {
          var ear = ball(0.23, c, true); ear.scale.set(1.25, 0.62, 0.42);
          ear.position.set(s * 0.68, 0.34, 0); head.add(ear);
          var horn = cone(0.15, 0.58, 0xf0e3c4, 8, true);
          horn.position.set(s * 0.52, 0.86, 0.02);
          horn.rotation.z = -s * 0.55; head.add(horn);
        });
        var snout = ball(0.28, a, false); snout.scale.set(1.28, 0.82, 0.72);
        snout.position.set(0, -0.28, 0.64); head.add(snout);
        [-0.10, 0.10].forEach(function (nx) {
          var nos = ball(0.045, 0x64534a); nos.position.set(nx, -0.22, 0.84); head.add(nos);
        });
        break;
      case 'tiger':
        [-1, 1].forEach(function (s) {
          var ear = ball(0.27, c, true); ear.position.set(s * 0.55, 0.74, 0); head.add(ear);
          var inner = ball(0.14, 0x4a3b33); inner.position.set(s * 0.55, 0.74, 0.16); head.add(inner);
        });
        [-0.26, 0, 0.26].forEach(function (yy, i) {
          var stripe = box(i === 1 ? 0.52 : 0.34, 0.075, 0.09, 0x4a352b);
          stripe.position.set(0, 0.58 - yy * 0.35, 0.70 - i * 0.03);
          head.add(stripe);
        });
        addTail(tailPivot, c, 'stripe');
        break;
      case 'rabbit':
        [-1, 1].forEach(function (s) {
          var ear = capsule(0.17, 0.72, c, true);
          ear.position.set(s * 0.34, 1.18, -0.04);
          ear.rotation.z = -s * 0.14; head.add(ear);
          var inner = capsule(0.09, 0.56, a);
          inner.position.set(s * 0.34, 1.18, 0.12);
          inner.rotation.z = -s * 0.14; head.add(inner);
        });
        var nose = ball(0.09, 0xe78b9a); nose.position.set(0, -0.14, 0.74); head.add(nose);
        addTail(tailPivot, 0xfff6ee, 'puff');
        break;
      case 'dragon':
        [-1, 1].forEach(function (s) {
          var horn = cone(0.11, 0.60, a, 6, true);
          horn.position.set(s * 0.43, 0.90, -0.05); horn.rotation.z = -s * 0.35; head.add(horn);
          var fin = cone(0.16, 0.34, a, 5);
          fin.position.set(s * 0.72, 0.32, -0.12); fin.rotation.z = -s * 0.9; head.add(fin);
        });
        [-0.3, 0, 0.3].forEach(function (yy) {
          var spike = cone(0.15, 0.38, a, 5);
          spike.position.set(0, 0.22 + yy * 0.6, -0.54);
          spike.rotation.x = -0.5; body.add(spike);
        });
        addTail(tailPivot, c, 'curve');
        break;
      case 'snake':
        var crest = cone(0.15, 0.38, a, 6); crest.position.set(0, 0.92, 0); head.add(crest);
        var tongue = box(0.055, 0.02, 0.26, 0xe2646a); tongue.position.set(0, -0.34, 0.80); head.add(tongue);
        addTail(tailPivot, c, 'coil');
        break;
      case 'horse':
        [-1, 1].forEach(function (s) {
          var ear = cone(0.17, 0.48, c, 6, true);
          ear.position.set(s * 0.47, 0.88, 0); ear.rotation.z = -s * 0.18; head.add(ear);
        });
        var mane = capsule(0.19, 0.78, a);
        mane.scale.set(1, 1, 0.58); mane.position.set(0, 0.62, -0.54); mane.rotation.x = 0.35; head.add(mane);
        var muzzle = ball(0.29, a); muzzle.scale.set(1.12, 0.82, 0.76);
        muzzle.position.set(0, -0.30, 0.64); head.add(muzzle);
        addTail(tailPivot, a, 'curve');
        break;
      case 'goat':
        [-1, 1].forEach(function (s) {
          var horn = torus(0.24, 0.085, 0xb99b73);
          horn.position.set(s * 0.56, 0.80, -0.05);
          horn.rotation.y = Math.PI / 2; horn.rotation.z = s * 0.3; head.add(horn);
          var ear = ball(0.20, a); ear.scale.set(1.35, 0.58, 0.42);
          ear.position.set(s * 0.75, 0.34, 0); head.add(ear);
        });
        var wool = ball(0.26, 0xfffaf0); wool.position.set(0, 0.70, 0.40); head.add(wool);
        addTail(tailPivot, 0xfffaf0, 'puff');
        break;
      case 'monkey':
        [-1, 1].forEach(function (s) {
          var ear = ball(0.27, c, true); ear.scale.set(0.58, 1, 1);
          ear.position.set(s * 0.74, 0.06, 0); head.add(ear);
          var inner = ball(0.16, a); inner.scale.set(0.5, 1, 1);
          inner.position.set(s * 0.84, 0.06, 0.06); head.add(inner);
        });
        var face = ball(0.44, a); face.scale.set(1.08, 0.92, 0.36);
        face.position.set(0, -0.14, 0.50); head.add(face);
        addTail(tailPivot, c, 'coil');
        break;
      case 'rooster':
        [0, 1, 2].forEach(function (i) {
          var comb = ball(0.15 - i * 0.016, 0xe2644a, false);
          comb.position.set(0, 0.84 - i * 0.02, 0.38 - i * 0.26); head.add(comb);
        });
        var beak = cone(0.15, 0.32, 0xf0953a, 4);
        beak.rotation.x = Math.PI / 2; beak.position.set(0, -0.16, 0.78); head.add(beak);
        addTail(tailPivot, 0xe2644a, 'feather');
        break;
      case 'dog':
        [-1, 1].forEach(function (s) {
          var ear = capsule(0.16, 0.42, 0x9c6b42, true);
          ear.scale.set(1, 1, 0.62); ear.position.set(s * 0.62, 0.18, -0.02);
          ear.rotation.z = s * 0.25; head.add(ear);
        });
        var snout = ball(0.28, a, false); snout.scale.set(1.08, 0.76, 0.72);
        snout.position.set(0, -0.24, 0.64); head.add(snout);
        var nose = ball(0.11, 0x3c3532); nose.position.set(0, -0.16, 0.86); head.add(nose);
        addTail(tailPivot, c, 'curve');
        break;
      case 'pig':
        [-1, 1].forEach(function (s) {
          var ear = cone(0.22, 0.40, c, 4, true);
          ear.position.set(s * 0.54, 0.76, 0); ear.rotation.z = -s * 0.45; head.add(ear);
        });
        var snout = ball(0.28, 0xf7c8d3, false); snout.scale.set(1.22, 0.86, 0.56);
        snout.position.set(0, -0.22, 0.70); head.add(snout);
        [-0.10, 0.10].forEach(function (sx) {
          var nostril = ball(0.05, 0xa85d6d); nostril.scale.set(1, 1.4, 0.5);
          nostril.position.set(sx, -0.22, 0.86); head.add(nostril);
        });
        addTail(tailPivot, c, 'coil');
        break;
    }
  }

  function addTail(pivot, color, type) {
    if (type === 'puff') {
      var p = ball(0.27, color, true); p.position.set(0, 0, -0.30); pivot.add(p);
    } else if (type === 'coil') {
      var c = torus(0.26, 0.09, color); c.position.set(0, 0.10, -0.30); c.rotation.y = Math.PI / 2; pivot.add(c);
      var tip = cyl(0.06, 0.08, 0.50, color); tip.position.set(0, 0.34, -0.32); tip.rotation.x = -0.4; pivot.add(tip);
    } else if (type === 'feather') {
      [-0.26, 0, 0.26].forEach(function (a) {
        var f = cone(0.14, 0.68, color, 5);
        f.position.set(a, 0.24, -0.36); f.rotation.x = -0.75; f.rotation.z = a; pivot.add(f);
      });
    } else if (type === 'stripe') {
      var st = cyl(0.08, 0.10, 0.92, color); st.position.set(0, 0.16, -0.44); st.rotation.x = -0.9; pivot.add(st);
      [0, 0.25].forEach(function (yy) {
        var ring = cyl(0.105, 0.105, 0.09, 0x4a352b);
        ring.position.set(0, 0.16 + yy * 0.7, -0.44 - yy * 0.62); ring.rotation.x = -0.9; pivot.add(ring);
      });
    } else {
      var t = cyl(0.06, 0.09, 0.96, color);
      t.position.set(0, 0.20, -0.48); t.rotation.x = -0.95; pivot.add(t);
    }
  }

  // 圆滚滚小冲锋衣 + 围巾 + 绒球帽 + 英雄小披风（魔兽奇幻版）
  function create(zodiacId, opts) {
    opts = opts || {};
    var z = Z.byId(zodiacId);
    var g = new T.Group();
    var parts = { mood: 'normal', blinkPhase: (zodiacId.charCodeAt(0) % 7) * 0.6 };

    // 圆润小身体（WoW 式矮壮比例）
    var body = capsule(0.46, 0.28, z.color, true);
    body.position.y = 1.00; g.add(body); parts.body = body;
    var belly = ball(0.34, '#fff6e8'); belly.scale.set(1, 1.05, 0.45);
    belly.position.set(0, 0.98, 0.38); g.add(belly);

    // 小围巾（撞色）与飘带
    var scarf = torus(0.45, 0.105, '#f0623e');
    scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.46; g.add(scarf);
    var scarfTail = box(0.24, 0.56, 0.12, '#f0623e');
    scarfTail.position.set(0.34, 1.20, 0.32); scarfTail.rotation.z = -0.32; g.add(scarfTail);
    parts.scarfTail = scarfTail;

    // 英雄小披风（背后，随步伐/跳跃飘动）
    var capeMat = new T.MeshStandardMaterial({ color: satColor('#e64a36', 1.15), roughness: 0.82, metalness: 0, side: T.DoubleSide });
    if (TOON) TOON.patch(capeMat, { cel: true, edge: 0.44, soft: 0.02, shadowTint: 0x5a73c8, saturation: 1.15, shadowFloor: 0.30 });
    var capePivot = new T.Group();
    capePivot.position.set(0, 1.42, -0.50); g.add(capePivot); parts.cape = capePivot;
    var cape = new T.Mesh(new T.PlaneGeometry(0.98, 1.18, 1, 3), capeMat);
    cape.position.set(0, -0.58, -0.06);
    cape.rotation.x = 0.20;
    cape.castShadow = true;
    capePivot.add(cape);
    var capeTrim = box(0.98, 0.10, 0.06, '#f7c631');
    capeTrim.position.set(0, -1.14, -0.04); capeTrim.rotation.x = 0.20; capePivot.add(capeTrim);
    var clasp = ball(0.13, '#f7c631', false);
    clasp.position.set(0, 1.48, 0.44); g.add(clasp);

    // 尾巴
    var tailPivot = new T.Group();
    tailPivot.position.set(0, 0.84, -0.42); g.add(tailPivot); parts.tail = tailPivot;

    // 大头（Q 版核心：头身比约 1.5:1，整体放大 1.10 更卡通）
    var head = new T.Group();
    head.position.y = 2.24; head.scale.setScalar(1.10); g.add(head); parts.head = head;
    var skull = ball(0.72, z.color, true, 20); head.add(skull);
    parts.face = addFace(head, 0.07, 0.28, 0.61);
    addZodiacFeatures(head, body, tailPivot, z);

    // 迷你绒球登山帽（偏后，不挡眼睛与生肖耳朵）
    var cap = ball(0.36, '#e0502e', false); cap.scale.set(1.10, 0.38, 1.00);
    cap.position.set(0, 0.64, -0.16); head.add(cap);
    var brim = ball(0.31, '#f7b23a', false); brim.scale.set(1.28, 0.10, 0.78);
    brim.position.set(0, 0.58, 0.22); head.add(brim);
    var pom = ball(0.13, '#fff8eb', false); pom.position.set(0, 0.84, -0.18); head.add(pom);

    // 小背包 + 卷起的睡垫
    var pack = box(0.68, 0.74, 0.36, '#3f8060');
    pack.position.set(0, 1.10, -0.56); g.add(pack); parts.pack = pack;
    var bedroll = cyl(0.15, 0.15, 0.72, '#f2c24a');
    bedroll.rotation.z = Math.PI / 2; bedroll.position.set(0, 1.52, -0.58); g.add(bedroll);

    // 短短的腿 + 圆头小靴
    parts.legs = [];
    [-0.23, 0.23].forEach(function (lx) {
      var leg = new T.Group(); leg.position.set(lx, 0.52, 0); g.add(leg);
      var limb = cyl(0.135, 0.125, 0.34, '#4f6b82'); limb.position.y = -0.17; leg.add(limb);
      var boot = ball(0.20, '#8a5630'); boot.scale.set(1.05, 0.72, 1.35);
      boot.position.set(0, -0.38, 0.08); leg.add(boot);
      parts.legs.push(leg);
    });

    // 小短手 + 登山杖
    parts.arms = [];
    [-1, 1].forEach(function (s) {
      var arm = new T.Group(); arm.position.set(s * 0.52, 1.28, 0.04); g.add(arm);
      var limb = capsule(0.12, 0.22, z.color); limb.position.set(s * 0.05, -0.18, 0.04);
      limb.rotation.z = s * 0.35; arm.add(limb);
      var paw = ball(0.17, z.color); paw.position.set(s * 0.12, -0.38, 0.10); arm.add(paw);
      var pole = cyl(0.038, 0.038, 1.20, '#c09a68');
      pole.position.set(s * 0.17, -0.54, 0.22); pole.rotation.x = -0.18; arm.add(pole);
      parts.arms.push(arm);
    });

    if (opts.label) {
      var tag = nameTag(opts.label, z.accent);
      if (tag) { tag.position.y = 3.72; g.add(tag); parts.tag = tag; }
    }
    g.userData.parts = parts;
    g.userData.zodiacId = z.id;
    return g;
  }

  // 表情：normal 微笑 / happy 眯眼大笑 / scared 瞪大眼惊讶
  function setMood(group, mood) {
    var p = group && group.userData && group.userData.parts;
    if (!p || !p.face) return;
    p.mood = mood || 'normal';
    var f = p.face;
    var eyeScaleY = p.mood === 'happy' ? 0.28 : p.mood === 'scared' ? 1.25 : 1;
    var pupilScaleY = p.mood === 'happy' ? 0.30 : p.mood === 'scared' ? 0.72 : 1;
    f.eyes.forEach(function (e) { e.scale.y = eyeScaleY; });
    f.pupils.forEach(function (e) { e.scale.y = pupilScaleY; });
    if (f.mouth) {
      f.mouth.scale.setScalar(p.mood === 'happy' ? 1.35 : p.mood === 'scared' ? 0.75 : 1);
      f.mouth.rotation.z = p.mood === 'scared' ? 0 : Math.PI;
    }
  }

  // 姿态：stand 站立行走 / sit 歇脚坐石阶 / down 体力不支倒地侧躺
  function setPose(group, pose) {
    var p = group && group.userData && group.userData.parts;
    if (p) {
      p.pose = (pose === 'sit' || pose === 'down') ? pose : 'stand';
      if (p.pose !== 'stand') p.loco = null;
    }
  }

  // 触发一次步行动画：mode 'walk'（默认 5 步）或 'hop'（默认 3 步蹦跳），从 now 时刻开始
  function playLocomotion(group, mode, steps, now) {
    var p = group && group.userData && group.userData.parts;
    if (!p) return;
    var m = mode === 'hop' ? 'hop' : 'walk';
    p.loco = {
      mode: m,
      steps: Math.max(1, steps || (m === 'hop' ? 3 : 5)),
      start: now || 0,
      stepDur: (m === 'hop' ? 0.40 : 0.27) * 1.3 // 儿童版：动作放慢 30%
    };
  }

  function animateBurst(p, el) {
    var loco = p.loco;
    var step = Math.min(loco.steps - 1, Math.floor(el / loco.stepDur));
    var ph = (el / loco.stepDur) - step;
    if (loco.mode === 'hop') {
      // 蹦跳：双脚并拢腾空，手臂上扬，落地压缩
      var jump = Math.sin(ph * Math.PI);
      var lift = jump * 0.58;
      if (p.legs) { p.legs[0].rotation.x = -0.45 * jump; p.legs[1].rotation.x = -0.45 * jump; }
      if (p.arms) {
        p.arms[0].rotation.x = -1.55 * jump;
        p.arms[1].rotation.x = -1.55 * jump;
      }
      if (p.body) { p.body.position.y = 1.00 + lift - (1 - jump) * 0.06; p.body.rotation.x = -0.04 * jump; }
      if (p.head) {
        p.head.position.y = 2.24 + lift - (1 - jump) * 0.06;
        p.head.rotation.z = Math.sin(ph * Math.PI * 2) * 0.05;
        p.head.rotation.x = -0.07 * jump;
      }
      if (p.tail) p.tail.rotation.x = -0.5 * jump;
      if (p.scarfTail) p.scarfTail.rotation.x = -0.35 - jump * 0.55;
      if (p.cape) p.cape.rotation.x = -0.30 * jump - 0.12;
    } else {
      // 走路：每步左右腿交替摆动，身体上下起伏，手臂反向摆，披风围巾飘动
      var phase = (el / loco.stepDur) * Math.PI;
      var swing = Math.sin(phase);
      var bob = Math.abs(Math.sin(phase)) * 0.10;
      if (p.legs) {
        p.legs[0].rotation.x = swing * 0.85;
        p.legs[1].rotation.x = -swing * 0.85;
      }
      if (p.arms) {
        p.arms[0].rotation.x = -swing * 0.62;
        p.arms[1].rotation.x = swing * 0.62;
      }
      if (p.body) { p.body.position.y = 1.00 + bob; p.body.rotation.x = 0.07; }
      if (p.head) {
        p.head.position.y = 2.24 + bob;
        p.head.rotation.z = Math.sin(phase) * 0.06;
        p.head.rotation.x = 0.04;
      }
      if (p.tail) p.tail.rotation.y = Math.sin(phase * 0.5) * 0.35;
      if (p.scarfTail) p.scarfTail.rotation.x = Math.sin(phase * 2) * 0.25;
      if (p.cape) p.cape.rotation.x = 0.06 + Math.sin(phase) * 0.08;
    }
    if (p.face && p.mood !== 'happy') {
      var phB = (el + 0.3) % 2.2;
      var blink = phB < 0.12 ? 0.12 : 1;
      var baseY = p.mood === 'scared' ? 1.25 : 1;
      p.face.eyes.forEach(function (e) { e.scale.y = baseY * blink; });
    }
  }

  function animate(group, t, moving) {
    var p = group && group.userData && group.userData.parts;
    if (!p) return;
    // 倒地休息：闭眼侧躺、轻微呼吸起伏，等待体力恢复后自己爬起来
    if (p.pose === 'down') {
      p.loco = null;
      var dbr = Math.sin(t * 1.5 + (p.blinkPhase || 0)) * 0.022;
      if (p.legs) { p.legs[0].rotation.x = 0.36; p.legs[1].rotation.x = -0.24; }
      if (p.arms) { p.arms[0].rotation.x = -0.40; p.arms[1].rotation.x = 0.46; }
      if (p.body) p.body.position.y = 1.00 + dbr;
      if (p.head) { p.head.position.y = 2.24 + dbr; p.head.rotation.z = 0.12; p.head.rotation.x = 0.10; }
      if (p.tail) p.tail.rotation.y = 0.22;
      if (p.scarfTail) p.scarfTail.rotation.x = 0.36;
      if (p.cape) p.cape.rotation.x = 0.16;
      if (p.face) {
        p.face.eyes.forEach(function (e) { e.scale.y = 0.14; });
      }
      return;
    }
    if (p.pose === 'sit') {
      p.loco = null;
      var breath = Math.sin(t * 1.6) * 0.025;
      if (p.legs) { p.legs[0].rotation.x = -1.22; p.legs[1].rotation.x = -1.16; }
      if (p.arms) {
        p.arms[0].rotation.x = -0.52 + Math.sin(t * 1.2) * 0.05;
        p.arms[1].rotation.x = -0.44 + Math.sin(t * 1.2 + 1) * 0.05;
      }
      if (p.body) p.body.position.y = 0.76 + breath;
      if (p.head) { p.head.rotation.z = Math.sin(t * 0.8) * 0.06; p.head.position.y = 1.98 + breath; }
      if (p.tail) p.tail.rotation.y = Math.sin(t * 1.8) * 0.24;
      if (p.scarfTail) p.scarfTail.rotation.x = Math.sin(t * 2.0) * 0.10;
      if (p.cape) p.cape.rotation.x = 0.22 + Math.sin(t * 1.4) * 0.04;
      if (p.face && p.mood !== 'happy') {
        var sph = (t + (p.blinkPhase || 0)) % 3.6;
        var sblink = sph < 0.16 ? 0.12 : 1;
        var sbase = p.mood === 'scared' ? 1.25 : 1;
        p.face.eyes.forEach(function (e) { e.scale.y = sbase * sblink; });
      }
      return;
    }
    // 稳步攀登动作序列优先：走 5 步 ↔ 蹦 3 步交替
    if (p.loco) {
      var el = t - p.loco.start;
      var total = p.loco.steps * p.loco.stepDur;
      if (el >= 0 && el < total) {
        animateBurst(p, el);
        return;
      }
      if (el >= total) p.loco = null;
    }
    var amp = moving ? 0.60 : 0.10;
    var freq = moving ? 6.4 : 2.2;
    if (p.legs) {
      p.legs[0].rotation.x = Math.sin(t * freq) * amp;
      p.legs[1].rotation.x = -Math.sin(t * freq) * amp;
    }
    if (p.arms) {
      p.arms[0].rotation.x = -Math.sin(t * freq) * amp * 0.62;
      p.arms[1].rotation.x = Math.sin(t * freq) * amp * 0.62;
    }
    if (p.body) {
      var hop = p.mood === 'happy' ? Math.abs(Math.sin(t * 7)) * 0.20 : 0;
      p.body.position.y = 1.00 + (moving ? Math.abs(Math.sin(t * freq)) * 0.09 : Math.sin(t * 2) * 0.03) + hop;
      p.body.rotation.x = 0;
    }
    if (p.head) {
      p.head.rotation.x = 0;
      p.head.rotation.z = Math.sin(t * (moving ? freq * 0.5 : 1.6)) * 0.055;
      p.head.position.y = 2.24 + (p.mood === 'happy' ? Math.abs(Math.sin(t * 7)) * 0.20 : 0);
    }
    if (p.tail) { p.tail.rotation.x = 0; p.tail.rotation.y = Math.sin(t * 3.4) * 0.40; }
    if (p.scarfTail) p.scarfTail.rotation.x = Math.sin(t * 4.2) * (moving ? 0.30 : 0.12);
    if (p.cape) p.cape.rotation.x = Math.sin(t * 2.6) * (moving ? 0.16 : 0.06) + 0.04;

    // 自然眨眼：每 3.6 秒眨一次，持续 0.16 秒
    if (p.face && p.mood !== 'happy') {
      var ph = (t + (p.blinkPhase || 0)) % 3.6;
      var blink = ph < 0.16 ? 0.12 : 1;
      var baseY = p.mood === 'scared' ? 1.25 : 1;
      p.face.eyes.forEach(function (e) { e.scale.y = baseY * blink; });
    }
  }

  global.XS_CHARACTERS = {
    create: create,
    animate: animate,
    setMood: setMood,
    setPose: setPose,
    playLocomotion: playLocomotion,
    nameTag: nameTag
  };
})(window);
