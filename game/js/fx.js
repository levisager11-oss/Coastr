// Short-lived eye candy: dust puffs, sparkles, floating numbers, confetti, fireworks, rain and snow.
// Nothing in here changes the game; it only draws.
import { S } from './world.js';

const parts = []; // world space: {x, y, vx, vy, g, life, max, r, col, glow, grow}
const floats = []; // world space: {x, y, text, col, life}
const shells = []; // fireworks on their way up
const flash = []; // the short flash of a rocket that bursts
const conf = []; // screen space confetti
let wet = 0, snowy = 0, showT = 0, clock = 0;
export const fxHooks = { bang: null };

const rnd = (a, b) => a + Math.random() * (b - a);
const COLS = ['#ef476f', '#ffd23f', '#06d6a0', '#3b8ed0', '#9b5de5', '#f78c1f', '#ff70a6', '#ffffff'];

const LEAVES = ['#5fb53a', '#3f8f2e', '#8fd04f', '#2f7a34'];
/** A puff at a spot in the world (iso pixels). kind: dust, leaf, spark, splash, star. */
export function burst(x, y, kind = 'dust', n = 10) {
  if (parts.length > 900) return;
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.283), sp = kind === 'dust' ? rnd(10, 46) : rnd(30, 110);
    if (kind === 'dust') {
      parts.push({ x: x + rnd(-10, 10), y: y + rnd(-4, 4), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.45 - 14, g: -10, life: 0, max: rnd(0.4, 0.8), r: rnd(3, 6), col: '#ffffff', grow: 9, a: 0.5 });
    } else if (kind === 'leaf') {
      parts.push({ x: x + rnd(-9, 9), y: y + rnd(-14, 10), vx: Math.cos(a) * sp * 0.45, vy: Math.sin(a) * sp * 0.3 - 26, g: 70, life: 0, max: rnd(0.5, 0.95), r: rnd(1.5, 2.8), col: LEAVES[(Math.random() * LEAVES.length) | 0], grow: 0, a: 0.95 });
    } else if (kind === 'splash') {
      parts.push({ x, y, vx: Math.cos(a) * sp * 0.5, vy: -rnd(40, 110), g: 320, life: 0, max: rnd(0.4, 0.7), r: rnd(1.4, 2.6), col: '#dff4ff', grow: 0, a: 0.9 });
    } else {
      parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, g: 160, life: 0, max: rnd(0.5, 1), r: rnd(1.6, 3), col: kind === 'star' ? '#ffd23f' : COLS[(Math.random() * COLS.length) | 0], grow: 0, a: 1, glow: kind === 'star' });
    }
  }
}
/** A number or word that floats up from a spot and fades. */
export function floatText(x, y, text, col = '#05805f') {
  if (floats.length > 40) floats.shift();
  floats.push({ x, y, text, col, life: 0 });
}
/** Confetti over the whole screen, for goals and finished coasters. */
export function confetti(w, h, n = 90) {
  for (let i = 0; i < n && conf.length < 400; i++) {
    conf.push({ x: rnd(0, w), y: rnd(-h * 0.3, -10), vx: rnd(-40, 40), vy: rnd(120, 300), rot: rnd(0, 6.3), vr: rnd(-8, 8), life: 0, max: rnd(1.8, 3), col: COLS[(Math.random() * 7) | 0], s: rnd(5, 9) });
  }
}

function launch(cx, cy, span) {
  const x = cx + rnd(-span, span) * 0.42, y = cy + rnd(0, 0.15) * span;
  shells.push({ x, y, vy: -rnd(270, 370), life: 0, fuse: rnd(0.75, 1.05), col: COLS[(Math.random() * 7) | 0] });
}
/** A burst: a ball in two colours, a ring round a small ball, or a willow whose golden trails hang down. */
function explode(s) {
  const kind = Math.random(), c2 = COLS[(Math.random() * 7) | 0], add = (a, sp, col, max, g, drag, r, tail) => parts.push({ x: s.x, y: s.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.86, g, drag, life: 0, max, r, col, grow: 0, a: 1, glow: true, tail });
  if (kind < 0.24) for (let i = 0; i < 40; i++) add((i / 40) * 6.283 + rnd(0, 0.15), rnd(100, 215), i % 5 ? '#ffd27a' : '#fff3c4', rnd(1.5, 2.1), 74, 1.9, 1.5, 0.34);
  else {
    const ring = kind < 0.55, n = ring ? 36 : 40;
    for (let i = 0; i < n; i++) add((i / n) * 6.283 + (ring ? 0 : rnd(0, 0.2)), ring ? 215 : rnd(120, 240), s.col, rnd(1.15, 1.6), 56, 1.8, 2.3, 0.3);
    for (let i = 0; i < 22; i++) add((i / 22) * 6.283 + rnd(0, 0.28), rnd(20, ring ? 100 : 130), i % 4 ? c2 : '#ffffff', rnd(0.8, 1.3), 56, 1.8, 2, 0.24);
  }
  flash.push({ x: s.x, y: s.y, life: 0, col: s.col });
  if (fxHooks.bang) fxHooks.bang();
}

/**
 * dt is real time. cx, cy = middle of the view in world pixels, span = its width in world pixels.
 * show = false holds the firework show (the game is paused): the shells already up still burst.
 */
export function updateFx(dt, cx, cy, span, show = true) {
  clock += dt;
  const k = S.wx ? S.wx.kind : 'sun';
  wet += ((k === 'rain' ? 1 : 0) - wet) * Math.min(1, dt * 0.8);
  snowy += ((k === 'snow' ? 1 : 0) - snowy) * Math.min(1, dt * 0.8);
  if (S.fw > 0 && show) {
    showT -= dt;
    if (showT <= 0) { showT = rnd(0.25, 0.7); launch(cx, cy, span); }
  }
  for (let i = shells.length - 1; i >= 0; i--) {
    const s = shells[i];
    s.life += dt; s.y += s.vy * dt; s.vy += 160 * dt;
    if (s.life >= s.fuse) { explode(s); shells.splice(i, 1); }
  }
  for (let i = flash.length - 1; i >= 0; i--) if ((flash[i].life += dt) > 1.1) flash.splice(i, 1);
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.life += dt;
    if (p.life >= p.max) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
    if (p.drag) { const f = Math.max(0, 1 - p.drag * dt); p.vx *= f; p.vy *= f; }
    p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.grow * dt;
  }
  for (let i = floats.length - 1; i >= 0; i--) { floats[i].life += dt; if (floats[i].life > 1.4) floats.splice(i, 1); }
  for (let i = conf.length - 1; i >= 0; i--) {
    const c = conf[i];
    c.life += dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt; c.vx += Math.sin(c.life * 5 + c.s) * 60 * dt;
    if (c.life > c.max) { conf[i] = conf[conf.length - 1]; conf.pop(); }
  }
}
export const fxWet = () => wet;
export const fxSnow = () => snowy;

/** Things that live in the world: call with the camera transform set. */
export function drawFxWorld(ctx, zoom) {
  for (const p of parts) {
    if (p.glow) continue;
    ctx.globalAlpha = p.a * (1 - p.life / p.max);
    ctx.fillStyle = p.col;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.3); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (floats.length) {
    const s = 1 / Math.max(0.7, zoom);
    ctx.font = `800 ${13 * s}px ui-rounded, "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (const f of floats) {
      const k = f.life / 1.4, y = f.y - (10 + 34 * (1 - (1 - k) * (1 - k))) * s;
      ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      ctx.lineWidth = 3.5 * s; ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.strokeText(f.text, f.x, y);
      ctx.fillStyle = f.col; ctx.fillText(f.text, f.x, y);
    }
    ctx.globalAlpha = 1;
  }
}
/** Glowing things, drawn after the night shade so they stay bright. */
const glows = {};
function glowSprite(col) {
  if (glows[col]) return glows[col];
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  q.addColorStop(0, '#ffffff'); q.addColorStop(0.1, col); q.addColorStop(0.34, col + '66'); q.addColorStop(1, col + '00');
  g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  return (glows[col] = c);
}
export function drawFxGlow(ctx) {
  if (!shells.length && !flash.length && !parts.some((p) => p.glow)) return;
  // the light of a burst, soft at its edge
  ctx.globalCompositeOperation = 'lighter';
  for (const f of flash) {
    const k = f.life / 1.1, r = 90 + 90 * Math.sqrt(k);
    ctx.globalAlpha = f.life < 0.14 ? 0.95 : 0.5 * (1 - k); ctx.drawImage(glowSprite(f.col), f.x - r, f.y - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'round';
  for (const s of shells) {
    // the trail of a rocket on its way up flickers and gets thinner
    for (let k = 5; k > 0; k--) { ctx.fillStyle = `rgba(255,206,120,${0.75 - k * 0.13})`; ctx.fillRect(s.x - 1.2 + k * 0.16 + Math.sin(s.life * 60 + k * 2) * 0.7, s.y - s.vy * 0.014 * k, 2.4 - k * 0.32, -s.vy * 0.016); }
    ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(s.x, s.y, 2, 0, 6.3); ctx.fill();
  }
  for (const p of parts) {
    if (!p.glow) continue;
    const u = p.life / p.max, a = u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4;
    if (p.tail) { // a spark: its trail in its colour, a bright head; near its end it flickers
      const t = Math.min(p.tail, p.life * 0.8), q = (Math.exp(p.drag * t) - 1) / p.drag, x = p.x - p.vx * q, y = p.y - (p.vy - p.g * t * 0.5) * q, mx = p.x - p.vx * q * 0.45, my = p.y - (p.vy - p.g * t * 0.2) * q * 0.45;
      ctx.strokeStyle = p.col;
      ctx.globalAlpha = a * 0.4; ctx.lineWidth = p.r * 0.8; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(x, y); ctx.stroke();
      ctx.globalAlpha = a * (u > 0.65 && ((p.life * 24 + p.r * 40) | 0) % 2 ? 0.4 : 1); ctx.lineWidth = p.r * 1.35; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(mx, my); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (u < 0.4 ? 0.62 : 0.4), 0, 6.3); ctx.fill();
    } else {
      ctx.fillStyle = p.col; ctx.globalAlpha = 1 - u; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.3); ctx.fill();
      ctx.globalAlpha = (1 - u) * 0.25; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3, 0, 6.3); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
/** Rain, snow and confetti: call with a plain screen transform. */
export function drawFxScreen(ctx, w, h) {
  if (wet > 0.02) {
    const n = Math.round(Math.min(160, (w * h) / 5200) * wet);
    ctx.strokeStyle = `rgba(215,235,255,${0.5 * wet})`; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const sp = 620 + (i % 7) * 60, x0 = (i * 97.3) % (w + 80) - 40;
      const y = ((clock * sp + i * 131.7) % (h + 40)) - 20, x = x0 - (y / h) * 60;
      ctx.moveTo(x, y); ctx.lineTo(x - 3.2, y + 13);
    }
    ctx.stroke();
  }
  if (snowy > 0.02) {
    const n = Math.round(Math.min(150, (w * h) / 5600) * snowy);
    ctx.fillStyle = `rgba(255,255,255,${0.9 * snowy})`;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const sp = 38 + (i % 5) * 14, r = 1.2 + (i % 3) * 0.7;
      const y = ((clock * sp + i * 71.3) % (h + 20)) - 10;
      const x = ((i * 53.7 + Math.sin(clock * 0.8 + i) * 18) % (w + 40) + w + 40) % (w + 40) - 20;
      ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 6.3);
    }
    ctx.fill();
  }
  for (const c of conf) {
    ctx.globalAlpha = Math.min(1, (c.max - c.life) * 2);
    ctx.fillStyle = c.col;
    const cs = Math.cos(c.rot), sn = Math.sin(c.rot), a = c.s * 0.5, b = c.s * 0.28 * Math.cos(c.life * 9 + c.s);
    ctx.beginPath();
    ctx.moveTo(c.x - a * cs + b * sn, c.y - a * sn - b * cs); ctx.lineTo(c.x + a * cs + b * sn, c.y + a * sn - b * cs);
    ctx.lineTo(c.x + a * cs - b * sn, c.y + a * sn + b * cs); ctx.lineTo(c.x - a * cs - b * sn, c.y - a * sn + b * cs);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
export function clearFx() { parts.length = 0; floats.length = 0; shells.length = 0; conf.length = 0; }
/** True while anything (dust, numbers, fireworks, confetti) is still on its way; rain and snow do not count. */
export const fxBusy = () => parts.length + floats.length + shells.length + conf.length > 0;
