// The crowd as it walks about: guests and staff on foot, what they carry, what they think, and what they drop.
// Everyone's steps are painted once (paintWalker in people.js) into a strip per look and direction, and copied from it.
import { walkH } from './world.js';
import { isoX, isoY, shade } from './iso.js';
import { hash } from './land.js';
import { lookOf, paintWalker } from './people.js';
import { ball, bulge, bent, stillAt, INK, INK2, PI, TAU } from './draw.js';

const HATS = ['#ef476f', '#ffd23f', '#06d6a0', '#3b8ed0', '#9b5de5'];
// one step picture: how far it reaches from the feet, in world pixels
const L = 7.5, R = 7.5, T = 24, B = 3.4, STEPS = 9; // eight phases of a step, and standing still
const strips = new Map();
const ROOM = 15e6; // pixels all strips together may have
let held = 0, scale = 0, until = 0, frame = 0, A = 1, E = 0, F = 0;

/** Once per frame: px places the world, s is the scale pictures are made at, end the moment to stop making them. */
export function crowdFrame(px, s, end) {
  A = px.a; E = px.e; F = px.f; scale = s; until = end; frame++;
  if (held > ROOM) {
    const old = [...strips.entries()].filter(([, c]) => c.used < frame - 30).sort((p, q) => p[1].used - q[1].used);
    for (const [k, c] of old) { if (held < ROOM * 0.75) break; held -= c.cv.width * c.cv.height; strips.delete(k); }
  }
}
export function clearCrowd() { strips.clear(); held = 0; }

function paintCell(g, w, look, k, view, ph, pose) {
  // the shadow at the feet, then the person
  if (pose !== 1) { g.fillStyle = 'rgba(24,16,58,0.12)'; g.beginPath(); g.ellipse(0.8, 0.2, 5.6 * k, 2.6 * k, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(24,16,58,0.2)'; g.beginPath(); g.ellipse(0.4, 0, 3.9 * k, 1.8 * k, 0, 0, TAU); g.fill(); }
  if (view & 1) g.scale(-1, 1);
  paintWalker(g, look, view > 1, ph, pose, k, w.hat, w.crew);
}
/** view: 0 towards us and right, 1 towards us and left, 2 away and right, 3 away and left. */
function person(ctx, w, sx, sy, k, view, ph, pose) {
  const cell = ph < 0 ? 8 : ph, key = w.lookKey + view + (pose ? 'p' + pose : '');
  let c = strips.get(key);
  if (!c || (c.s !== scale && performance.now() < until)) {
    if (c) held -= c.cv.width * c.cv.height;
    const cv = c ? c.cv : document.createElement('canvas'), s = scale;
    const cw = Math.ceil((L + R) * s), ch = Math.ceil((T + B) * s);
    cv.width = cw * STEPS; cv.height = ch; held += cv.width * ch;
    c = { cv, s, cw, ch, done: 0, used: frame }; strips.set(key, c);
  }
  c.used = frame;
  let at = cell;
  if (!(c.done & (1 << cell))) {
    // not painted yet: paint it if there is time, or show another step of the same person for now
    if (performance.now() < until || !c.done) {
      const g = c.cv.getContext('2d');
      g.setTransform(c.s, 0, 0, c.s, cell * c.cw + Math.round(L * c.s), Math.round(T * c.s));
      paintCell(g, w, w.lookOf || (w.lookOf = lookOf(w.id * 7 + 3, w.skin, w.hair, w.shirt)), k, view, ph, pose);
      c.done |= 1 << cell;
    } else { at = 0; while (!(c.done & (1 << at))) at++; }
  }
  if (c.s === A) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(c.cv, at * c.cw, 0, c.cw, c.ch, Math.round(sx * A + E) - Math.round(L * c.s), Math.round(sy * A + F) - Math.round(T * c.s), c.cw, c.ch);
    ctx.setTransform(A, 0, 0, A, E, F);
  } else ctx.drawImage(c.cv, at * c.cw, 0, c.cw, c.ch, sx - L, sy - T, c.cw / c.s, c.ch / c.s);
}

export function drawGuest(ctx, g, sx, sy, sel, time, rain, fine) {
  const k = g.id % 7 === 0 ? 0.82 : 1; // some guests are children
  if (sel) {
    ctx.strokeStyle = 'rgba(40,24,60,0.4)'; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.ellipse(sx, sy, 8.6, 4.3, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2; ctx.stroke();
  }
  if (!fine) {
    // far away a guest is just a shirt and a head
    ctx.fillStyle = 'rgba(24,16,58,0.2)';
    ctx.beginPath(); ctx.ellipse(sx, sy, 4.4 * k, 2.2 * k, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = g.shirt; ctx.fillRect(sx - 3 * k, sy - 11 * k, 6 * k, 10 * k);
    ctx.fillStyle = g.skin; ctx.beginPath(); ctx.arc(sx, sy - 13.8 * k, 3.1 * k, 0, TAU); ctx.fill();
    ctx.fillStyle = g.hair; ctx.beginPath(); ctx.arc(sx, sy - 14.4 * k, 3.2 * k, PI, 0); ctx.fill();
    return;
  }
  if (g.lookHat !== g.hat || !g.lookKey) { g.lookHat = g.hat; g.lookKey = (g.crew || '') + g.id + '/' + (g.hat || 0) + ':'; g.lookOf = null; }
  const cheer = g.emT > 1.6 && (g.em === 'star' || g.em === 'smile') && !g.crew, sick = g.nausea > 70;
  const walking = g.st === 'walk', dx = g.nx - g.tx, dy = g.ny - g.ty;
  let view = g.id & 1; // whoever stands looks this way or that
  if (walking || g.st === 'idle') view = dx > 0 ? 0 : dy > 0 ? 1 : dx < 0 ? 3 : dy < 0 ? 2 : view;
  if (cheer) view &= 1;
  const hop = cheer ? Math.abs(Math.sin((g.emT - 1.6) * 8)) * 3.4 : 0;
  const ph = walking && !cheer ? ((Math.floor((g.walk / TAU) * 8) % 8) + 8) % 8 : -1;
  if (cheer) { ctx.fillStyle = 'rgba(24,16,58,0.22)'; ctx.beginPath(); ctx.ellipse(sx, sy, (4.4 - hop * 0.3) * k, (2 - hop * 0.14) * k, 0, 0, TAU); ctx.fill(); }
  // what is held on the far side of somebody walking away comes first
  const behind = view > 1, m = view & 1 ? -1 : 1, carry = g.crew ? kit : g.gift ? balloon : rain && g.id % 3 ? umbrella : null;
  if (carry && behind) carry(ctx, g, sx, sy, k, m, time, hop);
  person(ctx, g, sx, sy - hop, k, view, ph, cheer ? 1 : sick ? 2 : 0);
  if (carry && !behind) carry(ctx, g, sx, sy, k, m, time, hop);
}

function string(ctx, x0, y0, x1, y1) { ctx.strokeStyle = 'rgba(50,40,70,0.6)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2 + 1, (y0 + y1) / 2 + 1.5, x1, y1); ctx.stroke(); }
function toyBalloon(ctx, x, y, col, r) {
  stillAt(ctx, 'crowdballoon' + col + r, [x, y], r + 1.5, r * 1.3 + 1.5, r + 1.5, r * 1.3 + 2.5, (g) => {
    g.beginPath(); g.moveTo(0, r * 1.25); g.bezierCurveTo(-r * 0.6, r, -r, r * 0.35, -r, -r * 0.2); g.bezierCurveTo(-r, -r * 1.5, r, -r * 1.5, r, -r * 0.2); g.bezierCurveTo(r, r * 0.35, r * 0.6, r, 0, r * 1.25); g.closePath();
    g.fillStyle = col; g.fill(); bulge(g, 0, -r * 0.2, r * 1.05, r * 1.25); g.strokeStyle = INK2; g.lineWidth = 0.7; g.stroke();
    g.beginPath(); g.moveTo(-0.9, r * 1.25 + 1.2); g.lineTo(0, r * 1.25 - 0.3); g.lineTo(0.9, r * 1.25 + 1.2); g.closePath(); g.fillStyle = col; g.fill();
  });
}
function balloon(ctx, g, sx, sy, k, m, time, hop) {
  const hx = sx + 3.9 * m * k, hy = sy - 6.6 * k - hop, bx = sx + 5.4 * m + Math.sin(g.walk * 0.3 + time) * 1.4, by = sy - 29 * k - hop;
  string(ctx, hx, hy, bx, by + 5); toyBalloon(ctx, bx, by, HATS[g.gift - 1], 4);
}
function umbrella(ctx, g, sx, sy, k, m, time, hop) {
  const x = sx + 2.6 * m * k, y = sy - 24.5 * k - hop, col = HATS[g.id % 5];
  ctx.strokeStyle = INK2; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(x, sy - 7 * k - hop); ctx.lineTo(x, y); ctx.stroke(); ctx.strokeStyle = '#d9dee8'; ctx.lineWidth = 0.9; ctx.stroke();
  stillAt(ctx, 'umbrella' + col, [x, y], 11, 9, 11, 6, (q) => {
    q.beginPath(); q.moveTo(-9, 2); q.bezierCurveTo(-8, -6.6, 8, -6.6, 9, 2); for (let n = 0; n < 4; n++) q.quadraticCurveTo(6.75 - n * 4.5, -0.2, 4.5 - n * 4.5, 2); q.closePath(); q.fillStyle = col; q.fill();
    q.save(); q.clip(); q.fillStyle = shade(col, 0.4); q.beginPath(); q.moveTo(0, -5); q.quadraticCurveTo(-4.6, -3.6, -4.5, 3); q.lineTo(0, 3); q.quadraticCurveTo(0.4, -2, 0, -5); q.fill(); q.fillStyle = 'rgba(24,16,58,0.2)'; q.beginPath(); q.moveTo(0, -5); q.quadraticCurveTo(5, -3.6, 4.5, 3); q.lineTo(10, 3); q.lineTo(9, -6); q.fill(); q.restore();
    q.strokeStyle = INK2; q.lineWidth = 0.8; q.stroke(); q.beginPath(); q.moveTo(0, -5); q.lineTo(0, -6.6); q.stroke();
  });
}
// What marks out the staff: a handyman's broom, a mechanic's toolbox and spanner, an entertainer's balloons.
function kit(ctx, g, sx, sy, k, m, time) {
  const work = g.st === 'work', hx = sx + 3.8 * m, hy = sy - 6.4;
  ctx.lineCap = 'round';
  if (g.crew === 'clean') {
    const sw = work ? Math.sin(g.walk) * 4 : 0, bx = sx + 7 * m + sw;
    for (const [c, w] of [[INK2, 2.4], ['#b07a45', 1.4]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(hx - 1.4 * m, hy - 5.4); ctx.lineTo(bx, sy - 1.8); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(bx - 1.8, sy - 3); ctx.lineTo(bx + 1.8, sy - 3); ctx.lineTo(bx + 3.8 + sw * 0.2, sy + 1.4); ctx.quadraticCurveTo(bx, sy + 2.4, bx - 3.8 + sw * 0.2, sy + 1.4); ctx.closePath(); ctx.fillStyle = '#f2c23c'; ctx.fill(); ctx.strokeStyle = INK2; ctx.lineWidth = 0.7; ctx.stroke();
    ctx.beginPath(); for (const q of [-1.8, 0, 1.8]) { ctx.moveTo(bx + q * 0.6, sy - 2.4); ctx.lineTo(bx + q * 1.2 + sw * 0.2, sy + 1.4); } ctx.strokeStyle = 'rgba(130,80,20,0.6)'; ctx.lineWidth = 0.5; ctx.stroke(); ctx.fillStyle = '#ef476f'; ctx.fillRect(bx - 2, sy - 3.6, 4, 1.1);
    if (work && Math.abs(sw) > 1) { ctx.fillStyle = 'rgba(230,215,190,0.55)'; for (let q = 0; q < 3; q++) { const f = (time * 2.2 + q / 3) % 1; ctx.beginPath(); ctx.arc(bx + Math.sign(sw) * (3 + f * 7), sy - f * 4 + q, 1.6 * (1 - f) + 0.5, 0, TAU); ctx.fill(); } }
  } else if (g.crew === 'mech') {
    if (work) {
      const a = Math.sin(g.walk) * 0.7 - 0.9, x0 = hx, y0 = hy - 2.6, wx = x0 + Math.cos(a) * 7 * m, wy = y0 + Math.sin(a) * 7;
      for (const [c, w] of [[INK2, 3], ['#dfe5ee', 1.8]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(wx, wy); ctx.stroke(); ctx.beginPath(); ctx.arc(wx + Math.cos(a) * 1.8 * m, wy + Math.sin(a) * 1.8, 1.7, a + (m > 0 ? 0.8 : PI - 0.8), a + (m > 0 ? TAU - 0.8 : PI + 0.8), m < 0); ctx.stroke(); }
      for (let q = 0; q < 5; q++) { const f = (time * 2.3 + q / 5) % 1, an = q * 1.4 + Math.floor(time * 2.3 + q / 5) * 2.1, r = f * 9; ctx.fillStyle = q % 2 ? '#ffd23f' : '#fff2b0'; ctx.beginPath(); ctx.arc(wx + Math.cos(an) * r, wy + Math.sin(an) * r + f * f * 5, 0.9 * (1 - f) + 0.25, 0, TAU); ctx.fill(); }
    } else stillAt(ctx, 'toolbox', [hx + 0.8 * m, sy - 2.4], 6, 7, 6, 5, (q) => {
      q.strokeStyle = INK2; q.lineWidth = 2; q.lineJoin = 'round'; q.beginPath(); q.moveTo(-2, -1.6); q.lineTo(-2, -4.2); q.lineTo(2, -4.2); q.lineTo(2, -1.6); q.stroke(); q.strokeStyle = '#dfe5ee'; q.lineWidth = 1; q.stroke();
      q.beginPath(); q.roundRect(-4, -2, 8, 4.8, 0.8); q.fillStyle = '#ef476f'; q.fill(); q.fillStyle = 'rgba(255,255,255,0.45)'; q.fillRect(-3.4, -1.6, 6.8, 0.8); q.fillStyle = '#ffd23f'; q.fillRect(-0.9, -0.4, 1.8, 1.5); q.beginPath(); q.roundRect(-4, -2, 8, 4.8, 0.8); q.strokeStyle = INK2; q.lineWidth = 0.7; q.stroke();
    });
  } else {
    const P = [['#ef476f', 1, -31], ['#3b8ed0', 6.6, -34.5], ['#ffd23f', 12, -30.5], ['#06d6a0', 7.4, -27.6]];
    P.forEach(([c, dx, dy], q) => { const bx = sx + dx * m + Math.sin(g.walk * 0.3 + time * 1.3 + q) * 1.2, by = sy + dy + Math.cos(time * 1.1 + q * 2) * 0.7; string(ctx, hx, hy, bx, by + 4); });
    P.forEach(([c, dx, dy], q) => { const bx = sx + dx * m + Math.sin(g.walk * 0.3 + time * 1.3 + q) * 1.2, by = sy + dy + Math.cos(time * 1.1 + q * 2) * 0.7; toyBalloon(ctx, bx, by, c, 3.7); });
  }
}

// ---------- litter ----------
// a few scraps on a path tile, more of them the worse it is
const SCRAP = [
  (g) => { g.beginPath(); g.moveTo(-2.4, 0.4); g.lineTo(-0.6, -2); g.lineTo(2.4, -0.8); g.lineTo(1, 1.5); g.closePath(); g.fillStyle = '#ffffff'; g.fill(); g.stroke(); g.beginPath(); g.moveTo(-1.2, -0.2); g.lineTo(1, 0.2); g.stroke(); }, // paper
  (g) => { g.save(); g.rotate(1.1); g.beginPath(); g.moveTo(-1.2, 2.2); g.lineTo(-1.7, -2); g.lineTo(1.7, -2); g.lineTo(1.2, 2.2); g.closePath(); g.fillStyle = '#ef476f'; g.fill(); g.stroke(); g.fillStyle = '#ffffff'; g.fillRect(-1.5, -0.6, 3, 1.1); g.restore(); }, // cup
  (g) => { g.beginPath(); g.moveTo(-2.4, -0.6); g.quadraticCurveTo(-0.4, 2.8, 2.6, -0.8); g.quadraticCurveTo(0.2, 1, -2.4, -0.6); g.closePath(); g.fillStyle = '#ffd23f'; g.fill(); g.stroke(); }, // peel
  (g) => { g.beginPath(); g.ellipse(0, 0, 1.9, 1.2, 0.4, 0, TAU); g.fillStyle = '#5aa7e6'; g.fill(); g.stroke(); g.fillStyle = '#ffffff'; g.fillRect(-0.8, -0.7, 1.4, 0.6); }, // can
];
export function drawLitter(ctx, x, y, i, l) {
  const z = walkH(i);
  for (let k = 0; k < l * 2; k++) {
    const u = 0.14 + hash(x * 7 + k, y * 3 + k * 5) * 0.72, v = 0.14 + hash(y * 11 + k * 3, x + k) * 0.72, n = (x * 3 + y * 5 + k) % 4;
    stillAt(ctx, 'scrap' + n, [isoX(x + u, y + v), isoY(x + u, y + v, z)], 4, 4, 4, 4, (g) => { g.fillStyle = 'rgba(24,16,58,0.2)'; g.beginPath(); g.ellipse(0.4, 1, 2.8, 1.3, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(40,24,60,0.5)'; g.lineWidth = 0.5; SCRAP[n](g); });
  }
}

// ---------- thoughts ----------
const FONT = 'ui-rounded, "Segoe UI", system-ui, sans-serif';
/** The little bubble over somebody who just thought something. age counts down from about 2.4. */
export function drawEmote(ctx, kind, x, y, left) {
  const a = Math.min(1, left * 2), pop = left > 2.1 ? 1 + Math.sin(Math.min(1, (2.5 - left) / 0.4) * PI) * 0.18 : 1;
  ctx.globalAlpha = a;
  if (pop !== 1) { bent(true); ctx.save(); ctx.translate(x, y + 9); ctx.scale(pop, pop); ctx.translate(-x, -y - 9); }
  stillAt(ctx, 'emote-' + kind, [x, y], 10, 10, 10, 13, (g) => {
    const bubble = () => { g.beginPath(); g.arc(0, 0, 7.6, PI * 0.68, PI * 2.38); g.lineTo(0.4, 11); g.closePath(); };
    g.save(); g.translate(0.8, 1.2); bubble(); g.fillStyle = 'rgba(24,16,58,0.25)'; g.fill(); g.restore();
    g.lineJoin = 'round'; bubble(); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = INK2; g.lineWidth = 1; g.stroke(); g.lineCap = 'round';
    const face = (col, mouth) => {
      ball(g, [0, 0], 5.5, col, INK); g.fillStyle = '#2b2d42'; g.beginPath(); g.ellipse(-1.9, -1, 0.8, 1.1, 0, 0, TAU); g.ellipse(1.9, -1, 0.8, 1.1, 0, 0, TAU); g.fill();
      g.strokeStyle = '#2b2d42'; g.lineWidth = 1; g.beginPath();
      if (mouth > 0) { g.arc(0, 0.7, 2.7, 0.1 * PI, 0.9 * PI); g.closePath(); g.fillStyle = '#c2304f'; g.fill(); } else if (mouth < 0) g.arc(0, 4, 2.3, 1.2 * PI, 1.8 * PI); else { g.moveTo(-2, 2.3); g.lineTo(2, 2.3); }
      g.stroke();
      if (kind === 'angry') { g.beginPath(); g.moveTo(-3.4, -3.4); g.lineTo(-1, -2.3); g.moveTo(3.4, -3.4); g.lineTo(1, -2.3); g.stroke(); }
    };
    if (kind === 'smile') face('#ffd23f', 1); else if (kind === 'sick') face('#9fcf6a', -1); else if (kind === 'angry') face('#ef6a6a', -1); else if (kind === 'bored') face('#cfd6e3', 0);
    else if (kind === 'heart') { g.beginPath(); g.moveTo(0, 5); g.bezierCurveTo(-9, -1, -4, -7.4, 0, -2.6); g.bezierCurveTo(4, -7.4, 9, -1, 0, 5); g.fillStyle = '#ef476f'; g.fill(); bulge(g, 0, -0.6, 6.4, 6); g.strokeStyle = INK2; g.lineWidth = 0.8; g.stroke(); }
    else if (kind === 'star') { g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 2.5 : 5.8, an = -PI / 2 + (k * PI) / 5; g.lineTo(Math.cos(an) * r, Math.sin(an) * r + 0.3); } g.closePath(); g.fillStyle = '#ffb703'; g.fill(); bulge(g, 0, 0, 6, 6); g.strokeStyle = INK2; g.lineWidth = 0.8; g.stroke(); }
    else { g.fillStyle = kind === 'money' ? '#d63a5f' : kind === 'zzz' ? '#3b8ed0' : '#f78c1f'; g.font = `900 11px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(kind === 'money' ? '$' : kind === 'zzz' ? 'z' : kind === 'clock' ? '…' : '!', 0, 0.6); }
  });
  if (pop !== 1) { ctx.restore(); bent(false); }
  ctx.globalAlpha = 1;
}
