// River banks and islands as signed distances: positive means open water.
import { WORLD } from './config.js';

export const bankTop = (x, k = 0) => 62 + 17 * Math.sin(x / 190 + k) + 9 * Math.sin(x / 71 + k * 2);
export const bankBottom = (x, k = 0) => WORLD.h - 62 - 17 * Math.sin(x / 210 + 2 + k) - 9 * Math.sin(x / 83 + k);

export function waterDistance(level, x, y) {
  let d = Math.min(y - bankTop(x, level.seed), bankBottom(x, level.seed) - y);
  for (const c of level.isles || []) d = Math.min(d, Math.hypot(x - c.x, y - c.y) - c.r);
  return d;
}

export function pushOut(level, body, radius) {
  const d = waterDistance(level, body.x, body.y);
  if (d >= radius) return false;
  const e = 3;
  let nx = waterDistance(level, body.x + e, body.y) - waterDistance(level, body.x - e, body.y);
  let ny = waterDistance(level, body.x, body.y + e) - waterDistance(level, body.x, body.y - e);
  const m = Math.hypot(nx, ny) || 1;
  nx /= m; ny /= m;
  body.x += nx * (radius - d);
  body.y += ny * (radius - d);
  const into = body.vx * nx + body.vy * ny;
  if (into < 0) { body.vx -= nx * into * 1.2; body.vy -= ny * into * 1.2; }
  return true;
}
