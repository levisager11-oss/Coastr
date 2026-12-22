// Trees, plants, lamps, benches and everything else that stands on a tile of its own.
// Each kind has a still part, painted richly, because render.js keeps it as a ready-made picture, and some have a
// small part that moves (flags, sails, water, flames) and is drawn live on top.
// All of it is drawn round the middle of its tile, in world units, with the light from the upper left.
import { SCENERY } from './data.js';
import { rng, rgba } from './paint.js';
import { shade, mix } from './iso.js';
import { setOrigin, ox, oy, night, setTime, INK, INK2, PI, TAU, RX, RY, X, Y, pt, poly, box, wallL, wallR, flat, ell, cyl, line, dot, ring, spots, tent, pennant } from './draw.js';

/** The size of a still picture, and where the middle of the tile is in it. */
export const PIC = { w: 88, h: 108, x: 44, y: 88 };

let det = 2; // pixels per world unit of the picture being painted: small pictures get fewer, bigger leaves
let bare = false; // leaves out what only darkens the ground (for the outline that casts the shadow)
let tufts = ['#3d9a47', '#6cc05a'];
/** The grass at the foot of rocks and posts takes the colours of the map's own: green, dry or snowy. */
export function setTuft(col) { tufts = [shade(col || '#3d9a47', -0.12), shade(col || '#3d9a47', 0.24)]; }

// ---------- brushes ----------
function lin(g, x0, y0, x1, y1, ...cols) { const q = g.createLinearGradient(x0, y0, x1, y1); cols.forEach((c, k) => q.addColorStop(k / (cols.length - 1), c)); return q; }
// the light on something round and upright, w wide to each side of x: bright left of the middle, dark on the right, a little light back at the edge
function round(g, x, w, lit, mid, dark) { const q = g.createLinearGradient(x - w, 0, x + w, 0); q.addColorStop(0, mid); q.addColorStop(0.28, lit); q.addColorStop(0.55, mid); q.addColorStop(0.88, dark); q.addColorStop(1, shade(dark, 0.12)); return q; }
function contact(g, r, dx = 1.5, dy = 0, a = 0.42) {
  if (bare) return;
  const q = g.createRadialGradient(0, 0, 0, 0, 0, r);
  q.addColorStop(0, `rgba(24,20,54,${a})`); q.addColorStop(0.55, `rgba(24,20,54,${a * 0.55})`); q.addColorStop(1, 'rgba(24,20,54,0)');
  g.save(); g.translate(dx, dy); g.scale(1, 0.5); g.fillStyle = q; g.fillRect(-r, -r, r * 2, r * 2); g.restore();
}
const el = (g, x, y, rx, ry, rot = 0) => { g.moveTo(x + Math.cos(rot) * rx, y + Math.sin(rot) * rx); g.ellipse(x, y, rx, ry, rot, 0, TAU); };
function oval(g, x, y, rx, ry, fill, ink, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fillStyle = fill; g.fill(); if (ink) { g.strokeStyle = ink === true ? INK : ink; g.lineWidth = 0.9; g.stroke(); } }
function shape(g, fill, ink, fn) { g.beginPath(); fn(g); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (ink) { g.strokeStyle = ink === true ? INK : ink; g.lineWidth = 0.9; g.stroke(); } }
function pts(g, a) { g.moveTo(a[0], a[1]); for (let k = 2; k < a.length; k += 2) g.lineTo(a[k], a[k + 1]); }
function rr(g, x, y, w, h, r, fill, ink) { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); if (ink) { g.strokeStyle = ink === true ? INK : ink; g.lineWidth = 0.9; g.stroke(); } }
function stroke(g, col, w, fn) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); fn(g); g.stroke(); }
// a few blades of the map's own grass
function tuft(g, R, x, y, l = 4, n = 5) {
  for (let c = 0; c < 2; c++) stroke(g, tufts[c], c ? 0.8 : 1.2, () => { for (let k = 0; k < n; k++) { const q = (k / (n - 1) - 0.5) * 2, h = l * (0.7 + R() * 0.5); g.moveTo(x + q * l * 0.35, y); g.quadraticCurveTo(x + q * l * 0.4, y - h * 0.6, x + q * l * 0.8, y - h); } });
}

// ---------- foliage ----------
// A crown is a pile of round clumps ([x, y, r], from the back to the front), each covered in leaves whose tone goes
// by which way that part of the clump faces. T = six tones from the deepest shade to the sun.
const LX = -0.5, LY = -0.64, LZ = 0.58;
function foliage(g, R, lobes, T, o = {}) {
  const leaf = Math.max(o.leaf || 1.5, 1.3 / det), dens = o.dens || 1.35, kind = o.kind || 0, rag = o.rag === undefined ? 0.3 : o.rag, lift = o.lift || 0;
  let x0 = 99, x1 = -99, y0 = 99, y1 = -99;
  for (const [x, y, r] of lobes) { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); }
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, hw = (x1 - x0) / 2, hh = (y1 - y0) / 2;
  g.fillStyle = T[0]; g.beginPath();
  for (const [x, y, r] of lobes) {
    el(g, x, y, r * 0.94, r * 0.92);
    const n = Math.max(8, (r * 1.7) | 0);
    for (let k = 0; k < n; k++) { const a = ((k + R() * 0.6) / n) * TAU, q = r * (rag * 0.45 + R() * rag * 0.55); el(g, x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.88, q, q * 0.85); }
  }
  g.fill();
  for (const [x, y, r] of lobes) {
    const B = [[], [], [], [], [], []], glob = -0.13 * (x - mx) / hw - 0.17 * (y - my) / hh + lift, n = (dens * r * r) / (leaf * leaf * 0.62);
    for (let k = 0; k < n; k++) {
      const a = R() * TAU, q = Math.sqrt(R()) * 1.02, nx = Math.cos(a) * q, ny = Math.sin(a) * q, nz = Math.sqrt(Math.max(0, 1 - q * q));
      const v = 0.4 + (nx * LX + ny * LY + nz * LZ) * 0.52 + glob + (R() - 0.5) * 0.26;
      B[Math.max(0, Math.min(5, (v * 6) | 0))].push(x + nx * r, y + ny * r, R() * PI, 0.75 + R() * 0.5);
    }
    for (let t = 0; t < 6; t++) {
      const b = B[t];
      if (!b.length) continue;
      g.fillStyle = T[t]; g.beginPath();
      for (let k = 0; k < b.length; k += 4) {
        const s = leaf * b[k + 3];
        if (kind === 1) { const c = Math.cos(b[k + 2]) * s * 1.35, d = Math.sin(b[k + 2]) * s * 1.35; g.moveTo(b[k] + c, b[k + 1] + d); g.lineTo(b[k] - d * 0.55, b[k + 1] + c * 0.55); g.lineTo(b[k] - c, b[k + 1] - d); g.lineTo(b[k] + d * 0.55, b[k + 1] - c * 0.55); g.closePath(); }
        else el(g, b[k], b[k + 1], s, s * (kind === 2 ? 0.9 : 0.62), b[k + 2]);
      }
      g.fill();
    }
  }
}
// a trunk or branch along a curve, w0 thick at its foot and w1 at its end
function limb(g, x0, y0, cx, cy, x1, y1, w0, w1, fill) {
  const l = [], r = [];
  for (let k = 0; k <= 8; k++) {
    const t = k / 8, u = 1 - t, x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1;
    let dx = 2 * u * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * u * (cy - y0) + 2 * t * (y1 - cy); const d = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * t) / 2; dx *= w / d; dy *= w / d;
    l.push(x + dy, y - dx); r.unshift(x - dy, y + dx);
  }
  const rv = []; for (let k = 0; k < r.length; k += 2) rv.push(r[k], r[k + 1]);
  shape(g, fill, null, () => pts(g, l.concat(rv)));
}
function trunk(g, R, w, h, lit, mid, dark, lean = 0) {
  // roots spread at the foot
  shape(g, round(g, 0, w * 0.75, lit, mid, dark), null, () => { g.moveTo(-w * 0.95, 1.4); g.quadraticCurveTo(-w * 0.5, -0.6, -w * 0.46, -4); g.lineTo(w * 0.46, -4); g.quadraticCurveTo(w * 0.5, -0.4, w * 1, 1.2); g.quadraticCurveTo(w * 0.4, 0.8, w * 0.1, 2.4); g.quadraticCurveTo(-w * 0.3, 1, -w * 0.95, 1.4); });
  limb(g, 0, -1, lean * 0.3, -h * 0.5, lean, -h, w, w * 0.7, round(g, lean * 0.3, w * 0.55, lit, mid, dark));
  stroke(g, rgba(dark, 0.7), 0.6, () => { for (let k = 0; k < 7; k++) { const x = (R() - 0.35) * w * 0.8, y = -R() * h * 0.9, l = 2 + R() * 4; g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 0.8, Math.min(1, y + l)); } });
}

const OAK = [['#18502f', '#25703a', '#358c45', '#51a951', '#79c465', '#a9de86'], ['#1f5429', '#327434', '#4a913f', '#6aae4b', '#92c95f', '#bfe284'], ['#174c38', '#216b43', '#31874e', '#4ca45c', '#72bf70', '#a2da92'], ['#24562a', '#37762f', '#529339', '#75b048', '#9dca5e', '#c9e388']];
const oakLobes = [
  [[1, -33, 9.4], [-9.5, -27.5, 8.4], [10, -27, 8.8], [-3.6, -38, 7], [6, -37.4, 6.4], [-12, -20.6, 6.8], [12, -20, 7.2], [0.6, -24, 9.2], [-6, -31.6, 6.4]],
  [[0, -31, 9], [-11, -27, 7.6], [9, -29.5, 9.2], [2, -38.4, 7.4], [-6, -35, 6.6], [-10.5, -19.8, 7.2], [12.6, -21.6, 7], [1.4, -23.4, 8.8], [5, -32, 5.8]],
];
const BIRCH = ['#3f7a35', '#5a9740', '#79b34d', '#99cb60', '#bcdf7c', '#e0f2a8'];
const CHERRY = ['#a23c70', '#c95a90', '#e57eae', '#f6a3c9', '#ffc8e0', '#fff1f8'];
const MAPLE = [['#7d2219', '#a8331f', '#cf4a28', '#e9682f', '#f88f3b', '#ffc061'], ['#8f3c10', '#b95a17', '#db7a21', '#f29b31', '#ffbe4e', '#ffe28a']];
const FIR = ['#133f34', '#1a5a3f', '#24744a', '#379058', '#5bae6b', '#92cf8b'], FIRSNOW = ['#123c40', '#1a5552', '#246d61', '#358774', '#5ba58e', '#93c7b2'];
const HEDGE = ['#1a5730', '#27743a', '#378f45', '#52ab52', '#79c465', '#abdf88'];

// a fir: boughs in tiers from the bottom to the top, every one a drooping blade with needles
function conifer(g, R, s, T, snow) {
  contact(g, 13 * s, 1.5);
  trunk(g, R, 4.4 * s, 12 * s, '#9a6c44', '#7a5230', '#523420');
  const H = 46 * s, tiers = 9;
  shape(g, T[0], null, () => { g.moveTo(-12.4 * s, -6 * s); g.quadraticCurveTo(-4 * s, -22 * s, 0, -H + 2); g.quadraticCurveTo(4 * s, -22 * s, 12.4 * s, -6 * s); g.quadraticCurveTo(0, -1 * s, -12.4 * s, -6 * s); });
  for (let k = 0; k < tiers; k++) {
    const f = k / (tiers - 1), y = -(9 + f * (H / s - 14)) * s, w = (15 - 12.4 * Math.pow(f, 0.86)) * s, n = Math.round(10 - 5 * f), A = [];
    for (let j = 0; j < n; j++) A.push(PI * ((j + 0.5 + (R() - 0.5) * 0.5) / n));
    A.sort((a, b) => Math.sin(a) - Math.sin(b));
    for (const a of A) {
      const c = Math.cos(a), d = Math.sin(a), q = w * (0.86 + R() * 0.24), ex = c * q, ey = y + d * q * 0.38 + q * 0.16, sx = ex * 0.06, sy = y - w * 0.2 - 1.4 * s, bw = 1.6 + w * 0.17;
      const nx = -(ey - sy), ny = ex - sx, nl = Math.hypot(nx, ny) || 1, ux = (nx / nl) * bw, uy = (ny / nl) * bw, t = Math.max(1, Math.min(4, Math.round(2.5 - c * 1.5 + (R() - 0.5) * 0.9)));
      const mx = sx + (ex - sx) * 0.55, my = sy + (ey - sy) * 0.55 - 1.2 * s;
      shape(g, T[t], null, () => { g.moveTo(sx, sy); g.quadraticCurveTo(mx + ux, my + uy, ex, ey); g.quadraticCurveTo(mx - ux, my - uy, sx, sy); });
      // needles on both edges: dark under the bough, light above
      stroke(g, T[t - 1], 0.7, () => { for (let i = 1; i < 6; i++) { const p = 0.3 + i * 0.13, x = sx + (ex - sx) * p, yy = sy + (ey - sy) * p; g.moveTo(x, yy); g.lineTo(x + c * 1.6 + (R() - 0.5), yy + 2.5 * s); } });
      stroke(g, T[Math.min(5, t + 1)], 0.65, () => { for (let i = 0; i < 6; i++) { const p = 0.25 + i * 0.14, x = sx + (ex - sx) * p, yy = sy + (ey - sy) * p - 0.8; g.moveTo(x, yy); g.lineTo(x + c * 2.2 * s, yy + 0.9 + R()); } });
      if (snow) {
        const e = 0.62 + R() * 0.3;
        shape(g, c > 0.25 ? '#cfe0f2' : '#ffffff', null, () => { g.moveTo(sx, sy - 0.4); g.quadraticCurveTo(mx + ux * 0.9, my + uy * 0.9 - 1, sx + (ex - sx) * e + ux * 0.1, sy + (ey - sy) * e); g.quadraticCurveTo(mx, my + 1.6, sx, sy + 1); });
      }
    }
  }
  if (snow) shape(g, '#ffffff', null, () => { g.moveTo(0, -H - 0.8 * s); g.quadraticCurveTo(-1.2 * s, -H + 4 * s, -2.8 * s, -H + 7.6 * s); g.quadraticCurveTo(-0.4, -H + 5.8 * s, 1.8 * s, -H + 6.8 * s); g.quadraticCurveTo(1.2 * s, -H + 3 * s, 0, -H - 0.8 * s); });
  else shape(g, T[3], null, () => { g.moveTo(-1.9 * s, -H + 8 * s); g.quadraticCurveTo(-0.6, -H + 3 * s, 0, -H - 0.6 * s); g.quadraticCurveTo(0.8, -H + 3 * s, 2.2 * s, -H + 8 * s); });
}

// a feathered leaf (palm, fern) from x, y outwards at angle an: a bent rib with leaflets hanging from it
function frond(g, x, y, an, len, rise, fall, w, cols, n = 12) {
  const c = Math.cos(an), d = Math.sin(an), P = (t) => [x + c * len * t, y + d * len * 0.4 * t - rise * 4 * t * (1 - t) * 0.5 - rise * t * 0.2 + fall * t * t];
  for (let pass = 0; pass < 2; pass++) stroke(g, cols[pass], pass ? w * 0.13 : w * 0.24, () => {
    for (let k = 1; k <= n; k++) {
      const t = k / n, [px, py] = P(t), [qx, qy] = P(Math.min(1, t + 0.06)), dx = qx - px + c * 0.01, dy = qy - py, dl = Math.hypot(dx, dy) || 1, l = w * Math.sin(PI * Math.pow(t, 0.6)) + w * 0.18;
      const ax = dx / dl, ay = dy / dl;
      for (const s of [-1, 1]) {
        const ex = px + ax * l * 0.75 - ay * s * l * 0.72, ey = py + ay * l * 0.75 + ax * s * l * 0.5 + l * 0.42;
        if (pass && s * (c > 0 ? 1 : -1) > 0) continue; // the lit side only
        g.moveTo(px, py); g.quadraticCurveTo(px + (ex - px) * 0.5, py + (ey - py) * 0.3 - 0.4, ex, ey);
      }
    }
  });
  stroke(g, cols[2], Math.max(0.6, w * 0.12), () => { const [a, b] = P(0.5), [e, f] = P(1); g.moveTo(x, y); g.quadraticCurveTo(2 * a - (x + e) / 2, 2 * b - (y + f) / 2, e, f); });
}

// a flower with five petals, seen a little from above
function bloom(g, x, y, r, col, eye, n = 5, rot = 0) {
  g.fillStyle = shade(col, -0.22); g.beginPath(); el(g, x + 0.2, y + 0.4, r * 1.02, r * 0.8); g.fill();
  g.fillStyle = col; g.beginPath(); for (let k = 0; k < n; k++) { const a = rot + (k / n) * TAU; el(g, x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.46, r * 0.46, r * 0.36, a); } g.fill();
  g.fillStyle = shade(col, 0.45); g.beginPath(); for (let k = 0; k < n; k++) { const a = rot + (k / n) * TAU; if (Math.cos(a) * -0.6 - Math.sin(a) * 0.7 > 0) el(g, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.5, r * 0.24, r * 0.18, a); } g.fill();
  g.fillStyle = eye; g.beginPath(); el(g, x, y - r * 0.05, r * 0.3, r * 0.25); g.fill();
}
// cut stone, wood and metal, as the three sides of a box: top, left, right
const STONE = ['#f1ede4', '#d9d3c8', '#a9a4a8'], WOOD = ['#dba56b', '#b9804a', '#8a5a34'], IRON = ['#5a6080', '#3b405e', '#282c46'], TERRA = ['#eb9a66', '#cf7143', '#9a4a2c'];
// a wrought iron post with a foot and rings
function ironPost(g, h, w = 2.6, gold = '#e2b04a') {
  shape(g, round(g, 0, 4.4, '#6a7098', '#3b405e', '#20243a'), INK, () => { g.moveTo(-4.4, 0.6); g.quadraticCurveTo(0, 3, 4.4, 0.6); g.lineTo(3.4, -2.4); g.lineTo(2.2, -3.2); g.lineTo(1.9, -7.6); g.lineTo(-1.9, -7.6); g.lineTo(-2.2, -3.2); g.lineTo(-3.4, -2.4); });
  g.fillStyle = round(g, 0, w / 2, '#8087ad', '#3f4463', '#22263d'); g.fillRect(-w / 2, -h, w, h - 6.6);
  for (const y of [-7.8, -h * 0.55, -h + 1.6]) { g.fillStyle = round(g, 0, w * 0.85, '#fff0b8', gold, '#8d6420'); g.fillRect(-w * 0.85, y - 1.3, w * 1.7, 1.7); }
}
function lampGlow(g, x, y, r, col, a) { if (bare) return; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, rgba(col, a)); q.addColorStop(0.4, rgba(col, a * 0.42)); q.addColorStop(1, rgba(col, 0)); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }

// ---------- the still parts ----------
// g = canvas, R = random numbers (the same for the same look), h = the look (0 to 1), nb = neighbours (fences), on = lit up
const STILL = {
  oak(g, R, h) {
    const s = 0.9 + h * 0.2, T = OAK[(h * 4) | 0], L = oakLobes[((h * 4) | 0) & 1];
    contact(g, 13 * s, 1.5);
    trunk(g, R, 6.6 * s, 19 * s, '#a87a4e', '#825634', '#523320');
    for (const [x, y] of [[-9, -25], [9, -26], [1, -30]]) limb(g, 0, -13 * s, x * 0.3 * s, (y + 4) * s, x * s, y * s, 3.4 * s, 1.6 * s, '#5e3d25');
    foliage(g, R, L.map((l) => l.map((v) => v * s)), T, { leaf: 1.65 });
    if (h > 0.75) for (const [x, y] of [[-9, -22], [4, -29], [12, -24], [-3, -36], [1, -20], [-12, -29], [9, -34]]) { oval(g, x * s + 0.3, y * s + 0.4, 1.9, 1.9, '#8f1d2c'); oval(g, x * s, y * s, 1.7, 1.7, '#e8394a'); oval(g, x * s - 0.5, y * s - 0.6, 0.6, 0.5, '#ffb3a8'); }
  },
  birch(g, R, h) {
    const s = 0.9 + h * 0.18, lean = (h - 0.5) * 5;
    contact(g, 9 * s, 1);
    foliage(g, R, [[lean * 0.6 - 6, -24, 5.4], [lean * 0.6 + 6.4, -25.6, 5.6], [lean + 1, -31, 6.6]].map((l) => l.map((v) => v * s)), BIRCH, { leaf: 1.2, dens: 1.1, lift: -0.12 });
    limb(g, 0, 1.6, lean * 0.1, -18 * s, lean * s, -40 * s, 4.4 * s, 1.4 * s, round(g, lean * 0.3, 2.6 * s, '#ffffff', '#efece0', '#b9b5ac'));
    stroke(g, '#3a3644', 0.9, () => { for (let k = 0; k < 9; k++) { const y = -(2 + k * 3.7 + R()) * s, x = (lean * s * -y * -y) / (1600 * s * s) * 0.6 + (R() - 0.6) * 2.2; g.moveTo(x, y); g.lineTo(x + 0.7 + R() * 1.4, y + 0.3); } });
    for (const [x, y] of [[-7, -29], [7, -31], [-4, -36], [6, -24]]) limb(g, lean * 0.5 * s, (y + 7) * s, x * 0.5 * s, (y + 3) * s, (x + lean * 0.6) * s, y * s, 1.3 * s, 0.6 * s, '#cfcabd');
    foliage(g, R, [[lean - 5, -31, 5.2], [lean + 6, -33, 5], [lean * 1.1, -39, 5.6], [lean - 9, -25, 4], [lean + 8.6, -26, 3.8], [lean + 1, -28, 4.4]].map((l) => l.map((v) => v * s)), BIRCH, { leaf: 1.2, dens: 1.1, rag: 0.4 });
    // hanging twigs with their own little leaves
    for (let c = 1; c < 5; c += 3) { g.fillStyle = BIRCH[c]; g.beginPath(); for (let k = 0; k < 9; k++) { const x = (lean + (k - 4) * 2.7) * s, y0 = (-22 - Math.abs(k - 4) * 0.4) * s; for (let i = 0; i < 4; i++) el(g, x + (R() - 0.5) * 1.6 - (c > 2 ? 0.5 : 0), y0 + i * 1.6 * s + R(), 0.95, 0.7, R() * 3); } g.fill(); }
  },
  pine(g, R, h) { conifer(g, R, 0.88 + h * 0.3, h > 0.5 ? FIR : FIR.map((c) => mix(c, '#3a7a32', 0.28)), false); },
  snowpine(g, R, h) { conifer(g, R, 0.88 + h * 0.3, FIRSNOW, true); },
  cherry(g, R, h) {
    const s = 0.9 + h * 0.2;
    contact(g, 12 * s, 1.5);
    if (!bare) for (let k = 0; k < 26; k++) { const a = R() * TAU, q = 6 + R() * 15; g.fillStyle = k % 3 ? '#ffc2dc' : '#fff1f8'; g.beginPath(); el(g, Math.cos(a) * q, Math.sin(a) * q * 0.5 + 1, 1.1, 0.7, a); g.fill(); }
    trunk(g, R, 5.4 * s, 13 * s, '#9a7060', '#6f4a40', '#432b2a', 1);
    for (const [x, y] of [[-11, -21], [10, -23], [0, -28]]) limb(g, 0.6, -9 * s, x * 0.35 * s, (y + 5) * s, x * s, y * s, 3.2 * s, 1.3 * s, '#5a3a35');
    foliage(g, R, [[0, -30, 8.6], [-11.4, -25, 7.8], [11, -26, 8], [-5, -34.4, 6.2], [6.4, -34, 6], [-14.6, -18.6, 5.6], [14.4, -19, 5.8], [-3.4, -21, 7.4], [6.4, -21.6, 7.2]].map((l) => l.map((v) => v * s)), CHERRY, { leaf: 1.45, kind: 2, lift: 0.03 });
  },
  maple(g, R, h) {
    const s = 0.9 + h * 0.2, T = MAPLE[h < 0.5 ? 0 : 1];
    contact(g, 12 * s, 1.5);
    if (!bare) for (let k = 0; k < 22; k++) { const a = R() * TAU, q = 5 + R() * 15, b = R() * 3; g.fillStyle = T[2 + (k % 4)]; shape(g, T[2 + (k % 4)], null, () => { const x = Math.cos(a) * q, y = Math.sin(a) * q * 0.5 + 1, c = Math.cos(b) * 1.7, d = Math.sin(b) * 1; pts(g, [x + c, y + d, x - d, y + c * 0.5, x - c, y - d, x + d, y - c * 0.5]); }); }
    trunk(g, R, 5.6 * s, 17 * s, '#a4714c', '#7c4e31', '#4c2d1e');
    for (const [x, y] of [[-8, -25], [8, -26]]) limb(g, 0, -12 * s, x * 0.3 * s, (y + 5) * s, x * s, y * s, 3 * s, 1.4 * s, '#583522');
    foliage(g, R, [[0, -30, 9], [-9.6, -26, 8], [9.6, -26.6, 8.2], [0.4, -38.6, 6.8], [-6, -34, 6.2], [6.6, -34, 6], [-11.6, -19.4, 6.4], [11.8, -19.6, 6.6], [0.4, -22, 8.6], [-0.6, -44, 3.8]].map((l) => l.map((v) => v * s)), T, { leaf: 1.55, kind: 1 });
  },
  palm(g, R, h) {
    const s = 0.94 + h * 0.14, dir = h < 0.5 ? 1 : -1, tx = 5.6 * dir * s, ty = -37 * s;
    contact(g, 9, 1);
    // the trunk in rings, each a little cup
    for (let k = 0; k <= 17; k++) {
      const t = k / 17, u = 1 - t, x = 2 * u * t * 6.6 * dir * s + t * t * tx, y = 2 * u * t * -17 * s + t * t * ty + 0.6, w = (3.2 - t * 1.4 + (k < 2 ? 0.8 - k * 0.3 : 0)) * s;
      shape(g, round(g, x, w, '#d9b07a', '#a87b48', '#6d4a2a'), 'rgba(60,34,20,0.55)', () => { g.moveTo(x - w, y - 2.4 * s); g.lineTo(x - w * 0.84, y + 0.3); g.quadraticCurveTo(x, y + 1.6, x + w * 0.84, y + 0.3); g.lineTo(x + w, y - 2.4 * s); g.quadraticCurveTo(x, y - 1.2 * s, x - w, y - 2.4 * s); });
    }
    const n = 11, B = [['#12573a', '#1d7446', '#2b8a50'], ['#1d7a45', '#4fb562', '#7fcf74'], ['#2a9150', '#86d36a', '#c2ea8c']];
    const A = []; for (let k = 0; k < n; k++) A.push((k / n) * TAU + h * 5 + (R() - 0.5) * 0.3);
    A.sort((a, b) => Math.sin(a) - Math.sin(b));
    for (const a of A) { const b = Math.sin(a), len = (19 + R() * 4) * s, t = b < -0.25 ? 0 : Math.cos(a) > 0.45 ? 1 : b > -0.1 && Math.cos(a) < 0.3 ? 2 : 1; frond(g, tx, ty, a, len * 1.06, 17 + R() * 6 - b * 3, 9 + R() * 5 + b * 3, 5.4 * s, B[t], 14); }
    for (const [x, y] of [[-2, 2.4], [2.2, 2.8], [0, 4]]) { oval(g, tx + x, ty + y, 2.1, 2.3, '#4a2b18'); oval(g, tx + x - 0.6, ty + y - 0.7, 0.9, 0.9, '#9a6a3f'); }
  },
  fern(g, R, h) {
    contact(g, 15, 1.5);
    const n = 14, A = []; for (let k = 0; k < n; k++) A.push((k / n) * TAU + h * 4 + R() * 0.3);
    A.sort((a, b) => Math.sin(a) - Math.sin(b));
    for (const a of A) { const b = Math.sin(a); frond(g, 0, -3, a, 15 + R() * 4, 16 - b * 5 + R() * 4, 6 + b * 2.4, 4, b < -0.2 ? ['#175236', '#256f43', '#348652'] : Math.cos(a) < 0.35 ? ['#2a8a48', '#83cf62', '#b4e47e'] : ['#1f7a40', '#53b157', '#86cd6c'], 12); }
    stroke(g, '#3f9d4c', 1.2, () => { g.moveTo(-1, -5); g.bezierCurveTo(-2, -14, -5, -20, -1.6, -21); g.bezierCurveTo(0.4, -21, 0, -18, -1.6, -18.6); g.moveTo(1.4, -5); g.bezierCurveTo(3, -12, 6.6, -16, 4, -17.6); g.bezierCurveTo(2.4, -18, 2.4, -15.6, 3.8, -15.8); });
  },
  bush(g, R, h) {
    const T = OAK[((h * 4) | 0) ^ 1], k = (h * 4) | 0;
    contact(g, 17, 1.5);
    foliage(g, R, [[0, -9.4, 7.4], [-8, -6.4, 6.4], [8.4, -6.4, 6.6], [-3.8, -12, 5.4], [5, -11.4, 5.2], [0.4, -5, 6.6]], T, { leaf: 1.35 });
    const c = [null, '#ff9ecf', '#ffffff', '#ffd23f'][k];
    if (c) for (let i = 0; i < 11; i++) { const a = R() * TAU, q = R(); bloom(g, Math.cos(a) * q * 11.5, -8.4 + Math.sin(a) * q * 6.4, 1.9, c, k === 3 ? '#f08a24' : '#ffd23f', 5, R()); }
    tuft(g, R, -13, 1, 4); tuft(g, R, 12.4, 1.6, 3.6);
  },
  hedge(g, R, h) {
    const A = 0.44, z = 0.78, H = z * 16;
    contact(g, 34, 3, 0, 0.34);
    const face = (P, t, n) => {
      g.save(); shape(g, HEDGE[t], null, () => pts(g, P)); g.clip();
      const xs = P.filter((_, k) => !(k & 1)), ys = P.filter((_, k) => k & 1), x0 = Math.min(...xs), w = Math.max(...xs) - x0, y0 = Math.min(...ys), hh = Math.max(...ys) - y0, q = Math.max(1.25, 1.3 / det);
      for (let c = -1; c <= 2; c++) { if (t + c > 5) break; g.fillStyle = HEDGE[Math.max(0, t + c)]; g.beginPath(); const m = (n / (c === 2 ? 5 : c === -1 ? 2.2 : 1.6)) / (q * q); for (let k = 0; k < m; k++) el(g, x0 + R() * w, y0 + R() * hh, q * (0.8 + R() * 0.6), q * 0.72, R() * 3); g.fill(); }
      g.restore();
    };
    const a = 32 * 2 * A, b = 16 * 2 * A;
    face([-a, 0, 0, b, 0, b - H, -a, -H], 2, 330); face([a, 0, 0, b, 0, b - H, a, -H], 1, 330); face([-a, -H, 0, b - H, a, -H, 0, -b - H], 4, 420);
    // leaves break the straight edges
    for (const [t, x0, y0, x1, y1] of [[5, -a, -H, 0, b - H], [4, 0, b - H, a, -H], [4, -a, -H, 0, -b - H], [3, 0, -b - H, a, -H], [2, 0, b - H, 0, b], [1, -a, 0, 0, b], [0, 0, b, a, 0]]) { g.fillStyle = HEDGE[t]; g.beginPath(); for (let k = 0; k < 15; k++) { const q = R(); el(g, x0 + (x1 - x0) * q, y0 + (y1 - y0) * q + (R() - 0.5) * 1.2, 1.5, 1, R() * 3); } g.fill(); }
    if (h > 0.75) for (let k = 0; k < 9; k++) { const u = R(), v = R(); bloom(g, (u - v) * a * 0.86, (u + v - 1) * b * 0.86 - H, 1.7, '#ffffff', '#ffd23f', 5, R()); }
  },
  topiary(g, R, h) {
    contact(g, 12, 1.5);
    shape(g, round(g, 0, 7, TERRA[0], TERRA[1], TERRA[2]), INK, () => { g.moveTo(-6.4, -9); g.lineTo(-4.6, 0.4); g.quadraticCurveTo(0, 2.8, 4.6, 0.4); g.lineTo(6.4, -9); });
    stroke(g, 'rgba(255,220,180,0.5)', 0.7, () => { g.moveTo(-5, -4.6); g.quadraticCurveTo(0, -2.6, 5, -4.6); });
    shape(g, round(g, 0, 7.6, '#f7b486', '#d97a4a', '#a04e2e'), INK, () => { g.moveTo(-7.4, -11.6); g.lineTo(-7.2, -8.6); g.quadraticCurveTo(0, -6, 7.2, -8.6); g.lineTo(7.4, -11.6); });
    oval(g, 0, -11.6, 7.4, 2.7, '#5a3b26', INK);
    limb(g, 0, -11, 0, -24, 0, -44, 2, 1.2, '#6b4a30');
    const o = { leaf: 1.05, rag: 0.16, dens: 1.5 };
    foliage(g, R, [[0, -20, 8.4]], HEDGE, o); foliage(g, R, [[0, -33.4, 6.4]], HEDGE, o); foliage(g, R, [[0, -43.4, 4.3]], HEDGE, o);
    if (h > 0.5) for (const [x, y] of [[-4, -23], [3, -19], [-1, -16], [5.6, -24], [-2.6, -35.6], [3, -32], [-0.6, -44]]) oval(g, x, y, 1, 1, h > 0.75 ? '#ff70a6' : '#ffe08a');
  },
  cactus(g, R, h) {
    const s = 0.88 + h * 0.26, C = ['#a8dd9a', '#4aa765', '#1f6a46'];
    contact(g, 10 * s, 1.5);
    const arm = (x, y0, y1, w, side) => {
      const f = round(g, x, w, C[0], C[1], C[2]);
      if (side) stroke(g, side > 0 ? '#2c8352' : '#57b06d', w * 1.75, () => { g.moveTo(0, y0 + 1); g.quadraticCurveTo(x, y0 + 1, x, y0 - w); });
      rr(g, x - w, y1, w * 2, y0 - y1 + (side ? 0 : 1.4), w, f);
      stroke(g, 'rgba(18,70,48,0.55)', 0.7, () => { for (const q of [-0.5, 0, 0.5]) { g.moveTo(x + q * w, y1 + w * (1.1 - Math.abs(q) * 0.7)); g.lineTo(x + q * w * 1.05, y0 - (side ? 1 : 0)); } });
      stroke(g, 'rgba(240,255,222,0.85)', 0.45, () => { for (let y = y1 + 3; y < y0 - 1; y += 4) for (const q of [-0.74, -0.25, 0.25, 0.74]) { const yy = y + (q === 0.25 || q === -0.74 ? 2 : 0); g.moveTo(x + q * w, yy); g.lineTo(x + q * w - 0.8, yy - 0.7); g.moveTo(x + q * w, yy); g.lineTo(x + q * w + 0.8, yy - 0.7); } });
    };
    arm(-10 * s, -13 * s, -26 * s, 2.7 * s, -1); arm(9.4 * s, -18 * s, -33 * s, 2.6 * s, 1); arm(0, 0, -38 * s, 4.6 * s, 0);
    bloom(g, 0, -38.6 * s, 3.2, '#ff5f9e', '#ffd23f', 6); bloom(g, -10 * s, -26.6 * s, 2.3, '#ff9ecf', '#ffd23f', 6); if (h > 0.5) bloom(g, 9.6 * s, -33.4 * s, 2.3, '#ffb347', '#fff1c4', 6);
    oval(g, -7, 2, 2.6, 1.6, '#c9a27c', INK); oval(g, 8, 2.4, 3.2, 1.9, '#b98f6a', INK); oval(g, 7.2, 1.7, 1.6, 0.7, '#e6c9a6');
    tuft(g, R, -11, 1.4, 3.4);
  },
  flowers(g, R, h) {
    const k = (h * 4) | 0;
    if (!bare) { oval(g, 0.6, 1.2, 23, 11.4, 'rgba(30,50,20,0.28)'); oval(g, 0, 0.4, 22, 10.8, '#3f7f35'); }
    for (let c = 0; c < 3; c++) stroke(g, ['#2f6a30', '#58a544', '#8fcb5a'][c], 1.1, () => { for (let i = 0; i < 70; i++) { const a = R() * TAU, q = Math.sqrt(R()), x = Math.cos(a) * q * 21, y = Math.sin(a) * q * 10; g.moveTo(x, y + 1); g.quadraticCurveTo(x, y - 2, x + (R() - 0.5) * 4, y - 3 - R() * 3); } });
    // four beds: a mixed meadow, poppies and cornflowers, lavender with daisies, roses
    const sets = [['#ef476f', '#ffd23f', '#ffffff', '#9b5de5', '#ff8fc0'], ['#ef3b36', '#4f7ce8', '#ef3b36', '#ffffff'], ['#ffffff', '#fff3b0', '#ffffff'], ['#ff5f8f', '#ffd0dd', '#d6285a', '#ff8fab']];
    const S = sets[k], F = [];
    for (let i = 0; i < 30; i++) { const a = i * 2.4 + h, q = Math.sqrt((i + 0.5) / 30); F.push([Math.cos(a) * q * 19.4 + (R() - 0.5) * 2, Math.sin(a) * q * 8.8 + (R() - 0.5) * 1.4, i]); }
    F.sort((a, b) => a[1] - b[1]);
    for (const [x, y, i] of F) {
      if (k === 2 && i % 3) { // spikes of lavender
        const l = 7 + R() * 4; stroke(g, '#5f8f4a', 0.8, () => { g.moveTo(x, y); g.lineTo(x + 0.6, y - 3); });
        for (let c = 0; c < 2; c++) { g.fillStyle = c ? '#b79cf2' : '#7a55c7'; g.beginPath(); for (let j = 0; j < 5; j++) el(g, x + 0.6 + (j % 2 - 0.5) * 1.2 - c * 0.3, y - 3 - j * l * 0.17, 1.1 - j * 0.1, 0.9); g.fill(); }
      } else { const e = S[i % S.length]; stroke(g, '#3f8a3c', 0.8, () => { g.moveTo(x, y); g.lineTo(x, y - 3.4); }); bloom(g, x, y - 4, k === 1 ? 2.5 : 2.3 + R() * 0.5, e, e === '#ffd23f' ? '#e07a1a' : k === 1 && e !== '#ffffff' ? '#2b2140' : '#ffc93c', k === 3 ? 7 : 5, R() * 2); }
    }
  },
  tulips(g, R, h) {
    const A = 0.41, side = (z0, z1, a, t, l, r) => box(g, -a, -a, a, a, z0, z1, t, l, r);
    contact(g, 34, 2, 0, 0.3);
    side(0, 0.2, A, '#f1ebdd', '#d6cdbd', '#a79f9c');
    // joints in the kerb
    stroke(g, 'rgba(70,56,70,0.35)', 0.7, () => { for (let k = -1; k <= 1; k++) { let p = pt(k * 0.2, A, 0.2), q = pt(k * 0.2, A, 0); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); p = pt(A, k * 0.2, 0.2); q = pt(A, k * 0.2, 0); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); } });
    flat(g, -A + 0.06, -A + 0.06, A - 0.06, A - 0.06, 0.2, '#6b4529'); flat(g, -A + 0.09, -A + 0.09, A - 0.06, A - 0.06, 0.18, '#825634');
    const C = ['#ef3b5b', '#ffc62e', '#ff77b0', '#8f56e0', '#ffffff', '#ff8a2a'], k0 = (h * 6) | 0;
    for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) {
      const u = (i - 2.5) * 0.12, v = (r - 1.5) * 0.18, x = (u - v) * 32 + (R() - 0.5), y = (u + v) * 16 - 3, H = 8 + R() * 1.6, c = C[(r * 2 + k0 + (r > 1 ? 1 : 0)) % 6];
      shape(g, '#2f8a42', null, () => { g.moveTo(x, y); g.quadraticCurveTo(x - 3.2, y - 3, x - 2.8, y - 6.4); g.quadraticCurveTo(x - 0.8, y - 3, x, y); g.quadraticCurveTo(x + 3, y - 2.6, x + 2.8, y - 5.4); g.quadraticCurveTo(x + 1, y - 2.4, x, y); });
      stroke(g, '#63b350', 1, () => { g.moveTo(x, y); g.lineTo(x, y - H); });
      const t = y - H;
      shape(g, shade(c, -0.2), null, () => { g.moveTo(x - 2, t - 3.4); g.quadraticCurveTo(x - 2.7, t + 0.8, x, t + 1.2); g.quadraticCurveTo(x + 2.7, t + 0.8, x + 2, t - 3.4); g.lineTo(x + 0.9, t - 2); g.lineTo(x, t - 3.8); g.lineTo(x - 0.9, t - 2); });
      shape(g, c, null, () => { g.moveTo(x - 1.9, t - 3.2); g.quadraticCurveTo(x - 2.5, t + 0.6, x - 0.2, t + 0.9); g.quadraticCurveTo(x + 1.5, t - 1, x, t - 3.6); g.lineTo(x - 0.9, t - 1.9); });
      stroke(g, shade(c, 0.5), 0.6, () => { g.moveTo(x - 1.4, t - 2); g.quadraticCurveTo(x - 1.6, t - 0.4, x - 0.8, t + 0.2); });
    }
  },
  planter(g, R, h) {
    contact(g, 16, 2);
    box(g, -0.2, -0.2, 0.2, 0.2, 0, 0.46, STONE[0], STONE[1], STONE[2]);
    wallL(g, -0.13, 0.13, 0.2, 0.1, 0.38, '#c6bfb4', 'rgba(70,60,80,0.3)'); wallR(g, 0.2, -0.13, 0.13, 0.1, 0.38, '#938d95', 'rgba(70,60,80,0.3)');
    dot(g, pt(0, 0.2, 0.24), 1.7, '#e6dfd2'); dot(g, pt(0.2, 0, 0.24), 1.7, '#b0aab0');
    box(g, -0.25, -0.25, 0.25, 0.25, 0.46, 0.58, '#fbf8f0', '#e4ded2', '#b7b1b4');
    flat(g, -0.18, -0.18, 0.18, 0.18, 0.58, '#5a3b26');
    foliage(g, R, [[-5, -13.6, 4.8], [5.4, -13.2, 4.8], [0, -18, 6.4], [0.4, -12.2, 4.6]], OAK[1], { leaf: 1.25 });
    // ivy hanging over the edge
    for (let c = 1; c < 5; c += 2) { g.fillStyle = OAK[1][c]; g.beginPath(); for (const x of [-8.4, -5, 4, 8]) for (let i = 0; i < 4; i++) el(g, x + (R() - 0.5) * 1.6, -9.4 + Math.abs(x) * -0.2 + 3 + i * 1.7, 1.2, 0.85, R() * 3); g.fill(); }
    const c = ['#ff5f8f', '#ffffff', '#ffc62e', '#b07cf2'][(h * 4) | 0];
    for (const [x, y] of [[-6.6, -14.4], [-1.6, -21], [4.2, -20], [7, -14], [1.4, -14.6], [-3.6, -17.6], [1.6, -24], [-7, -10.6], [5, -10.4]]) bloom(g, x, y, 2.3, c, c === '#ffc62e' ? '#d9641a' : '#ffd23f', 5, R() * 2);
  },
  rock(g, R, h) {
    const f = h < 0.5 ? 1 : -1, big = 0.92 + (h * 4 % 2 < 1 ? 0 : 0.14);
    contact(g, 19, 2.5);
    g.save(); g.scale(big, big);
    const C = ['#e2ddd6', '#bdb8b8', '#96929c', '#6c6980', '#504e68'];
    const flip = (a) => (f > 0 ? a : a.map((v, k) => (k & 1 ? v : -v)));
    // facets of the big stone: the ones to the left and on top are in the light
    const tone = (a) => { let sx = 0; for (let k = 0; k < a.length; k += 2) sx += a[k]; sx /= a.length / 2; return sx; };
    const F = [[[-13, 0, -11, -8, -4, -4, -3, 4, -9, 3.6], 1, 3], [[-3, 4, -4, -4, 5, -6, 8, 3.4, 3, 5.4], 2, 2], [[8, 3.4, 5, -6, 11, -9, 14, -1], 3, 1], [[-11, -8, -5, -15, 1, -12, -4, -4], 0, 2], [[-4, -4, 1, -12, 8, -14, 5, -6], 1, 0], [[5, -6, 8, -14, 11, -9], 3, 1], [[-5, -15, 2, -18, 8, -14, 1, -12], 0, 0]];
    for (const [a, l, r] of F) { const p = flip(a), t = f > 0 ? l : r, q = tone(p); shape(g, lin(g, q - 6, -14, q + 6, 5, C[t], mix(C[t], C[Math.min(4, t + 1)], 0.6)), null, () => pts(g, p)); }
    stroke(g, 'rgba(255,255,255,0.55)', 0.8, () => { pts(g, flip([-11, -8, -5, -15, 2, -18, 8, -14])); g.moveTo(...flip([-4, -4])); g.lineTo(...flip([1, -12])); });
    stroke(g, 'rgba(50,44,74,0.5)', 0.7, () => { pts(g, flip([-13, 0, -9, 3.6, -3, 4, 3, 5.4, 8, 3.4, 14, -1, 11, -9])); g.moveTo(...flip([0, -1])); g.lineTo(...flip([2, 2])); g.lineTo(...flip([1, 4])); g.moveTo(...flip([-8, -5])); g.lineTo(...flip([-7, -1])); });
    for (let k = 0; k < 34; k++) { const x = (R() - 0.5) * 22, y = -14 + R() * 17; if (Math.abs(x) > 11 + y * 0.1 || y < -13 + Math.abs(x) * 0.5) continue; g.fillStyle = R() > 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(50,44,74,0.28)'; g.fillRect(x, y, 0.9, 0.7); }
    // moss (or snow, or dry lichen) where it stays damp
    for (let c = 0; c < 2; c++) { g.fillStyle = tufts[c]; g.beginPath(); for (let k = 0; k < 15; k++) { const a = R() * TAU, q = R(); el(g, f * -1 + Math.cos(a) * q * 5.4 - c * 0.5, -15 + Math.sin(a) * q * 2.2 - c * 0.4, 1.3, 0.8, R()); } g.fill(); }
    for (const [x, y, r] of [[-13.6 * f, 4, 4], [11 * f, 6, 2.8]]) { oval(g, x, y, r, r * 0.68, C[2], 'rgba(50,44,74,0.45)'); oval(g, x - r * 0.24, y - r * 0.22, r * 0.62, r * 0.36, C[0]); }
    g.restore();
    tuft(g, R, 14 * f, 4, 5); tuft(g, R, -6 * f, 6.6, 4); tuft(g, R, -17 * f, 2, 4.4);
  },
  sandstone(g, R, h) {
    const s = 0.86 + h * 0.34, H = 34 * s, B = ['#f0a878', '#e08a58', '#cf6f43', '#e9975f', '#d67a4a', '#f3b586', '#c9643c'];
    contact(g, 17, 3);
    // the pillar in layers, some harder than others, so the edge goes in and out
    let y = 2, w = 11.4;
    const n = 9; const lay = [];
    for (let k = 0; k < n; k++) { const hh = (H / n) * (0.7 + R() * 0.6), t = k / n, wd = 11.4 - t * 3.6 + (k === n - 1 ? 2.4 : k === n - 2 ? 1.6 : 0) + (k % 2 ? -1 : 0.7) * (0.5 + R() * 0.6); lay.push([y, y - hh, w, wd, B[(k + ((h * 7) | 0)) % 7]]); y -= hh; w = wd; }
    for (const [a, b, wa, wb, c] of lay) {
      shape(g, lin(g, -wa, 0, wa, 0, mix(c, '#ffe9c8', 0.45), c, mix(c, '#8f3f2c', 0.35), mix(c, '#5c2433', 0.62)), null, () => { g.moveTo(-wb, b); g.lineTo(-wa * 0.98, a); g.quadraticCurveTo(0, a + 5, wa * 0.98, a); g.lineTo(wb, b); g.quadraticCurveTo(0, b + 5, -wb, b); });
      stroke(g, 'rgba(110,40,34,0.42)', 0.8, () => { g.moveTo(-wa * 0.98, a); g.quadraticCurveTo(0, a + 5, wa * 0.98, a); });
      stroke(g, 'rgba(255,236,205,0.5)', 0.6, () => { g.moveTo(-wb * 0.94, b + 0.8); g.quadraticCurveTo(-wb * 0.3, b + 3.6, wb * 0.2, b + 3.2); });
    }
    oval(g, 0, y, w, w * 0.36, '#f9c79b', 'rgba(110,40,34,0.35)'); oval(g, -1.4, y - 0.3, w * 0.66, w * 0.2, '#ffdfb8');
    stroke(g, 'rgba(90,30,34,0.35)', 0.8, () => { for (let k = 0; k < 5; k++) { const x = -5 + R() * 13, yy = -4 - R() * H * 0.7; g.moveTo(x, yy); g.lineTo(x + R() - 0.5, yy + 3 + R() * 5); } });
    for (const [x, yy, r] of [[10.4, 4, 3.8], [-12.4, 3.4, 3], [4, 6.4, 2]]) { oval(g, x, yy, r, r * 0.7, '#b8583a', 'rgba(90,30,34,0.4)'); oval(g, x - r * 0.25, yy - r * 0.24, r * 0.6, r * 0.34, '#f0a878'); }
    tuft(g, R, -8, 6, 4);
  },
  lavarock(g, R, h, nb, on) {
    contact(g, 18, 2.5);
    const C = ['#8a8296', '#5d566c', '#423c52', '#2f2a3e', '#201c2e'];
    for (const [a, t] of [[[-14, 1, -11, -9, -3, -5, -1, 5, -8, 4.6], 1], [[-1, 5, -3, -5, 6, -8, 8, 4.4, 3, 6], 2], [[8, 4.4, 6, -8, 11.6, -10, 14, 0], 3], [[-11, -9, -6, -16.6, 1, -13, -3, -5], 0], [[-3, -5, 1, -13, 8.4, -16, 6, -8], 1], [[6, -8, 8.4, -16, 11.6, -10], 3], [[-6, -16.6, 2, -20, 8.4, -16, 1, -13], 0]]) shape(g, lin(g, a[0], -16, a[0] + 10, 6, C[t], C[Math.min(4, t + 1)]), null, () => pts(g, a));
    stroke(g, 'rgba(200,190,220,0.45)', 0.8, () => pts(g, [-11, -9, -6, -16.6, 2, -20, 8.4, -16]));
    // pores
    g.fillStyle = 'rgba(12,8,20,0.55)'; g.beginPath(); for (let k = 0; k < 26; k++) { const x = (R() - 0.5) * 20, y = -13 + R() * 16; if (y > -14 + Math.abs(x) * 0.6) el(g, x, y, 0.5 + R() * 0.6, 0.45); } g.fill();
    const crack = () => { pts(g, [-9, -5, -5, -1.6, -6, 2.6]); g.moveTo(-5, -1.6); g.lineTo(-2, 0); g.moveTo(3, -15); g.lineTo(2, -9); g.lineTo(6.4, -4.4); g.lineTo(4.6, 1); g.lineTo(6, 4); g.moveTo(6.4, -4.4); g.lineTo(10.4, -3); g.moveTo(-4, -13); g.lineTo(-1.4, -9.4); };
    if (on) { lampGlow(g, 0, -5, 22, '#ff7a2e', 0.5); stroke(g, 'rgba(255,90,20,0.55)', 4.4, crack); }
    stroke(g, on ? '#ff8a2a' : '#e85a1e', 2, crack); stroke(g, on ? '#fff0b0' : '#ffb35a', 0.9, crack);
    for (const [x, y, r] of [[-14.4, 4.6, 3.4], [11, 6.4, 2.6]]) { oval(g, x, y, r, r * 0.7, C[2], 'rgba(12,8,20,0.5)'); oval(g, x - r * 0.24, y - r * 0.2, r * 0.6, r * 0.34, C[0]); }
  },
  mushroom(g, R, h) {
    const sd = h > 0.5 ? 1 : -1;
    contact(g, 20, 2.5);
    const one = (x, y, s, C) => {
      shape(g, round(g, x, 6.6 * s, '#fffaf0', '#f3e4c8', '#c7ad8c'), INK, () => { g.moveTo(x - 4.6 * s, y - 15 * s); g.quadraticCurveTo(x - 7.6 * s, y - 2 * s, x - 6.4 * s, y + 0.6 * s); g.quadraticCurveTo(x, y + 3.4 * s, x + 6.4 * s, y + 0.6 * s); g.quadraticCurveTo(x + 7.6 * s, y - 2 * s, x + 4.6 * s, y - 15 * s); });
      stroke(g, 'rgba(160,130,95,0.45)', 0.6 * s, () => { for (let k = 0; k < 5; k++) { const q = -3.4 + k * 1.9; g.moveTo(x + q * s, y - 12 * s); g.quadraticCurveTo(x + q * 1.3 * s, y - 5 * s, x + q * 1.2 * s, y); } });
      // the ring, the gills, the cap
      shape(g, '#fff6e2', INK, () => { g.moveTo(x - 5.4 * s, y - 11 * s); g.quadraticCurveTo(x, y - 6.6 * s, x + 5.4 * s, y - 11 * s); g.quadraticCurveTo(x + 6.6 * s, y - 8.6 * s, x + 6 * s, y - 8 * s); g.quadraticCurveTo(x, y - 4 * s, x - 6 * s, y - 8 * s); g.quadraticCurveTo(x - 6.6 * s, y - 8.6 * s, x - 5.4 * s, y - 11 * s); });
      oval(g, x, y - 16 * s, 16.4 * s, 5.2 * s, '#e9cfa4', INK);
      stroke(g, 'rgba(150,105,65,0.5)', 0.6 * s, () => { for (let k = 0; k < 17; k++) { const a = (k / 16) * PI; g.moveTo(x + Math.cos(a) * 5 * s, y - 15.4 * s + Math.sin(a) * 1.4 * s); g.lineTo(x + Math.cos(a) * 15.4 * s, y - 16 * s + Math.sin(a) * 4.8 * s); } });
      const q = g.createRadialGradient(x - 6 * s, y - 27 * s, 1, x, y - 18 * s, 20 * s);
      q.addColorStop(0, C[0]); q.addColorStop(0.4, C[1]); q.addColorStop(1, C[2]);
      shape(g, q, INK, () => { g.moveTo(x - 17 * s, y - 16 * s); g.bezierCurveTo(x - 17 * s, y - 37 * s, x + 17 * s, y - 37 * s, x + 17 * s, y - 16 * s); g.quadraticCurveTo(x, y - 10.4 * s, x - 17 * s, y - 16 * s); });
      for (const [a, b, r] of [[-10.6, -20, 2.6], [-1, -27, 3.3], [9.6, -21.4, 2.7], [-1.6, -17.4, 2.3], [5.4, -16, 1.7], [-6.4, -25.6, 1.5], [12.6, -17, 1.4], [5.6, -26.4, 1.6]]) { oval(g, x + a * s + 0.3, y + b * s + 0.4, r * s, r * 0.76 * s, 'rgba(110,10,20,0.35)'); oval(g, x + a * s, y + b * s, r * s, r * 0.76 * s, '#fffaf0'); }
      stroke(g, 'rgba(255,255,255,0.6)', 1.3 * s, () => { g.moveTo(x - 13 * s, y - 24 * s); g.quadraticCurveTo(x - 10 * s, y - 29.4 * s, x - 5.6 * s, y - 31 * s); });
    };
    one(sd * 14, 1.6, 0.42, ['#ffb08a', '#f0552f', '#b32a1c']); one(-sd * 1, 0, 1, ['#ff9a86', '#e63329', '#a3151f']); one(-sd * 13, 5, 0.3, ['#ffb08a', '#f0552f', '#b32a1c']);
    tuft(g, R, sd * 9, 4.4, 4.4); tuft(g, R, -sd * 8, 5, 4);
  },
  bench(g, R) {
    contact(g, 21, 2);
    // cast iron sides with a scroll, slats of oiled wood
    const side = (u) => { const P = (v, z) => pt(u, v, z); stroke(g, '#23273f', 1.9, () => { const a = P(-0.11, 0), b = P(-0.09, 0.32), c = P(-0.15, 0.86), d = P(0.17, 0), e = P(0.16, 0.3), f = P(0.17, 0.56), q = P(-0.09, 0.56); g.moveTo(...a); g.quadraticCurveTo(b[0] + 2, (a[1] + b[1]) / 2, ...b); g.lineTo(...c); g.moveTo(...d); g.quadraticCurveTo(d[0] - 1.6, (d[1] + e[1]) / 2, ...e); g.lineTo(...b); g.moveTo(...q); g.quadraticCurveTo((q[0] + f[0]) / 2, f[1] - 3, ...f); g.lineTo(...e); }); };
    side(-0.3);
    for (let k = 0; k < 3; k++) { const z = 0.46 + k * 0.15, v = -0.1 - k * 0.018; box(g, -0.35, v - 0.012, 0.35, v + 0.014, z, z + 0.1, '#eec08a', k === 1 ? '#c98d52' : '#bf8449', '#8a5a34', 'rgba(70,36,20,0.45)'); }
    for (let k = 0; k < 4; k++) { const v = -0.06 + k * 0.068; box(g, -0.35, v, 0.35, v + 0.052, 0.29, 0.34, k % 2 ? '#dda566' : '#e5b176', '#b0743e', '#80502c', 'rgba(70,36,20,0.4)'); }
    side(0.3);
    for (const u of [-0.3, 0.3]) dot(g, pt(u, 0.17, 0.57), 1.1, '#4b5173');
    tuft(g, R, -15, 1.6, 3.4, 4);
  },
  picnic(g, R, h) {
    contact(g, 27, 2);
    const LEG = '#6b4427', S = ['#ecbd85', '#bd8149', '#895931'], ink = 'rgba(70,36,20,0.45)';
    const leg = (u0, v0, z0, u1, v1, z1) => { const a = pt(u0, v0, z0), b = pt(u1, v1, z1); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); };
    stroke(g, LEG, 1.9, () => { leg(-0.26, -0.32, 0, -0.26, -0.32, 0.2); leg(0.26, -0.32, 0, 0.26, -0.32, 0.2); });
    for (let k = 0; k < 2; k++) box(g, -0.36, -0.38 + k * 0.075, 0.36, -0.315 + k * 0.075, 0.2, 0.26, S[0], S[1], S[2], ink);
    stroke(g, LEG, 2, () => { for (const u of [-0.25, 0.25]) { leg(u, -0.14, 0, u, 0.12, 0.44); leg(u, 0.14, 0, u, -0.12, 0.44); leg(u, 0.32, 0, u, 0.32, 0.2); } });
    for (let k = 0; k < 4; k++) box(g, -0.38, -0.2 + k * 0.1, 0.38, -0.112 + k * 0.1, 0.44, 0.5, k % 2 ? '#e9b77c' : '#f0c48f', S[1], S[2], ink);
    // a chequered cloth hanging over the edge, with plates, cups and a cake
    const c1 = ['#e8394a', '#3b8ed0', '#2f9e6e', '#e8394a'][(h * 4) | 0], n = 4;
    flat(g, -0.18, -0.2, 0.18, 0.2, 0.505, '#fffaf0'); wallL(g, -0.18, 0.18, 0.2, 0.36, 0.505, '#efe6da');
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if ((a + b) & 1) flat(g, -0.18 + a * 0.09, -0.2 + b * 0.1, -0.09 + a * 0.09, -0.1 + b * 0.1, 0.505, c1);
    for (let a = 0; a < n; a++) if (a & 1) wallL(g, -0.18 + a * 0.09, -0.09 + a * 0.09, 0.2, 0.36, 0.505, shade(c1, -0.15));
    for (const [u, v] of [[-0.1, 0.08], [0.11, -0.1]]) { ell(g, u, v, 0.51, 0.06, '#ffffff', INK); ell(g, u, v, 0.53, 0.035, '#ffd98a'); }
    cyl(g, 0.27, 0.05, 0.5, 0.66, 0.035, '#8fd3f2', '#d9f3ff'); cyl(g, -0.28, -0.08, 0.5, 0.64, 0.05, '#f7c6d8', '#fff1f6'); dot(g, pt(-0.28, -0.08, 0.68), 1.1, '#e8394a');
    for (let k = 0; k < 2; k++) box(g, -0.36, 0.24 + k * 0.075, 0.36, 0.305 + k * 0.075, 0.2, 0.26, S[0], S[1], S[2], ink);
    // the parasol: eight panels, each shaded by how it faces the sun, with a frill
    const PC = [['#ef476f', '#fff4e0'], ['#3b8ed0', '#fff4e0'], ['#ffb52e', '#fff4e0'], ['#2fb59a', '#fff4e0']][(h * 4) | 0], zr = 1.62, r = 0.5, cx = 0, cy = -zr * 16, ay = -2.42 * 16;
    line(g, [0, -8], [0, -39], '#5a4a52', 2.4); line(g, [-0.4, -8], [-0.4, -39], '#f4efe6', 1.1);
    for (let pass = 0; pass < 2; pass++) for (let k = 0; k < 8; k++) {
      const p0 = (k / 8) * TAU + 0.3, p1 = p0 + TAU / 8, m = (p0 + p1) / 2; if ((Math.sin(m) >= 0) !== (pass === 1)) continue;
      const A = [cx + Math.cos(p0) * r * RX, cy + Math.sin(p0) * r * RY], B = [cx + Math.cos(p1) * r * RX, cy + Math.sin(p1) * r * RY], base = PC[k % 2], l = -Math.cos(m) * 0.6 - (pass ? 0 : 0.4);
      const col = l > 0 ? shade(base, l * 0.22) : mix(base, '#4a2a5a', -l * 0.42);
      shape(g, col, null, () => { g.moveTo(cx, ay); g.quadraticCurveTo((A[0] + cx) / 2 * 1.16, (A[1] + ay) / 2 - 2.6, A[0], A[1]); g.quadraticCurveTo((A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + 2.6, B[0], B[1]); g.quadraticCurveTo((B[0] + cx) / 2 * 1.16, (B[1] + ay) / 2 - 2.6, cx, ay); });
      if (pass) { stroke(g, INK, 0.7, () => { g.moveTo(cx, ay); g.quadraticCurveTo((A[0] + cx) / 2 * 1.16, (A[1] + ay) / 2 - 2.6, A[0], A[1]); }); for (let i = 0; i < 3; i++) { const q = (i + 0.5) / 3; oval(g, A[0] + (B[0] - A[0]) * q, A[1] + (B[1] - A[1]) * q + 1.6, 2, 1.7, i % 2 ? PC[1] : PC[0], null); } }
    }
    dot(g, [0, ay - 1], 1.9, '#ffd23f'); dot(g, [-0.5, ay - 1.6], 0.7, '#fff6c8');
  },
  bin(g) {
    contact(g, 9.6, 1.4);
    // a wooden litter bin with iron hoops and a little roof
    shape(g, round(g, 0, 6.6, '#7ccf8e', '#2f9e5b', '#176240'), INK, () => { g.moveTo(-6.4, -13.6); g.lineTo(-5.4, -0.8); g.quadraticCurveTo(0, 2.6, 5.4, -0.8); g.lineTo(6.4, -13.6); });
    stroke(g, 'rgba(12,56,36,0.55)', 0.7, () => { for (const q of [-0.66, -0.3, 0.1, 0.48, 0.8]) { g.moveTo(q * 6.3, -12.4 + (1 - q * q) * 2.4); g.lineTo(q * 5.4, -1 + (1 - q * q) * 2.2); } });
    for (const y of [-11.4, -3]) stroke(g, y < -5 ? '#d9b04a' : '#b98f34', 1.3, () => { const w = y < -5 ? 6.3 : 5.7; g.moveTo(-w, y); g.quadraticCurveTo(0, y + 4.8, w, y); });
    oval(g, 0, -13.6, 6.4, 2.6, '#14241d', INK);
    for (const x of [-5, 5]) line(g, [x, -13.4], [x, -18.4], '#3b405e', 1.3);
    shape(g, round(g, 0, 8, '#a6e0b2', '#3aa869', '#1c6b47'), INK, () => { g.moveTo(-7.8, -17.8); g.bezierCurveTo(-7, -24, 7, -24, 7.8, -17.8); g.quadraticCurveTo(0, -14.4, -7.8, -17.8); });
    dot(g, [0, -23], 1.3, '#e2b04a');
    rr(g, -2.7, -8.8, 5.4, 5, 1, '#f7fff9', null); shape(g, '#2f9e5b', null, () => pts(g, [0, -8, 1.8, -5.2, -1.8, -5.2]));
  },
  lamp(g, R, h, nb, on) {
    contact(g, 9, 1);
    ironPost(g, 28);
    // brackets, then the lantern: glass between iron ribs under a little roof
    stroke(g, '#2a2e48', 1.1, () => { g.moveTo(-1, -23); g.quadraticCurveTo(-5, -23, -4.6, -27); g.moveTo(1, -23); g.quadraticCurveTo(5, -23, 4.6, -27); });
    if (on) lampGlow(g, 0, -33.6, 19, '#ffd98a', 0.7);
    shape(g, on ? lin(g, 0, -38, 0, -28, '#fff9dc', '#ffe08a', '#ffbe52') : lin(g, -4, 0, 5, 0, '#fffbe8', '#ffeeb0', '#e8c878'), INK2, () => pts(g, [-3.4, -28.4, 3.4, -28.4, 5, -37.4, -5, -37.4]));
    stroke(g, '#2a2e48', 0.8, () => { g.moveTo(-1.2, -28.4); g.lineTo(-1.8, -37.4); g.moveTo(1.4, -28.4); g.lineTo(2, -37.4); });
    if (!on) stroke(g, 'rgba(255,255,255,0.9)', 0.9, () => { g.moveTo(-3.3, -31); g.lineTo(-3.9, -35.4); });
    shape(g, round(g, 0, 6.6, '#7078a2', '#3b405e', '#20243a'), INK, () => { g.moveTo(-6.6, -37); g.quadraticCurveTo(-3, -39, -1.4, -43); g.lineTo(1.4, -43); g.quadraticCurveTo(3, -39, 6.6, -37); g.quadraticCurveTo(0, -35.4, -6.6, -37); });
    shape(g, '#2a2e48', null, () => pts(g, [-4, -28.8, 4, -28.8, 2.4, -26.6, -2.4, -26.6]));
    dot(g, [0, -44], 1.5, '#e2b04a'); dot(g, [-0.4, -44.5], 0.6, '#fff3c4');
    // two baskets of flowers
    if (h > 0.5) for (const x of [-6.4, 6.4]) {
      stroke(g, '#2a2e48', 0.9, () => { g.moveTo(0, -19.6); g.quadraticCurveTo(x * 0.6, -21.4, x, -19); });
      foliage(g, R, [[x, -15, 3.2]], OAK[1], { leaf: 1, rag: 0.4 });
      for (let k = 0; k < 7; k++) { const a = R() * TAU, q = R() * 3; bloom(g, x + Math.cos(a) * q, -15.2 + Math.sin(a) * q, 1.25, ['#ff5f8f', '#ffffff', '#c98cff'][k % 3], '#ffd23f'); }
    }
  },
  lantern(g, R, h, nb, on) {
    const A = h < 0.5 ? '#e8394a' : '#f58a24', B = h < 0.25 || h >= 0.75 ? '#e8394a' : '#ffb52e';
    contact(g, 9, 1);
    rr(g, -3.6, -4.4, 7.2, 5.8, 1.4, round(g, 0, 3.6, '#8b8697', '#66617a', '#3f3b55'), INK);
    g.fillStyle = round(g, 0, 1.7, '#b8784a', '#8a5130', '#51301f'); g.fillRect(-1.6, -40, 3.2, 36);
    shape(g, lin(g, 0, -38.6, 0, -35, '#c98654', '#6b3f26'), INK, () => { g.moveTo(-14, -39.4); g.quadraticCurveTo(0, -35.6, 14, -39.4); g.lineTo(13, -36.6); g.quadraticCurveTo(0, -33, -13, -36.6); });
    shape(g, round(g, 0, 5, '#5b6a8c', '#39466a', '#222b48'), INK, () => { g.moveTo(-5.6, -39.4); g.quadraticCurveTo(-1.4, -41, 0, -45); g.quadraticCurveTo(1.4, -41, 5.6, -39.4); g.quadraticCurveTo(0, -37.4, -5.6, -39.4); });
    for (let k = 0; k < 2; k++) {
      const x = k ? 9.8 : -9.8, c = k ? B : A, y = -26;
      if (on) lampGlow(g, x, y, 15, '#ffb35a', 0.62);
      line(g, [x, -36.4], [x, -32], '#2a2e48', 0.9);
      shape(g, on ? lin(g, 0, y - 6, 0, y + 6, shade(c, 0.35), '#fff0b8', shade(c, 0.3)) : round(g, x, 6.4, shade(c, 0.36), c, shade(c, -0.36)), INK, () => { g.moveTo(x - 3, y - 5.8); g.bezierCurveTo(x - 8, y - 4, x - 8, y + 4, x - 3, y + 5.8); g.lineTo(x + 3, y + 5.8); g.bezierCurveTo(x + 8, y + 4, x + 8, y - 4, x + 3, y - 5.8); });
      stroke(g, on ? 'rgba(190,70,30,0.55)' : 'rgba(90,16,30,0.4)', 0.6, () => { for (const q of [-3.4, -1.2, 1.2, 3.4]) { g.moveTo(x + q * 0.6, y - 5.6); g.quadraticCurveTo(x + q * 1.9, y, x + q * 0.6, y + 5.6); } });
      rr(g, x - 3.1, y - 7.2, 6.2, 1.9, 0.6, '#3a2a30'); rr(g, x - 3.1, y + 5.3, 6.2, 1.9, 0.6, '#3a2a30'); rr(g, x - 2.6, y - 7, 2, 0.8, 0.3, '#e2b04a');
      stroke(g, '#ffce54', 0.9, () => { g.moveTo(x, y + 7); g.lineTo(x, y + 12); g.moveTo(x - 0.9, y + 8.6); g.lineTo(x - 1.1, y + 11.4); g.moveTo(x + 0.9, y + 8.6); g.lineTo(x + 1.1, y + 11.4); });
    }
  },
  torch(g) {
    contact(g, 8, 1);
    g.fillStyle = round(g, 0, 1.9, '#e3bb7c', '#b07c42', '#6b4526'); g.fillRect(-1.7, -25, 3.4, 26);
    for (const y of [-6, -13, -20]) { stroke(g, '#5d3a1e', 1.1, () => { g.moveTo(-2, y); g.lineTo(2, y); }); stroke(g, '#f0d49c', 0.5, () => { g.moveTo(-1.7, y - 0.9); g.lineTo(1, y - 0.9); }); }
    stroke(g, '#dcc089', 1.2, () => { g.moveTo(-2.2, -16.6); g.lineTo(2.2, -15.4); g.moveTo(-2.2, -15.2); g.lineTo(2.2, -16.8); });
    shape(g, round(g, 0, 5.6, '#a88a78', '#5d4a44', '#30242a'), INK, () => { g.moveTo(-5.4, -31); g.quadraticCurveTo(-4.6, -25, -2.2, -24); g.lineTo(2.2, -24); g.quadraticCurveTo(4.6, -25, 5.4, -31); });
    stroke(g, '#e2b04a', 1.2, () => { g.moveTo(-4.6, -28); g.quadraticCurveTo(0, -26.4, 4.6, -28); });
    oval(g, 0, -31, 5.4, 1.9, '#3a2320', INK);
  },
  neon(g, R, h, nb, on) {
    contact(g, 16, 1.5);
    for (const x of [-10.4, 10.4]) { g.fillStyle = round(g, x, 1.4, '#8087ad', '#3f4463', '#22263d'); g.fillRect(x - 1.3, -24, 2.6, 24.6); rr(g, x - 2.6, -2.4, 5.2, 3.4, 1, '#2a2e48'); }
    stroke(g, '#2f3350', 1.1, () => { g.moveTo(-10, -22); g.lineTo(10, -6); g.moveTo(10, -22); g.lineTo(-10, -6); });
    rr(g, -15.4, -46, 30.8, 23.6, 4, lin(g, -15, -46, 15, -22, '#3d4168', '#22253f', '#15172b'), INK2);
    rr(g, -13.8, -44.4, 27.6, 20.4, 3, on ? '#241a44' : '#2a2d4a');
    if (on) lampGlow(g, 0, -34, 26, '#ff5fae', 0.55);
    const tube = (col, w, fn) => { if (on) { stroke(g, rgba(col, 0.35), w * 3.6, fn); stroke(g, col, w * 1.7, fn); stroke(g, '#ffffff', w * 0.7, fn); } else { stroke(g, shade(col, -0.35), w * 1.6, fn); stroke(g, shade(col, 0.2), w, fn); } };
    tube('#4fd8ff', 1.1, () => { g.moveTo(9.2, -34.2); g.arc(0, -34.2, 9.2, 0, TAU); });
    tube('#ff5fae', 1.2, () => { for (let k = 0; k <= 10; k++) { const a = -PI / 2 + (k * PI) / 5, r = k % 2 ? 2.8 : 6.4; if (k) g.lineTo(Math.cos(a) * r, -34.2 + Math.sin(a) * r); else g.moveTo(0, -40.6); } });
    tube('#ffd23f', 0.9, () => { for (const s of [-1, 1]) { g.moveTo(s * 12.2, -41); g.lineTo(s * 12.2, -36.4); g.moveTo(s * 12.2, -32); g.lineTo(s * 12.2, -27.4); } });
    for (let k = 0; k < 6; k++) dot(g, [-12.6 + k * 5, -46.4], 1, on ? '#fff3b8' : '#e8d9a0');
  },
  statue(g, R) {
    contact(g, 17, 2);
    box(g, -0.25, -0.25, 0.25, 0.25, 0, 0.13, '#f1ede4', '#d3ccc1', '#a29da3'); box(g, -0.21, -0.21, 0.21, 0.21, 0.13, 0.24, '#fbf8f0', '#dfd9ce', '#aea9ad');
    box(g, -0.155, -0.155, 0.155, 0.155, 0.24, 0.9, '#f1ede4', '#d9d3c8', '#a39ea5'); box(g, -0.19, -0.19, 0.19, 0.19, 0.9, 1, '#fffdf6', '#e6e0d5', '#b4afb3');
    wallL(g, -0.1, 0.1, 0.155, 0.42, 0.7, '#c9962e', 'rgba(80,50,20,0.5)'); wallL(g, -0.08, 0.08, 0.156, 0.45, 0.67, '#f0c75c');
    // a gilded dancer with one arm to the sky, holding a star
    const by = -16, G0 = '#fff0b0', G1 = '#f0be42', G2 = '#a8701c';
    stroke(g, G2, 3, () => { g.moveTo(-1.4, by); g.quadraticCurveTo(-2.4, by - 5, -0.6, by - 9); g.moveTo(1.4, by - 1); g.quadraticCurveTo(4.6, by - 4, 1.6, by - 9); });
    stroke(g, G1, 1.8, () => { g.moveTo(-1.8, by); g.quadraticCurveTo(-2.8, by - 5, -1, by - 9); });
    stroke(g, G1, 2.2, () => { g.moveTo(-3, by - 16.4); g.quadraticCurveTo(-7.4, by - 15, -8, by - 10.6); }); stroke(g, '#d39a2c', 2.2, () => { g.moveTo(3, by - 17); g.quadraticCurveTo(7, by - 19, 8.4, by - 25); });
    shape(g, round(g, 0, 6.4, G0, G1, G2), INK, () => { g.moveTo(-3.2, by - 17.6); g.quadraticCurveTo(-3, by - 13, -2.2, by - 11.6); g.quadraticCurveTo(-7, by - 7, -7.6, by - 4.6); g.quadraticCurveTo(-4, by - 5.4, -2, by - 3.8); g.quadraticCurveTo(1, by - 5.4, 3.2, by - 4); g.quadraticCurveTo(5, by - 5.6, 7.4, by - 5.6); g.quadraticCurveTo(6, by - 9, 2.4, by - 11.6); g.quadraticCurveTo(3.2, by - 14, 3.2, by - 17.6); g.quadraticCurveTo(0, by - 19, -3.2, by - 17.6); });
    stroke(g, 'rgba(120,74,16,0.5)', 0.7, () => { g.moveTo(-1.4, by - 11); g.quadraticCurveTo(-4, by - 7.6, -4.4, by - 5.4); g.moveTo(1, by - 11); g.quadraticCurveTo(2.6, by - 8, 2.8, by - 5); });
    const q = g.createRadialGradient(-1.4, by - 23, 0.4, 0, by - 21.6, 4); q.addColorStop(0, '#fffbe0'); q.addColorStop(0.5, G1); q.addColorStop(1, G2); oval(g, 0, by - 21.6, 3.3, 3.6, q, true); oval(g, 2, by - 25, 1.9, 1.7, '#d39a2c', true);
    shape(g, '#fff6c8', '#b9852a', () => { for (let k = 0; k < 10; k++) { const a = -PI / 2 + (k * PI) / 5, r = k % 2 ? 1.8 : 4; const x = 9 + Math.cos(a) * r, y = by - 29 + Math.sin(a) * r; if (k) g.lineTo(x, y); else g.moveTo(x, y); } });
  },
  snowman(g, R) {
    contact(g, 18, 2.5);
    const ball = (y, r) => { const q = g.createRadialGradient(-r * 0.4, y - r * 0.5, r * 0.1, 0, y, r * 1.05); q.addColorStop(0, '#ffffff'); q.addColorStop(0.55, '#f1f7ff'); q.addColorStop(0.85, '#c3d6ee'); q.addColorStop(1, '#a3bbdc'); oval(g, 0, y, r, r * 0.96, q, 'rgba(80,100,150,0.35)'); };
    oval(g, 0, 1, 15, 5.4, '#e6f0fb'); oval(g, -2, 0.2, 11, 3.6, '#ffffff');
    const arm = (s, y) => stroke(g, '#6b4a30', 1.5, () => { g.moveTo(s * 5, -21); g.quadraticCurveTo(s * 9, -23, s * 14, y); g.moveTo(s * 11.4, y + 1.8); g.lineTo(s * 12, y - 2.4); g.moveTo(s * 12.6, y + 0.8); g.lineTo(s * 16, y + 1.4); });
    arm(-1, -28); arm(1, -26);
    ball(-8.6, 10.2); ball(-21.6, 7.4); ball(-32, 5.8);
    shape(g, '#c81f3c', INK, () => { g.moveTo(-6, -28.8); g.quadraticCurveTo(0, -25.4, 6, -28.8); g.lineTo(6, -26); g.quadraticCurveTo(0, -22.4, -6, -26); });
    shape(g, lin(g, 2, 0, 7, 0, '#ff5f72', '#c81f3c'), INK, () => pts(g, [2.6, -25.6, 6.2, -26, 7.6, -17.6, 4, -17]));
    stroke(g, '#fff4e0', 0.9, () => { g.moveTo(3, -23); g.lineTo(6.6, -23.6); g.moveTo(3.4, -20.4); g.lineTo(7, -21); g.moveTo(-4, -26.4); g.lineTo(-4, -24.4); g.moveTo(-1, -25.4); g.lineTo(-1, -23.4); });
    for (const y of [-21.4, -17.6, -10.4, -6]) { oval(g, -0.6, y, 1.2, 1.2, '#2b2d42'); oval(g, -0.9, y - 0.4, 0.4, 0.4, '#9aa4c4'); }
    for (const x of [-2.4, 1.8]) { oval(g, x, -33.4, 1, 1.2, '#232540'); oval(g, x - 0.3, -33.8, 0.35, 0.35, '#ffffff'); }
    stroke(g, '#3b3550', 0.8, () => { g.moveTo(-2.6, -29.8); g.quadraticCurveTo(-0.4, -28, 2, -29.8); }); oval(g, -3.8, -31.2, 1.2, 0.8, 'rgba(255,130,150,0.5)'); oval(g, 3.4, -31.2, 1.2, 0.8, 'rgba(255,130,150,0.5)');
    shape(g, lin(g, 0, -33, 0, -30, '#ffb35a', '#e06a1a'), INK, () => { g.moveTo(-0.6, -32.8); g.quadraticCurveTo(4, -32.6, 7.4, -30.6); g.quadraticCurveTo(3, -30, -0.6, -30.6); });
    oval(g, 0, -37, 7.4, 2.4, '#2a2e48', INK); shape(g, round(g, 0, 4.6, '#6a7098', '#333855', '#1d2036'), INK, () => { g.moveTo(-4.2, -37.2); g.lineTo(-4.6, -45); g.quadraticCurveTo(0, -47, 4.6, -45); g.lineTo(4.2, -37.2); g.quadraticCurveTo(0, -35.4, -4.2, -37.2); });
    shape(g, '#e8394a', null, () => { g.moveTo(-4.3, -39.8); g.quadraticCurveTo(0, -38, 4.3, -39.8); g.lineTo(4.2, -37.4); g.quadraticCurveTo(0, -35.6, -4.2, -37.4); }); oval(g, 3, -39.6, 1.2, 1.2, '#3aa85f'); oval(g, 4.4, -40.4, 1, 1, '#5cc97c');
  },
  tiki(g, R, h) {
    contact(g, 14, 2);
    const face = (y, H, lit, mid, dark, k) => {
      shape(g, round(g, 0, 7.4, lit, mid, dark), INK2, () => { g.moveTo(-6.6, y); g.quadraticCurveTo(-7.8, y - H / 2, -6.4, y - H); g.quadraticCurveTo(0, y - H + 2.4, 6.4, y - H); g.quadraticCurveTo(7.8, y - H / 2, 6.6, y); g.quadraticCurveTo(0, y + 2.8, -6.6, y); });
      stroke(g, 'rgba(70,34,16,0.35)', 0.6, () => { for (let i = 0; i < 6; i++) { const x = -5 + R() * 10, a = y - H + 2 + R() * (H - 5); g.moveTo(x, a); g.lineTo(x + 0.2, a + 2.4); } });
      shape(g, dark, null, () => { g.moveTo(-6.2, y - H * 0.8); g.quadraticCurveTo(-3, y - H * 0.98, 0, y - H * 0.72); g.quadraticCurveTo(3, y - H * 0.98, 6.2, y - H * 0.8); g.quadraticCurveTo(3, y - H * 0.8, 0, y - H * 0.58); g.quadraticCurveTo(-3, y - H * 0.8, -6.2, y - H * 0.8); });
      for (const x of [-3.2, 3]) { oval(g, x, y - H * 0.58, 2.2, 1.7, '#fff3d0', INK2); oval(g, x, y - H * 0.56, 1, 1.1, '#2b1a2c'); oval(g, x - 0.4, y - H * 0.6, 0.35, 0.35, '#ffffff'); }
      shape(g, lit, INK, () => { g.moveTo(-1.1, y - H * 0.56); g.lineTo(-1.9, y - H * 0.32); g.quadraticCurveTo(0, y - H * 0.24, 1.9, y - H * 0.32); g.lineTo(1.1, y - H * 0.56); });
      rr(g, -4.8, y - H * 0.27, 9.6, 3.1, 1.4, k === 1 ? '#c81f3c' : '#3a1624', INK2);
      g.fillStyle = '#fff3d0'; for (let i = 0; i < 5; i++) g.fillRect(-3.9 + i * 1.65, y - H * 0.27 + 0.3, 1.1, k === 1 ? 2.4 : 1.1);
    };
    face(1, 13.4, '#d9a066', '#a8713f', '#63391f', 0); face(-11.8, 12.4, '#f0b877', '#c98a4e', '#7d4a28', 1); face(-23.6, 12.4, '#d9a066', '#a8713f', '#63391f', 0);
    for (const s of [-1, 1]) shape(g, s < 0 ? '#e0a865' : '#8a5530', INK2, () => { g.moveTo(s * 6.4, -21); g.quadraticCurveTo(s * 13, -22, s * 14, -27.4); g.quadraticCurveTo(s * 14, -20, s * 11, -17.6); g.quadraticCurveTo(s * 8, -15.6, s * 6.4, -16.4); });
    for (let k = 0; k < 7; k++) { const a = PI * 1.05 + (k / 6) * PI * 0.9; frond(g, 0, -35, a, 11 + (k % 2) * 3, 8, 3, 3.6, k % 2 ? ['#1d7a45', '#4fb562', '#7fcf74'] : ['#2a9150', '#86d36a', '#c2ea8c'], 8); }
    for (const [x, c] of [[-4, '#ff5f8f'], [0, '#ffd23f'], [4, '#ff5f8f']]) bloom(g, x, -35.4 + Math.abs(x) * 0.1, 2, c, '#fff3c4');
  },
  tank(g, R) {
    contact(g, 21, 2.5);
    const leg = (x, y, w, c) => stroke(g, c, w, () => { g.moveTo(x, y); g.lineTo(x * 0.84, y - 15); });
    leg(-10.6, -1, 1.8, '#2a2e48'); leg(10.6, -1, 1.8, '#2a2e48');
    stroke(g, '#3b405e', 1, () => { g.moveTo(-10, -4); g.lineTo(4.4, -11); g.moveTo(10, -4); g.lineTo(-4, -11); g.moveTo(-9.6, -9); g.lineTo(9.6, -9); });
    leg(-4.4, 4.4, 2.2, '#4b5173'); leg(5, 4, 2.2, '#3b405e');
    const r = 12, y0 = -15, y1 = -34.6;
    shape(g, round(g, 0, r, '#d59a63', '#a8693c', '#5f3522'), INK2, () => { g.moveTo(-r, y1); g.lineTo(-r + 0.5, y0); g.bezierCurveTo(-r, y0 + 7.6, r, y0 + 7.6, r - 0.5, y0); g.lineTo(r, y1); });
    stroke(g, 'rgba(66,32,20,0.5)', 0.7, () => { for (let k = 1; k < 11; k++) { const a = PI - (k / 11) * PI; g.moveTo(Math.cos(a) * r, y1 + Math.sin(a) * 5.6); g.lineTo(Math.cos(a) * (r - 0.4), y0 + Math.sin(a) * 5.6); } });
    for (const y of [y0 - 2, y0 - 8, y1 + 6]) { stroke(g, '#2a2e48', 1.4, () => { g.moveTo(-r, y); g.bezierCurveTo(-r, y + 7.6, r, y + 7.6, r, y); }); stroke(g, 'rgba(200,206,235,0.6)', 0.5, () => { g.moveTo(-r * 0.92, y + 1.6); g.quadraticCurveTo(-r * 0.6, y + 4.4, -r * 0.1, y + 5); }); }
    shape(g, round(g, 0, r + 1.6, '#9aa6c6', '#5b6688', '#333b5c'), INK2, () => { g.moveTo(-r - 1.6, y1); g.lineTo(0, y1 - 12); g.lineTo(r + 1.6, y1); g.bezierCurveTo(r + 1.4, y1 + 8, -r - 1.4, y1 + 8, -r - 1.6, y1); });
    stroke(g, 'rgba(30,34,60,0.4)', 0.7, () => { for (let k = 1; k < 7; k++) { const a = PI - (k / 7) * PI; g.moveTo(0, y1 - 12); g.lineTo(Math.cos(a) * (r + 1.5), y1 + Math.sin(a) * 6); } });
    dot(g, [0, y1 - 12.6], 1.7, '#e2b04a');
    stroke(g, '#8a92b4', 0.9, () => { g.moveTo(7.4, y0 + 6); g.lineTo(7.4, y1 + 5); g.moveTo(10, y0 + 4.4); g.lineTo(10, y1 + 3.6); for (let k = 0; k < 6; k++) { g.moveTo(7.4, y0 + 4 - k * 3.4); g.lineTo(10, y0 + 2.6 - k * 3.4); } });
  },
  fence(g, R, h, nb) {
    // White picket fence. On its own it is a corner along the two back edges of the tile, so rows join up both ways.
    // If the caller says which neighbours are fences too (nb: 1 = towards -x, 2 = +x, 4 = -y, 8 = +y), it runs
    // through the middle of the tile to just those instead.
    const run = (side, a, b, f, m0) => {
      const P = (m, z) => (side ? pt(f, m, z) : pt(m, f, z)), lit = side ? '#d9d8e4' : '#fffdf6', dk = side ? '#a9a8c0' : '#d6d0c8';
      for (let k = 0; k < 2; k++) { const z = 0.2 + k * 0.3, p = P(a, z), q = P(b, z); line(g, p, q, 'rgba(60,48,80,0.55)', 2.8); line(g, p, q, dk, 1.9); line(g, [p[0], p[1] - 0.5], [q[0], q[1] - 0.5], lit, 0.7); }
      for (let m = m0; m < b - 0.05; m += 0.2) {
        const c = P(m, 0);
        shape(g, lin(g, c[0] - 1.7, 0, c[0] + 1.7, 0, lit, lit, dk), 'rgba(60,48,80,0.45)', () => pts(g, [c[0] - 1.6, c[1], c[0] - 1.6, c[1] - 9.8, c[0], c[1] - 12, c[0] + 1.6, c[1] - 9.8, c[0] + 1.6, c[1]]));
      }
      for (let m = m0 + 0.1; m < b - 0.05; m += 0.4) { const c = P(m, 0); tuft(g, R, c[0], c[1] + 1, 3, 4); }
    };
    const post = (u, v) => { const c = pt(u, v, 0); g.fillStyle = 'rgba(60,48,80,0.5)'; g.fillRect(c[0] - 2.7, c[1] - 13.6, 5.4, 14.8); g.fillStyle = lin(g, c[0] - 2.2, 0, c[0] + 2.2, 0, '#fffdf6', '#f1ece4', '#b6b2c4'); g.fillRect(c[0] - 2.2, c[1] - 13.2, 4.4, 14); oval(g, c[0], c[1] - 14.8, 2.5, 2.4, lin(g, c[0] - 2, 0, c[0] + 2, 0, '#ffffff', '#c6c2d2'), 'rgba(60,48,80,0.5)'); };
    if (nb === undefined) { run(0, -0.46, 0.54, -0.46, -0.26); run(1, -0.46, 0.54, -0.46, -0.26); post(-0.46, -0.46); return; }
    // a fence with nothing beside it across its line runs straight through, from edge to edge
    const m = nb & 12 ? (nb & 3 ? nb : 12) : 3;
    if (m === 3 || m === 12) { run(m === 3 ? 0 : 1, -0.5, 0.5, 0, -0.4); return; }
    if (m & 1) run(0, -0.5, 0, 0, -0.4);
    if (m & 4) run(1, -0.5, 0, 0, -0.4);
    post(0, 0);
    if (m & 2) run(0, 0, 0.5, 0, 0.2);
    if (m & 8) run(1, 0, 0.5, 0, 0.2);
  },
  gazebo(g, R, h, nb, on) {
    contact(g, 33, 3, 0, 0.36);
    cyl(g, 0, 0, 0, 0.14, 0.46, round(g, 0, 21, STONE[0], STONE[1], STONE[2]), '#f4efe4'); cyl(g, 0, 0, 0.14, 0.24, 0.41, round(g, 0, 19, '#fbf8f0', '#dcd5c8', '#aaa4a8'), '#dcb27c');
    stroke(g, 'rgba(110,64,30,0.35)', 0.7, () => { for (let k = -3; k <= 3; k++) { const y = -3.8 + k * 2.4, w = Math.sqrt(Math.max(0, 1 - (k * 2.4 / 9.3) ** 2)) * 18; g.moveTo(-w, y); g.lineTo(w, y); } });
    if (on) lampGlow(g, 0, -17, 24, '#ffd98a', 0.55);
    const px = (k) => Math.cos((k * PI) / 3) * 0.375 * RX, py = (k, z) => Math.sin((k * PI) / 3) * 0.375 * RY - z * 16;
    const posts = (a) => { for (const k of a) { const x = px(k), y0 = py(k, 0.24), y1 = py(k, 1.5); g.fillStyle = 'rgba(60,48,80,0.55)'; g.fillRect(x - 1.9, y1, 3.8, y0 - y1 + 0.6); g.fillStyle = lin(g, x - 1.5, 0, x + 1.5, 0, '#ffffff', '#f4efe6', '#b9b4c4'); g.fillRect(x - 1.4, y1, 2.8, y0 - y1); rr(g, x - 2.2, y0 - 2.4, 4.4, 2.6, 0.5, '#efe9de', INK); } };
    const rail = (a, b) => { for (let k = a; k < b; k++) { for (const z of [0.36, 0.66]) line(g, [px(k), py(k, z)], [px(k + 1), py(k + 1, z)], z > 0.5 ? '#ffffff' : '#e3ddd4', 1.5); stroke(g, '#efe9de', 0.7, () => { for (let i = 1; i < 6; i++) { const q = i / 6, x = px(k) + (px(k + 1) - px(k)) * q; g.moveTo(x, py(k, 0.36) + (py(k + 1, 0.36) - py(k, 0.36)) * q); g.lineTo(x, py(k, 0.66) + (py(k + 1, 0.66) - py(k, 0.66)) * q); } }); } };
    const arch = (a, b) => { for (let k = a; k < b; k++) stroke(g, '#ffffff', 1.1, () => { g.moveTo(px(k), py(k, 1.2)); g.quadraticCurveTo(px(k), py(k, 1.46), px(k) + (px(k + 1) - px(k)) * 0.25, py(k, 1.48) + (py(k + 1, 1.48) - py(k, 1.48)) * 0.25); g.moveTo(px(k + 1), py(k + 1, 1.2)); g.quadraticCurveTo(px(k + 1), py(k + 1, 1.46), px(k) + (px(k + 1) - px(k)) * 0.75, py(k, 1.48) + (py(k + 1, 1.48) - py(k, 1.48)) * 0.75); }); };
    rail(3, 6); posts([4, 5]); arch(3, 6);
    oval(g, 0, -5, 5, 2.4, '#ffffff', INK); line(g, [0, -5], [0, -1.6], '#c9c2b6', 1.4);
    posts([0, 3]); rail(0, 1); rail(2, 3); posts([1, 2]); arch(0, 3);
    // the roof: six curved copper panels with a swag of flags under it
    const C = ['#7fe0cc', '#3fbfac', '#238f8a', '#14656c'], ax = 0, ay = -42.6, rx = 0.54 * RX, ry = 0.54 * RY, y0 = -23.4;
    for (let pass = 0; pass < 2; pass++) for (let k = 0; k < 6; k++) {
      const p0 = (k / 6) * TAU, p1 = p0 + TAU / 6, m = (p0 + p1) / 2; if ((Math.sin(m) > 0) !== (pass === 1)) continue;
      const A = [Math.cos(p0) * rx, y0 + Math.sin(p0) * ry], B = [Math.cos(p1) * rx, y0 + Math.sin(p1) * ry], t = !pass ? 3 : m < 1.2 ? 2 : m < 2 ? 1 : 0;
      const edge = (Q) => [Q[0] * 0.34, (Q[1] - ay) * 0.52 + ay];
      const eA = edge(A), eB = edge(B);
      shape(g, lin(g, (A[0] + B[0]) / 2, y0 + 8, 0, ay, C[t], shade(C[t], 0.16)), INK, () => { g.moveTo(ax, ay); g.quadraticCurveTo(...eA, ...A); g.lineTo(...B); g.quadraticCurveTo(...eB, ax, ay); });
      if (pass) for (let i = 1; i < 5; i++) { const q = i / 5; stroke(g, 'rgba(8,60,70,0.25)', 0.7, () => { const a = [A[0] * q * (0.6 + 0.4 * q), ay + (A[1] - ay) * (q * 0.9 + 0.1 * q)], b = [B[0] * q * (0.6 + 0.4 * q), ay + (B[1] - ay) * q]; g.moveTo(...a); g.lineTo(...b); }); }
    }
    const FL = ['#ef476f', '#ffd23f', '#ffffff', '#3b8ed0'];
    for (let k = 0; k < 14; k++) { const a = ((k + 0.5) / 14) * PI, x = Math.cos(a) * rx * 0.93, y = y0 + Math.sin(a) * ry * 0.93 + 1.2; shape(g, FL[k % 4], null, () => pts(g, [x - 1.5, y, x + 1.5, y, x, y + 3.2])); }
    dot(g, [0, ay - 1.6], 2.1, '#e2b04a'); dot(g, [-0.6, ay - 2.3], 0.8, '#fff3c4');
  },
  fountain(g, R) {
    contact(g, 36, 2, 0, 0.34);
    const ink = 'rgba(70,60,90,0.45)';
    // the basin: a round wall with panels, a broad rim, water with light on the bottom
    shape(g, round(g, 0, 26, '#fbf6ea', '#d9d2c4', '#99939f'), ink, () => { g.moveTo(-26, -4.4); g.lineTo(-25, 1.4); g.bezierCurveTo(-24, 17, 24, 17, 25, 1.4); g.lineTo(26, -4.4); });
    stroke(g, 'rgba(90,80,105,0.32)', 0.7, () => { for (let k = 1; k < 10; k++) { const a = PI - (k / 10) * PI; g.moveTo(Math.cos(a) * 25.4, -2 + Math.sin(a) * 12.4); g.lineTo(Math.cos(a) * 25, 1.6 + Math.sin(a) * 11.8); } });
    oval(g, 0, -4.4, 26.4, 13, lin(g, -26, -10, 26, 4, '#ffffff', '#ece5d8', '#c2bcc0'), ink); oval(g, 0, -4, 22, 10.6, '#8f8a9c'); oval(g, 0, -3.2, 21.4, 10, lin(g, 0, -13, 0, 7, '#1c84bd', '#3fb3df', '#8fe0f2'));
    stroke(g, 'rgba(225,250,255,0.55)', 0.8, () => { for (let k = 0; k < 11; k++) { const a = R() * TAU, q = 0.45 + R() * 0.45, x = Math.cos(a) * 20 * q, y = -3 + Math.sin(a) * 9 * q; g.moveTo(x - 2.6, y); g.quadraticCurveTo(x, y - 1.4, x + 2.6, y); } });
    // the stem and the upper bowl
    shape(g, round(g, 0, 5.4, '#ffffff', '#ded7ca', '#99939f'), ink, () => { g.moveTo(-5.4, -3); g.quadraticCurveTo(-2.4, -5, -2.4, -10); g.quadraticCurveTo(-2.6, -15, -4.4, -17); g.lineTo(4.4, -17); g.quadraticCurveTo(2.6, -15, 2.4, -10); g.quadraticCurveTo(2.4, -5, 5.4, -3); g.quadraticCurveTo(0, -0.6, -5.4, -3); });
    shape(g, round(g, 0, 11, '#ffffff', '#dfd8cb', '#99939f'), ink, () => { g.moveTo(-11, -20); g.bezierCurveTo(-9, -12.6, 9, -12.6, 11, -20); });
    oval(g, 0, -20, 11, 4.6, '#f7f2e8', ink); oval(g, 0, -19.8, 9, 3.5, '#3fa9d9'); oval(g, -1, -20.2, 6, 2, '#8fdcf2');
    shape(g, round(g, 0, 2.6, '#ffffff', '#ded7ca', '#99939f'), ink, () => { g.moveTo(-2.2, -20); g.quadraticCurveTo(-1, -23, -1.6, -26); g.lineTo(1.6, -26); g.quadraticCurveTo(1, -23, 2.2, -20); });
  },
  flag(g, R) {
    contact(g, 10, 1);
    cyl(g, 0, 0, 0, 0.12, 0.15, round(g, 0, 7, STONE[0], STONE[1], STONE[2]), '#f7f2e8'); cyl(g, 0, 0, 0.12, 0.26, 0.09, round(g, 0, 4, '#ffffff', '#ded7ca', '#99939f'), '#f7f2e8');
    g.fillStyle = 'rgba(50,46,80,0.55)'; g.fillRect(-1.7, -47, 3.4, 43.6); g.fillStyle = round(g, 0, 1.4, '#ffffff', '#e2e4ee', '#8d92ae'); g.fillRect(-1.3, -47, 2.6, 43.2);
    dot(g, [0, -48.6], 2.7, '#8d6420'); dot(g, [0, -48.7], 2.3, '#f0be42'); dot(g, [-0.7, -49.4], 0.8, '#fff6d0');
    for (let k = 0; k < 6; k++) bloom(g, Math.cos(k * 1.05 + 0.4) * 8.4, Math.sin(k * 1.05 + 0.4) * 4.2 + 1, 1.7, k % 2 ? '#ff5f8f' : '#ffffff', '#ffd23f', 5, k);
  },
  clock(g, R, h, nb, on) {
    contact(g, 10, 1.4);
    ironPost(g, 27, 3);
    stroke(g, '#2a2e48', 1.4, () => { for (const s of [-1, 1]) { g.moveTo(s * 1.4, -20); g.bezierCurveTo(s * 7, -20, s * 8, -26, s * 4.6, -26.4); g.bezierCurveTo(s * 2.6, -26.4, s * 3, -23.4, s * 4.6, -23.8); } });
    shape(g, round(g, 0, 6, '#7078a2', '#3b405e', '#20243a'), INK, () => { g.moveTo(-5.6, -45); g.quadraticCurveTo(-1.6, -46.6, 0, -52); g.quadraticCurveTo(1.6, -46.6, 5.6, -45); });
    dot(g, [0, -52.4], 1.6, '#e2b04a');
    if (on) lampGlow(g, 0, -36, 19, '#ffe6a8', 0.6);
    const c = [0, -36]; dot(g, c, 10.6, '#20243a'); dot(g, c, 10, '#454a6c'); dot(g, c, 8.7, '#a8701c'); dot(g, [-0.3, -36.3], 8.3, '#f0c75c'); dot(g, c, 7.3, on ? '#fff3c4' : '#fffcf2');
    stroke(g, '#3b405e', 0.8, () => { for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, q = k % 3 ? 6 : 5.2; g.moveTo(Math.sin(a) * q, -36 - Math.cos(a) * q); g.lineTo(Math.sin(a) * 6.7, -36 - Math.cos(a) * 6.7); } });
  },
  windmill(g, R, h, nb, on) {
    contact(g, 21, 3);
    const w0 = 13.4, w1 = 8;
    shape(g, round(g, 0, w0, '#fffaf0', '#efe0c6', '#b99c86'), INK, () => { g.moveTo(-w1, -30); g.lineTo(-w0, -1); g.bezierCurveTo(-w0, 8, w0, 8, w0, -1); g.lineTo(w1, -30); g.quadraticCurveTo(0, -26, -w1, -30); });
    // bricks showing through the plaster, a stone foot
    for (let k = 0; k < 13; k++) { const y = -26 + R() * 24, q = w1 + (w0 - w1) * ((y + 30) / 30), x = (R() - 0.5) * q * 1.5; rr(g, x, y, 3, 1.4, 0.3, R() > 0.5 ? 'rgba(200,120,80,0.55)' : 'rgba(170,95,65,0.45)'); }
    shape(g, round(g, 0, w0 + 0.6, '#c9c3c4', '#98929e', '#5f5b72'), INK, () => { g.moveTo(-w0 + 0.3, -3.4); g.lineTo(-w0 - 0.4, -0.4); g.bezierCurveTo(-w0, 9, w0, 9, w0 + 0.4, -0.4); g.lineTo(w0 - 0.3, -3.4); g.bezierCurveTo(w0 - 1, 4.6, -w0 + 1, 4.6, -w0 + 0.3, -3.4); });
    shape(g, lin(g, -9, 0, -3, 0, '#a8673c', '#6b3d22'), INK2, () => { g.moveTo(-9, 3.6); g.lineTo(-9, -4.4); g.quadraticCurveTo(-6, -9, -3, -4); g.lineTo(-3, 5.4); }); dot(g, [-4, 0], 0.7, '#f0be42');
    for (const [x, y] of [[-1.4, -14.4], [-4, -22.6], [5.6, -10]]) { rr(g, x - 2.2, y - 5, 4.4, 5.6, [2.2, 2.2, 0, 0], '#ffffff', INK); rr(g, x - 1.5, y - 4.3, 3, 4.6, [1.5, 1.5, 0, 0], on ? '#ffe08a' : '#4f7ea6'); stroke(g, '#ffffff', 0.6, () => { g.moveTo(x, y - 4.2); g.lineTo(x, y + 0.2); g.moveTo(x - 1.5, y - 2); g.lineTo(x + 1.5, y - 2); }); }
    shape(g, round(g, 0, 10, '#f2795a', '#cf4030', '#7f1f2a'), INK, () => { g.moveTo(-10, -29); g.quadraticCurveTo(-4, -34, 0, -44); g.quadraticCurveTo(4, -34, 10, -29); g.bezierCurveTo(8, -23.6, -8, -23.6, -10, -29); });
    stroke(g, 'rgba(90,16,26,0.35)', 0.7, () => { for (const q of [0.35, 0.6, 0.82]) { const y = -44 + q * 15, w = 10 * q * q + 1; g.moveTo(-w, y); g.quadraticCurveTo(0, y + 4 * q, w, y); } });
    dot(g, [0, -44.6], 1.6, '#e2b04a');
  },
};

// ---------- the parts that move ----------
const FLAGS = ['#ef476f', '#ffb52e', '#12b886', '#3b8ed0', '#9b5de5', '#f0702c'];
const MOVE = {
  flag(g, t, h) {
    const col = FLAGS[(h * 6) | 0] || FLAGS[0], P = (q, e) => { const w = Math.sin(t * 5 + h * 20 - q * 5.2) * 2.1 * q; return [1.4 + q * 23, -46 + e * 14 - q * 0.6 * 14 * (e - 0.5) * 0.35 + w + q * 1.6]; };
    // the cloth in strips, lighter where it swells towards the sun
    for (let k = 0; k < 6; k++) {
      const a = k / 6, b = (k + 1.06) / 6, l = Math.cos(t * 5 + h * 20 - (a + 0.08) * 5.2) * 0.3 * (0.3 + a);
      const c = l > 0 ? shade(col, l) : shade(col, l * 0.9);
      g.beginPath(); g.moveTo(...P(a, 0)); g.lineTo(...P(b, 0)); g.lineTo(...P(b, 1)); g.lineTo(...P(a, 1)); g.closePath(); g.fillStyle = c; g.fill();
      g.beginPath(); for (const e of [0.14, 0.72]) { g.moveTo(...P(a, e)); g.lineTo(...P(b, e)); g.lineTo(...P(b, e + 0.14)); g.lineTo(...P(a, e + 0.14)); g.closePath(); } g.fillStyle = l > 0 ? '#fff6dc' : '#e6d8c8'; g.fill();
    }
    g.beginPath(); g.moveTo(...P(0, 0)); for (let k = 1; k <= 6; k++) g.lineTo(...P(k / 6, 0)); for (let k = 6; k >= 0; k--) g.lineTo(...P(k / 6, 1)); g.closePath(); g.strokeStyle = INK; g.lineWidth = 0.9; g.stroke();
  },
  torch(g, t, h) {
    const a = Math.sin(t * 11 + h * 30), b = Math.sin(t * 17 + h * 11), on = night > 0.3;
    const fl = (w, y, c, k) => { g.fillStyle = c; g.beginPath(); g.moveTo(-w, -31.4); g.bezierCurveTo(-w * 1.5 + a * k, -31.4 + y * 0.45, -w * 0.3 + b * k, -31.4 + y * 0.6, a * 1.6 * k, -31.4 + y - b); g.bezierCurveTo(w * 0.5 + a * k, -31.4 + y * 0.62, w * 1.6 + b * k * 0.5, -31.4 + y * 0.4, w, -31.4); g.quadraticCurveTo(0, -29.6, -w, -31.4); g.fill(); };
    if (on) { g.fillStyle = 'rgba(255,150,50,0.22)'; g.beginPath(); g.arc(0, -36, 13 + a, 0, 6.3); g.fill(); }
    fl(4.6, -15, '#f2541b', 1); fl(3.6, -11.6, '#ff9a2a', 0.9); fl(2.3, -7.8, '#ffe07a', 0.7);
    for (let k = 0; k < 3; k++) { const p = (t * 0.9 + k * 0.37 + h) % 1; g.fillStyle = `rgba(255,${170 + k * 25},70,${(1 - p) * 0.9})`; g.fillRect(Math.sin(k * 4 + p * 6) * 3.4 - 0.5, -40 - p * 13, 1.1, 1.1); }
  },
  clock(g, t) {
    // the hands go round with the time: the long one once a minute
    const m = 1.05 + t * 0.105, q = 5.25 + t * 0.00875;
    g.lineCap = 'round'; g.strokeStyle = '#20243a'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(0, -36); g.lineTo(Math.sin(m) * 5.7, -36 - Math.cos(m) * 5.7); g.moveTo(0, -36); g.lineTo(Math.sin(q) * 3.8, -36 - Math.cos(q) * 3.8); g.stroke();
    dot(g, [0, -36], 1.2, '#ef476f');
  },
  windmill(g, t, h) {
    const hx = -1, hy = -30.6, th = t * 0.8 + h * 6;
    for (let pass = 0; pass < 2; pass++) {
      g.beginPath();
      for (let k = 0; k < 4; k++) {
        const a = th + (k * PI) / 2, x = Math.cos(a), y = Math.sin(a), P = (r, s) => [hx + x * r - y * s, hy + y * r + x * s];
        if (!pass) { const c = [P(4.6, 0.4), P(17.4, 0.4), P(17.4, 5.4), P(4.6, 4.6)]; g.moveTo(...c[0]); for (let i = 1; i < 4; i++) g.lineTo(...c[i]); g.closePath(); }
        else { g.moveTo(hx, hy); g.lineTo(...P(18, 0)); for (const r of [7.8, 11, 14.2, 17.4]) { g.moveTo(...P(r, 0)); g.lineTo(...P(r, 5)); } g.moveTo(...P(5, 2.7)); g.lineTo(...P(17.4, 2.9)); }
      }
      if (!pass) { g.fillStyle = 'rgba(255,248,232,0.94)'; g.fill(); g.strokeStyle = INK2; g.lineWidth = 0.9; g.stroke(); } else { g.strokeStyle = '#7a4a2a'; g.lineWidth = 0.9; g.stroke(); }
    }
    dot(g, [hx, hy], 2.7, '#4a2c1a'); dot(g, [hx - 0.5, hy - 0.6], 1.1, '#e2b04a');
  },
  fountain(g, t) {
    const drop = (n, r, ry, y0, top, y1, w, col, ph) => {
      g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath();
      for (let k = 0; k < n; k++) { const a = (k / n) * TAU + ph, x = Math.cos(a), y = Math.sin(a); g.moveTo(x * r * 0.1, y0); g.quadraticCurveTo(x * r * 0.62, top + y * ry * 0.4, x * r, y1 + y * ry); }
      g.stroke();
    };
    // rings on the water, sheets falling from the bowl, the jets, and the drops that run along them
    for (let k = 0; k < 2; k++) { const p = (t * 0.55 + k * 0.5) % 1; g.strokeStyle = `rgba(255,255,255,${0.65 * (1 - p)})`; g.lineWidth = 1; g.beginPath(); g.ellipse(0, -3.2, 9 + p * 12, 4.2 + p * 5.6, 0, 0, 6.3); g.stroke(); }
    g.strokeStyle = 'rgba(200,240,255,0.5)'; g.lineWidth = 1.2; g.beginPath();
    for (let k = 0; k < 9; k++) { const a = (k / 8) * PI, x = Math.cos(a), y = Math.sin(a); g.moveTo(x * 10.6, -19.6 + y * 4.2); g.quadraticCurveTo(x * 12.4, -17 + y * 5, x * 13, -4 + y * 6); }
    g.stroke();
    drop(8, 17, 7.6, -26, -42, -3.6, 1.7, 'rgba(190,236,255,0.55)', 0.2); drop(8, 17, 7.6, -26, -42, -3.6, 0.7, 'rgba(255,255,255,0.95)', 0.2);
    drop(6, 7, 3, -26, -46, -20, 1.1, 'rgba(255,255,255,0.8)', 0.6);
    g.fillStyle = '#ffffff'; g.beginPath();
    for (let k = 0; k < 16; k++) { const a = ((k % 8) / 8) * TAU + 0.2, p = (t * 0.9 + k * 0.37) % 1, q = 1 - p, x = 2 * q * p * 0.62 * 17 + p * p * 17, y = q * q * -26 + 2 * q * p * (-42 + Math.sin(a) * 3) + p * p * (-3.6 + Math.sin(a) * 7.6); el(g, Math.cos(a) * x, y, 0.9, 1.1); }
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.2, p = (t * 2.2 + k * 0.31) % 1; el(g, Math.cos(a) * 17 + (k % 2 ? 1 : -1) * p * 2.4, -4 + Math.sin(a) * 7.6 - Math.sin(p * PI) * 3, 0.7 * (1 - p) + 0.2, 0.6); }
    g.fill();
    dot(g, [0, -27 - Math.abs(Math.sin(t * 7)) * 1.4], 2.1, '#f2fcff');
  },
};

/** Which kinds have a part that moves, by scenery code. */
export const MOVES = SCENERY.map((d) => !!d && !!MOVE[d.id]);
function begin(ctx, cx, cy, t) { const o = [ox, oy]; ctx.save(); ctx.translate(cx, cy); setOrigin(0, 0); setTime(t); return o; }
function end(ctx, o) { setOrigin(o[0], o[1]); ctx.restore(); }
/** The still part of a piece of scenery. s = pixels per world unit it is painted for; outline leaves out marks on the ground. */
export function paintScenery(ctx, code, cx, cy, hsh, nb, s = 2, outline = false) {
  const d = SCENERY[code];
  if (!d) return;
  const o = begin(ctx, cx, cy, 0);
  det = s; bare = outline;
  STILL[d.id](ctx, rng(code * 97 + ((hsh * 4) | 0) * 13 + 5), hsh, nb, night > 0.3);
  bare = false;
  end(ctx, o);
}
/** The moving part, if it has one. */
export function moveScenery(ctx, code, cx, cy, t, hsh) {
  const f = SCENERY[code] && MOVE[SCENERY[code].id];
  if (!f) return;
  const o = begin(ctx, cx, cy, t);
  f(ctx, t, hsh);
  end(ctx, o);
}
/** The whole thing in one go (menus, the building preview). */
export function drawScenery(ctx, code, cx, cy, t, hsh, nb) { paintScenery(ctx, code, cx, cy, hsh || 0, nb); moveScenery(ctx, code, cx, cy, t || 0, hsh || 0); }

// ---------- thumbnails for the build menu ----------
// How big each is shown, and how far below the middle of the picture it stands, where the usual does not fit.
const THUMB = { bush: [42, 9], flowers: [50, 3], tulips: [56, 4], rock: [42, 8], lavarock: [42, 8], fern: [44, 9], hedge: [62, 5], bench: [46, 8], bin: [36, 12], planter: [38, 13], fence: [56, 8], picnic: [62, 18], fountain: [66, 16], gazebo: [66, 20], cherry: [58, 21], clock: [62, 26], flag: [60, 24], neon: [58, 23], windmill: [60, 21] };
export function thumbScenery(ctx, code, w, h) {
  const [size, foot] = THUMB[SCENERY[code].id] || [58, 23], s = Math.min(w, h) / size;
  ctx.save(); ctx.translate(w / 2, h / 2); ctx.scale(s, s);
  drawScenery(ctx, code, 0, foot, 0.4, 0.62);
  ctx.restore();
}
