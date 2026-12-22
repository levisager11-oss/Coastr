// The 23 rides, drawn in code. What stands still on a ride is painted once and kept as a picture (layer, plot); what
// moves is drawn live on top. All of it round the middle of the ride: u and v in tiles, heights in levels.
import { RIDES } from './data.js';
import { ox, oy, night, T, setTime, X, Y, INK, INK2, SHADE, K, PI, TAU, RX, RY, poly, pt, box, wallL, wallR, flat, ell, cyl, cone, line, beam, dot, ring, ball, bulge,
  tint, tower, tent, LAMPS_ON, LAMPS_OFF, bulb, rimBulbs, glow, mastFlag, wedges, quad, post, spots, lamps, TOY, smooth, hoop, hoopWedges, star, gloss, wallShade, clothShade, sheen, rich,
  onFlat, onL, onR, still, stillAt } from './draw.js';
import { plot, footing, footingBox, blocks, boards, checks, rounds, specks, turf, shingles, edges, windowAt, doorAt, planter, ropes, booth, barrel, crate, motor, foot, within, lin, rad } from './kit.js';
import { head, rider } from './people.js';
import { paintScenery } from './scenery.js';
import { shade } from './iso.js';
import { SCN } from './data.js';

// Height of each ride in levels, for badges and click areas.
export const RIDE_TOP = {
  carousel: 4.5, castle: 2.6, teacups: 2.2, ferris: 6.9, swing: 5.2, pirate: 4.8, bumper: 3.1, haunted: 5.7, drop: 10.4,
  slide: 6.8, maze: 2.2, tower: 10.2, octopus: 3.6, tumbler: 4.6, slingshot: 10.6,
  planes: 4.0, minigolf: 3.8, funhouse: 6.1, cinema: 4.9, pendulum: 7.0, darkride: 4.9, starwheel: 5.6, loopring: 6.4,
};

// colour sets for striped towers and roofs
const STRIPES = ['#ef476f', '#fff4dc'], CANDY = ['#fff4dc', '#ff8fab'], SUNNY = ['#ffd23f', '#ef476f'], SKY = ['#3b8ed0', '#5aa7e6'];
const GOLD = ['#ffcf4a'], PALE = ['#f4f6fa'], BLUE = ['#3b8ed0'];
const count = (o) => (o.riders ? o.riders.length : 0);
/** A part of a ride that stands still, up levels high. */
function layer(ctx, o, key, up, paint) { const s = (o.w + o.h) * 16; still(ctx, o.type + key + o.w + o.h, s + 14, s / 2 + up * 16, s + 14, s / 2 + 8, paint); }
/** The way a long ride lies: P(p, q, z) with p along it and q towards the viewer; front(q, z, fn) and end(p, z, fn) draw on its
 *  long wall and its end wall, x always running from left to right as you see it. */
function along(ctx, o) {
  const ax = o.w >= o.h ? 1 : 0, ay = 1 - ax, s = ax ? 1 : -1;
  return {
    ax, ay, s, P: (p, q, z) => pt(ax * p + ay * q, ay * p + ax * q, z),
    bx: (g, p0, q0, p1, q1, z0, z1, c0, c1, c2, ink) => (ax ? box(g, p0, q0, p1, q1, z0, z1, c0, c1, c2, ink) : box(g, q0, p0, q1, p1, z0, z1, c0, c1, c2, ink)),
    front: (g, q, z, fn) => (ax ? onL(g, q, z, fn) : onR(g, q, z, fn)), end: (g, p, z, fn) => (ax ? onR(g, p, z, fn) : onL(g, p, z, fn)),
    foot: (g, p, q, z, r, c) => foot(g, ax * p + ay * q, ay * p + ax * q, z, r, c),
  };
}
/** Draws on any plane given by a corner and two edges. */
function onPlane(g, o, a, b, fn) { g.save(); g.transform(a[0] - o[0], a[1] - o[1], b[0] - o[0], b[1] - o[1], o[0], o[1]); fn(g); g.restore(); }
/** Scenery used as decoration: a bush, a tree, scaled. */
function plant(g, id, u, v, z, k, look = 0.3) { const p = pt(u, v, z); g.save(); g.translate(p[0], p[1]); g.scale(k, k); paintScenery(g, SCN[id], 0, 0, look, 0, 3 * k); g.restore(); }
// a cloth or a panel edge with light bulbs or studs along it, in gold
const gold = (g, x0, y0, x1, y1) => lin(g, x0, y0, x1, y1, '#fff0a8', '#ffcf4a', '#d99a1c', '#ffe58a');
const EDGE = 'rgba(40,24,60,0.5)';
function lattice(ctx, a, b, w, col, n) {
  // a girder made of two rails with a zigzag between them
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * w / 2, ny = (dx / l) * w / 2;
  ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
  for (const [c, t] of [[INK2, 1.9], [col, 1]]) {
    ctx.beginPath(); ctx.moveTo(a[0] + nx, a[1] + ny);
    for (let k = 1; k <= n; k++) { const s = k % 2 ? -1 : 1, f = k / n; ctx.lineTo(a[0] + dx * f + nx * s, a[1] + dy * f + ny * s); }
    ctx.strokeStyle = c; ctx.lineWidth = t; ctx.stroke();
  }
  for (const s of [1, -1]) { const p = [a[0] + nx * s, a[1] + ny * s], q = [b[0] + nx * s, b[1] + ny * s]; line(ctx, p, q, INK2, 2.6); line(ctx, p, q, s * (nx * -0.6 + ny * -0.8) > 0 ? shade(col, 0.25) : shade(col, -0.12), 1.7); }
}

// ---------- carousel ----------
const COAT = ['#fdfdfb', '#c98b5a', '#4a3f4a', '#f3dcae'], MANE = ['#c3cbdc', '#6b4226', '#f4efe6', '#d9a441'];
function horseArt(g, k, d) {
  const c = COAT[k % 4], m = MANE[k % 4], s = TOY[k % 6], dk = shade(c, -0.2);
  g.save(); g.scale(d, 1); g.lineCap = 'round'; g.lineJoin = 'round';
  const leg = (x, y, kx, ky, fx, fy, col) => { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(kx, ky, fx, fy); g.strokeStyle = EDGE; g.lineWidth = 2.7; g.stroke(); g.strokeStyle = col; g.lineWidth = 1.8; g.stroke(); g.beginPath(); g.arc(fx, fy, 1.1, 0, TAU); g.fillStyle = '#4a3a3a'; g.fill(); };
  leg(-3.6, 1.6, -6.6, 3, -7.6, 6.2, dk); leg(3.6, 1.6, 7, 2, 8, 4.6, dk);
  // tail
  g.beginPath(); g.moveTo(-6, -1.4); g.bezierCurveTo(-10.4, -3, -9.6, 3, -11.4, 4.4); g.bezierCurveTo(-8.4, 4.6, -7.4, 1.6, -5.6, 1); g.closePath(); g.fillStyle = m; g.fill(); g.strokeStyle = EDGE; g.lineWidth = 0.6; g.stroke();
  // body, neck and head in one line
  g.beginPath(); g.moveTo(-6.4, 0.6); g.bezierCurveTo(-7.4, -3.6, -3, -4, 0, -3.2); g.bezierCurveTo(2, -3.2, 2.6, -5.4, 3.6, -8.6); g.bezierCurveTo(4.2, -10.6, 6, -11, 7.4, -10.2); g.lineTo(11, -7.8); g.bezierCurveTo(12, -6.8, 11.2, -5.4, 9.8, -5.8); g.lineTo(7.4, -6.4); g.bezierCurveTo(7, -4, 7.2, -1.6, 6, 0.8); g.bezierCurveTo(4.6, 3.8, -5.4, 4.4, -6.4, 0.6); g.closePath();
  g.fillStyle = lin(g, 0, -9, 0, 4, shade(c, 0.12), c, shade(c, -0.24)); g.fill(); g.strokeStyle = EDGE; g.lineWidth = 0.8; g.stroke();
  leg(-4.4, 2, -5, 4.6, -3, 6.8, c); leg(4.4, 1.8, 5.6, 4.4, 3.8, 6.4, c);
  g.beginPath(); g.moveTo(5.6, -11); g.lineTo(6, -13); g.lineTo(7.2, -10.6); g.closePath(); g.fillStyle = c; g.fill(); g.strokeStyle = EDGE; g.lineWidth = 0.6; g.stroke();
  // mane
  g.beginPath(); g.moveTo(6.2, -11.2); g.bezierCurveTo(2.6, -11.6, 1.4, -7.4, 0.4, -5); g.bezierCurveTo(1.8, -5.6, 1.6, -4, 1.4, -2.8); g.bezierCurveTo(3.4, -4, 4, -7.6, 6.2, -9.6); g.closePath(); g.fillStyle = m; g.fill(); g.stroke();
  // saddle and bridle
  g.beginPath(); g.moveTo(-3, -3.7); g.quadraticCurveTo(0, -2.8, 2.4, -3.4); g.lineTo(2.2, 1.6); g.quadraticCurveTo(0, 2.6, -2.6, 1.8); g.closePath(); g.fillStyle = lin(g, 0, -4, 0, 2, shade(s, 0.2), s, shade(s, -0.2)); g.fill(); g.strokeStyle = '#ffd23f'; g.lineWidth = 0.9; g.stroke();
  g.beginPath(); g.ellipse(-0.3, -4.1, 2.9, 1, 0, 0, TAU); g.fillStyle = shade(s, -0.25); g.fill();
  g.strokeStyle = '#ffd23f'; g.lineWidth = 0.75; g.beginPath(); g.moveTo(8.4, -9.4); g.lineTo(8, -6.4); g.moveTo(9, -7); g.quadraticCurveTo(5, -4.4, 2, -4); g.stroke();
  g.beginPath(); g.arc(7.6, -8.7, 0.55, 0, TAU); g.fillStyle = '#2b2338'; g.fill();
  g.restore();
}
function carousel(ctx, o) {
  const a = o.anim || 0, rot = a * 0.9, nr = count(o);
  plot(ctx, o, 'carousel', (g) => {
    g.fillStyle = '#eadfd6'; g.fillRect(-1, -1, 2, 2);
    rounds(g, [[0.98, 1.08, 40, ['#e9b84a', '#f5cf6d']], [1.08, 1.26, 36, ['#f0ded4', '#e6cbc2', '#f7e9df']], [1.26, 1.44, 42, ['#e4a9ae', '#edbcbb']], [0.8, 0.98, 30, ['#f0ded4', '#e6cbc2']]]);
  }, (g, w, h, z) => { for (const [u, v, k] of [[-0.8, -0.8, 0], [0.8, -0.8, 1], [-0.8, 0.8, 2], [0.8, 0.8, 0]]) planter(g, u, v, z, 0.12, k); });
  layer(ctx, o, 'base', 1, (g) => {
    footing(g, 0, 0, 0.18, 0.96);
    cyl(g, 0, 0, 0.18, 0.26, 0.97, '#c9b8b0', '#f1e6de'); cyl(g, 0, 0, 0.26, 0.44, 0.91, '#c22f53', '#ffeccb', INK2);
    // painted panels round the rim, with gold frames
    const x = X(0, 0), y0 = Y(0, 0, 0.35);
    for (let k = 0; k < 13; k++) { const p = ((k + 0.5) / 13) * PI, w = Math.sin(p) * 5 + 1; g.beginPath(); g.ellipse(x + Math.cos(p) * 0.912 * RX, y0 + Math.sin(p) * 0.912 * RY, w * 0.55, 1, 0, 0, TAU); g.fillStyle = k % 2 ? '#ffe08a' : '#fff4dc'; g.fill(); }
    for (const z of [0.28, 0.43]) { g.beginPath(); g.ellipse(x, Y(0, 0, z), 0.914 * RX, 0.914 * RY, 0, 0, PI); g.strokeStyle = '#ffcf4a'; g.lineWidth = 1; g.stroke(); }
  });
  // the turning floor: boards from the middle out
  const fx = X(0, 0), fy = Y(0, 0, 0.44);
  wedges(ctx, 0, 0, 0.44, 0.86, rot, 8, '#f3c98a');
  ctx.beginPath(); for (let k = 0; k < 24; k++) { const an = rot + (k * TAU) / 24; ctx.moveTo(fx, fy); ctx.lineTo(fx + Math.cos(an) * 0.86 * RX, fy + Math.sin(an) * 0.86 * RY); } ctx.strokeStyle = 'rgba(120,70,40,0.28)'; ctx.lineWidth = 0.6; ctx.stroke();
  ell(ctx, 0, 0, 0.44, 0.86, null, '#e2a94e'); ell(ctx, 0.05, -0.04, 0.44, 0.42, 'rgba(40,20,60,0.16)');
  rimBulbs(ctx, 0, 0, 0.32, 0.92, 9);

  const n = 12, R = 0.96, zr = 2.7, zv = 2.38, step = TAU / n, top = [], low = [];
  for (let k = 0; k <= n; k++) { const cu = Math.cos(rot + k * step) * R, sv = Math.sin(rot + k * step) * R; top.push(pt(cu, sv, zr)); low.push(pt(cu, sv, zv)); }
  const near = (k) => { const m = rot + (k + 0.5) * step; return Math.cos(m) + Math.sin(m) > 0; };
  // the far side of the canopy, seen from inside: dark cloth with a row of little lamps
  ctx.beginPath(); ctx.ellipse(fx, Y(0, 0, zr), R * RX, R * RY, 0, 0, TAU); ctx.fillStyle = '#7d2440'; ctx.fill();
  ctx.beginPath(); for (let k = 0; k < n; k++) if (!near(k)) quad(ctx, top[k], top[k + 1], low[k + 1], low[k]); ctx.fillStyle = '#a8324a'; ctx.fill();
  const horses = [];
  for (let k = 0; k < 8; k++) { const an = rot + (k * PI) / 4, r = k % 2 ? 0.7 : 0.55; horses.push({ u: Math.cos(an) * r, v: Math.sin(an) * r, k, dir: Math.sin(an) + Math.cos(an) > 0 ? -1 : 1 }); }
  horses.sort((p, q) => p.u + p.v - q.u - q.v);
  const horse = (hh) => {
    const z = 0.86 + 0.17 * Math.sin(a * 3 + hh.k * 1.7), x = X(hh.u, hh.v), y = Y(hh.u, hh.v, z), p0 = [x, Y(hh.u, hh.v, 0.44)], p1 = [x, Y(hh.u, hh.v, 2.64)];
    line(ctx, p0, p1, INK2, 2.6); line(ctx, p0, p1, '#f0b93a', 1.7); line(ctx, [x - 0.4, p0[1]], [x - 0.4, p1[1]], '#fff0b0', 0.6);
    stillAt(ctx, 'horse' + (hh.k % 6) + (hh.k % 4) + hh.dir, [x, y], 14, 15, 14, 10, (g) => horseArt(g, hh.k, hh.dir));
    if (nr > hh.k) rider(ctx, [x - hh.dir * 0.3, y - 3.8], hh.k);
  };
  for (const hh of horses) if (hh.u + hh.v < 0) horse(hh);
  // the middle: panels with oval mirrors in gold frames
  tower(ctx, 0, 0, 0.44, 2.64, 0.23, 0.23, CANDY, null, 12, rot + PI / 4);
  for (let k = 0; k < 6; k++) {
    const an = rot + (k + 0.25) * (PI / 3), f = Math.cos(an) + Math.sin(an);
    if (f < 0.25) continue;
    const p = pt(Math.cos(an) * 0.225, Math.sin(an) * 0.225, 1.56), w = f * 2.6;
    ctx.beginPath(); ctx.ellipse(p[0], p[1], w + 0.8, 7.4, 0, 0, TAU); ctx.fillStyle = '#e0a52a'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(p[0], p[1], w, 6.2, 0, 0, TAU); ctx.fillStyle = night > 0.3 ? '#ffe9a8' : '#cdeaf8'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(p[0] - w * 0.3, p[1] - 1.6, w * 0.3, 3, 0, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
  }
  cyl(ctx, 0, 0, 0.44, 0.6, 0.27, '#ffcf4a', null); cyl(ctx, 0, 0, 2.26, 2.44, 0.25, '#ffcf4a', null);
  for (const hh of horses) if (hh.u + hh.v >= 0) horse(hh);
  // the near side of the canopy's frill: scalloped, with a gold braid
  for (let c = 0; c < 2; c++) {
    ctx.beginPath();
    for (let k = c; k < n; k += 2) { if (!near(k)) continue; const a0 = low[k], b0 = low[k + 1], q = [(a0[0] + b0[0]) / 2, (a0[1] + b0[1]) / 2 + 7]; ctx.moveTo(top[k][0], top[k][1]); ctx.lineTo(top[k + 1][0], top[k + 1][1]); ctx.lineTo(b0[0], b0[1]); ctx.quadraticCurveTo(q[0], q[1], a0[0], a0[1]); ctx.closePath(); }
    ctx.fillStyle = c ? '#fff4dc' : '#ef476f'; ctx.fill(); gloss(ctx, fx, R * RX, 0.9); ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.stroke();
  }
  for (let c = 0; c < 2; c++) { ctx.beginPath(); for (let k = 0; k < n; k++) { if (!near(k)) continue; const a0 = c ? top[k] : low[k], b0 = c ? top[k + 1] : low[k + 1]; ctx.moveTo(a0[0], a0[1]); if (c) ctx.lineTo(b0[0], b0[1]); else ctx.quadraticCurveTo((a0[0] + b0[0]) / 2, (a0[1] + b0[1]) / 2 + 7, b0[0], b0[1]); } ctx.strokeStyle = '#ffcf4a'; ctx.lineWidth = 1.3; ctx.stroke(); }
  for (let k = 0; k < n; k++) if (near(k)) star(ctx, [(top[k][0] + low[k + 1][0]) / 2, (top[k][1] + low[k + 1][1]) / 2 + 0.6], 2.4, k % 2 ? '#ef476f' : '#ffd23f');
  tent(ctx, 0, 0, zr, 3.82, R, STRIPES, n, rot + PI / 4);
  for (let k = 0; k < n; k++) if (near(k) || near((k + n - 1) % n)) bulb(ctx, [top[k][0], top[k][1] + 0.3], k);
  lamps(ctx);
  tower(ctx, 0, 0, 3.62, 3.84, 0.12, 0.15, GOLD, '#fff0a8', 3);
  mastFlag(ctx, 0, 0, 3.92, 0.5, '#3b8ed0', 1);
  ball(ctx, pt(0, 0, 3.98), 3, '#ffd23f');
}

// ---------- teacups ----------
function teacups(ctx, o) {
  const a = o.anim || 0, rot = a * 0.7, nr = count(o), P = 0.84, zp = 2.02;
  plot(ctx, o, 'teacups', (g, w, h) => {
    checks(g, -w, -h, w, h, 0.2, '#fbe9ef', '#f3bfd0'); rounds(g, [[0.9, 0.99, 34, ['#8fd8cb', '#b5eae0']], [0.99, 1.04, 34, ['#ffffff']]]);
  }, (g) => { footing(g, 0, 0, 0.18, 0.92); }, 20);
  const lampPost = (u, v) => {
    post(ctx, u, v, 0.18, zp, 2.2, '#f7f3fb', '#b9adcb'); cyl(ctx, u, v, 0.18, 0.32, 0.065, '#ff8fb3', null);
    const p = pt(u, v, zp + 0.12); if (night > 0.3) glow(ctx, p, 7, '#ffe680', 0.3);
    ball(ctx, p, 3.2, night > 0.3 ? '#fff6c8' : '#fff0b8');
  };
  // lamps and little flags on a string between two posts
  const festoon = (u0, v0, u1, v1, k0) => {
    const A = pt(u0, v0, zp), B = pt(u1, v1, zp), mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2 + 11, at = (f) => { const g = 1 - f; return [g * g * A[0] + 2 * g * f * mx + f * f * B[0], g * g * A[1] + 2 * g * f * my + f * f * B[1]]; };
    ctx.strokeStyle = 'rgba(60,50,80,0.6)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.quadraticCurveTo(mx, my, B[0], B[1]); ctx.stroke();
    for (let k = 0; k < 6; k++) { const p = at((k + 0.5) / 6), q = at((k + 0.72) / 6), r = at((k + 0.94) / 6); poly(ctx, [q, r, [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2 + 4.4]], TOY[(k + k0) % 6]); bulb(ctx, [p[0], p[1] + 0.8], k + k0); }
  };
  lampPost(-P, -P); festoon(-P, -P, -P, P, 0); festoon(-P, -P, P, -P, 3); lamps(ctx);
  layer(ctx, o, 'base', 1, (g) => {
    cyl(g, 0, 0, 0.18, 0.36, 0.9, '#1fa89b', '#d3f7ef', INK2);
    const x = X(0, 0), y = Y(0, 0, 0.27); for (let k = 0; k < 15; k++) { const p = ((k + 0.5) / 15) * PI; g.beginPath(); g.arc(x + Math.cos(p) * 0.9 * RX, y + Math.sin(p) * 0.9 * RY, 1.2, 0, TAU); g.fillStyle = k % 2 ? '#ffd23f' : '#fff'; g.fill(); }
  });
  wedges(ctx, 0, 0, 0.36, 0.84, rot, 8, '#9fe6d8');
  ell(ctx, 0, 0, 0.36, 0.84, null, 'rgba(255,255,255,0.85)'); ell(ctx, 0, 0, 0.36, 0.8, null, 'rgba(31,168,155,0.5)');
  const cups = [];
  for (let k = 0; k < 4; k++) { const an = rot + (k * PI) / 2; cups.push({ u: Math.cos(an) * 0.53, v: Math.sin(an) * 0.53, k }); }
  for (const c of cups) ell(ctx, c.u + 0.05, c.v - 0.04, 0.36, 0.33, 'rgba(24,16,58,0.18)');
  cups.push({ u: 0, v: 0, k: -1 });
  cups.sort((p, q) => p.u + p.v - q.u - q.v);
  const pot = () => {
    const sa = -rot * 1.4, su = Math.cos(sa), sv = Math.sin(sa), c = pt(0, 0, 0.78);
    const spout = () => {
      const s0 = pt(su * 0.14, sv * 0.14, 0.62), s1 = pt(su * 0.33, sv * 0.33, 0.72), s2 = pt(su * 0.36, sv * 0.36, 1.1);
      for (const [w, col] of [[4.6, INK2], [3.4, '#ffffff']]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.quadraticCurveTo(s1[0], s1[1], s2[0], s2[1]); ctx.stroke(); }
    };
    const grip = () => {
      const g0 = pt(-su * 0.17, -sv * 0.17, 1.0), g1 = pt(-su * 0.17, -sv * 0.17, 0.52), gm = pt(-su * 0.44, -sv * 0.44, 0.84);
      for (const [w, col] of [[3.2, INK2], [2.2, '#ff70a6']]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(g0[0], g0[1]); ctx.quadraticCurveTo(gm[0], gm[1], g1[0], g1[1]); ctx.stroke(); }
    };
    if (su + sv < 0) spout(); else grip();
    stillAt(ctx, 'teapot', c, 13, 16, 13, 12, (g) => {
      g.beginPath(); g.ellipse(0, 0, 10.4, 8.8, 0, 0, TAU); g.fillStyle = '#ffffff'; g.fill(); bulge(g, 0, 0, 10.4, 8.8, 0.8); g.strokeStyle = INK2; g.lineWidth = 0.9; g.stroke();
      g.save(); g.beginPath(); g.ellipse(0, 0, 10, 8.4, 0, 0, TAU); g.clip(); g.fillStyle = 'rgba(255,112,166,0.85)'; for (let k = -2; k < 3; k++) { g.beginPath(); g.arc(k * 4.6, 1.8 + Math.abs(k) * -0.5, 1.5, 0, TAU); g.fill(); } g.fillStyle = '#6cc27a'; for (let k = -2; k < 3; k++) { g.beginPath(); g.ellipse(k * 4.6 + 2, 3.4 - Math.abs(k) * 0.5, 1.2, 0.6, 0.6, 0, TAU); g.fill(); } g.restore();
      g.beginPath(); g.ellipse(0, -6.4, 6, 2.6, 0, 0, TAU); g.fillStyle = '#ffc3d8'; g.fill(); g.stroke();
      g.beginPath(); g.ellipse(0, -8, 5.2, 3.6, 0, PI, 0); g.closePath(); g.fillStyle = '#ff70a6'; g.fill(); bulge(g, 0, -8, 5.2, 4, 0.7); g.stroke(); ball(g, [0, -12.6], 1.9, '#ffd23f');
    });
    if (su + sv < 0) grip(); else spout();
  };
  for (const c of cups) {
    if (c.k < 0) { pot(); continue; }
    const col = TOY[c.k], ca = a * 3 + c.k, x = X(c.u, c.v);
    ell(ctx, c.u, c.v, 0.4, 0.3, tint(col, 0.55), INK2); ell(ctx, c.u, c.v, 0.42, 0.2, '#ffffff', INK);
    const hu = Math.cos(ca) * 0.27, hv = Math.sin(ca) * 0.27, ear = () => { const p = pt(c.u + hu, c.v + hv, 0.66); ring(ctx, p, 3.2, INK2, 3); ring(ctx, p, 3.2, tint(col, 0.1), 1.9); };
    if (hu + hv < 0) ear();
    tower(ctx, c.u, c.v, 0.42, 0.94, 0.14, 0.245, [col], null, 3);
    // a band and dots round the cup, turning with it
    ctx.beginPath(); ctx.ellipse(x, Y(c.u, c.v, 0.86), 0.236 * RX, 0.236 * RY, 0, 0, PI); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); for (let k = 0; k < 6; k++) { const an = ca + (k * TAU) / 6, s = Math.sin(an); if (s < 0.12) continue; const px = x + Math.cos(an) * 0.2 * RX, py = Y(c.u, c.v, 0.68) + s * 0.2 * RY; ctx.moveTo(px + 1.4, py); ctx.arc(px, py, 1.4, 0, TAU); } ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
    ell(ctx, c.u, c.v, 0.94, 0.245, tint(col, 0.35), INK2); ell(ctx, c.u, c.v, 0.92, 0.2, tint(col, -0.34));
    if (hu + hv >= 0) ear();
    const m = Math.min(2, Math.max(0, nr - c.k * 2));
    for (let j = 0; j < m; j++) { const an = ca + j * PI; head(ctx, pt(c.u + Math.cos(an) * 0.1, c.v + Math.sin(an) * 0.1, 1.08), c.k * 2 + j, 2.9); }
    dot(ctx, pt(c.u, c.v, 0.98), 1.7, '#ffd23f');
  }
  lampPost(-P, P); lampPost(P, -P); festoon(-P, P, P, P, 1); festoon(P, -P, P, P, 4); lamps(ctx); lampPost(P, P);
}

// ---------- bouncy castle ----------
function castle(ctx, o) {
  const a = o.anim || 0, wob = 1 + 0.035 * Math.sin(a * 7) * (o.spin || 0), nr = count(o);
  plot(ctx, o, 'castle', (g, w, h) => {
    turf(g, -w, -h, w, h, '#7ec75c'); g.fillStyle = '#f0dfae'; g.beginPath(); g.ellipse(0.86, 0.3, 0.3, 0.42, 0, 0, TAU); g.fill(); specks(g, 0.6, 0, w, 0.7, 40, ['#d9bf83', '#fff1c8']);
  }, (g) => {
    footingBox(g, -0.8, -0.8, 0.8, 0.8, 0.18, 0.4, 0.2); motor(g, -0.9, 0.84, -0.62, 0.93, 0.18, 0.3, '#5aa7e6');
    for (const [u, v, c] of [[0.86, 0.62, '#ef476f'], [0.9, 0.72, '#3b8ed0'], [0.83, 0.8, '#ffd23f']]) { const p = pt(u, v, 0.2); g.fillStyle = c; g.beginPath(); g.ellipse(p[0] - 1.2, p[1], 1.6, 0.9, 0.3, 0, TAU); g.ellipse(p[0] + 1.6, p[1] + 0.8, 1.6, 0.9, 0.3, 0, TAU); g.fill(); }
  }, 20);
  // air-filled walls bulge between their seams: light on the left of each bulge
  const seams = (A, B, C, D, n, col) => {
    const m = (p, q, f) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    ctx.lineCap = 'butt';
    ctx.beginPath(); for (let k = 0; k < n; k++) { const f = (k + 0.3) / n, p = m(A, B, f), q = m(D, C, f); ctx.moveTo(p[0], p[1] + 1); ctx.lineTo(q[0], q[1] - 1); } ctx.strokeStyle = 'rgba(255,255,255,0.32)'; ctx.lineWidth = Math.hypot(B[0] - A[0], B[1] - A[1]) / n * 0.3; ctx.stroke();
    ctx.beginPath(); for (let k = 1; k < n; k++) { const p = m(A, B, k / n), q = m(D, C, k / n); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); } ctx.strokeStyle = col || 'rgba(90,16,60,0.34)'; ctx.lineWidth = 1; ctx.stroke();
  };
  const turret = (u, v, k) => {
    tower(ctx, u, v, 0.18, 1.5 * wob, 0.2, 0.175, BLUE, null, 3, null, INK2);
    ctx.beginPath(); for (const s of [-0.4, 0.05, 0.5]) { ctx.moveTo(X(u, v) + s * 8, Y(u, v, 0.2) + Math.sqrt(1 - s * s) * 4.4); ctx.lineTo(X(u, v) + s * 7.4, Y(u, v, 1.45 * wob) + Math.sqrt(1 - s * s) * 3.8); } ctx.strokeStyle = 'rgba(20,40,110,0.3)'; ctx.lineWidth = 0.9; ctx.stroke();
    cyl(ctx, u, v, 0.8 * wob, 0.98 * wob, 0.196, '#ffd23f', null, INK); cyl(ctx, u, v, 1.4 * wob, 1.56 * wob, 0.215, '#8fc4f0', '#bfe0fa', INK2);
    tent(ctx, u, v, 1.56 * wob, 2.2 * wob, 0.215, k % 2 ? ['#ffd23f', '#ff9f43'] : ['#ff70a6', '#ffd23f'], 8, 0.2, INK2);
    mastFlag(ctx, u, v, 2.18 * wob, 0.34, TOY[(k * 2) % 6], k * 1.7); ball(ctx, pt(u, v, 2.22 * wob), 1.8, '#fffaf0');
  };
  turret(-0.68, -0.68, 0);
  const B = 0.76, z1 = 0.75 * wob, z2 = 1.34 * wob;
  box(ctx, -B, -B, B, B, 0.18, z1, '#ffd86b', '#ef476f', '#cf3760', INK2);
  seams(pt(-B, B, z1), pt(B, B, z1), pt(B, B, 0.18), pt(-B, B, 0.18), 9); seams(pt(B, B, z1), pt(B, -B, z1), pt(B, -B, 0.18), pt(B, B, 0.18), 9);
  flat(ctx, -0.54, -0.54, 0.58, 0.58, z1, '#ffe9a3');
  ctx.beginPath(); for (let k = 1; k < 6; k++) { const m = -0.54 + k * 0.187, p = pt(m, -0.54, z1), q = pt(m, 0.58, z1), r = pt(-0.54, m, z1), s = pt(0.58, m, z1); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.moveTo(r[0], r[1]); ctx.lineTo(s[0], s[1]); } ctx.strokeStyle = 'rgba(200,130,20,0.32)'; ctx.lineWidth = 1; ctx.stroke();
  box(ctx, -B, -B, B, -0.58, z1, z2, '#ffb3c7', '#ef476f', '#cf3760', INK2); box(ctx, -B, -B, -0.58, B, z1, z2, '#ffb3c7', '#ef476f', '#cf3760', INK2);
  seams(pt(-0.58, -0.58, z2), pt(B, -0.58, z2), pt(B, -0.58, z1), pt(-0.58, -0.58, z1), 7); seams(pt(-0.58, B, z2), pt(-0.58, -0.58, z2), pt(-0.58, -0.58, z1), pt(-0.58, B, z1), 7);
  for (const m of [-0.4, -0.06, 0.28]) { box(ctx, m, -B, m + 0.2, -0.58, z2, z2 + 0.22 * wob, '#ffd9e4', '#ff7d99', '#e2496f'); box(ctx, -B, m, -0.58, m + 0.2, z2, z2 + 0.22 * wob, '#ffd9e4', '#ff7d99', '#e2496f'); }
  // a sun on the back walls
  hoop(ctx, pt(0.06, -0.58, 1.02 * wob), 0.14, 0); ctx.fillStyle = '#ffd23f'; ctx.fill(); ctx.strokeStyle = INK; ctx.stroke(); hoop(ctx, pt(-0.58, 0.06, 1.02 * wob), 0.14, 1); ctx.fillStyle = '#ffd23f'; ctx.fill(); ctx.stroke();
  const n = Math.min(5, nr);
  for (let k = 0; k < n; k++) {
    const u = -0.3 + (k % 3) * 0.3, v = -0.25 + ((k * 2) % 3) * 0.25, h = Math.abs(Math.sin(a * 5 + k * 1.3)), s = pt(u, v, z1);
    ctx.fillStyle = 'rgba(120,60,20,0.28)'; ctx.beginPath(); ctx.ellipse(s[0], s[1], 4 - h * 1.4, 2 - h * 0.7, 0, 0, TAU); ctx.fill();
    rider(ctx, pt(u, v, 0.84 + h * 0.7), k * 3);
  }
  box(ctx, -0.5, 0.58, 0.5, B, z1, 0.98 * wob, '#bfe0fa', '#3b8ed0', '#2f73ab', INK2); seams(pt(-0.5, B, 0.98 * wob), pt(0.5, B, 0.98 * wob), pt(0.5, B, z1), pt(-0.5, B, z1), 7, 'rgba(10,40,100,0.32)');
  box(ctx, 0.58, -0.5, B, 0.06, z1, 0.98 * wob, '#bfe0fa', '#3b8ed0', '#2f73ab', INK2); seams(pt(B, 0.06, 0.98 * wob), pt(B, -0.5, 0.98 * wob), pt(B, -0.5, z1), pt(B, 0.06, z1), 4, 'rgba(10,40,100,0.32)');
  turret(0.68, -0.68, 1);
  // a soft ramp to climb in
  poly(ctx, [pt(B, 0.1, z1), pt(B, 0.5, z1), pt(1.0, 0.5, 0.2), pt(1.0, 0.1, 0.2)], '#19d8a4', INK2); poly(ctx, [pt(B, 0.5, z1), pt(1.0, 0.5, 0.2), pt(B, 0.5, 0.2)], '#0db187', INK2);
  ctx.beginPath(); for (let k = 1; k < 5; k++) { const f = k / 5, p = pt(B + 0.24 * f, 0.12, z1 + (0.2 - z1) * f), q = pt(B + 0.24 * f, 0.48, z1 + (0.2 - z1) * f); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); } ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2; ctx.stroke();
  turret(-0.68, 0.68, 2); turret(0.68, 0.68, 3);
}

// ---------- ferris wheel ----------
function gondola(ctx, x, y, k, m) {
  stillAt(ctx, 'gondola' + (k % 6) + m, [x, y], 10, 4, 10, 20, (g) => {
    const c = TOY[k % 6];
    g.strokeStyle = INK2; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 4); g.stroke();
    // riders first, then the tub in front of them, posts and a scalloped roof
    g.fillStyle = night > 0.3 ? '#8a6a3a' : '#5b6d8f'; g.fillRect(-5.6, 5, 11.2, 7);
    if (m > 0) head(g, pt(0, 0, 0).map((q, i) => q + (i ? 8.1 : -2.5)), k * 2, 2.7);
    if (m > 1) head(g, pt(0, 0, 0).map((q, i) => q + (i ? 8.1 : 2.7)), k * 2 + 1, 2.7);
    g.beginPath(); g.moveTo(-6.6, 10.4); g.lineTo(6.6, 10.4); g.lineTo(5.6, 15.6); g.quadraticCurveTo(0, 19.4, -5.6, 15.6); g.closePath(); g.fillStyle = c; g.fill(); gloss(g, 0, 6.8); g.strokeStyle = INK2; g.lineWidth = 0.9; g.stroke();
    g.fillStyle = '#fffaf0'; g.fillRect(-6.9, 9.7, 13.8, 1.7); g.strokeStyle = INK; g.lineWidth = 0.6; g.strokeRect(-6.9, 9.7, 13.8, 1.7);
    star(g, [0, 14.2], 2.1, '#fff4c2');
    g.strokeStyle = '#e8edf5'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(-6, 5); g.lineTo(-6, 10); g.moveTo(6, 5); g.lineTo(6, 10); g.stroke();
    g.beginPath(); g.moveTo(-8, 6); g.quadraticCurveTo(-5, -0.6, 0, -0.8); g.quadraticCurveTo(5, -0.6, 8, 6); for (let q = 0; q < 4; q++) g.arc(6 - q * 4, 6, 2, 0, PI); g.closePath(); g.fillStyle = tint(c, -0.1); g.fill(); gloss(g, 0, 8, 1.1); g.strokeStyle = INK2; g.lineWidth = 0.8; g.stroke();
    ball(g, [0, -0.6], 1.7, '#ffd23f');
  });
}
function ferris(ctx, o) {
  const a = o.anim || 0, rot = a * 0.35, nr = count(o), { ax, P, bx, front } = along(ctx, o), R = 1.2, hub = 3.8, n = 8;
  plot(ctx, o, 'ferris', (g, w, h) => { boards(g, -w, -h, w, h, 0.13, ['#d9ab72', '#cf9c60', '#e2b981'], 4, !ax, 1.1); });
  const frame = (g, q, near) => {
    const top = P(0, q, hub), c = near ? '#f7f9fd' : '#cfd8e6';
    along(ctx, o).foot(g, -0.94, q, 0.18, 0.12); along(ctx, o).foot(g, 0.94, q, 0.18, 0.12);
    beam(g, P(-0.94, q, 0.22), top, c, 4.4); beam(g, P(0.94, q, 0.22), top, shade(c, -0.08), 4.4);
    lattice(g, P(-0.52, q, 1.76), P(0.52, q, 1.76), 5, c, 10); lattice(g, P(-0.27, q, 2.72), P(0.27, q, 2.72), 4, c, 6);
  };
  layer(ctx, o, 'back', 6, (g) => {
    frame(g, -0.34, false);
    bx(g, -0.74, -0.3, 0.74, 0.3, 0.18, 0.36, '#e9c793', '#c99b5f', '#a87c48', INK2);
    front(g, 0.3, 0.36, () => { g.fillStyle = '#ef476f'; g.fillRect(-0.74, 0, 1.48, 0.026); });
    bx(g, -0.22, 0.3, 0.22, 0.42, 0.18, 0.27, '#e9c793', '#c99b5f', '#a87c48', INK2);
  });
  const W = (an, r, q) => P(Math.cos(an) * r, q, hub + Math.sin(an) * r * K);
  // a ring of the wheel: a unit circle pushed into the wheel's plane, stroked back in screen space
  const circle = (r, q, col, w, edge) => {
    const c = P(0, q, hub); ctx.save(); ctx.transform((ax ? 32 : -32) * r, 16 * r, 0, -16 * r * K, c[0], c[1]); ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.restore();
    if (edge) { ctx.strokeStyle = INK2; ctx.lineWidth = w + 1.5; ctx.stroke(); } ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    if (edge && w > 2) { ctx.save(); ctx.translate(-0.5, -0.6); ctx.strokeStyle = 'rgba(255,255,250,0.5)'; ctx.lineWidth = w * 0.3; ctx.stroke(); ctx.restore(); }
  };
  const side = (q, c, c2, near) => {
    circle(R, q, c, 3, true); circle(R * 0.86, q, c2, 1.5, near);
    // braces between the two rims
    ctx.beginPath(); for (let k = 0; k < 24; k++) { const p = W(rot + (k * TAU) / 24, R, q), s = W(rot + ((k + 0.5) * TAU) / 24, R * 0.86, q), t = W(rot + ((k + 1) * TAU) / 24, R, q); ctx.moveTo(p[0], p[1]); ctx.lineTo(s[0], s[1]); ctx.lineTo(t[0], t[1]); } ctx.strokeStyle = near ? c : tint(c, -0.1); ctx.lineWidth = 0.9; ctx.stroke();
    const c0 = P(0, q, hub);
    ctx.beginPath(); for (let k = 0; k < n; k++) { const t = W(rot + (k * TAU) / n, R, q); ctx.moveTo(c0[0], c0[1]); ctx.lineTo(t[0], t[1]); } ctx.strokeStyle = near ? INK2 : INK; ctx.lineWidth = 2.5; ctx.stroke(); ctx.strokeStyle = near ? '#ffffff' : '#bcc7d8'; ctx.lineWidth = 1.5; ctx.stroke();
  };
  side(-0.12, '#a8324a', '#c79a2a', false);
  // the star of light in the middle
  ctx.beginPath(); for (let k = 0; k <= n * 2; k++) { const p = W(rot + (k * PI) / n, k % 2 ? R * 0.3 : R * 0.6, 0); if (k) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); } ctx.closePath(); ctx.fillStyle = night > 0.3 ? 'rgba(255,214,90,0.42)' : 'rgba(255,210,63,0.24)'; ctx.fill(); ctx.strokeStyle = '#ffcf4a'; ctx.lineWidth = 1.4; ctx.stroke();
  side(0.12, '#ef476f', '#ffd23f', true);
  for (let k = 0; k < 24; k++) bulb(ctx, W(rot + ((k + 0.5) * PI) / 12, R, 0.13), k);
  for (let k = 0; k < n; k++) for (let j = 2; j < 5; j++) bulb(ctx, W(rot + (k * TAU) / n, (R * j) / 5.4, 0.13), k + j);
  lamps(ctx);
  for (let k = 0; k < n; k++) { const t = W(rot + (k * TAU) / n, R, 0); gondola(ctx, t[0], t[1], k, Math.max(0, Math.min(2, nr - k * 2))); }
  layer(ctx, o, 'front', 6, (g) => { frame(g, 0.34, true); });
  line(ctx, P(0, -0.34, hub), P(0, 0.34, hub), INK2, 5.4); line(ctx, P(0, -0.34, hub), P(0, 0.34, hub), '#c9a227', 4);
  const h = P(0, 0.34, hub);
  ball(ctx, h, 6.4, '#ffd23f', INK2); star(ctx, h, 4.4, '#ef476f');
  if (night > 0.3) glow(ctx, h, 15, '#ffd95a', 0.25);
}

// ---------- chair swing ----------
function swing(ctx, o) {
  const a = o.anim || 0, s = o.spin || 0, rot = a * 1.6, nr = count(o);
  plot(ctx, o, 'swing', (g, w, h) => {
    g.fillStyle = '#e9ddf3'; g.fillRect(-w, -h, 2 * w, 2 * h);
    rounds(g, [[0.62, 0.74, 24, ['#c9b2ea', '#d8c6f2']], [0.74, 0.92, 28, ['#f0e6f8', '#e4d6f0']], [0.92, 1.0, 32, ['#ffcf4a', '#ffdf83']], [1.0, 1.2, 34, ['#d8c6f2', '#cbb5ea']], [1.2, 1.44, 40, ['#f0e6f8', '#e4d6f0']]]);
  }, (g) => { for (const [u, v, k] of [[-0.82, -0.82, 3], [0.82, -0.82, 4], [-0.82, 0.82, 4], [0.82, 0.82, 3]]) planter(g, u, v, 0.18, 0.11, k, '#8f6fd0'); });
  layer(ctx, o, 'base', 2, (g) => {
    footing(g, 0, 0, 0.18, 0.66);
    cyl(g, 0, 0, 0.18, 0.32, 0.64, '#6a38b0', '#cdb4f7', INK2);
    tower(g, 0, 0, 0.32, 0.6, 0.5, 0.42, ['#9b5de5', '#ffd23f'], '#e3d3fb', 16, 0, INK2);
    const y = Y(0, 0, 0.25); g.fillStyle = '#ffd23f'; for (let k = 0; k < 11; k++) { const p = ((k + 0.5) / 11) * PI; g.beginPath(); g.arc(X(0, 0) + Math.cos(p) * 0.64 * RX, y + Math.sin(p) * 0.64 * RY, 1.1, 0, TAU); g.fill(); }
    cyl(g, 0, 0, 0.6, 0.78, 0.26, '#ffcf4a', '#fff0a8', INK2);
  });
  const chairs = [], th = 0.22 + s * 0.66, Lu = 1.72, zc = 3.44, ra = 0.5, r = ra + (Lu / K) * Math.sin(th), z = zc - Lu * Math.cos(th);
  for (let k = 0; k < 10; k++) { const an = rot + (k * TAU) / 10, cu = Math.cos(an), sv = Math.sin(an); chairs.push({ front: cu + sv >= 0, k, d: cu + sv, x: X(cu * r, sv * r), y: Y(cu * r, sv * r, z), sx: X(cu * r + 0.06, sv * r - 0.05), sy: Y(cu * r + 0.06, sv * r - 0.05, 0.19), qx: X(cu * ra, sv * ra), qy: Y(cu * ra, sv * ra, zc) }); }
  ctx.beginPath(); for (const c of chairs) { ctx.moveTo(c.sx + 4, c.sy); ctx.ellipse(c.sx, c.sy, 4, 2, 0, 0, TAU); } ctx.fillStyle = 'rgba(24,16,58,0.17)'; ctx.fill();
  const group = (front) => {
    ctx.lineCap = 'butt'; ctx.beginPath();
    for (const c of chairs) { if (c.front !== front) continue; ctx.moveTo(c.qx, c.qy); ctx.lineTo(c.x - 2.8, c.y - 5); ctx.moveTo(c.qx, c.qy); ctx.lineTo(c.x + 2.8, c.y - 5); }
    ctx.strokeStyle = 'rgba(60,60,84,0.8)'; ctx.lineWidth = 0.8; ctx.stroke();
    for (const c of chairs) {
      if (c.front !== front) continue;
      const m = nr > c.k ? 1 : 0;
      stillAt(ctx, 'chair' + c.k + m, [c.x, c.y], 7, 17, 7, 9, (g) => {
        const col = TOY[c.k % 6]; g.lineCap = 'round';
        g.beginPath(); g.roundRect(-3.6, -6, 7.2, 7, 1.6); g.fillStyle = tint(col, -0.22); g.fill(); g.strokeStyle = INK2; g.lineWidth = 0.8; g.stroke();
        if (m) {
          for (const q of [-1.3, 1.3]) { g.strokeStyle = INK2; g.lineWidth = 2.6; g.beginPath(); g.moveTo(q, 1.6); g.lineTo(q * 1.1, 6); g.stroke(); g.strokeStyle = '#3f5a8c'; g.lineWidth = 1.8; g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(q * 1.1 + 0.4, 6.6, 1.3, 0.8, 0, 0, TAU); g.fill(); }
          rider(g, [X(0, 0), Y(0, 0, 0) + 0.8], c.k * 3 + 1);
        }
        g.beginPath(); g.roundRect(-4, 0, 8, 2.8, 1.3); g.fillStyle = col; g.fill(); g.strokeStyle = INK2; g.lineWidth = 0.7; g.stroke(); g.fillStyle = '#ffe58a'; g.fillRect(-3.6, -2.2, 7.2, 0.9);
      });
    }
  };
  group(false);
  tower(ctx, 0, 0, 0.78, 3.46, 0.17, 0.13, SUNNY, null, 10, -rot * 0.5, INK2);
  for (const zb of [0.78, 1.9, 3.0]) cyl(ctx, 0, 0, zb, zb + 0.16, 0.19 - zb * 0.012, '#fff4dc', null, INK2);
  group(true);
  // the turning crown: painted panels between gold rims, then the roof
  ell(ctx, 0, 0, zc - 0.06, 0.64, '#7d2440');
  tower(ctx, 0, 0, zc - 0.06, zc + 0.36, 0.62, 0.68, STRIPES, null, 10, rot + PI / 4, INK2);
  for (let k = 0; k < 10; k++) { const an = rot + PI / 4 + ((k + 0.5) * TAU) / 10, sn = Math.sin(an); if (sn < 0.1) continue; star(ctx, [X(0, 0) + Math.cos(an) * 0.65 * RX, Y(0, 0, zc + 0.15) + sn * 0.65 * RY], 2.6, k % 2 ? '#ef476f' : '#ffd23f'); }
  for (const [zz, rr] of [[zc - 0.05, 0.625], [zc + 0.34, 0.68]]) { ctx.beginPath(); ctx.ellipse(X(0, 0), Y(0, 0, zz), rr * RX, rr * RY, 0, 0, PI); ctx.strokeStyle = '#ffcf4a'; ctx.lineWidth = 1.5; ctx.stroke(); }
  rimBulbs(ctx, 0, 0, zc + 0.36, 0.7, 11); rimBulbs(ctx, 0, 0, zc - 0.05, 0.63, 9, 3);
  tent(ctx, 0, 0, zc + 0.36, 4.5, 0.69, SUNNY, 10, rot + PI / 4, INK2);
  mastFlag(ctx, 0, 0, 4.48, 0.5, '#06d6a0', 2); ball(ctx, pt(0, 0, 4.54), 3, '#ffd23f');
}

// ---------- pirate ship ----------
// the ship's side, drawn round the pivot it swings from: x forward, y down, in tiles
function hullArt(g, inside) {
  const line0 = () => { g.beginPath(); g.moveTo(-1.16, 0.86); g.quadraticCurveTo(-1.0, 1.16, -0.7, 1.16); g.lineTo(0.62, 1.16); g.quadraticCurveTo(1.0, 1.14, 1.22, 0.78); g.quadraticCurveTo(1.16, 1.4, 0.72, 1.5); g.quadraticCurveTo(0, 1.66, -0.72, 1.5); g.quadraticCurveTo(-1.14, 1.36, -1.16, 0.86); g.closePath(); };
  line0(); g.fillStyle = inside ? '#6b3f22' : lin(g, 0, 0.8, 0, 1.6, '#cf8a4c', '#a9642f', '#74401f'); g.fill();
  g.save(); g.clip();
  g.strokeStyle = inside ? 'rgba(30,14,10,0.35)' : 'rgba(60,24,12,0.4)'; g.lineWidth = 0.014; g.beginPath(); for (let k = 0; k < 6; k++) { const y = 1.08 + k * 0.085; g.moveTo(-1.3, y - 0.3); g.quadraticCurveTo(0, y + 0.26, 1.3, y - 0.34); } for (let k = 0; k < 14; k++) { const x = -1 + k * 0.155, y = 1.16 + (k % 3) * 0.11; g.moveTo(x, y); g.lineTo(x, y + 0.08); } g.stroke();
  if (!inside) { g.fillStyle = 'rgba(20,10,40,0.28)'; g.fillRect(-1.3, 1.47, 2.6, 0.3); }
  g.restore(); line0(); g.strokeStyle = 'rgba(40,20,30,0.75)'; g.lineWidth = 0.03; g.stroke();
}
function pirate(ctx, o) {
  const a = o.anim || 0, s = o.spin || 0, nr = count(o), A = along(ctx, o), { ax, ay, P, bx, front } = A, piv = 4.3, th = 1.1 * Math.sin(a * 1.7) * s;
  plot(ctx, o, 'pirate', (g, w, h) => {
    boards(g, -w, -h, w, h, 0.12, ['#a9835c', '#9a7450', '#b8926a'], 11, !ax, 0.8);
  }, (g) => {
    const p = (q, r) => [ax * q + ay * r, ay * q + ax * r]; barrel(g, ...p(-1.3, -0.3), 0.18, 0.08); barrel(g, ...p(-1.32, -0.08), 0.18, 0.07, '#8f5a32'); crate(g, ...p(1.28, -0.28), 0.18, 0.09, 0.32); barrel(g, ...p(1.3, 0.28), 0.18, 0.075);
  });
  const c = Math.cos(th), sn = Math.sin(th);
  // point in the swing plane: p along the axis (tiles), d down from the pivot (levels)
  const SPt = (p, d, q = 0) => { const pu = p * K; return P((pu * c + d * sn) / K, q, piv + pu * sn - d * c); };
  const swung = (q, fn) => front(ctx, q, piv, () => { ctx.rotate(ax ? -th : th); if (!ax) ctx.scale(-1, 1); fn(ctx); });
  const frame = (g, q, near) => {
    const top = P(0, q, piv), col = near ? '#4a9be0' : '#2f78bd';
    A.foot(g, -1.16, q); A.foot(g, 1.16, q);
    beam(g, P(-1.16, q, 0.22), top, col, 5); beam(g, P(1.16, q, 0.22), top, shade(col, -0.08), 5);
    lattice(g, P(-0.6, q, 2.17), P(0.6, q, 2.17), 5, shade(col, 0.1), 10);
    // rope wound round the legs
    for (const e of [-1, 1]) for (const f of [0.3, 0.72]) { const m = P(e * 1.16 * (1 - f), q, 0.22 + (piv - 0.22) * f); line(g, [m[0] - 3, m[1] - 1], [m[0] + 3, m[1] + 1], '#f0d9a0', 3.4); line(g, [m[0] - 3, m[1] + 0.4], [m[0] + 3, m[1] + 2.4], 'rgba(120,80,30,0.5)', 0.8); }
  };
  layer(ctx, o, 'back', 6, (g) => {
    frame(g, -0.36, false);
    bx(g, -0.66, -0.3, 0.66, 0.3, 0.18, 0.36, '#e3c08f', '#b98648', '#96692f', INK2); bx(g, -0.2, 0.3, 0.2, 0.42, 0.18, 0.27, '#e3c08f', '#b98648', '#96692f', INK2);
    onFlat(g, 0.36, () => { const [x0, y0, x1, y1] = ax ? [-0.64, -0.28, 0.64, 0.28] : [-0.28, -0.64, 0.28, 0.64]; boards(g, x0, y0, x1, y1, 0.1, ['#d9b27c', '#cfa56c'], 6, !ax); });
  });
  // far side of the hull, then the mast with its sail, the crew and the near side
  swung(-0.19, () => hullArt(ctx, true));
  for (const q of [-0.1, 0]) swung(q, () => { ctx.beginPath(); ctx.moveTo(-1.02, 1.2); ctx.lineTo(1.04, 1.18); ctx.lineTo(0.7, 1.5); ctx.lineTo(-0.7, 1.5); ctx.closePath(); ctx.fillStyle = '#5b3419'; ctx.fill(); });
  beam(ctx, SPt(0, 0), SPt(-0.52, 2.6), '#c3cbd8', 2.6); beam(ctx, SPt(0, 0), SPt(0.52, 2.6), '#aeb8c8', 2.6);
  swung(0, () => {
    // stern flag and lantern
    ctx.strokeStyle = '#5b3a22'; ctx.lineWidth = 0.045; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-1.06, 1.05); ctx.lineTo(-1.1, 0.32); ctx.stroke();
    const w = Math.sin(T * 6) * 0.03; ctx.beginPath(); ctx.moveTo(-1.1, 0.34); ctx.quadraticCurveTo(-0.94, 0.28 + w, -0.74, 0.38 - w); ctx.lineTo(-0.76, 0.6 - w); ctx.quadraticCurveTo(-0.94, 0.5 + w, -1.09, 0.58); ctx.closePath(); ctx.fillStyle = '#2b2d42'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 0.012; ctx.stroke();
    ctx.fillStyle = '#f4f6fa'; ctx.beginPath(); ctx.arc(-0.92, 0.42, 0.052, 0, TAU); ctx.fill(); ctx.fillRect(-0.95, 0.45, 0.06, 0.045); ctx.strokeStyle = '#f4f6fa'; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(-1.0, 0.49); ctx.lineTo(-0.84, 0.53); ctx.moveTo(-0.84, 0.48); ctx.lineTo(-1.0, 0.54); ctx.stroke();
    ctx.fillStyle = '#2b2d42'; ctx.beginPath(); ctx.arc(-0.94, 0.42, 0.012, 0, TAU); ctx.arc(-0.9, 0.42, 0.012, 0, TAU); ctx.fill();
  });
  const n = Math.min(7, Math.ceil(nr / 2));
  for (let k = 0; k < n; k++) rider(ctx, SPt(-0.72 + k * 0.24, 2.56), k * 2 + 1);
  swung(0.19, () => {
    hullArt(ctx, false);
    // gold rail, portholes and scrollwork
    const rail = () => { ctx.beginPath(); ctx.moveTo(-1.17, 0.86); ctx.quadraticCurveTo(-1.0, 1.17, -0.7, 1.17); ctx.lineTo(0.62, 1.17); ctx.quadraticCurveTo(1.0, 1.15, 1.23, 0.78); };
    rail(); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(40,20,30,0.7)'; ctx.lineWidth = 0.1; ctx.stroke(); ctx.strokeStyle = '#f0b429'; ctx.lineWidth = 0.07; ctx.stroke(); ctx.save(); ctx.translate(-0.006, -0.016); rail(); ctx.strokeStyle = '#ffe89a'; ctx.lineWidth = 0.02; ctx.stroke(); ctx.restore();
    for (let k = 0; k < 5; k++) { const x = -0.64 + k * 0.32; ctx.beginPath(); ctx.arc(x, 1.33, 0.07, 0, TAU); ctx.fillStyle = '#f0b429'; ctx.fill(); ctx.strokeStyle = 'rgba(40,20,30,0.7)'; ctx.lineWidth = 0.015; ctx.stroke(); ctx.beginPath(); ctx.arc(x, 1.33, 0.046, 0, TAU); ctx.fillStyle = night > 0.3 ? '#ffe08a' : '#4a6f96'; ctx.fill(); ctx.beginPath(); ctx.arc(x - 0.014, 1.316, 0.015, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill(); }
    ctx.beginPath(); ctx.arc(1.24, 0.78, 0.07, 0, TAU); ctx.fillStyle = '#f0b429'; ctx.fill(); ctx.strokeStyle = 'rgba(40,20,30,0.7)'; ctx.stroke(); ctx.beginPath(); ctx.moveTo(1.24, 0.7); ctx.quadraticCurveTo(1.44, 0.66, 1.5, 0.52); ctx.strokeStyle = '#f0b429'; ctx.lineWidth = 0.05; ctx.stroke();
  });
  for (let k = 0; k < 9; k++) bulb(ctx, SPt(-0.72 + k * 0.17, 2.62, 0.2), k);
  ball(ctx, SPt(-1.16, 1.86, 0.19), 2.4, night > 0.3 ? '#fff0a8' : '#ffb84a'); if (night > 0.3) glow(ctx, SPt(-1.16, 1.86, 0.19), 8, '#ffb84a', 0.35);
  lamps(ctx);
  layer(ctx, o, 'front', 6, (g) => frame(g, 0.36, true));
  line(ctx, P(0, -0.36, piv), P(0, 0.36, piv), INK2, 6.4); line(ctx, P(0, -0.36, piv), P(0, 0.36, piv), '#d9a900', 5);
  const hb = P(0, 0.36, piv); ball(ctx, hb, 5.4, '#ffd23f', INK2); star(ctx, hb, 3.4, '#ef476f');
  mastFlag(ctx, ay * 0.36, ax * 0.36, piv + 0.2, 0.42, '#ef476f', 2);
}

// ---------- bumper cars ----------
function bumper(ctx, o) {
  const a = o.anim || 0, nr = count(o), E = 1.38, on = night > 0.3, z = 0.34;
  layer(ctx, o, 'floor', 3, (g) => {
    box(g, -1.45, -1.45, 1.45, 1.45, 0, 0.18, '#e6dde9', '#cfc4d6', '#b3a7bd', INK2);
    box(g, -E, -E, E, E, 0.18, z, '#8a99b0', '#4f5a70', '#3f485b', INK2);
    onFlat(g, z, () => {
      // steel plates, polished in streaks, with a painted lane round them
      const F = 1.28; g.fillStyle = lin(g, -F, -F, F, F, '#7f8fa8', '#aab8cc', '#8c9bb3', '#b6c3d5', '#8797ae'); g.fillRect(-F, -F, 2 * F, 2 * F);
      g.strokeStyle = 'rgba(40,50,80,0.28)'; g.lineWidth = 0.012; g.beginPath(); for (let k = 1; k < 5; k++) { const m = -F + (k * 2 * F) / 5; g.moveTo(m, -F); g.lineTo(m, F); g.moveTo(-F, m); g.lineTo(F, m); } g.stroke();
      g.fillStyle = 'rgba(40,50,80,0.3)'; for (let i = 0; i <= 5; i++) for (let j = 0; j <= 5; j++) { g.beginPath(); g.arc(-F + 0.06 + i * 0.488, -F + 0.06 + j * 0.488, 0.016, 0, TAU); g.fill(); }
      g.strokeStyle = 'rgba(255,210,63,0.9)'; g.lineWidth = 0.05; g.setLineDash([0.22, 0.14]); g.strokeRect(-0.98, -0.98, 1.96, 1.96); g.setLineDash([]);
      g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 0.05; g.beginPath(); g.arc(0, 0, 0.42, 0, TAU); g.stroke(); g.save(); g.scale(1, 1); star(g, [0, 0], 0.3, 'rgba(255,255,255,0.5)'); g.restore();
      g.strokeStyle = 'rgba(30,30,50,0.25)'; g.lineWidth = 0.035; for (const [x, y, r, s] of [[-0.5, 0.4, 0.5, 0.4], [0.6, -0.3, 0.4, 2], [0.2, 0.7, 0.45, 4]]) { g.beginPath(); g.arc(x, y, r, s, s + 1.1); g.stroke(); }
      edges(g, -F, -F, F, F, 0.25, 0.3);
    });
    const wall = (u0, v0, u1, v1) => { box(g, u0, v0, u1, v1, z, 0.68, '#ffc2d0', '#ef476f', '#cf3760', INK2); };
    wall(-E, -E, E, -1.29); wall(-E, -E, -1.29, E);
    onL(g, -1.29, 0.68, () => { g.fillStyle = 'rgba(255,255,255,0.85)'; for (let k = 0; k < 6; k++) g.fillRect(-1.24 + k * 0.44, 0.03, 0.22, 0.09); }); onR(g, -1.29, 0.68, () => { g.fillStyle = 'rgba(255,255,255,0.7)'; for (let k = 0; k < 6; k++) g.fillRect(-1.34 + k * 0.44, 0.03, 0.22, 0.09); });
    post(g, -1.3, -1.3, z, 2.5, 5.4, '#f4f6fa', '#b9c3d3');
  });
  const cars = [];
  for (let k = 0; k < 6; k++) {
    const p1 = 0.55 + 0.09 * k, p2 = 0.5 + 0.11 * k, u = 0.96 * Math.sin(a * p1 + k * 1.3), v = 0.96 * Math.cos(a * p2 + k * 2.1);
    const du = p1 * Math.cos(a * p1 + k * 1.3), dv = -p2 * Math.sin(a * p2 + k * 2.1), l = Math.hypot(du, dv) || 1;
    cars.push({ u, v, k, fu: du / l, fv: dv / l });
  }
  cars.sort((p, q) => p.u + p.v - q.u - q.v);
  ctx.beginPath(); for (const c of cars) { const x = X(c.u + 0.05, c.v - 0.04), y = Y(c.u + 0.05, c.v - 0.04, z); ctx.moveTo(x + 0.27 * RX, y); ctx.ellipse(x, y, 0.27 * RX, 0.27 * RY, 0, 0, TAU); } ctx.fillStyle = 'rgba(20,16,50,0.28)'; ctx.fill();
  for (const c of cars) {
    // rubber ring, a body that points the way it drives, seat, driver, bonnet with lamps
    const col = TOY[c.k], { u, v, fu, fv } = c, x = X(u, v), at = (f, s, h) => pt(u + fu * f - fv * s, v + fv * f + fu * s, h), front = fu + fv > 0;
    line(ctx, [x, Y(u, v, 0.8)], [x, Y(u, v, 2.5)], 'rgba(40,40,60,0.7)', 1);
    const shape = (h, r, e, fill) => { ctx.beginPath(); for (let q = 0; q <= 12; q++) { const an = (q * TAU) / 12, p = at(Math.cos(an) * r * (Math.cos(an) > 0 ? 1 + e : 1), Math.sin(an) * r * 0.92, h); if (q) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); } ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
    shape(0.38, 0.265, 0.12, '#23253a'); shape(0.46, 0.265, 0.12, '#4b4f6b'); ctx.strokeStyle = INK2; ctx.lineWidth = 0.8; ctx.stroke();
    shape(0.5, 0.2, 0.18, tint(col, -0.24)); shape(0.62, 0.195, 0.18, tint(col, -0.1)); shape(0.7, 0.18, 0.18, col); sheen(ctx, x, 9); ctx.stroke();
    const nose = () => { const p = at(0.12, 0, 0.72), q = at(0.2, 0, 0.6); ctx.beginPath(); ctx.ellipse(p[0], p[1], 4.6, 2.8, 0, 0, TAU); ctx.fillStyle = tint(col, 0.22); ctx.fill(); ctx.strokeStyle = INK; ctx.stroke(); if (front) for (const s of [-0.08, 0.08]) ball(ctx, at(0.2, s, 0.62), 1.3, on ? '#fff6c8' : '#fffbe6'); star(ctx, [p[0], p[1] - 0.3], 1.9, '#fff4dc'); return q; };
    const seat = () => { const p = at(-0.13, 0, 0.78); ctx.beginPath(); ctx.roundRect(p[0] - 3.8, p[1] - 5.4, 7.6, 7, 2); ctx.fillStyle = '#34395a'; ctx.fill(); ctx.strokeStyle = INK2; ctx.lineWidth = 0.8; ctx.stroke(); };
    if (front) seat(); else nose();
    if (nr > c.k * 2) rider(ctx, at(-0.03, 0, 0.72), c.k * 4 + 1);
    if (front) nose(); else seat();
    if ((o.spin || 0) > 0.3 && Math.sin(T * 9 + c.k * 2.7) > 0.72) { const p = [x, Y(u, v, 2.5)]; glow(ctx, p, 6, '#ffe98a', 0.5); star(ctx, p, 3, '#fff6a8'); }
  }
  layer(ctx, o, 'front', 4, (g) => {
    // barriers in front with a way in on the right, posts, and an open roof of girders with a lit edge
    box(g, -E, 1.29, E, E, z, 0.66, '#ffc2d0', '#ef476f', '#cf3760', INK2); box(g, 1.29, -E, E, 0.5, z, 0.66, '#ffc2d0', '#ef476f', '#cf3760', INK2);
    onL(g, E, 0.66, () => { g.fillStyle = 'rgba(255,255,255,0.9)'; for (let k = 0; k < 6; k++) g.fillRect(-1.3 + k * 0.46, 0.028, 0.23, 0.086); }); onR(g, E, 0.66, () => { g.fillStyle = 'rgba(255,255,255,0.72)'; for (let k = 0; k < 4; k++) g.fillRect(-0.4 + k * 0.46, 0.028, 0.23, 0.086); });
    post(g, -1.3, 1.3, z, 2.5, 5.4, '#f4f6fa', '#b9c3d3'); post(g, 1.3, -1.3, z, 2.5, 5.4, '#f4f6fa', '#b9c3d3');
    const F = 1.44, zt = 2.6;
    for (const m of [-0.72, 0, 0.72]) { lattice(g, pt(m, -F, 2.5), pt(m, F, 2.5), 4, '#dfe6f0', 14); }
    for (const m of [-0.72, 0, 0.72]) { lattice(g, pt(-F, m, 2.5), pt(F, m, 2.5), 4, '#eef2f8', 14); }
    // striped cloth over the two back quarters only, so the cars stay in view
    for (let k = 0; k < 9; k++) { const u0 = -F + (k * 2 * F) / 9, u1 = u0 + (2 * F) / 9; poly(g, [pt(u0, -F, zt), pt(u1, -F, zt), pt(u1, -F + 0.5, zt - 0.02), pt(u0, -F + 0.5, zt - 0.02)], k % 2 ? '#fff4dc' : '#ffd23f'); poly(g, [pt(-F, u0, zt), pt(-F, u1, zt), pt(-F + 0.5, u1, zt - 0.02), pt(-F + 0.5, u0, zt - 0.02)], k % 2 ? '#fff4dc' : '#ffd23f', null); }
    g.beginPath(); quad(g, pt(-F, -F, zt), pt(F, -F, zt), pt(F, -F + 0.5, zt), pt(-F + 0.5, -F + 0.5, zt)); g.strokeStyle = INK; g.lineWidth = 0.8; g.stroke();
    // the edge of the roof
    box(g, -F, 1.36, F, F, 2.26, zt, '#ffd9e4', '#ef476f', '#cf3760', INK2); box(g, 1.36, -F, F, F, 2.26, zt, '#ffd9e4', '#ef476f', '#cf3760', INK2);
    onL(g, F, zt, () => { g.fillStyle = '#ffd23f'; g.fillRect(-F, 0, 2 * F, 0.02); g.fillRect(-F, 0.13, 2 * F, 0.022); g.fillStyle = '#fff4dc'; for (let k = 0; k < 7; k++) if (Math.abs(k - 3) > 1) star(g, [-1.23 + k * 0.41, 0.075], 0.05, '#fff4dc'); });
    onR(g, F, zt, () => { g.fillStyle = '#e9b92f'; g.fillRect(-F, 0, 2 * F, 0.02); g.fillRect(-F, 0.13, 2 * F, 0.022); for (let k = 0; k < 7; k++) star(g, [-1.23 + k * 0.41, 0.075], 0.05, '#fbe6c0'); });
    post(g, 1.3, 1.3, z, 2.3, 5.4, '#f4f6fa', '#b9c3d3');
    // the sign: a little car on a round board
    onL(g, F, 3.3, () => {
      g.beginPath(); g.roundRect(-0.62, 0, 1.24, 0.36, 0.14); g.fillStyle = lin(g, 0, 0, 0, 0.36, '#4aa3e6', '#2a69ad'); g.fill(); g.strokeStyle = 'rgba(40,24,60,0.7)'; g.lineWidth = 0.03; g.stroke(); g.beginPath(); g.roundRect(-0.57, 0.045, 1.14, 0.27, 0.1); g.strokeStyle = '#ffd23f'; g.lineWidth = 0.022; g.stroke();
      for (const [x, c, d] of [[-0.28, '#ef476f', 1], [0.28, '#ffd23f', -1]]) { g.save(); g.translate(x, 0.2); g.scale(d, 1); g.beginPath(); g.roundRect(-0.17, 0.02, 0.34, 0.07, 0.035); g.fillStyle = '#23253a'; g.fill(); g.beginPath(); g.moveTo(-0.14, 0.03); g.lineTo(-0.14, -0.08); g.quadraticCurveTo(-0.02, -0.08, 0, -0.02); g.quadraticCurveTo(0.14, -0.04, 0.15, 0.03); g.closePath(); g.fillStyle = c; g.fill(); g.strokeStyle = 'rgba(40,24,60,0.7)'; g.lineWidth = 0.014; g.stroke(); g.restore(); }
      star(g, [0, 0.18], 0.1, '#fff6a8');
    });
  });
  for (let k = 0; k < 11; k++) { const m = -1.36 + k * 0.272; bulb(ctx, pt(m, 1.44, 2.3), k); bulb(ctx, pt(1.44, m, 2.3), k + 4); }
  for (let k = 0; k < 7; k++) bulb(ctx, pt(-0.54 + k * 0.18, 1.45, 3.24), k + 2);
  lamps(ctx);
  mastFlag(ctx, -1.44, 1.44, 2.6, 0.4, '#ffd23f', 0); mastFlag(ctx, 1.44, -1.44, 2.6, 0.4, '#06d6a0', 2);
}

// ---------- haunted house ----------
function haunted(ctx, o, t) {
  const a = o.anim || 0, s = o.spin || 0, H = 1.06, on = night > 0.3, z0 = 0.18, zw = 2.66;
  plot(ctx, o, 'haunted', (g, w, h, R) => {
    turf(g, -w, -h, w, h, '#75805a', 21); for (let k = 0; k < 26; k++) { g.fillStyle = ['rgba(70,50,60,0.25)', 'rgba(150,130,80,0.25)'][k % 2]; g.beginPath(); g.ellipse((R() - 0.5) * 2.7, (R() - 0.5) * 2.7, 0.1 + R() * 0.2, 0.07 + R() * 0.1, R() * 3, 0, TAU); g.fill(); }
    // a crooked path to the door
    for (let k = 0; k < 4; k++) { g.fillStyle = shade('#a9a2b5', (R() - 0.5) * 0.2); g.beginPath(); g.ellipse(1.22 + k * 0.03, 0.62 - k * 0.12, 0.085, 0.055, R(), 0, TAU); g.fill(); g.strokeStyle = 'rgba(40,30,60,0.4)'; g.lineWidth = 0.012; g.stroke(); }
  }, (g) => { footingBox(g, -H, -H, H, H, z0, 0.5, 0.3); }, 30, '#a79fb3');
  layer(ctx, o, 'house', 6.2, (g) => {
    const WALL = ['#8f7fb4', '#857504', '#7c6ca3'], A = '#8a79b0', B = '#5f5083';
    plant(g, 'pine', -1.18, -1.18, z0, 0.9, 0.6);
    box(g, -H, -H, H, H, z0, zw, A, A, B, INK2);
    const wood = (c, seed) => () => {
      const h = (zw - z0) / K; boards(g, -H, 0, H, h, 0.09, [shade(c, 0.05), c, shade(c, -0.07), shade(c, -0.03)], seed, false, 0.7);
      blocks(g, -H, h - 0.16, H, h, 0.2, 0.08, ['#6d6480', '#5e5672', '#7a7190'], '#3a3150', 4);
      // damp and a crack
      g.fillStyle = lin(g, 0, 0, 0, h, 'rgba(24,16,58,0.42)', 'rgba(24,16,58,0)', 'rgba(24,16,58,0.05)', 'rgba(24,16,58,0.4)'); g.fillRect(-H, 0, 2 * H, h);
      for (const x of [-H, H - 0.07]) { g.fillStyle = shade(c, 0.14); g.fillRect(x, 0, 0.07, h); g.strokeStyle = 'rgba(30,20,50,0.5)'; g.lineWidth = 0.015; g.strokeRect(x, 0, 0.07, h); }
    };
    void WALL;
    onL(g, H, zw, wood(A, 5)); onR(g, H, zw, wood(B, 8));
    const w0 = { frame: '#43365e', glass: '#6f86a8', nx: 2, ny: 3, t: 0.05 };
    onL(g, H, zw, () => {
      for (const x of [-0.8, 0.34]) windowAt(g, x, 0.24, 0.36, 0.5, w0);
      // shutters: one straight, one hanging loose; two boards nailed over the second window
      const sh = (x, y, r) => { g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = '#51437a'; g.strokeStyle = 'rgba(30,18,50,0.7)'; g.lineWidth = 0.018; g.beginPath(); g.rect(0, 0, 0.16, 0.5); g.fill(); g.stroke(); g.beginPath(); for (let k = 1; k < 7; k++) { g.moveTo(0.02, k * 0.07); g.lineTo(0.14, k * 0.07); } g.strokeStyle = 'rgba(24,14,44,0.5)'; g.stroke(); g.restore(); };
      sh(-1.02, 0.24, 0); sh(-0.38, 0.27, -0.17); sh(0.76, 0.24, 0.05);
      for (const [x, y, r] of [[0.28, 0.42, 0.2], [0.3, 0.62, -0.14]]) { g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = '#a98a5e'; g.strokeStyle = 'rgba(40,24,30,0.7)'; g.lineWidth = 0.014; g.fillRect(0, 0, 0.5, 0.07); g.strokeRect(0, 0, 0.5, 0.07); g.restore(); }
      // a cobweb under the eaves
      g.strokeStyle = 'rgba(235,230,255,0.5)'; g.lineWidth = 0.009; g.beginPath(); for (let k = 0; k < 5; k++) { const an = (k / 4) * (PI / 2); g.moveTo(-H + 0.08, 0.02); g.lineTo(-H + 0.08 + Math.cos(an) * 0.24, 0.02 + Math.sin(an) * 0.24); } for (const r of [0.08, 0.15, 0.22]) for (let k = 0; k < 4; k++) { const p = (k / 4) * (PI / 2), q = ((k + 1) / 4) * (PI / 2); g.moveTo(-H + 0.08 + Math.cos(p) * r, 0.02 + Math.sin(p) * r); g.quadraticCurveTo(-H + 0.08 + Math.cos((p + q) / 2) * r * 0.86, 0.02 + Math.sin((p + q) / 2) * r * 0.86, -H + 0.08 + Math.cos(q) * r, 0.02 + Math.sin(q) * r); } g.stroke();
      // ivy climbing from the ground
      for (let k = 0; k < 70; k++) { const f = Math.abs(Math.sin(k * 7.1)), x = -0.24 + Math.sin(k * 3.3) * 0.16 * (1.2 - f), y = (zw - z0) / K - f * 0.72; g.fillStyle = ['#2f5b46', '#3d7452', '#558f5f'][k % 3]; g.beginPath(); g.ellipse(x, y, 0.036, 0.026, k, 0, TAU); g.fill(); }
    });
    onR(g, H, zw, () => {
      windowAt(g, 0.42, 0.24, 0.34, 0.48, { ...w0, frame: '#352a4e', glass: '#55698c' });
      doorAt(g, -0.6, 0.4, 0.36, (zw - z0) / K - 0.4, '#4a2f55', { frame: '#352a4e', arch: true, n: 5 });
      g.fillStyle = on ? '#ffcf5a' : '#c9b8e0'; g.beginPath(); g.ellipse(-0.42, 0.6, 0.05, 0.06, 0, 0, TAU); g.fill();
    });
    // the porch: steps, two leaning posts and a shingled roof
    box(g, H, 0.12, H + 0.22, 0.76, z0, 0.3, '#a99cc4', '#8272a8', '#66588c', INK2);
    for (const v of [0.16, 0.72]) { line(g, pt(H + 0.19, v, 0.3), pt(H + 0.17, v + 0.02, 1.7), INK2, 4); line(g, pt(H + 0.19, v, 0.3), pt(H + 0.17, v + 0.02, 1.7), '#8272a8', 2.8); }
    onPlane(g, pt(H, 0.86, 1.98), pt(H, 0.02, 1.98), pt(H + 0.27, 0.86, 1.68), () => shingles(g, 0, 0, 1, 1, 0.13, 0.26, ['#4a3c66', '#3f3258', '#54456f'], 3)); poly(g, [pt(H, 0.86, 1.98), pt(H, 0.02, 1.98), pt(H + 0.27, 0.02, 1.68), pt(H + 0.27, 0.86, 1.68)], null, INK2);
    // the main roof, steep and shingled, with a sagging edge
    const E = H + 0.17, ap = pt(-0.06, -0.06, 4.5), L = pt(-E, E, 2.6), C = pt(E, E, 2.6), Rr = pt(E, -E, 2.6);
    const slope = (p, q, cols, seed, k) => {
      g.save(); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.lineTo(ap[0], ap[1]); g.closePath(); g.clip();
      const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], up = [ap[0] - m[0], ap[1] - m[1]], o0 = [p[0] + up[0], p[1] + up[1]];
      onPlane(g, o0, [o0[0] + q[0] - p[0], o0[1] + q[1] - p[1]], p, () => { shingles(g, 0, 0, 1, 1.05, 0.072, 0.1, cols, seed); g.fillStyle = lin(g, 0, 0, 0, 1, 'rgba(180,160,230,0.22)', 'rgba(24,16,58,0)', `rgba(24,16,58,${k})`); g.fillRect(0, 0, 1, 1.05); });
      g.restore(); poly(g, [p, q, ap], null, INK2);
    };
    slope(L, C, ['#54456f', '#4a3c66', '#5d4d7a'], 4, 0.3); slope(C, Rr, ['#33284a', '#2d2342', '#3a2e54'], 6, 0.36);
    line(g, C, ap, '#77679c', 1.8); line(g, L, C, INK2, 4.4); line(g, L, C, '#6b5b8e', 3); line(g, C, Rr, INK2, 4.4); line(g, C, Rr, '#4a3c68', 3);
    // a dormer with a round window, and a chimney
    box(g, 0.5, -0.62, 0.7, -0.42, 3.0, 4.3, '#8b6f6f', '#94605c', '#6d4348', INK2); onL(g, -0.42, 4.3, () => { g.translate(0.5, 0); blocks(g, 0, 0, 0.2, 0.5, 0.1, 0.05, ['#a26a63', '#8d5852'], '#5a363a', 2); }); box(g, 0.47, -0.65, 0.73, -0.39, 4.24, 4.36, '#a98a86', '#8d6662', '#6d4a4a', INK2);
    // the crooked tower
    const lean = 0.05, q = (u, v, z) => pt(u - lean * (z - 2.7), v + lean * 0.4 * (z - 2.7), z), u0 = -0.98, u1 = -0.46, v0 = 0.28, v1 = 0.8, zb = 2.3, zt = 4.36;
    poly(g, [q(u0, v1, zt), q(u1, v1, zt), q(u1, v1, zb), q(u0, v1, zb)], A, INK2); poly(g, [q(u1, v0, zt), q(u1, v1, zt), q(u1, v1, zb), q(u1, v0, zb)], B, INK2);
    onPlane(g, q(u0, v1, zt), q(u1, v1, zt), q(u0, v1, zb), () => { boards(g, 0, 0, 1, 1, 0.11, [shade(A, 0.06), A, shade(A, -0.07)], 3, false, 0.9); g.fillStyle = lin(g, 0, 0, 0, 1, 'rgba(24,16,58,0.45)', 'rgba(24,16,58,0)', 'rgba(24,16,58,0.2)'); g.fillRect(0, 0, 1, 1); g.save(); g.scale(1, 0.56); windowAt(g, 0.31, 0.34, 0.38, 0.72, { ...w0, arch: true, t: 0.08 }); g.restore(); });
    onPlane(g, q(u1, v1, zt), q(u1, v0, zt), q(u1, v1, zb), () => { boards(g, 0, 0, 1, 1, 0.11, [shade(B, 0.05), B, shade(B, -0.08)], 7, false, 0.9); g.fillStyle = lin(g, 0, 0, 0, 1, 'rgba(24,16,58,0.5)', 'rgba(24,16,58,0)', 'rgba(24,16,58,0.2)'); g.fillRect(0, 0, 1, 1); g.beginPath(); g.ellipse(0.5, 0.36, 0.2, 0.13, 0, 0, TAU); g.fillStyle = on ? '#ffe9a8' : '#e9e2f4'; g.fill(); g.strokeStyle = '#33284a'; g.lineWidth = 0.05; g.stroke(); g.lineWidth = 0.03; g.beginPath(); g.moveTo(0.5, 0.36); g.lineTo(0.5, 0.27); g.moveTo(0.5, 0.36); g.lineTo(0.6, 0.39); g.stroke(); });
    const tp = q(-0.76, 0.56, 5.6), e = 0.13, tl = q(u0 - e, v1 + e, zt - 0.06), tc = q(u1 + e, v1 + e, zt - 0.06), tr = q(u1 + e, v0 - e, zt - 0.06);
    const cap = (p, r, cols, seed) => { g.save(); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(r[0], r[1]); g.quadraticCurveTo((r[0] + tp[0]) / 2 - (r[0] - p[0]) * 0.04, (r[1] + tp[1]) / 2 + 3, tp[0], tp[1]); g.quadraticCurveTo((p[0] + tp[0]) / 2, (p[1] + tp[1]) / 2 + 3, p[0], p[1]); g.closePath(); g.clip(); const m = [(p[0] + r[0]) / 2, (p[1] + r[1]) / 2], o0 = [p[0] + tp[0] - m[0], p[1] + tp[1] - m[1]]; onPlane(g, o0, [o0[0] + r[0] - p[0], o0[1] + r[1] - p[1]], p, () => { shingles(g, 0, 0, 1, 1.1, 0.16, 0.14, cols, seed); g.fillStyle = lin(g, 0, 0, 0, 1, 'rgba(180,160,230,0.25)', 'rgba(24,16,58,0.3)'); g.fillRect(0, 0, 1, 1.1); }); g.restore(); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(r[0], r[1]); g.lineTo(tp[0], tp[1]); g.closePath(); g.strokeStyle = INK2; g.lineWidth = 0.9; g.stroke(); };
    cap(tl, tc, ['#54456f', '#4a3c66', '#5d4d7a'], 2); cap(tc, tr, ['#33284a', '#2d2342'], 5); line(g, tl, tc, '#6b5b8e', 2.4); line(g, tc, tr, '#4a3c68', 2.4);
    // weather vane: a bat
    line(g, tp, [tp[0], tp[1] - 9], '#2c2340', 1.3); g.fillStyle = '#2c2340'; g.beginPath(); g.moveTo(tp[0], tp[1] - 6.6); for (const [x, y] of [[-3, -9.6], [-7, -8.4], [-4.6, -6.6], [-2.4, -6.4], [0, -4.8], [2.4, -6.4], [4.6, -6.6], [7, -8.4], [3, -9.6]]) g.lineTo(tp[0] + x, tp[1] + y); g.closePath(); g.fill();
    // graves, pumpkins, a bare tree and an iron fence
    for (const [u, v, k] of [[-1.02, 1.26, 0], [-0.62, 1.3, 1], [-0.28, 1.27, 2]]) {
      const p = pt(u, v, z0); footing(g, u, v, z0, 0.07, 0.5); g.save(); g.translate(p[0], p[1]); g.rotate([-0.09, 0.05, 0.13][k]);
      g.beginPath(); if (k === 1) { g.rect(-1.3, -10, 2.6, 10); g.rect(-3.6, -7.6, 7.2, 2.4); } else g.roundRect(-3.6, -8.6, 7.2, 9, [3.6, 3.6, 0, 0]); g.fillStyle = '#b9c1ce'; g.fill(); gloss(g, 0, 3.8, 0.8); g.strokeStyle = INK2; g.lineWidth = 0.8; g.stroke();
      if (k !== 1) { g.strokeStyle = 'rgba(40,28,64,0.55)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(-1.8, -5.4); g.lineTo(1.8, -5.4); g.moveTo(-1.8, -3.8); g.lineTo(1.2, -3.8); g.stroke(); } g.restore();
    }
    const pump = (u, v, k) => { const p = pt(u, v, z0); footing(g, u, v, z0, 0.08 * k, 0.4); g.save(); g.translate(p[0], p[1] - 3.2 * k); g.scale(k, k); for (const [x, w] of [[-2.3, 2.6], [2.3, 2.6], [0, 2.9]]) { g.beginPath(); g.ellipse(x, 0, w, 3.6, 0, 0, TAU); g.fillStyle = '#f0811c'; g.fill(); bulge(g, x, 0, w, 3.6, 0.7); g.strokeStyle = 'rgba(110,40,10,0.6)'; g.lineWidth = 0.6; g.stroke(); } g.fillStyle = on ? '#fff1a0' : '#4a2210'; g.beginPath(); g.moveTo(-2.4, -0.6); g.lineTo(-0.7, -0.6); g.lineTo(-1.6, -2); g.moveTo(0.7, -0.6); g.lineTo(2.4, -0.6); g.lineTo(1.6, -2); g.moveTo(-2.7, 0.7); g.lineTo(-1.2, 1.3); g.lineTo(0, 0.8); g.lineTo(1.2, 1.3); g.lineTo(2.7, 0.7); g.quadraticCurveTo(0, 3.4, -2.7, 0.7); g.fill(); g.strokeStyle = '#4d7a3a'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(0, -3.4); g.quadraticCurveTo(0.2, -4.8, 1.6, -5); g.stroke(); g.restore(); };
    pump(1.32, 0.92, 1.1); pump(1.26, 0.04, 0.85); pump(0.2, 1.3, 0.8);
    g.lineCap = 'round'; const tr0 = pt(0.86, 1.28, z0), branch = (x, y, an, l, w) => { const x1 = x + Math.cos(an) * l, y1 = y + Math.sin(an) * l; g.strokeStyle = '#3a2d3f'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(an + 0.4) * l * 0.5, y + Math.sin(an + 0.4) * l * 0.5, x1, y1); g.stroke(); if (w > 0.6) { branch(x1, y1, an - 0.55, l * 0.68, w * 0.6); branch(x1, y1, an + 0.5, l * 0.6, w * 0.55); } }; branch(tr0[0], tr0[1], -PI / 2 - 0.12, 15, 3);
    g.strokeStyle = '#2f2740'; g.lineWidth = 1; for (const [A0, A1, n] of [[[-1.4, 1.4], [1.0, 1.4], 22], [[1.4, -1.4], [1.4, -0.2], 11]]) { g.beginPath(); for (let k = 0; k <= n; k++) { const f = k / n, u = A0[0] + (A1[0] - A0[0]) * f, v = A0[1] + (A1[1] - A0[1]) * f, p = pt(u, v, z0), h = k % 6 ? 8 : 10.4; g.moveTo(p[0], p[1]); g.lineTo(p[0], p[1] - h); if (k % 6) { g.moveTo(p[0] - 0.9, p[1] - h + 1); g.lineTo(p[0], p[1] - h - 0.8); g.lineTo(p[0] + 0.9, p[1] - h + 1); } } for (const zz of [0.24, 0.56]) { const p = pt(A0[0], A0[1], z0 + zz), q2 = pt(A1[0], A1[1], z0 + zz); g.moveTo(p[0], p[1]); g.lineTo(q2[0], q2[1]); } g.stroke(); }
  });
  // the light in the windows flickers, and something moves behind them
  const flick = 0.5 + 0.5 * Math.sin(t * 7 + Math.sin(t * 2.3) * 3);
  if (on || s > 0.1) {
    ctx.globalAlpha *= (on ? 0.18 : 0.3) * flick;
    for (const x of [-0.8, 0.34]) wallL(ctx, x, x + 0.36, H, zw - 0.74 * K, zw - 0.24 * K, on ? '#ff9a2e' : '#ffe680'); wallR(ctx, H, -0.76, -0.42, zw - 0.72 * K, zw - 0.24 * K, on ? '#ff9a2e' : '#ffe680');
    ctx.globalAlpha /= (on ? 0.18 : 0.3) * flick;
  }
  if (on) { glow(ctx, pt(-0.62, H, 1.6), 13, '#ffc94a', 0.16); glow(ctx, pt(0.52, H, 1.6), 13, '#ffc94a', 0.16); glow(ctx, pt(H, -0.6, 1.6), 12, '#ffc94a', 0.16); }
  if (s > 0.1) {
    ctx.globalAlpha *= s;
    for (let k = 0; k < 4; k++) {
      const an = a * 1.4 + k * 1.6, b = pt(-0.76 + Math.cos(an) * (0.6 + k * 0.1), 0.56 + Math.sin(an) * (0.6 + k * 0.1), 5.0 + 0.4 * Math.sin(a * 3 + k * 2)), fl = Math.sin(a * 14 + k) * 2.8;
      ctx.fillStyle = '#1d1630'; ctx.beginPath(); ctx.moveTo(b[0], b[1] + 1.6); ctx.quadraticCurveTo(b[0] - 2.6, b[1] - 0.6, b[0] - 6, b[1] + 0.8 - fl); ctx.quadraticCurveTo(b[0] - 4, b[1] - 2.2 - fl * 0.6, b[0] - 1, b[1] - 0.8); ctx.lineTo(b[0] - 0.8, b[1] - 2.2); ctx.lineTo(b[0], b[1] - 1.2); ctx.lineTo(b[0] + 0.8, b[1] - 2.2); ctx.lineTo(b[0] + 1, b[1] - 0.8); ctx.quadraticCurveTo(b[0] + 4, b[1] - 2.2 - fl * 0.6, b[0] + 6, b[1] + 0.8 - fl); ctx.quadraticCurveTo(b[0] + 2.6, b[1] - 0.6, b[0], b[1] + 1.6); ctx.fill();
    }
    ctx.globalAlpha /= s;
    const g = pt(0.5 + Math.sin(a) * 0.5, -0.3 + Math.cos(a * 0.8) * 0.4, 4.5 + Math.sin(a * 2) * 0.3), w = Math.sin(a * 4) * 1.4;
    glow(ctx, g, 13, '#d8f4ff', (on ? 0.26 : 0.14) * s);
    ctx.globalAlpha *= 0.9 * s;
    ctx.beginPath(); ctx.moveTo(g[0] - 7, g[1] + 9); ctx.bezierCurveTo(g[0] - 7.4, g[1] - 12, g[0] + 7.4, g[1] - 12, g[0] + 7, g[1] + 9 + w); ctx.quadraticCurveTo(g[0] + 5, g[1] + 5.6, g[0] + 3.2, g[1] + 9 - w); ctx.quadraticCurveTo(g[0] + 1.4, g[1] + 6, g[0], g[1] + 9.6); ctx.quadraticCurveTo(g[0] - 1.6, g[1] + 6, g[0] - 3.4, g[1] + 8.6 + w); ctx.quadraticCurveTo(g[0] - 5.2, g[1] + 5.4, g[0] - 7, g[1] + 9); ctx.fillStyle = '#fdfdff'; ctx.fill(); gloss(ctx, g[0], 7, 0.5);
    ctx.fillStyle = '#2a2138'; ctx.beginPath(); ctx.ellipse(g[0] - 2.2, g[1] - 1, 1.2, 1.8, 0, 0, TAU); ctx.ellipse(g[0] + 2.2, g[1] - 1, 1.2, 1.8, 0, 0, TAU); ctx.moveTo(g[0] + 1.4, g[1] + 3.2); ctx.ellipse(g[0], g[1] + 3.2, 1.4, 1.7, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha /= 0.9 * s;
  }
}

// ---------- drop tower ----------
function drop(ctx, o) {
  const nr = count(o), on = night > 0.3, zTop = 9.3;
  plot(ctx, o, 'drop', (g, w, h, R) => {
    blocks(g, -w, -h, w, h, 0.31, 0.31, ['#b9bfcc', '#aeb5c4', '#c3c8d3'], '#8b93a5', 3, 0.014, 0);
    // a painted warning ring
    for (let k = 0; k < 24; k++) { g.beginPath(); g.arc(0, 0, 0.88, (k * TAU) / 24, ((k + 1) * TAU) / 24); g.strokeStyle = k % 2 ? '#2b2d42' : '#ffd23f'; g.lineWidth = 0.1; g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 0.02; for (const r of [0.8, 0.96]) { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
    specks(g, -w, -h, w, h, 30, ['rgba(60,60,90,0.25)', 'rgba(255,255,255,0.3)'], 0.02);
  }, (g) => { motor(g, -0.9, -0.92, -0.5, -0.6, 0.18, 0.5, '#e05a3c'); }, 20);
  layer(ctx, o, 'base', 1.4, (g) => {
    footing(g, 0, 0, 0.18, 0.7);
    tower(g, 0, 0, 0.18, 0.62, 0.68, 0.63, ['#5d6b85'], '#8a99b0', 4, null, INK2);
    tower(g, 0, 0, 0.44, 0.62, 0.645, 0.63, ['#ffd23f', '#2b2d42'], null, 22, 0, INK);
    const a = []; for (let k = 0; k < 14; k++) a.push(X(0, 0) + Math.cos(k * 0.449) * 0.52 * RX, Y(0, 0, 0.62) + Math.sin(k * 0.449) * 0.52 * RY); spots(g, a, 0.9, '#5d6b85');
    ell(g, 0, 0, 0.62, 0.4, '#76849b', INK);
  });
  let gz = 0.8;
  if (o.st === 'run') {
    const tau = o.runT || 0;
    if (tau < 5) { const f = tau / 5; gz = 0.8 + 7.6 * (f * f * (3 - 2 * f)); }
    else if (tau < 6.5) gz = 8.4;
    else if (tau < 7.5) { const f = (tau - 6.5) / 1.0; gz = 8.4 - 7.2 * f * f; }
    else gz = 0.8 + 0.4 * Math.exp(-(tau - 7.5) * 2) * Math.abs(Math.cos((tau - 7.5) * 6));
  }
  const isBack = (k) => { const an = (k / 8) * TAU + PI / 8; return Math.cos(an) + Math.sin(an) < 0; };
  const seat = (k, back) => {
    const an = (k / 8) * TAU + PI / 8, m = nr > k ? 1 : 0;
    stillAt(ctx, 'dropseat' + k + m, pt(Math.cos(an) * 0.47, Math.sin(an) * 0.47, gz + 0.38), 7, 18, 7, 8, (g) => {
      const pad = () => {
        g.beginPath(); g.roundRect(-4, -8.4, 8, 9.4, 2.2); g.fillStyle = '#c2334f'; g.fill(); gloss(g, 0, 4); g.strokeStyle = INK2; g.lineWidth = 0.8; g.stroke();
        g.fillStyle = '#ffd23f'; g.fillRect(-3.4, -8.2, 6.8, 1.2);
      };
      if (back) { if (m) head(g, [0, -8], k, 2.8); pad(); return; }
      pad();
      if (!m) { g.strokeStyle = '#ffd23f'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, -5, 2.6, 0.2, PI - 0.2); g.stroke(); return; }
      for (const q of [-1.4, 1.4]) { g.lineCap = 'round'; g.strokeStyle = INK2; g.lineWidth = 2.7; g.beginPath(); g.moveTo(q, 0); g.lineTo(q * 1.1, 4.6); g.stroke(); g.strokeStyle = ['#3f5a8c', '#6b5a4a', '#2f3a5c'][k % 3]; g.lineWidth = 1.9; g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(q * 1.1 + 0.3, 5.3, 1.4, 0.9, 0, 0, TAU); g.fill(); }
      rider(g, [0, 0], k);
      g.lineCap = 'round'; for (const [c, w] of [[INK2, 2.5], ['#ffd23f', 1.6]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-2.6, -6.4); g.lineTo(-2, -1.6); g.moveTo(2.6, -6.4); g.lineTo(2, -1.6); g.stroke(); }
    });
  };
  for (let k = 0; k < 8; k++) if (isBack(k)) seat(k, true);
  tower(ctx, 0, 0, gz, gz + 0.36, 0.5, 0.54, GOLD, '#ffe790', 4);
  // the mast: a steel framework, red and white, with the rails the ring runs on
  layer(ctx, o, 'mast', 10.6, (g) => {
    const m = 0.16, h = (zTop - 0.6) / K, n = 9;
    for (const [on2, dk] of [[onL, 0], [onR, -0.16]]) on2(g, m, zTop, () => {
      g.beginPath(); g.rect(-m - 0.01, -0.02, 2 * m + 0.02, h + 0.04); g.clip();
      g.fillStyle = shade('#8d99b3', dk); g.fillRect(-m, 0, 2 * m, h);
      g.fillStyle = 'rgba(30,24,70,0.28)'; g.fillRect(-m, 0, 2 * m, h);
      for (let k = 0; k < n; k++) {
        const y0 = (k * h) / n, y1 = ((k + 1) * h) / n, c = shade(k % 2 ? '#ef476f' : '#ffffff', dk);
        for (const [cc, w] of [['rgba(40,24,60,0.6)', 0.062], [c, 0.036]]) { g.strokeStyle = cc; g.lineWidth = w; g.beginPath(); g.moveTo(-m, y0); g.lineTo(m, (y0 + y1) / 2); g.lineTo(-m, y1); g.moveTo(-m, (y0 + y1) / 2); g.lineTo(m, (y0 + y1) / 2); g.stroke(); }
        g.fillStyle = c; g.strokeStyle = 'rgba(40,24,60,0.5)'; g.lineWidth = 0.014; for (const x of [-m, m - 0.055]) { g.fillRect(x, y0, 0.055, y1 - y0); g.strokeRect(x, y0, 0.055, y1 - y0); }
        g.fillRect(-m, y0, 2 * m, 0.036); g.strokeRect(-m, y0, 2 * m, 0.036);
      }
      g.fillStyle = lin(g, 0, 0, 0, h, 'rgba(255,255,250,0.2)', 'rgba(24,16,58,0)', 'rgba(24,16,58,0.22)'); g.fillRect(-m, 0, 2 * m, h);
    });
    // winch house with a rail round it
    box(g, -0.3, -0.3, 0.3, 0.3, zTop, zTop + 0.36, '#8fc4f0', '#3b8ed0', '#2f73ab', INK2);
    onL(g, 0.3, zTop + 0.36, () => { star(g, [0, 0.08], 0.075, '#ffd23f'); }); onR(g, 0.3, zTop + 0.36, () => { star(g, [0, 0.08], 0.075, '#e9b92f'); });
    cyl(g, 0, 0, zTop + 0.36, zTop + 0.5, 0.12, '#f4f6fa', '#ffffff', INK2);
  });
  for (let z = 1; z < 9.2; z += 1) bulb(ctx, pt(0.18, 0.18, z + 0.5), z); lamps(ctx);
  // the near half of the ring goes round the mast
  const x = X(0, 0), yt = Y(0, 0, gz + 0.36), m = 0.16;
  ctx.beginPath(); ctx.ellipse(x, yt, 0.54 * RX, 0.54 * RY, 0, 0, PI); ctx.lineTo(x - m * 64, yt); ctx.lineTo(x, yt + m * 32); ctx.lineTo(x + m * 64, yt); ctx.closePath(); ctx.fillStyle = '#ffe790'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.stroke();
  tower(ctx, 0, 0, gz, gz + 0.36, 0.5, 0.54, ['#ffcf4a'], null, 4, null, INK2);
  for (let k = 0; k < 7; k++) { const p = ((k + 0.5) / 7) * PI; star(ctx, [x + Math.cos(p) * 0.525 * RX, Y(0, 0, gz + 0.18) + Math.sin(p) * 0.525 * RY], 1.7, '#ef476f'); }
  for (let k = 0; k < 8; k++) if (!isBack(k)) seat(k, false);
  const b = pt(0, 0, 9.96);
  if (on) glow(ctx, b, 9, '#ff6b6b', 0.25 + 0.15 * Math.sin(T * 4));
  ball(ctx, b, 3.2, on ? '#ffb0a0' : '#ffd23f'); mastFlag(ctx, 0, 0, 10.02, 0.42, '#ef476f', 3);
}

// ---------- helter skelter ----------
// The chute winds round the tower and ends at the front. Its edges never change, so they are worked out once, in pixels
// from the middle of the ride.
const HELIX = (() => {
  const zB = 0.18, zT = 4.9, rB = 0.47, rT = 0.3, turns = 2.3, zTop = 4.15, zBot = 0.3, n = 92, wide = 0.36;
  const rAt = (z) => rB + ((rT - rB) * (z - zB)) / (zT - zB);
  const angle = (f) => PI / 4 + 0.5 + (1 - f) * turns * TAU;
  const at = (f, rr, dz) => {
    const an = angle(f), z = zTop + (zBot - zTop) * f, r = rAt(z) + rr;
    return [(Math.cos(an) - Math.sin(an)) * r * 32, (Math.cos(an) + Math.sin(an)) * r * 16 - (z + dz) * 16];
  };
  const inner = [], outer = [], lip = [], under = [], near = [], tone = [];
  for (let k = 0; k <= n; k++) { inner.push(at(k / n, -0.02, 0)); outer.push(at(k / n, wide, 0)); lip.push(at(k / n, wide, 0.34)); under.push(at(k / n, wide - 0.03, -0.12)); }
  for (let k = 0; k < n; k++) { const an = angle((k + 0.5) / n); near.push(Math.cos(an) + Math.sin(an) > 0); tone.push(Math.sin(an) - Math.cos(an)); }
  return { n, inner, outer, lip, under, near, tone, rAt, angle, at, zB, zT, rB, rT, wide };
})();
function slide(ctx, o) {
  const a = o.anim || 0, nr = count(o), HX = HELIX, n = HX.n, on = night > 0.3;
  plot(ctx, o, 'slide', (g, w, h) => {
    turf(g, -w, -h, w, h, '#7cc45a', 14);
    g.fillStyle = '#dcbf80'; g.beginPath(); g.ellipse(0.2, 0.2, 0.98, 0.98, 0, 0, TAU); g.fill(); g.fillStyle = '#f3dfa8'; g.beginPath(); g.ellipse(0.2, 0.2, 0.93, 0.93, 0, 0, TAU); g.fill(); specks(g, -0.5, -0.5, 1, 1, 110, ['#d9bd7c', '#fff3cf', '#c9ab6a']);
  }, (g) => { planter(g, -0.82, -0.82, 0.18, 0.12, 3); planter(g, 0.82, -0.82, 0.18, 0.12, 1); planter(g, -0.82, 0.82, 0.18, 0.12, 0); }, 30);
  layer(ctx, o, 'all', 7.2, (g) => {
    const strip = (A, B, k0, k1, fill) => { g.beginPath(); g.moveTo(A[k0][0], A[k0][1]); for (let k = k0 + 1; k <= k1; k++) g.lineTo(A[k][0], A[k][1]); for (let k = k1; k >= k0; k--) g.lineTo(B[k][0], B[k][1]); g.closePath(); g.fillStyle = fill; g.fill(); };
    const path = (A, k0, k1, c, w) => { g.beginPath(); g.moveTo(A[k0][0], A[k0][1]); for (let k = k0 + 1; k <= k1; k++) g.lineTo(A[k][0], A[k][1]); g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); };
    const runs = (near) => { const L = []; let k = 0; while (k < n) { if (HX.near[k] !== near) { k++; continue; } let e = k; while (e < n && HX.near[e] === near) e++; L.push([k, e]); k = e; } return L; };
    const rim = (k0, k1, base, ink) => {
      for (let k = k0; k < k1; k++) strip(HX.outer, HX.lip, k, k + 1, shade(base, HX.tone[k] * 0.13 - 0.02));
      for (let k = k0; k < k1; k += 4) { g.beginPath(); g.moveTo(HX.outer[k][0], HX.outer[k][1]); g.lineTo(HX.lip[k][0], HX.lip[k][1]); g.strokeStyle = 'rgba(20,30,80,0.22)'; g.lineWidth = 0.7; g.stroke(); }
      path(HX.outer, k0, k1, ink, 0.9); path(HX.lip, k0, k1, INK2, 2.6); path(HX.lip, k0, k1, '#fffaf0', 1.5);
    };
    const floor = (k0, k1, near) => {
      strip(HX.inner, HX.outer, k0, k1, near ? '#ffd23f' : '#e8b233');
      // polished: a light band along the middle, dark next to the tower
      const mid = []; for (let k = k0; k <= k1; k++) mid.push([HX.inner[k][0] * 0.4 + HX.outer[k][0] * 0.6, HX.inner[k][1] * 0.4 + HX.outer[k][1] * 0.6]); g.beginPath(); mid.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.strokeStyle = 'rgba(255,255,240,0.5)'; g.lineWidth = 2.6; g.stroke();
      path(HX.inner, k0, k1, 'rgba(90,40,10,0.35)', 2.4);
    };
    footing(g, 0, 0, 0.18, 0.86, 0.36);
    for (const [k0, k1] of runs(false)) { rim(k0, k1, '#8fc4f0', INK); floor(k0, k1, false); }
    // the tower: painted boards on a brick foot, twisted stripes
    tower(g, 0, 0, HX.zB, HX.zT, HX.rB, HX.rT, STRIPES, null, 12, 0.26, INK2);
    g.beginPath(); for (let z = 0.5; z < HX.zT; z += 0.42) { const r = HX.rAt(z); g.moveTo(r * RX, -z * 16); g.ellipse(0, -z * 16, r * RX, r * RY, 0, 0, PI); } g.strokeStyle = 'rgba(90,20,50,0.16)'; g.lineWidth = 0.7; g.stroke();
    tower(g, 0, 0, HX.zB, 0.52, HX.rB + 0.03, HX.rB + 0.02, ['#a8795f', '#96694f'], null, 14, 0, INK2);
    // shade the chute throws on the tower, just under it
    for (const [k0, k1] of runs(true)) { g.beginPath(); for (let k = k0; k <= k1; k++) { const an = HX.angle(k / n), z = 4.15 - 3.85 * (k / n), r = HX.rAt(z - 0.4) + 0.005, x = (Math.cos(an) - Math.sin(an)) * r * 32, y = (Math.cos(an) + Math.sin(an)) * r * 16 - (z - 0.42) * 16; if (k > k0) g.lineTo(x, y); else g.moveTo(x, y); } g.strokeStyle = 'rgba(40,16,60,0.2)'; g.lineWidth = 7; g.lineCap = 'butt'; g.stroke(); }
    const door = (an, z, r, w, h, c) => {
      const p = pt(Math.cos(an) * r, Math.sin(an) * r, z);
      g.beginPath(); g.roundRect(p[0] - w / 2 - 1, p[1] - h - 1, w + 2, h + 1.6, [w / 2 + 1, w / 2 + 1, 0.6, 0.6]); g.fillStyle = '#fffaf0'; g.fill(); g.strokeStyle = INK2; g.lineWidth = 0.8; g.stroke();
      g.beginPath(); g.roundRect(p[0] - w / 2, p[1] - h, w, h, [w / 2, w / 2, 0, 0]); g.fillStyle = on ? lin(g, 0, p[1] - h, 0, p[1], '#ffe9a8', '#ffb84a') : c || lin(g, p[0] - w, p[1] - h, p[0] + w, p[1], '#cdeaf8', '#6f9fce'); g.fill();
      if (w < 6) { g.strokeStyle = '#fffaf0'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(p[0], p[1] - h); g.lineTo(p[0], p[1]); g.stroke(); } else if (!on) { g.fillStyle = '#7a4a2c'; g.fillRect(p[0] - w / 2 + 1, p[1] - h * 0.62, w - 2, h * 0.62); ball(g, [p[0] + 1.8, p[1] - 3.4], 0.7, '#ffd23f', null); }
    };
    door(-0.1, HX.zB, HX.rB + 0.02, 7.5, 11, '#4a2c22');
    door(PI / 4 + 0.75, 2.3, HX.rAt(2.3) * 0.97, 4.4, 6.6); door(-0.02, 3.2, HX.rAt(3.2) * 0.97, 4.4, 6.6); door(PI / 4, 3.55, HX.rAt(3.55) * 0.98, 4.4, 6.6);
    for (const [k0, k1] of runs(true)) {
      // struts hold the chute up; its underside is dark
      for (let k = k0 + 6; k < k1 - 3; k += 12) { const an = HX.angle(k / n), z = 4.15 - 3.85 * (k / n), p = HX.under[k], r = HX.rAt(z - 0.55); if (z < 0.8) continue; const q = [(Math.cos(an) - Math.sin(an)) * r * 32, (Math.cos(an) + Math.sin(an)) * r * 16 - (z - 0.6) * 16]; line(g, p, q, INK2, 2.8); line(g, p, q, '#3b8ed0', 1.7); }
      strip(HX.outer, HX.under, k0, k1, '#1d4a78');
      floor(k0, k1, true); rim(k0, k1, '#3b8ed0', INK2);
    }
    // rings round the chute's side: a star every half turn
    for (let k = 5; k < n; k += 11) if (HX.near[k] && Math.abs(HX.tone[k]) < 1.1) star(g, [(HX.outer[k][0] + HX.lip[k][0]) / 2, (HX.outer[k][1] + HX.lip[k][1]) / 2], 2, '#fff4dc');
    // the thick mat at the end, and a pile of mats to slide on
    const m0 = HX.at(1, HX.wide / 2, 0), mu = (m0[0] + 5) , my = m0[1] + 4;
    for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(mu, my + 1.6 - k * 1.1, 11, 5.6, 0, 0, TAU); g.fillStyle = ['#048a68', '#06b98c', '#19d8a4'][k]; g.fill(); } g.strokeStyle = INK2; g.lineWidth = 0.8; g.stroke(); g.beginPath(); g.ellipse(mu, my - 0.6, 7, 3.4, 0, 0, TAU); g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 0.9; g.stroke();
    footingBox(g, 0.62, -0.4, 0.86, -0.12, 0.18, 0.3, 0.08); for (let k = 0; k < 5; k++) box(g, 0.62, -0.4, 0.86, -0.12, 0.18 + k * 0.08, 0.26 + k * 0.08, shade(TOY[k], 0.2), TOY[k], shade(TOY[k], -0.2), INK);
    // gallery with a railing, then a shingled hat
    const zt = HX.zT, rg = HX.rT + 0.13;
    ell(g, 0, 0, zt - 0.1, rg - 0.03, 'rgba(24,16,58,0.35)');
    tower(g, 0, 0, zt - 0.05, zt + 0.1, rg - 0.02, rg, GOLD, '#e2b981', 4, null, INK2);
    tower(g, 0, 0, zt + 0.1, zt + 0.86, HX.rT - 0.02, HX.rT - 0.04, ['#fff4dc'], null, 4, null, INK2);
    for (const an of [PI / 4 - 0.5, PI / 4 + 0.5]) door(an, zt + 0.16, HX.rT * 0.95, 4.2, 8);
    g.beginPath(); for (let k = 0; k <= 12; k++) { const p = (k / 12) * PI, x = Math.cos(p) * (rg - 0.02) * RX, y = -(zt + 0.1) * 16 + Math.sin(p) * (rg - 0.02) * RY; g.moveTo(x, y); g.lineTo(x, y - 6); } g.strokeStyle = INK2; g.lineWidth = 1.8; g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 1; g.stroke();
    for (const [c, w] of [[INK2, 2.4], ['#ffcf4a', 1.5]]) { g.beginPath(); g.ellipse(0, -(zt + 0.1) * 16 - 6, (rg - 0.02) * RX, (rg - 0.02) * RY, 0, 0, PI); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
    ell(g, 0, 0, zt + 0.82, rg + 0.05, '#1d4a78');
    tent(g, 0, 0, zt + 0.84, 6.7, rg + 0.08, ['#3b8ed0', '#ffd23f'], 12, 0.2, INK2);
    g.beginPath(); for (let k = 0; k < 9; k++) { const p = ((k + 0.5) / 9) * PI, r = rg + 0.08; g.moveTo(Math.cos(p) * r * RX + 2.4, -(zt + 0.84) * 16 + Math.sin(p) * r * RY); g.arc(Math.cos(p) * r * RX, -(zt + 0.84) * 16 + Math.sin(p) * r * RY, 2.4, 0, PI); } g.fillStyle = '#ef476f'; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.7; g.stroke();
  });
  rimBulbs(ctx, 0, 0, HX.zT + 0.02, HX.rT + 0.13, 7);
  // guests on their mats
  if ((o.spin || 0) > 0.05) {
    const m = Math.min(4, nr);
    for (let k = 0; k < m; k++) {
      const f = (a * 0.24 + k * 0.27) % 1, an = HX.angle(f);
      if (Math.cos(an) + Math.sin(an) < -0.25) continue;
      const p = HX.at(f, HX.wide * 0.5, 0.12), x = ox + p[0], y = oy + p[1];
      ctx.fillStyle = TOY[(k * 2) % 6]; ctx.beginPath(); ctx.ellipse(x, y, 4.8, 2.4, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = INK2; ctx.lineWidth = 0.7; ctx.stroke();
      rider(ctx, [x, y - 0.4], k);
    }
  }
  mastFlag(ctx, 0, 0, 6.66, 0.5, '#ffd23f', 1); ball(ctx, pt(0, 0, 6.72), 2.6, '#ffd23f');
}

// ---------- hedge maze ----------
// Walls on a 5 x 5 grid of cells, and the way guests walk to the middle.
// back and front are the long outer hedges, which always lie behind and in front of the rest.
const MAZE = (() => {
  const g = (i) => -1.36 + i * 0.544, th = 0.075;
  const walls = [], back = [], front = [];
  const Hw = (i, j, n = 1, to = walls) => to.push({ u0: g(i) - th, u1: g(i + n) + th, v0: g(j) - th, v1: g(j) + th });
  const Vw = (i, j, n = 1, to = walls) => to.push({ u0: g(i) - th, u1: g(i) + th, v0: g(j) - th, v1: g(j + n) + th });
  Hw(0, 0, 5, back); Vw(0, 0, 5, back);
  Vw(5, 0, 5, front); Hw(0, 5, 2, front); Hw(3, 5, 2, front); // with a gap for the way in
  for (let i = 1; i < 4; i++) { Hw(i, 1); Hw(i, 4); Vw(1, i); if (i !== 1) Vw(4, i); }
  Hw(2, 2); Hw(2, 3); Vw(3, 2); // the middle, open to the left
  Vw(1, 4); Hw(3, 2); // dead ends
  for (const w of walls) w.d = (w.u0 + w.u1 + w.v0 + w.v1) / 2;
  const path = [[2, 4.62], [2, 4], [3, 4], [4, 4], [4, 3], [4, 2], [4, 1], [3, 1], [2, 1], [1, 1], [1, 2], [1.75, 2]].map(([i, j]) => [g(i + 0.5), g(j + 0.5)]);
  return { walls, back, front, path, g };
})();
/** A clipped hedge: dark inside, leaves in three greens on the sides and the top, some blossom. */
function hedgeArt(g, w, z0, z1, seed) {
  const R = seeded(seed), { u0, v0, u1, v1 } = w, lu = u1 - u0, lv = v1 - v0;
  box(g, u0, v0, u1, v1, z0, z1, '#4fbe5f', '#2c8f48', '#1f7340', null);
  const leaves = (n, at, cols, s) => { for (let t = 0; t < cols.length; t++) { g.fillStyle = cols[t]; g.beginPath(); for (let k = 0; k < n / cols.length; k++) { const [x, y] = at(); g.moveTo(x + s, y); g.ellipse(x, y, s, s * 0.62, R() * 3, 0, TAU); } g.fill(); } };
  leaves(lu * 120, () => pt(u0 + R() * lu, v1, z0 + R() * (z1 - z0)), ['#23803f', '#36a052', '#49b862'], 1.1);
  leaves(lv * 120, () => pt(u1, v0 + R() * lv, z0 + R() * (z1 - z0)), ['#175f35', '#278345', '#339650'], 1.1);
  leaves(Math.max(20, lu * lv * 700), () => pt(u0 + R() * lu, v0 + R() * lv, z1), ['#41ab55', '#6fd179', '#94e695'], 1.15);
  leaves((lu + lv) * 22, () => (R() < lu / (lu + lv) ? pt(u0 + R() * lu, v1, z1 - 0.01) : pt(u1, v0 + R() * lv, z1 - 0.01)), ['#a6f0a2', '#6fd179'], 1.2);
  // darker at the foot
  for (const [on, v, a, b] of [[onL, v1, u0, u1], [onR, u1, -v1, -v0]]) on(g, v, z1, () => { const h = (z1 - z0) / K; g.fillStyle = lin(g, 0, h * 0.4, 0, h, 'rgba(10,30,50,0)', 'rgba(10,30,50,0.36)'); g.fillRect(a, h * 0.4, b - a, h * 0.6 + 0.01); });
}
const seeded = (s) => { let x = (s * 9301 + 49297) >>> 0; return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; }; };
function maze(ctx, o) {
  const a = o.anim || 0, nr = count(o), g0 = MAZE.g, zh = 0.8, on = night > 0.3;
  plot(ctx, o, 'maze', (g, w, h) => {
    g.fillStyle = '#eddcae'; g.fillRect(-w, -h, 2 * w, 2 * h); specks(g, -w, -h, w, h, 420, ['#d4bb82', '#fff4d2', '#c9ad74', '#e3cd98'], 0.013);
    // shade beside each hedge, on the side away from the sun
    g.fillStyle = 'rgba(40,40,70,0.2)'; for (const q of [...MAZE.back, ...MAZE.walls]) { g.beginPath(); g.moveTo(q.u0, q.v0); g.lineTo(q.u0 + 0.12, q.v0 - 0.12); g.lineTo(q.u1 + 0.16, q.v0 - 0.12); g.lineTo(q.u1 + 0.16, q.v1 - 0.12); g.lineTo(q.u1, q.v1); g.lineTo(q.u0, q.v1); g.closePath(); g.fill(); }
  }, null, 4, '#c9b48e');
  const s = (o.w + o.h) * 16;
  const hedge = (w, k) => { const l = Math.max(-(X(w.u0, w.v1) - ox), 0), p = X(w.u1, w.v0) - ox; still(ctx, 'hedge' + k, Math.max(4, l + 3), 16 * (zh - (w.u0 + w.v0)) + 4, Math.max(4, p + 3), 16 * (w.u1 + w.v1) + 2, (g) => hedgeArt(g, w, 0.18, zh, k + 3)); };
  const pom = (u, v) => stillAt(ctx, 'pom', pt(u, v, zh), 9, 24, 9, 3, (g) => {
    // a cone of box with a ball on top, clipped by hand
    const leaf = (x, y, rx, ry, sd) => { const R = seeded(sd); g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fillStyle = '#2f9550'; g.fill(); for (const [c, n] of [['#3fae5c', 26], ['#6fd179', 16]]) { g.fillStyle = c; g.beginPath(); for (let k = 0; k < n; k++) { const an = R() * TAU, d = Math.sqrt(R()) * 0.86, px = x + Math.cos(an) * rx * d - (c === '#6fd179' ? rx * 0.18 : 0), py = y + Math.sin(an) * ry * d - (c === '#6fd179' ? ry * 0.22 : 0); g.moveTo(px + 1, py); g.ellipse(px, py, 1.05, 0.7, R() * 3, 0, TAU); } g.fill(); } g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); bulge(g, x, y, rx, ry, 0.9); g.strokeStyle = 'rgba(10,50,30,0.45)'; g.lineWidth = 0.7; g.stroke(); };
    leaf(0, -4, 6.8, 5.6, 2); line(g, [0, -9], [0, -13], '#6b4226', 1.8); leaf(0, -15.6, 4.7, 4.4, 5);
  });
  MAZE.back.forEach((w, k) => hedge(w, k)); pom(-1.36, -1.36);
  const items = [];
  MAZE.walls.forEach((w, k) => items.push({ d: w.d, w, k: k + 10 }));
  const m = Math.min(7, nr), L = MAZE.path.length - 1;
  for (let k = 0; k < m; k++) {
    let q = (a * 0.5 + k * 2.9) % (2 * L);
    if (q > L) q = 2 * L - q;
    const i = Math.min(L - 1, Math.floor(q)), f = q - i, A = MAZE.path[i], B = MAZE.path[i + 1];
    const u = A[0] + (B[0] - A[0]) * f, v = A[1] + (B[1] - A[1]) * f;
    items.push({ guest: k, u, v, d: u + v + 0.02, bob: Math.abs(Math.sin(a * 6 + k * 2)) * 0.05 });
  }
  items.push({ hut: 1, d: 0.32 });
  items.sort((p, q) => p.d - q.d);
  for (const it of items) {
    if (it.guest !== undefined) {
      const p = pt(it.u, it.v, 0.2 + it.bob);
      ctx.fillStyle = 'rgba(20,16,50,0.22)'; ctx.beginPath(); ctx.ellipse(p[0], p[1] + 0.4, 3.6, 1.8, 0, 0, TAU); ctx.fill();
      rider(ctx, [p[0], p[1] - 1.6], it.guest);
    } else if (it.hut) {
      layer(ctx, o, 'hut', 2.4, (g) => {
        // little pavilion with a gold prize in it
        cyl(g, 0, 0, 0.18, 0.28, 0.24, '#d9c08e', '#fff4dc', INK2);
        for (const [u, v] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14]]) post(g, u, v, 0.28, 1.3, 1.9, '#ffffff', '#cfd6e0');
        ball(g, pt(0, 0, 0.7), 3.2, '#ffd23f'); line(g, pt(0, 0, 0.28), pt(0, 0, 0.55), '#a87f1f', 2);
        post(g, 0.14, 0.14, 0.28, 1.3, 1.9, '#ffffff', '#cfd6e0');
        ell(g, 0, 0, 1.28, 0.29, '#7d2440'); tent(g, 0, 0, 1.3, 2.05, 0.31, STRIPES, 10, 0.2, INK2);
      });
      mastFlag(ctx, 0, 0, 2.02, 0.4, '#ffd23f', 2);
    } else hedge(it.w, it.k);
  }
  MAZE.front.forEach((w, k) => hedge(w, k + 40));
  pom(1.36, -1.36); pom(-1.36, 1.36); pom(1.36, 1.36);
  layer(ctx, o, 'gate', 2.4, (g) => {
    // entrance: a white arch grown over with roses
    const e0 = g0(2) + 0.02, e1 = g0(3) - 0.02, ev = g0(5), mid = (e0 + e1) / 2, r = (e1 - e0) / 2, R = seeded(8);
    onL(g, ev + 0.07, 1.8, () => {
      const y = r + 0.06, foot = (1.8 - 0.18) / K, arch = (e) => { g.beginPath(); g.moveTo(mid - r - e, foot); g.lineTo(mid - r - e, y); g.arc(mid, y, r + e, PI, 0); g.lineTo(mid + r + e, foot); };
      for (const e of [0, 0.09]) for (const [c, w] of [['rgba(40,24,60,0.6)', 0.052], ['#ffffff', 0.032]]) { arch(e); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
      g.strokeStyle = '#e9ecf5'; g.lineWidth = 0.018; g.beginPath(); for (let k = 0; k <= 8; k++) { const an = PI + (k / 8) * PI; g.moveTo(mid + Math.cos(an) * r, y + Math.sin(an) * r); g.lineTo(mid + Math.cos(an) * (r + 0.09), y + Math.sin(an) * (r + 0.09)); } for (let k = 0; k < 4; k++) { const yy = y + k * 0.1; g.moveTo(mid - r, yy); g.lineTo(mid - r - 0.09, yy); g.moveTo(mid + r, yy); g.lineTo(mid + r + 0.09, yy); } g.stroke();
      const spot = (f) => (f < 0.22 ? [mid - r - 0.045, foot - (f / 0.22) * (foot - y)] : f > 0.78 ? [mid + r + 0.045, y + ((f - 0.78) / 0.22) * (foot - y)] : (() => { const an = PI + ((f - 0.22) / 0.56) * PI; return [mid + Math.cos(an) * (r + 0.045), y + Math.sin(an) * (r + 0.045)]; })());
      for (const [c, n, q] of [['#23803f', 60, 0.034], ['#49b862', 46, 0.03], ['#8fe092', 20, 0.024]]) { g.fillStyle = c; for (let k = 0; k < n; k++) { const [x, yy] = spot(R()); g.beginPath(); g.ellipse(x + (R() - 0.5) * 0.13, yy + (R() - 0.5) * 0.11, q, q * 0.6, R() * 3, 0, TAU); g.fill(); } }
      for (let k = 0; k < 17; k++) { const [x, yy] = spot((k + 0.5) / 17), px = x + (R() - 0.5) * 0.1, py = yy + (R() - 0.5) * 0.08; g.fillStyle = '#d43a6c'; g.beginPath(); g.arc(px, py, 0.036, 0, TAU); g.fill(); g.fillStyle = '#ff8fb3'; g.beginPath(); g.arc(px - 0.008, py - 0.01, 0.022, 0, TAU); g.fill(); g.fillStyle = '#ffd6e4'; g.beginPath(); g.arc(px - 0.01, py - 0.013, 0.009, 0, TAU); g.fill(); }
    });
  });
  if (on) glow(ctx, pt(0, 0, 0.8), 10, '#ffd95a', 0.2);
}

// ---------- lookout tower ----------
function lookout(ctx, o) {
  const a = o.anim || 0, nr = count(o), on = night > 0.3;
  plot(ctx, o, 'tower', (g, w, h) => {
    blocks(g, -w, -h, w, h, 0.15, 0.15, ['#d9ecf7', '#c9e2f2', '#e6f3fa'], '#a9c4d8', 5, 0.012, 0);
    rounds(g, [[0.8, 0.86, 44, ['#2f73ab', '#4aa3e6']], [0.86, 0.93, 40, ['#ffffff', '#8fc4f0']], [0.93, 0.98, 44, ['#ffcf4a']]]);
  }, (g) => { for (const [u, v] of [[-0.84, -0.84], [0.84, -0.84], [-0.84, 0.84]]) plant(g, 'bush', u, v, 0.18, 0.62); }, 24);
  layer(ctx, o, 'base', 1.2, (g) => {
    footing(g, 0, 0, 0.18, 0.76);
    cyl(g, 0, 0, 0.18, 0.32, 0.76, '#2f73ab', '#eef6fb', INK2); cyl(g, 0, 0, 0.32, 0.42, 0.66, '#4aa3e6', '#ffffff', INK2);
    const y = Y(0, 0, 0.42); g.beginPath(); for (let k = 0; k < 20; k++) { const p = (k * TAU) / 20; g.moveTo(Math.cos(p) * 0.3 * RX, y + Math.sin(p) * 0.3 * RY); g.lineTo(Math.cos(p) * 0.66 * RX, y + Math.sin(p) * 0.66 * RY); } g.strokeStyle = 'rgba(47,115,171,0.35)'; g.lineWidth = 0.7; g.stroke();
    tower(g, 0, 0, 0.42, 0.56, 0.28, 0.2, ['#dfe7f1'], '#c3cedd', 3, null, INK2);
  });
  rimBulbs(ctx, 0, 0, 0.26, 0.76, 9);
  let f = 0;
  if (o.st === 'run') {
    const x = Math.min(1, (o.runT || 0) / RIDES.tower.dur);
    f = smooth(x / 0.36) - smooth((x - 0.64) / 0.36);
  }
  const gz = 0.56 + 7.16 * f, rot = a * 0.55, zc = 9.05, x = X(0, 0);
  const column = (z0, z1) => {
    if (z1 <= z0) return;
    tower(ctx, 0, 0, z0, z1, 0.125, 0.125, PALE, null, 3, null, INK2);
    ctx.beginPath(); for (const q of [-0.5, 0.1, 0.62]) { ctx.moveTo(x + q * 5.6, Y(0, 0, z0) + 2); ctx.lineTo(x + q * 5.6, Y(0, 0, z1) + 2); } ctx.strokeStyle = 'rgba(60,80,130,0.22)'; ctx.lineWidth = 0.8; ctx.lineCap = 'butt'; ctx.stroke();
    for (let z = Math.ceil(z0 / 1.5 + 0.01) * 1.5; z < z1 - 0.1; z += 1.5) { cyl(ctx, 0, 0, z, z + 0.16, 0.145, '#4aa3e6', null, INK); if (on) bulb(ctx, pt(0.09, 0.09, z + 0.7), z); }
    lamps(ctx);
  };
  column(0.56, gz + 0.1);
  // the cabin: a ring of glass that turns as it climbs
  const rc = 0.52, g0 = gz + 0.2, g1 = gz + 1.06, y0 = Y(0, 0, g0), y1 = Y(0, 0, g1);
  tower(ctx, 0, 0, gz - 0.12, g0, 0.3, rc + 0.02, ['#2ec4b6'], null, 4, null, INK2);
  cyl(ctx, 0, 0, g0 - 0.02, g0 + 0.1, rc + 0.03, '#ffffff', null, INK2);
  cyl(ctx, 0, 0, g0 + 0.1, g1, rc, on ? '#a37a34' : '#3f6c96', null, null);
  const yb = Y(0, 0, g0 + 0.4), m = Math.min(8, nr);
  for (let k = 0; k < m; k++) { const ph = rot + (k * TAU) / 8, sn = Math.sin(ph); if (sn > 0.05) rider(ctx, [x + Math.cos(ph) * 0.4 * RX, yb + sn * 0.4 * RY + 3], k); }
  ctx.globalAlpha *= on ? 0.5 : 0.36; cyl(ctx, 0, 0, g0 + 0.1, g1, rc, on ? '#ffe9a0' : '#c9ecfd', null, null); ctx.globalAlpha /= on ? 0.5 : 0.36;
  ctx.lineCap = 'butt';
  for (const [c, w] of [[INK2, 2], ['#ffffff', 1.2]]) {
    ctx.beginPath(); for (let k = 0; k < 10; k++) { const ph = rot + (k * TAU) / 10, sn = Math.sin(ph); if (sn <= 0) continue; const px = x + Math.cos(ph) * rc * RX; ctx.moveTo(px, y0 + sn * rc * RY - 1.6); ctx.lineTo(px, y1 + sn * rc * RY); } ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke();
  }
  if (!on) for (const [q, w, al] of [[-0.78, 5, 0.6], [-0.42, 2.4, 0.45]]) { const px = x + q * rc * RX, dy = Math.sqrt(1 - q * q) * rc * RY; ctx.globalAlpha *= al; poly(ctx, [[px + 2, y1 + dy], [px + 2 + w, y1 + dy + w * 0.3], [px + w - 1, y0 + dy + w * 0.3 - 2], [px - 1, y0 + dy - 2]], '#ffffff'); ctx.globalAlpha /= al; }
  cyl(ctx, 0, 0, g1 - 0.04, g1 + 0.12, rc + 0.06, '#ffffff', null, INK2);
  // shallow domed roof in panels
  const yr = Y(0, 0, g1 + 0.12), rx = (rc + 0.05) * RX, ry = (rc + 0.05) * RY;
  const dome = () => { ctx.beginPath(); ctx.ellipse(x, yr, rx, ry, 0, 0, PI); ctx.ellipse(x, yr, rx, ry * 1.4, 0, PI, TAU); ctx.closePath(); };
  dome(); ctx.fillStyle = '#2ec4b6'; ctx.fill(); bulge(ctx, x, yr - ry * 0.1, rx, ry * 1.4, 0.8); ctx.strokeStyle = INK2; ctx.lineWidth = 1; ctx.stroke();
  ctx.beginPath(); for (let k = 0; k < 10; k++) { const ph = rot + (k * TAU) / 10, sx = x + Math.cos(ph) * rx, sy = yr + Math.sin(ph) * ry; if (Math.sin(ph) < -0.5) continue; ctx.moveTo(x, yr - ry * 0.9); ctx.quadraticCurveTo(x + (sx - x) * 0.7, yr - ry * 0.86 + (sy - yr) * 0.4, sx, sy); } ctx.strokeStyle = 'rgba(10,80,90,0.35)'; ctx.lineWidth = 0.9; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x, yr - ry * 0.66, rx * 0.34, ry * 0.34, 0, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = INK2; ctx.stroke();
  if (on) glow(ctx, [x, (y0 + y1) / 2 + 6], 24, '#ffe08a', 0.14);
  column(gz + 1.44, zc);
  // crown with a beacon
  tower(ctx, 0, 0, zc, zc + 0.24, 0.17, 0.27, BLUE, '#bfe0fa', 3, null, INK2);
  for (let k = 0; k < 5; k++) { const p = ((k + 0.5) / 5) * PI; bulb(ctx, [x + Math.cos(p) * 0.27 * RX, Y(0, 0, zc + 0.24) + Math.sin(p) * 0.27 * RY], k); } lamps(ctx);
  cone(ctx, 0, 0, zc + 0.24, zc + 0.86, 0.19, '#ef476f', INK2);
  const b = pt(0, 0, zc + 0.9);
  if (on) glow(ctx, b, 9, '#fff0a0', 0.3); ball(ctx, b, 2.4, on ? '#fff6c8' : '#ffd23f'); mastFlag(ctx, 0, 0, zc + 0.94, 0.4, '#2ec4b6', 2);
}

// ---------- octopus ----------
function octopus(ctx, o) {
  const a = o.anim || 0, s = o.spin || 0, rot = a * 0.8, nr = count(o);
  plot(ctx, o, 'octopus', (g, w, h) => {
    // mosaic by the sea: sand-coloured slabs, then waves of blue tiles round the basin
    blocks(g, -w, -h, w, h, 0.24, 0.24, ['#f0e2c0', '#e7d6ae', '#f6ebcf'], '#c9b48a', 5, 0.014);
    rounds(g, [[1.24, 1.32, 46, ['#2a6ea8', '#4aa3e6', '#8fd0f2', '#4aa3e6']], [1.32, 1.4, 52, ['#ffffff', '#cdeaf8']]]);
  }, (g) => {
    footing(g, 0, 0, 0.18, 1.2, 0.3);
    for (const [u, v, c] of [[-1.24, -1.24, '#ff8fa3'], [1.26, 1.22, '#ffb46a']]) { const p = pt(u, v, 0.18); footing(g, u, v, 0.18, 0.1, 0.3); g.save(); g.translate(p[0], p[1] - 2); g.scale(1, 0.72); g.beginPath(); for (let k = 0; k < 10; k++) { const an = -PI / 2 + (k * PI) / 5, r = k % 2 ? 2.6 : 6; g.lineTo(Math.cos(an) * r, Math.sin(an) * r); } g.closePath(); g.lineJoin = 'round'; g.fillStyle = c; g.strokeStyle = c; g.lineWidth = 2; g.stroke(); g.fill(); g.fillStyle = 'rgba(255,255,255,0.6)'; for (let k = 0; k < 5; k++) { const an = -PI / 2 + k * 1.2566; g.beginPath(); g.arc(Math.cos(an) * 3, Math.sin(an) * 3, 0.8, 0, TAU); g.fill(); } g.restore(); }
  }, 20, '#cfe0ec');
  layer(ctx, o, 'pool', 1, (g) => {
    cyl(g, 0, 0, 0.18, 0.34, 1.24, '#e9f4fa', '#ffffff', INK2);
    const y = Y(0, 0, 0.34); g.fillStyle = '#4aa3e6'; for (let k = 0; k < 19; k++) { const p = ((k + 0.5) / 19) * PI; g.beginPath(); g.ellipse(Math.cos(p) * 1.24 * RX, Y(0, 0, 0.255) + Math.sin(p) * 1.24 * RY, 2.2 * Math.sin(p) + 0.3, 0.9, 0, 0, TAU); g.fill(); }
    g.beginPath(); g.ellipse(0, y, 1.15 * RX, 1.15 * RY, 0, 0, TAU); g.save(); g.clip();
    g.fillStyle = rad(g, 0, y, 1.15 * RX, '#8fe3f4', '#5cc6ec', '#2f9fdc'); g.save(); g.translate(0, y); g.scale(1, 0.5); g.translate(0, -y); g.beginPath(); g.arc(0, y, 1.16 * RX, 0, TAU); g.fill(); g.restore();
    g.fillStyle = 'rgba(20,50,110,0.32)'; g.beginPath(); g.ellipse(0, y - 4, 1.2 * RX, 1.2 * RY, 0, PI, TAU); g.ellipse(0, y + 2.4, 1.15 * RX, 1.12 * RY, 0, TAU, PI, true); g.fill();
    // light nets on the floor of the basin
    const R = seeded(3); g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 0.9; for (let k = 0; k < 34; k++) { const an = R() * TAU, d = Math.sqrt(R()) * 1.08, x = Math.cos(an) * d * RX, yy = y + Math.sin(an) * d * RY, r = 2.4 + R() * 3; g.beginPath(); g.ellipse(x, yy, r * 1.5, r * 0.6, 0, R() * 3, 3 + R() * 3); g.stroke(); }
    g.restore(); g.beginPath(); g.ellipse(0, y, 1.15 * RX, 1.15 * RY, 0, 0, TAU); g.strokeStyle = INK2; g.lineWidth = 1; g.stroke();
  });
  // rings running outwards on the water
  const wx = X(0, 0), wy = Y(0, 0, 0.33);
  for (let k = 0; k < 3; k++) { const f = (T * 0.22 + k / 3) % 1, r = 0.4 + f * 0.7; ctx.strokeStyle = `rgba(255,255,255,${0.5 * (1 - f)})`; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(wx, wy, r * RX, r * RY, 0, 0, TAU); ctx.stroke(); }
  rimBulbs(ctx, 0, 0, 0.34, 1.21, 13);
  const R = 1.0, arms = [];
  for (let k = 0; k < 8; k++) {
    const an = rot + (k * TAU) / 8, cu = Math.cos(an), sv = Math.sin(an), lift = 0.5 + s * (0.72 + 0.62 * Math.sin(a * 2.3 + k * 2.2));
    arms.push({ cu, sv, k, lift, near: cu + sv >= 0, lit: cu - sv < 0, A: pt(cu * 0.2, sv * 0.2, 1.95), B: pt(cu * R, sv * R, lift + 0.62), C: pt(cu * 0.72, sv * 0.72, 2.35 + lift * 0.5) });
  }
  arms.sort((p, q) => p.cu + p.sv - q.cu - q.sv);
  ctx.beginPath(); ctx.ellipse(X(0.05, -0.05), Y(0.05, -0.05, 0.34), 0.42 * RX, 0.42 * RY, 0, 0, TAU);
  for (const m of arms) { const x = X(m.cu * R + 0.03, m.sv * R - 0.03), y = Y(m.cu * R + 0.03, m.sv * R - 0.03, 0.34); ctx.moveTo(x + 0.2 * RX, y); ctx.ellipse(x, y, 0.2 * RX, 0.2 * RY, 0, 0, TAU); }
  ctx.fillStyle = 'rgba(14,30,90,0.24)'; ctx.fill();
  // an arm: a tapering strip, light along its back, a row of suckers underneath
  const limb = (m) => {
    const { A, B, C } = m, dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, up = ny > 0 ? -1 : 1, at = (t, e) => { const q = 1 - t; return [q * q * A[0] + 2 * q * t * C[0] + t * t * B[0] + nx * e, q * q * A[1] + 2 * q * t * C[1] + t * t * B[1] + ny * e]; };
    ctx.beginPath(); ctx.moveTo(A[0] + nx * 4.4, A[1] + ny * 4.4); ctx.quadraticCurveTo(C[0] + nx * 3.5, C[1] + ny * 3.5, B[0] + nx * 1.9, B[1] + ny * 1.9); ctx.lineTo(B[0] - nx * 1.9, B[1] - ny * 1.9); ctx.quadraticCurveTo(C[0] - nx * 3.5, C[1] - ny * 3.5, A[0] - nx * 4.4, A[1] - ny * 4.4); ctx.closePath();
    ctx.fillStyle = m.lit ? '#a66df0' : '#8c52d6'; ctx.fill(); ctx.strokeStyle = INK2; ctx.lineWidth = 1; ctx.stroke();
    const S = []; for (let t = 0.22; t < 0.97; t += 0.15) { const p = at(t, -up * (3 - t * 1.6)); S.push(p[0], p[1]); } spots(ctx, S, 1.25, '#ffb3da');
    ctx.lineCap = 'round'; ctx.beginPath(); let p = at(0.06, up * 1.7); ctx.moveTo(p[0], p[1]); const q = at(1, up * 0.6), c = at(0.5, up * 1.4); ctx.quadraticCurveTo(2 * c[0] - (p[0] + q[0]) / 2, 2 * c[1] - (p[1] + q[1]) / 2, q[0], q[1]); ctx.strokeStyle = 'rgba(236,216,255,0.75)'; ctx.lineWidth = 1.5; ctx.stroke();
  };
  const car = (m) => {
    // a scallop shell to sit in
    const n = Math.min(2, Math.max(0, nr - m.k * 2)), u = m.cu * R, v = m.sv * R, p = pt(u, v, m.lift), col = TOY[m.k % 6];
    stillAt(ctx, 'shell' + (m.k % 6), p, 12, 14, 12, 6, (g) => {
      const fan = (dy, h, c) => { g.beginPath(); g.moveTo(-3, 3 + dy); for (let k = 0; k <= 6; k++) { const an = PI + (k / 6) * PI, x = Math.cos(an) * 9.6, y = dy - 3 + Math.sin(an) * h; if (!k) g.lineTo(x, y); else { const am = PI + ((k - 0.5) / 6) * PI; g.quadraticCurveTo(Math.cos(am) * 11, dy - 3 + Math.sin(am) * h * 1.16, x, y); } } g.lineTo(3, 3 + dy); g.closePath(); g.fillStyle = c; g.fill(); bulge(g, 0, dy - 3, 10.4, h, 0.7); g.strokeStyle = INK2; g.lineWidth = 0.9; g.stroke(); g.beginPath(); for (let k = 1; k < 6; k++) { const an = PI + (k / 6) * PI; g.moveTo(Math.cos(an) * 1.6, 2.4 + dy); g.lineTo(Math.cos(an) * 9, dy - 3 + Math.sin(an) * h * 0.96); } g.strokeStyle = 'rgba(40,24,60,0.25)'; g.lineWidth = 0.8; g.stroke(); };
      fan(0, 9.4, tint(col, 0.25));
    });
    const sp = Math.sin(a * 2.4 + m.k) * 0.5;
    for (let j = 0; j < n; j++) head(ctx, [p[0] + (j ? 3 : -3) + sp, p[1] - 6.6], m.k * 2 + j, 2.7);
    stillAt(ctx, 'shellB' + (m.k % 6), p, 12, 8, 12, 8, (g) => {
      g.beginPath(); g.moveTo(-9.6, -3.6); for (let k = 0; k < 6; k++) { const x0 = -9.6 + k * 3.2; g.quadraticCurveTo(x0 + 1.6, -5.4, x0 + 3.2, -3.6); } g.quadraticCurveTo(8.4, 4.6, 0, 5); g.quadraticCurveTo(-8.4, 4.6, -9.6, -3.6); g.closePath(); g.fillStyle = col; g.fill(); bulge(g, 0, -1, 10, 7, 0.75); g.strokeStyle = INK2; g.lineWidth = 0.9; g.stroke();
      g.beginPath(); for (let k = 1; k < 6; k++) { g.moveTo(-9.6 + k * 3.2, -3.4); g.lineTo((-9.6 + k * 3.2) * 0.35, 4.4); } g.strokeStyle = 'rgba(40,24,60,0.25)'; g.lineWidth = 0.8; g.stroke(); ball(g, [0, 1.2], 1.6, '#fffaf0');
    });
  };
  for (const m of arms) if (!m.near) { car(m); limb(m); }
  // the hub is the octopus itself
  tower(ctx, 0, 0, 0.34, 1.9, 0.36, 0.25, ['#7d46c7', '#9560e0'], null, 12, rot + 0.3, INK2);
  cyl(ctx, 0, 0, 0.34, 0.5, 0.41, '#ffd23f', null, INK2);
  for (const m of arms) if (m.near) limb(m);
  const hc = pt(0, 0, 2.62), hx = hc[0], hy = hc[1];
  stillAt(ctx, 'octohead', hc, 18, 26, 18, 16, (g) => {
    g.beginPath(); g.moveTo(-13, 6); g.bezierCurveTo(-19, -8, -11, -16, 0, -16); g.bezierCurveTo(11, -16, 19, -8, 13, 6); g.quadraticCurveTo(0, 16, -13, 6); g.closePath(); g.fillStyle = '#a066ec'; g.fill(); bulge(g, 0, -2, 16, 14.6, 1); g.strokeStyle = INK2; g.lineWidth = 1; g.stroke();
    g.fillStyle = 'rgba(110,50,190,0.4)'; for (const [x, y, r] of [[9.6, -5, 1.9], [12.2, -0.4, 1.3], [6.4, -9.4, 1.4], [-11.6, 1, 1.4]]) { g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, 0, TAU); g.fill(); }
    // sailor's cap
    g.beginPath(); g.ellipse(-1, -14.2, 9, 3.4, -0.06, 0, TAU); g.fillStyle = '#ffffff'; g.fill(); g.stroke(); g.beginPath(); g.moveTo(-8.6, -14.8); g.quadraticCurveTo(-8, -21, -1, -21.4); g.quadraticCurveTo(6.4, -21, 6.8, -15); g.quadraticCurveTo(-1, -12.4, -8.6, -14.8); g.closePath(); g.fillStyle = '#ffffff'; g.fill(); gloss(g, -1, 8, 0.8); g.stroke(); g.beginPath(); g.moveTo(-8.7, -15.4); g.quadraticCurveTo(-1, -12.8, 6.8, -15.6); g.strokeStyle = '#2f73ab'; g.lineWidth = 1.7; g.stroke(); ball(g, [-1, -21.6], 1.5, '#ef476f');
    for (const x of [-5.2, 5.2]) { g.beginPath(); g.ellipse(x, 0.4, 4.2, 4.8, 0, 0, TAU); g.fillStyle = '#ffffff'; g.fill(); g.strokeStyle = INK2; g.lineWidth = 0.9; g.stroke(); }
    g.fillStyle = 'rgba(255,120,180,0.6)'; for (const x of [-10, 10]) { g.beginPath(); g.ellipse(x, 5.4, 2.4, 1.4, 0, 0, TAU); g.fill(); }
    g.beginPath(); g.moveTo(-4, 6.8); g.quadraticCurveTo(0, 12.6, 4.4, 6.4); g.quadraticCurveTo(0, 8.6, -4, 6.8); g.closePath(); g.fillStyle = '#5a1f63'; g.fill(); g.strokeStyle = '#4a2a80'; g.lineWidth = 1; g.lineJoin = 'round'; g.stroke();
  });
  const look = 1.3 * Math.sin(a * 0.9), shut = Math.sin(T * 0.9) > 0.985;
  for (const x of [-5.2, 5.2]) { if (shut) { line(ctx, [hx + x - 3.6, hy + 0.6], [hx + x + 3.6, hy + 0.6], '#5a2f9a', 1.6); continue; } dot(ctx, [hx + x + look, hy + 1.4], 2.6, '#2b2352'); dot(ctx, [hx + x + look - 0.9, hy + 0.3], 0.95, '#ffffff'); }
  for (const m of arms) if (m.near) car(m);
}

// ---------- tumbler ----------
function tumbler(ctx, o) {
  const nr = count(o), A = along(ctx, o), { ax, ay, P, bx, front } = A, on = night > 0.3;
  plot(ctx, o, 'tumbler', (g, w, h) => {
    blocks(g, -w, -h, w, h, 0.5, 0.5, ['#5f6b85', '#58637c', '#66728d'], '#434c63', 4, 0.016, 0); specks(g, -w, -h, w, h, 60, ['rgba(255,255,255,0.16)', 'rgba(20,20,40,0.25)'], 0.016);
    // sunbeams painted from the middle
    for (let k = 0; k < 16; k++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 3, (k * TAU) / 16, ((k + 0.5) * TAU) / 16); g.closePath(); g.fillStyle = 'rgba(255,180,60,0.2)'; g.fill(); }
  }, null, 4, '#b9b3cc');
  const piv = 3.2, L = 2.15;
  let th = 0;
  if (o.st === 'run') { const tau = o.runT || 0, x = Math.min(1, tau / RIDES.tumbler.dur); th = TAU * 4 * smooth(x) + 0.9 * Math.sin(x * PI) * Math.sin(tau * 2.3); }
  const c = Math.cos(th), sn = Math.sin(th);
  // a point on the turning part: p along the axle, r out from it, tn across (both in levels)
  const G = (p, r, tn = 0) => P(p, (sn * r + c * tn) / K, piv - c * r + sn * tn);
  layer(ctx, o, 'stage', 2, (g) => {
    footingBox(g, ...(ax ? [-1.0, -0.46, 1.0, 0.46] : [-0.46, -1.0, 0.46, 1.0]), 0.18);
    bx(g, -1.0, -0.44, 1.0, 0.44, 0.18, 0.46, '#f7b54a', '#e0563c', '#b8402f', INK2);
    front(g, 0.44, 0.46, () => { g.fillStyle = '#ffd23f'; for (let k = 0; k < 10; k++) { g.beginPath(); g.moveTo(-1 + k * 0.2, 0.125); g.lineTo(-0.9 + k * 0.2, 0.015); g.lineTo(-0.8 + k * 0.2, 0.125); g.closePath(); g.fill(); } });
    onFlat(g, 0.46, () => { const [x0, y0, x1, y1] = ax ? [-0.96, -0.4, 0.96, 0.4] : [-0.4, -0.96, 0.4, 0.96]; boards(g, x0, y0, x1, y1, 0.1, ['#d9b27c', '#cfa56c', '#e2be8c'], 6, !ax); });
    bx(g, -0.3, 0.44, 0.3, 0.6, 0.18, 0.32, '#e9c793', '#c99b5f', '#a87c48', INK2);
  });
  const support = (p, k) => {
    layer(ctx, o, 'leg' + k, 4, (g) => {
      const top = P(p, 0, piv);
      A.foot(g, p, -0.74); A.foot(g, p, 0.74);
      beam(g, P(p, -0.74, 0.22), top, '#d63a5f', 5); beam(g, P(p, 0.74, 0.22), top, '#ef476f', 5);
      lattice(g, P(p, -0.4, 1.5), P(p, 0.4, 1.5), 5, '#ff7d99', 6); lattice(g, P(p, -0.22, 2.3), P(p, 0.22, 2.3), 4, '#ff7d99', 4);
      ball(g, top, 6, '#ffd23f', INK2); star(g, top, 3.8, '#ef476f');
    });
    for (let j = 0; j < 4; j++) bulb(ctx, P(p, 0.74 - (j + 0.6) * 0.15, 0.18 + (j + 0.6) * 0.616), j + k * 2);
    lamps(ctx);
    mastFlag(ctx, ax * p, ay * p, piv + 0.36, 0.4, k ? '#ffd23f' : '#06d6a0', k * 2);
  };
  const arm = (p) => {
    beam(ctx, G(p, -1.0), G(p, L), '#f4f6fa', 4);
    const w0 = G(p, -1.18), w1 = G(p, -0.72);
    line(ctx, w0, w1, INK2, 10.4); line(ctx, w0, w1, '#ffb52e', 9); line(ctx, [w0[0] - 1.6, w0[1] - 1.6], [w1[0] - 1.6, w1[1] - 1.6], 'rgba(255,255,235,0.6)', 2);
  };
  const turning = () => {
    const front2 = c + sn > 0, W = 1.04, o0 = G(-W, L - 1.0), a1 = G(W, L - 1.0), b1 = G(-W, L + 0.06);
    const back = () => {
      // the board behind the seats: a sunset, seen from the back it is plain boards
      onPlane(ctx, o0, a1, b1, () => {
        ctx.fillStyle = front2 ? '#ff8a3d' : '#2f5f9e'; ctx.fillRect(0, 0, 1, 1);
        if (front2) { ctx.fillStyle = '#ffd23f'; for (let k = 0; k < 9; k++) { const an = PI + (k / 8) * PI; ctx.beginPath(); ctx.moveTo(0.5, 1); ctx.lineTo(0.5 + Math.cos(an - 0.09) * 1.2, 1 + Math.sin(an - 0.09) * 1.8); ctx.lineTo(0.5 + Math.cos(an + 0.09) * 1.2, 1 + Math.sin(an + 0.09) * 1.8); ctx.fill(); } ctx.fillStyle = '#ef476f'; ctx.fillRect(0, 0, 1, 0.14); ctx.fillStyle = '#fff4dc'; ctx.fillRect(0, 0.14, 1, 0.04); }
        else { ctx.fillStyle = 'rgba(16,20,60,0.3)'; for (let k = 1; k < 10; k++) ctx.fillRect(k / 10, 0, 0.006, 1); ctx.fillRect(0, 0.3, 1, 0.04); ctx.fillRect(0, 0.7, 1, 0.04); }
      });
      poly(ctx, [o0, a1, G(W, L + 0.06), b1], null, INK2);
      for (let k = 0; k < 8; k++) bulb(ctx, G(-W + 0.06 + (k * 1.96) / 7, L - 0.93), k); if (front2) lamps(ctx); else { LAMPCLEAR(); }
    };
    const seats = () => {
      poly(ctx, [G(-1.2, L, 0), G(1.2, L, 0), G(1.2, L, 0.46), G(-1.2, L, 0.46)], '#34496b', INK2);
      const n = Math.min(7, Math.ceil(nr / 2));
      for (let k = 0; k < 7; k++) {
        const p = -W + ((k + 0.5) * 2 * W) / 7, s0 = G(p, L - 0.02, 0.16), s1 = G(p, L - 0.7, 0.16);
        line(ctx, s0, s1, INK2, 8.4); line(ctx, s0, s1, '#3b4a78', 7);
        if (k < n) { line(ctx, G(p, L - 0.08, 0.24), G(p, L - 0.5, 0.24), INK2, 6); line(ctx, G(p, L - 0.08, 0.24), G(p, L - 0.5, 0.24), TOY[(k * 5 + 2) % 6], 5); const f = G(p, L + 0.22, 0.5); line(ctx, G(p, L - 0.05, 0.4), f, '#3f4a6b', 2.6); dot(ctx, f, 1.6, '#ffffff'); head(ctx, G(p, L - 0.76, 0.24), k * 3 + 1, 2.8); }
      }
      ctx.beginPath(); for (let k = 0; k < 7; k++) { const p = -W + ((k + 0.5) * 2 * W) / 7, g0 = G(p, L - 0.62, 0.32), g1 = G(p, L - 0.1, 0.46); ctx.moveTo(g0[0], g0[1]); ctx.lineTo(g1[0], g1[1]); } ctx.strokeStyle = INK2; ctx.lineWidth = 2.4; ctx.stroke(); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 1.5; ctx.stroke();
    };
    arm(-1.2);
    if (front2) { back(); seats(); } else { seats(); back(); }
    arm(1.2);
  };
  support(-1.3, 0);
  if (sn < 0) { turning(); support(1.3, 1); } else { support(1.3, 1); turning(); }
  void on;
}
const LAMPCLEAR = () => { LAMPS_ON.length = 0; LAMPS_OFF.length = 0; };

// ---------- slingshot ----------
function slingshot(ctx, o) {
  const nr = count(o), on = night > 0.3, A = along(ctx, o), { ax, ay, P, bx } = A, zTop = 9.9;
  plot(ctx, o, 'slingshot', (g, w, h) => {
    g.fillStyle = '#4b5268'; g.fillRect(-w, -h, 2 * w, 2 * h); specks(g, -w, -h, w, h, 260, ['rgba(255,255,255,0.14)', 'rgba(10,10,30,0.3)', 'rgba(150,160,190,0.25)'], 0.011);
    for (const [r, c] of [[0.42, '#ffffff'], [0.36, '#ef476f'], [0.26, '#ffffff'], [0.17, '#ef476f']]) { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(255,210,63,0.9)'; for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { g.save(); if (!ax) g.rotate(PI / 2); g.translate(s * (0.62 + k * 0.13), 0); g.beginPath(); g.moveTo(s * 0.07, -0.13); g.lineTo(-s * 0.02, 0); g.lineTo(s * 0.07, 0.13); g.lineTo(s * 0.12, 0.13); g.lineTo(s * 0.03, 0); g.lineTo(s * 0.12, -0.13); g.fill(); g.restore(); }
  }, null, 4, '#c9c3d6');
  let h = 0, shake = 0, roll = 0;
  if (o.st === 'run') {
    const tau = ((o.runT || 0) * 9) / RIDES.slingshot.dur;
    if (tau < 1) shake = Math.sin(tau * 45) * 0.04 * tau;
    else { const x = tau - 1, k = 1 - smooth((x - 5) / 3); h = k * 6.4 * (1 - Math.exp(-0.5 * x) * Math.cos(2.5 * x)); roll = k * (x * 3.2 + Math.sin(x * 2.5)); }
  }
  const cz = 0.98 + h + shake;
  const mast = (sg, k) => {
    layer(ctx, o, 'mast' + k, 11, (g) => {
      const ft = P(sg * 1.14, 0, 0.18), top = P(sg * 1.42, 0, zTop), m = (f, d = 0) => [ft[0] + (top[0] - ft[0]) * f + d, ft[1] + (top[1] - ft[1]) * f];
      A.foot(g, sg * 1.14, 0, 0.18, 0.15); A.foot(g, sg * 1.42, 0, 0.18, 0.08);
      beam(g, P(sg * 1.42, 0, 0.18), m(0.36), '#c9d1de', 2.6);
      // framework: dark inside, zigzag, two rails, red and white by turns
      const w0 = 5, w1 = 3, N = 26; line(g, m(0.01), m(1), 'rgba(40,40,80,0.5)', 6);
      for (const e of [-1, 1]) line(g, m(0, e * w0), m(1, e * w1), INK2, 3.2);
      for (let t = 0; t < 2; t++) for (let q = 0; q < N; q++) { const f0 = q / N, f1 = (q + 1) / N, wa = w0 + (w1 - w0) * f0, wb = w0 + (w1 - w0) * f1, s = q % 2 ? 1 : -1, col = (q >> 1) % 2 ? '#ef476f' : '#ffffff'; if (!t) line(g, m(f0, s * wa), m(f1, -s * wb), INK2, 2.6); else { line(g, m(f0, s * wa), m(f1, -s * wb), col, 1.4); for (const e of [-1, 1]) line(g, m(f0, e * wa), m(f1, e * wb), e < 0 ? col : shade(col, -0.16), 1.9); } }
      box(g, ax * sg * 1.42 - 0.1, ay * sg * 1.42 - 0.1, ax * sg * 1.42 + 0.1, ay * sg * 1.42 + 0.1, zTop - 0.2, zTop + 0.12, '#8fc4f0', '#3b8ed0', '#2f73ab', INK2);
      // the drum the rope is wound on
      const dp = P(sg * 0.86, 0, 0.34); footing(g, ax * sg * 0.86, ay * sg * 0.86, 0.18, 0.16); for (const e of [-3.6, 3.6]) { g.beginPath(); g.ellipse(dp[0] + e, dp[1], 3, 5, 0, 0, TAU); g.fillStyle = e < 0 ? '#c9a227' : '#ffd23f'; g.fill(); g.strokeStyle = INK2; g.lineWidth = 0.9; g.stroke(); if (e < 0) { g.fillStyle = '#e9dcc0'; g.fillRect(dp[0] - 3, dp[1] - 3.4, 6.4, 6.8); g.strokeStyle = 'rgba(90,60,30,0.5)'; g.lineWidth = 0.6; g.beginPath(); for (let q = 0; q < 5; q++) { g.moveTo(dp[0] - 2.4 + q * 1.3, dp[1] - 3.4); g.lineTo(dp[0] - 2.4 + q * 1.3, dp[1] + 3.4); } g.stroke(); } }
    });
    for (let j = 1; j < 6; j++) { const f = j / 6; bulb(ctx, P(sg * (1.14 + 0.28 * f), 0.04, 0.18 + (zTop - 0.18) * f), j + k * 2); } lamps(ctx);
    const top = P(sg * 1.42, 0, zTop + 0.24); if (on) glow(ctx, top, 9, '#ff6b6b', 0.3); ball(ctx, top, 3.4, on ? '#ffb0a0' : '#ffd23f');
    mastFlag(ctx, ax * sg * 1.42, ay * sg * 1.42, zTop + 0.4, 0.36, k ? '#3b8ed0' : '#ef476f', k * 2);
  };
  const cp = P(0, 0, cz);
  const rope = (sg) => {
    const top = P(sg * 1.42, 0, zTop), end = [cp[0] + (top[0] - cp[0] > 0 ? 9 : -9), cp[1]];
    line(ctx, top, end, 'rgba(40,28,64,0.6)', 3); line(ctx, top, end, '#ffb52e', 1.8); ctx.setLineDash([2.4, 2.4]); line(ctx, top, end, '#fff0b8', 1.2); ctx.setLineDash([]);
  };
  mast(-1, 0);
  layer(ctx, o, 'pad', 1, (g) => {
    footingBox(g, -0.34, -0.34, 0.34, 0.34, 0.18, 0.4, 0.12); bx(g, -0.36, -0.36, 0.36, 0.36, 0.18, 0.38, '#8a99b0', '#5b6577', '#4b5464', INK2);
    onFlat(g, 0.38, () => { within(g, -0.32, -0.32, 0.32, 0.32, () => { g.fillStyle = '#ffd23f'; g.fillRect(-1, -1, 2, 2); g.fillStyle = '#2b2d42'; for (let k = -5; k < 6; k++) { g.beginPath(); g.moveTo(k * 0.2, -0.4); g.lineTo(k * 0.2 + 0.1, -0.4); g.lineTo(k * 0.2 + 0.9, 0.4); g.lineTo(k * 0.2 + 0.8, 0.4); g.fill(); } }); g.fillStyle = '#6c7a92'; g.beginPath(); g.arc(0, 0, 0.2, 0, TAU); g.fill(); g.strokeStyle = INK2; g.lineWidth = 0.02; g.stroke(); });
  });
  if (h > 0.2) ell(ctx, 0, 0, 0.4, Math.max(0.1, 0.24 - h * 0.012), 'rgba(20,16,50,0.24)');
  rope(-1);
  // the capsule: a cage with two seats
  const x = cp[0], y = cp[1], r = 11;
  if (on) glow(ctx, cp, 16, '#ffe9a0', 0.24);
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = on ? 'rgba(255,233,160,0.42)' : 'rgba(207,234,251,0.45)'; ctx.fill();
  stillAt(ctx, 'capseat' + Math.min(2, nr), cp, 12, 14, 12, 12, (g) => {
    g.beginPath(); g.roundRect(-8, -5.6, 16, 13, 4); g.fillStyle = '#c2334f'; g.fill(); gloss(g, 0, 8); g.strokeStyle = INK2; g.lineWidth = 0.9; g.stroke();
    if (nr > 0) rider(g, [-3.7, 3.4], 0); if (nr > 1) rider(g, [3.7, 3.4], 1);
    g.beginPath(); g.moveTo(-9.6, 2.6); g.lineTo(9.6, 2.6); g.quadraticCurveTo(8, 10.4, 0, 10.8); g.quadraticCurveTo(-8, 10.4, -9.6, 2.6); g.closePath(); g.fillStyle = '#ef476f'; g.fill(); bulge(g, 0, 2, 10, 9, 0.8); g.stroke(); star(g, [0, 6.6], 2.6, '#ffd23f');
  });
  const e = Math.max(0.6, Math.abs(Math.cos(roll)) * r), e2 = Math.max(0.6, Math.abs(Math.sin(roll)) * r);
  for (const [c, w] of [[INK2, 3], ['#ffd23f', 1.7]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.moveTo(x + e, y); ctx.ellipse(x, y, e, r, 0, 0, TAU); ctx.moveTo(x + e2, y); ctx.ellipse(x, y, e2, r, 0, 0, TAU); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(255,255,235,0.8)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(x, y, r + 0.1, PI * 1.05, PI * 1.5); ctx.stroke();
  for (const s of [-1, 1]) ball(ctx, [x + s * r, y], 2.4, '#5d6b85', INK2);
  rope(1); mast(1, 1);
}

// ---------- planes ----------
function planes(ctx, o) {
  const a = o.anim || 0, s = o.spin || 0, rot = a * 0.8, nr = count(o);
  plot(ctx, o, 'planes', (g, w, h) => {
    turf(g, -w, -h, w, h, '#83c85f', 31);
    // a little airfield: a round taxiway and a runway to the corner
    g.fillStyle = '#6d7690'; g.beginPath(); g.arc(0, 0, 0.98, 0, TAU); g.fill(); g.fillRect(-0.2, 0.7, 0.4, 0.5); g.strokeStyle = '#ffffff'; g.lineWidth = 0.022; g.setLineDash([0.1, 0.07]); g.beginPath(); g.arc(0, 0, 0.92, 0, TAU); g.stroke(); g.setLineDash([]);
    specks(g, -0.9, -0.9, 0.9, 0.9, 60, ['rgba(255,255,255,0.12)', 'rgba(20,20,40,0.2)']);
  }, (g) => {
    footing(g, 0, 0, 0.18, 0.84);
    // a wind sock, and two cones
    const p = pt(-0.86, 0.86, 0.18); line(g, p, [p[0], p[1] - 17], INK2, 2.4); line(g, p, [p[0], p[1] - 17], '#f4f6fa', 1.4); for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(p[0] + k * 2.6, p[1] - 18 + k * 0.7); g.lineTo(p[0] + 2.6 + k * 2.6, p[1] - 17.3 + k * 0.8); g.lineTo(p[0] + 2.6 + k * 2.6, p[1] - 13.6 + k * 0.3); g.lineTo(p[0] + k * 2.6, p[1] - 13.2 + k * 0.2); g.closePath(); g.fillStyle = k % 2 ? '#ffffff' : '#ff7a2e'; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.6; g.stroke(); }
    for (const [u, v] of [[0.86, -0.8], [0.8, 0.86]]) { const q = pt(u, v, 0.18); footing(g, u, v, 0.18, 0.05, 0.4); g.beginPath(); g.moveTo(q[0] - 3, q[1] + 0.4); g.lineTo(q[0], q[1] - 8); g.lineTo(q[0] + 3, q[1] + 0.4); g.quadraticCurveTo(q[0], q[1] + 2, q[0] - 3, q[1] + 0.4); g.fillStyle = '#ff7a2e'; g.fill(); gloss(g, q[0], 3); g.strokeStyle = INK2; g.lineWidth = 0.7; g.stroke(); g.fillStyle = '#fff'; g.fillRect(q[0] - 1.9, q[1] - 3.8, 3.8, 1.6); }
  }, 26);
  layer(ctx, o, 'base', 1, (g) => {
    cyl(g, 0, 0, 0.18, 0.36, 0.84, '#2a6ea8', '#bfe4f8', INK2);
    const y = Y(0, 0, 0.36); g.save(); g.beginPath(); g.ellipse(0, y, 0.8 * RX, 0.8 * RY, 0, 0, TAU); g.clip(); g.fillStyle = rad(g, 0, y, 38, '#e9f8ff', '#9fd8f4', '#6fc0ea'); g.fillRect(-60, y - 40, 120, 80);
    // painted clouds
    g.fillStyle = 'rgba(255,255,255,0.92)'; for (const [x, yy, q] of [[-22, 2, 1], [19, -6, 0.8], [6, 11, 0.9], [-4, -12, 0.7]]) for (const [dx, dy, r] of [[-5, 0, 3], [0, -1.4, 4.2], [5, 0, 3.2], [0, 1, 5]]) { g.beginPath(); g.ellipse(x + dx * q, y + yy + dy * q, r * q * 1.2, r * q * 0.55, 0, 0, TAU); g.fill(); }
    g.restore(); ell(g, 0, 0, 0.36, 0.8, null, INK);
    for (let k = 0; k < 13; k++) { const p = ((k + 0.5) / 13) * PI; g.beginPath(); g.arc(Math.cos(p) * 0.84 * RX, Y(0, 0, 0.27) + Math.sin(p) * 0.84 * RY, 1.2, 0, TAU); g.fillStyle = k % 2 ? '#ffd23f' : '#ffffff'; g.fill(); }
  });
  const R = 0.7, list = [];
  for (let k = 0; k < 6; k++) { const an = rot + (k * TAU) / 6, cu = Math.cos(an), sv = Math.sin(an), ph = a * 1.9 + k * 2.1; list.push({ cu, sv, k, z: 0.92 + s * (0.86 + 0.6 * Math.sin(ph)), climb: 0.12 * s * Math.cos(ph), near: cu + sv >= 0 }); }
  list.sort((p, q) => p.cu + p.sv - q.cu - q.sv);
  ctx.beginPath(); for (const m of list) { const x = X(m.cu * R + 0.03, m.sv * R - 0.03), y = Y(m.cu * R + 0.03, m.sv * R - 0.03, 0.37); ctx.moveTo(x + 0.2 * RX, y); ctx.ellipse(x, y, 0.2 * RX, 0.2 * RY, 0, 0, TAU); } ctx.fillStyle = 'rgba(20,40,90,0.2)'; ctx.fill();
  const arm = (m) => { const p = pt(m.cu * 0.2, m.sv * 0.2, 0.8), q = pt(m.cu * (R - 0.04), m.sv * (R - 0.04), m.z - 0.14); beam(ctx, p, q, m.near ? '#f4f6fa' : '#cfd6e0', 3.4); line(ctx, pt(m.cu * 0.2, m.sv * 0.2, 0.56), [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 1], '#8a99b0', 1.6); };
  const plane = (m) => {
    const col = TOY[m.k % 6], tu = -m.sv, tv = m.cu, u = m.cu * R, v = m.sv * R, lite = tint(col, 0.36), dk = tint(col, -0.22); // (tu, tv) is the way it flies
    const at = (f, q, h) => pt(u + tu * f + m.cu * q, v + tv * f + m.sv * q, m.z + h + (f / 0.22) * m.climb);
    const wing = (f0, f1, w, h, fill) => { poly(ctx, [at(f0, w, h), at(f0, -w, h), at(f1, -w, h), at(f1, w, h)], fill, INK2); };
    const tail = at(-0.27, 0, 0.04), nose = at(0.23, 0, 0), dx = nose[0] - tail[0], dy = nose[1] - tail[1], back = tu + tv < 0;
    wing(0.12, -0.02, 0.28, -0.1, dk);
    wing(-0.22, -0.3, 0.12, 0.04, lite);
    const body = () => {
      // fat at the nose, thin at the tail
      const l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
      ctx.beginPath(); ctx.moveTo(tail[0] + nx * 1.3, tail[1] + ny * 1.3); ctx.quadraticCurveTo(tail[0] + dx * 0.55 + nx * 5.4, tail[1] + dy * 0.55 + ny * 5.4, nose[0] + nx * 3.6, nose[1] + ny * 3.6); ctx.arc(nose[0], nose[1], 3.7, Math.atan2(ny, nx), Math.atan2(-ny, -nx), true); ctx.quadraticCurveTo(tail[0] + dx * 0.55 - nx * 5.4, tail[1] + dy * 0.55 - ny * 5.4, tail[0] - nx * 1.3, tail[1] - ny * 1.3); ctx.closePath();
      ctx.fillStyle = col; ctx.fill(); if (rich) { const top = Math.min(tail[1], nose[1]) - 4; clothShade(ctx, tail[0], top, Math.abs(dy) + 9, 0, 1.2); } ctx.strokeStyle = INK2; ctx.lineWidth = 0.9; ctx.stroke();
      line(ctx, at(-0.05, 0, 0.13), at(0.2, 0, 0.13), 'rgba(255,255,255,0.4)', 1.3);
      const e = at(-0.3, 0, 0.44); poly(ctx, [tail, e, [e[0] + dx * 0.16, e[1] + dy * 0.16 + 0.6], [tail[0] + dx * 0.34, tail[1] + dy * 0.34 - 1.8]], lite, INK2);
    };
    const pilots = () => { const n = Math.min(2, Math.max(0, nr - m.k * 2)); for (let j = 0; j < n; j++) { const jj = back ? 1 - j : j, q = at(-0.02 - jj * 0.13 + 0.03, 0, 0.36); head(ctx, q, m.k * 2 + j, 2.6); } };
    const spin = () => { const c = at(0.27, 0, 0); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.ellipse(c[0], c[1], Math.abs(m.cu + m.sv) * 3.4 + 1.4, 6, 0, 0, TAU); ctx.fill(); const pa = a * 17 + m.k, pc = Math.cos(pa) * 0.1, ps = Math.sin(pa) * 0.34; line(ctx, at(0.27, pc, ps), at(0.27, -pc, -ps), '#5b4636', 1.8); ball(ctx, c, 2, '#ffd23f'); };
    if (back) spin(); body(); pilots();
    // struts, then the upper wing with a ring painted on each end
    ctx.beginPath(); for (const w of [0.2, -0.2]) for (const f of [0.1, 0.02]) { const p = at(f, w, -0.08), q = at(f, w, 0.46); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); } ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 1; ctx.stroke();
    wing(0.15, 0.03, 0.3, 0.52, lite); for (const w of [0.21, -0.21]) { const p = at(0.09, w, 0.52); ctx.beginPath(); ctx.ellipse(p[0], p[1], 2.6, 1.4, 0, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.beginPath(); ctx.ellipse(p[0], p[1], 1.3, 0.7, 0, 0, TAU); ctx.fillStyle = '#ef476f'; ctx.fill(); }
    if (!back) spin();
  };
  for (const m of list) if (!m.near) { arm(m); plane(m); }
  tower(ctx, 0, 0, 0.36, 2.6, 0.24, 0.15, STRIPES, null, 8, rot, INK2);
  cyl(ctx, 0, 0, 0.36, 0.52, 0.28, '#ffcf4a', null, INK2); cyl(ctx, 0, 0, 0.66, 0.9, 0.27, '#3b8ed0', '#8fc4f0', INK2);
  for (const m of list) if (m.near) arm(m);
  // a cloud on top with the sun behind it
  cyl(ctx, 0, 0, 2.58, 2.72, 0.21, '#ffcf4a', '#ffe790', INK2);
  mastFlag(ctx, 0, 0, 3.4, 0.62, '#f78c1f', 1);
  const c = pt(0, 0, 3.08), rays = T * 0.3;
  ctx.beginPath(); for (let k = 0; k < 20; k++) { const an = rays + (k * TAU) / 20, r = k % 2 ? 12.4 : 9; const x = c[0] + 6 + Math.cos(an) * r, y = c[1] - 6 + Math.sin(an) * r; if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.closePath(); ctx.fillStyle = '#ffcf4a'; ctx.fill(); ctx.strokeStyle = INK2; ctx.lineWidth = 0.9; ctx.stroke(); ball(ctx, [c[0] + 6, c[1] - 6], 7.6, '#ffe27a');
  stillAt(ctx, 'cloud', c, 20, 14, 20, 12, (g) => {
    const puffs = (e, col) => { g.fillStyle = col; g.beginPath(); for (const [x, y, r] of [[-9, 2, 5.6], [-3, -2.4, 7], [5, -0.6, 6.2], [11, 3, 4.6], [0, 4, 6]]) { g.moveTo(x + r + e, y); g.arc(x, y, r + e, 0, TAU); } g.fill(); };
    puffs(0.9, '#7f97bd'); puffs(0, '#d3e4f4'); g.save(); g.beginPath(); g.rect(-20, -14, 40, 16.4); g.clip(); puffs(-0.6, '#ffffff'); g.restore(); g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.ellipse(-3, 1.8, 10, 2.6, 0, 0, TAU); g.fill();
  });
  for (const m of list) if (m.near) plane(m);
}

// ---------- minigolf ----------
const GOLF_SPOTS = [[-0.12, -1.04], [-1.04, -0.14], [-0.2, -0.18], [-0.22, 1.07], [0.76, -1.04], [0.62, 0.22]];
const GOLF_HOLES = [[1.07, -1.04, '#ef476f'], [-1.04, 1.07, '#ffd23f'], [0.62, 0.56, '#3b8ed0'], [1.07, 1.07, '#f78c1f']];
const GOLF_LANES = [[-0.35, -1.28, 1.28, -0.8], [-1.28, -0.35, -0.8, 1.28], [-0.38, -0.42, 0.86, 0.06], [0.38, -0.42, 0.86, 0.78], [-0.42, 0.86, 1.28, 1.28]];
function minigolf(ctx, o) {
  const a = o.anim || 0, nr = count(o), on = night > 0.3, Z = 0.27;
  plot(ctx, o, 'minigolf', (g, w, h) => {
    turf(g, -w, -h, w, h, '#86cb5e', 41);
    // stepping stones, pond and sand
    for (const [x, y] of [[-0.5, -0.5], [-0.62, -0.28], [-0.6, -0.04], [-0.58, 0.2], [1.06, -0.3], [1.1, -0.1], [1.08, 0.34], [1.04, 0.55]]) { g.beginPath(); g.ellipse(x, y, 0.075, 0.058, x * 9, 0, TAU); g.fillStyle = '#d7cfdd'; g.fill(); g.strokeStyle = 'rgba(40,24,60,0.35)'; g.lineWidth = 0.014; g.stroke(); }
    for (const [r, c] of [[0.36, '#d9d2c4'], [0.31, '#2f8fce'], [0.27, '#5cc3ee']]) { g.beginPath(); g.ellipse(-0.14, 0.45, r * 1.1, r, 0.4, 0, TAU); g.fillStyle = c; g.fill(); }
    g.strokeStyle = 'rgba(40,24,60,0.3)'; g.lineWidth = 0.014; for (let k = 0; k < 16; k++) { const an = k * 0.393; g.beginPath(); g.moveTo(-0.14 + Math.cos(an) * 0.34, 0.45 + Math.sin(an) * 0.31); g.lineTo(-0.14 + Math.cos(an) * 0.39, 0.45 + Math.sin(an) * 0.355); g.stroke(); }
    g.fillStyle = '#5fb35f'; for (const [x, y] of [[-0.28, 0.4], [-0.02, 0.58], [-0.2, 0.62]]) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, 0.055, 0.3, 5.9); g.fill(); } g.fillStyle = '#ff9ecf'; g.beginPath(); g.arc(-0.28, 0.38, 0.024, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 0.016; for (const [x, y, r] of [[-0.06, 0.36, 0.09], [-0.24, 0.55, 0.06]]) { g.beginPath(); g.arc(x, y, r, 2.4, 4.4); g.stroke(); }
  }, (g) => {
    // lanes: pale kerbs first, then the felt inside them, so lanes that meet run together
    for (const [u0, v0, u1, v1] of GOLF_LANES) footingBox(g, u0, v0, u1, v1, 0.18, 0.24, 0.06);
    for (const [u0, v0, u1, v1] of GOLF_LANES) box(g, u0, v0, u1, v1, 0.18, Z, '#fff4dc', '#dcab6e', '#b98648', INK2);
    onFlat(g, Z, () => {
      const e = 0.055; for (const [u0, v0, u1, v1] of GOLF_LANES) { g.fillStyle = '#1f7d45'; g.fillRect(u0 + e, v0 + e, u1 - u0 - 2 * e, v1 - v0 - 2 * e); }
      for (const [u0, v0, u1, v1] of GOLF_LANES) { const q = e + 0.022; g.fillStyle = '#35ab62'; g.fillRect(u0 + q, v0 + q, u1 - u0 - 2 * q, v1 - v0 - 2 * q); }
      for (const [u0, v0, u1, v1] of GOLF_LANES) within(g, u0 + e, v0 + e, u1 - e, v1 - e, () => { g.fillStyle = 'rgba(255,255,255,0.09)'; const long = u1 - u0 > v1 - v0; for (let k = 0; k < 12; k += 2) long ? g.fillRect(u0 + k * 0.16, v0, 0.16, v1 - v0) : g.fillRect(u0, v0 + k * 0.16, u1 - u0, 0.16); g.fillStyle = 'rgba(10,50,40,0.28)'; g.fillRect(u0, v0, u1 - u0, e + 0.035); });
      for (const [u, v] of GOLF_HOLES) { g.fillStyle = 'rgba(255,255,255,0.4)'; g.beginPath(); g.arc(u, v, 0.062, 0, TAU); g.fill(); g.fillStyle = '#12281c'; g.beginPath(); g.arc(u, v, 0.05, 0, TAU); g.fill(); }
      for (let k = 0; k < 4; k++) { const s = GOLF_SPOTS[k], x = s[0] + (k === 1 ? 0 : 0.14), y = s[1] + (k === 1 ? 0.14 : 0); g.fillStyle = '#ffd23f'; g.beginPath(); g.roundRect(x - 0.05, y - 0.05, 0.1, 0.1, 0.02); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, 0.024, 0, TAU); g.fill(); }
    });
    // the hut where the clubs are handed out
    footingBox(g, -1.3, -1.3, -0.76, -0.76, 0.18, 0.4, 0.14);
    box(g, -1.3, -1.3, -0.76, -0.76, 0.18, 1.12, '#fff6e6', '#fbf0dc', '#dfd2be', INK2);
    onL(g, -0.76, 1.12, () => { boards(g, -1.3, 0, -0.76, 0.42, 0.06, ['#fff3da', '#fbe9c8', '#fff8e8'], 3); g.fillStyle = '#ffa13d'; g.fillRect(-1.3, 0.32, 0.54, 0.1); windowAt(g, -1.19, 0.08, 0.32, 0.17, { frame: '#ef476f', glass: '#6a5a86', bars: 0 }); g.strokeStyle = '#c9d1de'; g.lineWidth = 0.014; g.beginPath(); for (let k = 0; k < 4; k++) { g.moveTo(-1.13 + k * 0.065, 0.09); g.lineTo(-1.13 + k * 0.065, 0.23); } g.stroke(); });
    onR(g, -0.76, 1.12, () => { boards(g, 0.76, 0, 1.3, 0.42, 0.06, ['#e2d2b2', '#d8c6a3', '#e9dabd'], 5); g.fillStyle = '#d6741a'; g.fillRect(0.76, 0.32, 0.54, 0.1); doorAt(g, 0.93, 0.1, 0.2, 0.32, '#8a5a3c', { n: 3 }); });
    const hc = -1.03, hp = pt(hc, hc, 1.92), E = 0.38, zz = 1.06, Lp = pt(hc - E, hc + E, zz), C = pt(hc + E, hc + E, zz), Rr = pt(hc + E, hc - E, zz);
    for (const [p, q, d, sd] of [[Lp, C, 0, 2], [C, Rr, -0.18, 4]]) { g.save(); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.lineTo(hp[0], hp[1]); g.closePath(); g.clip(); const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], o0 = [p[0] + hp[0] - m[0], p[1] + hp[1] - m[1]]; onPlane(g, o0, [o0[0] + q[0] - p[0], o0[1] + q[1] - p[1]], p, () => shingles(g, 0, 0, 1, 1.1, 0.14, 0.17, [shade('#ef476f', d), shade('#e23f66', d), shade('#ff5c81', d)], sd)); g.restore(); poly(g, [p, q, hp], null, INK2); }
    ball(g, [hp[0], hp[1] - 3.4], 4.6, '#ffffff', INK2); spots(g, [hp[0] - 1.6, hp[1] - 4.2, hp[0] + 1.3, hp[1] - 2.2, hp[0] + 0.6, hp[1] - 5.4, hp[0] - 0.8, hp[1] - 1.6, hp[0] + 2.6, hp[1] - 4.4], 0.6, 'rgba(110,120,150,0.55)');
  }, 44);
  const hc = -1.03, E = 0.38; if (on) glow(ctx, pt(hc, -0.74, 0.8), 9, '#ffd76a', 0.2);
  bulb(ctx, pt(hc - E, hc + E, 1.06), 0); bulb(ctx, pt(hc + E, hc + E, 1.06), 1); bulb(ctx, pt(hc + E, hc - E, 1.06), 2); lamps(ctx);
  // everything that stands up, from the back to the front
  const items = [];
  for (const [u, v, id, k] of [[-0.58, -0.66, 'bush', 0.5], [1.22, -0.56, 'bush', 0.4], [1.26, 0.7, 'bush', 0.4], [-0.6, 1.02, 'bush', 0.42]]) items.push({ d: u + v, f: () => stillAt(ctx, 'golf' + id + k, pt(u, v, 0.18), 12, 14, 12, 8, (g) => plant(g, id, 0, 0, 0, k, k)) });
  for (let k = 0; k < 4; k++) { const g = GOLF_HOLES[k]; items.push({ d: g[0] + g[1], f: () => mastFlag(ctx, g[0], g[1], Z, 0.8, g[2], k * 1.7) }); }
  const wu = -1.04, wv = 0.3;
  items.push({ d: wu + wv + 0.2, f: () => {
    stillAt(ctx, 'windmill', pt(wu, wv, Z), 13, 34, 13, 8, (g) => {
      tower(g, 0, 0, 0, 1.24, 0.22, 0.14, ['#f7ead0'], null, 3, null, INK2);
      // rough stone below, a little window, a blue shingled cap
      const R = seeded(4); for (let k = 0; k < 16; k++) { const p = R() * PI, z = R() * 0.42, x = Math.cos(p) * 0.21 * RX, y = -z * 16 + Math.sin(p) * 0.21 * RY; g.beginPath(); g.ellipse(x, y, 1.5 * Math.sin(p) + 0.4, 1, 0, 0, TAU); g.fillStyle = ['#cdbfae', '#b9a996', '#ddd0bf'][k % 3]; g.fill(); g.strokeStyle = 'rgba(60,40,50,0.3)'; g.lineWidth = 0.4; g.stroke(); }
      const d = pt(0, 0.2, 0); g.fillStyle = '#3d2f52'; g.beginPath(); g.roundRect(d[0] - 3, d[1] - 7, 6, 7.4, [3, 3, 0, 0]); g.fill(); g.strokeStyle = '#fffaf0'; g.lineWidth = 1; g.stroke();
      const q = pt(0.13, 0.05, 0.78); g.fillStyle = on ? '#ffd76a' : '#6f9fce'; g.beginPath(); g.arc(q[0], q[1], 1.5, 0, TAU); g.fill(); g.strokeStyle = '#8a5a35'; g.lineWidth = 0.8; g.stroke();
      cone(g, 0, 0, 1.22, 1.84, 0.19, '#3b8ed0', INK2);
    });
    const hz = Z + 1.24, th = a * 1.3 + 0.5, B = (r, an, off) => pt(wu + Math.cos(an) * r - Math.sin(an) * off, wv + 0.18, hz + (Math.sin(an) * r + Math.cos(an) * off) * K);
    ctx.beginPath(); for (let k = 0; k < 4; k++) { const an = th + (k * PI) / 2; quad(ctx, B(0.1, an, 0), B(0.42, an, 0), B(0.42, an, 0.1), B(0.1, an, 0.1)); } ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.strokeStyle = INK2; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.beginPath(); for (let k = 0; k < 4; k++) { const an = th + (k * PI) / 2; for (const r of [0.18, 0.26, 0.34]) { const p = B(r, an, 0), q = B(r, an, 0.1); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); } const p = B(0.1, an, 0.05), q = B(0.42, an, 0.05); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); } ctx.strokeStyle = 'rgba(138,90,53,0.6)'; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.beginPath(); for (let k = 0; k < 4; k++) { const e = B(0.42, th + (k * PI) / 2, 0), c0 = B(0, 0, 0); ctx.moveTo(c0[0], c0[1]); ctx.lineTo(e[0], e[1]); } ctx.strokeStyle = '#8a5a35'; ctx.lineWidth = 1.4; ctx.stroke();
    ball(ctx, B(0, 0, 0), 2, '#ef476f');
  } });
  items.push({ d: -0.08, f: () => { hoop(ctx, pt(0.1, -0.18, Z + 0.2 * K), 0.2, 0); ctx.strokeStyle = INK2; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#ff8a2e'; ctx.lineWidth = 3.4; ctx.stroke(); ctx.setLineDash([3, 3]); ctx.strokeStyle = '#fff4dc'; ctx.lineWidth = 3.4; ctx.lineCap = 'butt'; ctx.stroke(); ctx.setLineDash([]); } });
  items.push({ d: 1.8, f: () => stillAt(ctx, 'hump', pt(0.55, 1.07, Z), 22, 16, 22, 10, (g) => {
    // a hump in the front lane: its top, then the side you look at
    const at = (k, v) => pt(-0.25 + k / 12, v, 0.38 * Math.sin((k * PI) / 6));
    g.beginPath(); for (let k = 0; k <= 6; k++) { const p = at(k, -0.15); if (k) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); } for (let k = 6; k >= 0; k--) { const p = at(k, 0.15); g.lineTo(p[0], p[1]); } g.closePath(); g.fillStyle = lin(g, -14, -6, 14, 8, '#5fd08a', '#35ab62', '#23854a'); g.fill(); g.strokeStyle = INK2; g.lineWidth = 0.9; g.stroke();
    g.beginPath(); for (let k = 0; k <= 6; k++) { const p = at(k, 0.15); if (k) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); } g.closePath(); g.fillStyle = '#e3b87c'; g.fill(); g.stroke();
  }) });
  const m = Math.min(GOLF_SPOTS.length, Math.ceil(nr / 2));
  for (let k = 0; k < m; k++) {
    const g = GOLF_SPOTS[k];
    items.push({ d: g[0] + g[1] + 0.02, f: () => {
      const p = pt(g[0], g[1], Z + 0.02), sw = Math.sin(a * 2.6 + k * 1.9);
      ctx.fillStyle = 'rgba(20,16,50,0.22)'; ctx.beginPath(); ctx.ellipse(p[0] + 0.6, p[1] + 0.4, 4, 2, 0, 0, TAU); ctx.fill();
      line(ctx, [p[0] + 2.4, p[1] - 4.6], [p[0] + 4.8 + sw * 1.8, p[1] - 0.2], '#4b5464', 1.3); line(ctx, [p[0] + 4 + sw * 1.8, p[1]], [p[0] + 6.4 + sw * 1.8, p[1]], '#c9d1de', 1.8);
      rider(ctx, [p[0], p[1] - 1.6], k + 1);
    } });
  }
  items.sort((p, q) => p.d - q.d);
  for (const it of items) it.f();
}

// ---------- fun house ----------
function funhouse(ctx, o) {
  const a = o.anim || 0, s = o.spin || 0, nr = count(o), on = night > 0.3;
  plot(ctx, o, 'funhouse', (g, w, h) => { checks(g, -w, -h, w, h, 0.17, '#fff4dc', '#ffc85a'); }, (g) => {
    footingBox(g, -0.72, -0.72, 0.72, 0.72, 0.18, 0.5, 0.2);
    // two giant sweets by the door
    for (const [u, v, c] of [[0.88, -0.86, '#ef476f'], [-0.86, 0.88, '#2ec4b6']]) { const p = pt(u, v, 0.18); line(g, p, [p[0], p[1] - 15], INK2, 2.8); line(g, p, [p[0], p[1] - 15], '#ffffff', 1.7); ball(g, [p[0], p[1] - 19], 6, c, INK2); g.strokeStyle = '#fff4dc'; g.lineWidth = 1.5; g.lineCap = 'round'; g.beginPath(); for (let k = 0; k < 26; k++) { const an = k * 0.42, r = 0.5 + k * 0.19; const x = p[0] + Math.cos(an) * r, y = p[1] - 19 + Math.sin(an) * r; if (k) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
  }, 34);
  const B = 0.7, z0 = 0.18, zL = 2.4, zR = 2.2, ua = 0.1, F = B + 0.06, E = B + 0.12;
  const lean = -0.055 + 0.016 * Math.sin(a * 2.4) * s; // the house leans to the left, and sways while it runs
  const Q = (u, v, z) => pt(u + lean * (z - z0), v - lean * (z - z0), z);
  const za = (v) => 3.52 + 0.2 * v; // the ridge sags towards the back
  // a little tower behind the ridge, leaning the other way, under a party hat
  const l2 = 0.1 - 0.03 * Math.sin(a * 2.4) * s, zt = 4.25, u0 = -0.6, u1 = -0.12, v0 = -0.62, v1 = -0.14, uc = -0.36, vc = -0.38, e = 0.34;
  const Tw = (u, v, z) => pt(u + l2 * (z - 3), v - l2 * (z - 3), z);
  const stripesOn = (A0, B0, D0, c0, c1, n) => { onPlane(ctx, A0, B0, D0, () => { ctx.fillStyle = c0; ctx.fillRect(0, 0, 1, 1); ctx.fillStyle = c1; for (let k = 0; k < n; k += 2) ctx.fillRect(k / n, 0, 1 / n, 1); if (rich) { ctx.fillStyle = 'rgba(255,255,250,0.16)'; ctx.fillRect(0, 0, 1, 0.12); ctx.fillStyle = 'rgba(24,16,58,0.16)'; ctx.fillRect(0, 0.84, 1, 0.16); } }); };
  stripesOn(Tw(u0, v1, zt), Tw(u1, v1, zt), Tw(u0, v1, 2.2), '#2ec4b6', '#5fdccf', 6); poly(ctx, [Tw(u0, v1, zt), Tw(u1, v1, zt), Tw(u1, v1, 2.2), Tw(u0, v1, 2.2)], null, INK2);
  stripesOn(Tw(u1, v1, zt), Tw(u1, v0, zt), Tw(u1, v1, 2.2), '#1b8f85', '#28ab9f', 6); poly(ctx, [Tw(u1, v0, zt), Tw(u1, v1, zt), Tw(u1, v1, 2.2), Tw(u1, v0, 2.2)], null, INK2);
  const wc = Tw(uc, v1, 3.86);
  hoop(ctx, wc, 0.145, 0); ctx.fillStyle = on ? '#ffe9a0' : '#4a3a68'; ctx.fill(); ctx.strokeStyle = INK2; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = '#fff4dc'; ctx.lineWidth = 1.8; ctx.stroke();
  if (on) glow(ctx, wc, 8, '#ffd76a', 0.25);
  if (nr > 1) head(ctx, [wc[0], wc[1] + 0.6], 1, 2.3);
  const ap = Tw(uc, vc, 5.4); ap[0] += 3;
  const hatL = [Tw(uc - e, vc + e, zt), Tw(uc + e, vc + e, zt)], hatR = [hatL[1], Tw(uc + e, vc - e, zt)];
  for (const [[p, q], c, d] of [[hatL, '#ff70a6', '#ffd23f'], [hatR, '#cf4877', '#d9a92f']]) { poly(ctx, [p, q, ap], c); ctx.save(); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(ap[0], ap[1]); ctx.closePath(); ctx.clip(); ctx.beginPath(); for (let k = 0; k < 7; k++) { const f = ((k * 0.37 + 0.12) % 0.9) + 0.05, t = 0.12 + ((k * 0.29) % 0.7), x = (p[0] + (q[0] - p[0]) * f) * (1 - t) + ap[0] * t, y = (p[1] + (q[1] - p[1]) * f) * (1 - t) + ap[1] * t; ctx.moveTo(x + 1.5, y); ctx.arc(x, y, 1.5, 0, TAU); } ctx.fillStyle = d; ctx.fill(); ctx.restore(); poly(ctx, [p, q, ap], null, INK2); }
  ball(ctx, ap, 3.8, '#ffd23f', INK2);
  // walls: the gable with the face looks to the left
  const gab = [Q(-B, B, zL), Q(ua, B, za(B)), Q(B, B, zR), Q(B, B, z0), Q(-B, B, z0)];
  poly(ctx, gab, '#ffd23f'); if (rich) wallShade(ctx, gab[0][0], gab[0][1] - 14, gab[4][1] - gab[0][1] + 14, 0.5, 1.2);
  // rays of a sunrise behind the face
  ctx.save(); ctx.beginPath(); gab.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.clip(); const f0 = Q(-0.04, B, 1.5); ctx.beginPath(); for (let k = 0; k < 14; k++) { const an = (k * TAU) / 14 + 0.1; ctx.moveTo(f0[0], f0[1]); ctx.lineTo(f0[0] + Math.cos(an) * 70, f0[1] + Math.sin(an) * 70); ctx.lineTo(f0[0] + Math.cos(an + 0.22) * 70, f0[1] + Math.sin(an + 0.22) * 70); ctx.closePath(); } ctx.fillStyle = 'rgba(255,140,60,0.32)'; ctx.fill(); ctx.restore(); poly(ctx, gab, null, INK2);
  stripesOn(Q(B, B, zR), Q(B, -B, zR), Q(B, B, z0), '#e9a82a', '#f2bd4a', 10); poly(ctx, [Q(B, -B, zR), Q(B, B, zR), Q(B, B, z0), Q(B, -B, z0)], null, INK2);
  poly(ctx, [Q(-B, B, 0.52), Q(B, B, 0.52), Q(B, B, z0), Q(-B, B, z0)], '#ff70a6', INK); poly(ctx, [Q(B, -B, 0.52), Q(B, B, 0.52), Q(B, B, z0), Q(B, -B, z0)], '#cf4877', INK);
  for (let k = 0; k < 7; k++) dot(ctx, Q(-B + 0.1 + k * 0.2, B, 0.35), 1.3, '#fff4dc');
  // the face: two eyes that roll, a red nose and a wide smile
  const eye = (u, z, r, k) => {
    hoop(ctx, Q(u, B, z), r, 0); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = INK2; ctx.lineWidth = 1.2; ctx.stroke();
    const lk = a * 1.4 + k, at = (q) => Q(u + 0.03 + Math.cos(lk) * r * 0.34 * s, B, z - 0.08 + Math.sin(lk) * r * 0.5 * s + q);
    hoop(ctx, at(0), r * 0.62, 0); ctx.fillStyle = '#3b8ed0'; ctx.fill(); hoop(ctx, at(0), r * 0.36, 0); ctx.fillStyle = '#231f3a'; ctx.fill(); const g = at(0.1); dot(ctx, [g[0] - 1, g[1] - 0.6], 1.1, '#ffffff');
  };
  eye(-0.32, 2.1, 0.2, 0); eye(0.22, 1.92, 0.17, 0.6);
  ctx.lineCap = 'round'; ctx.beginPath(); let p = Q(-0.52, B, 2.6); ctx.moveTo(p[0], p[1]); p = Q(-0.34, B, 2.84); const p2 = Q(-0.18, B, 2.7); ctx.quadraticCurveTo(p[0], p[1], p2[0], p2[1]); p = Q(0.1, B, 2.44); ctx.moveTo(p[0], p[1]); p = Q(0.24, B, 2.56); const p3 = Q(0.4, B, 2.3); ctx.quadraticCurveTo(p[0], p[1], p3[0], p3[1]); ctx.strokeStyle = '#7d46c7'; ctx.lineWidth = 2.4; ctx.stroke();
  const m0 = Q(-0.5, B, 1.34), m1 = Q(0.46, B, 1.14), mc = Q(-0.02, B, 0.32), mu = Q(-0.02, B, 0.98);
  const mouth = () => { ctx.beginPath(); ctx.moveTo(m0[0], m0[1]); ctx.quadraticCurveTo(mc[0], mc[1], m1[0], m1[1]); ctx.quadraticCurveTo(mu[0], mu[1], m0[0], m0[1]); ctx.closePath(); };
  mouth(); ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.save(); ctx.clip(); ctx.beginPath(); for (let k = 1; k < 8; k++) { const t0 = Q(-0.5 + k * 0.12, B, 1.4), t1 = Q(-0.5 + k * 0.12, B, 0.4); ctx.moveTo(t0[0], t0[1]); ctx.lineTo(t1[0], t1[1]); } ctx.strokeStyle = 'rgba(60,40,80,0.3)'; ctx.lineWidth = 0.8; ctx.stroke(); ctx.restore(); mouth(); ctx.lineJoin = 'round'; ctx.strokeStyle = INK2; ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = '#e0365d'; ctx.lineWidth = 2.2; ctx.stroke(); ctx.lineJoin = 'miter';
  dot(ctx, m0, 3, '#ff9cc2'); dot(ctx, m1, 3, '#ff9cc2'); ball(ctx, Q(-0.06, B, 1.58), 4.4, '#ef476f', INK2);
  // the barrel you walk through, turning in the right-hand wall
  const bz = z0 + 0.34 * K + 0.05, bc = Q(B, 0.02, bz);
  hoop(ctx, bc, 0.36, 1); ctx.fillStyle = '#7d46c7'; ctx.fill(); ctx.strokeStyle = INK2; ctx.lineWidth = 1; ctx.stroke();
  hoop(ctx, bc, 0.29, 1); ctx.fillStyle = '#2ec4b6'; ctx.fill(); hoopWedges(ctx, bc, 0.29, 1, a * 2.2, 5, '#fff4dc'); hoop(ctx, bc, 0.29, 1); ctx.strokeStyle = 'rgba(24,16,58,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  hoop(ctx, bc, 0.14, 1); ctx.fillStyle = on ? '#8a5a2e' : '#3d2f52'; ctx.fill(); ctx.strokeStyle = INK2; ctx.lineWidth = 1; ctx.stroke();
  if (nr > 2 && s > 0.05) head(ctx, [bc[0], bc[1] + 0.8], 2, 2.3);
  for (let k = 0; k < 8; k++) { const an = (k * TAU) / 8 + 0.4; bulb(ctx, Q(B + 0.01, 0.02 + Math.cos(an) * 0.34, bz + Math.sin(an) * 0.34 * K), k); } lamps(ctx);
  // wobbly boards on the way in, and whoever is on them
  for (let k = 0; k < 3; k++) { const b0 = -0.2 + k * 0.28 + 0.05 * Math.sin(a * 4 + k * 2.1) * s, col = TOY[k + 2]; box(ctx, 0.73, b0, 0.92, b0 + 0.24, 0.18, 0.28, tint(col, 0.3), col, tint(col, -0.2), INK2); }
  if (s > 0.05) for (let k = 0; k < Math.min(2, nr); k++) { const f = (a * 0.22 + k * 0.5) % 1, g = pt(0.83, 0.7 - f * 0.62, 0.3 + Math.abs(Math.sin(a * 6 + k * 2)) * 0.06); rider(ctx, [g[0], g[1] - 1.6], k + 3); }
  // the roof: the slope you see, in wavy stripes, and its edge along the gable
  const Rg = (v) => Q(ua, v, za(v) + 0.04), Ev = (v) => Q(E, v, zR - 0.14), r0 = Rg(F), r1 = Rg(-B - 0.08), r2 = Ev(F);
  onPlane(ctx, r0, r1, r2, () => { ctx.fillStyle = '#9d6fe8'; ctx.fillRect(0, 0, 1, 1); ctx.fillStyle = '#f2c53a'; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(0.1 + k * 0.32, 0); ctx.bezierCurveTo(0.2 + k * 0.32, 0.35, 0.02 + k * 0.32, 0.65, 0.1 + k * 0.32, 1); ctx.lineTo(0.26 + k * 0.32, 1); ctx.bezierCurveTo(0.18 + k * 0.32, 0.65, 0.36 + k * 0.32, 0.35, 0.26 + k * 0.32, 0); ctx.fill(); } if (rich) { ctx.fillStyle = 'rgba(255,255,250,0.22)'; ctx.fillRect(0, 0, 1, 0.1); ctx.fillStyle = 'rgba(24,16,58,0.2)'; ctx.fillRect(0, 0.82, 1, 0.18); } });
  poly(ctx, [r0, r1, Ev(-B - 0.08), r2], null, INK2);
  const eL = Q(-E, F, zL - 0.14), tp = Rg(F), eR = Ev(F);
  poly(ctx, [eL, tp, eR, [eR[0], eR[1] + 4], [tp[0], tp[1] + 4.6], [eL[0], eL[1] + 4]], '#7d46c7', INK2);
  for (let k = 0; k < 4; k++) { const f = (k + 0.5) / 4; bulb(ctx, [eL[0] + (tp[0] - eL[0]) * f, eL[1] + (tp[1] - eL[1]) * f + 2], k); bulb(ctx, [tp[0] + (eR[0] - tp[0]) * f, tp[1] + (eR[1] - tp[1]) * f + 2], k + 2); } lamps(ctx);
  ball(ctx, [tp[0], tp[1] - 0.6], 3, '#ffd23f', INK2);
}

// ---------- 3D cinema ----------
const VAULT = (() => { const q = [], z = []; for (let j = 0; j <= 9; j++) { q.push(Math.cos((j * PI) / 9)); z.push(Math.sin((j * PI) / 9)); } return { q, z }; })();
const FILM = ['#9bdcf7', '#ffe08a', '#ffb3cf', '#b5efc0'];
function cinema(ctx, o) {
  const a = o.anim || 0, s = o.spin || 0, on = night > 0.3, A = along(ctx, o), { ax, ay, s: sg, P, bx, front, end } = A;
  plot(ctx, o, 'cinema', (g, w, h) => {
    blocks(g, -w, -h, w, h, 0.25, 0.25, ['#e3dcea', '#d6cde0', '#ede7f2'], '#b3a8c2', 7, 0.014, 0);
    // red carpet to the doors
    const [x0, y0, x1, y1] = ax ? [-0.34, 0, 0.34, h] : [0, -0.34, w, 0.34]; g.fillStyle = '#c22f53'; g.fillRect(x0, y0, x1 - x0, y1 - y0); g.fillStyle = '#ffcf4a'; if (ax) { g.fillRect(-0.3, y0, 0.025, y1); g.fillRect(0.275, y0, 0.025, y1); } else { g.fillRect(x0, -0.3, x1, 0.025); g.fillRect(x0, 0.275, x1, 0.025); }
  }, null, 4);
  const HP = 1.3, HQ = 0.76, z0 = 0.18, zW = 2.15, rise = 0.86, zT = zW + rise, HR = HQ + 0.07, pA = -HP - 0.05, pB = HP + 0.06, W = (zW - z0) / K;
  const V = (p, j) => P(p, HR * VAULT.q[j], zW - 0.03 + rise * VAULT.z[j]);
  // things on the long wall are placed from left to right as you see them (c), whichever way the hall lies
  const Lw = (c, z) => P(sg * c, HQ, z);
  layer(ctx, o, 'hall', 3.6, (g) => {
    footingBox(g, ...(ax ? [-HP, -HQ, HP, HQ] : [-HQ, -HP, HQ, HP]), z0, 0.45, 0.18);
    bx(g, -HP, -HQ, HP, HQ, z0, zW, '#fff6e6', '#fff1da', '#dccbb0', INK2);
    const wall = (dk, L) => () => {
      blocks(g, -L, 0, L, W, 0.3, 0.16, [shade('#fff3de', dk), shade('#fbe9cc', dk), shade('#fff8ea', dk)], shade('#dcc6a0', dk), 5, 0.01);
      g.fillStyle = shade('#ef476f', dk); g.fillRect(-L, W - 0.14, 2 * L, 0.14); g.fillStyle = shade('#ffcf4a', dk); g.fillRect(-L, W - 0.155, 2 * L, 0.02);
      for (let k = 0; k <= 4; k++) { const x = -L + 0.04 + (k * (2 * L - 0.08)) / 4; g.fillStyle = shade('#7d46c7', dk); g.fillRect(x - 0.03, 0, 0.06, W); g.strokeStyle = 'rgba(40,24,60,0.35)'; g.lineWidth = 0.012; g.strokeRect(x - 0.03, 0, 0.06, W); }
      g.fillStyle = lin(g, 0, 0, 0, W, 'rgba(24,16,58,0.34)', 'rgba(24,16,58,0)', 'rgba(24,16,58,0)', 'rgba(24,16,58,0.22)'); g.fillRect(-L, 0, 2 * L, W);
    };
    front(g, HQ, zW, wall(0, HP));
    // the underside of the roof, then the end wall, which runs on up into the gable
    g.beginPath(); for (let j = 0; j <= 9; j++) { const v = V(pB, j); if (j) g.lineTo(v[0], v[1]); else g.moveTo(v[0], v[1]); } g.closePath(); g.fillStyle = '#4b2f8a'; g.fill();
    let q = P(HP, HQ, zW); g.beginPath(); g.moveTo(q[0], q[1]); for (let j = 1; j <= 9; j++) { q = P(HP, HQ * VAULT.q[j], zW + rise * VAULT.z[j]); g.lineTo(q[0], q[1]); } g.closePath(); g.fillStyle = '#ecd9b8'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke();
    end(g, HP, zW, wall(-0.13, HQ));
    end(g, HP, zW, () => {
      for (const x of [-0.6, 0.36]) windowAt(g, x, 0.18, 0.24, 0.42, { frame: '#7d46c7', arch: true, t: 0.04, glass: '#9cc8ea', curtain: '#ef476f' });
      doorAt(g, -0.19, W - 0.42, 0.38, 0.42, '#7d46c7', { frame: '#ffcf4a', n: 4 });
      // a round window with a star in the gable
      g.beginPath(); g.arc(0, -0.12, 0.2, 0, TAU); g.fillStyle = on ? '#ffe9a0' : '#a9d8f4'; g.fill(); g.strokeStyle = 'rgba(40,24,60,0.6)'; g.lineWidth = 0.075; g.stroke(); g.strokeStyle = '#7d46c7'; g.lineWidth = 0.05; g.stroke(); star(g, [0, -0.115], 0.13, '#ffd23f');
    });
    // the round roof, in strips from the far side to the near one; those turned away are left out
    let seen = 0;
    for (let j = 8; j >= 0; j--) {
      const A0 = V(pA, j), B0 = V(pB, j), C0 = V(pB, j + 1), D0 = V(pA, j + 1);
      if (((B0[0] - A0[0]) * (D0[1] - A0[1]) - (B0[1] - A0[1]) * (D0[0] - A0[0])) * sg > 0) continue;
      if (j > seen) seen = j;
      const zm = (VAULT.z[j] + VAULT.z[j + 1]) / 2, qm = (VAULT.q[j] + VAULT.q[j + 1]) / 2;
      poly(g, [A0, B0, C0, D0], shade('#8a5be0', 0.42 * zm - 0.2 + (ax ? 0.08 : -0.12) * qm), 'rgba(40,20,90,0.25)');
    }
    // ribs with rivets
    for (const p of [-0.98, -0.66, -0.33, 0, 0.33, 0.66, 0.98]) { g.beginPath(); for (let j = 0; j <= seen + 1; j++) { const v = V(p, j); if (j) g.lineTo(v[0], v[1]); else g.moveTo(v[0], v[1]); } g.lineCap = 'butt'; g.strokeStyle = 'rgba(40,20,90,0.45)'; g.lineWidth = 2; g.stroke(); g.save(); g.translate(-0.7, -0.4); g.strokeStyle = 'rgba(220,200,255,0.6)'; g.lineWidth = 0.8; g.stroke(); g.restore(); }
    for (const [c, w] of [[INK2, 5], ['#ffcf4a', 3.4]]) { g.beginPath(); for (let j = 0; j <= 8; j++) { const v = V(pB, j); if (j) g.lineTo(v[0], v[1]); else g.moveTo(v[0], v[1]); } g.lineJoin = 'round'; g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
    line(g, V(pA, 0), V(pB, 0), INK2, 4); line(g, V(pA, 0), V(pB, 0), '#ffcf4a', 2.6);
    // the frame of the screen, doors and posters underneath
    front(g, HQ, zW, () => {
      const X0 = -0.98, yS = 0.05, hS = 0.48;
      g.fillStyle = 'rgba(24,16,58,0.3)'; g.fillRect(X0 + 0.04, yS + 0.04, 1.96, hS); g.fillStyle = '#34305a'; g.fillRect(X0, yS, 1.96, hS); g.strokeStyle = INK2; g.lineWidth = 0.025; g.strokeRect(X0, yS, 1.96, hS); g.strokeStyle = '#ffcf4a'; g.lineWidth = 0.02; g.strokeRect(X0 + 0.025, yS + 0.025, 1.91, hS - 0.05);
      doorAt(g, -0.28, W - 0.3, 0.27, 0.3, '#7d46c7', { frame: '#ffcf4a', n: 3 }); doorAt(g, 0.01, W - 0.3, 0.27, 0.3, '#7d46c7', { frame: '#ffcf4a', n: 3, left: true });
      for (const [x, c, d] of [[-0.93, '#ffd23f', '#ef476f'], [-0.62, '#5aa7e6', '#fff4dc'], [0.4, '#06d6a0', '#ffd23f'], [0.71, '#ff8fab', '#7d46c7']]) { g.fillStyle = '#fff'; g.fillRect(x, W - 0.31, 0.21, 0.27); g.strokeStyle = 'rgba(40,24,60,0.6)'; g.lineWidth = 0.016; g.strokeRect(x, W - 0.31, 0.21, 0.27); g.fillStyle = c; g.fillRect(x + 0.018, W - 0.292, 0.174, 0.234); g.fillStyle = d; g.beginPath(); g.arc(x + 0.1, W - 0.2, 0.05, 0, TAU); g.fill(); g.fillRect(x + 0.03, W - 0.105, 0.15, 0.022); }
    });
    bx(g, -0.42, HQ, 0.42, HQ + 0.1, z0, 0.27, '#e9d9f7', '#b9a0dc', '#9c82c4', INK2);
  });
  for (let k = 0; k < 9; k++) bulb(ctx, P(-1.2 + k * 0.3, HR, zW - 0.02), k);
  // the screen: it plays while a show is on
  front(ctx, HQ, zW, () => {
    const c = s > 0.3 ? FILM[Math.floor(a * 1.7) % 4] : on ? '#c9f1ff' : '#9bdcf7', f = Math.floor(a * 1.7) % 4;
    ctx.save(); ctx.beginPath(); ctx.rect(-0.92, 0.095, 1.84, 0.39); ctx.clip(); ctx.fillStyle = c; ctx.fillRect(-0.92, 0.095, 1.84, 0.39);
    // hills, a sun and a rocket that flies past
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.arc(0.62, 0.2, 0.08, 0, TAU); ctx.fill();
    ctx.fillStyle = tint(FILM[(f + 2) % 4], -0.2); ctx.beginPath(); ctx.moveTo(-0.92, 0.5); ctx.quadraticCurveTo(-0.6, 0.28, -0.24, 0.42); ctx.quadraticCurveTo(0.2, 0.3, 0.92, 0.46); ctx.lineTo(0.92, 0.5); ctx.fill();
    if (s > 0.3) { const x = -1 + ((a * 0.5) % 1) * 2.1; ctx.save(); ctx.translate(x, 0.3 - Math.sin(x * 2) * 0.05); ctx.rotate(1.35); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(0, 0, 0.045, 0.12, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#ef476f'; ctx.beginPath(); ctx.moveTo(-0.045, -0.04); ctx.lineTo(0, -0.15); ctx.lineTo(0.045, -0.04); ctx.fill(); ctx.fillStyle = '#ffb52e'; ctx.beginPath(); ctx.moveTo(-0.03, 0.1); ctx.lineTo(0, 0.22); ctx.lineTo(0.03, 0.1); ctx.fill(); ctx.restore(); }
    // 3D, in red and blue like the glasses
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [dx, dy, col, w] of [[-0.016, 0, '#2fb7e8', 0.085], [0.018, 0.006, '#ef476f', 0.085], [0, 0, '#ffffff', 0.05]]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(-0.3 + dx, 0.17 + dy); ctx.lineTo(-0.1 + dx, 0.17 + dy); ctx.lineTo(-0.19 + dx, 0.27 + dy); ctx.arc(-0.19 + dx, 0.335 + dy, 0.068, -PI / 2, 2.3); ctx.moveTo(0.06 + dx, 0.17 + dy); ctx.lineTo(0.06 + dx, 0.41 + dy); ctx.bezierCurveTo(0.34 + dx, 0.42 + dy, 0.34 + dx, 0.16 + dy, 0.06 + dx, 0.17 + dy); ctx.stroke(); }
    ctx.restore(); ctx.lineJoin = 'miter';
  });
  if (on) { glow(ctx, Lw(0, 1.5), 26, '#bfeaff', 0.16); glow(ctx, Lw(0, 0.62), 10, '#ffd76a', 0.2); glow(ctx, P(HP, 0, 1.4), 16, '#ffd76a', 0.12); }
  for (let k = 0; k < 9; k++) { bulb(ctx, Lw(-0.96 + k * 0.24, 2.04), k); bulb(ctx, Lw(-0.96 + k * 0.24, 0.98), k + 1); } lamps(ctx);
  // on the roof: a film reel that turns during the show, and a star
  const rp = sg * -0.52, rz = zT + 0.74, rc = P(rp, 0, rz), turn = a * 1.5;
  line(ctx, P(rp, 0, zT - 0.06), rc, INK2, 3.8); line(ctx, P(rp, 0, zT - 0.06), rc, '#9aa5b8', 2.4);
  const bk = [rc[0] + sg * 2.4, rc[1] - 1.2]; hoop(ctx, bk, 0.3, ay); ctx.fillStyle = '#2b2d42'; ctx.fill(); hoop(ctx, rc, 0.3, ay); ctx.fillStyle = '#5d6b85'; ctx.fill(); bulge(ctx, rc[0], rc[1], 10, 11, 0.6); ctx.strokeStyle = INK2; ctx.lineWidth = 1; ctx.stroke();
  ctx.beginPath(); for (let k = 0; k < 5; k++) { const an = turn + (k * TAU) / 5, g = P(rp + Math.cos(an) * 0.175, 0, rz + Math.sin(an) * 0.175 * K); ctx.moveTo(g[0] + 2.4, g[1]); ctx.arc(g[0], g[1], 2.4, 0, TAU); } ctx.fillStyle = on ? '#ffe9a0' : '#2b2d42'; ctx.fill();
  ball(ctx, rc, 2.2, '#ffd23f');
  const sp = P(sg * 0.5, 0, zT + 0.62);
  line(ctx, P(sg * 0.5, 0, zT - 0.06), sp, INK2, 3); line(ctx, P(sg * 0.5, 0, zT - 0.06), sp, '#9aa5b8', 1.8);
  if (on) glow(ctx, sp, 13, '#ffe680', 0.3); star(ctx, sp, 8.4, on ? '#fff0a0' : '#ffd23f');
}

// ---------- big pendulum ----------
function pendulum(ctx, o) {
  const a = o.anim || 0, s = o.spin || 0, nr = count(o), on = night > 0.3, piv = 6.1, L = 4.25, Rt = 0.5, n = 10, shown = Math.ceil((nr * n) / 16);
  plot(ctx, o, 'pendulum', (g, w, h) => {
    // a crater of glowing rock round the platform
    g.fillStyle = '#6b5a70'; g.fillRect(-w, -h, 2 * w, 2 * h); blocks(g, -w, -h, w, h, 0.3, 0.22, ['#77657c', '#6b5a70', '#837189'], '#4a3b52', 9, 0.02);
    g.fillStyle = rad(g, 0, 0, 1.36, 'rgba(255,170,40,0.95)', 'rgba(255,140,40,0.85)', 'rgba(240,80,40,0.55)', 'rgba(200,50,60,0)'); g.beginPath(); g.arc(0, 0, 1.36, 0, TAU); g.fill();
    g.strokeStyle = '#ffd23f'; g.lineWidth = 0.028; g.lineCap = 'round'; const R = seeded(12); for (let k = 0; k < 11; k++) { let an = (k * TAU) / 11 + R() * 0.3, r = 0.7; g.beginPath(); g.moveTo(Math.cos(an) * r, Math.sin(an) * r); for (let q = 0; q < 4; q++) { r += 0.13 + R() * 0.05; an += (R() - 0.5) * 0.3; g.lineTo(Math.cos(an) * r, Math.sin(an) * r); } g.stroke(); }
  }, null, 4, '#a898b0');
  const th = 1.18 * Math.sin(a * 1.5) * s, c = Math.cos(th), sn = Math.sin(th), turn = a * 1.3;
  // a point on the swinging part: p along the swing (tiles), d down the arm from the pivot (levels), q across
  const SP = (p, d, q = 0) => pt(p * c + (d * sn) / K, q, piv + p * K * sn - d * c);
  const legs = (g, sq) => {
    const top = pt(0, sq * 0.26, piv);
    for (const sp of [-1, 1]) {
      const ft = pt(sp * 1.24, sq * 0.9, 0.22); foot(g, sp * 1.24, sq * 0.9, 0.18, 0.14, '#8a7a9c');
      beam(g, ft, top, sq < 0 ? (sp < 0 ? '#7f46c8' : '#7038b8') : (sp < 0 ? '#a56df0' : '#9354de'), 6.4);
      for (const f of [0.16, 0.5, 0.84]) { const m = [ft[0] + (top[0] - ft[0]) * f, ft[1] + (top[1] - ft[1]) * f]; line(g, [m[0] - 3, m[1] - sp * 0.8], [m[0] + 3, m[1] + sp * 0.8], INK2, 4.6); line(g, [m[0] - 3, m[1] - sp * 0.8], [m[0] + 3, m[1] + sp * 0.8], '#ffb52e', 3.2); }
    }
    lattice(g, pt(-0.42, sq * 0.475, 4.05), pt(0.42, sq * 0.475, 4.05), 6, sq < 0 ? '#8a50d0' : '#b98af5', 8);
  };
  layer(ctx, o, 'back', 8, (g) => {
    legs(g, -1);
    footing(g, 0, 0, 0.18, 0.78);
    tower(g, 0, 0, 0.18, 1.1, 0.74, 0.7, ['#5d6b85'], '#a3b0c4', 4, null, INK2); tower(g, 0, 0, 0.9, 1.1, 0.712, 0.7, ['#ffd23f', '#2b2d42'], null, 26, 0, INK);
    onFlat(g, 1.1, () => { rounds(g, [[0.5, 0.68, 20, ['#a3b0c4', '#97a5bb']], [0.2, 0.48, 14, ['#b9c4d5', '#adb9cc']]], 'rgba(40,40,80,0.35)'); g.fillStyle = '#ff8a2e'; g.beginPath(); g.arc(0, 0, 0.18, 0, TAU); g.fill(); g.strokeStyle = 'rgba(40,24,60,0.6)'; g.lineWidth = 0.02; g.stroke(); });
    for (const [v0, v1, z] of [[0.66, 0.84, 0.86], [0.84, 0.99, 0.63], [0.99, 1.14, 0.4]]) box(g, -0.2, v0, 0.2, v1, 0.18, z, '#c3cedd', '#7f8da6', '#65728a', INK2);
    for (const u of [-0.2, 0.2]) { line(g, pt(u, 0.7, 1.5), pt(u, 1.12, 0.94), INK2, 2.4); line(g, pt(u, 0.7, 1.5), pt(u, 1.12, 0.94), '#ffd23f', 1.4); line(g, pt(u, 1.12, 0.4), pt(u, 1.12, 0.94), INK2, 2); }
  });
  const seats = (near) => {
    for (let k = 0; k < n; k++) {
      const ph = turn + (k * TAU) / n, cp = Math.cos(ph), sp = Math.sin(ph);
      if ((cp * c + sp > 0) !== near) continue;
      const pr = Rt * cp, qr = Rt * sp, po = pr * 1.19, qo = qr * 1.19, has = k < shown;
      const chair = (col) => { const p0 = SP(pr, L + 0.12, qr), p1 = SP(pr, L - 0.66, qr); line(ctx, p0, p1, INK2, 7.6); line(ctx, p0, p1, col, 6.2); };
      if (near) chair('#d63a5f');
      if (has) { const b0 = SP(po, L + 0.02, qo), b1 = SP(po, L - 0.42, qo), f = SP(po * 1.1, L + 0.4, qo * 1.1); line(ctx, b0, f, '#3f4a6b', 3); dot(ctx, f, 1.35, '#ffffff'); line(ctx, b0, b1, INK2, 6); line(ctx, b0, b1, TOY[(k * 5 + 2) % 6], 5); head(ctx, SP(po, L - 0.72, qo), k * 3 + 2, 2.8); if (near) line(ctx, SP(po * 1.05, L - 0.5, qo * 1.05), SP(po * 1.05, L - 0.08, qo * 1.05), '#ffd23f', 1.5); }
      if (!near) chair('#a02c49');
    }
  };
  const disc = (under) => {
    ctx.beginPath(); for (let k = 0; k < 20; k++) { const ph = (k * TAU) / 20, g = SP(Rt * 1.06 * Math.cos(ph), L + 0.16, Rt * 1.06 * Math.sin(ph)); if (k) ctx.lineTo(g[0], g[1]); else ctx.moveTo(g[0], g[1]); } ctx.closePath();
    ctx.fillStyle = under ? '#2f3f5e' : '#4a608a'; ctx.fill(); const m = SP(0, L + 0.16); sheen(ctx, m[0], 24); ctx.strokeStyle = INK2; ctx.lineWidth = 4.8; ctx.stroke(); ctx.strokeStyle = '#ff8a2e'; ctx.lineWidth = 3.2; ctx.stroke();
    for (let k = 0; k < n; k++) { const ph = turn + ((k + 0.5) * TAU) / n; bulb(ctx, SP(Rt * 1.06 * Math.cos(ph), L + 0.16, Rt * 1.06 * Math.sin(ph)), k); } lamps(ctx);
  };
  const arm = () => { const p = SP(0, 0), q = SP(0, L - 0.2); beam(ctx, p, q, '#f4f6fa', 6); ctx.setLineDash([5, 5]); line(ctx, SP(0, 0.7), SP(0, L - 0.7), '#ff8a2e', 2); ctx.setLineDash([]); };
  const comet = (g) => { if (on) glow(ctx, g, 14, '#ff9d2e', 0.28); ball(ctx, g, 8.4, '#ff8a2e', INK2); dot(ctx, [g[0] + 3, g[1] + 1.6], 1.8, 'rgba(180,70,10,0.6)'); dot(ctx, [g[0] - 0.8, g[1] + 4], 1.3, 'rgba(180,70,10,0.6)'); dot(ctx, [g[0] - 4.4, g[1] + 1.2], 1.1, 'rgba(180,70,10,0.5)'); };
  if (K * sn - 2 * c > 0) {
    // swung so far that you see it from underneath
    arm(); seats(false); seats(true); disc(true); const g = SP(0, L + 0.16); ball(ctx, g, 5.6, '#ff8a2e', INK2); star(ctx, g, 3.4, '#ffd23f');
  } else { disc(false); seats(false); arm(); comet(SP(0, L - 0.3)); seats(true); }
  layer(ctx, o, 'front', 8, (g) => legs(g, 1));
  for (let j = 0; j < 5; j++) { const f = (j + 0.8) / 6; bulb(ctx, pt(-1.24 * (1 - f), 0.9 - 0.64 * f, 0.18 + (piv - 0.18) * f), j); bulb(ctx, pt(1.24 * (1 - f), 0.9 - 0.64 * f, 0.18 + (piv - 0.18) * f), j + 2); } lamps(ctx);
  line(ctx, pt(0, -0.26, piv), pt(0, 0.26, piv), INK2, 7.4); line(ctx, pt(0, -0.26, piv), pt(0, 0.26, piv), '#d9a900', 6);
  const hb = pt(0, 0.26, piv); ball(ctx, hb, 6.6, '#ffd23f', INK2); star(ctx, hb, 4.2, '#ef476f');
  const bk = pt(0, 0, piv + 0.66); line(ctx, pt(0, 0, piv + 0.2), bk, '#6b6f80', 1.6); if (on) glow(ctx, bk, 9, '#ff6b6b', 0.25 + 0.15 * Math.sin(T * 4)); ball(ctx, bk, 3.2, on ? '#ffb0a0' : '#ff8a2e');
}

// ---------- Star Voyage ----------
// A dark ride: little rocket cars come out of one door, run round the front of the plot and go in at the other.
const DR_WAY = (() => {
  // the cars' way in front of the building, from one door to the other: [p, q] points and the distance to each
  const pts = [[-0.8, 0.05]];
  const arc = (cp, cq, a0, a1) => { for (let k = 1; k <= 5; k++) { const a = a0 + ((a1 - a0) * k) / 5; pts.push([cp + Math.cos(a) * 0.22, cq + Math.sin(a) * 0.22]); } };
  pts.push([-0.8, 0.42]); arc(-0.58, 0.42, PI, PI / 2); pts.push([0.58, 0.64]); arc(0.58, 0.42, PI / 2, 0); pts.push([0.8, 0.05]);
  const d = [0];
  for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, d, L: d[d.length - 1] };
})();
function darkride(ctx, o) {
  const nr = count(o), on = night > 0.3, A = along(ctx, o), { ax, ay, P, bx, front, end } = A, W = DR_WAY;
  plot(ctx, o, 'darkride', (g, w, h) => {
    // moon ground with craters, and the track
    g.fillStyle = '#6f6a94'; g.fillRect(-w, -h, 2 * w, 2 * h); const R = seeded(6);
    for (let k = 0; k < 30; k++) { g.fillStyle = k % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(20,16,60,0.08)'; g.beginPath(); g.arc((R() - 0.5) * 2 * w, (R() - 0.5) * 2 * h, 0.1 + R() * 0.25, 0, TAU); g.fill(); }
    for (let k = 0; k < 26; k++) { const x = (R() - 0.5) * 2 * w, y = (R() - 0.5) * 2 * h, r = 0.025 + R() * 0.07; g.fillStyle = 'rgba(30,24,70,0.4)'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.strokeStyle = 'rgba(220,215,255,0.45)'; g.lineWidth = 0.014; g.beginPath(); g.arc(x, y, r, 0.2, 2.6); g.stroke(); }
    specks(g, -w, -h, w, h, 40, ['#ffffff', '#ffe9a0'], 0.008);
    const way = () => { g.beginPath(); W.pts.forEach(([p, q], i) => { const x = ax * p + ay * q, y = ay * p + ax * q; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); }; g.lineJoin = 'round';
    for (const [c, lw] of [['rgba(20,14,50,0.5)', 0.24], ['#3a3560', 0.2]]) { way(); g.strokeStyle = c; g.lineWidth = lw; g.stroke(); } way(); g.setLineDash([0.03, 0.06]); g.strokeStyle = '#6c668f'; g.lineWidth = 0.13; g.stroke(); g.setLineDash([]); way(); g.strokeStyle = '#d6deec'; g.lineWidth = 0.085; g.stroke(); way(); g.strokeStyle = '#4d476f'; g.lineWidth = 0.05; g.stroke();
  }, null, 4, '#8f89b5');
  const zW = 2.02, H = (zW - 0.18) / K;
  layer(ctx, o, 'hall', 5.4, (g) => {
    footingBox(g, ...(ax ? [-1.34, -0.88, 1.34, 0.06] : [-0.88, -1.34, 0.06, 1.34]), 0.18, 0.5, 0.18);
    bx(g, -1.34, -0.88, 1.34, 0.06, 0.18, zW, '#4b3f82', '#3e336d', '#2d2652', INK2);
    const sky = (x0, x1, dk, sd) => () => {
      // night sky painted on the wall, with a nebula and stars
      g.fillStyle = lin(g, 0, 0, 0, H, shade('#2a2160', dk), shade('#4a3a94', dk), shade('#7d4bb0', dk)); g.fillRect(x0, 0, x1 - x0, H); const R = seeded(sd);
      within(g, x0, 0, x1, H, () => { for (let k = 0; k < 9; k++) { const x = x0 + R() * (x1 - x0), y = R() * H, r = 0.14 + R() * 0.24; g.fillStyle = rad(g, x, y, r, ['rgba(255,120,200,0.32)', 'rgba(90,200,255,0.26)', 'rgba(190,120,255,0.32)'][k % 3], 'rgba(120,90,220,0)'); g.fillRect(x - r, y - r, 2 * r, 2 * r); } for (let k = 0; k < (x1 - x0) * 30; k++) { g.fillStyle = k % 5 ? 'rgba(255,255,255,0.85)' : '#ffe48a'; g.beginPath(); g.arc(x0 + R() * (x1 - x0), R() * H, 0.006 + R() * 0.011, 0, TAU); g.fill(); } g.fillStyle = lin(g, 0, H * 0.6, 0, H, 'rgba(16,10,40,0)', 'rgba(16,10,40,0.5)'); g.fillRect(x0, H * 0.6, x1 - x0, H * 0.4); });
    };
    front(g, 0.06, zW, sky(-1.34, 1.34, 0.04, 3)); end(g, 1.34, zW, ax ? sky(-0.06, 0.88, -0.14, 9) : sky(-0.88, 0.06, -0.14, 9));
    // planets on the wall
    front(g, 0.06, zW, () => { const pl = (x, y, r, c, ring2) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = c; g.fill(); bulge(g, x, y, r, r, 1); g.strokeStyle = 'rgba(20,10,40,0.6)'; g.lineWidth = 0.014; g.stroke(); if (ring2) { g.beginPath(); g.ellipse(x, y, r * 1.7, r * 0.42, -0.3, 0.25, PI - 0.25); g.strokeStyle = '#ffe08a'; g.lineWidth = 0.036; g.stroke(); } }; pl(-1.2, 0.2, 0.07, '#ff8a5a'); pl(1.2, 0.17, 0.09, '#5fd0c4'); pl(0, 0.36, 0.2, '#b07aff', true); });
    bx(g, -1.4, -0.94, 1.4, 0.12, zW - 0.12, zW + 0.12, '#3a2f66', '#ffcf4a', '#d9a326', INK2);
    onFlat(g, zW + 0.12, () => { const [x0, y0, x1, y1] = ax ? [-1.3, -0.84, 1.3, 0.02] : [-0.84, -1.3, 0.02, 1.3]; g.fillStyle = '#4a3f7c'; g.fillRect(x0, y0, x1 - x0, y1 - y0); g.fillStyle = 'rgba(20,12,50,0.35)'; g.fillRect(x0, y0, x1 - x0, 0.05); });
    // the two doors: rings of light round a dark tunnel
    front(g, 0.06, zW, () => { for (const x of [-0.8, 0.8]) for (const [e, c] of [[0.1, 'rgba(20,10,40,0.6)'], [0.08, '#8a93b8'], [0.045, on ? '#7ef0ff' : '#58d3ee'], [0.02, '#d6fbff'], [0, '#0d0820']]) { g.beginPath(); g.moveTo(x - 0.19 - e, H); g.lineTo(x - 0.19 - e, H - 0.2); g.arc(x, H - 0.2, 0.19 + e, PI, 0); g.lineTo(x + 0.19 + e, H); g.closePath(); g.fillStyle = c; g.fill(); } });
    // the dome: an observatory with panels and a slit
    const dc = P(-0.35, -0.42, zW + 0.12), rx = 0.44 * RX, ry = 0.44 * RY, hz = rx * 0.86;
    cyl(g, ax * -0.35 + ay * -0.42, ay * -0.35 + ax * -0.42, zW + 0.12, zW + 0.3, 0.47, '#8a93b8', '#c3cbe2', INK2); dc[1] -= 2.9;
    g.beginPath(); g.ellipse(dc[0], dc[1], rx, ry, 0, 0, PI); g.ellipse(dc[0], dc[1], rx, hz, 0, PI, TAU); g.closePath(); g.fillStyle = '#6a58cf'; g.fill(); bulge(g, dc[0], dc[1] - 3, rx, hz, 1); g.strokeStyle = INK2; g.lineWidth = 1; g.stroke();
    g.save(); g.beginPath(); g.ellipse(dc[0], dc[1], rx, ry, 0, 0, PI); g.ellipse(dc[0], dc[1], rx, hz, 0, PI, TAU); g.clip(); g.strokeStyle = 'rgba(30,20,90,0.35)'; g.lineWidth = 0.8; for (const q of [-0.8, -0.4, 0.4, 0.8]) { g.beginPath(); g.moveTo(dc[0], dc[1] - hz); g.quadraticCurveTo(dc[0] + q * rx * 1.15, dc[1] - hz * 0.7, dc[0] + q * rx * 1.02, dc[1] + ry); g.stroke(); } g.beginPath(); g.ellipse(dc[0], dc[1] - hz * 0.3, rx * 0.95, ry * 0.95, 0, 0, PI); g.stroke();
    g.beginPath(); g.moveTo(dc[0] - 2.6, dc[1] - hz); g.quadraticCurveTo(dc[0] + 5, dc[1] - hz * 0.8, dc[0] + 4, dc[1] - 1); g.lineTo(dc[0] + 9.4, dc[1] - 3); g.quadraticCurveTo(dc[0] + 9, dc[1] - hz * 0.9, dc[0] + 2.6, dc[1] - hz); g.closePath(); g.fillStyle = on ? '#ffe9a0' : '#17103a'; g.fill(); g.strokeStyle = INK2; g.stroke(); g.restore();
    line(g, [dc[0] + 5.4, dc[1] - 9], [dc[0] + 15, dc[1] - 16], INK2, 5.6); line(g, [dc[0] + 5.4, dc[1] - 9], [dc[0] + 15, dc[1] - 16], '#e9ecf5', 4.2); line(g, [dc[0] + 13, dc[1] - 14.6], [dc[0] + 15.4, dc[1] - 16.4], '#ef476f', 5.4);
  });
  // the rocket on its stand: it trembles and smokes a little while the ride runs
  const run = o.st === 'run', rb = P(0.72, -0.42, zW + 0.12), jit = run ? Math.sin(T * 40) * 0.25 : 0;
  if (run) for (let k = 0; k < 4; k++) { const f = (T * 0.7 + k / 4) % 1; ctx.globalAlpha *= 0.55 * (1 - f); dot(ctx, [rb[0] + Math.sin(k * 2.3) * (3 + f * 8), rb[1] - 1 - f * 3], 2 + f * 4, '#ffffff'); ctx.globalAlpha /= 0.55 * (1 - f); }
  stillAt(ctx, 'rocket', [rb[0] + jit, rb[1]], 13, 46, 13, 6, (g) => {
    g.beginPath(); g.ellipse(0, 0, 9, 4.5, 0, 0, TAU); g.fillStyle = '#2d2652'; g.fill();
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 4.4, -17); g.quadraticCurveTo(s * 11, -12, s * 10.4, 0.6); g.quadraticCurveTo(s * 7.6, -4.6, s * 3.6, -5); g.closePath(); g.fillStyle = s < 0 ? '#ff6b88' : '#c9365a'; g.fill(); g.strokeStyle = INK2; g.lineWidth = 0.9; g.stroke(); }
    g.beginPath(); g.moveTo(-3.4, -4); g.lineTo(3.4, -4); g.lineTo(2.6, -0.6); g.lineTo(-2.6, -0.6); g.closePath(); g.fillStyle = '#5d6b85'; g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-4.4, -4); g.bezierCurveTo(-8.4, -16, -6.4, -30, 0, -41); g.bezierCurveTo(6.4, -30, 8.4, -16, 4.4, -4); g.closePath(); g.fillStyle = '#f7f9fd'; g.fill(); gloss(g, 0, 7.2); g.strokeStyle = INK2; g.lineWidth = 1; g.stroke();
    g.save(); g.clip(); g.fillStyle = '#ef476f'; g.fillRect(-9, -42, 18, 11.4); gloss(g, 0, 6.4, 0.6); g.fillStyle = '#ffd23f'; g.fillRect(-9, -11, 18, 2.6); g.restore();
    g.beginPath(); g.ellipse(0, -21.4, 3.3, 3.6, 0, 0, TAU); g.fillStyle = '#ffcf4a'; g.fill(); g.stroke(); g.beginPath(); g.ellipse(0, -21.4, 2.1, 2.4, 0, 0, TAU); g.fillStyle = on ? '#ffe9a0' : '#5aa7e6'; g.fill(); dot(g, [-0.7, -22.2], 0.7, '#ffffff');
    g.beginPath(); g.moveTo(-1.2, -14); g.lineTo(1.2, -14); g.lineTo(1, 0.8); g.lineTo(-1, 0.8); g.closePath(); g.fillStyle = '#ff6b88'; g.fill(); g.strokeStyle = INK2; g.lineWidth = 0.7; g.stroke();
  });
  for (let k = 0; k < 8; k++) bulb(ctx, P(-1.26 + k * 0.36, 0.13, zW), k); lamps(ctx);
  if (on) { glow(ctx, P(0, 0.06, 1.2), 20, '#9b5de5', 0.24); for (const x of [-0.8, 0.8]) glow(ctx, P(x, 0.1, 0.7), 14, '#58d3ee', 0.2); }
  // the cars on their way while the ride runs
  if (o.st === 'run' || o.st === 'load') {
    const go = o.st === 'run' ? (o.runT || 0) * 0.42 : 0;
    for (let k = 0; k < 3; k++) {
      const sd = ((go + k * 0.55) % (W.L + 1.1)) - 0.3;
      if (sd < 0.02 || sd > W.L - 0.02) continue;
      let i = 1; while (i < W.d.length - 1 && W.d[i] < sd) i++;
      const f = (sd - W.d[i - 1]) / (W.d[i] - W.d[i - 1] || 1), p0 = W.pts[i - 1], p1 = W.pts[i], c = P(p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f, 0.3), q0 = P(p0[0], p0[1], 0), q1 = P(p1[0], p1[1], 0), m = nr > k * 4 ? 1 : 0, dir = q1[0] - q0[0] < 0 ? -1 : 1;
      if (on) glow(ctx, [c[0], c[1] - 2], 11, '#9be7ff', 0.25);
      stillAt(ctx, 'starcar' + k + m + dir, c, 17, 21, 17, 10, (g) => {
        const col = TOY[(k * 2 + 1) % 6]; g.fillStyle = 'rgba(16,10,40,0.35)'; g.beginPath(); g.ellipse(0, 2.6, 10, 3.4, 0, 0, TAU); g.fill();
        g.beginPath(); g.roundRect(-8.4, -9.6, 16.8, 7, 3); g.fillStyle = '#2b2d42'; g.fill();
        if (m) { head(g, [-3, -8.6], k * 2, 2.8); head(g, [3.2, -8.6], k * 2 + 1, 2.8); }
        g.save(); g.scale(dir, 1); g.beginPath(); g.moveTo(-9, -6); g.lineTo(5, -6); g.quadraticCurveTo(12, -4.6, 12, -1); g.quadraticCurveTo(11, 2.6, 6, 2.6); g.lineTo(-7, 2.6); g.quadraticCurveTo(-10.6, 1, -9, -6); g.closePath(); g.fillStyle = col; g.fill(); clothShade(g, 0, -7, 10); g.strokeStyle = INK2; g.lineWidth = 0.9; g.stroke(); g.beginPath(); g.moveTo(-9, -5.4); g.lineTo(-13, -9); g.lineTo(-10, 0.4); g.closePath(); g.fillStyle = '#ef476f'; g.fill(); g.stroke(); g.fillStyle = '#ffffff'; g.fillRect(-7.6, -3.6, 15.6, 1.4); ball(g, [10.4, -1.2], 1.4, on ? '#fff6c8' : '#ffe08a'); g.restore();
      });
    }
  }
}

// ---------- star wheel ----------
function starwheel(ctx, o) {
  const a = o.anim || 0, nr = count(o), on = night > 0.3;
  plot(ctx, o, 'starwheel', (g, w, h) => {
    g.fillStyle = '#2f3f78'; g.fillRect(-w, -h, 2 * w, 2 * h); blocks(g, -w, -h, w, h, 0.24, 0.24, ['#34457f', '#2f3f78', '#3b4d8c'], '#1f2b57', 8, 0.012, 0);
    // a compass of stars laid into the floor
    for (const [r, c, n, i] of [[1.3, '#ffd23f', 8, 0.55], [1.02, '#fff4dc', 8, 0.5]]) { g.beginPath(); for (let k = 0; k < n * 2; k++) { const an = (k * PI) / n + (n === 8 && r < 1.2 ? PI / 8 : 0), q = k % 2 ? r * i : r; g.lineTo(Math.cos(an) * q, Math.sin(an) * q); } g.closePath(); g.fillStyle = c; g.fill(); g.strokeStyle = 'rgba(20,20,60,0.5)'; g.lineWidth = 0.018; g.stroke(); }
    g.beginPath(); g.arc(0, 0, 0.46, 0, TAU); g.fillStyle = '#ef476f'; g.fill(); g.stroke(); specks(g, -w, -h, w, h, 40, ['#ffffff', '#ffe9a0'], 0.01);
  }, null, 4, '#aab3d6');
  let up = 0;
  if (o.st === 'run') { const x = Math.min(1, (o.runT || 0) / RIDES.starwheel.dur); up = smooth((x - 0.14) / 0.24) * (1 - smooth((x - 0.72) / 0.2)); }
  const tilt = 1.22 * up, R = 1.12, zc = 1.3 + up * 1.15, rot = a * 1.7, cs = Math.cos(tilt), sn = Math.sin(tilt);
  const W = (ang, r = R) => { const v = Math.sin(ang) * r; return pt(Math.cos(ang) * r, v * cs - 0.06 * up, zc - v * sn * K); };
  const depth = (ang) => Math.cos(ang) + Math.sin(ang) * cs; // towards the viewer (u + v)
  ell(ctx, 0.08, -0.08, 0.19, R * (0.94 - 0.3 * up), 'rgba(14,14,50,0.22)');
  // the base and the arm that lifts the wheel
  layer(ctx, o, 'base', 2, (g) => { motor(g, -0.5, -1.32, 0.5, -0.72, 0.18, 0.62, '#6c7a92'); box(g, -0.24, -1.16, 0.24, -0.84, 0.8, 1.02, '#ffe08a', '#ffcf4a', '#d9a326', INK2); });
  const hub = pt(0, -0.06 * up, zc), ft = pt(0, -1.0, 0.92);
  beam(ctx, ft, [hub[0], hub[1] + 4], '#ef476f', 8); const p0 = pt(-0.3, -1.0, 0.8), p1 = pt(-0.1, -0.5, zc * 0.62), pm = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
  beam(ctx, p0, pm, '#5d6b85', 4.4); beam(ctx, pm, p1, '#e9ecf5', 2.8); ball(ctx, ft, 4, '#ffcf4a', INK2);
  const N10 = 10, gond = [];
  for (let k = 0; k < N10; k++) { const ang = rot + (k * TAU) / N10; gond.push({ ang, d: depth(ang), k }); }
  gond.sort((p, q) => p.d - q.d);
  const drawG = (g0) => {
    const c = W(g0.ang, R * 1.02), m = nr > g0.k ? 1 : 0;
    stillAt(ctx, 'stargon' + g0.k + m, c, 9, 19, 9, 7, (g) => {
      const col = TOY[g0.k % 6]; g.beginPath(); g.roundRect(-6.6, -12, 13.2, 9, 3); g.fillStyle = '#2b2d42'; g.fill(); g.strokeStyle = INK2; g.lineWidth = 0.9; g.stroke();
      if (m) head(g, [0.2, -9.6], g0.k * 2, 3.1);
      g.beginPath(); g.moveTo(-7.2, -7); g.lineTo(7.2, -7); g.quadraticCurveTo(7.6, 3.4, 0, 3.8); g.quadraticCurveTo(-7.6, 3.4, -7.2, -7); g.closePath(); g.fillStyle = col; g.fill(); bulge(g, 0, -2, 8, 7, 0.85); g.stroke(); g.fillStyle = '#ffffff'; g.fillRect(-7.2, -7.4, 14.4, 1.5); star(g, [0, -1.6], 2.7, '#fff4c2');
    });
  };
  for (const g of gond) if (g.d < 0) drawG(g);
  // spokes in pairs, the star of panels between them, and the rim
  const rad2 = (k, r) => W(rot + (k * TAU) / N10, r);
  ctx.beginPath(); for (let k = 0; k <= N10 * 2; k++) { const c = W(rot + (k * PI) / N10, k % 2 ? R * 0.42 : R * 0.86); if (k) ctx.lineTo(c[0], c[1]); else ctx.moveTo(c[0], c[1]); } ctx.closePath(); ctx.fillStyle = on ? '#7a5cff' : '#5a78e6'; ctx.globalAlpha *= 0.86; ctx.fill(); sheen(ctx, hub[0], 40, 1); ctx.globalAlpha /= 0.86; ctx.strokeStyle = INK2; ctx.lineWidth = 2.6; ctx.stroke(); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.beginPath(); for (let k = 0; k < N10; k++) { const c = rad2(k, R); ctx.moveTo(hub[0], hub[1]); ctx.lineTo(c[0], c[1]); } ctx.strokeStyle = INK2; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = '#f4f6fa'; ctx.lineWidth = 1.9; ctx.stroke();
  ctx.beginPath(); for (let k = 0; k <= 40; k++) { const c = W((k * TAU) / 40); if (k) ctx.lineTo(c[0], c[1]); else ctx.moveTo(c[0], c[1]); }
  ctx.lineJoin = 'round'; ctx.strokeStyle = INK2; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = '#ffcf4a'; ctx.lineWidth = 4.2; ctx.stroke(); ctx.save(); ctx.translate(-0.4, -1); ctx.strokeStyle = 'rgba(255,255,235,0.65)'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore(); ctx.lineJoin = 'miter';
  for (let k = 0; k < 20; k++) bulb(ctx, W(rot * 0.5 + (k * TAU) / 20), k); for (let k = 0; k < N10; k++) bulb(ctx, rad2(k, R * 0.64), k + 1); lamps(ctx);
  if (on) glow(ctx, hub, 16, '#ffd23f', 0.3);
  ball(ctx, hub, 8.4, '#ef476f', INK2); star(ctx, hub, 7, '#ffd23f');
  for (const g of gond) if (g.d >= 0) drawG(g);
}

// ---------- loop ----------
function loopring(ctx, o) {
  const nr = count(o), on = night > 0.3, A = along(ctx, o), { ax, ay, P, bx, front } = A, R = 1.22, zc = 0.5 + R * K;
  plot(ctx, o, 'loopring', (g, w, h) => {
    g.fillStyle = '#51586e'; g.fillRect(-w, -h, 2 * w, 2 * h); specks(g, -w, -h, w, h, 240, ['rgba(255,255,255,0.13)', 'rgba(10,10,30,0.3)'], 0.011);
    // black and white checks along the front, like a finishing line
    g.save(); if (!ax) { g.transform(0, 1, 1, 0, 0, 0); } const W = ax ? w : h, H = ax ? h : w; for (let j = 0; j < 2; j++) for (let i = 0; i < 28; i++) { g.fillStyle = (i + j) % 2 ? '#ffffff' : '#23253a'; g.fillRect(-W + i * 0.105, H - 0.21 + j * 0.105, 0.105, 0.105); } g.strokeStyle = '#ffd23f'; g.lineWidth = 0.03; g.beginPath(); g.moveTo(-W, -H + 0.09); g.lineTo(W, -H + 0.09); g.stroke(); g.restore();
  }, null, 4, '#d3cddd');
  let th = -PI / 2;
  if (o.st === 'run') {
    const tau = o.runT || 0, x = Math.min(1, tau / RIDES.loopring.dur);
    const rock = Math.sin(tau * 2.4) * (1.25 * smooth(x / 0.22) * (1 - smooth((x - 0.24) / 0.08)) + 0.9 * smooth((x - 0.82) / 0.06) * (1 - smooth((x - 0.92) / 0.08)));
    th = -PI / 2 + rock + TAU * 3 * smooth((x - 0.26) / 0.54);
  }
  const at = (t, r = R, q = 0) => P(r * Math.cos(t), q, zc + r * K * Math.sin(t)), c = P(0, 0, zc);
  layer(ctx, o, 'back', 7.4, (g) => {
    A.foot(g, -0.5, -0.4); A.foot(g, 0.5, -0.4); beam(g, P(-0.5, -0.4, 0.22), P(0, -0.04, zc), '#2f73ab', 5); beam(g, P(0.5, -0.4, 0.22), P(0, -0.04, zc), '#2a6ea8', 5);
    lattice(g, P(-0.33, -0.28, 1.2), P(0.33, -0.28, 1.2), 5, '#4aa3e6', 8);
    bx(g, -0.6, -0.3, 0.6, 0.3, 0.18, 0.4, '#c3cedd', '#7f8da6', '#65728a', INK2); front(g, 0.3, 0.4, () => { g.fillStyle = '#ffd23f'; for (let k = 0; k < 8; k++) { g.beginPath(); g.moveTo(-0.58 + k * 0.15, 0.1); g.lineTo(-0.52 + k * 0.15, 0); g.lineTo(-0.46 + k * 0.15, 0); g.lineTo(-0.52 + k * 0.15, 0.1); g.fill(); } });
    // the ring: two rails with ties between them, held in red and white
    const cr = (r, q) => { hoop(g, P(0, q, zc), r, ay); };
    cr(R + 0.075, 0); g.strokeStyle = INK2; g.lineWidth = 7; g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.stroke(); g.lineCap = 'butt'; g.setLineDash([9, 9]); g.strokeStyle = '#ef476f'; g.stroke(); g.setLineDash([]);
    g.save(); g.translate(-0.8, -1.2); g.strokeStyle = 'rgba(255,255,250,0.55)'; g.lineWidth = 1.2; g.stroke(); g.restore();
    g.beginPath(); for (let k = 0; k < 40; k++) { const t = (k * TAU) / 40, p = at(t, R + 0.05), q = at(t, R - 0.07); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); } g.strokeStyle = INK2; g.lineWidth = 1.8; g.stroke();
    cr(R - 0.07, 0); g.strokeStyle = INK2; g.lineWidth = 3.8; g.stroke(); g.strokeStyle = '#ffcf4a'; g.lineWidth = 2.4; g.stroke();
    // spokes to the hub
    for (let k = 0; k < 6; k++) { const t = (k * TAU) / 6 + PI / 6, p = at(t, R - 0.09); line(g, c0(P, zc), p, 'rgba(40,24,60,0.55)', 1.6); line(g, c0(P, zc), p, '#e9ecf5', 0.9); }
  });
  for (let k = 0; k < 20; k++) bulb(ctx, at((k * TAU) / 20 + 0.1, R + 0.08), k); lamps(ctx);
  if (on) glow(ctx, c, 16, '#ffd23f', 0.25);
  // the train: five cars inside the ring, riders' heads towards the middle
  for (let k = 0; k < 5; k++) {
    const t = th + (k - 2) * 0.2, p = at(t, R - 0.16), cx = c[0] - p[0], cy = c[1] - p[1], l = Math.hypot(cx, cy) || 1, nx = cx / l, ny = cy / l, t0 = at(t - 0.095, R - 0.16), t1 = at(t + 0.095, R - 0.16), col = k % 2 ? '#ffd23f' : '#ef476f';
    if (nr > k * 2 && k < 5) { const b = [p[0] + nx * 3, p[1] + ny * 3]; line(ctx, p, b, TOY[(k * 3 + 2) % 6], 6); head(ctx, [p[0] + nx * 8, p[1] + ny * 8], k * 3, 3); }
    line(ctx, t0, t1, INK2, 9.6); line(ctx, t0, t1, col, 8); line(ctx, [t0[0] - 0.8, t0[1] - 1.8], [t1[0] - 0.8, t1[1] - 1.8], 'rgba(255,255,240,0.55)', 1.5);
    line(ctx, [t0[0] + nx * 4.6, t0[1] + ny * 4.6], [t1[0] + nx * 4.6, t1[1] + ny * 4.6], '#2b2d42', 1.5);
  }
  layer(ctx, o, 'front', 7.4, (g) => {
    beam(g, P(-0.5, 0.4, 0.22), P(0, 0.04, zc), '#3b8ed0', 5); beam(g, P(0.5, 0.4, 0.22), P(0, 0.04, zc), '#5aa7e6', 5); A.foot(g, -0.5, 0.4); A.foot(g, 0.5, 0.4); lattice(g, P(-0.33, 0.28, 1.2), P(0.33, 0.28, 1.2), 5, '#8fc4f0', 8);
    ball(g, P(0, 0.05, zc), 9, '#2b2d42', INK2); ball(g, P(0, 0.05, zc), 7.4, '#ffd23f', INK); star(g, P(0, 0.05, zc), 5.6, '#ef476f');
  });
}
const c0 = (P, zc) => P(0, 0, zc);
const RIDE_DRAW = { carousel, teacups, castle, ferris, swing, pirate, bumper, haunted, drop, slide, maze, tower: lookout, octopus, tumbler, slingshot, planes, minigolf, funhouse, cinema, pendulum, darkride, starwheel, loopring };
export function drawRide(ctx, o, t) { setTime(t); const f = RIDE_DRAW[o.type]; if (f) f(ctx, o, T); lamps(ctx); }
