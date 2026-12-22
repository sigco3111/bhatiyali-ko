// A simple river spirit. It plays the title screen and proves in tests that
// every level can be finished. It only uses stroke(), exactly like a player.
import { TUNE as T, TICK } from './config.js';
import { waterDistance } from './terrain.js';

export class Bot {
  constructor(sim, { reach = 150, speed = 620, rest = 0.12, flair = 0.93 } = {}) {
    Object.assign(this, { sim, reach, speed, rest, flair });
    this.pen = null;
    this.tip = null; // where the needle is, for the renderer
    this.wait = 0.5;
  }

  // Direction towards the ghat, bent around islands and whirlpools.
  heading(b) {
    const { level } = this.sim;
    const g = level.ghats.find((q) => q.cargo === b.cargo);
    const want = Math.atan2(g.y - b.y, g.x - b.x);
    const dist = Math.hypot(g.x - b.x, g.y - b.y);
    let best = want, bestCost = Infinity;
    for (let k = 0; k < 24; k++) {
      const a = want + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 12);
      let cost = Math.abs(k / 2) * 0.12;
      for (let s = 40; s <= Math.min(200, dist); s += 32) {
        const x = b.x + Math.cos(a) * s, y = b.y + Math.sin(a) * s;
        if (waterDistance(level, x, y) < 40) cost += 2;
        for (const w of level.whirls || []) if (Math.hypot(x - w.x, y - w.y) < 95) cost += 3;
        const f = this.sim.ferry;
        if (f && Math.abs(x - f.x) < 95) cost += 3;
      }
      if (cost < bestCost) { bestCost = cost; best = a; }
    }
    return best;
  }

  urgency(b) {
    const g = this.sim.level.ghats.find((q) => q.cargo === b.cargo);
    const left = g.x - b.x;
    let u = 1000 - left + Math.abs(g.y - b.y) * 0.9;
    if (left > 900) u -= 600;
    for (const w of this.sim.level.whirls || []) if (Math.hypot(b.x - w.x, b.y - w.y) < w.r + 40) u += 1500;
    if (this.sim.ferry && Math.abs(b.x - this.sim.ferry.x) < 170) u += 1200;
    // Already heading home on its own: leave it alone.
    const d = Math.hypot(g.x - b.x, g.y - b.y), v = Math.hypot(b.vx, b.vy) || 1;
    const aim = ((g.x - b.x) * b.vx + (g.y - b.y) * b.vy) / (d * v);
    if (aim > 0.97) u -= 900;
    return u;
  }

  // With a full tide and a calm boat, draw a circle around it for a lotus.
  swirl() {
    const { sim } = this;
    if (sim.eddies.length || sim.ferry || sim.gust) return false;
    const calm = (b) => b.state === 'sail' && !b.lotus && b.x > 240 && b.x < 950
      && waterDistance(sim.level, b.x, b.y) > 130
      && !(sim.level.whirls || []).some((w) => Math.hypot(w.x - b.x, w.y - b.y) < w.r + 130);
    const b = sim.boats.find(calm);
    if (!b) return false;
    const radius = 68, turn = b.y < 450 ? 1 : -1;
    this.pen = { x: b.x + b.vx * 0.35, y: b.y - radius * turn, a: 0, left: radius * 6.9, radius, turn };
    return true;
  }

  step() {
    const { sim } = this;
    if (this.pen) {
      const p = this.pen, d = this.speed * TICK;
      if (p.turn) p.a += (d / p.radius) * p.turn;
      const nx = p.x + Math.cos(p.a) * d, ny = p.y + Math.sin(p.a) * d;
      sim.stroke(p.x, p.y, nx, ny);
      p.x = nx; p.y = ny; p.left -= d;
      this.tip = { x: nx, y: ny, down: p.left > 0 };
      if (p.left <= 0) { this.pen = null; this.wait = this.rest; }
      return;
    }
    if ((this.wait -= TICK) > 0 || sim.tide < 0.14) return;
    if (sim.tide > this.flair && this.swirl()) return;
    let pick = null, top = -Infinity;
    for (const b of sim.boats) {
      if (b.state !== 'sail' || b.x < 40) continue;
      const u = this.urgency(b);
      if (u > top) { top = u; pick = b; }
    }
    if (!pick) return;
    const a = this.heading(pick);
    this.pen = { x: pick.x - Math.cos(a) * 45, y: pick.y - Math.sin(a) * 45, a, left: this.reach };
  }
}
