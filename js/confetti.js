/*!
 * Gambit — a celebratory confetti burst drawn on an HTML5 canvas.
 */
(function (root) {
  'use strict';

  var COLORS = ['#d4a24c', '#f0cf8a', '#f6f1e7', '#2bb3a3', '#6c8ebf', '#e07a5f'];
  var canvas, ctx, parts = [], raf = 0, dpr = 1;

  function setup() {
    canvas = document.getElementById('confetti');
    if (!canvas) return false;
    ctx = canvas.getContext('2d');
    resize();
    root.addEventListener('resize', resize);
    return true;
  }

  function resize() {
    if (!canvas) return;
    dpr = Math.min(root.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(root.innerWidth * dpr);
    canvas.height = Math.floor(root.innerHeight * dpr);
  }

  function burst(x, y, count, spread, power) {
    for (var i = 0; i < count; i++) {
      var a = -Math.PI / 2 + (Math.random() - 0.5) * spread;
      var v = power * (0.45 + Math.random() * 0.75);
      parts.push({
        x: x, y: y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        w: 6 + Math.random() * 7, h: 3 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 0.35,
        tilt: Math.random() * Math.PI * 2, vt: 0.05 + Math.random() * 0.12,
        color: COLORS[(Math.random() * COLORS.length) | 0],
        life: 0, max: 170 + Math.random() * 90,
        shape: Math.random() < 0.25 ? 'circle' : 'rect'
      });
    }
  }

  function frame() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.life++;
      p.vy += 0.16;
      p.vx *= 0.992;
      p.vy *= 0.992;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.tilt += p.vt;
      var fade = Math.max(0, Math.min(1, (p.max - p.life) / 40));
      if (p.life > p.max || p.y > root.innerHeight + 40) { parts.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(p.x * dpr, p.y * dpr);
      ctx.rotate(p.rot);
      ctx.scale(dpr, dpr * Math.abs(Math.cos(p.tilt)) + 0.1);
      ctx.fillStyle = p.color;
      if (p.shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, p.h / 1.6, 0, Math.PI * 2); ctx.fill(); }
      else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (parts.length) raf = root.requestAnimationFrame(frame);
    else { raf = 0; ctx.clearRect(0, 0, canvas.width, canvas.height); }
  }

  function celebrate() {
    if (!canvas && !setup()) return;
    if (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var w = root.innerWidth, h = root.innerHeight;
    burst(w * 0.2, h * 0.95, 90, 1.1, 17);
    burst(w * 0.8, h * 0.95, 90, 1.1, 17);
    setTimeout(function () { burst(w * 0.5, h * 0.9, 110, 1.6, 19); }, 260);
    if (!raf) raf = root.requestAnimationFrame(frame);
  }

  root.GambitConfetti = { celebrate: celebrate };
})(typeof self !== 'undefined' ? self : this);
