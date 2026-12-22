// Records the gameplay video frame by frame, then plays the same events back
// in real time to record the sound. The bot in src/bot.js holds the needle.
// Usage: record({ browser, url, dir }) with a Playwright browser.
const fs = await import('node:fs');

export const SHOTS = [
  { level: null, secs: 4, text: 'You are the river.' },
  { level: 0, seed: 1, from: 0.4, secs: 13, text: 'Drag across the water to bend the current. Match each boat to its ghat.' },
  { level: 1, seed: 2, from: 3, secs: 17, text: 'Draw a circle and an eddy forms. A full loop blooms a lotus.' },
  { level: 3, seed: 1, from: 6.5, secs: 15, text: 'Hold boats back while the ferry crosses.' },
  { level: 4, seed: 3, from: 9, secs: 10, text: 'Slip past the ghurni, a whirlpool that swallows boats.' },
  { level: 5, seed: 1, from: 7, secs: 11, text: 'Then the storm wind takes hold of every sail.' },
  { level: 6, seed: 2, from: 40, secs: 10, text: 'Seven rivers, and an endless monsoon.' },
  { level: 5, seed: 1, end: true, secs: 7, text: 'Every path you made is sewn into your own kantha.' },
];

export async function record({ browser, url, dir, log = () => {} }) {
  const open = async () => {
    const p = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
    await p.goto(url); await p.waitForTimeout(900);
    return p;
  };
  const page = await open();
  await page.evaluate(() => {
    window.__manual = true; window.__log = []; window.__now = 0;
    const play = __game.sound.play.bind(__game.sound);
    __game.sound.play = (e) => { if (window.__rec) __log.push([__now, e.type, e.combo || 0]); play(e); };
    const c = document.createElement('div'); c.id = 'cap';
    c.style.cssText = 'position:fixed;left:50%;bottom:50px;transform:translateX(-50%);z-index:9;padding:11px 22px;border-radius:8px;background:#fff6df;color:#33211a;font:600 25px/1.3 "Hind Siliguri";white-space:nowrap;box-shadow:0 3px 14px rgba(20,10,5,.45)';
    document.body.append(c); document.getElementById('hint').style.display = 'none';
  });
  const pen = []; let n = 0;
  for (const s of SHOTS) {
    log(`shot ${n}`);
    await page.evaluate((s) => {
      window.__rec = false;
      const cap = document.getElementById('cap');
      cap.textContent = s.text; cap.style.bottom = s.level === null || s.end ? '14px' : '50px';
      if (s.level === null) return;
      __game.begin(s.level, s.seed); __game.autoplay({ flair: 0.5 });
      if (s.end) { for (let i = 0; i < 2400 && document.body.dataset.screen === 'play'; i++) advanceTime(100); }
      else for (let t = 0; t < s.from; t += 0.05) advanceTime(50);
      window.__rec = true;
    }, s);
    if (s.end) await page.waitForTimeout(600);
    for (let f = 0; f < s.secs * 30; f++, n++) {
      const down = await page.evaluate((now) => { window.__now = now; window.__rec = true; advanceTime(1000 / 30); const s = JSON.parse(render_game_to_text()); return s.screen === 'play' && !!__game.pen?.(); }, n / 30);
      pen.push(down);
      await page.screenshot({ path: `${dir}/f${String(n).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 93 });
    }
  }
  const events = await page.evaluate(() => __log);
  fs.writeFileSync(`${dir}/events.json`, JSON.stringify({ events, pen }));

  log('sound');
  const p2 = await open();
  const b64 = await p2.evaluate(async ({ events, pen }) => {
    window.__manual = true;
    const S = __game.sound; S.start(); await S.ctx.resume();
    const out = S.ctx.createMediaStreamDestination(); S.master.connect(out);
    const rec = new MediaRecorder(out.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 160000 }), parts = [];
    rec.ondataavailable = (e) => parts.push(e.data); rec.start();
    const t0 = performance.now(), end = pen.length / 30; let i = 0;
    await new Promise((done) => {
      const id = setInterval(() => {
        const t = (performance.now() - t0) / 1000, f = Math.floor(t * 30);
        while (i < events.length && events[i][0] <= t) { S.play({ type: events[i][1], combo: events[i][2] }); i++; }
        S.draw(!!pen[f], 0.5 + 0.35 * Math.sin(t * 2.3));
        if (t > end) { clearInterval(id); done(); }
      }, 15);
    });
    await new Promise((r) => { rec.onstop = r; rec.stop(); });
    const u = new Uint8Array(await new Blob(parts).arrayBuffer()); let s = '';
    for (let q = 0; q < u.length; q += 8192) s += String.fromCharCode(...u.subarray(q, q + 8192));
    return btoa(s);
  }, { events, pen });
  fs.writeFileSync(`${dir}/audio.webm`, Buffer.from(b64, 'base64'));
  log('done');
}
