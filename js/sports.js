/* 山脚赛车场与拳击馆 3D 独立场景
 * - 赛车场：31 省著名赛道（北京金港按实际地图轮廓）、最多 12 名选手同场（玩家 + 11 生肖）、只跑一圈、可碰撞、三种视角
 * - 拳击馆：赛车第一名解锁，馆内擂台 1V1 随机对打，重拳 / 组合拳 / 闪躲，20 秒，掉血多者失败
 * 复用 world.js 的 WebGLRenderer（renderExternal），共享单一渲染循环。
 */
(function (global) {
  'use strict';

  var T = global.THREE;
  var CH = global.XS_CHARACTERS;
  var Z = global.XS_ZODIAC;
  var TR = global.XS_TRACKS;
  var RACE_LAPS = 1;
  var MAX_RACERS = 12;
  // 第三十四轮：所有车手（玩家 + 11 生肖）速度都控制在基准速度的 90%–110%；每辆车每局 10% 概率中途撞车坏在路上；
  // GM 账号赛车速度 = 其他车的 200%（取其他车中最快者的 2 倍）
  var RACE_BASE_SPEED = 40;            // 基准速度（显示约 128 km/h）
  var RACE_SPEED_MIN_MUL = 0.9;        // 90%
  var RACE_SPEED_MAX_MUL = 1.1;        // 110%
  var RACE_CRASH_CHANCE = 0.10;        // 每辆车每局 10% 撞车坏在路上的概率
  var RACE_GM_MUL = 2.0;               // GM 速度 = 其他车的 200%
  var BOXING_SECONDS = 20;
  var CAMERA_MODES = ['chase', 'fpv', 'far'];
  var raceState = null, boxState = null;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function box(scene, w, h, d, color, x, y, z) {
    var m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshLambertMaterial({ color: color }));
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
    return m;
  }
  function labelSprite(text, color, w, h) {
    var cv = document.createElement('canvas');
    cv.width = 512; cv.height = 128;
    var cx = cv.getContext('2d');
    if (cx) {
      cx.fillStyle = color || '#162438';
      cx.fillRect(0, 0, 512, 128);
      cx.strokeStyle = '#f4d35e'; cx.lineWidth = 8; cx.strokeRect(6, 6, 500, 116);
      cx.fillStyle = '#ffffff'; cx.font = 'bold 52px sans-serif';
      cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillText(text || '', 256, 66);
    }
    var tex = new T.CanvasTexture(cv);
    var sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sp.scale.set((w || 16), (h || 4), 1);
    return sp;
  }
  function makeCar(color, number, isPlayer) {
    var g = new T.Group();
    function part(w, h, d, c, x, y, z) {
      var m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshLambertMaterial({ color: c }));
      m.position.set(x, y, z); m.castShadow = true; g.add(m); return m;
    }
    part(4.3, 0.72, 2.1, color, 0, 0.75, 0);
    part(2.1, 0.62, 1.86, isPlayer ? 0x1c2b3d : color, -0.2, 1.34, 0);
    part(0.24, 0.42, 1.88, 0xaee2ff, 0.82, 1.36, 0); // 前风挡
    part(0.52, 0.22, 2.25, isPlayer ? 0xf4d35e : 0x222832, 1.92, 0.60, 0); // 前唇
    part(1.45, 0.18, 2.35, isPlayer ? 0xd9382e : 0x2b3442, -1.85, 1.28, 0); // 尾翼
    part(0.16, 0.62, 0.16, 0x2b3442, -1.72, 0.98, 0.95);
    part(0.16, 0.62, 0.16, 0x2b3442, -1.72, 0.98, -0.95);
    [[-1.35, 1.08], [-1.35, -1.08], [1.35, 1.08], [1.35, -1.08]].forEach(function (p) {
      var w = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 0.28, 10), new T.MeshLambertMaterial({ color: 0x1d2026 }));
      w.rotation.x = Math.PI / 2; w.position.set(p[0], 0.42, p[1]); g.add(w);
    });
    if (number) {
      var tag = labelSprite(String(number), isPlayer ? '#d9382e' : '#243548', 2.0, 0.5);
      tag.position.set(0, 1.95, 0);
      g.add(tag);
    }
    g.userData = { number: number, color: color, isPlayer: !!isPlayer };
    return g;
  }
  function makeRibbon(scene, curve, width, offset, color, segments, altColor) {
    var n = segments || 220, pos = [], idx = [], col = [];
    var c1 = new T.Color(color), c2 = altColor !== undefined ? new T.Color(altColor) : c1;
    var up = new T.Vector3(0, 1, 0);
    for (var i = 0; i <= n; i++) {
      var u = i / n;
      var p = curve.getPointAt(u % 1);
      var t = curve.getTangentAt(u % 1).normalize();
      var r = new T.Vector3().crossVectors(t, up).normalize();
      var a = p.clone().addScaledVector(r, offset - width / 2);
      var b = p.clone().addScaledVector(r, offset + width / 2);
      var y = i % 8 < 4 ? c1 : c2;
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
      col.push(y.r, y.g, y.b, y.r, y.g, y.b);
      if (i < n) { var k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    var m = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
    scene.add(m);
    return m;
  }

  // 赛道旁松树/阔叶树（沿赛道两侧分布，不侵占车道）
  function addTrackTree(scene, x, z, scale, dark) {
    var g = new T.Group();
    var trunk = new T.Mesh(new T.CylinderGeometry(0.28, 0.38, 2.6, 6), new T.MeshLambertMaterial({ color: 0x6b4a30 }));
    trunk.position.y = 1.3; g.add(trunk);
    var leafMat = new T.MeshLambertMaterial({ color: dark ? 0x2f7d3a : 0x499c45, flatShading: true });
    [0, 1, 2].forEach(function (k) {
      var cone = new T.Mesh(new T.ConeGeometry(2.4 - k * 0.45, 3.4 - k * 0.3, 7), leafMat);
      cone.position.y = 3.2 + k * 1.75; g.add(cone);
    });
    g.position.set(x, 0, z); g.scale.setScalar(scale || 1);
    scene.add(g);
    return g;
  }

  // 起点 / 终点观众看台（带彩色观众与顶棚）
  function addGrandstand(scene, x, z, rotY, len) {
    var g = new T.Group();
    var w = len || 34;
    for (var stp = 0; stp < 4; stp++) {
      box(g, w, 1.0, 2.6, 0x748294, 0, 0.7 + stp * 1.0, stp * 2.6);
      var cnt = Math.floor(w / 2.7);
      for (var cr = 0; cr < cnt; cr++) {
        var hue = [0xe94b3c, 0x3c8ce9, 0xf4c542, 0x52b869, 0xb46de0, 0xf08a3c][(cr + stp) % 6];
        box(g, 1.3, 1.35, 1.1, hue, -w / 2 + 1.4 + cr * 2.7, 1.8 + stp * 1.0, stp * 2.6);
      }
    }
    box(g, w + 2, 0.5, 11, 0xd9382e, 0, 6.5, 5.0);
    g.position.set(x, 0, z); g.rotation.y = rotY || 0;
    scene.add(g);
    return g;
  }

  // 起点红绿灯灯架：红 / 黄 / 绿三灯 + 龙门架
  function makeStartLights(scene, sp, st, sr) {
    var g = new T.Group();
    box(g, 1.0, 8.0, 1.0, 0x26384e, 0, 4.0, -6.6);
    box(g, 1.0, 8.0, 1.0, 0x26384e, 0, 4.0, 6.6);
    box(g, 1.2, 1.0, 14.2, 0x26384e, 0, 8.0, 0);
    var lamps = [];
    [[0x3a1a1a, 6.6], [0x3a3218, 5.9], [0x173522, 5.2]].forEach(function (cfg, i) {
      var mat = new T.MeshBasicMaterial({ color: cfg[0] });
      var lamp = new T.Mesh(new T.SphereGeometry(0.55, 12, 10), mat);
      lamp.position.set(0.55, cfg[1], -2.0 + i * 2.0);
      g.add(lamp); lamps.push(lamp);
    });
    g.position.copy(sp); g.rotation.y = Math.atan2(-st.z, st.x);
    scene.add(g);
    void sr;
    return lamps;
  }
  function setTrafficLights(lamps, phase) {
    if (!lamps || lamps.length < 3) return;
    var off = [0x3a1a1a, 0x3a3218, 0x173522];
    var on = [0xff3b30, 0xffd60a, 0x34d058];
    var active = phase === 'red' ? 0 : (phase === 'yellow' ? 1 : (phase === 'green' ? 2 : -1));
    for (var i = 0; i < 3; i++) lamps[i].material.color.setHex(i === active ? on[i] : off[i]);
  }

  // ===== 赛车场 3D =====
  function buildRaceScene(track) {
    var scene = new T.Scene();
    scene.background = new T.Color(0x8fcbf2);
    scene.fog = new T.FogExp2(0xa8d6f2, 0.0018);
    scene.add(new T.HemisphereLight(0xe8f6ff, 0x5c7d48, 0.92));
    var sun = new T.DirectionalLight(0xfff3d4, 1.35);
    sun.position.set(120, 180, -90); sun.castShadow = true;
    sun.shadow.mapSize.width = 1024; sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.left = -180; sun.shadow.camera.right = 180;
    sun.shadow.camera.top = 180; sun.shadow.camera.bottom = -180;
    scene.add(sun);
    // 草地山脚平原
    var ground = new T.Mesh(new T.PlaneGeometry(1200, 1200), new T.MeshLambertMaterial({ color: 0x5da23c }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.08; ground.receiveShadow = true;
    scene.add(ground);
    // 远处山峦与太阳、云朵、彩虹（白天亮起来）
    var peaks = [[-240, -210, 95, 0x6f8a66], [-90, -260, 120, 0x7d9990], [150, -250, 105, 0x5f7c6c], [260, -160, 85, 0x7e9689]];
    peaks.forEach(function (p) {
      var m = new T.Mesh(new T.ConeGeometry(p[2], p[2] * 0.9, 7), new T.MeshLambertMaterial({ color: p[3], flatShading: true }));
      m.position.set(p[0], p[2] * 0.42, p[1]); scene.add(m);
      var cap = new T.Mesh(new T.ConeGeometry(p[2] * 0.34, p[2] * 0.3, 7), new T.MeshLambertMaterial({ color: 0xf0f5f8, flatShading: true }));
      cap.position.set(p[0], p[2] * 0.76, p[1]); scene.add(cap);
    });
    var sunDisc = new T.Mesh(new T.SphereGeometry(14, 16, 12), new T.MeshBasicMaterial({ color: 0xfff5c2, fog: false }));
    sunDisc.position.set(180, 185, -280); scene.add(sunDisc);
    var cloudMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, fog: false });
    for (var ci = 0; ci < 10; ci++) {
      var cg = new T.Group();
      for (var pj = 0; pj < 4; pj++) {
        var puff = new T.Mesh(new T.SphereGeometry(8 + (ci + pj) % 3 * 2, 10, 8), cloudMat);
        puff.position.set((pj - 1.5) * 9, (pj % 2) * 3, 0);
        puff.scale.set(1.4, 0.65, 0.9); cg.add(puff);
      }
      cg.position.set(-220 + ci * 48, 110 + (ci % 3) * 16, -230 - (ci % 2) * 30);
      scene.add(cg);
    }
    var rainbow = new T.Group();
    [0xff5a4e, 0xffa23a, 0xffdf4e, 0x6dd869, 0x4cc9f0, 0x4a7df0, 0xa66df0].forEach(function (c, i) {
      var arc = new T.Mesh(new T.TorusGeometry(78 + i * 2.2, 1.3, 5, 48, Math.PI),
        new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.42, fog: false, depthWrite: false }));
      rainbow.add(arc);
    });
    rainbow.position.set(-140, 14, -260); scene.add(rainbow);

    // 赛道曲线（体验赛与正式赛同一条）
    var pts = (track && track.points) || TR.GOLDENPORT;
    var vecs = pts.map(function (p) { return new T.Vector3(p[0] * 1.65, 0.06, p[1] * 1.65); });
    var curve = new T.CatmullRomCurve3(vecs, true, 'catmullrom', 0.4);
    makeRibbon(scene, curve, 10.5, 0, 0x3a414b, 260);                 // 沥青路面
    makeRibbon(scene, curve, 0.30, -4.75, 0xf2f5f8, 260);             // 左侧白线
    makeRibbon(scene, curve, 0.30, 4.75, 0xf2f5f8, 260);              // 右侧白线
    makeRibbon(scene, curve, 0.95, -5.55, 0xd9382e, 130, 0xf4f6f8);   // 红白路肩
    makeRibbon(scene, curve, 0.95, 5.55, 0xd9382e, 130, 0xf4f6f8);
    // 起终点格子线 + 拱门
    var sp = curve.getPointAt(0), st = curve.getTangentAt(0).normalize();
    var sr = new T.Vector3().crossVectors(st, new T.Vector3(0, 1, 0)).normalize();
    for (var gx = 0; gx < 10; gx++) {
      for (var gy = 0; gy < 2; gy++) {
        var cell = new T.Mesh(new T.PlaneGeometry(1.0, 1.0),
          new T.MeshBasicMaterial({ color: (gx + gy) % 2 ? 0x1d2026 : 0xf4f6f8, side: T.DoubleSide }));
        cell.rotation.x = -Math.PI / 2;
        cell.rotation.z = Math.atan2(st.z, st.x);
        cell.position.copy(sp).addScaledVector(sr, (gx - 4.5) * 1.0).addScaledVector(st, (gy - 0.5) * 1.0);
        cell.position.y = 0.12;
        scene.add(cell);
      }
    }
    var arch = new T.Group();
    box(arch, 1.0, 8.5, 1.0, 0x24354e, 0, 4.25, -6.6);
    box(arch, 1.0, 8.5, 1.0, 0x24354e, 0, 4.25, 6.6);
    box(arch, 1.2, 1.8, 14.2, 0xd9382e, 0, 8.6, 0);
    var archLabel = labelSprite((track && track.name) || '金港赛道', '#1a2c44', 12, 2.6);
    archLabel.position.set(0, 8.6, 0.7); arch.add(archLabel);
    arch.position.copy(sp); arch.rotation.y = Math.atan2(-st.z, st.x);
    scene.add(arch);
    // 护栏、轮胎墙与看台
    var tireRed = new T.MeshLambertMaterial({ color: 0xd9382e });
    var tireWhite = new T.MeshLambertMaterial({ color: 0xf4f6f8 });
    var tireGeo = new T.CylinderGeometry(0.55, 0.55, 1.0, 8);
    for (var i = 0; i < 40; i++) {
      var u = i / 40;
      var p = curve.getPointAt(u), tg = curve.getTangentAt(u).normalize();
      var rt = new T.Vector3().crossVectors(tg, new T.Vector3(0, 1, 0)).normalize();
      [-7.4, 7.4].forEach(function (off) {
        var tire = new T.Mesh(tireGeo, i % 2 ? tireRed : tireWhite);
        tire.position.copy(p).addScaledVector(rt, off); tire.position.y = 0.5;
        scene.add(tire);
      });
    }
    // 起点与终点观众看台：分列起终点线两侧，避免遮挡发车镜头
    var archRot = Math.atan2(-st.z, st.x);
    addGrandstand(scene, sp.x + sr.x * 30, sp.z + sr.z * 30, archRot, 38);
    addGrandstand(scene, sp.x - sr.x * 30, sp.z - sr.z * 30, archRot + Math.PI, 34);
    var fp = curve.getPointAt(0.985), ft = curve.getTangentAt(0.985).normalize();
    var fr = new T.Vector3().crossVectors(ft, new T.Vector3(0, 1, 0)).normalize();
    addGrandstand(scene, fp.x + fr.x * 28, fp.z + fr.z * 28, Math.atan2(-ft.z, ft.x), 32);
    // 起点红绿灯
    var lamps = makeStartLights(scene, sp, st, sr);
    setTrafficLights(lamps, 'red');
    // 赛道两侧树木（约 96 棵，距路面 12~34 米）
    var upVec = new T.Vector3(0, 1, 0);
    var treeCount = 0;
    for (var ti = 0; ti < 48; ti++) {
      var tu = ti / 48;
      var tp = curve.getPointAt(tu), tt = curve.getTangentAt(tu).normalize();
      var trt = new T.Vector3().crossVectors(tt, upVec).normalize();
      [-1, 1].forEach(function (sgn, si) {
        var off = 13 + ((ti * 7 + si * 11) % 19);
        var tx = tp.x + trt.x * sgn * off, tz = tp.z + trt.z * sgn * off;
        addTrackTree(scene, tx, tz, 0.9 + ((ti + si) % 4) * 0.22, (ti + si) % 3 === 0);
        treeCount++;
      });
    }
    return { scene: scene, curve: curve, length: curve.getLength(), rainbow: rainbow, sunDisc: sunDisc, lamps: lamps, trees: treeCount, stands: 3 };
  }

  function makeRacer(zodiacId, color, number, isPlayer) {
    var car = makeCar(color, number, isPlayer);
    var z = Z && Z.byId ? Z.byId(zodiacId) : null;
    if (CH && CH.create && z) {
      var driver = CH.create(zodiacId);
      driver.position.set(-0.35, 0.72, 0);
      driver.scale.setScalar(0.52);
      car.add(driver);
      car.userData.driver = driver;
    }
    return car;
  }

  function startRace(track, opts) {
    if (!T || !TR) return false;
    opts = opts || {};
    cancelRace();
    var tr = track || TR.byProvince('北京');
    var built = buildRaceScene(tr);
    var camera = new T.PerspectiveCamera(62, global.innerWidth / Math.max(1, global.innerHeight), 0.2, 900);
    var palette = [0xe94b3c, 0x2f8fe0, 0xf2c14e, 0x52b869, 0xb46de0, 0xf08a3c, 0x3ac0c0, 0xef6fa8, 0x7d8ff0, 0x96c93c, 0xd96b4a, 0x4b8f8f];
    var zodiacs = Z && Z.LIST ? Z.LIST : Z.ZODIACS;
    var racers = [];
    // 最多 12 名选手同场：玩家车 + 11 位生肖车
    var aiCount = Math.max(0, Math.min(MAX_RACERS - 1, 11));
    // 每辆车本局的撞车计划：10% 概率在赛程 18%–73% 之间的某个位置撞车并坏在路上（GM 玩家车不撞车）
    var crashChance = (typeof opts.crashChance === 'number') ? opts.crashChance : RACE_CRASH_CHANCE;
    var isGm = !!opts.gm;
    function rollCrash() { return Math.random() < crashChance ? (0.18 + Math.random() * 0.55) : 0; }
    var pCar = makeRacer(opts.zodiac || 'rat', 0xe6392f, '1', true);
    built.scene.add(pCar);
    racers.push({ obj: pCar, u: 0.002, speed: RACE_BASE_SPEED, baseSpeed: RACE_BASE_SPEED, lateral: 0, ai: false, finished: false, finishTime: 0, zodiac: opts.zodiac || 'rat', color: 0xe6392f, number: '1', name: '你', crashed: false, crashAt: isGm ? 0 : rollCrash() });
    for (var i = 0; i < aiCount; i++) {
      var zid = zodiacs[i % zodiacs.length].id;
      var c = palette[i % palette.length];
      var car = makeRacer(zid, c, String(i + 2), false);
      built.scene.add(car);
      var lane = ((i % 4) - 1.5) * 1.7;
      // 每位生肖车手速度在基准的 90%–110% 之间随机（行驶中每一刻也限制在这个区间内）
      var spd = RACE_BASE_SPEED * (RACE_SPEED_MIN_MUL + Math.random() * (RACE_SPEED_MAX_MUL - RACE_SPEED_MIN_MUL));
      var zinfo = (Z && Z.byId) ? Z.byId(zid) : null;
      racers.push({
        obj: car, u: 0.006 + i * 0.0022,
        speed: spd, lateral: lane,
        ai: true, finished: false, finishTime: 0, baseSpeed: spd,
        lane: lane, phase: i * 0.9, zodiac: zid, color: c,
        number: String(i + 2), name: zinfo ? zinfo.name : zid,
        crashed: false, crashAt: rollCrash()
      });
    }
    var aiMaxSpeed = Math.max.apply(null, racers.slice(1).map(function (v) { return v.baseSpeed; }));
    var aiMinSpeed = Math.min.apply(null, racers.slice(1).map(function (v) { return v.baseSpeed; }));
    raceState = {
      track: tr, scene: built.scene, curve: built.curve, length: built.length,
      rainbow: built.rainbow, sunDisc: built.sunDisc,
      trees: built.trees, stands: built.stands,
      camera: camera, racers: racers, player: racers[0], lamps: built.lamps,
      gm: isGm, gmSpeed: RACE_GM_MUL * aiMaxSpeed, aiMaxSpeed: aiMaxSpeed, aiMinSpeed: aiMinSpeed,
      crashCount: 0,
      countdown: 4.2, lightPhase: 'red',
      cameraMode: CAMERA_MODES.indexOf(opts.cameraMode) >= 0 ? opts.cameraMode : 'chase',
      driveMode: opts.driveMode === 'manual' ? 'manual' : 'cruise',
      input: { throttle: false, brake: false, reverse: false, left: false, right: false },
      elapsed: 0, collisions: 0, collisionCooldown: 0, shake: 0,
      done: typeof opts.done === 'function' ? opts.done : null,
      onTick: typeof opts.onTick === 'function' ? opts.onTick : null,
      onEvent: typeof opts.onEvent === 'function' ? opts.onEvent : null
    };
    updateRaceTransforms(0);
    return true;
  }
  function setRaceCamera(mode) {
    if (!raceState) return null;
    if (CAMERA_MODES.indexOf(mode) >= 0) raceState.cameraMode = mode;
    return raceState.cameraMode;
  }
  function setRaceDriveMode(mode) {
    if (!raceState) return null;
    raceState.driveMode = mode === 'manual' ? 'manual' : 'cruise';
    return raceState.driveMode;
  }
  function setRaceInput(patch) {
    if (!raceState || !patch) return null;
    Object.keys(patch).forEach(function (k) {
      if (Object.prototype.hasOwnProperty.call(raceState.input, k)) raceState.input[k] = !!patch[k];
    });
    return raceState.input;
  }
  function raceRank() {
    if (!raceState) return 1;
    var list = raceState.racers.slice().sort(function (a, b) {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.u - a.u;
    });
    return list.indexOf(raceState.player) + 1;
  }
  function getRaceStatus() {
    if (!raceState) return null;
    var r = raceState;
    var ais = r.racers.slice(1);
    var aiMax = Math.max.apply(null, ais.map(function (v) { return v.baseSpeed || 0; }));
    var aiMin = Math.min.apply(null, ais.map(function (v) { return v.baseSpeed || 0; }));
    return {
      track: r.track.name, province: r.track.province, lengthKm: r.track.lengthKm,
      progress: Math.round(clamp(r.player.u, 0, 1) * 1000) / 10,
      lap: RACE_LAPS, speedKmh: Math.round(r.player.speed * 3.2),
      rank: raceRank(), total: r.racers.length, maxRacers: MAX_RACERS, collisions: r.collisions,
      seconds: Math.round(r.elapsed * 10) / 10,
      cameraMode: r.cameraMode, driveMode: r.driveMode,
      countdown: r.countdown > 0 ? Math.ceil(r.countdown - 0.2) : 0,
      lightPhase: r.lightPhase, gm: !!r.gm,
      trees: r.trees || 0, stands: r.stands || 0, lamps: r.lamps ? r.lamps.length : 0,
      // 速度区间信息（供 HUD / 测试核对）：基准 40，其他车与普通玩家 90%–110%（36–44），GM = 其他车的 200%
      baseSpeed: RACE_BASE_SPEED, speedMin: RACE_BASE_SPEED * RACE_SPEED_MIN_MUL, speedMax: RACE_BASE_SPEED * RACE_SPEED_MAX_MUL,
      gmSpeed: r.gmSpeed || 0,
      gmRatio: r.gmSpeed && aiMax ? Math.round(r.gmSpeed / aiMax * 1000) / 10 : 0,
      playerSpeedMul: Math.round((r.player.speed / RACE_BASE_SPEED) * 1000) / 1000,
      aiSpeedMin: aiMin, aiSpeedMax: aiMax,
      aiSpeeds: ais.map(function (v) { return Math.round(v.speed * 100) / 100; }),
      crashChance: RACE_CRASH_CHANCE, crashCount: r.crashCount || 0,
      plannedCrashes: r.racers.filter(function (v) { return v.crashAt > 0; }).length,
      crashableCount: r.racers.filter(function (v) { return !(v === r.player && r.gm); }).length,
      crashed: r.racers.filter(function (v) { return v.crashed; }).map(function (v) { return { number: v.number, isPlayer: v === r.player, u: Math.round(v.u * 1000) / 1000 }; }),
      playerCrashed: !!r.player.crashed,
      rainbowVisible: !!(r.rainbow && r.rainbow.visible)
    };
  }
  // 撞车特效：车顶冒出一朵 💥（挂在车身上，随车一起停在原地）
  function attachCrashFx(v) {
    try {
      var sp = labelSprite('💥', '#7a1a12', 2.8, 2.8);
      sp.position.set(0, 2.9, 0);
      v.obj.add(sp);
    } catch (e) { /* 忽略 */ }
  }
  function updateRaceTransforms(dt) {
    var r = raceState;
    if (!r) return;
    var up = new T.Vector3(0, 1, 0);
    for (var i = 0; i < r.racers.length; i++) {
      var v = r.racers[i];
      var u = clamp(v.u, 0, 0.99999);
      var p = r.curve.getPointAt(u);
      var tg = r.curve.getTangentAt(u).normalize();
      var rt = new T.Vector3().crossVectors(tg, up).normalize();
      v.obj.position.copy(p).addScaledVector(rt, v.lateral);
      if (v.crashed) {
        // 撞坏在路上的车：歪斜停在赛道上，不再前进
        v.obj.position.y = 0.02;
        v.obj.rotation.y = Math.atan2(-tg.z, tg.x) + 0.55;
        v.obj.rotation.z = 0.26;
      } else {
        v.obj.position.y = 0.05;
        v.obj.rotation.y = Math.atan2(-tg.z, tg.x);
        v.obj.rotation.z = v.ai ? Math.sin(r.elapsed * 2 + v.phase) * 0.018 : 0;
      }
    }
    // 相机三视角
    var pl = r.player, pu = clamp(pl.u, 0, 0.99999);
    var pp = r.curve.getPointAt(pu), pt = r.curve.getTangentAt(pu).normalize();
    var pr = new T.Vector3().crossVectors(pt, up).normalize();
    var ppos = pp.clone().addScaledVector(pr, pl.lateral);
    var desired = new T.Vector3(), look = new T.Vector3();
    if (r.cameraMode === 'fpv') {
      desired.copy(ppos).addScaledVector(pt, 0.25).add(new T.Vector3(0, 1.85, 0));
      look.copy(ppos).addScaledVector(pt, 24).add(new T.Vector3(0, 1.5, 0));
    } else if (r.cameraMode === 'far') {
      desired.copy(ppos).addScaledVector(pt, -38).add(new T.Vector3(0, 52, 0));
      look.copy(ppos).addScaledVector(pt, 10);
    } else {
      desired.copy(ppos).addScaledVector(pt, -11.5).add(new T.Vector3(0, 4.6, 0));
      look.copy(ppos).addScaledVector(pt, 9).add(new T.Vector3(0, 1.5, 0));
    }
    if (r.shake > 0.01) {
      desired.x += (Math.random() - 0.5) * r.shake * 0.8;
      desired.y += (Math.random() - 0.5) * r.shake * 0.6;
      r.shake = Math.max(0, r.shake - dt * 2.2);
    }
    r.camera.position.lerp(desired, dt > 0 ? Math.min(1, dt * 6.5) : 1);
    r.camera.lookAt(look);
    if (r.sunDisc && r.sunDisc.material) r.sunDisc.lookAt(r.camera.position);
  }
  function tickRace(dt) {
    var r = raceState;
    if (!r) return;
    // 起步红绿灯倒计时：红灯 3 → 2 → 1，绿灯放行
    if (r.countdown > 0) {
      r.countdown = Math.max(0, r.countdown - dt);
      var ph = r.countdown > 2.4 ? 'red' : (r.countdown > 0.6 ? 'yellow' : 'green');
      r.lightPhase = ph;
      setTrafficLights(r.lamps, ph);
      updateRaceTransforms(dt);
      if (r.onTick) { try { r.onTick(getRaceStatus()); } catch (e) { /* 忽略 */ } }
      return;
    }
    if (r.lightPhase !== 'go') { r.lightPhase = 'go'; setTrafficLights(r.lamps, 'green'); }
    r.elapsed += dt;
    r.collisionCooldown = Math.max(0, r.collisionCooldown - dt);
    var pl = r.player;
    var base = RACE_BASE_SPEED, lo = base * RACE_SPEED_MIN_MUL, hi = base * RACE_SPEED_MAX_MUL;
    // 玩家速度：普通玩家定速巡航 100%（40）／手动油门 110%／松油门 90%／刹车 0／后退 -14，全部落在基准 90%–110% 区间；
    // GM 账号：速度 = 其他车（最快 AI）的 200%；刹车 / 后退对 GM 同样管用
    var gmTop = r.gmSpeed || hi * RACE_GM_MUL;
    var target;
    if (r.driveMode === 'cruise') {
      target = r.input.brake ? 0 : (r.gm ? gmTop : base);
    } else if (r.gm) {
      target = r.input.brake ? 0 : (r.input.reverse ? -20 : (r.input.throttle ? gmTop : gmTop * 0.8));
    } else {
      target = r.input.throttle ? hi : (r.input.reverse ? -14 : (r.input.brake ? 0 : lo));
    }
    var steer = (r.input.right ? 1 : 0) - (r.input.left ? 1 : 0);
    if (!pl.crashed) {
      pl.speed += (target - pl.speed) * Math.min(1, dt * 2.8);
      if (!r.gm && target > 0 && pl.speed > 0) pl.speed = clamp(pl.speed, lo, hi); // 普通玩家行驶速度始终控制在基准 90%–110%
      if (r.driveMode === 'cruise') {
        var tg = r.curve.getTangentAt(clamp(pl.u, 0, 0.99999));
        // 巡航自动沿赛道中心线微调
        pl.lateral += (0 - pl.lateral) * Math.min(1, dt * 1.4);
        void tg;
      } else {
        pl.lateral = clamp(pl.lateral + steer * dt * 6.0, -3.6, 3.6);
      }
      if (!pl.finished) {
        pl.u = clamp(pl.u + (pl.speed * dt) / r.length, 0, 1);
        if (pl.u >= 1) { pl.finished = true; pl.finishTime = r.elapsed; }
      }
    }
    // 11 位生肖 AI 沿正式赛道跑一圈（速度限制在基准 90%–110%）
    for (var i = 1; i < r.racers.length; i++) {
      var v = r.racers[i];
      if (v.finished || v.crashed) continue;
      var wobble = Math.sin(r.elapsed * 0.8 + v.phase) * 0.6;
      v.speed += (clamp(v.baseSpeed + wobble * 3, lo, hi) - v.speed) * Math.min(1, dt * 1.8);
      v.speed = clamp(v.speed, lo, hi);
      v.u += (v.speed * dt) / r.length;
      v.lateral = clamp(v.lane + Math.sin(r.elapsed * 0.6 + v.phase) * 0.35, -3.6, 3.6);
      if (v.u >= 1) { v.u = 1; v.finished = true; v.finishTime = r.elapsed; }
    }
    // 撞车判定：每辆车到达自己的 crashAt 位置时撞车（每局 10% 概率），坏在路上不再前进（GM 玩家车不撞车）
    var playerCrashedNow = false;
    for (var ci = 0; ci < r.racers.length; ci++) {
      var cv = r.racers[ci];
      if (cv.crashed || !cv.crashAt || cv.finished) continue;
      if (cv.u >= cv.crashAt) {
        cv.crashed = true; cv.u = cv.crashAt; cv.speed = 0;
        r.crashCount = (r.crashCount || 0) + 1;
        attachCrashFx(cv);
        if (r.onEvent) { try { r.onEvent({ type: 'crash', isPlayer: cv === pl, number: cv.number, name: cv.name || (cv === pl ? '你' : ''), zodiac: cv.zodiac, u: Math.round(cv.u * 1000) / 1000 }); } catch (e) { /* 忽略 */ } }
        if (cv === pl) playerCrashedNow = true;
      }
    }
    // 车辆碰撞（同圈近距：弹开 + 减速 + 计数；GM 无视碰撞；坏在路上的车也挡路）
    if (!r.gm && r.collisionCooldown <= 0 && !pl.finished && !pl.crashed) {
      for (var j = 1; j < r.racers.length; j++) {
        var o = r.racers[j];
        if (Math.abs(o.u - pl.u) < 0.008 && Math.abs(o.lateral - pl.lateral) < 1.9) {
          r.collisions += 1;
          r.collisionCooldown = 0.45;
          r.shake = 0.85;
          pl.speed *= 0.92;
          if (!r.gm && pl.speed > 0) pl.speed = clamp(pl.speed, lo, hi); // 碰撞后普通玩家速度仍不低于基准 90%
          o.speed = o.crashed ? 0 : clamp(o.speed * 0.88, lo, hi);
          var dir = pl.lateral >= o.lateral ? 1 : -1;
          pl.lateral = clamp(pl.lateral + dir * 0.7, -3.6, 3.6);
          o.lateral = clamp(o.lateral - dir * 0.7, -3.6, 3.6);
          break;
        }
      }
    }
    updateRaceTransforms(dt);
    var status = getRaceStatus();
    if (r.onTick) { try { r.onTick(status); } catch (e) { /* 忽略 */ } }
    if (pl.finished || playerCrashedNow) {
      var crashed = !!pl.crashed;
      var result = { rank: crashed ? r.racers.length : status.rank, total: status.total, coins: 0,
        collisions: r.collisions, seconds: Math.round(r.elapsed * 10) / 10,
        first: !crashed && status.rank === 1, crashed: crashed, crashCount: r.crashCount || 0,
        track: r.track.name, province: r.track.province, laps: RACE_LAPS };
      var done = r.done;
      cancelRace();
      if (done) done(result);
    }
  }
  function cancelRace() {
    if (raceState && raceState.scene) {
      raceState.scene.traverse(function (o) { if (o.geometry && o.geometry.dispose) o.geometry.dispose(); });
    }
    raceState = null;
  }

  // ===== 拳击馆 1V1 擂台赛 =====
  function buildBoxingScene() {
    var scene = new T.Scene();
    scene.background = new T.Color(0x111726);
    scene.fog = new T.Fog(0x111726, 30, 110);
    scene.add(new T.HemisphereLight(0x9ab4d8, 0x22283a, 0.55));
    var spot1 = new T.SpotLight(0xfff3d4, 2.6, 90, Math.PI / 5, 0.45);
    spot1.position.set(-4, 22, 4); spot1.target.position.set(-2, 1, 0); scene.add(spot1); scene.add(spot1.target);
    var spot2 = new T.SpotLight(0xd8ecff, 2.6, 90, Math.PI / 5, 0.45);
    spot2.position.set(4, 22, 4); spot2.target.position.set(2, 1, 0); scene.add(spot2); scene.add(spot2.target);
    // 拳击馆大厅
    box(scene, 46, 20, 40, 0x1b2236, 0, 10, -22);
    box(scene, 46, 20, 1, 0x171d2e, 0, 10, 20);
    box(scene, 1, 20, 42, 0x171d2e, -23, 10, 0);
    box(scene, 1, 20, 42, 0x171d2e, 23, 10, 0);
    // 阶梯观众席与彩色观众
    for (var row = 0; row < 4; row++) {
      box(scene, 40, 0.9, 2.2, 0x28324b, 0, 1.0 + row * 1.0, 10 + row * 2.2);
      for (var s = 0; s < 14; s++) {
        var c = [0xe94b3c, 0x3c8ce9, 0xf4c542, 0x52b869, 0xb46de0][(s + row) % 5];
        box(scene, 1.3, 1.4, 1.0, c, -17 + s * 2.6, 2.0 + row * 1.0, 10 + row * 2.2);
      }
    }
    // 擂台：12×12 台面 + 四角柱 + 三层围绳
    box(scene, 12.4, 1.1, 12.4, 0x27354e, 0, 0.55, 0);
    box(scene, 11.6, 0.12, 11.6, 0xe9eff7, 0, 1.16, 0);
    var corners = [[-5.8, -5.8, 0xd9382e], [5.8, -5.8, 0x2f8fe0], [-5.8, 5.8, 0x2f8fe0], [5.8, 5.8, 0xd9382e]];
    corners.forEach(function (c) {
      box(scene, 0.34, 2.9, 0.34, c[2], c[0], 2.55, c[1]);
    });
    [1.7, 2.25, 2.8].forEach(function (hy) {
      [[-5.8, -5.8, 5.8, -5.8], [5.8, -5.8, 5.8, 5.8], [5.8, 5.8, -5.8, 5.8], [-5.8, 5.8, -5.8, -5.8]].forEach(function (seg, i) {
        var len = Math.abs(seg[2] - seg[0]) || Math.abs(seg[3] - seg[1]);
        var rope = new T.Mesh(new T.CylinderGeometry(0.055, 0.055, len, 6),
          new T.MeshLambertMaterial({ color: i < 2 ? 0xd9382e : 0x2f8fe0 }));
        rope.rotation.z = seg[1] === seg[3] ? Math.PI / 2 : 0;
        rope.rotation.x = seg[0] === seg[2] ? Math.PI / 2 : 0;
        rope.position.set((seg[0] + seg[2]) / 2, hy + 0.5, (seg[1] + seg[3]) / 2);
        scene.add(rope);
      });
    });
    var sign = labelSprite('拳击擂台赛 · 1V1 · 20秒', '#1b2236', 12, 2.7);
    sign.position.set(0, 9.2, -18); scene.add(sign);
    return scene;
  }
  function makeBoxer(zid, gloveColor, x, z, faceDir) {
    var g = CH && CH.create ? CH.create(zid) : new T.Group();
    g.position.set(x, 1.22, z);
    g.rotation.y = faceDir > 0 ? Math.PI / 2 : -Math.PI / 2;
    g.scale.setScalar(1.18);
    var gloveMat = new T.MeshLambertMaterial({ color: gloveColor });
    var left = new T.Mesh(new T.SphereGeometry(0.28, 10, 8), gloveMat);
    var right = new T.Mesh(new T.SphereGeometry(0.28, 10, 8), gloveMat);
    left.position.set(0, 1.25, 0.55); right.position.set(0, 1.25, -0.55);
    g.add(left); g.add(right);
    g.userData = { gloves: [left, right], baseX: x, baseZ: z, zid: zid };
    return g;
  }
  function startBoxing(playerZodiac, opponentZodiac, opts) {
    if (!T || !CH) return false;
    opts = opts || {};
    cancelBoxing();
    var zs = (Z && (Z.LIST || Z.ZODIACS)) || [];
    var opp = opponentZodiac || (zs.length ? zs[Math.floor(Math.random() * zs.length)].id : 'tiger');
    if (opp === playerZodiac && zs.length > 1) {
      opp = zs[(zs.findIndex(function (z) { return z.id === playerZodiac; }) + 1) % zs.length].id;
    }
    var scene = buildBoxingScene();
    var pObj = makeBoxer(playerZodiac || 'rat', 0xd9382e, -2.4, 0, 1);
    var oObj = makeBoxer(opp, 0x2f8fe0, 2.4, 0, -1);
    scene.add(pObj); scene.add(oObj);
    var camera = new T.PerspectiveCamera(50, global.innerWidth / Math.max(1, global.innerHeight), 0.2, 160);
    camera.position.set(0, 6.4, 15.5); camera.lookAt(0, 2.0, 0);
    boxState = {
      scene: scene, camera: camera, playerObj: pObj, opponentObj: oObj,
      playerZodiac: playerZodiac || 'rat', opponentZodiac: opp,
      pHP: 100, oHP: 100, remaining: BOXING_SECONDS,
      lock: 0, dodgeUntil: 0, counterReady: false, aiTimer: 1.1,
      anim: { pPunch: 0, oPunch: 0, pHit: 0, oHit: 0, pDodge: 0 },
      elapsed: 0, hits: 0, done: typeof opts.done === 'function' ? opts.done : null,
      onTick: typeof opts.onTick === 'function' ? opts.onTick : null, finished: false
    };
    return true;
  }
  function getBoxingStatus() {
    if (!boxState) return null;
    var b = boxState;
    return {
      playerZodiac: b.playerZodiac, opponentZodiac: b.opponentZodiac,
      playerName: Z && Z.byId ? Z.byId(b.playerZodiac).name : b.playerZodiac,
      opponentName: Z && Z.byId ? Z.byId(b.opponentZodiac).name : b.opponentZodiac,
      playerHp: Math.max(0, Math.round(b.pHP)), opponentHp: Math.max(0, Math.round(b.oHP)),
      remaining: Math.max(0, Math.ceil(b.remaining)), seconds: BOXING_SECONDS,
      hits: b.hits, dodging: b.elapsed < b.dodgeUntil, counterReady: b.counterReady,
      locked: b.lock > 0
    };
  }
  var BOX_ACTIONS = { heavy: { dmg: 17, lock: 0.58 }, combo: { dmg: 22, lock: 0.48 }, dodge: { dmg: 0, lock: 0.18 } };
  function boxingAction(action) {
    if (!boxState || boxState.finished || boxState.lock > 0) return { ok: false, msg: '动作冷却中' };
    var cfg = BOX_ACTIONS[action];
    if (!cfg) return { ok: false, msg: '未知招式' };
    var b = boxState;
    b.lock = cfg.lock;
    if (action === 'dodge') {
      b.dodgeUntil = b.elapsed + 0.68;
      b.counterReady = true;
      b.anim.pDodge = 0.55;
      return { ok: true, action: action, damage: 0 };
    }
    var mult = b.counterReady ? 1.35 : 1;
    var dmg = Math.round(cfg.dmg * mult * (0.9 + Math.random() * 0.2));
    b.counterReady = false;
    b.oHP -= dmg;
    b.hits += 1;
    b.anim.pPunch = cfg.lock;
    b.anim.oHit = 0.35;
    return { ok: true, action: action, damage: dmg, counter: mult > 1 };
  }
  function tickBoxing(dt) {
    var b = boxState;
    if (!b || b.finished) return;
    b.elapsed += dt;
    b.remaining -= dt;
    b.lock = Math.max(0, b.lock - dt);
    Object.keys(b.anim).forEach(function (k) { b.anim[k] = Math.max(0, b.anim[k] - dt); });
    // 对手 AI 随机出招
    b.aiTimer -= dt;
    if (b.aiTimer <= 0) {
      b.aiTimer = 1.05 + Math.random() * 0.85;
      var roll = Math.random();
      if (roll < 0.16) {
        b.dodgeUntil = Math.max(b.dodgeUntil, 0); // 对手闪躲：下次攻击轻微减伤
        b.opponentObj.userData.dodge = 0.5;
      } else {
        var dmg = Math.round((roll < 0.58 ? 11 : 16) * (0.9 + Math.random() * 0.2));
        if (b.elapsed >= b.dodgeUntil) {
          b.pHP -= dmg;
          b.anim.pHit = 0.32;
        } else {
          dmg = 0; // 玩家成功闪躲
        }
        b.anim.oPunch = 0.42;
      }
    }
    // 角色动画：出拳前倾、受击后仰、闪躲侧移
    var po = b.playerObj, oo = b.opponentObj;
    po.position.x = po.userData.baseX + (b.anim.pDodge > 0 ? -Math.sin((b.anim.pDodge / 0.55) * Math.PI) * 1.1 : 0) + (b.anim.pPunch > 0 ? 0.55 : 0) - (b.anim.pHit > 0 ? 0.35 : 0);
    oo.position.x = oo.userData.baseX - (b.anim.oPunch > 0 ? 0.55 : 0) + (b.anim.oHit > 0 ? 0.4 : 0);
    po.rotation.z = b.anim.pHit > 0 ? -0.2 : (b.anim.pPunch > 0 ? 0.12 : 0);
    oo.rotation.z = b.anim.oHit > 0 ? 0.22 : (b.anim.oPunch > 0 ? -0.12 : 0);
    if (CH && CH.animate) { CH.animate(po, b.elapsed * 2.5, true); CH.animate(oo, b.elapsed * 2.5, true); }
    var st = getBoxingStatus();
    if (b.onTick) { try { b.onTick(st); } catch (e) { /* 忽略 */ } }
    if (b.pHP <= 0 || b.oHP <= 0 || b.remaining <= 0) {
      b.finished = true;
      var win = st.playerHp > st.opponentHp;
      var done = b.done;
      var result = { win: win, playerHp: st.playerHp, opponentHp: st.opponentHp,
        opponentZodiac: b.opponentZodiac, opponentName: st.opponentName,
        playerZodiac: b.playerZodiac, playerName: st.playerName,
        hits: b.hits, seconds: Math.round((BOXING_SECONDS - Math.max(0, b.remaining)) * 10) / 10 };
      cancelBoxing();
      if (done) done(result);
    }
  }
  function cancelBoxing() {
    if (boxState && boxState.scene) {
      boxState.scene.traverse(function (o) { if (o.geometry && o.geometry.dispose) o.geometry.dispose(); });
    }
    boxState = null;
  }

  function tick(dt, elapsed) {
    void elapsed;
    var total = clamp(dt, 0, 1.0);
    var steps = Math.max(1, Math.ceil(total / 0.05));
    var step = total / steps;
    if (raceState) {
      for (var i = 0; i < steps && raceState; i++) tickRace(step);
      if (raceState) global.XS_WORLD && global.XS_WORLD.renderExternal && global.XS_WORLD.renderExternal(raceState.scene, raceState.camera);
    } else if (boxState) {
      for (var j = 0; j < steps && boxState; j++) tickBoxing(step);
      if (boxState) global.XS_WORLD && global.XS_WORLD.renderExternal && global.XS_WORLD.renderExternal(boxState.scene, boxState.camera);
    }
  }

  global.XS_SPORTS = {
    RACE_LAPS: RACE_LAPS,
    MAX_RACERS: MAX_RACERS,
    RACE_BASE_SPEED: RACE_BASE_SPEED,
    RACE_SPEED_MIN_MUL: RACE_SPEED_MIN_MUL,
    RACE_SPEED_MAX_MUL: RACE_SPEED_MAX_MUL,
    RACE_CRASH_CHANCE: RACE_CRASH_CHANCE,
    RACE_GM_MUL: RACE_GM_MUL,
    BOXING_SECONDS: BOXING_SECONDS,
    CAMERA_MODES: CAMERA_MODES.slice(),
    isActive: function () { return !!(raceState || boxState); },
    isRacing: function () { return !!raceState; },
    isBoxing: function () { return !!boxState; },
    tick: tick,
    startRace: startRace,
    setRaceCamera: setRaceCamera,
    setRaceDriveMode: setRaceDriveMode,
    setRaceInput: setRaceInput,
    getRaceStatus: getRaceStatus,
    raceRank: raceRank,
    cancelRace: cancelRace,
    startBoxing: startBoxing,
    boxingAction: boxingAction,
    getBoxingStatus: getBoxingStatus,
    cancelBoxing: cancelBoxing
  };
})(window);
