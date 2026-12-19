/*!
 * Gambit — synthesized sound design (Web Audio API, no audio files).
 * Soft wooden "tocks" for moves, a crisper double click for captures and gentle chimes.
 */
(function (root) {
  'use strict';

  var ctx = null, master = null, noise = null, enabled = true;

  function init() {
    if (ctx) return ctx;
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    var comp = ctx.createDynamicsCompressor();
    master.connect(comp);
    comp.connect(ctx.destination);
    noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate);
    var data = noise.getChannelData(0);
    for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function ready() {
    if (!enabled) return false;
    if (!init()) return false;
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  /** Short filtered noise burst plus a low body thump: sounds like a piece set on wood. */
  function tock(t, freq, gain, body) {
    var src = ctx.createBufferSource();
    src.buffer = noise;
    var bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = 3.2;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    src.connect(bp); bp.connect(g); g.connect(master);
    src.start(t); src.stop(t + 0.12);

    var osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(body || 190, t);
    osc.frequency.exponentialRampToValueAtTime((body || 190) * 0.6, t + 0.08);
    var og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(gain * 0.7, t + 0.005);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    osc.connect(og); og.connect(master);
    osc.start(t); osc.stop(t + 0.12);
  }

  function tone(t, freq, dur, gain, type) {
    var osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  var Sound = {
    unlock: function () { if (enabled) init(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    setEnabled: function (on) { enabled = !!on; },
    move: function () {
      if (!ready()) return;
      tock(ctx.currentTime + 0.005, 1700, 0.55, 210);
    },
    capture: function () {
      if (!ready()) return;
      var t = ctx.currentTime + 0.005;
      tock(t, 2300, 0.6, 240);
      tock(t + 0.045, 1500, 0.5, 170);
    },
    castle: function () {
      if (!ready()) return;
      var t = ctx.currentTime + 0.005;
      tock(t, 1700, 0.5, 210);
      tock(t + 0.11, 1500, 0.45, 190);
    },
    check: function () {
      if (!ready()) return;
      var t = ctx.currentTime + 0.01;
      tone(t, 880, 0.35, 0.12, 'triangle');
      tone(t + 0.07, 1318.5, 0.45, 0.09, 'sine');
    },
    promote: function () {
      if (!ready()) return;
      var t = ctx.currentTime + 0.01;
      [659.25, 783.99, 1046.5].forEach(function (f, i) { tone(t + i * 0.06, f, 0.4, 0.09, 'triangle'); });
    },
    illegal: function () {
      if (!ready()) return;
      tone(ctx.currentTime + 0.01, 160, 0.16, 0.12, 'sine');
    },
    start: function () {
      if (!ready()) return;
      var t = ctx.currentTime + 0.02;
      tone(t, 523.25, 0.5, 0.08, 'sine');
      tone(t + 0.09, 783.99, 0.6, 0.07, 'sine');
    },
    hint: function () {
      if (!ready()) return;
      var t = ctx.currentTime + 0.01;
      tone(t, 1046.5, 0.25, 0.05, 'sine');
      tone(t + 0.06, 1568, 0.35, 0.04, 'sine');
    },
    win: function () {
      if (!ready()) return;
      var t = ctx.currentTime + 0.02;
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) {
        tone(t + i * 0.09, f, 0.9, 0.08, 'triangle');
      });
    },
    lose: function () {
      if (!ready()) return;
      var t = ctx.currentTime + 0.02;
      [440, 392, 349.23, 293.66].forEach(function (f, i) { tone(t + i * 0.14, f, 0.7, 0.08, 'sine'); });
    },
    draw: function () {
      if (!ready()) return;
      var t = ctx.currentTime + 0.02;
      tone(t, 587.33, 0.6, 0.07, 'sine');
      tone(t + 0.12, 587.33 * 1.5, 0.8, 0.06, 'sine');
    }
  };

  root.GambitSound = Sound;
})(typeof self !== 'undefined' ? self : this);
