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
  // 配乐风格：原三首（penta 山野五声 / aotai 松林奇趣 / fresh 清新微风）+ 十首钢琴与夜间曲目
  // canon 卡农 / summer 菊次郎的夏天 / moonlight 月光奏鸣曲 / nocturne 夜曲 / kuozhan 搁浅 / dandelion 蒲公英的约定
  // sunny 晴天 / qilixiang 七里香 / lovebefore 爱在西元前 / nightcruise 夜间巡航
  var TRACK_NAMES = {
    penta: '山野无声', aotai: '松林奇趣', fresh: '清新微风',
    canon: '卡农', summer: '菊次郎的夏天', moonlight: '月光奏鸣曲', nocturne: '夜曲', kuozhan: '搁浅',
    dandelion: '蒲公英的约定', sunny: '晴天', qilixiang: '七里香', lovebefore: '爱在西元前', nightcruise: '夜间巡航'
  };
  var TRACK_ORDER = ['penta', 'aotai', 'fresh']; // 儿童版仅保留前 3 首
  var track = 'penta';
  var isKidsPage = typeof document !== 'undefined' && document.body && document.body.classList.contains('kids');
  if (!isKidsPage) {
    try {
      var savedTrack = global.localStorage && global.localStorage.getItem('xs_music_track_v1');
      if (savedTrack && TRACK_NAMES[savedTrack]) track = savedTrack;
    } catch (e) { /* 隐私模式忽略 */ }
  }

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

  // 第二十八轮：13 首配乐（卡农 / 菊次郎的夏天 / 月光奏鸣曲 / 夜曲 / 搁浅 / 蒲公英的约定 / 晴天 / 七里香 / 爱在西元前 / 夜间巡航等）速度统一加快一倍
  function rawBeatDur() {
    if (PIANO_TRACKS[track]) {
      var pb = 60 / (PIANO_TRACKS[track].bpm || 72);
      if (scene === 'disaster') return pb * 0.82;
      if (scene === 'climb') return pb;
      if (scene === 'summit') return pb * 0.92;
      return pb * 1.12;
    }
    if (track === 'fresh') {
      if (scene === 'disaster') return 0.36;
      if (scene === 'climb') return 0.40;
      if (scene === 'summit') return 0.42;
      return 0.52;
    }
    if (track === 'aotai') {
      if (scene === 'disaster') return 0.27;
      if (scene === 'climb') return 0.30;
      if (scene === 'summit') return 0.32;
      return 0.44;
    }
    if (scene === 'disaster') return 0.34;
    if (scene === 'climb') return 0.44;
    if (scene === 'summit') return 0.40;
    return 0.56;
  }
  function beatDur() { return rawBeatDur() * 0.5; }

  // ===== 第二首配乐「松林奇趣」专用音色：木管簧片、拨弦低音、钟琴、沙锤、铜管 =====
  function mf(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  // 木管 / 簧片式主奏：三角波 + 轻微方波泛音，带颤音与弹性起音（奇趣游行感）
  function reed(freq, t, dur, vol) {
    if (!ac || !musicGain) return;
    var o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), g2 = ac.createGain();
    var f = ac.createBiquadFilter();
    o.type = 'triangle'; o.frequency.setValueAtTime(freq, t);
    o2.type = 'square'; o2.frequency.setValueAtTime(freq * 1.002, t);
    var lfo = ac.createOscillator(), lg = ac.createGain();
    lfo.frequency.value = 5.6; lg.gain.value = freq * 0.006;
    lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
    f.type = 'lowpass'; f.frequency.setValueAtTime(Math.min(3600, freq * 5), t);
    g2.gain.value = 0.11; o2.connect(g2); g2.connect(f); o.connect(f); f.connect(g);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.018);
    g.gain.exponentialRampToValueAtTime(vol * 0.55, t + dur * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(musicGain); g.connect(reverb);
    o.start(t); o2.start(t); lfo.start(t);
    o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  }

  // 拨弦低音：短促有力，模拟巴松 / 低音提琴的「嘭-恰」伴奏
  function bassPizz(freq, t, dur, vol) {
    if (!ac || !musicGain) return;
    var o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o.type = 'triangle'; o.frequency.setValueAtTime(freq, t);
    o2.type = 'sine'; o2.frequency.setValueAtTime(freq * 2, t);
    f.type = 'lowpass'; f.frequency.setValueAtTime(Math.min(900, freq * 5.5), t);
    f.frequency.exponentialRampToValueAtTime(Math.max(140, freq * 1.6), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(musicGain); g.connect(reverb);
    o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }

  // 钟琴 / 八音盒：明亮短音头，点缀游行步伐
  function glock(freq, t, vol) {
    if (!ac || !musicGain) return;
    [1, 2.76, 5.4].forEach(function (mul, idx) {
      var o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(freq * mul, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * (idx === 0 ? 1 : idx === 1 ? 0.32 : 0.14), t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9 - idx * 0.25);
      o.connect(g); g.connect(musicGain); g.connect(reverb);
      o.start(t); o.stop(t + 1.0);
    });
  }

  // 沙锤 / 轻刷：带通噪声短脉冲，给游行加俏皮的切分感
  function shaker(t, vol) {
    if (!ac || !musicGain || !noiseBuf) return;
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf;
    f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 1.1;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    s.connect(f); f.connect(g); g.connect(musicGain);
    s.start(t, Math.random() * 1.2, 0.11); s.stop(t + 0.12);
  }

  // 温暖铜管：锯齿波过低通，起音稍慢，用于登顶号角
  function horn(freq, t, dur, vol) {
    if (!ac || !musicGain) return;
    var o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(freq, t);
    o2.type = 'triangle'; o2.frequency.setValueAtTime(freq * 1.003, t);
    f.type = 'lowpass'; f.frequency.setValueAtTime(760, t);
    f.frequency.linearRampToValueAtTime(1250, t + dur * 0.35);
    f.frequency.linearRampToValueAtTime(700, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.22);
    g.gain.setValueAtTime(vol * 0.85, t + dur * 0.72);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(musicGain); g.connect(reverb);
    o.start(t); o2.start(t); o.stop(t + dur + 0.06); o2.stop(t + dur + 0.06);
  }

  // 「松林奇趣」旋律（MIDI）：-1 为休止。calm=林间晨曲 / climb=奇趣游行 / summit=登顶号角 / danger=怪诞进行
  var PARADE = {
    calm:   [69, -1, 72, 73, 76, -1, 74, 72, 69, -1, 71, 72, 74, -1, 71, 69],
    climb:  [69, -1, 76, -1, 74, 72, -1, 69, 71, -1, 74, -1, 72, 71, 69, -1],
    summit: [69, 72, 76, 81, 79, 76, 79, 81, 83, 81, 79, 76, 79, 81, 84, 86],
    danger: [62, -1, 65, -1, 64, 63, 62, -1, 65, -1, 68, -1, 67, 66, 65, -1]
  };
  var PARADE_ROOTS = {
    calm:   [45, 41, 43, 40],
    climb:  [45, 45, 41, 43],
    summit: [48, 53, 55, 57],
    danger: [38, 38, 39, 38]
  };
  var PARADE_CHORDS = {
    calm:   [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]],
    climb:  [[57, 60, 64], [57, 60, 64], [53, 57, 60], [55, 59, 62]],
    summit: [[60, 64, 67], [65, 69, 72], [67, 71, 74], [69, 73, 76]],
    danger: [[50, 53, 57], [50, 53, 57], [51, 54, 58], [55, 58, 62]]
  };

  function playStepParade(i, t) {
    var bar = Math.floor(i / 16), beat = i % 16, bd = beatDur();
    var sc = scene === 'disaster' ? 'danger' : scene === 'summit' ? 'summit' : scene === 'climb' ? 'climb' : 'calm';
    var pat = PARADE[sc];
    var note = pat[beat];
    var root = PARADE_ROOTS[sc][bar % 4];
    var chords = PARADE_CHORDS[sc][bar % 4];

    if (sc === 'danger') {
      // 怪诞游行：半音下行低音 + 切分鼓点 + 小调簧片，灾害时的「女巫进行曲」
      if (beat % 2 === 0) bassPizz(mf(root), t, bd * 1.15, 0.15);
      if (beat === 0 || beat === 4 || beat === 8 || beat === 12) drum(t, beat === 0 ? 0.16 : 0.10);
      if (beat === 2 || beat === 10) shaker(t, 0.05);
      if (note > 0) reed(mf(note), t, bd * 1.45, 0.095);
      if (beat === 6 || beat === 14) chords.forEach(function (m) { pluck(mf(m), t, bd * 0.9, 0.036); });
      if (beat === 8 && bar % 2 === 1) glock(mf(pat[0] + 6), t, 0.05);
      if (beat === 0) pad([mf(root - 12), mf(root), mf(root + 7)], t, bd * 15.4, 0.036);
      if (beat === 0 || beat === 3 || beat === 8 || beat === 11) drum(t, 0.07);
      return;
    }

    if (sc === 'calm') {
      // 林间晨曲：柔和铺底 + 木管主题 + 钟琴回响，适合首页 / 休整 / 补给站
      if (beat === 0) pad([mf(root - 12), mf(chords[0]), mf(chords[2])], t, bd * 15.6, 0.04);
      if (note > 0) {
        if (beat % 4 === 0 || beat === 12) reed(mf(note), t, bd * 2.1, 0.062);
        else pluck(mf(note + 12), t, bd * 1.6, 0.046);
        if (beat === 0 || beat === 8) glock(mf(note + 12), t, 0.036);
      }
      if (beat % 4 === 2) shaker(t, 0.022);
      if (beat === 0 && bar % 2 === 0) bassPizz(mf(root), t, bd * 3.0, 0.075);
      if (beat === 8) chords.forEach(function (m, k) { pluck(mf(m + 12), t + k * bd * 0.28, bd * 2.2, 0.036); });
      return;
    }

    if (sc === 'summit') {
      // 登顶号角：铜管 + 簧片齐奏上行旋律 + 钟琴与鼓
      if (beat === 0) pad([mf(root - 12), mf(chords[0]), mf(chords[2])], t, bd * 15.4, 0.045);
      if (note > 0) { reed(mf(note), t, bd * 1.7, 0.09); glock(mf(note + 12), t, 0.036); }
      if (beat % 4 === 0) { drum(t, beat === 0 ? 0.16 : 0.10); horn(mf(root - 12), t, bd * 3.2, 0.06); }
      if (beat % 4 === 2) { chords.forEach(function (m) { pluck(mf(m), t, bd * 1.2, 0.045); }); shaker(t, 0.04); }
      if (beat === 0) chime(mf(81), t, 0.06);
      return;
    }

    // climb 奇趣游行：稳健的「嘭-恰」低音与和弦交替，簧片主旋律 + 钟琴重音 + 沙锤切分
    if (beat === 0 || beat === 8) bassPizz(mf(root), t, bd * 1.5, 0.14);
    if (beat === 4 || beat === 12) bassPizz(mf(root + 7), t, bd * 1.3, 0.11);
    if (beat % 4 === 2) chords.forEach(function (m, k) { pluck(mf(m), t + k * 0.012, bd * 0.85, 0.04); });
    if (note > 0) {
      reed(mf(note), t, bd * 1.35, 0.085);
      if (beat % 4 === 0) glock(mf(note + 12), t, 0.045);
    }
    if (beat % 2 === 0) shaker(t, beat % 4 === 0 ? 0.05 : 0.032);
    if (beat === 0 || beat === 8 || (bar % 2 === 1 && beat === 11)) drum(t, beat === 0 ? 0.13 : 0.085);
    if (beat === 14 && bar % 2 === 1) flute(mf(chords[2] + 12), t, bd * 1.8, 0.045);
  }

  // ===== 第三首配乐「清新微风」：空灵玻璃铃音 + 竹笛 + 轻拨弦，清晨山谷般的清爽感 =====
  var FRESH = {
    calm:   [74, -1, 78, -1, 81, 79, -1, 76, 74, -1, 71, 74, 76, -1, 78, -1],
    climb:  [74, 78, 81, -1, 79, 76, 74, -1, 78, 81, 83, -1, 81, 79, 78, -1],
    summit: [74, 78, 81, 86, 83, 81, 86, 88, 86, 83, 81, 78, 81, 86, 90, 93],
    danger: [69, -1, 67, -1, 66, 64, 62, -1, 64, -1, 66, -1, 67, 66, 64, -1]
  };
  var FRESH_ROOTS = {
    calm:   [50, 47, 43, 45],
    climb:  [50, 50, 47, 45],
    summit: [50, 55, 57, 52],
    danger: [40, 40, 38, 40]
  };
  var FRESH_CHORDS = {
    calm:   [[62, 66, 69], [59, 62, 66], [55, 59, 62], [57, 61, 64]],
    climb:  [[62, 66, 69], [62, 66, 69], [59, 62, 66], [55, 59, 62]],
    summit: [[62, 66, 69], [67, 71, 74], [69, 73, 76], [71, 75, 78]],
    danger: [[52, 55, 59], [52, 55, 59], [50, 53, 57], [47, 50, 54]]
  };

  // 空灵玻璃铃音：缓慢起音 + 长尾音，像薄雾里的一阵清风
  function glass(freq, t, dur, vol) {
    if (!ac || !musicGain) return;
    var o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain();
    var g2 = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(freq, t);
    o2.type = 'sine'; o2.frequency.setValueAtTime(freq * 2.0, t);
    g2.gain.value = 0.22; o2.connect(g2); g2.connect(g);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.18, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(musicGain); g.connect(reverb);
    o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }

  function playStepFresh(i, t) {
    var bar = Math.floor(i / 16), beat = i % 16, bd = beatDur();
    var sc = scene === 'disaster' ? 'danger' : scene === 'summit' ? 'summit' : scene === 'climb' ? 'climb' : 'calm';
    var pat = FRESH[sc], note = pat[beat];
    var root = FRESH_ROOTS[sc][bar % 4], chords = FRESH_CHORDS[sc][bar % 4];

    if (sc === 'danger') {
      // 薄雾微雨：低沉柔和铺底 + 稀疏小调玻璃铃音，不喧宾夺主
      if (beat === 0) pad([mf(root + 12), mf(chords[0]), mf(chords[2])], t, bd * 15.4, 0.03);
      if (note > 0) glass(mf(note + 12), t, bd * 2.4, 0.05);
      if (beat % 4 === 0) pluck(mf(root + 12), t, bd * 2.4, 0.045);
      if (beat === 2 || beat === 10) shaker(t, 0.018);
      if (beat === 8) drum(t, 0.05);
      return;
    }

    if (sc === 'summit') {
      // 云顶晴空：玻璃铃音与竹笛齐奏上行旋律
      if (beat === 0) pad([mf(root), mf(chords[0]), mf(chords[2])], t, bd * 15.5, 0.042);
      if (note > 0) { glass(mf(note + 12), t, bd * 2.2, 0.06); flute(mf(note), t, bd * 1.8, 0.05); }
      if (beat % 4 === 0) horn(mf(root + 12), t, bd * 3.0, 0.04);
      if (beat === 0 || beat === 8) chime(mf(86), t, 0.05);
      if (beat % 4 === 2) shaker(t, 0.028);
      return;
    }

    if (sc === 'calm') {
      // 清晨微风：轻柔铺底 + 玻璃铃音主旋律 + 竹笛回响
      if (beat === 0) pad([mf(root), mf(chords[1]), mf(chords[2])], t, bd * 15.8, 0.036);
      if (note > 0) {
        glass(mf(note + 12), t, bd * 2.8, 0.055);
        if (beat % 4 === 0) flute(mf(note), t + bd * 0.08, bd * 2.2, 0.045);
      }
      if (beat % 4 === 2) shaker(t, 0.02);
      if (beat === 0 && bar % 2 === 0) pluck(mf(root + 12), t, bd * 3.2, 0.05);
      if (beat === 8) chords.forEach(function (m, k) { glass(mf(m + 24), t + k * bd * 0.22, bd * 2.0, 0.032); });
      return;
    }

    // climb 山间徐行：空灵铃音 + 轻拨弦 + 竹笛点缀，清爽不急促
    if (beat === 0) pad([mf(root), mf(chords[0]), mf(chords[2])], t, bd * 8.2, 0.03);
    if (beat === 0 || beat === 8) pluck(mf(root + 12), t, bd * 1.9, 0.06);
    if (beat === 4 || beat === 12) pluck(mf(root + 19), t, bd * 1.6, 0.045);
    if (note > 0 && (beat % 2 === 0 || beat === 5 || beat === 11)) glass(mf(note + 12), t, bd * 2.0, 0.05);
    if (beat % 4 === 1 || beat % 4 === 3) shaker(t, 0.022);
    if (beat === 4 || beat === 12) flute(mf(chords[2] + 12), t, bd * 2.4, 0.04);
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

  // ===== 十首钢琴曲 / 夜间巡航：程序化钢琴音色 + 和弦分解 + 主题旋律（可循环） =====
  // 每首：bpm / chords（4 小节和弦进行，MIDI 音高）/ melody（calm/climb/summit/danger 四场景 16 拍主题）/ synth（夜间巡航合成器 + 脉冲低音）
  var PIANO_TRACKS = {
    canon: {
      bpm: 68,
      chords: [[50, 54, 57], [45, 49, 52], [47, 50, 54], [42, 46, 49], [43, 47, 50], [50, 54, 57], [43, 47, 50], [45, 49, 52]],
      melody: {
        calm:   [66, 64, 62, 61, 64, 69, 66, 64, 62, 66, 69, 66, 64, 62, 61, 64],
        climb:  [66, 69, 62, 66, 64, 69, 73, 69, 62, 66, 69, 74, 64, 62, 73, 69],
        summit: [78, 76, 74, 73, 76, 81, 78, 76, 74, 78, 81, 78, 76, 74, 73, 76],
        danger: [62, 61, 57, 59, 61, 62, 57, 54, 59, 57, 61, 62, 59, 57, 54, 57]
      }
    },
    moonlight: {
      bpm: 60,
      chords: [[49, 52, 56], [49, 52, 56], [44, 47, 51], [44, 47, 51], [49, 52, 56], [42, 45, 49], [44, 47, 51], [49, 52, 56]],
      melody: {
        calm:   [56, 61, 64, 68, 64, 61, 56, 61, 64, 68, 73, 68, 64, 61, 56, 61],
        climb:  [56, 61, 64, 68, 68, 64, 61, 64, 64, 68, 73, 76, 73, 68, 64, 61],
        summit: [68, 73, 76, 80, 76, 73, 68, 73, 76, 80, 85, 80, 76, 73, 68, 73],
        danger: [56, 55, 52, 55, 56, 59, 56, 52, 55, 56, 59, 61, 59, 55, 52, 55]
      }
    },
    summer: {
      bpm: 108,
      chords: [[48, 52, 55], [48, 52, 55], [45, 48, 52], [47, 50, 55], [48, 52, 55], [52, 55, 59], [45, 48, 52], [47, 50, 55]],
      melody: {
        calm:   [67, 71, 74, 76, 74, 71, 67, 64, 67, 71, 74, 79, 76, 74, 71, 67],
        climb:  [67, 71, 74, 76, 74, 76, 79, 76, 74, 71, 74, 76, 79, 81, 79, 76],
        summit: [79, 83, 86, 88, 86, 83, 79, 76, 79, 83, 86, 91, 88, 86, 83, 79],
        danger: [64, 67, 70, 69, 67, 64, 62, 64, 67, 70, 72, 70, 67, 64, 62, 60]
      }
    },
    nocturne: {
      bpm: 72,
      chords: [[45, 48, 52], [41, 45, 48], [48, 52, 55], [43, 47, 50], [45, 48, 52], [41, 45, 48], [43, 47, 50], [45, 48, 52]],
      melody: {
        calm:   [64, 69, 67, 64, 62, 64, 67, 69, 72, 69, 67, 64, 62, 64, 60, 64],
        climb:  [64, 69, 72, 69, 67, 64, 69, 72, 76, 72, 69, 67, 64, 67, 72, 69],
        summit: [76, 81, 79, 76, 74, 76, 79, 81, 84, 81, 79, 76, 74, 76, 72, 76],
        danger: [57, 60, 64, 63, 60, 57, 55, 57, 60, 64, 66, 64, 60, 57, 55, 52]
      }
    },
    kuozhan: {
      bpm: 74,
      chords: [[48, 52, 55], [43, 47, 50], [45, 48, 52], [41, 45, 48], [48, 52, 55], [43, 47, 50], [41, 45, 48], [43, 47, 50]],
      melody: {
        calm:   [64, 62, 60, 62, 64, 67, 69, 67, 64, 62, 60, 62, 59, 60, 62, 64],
        climb:  [64, 67, 69, 72, 69, 67, 64, 67, 72, 74, 72, 69, 67, 64, 62, 64],
        summit: [76, 74, 72, 74, 76, 79, 81, 79, 76, 74, 72, 74, 71, 72, 74, 76],
        danger: [60, 59, 57, 59, 60, 63, 62, 60, 59, 57, 55, 57, 59, 60, 59, 57]
      }
    },
    dandelion: {
      bpm: 88,
      chords: [[41, 45, 48], [48, 52, 55], [38, 41, 45], [46, 50, 53], [41, 45, 48], [48, 52, 55], [43, 47, 50], [48, 52, 55]],
      melody: {
        calm:   [65, 69, 72, 74, 72, 69, 65, 69, 72, 74, 77, 74, 72, 69, 65, 67],
        climb:  [65, 69, 72, 74, 72, 74, 77, 79, 77, 74, 72, 74, 77, 74, 72, 69],
        summit: [77, 81, 84, 86, 84, 81, 77, 81, 84, 86, 89, 86, 84, 81, 77, 79],
        danger: [62, 65, 68, 67, 65, 62, 60, 62, 65, 68, 70, 68, 65, 62, 60, 57]
      }
    },
    sunny: {
      bpm: 84,
      chords: [[43, 47, 50], [50, 54, 57], [40, 43, 47], [48, 52, 55], [43, 47, 50], [50, 54, 57], [48, 52, 55], [50, 54, 57]],
      melody: {
        calm:   [67, 69, 71, 74, 71, 69, 67, 69, 71, 74, 76, 74, 71, 69, 67, 64],
        climb:  [67, 69, 71, 74, 76, 74, 71, 74, 76, 79, 76, 74, 71, 69, 67, 69],
        summit: [79, 81, 83, 86, 83, 81, 79, 81, 83, 86, 88, 86, 83, 81, 79, 76],
        danger: [64, 67, 69, 71, 69, 67, 64, 62, 64, 67, 69, 67, 64, 62, 59, 62]
      }
    },
    qilixiang: {
      bpm: 76,
      chords: [[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50], [48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50]],
      melody: {
        calm:   [64, 62, 64, 67, 69, 67, 64, 62, 60, 62, 64, 67, 69, 72, 69, 67],
        climb:  [64, 67, 69, 72, 74, 72, 69, 67, 69, 72, 74, 76, 72, 69, 67, 64],
        summit: [76, 74, 76, 79, 81, 79, 76, 74, 72, 74, 76, 79, 81, 84, 81, 79],
        danger: [57, 55, 57, 60, 62, 60, 57, 55, 52, 55, 57, 60, 62, 60, 57, 55]
      }
    },
    lovebefore: {
      bpm: 78,
      chords: [[40, 43, 47], [48, 52, 55], [43, 47, 50], [50, 54, 57], [40, 43, 47], [48, 52, 55], [43, 47, 50], [45, 49, 52]],
      melody: {
        calm:   [64, 67, 71, 69, 67, 64, 62, 64, 67, 71, 74, 71, 69, 67, 64, 62],
        climb:  [64, 67, 71, 74, 76, 74, 71, 67, 69, 71, 74, 76, 79, 76, 74, 71],
        summit: [76, 79, 83, 81, 79, 76, 74, 76, 79, 83, 86, 83, 81, 79, 76, 74],
        danger: [55, 59, 62, 60, 59, 55, 52, 55, 59, 62, 64, 62, 59, 55, 52, 50]
      }
    },
    nightcruise: {
      bpm: 96, synth: true,
      chords: [[45, 48, 52], [45, 48, 52], [41, 45, 48], [43, 47, 50], [45, 48, 52], [45, 48, 52], [38, 41, 45], [40, 43, 47]],
      melody: {
        calm:   [76, 79, 76, 72, 74, 76, 72, 69, 72, 76, 79, 76, 74, 72, 69, 72],
        climb:  [76, 79, 84, 79, 76, 72, 76, 79, 81, 79, 76, 72, 74, 76, 79, 84],
        summit: [88, 84, 88, 91, 88, 84, 81, 84, 86, 88, 91, 88, 84, 81, 79, 84],
        danger: [64, 67, 64, 60, 62, 64, 60, 57, 60, 64, 67, 64, 62, 60, 57, 60]
      }
    }
  };

  // 钢琴音色：三角波基音 + 2/3 次泛音 + 快速锤击起音与长衰减
  function piano(freq, t, dur, vol) {
    if (!ac || !musicGain) return;
    var g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(vol * 0.42, t + Math.max(0.09, dur * 0.38));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    [[1, 'triangle', 1], [2, 'sine', 0.30], [3, 'sine', 0.12], [4.02, 'sine', 0.05]].forEach(function (h) {
      var o = ac.createOscillator(), og = ac.createGain();
      o.type = h[1];
      o.frequency.setValueAtTime(freq * h[0], t);
      o.detune && o.detune.setValueAtTime((Math.random() - 0.5) * 4, t);
      og.gain.value = h[2];
      o.connect(og); og.connect(g);
      o.start(t); o.stop(t + dur + 0.08);
    });
    g.connect(musicGain); g.connect(reverb);
  }

  function playStepPiano(i, t) {
    var tr = PIANO_TRACKS[track];
    if (!tr) return;
    var bd = beatDur();
    var bar = Math.floor(i / 16), beat = i % 16;
    var sc = scene === 'disaster' ? 'danger' : scene === 'summit' ? 'summit' : scene === 'climb' ? 'climb' : 'calm';
    var chord = tr.chords[bar % tr.chords.length];
    var mel = tr.melody[sc] || tr.melody.calm;
    var note = mel[beat % mel.length];
    var isCalm = sc === 'calm';
    var isDanger = sc === 'danger';

    // 和弦铺底与小节根音：每小节第 1 拍低音，随后分解和弦
    if (beat === 0) {
      piano(mf(chord[0] - 12), t, bd * 5.2, isCalm ? 0.085 : 0.095);
      if (tr.synth) pad([mf(chord[0]), mf(chord[1]), mf(chord[2])], t, bd * 15.2, 0.026);
      else pad([mf(chord[0]), mf(chord[1]), mf(chord[2])], t, bd * 15.2, 0.022);
    }
    // 分解和弦：每拍一个和弦音，上行琶音；灾难时改为低沉半音
    var arp = chord[(beat % 3)] + (beat % 6 < 3 ? 12 : 24);
    if (tr.synth) {
      if (beat % 2 === 0) bassPizz(mf(chord[0] - 12 + ((beat / 2) % 2 ? 7 : 0)), t, bd * 1.35, 0.12);
      if (beat % 2 === 0) glass(mf(arp + 12), t, bd * 1.6, 0.03);
    } else {
      if (!isDanger || beat % 2 === 0) piano(mf(arp), t, bd * 1.9, isDanger ? 0.036 : 0.048);
      if (beat === 0 || beat === 8) piano(mf(chord[0] - 5), t, bd * 2.6, 0.055);
    }
    // 主题旋律
    if (note > 0) {
      if (isDanger) {
        if (beat % 2 === 0) piano(mf(note - 12), t, bd * 2.2, 0.07);
      } else if (isCalm) {
        piano(mf(note), t, bd * 3.2, 0.085);
        if (beat % 4 === 0) piano(mf(note + 12), t, bd * 2.4, 0.036);
      } else if (sc === 'summit') {
        piano(mf(note + 12), t, bd * 2.6, 0.092);
        piano(mf(note), t, bd * 2.8, 0.06);
        if (beat === 0) chime(mf(note + 24), t, 0.045);
      } else {
        piano(mf(note), t, bd * 2.4, 0.092);
        if (beat % 4 === 0) piano(mf(note + 12), t, bd * 1.8, 0.035);
      }
    }
    // 轻柔节拍：钢琴曲保持安静，夜间巡航与登顶更明显
    if (tr.synth && beat % 4 === 0) drum(t, beat === 0 ? 0.10 : 0.065);
    if (sc === 'summit' && beat % 4 === 0) drum(t, beat === 0 ? 0.07 : 0.045);
  }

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
      if (PIANO_TRACKS[track]) playStepPiano(step, nextTime);
      else if (track === 'aotai') playStepParade(step, nextTime);
      else if (track === 'fresh') playStepFresh(step, nextTime);
      else playStep(step, nextTime);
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
    else if (disaster === 'gale') { wind = 0.24; freq = 880; }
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

  function setTrack(id) {
    var next = TRACK_NAMES[id] ? id : 'penta';
    if (next === track) return track;
    track = next;
    try { global.localStorage && global.localStorage.setItem('xs_music_track_v1', track); } catch (e) { /* 忽略 */ }
    if (ac && ac.state === 'running') step = Math.ceil(step / 16) * 16;
    applyScene();
    return track;
  }
  function trackName() { return TRACK_NAMES[track] || '山野五声'; }
  function getTrack() { return track; }

  function preview() {
    if (!unlock() || !enabled) return false;
    var t = ac.currentTime + 0.08;
    if (PIANO_TRACKS[track]) {
      // 钢琴曲 / 夜间巡航试听：主题动机 + 分解和弦
      var ptr = PIANO_TRACKS[track];
      var motif = ptr.melody.calm.slice(0, 8);
      var pbd = 30 / (ptr.bpm || 72); // 配合全局配乐速度加快一倍
      motif.forEach(function (m, i) {
        if (m > 0) piano(mf(m), t + i * pbd, pbd * 2.6, 0.1);
      });
      var chord = ptr.chords[0];
      for (var ci = 0; ci < 8; ci++) {
        piano(mf(chord[ci % 3] + (ci % 2 ? 12 : 0)), t + ci * pbd * 0.5, pbd * 1.6, 0.045);
      }
      pad([mf(chord[0]), mf(chord[1]), mf(chord[2])], t, pbd * 8, 0.026);
      if (ptr.synth) { bassPizz(mf(chord[0] - 12), t, pbd * 2, 0.12); glass(mf(chord[2] + 24), t + pbd * 2, 1.4, 0.04); }
      return true;
    }
    if (track === 'aotai') {
      // 第二首「松林奇趣」试听：一段轻快俏皮的奇趣游行主题
      var motif = [69, 76, 74, 72, 71, 74, 72, 69];
      motif.forEach(function (m, i) { reed(mf(m), t + i * 0.19, 0.24, 0.1); });
      [45, 52, 45, 52].forEach(function (m, i) { bassPizz(mf(m), t + i * 0.38, 0.3, 0.12); });
      glock(mf(88), t + 0.38, 0.055);
      glock(mf(93), t + 1.14, 0.05);
      return true;
    }
    if (track === 'fresh') {
      // 第三首「清新微风」试听：一串空灵玻璃铃音 + 竹笛轻扬
      var fmList = [74, 78, 81, 86, 83, 81, 78, 74];
      fmList.forEach(function (m, i) { glass(mf(m + 12), t + i * 0.24, 1.5, 0.09); });
      flute(mf(81), t + 0.4, 1.6, 0.055);
      flute(mf(86), t + 1.35, 1.6, 0.05);
      shaker(t + 0.48, 0.03); shaker(t + 0.96, 0.03);
      chime(mf(93), t + 1.9, 0.06);
      return true;
    }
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
    setTrack: setTrack,
    getTrack: getTrack,
    trackName: trackName,
    TRACK_NAMES: TRACK_NAMES,
    TRACK_ORDER: TRACK_ORDER,
    PIANO_TRACKS: PIANO_TRACKS,
    isEnabled: function () { return enabled; },
    isAmbient: function () { return ambEnabled; },
    getVolume: function () { return volume; },
    beatDur: beatDur,
    rawBeatDur: rawBeatDur,
    isSupported: function () { return !!(global.AudioContext || global.webkitAudioContext); },
    statusText: function () { return enabled ? ('🎵 配乐开启 · ' + trackName()) : '🎵 配乐关闭'; }
  };
})(window);
