// Rides and stalls for the rest of the game: drawing them on the map, and their small pictures in the build menu.
import { RIDES } from './data.js';
import { setOrigin } from './draw.js';
import { drawRide, RIDE_TOP } from './rides.js';
import { drawStall } from './stalls.js';

export { setOrigin, setNight } from './draw.js';
export { drawRide, drawStall, RIDE_TOP };

const THUMB_SPIN = { swing: 0.6, octopus: 0.7, planes: 0.75, pendulum: 0.55, starwheel: 0.6 }; // shown a little in motion
export function thumbRide(ctx, type, w, h) {
  const d = RIDES[type];
  const o = { type, w: d.w, h: d.h, z: 0, anim: 0.6, spin: THUMB_SPIN[type] || 0, riders: [], st: 'idle' };
  const top = RIDE_TOP[type] * 16, foot = (d.w + d.h) * 16;
  const sc = Math.min((w - 6) / ((d.w + d.h) * 32 + 8), (h - 6) / (top + foot * 0.6 + 14));
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(sc, sc);
  setOrigin(0, (top - foot * 0.35) / 2 + 2);
  drawRide(ctx, o, 0);
  ctx.restore();
}
export function thumbStall(ctx, type, w, h) {
  ctx.save();
  const sc = Math.min(w, h) / 80;
  ctx.translate(w / 2, h / 2 + 24 * sc); // the stall stands a little below the middle, at any size
  ctx.scale(sc, sc);
  setOrigin(0, 0);
  drawStall(ctx, { type, x: 0 }, 0);
  ctx.restore();
}
