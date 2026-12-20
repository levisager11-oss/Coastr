// Builds a whole park in code, for the recording mode (only loaded with ?record=1, see record.js).
// The park is made once as a list of steps, so it can be shown at once or built up piece by piece.
import { S, newGame, placePath, placeRide, placeStall, placeScenery, objTiles } from './world.js';
import { startCoaster, addPiece, placeDesign, canPlaceDesign } from './coaster.js';
import { SCN, N, DESIGNS, RIDES } from './data.js';
import { tick, coasterCap } from './sim.js';

// What each map is built with. rows = the cross avenues (y), half = how far they reach to each side.
const PLANS = {
  meadows: { rows: [53, 44, 35], half: 15, rides: ['carousel', 'teacups', 'ferris', 'swing', 'pirate', 'bumper', 'haunted', 'drop', 'octopus', 'tower', 'tumbler', 'slingshot', 'castle', 'slide', 'maze', 'planes', 'funhouse', 'cinema', 'pendulum', 'minigolf'], coasters: ['comet', 'timber', 'hopper'], trees: ['oak', 'pine', 'bush', 'flowers'] },
  lake: { rows: [53, 45, 41], half: 15, rides: ['carousel', 'teacups', 'ferris', 'swing', 'pirate', 'bumper', 'haunted', 'drop', 'octopus', 'tower', 'castle', 'slide', 'maze', 'planes', 'funhouse', 'cinema', 'minigolf'], coasters: ['falls', 'twister', 'timber'], trees: ['palm', 'pine', 'bush', 'flowers'] },
  dunes: { rows: [53, 44, 37], half: 15, rides: ['carousel', 'teacups', 'ferris', 'swing', 'pirate', 'bumper', 'haunted', 'drop', 'octopus', 'tower', 'tumbler', 'slingshot', 'castle', 'slide', 'planes', 'funhouse', 'cinema', 'pendulum'], coasters: ['rocket', 'comet', 'thunder'], trees: ['cactus', 'palm', 'rock', 'bush'] },
  night: { rows: [53, 45, 37], half: 15, rides: ['darkride', 'starwheel', 'loopring', 'haunted', 'carousel', 'ferris', 'swing', 'octopus', 'tower', 'drop', 'bumper', 'cinema', 'teacups', 'pendulum'], coasters: ['whirl', 'comet', 'scurry'], trees: ['pine', 'birch', 'lantern', 'neon'] },
  canyon: { rows: [55, 50, 46], half: 9, rides: ['loopring', 'starwheel', 'carousel', 'pirate', 'drop', 'swing', 'teacups', 'slingshot', 'tower', 'castle'], coasters: ['scurry', 'whirl', 'thunder'], trees: ['cactus', 'sandstone', 'rock', 'bush'] },
  volcano: { rows: [53, 45, 38], half: 14, rides: ['starwheel', 'darkride', 'loopring', 'carousel', 'ferris', 'swing', 'pirate', 'octopus', 'tower', 'teacups', 'planes', 'funhouse', 'minigolf'], coasters: ['tidal', 'falls', 'whirl'], trees: ['palm', 'fern', 'palm', 'lavarock', 'tiki', 'palm', 'fern'] },
  rooftops: { rows: [50, 40, 31], half: 14, rides: ['carousel', 'teacups', 'darkride', 'starwheel', 'bumper', 'castle', 'planes', 'funhouse', 'cinema', 'octopus', 'loopring'], coasters: ['whirl', 'scurry', 'hopper'], trees: ['tank', 'planter', 'oak', 'bush'] },
  frost: { rows: [53, 45, 39], half: 15, rides: ['carousel', 'teacups', 'ferris', 'swing', 'pirate', 'bumper', 'haunted', 'drop', 'octopus', 'tower', 'castle', 'slide', 'planes', 'funhouse', 'cinema', 'minigolf'], coasters: ['comet', 'timber', 'twister'], trees: ['snowpine', 'pine', 'rock', 'snowman'] },
};

const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];

/** wordSpec of coaster.js (it is not exported). */
export function wordSpec(w) {
  const m = /^(wl|wr|s|l|r)(-?\d)(c?)(b?)$/.exec(w);
  return m ? { t: m[1], slope: +m[2], chain: !!m[3], bank: !!m[4] } : { t: w };
}

/**
 * Makes a new park on the map sc and returns { steps, coasters } where steps are the things built in order:
 * ['p', x, y] path, ['r', type, x, y, rot] ride, ['s', type, x, y] stall, ['n', id, x, y] scenery,
 * ['c', designId, x, y, d] a whole coaster. opts.designs = which ready-made coasters to try, opts.flume = add a flume,
 * opts.train = add the railway.
 */
export function buildPark(sc, rnd, opts = {}) {
  newGame('sandbox', sc);
  const plan = PLANS[sc] || PLANS.meadows, cx = S.ent.x, steps = [];
  const path = (x, y) => { const r = placePath(x, y); if (r.ok) steps.push(['p', x, y]); return r.ok; };
  const half = plan.half - Math.floor(rnd() * 3);
  const rows = plan.rows.map((y) => y + (rnd() < 0.5 ? 0 : 0));
  // the spine from the entrance and the cross avenues
  const top = rows[rows.length - 1];
  for (let y = N - 2; y >= top; y--) path(cx, y);
  for (const y of rows) for (let k = 1; k <= half; k++) { path(cx - k, y); path(cx + k, y); }
  // a short loop at each end, so guests can walk around
  for (const [a, b] of [[rows[0], rows[1]], [rows[1], rows[2]]]) {
    for (let y = b; y <= a; y++) { path(cx - half, y); path(cx + half, y); }
  }
  // coasters first: they need the most room
  const coasters = [];
  const want = [...(opts.designs || plan.coasters)];
  if (opts.flume) want.unshift('falls');
  const tryDesign = (id) => {
    const d = DESIGNS[id];
    const cand = [];
    for (let y = top - 1; y <= rows[0] - 1; y++) for (let x = cx - half - 4; x <= cx + half + 4; x++) for (let dir = 0; dir < 4; dir++) cand.push([x, y, dir]);
    shuffle(cand, rnd);
    let n = 0;
    for (const [x, y, dir] of cand) {
      if (n++ > 2500) break;
      if (x < 2 || y < 2 || x > N - 3 || y > N - 3) continue;
      const q = canPlaceDesign(d, x, y, dir);
      if (!q.ok) continue;
      // the station must touch a path
      let touch = false;
      for (const [tx, ty] of q.tiles.slice(0, 3)) for (let k = 0; k < 4; k++) {
        const ax = tx + [1, 0, -1, 0][k], ay = ty + [0, 1, 0, -1][k];
        if (ax >= 0 && ay >= 0 && ax < N && ay < N && S.path[ay * N + ax]) touch = true;
      }
      if (!touch) continue;
      const r = placeDesign(d, x, y, dir);
      if (r.ok) { coasters.push({ id, obj: r.obj, x, y, d: dir }); steps.push(['c', id, x, y, dir]); return true; }
    }
    return false;
  };
  let made = 0;
  for (const id of want) { if (made >= (opts.maxCoasters || 2)) break; if (tryDesign(id)) made++; }
  // the railway: a ring round the plaza edge is too fussy, so a simple loop is tried near the avenues
  // rides along the avenues, on both sides
  const types = shuffle([...plan.rides], rnd);
  let ti = 0;
  for (const y of rows) {
    for (const side of [-1, 1]) {
      let x = cx - half + 1;
      while (x < cx + half - 1) {
        if (Math.abs(x - cx) <= 1) { x = cx + 2; continue; }
        let placed = false;
        for (let tries = 0; tries < 4 && !placed; tries++) {
          const type = types[ti++ % types.length], R = RIDES[type];
          const rot = rnd() < 0.5 ? 0 : 1;
          const w = rot ? R.h : R.w, h = rot ? R.w : R.h;
          const py = side < 0 ? y - h : y + 1;
          const r = placeRide(type, x, py, rot);
          if (r.ok) { steps.push(['r', type, r.obj.x, r.obj.y, rot]); x += w + 1; placed = true; }
        }
        if (!placed) x += 1;
      }
    }
  }
  // stalls and lamps along the paths
  const stalls = ['burger', 'drinks', 'icecream', 'toilet', 'gift', 'candy', 'coffee', 'hats', 'pizza', 'popcorn', 'firstaid'];
  let si = 0;
  const spots = [];
  for (let i = 0; i < N * N; i++) if (S.path[i]) spots.push([i % N, (i / N) | 0]);
  shuffle(spots, rnd);
  let nst = 0;
  for (const [x, y] of spots) {
    if (nst >= 11) break;
    for (const [dx, dy] of shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]], rnd)) {
      const r = placeStall(stalls[si % stalls.length], x + dx, y + dy);
      if (r.ok) { steps.push(['s', stalls[si % stalls.length], x + dx, y + dy]); si++; nst++; break; }
    }
  }
  const scn = (id, x, y) => { if (x < 0 || y < 0 || x >= N || y >= N) return; const r = placeScenery(SCN[id], x, y); if (r.ok) steps.push(['n', id, x, y]); };
  for (const [x, y] of spots) {
    if ((x + y) % 4 === 0 && rnd() < 0.7) for (const [dx, dy] of shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]], rnd)) { if (!S.path[(y + dy) * N + x + dx] && !S.occ[(y + dy) * N + x + dx] && !S.scn[(y + dy) * N + x + dx]) { scn('lamp', x + dx, y + dy); break; } }
  }
  // plaza by the entrance
  scn('fountain', cx - 2, N - 6); scn('fountain', cx + 2, N - 6);
  for (let k = 0; k < 120; k++) {
    const [x, y] = pick(spots, rnd), dx = Math.floor(rnd() * 3) - 1, dy = Math.floor(rnd() * 3) - 1;
    const id = rnd() < 0.18 ? pick(['bench', 'statue', 'torch', 'flag', 'topiary', 'picnic', 'bin'], rnd) : pick(plan.trees, rnd);
    if (!S.path[(y + dy) * N + x + dx]) scn(id, x + dx, y + dy);
  }
  // a hedge of trees around the park, away from the paths
  for (let k = 0; k < 260; k++) {
    const x = cx - half - 6 + Math.floor(rnd() * (half * 2 + 12)), y = top - 6 + Math.floor(rnd() * (N - top));
    if (x < 1 || x >= N - 1 || y < 1 || y >= N - 1) continue;
    scn(pick(plan.trees.slice(0, 3), rnd), x, y);
  }
  // park railway or flume extras are built by their own scenes; see record.js
  return { steps, coasters };
}

/** Make the park run: open it, staff it and let the clock run until it is full of people. */
export function openPark(seconds, cfg = {}) {
  for (const id in S.objs) {
    const o = S.objs[id];
    if (o.kind === 'coaster') { o.capacity = coasterCap(o); o.open = !!(o.closed && o.sim && o.sim.ok); }
  }
  S.staff = { clean: 3, mech: 1, fun: 3 };
  S.open = true; S.fee = cfg.fee ?? 4; S.rating = cfg.rating ?? 850; S.demo = true;
  S.wx = { kind: cfg.wx || 'sun', t: 9999 }; S.evNext = 1e9;
  S.speed = 1;
  for (let i = 0; i < seconds * 10; i++) tick(0.1);
}

/** Do one build step (see buildPark) on the live park. */
export function doStep(st) {
  const k = st[0];
  if (k === 'p') return placePath(st[1], st[2]);
  if (k === 'r') return placeRide(st[1], st[2], st[3], st[4]);
  if (k === 's') return placeStall(st[1], st[2], st[3]);
  if (k === 'n') return placeScenery(SCN[st[1]], st[2], st[3]);
  if (k === 'c') return placeDesign(DESIGNS[st[1]], st[2], st[3], st[4]);
  return { ok: false };
}
export { startCoaster, addPiece, objTiles };
