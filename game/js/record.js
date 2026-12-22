// Recording mode for promo videos (?record=1&scene=<n>&seed=<number>).
// Only loaded with ?record=1 (see the end of main.js): the normal game never runs this. It builds a park in
// code, lets it run with no interface, and flies the camera. The recorder in toki-clips drives time itself
// and reads window.__record.
import { filming } from './land.js';
import { S, newGame, events } from './world.js';
import { tick } from './sim.js';
import { render, cam, view, look, isoX, isoY } from './render.js';
import { updateFx, clearFx } from './fx.js';
import { startCoaster, addPiece, posAt, trainDist } from './coaster.js';
import { DESIGNS, N } from './data.js';
import { buildPark, openPark, doStep, wordSpec } from './recpark.js';

const SCENES = [
  { id: 0, name: 'buildup', about: 'Time-lapse: an empty meadow turns into a theme park. Paths are laid, rides and stalls pop up, a roller coaster track is built piece by piece and the guests start to arrive.' },
  { id: 1, name: 'loops', about: 'The camera rides along a roller coaster in the desert: the train is launched, climbs, drops, races through a loop and a corkscrew above a park full of guests.' },
  { id: 2, name: 'night', about: 'Dusk falls over a busy park: street lamps, rides and the coaster train light up, fireworks burst over the rides and the camera glides through the glowing park.' },
  { id: 3, name: 'flume', about: 'A log flume on a lagoon map: boats are pulled up the lift, plunge down the drops with a big splash and glide on through the park.' },
  { id: 4, name: 'snow', about: 'A snowy mountain park with snow falling: guests stream along the paths between rides while the camera drifts through the crowd and then follows a coaster train.' },
];

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ease = (t) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
const mix = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.max(0, Math.min(1, t));

export function startRecording(setFrame, canvas) {
  const q = new URLSearchParams(location.search);
  const sceneId = Math.max(0, Math.min(SCENES.length - 1, Number(q.get('scene') ?? 0) || 0));
  const seed = Math.floor(Number(q.get('seed') ?? 1)) || 1;
  const rnd = mulberry32(seed * 31 + sceneId * 1009 + 7);
  Math.random = mulberry32(seed * 7919 + 13);
  const scene = SCENES[sceneId];
  const moments = [];
  const stats = {};
  const rec = { ready: false, canvas, scene, scenes: SCENES, seed, moments, stats };
  window.__record = rec;
  for (const id of ['menu', 'hud', 'modal', 'toasts', 'confirm']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
  document.body.style.background = '#000';
  look.auto = false; look.q = 0; look.night = true; look.dark = 0; filming();
  clearFx();
  const ui = { ghost: null, sel: null, editing: 0, follow: 0, photo: true, handle: null, pick: null };
  const ctx = canvas.getContext('2d');

  // ---------- per-scene setup ----------
  let t = 0;
  let camAt = () => ({ x: S.ent.x, y: S.ent.y - 8, z: 2, zoom: 1, k: 3 });
  let update = () => {};
  let speed = 1;

  const iso = (x, y) => [isoX(x, y), isoY(x, y, S.h[Math.max(0, Math.min(N - 1, y | 0)) * N + Math.max(0, Math.min(N - 1, x | 0))] || 2)];
  const bigCoaster = (type) => {
    let best = null;
    for (const id in S.objs) { const o = S.objs[id]; if (o.kind === 'coaster' && o.closed && o.sim && o.sim.ok && (!type || o.ctype === type) && (!best || o.E > best.E)) best = o; }
    return best;
  };
  // make sure a train is out on the track, and give the camera the one to follow
  const sendTrain = (c) => {
    for (let i = 0; i < 6000 && !(c.runs && c.runs.length && c.runs[0].t > 4); i++) tick(0.1);
    ui.follow = c.id;
  };
  // a moment whenever the followed train starts on a new kind of piece
  const watchTrain = (c, label) => {
    let lastKey = '', lastT = -9;
    return (time) => {
      const run = c.runs && c.runs[0];
      if (!run || !c.sim) return;
      const tp = {};
      if (!posAt(c.sim, trainDist(c.sim, run.t), tp)) return;
      const p = c.pieces[tp.pi];
      if (!p) return;
      const drop = p.h1 - p.h0 <= -1;
      const key = p.t === 'loop' ? 'loop' : p.t === 'cork' ? 'cork' : p.chain ? 'lift' : drop ? 'drop' : p.t === 'station' ? 'station' : '';
      if (key && key !== lastKey && time - lastT > 2.5 && key !== 'station') {
        lastT = time;
        moments.push({ t: time, kind: key, text: label[key] || key });
      }
      lastKey = key;
    };
  };

  if (sceneId === 0) {
    // ----- build up -----
    const sc = 'meadows';
    const { steps } = buildPark(sc, rnd, { designs: ['comet', 'timber', 'hopper'], maxCoasters: 2 });
    newGame('sandbox', sc);
    S.demo = true;
    openPark(0, { fee: 3 });
    S.open = false;
    const group = (k) => steps.filter((s) => s[0] === k);
    const paths = group('p'), rides = group('r'), stalls = group('s'), trees = group('n'), coasters = group('c');
    // the queue: [duration, action, focus tile]
    const queue = [];
    const add = (d, fn, fx, fy, what, getter) => queue.push({ d, fn, fx, fy, what, c: getter });
    for (const s of paths) add(0.07, () => doStep(s), s[1], s[2]);
    const per = Math.ceil(trees.length / Math.max(1, rides.length));
    let ti = 0;
    const coasterAfter = [Math.floor(rides.length * 0.35), Math.floor(rides.length * 0.75)];
    const sPer = Math.ceil(rides.length / Math.max(1, stalls.length));
    rides.forEach((s, i) => {
      add(0.8, () => doStep(s), s[2] + 1, s[3] + 1, 'ride');
      if (i % sPer === 0 && stalls[(i / sPer) | 0]) { const st = stalls[(i / sPer) | 0]; add(0.4, () => doStep(st), st[2], st[3]); }
      for (let k = 0; k < per && ti < trees.length; k++, ti++) { const tr = trees[ti]; add(0.07, () => doStep(tr), tr[2], tr[3]); }
      const ci = coasterAfter.indexOf(i);
      if (ci >= 0 && coasters[ci]) {
        const [, id, x, y, d] = coasters[ci];
        const design = DESIGNS[id], words = design.words.split(' ');
        let c = null;
        add(0.5, () => { const r = startCoaster(design.ctype, x, y, d); c = r.obj; if (c) c.col = design.col | 0; }, x, y, 'coaster');
        words.forEach((w, wi) => add(0.17, () => {
          if (!c) return;
          addPiece(c, wordSpec(w));
          if (wi === words.length - 1) { c.capacity = 16; c.open = !!(c.closed && c.sim && c.sim.ok); }
        }, 0, 0, wi === words.length - 1 ? 'done' : 'piece', () => c));
      }
    });
    while (ti < trees.length) { const tr = trees[ti++]; add(0.07, () => doStep(tr), tr[2], tr[3]); }
    // scale the whole thing to about 92 seconds
    const total = queue.reduce((a, b) => a + b.d, 0), scale = 92 / total;
    for (const it of queue) it.d *= scale;
    let qi = 0, qt = 0.0, focus = [S.ent.x + 0.5, S.ent.y - 3], focusSm = null, rideCount = 0;
    speed = 1;
    update = (time, dt) => {
      qt += dt;
      while (qi < queue.length && qt >= queue[qi].d) {
        qt -= queue[qi].d;
        const it = queue[qi++];
        it.fn();
        if (it.what === 'ride') { rideCount++; if (rideCount === 1) moments.push({ t: time, kind: 'ride', text: 'first ride built' }); }
        if (it.what === 'coaster') moments.push({ t: time, kind: 'coaster', text: 'coaster station built, track follows' });
        if (it.what === 'done') moments.push({ t: time, kind: 'coaster', text: 'coaster finished and opened' });
        if (it.what === 'piece' || it.what === 'done') {
          const c = it.c ? it.c() : null;
          if (c && c.pieces.length) { const p = c.pieces[c.pieces.length - 1]; focus = [p.x + 0.5, p.y + 0.5]; }
        } else if (it.fx) focus = [it.fx, it.fy];
      }
      if (time > 10 && !S.open) { S.open = true; moments.push({ t: time, kind: 'open', text: 'park opens, guests arrive' }); }
      stats.guests = S.guests.length;
    };
    camAt = (time) => {
      if (!focusSm) focusSm = focus.slice();
      focusSm[0] += (focus[0] - focusSm[0]) * 0.04; focusSm[1] += (focus[1] - focusSm[1]) * 0.04;
      const [x, y] = iso(focusSm[0], focusSm[1]);
      const u = clamp01(time / 95);
      return { x, y: y - 10, zoom: mix(1.4, 0.7, ease(u)), k: 4 };
    };
  } else {
    const SC = ['', 'dunes', 'lake', 'lake', 'frost'][sceneId] ;
    const sc = sceneId === 2 ? ['meadows', 'lake'][seed % 2] : SC;
    const opts = [null, { designs: ['rocket', 'comet', 'thunder'], maxCoasters: 2 }, { designs: ['comet', 'timber', 'rocket'], maxCoasters: 2 }, { flume: true, designs: ['falls', 'twister'], maxCoasters: 2 }, { designs: ['comet', 'timber'], maxCoasters: 2 }][sceneId];
    buildPark(sc, rnd, opts);
    openPark(sceneId === 4 ? 170 : 150, { wx: sceneId === 4 ? 'snow' : 'sun' });
    S.wx = { kind: sceneId === 4 ? 'snow' : 'sun', t: 9999 };
    const x0 = S.ent.x + 0.5;
    if (sceneId === 1) {
      const c = bigCoaster('launch') || bigCoaster();
      sendTrain(c);
      const watch = watchTrain(c, { loop: 'train goes through the loop', cork: 'corkscrew', lift: 'climbing the lift', drop: 'big drop' });
      update = (time) => { watch(time); stats.guests = S.guests.length; stats.speed = Math.round(c.sim.vmax || 0); };
      camAt = (time) => {
        const fp = ui.followPos;
        const z = 1.35 + 0.3 * Math.sin(time * 0.12) + 0.2 * Math.sin(time * 0.31);
        if (!fp) return { x: cam.x, y: cam.y, zoom: z, k: 5 };
        return { x: fp[0], y: fp[1] - 24, zoom: z, k: 4.5 };
      };
    } else if (sceneId === 2) {
      const c = bigCoaster();
      if (c) sendTrain(c);
      look.dark = 0.25;
      S.time = 0;
      update = (time) => {
        look.dark = mix(0.25, 1, ease(time / 7));
        if (time > 5 && !S.fw) { S.fw = 999; moments.push({ t: time, kind: 'fireworks', text: 'fireworks over the park' }); }
        if (time > 4 && !moments.some((m) => m.kind === 'lights')) moments.push({ t: 4, kind: 'lights', text: 'lamps and rides light up' });
        stats.guests = S.guests.length;
      };
      const py = S.ent.y;
      camAt = (time) => {
        // first the glowing plaza and avenues, then up the main path, then with the train
        if (time < 34 || !ui.followPos) {
          const u = clamp01(time / 34);
          const [x, y] = iso(x0 + Math.sin(time * 0.1) * 5, mix(py - 14, py - 30, ease(u)));
          return { x, y: y - 10, zoom: mix(0.95, 1.2, ease(u)), k: 2.2 };
        }
        const fp = ui.followPos;
        return { x: fp[0], y: fp[1] - 24, zoom: 1.25 + 0.15 * Math.sin(time * 0.2), k: 2.5 };
      };
      ui.followId = c ? c.id : 0;
    } else if (sceneId === 3) {
      const c = bigCoaster('flume');
      if (c) sendTrain(c);
      const watch = c ? watchTrain(c, { lift: 'boat climbs the lift', drop: 'boat plunges down the drop' }) : () => {};
      update = (time) => { watch(time); stats.guests = S.guests.length; };
      camAt = (time) => {
        const fp = ui.followPos;
        const z = 1.55 + 0.25 * Math.sin(time * 0.15);
        if (!fp) return { x: cam.x, y: cam.y, zoom: z, k: 5 };
        return { x: fp[0], y: fp[1] - 16, zoom: z, k: 4 };
      };
    } else if (sceneId === 4) {
      const c = bigCoaster();
      if (c) sendTrain(c);
      const watch = c ? watchTrain(c, { loop: 'train goes through the loop', cork: 'corkscrew', lift: 'climbing the lift', drop: 'big drop' }) : () => {};
      const py = S.ent.y;
      ui.follow = 0;
      update = (time) => {
        if (time > 2 && !moments.some((m) => m.kind === 'snow')) moments.push({ t: time, kind: 'snow', text: 'snow falls on the park' });
        if (time >= 24) ui.follow = c ? c.id : 0;
        if (time >= 24) watch(time);
        stats.guests = S.guests.length;
      };
      camAt = (time) => {
        if (time < 24 || !ui.followPos) {
          const u = clamp01(time / 24);
          const [x, y] = iso(x0 + mix(-3, 3, u), mix(py - 4, py - 16, ease(u)));
          return { x, y: y - 8, zoom: mix(1.9, 1.5, u), k: 3 };
        }
        const fp = ui.followPos;
        return { x: fp[0], y: fp[1] - 24, zoom: 1.3 + 0.2 * Math.sin(time * 0.17), k: 3 };
      };
    }
  }
  events.length = 0;

  // ---------- the frame ----------
  let t0 = null, prev = null, cx = null;
  setFrame((now) => {
    const sec = now / 1000;
    if (t0 === null) { t0 = sec; prev = sec; }
    t = sec - t0;
    const dt = Math.min(0.5, Math.max(0, sec - prev));
    prev = sec;
    // the park runs in small steps, so a long frame (the recorder fast-forwarding) stays true to the game
    let left = dt * speed;
    while (left > 1e-6) { const s = Math.min(0.05, left); left -= s; tick(s); }
    update(t, dt);
    events.length = 0;
    const g = camAt(t);
    const k = Math.min(1, dt * (g.k || 3));
    if (cx === null) { cam.x = g.x; cam.y = g.y; cam.zoom = g.zoom; cx = 1; }
    else { cam.x += (g.x - cam.x) * k; cam.y += (g.y - cam.y) * k; cam.zoom += (g.zoom - cam.zoom) * Math.min(1, dt * 1.5); }
    if (ui.followId && t >= 34) ui.follow = ui.followId;
    updateFx(dt, cam.x, cam.y, view.w / cam.zoom);
    render(ctx, sec, ui);
    if (!rec.ready) { rec.ready = true; }
  });
}
