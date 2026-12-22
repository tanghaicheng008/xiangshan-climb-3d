/* 中文语音朗读与声音总控
 * 默认不自动朗读介绍：voiceMode = 'manual'（仅在按钮点击时朗读）
 * 可选 'auto'（自动旁白）或 'mute'（关闭语音）
 * 参数复刻参考页：优先本地 zh-CN 语音，rate .83 / pitch .92
 * 配乐与环境音由 js/music.js 提供
 */
(function (global) {
  'use strict';

  var synth = global.speechSynthesis || null;
  var voice = null;
  var voiceMode = 'manual';
  var utter = null;
  var subtitleTimer = null;

  function $(id) { return document.getElementById(id); }
  function music() { return global.XS_MUSIC || null; }

  function pickVoice() {
    try {
      var list = synth && synth.getVoices ? synth.getVoices() : [];
      voice = list.filter(function (v) {
        return v.localService && /^zh[-_](CN|Hans)([-_]|$)/i.test(v.lang || '');
      })[0] || null;
      if (!voice) voice = list.filter(function (v) { return /^zh/i.test(v.lang || ''); })[0] || null;
      return voice;
    } catch (e) { return null; }
  }

  try {
    if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', pickVoice);
  } catch (e) { /* 忽略 */ }
  pickVoice();

  function showSubtitle(text) {
    var bar = $('subtitleBar'), node = $('subtitleText');
    if (!bar || !node) return;
    node.textContent = String(text || '');
    bar.hidden = !text;
    clearTimeout(subtitleTimer);
    if (text) subtitleTimer = setTimeout(function () { bar.hidden = true; }, 9000);
  }

  function hideSubtitle() {
    var bar = $('subtitleBar');
    if (bar) bar.hidden = true;
  }

  function stop() {
    try { synth && synth.cancel && synth.cancel(); } catch (e) { /* 忽略 */ }
    utter = null;
  }

  // 手动朗读：由「试听 / 朗读这段 / 朗读介绍 / 朗读结语」按钮触发
  function speak(text, opts) {
    opts = opts || {};
    if (voiceMode === 'mute' || !synth || !global.SpeechSynthesisUtterance || !text) return false;
    var str = String(text).replace(/\s+/g, ' ').trim();
    if (!str) return false;
    var v = voice || pickVoice();
    try { synth.cancel(); } catch (e) { /* 忽略 */ }
    var u = new global.SpeechSynthesisUtterance(str);
    if (v) { u.voice = v; u.lang = v.lang; }
    else u.lang = 'zh-CN';
    u.rate = 0.83;
    u.pitch = 0.92;
    u.onstart = function () { if (opts.subtitle !== false) showSubtitle(str); };
    u.onend = function () { utter = null; if (opts.subtitle !== false) setTimeout(hideSubtitle, 1400); };
    u.onerror = function () { utter = null; hideSubtitle(); };
    utter = u;
    if (opts.subtitle !== false) showSubtitle(str);
    try { synth.speak(u); } catch (e) { utter = null; }
    return true;
  }

  // 自动旁白：仅当用户主动把朗读模式设为 auto 时才发声
  function speakAuto(text) {
    return voiceMode === 'auto' ? speak(text) : false;
  }

  function setVoiceMode(mode) {
    if (['manual', 'auto', 'mute'].indexOf(mode) < 0) return voiceMode;
    voiceMode = mode;
    if (mode === 'mute') { stop(); hideSubtitle(); }
    return voiceMode;
  }
  function getVoiceMode() { return voiceMode; }
  function canSpeakManual() { return voiceMode !== 'mute' && isSupported(); }

  function unlock() {
    var m = music();
    return m ? m.unlock() : false;
  }
  function play(name) { var m = music(); if (m) m.play(name); }
  function setScene(w, d, sceneName) { var m = music(); if (m) m.setScene(sceneName || 'climb', w, d); }

  // 主声音开关（兼容旧调用）：关闭时同时静音语音与配乐
  function setEnabled(on) {
    if (on) {
      voiceMode = 'manual';
      var m = music(); if (m) m.setEnabled(true);
      unlock();
    } else {
      voiceMode = 'mute';
      stop(); hideSubtitle();
      var m2 = music(); if (m2) m2.setEnabled(false);
    }
    return isEnabled();
  }
  function isEnabled() {
    var m = music();
    return voiceMode !== 'mute' || !!(m && m.isEnabled());
  }
  function isSupported() { return !!(synth && global.SpeechSynthesisUtterance); }
  function hasChineseVoice() { return !!(voice || pickVoice()); }
  function voiceModeText() {
    return voiceMode === 'auto' ? '🎙 自动旁白' : voiceMode === 'mute' ? '🔇 语音关闭' : '🔘 手动点读';
  }
  function statusText() {
    var m = music();
    return voiceModeText() + ' · ' + (m ? m.statusText() : '🎵 配乐不可用');
  }

  global.XS_AUDIO = {
    speak: speak,
    speakAuto: speakAuto,
    stop: stop,
    play: play,
    unlock: unlock,
    setScene: setScene,
    setEnabled: setEnabled,
    setVoiceMode: setVoiceMode,
    getVoiceMode: getVoiceMode,
    canSpeakManual: canSpeakManual,
    isEnabled: isEnabled,
    isSupported: isSupported,
    hasChineseVoice: hasChineseVoice,
    voiceModeText: voiceModeText,
    statusText: statusText,
    showSubtitle: showSubtitle,
    hideSubtitle: hideSubtitle
  };
})(window);
