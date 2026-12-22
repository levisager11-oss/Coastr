// What rides, stalls and stations are built from: floors, boards, bricks, shingles, windows, and the small things that
// stand about on their plots. Everything here is painted into pictures that are kept (still in draw.js), so it may be rich.
// The floor and wall painters work in tiles on a plane (see onFlat, onL and onR in draw.js).
import { rng } from './paint.js';
import { shade, mix } from './iso.js';
import { X, Y, INK, INK2, PI, TAU, RX, RY, night, pt, box, cyl, line, ball, dot, ring, onFlat, onL, onR, still, spots, gloss, cone, flat, post } from './draw.js';

const AO = (a) => `rgba(24,16,58,${a})`;
export const lin = (g, x0, y0, x1, y1, ...cols) => { const q = g.createLinearGradient(x0, y0, x1, y1); cols.forEach((c, k) => q.addColorStop(k / (cols.length - 1), c)); return q; };
export const rad = (g, x, y, r, ...cols) => { const q = g.createRadialGradient(x, y, 0, x, y, r); cols.forEach((c, k) => q.addColorStop(k / (cols.length - 1), c)); return q; };

// ---------- floors and walls, painted on a plane from x0, y0 to x1, y1 ----------
export function within(g, x0, y0, x1, y1, fn) { g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip(); fn(); g.restore(); }
/** Rows of blocks a wide and b high, each row shifted: paving, bricks, stone. */
export function blocks(g, x0, y0, x1, y1, a, b, cols, joint, seed = 1, gap = 0.014, shift = 0.5) {
  const R = rng(seed);
  within(g, x0, y0, x1, y1, () => {
    g.fillStyle = joint; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    let j = 0;
    for (let y = y0; y < y1 - 0.001; y += b, j++) for (let x = x0 - (j % 2 ? a * shift : 0); x < x1 - 0.001; x += a) {
      g.fillStyle = shade(cols[(R() * cols.length) | 0], (R() - 0.5) * 0.09);
      g.beginPath(); g.roundRect(x + gap / 2, y + gap / 2, a - gap, b - gap, Math.min(a, b) * 0.12); g.fill();
      g.fillStyle = 'rgba(255,255,250,0.2)'; g.fillRect(x + gap, y + gap * 0.6, a - gap * 2, Math.min(0.016, b * 0.1));
      g.fillStyle = AO(0.1); g.fillRect(x + gap, y + b - gap - Math.min(0.014, b * 0.1), a - gap * 2, Math.min(0.014, b * 0.1));
    }
  });
}
/** Boards w wide; along x, or along y with up. */
export function boards(g, x0, y0, x1, y1, w, cols, seed = 1, up = false, len = 0.9) {
  const R = rng(seed);
  within(g, x0, y0, x1, y1, () => {
    const L = up ? y1 - y0 : x1 - x0, B = up ? x1 - x0 : y1 - y0, n = Math.max(1, Math.round(B / w)), q = B / n;
    const rect = (l, b, dl, db) => (up ? g.fillRect(x0 + b, y0 + l, db, dl) : g.fillRect(x0 + l, y0 + b, dl, db));
    for (let k = 0; k < n; k++) for (let l = -R() * len; l < L; l += len) {
      const c = shade(cols[(R() * cols.length) | 0], (R() - 0.5) * 0.1);
      g.fillStyle = c; rect(l, k * q, len, q);
      g.fillStyle = shade(c, -0.12);
      for (let m = 0; m < 3; m++) rect(l + R() * len * 0.7, k * q + q * (0.2 + R() * 0.6), len * (0.15 + R() * 0.3), q * 0.05);
      g.fillStyle = 'rgba(255,250,235,0.22)'; rect(l, k * q + q * 0.04, len, q * 0.09);
      g.fillStyle = 'rgba(40,20,30,0.42)'; rect(l, k * q + q * 0.93, len, q * 0.07 + 0.002); rect(l, k * q, 0.009, q);
    }
  });
}
export function checks(g, x0, y0, x1, y1, a, c0, c1) {
  within(g, x0, y0, x1, y1, () => {
    g.fillStyle = c0; g.fillRect(x0, y0, x1 - x0, y1 - y0); g.fillStyle = c1;
    const n = Math.ceil((x1 - x0) / a), m = Math.ceil((y1 - y0) / a);
    for (let j = 0; j < m; j++) for (let i = j % 2; i < n; i += 2) g.fillRect(x0 + i * a, y0 + j * a, a, a);
    g.strokeStyle = 'rgba(40,24,70,0.12)'; g.lineWidth = 0.008; g.beginPath();
    for (let i = 0; i <= n; i++) { g.moveTo(x0 + i * a, y0); g.lineTo(x0 + i * a, y1); }
    for (let j = 0; j <= m; j++) { g.moveTo(x0, y0 + j * a); g.lineTo(x1, y0 + j * a); }
    g.stroke();
  });
}
/** Setts laid in rings round the middle; rows = [inner radius, outer radius, how many, colours]. */
export function rounds(g, rows, joint = 'rgba(60,40,80,0.3)', seed = 3) {
  const R = rng(seed);
  for (const [r0, r1, n, cols] of rows) {
    const t = R();
    for (let k = 0; k < n; k++) {
      const a0 = ((k + t) / n) * TAU, a1 = a0 + TAU / n;
      g.beginPath(); g.arc(0, 0, r1, a0, a1); g.arc(0, 0, r0, a1, a0, true); g.closePath();
      g.fillStyle = shade(cols[k % cols.length], (R() - 0.5) * 0.07); g.fill(); g.strokeStyle = joint; g.lineWidth = 0.012; g.stroke();
    }
  }
}
/** Specks scattered over a floor: gravel, sand, grit. */
export function specks(g, x0, y0, x1, y1, n, cols, r = 0.012, seed = 5) {
  const R = rng(seed);
  for (let k = 0; k < n; k++) { g.fillStyle = cols[(R() * cols.length) | 0]; const q = r * (0.5 + R()); g.beginPath(); g.ellipse(x0 + R() * (x1 - x0), y0 + R() * (y1 - y0), q * 1.3, q, R() * 3, 0, TAU); g.fill(); }
}
/** Short grass. */
export function turf(g, x0, y0, x1, y1, c, seed = 7) {
  const R = rng(seed);
  within(g, x0, y0, x1, y1, () => {
    g.fillStyle = c; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    for (let k = 0; k < (x1 - x0) * (y1 - y0) * 9; k++) { g.fillStyle = k % 2 ? 'rgba(255,255,160,0.1)' : 'rgba(0,50,40,0.09)'; const q = 0.12 + R() * 0.2; g.beginPath(); g.arc(x0 + R() * (x1 - x0), y0 + R() * (y1 - y0), q, 0, TAU); g.fill(); }
    for (let t = 0; t < 2; t++) {
      g.strokeStyle = t ? shade(c, 0.28) : shade(c, -0.2); g.lineWidth = 0.013; g.beginPath();
      for (let k = 0; k < (x1 - x0) * (y1 - y0) * 70; k++) { const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0), l = 0.03 + R() * 0.03; g.moveTo(x, y); g.lineTo(x - l * (0.8 + R() * 0.4), y - l * (0.8 + R() * 0.4)); }
      g.stroke();
    }
  });
}
/** Rows of round-ended shingles on a slope. */
export function shingles(g, x0, y0, x1, y1, a, b, cols, seed = 9) {
  const R = rng(seed);
  within(g, x0, y0, x1, y1, () => {
    g.fillStyle = shade(cols[0], -0.3); g.fillRect(x0, y0, x1 - x0, y1 - y0);
    const m = Math.ceil((y1 - y0) / b);
    for (let j = m; j >= -1; j--) for (let x = x0 - (j % 2 ? a / 2 : 0); x < x1; x += a) {
      const y = y0 + j * b, c = shade(cols[(R() * cols.length) | 0], (R() - 0.5) * 0.12);
      g.beginPath(); g.moveTo(x + 0.006, y); g.lineTo(x + a - 0.006, y); g.lineTo(x + a - 0.006, y + b * 0.8); g.quadraticCurveTo(x + a / 2, y + b * 1.35, x + 0.006, y + b * 0.8); g.closePath();
      g.fillStyle = c; g.fill(); g.strokeStyle = 'rgba(20,10,40,0.4)'; g.lineWidth = 0.012; g.stroke();
    }
  });
}
/** Shade that gathers along the edges of a floor or wall. */
export function edges(g, x0, y0, x1, y1, a = 0.16, d = 0.16) {
  for (const [ax, ay, bx, by] of [[x0, 0, x0 + d, 0], [0, y0, 0, y0 + d], [x1, 0, x1 - d, 0], [0, y1, 0, y1 - d]]) { g.fillStyle = lin(g, ax, ay, bx, by, AO(a), AO(0)); g.fillRect(x0, y0, x1 - x0, y1 - y0); }
}
/** A window with a frame, bars, a sill and either the sky or the lit room in it. arch: round on top. */
export function windowAt(g, x, y, w, h, o = {}) {
  const on = night > 0.3, f = o.frame || '#fffaf0', t = o.t || 0.035, arch = o.arch, lit = o.lit || ['#ffe9a8', '#ffb84a'];
  const path = (e) => { g.beginPath(); if (arch) { g.moveTo(x - e, y + h + e); g.lineTo(x - e, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2 + e, PI, 0); g.lineTo(x + w + e, y + h + e); g.closePath(); } else g.roundRect(x - e, y - e, w + 2 * e, h + 2 * e, 0.012); };
  g.fillStyle = AO(0.22); g.save(); g.translate(0.03, 0.035); path(t); g.fill(); g.restore();
  path(t); g.fillStyle = f; g.fill(); g.strokeStyle = 'rgba(40,24,60,0.55)'; g.lineWidth = 0.02; g.stroke();
  path(0); g.fillStyle = on ? lin(g, x, y, x, y + h, lit[0], lit[1]) : lin(g, x, y, x + w * 0.6, y + h, o.glass || '#d6f1ff', shade(o.glass || '#8fc3ea', -0.12), shade(o.glass || '#6f9fce', -0.2)); g.fill();
  g.save(); g.clip();
  if (o.curtain) { g.fillStyle = on ? shade(o.curtain, 0.1) : o.curtain; g.globalAlpha *= 0.85; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w * 0.45, y + h * 0.25, x, y + h * 0.8); g.closePath(); g.moveTo(x + w, y); g.quadraticCurveTo(x + w * 0.55, y + h * 0.25, x + w, y + h * 0.8); g.closePath(); g.fill(); g.globalAlpha /= 0.85; }
  if (!on) { g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.moveTo(x + w * 0.1, y + h); g.lineTo(x + w * 0.55, y); g.lineTo(x + w * 0.8, y); g.lineTo(x + w * 0.35, y + h); g.closePath(); g.fill(); }
  g.fillStyle = lin(g, x, y, x, y + h * 0.3, AO(0.35), AO(0)); g.fillRect(x, y, w, h * 0.3);
  g.restore();
  if (o.bars !== 0) { g.strokeStyle = f; g.lineWidth = t * 0.7; g.beginPath(); const nx = o.nx || 2, ny = o.ny || 2; for (let k = 1; k < nx; k++) { g.moveTo(x + (w * k) / nx, y); g.lineTo(x + (w * k) / nx, y + h); } for (let k = 1; k < ny; k++) { g.moveTo(x, y + (h * k) / ny); g.lineTo(x + w, y + (h * k) / ny); } g.stroke(); }
  if (o.sill !== 0) { g.fillStyle = shade(f, 0.05); g.strokeStyle = 'rgba(40,24,60,0.5)'; g.lineWidth = 0.014; g.beginPath(); g.rect(x - t * 1.8, y + h + t * 0.7, w + t * 3.6, t * 1.1); g.fill(); g.stroke(); }
}
/** A door with a frame, panels and a knob. */
export function doorAt(g, x, y, w, h, col, o = {}) {
  const f = o.frame || '#fffaf0', t = 0.04, path = (e) => { g.beginPath(); if (o.arch) { g.moveTo(x - e, y + h); g.lineTo(x - e, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2 + e, PI, 0); g.lineTo(x + w + e, y + h); g.closePath(); } else g.rect(x - e, y - e, w + 2 * e, h + e); };
  path(t); g.fillStyle = f; g.fill(); g.strokeStyle = 'rgba(40,24,60,0.55)'; g.lineWidth = 0.02; g.stroke();
  path(0); g.fillStyle = lin(g, x, y, x, y + h, shade(col, 0.06), shade(col, -0.16)); g.fill();
  g.save(); g.clip(); g.strokeStyle = shade(col, -0.32); g.lineWidth = 0.014; g.beginPath(); const n = o.n || 4; for (let k = 1; k < n; k++) { g.moveTo(x + (w * k) / n, y); g.lineTo(x + (w * k) / n, y + h); } g.stroke();
  g.fillStyle = lin(g, x, y, x, y + h * 0.3, AO(0.35), AO(0)); g.fillRect(x, y, w, h * 0.3); g.restore();
  g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(x + w * (o.left ? 0.18 : 0.82), y + h * 0.56, 0.026, 0, TAU); g.fill(); g.strokeStyle = 'rgba(40,24,60,0.6)'; g.lineWidth = 0.01; g.stroke();
}

// ---------- plots ----------
/** The plot of a ride: a kerb of cut stone round a floor that paint(g, w, h) lays on its plane; more(g, w, h) puts things on it.
 *  up: how many pixels things on it stand above the ground. */
export function plot(ctx, o, key, paint, more, up = 40, kerb = '#d9d0dc') {
  const w = o.w / 2 - 0.05, h = o.h / 2 - 0.05, side = (o.w + o.h) * 16; yard = [w, h];
  still(ctx, 'plot-' + key + o.w + o.h, side + 4, side / 2 + up, side + 4, side / 2 + 6, (g) => {
    const z = 0.18, top = shade(kerb, 0.22), R = rng(o.w * 7 + o.h);
    box(g, -w, -h, w, h, 0, z, top, kerb, shade(kerb, -0.16), INK2);
    // the kerb's stones
    onFlat(g, z, () => {
      const b = 0.085, seg = 0.3;
      g.strokeStyle = 'rgba(60,40,80,0.32)'; g.lineWidth = 0.012; g.beginPath();
      for (let x = -w + seg * 0.7; x < w; x += seg) { g.moveTo(x, -h); g.lineTo(x, -h + b); g.moveTo(x, h - b); g.lineTo(x, h); }
      for (let y = -h + seg * 0.7; y < h; y += seg) { g.moveTo(-w, y); g.lineTo(-w + b, y); g.moveTo(w - b, y); g.lineTo(w, y); }
      g.stroke();
      const W = w - b, H = h - b;
      within(g, -W, -H, W, H, () => { paint(g, W, H, R); edges(g, -W, -H, W, H, 0.13, 0.14); });
      g.strokeStyle = 'rgba(40,24,60,0.4)'; g.lineWidth = 0.02; g.strokeRect(-W, -H, 2 * W, 2 * H);
    });
    if (more) more(g, w, h, z);
  });
}
let yard = [9, 9]; // the plot being built on: soft shade stays inside it
const inYard = (g, z) => onFlat(g, z, () => { g.beginPath(); g.rect(-yard[0], -yard[1], 2 * yard[0], 2 * yard[1]); });
/** Soft shade where something round of radius r stands on the floor. */
export function footing(g, u, v, z, r, a = 0.42) {
  const x = X(u + 0.05, v - 0.03), y = Y(u + 0.05, v - 0.03, z);
  g.save(); inYard(g, z); g.clip(); g.translate(x, y); g.scale(1, 0.5); const q = r * RX * 1.28; g.fillStyle = rad(g, 0, 0, q, AO(a), AO(a), AO(a * 0.75), AO(0)); g.beginPath(); g.arc(0, 0, q, 0, TAU); g.fill(); g.restore();
}
/** ... or something square. */
export function footingBox(g, u0, v0, u1, v1, z, a = 0.34, d = 0.16) {
  onFlat(g, z, () => { g.beginPath(); g.rect(-yard[0], -yard[1], 2 * yard[0], 2 * yard[1]); g.clip(); for (let k = 0; k < 5; k++) { const e = d * (1 - k / 5); g.fillStyle = AO(a / 4.2); g.beginPath(); g.roundRect(u0 - e * 0.5 + 0.03, v0 - e * 0.7 - 0.02, u1 - u0 + e * 1.7, v1 - v0 + e * 1.2, e); g.fill(); } });
}

// ---------- small things that stand about ----------
const BLOOM = [['#ff70a6', '#ffd23f'], ['#ffffff', '#ffd23f'], ['#ef476f', '#ffe58a'], ['#ffb703', '#8a4b2a'], ['#b48af0', '#ffe58a']];
/** A round pot full of flowers. */
export function planter(g, u, v, z, r = 0.13, k = 0, col = '#c96f4a') {
  footing(g, u, v, z, r * 0.9, 0.3);
  cyl(g, u, v, z, z + 0.26, r, col, shade(col, -0.4)); cyl(g, u, v, z + 0.2, z + 0.27, r * 1.12, shade(col, 0.12), '#5b3d2e');
  const p = pt(u, v, z + 0.34), R = rng(k * 13 + 3), w = r * RX * 1.1, [a, b] = BLOOM[k % 5];
  for (let t = 0; t < 3; t++) { g.fillStyle = ['#2c7f3c', '#3f9e47', '#67bf55'][t]; g.beginPath(); for (let q = 0; q < 16; q++) { const an = R() * TAU, d = Math.sqrt(R()) * w * (1 - t * 0.12), x = p[0] + Math.cos(an) * d - t * 0.6, y = p[1] + Math.sin(an) * d * 0.55 - t * 1 - 0.6; g.moveTo(x + 1.7, y); g.ellipse(x, y, 1.7, 1.1, R() * 3, 0, TAU); } g.fill(); }
  for (let q = 0; q < 9; q++) { const an = R() * TAU, d = Math.sqrt(R()) * w * 0.86, x = p[0] + Math.cos(an) * d, y = p[1] + Math.sin(an) * d * 0.5 - 2.6; g.fillStyle = shade(a, -0.12); g.beginPath(); g.arc(x + 0.25, y + 0.35, 1.45, 0, TAU); g.fill(); g.fillStyle = a; g.beginPath(); g.arc(x, y, 1.3, 0, TAU); g.fill(); g.fillStyle = b; g.beginPath(); g.arc(x, y, 0.5, 0, TAU); g.fill(); }
}
/** A low rope fence along part of an edge, from u0, v0 to u1, v1. */
export function ropes(g, u0, v0, u1, v1, z, n, col = '#ef476f', knob = '#ffd23f') {
  let last = null;
  for (let k = 0; k <= n; k++) {
    const u = u0 + ((u1 - u0) * k) / n, v = v0 + ((v1 - v0) * k) / n, a = pt(u, v, z), b = pt(u, v, z + 0.42);
    if (last) for (const [c, w] of [[INK2, 2], [col, 1.3]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(last[0], last[1] + 1.4); g.quadraticCurveTo((last[0] + b[0]) / 2, (last[1] + b[1]) / 2 + 5, b[0], b[1] + 1.4); g.stroke(); }
    line(g, a, b, INK2, 2.6); line(g, a, b, '#e9ecf3', 1.6); ball(g, [b[0], b[1] - 0.6], 1.5, knob);
    last = b;
  }
}
/** A little booth where tickets are sold. */
export function booth(g, u, v, z, col, roof = '#fff4dc') {
  const s = 0.15; footingBox(g, u - s, v - s, u + s, v + s, z, 0.3, 0.1);
  box(g, u - s, v - s, u + s, v + s, z, z + 0.92, shade(col, 0.2), col, shade(col, -0.2));
  onL(g, v + s, z + 0.92, () => { g.translate(u, 0); windowAt(g, -0.095, 0.07, 0.19, 0.15, { bars: 0, t: 0.016, glass: '#4a3f66' }); g.fillStyle = '#ffd23f'; g.fillRect(-0.1, 0.29, 0.2, 0.05); });
  onR(g, u + s, z + 0.92, () => { g.translate(-v, 0); windowAt(g, -0.095, 0.07, 0.19, 0.15, { bars: 0, t: 0.016, glass: '#4a3f66' }); });
  const a = pt(u, v, z + 1.38), L = pt(u - s * 1.35, v + s * 1.35, z + 0.9), C = pt(u + s * 1.35, v + s * 1.35, z + 0.9), Rr = pt(u + s * 1.35, v - s * 1.35, z + 0.9);
  for (const [p, q, d] of [[L, C, 0], [C, Rr, -0.16]]) for (let k = 0; k < 4; k++) { const m = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; const b0 = m(k / 4), b1 = m((k + 1) / 4); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b0[0], b0[1]); g.lineTo(b1[0], b1[1]); g.closePath(); g.fillStyle = shade(k % 2 ? roof : col, d + 0.04); g.fill(); }
  g.beginPath(); g.moveTo(L[0], L[1]); g.lineTo(a[0], a[1]); g.lineTo(Rr[0], Rr[1]); g.lineTo(C[0], C[1]); g.closePath(); g.moveTo(a[0], a[1]); g.lineTo(C[0], C[1]); g.strokeStyle = INK2; g.lineWidth = 0.9; g.stroke(); ball(g, a, 1.5, '#ffd23f');
}
/** A wooden barrel. */
export function barrel(g, u, v, z, r = 0.09, col = '#a86f3f') {
  footing(g, u, v, z, r, 0.3);
  const x = X(u, v), y0 = Y(u, v, z), h = r * RX * 2.3, w = r * RX;
  g.beginPath(); g.moveTo(x - w * 0.8, y0); g.quadraticCurveTo(x, y0 + w * 0.8, x + w * 0.8, y0); g.quadraticCurveTo(x + w * 1.25, y0 - h / 2, x + w * 0.8, y0 - h); g.lineTo(x - w * 0.8, y0 - h); g.quadraticCurveTo(x - w * 1.25, y0 - h / 2, x - w * 0.8, y0); g.closePath();
  g.fillStyle = col; g.fill(); gloss(g, x, w * 1.05); g.strokeStyle = INK2; g.lineWidth = 0.8; g.stroke();
  g.strokeStyle = '#5d6b85'; g.lineWidth = 1.2; for (const t of [0.24, 0.76]) { g.beginPath(); g.moveTo(x - w, y0 - h * t); g.quadraticCurveTo(x, y0 - h * t + w * 0.75, x + w, y0 - h * t); g.stroke(); }
  g.beginPath(); g.ellipse(x, y0 - h, w * 0.8, w * 0.4, 0, 0, TAU); g.fillStyle = shade(col, 0.18); g.fill(); g.strokeStyle = INK2; g.lineWidth = 0.7; g.stroke();
}
export function crate(g, u, v, z, s = 0.1, h = 0.34, col = '#c99a5b') {
  footingBox(g, u - s, v - s, u + s, v + s, z, 0.3, 0.08); box(g, u - s, v - s, u + s, v + s, z, z + h, shade(col, 0.14), col, shade(col, -0.2), INK2);
  for (const on of [onL, onR]) on(g, on === onL ? v + s : u + s, z + h, () => { g.translate(on === onL ? u : -v, 0); const t = h / 2.24; g.strokeStyle = shade(col, on === onL ? -0.2 : -0.36); g.lineWidth = 0.022; g.beginPath(); g.rect(-s + 0.014, 0.014, 2 * s - 0.028, t - 0.028); g.moveTo(-s, t); g.lineTo(s, 0); g.stroke(); });
}
/** Dark gap, then a grille with lines: a motor box or a loudspeaker. */
export function motor(g, u0, v0, u1, v1, z, h, col = '#7b8aa3') {
  footingBox(g, u0, v0, u1, v1, z); box(g, u0, v0, u1, v1, z, z + h, shade(col, 0.24), col, shade(col, -0.2), INK2);
  const t = h / 2.24;
  onL(g, v1, z + h, () => { g.fillStyle = AO(0.5); const w = u1 - u0; for (let k = 0; k < 4; k++) g.fillRect(u0 + w * 0.12, t * (0.24 + k * 0.15), w * 0.4, t * 0.07); g.fillStyle = '#ffd23f'; g.fillRect(u0 + w * 0.64, t * 0.24, w * 0.24, t * 0.3); g.fillStyle = '#2b2d42'; g.beginPath(); g.moveTo(u0 + w * 0.76, t * 0.29); g.lineTo(u0 + w * 0.83, t * 0.49); g.lineTo(u0 + w * 0.69, t * 0.49); g.fill(); });
}
/** A steel leg's foot: a plate with bolts. */
export function foot(g, u, v, z = 0.18, r = 0.11, col = '#8a99b0') {
  footing(g, u, v, z, r, 0.34); cyl(g, u, v, z, z + 0.07, r, shade(col, -0.18), shade(col, 0.16)); const a = []; for (let k = 0; k < 6; k++) a.push(X(u, v) + Math.cos(k * 1.047) * r * 0.72 * RX, Y(u, v, z + 0.07) + Math.sin(k * 1.047) * r * 0.72 * RY); spots(g, a, 0.55, '#3c465a');
}
export { shade, mix, cone, flat, post, dot, ring };
