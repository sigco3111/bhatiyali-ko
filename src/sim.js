// Game rules only: no canvas, DOM or audio. Runs the same in Node for tests.
import { WORLD, TICK, TUNE as T } from './config.js';
import { Fluid } from './fluid.js';
import { waterDistance, pushOut } from './terrain.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const crosses = (a, b, c, d) => {
  const s = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0;
};

// Area and centre of the closed polygon pts[from..].
function loopShape(pts, from) {
  let area = 0, x = 0, y = 0;
  const n = pts.length - from;
  for (let q = from; q < pts.length; q++) {
    const a = pts[q], c = q + 1 < pts.length ? pts[q + 1] : pts[from];
    area += a.x * c.y - c.x * a.y;
    x += a.x; y += a.y;
  }
  return { area: area / 2, x: x / n, y: y / n };
}

export class Sim {
  constructor(level, seed = 1) {
    this.level = level;
    this.random = rng(seed);
    this.fluid = new Fluid((x, y) => waterDistance(level, x, y) <= 0);
    this.fluid.setBase(level.base);
    this.boats = [];
    this.quilt = []; // finished paths, drawn as the player's kantha
    this.lotuses = [];
    this.events = [];
    this.strokes = [];
    this.ink = []; // the last moments of drawing, checked for closed circles
    this.eddies = [];
    this.time = 0;
    this.tide = 1;
    this.lives = T.lives;
    this.score = 0;
    this.delivered = 0;
    this.lost = 0;
    this.spawned = 0;
    this.combo = 0;
    this.comboLeft = 0;
    this.status = 'play';
    this.nextSpawn = 0.6;
    this.bag = [];
    this.lastLane = 0.5;
    this.nextId = 1;
    this.ferry = null;
    this.nextFerry = level.ferry ? level.ferry.first : Infinity;
    this.gust = null;
    this.nextGust = level.gust ? level.gust.first : Infinity;
  }

  emit(type, data = {}) { this.events.push({ type, ...data }); }

  // Queue a drawn segment. It takes effect on the next tick.
  stroke(x0, y0, x1, y1) { this.strokes.push([x0, y0, x1, y1]); }

  drawCargo() {
    if (!this.bag.length) {
      this.bag = this.level.ghats.map((g) => g.cargo);
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
    }
    return this.bag.pop();
  }

  spawn() {
    // Keep consecutive boats in different lanes so they never overlap on entry.
    let lane = this.random();
    if (Math.abs(lane - this.lastLane) < 0.25) lane = (lane + 0.45) % 1;
    this.lastLane = lane;
    const boat = {
      id: this.nextId++, cargo: this.drawCargo(), x: -30, y: 200 + lane * 500,
      vx: this.level.base, vy: 0, angle: 0, state: 'sail', t: 0, age: 0,
      lotus: 0, trail: [], loopFrom: 0,
    };
    boat.trail.push({ x: boat.x, y: boat.y });
    this.boats.push(boat);
    this.spawned++;
    this.emit('spawn', { boat });
  }

  interval() {
    if (!this.level.endless) return this.level.every;
    return Math.max(2.5, this.level.every - this.time * 0.018);
  }

  // Water plus whirlpools: what a floating thing feels at a point.
  flowAt(x, y) {
    const o = this.fluid.sample(x, y);
    for (const w of this.level.whirls || []) {
      const dx = x - w.x, dy = y - w.y, d = Math.hypot(dx, dy) || 1;
      if (d > w.r) continue;
      const f = 1 - d / w.r;
      const swirl = 150 * Math.sqrt(f) * w.spin, pull = 46 * f + 10;
      o.x += (-dy / d) * swirl - (dx / d) * pull;
      o.y += (dx / d) * swirl - (dy / d) * pull;
    }
    for (const e of this.eddies) {
      const dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy) || 1;
      if (d > e.r * 1.5) continue;
      // Inside the ring the eddy takes over, and holds things near 0.8 r.
      const hold = Math.min(1, e.left * 1.5) * Math.min(1, (e.r * 1.5 - d) / (e.r * 0.4));
      const swirl = T.eddySpeed * e.spin, pull = (d - e.r * 0.6) * 5;
      o.x += ((-dy / d) * swirl - (dx / d) * pull + this.level.base * 0.5 - o.x) * hold;
      o.y += ((dx / d) * swirl - (dy / d) * pull - o.y) * hold;
    }
    return o;
  }

  updateEddies(dt) {
    for (const e of this.eddies) { e.left -= dt; e.x += this.level.base * 0.5 * dt; }
    this.eddies = this.eddies.filter((e) => e.left > 0 && waterDistance(this.level, e.x, e.y) > 20);
    while (this.ink.length && this.time - this.ink[0].t > 1.8) this.ink.shift();
  }

  // Did this segment close a circle in the player's own line?
  traceInk(x0, y0, x1, y1) {
    const { ink } = this, last = ink[ink.length - 1];
    if (last && Math.hypot(last.x - x0, last.y - y0) > 30) ink.length = 0;
    if (!ink.length) ink.push({ x: x0, y: y0, t: this.time });
    const from = ink[ink.length - 1], p = { x: x1, y: y1, t: this.time };
    if (Math.hypot(p.x - from.x, p.y - from.y) < 8) return;
    ink.push(p);
    for (let i = ink.length - 5; i >= 0; i--) {
      if (!crosses(from, p, ink[i], ink[i + 1])) continue;
      const loop = loopShape(ink, i + 1), r = Math.sqrt(Math.abs(loop.area) / Math.PI);
      if (r < T.eddyMin * 0.55) return;
      ink.length = 0;
      const eddy = { x: loop.x, y: loop.y, r: Math.max(T.eddyMin, Math.min(T.eddyMax, r * 1.15)), spin: Math.sign(loop.area), left: T.eddyLife };
      this.eddies.push(eddy);
      if (this.eddies.length > 2) this.eddies.shift();
      this.emit('eddy', { eddy });
      return;
    }
  }

  step() {
    const dt = TICK;
    if (this.status !== 'play') { this.fluid.step(dt, T.currentDecay); return; }
    this.time += dt;
    this.applyStrokes(dt);
    this.updateEddies(dt);
    this.updateFerry(dt);
    this.updateGust(dt);
    this.fluid.step(dt, T.currentDecay);
    this.nextSpawn -= dt;
    if (this.nextSpawn <= 0 && this.spawned < this.level.boats) {
      this.spawn();
      this.nextSpawn = this.interval();
    }
    if (this.comboLeft > 0 && (this.comboLeft -= dt) <= 0) this.combo = 0;
    for (const b of this.boats) this.updateBoat(b, dt);
    this.separateBoats();
    this.boats = this.boats.filter((b) => b.state !== 'done');
    if (this.lives <= 0) this.finish('lost');
    else if (this.spawned >= this.level.boats && !this.boats.length) this.finish('won');
  }

  finish(status) {
    this.status = status;
    for (const b of this.boats) this.quilt.push({ cargo: b.cargo, points: b.trail, home: false });
    this.emit(status);
  }

  stars() { return this.status !== 'won' ? 0 : Math.max(1, 3 - this.lost); }

  applyStrokes(dt) {
    const busy = this.strokes.length > 0;
    for (const [x0, y0, x1, y1] of this.strokes) {
      const len = Math.hypot(x1 - x0, y1 - y0);
      if (len < 0.5) continue;
      if (this.tide > 0.02) this.traceInk(x0, y0, x1, y1);
      const power = this.tide > 0.02 ? 1 : 0.18; // an empty tide still nudges
      this.tide = Math.max(0, this.tide - len * T.strokeCost);
      const v = T.strokeSpeed * power;
      const amount = Math.min(0.85, 0.25 + len / 60);
      this.fluid.drag(x0, y0, x1, y1, ((x1 - x0) / len) * v, ((y1 - y0) / len) * v, T.strokeRadius, amount);
    }
    this.strokes.length = 0;
    this.tide = Math.min(1, this.tide + (busy ? T.tideRegenBusy : T.tideRegen) * dt);
  }

  updateFerry(dt) {
    const cfg = this.level.ferry;
    if (!cfg) return;
    if (!this.ferry && this.time >= this.nextFerry - T.ferryWarn) {
      const dir = this.random() < 0.5 ? 1 : -1;
      this.ferry = { x: cfg.x, y: dir > 0 ? -110 : WORLD.h + 110, dir, warn: T.ferryWarn };
      this.emit('ferryWarn');
    }
    const f = this.ferry;
    if (!f) return;
    if (f.warn > 0) { f.warn -= dt; return; }
    f.y += f.dir * T.ferrySpeed * dt;
    this.fluid.drag(f.x, f.y, f.x, f.y + f.dir * 40, 0, f.dir * T.ferrySpeed * 0.7, 36, 0.12);
    for (const b of this.boats) {
      if (b.state === 'sail' && Math.abs(b.x - f.x) < 34 + T.boatRadius * 0.7 && Math.abs(b.y - f.y) < 84 + T.boatRadius * 0.7) {
        this.lose(b, 'ferry');
      }
    }
    if (f.y < -160 || f.y > WORLD.h + 160) {
      this.ferry = null;
      this.nextFerry = this.time + cfg.every;
    }
  }

  updateGust(dt) {
    const cfg = this.level.gust;
    if (!cfg) return;
    if (!this.gust && this.time >= this.nextGust - T.gustWarn) {
      this.gust = { dir: this.random() < 0.5 ? 1 : -1, warn: T.gustWarn, left: T.gustTime };
      this.emit('gustWarn');
    }
    const g = this.gust;
    if (!g) return;
    if (g.warn > 0) { if ((g.warn -= dt) <= 0) this.emit('gust'); return; }
    if ((g.left -= dt) <= 0) { this.gust = null; this.nextGust = this.time + cfg.every; }
  }

  lose(b, why) {
    b.state = 'sinking';
    b.t = 0;
    this.lives--;
    this.lost++;
    this.combo = 0;
    this.quilt.push({ cargo: b.cargo, points: b.trail, home: false });
    this.emit('lose', { boat: b, why });
  }

  updateBoat(b, dt) {
    b.t += dt;
    b.age += dt;
    if (b.state === 'docking') {
      b.x += (b.ghat.x - b.x) * 6 * dt;
      b.y += (b.ghat.y - b.y) * 6 * dt;
      if (b.t > 0.7) b.state = 'done';
      return;
    }
    if (b.state === 'sinking') { if (b.t > 0.9) b.state = 'done'; return; }

    const w = this.flowAt(b.x, b.y);
    let tx = w.x, ty = w.y;
    if (this.gust && this.gust.warn <= 0) ty += this.gust.dir * T.gustPush;
    const ghat = this.level.ghats.find((g) => g.cargo === b.cargo);
    const gx = ghat.x - b.x, gy = ghat.y - b.y, gd = Math.hypot(gx, gy);
    if (gd < T.ghatRadius * 1.8) { tx += (gx / gd) * 45; ty += (gy / gd) * 45; }
    const k = 1 - Math.exp(-T.boatGrip * dt);
    b.vx += (tx - b.vx) * k;
    b.vy += (ty - b.vy) * k;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < -30) { b.x = -30; b.vx = Math.max(b.vx, 0); }
    pushOut(this.level, b, T.boatRadius * 0.8);
    if (Math.hypot(b.vx, b.vy) > 12) {
      let d = Math.atan2(b.vy, b.vx) - b.angle;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      b.angle += d * (1 - Math.exp(-5 * dt));
    }
    this.extendTrail(b);

    if (gd < T.ghatRadius) return this.deliver(b, ghat);
    for (const wh of this.level.whirls || [])
      if (Math.hypot(b.x - wh.x, b.y - wh.y) < 26) return this.lose(b, 'whirl');
    if (b.x > WORLD.w + 40) this.lose(b, 'sea');
  }

  extendTrail(b) {
    const last = b.trail[b.trail.length - 1];
    if (Math.hypot(b.x - last.x, b.y - last.y) < 14) return;
    const p = { x: b.x, y: b.y };
    b.trail.push(p);
    if (b.lotus >= T.lotusMax) return;
    const n = b.trail.length;
    for (let i = n - 8; i >= b.loopFrom; i--) {
      if (!crosses(last, p, b.trail[i], b.trail[i + 1])) continue;
      const loop = loopShape(b.trail, i + 1), area = Math.abs(loop.area);
      b.loopFrom = n - 1; // each loop counts once
      if (area < T.lotusArea) return;
      b.lotus++;
      const lotus = { x: loop.x, y: loop.y, cargo: b.cargo, r: Math.min(64, Math.sqrt(area / Math.PI) * 0.8), born: this.time };
      this.lotuses.push(lotus);
      this.emit('lotus', { boat: b, lotus });
      return;
    }
  }

  deliver(b, ghat) {
    b.state = 'docking';
    b.t = 0;
    b.ghat = ghat;
    this.delivered++;
    this.combo = Math.min(5, this.combo + 1);
    this.comboLeft = T.comboWindow;
    const points = (100 + b.lotus * 150) * this.combo;
    this.score += points;
    this.quilt.push({ cargo: b.cargo, points: b.trail, home: true });
    this.emit('deliver', { boat: b, points, combo: this.combo });
  }

  separateBoats() {
    const min = T.boatRadius * 1.8;
    for (let i = 0; i < this.boats.length; i++) {
      const a = this.boats[i];
      if (a.state !== 'sail') continue;
      for (let j = i + 1; j < this.boats.length; j++) {
        const b = this.boats[j];
        if (b.state !== 'sail') continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        if (d >= min) continue;
        const push = (min - d) / 2, nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          a.vx += nx * rel * 0.8; a.vy += ny * rel * 0.8;
          b.vx -= nx * rel * 0.8; b.vy -= ny * rel * 0.8;
          if (rel < -30) this.emit('bump');
        }
      }
    }
  }
}
