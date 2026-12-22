// The stalls: every kind has a little building of its own under its sign. Building and sign are painted once and kept
// (still in draw.js); only what moves is drawn every frame.
import { X, Y, T, setTime, night, rich, INK, INK2, PI, TAU, K, SHADE, RX, RY, pt, poly, box, ell, cyl, line, dot, ring, ball, bulge, gloss, clothShade, sheen, tint, bulb, lamps, glow, quad, spots, star, tent, wedges, onFlat, onL, onR, still, stillAt } from './draw.js';
import { shade, lin, rad, within, blocks, boards, checks, shingles, windowAt, doorAt } from './kit.js';
import { head } from './people.js';

const S = 0.4, ZT = 1.52, H = ZT / K; // half width, height in levels, height in tiles
/** wall: how the walls are painted; roof: awning, lid, shingles or cart; a, b: the stall's colours. */
const LOOKS = {
  burger: { a: '#e8553f', b: '#fff8ea', wall: 'diner', roof: 'awning' },
  pizza: { a: '#2f9e58', b: '#fff8ea', c: '#e8493f', wall: 'brick', roof: 'awning' },
  drinks: { a: '#3b8ed0', b: '#fff8ea', wall: 'boards', roof: 'awning' },
  icecream: { a: '#ff85b3', b: '#fff8ea', c: '#8fe0cf', wall: 'tiles', roof: 'awning' },
  candy: { a: '#25bdb0', b: '#fff8ea', wall: 'candy', roof: 'awning' },
  popcorn: { a: '#e63e5c', b: '#fff8ea', wall: 'cart', roof: 'cart' },
  coffee: { a: '#8a5a3c', b: '#ffeed2', wall: 'planks', roof: 'awning' },
  toilet: { a: '#5b7fb0', b: '#fff8ea', wall: 'bath', roof: 'shingles' },
  firstaid: { a: '#12b886', b: '#ffffff', wall: 'aid', roof: 'shingles' },
  gift: { a: '#9b5de5', b: '#ffd23f', wall: 'wrap', roof: 'lid' },
  hats: { a: '#3aa85f', b: '#ffd23f', wall: 'hats', roof: 'awning' },
};

// ---------- walls ----------
const WALL = {
  diner(g, L) {
    g.fillStyle = lin(g, 0, 0, 0, H, '#fffaf0', '#f8ead2'); g.fillRect(-S, 0, 2 * S, H);
    g.fillStyle = L.a; g.fillRect(-S, H - 0.19, 2 * S, 0.19); checks(g, -S, H - 0.135, S, H, 0.0667, '#ffffff', '#2b2d42');
    g.fillStyle = '#dfe7f1'; g.fillRect(-S, H - 0.155, 2 * S, 0.02); g.fillStyle = '#ffffff'; g.fillRect(-S, H - 0.155, 2 * S, 0.007);
  },
  brick(g) { blocks(g, -S, 0, S, H, 0.133, 0.0625, ['#cf6b48', '#c25c3d', '#dc7d58', '#b9533a'], '#f0d9c0', 4, 0.012); },
  boards(g, L) { boards(g, -S, 0, S, H, 0.1, [shade(L.a, 0.66), shade(L.a, 0.74), shade(L.a, 0.58)], 6, true, 2); g.fillStyle = L.a; g.fillRect(-S, H - 0.13, 2 * S, 0.13); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 0.022; g.beginPath(); for (let k = 0; k <= 32; k++) { const x = -S + k * 0.025, y = H - 0.065 + Math.sin(k * PI / 4) * 0.02; if (k) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); },
  tiles(g, L) { blocks(g, -S, 0, S, H, 0.08, 0.0804, ['#fff3f7', '#ffe3ee', '#ffffff'], '#f3bfd3', 5, 0.008, 0); within(g, -S, H - 0.161, S, H, () => blocks(g, -S, H - 0.161, S, H, 0.08, 0.0804, [L.a, '#ff9cc2', L.c], '#ffffff', 8, 0.008, 0)); },
  candy(g, L) { g.fillStyle = '#fff6fb'; g.fillRect(-S, 0, 2 * S, H); g.fillStyle = shade(L.a, 0.62); for (let k = 0; k < 8; k += 2) g.fillRect(-S + k * 0.1, 0, 0.1, H); g.fillStyle = L.a; g.fillRect(-S, H - 0.12, 2 * S, 0.12); for (let k = 0; k < 8; k++) { g.fillStyle = ['#ef476f', '#ffd23f', '#9b5de5', '#ffffff'][k % 4]; g.beginPath(); g.arc(-S + 0.05 + k * 0.1, H - 0.06, 0.028, 0, TAU); g.fill(); } },
  planks(g, L) { boards(g, -S, 0, S, H, 0.09, ['#a5714c', '#96633f', '#b07d56', '#8c5a39'], 9, false, 0.5); g.fillStyle = shade(L.a, -0.3); g.fillRect(-S, H - 0.06, 2 * S, 0.06); },
  bath(g) { blocks(g, -S, 0, S, H, 0.1, 0.0703, ['#ffffff', '#eef5fb', '#f7fbff'], '#b9cbdc', 3, 0.009, 0); within(g, -S, H - 0.14, S, H, () => blocks(g, -S, H - 0.1406, S, H, 0.1, 0.0703, ['#4d8fd0', '#5b9edb', '#3f7fc0'], '#dbe8f4', 6, 0.009, 0)); },
  aid(g, L) { blocks(g, -S, 0, S, H, 0.2, 0.094, ['#ffffff', '#f6fbfa', '#eef7f4'], '#cfe0db', 3, 0.009); g.fillStyle = L.a; g.fillRect(-S, H - 0.1, 2 * S, 0.1); g.fillRect(-S, 0.12, 2 * S, 0.03); },
  wrap(g, L) {
    g.fillStyle = lin(g, 0, 0, 0, H, '#a970f0', L.a); g.fillRect(-S, 0, 2 * S, H);
    for (let j = 0; j < 7; j++) for (let k = 0; k < 6; k++) { const x = -S + 0.07 + k * 0.14 - (j % 2) * 0.07, y = 0.04 + j * 0.1; g.fillStyle = j % 2 ? '#c9a3ff' : '#ffe58a'; g.beginPath(); for (let q = 0; q < 10; q++) { const an = -PI / 2 + q * PI / 5, r = q % 2 ? 0.012 : 0.026; g.lineTo(x + Math.cos(an) * r, y + Math.sin(an) * r); } g.closePath(); g.fill(); }
  },
  hats(g, L) { boards(g, -S, 0, S, H, 0.1, ['#fdf3dc', '#f7e8c6', '#fff9ea'], 12, true, 2); g.fillStyle = L.a; g.fillRect(-S, H - 0.16, 2 * S, 0.16); g.fillStyle = L.b; for (let k = 0; k < 8; k++) { g.beginPath(); g.moveTo(-S + k * 0.1, H - 0.02); g.lineTo(-S + 0.05 + k * 0.1, H - 0.14); g.lineTo(-S + 0.1 + k * 0.1, H - 0.02); g.closePath(); g.fill(); } },
};
const both = (g, fn) => { onL(g, S, ZT, () => fn(0)); onR(g, S, ZT, () => fn(1)); };
/** Corner posts, the shade under the roof and near the ground, and the darker right-hand side. */
function finish(g, L, posts) {
  both(g, (r) => {
    if (posts) { g.fillStyle = posts; for (const x of [-S, S - 0.045]) g.fillRect(x, 0, 0.045, H); g.strokeStyle = 'rgba(40,24,60,0.35)'; g.lineWidth = 0.01; for (const x of [-S + 0.045, S - 0.045]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } }
    g.fillStyle = lin(g, 0, 0, 0, H, 'rgba(24,16,58,0.42)', 'rgba(24,16,58,0.05)', 'rgba(24,16,58,0)', 'rgba(24,16,58,0)', 'rgba(24,16,58,0.2)'); g.fillRect(-S, 0, 2 * S, H);
    if (r) { g.fillStyle = 'rgba(24,16,58,0.17)'; g.fillRect(-S, 0, 2 * S, H); }
  });
}

// ---------- what is for sale ----------
/** The window you are served through, seen from outside: a lit room with shelves, goods, and somebody in it. */
function hatch(g, o, L, r, sell) {
  const on = night > 0.3, x0 = -0.28, y0 = 0.125, w = 0.56, h = 0.32;
  g.fillStyle = shade(L.a, -0.18); g.beginPath(); g.roundRect(x0 - 0.035, y0 - 0.035, w + 0.07, h + 0.05, 0.02); g.fill(); g.strokeStyle = 'rgba(40,24,60,0.6)'; g.lineWidth = 0.016; g.stroke();
  g.fillStyle = on ? lin(g, 0, y0, 0, y0 + h, '#fff0b8', '#ffc65a') : lin(g, 0, y0, 0, y0 + h, '#4a3a5e', '#7b6079', '#8d6d78'); g.fillRect(x0, y0, w, h);
  within(g, x0, y0, x0 + w, y0 + h, () => {
    g.fillStyle = on ? '#c98a3f' : '#5b4560'; g.fillRect(x0, y0 + 0.13, w, 0.014);
    for (let k = 0; k < 7; k++) { g.fillStyle = sell[k % sell.length]; const x = x0 + 0.045 + k * 0.078; if (k % 2) g.fillRect(x - 0.02, y0 + 0.06, 0.04, 0.07); else { g.beginPath(); g.arc(x, y0 + 0.103, 0.027, 0, TAU); g.fill(); } }
    g.fillStyle = lin(g, 0, y0, 0, y0 + 0.09, 'rgba(24,16,58,0.45)', 'rgba(24,16,58,0)'); g.fillRect(x0, y0, w, 0.09);
  });
}
function seller(g, o, L) {
  const p = pt(-0.05, S, 0.54), k = (o.x || 0) % 4 + o.type.length;
  g.save(); g.beginPath(); g.moveTo(X(-0.28, S), Y(-0.28, S, 1.24)); g.lineTo(X(0.28, S), Y(0.28, S, 1.24)); g.lineTo(X(0.28, S), Y(0.28, S, 0.48)); g.lineTo(X(-0.28, S), Y(-0.28, S, 0.48)); g.closePath(); g.clip();
  g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(p[0] - 3.6, p[1] - 5.4, 7.2, 8, [2.6, 2.6, 0, 0]); g.fill(); g.strokeStyle = INK2; g.lineWidth = 0.8; g.stroke();
  g.fillStyle = L.a; g.fillRect(p[0] - 2, p[1] - 4, 4, 6); g.restore();
  head(g, [p[0], p[1] - 7.6], k, 2.9);
  g.fillStyle = L.a; g.beginPath(); g.moveTo(p[0] - 3, p[1] - 9); g.quadraticCurveTo(p[0], p[1] - 12.6, p[0] + 3, p[1] - 9); g.closePath(); g.fill(); g.strokeStyle = INK2; g.lineWidth = 0.7; g.stroke(); line(g, [p[0] - 3.8, p[1] - 8.7], [p[0] + 1.6, p[1] - 8.7], INK2, 1.1);
}
function counter(g, L, goods) {
  for (const s of [0, 1]) {
    const a = s ? [S, -0.33, S + 0.085, 0.33] : [-0.33, S, 0.33, S + 0.085];
    box(g, a[0], a[1], a[2], a[3], 0.45, 0.52, '#fffdf6', '#e9d9bd', '#d3c09f', INK2);
  }
  goods.forEach((c, k) => { const f = -0.24 + k * 0.16; for (const s of [0, 1]) { if ((k + s) % 2) continue; const p = s ? pt(S + 0.045, f, 0.55) : pt(f, S + 0.045, 0.55); g.fillStyle = c; g.beginPath(); g.roundRect(p[0] - 1.5, p[1] - 3, 3, 3.6, 0.9); g.fill(); g.strokeStyle = INK2; g.lineWidth = 0.6; g.stroke(); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(p[0] - 1, p[1] - 2.5, 0.7, 2.2); } });
}

// ---------- roofs ----------
/** A striped awning with a scalloped edge all round. */
function awning(g, cols) {
  const E = 0.52, R = 0.26, zE = 1.56, zR = 1.92, zV = 1.44, n = 8, f = R / E, sw = (2 * E) / n;
  poly(g, [pt(-E, -E, zE), pt(E, -E, zE), pt(R, -R, zR), pt(-R, -R, zR)], shade(cols[0], -0.3)); poly(g, [pt(-E, -E, zE), pt(-E, E, zE), pt(-R, R, zR), pt(-R, -R, zR)], shade(cols[0], -0.16));
  for (let side = 0; side < 2; side++) {
    const Q = side ? (m, z, k) => pt(k ? R : E, k ? m * f : m, z) : (m, z, k) => pt(k ? m * f : m, k ? R : E, z), dk = side ? -0.15 : 0.03;
    // the slope sags a little: bright above, darker towards the edge
    for (let k = 0; k < n; k++) {
      const a0 = -E + k * sw, a1 = a0 + sw, c = shade(cols[k % cols.length], dk), A = Q(a0, zE, 0), B = Q(a1, zE, 0), C = Q(a1, zR, 1), D = Q(a0, zR, 1), F = Q(a0, zV + 0.05, 0), G = Q(a1, zV + 0.05, 0), M = Q((a0 + a1) / 2, zV - 0.04, 0);
      g.beginPath(); g.moveTo(D[0], D[1]); g.lineTo(C[0], C[1]); g.lineTo(B[0], B[1]); g.lineTo(A[0], A[1]); g.closePath(); g.fillStyle = c; g.fill(); clothShade(g, 0, D[1], A[1] - D[1]);
      g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.lineTo(G[0], G[1]); g.quadraticCurveTo(M[0] + (G[0] - F[0]) * 0.3, M[1] + (G[1] - F[1]) * 0.3 + 1.2, M[0], M[1] + 0.6); g.quadraticCurveTo(M[0] - (G[0] - F[0]) * 0.3, M[1] - (G[1] - F[1]) * 0.3 + 1.2, F[0], F[1]); g.closePath(); g.fillStyle = shade(cols[k % cols.length], dk - 0.05); g.fill(); g.strokeStyle = 'rgba(40,28,64,0.45)'; g.lineWidth = 0.6; g.stroke();
    }
    const a = Q(-E, zE, 0), b = Q(E, zE, 0), c = Q(E, zR, 1), d = Q(-E, zR, 1);
    g.beginPath(); g.moveTo(d[0], d[1]); g.lineTo(c[0], c[1]); g.lineTo(b[0], b[1]); g.lineTo(a[0], a[1]); g.closePath(); g.strokeStyle = INK2; g.lineWidth = 1; g.stroke();
    line(g, [a[0], a[1] - 0.6], [b[0], b[1] - 0.6], 'rgba(255,255,250,0.45)', 0.9);
  }
  box(g, -R, -R, R, R, zR, zR + 0.07, shade(cols[0], 0.2), shade(cols[0], -0.05), shade(cols[0], -0.25), INK2);
  onFlat(g, zR + 0.07, () => { g.strokeStyle = 'rgba(255,255,250,0.35)'; g.lineWidth = 0.02; g.strokeRect(-R + 0.05, -R + 0.05, 2 * R - 0.1, 2 * R - 0.1); });
  return zR + 0.07;
}
/** A low roof of shingles with a flat top. */
function shingled(g, col) {
  const E = 0.53, R = 0.2, zE = 1.48, zR = 2.02, f = R / E;
  poly(g, [pt(-E, -E, zE), pt(E, -E, zE), pt(R, -R, zR), pt(-R, -R, zR)], shade(col, -0.34)); poly(g, [pt(-E, -E, zE), pt(-E, E, zE), pt(-R, R, zR), pt(-R, -R, zR)], shade(col, -0.2));
  for (let side = 0; side < 2; side++) {
    const Q = side ? (m, z, k) => pt(k ? R : E, k ? -m * f : -m, z) : (m, z, k) => pt(k ? m * f : m, k ? R : E, z), d = side ? -0.16 : 0.03, a = Q(-E, zE, 0), b = Q(E, zE, 0), c = Q(E, zR, 1), e = Q(-E, zR, 1);
    g.save(); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.lineTo(e[0], e[1]); g.closePath(); g.clip();
    // laid along the eave, up to the ridge
    const w = [b[0] - a[0], b[1] - a[1]], mid = [(e[0] + c[0] - a[0] - b[0]) / 2, (e[1] + c[1] - a[1] - b[1]) / 2];
    g.transform(w[0], w[1], -mid[0], -mid[1], a[0] + mid[0], a[1] + mid[1]); shingles(g, 0, 0, 1, 1.05, 0.125, 0.2, [shade(col, d), shade(col, d + 0.07), shade(col, d - 0.07)], side + 3); g.restore();
    poly(g, [a, b, c, e], null, INK2);
    line(g, [a[0], a[1] + 0.8], [b[0], b[1] + 0.8], INK2, 3.4); line(g, [a[0], a[1] + 0.8], [b[0], b[1] + 0.8], side ? '#dcd6e6' : '#ffffff', 2.2);
  }
  const p = pt(E, E, zE), q = pt(R, R, zR); line(g, p, q, INK2, 2.8); line(g, p, q, shade(col, 0.25), 1.7);
  box(g, -R, -R, R, R, zR - 0.02, zR + 0.08, '#ffffff', '#f0ecf5', '#d3ccdd', INK2);
  return zR + 0.08;
}
/** The lid of a present, with ribbon. */
function lid(g, L) {
  const E = 0.47, z0 = 1.42, z1 = 1.76;
  box(g, -E, -E, E, E, z0, z1, '#b583f5', '#9f66ea', '#7d46c7', INK2);
  onL(g, E, z1, () => { g.fillStyle = '#ffd23f'; g.fillRect(-0.075, 0, 0.15, 0.143); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(-0.06, 0, 0.03, 0.152); }); onR(g, E, z1, () => { g.fillStyle = '#d9a326'; g.fillRect(-0.075, 0, 0.15, 0.152); });
  onFlat(g, z1, () => { g.fillStyle = '#ffd23f'; g.fillRect(-0.075, -E, 0.15, 2 * E); g.fillRect(-E, -0.075, 2 * E, 0.15); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(-0.055, -E, 0.03, 2 * E); g.fillRect(-E, -0.055, 2 * E, 0.03); });
  return z1;
}

// ---------- the buildings ----------
const GOODS = {
  burger: ['#ffd23f', '#e8553f', '#ffd23f', '#e8553f'], pizza: ['#ef476f', '#ffd23f', '#3aa85f', '#fff4dc'], drinks: ['#5aa7e6', '#ff8a2e', '#06d6a0', '#ef476f'], icecream: ['#ff9cc2', '#fff4dc', '#8fe0cf', '#c98b5a'],
  candy: ['#ef476f', '#ffd23f', '#9b5de5', '#06d6a0'], coffee: ['#fff6e6', '#c98b5a', '#fff6e6', '#8a5a3c'], gift: ['#ffd23f', '#ef476f', '#5aa7e6', '#06d6a0'], hats: ['#9b5de5', '#ef476f', '#ffd23f', '#3b8ed0'],
};
function building(g, o, L) {
  const on = night > 0.3, type = o.type;
  // soft shade on the ground, then a plinth of stone
  for (let k = 0; k < 4; k++) ell(g, 0.06, -0.06, 0.01, 0.52 + k * 0.05, 'rgba(20,16,50,0.055)');
  box(g, -0.45, -0.45, 0.45, 0.45, 0, 0.09, '#e9e2ee', '#cbc2d6', '#aba1ba', INK2);
  if (L.wall === 'cart') return cart(g, L);
  box(g, -S, -S, S, S, 0.02, ZT, '#fff', '#fff', '#eee', INK2);
  both(g, () => WALL[L.wall](g, L));
  const posts = { boards: '#ffffff', planks: '#6b4229', hats: '#ffffff', aid: null, tiles: '#fffaf5' }[L.wall];
  finish(g, L, posts);
  if (type === 'toilet') {
    onL(g, S, ZT, () => { doorAt(g, -0.15, 0.16, 0.3, H - 0.175, '#3b8ed0', { n: 3 }); sign(g, 0, 0.31, 0); });
    onR(g, S, ZT, () => { doorAt(g, -0.15, 0.16, 0.3, H - 0.175, '#d6507a', { n: 3, left: true }); sign(g, 0, 0.31, 1); });
    onL(g, S, ZT, () => windowAt(g, 0.235, 0.2, 0.1, 0.11, { bars: 0, sill: 0, t: 0.016 }));
  } else if (type === 'firstaid') {
    onL(g, S, ZT, () => { doorAt(g, -0.3, 0.17, 0.27, H - 0.185, '#12b886', { n: 2 }); windowAt(g, 0.09, 0.2, 0.2, 0.19, { frame: '#ffffff', curtain: '#bff0df', t: 0.022 }); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(-0.165, 0.3, 0.07, 0, TAU); g.fill(); g.fillStyle = '#ef476f'; g.fillRect(-0.18, 0.25, 0.03, 0.1); g.fillRect(-0.215, 0.285, 0.1, 0.03); });
    onR(g, S, ZT, () => { windowAt(g, -0.26, 0.2, 0.2, 0.19, { frame: '#ffffff', curtain: '#bff0df', t: 0.022 }); windowAt(g, 0.06, 0.2, 0.2, 0.19, { frame: '#ffffff', curtain: '#bff0df', t: 0.022 }); });
  } else {
    if (type === 'gift') { onL(g, S, ZT, () => { g.fillStyle = L.b; g.fillRect(-0.075, 0, 0.15, H); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(-0.06, 0, 0.03, H); }); onR(g, S, ZT, () => { g.fillStyle = '#d9a326'; g.fillRect(-0.075, 0, 0.15, H); }); }
    if (type === 'candy') for (const [u, v] of [[-S, S], [S, S], [S, -S]]) { const p = pt(u, v, 0.1), q = pt(u, v, 1.5); line(g, p, q, INK2, 5); line(g, p, q, '#ffffff', 3.8); g.strokeStyle = '#ef476f'; g.lineWidth = 1.7; g.lineCap = 'butt'; g.beginPath(); for (let k = 0; k < 7; k++) { const y = p[1] - 2 - k * 3.1; g.moveTo(p[0] - 1.9, y); g.lineTo(p[0] + 1.9, y - 1.9); } g.stroke(); }
    both(g, (r) => hatch(g, o, L, r, GOODS[type]));
    if (type === 'pizza') {
      // the oven's mouth in the right-hand wall
      onR(g, S, ZT, () => { g.beginPath(); g.moveTo(-0.2, 0.445); g.lineTo(-0.2, 0.33); g.arc(0, 0.33, 0.2, PI, 0); g.lineTo(0.2, 0.445); g.closePath(); g.fillStyle = '#e8d3bb'; g.fill(); g.strokeStyle = INK2; g.lineWidth = 0.014; g.stroke(); g.beginPath(); g.moveTo(-0.145, 0.445); g.lineTo(-0.145, 0.34); g.arc(0, 0.34, 0.145, PI, 0); g.lineTo(0.145, 0.445); g.closePath(); g.fillStyle = rad(g, 0, 0.43, 0.24, '#fff0a0', '#ffb52e', '#e8541f', '#5a1a16'); g.fill(); g.fillStyle = '#4a2a20'; g.fillRect(-0.145, 0.43, 0.29, 0.02); });
    }
    seller(g, o, L);
    counter(g, L, GOODS[type]);
    if (type === 'coffee') onL(g, S + 0.01, 0.42, () => { g.fillStyle = '#6b4229'; g.fillRect(-0.36, -0.02, 0.2, 0.17); g.fillStyle = '#2f3b36'; g.fillRect(-0.345, -0.005, 0.17, 0.14); g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 0.01; g.beginPath(); for (const [y, w] of [[0.03, 0.12], [0.06, 0.09], [0.09, 0.11]]) { g.moveTo(-0.32, y); g.lineTo(-0.32 + w, y); } g.stroke(); });
  }
  if (on) both(g, () => { g.fillStyle = lin(g, 0, 0.3, 0, H, 'rgba(255,214,110,0.25)', 'rgba(255,214,110,0)'); g.fillRect(-S, 0.34, 2 * S, H - 0.34); });
  if (type === 'pizza') { const c = [-0.3, -0.3]; box(g, c[0] - 0.1, c[1] - 0.1, c[0] + 0.1, c[1] + 0.1, 1.5, 2.5, '#4a2a20', '#cf6b48', '#a94c33', INK2); onL(g, c[1] + 0.1, 2.5, () => blocks(g, c[0] - 0.1, 0, c[0] + 0.1, 0.44, 0.1, 0.055, ['#cf6b48', '#c25c3d', '#dc7d58'], '#f0d9c0', 2, 0.01)); box(g, c[0] - 0.13, c[1] - 0.13, c[0] + 0.13, c[1] + 0.13, 2.42, 2.54, '#5b3a30', '#e8d3bb', '#c9b096', INK2); }
  if (L.roof === 'shingles') shingled(g, type === 'toilet' ? '#4f78ad' : '#12a87a');
  else if (L.roof === 'lid') lid(g, L);
  else awning(g, L.c ? [L.a, L.b, L.c, L.b] : [L.a, L.b]);
  function sign(q, x, y, lady) { q.fillStyle = '#ffffff'; q.beginPath(); q.arc(x, y, 0.062, 0, TAU); q.fill(); q.strokeStyle = 'rgba(40,24,60,0.5)'; q.lineWidth = 0.01; q.stroke(); q.fillStyle = lady ? '#d6507a' : '#3b8ed0'; q.beginPath(); q.arc(x, y - 0.03, 0.014, 0, TAU); q.fill(); q.beginPath(); if (lady) { q.moveTo(x, y - 0.018); q.lineTo(x + 0.03, y + 0.022); q.lineTo(x - 0.03, y + 0.022); } else q.rect(x - 0.016, y - 0.014, 0.032, 0.034); q.closePath(); q.fill(); q.fillRect(x - 0.012, y + 0.02, 0.009, 0.026); q.fillRect(x + 0.004, y + 0.02, 0.009, 0.026); }
}
/** The popcorn cart: a red wagon on gold wheels with a glass case full of popcorn. */
function cart(g, L) {
  const on = night > 0.3, B = 0.36, wheel = (c, side) => {
    g.save(); g.transform(side ? -32 : 32, 16, 0, -16 * K, c[0], c[1]); const r = 0.185;
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = 'rgba(40,24,60,0.4)'; g.fill(); g.strokeStyle = '#3b2a4a'; g.lineWidth = 0.075; g.stroke(); g.strokeStyle = '#ffcf4a'; g.lineWidth = 0.05; g.stroke(); g.lineWidth = 0.022; g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * PI / 4 + 0.2; g.moveTo(0, 0); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); g.beginPath(); g.arc(0, 0, 0.045, 0, TAU); g.fillStyle = '#ef476f'; g.fill(); g.restore();
  };
  box(g, -B, -B, B, B, 0.28, 0.8, '#ffcf4a', '#e63e5c', '#b52a48', INK2);
  for (const [onW, d] of [[onL, 0], [onR, -0.2]]) onW(g, B, 0.8, () => { const h = 0.52 / K; g.fillStyle = shade('#ffcf4a', d); g.fillRect(-B, 0, 2 * B, 0.03); g.fillRect(-B, h - 0.03, 2 * B, 0.03); g.strokeStyle = shade('#ffcf4a', d); g.lineWidth = 0.014; g.beginPath(); g.roundRect(-B + 0.05, 0.055, 2 * B - 0.1, h - 0.11, 0.03); g.stroke(); g.fillStyle = shade('#fff8ea', d); g.font = '900 0.1px ui-rounded, system-ui, sans-serif'; for (const x of [-0.2, 0, 0.2]) { g.beginPath(); for (let q = 0; q < 10; q++) { const an = -PI / 2 + q * PI / 5, r = q % 2 ? 0.014 : 0.032; g.lineTo(x + Math.cos(an) * r, h / 2 + Math.sin(an) * r); } g.closePath(); g.fill(); } });
  wheel(pt(-0.18, B + 0.05, 0.3), 0); wheel(pt(0.2, B + 0.05, 0.3), 0); wheel(pt(B + 0.05, 0.0, 0.3), 1);
  // the glass case: its back, the popcorn, then the panes in front
  const G = 0.32, z0 = 0.8, z1 = 1.58;
  poly(g, [pt(-G, -G, z1), pt(-G, G, z1), pt(G, G, z1), pt(G, G, z0), pt(G, -G, z0), pt(G, -G, z1)], on ? '#ffdf8f' : '#c9e4f2');
  g.save(); g.beginPath(); const c = [pt(-G, G, z1), pt(G, G, z1), pt(G, -G, z1), pt(G, -G, z0), pt(G, G, z0), pt(-G, G, z0)]; c.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.clip();
  const a = [], b = [], y0 = Y(G, G, z0); let q = 7; const R = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
  for (let k = 0; k < 90; k++) { const x = (R() - 0.5) * 2, y = R(); a.push(x * 19, y0 - y * (17 - Math.abs(x) * 9) - Math.abs(x) * 9.5 + 1); if (k % 3 === 0) b.push(a[a.length - 2] - 0.6, a[a.length - 1] - 0.7); }
  spots(g, a, 2.5, '#dba94a'); spots(g, a.map((v, i) => v - (i % 2 ? 0.7 : 0.4)), 2, '#fff3c4'); spots(g, b, 0.9, '#ffffff'); g.restore();
  for (const [f, s] of [[0.3, 0], [0.16, 1]]) { const Q = s ? (m, z) => pt(G, -m, z) : (m, z) => pt(m, G, z); poly(g, [Q(-G, z1), Q(G, z1), Q(G, z0), Q(-G, z0)], `rgba(190,232,250,${f * 0.6})`); poly(g, [Q(-0.2, z1), Q(-0.04, z1), Q(-0.16, z0), Q(-0.28, z0)], 'rgba(255,255,255,0.4)'); }
  for (const [u, v] of [[-G, G], [G, G], [G, -G]]) { line(g, pt(u, v, z0), pt(u, v, z1), INK2, 3); line(g, pt(u, v, z0), pt(u, v, z1), '#ffcf4a', 1.8); }
  awning(g, [L.a, L.b]);
}

// ---------- signs ----------
// each is painted round 0, 0, about 24 wide and 24 high
const SIGN = {
  burger(g) {
    g.beginPath(); g.roundRect(-10.6, 2.6, 21.2, 5.4, [1.4, 1.4, 4.4, 4.4]); g.fillStyle = lin(g, 0, 2, 0, 8, '#f2b050', '#cf7f27'); g.fill(); g.strokeStyle = INK2; g.lineWidth = 1; g.stroke();
    g.beginPath(); g.roundRect(-11, -0.6, 22, 4, 2); g.fillStyle = lin(g, 0, -1, 0, 4, '#8f5733', '#5f3319'); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-10.6, -2); g.lineTo(10.6, -2); g.lineTo(8, 0.4); g.lineTo(5, -0.2); g.lineTo(2.4, 3); g.lineTo(-1.2, -0.2); g.lineTo(-6, 1.6); g.closePath(); g.fillStyle = '#ffcf33'; g.fill(); g.lineWidth = 0.7; g.stroke();
    g.beginPath(); g.moveTo(-11.6, -2.4); for (let k = 0; k < 8; k++) g.quadraticCurveTo(-10.2 + k * 2.9, k % 2 ? -4.4 : 0.6, -8.7 + k * 2.9, -2.4); g.lineTo(11, -4.8); g.lineTo(-11, -4.8); g.closePath(); g.fillStyle = '#6cc24a'; g.fill(); g.lineJoin = 'round'; g.stroke();
    g.fillStyle = '#e8432f'; g.beginPath(); g.roundRect(-9.6, -5.8, 19.2, 2.2, 1.1); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-10.8, -5.2); g.bezierCurveTo(-11, -16.4, 11, -16.4, 10.8, -5.2); g.closePath(); g.fillStyle = '#e89a35'; g.fill(); bulge(g, 0, -7, 11.4, 9); g.lineWidth = 1; g.strokeStyle = INK2; g.stroke();
    g.fillStyle = '#fff3cf'; for (const [x, y, r] of [[-5, -9.4, 0.5], [-1.4, -11.6, -0.2], [2.6, -9.6, 0.4], [5.6, -10.4, -0.5], [-7.6, -7.2, 0.2], [0.6, -7.6, 0], [7.6, -7.4, 0.6]]) { g.beginPath(); g.ellipse(x, y, 1.1, 0.65, r, 0, TAU); g.fill(); }
  },
  drinks(g) {
    g.lineCap = 'round'; for (const [c, w] of [[INK2, 3.4], ['#ffd23f', 2.2]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(1, -8); g.lineTo(3.4, -16); g.lineTo(8, -17.4); g.stroke(); }
    g.beginPath(); g.moveTo(-7.4, -8); g.lineTo(7.4, -8); g.lineTo(5.2, 9); g.lineTo(-5.2, 9); g.closePath(); g.fillStyle = '#ef476f'; g.fill(); gloss(g, 0, 7.4); g.strokeStyle = INK2; g.lineWidth = 1; g.stroke();
    g.save(); g.clip(); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-9, -1); g.quadraticCurveTo(-3, -4.4, 0, -1); g.quadraticCurveTo(3, 2.4, 9, -1.4); g.lineTo(9, 2.6); g.quadraticCurveTo(3, 6.4, 0, 3); g.quadraticCurveTo(-3, -0.4, -9, 3); g.closePath(); g.fill(); g.restore();
    g.beginPath(); g.roundRect(-8.4, -10.4, 16.8, 3.4, 1.6); g.fillStyle = '#fff8ea'; g.fill(); gloss(g, 0, 8.4, 0.7); g.stroke();
    spots(g, [-4.6, 5.4, 4.2, 6.2, 5, -4.4], 0.7, 'rgba(255,255,255,0.85)');
  },
  icecream(g) {
    g.beginPath(); g.moveTo(-6, -0.4); g.lineTo(6, -0.4); g.lineTo(0, 11.4); g.closePath(); g.fillStyle = lin(g, -6, 0, 6, 0, '#f6cb84', '#d9964a'); g.fill(); g.save(); g.clip(); g.strokeStyle = 'rgba(130,75,25,0.6)'; g.lineWidth = 0.8; g.beginPath(); for (let k = -4; k < 5; k++) { g.moveTo(k * 2.6, -1); g.lineTo(k * 2.6 + 7, 12); g.moveTo(k * 2.6, -1); g.lineTo(k * 2.6 - 7, 12); } g.stroke(); g.restore(); poly(g, [[-6, -0.4], [6, -0.4], [0, 11.4]], null, INK2);
    ball(g, [-3.2, -4.2], 5.2, '#ff85b3', INK2); ball(g, [3.4, -4.2], 5.2, '#fff1d0', INK2); ball(g, [0, -9.6], 5.2, '#7fd4f5', INK2);
    g.fillStyle = '#ff85b3'; g.beginPath(); g.moveTo(-7.6, -1.4); g.quadraticCurveTo(-6.6, 2.6, -5, 0); g.quadraticCurveTo(-3.6, 3.6, -1.6, 0.2); g.lineTo(-1.4, -2); g.closePath(); g.fill();
    g.fillStyle = '#6b3f22'; g.beginPath(); g.moveTo(-3.6, -13); g.quadraticCurveTo(0, -16.4, 3.6, -13); g.quadraticCurveTo(3.8, -10.6, 2.4, -11.4); g.quadraticCurveTo(1, -8.6, -0.6, -11); g.quadraticCurveTo(-3.6, -9, -3.6, -13); g.closePath(); g.fill(); dot(g, [-1.4, -13.4], 0.8, 'rgba(255,255,255,0.5)');
    ball(g, [1, -16], 2.1, '#ef2f4f', INK2); line(g, [1.4, -17.8], [3, -20], '#5a7a2a', 0.9);
  },
  toilet(g) {
    g.beginPath(); g.roundRect(-12, -8, 24, 16, 4.4); g.fillStyle = lin(g, 0, -8, 0, 8, '#5aa7e6', '#2f7cc0'); g.fill(); g.strokeStyle = INK2; g.lineWidth = 1; g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 1.2; g.beginPath(); g.roundRect(-10, -6, 20, 12, 3); g.stroke();
    g.fillStyle = '#ffffff'; g.font = '900 10.4px ui-rounded, "Segoe UI", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('WC', 0, 0.8);
  },
  candy(g) {
    g.beginPath(); g.moveTo(-2.8, 0); g.lineTo(2.8, 0); g.lineTo(0.4, 11.4); g.lineTo(-0.4, 11.4); g.closePath(); g.fillStyle = '#fff4dc'; g.fill(); g.strokeStyle = INK2; g.lineWidth = 0.9; g.stroke(); line(g, [-1.4, 2], [1.4, 3.6], '#ef476f', 1.1); line(g, [-1, 5], [1, 6.2], '#ef476f', 1.1);
    const P = [[-5.6, -3.6, 5], [5.4, -3.8, 5.2], [0, -1.6, 5.4], [-3.2, -9, 5.2], [3.8, -9.4, 5], [0.2, -12.4, 4.6]]; g.beginPath(); for (const [x, y, r] of P) { g.moveTo(x + r + 0.8, y); g.arc(x, y, r + 0.8, 0, TAU); } g.fillStyle = '#c2518e'; g.fill();
    for (const [x, y, r] of P) { dot(g, [x, y], r, '#ff8cc6'); } for (const [x, y, r] of P) { g.fillStyle = rad(g, x - r * 0.4, y - r * 0.5, r * 1.1, 'rgba(255,236,247,0.95)', 'rgba(255,190,224,0.7)', 'rgba(255,140,198,0)'); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    g.strokeStyle = 'rgba(220,80,150,0.5)'; g.lineWidth = 0.7; for (const [x, y, r, a] of [[-4, -4, 3, 0.4], [3.6, -5, 3.2, 2.4], [0, -9.6, 3.4, 1]]) { g.beginPath(); g.arc(x, y, r, a, a + 2.2); g.stroke(); }
  },
  coffee(g) {
    g.beginPath(); g.ellipse(0, 8, 11, 3.4, 0, 0, TAU); g.fillStyle = '#ffffff'; g.fill(); sheen(g, 0, 11); g.strokeStyle = INK2; g.lineWidth = 1; g.stroke();
    ring(g, [8, 1], 3.6, INK2, 3.8); ring(g, [8, 1], 3.6, '#fff6e6', 2.3);
    g.beginPath(); g.moveTo(-7.8, -4.6); g.lineTo(7.8, -4.6); g.quadraticCurveTo(7.4, 5, 4.6, 7.8); g.lineTo(-4.6, 7.8); g.quadraticCurveTo(-7.4, 5, -7.8, -4.6); g.closePath(); g.fillStyle = '#fff6e6'; g.fill(); gloss(g, 0, 7.8); g.stroke();
    g.save(); g.clip(); g.fillStyle = '#d98a4a'; g.fillRect(-8, -0.6, 16, 3.6); g.fillStyle = '#fff6e6'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(-6 + k * 3, 1.2, 0.8, 0, TAU); g.fill(); } g.restore();
    g.beginPath(); g.ellipse(0, -4.6, 7.8, 2.6, 0, 0, TAU); g.fillStyle = '#5a3218'; g.fill(); g.stroke(); g.beginPath(); g.ellipse(0, -4.4, 5, 1.5, 0, 0, TAU); g.fillStyle = '#e7bd8b'; g.fill(); g.beginPath(); g.moveTo(0, -3.4); g.bezierCurveTo(-3.4, -4.8, -1.4, -6, 0, -4.9); g.bezierCurveTo(1.4, -6, 3.4, -4.8, 0, -3.4); g.fillStyle = '#7a4522'; g.fill();
  },
  pizza(g) {
    g.beginPath(); g.moveTo(-10.8, -2.4); g.quadraticCurveTo(0, -9.6, 10.8, -2.4); g.lineTo(1.2, 11.6); g.quadraticCurveTo(0, 13, -1.2, 11.6); g.closePath(); g.fillStyle = lin(g, 0, -8, 0, 12, '#ffdc5a', '#ffb92e'); g.fill(); g.strokeStyle = INK2; g.lineWidth = 1; g.stroke();
    g.fillStyle = '#ffcf40'; g.beginPath(); g.moveTo(-6.4, 3.2); g.quadraticCurveTo(-6.2, 8.4, -4.6, 5.8); g.closePath(); g.fill();
    for (const [x, y, r] of [[-4.6, -1.8, 2.9], [4, -2.2, 2.9], [0.2, 4.4, 2.7]]) { ball(g, [x, y], r, '#d8372c', INK2); spots(g, [x - 0.8, y + 0.8, x + 1, y - 0.2], 0.45, 'rgba(255,220,200,0.7)'); }
    g.fillStyle = '#3aa85f'; for (const [x, y, a] of [[-0.4, -4.4, 0.5], [3.4, 2, -0.6], [-3.6, 2.6, 1]]) { g.beginPath(); g.ellipse(x, y, 1.6, 0.8, a, 0, TAU); g.fill(); }
    g.beginPath(); g.moveTo(-12, -3); g.quadraticCurveTo(-13, -6.6, -10, -7.4); g.quadraticCurveTo(0, -14.6, 10, -7.4); g.quadraticCurveTo(13, -6.6, 12, -3); g.quadraticCurveTo(10.6, -1.4, 9.2, -3); g.quadraticCurveTo(0, -9.4, -9.2, -3); g.quadraticCurveTo(-10.6, -1.4, -12, -3); g.closePath(); g.fillStyle = lin(g, -12, -12, 10, 0, '#f0b765', '#d58a38', '#a9602a'); g.fill(); g.stroke();
    g.fillStyle = 'rgba(110,55,15,0.35)'; for (const [x, y] of [[-6, -8.4], [0.6, -10.2], [6.4, -8]]) { g.beginPath(); g.ellipse(x, y, 1.6, 0.8, 0.2, 0, TAU); g.fill(); }
  },
  popcorn(g) {
    const P = [[-5.4, -3, 3.6], [0, -4.4, 3.8], [5.4, -3, 3.6], [-3, -7.8, 3.6], [3, -8, 3.6], [0.2, -11.4, 3.4]];
    g.beginPath(); for (const [x, y, r] of P) for (const [a, b] of [[-0.5, 0], [0.5, 0.1], [0, -0.55]]) { g.moveTo(x + a * r + r * 0.72, y + b * r); g.arc(x + a * r, y + b * r, r * 0.72 + 0.8, 0, TAU); } g.fillStyle = '#b57c2a'; g.fill();
    for (const [x, y, r] of P) { for (const [a, b] of [[-0.5, 0], [0.5, 0.1], [0, -0.55]]) dot(g, [x + a * r, y + b * r], r * 0.7, '#fff2c4'); dot(g, [x - r * 0.4, y - r * 0.5], r * 0.4, '#ffffff'); dot(g, [x + r * 0.1, y + r * 0.2], r * 0.26, '#f2b93c'); }
    g.beginPath(); g.moveTo(-7.6, -2); for (let k = 0; k < 6; k++) g.lineTo(-7.6 + (k + 0.5) * 2.533, k % 2 ? -0.6 : -0.6), g.lineTo(-7.6 + (k + 1) * 2.533, -2); g.lineTo(5.4, 11); g.lineTo(-5.4, 11); g.closePath(); g.fillStyle = '#ffffff'; g.fill(); g.save(); g.clip(); g.fillStyle = '#ef476f'; for (let k = 0; k < 6; k += 2) { g.beginPath(); g.moveTo(-7.6 + k * 2.533, -2.4); g.lineTo(-5.07 + k * 2.533, -2.4); g.lineTo(-3.6 + k * 1.8, 11.4); g.lineTo(-5.4 + k * 1.8, 11.4); g.fill(); } g.restore();
    g.beginPath(); g.moveTo(-7.6, -2); g.lineTo(7.6, -2); g.lineTo(5.4, 11); g.lineTo(-5.4, 11); g.closePath(); gloss(g, 0, 7.6, 0.9); g.strokeStyle = INK2; g.lineWidth = 1; g.stroke();
  },
  firstaid(g) {
    ball(g, [0, -1], 11.4, '#ffffff', INK2); ring(g, [0, -1], 9.4, '#12b886', 1.8);
    g.beginPath(); g.moveTo(-2.4, -7.6); g.lineTo(2.4, -7.6); g.lineTo(2.4, -3.4); g.lineTo(6.6, -3.4); g.lineTo(6.6, 1.4); g.lineTo(2.4, 1.4); g.lineTo(2.4, 5.6); g.lineTo(-2.4, 5.6); g.lineTo(-2.4, 1.4); g.lineTo(-6.6, 1.4); g.lineTo(-6.6, -3.4); g.lineTo(-2.4, -3.4); g.closePath(); g.fillStyle = lin(g, 0, -8, 0, 6, '#1fd3a0', '#0f9d72'); g.fill(); g.strokeStyle = 'rgba(10,80,60,0.6)'; g.lineWidth = 0.8; g.stroke();
  },
  hats(g) {
    g.beginPath(); g.ellipse(0, 6.4, 12.4, 4, 0, 0, TAU); g.fillStyle = '#6a34b4'; g.fill(); g.strokeStyle = INK2; g.lineWidth = 1; g.stroke(); g.beginPath(); g.ellipse(0, 5.6, 12, 3.4, 0, 0, TAU); g.fillStyle = '#8a4fdc'; g.fill(); sheen(g, 0, 12);
    for (const [c, w] of [[INK2, 4], ['#ef476f', 2.8]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(5.4, 1); g.quadraticCurveTo(13, -3, 10, -14); g.stroke(); } g.strokeStyle = 'rgba(255,220,230,0.8)'; g.lineWidth = 0.6; g.beginPath(); for (let k = 0; k < 6; k++) { const t = k / 6, x = 6.6 + t * 4 - t * t * 0.4, y = -0.4 - t * 11; g.moveTo(x, y); g.lineTo(x + 1.5, y - 0.8); } g.stroke();
    g.beginPath(); g.moveTo(-6.6, 5.6); g.quadraticCurveTo(-5.8, -3, -7.8, -9.4); g.lineTo(7.8, -9.4); g.quadraticCurveTo(5.8, -3, 6.6, 5.6); g.quadraticCurveTo(0, 8.4, -6.6, 5.6); g.closePath(); g.fillStyle = '#9b5de5'; g.fill(); gloss(g, 0, 7.4, 1.1); g.strokeStyle = INK2; g.lineWidth = 1; g.stroke();
    g.save(); g.clip(); g.fillStyle = '#ffd23f'; g.fillRect(-9, 0, 18, 3.6); gloss(g, 0, 7, 0.7); g.restore(); g.fillStyle = '#ef476f'; g.beginPath(); g.roundRect(-1.8, -0.6, 3.6, 4.8, 0.8); g.fill(); g.lineWidth = 0.7; g.stroke();
    g.beginPath(); g.ellipse(0, -9.4, 7.8, 2.5, 0, 0, TAU); g.fillStyle = '#b98af5'; g.fill(); g.lineWidth = 1; g.stroke();
  },
  gift(g) {
    // the bow on the lid
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, 8.4); g.bezierCurveTo(s * 5, 9, s * 9, 12.6, s * 8.4, 14.6); g.lineTo(s * 5.4, 13.6); g.lineTo(s * 4, 15.6); g.bezierCurveTo(s * 4.4, 12, s * 2, 10, 0, 9.6); g.closePath(); g.fillStyle = '#d9a326'; g.fill(); g.strokeStyle = INK2; g.lineWidth = 0.9; g.stroke(); }
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, 7); g.bezierCurveTo(s * 4, -3.6, s * 14.6, -4, s * 13.4, 4); g.bezierCurveTo(s * 13, 10.6, s * 5, 10, 0, 7); g.closePath(); g.fillStyle = s < 0 ? '#ffdc55' : '#f2b92e'; g.fill(); g.stroke(); g.beginPath(); g.moveTo(s * 3.4, 6.2); g.bezierCurveTo(s * 5, 1.4, s * 10.6, 0.4, s * 10.4, 4); g.bezierCurveTo(s * 10, 7.4, s * 6, 7.6, s * 3.4, 6.2); g.closePath(); g.fillStyle = '#c4861c'; g.fill(); }
    ball(g, [0, 7], 3.2, '#ffe58a', INK2);
  },
};
const AT = { gift: -8.6 };
export function drawStall(ctx, o, t) {
  setTime(t);
  const L = LOOKS[o.type] || LOOKS.burger, on = night > 0.3, k = (o.x || 0) % 4;
  still(ctx, 'stall-' + o.type + (L.roof === 'shingles' ? '' : k), 38, 54, 38, 20, (g) => building(g, L === LOOKS.burger && !LOOKS[o.type] ? { ...o, type: 'burger' } : o, L));
  const zr = { awning: 1.99, cart: 1.99, shingles: 2.1, lid: 1.76 }[L.roof], p = pt(0, 0, zr);
  if (on) { glow(ctx, pt(0, 0.44, 0.76), 12, '#ffd76a', 0.16); glow(ctx, pt(0.44, 0, 0.76), 12, '#ffd76a', 0.13); }
  if (o.type === 'pizza') { const c = pt(-0.3, -0.3, 2.6); for (let q = 0; q < 3; q++) { const f = (T * 0.35 + q / 3) % 1, a = 0.42 * (1 - f); ctx.globalAlpha *= a; dot(ctx, [c[0] + Math.sin(f * 4 + q) * 2 + f * 5, c[1] - 1 - f * 12], 1.8 + f * 3.4, '#ffffff'); ctx.globalAlpha /= a; } }
  if (o.type === 'popcorn') { ctx.fillStyle = '#fff6cf'; for (let q = 0; q < 4; q++) { const f = (T * 1.3 + q * 0.27) % 1, h = Math.sin(f * PI), c = pt(0.2 - q * 0.02, 0.2 - q * 0.02, 0.98 + h * 0.34); if (f < 0.85) dot(ctx, [c[0] + (q - 1.5) * 1.6 * f, c[1]], 1.3, '#fff6cf'); } }
  // bulbs along the edge of the roof
  const E = L.roof === 'lid' ? 0.47 : 0.52, zb = L.roof === 'lid' ? 1.44 : 1.56;
  if (L.roof !== 'shingles') for (let q = 0; q <= 4; q++) { const f = -E + (q * E) / 2; bulb(ctx, pt(f, E, zb), q); if (q < 4) bulb(ctx, pt(E, f, zb), q + 2); }
  else { bulb(ctx, pt(-0.53, 0.53, 1.48), 0); bulb(ctx, pt(0.53, 0.53, 1.48), 1); bulb(ctx, pt(0.53, -0.53, 1.48), 2); }
  lamps(ctx);
  const y = p[1] - 14.6 + (AT[o.type] ? 7.4 : Math.sin(T * 2 + (o.x || 0)));
  if (!AT[o.type]) { line(ctx, p, [p[0], y + 7], INK2, 3); line(ctx, p, [p[0], y + 7], '#ffcf4a', 1.8); }
  if (on) glow(ctx, [p[0], y], 17, '#fff0b8', 0.17);
  if (o.type === 'coffee') steam(ctx, p[0], y);
  if (o.type === 'gift') balloons(ctx, p, y);
  stillAt(ctx, 'sign-' + o.type, [p[0], y], 16, 22, 16, 18, SIGN[o.type] || SIGN.burger);
}
function steam(ctx, x, y) {
  ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6;
  for (let j = 0; j < 2; j++) { const f = (T * 0.8 + j * 0.5) % 1, sx = x - 2.6 + j * 5, sy = y - 7 - f * 4, a = 1 - f * 0.8; ctx.globalAlpha *= a; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + 2.4, sy - 2.6, sx, sy - 5); ctx.quadraticCurveTo(sx - 2, sy - 7, sx + 0.6, sy - 9); ctx.stroke(); ctx.globalAlpha /= a; }
}
function balloons(ctx, p, y) {
  [['#06d6a0', 11, -20], ['#ef476f', 17, -13], ['#3b8ed0', 5.4, -14]].forEach(([c, dx, dy], k) => {
    const w = Math.sin(T * 1.4 + k * 2) * 1.3, b = [p[0] + dx + w, y + dy + 6 + Math.cos(T * 1.1 + k) * 0.7], s = [p[0] + 13, p[1] - 1];
    ctx.strokeStyle = 'rgba(50,40,70,0.55)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.quadraticCurveTo((s[0] + b[0]) / 2 + 1, (s[1] + b[1]) / 2 + 3, b[0], b[1] + 6); ctx.stroke();
    stillAt(ctx, 'balloon' + k, b, 7, 8, 7, 9, (g) => { g.beginPath(); g.moveTo(0, 6); g.bezierCurveTo(-3, 5, -5, 1.6, -5, -1); g.bezierCurveTo(-5, -7.4, 5, -7.4, 5, -1); g.bezierCurveTo(5, 1.6, 3, 5, 0, 6); g.closePath(); g.fillStyle = c; g.fill(); bulge(g, 0, -1, 5.2, 6.4, 1); g.strokeStyle = INK2; g.lineWidth = 0.9; g.stroke(); g.beginPath(); g.moveTo(-1.2, 7.4); g.lineTo(0, 5.8); g.lineTo(1.2, 7.4); g.closePath(); g.fillStyle = c; g.fill(); });
  });
}
