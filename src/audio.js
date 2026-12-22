// All sound is synthesised in the browser: a dotara-like pluck, a drone, a
// low drum, and a flute that sings while the player draws. The tune is made
// up on the spot from short phrases and quotes no existing song.
const SCALE = [0, 2, 4, 5, 7, 9, 10]; // major with a flat seventh
const hz = (deg) => 146.83 * 2 ** ((SCALE[((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7)) / 12);
const PHRASES = [
  [4, null, 5, 6, 5, null, 4, 2], [7, null, null, 6, 5, 4, null, null], [2, 3, 4, null, 2, 1, 0, null],
  [0, null, 2, 4, 5, null, 4, null], [4, 5, 7, null, 8, 7, 6, 5], [4, null, 2, null, 1, 0, null, null],
];

export class Sound {
  constructor() { this.muted = false; this.ctx = null; this.step = 0; this.plucks = new Map(); }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    this.master = gain(this.muted ? 0 : 0.8, ctx.destination);
    this.out = this.master;
    const comp = ctx.createDynamicsCompressor(); comp.connect(this.master);
    this.music = gain(0.5, comp); this.sfx = gain(0.75, comp);
    const delay = ctx.createDelay(1), fb = gain(0.32, delay), wet = gain(0.22, comp);
    delay.delayTime.value = 0.36; delay.connect(fb); delay.connect(wet); this.echo = delay;

    // Drone
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; lp.connect(gain(0.05, this.music));
    for (const f of [hz(0) / 2, hz(4) / 2, hz(0) * 1.003]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); }
    // Water
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = noise;
    const n = ctx.createBufferSource(); n.buffer = noise; n.loop = true;
    this.waterTone = ctx.createBiquadFilter(); this.waterTone.type = 'bandpass'; this.waterTone.frequency.value = 420; this.waterTone.Q.value = 0.6;
    this.water = gain(0.035, comp); n.connect(this.waterTone).connect(this.water); n.start();
    // Flute
    this.flute = ctx.createOscillator(); this.flute.type = 'triangle'; this.flute.frequency.value = hz(7);
    const vib = ctx.createOscillator(), depth = gain(5, this.flute.frequency); vib.frequency.value = 5.2; vib.connect(depth); vib.start();
    this.fluteGain = gain(0, this.sfx); this.fluteGain.connect(delay); this.flute.connect(this.fluteGain); this.flute.start();

    this.next = ctx.currentTime + 0.15;
    setInterval(() => this.schedule(), 60);
    document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend() : ctx.resume()));
  }

  setMuted(m) { this.muted = m; if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.04); }

  // Karplus-Strong string, rendered once per pitch.
  pluckBuffer(f) {
    const key = Math.round(f * 10);
    if (this.plucks.has(key)) return this.plucks.get(key);
    const sr = this.ctx.sampleRate, buf = this.ctx.createBuffer(1, sr * 1.4, sr), d = buf.getChannelData(0), n = Math.round(sr / f);
    const ring = Float32Array.from({ length: n }, () => Math.random() * 2 - 1);
    for (let i = 0; i < d.length; i++) { const a = i % n, b = (i + 1) % n; d[i] = ring[a] * (1 - i / d.length); ring[a] = (ring[a] * 0.55 + ring[b] * 0.45) * 0.9955; }
    this.plucks.set(key, buf);
    return buf;
  }

  pluck(deg, when, vol = 0.5, to = this.music) {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = this.pluckBuffer(hz(deg)); g.gain.value = vol; s.connect(g); g.connect(to); g.connect(this.echo); s.start(when);
  }

  drum(when, f, vol) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.setValueAtTime(f * 1.7, when); o.frequency.exponentialRampToValueAtTime(f, when + 0.09);
    g.gain.setValueAtTime(vol, when); g.gain.exponentialRampToValueAtTime(0.001, when + 0.34);
    o.connect(g).connect(this.music); o.start(when); o.stop(when + 0.4);
  }

  schedule() {
    const { ctx } = this;
    if (ctx.state !== 'running') return;
    if (this.next < ctx.currentTime - 0.3) this.next = ctx.currentTime + 0.05;
    while (this.next < ctx.currentTime + 0.25) {
      const i = this.step % 8;
      if (i === 0) this.phrase = this.step % 64 === 56 ? [0, null, null, null, 0, null, null, null] : PHRASES[Math.floor(Math.random() * PHRASES.length)];
      const deg = this.phrase[i];
      if (deg !== null) this.pluck(deg, this.next, i % 4 === 0 ? 0.5 : 0.36);
      if (i === 0 || i === 4) this.pluck(i ? -3 : -7, this.next, 0.3);
      if (this.step > 32) { if (i === 0) this.drum(this.next, 62, 0.5); if (i === 3 || i === 6) this.drum(this.next, 118, 0.2); }
      this.next += 0.27; this.step++;
    }
  }

  // Called every frame: how hard and how high the player is drawing.
  draw(active, across) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.fluteGain.gain.setTargetAtTime(active ? 0.13 : 0, t, active ? 0.05 : 0.16);
    if (active) this.flute.frequency.setTargetAtTime(hz(7 + Math.round((1 - across) * 7)), t, 0.035);
    this.water.gain.setTargetAtTime(active ? 0.1 : 0.035, t, 0.1);
    this.waterTone.frequency.setTargetAtTime(active ? 900 : 420, t, 0.12);
  }

  horn(vol = 0.16) {
    const t = this.ctx.currentTime, g = this.ctx.createGain(), lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 520; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.12);
    g.gain.setValueAtTime(vol, t + 0.9); g.gain.linearRampToValueAtTime(0, t + 1.3); lp.connect(g).connect(this.sfx);
    for (const f of [98, 123.5]) { const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(t); o.stop(t + 1.4); }
  }

  wind(vol, len) {
    const t = this.ctx.currentTime, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.6; f.frequency.setValueAtTime(350, t); f.frequency.linearRampToValueAtTime(1100, t + len * 0.5); f.frequency.linearRampToValueAtTime(300, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + len * 0.4); g.gain.linearRampToValueAtTime(0, t + len);
    s.connect(f).connect(g).connect(this.sfx); s.start(t); s.stop(t + len + 0.1);
  }

  play(e) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime, arp = (notes, gap = 0.075, v = 0.6) => notes.forEach((n, i) => this.pluck(n, t + i * gap, v, this.sfx));
    if (e.type === 'deliver') arp([7, 9, 11, 14].map((n) => n + e.combo - 1));
    else if (e.type === 'lotus') arp([11, 12, 14, 16, 18, 21], 0.055, 0.4);
    else if (e.type === 'eddy') arp([7, 8, 9, 11], 0.05, 0.3);
    else if (e.type === 'lose') { this.drum(t, 48, 0.9); arp([3, 1, -1], 0.15, 0.5); }
    else if (e.type === 'ferryWarn') this.horn();
    else if (e.type === 'gustWarn') this.wind(0.14, 2);
    else if (e.type === 'gust') this.wind(0.4, 2.8);
    else if (e.type === 'bump') this.drum(t, 150, 0.22);
    else if (e.type === 'won') arp([7, 9, 11, 12, 11, 14], 0.16, 0.65);
    else if (e.type === 'lost') arp([7, 5, 4, 2, 0], 0.22, 0.5);
    else if (e.type === 'tap') this.pluck(9, t, 0.4, this.sfx);
  }
}
