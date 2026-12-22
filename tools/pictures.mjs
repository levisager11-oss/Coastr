// The pictures of the game, taken from the running game itself.
// PLAYWRIGHT_FROM=<folder with playwright> node tools/pictures.mjs <address of the game> <what> …
//   posters                        the posters of the main menu (game/posters)
//   film cover|banner <folder>     every frame of the cover or the banner; tools/gif.py makes the GIF of them
//   show cover|banner <folder> 0 20 …   only these frames
//   shots <folder>                 the four screenshots, 1.png to 4.png
//   look …                         tries out places, see below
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
/** The show park of the cover and the banner: a corner of land by the water, built by hand round (cx, cy). */
async function showPark(w, h, dpr = 1) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  p.on('pageerror', (e) => console.log('show', e.message)); p.on('console', (m) => console.log(m.text()));
  // the same dice every time, so a picture can be made again
  await p.addInitScript(() => { let a = 77; Math.random = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; });
  await p.goto(url); await p.waitForFunction('window.__coastr && window.__coastr.S');
  await p.evaluate(async () => {
    const at = (f) => import(new URL('js/' + f + '.js', location.href)), W = await at('world'), R = await at('recpark'), C = await at('coaster'), D = await at('data'), F = await at('fx'), Sm = await at('sim');
    window.M = await at('render'); window.F = F; window.Sm = Sm; window.requestAnimationFrame = () => 0; await new Promise((r) => setTimeout(r, 80));
    W.newGame('sandbox', 'meadows'); const S = W.S, N = D.N, cx = 30, cy = 34; S.demo = true;
    for (let i = 0; i < N * N; i++) { S.h[i] = 1; S.water[i] = 0; S.scn[i] = 0; } S.pv++; S.tv++;
    const bad = (what, r) => { if (!r.ok) console.log(what + ': ' + r.why); };
    const path = (x0, y0, x1, y1) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) W.placePath(cx + x, cy + y); };
    path(-2, 0, 12, 0); path(0, -2, 0, 26); path(-1, 0, 0, 1); path(-2, 5, 12, 6); path(6, -3, 6, 12); path(-5, 10, 10, 10);
    for (const [id, x, y] of [['carousel', 1, 1], ['ferris', 1, -2], ['octopus', -4, 2], ['pirate', 7, -2], ['drop', 7, 1], ['slide', -3, 7], ['teacups', 1, 7], ['castle', 7, 7], ['planes', 3, 3], ['starwheel', 10, 2], ['funhouse', -4, -2], ['haunted', -4, 11], ['swing', 1, 11], ['bumper', 7, 11], ['minigolf', 10, 7], ['cinema', 3, 11], ['tower', 11, -2]]) bad(id, W.placeRide(id, cx + x, cy + y, 0));
    for (const [id, x, y] of [['burger', 3, 1], ['icecream', 3, 2], ['candy', 1, 3], ['gift', 1, 4], ['popcorn', 5, 1], ['drinks', -1, 4], ['pizza', 5, 4], ['hats', 5, 7], ['coffee', -1, 7], ['drinks', 7, 4]]) bad(id, W.placeStall(id, cx + x, cy + y));
    for (const [k, x, y, d] of [['comet', 6, -7, 2]]) { const r = C.placeDesign(D.DESIGNS[k], cx + x, cy + y, d); bad(k, r); if (r.ok) { r.obj.trains = 2; } }
    for (const [id, x, y] of [['palm', -5, -3], ['palm', -5, 1], ['palm', 4, -3], ['palm', 5, -4], ['palm', 10, -4], ['oak', -3, 1], ['flowers', -2, 1], ['lamp', -1, 2], ['lamp', 4, 1], ['tulips', 4, 4], ['oak', 5, 3], ['bush', 3, 5], ['cherry', -5, 5], ['cherry', 5, 8], ['maple', 3, 7],
      ['fountain', 5, 2], ['bench', 4, 2], ['flowers', 2, 4], ['flowers', 7, 3], ['tulips', 8, 4], ['topiary', 9, 1], ['topiary', 9, 4], ['lamp', 7, 5], ['flag', 9, -1], ['flag', -3, -3], ['tulips', -5, 6], ['flowers', -4, 6], ['flowers', -4, 9], ['bush', -5, 8], ['oak', -5, 9], ['lamp', -1, 9], ['cherry', 3, 9], ['flowers', 4, 9],
      ['tulips', 3, 8], ['birch', 9, 8], ['maple', 9, 9], ['flowers', 8, 9], ['oak', 13, 4], ['maple', 13, 1], ['pine', 13, -2], ['pine', 13, 7], ['tulips', 10, -1], ['flowers', 5, -2], ['lamp', -1, -2], ['planter', -1, -1], ['balloonarch', 0, 0]]) if (D.SCN[id]) W.placeScenery(D.SCN[id], cx + x, cy + y);
    // the water: everything behind the corner
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = W.idx(x, y); if ((x < cx - 5 || y < cy - 4) && !S.path[i] && !S.occ[i]) { S.water[i] = 1; S.h[i] = 0; S.scn[i] = 0; } } S.pv++; S.tv++;
    path(6, -6, 6, -4); // a bridge to the coaster's station
    window.cxy = [cx, cy]; R.openPark(170, { wx: 'sun' }); window.t0 = 1000;
  });
  p.shot = (o) => p.evaluate(({ dark, zoom, at, type, q, frames = 60 }) => {
    const { S, cam, look, ui } = window.__coastr, cv = document.querySelector('canvas#c'), [cx, cy] = window.cxy; look.auto = false; look.q = 0; look.dark = dark; ui.photo = true;
    cam.zoom = zoom; cam.x = (cx + at[0] - cy - at[1]) * 32; cam.y = (cx + at[0] + cy + at[1]) * 16 - 16;
    const ctx = cv.getContext('2d'); for (let i = 0; i < frames; i++) { window.t0 += 1 / 30; window.M.render(ctx, window.t0, ui); }
    return cv.toDataURL(type || 'image/webp', q || 0.9);
  }, o).then((d) => Buffer.from(d.split(',')[1], 'base64'));
  return p;
}
/** The show park as a film: sign and all, n frames, the train going through the loop after `before` seconds. */
async function film({ w, h, zoom, at, dark, sign, n, fps, before = 1.7, fireworks = false }, save) {
  const p = await showPark(w, h);
  await p.evaluate(async ({ sign, before }) => {
    const { logo } = await import(new URL('js/logo.js', location.href)), C = await import(new URL('js/coaster.js', location.href)), { S } = window.__coastr;
    document.querySelector('#menu').innerHTML = ''; document.querySelector('canvas#c').className = '';
    for (const e of document.querySelectorAll('body > *:not(canvas#c):not(script)')) e.style.display = 'none';
    const [x, y, wide] = sign, d = document.body.appendChild(document.createElement('div'));
    d.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:${wide}px;z-index:99;filter:drop-shadow(0 10px 14px rgba(10,20,60,.45))`; d.innerHTML = logo(true); d.firstChild.style.cssText = 'width:100%;max-width:none;height:auto;display:block;animation:none';
    const c = Object.values(S.objs).find((o) => o.kind === 'coaster'), k = c.pieces.findIndex((q) => q.t === 'loop'), o = {};
    let t = 0; while (C.posAt(c.sim, C.trainDist(c.sim, t), o).pi < k && t < 200) t += 0.05;
    for (let i = 0; i < 4000 && !(c.runs || []).some((r) => Math.abs(r.t - (t - before)) < 0.06); i++) window.Sm.tick(0.05);
    for (const g of S.guests) g.thoughts = [];
  }, { sign, before });
  const step = (i, dt) => p.evaluate(({ dark, zoom, at, i, dt, fireworks }) => {
    const { S, cam, look, ui } = window.__coastr, cv = document.querySelector('canvas#c'), [cx, cy] = window.cxy; look.auto = false; look.q = 0; look.dark = dark; ui.photo = true;
    cam.zoom = zoom; cam.x = (cx + at[0] - cy - at[1]) * 32; cam.y = (cx + at[0] + cy + at[1]) * 16 - 16;
    if (fireworks) S.fw = 99; window.t0 += dt; window.Sm.tick(dt); window.F.updateFx(dt, cam.x + 270, cam.y - 5, 860, true); // rockets over the water, to the right of the sign
    window.M.render(cv.getContext('2d'), window.t0, ui);
    for (const [q, dash] of [['.lg-b', 5.75], ['.lg-r', 6.5]]) for (const e of document.querySelectorAll(q + (q === '.lg-b' ? ' path' : ''))) e.style.strokeDashoffset = Math.floor(i / 5) % 2 ? dash : 0;
  }, { dark, zoom, at, i, dt, fireworks });
  for (let i = 0; i < 45; i++) await step(0, 0.0001 + (fireworks ? 0.05 : 0));
  for (let i = 0; i < n; i++) { await step(i, 1 / fps); await save(i, await p.screenshot({ type: 'png' })); }
  await p.close();
}
const SHOW = {
  cover: { w: 1200, h: 900, zoom: 1.25, at: [-2.4, -2.4], dark: 0, sign: [16, 6, 572], before: 1.7 },
  banner: { w: 1400, h: 700, zoom: 1.25, at: [-1.2, -1.2], dark: 0.8, sign: [24, 8, 560], before: 1.7, fireworks: true },
};
/** A picture of the game as a player sees it, interface and all: steps are run in the page one after another. */
async function play(map, seed, out, steps, { at, zoom, dark = 0, w = 1280, h = 720 }) {
  const c = await b.newContext({ viewport: { width: w, height: h }, locale: 'en-GB' }), p = await c.newPage(); p.on('pageerror', (e) => console.log(out, e.message));
  await p.goto(url); await p.waitForFunction("window.__coastr && document.querySelector('#menu').firstChild");
  await p.evaluate(async ([map, seed]) => {
    const C = window.__coastr, R = await import(new URL('js/recpark.js', location.href)), U = await import(new URL('js/ui.js', location.href)); window.U = U; C.look.auto = false; C.look.q = 0;
    C.startGame('career', true, map); C.S.tut = 99;
    let a = seed * 7919 + 13; const rnd = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    R.buildPark(map, rnd, { maxCoasters: 3 }); R.openPark(140, { wx: 'sun' }); Object.assign(C.S, { mode: 'career', sc: map, demo: false, tut: 99, sandbox: false, cash: 48350 });
  }, [map, seed]);
  await p.evaluate(({ at, zoom, dark }) => { const { S, cam, look } = window.__coastr, x = S.ent.x + at[0], y = 45 + at[1]; look.dark = dark; cam.zoom = zoom; cam.x = (x - y) * 32; cam.y = (x + y) * 16 - 20; }, { at, zoom, dark });
  await p.waitForTimeout(2500);
  for (const s of steps) { await p.evaluate(s); await p.waitForTimeout(700); }
  await p.evaluate("document.querySelectorAll('#notes > *').forEach((e) => e.remove())"); await p.waitForTimeout(500);
  await p.screenshot({ path: out }); await c.close();
}
if (what === 'shots') {
  const out = only[0];
  await play('meadows', 5, out + '/1.png', ["document.querySelector('[data-tool=ride]').click()"], { at: [-3.5, -7.5], zoom: 1.1 });
  await play('meadows', 3, out + '/2.png', ["(() => { const c = Object.values(window.__coastr.S.objs).find((o) => o.ctype === 'wood'); window.U.openPanel('obj', c.id); })()", "document.querySelector('[data-act=edit]').click()", "(() => { const { cam, ui } = window.__coastr, t = ui.camTarget || [cam.x, cam.y]; ui.camTarget = null; cam.x = t[0] - 200; cam.y = t[1] - 205; })()"], { at: [-5, -5], zoom: 0.92 });
  let p = await park('night', 3, 1280, 720); await p.evaluate(async () => { window.F = await import(new URL('js/fx.js', location.href)); window.__coastr.S.fw = 99; });
  // the rockets: a few seconds of them, over the dark land behind the park
  await p.shot({ dark: 1, zoom: 1.1, at: [-1, -7], frames: 4 }); await p.evaluate(() => { const { cam } = window.__coastr; for (let i = 0; i < 62; i++) window.F.updateFx(1 / 20, cam.x + 300, cam.y - 50, 480, true); });
  writeFileSync(out + '/3.png', await p.shot({ dark: 1, zoom: 1.1, at: [-1, -7], type: 'image/png' })); await p.close();
  p = await park('canyon', 5, 1280, 720); writeFileSync(out + '/4.png', await p.shot({ dark: 0.05, zoom: 1.05, at: [-4.4, -1.8], type: 'image/png' }));
}
if (what === 'show') { const [name, out, ...frames] = only, want = frames.map(Number); await film({ ...SHOW[name], n: Math.max(...want) + 1, fps: 12.5 }, (i, f) => { if (want.includes(i)) writeFileSync(`${out}/${name}-${i}.png`, f); }); }
// film <cover|banner> <folder>: every frame as f000.png …; tools/gif.py makes the GIF of them
if (what === 'film') { const [name, out, n = '56', fps = '16.667'] = only; await film({ ...SHOW[name], n: +n, fps: +fps }, (i, f) => writeFileSync(`${out}/f${String(i).padStart(3, '0')}.png`, f)); }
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
