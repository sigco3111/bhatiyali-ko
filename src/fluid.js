// Small incompressible fluid solver (semi-Lagrangian advection + pressure
// projection). The river is split in two fields: a fixed base current that
// already flows around the islands, and a live field holding what the player
// has drawn. Only the live field is simulated each step.
import { GRID } from './config.js';

const { w: NX, h: NY, cell: H } = GRID;
const N = NX * NY;

export class Fluid {
  constructor(isSolid) {
    this.solid = new Uint8Array(N);
    for (let j = 0; j < NY; j++)
      for (let i = 0; i < NX; i++)
        this.solid[j * NX + i] = isSolid((i + 0.5) * H, (j + 0.5) * H) ? 1 : 0;
    this.bu = new Float32Array(N);
    this.bv = new Float32Array(N);
    this.u = new Float32Array(N);
    this.v = new Float32Array(N);
    this.tu = new Float32Array(N);
    this.tv = new Float32Array(N);
    this.p = new Float32Array(N);
    this.div = new Float32Array(N);
    this.out = { x: 0, y: 0 };
  }

  setBase(speed) {
    for (let k = 0; k < N; k++) {
      this.bu[k] = this.solid[k] ? 0 : speed;
      this.bv[k] = 0;
    }
    this.p.fill(0);
    this.project(this.bu, this.bv, 260);
    this.p.fill(0);
  }

  // Remove divergence so water is pushed around obstacles instead of into them.
  project(u, v, iterations) {
    const { solid, p, div } = this;
    for (let j = 0; j < NY; j++) {
      for (let i = 0; i < NX; i++) {
        const k = j * NX + i;
        if (solid[k]) { div[k] = 0; p[k] = 0; continue; }
        const l = i > 0 ? u[k - 1] : u[k];
        const r = i < NX - 1 ? u[k + 1] : u[k];
        const t = j > 0 ? v[k - NX] : 0;
        const b = j < NY - 1 ? v[k + NX] : 0;
        div[k] = 0.5 * (r - l + b - t);
      }
    }
    for (let it = 0; it < iterations; it++) {
      for (let j = 0; j < NY; j++) {
        for (let i = 0; i < NX; i++) {
          const k = j * NX + i;
          if (solid[k]) continue;
          const c = p[k];
          const l = i > 0 ? (solid[k - 1] ? c : p[k - 1]) : 0;
          const r = i < NX - 1 ? (solid[k + 1] ? c : p[k + 1]) : 0;
          const t = j > 0 ? (solid[k - NX] ? c : p[k - NX]) : c;
          const b = j < NY - 1 ? (solid[k + NX] ? c : p[k + NX]) : c;
          p[k] = (l + r + t + b - div[k]) * 0.25;
        }
      }
    }
    for (let j = 0; j < NY; j++) {
      for (let i = 0; i < NX; i++) {
        const k = j * NX + i;
        if (solid[k]) { u[k] = 0; v[k] = 0; continue; }
        const c = p[k];
        const l = i > 0 ? (solid[k - 1] ? c : p[k - 1]) : 0;
        const r = i < NX - 1 ? (solid[k + 1] ? c : p[k + 1]) : 0;
        const t = j > 0 ? (solid[k - NX] ? c : p[k - NX]) : c;
        const b = j < NY - 1 ? (solid[k + NX] ? c : p[k + NX]) : c;
        u[k] -= 0.5 * (r - l);
        v[k] -= 0.5 * (b - t);
      }
    }
  }

  step(dt, decay) {
    const { u, v, tu, tv, bu, bv, solid } = this;
    const keep = Math.exp(-decay * dt);
    for (let j = 0; j < NY; j++) {
      for (let i = 0; i < NX; i++) {
        const k = j * NX + i;
        if (solid[k]) { tu[k] = 0; tv[k] = 0; continue; }
        let x = i - ((u[k] + bu[k]) * dt) / H;
        let y = j - ((v[k] + bv[k]) * dt) / H;
        x = x < 0 ? 0 : x > NX - 1.001 ? NX - 1.001 : x;
        y = y < 0 ? 0 : y > NY - 1.001 ? NY - 1.001 : y;
        const i0 = x | 0, j0 = y | 0, fx = x - i0, fy = y - j0, q = j0 * NX + i0;
        const a = (1 - fx) * (1 - fy), b = fx * (1 - fy), c = (1 - fx) * fy, d = fx * fy;
        tu[k] = (a * u[q] + b * u[q + 1] + c * u[q + NX] + d * u[q + NX + 1]) * keep;
        tv[k] = (a * v[q] + b * v[q + 1] + c * v[q + NX] + d * v[q + NX + 1]) * keep;
      }
    }
    this.u = tu; this.v = tv; this.tu = u; this.tv = v;
    this.project(this.u, this.v, 12);
  }

  // Drag water along a segment towards the given velocity.
  drag(x0, y0, x1, y1, vx, vy, radius, amount) {
    const reach = radius * 2.2;
    const i0 = Math.max(0, Math.floor((Math.min(x0, x1) - reach) / H));
    const i1 = Math.min(NX - 1, Math.ceil((Math.max(x0, x1) + reach) / H));
    const j0 = Math.max(0, Math.floor((Math.min(y0, y1) - reach) / H));
    const j1 = Math.min(NY - 1, Math.ceil((Math.max(y0, y1) + reach) / H));
    const dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy || 1;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const k = j * NX + i;
        if (this.solid[k]) continue;
        const px = (i + 0.5) * H, py = (j + 0.5) * H;
        const t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / len2));
        const ex = px - x0 - dx * t, ey = py - y0 - dy * t;
        const g = Math.exp(-(ex * ex + ey * ey) / (2 * radius * radius)) * amount;
        this.u[k] += (vx - this.u[k]) * g;
        this.v[k] += (vy - this.v[k]) * g;
      }
    }
  }

  // Total water velocity at a world position. Reuses one object: copy if kept.
  sample(wx, wy) {
    let x = wx / H - 0.5, y = wy / H - 0.5;
    x = x < 0 ? 0 : x > NX - 1.001 ? NX - 1.001 : x;
    y = y < 0 ? 0 : y > NY - 1.001 ? NY - 1.001 : y;
    const i0 = x | 0, j0 = y | 0, fx = x - i0, fy = y - j0, q = j0 * NX + i0;
    const a = (1 - fx) * (1 - fy), b = fx * (1 - fy), c = (1 - fx) * fy, d = fx * fy;
    const { u, v, bu, bv, out } = this;
    out.x = a * (u[q] + bu[q]) + b * (u[q + 1] + bu[q + 1]) + c * (u[q + NX] + bu[q + NX]) + d * (u[q + NX + 1] + bu[q + NX + 1]);
    out.y = a * (v[q] + bv[q]) + b * (v[q + 1] + bv[q + 1]) + c * (v[q + NX] + bv[q + NX]) + d * (v[q + NX + 1] + bv[q + NX + 1]);
    return out;
  }
}
