// Isometric renderer: backdrop, terrain, paths, scenery, rides, coasters, guests, light and overlays.
import { N, DX, DY, RIDES, SCN, SCENERY, COASTERS, isPlat, wetRide } from './data.js';
import { S, idx, inB, accessTiles, walkH } from './world.js';
import { posAt, trainDist, STATION_HEAD, CAR_LEN, endState, bankAt, corkAngle } from './coaster.js';
import { guestPos, queueLine } from './guests.js';
import { darkness, trainsOf } from './sim.js';
import * as SP from './sprites.js';
import { drawFxWorld, drawFxGlow, drawFxScreen, fxWet, fxSnow } from './fx.js';
import { drawPiece, drawCar, stationRoof, setTrackDetail, coasterThumb, trackPictures, loopFarHalf } from './track.js';
import { isoX, isoY, heff, shade, rectPath } from './iso.js';
import { themeOf, QUEUE, hash, SEA, groundFrame, tilesAgain, hides, cliffDrop, setShapes } from './land.js';
import { solidsOf } from './cast.js';
import { clearLights, pool, halo, drawLight, RIDE_GLOW, WARM, COOL, PINK, FIRE } from './light.js';
import { room, COLORS, playerName } from './net.js';

export { isoX, isoY, shade, drawPiece, coasterThumb, themeOf };

const { drawRide, drawStall, drawScenery, setOrigin, RIDE_TOP } = SP;

export const cam = { x: 0, y: 600, zoom: 1 };
export const view = { w: 800, h: 600, dpr: 1 };
// Settings that only change the picture. q = 0 (everything) to 3 (plainest): main.js lowers it by
// itself when frames take too long, unless auto is off.
// dark: when set (0 to 1), how dark it is drawn whatever the time of day (the photo mode's day and night).
export const look = { night: true, q: 0, auto: true, dark: null };
// world to device pixels for the frame being drawn: x * a + e, y * a + f (e and f are whole pixels)
export const px = { a: 1, e: 0, f: 0 };
/** Copies a picture made at exactly scale px.a, with its top left corner at world point (wx, wy). */
function blit(ctx, cv, wx, wy) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, Math.round(wx * px.a + px.e), Math.round(wy * px.a + px.f));
  ctx.setTransform(px.a, 0, 0, px.a, px.e, px.f);
}
const HW = 32, HH = 16, ZH = 16;
const FONT = 'ui-rounded, "Segoe UI", system-ui, sans-serif';


export function toWorld(px, py) {
  return [(px - view.w / 2) / cam.zoom + cam.x, (py - view.h / 2) / cam.zoom + cam.y];
}
export function toScreen(wx, wy) {
  return [(wx - cam.x) * cam.zoom + view.w / 2, (wy - cam.y) * cam.zoom + view.h / 2];
}
/** Tile under a screen point, taking terrain height into account. */
export function pickTile(px, py) {
  const [wx, wy] = toWorld(px, py);
  for (let z = 9; z >= 0; z--) {
    const a = wx / HW, b = (wy + z * ZH) / HH;
    const x = Math.floor((a + b) / 2), y = Math.floor((b - a) / 2);
    if (inB(x, y) && walkH(idx(x, y)) >= z) return { x, y };
  }
  const a = wx / HW, b = (wy + 2 * ZH) / HH;
  const x = Math.floor((a + b) / 2), y = Math.floor((b - a) / 2);
  return inB(x, y) ? { x, y } : null;
}
export function objTop(o) {
  if (o.kind === 'coaster') return 3.3;
  return o.kind === 'stall' ? 2.4 : RIDE_TOP[o.type] || 3;
}
export function objCenter(o) {
  if (o.kind === 'coaster') {
    const p = o.pieces[1];
    return [isoX(p.x + 0.5, p.y + 0.5), isoY(p.x + 0.5, p.y + 0.5, p.h0)];
  }
  const cx = o.x + o.w / 2, cy = o.y + o.h / 2;
  return [isoX(cx, cy), isoY(cx, cy, o.z)];
}
/** Front-most ride, stall or guest under a screen point. */
export function pickThing(px, py) {
  const [wx, wy] = toWorld(px, py);
  let best = null, bd = 14 / Math.min(1, cam.zoom);
  const gp = {};
  for (const g of S.guests) {
    if (g.st === 'queue' || g.st === 'ride') continue;
    guestPos(g, gp);
    const d = Math.hypot(isoX(gp.x, gp.y) - wx, isoY(gp.x, gp.y, gp.z) - 7 - wy);
    if (d < bd) { bd = d; best = g; }
  }
  for (const g of S.crew || []) {
    guestPos(g, gp);
    const d = Math.hypot(isoX(gp.x, gp.y) - wx, isoY(gp.x, gp.y, gp.z) - 7 - wy);
    if (d < bd) { bd = d; best = g; }
  }
  if (best) return best.crew ? { kind: 'staff' } : { kind: 'guest', id: best.id };
  let bo = null, depth = -1;
  for (const id in S.objs) {
    const o = S.objs[id];
    if (o.kind === 'coaster') continue;
    const [cx, cy] = objCenter(o);
    const halfW = (o.w + o.h) * HW / 2, top = objTop(o) * ZH, halfH = (o.w + o.h) * HH / 2;
    if (Math.abs(wx - cx) < halfW * 0.8 && wy > cy - top && wy < cy + halfH) {
      const d = o.x + o.w + o.y + o.h;
      if (d > depth) { depth = d; bo = o; }
    }
  }
  const t = pickTile(px, py);
  if (t) {
    const i = idx(t.x, t.y);
    if (S.occ[i]) return { kind: 'obj', id: S.occ[i] };
    if (bo) return { kind: 'obj', id: bo.id };
    const tr = S.trk.get(i);
    if (tr) return { kind: 'obj', id: tr[tr.length - 1].c };
  } else if (bo) return { kind: 'obj', id: bo.id };
  // tracks high above the ground: look for the nearest track point
  let bc = null, cd = 16 / Math.min(1, cam.zoom);
  for (const id in S.objs) {
    const o = S.objs[id];
    if (o.kind !== 'coaster' || !o.sim) continue;
    const sm = o.sim;
    for (let k = 0; k < sm.n; k += 3) {
      const d = Math.hypot(isoX(sm.X[k], sm.Y[k]) - wx, isoY(sm.X[k], sm.Y[k], sm.Z[k]) - wy);
      if (d < cd) { cd = d; bc = o; }
    }
  }
  return bc ? { kind: 'obj', id: bc.id } : null;
}

// ---------- guests ----------
const HATS = ['#ef476f', '#ffd23f', '#06d6a0', '#3b8ed0', '#9b5de5'];
// Guests are drawn from small pictures made once per look and pose (see drawGuest), sized to the screen.
const GW = 18, GH = 28, GY = 23; // picture size and where the feet are, in world units
const guestPics = new Map();
let guestScale = 0, picUntil = 0;
function guestBody(ctx, g, sx, sy, step, hop, cheer, sick, k) {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(sx, sy, 4.4 * k, 2.2 * k, 0, 0, 6.3); ctx.fill();
  const bob = Math.abs(step) * 0.8 + hop;
  const by = sy - bob;
  // legs
  ctx.strokeStyle = '#3d405b'; ctx.lineWidth = 1.9 * k; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sx - 1.4 * k, by - 4.5 * k); ctx.lineTo(sx - 1.4 * k - step * 1.5, sy - 0.5 - hop);
  ctx.moveTo(sx + 1.4 * k, by - 4.5 * k); ctx.lineTo(sx + 1.4 * k + step * 1.5, sy - 0.5 - hop);
  ctx.stroke();
  // arms
  ctx.strokeStyle = g.skin; ctx.lineWidth = 1.5 * k;
  ctx.beginPath();
  if (cheer) {
    ctx.moveTo(sx - 3 * k, by - 9.5 * k); ctx.lineTo(sx - 5 * k, by - 14 * k);
    ctx.moveTo(sx + 3 * k, by - 9.5 * k); ctx.lineTo(sx + 5 * k, by - 14 * k);
  } else {
    ctx.moveTo(sx - 3.1 * k, by - 9.6 * k); ctx.lineTo(sx - 3.6 * k + step * 1.2, by - 5.4 * k);
    ctx.moveTo(sx + 3.1 * k, by - 9.6 * k); ctx.lineTo(sx + 3.6 * k - step * 1.2, by - 5.4 * k);
  }
  ctx.stroke();
  // body
  ctx.fillStyle = g.shirt;
  ctx.beginPath(); ctx.roundRect(sx - 3 * k, by - 11 * k, 6 * k, 7.4 * k, 2.2 * k); ctx.fill();
  ctx.strokeStyle = 'rgba(30,20,50,0.4)'; ctx.lineWidth = 0.7; ctx.stroke();
  // head
  const hy = by - 13.8 * k;
  ctx.fillStyle = sick ? '#9fcf6a' : g.skin;
  ctx.beginPath(); ctx.arc(sx, hy, 3.1 * k, 0, 6.3); ctx.fill();
  ctx.fillStyle = g.hair;
  ctx.beginPath(); ctx.arc(sx, hy - 0.6 * k, 3.1 * k, Math.PI, 0); ctx.fill();
  if (g.hat) {
    ctx.fillStyle = HATS[g.hat - 1];
    ctx.beginPath(); ctx.arc(sx, hy - 1.2 * k, 3.3 * k, Math.PI, 0); ctx.fill();
    ctx.fillRect(sx - 1 * k, hy - 1.9 * k, 5.6 * k, 1.3 * k);
  }
}
function drawGuest(ctx, g, sx, sy, sel, time, rain) {
  const walking = g.st === 'walk';
  const step = walking ? Math.sin(g.walk) : 0;
  const k = g.id % 7 === 0 ? 0.82 : 1; // some guests are children
  if (sel) {
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(sx, sy, 8, 4, 0, 0, 6.3); ctx.stroke();
  }
  if (!fine) {
    // far away a guest is just a shirt and a head
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(sx, sy, 4.4 * k, 2.2 * k, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = g.shirt; ctx.fillRect(sx - 3 * k, sy - 11 * k, 6 * k, 10 * k);
    ctx.fillStyle = g.skin; ctx.beginPath(); ctx.arc(sx, sy - 13.8 * k, 3.1 * k, 0, 6.3); ctx.fill();
    return;
  }
  const cheer = g.emT > 1.6 && (g.em === 'star' || g.em === 'smile');
  const hop = cheer ? Math.abs(Math.sin((g.emT - 1.6) * 8)) * 3 : 0;
  const bob = Math.abs(step) * 0.8 + hop;
  const by = sy - bob, hy = by - 13.8 * k;
  if (guestScale) {
    // a ready-made picture of this guest in the nearest of a few poses
    const sq = Math.round(step * 3), hq = Math.round(hop), sick = g.nausea > 70 ? 1 : 0;
    if (g.lookHat !== g.hat || !g.look) { g.lookHat = g.hat; g.look = g.shirt + g.skin + g.hair + (g.hat || 0) + k; }
    let poses = guestPics.get(g.look);
    if (!poses) { if (guestPics.size > 700) guestPics.clear(); poses = []; guestPics.set(g.look, poses); }
    const pi = sq + 3 + 7 * hq + 28 * (cheer ? 1 : 0) + 56 * sick;
    let cv = poses[pi];
    if (!cv && performance.now() < picUntil) {
      const s = guestScale;
      cv = poses[pi] = document.createElement('canvas');
      cv.width = Math.ceil(GW * s); cv.height = Math.ceil(GH * s);
      const gc = cv.getContext('2d');
      gc.setTransform(s, 0, 0, s, 0, 0);
      guestBody(gc, g, GW / 2, GY, sq / 3, hq, cheer, sick, k);
    }
    if (!cv) guestBody(ctx, g, sx, sy, step, hop, cheer, g.nausea > 70, k);
    else if (guestScale === px.a) blit(ctx, cv, sx - GW / 2, sy - GY); else ctx.drawImage(cv, sx - GW / 2, sy - GY, GW, GH);
  } else guestBody(ctx, g, sx, sy, step, hop, cheer, g.nausea > 70, k);
  if (g.crew) { crewKit(ctx, g, sx, by, sy, hy, time); return; }
  if (g.gift) {
    const cols = ['#ef476f', '#ffd23f', '#06d6a0', '#3b8ed0', '#9b5de5'];
    const bx = sx + 5 + Math.sin(g.walk * 0.3 + time) * 1.2, byy = sy - 27 - bob;
    ctx.strokeStyle = 'rgba(60,60,60,0.6)'; ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(sx + 3, by - 8); ctx.lineTo(bx, byy + 4); ctx.stroke();
    ctx.fillStyle = cols[g.gift - 1];
    ctx.beginPath(); ctx.ellipse(bx, byy, 3.5, 4.3, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(bx - 1.1, byy - 1.4, 1, 1.4, 0, 0, 6.3); ctx.fill();
  } else if (rain && g.id % 3) {
    const uy = hy - 6.5 * k;
    ctx.strokeStyle = '#5b4636'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(sx + 2.5, by - 7 * k); ctx.lineTo(sx + 2.5, uy); ctx.stroke();
    ctx.fillStyle = HATS[g.id % 5];
    ctx.beginPath(); ctx.ellipse(sx + 2.5, uy, 7.5, 3.4, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(sx + 2.5, uy, 2.6, 3.4, 0, Math.PI, 0); ctx.fill();
  }
}
// What marks out the staff: a handyman's broom, a mechanic's toolbox and spanner, an entertainer's bear ears and balloons.
function crewKit(ctx, g, sx, by, sy, hy, time) {
  const work = g.st === 'work';
  ctx.lineCap = 'round';
  if (g.crew === 'clean') {
    const sw = work ? Math.sin(g.walk) * 4 : 0, bx = sx + 6 + sw;
    ctx.strokeStyle = '#8a5a35'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(sx + 3.4, by - 8); ctx.lineTo(bx, sy - 1.5); ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.moveTo(bx - 2.6, sy - 2.4); ctx.lineTo(bx + 2.6, sy - 2.4); ctx.lineTo(bx + 3.4, sy + 1); ctx.lineTo(bx - 3.4, sy + 1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(sx - 3, by - 7.4, 6, 1.5);
  } else if (g.crew === 'mech') {
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(sx - 3, by - 7.4, 6, 1.5);
    if (work) {
      const a = Math.sin(g.walk) * 0.7 - 0.9, wx = sx + 3.2 + Math.cos(a) * 6, wy = by - 9 + Math.sin(a) * 6;
      ctx.strokeStyle = '#c9d1de'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(sx + 3.2, by - 9); ctx.lineTo(wx, wy); ctx.stroke();
      ctx.fillStyle = '#ffd23f';
      for (let k = 0; k < 3; k++) { const ph = (time * 2.3 + k / 3) % 1, an = k * 2.1 + ph; ctx.fillRect(wx + Math.cos(an) * ph * 7 - 0.8, wy + Math.sin(an) * ph * 7 - 0.8, 1.6, 1.6); }
    } else {
      ctx.fillStyle = '#d63a5f'; ctx.fillRect(sx + 2.6, by - 4.4, 5.2, 3.6);
      ctx.strokeStyle = '#2b2d42'; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(sx + 3.8, by - 4.4); ctx.lineTo(sx + 3.8, by - 5.8); ctx.lineTo(sx + 6.6, by - 5.8); ctx.lineTo(sx + 6.6, by - 4.4); ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#c98b5a';
    ctx.beginPath(); ctx.arc(sx - 2.6, hy - 2.8, 1.7, 0, 6.3); ctx.arc(sx + 2.6, hy - 2.8, 1.7, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#ef476f';
    ctx.beginPath(); ctx.moveTo(sx, by - 10.2); ctx.lineTo(sx - 2.4, by - 11.6); ctx.lineTo(sx - 2.4, by - 8.8); ctx.closePath(); ctx.moveTo(sx, by - 10.2); ctx.lineTo(sx + 2.4, by - 11.6); ctx.lineTo(sx + 2.4, by - 8.8); ctx.closePath(); ctx.fill();
    const cols = ['#ef476f', '#3b8ed0', '#06d6a0'];
    ctx.strokeStyle = 'rgba(60,60,60,0.6)'; ctx.lineWidth = 0.6;
    for (let k = 0; k < 3; k++) {
      const bx = sx + 4 + k * 3.4 + Math.sin(g.walk * 0.3 + time + k) * 1.1, byy = hy - 13 - (k === 1 ? 3 : 0);
      ctx.beginPath(); ctx.moveTo(sx + 3.2, by - 8); ctx.lineTo(bx, byy + 4); ctx.stroke();
      ctx.fillStyle = cols[k];
      ctx.beginPath(); ctx.ellipse(bx, byy, 3, 3.8, 0, 0, 6.3); ctx.fill();
    }
  }
}
// Litter on a path: a few scraps, more of them the worse it is.
const TRASH = ['#ffffff', '#ffd23f', '#ef476f', '#8ed1fc', '#f4e3c0', '#c9d1de'];
function drawLitter(ctx, x, y, i, l) {
  const z = walkH(i);
  for (let k = 0; k < l * 2; k++) {
    const u = 0.14 + hash(x * 7 + k, y * 3 + k * 5) * 0.72, v = 0.14 + hash(y * 11 + k * 3, x + k) * 0.72;
    const px0 = isoX(x + u, y + v), py0 = isoY(x + u, y + v, z);
    ctx.fillStyle = TRASH[(x * 3 + y * 5 + k) % 6];
    if (k % 3 === 0) { ctx.beginPath(); ctx.moveTo(px0 - 2.2, py0); ctx.lineTo(px0 - 0.4, py0 - 2); ctx.lineTo(px0 + 2.2, py0 - 0.6); ctx.lineTo(px0 + 0.8, py0 + 1.4); ctx.closePath(); ctx.fill(); }
    else if (k % 3 === 1) ctx.fillRect(px0 - 1.3, py0 - 2.6, 2.6, 3.2);
    else { ctx.beginPath(); ctx.ellipse(px0, py0, 2.4, 1.3, 0.5, 0, 6.3); ctx.fill(); }
  }
}
// A spanner on the badge of a ride that has broken down.
function spanner(ctx, x, y, s) {
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 3.4 * s, y + 3.4 * s); ctx.lineTo(x + 1.6 * s, y - 1.6 * s); ctx.stroke();
  ctx.lineWidth = 1.8 * s;
  ctx.beginPath(); ctx.arc(x + 2.8 * s, y - 2.8 * s, 2.3 * s, 0.25 * Math.PI, 1.25 * Math.PI, true); ctx.stroke();
}
// The little bubble over a guest who just thought something.
function drawEmote(ctx, kind, x, y, a) {
  ctx.globalAlpha = a;
  ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(40,28,64,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(x, y, 7.2, 0, 6.3); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 2, y + 6.4); ctx.lineTo(x, y + 10); ctx.lineTo(x + 2.4, y + 6.2); ctx.fill();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const face = (col, mouth) => {
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 5, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#2b2d42';
    ctx.beginPath(); ctx.arc(x - 1.8, y - 1.2, 0.8, 0, 6.3); ctx.arc(x + 1.8, y - 1.2, 0.8, 0, 6.3); ctx.fill();
    ctx.strokeStyle = '#2b2d42'; ctx.lineWidth = 1;
    ctx.beginPath();
    if (mouth > 0) ctx.arc(x, y + 0.6, 2.4, 0.15 * Math.PI, 0.85 * Math.PI);
    else if (mouth < 0) ctx.arc(x, y + 3.6, 2.2, 1.2 * Math.PI, 1.8 * Math.PI);
    else { ctx.moveTo(x - 2, y + 2.2); ctx.lineTo(x + 2, y + 2.2); }
    ctx.stroke();
  };
  if (kind === 'smile') face('#ffd23f', 1);
  else if (kind === 'sick') face('#9fcf6a', -1);
  else if (kind === 'angry') face('#ef6a6a', -1);
  else if (kind === 'bored') face('#cfd6e3', 0);
  else if (kind === 'heart') {
    ctx.fillStyle = '#ef476f';
    ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.bezierCurveTo(x - 7, y - 1, x - 3, y - 6, x, y - 2); ctx.bezierCurveTo(x + 3, y - 6, x + 7, y - 1, x, y + 4); ctx.fill();
  } else if (kind === 'star') {
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    for (let k = 0; k < 10; k++) { const r = k % 2 ? 2.2 : 5, an = -Math.PI / 2 + (k * Math.PI) / 5; ctx.lineTo(x + Math.cos(an) * r, y + Math.sin(an) * r); }
    ctx.closePath(); ctx.fill();
  } else {
    const txt = kind === 'money' ? '$' : kind === 'zzz' ? 'z' : kind === 'clock' ? '…' : '!';
    ctx.fillStyle = kind === 'money' ? '#d63a5f' : kind === 'zzz' ? '#3b8ed0' : '#f78c1f';
    ctx.font = `900 10px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(txt, x, y + 0.5);
  }
  ctx.globalAlpha = 1;
}

// ---------- the frame ----------
let buckets = new Map();
const tp = {};
const trains = []; // flat list for one coaster: time on track, riders, moving (1) or waiting (0)
let fine = true; // zoomed in far enough for small details to be worth drawing
const gp = {};
const emotes = [], flashes = [];
const queueSpot = new Map();
const platN = new Int16Array(8);
let queuePv = -1;
// Cars in a loop, by coaster and piece: [cars on the way up, cars on the way down]. A loop is drawn in one
// go at its front tile, so its cars are drawn there too, each half's after that half of the track.
const loopCars = new Map();

function addBucket(i, item) {
  let b = buckets.get(i);
  if (!b) { b = []; buckets.set(i, b); }
  b.push(item);
}
// Rides bigger than one tile and coaster loops are not drawn when their front corner tile comes up, or
// they would cover guests, scenery and track that stand just in front of their sides. Each is drawn
// between two diagonals of tiles instead: after the last that holds something behind it, before the
// first that holds something in front of it. Only beside the short end of a 3x1 ride is a tile in
// front of it on that last diagonal: that tile waits and is drawn just after the ride.
const lateAt = [], lateWait = new Map();
let latePv = -1;
function planLate() {
  latePv = S.pv;
  lateAt.length = 0; lateWait.clear();
  const add = (d, e) => { (lateAt[d] || (lateAt[d] = [])).push(e); return e; };
  for (const id in S.objs) {
    const o = S.objs[id];
    if (o.kind === 'ride' && (o.w > 1 || o.h > 1)) {
      const d = o.x + o.y + Math.max(o.w, o.h) - 2, e = add(d, { o, held: [] });
      const wait = (x, y) => { if (inB(x, y) && x + y <= d) lateWait.set(idx(x, y), e); };
      for (let k = 0; k < o.w; k++) wait(o.x + k, o.y + o.h);
      for (let k = 0; k < o.h; k++) wait(o.x + o.w, o.y + k);
    } else if (o.kind === 'coaster') {
      for (let pi = 0; pi < o.pieces.length; pi++) {
        const p = o.pieces[pi];
        if (p.t === 'loop') add(p.x + p.y + Math.min(0, DX[p.d] + DY[p.d]), { c: o, pi, held: [] });
      }
    }
  }
}
// A loop: its far half, the cars on it, its near half, the cars on that.
function drawLoop(ctx, c, pi, wx0, wx1, wy0, wy1) {
  const p = c.pieces[pi];
  if (!p || p.t !== 'loop') return;
  const mx = p.x + 0.5 + DX[p.d] * 0.5, my = p.y + 0.5 + DY[p.d] * 0.5, X = isoX(mx, my), Y = isoY(mx, my, p.h0);
  if (X < wx0 - 110 || X > wx1 + 110 || Y - 150 > wy1 || Y + 50 < wy0) return;
  const alpha = ui0.editing && ui0.editing !== c.id ? 0.85 : undefined;
  const lc = loopCars.get(c.id * 1024 + pi), far = loopFarHalf(c, pi);
  for (let h = 0; h < 2; h++) {
    drawPiece(ctx, c, pi, alpha, undefined, h);
    const cars = lc && lc[h ? 1 - far : far];
    if (cars && cars.length) {
      if (cars.length > 1) cars.sort((a, b) => a.d - b.d);
      for (const car of cars) drawCar(ctx, c, car);
    }
  }
}
const bigRide = (id) => { const o = S.objs[id]; return !!o && (o.w > 1 || o.h > 1); };
let ui0 = { editing: 0 };
let lastZoom = 0, steady = 0; // frames since the zoom last changed
const again = [], row = [];

export function render(ctx, time, ui) {
  ui0 = ui;
  const { w, h, dpr } = view, z = cam.zoom, TH = themeOf(S.theme);
  if (S.theme !== stampTheme) { stampTheme = S.theme; stamps.clear(); if (SP.setTuft) SP.setTuft(TH.tuft === '#5aa83d' ? '#3d9a47' : TH.tuft); }
  const dark = look.dark !== null && look.dark !== undefined ? look.dark : look.night ? darkness() : 0;
  if (SP.setNight) SP.setNight(dark);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const detail = z >= 0.6 && look.q < 2;
  fine = z >= 0.6 && look.q < 3; setTrackDetail(fine);
  steady = z === lastZoom ? steady + 1 : 0;
  lastZoom = z;
  // The world is placed on whole device pixels. Then the ground's picture (land.js) and every ready-made picture
  // (scenery, track, guests) made at this scale is copied pixel for pixel, which is far cheaper than
  // copying it a fraction of a pixel off, and stays crisp.
  const A = dpr * z;
  px.a = A; px.e = Math.round(dpr * w / 2 - cam.x * A); px.f = Math.round(dpr * h / 2 - cam.y * A);
  const wk = S.wx ? S.wx.kind : 'sun';
  groundFrame(ctx, view, cam, px, steady, !!TH.windows && dark > 0.3, (1 - dark * 0.8) * (1 - 0.55 * fxWet()) * (wk === 'sun' ? 0.36 : 0.22));
  ctx.setTransform(A, 0, 0, A, px.e, px.f);
  const wx0 = cam.x - w / 2 / z - 48, wx1 = cam.x + w / 2 / z + 48;
  const wy0 = cam.y - h / 2 / z - 48, wy1 = cam.y + h / 2 / z;
  const rain = fxWet() > 0.5;
  // still scenery is drawn from ready-made pictures, except close up where the trees' gentle sway shows
  const stamp = (look.q >= 1 || z < 1.5) && z * dpr <= 3;
  picUntil = performance.now() + 3; // time this frame may spend making new pictures
  trackPictures(look.pics === false ? 99 : A, steady >= 2, px, picUntil);
  if (steady >= 2) stampScale = A;
  if (typeof document === 'undefined' || z * dpr > 3 || look.pics === false) { guestScale = 0; guestPics.clear(); }
  else if (steady >= 2 || !guestScale) {
    const gs = A;
    if (gs !== guestScale) { guestScale = gs; guestPics.clear(); }
  }
  clearLights(); emotes.length = 0; flashes.length = 0;

  // dynamic things go into per-tile buckets so they sort with the scenery
  buckets.clear();
  if (loopCars.size > 64) loopCars.clear(); // (coasters come and go)
  for (const v of loopCars.values()) { v[0].length = 0; v[1].length = 0; }
  for (const g of S.guests) {
    if (g.st === 'queue' || g.st === 'ride') continue;
    guestPos(g, gp);
    const tx = Math.max(0, Math.min(N - 1, Math.floor(gp.x))), ty = Math.max(0, Math.min(N - 1, Math.floor(gp.y)));
    addBucket(idx(tx, ty), { g, x: gp.x, y: gp.y, z: gp.z, d: gp.x + gp.y });
  }
  if (S.crew) for (const g of S.crew) {
    guestPos(g, gp);
    const tx = Math.max(0, Math.min(N - 1, Math.floor(gp.x))), ty = Math.max(0, Math.min(N - 1, Math.floor(gp.y)));
    addBucket(idx(tx, ty), { g, x: gp.x, y: gp.y, z: gp.z, d: gp.x + gp.y });
  }
  if (queuePv !== S.pv) { queueSpot.clear(); queuePv = S.pv; }
  for (const id in S.objs) {
    const c = S.objs[id];
    // people waiting stand along the ride's queue line, or in a little crowd by its entrance if it has none
    if (c.kind === 'coaster' && c.queue.length && S.gmap && c.sim && c.sim.stops && c.sim.stops.length) {
      // a railway: everyone waits by the platform they walked up to
      platN.fill(0);
      for (let k = 0; k < c.queue.length; k++) {
        const g = S.gmap.get(c.queue[k]);
        if (!g) continue;
        const pl = Math.min(7, g.plat || 0), kk = platN[pl]++;
        if (kk >= 12) continue;
        let spot = queueSpot.get(c.id * 8 + pl);
        if (spot === undefined) { const a = accessTiles(c, pl); spot = a.length ? a[a.length >> 1] : -1; queueSpot.set(c.id * 8 + pl, spot); }
        if (spot < 0) continue;
        const x = (spot % N) + 0.26 + (kk % 3) * 0.24 + ((kk / 3) | 0) % 2 * 0.1, y = ((spot / N) | 0) + 0.26 + ((kk / 3) | 0) * 0.22;
        addBucket(spot, { g, x, y, z: walkH(spot), d: x + y });
      }
    } else if (c.kind !== 'stall' && c.queue.length && S.gmap) {
      const line = queueLine(c);
      let spot = queueSpot.get(c.id * 8);
      if (spot === undefined) { const a = accessTiles(c); spot = a.length ? a[0] : -1; queueSpot.set(c.id * 8, spot); }
      const shown = line.length ? Math.min(c.queue.length, line.length * 4 + 8) : Math.min(12, c.queue.length);
      for (let k = 0; k < shown; k++) {
        const g = S.gmap.get(c.queue[k]);
        if (!g) continue;
        const ti = line.length ? line[Math.min(line.length - 1, k >> 2)] : spot;
        if (ti < 0) break;
        const kk = line.length && (k >> 2) >= line.length ? k - (line.length - 1) * 4 : line.length ? k & 3 : k;
        const x = (ti % N) + 0.26 + (kk % 3) * 0.24 + ((kk / 3) | 0) % 2 * 0.1, y = ((ti / N) | 0) + 0.26 + ((kk / 3) | 0) * 0.22;
        addBucket(ti, { g, x, y, z: walkH(ti), d: x + y });
      }
    }
    if (c.kind !== 'coaster' || !c.sim || c.sim.L < 13) continue;
    const T = COASTERS[c.ctype], sm = c.sim;
    // every train that is out on the track, plus one waiting in the station if there is one to spare
    trains.length = 0;
    if (c.st === 'test') trains.push(c.runT, 0, 1);
    else {
      let arriving = false;
      if (c.runs) for (const r of c.runs) { trains.push(r.t, r.riders.length, 1); if (r.t > sm.T - 3.2) arriving = true; }
      if (!arriving && (!c.runs || c.runs.length < trainsOf(c) || !c.runs.length)) trains.push(0, 0, 0);
    }
    for (let q = 0; q < trains.length; q += 3) {
      const moving = trains[q + 2] === 1, head = moving ? trainDist(sm, trains[q]) : STATION_HEAD;
      let riders = trains[q + 1];
      for (let j = 0; j < T.cars; j++) {
        let dist = head - j * CAR_LEN;
        if (!c.closed) dist = Math.max(0.1, Math.min(sm.L - 0.1, dist));
        if (!posAt(sm, dist, tp)) continue;
        const p = c.pieces[tp.pi];
        let sx, sy, sz = 0;
        if (p.t === 'loop') { sx = -DY[p.d]; sy = DX[p.d]; }
        else if (p.t === 'cork') { const th = corkAngle(tp.u); sx = -DY[p.d] * Math.cos(th); sy = DX[p.d] * Math.cos(th); sz = Math.sin(th); }
        else {
          const l = Math.hypot(tp.tx, tp.ty) || 1;
          sx = -tp.ty / l; sy = tp.tx / l;
          if (p.bank) {
            // lean into the turn with the rails: the outer rail is lifted by this much over half the track width
            const tan = (bankAt(c, tp.pi, tp.u) * 2) / 0.52, m = Math.hypot(1, tan);
            sx /= m; sy /= m; sz = tan / m;
          }
        }
        const v = sm.v[Math.min(sm.segs, tp.k)] || 0, engine = T.kind === 'train' && j === 0;
        const car = {
          car: 1, c, x: tp.x, y: tp.y, z: tp.z, tx: tp.tx, ty: tp.ty, tz: tp.tz, sx, sy, sz, d: tp.x + tp.y + 0.01,
          riders: engine ? 0 : Math.max(0, Math.min(2, riders)), first: j === 0, last: j === T.cars - 1, n: T.cars, j, time, v: moving ? v : 0,
          fun: moving && v > 9 && !isPlat(p) && !p.chain ? 1 : 0,
          // a boat throws up spray while it is still fast on level water
          wet: wetRide(c.ctype) && moving && v > 5.5 && !p.chain && p.h0 === p.h1 ? Math.min(1, (v - 5.5) / 4) : 0,
          // a spinning car turns as it goes, more on the way down; it stands still in the station
          spin: T.spin ? dist * 0.45 + Math.sin(dist * 0.11 + j * 1.3) * 1.6 + j * 1.9 : 0,
        };
        if (!engine) riders -= 2;
        // the on-ride camera flashes as the middle of the train goes by
        if (p.t === 'photo' && moving && j === 1 && Math.abs(tp.u - 0.5) < 0.22) flashes.push(isoX(tp.x, tp.y), isoY(tp.x, tp.y, tp.z + 1.2));
        if (p.t === 'loop') {
          const key = c.id * 1024 + tp.pi;
          let lc = loopCars.get(key);
          if (!lc) loopCars.set(key, (lc = [[], []]));
          lc[tp.u < 0.5 ? 0 : 1].push(car);
        } else {
          const tx = Math.max(0, Math.min(N - 1, Math.floor(tp.x))), ty = Math.max(0, Math.min(N - 1, Math.floor(tp.y)));
          addBucket(idx(tx, ty), car);
        }
        if (j === 0 && moving && dark > 0.05) { const lx = isoX(tp.x, tp.y), ly = isoY(tp.x, tp.y, tp.z + 0.5); pool(lx, ly, 46, COOL, 0.9, 0.8); halo(lx, ly, 12, COOL, 0.8); }
      }
      // the camera follows the first train in the list
      if (q === 0 && ui.follow === c.id && posAt(sm, head, tp)) ui.followPos = [isoX(tp.x, tp.y), isoY(tp.x, tp.y, tp.z), tp.k];
    }
  }

  const sel = ui.sel;
  if (latePv !== S.pv) planLate();
  // what stands on one tile (apart from the ground): scenery, track, a stall, guests and cars, the entrance
  const cell = (x, y, i, sx, sy, he) => {
    const sc = S.scn[i];
    if (S.path[i] && S.water[i]) bridge(ctx, TH, x, y, i, sx, isoY(x, y, S.h[i] + 1), S.path[i] === 2);
    if (S.lit[i] && fine) drawLitter(ctx, x, y, i, S.lit[i]);
    if (sc) {
      // a fence joins up with the fences on the tiles round it: 1 = at x - 1, 2 = x + 1, 4 = y - 1, 8 = y + 1
      const nb = sc === SCN.fence ? (x > 0 && S.scn[i - 1] === sc ? 1 : 0) | (x + 1 < N && S.scn[i + 1] === sc ? 2 : 0) | (y > 0 && S.scn[i - N] === sc ? 4 : 0) | (y + 1 < N && S.scn[i + N] === sc ? 8 : 0) : undefined;
      if (!STILL[sc]) drawScenery(ctx, sc, sx, sy + HH, time, hash(x, y));
      else if (stamp) stampScenery(ctx, sc, sx, sy + HH, hash(x, y), dark > 0.3, nb);
      else drawScenery(ctx, sc, sx, sy + HH, time, stampHash(hash(x, y)), nb); // the same look as its picture
      if (dark > 0.05 && GLOW[sc]) {
        const [r, col, top, hr] = GLOW[sc], k = sc === SCN.torch ? 0.9 + Math.sin(time * 9 + x * 3) * 0.1 : 1;
        pool(sx, sy + HH, r, col, k); halo(sx, sy + HH - top, hr, col, k);
      }
    }
    let roofs = null;
    if (S.trk.has(i)) {
      for (const s of S.trk.get(i)) {
        const c = S.objs[s.c];
        if (!c) continue;
        const p = c.pieces[s.p];
        if (!p || p.t === 'loop') continue; // loops are drawn between the diagonals, see planLate
        drawPiece(ctx, c, s.p, ui.editing && ui.editing !== c.id ? 0.85 : undefined, i);
        if (isPlat(p)) {
          (roofs || (roofs = [])).push(c, p);
          if (dark > 0.05) pool(sx, sy + 6, 62, WARM, 0.7, 0.7);
        }
      }
    }
    const oid = S.occ[i];
    if (oid) {
      const o = S.objs[oid];
      if (o && o.w === 1 && o.h === 1) drawObj(o);
    }
    const b = buckets.get(i);
    if (b) {
      if (b.length > 1) b.sort((p, q) => p.d - q.d);
      for (const e of b) {
        if (e.car) drawCar(ctx, e.c, e);
        else {
          const gx = isoX(e.x, e.y), gy = isoY(e.x, e.y, e.z);
          drawGuest(ctx, e.g, gx, gy, sel && sel.kind === 'guest' && sel.id === e.g.id, time, rain);
          if (e.g.emT > 0 && fine) emotes.push(e.g.em, gx, gy - 27, Math.min(1, e.g.emT * 2));
        }
      }
    }
    if (roofs) for (let k = 0; k < roofs.length; k += 2) stationRoof(ctx, roofs[k], roofs[k + 1]);
    if (x === S.ent.x && y === S.ent.y) {
      drawEntrance(ctx, x, y, he, time);
      if (dark > 0.05) pool(sx, sy, 96, WARM, 0.9, 0.7);
    }
  };
  const drawObj = (o) => {
    const ox = isoX(o.x + o.w / 2, o.y + o.h / 2), oy = isoY(o.x + o.w / 2, o.y + o.h / 2, o.z);
    // a new building pops up with a little bounce
    const age = o.pop ? time - o.pop : 9;
    const squash = age < 0.45 ? 1 + Math.sin((age / 0.45) * Math.PI) * 0.16 * (1 - age / 0.45) - (age < 0.12 ? (0.12 - age) * 2.5 : 0) : 1;
    if (squash !== 1) { ctx.save(); ctx.translate(ox, oy); ctx.scale(2 - squash, squash); ctx.translate(-ox, -oy); }
    setOrigin(ox, oy);
    if (o.kind === 'ride') drawRide(ctx, o, time); else drawStall(ctx, o, time);
    if (squash !== 1) ctx.restore();
    if (dark > 0.05 && o.open) {
      const run = o.spin || 0, w = o.w + o.h;
      if (o.kind === 'ride') {
        // the ground round it, and its own height
        const c = RIDE_GLOW[o.type] || WARM, top = (RIDE_TOP[o.type] || 3) * ZH, k = 0.72 + run * (0.16 + 0.1 * Math.sin(time * 5 + o.id));
        pool(ox, oy + 4, 30 + 25 * w, c, k, 0.6);
        pool(ox, oy - top * 0.5, 14 + 17 * w, WARM, 0.8, Math.max(0.7, (top * 0.62) / (14 + 17 * w)));
      } else pool(ox, oy - 4, 66, WARM, 0.95, 0.75);
    }
  };
  for (let d = 0; d <= 2 * N - 2; d++) {
    const xa = Math.max(0, d - N + 1), xb = Math.min(N - 1, d);
    for (let x = xa; x <= xb; x++) {
      const y = d - x, i = idx(x, y);
      const he = heff(i), sx = isoX(x, y), sy = isoY(x, y, he);
      if (sx < wx0 - HW || sx > wx1 + HW || sy > wy1 + (S.trk.has(i) ? 460 : S.occ[i] ? 240 : 120)) continue;
      if (sy < wy0 - 40 && sy < wy0 - 40 - cliffDrop(x, y, i, he)) continue;
      // from the picture of the ground, only tiles that can hide something behind them are drawn again
      if (hides[i] && !(S.occ[i] && bigRide(S.occ[i]))) again.push(x, y, i); // (the ground of a big ride comes just before the ride)
      else if (detail && S.water[i] && !S.path[i]) ripple(ctx, x, y, sx, sy, time);
      row.push(x, y, i, sx, sy, he);
    }
    if (again.length) { tilesAgain(ctx, again); again.length = 0; }
    for (let k = 0; k < row.length; k += 6) {
      const w = lateWait.get(row[k + 2]);
      if (w) w.held.push(row[k], row[k + 1], row[k + 2], row[k + 3], row[k + 4], row[k + 5]);
      else cell(row[k], row[k + 1], row[k + 2], row[k + 3], row[k + 4], row[k + 5]);
    }
    row.length = 0;
    // the big things that go between this diagonal and the next
    const L = lateAt[d];
    if (L) for (const e of L) {
      if (e.o) {
        const o = e.o;
        if (S.objs[o.id] !== o) continue;
        const ox = isoX(o.x + o.w / 2, o.y + o.h / 2), oy = isoY(o.x + o.w / 2, o.y + o.h / 2, o.z), r = (o.w + o.h) * 34;
        if (ox > wx0 - r && ox < wx1 + r && oy - (RIDE_TOP[o.type] || 3) * 8 - 90 < wy1 && oy + r * 0.5 > wy0) {
          for (let b = o.y; b < o.y + o.h; b++) for (let a = o.x; a < o.x + o.w; a++) if (hides[idx(a, b)]) again.push(a, b, idx(a, b));
          if (again.length) { tilesAgain(ctx, again); again.length = 0; }
          drawObj(o);
        }
      } else drawLoop(ctx, e.c, e.pi, wx0, wx1, wy0, wy1);
      // a tile in front of the ride that had to wait for it
      if (e.held.length) { for (let k = 0; k < e.held.length; k += 6) cell(e.held[k], e.held[k + 1], e.held[k + 2], e.held[k + 3], e.held[k + 4], e.held[k + 5]); e.held.length = 0; }
    }
  }
  for (let k = 0; k < emotes.length; k += 4) drawEmote(ctx, emotes[k], emotes[k + 1], emotes[k + 2], emotes[k + 3]);
  if (look.q < 1) cloudShadows(ctx, time);
  drawFxWorld(ctx, z);

  // weather gloom and night: shade the whole picture, then let the lights shine through
  const gloom = Math.max(fxWet(), fxSnow() * 0.35, wk === 'cloud' ? 0.4 : 0) * 0.22;
  drawLight(ctx, view, px, dark, gloom, look.q);
  ctx.setTransform(px.a, 0, 0, px.a, px.e, px.f);
  drawFxGlow(ctx);
  if (flashes.length) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    for (let k = 0; k < flashes.length; k += 2) { ctx.moveTo(flashes[k] + 13, flashes[k + 1]); ctx.arc(flashes[k], flashes[k + 1], 13, 0, 6.3); }
    ctx.fill();
  }
  if (!ui.photo) drawOverlays(ctx, time, ui);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawFxScreen(ctx, w, h);
}

// Scenery that does not move (apart from a gentle sway) can be stamped from a picture made once, which
// is much cheaper than drawing its shapes again every frame. Four pictures per kind cover the size variety.
const STILL = SCENERY.map((d) => !!d && ['oak', 'pine', 'snowpine', 'palm', 'cactus', 'bush', 'hedge', 'topiary', 'flowers', 'rock', 'bench', 'picnic', 'statue', 'snowman', 'lamp',
  'birch', 'cherry', 'maple', 'tulips', 'planter', 'bin', 'gazebo', 'mushroom', 'lantern', 'fence',
  'sandstone', 'fern', 'tiki', 'lavarock', 'neon', 'tank'].includes(d.id));
// lamps, lanterns, neon signs and glowing lava rocks get two pictures: by day, and lit at night
// what they throw on the ground: how far, the colour, how high the bulb is, how far it shines itself
const GLOW = [];
for (const [id, v] of [['lamp', [92, WARM, 41, 20]], ['lantern', [84, FIRE, 30, 16]], ['neon', [80, PINK, 26, 18]], ['torch', [78, FIRE, 27, 18]], ['lavarock', [52, FIRE, 6, 10]]]) GLOW[SCN[id]] = v;
const LIT = SCENERY.map((d) => !!d && ['lamp', 'lantern', 'neon', 'lavarock'].includes(d.id));
// The pictures are made at the screen's own scale (stampScale, set once the zoom has settled), so
// stamping is a plain copy rather than shrinking a big picture every time.
const stamps = new Map();
let stampTheme = '';
let stampScale = 1;
// Still scenery comes in four looks per kind (size, colours, apples...): the same four whether it is
// drawn from its picture or as shapes, so nothing changes when the zoom or the picture quality does.
const stampHash = (hsh) => (Math.min(3, (hsh * 4) | 0) + 0.5) / 4;
// (nb: which neighbours a fence joins up with; each combination is a picture of its own)
function stampScenery(ctx, code, cx, cy, hsh, lit, nb) {
  const b = Math.min(3, (hsh * 4) | 0), key = ((code * 4 + b) * 2 + (lit && LIT[code] ? 1 : 0)) * 16 + (nb || 0);
  let c = stamps.get(key);
  if (c === undefined || (c && c.s !== stampScale)) {
    if (typeof document !== 'undefined') {
      const cv = c ? c.cv : document.createElement('canvas'), s = stampScale;
      cv.width = Math.ceil(72 * s); cv.height = Math.ceil(88 * s);
      const g = cv.getContext('2d');
      g.setTransform(s, 0, 0, s, 0, 0);
      drawScenery(g, code, 36, 72, 0, (b + 0.5) / 4, nb);
      c = { cv, s };
    } else c = null;
    stamps.set(key, c);
  }
  if (!c) drawScenery(ctx, code, cx, cy, 0, stampHash(hsh), nb);
  else if (c.s === px.a) blit(ctx, c.cv, cx - 36, cy - 72);
  else ctx.drawImage(c.cv, cx - 36, cy - 72, 72, 88);
}

// What the shadows on the ground are made from: scenery's own outline in one colour, and solids for the rides.
const outlines = new Map();
setShapes({
  scenery(code, hsh, col) {
    const b = Math.min(3, (hsh * 4) | 0), key = code * 4 + b + col;
    let c = outlines.get(key);
    if (!c) {
      const cv = document.createElement('canvas'); cv.width = 72; cv.height = 88;
      const g = cv.getContext('2d');
      drawScenery(g, code, 36, 72, 0, (b + 0.5) / 4);
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, 72, 88);
      outlines.set(key, (c = { cv, s: 1 }));
    }
    return c;
  },
  ride: solidsOf,
  draw(g, code, x, y, hsh) { if (code !== undefined) drawScenery(g, code, x, y, 0, stampHash(hsh)); },
});

// Soft shadows of clouds drifting over the park.
let cloudSprite = null;
function cloudShadows(ctx, time) {
  if (!cloudSprite) {
    if (typeof document === 'undefined') return;
    cloudSprite = document.createElement('canvas');
    cloudSprite.width = cloudSprite.height = 128;
    const g = cloudSprite.getContext('2d'), gr = g.createRadialGradient(64, 64, 8, 64, 64, 64);
    gr.addColorStop(0, 'rgba(20,40,70,0.13)'); gr.addColorStop(0.6, 'rgba(20,40,70,0.08)'); gr.addColorStop(1, 'rgba(20,40,70,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }
  const span = N * HW * 2.6;
  ctx.globalAlpha = themeOf(S.theme).ripple ? 0.4 : 0.75;
  for (let k = 0; k < 5; k++) {
    const sp = 9 + k * 2.3, rw = 340 + k * 40;
    const x = ((k * 0.23 * span + time * sp) % span) - span / 2, y = N * HH * (0.1 + ((k * 0.37) % 1) * 1.7);
    ctx.drawImage(cloudSprite, x - rw, y - rw * 0.42, rw * 2, rw * 0.84);
    ctx.drawImage(cloudSprite, x + rw * 0.5, y - rw * 0.2, rw * 1.3, rw * 0.55);
  }
  ctx.globalAlpha = 1;
}

// A wooden bridge deck one level above the water, with railings on the open sides and posts into the water.
function bridge(ctx, TH, x, y, i, sx, sy, queue) {
  const P = (xx, yy) => inB(xx, yy) && S.path[idx(xx, yy)];
  ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [px, py] of [[sx - HW + 6, sy + HH], [sx + HW - 6, sy + HH], [sx, sy + HH * 2 - 3]]) { ctx.moveTo(px, py); ctx.lineTo(px, py + 15); }
  ctx.stroke();
  ctx.fillStyle = '#8a6540';
  ctx.beginPath(); ctx.moveTo(sx - HW, sy + HH); ctx.lineTo(sx, sy + HH * 2); ctx.lineTo(sx, sy + HH * 2 + 4); ctx.lineTo(sx - HW, sy + HH + 4); ctx.fill();
  ctx.fillStyle = '#74532f';
  ctx.beginPath(); ctx.moveTo(sx + HW, sy + HH); ctx.lineTo(sx, sy + HH * 2); ctx.lineTo(sx, sy + HH * 2 + 4); ctx.lineTo(sx + HW, sy + HH + 4); ctx.fill();
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + HW, sy + HH); ctx.lineTo(sx, sy + HH * 2); ctx.lineTo(sx - HW, sy + HH); ctx.closePath();
  ctx.fillStyle = queue ? QUEUE[(x + y) & 1] : (x + y) & 1 ? '#d9b383' : '#d0a877'; ctx.fill();
  if (fine) {
    ctx.strokeStyle = 'rgba(90,60,30,0.22)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let k = 1; k < 4; k++) { ctx.moveTo(sx - HW + k * 16, sy + HH - k * 8 + 16 * 0 + 0); ctx.lineTo(sx - HW + k * 16 + HW, sy + HH - k * 8 + HH); }
    ctx.stroke();
  }
  // railings where the bridge does not carry on
  ctx.strokeStyle = queue ? QUEUE[2] : '#f4f1ea'; ctx.lineWidth = 2;
  ctx.beginPath();
  const rail = (ax, ay, bx, by) => { ctx.moveTo(ax, ay - 9); ctx.lineTo(bx, by - 9); ctx.moveTo(ax, ay); ctx.lineTo(ax, ay - 9); ctx.moveTo(bx, by); ctx.lineTo(bx, by - 9); };
  if (!P(x, y - 1)) rail(sx + 2, sy + 1, sx + HW - 2, sy + HH);
  if (!P(x - 1, y)) rail(sx - 2, sy + 1, sx - HW + 2, sy + HH);
  if (!P(x + 1, y)) rail(sx + HW - 2, sy + HH, sx + 2, sy + HH * 2 - 1);
  if (!P(x, y + 1)) rail(sx - HW + 2, sy + HH, sx - 2, sy + HH * 2 - 1);
  ctx.stroke();
}

// A glint that comes and goes on a water tile.
function ripple(ctx, x, y, sx, sy, time) {
  const ph = (time * 0.6 + hash(x, y) * 6) % 3;
  if (ph >= 1.6) return;
  ctx.strokeStyle = `rgba(255,255,255,${0.55 * Math.sin((ph / 1.6) * Math.PI)})`; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
  const ox = (hash(y, x) - 0.5) * 24, oy = HH + (hash(x + 9, y) - 0.5) * 10;
  ctx.beginPath(); ctx.moveTo(sx + ox - 6, sy + oy); ctx.lineTo(sx + ox + 6, sy + oy); ctx.stroke();
}

function drawEntrance(ctx, x, y, he, time) {
  // an arch across the entrance path, at the front edge of the map
  const lx = isoX(x, y + 1), ly = isoY(x, y + 1, he), rx = isoX(x + 1, y + 1), ry = isoY(x + 1, y + 1, he);
  const H = 48;
  for (const [px, py, k] of [[lx, ly, 0], [rx, ry, 1]]) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath(); ctx.ellipse(px, py + 1, 8, 4, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#ef476f';
    ctx.beginPath(); ctx.roundRect(px - 5, py - H, 10, H + 2, 2.5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    for (let j = 0; j < 4; j++) ctx.fillRect(px - 5, py - H + 6 + j * 11, 10, 4.5);
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(px + 2, py - H, 3, H + 2);
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.arc(px, py - H - 3, 5.5, 0, 6.3); ctx.fill();
    // a pennant on each post
    const wv = Math.sin(time * 4 + k * 2) * 2;
    ctx.strokeStyle = '#5b4636'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(px, py - H - 7); ctx.lineTo(px, py - H - 22); ctx.stroke();
    ctx.fillStyle = k ? '#06d6a0' : '#3b8ed0';
    ctx.beginPath(); ctx.moveTo(px, py - H - 22); ctx.lineTo(px + 12, py - H - 18 + wv); ctx.lineTo(px, py - H - 14); ctx.fill();
  }
  ctx.fillStyle = '#3b8ed0';
  ctx.beginPath();
  ctx.moveTo(lx - 2, ly - H + 2); ctx.lineTo(rx + 2, ry - H + 2); ctx.lineTo(rx + 2, ry - H + 18); ctx.lineTo(lx - 2, ly - H + 18);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(30,20,50,0.35)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath(); ctx.moveTo(lx - 2, ly - H + 2); ctx.lineTo(rx + 2, ry - H + 2); ctx.lineTo(rx + 2, ry - H + 6); ctx.lineTo(lx - 2, ly - H + 6); ctx.fill();
  ctx.save();
  ctx.translate((lx + rx) / 2, (ly + ry) / 2 - H + 10.5);
  ctx.transform(1, (ry - ly) / (rx - lx), 0, 1, 0, 0);
  ctx.fillStyle = '#fff'; ctx.font = `900 8.5px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('COASTR', 0, 0.5, rx - lx - 3); // narrowed a little if needed to stay on the banner
  ctx.restore();
}

// ---------- overlays ----------
function outline(ctx, x, y, w, h, z, fill, stroke) {
  rectPath(ctx, x, y, w, h, z);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}
// A warning dot on a coaster track, the same size on screen at any zoom: a pulsing halo, a white rim
// and a solid red middle, so it shows on any track colour, on grass, water and at night.
function warnDot(ctx, x, y, s, pulse, r0) {
  const r = r0 * s;
  ctx.fillStyle = `rgba(255,40,60,${0.16 + 0.2 * pulse})`;
  ctx.beginPath(); ctx.arc(x, y, r * (1.6 + 0.4 * pulse), 0, 6.3); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r + 1.2 * s, 0, 6.3);
  ctx.fillStyle = 'rgba(70,10,25,0.55)'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3);
  ctx.fillStyle = '#ff2d45'; ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2 * s; ctx.stroke();
}
function pill(ctx, text, x, y, col, s) {
  ctx.font = `800 ${12 * s}px ${FONT}`;
  const tw = Math.max(18 * s, ctx.measureText(text).width + 12 * s);
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.roundRect(x - tw / 2, y - 9 * s, tw, 18 * s, 9 * s); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5 * s);
}
// A round button floating on the map, with an arrow pointing along (ax, ay) on screen.
function handle(ctx, x, y, r, col, ink, ax, ay, s, kind) {
  ctx.fillStyle = 'rgba(20,20,40,0.25)';
  ctx.beginPath(); ctx.arc(x, y + 2.5 * s, r, 0, 6.3); ctx.fill();
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill();
  ctx.strokeStyle = 'rgba(30,20,50,0.55)'; ctx.lineWidth = 1.6 * s; ctx.stroke();
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(Math.atan2(ay, ax));
  ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  if (kind === 2) { ctx.moveTo(-5, -6); ctx.lineTo(1, 0); ctx.lineTo(-5, 6); ctx.moveTo(1, -6); ctx.lineTo(7, 0); ctx.lineTo(1, 6); }
  else if (kind === 1) { ctx.moveTo(-2, -6); ctx.lineTo(4, 0); ctx.lineTo(-2, 6); }
  else { ctx.moveTo(-8, 0); ctx.lineTo(7, 0); ctx.moveTo(1, -6); ctx.lineTo(7, 0); ctx.lineTo(1, 6); }
  ctx.stroke();
  ctx.restore();
}

function drawOverlays(ctx, time, ui) {
  const pulse = 0.6 + 0.4 * Math.sin(time * 5), s = 1 / cam.zoom;
  // selected object
  if (ui.sel && ui.sel.kind === 'obj') {
    const o = S.objs[ui.sel.id];
    if (o && o.kind !== 'coaster') outline(ctx, o.x, o.y, o.w, o.h, o.z + 0.05, null, `rgba(255,255,255,${0.5 + 0.4 * pulse})`);
    else if (o) for (const p of o.pieces) if (isPlat(p)) outline(ctx, p.x, p.y, 1, 1, p.h0 + 0.25, null, `rgba(255,255,255,${0.5 + 0.4 * pulse})`);
  }
  // rough spots on the coaster being built or looked at: one dot for each stretch, at its roughest point
  const rc = S.objs[ui.editing] || (ui.sel && ui.sel.kind === 'obj' && S.objs[ui.sel.id]);
  if (rc && rc.kind === 'coaster' && rc.closed && rc.sim && rc.sim.ok && rc.I > 8) {
    const sm = rc.sim, lim = Math.max(1.1, sm.maxGl * 0.7);
    let best = -1, worst = 0, gap = 99;
    for (let k = 2; k <= sm.segs + 4; k++) {
      const kk = Math.min(k, sm.segs), rough = k <= sm.segs ? Math.max(sm.gl[kk] / lim, sm.gv[kk] / 4.4) : 0;
      if (rough > 1) { gap = 0; if (rough > worst) { worst = rough; best = kk; } continue; }
      // a stretch ends after a few calm samples
      if (++gap === 4 && best >= 0) {
        const q = best % sm.n;
        warnDot(ctx, isoX(sm.X[q], sm.Y[q]), isoY(sm.X[q], sm.Y[q], sm.Z[q] + 0.3), s, pulse, 7);
        best = -1; worst = 0;
      }
    }
  }
  // where a train would stop, on every coaster: a bigger dot with an exclamation mark
  for (const id in S.objs) {
    const c = S.objs[id];
    if (c.kind !== 'coaster' || !c.sim || c.sim.stall < 0) continue;
    const sm = c.sim, q = Math.min(sm.segs, sm.n - 1), x = isoX(sm.X[q], sm.Y[q]), y = isoY(sm.X[q], sm.Y[q], sm.Z[q] + 0.3);
    warnDot(ctx, x, y, s, pulse, 10);
    ctx.fillStyle = '#fff'; ctx.font = `900 ${13 * s}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('!', x, y + 0.5 * s);
  }
  // ghost for the active tool
  const g = ui.ghost;
  if (g) {
    const FILL = ['rgba(255,70,70,0.45)', 'rgba(80,230,140,0.4)', 'rgba(255,183,3,0.45)'], STROKE = ['#ffe1e1', '#eafff2', '#fff3cf'];
    // amber: it can be built here, but there is a catch (g.note says what)
    const ok = !g.ok ? 0 : g.note ? 2 : 1;
    if (g.kind === 'tiles') {
      for (const tl of g.tiles) {
        if (!inB(tl[0], tl[1])) continue;
        const k = tl[2] === undefined ? ok : tl[2] ? 1 : 0;
        outline(ctx, tl[0], tl[1], 1, 1, heff(idx(tl[0], tl[1])) + 0.03, FILL[k], STROKE[k]);
      }
      if (g.label && g.tiles.length) {
        const tl = g.arrow ? g.tiles[1] : g.tiles[g.tiles.length - 1];
        if (inB(tl[0], tl[1])) pill(ctx, g.label, isoX(tl[0] + 0.5, tl[1] + 0.5), isoY(tl[0] + 0.5, tl[1] + 0.5, heff(idx(tl[0], tl[1]))) - 22 * s, g.poor ? '#d63a5f' : '#2b2d42', s);
      }
      if (g.arrow && g.note && inB(g.arrow.x, g.arrow.y)) pill(ctx, g.note, isoX(g.arrow.x + 0.5 + DX[g.arrow.d], g.arrow.y + 0.5 + DY[g.arrow.d]), isoY(g.arrow.x + 0.5 + DX[g.arrow.d], g.arrow.y + 0.5 + DY[g.arrow.d], S.h[idx(g.arrow.x, g.arrow.y)]) + 30 * s, '#b97800', s);
      if (g.arrow && inB(g.arrow.x, g.arrow.y)) arrow(ctx, g.arrow.x + 0.5 + DX[g.arrow.d] * 2.2, g.arrow.y + 0.5 + DY[g.arrow.d] * 2.2, S.h[idx(g.arrow.x, g.arrow.y)] + 0.4, g.arrow.d, '#fff');
    } else if (g.kind === 'box') {
      const z = inB(g.x, g.y) ? S.h[idx(g.x, g.y)] : 2;
      outline(ctx, g.x, g.y, g.w, g.h, z + 0.03, FILL[ok], STROKE[ok]);
      if (g.draw && ok) {
        ctx.globalAlpha = 0.7;
        setOrigin(isoX(g.x + g.w / 2, g.y + g.h / 2), isoY(g.x + g.w / 2, g.y + g.h / 2, z));
        g.draw(ctx);
        ctx.globalAlpha = 1;
      }
    } else if (g.kind === 'station') {
      for (let k = 0; k < 3; k++) {
        const x = g.x + DX[g.d] * k, y = g.y + DY[g.d] * k;
        if (inB(x, y)) outline(ctx, x, y, 1, 1, S.h[idx(x, y)] + 0.03, FILL[ok], STROKE[ok]);
      }
      const ax = g.x + 0.5 + DX[g.d] * 2.2, ay = g.y + 0.5 + DY[g.d] * 2.2;
      if (inB(g.x, g.y)) arrow(ctx, ax, ay, S.h[idx(g.x, g.y)] + 0.4, g.d, '#fff');
    }
    if (g.note && g.ok && g.kind !== 'tiles' && inB(g.x, g.y)) {
      const cx = g.kind === 'box' ? g.x + g.w / 2 : g.x + 0.5 + DX[g.d], cy = g.kind === 'box' ? g.y + g.h / 2 : g.y + 0.5 + DY[g.d];
      pill(ctx, g.note, isoX(cx, cy), isoY(cx, cy, S.h[idx(g.x, g.y)]) + 34 * s, '#b97800', s);
    }
  }
  // where the other players in a shared park are pointing: a tile in their colour and a flag with their name
  for (const [slot, c] of room.cursors) {
    if (!inB(c.x, c.y)) continue;
    const z = heff(idx(c.x, c.y)) + 0.04, col = COLORS[slot] || '#fff', name = playerName(slot);
    if (!name) continue;
    outline(ctx, c.x, c.y, 1, 1, z, col + '40', col);
    const cx = isoX(c.x + 0.5, c.y + 0.5), cy = isoY(c.x + 0.5, c.y + 0.5, z);
    ctx.strokeStyle = col; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - 20 * s); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx, cy, 3 * s, 0, 6.3); ctx.fill();
    pill(ctx, name, cx, cy - 29 * s, col, s);
  }
  // the tile you can drag from to draw a line or an area
  if (ui.handle && inB(ui.handle.x, ui.handle.y)) {
    const { x, y } = ui.handle, z = heff(idx(x, y)) + 0.04;
    outline(ctx, x, y, 1, 1, z, `rgba(255,255,255,${0.12 + 0.14 * pulse})`, `rgba(255,255,255,${0.7 + 0.3 * pulse})`);
    const cx = isoX(x + 0.5, y + 0.5), cy = isoY(x + 0.5, y + 0.5, z);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(30,20,50,0.6)'; ctx.lineWidth = 1.5 * s;
    ctx.beginPath(); ctx.arc(cx, cy, 6 * s, 0, 6.3); ctx.fill(); ctx.stroke();
  }
  // coaster editor: where the next piece goes
  if (ui.editing && ui.pick !== null && ui.pick !== undefined) {
    // the piece picked for changing glows white
    const c = S.objs[ui.editing], sm = c && c.sim;
    if (sm) {
      ctx.strokeStyle = `rgba(255,255,255,${0.55 + 0.35 * pulse})`; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      let pen = false;
      for (let k = 0; k <= sm.n; k++) {
        const q = k % sm.n;
        if (sm.PI[q] !== ui.pick && !(pen && sm.PI[(k - 1 + sm.n) % sm.n] === ui.pick && (k < sm.n || c.closed))) { pen = false; continue; }
        const x = isoX(sm.X[q], sm.Y[q]), y = isoY(sm.X[q], sm.Y[q], sm.Z[q] + 0.3);
        if (pen) ctx.lineTo(x, y); else { ctx.moveTo(x, y); pen = true; }
        if (sm.PI[q] !== ui.pick) pen = false;
      }
      ctx.stroke();
    }
  }
  if (ui.editing) {
    const c = S.objs[ui.editing];
    if (c && !c.closed) {
      const e = endState(c);
      if (inB(e.x, e.y)) {
        const gz = heff(idx(e.x, e.y));
        outline(ctx, e.x, e.y, 1, 1, gz + 0.03, `rgba(255,255,255,${0.2 + 0.2 * pulse})`, 'rgba(255,255,255,0.9)');
        if (e.h > gz + 0.2) {
          ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(isoX(e.x + 0.5, e.y + 0.5), isoY(e.x + 0.5, e.y + 0.5, gz));
          ctx.lineTo(isoX(e.x + 0.5, e.y + 0.5), isoY(e.x + 0.5, e.y + 0.5, e.h));
          ctx.stroke(); ctx.setLineDash([]);
        }
      }
      // mark the station entry so it is clear where the track must come back to
      const f = c.pieces[0];
      arrow(ctx, f.x + 0.5 - DX[f.d] * 0.9, f.y + 0.5 - DY[f.d] * 0.9, f.h0 + 0.5, f.d, '#06d6a0', 0.85);
      // previews of the pieces on offer, each with a button to tap
      const cs = ui.cands;
      if (cs) {
        for (const q of cs) if (q.gc && q.key === ui.hot) drawPiece(ctx, q.gc, 1, q.ok ? 0.8 : 0.3);
        for (const q of cs) {
          const hotOne = q.key === ui.hot, r = (hotOne ? 21 : 18) * s;
          if (q.kind) handle(ctx, q.hx, q.hy, 14 * s, q.on ? '#2b2d42' : '#ffffff', q.on ? '#fff' : '#2b2d42', 0, q.kind === 'up' ? -1 : 1, s, q.two ? 2 : 1);
          else handle(ctx, q.hx, q.hy, r, !q.ok ? '#c9ced8' : q.stall ? '#ffb703' : '#ffd23f', q.ok ? '#2b2d42' : '#8d93a6', q.ax, q.ay, s, 0);
        }
      } else arrow(ctx, e.x + 0.5 - DX[e.d] * 0.25, e.y + 0.5 - DY[e.d] * 0.25, e.h + 0.5, e.d, '#ffd23f', 1 + 0.12 * pulse);
    }
  }
  // badges over rides
  if (cam.zoom >= 0.55) {
    for (const id in S.objs) {
      const o = S.objs[id];
      const [cx, cy] = objCenter(o);
      const top = cy - objTop(o) * ZH - 6;
      let text = null, col = '#3d405b';
      if (o.kind === 'coaster' && !o.closed) { text = '…'; col = '#f78c1f'; }
      else if (o.kind === 'coaster' && o.sim && !o.sim.ok) { text = '!'; col = '#e63946'; }
      else if (!o.open) { text = '×'; col = '#8d99ae'; }
      else if (o.noAccess) { text = '!'; col = '#e63946'; }
      else if (o.broken) { text = ' '; col = '#f78c1f'; }
      else if (o.kind !== 'stall' && o.queue.length) text = String(o.queue.length);
      if (!text) continue;
      pill(ctx, text, cx, top, col, 1 / Math.max(0.8, cam.zoom));
      if (text === ' ') spanner(ctx, cx, top, 1 / Math.max(0.8, cam.zoom));
    }
  }
}

function arrow(ctx, x, y, z, d, col, sc = 1) {
  const fx = DX[d], fy = DY[d], nx = -fy, ny = fx;
  const P = (a, b) => [isoX(x + fx * a * sc + nx * b * sc, y + fy * a * sc + ny * b * sc), isoY(x + fx * a * sc + nx * b * sc, y + fy * a * sc + ny * b * sc, z)];
  const pts = [P(0.45, 0), P(0.05, 0.36), P(0.05, 0.14), P(-0.4, 0.14), P(-0.4, -0.14), P(0.05, -0.14), P(0.05, -0.36)];
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
  ctx.closePath();
  ctx.fillStyle = col; ctx.fill();
  ctx.strokeStyle = 'rgba(30,20,50,0.6)'; ctx.lineWidth = 1.5; ctx.lineJoin = 'round'; ctx.stroke();
}

/** The overview map of the park being played: land, paths, rides, tracks, guests and the part on screen. */
export function miniMap(ctx, w, h) {
  const TH = themeOf(S.theme), sx = w / (2 * N), sy = (h - 10) / (2 * N);
  ctx.fillStyle = TH.far[1]; ctx.fillRect(0, 0, w, h);
  for (let d = 0; d <= 2 * N - 2; d++) {
    for (let x = Math.max(0, d - N + 1); x <= Math.min(N - 1, d); x++) {
      const y = d - x, i = idx(x, y), z = S.h[i];
      const o = S.occ[i] ? S.objs[S.occ[i]] : null;
      ctx.fillStyle = o ? (o.kind === 'stall' ? '#f78c1f' : '#9b5de5') : S.trk.has(i) ? '#ef476f' : S.path[i] ? (S.path[i] === 2 ? QUEUE[2] : '#fff3d0')
        : S.water[i] ? TH.water : S.scn[i] ? shade(TH.pal[Math.min(6, z)][0], -0.16) : TH.pal[Math.min(6, z)][0];
      ctx.fillRect(w / 2 + (x - y) * sx - sx, 8 + (x + y) * sy - (z - 2) * 1.2, sx * 2 + 0.6, sy * 2 + 0.6 + (z > 2 ? (z - 2) * 1.2 : 0));
    }
  }
  ctx.fillStyle = '#2b2d42';
  for (let k = 0; k < S.guests.length; k += 2) { const g = S.guests[k]; ctx.fillRect(w / 2 + (g.tx - g.ty) * sx - 0.8, 8 + (g.tx + g.ty) * sy, 1.6, 1.6); }
  // the part of the park the screen shows
  const cx = w / 2 + (cam.x / HW) * sx, cy = 8 + ((cam.y + 2 * ZH) / HH) * sy, rw = (view.w / cam.zoom / HW) * sx, rh = (view.h / cam.zoom / HH) * sy;
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(cx - rw / 2, cy - rh / 2, rw, rh);
  ctx.strokeStyle = '#2b2d42'; ctx.lineWidth = 1; ctx.strokeRect(cx - rw / 2 - 1, cy - rh / 2 - 1, rw + 2, rh + 2);
}
/** The tile under a point of the overview map. */
export function miniMapTile(px, py, w, h) {
  const u = (px - w / 2) / (w / (2 * N)), v = (py - 8) / ((h - 10) / (2 * N));
  return { x: Math.max(0, Math.min(N - 1, Math.round((u + v) / 2))), y: Math.max(0, Math.min(N - 1, Math.round((v - u) / 2))) };
}

/** A tiny picture of a whole map for the scenario list. m = {h, water, scn, path, theme}. */
// rides, coaster track and stalls in the small pictures of saved parks
const THUMB_OBJ = [null, '#ef476f', '#7b2cbf', '#ff9f1c'];
export function mapThumb(ctx, m, w, h) {
  const TH = themeOf(m.theme), sx = w / (2 * N), sy = (h - 10) / (2 * N);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, TH.far[0]); g.addColorStop(1, TH.far[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  for (let d = 0; d <= 2 * N - 2; d++) {
    for (let x = Math.max(0, d - N + 1); x <= Math.min(N - 1, d); x++) {
      const y = d - x, i = idx(x, y), z = m.h[i];
      const px = w / 2 + (x - y) * sx, py = 8 + (x + y) * sy - (z - 2) * 1.6;
      const ob = m.obj ? m.obj[i] : 0;
      ctx.fillStyle = ob ? THUMB_OBJ[ob] : m.water[i] ? TH.water : m.path[i] ? TH.path : m.scn[i] ? shade(TH.pal[Math.min(6, z)][0], -0.28) : TH.pal[Math.max(0, Math.min(6, z))][(x + y) & 1];
      ctx.fillRect(px - sx, py, sx * 2 + 0.6, sy * 2 + 0.6 + (z > 2 ? (z - 2) * 1.6 : 0));
    }
  }
}
