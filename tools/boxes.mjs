// Measures how far every kept picture really reaches and writes game/js/boxes.js, so that no empty edges are copied.
// Run it after changing how a ride, a stall, scenery or a person looks (needs Playwright; serve the game folder first):
//   node tools/boxes.mjs http://127.0.0.1:8000/
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM || import.meta.url)('playwright');
const browser = await chromium.launch(), page = await browser.newPage();
page.on('pageerror', (e) => console.log('error', e.message));
await page.goto(process.argv[2] || 'http://127.0.0.1:8000/', { waitUntil: 'load' });
const box = await page.evaluate(async () => {
  const get = (f) => import(new URL('js/' + f + '.js', location.href));
  const D = await get('draw'), R = await get('rides'), Z = await get('stalls'), C = await get('crowd'), P = await get('scenery'), A = await get('data');
  window.requestAnimationFrame = () => 0; await new Promise((r) => setTimeout(r, 80));
  const S = 2, out = {}, cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = cv.height = 64;
  // the edges of what is painted on a canvas, seen from (dx, dy) in it
  const measure = (key, c, dx, dy) => {
    const W = c.width, H = c.height, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 2) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return;
    if (!key.startsWith('scn-') && (!x0 || !y0 || x1 === W - 1 || y1 === H - 1)) cut.add(key);
    const b = out[key] || (out[key] = [-99, -99, -99, -99]), n = [(dx - x0) / S, (dy - y0) / S, (x1 + 1 - dx) / S, (y1 + 1 - dy) / S];
    for (let q = 0; q < 4; q++) b[q] = Math.max(b[q], Math.ceil(n[q] + 0.5));
  };
  const cut = new Set(), collect = () => { for (const [k, c] of D.allStills()) measure(k.replace(/[*-]+$/, ''), c.cv, c.dx, c.dy); };
  for (const night of [0, 1]) for (const rich of [true, false]) {
    D.useBoxes({}); D.setNight(night); D.setRich(rich);
    const frame = () => { g.setTransform(S, 0, 0, S, 0, 0); D.setStage(g, { a: S, e: 0, f: 0 }, S, Infinity); };
    for (const type of A.RIDE_ORDER) for (const turn of [0, 1]) for (const run of [0, 1]) for (let q = 0; q < 26; q++) {
      const d = A.RIDES[type], w = turn ? d.h : d.w, h = turn ? d.w : d.h; if (turn && w === h) continue; if (!run && q > 5) continue;
      const cap = d.cap || 0, riders = run ? Array.from({ length: q % 3 ? cap : (q * 7) % (cap + 1) }, (_, k) => k + q) : [];
      frame(); D.setOrigin(0, 0); R.drawRide(g, { type, id: 5 + q, w, h, x: q, y: 4, z: 2, st: run ? 'run' : 'idle', anim: q * 0.83, spin: run ? 0.3 + (q % 4) * 0.23 : 0, runT: ((d.dur || 10) * q) / 25, riders, open: true }, q * 1.37);
    }
    for (const type of Object.keys(A.STALLS)) for (let q = 0; q < 14; q++) { frame(); D.setOrigin(0, 0); Z.drawStall(g, { type, id: q, x: q, y: q >> 1, w: 1, h: 1, open: true }, q * 0.71); }
    frame(); C.crowdFrame({ a: S, e: 0, f: 0 }, S, Infinity);
    for (const crew of ['clean', 'mech', 'fun']) for (const st of ['walk', 'work']) C.drawGuest(g, { id: 7e6 + 1, crew, st, tx: 1, ty: 1, nx: 2, ny: 1, walk: 1, shirt: '#2fa56a', skin: '#ffd9b3', hair: '#3b2a1a', emT: 0, nausea: 0 }, 0, 0, false, 1, false, true);
    for (let q = 0; q < 5; q++) for (const gift of [0, q + 1]) C.drawGuest(g, { id: q ? q + 5 * ((3 - (q % 3)) % 3 + (q % 3 === 0 ? 1 : 0)) : 5, gift, st: 'walk', tx: 1, ty: 1, nx: 2, ny: 1, walk: 1, shirt: '#2fa56a', skin: '#ffd9b3', hair: '#3b2a1a', emT: 0, nausea: 0 }, 0, 0, false, 1, true, true);
    for (const k of ['smile', 'sick', 'angry', 'bored', 'heart', 'star', 'money', 'zzz', 'clock', 'need']) C.drawEmote(g, k, 0, 0, 1);
    collect();
    // scenery: every kind, look and way a fence joins up
    const c = document.createElement('canvas'); c.width = 260; c.height = 320; const q = c.getContext('2d', { willReadFrequently: true });
    if (rich) A.SCENERY.forEach((d, code) => { if (!d) return; for (let b = 0; b < 4; b++) for (let nb = 0; nb < (d.id === 'fence' ? 16 : 1); nb++) { q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, 260, 320); q.setTransform(S, 0, 0, S, 130, 240); P.paintScenery(q, code, 0, 0, (b + 0.5) / 4, nb, S); measure('scn-' + d.id, c, 130, 240); } });
  }
  return { out, cut: [...cut] };
});
await browser.close();
const keys = Object.keys(box.out).sort();
writeFileSync(new URL('../game/js/boxes.js', import.meta.url), "// How far each kept picture reaches from its origin: left, top, right, bottom, in world pixels.\n// Written by tools/boxes.mjs, not by hand.\nexport const BOX = {\n" + keys.map((k) => `  ${JSON.stringify(k).replace(/"/g, "'")}: [${box.out[k].join(', ')}],`).join('\n') + '\n};\n');
console.log(keys.length + ' pictures measured' + (box.cut.length ? ', cut off at an edge: ' + box.cut.join(', ') : ''));
