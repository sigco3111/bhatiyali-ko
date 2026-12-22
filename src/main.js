// Screens, input and the fixed-timestep loop.
import { TICK, CARGO, WORLD } from './config.js';
import { LEVELS } from './levels.js';
import { Sim } from './sim.js';
import { Bot } from './bot.js';
import { Renderer } from './render.js';
import { Sound } from './audio.js';
import { drawQuilt } from './quilt.js';
import { sign, lotus, THREAD } from './stitch.js';

const $ = (id) => document.getElementById(id);
const canvas = $('river');
const view = new Renderer(canvas), sound = new Sound();
const best = LEVELS.map(() => ({ stars: 0, score: 0 })); // kept for this visit

let screen = 'title', index = 0, sim, bot = null, acc = 0, lastFrame = 0, hintTimer = 0, endTimer = 0, drawn = false;
const pen = { x: 800, y: 450, down: false, shown: false, active: 0 };
const keys = new Set();
let usingKeys = false; // only move focus for people navigating by keyboard
addEventListener('keydown', () => { usingKeys = true; }, true);
addEventListener('pointerdown', () => { usingKeys = false; }, true);

function show(name) {
  screen = name;
  document.body.dataset.screen = name;
  for (const id of ['title', 'help', 'paused', 'result']) $(id).hidden = id !== name;
  pen.down = false; keys.clear();
  const focus = { title: 'play', help: 'closehelp', paused: 'resume', result: 'next' }[name];
  if (focus && usingKeys) $(focus).focus({ preventScroll: true });
}

function attract() {
  sim = new Sim(LEVELS[4], 3); bot = new Bot(sim, { flair: 0.6 }); view.setSim(sim);
}

function begin(i, seed = (Math.random() * 1e9) | 0) {
  index = i; bot = null; acc = 0; endTimer = 0; drawn = false;
  sim = new Sim(LEVELS[i], seed);
  view.setSim(sim);
  pen.shown = false;
  $('hint').textContent = LEVELS[i].hint; $('hint').classList.remove('off'); hintTimer = 9;
  show('play'); updateHud(true);
}

let hudKey = '';
function updateHud(force) {
  const total = sim.level.boats, done = sim.delivered + sim.lost;
  const key = [sim.lives, sim.score, done, sim.combo].join();
  if (force || key !== hudKey) {
    hudKey = key;
    $('lanterns').innerHTML = [0, 1, 2].map((i) => `<i class="${i < sim.lives ? '' : 'out'}"></i>`).join('');
    $('lanterns').setAttribute('aria-label', `남은 등불 ${sim.lives}개`);
    $('score').textContent = sim.score;
    $('progress').textContent = (Number.isFinite(total) ? `배 ${done}/${total}척` : `도착 ${sim.delivered}척`) + (sim.combo > 1 ? `  x${sim.combo}` : '');
  }
  $('tide').firstElementChild.style.transform = `scaleX(${sim.tide.toFixed(3)})`;
  $('tide').classList.toggle('low', sim.tide < 0.22);
}

function finish() {
  const won = sim.status === 'won', b = best[index], stars = sim.stars(), record = sim.score > b.score;
  b.stars = Math.max(b.stars, stars); b.score = Math.max(b.score, sim.score);
  $('verdict').textContent = sim.level.endless ? '이번에는 몬순을 이기지 못했어요' : won ? ['', '마침내 도착했어요', '물길이 순조로웠어요', '등불배가 모두 도착했어요'][stars] : '등불이 모두 꺼졌어요';
  drawQuilt($('quilt'), sim);
  const n = sim.lotuses.length;
  $('tally').textContent = `${sim.score}점${record && sim.score ? ' (최고 기록)' : ''} · 배 ${sim.delivered}척 도착 · 연꽃 ${n}송이`;
  $('next').textContent = won && index < LEVELS.length - 1 ? '다음 강' : '다시 도전';
  $('replay').hidden = !won;
  buildLevels(); show('result');
}

function buildLevels() {
  const next = Math.max(0, best.findIndex((b, i) => !b.stars && !LEVELS[i].endless));
  $('play').onclick = () => { sound.start(); sound.play({ type: 'tap' }); begin(next); };
  $('levels').replaceChildren(...LEVELS.map((l, i) => {
    const b = document.createElement('button'), s = document.createElement('i');
    s.textContent = l.endless ? (best[i].score || '') : '\u25C6'.repeat(best[i].stars);
    b.append(l.name, s);
    if (i === next) b.setAttribute('aria-current', 'true');
    b.onclick = () => { sound.start(); sound.play({ type: 'tap' }); begin(i); };
    return b;
  }));
}

function buildRules() {
  const rows = [
    ['물 위를 쓸어 보세요. 손가락이 지나간 방향으로 물이 흐르며 배를 밀어요.', (c) => { c.strokeStyle = '#2b5f94'; c.lineWidth = 4; c.lineCap = 'round'; for (const y of [-11, 0, 11]) { c.beginPath(); c.moveTo(-16, y + 4); c.quadraticCurveTo(-4, y - 9, 6, y); c.quadraticCurveTo(12, y + 5, 17, y - 2); c.stroke(); } }],
    ['배와 같은 문양이 있는 선착장으로 보내세요. 배 세 척을 잃으면 등불이 모두 꺼져요.', (c) => { c.fillStyle = CARGO[0].color; c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fill(); sign(c, 'sun', 13, THREAD.ink); }],
    ['배 주위에 원을 그리세요. 한 바퀴를 돌면 연꽃이 피고, 배 도착 시 150점을 더 받아요.', (c) => lotus(c, 21, '#d4577f')],
    ['배를 연달아 빠르게 데려오면 점수 배율이 올라가요.', (c) => { c.font = '700 27px Atma'; c.textAlign = 'center'; c.fillStyle = THREAD.red; c.fillText('x5', 0, 9); }],
  ];
  $('rules').replaceChildren(...rows.map(([text, draw]) => {
    const li = document.createElement('li'), c = document.createElement('canvas'), p = document.createElement('span');
    c.width = c.height = 138; c.setAttribute('aria-hidden', 'true');
    const g = c.getContext('2d'); g.setTransform(3, 0, 0, 3, 69, 69); draw(g);
    p.textContent = text; li.append(c, p); return li;
  }));
}

function setMuted(m) { sound.setMuted(m); for (const id of ['sound', 'sound2']) $(id).textContent = m ? '소리 꺼짐' : '소리 켜짐'; }

function movePen(x, y, draw) {
  x = Math.max(view.x0, Math.min(view.x1, x)); y = Math.max(40, Math.min(WORLD.h - 40, y));
  if (draw && Math.hypot(x - pen.x, y - pen.y) > 2) {
    sim.stroke(pen.x, pen.y, x, y);
    view.addThread(x, y); pen.active = 0.12;
    if (!drawn) { drawn = true; hintTimer = Math.min(hintTimer, 2.5); }
  }
  pen.x = x; pen.y = y;
}

const point = (e) => { const r = canvas.getBoundingClientRect(); return view.toWorld(e.clientX - r.left, e.clientY - r.top); };
let activePointer = null;
canvas.addEventListener('pointerdown', (e) => {
  if (screen !== 'play' || activePointer !== null) return;
  activePointer = e.pointerId; canvas.setPointerCapture?.(e.pointerId);
  const p = point(e); pen.x = p.x; pen.y = p.y; pen.down = true; pen.shown = e.pointerType !== 'touch';
  view.addThread(p.x, p.y, true); e.preventDefault();
});
canvas.addEventListener('pointermove', (e) => {
  if (screen !== 'play' || (activePointer !== null && e.pointerId !== activePointer)) return;
  pen.shown = e.pointerType !== 'touch';
  const p = point(e); movePen(p.x, p.y, pen.down);
});
const release = (e) => { if (e.pointerId === activePointer) { activePointer = null; pen.down = false; } };
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

const DIR = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') return setMuted(!sound.muted);
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (screen === 'play') show('paused'); else if (screen === 'paused') show('play'); else if (screen === 'help') show('title');
    return;
  }
  if (screen !== 'play') return;
  if (e.code === 'KeyR') return begin(index);
  if (DIR[e.code] || e.code === 'Space') { e.preventDefault(); if (e.code === 'Space' && !keys.has('Space')) view.addThread(pen.x, pen.y, true); keys.add(e.code); pen.shown = true; }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); pen.down = false; activePointer = null; });
document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'play') show('paused'); });
addEventListener('resize', () => view.resize());

function keyPen(dt) {
  let ax = 0, ay = 0;
  for (const k of keys) if (DIR[k]) { ax += DIR[k][0]; ay += DIR[k][1]; }
  if (!ax && !ay) return;
  const d = (620 * dt) / Math.hypot(ax, ay);
  const wx = view.portrait ? ay : ax, wy = view.portrait ? ax : ay; // screen to river axes
  movePen(pen.x + wx * d, pen.y + wy * d, keys.has('Space'));
}

function tick() {
  if (bot) { if (bot.pen) view.addThread(bot.pen.x, bot.pen.y, bot.pen.left > bot.reach - 1); bot.step(); } else keyPen(TICK);
  sim.step();
  for (const e of sim.events) { view.react(e); if (screen === 'play') sound.play(e); }
  sim.events.length = 0;
}

function update(dt) {
  const running = screen === 'play' || screen === 'title';
  if (!running) return;
  acc = Math.min(acc + dt, 0.1);
  while (acc >= TICK) { tick(); acc -= TICK; }
  if (screen === 'title') { if (sim.status !== 'play') attract(); return; }
  updateHud();
  if (hintTimer > 0 && (hintTimer -= dt) <= 0) $('hint').classList.add('off');
  if (sim.status !== 'play' && (endTimer += dt) > 1.3) finish();
}

function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000 || 0);
  lastFrame = now;
  if (!window.__manual) {
    if (lastFrame && !document.hidden) view.watchPace(dt * 1000);
    update(dt);
    pen.active = Math.max(0, pen.active - dt);
    sound.draw(screen === 'play' && pen.active > 0, pen.y / WORLD.h);
    view.draw(screen === 'play' || screen === 'title' ? dt : 0, screen === 'play' && pen.shown ? { ...pen, down: pen.down || keys.has('Space') } : null);
  }
  requestAnimationFrame(frame);
}

$('how').onclick = () => { buildRules(); show('help'); };
$('closehelp').onclick = () => show('title');
$('pause').onclick = () => show('paused');
$('resume').onclick = () => show('play');
$('again').onclick = $('replay').onclick = () => begin(index);
$('home').onclick = $('home2').onclick = () => { attract(); show('title'); };
$('next').onclick = () => begin(sim.status === 'won' && index < LEVELS.length - 1 ? index + 1 : index);
$('sound').onclick = $('sound2').onclick = () => setMuted(!sound.muted);
$('save').onclick = () => $('quilt').toBlob((blob) => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'my-kantha.png'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});

// Hooks for automated play tests.
window.render_game_to_text = () => JSON.stringify({
  screen, level: sim.level.name, status: sim.status, lives: sim.lives, score: sim.score, delivered: sim.delivered, lost: sim.lost,
  tide: +sim.tide.toFixed(2), lotuses: sim.lotuses.length, axes: 'world 1600x900, x downstream, y across',
  boats: sim.boats.map((b) => ({ cargo: CARGO[b.cargo].id, x: Math.round(b.x), y: Math.round(b.y), state: b.state })),
});
window.advanceTime = (ms) => { for (let t = 0.5; t < ms; t += 1000 * TICK) update(TICK); view.draw(Math.min(ms / 1000, 0.05), screen === 'play' && bot ? bot.tip : null); };
window.__game = { get sim() { return sim; }, pen: () => bot?.pen, begin, view, sound, autoplay(options = {}) { bot = options && new Bot(sim, options); } };

attract(); buildLevels(); show('title');
document.fonts?.ready.then(() => view.resize());
requestAnimationFrame(frame);
