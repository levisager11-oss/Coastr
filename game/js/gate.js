// The way into the park and the bridges over its water: both kept as pictures (still in draw.js), with only flags, bulbs
// and the little train over the gate drawn every frame.
import { shade } from './iso.js';
import { INK2, PI, K, night, pt, setOrigin, still, box, cyl, cone, tower, line, ball, dot, bulb, lamps, glow, pennant, onFlat, onL } from './draw.js';
import { halo, WARM } from './light.js';
import { lin, boards, footing, edges, footingBox } from './kit.js';

const TU = 0.68, V = 0.5, ZT = 3.35, RED = '#ef476f', CREAM = '#fff4e0', BLUE = '#2f6fc4', GOLD = '#ffcf4a';
// the track over the gate, from one tower to the other: t = 0..1
const over = (t) => pt(-TU + 0.16 + t * (2 * TU - 0.32), V, 4.02 + Math.sin(t * PI) * 0.78);

function paintGate(g, font) {
  for (const u of [-TU, TU]) footingBox(g, u - 0.2, V - 0.2, u + 0.2, V + 0.2, 0, 0.36, 0.12);
  for (const u of [-TU, TU]) {
    // a tower in candy stripes on a stone foot, with a little pointed roof
    footing(g, u, V, 0, 0.2, 0.4);
    cyl(g, u, V, 0, 0.42, 0.205, '#b8adc0', '#e4dcea', INK2);
    const p = pt(u, V, 0.24); g.strokeStyle = 'rgba(40,24,60,0.25)'; g.lineWidth = 0.7; g.beginPath(); for (const [x, a, b] of [[-4.5, -1, 2.6], [0, 1, 5], [4.4, -1, 2.8]]) { g.moveTo(p[0] + x, p[1] + a); g.lineTo(p[0] + x, p[1] + b); } g.stroke();
    tower(g, u, V, 0.42, ZT, 0.155, 0.15, [RED, CREAM, RED, CREAM, RED], null, 5, null, INK2);
    cyl(g, u, V, 1.0, 1.14, 0.165, GOLD, null, null);
    // a window with a round top
    const w = pt(u, V, 2.3), on = night > 0.3; g.beginPath(); g.moveTo(w[0] - 2.3, w[1] + 8); g.lineTo(w[0] - 2.3, w[1] + 2.4); g.arc(w[0], w[1] + 2.4, 2.3, PI, 0); g.lineTo(w[0] + 2.3, w[1] + 8); g.closePath(); g.fillStyle = on ? '#ffe28a' : '#4a5f9c'; g.fill(); g.strokeStyle = '#fffaf0'; g.lineWidth = 1.2; g.stroke();
    cyl(g, u, V, ZT, ZT + 0.2, 0.215, GOLD, shade(GOLD, 0.35), INK2);
    cone(g, u, V, ZT + 0.2, ZT + 1.3, 0.2, BLUE, INK2);
    const c = pt(u, V, ZT + 0.2), t = pt(u, V, ZT + 1.3); g.strokeStyle = 'rgba(255,255,250,0.35)'; g.lineWidth = 0.8; g.beginPath(); for (const x of [-4.6, 0.2, 4.8]) { g.moveTo(t[0], t[1] + 1); g.lineTo(c[0] + x, c[1] + 3.4 - Math.abs(x) * 0.2); } g.stroke();
    ball(g, t, 1.9, GOLD);
  }
  // the little track that runs over the gate
  for (const [col, w, d] of [[INK2, 3.6, 0], ['#f4f6fa', 2.2, 0]]) { g.beginPath(); for (let k = 0; k <= 16; k++) { const p = over(k / 16); if (k) g.lineTo(p[0], p[1] + d); else g.moveTo(p[0], p[1] + d); } g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'butt'; g.stroke(); }
  g.beginPath(); for (let k = 1; k < 16; k++) { const p = over(k / 16); g.moveTo(p[0], p[1] - 1.4); g.lineTo(p[0], p[1] + 1.4); } g.strokeStyle = RED; g.lineWidth = 1; g.stroke();
  for (const t of [0.22, 0.5, 0.78]) { const p = over(t), q = pt(-TU + 0.16 + t * (2 * TU - 0.32), V, 3.6); line(g, p, q, INK2, 2.4); line(g, p, q, '#dfe6f0', 1.3); }
  // the board with the name, hung between the towers: an arch on top, cloth in points below
  onL(g, V + 0.02, 3.82, () => {
    const W = TU - 0.12, h = 0.5, arch = (e) => { g.beginPath(); g.moveTo(-W - e, h + e); g.lineTo(-W - e, 0.14 - e); g.quadraticCurveTo(0, -0.12 - e * 1.4, W + e, 0.14 - e); g.lineTo(W + e, h + e); g.closePath(); };
    for (let k = 0; k < 8; k++) { const a = -W + (k * 2 * W) / 8, b = a + (2 * W) / 8; g.beginPath(); g.moveTo(a, h); g.lineTo(b, h); g.lineTo((a + b) / 2, h + 0.17); g.closePath(); g.fillStyle = [RED, GOLD, '#06b58c', CREAM][k % 4]; g.fill(); g.strokeStyle = 'rgba(40,24,60,0.5)'; g.lineWidth = 0.018; g.stroke(); }
    arch(0.045); g.fillStyle = lin(g, 0, 0, 0, h, '#ffe58a', GOLD, '#d99a1c'); g.fill(); g.strokeStyle = 'rgba(40,24,60,0.65)'; g.lineWidth = 0.028; g.stroke();
    arch(-0.012); g.fillStyle = lin(g, 0, -0.1, 0, h, '#3f86e0', '#2358ad', '#1b4390'); g.fill(); g.strokeStyle = 'rgba(20,20,70,0.5)'; g.lineWidth = 0.02; g.stroke();
    // the name, in pixels, as letters this small do not come out in tiles
    g.save(); g.translate(0, 0.27); g.scale(1 / 32, 1 / 35.8); g.font = `900 10.5px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.strokeStyle = '#14265c'; g.lineWidth = 2.6; g.strokeText('COASTR', 0, 0.9, 33); g.fillStyle = '#ffffff'; g.fillText('COASTR', 0, 0.2, 33); g.restore();
  });
}

/** The gate stands across the front edge of the tile whose middle is at x, y on screen. */
export function drawEntrance(ctx, x, y, time, font, fine) {
  setOrigin(x, y);
  still(ctx, 'gate', 44, 96, 44, 30, (g) => paintGate(g, font));
  if (!fine) return;
  for (const [u, c] of [[-TU, '#06b58c'], [TU, RED]]) { const a = pt(u, V, ZT + 1.38), b = [a[0], a[1] - 12]; line(ctx, a, b, '#6b6f80', 1.3); pennant(ctx, b, 11, c, u * 7); dot(ctx, b, 1.3, GOLD); }
  // two small cars go over the top every few seconds
  const t = ((time * 0.24) % 1) * 1.7 - 0.2;
  for (let k = 1; k >= 0; k--) {
    const q = t - k * 0.13; if (q < 0.02 || q > 0.98) continue;
    const p = over(q), n = over(q + 0.02), a = Math.atan2(n[1] - p[1], n[0] - p[0]);
    ctx.save(); ctx.translate(p[0], p[1] - 2); ctx.rotate(a);
    dot(ctx, [-1.2, -3.6], 1.4, k ? '#f1c27d' : '#ffd9b3'); dot(ctx, [-1.4, -4.3], 1.3, k ? '#3b2a1a' : '#b5451b');
    ctx.beginPath(); ctx.moveTo(-3.4, -2.6); ctx.lineTo(1.6, -2.6); ctx.quadraticCurveTo(3.8, -2.2, 3.8, 0.6); ctx.lineTo(-3.4, 0.6); ctx.closePath(); ctx.fillStyle = k ? '#06b58c' : RED; ctx.fill(); ctx.strokeStyle = INK2; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.restore();
  }
  // bulbs round the board
  for (let k = 0; k < 9; k++) { const u = -TU + 0.13 + (k * (2 * TU - 0.26)) / 8, e = Math.abs(u) / (TU - 0.12); bulb(ctx, pt(u, V + 0.02, 3.82 + (0.02 - 0.14 * e * e + 0.05) * K), k); bulb(ctx, pt(u, V + 0.02, 3.82 - 0.53 * K), k + 1); }
  lamps(ctx);
  if (night > 0.3) glow(ctx, pt(0, V, 3.4), 24, '#ffd76a', 0.14);
}

// ---------- bridges ----------
// nb: where the way goes on (1 = at x - 1, 2 = x + 1, 4 = y - 1, 8 = y + 1). The railing nearest to the viewer is a picture
// of its own, laid over the people on the bridge.
const RAILS = [[4, -0.5, -0.47, 0.5, -0.47], [1, -0.47, -0.5, -0.47, 0.5], [2, 0.47, -0.5, 0.47, 0.5], [8, -0.5, 0.47, 0.5, 0.47]];
function railing(g, [, u0, v0, u1, v1], nb, cloth) {
  const at = (t, z) => pt(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t, z), wood = '#a87443';
  for (const [z, w] of [[0.62, 2.2], [0.32, 1.4]]) { line(g, at(0, z), at(1, z), INK2, w + 1.3); line(g, at(0, z), at(1, z), z > 0.5 ? cloth : shade(wood, 0.2), w); }
  for (const t of [0.02, 0.5, 0.98]) { const a = at(t, -0.1), b = at(t, 0.74); line(g, a, b, INK2, 3.8); line(g, a, b, wood, 2.5); line(g, [a[0] - 0.6, a[1]], [b[0] - 0.6, b[1]], shade(wood, 0.35), 0.7); ball(g, [b[0], b[1] - 0.6], 1.6, t === 0.5 ? (night > 0.3 ? '#fff2b0' : '#ffe9a8') : GOLD); }
}
/** front: only the railing that stands before the people. x, y: the middle of the tile on screen, on the planks. */
export function drawBridge(ctx, x, y, nb, queue, odd, front) {
  setOrigin(x, y);
  // small lamps on the middle posts in the evening
  if (night > 0.3) for (const r of RAILS) if (!(nb & r[0]) && !front === (r[0] === 1 || r[0] === 4)) { const p = pt((r[1] + r[3]) / 2, (r[2] + r[4]) / 2, 0.82); halo(p[0], p[1], 15, WARM, 1.2); }
  const cloth = queue ? queue[2] : '#fbf6ea', key = nb + (queue ? 'q' : odd ? 'o' : '');
  if (front) { if ((nb & 10) !== 10) still(ctx, 'bridgef' + key, 36, 16, 36, 22, (g) => { for (const r of RAILS) if ((r[0] === 2 || r[0] === 8) && !(nb & r[0])) railing(g, r, nb, cloth); }); return; }
  still(ctx, 'bridge' + key, 36, 32, 36, 46, (g) => {
    const wood = '#8a5f38', post = (u, v) => {
      const a = pt(u, v, -1.32), b = pt(u, v, -0.1);
      g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 0.9; g.beginPath(); g.ellipse(a[0], a[1], 5, 2.3, 0, 0, 6.3); g.stroke();
      line(g, a, b, INK2, 5.4); line(g, a, b, wood, 4.1); line(g, [a[0] - 1, a[1]], [b[0] - 1, b[1]], shade(wood, 0.28), 1.1); line(g, [a[0] + 1.3, a[1]], [b[0] + 1.3, b[1]], shade(wood, -0.25), 1);
    };
    // its shade on the water, legs and braces
    g.fillStyle = 'rgba(10,40,90,0.26)'; g.beginPath(); for (const [u, v] of [[-0.42, -0.5], [0.66, -0.5], [0.66, 0.42], [-0.42, 0.42]]) g.lineTo(...pt(u, v, -1.3)); g.fill();
    post(-0.4, 0.42); post(0.42, -0.4); post(0.42, 0.42);
    const brace = (a, b, c, d) => { for (const [p, q] of [[pt(...a, -1.05), pt(...b, -0.25)], [pt(...c, -0.25), pt(...d, -1.05)]]) { line(g, p, q, INK2, 2.6); line(g, p, q, shade(wood, 0.08), 1.5); } };
    if (!(nb & 8)) brace([-0.4, 0.42], [0.42, 0.42], [-0.4, 0.42], [0.42, 0.42]); if (!(nb & 2)) brace([0.42, -0.4], [0.42, 0.42], [0.42, -0.4], [0.42, 0.42]);
    box(g, -0.5, -0.5, 0.5, 0.5, -0.28, 0, wood, shade(wood, -0.06), shade(wood, -0.26), null);
    // planks lie across the way
    const along = (nb & 3) && !(nb & 12), cols = queue ? [queue[0], queue[1], shade(queue[0], 0.12)] : ['#d6ad78', '#caa06a', '#dfba89'];
    onFlat(g, 0, () => { boards(g, -0.5, -0.5, 0.5, 0.5, 0.125, cols, 3 + nb + (odd ? 20 : 0), !!along, 1.4); edges(g, -0.5, -0.5, 0.5, 0.5, 0.1, 0.1); });
    line(g, pt(-0.5, 0.5, -0.14), pt(0.5, 0.5, -0.14), shade(wood, 0.24), 1); line(g, pt(0.5, 0.5, -0.14), pt(0.5, -0.5, -0.14), shade(wood, -0.05), 1);
    for (const r of RAILS) if ((r[0] === 1 || r[0] === 4) && !(nb & r[0])) railing(g, r, nb, cloth);
  });
}
