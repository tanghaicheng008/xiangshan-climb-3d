/* 3D 名山世界 — 按山峰主题重建地形、古道/长城、秋林与草甸、著名景点标牌、补给站、灾害特效与相机 */
(function (global) {
  'use strict';

  var T = global.THREE;
  var CH = global.XS_CHARACTERS;
  var D = global.XS_DATA;
  var TOON = global.XS_TOON;
  var SIZE = 280, HALF = SIZE / 2;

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
    return TOON ? TOON.patch(m, opts || { cel: true, edge: 0.54, soft: 0.05 }) : m;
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
  var scenicMode = null, scenicGroup = null, scenicLight = null, scenicFlames = [], scenicSteam = null;
  var texGround = null, texStone = null, texWood = null, texMist = null;
  var targetProgress = 0, currentProgress = 0;
  var viewMode = 'chase';
  var orbitYaw = 0, orbitPitch = 0.14, chaseDistance = 12.0;
  var dragging = false, lastX = 0, lastY = 0;
  var weatherId = 'cloudy', timeMinutes = 0, disasterId = null, weatherBg = 0xd4d9d6;
  var lightningMesh = null, lightningTimer = 0, flashLight = null, shake = 0;
  var teammateGroup = null, teammates = [], showcase = false, showcaseYaw = 0;
  var podiumGroup = null, podiumOn = false, podiumRank = 1, podiumBase = null, podiumSnap = false;
  var landmarkSigns = [];
  var playerZodiac = 'tiger', playerLabel = '', playerMood = 'normal';
  var ready = false;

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
      { dist: 188, h: 46, tone: 0x769684, seed: 11 },
      { dist: 248, h: 72, tone: 0x9ab4a9, seed: 29 },
      { dist: 322, h: 98, tone: 0xbecfc6, seed: 47 }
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
        var top = base.clone().lerp(new T.Color(terrainCfg.skyHorizon || 0xe9dcc6), 0.28);
        cols.push(top.r, top.g, top.b, base.r * 0.88, base.g * 0.88, base.b * 0.88);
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
    for (var b = 0; b < 7; b++) {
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
    var c = terrainCfg;
    var geo = new T.SphereGeometry(460, 32, 20);
    skyMat = new T.ShaderMaterial({
      uniforms: {
        topColor: { value: new T.Color(c ? c.skyTop : 0x4b91d6) },
        midColor: { value: new T.Color(c ? c.skyMid : 0x93cbe9) },
        horizonColor: { value: new T.Color(c ? c.skyHorizon : 0xf7e6c6) },
        lowColor: { value: new T.Color(0xdcefe4) },
        sunColor: { value: new T.Color(0xffe7b8) },
        sunDir: { value: new T.Vector3(0.4, 0.6, -0.7) },
        glow: { value: 0.9 }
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
        'col+=sunColor*(pow(cosA,90.0)*0.75+pow(cosA,11.0)*0.28+pow(cosA,2.2)*0.08)*glow;' +
        'col+=(xsHash(gl_FragCoord.xy)-0.5)*0.008;' +
        'gl_FragColor=vec4(col,1.0); }',
      side: T.BackSide, depthWrite: false, fog: false
    });
    var dome = new T.Mesh(geo, skyMat);
    scene.add(dome);

    sunDisc = new T.Mesh(
      new T.SphereGeometry(9.5, 20, 14),
      new T.MeshBasicMaterial({ color: 0xfff3d4, fog: false, transparent: true, opacity: 0.78, depthWrite: false })
    );
    scene.add(sunDisc);

    // 手绘蓬松积云：底部平坦云腹 + 偏侧隆起云冠，三色渐变与银边
    cloudGroup = new T.Group();
    var rng = rngFactory(7311);
    toonCloudMat = TOON ? TOON.cloudMaterial(0) : new T.MeshLambertMaterial({ color: 0xfff8e8, transparent: true, opacity: 0.86, depthWrite: false });
    var puffGeo = new T.SphereGeometry(1, 12, 9);
    for (var i = 0; i < 13; i++) {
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
      var far = i >= 8;
      g.position.set(Math.cos(ang) * dist, (far ? 132 : 96) + rng() * 36, Math.sin(ang) * dist);
      g.scale.setScalar(far ? 1.55 : 1.0);
      g.userData.drift = (rng() * 0.6 + 0.35) * (i % 2 ? 1 : -1);
      cloudGroup.add(g);
    }
    scene.add(cloudGroup);
  }

  function buildTerrain() {
    var c = terrainCfg;
    var geo = new T.PlaneGeometry(SIZE, SIZE, 192, 192);
    geo.rotateX(-Math.PI / 2);
    var pos = geo.attributes.position;
    var cols = [];
    var cLow = new T.Color(c.low), cMid = new T.Color(c.mid), cHigh = new T.Color(c.high);
    var cRock = new T.Color(c.rock), cSnow = new T.Color(0xf4f7f8), col = new T.Color();
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i), z = pos.getZ(i);
      var y = heightAt(x, z);
      pos.setY(i, y);
      var rel = clamp(y / Math.max(40, c.relief), 0, 1);
      var slope = Math.abs(heightAt(x + 1.2, z) - y) + Math.abs(heightAt(x, z + 1.2) - y);
      col.copy(cLow).lerp(cMid, smoothstep(0.10, 0.56, rel)).lerp(cHigh, smoothstep(0.52, 0.96, rel));
      col.lerp(cRock, smoothstep(0.85, 2.4, slope) * 0.78);
      if (c.snow > 0 && rel > 1 - c.snow) {
        col.lerp(cSnow, smoothstep(1 - c.snow, 0.98, rel) * 0.86);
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
      vertexColors: true, map: texGround, cel: true, edge: 0.50, soft: 0.055, shadowTint: 0x7c8fcb, roughness: 0.98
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
        color: 0x5d9fbe, map: wtex, roughness: 0.18, metalness: 0.18, transparent: true, opacity: 0.86
      }, { cel: false }));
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

    var trunks = [], pines = [], maples = [], bushes = [], rocks = [], colors = [];
    var leafPalette = c.theme === 'alpine'
      ? [0x9ca86a, 0xc4a95e, 0xd4b46c, 0x7f9460]
      : c.theme === 'imperial'
        ? [0xe3b64c, 0xd67c38, 0xc65330, 0xe9c96a]
        : [0xd45730, 0xe07d38, 0xe6a73f, 0xb83b28, 0xc9963d, 0x9c4b2a];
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
    var gPalette = c.theme === 'alpine'
      ? [0x8ea666, 0xa8b974, 0xc3b66e, 0x6f8e5c]
      : c.theme === 'imperial'
        ? [0x8ba55e, 0xc0a85c, 0xd19b55, 0x78945a]
        : [0x7aa15a, 0x9db464, 0xc9b366, 0xd69a58, 0x6b8e54];
    for (var g = 0; g < grassCount * 3 && grassSpots.length < grassCount; g++) {
      var along = trailCurve.getPointAt(rng());
      var side = (rng() < 0.5 ? -1 : 1) * (3.2 + Math.pow(rng(), 0.65) * 24);
      var gx = along.x + side, gz = along.z + (rng() - 0.5) * 14;
      if (gx < -132 || gx > 132 || gz < -132 || gz > 132) continue;
      var gy = heightAt(gx, gz);
      if (c.snow > 0 && gy / Math.max(40, c.relief) > 1 - c.snow * 0.55) continue;
      grassSpots.push({ x: gx, y: gy + 0.04, z: gz, s: 0.65 + rng() * 1.05, rot: rng() * Math.PI * 2 });
      grassCols.push(new T.Color(gPalette[Math.floor(rng() * gPalette.length)]));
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

    var windOpts = { cel: true, wind: 0.015, sss: 0.34, rim: 0.16, sssColor: 0xd6f086, rimColor: 0xbfff8a, soft: 0.055 };
    inst(new T.CylinderGeometry(0.18, 0.34, 2.8, 6),
      tMat(0x634a36, { cel: true, wind: 0.004, roughness: 1 }), trunks, 1.30, 1, 1, 1);
    // 分层伞形松冠：三层渐亮，风吹摆动
    inst(new T.ConeGeometry(1.78, 2.65, 7),
      tMat(0x2f5b3e, windOpts), pines, 3.25, 1, 1, 1, false);
    inst(new T.ConeGeometry(1.36, 2.45, 7),
      tMat(0x3c7049, windOpts), pines, 4.75, 1, 1, 1, false);
    inst(new T.ConeGeometry(0.92, 2.15, 7),
      tMat(0x4e8656, windOpts), pines, 6.15, 1, 1, 1, false);
    // 蓬松多团枫冠：三团错位 + 顶部暖黄 + 底部冷绿
    var maplePalette = colors;
    inst(new T.IcosahedronGeometry(1.42, 2),
      tMat(0xffffff, { cel: true, wind: 0.022, sss: 0.42, rim: 0.20, roughness: 0.95, soft: 0.055 }),
      maples, 3.05, 1.18, 0.92, 1.18, true, maplePalette);
    inst(new T.IcosahedronGeometry(1.06, 2),
      tMat(0xffffff, { cel: true, wind: 0.026, sss: 0.48, rim: 0.24, roughness: 0.95, soft: 0.055 }),
      maples, 4.15, 1.12, 0.86, 1.12, true, maplePalette);
    inst(new T.IcosahedronGeometry(0.78, 1),
      tMat(0xffe08a, { cel: true, wind: 0.030, sss: 0.50, rim: 0.26, roughness: 0.95, soft: 0.055 }),
      maples, 4.85, 1.0, 0.72, 1.0, false);
    inst(new T.IcosahedronGeometry(0.88, 1),
      tMat(c.grass > 0.4 ? 0x8fa567 : 0x5e8050, { cel: true, wind: 0.036, sss: 0.38, rim: 0.14, roughness: 1 }),
      bushes, 0.55, 1.05, 0.62, 1.05);
    inst(rockGeo, tMat(0xffffff, { vertexColors: true, cel: true, edge: 0.50, roughness: 1 }),
      rocks, 0.62, 1.0, 0.74, 1.0);

    // 草叶簇：3 片交叉 V 折叶，底暗尖亮，不套 cel 硬带（避免草甸变死板单色）
    var bladeGeo = buildGrassGeometry();
    var grassMat = tMat(0xffffff, { cel: false, wind: 0.20, sss: 0.28, rim: 0.10, side: T.DoubleSide, roughness: 1 });
    grassMesh = inst(bladeGeo, grassMat, grassSpots, 0, 1, 1, 1, true, grassCols);
    if (grassMesh) { grassMesh.castShadow = false; grassMesh.receiveShadow = true; }
  }

  function buildGrassGeometry() {
    var pos = [], cols = [], idx = [], v = 0;
    var dark = new T.Color(0x5b5b5b), mid = new T.Color(0x909090), tip = new T.Color(0xbababa);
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
        var wall = box(type === 'gate' ? 9.5 : 11, 4.6, 4, type === 'temple' ? 0xba4632 : 0xa83b2a);
        wall.position.y = 2.3; g.add(wall);
        var r1 = roof(0xd8a44a, type === 'gate' ? 7.8 : 9.2, 2.6, 4);
        r1.position.y = 5.7; r1.rotation.y = Math.PI / 4; g.add(r1);
        if (type === 'temple') {
          var r2 = roof(0xc89038, 5.8, 2.2, 4);
          r2.position.y = 8.6; r2.rotation.y = Math.PI / 4; g.add(r2);
        }
        var door = box(2.3, 3.1, 0.4, 0x3d2b24);
        door.position.set(0, 1.55, 2.2); g.add(door);
      } else if (type === 'villa') {
        var body = box(10, 4, 7, 0xd9d2c3); body.position.y = 2; g.add(body);
        var vr = roof(0x4e5a57, 8.5, 2.2, 4);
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
        var pr = roof(0x4c6155, 5.0, 2.3, 8); pr.position.y = 5.3; g.add(pr);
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
      var r = roof(0x6d4835, 4.7, 2.1, 4); r.position.y = 4.5; r.rotation.y = Math.PI / 4; g.add(r);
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

  function buildHiker() {
    if (hiker) scene.remove(hiker);
    hiker = CH ? CH.create(playerZodiac, { label: playerLabel }) : new T.Group();
    if (CH) CH.setMood(hiker, playerMood);
    scene.add(hiker);
  }

  function buildParticles() {
    var c = terrainCfg;
    var n = 240, pos = new Float32Array(n * 3), cols = new Float32Array(n * 3);
    var palette = c.theme === 'alpine'
      ? [new T.Color(0xe4c67a), new T.Color(0xd2d6be), new T.Color(0xb7a05e)]
      : c.theme === 'greatwall'
        ? [new T.Color(0xd45730), new T.Color(0xe3b256), new T.Color(0xb59c72)]
        : [new T.Color(0xd95a32), new T.Color(0xe8a43c), new T.Color(0xb83b28)];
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
    weatherParticles.snow = points(1200, 0xf7fbff, 0.48, 0.95);
    weatherParticles.rocks = points(120, 0x8a7866, 0.82, 0.92);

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

  function applyWeather(id) {
    weatherId = id || 'cloudy';
    var cfg = {
      sunny:  { fog: 0.0058, bg: 0xcfe0e8, sun: 1.45, hemi: 0.92, rain: false, leaf: 0.88, glow: 1.15 },
      cloudy: { fog: 0.0088, bg: 0xd4d9d6, sun: 0.98, hemi: 0.98, rain: false, leaf: 0.78, glow: 0.60 },
      windy:  { fog: 0.0105, bg: 0xcbd3d2, sun: 1.00, hemi: 0.88, rain: false, leaf: 0.95, glow: 0.55 },
      fog:    { fog: 0.031,  bg: 0xd7dcd8, sun: 0.58, hemi: 1.08, rain: false, leaf: 0.48, glow: 0.25 },
      rain:   { fog: 0.020,  bg: 0xaebbc0, sun: 0.48, hemi: 0.92, rain: true,  leaf: 0.42, glow: 0.20 }
    }[weatherId] || { fog: 0.0088, bg: 0xd4d9d6, sun: 0.98, hemi: 0.98, rain: false, leaf: 0.78, glow: 0.6 };

    if (disasterId === 'lightning') cfg = { fog: 0.019, bg: 0x667585, sun: 0.28, hemi: 0.62, rain: true, leaf: 0.28, glow: 0.12 };
    else if (disasterId === 'blizzard') cfg = { fog: 0.046, bg: 0xdfe8ef, sun: 0.55, hemi: 1.28, rain: false, leaf: 0.10, glow: 0.25 };
    else if (disasterId === 'earthquake') cfg = { fog: 0.017, bg: 0xc8b9a5, sun: 0.72, hemi: 0.82, rain: false, leaf: 0.52, glow: 0.35 };
    else if (disasterId === 'downpour') cfg = { fog: 0.030, bg: 0x748692, sun: 0.22, hemi: 0.72, rain: true, leaf: 0.26, glow: 0.10 };

    scene.fog.density = cfg.fog;
    weatherBg = cfg.bg;
    scene.fog.color.setHex(cfg.bg);
    scene.background.setHex(cfg.bg);
    sunLight.intensity = cfg.sun;
    hemiLight.intensity = cfg.hemi * 0.78;
    fillLight.intensity = cfg.sun * 0.18;
    skyMat.uniforms.glow.value = cfg.glow;
    skyMat.uniforms.lowColor.value.copy(scene.fog.color);
    weatherParticles.rain.visible = cfg.rain;
    weatherParticles.leaves.material.opacity = cfg.leaf;
    weatherParticles.snow.visible = disasterId === 'blizzard';
    weatherParticles.rocks.visible = disasterId === 'earthquake';
    if (cloudGroup) cloudGroup.visible = disasterId !== 'blizzard';
    if (birdGroup) birdGroup.visible = !disasterId && weatherId !== 'rain';
    if (disasterId !== 'lightning') { lightningMesh.visible = false; lightningMesh.branch.visible = false; }
  }

  function applyDisaster(id) {
    disasterId = id || null;
    if (disasterId === 'earthquake') shake = 2.8;
    if (disasterId === 'lightning') lightningTimer = 0.4;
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
    var warm = t > 0.72 ? 0xffb97a : 0xfff0d6;
    sunLight.color.setHex(warm);
    sunDisc.position.set(hp.x + Math.cos(ang) * 280, 30 + Math.sin(ang) * 190, hp.z - 210);
    sunDisc.lookAt(camera.position);
    skyMat.uniforms.sunDir.value.copy(sunDisc.position).normalize();
    skyMat.uniforms.sunColor.value.setHex(warm);
    // 天光与雾色随时间变化：清晨清冷 → 正午通透 → 午后暖金 → 傍晚橙灰
    var topC = new T.Color(terrainCfg.skyTop || 0x5d8fb5);
    var horC = new T.Color(terrainCfg.skyHorizon || 0xe9dcc6);
    if (t < 0.22) {
      topC.lerp(new T.Color(0x6f9dc0), 0.45);
      horC.lerp(new T.Color(0xf3dfc6), 0.45);
    } else if (t > 0.66) {
      var g = smoothstep(0.66, 1.0, t);
      topC.lerp(new T.Color(0x405c86), g * 0.75);
      horC.lerp(new T.Color(0xeeb27c), g * 0.78);
    }
    var midC = new T.Color(terrainCfg.skyMid || 0x93cbe9);
    if (t > 0.66) midC.lerp(new T.Color(0xe8a97e), smoothstep(0.66, 1.0, t) * 0.55);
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
    if (TOON) TOON.setSun(sunDir, warmAmt);
    if (toonCloudMat && toonCloudMat.uniforms && toonCloudMat.uniforms.uWarm) {
      toonCloudMat.uniforms.uWarm.value = warmAmt;
    }
  }

  function updateParticles(dt, elapsed) {
    var anchor = hiker ? hiker.position : new T.Vector3();
    var wind = weatherId === 'windy' ? 9 : weatherId === 'rain' ? 5 : 2.2;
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

    if (disasterId === 'lightning') {
      lightningTimer -= dt;
      if (lightningTimer <= 0) {
        lightningTimer = 1.4 + Math.random() * 2.6;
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
        flashLight.position.set(bx, by - 18, bz);
        flashLight.intensity = 5.2;
        shake = Math.max(shake, 0.55);
        if (global.XS_AUDIO) global.XS_AUDIO.play('thunder');
      } else if (lightningTimer < 1.15) {
        lightningMesh.visible = false; lightningMesh.branch.visible = false;
        flashLight.intensity = 0;
      }
    } else if (flashLight) {
      flashLight.intensity = 0;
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
        g.position.x += d * dt * 0.55;
        if (g.position.x > 300) g.position.x = -300;
        if (g.position.x < -300) g.position.x = 300;
      });
    }
  }

  function updateScenery(dt, elapsed) {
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
      m.obj.position.set(px, heightAt(px, pz) + 0.30 + Math.sin(elapsed * 2.2 + i) * 0.05, pz);
      m.obj.rotation.y = Math.atan2(tan.x, tan.z);
      if (CH) CH.animate(m.obj, elapsed + i * 0.7, Math.abs(m.targetProgress - m.progress) > 0.05);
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
        hiker.visible = viewMode !== 'fpv' || showcase || sitting;
        if (CH) CH.animate(hiker, elapsed, Math.abs(targetProgress - currentProgress) > 0.0005);
      }
    }
    if (scenicGroup && sitting) {
      var right = new T.Vector3(-forward.z, 0, forward.x);
      scenicGroup.position.set(pos.x + right.x * 1.3, pos.y + 0.12, pos.z + right.z * 1.3);
      scenicGroup.rotation.y = Math.atan2(forward.x, forward.z);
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
    var dt = Math.min(clock.getDelta(), 0.05);
    var elapsed = clock.elapsedTime;
    if (TOON) TOON.setTime(elapsed);
    currentProgress += (targetProgress - currentProgress) * Math.min(1, dt * 2.8);
    if (Math.abs(targetProgress - currentProgress) < 0.0002) currentProgress = targetProgress;
    updateParticles(dt, elapsed);
    updateScenery(dt, elapsed);
    updateTeammates(elapsed, dt);
    updateCamera(dt, elapsed);
    applyTime(timeMinutes);
    renderer.render(scene, camera);
  }

  function disposeScene() {
    if (!scene) return;
    scene.traverse(function (o) {
      if (o.geometry && o.geometry.dispose) o.geometry.dispose();
    });
  }

  function rebuild() {
    if (!ready) return;
    disposeScene();
    weatherParticles = {};
    smokePoints = null;
    teammates = [];
    landmarkSigns = [];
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
    buildPodium();
    buildHiker();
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
    renderer.toneMappingExposure = 0.98;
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
        found = { key: key, obj: obj, zodiacId: p.zodiacId, progress: p.progress || 0, targetProgress: p.progress || 0, side: (i % 2 ? -1 : 1) };
        teammates.push(found);
      }
      found.targetProgress = p.progress || 0;
      if (found.zodiacId !== p.zodiacId) {
        teammateGroup.remove(found.obj);
        found.obj = CH.create(p.zodiacId || 'rabbit', { label: p.name });
        found.obj.scale.setScalar(0.88);
        teammateGroup.add(found.obj);
        found.zodiacId = p.zodiacId;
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
    setShowcase: function (on) { showcase = !!on; },
    setTime: function (m) { timeMinutes = m; },
    toggleView: function () {
      viewMode = viewMode === 'chase' ? 'fpv' : 'chase';
      return viewMode;
    },
    getViewMode: function () { return viewMode; },
    heightAt: heightAt
  };
})(window);
