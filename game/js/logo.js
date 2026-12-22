// The sign over the main menu: the park's own gate (gate.js) as a drawing, with letters full of light bulbs and a small
// train on the track above it. Its letters are drawn here, so they look the same on every device.
const LETTERS = [ // width, line through the middle of the strokes (64 high)
  [48, 'M47.900 11.400A26 32 0 1 0 47.900 52.600'], [56, 'M28 0A28 32 0 1 1 27.900 0Z'], [52, 'M0 64L26 0L52 64M11 42H41'],
  [48, 'M44 10C38 2 28 0 22 0C8 0 2 8 2 16C2 36 46 26 46 47C46 58 36 64 24 64C14 64 6 60 1 52'], [52, 'M0 0H52M26 0V64'], [48, 'M0 64V0H24C50 0 50 36 24 36H0M24 36L48 64'],
];
const GAP = 31;
function letters() {
  const all = LETTERS.reduce((a, l) => a + l[0], 0) + GAP * (LETTERS.length - 1);
  let x = -all / 2, out = ['', '', '', '', ''];
  LETTERS.forEach(([w, d]) => {
    // the word stands on a gentle arch
    const m = x + w / 2, a = m / 900, y = (m * m) / 1800, at = `<path transform="translate(${(280 + m).toFixed(1)} ${(145 + y).toFixed(1)}) rotate(${((a * 180) / Math.PI).toFixed(2)}) translate(${-w / 2} -32)" d="${d}"/>`;
    for (let j = 0; j < 5; j++) out[j] += at;
    x += w + GAP;
  });
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#1a1240" stroke-width="31" transform="translate(0 6)">${out[0]}</g><g stroke="#1a1240" stroke-width="31">${out[1]}</g>
    <g stroke="#fff6e3" stroke-width="25">${out[2]}</g><g stroke="url(#lgR)" stroke-width="18">${out[3]}</g></g>
    <g class="lg-b" fill="none" stroke="#fff3b8" stroke-width="5.400" stroke-linecap="round" stroke-dasharray="0 11.500">${out[4]}</g>`;
}
function tower(x) {
  let s = '';
  for (let k = 0; k < 7; k++) s += `<path d="M${x - 21} ${92 + k * 22}q21 9 42 0v22q-21 9-42 0z" fill="${k & 1 ? '#fff6e3' : '#ef476f'}"/>`;
  return `<g><path d="M${x} 70v-32" stroke="#1a1240" stroke-width="4"/><path class="lg-f" d="M${x + 1} 38l28 8-28 9z" fill="${x < 280 ? '#06b58c' : '#ffcf4a'}" stroke="#1a1240" stroke-width="3" stroke-linejoin="round"/>
    <path d="M${x - 21} 92v154q21 9 42 0V92z" fill="#ef476f" stroke="#1a1240" stroke-width="6" stroke-linejoin="round"/>${s}<path d="M${x + 6} 94v155q9-1 15-4V94z" fill="#2a1650" opacity=".2"/><path d="M${x - 15} 96v148" stroke="#fff" stroke-width="4" opacity=".4"/>
    <path d="M${x - 28} 92L${x} 48L${x + 28} 92q-28 12-56 0z" fill="url(#lgB)" stroke="#1a1240" stroke-width="6" stroke-linejoin="round"/><path d="M${x - 14} 90L${x - 1} 56" stroke="#fff" stroke-width="4" opacity=".35" stroke-linecap="round"/><circle cx="${x}" cy="47" r="6" fill="#ffcf4a" stroke="#1a1240" stroke-width="3"/></g>`;
}
const CAR = (x, c) => `<g transform="translate(${x} 0)"><circle cx="-1" cy="-15" r="4.600" fill="#ffd9b3" stroke="#1a1240" stroke-width="2"/><path d="M-6-16a5.200 5.200 0 0 1 10 0z" fill="#3b2a1a"/><path d="M-12-11H7q8 1 8 9v2h-27z" fill="${c}" stroke="#1a1240" stroke-width="2.800" stroke-linejoin="round"/><path d="M-9-8H5" stroke="#fff" stroke-width="2" opacity=".6"/></g>`;
const TRACK = 'M62 96C150 40 200 20 280 20S410 40 498 96';
/** The sign as SVG. still: nothing moves (for players who asked their device for that, and for pictures). */
export function logo(still) {
  let ties = '', cloth = '';
  for (let k = 0; k < 14; k++) { const x = 75 + k * 29.3, y = 190 + ((x + 14 - 280) ** 2) / 1800; cloth += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}h29.300l-14.600 25z" fill="${['#ef476f', '#ffcf4a', '#06b58c', '#fff6e3'][k % 4]}"/>`; }
  for (const x of [130, 180, 230, 280, 330, 380, 430]) ties += `M${x} ${(20 + Math.abs(x - 280) ** 1.75 / 160).toFixed(0)}V104`;
  return `<svg class="logo${still ? ' still' : ''}" viewBox="0 -9 560 268" role="img" aria-label="Coastr"><defs><linearGradient id="lgB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4f97f0"/><stop offset="1" stop-color="#2050a8"/></linearGradient>
    <linearGradient id="lgR" gradientUnits="userSpaceOnUse" x1="0" y1="-4" x2="0" y2="68"><stop offset="0" stop-color="#ff6f8c"/><stop offset="1" stop-color="#d92d58"/></linearGradient>
    <linearGradient id="lgG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe58a"/><stop offset=".6" stop-color="#ffcf4a"/><stop offset="1" stop-color="#d99a1c"/></linearGradient></defs>
    <path d="${ties}" stroke="#1a1240" stroke-width="8"/><path d="${ties}" stroke="#dfe6f6" stroke-width="4"/>
    <g fill="none"><path d="${TRACK}" stroke="#1a1240" stroke-width="14"/><path d="${TRACK}" stroke="#f7f8ff" stroke-width="8"/><path d="${TRACK}" stroke="#ef476f" stroke-width="8" stroke-dasharray="5 9"/></g>
    ${still ? `<g transform="translate(236 23) rotate(-6)">${CAR(0, '#ffcf4a')}</g><g transform="translate(268 20) rotate(-1)">${CAR(0, '#06b58c')}</g><g transform="translate(300 20.500) rotate(3)">${CAR(0, '#ef476f')}</g>`
    : [['#ef476f', 0], ['#06b58c', 0.16], ['#ffcf4a', 0.32]].map(([c, d]) => `<g opacity="0">${CAR(0, c)}<animateMotion dur="7s" begin="${d}s" repeatCount="indefinite" rotate="auto" calcMode="spline" keyPoints="0;.5;1;1" keyTimes="0;.24;.4;1" keySplines=".3 0 .7 .6;.4 .3 .9 .7;0 0 1 1" path="${TRACK}"/><animate attributeName="opacity" dur="7s" begin="${d}s" repeatCount="indefinite" values="0;1;1;0;0" keyTimes="0;.02;.385;.4;1"/></g>`).join('')}
    <g stroke="#1a1240" stroke-width="3" stroke-linejoin="round">${cloth}</g>
    <path d="M52 112Q280 40 508 112V204Q280 148 52 204Z" fill="url(#lgG)" stroke="#1a1240" stroke-width="7" stroke-linejoin="round"/><path d="M64 121Q280 54 496 121V188Q280 136 64 188Z" fill="url(#lgB)" stroke="#1a1240" stroke-width="3"/>
    <path class="lg-r" d="M58 116.500Q280 47 502 116.500V196Q280 142 58 196Z" fill="none" stroke="#fffbe0" stroke-width="4.600" stroke-linecap="round" stroke-dasharray="0 13"/>
    ${tower(40)}${tower(520)}${letters()}</svg>`;
}
