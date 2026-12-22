// The painted land: ground, paths, water, cliffs and what lies around the park, with the shadows the sun throws on it.
// It is painted once into a picture larger than the screen and then only copied (see groundFrame at the end). Nothing
// in here changes the game.
import { N, DX, SCN, COASTERS, isPlat } from './data.js';
import { S, idx, inB } from './world.js';
import { pieceSamples } from './coaster.js';
import { isoX, isoY, heff, shade, mix, HW, HH, ZH } from './iso.js';
import { texture, patternOf, texScale, clearTextures, LAND, PAVE, WALL, caustics, waves, rgba } from './paint.js';

export const SEA = 0.4; // height of the ground around the park, in levels
export const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) >>> 0; h = ((h ^ (h >> 13)) * 1274126177) >>> 0; return (h & 0xffff) / 65536; };
const TAU = Math.PI * 2;

// ---------- the look of each kind of map ----------
// land / tone = the ground's texture and its five tones, dark to light; soil = the cliff's texture and tones;
// shore = the same for the water's edge; pave = the paths; sea = [shallow, middle, deep] around the park (null: land goes on);
// lake = the same for water inside it; shadow = the colour of the sun's shadows; decor = the little things on open ground;
// ground, hi, water, path... are the plain colours still used by the overview map and the small pictures.
export const THEMES = {
  meadow: {
    ground: '#7cc653', hi: '#b3ea8f', water: '#55bdf0', far: ['#3795d6', '#6cc4ef'], path: '#f1dfb5', tuft: '#5aa83d',
    land: 'grass', tone: ['#4f9a40', '#6bb649', '#82ca53', '#9bd862', '#c3ea80'],
    wall: 'soil', soil: ['#7a5230', '#a5723f', '#bd8850', '#cf9d63', '#e2b985'], lip: '#6fb546',
    shoreTex: 'sand', shore: ['#c9a768', '#dcc083', '#ecd6a0', '#f5e5bb', '#fdf4d8'],
    pave: 'cobble', stones: { joint: '#d3b88a', tones: ['#eedbb2', '#f3e3bf', '#e9d3a7', '#f0dcb6', '#ecd6ab'] }, kerb: ['#fff6df', '#c39f69'],
    lake: ['#9be7e4', '#53bfe8', '#2f8fd2'], sea: ['#8fe3e6', '#3fa9e0', '#2b7fc4'], shadow: '#17365a', decor: 'meadow', dots: ['#ffffff', '#ffd23f', '#ff8fab'],
  },
  lagoon: {
    ground: '#74c768', hi: '#b2eba2', water: '#45cbd9', far: ['#1f93c4', '#5fd0e2'], path: '#f4e6c2', tuft: '#4f9f48',
    land: 'grass', tone: ['#3a9150', '#52ab58', '#6ac163', '#88d274', '#b6e68c'],
    wall: 'strata', soil: ['#9b7441', '#c19a5f', '#d6b377', '#e4c890', '#f4e0b2'], lip: '#5cb257',
    shoreTex: 'sand', shore: ['#d6b77c', '#e8cf9a', '#f6e6bd', '#fcf1d3', '#fffaeb'], beach: 0.72,
    pave: 'slab', stones: { joint: '#cbb084', tones: ['#f4e6c2', '#faeecf', '#efddb2', '#f6e3c4'] }, kerb: ['#fffaea', '#cbab74'],
    lake: ['#b0f2e6', '#4fd3dd', '#1f9fc6'], sea: ['#a6f0e6', '#35bcd6', '#1a86bb'], shadow: '#124256', decor: 'tropic', dots: ['#ffffff', '#ffd23f', '#ff70a6'],
  },
  desert: {
    ground: '#e6c483', hi: '#f7e6ba', water: '#3fc6c4', far: ['#e9cc90', '#f5e3b8'], path: '#d99f76', tuft: '#c9a45f', ripple: true,
    land: 'sand', tone: ['#c0935a', '#d8b171', '#e8c888', '#f2d9a2', '#fcedc8'],
    wall: 'strata', soil: ['#8f5232', '#b8764a', '#d0915f', '#e0ab78', '#f3cf9f'], lip: '#d8ae6c',
    shoreTex: 'grass', shore: ['#6f9450', '#8cae60', '#a6c274', '#bfd38a', '#d9e4a8'], beach: 0.6,
    pave: 'brick', stones: { joint: '#b57b55', tones: ['#d99f76', '#e2ab82', '#cf9068', '#dba57c', '#e6b48d'] }, kerb: ['#f7dcb6', '#a8704b'],
    lake: ['#a5efe0', '#45cdc9', '#1f9fae'], sea: null, dune: ['#dcb775', '#ecd09a', '#f8e6bd'], shadow: '#5a3550', decor: 'desert', dots: ['#b98d57', '#f3d9a4', '#a3b86c'],
  },
  snow: {
    ground: '#e8f0f9', hi: '#ffffff', water: '#8fd3f2', far: ['#6eb4e0', '#b6e0f5'], path: '#cdbb9c', tuft: '#c9d8e8', ripple: true,
    land: 'snow', tone: ['#b6cbe4', '#cfdff0', '#e6eff9', '#f3f8fd', '#ffffff'],
    wall: 'ice', soil: ['#5f7596', '#7f98b8', '#9db3cd', '#bccde1', '#e6f1fb'], lip: '#f6fafe',
    shoreTex: 'snow', shore: ['#b0d2ea', '#c6e0f2', '#dceffa', '#ebf7fd', '#ffffff'], beach: 0.5,
    pave: 'brick', stones: { joint: '#a28f72', tones: ['#cdbb9c', '#d6c6a9', '#c3af8f', '#d1bfa2'] }, kerb: ['#ffffff', '#b9cbe0'],
    lake: ['#d2f3fb', '#8fd6f2', '#5aaede'], sea: ['#c0ecf6', '#6fb9e2', '#4590c8'], shadow: '#2f4c86', decor: 'snow', dots: ['#ffffff', '#d6e6f5', '#ffffff'],
  },
  // version 4: the Midnight Fair (a bluish moonlit meadow), Red Canyon, Volcano Isle (black cliffs and beaches) and Rooftop City
  dusk: {
    ground: '#5f9e6b', hi: '#93c99a', water: '#4a8fd0', far: ['#2b4f86', '#4d78b0'], path: '#e2d5b4', tuft: '#4c8a57',
    land: 'grass', tone: ['#37714f', '#4a8a5c', '#5da06c', '#78b880', '#a2d49c'],
    wall: 'soil', soil: ['#574a3d', '#75664f', '#8c7a62', '#a29175', '#c0b08f'], lip: '#549863',
    shoreTex: 'sand', shore: ['#a3946f', '#bcae88', '#d0c5a0', '#ded5b4', '#efe9cd'],
    pave: 'cobble', stones: { joint: '#a39270', tones: ['#e2d5b4', '#eadfc3', '#d6c8a3', '#ddcfab'] }, kerb: ['#f6eed6', '#a08d68'],
    lake: ['#85c9e6', '#4a90d2', '#2f66ad'], sea: ['#6db4e0', '#3f78bb', '#294c88'], shadow: '#141d4a', decor: 'meadow', dots: ['#fff6c8', '#c9b8ff', '#9be7ff'],
  },
  canyon: {
    ground: '#dc8f5a', hi: '#f4c08f', water: '#3fb6c9', far: ['#e7a877', '#f5d2a6'], path: '#f3dcb5', tuft: '#b8693c', ripple: true,
    land: 'earth', tone: ['#a85a37', '#c67646', '#da8d5a', '#e8a672', '#f7cc9c'],
    wall: 'strata', soil: ['#7e3423', '#a84c32', '#c4623f', '#d98157', '#f2b187'], lip: '#cf7f4d',
    shoreTex: 'grass', shore: ['#7c8f4a', '#98a75a', '#b1ba6d', '#c7cc86', '#e0dfa6'], beach: 0.6,
    pave: 'plank', stones: { joint: '#9a6b43', tones: ['#e8c598', '#deb786', '#f0d1a8', '#d6ab78', '#e4bf90'] }, kerb: ['#fbe6c4', '#9a6b43'],
    lake: ['#9fe9dc', '#41bccb', '#1f89a5'], sea: null, dune: ['#d5895a', '#e6a877', '#f3c79c'], mesa: true, shadow: '#5a2347', decor: 'canyon', dots: ['#a3b86c', '#f3d9a4', '#c95d3c'],
  },
  volcano: {
    ground: '#62ad52', hi: '#a5db8b', water: '#2ec4d2', far: ['#1487bb', '#4fd0e2'], path: '#e6d8bd', tuft: '#3f9338', peak: '#6d6577',
    land: 'grass', tone: ['#2f7a3a', '#449549', '#5aac4f', '#7ac25c', '#a9da78'],
    wall: 'basalt', soil: ['#2b2633', '#423c4b', '#544d5e', '#686073', '#8d849a'], lip: '#52a048',
    shoreTex: 'ash', shore: ['#2f2b38', '#443f4e', '#565061', '#6a6376', '#8f879c'], beach: 0.7,
    pave: 'slab', stones: { joint: '#b09d7c', tones: ['#e6d8bd', '#efe3cb', '#dccbab', '#e9d9c0'] }, kerb: ['#fff8e8', '#ad9871'],
    lake: ['#93f0e2', '#30c8d4', '#138fb6'], sea: ['#7fece2', '#24aecb', '#0f74ac'], shadow: '#0f3350', decor: 'tropic', dots: ['#ff70a6', '#ffd23f', '#ffffff'],
  },
  city: {
    ground: '#aeb6c2', hi: '#dde2ea', water: '#3a8fc8', far: ['#3f78b0', '#7db0de'], path: '#f1e9d6', tuft: '#8f99a8', ripple: true, windows: true,
    land: 'roof', tone: ['#8b94a3', '#a0a9b6', '#b2bac6', '#c3cad4', '#dfe4eb'], plates: [{ joint: '#8f98a8', tones: ['#b8c0cc', '#c0c7d2', '#b0b9c6', '#bcc3ce'] }, { joint: '#c08d70', tones: ['#dcab8c', '#e2b597', '#d6a283', '#dfb092'] }, { joint: '#a5a08c', tones: ['#d3ccb6', '#dad4c0', '#cbc4ad', '#d6cfba'] }],
    lawn: ['#4f9a48', '#69b450', '#80c65b', '#9ad66c', '#c1e88c'],
    wall: 'brick', soil: ['#7c4b3c', '#b06f55', '#bd7c60', '#c98a6c', '#e2ae92'], lip: '#d5dae2',
    shoreTex: 'ash', shore: ['#7d8796', '#929cab', '#a5aebb', '#b7bfca', '#d5dbe3'], beach: 0.34,
    pave: 'slab', stones: { joint: '#c4b79c', tones: ['#f1e9d6', '#f7f1e2', '#e8dec6', '#efe5cf'] }, kerb: ['#ffffff', '#b3a78c'],
    lake: ['#8fd3ea', '#3f97cf', '#2767a5'], sea: ['#7cc6e6', '#3b84c0', '#2a5c98'], town: true, shadow: '#26305e', decor: 'city', dots: ['#ffffff', '#c9d1de', '#ffd23f'],
  },
};
for (const k in THEMES) {
  const T = THEMES[k];
  T.pal = [];
  for (let l = 0; l < 7; l++) {
    // (peak: high ground turns to that colour instead of getting lighter, like the bare rock of a volcano)
    const base = T.peak && l >= 3 ? mix(mix(T.ground, T.hi, 0.2), T.peak, Math.min(1, (l - 2) / 3)) : mix(T.ground, T.hi, (l / 6) * 0.85);
    T.pal.push([base, shade(base, -0.035)]);
  }
}
export const themeOf = (name) => THEMES[name] || THEMES.meadow;
export const QUEUE = ['#c4dbf1', '#b8d1ea', '#4f8fcf']; // queue line: two paving shades and the rope colour
const QSTONES = { joint: '#8fb0d2', tones: ['#c4dbf1', '#cfe3f5', '#b8d1ea', '#c0d8ef'] };

// ---------- the sun ----------
// It stands in the upper left. A point z levels above the ground throws its shadow this many tiles away on the map.
export const SU = 0.3, SV = -0.17;
const LX = (SU - SV) * HW, LY = (SU + SV) * HH; // the same on screen, in pixels per level

// ---------- broad variation over the whole map ----------
// A small picture of the map, R x R points per tile, laid over the ground: sunny and shady parts of the lawn, the darker
// floor under trees, lighter hills. The same for water: shallow by the shore, deep in the middle.
const R = 4, M = N * R;
let noiseA = null;
function noise() {
  if (noiseA) return noiseA;
  const val = (x, y) => { const a = Math.floor(x), b = Math.floor(y), f = x - a, g = y - b, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(a, b) * (1 - u) + hash(a + 1, b) * u) * (1 - v) + (hash(a, b + 1) * (1 - u) + hash(a + 1, b + 1) * u) * v; };
  noiseA = new Float32Array(M * M);
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
    const u = x / R, v = y / R;
    noiseA[y * M + x] = (val(u * 0.13 + 7, v * 0.13 + 3) - 0.5) * 1.3 + (val(u * 0.36 + 40, v * 0.36 + 9) - 0.5) * 0.7 + (val(u * 1.1 + 90, v * 1.1 + 60) - 0.5) * 0.35;
  }
  return noiseA;
}
const TREES = new Set(['oak', 'pine', 'palm', 'snowpine', 'birch', 'cherry', 'maple', 'fern', 'bush', 'hedge'].map((id) => SCN[id]));
const parse = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const broad = { land: null, water: null, wood: new Float32Array(N * N), dist: new Float32Array(M * M) };
function makeBroad(TH) {
  const nz = noise(), W = broad.wood, h = S.h;
  if (!broad.land) for (const k of ['land', 'water']) { broad[k] = document.createElement('canvas'); broad[k].width = broad[k].height = M; }
  W.fill(0);
  let anyWater = false;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = idx(x, y);
    if (S.water[i]) anyWater = true;
    const t = TREES.has(S.scn[i]) ? 1 : S.occ[i] ? 0.55 : 0;
    if (!t) continue;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (inB(x + a, y + b)) W[idx(x + a, y + b)] += t * (a || b ? (a && b ? 0.1 : 0.17) : 0.34);
  }
  const g = broad.land.getContext('2d'), im = g.createImageData(M, M), D = im.data;
  const lo = parse(TH.shadow), hi = parse(TH.land === 'snow' ? '#ffffff' : TH.land === 'roof' ? '#ffffff' : '#fff3a0'), up = parse(TH.hi);
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
    const i = idx((x / R) | 0, (y / R) | 0), o = (y * M + x) * 4, n = nz[y * M + x];
    const lift = TH.peak ? 0 : Math.min(6, Math.max(0, h[i])) / 6;
    const v = n * 0.95 - Math.min(1, W[i]) * 0.62 + lift * 0.5;
    const c = v < 0 ? lo : lift > 0.3 ? up : hi, a = v < 0 ? Math.min(0.26, -v * 0.26) : Math.min(0.42, v * (lift > 0.3 ? 0.5 : 0.34));
    D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = a * 255;
  }
  g.putImageData(im, 0, 0);
  if (!anyWater) return;
  // how far every point of the water is from land, by two sweeps over the map
  const F = broad.dist, at = (x, y) => (x < 0 || y < 0 || x >= M || y >= M ? 99 : F[y * M + x]);
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) F[y * M + x] = S.water[idx((x / R) | 0, (y / R) | 0)] ? 99 : 0;
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const o = y * M + x; if (F[o]) F[o] = Math.min(F[o], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.41, at(x + 1, y - 1) + 1.41); }
  for (let y = M - 1; y >= 0; y--) for (let x = M - 1; x >= 0; x--) { const o = y * M + x; if (F[o]) F[o] = Math.min(F[o], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.41, at(x - 1, y + 1) + 1.41); }
  const g2 = broad.water.getContext('2d'), im2 = g2.createImageData(M, M), E = im2.data, [c0, c1, c2] = TH.lake.map(parse);
  for (let o = 0; o < M * M; o++) {
    const d = Math.max(0, F[o] / R + nz[o] * 0.5), a = Math.min(1, d / 0.85), b = Math.min(1, Math.max(0, (d - 0.7) / 2.2));
    for (let k = 0; k < 3; k++) { const s = c0[k] + (c1[k] - c0[k]) * a; E[o * 4 + k] = s + (c2[k] - s) * b; }
    E[o * 4 + 3] = 255;
  }
  g2.putImageData(im2, 0, 0);
}
/** The matrix that lays a picture with k points per tile on the ground at height z. */
const floorAt = (k, z) => [HW / k, HH / k, -HW / k, HH / k, 0, -z * ZH];

// ---------- the brushes of one picture ----------
// Everything the tiles are filled with, made once per picture (g is its canvas, A its scale).
function brushes(g, TH, A, lit) {
  const s = texScale(A), name = TH.name, B = { s, A, lit, fine: A >= 0.55, detail: A >= 0.8 };
  const scr = (kind, tone, w = 384, h = 384) => patternOf(g, texture(name + kind + tone[2], w, h, s, LAND[kind](tone)), [1, 0, 0, 1, 0, 0]);
  const floor = (kind, C, z) => patternOf(g, texture(name + kind + C.joint, 8, 8, s * 45, PAVE[kind](C)), floorAt(1, z));
  const memo = (fn) => { const m = new Map(); return (z) => { let v = m.get(z); if (!v) m.set(z, (v = fn(z))); return v; }; };
  // (the city's roofs: grey plates, warm tiles, light stone or a roof garden, by height)
  B.lawn = TH.lawn ? scr('grass', TH.lawn) : null;
  B.land = TH.land === 'roof' ? memo((z) => (z % 4 === 3 ? B.lawn : floor('roof', TH.plates[z % 4], z))) : ((p) => () => p)(scr(TH.land, TH.tone));
  if (TH.peak) B.rock = scr('rock', ['#474152', '#5b5467', '#6d6577', '#82798d', '#a49bb0']);
  B.shore = scr(TH.shoreTex, TH.shore);
  B.pave = memo((z) => floor(TH.pave, TH.stones, z)); B.queue = memo((z) => floor('slab', QSTONES, z));
  const wall = (k) => { const C = TH.soil.map((c) => (k > 0 ? c : mix(shade(c, -0.24), '#3a2a5a', 0.1))); return patternOf(g, texture(name + 'wall' + k, 256, 128, s, WALL[TH.wall](C), 5), [1, 0.5 * k, 0, 1, 0, 0]); };
  B.wallL = wall(1); B.wallR = wall(-1);
  // (the edge of a tile's picture is never seen: its neighbours carry on)
  B.broad = memo((z) => { const p = g.createPattern(broad.land, 'repeat'), m = floorAt(R, z); p.setTransform({ a: m[0], b: m[1], c: m[2], d: m[3], e: 0, f: m[5] }); return p; });
  B.lake = memo((z) => { const p = g.createPattern(broad.water, 'repeat'), m = floorAt(R, z); p.setTransform({ a: m[0], b: m[1], c: m[2], d: m[3], e: 0, f: m[5] }); return p; });
  B.net = patternOf(g, texture(name + 'net', 256, 128, s, caustics([255, 255, 255, 0.75]), 3), [1, 0, 0, 1, 0, 0]);
  return B;
}

// ---------- one tile ----------
// Points on a tile's top are given as (u, v), 0 to 1 along x and y.
let g = null, sx = 0, sy = 0; // the canvas, and the back corner of the tile being painted
const mt = (u, v) => g.moveTo(sx + (u - v) * HW, sy + (u + v) * HH);
const lt = (u, v) => g.lineTo(sx + (u - v) * HW, sy + (u + v) * HH);
const qt = (a, b, u, v) => g.quadraticCurveTo(sx + (a - b) * HW, sy + (a + b) * HH, sx + (u - v) * HW, sy + (u + v) * HH);
const dia = () => { g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + HW, sy + HH); g.lineTo(sx, sy + HH * 2); g.lineTo(sx - HW, sy + HH); g.closePath(); };
// Where two filled faces meet, the edge smoothing of both would let a hairline of what is behind shine through:
// each is also traced in its own fill, one device pixel wide.
let seam = 1;
function seal(fill) { g.fillStyle = fill; g.fill(); g.strokeStyle = fill; g.lineWidth = seam; g.lineJoin = 'round'; g.stroke(); }
/** The wavering of an edge t tiles along it, the same for both tiles that share the spot. */
const wavy = (t, k) => Math.sin(t * 2.3 + k * 1.7) * 0.07 + Math.sin(t * 5.9 + k * 3.1) * 0.035;

// the sides of a tile, in the order A (towards x - 1), B (y - 1), C (x + 1), D (y + 1)
const SIDE = [[-1, 0], [0, -1], [1, 0], [0, 1]];
/** Adds a strip along side k to the path: w deep, its inner edge wavering with the place on the map. */
function strip(k, w, x, y, amp = 1) {
  const n = 8, at = (t, d) => (k === 0 ? [d, t] : k === 1 ? [t, d] : k === 2 ? [1 - d, t] : [t, 1 - d]);
  const along = k & 1 ? x : y, across = k & 1 ? y + (k === 3 ? 1 : 0) : x + (k === 2 ? 1 : 0);
  let p = at(0, -0.01); mt(p[0], p[1]);
  p = at(1, -0.01); lt(p[0], p[1]);
  for (let j = n; j >= 0; j--) { const t = j / n; p = at(t, Math.max(0.02, w + wavy(along + t, across) * amp)); lt(p[0], p[1]); }
  g.closePath();
}
/** The line of such a strip's inner edge. */
function edgeLine(k, w, x, y, amp = 1) {
  const n = 8, at = (t, d) => (k === 0 ? [d, t] : k === 1 ? [t, d] : k === 2 ? [1 - d, t] : [t, 1 - d]);
  const along = k & 1 ? x : y, across = k & 1 ? y + (k === 3 ? 1 : 0) : x + (k === 2 ? 1 : 0);
  for (let j = 0; j <= n; j++) { const t = j / n, p = at(t, Math.max(0.02, w + wavy(along + t, across) * amp)); if (j) lt(p[0], p[1]); else mt(p[0], p[1]); }
}
/** Adds a rounded corner patch to the path: corner k (0 = back, 1 = right, 2 = front, 3 = left), r deep; hollow = cut in rather than bulging out. */
function corner(k, r, hollow) {
  const [cu, cv] = [[0, 0], [1, 0], [1, 1], [0, 1]][k], a = cu ? -1 : 1, b = cv ? -1 : 1;
  mt(cu - a * 0.01, cv - b * 0.01); lt(cu + a * r, cv);
  if (hollow) qt(cu + a * r * 0.12, cv + b * r * 0.12, cu, cv + b * r); else qt(cu + a * r * 0.95, cv + b * r * 0.95, cu, cv + b * r);
  g.closePath();
}

const surf = []; // the sea's surf: drawn after all the tiles
function paintTile(TH, B, x, y, i) {
  const he = heff(i), water = S.water[i], path = S.path[i], lift = S.h[i];
  sx = isoX(x, y); sy = isoY(x, y, he);
  const edgeL = y + 1 >= N, edgeR = x + 1 >= N;
  const hl = edgeL ? SEA : heff(i + N), hr = edgeR ? SEA : heff(i + 1);
  if (he > hl) cliff(TH, B, x, y, i, (he - hl) * ZH, 1, edgeL);
  if (he > hr) cliff(TH, B, x, y, i, (he - hr) * ZH, -1, edgeR);
  const wat = (k) => { const a = x + SIDE[k][0], b = y + SIDE[k][1]; return inB(a, b) && S.water[idx(a, b)]; };
  if (water) { lake(TH, B, x, y, i, he, wat); return; }
  // the ground itself
  dia(); seal(B.land(lift));
  if (B.rock && lift >= 3) { g.globalAlpha = Math.min(1, (lift - 2) / 3); g.fillStyle = B.rock; g.fill(); g.globalAlpha = 1; }
  if ((x + y) & 1) { g.fillStyle = TH.land === 'snow' ? 'rgba(110,150,200,0.05)' : 'rgba(20,50,20,0.035)'; g.fill(); }
  g.fillStyle = B.broad(lift); g.fill();
  // a beach where water is next to it
  const w = [wat(0), wat(1), wat(2), wat(3)], near = w[0] || w[1] || w[2] || w[3];
  const dw = (a, b) => inB(x + a, y + b) && S.water[idx(x + a, y + b)];
  const cor = [!w[0] && !w[1] && dw(-1, -1), !w[1] && !w[2] && dw(1, -1), !w[2] && !w[3] && dw(1, 1), !w[3] && !w[0] && dw(-1, 1)];
  if (near || cor[0] || cor[1] || cor[2] || cor[3]) {
    const q = TH.beach || 0.52;
    const band = (d, amp) => { g.beginPath(); for (let k = 0; k < 4; k++) { if (w[k]) strip(k, d, x, y, amp); if (cor[k]) corner(k, d, false); } };
    band(q + 0.07, 1); g.fillStyle = rgba(TH.shore[1], 0.45); g.fill();
    band(q, 1); g.fillStyle = B.shore; g.fill();
    band(q * 0.36, 0.7); g.fillStyle = rgba(TH.shore[0], 0.4); g.fill(); // wet by the water's edge
  }
  if (path) pave(TH, B, x, y, i, lift, path);
  else if (!S.occ[i]) decor(TH, B, x, y, i, near);
  // where higher ground stands behind, it keeps the light off
  const tA = x > 0 && S.h[i - 1] > lift && !S.water[i - 1], tB = y > 0 && S.h[i - N] > lift && !S.water[i - N];
  if (tA || tB) {
    for (const [d, a] of [[0.1, 0.16], [0.24, 0.12], [0.42, 0.07]]) {
      g.fillStyle = rgba(TH.shadow, a); g.beginPath();
      if (tA) { mt(0, 0); lt(d, tB ? d : 0); lt(d, 1); lt(0, 1); g.closePath(); }
      if (tB) { mt(0, 0); lt(1, 0); lt(1, d); lt(tA ? d : 0, d); g.closePath(); }
      g.fill();
    }
  }
}

// a cliff face: k = 1 the one that looks to the lower left, -1 the one to the lower right
function cliff(TH, B, x, y, i, dh, k, edge) {
  const j = edge ? -1 : k > 0 ? i + N : i + 1, water = S.water[i];
  const x0 = k > 0 ? sx - HW : sx, y0 = k > 0 ? sy + HH : sy + HH * 2, fx = x0 + HW, fy = y0 + HH * k;
  const band = (a, b) => { g.beginPath(); g.moveTo(x0, y0 + a); g.lineTo(fx, fy + a); g.lineTo(fx, fy + b); g.lineTo(x0, y0 + b); g.closePath(); };
  band(0, dh);
  if (dh < 8 && !edge) {
    // only the bank of a pond: wet ground
    seal(k > 0 ? mix(TH.shore[0], TH.shadow, 0.12) : mix(TH.shore[0], TH.shadow, 0.3));
    return;
  }
  seal(k > 0 ? B.wallL : B.wallR);
  // darker towards the foot, and right under the edge
  for (const [a, b, q] of [[dh * 0.55, dh, 0.08], [dh * 0.78, dh, 0.08], [dh - 3, dh, 0.14]]) if (a > 0) { band(a, b); g.fillStyle = rgba(TH.shadow, q); g.fill(); }
  if (TH.windows && !edge && dh >= ZH) windows(TH, B, x0, y0, k, dh, x * 7 + y * 13 + (k > 0 ? 0 : 5));
  if (!edge && S.path[i] && S.path[j] && !water && !S.water[j] && dh <= ZH * 1.1) { stairs(TH, x0, y0, fx, fy, dh, k); return; }
  if (water) {
    // water pouring over the edge of a higher pool
    if (!edge && S.water[j]) {
      band(0, dh); g.fillStyle = mix(TH.lake[0], '#ffffff', 0.3); g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1;
      g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1.3; g.beginPath();
      for (let q = 0; q < 8; q++) { const t = (q + 0.5) / 8, a = hash(x * 9 + q, y) * dh * 0.5; g.moveTo(x0 + t * HW, y0 + t * HH * k + a); g.lineTo(x0 + t * HW, y0 + t * HH * k + Math.min(dh, a + dh * 0.45)); }
      g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath();
      for (let q = 0; q < 7; q++) { const t = (q + 0.5) / 7, a = 2 + hash(q, x + y) * 1.6; g.moveTo(x0 + t * HW + a, y0 + t * HH * k + dh); g.ellipse(x0 + t * HW, y0 + t * HH * k + dh, a, a * 0.6, 0, 0, TAU); }
      g.fill();
    }
    return;
  }
  // the edge: turf hanging over, a cap of snow, a crumbling rim or, in the city, a stone coping
  if (TH.land === 'roof') {
    band(-0.5, 4.5); seal(k > 0 ? '#dfe3ea' : '#a9b1bf'); band(4.5, 6.6); g.fillStyle = 'rgba(30,25,60,0.28)'; g.fill();
  } else {
    const n = 7, deep = TH.land === 'grass' ? 4.6 : TH.land === 'snow' ? 5.6 : 2.6, rock = TH.peak && S.h[i] >= 5;
    const fr = (d, m) => {
      g.beginPath(); g.moveTo(x0, y0 - 0.6);
      g.lineTo(fx, fy - 0.6);
      for (let q = n; q > 0; q--) {
        const a = (q - 0.5) / n, b = (q - 1) / n, l = d * (0.55 + hash(x * 31 + q * 7 + k, y * 17 + q) * 0.9) * m;
        g.quadraticCurveTo(x0 + a * HW, y0 + a * HH * k + l * 2, x0 + b * HW, y0 + b * HH * k + d * 0.35);
      }
      g.closePath();
    };
    if (!rock) {
      fr(deep, 1.32); g.fillStyle = rgba(TH.shadow, 0.3); g.fill();
      fr(deep, 1); g.fillStyle = k > 0 ? TH.lip : mix(TH.lip, TH.shadow, 0.2); g.fill();
    }
    g.strokeStyle = rgba(TH.tone[4], k > 0 ? 0.8 : 0.4); g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y0); g.lineTo(fx, fy); g.stroke();
  }
  // stones and tufts at the foot
  if (!edge && B.detail && !S.path[j] && !S.water[j]) {
    for (let q = 0; q < 3; q++) {
      const hs = hash(x * 13 + q * 5, y * 29 + k);
      if (hs > 0.55) continue;
      const t = 0.12 + hs * 1.4, px = x0 + t * HW, py = y0 + t * HH * k + dh + 0.8, a = 1.4 + hs * 3;
      g.fillStyle = rgba(TH.shadow, 0.35); g.beginPath(); g.ellipse(px + 1, py + 0.8, a * 1.2, a * 0.6, 0, 0, TAU); g.fill();
      g.fillStyle = k > 0 ? TH.soil[3] : TH.soil[2]; g.beginPath(); g.ellipse(px, py - 0.4, a, a * 0.7, 0, 0, TAU); g.fill();
      g.fillStyle = rgba(TH.soil[4], 0.8); g.beginPath(); g.ellipse(px - a * 0.25, py - a * 0.4, a * 0.5, a * 0.26, 0, 0, TAU); g.fill();
    }
  }
  if (edge && TH.sea) surf.push(x0, y0 + dh, fx, fy + dh);
}

// Rooftop City: windows with frames and sills, some of them lit in the evening
function windows(TH, B, x0, y0, k, dh, seed) {
  const m = HH / HW * k;
  const quad = (x, y, w, h) => { g.moveTo(x, y); g.lineTo(x + w, y + w * m); g.lineTo(x + w, y + w * m + h); g.lineTo(x, y + h); g.closePath(); };
  let row = 0;
  for (let z = 0; z + ZH <= dh + 0.5; z += ZH, row++) for (const f of [0.14, 0.58]) {
    const x = x0 + f * HW, y = y0 + f * HW * m + z + ZH * 0.42, w = HW * 0.27, h = ZH * 0.46, on = B.lit && hash(seed + row * 3, f * 50) < 0.55;
    g.beginPath(); quad(x - 1, y - 1 - m, w + 2, h + 2); g.fillStyle = k > 0 ? '#f3ede2' : '#c7bfc4'; g.fill();
    g.beginPath(); quad(x, y, w, h); g.fillStyle = on ? '#ffd772' : k > 0 ? '#5b7ba6' : '#435d88'; g.fill();
    if (!on) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.62, y + w * 0.62 * m); g.lineTo(x, y + h * 0.8); g.closePath(); g.fillStyle = 'rgba(200,230,255,0.4)'; g.fill(); }
    g.strokeStyle = on ? 'rgba(140,80,20,0.6)' : 'rgba(255,255,255,0.75)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(x + w / 2, y + (w / 2) * m); g.lineTo(x + w / 2, y + (w / 2) * m + h); g.stroke();
    g.beginPath(); quad(x - 1.6, y + h + 0.6 - 1.6 * m, w + 3.2, 1.5); g.fillStyle = k > 0 ? '#ffffff' : '#d5cfd4'; g.fill();
  }
}
// four steps with light treads, between two low walls
function stairs(TH, x0, y0, x1, y1, dh, k) {
  const at = (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t], [ax, ay] = at(0.12), [bx, by] = at(0.88), n = 4, dark = k > 0 ? 0.16 : 0.3;
  for (let q = 0; q < n; q++) {
    const a = (dh * q) / n, b = (dh * (q + 1)) / n;
    g.beginPath(); g.moveTo(ax, ay + a); g.lineTo(bx, by + a); g.lineTo(bx, by + b + 0.4); g.lineTo(ax, ay + b + 0.4); g.closePath();
    g.fillStyle = mix(TH.path, TH.shadow, dark + 0.04 * q); g.fill();
    g.strokeStyle = k > 0 ? TH.kerb[0] : mix(TH.kerb[0], TH.shadow, 0.15); g.lineWidth = 1.5; g.lineCap = 'butt';
    g.beginPath(); g.moveTo(ax, ay + a + 0.6); g.lineTo(bx, by + a + 0.6); g.stroke();
  }
  for (const [t0, t1] of [[0.03, 0.12], [0.88, 0.97]]) {
    const [p, q] = at(t0), [r, s] = at(t1);
    g.beginPath(); g.moveTo(p, q - 1.6); g.lineTo(r, s - 1.6); g.lineTo(r, s + dh); g.lineTo(p, q + dh); g.closePath();
    g.fillStyle = k > 0 ? TH.kerb[0] : mix(TH.kerb[0], TH.shadow, 0.22); g.fill();
    g.strokeStyle = rgba(TH.shadow, 0.35); g.lineWidth = 0.7; g.stroke();
  }
}

// a path: paving with a raised kerb wherever it ends, rounded at the corners
function pave(TH, B, x, y, i, z, kind) {
  const P = (a, b) => inB(a, b) && (S.path[idx(a, b)] || S.occ[idx(a, b)]);
  const open = [!P(x - 1, y), !P(x, y - 1), !P(x + 1, y), !(P(x, y + 1) || (y + 1 >= N && x === S.ent.x))];
  const shape = (e, r, up = 0) => {
    // the outline, e tiles in from every open side; where two of them meet it turns with radius r
    // (up: how far it will be raised, in tiles along both axes, so it still ends exactly where the next tile begins)
    const a = open[0] ? e : up - 0.004, b = open[1] ? e : up - 0.004, c = open[2] ? 1 - e : 1.004 + up, d = open[3] ? 1 - e : 1.004 + up;
    g.beginPath();
    if (open[0] && open[1]) { mt(a, b + r); qt(a, b, a + r, b); } else mt(a, b);
    if (open[1] && open[2]) { lt(c - r, b); qt(c, b, c, b + r); } else lt(c, b);
    if (open[2] && open[3]) { lt(c, d - r); qt(c, d, c - r, d); } else lt(c, d);
    if (open[3] && open[0]) { lt(a + r, d); qt(a, d, a, d - r); } else lt(a, d);
    g.closePath();
  };
  const q = kind === 2, any = open[0] || open[1] || open[2] || open[3];
  const kerb = q ? ['#eaf4ff', '#5f8fc4'] : TH.kerb, stone = q ? B.queue(z) : B.pave(z);
  if (any) {
    shape(0.0, 0.34); g.fillStyle = rgba(TH.shadow, 0.2); g.fill(); // the ground is worn and shaded beside it
    shape(0.035, 0.32); g.fillStyle = kerb[1]; g.fill();
    g.save(); g.translate(0, -1.6); shape(0.035, 0.32, 0.05); g.fillStyle = kerb[0]; g.fill(); g.restore();
    shape(0.115, 0.26);
  } else dia();
  if (any) { g.fillStyle = stone; g.fill(); } else seal(stone);
  // the same broad light and shade as the ground, only fainter
  g.globalAlpha = 0.45; g.fillStyle = B.broad(z); g.fill(); g.globalAlpha = 1;
  if (any && B.fine) {
    // the kerb throws a thin shadow on the paving inside its two back sides
    g.strokeStyle = 'rgba(70,45,30,0.3)'; g.lineWidth = 1.2; g.lineCap = 'butt'; g.beginPath();
    if (open[0]) { mt(0.125, open[3] ? 0.86 : 1); lt(0.125, open[1] ? 0.3 : 0); }
    if (open[1]) { mt(open[0] ? 0.3 : 0, 0.125); lt(open[2] ? 0.7 : 1, 0.125); }
    g.stroke();
    // kerb stones
    g.strokeStyle = rgba(kerb[1], 0.9); g.lineWidth = 0.8; g.beginPath();
    for (let k = 0; k < 4; k++) if (open[k]) for (const t of [0.25, 0.5, 0.75]) {
      const p = k === 0 ? [0.035, t, 0.115, t] : k === 1 ? [t, 0.035, t, 0.115] : k === 2 ? [0.885, t, 0.965, t] : [t, 0.885, t, 0.965];
      g.moveTo(sx + (p[0] - p[1]) * HW, sy + (p[0] + p[1]) * HH - 1.6); g.lineTo(sx + (p[2] - p[3]) * HW, sy + (p[2] + p[3]) * HH - 1.6);
    }
    g.stroke();
  }
  // inner corners: the kerbs of the two neighbours meet here
  const D = (a, b) => inB(x + a, y + b) && !P(x + a, y + b);
  for (const [k, on] of [[0, !open[0] && !open[1] && D(-1, -1)], [1, !open[1] && !open[2] && D(1, -1)], [2, !open[2] && !open[3] && D(1, 1)], [3, !open[3] && !open[0] && D(-1, 1)]]) {
    if (!on) continue;
    g.beginPath(); corner(k, 0.13, false); g.fillStyle = kerb[1]; g.fill();
    g.save(); g.translate(0, -1.6); g.beginPath(); corner(k, 0.12, false); g.fillStyle = kerb[0]; g.fill(); g.restore();
  }
  if (q) {
    // a queue line: posts with a rope along its open sides
    g.strokeStyle = rgba('#2f6fb4', 0.35); g.lineWidth = 2.4; g.setLineDash([4, 5]);
    g.beginPath(); mt(0.5, 0.06); lt(0.5, 0.94); mt(0.06, 0.5); lt(0.94, 0.5); g.stroke(); g.setLineDash([]);
    const rope = (u0, v0, u1, v1) => {
      const ax = sx + (u0 - v0) * HW, ay = sy + (u0 + v0) * HH, bx = sx + (u1 - v1) * HW, by = sy + (u1 + v1) * HH, mx = (ax + bx) / 2, my = (ay + by) / 2;
      for (const [px, py] of [[ax, ay], [mx, my], [bx, by]]) {
        g.fillStyle = 'rgba(25,30,70,0.25)'; g.beginPath(); g.ellipse(px + 1.6, py + 0.3, 2.6, 1.2, 0, 0, TAU); g.fill();
        g.fillStyle = '#e8eef7'; g.fillRect(px - 0.9, py - 9, 1.8, 9); g.fillStyle = '#8d9ab3'; g.fillRect(px + 0.2, py - 9, 0.7, 9);
        g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(px, py - 9.6, 1.5, 0, TAU); g.fill();
      }
      g.strokeStyle = '#d63a5f'; g.lineWidth = 1.5; g.lineCap = 'round'; g.beginPath();
      g.moveTo(ax, ay - 8); g.quadraticCurveTo((ax + mx) / 2, (ay + my) / 2 - 4.6, mx, my - 8); g.quadraticCurveTo((bx + mx) / 2, (by + my) / 2 - 4.6, bx, by - 8); g.stroke();
    };
    if (open[0]) rope(0.07, 0, 0.07, 1);
    if (open[1]) rope(0, 0.07, 1, 0.07);
    if (open[2]) rope(0.93, 0, 0.93, 1);
    if (open[3]) rope(0, 0.93, 1, 0.93);
  }
}

// water inside the park
function lake(TH, B, x, y, i, z, wat) {
  const w = [wat(0), wat(1), wat(2), wat(3)], out = [x === 0, y === 0, x === N - 1, y === N - 1];
  const land = w.map((v, k) => !v && !out[k]);
  dia(); seal(B.lake(z));
  const shore = land[0] || land[1] || land[2] || land[3];
  g.globalAlpha = shore ? 0.8 : 0.34; g.fillStyle = B.net; g.fill(); g.globalAlpha = 1;
  // the banks round off the corners of the lake
  g.beginPath();
  let any = false;
  for (let k = 0; k < 4; k++) if (land[k] && land[(k + 1) % 4]) { corner([0, 1, 2, 3][k] === 3 ? 3 : k, 0.46, true); any = true; }
  if (any) { g.fillStyle = B.shore; g.fill(); g.fillStyle = rgba(TH.shore[0], 0.32); g.fill(); }
  if (shore && B.fine) {
    // the banks behind throw their shade on the water, and little waves run up all round
    if (land[0] || land[1]) { g.beginPath(); if (land[0]) strip(0, 0.13, x, y, 0.4); if (land[1]) strip(1, 0.13, x, y, 0.4); g.fillStyle = rgba(TH.shadow, 0.22); g.fill(); }
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [d, a, lw] of [[0.1, 0.85, 1.7], [0.26, 0.38, 1.2]]) {
      g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = lw; g.beginPath();
      for (let k = 0; k < 4; k++) if (land[k]) edgeLine(k, d, x, y, 0.8);
      g.stroke();
    }
  }
  if (S.path[i]) return; // (the bridge over it is drawn with the things that stand on the ground)
  const hs = hash(x * 3 + 1, y * 5 + 2);
  if (!B.detail || !shore) return;
  if (hs < 0.3 && (TH.decor === 'meadow' || TH.decor === 'tropic')) lilies(TH, x, y, hs);
  else if (hs > 0.72 && TH.decor !== 'snow' && TH.decor !== 'city') reeds(TH, land, x, y);
  else if (TH.decor === 'snow' && hs < 0.5) {
    for (let k = 0; k < 3; k++) {
      const u = 0.25 + hash(x + k, y * 3) * 0.5, v = 0.25 + hash(y + k * 3, x) * 0.5, q = 0.08 + hash(k, x * y) * 0.09;
      for (const [dy, c] of [[1.6, '#a9cde4'], [0, '#f4fbff']]) { g.fillStyle = c; g.beginPath(); for (let n = 0; n < 6; n++) { const a = n * 1.05 + k, r = q * (0.8 + hash(n, k + x) * 0.4); lt(u + Math.cos(a) * r, v + Math.sin(a) * r); } g.save(); g.translate(0, dy); g.closePath(); g.fill(); g.restore(); }
    }
  }
}
function lilies(TH, x, y, hs) {
  const n = 3 + ((hs * 40) % 4 | 0);
  for (let k = 0; k < n; k++) {
    const u = 0.22 + hash(x * 5 + k, y) * 0.56, v = 0.22 + hash(y * 7 + k, x + 3) * 0.56, px = sx + (u - v) * HW, py = sy + (u + v) * HH, r = 2.6 + hash(k, x + y) * 2.2, a = hash(k + 9, x) * 6;
    g.fillStyle = 'rgba(10,50,80,0.25)'; g.beginPath(); g.ellipse(px + 0.8, py + 0.9, r, r * 0.52, 0, 0, TAU); g.fill();
    g.fillStyle = k & 1 ? '#3f9d4c' : '#57b257'; g.beginPath(); g.moveTo(px, py); g.ellipse(px, py, r, r * 0.52, 0, a, a + 5.6); g.closePath(); g.fill();
    if (k % 3 === 0) { g.fillStyle = '#ff9ec4'; g.beginPath(); g.ellipse(px, py - 1, 1.9, 1.3, 0, 0, TAU); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(px, py - 1.5, 1.1, 0.8, 0, 0, TAU); g.fill(); }
  }
}
function reeds(TH, land, x, y) {
  for (let k = 0; k < 4; k++) {
    if (!land[k] || hash(x + k * 3, y) < 0.35) continue;
    for (const [col, off, lw] of [['#3f7d3c', 0, 1.3], ['#6fae4e', 1.1, 1]]) {
      g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath();
      for (let q = 0; q < 6; q++) {
        const t = 0.15 + hash(x * 11 + q, y * 3 + k) * 0.7, d = 0.07 + hash(q, x + y * 2) * 0.13, u = k === 0 ? d : k === 2 ? 1 - d : t, v = k === 1 ? d : k === 3 ? 1 - d : t;
        const px = sx + (u - v) * HW + off, py = sy + (u + v) * HH, l = 6 + hash(q * 3, y) * 6, b = (hash(q, x) - 0.5) * 4;
        g.moveTo(px, py); g.quadraticCurveTo(px, py - l * 0.6, px + b, py - l);
      }
      g.stroke();
    }
    g.fillStyle = '#8a5a35'; g.beginPath();
    for (let q = 0; q < 2; q++) { const t = 0.3 + hash(x * 11 + q, y * 3 + k) * 0.4, u = k === 0 ? 0.12 : k === 2 ? 0.88 : t, v = k === 1 ? 0.12 : k === 3 ? 0.88 : t, px = sx + (u - v) * HW, py = sy + (u + v) * HH - 12; g.moveTo(px + 1.1, py); g.ellipse(px, py, 1.1, 2.4, 0, 0, TAU); }
    g.fill();
  }
}

// ---------- the little things on open ground ----------
const PEB = (px, py, r, c0, c1) => { g.fillStyle = 'rgba(20,20,50,0.22)'; g.beginPath(); g.ellipse(px + r * 0.5, py + r * 0.35, r * 1.15, r * 0.6, 0, 0, TAU); g.fill(); g.fillStyle = c0; g.beginPath(); g.ellipse(px, py, r, r * 0.66, 0, 0, TAU); g.fill(); g.fillStyle = c1; g.beginPath(); g.ellipse(px - r * 0.25, py - r * 0.2, r * 0.5, r * 0.28, 0, 0, TAU); g.fill(); };
function tuft(px, py, l, n, c0, c1) {
  g.lineCap = 'round';
  for (const [c, o, lw] of [[c0, 0, 1.5], [c1, 0.9, 1]]) {
    g.strokeStyle = c; g.lineWidth = lw; g.beginPath();
    for (let k = 0; k < n; k++) { const t = n > 1 ? k / (n - 1) - 0.5 : 0; g.moveTo(px + t * 3.4 + o * 0.4, py); g.quadraticCurveTo(px + t * 4, py - l * 0.7, px + t * l * 1.5 + o, py - l * (1 - Math.abs(t) * 0.7)); }
    g.stroke();
  }
}
function bloom(px, py, r, col, mid) {
  g.fillStyle = col; g.beginPath();
  for (let k = 0; k < 5; k++) { const a = k * 1.257 - 1.57, qx = px + Math.cos(a) * r, qy = py + Math.sin(a) * r * 0.72; g.moveTo(qx + r * 0.62, qy); g.arc(qx, qy, r * 0.62, 0, TAU); }
  g.fill(); g.fillStyle = mid; g.beginPath(); g.arc(px, py, r * 0.55, 0, TAU); g.fill();
}
function decor(TH, B, x, y, i, near) {
  if (!B.fine) return;
  const T = TH.tone, scn = S.scn[i], hs = hash(x, y), pt = (k) => { const u = 0.14 + hash(x * 7 + k * 3, y * 5 + k) * 0.72, v = 0.14 + hash(y * 11 + k * 7, x * 3 + k) * 0.72; return [sx + (u - v) * HW, sy + (u + v) * HH]; };
  // flowers and pebbles gather in places
  const thick = noise()[Math.min(M - 1, y * R + 2) * M + Math.min(M - 1, x * R + 2)], rocky = TH.peak && S.h[i] >= 4;
  if (rocky) { if (hs < 0.4) for (let k = 0; k < 3; k++) { const [a, b] = pt(k); PEB(a, b, 1 + hash(k, x) * 2, '#7a7286', '#a79eb4'); } return; }
  switch (TH.decor) {
    case 'meadow': case 'tropic': {
      const n = hs < 0.36 ? 2 : hs < 0.7 ? 1 : 0;
      for (let k = 0; k < n; k++) { const [a, b] = pt(k); tuft(a, b, 5 + hash(k, y) * 3, 4 + (k & 1), T[0], T[4]); }
      if (scn || near) return;
      if (thick > 0.16 && hs > 0.3) {
        const c = TH.dots[(hash(x >> 2, y >> 2) * 3) | 0], m = 2 + ((hs * 50) % 4 | 0);
        for (let k = 0; k < m; k++) { const [a, b] = pt(k + 3); g.strokeStyle = T[0]; g.lineWidth = 0.9; g.beginPath(); g.moveTo(a, b + 2.6); g.lineTo(a, b); g.stroke(); bloom(a, b - 0.4, 1.25, c, c === '#ffd23f' ? '#f59a1f' : '#ffd23f'); }
      } else if (hs > 0.94) { const [a, b] = pt(9); PEB(a, b, 2.3, '#b9bfc9', '#eef1f5'); PEB(a + 4, b + 1.6, 1.4, '#a3abb8', '#dfe4ea'); }
      else if (hs > 0.9 && TH.decor === 'meadow') { const [a, b] = pt(5); for (const [d, q] of [[0, 1], [3.6, 0.7]]) { g.fillStyle = '#fff4e2'; g.fillRect(a + d - 0.7 * q, b - 2.6 * q, 1.4 * q, 2.8 * q); g.fillStyle = '#e2513f'; g.beginPath(); g.ellipse(a + d, b - 2.6 * q, 2.6 * q, 1.9 * q, 0, Math.PI, 0); g.fill(); g.fillStyle = '#ffffff'; g.fillRect(a + d - 1.2 * q, b - 3.7 * q, 0.8, 0.8); g.fillRect(a + d + 0.7 * q, b - 3.5 * q, 0.8, 0.8); } }
      break;
    }
    case 'desert': case 'canyon': {
      if (hs < 0.17) { const [a, b] = pt(0); tuft(a, b, 5.5, 5, TH.decor === 'desert' ? '#a88a3f' : '#8f7a3a', TH.decor === 'desert' ? '#dfc873' : '#c9b463'); }
      if (scn || near) return;
      if (hs > 0.8) for (let k = 0; k < 4; k++) { const [a, b] = pt(k + 2); PEB(a, b, 0.9 + hash(k, x * 3) * (TH.decor === 'canyon' ? 2.8 : 1.6), T[1], T[4]); }
      else if (hs > 0.77) { const [a, b] = pt(1); g.strokeStyle = '#8a6a42'; g.lineWidth = 1; g.lineCap = 'round'; g.beginPath(); for (let k = 0; k < 5; k++) { const an = -2.7 + k * 0.55; g.moveTo(a, b); g.quadraticCurveTo(a + Math.cos(an) * 3, b + Math.sin(an) * 5, a + Math.cos(an) * 7, b + Math.sin(an) * 6); } g.stroke(); }
      break;
    }
    case 'snow': {
      if (hs < 0.12) { const [a, b] = pt(0); g.strokeStyle = '#8c7a66'; g.lineWidth = 1; g.lineCap = 'round'; g.beginPath(); g.moveTo(a, b); g.lineTo(a - 1, b - 5); g.moveTo(a, b); g.lineTo(a + 2.4, b - 6.4); g.moveTo(a + 1.3, b - 3.4); g.lineTo(a + 4, b - 4.6); g.stroke(); g.fillStyle = '#d6404c'; for (const [c, d] of [[-1, -5], [2.4, -6.4], [4, -4.6]]) { g.beginPath(); g.arc(a + c, b + d, 0.95, 0, TAU); g.fill(); } }
      if (scn || near) return;
      if (hs > 0.86) {
        // a line of footprints
        g.fillStyle = 'rgba(110,145,195,0.55)'; g.beginPath();
        for (let k = 0; k < 6; k++) { const u = 0.12 + k * 0.15, v = 0.4 + (k & 1) * 0.09 + (hs - 0.9) * 3, a = sx + (u - v) * HW, b = sy + (u + v) * HH; g.moveTo(a + 1.5, b); g.ellipse(a, b, 1.5, 0.9, 0.45, 0, TAU); }
        g.fill();
      } else if (hs > 0.74) { const [a, b] = pt(2); g.fillStyle = rgba(T[0], 0.7); g.beginPath(); g.ellipse(a + 1, b + 1.6, 9, 3, 0, 0, TAU); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(a, b, 9, 3.4, 0, 0, TAU); g.fill(); }
      break;
    }
    case 'city': {
      if (S.h[i] % 4 === 3) { // a roof garden
        if (hs < 0.4) { const [a, b] = pt(0); tuft(a, b, 5.5, 4, TH.lawn[0], TH.lawn[4]); }
        if (!scn && !near && hs > 0.75) for (let k = 0; k < 3; k++) { const [a, b] = pt(k + 3); bloom(a, b, 1.25, ['#ffffff', '#ffd23f', '#ff8fab'][(x + y + k) % 3], '#ffd23f'); }
        return;
      }
      if (scn || near) return;
      if (hs > 0.93) { const [a, b] = pt(1); g.fillStyle = '#7a8496'; g.beginPath(); g.ellipse(a, b, 5, 2.5, 0, 0, TAU); g.fill(); g.strokeStyle = '#a7b0bf'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(a - 3.4, b); g.lineTo(a + 3.4, b); g.moveTo(a, b - 1.7); g.lineTo(a, b + 1.7); g.stroke(); }
      else if (hs > 0.88) { g.fillStyle = 'rgba(120,175,225,0.35)'; g.beginPath(); const [a, b] = pt(2); g.ellipse(a, b, 9, 3.6, 0, 0, TAU); g.ellipse(a + 6, b + 2, 5, 2, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(a - 5, b - 1); g.lineTo(a - 1, b - 1); g.stroke(); }
      else if (hs < 0.1) { const [a, b] = pt(0); tuft(a, b, 3.6, 4, '#4f8a4a', '#8fc271'); g.strokeStyle = 'rgba(60,70,95,0.35)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(a - 5, b + 1); g.lineTo(a, b); g.lineTo(a + 6, b + 2.4); g.stroke(); }
      break;
    }
  }
}

// ---------- shadows ----------
// The sun's shadows are kept as a picture of their own (half the ground's scale, one flat colour), laid over the
// ground at a strength that follows the light: long and clear in the sun, faint when it is cloudy or dark.
let shapeOf = null;
/** The renderer gives the outlines of scenery and rides: shapeOf.scenery(code, look) = {cv, s, x, y} (a one-coloured picture, s pixels per unit, its foot at x, y), shapeOf.ride(o) = list of solids. */
export function setShapes(o) { shapeOf = o; }
function shadeOf(m, i, x, y) {
  const code = S.scn[i];
  if (S.path[i] && S.water[i]) { // a bridge
    const a = x + SU * 1.3, b = y + SV * 1.3, z = heff(i);
    m.beginPath(); m.moveTo(isoX(a, b), isoY(a, b, z)); m.lineTo(isoX(a + 1, b), isoY(a + 1, b, z)); m.lineTo(isoX(a + 1, b + 1), isoY(a + 1, b + 1, z)); m.lineTo(isoX(a, b + 1), isoY(a, b + 1, z)); m.closePath(); m.fill();
  }
  if (code && shapeOf) {
    const p = shapeOf.scenery(code, hash(x, y), m.fillStyle);
    if (p) {
      const bx = isoX(x, y), by = isoY(x, y, S.h[i]) + HH, k = 1 / p.s;
      // a flat picture standing on the ground, facing the sun: its width runs across the light, its height along the shadow
      m.save();
      m.transform(-0.27, 0.48, -LX / ZH, -LY / ZH, bx, by);
      m.scale(k, k); m.drawImage(p.cv, -p.x * p.s, -p.y * p.s);
      m.restore();
    }
  }
  const o = S.occ[i] ? S.objs[S.occ[i]] : null;
  if (o && o.x === x && o.y === y && o.kind !== 'coaster' && shapeOf) {
    const cx = o.x + o.w / 2, cy = o.y + o.h / 2, z0 = o.z;
    const P = (u, v, z) => [isoX(cx + u + SU * z, cy + v + SV * z), isoY(cx + u + SU * z, cy + v + SV * z, z0)];
    for (const q of shapeOf.ride(o)) solid(m, q, P);
  }
}
function hull(m, pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), H = [];
  for (const p of pts) { while (H.length > 1 && cr(H[H.length - 2], H[H.length - 1], p) <= 0) H.pop(); H.push(p); }
  const t = H.length + 1;
  for (let k = pts.length - 2; k >= 0; k--) { const p = pts[k]; while (H.length >= t && cr(H[H.length - 2], H[H.length - 1], p) <= 0) H.pop(); H.push(p); }
  m.beginPath(); H.forEach((p, k) => (k ? m.lineTo(p[0], p[1]) : m.moveTo(p[0], p[1]))); m.closePath(); m.fill();
}
// b = box u0 v0 u1 v1 z0 z1, c = round column u v z0 r0 z1 r1, l = pole u0 v0 z0 u1 v1 z1 width, h = upright hoop u v z r side width (side 0: along u, 1: along v), a sphere is a short column
const KZ = 2.24;
function solid(m, q, P) {
  const [t, a, b, c, d, e, f, w] = q;
  if (t === 'b') hull(m, [P(a, b, e), P(c, b, e), P(c, d, e), P(a, d, e), P(a, b, f), P(c, b, f), P(c, d, f), P(a, d, f)]);
  else if (t === 'c') { const pts = []; for (let k = 0; k < 14; k++) { const n = (k / 14) * TAU; pts.push(P(a + Math.cos(n) * d, b + Math.sin(n) * d, c), P(a + Math.cos(n) * f, b + Math.sin(n) * f, e)); } hull(m, pts); }
  else if (t === 'l') { const p = P(a, b, c), r = P(d, e, f); m.lineWidth = w; m.lineCap = 'round'; m.beginPath(); m.moveTo(p[0], p[1]); m.lineTo(r[0], r[1]); m.stroke(); }
  else if (t === 'h') {
    m.lineWidth = f; m.beginPath(); // (d = radius, e = side, f = width)
    for (let k = 0; k <= 28; k++) { const n = (k / 28) * TAU, p = P(e ? a : a + Math.cos(n) * d, e ? b + Math.cos(n) * d : b, c + Math.sin(n) * d * KZ); if (k) m.lineTo(p[0], p[1]); else m.moveTo(p[0], p[1]); }
    m.stroke();
  }
}
const clampN = (v) => Math.max(0, Math.min(N - 1, Math.floor(v)));
const groundAt = (x, y) => heff(idx(clampN(x), clampN(y)));
// the track of a coaster and its supports
function trackShade(m, c) {
  const T = COASTERS[c.ctype], wood = (T.look || c.ctype) === 'wood';
  m.lineCap = 'butt'; m.lineJoin = 'round';
  for (let pi = 0; pi < c.pieces.length; pi++) {
    const p = c.pieces[pi];
    if (isPlat(p)) {
      const cx = p.x + 0.5, cy = p.y + 0.5, g0 = groundAt(cx, cy), Q = (u, v, z) => { const a = cx + u + SU * z, b = cy + v + SV * z; return [isoX(a, b), isoY(a, b, g0)]; };
      const z = p.h0 - g0, u = DX[p.d] ? 0.5 : 0.6, v = DX[p.d] ? 0.6 : 0.5;
      hull(m, [Q(-0.5, -0.5, 0), Q(0.5, -0.5, 0), Q(0.5, 0.5, 0), Q(-0.5, 0.5, 0), Q(-u, -v, z + 2.4), Q(u, -v, z + 2.4), Q(u, v, z + 2.4), Q(-u, v, z + 2.4)]);
      continue;
    }
    const sm = pieceSamples(c, pi), n = sm.length;
    let pen = false;
    m.lineWidth = wood ? 12 : 8; m.beginPath();
    for (let k = 0; k < n; k++) {
      const s = sm[k]; let g0 = groundAt(s.x, s.y), dz = s.z - g0;
      if (dz < 0.3) { pen = false; continue; }
      let a = s.x + SU * dz, b = s.y + SV * dz;
      const g1 = groundAt(a, b); // the shadow falls on the ground it reaches, which may be higher or lower
      if (g1 !== g0) { g0 = g1; dz = Math.max(0, s.z - g0); a = s.x + SU * dz; b = s.y + SV * dz; }
      const X = isoX(a, b), Y = isoY(a, b, g0);
      if (pen) m.lineTo(X, Y); else { m.moveTo(X, Y); pen = true; }
    }
    m.stroke();
    if (p.t === 'loop' || p.t === 'cork') continue;
    // supports
    m.lineWidth = wood ? 2.4 : 3; m.beginPath();
    for (const k of wood ? [0, n >> 2, n >> 1, (3 * n) >> 2] : [n >> 1]) {
      const s = sm[k], g0 = groundAt(s.x, s.y), dz = s.z - g0;
      if (dz < 0.6) continue;
      m.moveTo(isoX(s.x, s.y), isoY(s.x, s.y, g0)); m.lineTo(isoX(s.x + SU * dz, s.y + SV * dz), isoY(s.x + SU * dz, s.y + SV * dz, g0));
    }
    m.stroke();
  }
}

// ---------- around the park ----------
// The sea, or the desert going on: fixed to the world, with a few islands, rocks and boats to look at.
const PAD = 44, FAR = N + PAD * 2; // tiles shown around the park by the small picture below
let farCv = null, farName = '';
function farPicture(TH) {
  if (farCv && farName === TH.name) return farCv;
  if (!farCv) { farCv = document.createElement('canvas'); farCv.width = farCv.height = FAR * 2; }
  farName = TH.name;
  const q = farCv.getContext('2d'), im = q.createImageData(FAR * 2, FAR * 2), D = im.data, C = (TH.sea || [TH.dune[1], TH.dune[1], TH.dune[0]]).map(parse);
  for (let y = 0; y < FAR * 2; y++) for (let x = 0; x < FAR * 2; x++) {
    const u = x / 2 - PAD, v = y / 2 - PAD, o = (y * FAR * 2 + x) * 4;
    const nz = Math.sin(u * 0.31 + v * 0.17) * 0.5 + Math.sin(v * 0.43 - u * 0.21) * 0.4 + Math.sin((u + v) * 0.9) * 0.18;
    const d = Math.hypot(Math.max(0, -u, u - N), Math.max(0, -v, v - N)) + nz * (TH.sea ? 0.9 : 2);
    const a = Math.min(1, Math.max(0, d / (TH.sea ? 3.6 : 14))), b = Math.min(1, Math.max(0, (d - 3) / 16));
    for (let k = 0; k < 3; k++) { const s = C[0][k] + (C[1][k] - C[0][k]) * a; D[o + k] = s + (C[2][k] - s) * b; }
    D[o + 3] = 255;
  }
  q.putImageData(im, 0, 0);
  return farCv;
}
function backdrop(TH, B, x0, y0, x1, y1) {
  g.fillStyle = TH.sea ? TH.sea[2] : TH.dune[0]; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  const cv = farPicture(TH), m = floorAt(2, SEA);
  g.save(); g.transform(m[0], m[1], m[2], m[3], isoX(-PAD, -PAD), isoY(-PAD, -PAD, SEA)); g.imageSmoothingEnabled = true; g.drawImage(cv, 0, 0); g.restore();
  if (TH.sea) {
    g.globalAlpha = 0.5; g.fillStyle = B.net; g.fillRect(x0, y0, x1 - x0, y1 - y0); g.globalAlpha = 1;
    g.fillStyle = patternOf(g, texture(TH.name + 'waves', 512, 256, B.s, waves(rgba(mix(TH.sea[0], '#ffffff', 0.55), 0.6), rgba(mix(TH.sea[2], '#0a2050', 0.3), 0.28))), [1, 0, 0, 1, 0, 0]);
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
  } else {
    g.globalAlpha = 0.75; g.fillStyle = patternOf(g, texture(TH.name + 'far', 384, 384, B.s, LAND.sand(TH.land === 'earth' ? TH.tone : [TH.tone[0], TH.tone[1], TH.dune[1], TH.dune[2], TH.tone[4]])), [1, 0, 0, 1, 0, 0]);
    g.fillRect(x0, y0, x1 - x0, y1 - y0); g.globalAlpha = 1;
  }
  // things far out: one spot in every 9 x 9 tiles may hold one
  const G = 9;
  for (let d = -2 * PAD / G; d <= (2 * N + 2 * PAD) / G; d++) for (let a = Math.floor(-PAD / G); a <= (N + PAD) / G; a++) {
    const b = Math.round(d - a), hs = hash(a + 50, b + 70);
    const u = a * G + 2 + hash(a, b + 5) * 5, v = b * G + 2 + hash(b, a + 9) * 5, out = Math.max(-u, u - N, -v, v - N);
    if (out < 5 || out > PAD || hs > (TH.sea ? 0.55 : 0.7)) continue;
    const px = isoX(u, v), py = isoY(u, v, SEA);
    if (px < x0 - 190 || px > x1 + 190 || py < y0 - 90 || py > y1 + 170) continue;
    farThing(TH, B, px, py, (hs * 100) % 1, hash(b * 3, a * 7), out);
  }
}
function isle(px, py, w, col0, col1, foam) {
  if (foam) {
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(px, py + 2, w * 1.3, w * 0.6, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.ellipse(px, py + 1.4, w * 1.1, w * 0.5, 0, 0, TAU); g.fill();
  }
  g.fillStyle = col0; g.beginPath(); g.ellipse(px, py, w, w * 0.45, 0, 0, TAU); g.fill();
  g.fillStyle = col1; g.beginPath(); g.ellipse(px - w * 0.04, py - w * 0.09, w * 0.78, w * 0.32, 0, 0, TAU); g.fill();
}
const plant = (id, x, y, look) => { if (shapeOf) shapeOf.draw(g, SCN[id], x, y, look); };
function farThing(TH, B, px, py, k, q, out) {
  if (TH.sea) {
    if (TH.town && k < 0.55) { block(TH, B, px, py, q, out); return; }
    if (k < 0.4) {
      // an island with trees
      const w = 34 + q * 38;
      if (TH.decor === 'snow') { isle(px, py, w, '#b9d6ec', '#ffffff', true); for (const [a, b] of [[-0.35, -0.1], [0.1, -0.18], [0.4, 0]]) plant('snowpine', px + a * w, py + b * w, q); }
      else {
        isle(px, py, w, TH.shore[1], TH.shore[3], true);
        g.fillStyle = TH.tone[1]; g.beginPath(); g.ellipse(px, py - w * 0.12, w * 0.6, w * 0.24, 0, 0, TAU); g.fill(); g.fillStyle = TH.tone[3]; g.beginPath(); g.ellipse(px - w * 0.05, py - w * 0.17, w * 0.48, w * 0.17, 0, 0, TAU); g.fill();
        const id = TH.decor === 'tropic' ? 'palm' : q < 0.5 ? 'pine' : 'oak';
        for (const [a, b] of [[0.05, -0.26], [-0.32, -0.14], [0.36, -0.1], [-0.02, -0.03]]) plant(id, px + a * w, py + b * w, (q * 7 + a) % 1 < 0 ? 0.4 : (q * 7 + a) % 1);
      }
    } else if (k < 0.75) {
      // rocks in the surf
      const n = 2 + ((q * 3) | 0), c = TH.decor === 'snow' ? ['#a9cbe6', '#e3f2fc', '#ffffff'] : [TH.soil[1], TH.soil[2], TH.soil[4]];
      for (let j = 0; j < n; j++) {
        const x = px + (j - n / 2) * 15 + q * 6, y = py + (j % 2) * 6, h = 9 + hash(j, (q * 99) | 0) * 15, w = 7 + hash(j + 4, (q * 77) | 0) * 6;
        g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(x, y + 1.5, w * 1.45, w * 0.6, 0, 0, TAU); g.fill();
        g.fillStyle = c[1]; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w * 0.6, y - h * 0.8); g.lineTo(x + w * 0.1, y - h); g.lineTo(x + w * 0.2, y + w * 0.4); g.closePath(); g.fill();
        g.fillStyle = c[0]; g.beginPath(); g.moveTo(x + w * 0.1, y - h); g.lineTo(x + w * 0.75, y - h * 0.55); g.lineTo(x + w, y); g.lineTo(x + w * 0.2, y + w * 0.4); g.closePath(); g.fill();
        g.fillStyle = c[2]; g.beginPath(); g.moveTo(x - w * 0.6, y - h * 0.8); g.lineTo(x + w * 0.1, y - h); g.lineTo(x + w * 0.75, y - h * 0.55); g.lineTo(x, y - h * 0.55); g.closePath(); g.fill();
      }
    } else {
      // a lighthouse on its rock
      if (q > 0.4 || TH.town) return;
      isle(px, py, 24, TH.soil[1], TH.soil[3], true);
      const t = (y0, y1, a, b, c, d) => { g.fillStyle = c; g.beginPath(); g.moveTo(px - a, py + y0); g.lineTo(px - b, py + y1); g.lineTo(px + b, py + y1); g.lineTo(px + a, py + y0); g.closePath(); g.fill(); g.fillStyle = d; g.beginPath(); g.moveTo(px + a * 0.2, py + y0); g.lineTo(px + b * 0.2, py + y1); g.lineTo(px + b, py + y1); g.lineTo(px + a, py + y0); g.closePath(); g.fill(); };
      for (let j = 0; j < 5; j++) t(-6 - j * 9, -15 - j * 9, 7 - j * 0.6, 6.4 - j * 0.6, j & 1 ? '#ffffff' : '#ef476f', j & 1 ? '#cfd6e2' : '#b5344f');
      g.fillStyle = '#3d405b'; g.fillRect(px - 5.4, py - 53, 10.8, 2.4); g.fillStyle = B.lit ? '#fff3b0' : '#ffe680'; g.fillRect(px - 3, py - 59, 6, 6); g.fillStyle = '#b5344f'; g.beginPath(); g.moveTo(px - 4.4, py - 59); g.lineTo(px, py - 64.6); g.lineTo(px + 4.4, py - 59); g.closePath(); g.fill();
    }
    return;
  }
  // dry land: table mountains, dunes, cactuses and rocks
  if (TH.mesa ? k < 0.45 : k < 0.12) {
    const w = 46 + q * 58, h = 26 + q * 34, C = TH.soil;
    g.fillStyle = rgba(TH.shadow, 0.2); g.beginPath(); g.ellipse(px + w * 0.55, py + 3, w * 1.1, w * 0.3, 0, 0, TAU); g.fill();
    const f = (a) => { const p = new Path2D(), n = 10; p.moveTo(px - w, py); for (let j = 0; j <= n; j++) { const t = j / n; p.lineTo(px - w * 0.74 + t * w * 1.48, py - h + Math.sin(j * 2.1 + q * 9) * 1.6); } p.lineTo(px + w, py); p.quadraticCurveTo(px, py + w * 0.34 * a, px - w, py); p.closePath(); return p; };
    g.save(); const p = f(1); g.clip(p);
    for (let j = 0; j < 9; j++) { g.fillStyle = C[[2, 3, 1, 4, 2, 1, 3, 2, 1][j]]; const yy = py - h - 2 + (j * (h + w * 0.2)) / 9; g.beginPath(); g.moveTo(px - w, yy); for (let t = 0; t <= 8; t++) g.lineTo(px - w + (t * w) / 4, yy + Math.sin(t * 1.4 + j) * 1.5); g.lineTo(px + w, yy + 30); g.lineTo(px - w, yy + 30); g.closePath(); g.fill(); }
    g.fillStyle = rgba(TH.shadow, 0.26); g.beginPath(); g.moveTo(px + w * 0.22, py - h - 4); g.lineTo(px + w * 0.34, py + w * 0.3); g.lineTo(px + w * 1.1, py + w * 0.3); g.lineTo(px + w * 1.1, py - h - 4); g.closePath(); g.fill();
    g.strokeStyle = rgba(C[0], 0.4); g.lineWidth = 1.3; g.beginPath(); for (let j = 0; j < 9; j++) { const a = px - w * 0.8 + j * w * 0.19; g.moveTo(a, py - h + 4 + hash(j, 3) * 8); g.lineTo(a - 1, py - h + 14 + hash(j, 8) * h * 0.7); } g.stroke(); g.restore();
    g.fillStyle = mix(TH.tone[4], TH.tone[3], 0.4); g.beginPath(); g.ellipse(px, py - h, w * 0.75, w * 0.15, 0, 0, TAU); g.fill();
    g.fillStyle = TH.tone[2]; g.beginPath(); g.ellipse(px, py - h + 0.8, w * 0.66, w * 0.11, 0, 0, TAU); g.fill();
  } else if (k < 0.7) {
    // a dune with its lit and its shaded side
    const w = 70 + q * 80, h = 11 + q * 13;
    g.fillStyle = rgba(TH.tone[4], 0.7); g.beginPath(); g.moveTo(px - w, py + 4); g.quadraticCurveTo(px - w * 0.3, py - h * 0.6, px, py - h); g.quadraticCurveTo(px + w * 0.05, py - h * 0.2, px - w * 0.2, py + 6); g.closePath(); g.fill();
    g.fillStyle = rgba(TH.tone[0], 0.34); g.beginPath(); g.moveTo(px, py - h); g.quadraticCurveTo(px + w * 0.4, py - h * 0.2, px + w, py + 5); g.quadraticCurveTo(px + w * 0.3, py + 9, px - w * 0.2, py + 6); g.quadraticCurveTo(px + w * 0.05, py - h * 0.2, px, py - h); g.closePath(); g.fill();
  } else { plant('cactus', px, py, q); plant(TH.mesa ? 'sandstone' : 'rock', px + 26, py + 9, (q * 3) % 1); if (q > 0.5) plant('cactus', px - 22, py + 12, (q * 5) % 1); }
}
// the city goes on across the water: blocks of houses on a quay
function block(TH, B, px, py, q, out) {
  const haze = Math.min(0.5, 0.12 + out * 0.012), W = 50 + q * 14, C = (c) => mix(c, TH.sea[1], haze);
  const P = (u, v, z) => [px + (u - v) * W * 0.5, py + (u + v) * W * 0.25 - z], quad = (a, b, c, d, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.lineTo(...d); g.closePath(); g.fill(); };
  const box = (u0, v0, u1, v1, z0, z1, top, l, r) => { quad(P(u0, v1, z1), P(u1, v1, z1), P(u1, v1, z0), P(u0, v1, z0), C(l)); quad(P(u1, v0, z1), P(u1, v1, z1), P(u1, v1, z0), P(u1, v0, z0), C(r)); quad(P(u0, v0, z1), P(u1, v0, z1), P(u1, v1, z1), P(u0, v1, z1), C(top)); };
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.moveTo(...P(-1.12, -1.12, -1)); g.lineTo(...P(1.12, -1.12, -1)); g.lineTo(...P(1.12, 1.12, -1)); g.lineTo(...P(-1.12, 1.12, -1)); g.closePath(); g.fill();
  box(-1.05, -1.05, 1.05, 1.05, 0, 6, '#c3cad4', '#a2abb9', '#7f899a');
  const walls = [['#c98a6c', '#a1654e'], ['#d9b48a', '#b08a62'], ['#9fb2c9', '#7488a3'], ['#c7a3a0', '#9c7674']];
  let n = 0;
  for (const [a, b] of [[-0.9, -0.9], [0.08, -0.9], [-0.9, 0.08], [0.08, 0.08]]) {
    const hs = hash(n++, (q * 1000) | 0), h = 24 + hs * 42, c = walls[(hs * 40) % 4 | 0];
    box(a, b, a + 0.8, b + 0.8, 6, 6 + h, '#d5dae2', c[0], c[1]);
    for (let z = 13; z < 2 + h; z += 9) for (const t of [0.16, 0.44]) for (const s of [0, 1]) {
      const w = 0.16, on = B.lit && hash(z + n * 7, t * 90 + s) < 0.6, A = s ? (e, y) => P(a + 0.8, b + e, y) : (e, y) => P(a + e, b + 0.8, y);
      quad(A(t, z + 5), A(t + w, z + 5), A(t + w, z), A(t, z), on ? '#ffd772' : s ? '#55688a' : '#6f86ab');
    }
  }
}

// ---------- the kept picture ----------
let cur = null, next = null, spare = null;
const drawn = { h: new Int8Array(N * N), water: new Uint8Array(N * N), path: new Uint8Array(N * N), scn: new Uint8Array(N * N), occ: new Uint16Array(N * N), theme: '' };
let trackSig = '';
let looks = -1, look2 = -1; // S.pv and S.tv the picture shows

/**
 * A new picture round (cx, cy), still to be painted. What an older one of the same kind (from) already shows is copied
 * over, so only the strips the camera is moving towards are left to paint (todo, in the picture's pixels).
 */
function job(TH, w, h, z, dpr, cx, cy, lit, from) {
  const cw = Math.round(w * dpr), ch = Math.round(h * dpr), A = dpr * z;
  const j = spare && spare.cv.width === cw && spare.cv.height === ch ? spare : { cv: document.createElement('canvas'), sh: document.createElement('canvas') };
  if (j === spare) spare = null;
  if (j.cv.width !== cw || j.cv.height !== ch) { j.cv.width = cw; j.cv.height = ch; }
  const sw = Math.ceil(cw / 2), sh = Math.ceil(ch / 2);
  if (j.sh.width !== sw || j.sh.height !== sh) { j.sh.width = sw; j.sh.height = sh; }
  j.g = j.cv.getContext('2d'); j.m = j.sh.getContext('2d');
  Object.assign(j, { TH, A, w, h, z, dpr, cx, cy, lit, d: -1, done: false, E: 2 * Math.round((cw / 2 - cx * A) / 2), F: 2 * Math.round((ch / 2 - cy * A) / 2), surf: [], B: brushes(j.g, TH, A, lit) });
  j.todo = [[0, 0, cw, ch]]; j.clip = false;
  const ox = from ? j.E - from.E : 0, oy = from ? j.F - from.F : 0;
  if (from && from.done && from !== j && from.A === A && from.TH === TH && from.lit === lit && from.cv.width === cw && from.cv.height === ch && Math.abs(ox) < cw * 0.8 && Math.abs(oy) < ch * 0.8) {
    for (const [q, cv, k] of [[j.g, from.cv, 1], [j.m, from.sh, 2]]) {
      q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'copy'; q.drawImage(cv, ox / k, oy / k); q.globalCompositeOperation = 'source-over';
    }
    const a = ox > 0 ? ox : 0, b = ox < 0 ? (cw + ox) & ~1 : cw;
    j.todo = [];
    if (oy) j.todo.push(oy > 0 ? [a, 0, b, oy] : [a, (ch + oy) & ~1, b, ch]);
    if (ox) j.todo.push(ox > 0 ? [0, 0, ox, ch] : [b, 0, cw, ch]);
  }
  j.tiles = 0; for (const t of j.todo) j.tiles += tilesIn(j, t);
  j.done = !j.todo.length;
  return j;
}
/** About how many tiles there are to paint in a part of the picture. */
const tilesIn = (j, [x0, y0, x1, y1]) => ((x1 - x0) / j.A / 64 + 1) * ((y1 - y0) / j.A / HH + 4);
const DEEP = 2 * N + 3; // rows to go through: the shadows of a row come a few rows after it
function setUp(j) {
  j.g.setTransform(j.A, 0, 0, j.A, j.E, j.F); j.m.setTransform(j.A / 2, 0, 0, j.A / 2, j.E / 2, j.F / 2);
  g = j.g; seam = 1 / j.A;
  j.m.fillStyle = j.m.strokeStyle = j.TH.shadow;
}
/** Keeps the painting to a part of the picture (whole pixels, even ones at the inner edges: the shadows have half the size). */
function clipTo(j, [x0, y0, x1, y1]) {
  for (const [q, k] of [[j.g, 1], [j.m, 2]]) { q.save(); q.setTransform(1, 0, 0, 1, 0, 0); q.beginPath(); q.rect(x0 / k, y0 / k, (x1 - x0) / k, (y1 - y0) / k); q.clip(); }
}
const worldBox = (j, [x0, y0, x1, y1]) => [(x0 - j.E) / j.A, (y0 - j.F) / j.A, (x1 - j.E) / j.A, (y1 - j.F) / j.A];
/** Paints on at a picture: about n more tiles. */
function paintOn(j, n) {
  while (j.todo.length && n > 0) {
    if (!j.clip) { clipTo(j, j.todo[0]); j.clip = true; j.d = -1; }
    n = rows(j, n, worldBox(j, j.todo[0]));
    if (j.d < DEEP) break;
    j.g.restore(); j.m.restore(); j.clip = false; j.todo.shift();
  }
  j.done = !j.todo.length;
}
/** Paints rows of tiles, back to front, until about n tiles are done; box = the part of the world to paint. Returns what is left of n. */
function rows(j, n, box) {
  setUp(j);
  const { TH, B, m } = j, [bx0, by0, bx1, by1] = box;
  if (j.d < 0) { surf.length = 0; m.clearRect(bx0, by0, bx1 - bx0, by1 - by0); backdrop(TH, B, bx0, by0, bx1, by1); j.d = 0; }
  const LAG = 2;
  for (; j.d < DEEP && n > 0; j.d++) {
    const d = j.d;
    if (d <= 2 * N - 2) for (let x = Math.max(0, d - N + 1); x <= Math.min(N - 1, d); x++) {
      const y = d - x, i = idx(x, y), he = heff(i), X = isoX(x, y), Y = isoY(x, y, he);
      if (X < bx0 - 40 || X > bx1 + 40 || Y > by1 + 14 || Y + cliffDrop(x, y, i, he) + 8 < by0) continue;
      n--;
      paintTile(TH, B, x, y, i);
      if (d > 0 && hides[i]) { m.globalCompositeOperation = 'destination-out'; m.beginPath(); outlineTile(m, x, y, i, he); m.fill(); m.globalCompositeOperation = 'source-over'; }
    }
    const e = d - LAG;
    if (e >= 0 && e <= 2 * N - 2) for (let x = Math.max(0, e - N + 1); x <= Math.min(N - 1, e); x++) {
      const y = e - x, i = idx(x, y);
      if (!S.scn[i] && !S.occ[i] && !(S.path[i] && S.water[i])) continue;
      const X = isoX(x, y), Y = isoY(x, y, S.h[i]);
      if (X > bx1 + 60 || X < bx0 - 260 || Y < by0 - 110 || Y > by1 + 70) continue;
      shadeOf(m, i, x, y);
    }
  }
  if (j.d >= DEEP) {
    for (const id in S.objs) if (S.objs[id].kind === 'coaster') trackShade(m, S.objs[id]);
    // the surf round the park, in one line with a paler one further out
    if (surf.length) {
      g.lineCap = 'butt';
      for (const [dy, a, lw] of [[5.5, 0.35, 2.2], [0.6, 0.92, 2.8]]) {
        g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = lw; g.beginPath();
        for (let k = 0; k < surf.length; k += 4) {
          const [a0, b0, a1, b1] = surf.slice(k, k + 4);
          g.moveTo(a0, b0 + dy);
          for (let t = 1; t <= 6; t++) { const X = a0 + ((a1 - a0) * t) / 6, w = Math.sin(X * 0.21) * 1.1 + Math.sin(X * 0.53 + 2) * 0.7; g.lineTo(X, b0 + ((b1 - b0) * t) / 6 + dy + w); }
        }
        g.stroke();
      }
    }
  }
  return n;
}
/** How far a tile's cliff faces reach down below its top, in world pixels: as far as the ground in front of it is lower. */
export function cliffDrop(x, y, i, he) {
  return Math.max(0, he - Math.min(y + 1 < N ? heff(i + N) : SEA, x + 1 < N ? heff(i + 1) : SEA)) * ZH + 2 * HH;
}
/** Adds a tile's outline to a path: its top and the faces below it. */
function outlineTile(c, x, y, i, he) {
  const X = isoX(x, y), Y = isoY(x, y, he);
  const dl = Math.max(0, he - (y + 1 < N ? heff(i + N) : SEA)) * ZH, dr = Math.max(0, he - (x + 1 < N ? heff(i + 1) : SEA)) * ZH;
  c.moveTo(X, Y); c.lineTo(X + HW, Y + HH); c.lineTo(X + HW, Y + HH + dr); c.lineTo(X, Y + 2 * HH + dr); c.lineTo(X, Y + 2 * HH + dl); c.lineTo(X - HW, Y + HH + dl); c.lineTo(X - HW, Y + HH); c.closePath();
}

// A tile has to be drawn again over what stands behind it only if it is higher than ground just behind it.
export const hides = new Uint8Array(N * N);
function markHiders() {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = idx(x, y), h = heff(i);
    let hit = 0;
    for (let dy = 0; dy <= 4 && !hit; dy++) for (let dx = 0; dx <= 4; dx++) {
      if ((!dx && !dy) || x - dx < 0 || y - dy < 0) continue;
      if (S.h[idx(x - dx, y - dy)] < h - Math.max(dx, dy) + 1 && S.h[idx(x - dx, y - dy)] < S.h[i]) { hit = 1; break; }
    }
    hides[i] = hit;
  }
}
/** Of those, the ones with something behind them that could stick out over them: only they are drawn again each frame. */
export const covers = new Uint8Array(N * N);
function markCovers() {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = idx(x, y);
    let hit = 0;
    if (hides[i]) for (let dy = 0; dy <= 5 && !hit; dy++) for (let dx = 0; dx <= 5; dx++) {
      if ((!dx && !dy) || dx - dy > 2 || dy - dx > 2 || x - dx < 0 || y - dy < 0) continue;
      const b = idx(x - dx, y - dy);
      if ((S.scn[b] || S.path[b] || S.occ[b] || S.trk.has(b)) && S.h[b] < heff(i) - Math.max(dx, dy) + 1) { hit = 1; break; }
    }
    covers[i] = hit;
  }
}
/** Which tiles look different from what the picture shows: null = nothing, 'all' = start over, or [x0, y0, x1, y1]. */
function changed(TH) {
  if (looks === S.pv && look2 === S.tv && drawn.theme === TH.name) return null;
  const fresh = drawn.theme !== TH.name;
  let x0 = N, y0 = N, x1 = -1, y1 = -1, n = 0, land = false;
  for (let i = 0; i < N * N; i++) {
    const o = S.occ[i];
    if (S.h[i] !== drawn.h[i] || S.water[i] !== drawn.water[i]) land = true;
    else if (S.path[i] === drawn.path[i] && S.scn[i] === drawn.scn[i] && o === drawn.occ[i]) continue;
    const x = i % N, y = (i / N) | 0;
    n++;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    drawn.h[i] = S.h[i]; drawn.water[i] = S.water[i]; drawn.path[i] = S.path[i]; drawn.scn[i] = S.scn[i]; drawn.occ[i] = o;
  }
  // track throws shadows too
  let sig = '';
  for (const id in S.objs) { const c = S.objs[id]; if (c.kind === 'coaster') { sig += id + ':' + c.pieces.length; for (const p of c.pieces) sig += p.t[0] + p.x + ',' + p.y + ',' + p.h1; } }
  const track = sig !== trackSig;
  trackSig = sig; drawn.theme = TH.name; looks = S.pv; look2 = S.tv;
  if (fresh) clearTextures();
  if (land || fresh) markHiders();
  markCovers();
  if (n || fresh) makeBroad(TH);
  if (fresh || n > 220) return 'all';
  return n || track ? { box: n ? [x0, y0, x1, y1] : null, track } : null;
}
/** Repaints only the part of a finished picture round the tiles that changed. */
function patch(j, box) {
  const [x0, y0, x1, y1] = box, a = Math.max(0, x0 - 3), b = Math.max(0, y0 - 3), c = Math.min(N - 1, x1 + 5), d = Math.min(N - 1, y1 + 3);
  let top = 0; for (let y = b; y <= d; y++) for (let x = a; x <= c; x++) top = Math.max(top, S.h[idx(x, y)]);
  const r = [isoX(a, d + 1) - 6, isoY(a, b, top) - 8, isoX(c + 1, b) + 6, isoY(c + 1, d + 1, 0) + 10];
  // whole device pixels, so the rest of the picture is not touched
  const px = [Math.max(0, Math.floor(r[0] * j.A + j.E)) & ~1, Math.max(0, Math.floor(r[1] * j.A + j.F)) & ~1, Math.min(j.cv.width, Math.ceil(r[2] * j.A + j.E)), Math.min(j.cv.height, Math.ceil(r[3] * j.A + j.F))];
  if (px[2] <= px[0] || px[3] <= px[1]) return;
  clipTo(j, px);
  j.B = brushes(j.g, j.TH, j.A, j.lit); j.d = -1;
  rows(j, Infinity, worldBox(j, px));
  j.g.restore(); j.m.restore();
  stale = stale ? [Math.min(stale[0], px[0]), Math.min(stale[1], px[1]), Math.max(stale[2], px[2]), Math.max(stale[3], px[3])] : px;
}
/** Only the shadows again (the track changed, nothing on the ground did). */
function reshade(j) {
  setUp(j);
  const { m } = j, [x0, y0, x1, y1] = worldBox(j, [0, 0, j.cv.width, j.cv.height]);
  m.clearRect(x0, y0, x1 - x0, y1 - y0);
  for (let d = 0; d <= 2 * N - 2; d++) for (let x = Math.max(0, d - N + 1); x <= Math.min(N - 1, d); x++) {
    const y = d - x, i = idx(x, y);
    if (hides[i]) { m.globalCompositeOperation = 'destination-out'; m.beginPath(); outlineTile(m, x, y, i, heff(i)); m.fill(); m.globalCompositeOperation = 'source-over'; }
    if (S.scn[i] || S.occ[i] || (S.path[i] && S.water[i])) { const X = isoX(x, y), Y = isoY(x, y, S.h[i]); if (X < x1 + 60 && X > x0 - 260 && Y > y0 - 110 && Y < y1 + 70) shadeOf(m, i, x, y); }
  }
  for (const id in S.objs) if (S.objs[id].kind === 'coaster') trackShade(m, S.objs[id]);
  stale = [0, 0, j.cv.width, j.cv.height];
}
// Canvas drawing is only recorded at first and painted when the picture is next used. Copying it into a one-pixel
// canvas makes the browser paint what has been drawn so far now, a slice per frame, instead of all at once later.
let settleCv = null;
function settle(cv) {
  if (!settleCv) { settleCv = document.createElement('canvas'); settleCv.width = settleCv.height = 1; }
  settleCv.getContext('2d').drawImage(cv, 0, 0, 1, 1, 0, 0, 1, 1);
}

/**
 * Called once per frame: keeps the picture of the ground up to date and copies it to the screen.
 * v = {w, h, dpr}, cam = {x, y, zoom}, px = the frame's place on screen, steady = frames since the zoom last changed,
 * lit = lamps are on, sun = how strong the sun's shadows are (0 to 1).
 */
const was = [0, 0, 0]; // where the camera was a frame ago, and its zoom
let drift = 0; // for how many frames the zoom has been changing slowly
let bare = 0, wait = 6; // for how many frames of a slow zoom there has been ground beyond the picture, and how many are all right
/** For films (record.js): never show unfinished ground, however long a frame takes. */
export function filming() { wait = 0; }
export function groundFrame(ctx, v, cam, px, steady, lit, sun) {
  const TH = themeOf(S.theme), z = cam.zoom, A = px.a;
  if (!TH.name) for (const k in THEMES) THEMES[k].name = k;
  const spareRoom = Math.round(Math.max(v.w, v.h) * 0.25), W = v.w + 2 * spareRoom, H = v.h + 2 * spareRoom; // the same spare room both ways, also on a narrow phone
  const ch = changed(TH);
  if (ch) next = null;
  if (cur && ch && ch !== 'all') { if (ch.box) patch(cur, ch.box); if (ch.track || !ch.box) reshade(cur); }
  const fits = (j) => Math.abs(cam.x - j.cx) * z <= spareRoom - 2 && Math.abs(cam.y - j.cy) * z <= spareRoom - 2;
  const same = (j) => j && j.A === A && j.w === W && j.h === H && j.dpr === v.dpr && j.lit === lit;
  const swap = (j) => { if (cur && cur !== j) spare = cur; cur = j; next = null; };
  const now = (from) => { const j = job(TH, W, H, z, v.dpr, cam.x, cam.y, lit, from); paintOn(j, Infinity); swap(j); };
  if (!cur || ch === 'all' || cur.TH !== TH) { cur = cur && cur.TH === TH ? cur : null; now(); }
  else if (!same(cur)) {
    // the zoom or the time of day has changed: the old picture is stretched meanwhile
    if (steady >= 3) {
      if (!next || !same(next) || !fits(next)) next = job(TH, W, H, z, v.dpr, cam.x, cam.y, lit);
      paintOn(next, next.tiles / 11); settle(next.cv); settle(next.sh);
      if (next.done) swap(next);
    } else {
      // A long, slow zoom: before the old picture runs out at the edges or gets too coarse, one for the zoom of this moment is
      // painted over a few frames. (A pinch is over before that would help, and has to stay light.)
      const room = (j) => Math.min((j.w / 2 / j.z - Math.abs(cam.x - j.cx)) * z - v.w / 2, (j.h / 2 / j.z - Math.abs(cam.y - j.cy)) * z - v.h / 2);
      if (next && (next.TH !== TH || next.w !== W || next.h !== H || next.dpr !== v.dpr || next.lit !== lit || room(next) < 0)) next = null;
      drift = Math.abs(z / was[2] - 1) < 0.004 || !wait ? drift + 1 : 0;
      const slow = drift > 20 || !wait;
      bare = slow && room(cur) < 0 ? bare + 1 : 0;
      if (bare > wait) { now(); bare = 0; } // (the park changes all the time as well, so none gets finished)
      else if (!next && slow && (room(cur) < spareRoom * 0.45 || z / cur.z > 1.6 || cur.lit !== lit)) next = job(TH, W, H, z, v.dpr, cam.x, cam.y, lit);
      else if (next) { paintOn(next, next.tiles / 12); settle(next.cv); settle(next.sh); if (next.done) swap(next); }
    }
  } else if (!fits(cur)) {
    // the next picture takes over if it is ready; otherwise one is drawn now, in one go
    if (next && next.done && same(next) && fits(next)) swap(next); else now(cur);
  } else {
    // Moving away from the middle of the picture: start the next one, centred further along the way the camera goes,
    // and draw a few rows of it per frame so it is ready before it is needed.
    const dx = (cam.x - cur.cx) * z, dy = (cam.y - cur.cy) * z, q = spareRoom;
    if (next && !same(next)) next = null;
    const fresh = !next && (Math.abs(dx) > q * 0.3 || Math.abs(dy) > q * 0.3); // (copying what is there already is enough for one frame)
    if (fresh) next = job(TH, W, H, z, v.dpr, cam.x + Math.max(-q * 0.6, Math.min(q * 0.6, dx)) / z, cam.y + Math.max(-q * 0.6, Math.min(q * 0.6, dy)) / z, lit, cur);
    if (next) {
      if (!next.done && !fresh) {
        // more tiles per frame the sooner the camera gets to the edge of the picture shown now
        const vx = (cam.x - was[0]) * z * Math.sign(dx), vy = (cam.y - was[1]) * z * Math.sign(dy);
        const frames = Math.min(vx > 0 ? (q - Math.abs(dx)) / vx : 99, vy > 0 ? (q - Math.abs(dy)) / vy : 99);
        paintOn(next, next.tiles / Math.max(1, Math.min(5, frames - 2))); settle(next.cv); settle(next.sh);
      }
      const dOld = Math.hypot(cam.x - cur.cx, cam.y - cur.cy), dNew = Math.hypot(cam.x - next.cx, cam.y - next.cy);
      if (next.done && dNew < dOld && fits(next)) swap(next);
      else if (next.done && dNew > dOld + (q * 0.3) / z) { spare = next; next = null; } // the camera turned back
    }
  }
  was[0] = cam.x; was[1] = cam.y; was[2] = z;
  // copy it
  const j = cur, k = A / j.A, cw = ctx.canvas.width, chh = ctx.canvas.height, X = px.e - j.E * k, Y = px.f - j.F * k;
  sunny(j, sun);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (k === 1) ctx.drawImage(lay, -X, -Y, cw, chh, 0, 0, cw, chh);
  else {
    if (X > 0 || Y > 0 || X + j.cv.width * k < cw || Y + j.cv.height * k < chh) plain(ctx, TH, px, v);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(lay, X, Y, j.cv.width * k, j.cv.height * k);
  }
}
// The picture with its shadows laid over it, as strong as the sun is now. It is only made again when the ground, the
// track or the light has changed, so a frame has one plain copy to do.
let lay = null, layG = null, layOf = null, laySun = -1, stale = null, pat = null, patFor = null;
function sunny(j, sun) {
  const step = Math.round(Math.max(0, sun) * 80) / 80, w = j.cv.width, h = j.cv.height;
  if (!lay) { lay = document.createElement('canvas'); layG = lay.getContext('2d'); }
  if (lay.width !== w || lay.height !== h) { lay.width = w; lay.height = h; layOf = null; }
  if (layOf !== j || laySun !== step) stale = [0, 0, w, h];
  if (!stale) return;
  const x0 = Math.max(0, stale[0] & ~1), y0 = Math.max(0, stale[1] & ~1), sw = Math.min(w, stale[2]) - x0, sh = Math.min(h, stale[3]) - y0, g = layG;
  if (sw > 0 && sh > 0) {
    g.globalCompositeOperation = 'copy'; g.globalAlpha = 1;
    if (sw === w && sh === h) g.drawImage(j.cv, 0, 0);
    else { g.globalCompositeOperation = 'source-over'; g.drawImage(j.cv, x0, y0, sw, sh, x0, y0, sw, sh); }
    g.globalCompositeOperation = 'source-over';
    if (step > 0) { g.globalAlpha = step; g.drawImage(j.sh, x0 / 2, y0 / 2, sw / 2, sh / 2, x0, y0, sw, sh); g.globalAlpha = 1; }
  }
  layOf = j; laySun = step; stale = null; pat = null;
}
/** Draws the tiles listed (x, y, i in turn) once more from the picture, over what stands behind them. */
export function tilesAgain(ctx, list, n = list.length) {
  if (!n || !cur) return;
  const j = cur;
  if (!pat || patFor !== ctx) { pat = ctx.createPattern(lay, 'no-repeat'); pat.setTransform({ a: 1 / j.A, b: 0, c: 0, d: 1 / j.A, e: -j.E / j.A, f: -j.F / j.A }); patFor = ctx; }
  ctx.beginPath();
  for (let k = 0; k < n; k += 3) outlineTile(ctx, list[k], list[k + 1], list[k + 2], heff(list[k + 2]));
  ctx.fillStyle = pat; ctx.fill();
}
// Zooming out quickly can show ground beyond the picture: flat colours stand in for a moment.
function plain(ctx, TH, px, v) {
  ctx.setTransform(px.a, 0, 0, px.a, px.e, px.f);
  const x0 = -px.e / px.a, y0 = -px.f / px.a, x1 = x0 + (v.w * v.dpr) / px.a, y1 = y0 + (v.h * v.dpr) / px.a;
  ctx.fillStyle = TH.sea ? TH.sea[2] : TH.dune[0]; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  ctx.imageSmoothingEnabled = true;
  ctx.save(); const m = floorAt(2, SEA); ctx.transform(m[0], m[1], m[2], m[3], isoX(-PAD, -PAD), isoY(-PAD, -PAD, SEA)); ctx.drawImage(farPicture(TH), 0, 0); ctx.restore();
  for (let d = 0; d <= 2 * N - 2; d++) for (let x = Math.max(0, d - N + 1); x <= Math.min(N - 1, d); x++) {
    const y = d - x, i = idx(x, y), he = heff(i), X = isoX(x, y), Y = isoY(x, y, he), dh = cliffDrop(x, y, i, he) - 2 * HH;
    if (X < x0 - 40 || X > x1 + 40 || Y > y1 || Y + dh + 40 < y0) continue;
    if (dh > 0) { ctx.fillStyle = TH.soil[2]; ctx.fillRect(X - HW, Y + HH, HW, dh + HH); ctx.fillStyle = TH.soil[1]; ctx.fillRect(X, Y + HH, HW, dh + HH); }
    ctx.fillStyle = S.water[i] ? TH.lake[1] : S.path[i] ? TH.path : TH.pal[Math.max(0, Math.min(6, S.h[i]))][0];
    ctx.beginPath(); ctx.moveTo(X, Y - 0.5); ctx.lineTo(X + HW + 0.6, Y + HH); ctx.lineTo(X, Y + 2 * HH + 0.5); ctx.lineTo(X - HW - 0.6, Y + HH); ctx.closePath(); ctx.fill();
  }
}
