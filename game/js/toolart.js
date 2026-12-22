// The pictures on the tool bar and the cards for paths and land: small drawings with an inked edge, like stickers.
const INK = '#271a4d';
const line = (g, d, w, c, fill) => { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (w) { g.lineWidth = w; g.strokeStyle = c; g.stroke(p); } };
const poly = (g, pts, fill, w = 0, c = INK) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (w) { g.lineWidth = w; g.strokeStyle = c; g.stroke(); } };
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

/** A block of land seen as on the map: (cx, cy) the middle of its top, w its width, h its height. */
function block(g, cx, cy, w, h, left, right) {
  const a = w / 2, b = w / 4;
  poly(g, [[cx - a, cy], [cx, cy + b], [cx, cy + b + h], [cx - a, cy + h]], left);
  poly(g, [[cx + a, cy], [cx, cy + b], [cx, cy + b + h], [cx + a, cy + h]], right);
}
const top = (cx, cy, w) => [[cx, cy - w / 4], [cx + w / 2, cy], [cx, cy + w / 4], [cx - w / 2, cy]];
const outline = (g, cx, cy, w, h, lw) => poly(g, [[cx, cy - w / 4], [cx + w / 2, cy], [cx + w / 2, cy + h], [cx, cy + w / 4 + h], [cx - w / 2, cy + h], [cx - w / 2, cy]], null, lw);

function earth(g, cx, cy, w, h) {
  block(g, cx, cy, w, h, '#c98f52', '#a06b36');
  // layers and stones in the ground
  g.strokeStyle = 'rgba(70,30,0,0.28)'; g.lineWidth = 1;
  for (let k = 0.45; k < 0.95; k += 0.32) { g.beginPath(); g.moveTo(cx - w / 2, cy + h * k); g.lineTo(cx, cy + w / 4 + h * k); g.lineTo(cx + w / 2, cy + h * k); g.stroke(); }
  g.fillStyle = '#e6c08c';
  if (h > 6) for (const [x, y, r] of [[-0.3, 0.7, 1.5], [-0.12, 0.62, 1.1], [0.2, 0.75, 1.4]]) { g.beginPath(); g.ellipse(cx + w * x, cy + (0.5 - Math.abs(x)) * w / 2 + h * y, r * 1.3, r, 0, 0, 7); g.fill(); }
}
function grass(g, cx, cy, w, h) {
  earth(g, cx, cy, w, h);
  const t = top(cx, cy, w);
  poly(g, t, '#86d35a');
  poly(g, [t[0], mix(t[0], t[1], 0.5), mix(t[3], t[2], 0.5), t[3]], '#9be06c');
  // the turf hangs over the edge a little
  g.fillStyle = '#5fae3c'; g.beginPath(); g.moveTo(cx - w / 2, cy);
  for (let k = 0; k <= 10; k++) { const f = k / 10, x = cx - w / 2 + w * f, y = cy + (f < 0.5 ? f : 1 - f) * w / 2; g.lineTo(x, y + (k & 1 ? 3.6 : 1.4)); }
  g.lineTo(cx + w / 2, cy); g.lineTo(cx, cy + w / 4); g.closePath(); g.fill();
  g.strokeStyle = '#4c9a34'; g.lineWidth = 1; g.beginPath();
  for (const [x, y] of [[-0.18, 0.02], [0.1, -0.1], [0.16, 0.08], [-0.04, 0.12]]) { g.moveTo(cx + w * x - 1.5, cy + w * y); g.lineTo(cx + w * x, cy + w * y - 3); g.lineTo(cx + w * x + 1.5, cy + w * y); }
  g.stroke();
  outline(g, cx, cy, w, h, 2);
}
function pool(g, cx, cy, w, h) {
  earth(g, cx, cy, w, h);
  poly(g, top(cx, cy, w), '#e9d3a0'); poly(g, top(cx, cy + 0.6, w * 0.84), '#1c7fc0'); poly(g, top(cx, cy + 2, w * 0.8), '#45b6ee');
  g.strokeStyle = '#c9f0ff'; g.lineWidth = 1.6; g.lineCap = 'round'; g.beginPath();
  for (const [x, y] of [[-0.14, 0.02], [0.08, 0.08], [0.06, -0.05]]) { g.moveTo(cx + w * x - 4, cy + w * y + 1); g.quadraticCurveTo(cx + w * x - 2, cy + w * y - 1.5, cx + w * x, cy + w * y + 1); g.quadraticCurveTo(cx + w * x + 2, cy + w * y + 3, cx + w * x + 4, cy + w * y + 1); }
  g.stroke();
  outline(g, cx, cy, w, h, 2);
}
/** Paving: slabs on a kerb. colours: slabs light and dark, kerb, sides left and right. */
function paved(g, cx, cy, w, h, [light, dark, kerb, left, right]) {
  block(g, cx, cy, w, h, left, right);
  poly(g, top(cx, cy, w), kerb);
  const t = top(cx, cy, w * 0.86);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const at = (u, v) => mix(mix(t[0], t[1], u), mix(t[3], t[2], u), v), u = i / 3, v = j / 3, e = 0.022;
    poly(g, [at(u + e, v + e), at(u + 0.333 - e, v + e), at(u + 0.333 - e, v + 0.333 - e), at(u + e, v + 0.333 - e)], (i + j) & 1 ? dark : light);
  }
  outline(g, cx, cy, w, h, 2);
}
const PATH = ['#fff3d2', '#f3dcac', '#d9b27a', '#c79a62', '#a57a48'], QUEUE = ['#d6e9fb', '#b9d6f2', '#7fa8d6', '#5d88b8', '#476f9d'];
function arrow(g, cx, cy, s, up, col = '#ffcf4a') {
  g.save(); g.translate(cx, cy); g.scale(s, up ? s : -s);
  poly(g, [[0, -10], [9, 0], [4, 0], [4, 9], [-4, 9], [-4, 0], [-9, 0]], col, 2.2 / s);
  g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.moveTo(-6, -1.6); g.lineTo(0, -8.2); g.lineTo(0, -5.6); g.lineTo(-3.6, -1.6); g.fill();
  g.restore();
}
/** Posts with a rope between them. */
function rope(g, pts) {
  g.strokeStyle = INK; g.lineWidth = 3.4; g.lineCap = 'round';
  const cord = () => { g.beginPath(); for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]]; g.moveTo(a[0], a[1] - 10); g.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 5, b[0], b[1] - 10); } g.stroke(); };
  cord(); g.strokeStyle = '#ef476f'; g.lineWidth = 1.7; cord();
  for (const [x, y] of pts) { g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 11); g.stroke(); g.strokeStyle = '#ffcf4a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 11); g.stroke(); g.fillStyle = '#ffe490'; g.beginPath(); g.arc(x, y - 12, 2.2, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); }
}
/** The cards for paths and land. */
export function landPic(g, id, w, h) {
  const cx = w / 2, s = w / 72;
  g.save(); g.lineJoin = 'round'; g.scale(s, s); g.translate(cx / s - 36, h / s / 2 - 28);
  if (id === 'pathtile') paved(g, 36, 25, 58, 7, PATH);
  else if (id === 'queuetile') { paved(g, 36, 27, 58, 6, QUEUE); rope(g, [[13, 27], [35, 16], [57, 27]]); rope(g, [[24, 35], [36, 41], [48, 35]]); }
  else if (id === 'raise') { grass(g, 36, 28, 50, 14); arrow(g, 36, 15, 1.05, true); }
  else if (id === 'lower') { grass(g, 36, 35, 50, 6); arrow(g, 36, 17, 1.05, false); }
  else if (id === 'water') pool(g, 36, 25, 58, 9);
  else if (id === 'fill') { pool(g, 36, 31, 52, 8); arrow(g, 36, 16, 1, false, '#9be06c'); }
  g.restore();
}

const TOOL = {
  // a magnifying glass over a visitor
  inspect(g) {
    g.lineCap = 'round';
    line(g, 'M31 28L43 40', 10.5, INK); line(g, 'M31 28L43 40', 6.5, '#ef476f'); line(g, 'M36 31.5L42.5 38', 1.8, '#ff9db1');
    g.beginPath(); g.arc(21, 19, 15.5, 0, 7); g.fillStyle = INK; g.fill();
    g.beginPath(); g.arc(21, 19, 13.7, 0, 7); g.fillStyle = '#ffcf4a'; g.fill();
    g.beginPath(); g.arc(21, 19, 10.5, 0, 7); g.fillStyle = '#bfe9ff'; g.fill(); g.save(); g.clip();
    g.fillStyle = '#8ad05c'; g.fillRect(8, 25, 28, 10);
    line(g, 'M12 32q0-7 9-7t9 7z', 1.6, INK, '#8a52d9');
    g.beginPath(); g.arc(21, 19.5, 6.2, 0, 7); g.fillStyle = '#ffd9b3'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = INK; g.stroke();
    line(g, 'M14.6 18.5q0-7 6.4-7t6.4 7q-6 0-7.5-3-1.5 3-5.3 3z', 1.4, INK, '#8a4b1e');
    g.fillStyle = INK; g.beginPath(); g.arc(18.8, 20.6, 1, 0, 7); g.arc(23.4, 20.6, 1, 0, 7); g.fill();
    line(g, 'M19.3 23q1.8 1.5 3.6 0', 1.1, INK);
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(14.5, 13, 5, 2.2, -0.8, 0, 7); g.fill(); g.restore();
    g.beginPath(); g.arc(21, 19, 10.5, 0, 7); g.lineWidth = 1.8; g.strokeStyle = INK; g.stroke();
  },
  // a path round a corner, with a lamp
  path(g) {
    paved(g, 26, 14, 26, 5, PATH); paved(g, 13.5, 21, 26, 5, PATH); paved(g, 38.5, 21, 26, 5, PATH); paved(g, 26, 28, 26, 5, PATH);
    g.lineCap = 'round'; line(g, 'M39 21V8', 4.6, INK); line(g, 'M39 21V8', 2, '#6d5fa8');
    g.beginPath(); g.arc(39, 6.6, 4.8, 0, 7); g.fillStyle = '#fff3b8'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
  },
  // a hill, a looping and a train
  coaster(g) {
    g.lineCap = 'round';
    const T = 'M4 38C12 38 11 10 19 10S25 37 33 37C43 37 48 25 45 18S31 14 31 22 36 38 49 38';
    line(g, 'M12 39V28M19 39V12M26 39V30M43 39V34', 4.4, INK); line(g, 'M12 39V28M19 39V12M26 39V30M43 39V34', 2, '#dfe6f6');
    line(g, 'M2 40.5H50', 5, INK); line(g, 'M2 40.5H50', 2, '#8ad05c');
    line(g, T, 8, INK); line(g, T, 4.8, '#ef476f'); line(g, T, 1.3, '#ffb3c4');
    for (const [x, y, a, c] of [[12.6, 14.5, -1.05, '#ffcf4a'], [19, 7.4, 0, '#12c295'], [25, 13.5, 1.05, '#ffcf4a']]) {
      g.save(); g.translate(x, y); g.rotate(a);
      g.beginPath(); g.arc(-0.4, -4, 2.5, 0, 7); g.fillStyle = '#ffd9b3'; g.fill(); g.lineWidth = 1.3; g.strokeStyle = INK; g.stroke();
      line(g, 'M-4-3.4H3.2Q4.6-.5 4 2.2H-4Z', 1.6, INK, c); g.restore();
    }
  },
  terrain(g) { grass(g, 26, 25, 42, 11); arrow(g, 26, 12.5, 0.98, true); },
  // a bulldozer pushing earth away
  demolish(g) {
    line(g, 'M38 41q1-9 8-10 6 3 5 10z', 2, INK, '#b9803f'); g.fillStyle = '#e6c08c'; g.beginPath(); g.arc(45, 37, 1.5, 0, 7); g.arc(48, 34.5, 1.1, 0, 7); g.fill();
    line(g, 'M10 25V7H25L29 25Z', 2.2, INK, '#ffcf4a'); line(g, 'M8 7.5Q8 3.5 12 3.5H25Q28 3.5 28 7.5Z', 2.2, INK, '#f08a24');
    line(g, 'M14 21V10H23L25.6 21Z', 1.7, INK, '#bfe9ff'); line(g, 'M15.5 18L20 11', 1.6, '#fff');
    line(g, 'M4 32V21Q4 18 7 18H11V25H29L36 26V32Z', 2.2, INK, '#f9a02c'); line(g, 'M31 25V16', 4.4, INK); line(g, 'M31 25V16.5', 1.8, '#a89bbd');
    line(g, 'M31 33H39', 6, INK); line(g, 'M31 33H39', 2.6, '#a89bbd'); line(g, 'M38 21Q43 30 42 41H38Q36 31 38 21Z', 2.2, INK, '#ffe490');
    line(g, 'M8 30H28A6 6 0 0 1 28 42H8A6 6 0 0 1 8 30Z', 2.2, INK, '#4b3b86');
    for (const x of [9, 18, 27]) { g.beginPath(); g.arc(x, 36, 3.1, 0, 7); g.fillStyle = '#ffcf4a'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke(); }
  },
};
/** The picture of a tool. draw: something else to draw instead (a ride, a stall, a tree). It gets a pale edge like a sticker. */
export function toolPic(id, draw) {
  const W = 52, H = 46, k = Math.min(3, Math.max(2, Math.ceil(window.devicePixelRatio || 1)));
  const art = document.createElement('canvas'), out = document.createElement('canvas');
  art.width = out.width = W * k; art.height = out.height = H * k;
  const g = art.getContext('2d'), o = out.getContext('2d');
  g.scale(k, k); g.lineJoin = 'round';
  if (draw) draw(g, W, H); else { g.translate(1.5, 1.5); g.scale(0.945, 0.945); TOOL[id](g); }
  g.setTransform(1, 0, 0, 1, 0, 0);
  const edge = document.createElement('canvas'); edge.width = art.width; edge.height = art.height;
  const e = edge.getContext('2d');
  for (let i = 0; i < 16; i++) e.drawImage(art, Math.cos(i * Math.PI / 8) * 1.7 * k, Math.sin(i * Math.PI / 8) * 1.7 * k);
  // (only the solid parts count: soft shadows would get a pale edge of their own)
  const p = e.getImageData(0, 0, edge.width, edge.height), a = p.data;
  for (let i = 0; i < a.length; i += 4) { a[i] = 255; a[i + 1] = 246; a[i + 2] = 227; a[i + 3] = a[i + 3] > 210 ? 255 : a[i + 3] < 120 ? 0 : (a[i + 3] - 120) * 2.8; }
  e.putImageData(p, 0, 0);
  o.drawImage(edge, 0, 0); o.drawImage(art, 0, 0);
  return out;
}
