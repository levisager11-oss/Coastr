// Coaster tracks and trains: how every piece, support, station and car is drawn.
import { N, DX, DY, COASTERS, TRACK_COLORS, isPlat, wetRide } from './data.js';
import { S, idx } from './world.js';
import { pieceSamples, exitDir, bankAt, corkAngle } from './coaster.js';
import { isoX, isoY, heff, shade, mix } from './iso.js';
import { stationArt } from './station.js';
import { rng } from './paint.js';
import { seated, armColours } from './people.js';
import { night, T as clock, spots, canMake, make } from './draw.js';

let fine = true; // zoomed in far enough for small details to be worth drawing
export function setTrackDetail(on) { fine = on; }

const TAU = Math.PI * 2;
const INK = '#2b2140';
const INKA = 'rgba(40,28,64,0.5)';
const ZO = 0.6; // metres from the centre line of a piece up to its rails
// Each type of tracked ride is drawn in one of six looks (its own, or the one named in COASTERS[type].look).
const GAUGE = { mini: 0.54, wood: 0.66, steel: 0.64, launch: 0.64, flume: 0.66, train: 0.5 }; // half the distance between the rails, metres
const SPINE = { mini: -0.14, wood: -0.2, steel: -0.44, launch: -0.62, flume: -0.3, train: -0.14 }; // where the structure under the rails sits
const lookOf = (c) => COASTERS[c.ctype].look || c.ctype;

const styles = new Map();
/** Colours of a coaster: its type's own, or the paint the player picked, with the shades made from them. */
function styleOf(c) {
  const key = c.ctype + (c.col | 0);
  let st = styles.get(key);
  if (!st) {
    const T = COASTERS[c.ctype], pal = TRACK_COLORS[c.col | 0];
    // paint: a flume keeps its water and a railway its sleepers and rails
    st = !pal ? { ...T } : wetRide(c.ctype) ? { ...T, rail: pal[0], car: pal[2] } : T.kind === 'train' ? { ...T, car: pal[0] } : { ...T, rail: pal[0], tie: pal[1], car: pal[2] };
    const ink = (col, k) => mix(shade(col, -0.45), INK, k);
    st.railLo = shade(st.rail, -0.2); st.railHi = shade(st.rail, 0.55); st.railInk = ink(st.rail, 0.55);
    st.tieHi = shade(st.tie, 0.4); st.tieLo = shade(st.tie, -0.24); st.tieInk = ink(st.tie, 0.6);
    st.supLo = shade(st.sup, -0.2); st.supHi = shade(st.sup, 0.5); st.supFar = shade(st.sup, -0.3); st.supInk = mix(st.sup, INK, 0.6);
    st.carDark = shade(st.car, -0.22); st.carHi = shade(st.car, 0.4); st.carInk = ink(st.car, 0.6);
    // the car's paint from the darkest face (underneath) to the lightest (on top)
    st.carPal = [shade(st.car, -0.42), shade(st.car, -0.29), shade(st.car, -0.19), shade(st.car, -0.09), st.car];
    st.roofLo = [shade(st.car, -0.14), '#e2d6bf'];
    styles.set(key, st);
  }
  return st;
}

// ---------- track geometry ----------
// Everything about a piece that stays the same from frame to frame is worked out once and kept as a
// list of ready paths ("layers"); drawing a piece is then only painting that list.
// when: 0 = always, 1 = only close up, 2 = only from far away.
const wetPlastic = (c) => c.ctype === 'aqua';
const layer = (p, f, s, w, when, cap) => ({ p, f: f || null, s: s || null, w: w || 1, when: when || 0, cap: cap || 'round' });

// A path that knows the box it covers, so a piece can be kept as a ready-made picture (see paintPart).
class BPath extends (typeof Path2D !== 'undefined' ? Path2D : class { moveTo() {} lineTo() {} rect() {} ellipse() {} arc() {} closePath() {} }) {
  constructor() { super(); this.x0 = Infinity; this.y0 = Infinity; this.x1 = -Infinity; this.y1 = -Infinity; }
  b(x, y) { if (x < this.x0) this.x0 = x; if (x > this.x1) this.x1 = x; if (y < this.y0) this.y0 = y; if (y > this.y1) this.y1 = y; }
  moveTo(x, y) { this.b(x, y); super.moveTo(x, y); }
  lineTo(x, y) { this.b(x, y); super.lineTo(x, y); }
  rect(x, y, w, h) { this.b(x, y); this.b(x + w, y + h); super.rect(x, y, w, h); }
  ellipse(x, y, rx, ry, ...a) { this.b(x - rx, y - ry); this.b(x + rx, y + ry); super.ellipse(x, y, rx, ry, ...a); }
  arc(x, y, r, ...a) { this.b(x - r, y - r); this.b(x + r, y + r); super.arc(x, y, r, ...a); }
}

// The same path a little to one side, for the light along an edge.
const shifted = (q, dx, dy = 0) => { const p = new BPath(); if (p.addPath) p.addPath(q, { a: 1, b: 0, c: 0, d: 1, e: dx, f: dy }); p.x0 = q.x0 + dx; p.x1 = q.x1 + dx; p.y0 = q.y0 + dy; p.y1 = q.y1 + dy; return p; };
// A tube along a path: a dark outline, its shaded side, its colour and the light on it. Cut square, so pieces meet cleanly.
function tube(L, q, w, ink, lo, col, hi, over = 1.7) {
  if (ink) L.push(layer(q, null, ink, w + over, 0, 'butt'));
  L.push(layer(q, null, lo, w, 0, 'butt'), layer(shifted(q, -w * 0.09, -w * 0.13), null, col, w * 0.72, 0, 'butt'), layer(shifted(q, -w * 0.17, -w * 0.25), null, hi, w * 0.24, 1, 'butt'));
}
const paintAll = (ctx, part) => paint(ctx, part.L);
function paint(ctx, L) {
  for (let i = 0; i < L.length; i++) {
    const l = L[i];
    if (l.when && (l.when === 1) !== fine) continue;
    if (l.fn) { ctx.save(); l.fn(ctx, 0); ctx.restore(); continue; } // something painted with the pencils of draw.js
    if (l.f) { ctx.fillStyle = l.f; ctx.fill(l.p); }
    if (l.s) { ctx.strokeStyle = l.s; ctx.lineWidth = l.w; ctx.lineCap = l.cap; ctx.stroke(l.p); }
  }
}

// Track does not move, so once the zoom has settled each part of a piece is painted into a small
// picture of its own at the screen's scale and from then on only copied: a few dozen strokes become one
// copy. Pictures are made a few per frame (the rest are drawn as paths meanwhile), only up to a total
// size, and only when they stay small enough on screen; close up the paths are drawn as before.
const pics = { scale: 0, on: false, budget: 0, made: 0, gen: 1, frame: 0, live: [] };
const PIC_BUDGET = 6e6; // pixels, all pictures together (a busy park seen whole needs 1 to 2 million)
const PIC_PER_FRAME = 24;
const PIC_MAX_SCALE = 3;
// make room by letting go of the pictures that have not been on screen for a while
function dropPic(pc) {
  if (pc.dead) return;
  pics.budget += pc.cv.width * pc.cv.height;
  pc.cv.width = pc.cv.height = 0; pc.dead = true;
}
function freePics() {
  const keep = [];
  for (const pc of pics.live) {
    if (pc.dead) continue;
    if (pc.used < pics.frame - 20 || pc.gen !== pics.gen) dropPic(pc); else keep.push(pc);
  }
  pics.live = keep;
}
/** Called once per frame by the renderer with s = screen pixels per world unit. While the zoom is
 *  changing (settled false) the pictures already made are stretched; once it settles they are made
 *  afresh at the new scale, a few per frame, the old ones standing in until then. */
let px = { a: 1, e: 0, f: 0 };
export function trackPictures(s, settled, where) {
  px = where;
  if (settled && s !== pics.scale) { pics.scale = s; pics.gen++; }
  if (!pics.live.length) pics.budget = PIC_BUDGET;
  pics.on = s <= PIC_MAX_SCALE && pics.scale > 0 && pics.scale <= PIC_MAX_SCALE && typeof document !== 'undefined';
  pics.made = 0; pics.frame++;
}
function partBox(L) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const l of L) {
    const p = l.p, m = l.s ? l.w / 2 + 1 : 1;
    if (p.x0 - m < x0) x0 = p.x0 - m; if (p.y0 - m < y0) y0 = p.y0 - m;
    if (p.x1 + m > x1) x1 = p.x1 + m; if (p.y1 + m > y1) y1 = p.y1 + m;
  }
  return x1 > x0 ? [Math.floor(x0), Math.floor(y0), Math.ceil(x1), Math.ceil(y1)] : null;
}
function paintPart(ctx, part) {
  if (pics.on) {
    let pc = part.pic;
    const key = pics.gen * 2 + (fine ? 1 : 0);
    if (pc && pc.dead) pc = part.pic = null;
    if (!pc || pc.key !== key) {
      if (pics.made < PIC_PER_FRAME && canMake()) {
        const box = part.box || (part.box = partBox(part.L));
        const s = pics.scale;
        if (box) {
          // the picture's corner sits on a whole device pixel, so it is copied exactly where its paths
          // would be drawn, and two pieces that meet line up to the pixel
          const dx = Math.floor(box[0] * s), dy = Math.floor(box[1] * s);
          const w = Math.ceil(box[2] * s) - dx, h = Math.ceil(box[3] * s) - dy;
          if (w * h > pics.budget) freePics();
          if (w * h <= pics.budget && w > 0 && h > 0) {
            if (pc) dropPic(pc);
            pics.made++; pics.budget -= w * h;
            const cv = document.createElement('canvas');
            cv.width = w; cv.height = h;
            const g = cv.getContext('2d');
            g.setTransform(s, 0, 0, s, -dx, -dy);
            g.lineJoin = 'round';
            make(() => paint(g, part.L));
            pc = part.pic = { key, cv, dx, dy, s, gen: pics.gen, used: pics.frame };
            pics.live.push(pc);
          }
        }
      }
    }
    if (pc) {
      pc.used = pics.frame;
      if (pc.s === px.a) {
        // made at this very scale: copy it pixel for pixel (px.e and px.f are whole pixels)
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(pc.cv, pc.dx + px.e, pc.dy + px.f);
        ctx.setTransform(px.a, 0, 0, px.a, px.e, px.f);
      } else ctx.drawImage(pc.cv, pc.dx / pc.s, pc.dy / pc.s, pc.cv.width / pc.s, pc.cv.height / pc.s);
      return;
    }
  }
  paint(ctx, part.L);
}

const clampN = (v) => Math.max(0, Math.min(N - 1, Math.floor(v)));
const ground = (xt, yt) => heff(idx(clampN(xt), clampN(yt)));
// Paths and scenery may lie under raised track. No support stands on such a tile: the track spans
// it, so guests do not walk through a column and a fountain is not speared by one. The tiles looked
// at are kept with the drawing, so it is rebuilt only when one of them changes.
const busyAt = (i) => (S.path[i] || S.scn[i] ? 1 : 0);
function geoFresh(g) {
  if (!g || g.tv !== S.tv) return false;
  if (g.pv !== S.pv) {
    for (const [i, v] of g.seen) if (busyAt(i) !== v) return false;
    g.pv = S.pv;
  }
  return true;
}

function buildGeo(c, pi) {
  const p = c.pieces[pi], sm = pieceSamples(c, pi), T = styleOf(c), type = lookOf(c);
  const seen = new Map();
  const busy = (xt, yt) => { const i = idx(clampN(xt), clampN(yt)), v = busyAt(i); seen.set(i, v); return v; };
  const n = sm.length, last = n - 1, d = p.d, ed = exitDir(p);
  const cork = p.t === 'cork', loop = p.t === 'loop', inv = loop || cork, wide = p.t === 'wl' || p.t === 'wr';
  const station = isPlat(p), W = GAUGE[type], SP = SPINE[type], wood = type === 'wood', flume = type === 'flume', rail = type === 'train';
  const endOpen = !c.closed && pi === c.pieces.length - 1;
  const lnx = -DY[d], lny = DX[d]; // left of the direction of travel, on the map

  // A frame at every sample, in metres: the middle between the rails, the direction to the left rail
  // (leaning with banking, rolling in a corkscrew) and "up" as the riders feel it.
  const F = new Float64Array(n * 9);
  // At the two ends the direction is taken across the joint, from the samples of the pieces before and
  // after: both pieces then work out the very same frame there, and their rails and spines meet exactly.
  const np = c.pieces.length, nb = (j) => (j >= 0 && j < np ? j : c.closed && np > 1 ? (j + np) % np : -1);
  const ip = nb(pi - 1), inx = nb(pi + 1);
  const before = ip >= 0 && ip !== pi ? pieceSamples(c, ip) : null, after = inx >= 0 && inx !== pi ? pieceSamples(c, inx) : null;
  for (let k = 0; k < n; k++) {
    const a = k === 0 && before ? before[before.length - 2] : sm[Math.max(0, k - 1)];
    const b = k === last && after ? after[1] : sm[Math.min(last, k + 1)], s = sm[k], u01 = k / last;
    let tx = (b.x - a.x) * 4, ty = (b.y - a.y) * 4, tz = (b.z - a.z) * 2;
    // at the two ends the rails point exactly along the grid, so they meet the next piece without a notch
    if (!inv && (k === 0 || k === last)) { const h = Math.hypot(tx, ty), dd = k ? ed : d; tx = DX[dd] * h; ty = DY[dd] * h; }
    let l = Math.hypot(tx, ty, tz) || 1;
    tx /= l; ty /= l; tz /= l;
    let sx, sy, sz = 0;
    if (loop) { sx = lnx; sy = lny; }
    else if (cork) { const th = corkAngle(u01), co = Math.cos(th); sx = lnx * co; sy = lny * co; sz = Math.sin(th); }
    else {
      const h = Math.hypot(tx, ty) || 1;
      sx = -ty / h; sy = tx / h;
      if (p.bank) { const tan = (bankAt(c, pi, u01) * 2) / 0.52, m = Math.hypot(1, tan); sx /= m; sy /= m; sz = tan / m; }
    }
    let ux = ty * sz - tz * sy, uy = tz * sx - tx * sz, uz = tx * sy - ty * sx;
    l = Math.hypot(ux, uy, uz) || 1;
    const o = k * 9;
    F[o] = s.x * 4; F[o + 1] = s.y * 4; F[o + 2] = s.z * 2 + ZO;
    F[o + 3] = sx; F[o + 4] = sy; F[o + 5] = sz; F[o + 6] = ux / l; F[o + 7] = uy / l; F[o + 8] = uz / l;
  }
  // P(k, b, u): the point b metres to the left of and u metres above the track at sample k (k may lie between two samples)
  let qx = 0, qy = 0, qmx = 0, qmy = 0, qmz = 0;
  const P = (kf, b, u) => {
    let i = Math.floor(kf);
    if (i >= last) i = last - 1;
    if (i < 0) i = 0;
    const t = kf - i, r = 1 - t, o = i * 9, e = o + 9;
    qmx = F[o] * r + F[e] * t + (F[o + 3] * r + F[e + 3] * t) * b + (F[o + 6] * r + F[e + 6] * t) * u;
    qmy = F[o + 1] * r + F[e + 1] * t + (F[o + 4] * r + F[e + 4] * t) * b + (F[o + 7] * r + F[e + 7] * t) * u;
    qmz = F[o + 2] * r + F[e + 2] * t + (F[o + 5] * r + F[e + 5] * t) * b + (F[o + 8] * r + F[e + 8] * t) * u;
    qx = (qmx - qmy) * 8; qy = (qmx + qmy) * 4 - qmz * 8;
  };
  // (it reaches a hair past both ends, so two pieces meet without a gap)
  const run = (q, b, u, k0, k1, ox = 0, oy = 0) => {
    P(k0 - 0.1, b, u); q.moveTo(qx + ox, qy + oy);
    for (let k = k0; k <= k1; k++) { P(k, b, u); q.lineTo(qx + ox, qy + oy); }
    P(k1 + 0.1, b, u); q.lineTo(qx + ox, qy + oy);
  };
  const seg = (q, ka, ba, ua, kb, bb, ub, oy = 0) => { P(ka, ba, ua); q.moveTo(qx, qy + oy); P(kb, bb, ub); q.lineTo(qx, qy + oy); };
  const gx = (xt, yt) => isoX(xt, yt), gy = (xt, yt, z) => isoY(xt, yt, z);

  // --- supports ---
  const supSet = () => ({ dark: new BPath(), light: new BPath(), glint: new BPath(), ink: new BPath(), ring: new BPath(), band: new BPath(), shade: new BPath(), fl: new BPath(), fr: new BPath(), ft: new BPath(), any: false });
  const flush = (L, s) => {
    if (!s.any) return;
    L.push(layer(s.shade, 'rgba(24,16,58,0.2)'), layer(s.fl, '#b9b3c2'), layer(s.fr, '#948da3'), layer(s.ft, '#d9d4e0', 'rgba(40,28,64,0.45)', 0.8));
    L.push(layer(s.dark, T.supLo), layer(s.light, T.sup), layer(s.glint, T.supHi, null, 1, 1));
    L.push(layer(s.ink, null, T.supInk, 1, 1, 'butt'), layer(s.ring, T.sup, T.supInk, 0.9, 1), layer(s.band, T.rail, T.railInk, 0.9, 1));
  };
  // a concrete block that something stands on, r pixels to each side
  const block = (s, x, y, r) => {
    const h = r * 0.62, up = r * 0.5;
    s.shade.moveTo(x + r * 1.9, y); s.shade.ellipse(x + r * 0.45, y + 0.4, r * 1.45, r * 0.72, 0, 0, TAU);
    s.fl.moveTo(x - r, y - up); s.fl.lineTo(x, y + h - up); s.fl.lineTo(x, y + h); s.fl.lineTo(x - r, y); s.fl.closePath();
    s.fr.moveTo(x + r, y - up); s.fr.lineTo(x, y + h - up); s.fr.lineTo(x, y + h); s.fr.lineTo(x + r, y); s.fr.closePath();
    s.ft.moveTo(x - r, y - up); s.ft.lineTo(x, y - h - up); s.ft.lineTo(x + r, y - up); s.ft.lineTo(x, y + h - up); s.ft.closePath();
  };
  // a round column from the ground up to zTop (levels), w pixels thick, on a block of concrete
  const column = (s, xt, yt, zTop, w, foot) => {
    const g = ground(xt, yt);
    if (zTop - g < 0.3 || busy(xt, yt)) return false;
    const x = gx(xt, yt), y0 = gy(xt, yt, zTop), y1 = gy(xt, yt, g), h = w / 2;
    block(s, x, y1, foot);
    const yb = y1 - foot * 0.42;
    s.dark.rect(x - h, y0, w, yb - y0); s.light.rect(x - h, y0, w * 0.64, yb - y0); s.glint.rect(x - h + w * 0.16, y0, w * 0.17, yb - y0);
    s.ink.moveTo(x - h, y0); s.ink.lineTo(x - h, yb); s.ink.moveTo(x + h, y0); s.ink.lineTo(x + h, yb);
    // the plate at the foot, a joint every few metres, and a band in the colour of the track near the top
    s.ring.rect(x - h - 1.4, yb - 1.5, w + 2.8, 1.9);
    for (let z = Math.ceil(g) + 4; z < zTop - 1.6; z += 4) s.ring.rect(x - h - 0.8, gy(xt, yt, z), w + 1.6, 1.9);
    if (zTop - g > 1.4) s.band.rect(x - h - 0.3, y0 + 5.5, w + 0.6, 2.6);
    s.any = true;
    return true;
  };
  // a straight girder between two points on screen, lit along its upper left edge
  const beam = (s, x0, y0, x1, y1, w) => {
    let nx = y0 - y1, ny = x1 - x0;
    const l = (w / 2) / (Math.hypot(nx, ny) || 1);
    nx *= l; ny *= l;
    if (nx + ny > 0) { nx = -nx; ny = -ny; }
    s.dark.moveTo(x0 + nx, y0 + ny); s.dark.lineTo(x1 + nx, y1 + ny); s.dark.lineTo(x1 - nx, y1 - ny); s.dark.lineTo(x0 - nx, y0 - ny); s.dark.closePath();
    s.light.moveTo(x0 + nx, y0 + ny); s.light.lineTo(x1 + nx, y1 + ny); s.light.lineTo(x1 - nx * 0.2, y1 - ny * 0.2); s.light.lineTo(x0 - nx * 0.2, y0 - ny * 0.2); s.light.closePath();
    s.ink.moveTo(x0 + nx, y0 + ny); s.ink.lineTo(x1 + nx, y1 + ny); s.ink.moveTo(x0 - nx, y0 - ny); s.ink.lineTo(x1 - nx, y1 - ny);
    s.any = true;
  };
  const foot = (s, xt, yt, r) => { const g = ground(xt, yt); block(s, gx(xt, yt), gy(xt, yt, g), r); return g + 0.12; };
  // the usual support under sample k: steel stands beside the track and reaches in with an arm, the others stand under it
  const turnSide = p.t === 'l' || p.t === 'wl' ? -1 : p.t === 'r' || p.t === 'wr' ? 1 : 0;
  const post = (s, k) => {
    const o = k * 9;
    if (type === 'steel') {
      let hx = F[o + 3], hy = F[o + 4];
      const hl = Math.hypot(hx, hy) || 1;
      hx /= hl; hy /= hl;
      const side = turnSide || (hx + hy > 0 ? 1 : -1);
      P(k, 0, SP - 0.1);
      const ax = qx, ay = qy, zt = qmz / 2;
      const xt = (qmx + hx * side * 1.3) / 4, yt = (qmy + hy * side * 1.3) / 4;
      if (column(s, xt, yt, zt + 0.14, 5.2, 5.8)) beam(s, gx(xt, yt), gy(xt, yt, zt), ax, ay, 3.6);
    } else {
      P(k, 0, SP - (type === 'mini' ? 0 : 0.12));
      const w = type === 'mini' ? 3 : 4 + Math.min(2.2, (qmz / 2 - ground(qmx / 4, qmy / 4)) * 0.08);
      if (column(s, qmx / 4, qmy / 4, qmz / 2, w, w + 1.2) && type === 'launch') {
        s.ring.rect(qx - 3.8, qy - 1, 7.6, 2.8); // a collar where the truss sits on the column
      }
    }
  };
  // a wooden trestle: bents (two posts with cross beams) every half tile, tied together along the track
  const BW = 0.84;
  const bentAt = (k) => {
    const o = k * 9, bx = F[o + 3] * BW, by = F[o + 4] * BW;
    const lx = (F[o] + bx) / 4, ly = (F[o + 1] + by) / 4, rx = (F[o] - bx) / 4, ry = (F[o + 1] - by) / 4;
    const gl = ground(lx, ly), gr = ground(rx, ry);
    return { lx, ly, rx, ry, top: F[o + 2] / 2 - 0.17, gl, gr, g: Math.max(gl, gr), busy: busy(lx, ly) || busy(rx, ry) };
  };
  const trestle = (L, k0, k1, own) => {
    const far = [new BPath(), new BPath()], near = [new BPath(), new BPath()], cross = new BPath(), feet = supSet();
    let any = false;
    const ln = (q, x0, y0, z0, x1, y1, z1, ox = 0) => { q.moveTo(gx(x0, y0) + ox, gy(x0, y0, z0)); q.lineTo(gx(x1, y1) + ox, gy(x1, y1, z1)); };
    for (let k = k0 - (k0 % 4 ? k0 % 4 - 4 : 0); k < k1 || (k === last && k1 === last && endOpen); k += 4) {
      if (!own(k)) continue;
      const b = bentAt(k);
      if (b.top - b.g < 0.3 || b.busy) continue;
      any = true;
      const lNear = b.lx + b.ly > b.rx + b.ry, L1 = lNear ? near : far, R1 = lNear ? far : near;
      ln(L1[0], b.lx, b.ly, b.top, b.lx, b.ly, b.gl); ln(R1[0], b.rx, b.ry, b.top, b.rx, b.ry, b.gr);
      for (const [x, y, g] of lNear ? [[b.rx, b.ry, b.gr], [b.lx, b.ly, b.gl]] : [[b.lx, b.ly, b.gl], [b.rx, b.ry, b.gr]]) block(feet, gx(x, y), gy(x, y, g), 3);
      feet.any = true;
      let z0 = b.g, flip = ((k >> 2) + pi) & 1;
      for (let z = Math.floor(b.g) + 1; ; z++) {
        const z1 = Math.min(z, b.top), end = z >= b.top - 0.35;
        if (z1 - z0 > 0.45) { if (flip) ln(cross, b.lx, b.ly, z0, b.rx, b.ry, end ? b.top : z1); else ln(cross, b.rx, b.ry, z0, b.lx, b.ly, end ? b.top : z1); flip = !flip; }
        if (end) break;
        ln(cross, b.lx, b.ly, z, b.rx, b.ry, z);
        z0 = z;
      }
      // ribbon boards to the next bent at every level both of them reach
      if (k + 4 > last) continue;
      const e = bentAt(k + 4), g2 = Math.max(b.g, e.g), top = Math.min(b.top, e.top);
      if (e.busy) continue;
      for (let z = Math.floor(g2) + 1; z < top - 0.35; z++) { ln(L1[1], b.lx, b.ly, z, e.lx, e.ly, z); ln(R1[1], b.rx, b.ry, z, e.rx, e.ry, z); }
    }
    if (!any) return;
    flush(L, feet);
    // the side that is further away lies in the shade of the track; the near one is lit
    const lit = shade(T.sup, 0.3);
    L.push(layer(far[1], null, T.supFar, 1.3, 1, 'butt'), layer(far[0], null, T.supInk, 2.8, 1, 'butt'), layer(far[0], null, T.supFar, 1.8, 0, 'butt'));
    L.push(layer(cross, null, T.supInk, 2, 1, 'butt'), layer(cross, null, T.supLo, 1.2, 1, 'butt'));
    L.push(layer(near[1], null, T.supInk, 2.3, 1, 'butt'), layer(near[1], null, T.sup, 1.4, 1, 'butt'));
    L.push(layer(near[0], null, T.supInk, 3.2, 1, 'butt'), layer(near[0], null, T.sup, 2.2, 0, 'butt'), layer(shifted(near[0], -0.5), null, lit, 0.7, 1, 'butt'));
  };
  // --- one stretch of the piece (all of it, or the part on one tile) ---
  const mkPart = (k0, k1, back, front) => {
    const L = [];
    const own = (k) => k >= k0 && (k < k1 || (k === last && k1 === last && endOpen));
    const add = (q, f, s, w, when, cap) => L.push(layer(q, f, s, w, when, cap));
    const rails = (ox, oy) => { const q = new BPath(); run(q, W, 0, k0, k1, ox, oy); run(q, -W, 0, k0, k1, ox, oy); return q; };
    if (back) back(L, k0, k1);
    if (!station && !inv) {
      if (wood) trestle(L, k0, k1, own);
      else {
        const s = supSet(), mid = last >> 1;
        for (const k of wide ? [2, mid, last - 2] : [mid]) if (k >= k0 && k < k1) post(s, k);
        flush(L, s);
      }
    }

    // what lies between the rails
    const across = (q, k, b0, u0, b1, u1) => seg(q, k, b0, u0, k, b1, u1);
    const sheet = (bw, bu) => { const bed = new BPath(); run(bed, bw, bu, k0, k1); for (let k = k1; k >= k0; k--) { P(k, -bw, bu); bed.lineTo(qx, qy); } bed.closePath(); return bed; };
    const nearB = F[3] + F[4] > 0 ? 1 : -1; // which side of the track looks at the viewer
    if (wood) {
      const bw = 0.98, bu = -0.16, side = new BPath(), planks = [new BPath(), new BPath(), new BPath()], gaps = new BPath(), nails = new BPath();
      run(side, bw, bu, k0, k1, 0, 2.2); run(side, -bw, bu, k0, k1, 0, 2.2);
      for (let k = k0; k <= k1; k++) if (own(k)) {
        across(planks[(k * 7 + pi * 3) % 3], k, bw, bu, -bw, bu); across(gaps, k + 0.5, bw, bu, -bw, bu);
        for (const b of [0.88, -0.88]) { P(k, b, bu); nails.rect(qx - 0.35, qy - 0.35, 0.7, 0.7); }
      }
      add(side, null, T.tieInk, 3.2, 0, 'butt'); add(shifted(side, 0, -0.4), null, T.tieLo, 1.8, 1, 'butt');
      add(sheet(bw, bu), T.tieLo);
      planks.forEach((q, j) => add(q, null, [T.tie, shade(T.tie, 0.1), shade(T.tie, -0.09)][j], 3, 0, 'butt'));
      add(gaps, null, T.tieInk, 0.55, 1, 'butt'); add(nails, T.tieInk, null, 1, 1);
    } else if (flume) {
      // a trough of water between two walls; the outside of the near one shows
      const bw = W - 0.04, bu = -0.16, foam = new BPath(), deep = new BPath(), shine = new BPath(), wall = new BPath(), seams = new BPath(), b = nearB * W;
      run(wall, b, 0, k0, k1); for (let k = k1; k >= k0; k--) { P(k, b, -0.62); wall.lineTo(qx, qy); } wall.closePath();
      for (let k = k0; k < k1; k++) if (k % 2 === 0) seg(seams, k, b, 0, k, b, -0.62);
      const mid = new BPath(); run(mid, b, -0.34, k0, k1); const low = new BPath(); run(low, b, -0.62, k0, k1);
      run(deep, -nearB * (bw - 0.1), bu, k0, k1); run(shine, nearB * 0.12, bu, k0, k1);
      for (let k = k0; k < k1; k++) seg(foam, k + 0.15, k & 1 ? 0.3 : -0.26, bu, k + 0.55, k & 1 ? 0.3 : -0.26, bu);
      add(low, null, T.railInk, 1.6, 0, 'butt');
      add(wall, T.railLo); add(mid, null, wetPlastic(c) ? T.car : shade(T.rail, -0.36), wetPlastic(c) ? 2 : 0.8, 1, 'butt'); add(seams, null, 'rgba(40,24,60,0.3)', 0.7, 1, 'butt');
      const far = new BPath(); run(far, -b, 0, k0, k1, 0, 1.6); add(far, null, T.railInk, 4.4, 0, 'butt');
      add(sheet(bw, bu), T.tie); add(deep, null, shade(T.tie, -0.2), 2.6, 1, 'butt'); add(shine, null, shade(T.tie, 0.35), 2.2, 1, 'butt'); add(foam, null, 'rgba(255,255,255,0.75)', 1.2, 1);
    } else if (rail) {
      // a bed of gravel with wooden sleepers across it
      const bw = W + 0.36, bu = SP - 0.04, side = new BPath(), ties = new BPath(), tip = new BPath(), g0 = new BPath(), g1 = new BPath(), R = rng(p.x * 31 + p.y * 7 + pi);
      run(side, bw, bu, k0, k1, 0, 1.6); run(side, -bw, bu, k0, k1, 0, 1.6);
      for (let k = k0; k <= k1; k++) if (own(k)) { across(ties, k, W + 0.2, SP, -W - 0.2, SP); P(k, nearB * (W + 0.2), SP); tip.rect(qx - 1.1, qy, 2.2, 1.1); }
      for (let k = 0; k < (k1 - k0) * 7; k++) { P(k0 + R() * (k1 - k0), (R() * 2 - 1) * (bw - 0.04), bu); (k & 1 ? g0 : g1).rect(qx - 0.6, qy - 0.4, 1.2, 0.8); }
      if (!station) { add(side, null, T.supFar, 2.6, 0, 'butt'); add(sheet(bw, bu), T.sup); add(g0, T.supLo, null, 1, 1); add(g1, T.supHi, null, 1, 1); }
      add(ties, null, T.tieInk, 3.3, 1, 'butt'); add(ties, null, T.tie, 2.5, 0, 'butt'); add(shifted(ties, -0.2, -0.6), null, T.tieHi, 0.7, 1, 'butt'); add(tip, T.tieLo, null, 1, 1);
    } else if (type === 'mini') {
      const ties = new BPath();
      for (let k = k0; k <= k1; k += 1) if (k % 2 === 0 && own(k)) across(ties, k, W + 0.12, SP, -W - 0.12, SP);
      add(ties, null, T.tieInk, 3.8, 0, 'butt'); add(ties, null, T.tie, 2.6, 0, 'butt'); add(shifted(ties, -0.2, -0.6), null, T.tieHi, 0.8, 1, 'butt');
    } else if (type === 'steel') {
      const spine = new BPath(), ties = new BPath(), plates = new BPath();
      run(spine, 0, SP, k0, k1);
      for (let k = k0; k <= k1; k++) if (k % 2 === 0 && own(k)) { P(k, W, 0); ties.moveTo(qx, qy); P(k, 0, SP + 0.08); ties.lineTo(qx, qy); P(k, -W, 0); ties.lineTo(qx, qy); seg(plates, k - 0.14, 0, SP, k + 0.14, 0, SP); }
      tube(L, spine, 5, T.tieInk, T.tieLo, T.tie, T.tieHi);
      add(plates, null, T.tieInk, 6.6, 1, 'butt'); add(plates, null, T.tie, 5.4, 1, 'butt');
      add(ties, null, T.tieInk, 3.2, 1, 'butt'); add(ties, null, T.tie, 2, 0); add(shifted(ties, -0.3, -0.5), null, T.tieHi, 0.6, 1);
    } else {
      // a truss of three tubes laced together in a zigzag
      const spine = new BPath(), lace = new BPath();
      run(spine, 0, SP, k0, k1);
      for (const b of [W, -W]) {
        P(k0, b * (k0 & 1 ? 0 : 1), k0 & 1 ? SP : 0); lace.moveTo(qx, qy);
        for (let k = k0 + 1; k <= k1; k++) { P(k, b * (k & 1 ? 0 : 1), k & 1 ? SP : 0); lace.lineTo(qx, qy); }
      }
      for (let k = k0; k <= k1; k++) if (k % 4 === 0 && own(k)) across(lace, k, W, 0, -W, 0);
      add(lace, null, T.tieInk, 2.5, 1, 'butt'); add(lace, null, T.tie, 1.5);
      tube(L, spine, 3.6, T.tieInk, T.tieLo, T.tie, T.tieHi, 1.5);
    }

    // lift chain, brakes, boosters and the launch
    const cu = wood ? -0.06 : -0.1;
    if (p.chain) {
      const trough = new BPath(), links = new BPath();
      run(trough, 0, cu, k0, k1);
      for (let k = k0; k < k1; k++) for (const j of [0.08, 0.58]) seg(links, k + j, 0, cu, k + j + 0.3, 0, cu);
      add(trough, null, '#3a3e4f', 3.6, 0, 'butt');
      add(links, null, '#dfe4ec', 1.5, 1, 'butt');
      if (!wood && !flume) {
        // a stair with a handrail on the far side of the lift
        const sd = F[3] + F[4] > 0 ? -1 : 1, steps = new BPath(), rail = new BPath();
        const b0 = sd * (W + 0.2), b1 = sd * (W + 0.62);
        for (let k = k0; k < k1; k++) { seg(steps, k + 0.25, b0, -0.1, k + 0.25, b1, -0.1); seg(steps, k + 0.75, b0, -0.1, k + 0.75, b1, -0.1); }
        run(rail, b1, 0.95, k0, k1);
        for (let k = k0; k <= k1; k++) if (k % 2 === 0 && own(k)) seg(rail, k, b1, -0.1, k, b1, 0.95);
        const walk = new BPath(), mid = (b0 + b1) / 2; run(walk, mid, -0.14, k0, k1);
        add(walk, null, '#6f788f', 4.4, 1, 'butt'); add(steps, null, '#d6dce7', 2.1, 1, 'butt');
        add(rail, null, INKA, 2.1, 1, 'butt'); add(rail, null, '#e4e9f1', 1.1, 1, 'butt');
      }
    } else if (p.t === 'photo') {
      // a camera on a post beside the track, looking at the riders, and a striped mark between the rails
      const mark = new BPath(), post = new BPath(), cam = new BPath(), lens = new BPath(), m = last / 2;
      const sd = F[3] + F[4] > 0 ? -1 : 1, b = sd * (W + 0.7);
      for (let j = -2; j <= 2; j++) seg(mark, m + j * 0.5 - 0.12, 0, cu, m + j * 0.5 + 0.12, 0, cu);
      seg(post, m + 1, b, SP - 0.3, m + 1, b, 1.5);
      P(m + 1, b, 1.72);
      cam.rect(qx - 3.6, qy - 2.6, 7.2, 5.2); lens.arc(qx - sd * 1.2, qy + 0.2, 1.5, 0, TAU);
      add(mark, null, '#ffd23f', 3.4, 0, 'butt');
      add(post, null, '#5d6379', 2);
      add(cam, '#2b2d42', INKA, 1); add(lens, '#bfe6ff');
    } else if (p.t === 'brake' || p.t === 'boost' || (T.launch && (pi === 3 || pi === 4) && !inv && c.pieces[0].t === 'station')) {
      const house = new BPath();
      run(house, 0, cu, k0, k1);
      add(house, null, '#3a3e4f', 6.6, 0, 'butt');
      if (p.t === 'brake') {
        // pairs of red brake fins
        const fins = new BPath(), hi = new BPath(), m = last / 8;
        for (const [a0, a1] of [[0.5, 2.5], [3, 5], [5.5, 7.5]]) for (const b of [0.19, -0.19]) {
          seg(fins, a0 * m, b, 0.1, a1 * m, b, 0.1); seg(hi, a0 * m, b, 0.1, a1 * m, b, 0.1, -1);
        }
        add(fins, null, '#f0353f', 2.4, 0, 'butt');
        add(hi, null, '#ffb4a6', 0.8, 1, 'butt');
      } else if (p.t === 'boost') {
        // green arrows pointing the way the train is pushed
        const arrows = new BPath(), m = last / 8;
        for (const tip of [2.1, 4.7, 7.3]) { P((tip - 1.3) * m, 0.44, 0.06); arrows.moveTo(qx, qy); P(tip * m, 0, 0.06); arrows.lineTo(qx, qy); P((tip - 1.3) * m, -0.44, 0.06); arrows.lineTo(qx, qy); }
        add(arrows, null, '#16e6a6', 2.2);
      } else {
        // the launch: a row of glowing blocks down the middle
        const glow = new BPath(), blocks = new BPath();
        run(glow, 0, 0.02, k0, k1);
        for (let k = k0; k < k1; k++) seg(blocks, k + 0.18, 0, 0.04, k + 0.82, 0, 0.04);
        add(glow, null, 'rgba(120,255,235,0.4)', 9, 1, 'butt');
        add(blocks, null, '#e6fffa', 2.8, 0, 'butt');
      }
    }

    // the rails (on a flume the tops of the walls)
    const r = rails(0, 0);
    if (wood) {
      // layers of timber with a strip of steel on top
      add(r, null, T.railInk, 5, 0, 'butt'); add(r, null, T.railLo, 3.6, 0, 'butt'); add(shifted(r, -0.3, -0.5), null, T.rail, 2.4, 0, 'butt'); add(shifted(r, 0, -0.9), null, '#e6ebf3', 1.1, 0, 'butt');
    } else if (rail) { add(r, null, T.railInk, 3.4, 0, 'butt'); add(r, null, T.railLo, 2.2, 0, 'butt'); add(shifted(r, -0.2, -0.4), null, shade(T.rail, 0.3), 1.2, 0, 'butt'); }
    else tube(L, r, type === 'mini' ? 2.8 : flume ? 4 : 3.6, T.railInk, T.railLo, T.rail, T.railHi, 1.8);
    if (k0 === 0 && !station && (type === 'steel' || type === 'launch')) {
      // two lengths of rail are bolted together where pieces meet
      const j = new BPath(); for (const b of [W, -W]) seg(j, -0.02, b, 0, 0.3, b, 0);
      add(j, null, T.railInk, 6.4, 1, 'butt'); const j2 = new BPath(); for (const b of [W, -W]) seg(j2, 0.03, b, 0, 0.25, b, 0); add(j2, null, shade(T.rail, 0.18), 5, 1, 'butt');
    }

    if (wood && !station) {
      // handrails along the side that is further from the viewer
      const hr = new BPath();
      let any = false;
      for (const sd of [1, -1]) {
        let pen = false;
        for (let k = k0; k <= k1; k++) {
          const o = k * 9;
          if (sd * (F[o + 3] + F[o + 4]) > 0.4) { pen = false; continue; }
          P(k, sd * 1.02, 0.7);
          if (pen) { hr.lineTo(qx, qy); any = true; } else { hr.moveTo(qx, qy); pen = true; }
          if (k % 2 === 0 && own(k)) { const x = qx, y = qy; P(k, sd * 1.02, -0.16); hr.lineTo(qx, qy); hr.moveTo(x, y); }
        }
      }
      if (any) { add(hr, null, T.supInk, 2.1, 1, 'butt'); add(hr, null, T.sup, 1.3, 1, 'butt'); }
    }
    if (front) front(L, k0, k1);
    if (!rail && !station) {
      // light bulbs along the side that is seen, two to a tile (see lightsOn)
      L.bulbs = [];
      for (let k = k0; k <= k1; k++) if (k % 2 === 0 && own(k)) { if (wood) P(k, nearB * 0.98, -0.1); else P(k, nearB * (W + 0.05), flume ? -0.1 : 0.04); L.bulbs.push(qx, qy, k >> 1); }
    }
    return L;
  };

  const out = { parts: null, split: false, roof: null, tv: S.tv, pv: S.pv, seen };
  if (loop) {
    // A-frames at both ends hold the loop: legs on each side of the track up to its widest point,
    // and a second pair reaching further up. The legs nearer to the viewer are drawn over the track.
    const far = supSet(), near = supSet(), nearSide = lnx + lny > 0 ? 1 : -1;
    for (const [ka, kb] of [[Math.round(last * 0.32), Math.round(last * 0.41)], [Math.round(last * 0.68), Math.round(last * 0.59)]]) {
      P(ka, 0, SP - 0.15);
      const mx = qmx / 4, my = qmy / 4, ax = qx, ay = qy;
      P(kb, 0, SP - 0.15);
      const bx = qx, by = qy;
      for (const sd of [1, -1]) {
        // no leg stands on a path, a bridge or scenery: it steps out further to the side, or is left out
        const s = sd === nearSide ? near : far, off = [0.42, 0.95, 1.45].find((o) => !busy(mx + lnx * sd * o, my + lny * sd * o));
        if (off === undefined) continue;
        const fx = mx + lnx * sd * off, fy = my + lny * sd * off;
        const g = foot(s, fx, fy, 5.6), x = gx(fx, fy), y = gy(fx, fy, g);
        beam(s, x, y, bx, by, 3.4); beam(s, x, y, ax, ay, 4.4);
      }
    }
    const h = last >> 1, firstNear = (lnx + lny) * -0.15 * Math.sin((TAU * (h >> 1)) / last) > 0;
    const A = mkPart(0, h, firstNear ? null : (L) => flush(L, far), firstNear ? (L) => flush(L, near) : null);
    const B = mkPart(h, last, firstNear ? (L) => flush(L, far) : null, firstNear ? null : (L) => flush(L, near));
    out.parts = firstNear ? [{ cell: -1, L: B }, { cell: -1, L: A }] : [{ cell: -1, L: A }, { cell: -1, L: B }];
    out.farHalf = firstNear ? 1 : 0; // the half drawn first: 0 = the way up (first half of the samples), 1 = the way down
  } else if (wide || cork) {
    // which stretch of the piece lies on which tile, so each tile draws its own part in the right order
    const ranges = new Map();
    for (let k = 0; k < last; k++) {
      const ci = idx(clampN((sm[k].x + sm[k + 1].x) / 2), clampN((sm[k].y + sm[k + 1].y) / 2));
      const r = ranges.get(ci);
      if (r) r[1] = k + 1; else ranges.set(ci, [k, k + 1]);
    }
    let frame = null;
    if (cork) {
      // a column on each side where the track rides on its edge, and a beam between their tops that the crown hangs from
      const ka = Math.round(last / 3), kb = last - ka, zTop = p.h0 + 3.05, cols = [];
      for (const [k, sd] of [[ka, 1], [kb, -1]]) {
        const s = sm[k], xt = s.x + lnx * sd * 0.17, yt = s.y + lny * sd * 0.17;
        cols.push({ k, sd, xt, yt, x: gx(xt, yt), y: gy(xt, yt, zTop), up: !busy(xt, yt) && zTop - ground(xt, yt) >= 0.3 });
      }
      frame = (k0, k1, isNear) => (L) => {
        const s = supSet();
        for (const q of cols) {
          if (q.k < k0 || q.k >= k1 || (q.sd * (lnx + lny) > 0) !== isNear) continue;
          if (!column(s, q.xt, q.yt, zTop, 4.6, 5.6)) continue;
          P(q.k, 0, SP - 0.1);
          beam(s, q.x, qy, qx, qy, 3.2);
        }
        // the beam goes with the tile nearer to the viewer, where it is drawn last; only if both columns stand
        if (isNear && cols[0].up && cols[1].up && (DX[d] + DY[d] > 0 ? k1 === last : k0 === 0)) {
          beam(s, cols[0].x, cols[0].y, cols[1].x, cols[1].y, 3.6);
          P(last / 2, 0, SP);
          beam(s, qx, (cols[0].y + cols[1].y) / 2, qx, qy, 2.6);
        }
        flush(L, s);
      };
    }
    out.parts = [];
    for (const [cell, r] of ranges) out.parts.push({ cell, L: mkPart(r[0], r[1], frame && frame(r[0], r[1], false), frame && frame(r[0], r[1], true)) });
    out.parts.sort((a, b) => (a.cell % N) + ((a.cell / N) | 0) - (b.cell % N) - ((b.cell / N) | 0));
    out.split = true;
  } else if (station) {
    const base = stationParts(c, p, pi, T, out);
    out.parts = [{ cell: -1, L: base.concat(mkPart(0, last)) }];
  } else out.parts = [{ cell: -1, L: mkPart(0, last) }];
  return out;
}

/** Draws one piece, or only the part of it that lies on tile `cell`, or only its part number `only`. */
export function drawPiece(ctx, c, pi, alpha, cell, only) {
  const p = c.pieces[pi];
  let g = p.geo;
  if (!geoFresh(g)) g = p.geo = buildGeo(c, pi);
  if (alpha !== undefined) ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round';
  const parts = g.parts, one = g.split && cell !== undefined;
  for (let i = 0; i < parts.length; i++) {
    if ((one && parts[i].cell !== cell) || (only !== undefined && i !== only)) continue;
    (c.id ? paintPart : paintAll)(ctx, parts[i]);
    if (night > 0.3 && fine && c.id && parts[i].L.bulbs && lit(c)) lightsOn(ctx, parts[i].L.bulbs, c, pi);
  }
  ctx.lineCap = 'round';
  if (alpha !== undefined) ctx.globalAlpha = 1;
}

// In the evening the bulbs along a coaster light up one after another, so the light runs round the track with the trains.
// On a wooden coaster and by the water they simply glow.
const BULB = { mini: '#ffe27a', mouse: '#bfe3ff', wood: '#ffe2a0', spin: '#8ff5dc', steel: '#ffb3c7', launch: '#7dfbe9', hyper: '#ffd08a', flume: '#ffdf9a', aqua: '#a6ecff' };
export const lit = (c) => c.open && c.closed && !c.broken;
const onB = [], offB = [];
function lightsOn(ctx, a, c, pi) {
  const still = c.ctype === 'wood' || c.ctype === 'flume', t = Math.floor(clock * 7);
  onB.length = offB.length = 0;
  for (let i = 0; i < a.length; i += 3) (still || (pi * 4 + a[i + 2] - t) % 4 === 0 ? onB : offB).push(a[i], a[i + 1]);
  const col = BULB[c.ctype] || '#ffe27a';
  if (offB.length) spots(ctx, offB, 1.1, col);
  if (onB.length) { ctx.globalAlpha *= 0.35; spots(ctx, onB, 4.2, col); ctx.globalAlpha /= 0.35; spots(ctx, onB, 1.8, '#fffdf0'); }
}

/** Which half of a loop is drawn first (behind the other): 0 = the way up, 1 = the way down. */
export function loopFarHalf(c, pi) {
  const p = c.pieces[pi];
  if (!geoFresh(p.geo)) p.geo = buildGeo(c, pi);
  return p.geo.farHalf || 0;
}

// A station tile (see station.js): the platform is drawn before the train, the gates and the canopy after it.
function stationParts(c, p, pi, T, out) {
  // the ends of the platform: the station is pieces 0 to 2, a railway's further platforms are as long as they were built
  const np = c.pieces.length, pv = c.pieces[(pi - 1 + np) % np], nx2 = c.pieces[(pi + 1) % np];
  const first = p.t === 'station' ? pi === 0 : !pv || pv.t !== 'stop', end = p.t === 'station' ? pi === 2 : !nx2 || nx2.t !== 'stop';
  const a = stationArt(c.ctype, T, DX[p.d] !== 0, isoX(p.x + 0.5, p.y + 0.5), isoY(p.x + 0.5, p.y + 0.5, p.h0), heff(idx(p.x, p.y)) - p.h0, p.d < 2 ? first : end, p.d < 2 ? end : first, pi);
  out.roof = [{ p: a.box, fn: a.roof, when: 0 }];
  out.live = a.live;
  return [{ p: a.box, fn: a.base, when: 0 }];
}
// The gates and the canopy of a station tile, drawn after the train so they sit in front of and above it.
export function stationRoof(ctx, c, p, time = 0) {
  let g = p.geo;
  if (!geoFresh(g)) g = p.geo = buildGeo(c, c.pieces.indexOf(p));
  if (!g.roof) return;
  ctx.lineJoin = 'round';
  paintPart(ctx, g.roofPart || (g.roofPart = { L: g.roof }));
  if (g.live && fine) { ctx.save(); g.live(ctx, time); ctx.restore(); }
  ctx.lineCap = 'round';
}

// ---------- trains ----------
// Where the car is on screen and its three axes (forward, left, up) in pixels per metre.
let OX = 0, OY = 0, FX = 0, FY = 0, SX = 0, SY = 0, UX = 0, UY = 0;
const mv = (ctx, a, b, u) => ctx.moveTo(OX + a * FX + b * SX + u * UX, OY + a * FY + b * SY + u * UY);
const ln = (ctx, a, b, u) => ctx.lineTo(OX + a * FX + b * SX + u * UX, OY + a * FY + b * SY + u * UY);
const quad = (ctx, a0, b0, u0, a1, b1, u1, a2, b2, u2, a3, b3, u3) => { mv(ctx, a0, b0, u0); ln(ctx, a1, b1, u1); ln(ctx, a2, b2, u2); ln(ctx, a3, b3, u3); ctx.closePath(); };

// Car bodies as side views (forward, up) in metres, listed along the bottom to the front, back over the
// top and down the rear. `taper` narrows single corners (the pointed nose of the launch train).
const CARS = {
  mini: {
    hw: 0.56, top: 0.8, seat: -0.2, back: 0.4, well: [-0.78, 0.7], wellF: [-0.78, 0.36],
    mid: [-0.84, 0.2, 0.84, 0.2, 1, 0.36, 1, 0.64, 0.86, 0.8, -0.86, 0.8, -1, 0.64, -1, 0.36],
    front: [-0.84, 0.2, 0.9, 0.2, 1.12, 0.36, 1.14, 0.6, 0.98, 0.82, 0.5, 0.9, -0.86, 0.8, -1, 0.64, -1, 0.36],
    rear: [-0.84, 0.2, 0.84, 0.2, 1, 0.36, 1, 0.64, 0.86, 0.8, -0.8, 0.86, -1.04, 0.66, -1.04, 0.36],
    chassis: [-0.8, 0.02, 0.8, 0.02, 0.8, 0.22, -0.8, 0.22], cw: 0.4,
    wheels: [0.6, 0.5, 0.08, 1.7], stripe: [0.3, 0.44], seatCol: '#fff1cf', seatLo: '#d9c49a', bar: 0,
  },
  wood: {
    hw: 0.68, top: 0.82, seat: -0.2, back: 0.52, well: [-0.86, 0.78], wellF: [-0.86, 0.42],
    mid: [-1.04, 0.2, 1.04, 0.2, 1.08, 0.32, 1.08, 0.7, 0.98, 0.82, -1.08, 0.82, -1.08, 0.32],
    front: [-1.04, 0.2, 0.96, 0.2, 1.12, 0.34, 1.14, 0.56, 1.02, 0.74, 0.7, 0.84, -1.08, 0.82, -1.08, 0.32],
    rear: [-1, 0.2, 1.04, 0.2, 1.08, 0.32, 1.08, 0.7, 0.98, 0.82, -0.94, 0.92, -1.12, 0.72, -1.12, 0.32],
    chassis: [-0.92, 0.02, 0.92, 0.02, 0.92, 0.22, -0.92, 0.22], cw: 0.5,
    rows: [0.38, -0.44], rowsF: [0.08, -0.56],
    wheels: [0.68, 0.62, 0.08, 1.9], stripe: [0.46, 0.6], seatCol: '#f7e6c4', seatLo: '#c9ad7c', bar: 1,
  },
  steel: {
    hw: 0.54, top: 0.62, seat: -0.2, back: 0.68, well: [-0.82, 0.7], wellF: [-0.82, 0.3],
    mid: [-1, 0.2, 1, 0.2, 1.08, 0.32, 1.04, 0.54, 0.92, 0.62, -0.94, 0.62, -1.08, 0.52, -1.08, 0.32],
    front: [-1, 0.2, 0.98, 0.2, 1.17, 0.27, 1.14, 0.4, 0.42, 0.72, -0.94, 0.62, -1.08, 0.52, -1.08, 0.32],
    rear: [-1, 0.2, 1, 0.2, 1.08, 0.32, 1.04, 0.54, 0.92, 0.62, -0.7, 0.64, -1.14, 0.42, -1.12, 0.3],
    chassis: [-0.9, 0.04, 0.9, 0.04, 0.9, 0.22, -0.9, 0.22], cw: 0.42,
    rows: [0.34, -0.42], rowsF: [0.02, -0.56],
    wheels: [0.7, 0.76, 0.1, 2], bogie: 1, stripe: [0.42, 0.5], seatCol: '#4a4f66', seatLo: '#353a4e', bar: 2, barCol: '#ffb703',
  },
  launch: {
    hw: 0.56, top: 0.52, seat: -0.24, back: 0.6, well: [-0.84, 0.66], wellF: [-0.84, 0.2],
    mid: [-1.08, 0.18, 1.08, 0.18, 1.14, 0.3, 1.08, 0.46, 0.96, 0.52, -0.98, 0.52, -1.14, 0.44, -1.14, 0.3],
    front: [-1.08, 0.18, 1, 0.18, 1.24, 0.23, 1.22, 0.32, 0.3, 0.62, -0.98, 0.52, -1.14, 0.44, -1.14, 0.3],
    taper: [1, 1, 0.42, 0.42, 1, 1, 1, 1],
    rear: [-1.08, 0.18, 1.08, 0.18, 1.14, 0.3, 1.08, 0.46, 0.96, 0.52, -0.9, 0.56, -1.18, 0.4, -1.16, 0.28],
    chassis: [-0.96, 0.04, 0.96, 0.04, 0.96, 0.2, -0.96, 0.2], cw: 0.42,
    rows: [0.34, -0.44], rowsF: [-0.04, -0.6],
    wheels: [0.74, 0.74, 0.1, 1.8], bogie: 1, stripe: [0.3, 0.38], seatCol: '#3a3f55', seatLo: '#2b2f42', bar: 2, barCol: '#f4f6fa', fin: 1,
  },
};
// a log boat: two halves that meet in the middle, no wheels, sitting a little down in the water
CARS.flume = {
  hw: 0.5, top: 0.44, seat: -0.2, back: 0.34, well: [-1.1, 1.1], wellF: [-1.1, 0.8], boat: 1,
  mid: [-1.3, -0.22, 1.3, -0.22, 1.3, 0.44, -1.3, 0.44],
  front: [-1.3, -0.22, 1.1, -0.22, 1.42, -0.04, 1.5, 0.22, 1.36, 0.46, -1.3, 0.44],
  rear: [-1.1, -0.22, 1.3, -0.22, 1.3, 0.44, -1.34, 0.46, -1.48, 0.22, -1.4, -0.04],
  stripe: [0.14, 0.24], seatCol: '#c99b5f', seatLo: '#8a5a35', bar: -1,
};
// version 4: a wild mouse car (one short car with ears) and a round spinning car (turned by car.spin)
CARS.mouse = {
  hw: 0.58, top: 0.78, seat: -0.12, back: 0.46, well: [-0.7, 0.62], wellF: [-0.7, 0.34],
  mid: [-0.84, 0.2, 0.84, 0.2, 1, 0.36, 1, 0.64, 0.86, 0.78, -0.86, 0.78, -1, 0.64, -1, 0.36],
  front: [-0.9, 0.2, 0.92, 0.2, 1.16, 0.36, 1.16, 0.58, 1.0, 0.8, 0.46, 0.88, -0.9, 0.82, -1.04, 0.64, -1.04, 0.36],
  rear: [-0.84, 0.2, 0.84, 0.2, 1, 0.36, 1, 0.64, 0.86, 0.78, -0.8, 0.84, -1.04, 0.66, -1.04, 0.36],
  chassis: [-0.8, 0.02, 0.8, 0.02, 0.8, 0.22, -0.8, 0.22], cw: 0.42,
  rows: [0.08, -0.4], wheels: [0.62, 0.52, 0.08, 1.7], stripe: [0.3, 0.44], seatCol: '#fff1cf', seatLo: '#d9c49a', bar: 0,
};
CARS.spin = {
  hw: 0.82, top: 0.74, seat: 0.05, back: 0.5, well: [-0.66, 0.62], wellF: [-0.66, 0.62], spin: 1,
  mid: [-0.8, 0.16, 0.8, 0.16, 0.9, 0.3, 0.9, 0.66, 0.78, 0.76, -0.78, 0.76, -0.9, 0.66, -0.9, 0.3],
  front: [-0.8, 0.16, 0.8, 0.16, 0.9, 0.3, 0.9, 0.66, 0.78, 0.76, -0.78, 0.76, -0.9, 0.66, -0.9, 0.3],
  rear: [-0.8, 0.16, 0.8, 0.16, 0.9, 0.3, 0.9, 0.66, 0.78, 0.76, -0.78, 0.76, -0.9, 0.66, -0.9, 0.3],
  chassis: [-0.74, 0.02, 0.74, 0.02, 0.74, 0.18, -0.74, 0.18], cw: 0.4,
  wheels: [0.56, 0.5, 0.08, 1.7], stripe: [0.36, 0.5], seatCol: '#fff1cf', seatLo: '#d9c49a', bar: 0,
};
// a little steam engine in front, open carriages with a roof behind
CARS.train = {
  hw: 0.54, top: 0.66, seat: -0.2, back: 0.5, well: [-0.86, 0.8], wellF: [-0.86, 0.8], loco: 1, roof: 1.62, rows: [0.4, -0.4],
  mid: [-1.04, 0.2, 1.04, 0.2, 1.08, 0.32, 1.08, 0.58, 0.98, 0.66, -0.98, 0.66, -1.08, 0.58, -1.08, 0.32],
  front: [-1.1, 0.2, 1.1, 0.2, 1.22, 0.36, 1.22, 0.86, 1.08, 1.02, -0.16, 1.02, -0.16, 1.5, -1.1, 1.5],
  rear: [-1.04, 0.2, 1.04, 0.2, 1.08, 0.32, 1.08, 0.58, 0.98, 0.66, -0.98, 0.66, -1.08, 0.58, -1.08, 0.32],
  chassis: [-0.92, 0.02, 0.92, 0.02, 0.92, 0.22, -0.92, 0.22], cw: 0.44,
  wheels: [0.66, 0.5, 0.08, 1.8], stripe: [0.36, 0.48], seatCol: '#f7e6c4', seatLo: '#c9ad7c', bar: -1,
};
const UNDER = ['#1f1b2c', '#2a2536', '#2a2536', '#343044', '#3d394f'];
const PXY = new Float64Array(96); // screen corners of the body being drawn: left side, then right side
const VIS = new Int8Array(24), TONE = new Int8Array(24);
const tone = (v) => (v > 0.36 ? 4 : v > 0.1 ? 3 : v > -0.1 ? 2 : v > -0.36 ? 1 : 0);

// A body with the side view `pr`, hw metres wide to each side: only the faces that look at the viewer,
// each in the shade its direction gives it, with one dark outline round the lot.
function prism(ctx, pr, taper, hw, pal, ink, vf, vs, vu, lf, ls, lu, shine = 0) {
  const n = pr.length >> 1;
  for (let i = 0; i < n; i++) {
    const a = pr[i * 2], u = pr[i * 2 + 1], w = taper ? taper[i] * hw : hw;
    const x = OX + a * FX + u * UX, y = OY + a * FY + u * UY;
    PXY[i * 4] = x + w * SX; PXY[i * 4 + 1] = y + w * SY; PXY[i * 4 + 2] = x - w * SX; PXY[i * 4 + 3] = y - w * SY;
  }
  let m = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, da = pr[j * 2] - pr[i * 2], du = pr[j * 2 + 1] - pr[i * 2 + 1];
    if (du * vf - da * vu <= 0) continue;
    VIS[m] = i; TONE[m++] = tone((du * lf - da * lu) / Math.hypot(da, du));
  }
  const so = vs > 0 ? 0 : 2; // which side is seen
  const side = () => { ctx.moveTo(PXY[so], PXY[so + 1]); for (let i = 1; i < n; i++) ctx.lineTo(PXY[i * 4 + so], PXY[i * 4 + so + 1]); ctx.closePath(); };
  const face = (i) => {
    const j = ((i + 1) % n) * 4, k = i * 4;
    ctx.moveTo(PXY[k], PXY[k + 1]); ctx.lineTo(PXY[j], PXY[j + 1]); ctx.lineTo(PXY[j + 2], PXY[j + 3]); ctx.lineTo(PXY[k + 2], PXY[k + 3]); ctx.closePath();
  };
  if (ink) {
    ctx.beginPath(); side();
    for (let q = 0; q < m; q++) face(VIS[q]);
    ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.stroke();
  }
  // faces in the same shade are filled together
  for (let t = 0; t < 5; t++) {
    let any = false;
    for (let q = 0; q < m; q++) if (TONE[q] === t) { if (!any) { ctx.beginPath(); any = true; } face(VIS[q]); }
    if (any) { ctx.fillStyle = pal[t]; ctx.fill(); }
  }
  ctx.beginPath(); side();
  ctx.fillStyle = pal[tone(vs > 0 ? ls : -ls)]; ctx.fill();
  if (!shine) return;
  // paint that shines: light under the upper edge, darker towards the rails, and a bright line where the top begins
  ctx.save(); ctx.transform(FX, FY, UX * shine, UY * shine, OX, OY); ctx.fillStyle = bodyLight(ctx); ctx.fill(); ctx.restore();
  ctx.beginPath();
  for (let q = 0; q < m; q++) { const k = VIS[q] * 4 + so, j = ((VIS[q] + 1) % n) * 4 + so; ctx.moveTo(PXY[k], PXY[k + 1]); ctx.lineTo(PXY[j], PXY[j + 1]); }
  ctx.strokeStyle = 'rgba(255,255,250,0.6)'; ctx.lineWidth = 0.8; ctx.stroke();
}
let light = null;
function bodyLight(ctx) {
  if (!light) { light = ctx.createLinearGradient(0, 1, 0, 0); for (const [k, c] of [[0, 'rgba(255,255,250,0.42)'], [0.16, 'rgba(255,255,250,0.24)'], [0.42, 'rgba(255,255,250,0)'], [0.6, 'rgba(26,16,60,0)'], [0.95, 'rgba(26,16,60,0.34)'], [1, 'rgba(26,16,60,0.36)']]) light.addColorStop(k, c); }
  return light;
}

// One passenger at a (forward) and b (sideways); id says who it is.
function drawRider(ctx, car, a, b, t, id, back, f, ang) {
  const n = (id * 5 + car.n * 7) % 24;
  if (car.fun > 0.25) {
    const wav = Math.sin(car.time * 11 + id * 2.1) * 0.12, [shirt, skin] = armColours(n);
    for (let q = 0; q < 3; q++) {
      const e = q < 2 ? 1 : 0.42;
      ctx.beginPath();
      for (const s of [-1, 1]) { const x = b + s * 0.3, y = b + s * 0.2, w = s * wav; mv(ctx, a, y, t + 0.24); ln(ctx, a + (0.08 + w) * e, y + (x - y) * e, t + 0.24 + 0.82 * e); }
      ctx.strokeStyle = q === 0 ? 'rgba(40,24,60,0.6)' : q === 1 ? skin : shirt; ctx.lineWidth = q === 0 ? 2.5 : q === 1 ? 1.6 : 2.1; ctx.stroke();
    }
  }
  seated(ctx, OX + a * FX + b * SX + t * UX, OY + a * FY + b * SY + t * UY, ang, n, back, f);
}

// What is painted on the side of each kind of car, in metres: x forwards, y up. first and last: the ends of the train.
const GOLD = '#ffcf4a', CREAM = '#fff6e6', LINE = 'rgba(40,24,60,0.45)';
const disc = (g, x, y, r, col, edge) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = col; g.fill(); if (edge) { g.strokeStyle = edge; g.lineWidth = 0.07; g.stroke(); } };
const star5 = (g, x, y, r, col) => { g.beginPath(); for (let k = 0; k < 10; k++) { const an = Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(an) * q, y + Math.sin(an) * q); } g.closePath(); g.fillStyle = col; g.fill(); };
const SIDES = {
  mini: (g, T, car) => { for (const [x, r] of car.first ? [[-0.62, 0.15], [-0.14, 0.17], [0.36, 0.15]] : [[-0.6, 0.15], [0, 0.18], [0.6, 0.15]]) disc(g, x, 0.5, r, CREAM, LINE); },
  mouse: (g, T) => {
    g.fillStyle = CREAM; g.beginPath(); g.moveTo(-0.98, 0.36); g.quadraticCurveTo(-0.5, 0.5, 0, 0.36); g.quadraticCurveTo(0.6, 0.26, 1.1, 0.4); g.lineTo(0.9, 0.21); g.lineTo(-0.88, 0.21); g.closePath(); g.fill();
    g.fillStyle = '#ffcf45'; g.strokeStyle = LINE; g.lineWidth = 0.05; g.beginPath(); g.moveTo(-0.42, 0.4); g.lineTo(0.3, 0.4); g.lineTo(0.3, 0.58); g.lineTo(-0.42, 0.68); g.closePath(); g.fill(); g.stroke(); disc(g, -0.22, 0.52, 0.06, '#d99a1c'); disc(g, 0.06, 0.5, 0.05, '#d99a1c');
    void T;
  },
  wood: (g, T, car) => {
    g.strokeStyle = '#ffe9b8'; g.lineWidth = 0.06; g.beginPath(); g.roundRect(-0.92, 0.33, 1.84, 0.38, 0.1); g.stroke();
    disc(g, 0, 0.52, 0.21, CREAM, LINE); star5(g, 0, 0.52, 0.17, T.carDark);
    g.fillStyle = GOLD; for (const x of [-0.62, 0.62]) { g.beginPath(); g.moveTo(x - 0.2, 0.52); g.quadraticCurveTo(x, 0.68, x + 0.2, 0.52); g.quadraticCurveTo(x, 0.36, x - 0.2, 0.52); g.fill(); } void car;
  },
  steel: (g, T, car) => {
    // a bolt that runs back from the nose
    const e = car.first ? 1.06 : 0.98; g.fillStyle = T.rail; g.beginPath(); g.moveTo(e, 0.32); g.lineTo(-0.1, 0.55); g.lineTo(0.02, 0.42); g.lineTo(-1, 0.52); g.lineTo(-1, 0.42); g.lineTo(0.24, 0.27); g.lineTo(0.12, 0.38); g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,255,250,0.75)'; g.lineWidth = 0.045; g.stroke();
  },
  hyper: (g, T, car) => {
    const e = car.first ? 1.08 : 1; g.fillStyle = '#ffb84a'; g.beginPath(); g.moveTo(e, 0.3); g.quadraticCurveTo(0, 0.38, -1.06, 0.34); g.lineTo(-1.06, 0.25); g.lineTo(e, 0.25); g.closePath(); g.fill();
    star5(g, -0.72, 0.48, 0.12, '#ffffff'); star5(g, -0.36, 0.47, 0.08, '#ffe58a'); star5(g, 0.02, 0.49, 0.11, '#ffffff'); if (!car.first) star5(g, 0.48, 0.47, 0.08, '#ffe58a'); void T;
  },
  launch: (g, T, car) => {
    const e = car.first ? 0.86 : 1.04; g.fillStyle = '#ffffff'; g.fillRect(-1.1, 0.25, e + 1.1, 0.09); g.fillStyle = T.rail; g.fillRect(-1.1, 0.2, e + 1.1, 0.045);
    g.fillStyle = T.rail; for (const x of [-0.78, -0.44, -0.1]) { g.beginPath(); g.moveTo(x, 0.37); g.lineTo(x + 0.13, 0.37); g.lineTo(x + 0.25, 0.425); g.lineTo(x + 0.13, 0.48); g.lineTo(x, 0.48); g.lineTo(x + 0.11, 0.425); g.closePath(); g.fill(); }
  },
  flume: (g, T, car) => {
    // bark, and the rings of the cut ends
    g.strokeStyle = 'rgba(70,36,16,0.45)'; g.lineWidth = 0.05; g.beginPath(); for (const [x, y, l] of [[-1.1, 0.3, 0.7], [-0.2, 0.34, 0.8], [0.8, 0.28, 0.4], [-0.9, 0.12, 0.9], [0.3, 0.14, 0.7], [-1.2, -0.04, 0.6], [-0.3, -0.06, 1]]) { g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + 0.05, x + l, y); } g.stroke();
    for (const x of [-0.82, 0.86]) { g.fillStyle = '#5f4527'; g.fillRect(x, -0.2, 0.09, 0.64); g.fillStyle = '#d9b13f'; g.fillRect(x + 0.02, 0.02, 0.05, 0.05); g.fillRect(x + 0.02, 0.3, 0.05, 0.05); }
    if (!car.first) disc(g, 0.05, 0.2, 0.1, '#8a5630', 'rgba(70,36,16,0.6)');
  },
  aqua: (g, T, car) => {
    const e = car.first ? 1.3 : 1.24; g.fillStyle = CREAM; g.beginPath(); g.moveTo(-1.24, -0.2); g.lineTo(-1.24, 0.1);
    for (let x = -1.24; x < e - 0.1; x += 0.31) g.quadraticCurveTo(x + 0.08, 0.3, x + 0.31, 0.1); g.lineTo(e, -0.2); g.closePath(); g.fill();
    g.strokeStyle = '#4fb8ee'; g.lineWidth = 0.07; g.beginPath(); g.moveTo(-1.24, 0.02); for (let x = -1.24; x < e - 0.1; x += 0.31) g.quadraticCurveTo(x + 0.08, 0.2, x + 0.31, 0.02); g.stroke(); void T;
  },
  train: (g) => { g.strokeStyle = GOLD; g.lineWidth = 0.05; g.beginPath(); for (const x of [-0.94, -0.28, 0.38]) g.roundRect(x, 0.28, 0.56, 0.29, 0.06); g.stroke(); g.fillStyle = GOLD; g.fillRect(-0.34, 0.42, 0.03, 0.08); g.fillRect(0.32, 0.42, 0.03, 0.08); },
};

export function drawCar(ctx, c, car) {
  const look = COASTERS[c.ctype].carLook || c.ctype, T = styleOf(c), M = CARS[look], loco = M.loco && car.first;
  // metric frame: f = forward, s = sideways, u = up out of the seats
  let fx = car.tx * 4, fy = car.ty * 4, fz = car.tz * 2;
  const fl = Math.hypot(fx, fy, fz) || 1;
  fx /= fl; fy /= fl; fz /= fl;
  let sx = car.sx, sy = car.sy, sz = car.sz || 0;
  const ux = fy * sz - fz * sy, uy = fz * sx - fx * sz, uz = fx * sy - fy * sx;
  OX = (car.x - car.y) * 32; OY = (car.x + car.y) * 16 - (car.z * 2 + ZO) * 8;
  FX = (fx - fy) * 8; FY = (fx + fy) * 4 - fz * 8;
  SX = (sx - sy) * 8; SY = (sx + sy) * 4 - sz * 8;
  UX = (ux - uy) * 8; UY = (ux + uy) * 4 - uz * 8;
  // how much each axis looks at the viewer, and how much light it catches (from above and the left)
  let vf = fx + fy + fz, vs = sx + sy + sz;
  const vu = ux + uy + uz;
  let lf = fz * 0.5 + (fy - fx) * 0.22, ls = sz * 0.5 + (sy - sx) * 0.22;
  const lu = uz * 0.5 + (uy - ux) * 0.22;
  const pr = car.first ? M.front : car.last ? M.rear : M.mid, taper = car.first ? M.taper : null;
  const hw = M.hw, top = M.top, up = vu > 0;
  let nearB = vs > 0 ? hw : -hw;
  // a spinning car: its running gear follows the track, the tub on top turns round the up axis
  const turnTub = () => {
    const cr = Math.cos(car.spin || 0), sr = Math.sin(car.spin || 0);
    const nfx = fx * cr + sx * sr, nfy = fy * cr + sy * sr, nfz = fz * cr + sz * sr;
    sx = sx * cr - fx * sr; sy = sy * cr - fy * sr; sz = sz * cr - fz * sr; fx = nfx; fy = nfy; fz = nfz;
    FX = (fx - fy) * 8; FY = (fx + fy) * 4 - fz * 8; SX = (sx - sy) * 8; SY = (sx + sy) * 4 - sz * 8;
    vf = fx + fy + fz; vs = sx + sy + sz; lf = fz * 0.5 + (fy - fx) * 0.22; ls = sz * 0.5 + (sy - sx) * 0.22; nearB = vs > 0 ? hw : -hw;
  };
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';

  if (!fine) {
    // from far away: the body and two dots for heads
    if (M.spin) turnTub();
    prism(ctx, pr, taper, hw, T.carPal, null, vf, vs, vu, lf, ls, lu);
    if (up && !loco) for (let k = 0; k < Math.min(4, car.riders); k++) {
      const R = M.rows ? (car.first && M.rowsF) || M.rows : [M.seat, M.seat - 0.6], a = R[k >> 1], b = k & 1 ? 0.28 : -0.28;
      ctx.fillStyle = armColours((car.j * 4 + k) * 5 + car.n * 7)[1];
      ctx.beginPath(); ctx.arc(OX + a * FX + b * SX + (top + 0.5) * UX, OY + a * FY + b * SY + (top + 0.5) * UY, 2.6, 0, TAU); ctx.fill();
    }
    return;
  }

  const farFirst = vs > 0 ? -1 : 1, ang = Math.atan2(UX, -UY), face = FX > 0 ? 1 : -1;
  const at = (a, b, u) => [OX + a * FX + b * SX + u * UX, OY + a * FY + b * SY + u * UY];
  // things on the side that is seen, in metres (x forwards, y up), and on a wall across the car (x sideways)
  const onSide = (fn, e = 0) => { const b = nearB * (1 + e); ctx.save(); ctx.transform(FX, FY, UX, UY, OX + b * SX, OY + b * SY); fn(ctx, T, car); ctx.restore(); };
  const rows = M.rows ? (car.first && M.rowsF) || M.rows : [M.seat];
  const people = () => {
    // row by row from the far end: padded seat backs behind the riders, bars over them
    const s0 = 0.05, s1 = hw - 0.07, t0 = top - 0.1, t1 = top + M.back;
    const seat = (sa) => {
      const pad = (o) => { ctx.beginPath(); for (const s of [-1, 1]) quad(ctx, sa, s * (s0 - o), t0, sa, s * (s1 + o), t0, sa, s * (s1 + o), t1 + o, sa, s * (s0 - o), t1 + o); };
      pad(0); ctx.strokeStyle = 'rgba(40,24,60,0.75)'; ctx.lineWidth = 2.6; ctx.stroke(); ctx.strokeStyle = vf > 0 ? M.seatCol : M.seatLo; ctx.lineWidth = 1.3; ctx.stroke(); ctx.fillStyle = vf > 0 ? M.seatCol : M.seatLo; ctx.fill();
      // headrests catch the light
      ctx.beginPath(); for (const s of [-1, 1]) { mv(ctx, sa, s * (s0 + 0.07), t1 - 0.03); ln(ctx, sa, s * (s1 - 0.07), t1 - 0.03); } ctx.strokeStyle = 'rgba(255,255,250,0.5)'; ctx.lineWidth = 0.9; ctx.stroke();
    };
    const n = rows.length;
    for (let q = 0; q < n; q++) {
      const r = vf > 0 ? n - 1 - q : q, sa = rows[r], who = car.riders - r * 2; // the first rows fill up first
      if (vf > 0) seat(sa - 0.3);
      for (const s of [farFirst, -farFirst]) { const k = s > 0 ? 1 : 0; if (k < who) drawRider(ctx, car, sa, s * 0.29, top, car.j * 4 + r * 2 + k, vf <= 0, face, ang); }
      if (M.bar < 0) { /* nothing to hold on to but the sides */ }
      else if (M.bar === 2) {
        // bars over the shoulders
        ctx.beginPath();
        for (const b of [-0.29, 0.29]) for (const e of [-0.15, 0.15]) { mv(ctx, sa - 0.24, b + e, top + M.back - 0.04); ln(ctx, sa + 0.12, b + e, top + 0.4); ln(ctx, sa + 0.22, b + e, top + 0.05); }
        ctx.strokeStyle = 'rgba(40,24,60,0.6)'; ctx.lineWidth = 2.1; ctx.stroke(); ctx.strokeStyle = M.barCol; ctx.lineWidth = 1.2; ctx.stroke();
      } else {
        // a lap bar
        ctx.beginPath(); mv(ctx, sa + 0.34, -hw + 0.12, top + 0.1); ln(ctx, sa + 0.34, hw - 0.12, top + 0.1);
        ctx.strokeStyle = 'rgba(40,24,60,0.7)'; ctx.lineWidth = 2.6; ctx.stroke(); ctx.strokeStyle = '#eef2f8'; ctx.lineWidth = 1.4; ctx.stroke();
      }
      if (vf <= 0) seat(sa - 0.3);
    }
  };
  const running = () => {
    // coupling, axles and wheels
    const [wa, wb, wu, wr] = M.wheels;
    ctx.strokeStyle = '#2a2536'; ctx.lineWidth = 2.2;
    ctx.beginPath();
    if (!car.last) { mv(ctx, -0.9, 0, 0.16); ln(ctx, -1.52, 0, 0.16); }
    if (M.bogie) { mv(ctx, wa, -wb, wu); ln(ctx, wa, wb, wu); mv(ctx, -wa, -wb, wu); ln(ctx, -wa, wb, wu); }
    ctx.stroke();
    ctx.fillStyle = '#2a2536'; ctx.beginPath();
    for (const a of [wa, -wa]) for (const b of [wb, -wb]) { const x = OX + a * FX + b * SX + wu * UX, y = OY + a * FY + b * SY + wu * UY; ctx.moveTo(x + wr, y); ctx.arc(x, y, wr, 0, TAU); }
    ctx.fill();
    // hubs
    ctx.fillStyle = M.bogie ? '#d6dde8' : '#ffcf4a'; ctx.beginPath();
    for (const a of [wa, -wa]) { const x = OX + a * FX + (nearB > 0 ? wb : -wb) * SX + wu * UX, y = OY + a * FY + (nearB > 0 ? wb : -wb) * SY + wu * UY; ctx.moveTo(x + 0.85, y); ctx.arc(x, y, 0.85, 0, TAU); }
    ctx.fill();
  };

  if (M.boat) {
    // spray round a boat that has just come down a drop
    if (car.wet > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath();
      for (let k = 0; k < 9; k++) {
        const ph = (car.time * 3.1 + k * 0.37 + car.j * 0.5) % 1, sd = k & 1 ? 1 : -1;
        const a = (car.first ? 1.3 : 0.2) - ph * 1.6 + (k % 3) * 0.2, b = sd * (0.56 + ph * 0.9), u = 0.1 + Math.sin(ph * Math.PI) * (0.7 + (k % 4) * 0.25) * car.wet;
        const x = OX + a * FX + b * SX + u * UX, y = OY + a * FY + b * SY + u * UY, r = (1 - ph) * 2.6 * car.wet + 0.5;
        ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
      }
      ctx.fill();
    }
    prism(ctx, pr, taper, hw, T.carPal, T.carInk, vf, vs, vu, lf, ls, lu, top);
  } else if (M.spin) {
    running(); prism(ctx, M.chassis, null, M.cw, UNDER, T.carInk, vf, vs, vu, lf, ls, lu);
    turnTub(); tub(ctx, T, car, vf, vs, lf, ls, up, ang, at);
    return;
  } else if (loco) {
    engine(ctx, T, car, vf, vs, vu, lf, ls, lu, nearB, at, onSide);
    return;
  } else {
    if (up) running(); else people();
    if (up) prism(ctx, M.chassis, null, M.cw, UNDER, T.carInk, vf, vs, vu, lf, ls, lu);
    prism(ctx, pr, taper, hw, T.carPal, T.carInk, vf, vs, vu, lf, ls, lu, top);
    if (!up) { prism(ctx, M.chassis, null, M.cw, UNDER, null, vf, vs, vu, lf, ls, lu); running(); }
  }
  if (Math.abs(vs) > 0.12) onSide(SIDES[c.ctype] || SIDES.steel);
  const on = night > 0.3, dots = (list, r, col) => { ctx.fillStyle = col; ctx.beginPath(); for (const q of list) { ctx.moveTo(q[0] + r, q[1]); ctx.arc(q[0], q[1], r, 0, TAU); } ctx.fill(); };
  const lampsAt = (a, u, col, r = 1.3) => { const l = [-1, 1].map((s) => at(a, s * hw * 0.62 * (taper ? 0.5 : 1), u)); if (on) { ctx.globalAlpha *= 0.35; dots(l, r * 2.6, col); ctx.globalAlpha /= 0.35; } dots(l, r + 0.6, T.carInk); dots(l, r, col); dots(l.map((q) => [q[0] - r * 0.3, q[1] - r * 0.3]), r * 0.4, '#ffffff'); };
  if (car.last && vf < 0 && !M.boat) lampsAt(pr[pr.length - 2] - 0.01, 0.5 * (pr[pr.length - 1] + pr[pr.length - 3]), '#ff5964'); // tail lights
  const nose = car.first && 0.22 * vf + 0.16 * vu > 0;
  if (nose && (look === 'steel' || look === 'launch' || look === 'wood')) lampsAt(pr[look === 'steel' ? 6 : 4] - 0.05, look === 'wood' ? 0.6 : look === 'steel' ? 0.44 : 0.33, '#fff3b0', look === 'wood' ? 1.5 : 1.3);
  if (!up) return;

  // the well the riders sit in: dark, with a padded rim
  const w = car.first ? M.wellF : M.well, wb = hw - 0.12;
  ctx.beginPath(); quad(ctx, w[0], -wb, top, w[1], -wb, top, w[1], wb, top, w[0], wb, top);
  ctx.fillStyle = T.carInk; ctx.fill(); ctx.strokeStyle = M.boat ? shade(T.car, 0.2) : T.carHi; ctx.lineWidth = 1; ctx.stroke();
  if (look === 'launch') {
    // a racing stripe over the nose, a jet at the back
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.8; ctx.lineCap = 'butt';
    ctx.beginPath();
    if (car.first) { mv(ctx, 1.2, 0, 0.34); ln(ctx, 0.3, 0, 0.63); ln(ctx, w[1], 0, top + 0.02); } else { mv(ctx, 0.98, 0, top + 0.01); ln(ctx, w[1], 0, top + 0.01); }
    mv(ctx, w[0], 0, top + 0.01); ln(ctx, -1.02, 0, top + 0.01);
    ctx.stroke(); ctx.strokeStyle = T.rail; ctx.lineWidth = 1.1; ctx.stroke(); ctx.lineCap = 'round';
  } else if (look === 'steel' && car.first) {
    // a split air intake on the nose
    ctx.beginPath(); quad(ctx, 0.98, -0.3, 0.485, 0.98, 0.3, 0.485, 0.62, 0.24, 0.635, 0.62, -0.24, 0.635); ctx.fillStyle = T.carInk; ctx.fill(); ctx.beginPath(); mv(ctx, 1, 0, 0.47); ln(ctx, 0.58, 0, 0.66); ctx.strokeStyle = T.car; ctx.lineWidth = 1.6; ctx.stroke();
  } else if (look === 'wood' && car.first) {
    const p = at(1.1, 0, 0.6); if (vf > 0) { dots([p], 2.7, T.carInk); dots([p], 2.1, GOLD); dots([p], 1.2, CREAM); }
  } else if (look === 'mouse') {
    // round ears behind the riders, a nose with whiskers and a pair of eyes
    for (const [r, col] of [[3.5, T.carInk], [2.9, T.car], [1.6, '#ffc0d0']]) dots([at(-0.9, -0.44, 1.2), at(-0.9, 0.44, 1.2)], r, col);
    if (nose || (0.22 * vf + 0.16 * vu > 0)) {
      const e = [at(1.0, -0.24, 0.76), at(1.0, 0.24, 0.76)]; dots(e, 2.4, T.carInk); dots(e, 2, '#ffffff'); dots([at(1.08, -0.2, 0.75), at(1.08, 0.2, 0.75)], 1, INK);
      ctx.beginPath(); for (const s of [-1, 1]) for (const u of [0.4, 0.54]) { mv(ctx, 1.16, s * 0.16, 0.47); ln(ctx, 1.12, s * 0.66, u); } ctx.strokeStyle = '#fff6e6'; ctx.lineWidth = 0.7; ctx.stroke();
      const p = at(1.22, 0, 0.5); dots([p], 1.9, INK); dots([p], 1.5, '#ff70a6'); dots([[p[0] - 0.4, p[1] - 0.5]], 0.5, '#ffffff');
    } else { ctx.beginPath(); mv(ctx, -1, 0, 0.4); ctx.quadraticCurveTo(OX - 1.6 * FX + 0.7 * UX, OY - 1.6 * FY + 0.7 * UY, OX - 1.7 * FX + 1.2 * UX, OY - 1.7 * FY + 1.2 * UY); ctx.strokeStyle = T.carInk; ctx.lineWidth = 2; ctx.stroke(); ctx.strokeStyle = '#ffb3c7'; ctx.lineWidth = 1.1; ctx.stroke(); }
  } else if (look === 'mini' && car.first) {
    // the front car has a face: two big eyes, a smile and a pair of feelers
    ctx.strokeStyle = T.carInk; ctx.lineWidth = 1.2; ctx.beginPath(); mv(ctx, 0.62, -0.2, 0.88); ln(ctx, 0.74, -0.32, 1.44); mv(ctx, 0.62, 0.2, 0.88); ln(ctx, 0.74, 0.32, 1.44); ctx.stroke();
    const tip = [at(0.74, -0.32, 1.46), at(0.74, 0.32, 1.46)]; dots(tip, 2, T.carInk); dots(tip, 1.5, '#ffd23f');
    if (nose) {
      ctx.beginPath(); mv(ctx, 1.15, -0.26, 0.47); ctx.quadraticCurveTo(...at(1.16, 0, 0.24), ...at(1.15, 0.26, 0.47)); ctx.strokeStyle = T.carInk; ctx.lineWidth = 1.2; ctx.stroke();
      const e = [at(1.03, -0.27, 0.76), at(1.03, 0.27, 0.76)]; dots(e, 3, T.carInk); dots(e, 2.5, '#ffffff'); const q = [at(1.1, -0.23, 0.74), at(1.1, 0.23, 0.74)]; dots(q, 1.3, INK); dots(q.map((z) => [z[0] - 0.4, z[1] - 0.5]), 0.5, '#ffffff');
    }
  } else if (c.ctype === 'aqua' && car.first && nose) {
    // the front boat is a friendly fish
    const e = [at(1.2, -0.3, 0.5), at(1.2, 0.3, 0.5)]; dots(e, 2.7, T.carInk); dots(e, 2.2, '#ffffff'); const q = [at(1.28, -0.27, 0.49), at(1.28, 0.27, 0.49)]; dots(q, 1.1, INK); dots(q.map((z) => [z[0] - 0.4, z[1] - 0.4]), 0.45, '#ffffff');
    ctx.beginPath(); mv(ctx, 1.44, -0.24, 0.12); ctx.quadraticCurveTo(...at(1.46, 0, -0.04), ...at(1.44, 0.24, 0.12)); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.3; ctx.stroke();
  }
  people();
  if (c.ctype === 'aqua' && car.last) { ctx.beginPath(); mv(ctx, -1.2, 0, top); ln(ctx, -1.62, 0, top + 0.62); ln(ctx, -1.34, 0, top + 0.34); ln(ctx, -1.02, 0, top + 0.66); ctx.closePath(); ctx.fillStyle = T.car; ctx.strokeStyle = T.carInk; ctx.lineWidth = 1; ctx.fill(); ctx.stroke(); }
  if (M.roof) {
    // a carriage roof on four posts, rounded, with a coloured edge
    const r = M.roof, B = hw + 0.1, slope = (b0, b1, u0, u1, col) => { ctx.beginPath(); quad(ctx, -1.14, b0, u0, 1.14, b0, u0, 1.14, b1, u1, -1.14, b1, u1); ctx.fillStyle = col; ctx.fill(); };
    ctx.beginPath();
    for (const a of [-0.96, 0, 0.96]) for (const b of [-hw + 0.04, hw - 0.04]) { mv(ctx, a, b, top); ln(ctx, a, b, r); }
    ctx.strokeStyle = T.carInk; ctx.lineWidth = 1.9; ctx.stroke(); ctx.strokeStyle = GOLD; ctx.lineWidth = 0.9; ctx.stroke();
    ctx.beginPath(); quad(ctx, -1.14, -B, r, 1.14, -B, r, 1.14, B, r, -1.14, B, r); quad(ctx, -1.14, -0.22, r + 0.16, 1.14, -0.22, r + 0.16, 1.14, 0.22, r + 0.16, -1.14, 0.22, r + 0.16);
    ctx.strokeStyle = T.carInk; ctx.lineWidth = 1.8; ctx.stroke();
    const lit = ls > 0 ? 1 : -1; slope(-lit * B, -lit * 0.22, r, r + 0.16, '#e8d9bd'); slope(lit * B, lit * 0.22, r, r + 0.16, '#fff9ea'); slope(-0.22, 0.22, r + 0.16, r + 0.16, '#fffdf4');
    if (vf !== 0) { const e = vf > 0 ? 1.14 : -1.14; ctx.beginPath(); mv(ctx, e, -B, r - 0.02); ln(ctx, e, B, r - 0.02); ln(ctx, e, 0.22, r + 0.16); ln(ctx, e, -0.22, r + 0.16); ctx.closePath(); ctx.fillStyle = T.car; ctx.fill(); }
    ctx.beginPath(); mv(ctx, -1.14, nearB > 0 ? B : -B, r); ln(ctx, 1.14, nearB > 0 ? B : -B, r); ctx.strokeStyle = T.car; ctx.lineWidth = 1.6; ctx.stroke();
    if (on) { ctx.globalAlpha *= 0.4; dots([at(0, 0, r - 0.2)], 5, '#ffd76a'); ctx.globalAlpha /= 0.4; }
  }
  if (M.fin && car.last) {
    // tail fins
    for (const b of nearB > 0 ? [-0.34, 0.34] : [0.34, -0.34]) {
      ctx.beginPath(); mv(ctx, -0.6, b, top + 0.04); ln(ctx, -1.3, b * 1.2, top + 0.62); ln(ctx, -1.16, b, top - 0.04); ctx.closePath();
      ctx.fillStyle = b * nearB > 0 ? T.car : T.carDark; ctx.fill(); ctx.strokeStyle = T.carInk; ctx.lineWidth = 0.9; ctx.stroke();
      ctx.beginPath(); mv(ctx, -1.02, b * 1.1, top + 0.38); ln(ctx, -1.28, b * 1.2, top + 0.58); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.3; ctx.stroke();
    }
  }
}

// The spinning coaster's tub: round, in two colours, with a wheel to hold on to and up to four people round it.
function tub(ctx, T, car, vf, vs, lf, ls, up, ang, at) {
  const n = 14, r0 = 0.74, r1 = 0.95, u0 = 0.18, u1 = 0.82, C = [], ring = (r, u) => { ctx.beginPath(); for (let k = 0; k < 20; k++) { const a = (k * TAU) / 20, x = Math.cos(a) * r, y = Math.sin(a) * r; if (k) ln(ctx, x, y, u); else mv(ctx, x, y, u); } ctx.closePath(); };
  for (let k = 0; k <= n; k++) C.push([Math.cos((k * TAU) / n), Math.sin((k * TAU) / n)]);
  ring(r0, u0); ctx.strokeStyle = T.carInk; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = T.carDark; ctx.fill(); ring(r1, u1); ctx.stroke();
  const panels = (inside) => {
    for (let k = 0; k < n; k++) {
      const [a, b] = C[k], [c, d] = C[k + 1], x = (a + c) / 2, y = (b + d) / 2; if ((x * vf + y * vs > 0) === !!inside) continue;
      const l = x * lf + y * ls, q = inside ? -1 : 1;
      ctx.beginPath(); quad(ctx, a * r0, b * r0, u0, c * r0, d * r0, u0, c * r1, d * r1, u1, a * r1, b * r1, u1);
      if (!inside) { ctx.strokeStyle = T.carInk; ctx.lineWidth = 1.2; ctx.stroke(); }
      ctx.fillStyle = shade(inside ? T.car : k % 2 ? T.car : '#fff6e6', Math.max(-0.4, Math.min(0.16, q * l * 0.7 - 0.04)) - (inside ? 0.3 : 0)); ctx.fill();
    }
  };
  if (!up) { panels(false); return; }
  ring(r1, u1); ctx.fillStyle = T.carInk; ctx.fill(); panels(true);
  // people round the wheel, the far ones first
  const seats = [0, 1, 2, 3].map((k) => { const a = (k * TAU) / 4 + 0.78, x = Math.cos(a), y = Math.sin(a); return [x, y, x * vf + y * vs, k]; }).sort((p, q) => p[2] - q[2]);
  const sit = ([x, y, d, k]) => { if (k < car.riders) drawRider(ctx, car, x * 0.5, y * 0.5, 0.7, car.j * 4 + k, d > 0, x * FX + y * SX > 0 ? -1 : 1, ang); };
  sit(seats[0]); sit(seats[1]);
  const p = at(0, 0, 0.92), q = at(0, 0, 0.3); ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(p[0], p[1]); ctx.strokeStyle = T.carInk; ctx.lineWidth = 2.6; ctx.stroke(); ctx.strokeStyle = '#e9ecf3'; ctx.lineWidth = 1.4; ctx.stroke();
  ring(0.26, 0.94); ctx.strokeStyle = T.carInk; ctx.lineWidth = 2.2; ctx.stroke(); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 1.2; ctx.stroke();
  sit(seats[2]); sit(seats[3]);
  panels(false);
  ring(r1, u1); ctx.strokeStyle = T.carInk; ctx.lineWidth = 2.6; ctx.stroke(); ctx.strokeStyle = T.carHi; ctx.lineWidth = 1.4; ctx.stroke();
}

// The railway's little steam engine: frame and wheels, a boiler with brass bands, dome and funnel, and a cab at the back.
function engine(ctx, T, car, vf, vs, vu, lf, ls, lu, nearB, at, onSide) {
  const ink = T.carInk, sd = nearB > 0 ? 1 : -1, pr = (P, w, pal, sh) => prism(ctx, P, null, w, pal, ink, vf, vs, vu, lf, ls, lu, sh), roll = (car.time * Math.min(6, car.v || 0) * 2) % TAU;
  const bar = (a0, a1, u, w, col, b = 0) => { ctx.beginPath(); mv(ctx, a0, b, u); ln(ctx, a1, b, u); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); };
  ctx.lineCap = 'round';
  if (!car.last) bar(-1, -1.52, 0.16, 2.2, '#2a2536');
  ctx.lineCap = 'butt';
  pr([-1.14, 0.12, 1.14, 0.12, 1.22, 0.2, 1.22, 0.4, -1.14, 0.4], 0.5, T.redPal || (T.redPal = [-0.5, -0.36, -0.25, -0.1, 0].map((d) => shade('#c0392f', d))), 0);
  const wheels = () => onSide((g) => {
    for (const x of [-0.72, -0.12, 0.48]) { disc(g, x, 0.18, 0.25, '#2b2536'); disc(g, x, 0.18, 0.19, '#e04a3a'); g.strokeStyle = '#2b2536'; g.lineWidth = 0.05; g.beginPath(); for (let k = 0; k < 3; k++) { const a = roll + (k * Math.PI) / 3; g.moveTo(x + Math.cos(a) * 0.18, 0.18 + Math.sin(a) * 0.18); g.lineTo(x - Math.cos(a) * 0.18, 0.18 - Math.sin(a) * 0.18); } g.stroke(); disc(g, x, 0.18, 0.05, '#ffcf4a'); }
    disc(g, 0.94, 0.12, 0.15, '#2b2536'); disc(g, 0.94, 0.12, 0.08, '#e04a3a');
    const cx = Math.cos(roll) * 0.11, cy = Math.sin(roll) * 0.11; g.lineCap = 'round'; for (const [c, w] of [['#2b2536', 0.13], ['#e9edf4', 0.07]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-0.72 + cx, 0.18 + cy); g.lineTo(0.48 + cx, 0.18 + cy); g.stroke(); }
  }, 0.02);
  const boiler = () => {
    const u = 0.74, w = 6.4, mid = [[w + 1.6, ink, 0], [w, shade(T.car, -0.3), 0], [w * 0.74, T.car, -0.05], [w * 0.4, shade(T.car, 0.22), -0.13], [w * 0.13, 'rgba(255,255,250,0.8)', -0.2]];
    for (const [ww, col, d] of mid) { ctx.beginPath(); const p = at(-0.3, 0, u), q = at(1.02, 0, u); ctx.moveTo(p[0], p[1] + d * 8); ctx.lineTo(q[0], q[1] + d * 8); ctx.strokeStyle = col; ctx.lineWidth = ww; ctx.stroke(); }
    // brass bands and the smokebox
    for (const [a, l, col] of [[-0.02, 0.05, '#ffcf4a'], [0.36, 0.05, '#ffcf4a'], [0.74, 0.34, '#3a3548']]) { bar(a, a + l, u, w, col); if (l > 0.1) { const p = at(a, 0, u), q = at(a + l, 0, u); ctx.beginPath(); ctx.moveTo(p[0], p[1] - 1.5); ctx.lineTo(q[0], q[1] - 1.5); ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1.1; ctx.stroke(); } }
    if (vf > 0) { // the round door in front, with the lamp on it
      ctx.save(); ctx.transform(SX, SY, UX, UY, ...at(1.09, 0, u)); disc(ctx, 0, 0, 0.42, '#3a3548', ink); disc(ctx, 0, 0, 0.32, '#524c66'); ctx.strokeStyle = '#ffcf4a'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.arc(0, 0, 0.32, 0, TAU); ctx.stroke(); ctx.restore();
      const l = at(1.18, 0, 0.92), on = night > 0.3; if (on) { ctx.globalAlpha *= 0.4; disc(ctx, l[0], l[1], 6, '#ffe58a'); ctx.globalAlpha /= 0.4; } disc(ctx, l[0], l[1], 2.3, ink); disc(ctx, l[0], l[1], 1.8, '#ffcf4a'); disc(ctx, l[0], l[1], 1.2, '#fffbe0');
      ctx.beginPath(); for (const b of [-0.34, 0.34]) { const q = at(1.26, b, 0.3); ctx.moveTo(q[0] + 1.4, q[1]); ctx.arc(q[0], q[1], 1.4, 0, TAU); } ctx.fillStyle = '#b9c2d2'; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 0.7; ctx.stroke();
    }
    // funnel, sand box and dome
    const tube = (a, u0, u1, w0, col) => { const p = at(a, 0, u0), q = at(a, 0, u1); for (const [c, ww, dx] of [[ink, w0 + 1.4, 0], [col, w0, 0], ['rgba(255,255,255,0.45)', w0 * 0.24, -w0 * 0.22]]) { ctx.beginPath(); ctx.moveTo(p[0] + dx, p[1]); ctx.lineTo(q[0] + dx, q[1]); ctx.strokeStyle = c; ctx.lineWidth = ww; ctx.stroke(); } };
    tube(0.9, 1.02, 1.56, 3, '#3a3548'); tube(0.9, 1.5, 1.72, 4.8, '#3a3548'); tube(0.9, 1.44, 1.52, 3.8, '#ffcf4a');
    const d = at(0.2, 0, 1.12); disc(ctx, d[0], d[1], 3, ink); disc(ctx, d[0], d[1], 2.4, '#ffcf4a'); disc(ctx, d[0] - 0.7, d[1] - 0.8, 0.8, '#fff3b8');
  };
  const cab = () => {
    pr([-1.12, 0.4, -0.28, 0.4, -0.28, 1.5, -1.12, 1.5], 0.54, T.carPal, 1.5);
    const glass = night > 0.3 ? '#ffe08a' : '#bfe6ff';
    if (Math.abs(vs) > 0.12) onSide((g) => { g.fillStyle = CREAM; g.beginPath(); g.roundRect(-0.96, 0.9, 0.52, 0.44, 0.08); g.fill(); g.fillStyle = glass; g.beginPath(); g.roundRect(-0.91, 0.95, 0.42, 0.34, 0.05); g.fill(); g.strokeStyle = '#ffcf4a'; g.lineWidth = 0.045; g.beginPath(); g.roundRect(-1, 0.48, 0.6, 0.32, 0.06); g.stroke(); star5(g, -0.7, 0.64, 0.12, '#ffcf4a'); });
    if (vf > 0) { ctx.save(); ctx.transform(SX, SY, UX, UY, ...at(-0.27, 0, 0)); ctx.fillStyle = glass; ctx.strokeStyle = CREAM; ctx.lineWidth = 0.05; for (const x of [-0.45, 0.17]) { ctx.beginPath(); ctx.rect(x, 1.14, 0.28, 0.24); ctx.fill(); ctx.stroke(); } ctx.restore(); }
    else { ctx.save(); ctx.transform(SX, SY, UX, UY, ...at(-1.13, 0, 0)); ctx.fillStyle = '#3a2f45'; ctx.fillRect(-0.4, 0.62, 0.8, 0.74); ctx.restore(); const h = at(-0.9, 0, 0.8); seated(ctx, h[0], h[1], 0, 9, true, 1); }
    // the roof
    const rf = (o, u, col) => { ctx.beginPath(); quad(ctx, -1.26, -0.6 - o, u, -0.18, -0.6 - o, u, -0.18, 0.6 + o, u, -1.26, 0.6 + o, u); ctx.fillStyle = col; ctx.fill(); };
    ctx.beginPath(); quad(ctx, -1.26, -0.62, 1.5, -0.18, -0.62, 1.5, -0.18, 0.62, 1.5, -1.26, 0.62, 1.5); ctx.strokeStyle = ink; ctx.lineWidth = 2.6; ctx.stroke(); rf(0.02, 1.5, '#3a3548'); rf(-0.22, 1.6, '#5b5470'); bar(-1.2, -0.24, 1.6, 1, 'rgba(255,255,255,0.35)', sd * 0.1);
  };
  if (vf > 0) { cab(); boiler(); } else { boiler(); cab(); }
  if (Math.abs(vs) > 0.12) wheels();
  if (car.v > 0.5) {
    // puffs of steam
    for (let k = 0; k < 4; k++) {
      const ph = (car.time * 0.8 + k / 4) % 1, q = at(0.9 - ph * 1.5, 0, 1.85 + ph * 1.7), r = 1.6 + ph * 4, ga = ctx.globalAlpha;
      ctx.globalAlpha = ga * (1 - ph) * 0.9; disc(ctx, q[0], q[1], r, '#e3e6f0'); disc(ctx, q[0] - r * 0.2, q[1] - r * 0.25, r * 0.72, '#ffffff'); ctx.globalAlpha = ga;
    }
  }
  ctx.lineCap = 'round';
}

/** Small picture of a coaster type for the build menu. */
export function coasterThumb(ctx, ctype, w, h) {
  const c = { ctype, closed: false, pieces: [] };
  const mk = (x, h0, h1, t = 's') => ({ t, x, y: 0, d: 0, h0, h1, chain: false, bank: false });
  c.pieces.push(mk(0, 0, 1), mk(1, 1, 2), mk(2, 2, 1), mk(3, 1, 0));
  // The drawing covers about x -24..124 and y -8..76. It fills the height; up to a third wider than the
  // picture, its two ends then fade out instead of being cut off. A small icon shows the crest with the car.
  const small = h < 40, sc = small ? (h - 2) / 50 : Math.min((h - 2) / 84, (w * 1.35) / 148);
  ctx.save();
  ctx.translate(w / 2 - (small ? 60 : 50) * sc, h / 2 - (small ? 20 : 34) * sc);
  ctx.scale(sc, sc);
  const keep = { h: S.h, water: S.water, fine };
  fine = true;
  S.h = S.h || new Uint8Array(N * N); S.water = S.water || new Uint8Array(N * N);
  const realH = [];
  for (let x = 0; x < 4; x++) { realH.push(S.h[idx(x, 0)], S.water[idx(x, 0)]); S.h[idx(x, 0)] = 0; S.water[idx(x, 0)] = 0; }
  for (let i = 0; i < 4; i++) drawPiece(ctx, c, i);
  // the front car of its train, just over the top of the hill
  const sm = pieceSamples(c, 2), a = sm[1], b = sm[3];
  drawCar(ctx, c, { x: sm[2].x, y: sm[2].y, z: sm[2].z, tx: b.x - a.x, ty: b.y - a.y, tz: b.z - a.z, sx: 0, sy: 1, sz: 0, riders: 2, first: true, last: true, n: 1, j: 0, time: 0, v: 0, fun: 1 });
  for (let x = 0; x < 4; x++) { S.h[idx(x, 0)] = realH[x * 2]; S.water[idx(x, 0)] = realH[x * 2 + 1]; }
  S.h = keep.h || S.h; S.water = keep.water || S.water;
  fine = keep.fine;
  ctx.restore();
  if (148 * sc > w) {
    const f = ctx.createLinearGradient(0, 0, w, 0), e = small ? 0.16 : Math.min(0.2, (148 * sc - w) / (2 * w) + 0.06);
    f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(e, '#000'); f.addColorStop(1 - e, '#000'); f.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.globalCompositeOperation = 'destination-in'; ctx.fillStyle = f; ctx.fillRect(0, 0, w, h); ctx.restore();
  }
}
