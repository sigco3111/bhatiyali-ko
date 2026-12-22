import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/levels.js';
import { TICK, TUNE } from '../src/config.js';
import { Sim } from '../src/sim.js';
import { Bot } from '../src/bot.js';
import { waterDistance } from '../src/terrain.js';

const run = (sim, limit, each) => { while (sim.status === 'play' && sim.time < limit) { each?.(); sim.step(); } return sim; };

test('a river left alone loses the first level', () => {
  assert.equal(run(new Sim(LEVELS[0], 1), 200).status, 'lost');
});

test('the first level can be won using strokes only', () => {
  const sim = new Sim(LEVELS[0], 1), bot = new Bot(sim);
  run(sim, 200, () => bot.step());
  assert.equal(sim.status, 'won');
  assert.equal(sim.delivered + sim.lost, LEVELS[0].boats);
});

test('the same seed and strokes give the same run', () => {
  const play = () => { const s = new Sim(LEVELS[4], 9), b = new Bot(s); run(s, 25, () => b.step()); return [s.score, s.boats.map((q) => q.x)]; };
  assert.deepEqual(play(), play());
});

test('currents stay finite and never enter an island', () => {
  const sim = new Sim(LEVELS[1], 2);
  for (let i = 0; i < 300; i++) { sim.stroke(500, 450, 1000, 450); sim.step(); }
  assert.ok(sim.fluid.u.every(Number.isFinite) && sim.fluid.v.every(Number.isFinite));
  sim.fluid.solid.forEach((s, k) => { if (s) assert.equal(sim.fluid.u[k], 0); });
});

// One quick finger circle around the first boat once it is well on the river.
function circleBoat(sim, radius, seconds, dir = 1) {
  let a = 0, c = null, last = null;
  return () => {
    const b = sim.boats[0];
    if (!b || b.x < 250 || a > Math.PI * 2.3) return;
    c ??= { x: b.x + b.vx * seconds * 0.5, y: b.y };
    const p = { x: c.x + Math.cos(a) * radius, y: c.y + Math.sin(a * dir) * radius };
    if (last) sim.stroke(last.x, last.y, p.x, p.y);
    last = p; a += (Math.PI * 2 * TICK) / seconds;
  };
}

test('one drawn circle makes an eddy, and the boat inside blooms a lotus', () => {
  for (const radius of [55, 75, 100]) for (const seconds of [0.5, 0.9]) for (const dir of [1, -1]) {
    const sim = new Sim(LEVELS[1], 4);
    run(sim, 14, circleBoat(sim, radius, seconds, dir));
    assert.ok(sim.events.some((e) => e.type === 'eddy'), `eddy ${radius} ${seconds} ${dir}`);
    assert.ok(sim.lotuses.length >= 1, `lotus ${radius} ${seconds} ${dir}`);
  }
});

test('every ghat and spawn lane is in open water', () => {
  for (const l of LEVELS) {
    for (const g of l.ghats) assert.ok(waterDistance(l, g.x, g.y) > TUNE.boatRadius, `${l.name} ${g.x}`);
    for (let y = 200; y <= 700; y += 20) assert.ok(waterDistance(l, 0, y) > TUNE.boatRadius);
  }
});
