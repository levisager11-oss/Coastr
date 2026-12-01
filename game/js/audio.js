// Sound: recorded music, background sounds and effects (the files in game/audio, made with ElevenLabs),
// loaded after the first tap. Until a recording is in, or if it cannot be loaded, the sounds made here with
// the Web Audio API stand in for it: a few tones for each effect and a little waltz for the music.
let ac = null, master = null, musicGain = null, sfxGain = null, synthGain = null;
export const audio = { music: true, sfx: true, track: '' }; // track: the recorded music playing now
let timer = null, nextT = 0, step = 0;

// The true length of every recording, in samples at 44.1 kHz. Most browsers cut the MP3 encoder's padding
// off; one that does not gives a longer buffer, and a loop then skips the padding at the start (LAME_DELAY)
// and ends at its true length, so it stays seamless. The music loops are a whole number of bars.
const FILES = {
  m_day: 3628592, crowd: 515970, night: 515970, rain: 427770, lift: 220500, scream1: 95450, scream2: 92216,
  rush: 138432, splash: 141120, boom1: 198450, boom2: 176400, toot: 97020, place: 19845, remove: 44978,
  track: 30869, cash: 70560, fanfare: 87599, chime: 85444, depart: 158760, m_night: 2116870,
};
const LAME_DELAY = 1105 / 44100;
// effect -> recordings to pick from and how loud; effects not listed (click, path, error) stay tones
const SAMPLES = {
  scream: [['scream1', 'scream2'], 0.7], rush: [['rush'], 1], splash: [['splash'], 1.3], boom: [['boom1', 'boom2'], 1],
  toot: [['toot'], 0.7], place: [['place'], 0.9], remove: [['remove'], 1.3], track: [['track'], 1], cash: [['cash'], 0.75],
  goal: [['fanfare'], 0.6], unlock: [['chime'], 0.7], whoosh: [['depart'], 0.8],
};
const VARY = new Set(['scream', 'boom', 'rush', 'splash', 'place', 'remove', 'track']); // played a little higher or lower each time
// background loops and their loudness at full strength; setScene says how strong each one is
const AMB = { crowd: 0.8, night: 0.33, rain: 0.9, lift: 1 };
const MUSIC = 0.35, SYNTH = 0.16;
const MUSIC_HOLD = 40; // seconds a track plays at least before day and night music change over

const bufs = {}, raw = {}, amb = {};
let loading = false;

function ensure() {
  if (ac) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  try {
    ac = new AC();
    master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
    musicGain = ac.createGain(); musicGain.gain.value = audio.music ? 1 : 0; musicGain.connect(master);
    synthGain = ac.createGain(); synthGain.gain.value = SYNTH; synthGain.connect(musicGain);
    sfxGain = ac.createGain(); sfxGain.gain.value = audio.sfx ? 0.5 : 0; sfxGain.connect(master);
  } catch (e) { ac = null; return false; }
  return true;
}
/** Call from a tap or click: browsers only allow sound after one. */
export function unlock() {
  if (!ensure()) return;
  if (ac.state !== 'running') ac.resume().catch(() => {}); // 'suspended', or 'interrupted' on iOS after a call
  loadAll();
  syncMusic();
}
export function setMusic(on) {
  audio.music = on;
  if (!musicGain) return;
  musicGain.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, 0.1);
  if (on) syncMusic();
  else if (cur) { // let go of the track while the music is off
    cur.g.gain.cancelScheduledValues(ac.currentTime); cur.g.gain.setTargetAtTime(0, ac.currentTime, 0.04);
    cur.src.stop(ac.currentTime + 0.3); cur = null; audio.track = '';
  }
}
export function setSfx(on) { audio.sfx = on; if (sfxGain) sfxGain.gain.setTargetAtTime(on ? 0.5 : 0, ac.currentTime, 0.05); }
export function suspend(hidden) {
  if (!ac) return;
  if (hidden) ac.suspend().catch(() => {}); else ac.resume().catch(() => {});
}
/** True once a recording has been loaded. */
export const hasSample = (name) => !!bufs[name];

// ---------- loading ----------
function decode(ab) {
  return new Promise((res, rej) => {
    try { const p = ac.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); } catch (e) { rej(e); }
  });
}
async function fetchRaw(name) {
  if (!raw[name]) {
    const r = await fetch(new URL(`../audio/${name}.mp3`, import.meta.url));
    if (!r.ok) throw new Error('audio ' + r.status);
    raw[name] = await r.arrayBuffer();
  }
  return raw[name];
}
// Effects and background loops are unpacked once, three files at a time. The music is fetched by
// syncMusic and kept packed (about 1 MB a track); only the track that plays is unpacked.
function loadAll() {
  if (loading) return;
  loading = true;
  const order = Object.keys(FILES).filter((n) => n !== 'm_day' && n !== 'm_night');
  let i = 0;
  const next = () => {
    if (i >= order.length) return;
    const n = order[i++];
    fetchRaw(n).then((ab) => decode(ab)).then((b) => { bufs[n] = b; delete raw[n]; if (n in AMB) startAmb(n); }).catch(() => {}).then(next);
  };
  for (let k = 0; k < 3; k++) next();
}
function loopSource(name, buf, dest) {
  const s = ac.createBufferSource();
  s.buffer = buf; s.loop = true;
  const len = FILES[name] / 44100;
  if (buf.duration > len + 0.005) { s.loopStart = Math.min(LAME_DELAY, buf.duration - len); s.loopEnd = s.loopStart + len; }
  s.connect(dest);
  return s;
}

// ---------- background loops: the crowd, crickets at night, rain, a chain lift ----------
function startAmb(name) {
  const g = ac.createGain();
  g.gain.value = 0; g.connect(sfxGain);
  const s = loopSource(name, bufs[name], g);
  s.start(ac.currentTime, s.loopStart);
  amb[name] = { g, v: 0 };
}
/**
 * Called every frame with how strong each background loop should be (0 to 1: crowd, night, rain, lift)
 * and how dark it is (dark, 0 to 1), which picks the day or the night music.
 */
export function setScene(o) {
  if (!ac || ac.state !== 'running') return;
  for (const k in amb) {
    const a = amb[k], v = Math.max(0, Math.min(1, o[k] || 0)) * AMB[k];
    if (Math.abs(v - a.v) > 0.01 || (v === 0 && a.v !== 0)) { a.v = v; a.g.gain.setTargetAtTime(v, ac.currentTime, k === 'lift' ? 0.08 : 0.7); }
  }
  moodTick(o.dark || 0);
}

// ---------- music ----------
let want = 'm_day', cur = null, busy = false, moodT = -1e9, musicOk = true;
function moodTick(dark) {
  const now = ac.currentTime;
  if (now - moodT > MUSIC_HOLD) {
    if (want === 'm_day' && dark > 0.55) { want = 'm_night'; moodT = now; }
    else if (want === 'm_night' && dark < 0.25) { want = 'm_day'; moodT = now; }
  }
  syncMusic();
}
// Start the track that should play; a change fades the old one out and starts the new one from its beginning.
// Called every frame, so the check comes first and only a real change does the (async) work.
function syncMusic() {
  if (busy || !musicOk || !ac || !audio.music || ac.state !== 'running' || (cur && cur.name === want)) return;
  busy = true;
  loadTrack(want).then(() => { busy = false; syncMusic(); }); // syncMusic again: the wish may have changed meanwhile
}
async function loadTrack(name) {
  let buf;
  try { buf = await decode((await fetchRaw(name)).slice(0)); } catch (e) {
    if (cur) want = cur.name; // keep the track that plays rather than trying again and again
    else if (name !== 'm_day') { want = 'm_day'; moodT = ac.currentTime; } // try the day music instead
    else { musicOk = false; startSynth(); } // no recording to be had: play the little waltz instead
    return;
  }
  if (!audio.music || name !== want) return; // turned off or no longer wanted while it loaded
  const old = cur, t = ac.currentTime;
  if (old) { old.g.gain.setTargetAtTime(0, t, 0.6); old.src.stop(t + 4); }
  const g = ac.createGain();
  g.gain.value = 0; g.connect(musicGain);
  const src = loopSource(name, buf, g), t0 = t + (old ? 1.6 : 0.05);
  src.start(t0, src.loopStart);
  g.gain.setValueAtTime(0, t0); g.gain.setTargetAtTime(MUSIC, t0, old ? 0.5 : 0.3);
  cur = { name, src, g }; audio.track = name;
  if (moodT < 0) moodT = t;
}

let volMul = 1; // loudness of the sound being started, set by sfx()
function tone(freq, t0, dur, type, vol, dest, slide) {
  vol *= volMul;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(dest);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

const SFX = {
  click: (t) => tone(660, t, 0.06, 'triangle', 0.25, sfxGain),
  place: (t) => { tone(330, t, 0.09, 'triangle', 0.4, sfxGain, 520); tone(660, t + 0.05, 0.1, 'sine', 0.25, sfxGain); },
  path: (t) => tone(420, t, 0.05, 'triangle', 0.22, sfxGain, 500),
  remove: (t) => tone(260, t, 0.14, 'sawtooth', 0.18, sfxGain, 110),
  error: (t) => { tone(170, t, 0.12, 'square', 0.16, sfxGain); tone(140, t + 0.1, 0.16, 'square', 0.16, sfxGain); },
  cash: (t) => { tone(1320, t, 0.08, 'sine', 0.25, sfxGain); tone(1760, t + 0.07, 0.14, 'sine', 0.25, sfxGain); },
  track: (t) => { tone(520, t, 0.05, 'square', 0.12, sfxGain); tone(780, t + 0.04, 0.05, 'square', 0.1, sfxGain); },
  goal: (t) => [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.1, 0.28, 'triangle', 0.32, sfxGain)),
  unlock: (t) => [659, 880, 1175].forEach((f, i) => tone(f, t + i * 0.08, 0.2, 'sine', 0.3, sfxGain)),
  whoosh: (t) => tone(180, t, 0.7, 'sawtooth', 0.07, sfxGain, 520),
  boom: (t) => { noise(t, 0.5, 0.22, 900, 160); tone(90, t, 0.35, 'sine', 0.3, sfxGain, 45); },
  clack: (t) => { tone(1900, t, 0.025, 'square', 0.05, sfxGain); tone(520, t, 0.03, 'triangle', 0.09, sfxGain); },
  // a handful of voices that rise and fall together
  scream: (t) => [0, 1, 2, 3].forEach((k) => { const f = 820 + k * 140 + Math.random() * 60; tone(f, t + k * 0.04, 0.16, 'triangle', 0.035, sfxGain, f * 1.25); tone(f * 1.25, t + 0.16 + k * 0.04, 0.5, 'triangle', 0.04, sfxGain, f * 0.8); }),
  rush: (t) => noise(t, 0.9, 0.16, 500, 2400),
  splash: (t) => { noise(t, 0.5, 0.2, 3200, 600); tone(220, t, 0.18, 'sine', 0.12, sfxGain, 90); },
  toot: (t) => { tone(784, t, 0.16, 'square', 0.05, sfxGain); tone(988, t, 0.16, 'square', 0.04, sfxGain); tone(784, t + 0.22, 0.34, 'square', 0.05, sfxGain); tone(988, t + 0.22, 0.34, 'square', 0.04, sfxGain); },
};
// a burst of filtered noise that sweeps downwards: fireworks
let noiseBuf = null;
function noise(t0, dur, vol, f0, f1) {
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = noiseBuf;
  f.type = 'lowpass'; f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  g.gain.setValueAtTime(vol * volMul, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f); f.connect(g); g.connect(sfxGain);
  src.start(t0); src.stop(t0 + dur + 0.02);
}
function play(name, vol, vary) {
  const s = ac.createBufferSource(), g = ac.createGain();
  s.buffer = bufs[name];
  if (vary) s.playbackRate.value = 0.94 + Math.random() * 0.12;
  g.gain.value = vol;
  s.connect(g); g.connect(sfxGain);
  s.start();
}
let lastSfx = {};
export function sfx(name, vol = 1) {
  if (!ac || !audio.sfx || ac.state !== 'running') return;
  const now = ac.currentTime;
  if (lastSfx[name] && now - lastSfx[name] < (name === 'boom' ? 0.18 : 0.04)) return;
  lastSfx[name] = now;
  const smp = SAMPLES[name];
  if (smp) {
    const list = smp[0].filter((n) => bufs[n]);
    if (list.length) { play(list[(Math.random() * list.length) | 0], smp[1] * vol, VARY.has(name)); return; }
  }
  volMul = vol;
  SFX[name](now);
  volMul = 1;
}

// The stand-in music, a simple waltz: bass on beat one, chords on two and three, and a melody on top.
const CHORDS = [[48, 64, 67], [48, 64, 67], [53, 65, 69], [53, 65, 69], [55, 67, 71], [55, 65, 71], [48, 64, 67], [55, 62, 67]];
const MELODY = [76, 0, 79, 84, 0, 79, 81, 0, 84, 77, 0, 81, 79, 0, 83, 74, 0, 77, 76, 0, 79, 74, 71, 67,
  72, 0, 76, 79, 0, 76, 77, 81, 84, 81, 0, 77, 74, 0, 79, 83, 0, 79, 84, 0, 0, 0, 0, 0];
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
function schedule() {
  if (!ac || ac.state !== 'running') return;
  const beat = 0.32;
  while (nextT < ac.currentTime + 0.4) {
    if (audio.music) {
      const bar = Math.floor(step / 3) % CHORDS.length, b = step % 3, ch = CHORDS[bar];
      if (b === 0) tone(hz(ch[0] - 12), nextT, beat * 1.6, 'triangle', 0.5, synthGain);
      else { tone(hz(ch[1]), nextT, beat * 0.7, 'sine', 0.22, synthGain); tone(hz(ch[2]), nextT, beat * 0.7, 'sine', 0.22, synthGain); }
      const m = MELODY[step % MELODY.length];
      if (m) { tone(hz(m), nextT, beat * 1.5, 'square', 0.09, synthGain); tone(hz(m) * 2.005, nextT, beat * 1.2, 'sine', 0.06, synthGain); }
    }
    nextT += beat; step++;
  }
}
function startSynth() {
  if (timer) return;
  nextT = ac.currentTime + 0.1;
  timer = setInterval(schedule, 120);
}
