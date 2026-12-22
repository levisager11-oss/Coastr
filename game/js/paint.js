// Painted textures for the land: small seamless pictures, made once per map look and drawing scale, that the
// ground (land.js) is filled with. Two kinds: "screen" textures (grass, sand, snow, rock) are painted the way they are
// seen, so blades of grass stand up; "floor" textures (paving) are painted from straight above and laid on the ground.

/** A repeatable random number source. */
export const rng = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

// The scales textures are made at. The one next above the screen's scale is used, so they are never stretched much.
const SCALES = [0.5, 0.75, 1, 1.5, 2, 3];
export const texScale = (A) => SCALES.find((s) => s >= A * 0.92) || 3;

const cache = new Map();
export function clearTextures() { cache.clear(); }
/** A texture w x h world units big (at scale s), painted by paint(g, w, h, r, W). W(x, y, m, fn) calls fn at a spot and
 *  again on the other side for anything within m of an edge, so the picture repeats without a seam. */
export function texture(key, w, h, s, paint, seed = 1) {
  const id = key + '@' + s;
  let t = cache.get(id);
  if (!t) {
    if (cache.size > 40) cache.clear();
    const cv = document.createElement('canvas');
    cv.width = Math.max(4, Math.round(w * s)); cv.height = Math.max(4, Math.round(h * s));
    const g = cv.getContext('2d');
    g.setTransform(cv.width / w, 0, 0, cv.height / h, 0, 0);
    g.lineCap = 'round'; g.lineJoin = 'round';
    const W = (x, y, m, fn) => {
      const x1 = x < m ? x + w : x > w - m ? x - w : null, y1 = y < m ? y + h : y > h - m ? y - h : null;
      fn(x, y);
      if (x1 !== null) fn(x1, y);
      if (y1 !== null) { fn(x, y1); if (x1 !== null) fn(x1, y1); }
    };
    paint(g, w, h, rng(seed), W, s);
    t = { cv, w, h };
    cache.set(id, t);
  }
  return t;
}
/** A fill style from a texture, laid out by the matrix m = [a, b, c, d, e, f] from texture units to the units being drawn in. */
export function patternOf(ctx, t, m) {
  const p = ctx.createPattern(t.cv, 'repeat'), kx = t.w / t.cv.width, ky = t.h / t.cv.height;
  p.setTransform({ a: m[0] * kx, b: m[1] * kx, c: m[2] * ky, d: m[3] * ky, e: m[4], f: m[5] });
  return p;
}

// ---------- brushes ----------
// soft patches of tone: big flat dabs that overlap
function dabs(g, w, h, r, W, n, r0, r1, col, a, flat = 0.55) {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, q = r0 + r() * (r1 - r0), an = r() * 0.8 - 0.4;
    g.fillStyle = rgba(col, a * (0.5 + r() * 0.5));
    W(x, y, q, (px, py) => { g.beginPath(); g.ellipse(px, py, q, q * flat, an, 0, 6.3); g.fill(); });
  }
}
// short strokes, all of one colour in one go. draw(g, x, y, r) adds one stroke to the path.
function strokes(g, w, h, r, W, n, col, lw, m, draw) {
  g.strokeStyle = col; g.lineWidth = lw;
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, k = r(), q = r();
    W(x, y, m, (px, py) => draw(g, px, py, k, q));
  }
  g.stroke();
}

// ---------- land ----------
const blade = (len) => (g, x, y, k, q) => { const l = len * (0.6 + k * 0.7), dx = (q - 0.5) * len * 0.7; g.moveTo(x, y); g.quadraticCurveTo(x + dx * 0.2, y - l * 0.6, x + dx, y - l); };
const speck = (g, x, y, k) => { g.moveTo(x, y); g.lineTo(x + 0.8 + k * 1.2, y + 0.3); };
export const LAND = {
  // a lawn: mown a little unevenly, with darker and lighter blades
  grass(T) {
    return (g, w, h, r, W, s) => {
      g.fillStyle = T[2]; g.fillRect(0, 0, w, h);
      dabs(g, w, h, r, W, 34, 18, 46, T[1], 0.22); dabs(g, w, h, r, W, 34, 14, 40, T[3], 0.24);
      const k = s < 0.8 ? 0.5 : 1;
      strokes(g, w, h, r, W, 1300 * k, rgba(T[1], 0.62), 1.3, 9, blade(4.4));
      strokes(g, w, h, r, W, 480 * k, rgba(T[0], 0.4), 1.1, 9, blade(4.8));
      strokes(g, w, h, r, W, 1300 * k, rgba(T[3], 0.85), 1.1, 9, blade(4.2));
      strokes(g, w, h, r, W, 520 * k, rgba(T[4], 0.75), 0.9, 9, blade(3.8));
    };
  },
  // sand: long wind ripples with a lit and a shaded side, and grains
  sand(T) {
    return (g, w, h, r, W) => {
      g.fillStyle = T[2]; g.fillRect(0, 0, w, h);
      dabs(g, w, h, r, W, 26, 24, 60, T[1], 0.2, 0.4); dabs(g, w, h, r, W, 26, 20, 56, T[3], 0.26, 0.4);
      for (const [col, dy, lw] of [[rgba(T[1], 0.6), 1.3, 1.6], [rgba(T[4], 0.7), 0, 1.2]]) {
        const q = rng(77);
        g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
        for (let i = 0; i < 90; i++) {
          const x = q() * w, y = q() * h, l = 9 + q() * 20, b = 1.4 + q() * 2.4, t = (q() - 0.5) * 5;
          W(x, y, 34, (px, py) => { g.moveTo(px - l, py + dy + t); g.quadraticCurveTo(px - l * 0.3, py + dy - b, px, py + dy); g.quadraticCurveTo(px + l * 0.4, py + dy + b * 0.8, px + l, py + dy - t); });
        }
        g.stroke();
      }
      strokes(g, w, h, r, W, 520, rgba(T[0], 0.5), 0.9, 4, speck); strokes(g, w, h, r, W, 420, rgba(T[4], 0.8), 0.9, 4, speck);
    };
  },
  // dry red earth: cracks, pebbles, patches
  earth(T) {
    return (g, w, h, r, W) => {
      g.fillStyle = T[2]; g.fillRect(0, 0, w, h);
      dabs(g, w, h, r, W, 40, 18, 52, T[1], 0.26, 0.45); dabs(g, w, h, r, W, 40, 14, 44, T[3], 0.3, 0.45);
      g.strokeStyle = rgba(T[0], 0.4); g.lineWidth = 1; g.beginPath();
      for (let i = 0; i < 26; i++) {
        const x = r() * w, y = r() * h, a = [r(), r(), r(), r(), r(), r()];
        W(x, y, 30, (px, py) => { g.moveTo(px, py); g.lineTo(px + 6 + a[0] * 5, py + (a[1] - 0.5) * 6); g.lineTo(px + 13 + a[2] * 7, py + (a[3] - 0.5) * 9); g.moveTo(px + 6 + a[0] * 5, py + (a[1] - 0.5) * 6); g.lineTo(px + 8 + a[4] * 6, py + 5 + a[5] * 4); });
      }
      g.stroke();
      for (let i = 0; i < 150; i++) {
        const x = r() * w, y = r() * h, q = 0.7 + r() * 1.5;
        W(x, y, 5, (px, py) => {
          g.fillStyle = rgba(T[0], 0.55); g.beginPath(); g.ellipse(px + 0.6, py + 0.5, q * 1.2, q * 0.8, 0, 0, 6.3); g.fill();
          g.fillStyle = T[4]; g.beginPath(); g.ellipse(px, py, q, q * 0.7, 0, 0, 6.3); g.fill();
        });
      }
      strokes(g, w, h, r, W, 500, rgba(T[1], 0.6), 0.9, 4, speck); strokes(g, w, h, r, W, 300, rgba(T[4], 0.6), 0.8, 4, speck);
    };
  },
  // snow: soft hollows in blue, bright crests, a few sparkles
  snow(T) {
    return (g, w, h, r, W) => {
      g.fillStyle = T[2]; g.fillRect(0, 0, w, h);
      dabs(g, w, h, r, W, 34, 22, 58, T[1], 0.36, 0.42); dabs(g, w, h, r, W, 40, 16, 50, T[4], 0.6, 0.42);
      for (const [col, dy, lw] of [[rgba(T[0], 0.5), 1.6, 1.8], [rgba(T[4], 0.95), 0, 1.6]]) {
        const q = rng(31);
        g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
        for (let i = 0; i < 44; i++) { const x = q() * w, y = q() * h, l = 8 + q() * 22, b = 2 + q() * 3; W(x, y, 34, (px, py) => { g.moveTo(px - l, py + dy); g.quadraticCurveTo(px, py + dy - b * 2, px + l, py + dy); }); }
        g.stroke();
      }
      g.fillStyle = '#ffffff';
      for (let i = 0; i < 130; i++) { const x = r() * w, y = r() * h; g.fillRect(x, y, 1, 1); }
    };
  },
  // bare rock for high ground
  rock(T) {
    return (g, w, h, r, W) => {
      g.fillStyle = T[2]; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 150; i++) {
        const x = r() * w, y = r() * h, q = 7 + r() * 17, a = r() * 6.3, n = 5 + ((r() * 3) | 0), up = r() < 0.5, pts = [];
        for (let k = 0; k < n; k++) { const an = a + (k / n) * 6.283, l = q * (0.65 + r() * 0.5); pts.push(Math.cos(an) * l, Math.sin(an) * l * 0.55); }
        g.fillStyle = rgba(up ? T[3] : T[1], 0.34);
        W(x, y, 26, (px, py) => { g.beginPath(); for (let k = 0; k < n; k++) g.lineTo(px + pts[k * 2], py + pts[k * 2 + 1]); g.closePath(); g.fill(); });
      }
      strokes(g, w, h, r, W, 60, rgba(T[0], 0.6), 1.1, 20, (q, x, y, k, l) => { q.moveTo(x, y); q.lineTo(x + 5 + k * 6, y - 2 + l * 5); q.lineTo(x + 9 + k * 9, y + l * 9); });
      strokes(g, w, h, r, W, 300, rgba(T[4], 0.5), 0.9, 4, speck);
    };
  },
  // black beach sand
  ash(T) {
    return (g, w, h, r, W) => {
      g.fillStyle = T[2]; g.fillRect(0, 0, w, h);
      dabs(g, w, h, r, W, 40, 14, 44, T[1], 0.4, 0.45); dabs(g, w, h, r, W, 30, 14, 40, T[3], 0.3, 0.45);
      strokes(g, w, h, r, W, 800, rgba(T[0], 0.7), 1, 4, speck); strokes(g, w, h, r, W, 500, rgba(T[4], 0.6), 0.9, 4, speck);
    };
  },
};

// ---------- paving, seen from straight above: 8 x 8 tiles, one tile is 1 x 1 ----------
const round = (g, x, y, w, h, q) => { g.beginPath(); g.roundRect(x, y, w, h, q); g.fill(); };
export const PAVE = {
  // small rounded setts in rows
  cobble(C) {
    return (g, w, h, r) => {
      g.fillStyle = C.joint; g.fillRect(0, 0, w, h);
      const n = 5, q = 1 / n;
      for (let j = 0; j < h * n; j++) for (let i = 0; i < w * n; i++) {
        const x = i * q + 0.012, y = j * q + 0.012, t = r();
        g.fillStyle = C.tones[(t * C.tones.length) | 0]; round(g, x, y, q - 0.026, q - 0.026, 0.045);
        g.fillStyle = 'rgba(255,255,255,0.22)'; round(g, x + 0.015, y + 0.012, q - 0.08, 0.03, 0.015);
      }
    };
  },
  // big slabs, two by two, some of them split
  slab(C) {
    return (g, w, h, r) => {
      g.fillStyle = C.joint; g.fillRect(0, 0, w, h);
      const one = (x, y, a, b) => {
        g.fillStyle = C.tones[(r() * C.tones.length) | 0]; round(g, x + 0.014, y + 0.014, a - 0.028, b - 0.028, 0.03);
        g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x + 0.03, y + 0.02, a - 0.06, 0.02); g.fillRect(x + 0.02, y + 0.03, 0.02, b - 0.06);
        g.fillStyle = 'rgba(70,50,40,0.1)';
        for (let k = 0; k < 5; k++) g.fillRect(x + 0.05 + r() * (a - 0.1), y + 0.05 + r() * (b - 0.1), 0.02, 0.02);
      };
      for (let j = 0; j < h * 2; j++) for (let i = 0; i < w * 2; i++) {
        const x = i / 2, y = j / 2, t = r();
        if (t < 0.16) { one(x, y, 0.25, 0.5); one(x + 0.25, y, 0.25, 0.5); } else if (t < 0.32) { one(x, y, 0.5, 0.25); one(x, y + 0.25, 0.5, 0.25); } else one(x, y, 0.5, 0.5);
      }
    };
  },
  // bricks laid in pairs, turned from pair to pair
  brick(C) {
    return (g, w, h, r) => {
      g.fillStyle = C.joint; g.fillRect(0, 0, w, h);
      const q = 0.25;
      for (let j = 0; j < h * 4; j++) for (let i = 0; i < w * 4; i++) for (let k = 0; k < 2; k++) {
        const t = C.tones[(r() * C.tones.length) | 0], up = (i + j) & 1;
        const x = i * q + (up ? k * q / 2 : 0) + 0.008, y = j * q + (up ? 0 : k * q / 2) + 0.008, a = (up ? q / 2 : q) - 0.016, b = (up ? q : q / 2) - 0.016;
        g.fillStyle = t; g.fillRect(x, y, a, b);
        g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(x, y, a, 0.014);
      }
    };
  },
  // boards of a boardwalk, with nails
  plank(C) {
    return (g, w, h, r) => {
      g.fillStyle = C.joint; g.fillRect(0, 0, w, h);
      const n = 6, q = 1 / n;
      for (let j = 0; j < h * n; j++) {
        let x = -r() * 1.2;
        const x00 = x;
        while (x < w) {
          const l = Math.min(1.2 + r() * 1.4, w + x00 + 0.0001 - x < 1.4 ? w + x00 - x : 9);
          const t = C.tones[(r() * C.tones.length) | 0];
          for (const dx of [0, w]) {
            g.fillStyle = t; g.fillRect(x + dx + 0.01, j * q + 0.012, l - 0.02, q - 0.024);
            g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(x + dx + 0.01, j * q + 0.012, l - 0.02, 0.02);
            g.strokeStyle = 'rgba(90,50,20,0.22)'; g.lineWidth = 0.012; g.beginPath(); g.moveTo(x + dx + 0.12, j * q + q * 0.55); g.lineTo(x + dx + l * 0.7, j * q + q * 0.6); g.stroke();
            g.fillStyle = 'rgba(70,40,20,0.55)'; g.fillRect(x + dx + 0.05, j * q + q * 0.4, 0.028, 0.028); g.fillRect(x + dx + l - 0.08, j * q + q * 0.4, 0.028, 0.028);
          }
          x += l;
          if (l <= 0) break;
        }
      }
    };
  },
  // the flat roofs of Rooftop City: large concrete plates, patched and stained
  roof(C) {
    return (g, w, h, r, W) => {
      g.fillStyle = C.joint; g.fillRect(0, 0, w, h);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        g.fillStyle = C.tones[(r() * C.tones.length) | 0]; g.fillRect(i + 0.012, j + 0.012, 0.976, 0.976);
        g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(i + 0.02, j + 0.02, 0.96, 0.022); g.fillRect(i + 0.02, j + 0.02, 0.022, 0.96);
      }
      for (let i = 0; i < 46; i++) {
        const x = r() * w, y = r() * h, q = 0.2 + r() * 0.8;
        g.fillStyle = r() < 0.5 ? 'rgba(60,70,95,0.07)' : 'rgba(255,255,255,0.1)';
        W(x, y, 1, (px, py) => { g.beginPath(); g.ellipse(px, py, q, q * 0.7, r() * 3, 0, 6.3); g.fill(); });
      }
      for (let i = 0; i < 520; i++) { g.fillStyle = r() < 0.5 ? 'rgba(50,60,85,0.16)' : 'rgba(255,255,255,0.25)'; g.fillRect(r() * w, r() * h, 0.022, 0.022); }
    };
  },
};

// ---------- cliff faces: 256 x 128, painted straight on ----------
// C = [darkest, dark, middle, light, lightest]
export const WALL = {
  // soil: wavering layers, stones, a root here and there
  soil(C) {
    return (g, w, h, r, W) => {
      g.fillStyle = C[2]; g.fillRect(0, 0, w, h);
      layers(g, w, h, r, C, [10, 8, 13, 7, 12, 9, 14, 8, 11, 10, 13, 13], 2.2);
      for (let i = 0; i < 74; i++) {
        const x = r() * w, y = r() * h, a = 1.6 + r() * 3.6, b = a * (0.6 + r() * 0.25), an = r() - 0.5;
        W(x, y, 6, (px, py) => {
          g.fillStyle = rgba(C[0], 0.6); g.beginPath(); g.ellipse(px + 0.6, py + 1, a, b, an, 0, 6.3); g.fill();
          g.fillStyle = r() < 0.5 ? C[3] : C[4]; g.beginPath(); g.ellipse(px, py, a, b, an, 0, 6.3); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.3)'; g.beginPath(); g.ellipse(px - a * 0.25, py - b * 0.35, a * 0.5, b * 0.35, an, 0, 6.3); g.fill();
        });
      }
      strokes(g, w, h, r, W, 26, rgba(C[0], 0.5), 1.1, 16, (q, x, y, k, l) => { q.moveTo(x, y); q.quadraticCurveTo(x + 3 - k * 6, y + 6, x + (l - 0.5) * 10, y + 9 + k * 6); });
    };
  },
  // sandstone: many thin bands, some proud of the others, with cracks between blocks
  strata(C) {
    return (g, w, h, r, W) => {
      g.fillStyle = C[2]; g.fillRect(0, 0, w, h);
      layers(g, w, h, r, C, [6, 4, 9, 5, 7, 3, 10, 6, 5, 8, 4, 7, 9, 5, 6, 10, 4, 6, 7, 7], 1.2);
      strokes(g, w, h, r, W, 46, rgba(C[0], 0.6), 1.2, 16, (q, x, y, k, l) => { q.moveTo(x, y); q.lineTo(x + (l - 0.5) * 2.5, y + 4 + k * 7); });
      strokes(g, w, h, r, W, 60, rgba(C[4], 0.55), 1, 16, (q, x, y, k) => { q.moveTo(x, y); q.lineTo(x + 4 + k * 10, y + 0.4); });
    };
  },
  // blue rock and ice in facets
  ice(C) {
    return (g, w, h, r, W) => {
      g.fillStyle = C[2]; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 130; i++) {
        const x = r() * w, y = r() * h, a = 7 + r() * 15, b = 9 + r() * 17, k = (r() * 4) | 0, sk = (r() - 0.5) * 9;
        g.fillStyle = rgba(C[k > 1 ? k + 1 : k], 0.42);
        W(x, y, 28, (px, py) => { g.beginPath(); g.moveTo(px, py - b * 0.5); g.lineTo(px + a * 0.5, py - b * 0.2 + sk * 0.3); g.lineTo(px + a * 0.35, py + b * 0.5); g.lineTo(px - a * 0.5, py + b * 0.25 - sk * 0.3); g.closePath(); g.fill(); });
      }
      strokes(g, w, h, r, W, 34, rgba(C[4], 0.8), 1.1, 20, (q, x, y, k, l) => { q.moveTo(x, y); q.lineTo(x + 4 + k * 8, y - 4 - l * 8); });
    };
  },
  // basalt: standing columns
  basalt(C) {
    return (g, w, h, r) => {
      g.fillStyle = C[1]; g.fillRect(0, 0, w, h);
      const n = 32, q = w / n;
      for (let i = 0; i < n; i++) {
        let y = -r() * 30;
        while (y < h) {
          const l = 16 + r() * 30, t = 1 + ((r() * 3) | 0), x = i * q;
          g.fillStyle = C[t]; g.fillRect(x + 0.5, y, q - 1, l - 1.2);
          g.fillStyle = rgba(C[4], 0.45); g.fillRect(x + 0.5, y, 1.6, l - 1.2); g.fillRect(x + 0.5, y, q - 1, 1.2);
          g.fillStyle = rgba(C[0], 0.5); g.fillRect(x + q - 2.4, y, 1.9, l - 1.2);
          y += l;
        }
      }
    };
  },
  // brickwork of the city's houses
  brick(C) {
    return (g, w, h, r) => {
      g.fillStyle = C[0]; g.fillRect(0, 0, w, h);
      for (let j = 0; j < h / 4; j++) for (let i = -1; i < w / 8; i++) {
        const x = i * 8 + (j & 1 ? 4 : 0);
        g.fillStyle = C[1 + ((r() * 3) | 0)]; g.fillRect(x + 0.4, j * 4 + 0.4, 7.2, 3.2);
        g.fillStyle = rgba(C[4], 0.4); g.fillRect(x + 0.4, j * 4 + 0.4, 7.2, 0.7);
      }
    };
  },
};
// horizontal layers of soil or stone whose edges waver, and meet at the sides
function layers(g, w, h, r, C, hs, amp) {
  let y = 0;
  const wav = (p) => (x) => Math.sin((x / w) * 6.283 * 2 + p) * amp + Math.sin((x / w) * 6.283 * 5 + p * 2.3) * amp * 0.6;
  let up = wav(0);
  const first = up;
  hs.forEach((dh, i) => {
    const last = i === hs.length - 1, dn = last ? first : wav(i * 1.7 + 1), y1 = last ? h : y + dh;
    g.fillStyle = C[[2, 1, 3, 2, 1, 2, 4, 2, 3, 1][i % 10]];
    g.beginPath();
    for (let x = -4; x <= w + 4; x += 4) g.lineTo(x, y + up(x));
    for (let x = w + 4; x >= -4; x -= 4) g.lineTo(x, y1 + dn(x) + 0.6);
    g.closePath(); g.fill();
    g.strokeStyle = rgba(C[4], 0.35); g.lineWidth = 0.9;
    g.beginPath(); for (let x = -4; x <= w + 4; x += 4) g.lineTo(x, y + up(x) + 0.8); g.stroke();
    g.strokeStyle = rgba(C[0], 0.4);
    g.beginPath(); for (let x = -4; x <= w + 4; x += 4) g.lineTo(x, y + up(x)); g.stroke();
    y = y1; up = dn;
  });
}

// ---------- water ----------
/** Light nets on shallow water: thin bright cells, for a pattern that repeats every w x h. */
export function caustics(col, size = 25) {
  // light on the bed of a pool: soft bright lines between cells (the ridges between each point's nearest two seeds)
  return (g, w, h, r) => {
    const nx = Math.round(w / size), ny = Math.round((h * 2) / size), P = [], cw = g.canvas.width, ch = g.canvas.height, [R, G, B, al] = col;
    for (let k = 0; k < nx * ny; k++) P.push([0.12 + r() * 0.76, 0.12 + r() * 0.76]);
    const im = g.createImageData(cw, ch), D = im.data, TAU = Math.PI * 2;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const fx = x / cw, fy = y / ch;
      const u = fx * nx + Math.sin(fy * TAU * 3 + Math.sin(fx * TAU * 2) * 1.3) * 0.16, v = fy * ny + Math.sin(fx * TAU * 4 + Math.cos(fy * TAU * 2)) * 0.16;
      const iu = Math.floor(u), iv = Math.floor(v);
      let a = 9, b = 9;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const q = P[((iv + j + ny) % ny) * nx + ((iu + i + nx) % nx)], dx = iu + i + q[0] - u, dy = iv + j + q[1] - v, d = dx * dx + dy * dy;
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
      }
      const e = Math.sqrt(b) - Math.sqrt(a), t = Math.max(0, 1 - e / 0.2), o = (y * cw + x) * 4;
      D[o] = R; D[o + 1] = G; D[o + 2] = B; D[o + 3] = 255 * al * t * t * (0.55 + 0.45 * Math.sin(fx * TAU + 1.7 * Math.sin(fy * TAU * 2)));
    }
    g.putImageData(im, 0, 0);
  };
}
export function waves(light, dark) {
  return (g, w, h, _r, W) => {
    const nx = 7, ny = 8;
    for (const [col, dy, lw] of [[dark, 2, 2], [light, 0, 1.5]]) {
      const q = rng(9);
      g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const x = ((i + (j & 1) * 0.5 + 0.1 + q() * 0.6) / nx) * w, y = ((j + 0.15 + q() * 0.7) / ny) * h, l = 8 + q() * 11, n = 1 + ((q() * 2.4) | 0);
        if (q() < 0.2) continue;
        W(x % w, y, 60, (px, py) => { for (let k = 0; k < n; k++) { const a = px + k * l * 0.95, b = py + (k & 1) * 1.6 + dy; g.moveTo(a - l * 0.5, b); g.quadraticCurveTo(a, b - 3.6, a + l * 0.5, b); } });
      }
      g.stroke();
    }
  };
}
