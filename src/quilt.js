// Turns a finished level into a kantha: the real boat paths, sewn on cream.
import { WORLD, CARGO } from './config.js';
import { THREAD, weave, run, sign, lotus, motif } from './stitch.js';

export function drawQuilt(canvas, sim, width = 1280) {
  const height = Math.round(width * 0.6);
  canvas.width = width; canvas.height = height;
  const c = canvas.getContext('2d');
  c.fillStyle = weave(c, THREAD.cloth, '#ffffff', '#b2935f'); c.fillRect(0, 0, width, height);
  const m = width * 0.075, s = Math.min((width - 2 * m) / WORLD.w, (height - 2 * m) / WORLD.h);
  const ox = (width - WORLD.w * s) / 2, oy = (height - WORLD.h * s) / 2, u = width / 1280;
  const frame = (d) => (g) => g.rect(d * u, d * u, width - 2 * d * u, height - 2 * d * u);
  run(c, THREAD.red, 9 * u, [], frame(16));
  run(c, THREAD.gold, 3 * u, [10 * u, 9 * u], frame(29));
  run(c, THREAD.green, 3 * u, [10 * u, 9 * u], frame(86));
  const put = (x, y, k) => { c.save(); c.translate(x, y); motif(c, k, 19 * u); c.restore(); };
  const nx = 13, ny = 7, e = 58 * u;
  for (let i = 0; i <= nx; i++) { const x = e + ((width - 2 * e) * i) / nx; put(x, e, i % 4); put(x, height - e, (i + 2) % 4); }
  for (let j = 1; j < ny; j++) { const y = e + ((height - 2 * e) * j) / ny; put(e, y, (j + 1) % 4); put(width - e, y, (j + 3) % 4); }

  c.save(); c.beginPath(); c.rect(94 * u, 94 * u, width - 188 * u, height - 188 * u); c.clip();
  c.translate(ox, oy); c.scale(s, s);
  // Ground quilting: rows of running stitch that part around the islands.
  c.globalAlpha = 0.8;
  for (let y = 20; y < WORLD.h; y += 24)
    run(c, '#86a5bd', 3.2, [11, 12], (g) => {
      for (let x = -60; x <= WORLD.w + 60; x += 20) {
        let yy = y;
        for (const i of sim.level.isles || []) { const dx = x - i.x, dy = y - i.y, d2 = dx * dx + dy * dy; yy += (dy >= 0 ? 1 : -1) * i.r * 0.75 * Math.exp(-d2 / (2 * i.r * i.r)); }
        g.lineTo(x, yy);
      }
    }, null);
  c.globalAlpha = 1;
  for (const [n, i] of (sim.level.isles || []).entries()) {
    c.fillStyle = THREAD.cloth; c.beginPath(); c.arc(i.x, i.y, i.r, 0, 7); c.fill();
    run(c, THREAD.blue, 5, [12, 10], (g) => g.arc(i.x, i.y, i.r, 0, 7));
    run(c, THREAD.gold, 3.5, [9, 9], (g) => g.arc(i.x, i.y, i.r - 14, 0, 7));
    c.save(); c.translate(i.x, i.y); motif(c, n % 2 ? 1 : 3, i.r * 0.5); c.restore();
  }
  const deep = ['#c8372d', '#d98613', '#2f7d55', '#9b4a93'];
  for (const q of sim.quilt.slice(-60)) {
    if (q.points.length < 2) continue;
    c.globalAlpha = q.home ? 1 : 0.35;
    const path = (g) => q.points.forEach((p) => g.lineTo(p.x, p.y));
    run(c, THREAD.cloth, 24, [], path, null); // lift the path off the ground quilting
    run(c, deep[q.cargo], 10, [17, 15], path, q.home ? undefined : null);
  }
  c.globalAlpha = 1;
  for (const l of sim.lotuses.slice(-40)) { c.save(); c.translate(l.x, l.y); lotus(c, Math.max(58, l.r), deep[l.cargo]); c.restore(); }
  for (const g of sim.level.ghats) {
    c.save(); c.translate(g.x, g.y); c.fillStyle = THREAD.cream; c.beginPath(); c.arc(0, 0, 68, 0, 7); c.fill();
    sign(c, CARGO[g.cargo].id, 44, deep[g.cargo]); c.restore();
    run(c, deep[g.cargo], 5, [11, 9], (p) => p.arc(g.x, g.y, 70, 0, 7));
  }
  c.restore();
}
