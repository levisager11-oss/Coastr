// Start-up, main menu, the game loop, saving, and the Toki hooks.
import { S, newGame, serialize, deserialize, events, parkValue, idx, saveMap, net } from './world.js';
import { tick, initAfterLoad } from './sim.js';
import { render, cam, view, look, isoX, isoY, toScreen, mapThumb } from './render.js';
import {
  ui, initUI, resetUI, buildHUD, refreshHUD, handleEvents, moveCamera, centerOn, toast, dialog, showHelp, updateTestHud, closePanel,
  starsHTML, updateSounds, closeDialog, refreshRoom, openPanel, setPhoto,
} from './ui.js';
import { room, hostRoom, joinRoom, leaveRoom, netTick, shareEvents, setNetHooks, cleanCode, renameMe } from './net.js';
import { SCENARIOS, SCENARIO_ORDER, DAY_LEN, MONTH_DAYS, ALL_STARS } from './data.js';
import { dailyPlan, startDaily, dayNumber, DAILY_MONTHS } from './daily.js';
import { updateFx, clearFx, fxBusy } from './fx.js';
import { t, setLang, detectLang, lang, money, num } from './i18n.js';
import { audio, setMusic, setSfx, sfx, suspend, unlock, setScene } from './audio.js';
import { icon } from './icons.js';
import { logo } from './logo.js';
import { calm, hand, rumble, dip, stopFeel } from './feel.js';
import { buildDemo, runDemo } from './demo.js';

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const menuEl = document.getElementById('menu');
const hudEl = document.getElementById('hud');
const KEY = { settings: 'coastr.settings', progress: 'coastr.progress', daily: 'coastr.daily' };
// Every saved park is its own key starting with SAVE. Older versions kept one park per scenario
// ('coastr.save.career' for the first, 'coastr.save.<scenario>', 'coastr.save.sandbox'); those keys
// are simply parks in the list too, so nothing has to be moved.
const SAVE = 'coastr.save.';
const MAX_PARKS = 8;
const legacyKey = (mode, sc) => SAVE + (mode === 'sandbox' ? 'sandbox' : sc === 'meadows' ? 'career' : sc);
const newKey = () => SAVE + 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
let curKey = null, saveWarned = false;
let playing = false;
// shown inside another page (the game page on Toki)?
let embedded = false;
try { embedded = window.parent !== window; } catch (e) { embedded = true; }
if (embedded) document.documentElement.classList.add('embedded');
const demoUi = { ghost: null, sel: null, editing: 0, follow: 0, photo: true }; // (as in photo mode: no badges)

// ---------- storage ----------
function store(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; } }
function load(key) { try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
const settings = Object.assign({ lang: detectLang(), music: true, sfx: true, night: true, name: '' }, load(KEY.settings) || {});
function saveSettings() { store(KEY.settings, { lang, music: audio.music, sfx: audio.sfx, night: look.night, buzz: hand.on, name: settings.name }); }
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function saveGame(show) {
  if (!playing || !curKey) return;
  const d = serialize();
  d.at = Date.now();
  const ok = store(curKey, d);
  parkCache = null;
  if (show || (!ok && !saveWarned)) toast(t(ok ? 'saved' : 'save_fail'), ok ? 'good' : 'bad');
  if (!ok) saveWarned = true;
}

// ---------- the list of saved parks ----------
let parkCache = null;
/** All saved parks, the one played most recently first: [{ key, d }]. */
function parks() {
  if (parkCache) return parkCache;
  const out = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(SAVE)) continue;
      const d = load(k);
      if (d && d.h && d.objs) out.push({ key: k, d });
    }
  } catch (e) { /* no storage: no parks */ }
  out.sort((a, b) => (b.d.at || 0) - (a.d.at || 0));
  return (parkCache = out);
}
const scOf = (d) => (SCENARIOS[d.sc] ? d.sc : 'meadows');
const nameOf = (d) => d.name || t('sc_' + scOf(d));
const parksOf = (mode, sc) => parks().filter((p) => p.d.mode === mode && (!sc || scOf(p.d) === sc));
function lastPark() {
  const all = parks(), l = progress.last;
  if (!l) return all[0] || null;
  const key = l.key || legacyKey(l.mode, l.sc);
  return all.find((p) => p.key === key) || all[0] || null;
}
function dateOf(time) {
  const day = Math.floor((time || 0) / DAY_LEN), m = Math.floor(day / MONTH_DAYS);
  return t('date', (day % MONTH_DAYS) + 1, t('months')[(m + 2) % 12], Math.floor((m + 2) / 12) + 1);
}
const parkThumbs = new Map();
function parkThumb(p) {
  const c0 = parkThumbs.get(p.key);
  if (c0 && c0.at === p.d.at) return c0.c;
  const c = document.createElement('canvas');
  c.width = 168; c.height = 104;
  const g = c.getContext('2d');
  g.scale(2, 2);
  try { mapThumb(g, saveMap(p.d), 84, 52); } catch (e) { /* an odd save: leave the picture empty */ }
  parkThumbs.set(p.key, { at: p.d.at, c });
  return c;
}
/** Ask for a park name. Resolves to the new name, or null when cancelled. */
const askName = (cur) => askText(t('park_name'), t('park_name_q'), cur, 24);
/** Ask for a line of text in a dialog. Resolves to it (trimmed), or null when cancelled. */
async function askText(title, q, cur, max, cls = '', okLabel = t('ok')) {
  const p = dialog(`<h2>${esc(title)}</h2><p>${esc(q)}</p>
    <input class="name-in ${cls}" type="text" maxlength="${max}" value="${esc(cur)}" autocomplete="off" spellcheck="false" enterkeyhint="done">`,
  [{ label: t('b_cancel'), value: 0 }, { label: okLabel, cls: 'yellow', value: 1 }]);
  const inp = document.querySelector('#modal .name-in');
  if (inp) {
    inp.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== 'Escape') return;
      e.preventDefault();
      const b = document.querySelector(`#modal [data-i="${e.key === 'Enter' ? 1 : 0}"]`);
      if (b) b.click();
    });
    setTimeout(() => { try { inp.focus(); inp.select(); } catch (e) { /* ignore */ } }, 30);
  }
  const a = await p;
  return a === 1 && inp ? inp.value.replace(/\s+/g, ' ').trim().slice(0, max) : null;
}
function parksFull() {
  if (parks().length < MAX_PARKS) return false;
  dialog(`<h2>${esc(t('m_parks'))}</h2><p>${esc(t('parks_full', MAX_PARKS))}</p>`,
    [{ label: t('b_cancel'), value: 0 }, { label: t('m_parks'), cls: 'yellow', value: 1 }])
    .then((a) => { if (a === 1) { menuView = 'parks'; buildMenu(); } });
  return true;
}
function newPark(mode, sc) { if (!parksFull()) startGame(mode, true, sc); }
async function renamePark(key) {
  const d = load(key);
  if (!d) return;
  const v = await askName(nameOf(d));
  if (v === null) return;
  d.name = v === t('sc_' + scOf(d)) ? '' : v;
  store(key, d); parkCache = null;
}
function copyPark(key) {
  if (parksFull()) return;
  const d = load(key);
  if (!d) return;
  d.name = t('park_copy_name', nameOf(d)).slice(0, 30);
  d.at = Date.now();
  d.sentValue = 0; d.sentGuests = 0; d.sentCh = 0; d.sentE = 0;
  // (the menu has no toasts: the new park simply shows up at the top of the list)
  if (!store(newKey(), d)) dialog(`<p>${esc(t('save_fail'))}</p>`, [{ label: t('ok'), cls: 'yellow', value: 1 }]);
  parkCache = null;
}
async function deletePark(key) {
  const d = load(key);
  if (!d) return;
  const a = await dialog(`<h2>${esc(t('park_delete'))}</h2><p>${esc(t('park_del_q', nameOf(d)))}</p>`,
    [{ label: t('b_cancel'), value: 0 }, { label: t('park_delete'), cls: 'red', value: 1 }]);
  if (a !== 1) return;
  noteStars(); // keep the stars this park earned
  try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
  parkCache = null; parkThumbs.delete(key);
}
// Stars earned in each scenario. Kept apart from the saved parks, so starting a park again does not lose them.
const progress = Object.assign({ stars: {}, last: null, sent: {} }, load(KEY.progress) || {});
function starsOf(sc) {
  let n = progress.stars[sc] || 0;
  for (const { d } of parksOf('career', sc)) n = Math.max(n, SCENARIOS[sc].stars.filter((k) => (d.goal || 0) >= k).length);
  return n;
}
const totalStars = () => SCENARIO_ORDER.reduce((a, sc) => a + starsOf(sc), 0);
function noteStars() {
  let changed = false;
  for (const sc of SCENARIO_ORDER) { const n = starsOf(sc); if (n !== (progress.stars[sc] || 0)) { progress.stars[sc] = n; changed = true; } }
  const total = totalStars();
  for (const [id, need] of [['star-1', 1], ['stars-6', 6], ['stars-12', 12], ['stars-24', ALL_STARS]]) {
    if (total >= need && !progress.sent[id]) { progress.sent[id] = 1; changed = true; achievement(id); }
  }
  // a star in every park
  if (!progress.sent.traveller && SCENARIO_ORDER.every((sc) => starsOf(sc) > 0)) { progress.sent.traveller = 1; changed = true; achievement('traveller'); }
  if (changed) store(KEY.progress, progress);
}

// ---------- Toki ----------
function sendScores() {
  if (!playing || S.sandbox || !window.toki) return;
  try {
    // (a daily park sends its own score when it ends, and only the coaster list from here)
    if (S.mode !== 'daily') {
      const v = parkValue();
      if (v > (S.sentValue || 0)) { window.toki.score(v); S.sentValue = v; }
      if (S.peakGuests > (S.sentGuests || 0)) { window.toki.score(S.peakGuests, 'guests'); S.sentGuests = S.peakGuests; }
      const won = S.ch ? S.ch.total | 0 : 0;
      if (won > (S.sentCh || 0)) { window.toki.score(won, 'challenges'); S.sentCh = won; }
    }
    // the most exciting coaster: its excitement times 100
    const e = Math.round((S.att ? S.att.best : 0) * 100);
    if (e > (S.sentE || 0)) { window.toki.score(e, 'coaster'); S.sentE = e; }
  } catch (e) { /* scores are a bonus; never break the game over them */ }
}
/** A moment for the game's stats page on Toki (counted once per player and day). */
function stat(name) {
  try { if (name && window.toki && window.toki.event) window.toki.event(name); } catch (e) { /* stats are a bonus */ }
}
function achievement(id) {
  try { if (window.toki && window.toki.achievement) window.toki.achievement(id); } catch (e) { /* ignore */ }
}

// ---------- speed ----------
// If frames take too long (a weak phone, a huge park) the picture is drawn a little less sharp and
// with fewer small details, step by step, and goes back up when there is time to spare.
// It steps down as soon as more than about one frame in four is late (on a 60 Hz screen a late
// frame takes 33 ms), and only tries a better step after a long smooth spell. A better step that
// turns out too slow makes the next try wait twice as long, so it does not keep stuttering.
const Q_SCALE = [1, 0.8, 0.65, 0.55];
let avgMs = 16, slowT = 0, fastT = 0, holdT = 0, warmT = 3, sinceUp = 99, backoff = 20;
function tuneQuality(sec) {
  if (!look.auto) return;
  if (warmT > 0) { warmT -= sec; return; }
  avgMs += (Math.min(100, sec * 1000) - avgMs) * 0.05;
  holdT -= sec; sinceUp += sec;
  if (avgMs > 21) { slowT += sec; fastT = 0; } else if (avgMs < 17.5) { fastT += sec; slowT = 0; } else { slowT = 0; fastT = 0; }
  if (slowT > 2 && look.q < 3) {
    look.q++; slowT = 0;
    if (sinceUp < 8) backoff = Math.min(300, backoff * 2);
    holdT = backoff; resize();
  } else if (fastT > 8 && look.q > 0 && holdT <= 0) { look.q--; fastT = 0; sinceUp = 0; resize(); }
}

// ---------- screen ----------
function resize() {
  const w = window.innerWidth, h = window.innerHeight, dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2) * Q_SCALE[look.q]);
  if (!w || !h) return;
  if (w !== view.w || h !== view.h) wake();
  view.w = w; view.h = h; view.dpr = dpr;
  const cw = Math.round(w * dpr), ch = Math.round(h * dpr);
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  if (!playing && menuEl.firstChild && (h < 420) !== menuSmall) buildMenu();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);

// ---------- menu ----------
let menuSmall = false;
let menuView = 'main';
// free building: a coaster as a white drawing on blue paper
const BLUEPRINT = '<svg viewBox="0 0 120 90" fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round"><g stroke-width="1.2" opacity=".6"><path d="M14 70V60M26 70V44M38 70V29M50 70V41M62 70V62M76 70V62M94 70V60M106 70V60"/><path d="M8 70H112M8 78H112M8 75v6M112 75v6"/></g><path d="M8 60C24 60 27 24 40 24S54 62 68 62C92 62 98 24 82 24S72 62 96 60H112" stroke-width="3"/><path d="M29.5 32.5C33 24 36 19.5 40 19.5S46 23 49.5 30" stroke="#ffcf4a" stroke-width="6" stroke-linecap="butt" stroke-dasharray="6.5 1.6"/></svg>';
/** A map as a poster: its picture (tools/pictures.mjs paints them with the game itself), its name and the stars won there. */
function poster(sc, attr, locked = 0, stars = true) {
  return `<button class="po${locked ? ' locked' : ''}" ${attr}><i><img src="posters/${sc}.webp" alt="" width="480" height="360" draggable="false">${locked ? `<em aria-label="${t('sc_need', locked)}">${icon('lock')}${locked}${icon('star')}</em>` : ''}</i>
    <b>${t('sc_' + sc)}</b>${stars ? `<span>${t('scd_' + sc)}</span><em class="stars">${starsHTML(starsOf(sc))}</em>` : ''}</button>`;
}
function buildMenu() {
  menuSmall = view.h < 420;
  parkCache = null; // Toki may have brought back saves from the player's account since the last look
  if (menuView === 'parks') { buildParks(); return; }
  if (menuView === 'shared') { buildShared(); return; }
  const total = totalStars(), lp = lastPark(), all = parks(), sand = !!lp && lp.d.mode === 'sandbox';
  const posters = SCENARIO_ORDER.map((sc) => poster(sc, `data-m="sc:${sc}"`, total < SCENARIOS[sc].need ? SCENARIOS[sc].need : 0)).join('')
    + `<button class="po sand" data-m="sandbox"><i>${BLUEPRINT}</i><b>${t('m_sandbox')}</b><span>${t('m_sandbox_desc')}</span></button>`;
  // the big ticket: back into the park played last, or, for a new player, into the first one with its guided start
  const go = lp
    ? `<button class="tk" data-m="continue"><i><img src="posters/${scOf(lp.d)}.webp" alt="" draggable="false"></i><div><b>${t('m_continue')}</b><span>${esc(nameOf(lp.d))}${sand ? ' · ' + t('m_sandbox') : ''}</span>${sand ? '' : `<em class="stars">${starsHTML(starsOf(scOf(lp.d)))}</em>`}</div></button>`
    : `<button class="tk" data-m="sc:meadows"><i><img src="posters/meadows.webp" alt="" draggable="false"></i><div><b>${t('m_start')}</b><span>${t('m_start_desc')}</span></div></button>`;
  const n = dayNumber(), plan = dailyPlan(n), best = dailyBest(), day = new Date(n * 86400000);
  const daily = `<button class="tk day" data-m="daily"><i><u>${t('months')[day.getUTCMonth()].slice(0, 3)}</u><s>${day.getUTCDate()}</s></i><div><b>${t('m_daily')}</b>
    <span>${esc(t('sc_' + plan.sc))} · ${esc(best ? t('m_daily_best', money(best)) : t('m_daily_desc'))}</span></div></button>`;
  const round = (m, ic, label, off) => `<button class="btn icon${off ? ' off' : ''}" data-m="${m}" aria-label="${esc(label)}" title="${esc(label)}">${icon(ic)}</button>`;
  menuEl.innerHTML = `<div class="m-card m-main"><div class="m-head">${logo(calm())}<div class="tag">${t('tagline')}</div></div>
    ${embedded && view.h < 420 && view.w < 560 ? `<div class="tip">${t('tip_fullscreen')}</div>` : ''}
    <div class="m-side"><div class="m-tks"><div class="tk-w">${go}</div><div class="tk-w">${daily}</div></div></div>
    <div class="m-posters">${posters}</div>
    <div class="m-row m-foot">${all.length ? `<button class="btn yellow" data-m="parks">${icon('folder')}${t('m_parks')}<small>${all.length}/${MAX_PARKS}</small></button>` : ''}
      <button class="btn blue" data-m="join">${icon('people')}<span class="lg">${t('mp_join')}</span><span class="sh">${t('mp_join_short')}</span></button>${canBrowse() ? `<button class="btn green" data-m="shared">${icon('world')}${t('m_shared')}</button>` : ''}
      <button class="btn" data-m="lang" aria-label="${t('lang_name')}">${icon('globe')}<span class="lg">${t('lang_name')}</span><span class="sh">${lang.toUpperCase()}</span></button>
      <span class="m-ic">${round('help', 'help', t('m_help'))}${round('music', 'music', t('s_music') + ': ' + t(audio.music ? 'on' : 'off'), !audio.music)}${round('sfx', 'sound', t('s_sfx') + ': ' + t(audio.sfx ? 'on' : 'off'), !audio.sfx)}</span>
    </div></div>`;
}
/** The list of saved parks: play, rename, copy or delete each one. */
function buildParks() {
  const all = parks();
  const rows = all.map((p, n) => {
    const d = p.d, sand = d.mode === 'sandbox', sc = scOf(d);
    const stars = sand ? '' : `<em class="stars">${starsHTML(SCENARIOS[sc].stars.filter((k) => (d.goal || 0) >= k).length)}</em>`;
    const line1 = (d.name ? t('sc_' + sc) + ' · ' : '') + t(sand ? 'm_sandbox' : 'm_career');
    // the facts may wrap onto a second line on narrow screens, but never in the middle of one
    const nb = (x) => `<i>${esc(x).replace(/ /g, '&nbsp;')}</i>`;
    const facts = [nb(dateOf(d.time)), `<i>${icon('guest')}${num(d.guestCount || 0)}</i>`, ...(sand ? [] : [nb(money(Math.floor(d.cash || 0)))])];
    return `<div class="m-park"><button class="m-pk" data-m="play:${n}"><i data-pt="${n}"></i><div><b>${esc(nameOf(d))}</b>
      <span class="l1"><em>${esc(line1)}</em>${stars}</span><span class="l2">${facts.join(' · ')}</span></div></button>
      <div class="m-pa"><button class="btn icon flat" data-m="ren:${n}" aria-label="${esc(t('park_rename'))}" title="${esc(t('park_rename'))}">${icon('pen')}</button>
      <button class="btn icon flat" data-m="cp:${n}" aria-label="${esc(t('park_copy'))}" title="${esc(t('park_copy'))}">${icon('copy')}</button>
      <button class="btn icon flat del" data-m="del:${n}" aria-label="${esc(t('park_delete'))}" title="${esc(t('park_delete'))}">${icon('trash')}</button></div></div>`;
  }).join('');
  menuEl.innerHTML = `<div class="m-card m-parks"><div class="m-ph"><button class="btn icon" data-m="back" aria-label="${esc(t('b_back'))}">${icon('back')}</button>
    <h2>${t('m_parks')}</h2><span>${t('m_parks_n', all.length, MAX_PARKS)}</span></div>
    <div class="m-plist">${rows || `<p class="m-none">${esc(t('parks_none'))}</p>`}</div>
    <div class="m-row m-import"><button class="btn" data-m="import">${icon('load')}${esc(t('import_park'))}</button></div></div>`;
  for (const el of menuEl.querySelectorAll('[data-pt]')) { const p = all[+el.dataset.pt]; if (p) el.appendChild(parkThumb(p)); }
}
// ---------- sharing a park as a code ----------
// A park is its save, packed small and written as letters and digits: easy to copy into a message.
// A park loaded from a code is always a sandbox park, so it brings no scores, stars or achievements.
const CODE = 'COASTR1';
function b64(bytes) {
  let str = '';
  for (let i = 0; i < bytes.length; i += 0x8000) str += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64(str) {
  const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/')), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function pipe(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}
async function parkCode(d) {
  const raw = new TextEncoder().encode(JSON.stringify(d));
  try {
    if (typeof CompressionStream !== 'undefined') return CODE + 'z' + b64(await pipe(raw, new CompressionStream('deflate-raw')));
  } catch (e) { /* an old browser: the code is longer, but works the same */ }
  return CODE + 'j' + b64(raw);
}
async function readCode(text) {
  const str = String(text || '').replace(/\s+/g, ''), i = str.indexOf(CODE);
  if (i < 0) return null;
  try {
    const kind = str[i + CODE.length], bytes = unb64(str.slice(i + CODE.length + 1).replace(/[^A-Za-z0-9_-]/g, ''));
    const raw = kind === 'z' ? await pipe(bytes, new DecompressionStream('deflate-raw')) : bytes;
    const d = JSON.parse(new TextDecoder().decode(raw));
    return d && d.v === 2 && typeof d.h === 'string' && typeof d.path === 'string' && Array.isArray(d.objs) ? d : null;
  } catch (e) { return null; }
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* not allowed here: try the old way */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (e) { return false; }
}
/** Show the park being played as a code to copy. */
async function sharePark() {
  if (!playing) return;
  const d = serialize();
  // what goes out is the park itself, not this player's scores and achievements
  d.at = Date.now(); d.sentValue = 0; d.sentGuests = 0; d.sentCh = 0; d.sentE = 0; d.ach = {}; d.daily = null;
  if (!d.name) d.name = t('sc_' + S.sc);
  const code = await parkCode(d);
  const p = dialog(`<h2>${esc(t('share_park'))}</h2><p>${esc(t('share_how'))}</p><textarea class="code-box" readonly rows="4" spellcheck="false">${esc(code)}</textarea>`,
    [{ label: t('close'), value: 0 }, { label: t('b_copy'), cls: 'yellow', value: 1 }]);
  const ta = document.querySelector('#modal .code-box');
  if (ta) ta.addEventListener('focus', () => ta.select());
  if ((await p) !== 1) return;
  const ok = await copyText(code);
  if (ok) toast(t('share_copied'), 'good');
  else dialog(`<p>${esc(t('share_copy_fail'))}</p><textarea class="code-box" readonly rows="4" spellcheck="false">${esc(code)}</textarea>`, [{ label: t('ok'), cls: 'yellow', value: 1 }]);
}
/** Ask for a park code and add that park to the list as a sandbox park. */
async function importPark() {
  if (parksFull()) return;
  const p = dialog(`<h2>${esc(t('import_park'))}</h2><p>${esc(t('import_q'))}</p><textarea class="code-box" rows="4" spellcheck="false" autocomplete="off" placeholder="${CODE}…"></textarea>`,
    [{ label: t('b_cancel'), value: 0 }, { label: t('b_load'), cls: 'yellow', value: 1 }]);
  const ta = document.querySelector('#modal .code-box');
  if (ta) setTimeout(() => { try { ta.focus(); } catch (e) { /* ignore */ } }, 30);
  if ((await p) !== 1) return;
  const d = await readCode(ta ? ta.value : '');
  if (!d) { dialog(`<p>${esc(t('import_bad'))}</p>`, [{ label: t('ok'), cls: 'yellow', value: 1 }]); return; }
  d.mode = 'sandbox'; d.at = Date.now(); d.tut = 99;
  d.name = t('import_name', String(d.name || t('sc_' + scOf(d))).slice(0, 20));
  d.cash = 0; d.loan = 0; d.ach = {}; d.sentValue = 0; d.sentGuests = 0; d.sentCh = 0; d.sentE = 0; d.daily = null;
  delete d.ch;
  if (!store(newKey(), d)) dialog(`<p>${esc(t('save_fail'))}</p>`, [{ label: t('ok'), cls: 'yellow', value: 1 }]);
  parkCache = null; menuView = 'parks'; buildMenu();
}
/** The picture on screen as a file to keep, with the park's name in the corner. */
function snapPicture() {
  const c = document.createElement('canvas');
  c.width = canvas.width; c.height = canvas.height;
  const g = c.getContext('2d'), k = canvas.width / Math.max(1, view.w);
  g.drawImage(canvas, 0, 0);
  const label = 'Coastr · ' + (S.name || t('sc_' + S.sc));
  g.font = `800 ${13 * k}px ui-rounded, "Segoe UI", system-ui, sans-serif`;
  const tw = g.measureText(label).width;
  g.fillStyle = 'rgba(43,45,66,0.7)';
  g.beginPath(); g.roundRect(10 * k, c.height - 36 * k, tw + 22 * k, 26 * k, 13 * k); g.fill();
  g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(label, 21 * k, c.height - 22.5 * k);
  c.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    let file = null, canShare = false;
    try { file = new File([blob], 'coastr-park.png', { type: 'image/png' }); canShare = !!(navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) { canShare = false; }
    dialog(`<h2>${esc(t('photo_title'))}</h2><img class="shot" src="${url}" alt=""><p class="small">${esc(t('photo_hint'))}</p>`,
      [{ label: t('close'), value: 0 }, ...(canShare ? [{ label: t('b_share'), value: 2 }] : []), { label: t('photo_save'), cls: 'yellow', value: 1 }]).then(async (a) => {
      if (a === 1) { const l = document.createElement('a'); l.href = url; l.download = 'coastr-park.png'; document.body.appendChild(l); l.click(); l.remove(); }
      else if (a === 2) { try { await navigator.share({ files: [file], title: 'Coastr' }); } catch (e) { /* cancelled */ } }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    });
  }, 'image/png');
}

/** Ask which map a new sandbox park should use. */
function pickMap() {
  return dialog(`<h2>${t('m_sandbox')}</h2><p>${t('sandbox_map')}</p><div class="m-posters">${SCENARIO_ORDER.map((sc) => poster(sc, `data-v="${sc}"`, 0, false)).join('')}</div>`, [{ label: t('b_cancel'), value: null }], 'maps');
}
menuEl.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-m]');
  if (!b) return;
  unlock(); sfx('click');
  const m = b.dataset.m, colon = m.indexOf(':'), act = colon < 0 ? m : m.slice(0, colon), arg = m.slice(colon + 1);
  if (act === 'help') showHelp();
  else if (act === 'lang') hooks.lang();
  else if (act === 'music') { hooks.music(); buildMenu(); }
  else if (act === 'sfx') { hooks.sfx(); buildMenu(); }
  else if (act === 'join') joinFriend();
  else if (act === 'continue') { const p = lastPark(); if (p) startGame(p.d.mode, false, scOf(p.d), p.key); }
  else if (act === 'parks') { menuView = 'parks'; buildMenu(); menuEl.scrollTop = 0; }
  else if (act === 'daily') openDaily();
  else if (act === 'shared') { menuView = 'shared'; crItems = []; crNext = null; crErr = ''; buildMenu(); menuEl.scrollTop = 0; loadCreations(false); }
  else if (act === 'crtab') { if (arg !== crList) { crList = arg; crItems = []; crNext = null; crErr = ''; buildMenu(); loadCreations(false); } }
  else if (act === 'crmore') loadCreations(true);
  else if (act === 'cr') { const it = crItems[+arg]; if (it) creationDialog(it); }
  else if (act === 'back') { menuView = 'main'; buildMenu(); }
  else if (act === 'import') importPark();
  else if (act === 'play' || act === 'ren' || act === 'cp' || act === 'del') {
    const p = parks()[+arg];
    if (!p) return;
    if (act === 'play') { startGame(p.d.mode, false, scOf(p.d), p.key); return; }
    if (act === 'ren') await renamePark(p.key);
    else if (act === 'cp') copyPark(p.key);
    else await deletePark(p.key);
    if (!playing) buildMenu();
  } else if (act === 'sandbox') {
    const mine = parksOf('sandbox');
    if (mine.length) {
      const a = await dialog(`<h2>${t('m_sandbox')}</h2><p>${esc(t('sc_have', nameOf(mine[0].d)))}</p>`,
        [{ label: t('b_cancel'), value: 0 }, { label: t('park_new'), value: 2 }, { label: t('m_continue_short'), cls: 'yellow', value: 1 }]);
      if (a === 1) { startGame('sandbox', false, scOf(mine[0].d), mine[0].key); return; }
      if (a !== 2) return;
    }
    if (parks().length >= MAX_PARKS) { parksFull(); return; }
    const sc = await pickMap();
    if (sc) newPark('sandbox', sc);
  } else if (act === 'sc') {
    const sc = arg, SC = SCENARIOS[sc];
    if (!SC) return;
    if (totalStars() < SC.need) {
      dialog(`<h2>${t('sc_' + sc)}</h2><p>${t('sc_locked', SC.need, totalStars())}</p>`, [{ label: t('ok'), cls: 'yellow', value: 1 }]);
      return;
    }
    const mine = parksOf('career', sc);
    if (mine.length) {
      const a = await dialog(`<h2>${t('sc_' + sc)}</h2><p>${t('scd_' + sc)}</p><p>${esc(t('sc_have', nameOf(mine[0].d)))}</p>`,
        [{ label: t('b_cancel'), value: 0 }, { label: t('park_new'), value: 2 }, { label: t('m_continue_short'), cls: 'yellow', value: 1 }]);
      if (a === 1) startGame('career', false, sc, mine[0].key);
      else if (a === 2) newPark('career', sc);
    } else newPark('career', sc);
  }
});

/** Start or continue a park. sc = scenario id (the map); the first one is the original career.
 *  key = the saved park to load; without it the latest park of that mode and map is continued.
 *  A fresh park always gets a new slot, and so does a save that will not load (it is kept as it is). */
function startGame(mode, fresh, sc = 'meadows', key = null, data = null) {
  if (!fresh && !key && !data) { const p = parksOf(mode, sc)[0]; key = p ? p.key : null; }
  // data: a park handed over whole (a friend's park when joining them); key is then where our copy goes, or null for none
  const saved = data || (!fresh && key ? load(key) : null);
  let ok = false;
  if (saved) {
    try { deserialize(saved); ok = true; } catch (e) { ok = false; }
  }
  if (!ok && !data) { newGame(mode, sc); key = newKey(); }
  else if (!ok) { newGame(mode, sc); key = null; } // a friend's park that will not load: never write over our copy
  curKey = key; saveWarned = false;
  initAfterLoad();
  S.speed = 1;
  // (nothing that happened while loading is announced, except that staff were hired for an older park)
  const hired = events.filter((e) => e.type === 'staffnew');
  events.length = 0; events.push(...hired);
  clearFx(); stopFeel();
  playing = true;
  canvas.classList.remove('wait');
  menuEl.hidden = true; hudEl.hidden = false;
  resetUI();
  cam.zoom = view.w < 600 ? 0.8 : 1;
  centerOn(S.ent.x + 0.5, S.ent.y - 6, S.h[idx(S.ent.x, S.ent.y - 6)] || 2);
  if (key && key !== KEY.daily) { progress.last = { key, mode: S.mode, sc: S.sc }; store(KEY.progress, progress); }
  saveGame(false);
  if (mode === 'career' && fresh) stat('park-new');
  if (mode === 'career' && SCENARIO_ORDER.indexOf(S.sc) >= 4) stat('new-scenario');
  if (S.daily && !S.daily.done) {
    // what today's park is about, once more, in the corner
    toast(S.daily.twist === 'none' ? t('daily_twist_none') : t('daily_twist', t('evn_' + S.daily.twist)), 'good');
  }
}
function toMenu() {
  setPhoto(false);
  if (net.on) { leaveRoom(); tokiRoom(null); refreshRoom(); }
  saveGame(false); sendScores(); noteStars();
  playing = false; curKey = null; menuView = 'main';
  hudEl.hidden = true; menuEl.hidden = false;
  closePanel();
  clearFx(); stopFeel();
  showDemo();
  buildMenu();
}
function demoView() { cam.zoom = view.w < 600 ? 0.75 : 1.05; centerOn(S.ent.x, S.ent.y - 12, 2); }
// The park behind the menu is built by the frame loop a slice at a time (growDemo), so the menu is on screen and
// answers taps at once; the park fades in when it is ready. demoState: 0 = to be built, 1 = filling up, 2 = ready.
let demoState = 0;
function showDemo() { demoState = 0; canvas.classList.add('wait'); }
function growDemo() {
  const end = performance.now() + 24;
  if (demoState === 0) { buildDemo(false); demoView(); demoState = 1; if (performance.now() >= end) return; }
  if (!runDemo(end - performance.now())) return;
  events.length = 0;
  demoState = 2;
  canvas.classList.remove('wait');
}

// ---------- the daily park ----------
// Every UTC day one park for everyone (daily.js). It is kept under its own key, apart from "Your parks".
function dailyBest() {
  const D = progress.daily;
  return D && D.n === dayNumber() ? D.best || 0 : 0;
}
async function openDaily() {
  const n = dayNumber(), plan = dailyPlan(n), saved = load(KEY.daily);
  if (saved && saved.daily && saved.daily.n === n && !saved.daily.done) { startGame('daily', false, scOf(saved), KEY.daily); return; }
  const best = dailyBest();
  const twist = plan.twist === 'none' ? t('daily_twist_none') : t('daily_twist', t('evn_' + plan.twist));
  const a = await dialog(`<h2>${esc(t('m_daily'))}</h2><p>${esc(t('daily_intro', t('sc_' + plan.sc), money(plan.cash), DAILY_MONTHS))}</p><p><b>${esc(twist)}</b></p>
    ${best ? `<p>${esc(t('daily_best', money(best)))}</p>` : ''}`,
  [{ label: t('b_cancel'), value: 0 }, { label: t('daily_go'), cls: 'yellow', value: 1 }]);
  if (a === 1) newDaily(plan);
}
/** Start the daily park afresh (a run that was going is replaced). */
function newDaily(plan) {
  if (net.on) return;
  if (playing) { saveGame(false); playing = false; }
  startDaily(plan);
  const d = serialize();
  d.at = Date.now();
  startGame('daily', false, plan.sc, KEY.daily, d);
  stat('daily-start');
}
/** The daily park's months are over: keep the best of the day, send it to Toki's daily list. */
function dailyEnd(score) {
  const D = S.daily;
  if (!D) return;
  const today = D.n === dayNumber(), prev = dailyBest();
  if (today && score > prev) { progress.daily = { n: D.n, best: score }; store(KEY.progress, progress); }
  try { if (today && window.toki && window.toki.score) window.toki.score(score, 'daily'); } catch (e) { /* a bonus */ }
  if (!S.ach['daily-done']) { S.ach['daily-done'] = 1; achievement('daily-done'); }
  stat('daily-done');
  sendScores();
  S.speed = 0; saveGame(false);
  dialog(`<h2>${esc(t('daily_end_title'))}</h2><p>${esc(t('daily_end', money(score)))}</p>
    <p><b>${esc(today && score > prev ? t('daily_best_new') : t('daily_best', money(Math.max(prev, score))))}</b></p>`,
  [{ label: t('s_menu'), value: 0 }, { label: t('close'), value: 2 }, { label: t('daily_again'), cls: 'yellow', value: 1 }])
    .then((a) => { if (!playing || !S.daily) return; if (a === 1) newDaily(dailyPlan(dayNumber())); else if (a === 0) toMenu(); });
}

// ---------- parks by players (Toki creations) ----------
// A park is published as its park code with a picture of the view. Opening one makes a sandbox park of
// it in a new slot (like a park code), so it brings no stars, scores or achievements.
const CR_ERRORS = ['login', 'off', 'too_big', 'limit', 'name', 'gone', 'busy', 'error', 'not_in_toki'];
const crText = (e) => t('cr_e_' + (e && CR_ERRORS.includes(e.code) ? e.code : 'error'));
function crError(e) { dialog(`<p>${esc(crText(e))}</p>`, [{ label: t('ok'), cls: 'yellow', value: 1 }]); }
function canBrowse() {
  const st = window.toki && window.toki.shareState;
  return embedded && !!window.toki && typeof window.toki.creations === 'function' && (st === 'ready' || st === 'login');
}
let crList = 'new', crItems = [], crNext = null, crBusy = false, crErr = '';
async function loadCreations(more) {
  if (crBusy || !window.toki || !window.toki.creations) return;
  crBusy = true; crErr = '';
  if (menuView === 'shared') buildMenu();
  const list = crList;
  try {
    const r = await window.toki.creations({ list, after: more ? crNext : null, limit: 12 });
    if (list !== crList) return;
    crItems = more ? [...crItems, ...(r.items || [])] : r.items || [];
    crNext = r.next || null;
  } catch (e) { crErr = crText(e); }
  finally { crBusy = false; }
  if (menuView === 'shared' && !playing) buildMenu();
}
function buildShared() {
  const tabs = [['new', 'cr_new'], ['friends', 'cr_friends'], ['mine', 'cr_mine']]
    .map(([id, k]) => `<button data-m="crtab:${id}" class="${id === crList ? 'on' : ''}">${esc(t(k))}</button>`).join('');
  const cards = crItems.map((it, i) => `<button class="cr-item" data-m="cr:${i}"><i>${it.picture ? `<img src="${esc(it.picture)}" alt="" loading="lazy">` : ''}</i>
    <b>${esc(it.name || '')}</b><span>${esc(t('cr_by', it.by || '?'))}</span></button>`).join('');
  const note = crErr ? `<p class="m-none">${esc(crErr)}</p>` : crBusy && !crItems.length ? `<p class="m-none">${esc(t('cr_loading'))}</p>`
    : !crItems.length ? `<p class="m-none">${esc(t('cr_none'))}</p>` : '';
  menuEl.innerHTML = `<div class="m-card m-parks m-shared"><div class="m-ph"><button class="btn icon" data-m="back" aria-label="${esc(t('b_back'))}">${icon('back')}</button>
    <h2>${esc(t('cr_title'))}</h2></div><div class="tabs cr-tabs">${tabs}</div>${note}<div class="cr-grid">${cards}</div>
    ${crNext && !crErr ? `<div class="m-row"><button class="btn" data-m="crmore">${esc(crBusy ? t('cr_loading') : t('cr_more'))}</button></div>` : ''}</div>`;
}
/** A published park: its picture and name, with Open, and Report or Take down. */
async function creationDialog(it) {
  const btns = [{ label: t('b_cancel'), value: 0 }];
  if (it.mine) btns.push({ label: t('cr_takedown'), cls: 'red', value: 3 });
  else btns.push({ label: t('cr_report'), value: 2 });
  btns.push({ label: t('cr_open'), cls: 'yellow', value: 1 });
  const a = await dialog(`<h2>${esc(it.name || '')}</h2>${it.picture ? `<img class="shot" src="${esc(it.picture)}" alt="">` : ''}<p>${esc(t('cr_by', it.by || '?'))}</p>`, btns);
  if (a === 1) openCreation(it.id);
  else if (a === 2) {
    try { if (await window.toki.report(it.id)) dialog(`<p>${esc(t('cr_reported'))}</p>`, [{ label: t('ok'), cls: 'yellow', value: 1 }]); } catch (e) { crError(e); }
  } else if (a === 3) {
    const sure = await dialog(`<p>${esc(t('cr_takedown_q', it.name || ''))}</p>`, [{ label: t('b_cancel'), value: 0 }, { label: t('cr_takedown'), cls: 'red', value: 1 }]);
    if (sure !== 1) return;
    try {
      await window.toki.unshare(it.id);
      crItems = crItems.filter((q) => q.id !== it.id);
      if (menuView === 'shared' && !playing) buildMenu();
      dialog(`<p>${esc(t('cr_taken'))}</p>`, [{ label: t('ok'), cls: 'yellow', value: 1 }]);
    } catch (e) { crError(e); }
  }
}
/** Fetch a published park and play a copy of it as a new sandbox park. */
async function openCreation(id) {
  if (parksFull()) return;
  let c = null;
  try { c = await window.toki.creation(id); } catch (e) { crError(e); return; }
  const d = c ? await readCode(c.data) : null;
  if (!d) { dialog(`<p>${esc(t('import_bad'))}</p>`, [{ label: t('ok'), cls: 'yellow', value: 1 }]); return; }
  d.mode = 'sandbox'; d.at = Date.now(); d.tut = 99;
  d.name = String(c.name || t('sc_' + scOf(d))).replace(/\s+/g, ' ').trim().slice(0, 24);
  d.cash = 0; d.loan = 0; d.ach = {}; d.sentValue = 0; d.sentGuests = 0; d.sentCh = 0; d.sentE = 0; d.daily = null; d.remix = String(id);
  delete d.ch;
  const key = newKey();
  if (!store(key, d)) { dialog(`<p>${esc(t('save_fail'))}</p>`, [{ label: t('ok'), cls: 'yellow', value: 1 }]); return; }
  parkCache = null;
  stat('park-open');
  if (playing) { if (net.on) { leaveRoom(); tokiRoom(null); refreshRoom(); } saveGame(false); playing = false; }
  startGame('sandbox', false, scOf(d), key);
}
/** Toki opened the game to show a published park. */
async function showCreation(id) {
  try {
    const c = await window.toki.creation(id);
    if (c) creationDialog({ ...c, id: c.id || id });
  } catch (e) { crError(e); }
}
/** The view as a small 4:3 picture for the list of published parks. */
function parkPicture() {
  const c = document.createElement('canvas');
  c.width = 480; c.height = 360;
  const cw = canvas.width, ch = canvas.height;
  let sw = cw, sh = cw * 0.75;
  if (sh > ch) { sh = ch; sw = ch / 0.75; }
  c.getContext('2d').drawImage(canvas, (cw - sw) / 2, (ch - sh) / 2, sw, sh, 0, 0, 480, 360);
  return c.toDataURL('image/jpeg', 0.78);
}
async function publishPark() {
  if (!playing || S.daily || !window.toki || !window.toki.share) return;
  const name = await askText(t('cr_publish'), t('cr_publish_q'), S.name || t('sc_' + S.sc), 40);
  if (!name || !playing) return;
  closePanel();
  // (the picture is taken without the panel in front; the park itself is what goes out, not this player's scores)
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const d = serialize();
  d.at = Date.now(); d.sentValue = 0; d.sentGuests = 0; d.sentCh = 0; d.sentE = 0; d.ach = {}; d.daily = null; d.name = name;
  const code = await parkCode(d);
  if (code.length > 100000) { crError({ code: 'too_big' }); return; }
  try {
    await window.toki.share({ name, data: code, picture: parkPicture(), remixOf: S.remix || null });
    toast(t('cr_published'), 'good'); sfx('goal');
    stat('park-publish');
  } catch (e) { crError(e); }
}

// ---------- playing together ----------
function tokiRoom(code) {
  try { if (window.toki && window.toki.room) window.toki.room(code); } catch (e) { /* invites are a bonus */ }
}
/** This player's name for the others; asked for the first time (or when force). Null when cancelled. */
let tokiName = null; // the name Toki gives the player
async function myName(force) {
  // inside Toki the player's name comes in a moment after the game starts (an invite link opens the game straight away)
  if (!force && !tokiName && !settings.name && embedded && window.toki && window.toki.onName) {
    for (let k = 0; k < 15 && !tokiName; k++) await new Promise((r) => setTimeout(r, 100));
  }
  if (tokiName && !force) return tokiName;
  if (settings.name && !force) return settings.name;
  const v = await askText(t('mp_name'), t('mp_name_q'), settings.name || t('mp_name_def'), 16);
  if (v === null) return null;
  tokiName = null; // a name chosen here wins over Toki's
  settings.name = v || t('mp_name_def');
  saveSettings();
  return settings.name;
}
/** A "please wait" dialog. Its .off turns true if the player cancels it. */
function waitBox(key) {
  const job = { off: false };
  dialog(`<h2>${esc(t('mp_title'))}</h2><p>${esc(t(key))}</p>`, [{ label: t('b_cancel'), value: 0 }]).then((v) => { if (v !== 'auto') job.off = true; });
  return job;
}
function netError(e) {
  const why = e && (e.message === 'noroom' || e.message === 'full') ? e.message : 'net';
  dialog(`<h2>${esc(t('mp_title'))}</h2><p>${esc(t('mp_err_' + why))}</p>`, [{ label: t('ok'), cls: 'yellow', value: 1 }]);
}
/** Open a room for the park being played, or show it if it is open. */
async function shareRoom() {
  if (net.on) { openPanel('room'); return; }
  if (!playing) return;
  if (S.daily) { toast(t('daily_noroom'), 'bad'); return; }
  const name = await myName();
  if (name === null || !playing || net.on) return;
  const job = waitBox('mp_opening');
  try {
    const code = await hostRoom(name);
    if (job.off || !playing) { leaveRoom(); refreshRoom(); return; }
    closeDialog();
    tokiRoom(code); refreshRoom(); openPanel('room');
    stat('room-open');
  } catch (e) { if (!job.off) netError(e); }
}
/** Join a friend's park by its room code (asked for when not given). */
async function joinFriend(code) {
  if (net.on) return;
  if (!code) {
    const v = await askText(t('mp_join'), t('mp_join_q'), '', 8, 'code-in', t('b_join'));
    if (v === null) return;
    code = cleanCode(v);
    if (code.length < 4) { netError(new Error('noroom')); return; }
  }
  const name = await myName();
  if (name === null) return;
  const job = waitBox('mp_joining');
  try {
    await joinRoom(code, name); // the park arrives in joinedPark
    if (job.off) { toMenu(); return; }
    closeDialog();
    tokiRoom(code);
    stat('room-join');
  } catch (e) { if (!job.off) netError(e); }
}
/** The host's park has arrived: play our copy of it, kept in a slot of its own. */
function joinedPark(m) {
  const d = m.d, id = String(m.park || '').replace(/[^A-Za-z0-9]/g, '').replace(/^m+/, '').slice(0, 24) || 'x';
  const key = SAVE + 'm' + id, prev = load(key), keep = !!prev || parks().length < MAX_PARKS;
  if (playing) { saveGame(false); playing = false; }
  startGame(d.mode, false, scOf(d), keep ? key : null, d);
  // scores and achievements are sent for this player's own copy
  S.sentValue = prev ? prev.sentValue || 0 : 0; S.sentGuests = prev ? prev.sentGuests || 0 : 0; S.sentCh = prev ? prev.sentCh || 0 : 0; S.sentE = prev ? prev.sentE || 0 : 0;
  S.speed = typeof m.speed === 'number' ? m.speed : 1;
  saveGame(false);
  if (!keep) toast(t('mp_nosave'), 'bad');
  refreshRoom();
}
function roomEnded(why, guest) {
  tokiRoom(null); refreshRoom();
  if (!playing) return;
  if (!guest) { toast(t('mp_lost_host'), 'bad'); return; }
  saveGame(false);
  dialog(`<h2>${esc(t('mp_over'))}</h2><p>${esc(t(why === 'host' ? 'mp_host_left' : 'mp_lost'))}</p><p>${esc(t(curKey ? 'mp_kept' : 'mp_notkept'))}</p>`,
    [{ label: t('s_menu'), value: 0 }, { label: t('mp_keep'), cls: 'yellow', value: 1 }]).then((a) => { if (a === 0 && playing) toMenu(); });
}
async function askLeave() {
  const host = net.slot === 0;
  return (await dialog(`<h2>${esc(t('mp_title'))}</h2><p>${esc(t(host ? 'mp_close_q' : 'mp_leave_q'))}</p>`,
    [{ label: t('b_cancel'), value: 0 }, { label: t(host ? 'mp_close' : 'mp_leave'), cls: 'red', value: 1 }])) === 1;
}
setNetHooks({
  full: joinedPark,
  end: roomEnded,
  join: (m) => { if (playing) { toast(t('mp_in', m.name), 'good'); sfx('unlock'); } },
  leave: (m) => { if (playing && m.name) toast(t('mp_out', m.name)); },
  players: refreshRoom,
  parkId: () => (curKey ? curKey.slice(SAVE.length) : 'x' + Date.now().toString(36)),
});

// Coaster designs the player saved, shared by all parks (the newest eight are kept).
const KEY_DZ = 'coastr.designs';
let myDesigns = (load(KEY_DZ) || []).filter((d) => d && d.ctype && typeof d.words === 'string');

const hooks = {
  designs: () => myDesigns,
  saveDesign(d) { myDesigns = [...myDesigns.filter((q) => q.words !== d.words || q.ctype !== d.ctype), d].slice(-8); store(KEY_DZ, myDesigns); },
  delDesign(k) { myDesigns = myDesigns.filter((q, i) => i !== k); store(KEY_DZ, myDesigns); },
  music() { setMusic(!audio.music); saveSettings(); },
  sfx() { setSfx(!audio.sfx); saveSettings(); },
  lang() { setLang(lang === 'en' ? 'de' : 'en'); saveSettings(); if (playing) buildHUD(); else buildMenu(); },
  save() { saveGame(true); },
  async rename() {
    const v = await askName(S.name || t('sc_' + S.sc));
    if (v === null || !playing) return;
    S.name = v === t('sc_' + S.sc) ? '' : v;
    saveGame(false);
  },
  async tomenu() { if (net.on && !(await askLeave())) return; if (playing) toMenu(); },
  together: shareRoom,
  share: sharePark,
  snap: snapPicture,
  async leave() {
    if (!net.on || !(await askLeave()) || !net.on) return;
    if (net.slot === 0) { leaveRoom(); tokiRoom(null); refreshRoom(); closePanel(); } else toMenu();
  },
  async renameMe() { const v = await myName(true); if (v && net.on) renameMe(v); },
  month() { saveGame(false); sendScores(); },
  night() { look.night = !look.night; saveSettings(); },
  buzz() { hand.on = !hand.on; saveSettings(); rumble('goal'); },
  star() { saveGame(false); noteStars(); sfx('goal'); },
  achievement,
  stat,
  dailyCash: () => (S.daily ? dailyPlan(S.daily.n).cash : 0),
  dailyBest,
  dailyAgain() { if (playing) newDaily(dailyPlan(dayNumber())); },
  dailyEnd,
  publish: publishPark,
  shareState: () => (window.toki && window.toki.shareState) || 'off',
};

// ---------- loop ----------
// How often a frame is drawn: the park behind the menu moves calmly at 30 frames a second, and phones and tablets
// draw a park at most 60 times a second (many screens could show 90 or 120, which costs battery for little gain);
// computers follow their screen. Game time goes by the clock, so the park runs the same at any of these.
// (rafGap: how far apart the screen's frames are, so a 60 Hz phone never skips one)
const coarse = window.matchMedia ? window.matchMedia('(pointer: coarse)') : null;
let rafAt = 0, rafGap = 16.7;
const frameGap = () => (!playing ? 1000 / 30 : coarse && coarse.matches && rafGap < 12.5 ? 1000 / 60 : 0);
// A paused park rests: once nothing has been touched for a moment and nothing would look different, no new
// frame is drawn until something happens. Never in a room, where the others change the park. After a second
// at rest the loop sleeps, looking in only four times a second, until a touch, a key or the mouse wakes it.
let wakeAt = 0, changedAt = 0, restAt = 0, sleeping = false;
const seen = [];
function rouse() { if (sleeping) { sleeping = false; requestAnimationFrame(frame); } }
function wake() { wakeAt = performance.now(); rouse(); }
for (const type of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown', 'keyup', 'touchstart', 'touchmove', 'touchend']) {
  window.addEventListener(type, wake, { capture: true, passive: true });
}
const same = (i, v) => (seen[i] === v ? 1 : ((seen[i] = v), 0));
function resting(now) {
  const still = same(0, cam.x) & same(1, cam.y) & same(2, cam.zoom) & same(3, S.pv) & same(4, S.tv) & same(5, view.w) & same(6, view.h)
    & same(7, view.dpr) & same(8, look.q) & same(9, look.night) & same(10, look.dark) & same(11, ui.photo) & same(12, S.time);
  if (!still) changedAt = now;
  return !net.on && now - wakeAt > 1500 && now - changedAt > 500 && !events.length && !fxBusy();
}
let last = performance.now(), lastDraw = -1e9, uiAcc = 0, saveAcc = 0, driftT = 0;
const menuScene = { crowd: 0.3, dark: 0 }; // the main menu: day music and a quiet crowd from the park behind it
let recFrame = null; // set by the recording mode (record.js), which then draws every frame itself
const recording = new URLSearchParams(location.search).get('record') === '1';
function frame(now) {
  if (recFrame) { recFrame(now); requestAnimationFrame(frame); return; }
  if (now - rafAt < 50) rafGap += (now - rafAt - rafGap) * 0.1;
  rafAt = now;
  if (!playing && demoState < 2) {
    if (!recording) growDemo();
    last = now; requestAnimationFrame(frame); return;
  }
  const gap = frameGap(), since = now - lastDraw;
  if (since < gap - 2.5) { requestAnimationFrame(frame); return; }
  lastDraw = since >= gap && since < 2 * gap ? now - (since - gap) : now;
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  if (playing) {
    let sp = S.speed;
    if (!sp && ui.follow) sp = 1; // a test ride keeps running while paused
    if (S.daily && S.daily.done) sp = 0; // the daily park is over: time stands still
    if (sp) {
      const steps = sp >= 4 ? 2 : 1;
      for (let i = 0; i < steps; i++) tick((dt * sp) / steps);
    }
    netTick(dt);
    moveCamera(dt);
    if (!sp && resting(now)) {
      last = now;
      uiAcc += dt; saveAcc += dt;
      if (uiAcc > 0.25) { uiAcc = 0; refreshHUD(); }
      if (saveAcc > 30) { saveAcc = 0; saveGame(false); }
      if (!restAt) restAt = now;
      if (now - restAt > 1000) { sleeping = true; setTimeout(rouse, 250); } else requestAnimationFrame(frame);
      return;
    }
    restAt = 0;
    tuneQuality((now - last) / 1000);
    last = now;
    updateFx(dt, cam.x, cam.y, view.w / cam.zoom, sp > 0);
    updateSounds(dt);
    const down = dip(dt) / cam.zoom;
    cam.y -= down; render(ctx, now / 1000, ui); cam.y += down;
    shareEvents(events);
    handleEvents();
    updateTestHud();
    uiAcc += dt; saveAcc += dt;
    if (uiAcc > 0.25) { uiAcc = 0; refreshHUD(); }
    if (saveAcc > 30) { saveAcc = 0; saveGame(false); }
  } else {
    restAt = 0;
    // (the menu waits longer between frames on purpose: that is not counted as slow)
    tuneQuality((now - last - gap) / 1000 + 1 / 60);
    last = now;
    tick(dt);
    events.length = 0;
    driftT += dt;
    cam.x += Math.cos(driftT * 0.08) * dt * 6;
    updateFx(dt, cam.x, cam.y - 60, view.w / cam.zoom);
    setScene(menuScene);
    render(ctx, now / 1000, demoUi);
  }
  requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { saveGame(false); sendScores(); }
  else { last = performance.now(); warmT = 1.5; wake(); }
  suspend(document.hidden);
});
window.addEventListener('pagehide', () => { saveGame(false); sendScores(); });

// ---------- go ----------
setLang(settings.lang);
audio.music = settings.music; audio.sfx = settings.sfx; look.night = settings.night !== false; hand.on = settings.buzz !== false;
noteStars();
resize();
initUI(hooks);
showDemo();
buildMenu();
requestAnimationFrame(frame);
// Toki: a friend's invite opens the game with ?room=CODE; "Invite friends" before a room is open asks us to open one
const invite = cleanCode(new URLSearchParams(location.search).get('room') || '');
if (invite.length >= 4) setTimeout(() => joinFriend(invite), 300);
let tokiHooked = false;
function hookToki() {
  if (tokiHooked) return;
  try {
    if (!window.toki || !window.toki.onHost) return;
    tokiHooked = true;
    if (window.toki.onName) window.toki.onName((n) => { tokiName = n; });
    // parks by players: the menu shows its button once Toki says they are on
    if (window.toki.onShare) window.toki.onShare(() => { if (!playing && menuView === 'main') buildMenu(); });
    if (window.toki.onCreation) window.toki.onCreation((id) => showCreation(id));
    window.toki.onHost(() => {
      if (net.on) return;
      if (!playing) {
        const p = lastPark();
        if (p) startGame(p.d.mode, false, scOf(p.d), p.key);
        else if (!parksFull()) startGame('sandbox', true, 'meadows');
        else return;
      }
      shareRoom();
    });
  } catch (e) { /* invites are a bonus */ }
}
hookToki();
window.addEventListener('load', hookToki);
stat('start');
window.__coastr = { S, ui, cam, look, startGame, hooks, net, room, at: (x, y) => toScreen(isoX(x + 0.5, y + 0.5), isoY(x + 0.5, y + 0.5, S.h[idx(x, y)])) }; // handy for testing in the browser console
// Recording mode for promo videos (?record=1&scene=N&seed=N): its own file, loaded only then.
if (new URLSearchParams(location.search).get('record') === '1') {
  import('./record.js').then((m) => m.startRecording((f) => { recFrame = f; canvas.style.transition = 'none'; canvas.classList.remove('wait'); }, canvas)).catch((e) => console.error('recording mode', e));
}
