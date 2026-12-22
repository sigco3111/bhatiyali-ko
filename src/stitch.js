// Embroidery vocabulary: everything on screen is built from these stitches.
export const THREAD = {
  river: '#17375c', riverDeep: '#102a49', cloth: '#f3e6cb', clothShade: '#dfcca6',
  red: '#c8372d', green: '#2f7d55', blue: '#2b5f94', gold: '#e0982a', ink: '#33211a', cream: '#fff6df',
};
const TAU = Math.PI * 2;

// Fine warp and weft so flat colour reads as woven cotton.
export function weave(ctx, base, light, dark, size = 96) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  let a = 7;
  const r = () => ((a = (a * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < size; y += 2)
    for (let x = 0; x < size; x += 2) {
      g.globalAlpha = 0.05 + r() * 0.13;
      g.fillStyle = ((x + y) / 2) % 2 ? light : dark;
      g.fillRect(x, y, 2, 1 + (r() > 0.5 ? 1 : 0));
    }
  return ctx.createPattern(c, 'repeat');
}

// A run of thread with a soft shadow, so it sits on top of the cloth.
export function run(ctx, color, width, dash, path, shadow = 'rgba(30,15,5,.28)') {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.setLineDash(dash);
  if (shadow) {
    ctx.save(); ctx.translate(width * 0.35, width * 0.5);
    ctx.strokeStyle = shadow; ctx.lineWidth = width; ctx.beginPath(); path(ctx); ctx.stroke(); ctx.restore();
  }
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); path(ctx); ctx.stroke();
  ctx.setLineDash([]);
}

// The four cargo signs, drawn in a unit circle around the origin.
export function sign(ctx, id, r, color) {
  ctx.save(); ctx.scale(r, r); ctx.fillStyle = color; ctx.strokeStyle = color;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
  if (id === 'sun') {
    ctx.arc(0, 0, 0.46, 0, TAU); ctx.fill(); ctx.lineWidth = 0.2;
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8; ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 0.72, Math.sin(a) * 0.72); ctx.lineTo(Math.cos(a) * 0.98, Math.sin(a) * 0.98); ctx.stroke();
    }
  } else if (id === 'fish') {
    ctx.moveTo(-0.95, 0); ctx.quadraticCurveTo(-0.3, -0.85, 0.45, -0.05);
    ctx.lineTo(0.98, -0.52); ctx.lineTo(0.85, 0); ctx.lineTo(0.98, 0.52); ctx.lineTo(0.45, 0.05);
    ctx.quadraticCurveTo(-0.3, 0.85, -0.95, 0); ctx.fill();
  } else if (id === 'leaf') {
    ctx.moveTo(0, -1); ctx.bezierCurveTo(0.95, -0.35, 0.75, 0.55, 0, 0.72);
    ctx.bezierCurveTo(-0.75, 0.55, -0.95, -0.35, 0, -1); ctx.fill();
    ctx.lineWidth = 0.17; ctx.beginPath(); ctx.moveTo(0, 0.6); ctx.lineTo(0, 1); ctx.stroke();
  } else {
ctx.arc(-0.1, 0, 0.92, 0.95, TAU - 0.95); ctx.arc(0.3, 0, 0.76, TAU - 1.36, 1.36, true); ctx.fill();
  }
  ctx.restore();
}

export function lotus(ctx, r, color, open = 1, center = THREAD.gold) {
  ctx.save(); ctx.scale(r, r); ctx.lineJoin = 'round';
  for (const [n, len, w, off, alpha] of [[8, 1, 0.3, 0, 0.55], [8, 0.68, 0.24, 0.39, 0.95]]) {
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n + off, l = len * open;
      ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0.12, 0);
      ctx.quadraticCurveTo(l * 0.55, -w, l, 0); ctx.quadraticCurveTo(l * 0.55, w, 0.12, 0);
      ctx.globalAlpha *= alpha; ctx.fillStyle = color; ctx.fill();
      ctx.lineWidth = 0.035; ctx.strokeStyle = THREAD.cream; ctx.setLineDash([0.09, 0.08]); ctx.stroke(); ctx.restore();
    }
  }
  ctx.beginPath(); ctx.arc(0, 0, 0.17, 0, TAU); ctx.fillStyle = center; ctx.fill(); ctx.restore();
}

// Border and island motifs: paddy, paisley, fish pair, tree.
export function motif(ctx, kind, r) {
  ctx.save(); ctx.scale(r / 30, r / 30);
  const { red, green, blue, gold } = THREAD;
  if (kind === 0) {
    run(ctx, green, 3, [6, 5], (c) => { c.moveTo(0, 30); c.quadraticCurveTo(3, 0, 0, -26); });
    for (let i = 0; i < 5; i++) for (const s of [-1, 1])
      run(ctx, i % 2 ? gold : green, 3.4, [], (c) => { const y = 14 - i * 9; c.moveTo(s * 3, y); c.lineTo(s * (15 - i * 1.5), y - 9); });
  } else if (kind === 1) {
    run(ctx, red, 3.2, [6, 5], (c) => { c.moveTo(4, 28); c.bezierCurveTo(-32, 26, -26, -14, 0, -14); c.bezierCurveTo(12, -14, 14, -26, 4, -30); c.bezierCurveTo(30, -26, 34, 24, 4, 28); });
    run(ctx, gold, 3, [5, 5], (c) => c.arc(4, 8, 9, 0, TAU));
  } else if (kind === 2) {
    ctx.save(); ctx.translate(0, -11); sign(ctx, 'fish', 17, blue); ctx.restore();
    ctx.save(); ctx.translate(0, 12); ctx.scale(-1, 1); sign(ctx, 'fish', 17, red); ctx.restore();
  } else {
    run(ctx, THREAD.ink, 3.4, [6, 5], (c) => { c.moveTo(0, 32); c.lineTo(0, -8); c.moveTo(0, 12); c.lineTo(-13, -4); c.moveTo(0, 6); c.lineTo(13, -8); });
    for (const [x, y, k] of [[0, -20, green], [-15, -9, green], [15, -13, green], [-7, -17, gold], [8, -23, red]]) {
      ctx.fillStyle = k; ctx.beginPath(); ctx.arc(x, y, 7, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}
