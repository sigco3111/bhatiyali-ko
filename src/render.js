// Draws a Sim as embroidery. Cloth, banks and islands are baked into one
// canvas per level; water, boats and effects are stitched live on top.
import { WORLD, CARGO, TUNE as T } from './config.js';
import { bankTop, bankBottom, waterDistance } from './terrain.js';
import { THREAD, weave, run, sign, lotus, motif } from './stitch.js';

const TAU = Math.PI * 2;
const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.base = document.createElement('canvas');
    this.fx = []; this.thread = []; this.shake = 0; this.time = 0;
    this.maxDpr = 2; this.density = 1; this.pace = 16; this.settle = 90;
    this.glow = document.createElement('canvas');
    this.glow.width = this.glow.height = 128;
    const g = this.glow.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,214,120,.75)'); gr.addColorStop(0.35, 'rgba(255,180,80,.25)'); gr.addColorStop(1, 'rgba(255,160,60,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }

  setSim(sim) { this.sim = sim; this.fx = []; this.thread = []; this.shake = 0; this.resize(); }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.vw = w; this.vh = h; this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.portrait = h > w;
    const a = this.portrait ? h : w, b = this.portrait ? w : h;
    this.s = Math.min(a / WORLD.w, b / WORLD.h);
    this.oa = (a - WORLD.w * this.s) / 2; // offset along the river
    this.ob = (b - WORLD.h * this.s) / 2; // offset across it
    this.x0 = -this.oa / this.s; this.x1 = WORLD.w + this.oa / this.s;
    this.y0 = -this.ob / this.s; this.y1 = WORLD.h + this.ob / this.s;
    // Small screens get larger boats and signs; collision sizes never change.
    this.big = Math.min(1.45, Math.max(1, 15 / (24 * this.s)));
    this.seedWater();
    if (this.sim) this.bake();
  }

  // Slow device: use fewer stitches and a lower resolution, one notch at a time.
  watchPace(ms) {
    this.pace += (Math.min(ms, 80) - this.pace) * 0.04;
    if (this.settle-- > 0 || this.pace < 24 || this.density < 0.5) return;
    this.density *= 0.75; this.maxDpr = Math.max(1, this.maxDpr - 0.35); this.settle = 90; this.pace = 16;
    this.resize();
  }

  world(ctx, dpr = this.dpr) {
    const k = this.s * dpr;
    if (this.portrait) ctx.setTransform(0, k, k, 0, this.ob * dpr, this.oa * dpr);
    else ctx.setTransform(k, 0, 0, k, this.oa * dpr, this.ob * dpr);
  }

  toWorld(px, py) {
    return this.portrait
      ? { x: (py - this.oa) / this.s, y: (px - this.ob) / this.s }
      : { x: (px - this.oa) / this.s, y: (py - this.ob) / this.s };
  }

  toScreen(x, y) {
    return this.portrait ? { x: this.ob + y * this.s, y: this.oa + x * this.s } : { x: this.oa + x * this.s, y: this.ob + y * this.s };
  }

  // Draw at a world point with screen-upright axes, in any orientation.
  upright(ctx, x, y, fn) {
    ctx.save(); ctx.translate(x, y);
    if (this.portrait) ctx.transform(0, 1, 1, 0, 0, 0);
    fn(ctx); ctx.restore();
  }

  bankPath(ctx, top, inset) {
    const k = this.sim.level.seed, f = top ? bankTop : bankBottom, d = top ? -inset : inset;
    for (let x = this.x0 - 20; x <= this.x1 + 20; x += 14) ctx.lineTo(x, f(x, k) + d);
  }

  bake() {
    const { base, sim } = this, level = sim.level;
    base.width = this.canvas.width; base.height = this.canvas.height;
    const c = base.getContext('2d');
    const river = weave(c, THREAD.river, '#4d7ba8', '#081a30'), cloth = weave(c, THREAD.cloth, '#ffffff', '#b2935f');
    c.fillStyle = river; c.fillRect(0, 0, base.width, base.height);
    this.world(c);
    // Deeper water along the middle.
    c.save(); c.globalAlpha = 0.07; c.strokeStyle = THREAD.riverDeep;
    for (let w = 120; w <= 560; w += 40) {
      c.lineWidth = w; c.beginPath();
      for (let x = this.x0 - 300; x <= this.x1 + 300; x += 40) c.lineTo(x, 450 + 50 * Math.sin(x / 260 + level.seed));
      c.stroke();
    }
    c.restore();

    const patch = (path) => {
      c.save(); c.shadowColor = 'rgba(4,12,26,.6)'; c.shadowBlur = 16 * this.dpr; c.shadowOffsetY = 5 * this.dpr;
      c.beginPath(); path(c); c.closePath(); c.fillStyle = THREAD.cloth; c.fill(); c.restore();
      c.save(); c.beginPath(); path(c); c.closePath(); c.clip(); c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = cloth; c.fillRect(0, 0, base.width, base.height); c.restore();
    };
    for (const top of [true, false]) {
      patch((g) => {
        const edge = top ? this.y0 - 60 : this.y1 + 60;
        g.moveTo(this.x0 - 40, edge); this.bankPath(g, top, 0); g.lineTo(this.x1 + 40, edge);
      });
      run(c, THREAD.red, 7, [], (g) => this.bankPath(g, top, 9));
      run(c, THREAD.gold, 3, [9, 8], (g) => this.bankPath(g, top, 21));
      run(c, THREAD.green, 3, [9, 8], (g) => this.bankPath(g, top, 30));
      const depth = (top ? -this.y0 : this.y1 - WORLD.h) + 60, tones = [THREAD.red, THREAD.blue, THREAD.green];
      for (let d = 74, i = 0; d < depth + 40; d += 13, i++)
        run(c, tones[i % 3], 2.4, [8, 11], (g) => this.bankPath(g, top, d), null);
      let n = 0;
      for (let x = Math.ceil(this.x0 / 118) * 118; x < this.x1; x += 118, n++) {
        const y = (top ? bankTop(x, level.seed) - 48 : bankBottom(x, level.seed) + 48);
        this.upright(c, x, y, (g) => motif(g, (n + (top ? 0 : 2)) % 4, 14));
      }
    }
    for (const [i, isle] of (level.isles || []).entries()) {
      const ring = (r) => (g) => { for (let a = 0; a <= 64; a++) { const t = (a / 64) * TAU, q = r * (1 + 0.018 * Math.sin(t * 5 + i)); g.lineTo(isle.x + Math.cos(t) * q, isle.y + Math.sin(t) * q); } };
      patch(ring(isle.r));
      run(c, THREAD.red, 6, [], ring(isle.r - 8));
      const tones = [THREAD.gold, THREAD.green, THREAD.blue, THREAD.red];
      for (let r = isle.r - 20, n = 0; r > isle.r * 0.52; r -= 11, n++) run(c, tones[n % 4], 2.8, [8, 8], ring(r));
      this.upright(c, isle.x, isle.y, (g) => motif(g, i % 2 ? 1 : 3, isle.r * 0.42));
    }
    for (const g of level.ghats) this.drawGhat(c, g);
  }

  drawGhat(c, g) {
    const k = CARGO[g.cargo], R = T.ghatRadius;
    c.save(); c.translate(g.x, g.y);
    c.beginPath(); c.arc(0, 0, R * 0.8, 0, TAU); c.fillStyle = THREAD.cream; c.fill();
    c.beginPath(); c.arc(0, 0, R * 0.68, 0, TAU); c.fillStyle = k.color; c.fill();
    c.restore();
    run(c, k.color, 5, [12, 10], (p) => p.arc(g.x, g.y, R * 0.98, 0, TAU));
    run(c, THREAD.ink, 2.4, [7, 7], (p) => p.arc(g.x, g.y, R * 0.74, 0, TAU), null);
    this.upright(c, g.x, g.y, (p) => sign(p, k.id, R * 0.42 * Math.min(1.2, this.big), THREAD.ink));
  }

  seedWater() {
    const area = (this.x1 - this.x0) * WORLD.h;
    const n = Math.round(Math.min(1500, area / 1150) * (this.vw * this.vh < 420000 ? 0.72 : 1) * this.density);
    this.water = Array.from({ length: n }, () => this.drop({}, true));
  }

  drop(p, anywhere) {
    p.x = this.x0 + Math.random() * (this.x1 - this.x0);
    p.y = 60 + Math.random() * 780;
    p.life = anywhere ? Math.random() * 4 : 2.5 + Math.random() * 3;
    p.age = 0;
    return p;
  }

  // Running stitches carried by the real velocity field.
  drawWater(ctx, dt) {
    const { sim } = this, k = 1 / Math.max(this.s, 0.45);
    const bins = [[], [], [], []];
    for (const p of this.water) {
      const f = sim.flowAt(p.x, p.y), sp = Math.hypot(f.x, f.y);
      p.x += f.x * dt; p.y += f.y * dt; p.age += dt;
      if (p.age > p.life || p.x > this.x1 + 20 || p.x < this.x0 - 20 || waterDistance(sim.level, p.x, p.y) < 6) { this.drop(p); continue; }
      if (sp < 4 || p.age < 0.12 || sim.level.ghats.some((g) => Math.abs(p.x - g.x) < 60 && Math.abs(p.y - g.y) < 60)) continue;
      const len = Math.min(30, 7 + sp * 0.1) / sp;
      bins[sp < 95 ? 0 : sp < 135 ? 1 : sp < 190 ? 2 : 3].push(p.x, p.y, f.x * len, f.y * len);
    }
    const look = [['#6f9cc4', 0.5, 1.7], ['#a9cfe4', 0.75, 2], ['#fff0cc', 0.9, 2.4], ['#ffd06b', 1, 3]];
    ctx.lineCap = 'round';
    bins.forEach((b, i) => {
      if (!b.length) return;
      ctx.beginPath();
      for (let q = 0; q < b.length; q += 4) { ctx.moveTo(b[q] - b[q + 2] / 2, b[q + 1] - b[q + 3] / 2); ctx.lineTo(b[q] + b[q + 2] / 2, b[q + 1] + b[q + 3] / 2); }
      ctx.strokeStyle = look[i][0]; ctx.globalAlpha = look[i][1]; ctx.lineWidth = look[i][2] * Math.min(1.5, k); ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }

  drawTrail(ctx, pts, color, alpha, width = 4) {
    if (pts.length < 2) return;
    ctx.globalAlpha = alpha;
    run(ctx, color, width, [11, 10], (c) => pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))), null);
    ctx.globalAlpha = 1;
  }

  drawBoat(ctx, b, t) {
    const k = CARGO[b.cargo], grow = Math.min(1, b.age * 2.5);
    let scale = this.big * grow, alpha = 1, spin = 0;
    if (b.state === 'docking') { scale *= 1 - b.t; alpha = 1 - b.t * 0.8; }
    if (b.state === 'sinking') { scale *= 1 - b.t * 0.7; alpha = Math.max(0, 1 - b.t); spin = b.t * 5; }
    if (scale <= 0) return;
    ctx.save(); ctx.translate(b.x, b.y); ctx.globalAlpha = alpha;
    const pulse = 88 + (still ? 0 : 6 * Math.sin(t * 3 + b.id));
    ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(this.glow, -pulse * scale, -pulse * scale, pulse * 2 * scale, pulse * 2 * scale);
    ctx.globalCompositeOperation = 'source-over';
    ctx.rotate(b.angle + spin + (still ? 0 : 0.05 * Math.sin(t * 2.2 + b.id * 2))); ctx.scale(scale, scale);
    const hull = (r) => (c) => { c.moveTo(-50 + r, 0); c.quadraticCurveTo(-18, -25 + r, 14, -20 + r); c.quadraticCurveTo(38, -15 + r, 56 - r * 1.6, 0); c.quadraticCurveTo(38, 15 - r, 14, 20 - r); c.quadraticCurveTo(-18, 25 - r, -50 + r, 0); };
    ctx.fillStyle = 'rgba(4,12,26,.45)'; ctx.save(); ctx.translate(3, 6); ctx.beginPath(); hull(0)(ctx); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#5b2a1c'; ctx.beginPath(); hull(0)(ctx); ctx.fill();
    ctx.fillStyle = '#a8562c'; ctx.beginPath(); hull(5)(ctx); ctx.fill();
    run(ctx, '#f5c987', 2, [5, 5], hull(8), null);
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(41, 0, 4.5, 0, TAU); ctx.fill();
    ctx.rotate(-(b.angle + spin));
    ctx.fillStyle = THREAD.cream; ctx.beginPath(); ctx.arc(0, 0, 25, 0, TAU); ctx.fill();
    ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(0, 0, 21.5, 0, TAU); ctx.fill();
    this.upright(ctx, 0, 0, (c) => sign(c, k.id, 14, THREAD.ink));
    for (let i = 0; i < b.lotus; i++) this.upright(ctx, 0, 0, (c) => { c.translate((i - (b.lotus - 1) / 2) * 21, -35); lotus(c, 11, '#ffb3c7'); });
    ctx.restore();
  }

  drawWhirl(ctx, w, t) {
    for (let arm = 0; arm < 5; arm++) {
      ctx.globalAlpha = 0.85;
      run(ctx, arm % 2 ? '#a9cfe4' : '#fff0cc', 3, [10, 11], (c) => {
        for (let i = 0; i <= 26; i++) { const f = i / 26, a = (arm * TAU) / 5 + w.spin * (t * 1.3 - f * 3.4), r = 18 + f * (w.r - 24); c.lineTo(w.x + Math.cos(a) * r, w.y + Math.sin(a) * r); }
      }, null);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#050f1f'; ctx.beginPath(); ctx.arc(w.x, w.y, 24, 0, TAU); ctx.fill();
    run(ctx, THREAD.red, 4, [8, 8], (c) => c.arc(w.x, w.y, 29, 0, TAU), null);
  }

  drawFerry(ctx, f, t) {
    if (f.warn > 0) {
      const on = still || Math.sin(t * 9) > -0.3;
      ctx.globalAlpha = on ? 0.9 : 0.35;
      for (const s of [-1, 1]) run(ctx, '#ff7a5c', 5, [16, 16], (c) => { c.moveTo(f.x + s * 42, 90); c.lineTo(f.x + s * 42, 810); }, null);
      for (let i = 0; i < 6; i++) {
        const y = 160 + ((i * 115 + (still ? 0 : t * 150 * f.dir) + 6900) % 690) * 0.9;
        run(ctx, '#ff7a5c', 7, [], (c) => { c.moveTo(f.x - 18, y - 10 * f.dir); c.lineTo(f.x, y + 10 * f.dir); c.lineTo(f.x + 18, y - 10 * f.dir); }, null);
      }
      ctx.globalAlpha = 1;
      return;
    }
    ctx.save(); ctx.translate(f.x, f.y); if (f.dir < 0) ctx.scale(1, -1);
    const box = (w, h, r) => (c) => c.roundRect(-w / 2, -h / 2, w, h, r);
    ctx.fillStyle = 'rgba(4,12,26,.5)'; ctx.save(); ctx.translate(5, 8); ctx.beginPath(); box(74, 178, 30)(ctx); ctx.fill(); ctx.restore();
    for (const [w, h, r, k] of [[74, 178, 30, '#7d231c'], [62, 164, 25, THREAD.cloth], [44, 104, 8, THREAD.red]]) { ctx.fillStyle = k; ctx.beginPath(); box(w, h, r)(ctx); ctx.fill(); }
    run(ctx, THREAD.blue, 3, [8, 7], box(53, 154, 21), null);
    run(ctx, THREAD.cream, 3, [8, 7], box(34, 94, 4), null);
    ctx.fillStyle = THREAD.ink; ctx.beginPath(); ctx.arc(0, -18, 11, 0, TAU); ctx.fill();
    ctx.fillStyle = THREAD.gold; ctx.beginPath(); ctx.arc(0, -18, 6, 0, TAU); ctx.fill();
    ctx.restore();
  }

  drawGust(ctx, g, t) {
    const live = g.warn <= 0, n = live ? 46 : 16;
    ctx.globalAlpha = live ? 0.75 : 0.45; ctx.lineCap = 'round'; ctx.strokeStyle = '#eaf3f5'; ctx.lineWidth = live ? 3.5 : 2.5; ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = this.x0 + ((i * 397.3) % (this.x1 - this.x0)), sp = live ? 900 : 260;
      let y = (i * 211 + (still ? 0 : t * sp)) % 900; if (g.dir < 0) y = 900 - y;
      ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 8, y + g.dir * 30, x, y + g.dir * (live ? 74 : 40));
    }
    ctx.stroke(); ctx.globalAlpha = 1;
  }

  addThread(x, y, start) { this.thread.push({ x, y, start, t: this.time }); }

  react(e) {
    const at = (b, extra) => this.fx.push({ x: b.x, y: b.y, t: 0, ...extra });
    if (e.type === 'deliver') at(e.boat, { kind: 'burst', color: CARGO[e.boat.cargo].color, text: `+${e.points}`, life: 1.3 });
    if (e.type === 'lotus') at(e.lotus, { kind: 'text', text: '연꽃', life: 1.2 });
    if (e.type === 'lose') { at(e.boat, { kind: 'ripple', color: '#ff7a5c', life: 1.1 }); this.shake = still ? 0 : 0.35; }
  }

  draw(dt, cursor) {
    const { ctx, sim } = this;
    if (!sim || !this.vw) return;
    this.time += dt;
    const t = this.time;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.base, 0, 0);
    this.world(ctx);
    if (this.shake > 0) { this.shake -= dt; ctx.translate(Math.sin(t * 90) * this.shake * 16, Math.cos(t * 77) * this.shake * 16); }
    ctx.save(); ctx.beginPath();
    this.bankPath(ctx, true, 0);
    for (let x = this.x1 + 20; x >= this.x0 - 20; x -= 14) ctx.lineTo(x, bankBottom(x, sim.level.seed));
    ctx.clip();
    this.drawWater(ctx, dt);
    for (const q of sim.quilt.slice(-14)) this.drawTrail(ctx, q.points, CARGO[q.cargo].color, q.home ? 0.42 : 0.16);
    for (const l of sim.lotuses.slice(-24)) {
      const o = still ? 1 : Math.min(1, (sim.time - l.born) * 1.6);
      this.upright(ctx, l.x, l.y, (c) => { c.globalAlpha = 0.72; lotus(c, Math.max(46, l.r) * (0.3 + 0.7 * o), CARGO[l.cargo].color, o); });
    }
    for (const b of sim.boats) if (b.state === 'sail') this.drawTrail(ctx, b.trail, CARGO[b.cargo].color, 0.75);
    for (const w of sim.level.whirls || []) this.drawWhirl(ctx, w, still ? 0 : t);
    for (const e of sim.eddies) {
      ctx.globalAlpha = Math.min(1, e.left);
      for (const [q, dash] of [[1, 15], [0.72, 11], [0.42, 8]]) {
        ctx.lineDashOffset = still ? 0 : -e.spin * t * 170;
        run(ctx, q === 1 ? '#ffd06b' : '#fff0cc', 4, [dash, dash], (c) => c.arc(e.x, e.y, e.r * q, 0, TAU), null);
      }
      ctx.lineDashOffset = 0; ctx.globalAlpha = 1;
    }
    ctx.restore();

    for (const g of sim.level.ghats) {
      const near = sim.boats.some((b) => b.state === 'sail' && b.cargo === g.cargo && Math.hypot(b.x - g.x, b.y - g.y) < 330);
      if (near) run(ctx, CARGO[g.cargo].color, 5, [14, 12], (c) => c.arc(g.x, g.y, T.ghatRadius * (1.22 + (still ? 0 : 0.09 * Math.sin(t * 6))), 0, TAU), null);
    }
    for (const b of sim.boats) this.drawBoat(ctx, b, t);
    if (sim.ferry) this.drawFerry(ctx, sim.ferry, t);
    if (sim.gust) this.drawGust(ctx, sim.gust, t);

    // The player's own thread, freshly pulled.
    this.thread = this.thread.filter((p) => t - p.t < 0.9);
    ctx.lineCap = 'butt';
    for (let i = 1; i < this.thread.length; i++) {
      const p = this.thread[i], q = this.thread[i - 1];
      if (p.start) continue;
      ctx.globalAlpha = 1 - (t - p.t) / 0.9; ctx.strokeStyle = '#ffe2a0'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    this.drawFx(ctx, dt);
    if (cursor) this.drawNeedle(ctx, cursor);
  }

  drawFx(ctx, dt) {
    this.fx = this.fx.filter((f) => (f.t += dt) < f.life);
    for (const f of this.fx) {
      const u = f.t / f.life;
      ctx.globalAlpha = 1 - u * u;
      if (f.kind === 'burst') for (let i = 0; i < 14; i++) {
        const a = (i * TAU) / 14, r0 = 40 + u * 70;
        run(ctx, i % 2 ? THREAD.cream : f.color, 6, [], (c) => { c.moveTo(f.x + Math.cos(a) * r0, f.y + Math.sin(a) * r0); c.lineTo(f.x + Math.cos(a) * (r0 + 24 * (1 - u)), f.y + Math.sin(a) * (r0 + 24 * (1 - u))); }, null);
      }
      if (f.kind === 'ripple') for (const r of [30, 60, 95]) run(ctx, f.color, 5, [12, 12], (c) => c.arc(f.x, f.y, r * (0.5 + u), 0, TAU), null);
      if (f.text) this.upright(ctx, Math.min(f.x, WORLD.w - 80), this.portrait ? Math.max(130, Math.min(770, f.y)) : Math.max(205, f.y), (c) => {
        c.font = `700 ${40 * Math.min(1.5, this.big * 1.1)}px Atma, KoreanUI`; c.textAlign = 'center';
        c.lineWidth = 9; c.lineJoin = 'round'; c.strokeStyle = THREAD.riverDeep; c.fillStyle = THREAD.cream;
        c.strokeText(f.text, 0, -62 - u * 34); c.fillText(f.text, 0, -62 - u * 34);
      });
      ctx.globalAlpha = 1;
    }
  }

  drawNeedle(ctx, p) {
    this.upright(ctx, p.x, p.y, (c) => {
      const k = this.big; c.scale(k, k); c.rotate(-0.7);
      c.fillStyle = p.down ? '#ffe2a0' : '#f4f1ea'; c.strokeStyle = THREAD.ink; c.lineWidth = 2;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(58, -4); c.quadraticCurveTo(70, 0, 58, 4); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(55, 0, 6, 1.6, 0, 0, TAU); c.fillStyle = THREAD.ink; c.fill();
    });
  }
}
