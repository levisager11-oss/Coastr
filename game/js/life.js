// Small lives of their own round the park: boats and dolphins on the sea, balloons over the horizon, birds that cross the
// sky, butterflies and fireflies at the flower beds, ducks and jumping fish on the ponds. Only to look at: all of it comes
// from the clock and a tile's number, nothing is kept and nothing in the game knows of it.
import { N } from './data.js';
import { isoX, isoY, shade } from './iso.js';
import { hash, SEA } from './land.js';
import { halo, WARM, GREEN, GOLD } from './light.js';
import { INK2, TAU, PI } from './draw.js';

const SAIL = [['#ef476f', '#ffffff'], ['#ffd23f', '#f78c1f'], ['#06b58c', '#e9fff7'], ['#3b8ed0', '#ffffff'], ['#9b5de5', '#ffd6e8']];
const wrap = (v, n) => ((v % n) + n) % n;
const inView = (x, y, V, m) => x > V.x0 - m && x < V.x1 + m && y > V.y0 - m && y < V.y1 + m * 1.6;

// ---------- on the sea ----------
// dir: to the right or left; down: 1 comes towards us, -1 sails away
function sailboat(ctx, x, y, dir, down, k, time, dark) {
  const [a, b] = SAIL[k % SAIL.length], lean = Math.sin(time * 1.1 + k * 2) * 0.05, bob = Math.sin(time * 1.7 + k) * 0.9;
  // the wake, then its shade on the water
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
  ctx.beginPath(); for (const [s, l] of [[-3, 30], [3.4, 24]]) { ctx.moveTo(x - dir * 12, y + s * 0.4 + 2); ctx.quadraticCurveTo(x - dir * 22, y - 3 * down + s, x - dir * (14 + l), y - 9 * down + s * 1.7); } ctx.stroke();
  ctx.fillStyle = 'rgba(12,44,96,0.22)'; ctx.beginPath(); ctx.ellipse(x + 5, y + 3, 19, 5, 0, 0, TAU); ctx.fill();
  ctx.save(); ctx.translate(x, y + bob); ctx.scale(dir, 1); ctx.transform(1, 0.34 * down, 0, 1, 0, 0); ctx.rotate(lean);
  // sails: a big one behind the mast, a small one in front, both with a stripe and a bright edge
  const sail = (p, col, col2) => {
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.quadraticCurveTo(p[2], p[3], p[4], p[5]); ctx.lineTo(p[6], p[7]); ctx.closePath();
    ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = INK2; ctx.lineWidth = 1; ctx.stroke();
    ctx.save(); ctx.clip(); ctx.fillStyle = col2; ctx.fillRect(-22, -20, 44, 6); ctx.fillStyle = 'rgba(30,20,70,0.14)'; ctx.fillRect(p[6] - 3.4, -46, 3.4, 44); ctx.restore();
  };
  ctx.fillStyle = '#7a5230'; ctx.fillRect(-0.9, -39, 1.8, 36);
  sail([-1.6, -37, -13, -20, -15.5, -6.5, -1.6, -6.5], a, b); sail([1.6, -33, 7, -20, 13, -5.5, 1.6, -6.5], shade(b, -0.03), a);
  ctx.beginPath(); ctx.moveTo(-17, -4); ctx.lineTo(18, -4); ctx.quadraticCurveTo(13, 4.4, 6, 4.6); ctx.lineTo(-11, 4.6); ctx.quadraticCurveTo(-16, 3, -17, -4); ctx.closePath();
  ctx.fillStyle = '#fff8ea'; ctx.fill(); ctx.strokeStyle = INK2; ctx.lineWidth = 1.1; ctx.stroke(); ctx.fillStyle = a; ctx.fillRect(-15.6, -1.6, 31, 2.1);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(x, y + 4.6, 14, 3.6, 0, 0.25, PI - 0.25); ctx.stroke();
  if (dark > 0.3) halo(x + dir * 2, y - 12, 26, WARM, 0.9);
}
// back out of the water, over in an arc, and in again
function dolphin(ctx, x, y, t, dir) {
  if (t < 0 || t > 1) return;
  const px = x + dir * (t - 0.5) * 40, py = y - Math.sin(t * PI) * 17, a = Math.atan2(-Math.cos(t * PI) * 17 * PI, 40);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.2;
  for (const s of [-1, 1]) { const q = s < 0 ? t : t - 0.82; if (q > 0 && q < 0.6) { ctx.globalAlpha = 1 - q / 0.6; ctx.beginPath(); ctx.ellipse(x + dir * s * 20, y, 4 + q * 16, 2 + q * 7, 0, 0, TAU); ctx.stroke(); } } ctx.globalAlpha = 1;
  ctx.save(); ctx.beginPath(); ctx.rect(x - 60, y - 60, 120, 61); ctx.clip(); ctx.translate(px, py); ctx.scale(dir, 1); ctx.rotate(a);
  ctx.beginPath(); ctx.moveTo(12, 0.6); ctx.quadraticCurveTo(7, -5.4, -1, -4.6); ctx.lineTo(-4.4, -8.4); ctx.lineTo(-5, -3.8); ctx.quadraticCurveTo(-9, -2.6, -13, 0.4); ctx.lineTo(-17, -2.2); ctx.lineTo(-15.4, 2); ctx.lineTo(-17, 5.4); ctx.lineTo(-12, 2.6); ctx.quadraticCurveTo(-2, 5.2, 7, 2.6); ctx.closePath();
  ctx.fillStyle = '#5f86ad'; ctx.fill(); ctx.strokeStyle = INK2; ctx.lineWidth = 0.9; ctx.stroke();
  ctx.fillStyle = '#dcebf7'; ctx.beginPath(); ctx.moveTo(11, 1.2); ctx.quadraticCurveTo(0, 1.4, -8, 2.4); ctx.quadraticCurveTo(0, 4.6, 7, 2.4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1d2b45'; ctx.beginPath(); ctx.arc(7.4, -0.8, 0.8, 0, TAU); ctx.fill();
  ctx.restore();
}
function tumbleweed(ctx, x, y, k, time) {
  const hop = Math.abs(Math.sin(time * 2.6 + k * 2)) * 8, r = 6.5 + (k % 3), a = time * 3 + k;
  ctx.fillStyle = 'rgba(60,24,50,0.2)'; ctx.beginPath(); ctx.ellipse(x + 3 + hop * 0.6, y + 1, r, r * 0.42, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#8a6034'; ctx.lineWidth = 1.2; ctx.beginPath();
  for (let j = 0; j < 5; j++) { const b = a + j * 1.26; ctx.moveTo(x + Math.cos(b) * r, y - r - hop + Math.sin(b) * r); ctx.bezierCurveTo(x - Math.sin(b) * r * 0.9, y - r - hop + Math.cos(b) * r, x - Math.cos(b) * r, y - r - hop, x + Math.cos(b + 2.2) * r, y - r - hop + Math.sin(b + 2.2) * r); }
  ctx.stroke(); ctx.strokeStyle = '#c99a5c'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(x, y - r - hop, r * 0.9, r * 0.5, a, 0, TAU); ctx.ellipse(x, y - r - hop, r * 0.45, r * 0.95, a, 0, TAU); ctx.stroke();
}
/** What moves on the sea or the desert round the park. behind: only what is on the far side, drawn before the park. */
export function drawAround(ctx, V, TH, time, dark, behind) {
  const L = N + 34, tropic = TH.decor === 'tropic';
  for (let k = 0; k < 6; k++) {
    // two edges behind the park, two in front of it; k even runs along x, odd along y
    if ((k % 3 === 2) !== behind) continue;
    const dir = (k * 7) % 4 < 2 ? 1 : -1, s = wrap(time * (0.24 + (k % 3) * 0.07) * dir + k * 23, L) - 17, off = behind ? -7 - (k % 2) * 3 : N + 5 + ((k * 5) % 4) * 1.7;
    const u = k % 2 ? off : s, v = k % 2 ? s : off, x = isoX(u, v), y = isoY(u, v, SEA);
    if (!inView(x, y, V, 60)) continue;
    // along x the way leads down to the right, along y down to the left
    const face = k % 2 ? -dir : dir;
    if (TH.sea) sailboat(ctx, x, y, face, dir, k, time, dark); else tumbleweed(ctx, x, y, k, time * (0.7 + (k % 3) * 0.2));
  }
  if (TH.sea && !behind && TH.decor !== 'snow' && !TH.town) for (let k = 0; k < 3; k++) {
    // a few dolphins come by now and then, two or three jumps one after the other
    const T = 17 + k * 5, n = Math.floor(time / T + k * 0.4), t = wrap(time / T + k * 0.4, 1) * T, s = hash(n, k + 3) * N, u = k % 2 ? N + 4 + hash(n, 9) * 5 : s, v = k % 2 ? s : N + 4 + hash(n, 8) * 5;
    const x = isoX(u, v), y = isoY(u, v, SEA); if (!inView(x, y, V, 60) || (!tropic && k > 1)) continue;
    for (let j = 0; j < 3; j++) dolphin(ctx, x + j * 13 * (k % 2 ? -1 : 1), y + j * 5, (t - 1 - j * 0.55) / 1.25, k % 2 ? -1 : 1);
  }
  if (behind) for (let k = 0; k < 3; k++) balloon(ctx, V, k, time, dark);
}
// a hot-air balloon far behind the park
function balloon(ctx, V, k, time, dark) {
  const L = N + 60, s = wrap(time * (0.1 + k * 0.03) + k * 31 + 12, L) - 30, u = k % 2 ? -9 - k * 2 : s, v = k % 2 ? L - 60 - s : -10 - k * 2;
  const x = isoX(u, v), y = isoY(u, v, SEA) - 150 - k * 26 + Math.sin(time * 0.5 + k) * 5, [a, b] = SAIL[(k * 2 + 1) % SAIL.length], r = 27;
  if (!inView(x, y, V, 80)) return;
  ctx.strokeStyle = 'rgba(70,50,60,0.8)'; ctx.lineWidth = 0.9; ctx.beginPath(); for (const q of [-1, -0.35, 0.35, 1]) { ctx.moveTo(x + q * 9, y + 27); ctx.lineTo(x + q * 5, y + 40); } ctx.stroke();
  const env = () => { ctx.beginPath(); ctx.moveTo(x - 7, y + 30); ctx.bezierCurveTo(x - 12, y + 20, x - r, y + 12, x - r, y - 3); ctx.arc(x, y - 3, r, PI, 0); ctx.bezierCurveTo(x + r, y + 12, x + 12, y + 20, x + 7, y + 30); ctx.closePath(); };
  env(); ctx.fillStyle = a; ctx.fill(); ctx.save(); ctx.clip();
  for (const [w0, w1] of [[-0.78, -0.4], [-0.02, 0.38], [0.74, 1.05]]) { ctx.beginPath(); ctx.moveTo(x, y - r - 5); ctx.bezierCurveTo(x + w0 * r * 1.25, y - r * 0.9, x + w0 * r * 1.2, y + 8, x + w0 * 8, y + 32); ctx.lineTo(x + w1 * 8, y + 32); ctx.bezierCurveTo(x + w1 * r * 1.2, y + 8, x + w1 * r * 1.25, y - r * 0.9, x, y - r - 5); ctx.fillStyle = b; ctx.fill(); }
  ctx.fillStyle = 'rgba(40,20,80,0.2)'; ctx.beginPath(); ctx.ellipse(x + 23, y + 8, 19, 38, 0.15, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.beginPath(); ctx.ellipse(x - 12, y - 14, 6, 11, 0.5, 0, TAU); ctx.fill();
  ctx.restore(); env(); ctx.strokeStyle = INK2; ctx.lineWidth = 1.1; ctx.stroke();
  ctx.fillStyle = '#a8703c'; ctx.beginPath(); ctx.roundRect(x - 6, y + 39, 12, 9, 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#d9a45f'; ctx.fillRect(x - 6.4, y + 38.6, 12.8, 2.4);
  if (dark > 0.25) { const f = Math.sin(time * 1.3 + k * 2) > 0.2 ? 1 : 0.35; halo(x, y + 14, 44, GOLD, f); }
}

// ---------- in the air ----------
const FLOCK = { meadow: ['#ffffff', '#9fb2c8', 7], tropic: ['#ffffff', '#8fb0c4', 6], snow: ['#c9b79c', '#4f4a56', 9], desert: ['#6b4a3a', '#3d2a2c', 3], canyon: ['#6b4a3a', '#3d2a2c', 3] };
/** A flock crosses the park every half a minute or so; over the desert a few big birds go round in circles. */
export function drawBirds(ctx, V, TH, time, dark) {
  if (dark > 0.75) return;
  const [body, tip, count] = FLOCK[TH.decor] || FLOCK.meadow, big = count === 3, T = 38, n = Math.floor(time / T), t = time - n * T;
  const lane = N * 16 + (hash(n, 4) - 0.5) * N * 22, dir = hash(n, 7) < 0.5 ? 1 : -1, hx = dir * (t * 88 - N * 32 - 260), hy = lane + dir * hx * 0.12;
  ctx.globalAlpha = 1 - Math.max(0, dark - 0.45) / 0.3;
  for (let j = 0; j < count; j++) {
    let x, y, ang = 0, r = big ? 11 : 7, flap;
    if (big) { const a = time * 0.42 + j * 2.1, R = 90 + j * 34; x = Math.cos(a) * R + (hash(j, 2) - 0.5) * 700; y = N * 14 + Math.sin(a) * R * 0.5 - 150 + (hash(j, 5) - 0.5) * 500; ang = -Math.sin(a) * 0.4; flap = Math.sin(time * 1.2 + j) > 0.8 ? Math.sin(time * 9) : 0.55; }
    else { const w = (j + 1) >> 1, s = j & 1 ? 1 : -1; x = hx - dir * w * 17 + Math.sin(time * 0.9 + j) * 3; y = hy + s * w * 9 + Math.cos(time * 1.1 + j * 2) * 3; flap = Math.sin(time * 9 + j * 1.3) * (Math.sin(time * 0.7 + j * 0.3) > -0.4 ? 1 : 0.15) + 0.15; }
    if (!inView(x, y, V, 90)) continue;
    // its shadow on the ground, far below
    ctx.fillStyle = 'rgba(24,16,58,0.13)'; ctx.beginPath(); ctx.ellipse(x + 34, y + 74, r, r * 0.3, 0, 0, TAU); ctx.fill();
    const up = flap * r * 0.75, d = big ? (Math.cos(time * 0.42 + j * 2.1 + 1.57) > 0 ? 1 : -1) : dir;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(-d * 2.6, 0); ctx.quadraticCurveTo(s * r * 0.55 - d * 1.4, -up * 0.9 - 2.2, s * r * 1.25 - d * 2.6, -up + (s > 0 ? 1.6 : -1)); ctx.quadraticCurveTo(s * r * 0.6 + d * 1.8, -up * 0.55 - 0.4, d * 2.4, 0.4); ctx.closePath();
      ctx.fillStyle = s * d < 0 ? shade(body, -0.12) : body; ctx.fill(); ctx.strokeStyle = 'rgba(40,30,70,0.6)'; ctx.lineWidth = 0.7; ctx.stroke();
      ctx.strokeStyle = tip; ctx.lineWidth = 1.7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(s * r * 0.98 - d * 1.9, -up * 0.93); ctx.lineTo(s * r * 1.22 - d * 2.5, -up + (s > 0 ? 1.2 : -0.7)); ctx.stroke();
    }
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, 0.4, r * 0.62, r * 0.25, d * 0.08, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(40,30,70,0.6)'; ctx.lineWidth = 0.7; ctx.stroke();
    ctx.fillStyle = big ? '#e8b04a' : '#ffa52e'; ctx.beginPath(); ctx.moveTo(d * r * 0.56, -0.6); ctx.lineTo(d * r * 0.86, 0.7); ctx.lineTo(d * r * 0.54, 1.3); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// ---------- on a tile ----------
const WINGS = ['#ffd23f', '#ff8fab', '#7cc7ff', '#ffffff', '#ff9f43', '#c49bff'];
/** Butterflies by day and fireflies by night at a flower bed or a bush. x, y: the middle of the tile. */
export function flutter(ctx, x, y, time, h, dark) {
  if (dark > 0.45) {
    for (let k = 0; k < 2; k++) { const p = time * 0.5 + h * 40 + k * 3, b = Math.sin(time * 1.6 + h * 30 + k * 2.4); if (b > 0) { const fx = x + Math.sin(p * 1.3) * 18, fy = y - 13 + Math.sin(p * 2.1) * 9; halo(fx, fy, 7, GREEN, b * 1.5); } }
    return;
  }
  if (h > 0.55) return;
  const p = time * 0.6 + h * 60, fx = x + Math.sin(p) * 15 + Math.sin(p * 2.7) * 5, fy = y - 15 + Math.sin(p * 1.9) * 7 + Math.sin(p * 4.3) * 2, w = 0.35 + Math.abs(Math.sin(time * 11 + h * 9)) * 0.65, c = WINGS[(h * 97 | 0) % 6];
  ctx.fillStyle = c; ctx.strokeStyle = 'rgba(40,24,60,0.7)'; ctx.lineWidth = 0.5;
  ctx.beginPath(); for (const s of [-1, 1]) { ctx.moveTo(fx, fy); ctx.ellipse(fx + s * 2 * w, fy - 1, 1.9 * w, 1.7, 0, 0, TAU); ctx.moveTo(fx, fy); ctx.ellipse(fx + s * 1.5 * w, fy + 1.2, 1.4 * w, 1.2, 0, 0, TAU); } ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#3a2a4a'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(fx, fy - 2); ctx.lineTo(fx, fy + 2); ctx.stroke();
}
/** A duck, or a fish that jumps, on some of the water tiles. x, y: the middle of the tile. */
export function pondLife(ctx, TH, x, y, time, h) {
  if (h < 0.038) {
    const toy = TH.town, p = time * 0.35 + h * 300, dx = Math.sin(p) * 13, dy = Math.cos(p * 0.8) * 4.5, d = Math.cos(p) > 0 ? 1 : -1, bx = x + dx, by = y + dy + Math.sin(time * 2 + h * 90) * 0.5, head = toy ? '#ffd23f' : h < 0.02 ? '#1f8a5b' : '#a9794a', bod = toy ? '#ffd23f' : h < 0.02 ? '#e9e4da' : '#c79a69';
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(bx - d * 2, by + 1.4, 8, 2.8, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = INK2; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(bx - d * 6.4, by - 3.4); ctx.quadraticCurveTo(bx - d * 4.6, by + 1.8, bx, by + 1.8); ctx.quadraticCurveTo(bx + d * 5, by + 1.6, bx + d * 4.8, by - 2.6); ctx.quadraticCurveTo(bx, by - 4, bx - d * 6.4, by - 3.4); ctx.closePath(); ctx.fillStyle = bod; ctx.fill(); ctx.stroke();
    ctx.fillStyle = shade(bod, -0.16); ctx.beginPath(); ctx.ellipse(bx - d * 0.8, by - 1.4, 3, 1.6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ff9f2e'; ctx.beginPath(); ctx.ellipse(bx + d * 6.6, by - 5.6, 1.9, 0.9, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = head; ctx.beginPath(); ctx.arc(bx + d * 3.8, by - 6, 2.5, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#1b1430'; ctx.beginPath(); ctx.arc(bx + d * 4.6, by - 6.5, 0.55, 0, TAU); ctx.fill();
  } else if (h > 0.9 && !TH.town) {
    const T = 7 + (h - 0.9) * 60, t = wrap(time + h * 700, T) / 0.8; if (t > 1.8) return;
    const d = h > 0.95 ? 1 : -1;
    if (t < 1) { const px = x + d * (t - 0.5) * 18, py = y - Math.sin(t * PI) * 13, a = Math.atan2(-Math.cos(t * PI) * 13 * PI, 18 * d); ctx.save(); ctx.translate(px, py); ctx.rotate(a); ctx.fillStyle = h > 0.95 ? '#ff9f43' : '#8fb6d8'; ctx.strokeStyle = INK2; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(4.6, 0); ctx.quadraticCurveTo(0, -3, -3.4, 0); ctx.lineTo(-6, -2); ctx.lineTo(-6, 2); ctx.lineTo(-3.4, 0); ctx.quadraticCurveTo(0, 3, 4.6, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1; for (const [s, t0] of [[-1, 0], [1, 0.9]]) { const q = (t - t0) / 0.9; if (q > 0 && q < 1) { ctx.globalAlpha = 1 - q; ctx.beginPath(); ctx.ellipse(x + d * s * 9, y, 2 + q * 9, 1 + q * 4, 0, 0, TAU); ctx.stroke(); } } ctx.globalAlpha = 1;
  }
}
