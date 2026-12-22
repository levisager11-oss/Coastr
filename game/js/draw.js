// The pencils every picture in the park is drawn with: boxes, towers, roofs, lamps and people in the isometric view.
// A picture sets its origin first; u and v are tiles from there, z is height in levels.

import { BOX } from './boxes.js';

export let ox = 0, oy = 0;
export function setOrigin(x, y) { ox = x; oy = y; }
export let night = 0; // 0 = day, 1 = full night
export function setNight(v) { night = v; }
export let T = 0; // time of the picture being drawn, for blinking bulbs and waving flags
export function setTime(t) { T = t || 0; }

export const X = (u, v) => ox + (u - v) * 32;
export const Y = (u, v, z) => oy + (u + v) * 16 - z * 16;
export const INK = 'rgba(40,28,64,0.38)';
export const INK2 = 'rgba(40,28,64,0.6)';
export const SHADE = 'rgba(20,16,50,0.15)';
export const K = 2.24; // height levels per tile length, so circles in a vertical plane look round
export const PI = Math.PI, TAU = Math.PI * 2;
export const RX = 45.25, RY = 22.63; // screen radii of a circle on the ground with a radius of one tile

// ---------- drawing helpers ----------
export function poly(ctx, pts, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}
export const pt = (u, v, z) => [X(u, v), Y(u, v, z)];

// ---------- light on round and upright things ----------
// A few gradients one unit in size, stretched over whatever has just been filled. So shading a shape costs one more fill
// and makes nothing new.
export let rich = true; // off on weak devices and far out, where nobody sees it
let keptRich = true; // ... and whether the pictures that are kept get it
export function setRich(on, kept = on) { rich = on; keptRich = kept; }
// Pictures that are kept (rides, people, scenery, track) are made in the few milliseconds a frame can spare. Only the time
// spent making them counts, so on a full screen or a slow phone whatever is drawn last gets its turn as well.
let spare = 0;
export const canMake = () => spare > 0;
export function make(fn) {
  const t = performance.now(), was = rich;
  rich = keptRich; fn(); rich = was;
  spare -= performance.now() - t + 0.12; // (and a little for the device to draw it)
}
const G = {};
function grad(ctx, key, make, stops) {
  let g = G[key];
  if (!g) { g = G[key] = make(ctx); for (const [k, c] of stops) g.addColorStop(k, c); }
  return g;
}
const D = (a) => `rgba(26,16,60,${a})`, L = (a) => `rgba(255,255,250,${a})`;
const roundG = (ctx) => grad(ctx, 'round', (c) => c.createLinearGradient(-1, 0, 1, 0), [[0, D(0.16)], [0.1, D(0.02)], [0.24, L(0.34)], [0.4, L(0.06)], [0.55, D(0)], [0.86, D(0.26)], [0.95, D(0.24)], [1, D(0.12)]]);
const wallG = (ctx) => grad(ctx, 'wall', (c) => c.createLinearGradient(0, 0, 0, 1), [[0, L(0.16)], [0.12, L(0.05)], [0.5, D(0)], [0.84, D(0.08)], [1, D(0.22)]]);
const topG = (ctx) => grad(ctx, 'top', (c) => c.createLinearGradient(-1, 0, 1, 0), [[0, L(0.24)], [0.45, L(0)], [1, D(0.1)]]);
const ballG = (ctx) => grad(ctx, 'ball', (c) => c.createRadialGradient(-0.36, -0.42, 0, -0.1, -0.12, 1.15), [[0, L(0.75)], [0.16, L(0.34)], [0.45, L(0)], [0.78, D(0.2)], [0.95, D(0.36)], [1, D(0.26)]]);
const roofG = (ctx) => grad(ctx, 'roof', (c) => c.createLinearGradient(0, 0, 0, 1), [[0, L(0.2)], [0.3, L(0.02)], [0.7, D(0.02)], [1, D(0.2)]]);
function laid(ctx, a, b, c, d, e, f, fill, k) {
  ctx.save(); ctx.transform(a, b, c, d, e, f); if (k !== 1) ctx.globalAlpha *= k; ctx.fillStyle = fill; ctx.fill(); ctx.restore();
}
/** Shades the path just filled as something round and upright, x its middle and w its half width. */
export function gloss(ctx, x, w, k = 1) { if (rich) laid(ctx, w || 0.01, 0, 0, 1, x, 0, roundG(ctx), k); }
/** ... as a level surface: lighter towards the sun. */
export function sheen(ctx, x, w, k = 1) { if (rich) laid(ctx, w || 0.01, 0, 0, 1, x, 0, topG(ctx), k); }
/** ... as a wall from y0 (its top) down h pixels: a light edge above, darker near the ground. slant: how it runs along the screen. */
export function wallShade(ctx, x, y0, h, slant = 0, k = 1) { if (rich) laid(ctx, 1, slant, 0, h || 0.01, x, y0, wallG(ctx), k); }
/** ... as a roof or cloth from its top y0 down h pixels. */
export function clothShade(ctx, x, y0, h, slant = 0, k = 1) { if (rich) laid(ctx, 1, slant, 0, h || 0.01, x, y0, roofG(ctx), k); }
/** A ball. */
export function ball(ctx, p, r, col, ink = INK) {
  ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.3); ctx.fillStyle = col; ctx.fill();
  if (rich) laid(ctx, r, 0, 0, r, p[0], p[1], ballG(ctx), 1);
  if (ink) { ctx.strokeStyle = ink; ctx.lineWidth = 0.9; ctx.stroke(); }
}
/** Shades the path just filled like a ball that is rx wide and ry high. */
export function bulge(ctx, x, y, rx, ry, k = 1) { if (rich) laid(ctx, rx, 0, 0, ry, x, y, ballG(ctx), k); }
export function box(ctx, u0, v0, u1, v1, z0, z1, top, left, right, ink = INK) {
  const a = pt(u0, v1, z1), b = pt(u1, v1, z1), c = pt(u1, v1, z0), d = pt(u0, v1, z0), e = pt(u1, v0, z1), f = pt(u1, v0, z0), g = pt(u0, v0, z1);
  const sh = rich && z1 - z0 > 0.22;
  poly(ctx, [a, b, c, d], left); if (sh) wallShade(ctx, a[0], a[1], c[1] - b[1], 0.5);
  poly(ctx, [e, b, c, f], right); if (sh) wallShade(ctx, b[0], b[1], c[1] - b[1], -0.5);
  poly(ctx, [g, e, b, a], top);
  if (rich && ink) {
    // the light catches the two edges at the front
    ctx.beginPath(); ctx.moveTo(a[0] + 0.6, a[1] + 0.1); ctx.lineTo(b[0], b[1] - 0.5); ctx.lineTo(e[0] - 0.6, e[1] + 0.1);
    ctx.strokeStyle = 'rgba(255,255,250,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  if (ink) {
    // outline and the three edges that meet at the near corner, in one stroke
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]); ctx.lineTo(g[0], g[1]); ctx.lineTo(e[0], e[1]); ctx.lineTo(f[0], f[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath();
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(e[0], e[1]);
    ctx.moveTo(b[0], b[1]); ctx.lineTo(c[0], c[1]);
    ctx.strokeStyle = ink; ctx.lineWidth = 1; ctx.stroke();
  }
}
// Flat panels: wallL lies on a face looking to the lower left (v fixed), wallR on one looking to
// the lower right (u fixed), flat lies level.
export function wallL(ctx, u0, u1, v, z0, z1, fill, stroke) { poly(ctx, [pt(u0, v, z1), pt(u1, v, z1), pt(u1, v, z0), pt(u0, v, z0)], fill, stroke); }
export function wallR(ctx, u, v0, v1, z0, z1, fill, stroke) { poly(ctx, [pt(u, v0, z1), pt(u, v1, z1), pt(u, v1, z0), pt(u, v0, z0)], fill, stroke); }
export function flat(ctx, u0, v0, u1, v1, z, fill, stroke) { poly(ctx, [pt(u0, v0, z), pt(u1, v0, z), pt(u1, v1, z), pt(u0, v1, z)], fill, stroke); }
export function ell(ctx, u, v, z, r, fill, stroke) {
  ctx.beginPath();
  ctx.ellipse(X(u, v), Y(u, v, z), r * RX, r * RY, 0, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}
export function cyl(ctx, u, v, z0, z1, r, side, top, ink = INK) {
  const x = X(u, v), y0 = Y(u, v, z0), y1 = Y(u, v, z1), rx = r * RX, ry = r * RY;
  ctx.beginPath();
  ctx.ellipse(x, y0, rx, ry, 0, 0, PI);
  ctx.lineTo(x - rx, y1);
  ctx.ellipse(x, y1, rx, ry, 0, PI, 0, true);
  ctx.closePath();
  ctx.fillStyle = side; ctx.fill(); gloss(ctx, x, rx);
  if (ink) { ctx.strokeStyle = ink; ctx.lineWidth = 1; ctx.stroke(); }
  if (top) { ell(ctx, u, v, z1, r, top); sheen(ctx, x, rx); if (ink) { ctx.strokeStyle = ink; ctx.lineWidth = 1; ctx.stroke(); } }
}
export function cone(ctx, u, v, z0, z1, r, col, ink = INK) {
  const x = X(u, v), y0 = Y(u, v, z0), y1 = Y(u, v, z1), rx = r * RX, ry = r * RY;
  ctx.beginPath();
  ctx.moveTo(x - rx, y0);
  ctx.ellipse(x, y0, rx, ry, 0, PI, 0, true);
  ctx.lineTo(x, y1);
  ctx.closePath();
  ctx.fillStyle = col; ctx.fill(); gloss(ctx, x, rx, 1.1);
  if (ink) { ctx.strokeStyle = ink; ctx.lineWidth = 1; ctx.stroke(); }
}
export function line(ctx, a, b, col, w) {
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = w > 2 ? 'round' : 'butt'; // round ends cost more and do not show on thin lines
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
}
// a girder w pixels thick with a dark edge (a filled strip, which is cheaper than two thick lines)
export function beam(ctx, a, b, col, w) {
  const dx = b[0] - a[0], dy = b[1] - a[1], k = w / 2 / (Math.hypot(dx, dy) || 1), nx = -dy * k, ny = dx * k;
  ctx.beginPath();
  ctx.moveTo(a[0] + nx, a[1] + ny); ctx.lineTo(b[0] + nx, b[1] + ny); ctx.lineTo(b[0] - nx, b[1] - ny); ctx.lineTo(a[0] - nx, a[1] - ny); ctx.closePath();
  ctx.fillStyle = col; ctx.fill();
  ctx.strokeStyle = INK2; ctx.lineWidth = 1; ctx.stroke();
  if (rich && w > 1.8) {
    // a light line along the side that faces the sun, a dark one along the other
    const s = nx * -0.55 + ny * -0.83 > 0 ? 1 : -1, q = 0.46 * s;
    ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(a[0] + nx * q, a[1] + ny * q); ctx.lineTo(b[0] + nx * q, b[1] + ny * q);
    ctx.strokeStyle = 'rgba(255,255,250,0.5)'; ctx.lineWidth = w * 0.26; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(a[0] - nx * q * 1.2, a[1] - ny * q * 1.2); ctx.lineTo(b[0] - nx * q * 1.2, b[1] - ny * q * 1.2);
    ctx.strokeStyle = 'rgba(26,16,60,0.2)'; ctx.lineWidth = w * 0.36; ctx.stroke();
  }
}
export function dot(ctx, p, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.3); ctx.fill(); }
export function ring(ctx, p, r, col, w) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.3); ctx.stroke(); }
// Shadows fall to the right, away from the light in the upper left.
export function shadow(ctx, u, v, r) { ell(ctx, u + 0.07, v - 0.07, 0.19, r, SHADE); }

export const TINTS = new Map();
// Lighter (f > 0) or darker (f < 0) version of a '#rrggbb' colour.
export function tint(col, f) {
  const q = Math.round(f * 25);
  if (!q) return col;
  const key = col + q;
  let r = TINTS.get(key);
  if (!r) {
    const n = parseInt(col.slice(1), 16), a = Math.abs(q) / 25;
    const ch = (s, to) => Math.round(((n >> s) & 255) * (1 - a) + to * a);
    r = q > 0 ? `rgb(${ch(16, 255)},${ch(8, 255)},${ch(0, 255)})` : `rgb(${ch(16, 40)},${ch(8, 24)},${ch(0, 70)})`;
    TINTS.set(key, r);
  }
  return r;
}

// Round tower, r0 wide at the bottom and r1 at the top, lit from the left. Several colours give
// upright stripes; with a phase (ph) the stripes turn round the tower.
export function tower(ctx, u, v, z0, z1, r0, r1, cols, top, n = 5, ph = null, ink = INK) {
  const x = X(u, v), y0 = Y(u, v, z0), y1 = Y(u, v, z1);
  const a0 = r0 * RX, b0 = r0 * RY, a1 = r1 * RX, b1 = r1 * RY;
  const facet = (p0, p1, col) => {
    ctx.beginPath();
    ctx.ellipse(x, y0, a0, b0, 0, p0, Math.min(PI, p1 + 0.03));
    ctx.ellipse(x, y1, a1, b1, 0, Math.min(PI, p1 + 0.03), p0, true);
    ctx.closePath();
    ctx.fillStyle = rich ? col : tint(col, -0.2 * Math.cos((p0 + p1) / 2) - 0.03);
    ctx.fill();
  };
  if (ph === null) {
    for (let k = 0; k < n; k++) facet((k / n) * PI, ((k + 1) / n) * PI, cols[k % cols.length]);
  } else {
    const step = TAU / n, s0 = ((ph % TAU) + TAU) % TAU;
    for (let k = 0; k < n; k++) {
      const s = (s0 + k * step) % TAU, col = cols[k % cols.length];
      if (s < PI) facet(s, Math.min(PI, s + step), col);
      if (s + step > TAU) facet(0, Math.min(PI, s + step - TAU), col);
    }
  }
  if (ink || rich) {
    ctx.beginPath();
    ctx.ellipse(x, y0, a0, b0, 0, 0, PI);
    ctx.ellipse(x, y1, a1, b1, 0, PI, 0, true);
    ctx.closePath();
    gloss(ctx, x, Math.max(a0, a1)); if (z1 - z0 > 0.5) wallShade(ctx, x, y1, y0 + b0 - y1, 0, 0.8);
    if (ink) { ctx.strokeStyle = ink; ctx.lineWidth = 1; ctx.stroke(); }
  }
  if (top) { ell(ctx, u, v, z1, r1, top); sheen(ctx, x, a1); if (ink) { ctx.strokeStyle = ink; ctx.lineWidth = 1; ctx.stroke(); } }
}
// Pointed round roof in n panels. ph turns the panels round the middle.
export function tent(ctx, u, v, z0, z1, r, cols, n, ph = 0, ink = INK) {
  const x = X(u, v), y0 = Y(u, v, z0), ya = Y(u, v, z1), rx = r * RX, ry = r * RY, step = TAU / n;
  // far side first; the near panels cover it when the roof is steep
  for (let pass = 0; pass < 2; pass++) {
    for (let k = 0; k < n; k++) {
      const p0 = ph + k * step, m = p0 + step / 2;
      if ((Math.sin(m) >= 0) !== (pass === 1)) continue;
      ctx.beginPath(); ctx.moveTo(x, ya); ctx.ellipse(x, y0, rx, ry, 0, p0, p0 + step); ctx.closePath();
      ctx.fillStyle = tint(cols[k % cols.length], (rich ? -0.04 : -0.12) * Math.cos(m) - (pass ? 0 : 0.05));
      ctx.fill();
    }
  }
  if (rich) {
    // cloth: bright on the left, sagging a little darker towards the rim, with light along the seams
    ctx.beginPath(); ctx.moveTo(x, ya); ctx.lineTo(x - rx, y0); ctx.ellipse(x, y0, rx, ry, 0, PI, 0, true); ctx.closePath();
    gloss(ctx, x, rx, 0.95); clothShade(ctx, x, ya, y0 + ry - ya);
    ctx.beginPath();
    for (let k = 0; k < n; k++) { const p0 = ph + k * step; if (Math.sin(p0) > 0.05) { ctx.moveTo(x - 0.8, ya); ctx.lineTo(x + Math.cos(p0) * rx - 0.9, y0 + Math.sin(p0) * ry); } }
    ctx.strokeStyle = 'rgba(255,255,250,0.3)'; ctx.lineWidth = 0.9; ctx.stroke();
  }
  if (ink) {
    // seams, and the rim on the near side
    ctx.beginPath();
    ctx.ellipse(x, y0, rx, ry, 0, 0, PI);
    for (let k = 0; k < n; k++) { const p0 = ph + k * step; ctx.moveTo(x, ya); ctx.lineTo(x + Math.cos(p0) * rx, y0 + Math.sin(p0) * ry); }
    ctx.strokeStyle = ink; ctx.lineWidth = 0.8; ctx.stroke();
  }
}

// A little lamp. By day a pale dot, at night it glows; k staggers the blinking.
// Bulbs are only collected here and then drawn together by lamps(), which is much cheaper.
export const LAMPS_ON = [], LAMPS_OFF = [];
export function bulb(ctx, p, k = 0) { (Math.sin(T * 5 + k * 2.4) > -0.3 ? LAMPS_ON : LAMPS_OFF).push(p[0], p[1]); }
// bulbs along the near edge of a round rim
export function rimBulbs(ctx, u, v, z, r, n, k0 = 0) {
  const x = X(u, v), y = Y(u, v, z);
  for (let k = 0; k < n; k++) {
    const p = ((k + 0.5) / n) * PI;
    bulb(ctx, [x + Math.cos(p) * r * RX, y + Math.sin(p) * r * RY], k + k0);
  }
  lamps(ctx);
}
export function glow(ctx, p, r, col, a) { ctx.globalAlpha *= a; dot(ctx, p, r, col); ctx.globalAlpha /= a; }
// a pennant flying to the right from p
export function pennant(ctx, p, len, col, ph = 0) {
  const w = Math.sin(T * 6 + ph), x = p[0], y = p[1], h = len * 0.56;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + len * 0.5, y + w * 1.6, x + len, y + h * 0.5 + w * 1.3);
  ctx.quadraticCurveTo(x + len * 0.5, y + h * 0.7 - w * 1.2, x, y + h);
  ctx.closePath();
  ctx.fillStyle = col; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.stroke();
}
// a small flag on a mast, h levels tall
export function mastFlag(ctx, u, v, z, h, col, ph = 0) {
  const a = pt(u, v, z), b = [a[0], a[1] - h * 16];
  line(ctx, a, b, '#6b6f80', 1.2);
  pennant(ctx, b, 9, col, ph);
  dot(ctx, b, 1.4, '#ffd23f');
}

// every other slice of a level disc, as on a carousel floor; rot turns them
export function wedges(ctx, u, v, z, r, rot, n, fill) {
  const x = X(u, v), y = Y(u, v, z), step = TAU / n;
  ctx.beginPath();
  for (let k = 0; k < n; k++) {
    const a0 = rot + k * step + PI / 4;
    ctx.moveTo(x, y); ctx.ellipse(x, y, r * RX, r * RY, 0, a0, a0 + step / 2); ctx.closePath();
  }
  ctx.fillStyle = fill; ctx.fill();
}
// adds a four-cornered shape to the path being built
export function quad(ctx, a, b, c, d) { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); }
// upright pole w pixels wide; cheap, as it is only rectangles on screen
export function post(ctx, u, v, z0, z1, w, col, dark) {
  const x = X(u, v), y0 = Y(u, v, z0), y1 = Y(u, v, z1);
  ctx.fillStyle = INK2; ctx.fillRect(x - w / 2 - 0.7, y1 - 0.7, w + 1.4, y0 - y1 + 1.4);
  ctx.fillStyle = col; ctx.fillRect(x - w / 2, y1, w, y0 - y1);
  ctx.fillStyle = dark; ctx.fillRect(x + w / 6, y1, w / 3, y0 - y1);
  if (w > 2) { ctx.fillStyle = 'rgba(255,255,250,0.6)'; ctx.fillRect(x - w * 0.34, y1, w * 0.2, y0 - y1); }
}
// many dots in one go; a holds x, y pairs
export function spots(ctx, a, r, col) {
  ctx.fillStyle = col; ctx.beginPath();
  for (let i = 0; i < a.length; i += 2) { ctx.moveTo(a[i] + r, a[i + 1]); ctx.arc(a[i], a[i + 1], r, 0, 6.3); }
  ctx.fill();
}
// draws the bulbs collected by bulb() so far
export function lamps(ctx) {
  if (night > 0.3) {
    if (LAMPS_ON.length) { ctx.globalAlpha *= 0.3; spots(ctx, LAMPS_ON, 5, '#ffd95a'); ctx.globalAlpha /= 0.3; spots(ctx, LAMPS_ON, 1.9, '#fff6c8'); }
    if (LAMPS_OFF.length) spots(ctx, LAMPS_OFF, 1.3, '#ffd95a');
  } else {
    if (LAMPS_ON.length) spots(ctx, LAMPS_ON, 1.25, '#fffbe6');
    if (LAMPS_OFF.length) spots(ctx, LAMPS_OFF, 1.25, '#f0d98e');
  }
  LAMPS_ON.length = 0; LAMPS_OFF.length = 0;
}
export function slab(ctx, o, top = '#f4f0f8') {
  const w = o.w / 2 - 0.06, h = o.h / 2 - 0.06;
  box(ctx, -w, -h, w, h, 0, 0.18, '#dcd5e6', '#c5bdd2', '#aba3ba');
  flat(ctx, -w + 0.09, -h + 0.09, w - 0.09, h - 0.09, 0.18, top);
}
export const TOY = ['#ef476f', '#ffd23f', '#06d6a0', '#3b8ed0', '#9b5de5', '#f78c1f'];
export const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
// Makes the current path a circle standing upright round c, r tiles wide: flat on a wall that looks
// to the lower left (side 0) or to the lower right (side 1). Fill or stroke it afterwards.
export function hoop(ctx, c, r, side) {
  ctx.save();
  ctx.transform(side ? -32 * r : 32 * r, 16 * r, 0, -16 * r * K, c[0], c[1]);
  ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU);
  ctx.restore();
}
// every other slice of such a circle, turned by rot
export function hoopWedges(ctx, c, r, side, rot, n, fill) {
  ctx.save();
  ctx.transform(side ? -32 * r : 32 * r, 16 * r, 0, -16 * r * K, c[0], c[1]);
  ctx.beginPath();
  for (let k = 0; k < n; k++) { const a0 = rot + (k * TAU) / n; ctx.moveTo(0, 0); ctx.arc(0, 0, 1, a0, a0 + PI / n); ctx.closePath(); }
  ctx.restore();
  ctx.fillStyle = fill; ctx.fill();
}
// a five-pointed star round p
export function star(ctx, p, r, fill) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const an = -PI / 2 + (k * PI) / 5, q = k % 2 ? r * 0.45 : r;
    if (k) ctx.lineTo(p[0] + Math.cos(an) * q, p[1] + Math.sin(an) * q); else ctx.moveTo(p[0] + Math.cos(an) * q, p[1] + Math.sin(an) * q);
  }
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = Math.min(0.9, r * 0.35); ctx.stroke();
}

// ---------- drawing on planes ----------
// fn(g) then works in tiles on that plane, whatever way it faces, so windows, planks and letters come out right.
/** On the level at height z: x along u, y along v. */
export function onFlat(g, z, fn) { g.save(); g.transform(32, 16, -32, 16, ox, oy - z * 16); fn(g); g.restore(); }
/** On a wall that looks to the lower left (v fixed), from height z down: x along u, y downwards (a tile is K levels). */
export function onL(g, v, z, fn) { g.save(); g.transform(32, 16, 0, 16 * K, ox - v * 32, oy + v * 16 - z * 16); fn(g); g.restore(); }
/** On a wall that looks to the lower right (u fixed): x runs from the near corner to the back, so x = -v. */
export function onR(g, u, z, fn) { g.save(); g.transform(32, -16, 0, 16 * K, ox + u * 32, oy + u * 16 - z * 16); fn(g); g.restore(); }

// ---------- pictures of what stands still ----------
// The park's view (render.js) says which canvas it draws on and at what scale. There the still parts of a ride are painted
// once and copied from then on; anywhere else (the build menu, a preview) they are simply painted.
const stage = { ctx: null, a: 1, e: 0, f: 0, s: 1, n: 0, made: 0, plain: true };
const stills = new Map();
let held = 0;
/** ms: how long this frame may spend making pictures. */
export function setStage(ctx, px, s, ms) { stage.ctx = ctx; stage.a = px.a; stage.e = px.e; stage.f = px.f; stage.s = s; spare = ms; stage.n++; stage.made = 0; stage.plain = true; }
/** Between these the canvas is squeezed or turned, so pictures are laid in by its own measures. */
export function bent(on) { stage.plain = !on; }
/** The pictures kept, by name (for checking). */
export const allStills = () => stills;
export function clearStills() { stills.clear(); held = 0; }
const ROOM = 34e6; // pixels all pictures together may have
function tidy() {
  const L = [...stills.entries()].filter(([, c]) => c.used < stage.n - 40).sort((p, q) => p[1].used - q[1].used);
  for (const [k, c] of L) { if (held < ROOM * 0.7) break; held -= c.px; stills.delete(k); }
}
function direct(ctx, paint) { const x = ox, y = oy, was = stage.ctx; stage.ctx = null; ctx.save(); ctx.translate(x, y); setOrigin(0, 0); paint(ctx); ctx.restore(); setOrigin(x, y); stage.ctx = was; }
let boxes = BOX;
/** Other edges than those in boxes.js (tools/boxes.mjs measures without any). */
export function useBoxes(b) { boxes = b; clearStills(); }
/** Paints paint(ctx) round the origin, or copies the picture of it. l t r b: how far it may reach to the left, top, right
 *  and bottom in world pixels; boxes.js knows how far it really does. */
export function still(ctx, key, l, t, r, b, paint) {
  if (ctx !== stage.ctx) { direct(ctx, paint); return; }
  const B = boxes[key], plain = key; if (B) { l = B[0]; t = B[1]; r = B[2]; b = B[3]; }
  if (night > 0.3) key += '*';
  if (!keptRich) key += '-';
  let c = stills.get(key);
  if (!c || c.s !== stage.s) {
    // short of time, the picture for the other time of day or another size will do for a moment
    const other = c || stills.get(night > 0.3 ? plain : plain + '*') || stills.get(plain + '-');
    if (canMake() || (!other && stage.made < 24)) {
      const s = stage.s, dx = Math.ceil(l * s) + 1, dy = Math.ceil(t * s) + 1, w = dx + Math.ceil(r * s) + 1, h = dy + Math.ceil(b * s) + 1;
      if (c) held -= c.px;
      const cv = c ? c.cv : document.createElement('canvas'), x = ox, y = oy;
      cv.width = w; cv.height = h;
      const g = cv.getContext('2d');
      g.setTransform(s, 0, 0, s, dx, dy);
      setOrigin(0, 0); stage.ctx = null; make(() => paint(g)); stage.ctx = ctx; setOrigin(x, y);
      c = { cv, s, dx, dy, px: w * h, used: stage.n };
      stills.set(key, c); held += w * h; stage.made++;
      if (held > ROOM) tidy();
    } else if (other) c = other;
    else { direct(ctx, paint); return; }
  }
  c.used = stage.n;
  if (c.s === stage.a && stage.plain) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(c.cv, Math.round(ox * stage.a + stage.e) - c.dx, Math.round(oy * stage.a + stage.f) - c.dy);
    ctx.setTransform(stage.a, 0, 0, stage.a, stage.e, stage.f);
  } else ctx.drawImage(c.cv, ox - c.dx / c.s, oy - c.dy / c.s, c.cv.width / c.s, c.cv.height / c.s);
}
/** Such a picture of something small that moves about, at p. */
export function stillAt(ctx, key, p, l, t, r, b, paint) {
  const x = ox, y = oy;
  setOrigin(p[0], p[1]); still(ctx, key, l, t, r, b, paint); setOrigin(x, y);
}
