// The daily park: every UTC day the same start for every player (a map, money, what can be built and a
// twist), six months to run it, and what the park is worth at the end is the score.
// Never touches the DOM, so it runs in Node too.
import { SCENARIOS, SCENARIO_ORDER, RIDE_ORDER, STALL_ORDER, START_UNLOCKS, SCENERY_ORDER } from './data.js';
import { S, newGame } from './world.js';

export const DAILY_MONTHS = 6;
const MONTH_S = 60; // seconds of game time in a month (DAY_LEN * MONTH_DAYS)
/** Days since 1 January 1970, counted in UTC: a new daily park starts at 00:00 UTC. */
export const dayNumber = (now = Date.now()) => Math.floor(now / 86400000);
export const dayKey = (n) => new Date(n * 86400000).toISOString().slice(0, 10);

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    // mulberry32: small and good enough to shuffle a few lists the same way everywhere
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function take(r, list, n) {
  const a = list.slice(), out = [];
  while (out.length < n && a.length) out.push(a.splice(Math.floor(r() * a.length), 1)[0]);
  return out;
}
const TRACKED = ['wood', 'mouse', 'spin', 'steel', 'launch', 'aqua', 'flume', 'train'];
const TWISTS = ['none', 'holiday', 'heat', 'fans', 'festival'];

/** Everything about day n's park. The same n gives the same plan on every device. */
export function dailyPlan(n) {
  const r = rng(Math.imul(n, 2654435761) ^ 0x5bd1e995);
  const sc = SCENARIO_ORDER[Math.floor(r() * SCENARIO_ORDER.length)];
  const cash = 8000 + Math.floor(r() * 9) * 1000;
  const rides = take(r, RIDE_ORDER.filter((id) => !START_UNLOCKS.includes(id)), 5);
  const stalls = take(r, STALL_ORDER.filter((id) => !START_UNLOCKS.includes(id)), 3);
  const tracked = take(r, TRACKED, 2);
  const scenery = take(r, SCENERY_ORDER.filter((id) => !START_UNLOCKS.includes(id) && id !== 'snowman'), 7);
  let twist = TWISTS[Math.floor(r() * TWISTS.length)];
  if (twist === 'heat' && SCENARIOS[sc].theme === 'snow') twist = 'holiday';
  return { n, day: dayKey(n), sc, cash, rides, stalls, tracked, scenery, twist };
}

/** Start day n's park in S (mode 'daily'). */
export function startDaily(plan) {
  newGame('daily', plan.sc);
  S.cash = plan.cash;
  S.unlocked = {};
  for (const u of [...START_UNLOCKS, ...plan.rides, ...plan.stalls, ...plan.tracked, ...plan.scenery]) S.unlocked[u] = 1;
  // no goals or tips here: the clock is the goal
  S.goalsDone = true; S.tut = 99;
  S.daily = { n: plan.n, day: plan.day, end: DAILY_MONTHS * MONTH_S, twist: plan.twist, done: false, score: 0 };
  if (plan.twist !== 'none') {
    // the twist lasts the whole run, and nothing else happens meanwhile
    S.event = { id: plan.twist, left: DAILY_MONTHS * MONTH_S + 30 };
    if (plan.twist === 'heat') S.wx = { kind: 'sun', t: DAILY_MONTHS * MONTH_S + 30 };
  }
  S.evNext = 1e9;
  return S;
}
