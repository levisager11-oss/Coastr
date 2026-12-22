// Evening light. While it gets dark the whole picture is multiplied by a small light map: the colour of the sky,
// with a pool of coloured light laid into it for every lamp, stall, ride and train. So things near a light keep their
// full colours and the rest sinks into a blue night, instead of a grey veil over everything.
const COL = ['255,190,96', '176,214,255', '255,120,150', '96,232,214', '255,214,84', '196,140,255', '150,240,130', '255,150,70'];
export const WARM = 0, COOL = 1, PINK = 2, TEAL = 3, GOLD = 4, VIOLET = 5, GREEN = 6, FIRE = 7;
// what colour each ride throws around itself
export const RIDE_GLOW = {
  carousel: WARM, castle: GOLD, teacups: TEAL, ferris: PINK, swing: GOLD, pirate: FIRE, bumper: COOL, haunted: GREEN, drop: PINK, slide: WARM, maze: GREEN, tower: TEAL,
  octopus: VIOLET, tumbler: PINK, slingshot: GOLD, planes: COOL, minigolf: GREEN, funhouse: PINK, cinema: VIOLET, pendulum: VIOLET, darkride: VIOLET, starwheel: GOLD, loopring: TEAL,
};
// ... and the bulbs along each kind of track
export const TRACK_GLOW = { mini: GOLD, mouse: COOL, wood: WARM, spin: TEAL, steel: PINK, launch: TEAL, hyper: GOLD, flume: WARM, aqua: COOL };
const lights = []; // x, y, radius across, radius down, colour, strength
const halos = []; // x, y, radius, colour, strength
export function clearLights() { lights.length = 0; halos.length = 0; }
/** A pool of light on the ground, r world pixels across. */
export function pool(x, y, r, col = 0, k = 1, flat = 0.58) { lights.push(x, y, r, r * flat, col, k); }
/** The shine round a bulb itself. */
export function halo(x, y, r, col = 0, k = 1) { halos.push(x, y, r, col, k); }

const sprites = [];
function sprite(col, soft) {
  const key = col * 2 + (soft ? 1 : 0);
  if (sprites[key]) return sprites[key];
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (soft) { gr.addColorStop(0, `rgba(${COL[col]},1)`); gr.addColorStop(0.28, `rgba(${COL[col]},0.72)`); gr.addColorStop(0.62, `rgba(${COL[col]},0.24)`); gr.addColorStop(1, `rgba(${COL[col]},0)`); }
  else { gr.addColorStop(0, `rgba(${COL[col]},0.95)`); gr.addColorStop(0.16, `rgba(${COL[col]},0.5)`); gr.addColorStop(0.5, `rgba(${COL[col]},0.13)`); gr.addColorStop(1, `rgba(${COL[col]},0)`); }
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return (sprites[key] = c);
}
// the colour of the sky from day (0) to night (1): gold, then rose, then blue
const SKY = [[0, 255, 255, 255], [0.22, 255, 232, 202], [0.45, 248, 198, 182], [0.68, 184, 150, 202], [1, 78, 88, 162]];
export function skyColour(dark, gloom) {
  let k = 1; while (k < SKY.length - 1 && dark > SKY[k][0]) k++;
  const a = SKY[k - 1], b = SKY[k], t = Math.max(0, Math.min(1, (dark - a[0]) / (b[0] - a[0])));
  return [1, 2, 3].map((n) => Math.round((a[n] + (b[n] - a[n]) * t) * (1 - gloom * (n === 3 ? 0.7 : 1))));
}
let map = null, mg = null;
/** Lays the light over the finished picture. px = the frame's place on screen, rough = 0 (fine) to 3 (weak device). */
export function drawLight(ctx, view, px, dark, gloom, rough) {
  if (dark < 0.01 && gloom < 0.01) return;
  const cw = ctx.canvas.width, ch = ctx.canvas.height, [r, g, b] = skyColour(dark, gloom);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'multiply';
  if (dark <= 0.12 || !lights.length) { ctx.fillStyle = `rgb(${r},${g},${b})`; ctx.fillRect(0, 0, cw, ch); }
  else {
    const q = (rough > 1 ? 0.14 : 0.2) / view.dpr, w = Math.ceil(cw * q), h = Math.ceil(ch * q);
    if (!map) { map = document.createElement('canvas'); mg = map.getContext('2d'); }
    if (map.width !== w || map.height !== h) { map.width = w; map.height = h; }
    mg.setTransform(1, 0, 0, 1, 0, 0); mg.globalCompositeOperation = 'source-over'; mg.globalAlpha = 1;
    mg.fillStyle = `rgb(${r},${g},${b})`; mg.fillRect(0, 0, w, h);
    mg.globalCompositeOperation = 'lighter';
    const s = px.a * q, e = px.e * q, f = px.f * q, on = Math.min(1, (dark - 0.1) / 0.5);
    for (let k = 0; k < lights.length; k += 6) {
      const x = lights[k] * s + e, y = lights[k + 1] * s + f, a = lights[k + 2] * s, c = lights[k + 3] * s;
      if (x + a < 0 || x - a > w || y + c < 0 || y - c > h) continue;
      mg.globalAlpha = Math.min(1, on * lights[k + 5] * 0.8);
      mg.drawImage(sprite(lights[k + 4], true), x - a, y - c, a * 2, c * 2);
    }
    mg.globalAlpha = 1;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(map, 0, 0, w, h, 0, 0, w / q, h / q);
  }
  ctx.setTransform(px.a, 0, 0, px.a, px.e, px.f);
  if (dark > 0.12 && halos.length && rough < 3) {
    ctx.globalCompositeOperation = 'lighter';
    const on = Math.min(1, (dark - 0.1) / 0.5) * 0.6;
    for (let k = 0; k < halos.length; k += 5) { const rr = halos[k + 2]; ctx.globalAlpha = on * halos[k + 4]; ctx.drawImage(sprite(halos[k + 3], false), halos[k] - rr, halos[k + 1] - rr, rr * 2, rr * 2); }
    ctx.globalAlpha = 1;
  }
  ctx.globalCompositeOperation = 'source-over';
}
