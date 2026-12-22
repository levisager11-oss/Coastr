// Everybody in the park: guests on foot, riders in their seats and the staff.
// A look (hair, clothes, bag, glasses, ...) follows from a person's number, so it is the same in every game and costs
// nothing to save. Each look is painted once per pose (see walker) and copied from then on.
import { stillAt, bent, ball, INK, PI, TAU } from './draw.js';
import { shade, mix } from './iso.js';

export const SKIN = ['#ffd9b3', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#fbe3cb'];
export const HAIR = ['#3b2a1a', '#6b4423', '#d9a441', '#1f1a22', '#b5451b', '#8a8a8a', '#e6c78a'];
const SHIRT = ['#ef476f', '#ffd23f', '#06d6a0', '#3b8ed0', '#9b5de5', '#f78c1f', '#fdfdfb', '#2ec4b6', '#ff70a6', '#70d6ff'];
const PANTS = ['#3f5a8c', '#2f3a5c', '#6b5a4a', '#c9ad7f', '#4a4a58', '#7a94bd', '#8a3f55', '#4d6b4a'];
const SHOE = ['#f4f4f8', '#ef476f', '#2b2d42', '#ffd23f', '#5b4636', '#3b8ed0'];
const EDGE = 'rgba(40,24,60,0.5)';
const mixN = (n) => { let h = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };

/** Everything about how number n looks. Skin, hair and shirt can be given (guests have their own). */
export function lookOf(n, skin, hair, shirt) {
  const h = mixN(n), pick = (a, s) => a[(h >>> s) % a.length];
  const L = { skin: skin || pick(SKIN, 3), hair: hair || pick(HAIR, 7), shirt: shirt || pick(SHIRT, 11), pants: pick(PANTS, 14), shoe: pick(SHOE, 17) };
  L.style = (h >>> 20) % 9; // short, side parting, bob, long, pony tail, curls, bun, spiky, beard
  L.legs = (h >>> 4) % 8 < 4 ? 0 : (h >>> 4) % 8 < 6 ? 1 : 2; // long trousers, shorts, skirt
  if (L.legs === 2 && (L.style === 8 || L.style === 7 || L.style < 2)) L.legs = 1;
  L.top = (h >>> 9) % 7; // plain, stripes, a pocket print, open jacket, two halves, dungarees, plain
  L.bag = (h >>> 23) % 5; // 0 rucksack, 1 shoulder bag
  L.specs = (h >>> 26) % 6 === 0; L.shade = (h >>> 26) % 11 === 1;
  L.accent = SHIRT[(h >>> 13) % 10] === L.shirt ? '#fdfdfb' : SHIRT[(h >>> 13) % 10];
  return L;
}

// ---------- the head ----------
// at x, y (its middle), r big. back: seen from behind. f: which way the nose points (0 straight ahead, 1 to the right).
export function paintHead(g, x, y, r, L, back, f = 1, sick = 0) {
  if (f < 0) { g.save(); g.translate(x, y); g.scale(-1, 1); paintHead(g, 0, 0, r, L, back, 1, sick); g.restore(); return; }
  const skin = sick ? '#a9d27a' : L.skin, hair = L.hair, dk = shade(hair, -0.22), lt = shade(hair, 0.22), st = L.style, k = r / 3.2;
  g.lineJoin = 'round'; g.lineCap = 'round';
  const blob = (px, py, rx, ry, c) => { g.beginPath(); g.ellipse(x + px * k, y + py * k, rx * k, ry * k, 0, 0, TAU); g.fillStyle = c; g.fill(); };
  // hair that hangs behind the head
  if (!back) {
    if (st === 3) { blob(-0.6 * f, 1.8, 3.5, 4.2, dk); }
    else if (st === 2) blob(-0.4 * f, 0.7, 3.8, 3.3, dk);
    else if (st === 4) { blob(-3.3 * f, 0.6, 1.4, 2.5, dk); }
    else if (st === 6) blob(-0.9 * f, -3.9, 1.7, 1.5, dk);
    else if (st === 5) blob(0, -0.4, 4.2, 4, dk);
  }
  ball(g, [x, y], r, skin, null);
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.strokeStyle = EDGE; g.lineWidth = 0.55; g.stroke();
  if (back) {
    // from behind it is all hair, with the neck showing
    g.beginPath(); g.arc(x, y - 0.25 * k, r * 1.03, PI * 0.9, PI * 2.1); g.quadraticCurveTo(x, y + (st < 2 || st > 6 ? 2.2 : 3.6) * k, x - r * 0.98, y + 0.7 * k); g.closePath(); g.fillStyle = hair; g.fill();
    if (st === 3) { g.beginPath(); g.roundRect(x - 3.2 * k, y - 0.8 * k, 6.4 * k, 6.6 * k, 2.4 * k); g.fillStyle = hair; g.fill(); }
    if (st === 2) blob(0, 0.9, 3.7, 3, hair);
    if (st === 4) { blob(0, 2.4, 1.5, 3.2, dk); blob(0, 1.9, 1, 2.6, hair); blob(0, -0.3, 1.1, 0.6, '#ef476f'); }
    if (st === 6) blob(0, -3.6, 1.8, 1.6, hair);
    if (st === 5) { blob(0, -0.4, 4.1, 3.8, hair); }
    g.beginPath(); g.ellipse(x - 1 * k, y - 1.6 * k, 1.4 * k, 0.8 * k, -0.5, 0, TAU); g.fillStyle = lt; g.globalAlpha *= 0.55; g.fill(); g.globalAlpha /= 0.55;
    return;
  }
  // ear, cheeks, eyes, mouth
  blob(-2.7 * f, 0.5, 0.75, 0.95, shade(skin, -0.12));
  const ex = 0.95 * f;
  if (L.shade) { g.fillStyle = '#2b2d42'; g.beginPath(); g.roundRect(x + (ex - 2) * k, y - 0.55 * k, 4 * k, 1.35 * k, 0.6 * k); g.fill(); }
  else {
    blob(ex - 1.25, 0.15, 0.42, 0.62, '#2b2338'); blob(ex + 1.05, 0.15, 0.42, 0.62, '#2b2338');
    if (L.specs) { g.strokeStyle = '#4a3f5c'; g.lineWidth = 0.35; g.beginPath(); g.arc(x + (ex - 1.25) * k, y + 0.15 * k, 1 * k, 0, TAU); g.moveTo(x + (ex + 2.05) * k, y + 0.15 * k); g.arc(x + (ex + 1.05) * k, y + 0.15 * k, 1 * k, 0, TAU); g.stroke(); }
  }
  if (!sick) { g.globalAlpha *= 0.35; blob(ex - 1.9, 1.25, 0.7, 0.45, '#ff6b6b'); blob(ex + 1.6, 1.25, 0.6, 0.45, '#ff6b6b'); g.globalAlpha /= 0.35; }
  g.strokeStyle = 'rgba(110,40,50,0.8)'; g.lineWidth = 0.42; g.beginPath();
  if (sick) g.arc(x + ex * k, y + 2.4 * k, 0.8 * k, PI * 1.2, PI * 1.8); else g.arc(x + ex * k, y + 1.05 * k, 0.95 * k, 0.3, PI - 0.3); g.stroke();
  if (st === 8) { g.beginPath(); g.arc(x + 0.2 * f * k, y + 0.5 * k, r * 0.98, 0.25, PI - 0.25); g.quadraticCurveTo(x + ex * k, y + 0.6 * k, x + r * 0.95, y + 1.2 * k); g.fillStyle = dk; g.globalAlpha *= 0.85; g.fill(); g.globalAlpha /= 0.85; }
  // hair on top
  g.fillStyle = hair; g.beginPath();
  if (st === 7) { // spiky
    g.moveTo(x - 3.3 * k, y + 0.4 * k);
    for (const [a, b, c, d] of [[-3.9, -1, -3.9, -2.4], [-3, -2.6, -2.8, -4], [-1.8, -3.6, -1, -4.8], [-0.2, -3.9, 1, -4.7], [1.6, -3.6, 2.8, -3.7], [2.8, -2.4, 3.6, -2.2], [3.2, -1.2, 3.2, -0.3]]) g.quadraticCurveTo(x + a * k, y + b * k, x + c * k, y + d * k);
    g.quadraticCurveTo(x + 1.2 * k, y - 2.3 * k, x - 3.3 * k, y + 0.4 * k);
  } else if (st === 5) { // curls
    for (let q = 0; q < 7; q++) { const a = PI * (0.98 + q * 0.17), px = x + Math.cos(a) * 3.3 * k, py = y - 0.3 * k + Math.sin(a) * 3.2 * k; g.moveTo(px + 1.5 * k, py); g.arc(px, py, 1.5 * k, 0, TAU); }
    g.moveTo(x + 2.4 * k, y - 2.2 * k); g.arc(x, y - 2.2 * k, 2.4 * k, 0, TAU);
  } else {
    const q = f > 0 ? 1 : -1;
    g.arc(x, y - 0.25 * k, r * 1.05, PI * 0.96, PI * 2.04);
    if (st === 1) { g.quadraticCurveTo(x + 1.6 * q * k, y - 0.6 * k, x + 0.4 * q * k, y - 2.3 * k); g.quadraticCurveTo(x - 1.8 * q * k, y - 1.9 * k, x - 2.6 * q * k, y + 0.9 * k); }
    else g.quadraticCurveTo(x + (ex + 0.6) * k, y - 2.5 * k, x - 2.2 * q * k, y - 1.2 * k);
  }
  g.closePath(); g.strokeStyle = EDGE; g.lineWidth = st === 5 ? 1 : 0.8; g.stroke(); g.fill();
  if (st === 2 || st === 3) { g.fillStyle = hair; g.beginPath(); g.ellipse(x - 2.9 * f * k, y + (st === 3 ? 1.7 : 0.9) * k, 1.1 * k, (st === 3 ? 3 : 2) * k, 0.1 * f, 0, TAU); g.fill(); }
  g.beginPath(); g.ellipse(x - 1.2 * k, y - 2.3 * k, 1.35 * k, 0.6 * k, -0.45, 0, TAU); g.fillStyle = lt; g.globalAlpha *= 0.7; g.fill(); g.globalAlpha /= 0.7;
}

// what the hat stall sells (1 to 5), and the caps of the staff
function paintHat(g, x, y, r, hat, f, back) {
  const k = r / 3.2, ink = () => { g.strokeStyle = EDGE; g.lineWidth = 0.5; g.stroke(); };
  const e = (px, py, rx, ry, c) => { g.beginPath(); g.ellipse(x + px * k, y + py * k, rx * k, ry * k, 0, 0, TAU); g.fillStyle = c; g.fill(); ink(); };
  if (hat === 1 || hat === 'clean' || hat === 'mech') { // a cap
    const c = hat === 1 ? '#ef476f' : hat === 'clean' ? '#1f8a55' : '#2f58b5';
    g.beginPath(); g.arc(x, y - 0.9 * k, 3.5 * k, PI, 0); g.closePath(); g.fillStyle = c; g.fill(); ink();
    if (!back) { g.beginPath(); g.ellipse(x + 2 * f * k, y - 0.9 * k, 3 * k, 0.95 * k, 0, 0, TAU); g.fillStyle = shade(c, -0.18); g.fill(); ink(); }
    e(0.2 * f, -4.4, 0.55, 0.4, shade(c, 0.25));
    g.beginPath(); g.ellipse(x - 1.2 * k, y - 2.8 * k, 1.1 * k, 0.6 * k, -0.4, 0, TAU); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fill();
  } else if (hat === 2) { // a straw hat
    e(0, -1.3, 5.6, 1.9, '#f0cf7a'); g.beginPath(); g.arc(x, y - 1.7 * k, 2.9 * k, PI, 0); g.closePath(); g.fillStyle = '#f7dc93'; g.fill(); ink();
    g.fillStyle = '#ef476f'; g.fillRect(x - 2.9 * k, y - 2.6 * k, 5.8 * k, 0.9 * k);
  } else if (hat === 3) { // a party hat
    g.beginPath(); g.moveTo(x - 2.7 * k, y - 2 * k); g.quadraticCurveTo(x, y - 1.1 * k, x + 2.7 * k, y - 2 * k); g.lineTo(x + 0.4 * f * k, y - 8 * k); g.closePath(); g.fillStyle = '#06d6a0'; g.fill(); ink();
    g.fillStyle = '#ffd23f'; for (const [a, b] of [[-1, -3], [0.9, -3.6], [0, -5.2]]) { g.beginPath(); g.arc(x + a * k, y + b * k, 0.5 * k, 0, TAU); g.fill(); }
    e(0.4 * f, -8, 1, 1, '#ff70a6');
  } else if (hat === 4) { // a sailor's cap
    e(0, -2.8, 3.9, 2.3, '#fdfdfb'); g.fillStyle = '#3b8ed0'; g.beginPath(); g.roundRect(x - 3.1 * k, y - 2.6 * k, 6.2 * k, 1.5 * k, 0.6 * k); g.fill(); e(0, -4.9, 0.9, 0.7, '#ef476f');
  } else if (hat === 5) { // a top hat
    e(0, -1.6, 4.6, 1.5, '#7740c0'); g.beginPath(); g.moveTo(x - 2.5 * k, y - 1.9 * k); g.lineTo(x - 2.8 * k, y - 6.6 * k); g.lineTo(x + 2.8 * k, y - 6.6 * k); g.lineTo(x + 2.5 * k, y - 1.9 * k); g.closePath(); g.fillStyle = '#9b5de5'; g.fill(); ink();
    e(0, -6.6, 2.8, 0.8, '#b48af0'); g.fillStyle = '#ffd23f'; g.fillRect(x - 2.55 * k, y - 3.1 * k, 5.1 * k, 1.1 * k);
  } else if (hat === 'fun') { // the entertainer's bear ears
    for (const s of [-1, 1]) { e(s * 2.5, -3, 1.5, 1.5, '#c98b5a'); g.beginPath(); g.arc(x + s * 2.5 * k, y - 3 * k, 0.75 * k, 0, TAU); g.fillStyle = '#ffc0d0'; g.fill(); }
  }
}

// ---------- on foot ----------
// The feet stand at 0, 0. ph = 0..7 a step's phase, or -1 standing; back = walks away; they walk to the right (the
// picture is mirrored for the left). pose: 0 walking or standing, 1 cheering, 2 feeling sick.
export function paintWalker(g, L, back, ph, pose, k, hat, crew) {
  const a = ph < 0 ? 0 : Math.sin((ph / 8) * TAU), b = ph < 0 ? 0 : Math.cos((ph / 8) * TAU), sy = back ? -0.5 : 0.5; // the way they walk runs down (or up) the screen
  g.save(); g.scale(k, k); g.lineCap = 'round'; g.lineJoin = 'round';
  const bob = ph < 0 ? 0 : Math.abs(b) * 0.7, hipY = -6.3 - bob, top = -12.3 - bob, lean = ph < 0 ? 0 : 0.35;
  const dark = shade(L.pants, -0.2);
  const leg = (side, s, lift, col) => {
    // from the hip to the foot; the knee bends forward while the foot is in the air
    const hx = side * 1.25, fx = side * 1.35 + s * 2.5, fy = s * 2.5 * sy - Math.max(0, lift) * 1.7, kx = (hx + fx) / 2 + 0.5 + Math.max(0, lift) * 0.7, ky = (hipY + fy) / 2;
    const path = () => { g.beginPath(); g.moveTo(hx, hipY); g.quadraticCurveTo(kx, ky, fx, fy - 0.8); };
    path(); g.strokeStyle = EDGE; g.lineWidth = 2.9; g.stroke();
    if (L.legs === 0 || crew) { path(); g.strokeStyle = col; g.lineWidth = 2.2; g.stroke(); }
    else {
      path(); g.strokeStyle = side > 0 ? L.skin : shade(L.skin, -0.14); g.lineWidth = 2; g.stroke();
      if (L.legs === 1) { g.beginPath(); g.moveTo(hx, hipY); g.lineTo(hx + (kx - hx) * 0.8, hipY + (ky - hipY) * 1.05); g.strokeStyle = col; g.lineWidth = 2.6; g.stroke(); }
    }
    g.beginPath(); g.ellipse(fx + 0.55, fy - 0.35, 1.75, 0.95, 0.25 * (back ? -1 : 1), 0, TAU); g.fillStyle = crew ? '#3a3040' : L.shoe; g.fill(); g.strokeStyle = EDGE; g.lineWidth = 0.45; g.stroke();
  };
  const arm = (side, s, col, under) => {
    const sx = side * 2.9 + lean, y0 = top + 1.9;
    let hx = side * 3.7 + s * 2.1, hy = hipY + 0.2 + s * 0.7 * sy, qx = side * 3.9 + s * 0.2, qy = (y0 + hy) / 2;
    if (pose === 1) { hx = side * 4.9; hy = top - 4.4 - (side > 0 ? 0.7 : 0); qx = side * 5; qy = top - 0.6; }
    if (pose === 2) { hx = 0.8 + side * 0.9; hy = hipY - 1.6; qx = side * 4.4; qy = hipY - 1.2; }
    g.beginPath(); g.moveTo(sx, y0); g.quadraticCurveTo(qx, qy, hx, hy); g.strokeStyle = EDGE; g.lineWidth = 2.35; g.stroke();
    g.strokeStyle = under ? shade(L.skin, -0.14) : L.skin; g.lineWidth = 1.65; g.stroke();
    const long = L.top === 3 || crew;
    g.beginPath(); g.moveTo(sx, y0); if (long) g.quadraticCurveTo(qx, qy, hx * 0.94 + sx * 0.06, hy + (y0 - hy) * 0.14); else g.lineTo(sx + (qx - sx) * 0.7, y0 + (qy - y0) * 0.72);
    g.strokeStyle = col; g.lineWidth = 2.35; g.stroke();
    g.beginPath(); g.arc(hx, hy, 0.95, 0, TAU); g.fillStyle = under ? shade(L.skin, -0.14) : L.skin; g.fill();
  };
  const jacket = L.top === 3 && !crew, coat = jacket ? shade(L.accent, -0.08) : L.shirt;
  const far = shade(coat, -0.2);
  // far leg and arm, then the near ones
  arm(back ? 1 : -1, back ? a : -a, far, true);
  leg(-1, a, b, dark); leg(1, -a, -b, L.pants);
  if (L.bag === 0 && !back && !crew) { g.beginPath(); g.roundRect(-4.2, top + 1.2, 3, 5.6, 1.3); g.fillStyle = shade(L.accent, -0.25); g.fill(); g.strokeStyle = EDGE; g.lineWidth = 0.5; g.stroke(); }
  // the body, a little wider at the shoulders
  const body = () => { g.beginPath(); g.moveTo(-2.5 + lean, top); g.quadraticCurveTo(-3.6 + lean, top + 0.2, -3.5 + lean, top + 1.8); g.lineTo(-2.9, hipY + 1); g.quadraticCurveTo(0, hipY + 1.9, 2.9, hipY + 1); g.lineTo(3.5 + lean, top + 1.8); g.quadraticCurveTo(3.6 + lean, top + 0.2, 2.5 + lean, top); g.closePath(); };
  if (L.legs === 2 && !crew) { // a skirt swings a little
    g.beginPath(); g.moveTo(-2.6, hipY - 0.6); g.quadraticCurveTo(-3.6, hipY + 1.6, -4.1 + a * 0.4, hipY + 3.4); g.quadraticCurveTo(a * 0.6, hipY + 4.8, 4.1 + a * 0.4, hipY + 3.4); g.quadraticCurveTo(3.6, hipY + 1.6, 2.6, hipY - 0.6); g.closePath();
    g.fillStyle = L.pants; g.fill(); g.strokeStyle = EDGE; g.lineWidth = 0.55; g.stroke();
    g.beginPath(); for (const q of [-1.4, 0.4, 1.9]) { g.moveTo(q, hipY + 0.6); g.lineTo(q * 1.45 + a * 0.4, hipY + 3.6); } g.strokeStyle = 'rgba(30,20,60,0.22)'; g.stroke();
  }
  body(); g.fillStyle = coat; g.fill();
  g.save(); g.clip();
  if (jacket) { g.fillStyle = L.shirt; g.beginPath(); if (!back) { g.moveTo(-0.4 + lean, top); g.lineTo(2.3 + lean, top); g.lineTo(1.9, hipY + 2); g.lineTo(-0.6, hipY + 2); } g.fill(); }
  else if (L.top === 1 && !crew) { g.fillStyle = L.accent; for (let q = 0; q < 3; q++) { g.beginPath(); g.moveTo(-4, top + 1.6 + q * 2.1); g.quadraticCurveTo(0, top + 2.6 + q * 2.1, 4, top + 1.6 + q * 2.1); g.lineTo(4, top + 2.5 + q * 2.1); g.quadraticCurveTo(0, top + 3.5 + q * 2.1, -4, top + 2.5 + q * 2.1); g.fill(); } }
  else if (L.top === 2 && !crew && !back) { g.fillStyle = L.accent; g.beginPath(); g.arc(0.9 + lean, top + 3.3, 1.35, 0, TAU); g.fill(); }
  else if (L.top === 4 && !crew) { g.fillStyle = L.accent; g.fillRect(-5, top + 3.2, 10, 6); }
  else if ((L.top === 5 && L.legs === 0) || crew === 'mech') { const c = crew ? '#f2b91c' : L.pants; g.fillStyle = c; g.fillRect(-2.2 + lean, top + 2.8, 4.8, 8); g.fillRect(-1.9 + lean, top, 0.9, 4); g.fillRect(1.6 + lean, top, 0.9, 4); }
  if (crew === 'clean') { g.fillStyle = '#ffe14d'; g.fillRect(-5, top + 2.9, 10, 1.1); g.fillRect(-5, top + 5, 10, 1.1); }
  if (crew === 'fun') { g.fillStyle = '#ef476f'; for (let q = 0; q < 4; q++) g.fillRect(-3.4 + q * 2, top, 1, 9); }
  // light from the left, shade on the right and under the chin
  const q = g.createLinearGradient(-3.6, 0, 3.8, 0); q.addColorStop(0, 'rgba(255,255,250,0.3)'); q.addColorStop(0.4, 'rgba(255,255,250,0)'); q.addColorStop(1, 'rgba(26,16,60,0.3)'); g.fillStyle = q; g.fillRect(-5, top - 1, 10, 10);
  g.fillStyle = 'rgba(26,16,60,0.18)'; g.beginPath(); g.ellipse(lean + 0.3, top + 0.2, 2.6, 1.2, 0, 0, TAU); g.fill();
  g.restore();
  body(); g.strokeStyle = EDGE; g.lineWidth = 0.6; g.stroke();
  if (L.bag === 1 && !crew) { g.beginPath(); g.moveTo(-2.4 + lean, top + 0.4); g.lineTo(2.9, hipY); g.strokeStyle = shade(L.accent, -0.3); g.lineWidth = 0.7; g.stroke(); g.beginPath(); g.roundRect(1.8, hipY - 0.6, 3, 2.8, 0.8); g.fillStyle = shade(L.accent, -0.12); g.fill(); g.strokeStyle = EDGE; g.lineWidth = 0.5; g.stroke(); }
  if (L.bag === 0 && back && !crew) { g.beginPath(); g.roundRect(-2.6 + lean, top + 0.9, 5.2, 5.6, 1.6); g.fillStyle = shade(L.accent, -0.12); g.fill(); g.strokeStyle = EDGE; g.lineWidth = 0.55; g.stroke(); g.beginPath(); g.roundRect(-1.6 + lean, top + 3.4, 3.2, 2.2, 0.7); g.fillStyle = shade(L.accent, 0.12); g.fill(); g.stroke(); }
  if (crew === 'fun' && !back) { g.fillStyle = '#3b8ed0'; g.beginPath(); g.moveTo(0.4 + lean, top + 0.9); g.lineTo(-2 + lean, top - 0.3); g.lineTo(-2 + lean, top + 2.1); g.closePath(); g.moveTo(0.4 + lean, top + 0.9); g.lineTo(2.8 + lean, top - 0.3); g.lineTo(2.8 + lean, top + 2.1); g.closePath(); g.fill(); g.strokeStyle = EDGE; g.lineWidth = 0.4; g.stroke(); }
  arm(back ? -1 : 1, back ? -a : a, coat, false);
  const hy = top - 2.6, hx = lean + 0.35;
  paintHead(g, hx, hy, 3.25, L, back, 1, pose === 2);
  const cap = crew || hat;
  if (cap) paintHat(g, hx, hy, 3.25, cap, 1, back);
  g.restore();
}

// ---------- in a seat ----------
/** A head on its own (a passenger behind a window or in a tub), r big. */
export function head(ctx, p, k, r = 2.6) {
  const n = k % 24, q = Math.round(r * 10);
  stillAt(ctx, 'h' + n + ':' + q, p, r * 1.7, r * 1.9, r * 1.7, r * 2.1, (g) => paintHead(g, 0, 0, r, lookOf(n * 31 + 5), false, n & 1 ? 1 : -1));
}
/** Someone sitting: p is where they sit. Every third one throws their arms up. */
export function rider(ctx, p, k) {
  const n = k % 24;
  stillAt(ctx, 'r' + n, p, 7, 15, 7, 3, (g) => {
    const L = lookOf(n * 31 + 5), up = n % 3 === 0;
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const s of [-1, 1]) {
      g.beginPath(); g.moveTo(s * 2.4, -4.2); if (up) g.quadraticCurveTo(s * 4.4, -6.2, s * 4.2, -10.6); else g.quadraticCurveTo(s * 3.9, -2.2, s * 1.7, -0.7);
      g.strokeStyle = EDGE; g.lineWidth = 2; g.stroke(); g.strokeStyle = L.skin; g.lineWidth = 1.35; g.stroke();
      g.beginPath(); g.moveTo(s * 2.4, -4.2); g.lineTo(s * (up ? 3.5 : 3.1), up ? -5.6 : -2.9); g.strokeStyle = L.shirt; g.lineWidth = 2.1; g.stroke();
    }
    g.beginPath(); g.moveTo(-2.9, 0.6); g.lineTo(-2.9, -4); g.quadraticCurveTo(-2.7, -5.7, -1.2, -5.8); g.lineTo(1.2, -5.8); g.quadraticCurveTo(2.7, -5.7, 2.9, -4); g.lineTo(2.9, 0.6); g.closePath();
    g.fillStyle = L.shirt; g.fill();
    g.save(); g.clip();
    if (L.top === 1) { g.fillStyle = L.accent; g.fillRect(-4, -4.4, 8, 1); g.fillRect(-4, -2.2, 8, 1); }
    if (L.top === 2) { g.fillStyle = L.accent; g.beginPath(); g.arc(0.5, -2.8, 1.2, 0, TAU); g.fill(); }
    const q = g.createLinearGradient(-3, 0, 3, 0); q.addColorStop(0, 'rgba(255,255,250,0.28)'); q.addColorStop(0.4, 'rgba(255,255,250,0)'); q.addColorStop(1, 'rgba(26,16,60,0.28)'); g.fillStyle = q; g.fillRect(-4, -7, 8, 9);
    g.restore(); g.strokeStyle = EDGE; g.lineWidth = 0.55; g.stroke();
    paintHead(g, 0, -8.3, 2.85, L, false, n & 1 ? 1 : -1);
  });
}
/** A passenger from the lap up, sitting at x, y with their head towards ang (0 = upright). back: seen from behind; f: the way
 *  they face on screen. The picture is turned with the car and not set on whole pixels, so nobody trembles on a slow train. */
export function seated(ctx, x, y, ang, n, back, f) {
  n %= 24; ctx.save(); ctx.translate(x, y); if (ang) ctx.rotate(ang); bent(true);
  stillAt(ctx, 'q' + n + (back ? 'b' : f > 0 ? 'r' : 'l'), [0, 0], 6, 12, 6, 4, (g) => {
    const L = lookOf(n * 17 + 3);
    g.beginPath(); g.moveTo(-2.9, 2.6); g.lineTo(-3, -1); g.quadraticCurveTo(-2.8, -3, -1.2, -3.1); g.lineTo(1.2, -3.1); g.quadraticCurveTo(2.8, -3, 3, -1); g.lineTo(2.9, 2.6); g.closePath();
    g.fillStyle = L.shirt; g.fill();
    g.save(); g.clip();
    if (L.top === 1) { g.fillStyle = L.accent; g.fillRect(-4, -1.7, 8, 1); g.fillRect(-4, 0.5, 8, 1); }
    else if (L.top === 3) { g.fillStyle = L.accent; g.fillRect(-4, -4, 2.8, 8); g.fillRect(1.2, -4, 2.8, 8); }
    const q = g.createLinearGradient(-3, 0, 3, 0); q.addColorStop(0, 'rgba(255,255,250,0.3)'); q.addColorStop(0.4, 'rgba(255,255,250,0)'); q.addColorStop(1, 'rgba(26,16,60,0.3)'); g.fillStyle = q; g.fillRect(-4, -4, 8, 8);
    g.restore(); g.strokeStyle = EDGE; g.lineWidth = 0.6; g.stroke();
    paintHead(g, 0, -5.5, 2.85, L, back, f > 0 ? 1 : -1);
  });
  bent(false); ctx.restore();
}
/** The colours of that passenger's sleeves and hands. */
const armsOf = [];
export function armColours(n) { n %= 24; if (!armsOf[n]) { const L = lookOf(n * 17 + 3); armsOf[n] = [L.shirt, L.skin]; } return armsOf[n]; }
export { mix, INK };
