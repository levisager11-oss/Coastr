// Stations: every kind of tracked ride has one of its own, from the candy-striped stop of the family coaster to the
// railway's little brick halt with its clock. A station is built tile by tile (three for a coaster, as many as you like
// for a railway platform). base is painted before the train, roof after it, live moves and is drawn every frame.
import { shade, mix } from './iso.js';
import { rng } from './paint.js';
import { INK, INK2, PI, TAU, K, night, pt, poly, box, line, beam, post, ball, dot, ring, star, bulb, lamps, glow, pennant, setOrigin, onFlat, onL, onR, wallShade } from './draw.js';
import { lin, within, blocks, boards, specks, shingles, planter, barrel, crate, footingBox } from './kit.js';

const AO = (a) => `rgba(24,16,58,${a})`, CREAM = '#fff6e6', EDGE = 'rgba(40,24,60,0.5)';
// wall and floor of the platform, posts, roof, how steep it is, the badge on the gable, what stands about
const LOOK = {
  mini: { wall: 'candy', floor: 'tiles', post: 'candy', roof: 'awning', rise: 0.62, badge: 'sun', kerb: '#ffd23f' },
  mouse: { wall: 'candy', floor: 'tiles', post: 'plain', roof: 'cheese', rise: 0.62, badge: 'mouse', kerb: '#ef476f' },
  spin: { wall: 'steel', floor: 'tiles', post: 'candy', roof: 'awning', rise: 0.62, badge: 'swirl', kerb: '#ffd23f' },
  wood: { wall: 'stone', floor: 'planks', post: 'timber', roof: 'shingles', rise: 0.86, badge: 'star', kerb: '#fff0c8' },
  steel: { wall: 'steel', floor: 'plates', post: 'steel', roof: 'metal', rise: 0.56, badge: 'bolt', kerb: '#ffd23f' },
  launch: { wall: 'dark', floor: 'plates', post: 'steel', roof: 'neon', rise: 0.5, badge: 'arrows', kerb: '#2ff0d8' },
  hyper: { wall: 'dark', floor: 'plates', post: 'steel', roof: 'neon', rise: 0.5, badge: 'rocket', kerb: '#ffb84a' },
  flume: { wall: 'stone', floor: 'planks', post: 'log', roof: 'boards', rise: 0.8, badge: 'axe', kerb: '#fff0c8' },
  aqua: { wall: 'pool', floor: 'tiles', post: 'plain', roof: 'awning', rise: 0.62, badge: 'wave', kerb: '#5ad0f0' },
  train: { wall: 'brick', floor: 'paving', post: 'iron', roof: 'slate', rise: 0.86, badge: 'clock', kerb: '#fff6e6' },
};
const onPlane = (g, o, a, b, fn) => { g.save(); g.transform(a[0] - o[0], a[1] - o[1], b[0] - o[0], b[1] - o[1], o[0], o[1]); fn(g); g.restore(); };

const WALLS = {
  candy: (g, x0, x1, h, dk) => { g.fillStyle = shade('#fff4e4', dk); g.fillRect(x0, 0, x1 - x0, h); g.fillStyle = shade('#ff9ab4', dk); for (let x = -0.5; x < x1; x += 0.125) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 0.0625, 0); g.lineTo(x + 0.0625 - h * 0.5, h); g.lineTo(x - h * 0.5, h); g.fill(); } },
  steel: (g, x0, x1, h, dk) => { g.fillStyle = shade('#aeb9ca', dk); g.fillRect(x0, 0, x1 - x0, h); g.fillStyle = shade('#8d9ab0', dk); for (let x = -0.5; x <= x1; x += 0.25) g.fillRect(x - 0.01, 0, 0.02, h); g.fillStyle = shade('#d6deea', dk); for (let x = -0.45; x < x1; x += 0.125) { g.beginPath(); g.arc(x, h * 0.2, 0.012, 0, TAU); g.fill(); } },
  dark: (g, x0, x1, h, dk) => { g.fillStyle = shade('#3b4160', dk); g.fillRect(x0, 0, x1 - x0, h); g.fillStyle = shade('#50587c', dk); for (let x = -0.5; x < x1; x += 0.25) g.fillRect(x + 0.02, h * 0.16, 0.21, h * 0.3); },
  stone: (g, x0, x1, h, dk) => blocks(g, x0, 0, x1, h, 0.17, 0.1, ['#a89c90', '#96897e', '#b8ad9f'].map((c) => shade(c, dk)), shade('#6b5f58', dk), 4, 0.018),
  brick: (g, x0, x1, h, dk) => blocks(g, x0, 0, x1, h, 0.12, 0.055, ['#c0604a', '#b0533f', '#cd7358'].map((c) => shade(c, dk)), shade('#e2c9b0', dk), 6, 0.012),
  pool: (g, x0, x1, h, dk) => blocks(g, x0, 0, x1, h, 0.1, 0.075, ['#7fe0f2', '#54c8e8', '#a9ecf7', '#3fb4dc'].map((c) => shade(c, dk)), shade('#eafaff', dk), 8, 0.012, 0),
};
const FLOORS = {
  tiles: (g, x0, y0, x1, y1) => blocks(g, x0, y0, x1, y1, 0.125, 0.105, ['#fff4e0', '#ffe9cb', '#fff9ec'], '#dcc8ab', 3, 0.012, 0),
  planks: (g, x0, y0, x1, y1) => boards(g, x0, y0, x1, y1, 0.055, ['#c99a62', '#bd8c54', '#d6a970'], 5, true, 0.5),
  plates: (g, x0, y0, x1, y1) => { blocks(g, x0, y0, x1, y1, 0.25, 0.21, ['#c3cddb', '#b4c0d1', '#ced7e4'], '#8593a9', 2, 0.014, 0); g.fillStyle = 'rgba(60,76,104,0.3)'; for (let x = x0 + 0.03; x < x1; x += 0.05) for (let y = y0 + 0.03; y < y1; y += 0.05) g.fillRect(x, y, 0.02, 0.008); },
  paving: (g, x0, y0, x1, y1) => blocks(g, x0, y0, x1, y1, 0.14, 0.105, ['#d9cfc4', '#cbbfb3', '#e4dcd2'], '#a5978b', 7, 0.014),
};

function badge(g, kind, r, c) {
  const disc = (a, b) => { g.beginPath(); g.arc(0, 0, r * 1.18, 0, TAU); g.fillStyle = b; g.fill(); g.strokeStyle = EDGE; g.lineWidth = 0.02; g.stroke(); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = a; g.fill(); };
  if (kind === 'sun') { g.fillStyle = '#ffb703'; g.beginPath(); for (let k = 0; k < 20; k++) { const a = (k * PI) / 10, q = k % 2 ? r * 1.05 : r * 1.45; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); g.strokeStyle = EDGE; g.lineWidth = 0.016; g.stroke(); g.beginPath(); g.arc(0, 0, r * 0.86, 0, TAU); g.fillStyle = '#ffe05a'; g.fill(); g.fillStyle = '#5b3a1a'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * r * 0.32, -r * 0.12, r * 0.12, 0, TAU); g.fill(); } g.strokeStyle = '#5b3a1a'; g.lineWidth = r * 0.12; g.beginPath(); g.arc(0, r * 0.05, r * 0.42, 0.4, PI - 0.4); g.stroke(); }
  else if (kind === 'mouse') { g.fillStyle = '#9aa3b5'; g.strokeStyle = EDGE; g.lineWidth = 0.018; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * r * 0.82, -r * 0.72, r * 0.52, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#ffb3c7'; g.beginPath(); g.arc(s * r * 0.82, -r * 0.72, r * 0.3, 0, TAU); g.fill(); g.fillStyle = '#9aa3b5'; } g.fillStyle = '#b6bece'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#2b2338'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * r * 0.36, -r * 0.14, r * 0.14, 0, TAU); g.fill(); } g.fillStyle = '#ef476f'; g.beginPath(); g.arc(0, r * 0.28, r * 0.18, 0, TAU); g.fill(); }
  else if (kind === 'swirl') { disc('#fff6e6', c); g.strokeStyle = c; g.lineWidth = r * 0.26; g.lineCap = 'round'; g.beginPath(); for (let k = 0; k <= 26; k++) { const a = k * 0.44, q = (k / 26) * r * 0.82; if (k) g.lineTo(Math.cos(a) * q, Math.sin(a) * q); else g.moveTo(0, 0); } g.stroke(); }
  else if (kind === 'clock') { disc('#fffdf4', '#3a4a5c'); g.strokeStyle = '#2b2d42'; g.lineWidth = r * 0.1; g.lineCap = 'round'; g.beginPath(); for (let k = 0; k < 12; k++) { const a = (k * PI) / 6; g.moveTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8); g.lineTo(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88); } g.moveTo(0, 0); g.lineTo(0, -r * 0.66); g.moveTo(0, 0); g.lineTo(r * 0.42, r * 0.2); g.stroke(); }
  else if (kind === 'wave') { disc('#dff6ff', '#fff'); g.save(); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.clip(); g.fillStyle = '#2f9fd8'; g.beginPath(); g.moveTo(-r, r * 0.2); g.bezierCurveTo(-r * 0.4, -r * 0.9, r * 0.6, -r * 0.8, r * 0.5, -r * 0.05); g.bezierCurveTo(r * 0.4, -r * 0.4, -r * 0.05, -r * 0.2, r * 0.05, r * 0.25); g.lineTo(r, r * 0.3); g.lineTo(r, r); g.lineTo(-r, r); g.fill(); g.restore(); }
  else {
    disc(kind === 'star' ? c : kind === 'bolt' ? '#2b2d42' : kind === 'axe' ? '#e9c890' : '#232845', kind === 'star' ? '#fff0c8' : kind === 'axe' ? '#8a5a30' : '#ffcf4a');
    if (kind === 'star') star(g, [0, 0.01], r * 0.78, '#ffd23f');
    else if (kind === 'bolt') { g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(r * 0.25, -r * 0.8); g.lineTo(-r * 0.45, r * 0.12); g.lineTo(-r * 0.02, r * 0.12); g.lineTo(-r * 0.25, r * 0.82); g.lineTo(r * 0.5, -r * 0.16); g.lineTo(r * 0.06, -r * 0.16); g.closePath(); g.fill(); }
    else if (kind === 'arrows') { g.strokeStyle = '#2ff0d8'; g.lineWidth = r * 0.24; g.lineJoin = 'round'; g.beginPath(); for (const x of [-0.5, 0.05]) { g.moveTo(x * r, -r * 0.5); g.lineTo((x + 0.42) * r, 0); g.lineTo(x * r, r * 0.5); } g.stroke(); }
    else if (kind === 'rocket') { g.save(); g.rotate(0.6); g.fillStyle = '#ffb84a'; g.beginPath(); g.moveTo(-r * 0.18, r * 0.4); g.lineTo(0, r * 0.86); g.lineTo(r * 0.18, r * 0.4); g.fill(); g.fillStyle = '#ef476f'; g.beginPath(); g.moveTo(-r * 0.46, r * 0.5); g.lineTo(0, -r * 0.1); g.lineTo(r * 0.46, r * 0.5); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(0, -r * 0.12, r * 0.25, r * 0.66, 0, 0, TAU); g.fill(); g.fillStyle = '#3b8ed0'; g.beginPath(); g.arc(0, -r * 0.25, r * 0.12, 0, TAU); g.fill(); g.restore(); }
    else { for (const q of [0.76, 0.52, 0.28]) { g.strokeStyle = '#b07a45'; g.lineWidth = r * 0.08; g.beginPath(); g.arc(0, 0, r * q, 0, TAU); g.stroke(); } g.save(); g.rotate(-0.7); g.fillStyle = '#7a4a26'; g.fillRect(-r * 0.07, -r * 0.8, r * 0.14, r * 1.6); g.fillStyle = '#dfe5ee'; g.beginPath(); g.moveTo(0, -r * 0.78); g.lineTo(r * 0.5, -r * 0.9); g.quadraticCurveTo(r * 0.62, -r * 0.5, r * 0.5, -r * 0.2); g.lineTo(0, -r * 0.4); g.closePath(); g.fill(); g.strokeStyle = EDGE; g.lineWidth = 0.014; g.stroke(); g.restore(); }
  }
}

/** The parts of one tile of a station. x, y: the middle of its tile on screen at the height of the track; along: the track runs
 *  along x (1) or y (0); gz: the ground, seen from there; lo, hi: is this the end away from or towards the viewer; n: its number. */
export function stationArt(ctype, st, along, x, y, gz, lo, hi, n) {
  const S = LOOK[ctype] || LOOK.mini, ax = along ? 1 : 0, car = st.car, z0 = 0.22, z1 = 2.66, zr = z1 + S.rise, zf = z1 - 0.2, rb = 0.62;
  const P = (a, b, z) => (ax ? pt(a, b, z) : pt(b, a, z));
  const front = (g, b, z, fn) => (ax ? onL(g, b, z, fn) : onR(g, b, z, () => { g.scale(-1, 1); fn(g); })), end = (g, a, z, fn) => (ax ? onR(g, a, z, () => { g.scale(-1, 1); fn(g); }) : onL(g, a, z, fn));
  const floor = (g, z, fn) => onFlat(g, z, () => { if (!ax) g.transform(0, 1, 1, 0, 0, 0); fn(g); });
  const bx = (g, a0, b0, a1, b1, c0, c1, t, l, r, ink) => (ax ? box(g, a0, b0, a1, b1, c0, c1, t, l, r, ink) : box(g, b0, a0, b1, a1, c0, c1, t, l, r, ink));
  const dF = ax ? 0 : -0.14, dE = ax ? -0.14 : 0; // the face looking to the lower right is darker
  const a0 = lo ? -0.58 : -0.5, a1 = hi ? 0.58 : 0.5;
  const at = (fn) => (g, t) => { setOrigin(x, y); g.lineJoin = 'round'; g.lineCap = 'butt'; fn(g, t); };
  const pillar = (g, a, b) => {
    const p = P(a, b, z0), q = P(a, b, z1 - 0.05), rod = (c, w) => { for (const [k, d] of [[INK2, 1.3], [c, 0]]) { g.strokeStyle = k; g.lineWidth = w + d; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); } g.strokeStyle = 'rgba(255,255,250,0.5)'; g.lineWidth = w * 0.24; g.beginPath(); g.moveTo(p[0] - w * 0.26, p[1]); g.lineTo(q[0] - w * 0.26, q[1]); g.stroke(); g.strokeStyle = 'rgba(26,16,60,0.24)'; g.lineWidth = w * 0.3; g.beginPath(); g.moveTo(p[0] + w * 0.33, p[1]); g.lineTo(q[0] + w * 0.33, q[1]); g.stroke(); };
    const brace = (c, w, r = 0.24, h = 0.42) => { for (const s of [-1, 1]) { if ((s < 0 && a <= a0 + 0.12) || (s > 0 && a >= a1 - 0.12)) continue; const u = P(a, b, z1 - h), v = P(a + s * r, b, z1 - 0.06); for (const [k, d] of [[INK2, 1.2], [c, 0]]) { g.strokeStyle = k; g.lineWidth = w + d; g.beginPath(); g.moveTo(u[0], u[1]); if (S.post === 'iron') { const m = P(a + s * r * 0.1, b, z1 - 0.12); g.quadraticCurveTo(m[0], m[1], v[0], v[1]); } else g.lineTo(v[0], v[1]); g.stroke(); } } };
    if (S.post === 'candy') { rod('#fff8ee', 3.4); g.save(); g.beginPath(); g.rect(p[0] - 1.7, q[1], 3.4, p[1] - q[1]); g.clip(); g.strokeStyle = car; g.lineWidth = 1.8; g.beginPath(); for (let yy = q[1] - 4; yy < p[1] + 4; yy += 5) { g.moveTo(p[0] - 3, yy + 3); g.lineTo(p[0] + 3, yy); } g.stroke(); g.restore(); ball(g, [q[0], q[1] - 0.6], 2.1, '#ffd23f'); }
    else if (S.post === 'timber') { rod('#8f5a32', 3.6); brace('#a86f3f', 2); }
    else if (S.post === 'log') { rod('#a8743f', 4.4); g.strokeStyle = 'rgba(80,44,20,0.5)'; g.lineWidth = 0.6; g.beginPath(); for (let k = 1; k < 5; k++) { const yy = q[1] + ((p[1] - q[1]) * k) / 5; g.moveTo(p[0] - 1.6, yy); g.lineTo(p[0] + 1.4, yy + 1); } g.stroke(); brace('#b98550', 2.4); }
    else if (S.post === 'iron') { rod('#2f7a5c', 2.6); brace('#2f7a5c', 1.4, 0.26, 0.5); line(g, [p[0] - 2.6, p[1] - 0.4], [p[0] + 2.6, p[1] - 0.4], '#1f5a43', 2.6); line(g, [p[0] - 2, p[1] - 20], [p[0] + 2, p[1] - 20], '#ffd23f', 1.2); }
    else if (S.post === 'steel') { rod('#dfe6f0', 3.2); line(g, [p[0] - 3, p[1] - 0.6], [p[0] + 3, p[1] - 0.6], '#6f7d95', 2.6); line(g, [p[0] - 1.6, p[1] - 9], [p[0] + 1.6, p[1] - 9], car, 3); }
    else { rod('#ffffff', 3.2); line(g, [p[0] - 1.6, p[1] - 14], [p[0] + 1.6, p[1] - 14], car, 2.4); }
  };

  const base = at((g) => {
    const h = (z0 - gz) / K;
    // the wall of the platform, its floor and the trough the train runs in
    front(g, 0.5, z0, () => { WALLS[S.wall](g, -0.5, 0.5, h, dF); g.fillStyle = lin(g, 0, 0, 0, Math.max(h, 0.1), AO(0.05), AO(0.32)); g.fillRect(-0.5, 0, 1, h); g.fillStyle = shade('#fffaf0', dF * 0.6); g.fillRect(-0.5, 0, 1, 0.024); });
    if (hi) end(g, 0.5, z0, () => { WALLS[S.wall](g, -0.5, 0.5, h, dE); g.fillStyle = lin(g, 0, 0, 0, Math.max(h, 0.1), AO(0.05), AO(0.32)); g.fillRect(-0.5, 0, 1, h); g.fillStyle = shade('#fffaf0', dE * 0.6); g.fillRect(-0.5, 0, 1, 0.024); });
    floor(g, z0, () => {
      FLOORS[S.floor](g, -0.5, 0.29, 0.5, 0.5); FLOORS[S.floor](g, -0.5, -0.5, 0.5, -0.29);
      g.fillStyle = ctype === 'flume' || ctype === 'aqua' ? shade(st.tie, -0.16) : '#6d7488'; g.fillRect(-0.5, -0.29, 1, 0.58);
      if (ctype !== 'flume' && ctype !== 'aqua') specks(g, -0.5, -0.29, 0.5, 0.29, 70, ['#848ca1', '#5b6276', '#959db0'], 0.014, 5 + n);
      g.fillStyle = lin(g, 0, -0.29, 0, 0.29, AO(0.42), AO(0.06), AO(0), AO(0.2)); g.fillRect(-0.5, -0.29, 1, 0.58);
      // the safety line, in studs
      for (const b of [0.325, -0.355]) { g.fillStyle = S.kerb; g.fillRect(-0.5, b, 1, 0.03); g.fillStyle = 'rgba(80,50,20,0.3)'; for (let q = -0.48; q < 0.5; q += 0.05) g.fillRect(q, b + 0.008, 0.016, 0.014); }
      g.fillStyle = AO(0.18); g.fillRect(-0.5, -0.5, 1, 0.05); // the canopy's shade at the back
    });
    // at the back: a fence, then the back post and what stands about
    const fb = -0.46, rail = (z, c, w) => line(g, P(-0.5, fb, z), P(0.5, fb, z), c, w), fcol = S.post === 'timber' || S.post === 'log' ? '#c99a62' : S.post === 'iron' ? '#2f7a5c' : S.wall === 'dark' ? '#8f9ac2' : '#ffffff';
    for (const z of [z0 + 0.3, z0 + 0.58]) { rail(z, INK2, 2.5); rail(z, fcol, 1.4); }
    for (const a of hi ? [-0.5, -0.25, 0, 0.25, 0.49] : [-0.5, -0.25, 0, 0.25]) { line(g, P(a, fb, z0), P(a, fb, z0 + 0.68), INK2, 2.7); line(g, P(a, fb, z0), P(a, fb, z0 + 0.68), fcol, 1.6); }
    stuff(g, n);
    pillar(g, 0, -0.48);
  });
  const stuff = (g, k) => {
    const Q = (a, b) => (ax ? [a, b] : [b, a]), b = -0.4;
    if (S.post === 'iron') {
      if (k % 2) { // a bench
        const [p0, p1] = [P(-0.34, b, z0), P(0.02, b, z0)]; for (const p of [p0, p1]) line(g, p, [p[0], p[1] - 5], '#2b4a3c', 1.6); for (const [z, c] of [[0.3, '#b9793f'], [0.52, '#c98a4c'], [0.68, '#c98a4c']]) { line(g, P(-0.38, b, z0 + z), P(0.06, b, z0 + z), INK2, 2.8); line(g, P(-0.38, b, z0 + z), P(0.06, b, z0 + z), c, 1.7); }
      } else for (const [a, w, h, c] of [[-0.3, 0.09, 0.4, '#a5643a'], [-0.14, 0.07, 0.3, '#3b6ea8'], [-0.3, 0.07, 0.62, '#d9a441']]) { const zb = h > 0.5 ? z0 + 0.4 : z0, zt = z0 + h; bx(g, a - w, b - 0.05, a + w, b + 0.05, zb, zt, shade(c, 0.16), c, shade(c, -0.18), INK2); }
    } else if (S.post === 'log') { barrel(g, ...Q(-0.28, b), z0, 0.075); if (k % 2) crate(g, ...Q(0.24, b), z0, 0.07, 0.24); else barrel(g, ...Q(0.24, b), z0, 0.07, '#8a5a30'); }
    else if (S.post === 'timber') { crate(g, ...Q(-0.26, b), z0, 0.08, 0.28); if (k % 2) planter(g, ...Q(0.26, b), z0, 0.08, k, '#a86f3f'); }
    else if (S.wall === 'dark') { bx(g, -0.36, b - 0.03, -0.1, b + 0.03, z0 + 0.4, z0 + 1.02, '#59628a', '#343a58', '#2a2f4a', INK2); front(g, b + 0.031, z0 + 0.98, () => { g.fillStyle = S.kerb; g.globalAlpha *= 0.85; g.fillRect(-0.33, 0.02, 0.2, 0.2); g.globalAlpha /= 0.85; g.fillStyle = '#0f2c3c'; for (let q = 0; q < 4; q++) g.fillRect(-0.31, 0.04 + q * 0.045, 0.06 + ((q * 7 + k) % 4) * 0.03, 0.02); }); }
    else if (ctype === 'aqua') for (const [a, c, d] of [[-0.3, '#ffd23f', '#ef476f'], [-0.19, '#ff8fab', '#fff'], [0.24, '#06d6a0', '#fff']]) { const p = P(a, b, z0), q = P(a, b - 0.05, z0 + 1.3); for (const [cc, w] of [[INK2, 5.4], [c, 4.2], [d, 1.1]]) { g.lineCap = 'round'; line(g, [p[0], p[1] - 2], q, cc, w); } g.lineCap = 'butt'; }
    else { planter(g, ...Q(-0.27, b), z0, 0.085, k + 1, car); if (k % 2) planter(g, ...Q(0.27, b), z0, 0.085, k + 3, car); }
  };

  const roof = at((g) => {
    // gates between the queue and the train
    const gb = 0.455, dark = S.wall === 'dark';
    for (const s of [-1, 1]) {
      const g0 = s * 0.4 - (s > 0 ? 0.27 : 0), g1 = g0 + 0.27; // one gate each side of the front post
      front(g, gb, z0 + 0.6, () => {
        const t = 0.5 / K;
        g.fillStyle = AO(0.16); g.fillRect(g0 + 0.02, 0.05, 0.27, t); g.fillStyle = shade(dark ? '#4a5278' : '#ffffff', dF); g.strokeStyle = EDGE; g.lineWidth = 0.022; g.beginPath(); g.roundRect(g0, 0.02, 0.27, t, 0.02); g.fill(); g.stroke();
        g.fillStyle = shade(car, dF); g.fillRect(g0 + 0.018, 0.04, 0.234, t * 0.5); g.fillStyle = dark ? S.kerb : '#fff6e6'; for (let q = 0; q < 3; q++) { const m = g0 + 0.055 + q * 0.08; g.beginPath(); g.moveTo(m - 0.02, 0.055); g.lineTo(m + 0.02, 0.04 + t * 0.25); g.lineTo(m - 0.02, 0.03 + t * 0.5); g.lineTo(m - 0.005, 0.04 + t * 0.25); g.fill(); }
      });
      for (const a of [g0, g1]) { const p = P(a, gb, z0), q = P(a, gb, z0 + 0.66); line(g, p, q, INK2, 3); line(g, p, q, dark ? '#a9b4d8' : '#eef2f8', 1.8); ball(g, q, 1.35, S.kerb); }
    }
    if (hi || lo) {
      // the operator's desk at the end
      const a = hi ? 0.45 : -0.45; bx(g, a - 0.05, 0.4, a + 0.05, 0.49, z0, z0 + 0.52, '#6d7690', shade(car, 0.05), shade(car, -0.18), INK2); const p = P(a, 0.44, z0 + 0.54); for (const [dx, c] of [[-1.8, '#ef476f'], [0, '#ffd23f'], [1.8, '#06d6a0']]) dot(g, [p[0] + dx, p[1] + (ax ? dx : -dx) * 0.5], 0.8, c);
    }
    pillar(g, 0, 0.49);

    // the roof: the slope behind (where it can be seen), the ceiling's edge, the slope in front
    const A0 = P(a0, 0, zr), B0 = P(a1, 0, zr), slope = (b, dk) => {
      const C = P(a0, b, z1), Dd = P(a1, b, z1), w = a1 - a0;
      onPlane(g, A0, P(a0 + 1, 0, zr), C, () => {
        const awn = (c0, c1) => { for (let k = 0; k < 8; k++) { const q0 = k ? k * 0.125 - 0.5 - a0 : 0, q1 = k < 7 ? (k + 1) * 0.125 - 0.5 - a0 : w; g.fillStyle = shade(k % 2 ? c1 : c0, dk); g.fillRect(q0, 0, q1 - q0 + 0.004, 1); g.fillStyle = 'rgba(255,255,250,0.22)'; g.fillRect(q0 + 0.008, 0, 0.014, 1); g.fillStyle = 'rgba(40,24,60,0.16)'; g.fillRect(q1 - 0.012, 0, 0.012, 1); } };
        if (S.roof === 'awning') awn(car, CREAM);
        else if (S.roof === 'cheese') { g.fillStyle = shade('#ffcf45', dk); g.fillRect(0, 0, w, 1); const R = rng(n * 5 + (b > 0 ? 3 : 8)); for (let k = 0; k < 9; k++) { const hx = 0.06 + R() * (w - 0.12), hy = 0.12 + R() * 0.72, r = 0.022 + R() * 0.045; g.fillStyle = shade('#e0a21e', dk); g.beginPath(); g.ellipse(hx, hy, r, r * 1.5, 0, 0, TAU); g.fill(); g.fillStyle = shade('#ffe48a', dk); g.beginPath(); g.ellipse(hx, hy + r * 0.5, r * 0.8, r * 0.9, 0, 0.2, PI - 0.2); g.fill(); } }
        else if (S.roof === 'shingles') shingles(g, 0, 0, w, 1, 0.09, 0.15, [shade(car, dk - 0.06), shade(car, dk - 0.14), shade(car, dk + 0.03)], 4 + n);
        else if (S.roof === 'slate') shingles(g, 0, 0, w, 1, 0.11, 0.17, [shade('#6d7f96', dk), shade('#61738a', dk), shade('#7c8ea5', dk), shade('#6b7a80', dk)], 9 + n);
        else if (S.roof === 'boards') { boards(g, 0, 0, w, 1, 0.1, ['#a8743f', '#9a6836', '#b88549'].map((c) => shade(c, dk)), 11 + n, true, 9); const R = rng(n + 21); g.fillStyle = shade('#7fae4a', dk); for (let k = 0; k < 6; k++) { g.globalAlpha *= 0.8; g.beginPath(); g.ellipse(R() * w, R() * 0.9, 0.04 + R() * 0.05, 0.05 + R() * 0.07, 0, 0, TAU); g.fill(); g.globalAlpha /= 0.8; } }
        else if (S.roof === 'metal') { g.fillStyle = shade(car, dk); g.fillRect(0, 0, w, 1); for (let q = -0.5; q < 0.52; q += 0.125) { const xx = q - a0; g.fillStyle = 'rgba(255,255,250,0.4)'; g.fillRect(xx - 0.008, 0, 0.012, 1); g.fillStyle = 'rgba(40,24,60,0.25)'; g.fillRect(xx + 0.004, 0, 0.014, 1); } g.fillStyle = shade('#ffffff', dk); g.fillRect(0, 0.58, w, 0.16); }
        else { g.fillStyle = shade('#343a5c', dk); g.fillRect(0, 0, w, 1); g.fillStyle = shade('#454c74', dk); for (let q = -0.5; q < 0.5; q += 0.25) g.fillRect(q - a0 + 0.02, 0.12, 0.21, 0.34); g.fillStyle = shade(car, dk); g.fillRect(0, 0.56, w, 0.2); g.fillStyle = S.kerb; g.fillRect(0, 0.82, w, 0.06); }
        g.fillStyle = lin(g, 0, 0, 0, 1, 'rgba(255,255,250,0.24)', 'rgba(255,255,250,0.02)', AO(0.03), AO(0.2)); g.fillRect(0, 0, w, 1);
      });
      g.beginPath(); g.moveTo(A0[0], A0[1]); g.lineTo(C[0], C[1]); g.lineTo(Dd[0], Dd[1]); g.lineTo(B0[0], B0[1]); g.strokeStyle = INK; g.lineWidth = 0.9; if (!lo && !hi) { g.beginPath(); g.moveTo(C[0], C[1]); g.lineTo(Dd[0], Dd[1]); } g.stroke();
    };
    if (P(0, -rb, z1)[1] < P(0, 0, zr)[1] + (ax ? rb * 16 : rb * 16) - 9.8) slope(-rb, ax ? 0.05 : 0.02);
    if (hi) {
      // the gable
      const q = [P(a1, -rb, z1), P(a1, 0, zr), P(a1, rb, z1), P(a1, rb, zf), P(a1, -rb, zf)];
      poly(g, q, shade(dark ? '#454c74' : S.roof === 'boards' ? '#c99a62' : S.roof === 'shingles' ? '#e9d2a8' : S.roof === 'slate' ? '#f3e4cc' : CREAM, dE));
      g.save(); g.clip(); end(g, a1, zr, () => {
        if (S.roof === 'shingles' || S.roof === 'boards') { g.strokeStyle = 'rgba(90,50,20,0.35)'; g.lineWidth = 0.012; g.beginPath(); for (let q2 = -0.6; q2 < 0.62; q2 += 0.075) { g.moveTo(q2, 0); g.lineTo(q2, 0.7); } g.stroke(); }
        else if (S.roof === 'slate') blocks(g, -0.62, 0, 0.62, 0.7, 0.12, 0.055, ['#c0604a', '#b0533f', '#cd7358'].map((c) => shade(c, dE)), shade('#e2c9b0', dE), 3, 0.012);
        const e = S.rise / K; g.strokeStyle = shade(dark ? S.kerb : S.roof === 'slate' ? '#fff6e6' : car, dE); g.lineWidth = 0.055; g.beginPath(); g.moveTo(-rb, e + 0.02); g.lineTo(0, 0.03); g.lineTo(rb, e + 0.02); g.stroke();
        g.fillStyle = shade(dark ? '#2b3050' : S.roof === 'slate' ? '#fff6e6' : car, dE - 0.06); g.fillRect(-rb, e + 0.2 / K - 0.045, 2 * rb, 0.05);
      }); g.restore();
      g.beginPath(); g.moveTo(q[0][0], q[0][1]); for (let k = 1; k < 5; k++) g.lineTo(q[k][0], q[k][1]); g.closePath(); g.strokeStyle = INK2; g.lineWidth = 1; g.stroke();
      end(g, a1 + 0.012, zr, () => { g.translate(0, S.rise / K * 0.62 + 0.035); badge(g, S.badge, S.rise > 0.8 ? 0.13 : 0.105, car); });
    }
    slope(rb, ax ? -0.02 : -0.14);
    // the edge in front: a valance under the cloth roofs, a board under the others
    front(g, rb, z1, () => {
      const w = a1 - a0, h = 0.2 / K;
      if (S.roof === 'awning' || S.roof === 'cheese' || S.roof === 'slate') {
        const s = S.roof === 'slate' ? 0.0625 : 0.125, dn = S.roof === 'slate' ? 0.1 : 0.13;
        for (let k = 0, q = -0.5; q < 0.5 - 0.001; q += s, k++) { const q0 = k ? q : a0, q1 = q + s > 0.499 ? a1 : q + s; g.beginPath(); g.moveTo(q0, -0.004); g.lineTo(q1, -0.004); g.lineTo(q1, dn * 0.5); if (S.roof === 'slate') g.lineTo((q0 + q1) / 2, dn); else g.quadraticCurveTo((q0 + q1) / 2, dn * 1.25, q0, dn * 0.5); g.lineTo(q0, dn * 0.5); g.closePath(); g.fillStyle = shade(S.roof === 'slate' ? '#ffffff' : S.roof === 'cheese' ? (k % 2 ? '#ffcf45' : '#ffe07a') : k % 2 ? CREAM : car, dF - 0.03); g.fill(); g.strokeStyle = EDGE; g.lineWidth = 0.014; g.stroke(); }
      } else {
        const c = dark ? '#2b3050' : S.roof === 'metal' ? '#ffffff' : '#8a5a30'; g.fillStyle = shade(c, dF); g.fillRect(a0, 0, w, h + 0.012);
        if (S.roof === 'metal') { g.fillStyle = shade(car, dF - 0.05); g.fillRect(a0, h * 0.62, w, h * 0.3); } else if (dark) { g.fillStyle = S.kerb; g.fillRect(a0, h * 0.7, w, 0.018); } else { g.fillStyle = 'rgba(255,240,210,0.35)'; g.fillRect(a0, 0, w, 0.014); }
        g.strokeStyle = EDGE; g.lineWidth = 0.016; g.beginPath(); g.moveTo(a0, 0); g.lineTo(a1, 0); g.moveTo(a0, h + 0.012); g.lineTo(a1, h + 0.012); if (lo) { g.moveTo(a0, 0); g.lineTo(a0, h); } if (hi) { g.moveTo(a1, 0); g.lineTo(a1, h); } g.stroke();
      }
    });
    // the ridge
    const rc = S.roof === 'slate' ? '#c0604a' : S.roof === 'boards' ? '#7a4a26' : dark ? S.kerb : S.roof === 'shingles' ? '#fff0c8' : CREAM;
    line(g, A0, B0, INK2, 4.2); line(g, A0, B0, rc, 2.6); g.strokeStyle = 'rgba(255,255,250,0.5)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(A0[0], A0[1] - 0.7); g.lineTo(B0[0], B0[1] - 0.7); g.stroke();
    if (S.post === 'iron' && n % 2) { // a basket of flowers under the canopy
      const p = P(-0.27, 0.56, z1 - 0.62); line(g, [p[0], p[1]], [p[0], p[1] - 8], '#2b4a3c', 0.8); g.fillStyle = '#7a4a26'; g.beginPath(); g.arc(p[0], p[1], 3, 0, PI); g.fill(); const R = rng(n * 3); for (let k = 0; k < 11; k++) dot(g, [p[0] - 3.4 + R() * 6.8, p[1] - 1.6 + R() * 2.6], 1.2, ['#3f9e47', '#ef476f', '#ff9ab4', '#67bf55', '#ffffff'][k % 5]);
    }
  });

  // what moves: bulbs that run along the eaves, and the pennants on the ridge
  const live = at((g, t) => {
    if (S.post === 'timber' || S.post === 'log' || S.post === 'iron') {
      const p = P(0.25, 0.56, z1 - 0.34); line(g, p, [p[0], p[1] - 5], INK2, 0.9); g.fillStyle = '#3a3040'; g.fillRect(p[0] - 1.9, p[1] - 1.4, 3.8, 1); dot(g, [p[0], p[1] + 1.4], 1.9, night > 0.3 ? '#fff2b0' : '#ffe08a'); if (night > 0.3) glow(g, [p[0], p[1] + 1.4], 7, '#ffcf6a', 0.3);
    } else { for (let k = 0; k < 4; k++) bulb(g, P(-0.375 + k * 0.25, rb, z1 + 0.02), k + n * 4); lamps(g); }
    if (lo || hi) for (const s of lo && hi ? [0, 1] : [hi ? 1 : 0]) { const a = s ? a1 - 0.07 : a0 + 0.07, p = P(a, 0, zr), q = P(a, 0, zr + 0.95); line(g, p, q, INK2, 2); line(g, p, q, '#e9ecf3', 1.1); pennant(g, q, 9, dark(S) ? S.kerb : car, a * 9); dot(g, q, 1.3, '#ffd23f'); }
  });
  return { base, roof, live, box: { x0: x - 44, x1: x + 44, y0: y - (z1 + S.rise) * 16 - 24, y1: y + 20 - Math.min(0, gz) * 16 } };
}
const dark = (S) => S.wall === 'dark';
void [beam, post, ring, within, wallShade, footingBox, mix];
