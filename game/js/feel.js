// How building feels: a light buzz in the hand, a small bump of the picture when something heavy lands, and
// plants that spring up where they are put. Nothing in here changes the park. With "reduce motion" set on the
// device the picture never bumps and nothing springs.

const slow = window.matchMedia('(prefers-reduced-motion: reduce)');
export const calm = () => slow.matches;

// ---------- the buzz ----------
export const hand = { on: true, touch: false };
/** Can this device buzz at all? (Then the settings show a switch for it.) */
export const canBuzz = () => typeof navigator.vibrate === 'function' && navigator.maxTouchPoints > 0;
const BUZZ = { place: 16, path: 7, remove: 12, error: [14, 45, 14], goal: [18, 50, 18, 50, 34], unlock: [12, 40, 22], cash: 9 };
/** The buzz that goes with a sound, only while the game is played by touch. */
export function rumble(name) {
  if (!hand.on || !hand.touch || !BUZZ[name] || !canBuzz()) return;
  try { navigator.vibrate(BUZZ[name]); } catch { /* not allowed here */ }
}

// ---------- the bump ----------
let hit = 0, hitT = 9;
/** Something landed: the picture dips by a few pixels and settles. */
export function bump(px) { if (calm()) return; hit = Math.min(6, px); hitT = 0; }
/** How far the picture is down at this moment, in screen pixels. */
export function dip(dt) {
  if (hitT > 0.5) return 0;
  hitT += dt;
  return hitT > 0.5 ? 0 : Math.sin(hitT * 30) * Math.exp(-hitT * 11) * hit;
}

// ---------- things that spring up ----------
/** A new ride or stall falls the last bit for this long (seconds), then squashes and settles. */
export const FALL = 0.15;
const grown = new Map(); // tile -> when it starts to spring up
/** Scenery put on these tiles one after another springs up in a wave. */
export function sprout(tiles) {
  if (calm()) return;
  const now = performance.now() / 1000;
  tiles.forEach((i, k) => grown.set(i, now + Math.min(k * 0.035, 0.7)));
}
/** The size of the thing on tile i just now: 1 when it is not springing up (and that is nearly always). */
export function grow(i, time) {
  if (!grown.size) return 1;
  const t0 = grown.get(i);
  if (t0 === undefined) return 1;
  const a = time - t0;
  if (a > 0.6) { grown.delete(i); return 1; }
  if (a <= 0) return 0.02;
  return 1 - Math.cos(a * 17) * Math.exp(-a * 8.5);
}
export function stopFeel() { grown.clear(); hitT = 9; }
