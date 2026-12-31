/* 3D 名山世界 — 魔兽世界式奇幻画风：高饱和手绘色板、硬朗 cel 阴影、天蓝大气透视、奇幻风车彩旗与水晶 */
(function (global) {
  'use strict';

  var T = global.THREE;
  var CH = global.XS_CHARACTERS;
  var D = global.XS_DATA;
  var TOON = global.XS_TOON;
  var SIZE = 280, HALF = SIZE / 2;

  // 魔兽世界式画风基准色板（参考 levy-street/world-of-claudecraft 的 biome palette / fog / light 预设）
  // 注：Three r149 legacy 色彩管理下材质色按线性值参与光照，再经 ACES + sRGB 输出会整体提亮，
  // 因此这里选用更深、更饱和的原始色，渲染后才是 WoW 那种明亮鲜艳的手绘色。
  var WOW = {
    skyTop: 0x1f5fc4, skyMid: 0x3f8ee0, skyHorizon: 0x9fd0f2, skyLow: 0x7fb6e4,
    fog: 0x5c9cd6,
    grass: 0x4a9a2a, grassDark: 0x2c6e2e, grassYellow: 0x86b83a, dirt: 0x8e6c44,
    rock: 0x7f868c, snow: 0xe6eef4, water: 0x1f86cc,
    shadowTint: 0x5a73c8,
    leafGreen: 0x3f9a30, leafDeep: 0x1f7a34, leafLime: 0x7ab836
  };
  var WOW_TOON = { cel: true, edge: 0.44, soft: 0.02, shadowTint: WOW.shadowTint, saturation: 1.18, shadowFloor: 0.28 };

  // 把任意颜色向 WoW 高饱和手绘色板校正：提饱和 + 压暗（补偿 ACES + sRGB 输出提亮）
  function wowTone(color, sat, lift) {
    var c = color.isColor ? color.clone() : new T.Color(color);
    var hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    c.setHSL(hsl.h, clamp(hsl.s * (sat === undefined ? 1.50 : sat), 0, 0.95), clamp(hsl.l * (lift === undefined ? 0.80 : lift), 0.02, 0.9));
    return c;
  }
  function wowMat(color, opts) {
    var o = Object.assign({}, WOW_TOON, opts || {});
    return tMat(typeof color === 'string' || typeof color === 'number' ? wowTone(color).getHex() : color, o);
  }

  // 风格化材质快捷入口：XS_TOON 缺席时安全降级为原生材质
  function tMat(color, opts) {
    if (TOON) return TOON.m(color, opts);
    var p = { color: color, roughness: 0.92, metalness: 0 };
    if (opts && opts.map) p.map = opts.map;
    if (opts && opts.vertexColors) p.vertexColors = true;
    if (opts && opts.flatShading) p.flatShading = true;
    if (opts && opts.transparent) { p.transparent = true; p.opacity = opts.opacity || 1; }
    if (opts && opts.side) p.side = opts.side;
    return new T.MeshStandardMaterial(p);
  }
  function ink(obj, width) { if (TOON && obj) TOON.addInk(obj, width); return obj; }
  function tStd(params, opts) {
    var m = new T.MeshStandardMaterial(params);
    return TOON ? TOON.patch(m, opts || WOW_TOON) : m;
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function smoothstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function rngFactory(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  var mountain = null, terrainCfg = null;
  function ridgeCenter(z) {
    var amp = terrainCfg ? terrainCfg.ridgeAmp : 13;
    return amp * Math.sin((110 - z) * 0.026) + amp * 0.32 * Math.sin(z * 0.055);
  }
  function heightAt(x, z) {
    var c = terrainCfg || { relief: 98, rugged: 1.0 };
    var climb = smoothstep(115, -115, z);
    var base = c.relief * Math.pow(climb, 1.06);
    var off = x - ridgeCenter(z);
    var shoulder = -0.0052 * off * off * (0.75 + 0.35 * (c.rugged || 1));
    var detail = (2.6 * Math.sin(x * 0.072) * Math.cos(z * 0.058)
      + 1.4 * Math.sin(x * 0.16 + z * 0.11)
      + 0.65 * Math.cos(x * 0.31 - z * 0.23)) * (c.rugged || 1);
    return base + shoulder + detail;
  }

  var scene, camera, renderer, canvas, clock;
  var trailCurve, hiker, sunLight, hemiLight, fillLight, skyMat, sunDisc;
  var weatherParticles = {}, cloudGroup = null, smokePoints = null;
  var toonCloudMat = null, grassMesh = null;
  var mistGroup = null, birdGroup = null, waterMesh = null;
  var wowPropsGroup = null, windmillBlades = [], bannerFlags = [], glowCrystals = [];
  var locoState = null;
  var scenicMode = null, scenicGroup = null, scenicLight = null, scenicFlames = [], scenicSteam = null;
  var texGround = null, texStone = null, texWood = null, texMist = null;
  var targetProgress = 0, currentProgress = 0;
  var viewMode = 'chase';
  var orbitYaw = 0, orbitPitch = 0.14, chaseDistance = 12.0;
  var dragging = false, lastX = 0, lastY = 0;
  var weatherId = 'cloudy', timeMinutes = 0, disasterId = null, weatherBg = 0xd4d9d6;
  var lightningMesh = null, lightningTimer = 0, flashLight = null, shake = 0, lightningStrikes = 0;
  var lightningNextAt = 0, lightningUntil = 0; // 用累计时间驱动落雷，避免帧循环被节流时闪电不触发
  var teammateGroup = null, teammates = [], showcase = false, showcaseYaw = 0;
  var fallenGroup = null; // 山道旁倒地的生肖（累倒歇息的路人 + 动态倒地的同行者）
  var cablewayGroup = null, cableCars = []; // 山场索道钢索 / 支架 / 吊椅或吊箱
  var cableRide = null; // 乘坐缆车动画：{ t, dur, car }
  var summitOrbit = null; // 登顶后 360° 环绕镜头：{ t, dur, start }
  var travelGroup = null, travelUnits = {}, travelKind = null; // GM 火车/汽车/飞机/火箭行进特效
  var travelAnim = null; // GM 交通工具沿山道行进动画：{ t0, dur, from, segments, lastSeg }
  var championDescent = null; // 登顶第一名奖励：坐飞机 / 开越野车下山（定速巡航 / 手动 + 三种视角）
  var restroomGroup = null; // 沿途洗手间
  var carnivalGroup = null, carnivalInfo = null, carnivalBalloons = []; // 3% 概率出现的美食嘉年华
  var podiumGroup = null, podiumOn = false, podiumRank = 1, podiumBase = null, podiumSnap = false;
  var landmarkSigns = [];
  var playerZodiac = 'rat', playerLabel = '', playerMood = 'normal';
  var ready = false;
  // 本轮新增：夜间模式 / 野生动物 / 瀑布 / 吊桥与山洞
  var baseSun = 1.46, baseHemi = 0.55, baseFog = 0.0058, baseBg = 0x68a4dc, baseGlow = 0.72;
  var nightOverride = null; // null=按游戏时钟自动（08:00 出发，16:00 以后夜间），true/false=手动切换
  var wildlifeGroup = null, wildlifeList = [];
  var waterfallGroup = null, waterfallTex = null, waterfallMist = null;
  var trailBridgeGroup = null, trailCaveGroup = null, trailFeatures = { bridge: false, cave: false };
  // 第二十五轮：白天明亮的太阳 / 云朵 / 彩虹（仅白天可见，16:00 后夜间自动隐藏）
  var rainbowGroup = null, daySunVisible = true;

  // 程序化材质纹理：无需外部图片，给地形、石阶、木屋与云雾增加真实微观细节
  function makeTex(kind, repX, repY) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    var cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    var cx = cv.getContext('2d');
    if (!cx) return null;
    var rng = rngFactory(kind.length * 9137 + 17);
    var i, x, y, r;
    if (kind === 'mist') {
      var gr = cx.createRadialGradient(128, 128, 8, 128, 128, 126);
      gr.addColorStop(0, 'rgba(255,255,255,0.68)');
      gr.addColorStop(0.45, 'rgba(255,255,255,0.30)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      cx.fillStyle = gr; cx.fillRect(0, 0, 256, 256);
    } else if (kind === 'wood') {
      cx.fillStyle = '#d9c3a5'; cx.fillRect(0, 0, 256, 256);
      for (i = 0; i < 65; i++) {
        y = rng() * 256;
        cx.strokeStyle = 'rgba(92,62,38,' + (0.06 + rng() * 0.12) + ')';
        cx.lineWidth = 0.8 + rng() * 2;
        cx.beginPath(); cx.moveTo(0, y);
        cx.bezierCurveTo(80, y + (rng() - 0.5) * 8, 170, y + (rng() - 0.5) * 8, 256, y + (rng() - 0.5) * 4);
        cx.stroke();
      }
    } else {
      cx.fillStyle = kind === 'stone' ? '#e3e0d8' : '#f4f1e9';
      cx.fillRect(0, 0, 256, 256);
      for (i = 0; i < 1400; i++) {
        x = rng() * 256; y = rng() * 256; r = 0.6 + rng() * 3.2;
        var a = kind === 'stone' ? (0.04 + rng() * 0.13) : (0.025 + rng() * 0.085);
        cx.fillStyle = rng() < 0.55 ? 'rgba(72,64,50,' + a + ')' : 'rgba(255,255,255,' + a + ')';
        cx.beginPath(); cx.arc(x, y, r, 0, Math.PI * 2); cx.fill();
      }
      if (kind === 'ground') {
        for (i = 0; i < 260; i++) {
          x = rng() * 256; y = rng() * 256;
          cx.strokeStyle = 'rgba(82,104,68,' + (0.05 + rng() * 0.09) + ')';
          cx.lineWidth = 0.8;
          cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + (rng() - 0.5) * 5, y - 3 - rng() * 5); cx.stroke();
        }
      } else {
        for (i = 0; i < 26; i++) {
          x = rng() * 256; y = rng() * 256;
          cx.strokeStyle = 'rgba(70,66,58,0.11)'; cx.lineWidth = 0.8;
          cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + (rng() - 0.5) * 28, y + (rng() - 0.5) * 28); cx.stroke();
        }
      }
    }
    var tex = new T.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(repX || 1, repY || 1);
    if (T.sRGBEncoding) tex.encoding = T.sRGBEncoding;
    return tex;
  }

  // 层叠远山、谷底云雾与盘旋飞鸟
  function buildAtmosphere() {
    var rng = rngFactory(8848);
    var rings = [
      { dist: 188, h: 46, tone: 0x7fb4e4, seed: 11 },
      { dist: 248, h: 72, tone: 0xa3cbf0, seed: 29 },
      { dist: 322, h: 98, tone: 0xc6e0f7, seed: 47 }
    ];
    rings.forEach(function (ring) {
      var seg = 72, verts = [], cols = [];
      var base = new T.Color(ring.tone);
      for (var i = 0; i <= seg; i++) {
        var a = (i / seg) * Math.PI * 2;
        var d = ring.dist + Math.sin(a * 7 + ring.seed) * 14 + (rng() - 0.5) * 8;
        var peak = ring.h * (0.52 + 0.26 * Math.abs(Math.sin(a * 3.5 + ring.seed)) +
          0.22 * Math.abs(Math.cos(a * 9.2 - ring.seed)));
        var x = Math.cos(a) * d, z = Math.sin(a) * d;
        verts.push(x, peak, z, x, -28, z);
        var top = base.clone().lerp(new T.Color(WOW.skyHorizon), 0.34);
        cols.push(top.r, top.g, top.b, base.r * 0.90, base.g * 0.92, base.b * 0.96);
      }
      var idx = [];
      for (var k = 0; k < seg; k++) {
        var p = k * 2;
        idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
      }
      var geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
      geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      var mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, fog: true }));
      mesh.userData.farHills = true;
      scene.add(mesh);
    });

    texMist = makeTex('mist', 1, 1);
    mistGroup = new T.Group();
    if (texMist) {
      for (var m = 0; m < 14; m++) {
        var ang = (m / 14) * Math.PI * 2 + rng() * 0.3;
        var dist2 = 72 + rng() * 90;
        var sp = new T.Sprite(new T.SpriteMaterial({
          map: texMist, color: 0xf3f5f2, transparent: true, opacity: 0.16 + rng() * 0.1, depthWrite: false
        }));
        var s = 44 + rng() * 38;
        sp.scale.set(s, s * 0.42, 1);
        sp.position.set(Math.cos(ang) * dist2, 8 + rng() * 22, Math.sin(ang) * dist2);
        sp.userData.baseY = sp.position.y;
        sp.userData.phase = rng() * Math.PI * 2;
        mistGroup.add(sp);
      }
    }
    scene.add(mistGroup);

    birdGroup = new T.Group();
    var wingMat = new T.MeshBasicMaterial({ color: 0x3d4b42, side: T.DoubleSide, fog: true });
    for (var b = 0; b < 12; b++) {
      var bird = new T.Group();
      var lw = new T.Mesh(new T.PlaneGeometry(0.95, 0.20), wingMat);
      lw.position.x = -0.48; lw.rotation.z = 0.22;
      var rw = new T.Mesh(new T.PlaneGeometry(0.95, 0.20), wingMat);
      rw.position.x = 0.48; rw.rotation.z = -0.22;
      bird.add(lw); bird.add(rw);
      bird.userData = { wingL: lw, wingR: rw, radius: 40 + rng() * 46, height: 42 + rng() * 34, speed: 0.09 + rng() * 0.08, phase: rng() * Math.PI * 2 };
      birdGroup.add(bird);
    }
    scene.add(birdGroup);
  }

  function makeSky() {
    var c = terrainCfg || {};
    var geo = new T.SphereGeometry(460, 32, 20);
    // WoW 天空：钴蓝高天 + 亮青中段 + 淡青白地平线（与地形主题 55% 混合，保留各山气质）
    var mixSky = function (themeHex, wowHex, k) {
      return new T.Color(themeHex || wowHex).lerp(new T.Color(wowHex), k);
    };
    skyMat = new T.ShaderMaterial({
      uniforms: {
        topColor: { value: mixSky(c.skyTop, WOW.skyTop, 0.62) },
        midColor: { value: mixSky(c.skyMid, WOW.skyMid, 0.62) },
        horizonColor: { value: mixSky(c.skyHorizon, WOW.skyHorizon, 0.55) },
        lowColor: { value: new T.Color(WOW.skyLow) },
        sunColor: { value: new T.Color(0xfff0c4) },
        sunDir: { value: new T.Vector3(0.4, 0.6, -0.7) },
        glow: { value: 1.0 }
      },
      vertexShader: 'varying vec3 vDir; void main(){ vDir=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 topColor,midColor,horizonColor,lowColor,sunColor,sunDir; uniform float glow; varying vec3 vDir;' +
        'float xsHash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }' +
        'void main(){' +
        'vec3 d=normalize(vDir); float t=clamp(d.y,0.0,1.0);' +
        'vec3 col=mix(horizonColor,midColor,smoothstep(0.0,0.24,pow(t,0.85)));' +
        'col=mix(col,topColor,smoothstep(0.20,0.88,pow(t,0.78)));' +
        'float haze=pow(1.0-smoothstep(-0.06,0.14,d.y),2.0);' +
        'col=mix(col,lowColor,haze*0.72);' +
        'float cosA=max(dot(d,normalize(sunDir)),0.0);' +
        'col+=sunColor*(pow(cosA,90.0)*0.85+pow(cosA,11.0)*0.32+pow(cosA,2.2)*0.10)*glow;' +
        'col+=(xsHash(gl_FragCoord.xy)-0.5)*0.008;' +
        'gl_FragColor=vec4(col,1.0); }',
      side: T.BackSide, depthWrite: false, fog: false
    });
    var dome = new T.Mesh(geo, skyMat);
    scene.add(dome);

    sunDisc = new T.Mesh(
      new T.SphereGeometry(9.5, 20, 14),
      new T.MeshBasicMaterial({ color: 0xfff6dc, fog: false, transparent: true, opacity: 0.86, depthWrite: false })
    );
    scene.add(sunDisc);

    // 手绘蓬松积云：底部平坦云腹 + 偏侧隆起云冠，三色渐变与银边
    cloudGroup = new T.Group();
    var rng = rngFactory(7311);
    toonCloudMat = TOON ? TOON.cloudMaterial(0) : new T.MeshLambertMaterial({ color: 0xfff8e8, transparent: true, opacity: 0.86, depthWrite: false });
    var puffGeo = new T.SphereGeometry(1, 12, 9);
    for (var i = 0; i < 15; i++) {
      var g = new T.Group();
      var belly = 5 + Math.floor(rng() * 4);
      var crown = 4 + Math.floor(rng() * 3);
      for (var j = 0; j < belly; j++) {
        var r = 5.5 + rng() * 4.5;
        var puff = new T.Mesh(puffGeo, toonCloudMat);
        puff.scale.set(r * 1.35, r * 0.52, r * 0.92);
        puff.position.set((j - (belly - 1) / 2) * 6.8 + (rng() - 0.5) * 3, (rng() - 0.5) * 1.4, (rng() - 0.5) * 4);
        g.add(puff);
      }
      for (var k = 0; k < crown; k++) {
        var cr = 5.0 + rng() * 5.0;
        var top = new T.Mesh(puffGeo, toonCloudMat);
        top.scale.set(cr * 1.05, cr * 0.95, cr * 0.9);
        top.position.set((k - (crown - 1) / 2) * 7.0 + 2.5, 4.0 + rng() * 4.5, (rng() - 0.5) * 5);
        g.add(top);
      }
      var ang = rng() * Math.PI * 2, dist = 135 + rng() * 140;
      var far = i >= 9;
      g.position.set(Math.cos(ang) * dist, (far ? 128 : 92) + rng() * 36, Math.sin(ang) * dist);
      g.scale.setScalar(far ? 1.7 : 1.15);
      g.userData.drift = (rng() * 0.6 + 0.35) * (i % 2 ? 1 : -1);
      cloudGroup.add(g);
    }
    scene.add(cloudGroup);
    makeRainbow();
  }

  // 七色彩虹拱：高饱和卡通半透明弧带，挂在晴朗白天的远空
  function makeRainbow() {
    rainbowGroup = new T.Group();
    var bands = [0xff5a4e, 0xffa23a, 0xffdf4e, 0x6dd869, 0x4cc9f0, 0x4a7df0, 0xa66df0];
    for (var i = 0; i < bands.length; i++) {
      var r = 56 + i * 1.85;
      var arc = new T.Mesh(
        new T.TorusGeometry(r, 1.05, 5, 56, Math.PI),
        new T.MeshBasicMaterial({ color: bands[i], transparent: true, opacity: 0.46, fog: false, depthWrite: false })
      );
      rainbowGroup.add(arc);
    }
    rainbowGroup.visible = true;
    scene.add(rainbowGroup);
  }

  function buildTerrain() {
    var c = terrainCfg;
    var geo = new T.PlaneGeometry(SIZE, SIZE, 192, 192);
    geo.rotateX(-Math.PI / 2);
    var pos = geo.attributes.position;
    var cols = [];
    var cLow = wowTone(c.low, 1.50, 0.80), cMid = wowTone(c.mid, 1.50, 0.78), cHigh = wowTone(c.high, 1.45, 0.78);
    var cRock = wowTone(c.rock || WOW.rock, 1.30, 0.80), cSnow = new T.Color(WOW.snow), col = new T.Color();
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i), z = pos.getZ(i);
      var y = heightAt(x, z);
      pos.setY(i, y);
      var rel = clamp(y / Math.max(40, c.relief), 0, 1);
      var slope = Math.abs(heightAt(x + 1.2, z) - y) + Math.abs(heightAt(x, z + 1.2) - y);
      col.copy(cLow).lerp(cMid, smoothstep(0.10, 0.56, rel)).lerp(cHigh, smoothstep(0.52, 0.96, rel));
      col.lerp(cRock, smoothstep(0.95, 2.25, slope) * 0.86);
      if (c.snow > 0 && rel > 1 - c.snow) {
        col.lerp(cSnow, smoothstep(1 - c.snow, 0.98, rel) * 0.9);
      }
      // 手绘感斑驳笔触：让草坡/岩壁/雪线之间呈现柔和色块过渡
      var v = 0.92 + 0.11 * Math.sin(x * 0.23 + z * 0.19) + 0.07 * Math.cos(x * 0.51 - z * 0.43)
        + 0.035 * Math.sin(x * 1.1 + z * 0.9);
      cols.push(clamp(col.r * v, 0, 1), clamp(col.g * v, 0, 1), clamp(col.b * v, 0, 1));
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    texGround = makeTex('ground', 18, 18);
    var terrain = new T.Mesh(geo, tMat(0xffffff, {
      vertexColors: true, map: texGround, cel: true, edge: 0.46, soft: 0.025, shadowTint: WOW.shadowTint, saturation: 1.16, shadowFloor: 0.34, roughness: 0.98
    }));
    terrain.receiveShadow = true;
    scene.add(terrain);

    // 水景主题：山脚溪流带（带细波纹贴图，随帧缓动）
    if (c.water) {
      var waterGeo = new T.PlaneGeometry(7.5, 250, 4, 40);
      waterGeo.rotateX(-Math.PI / 2);
      var wp = waterGeo.attributes.position;
      for (var w = 0; w < wp.count; w++) {
        var wz = wp.getZ(w), wx = wp.getX(w) + ridgeCenter(wz) - 16;
        wp.setXYZ(w, wx, heightAt(wx, wz) + 0.18, wz);
      }
      waterGeo.computeVertexNormals();
      var wtex = makeTex('stone', 2, 18);
      waterMesh = new T.Mesh(waterGeo, tStd({
        color: WOW.water, map: wtex, roughness: 0.16, metalness: 0.10, transparent: true, opacity: 0.88
      }, { cel: false, saturation: 1.12 }));
      scene.add(waterMesh);
    }
  }

  function buildTrail() {
    var amp = terrainCfg.ridgeAmp;
    var pts = [];
    for (var p = 0; p <= 100; p += 4) {
      var z = 110 - p * 2.2;
      var x = ridgeCenter(z) + amp * 0.45 * Math.sin(p * 0.19);
      pts.push(new T.Vector3(x, heightAt(x, z), z));
    }
    trailCurve = new T.CatmullRomCurve3(pts, false, 'catmullrom', 0.4);
    var isWall = terrainCfg.wall;

    var samples = 340, width = isWall ? 2.4 : 2.05;
    var positions = [], indices = [];
    for (var i = 0; i <= samples; i++) {
      var pt = trailCurve.getPointAt(i / samples);
      var tan = trailCurve.getTangentAt(i / samples);
      var len = Math.hypot(tan.x, tan.z) || 1;
      var nx = -tan.z / len, nz = tan.x / len;
      var lx = pt.x + nx * width, lz = pt.z + nz * width;
      var rx = pt.x - nx * width, rz = pt.z - nz * width;
      positions.push(lx, heightAt(lx, lz) + 0.30, lz);
      positions.push(rx, heightAt(rx, rz) + 0.30, rz);
      if (i < samples) { var b = i * 2; indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    var trail = new T.Mesh(geo, tMat(isWall ? 0xc9bba0 : 0xc2b49b, {
      cel: true, edge: 0.52, soft: 0.05, roughness: 0.94, side: T.DoubleSide
    }));
    trail.receiveShadow = true;
    scene.add(trail);

    // 石阶 / 城砖（带石材纹理）
    texStone = makeTex('stone', 1, 1);
    var stepGeo = new T.BoxGeometry(isWall ? 4.6 : 3.7, 0.16, 0.44);
    var stepMatA = tMat(isWall ? 0xbca98a : 0xd0c3aa, { map: texStone, cel: true, edge: 0.54, roughness: 0.9 });
    var stepMatB = tMat(isWall ? 0xa29279 : 0xb2a48c, { map: texStone, cel: true, edge: 0.54, roughness: 0.92 });
    var stepInst = new T.InstancedMesh(stepGeo, stepMatA, Math.ceil(samples / 3));
    var stepInstB = new T.InstancedMesh(stepGeo, stepMatB, Math.ceil(samples / 3));
    var dummy = new T.Object3D(), ia = 0, ib = 0;

    // 护栏立柱（普通山道）或城墙垛口（长城主题）
    var postGeo = isWall ? new T.BoxGeometry(0.85, 1.75, 2.6) : new T.CylinderGeometry(0.11, 0.13, 1.25, 6);
    var postMat = tMat(isWall ? 0xa6987d : 0x835238, { cel: true, edge: 0.54, roughness: 0.92 });
    var postInst = new T.InstancedMesh(postGeo, postMat, isWall ? 240 : 80);
    var crenelGeo = new T.BoxGeometry(0.65, 0.68, 0.55);
    var crenelInst = isWall ? new T.InstancedMesh(crenelGeo, postMat, 480) : null;
    var ip = 0, ic = 0;

    for (var s = 2; s < samples - 2; s += 3) {
      var t = s / samples;
      var q = trailCurve.getPointAt(t);
      var tg = trailCurve.getTangentAt(t);
      var angle = Math.atan2(tg.x, tg.z);
      dummy.position.set(q.x, heightAt(q.x, q.z) + 0.36, q.z);
      dummy.rotation.set(0, angle, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      if (s % 2) stepInst.setMatrixAt(ia++, dummy.matrix);
      else stepInstB.setMatrixAt(ib++, dummy.matrix);

      if (isWall) {
        var ln = Math.hypot(tg.x, tg.z) || 1;
        var px = -tg.z / ln, pz = tg.x / ln;
        [-1, 1].forEach(function (side) {
          if (ip >= postInst.count) return;
          var wx = q.x + px * side * 2.55, wz = q.z + pz * side * 2.55;
          dummy.position.set(wx, heightAt(wx, wz) + 1.05, wz);
          dummy.rotation.set(0, angle, 0);
          dummy.updateMatrix();
          postInst.setMatrixAt(ip++, dummy.matrix);
          if (crenelInst && s % 6 === 0 && ic < crenelInst.count - 1) {
            dummy.position.set(wx, heightAt(wx, wz) + 2.22, wz);
            dummy.updateMatrix();
            crenelInst.setMatrixAt(ic++, dummy.matrix);
          }
        });
      } else if (t > 0.32 && s % 9 === 0 && ip < postInst.count - 1) {
        var ln2 = Math.hypot(tg.x, tg.z) || 1;
        var nx2 = -tg.z / ln2, nz2 = tg.x / ln2;
        [-1, 1].forEach(function (side) {
          if (ip >= postInst.count) return;
          var x = q.x + nx2 * side * 2.35, z = q.z + nz2 * side * 2.35;
          dummy.position.set(x, heightAt(x, z) + 0.85, z);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          postInst.setMatrixAt(ip++, dummy.matrix);
        });
      }
    }
    stepInst.count = ia; stepInstB.count = ib; postInst.count = ip;
    stepInst.castShadow = stepInstB.castShadow = postInst.castShadow = true;
    stepInst.receiveShadow = stepInstB.receiveShadow = postInst.receiveShadow = true;
    scene.add(stepInst); scene.add(stepInstB); scene.add(postInst);
    if (crenelInst) { crenelInst.count = ic; crenelInst.castShadow = true; scene.add(crenelInst); }
  }

  function buildForest() {
    var c = terrainCfg;
    var rng = rngFactory(202610 + (mountain ? mountain.id.length * 97 : 0));
    var trailPts = [];
    for (var k = 0; k <= 70; k++) trailPts.push(trailCurve.getPointAt(k / 70));

    var trunks = [], pines = [], maples = [], bushes = [], rocks = [], colors = [], flowers = [], flowerCols = [];
    // 树冠配色按真实主题区分：只有秋色名山（香山等 autumn）才有红叶；
    // 高山/雪山为黄绿—墨绿，森林与纪念名山为翠绿—金黄，不再让所有山的枫叶都变红。
    var leafTheme = c.theme || 'forest';
    var leafPalette = leafTheme === 'autumn'
      ? [0xc93c12, 0xd45f10, 0xd99a18, 0xa81c10, 0xc47e14, 0x5f9c28]
      : leafTheme === 'imperial'
        ? [0x4f8a34, 0x6f9a3a, 0xa8962a, 0x3f7a30, 0x7f9a3c]
        : leafTheme === 'alpine'
          ? [0x3f8236, 0x5f9a34, 0x7f9a3a, 0x2f7a30, 0xa8942a]
          : [0x2f7d32, 0x3f9a3a, 0x5aa83c, 0x2c6e2e, 0x6f9a3a];
    var crownTopColor = leafTheme === 'autumn' ? 0xffd85a : (leafTheme === 'imperial' ? 0xe8c04a : (leafTheme === 'alpine' ? 0x9fbf4a : 0x8fbf4a));
    var flowerPalette = [0xf7cf2a, 0xf06a9a, 0xf4f4f4, 0x9a5cf0, 0xf04a32, 0x4fc0f0];
    var maxTrees = c.trees || 340;

    for (var i = 0; i < maxTrees * 4 && trunks.length < maxTrees; i++) {
      var x = (rng() - 0.5) * 230, z = (rng() - 0.5) * 230;
      var near = false;
      for (var j = 0; j < trailPts.length; j++) {
        var dx = x - trailPts[j].x, dz = z - trailPts[j].z;
        if (dx * dx + dz * dz < 38) { near = true; break; }
      }
      if (near) continue;
      var y = heightAt(x, z);
      var rel = clamp(y / Math.max(40, c.relief), 0, 1);
      // 林线以上树木明显稀疏，草甸与岩石取而代之
      if (c.snow > 0 && rel > 1 - c.snow * 0.75 && rng() < 0.72) {
        if (rocks.length < 120) rocks.push({ x: x, y: y, z: z, s: 0.7 + rng() * 1.5 });
        continue;
      }
      var scale = 0.72 + rng() * 1.18;
      trunks.push({ x: x, y: y, z: z, s: scale });
      var isPine = rng() < (c.pine || 0.45);
      if (isPine) pines.push({ x: x, y: y, z: z, s: scale });
      else {
        maples.push({ x: x, y: y, z: z, s: scale });
        colors.push(new T.Color(leafPalette[Math.floor(rng() * leafPalette.length)]));
      }
      if (rocks.length < 120 && rng() < 0.22) rocks.push({ x: x + 3, y: heightAt(x + 3, z), z: z, s: 0.5 + rng() * 1.2 });
    }
    // 草甸/灌木丛（高山与纪念性山更多）
    var bushCount = Math.round(160 + (c.grass || 0.1) * 360);
    for (var b = 0; b < bushCount; b++) {
      var bx = (rng() - 0.5) * 225, bz = (rng() - 0.5) * 225;
      bushes.push({ x: bx, y: heightAt(bx, bz), z: bz, s: 0.5 + rng() * 0.9 });
    }

    // 风吹草甸：沿古道两侧与开阔坡地成簇分布，手机端自动减半
    var grassCount = (global.innerWidth < 760 ? 1300 : 2400);
    var grassSpots = [], grassCols = [];
    var gPalette = leafTheme === 'alpine'
      ? [0x5a9c30, 0x74a838, 0x8fa83a, 0x3f7e2c]
      : leafTheme === 'imperial'
        ? [0x609a30, 0x8f9a2c, 0x4a8a2c, 0x3f7e2c]
        : leafTheme === 'autumn'
          ? [0x4f9628, 0x6aa832, 0xa8a832, 0xc48a24, 0x3f7e28]
          : [0x3f8e2c, 0x5aa238, 0x6faa3c, 0x347a2a];
    for (var g = 0; g < grassCount * 3 && grassSpots.length < grassCount; g++) {
      var along = trailCurve.getPointAt(rng());
      var side = (rng() < 0.5 ? -1 : 1) * (3.2 + Math.pow(rng(), 0.65) * 24);
      var gx = along.x + side, gz = along.z + (rng() - 0.5) * 14;
      if (gx < -132 || gx > 132 || gz < -132 || gz > 132) continue;
      var gy = heightAt(gx, gz);
      if (c.snow > 0 && gy / Math.max(40, c.relief) > 1 - c.snow * 0.55) continue;
      grassSpots.push({ x: gx, y: gy + 0.04, z: gz, s: 0.65 + rng() * 1.05, rot: rng() * Math.PI * 2 });
      grassCols.push(new T.Color(gPalette[Math.floor(rng() * gPalette.length)]));
      // 奇幻野花：草甸中点缀高饱和花丛
      if (flowers.length < 260 && rng() < 0.26) {
        var fx = gx + (rng() - 0.5) * 2.2, fz = gz + (rng() - 0.5) * 2.2;
        flowers.push({ x: fx, y: heightAt(fx, fz) + 0.16, z: fz, s: 0.8 + rng() * 0.9, rot: rng() * 6.28 });
        flowerCols.push(new T.Color(flowerPalette[Math.floor(rng() * flowerPalette.length)]));
      }
    }

    // 山石顶点色：顶部苔绿、底部岩灰，呈现手绘分块质感
    var rockGeo = new T.DodecahedronGeometry(1.35, 0);
    var rp = rockGeo.attributes.position, rcols = [];
    var rMoss = new T.Color(0x8f9f6d), rBase = new T.Color(c.rock || 0x8d8b82);
    for (var ri = 0; ri < rp.count; ri++) {
      var rr = clamp((rp.getY(ri) + 1.2) / 2.4, 0, 1);
      var rcol = rBase.clone().lerp(rMoss, smoothstep(0.45, 0.95, rr) * 0.55);
      rcols.push(rcol.r, rcol.g, rcol.b);
    }
    rockGeo.setAttribute('color', new T.Float32BufferAttribute(rcols, 3));

    var dummy = new T.Object3D();
    function inst(geo, material, list, posY, sx, sy, sz, tinted, extraColors) {
      if (!list.length) return null;
      var m = new T.InstancedMesh(geo, material, list.length);
      m.castShadow = true; m.receiveShadow = true;
      list.forEach(function (t, idx) {
        dummy.position.set(t.x, t.y + posY * t.s, t.z);
        dummy.scale.set(t.s * sx, t.s * sy, t.s * sz);
        dummy.rotation.set(0, t.rot !== undefined ? t.rot : idx * 1.13, 0);
        dummy.updateMatrix();
        m.setMatrixAt(idx, dummy.matrix);
        if (tinted) m.setColorAt(idx, (extraColors && extraColors[idx]) || colors[idx] || new T.Color(0xffffff));
      });
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      scene.add(m);
      return m;
    }

    var windOpts = { cel: true, wind: 0.015, sss: 0.40, rim: 0.20, sssColor: 0xe4f58a, rimColor: 0xc8ff8e, soft: 0.025, edge: 0.42, shadowTint: WOW.shadowTint, saturation: 1.16, shadowFloor: 0.32 };
    inst(new T.CylinderGeometry(0.18, 0.34, 2.8, 6),
      tMat(0x7a5236, { cel: true, wind: 0.004, roughness: 1, saturation: 1.10, shadowTint: WOW.shadowTint }), trunks, 1.30, 1, 1, 1);
    // 分层伞形松冠：三层渐亮，风吹摆动
    inst(new T.ConeGeometry(1.78, 2.65, 7),
      tMat(0x1f6b34, windOpts), pines, 3.25, 1, 1, 1, false);
    inst(new T.ConeGeometry(1.36, 2.45, 7),
      tMat(0x2a8240, windOpts), pines, 4.75, 1, 1, 1, false);
    inst(new T.ConeGeometry(0.92, 2.15, 7),
      tMat(0x3a9a44, windOpts), pines, 6.15, 1, 1, 1, false);
    // 蓬松多团枫冠：三团错位 + 顶部暖黄 + 底部冷绿
    var maplePalette = colors;
    inst(new T.IcosahedronGeometry(1.42, 2),
      tMat(0xffffff, { cel: true, wind: 0.022, sss: 0.46, rim: 0.22, roughness: 0.95, soft: 0.025, edge: 0.42, shadowTint: WOW.shadowTint, saturation: 1.20, shadowFloor: 0.32 }),
      maples, 3.05, 1.18, 0.92, 1.18, true, maplePalette);
    inst(new T.IcosahedronGeometry(1.06, 2),
      tMat(0xffffff, { cel: true, wind: 0.026, sss: 0.52, rim: 0.26, roughness: 0.95, soft: 0.025, edge: 0.42, shadowTint: WOW.shadowTint, saturation: 1.20, shadowFloor: 0.32 }),
      maples, 4.15, 1.12, 0.86, 1.12, true, maplePalette);
    inst(new T.IcosahedronGeometry(0.78, 1),
      tMat(crownTopColor, { cel: true, wind: 0.030, sss: 0.54, rim: 0.28, roughness: 0.95, soft: 0.025, edge: 0.42, shadowTint: WOW.shadowTint, saturation: 1.20, shadowFloor: 0.32 }),
      maples, 4.85, 1.0, 0.72, 1.0, false);
    inst(new T.IcosahedronGeometry(0.88, 1),
      tMat(c.grass > 0.4 ? 0x5a9a2e : 0x3a7e2c, { cel: true, wind: 0.036, sss: 0.40, rim: 0.16, roughness: 1, saturation: 1.16, shadowTint: WOW.shadowTint }),
      bushes, 0.55, 1.05, 0.62, 1.05);
    inst(rockGeo, tMat(0xffffff, { vertexColors: true, cel: true, edge: 0.46, roughness: 1, saturation: 1.10, shadowTint: WOW.shadowTint }),
      rocks, 0.62, 1.0, 0.74, 1.0);

    // 草叶簇：3 片交叉 V 折叶，底暗尖亮，不套 cel 硬带（避免草甸变死板单色）
    var bladeGeo = buildGrassGeometry();
    var grassMat = tMat(0xffffff, { cel: false, wind: 0.20, sss: 0.32, rim: 0.12, side: T.DoubleSide, roughness: 1, saturation: 1.16 });
    grassMesh = inst(bladeGeo, grassMat, grassSpots, 0, 1, 1, 1, true, grassCols);
    if (grassMesh) { grassMesh.castShadow = false; grassMesh.receiveShadow = true; }

    // 野花丛：五瓣小花 + 黄蕊，让草甸像魔兽世界一样鲜亮
    if (flowers.length) {
      var petalGeo = new T.CircleGeometry(0.16, 5);
      petalGeo.rotateX(-Math.PI / 2);
      var petalMat = tMat(0xffffff, { cel: false, side: T.DoubleSide, roughness: 0.9, saturation: 1.20 });
      var fm = inst(petalGeo, petalMat, flowers, 0.10, 1, 1, 1, true, flowerCols);
      if (fm) { fm.castShadow = false; fm.receiveShadow = false; }
      var coreMat = tMat(0xffd23c, { cel: false, roughness: 0.9, saturation: 1.15 });
      var core = inst(new T.SphereGeometry(0.07, 6, 5), coreMat, flowers, 0.12, 1, 1, 1);
      if (core) { core.castShadow = false; core.receiveShadow = false; }
    }
  }

  function buildGrassGeometry() {
    var pos = [], cols = [], idx = [], v = 0;
    var dark = new T.Color(0x3a3a3a), mid = new T.Color(0x6c6c6c), tip = new T.Color(0x9c9c9c);
    for (var a = 0; a < 3; a++) {
      var ang = a * Math.PI / 3;
      var dx = Math.cos(ang), dz = Math.sin(ang);
      var px = -dz, pz = dx;
      var w = 0.085, h = 0.44 + a * 0.08, lean = (a - 1) * 0.09;
      pos.push(-px * w, 0, -pz * w); cols.push(dark.r, dark.g, dark.b);
      pos.push(px * w, 0, pz * w); cols.push(dark.r, dark.g, dark.b);
      pos.push(lean * 0.45 + dx * 0.04, h * 0.55, lean * 0.45 + dz * 0.04); cols.push(mid.r, mid.g, mid.b);
      pos.push(lean + dx * 0.11, h, lean + dz * 0.11); cols.push(tip.r, tip.g, tip.b);
      idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      v += 4;
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  function roof(color, radius, height, sides) {
    var m = new T.Mesh(new T.ConeGeometry(radius, height, sides || 4),
      tMat(color, { cel: true, edge: 0.55, roughness: 0.78, flatShading: true }));
    m.castShadow = true; m.receiveShadow = true;
    return ink(m, 0.075);
  }
  function box(w, h, d, color) {
    var m = new T.Mesh(new T.BoxGeometry(w, h, d), tMat(color, { cel: true, edge: 0.55, roughness: 0.85 }));
    m.castShadow = true; m.receiveShadow = true;
    return ink(m, 0.055);
  }

  // 景点立体标牌（Canvas 贴图 Sprite）
  function makeSign(title, sub, accent) {
    try {
      var cv = document.createElement('canvas');
      if (!cv.getContext) return null;
      var ctx = cv.getContext('2d');
      if (!ctx) return null;
      cv.width = 384; cv.height = 112;
      ctx.fillStyle = 'rgba(40,32,26,0.84)';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(6, 6, 372, 100, 22);
      else ctx.rect(6, 6, 372, 100);
      ctx.fill();
      ctx.strokeStyle = accent || '#e6a952';
      ctx.lineWidth = 4; ctx.stroke();
      ctx.font = 'bold 36px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#fff8ea'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(title).slice(0, 12), 192, 44);
      ctx.font = '24px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#f0cf9a';
      ctx.fillText(String(sub || ''), 192, 82);
      var tex = new T.CanvasTexture(cv);
      var spr = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, opacity: 0.92, depthTest: true }));
      spr.scale.set(7.2, 2.1, 1);
      spr.renderOrder = 5;
      return spr;
    } catch (e) { return null; }
  }

  function buildLandmarks() {
    var route = D.ROUTE || [];
    var accent = '#' + new T.Color(terrainCfg.high).getHexString();
    route.forEach(function (n) {
      var t = n.progress / 100;
      var pt = trailCurve.getPointAt(t);
      var tan = trailCurve.getTangentAt(t);
      var ln = Math.hypot(tan.x, tan.z) || 1;
      var nx = -tan.z / ln, nz = tan.x / ln;
      var side = (route.indexOf(n) % 2 === 0 ? 1 : -1);
      var off = n.type === 'summit' ? 0 : (n.type === 'gate' || n.type === 'hall' || n.type === 'temple' ? 13.5 : 10.5) * side;
      var x = pt.x + nx * off, z = pt.z + nz * off;
      var g = new T.Group();
      g.position.set(x, heightAt(x, z), z);
      g.rotation.y = Math.atan2(tan.x, tan.z);

      var type = n.type;
      if (type === 'gate' || type === 'hall' || type === 'temple') {
        var wall = box(type === 'gate' ? 9.5 : 11, 4.6, 4, type === 'temple' ? 0xb23a24 : 0xa03422);
        wall.position.y = 2.3; g.add(wall);
        var r1 = roof(0xd49a22, type === 'gate' ? 7.8 : 9.2, 2.6, 4);
        r1.position.y = 5.7; r1.rotation.y = Math.PI / 4; g.add(r1);
        if (type === 'temple') {
          var r2 = roof(0x2f5fae, 5.8, 2.2, 4);
          r2.position.y = 8.6; r2.rotation.y = Math.PI / 4; g.add(r2);
        }
        var door = box(2.3, 3.1, 0.4, 0x3d2b24);
        door.position.set(0, 1.55, 2.2); g.add(door);
      } else if (type === 'villa') {
        var body = box(10, 4, 7, 0xcfc6b0); body.position.y = 2; g.add(body);
        var vr = roof(0x2f5fae, 8.5, 2.2, 4);
        vr.position.y = 5; vr.rotation.y = Math.PI / 4; g.add(vr);
      } else if (type === 'cave') {
        var rock = new T.Mesh(new T.DodecahedronGeometry(5.6, 0),
          tStd({ color: terrainCfg.rock, roughness: 1, flatShading: true }));
        rock.scale.set(1.35, 0.92, 1); rock.position.y = 2.7; rock.castShadow = true; g.add(rock);
        var mouth = box(2.5, 2.9, 1.4, 0x262925); mouth.position.set(0, 1.45, 4.2); g.add(mouth);
      } else if (type === 'pavilion') {
        var base = new T.Mesh(new T.CylinderGeometry(3.7, 4.1, 0.8, 8),
          tStd({ color: 0xb7ad99, roughness: 1 }));
        base.position.y = 0.4; base.receiveShadow = true; g.add(base);
        for (var c = 0; c < 6; c++) {
          var a = (c / 6) * Math.PI * 2;
          var col = new T.Mesh(new T.CylinderGeometry(0.19, 0.19, 3.5, 6),
            tStd({ color: 0x9e3b2a, roughness: 0.9 }));
          col.position.set(Math.cos(a) * 2.7, 2.45, Math.sin(a) * 2.7); col.castShadow = true; g.add(col);
        }
        var pr = roof(0x2f5fae, 5.0, 2.3, 8); pr.position.y = 5.3; g.add(pr);
      } else if (type === 'summit') {
        var plat = new T.Mesh(new T.CylinderGeometry(9.5, 10.5, 1.2, 12),
          tStd({ color: 0xa8a396, roughness: 1 }));
        plat.position.y = 0.6; plat.receiveShadow = true; g.add(plat);
        var stele = box(2.5, 6.8, 0.85, 0xd9cbb4); stele.position.set(-3.6, 4.3, -2); g.add(stele);
        var sr = roof(0x8d3b2b, 2.5, 1.3, 4); sr.position.set(-3.6, 8.0, -2); sr.rotation.y = Math.PI / 4; g.add(sr);
        var pav = roof(terrainCfg.wall ? 0x7d6a4c : 0xb3432e, 5.4, 2.9, 8); pav.position.set(3, 4.5, -3); g.add(pav);
        for (var pc = 0; pc < 6; pc++) {
          var pa = (pc / 6) * Math.PI * 2;
          var pillar = new T.Mesh(new T.CylinderGeometry(0.21, 0.21, 3.3, 6), tStd({ color: 0x8f3a2b }));
          pillar.position.set(3 + Math.cos(pa) * 3.4, 2.8, -3 + Math.sin(pa) * 3.4);
          pillar.castShadow = true; g.add(pillar);
        }
        if (terrainCfg.wall) {
          // 长城终点加烽火台
          var beacon = box(5.4, 5.0, 5.4, 0x9f927d); beacon.position.set(0, 3.1, -6.8); g.add(beacon);
        }
      }
      var sign = makeSign(n.icon + ' ' + n.name, n.alt + ' m · 著名景点', accent);
      if (sign) { sign.position.set(0, type === 'summit' ? 11.5 : 9.5, 0); g.add(sign); landmarkSigns.push(sign); }
      scene.add(g);
    });
  }

  // 补给站：暖光木屋 + 灯笼 + 补给箱 + 炊烟 + 标牌
  function buildStations() {
    var smokeAnchors = [];
    (D.SAFE_HOUSES || []).forEach(function (h) {
      var t = h.progress / 100;
      var pt = trailCurve.getPointAt(t);
      var tan = trailCurve.getTangentAt(t);
      var ln = Math.hypot(tan.x, tan.z) || 1;
      var nx = -tan.z / ln, nz = tan.x / ln;
      var x = pt.x + nx * 6.4, z = pt.z + nz * 6.4;
      var g = new T.Group();
      g.position.set(x, heightAt(x, z), z);
      g.rotation.y = Math.atan2(tan.x, tan.z);

      var base = box(6.0, 0.5, 4.8, 0x8c8273); base.position.y = 0.25; g.add(base);
      texWood = texWood || makeTex('wood', 2, 1);
      var walls = box(5.2, 3.1, 4.1, 0xb27c4f);
      if (texWood) walls.material.map = texWood;
      walls.position.y = 2.0; g.add(walls);
      var r = roof(0x2f5fae, 4.7, 2.1, 4); r.position.y = 4.5; r.rotation.y = Math.PI / 4; g.add(r);
      var chimney = box(0.85, 2.2, 0.85, 0x8b6a55); chimney.position.set(1.5, 5.2, -0.9); g.add(chimney);
      var winMat = new T.MeshBasicMaterial({ color: 0xffe09a });
      var win = new T.Mesh(new T.PlaneGeometry(1.4, 1.15), winMat); win.position.set(0, 2.2, 2.08); g.add(win);
      var door = box(1.3, 2.2, 0.22, 0x5e3c2b); door.position.set(-1.5, 1.6, 2.10); g.add(door);
      var crate = box(0.9, 0.85, 0.9, 0xc99650); crate.position.set(2.8, 0.75, 1.6); g.add(crate);
      var flag = new T.Mesh(new T.PlaneGeometry(1.6, 0.9), tStd({ color: 0xe86142, side: T.DoubleSide }));
      flag.position.set(-3.0, 4.6, 1.1); g.add(flag);
      var pole = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 5.0, 6), tStd({ color: 0x6d523c }));
      pole.position.set(-3.8, 2.9, 1.1); g.add(pole);
      var lamp = new T.PointLight(0xffcf7a, 1.35, 20);
      lamp.position.set(0, 2.8, 2.9); g.add(lamp);
      var sign = makeSign(h.icon + ' ' + h.name, '补给站 · 避险休整', '#f2c26b');
      if (sign) { sign.position.set(0, 7.8, 0); g.add(sign); }
      scene.add(g);
      smokeAnchors.push(new T.Vector3(x + 1.5, heightAt(x, z) + 6.4, z - 0.9));
    });
    // 炊烟粒子
    if (smokeAnchors.length) {
      var n = smokeAnchors.length * 26;
      var pos = new Float32Array(n * 3), origins = [];
      for (var i = 0; i < n; i++) {
        var a = smokeAnchors[i % smokeAnchors.length];
        origins.push(a);
        pos[i * 3] = a.x; pos[i * 3 + 1] = a.y + (i % 26) * 0.45; pos[i * 3 + 2] = a.z;
      }
      var sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(pos, 3));
      smokePoints = new T.Points(sg, new T.PointsMaterial({ color: 0xf3efe8, size: 0.62, transparent: true, opacity: 0.55, depthWrite: false }));
      smokePoints.userData.origins = origins;
      scene.add(smokePoints);
    }
  }

  // 真实山场索道：上下站房 + 钢索 + 支架 + 循环运行的吊椅 / 吊箱
  function buildCableways() {
    cablewayGroup = new T.Group();
    cableCars = [];
    (D.CABLEWAYS || []).forEach(function (cw, ci) {
      var t0 = clamp(cw.fromP / 100, 0.03, 0.95);
      var t1 = clamp(cw.toP / 100, 0.06, 0.96);
      var p0 = trailCurve.getPointAt(t0), p1 = trailCurve.getPointAt(t1);
      var tg0 = trailCurve.getTangentAt(t0), tg1 = trailCurve.getTangentAt(t1);
      var l0 = Math.hypot(tg0.x, tg0.z) || 1, l1 = Math.hypot(tg1.x, tg1.z) || 1;
      var side = cw.side || 1;
      var ax = p0.x + (-tg0.z / l0) * side * 13.5, az = p0.z + (tg0.x / l0) * side * 13.5;
      var bx = p1.x + (-tg1.z / l1) * side * 11.5, bz = p1.z + (tg1.x / l1) * side * 11.5;
      var towerH = 4.8;
      var A = new T.Vector3(ax, heightAt(ax, az) + towerH, az);
      var B = new T.Vector3(bx, heightAt(bx, bz) + towerH, bz);
      var mid = A.clone().add(B).multiplyScalar(0.5);
      var sag = clamp(A.distanceTo(B) * 0.055, 4, 16);
      var ctrl = mid.clone(); ctrl.y -= sag * 2.0;
      var curve = new T.QuadraticBezierCurve3(A, ctrl, B);

      // 双股钢索
      var pts = curve.getPoints(48);
      var cg = new T.BufferGeometry().setFromPoints(pts);
      var cableMat = new T.LineBasicMaterial({ color: 0x2c2a2a, transparent: true, opacity: 0.9 });
      var cable1 = new T.Line(cg, cableMat); cable1.position.y = 0.28; cablewayGroup.add(cable1);
      var cable2 = new T.Line(cg, cableMat); cable2.position.y = -0.28; cablewayGroup.add(cable2);

      function station(x, z, yaw, label, sub) {
        var g = new T.Group();
        g.position.set(x, heightAt(x, z), z);
        g.rotation.y = yaw;
        var base = box(4.4, 0.5, 3.4, 0x9a9488); base.position.y = 0.25; g.add(base);
        [-1.7, 1.7].forEach(function (px) {
          [-1.15, 1.15].forEach(function (pz) {
            var post = box(0.26, 3.2, 0.26, 0x7a5a3f); post.position.set(px, 1.9, pz); g.add(post);
          });
        });
        var r = roof(0x3a6fb0, 3.3, 1.5, 4); r.position.y = 4.9; r.rotation.y = Math.PI / 4; g.add(r);
        var cabin = box(2.9, 2.0, 2.0, 0xe8dcc0); cabin.position.y = 2.0; g.add(cabin);
        var win = new T.Mesh(new T.PlaneGeometry(1.4, 0.8), new T.MeshBasicMaterial({ color: 0xffe6a2 }));
        win.position.set(0, 2.25, 1.02); g.add(win);
        var sign = makeSign('🚡 ' + label, sub, '#7fd0ff');
        if (sign) { sign.position.set(0, 6.9, 0); sign.scale.set(6.2, 1.8, 1); g.add(sign); }
        cablewayGroup.add(g);
      }
      station(ax, az, Math.atan2(tg0.x, tg0.z), cw.name, '索道下站 · 继续徒步');
      station(bx, bz, Math.atan2(tg1.x, tg1.z), cw.name, '索道上站 · 临近山顶');

      // 支架
      [0.26, 0.52, 0.78].forEach(function (u) {
        var pt = curve.getPoint(u);
        var gy = heightAt(pt.x, pt.z);
        var h = Math.max(5, pt.y - gy - 0.8);
        var pylon = new T.Group();
        pylon.position.set(pt.x, gy, pt.z);
        var col = new T.Mesh(new T.CylinderGeometry(0.24, 0.42, h, 8), tMat(0x9a9b96, { cel: true, edge: 0.48, flatShading: true, saturation: 1.06, shadowTint: WOW.shadowTint }));
        col.position.y = h / 2; col.castShadow = true; pylon.add(ink(col, 0.06));
        var arm = box(2.4, 0.22, 0.3, 0x6d6f6c); arm.position.y = h; pylon.add(arm);
        [-0.5, 0.5].forEach(function (px) {
          var hang = box(0.12, 0.8, 0.12, 0x4b4b4b); hang.position.set(px, h - 0.25, 0); pylon.add(hang);
        });
        cablewayGroup.add(pylon);
      });

      // 吊椅（香山 / 慕田峪）与吊箱（云蒙山 / 八达岭）
      var nCars = cw.type === 'chair' ? 4 : 3;
      var carColors = [0xe85a3a, 0xf2c84a, 0x3f8fe8, 0x4fbf5a];
      for (var k = 0; k < nCars; k++) {
        var car = new T.Group();
        var colHex = carColors[(k + ci) % carColors.length];
        if (cw.type === 'chair') {
          var arm = box(0.1, 1.3, 0.1, 0x4b4b4b); arm.position.y = -0.65; car.add(arm);
          var seat = box(1.15, 0.18, 0.55, colHex); seat.position.y = -1.35; car.add(seat);
          var back = box(1.15, 0.7, 0.12, colHex); back.position.set(0, -1.0, -0.24); car.add(back);
          var bar = box(1.15, 0.1, 0.1, 0xf2c84a); bar.position.set(0, -0.8, 0.24); car.add(bar);
        } else {
          var hanger = box(0.12, 1.0, 0.12, 0x4b4b4b); hanger.position.y = -0.5; car.add(hanger);
          var gondola = box(1.45, 1.35, 1.35, colHex); gondola.position.y = -1.7; car.add(gondola);
          var glassMat = new T.MeshBasicMaterial({ color: 0xcdeeff });
          var paneF = new T.Mesh(new T.PlaneGeometry(1.0, 0.62), glassMat); paneF.position.set(0, -1.55, 0.69); car.add(paneF);
          var paneR = new T.Mesh(new T.PlaneGeometry(0.8, 0.62), glassMat); paneR.position.set(0.69, -1.55, 0); paneR.rotation.y = Math.PI / 2; car.add(paneR);
          var paneL = new T.Mesh(new T.PlaneGeometry(0.8, 0.62), glassMat); paneL.position.set(-0.69, -1.55, 0); paneL.rotation.y = -Math.PI / 2; car.add(paneL);
        }
        cablewayGroup.add(car);
        cableCars.push({ obj: car, curve: curve, offset: k / nCars + ci * 0.17, speed: cw.type === 'chair' ? 0.055 : 0.045, sway: k * 0.9 + ci });
      }
    });
    scene.add(cablewayGroup);
  }

  // 洗手间：蓝白生态公厕小站 + 立体标牌（入口与半山补给点旁各一处）
  function buildRestrooms() {
    restroomGroup = new T.Group();
    (D.RESTROOMS || []).forEach(function (r) {
      var t = clamp(r.p / 100, 0.03, 0.95);
      var pt = trailCurve.getPointAt(t), tan = trailCurve.getTangentAt(t);
      var ln = Math.hypot(tan.x, tan.z) || 1;
      var nx = -tan.z / ln, nz = tan.x / ln;
      var x = pt.x - nx * 5.9, z = pt.z - nz * 5.9;
      var g = new T.Group();
      g.position.set(x, heightAt(x, z), z);
      g.rotation.y = Math.atan2(tan.x, tan.z);
      var base = box(3.4, 0.42, 2.8, 0x9a9488); base.position.y = 0.21; g.add(base);
      var wall = box(3.0, 2.2, 2.4, 0xe9dfcb); wall.position.y = 1.5; g.add(wall);
      var band = box(3.06, 0.38, 2.46, 0x3f8f9a); band.position.y = 2.42; g.add(band);
      var rf = roof(0x2f6f7a, 2.55, 1.05, 4); rf.position.y = 3.1; rf.rotation.y = Math.PI / 4; g.add(rf);
      var door = box(0.85, 1.75, 0.12, 0x4f6f7a); door.position.set(-0.55, 1.3, 1.23); g.add(door);
      var door2 = box(0.85, 1.75, 0.12, 0xd08a4a); door2.position.set(0.55, 1.3, 1.23); g.add(door2);
      var board = new T.Mesh(new T.PlaneGeometry(0.86, 0.86), new T.MeshBasicMaterial({ color: 0x2f7fd0 }));
      board.position.set(0, 2.95, 1.35); g.add(board);
      var sign = makeSign('🚻 洗手间', '生态公厕 · 免费开放', '#7fd0ff');
      if (sign) { sign.position.set(0, 4.55, 0); sign.scale.set(5.2, 1.5, 1); g.add(sign); }
      restroomGroup.add(g);
    });
    scene.add(restroomGroup);
  }

  // 美食嘉年华（每局 3% 概率出现）：入口拱门 + 彩棚摊位 + 彩旗 + 气球 + 小摩天轮 + 暖光
  function buildCarnival() {
    carnivalGroup = new T.Group();
    carnivalBalloons = [];
    if (!carnivalInfo) return;
    var info = carnivalInfo;
    var t = clamp(info.progress / 100, 0.05, 0.92);
    var pt = trailCurve.getPointAt(t), tan = trailCurve.getTangentAt(t);
    var ln = Math.hypot(tan.x, tan.z) || 1;
    var nx = -tan.z / ln, nz = tan.x / ln;
    var cx = pt.x + nx * 15.5, cz = pt.z + nz * 15.5;
    var g = new T.Group();
    g.position.set(cx, heightAt(cx, cz), cz);
    g.rotation.y = Math.atan2(tan.x, tan.z);

    // 场地圆台
    var floor = new T.Mesh(new T.CylinderGeometry(8.4, 9.0, 0.55, 22), tStd({ color: 0xdcc9a4, roughness: 1 }));
    floor.position.set(0.6, 0.12, 0); floor.receiveShadow = true; g.add(floor);

    // 入口拱门（靠山道一侧，立体标牌）
    [-3.5, 3.5].forEach(function (pz, i) {
      var post = new T.Mesh(new T.CylinderGeometry(0.32, 0.38, 5.8, 8), tMat(i ? 0x3b7fd0 : 0xe2553f, { cel: true, edge: 0.5, roughness: 0.8 }));
      post.position.set(-6.9, 3.0, pz); post.castShadow = true; g.add(ink(post, 0.06));
      var bulb = new T.Mesh(new T.SphereGeometry(0.34, 8, 6), new T.MeshBasicMaterial({ color: 0xffe08a }));
      bulb.position.set(-6.9, 6.15, pz); g.add(bulb);
    });
    var beam = box(0.55, 0.62, 8.0, 0xf2c84a); beam.position.set(-6.9, 5.85, 0); g.add(beam);
    var sign = makeSign('🎪 ' + info.name, '按 F 进入 · 数值全满', '#ffd166');
    if (sign) { sign.position.set(-6.7, 7.55, 0); sign.scale.set(8.2, 2.35, 1); g.add(sign); }

    // 彩棚美食摊位
    var stallColors = [0xe86142, 0x3f8fe8, 0x4fbf5a, 0xf08a2e];
    var treats = [[0xf6d24a, 0xe8633c, 0xfff1d0], [0xff8fb1, 0xf2c84a, 0x9b6a3f], [0x8fd3f4, 0xf7e6b8, 0xe2553f], [0xa7e06f, 0xffd166, 0xf08a2e]];
    var stalls = [[-1.6, -4.3], [-1.6, 4.3], [2.9, -4.3], [2.9, 4.3]];
    stalls.forEach(function (s, si) {
      var st = new T.Group();
      st.position.set(s[0], 0.38, s[1]);
      var counter = box(3.1, 1.2, 1.5, 0xc98a4a); counter.position.y = 0.65; st.add(counter);
      var cloth = box(3.18, 0.16, 1.58, 0xfff1d0); cloth.position.y = 1.3; st.add(cloth);
      var canopy = roof(stallColors[si], 2.55, 1.15, 4);
      canopy.position.y = 3.55; canopy.rotation.y = Math.PI / 4; canopy.scale.set(1.25, 1, 0.92); st.add(canopy);
      [-0.95, 0.95].forEach(function (px) {
        var pole = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 2.7, 6), tStd({ color: 0x8a6a4a }));
        pole.position.set(px, 2.4, 0); st.add(pole);
      });
      for (var ti = 0; ti < 3; ti++) {
        var blob = new T.Mesh(new T.SphereGeometry(0.3, 8, 6), tStd({ color: treats[si][ti], roughness: 0.7 }));
        blob.position.set(-0.9 + ti * 0.9, 1.78, (ti % 2 ? 0.16 : -0.14)); blob.castShadow = true; st.add(blob);
      }
      g.add(st);
    });

    // 四角旗杆与三角彩旗串
    var flagColors = [0xe8483c, 0xf7c631, 0x3f8fe8, 0x4fbf5a, 0xa46be8, 0xf08a2e];
    [[-5.4, -6.2], [-5.4, 6.2], [5.4, -6.2], [5.4, 6.2]].forEach(function (pp) {
      var pole = new T.Mesh(new T.CylinderGeometry(0.1, 0.12, 5.0, 6), tStd({ color: 0x8a6a4a }));
      pole.position.set(pp[0], 2.9, pp[1]); pole.castShadow = true; g.add(pole);
    });
    function bunting(ax, az, bx, bz) {
      var n = 9, yaw = Math.atan2(-(bz - az), bx - ax);
      for (var i = 1; i < n; i++) {
        var u = i / n;
        var f = new T.Mesh(new T.PlaneGeometry(0.82, 0.55), tStd({ color: flagColors[i % flagColors.length], side: T.DoubleSide }));
        f.position.set(ax + (bx - ax) * u, 5.35 - Math.sin(u * Math.PI) * 0.9, az + (bz - az) * u);
        f.rotation.y = yaw;
        g.add(f);
      }
    }
    bunting(-5.4, -6.2, -5.4, 6.2);
    bunting(5.4, -6.2, 5.4, 6.2);
    bunting(-5.4, -6.2, 5.4, -6.2);
    bunting(-5.4, 6.2, 5.4, 6.2);

    // 气球簇（随风轻晃，由 updateScenery 驱动）
    var balloonColors = [0xe8483c, 0xf7c631, 0x3f8fe8, 0x4fbf5a, 0xa46be8, 0xff7fa8];
    [[-5.4, -6.2], [-5.4, 6.2], [5.4, -6.2], [5.4, 6.2], [-6.6, -3.6], [-6.6, 3.6]].forEach(function (bs, bi) {
      var cl = new T.Group();
      for (var k = 0; k < 4; k++) {
        var b = new T.Mesh(new T.SphereGeometry(0.56, 10, 8), tStd({ color: balloonColors[(bi + k) % balloonColors.length], roughness: 0.45 }));
        b.scale.set(1, 1.18, 1);
        b.position.set((k - 1.5) * 0.62, 0.55 + (k % 2) * 0.5, (k % 2 ? 0.25 : -0.2));
        cl.add(b);
        var str = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 2.6, 4), new T.MeshBasicMaterial({ color: 0xf5efe0 }));
        str.position.set(b.position.x, b.position.y - 1.55, b.position.z); cl.add(str);
      }
      var by = 5.6;
      cl.position.set(bs[0], by, bs[1]);
      g.add(cl);
      carnivalBalloons.push({ obj: cl, baseY: by, phase: bi * 1.13 });
    });

    // 小摩天轮（面向山道，缓缓转动）
    var wheelPivot = new T.Group();
    wheelPivot.position.set(7.4, 5.0, 0);
    wheelPivot.rotation.y = Math.PI / 2;
    var spin = new T.Group();
    var rim = new T.Mesh(new T.TorusGeometry(3.3, 0.16, 6, 22), tMat(0xf2c84a, { cel: true, edge: 0.5, roughness: 0.6 }));
    rim.castShadow = true; spin.add(rim);
    for (var sd = 0; sd < 8; sd++) {
      var sa = (sd / 8) * Math.PI * 2;
      var spoke = new T.Mesh(new T.BoxGeometry(0.12, 3.2, 0.12), tMat(0xf5efe0, { roughness: 0.8 }));
      spoke.position.set(Math.cos(sa) * 1.65, Math.sin(sa) * 1.65, 0);
      spoke.rotation.z = sa - Math.PI / 2;
      spin.add(spoke);
      var gon = box(0.95, 0.85, 0.85, flagColors[sd % flagColors.length]);
      gon.position.set(Math.cos(sa) * 3.3, Math.sin(sa) * 3.3, 0);
      spin.add(gon);
    }
    var hub = new T.Mesh(new T.CylinderGeometry(0.35, 0.35, 0.5, 10), tMat(0x8a6a4a, { roughness: 0.8 }));
    hub.rotation.x = Math.PI / 2; spin.add(hub);
    wheelPivot.add(spin);
    g.add(wheelPivot);
    [-1, 1].forEach(function (sg2) {
      var leg = new T.Mesh(new T.CylinderGeometry(0.17, 0.22, 5.6, 8), tMat(0x7d6a55, { roughness: 0.9 }));
      leg.position.set(7.4 + sg2 * 0.95, 2.55, 0);
      leg.rotation.z = sg2 * 0.35;
      leg.castShadow = true; g.add(ink(leg, 0.06));
    });
    carnivalGroup.userData.wheel = spin;

    // 暖色灯光
    var l1 = new T.PointLight(0xffc36b, 1.5, 28); l1.position.set(-2.2, 4.2, 0); g.add(l1);
    var l2 = new T.PointLight(0xffb24a, 1.0, 24); l2.position.set(3.2, 4.0, 0); g.add(l2);

    carnivalGroup.add(g);
    scene.add(carnivalGroup);
  }

  // 魔兽世界式奇幻地标：风车塔、彩旗串、魔法路灯、发光水晶簇、石拱门
  function buildWowProps() {
    wowPropsGroup = new T.Group();
    windmillBlades = []; bannerFlags = []; glowCrystals = [];
    var rng = rngFactory(4217 + (mountain ? mountain.id.length * 31 : 0));
    var flagColors = [0xe8483c, 0xf7c631, 0x3f8fe8, 0x4fbf5a, 0xa46be8, 0xf08a2e];

    function along(t, side, dist) {
      var pt = trailCurve.getPointAt(clamp(t, 0.02, 0.98));
      var tan = trailCurve.getTangentAt(clamp(t, 0.02, 0.98));
      var ln = Math.hypot(tan.x, tan.z) || 1;
      var nx = -tan.z / ln, nz = tan.x / ln;
      var x = pt.x + nx * side * dist, z = pt.z + nz * side * dist;
      return { x: x, z: z, y: heightAt(x, z), yaw: Math.atan2(tan.x, tan.z), pt: pt };
    }

    function addWindmill(t, side) {
      var s = along(t, side, 12.5);
      var g = new T.Group();
      g.position.set(s.x, s.y, s.z);
      g.rotation.y = s.yaw + (side > 0 ? -0.5 : 0.5);
      var base = new T.Mesh(new T.CylinderGeometry(2.3, 2.9, 1.6, 10), tStd({ color: 0xa8a39a, map: texStone, roughness: 0.95 }));
      base.position.y = 0.8; base.castShadow = true; base.receiveShadow = true; g.add(ink(base, 0.07));
      var tower = new T.Mesh(new T.CylinderGeometry(1.35, 2.05, 4.6, 10), tMat(0xd9b47c, { cel: true, edge: 0.46, saturation: 1.14, shadowTint: WOW.shadowTint }));
      tower.position.y = 3.9; tower.castShadow = true; tower.receiveShadow = true; g.add(ink(tower, 0.06));
      var cap = new T.Mesh(new T.ConeGeometry(2.05, 2.2, 10), tMat(0x3f74c8, { cel: true, edge: 0.46, flatShading: true, saturation: 1.16, shadowTint: WOW.shadowTint }));
      cap.position.y = 7.3; cap.castShadow = true; g.add(ink(cap, 0.07));
      var hub = new T.Mesh(new T.SphereGeometry(0.42, 10, 8), tMat(0xf2c84a, { cel: true, edge: 0.46, saturation: 1.14 }));
      hub.position.set(0, 6.4, 1.9); g.add(hub);
      var blades = new T.Group();
      blades.position.set(0, 6.4, 2.05);
      var bladeMat = tMat(0xf7ead0, { cel: true, edge: 0.44, saturation: 1.08, shadowTint: WOW.shadowTint });
      var sparMat = tMat(0x7a5236, { cel: true, edge: 0.44 });
      for (var i = 0; i < 4; i++) {
        var arm = new T.Group();
        arm.rotation.z = i * Math.PI / 2;
        var spar = new T.Mesh(new T.BoxGeometry(0.16, 3.4, 0.14), sparMat);
        spar.position.y = 1.7; arm.add(spar);
        var sail = new T.Mesh(new T.BoxGeometry(0.72, 2.3, 0.08), bladeMat);
        sail.position.set(0.42, 2.15, 0); sail.castShadow = true; arm.add(sail);
        blades.add(arm);
      }
      g.add(blades);
      wowPropsGroup.add(g);
      windmillBlades.push({ obj: blades, speed: 0.9 + rng() * 0.35 });
    }

    function addBannerString(t, side) {
      var s = along(t, side, 8.6);
      var g = new T.Group();
      g.position.set(s.x, s.y, s.z);
      g.rotation.y = s.yaw;
      var poleMat = tMat(0x8a5f3a, { cel: true, edge: 0.44 });
      [-3.1, 3.1].forEach(function (px) {
        var pole = new T.Mesh(new T.CylinderGeometry(0.10, 0.14, 4.6, 6), poleMat);
        pole.position.set(px, 2.3, 0); pole.castShadow = true; g.add(pole);
        var knob = new T.Mesh(new T.SphereGeometry(0.18, 8, 6), tMat(0xf2c84a, { cel: true, edge: 0.44 }));
        knob.position.set(px, 4.72, 0); g.add(knob);
      });
      for (var i = 0; i < 8; i++) {
        var f = new T.Group();
        var fx = -2.45 + i * 0.70;
        var sag = 0.42 * Math.sin((i + 0.5) / 8 * Math.PI);
        f.position.set(fx, 4.35 - sag, 0);
        var tri = new T.Mesh(new T.ConeGeometry(0.24, 0.62, 3), tMat(flagColors[i % flagColors.length], { cel: true, edge: 0.44, flatShading: true, saturation: 1.18 }));
        tri.rotation.x = Math.PI;
        tri.rotation.z = Math.PI / 2;
        tri.position.y = -0.31;
        tri.castShadow = false;
        f.add(tri);
        g.add(f);
        bannerFlags.push({ obj: f, phase: i * 0.55 + rng() * 0.4 });
      }
      wowPropsGroup.add(g);
    }

    function addLamp(t, side, withLight) {
      var s = along(t, side, 5.4);
      var g = new T.Group();
      g.position.set(s.x, s.y, s.z);
      var post = new T.Mesh(new T.CylinderGeometry(0.16, 0.26, 2.8, 8), tMat(0x8f8a80, { cel: true, edge: 0.46, saturation: 1.08, shadowTint: WOW.shadowTint }));
      post.position.y = 1.4; post.castShadow = true; g.add(ink(post, 0.05));
      var arm = new T.Mesh(new T.BoxGeometry(0.7, 0.12, 0.12), tMat(0x5c4632, { cel: true, edge: 0.44 }));
      arm.position.set(0.28, 2.78, 0); g.add(arm);
      var orb = new T.Mesh(new T.SphereGeometry(0.26, 10, 8), new T.MeshBasicMaterial({ color: 0xffdf8a }));
      orb.position.set(0.56, 2.60, 0); g.add(orb);
      var halo = new T.Sprite(new T.SpriteMaterial({ map: texMist, color: 0xffd77a, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending }));
      halo.scale.set(2.2, 2.2, 1); halo.position.set(0.56, 2.60, 0); g.add(halo);
      if (withLight) {
        var pl = new T.PointLight(0xffcf7a, 1.1, 14);
        pl.position.set(0.56, 2.5, 0); g.add(pl);
      }
      wowPropsGroup.add(g);
    }

    function addCrystal(t, side, withLight) {
      var s = along(t, side, 7.8);
      var g = new T.Group();
      g.position.set(s.x, s.y, s.z);
      g.rotation.y = rng() * Math.PI * 2;
      var base = new T.Mesh(new T.DodecahedronGeometry(1.1, 0), tMat(0x8b8f98, { cel: true, edge: 0.46, flatShading: true, saturation: 1.06 }));
      base.scale.set(1.2, 0.6, 1.2); base.position.y = 0.35; g.add(ink(base, 0.05));
      var hue = rng() < 0.5 ? 0x49d4ff : 0xb478ff;
      var cMat = new T.MeshStandardMaterial({ color: hue, roughness: 0.15, metalness: 0.1, emissive: new T.Color(hue), emissiveIntensity: 0.55, transparent: true, opacity: 0.92, flatShading: true });
      var spec = [[0, 1.9, 0, 0.55, 2.4, 0.05], [0.5, 1.25, 0.25, 0.34, 1.5, -0.35], [-0.45, 1.15, -0.2, 0.30, 1.35, 0.4]];
      spec.forEach(function (q) {
        var cr = new T.Mesh(new T.OctahedronGeometry(0.5, 0), cMat);
        cr.scale.set(q[3] * 1.6, q[4], q[3] * 1.6);
        cr.position.set(q[0], q[1], q[2]); cr.rotation.z = q[5];
        cr.castShadow = true; g.add(cr);
      });
      var halo = new T.Sprite(new T.SpriteMaterial({ map: texMist, color: hue, transparent: true, opacity: 0.45, depthWrite: false, blending: T.AdditiveBlending }));
      halo.scale.set(4.4, 4.4, 1); halo.position.y = 1.6; g.add(halo);
      if (withLight) {
        var pl = new T.PointLight(hue, 0.9, 12);
        pl.position.y = 1.5; g.add(pl);
      }
      wowPropsGroup.add(g);
      glowCrystals.push({ obj: g, halo: halo, phase: rng() * 6.28 });
    }

    function addArch(t, side) {
      var s = along(t, side, 9.2);
      var g = new T.Group();
      g.position.set(s.x, s.y, s.z);
      g.rotation.y = s.yaw;
      var stoneMat = tStd({ color: 0xb9b3a4, map: texStone, roughness: 0.92 }, { cel: true, edge: 0.46, saturation: 1.10, shadowTint: WOW.shadowTint });
      [-2.6, 2.6].forEach(function (px) {
        var col = new T.Mesh(new T.CylinderGeometry(0.52, 0.66, 4.2, 8), stoneMat);
        col.position.set(px, 2.1, 0); col.castShadow = true; col.receiveShadow = true; g.add(ink(col, 0.06));
        var cap = new T.Mesh(new T.BoxGeometry(1.4, 0.4, 1.4), stoneMat);
        cap.position.set(px, 4.35, 0); cap.castShadow = true; g.add(ink(cap, 0.05));
      });
      var arch = new T.Mesh(new T.TorusGeometry(2.6, 0.46, 8, 16, Math.PI), stoneMat);
      arch.position.set(0, 4.5, 0); arch.castShadow = true; g.add(ink(arch, 0.06));
      var keystone = new T.Mesh(new T.OctahedronGeometry(0.55, 0), tMat(0xf2c84a, { cel: true, edge: 0.46, flatShading: true, saturation: 1.18 }));
      keystone.position.set(0, 7.35, 0); g.add(keystone);
      var banner = new T.Mesh(new T.PlaneGeometry(1.0, 1.7), tMat(0x3f74c8, { cel: false, side: T.DoubleSide, saturation: 1.15 }));
      banner.position.set(0, 5.9, 0.42); g.add(banner);
      wowPropsGroup.add(g);
    }

    // 沿山道布置：风车塔、彩旗串、路灯、水晶簇与石拱门（按主题微调数量，避免与景点/补给站重叠）
    addWindmill(0.155, -1);
    addWindmill(0.585, 1);
    addBannerString(0.085, 1);
    addBannerString(0.285, -1);
    addBannerString(0.445, 1);
    addBannerString(0.705, -1);
    addBannerString(0.865, 1);
    addLamp(0.055, -1, true);
    addLamp(0.235, 1, false);
    addLamp(0.375, -1, false);
    addLamp(0.525, 1, false);
    addLamp(0.655, -1, false);
    addLamp(0.805, 1, false);
    addLamp(0.935, -1, false);
    addCrystal(0.205, 1, true);
    addCrystal(0.475, -1, false);
    addCrystal(0.745, 1, false);
    addArch(0.335, -1);
    addArch(0.625, 1);
    scene.add(wowPropsGroup);
  }

  // 登顶领奖台：1/2/3 名三层台阶 + 奖杯 + 旗帜 + 彩带
  function placePodium() {
    if (!podiumGroup || !trailCurve) return;
    var top = trailCurve.getPointAt(0.93);
    var px = top.x, pz = top.z + 2.0;
    podiumBase = new T.Vector3(px, heightAt(px, pz) + 1.0, pz);
    podiumGroup.position.copy(podiumBase);
  }

  function buildPodium() {
    var g = new T.Group();
    // 石砌合影平台：垫高基座，避免被山顶起伏地形遮挡
    var plaza = new T.Mesh(new T.BoxGeometry(18, 2.8, 9.5),
      tStd({ color: 0xcfc2a9, map: texStone, roughness: 0.90 }));
    plaza.position.set(0, -1.4, 0); plaza.receiveShadow = true; ink(plaza, 0.08); g.add(plaza);
    var tiers = [
      { x: -2.5, h: 1.45, color: 0xcbd1d8, trim: 0xa0aab6, num: '🥈 第 2 名' },
      { x: 0,    h: 2.25, color: 0xf2d27a, trim: 0xd4a03a, num: '🥇 第 1 名' },
      { x: 2.5,  h: 0.95, color: 0xd8a57e, trim: 0xb2744e, num: '🥉 第 3 名' }
    ];
    tiers.forEach(function (t) {
      var step = new T.Mesh(new T.BoxGeometry(2.4, t.h, 2.4),
        tStd({ color: t.color, map: texStone, roughness: 0.62, metalness: 0.10 }));
      step.position.set(t.x, t.h / 2, 0);
      step.castShadow = true; step.receiveShadow = true; ink(step, 0.05); g.add(step);
      var trim = new T.Mesh(new T.BoxGeometry(2.52, 0.16, 2.52),
        tStd({ color: t.trim, roughness: 0.35, metalness: 0.42 }, { cel: false }));
      trim.position.set(t.x, t.h + 0.08, 0); g.add(trim);
      var sign = makeSign(t.num, '', '#fff2cf');
      if (sign) { sign.scale.set(2.7, 0.79, 1); sign.position.set(t.x, t.h + 1.05, -1.15); g.add(sign); }
    });
    // 第 4–12 名合影台阶（同样站上领奖台区域）
    var groupStep = new T.Mesh(new T.BoxGeometry(3.0, 0.55, 2.3),
      tStd({ color: 0xa6b99e, map: texStone, roughness: 0.80 }));
    groupStep.position.set(4.9, 0.275, 1.2); groupStep.castShadow = true; g.add(groupStep);
    var groupSign = makeSign('🎖 第 4–12 名合影台', '', '#fff2cf');
    if (groupSign) { groupSign.scale.set(3.0, 0.87, 1); groupSign.position.set(4.9, 1.45, -0.1); g.add(groupSign); }
    // 旗帜与山顶横幅
    var pole = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 7.0, 8),
      tStd({ color: 0x8e7355, roughness: 0.8 }));
    pole.position.set(-5.9, 3.5, -2.3); pole.castShadow = true; g.add(pole);
    var flag = new T.Mesh(new T.PlaneGeometry(2.3, 1.3),
      tStd({ color: 0xd95b3c, side: T.DoubleSide, roughness: 0.85 }));
    flag.position.set(-4.75, 6.0, -2.3); g.add(flag);
    var banner = makeSign('🏆 登顶领奖台',
      (mountain ? mountain.name + ' · ' : '') + '12 人同台合影', '#ffe8b4');
    if (banner) { banner.scale.set(7.4, 2.15, 1); banner.position.set(0, 6.6, -2.6); g.add(banner); }
    // 金色奖杯
    var cupMat = tStd({ color: 0xf4c95b, roughness: 0.26, metalness: 0.68 }, { cel: false });
    var cupBase = new T.Mesh(new T.CylinderGeometry(0.55, 0.68, 0.24, 12), cupMat);
    cupBase.position.set(0, -0.12, -2.6); g.add(cupBase);
    var cupStem = new T.Mesh(new T.CylinderGeometry(0.14, 0.20, 0.7, 10), cupMat);
    cupStem.position.set(0, 0.35, -2.6); g.add(cupStem);
    var cupBody = new T.Mesh(new T.CylinderGeometry(0.62, 0.30, 0.85, 14), cupMat);
    cupBody.position.set(0, 1.05, -2.6); cupBody.castShadow = true; g.add(cupBody);
    // 庆祝彩带
    var rng = rngFactory(20261222);
    var n = 140, pos = new Float32Array(n * 3), cols = new Float32Array(n * 3);
    var palette = [0xf4c95b, 0xe86b4a, 0x6fb4c9, 0xf3eee0, 0x88b878];
    for (var i = 0; i < n; i++) {
      pos[i * 3] = (rng() - 0.5) * 14;
      pos[i * 3 + 1] = 1.5 + rng() * 8.5;
      pos[i * 3 + 2] = (rng() - 0.5) * 9;
      var c = new T.Color(palette[Math.floor(rng() * palette.length)]);
      cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
    }
    var cg = new T.BufferGeometry();
    cg.setAttribute('position', new T.BufferAttribute(pos, 3));
    cg.setAttribute('color', new T.BufferAttribute(cols, 3));
    var confetti = new T.Points(cg, new T.PointsMaterial({ size: 0.22, vertexColors: true, transparent: true, opacity: 0.88 }));
    confetti.userData.isConfetti = true;
    g.add(confetti);
    podiumGroup = g;
    scene.add(g);
    placePodium();
    g.visible = podiumOn;
  }

  function setPodium(on, result) {
    podiumOn = !!on;
    podiumSnap = !!on;
    podiumRank = on ? ((result && result.rank) || 1) : 1;
    if (podiumGroup) {
      placePodium();
      podiumGroup.visible = podiumOn;
    }
    for (var i = 0; i < landmarkSigns.length; i++) landmarkSigns[i].visible = !podiumOn;
    var hParts = hiker && hiker.userData && hiker.userData.parts;
    if (hParts && hParts.tag) hParts.tag.visible = !podiumOn;
    if (on && CH && hiker) CH.setMood(hiker, 'happy');
  }

  // GM 专属交通工具 3D 模型：火车 / 汽车 / 飞机 / 火箭（沿山道逐段行进，带各自的运动特效）
  function buildTravelVehicles() {
    travelGroup = new T.Group();
    travelUnits = {};
    var metal = function (color, rough, met) { return tStd({ color: color, roughness: rough === undefined ? 0.42 : rough, metalness: met === undefined ? 0.35 : met }, { cel: false }); };
    var glass = new T.MeshBasicMaterial({ color: 0xd8f0ff });
    // 火车
    var train = new T.Group();
    var tb = box(4.8, 1.7, 2.0, 0xd9442b); tb.position.y = 1.35; train.add(tb);
    var tc = box(1.7, 1.1, 1.75, 0xf2c84a); tc.position.set(1.45, 2.55, 0); train.add(tc);
    var tch = new T.Mesh(new T.CylinderGeometry(0.34, 0.46, 1.5, 10), metal(0x333a44, 0.5, 0.45)); tch.position.set(-1.55, 2.65, 0); train.add(tch);
    var tfront = box(0.5, 0.9, 1.6, 0xffd35a); tfront.position.set(2.5, 1.35, 0); train.add(tfront);
    var tlamp = new T.Mesh(new T.SphereGeometry(0.26, 10, 8), new T.MeshBasicMaterial({ color: 0xfff3c0 })); tlamp.position.set(2.78, 1.78, 0); train.add(tlamp);
    [-1.45, 1.35].forEach(function (wx) {
      [-1.06, 1.06].forEach(function (wz) {
        var w = new T.Mesh(new T.CylinderGeometry(0.46, 0.46, 0.24, 12), metal(0x2a2d33, 0.6, 0.5));
        w.rotation.x = Math.PI / 2; w.position.set(wx, 0.48, wz); train.add(w);
      });
    });
    train.userData = { kind: 'train' };
    // 汽车
    var car = new T.Group();
    var cb = box(3.8, 1.15, 2.0, 0x2f8f5a); cb.position.y = 1.15; car.add(cb);
    var cc = box(1.9, 1.0, 1.78, 0x1e6f46); cc.position.set(-0.25, 2.1, 0); car.add(cc);
    var cwin = new T.Mesh(new T.PlaneGeometry(1.2, 0.55), glass); cwin.position.set(0.71, 2.12, 0); cwin.rotation.y = Math.PI / 2; car.add(cwin);
    [-1.25, 1.25].forEach(function (wx) {
      [-1.05, 1.05].forEach(function (wz) {
        var w = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 0.3, 12), metal(0x22252a, 0.7, 0.3));
        w.rotation.x = Math.PI / 2; w.position.set(wx, 0.5, wz); car.add(w);
      });
    });
    var cl = new T.Mesh(new T.SphereGeometry(0.22, 8, 6), new T.MeshBasicMaterial({ color: 0xfff2b0 })); cl.position.set(1.92, 1.3, 0.55); car.add(cl);
    var cl2 = cl.clone(); cl2.position.z = -0.55; car.add(cl2);
    car.userData = { kind: 'car' };
    // 飞机
    var plane = new T.Group();
    var pf = box(4.6, 0.86, 0.9, 0xf4f6fa); pf.position.y = 2.2; plane.add(pf);
    var nose = new T.Mesh(new T.ConeGeometry(0.46, 1.2, 12), metal(0xd9442b, 0.35, 0.2)); nose.rotation.z = -Math.PI / 2; nose.position.set(2.9, 2.2, 0); plane.add(nose);
    var wing = box(1.5, 0.14, 5.2, 0xd9442b); wing.position.set(0.3, 2.2, 0); plane.add(wing);
    var wing2 = box(0.75, 0.12, 2.0, 0xf2c84a); wing2.position.set(-2.0, 2.25, 0); plane.add(wing2);
    var fin = box(0.9, 1.15, 0.14, 0xd9442b); fin.position.set(-2.05, 2.95, 0); plane.add(fin);
    var prop = box(0.1, 1.9, 0.2, 0x2c3038); prop.position.set(3.52, 2.2, 0); plane.add(prop);
    var pw = new T.Mesh(new T.CircleGeometry(0.5, 12), new T.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.16, side: T.DoubleSide }));
    pw.rotation.y = Math.PI / 2; pw.position.set(3.56, 2.2, 0); plane.add(pw);
    plane.userData = { kind: 'plane', prop: prop };
    // 火箭
    var rocket = new T.Group();
    var rb = new T.Mesh(new T.CylinderGeometry(0.62, 0.72, 3.3, 14), metal(0xf4f6fa, 0.32, 0.25)); rb.rotation.z = -Math.PI / 2; rb.position.y = 1.9; rocket.add(rb);
    var rn = new T.Mesh(new T.ConeGeometry(0.62, 1.25, 14), metal(0xd9442b, 0.3, 0.2)); rn.rotation.z = -Math.PI / 2; rn.position.set(2.25, 1.9, 0); rocket.add(rn);
    [-0.5, 0.5].forEach(function (fz) {
      var fin = box(1.1, 1.5, 0.12, 0xd9442b); fin.position.set(-1.45, 1.9, fz); fin.rotation.x = fz > 0 ? -0.35 : 0.35; rocket.add(fin);
    });
    var rv = box(0.14, 1.5, 0.14, 0xd9442b); rv.position.set(-1.45, 2.55, 0); rocket.add(rv);
    var rwin = new T.Mesh(new T.CircleGeometry(0.24, 12), new T.MeshBasicMaterial({ color: 0x9fdcff })); rwin.rotation.y = Math.PI / 2; rwin.position.set(0.76, 2.25, 0.62); rocket.add(rwin);
    var flame = new T.Mesh(new T.ConeGeometry(0.55, 2.2, 10), new T.MeshBasicMaterial({ color: 0xffb03a, transparent: true, opacity: 0.92 }));
    flame.rotation.z = Math.PI / 2; flame.position.set(-2.9, 1.9, 0); rocket.add(flame);
    var flame2 = new T.Mesh(new T.ConeGeometry(0.3, 1.5, 8), new T.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.95 }));
    flame2.rotation.z = Math.PI / 2; flame2.position.set(-2.55, 1.9, 0); rocket.add(flame2);
    rocket.userData = { kind: 'rocket', flame: flame, flame2: flame2 };
    // 冠军越野车：军绿车身 + 行李架 + 车顶探照灯 + 后备胎，供登顶第一名定速巡航 / 手动开下山
    var jeep = new T.Group();
    var jb = box(4.4, 1.25, 2.15, 0x4b6d3a); jb.position.y = 1.25; jeep.add(jb);
    var jc = box(2.2, 1.0, 1.95, 0x39552c); jc.position.set(-0.35, 2.28, 0); jeep.add(jc);
    var jw = new T.Mesh(new T.PlaneGeometry(1.4, 0.6), glass); jw.position.set(0.78, 2.32, 0); jw.rotation.y = Math.PI / 2; jeep.add(jw);
    var jrack = box(2.1, 0.12, 1.9, 0x2a2f28); jrack.position.set(-0.4, 2.84, 0); jeep.add(jrack);
    [-0.6, 0.6].forEach(function (lz) {
      var lamp = new T.Mesh(new T.SphereGeometry(0.18, 8, 6), new T.MeshBasicMaterial({ color: 0xfff3c0 }));
      lamp.position.set(0.72, 2.94, lz); jeep.add(lamp);
    });
    var spare = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 0.28, 12), metal(0x22252a, 0.7, 0.3));
    spare.rotation.x = Math.PI / 2; spare.position.set(-2.25, 1.5, 0); jeep.add(spare);
    [-1.4, 1.4].forEach(function (wx) {
      [-1.12, 1.12].forEach(function (wz) {
        var w = new T.Mesh(new T.CylinderGeometry(0.56, 0.56, 0.34, 12), metal(0x202327, 0.75, 0.2));
        w.rotation.x = Math.PI / 2; w.position.set(wx, 0.56, wz); jeep.add(w);
      });
    });
    var jl = new T.Mesh(new T.SphereGeometry(0.24, 8, 6), new T.MeshBasicMaterial({ color: 0xfff2b0 })); jl.position.set(2.24, 1.42, 0.62); jeep.add(jl);
    var jl2 = jl.clone(); jl2.position.z = -0.62; jeep.add(jl2);
    jeep.userData = { kind: 'jeep' };
    [['train', train], ['car', car], ['plane', plane], ['rocket', rocket], ['jeep', jeep]].forEach(function (pair) {
      pair[1].visible = false;
      pair[1].rotation.order = 'YXZ';
      travelGroup.add(pair[1]);
      travelUnits[pair[0]] = pair[1];
    });
    scene.add(travelGroup);
  }

  function setTravel(kind) {
    travelKind = (kind && travelUnits[kind]) ? kind : null;
    if (!travelKind) travelAnim = null;
    if (!travelGroup) return null;
    Object.keys(travelUnits).forEach(function (k) { travelUnits[k].visible = (k === travelKind); });
    return travelKind;
  }
  // GM 交通工具行进：由渲染帧按时间驱动，像走步一样分成小段一步一步冲向山顶（不依赖会被节流的定时器链）
  function playTravel(kind, fromPct, durMs, segs) {
    travelKind = (kind && travelUnits[kind]) ? kind : null;
    if (!travelKind) return null;
    Object.keys(travelUnits).forEach(function (k) { travelUnits[k].visible = (k === travelKind); });
    travelAnim = {
      t0: clock ? clock.elapsedTime : 0,
      dur: Math.max(0.5, (durMs || 1800) / 1000),
      from: clamp((Number(fromPct) || 0) / 100, 0, 1),
      segments: segs || (kind === 'rocket' ? 12 : kind === 'plane' ? 14 : 16),
      lastSeg: 0
    };
    return travelKind;
  }
  function playCableRide() {
    if (!cableCars.length) return 0;
    cableRide = { t: 0, dur: 2.6, car: cableCars[0] };
    return Math.round(cableRide.dur * 1000);
  }
  function playSummitOrbit() {
    summitOrbit = { t: 0, dur: 4.2, start: null };
    return Math.round(summitOrbit.dur * 1000);
  }

  // ===== 登顶第一名奖励：坐飞机 / 开越野车下山（普通 / 第一人称车内 / 远处三种视角） =====
  function playChampionDescent(kind, opts) {
    if (!ready) return false;
    var k = kind === 'plane' ? 'plane' : 'jeep';
    if (!travelUnits || !travelUnits[k]) return false;
    opts = opts || {};
    championDescent = {
      kind: k,
      progress: 100,
      driveMode: opts.driveMode === 'manual' ? 'manual' : 'cruise',
      cameraMode: ['chase', 'fpv', 'far'].indexOf(opts.cameraMode) >= 0 ? opts.cameraMode : 'chase',
      input: { throttle: false, brake: false, reverse: false, left: false, right: false },
      speed: k === 'plane' ? 24 : (opts.driveMode === 'manual' ? 12 : 20),
      offset: 0,
      seconds: 0,
      done: typeof opts.done === 'function' ? opts.done : null,
      onTick: typeof opts.onTick === 'function' ? opts.onTick : null
    };
    travelKind = k;
    Object.keys(travelUnits).forEach(function (key) { travelUnits[key].visible = (key === k); });
    if (hiker) hiker.visible = false;
    return true;
  }
  function setChampionCamera(mode) {
    if (!championDescent) return null;
    if (['chase', 'fpv', 'far'].indexOf(mode) >= 0) championDescent.cameraMode = mode;
    return championDescent.cameraMode;
  }
  function setChampionDriveMode(mode) {
    if (!championDescent) return null;
    championDescent.driveMode = mode === 'manual' ? 'manual' : 'cruise';
    if (championDescent.driveMode === 'cruise') championDescent.speed = championDescent.kind === 'plane' ? 24 : 20;
    return championDescent.driveMode;
  }
  function setChampionInput(patch) {
    if (!championDescent || !patch) return null;
    Object.keys(patch).forEach(function (k) {
      if (Object.prototype.hasOwnProperty.call(championDescent.input, k)) championDescent.input[k] = !!patch[k];
    });
    return championDescent.input;
  }
  function isChampionDescent() { return !!championDescent; }
  function getChampionStatus() {
    if (!championDescent) return null;
    var c = championDescent;
    return {
      kind: c.kind, progress: Math.round(c.progress * 10) / 10, cameraMode: c.cameraMode,
      driveMode: c.driveMode, speedKmh: Math.round(c.speed * 4.2), seconds: Math.round(c.seconds * 10) / 10,
      offset: Math.round(c.offset * 10) / 10
    };
  }
  function cancelChampionDescent() {
    championDescent = null;
    if (travelKind) { setTravel(null); travelKind = null; }
  }
  function updateChampionDescent(dt, elapsed) {
    var c = championDescent;
    if (!c || !trailCurve) return;
    c.seconds += dt;
    if (c.kind === 'plane') {
      c.speed = 24;
      c.progress -= c.speed * dt;
    } else if (c.driveMode === 'cruise') {
      c.speed = 20;
      c.progress -= c.speed * dt;
    } else {
      var target = c.input.throttle ? 34 : (c.input.reverse ? -8 : (c.input.brake ? 5 : 15));
      c.speed += (target - c.speed) * Math.min(1, dt * 3.2);
      c.progress = clamp(c.progress - c.speed * dt, 0, 100);
      var steer = (c.input.left ? -1 : 0) + (c.input.right ? 1 : 0);
      c.offset = clamp(c.offset + steer * dt * 2.8, -3.2, 3.2);
    }
    var t = clamp(c.progress / 100, 0, 1);
    var pos = trailCurve.getPointAt(t);
    var tan = trailCurve.getTangentAt(t);
    var down = new T.Vector3(-tan.x, 0, -tan.z).normalize();
    var right = new T.Vector3(-down.z, 0, down.x);
    var obj = travelUnits[c.kind];
    var hover = c.kind === 'plane' ? 8.5 + Math.sin(elapsed * 2.6) * 0.35 : 0.34;
    var carPos = new T.Vector3(pos.x + right.x * c.offset, pos.y + hover, pos.z + right.z * c.offset);
    obj.position.copy(carPos);
    obj.rotation.y = Math.atan2(-down.z, down.x);
    obj.rotation.z = c.kind === 'plane' ? Math.sin(elapsed * 1.8) * 0.14 : 0;
    if (obj.userData && obj.userData.prop) obj.userData.prop.rotation.x += dt * 22;

    var mode = c.cameraMode;
    var desired, targetLook;
    if (mode === 'fpv') {
      desired = carPos.clone().add(new T.Vector3(0, c.kind === 'plane' ? 0.9 : 1.85, 0)).add(down.clone().multiplyScalar(c.kind === 'plane' ? -0.9 : 0.25));
      targetLook = carPos.clone().add(down.clone().multiplyScalar(24)).add(new T.Vector3(0, c.kind === 'plane' ? -1.2 : 1.2, 0));
    } else if (mode === 'far') {
      desired = carPos.clone().add(down.clone().multiplyScalar(-34)).add(new T.Vector3(0, 24, 0));
      targetLook = carPos.clone().add(down.clone().multiplyScalar(12));
    } else {
      desired = carPos.clone().add(down.clone().multiplyScalar(-11.5)).add(new T.Vector3(0, 4.6, 0));
      targetLook = carPos.clone().add(down.clone().multiplyScalar(7)).add(new T.Vector3(0, 1.6, 0));
    }
    var minG = heightAt(desired.x, desired.z) + 1.4;
    if (desired.y < minG && mode !== 'fpv' && c.kind !== 'plane') desired.y = minG;
    camera.position.lerp(desired, Math.min(1, dt * 5.5));
    camera.lookAt(targetLook);
    if (c.onTick) {
      try { c.onTick(getChampionStatus()); } catch (e) { /* 忽略回调异常 */ }
    }
    if (c.progress <= 0) {
      c.progress = 0;
      var done = c.done, info = getChampionStatus();
      cancelChampionDescent();
      if (done) done(info);
    }
  }

  function buildHiker() {
    if (hiker) scene.remove(hiker);
    hiker = CH ? CH.create(playerZodiac, { label: playerLabel }) : new T.Group();
    if (CH) CH.setMood(hiker, playerMood);
    scene.add(hiker);
  }

  function buildParticles() {
    var c = terrainCfg;
    var n = 240, pos = new Float32Array(n * 3), cols = new Float32Array(n * 3);
    // 飘落粒子随主题变化：雪山/高山为雪粒与冰晶，秋色名山才是红叶，普通林区为绿叶黄叶
    var palette = (c.snow || 0) >= 0.6
      ? [new T.Color(0xf2f7ff), new T.Color(0xdbe9f7), new T.Color(0xffffff)]
      : c.theme === 'alpine'
        ? [new T.Color(0x9fbf5a), new T.Color(0xd2d6be), new T.Color(0xb7c07e)]
        : c.theme === 'autumn'
          ? [new T.Color(0xd95a32), new T.Color(0xe8a43c), new T.Color(0xb83b28)]
          : c.theme === 'imperial'
            ? [new T.Color(0xd9b23a), new T.Color(0x9fbf4a), new T.Color(0x6f9a3a)]
            : [new T.Color(0x6faa3c), new T.Color(0x8fbf4a), new T.Color(0x4f8f32)];
    for (var i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 90;
      pos[i * 3 + 1] = Math.random() * 35;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 90;
      var col = palette[i % palette.length];
      cols[i * 3] = col.r; cols[i * 3 + 1] = col.g; cols[i * 3 + 2] = col.b;
    }
    var lg = new T.BufferGeometry();
    lg.setAttribute('position', new T.BufferAttribute(pos, 3));
    lg.setAttribute('color', new T.BufferAttribute(cols, 3));
    weatherParticles.leaves = new T.Points(lg, new T.PointsMaterial({
      size: 0.78, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false
    }));
    scene.add(weatherParticles.leaves);

    function points(count, color, size, opacity) {
      var arr = new Float32Array(count * 3);
      for (var k = 0; k < count; k++) {
        arr[k * 3] = (Math.random() - 0.5) * 80;
        arr[k * 3 + 1] = Math.random() * 44;
        arr[k * 3 + 2] = (Math.random() - 0.5) * 80;
      }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(arr, 3));
      var p = new T.Points(g, new T.PointsMaterial({ color: color, size: size, transparent: true, opacity: opacity, depthWrite: false }));
      p.visible = false; scene.add(p); return p;
    }
    weatherParticles.rain = points(950, 0xc6dce8, 0.38, 0.72);
    weatherParticles.snow = points(1500, 0xf7fbff, 0.52, 0.96);
    weatherParticles.rocks = points(120, 0x8a7866, 0.82, 0.92);
    weatherParticles.gale = points(680, 0xeadfc8, 0.34, 0.62); // 暴风：横飞的砂尘与碎叶

    var lgeo = new T.BufferGeometry();
    lgeo.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(9 * 3), 3));
    lightningMesh = new T.Line(lgeo, new T.LineBasicMaterial({ color: 0xfff8d0, transparent: true, opacity: 0.98 }));
    lightningMesh.visible = false; scene.add(lightningMesh);
    // 雷电分叉
    var bgeo = new T.BufferGeometry();
    bgeo.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(5 * 3), 3));
    lightningMesh.branch = new T.Line(bgeo, new T.LineBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0.85 }));
    lightningMesh.branch.visible = false; scene.add(lightningMesh.branch);

    flashLight = new T.PointLight(0xfff2cc, 0, 220);
    scene.add(flashLight);
  }

  // 歇脚实景道具：坐石、营火、暖光、保温壶与热茶白汽
  function buildScenicProps() {
    scenicGroup = new T.Group();
    scenicGroup.visible = false;
    scenicFlames = [];

    var stone = new T.Mesh(
      new T.DodecahedronGeometry(0.72, 0),
      tStd({ color: 0x8d8b82, map: texStone, roughness: 1, flatShading: true })
    );
    stone.scale.set(1.18, 0.62, 1.05);
    stone.position.set(-0.55, 0.30, 0.15);
    stone.castShadow = true; stone.receiveShadow = true;
    scenicGroup.add(stone);

    var fire = new T.Group();
    fire.position.set(1.05, 0.06, 0.55);
    var logMat = tStd({ color: 0x5c3c29, roughness: 1 });
    for (var i = 0; i < 4; i++) {
      var log = new T.Mesh(new T.CylinderGeometry(0.09, 0.10, 1.05, 6), logMat);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (i / 4) * Math.PI;
      log.position.y = 0.12;
      log.castShadow = true;
      fire.add(log);
    }
    var ember = new T.Mesh(
      new T.SphereGeometry(0.26, 10, 8),
      new T.MeshBasicMaterial({ color: 0xff7b2e, transparent: true, opacity: 0.9 })
    );
    ember.position.y = 0.16; fire.add(ember);
    [
      { c: 0xff6c2a, h: 0.82, r: 0.22, x: 0 },
      { c: 0xffae3d, h: 0.62, r: 0.16, x: 0.12 },
      { c: 0xffe58a, h: 0.46, r: 0.11, x: -0.10 }
    ].forEach(function (f) {
      var cone = new T.Mesh(
        new T.ConeGeometry(f.r, f.h, 7),
        new T.MeshBasicMaterial({ color: f.c, transparent: true, opacity: 0.82, depthWrite: false })
      );
      cone.position.set(f.x, f.h * 0.5 + 0.14, 0);
      fire.add(cone);
      scenicFlames.push(cone);
    });
    scenicLight = new T.PointLight(0xffa95e, 1.9, 16);
    scenicLight.position.set(1.05, 1.3, 0.55);
    scenicGroup.add(fire);
    scenicGroup.add(scenicLight);

    var thermos = new T.Mesh(
      new T.CylinderGeometry(0.11, 0.12, 0.42, 10),
      tStd({ color: 0x3f6d59, roughness: 0.5, metalness: 0.2 })
    );
    thermos.position.set(-0.05, 0.24, 0.78);
    scenicGroup.add(thermos);
    var cup = new T.Mesh(
      new T.CylinderGeometry(0.09, 0.08, 0.15, 10),
      tStd({ color: 0xf6eee0, roughness: 0.6 })
    );
    cup.position.set(0.24, 0.11, 0.82);
    scenicGroup.add(cup);

    // 热茶白汽
    var n = 22, arr = new Float32Array(n * 3);
    for (var k = 0; k < n; k++) {
      arr[k * 3] = 0.24 + (Math.random() - 0.5) * 0.16;
      arr[k * 3 + 1] = 0.2 + (k / n) * 1.5;
      arr[k * 3 + 2] = 0.82 + (Math.random() - 0.5) * 0.16;
    }
    var sg = new T.BufferGeometry();
    sg.setAttribute('position', new T.BufferAttribute(arr, 3));
    scenicSteam = new T.Points(sg, new T.PointsMaterial({
      color: 0xfff8ec, size: 0.20, transparent: true, opacity: 0.55, depthWrite: false
    }));
    scenicGroup.add(scenicSteam);
    scene.add(scenicGroup);
  }

  // ===== 夜间模式：默认白天；仅游戏时钟 16:00 以后自动环境变黑变暗（月亮、冷色天光、暗蓝雾） =====
  function isNightNow() {
    if (nightOverride !== null) return !!nightOverride;
    // 游戏从 08:00（timeMinutes=0）出发，16:00 对应已走 480 分钟；未到 16:00 绝不自动夜间
    return timeMinutes >= 480;
  }
  function setNightMode(v) {
    nightOverride = (v === null || v === undefined) ? null : !!v;
    if (ready) { applyWeather(weatherId); applyTime(timeMinutes); }
    return isNightNow();
  }

  // ===== 山上可爱的野生动物：野猪 / 兔子 / 羚羊 / 鹿 / 老虎 / 熊猫 / 猴子 =====
  function animalMat(color, emissive) {
    return new T.MeshStandardMaterial({ color: color, roughness: 0.9, metalness: 0, emissive: emissive || 0x000000, emissiveIntensity: emissive ? 0.35 : 0 });
  }
  function addPart(parent, geo, mat, x, y, z, rx, ry, rz, sx, sy, sz) {
    var m = new T.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
    if (sx !== undefined) m.scale.set(sx === undefined ? 1 : sx, sy === undefined ? 1 : sy, sz === undefined ? 1 : sz);
    m.castShadow = true;
    parent.add(m);
    return m;
  }
  function makeAnimal(kind) {
    var g = new T.Group();
    var bodyGeo = new T.SphereGeometry(1, 10, 8);
    var legGeo = new T.CylinderGeometry(0.12, 0.14, 0.62, 6);
    var eyeGeo = new T.SphereGeometry(0.075, 6, 5);
    var eyeMat = animalMat(0x1c1714);
    function legs(mat) {
      [[-0.34, 0.62], [0.34, 0.62], [-0.34, -0.62], [0.34, -0.62]].forEach(function (p) {
        addPart(g, legGeo, mat, p[0], 0.32, p[1]);
      });
    }
    if (kind === 'rabbit') {
      var w = animalMat(0xf4f1ea), pk = animalMat(0xf2a7b8);
      addPart(g, bodyGeo, w, 0, 0.72, 0, 0, 0, 0, 0.52, 0.5, 0.66);
      addPart(g, bodyGeo, w, 0, 1.18, 0.52, 0, 0, 0, 0.38, 0.36, 0.38);
      addPart(g, new T.SphereGeometry(1, 8, 6), w, 0.16, 1.75, 0.46, 0.1, 0, -0.15, 0.13, 0.5, 0.1);
      addPart(g, new T.SphereGeometry(1, 8, 6), w, -0.16, 1.75, 0.46, 0.1, 0, 0.15, 0.13, 0.5, 0.1);
      addPart(g, new T.SphereGeometry(1, 8, 6), pk, 0.16, 1.72, 0.52, 0.1, 0, -0.15, 0.06, 0.38, 0.06);
      addPart(g, new T.SphereGeometry(1, 8, 6), pk, -0.16, 1.72, 0.52, 0.1, 0, 0.15, 0.06, 0.38, 0.06);
      addPart(g, eyeGeo, eyeMat, 0.17, 1.22, 0.86); addPart(g, eyeGeo, eyeMat, -0.17, 1.22, 0.86);
      addPart(g, new T.SphereGeometry(0.12, 6, 5), pk, 0, 1.12, 0.9);
      addPart(g, bodyGeo, w, 0, 0.68, -0.66, 0, 0, 0, 0.2, 0.2, 0.2);
    } else if (kind === 'boar') {
      var br = animalMat(0x7a5236), sn = animalMat(0x9a6f4e), tw = animalMat(0xfff6e6);
      addPart(g, bodyGeo, br, 0, 0.82, 0, 0, 0, 0, 0.62, 0.58, 0.95);
      addPart(g, bodyGeo, br, 0, 0.92, 0.86, 0, 0, 0, 0.42, 0.4, 0.42);
      addPart(g, new T.CylinderGeometry(0.2, 0.24, 0.34, 8), sn, 0, 0.84, 1.22, Math.PI / 2, 0, 0);
      addPart(g, new T.ConeGeometry(0.08, 0.28, 6), tw, 0.22, 0.72, 1.18, 0.4, 0, -0.3);
      addPart(g, new T.ConeGeometry(0.08, 0.28, 6), tw, -0.22, 0.72, 1.18, 0.4, 0, 0.3);
      addPart(g, new T.ConeGeometry(0.16, 0.3, 6), br, 0.3, 1.28, 0.72, 0, 0, -0.35);
      addPart(g, new T.ConeGeometry(0.16, 0.3, 6), br, -0.3, 1.28, 0.72, 0, 0, 0.35);
      addPart(g, eyeGeo, eyeMat, 0.3, 1.02, 1.02); addPart(g, eyeGeo, eyeMat, -0.3, 1.02, 1.02);
      legs(br);
    } else if (kind === 'antelope') {
      var tn = animalMat(0xd8b078), hn = animalMat(0x6f5238), wh = animalMat(0xf8efe0);
      addPart(g, bodyGeo, tn, 0, 0.98, 0, 0, 0, 0, 0.46, 0.44, 0.82);
      addPart(g, new T.CylinderGeometry(0.16, 0.18, 0.72, 7), tn, 0, 1.44, 0.55, -0.25, 0, 0);
      addPart(g, bodyGeo, tn, 0, 1.86, 0.72, 0, 0, 0, 0.28, 0.26, 0.36);
      addPart(g, new T.ConeGeometry(0.07, 0.62, 6), hn, 0.16, 2.32, 0.68, 0.15, 0, -0.28);
      addPart(g, new T.ConeGeometry(0.07, 0.62, 6), hn, -0.16, 2.32, 0.68, 0.15, 0, 0.28);
      addPart(g, new T.ConeGeometry(0.1, 0.2, 6), tn, 0.3, 1.98, 0.74, 0, 0, -0.8);
      addPart(g, new T.ConeGeometry(0.1, 0.2, 6), tn, -0.3, 1.98, 0.74, 0, 0, 0.8);
      addPart(g, eyeGeo, eyeMat, 0.17, 1.92, 1.0); addPart(g, eyeGeo, eyeMat, -0.17, 1.92, 1.0);
      addPart(g, bodyGeo, wh, 0, 1.1, 0.8, 0, 0, 0, 0.16, 0.16, 0.06);
      legs(tn);
    } else if (kind === 'deer') {
      var dr = animalMat(0xa86b3c), sp = animalMat(0xf7ead2), an = animalMat(0x6b4a2e);
      addPart(g, bodyGeo, dr, 0, 1.1, 0, 0, 0, 0, 0.48, 0.46, 0.84);
      addPart(g, new T.CylinderGeometry(0.16, 0.2, 0.76, 7), dr, 0, 1.62, 0.58, -0.25, 0, 0);
      addPart(g, bodyGeo, dr, 0, 2.06, 0.76, 0, 0, 0, 0.3, 0.28, 0.38);
      addPart(g, new T.CylinderGeometry(0.045, 0.055, 0.55, 5), an, 0.18, 2.52, 0.72, 0.1, 0, -0.3);
      addPart(g, new T.CylinderGeometry(0.045, 0.055, 0.55, 5), an, -0.18, 2.52, 0.72, 0.1, 0, 0.3);
      addPart(g, new T.CylinderGeometry(0.035, 0.04, 0.32, 5), an, 0.3, 2.74, 0.72, 0, 0, -0.95);
      addPart(g, new T.CylinderGeometry(0.035, 0.04, 0.32, 5), an, -0.3, 2.74, 0.72, 0, 0, 0.95);
      addPart(g, new T.ConeGeometry(0.11, 0.22, 6), dr, 0.34, 2.18, 0.78, 0, 0, -0.85);
      addPart(g, new T.ConeGeometry(0.11, 0.22, 6), dr, -0.34, 2.18, 0.78, 0, 0, 0.85);
      addPart(g, eyeGeo, eyeMat, 0.18, 2.12, 1.04); addPart(g, eyeGeo, eyeMat, -0.18, 2.12, 1.04);
      [[0.28, 1.36, 0.3], [-0.25, 1.32, -0.2], [0.18, 1.42, -0.42], [-0.3, 1.3, 0.5]].forEach(function (p) {
        addPart(g, new T.SphereGeometry(0.07, 5, 4), sp, p[0], p[1], p[2], 0, 0, 0, 1, 1, 0.5);
      });
      legs(dr);
    } else if (kind === 'tiger') {
      var og = animalMat(0xf08a24), bk = animalMat(0x2a211c), wt = animalMat(0xfff3e2);
      addPart(g, bodyGeo, og, 0, 0.86, 0, 0, 0, 0, 0.5, 0.48, 0.92);
      addPart(g, bodyGeo, og, 0, 1.02, 0.92, 0, 0, 0, 0.4, 0.38, 0.4);
      addPart(g, bodyGeo, wt, 0, 0.92, 1.16, 0, 0, 0, 0.22, 0.18, 0.2);
      [-0.3, -0.05, 0.2].forEach(function (z) {
        addPart(g, new T.BoxGeometry(0.94, 0.09, 0.12), bk, 0, 1.28, z, 0, 0, 0, 1, 1, 0.5);
      });
      addPart(g, new T.ConeGeometry(0.13, 0.22, 5), og, 0.28, 1.38, 0.98, 0, 0, -0.3);
      addPart(g, new T.ConeGeometry(0.13, 0.22, 5), og, -0.28, 1.38, 0.98, 0, 0, 0.3);
      addPart(g, eyeGeo, eyeMat, 0.19, 1.1, 1.26); addPart(g, eyeGeo, eyeMat, -0.19, 1.1, 1.26);
      addPart(g, new T.CylinderGeometry(0.09, 0.11, 0.95, 6), og, 0, 1.12, -1.12, Math.PI / 2.4, 0, 0);
      addPart(g, new T.SphereGeometry(0.14, 6, 5), bk, 0, 1.42, -1.48);
      legs(og);
    } else if (kind === 'panda') {
      var wh2 = animalMat(0xf7f4ec), bl = animalMat(0x262322);
      addPart(g, bodyGeo, wh2, 0, 0.94, 0, 0, 0, 0, 0.6, 0.56, 0.72);
      addPart(g, bodyGeo, bl, 0, 1.18, 0, 0, 0, 0, 0.7, 0.18, 0.72);
      addPart(g, bodyGeo, wh2, 0, 1.42, 0.5, 0, 0, 0, 0.42, 0.4, 0.4);
      addPart(g, bodyGeo, bl, 0.32, 1.78, 0.44, 0, 0, 0, 0.16, 0.16, 0.14);
      addPart(g, bodyGeo, bl, -0.32, 1.78, 0.44, 0, 0, 0, 0.16, 0.16, 0.14);
      addPart(g, bodyGeo, bl, 0.17, 1.46, 0.84, 0, 0, 0.35, 0.13, 0.11, 0.06);
      addPart(g, bodyGeo, bl, -0.17, 1.46, 0.84, 0, 0, -0.35, 0.13, 0.11, 0.06);
      addPart(g, eyeGeo, wh2, 0.17, 1.47, 0.9); addPart(g, eyeGeo, wh2, -0.17, 1.47, 0.9);
      addPart(g, new T.SphereGeometry(0.07, 6, 5), bl, 0, 1.34, 0.9);
      legs(bl);
    } else { // monkey
      var mb = animalMat(0x8a5a36), fc = animalMat(0xe4b68d);
      addPart(g, bodyGeo, mb, 0, 0.76, 0, 0, 0, 0, 0.44, 0.5, 0.5);
      addPart(g, bodyGeo, mb, 0, 1.34, 0.1, 0, 0, 0, 0.36, 0.35, 0.36);
      addPart(g, bodyGeo, fc, 0, 1.3, 0.34, 0, 0, 0, 0.26, 0.24, 0.2);
      addPart(g, bodyGeo, mb, 0.36, 1.36, 0.08, 0, 0, 0, 0.12, 0.14, 0.08);
      addPart(g, bodyGeo, mb, -0.36, 1.36, 0.08, 0, 0, 0, 0.12, 0.14, 0.08);
      addPart(g, new T.CylinderGeometry(0.08, 0.09, 0.7, 6), mb, 0.42, 0.98, 0.2, 0.25, 0, -0.55);
      addPart(g, new T.CylinderGeometry(0.08, 0.09, 0.7, 6), mb, -0.42, 0.98, 0.2, 0.25, 0, 0.55);
      addPart(g, eyeGeo, eyeMat, 0.13, 1.38, 0.53); addPart(g, eyeGeo, eyeMat, -0.13, 1.38, 0.53);
      // 长尾巴
      for (var tq = 0; tq < 5; tq++) {
        addPart(g, new T.SphereGeometry(0.1, 6, 5), mb, 0, 0.72 + tq * 0.12, -0.42 - tq * 0.16 - tq * tq * 0.02);
      }
      legs(mb);
    }
    g.userData.kind = kind;
    return g;
  }
  function buildWildlife() {
    wildlifeGroup = null;
    wildlifeList = [];
    if (!trailCurve || !scene) return;
    wildlifeGroup = new T.Group();
    // 7 种可爱动物沿山道错落分布（每座山都有）
    var plan = [
      { kind: 'rabbit', t: 0.10, side: 1 }, { kind: 'deer', t: 0.22, side: -1 },
      { kind: 'boar', t: 0.34, side: 1 }, { kind: 'monkey', t: 0.46, side: 1 },
      { kind: 'panda', t: 0.58, side: -1 }, { kind: 'antelope', t: 0.70, side: 1 },
      { kind: 'tiger', t: 0.82, side: -1 }
    ];
    var mt = mountain || {};
    var seed = 0;
    var key = String(mt.id || 'xiangshan');
    for (var kk = 0; kk < key.length; kk++) seed = (seed * 31 + key.charCodeAt(kk)) % 9973;
    plan.forEach(function (pl, i) {
      var t = clamp(pl.t + ((seed + i * 17) % 9 - 4) * 0.004, 0.04, 0.94);
      var pt = trailCurve.getPointAt(t);
      var tan = trailCurve.getTangentAt(t);
      var ln = Math.hypot(tan.x, tan.z) || 1;
      var nx = -tan.z / ln, nz = tan.x / ln;
      var off = 3.2 + ((seed + i * 7) % 5) * 0.45;
      var px = pt.x + nx * pl.side * off, pz = pt.z + nz * pl.side * off;
      var obj = makeAnimal(pl.kind);
      var sc = pl.kind === 'tiger' ? 0.95 : (pl.kind === 'rabbit' ? 0.9 : 1.0);
      obj.scale.setScalar(sc);
      obj.position.set(px, heightAt(px, pz) + 0.06, pz);
      obj.rotation.y = Math.atan2(tan.x, tan.z) + (pl.side > 0 ? -1.1 : 1.1);
      wildlifeGroup.add(obj);
      wildlifeList.push({ obj: obj, kind: pl.kind, baseY: obj.position.y, phase: i * 1.37, t: t, side: pl.side });
    });
    scene.add(wildlifeGroup);
  }

  // ===== 瀑布：部分名山（瀑布名山 + 约 1/3 山场）山腰有飞瀑与水雾 =====
  function strHash(str) {
    var h = 2166136261;
    for (var i = 0; i < String(str).length; i++) { h ^= String(str).charCodeAt(i); h = (h * 16777619) >>> 0; }
    return h;
  }
  function mountainHasWaterfall(m) {
    if (!m) return false;
    var n = m.name || '';
    if (n.indexOf('瀑布') >= 0) return true;
    var famous = ['庐山', '长白山', '黄山', '武夷山', '雁荡山', '云台山', '天目山', '九华山', '三清山', '四姑娘山', '玉龙雪山', '梅里雪山', '贡嘎山', '香山', '峨眉山', '崂山'];
    if (famous.indexOf(n) >= 0) return true;
    return (strHash(String(m.id || 'xiangshan')) % 3) === 0;
  }
  function makeWaterfallTex() {
    if (typeof document === 'undefined' || !document.createElement) return null;
    var cv = document.createElement('canvas'); cv.width = 64; cv.height = 256;
    var cx = cv.getContext('2d'); if (!cx) return null;
    cx.clearRect(0, 0, 64, 256);
    var grd = cx.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, 'rgba(225,244,255,0.92)'); grd.addColorStop(0.55, 'rgba(158,214,247,0.82)'); grd.addColorStop(1, 'rgba(240,252,255,0.95)');
    cx.fillStyle = grd;
    cx.beginPath(); cx.moveTo(18, 0); cx.lineTo(46, 0); cx.lineTo(54, 256); cx.lineTo(10, 256); cx.closePath(); cx.fill();
    for (var i = 0; i < 26; i++) {
      cx.strokeStyle = 'rgba(255,255,255,' + (0.25 + Math.random() * 0.5) + ')';
      cx.lineWidth = 1 + Math.random() * 2.4;
      var x = 12 + Math.random() * 40, y = Math.random() * 256;
      cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + (Math.random() - 0.5) * 5, y + 26 + Math.random() * 40); cx.stroke();
    }
    var tex = new T.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    return tex;
  }
  function buildWaterfall() {
    waterfallGroup = null; waterfallMist = null; waterfallTex = null;
    if (!mountain || !mountainHasWaterfall(mountain) || !trailCurve || !scene) return;
    var seed = strHash(String(mountain.id || 'xiangshan') + ':wf');
    var t = 0.36 + (seed % 17) * 0.01;
    var pt = trailCurve.getPointAt(t);
    var tan = trailCurve.getTangentAt(t);
    var ln = Math.hypot(tan.x, tan.z) || 1;
    var nx = -tan.z / ln, nz = tan.x / ln;
    var side = (seed % 2) ? 1 : -1;
    var off = 10.5;
    var bx = pt.x + nx * side * off, bz = pt.z + nz * side * off;
    var by = heightAt(bx, bz);
    waterfallGroup = new T.Group();
    // 岩壁
    var rockMat = animalMat(0x6f757a);
    var cliff = new T.Mesh(new T.DodecahedronGeometry(4.2, 0), rockMat);
    cliff.scale.set(1.15, 1.7, 0.85); cliff.position.set(bx, by + 3.4, bz); waterfallGroup.add(cliff);
    // 飞瀑水帘
    waterfallTex = makeWaterfallTex();
    var wfGeo = new T.PlaneGeometry(3.0, 11.5, 4, 12);
    var wfMat = new T.MeshBasicMaterial({ map: waterfallTex, transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false, color: 0xdff2ff });
    if (!waterfallTex) wfMat.color = new T.Color(0xbfe4ff);
    var fall = new T.Mesh(wfGeo, wfMat);
    fall.position.set(bx - nx * side * 1.2, by + 5.2, bz - nz * side * 1.2);
    fall.rotation.y = Math.atan2(nx, nz);
    fall.rotation.x = 0.08;
    waterfallGroup.add(fall);
    // 底部水潭与白雾
    var pool = new T.Mesh(new T.CircleGeometry(2.6, 16), new T.MeshBasicMaterial({ color: 0x5aa7d6, transparent: true, opacity: 0.75 }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(bx - nx * side * 1.4, by + 0.25, bz - nz * side * 1.4);
    waterfallGroup.add(pool);
    var n = 45, arr = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) {
      arr[i * 3] = bx - nx * side * 1.4 + (Math.random() - 0.5) * 4.2;
      arr[i * 3 + 1] = by + 0.4 + Math.random() * 3.8;
      arr[i * 3 + 2] = bz - nz * side * 1.4 + (Math.random() - 0.5) * 4.2;
    }
    var mg = new T.BufferGeometry(); mg.setAttribute('position', new T.BufferAttribute(arr, 3));
    waterfallMist = new T.Points(mg, new T.PointsMaterial({ color: 0xf2fbff, size: 0.6, transparent: true, opacity: 0.6, depthWrite: false }));
    waterfallGroup.add(waterfallMist);
    waterfallGroup.userData = { fall: fall, pool: pool, bx: bx, bz: bz, by: by };
    scene.add(waterfallGroup);
  }

  // ===== 随机加入山道的吊桥与山洞（按山 id 固定） =====
  function mountainHasBridge(m) { return (strHash(String((m && m.id) || 'x') + ':bridge') % 100) < 45; }
  function mountainHasCave(m) { return (strHash(String((m && m.id) || 'x') + ':cave') % 100) < 50; }
  function buildTrailFeatures() {
    trailBridgeGroup = null; trailCaveGroup = null;
    trailFeatures = { bridge: mountainHasBridge(mountain), cave: mountainHasCave(mountain) };
    if (!trailCurve || !scene) return;
    if (trailFeatures.bridge) {
      var t = 0.30;
      var pt = trailCurve.getPointAt(t), tan = trailCurve.getTangentAt(t);
      var ln = Math.hypot(tan.x, tan.z) || 1, nx = -tan.z / ln, nz = tan.x / ln;
      var cx = pt.x + nx * 6.5, cz = pt.z + nz * 6.5;
      var g = new T.Group();
      var woodMat = animalMat(0x9c6b3e), ropeMat = animalMat(0xd9c08e), postMat = animalMat(0x6b4526);
      var len = 11, seg = 11;
      for (var i = 0; i <= seg; i++) {
        var u = i / seg, along = (u - 0.5) * len;
        var sag = -Math.sin(u * Math.PI) * 0.65;
        var px = cx + tan.x / ln * along + nx * 0, pz = cz + tan.z / ln * along;
        var gy = heightAt(cx, cz);
        var plank = new T.Mesh(new T.BoxGeometry(1.05, 0.12, 0.86), woodMat);
        plank.position.set(px, gy + 1.7 + sag, pz);
        plank.rotation.y = Math.atan2(tan.x, tan.z) + Math.PI / 2;
        g.add(plank);
        if (i % 5 === 0) {
          [-1, 1].forEach(function (sd) {
            var post = new T.Mesh(new T.CylinderGeometry(0.1, 0.12, 2.6, 6), postMat);
            post.position.set(px - tan.z / ln * sd * 0.85, gy + 2.9, pz + tan.x / ln * sd * 0.85);
            g.add(post);
          });
        }
      }
      [-0.85, 0.85].forEach(function (sd) {
        var pts = [];
        for (var k = 0; k <= 10; k++) {
          var u2 = k / 10, along2 = (u2 - 0.5) * len;
          pts.push(new T.Vector3(cx + tan.x / ln * along2 - tan.z / ln * sd, heightAt(cx, cz) + 3.8 - Math.sin(u2 * Math.PI) * 0.75, cz + tan.z / ln * along2 + tan.x / ln * sd));
        }
        var curve = new T.CatmullRomCurve3(pts);
        var rope = new T.Mesh(new T.TubeGeometry(curve, 18, 0.055, 5, false), ropeMat);
        g.add(rope);
      });
      trailBridgeGroup = g;
      scene.add(g);
    }
    if (trailFeatures.cave) {
      var t2 = 0.55;
      var pt2 = trailCurve.getPointAt(t2), tan2 = trailCurve.getTangentAt(t2);
      var ln2 = Math.hypot(tan2.x, tan2.z) || 1, nx2 = -tan2.z / ln2, nz2 = tan2.x / ln2;
      var cx2 = pt2.x + nx2 * 6.0, cz2 = pt2.z + nz2 * 6.0;
      var cg = new T.Group();
      var rock = animalMat(0x777b74);
      var arch = new T.Mesh(new T.TorusGeometry(2.6, 0.95, 8, 14, Math.PI), rock);
      arch.position.set(cx2, heightAt(cx2, cz2) + 0.5, cz2);
      arch.rotation.y = Math.atan2(nx2, nz2) + Math.PI / 2;
      cg.add(arch);
      var hole = new T.Mesh(new T.CircleGeometry(2.05, 18), new T.MeshBasicMaterial({ color: 0x14110e }));
      hole.position.set(cx2 - nx2 * 0.2, heightAt(cx2, cz2) + 1.25, cz2 - nz2 * 0.2);
      hole.rotation.y = Math.atan2(nx2, nz2);
      cg.add(hole);
      trailCaveGroup = cg;
      scene.add(cg);
    }
  }

  function applyWeather(id) {
    weatherId = id || 'cloudy';
    // WoW 光照：强太阳 + 弱环境补光（阴影更蓝更深）+ 天蓝雾色（参考 world-of-claudecraft 的户外光比）
    var cfg = {
      sunny:  { fog: 0.0040, bg: 0x5c9cd6, sun: 1.92, hemi: 0.52, rain: false, leaf: 0.92, glow: 1.30 },
      cloudy: { fog: 0.0058, bg: 0x68a4dc, sun: 1.46, hemi: 0.55, rain: false, leaf: 0.80, glow: 0.72 },
      windy:  { fog: 0.0078, bg: 0x629fd8, sun: 1.50, hemi: 0.53, rain: false, leaf: 0.98, glow: 0.62 },
      fog:    { fog: 0.024,  bg: 0x9fc2dc, sun: 0.86, hemi: 0.64, rain: false, leaf: 0.50, glow: 0.28 },
      rain:   { fog: 0.016,  bg: 0x5f7fa0, sun: 0.76, hemi: 0.55, rain: true,  leaf: 0.44, glow: 0.20 }
    }[weatherId] || { fog: 0.0058, bg: 0x68a4dc, sun: 1.46, hemi: 0.55, rain: false, leaf: 0.80, glow: 0.72 };

    if (disasterId === 'lightning') cfg = { fog: 0.015, bg: 0x44536a, sun: 0.42, hemi: 0.42, rain: true, leaf: 0.30, glow: 0.12 };
    else if (disasterId === 'blizzard') cfg = { fog: 0.036, bg: 0xb8cadc, sun: 0.90, hemi: 0.82, rain: false, leaf: 0.10, glow: 0.30 };
    else if (disasterId === 'earthquake') cfg = { fog: 0.013, bg: 0xa8926c, sun: 1.05, hemi: 0.50, rain: false, leaf: 0.54, glow: 0.38 };
    else if (disasterId === 'downpour') cfg = { fog: 0.024, bg: 0x445a72, sun: 0.36, hemi: 0.45, rain: true, leaf: 0.28, glow: 0.10 };
    else if (disasterId === 'avalanche') cfg = { fog: 0.044, bg: 0xd6e2ee, sun: 0.82, hemi: 0.88, rain: false, leaf: 0.06, glow: 0.26 };
    else if (disasterId === 'gale') cfg = { fog: 0.020, bg: 0x7b8890, sun: 0.80, hemi: 0.58, rain: false, leaf: 1.0, glow: 0.24 };

    baseSun = cfg.sun; baseHemi = cfg.hemi; baseFog = cfg.fog; baseBg = cfg.bg; baseGlow = cfg.glow;
    scene.fog.density = cfg.fog;
    weatherBg = cfg.bg;
    scene.fog.color.setHex(cfg.bg);
    scene.background.setHex(cfg.bg);
    sunLight.intensity = cfg.sun;
    hemiLight.intensity = cfg.hemi;
    fillLight.intensity = cfg.sun * 0.14;
    skyMat.uniforms.glow.value = cfg.glow;
    skyMat.uniforms.lowColor.value.copy(scene.fog.color);
    weatherParticles.rain.visible = cfg.rain;
    weatherParticles.leaves.material.opacity = cfg.leaf;
    weatherParticles.snow.visible = disasterId === 'blizzard' || disasterId === 'avalanche';
    weatherParticles.rocks.visible = disasterId === 'earthquake';
    if (weatherParticles.gale) weatherParticles.gale.visible = disasterId === 'gale';
    if (cloudGroup) cloudGroup.visible = disasterId !== 'blizzard' && disasterId !== 'avalanche';
    // 彩虹只在晴朗 / 多云 / 微风且无灾害的白天出现（暴雨打雷、暴雪、夜间自动收起）
    if (rainbowGroup) rainbowGroup.visible = !isNightNow() && !disasterId &&
      (weatherId === 'sunny' || weatherId === 'cloudy' || weatherId === 'windy');
    if (birdGroup) birdGroup.visible = !disasterId && weatherId !== 'rain';
    // 暴雨与雷电天气都会打雷闪电（暴雨带打雷）
    if (disasterId !== 'lightning' && disasterId !== 'downpour') { lightningMesh.visible = false; lightningMesh.branch.visible = false; }
  }

  function applyDisaster(id) {
    disasterId = id || null;
    if (disasterId === 'earthquake') shake = 2.8;
    if (disasterId === 'gale') shake = 0.9;
    if (disasterId === 'avalanche') shake = 2.4;
    if (disasterId === 'blizzard') shake = 0.5;
    if (disasterId === 'lightning' || disasterId === 'downpour') { lightningTimer = 0.4; lightningNextAt = 0; lightningUntil = 0; }
    if (CH && hiker) CH.setMood(hiker, disasterId ? 'scared' : playerMood);
    if (ready) applyWeather(weatherId);
  }

  function applyTime(minutes) {
    timeMinutes = minutes;
    var t = clamp(minutes / 540, 0, 1);
    var ang = Math.PI * (0.12 + t * 0.76);
    var hp = trailCurve ? trailCurve.getPointAt(clamp(currentProgress, 0, 1)) : new T.Vector3();
    sunLight.position.set(hp.x + Math.cos(ang) * 120, 35 + Math.sin(ang) * 110, hp.z - 70);
    sunLight.target.position.set(hp.x, hp.y, hp.z);
    sunLight.target.updateMatrixWorld();
    var warm = t > 0.72 ? 0xffa85c : 0xffe9b8;
    sunLight.color.setHex(warm);
    sunDisc.position.set(hp.x + Math.cos(ang) * 280, 30 + Math.sin(ang) * 190, hp.z - 210);
    sunDisc.lookAt(camera.position);
    skyMat.uniforms.sunDir.value.copy(sunDisc.position).normalize();
    skyMat.uniforms.sunColor.value.setHex(warm);
    // 天光与雾色随时间变化：清晨清冷 → 正午通透 → 午后暖金 → 傍晚橙灰
    var topC = (terrainCfg.skyTop ? new T.Color(terrainCfg.skyTop) : new T.Color(WOW.skyTop)).lerp(new T.Color(WOW.skyTop), 0.62);
    var horC = (terrainCfg.skyHorizon ? new T.Color(terrainCfg.skyHorizon) : new T.Color(WOW.skyHorizon)).lerp(new T.Color(WOW.skyHorizon), 0.55);
    if (t < 0.22) {
      topC.lerp(new T.Color(0x4f8fdc), 0.35);
      horC.lerp(new T.Color(0xe4f0fb), 0.35);
    } else if (t > 0.66) {
      var g = smoothstep(0.66, 1.0, t);
      topC.lerp(new T.Color(0x39549a), g * 0.72);
      horC.lerp(new T.Color(0xffb066), g * 0.80);
    }
    var midC = (terrainCfg.skyMid ? new T.Color(terrainCfg.skyMid) : new T.Color(WOW.skyMid)).lerp(new T.Color(WOW.skyMid), 0.62);
    if (t > 0.66) midC.lerp(new T.Color(0xf29a66), smoothstep(0.66, 1.0, t) * 0.55);
    skyMat.uniforms.topColor.value.copy(topC);
    skyMat.uniforms.midColor.value.copy(midC);
    skyMat.uniforms.horizonColor.value.copy(horC);
    if (scene && scene.fog) {
      scene.fog.color.setHex(weatherBg).lerp(horC, t > 0.66 ? 0.24 : 0.12);
      scene.background.copy(scene.fog.color);
      // 天空低空色每帧同步雾色，消除地平线接缝（手绘卡通世界的关键）
      skyMat.uniforms.lowColor.value.copy(scene.fog.color);
    }
    var sunDir = sunDisc.position.clone().sub(hp).normalize();
    var warmAmt = smoothstep(0.62, 1.0, t);
    // ===== 仅 16:00 后夜间模式（默认白天）：环境变黑变暗 =====
    var night = isNightNow();
    daySunVisible = !night;
    if (!night) {
      // ===== 白天模式：明亮通透的晴空、耀眼的太阳与蓬松云朵 =====
      topC.lerp(new T.Color(0x2e8be8), 0.28);
      midC.lerp(new T.Color(0x67bdf5), 0.28);
      horC.lerp(new T.Color(0xd9f1ff), 0.30);
      skyMat.uniforms.topColor.value.copy(topC);
      skyMat.uniforms.midColor.value.copy(midC);
      skyMat.uniforms.horizonColor.value.copy(horC);
      skyMat.uniforms.glow.value = Math.max(baseGlow, 1.05);
      sunLight.intensity = baseSun * 1.18;
      hemiLight.intensity = baseHemi * 1.18;
      fillLight.intensity = baseSun * 0.18;
      if (sunDisc && sunDisc.material) {
        sunDisc.material.color.setHex(0xfff6cc);
        sunDisc.material.opacity = 0.98;
        sunDisc.scale.setScalar(1.28);
      }
    }
    if (night) {
      topC.lerp(new T.Color(0x06101f), 0.86);
      midC.lerp(new T.Color(0x0d1930), 0.84);
      horC.lerp(new T.Color(0x18263f), 0.76);
      skyMat.uniforms.topColor.value.copy(topC);
      skyMat.uniforms.midColor.value.copy(midC);
      skyMat.uniforms.horizonColor.value.copy(horC);
      skyMat.uniforms.lowColor.value.copy(new T.Color(0x14213a));
      skyMat.uniforms.glow.value = 0.30;
      skyMat.uniforms.sunColor.value.setHex(0xcfe0ff);
      if (scene && scene.fog) {
        scene.fog.color.setHex(0x14213a).lerp(horC, 0.25);
        scene.background.copy(scene.fog.color);
        scene.fog.density = Math.min(0.06, baseFog * 1.3);
      }
      sunLight.intensity = baseSun * 0.42;
      sunLight.color.setHex(0xa9c0ee);
      hemiLight.intensity = baseHemi * 0.62;
      fillLight.intensity = baseSun * 0.06;
      fillLight.color.setHex(0x7f9bd6);
      if (sunDisc && sunDisc.material) { sunDisc.material.color.setHex(0xdfe8ff); sunDisc.material.opacity = 0.9; sunDisc.scale.setScalar(1.0); }
      warmAmt = 0;
    }
    if (rainbowGroup) {
      rainbowGroup.visible = !night && !disasterId &&
        (weatherId === 'sunny' || weatherId === 'cloudy' || weatherId === 'windy');
      if (rainbowGroup.visible) {
        rainbowGroup.position.set(hp.x - Math.cos(ang) * 210, 32, hp.z + 195);
        rainbowGroup.lookAt(camera.position.x, rainbowGroup.position.y, camera.position.z);
      }
    }
    try { if (document.body) document.body.classList.toggle('night-mode', night); } catch (e) { /* 忽略 */ }
    // 夜间开关常驻可点击：默认白天，每帧同步文案与按下状态，避免被天空渲染覆写
    try {
      var np = document.getElementById('nightPill');
      if (np) {
        np.hidden = false;
        np.classList.toggle('on', night);
        np.textContent = night ? '🌙 夜间模式' : '☀ 白天模式';
        np.setAttribute('aria-pressed', night ? 'true' : 'false');
      }
    } catch (e) { /* 忽略 */ }
    if (TOON) TOON.setSun(sunDir, warmAmt);
    if (toonCloudMat && toonCloudMat.uniforms && toonCloudMat.uniforms.uWarm) {
      toonCloudMat.uniforms.uWarm.value = warmAmt;
    }
  }

  function updateParticles(dt, elapsed) {
    var anchor = hiker ? hiker.position : new T.Vector3();
    var wind = weatherId === 'windy' ? 9 : weatherId === 'rain' ? 5 : 2.2;
    if (disasterId === 'gale') {
      wind = 34;
      // 暴风：镜头随风轻微晃动，营造站不稳的临场感
      shake = Math.max(shake, 0.5 + Math.sin(elapsed * 1.9) * 0.16);
    } else if (disasterId === 'blizzard') wind = 12;
    else if (disasterId === 'avalanche') wind = 16;
    var lp = weatherParticles.leaves.geometry.attributes.position;
    for (var i = 0; i < lp.count; i++) {
      var x = lp.getX(i) + wind * dt * (0.6 + (i % 5) * 0.12);
      var y = lp.getY(i) - (2.6 + (i % 4) * 0.5) * dt;
      var z = lp.getZ(i) + Math.sin(timeMinutes * 0.01 + i) * dt * 1.5;
      if (y < heightAt(x, z) + 0.5 || Math.abs(x - anchor.x) > 55 || Math.abs(z - anchor.z) > 55) {
        x = anchor.x + (Math.random() - 0.5) * 85;
        y = anchor.y + 18 + Math.random() * 20;
        z = anchor.z + (Math.random() - 0.5) * 85;
      }
      lp.setXYZ(i, x, y, z);
    }
    lp.needsUpdate = true;

    if (weatherParticles.rain.visible) {
      var rp = weatherParticles.rain.geometry.attributes.position;
      for (var r = 0; r < rp.count; r++) {
        var rx = rp.getX(r), ry = rp.getY(r) - 38 * dt, rz = rp.getZ(r);
        if (ry < heightAt(rx, rz) || Math.abs(rx - anchor.x) > 46 || Math.abs(rz - anchor.z) > 46) {
          rx = anchor.x + (Math.random() - 0.5) * 72;
          ry = anchor.y + 24 + Math.random() * 20;
          rz = anchor.z + (Math.random() - 0.5) * 72;
        }
        rp.setXYZ(r, rx, ry, rz);
      }
      rp.needsUpdate = true;
    }

    if (weatherParticles.snow.visible) {
      var sp = weatherParticles.snow.geometry.attributes.position;
      for (var s = 0; s < sp.count; s++) {
        var sx = sp.getX(s) + (8 + (s % 4) * 1.8) * dt;
        var sy = sp.getY(s) - (5 + (s % 3)) * dt;
        var sz = sp.getZ(s) + Math.sin(elapsed * 1.4 + s) * dt * 2.4;
        if (sy < heightAt(sx, sz) || Math.abs(sx - anchor.x) > 48 || Math.abs(sz - anchor.z) > 48) {
          sx = anchor.x + (Math.random() - 0.5) * 76;
          sy = anchor.y + 24 + Math.random() * 22;
          sz = anchor.z + (Math.random() - 0.5) * 76;
        }
        sp.setXYZ(s, sx, sy, sz);
      }
      sp.needsUpdate = true;
    }

    if (weatherParticles.gale && weatherParticles.gale.visible) {
      var gp = weatherParticles.gale.geometry.attributes.position;
      for (var g = 0; g < gp.count; g++) {
        var gx = gp.getX(g) + (30 + (g % 6) * 3.4) * dt;
        var gy = gp.getY(g) - (2.2 + (g % 4) * 0.8) * dt + Math.sin(elapsed * 3.1 + g) * dt * 2.2;
        var gz = gp.getZ(g) + Math.cos(elapsed * 1.7 + g * 0.7) * dt * 5.5;
        if (gx - anchor.x > 48 || gy < heightAt(gx, gz) + 0.4 || Math.abs(gz - anchor.z) > 48) {
          gx = anchor.x - 44 + Math.random() * 10;
          gy = anchor.y + 2 + Math.random() * 24;
          gz = anchor.z + (Math.random() - 0.5) * 86;
        }
        gp.setXYZ(g, gx, gy, gz);
      }
      gp.needsUpdate = true;
    }

    if (weatherParticles.rocks.visible) {
      var kp = weatherParticles.rocks.geometry.attributes.position;
      shake = Math.max(0, shake - dt * 0.32);
      for (var ri = 0; ri < kp.count; ri++) {
        var rx2 = kp.getX(ri), ry2 = kp.getY(ri) - (14 + (ri % 5) * 2) * dt, rz2 = kp.getZ(ri);
        if (ry2 < heightAt(rx2, rz2) || Math.abs(rx2 - anchor.x) > 36 || Math.abs(rz2 - anchor.z) > 36) {
          rx2 = anchor.x + (Math.random() - 0.5) * 55;
          ry2 = anchor.y + 18 + Math.random() * 15;
          rz2 = anchor.z + (Math.random() - 0.5) * 55;
        }
        kp.setXYZ(ri, rx2, ry2, rz2);
      }
      kp.needsUpdate = true;
    }

    if (disasterId === 'lightning' || disasterId === 'downpour') {
      if (!lightningNextAt) lightningNextAt = elapsed + 0.4;
      if (elapsed >= lightningNextAt) {
        lightningNextAt = elapsed + (disasterId === 'downpour' ? (1.3 + Math.random() * 2.4) : (1.4 + Math.random() * 2.6));
        var lp2 = lightningMesh.geometry.attributes.position;
        var bx = anchor.x + (Math.random() - 0.5) * 45;
        var bz = anchor.z - 25 - Math.random() * 28;
        var by = anchor.y + 56;
        for (var q = 0; q < 9; q++) {
          lp2.setXYZ(q, bx + (Math.random() - 0.5) * 8, by - q * 6.2, bz + (Math.random() - 0.5) * 5);
        }
        lp2.needsUpdate = true;
        var bp = lightningMesh.branch.geometry.attributes.position;
        for (var br = 0; br < 5; br++) bp.setXYZ(br, bx + (br - 1) * 2, by - 22 - br * 5.2, bz + (Math.random() - 0.5) * 6);
        bp.needsUpdate = true;
        lightningMesh.visible = true; lightningMesh.branch.visible = true;
        lightningUntil = elapsed + 1.15;
        flashLight.position.set(bx, by - 18, bz);
        flashLight.intensity = 5.2;
        shake = Math.max(shake, 0.55);
        lightningStrikes += 1;
        if (global.XS_AUDIO) global.XS_AUDIO.play('thunder');
      }
      if (elapsed < lightningUntil) {
        lightningMesh.visible = true; lightningMesh.branch.visible = true;
      } else {
        lightningMesh.visible = false; lightningMesh.branch.visible = false;
        if (flashLight) flashLight.intensity = 0;
      }
    } else if (flashLight) {
      flashLight.intensity = 0;
      lightningUntil = 0;
      lightningNextAt = 0;
    }

    // 炊烟上升
    if (smokePoints) {
      var smp = smokePoints.geometry.attributes.position, origins = smokePoints.userData.origins;
      for (var si = 0; si < smp.count; si++) {
        var o = origins[si], sy2 = smp.getY(si) + dt * 1.8;
        var sx2 = o.x + Math.sin(elapsed * 0.9 + si) * 0.55 + (sy2 - o.y) * 0.15;
        if (sy2 > o.y + 11) sy2 = o.y;
        smp.setXYZ(si, sx2, sy2, o.z + Math.cos(elapsed * 0.7 + si) * 0.45);
      }
      smp.needsUpdate = true;
    }
    if (cloudGroup) {
      cloudGroup.position.x = Math.sin(elapsed * 0.012) * 18;
      cloudGroup.children.forEach(function (g) {
        var d = g.userData.drift || 0;
        g.position.x += d * dt * 0.55 * (disasterId === 'gale' ? 6 : 1);
        if (g.position.x > 300) g.position.x = -300;
        if (g.position.x < -300) g.position.x = 300;
      });
    }
  }

  function updateScenery(dt, elapsed) {
    if (fallenGroup && CH) {
      for (var fd = 0; fd < fallenGroup.children.length; fd++) {
        var fo = fallenGroup.children[fd];
        CH.animate(fo, elapsed + (fo.userData.fallenPhase || 0), false);
      }
    }
    for (var w = 0; w < windmillBlades.length; w++) {
      windmillBlades[w].obj.rotation.z += dt * windmillBlades[w].speed;
    }
    for (var f = 0; f < bannerFlags.length; f++) {
      bannerFlags[f].obj.rotation.x = Math.sin(elapsed * 2.8 + bannerFlags[f].phase) * 0.22;
      bannerFlags[f].obj.rotation.y = Math.sin(elapsed * 1.9 + bannerFlags[f].phase * 1.7) * 0.12;
    }
    for (var cr = 0; cr < glowCrystals.length; cr++) {
      var gc = glowCrystals[cr];
      var pulse = 0.75 + Math.sin(elapsed * 2.2 + gc.phase) * 0.22;
      gc.halo.material.opacity = 0.34 + pulse * 0.22;
      gc.halo.scale.setScalar(4.0 + pulse * 0.9);
    }
    // 索道吊椅 / 吊箱沿钢索往返运行，带轻微摆动
    for (var cc = 0; cc < cableCars.length; cc++) {
      var car = cableCars[cc];
      if (cableRide && cableRide.car === car) continue; // 乘坐中的吊箱交给乘坐动画驱动
      var ph = (elapsed * car.speed + car.offset) % 2;
      var cu = ph <= 1 ? ph : 2 - ph;
      var cp = car.curve.getPoint(cu);
      car.obj.position.set(cp.x, cp.y - 0.3, cp.z);
      car.obj.rotation.z = Math.sin(elapsed * 2.3 + car.sway) * 0.07 + (ph <= 1 ? -0.05 : 0.05);
    }
    // 乘坐缆车特效：吊箱沿钢索加速滑向山顶，带速度感抖动与光影闪烁
    if (cableRide && cableRide.car) {
      cableRide.t += dt;
      var rideU = clamp(cableRide.t / cableRide.dur, 0, 1);
      var rideEase = rideU < 0.5 ? 2 * rideU * rideU : 1 - Math.pow(-2 * rideU + 2, 2) / 2;
      var rideP = cableRide.car.curve.getPoint(rideEase);
      var buzz = Math.sin(rideU * 32) * 0.07 * (1 - rideU * 0.4);
      cableRide.car.obj.position.set(rideP.x, rideP.y - 0.3 + buzz, rideP.z);
      cableRide.car.obj.rotation.z = Math.sin(rideU * 16) * 0.18 * (1 - rideU);
      cableRide.car.obj.rotation.x = Math.sin(rideU * 13) * 0.05;
      shake = Math.max(shake, 0.35 * Math.sin(rideU * Math.PI));
      if (rideU >= 1) {
        cableRide.car.obj.rotation.x = 0;
        cableRide = null;
      }
    }
    // GM 交通工具特效：螺旋桨旋转 / 火箭火焰喷吐
    if (travelKind && travelUnits[travelKind]) {
      var tvUnit = travelUnits[travelKind];
      if (travelKind === 'plane' && tvUnit.userData.prop) {
        tvUnit.userData.prop.rotation.x += dt * 26;
      } else if (travelKind === 'rocket') {
        var tvF1 = tvUnit.userData.flame, tvF2 = tvUnit.userData.flame2;
        if (tvF1) {
          var fs1 = 0.82 + Math.random() * 0.42;
          tvF1.scale.set(fs1, 0.78 + Math.random() * 0.55, fs1);
          tvF1.material.opacity = 0.72 + Math.random() * 0.26;
        }
        if (tvF2) {
          var fs2 = 0.7 + Math.random() * 0.6;
          tvF2.scale.set(fs2, 0.7 + Math.random() * 0.6, fs2);
        }
        shake = Math.max(shake, 0.22);
      } else if (travelKind === 'train' || travelKind === 'car') {
        // 车体轻微颠簸
        tvUnit.rotation.x = Math.sin(elapsed * 18) * 0.012;
      }
    }
    // 美食嘉年华的气球轻晃
    for (var cb = 0; cb < carnivalBalloons.length; cb++) {
      var bl = carnivalBalloons[cb];
      bl.obj.position.y = bl.baseY + Math.sin(elapsed * 1.7 + bl.phase) * 0.28;
      bl.obj.rotation.y = Math.sin(elapsed * 0.8 + bl.phase) * 0.25;
    }
    if (carnivalGroup && carnivalGroup.userData.wheel) {
      carnivalGroup.userData.wheel.rotation.z += dt * 0.32;
    }
    if (mistGroup) {
      mistGroup.children.forEach(function (sp) {
        var ph = sp.userData.phase || 0;
        sp.position.y = sp.userData.baseY + Math.sin(elapsed * 0.28 + ph) * 1.6;
        sp.material.rotation += dt * 0.008;
      });
    }
    if (birdGroup && birdGroup.visible) {
      birdGroup.children.forEach(function (b) {
        var u = b.userData;
        var a = elapsed * u.speed + u.phase;
        b.position.set(Math.cos(a) * u.radius, u.height + Math.sin(elapsed * 0.5 + u.phase) * 2.4, Math.sin(a) * u.radius);
        b.rotation.y = -a + Math.PI / 2;
        var flap = Math.sin(elapsed * 7.5 + u.phase) * 0.55;
        u.wingL.rotation.z = 0.22 + flap;
        u.wingR.rotation.z = -0.22 - flap;
      });
    }
    if (waterMesh && waterMesh.material && waterMesh.material.map) {
      waterMesh.material.map.offset.y -= dt * 0.045;
    }
    // 野生动物：兔子蹦跳、其他动物轻轻摆头 / 呼吸
    for (var wi = 0; wi < wildlifeList.length; wi++) {
      var wl = wildlifeList[wi];
      var wobj = wl.obj;
      if (wl.kind === 'rabbit') {
        var hop = Math.max(0, Math.sin(elapsed * 3.1 + wl.phase));
        wobj.position.y = wl.baseY + hop * 0.36;
        wobj.rotation.z = -hop * 0.12;
      } else if (wl.kind === 'tiger') {
        wobj.position.y = wl.baseY + Math.sin(elapsed * 1.6 + wl.phase) * 0.04;
        wobj.rotation.y += Math.sin(elapsed * 0.6 + wl.phase) * dt * 0.25;
      } else {
        wobj.position.y = wl.baseY + Math.sin(elapsed * 1.9 + wl.phase) * 0.035;
        wobj.rotation.z = Math.sin(elapsed * 1.2 + wl.phase) * 0.035;
      }
    }
    // 瀑布：水帘纹理下滑 + 白雾翻涌 + 水面微光
    if (waterfallGroup) {
      if (waterfallTex && waterfallTex.offset) waterfallTex.offset.y -= dt * 0.85;
      if (waterfallMist) {
        var wmp = waterfallMist.geometry.attributes.position;
        for (var wm = 0; wm < wmp.count; wm++) {
          var wy = wmp.getY(wm) + dt * (1.2 + (wm % 3) * 0.5);
          if (wy > waterfallGroup.userData.by + 4.6) wy = waterfallGroup.userData.by + 0.3;
          wmp.setXYZ(wm, wmp.getX(wm) + Math.sin(elapsed * 2 + wm) * dt * 0.4, wy, wmp.getZ(wm) + Math.cos(elapsed * 1.7 + wm) * dt * 0.4);
        }
        wmp.needsUpdate = true;
      }
    }
    if (scenicGroup && scenicGroup.visible) {
      for (var i = 0; i < scenicFlames.length; i++) {
        var f = scenicFlames[i];
        f.scale.set(0.88 + Math.sin(elapsed * 9 + i * 2) * 0.14, 0.86 + Math.sin(elapsed * 11 + i) * 0.18, 0.88);
      }
      if (scenicLight) scenicLight.intensity = 1.7 + Math.sin(elapsed * 10.4) * 0.22;
      if (scenicSteam) {
        var sp2 = scenicSteam.geometry.attributes.position;
        for (var k = 0; k < sp2.count; k++) {
          var y = sp2.getY(k) + dt * (0.42 + (k % 4) * 0.08);
          if (y > 1.9) y = 0.22;
          sp2.setXYZ(k, 0.24 + Math.sin(elapsed * 1.6 + k) * 0.10 * (y - 0.2), y,
            0.82 + Math.cos(elapsed * 1.2 + k) * 0.08 * (y - 0.2));
        }
        sp2.needsUpdate = true;
      }
    }
  }

  function updateTeammates(elapsed, dt) {
    if (!teammateGroup) return;
    if (podiumOn && podiumBase) {
      for (var p = 0; p < teammates.length; p++) {
        var tm = teammates[p];
        if (!tm.obj) continue;
        var side = p % 2 ? 1 : -1, row = Math.floor(p / 2);
        var tx = podiumBase.x + side * (9.2 + (row % 3) * 1.2);
        var tz = podiumBase.z - 1.6 + row * 1.4;
        tm.obj.position.set(tx, heightAt(tx, tz) + 0.30, tz);
        tm.obj.rotation.y = Math.atan2(podiumBase.x - tx, podiumBase.z - tz);
        tm.obj.rotation.z = 0;
        if (tm.downPose) { if (CH) CH.setPose(tm.obj, 'stand'); tm.downPose = false; }
        if (CH) CH.animate(tm.obj, elapsed + p * 0.35, false);
      }
      return;
    }
    for (var i = 0; i < teammates.length; i++) {
      var m = teammates[i];
      if (!m.obj || m.targetProgress === undefined) continue;
      m.progress += (m.targetProgress - m.progress) * Math.min(1, dt * 3.0);
      var t = clamp(m.progress / 100, 0, 1);
      var pt = trailCurve.getPointAt(t);
      var tan = trailCurve.getTangentAt(t);
      var ln = Math.hypot(tan.x, tan.z) || 1;
      var nx = -tan.z / ln, nz = tan.x / ln;
      var side = (m.side || 1) * (1.5 + (i % 3) * 0.75);
      var px = pt.x + nx * side, pz = pt.z + nz * side;
      if (m.downed) {
        // 体力不支倒地：侧躺在原地休息，恢复后自动爬起
        m.obj.rotation.order = 'YXZ';
        m.obj.rotation.y = Math.atan2(tan.x, tan.z);
        m.obj.rotation.z = (m.side || 1) > 0 ? 1.48 : -1.48;
        m.obj.position.set(px, heightAt(px, pz) + 0.38 + Math.sin(elapsed * 1.6 + i) * 0.015, pz);
        if (CH) {
          if (!m.downPose) { CH.setPose(m.obj, 'down'); m.downPose = true; }
          CH.animate(m.obj, elapsed + i * 0.7, false);
        }
      } else {
        if (m.downPose) { if (CH) CH.setPose(m.obj, 'stand'); m.downPose = false; }
        m.obj.rotation.z = 0;
        m.obj.position.set(px, heightAt(px, pz) + 0.30 + Math.sin(elapsed * 2.2 + i) * 0.05, pz);
        m.obj.rotation.y = Math.atan2(tan.x, tan.z);
        if (CH) CH.animate(m.obj, elapsed + i * 0.7, Math.abs(m.targetProgress - m.progress) > 0.05);
      }
    }
  }

  function updateCamera(dt, elapsed) {
    var t = clamp(currentProgress, 0, 1);
    var pos = trailCurve.getPointAt(t);
    var tan = trailCurve.getTangentAt(t);
    var forward = new T.Vector3(tan.x, 0, tan.z).normalize();
    var yawQ = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), orbitYaw);
    forward.applyQuaternion(yawQ);

    var sitting = scenicMode === 'rest' || scenicMode === 'station';
    if (hiker) {
      var bob = sitting ? 0 : Math.sin(elapsed * 2.4) * 0.04;
      if (podiumOn && podiumBase) {
        var slot = podiumRank === 1 ? { x: 0, h: 2.25, z: 0 } :
          podiumRank === 2 ? { x: -2.5, h: 1.45, z: 0 } :
          podiumRank === 3 ? { x: 2.5, h: 0.95, z: 0 } : { x: 4.9, h: 0.55, z: 1.2 };
        hiker.position.set(podiumBase.x + slot.x, podiumBase.y + slot.h + 0.30 + Math.sin(elapsed * 2.0) * 0.05, podiumBase.z + slot.z);
        hiker.rotation.y = Math.sin(elapsed * 0.8) * 0.32;
        hiker.visible = true;
        if (CH) CH.animate(hiker, elapsed, false);
      } else {
        hiker.position.set(pos.x, pos.y + 0.30 + bob, pos.z);
        hiker.rotation.y = showcase ? (showcaseYaw += dt * 0.45) : Math.atan2(tan.x, tan.z);
        hiker.visible = !travelKind && (viewMode !== 'fpv' || showcase || sitting || !!summitOrbit);
        if (CH) CH.animate(hiker, elapsed, Math.abs(targetProgress - currentProgress) > 0.0005);
      }
    }
    if (scenicGroup && sitting) {
      var right = new T.Vector3(-forward.z, 0, forward.x);
      scenicGroup.position.set(pos.x + right.x * 1.3, pos.y + 0.12, pos.z + right.z * 1.3);
      scenicGroup.rotation.y = Math.atan2(forward.x, forward.z);
    }
    // GM 交通工具：沿山道贴着当前进度行进，车身朝向切线方向
    if (travelKind && travelUnits[travelKind]) {
      var tvObj = travelUnits[travelKind];
      var hover = travelKind === 'plane' ? 1.5 + Math.sin(elapsed * 3.1) * 0.22 :
        travelKind === 'rocket' ? 0.7 + Math.sin(elapsed * 5.2) * 0.06 :
          travelKind === 'car' ? 0.14 : 0.1;
      tvObj.position.set(pos.x, pos.y + 0.30 + hover, pos.z);
      tvObj.rotation.y = Math.atan2(-tan.z, tan.x);
      tvObj.rotation.z = travelKind === 'plane' ? Math.sin(elapsed * 2.2) * 0.14 :
        (travelKind === 'rocket' ? -0.05 : 0);
    }
    // 登顶 360° 环绕镜头：绕角色与山顶整圈旋转后再进入结算
    if (summitOrbit) {
      if (summitOrbit.start === null) summitOrbit.start = elapsed;
      var orbitT = elapsed - summitOrbit.start;
      var orbitP = clamp(orbitT / summitOrbit.dur, 0, 1);
      var orbitAng = orbitP * Math.PI * 2 + 0.5;
      var orbitRad = 9.6 - orbitP * 1.6;
      var orbitDesired = new T.Vector3(
        pos.x + Math.sin(orbitAng) * orbitRad,
        pos.y + 3.4 + Math.sin(orbitP * Math.PI) * 2.6,
        pos.z + Math.cos(orbitAng) * orbitRad
      );
      camera.position.lerp(orbitDesired, Math.min(1, dt * 6.5));
      camera.lookAt(new T.Vector3(pos.x, pos.y + 1.7, pos.z));
      if (orbitP >= 1) summitOrbit = null;
      return;
    }
    var targetLook = new T.Vector3(pos.x, pos.y + 2.4, pos.z);
    var desired;
    if (podiumOn && podiumBase) {
      var ang = Math.sin(elapsed * 0.22) * 0.14;
      desired = new T.Vector3(
        podiumBase.x + Math.sin(ang) * 11.5 - 0.6,
        podiumBase.y + 6.6,
        podiumBase.z + Math.cos(ang) * 11.5 + 2.0
      );
      targetLook = new T.Vector3(podiumBase.x - 3.0, podiumBase.y + 2.4, podiumBase.z);
      if (podiumSnap) { camera.position.copy(desired); podiumSnap = false; }
    } else if (showcase) {
      var ang = elapsed * 0.22 + 0.7;
      desired = new T.Vector3(pos.x + Math.sin(ang) * 6.2, pos.y + 2.9, pos.z + Math.cos(ang) * 6.2);
      targetLook.set(pos.x, pos.y + 1.95, pos.z);
    } else if (sitting) {
      // 歇脚近景：看到角色坐姿、营火与热茶，以及远处的层叠山峦
      var rt = new T.Vector3(-forward.z, 0, forward.x);
      var sway = Math.sin(elapsed * 0.35) * 0.6;
      desired = pos.clone()
        .add(rt.multiplyScalar(3.8 + sway))
        .add(forward.clone().multiplyScalar(-2.6))
        .add(new T.Vector3(0, 2.35, 0));
      targetLook.set(pos.x, pos.y + 1.35, pos.z);
    } else if (scenicMode === 'view') {
      // 观景全景：高位俯瞰，缓缓环摇
      orbitYaw += dt * 0.055;
      var vf = forward.clone().applyQuaternion(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), orbitYaw));
      desired = pos.clone().add(vf.clone().multiplyScalar(-8.5)).add(new T.Vector3(0, 10.5, 0));
      targetLook = pos.clone().add(vf.clone().multiplyScalar(32)).add(new T.Vector3(0, -1.5, 0));
    } else if (viewMode === 'fpv') {
      desired = new T.Vector3(pos.x, pos.y + 2.62, pos.z);
      targetLook = desired.clone().add(forward.clone().multiplyScalar(12));
      targetLook.y += Math.sin(orbitPitch) * 10;
    } else {
      var dist = chaseDistance;
      desired = pos.clone()
        .add(forward.clone().multiplyScalar(-dist * Math.cos(orbitPitch)))
        .add(new T.Vector3(0, 3.6 + dist * Math.sin(orbitPitch) + 0.6, 0));
      targetLook.y += 0.8;
    }
    var minGround = heightAt(desired.x, desired.z) + (viewMode === 'fpv' ? 1.4 : 1.8);
    if (desired.y < minGround && !showcase && !podiumOn) desired.y = minGround;
    camera.position.lerp(desired, Math.min(1, dt * 4.2));
    if (shake > 0.01) {
      camera.position.x += (Math.random() - 0.5) * shake * 0.55;
      camera.position.y += (Math.random() - 0.5) * shake * 0.45;
      shake = Math.max(0, shake - dt * 1.2);
    }
    camera.lookAt(targetLook);
  }

  function tick() {
    requestAnimationFrame(tick);
    var rawDt = Math.min(clock.getDelta(), 1.0); // 真实经过时间：软件渲染低帧率时驾驶 / 比赛仍按真实速度推进
    var dt = Math.min(rawDt, 0.05);              // 场景动画平滑步长
    var elapsed = clock.elapsedTime;
    if (TOON) TOON.setTime(elapsed);
    // GM 交通工具行进动画：每个渲染帧按时间把进度分成小段一步步推进（火箭 / 飞机 / 火车 / 汽车）
    if (travelAnim) {
      var ta = travelAnim;
      var tfrac = clamp((elapsed - ta.t0) / ta.dur, 0, 1);
      var tseg = Math.floor(tfrac * ta.segments) / ta.segments; // 量化成小步：一蹦一跳像走路一样前进
      targetProgress = ta.from + (1 - ta.from) * tseg;            // 一小段一小段直接到达山顶
      var segNow = Math.floor(tfrac * ta.segments);
      if (segNow > ta.lastSeg) {
        ta.lastSeg = segNow;
        locoState = locoState === 'walk' ? 'hop' : 'walk';
        if (CH && hiker) CH.playLocomotion(hiker, locoState, locoState === 'hop' ? 3 : 5, elapsed);
      }
      if (tfrac >= 1) { targetProgress = 1; travelAnim = null; }
    }
    var followK = travelAnim ? 6.5 : 2.8;
    currentProgress += (targetProgress - currentProgress) * Math.min(1, dt * followK);
    if (Math.abs(targetProgress - currentProgress) < 0.0002) currentProgress = targetProgress;
    updateParticles(dt, elapsed);
    updateScenery(dt, elapsed);
    updateTeammates(elapsed, dt);
    if (championDescent) {
      var remain = rawDt;
      while (remain > 0.0001 && championDescent) {
        var step = Math.min(remain, 0.05);
        updateChampionDescent(step, elapsed);
        remain -= step;
      }
    } else updateCamera(dt, elapsed);
    applyTime(timeMinutes);
    // 山脚赛车场 / 拳击馆独立场景由 XS_SPORTS 接管渲染（共用同一 WebGLRenderer）
    if (global.XS_SPORTS && global.XS_SPORTS.isActive && global.XS_SPORTS.isActive()) {
      global.XS_SPORTS.tick(rawDt, elapsed);
      return;
    }
    renderer.render(scene, camera);
  }

  function disposeScene() {
    if (!scene) return;
    scene.traverse(function (o) {
      if (o.geometry && o.geometry.dispose) o.geometry.dispose();
    });
  }

  // 山道旁倒地的生肖：沿途 5 处侧躺歇息的生肖路人，给登山路添点「同路人」的 story 感
  function buildFallenZodiacs() {
    fallenGroup = null;
    if (!CH || !trailCurve) return;
    var FALLEN_IDS = ['rabbit', 'dog', 'monkey', 'pig', 'goat', 'rooster'];
    var stops = [
      { t: 0.16, side: 1 }, { t: 0.34, side: -1 }, { t: 0.52, side: 1 },
      { t: 0.70, side: -1 }, { t: 0.88, side: 1 }
    ];
    fallenGroup = new T.Group();
    for (var i = 0; i < stops.length; i++) {
      var st = stops[i];
      var t = clamp(st.t, 0.05, 0.97);
      var pt = trailCurve.getPointAt(t);
      var tan = trailCurve.getTangentAt(t);
      var ln = Math.hypot(tan.x, tan.z) || 1;
      var nx = -tan.z / ln, nz = tan.x / ln;
      var off = 2.0 + (i % 2) * 0.55;
      var px = pt.x + nx * st.side * off, pz = pt.z + nz * st.side * off;
      var obj = CH.create(FALLEN_IDS[i % FALLEN_IDS.length], { label: '' });
      obj.scale.setScalar(0.84);
      obj.rotation.order = 'YXZ';
      obj.rotation.y = Math.atan2(tan.x, tan.z) + (i % 2 ? 0.55 : -0.5);
      obj.rotation.z = st.side > 0 ? 1.5 : -1.5;
      obj.position.set(px, heightAt(px, pz) + 0.36, pz);
      CH.setPose(obj, 'down');
      obj.userData.fallenPhase = i * 0.9;
      fallenGroup.add(obj);
    }
    scene.add(fallenGroup);
  }

  function rebuild() {
    if (!ready) return;
    disposeScene();
    weatherParticles = {};
    smokePoints = null;
    teammates = [];
    fallenGroup = null;
    cableCars = [];
    cableRide = null;
    summitOrbit = null;
    travelKind = null;
    travelAnim = null;
    championDescent = null;
    travelUnits = {};
    carnivalBalloons = [];
    carnivalGroup = null;
    carnivalInfo = null;
    landmarkSigns = [];
    wildlifeGroup = null;
    wildlifeList = [];
    waterfallGroup = null;
    waterfallTex = null;
    waterfallMist = null;
    trailBridgeGroup = null;
    trailCaveGroup = null;
    trailFeatures = { bridge: false, cave: false };
    rainbowGroup = null;
    scene = new T.Scene();
    scene.fog = new T.FogExp2(0xd4d9d6, 0.0088);
    scene.background = new T.Color(0xd4d9d6);
    hemiLight = new T.HemisphereLight(0xdfeef7, 0x655541, 0.98); scene.add(hemiLight);
    sunLight = new T.DirectionalLight(0xfff0d6, 1.0);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048; sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 10; sunLight.shadow.camera.far = 380;
    sunLight.shadow.camera.left = -95; sunLight.shadow.camera.right = 95;
    sunLight.shadow.camera.top = 95; sunLight.shadow.camera.bottom = -95;
    sunLight.shadow.bias = -0.0006;
    scene.add(sunLight);
    fillLight = new T.DirectionalLight(0xffd6a6, 0.18);
    fillLight.position.set(-80, 40, 90);
    scene.add(fillLight);

    makeSky();
    buildAtmosphere();
    buildTerrain();
    buildTrail();
    buildForest();
    buildLandmarks();
    buildStations();
    buildCableways();
    buildRestrooms();
    buildWowProps();
    buildFallenZodiacs();
    buildWildlife();
    buildWaterfall();
    buildTrailFeatures();
    buildPodium();
    buildHiker();
    buildTravelVehicles();
    buildParticles();
    buildScenicProps();
    setScenicMode(scenicMode);
    teammateGroup = new T.Group();
    scene.add(teammateGroup);
    applyWeather(weatherId);
    applyTime(timeMinutes);
    applyDisaster(disasterId);
  }

  function bindControls() {
    canvas.addEventListener('pointerdown', function (e) {
      dragging = true; lastX = e.clientX; lastY = e.clientY;
      canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      orbitYaw -= (e.clientX - lastX) * 0.006;
      orbitPitch = clamp(orbitPitch + (e.clientY - lastY) * 0.004, -0.25, 0.85);
      lastX = e.clientX; lastY = e.clientY;
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (evt) {
      canvas.addEventListener(evt, function () { dragging = false; });
    });
    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      chaseDistance = clamp(chaseDistance + e.deltaY * 0.012, 5.5, 28);
    }, { passive: false });
    global.addEventListener('resize', resize);
  }

  function resize() {
    if (!renderer) return;
    var w = global.innerWidth, h = global.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  function init(canvasEl) {
    canvas = canvasEl;
    mountain = D.current ? D.current() : { id: 'xiangshan' };
    terrainCfg = mountain.terrain || {};
    try {
      renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
    } catch (err) { return false; }
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
    renderer.setSize(global.innerWidth, global.innerHeight);
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;

    camera = new T.PerspectiveCamera(62, global.innerWidth / global.innerHeight, 0.2, 760);
    clock = new T.Clock();
    ready = true;
    rebuild();
    bindControls();
    tick();
    return true;
  }

  function setMountain(m) {
    if (!m || !ready) return;
    if (mountain && mountain.id === m.id) return;
    mountain = m;
    terrainCfg = m.terrain || {};
    targetProgress = 0; currentProgress = 0;
    orbitYaw = 0; orbitPitch = 0.14;
    rebuild();
  }

  // 设置 / 清除 3% 概率出现的美食嘉年华（info = { progress, name } 或 null）
  function setCarnival(info) {
    var next = info && typeof info.progress === 'number' ? info : null;
    var same = (!next && !carnivalInfo) || (next && carnivalInfo && next.progress === carnivalInfo.progress && next.name === carnivalInfo.name);
    if (same) return;
    carnivalInfo = next;
    if (!ready || !scene) return;
    if (carnivalGroup) { scene.remove(carnivalGroup); carnivalGroup = null; }
    carnivalBalloons = [];
    if (carnivalInfo) buildCarnival();
  }

  function setZodiac(id, label) {
    playerZodiac = id || playerZodiac;
    playerLabel = label || '';
    if (ready) buildHiker();
  }

  function setScenicMode(mode) {
    scenicMode = mode || null;
    var immersive = scenicMode === 'rest' || scenicMode === 'station';
    if (scenicGroup) scenicGroup.visible = immersive;
    if (CH && hiker) CH.setPose(hiker, immersive ? 'sit' : 'stand');
    // 观景 / 歇脚时收起头顶名牌，让山景与营火更干净自然
    if (hiker && hiker.userData && hiker.userData.parts && hiker.userData.parts.tag) {
      hiker.userData.parts.tag.visible = !immersive;
    }
    for (var i = 0; i < teammates.length; i++) {
      var parts = teammates[i].obj && teammates[i].obj.userData && teammates[i].obj.userData.parts;
      if (parts && parts.tag) parts.tag.visible = !immersive;
    }
    if (birdGroup) birdGroup.visible = !disasterId && weatherId !== 'rain';
  }

  function setMood(mood) {
    playerMood = mood || 'normal';
    if (CH && hiker && !disasterId) CH.setMood(hiker, playerMood);
  }

  function setTeammates(list) {
    if (!teammateGroup || !CH || !ready) return;
    var list2 = list || [];
    var keep = {};
    for (var i = 0; i < list2.length; i++) {
      var p = list2[i];
      var key = String(p.id);
      keep[key] = true;
      var found = null;
      for (var j = 0; j < teammates.length; j++) if (teammates[j].key === key) { found = teammates[j]; break; }
      if (!found) {
        var obj = CH.create(p.zodiacId || 'rabbit', { label: p.name });
        obj.scale.setScalar(0.88);
        teammateGroup.add(obj);
        var initP = p.progress || 0;
        if (initP < 0.05) initP = 3 + (i * 3.1) % 30; // 起步时让同行伙伴沿山道错开，避免全部叠在起点
        found = { key: key, obj: obj, zodiacId: p.zodiacId, progress: initP, targetProgress: initP, side: (i % 2 ? -1 : 1), downed: false, downPose: false };
        teammates.push(found);
      }
      if ((p.progress || 0) > 0.05) found.targetProgress = p.progress || 0;
      // 倒地状态：离线生肖体力不支倒地，或在线队友已失败退赛躺在路旁
      found.downed = !!(p.downed || (p.ended && p.outcome && p.outcome !== 'summit'));
      if (found.zodiacId !== p.zodiacId) {
        teammateGroup.remove(found.obj);
        found.obj = CH.create(p.zodiacId || 'rabbit', { label: p.name });
        found.obj.scale.setScalar(0.88);
        teammateGroup.add(found.obj);
        found.zodiacId = p.zodiacId;
        found.downPose = false;
      }
    }
    for (var k = teammates.length - 1; k >= 0; k--) {
      if (!keep[teammates[k].key]) {
        teammateGroup.remove(teammates[k].obj);
        teammates.splice(k, 1);
      }
    }
    var showTags = scenicMode !== 'rest' && scenicMode !== 'station';
    for (var n = 0; n < teammates.length; n++) {
      var tp = teammates[n].obj && teammates[n].obj.userData && teammates[n].obj.userData.parts;
      if (tp && tp.tag) tp.tag.visible = showTags;
    }
  }

  // 稳步攀登动作序列：走 5 步 ↔ 蹦 3 步交替（由 main.js 每次稳步推进时触发）
  function playLocomotion(mode) {
    if (!CH || !hiker) return 0;
    var next = mode || (locoState === 'walk' ? 'hop' : 'walk');
    locoState = next;
    var steps = next === 'hop' ? 3 : 5;
    CH.playLocomotion(hiker, next, steps, clock ? clock.elapsedTime : 0);
    // 返回本次动作时长（毫秒）：走 5 步 5×0.27s，蹦 3 步 3×0.40s；儿童版动作整体放慢 30%
    return Math.round(steps * (next === 'hop' ? 0.40 : 0.27) * 1000 * 1.3);
  }

  global.XS_WORLD = {
    init: init,
    setMountain: setMountain,
    setProgress: function (p) { targetProgress = clamp(p / 100, 0, 1); },
    setWeather: function (id) { if (ready) applyWeather(id); },
    setDisaster: applyDisaster,
    setZodiac: setZodiac,
    setMood: setMood,
    setScenicMode: setScenicMode,
    setPodium: setPodium,
    setTeammates: setTeammates,
    setCarnival: setCarnival,
    hasCarnival: function () { return !!carnivalGroup; },
    counts: function () {
      return {
        cableCars: cableCars.length,
        restrooms: restroomGroup ? restroomGroup.children.length : 0,
        carnival: !!carnivalGroup,
        balloons: carnivalBalloons.length,
        wheel: !!(carnivalGroup && carnivalGroup.userData.wheel),
        wildlife: wildlifeList.length,
        animals: wildlifeList.map(function (w) { return w.kind; }),
        waterfall: !!waterfallGroup,
        bridge: !!trailBridgeGroup,
        cave: !!trailCaveGroup,
        birds: birdGroup ? birdGroup.children.length : 0,
        snowVisible: !!(weatherParticles.snow && weatherParticles.snow.visible),
        lightningActive: disasterId === 'lightning' || disasterId === 'downpour',
        lightningStrip: !!(lightningMesh && lightningMesh.visible),
        lightningStrikes: lightningStrikes,
        birdVisible: !!(birdGroup && birdGroup.visible),
        daylight: !isNightNow(),
        isNight: isNightNow(),
        sunVisible: !!(sunDisc && daySunVisible),
        sunIntensity: sunLight ? sunLight.intensity : 0,
        cloudVisible: !!(cloudGroup && cloudGroup.visible),
        clouds: cloudGroup ? cloudGroup.children.length : 0,
        rainbowVisible: !!(rainbowGroup && rainbowGroup.visible),
        rainbowBands: rainbowGroup ? rainbowGroup.children.length : 0
      };
    },
    isNightMode: isNightNow,
    setNightMode: setNightMode,
    hasWaterfall: function () { return mountainHasWaterfall(mountain); },
    features: function () { return { bridge: trailFeatures.bridge, cave: trailFeatures.cave }; },
    setPlayerZodiac: function (id) { playerZodiac = id || playerZodiac; },
    setShowcase: function (on) { showcase = !!on; },
    setTime: function (m) { timeMinutes = m; },
    setTravel: setTravel,
    playTravel: playTravel,
    getTravelKind: function () { return travelKind; },
    playCableRide: playCableRide,
    playSummitOrbit: playSummitOrbit,
    isCableRide: function () { return !!cableRide; },
    isSummitOrbit: function () { return !!summitOrbit; },
    playLocomotion: playLocomotion,
    getLocomotion: function () { return locoState; },
    toggleView: function () {
      viewMode = viewMode === 'chase' ? 'fpv' : 'chase';
      return viewMode;
    },
    getViewMode: function () { return viewMode; },
    playChampionDescent: playChampionDescent,
    setChampionCamera: setChampionCamera,
    setChampionDriveMode: setChampionDriveMode,
    setChampionInput: setChampionInput,
    isChampionDescent: isChampionDescent,
    getChampionStatus: getChampionStatus,
    cancelChampionDescent: cancelChampionDescent,
    renderExternal: function (s, c) { if (ready && renderer && s && c) renderer.render(s, c); },
    heightAt: heightAt
  };
})(window);
