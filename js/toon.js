/* 旷野之息 / 魔兽世界式卡通渲染核心：两档 cel 阴影带、冷色阴影、暖棕墨线、饱和度调色、风动植被与手绘云
 * 参考 MIT 开源实现：daniel-ilett/shaders-botw-cel-shading、nicksonthc/ghibli-threejs、
 * Jasbenben/cel-toon-3d、Kenton-GMI/sakura-crossing 与 levy-street/world-of-claudecraft 的着色思路，全部程序化自绘。 */
(function (global) {
  'use strict';

  var T = global.THREE;
  if (!T) return;

  var U = {
    time: { value: 0 },
    sunDir: { value: new T.Vector3(0.4, 0.6, -0.7) },
    sunWarm: { value: 1.0 }
  };

  var INK = 0x2f211c;
  var inkMatCache = {};

  function toonMaterial(color, opts) {
    var p = { color: color, roughness: opts && opts.roughness !== undefined ? opts.roughness : 0.92, metalness: 0 };
    if (opts && opts.map) p.map = opts.map;
    if (opts && opts.vertexColors) p.vertexColors = true;
    if (opts && opts.flatShading) p.flatShading = true;
    if (opts && opts.transparent) { p.transparent = true; p.opacity = opts.opacity || 1; }
    if (opts && opts.side) p.side = opts.side;
    if (opts && opts.emissive !== undefined) p.emissive = opts.emissive;
    return patch(new T.MeshStandardMaterial(p), opts);
  }

  // 对 Three.js r149 MeshStandardMaterial 注入 cel 光照、风摆、背光透射与轮廓光
  function patch(material, opts) {
    if (!material || !material.isMeshStandardMaterial) return material;
    opts = opts || {};
    var o = {
      cel: opts.cel !== false,
      edge: opts.edge === undefined ? 0.46 : opts.edge,
      soft: opts.soft === undefined ? 0.022 : opts.soft,
      shadowTint: opts.shadowTint === undefined ? 0x5a73c8 : opts.shadowTint,
      saturation: opts.saturation === undefined ? 1.14 : opts.saturation,
      shadowFloor: opts.shadowFloor === undefined ? 0.30 : opts.shadowFloor,
      wind: opts.wind || 0,
      sss: opts.sss || 0,
      sssColor: opts.sssColor || 0xd9f07c,
      rim: opts.rim || 0,
      rimColor: opts.rimColor || 0xbfff8a
    };
    if (!o.cel && !o.wind && !o.sss && !o.rim) return material;

    var u = {
      uToonTime: U.time,
      uToonWind: { value: o.wind },
      uToonEdge: { value: o.edge },
      uToonSoft: { value: o.soft },
      uToonShadow: { value: new T.Color(o.shadowTint) },
      uToonSat: { value: o.saturation },
      uToonShadowFloor: { value: o.shadowFloor },
      uToonSss: { value: o.sss },
      uToonSssColor: { value: new T.Color(o.sssColor) },
      uToonRim: { value: o.rim },
      uToonRimColor: { value: new T.Color(o.rimColor) }
    };

    material.userData.xsToon = o;
    material.customProgramCacheKey = function () { return 'xs-toon-' + JSON.stringify(o); };
    material.onBeforeCompile = function (shader) {
      var k;
      for (k in u) if (Object.prototype.hasOwnProperty.call(u, k)) shader.uniforms[k] = u[k];

      if (o.wind > 0) {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uToonTime;\nuniform float uToonWind;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n' +
            'if (uToonWind > 0.0001) {\n' +
            '  vec3 xsWp = vec3(0.0);\n' +
            '  #ifdef USE_INSTANCING\n' +
            '    xsWp = instanceMatrix[3].xyz;\n' +
            '  #else\n' +
            '    xsWp = (modelMatrix * vec4(transformed, 1.0)).xyz;\n' +
            '  #endif\n' +
            '  float xsSway = sin(uToonTime * 1.35 + xsWp.x * 0.14 + xsWp.z * 0.11) * 0.62\n' +
            '    + sin(uToonTime * 2.65 + xsWp.z * 0.29 + xsWp.x * 0.08) * 0.38;\n' +
            '  float xsH = max(0.0, transformed.y);\n' +
            '  transformed.x += xsSway * uToonWind * xsH;\n' +
            '  transformed.z += xsSway * uToonWind * 0.42 * xsH;\n' +
            '}');
      }

      if (o.cel || o.sss || o.rim) {
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>',
          '#include <common>\n' +
          'uniform float uToonEdge;\nuniform float uToonSoft;\nuniform vec3 uToonShadow;\nuniform float uToonSat;\nuniform float uToonShadowFloor;\n' +
          'uniform float uToonSss;\nuniform vec3 uToonSssColor;\nuniform float uToonRim;\nuniform vec3 uToonRimColor;\n' +
          (o.cel ? 'vec3 xsShadeBand(float ndl) {\n' +
            '  float lit = smoothstep(uToonEdge - uToonSoft, uToonEdge + uToonSoft, ndl);\n' +
            '  float gain = mix(uToonShadowFloor, clamp(1.0 / max(ndl, 0.24), 1.0, 1.48), lit);\n' +
            '  return mix(uToonShadow, vec3(1.0), lit) * gain;\n}\n' : ''));
      }

      if (o.cel) {
        var chunk = T.ShaderChunk.lights_fragment_begin;
        var s = chunk.indexOf('#if ( NUM_DIR_LIGHTS > 0 )');
        var e = chunk.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )', s);
        if (s >= 0 && e > s) {
          var part = chunk.slice(s, e);
          var target = 'RE_Direct( directLight, geometry, material, reflectedLight );';
          if (part.indexOf(target) >= 0) {
            part = part.replace(target,
              'directLight.color *= xsShadeBand(dot(geometry.normal, directLight.direction));\n\t\t' + target);
            shader.fragmentShader = shader.fragmentShader.replace(
              '#include <lights_fragment_begin>', chunk.slice(0, s) + part + chunk.slice(e));
          }
        }
      }

      if (o.sss || o.rim) {
        shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>',
          '#include <lights_fragment_end>\n' +
          'float xsNV = clamp(dot(geometry.normal, geometry.viewDir), 0.0, 1.0);\n' +
          (o.sss > 0 ? 'reflectedLight.indirectDiffuse += uToonSssColor * pow(1.0 - xsNV, 2.2) * uToonSss;\n' : '') +
          (o.rim > 0 ? 'reflectedLight.indirectDiffuse += uToonRimColor * pow(1.0 - xsNV, 3.0) * uToonRim;\n' : ''));
      }

      // 魔兽世界式高饱和调色：在色调映射前对出射光做亮度保留的饱和度提升
      if (o.saturation !== 1) {
        shader.fragmentShader = shader.fragmentShader.replace('#include <output_fragment>',
          '{\n float xsLuma = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));\n' +
          ' outgoingLight = max(mix(vec3(xsLuma), outgoingLight, uToonSat), vec3(0.0));\n}\n#include <output_fragment>');
      }
    };
    return material;
  }

  // 深暖棕背面外扩墨线：只给角色、建筑与道具，不给地形和树冠
  function inkMaterial(width, color) {
    var key = (color || INK) + '_' + width;
    if (!inkMatCache[key]) {
      inkMatCache[key] = new T.ShaderMaterial({
        uniforms: {
          uColor: { value: new T.Color(color || INK) },
          uWidth: { value: width }
        },
        vertexShader: 'uniform float uWidth; void main(){ vec3 d = length(position) > 0.0001 ? normalize(position) : normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position + d * uWidth, 1.0); }',
        fragmentShader: 'uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor, 1.0); }',
        side: T.BackSide,
        fog: false
      });
    }
    return inkMatCache[key];
  }

  function addInk(mesh, width, color) {
    if (!mesh || !mesh.geometry) return null;
    for (var i = 0; i < mesh.children.length; i++) {
      if (mesh.children[i].userData && mesh.children[i].userData.isInk) return mesh.children[i];
    }
    var o = new T.Mesh(mesh.geometry, inkMaterial(width || 0.035, color));
    o.userData.isInk = true;
    o.castShadow = false;
    o.receiveShadow = false;
    mesh.add(o);
    return o;
  }

  // 手绘积云材质：受光奶油白 / 中段浅青 / 背光淡紫 + 银边
  function cloudMaterial(warm) {
    return new T.ShaderMaterial({
      uniforms: {
        uSunDir: U.sunDir,
        uWarm: { value: warm || 0 },
        uLit: { value: new T.Color(0xfff8e8) },
        uMid: { value: new T.Color(0xc4dff0) },
        uShade: { value: new T.Color(0x9aa0cc) },
        uOpacity: { value: 0.94 }
      },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uSunDir,uLit,uMid,uShade; uniform float uWarm,uOpacity; varying vec3 vP;' +
        'void main(){ vec3 d = normalize(uSunDir); float sun = dot(normalize(vP), d);' +
        'float up = clamp(vP.y * 0.5 + 0.5, 0.0, 1.0);' +
        'float t = clamp((sun * 0.5 + 0.5) * 0.68 + up * 0.32, 0.0, 1.0);' +
        'vec3 col = mix(uShade, uMid, smoothstep(0.14, 0.58, t));' +
        'col = mix(col, uLit, smoothstep(0.56, 0.90, t));' +
        'col += uLit * pow(clamp(sun, 0.0, 1.0), 6.0) * (0.20 + uWarm * 0.18);' +
        'if (uWarm > 0.01) col = mix(col, col * vec3(1.10, 0.90, 0.78), uWarm * 0.55);' +
        'gl_FragColor = vec4(col, uOpacity); }',
      transparent: true, depthWrite: false, fog: false
    });
  }

  global.XS_TOON = {
    U: U,
    INK: INK,
    patch: patch,
    m: toonMaterial,
    addInk: addInk,
    inkMaterial: inkMaterial,
    cloudMaterial: cloudMaterial,
    setTime: function (t) { U.time.value = t; },
    setSun: function (dir, warm) {
      if (dir) U.sunDir.value.copy(dir).normalize();
      U.sunWarm.value = warm || 0;
    }
  };
})(window);
