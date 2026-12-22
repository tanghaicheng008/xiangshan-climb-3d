/* 自适应山野配乐与环境音 — 纯 WebAudio 程序化合成，离线可用
 * 五声音阶（宫商角徵羽）主题随 home / climb / rest / station / disaster / summit 场景切换，
 * 并叠加风、雨、溪流、鸟鸣与炉火环境声。
 */
(function (global) {
  'use strict';

  var ac = null, master = null, musicGain = null, ambGain = null, sfxGain = null;
  var reverb = null, wetGain = null, noiseBuf = null;
  var windGain = null, windFilter = null, rainGain = null, streamGain = null;
  var enabled = true, ambEnabled = true, volume = 0.55;
  var scene = 'home', weather = 'sunny', disaster = null;
  var timer = null, step = 0, nextTime = 0, nextBird = 0, nextFire = 0;
  var unavailable = false;

  var PENTA_MAJOR = [293.66, 329.63, 369.99, 440.00, 493.88, 587.33, 659.25, 739.99, 880.00, 987.77];
  var PENTA_MINOR = [293.66, 349.23, 392.00, 440.00, 523.25, 587.33, 698.46, 783.99, 880.00];
  var CHORD_MAJOR = [[146.83, 220.00, 293.66], [164.81, 246.94, 329.63], [196.00, 293.66, 392.00], [146.83, 220.00, 293.66]];
  var CHORD_MINOR = [[146.83, 174.61, 220.00], [130.81, 196.00, 233.08]];

  function makeNoise(ctx) {
    var len = Math.floor(ctx.sampleRate * 2);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function makeImpulse(ctx) {
    var len = Math.floor(ctx.sampleRate * 1.7);
    var buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (var ch = 0; ch < 2; ch++) {
      var d = buf.getChannelData(ch), last = 0;
      for (var i = 0; i < len; i++) {
        var n = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
        last = last * 0.55 + n * 0.45;
        d[i] = last * 0.7;
      }
    }
    return buf;
  }

  function loopNoise(gainVal, filterType, freq, q, dest) {
    var src = ac.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    var f = ac.createBiquadFilter();
    f.type = filterType; f.frequency.value = freq; f.Q.value = q || 0.8;
    var g = ac.createGain(); g.gain.value = gainVal;
    src.connect(f); f.connect(g); g.connect(dest || ambGain);
    src.start();
    return { gain: g, filter: f };
  }

  function unlock() {
    if (unavailable) return false;
    if (ac) {
      if (ac.state === 'suspended') ac.resume().catch(function () {});
      startScheduler();
      return true;
    }
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) { unavailable = true; return false; }
    try {
      ac = new AC();
      master = ac.createGain(); master.gain.value = 0.92; master.connect(ac.destination);
      musicGain = ac.createGain(); musicGain.gain.value = enabled ? volume : 0; musicGain.connect(master);
      ambGain = ac.createGain(); ambGain.gain.value = ambEnabled ? 0.85 : 0; ambGain.connect(master);
      sfxGain = ac.createGain(); sfxGain.gain.value = enabled ? 0.85 : 0; sfxGain.connect(master);

      reverb = ac.createConvolver(); reverb.buffer = makeImpulse(ac);
      wetGain = ac.createGain(); wetGain.gain.value = 0.32;
      reverb.connect(wetGain); wetGain.connect(musicGain);

      noiseBuf = makeNoise(ac);
      var wind = loopNoise(0.03, 'bandpass', 380, 0.7);
      windGain = wind.gain; windFilter = wind.filter;
      var lfo = ac.createOscillator(), lfoGain = ac.createGain();
      lfo.frequency.value = 0.09; lfoGain.gain.value = 0.012;
      lfo.connect(lfoGain); lfoGain.connect(windGain.gain); lfo.start();

      var rain = loopNoise(0, 'highpass', 1450, 0.6);
      rainGain = rain.gain;
      var stream = loopNoise(0, 'bandpass', 920, 1.3);
      streamGain = stream.gain;
      var slfo = ac.createOscillator(), slfoG = ac.createGain();
      slfo.frequency.value = 0.27; slfoG.gain.value = 120;
      slfo.connect(slfoG); slfoG.connect(stream.filter); slfo.start();

      applyScene();
      startScheduler();
      return true;
    } catch (e) { unavailable = true; return false; }
  }

  function setTarget(param, val, tc) {
    if (!ac || !param) return;
    try { param.setTargetAtTime(val, ac.currentTime, tc || 0.35); } catch (e) {}
  }

  function beatDur() {
    if (scene === 'disaster') return 0.34;
    if (scene === 'climb') return 0.44;
    if (scene === 'summit') return 0.40;
    return 0.56;
  }

  // 古筝／木琴式拨弦：三角波基音 + 泛音 + 低通衰减
  function pluck(freq, t, dur, vol) {
    if (!ac || !musicGain) return;
    var o = ac.createOscillator(), o2 = ac.createOscillator();
    var f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(freq, t);
    o2.type = 'sine'; o2.frequency.setValueAtTime(freq * 2.004, t);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(Math.min(4800, freq * 6), t);
    f.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.6), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); o2.connect(f); f.connect(g);
    g.connect(musicGain); g.connect(reverb);
    o.start(t); o2.start(t); o.stop(t + dur + 0.06); o2.stop(t + dur + 0.06);
  }

  // 竹笛式旋律：柔和起音 + 轻微颤音
  function flute(freq, t, dur, vol) {
    if (!ac || !musicGain) return;
    var o = ac.createOscillator(), o2 = ac.createOscillator();
    var lfo = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(freq, t);
    o2.type = 'triangle'; o2.frequency.setValueAtTime(freq, t);
    lfo.frequency.value = 5.1; lg.gain.value = freq * 0.005;
    lfo.connect(lg); lg.connect(o.frequency);
    var g2 = ac.createGain(); g2.gain.value = 0.16; o2.connect(g2); g2.connect(g);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.24, dur * 0.28));
    g.gain.setValueAtTime(vol * 0.82, t + dur * 0.72);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(musicGain); g.connect(reverb);
    o.start(t); o2.start(t); lfo.start(t);
    o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  }

  // 温暖铺底：轻微失谐的双正弦和弦
  function pad(freqs, t, dur, vol) {
    if (!ac || !musicGain) return;
    var f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'lowpass'; f.frequency.value = 950;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.25);
    g.gain.setValueAtTime(vol * 0.85, t + dur * 0.72);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    f.connect(g); g.connect(musicGain); g.connect(reverb);
    freqs.forEach(function (hz) {
      [-0.002, 0.002].forEach(function (det) {
        var o = ac.createOscillator();
        o.type = 'sine'; o.frequency.setValueAtTime(hz * (1 + det), t);
        o.connect(f); o.start(t); o.stop(t + dur + 0.08);
      });
    });
  }

  function drum(t, vol) {
    if (!ac || !musicGain) return;
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(118, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.19);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(g); g.connect(musicGain);
    o.start(t); o.stop(t + 0.26);
  }

  function chime(freq, t, vol) {
    if (!ac || !musicGain) return;
    [1, 2.76].forEach(function (mul, idx) {
      var o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(freq * mul, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * (idx ? 0.35 : 1), t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.9 - idx * 0.9);
      o.connect(g); g.connect(musicGain); g.connect(reverb);
      o.start(t); o.stop(t + 2.0);
    });
  }

  function bird(t) {
    if (!ac || !ambGain || !ambEnabled || !enabled) return;
    for (var k = 0; k < 2; k++) {
      var t0 = t + k * 0.19;
      var o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine';
      var base = 2100 + Math.random() * 700;
      o.frequency.setValueAtTime(base, t0);
      o.frequency.exponentialRampToValueAtTime(base * 1.45, t0 + 0.055);
      o.frequency.exponentialRampToValueAtTime(base * 0.92, t0 + 0.14);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.032, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
      o.connect(g); g.connect(ambGain);
      o.start(t0); o.stop(t0 + 0.17);
    }
  }

  function crackle(t) {
    if (!ac || !ambGain || !ambEnabled || !enabled || !noiseBuf) return;
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf;
    f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 1400; f.Q.value = 1.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.05 + Math.random() * 0.04, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    s.connect(f); f.connect(g); g.connect(ambGain);
    s.start(t, Math.random() * 1.5, 0.07); s.stop(t + 0.08);
  }

  var MELODY_CALM = [0, -1, 2, -1, 4, -1, 3, -1, 5, -1, 4, -1, 2, -1, 1, -1];
  var MELODY_CLIMB = [0, -1, 2, 3, -1, 4, 3, -1, 5, 4, -1, 3, 2, -1, 1, -1];
  var MELODY_SUMMIT = [0, 2, 4, 5, 7, 6, 8, 7, 9, 8, 7, 5, 4, 6, 8, 9];

  function playStep(i, t) {
    var bar = Math.floor(i / 16), beat = i % 16;
    var bd = beatDur();
    var isDis = scene === 'disaster';
    var scale = isDis ? PENTA_MINOR : PENTA_MAJOR;
    var chords = isDis ? CHORD_MINOR : CHORD_MAJOR;

    if (beat === 0) pad(chords[bar % chords.length], t, bd * 15.8, isDis ? 0.048 : 0.042);

    if (isDis) {
      if (beat % 2 === 0) pluck(scale[(bar + beat / 2) % 4] * 0.5, t, bd * 2.4, 0.075);
      if (beat === 0 || beat === 3 || beat === 8 || beat === 11) drum(t, 0.16);
      if (beat === 12 && bar % 2 === 1) chime(scale[0] * 0.5, t, 0.05);
      return;
    }

    var pattern = scene === 'summit' ? MELODY_SUMMIT : scene === 'climb' ? MELODY_CLIMB : MELODY_CALM;
    var idx = pattern[beat];
    if (idx >= 0) {
      var note = scale[(idx + (bar % 2 ? 1 : 0)) % scale.length];
      var vol = scene === 'summit' ? 0.11 : scene === 'climb' ? 0.085 : 0.075;
      pluck(note, t, bd * (scene === 'rest' || scene === 'station' ? 3.4 : 2.6), vol);
    }
    if (scene === 'climb' && (beat === 0 || beat === 8)) drum(t, 0.055);
    if (scene === 'summit' && beat === 0) chime(scale[8], t, 0.08);
    if ((scene === 'home' || scene === 'rest' || scene === 'station') && beat === 4 && bar % 2 === 0) {
      flute(scale[Math.min(scale.length - 1, 4 + (bar % 3))], t + bd * 0.2, bd * 4.2, 0.055);
    }
    if (scene === 'climb' && beat === 12 && bar % 2 === 1) {
      flute(scale[5 + (bar % 3)], t, bd * 2.8, 0.045);
    }
    if (scene === 'summit' && beat === 6) flute(scale[7], t, bd * 3.2, 0.06);
  }

  function schedule() {
    if (!ac || ac.state !== 'running' || !enabled) return;
    var horizon = ac.currentTime + 0.9;
    while (nextTime < horizon) {
      playStep(step, nextTime);
      step++;
      nextTime += beatDur();
    }
    var calm = (scene === 'home' || scene === 'rest' || scene === 'station' || scene === 'climb') &&
      !disaster && (weather === 'sunny' || weather === 'cloudy' || weather === 'fog');
    if (ambEnabled && calm && nextTime >= nextBird) {
      bird(ac.currentTime + 0.05);
      nextBird = ac.currentTime + 5 + Math.random() * 8;
    }
    if (ambEnabled && (scene === 'rest' || scene === 'station') && nextTime >= nextFire) {
      crackle(ac.currentTime + 0.05);
      nextFire = ac.currentTime + 0.28 + Math.random() * 0.85;
    }
  }

  function startScheduler() {
    if (timer || !ac) return;
    nextTime = ac.currentTime + 0.12;
    nextBird = ac.currentTime + 3;
    nextFire = ac.currentTime + 0.5;
    timer = setInterval(schedule, 220);
  }

  function applyScene() {
    if (!ac) return;
    var wind = 0.035, rain = 0, stream = 0, freq = 380;
    if (weather === 'windy') { wind = 0.11; freq = 520; }
    else if (weather === 'rain') { wind = 0.06; rain = 0.09; freq = 420; }
    else if (weather === 'fog') { wind = 0.025; freq = 280; }
    else if (weather === 'sunny') { wind = 0.025; freq = 350; }
    if (disaster === 'blizzard') { wind = 0.17; rain = 0.05; freq = 780; }
    else if (disaster === 'downpour' || disaster === 'lightning') { rain = 0.16; wind = 0.09; }
    else if (disaster === 'earthquake') { wind = 0.07; freq = 210; }
    if (scene === 'rest' || scene === 'station') { stream = 0.045; wind *= 0.72; }
    else if (scene === 'home') stream = 0.035;
    else if (scene === 'climb') stream = 0.014;
    setTarget(windGain, ambEnabled ? wind : 0);
    setTarget(rainGain, ambEnabled ? rain : 0);
    setTarget(streamGain, ambEnabled ? stream : 0);
    setTarget(windFilter.frequency, freq, 0.6);
    setTarget(musicGain.gain, enabled ? volume * (scene === 'disaster' ? 0.82 : 1) : 0);
    setTarget(ambGain.gain, ambEnabled ? 0.85 : 0);
    setTarget(sfxGain.gain, enabled ? 0.85 : 0);
  }

  function setScene(s, w, d) {
    var changed = scene !== s || disaster !== d;
    scene = s || 'home';
    weather = w || 'sunny';
    disaster = d || null;
    if (changed && ac && ac.state === 'running') {
      // 场景切换时让旋律进入新主题的乐句起点，保持稳定不突兀
      step = Math.ceil(step / 16) * 16;
    }
    applyScene();
  }

  function setEnabled(on) {
    enabled = !!on;
    if (enabled) unlock(); else applyScene();
    return enabled;
  }
  function setAmbient(on) { ambEnabled = !!on; applyScene(); return ambEnabled; }
  function setVolume(v) { volume = Math.max(0, Math.min(1, Number(v) || 0)); applyScene(); return volume; }

  function burst(dur, vol, freq) {
    if (!enabled || !ac || !sfxGain || !noiseBuf) return;
    var t = ac.currentTime;
    var s = ac.createBufferSource(); s.buffer = noiseBuf;
    var f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 400;
    var g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol || 0.06, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(sfxGain);
    s.start(t); s.stop(t + dur + 0.03);
  }

  function tone(freq, dur, vol, type, delay, dest) {
    if (!enabled || !ac || !sfxGain) return;
    var t0 = ac.currentTime + (delay || 0);
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.08, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest || sfxGain);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }

  var sfx = {
    step: function () { burst(0.085, 0.04, 260); },
    landmark: function () { tone(587, 0.24, 0.065, 'sine', 0); tone(880, 0.32, 0.055, 'sine', 0.13); },
    station: function () { tone(440, 0.26, 0.06, 'triangle', 0); tone(659, 0.32, 0.055, 'triangle', 0.12); tone(880, 0.42, 0.05, 'sine', 0.24); },
    supply: function () { tone(740, 0.18, 0.055, 'sine', 0); tone(988, 0.22, 0.045, 'sine', 0.09); },
    disaster: function () { tone(196, 0.55, 0.10, 'sawtooth', 0); tone(147, 0.65, 0.09, 'sawtooth', 0.18); burst(0.6, 0.09, 300); },
    thunder: function () { burst(1.4, 0.15, 180); tone(72, 1.1, 0.10, 'triangle', 0.05); },
    summit: function () { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.5, 0.075, 'triangle', i * 0.15); }); },
    fail: function () { tone(392, 0.4, 0.065, 'sine', 0); tone(294, 0.6, 0.06, 'sine', 0.2); },
    bird: function () { bird(ac ? ac.currentTime + 0.02 : 0); },
    fire: function () { crackle(ac ? ac.currentTime + 0.02 : 0); },
    tea: function () { tone(660, 0.2, 0.04, 'sine', 0); tone(990, 0.3, 0.035, 'sine', 0.11); }
  };

  function play(name) {
    if (sfx[name]) sfx[name]();
  }

  function preview() {
    if (!unlock() || !enabled) return false;
    var t = ac.currentTime + 0.08;
    [0, 2, 4, 7, 9].forEach(function (idx, i) {
      pluck(PENTA_MAJOR[idx], t + i * 0.24, 1.4, 0.11);
    });
    flute(PENTA_MAJOR[7], t + 0.35, 1.8, 0.06);
    chime(PENTA_MAJOR[9], t + 1.25, 0.07);
    return true;
  }

  global.XS_MUSIC = {
    unlock: unlock,
    play: play,
    preview: preview,
    setScene: setScene,
    setEnabled: setEnabled,
    setAmbient: setAmbient,
    setVolume: setVolume,
    isEnabled: function () { return enabled; },
    isAmbient: function () { return ambEnabled; },
    getVolume: function () { return volume; },
    isSupported: function () { return !!(global.AudioContext || global.webkitAudioContext); },
    statusText: function () { return enabled ? '🎵 配乐开启' : '🎵 配乐关闭'; }
  };
})(window);
