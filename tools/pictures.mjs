// The pictures of the game, taken from the running game itself: the posters of the main menu (game/posters).
// PLAYWRIGHT_FROM=<folder with playwright> node tools/pictures.mjs <address of the game> posters
// (look: tries out places, see below)
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM || import.meta.url)('playwright');
const [url, what = 'posters', ...only] = process.argv.slice(2);
const root = new URL('..', import.meta.url).pathname;
const b = await chromium.launch();

/** A page with a full park on a map, its own loop stopped; shot() draws it and gives the picture as webp or png. */
async function park(map, seed, w, h, dpr = 1, wx = 'sun') {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  p.on('pageerror', (e) => console.log(map, e.message));
  await p.goto(url); await p.waitForFunction('window.__coastr && window.__coastr.S');
  await p.evaluate(async ([map, seed, wx]) => {
    const R = await import(new URL('js/recpark.js', location.href)); window.M = await import(new URL('js/render.js', location.href));
    window.requestAnimationFrame = () => 0; await new Promise((r) => setTimeout(r, 80));
    let a = seed * 7919 + 13; const rnd = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    window.built = R.buildPark(map, rnd, { maxCoasters: 3, flume: map === 'volcano' || map === 'lake' }); R.openPark(150, { wx }); window.t0 = 1000;
  }, [map, seed, wx]);
  p.shot = (o) => p.evaluate(({ dark, zoom, at, type, q, frames = 70 }) => {
    const { S, cam, look, ui } = window.__coastr, cv = document.querySelector('canvas#c'); look.auto = false; look.q = 0; look.dark = dark; ui.photo = true;
    const x = S.ent.x + at[0], y = 45 + at[1]; cam.zoom = zoom; cam.x = (x - y) * 32; cam.y = (x + y) * 16 - 20;
    const ctx = cv.getContext('2d'); for (let i = 0; i < frames; i++) { window.t0 += 1 / 30; window.M.render(ctx, window.t0, ui); }
    return cv.toDataURL(type || 'image/webp', q || 0.82);
  }, o).then((d) => Buffer.from(d.split(',')[1], 'base64'));
  return p;
}
// map, seed, how dark, zoom, place (tiles from the main avenue)
const POSTERS = {
  meadows: ['meadows', 3, 0, 1.1, [0, -2.5]], lake: ['lake', 5, 0, 1.05, [0, -7.5]], dunes: ['dunes', 3, 0.14, 1.05, [9, -9]], frost: ['frost', 3, 0, 1.05, [1, -7]],
  night: ['night', 3, 0.95, 1.1, [-1, -9]], canyon: ['canyon', 5, 0.24, 1.05, [0, -2]], volcano: ['volcano', 3, 0, 1.05, [1, -7]], rooftops: ['rooftops', 3, 0.92, 1.05, [9, -15]],
};
if (what === 'posters') {
  mkdirSync(root + 'game/posters', { recursive: true });
  const work = Object.entries(POSTERS).filter(([id]) => !only.length || only.includes(id));
  await Promise.all([0, 1, 2].map(async () => { while (work.length) {
    const [id, [map, seed, dark, zoom, at]] = work.shift(), p = await park(map, seed, 480, 360);
    const f = await p.shot({ dark, zoom, at }); writeFileSync(root + `game/posters/${id}.webp`, f); console.log(id, f.length); await p.close();
  } }));
}
if (what === 'look') {
  // places to choose from: node tools/pictures.mjs <address> look <folder> <map> <seed> <dark> <zoom> <WxH> dx,dy dx,dy …
  const [dir, map, seed, dark, zoom, size, ...ats] = only, [w, h] = size.split('x').map(Number), p = await park(map, +seed, w, h);
  for (const [k, at] of ats.entries()) writeFileSync(`${dir}/${map}${k}.webp`, await p.shot({ dark: +dark, zoom: +zoom, at: at.split(',').map(Number) }));
}
await b.close();
