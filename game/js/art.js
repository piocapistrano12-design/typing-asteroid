/* Typing Asteroid: illustrated scenes, rocks and cannon. Canvas 2D only. Exposes window.Art. */
(function () {
'use strict';
const TAU = Math.PI * 2;
const LIGHT = Math.atan2(-0.8, -0.6); // screen direction toward the light: upper left
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const num = (v, d) => Number.isFinite(v) ? v : d;
const sec = s => clamp(Math.round(num(s, 0)), 0, 3);

/* ---------- random, noise, colour ---------- */
function rng(seed) {
  let a = (seed | 0) ^ 0x9e3779b9;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const PERM = new Uint16Array(1024), VAL = new Float32Array(1024);
{ const r = rng(77), p = [...Array(512).keys()]; for (let i = 511; i > 0; i--) { const j = r() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 1024; i++) { PERM[i] = p[i & 511]; VAL[i] = r(); } }
/* value noise 0..1; px (optional) = integer period in x */
function noise(x, y, px) {
  let xi = Math.floor(x), yi = Math.floor(y);
  let fx = x - xi, fy = y - yi, x1 = xi + 1;
  if (px) { xi = ((xi % px) + px) % px; x1 = (xi + 1) % px; }
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = PERM[yi & 511], b = PERM[(yi + 1) & 511]; xi &= 511; x1 &= 511;
  const p = VAL[a + xi], q = VAL[b + xi];
  const t = p + (VAL[a + x1] - p) * fx;
  return t + (q + (VAL[b + x1] - q) * fx - t) * fy;
}
function fbm(x, y, o, px) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < o; i++) { s += a * noise(x + i * 17 * (px ? 0 : 1), y + i * 9.3, px); n += a; a *= 0.5; x *= 2; y *= 2; if (px) px *= 2; }
  return s / n;
}
const hex = c => Array.isArray(c) ? c : [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => { a = hex(a); b = hex(b); return [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t); };
const css = (c, a = 1) => { c = hex(c); return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`; };
function ramp(cols) { // evenly spaced colours to a 256-entry table
  const o = new Float32Array(768), n = cols.length - 1; cols = cols.map(hex);
  for (let i = 0; i < 256; i++) { const f = i / 255 * n, k = Math.min(n - 1, f | 0); const c = mix(cols[k], cols[k + 1], f - k); o.set(c, i * 3); }
  return o;
}
function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
function pixels(w, h, fn) { const c = canvas(w, h), g = c.getContext('2d'), im = g.createImageData(c.width, c.height); fn(im.data, c.width, c.height); g.putImageData(im, 0, 0); return c; }
function vgrad(ctx, y0, y1, stops) { const g = ctx.createLinearGradient(0, y0, 0, y1); stops.forEach(s => g.addColorStop(s[0], Array.isArray(s[1]) || s[1][0] === '#' ? css(s[1], s[2] ?? 1) : s[1])); return g; }
function hgrad(ctx, x0, x1, stops) { const g = ctx.createLinearGradient(x0, 0, x1, 0); stops.forEach(s => g.addColorStop(clamp(s[0]), css(s[1], s[2] ?? 1))); return g; }
function poly(ctx, pts, fill) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } }
function ell(ctx, x, y, rx, ry, fill, a0 = 0, a1 = TAU) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, a0, a1); ctx.fillStyle = fill; ctx.fill(); }

const glows = {};
function glow(color) { // soft round light, cached per colour
  return glows[color] || (glows[color] = (() => { const c = canvas(128, 128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    [[0, 1], [0.15, 0.7], [0.4, 0.24], [0.7, 0.06], [1, 0]].forEach(s => r.addColorStop(s[0], css(color, s[1]))); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return c; })());
}
function drawGlow(ctx, color, x, y, r, a) { if (r <= 0 || a <= 0.004) return; const o = ctx.globalAlpha; ctx.globalAlpha = o * Math.min(1, a); ctx.drawImage(glow(color), x - r, y - r, r * 2, r * 2); ctx.globalAlpha = o; }

/* ---------- palettes ---------- */
const palette = [
  { sky: '#0d3f4c', ink: '#06222b', light: '#ffe3bd', accent: '#ff9468', plasma: '#ffdf5a', rock: '#94796a' },
  { sky: '#3b1630', ink: '#210c1d', light: '#ffd3a0', accent: '#ffb648', plasma: '#62f0dc', rock: '#a07468' },
  { sky: '#10201a', ink: '#08110d', light: '#f4e6a0', accent: '#e8cf48', plasma: '#ff6a8c', rock: '#838470' },
  { sky: '#1a070c', ink: '#0d0407', light: '#ffc2a8', accent: '#ff5f49', plasma: '#93ebff', rock: '#8a7680' }
];
const groundY = (w, h) => Math.round(num(h, 0) * 0.86);

/* ---------- painted relief: a silhouette filled per pixel from a tone function ---------- */
function relief(S, o) {
  const { w, s: bake } = S, s = Math.min(bake, 2200 / w), x0 = o.x0 ?? 0, x1 = o.x1 ?? w;
  const W = Math.ceil((x1 - x0) * s), top = new Float32Array(W); let mn = 1e9;
  for (let i = 0; i < W; i++) { top[i] = o.top(x0 + i / s); if (top[i] < mn) mn = top[i]; }
  const yb = o.bottom; mn = Math.floor(mn) - 1; if (yb - mn < 1 || W < 1) return;
  const L = ramp(o.ramp), hz = hex(o.haze || '#000000'), ha = o.hazeAmt || 0, hp = o.hazePow || 1.5, R = rng(W + (o.seed || 0));
  const c = pixels(W, (yb - mn) * s, (d, W, H) => {
    for (let j = 0, k = 0; j < H; j++) { const y = mn + j / s;
      for (let i = 0; i < W; i++, k += 4) {
        const dep = y - top[i], cov = dep * s + 0.5; if (cov <= 0) continue;
        const x = x0 + i / s; let v = o.tone(x, y, dep, top[i]);
        if (o.edge) v += o.edge * Math.exp(-dep / (o.edgeW || 2.5));
        v += (R() - 0.5) * 0.03;
        const q = (clamp(v) * 255 | 0) * 3; let r = L[q], g = L[q + 1], b = L[q + 2];
        if (ha) { const m = ha * Math.pow(clamp((y - mn) / (yb - mn)), hp); r += (hz[0] - r) * m; g += (hz[1] - g) * m; b += (hz[2] - b) * m; }
        d[k] = r; d[k + 1] = g; d[k + 2] = b; d[k + 3] = cov >= 1 ? 255 : cov * 255;
      } } });
  S.g.drawImage(c, x0, mn, W / s, c.height / s);
}
/* mountain spurs: each crest is a crisp edge, lit on its left, in shadow on its right */
function slopes(f, sy, gain = 1) {
  const spur = (x, y, o) => { const p = x + noise(x * 0.4 + o, y * 0.4) * 2.6 + (noise(x * 0.3 + o, y * 1.7) - 0.5) * 0.75 + (noise(o + 3, y * 6) - 0.5) * 0.09, i = Math.floor(p), s = p - i, a = 0.55 + 0.45 * VAL[(i + 77) & 511], m = 0.42 + 0.22 * VAL[(i + 311) & 511];
    return (s < m ? lerp(-0.5, -0.12, s / m) : lerp(0.02, 0.5, smooth(m, 0.97, s))) * a; };
  return (x, y) => { const u = x * f, v = y * f * sy; return 0.5 + gain * (spur(u * 0.8, v, 5) * 0.62 + spur(u * 1.7 + v * 1.1, v * 1.5, 40) * 0.24 + (noise(u * 7, v * 9) - 0.5) * 0.1); };
}
/* jungle canopy: overlapping crowns, each lit on its upper left */
function canopy(f) {
  return (x, y) => { const u = x * f, v = y * f * 1.5, iy = Math.floor(v), ix = Math.floor(u); let top = -9, out = 0.12;
    for (let j = -1; j < 3; j++) for (let i = -1; i < 2; i++) { const q = PERM[(PERM[(iy + j) & 511] + ix + i) & 511], cy = iy + j + VAL[q], dx = u - ix - i - VAL[q + 300], dy = v - cy, rr = 0.72 + 0.3 * VAL[q + 200], d = dx * dx + dy * dy * 0.8 + (noise(u * 5, v * 5) - 0.5) * 0.22; if (d < rr * rr && cy > top) { top = cy; out = 0.42 - (dx * 0.42 + dy * 0.5) * 0.62 - d * 0.16 + (VAL[q + 100] - 0.5) * 0.16; } }
    return out + (noise(u * 9, v * 9) - 0.5) * 0.1; };
}
function grain(S) {
  const R = rng(9), t = pixels(256, 256, d => { for (let i = 0; i < d.length; i += 4) { const v = R() < 0.5 ? 0 : 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = R() * R() * 14; } });
  const g = S.g; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = g.createPattern(t, 'repeat'); g.fillRect(0, 0, g.canvas.width, g.canvas.height); g.restore();
}
function sky(S, stops) { S.g.fillStyle = vgrad(S.g, 0, S.hz, stops); S.g.fillRect(0, 0, S.w, S.h); }
function stars(S, n, maxY, color, seed) {
  const R = rng(seed), g = S.g; S.tw = [];
  n = Math.round(n * clamp(S.w * S.h / 1e6, 0.4, 2));
  for (let i = 0; i < n; i++) { const x = R() * S.w, f = Math.pow(R(), 1.5), y = f * maxY, m = Math.pow(R(), 6), r = 0.45 + m * 1.3, a = (1 - f) * (0.25 + 0.6 * R());
    if (m > 0.35 && S.tw.length < 26) S.tw.push([x, y, r, R() * 9, 0.8 + R() * 1.6, a]);
    else ell(g, x, y, r, r, css(color, a)); }
  S.starColor = css(color);
}
/* horizontally looping cloud sheet */
function clouds(S, o) {
  const W = Math.max(S.w, 900) * 1.2, H = o.h, q = Math.min(0.5, 700 / W), P = o.per || 5, li = hex(o.light), sh = hex(o.shade);
  const c = pixels(W * q, H * q, (d, cw, ch) => { for (let j = 0, k = 0; j < ch; j++) for (let i = 0; i < cw; i++, k += 4) {
    const x = i / cw * P, y = j / ch * o.vy + o.seed, v = j / ch, wx = noise(x * 2, y * 2, P * 2) * 0.7;
    const n = fbm(x + wx, y + wx * 0.6, 4, P), m = fbm(x + wx - 0.07, y + wx * 0.6 - 0.16, 3, P);
    const band = smooth(0, o.fade || 0.35, v) * smooth(1, 1 - (o.fade || 0.35), v), a = smooth(o.cut, o.cut + o.soft, n * lerp(0.75, 1, band)) * band;
    const t = clamp(0.45 + (n - m) * 4.5 + (o.under || 0) * (v - 0.5));
    d[k] = lerp(sh[0], li[0], t); d[k + 1] = lerp(sh[1], li[1], t); d[k + 2] = lerp(sh[2], li[2], t); d[k + 3] = a * o.a * 255;
  } });
  return { c, W, H, y: o.y, v: o.v, off: o.off || 0 };
}
function drawClouds(ctx, S, cl, t) { let x = -(((t * cl.v + cl.off * cl.W) % cl.W) + cl.W) % cl.W; for (; x < S.w; x += cl.W) ctx.drawImage(cl.c, x, cl.y, cl.W + 1, cl.H); }

/* landing pad under the cannon */
function pad(S, cols) {
  const g = S.g, x = S.w / 2, y = S.gy + 3 * S.u, r = Math.max(92, 112 * S.u), k = r / 112;
  g.save(); g.translate(x, y); g.scale(k, k);
  ell(g, 30, 14, 142, 20, css(cols[3], 0.4));
  ell(g, 0, 11, 114, 17, css(cols[2])); ell(g, 0, 6, 114, 17, hgrad(g, -114, 114, [[0, cols[0]], [0.35, cols[1]], [1, cols[2]]]));
  ell(g, 0, 3, 110, 15.5, hgrad(g, -110, 110, [[0, mix(cols[0], cols[1], 0.4)], [0.6, cols[1]], [1, mix(cols[1], cols[2], 0.7)]]));
  g.strokeStyle = css(cols[2], 0.6); g.lineWidth = 1.4; g.beginPath(); g.ellipse(0, 3, 90, 11.5, 0, 0, TAU); g.stroke();
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; g.beginPath(); g.moveTo(Math.cos(a) * 92, 3 + Math.sin(a) * 11.8); g.lineTo(Math.cos(a) * 108, 3 + Math.sin(a) * 14.8); g.stroke(); }
  g.restore();
}

/* ---------- sector 0: tropical coast, first light ---------- */
function palm(g, x, y, H, lean, k, c, seed) {
  const R = rng(seed), N = 26, pt = t => [x + lean * H * (t * t * 0.9 + 0.1 * t), y - H * t + H * 0.05 * t * t];
  const tw = 0.028 * H * k;
  for (let i = 0; i < N; i++) { const a = pt(i / N), b = pt((i + 1) / N), wa = tw * (1.15 - 0.55 * i / N + 0.6 * Math.exp(-i / 1.6)), wb = tw * (1.15 - 0.55 * (i + 1) / N + 0.6 * Math.exp(-(i + 1) / 1.6));
    poly(g, [[a[0] - wa, a[1]], [a[0] + wa, a[1]], [b[0] + wb, b[1] - 0.6], [b[0] - wb, b[1] - 0.6]], css(c.dark));
    poly(g, [[a[0] - wa, a[1]], [a[0] - wa * 0.25, a[1] + wa * 0.3], [b[0] - wb * 0.3, b[1] - 0.6], [b[0] - wb, b[1] - 0.6]], css(mix(c.trunk, c.light, 0.15 + 0.5 * i / N))); }
  const [cx, cy] = pt(1), n = 12;
  const fr = [...Array(n).keys()].map(i => ({ a: -Math.PI * (0.02 + 0.96 * (i + 0.5) / n) + (R() - 0.5) * 0.34, l: H * k * (0.33 + 0.2 * R()), z: R() })).concat([0.35, 2.75, 0.85, 2.3].map(a => ({ a: a, l: H * k * 0.27, z: -1 })));
  fr.sort((p, q) => p.z - q.z);
  for (const f of fr) {
    const dx = Math.cos(f.a), dy = Math.sin(f.a), M = 24, sag = f.l * (0.3 + 0.4 * Math.abs(dx) + 0.25 * R());
    const q = t => [cx + dx * f.l * t, cy + dy * f.l * t * (1 - 0.25 * t) + sag * t * t];
    const lit = clamp(0.3 - dx * 0.4 - dy * 0.35), col = mix(mix(c.dark, c.leaf, 0.25 + f.z * 0.4), c.light, lit * 0.35), col2 = mix(col, c.dark, 0.5);
    for (const side of [1, -1]) { g.fillStyle = css(side * dx < 0 ? col : col2); g.beginPath();
      for (let i = 1; i <= M; i++) { const t = i / M, a = q(t), b = q(t - 0.035), len = f.l * 0.3 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.13)), 0.8);
        const tx = a[0] - b[0], ty = a[1] - b[1], m = Math.hypot(tx, ty) || 1, nx = -ty / m * side, ny = tx / m * side;
        const ex = a[0] + (nx * 0.62 + tx / m * 0.75) * len, ey = a[1] + (ny * 0.62 + ty / m * 0.75 + 0.35) * len;
        g.moveTo(b[0], b[1]); g.quadraticCurveTo((a[0] + ex) / 2 + nx * len * 0.12, (a[1] + ey) / 2 + ny * len * 0.12, ex, ey); g.lineTo(a[0], a[1]); }
      g.fill(); }
    g.strokeStyle = css(mix(col, c.light, 0.35 + lit * 0.4)); g.lineWidth = Math.max(0.6, H * k * 0.006); g.beginPath(); for (let i = 0; i <= 10; i++) { const p = q(i / 10); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.stroke();
  }
  for (const [a, b] of [[-0.9, 0.9], [0.9, 1.1], [0, 1.9]]) { const px = cx + a * tw, py = cy + b * tw, r = tw * 0.95; ell(g, px, py, r, r, css(c.dark)); ell(g, px - r * 0.3, py - r * 0.35, r * 0.4, r * 0.35, css(mix(c.dark, c.light, 0.3))); }
}
function observatory(g, x, y, k, S) {
  g.save(); g.translate(x, y); g.scale(k, k);
  const wall = hgrad(g, -26, 26, [[0, '#ffe6c4'], [0.3, '#e9c7a6'], [0.62, '#8f9a90'], [1, '#3e6468']]);
  g.fillStyle = hgrad(g, 20, 62, [[0, '#d9b99b'], [0.35, '#7e8f89'], [1, '#365a60']]); g.fillRect(18, -17, 44, 20); g.fillStyle = '#28505a'; g.fillRect(16, -20, 48, 3.5);
  g.fillStyle = wall; g.fillRect(-26, -26, 52, 30);
  g.fillStyle = '#f7d9b4'; g.fillRect(-29, -29, 40, 4); g.fillStyle = '#4c7072'; g.fillRect(11, -29, 18, 4);
  g.beginPath(); g.arc(0, -29, 26, Math.PI, 0); g.closePath(); const d = g.createRadialGradient(-12, -46, 2, -2, -30, 34); [[0, '#fff6e2'], [0.35, '#f3d3ae'], [0.7, '#9aa297'], [1, '#3d666b']].forEach(s => d.addColorStop(s[0], s[1])); g.fillStyle = d; g.fill();
  g.save(); g.clip(); g.strokeStyle = 'rgba(40,80,90,.35)'; g.lineWidth = 0.8; for (const e of [8, 17, 24]) { g.beginPath(); g.ellipse(0, -29, e, 26, 0, Math.PI, TAU); g.stroke(); }
  poly(g, [[-11, -60], [-3, -60], [-2, -29], [-10, -29]], '#12333c'); g.restore();
  g.save(); g.translate(-7, -46); g.rotate(-0.5); g.fillStyle = hgrad(g, -4, 4, [[0, '#ffe9c9'], [0.5, '#a9907a'], [1, '#234a53']]); g.fillRect(-3.6, -20, 7.2, 24); g.fillStyle = '#17383f'; g.fillRect(-4.4, -22, 8.8, 3); g.restore();
  g.fillStyle = '#17383f'; g.fillRect(-4, -12, 8, 15); g.fillStyle = '#ffd98a'; for (const wx of [-18, 11, 28, 38, 48]) g.fillRect(wx, -13, 5, 6);
  g.restore(); S.blink.push([x + 60 * k, y - 23 * k, 2.2 * k, '#ff7a5c', 0]);
}
function scene0(S) {
  const { g, w, h, u, gy } = S, hz = S.hz = h * 0.735, sx = w * 0.24;
  sky(S, [[0, '#0a3340'], [0.3, '#0f4654'], [0.55, '#1f6469'], [0.72, '#4f8a80'], [0.84, '#b0ab88'], [0.93, '#f0b98b'], [1, '#ffd2a0']]);
  drawGlow(g, '#ffb27c', sx, hz, w * 0.45 + 200 * u, 0.55); drawGlow(g, '#ffe3b4', sx, hz, 260 * u, 0.7);
  stars(S, 210, h * 0.5, '#fff3dc', 3);
  // waning moon, lit from the upper left
  const mx = w * 0.79, my = h * 0.2, mr = 44 * u; drawGlow(g, '#9fd0c4', mx, my, mr * 3, 0.22);
  const mk = 2 * S.s, mc = canvas(mr * 2 * mk + 4, mr * 2 * mk + 4), m = mc.getContext('2d'); m.scale(mk, mk); m.translate(mr + 1 / mk, mr + 1 / mk);
  ell(m, 0, 0, mr, mr, '#cfd8bf'); for (const [a, b, r] of [[-0.6, -0.35, 0.15], [-0.28, -0.74, 0.12], [-0.76, 0.06, 0.09], [-0.42, -0.55, 0.06], [-0.62, 0.42, 0.13]]) ell(m, a * mr, b * mr, r * mr, r * mr, 'rgba(60,125,125,.35)');
  m.globalCompositeOperation = 'destination-out'; ell(m, mr * 0.42, mr * 0.4, mr * 1.02, mr * 1.02, '#000'); g.drawImage(mc, mx - mr, my - mr, mc.width / mk, mc.height / mk);
  ell(g, sx, hz - 12 * u, 40 * u, 40 * u, vgrad(g, hz - 52 * u, hz, [[0, '#fff4d8'], [1, '#ffd38f']]));
  // far islands
  const isl = (cx, hw, ht, sd) => x => { const t = Math.abs(x - cx) / hw; return t >= 1 ? hz + 9 : hz + 1 - ht * Math.pow(1 - t * t, 1.3) * (0.62 + 0.55 * fbm(x * 0.022 / u + sd, sd, 4)); };
  const i1 = isl(w * 0.5, 170 * u + w * 0.08, 74 * u, 4), i2 = isl(w * 0.03, 150 * u, 66 * u, 8), i3 = isl(w * 0.7, 190 * u + w * 0.05, 118 * u, 12);
  relief(S, { top: x => Math.min(i1(x), i2(x)), bottom: hz + 1, ramp: ['#7ba198', '#a4b49b', '#e6c49c'], haze: '#ffd2a0', hazeAmt: 0.6, tone: slopes(0.02 / u, 0.7, 0.7), edge: 0.15 });
  relief(S, { top: i3, bottom: hz + 1, ramp: ['#3d7a7c', '#5b928a', '#d9b991'], haze: '#e9c39a', hazeAmt: 0.5, tone: slopes(0.02 / u, 0.7, 0.9), edge: 0.25 });
  // sea
  const sea = ramp(['#0d4250', '#1c6670', '#5f9a90', '#f3bd8c', '#fff0cd']);
  const sw = Math.min(1600, w * S.s), q = sw / w, c = pixels(sw, (h * 0.93 - hz) * q, (d, W, H) => { for (let j = 0, k = 0; j < H; j++) { const v = j / H, pz = 1 / (v + 0.06);
    for (let i = 0; i < W; i++, k += 4) { const x = i / q, X = (x - sx) / u, n = noise(X * 0.012 * pz + 40, pz * 9) * 0.6 + noise(X * 0.035 * pz, pz * 21 + 7) * 0.4;
      const col = Math.exp(-Math.pow(X / (46 + v * 210), 2)), b = 0.6 * Math.pow(1 - v, 2.2) + 0.12 + (n - 0.5) * lerp(0.4, 0.22, v) + col * smooth(0.46, 0.62, n) * 0.62 + (n > 0.68 ? 0.09 : 0);
      const e = (clamp(b) * 255 | 0) * 3; d[k] = sea[e]; d[k + 1] = sea[e + 1]; d[k + 2] = sea[e + 2]; d[k + 3] = 255; } } });
  g.drawImage(c, 0, hz, w, h * 0.93 - hz);
  const R = rng(5); S.glint = []; for (let i = 0; i < 46; i++) { const v = Math.pow(R(), 1.3), y = hz + 2 + v * (gy - hz); S.glint.push([sx + (R() - 0.5) * (60 + v * 300) * u, y, (3 + v * 16) * u * (0.5 + R()), 0.8 + v * 1.4, R() * 9, 1 + R() * 2]); }
  // right headland with observatory
  const hs = canopy(0.062 / u), cl = slopes(0.045 / u, 0.6, 0.9);
  const hx = Math.max(w * 0.66, w - 420 * u), hd = x => { const t = clamp((x - hx) / (w - hx)); return h * 0.832 - h * 0.03 * smooth(0, 0.06, t) - (h * 0.115) * smooth(0, 0.62, t) - 14 * u * smooth(0.5, 1, t) - 16 * u * (fbm(x * 0.03 / u, 3, 4) - 0.5) * smooth(0, 0.25, t); };
  relief(S, { x0: hx, top: hd, bottom: h * 0.83, ramp: ['#0b3541', '#1b5558', '#4f8169', '#efb886'], haze: '#4f8f8b', hazeAmt: 0.35, tone: (x, y, d) => y > h * 0.8 - 6 * u + 9 * u * noise(x * 0.05 / u, 4) ? cl(x, y) * 0.62 : hs(x, y) * 0.9 + 0.1 * smooth(30 * u, 0, d), edge: 0.45, edgeW: 3 * u });
  const ox = w - Math.min(130 * u, w * 0.17), ok = 1.02 * u; observatory(g, ox, hd(ox) + 4 * u, ok, S);
  const pc = { dark: '#0a2f39', trunk: '#4a5c53', leaf: '#1e6257', light: '#ffc48f' };
  for (const [f, H, l] of [[0.3, 62, 0.25], [0.42, 78, -0.2], [0.5, 56, 0.3]]) { const x = lerp(hx, w, f); palm(g, x, hd(x) + 5 * u, H * u, l, 1.25, pc, f * 99 | 0); }
  // left cape
  const cw = Math.min(330 * u, w * 0.42), cp = x => h * 0.845 + h * 0.03 * smooth(0.9, 1, x / cw) - h * 0.05 * smooth(1, 0.15, x / cw) - 12 * u * (fbm(x * 0.04 / u, 9, 3) - 0.4);
  relief(S, { x1: cw, top: cp, bottom: h * 0.87, ramp: ['#082c37', '#144a4e', '#3f7462', '#e8a97b'], tone: (x, y) => hs(x, y) * 0.85, edge: 0.3, edgeW: 3 * u });
  // beach and grass
  const gr = x => gy - 3 * u - 9 * u * Math.pow(Math.abs(x / w - 0.5) * 2, 2) + 6 * u * (fbm(x * 0.012 / u, 5, 3) - 0.5);
  relief(S, { top: gr, bottom: h, ramp: ['#062029', '#0d3a41', '#2f6257', '#b98f6d', '#ffd9a6'], edge: 0.4, edgeW: 4 * u, tone: (x, y, d) => { const n = fbm(x * 0.012 / u, y * 0.05 / u, 4), v = d / (h - gy);
    return lerp(0.66, 0.13, smooth(0.02, 0.45, v + (n - 0.5) * 0.45)) + (noise(x * 0.12 / u, y * 0.4 / u) - 0.5) * 0.13 - 0.06 * v; } });
  pad(S, ['#ffe0b4', '#a99a80', '#2c4f50', '#04191f']);
  palm(g, w * 0.085, gy + 14 * u, 250 * u, 0.1, 1, pc, 7); palm(g, w * 0.085 + 34 * u, gy + 20 * u, 176 * u, 0.34, 1.05, pc, 21);
  S.cl = [clouds(S, { y: h * 0.42, h: h * 0.3, light: '#ffd0a2', shade: '#5f9089', cut: 0.52, soft: 0.2, a: 0.6, vy: 5, seed: 3, v: 2.2, per: 4 }), clouds(S, { y: h * 0.02, h: h * 0.42, light: '#4f8d8d', shade: '#1b5a64', cut: 0.54, soft: 0.25, a: 0.4, vy: 5, seed: 31, v: 1.2, per: 3 })];
}
function leafClump(g, x, y, r, dir, c, seed) {
  const R = rng(seed);
  for (let i = 0; i < 13; i++) { const a = -Math.PI / 2 + dir * (i / 12 - 0.35) * 1.7 + (R() - 0.5) * 0.25, l = r * (0.6 + 0.45 * R()), ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l, wv = l * 0.13, nx = -Math.sin(a) * wv, ny = Math.cos(a) * wv, dr = l * 0.25;
    const mxp = (x + ex) / 2, myp = (y + ey) / 2 - dr * 0.7, lit = clamp(0.5 - Math.cos(a) * 0.5), col = mix(c[0], c[1], 0.2 + 0.7 * R());
    for (const s of [1, -1]) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mxp + nx * s * 1.8, myp + ny * s * 1.8, ex, ey + dr); g.quadraticCurveTo(mxp, myp, x, y); g.fillStyle = css(s * nx < 0 ? mix(col, c[2], 0.12 + 0.3 * lit) : mix(col, c[0], 0.5)); g.fill(); }
    g.strokeStyle = css(c[2], 0.35); g.lineWidth = Math.max(0.6, r * 0.007); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mxp, myp, ex, ey + dr); g.stroke(); }
}
function front0(S) { const { g, w, h, u } = S, c = ['#041a21', '#0f4246', '#ffb98a']; leafClump(g, -8 * u, h + 14 * u, 135 * u, 1, c, 4); leafClump(g, w + 8 * u, h + 14 * u, 135 * u, -1, c, 9); if (w > 800) { leafClump(g, w * 0.13, h + 24 * u, 84 * u, 1, c, 14); leafClump(g, w * 0.87, h + 24 * u, 88 * u, -1, c, 19); } }

/* ---------- sector 1: red desert, dusk ---------- */
function mesaLayer(S, list, base, cols, o) {
  const u = S.u, at = x => { let y = base + 2, m = null; for (const b of list) { const t = (x - b[0]) / b[1], a = Math.abs(t); let H;
      const rag = (noise(x * 0.09 / u, b[0]) - 0.5) * 0.1;
      if (a + rag < 1) H = b[2] * (1 - (a > 0.72 ? 0.13 : 0) - (noise(x * 0.05 / u, b[2]) - 0.5) * 0.05); else H = b[2] * 0.42 * Math.pow(clamp(1 - (a - 1) / 1.1), 1.35);
      if (base - H < y) { y = base - H; m = b; } } return [y, m]; };
  let lx = NaN, lm = null; const tops = x => at(x)[0];
  const sl = slopes(0.05 / u, 0.5, 1);
  relief(S, { top: tops, bottom: S.hz + 40 * u, ramp: cols, haze: o.haze, hazeAmt: o.hazeAmt, hazePow: 2.2, edge: 0.3, edgeW: 2.2 * u, tone: (x, y) => {
    if (x !== lx) { lx = x; lm = at(x)[1]; } if (!lm) return 0.4;
    const t = (x - lm[0]) / lm[1], v = (base - y) / lm[2], fl = noise(x * 0.11 / u, y * 0.012 / u + lm[0]), split = 0.22 + (noise(y * 0.045 / u, lm[0]) - 0.5) * 0.3 + (noise(y * 0.2 / u, lm[0]) - 0.5) * 0.07, bt = Math.abs(((x - lm[0]) * 0.055 / u + noise(x * 0.03 / u, lm[0]) * 1.4) % 1);
    const st = noise(3, v * 13 + noise(x * 0.01 / u, 2) * 0.6);
    if (v > 0.41) return (t < split ? 0.7 - fl * 0.12 + 0.06 - 0.17 * smooth(0.62, 0.78, bt) * smooth(1, 0.94, bt) * noise(x * 0.04 / u, y * 0.02 / u) : 0.24 + fl * 0.1 - 0.08 * smooth(0.6, 0.8, bt)) + (st - 0.5) * 0.24 - 0.12 * smooth(0.52, 0.41, v);
    return (t < split * 1.4 ? 0.62 : 0.3) + (sl(x, y) - 0.5) * 0.34 + (st - 0.5) * 0.1;
  } });
}
function dish(g, x, y, k, rot, S, ph) {
  g.save(); g.translate(x, y); g.scale(k, k);
  g.strokeStyle = '#3a1528'; g.lineWidth = 3; g.beginPath(); g.moveTo(-16, 0); g.lineTo(-3, -36); g.moveTo(16, 0); g.lineTo(3, -36); g.moveTo(-11, -13); g.lineTo(13, -9); g.moveTo(-6, -26); g.lineTo(11, -14); g.stroke();
  g.strokeStyle = '#f0a070'; g.lineWidth = 1; g.beginPath(); g.moveTo(-17, 0); g.lineTo(-4, -36); g.stroke();
  g.fillStyle = hgrad(g, -20, 20, [[0, '#d98663'], [0.45, '#8c4348'], [1, '#3a1528']]); g.fillRect(-20, -3, 40, 6);
  g.translate(0, -42); g.fillStyle = '#4a1d30'; g.fillRect(-6, -6, 12, 13); g.rotate(rot);
  g.beginPath(); g.moveTo(-34, -13); g.bezierCurveTo(-26, 9, 26, 9, 34, -13); g.closePath(); g.fillStyle = hgrad(g, -34, 34, [[0, '#ffd9ae'], [0.3, '#d28a70'], [0.7, '#7a3a48'], [1, '#3f1830']]); g.fill();
  const inn = hgrad(g, -34, 34, [[0, '#5c2536'], [0.45, '#a9584f'], [0.85, '#f3b78a'], [1, '#ffe2ba']]); ell(g, 0, -13, 34, 8.5, inn);
  g.strokeStyle = 'rgba(70,25,45,.4)'; g.lineWidth = 0.8; for (const e of [0.4, 0.72]) { g.beginPath(); g.ellipse(0, -12.4, 34 * e, 8.5 * e, 0, 0, TAU); g.stroke(); }
  g.strokeStyle = '#ffe2ba'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(0, -13, 34, 8.5, 0, Math.PI * 0.8, Math.PI * 1.9); g.stroke();
  g.strokeStyle = '#4a1d30'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-20, -12); g.lineTo(0, -40); g.lineTo(20, -12); g.moveTo(2, -7); g.lineTo(0, -40); g.stroke(); ell(g, 0, -41, 3.6, 3, '#ffcf9c'); ell(g, 1, -40, 2.4, 2, '#7a3a48');
  g.restore(); S.blink.push([x + Math.sin(rot) * 44 * k, y - 42 * k - Math.cos(rot) * 44 * k, 2.2 * k, '#ff5b45', ph]);
}
function cactus(g, x, y, k, c) {
  const arm = (pts, wd) => { g.lineCap = 'round'; g.lineJoin = 'round'; const go = (dx, l, col) => { g.strokeStyle = css(col); g.lineWidth = l; g.beginPath(); g.moveTo(x + (pts[0][0] + dx) * k, y + pts[0][1] * k); for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(x + (pts[i][0] + dx) * k, y + pts[i][1] * k, x + (pts[i + 1][0] + dx) * k, y + pts[++i][1] * k); g.stroke(); };
    go(0, wd * k, c[0]); go(-wd * 0.18, wd * 0.52 * k, c[1]); go(-wd * 0.36, wd * 0.14 * k, c[2]); };
  arm([[0, 4], [0, -30], [0, -66]], 13); arm([[0, -24], [-21, -22], [-20, -46]], 8.5); arm([[0, -32], [19, -32], [18, -55]], 8);
}
function scene1(S) {
  const { g, w, h, u, gy } = S, hz = S.hz = h * 0.76;
  sky(S, [[0, '#2c1129'], [0.28, '#471a35'], [0.52, '#74283f'], [0.7, '#a83f44'], [0.84, '#de6c49'], [0.94, '#f79a5b'], [1, '#ffc27a']]);
  drawGlow(g, '#ffc884', w * 0.16, hz, w * 0.35 + 240 * u, 0.6);
  stars(S, 190, h * 0.44, '#ffe9d2', 8);
  // ringed planet, dim enough to read labels on
  const px = w * (w > 700 ? 0.77 : 0.74), py = h * 0.23, pr = Math.min(74 * u, w * 0.13);
  const ring = f => { g.save(); g.translate(px, py); g.rotate(-0.36); for (const [r, a, lw] of [[1.95, 0.5, 0.1], [1.72, 0.7, 0.2], [1.47, 0.35, 0.08]]) { g.strokeStyle = hgrad(g, -pr * 2, pr * 2, [[0, '#f2a77c', a], [0.55, '#b4595a', a], [1, '#5c2440', a]]); g.lineWidth = pr * lw; g.beginPath(); g.ellipse(0, 0, pr * r, pr * r * 0.24, 0, f ? 0 : Math.PI, f ? Math.PI : TAU); g.stroke(); } g.restore(); };
  drawGlow(g, '#e9795f', px, py, pr * 2.6, 0.2); ring(0);
  g.save(); g.beginPath(); g.arc(px, py, pr, 0, TAU); g.clip(); g.translate(px, py); g.rotate(-0.36);
  ['#b9685c', '#a4534f', '#c47a64', '#96484c', '#ad5c55', '#8a3f49', '#9d4e50'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.ellipse(0, pr * (-1 + i * 0.3), pr * 1.4, pr * 0.34, 0, 0, TAU); g.fill(); });
  g.rotate(0.36); const sh = g.createRadialGradient(-pr * 0.5, -pr * 0.55, pr * 0.2, -pr * 0.25, -pr * 0.3, pr * 1.45); [[0, '#ffc39a', 0.5], [0.4, '#a04a50', 0.05], [0.75, '#3c1631', 0.72], [1, '#371430', 0.95]].forEach(s => sh.addColorStop(s[0], css(s[1], s[2]))); g.fillStyle = sh; g.fillRect(-pr, -pr, pr * 2, pr * 2); g.restore(); ring(1);
  // mesas, far to near
  const wide = w > 700;
  mesaLayer(S, [[w * 0.1, 60 * u, 70 * u], [w * 0.33, 34 * u, 92 * u], [w * 0.47, 80 * u, 54 * u], [w * 0.66, 46 * u, 84 * u], [w * 0.9, 90 * u, 66 * u]], hz, ['#c65a4b', '#dd774f', '#ffb878'], { haze: '#ffb873', hazeAmt: 0.65 });
  mesaLayer(S, [[w * 0.2, 74 * u, 118 * u], [w * 0.2 + 118 * u, 17 * u, 88 * u], [w * 0.74, 100 * u, 104 * u], [w * 0.74 - 150 * u, 15 * u, 74 * u]], hz + 12 * u, ['#7c2c40', '#a94245', '#ef8a58', '#ffc288'], { haze: '#ea7d52', hazeAmt: 0.6 });
  mesaLayer(S, [[wide ? w * 0.015 : -20 * u, 120 * u, 172 * u], [w + 6 * u, 92 * u, 178 * u], [w - 142 * u, 20 * u, 116 * u]], hz + 34 * u, ['#4a1833', '#6f263c', '#cf5f4c', '#ffb07c'], { haze: '#b94c49', hazeAmt: 0.55 });
  // dunes
  const dune = (base, amp, f, sd) => x => base - amp * (0.5 + 0.5 * Math.sin(x * f / u + sd + 1.1 * Math.sin(x * f * 0.37 / u + sd * 2)));
  const dt = (k, sd) => (x, y, d) => { const X = x / u, Y = d / u, p = Y * k * (1 / (1 + Y * 0.02)) - X * 0.0042 + 1.2 * noise(X * 0.0035 + sd, Y * 0.01) + sd, s = p - Math.floor(p), cr = smooth(0, 0.045, s) * (1 - smooth(0.4, 1, s) * 0.62);
    return 0.3 + 0.42 * cr + (noise(X * 0.02 + Y * 0.12, Y * 0.42 + noise(X * 0.02, Y * 0.05) * 3) - 0.5) * 0.1; };
  relief(S, { top: dune(hz + 22 * u, 14 * u, 0.0075, 1), bottom: h * 0.9, ramp: ['#7a2b40', '#a84144', '#e87f52', '#ffc88a'], haze: '#8f3542', hazeAmt: 0.5, tone: dt(0.022, 2), edge: 0.22, edgeW: 3 * u });
  const d2 = dune(hz + 50 * u, 20 * u, 0.0061, 4.1);
  const dx = wide ? w * 0.69 : w * 0.7; for (const [f, k, r] of [[0, 0.62, -0.55], [96, 0.82, -0.6], [218, 1.12, -0.5]]) { const x = dx + f * u * (wide ? 1 : 0.42); if (x < w - 10) dish(g, x, d2(x) + 8 * u, k * u * (wide ? 1.05 : 0.8), r, S, f * 0.01); }
  relief(S, { top: d2, bottom: h, ramp: ['#54193a', '#80293f', '#ca5a49', '#ffb37a'], tone: dt(0.019, 5.3), edge: 0.3, edgeW: 3.5 * u });
  relief(S, { top: x => gy - 4 * u - 12 * u * Math.pow(Math.abs(x / w - 0.5) * 2, 1.6) - 5 * u * Math.sin(x * 0.006 / u + 1), bottom: h, ramp: ['#280d22', '#4d1730', '#8f343f', '#e98556', '#ffd49a'], edge: 0.34, edgeW: 4 * u, tone: (x, y, d) => dt(0.016, 8.2)(x, y, d) * lerp(0.95, 0.35, smooth(0, h - gy, d)) });
  pad(S, ['#ffc990', '#b0665a', '#4c1b34', '#1c0718']);
  const cc = ['#2b0f26', '#6a2b3c', '#ff9f6c']; cactus(g, w * 0.13, gy + 10 * u, 1.25 * u, cc); if (wide) { cactus(g, w * 0.2, gy + 2 * u, 0.7 * u, cc); cactus(g, w * 0.93, gy + 14 * u, 1.05 * u, cc); }
  S.cl = [clouds(S, { y: h * 0.4, h: h * 0.32, light: '#ff9d68', shade: '#8a3145', cut: 0.53, soft: 0.16, a: 0.72, vy: 7, seed: 13, v: 2, per: 3, under: 0.8 }), clouds(S, { y: h * 0.04, h: h * 0.42, light: '#96404c', shade: '#4d1c38', cut: 0.55, soft: 0.22, a: 0.45, vy: 6, seed: 57, v: 1.1, per: 3 })];
}
/* chunky faceted boulder or ice block */
function block(g, x, y, bw, bh, c, seed) {
  const R = rng(seed), j = a => (R() - 0.5) * a * bw, tl = [x - bw * 0.42 + j(0.1), y - bh * 0.72 + j(0.1)], tp = [x - bw * 0.08 + j(0.12), y - bh], tr = [x + bw * 0.34 + j(0.1), y - bh * 0.78], bl = [x - bw * 0.55, y + 4], br = [x + bw * 0.55, y + 4], m = [x + bw * 0.04 + j(0.08), y - bh * 0.6], mb = [x + bw * 0.1, y + 4], r2 = [x + bw * 0.5, y - bh * 0.36];
  poly(g, [bl, [x - bw * 0.58, y - bh * 0.3], tl, tp, tr, r2, br], css(c[0]));
  poly(g, [bl, [x - bw * 0.58, y - bh * 0.3], tl, m, mb], vgrad(g, y - bh, y, [[0, mix(c[1], c[2], 0.45)], [1, mix(c[0], c[1], 0.45)]])); poly(g, [tl, tp, tr, m], css(mix(c[1], c[2], 0.75)));
  poly(g, [m, tr, r2, [x + bw * 0.24, y - bh * 0.2]], css(mix(c[0], c[1], 0.4)));
  g.strokeStyle = css(c[2]); g.lineWidth = Math.max(0.8, bw * 0.014); g.lineJoin = 'round'; g.beginPath(); g.moveTo(...tl); g.lineTo(...tp); g.lineTo(...tr); g.stroke(); g.globalAlpha = 0.45; g.beginPath(); g.moveTo(...tl); g.lineTo(...m); g.lineTo(...tr); g.moveTo(...m); g.lineTo(...mb); g.stroke(); g.globalAlpha = 1;
}
function front1(S) { const { g, w, h, u } = S, c = ['#1b0818', '#54203a', '#f08a5e'];
  block(g, 18 * u, h, 150 * u, 74 * u, c, 1); block(g, 112 * u, h + 6 * u, 90 * u, 40 * u, c, 2); block(g, w - 24 * u, h, 160 * u, 66 * u, c, 3); if (w > 700) { block(g, w - 134 * u, h + 6 * u, 96 * u, 42 * u, c, 5); leafClump(g, 196 * u, h + 12 * u, 54 * u, 1, c, 6); } }

/* ---------- sector 2: storm city ---------- */
function building(S, x, bw, bh, base, c, L, R) {
  const { g, u } = S, y = base - bh, type = R() * 6 | 0, li = css(c.li), sh = css(c.sh), body = vgrad(g, y, base, [[0, c.b], [1, c.foot]]);
  const boxAt = (bx, by, ww, hh) => { g.fillStyle = body; g.fillRect(bx, by, ww, hh); g.fillStyle = vgrad(g, y, base, [[0, c.sh], [1, c.foot]]); g.fillRect(bx + ww * 0.66, by, ww * 0.34, hh); g.fillStyle = vgrad(g, y, base, [[0, c.li], [1, c.foot]]); g.fillRect(bx, by, Math.max(1, ww * 0.07), hh); g.fillStyle = li; g.fillRect(bx, by, ww * 0.66, Math.max(1, 1.6 * u * L.k)); };
  let cx = x + bw / 2, top = y;
  if (type === 0) { boxAt(x + bw * 0.3, y - bh * 0.17, bw * 0.4, bh * 0.2); boxAt(x + bw * 0.14, y - bh * 0.08, bw * 0.72, bh * 0.1); top = y - bh * 0.17; poly(g, [[cx - bw * 0.07, top], [cx, top - bh * 0.24], [cx + bw * 0.07, top]], sh); poly(g, [[cx - bw * 0.07, top], [cx, top - bh * 0.24], [cx, top]], li); top -= bh * 0.24; }
  else if (type === 1) { ell(g, cx, y + 1, bw * 0.4, bw * 0.36, hgrad(g, x, x + bw, [[0.1, c.li], [0.45, c.b], [0.9, c.sh]]), Math.PI, TAU); g.fillStyle = sh; g.fillRect(cx - 1 * L.k * u, y - bw * 0.62, 2 * L.k * u, bw * 0.3); top = y - bw * 0.62; }
  else if (type === 2) { poly(g, [[x, y + 1], [x, y - bw * 0.22], [x + bw, y - bw * 0.02], [x + bw, y + 1]], css(c.b)); poly(g, [[x + bw * 0.66, y + 1], [x + bw * 0.66, y - bw * 0.085], [x + bw, y - bw * 0.02], [x + bw, y + 1]], sh); g.strokeStyle = li; g.lineWidth = 1.5 * L.k * u; g.beginPath(); g.moveTo(x, y - bw * 0.22); g.lineTo(x + bw * 0.66, y - bw * 0.085); g.stroke(); }
  else if (type === 3 && L.near) { const tw = 13 * u * L.k, tx = x + bw * 0.36; g.fillStyle = sh; g.fillRect(tx - tw * 0.8, y - tw * 1.1, 1.5, tw * 1.1); g.fillRect(tx + tw * 0.7, y - tw * 1.1, 1.5, tw * 1.1); g.fillStyle = hgrad(g, tx - tw, tx + tw, [[0, c.li], [0.4, c.b], [1, c.sh]]); g.fillRect(tx - tw, y - tw * 2.5, tw * 2, tw * 1.5); poly(g, [[tx - tw * 1.15, y - tw * 2.5], [tx, y - tw * 3.4], [tx + tw * 1.15, y - tw * 2.5]], sh); }
  else if (type === 4) { boxAt(x + bw * 0.18, y - bh * 0.09, bw * 0.64, bh * 0.1); g.fillStyle = sh; g.fillRect(cx, y - bh * 0.27, 1.6 * L.k * u, bh * 0.2); top = y - bh * 0.27; }
  boxAt(x, y, bw, bh);
  // windows, lit in clusters by floor
  const ww = L.win * u, wh = ww * 1.35, gx = ww * 2, gyy = wh * 1.75, n = Math.floor(bw * 0.86 / gx), m = Math.floor(bh / gyy), ox = x + (bw - n * gx + ww) / 2;
  for (let r = 1; r < m; r++) { const fl = R(); for (let i = 0; i < n; i++) { const on = R() < (fl > 0.82 ? 0.75 : L.lit), wx = ox + i * gx, wy = y + r * gyy, fade = 1 - 0.65 * r / m; if (on) { g.fillStyle = R() < 0.14 ? css('#bfe3c4', 0.8 * L.wa * fade) : css(mix('#ffd76a', '#ff9f43', R() * 0.6), L.wa * (0.55 + 0.45 * R()) * fade); } else g.fillStyle = css(c.sh, 0.55 * fade); g.fillRect(wx, wy, ww, wh); } }
  return [cx, top];
}
function scene2(S) {
  const { g, w, h, u, gy } = S, hz = S.hz = h * 0.79;
  sky(S, [[0, '#09140f'], [0.3, '#11231a'], [0.52, '#223624'], [0.68, '#4a542c'], [0.82, '#8f8436'], [0.93, '#cfae48'], [1, '#e9c95e']]);
  drawGlow(g, '#f5dc7a', w * 0.22, h * 0.68, w * 0.35 + 220 * u, 0.42);
  const big = (o, x) => { const c = clouds(S, o); g.drawImage(c.c, x, o.y, c.W * 1.1, o.h); };
  stars(S, 40, h * 0.3, '#e9efc9', 4);
  big({ y: -h * 0.08, h: h * 0.52, light: '#3c5138', shade: '#0b1711', cut: 0.36, soft: 0.2, a: 0.92, vy: 3.4, seed: 21, per: 4, under: -0.2, fade: 0.25 }, -60);
  big({ y: h * 0.3, h: h * 0.34, light: '#b9a548', shade: '#2b3a24', cut: 0.46, soft: 0.13, a: 0.85, vy: 5, seed: 71, per: 4, under: 0.7 }, -220);
  // distant rain
  g.save(); g.globalAlpha = 0.16; g.translate(w * 0.72, h * 0.4); g.transform(1, 0, -0.22, 1, 0, 0); g.fillStyle = hgrad(g, 0, 230 * u, [[0, '#16261b', 0], [0.3, '#16261b', 1], [0.6, '#16261b', 0.4], [0.8, '#16261b', 0.9], [1, '#16261b', 0]]); g.fillRect(0, 0, 230 * u, hz - h * 0.4); g.restore();
  const Ls = [ // far to near
    { b: '#aa9a47', li: '#dcc263', sh: '#8f8740', foot: '#dcbd58', k: 0.6, win: 0, hh: [60, 165], ww: [22, 44], lit: 0, wa: 0 },
    { b: '#6f7238', li: '#b9a850', sh: '#565e32', foot: '#a8984a', k: 0.75, win: 2.3, hh: [70, 200], ww: [30, 58], lit: 0.16, wa: 0.55 },
    { b: '#394a2d', li: '#98924a', sh: '#26371f', foot: '#676a38', k: 0.9, win: 3, hh: [56, 190], ww: [40, 76], lit: 0.24, wa: 0.85 },
    { b: '#18281c', li: '#7f8246', sh: '#0d1a12', foot: '#2b3a24', k: 1.1, win: 4, hh: [40, 230], ww: [58, 104], lit: 0.24, wa: 1, near: 1 }];
  Ls.forEach((L, li) => { const R = rng(41 + li * 7), c = L; let x = -20 * u - R() * 30 * u;
    while (x < w + 10) { const bw = lerp(...L.ww, R()) * u, e = Math.abs((x + bw / 2) / w - 0.5) * 2; // valley in the middle keeps the cannon readable
      const f = li === 3 ? Math.pow(smooth(0.3, 0.95, e), 1.2) : 0.35 + 0.65 * smooth(0, 0.8, e), bh = lerp(L.hh[0], L.hh[1], R() * 0.5 + 0.5 * f) * u * (li === 3 ? 0.3 + 0.7 * f : 0.6 + 0.4 * f);
      const t = building(S, x, bw, bh, hz, c, L.win ? L : { ...L, win: 9e5 }, R); if (li > 0 && bh > L.hh[1] * u * 0.72 && S.blink.length < 9) S.blink.push([t[0], t[1], 1.7 * u * L.k, '#ff5a44', R() * 3]);
      x += bw * (li === 3 ? 1.02 : 0.96) + R() * 5 * u; }
    if (li < 3) { g.fillStyle = vgrad(g, hz - 110 * u, hz, [[0, '#d6b955', 0], [1, '#d6b955', 0.34 - li * 0.09]]); g.fillRect(0, hz - 110 * u, w, 110 * u); } });
  // river reflection of the skyline
  const rh = h * 0.1, src = h * 0.26, cv = g.canvas, k = S.s, rows = Math.max(8, Math.ceil(rh / 1.5));
  const cp = canvas(w * k, src * k); cp.getContext('2d').drawImage(cv, 0, (hz - src) * k, w * k, src * k, 0, 0, w * k, src * k);
  for (let i = 0; i < rows; i++) { const v = i / rows, off = (noise(v * 34, 3) - 0.5) * (4 + 26 * v) * u; g.drawImage(cp, 0, (1 - v) * src * k * 0.985, w * k, Math.max(1, src * k / rows), off, hz + v * rh, w, rh / rows + 0.6); if (off > 0) g.drawImage(cp, 0, (1 - v) * src * k * 0.985, 2, 2, 0, hz + v * rh, off, rh / rows + 0.6); }
  g.fillStyle = vgrad(g, hz, hz + rh, [[0, '#1d2d1f', 0.35], [1, '#0a1610', 0.72]]); g.fillRect(0, hz, w, rh); g.fillStyle = css('#e6cd6a', 0.55); g.fillRect(0, hz - 0.5, w, 1.2);
  const Rg = rng(12); S.glint = []; for (let i = 0; i < 34; i++) { const v = Rg(); S.glint.push([Rg() * w, hz + 3 + v * (gy - hz - 4), (4 + v * 15) * u, 0.8 + v, Rg() * 9, 1 + Rg() * 2]); }
  // stone quay
  const q = gy - 5 * u, stone = ramp(['#070f0b', '#142119', '#2c3b29', '#6f7343', '#d3bf66']);
  relief(S, { top: () => q, bottom: h, ramp: ['#060d09', '#122018', '#2a3a28', '#666b40', '#d8c469'], edge: 0.5, edgeW: 2.5 * u, tone: (x, y, d) => { const X = (x - w / 2) / u, D = d / u + 14, v = Math.log(D / 14) * 6.5, row = Math.floor(v), cx = X / D * 2.4 + (row & 1) * 0.5, jx = Math.abs(cx - Math.round(cx)) * D * 0.42, jy = Math.min(v - row, row + 1 - v) * D / 6.5;
    const id = noise(Math.round(cx) * 3.7, row * 5.3), wet = smooth(0.5, 0.72, fbm(x * 0.007 / u, y * 0.03 / u, 3)); return 0.3 + (id - 0.5) * 0.14 - 0.17 * smooth(1.3, 0.3, Math.min(jx, jy)) + wet * 0.24 * smooth(h - gy, 0, d) - 0.2 * smooth(0, h - gy, d); } });
  const lamp = (x, k2) => { const y = q + 8 * u, H = 104 * u * k2; g.fillStyle = '#0a140e'; g.fillRect(x - 2.4 * u * k2, y - H, 4.8 * u * k2, H); g.fillStyle = '#8c8c4c'; g.fillRect(x - 2.4 * u * k2, y - H, 1.3 * u * k2, H); poly(g, [[x - 9 * u, y], [x - 5 * u, y - 13 * u], [x + 5 * u, y - 13 * u], [x + 9 * u, y]], '#101c14'); drawGlow(g, '#ffd873', x, y - H - 7 * u, 62 * u, 0.6); ell(g, x, y - H - 7 * u, 8 * u * k2, 8 * u * k2, '#fff2bb'); g.fillStyle = '#0a140e'; g.fillRect(x - 6 * u, y - H - 1 * u, 12 * u, 3 * u); g.fillRect(x - 4 * u, y - H - 17 * u, 8 * u, 3 * u); g.save(); g.globalAlpha = 0.5; g.translate(x, y + 16 * u); g.scale(1, 0.24); drawGlow(g, '#ffd873', 0, 0, 90 * u, 0.7); g.restore(); };
  // railing, open at the centre
  const gap = 128 * Math.max(u, 0.82), y1 = q + 2 * u; for (const [a, b] of [[0, w / 2 - gap], [w / 2 + gap, w]]) { if (b - a < 8) continue; g.fillStyle = '#0c1711'; for (let x = a; x <= b; x += 11 * u) g.fillRect(x, y1 - 22 * u, 1.6 * u, 24 * u); g.fillRect(a, y1 - 13 * u, b - a, 1.6 * u); g.fillRect(a, y1 - 25 * u, b - a, 4 * u); g.fillStyle = '#c4b25c'; g.fillRect(a, y1 - 25 * u, b - a, 1.1 * u); }
  lamp(w * 0.1, 1); lamp(w * 0.9, 1); if (w > 800) { lamp(w * 0.29, 0.82); lamp(w * 0.71, 0.82); }
  pad(S, ['#e2cf79', '#6b7048', '#1c2c1e', '#030805']);
  S.cl = [clouds(S, { y: h * 0.0, h: h * 0.46, light: '#4b6042', shade: '#101f17', cut: 0.47, soft: 0.2, a: 0.7, vy: 4, seed: 91, v: 5, per: 4 })];
}
function front2(S) { const { g, w, h, u } = S; for (const m of [0, 1]) { g.save(); if (m) { g.translate(w, 0); }
    const d = m ? -1 : 1, y = h; for (const [x, r] of [[34, 30], [98, 21]]) { const X = d * x * u, rr = r * u; g.fillStyle = hgrad(g, X - rr, X + rr, [[0, '#8f8b4a'], [0.12, '#3a4a30'], [0.55, '#142018'], [1, '#050b08']]); g.beginPath(); g.moveTo(X - rr * 0.7, y + 4); g.lineTo(X - rr * 0.6, y - rr * 1.2); g.lineTo(X + rr * 0.6, y - rr * 1.2); g.lineTo(X + rr * 0.7, y + 4); g.fill(); g.beginPath(); g.ellipse(X, y - rr * 1.25, rr, rr * 0.42, 0, 0, TAU); g.fill(); ell(g, X, y - rr * 1.42, rr * 0.92, rr * 0.3, hgrad(g, X - rr, X + rr, [[0, '#d9c66c'], [0.4, '#5b6440'], [1, '#17241a']])); }
    g.strokeStyle = '#0a130d'; g.lineWidth = 6 * u; g.beginPath(); g.moveTo(d * 34 * u, y - 16 * u); g.quadraticCurveTo(d * 66 * u, y + 6 * u, d * 98 * u, y - 10 * u); g.stroke(); g.strokeStyle = '#6d7142'; g.lineWidth = 1.4 * u; g.beginPath(); g.moveTo(d * 34 * u, y - 18.5 * u); g.quadraticCurveTo(d * 66 * u, y + 3.5 * u, d * 98 * u, y - 12.5 * u); g.stroke(); g.restore(); } }

/* ---------- sector 3: arctic, total eclipse ---------- */
function auroraSheet(S, seed, cA, cB, H) {
  const q = Math.min(0.4, 560 / S.w), a = hex(cA), b = hex(cB);
  return pixels(S.w * 1.3 * q, H * q, (d, W, HH) => { for (let i = 0; i < W; i++) { const x = i / W, f = x + 0.05 * Math.sin(x * 14 + seed), yb = 0.7 + 0.13 * Math.sin(x * 5 + seed) + 0.05 * Math.sin(x * 15 + seed * 2), ray = 0.35 + 0.65 * noise(f * 46, seed) * (0.5 + noise(f * 120, seed + 3)), len = 0.2 + 0.24 * noise(f * 16, seed + 7), e = smooth(0.42, 0.66, x) * smooth(1, 0.86, x) + 0.7 * smooth(0.26, 0.1, x) * smooth(0, 0.08, x);
    for (let j = 0; j < HH; j++) { const y = j / HH, dd = yb - y, k = (j * W + i) * 4, I = (dd > 0 ? Math.exp(-dd / len) * smooth(0, 0.14, dd) : 0) * ray * e * smooth(0, 0.2, y), m = clamp(dd / 0.5); d[k] = lerp(a[0], b[0], m); d[k + 1] = lerp(a[1], b[1], m); d[k + 2] = lerp(a[2], b[2], m); d[k + 3] = I * 235; } } });
}
function scene3(S) {
  const { g, w, h, u, gy } = S, hz = S.hz = h * 0.775;
  sky(S, [[0, '#0f0508'], [0.3, '#1d080d'], [0.52, '#360d13'], [0.7, '#5f161a'], [0.84, '#9a2a24'], [0.94, '#d14f35'], [1, '#f0825a']]);
  stars(S, 300, h * 0.6, '#ffe4d8', 6);
  const ex = w * (w > 700 ? 0.33 : 0.4), ey = h * 0.29, er = Math.min(h * 0.125, w * 0.19);
  drawGlow(g, '#c03a2c', ex, ey, er * 4.6, 0.5);
  const cq = Math.min(420, er * 6 * S.s), cor = pixels(cq, cq, (d, W) => { for (let j = 0, k = 0; j < W; j++) for (let i = 0; i < W; i++, k += 4) { const x = (i / W - 0.5) * 6, y = (j / W - 0.5) * 6, r = Math.hypot(x, y); if (r < 0.9 || r > 3) continue;
    const a = Math.atan2(y, x) / TAU + 0.5, st = noise(a * 26, r * 0.35 + 5, 26) * 0.55 + noise(a * 70, r * 0.5, 70) * 0.45, lobe = 0.55 + 0.45 * Math.cos((a * TAU - 0.5) * 2), e = r - 1;
    const I = Math.exp(-e * 11) * 0.95 + Math.exp(-e / (0.18 + 0.34 * lobe * st + 0.1 * st)) * (0.3 + 0.75 * st * st) * 0.8, f = clamp(I) * smooth(3, 2, r); d[k] = 255; d[k + 1] = lerp(96, 236, smooth(0.15, 0.95, I)); d[k + 2] = lerp(66, 208, smooth(0.3, 1, I)); d[k + 3] = f * 235; } });
  g.drawImage(cor, ex - er * 3, ey - er * 3, er * 6, er * 6);
  const ds = g.createRadialGradient(ex - er * 0.3, ey - er * 0.3, 0, ex, ey, er); ds.addColorStop(0, '#1c0a0f'); ds.addColorStop(1, '#0a0305'); ell(g, ex, ey, er, er, ds);
  g.strokeStyle = css('#ffd9c0', 0.9); g.lineWidth = Math.max(1, er * 0.018); g.beginPath(); g.arc(ex, ey, er, 0, TAU); g.stroke(); g.lineCap = 'round'; g.strokeStyle = '#fff5ea'; g.lineWidth = er * 0.035; g.beginPath(); g.arc(ex, ey, er * 1.004, LIGHT - 0.55, LIGHT + 0.55); g.stroke();
  const bx = ex + Math.cos(LIGHT) * er, by = ey + Math.sin(LIGHT) * er; drawGlow(g, '#ffe6d2', bx, by, er * 0.75, 1); drawGlow(g, '#ffffff', bx, by, er * 0.24, 1);
  // ice peaks
  const pk = (list, base, sd) => x => { let y = base; for (const [cx, hw, H] of list) { const t = Math.abs(x - cx) / hw; if (t < 1.1) y = Math.min(y, base - H * Math.pow(Math.max(0, 1 - t), 1.12) * (1 + 0.2 * (noise(x * 0.06 / u, cx) - 0.5)) - (1 - Math.min(1, t)) * 15 * u * (fbm(x * 0.05 / u, sd, 3) - 0.3)); } return y; };
  const pt = (list, f) => { const sl = slopes(f / u, 0.8, 1); return (x, y) => { let best = 9, sd = 0; for (const [cx, hw, H] of list) { const t = Math.abs(x - cx) / hw + (hz - y < H ? 0 : 0.3) + (noise(y * 0.05 / u, cx) - 0.5) * 0.3 + (noise(y * 0.2 / u, cx) - 0.5) * 0.07; if (t < best) { best = t; sd = (x - cx) / hw; } }
    const j = (noise(y * 0.045 / u, 3) - 0.5) * 0.34 + (noise(y * 0.13 / u, 9) - 0.5) * 0.12; return lerp(sd < j ? 0.76 : 0.2, sl(x, y), 0.5); }; };
  const A = [[w * 0.06, 150 * u, 120 * u], [w * 0.24, 120 * u, 92 * u], [w * 0.45, 160 * u, 80 * u], [w * 0.62, 130 * u, 128 * u], [w * 0.8, 170 * u, 108 * u], [w * 0.97, 140 * u, 140 * u]];
  relief(S, { top: pk(A, hz + 2, 3), bottom: hz + 3, ramp: ['#6b3340', '#a34d49', '#f5a184'], haze: '#ef7d57', hazeAmt: 0.75, hazePow: 1.7, tone: pt(A, 0.026), edge: 0.1 });
  const B = [[w * 0.02, 190 * u, 190 * u], [w * 0.2, 130 * u, 112 * u], [w * 0.73, 150 * u, 128 * u], [w * 0.9, 210 * u, 214 * u]];
  relief(S, { top: pk(B, hz + 12 * u, 7), bottom: hz + 13 * u, ramp: ['#241c2c', '#443544', '#8f5a62', '#f4b09c', '#fff3ea'], haze: '#b8503f', hazeAmt: 0.55, hazePow: 2, tone: pt(B, 0.026), edge: 0.2, edgeW: 2.5 * u });
  // ice field with leads and glare
  const fc = w * 0.33;
  relief(S, { top: x => hz + 8 * u + 4 * u * (noise(x * 0.02 / u, 2) - 0.5), bottom: h, ramp: ['#1b1524', '#3d3142', '#84606b', '#dba095', '#fff0e4'], edge: 0.3, edgeW: 2 * u, tone: (x, y, d) => {
    const D = (d / u + 9), X = (x - w / 2) / D / u * 1.2, Y = 36 / D; const wx = X * 0.4 + noise(X * 0.5, Y) * 0.8, wy = Y * 1.4 + noise(X * 0.4 + 9, Y * 1.3) * 0.9;
    let a = 9, b = 9, id = 0; const ix = Math.floor(wx), iy = Math.floor(wy); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = PERM[(PERM[(iy + j) & 511] + ix + i) & 511], dx = ix + i + VAL[q] - wx, dy = iy + j + VAL[q + 400] - wy, r = dx * dx + dy * dy; if (r < a) { b = a; a = r; id = q; } else if (r < b) b = r; }
    const e = Math.sqrt(b) - Math.sqrt(a), pxl = 3.2 / D; const gl = Math.exp(-Math.pow((x - fc) / ((60 + d * 1.6) * 1), 2)); return 0.46 + (VAL[id] - 0.5) * 0.2 * smooth(9, 24, D) + smooth(11, 26, D) * (0.17 * smooth(0.13 + pxl, 0.05, e) * smooth(0.02, 0.06, e) - 0.26 * smooth(0.05 + pxl * 0.4, 0.01, e)) + gl * 0.3 * noise(x * 0.02 / u, d * 0.5 / u) + (noise(x * 0.03 / u, d * 0.6 / u) - 0.5) * 0.12 - 0.16 * smooth(0, h - hz, d); } });
  // pressure ridges and research domes
  const R = rng(66), ic = ['#2a2030', '#7d5561', '#ffd3c0']; const n = Math.ceil(w / (46 * u)); for (let i = 0; i < n; i++) { const x = (i + R()) / n * w, e = Math.abs(x / w - 0.5) * 2; if (e < 0.22) continue; const k = (10 + 24 * R() * e) * u; block(g, x, hz + (15 + R() * 10) * u, k * (1.2 + R()), k, ic, i); }
  const dome = (x, y, k) => { g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = '#1a0b13'; for (const l of [-24, -8, 8, 22]) g.fillRect(l, -8, 3, 10); g.fillStyle = hgrad(g, -34, 34, [[0, '#ffc6aa'], [0.3, '#a4514c'], [1, '#2c121c']]); g.fillRect(-32, -13, 64, 7); g.beginPath(); g.arc(0, -13, 27, Math.PI, 0); g.closePath(); const d = g.createRadialGradient(-12, -32, 2, -3, -16, 34); [[0, '#fff1e4'], [0.35, '#e79a80'], [0.7, '#7d3238'], [1, '#32131d']].forEach(s => d.addColorStop(...s)); g.fillStyle = d; g.fill(); g.strokeStyle = 'rgba(50,15,25,.4)'; g.lineWidth = 0.8; for (const e of [9, 19]) { g.beginPath(); g.ellipse(0, -13, e, 27, 0, Math.PI, TAU); g.stroke(); } g.beginPath(); g.ellipse(0, -26, 23, 4, 0, 0, Math.PI); g.stroke(); g.fillStyle = '#ffdf9a'; for (const q of [-13, -3, 7]) g.fillRect(q, -21, 5.5, 5); g.strokeStyle = '#2c121c'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(15, -34); g.lineTo(15, -60); g.stroke(); g.restore(); S.blink.push([x + 15 * k, y - 61 * k, 2 * k, '#8ff0ff', x]); };
  dome(w * (w > 700 ? 0.73 : 0.8), hz + 32 * u, u * 0.95); if (w > 700) dome(w * 0.73 + 74 * u, hz + 26 * u, u * 0.62);
  relief(S, { top: x => gy - 3 * u - 14 * u * Math.pow(Math.abs(x / w - 0.5) * 2, 1.8) - 8 * u * (fbm(x * 0.02 / u, 12, 3) - 0.5), bottom: h, ramp: ['#15101c', '#342a3a', '#716070', '#dfaea2', '#fff3ea'], edge: 0.4, edgeW: 3 * u, tone: (x, y, d) => { const X = x / u, Y = d / u, p = Y * 0.017 - X * 0.0035 + 1.1 * noise(X * 0.004 + 3, Y * 0.012) + 0.4, q = p - Math.floor(p); return 0.24 + 0.48 * smooth(0, 0.07, q) * (1 - 0.75 * smooth(0.2, 1, q)) + 0.12 * smooth(26 * u, 0, d) + (noise(X * 0.05, Y * 0.5) - 0.5) * 0.08 - 0.12 * smooth(0, h - gy, d); } });
  pad(S, ['#ffd9c8', '#94707a', '#32263a', '#080206']);
  S.aur = [[auroraSheet(S, 2.1, '#5fe0b4', '#1c8f86', h * 0.44), h * 0.02, 0.62], [auroraSheet(S, 5.4, '#7fe8c8', '#2a8c8c', h * 0.36), h * 0.14, 0.4]]; S.aurH = [h * 0.44, h * 0.36];
  S.cl = [clouds(S, { y: h * 0.52, h: h * 0.2, light: '#d4553d', shade: '#5a171b', cut: 0.54, soft: 0.16, a: 0.55, vy: 5, seed: 37, v: 1.6, per: 3 })];
}
function front3(S) { const { g, w, h, u } = S, c = ['#1a1322', '#5a4250', '#ffd3c0']; block(g, 14 * u, h, 130 * u, 112 * u, c, 2); block(g, 88 * u, h + 4, 100 * u, 56 * u, c, 8); block(g, w - 16 * u, h, 140 * u, 100 * u, c, 6); block(g, w - 98 * u, h + 4, 92 * u, 48 * u, c, 12); if (w > 800) { block(g, 170 * u, h + 5, 60 * u, 30 * u, c, 3); block(g, w - 178 * u, h + 5, 66 * u, 26 * u, c, 4); } }

/* ---------- scene cache and frame ---------- */
let lastScene = null; // most recently used scene sits last in the map
const scenes = new Map(), PAINT = [[scene0, front0], [scene1, front1], [scene2, front2], [scene3, front3]];
function getScene(w, h, sector, dpr) {
  const key = `${w}|${h}|${sector}|${dpr}`; let S = scenes.get(key); if (S) { if (S !== lastScene) { scenes.delete(key); scenes.set(key, S); lastScene = S; } return S; }
  while (scenes.size >= 2) { const [k, old] = scenes.entries().next().value; old.bg.width = old.fg.width = 1; scenes.delete(k); }
  const s = Math.min(dpr, 2, Math.sqrt(7e6 / (w * h))), bg = canvas(w * s, h * s), g = bg.getContext('2d', { alpha: false }); g.setTransform(bg.width / w, 0, 0, bg.height / h, 0, 0);
  S = { w, h, s, g, bg, u: clamp(Math.min(h / 800, w / 560), 0.45, 1.9), gy: groundY(w, h), hz: h * 0.75, blink: [], tw: [], glint: [], cl: [], sector };
  scenes.set(key, S);
  PAINT[sector][0](S); grain(S);
  S.fh = Math.min(h, 190 * S.u); const fg = S.fg = canvas(w * s, S.fh * s); S.g = fg.getContext('2d'); S.g.setTransform(s, 0, 0, s, 0, -(h - S.fh) * s); PAINT[sector][1](S); S.g = null;
  return lastScene = S;
}
let lastDpr = 1;
// where fires burn when the city is hurt: [x of width, y of height], kept on land
const RUIN = [[[0.84, 0.765], [0.06, 0.81], [0.94, 0.74], [0.6, 0.733], [0.15, 0.825], [0.76, 0.733], [0.98, 0.77], [0.47, 0.733]],
  [[0.17, 0.775], [0.83, 0.775], [0.34, 0.765], [0.68, 0.77], [0.06, 0.8], [0.94, 0.79], [0.25, 0.8], [0.77, 0.765]],
  [[0.17, 0.72], [0.83, 0.74], [0.34, 0.75], [0.69, 0.77], [0.05, 0.7], [0.94, 0.69], [0.26, 0.77], [0.76, 0.76]],
  [[0.17, 0.79], [0.83, 0.79], [0.34, 0.785], [0.68, 0.79], [0.06, 0.8], [0.94, 0.8], [0.25, 0.8], [0.74, 0.8]]];
function drawScene(ctx, w, h, sector, t, o) {
  if (!(w > 0 && h > 0)) return; o = o || {}; sector = sec(sector);
  const dpr = lastDpr = clamp(num(o.dpr, 1), 0.5, 4), S = getScene(w, h, sector, dpr), dmg = clamp(num(o.damage, 0)); t = o.calm ? 3 : num(t, 0);
  ctx.save(); ctx.globalAlpha = 1; ctx.drawImage(S.bg, 0, 0, w, h);
  ctx.fillStyle = S.starColor || '#fff'; for (const s of S.tw) { ctx.globalAlpha = clamp((0.55 + 0.45 * Math.sin(t * s[4] + s[3])) * (0.35 + s[5])); const r = s[2]; ctx.fillRect(s[0] - r, s[1] - r * 0.35, r * 2, r * 0.7); ctx.fillRect(s[0] - r * 0.35, s[1] - r, r * 0.7, r * 2); ctx.fillRect(s[0] - r * 0.6, s[1] - r * 0.6, r * 1.2, r * 1.2); }
  ctx.globalAlpha = 1;
  if (S.aur) { S.aur.forEach((a, i) => { ctx.globalAlpha = a[2] * (0.75 + 0.25 * Math.sin(t * 0.5 + i * 2)); ctx.drawImage(a[0], -w * 0.15 + w * 0.05 * Math.sin(t * 0.13 + i * 3), a[1], w * 1.3, S.aurH[i]); }); ctx.globalAlpha = 1; }
  // clouds stay above the horizon band so they never cross the landscape
  for (const c of S.cl) drawClouds(ctx, S, c, t);
  if (sector === 2 && !o.calm) { const f = bolt(t); if (f > 0.02) { ctx.globalCompositeOperation = 'lighter'; const x = boltX(t) * w; drawGlow(ctx, '#b9c27a', x, h * 0.34, 300 * S.u, f * 0.4); ctx.globalCompositeOperation = 'source-over'; } }
  if (S.glint.length) { ctx.fillStyle = sector === 0 ? '#fff0cf' : '#f1da7c'; for (const g of S.glint) { const a = Math.sin(t * g[5] + g[4]); if (a <= 0) continue; ctx.globalAlpha = a * (sector ? 0.32 : 0.75); ctx.beginPath(); ctx.ellipse(g[0], g[1], g[2] * (0.6 + 0.4 * a), g[3] * 0.6, 0, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; }
  for (const b of S.blink) { const a = Math.pow(0.5 + 0.5 * Math.sin(t * 2.2 + b[4] * 2), 6); ctx.globalAlpha = 0.35 + 0.65 * a; ctx.fillStyle = b[3]; ctx.beginPath(); ctx.arc(b[0], b[1], b[2], 0, TAU); ctx.fill(); ctx.globalAlpha = 1; drawGlow(ctx, b[3], b[0], b[1], b[2] * 7, a * 0.8); }
  if (dmg > 0) {
    ctx.fillStyle = vgrad(ctx, 0, h, [[0, '#1a0805', 0.12 * dmg], [0.6, '#5c1608', 0.2 * dmg], [1, '#1a0604', 0.42 * dmg]]); ctx.fillRect(0, 0, w, h);
    const n = Math.ceil(dmg * 8), u = S.u; for (let i = 0; i < n; i++) { const k = clamp(dmg * 8 - i), x = RUIN[sector][i][0] * w, y = RUIN[sector][i][1] * h, sz = (0.6 + 0.5 * VAL[i + 40]) * u * k;
      for (let j = 7; j >= 0; j--) { const p = ((j / 8 + t * 0.045 + VAL[i]) % 1), r = (13 + p * 52) * sz; drawGlow(ctx, '#170d0c', x + (p * p * 90 + Math.sin(p * 7 + i) * 7) * sz, y - p * 200 * sz, r * 1.7, smooth(0, 0.08, p) * (1 - p * p)); }
      const f = 0.8 + 0.2 * Math.sin(t * 11 + i * 3) * Math.sin(t * 7.3 + i); drawGlow(ctx, '#ff6a26', x, y, 46 * sz * f, 0.85); drawGlow(ctx, '#ffd27a', x, y + 2 * u, 15 * sz * f, 1); }
  }
  ctx.restore();
}
function drawForeground(ctx, w, h, sector) { if (!(w > 0 && h > 0)) return; const S = getScene(w, h, sec(sector), lastDpr); ctx.drawImage(S.fg, 0, h - S.fh, w, S.fh); }

/* ---------- weather, over the rocks and under the labels ----------
   Everything is a pure function of t, so nothing is stored per frame. */
const BOLT = 11; // seconds between chances of lightning; one soft flash each, shared by the sky and the weather
const bolt = t => { const c = ((t % BOLT) + BOLT) % BOLT; return c < 0.7 ? smooth(0, 0.09, c) * Math.pow(1 - c / 0.7, 2) : 0; };
const boltX = t => 0.2 + 0.6 * VAL[Math.floor(t / BOLT) & 511];
let lastBolt = null, streak = null, devil = null;
const wrap = (v, m) => ((v % m) + m) % m;
function drawWeather(ctx, w, h, sector, t, o) {
  if (!(w > 0 && h > 0)) return; o = o || {}; sector = sec(sector); t = num(t, 0);
  const calm = !!o.calm, k = clamp(num(o.intensity, 0.6)) * (calm ? 0.15 : 1), u = clamp(Math.min(h / 800, w / 560), 0.5, 1.6), area = clamp(w * h / 1e6, 0.45, 1.8), P = palette[sector]; if (k <= 0) return;
  let ev; const T = calm ? t * 0.3 : t, ga = ctx.globalAlpha; ctx.save();
  if (sector === 0) {
    ctx.fillStyle = '#ffe9c4'; const n = Math.round(30 * k * area); for (let i = 0; i < n; i++) { const x = wrap(VAL[i] * w + T * (4 + VAL[i + 30] * 7) * u + Math.sin(T * 0.4 + i) * 14, w + 40) - 20, y = h * 0.8 * (1 - wrap(VAL[i + 60] + T * (0.006 + 0.008 * VAL[i + 90]), 1)); drawGlow(ctx, '#ffd9a0', x, y, (5 + 8 * VAL[i + 120]) * u, 0.75 * (0.55 + 0.45 * Math.sin(T * 0.9 + i * 2)) * Math.min(1, k * 1.6)); }
    if (!calm) for (let i = 0; i < 5; i++) { // gulls glide, then beat
      const L = 46 + VAL[i + 7] * 30, q = wrap(T / L + VAL[i + 14], 1), d = i % 2 ? -1 : 1, x = (d > 0 ? q : 1 - q) * (w + 120) - 60, y = h * (0.2 + 0.3 * VAL[i + 21]) + Math.sin(T * 0.35 + i * 2) * 12, z = (6 + 5 * VAL[i + 28]) * u, f = Math.sin(T * 6 + i * 1.7) * smooth(-0.1, 0.5, Math.sin(T * 0.6 + i * 2.2)); ctx.globalAlpha = ga * 0.75; ctx.fillStyle = '#f7ead2';
      ctx.beginPath(); const Y = -0.42 - 0.5 * f; ctx.moveTo(x - z * 1.5, y + z * Y * 0.7); ctx.quadraticCurveTo(x - z * 0.75, y + z * (Y - 0.35), x, y); ctx.quadraticCurveTo(x + z * 0.75, y + z * (Y - 0.35), x + z * 1.5, y + z * Y * 0.7); ctx.quadraticCurveTo(x + z * 0.7, y + z * (Y + 0.02), x, y + z * 0.26); ctx.quadraticCurveTo(x - z * 0.7, y + z * (Y + 0.02), x - z * 1.5, y + z * Y * 0.7); ctx.fill(); }
  } else if (sector === 1) {
    if (!streak) { streak = canvas(256, 8); const g = streak.getContext('2d'); g.fillStyle = hgrad(g, 0, 256, [[0, '#ffd9a4', 0], [0.7, '#ffd9a4', 0.75], [1, '#ffd9a4', 0]]); g.beginPath(); g.moveTo(0, 4); g.quadraticCurveTo(190, 0, 256, 4); g.quadraticCurveTo(190, 8, 0, 4); g.fill(); }
    if (!calm) { const L = 52, q = wrap(t + 34, L) / 20; if (q < 1) { // a dust devil crosses far behind the mesas' feet
      if (!devil) { devil = canvas(120, 240); const g = devil.getContext('2d'); for (let i = 0; i < 60; i++) { const v = i / 60, y = 236 - v * 226, r = 5 + Math.pow(v, 1.7) * 42, x = 60 + Math.sin(v * 5) * 7 * v; g.strokeStyle = css(mix('#d98a5e', '#ffd9a8', VAL[i]), (0.34 + 0.4 * VAL[i + 80]) * smooth(1, 0.55, v)); g.lineWidth = 2 + v * 5; g.beginPath(); g.ellipse(x, y, r, r * 0.2, 0, VAL[i + 40] * 6, VAL[i + 40] * 6 + 4); g.stroke(); } }
      const c = Math.floor((t + 34) / L), d = c & 1 ? 1 : -1, x = w * (0.5 + d * (0.44 - 0.3 * q)), H = h * 0.21, W = H * 0.5; ctx.globalAlpha = ga * smooth(0, 0.18, q) * smooth(1, 0.82, q) * 0.85 * Math.min(1, k * 1.6); ctx.translate(x, h * 0.785); ctx.transform(1, 0, Math.sin(t * 1.3) * 0.07, 1, 0, 0); ctx.drawImage(devil, -W / 2 + Math.sin(t * 7) * 1.5, -H, W, H); ctx.transform(1, 0, -Math.sin(t * 1.3) * 0.07, 1, 0, 0); ctx.translate(-x, -h * 0.785); } }
    const n = Math.round(48 * k * area), gust = 0.65 + 0.35 * Math.sin(t * 0.37); for (let i = 0; i < n; i++) { const z = VAL[i + 11], L = (70 + 190 * z) * u, x = wrap(VAL[i] * (w + L) + T * (190 + 380 * z) * u, w + L) - L, v = Math.pow(VAL[i + 50], 0.6), y = h * (0.12 + 0.82 * v) + Math.sin(T * 1.1 + i * 3 + x * 0.006) * 9 * u; ctx.globalAlpha = ga * (0.28 + 0.4 * z) * gust * (0.35 + 0.65 * v); ctx.drawImage(streak, x, y, L, (2.2 + 3 * z) * u); }
  } else if (sector === 2) {
    if (!calm) { const f = bolt(t) * k, n = Math.floor(t / BOLT), c = wrap(t, BOLT); if (f > 0.01) { ctx.globalCompositeOperation = 'lighter'; drawGlow(ctx, '#c6cf9a', boltX(t) * w, h * 0.16, Math.min(w * 0.6, 420 * u), f * 0.3); ctx.globalCompositeOperation = 'source-over'; } if (c < 0.3 && lastBolt !== n) { lastBolt = n; ev = { lightning: true }; } }
    for (const [m, v, L, a, lw] of [[84, 620, 16, 0.26, 1], [44, 900, 30, 0.34, 1.4]]) { const n = Math.round(m * k * area), S = v * u, H = h * 0.9 + 60; ctx.globalAlpha = ga * a; ctx.strokeStyle = '#dbe6c8'; ctx.lineWidth = lw * u; ctx.beginPath(); for (let i = 0; i < n; i++) { const q = wrap(VAL[i + m] * H + T * S * (0.85 + 0.3 * VAL[i + 200]), H), x = wrap(VAL[i + m + 100] * (w + 160) - q * 0.24, w + 160) - 60, y = q - 40, l = L * u; ctx.moveTo(x, y); ctx.lineTo(x - l * 0.24, y + l); } ctx.stroke(); }
    ctx.strokeStyle = '#e6eed2'; ctx.lineWidth = u; ctx.globalAlpha = ga * 0.3; ctx.beginPath(); for (let i = 0, n = Math.round(12 * k * area); i < n; i++) { const q = T * (1.4 + VAL[i]) + VAL[i + 5], c = Math.floor(q), e = q - c, x = VAL[(c * 13 + i * 29) & 511] * w, y = h * (0.875 + 0.1 * VAL[(c * 7 + i * 3) & 511]), r = (1 + e * 6) * u * (1 - e * 0.3); ctx.moveTo(x + r, y); ctx.ellipse(x, y, r, r * 0.3, 0, 0, Math.PI, true); } ctx.stroke();
  } else {
    const n = Math.round(120 * k * area); ctx.fillStyle = '#ffeee6'; for (const [a, b, al] of [[0, 0.6, 0.42], [0.6, 1, 0.72]]) { ctx.globalAlpha = ga * al; ctx.beginPath(); for (let i = Math.floor(n * a); i < Math.floor(n * b); i++) { const z = VAL[i + 17], r = (a ? 1.5 + z * 1.3 : 0.8 + z * 0.7) * u, y = wrap(VAL[i] * h + T * (20 + 34 * z) * (a ? 1.5 : 1) * u, h + 20) - 10, x = wrap(VAL[i + 200] * w + T * (8 + z * 12) + Math.sin(T * (0.5 + z * 0.6) + i) * 16 * u, w + 20) - 10; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); } ctx.fill(); }
    ctx.globalAlpha = ga; for (let i = 0, m = Math.round(15 * k * area); i < m; i++) { const q = wrap(VAL[i + 40] + T * (0.03 + 0.035 * VAL[i + 60]), 1), x = wrap(VAL[i + 90] * w + Math.sin(q * 9 + i) * 26 * u + q * 60, w), y = h * (0.92 - q * 0.8), a = smooth(0, 0.08, q) * (1 - q) * (0.7 + 0.3 * Math.sin(T * 7 + i * 4)); drawGlow(ctx, '#ff7a3c', x, y, 8 * u, a * 0.7); ctx.fillStyle = '#ffd9a0'; ctx.globalAlpha = ga * a; ctx.fillRect(x - u, y - u, 2 * u, 2 * u); ctx.globalAlpha = ga; }
  }
  ctx.restore(); return ev;
}

/* ---------- rocks ----------
   Each variant is a shaded solid baked under 6 light directions. Drawing blends the two that match
   the current spin, so relief turns with the rock while the light stays in the upper left. */
const DIRS = 6, EXT = 1.2, pool = new Map(), COUNT = { small: 6, big: 5, iron: 4, ice: 4, gold: 3, bomb: 2, split: 3, armor: 3, comet: 2, crate: 1, boss: 1 };
const DEF = {
  small: { n: 172, planes: 13, crater: 4, bump: 0.13, warp: 0.17 }, big: { n: 236, planes: 22, crater: 9, bump: 0.12, warp: 0.16 },
  iron: { n: 196, planes: 10, crater: 3, bump: 0.05, warp: 0.07 }, ice: { n: 196, planes: 12, crater: 0, bump: 0.035, warp: 0.05 }, comet: { n: 156, planes: 14, crater: 0, bump: 0.05, warp: 0.06 } };
/* a random convex solid: call with x, y to get its thickness there; HZ and HI are the front height and facet number */
let HZ = 0, HI = 0;
function hull(R, planes, ne, sm) {
  const fr = [], bk = [];
  for (let i = 0; i < planes; i++) { const z = 1 - 2 * (i + 0.5) / planes, a = i * 2.39996 + (R() - 0.5) * 1.1, q = Math.sqrt(1 - z * z), d = 0.76 + R() * 0.25; let nz = z; if (Math.abs(nz) < 0.06) nz = 0.06; (nz > 0 ? fr : bk).push([Math.cos(a) * q / nz, Math.sin(a) * q / nz, d / nz]); }
  // equator planes carve the silhouette
  for (let i = 0; i < ne; i++) { const a = (i + (R() - 0.5) * 0.6) / ne * TAU, d = 0.8 + R() * 0.2; for (const [l, z] of [[fr, 0.3], [bk, -0.3]]) l.push([Math.cos(a) * 0.954 / z, Math.sin(a) * 0.954 / z, d / z]); }
  return (x, y) => { let zf = 1.1, zb = -1.1, lo = 9;
    for (let i = 0; i < fr.length; i++) { const p = fr[i], z = p[2] - p[0] * x - p[1] * y, e = clamp(0.5 + 0.5 * (zf - z) / sm); if (z < lo) { lo = z; HI = i; } zf = zf * (1 - e) + z * e - sm * e * (1 - e); }
    for (const p of bk) { const z = p[2] - p[0] * x - p[1] * y; if (z > zb) zb = z; }
    HZ = zf; return zf - zb; };
}
function* buildRock(kind, sector, vi) {
  const D = DEF[kind], N = D.n, P = palette[sector], R = rng(kind.length * 977 + kind.charCodeAt(0) * 31 + vi * 131 + 5), px = 2 * EXT / N;
  const sx = 0.9 + R() * 0.24, sy = 1.02 / sx, isM = kind === 'iron', isC = kind === 'comet', isI = kind === 'ice' || isC, body = hull(R, D.planes, kind === 'big' ? 9 : 7, isM || isI ? 0.03 : 0.12);
  const cr = []; for (let i = 0; i < D.crater; i++) { const a = R() * TAU, q = Math.sqrt(R()) * 0.72, r = (i < 2 ? 0.2 + R() * 0.12 : 0.06 + R() * 0.12); if (cr.every(c => Math.hypot(c[0] - Math.cos(a) * q, c[1] - Math.sin(a) * q) > (c[2] + r) * 0.95)) cr.push([Math.cos(a) * q, Math.sin(a) * q, r]); }
  const seeds = [], gapS = 0.5; for (let i = 0; i < 120; i++) { const a = (R() - 0.5) * 2.2, b = (R() - 0.5) * 2.2; if (seeds.every(s => Math.hypot(s[0] - a, s[1] - b) > gapS)) seeds.push([a, b]); }
  const M = N * N, H = new Float32Array(M), T = new Float32Array(M).fill(-1), AO = new Float32Array(M), AL = new Float32Array(M), CR = new Float32Array(M), so = vi * 13.7 + kind.length * 5, cd = 0.5;
  for (let j = 0, k = 0; j < N; j++) { if (!(j & 7)) yield; for (let i = 0; i < N; i++, k++) {
    let x = (i + 0.5) * px - EXT, y = (j + 0.5) * px - EXT; const x0 = x, y0 = y; if (x * x + y * y > EXT * EXT) { H[k] = -1; continue; }
    x += (noise(x0 * 1.9 + so + 9, y0 * 1.9 + 3) - 0.5) * D.warp * 2; y += (noise(x0 * 1.9 + so, y0 * 1.9 + 21) - 0.5) * D.warp * 2; x *= sx; y *= sy;
    const th = body(x, y), zf = HZ; T[k] = th; if (th <= -0.4) { H[k] = -1; continue; }
    const n1 = fbm(x0 * 3 + so, y0 * 3 + 40, 4), n2 = noise(x0 * 13 + so, y0 * 13), rd = 1 - Math.abs(2 * noise(x0 * 2.3 + so + 5, y0 * 2.3 + 60) - 1); let z = Math.max(zf, -0.6), ao = 1;
    z += (n1 - 0.5) * D.bump * 2.2 + (n2 - 0.5) * D.bump * 0.16 + (isM || isI ? 0 : (rd - 0.6) * D.bump * 0.9);
    for (const c of cr) { const w = 1 + (noise(x0 * 6 + c[0] * 9, y0 * 6) - 0.5) * 0.35, q = Math.hypot(x0 - c[0], y0 - c[1]) / (c[2] * w); if (q < 1.5) { z += c[2] * cd * (q < 1 ? q * q * 1.15 - 0.95 : 0.2 * Math.pow(1 - (q - 1) / 0.5, 2)); if (q < 1) ao -= 0.3 * (1 - q * q); } }
    // plates for cracks
    let a = 9, b = 9; const wx = x0 + (n1 - 0.5) * 0.5, wy = y0 + (noise(x0 * 4 + 7, y0 * 4 + so) - 0.5) * 0.24; for (const s of seeds) { const dx = wx - s[0], dy = wy - s[1], r = dx * dx + dy * dy; if (r < a) { b = a; a = r; } else if (r < b) b = r; }
    const e = Math.sqrt(b) - Math.sqrt(a); CR[k] = e;
    let al = 0.8 + n1 * 0.42 + (n2 - 0.5) * 0.12;
    if (isM) al = 0.82 + 0.3 * noise(x0 * 2 + so, y0 * 2) + 0.05 * Math.sin((x0 * 0.8 + y0 * 0.6 + n1 * 0.12) * 34);
    if (isI) al = 0.93 + 0.2 * (n1 - 0.5) + 0.16 * smooth(0.035, 0, Math.abs(noise(x0 * 2.2 + so, y0 * 2.2 + 80) - 0.5));
    H[k] = z; AO[k] = ao; AL[k] = al;
  } }
  yield;
  const NX = new Float32Array(M), NY = new Float32Array(M), NZ = new Float32Array(M), A = new Float32Array(M);
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i, th = T[k]; if (th <= -0.4) continue;
    const gx = (T[k + 1] - T[k - 1]) / 2, gy = (T[k + N] - T[k - N]) / 2; A[k] = clamp(0.5 + th / (Math.hypot(gx, gy) + 1e-4)); if (!A[k]) continue;
    const x = (i + 0.5) * px - EXT, y = (j + 0.5) * px - EXT; let nx = clamp((H[k - 1] - H[k + 1]) / (2 * px), -2.4, 2.4) * 0.8 + x * 0.5, ny = clamp((H[k - N] - H[k + N]) / (2 * px), -2.4, 2.4) * 0.8 + y * 0.5; const m = 1 / Math.sqrt(nx * nx + ny * ny + 1); NX[k] = nx * m; NY[k] = ny * m; NZ[k] = m; }
  const base = isC ? hex('#4fb4f2') : isI ? mix('#8fc3cf', P.rock, 0.12) : isM ? mix('#6d6f78', P.rock, 0.25) : vi % 3 === 1 ? mix(P.rock, '#5d5355', 0.4) : vi % 3 === 2 ? mix(P.rock, '#c29a78', 0.35) : hex(P.rock);
  const sh = mix(P.ink, base, isI ? 0.34 : 0.16), lt = isC ? hex('#e6f9ff') : mix(base, P.light, isI ? 0.85 : 0.62), L = ramp([mix(sh, P.ink, 0.35), sh, mix(sh, base, 0.55), base, mix(base, lt, 0.5), lt]);
  const rust = [168, 84, 44], rim = hex(P.light), bounce = mix(P.accent, base, 0.4);
  const V = { lit: [], hot: [], crack: [] };
  for (let q = 0; q < DIRS; q++) { yield; const f = q / DIRS * TAU, lx = Math.cos(f), ly = Math.sin(f), l2 = 0.8, lz = 0.6;
    V.lit.push(pixels(N, N, d => { for (let k = 0, o = 0, j = 0; j < N; j++) for (let i = 0; i < N; i++, k++, o += 4) { const al = A[k]; if (!al) continue; const x = (i + 0.5) * px - EXT, y = (j + 0.5) * px - EXT, s = x * lx + y * ly, dn = (NX[k] * lx + NY[k] * ly) * l2 + NZ[k] * lz;
      let v = smooth(-0.12, 1.02, dn) * (0.6 + 0.4 * smooth(-0.75, 0.25, s)); v = lerp(v, smooth(0.36, 0.5, v) * 0.42 + smooth(0.68, 0.84, v) * 0.3 + 0.17, 0.42) * AO[k];
      const c = (clamp(v) * 255 | 0) * 3, a = AL[k]; let r = L[c] * a, g = L[c + 1] * a, b = L[c + 2] * a;
      const ed = smooth(0.42, 0.02, T[k]), rl = ed * smooth(0.25, 0.9, s) * 0.62, bl = ed * smooth(0.3, 0.95, -s) * 0.3; r += (rim[0] - r) * rl + bounce[0] * bl * 0.6; g += (rim[1] - g) * rl + bounce[1] * bl * 0.6; b += (rim[2] - b) * rl + bounce[2] * bl * 0.6;
      if (isM || isI) { const sp = Math.pow(clamp((NX[k] * lx + NY[k] * ly) * 0.5 + NZ[k] * 0.866), isI ? 26 : 16) * (isI ? 0.62 : 0.55); r += (255 - r) * sp; g += (246 - g) * sp; b += (228 - b) * sp; if (isM) { const u = smooth(0.52, 0.68, noise(x * 3 + so + 30, y * 3)) * 0.5 * (0.35 + v); r = lerp(r, rust[0] * (0.3 + v), u); g = lerp(g, rust[1] * (0.3 + v), u); b = lerp(b, rust[2] * (0.3 + v), u); } }
      d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = al * 255; } }));
    yield; const n2 = N >> 1; V.hot.push(pixels(n2, n2, d => { for (let j = 0, o = 0; j < n2; j++) for (let i = 0; i < n2; i++, o += 4) { const k = j * 2 * N + i * 2; if (!A[k]) continue; const x = (i + 0.5) * 2 * px - EXT, y = (j + 0.5) * 2 * px - EXT, s = x * lx + y * ly, e = clamp(smooth(-0.1, 1, s) * 0.55 + smooth(0.5, 0, T[k]) * smooth(0, 0.7, s) * 0.75) * clamp(0.35 + (NX[k] * lx + NY[k] * ly) * 1.1, 0.1, 1); d[o] = 255; d[o + 1] = 70 + 170 * e * e; d[o + 2] = 20 + 130 * e * e * e; d[o + 3] = e * (A[k] + A[k + 1] + A[k + N] + A[k + N + 1]) * 63.75; } })); }
  const ox = (R() - 0.5) * 0.5, oy = (R() - 0.5) * 0.5; for (const st of [0, 1]) V.crack.push(pixels(N, N, d => { for (let k = 0, o = 0; k < M; k++, o += 4) { if (!A[k]) continue; const x = (k % N) * px - EXT, y = (k / N | 0) * px - EXT, q = Math.hypot(x - ox, y - oy) + (noise(x * 4 + so, y * 4) - 0.5) * 0.35, reach = st ? 1 : smooth(0.62, 0.42, q), wd = 0.05 * (0.45 + noise(x * 5, y * 5 + so)) * (st ? 1.25 : 1);
      const c = smooth(wd, wd * 0.15, CR[k]), gl = Math.exp(-CR[k] / (wd * 1.9)) * 0.55, I = Math.max(c, gl) * reach; d[o] = 255; d[o + 1] = 66 + 176 * c; d[o + 2] = 14 + 150 * c * c; d[o + 3] = I * A[k] * 255; } }));
  V.white = pixels(N >> 1, N >> 1, (d, n) => { for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o += 4) { d[o] = d[o + 1] = d[o + 2] = 255; const k = j * 2 * N + i * 2; d[o + 3] = (A[k] + A[k + 1] + A[k + N] + A[k + N + 1]) * 63.75; } });
  return V;
}
function variants(sector, kind) { const k = sector + kind; let v = pool.get(k); if (!v) { v = []; pool.set(k, v); } return v; }
/* sprites are painted by generators, so warm can spread the work over many short slices */
const jobs = new Map(); let pumping = false;
function job(sector, kind, i) {
  const key = sector + kind + i; let g = jobs.get(key); if (g) return g; const v = variants(sector, kind);
  g = (function* () { if (v[i] && (kind !== 'boss' || v[i].lit.length > 2)) return; if (kind === 'boss') yield* buildBoss(sector, v); else v[i] = yield* (kind === 'crate' ? buildCrate(sector) : MADE[kind] ? MADE[kind](sector, i) : buildRock(kind, sector, i)); })();
  jobs.set(key, g); return g;
}
function finish(sector, kind, i) { const v = variants(sector, kind), g = job(sector, kind, i); let d = false; while (!v[i] && !d) d = g.next().done; if (d) jobs.delete(sector + kind + i); else pump(); return v[i]; }
function pump() {
  if (pumping) return; pumping = true;
  const step = () => { const end = performance.now() + 5; while (jobs.size && performance.now() < end) { const [k, g] = jobs.entries().next().value; let d = true; try { d = g.next().done; } catch (e) { /* a sprite that fails to paint is skipped */ } if (d) jobs.delete(k); } pumping = jobs.size > 0; if (pumping) setTimeout(step, 12); };
  setTimeout(step, 12);
}
function makeRock(seed, sector, kind) {
  sector = sec(sector); if (!COUNT[kind]) kind = 'small'; seed = Math.abs(num(seed, 0) * 7919 | 0);
  const v = variants(sector, kind), i = seed % COUNT[kind], s = v[i] || v.find(Boolean) || finish(sector, kind, i); // an unfinished pool reuses what is ready
  return { kind, sector, seed, s, ph: (seed % 97) / 97 };
}
let recent = [];
function warm(sector, w, h, dpr) {
  sector = sec(sector); if (w > 0 && h > 0) { lastDpr = clamp(num(dpr, 1), 0.5, 4); getScene(w, h, sector, lastDpr); } flames();
  recent = [sector, ...recent.filter(s => s !== sector)].slice(0, 2); jobs.clear();
  for (const k of [...pool.keys()]) if (!recent.includes(+k[0])) pool.delete(k); // rocks in flight keep their own sprites
  for (const k in DEF) if (k !== 'comet' && !variants(sector, k)[0]) finish(sector, k, 0);
  jobs.set('ice flame', flameJob(1)); for (let i = 0; i < 6; i++) for (const k in COUNT) if (i < COUNT[k] && (k === 'boss' || !variants(sector, k)[i])) job(sector, k, i);
  pump();
}
/* ---------- special rocks and bosses ----------
   solid() shades any height field. f(x, y, q) fills q: h height, t inside > 0, r g b colour, gl gloss, em glow, ao. */
function* solid(N, ext, dirs, P, o, f) {
  const M = N * N, px = 2 * ext / N, H = new Float32Array(M).fill(-1), T = new Float32Array(M).fill(-1), A = new Float32Array(M), C = new Float32Array(M * 3), G = new Float32Array(M), E = new Float32Array(M), AO = new Float32Array(M), CR = new Float32Array(M), NX = new Float32Array(M), NY = new Float32Array(M), q = {};
  const step = N > 400 ? 2 : 6, R = rng(o.seed || 1), S = o.seeds || scatter(R, 0.5, 1.1);
  for (let j = 0, k = 0; j < N; j++) { if (!(j % step)) yield; for (let i = 0; i < N; i++, k++) { const x = (i + 0.5) * px - ext, y = (j + 0.5) * px - ext; if (x * x + y * y > ext * ext * 1.3) continue;
    q.h = q.em = q.gl = 0; q.t = -1; q.ao = 1; q.e = cell(S, x, y); q.id = CI; f(x, y, q); T[k] = q.t; if (q.t <= -0.4) continue; H[k] = q.h; C[k * 3] = q.r; C[k * 3 + 1] = q.g; C[k * 3 + 2] = q.b; G[k] = q.gl; E[k] = q.em; AO[k] = q.ao; CR[k] = q.e; } }
  const w = Math.max(2, Math.round(0.03 / px));
  for (let j = w; j < N - w; j++) { if (!(j % 32)) yield; for (let i = w; i < N - w; i++) { const k = j * N + i; if (T[k] <= -0.4) continue; A[k] = clamp(0.5 + T[k] / (Math.hypot((T[k + 1] - T[k - 1]) / 2, (T[k + N] - T[k - N]) / 2) + 1e-4)); if (!A[k]) continue;
    const x = (i + 0.5) * px - ext, y = (j + 0.5) * px - ext, nx = clamp((H[k - 1] - H[k + 1]) / (2 * px), -2.6, 2.6) * 0.85 + x * 0.4, ny = clamp((H[k - N] - H[k + N]) / (2 * px), -2.6, 2.6) * 0.85 + y * 0.4, m = 1 / Math.sqrt(nx * nx + ny * ny + 1); NX[k] = nx * m; NY[k] = ny * m;
    const cv = (Math.max(H[k - w], -0.6) + Math.max(H[k + w], -0.6) + Math.max(H[k - w * N], -0.6) + Math.max(H[k + w * N], -0.6)) / 4 - H[k]; AO[k] *= 1 - clamp(cv * 7, -0.25, 0.55); } }
  const ink = hex(o.dark || P.ink), lit = hex(o.light || P.light), rim = hex(P.light), V = { ext, lit: [], hot: [], em: null, crack: null }, amb = o.amb ?? 0.2;
  for (const f of dirs) { const lx = Math.cos(f), ly = Math.sin(f);
    V.lit.push(yield* paint(N, (d, k, o4, i, j) => { const al = A[k]; if (!al) return; const x = (i + 0.5) * px - ext, y = (j + 0.5) * px - ext, s = x * lx + y * ly, nl = NX[k] * lx + NY[k] * ly, nz = Math.sqrt(Math.max(0, 1 - NX[k] * NX[k] - NY[k] * NY[k]));
      let v = smooth(-0.15, 1.02, nl * 0.8 + nz * 0.6) * (0.62 + 0.38 * smooth(-0.8, 0.2, s)); v = clamp(lerp(v, smooth(0.36, 0.5, v) * 0.42 + smooth(0.68, 0.84, v) * 0.3 + 0.17, 0.4) * AO[k]);
      const a = smooth(0, 0.62, v), b = smooth(0.6, 1, v) * 0.6, ed = smooth(0.4, 0.02, T[k]) * smooth(0.2, 0.9, s) * 0.55, sp = G[k] ? Math.pow(clamp(nl * 0.5 + nz * 0.866), 22) * G[k] : 0;
      for (let n = 0; n < 3; n++) { const c = C[k * 3 + n]; let u = lerp(lerp(ink[n], c, amb), c, a); u += (lit[n] - u) * b; u += (rim[n] - u) * ed; d[o4 + n] = u + (255 - u) * sp; } d[o4 + 3] = al * 255; })); }
  for (const f of dirs.length > 1 ? dirs : [Math.PI / 2]) { const lx = Math.cos(f), ly = Math.sin(f), n2 = N >> 1; V.hot.push(yield* paint(n2, (d, _, o4, i, j) => { const k = j * 2 * N + i * 2; if (!A[k]) return; const x = (i + 0.5) * 2 * px - ext, y = (j + 0.5) * 2 * px - ext, s = x * lx + y * ly, e = clamp(smooth(-0.1, 1, s) * 0.5 + smooth(0.5, 0, T[k]) * smooth(0, 0.7, s) * 0.7) * clamp(0.35 + (NX[k] * lx + NY[k] * ly) * 1.1, 0.1, 1); d[o4] = 255; d[o4 + 1] = 70 + 170 * e * e; d[o4 + 2] = 20 + 130 * e * e * e; d[o4 + 3] = e * A[k] * 255; })); }
  const L = ramp(o.glow || ['#8a1206', '#ff5a1c', '#ffd27a', '#fffbe8']), put = (d, o4, v, a) => { const c = (clamp(v) * 255 | 0) * 3; d[o4] = L[c]; d[o4 + 1] = L[c + 1]; d[o4 + 2] = L[c + 2]; d[o4 + 3] = clamp(a) * 255; };
  if (o.glow) V.em = yield* paint(N, (d, k, o4) => { if (A[k] && E[k] > 0.01) put(d, o4, E[k], A[k] * smooth(0, 0.4, E[k])); });
  if (o.cracks !== 0) V.crack = yield* paint(N, (d, k, o4, i, j) => { if (!A[k]) return; const wd = 0.045 * (0.5 + noise(i * px * 5, j * px * 5)), c = smooth(wd, wd * 0.15, CR[k]), I = Math.max(c, Math.exp(-CR[k] / (wd * 1.9)) * 0.5); if (I > 0.01) put(d, o4, 0.3 + 0.7 * c, I * A[k]); });
  V.white = whiten(V.lit[0]); return V;
}
function* paint(N, fn) { const c = canvas(N, N), g = c.getContext('2d'), im = g.createImageData(N, N), d = im.data; for (let j = 0, k = 0; j < N; j++) { if (!(j & 31)) yield; for (let i = 0; i < N; i++, k++) fn(d, k, k * 4, i, j); } g.putImageData(im, 0, 0); yield; return c; }
function whiten(c) { const o = canvas(c.width / 2, c.height / 2), g = o.getContext('2d'); g.drawImage(c, 0, 0, o.width, o.height); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height); return o; }
function scatter(R, gap, ext) { const S = []; for (let i = 0; i < 160; i++) { const a = (R() - 0.5) * 2 * ext, b = (R() - 0.5) * 2 * ext; if (S.every(s => Math.hypot(s[0] - a, s[1] - b) > gap)) S.push([a, b]); } return S; }
/* distance to the nearest plate border; CI is the plate number */
let CI = 0;
function cell(S, x, y) { x += (noise(x * 3 + 40, y * 3 + 9) - 0.5) * 0.3; y += (noise(x * 4 + 7, y * 4 + 70) - 0.5) * 0.22; let a = 99, b = 99; for (let i = 0; i < S.length; i++) { const dx = x - S[i][0], dy = y - S[i][1], r = dx * dx + dy * dy; if (r < a) { b = a; a = r; CI = i; } else if (r < b) b = r; } return Math.sqrt(b) - Math.sqrt(a); }
const SPIN = Array.from({ length: DIRS }, (_, i) => i / DIRS * TAU);
const tint = (q, c, k = 1) => { q.r = c[0] * k; q.g = c[1] * k; q.b = c[2] * k; };
const MADE = {
  *gold(sector, vi) {
    const R = rng(vi * 91 + 400), P = palette[sector], body = hull(R, 30, 8, 0.012), A = hex('#ffbe28'), B = hex('#f08a12'), W = hex('#ffe27a');
    const sp = Array.from({ length: 6 }, (_, i) => { const a = (i + R() * 0.5) / 6 * TAU; return [Math.cos(a), Math.sin(a), 0.15 + R() * 0.1, 1.0 + R() * 0.18, VAL[i + vi * 9]]; });
    return yield* solid(228, EXT, SPIN, P, { seed: vi + 3, dark: '#5e1c08', light: '#fff3b0', amb: 0.36 }, (x, y, q) => {
      q.t = body(x * 1.13, y * 1.13); q.h = Math.max(HZ, -0.5) * 0.95; const m = VAL[HI + vi * 40]; tint(q, m < 0.35 ? B : m > 0.8 ? W : A); q.gl = 0.95;
      for (const c of sp) { const u = x * c[0] + y * c[1], v = Math.abs(y * c[0] - x * c[1]), t = Math.min(c[2] - v, (c[3] - u - v * 0.9) * 0.8, u - 0.3), z = 0.12 + t * 1.5 - (v < 0.05 ? 0 : 0.03) - (u - 0.5) * 0.35; if (t > -0.1 && z > q.h) { q.h = z; q.r = lerp(255, 240, c[4]); q.g = lerp(214, 150, c[4]); q.b = lerp(96, 30, c[4]); } if (t * 2 > q.t) q.t = t * 2; }
    });
  },
  *bomb(sector, vi) {
    const P = palette[sector], I = hex('#31343f'), S = hex('#8b8f9b'), D = hex('#17141b');
    return yield* solid(220, EXT, SPIN, P, { seed: vi + 20, glow: ['#5a0606', '#e01e12', '#ff6a2a', '#ffe6a0'], light: '#c9d3e6', amb: 0.4 }, (x, y, q) => {
      const p = Math.hypot(x, y), a = Math.atan2(y, x), n = noise(x * 9 + vi * 30, y * 9); q.t = (0.75 - p) * 2; q.h = Math.sqrt(Math.max(0, 0.5625 - p * p)); tint(q, I, 0.86 + n * 0.3); q.gl = 0.55;
      const k = Math.round(a / TAU * 8) / 8 * TAU, u = p * Math.cos(a - k), v = Math.abs(p * Math.sin(a - k)); // prongs around the rim
      if (u > 0.5) { const st = Math.min(0.105 - v, 1.02 - u) * 2, cp = Math.min(0.165 - v, u - 0.93, 1.1 - u) * 2; if (st > q.t || cp > q.t) { const c = cp > st, w = c ? 0.165 : 0.105; q.t = Math.max(st, cp); q.h = Math.sqrt(Math.max(0, w * w - v * v)) * 1.4 + 0.02; tint(q, S, c ? 1.05 : 0.7); } }
      if (p < 0.74) { // a seam ring, short front prongs, then the furnace port
        q.h -= smooth(0.03, 0, Math.abs(p - 0.6)) * 0.05; const f = Math.round((a - 0.39) / TAU * 4) / 4 * TAU + 0.39, bx = x - Math.cos(f) * 0.52, by = y - Math.sin(f) * 0.52, bd = Math.hypot(bx, by); if (bd < 0.13) { q.h += 0.16 * smooth(0.13, 0.1, bd); tint(q, S, bd < 0.09 ? 0.95 : 0.55); }
        if (p < 0.37) { q.h += 0.09 * smooth(0.37, 0.34, p); tint(q, S, 0.8); }
        if (p < 0.27) { q.h -= 0.3 * smooth(0.27, 0.24, p); tint(q, D); const bar = Math.min(Math.abs(x + y), Math.abs(x - y)); q.em = smooth(0.27, 0.2, p) * (0.62 + 0.5 * smooth(0.22, 0, p)); if (bar < 0.032) { q.em = 0; q.h += 0.2; tint(q, S, 0.5); } }
        else if (p > 0.38 && bd > 0.14) { const j = Math.abs(noise(a * 3.2 + 20 + vi * 5, p * 3) - 0.5) * p; const e = smooth(0.05, 0.008, j) * smooth(0.74, 0.5, p); q.em = e * 0.85; q.h -= e * 0.05; }
      }
    });
  },
  *split(sector, vi) {
    const P = palette[sector], R = rng(vi * 57 + 900), a = hull(R, 15, 7, 0.08), b = hull(R, 15, 7, 0.08), ca = mix(P.rock, '#f2c79c', 0.5), cb = mix(P.rock, '#4b4a63', 0.72), oy = (R() - 0.5) * 0.24;
    return yield* solid(228, EXT, SPIN, P, { seed: vi + 50, glow: ['#4a12a0', '#a23cff', '#ec9cff', '#fff4ff'] }, (x, y, q) => {
      const n = fbm(x * 4 + vi * 9, y * 4 + 30, 3), wx = (noise(x * 2.4 + vi * 5, y * 2.4) - 0.5) * 0.16, wy = (noise(x * 2.4 + 30, y * 2.4 + vi) - 0.5) * 0.16, X = x + wx, Y = y + wy, ta = a((X + 0.47) / 0.63, (Y + oy) / 0.8) * 0.63, za = HZ * 0.62, tb = b((X - 0.47) / 0.63, (Y - oy) / 0.74) * 0.63, zb = HZ * 0.6;
      const s = x - (noise(y * 3.4 + vi * 7, 5) - 0.5) * 0.3, L = s < 0; q.t = Math.max(ta, tb); q.h = Math.max(L ? za : zb, -0.5) + (n - 0.5) * 0.3; tint(q, L ? ca : cb, 0.72 + n * 0.55);
      if (Math.abs(s) < 0.4) q.t = Math.max(q.t, Math.min(0.62 - Math.abs(y), 0.16 - Math.abs(s)) * 1.6); // the weld
      const e = Math.abs(s) * (1.3 + 0.8 * noise(y * 9, 3)); q.h -= smooth(0.17, 0, e) * 0.24; q.em = Math.max(smooth(0.085, 0.02, e), Math.exp(-e * 9) * 0.45);
    });
  },
  *armor(sector, vi) {
    const P = palette[sector], R = rng(vi * 33 + 1500), body = hull(R, 20, 9, 0.1), rock = mix(P.rock, '#5a3f3a', 0.25), steel = hex('#a3b3bf'), paint2 = hex(P.accent), gone = vi * 2 % 6, H6 = TAU / 6, out = [];
    for (const on of [1, 0]) out.push(yield* solid(236, EXT, SPIN, P, { seed: vi + 70, light: on ? '#f4f8fa' : undefined, amb: on ? 0.26 : 0.16 }, (x, y, q) => {
      const n = fbm(x * 4 + vi * 7, y * 4, 3), n2 = noise(x * 14, y * 14); q.t = body(x * 1.1, y * 1.1); q.h = Math.max(HZ, -0.5) * 0.72 + (n - 0.5) * 0.3; tint(q, rock, (on ? 0.72 : 0.3 + 0.35 * smooth(0.45, 0.62, n)) * (0.7 + n * 0.6));
      const a = Math.atan2(y, x), k = Math.round(a / H6), p = Math.hypot(x, y), u = p * Math.cos(a - k * H6), v = Math.abs(p * Math.sin(a - k * H6)), kk = (k + 6) % 6, inC = u < 0.47;
      const e = inC ? 0.44 - u : Math.min(u - 0.5, 0.99 - u, u * 0.577 - v - 0.02, 1.09 - p);
      let z = inC ? 0.98 : 0.94 - (u - 0.5) * 0.75, ok = e > 0 && (inC || kk !== gone);
      if (!on) { const tab = !inC && kk !== gone && kk % 2 === vi % 2 && u < 0.72 + 0.12 * n2 && v > 0.12 + 0.1 * n; ok = ok && tab; z -= 0.12; }
      if (ok) { q.t = Math.max(q.t, e * 3); q.h = z - smooth(0.045, 0, e) * 0.09 + (n2 - 0.5) * 0.012; const hz = on && !inC && kk === (gone + 3) % 6; tint(q, hz ? (Math.sin((u + (x * Math.sin(k * H6) - y * Math.cos(k * H6))) * 26) > 0 ? hex('#2c2730') : paint2) : steel, (on ? 0.86 + 0.24 * VAL[kk + vi * 8 + (inC ? 30 : 0)] : 0.42) * (0.92 + n2 * 0.16)); q.gl = on ? 0.4 : 0.1; q.e = 1;
        const b1 = inC ? Math.hypot(u - 0.33, v) : Math.min(Math.hypot(u - 0.61, v - 0.21), Math.hypot(u - 0.88, v - 0.3), Math.hypot(u - 0.88, v)); if (b1 < 0.062) { q.h += Math.sqrt(0.062 * 0.062 - b1 * b1) * 1.3; tint(q, steel, on ? 1.15 : 0.6); } else if (b1 < 0.085) q.ao *= 0.6;
        if (inC && p < 0.17) { q.h -= 0.05 * smooth(0.17, 0.14, p); q.ao *= 0.8; } }
      else if (on && e < 0 && e > -0.03) q.ao *= 0.4;
    }));
    out[0].off = out[1]; return out[0];
  }
};
/* parachute crate: one upright sprite, units of the crate radius, y up to -3.3 */
const CR0 = 110;
function* buildCrate(sector) {
  yield; const P = palette[sector], c = canvas(3.1 * CR0, 4.5 * CR0), g = c.getContext('2d'); g.scale(CR0, CR0); g.translate(1.55, 3.4);
  const col = sector === 2 ? '#e2574c' : sector === 1 ? '#1f9c98' : '#e8504a', dk = '#3a1c22', N = 8, xs = i => -1.4 * Math.cos(i / N * Math.PI), yb = i => -1.98 + 0.12 * Math.sin(i / N * Math.PI);
  g.strokeStyle = '#efe0c4'; g.lineWidth = 0.028; for (let i = 0; i <= N; i++) { g.beginPath(); g.moveTo(xs(i), yb(i)); g.lineTo((i / N - 0.5) * 0.9, -0.92); g.stroke(); }
  // inside of the canopy, then its gores
  g.beginPath(); g.moveTo(-1.4, -1.98); g.quadraticCurveTo(0, -1.66, 1.4, -1.98); g.quadraticCurveTo(0, -2.5, -1.4, -1.98); g.fillStyle = css(mix(col, dk, 0.72)); g.fill();
  const gore = i => { g.moveTo(0, -3.3); g.bezierCurveTo(xs(i) * 0.62, -3.3, xs(i), -2.75, xs(i), yb(i)); const m = (xs(i) + xs(i + 1)) / 2; g.quadraticCurveTo(m, yb(i) - 0.17, xs(i + 1), yb(i + 1)); g.bezierCurveTo(xs(i + 1), -2.75, xs(i + 1) * 0.62, -3.3, 0, -3.3); };
  for (let i = 0; i < N; i++) { g.beginPath(); gore(i); g.fillStyle = i % 2 ? '#fff3dc' : col; g.fill(); g.strokeStyle = 'rgba(60,24,34,.35)'; g.lineWidth = 0.02; g.stroke(); }
  g.save(); g.beginPath(); for (let i = 0; i < N; i++) gore(i); g.clip(); let q = g.createRadialGradient(-0.6, -2.95, 0.1, -0.3, -2.6, 1.9); [[0, 'rgba(255,250,225,.6)'], [0.3, 'rgba(255,244,214,.12)'], [0.55, 'rgba(60,20,50,.12)'], [1, 'rgba(38,12,42,.72)']].forEach(s => q.addColorStop(s[0], s[1])); g.fillStyle = q; g.fillRect(-2, -4, 4, 3); g.restore();
  yield;
  // timber crate with steel corners and a star
  const rr = (x, y, w, h, r, f) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = f; g.fill(); }, wood = ['#ffd79a', '#e0a058', '#a9683a', '#6d3b2a'];
  poly(g, [[-0.42, -0.84], [0, -1.02], [0.42, -0.84]], dk); poly(g, [[-0.34, -0.84], [0, -0.98], [0.34, -0.84]], '#caa36a');
  rr(-0.86, -0.86, 1.72, 1.74, 0.09, dk); for (let i = 0; i < 5; i++) { rr(-0.8, -0.8 + i * 0.325, 1.6, 0.3, 0.03, hgrad(g, -0.8, 0.8, [[0, wood[0]], [0.3, mix(wood[0], wood[1], 0.6 + VAL[i] * 0.4)], [0.75, wood[2]], [1, wood[3]]])); g.fillStyle = 'rgba(255,245,215,.5)'; g.fillRect(-0.77, -0.79 + i * 0.325, 1.3, 0.02); g.strokeStyle = 'rgba(80,40,24,.35)'; g.lineWidth = 0.014; g.beginPath(); for (let k = 0; k < 3; k++) { const y = -0.72 + i * 0.325 + k * 0.07, x = -0.7 + VAL[i * 3 + k] * 0.8; g.moveTo(x, y); g.lineTo(x + 0.5, y + 0.01); } g.stroke(); }
  for (const x of [-0.84, 0.6]) rr(x, -0.84, 0.24, 1.7, 0.04, hgrad(g, x, x + 0.24, x < 0 ? [[0, '#ffe3ae'], [1, '#c98a4c']] : [[0, '#a2653b'], [1, '#5f3226']]));
  const teal = '#2f7f86'; for (const m of [-1, 1]) for (const n of [-1, 1]) { g.save(); g.scale(m, n); g.beginPath(); g.moveTo(-0.9, -0.9); g.lineTo(-0.42, -0.9); g.lineTo(-0.5, -0.74); g.lineTo(-0.74, -0.74); g.lineTo(-0.74, -0.5); g.lineTo(-0.9, -0.42); g.fillStyle = m > 0 ? css(mix(teal, '#d8fff4', n > 0 ? 0.42 : 0.2)) : css(mix(teal, '#0c2430', n > 0 ? 0.25 : 0.5)); g.fill(); ell(g, -0.8, -0.8, 0.04, 0.04, m > 0 ? '#eafff8' : '#7fb6b4'); g.restore(); }
  ell(g, 0.02, -0.08, 0.47, 0.47, 'rgba(60,26,24,.55)'); ell(g, 0, -0.1, 0.46, 0.46, '#fff6e2'); ell(g, 0, -0.1, 0.39, 0.39, col); poly(g, Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU - Math.PI / 2, r = i % 2 ? 0.14 : 0.33; return [Math.cos(a) * r, Math.sin(a) * r - 0.1]; }), '#fff6e2');
  return { crate: true, c, white: whiten(c) };
}
/* ---------- bosses: one upright sprite per damage stage, plates fall away to show a glowing inside ---------- */
const BX = 1.45;
const seg = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)); return Math.hypot(x - ax - dx * t, y - ay - dy * t); };
const BOSS = [
  P => { // coral giant
    const R = rng(31), body = hull(R, 24, 11, 0.12), ex = 0, ey = -0.2, rock = hex('#5f7f80'), moss = hex('#5a8a52'), cor = hex('#ff7d68'), cream = hex('#f2e6cc'), hole = hex('#231a26'), bar = [];
    for (let i = 0; i < 400 && bar.length < 54; i++) { const c = [[-0.62, 0.14], [0.6, -0.5], [0.5, 0.36], [-0.3, -0.76], [0.72, 0.02]][i % 5], a = R() * TAU, d = R() * 0.3, x = c[0] + Math.cos(a) * d, y = c[1] + Math.sin(a) * d, r = 0.035 + R() * 0.055; if (Math.hypot(x - ex, y - ey) > 0.5 && Math.hypot(x, y) < 0.92 && bar.every(b => Math.hypot(b[0] - x, b[1] - y) > (b[2] + r) * 0.8)) bar.push([x, y, r]); }
    return { glow: ['#04505c', '#12b6b0', '#8dfbd0', '#ffffff'], bg: '#38e0c8', holes: [[[-0.7, 0.45], [0.75, -0.25]], [[0.35, 0.65], [-0.72, -0.45], [0.35, -0.8]]],
      f(x, y, q) { const n = fbm(x * 3.2, y * 3.2 + 9, 4), n2 = noise(x * 15, y * 15); q.t = body(x * 1.02 + (n - 0.5) * 0.12, y * 1.05 + (noise(x * 3 + 50, y * 3) - 0.5) * 0.12); q.h = Math.max(HZ, -0.5) * 0.8 + (n - 0.5) * 0.42 + (n2 - 0.5) * 0.025;
        const m = smooth(0.5, 0.62, noise(x * 2.3 + 11, y * 2.3 + 4) + y * 0.12); tint(q, rock, 0.7 + n * 0.6); q.r = lerp(q.r, moss[0], m * 0.8); q.g = lerp(q.g, moss[1], m * 0.8); q.b = lerp(q.b, moss[2], m * 0.8); q.gl = 0.25;
        const c = noise(x * 2.1 + 70, y * 2.1 + 31) + 0.1 * n2, d = Math.hypot((x - ex) * 0.95, y - ey), far = smooth(0.46, 0.56, d); if (c > 0.6 && far > 0) { const w = Math.abs(Math.sin(noise(x * 5, y * 5) * 26)), k = smooth(0.6, 0.66, c) * far; q.h += k * (0.07 + 0.045 * w); q.r = lerp(q.r, cor[0] * (0.7 + 0.35 * w), k); q.g = lerp(q.g, cor[1] * (0.6 + 0.45 * w), k); q.b = lerp(q.b, cor[2] * (0.65 + 0.4 * w), k); }
        for (const b of bar) { const dx = x - b[0], dy = y - b[1]; if (Math.abs(dx) > b[2] || Math.abs(dy) > b[2]) continue; const s = Math.hypot(dx, dy) / b[2]; if (s < 1) { q.h += b[2] * 1.1 * (1 - s) * (s > 0.4 ? 1 : 0.2) + 0.02; tint(q, s < 0.4 ? hole : cream, 0.84 + 0.16 * Math.sin(Math.atan2(dy, dx) * 9)); q.gl = 0; } }
        // the eye crater: heavy lids around a pit
        const lid = d / (1 + 0.1 * Math.cos(Math.atan2(y - ey, x - ex) * 2)); q.h += 0.2 * Math.exp(-Math.pow((lid - 0.43) / 0.075, 2)); if (lid < 0.37) { q.h -= 0.45 * smooth(0.38, 0.3, lid); tint(q, hole); q.gl = 0; q.ao = 0.7; q.e = 1; } },
      over(g, ok) { // coral trees and weed, light on their upper left
        const tree = (x, y, a, len, w, c, seed) => { if (!ok(x, y)) return; const Q = rng(seed), s = [], go = (x, y, a, l, w, d) => { const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; s.push([x, y, X, Y, w]); if (d) for (const m of [-1, 1]) go(X, Y, a + m * (0.3 + Q() * 0.35), l * (0.68 + Q() * 0.2), w * 0.78, d - 1); }; go(x, y, a, len, w, 3); g.lineCap = 'round'; for (const [col, k, o] of [[mix(c, '#2a0a24', 0.6), 1.25, 0.1], [c, 1, 0], [mix(c, '#fff2d8', 0.6), 0.32, -0.26]]) { g.strokeStyle = css(col); for (const e of s) { g.lineWidth = e[4] * k; g.beginPath(); g.moveTo(e[0] + e[4] * o, e[1] + e[4] * o); g.lineTo(e[2] + e[4] * o, e[3] + e[4] * o); g.stroke(); } } };
        tree(-0.55, -0.7, -2.1, 0.19, 0.095, '#ff6f61', 5); tree(0.1, -0.92, -1.45, 0.13, 0.085, '#ffb04f', 8); tree(0.68, -0.64, -0.8, 0.2, 0.095, '#ff6f61', 12); tree(-0.9, -0.12, -2.9, 0.13, 0.08, '#e8589a', 15); tree(0.94, 0.05, -0.1, 0.13, 0.08, '#ffb04f', 21); tree(-0.28, 0.42, 2.0, 0.1, 0.06, '#e8589a', 33);
        for (let i = 0; i < 15; i++) { const x = -0.68 + i * 0.1 + VAL[i] * 0.05, y = 0.86 * Math.sqrt(1 - x * x) - 0.24 - 0.1 * VAL[i + 9]; if (!ok(x, y)) continue; const L = 0.24 + 0.3 * VAL[i + 5], b = (VAL[i + 30] - 0.5) * 0.22, fr = (w, o) => { g.beginPath(); g.moveTo(x - w * 0.5 + o, y); g.bezierCurveTo(x - w + b + o, y + L * 0.35, x - w - b + o, y + L * 0.7, x + b * 0.5 + o, y + L); g.bezierCurveTo(x + w - b + o, y + L * 0.7, x + w + b + o, y + L * 0.35, x + w * 0.5 + o, y); g.fill(); }; g.fillStyle = '#0d2b2a'; fr(0.052, 0.012); g.fillStyle = ['#2c6b4c', '#3f8653', '#7a8f3c'][i % 3]; fr(0.042, 0); g.fillStyle = ['#7fbf7c', '#a8d680', '#d8d477'][i % 3]; fr(0.012, -0.014); }
        if (ok(-0.62, 0.3)) for (const [col, k, o] of [['#6b1f3a', 1.12, 0.015], ['#ffc04a', 1, 0], ['#fff0b0', 0.45, -0.012]]) poly(g, Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU + 0.3, r = (i % 4 === 0 ? 0.17 : i % 2 ? 0.115 : 0.065) * k; return [-0.62 + o + Math.cos(a) * r, 0.3 + o + Math.sin(a) * r]; }), col); } };
  },
  P => { // horned colossus
    const sand = hex('#c26b45'), band = hex('#8a3f38'), pale = hex('#efb27a'), bone = hex('#f6e2bb'), tip = hex('#6b3a34'), dark = hex('#24101a'), HN = [];
    for (let i = 0; i <= 30; i++) { const t = i / 30, u = 1 - t; HN.push([u * u * u * 0.56 + 3 * u * u * t * 1.12 + 3 * u * t * t * 1.42 + t * t * t * 1.0, -(u * u * u * 0.56 + 3 * u * u * t * 0.6 + 3 * u * t * t * 0.98 + t * t * t * 1.32), 0.2 * Math.pow(1 - t, 0.75) + 0.012]); }
    return { glow: ['#7a1c06', '#ff7a1e', '#ffd36a', '#fffbe0'], bg: '#ff8a2e', holes: [[[0.8, -0.05], [-0.35, -0.95]], [[-0.8, 0.0], [0.4, 0.7], [0.25, -0.72]]],
      f(x, y, q, stage) { const m = Math.abs(x), n = fbm(x * 3 + 5, y * 3, 4), n2 = noise(x * 16, y * 16), w = (n - 0.5) * 0.22, a = 1 - Math.pow(x / 0.9, 2) - Math.pow((y + 0.24) / 0.76, 2), b = 1 - Math.pow(x / 0.6, 4) - Math.pow((y - 0.4) / 0.5, 4), t = Math.max(a, b * 0.8) + w; q.t = t; q.h = 0.72 * Math.sqrt(clamp(t)) + (n - 0.5) * 0.4 + (n2 - 0.5) * 0.02;
        const s = Math.sin((y + noise(x * 2, y * 2) * 0.35) * 30); q.h += s * 0.014; tint(q, sand, 0.75 + n * 0.5); const k = smooth(0.1, 0.9, s) * 0.55; q.r = lerp(q.r, band[0], k); q.g = lerp(q.g, band[1], k); q.b = lerp(q.b, band[2], k);
        // brow, cheekbones, sockets, nose, teeth
        const br = seg(m, y, 0.08, -0.3, 0.68, -0.62); q.h += 0.24 * Math.exp(-br * br / 0.011); const ck = seg(m, y, 0.34, 0.1, 0.7, -0.08); q.h += 0.15 * Math.exp(-ck * ck / 0.008); const hl = Math.max(Math.exp(-br * br / 0.007), Math.exp(-ck * ck / 0.006)) * 0.75; q.r = lerp(q.r, pale[0], hl); q.g = lerp(q.g, pale[1], hl); q.b = lerp(q.b, pale[2], hl);
        const ed = Math.hypot((m - 0.37) * 0.95, (y + 0.22) * 1.15 + (m - 0.37) * 0.35) / 0.225 + (n2 - 0.5) * 0.08; if (ed < 1) { q.h -= 0.5 * (1 - ed * ed * 0.8); tint(q, dark); q.em = smooth(0.85, 0, ed) * 0.55; q.e = 1; } else q.h += 0.08 * Math.exp(-Math.pow((ed - 1.1) / 0.14, 2));
        const no = m * 1.7 - (y + 0.06) * 0.62; if (y > -0.06 && y < 0.13 && no < 0) { q.h -= 0.28; tint(q, dark); q.e = 1; }
        const my = Math.max(Math.abs(y - 0.39 + x * x * 0.18) / (0.2 - 0.32 * x * x), m / 0.47); if (my < 1) { const X = x / 0.15, i = Math.floor(X), cx = Math.abs(X - i - 0.5) * 0.15, up = y < 0.39 - x * x * 0.18, len = 0.15 + 0.03 * VAL[i + (up ? 60 : 80)] - x * x * 0.24, dy = Math.abs(y - 0.39 + x * x * 0.18 + (up ? 0.1 : -0.1) * (1 - 1.5 * x * x)) - len / 2, dx = cx - 0.064, rd = 0.03, g = -(Math.hypot(Math.max(dx + rd, 0), Math.max(dy + rd, 0)) + Math.min(Math.max(dx + rd, dy + rd), 0) - rd); if (g > 0) { q.h = 0.72 + 0.1 * Math.sqrt(clamp(g / 0.045)) - x * x * 0.4; tint(q, bone, 0.88 + VAL[i + 90] * 0.12); q.gl = 0.2; } else { q.h = 0.6 - x * x * 0.4; tint(q, dark); q.em = 0.26 + 0.3 * smooth(0.05, 0, Math.abs(y - 0.39 + x * x * 0.18)); } q.e = 1; }
        if (m > 0.45 && y < -0.35) { let d = 9, at = 0; for (let i = 0; i <= 30; i++) { const e = Math.hypot(m - HN[i][0], y - HN[i][1]) - HN[i][2]; if (e < d) { d = e; at = i; } } const lost = stage === 2 && x > 0 && at > 11 + 9 * n; if (d < 0.1 && !lost) { const r = HN[at][2], c = r + d, z = Math.sqrt(Math.max(0, r * r - c * c)) * 1.3 + 0.18 + 0.02 * Math.sin(at * 2.1 + (m * 9)); if ((d < 0.01 && z > q.h) || q.t < 0) { q.h = z; const f = at / 30; tint(q, bone, 1 - 0.14 * (at % 3 === 0 ? 1 : 0)); const g = smooth(0.55, 1, f); q.r = lerp(q.r, tip[0], g); q.g = lerp(q.g, tip[1], g); q.b = lerp(q.b, tip[2], g); q.gl = 0.3; q.em = 0; q.e = 1; } q.t = Math.max(q.t, -d * 4); q.id = -1; } } },
      over() {} };
  },
  P => { // machine asteroid
    const R = rng(77), body = hull(R, 22, 10, 0.1), rock = hex('#8b8b70'), steel = hex('#8fa09c'), dkst = hex('#4b5a5c'), acc = hex(P.accent), dark = hex('#12160f'), cy = -0.18, win = [];
    for (let i = 0; i < 9; i++) for (let j = 0; j < 8; j++) { const x = -0.84 + i * 0.21, y = -0.83 + j * 0.142; if (Math.hypot(x, y - cy) > 0.5 && VAL[i * 9 + j + 100] > 0.42) win.push([x, y, VAL[i * 5 + j * 3 + 200]]); }
    const mech = (x, y) => 0.42 - y + (noise(x * 3, y * 3 + 8) - 0.5) * 0.5 - Math.max(0, x - 0.45) * 0.4;
    return { mech, win, glow: ['#7a0c34', '#ff3f74', '#ffa9b4', '#ffffff'], bg: '#ff5a86', holes: [[[0.8, 0.1], [-0.55, 0.6]], [[-0.8, -0.25], [0.5, 0.7], [0.5, -0.8]]],
      f(x, y, q) { const n = fbm(x * 3 + 60, y * 3, 4), n2 = noise(x * 18, y * 18), p = Math.hypot(x, y - cy), m = mech(x, y); q.t = body(x * 1.05, y * 1.05); q.h = Math.max(HZ, -0.5) * 0.75;
        if (m < 0) { q.h += (n - 0.5) * 0.45 - 0.05; tint(q, rock, 0.6 + n * 0.7); }
        else { const pw = 0.34, ph = 0.23, cx = Math.floor((x + 2) / pw), row = Math.floor((y + 2) / ph), v = VAL[(row * 17 + cx * 5) & 511]; let fx = x + 2 - cx * pw, fy = y + 2 - row * ph, W = pw, D = ph, u = v; if (v < 0.4) { W = pw / 2; if (fx > W) { fx -= W; u = v + 0.3; } } else if (v < 0.62) { D = ph / 2; if (fy > D) { fy -= D; u = v + 0.2; } }
          const e = Math.min(fx, W - fx, fy, D - fy), rv = Math.hypot(Math.min(fx, W - fx) - 0.028, Math.min(fy, D - fy) - 0.028); q.h += u * 0.07 + smooth(0, 0.016, e) * 0.04 + 0.06; tint(q, u > 0.9 ? acc : u < 0.3 ? dkst : steel, (0.72 + 0.3 * VAL[(cx * 7 + row * 3) & 511]) * (0.88 + n2 * 0.16 + (n - 0.5) * 0.5)); q.gl = 0.4; if (e < 0.007) tint(q, dark, 2); else if (rv < 0.012) { q.h += 0.02; tint(q, steel, 1.15); } if (m < 0.04) { q.h += 0.06; tint(q, steel, 0.8); } }
        // reactor: a heavy ring around turning blades
        if (p < 0.46) { const a = Math.atan2(y - cy, x), b = Math.abs(((a / TAU * 12) % 1 + 1) % 1 - 0.5); q.e = 1; q.gl = 0.5; if (p > 0.31) { q.h = 0.95 - Math.pow((p - 0.385) / 0.075, 2) * 0.12; tint(q, b < 0.12 ? acc : steel, b < 0.12 ? 1 : 0.95); if (Math.abs(b - 0.12) < 0.02) q.h -= 0.03; } else { q.h = 0.5; tint(q, dark); q.gl = 0; q.em = 0.35 + 0.65 * smooth(0.3, 0.02, p); } } },
      over(g, ok, E) {
        const bar = (x0, y0, x1, y1, w, c = '#75827a') => { for (const [col, k, o] of [['#141a16', 1.5, 0.006], [c, 1, 0], ['#eef0cf', 0.3, -0.25 * w]]) for (const G of [g]) { G.strokeStyle = col; G.lineWidth = w * k; G.lineCap = 'butt'; G.beginPath(); G.moveTo(x0 + o, y0 + o); G.lineTo(x1 + o, y1 + o); G.stroke(); } };
        const truss = (x0, y0, x1, y1, w0, w1, n) => { if (!ok(x0, y0)) return; const L = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / L, ny = (x1 - x0) / L, at = (t, s) => { const w = lerp(w0, w1, t) * s; return [x0 + (x1 - x0) * t + nx * w, y0 + (y1 - y0) * t + ny * w]; }; for (let i = 0; i < n; i++) { bar(...at(i / n, i % 2 ? 1 : -1), ...at((i + 1) / n, i % 2 ? -1 : 1), 0.02, '#59655e'); bar(...at((i + 1) / n, -1), ...at((i + 1) / n, 1), 0.018, '#59655e'); } bar(...at(0, -1), ...at(1, -1), 0.032); bar(...at(0, 1), ...at(1, 1), 0.032); };
        truss(-0.5, -0.66, -0.62, -1.2, 0.09, 0.025, 6); truss(0.3, -0.82, 0.34, -1.3, 0.085, 0.02, 6); truss(0.82, -0.1, 1.22, -0.34, 0.1, 0.07, 4); truss(-0.84, 0.1, -1.22, 0.02, 0.1, 0.07, 4);
        if (ok(-0.1, -0.86)) { bar(-0.1, -0.84, -0.1, -1.12, 0.02); bar(-0.18, -1.0, -0.02, -1.0, 0.014); bar(-0.16, -1.06, -0.04, -1.06, 0.014); }
        if (ok(0.55, -0.6)) { bar(0.52, -0.6, 0.66, -0.76, 0.045); g.save(); g.translate(0.72, -0.86); g.rotate(0.6); bar(0, 0.22, 0, 0, 0.03); ell(g, 0.01, 0.01, 0.21, 0.085, '#141a16'); ell(g, 0, 0, 0.2, 0.075, '#dfe0c0'); ell(g, 0.03, 0.012, 0.15, 0.05, '#7f8a76'); bar(0, 0, 0, -0.13, 0.016); ell(g, 0, -0.14, 0.022, 0.022, '#ff5a86'); g.restore(); }
        for (const w of win) if (ok(w[0], w[1]) && mech(w[0], w[1]) > 0.08 && Math.hypot(w[0], w[1]) < 0.82) { g.fillStyle = '#12160f'; g.fillRect(w[0] - 0.068, w[1] - 0.034, 0.136, 0.062); const n = w[2] > 0.55 ? 3 : 2; for (let k = 0; k < n; k++) { const W = 0.12 / n, x = w[0] - 0.06 + k * W + 0.004; g.fillStyle = w[2] < 0.12 ? '#39402f' : '#ffe488'; g.fillRect(x, w[1] - 0.026, W - 0.008, 0.046); g.fillStyle = w[2] < 0.12 ? '#39402f' : '#fff8d0'; g.fillRect(x, w[1] - 0.026, W - 0.008, 0.016); } }
        for (const [x, y] of LAMP) if (ok(x > 0 ? 0.82 : -0.84, x > 0 ? -0.1 : 0.1)) { ell(g, x + 0.01, y + 0.01, 0.085, 0.085, '#141a16'); ell(g, x, y, 0.078, 0.078, '#8d9a90'); ell(g, x, y, 0.055, 0.055, '#fff8d8'); } } };
  },
  () => { // eclipse core
    const R = rng(12), body = hull(R, 44, 9, 0.006), glass = hex('#120d1b'), edge = hex('#33244a'), cy = -0.14, sp = Array.from({ length: 11 }, (_, i) => { const a = (i + 0.3 + R() * 0.5) / 11 * TAU; return [Math.cos(a), Math.sin(a), 0.14 + R() * 0.08, 0.98 + R() * 0.26]; });
    return { glow: ['#8a0f12', '#ff4a1a', '#ffc14a', '#fffdf0'], bg: '#ff5a22', light: '#7f8fc4', amb: 0.45, core: true, holes: [[[0.6, 0.35], [-0.65, -0.35]], [[-0.55, 0.55], [0.7, -0.45], [0.05, 0.85]]],
      f(x, y, q) { q.t = body(x * 1.1, y * 1.1); q.h = Math.max(HZ, -0.5); const k = VAL[HI + 300]; tint(q, k > 0.7 ? edge : glass, 0.6 + k * 0.6); q.gl = 1.1;
        for (const c of sp) { const u = x * c[0] + y * c[1], v = Math.abs(y * c[0] - x * c[1]), t = Math.min(c[2] - v, (c[3] - u) * 0.42 - v * 0.55 + 0.02, u - 0.4), z = 0.08 + t * 1.8; if (t > -0.1 && z > q.h) { q.h = z; tint(q, y * c[0] - x * c[1] > 0 ? glass : edge, 1.1); } q.t = Math.max(q.t, t * 2); }
        // starburst breach
        const X = x, Y = y - cy, p = Math.hypot(X, Y), a = Math.atan2(Y, X), s = a / TAU * 9 + 0.4, i = Math.floor(s), f = Math.abs(s - i - 0.5) * 2, rad = lerp(0.24, 0.42 + 0.34 * VAL[((i + 9) % 9) + 40], Math.pow(1 - f, 2.2)); if (p < rad) { q.h = 0.1; q.gl = 0; tint(q, [40, 6, 6]); q.em = clamp(0.5 + 0.5 * smooth(0.6, 0.05, p) + (fbm(x * 7, y * 7, 3) - 0.5) * 0.8); q.e = 1; } else { q.em = Math.max(Math.exp(-(p - rad) * 22) * 0.6, smooth(0.03, 0.004, q.e) * 0.7); } },
      over() {} };
  }
];
const LAMP = [[1.24, -0.36], [-1.25, 0.01]];
function* buildBoss(sector, v) {
  const P = palette[sector], B = BOSS[sector](P), S = scatter(rng(sector * 7 + 3), 0.4, 1.35), N = 580, gone = [new Set()], near = p => { let b = 0, d = 9; S.forEach((s, i) => { const e = Math.hypot(s[0] - p[0], s[1] - p[1]); if (e < d) { d = e; b = i; } }); return b; };
  for (const h of B.holes) gone.push(new Set([...gone[gone.length - 1], ...h.map(near)]));
  let V = v[0] ? v[0] : null; // a boss that was cut short goes on with its next stage
  for (let st = V ? V.lit.length : 0; st < 3; st++) { const out = gone[st];
    const s = yield* solid(N, BX, [LIGHT], P, { seeds: S, glow: B.glow, cracks: st ? 0 : 1, light: B.light, amb: B.amb }, (x, y, q) => {
      B.f(x, y, q, st); if (q.t > -0.4 && q.e < 0.1) { const f = smooth(0.09, 0, q.e); q.h -= f * 0.09; q.ao *= 1 - f * 0.35; }
      if (out.has(q.id)) { const p = Math.hypot(x, y), n = fbm(x * 5 + 3, y * 5, 4), r = 1 - Math.abs(2 * noise(x * 6 + 20, y * 6 + 20) - 1), t = Math.min(q.t, (0.8 - p) * 2 + (n - 0.5) * 0.3); q.t = t; q.h = Math.sqrt(Math.max(0, 0.7 - p * p)) * 0.6 - 0.12 + n * 0.12; tint(q, [34, 12, 16]); q.gl = 0; q.em = clamp(0.24 + r * r * r * 0.8 - (0.5 - n) * 0.5); q.ao = smooth(0, 0.12, q.e) * 0.25 + 0.3; q.e = 1; }
    });
    const L = s.lit[0], g = L.getContext('2d'); g.setTransform(N / 2 / BX, 0, 0, N / 2 / BX, N / 2, N / 2); B.over(g, (x, y) => { cell(S, x, y); return !out.has(CI); });
    const on = [[0.82, -0.1], [-0.84, 0.1], [-0.5, -0.66], [0.3, -0.82], [-0.1, -0.86]].map(p => { cell(S, p[0], p[1]); return !out.has(CI); });
    if (!V) V = { boss: true, on: [on], sector, ext: BX, bg: B.bg, lit: [L], em: [s.em], hot: s.hot, crack: s.crack, white: whiten(L) }; else { V.lit.push(L); V.em.push(s.em); V.on.push(on); }
    if (!st && sector === 0) V.eye = eyeSprite(); if (!st && sector === 2) V.beam = beamSprite(); v[0] = V; yield;
  }
}
function eyeSprite() { const c = canvas(256, 256), g = c.getContext('2d'); g.translate(128, 128); const q = g.createRadialGradient(0, 0, 10, 0, 0, 126); [[0, '#fffbe0'], [0.3, '#ffe25a'], [0.62, '#ff9a2e'], [0.86, '#c9341e'], [1, '#3a0d18']].forEach(s => q.addColorStop(s[0], s[1])); ell(g, 0, 0, 126, 126, q); for (let i = 0; i < 70; i++) { const a = i / 70 * TAU, r = 60 + VAL[i] * 55; g.strokeStyle = i % 2 ? 'rgba(255,246,190,.45)' : 'rgba(140,30,20,.35)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(Math.cos(a) * 34, Math.sin(a) * 34); g.lineTo(Math.cos(a + 0.05) * r, Math.sin(a + 0.05) * r); g.stroke(); } return c; }
function beamSprite() { const c = canvas(128, 256), g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, 'rgba(255,248,205,.75)'); q.addColorStop(0.4, 'rgba(250,240,170,.26)'); q.addColorStop(1, 'rgba(240,230,150,0)'); for (const k of [1, 0.72, 0.42]) { g.globalAlpha = 0.45; poly(g, [[64 - 7 * k, 0], [64 + 7 * k, 0], [64 + 60 * k, 256], [64 - 60 * k, 256]], q); } return c; }
const bubbles = {};
function bubble(sector) { // energy shield, one picture per place
  if (bubbles[sector]) return bubbles[sector]; const c = canvas(512, 512), g = c.getContext('2d'), pl = palette[sector].plasma, R = 250; g.translate(256, 256);
  let q = g.createRadialGradient(0, 0, R * 0.3, 0, 0, R); [[0, 0], [0.5, 0.05], [0.8, 0.17], [0.94, 0.42], [0.985, 0.95], [1, 0]].forEach(s => q.addColorStop(s[0], css(pl, s[1]))); ell(g, 0, 0, R, R, q);
  g.save(); g.beginPath(); g.arc(0, 0, R * 0.97, 0, TAU); g.clip(); g.lineWidth = 2.2; for (let i = -9; i <= 9; i++) for (let j = -10; j <= 10; j++) { const x = (i + (j & 1) / 2) * 48.5, y = j * 42, d = Math.hypot(x, y) / R; if (d > 1.5) continue; g.strokeStyle = css(mix(pl, '#ffffff', 0.35), 0.05 + 0.4 * smooth(0.4, 1.4, d)); g.beginPath(); for (let n = 0; n < 7; n++) { const a = n / 6 * TAU + TAU / 12, u = x + Math.cos(a) * 28, w = y + Math.sin(a) * 28, k = R * 0.97 * Math.sin(Math.min(1, Math.hypot(u, w) / R / 1.4) * Math.PI / 2) / Math.hypot(u, w), X = u * k, Y = w * k; n ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke(); } g.restore();
  g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 11; g.beginPath(); g.arc(0, 0, R * 0.87, LIGHT - 0.42, LIGHT + 0.22); g.stroke(); g.beginPath(); g.arc(0, 0, R * 0.87, LIGHT + 0.36, LIGHT + 0.42); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, R * 0.9, LIGHT + Math.PI - 0.4, LIGHT + Math.PI + 0.3); g.stroke();
  return bubbles[sector] = c;
}
function sparkle(ctx, x, y, r) { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, q = i % 2 ? r * 0.14 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.fill(); }

/* looping flame frames, shared by all rocks: warm, and icy for the comet */
const FL = {}, FN = 24;
function flames(ice) { const g = flameJob(ice ? 1 : 0); while (!g.next().done); return FL[ice ? 1 : 0]; }
function* flameJob(ice) {
  const F = FL[ice] || (FL[ice] = []); if (F.length === FN) return; const W = 72, H = 160, L = ramp(ice ? ['#1f4fd0', '#2f86f0', '#58baff', '#9fe2ff', '#e4f8ff', '#ffffff'] : ['#8c1a14', '#d63a16', '#ff7a24', '#ffb54a', '#ffe9a8', '#fffbe6']);
  while (F.length < FN) { const f = F.length; F.push(pixels(W, H, d => { for (let j = 0, o = 0; j < H; j++) for (let i = 0; i < W; i++, o += 4) { const u = (i + 0.5) / W * 2 - 1, v = (j + 0.5) / H, p = f / FN * 4;
    const n = noise(v * 2.6 + p, u * 2 + 9, 4) * 0.55 + noise(v * 5.2 + p * 2, u * 4.4 + 30, 8) * 0.3 + noise(v * 10.4 + p * 4, u * 8 + 50, 16) * 0.15, sw = (noise(v * 2 + p, 77, 4) - 0.5) * 0.7 * (1 - v), wd = 0.1 + 0.76 * Math.pow(v, 0.75), e = 1 - Math.abs(u + sw) / wd;
    const I = clamp(e * 1.2 + (n - 0.5) * 3 * (1.1 - v * 0.7) - (1 - v) * 0.42) * smooth(1, 0.8, v) * smooth(0, 0.12, v), q = (clamp(I * (0.25 + 0.85 * v)) * 255 | 0) * 3; d[o] = L[q]; d[o + 1] = L[q + 1]; d[o + 2] = L[q + 2]; d[o + 3] = smooth(0.04, 0.5, I) * 245; } })); yield; }
}
function drawRock(ctx, rock, x, y, r, angle, o) {
  if (!rock || !rock.s || !(r > 0) || !Number.isFinite(x + y)) return; o = o || {}; angle = num(angle, 0);
  const V = rock.s, kind = rock.kind, heat = kind === 'crate' ? 0 : clamp(num(o.heat, 0)), dmg = clamp(num(o.damage, 0)), t = num(o.t, 0), fl = clamp(num(o.flash, 0)), P = palette[rock.sector], pr = kind === 'crate' ? r * 1.32 : V.boss ? r * 1.36 : r * 1.24;
  ctx.save(); const ga = ctx.globalAlpha; ctx.translate(x, y);
  if (kind === 'comet') cometTail(ctx, rock, r, o, t, ga);
  else if (heat > 0.02) { const F = flames(), p = ((t * 19 + rock.ph * FN) % FN + FN) % FN, i = p | 0, f = p - i, fw = r * (2.75 + heat * 0.35), fh = r * (2.3 + 3.2 * heat), yb = r * 0.98, a = smooth(0, 0.3, heat);
    drawGlow(ctx, '#ff7430', 0, -r * 0.1, r * (1.7 + heat * 0.7), 0.6 * heat); ctx.globalAlpha = ga * a; ctx.drawImage(F[i], -fw / 2, yb - fh, fw, fh); ctx.globalAlpha = ga * a * f; ctx.drawImage(F[(i + 1) % FN], -fw / 2, yb - fh, fw, fh);
    ctx.fillStyle = '#ffd27a'; for (let k = 0; k < 6; k++) { const q = (t * (0.7 + VAL[k] * 0.6) + VAL[k + 9] + rock.ph) % 1, s = r * 0.045 * (1 - q); ctx.globalAlpha = ga * heat * (1 - q); ctx.beginPath(); ctx.arc((VAL[k + 20] - 0.5) * r * 1.9 * (1 - q * 0.4) + Math.sin(q * 9 + k) * r * 0.1, -r * 0.4 - q * fh * 0.95, s, 0, TAU); ctx.fill(); } }
  ctx.globalAlpha = ga; const beat = Math.pow(0.5 + 0.5 * Math.sin(t * 4.2 + rock.ph * 9), 2);
  if (kind === 'gold') drawGlow(ctx, '#ffd23c', 0, 0, r * 2, 0.62); else if (kind === 'bomb') drawGlow(ctx, '#ff2a1a', 0, 0, r * (1.7 + beat * 0.25), 0.4 + 0.45 * beat); else if (kind === 'split') drawGlow(ctx, '#b14cff', 0, 0, r * 1.75, 0.55);
  if (o.targeted) { const q = pr + Math.sin(t * 6) * r * 0.025; drawGlow(ctx, P.plasma, 0, 0, pr * 1.75 / 1.24, 0.4); ctx.globalAlpha = ga * 0.95; ctx.strokeStyle = P.plasma; ctx.lineWidth = clamp(r * 0.045, 1.5, 4); ctx.lineCap = 'round'; for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + TAU / 8 + t * 0.5; ctx.beginPath(); ctx.arc(0, 0, q, a - 0.34, a + 0.34); ctx.stroke(); } ctx.globalAlpha = ga; }
  if (V.boss) drawBoss(ctx, V, r, angle, dmg, t, heat, fl, ga);
  else if (V.crate) drawCrate(ctx, V, r, angle, dmg, fl, ga);
  else { const S = kind === 'armor' && num(o.armor, 1) < 0.5 ? V.off : V, R = (kind === 'comet' ? r * 0.74 : r) * EXT;
    ctx.rotate(angle);
    const pair = (set, dir, a) => { let p = ((dir - angle) / TAU * DIRS % DIRS + DIRS) % DIRS; const i = p | 0, f = p - i; ctx.globalAlpha = a; ctx.drawImage(set[i % DIRS], -R, -R, R * 2, R * 2); if (f > 0.01) { ctx.globalAlpha = a * f; ctx.drawImage(set[(i + 1) % DIRS], -R, -R, R * 2, R * 2); } };
    pair(S.lit, LIGHT, ga); ctx.globalCompositeOperation = 'lighter';
    if (heat > 0.02 && kind !== 'comet') pair(S.hot, Math.PI / 2, ga * heat * (kind === 'gold' || kind === 'armor' ? 0.5 : 0.85));
    if (S.em) { ctx.globalAlpha = ga * (kind === 'bomb' ? 0.75 + 0.25 * beat : 0.85 + 0.15 * Math.sin(t * 3)); ctx.drawImage(S.em, -R, -R, R * 2, R * 2); if (kind === 'bomb') { ctx.globalAlpha = ga; drawGlow(ctx, '#ff4a1c', 0, 0, r * 0.75, 0.45 + 0.55 * beat); } }
    const c1 = clamp(dmg * 2), c2 = clamp(dmg * 2 - 1), fk = 0.9 + 0.1 * Math.sin(t * 13 + rock.ph * 9), K = S.crack;
    if (Array.isArray(K)) { if (c1 > 0.01) { ctx.globalAlpha = ga * c1 * fk; ctx.drawImage(K[0], -R, -R, R * 2, R * 2); } if (c2 > 0.01) { ctx.globalAlpha = ga * c2 * fk; ctx.drawImage(K[1], -R, -R, R * 2, R * 2); } }
    else if (dmg > 0.01) { ctx.globalAlpha = ga * Math.min(1, dmg * 1.3) * fk; ctx.drawImage(K, -R, -R, R * 2, R * 2); }
    ctx.globalCompositeOperation = 'source-over'; if (fl > 0.01) { ctx.globalAlpha = ga * fl * 0.92; ctx.drawImage(S.white, -R, -R, R * 2, R * 2); }
    if (kind === 'gold') { ctx.rotate(-angle); ctx.fillStyle = '#fffbe2'; for (let i = 0; i < 5; i++) { const q = t * 0.42 + i / 5 + rock.ph, c = Math.floor(q), a = Math.sin((q - c) * Math.PI), h = (c * 7 + i * 31 + rock.seed) & 511, d = r * (0.25 + 0.65 * VAL[h]), b = VAL[h + 60] * TAU; if (q - c > 0.6) continue; const e = Math.sin((q - c) / 0.6 * Math.PI); ctx.globalAlpha = ga * e * a; sparkle(ctx, Math.cos(b) * d, Math.sin(b) * d * 0.8 - r * 0.16, r * (0.3 + 0.2 * VAL[h + 9]) * e); } } }
  if (num(o.shield, 0) > 0.01 && V.boss) { const s = clamp(o.shield), B = r * 1.5 * (0.94 + 0.06 * s + 0.01 * Math.sin(t * 2.4)); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = ga * s * (0.9 + 0.1 * Math.sin(t * 3.1)); ctx.drawImage(bubble(rock.sector), -B, -B, B * 2, B * 2); ctx.strokeStyle = css(mix(P.plasma, '#ffffff', 0.5)); ctx.lineWidth = Math.max(1.5, r * 0.022); ctx.lineCap = 'round'; for (let i = 0; i < 3; i++) { const a = t * (0.5 + i * 0.17) + i * 2.1; ctx.globalAlpha = ga * s * 0.7; ctx.beginPath(); ctx.arc(0, 0, B * 0.965, a, a + 0.5); ctx.stroke(); } }
  ctx.restore();
}
function cometTail(ctx, rock, r, o, t, ga) {
  const F = flames(1), p = ((t * 15 + rock.ph * FN) % FN + FN) % FN, i = p | 0, f = p - i; ctx.save(); ctx.rotate(-num(o.dir, 0));
  drawGlow(ctx, '#58b4ff', 0, -r * 0.2, r * 1.9, 0.75);
  for (const [w, h, a] of [[2.2, 8, 0.6], [1.5, 5.2, 1]]) { const fw = r * w, fh = r * h, yb = r * 0.72; ctx.globalAlpha = ga * a; ctx.drawImage(F[i], -fw / 2, yb - fh, fw, fh); ctx.globalAlpha = ga * a * f; ctx.drawImage(F[(i + 1) % FN], -fw / 2, yb - fh, fw, fh); }
  ctx.fillStyle = '#eafaff'; for (let k = 0; k < 9; k++) { const q = (t * (0.45 + VAL[k] * 0.4) + VAL[k + 9] + rock.ph) % 1; ctx.globalAlpha = ga * (1 - q) * 0.95; sparkle(ctx, (VAL[k + 20] - 0.5) * r * (1.3 - q * 0.5), -r * 0.5 - q * r * 5.6, r * 0.13 * (1 - q * 0.5)); }
  ctx.restore();
}
function drawCrate(ctx, V, r, angle, dmg, fl, ga) {
  ctx.rotate(clamp(angle, -0.5, 0.5)); const put = c => ctx.drawImage(c, -1.55 * r, -3.4 * r, 3.1 * r, 4.5 * r); ctx.globalAlpha = ga; put(V.c);
  if (dmg > 0.05) { ctx.strokeStyle = '#3a1c22'; ctx.lineWidth = r * 0.05; ctx.lineJoin = 'round'; for (let i = 0; i < 4; i++) { const k = clamp(dmg * 4 - i); if (!k) break; ctx.globalAlpha = ga * k; const X = [-0.62, 0.62, -0.5, 0.55][i] * r, Y = [-0.5, -0.32, 0.35, 0.3][i] * r, m = i % 2 ? -1 : 1; ctx.beginPath(); ctx.moveTo(X - m * r * 0.2, Y - r * 0.12); ctx.lineTo(X, Y); ctx.lineTo(X + m * r * 0.06, Y - r * 0.1); ctx.lineTo(X + m * r * 0.26, Y + r * 0.08); ctx.stroke(); } }
  if (fl > 0.01) { ctx.globalAlpha = ga * fl * 0.92; put(V.white); }
}
/* bosses stay upright so their faces read: the spin angle only rocks them a little */
function drawBoss(ctx, V, r, angle, dmg, t, heat, fl, ga) {
  const R = r * V.ext, n = V.sector, put = (c, a) => { if (a > 0.01) { ctx.globalAlpha = ga * Math.min(1, a); ctx.drawImage(c, -R, -R, R * 2, R * 2); } }, st = dmg < 0.3 ? 0 : dmg < 0.64 ? 1 : 2, k = Math.min(st, V.lit.length - 1), pulse = 0.5 + 0.5 * Math.sin(t * 2.3);
  drawGlow(ctx, V.bg, 0, 0, r * 1.9, 0.4 + 0.1 * pulse + 0.25 * dmg);
  const shard = front => { for (let i = 0; i < 9; i++) { const a = t * 0.45 + i / 9 * TAU, z = Math.sin(a); if (z > 0 !== front) continue; const c = 1.28 + 0.1 * VAL[i + 3], X = Math.cos(a) * r * c, Y = z * r * 0.3 + X * 0.22, s = r * (0.09 + 0.07 * VAL[i + 50]) * (1 + z * 0.25), b = t * (0.5 + VAL[i]) + i; ctx.save(); ctx.translate(X, Y); ctx.rotate(b); ctx.globalAlpha = ga; poly(ctx, [[-s, s * 0.2], [-s * 0.1, -s * 1.3], [s * 0.8, -s * 0.1], [0, s * 1.2]], '#150f1e'); poly(ctx, [[-s, s * 0.2], [-s * 0.1, -s * 1.3], [0, s * 0.1]], Math.cos(b) > 0 ? '#8c7fb0' : '#3b2c4c'); poly(ctx, [[-s * 0.1, -s * 1.3], [s * 0.8, -s * 0.1], [0, s * 0.1]], Math.cos(b) > 0 ? '#3b2c4c' : '#c7c2e0'); ctx.strokeStyle = '#ff7a3a'; ctx.lineWidth = Math.max(1, r * 0.012); ctx.beginPath(); ctx.moveTo(0, s * 1.2); ctx.lineTo(0, s * 0.1); ctx.lineTo(-s, s * 0.2); ctx.stroke(); ctx.restore(); } };
  ctx.globalAlpha = ga; ctx.rotate(Math.sin(angle) * 0.1); if (n === 3) shard(false);
  if (V.beam) for (const m of [0, 1]) { if (!V.on[k][m]) continue; ctx.save(); ctx.globalAlpha = ga * 0.85; ctx.translate(LAMP[m][0] * r, LAMP[m][1] * r); ctx.rotate((m ? 1.75 : -1.95) + Math.sin(t * 0.6 + m * 2) * 0.5); ctx.drawImage(V.beam, -r * 0.62, 0, r * 1.24, r * 2.3); ctx.restore(); }
  put(V.lit[k], 1); const nx = V.lit[k + 1], f = nx ? smooth([0.24, 0.58][k], [0.3, 0.64][k], dmg) : 0; if (f > 0.01) put(nx, f);
  ctx.globalCompositeOperation = 'lighter'; if (heat > 0.02) put(V.hot[0], heat * 0.7); put(V.em[k], (1 - f) * (0.78 + 0.22 * pulse)); if (f > 0.01) put(V.em[k + 1], f); put(V.crack, 0.12 + 0.1 * pulse + clamp(dmg * 1.2) * 0.7);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = ga;
  if (V.eye) { const b = t % 5.3, bl = b < 0.24 ? Math.abs(b - 0.12) / 0.12 : 1, h = bl * (1 - 0.3 * dmg), e = r * 0.31, X = 0, Y = -0.2 * r, lx = Math.sin(t * 0.7) * e * 0.18, ly = e * 0.12; drawGlow(ctx, '#ffb02e', X, Y, r * 0.85, 0.55 * bl); ctx.save(); ctx.translate(X, Y); ctx.scale(1, Math.max(0.05, h)); ctx.drawImage(V.eye, -e, -e, e * 2, e * 2); ell(ctx, lx, ly, e * 0.2, e * 0.62, '#1c0a16'); ell(ctx, lx - e * 0.3, ly - e * 0.42, e * 0.15, e * 0.12, 'rgba(255,255,255,.95)'); ctx.restore(); ctx.fillStyle = 'rgba(20,8,18,.38)'; ctx.beginPath(); ctx.ellipse(X, Y, e, e * h, 0, Math.PI, TAU); ctx.ellipse(X, Y, e, e * h * 0.62, 0, TAU, Math.PI, true); ctx.fill(); }
  if (n === 1) for (const m of [-1, 1]) { const q = 0.85 + 0.15 * Math.sin(t * 9 + m) * Math.sin(t * 5.7), X = m * r * 0.36, Y = -0.2 * r; drawGlow(ctx, '#ff8a2e', X, Y, r * 0.34, 0.9 * q); drawGlow(ctx, '#fff0a8', X + Math.sin(t * 0.8) * r * 0.03, Y, r * 0.13 * q, 1); }
  if (n === 2) { ctx.save(); ctx.translate(0, -0.18 * r); ctx.rotate(t * 0.7); ctx.fillStyle = '#1c231e'; for (let i = 0; i < 6; i++) { ctx.rotate(TAU / 6); ctx.beginPath(); ctx.moveTo(r * 0.05, 0); ctx.quadraticCurveTo(r * 0.2, -r * 0.09, r * 0.305, -r * 0.03); ctx.lineTo(r * 0.28, r * 0.08); ctx.quadraticCurveTo(r * 0.16, r * 0.0, r * 0.05, 0); ctx.fill(); } ctx.restore(); ell(ctx, 0, -0.18 * r, r * 0.08, r * 0.08, '#8d9a90'); ell(ctx, -r * 0.01, -0.19 * r, r * 0.05, r * 0.05, '#ffd9de'); drawGlow(ctx, '#ff3f74', 0, -0.18 * r, r * 0.55, 0.4 + 0.3 * pulse); [[-0.62, -1.21], [0.34, -1.31], [-0.1, -1.13]].forEach((p, i) => { if (!V.on[k][i + 2]) return; const a = Math.pow(0.5 + 0.5 * Math.sin(t * 2.6 + i * 2), 4); ell(ctx, p[0] * r, p[1] * r, r * 0.025, r * 0.025, '#ff5a86'); drawGlow(ctx, '#ff3f64', p[0] * r, p[1] * r, r * 0.17, 0.3 + 0.7 * a); }); for (let i = 0; i < 2; i++) if (V.on[k][i]) drawGlow(ctx, '#fff3b8', LAMP[i][0] * r, LAMP[i][1] * r, r * 0.24, 0.9); }
  if (n === 3) { ctx.globalCompositeOperation = 'lighter'; drawGlow(ctx, '#ff6a24', 0, -0.14 * r, r * (0.8 + 0.08 * pulse), 0.75); drawGlow(ctx, '#fff2c0', 0, -0.14 * r, r * (0.3 + 0.05 * pulse), 1); ctx.globalCompositeOperation = 'source-over'; shard(true); }
  put(V.white, fl * 0.92);
}

/* ---------- cannon ---------- */
const PIVOT = 62, TIP = 90;
function cannonMuzzle(x, y, scale, angle) { return { x: x + Math.sin(angle) * TIP * scale, y: y - PIVOT * scale - Math.cos(angle) * TIP * scale }; }
const MET = { cream: ['#fff8e6', '#ecdcbc', '#a98f78', '#4c3f45'], brass: ['#fff0b8', '#dba24e', '#8a5230', '#3b2126'], steel: ['#cfd6d2', '#707c82', '#3a434d', '#161b24'], copper: ['#ffd9b0', '#d9764a', '#8a3a2c', '#38161c'] };
/* cannon skins: metals and accent, plus drawing hooks that replace a part. Hooks get E = { ctx, tube, rr, angle, s, lf, ch, pl, t, sh }.
   fins, barrel, muzzle and cap swing with the gun; trim and deco are baked into the base. */
const poly3 = (ctx, a, b, c, l, d) => { poly(ctx, [a, b, c], d); poly(ctx, [a, b, [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2]], l); };
const star = (ctx, x, y, r, f) => poly(ctx, Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU - Math.PI / 2, q = i % 2 ? r * 0.44 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), f);
const lips = (E, m, w, y0 = -77, y1 = -88) => { const c = E.ctx; c.beginPath(); c.moveTo(-12.5, y0); c.quadraticCurveTo(-13, y0 - 7, -w, y1); c.lineTo(w, y1); c.quadraticCurveTo(13, y0 - 7, 12.5, y0); c.closePath(); c.fillStyle = E.tube(w, m, E.angle); c.fill(); };
const GOLD = ['#fffbd8', '#ffcf3f', '#c07a14', '#5a2c0c'], RED = ['#ffd9d2', '#f0483e', '#a81f34', '#5a1026'], WHITE = ['#ffffff', '#f4f1ea', '#b9b3c4', '#6a6480'], BLUE = ['#d8f4ff', '#3f9be8', '#1d56ae', '#0f2b66'];
const SKINS = Object.assign(Object.create(null), {
  classic: { name: 'Classic', met: MET },
  steam: { name: 'Brass Baron', acc: '#3f9d86', met: { cream: ['#ffe9b4', '#d79a45', '#8a5426', '#3a2014'], brass: ['#ffdcc0', '#cf7044', '#86382a', '#351512'], steel: ['#b9a893', '#5f5148', '#352b2b', '#171114'], copper: ['#ffeab0', '#cf9238', '#7d4a20', '#351c12'] },
    dome: ['#fff3cc', '#eab860', '#b9782f', '#6f4020', '#2f1a17'],
    fins({ ctx, s, sh }) { for (const m of [-1, 1]) for (const [x, w] of [[33, 6.5], [25, 5]]) { const p = () => { ctx.beginPath(); ctx.moveTo(m * 14, -50 + s * 0.4); ctx.bezierCurveTo(m * x, -54 + s * 0.4, m * (x + 3), -40, m * (x + 1), -20); ctx.bezierCurveTo(m * x, 0, m * x, 8, m * 12, 7); }; ctx.lineCap = 'round'; for (const [c, k, o] of [['#33140f', 1.25, 0], [sh(m) ? '#d97b4c' : '#94442e', 1, 0], [sh(m) ? '#ffe0c0' : '#c86f4a', 0.28, -1.2]]) { ctx.save(); ctx.translate(o, 0); ctx.strokeStyle = c; ctx.lineWidth = w * k; p(); ctx.stroke(); ctx.restore(); } ctx.fillStyle = sh(m) ? '#f4c566' : '#9a662c'; ctx.save(); ctx.translate(m * (x + 1.4), -22); ctx.fillRect(-w * 0.85, -2.5, w * 1.7, 5); ctx.restore(); } },
    barrel({ ctx, rr, tube, ch, pl, angle }) { poly(ctx, [[-17, -50], [-12.5, -80], [12.5, -80], [17, -50]], tube(17, this.met.cream, angle)); for (let i = 0; i < 3; i++) { const w = 18 - i * 2, y = -59 - i * 9; rr(-w, y, w * 2, 5, 1.5, tube(w, this.met.brass, angle)); for (let k = -1; k < 2; k++) ell(ctx, k * w * 0.6, y + 2.5, 1.2, 1.2, '#ffe9b8'); if (ch > 0.02) { ctx.globalAlpha = clamp(ch * 3 - i); rr(-w + 2, y + 5.6, w * 2 - 4, 1.6, 0.8, pl); ctx.globalAlpha = 1; } } },
    muzzle(E) { lips(E, this.met.copper, 24, -76); E.ctx.beginPath(); E.ctx.ellipse(0, -88, 24, 5.4, 0, 0, TAU); E.ctx.fillStyle = E.tube(24, this.met.brass, E.angle); E.ctx.fill(); ell(E.ctx, 0, -88.4, 20, 3.8, '#5a2c1c'); },
    cap({ ctx, angle }) { ctx.save(); ctx.translate(0, -PIVOT); ctx.rotate(angle * 1.6); for (const [r, c] of [[21, '#3a1c12'], [19.6, '#c98a36']]) { ctx.fillStyle = c; ctx.beginPath(); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, q = i % 4 < 2 ? r : r - 4.2; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.fill(); } ctx.restore(); },
    deco({ ctx, rr }) { for (const m of [-1, 1]) { const x = m * 64; rr(x - 6, -40, 12, 34, 2, hgrad(ctx, x - 6, x + 6, [[0, '#a85a38'], [0.25, '#ffdcc0'], [0.5, '#cf7044'], [1, '#4a1c18']])); for (const y of [-14, -27]) rr(x - 7.5, y, 15, 4, 1.5, hgrad(ctx, x - 7, x + 7, [[0, '#ffe9b0'], [0.5, '#cf9238'], [1, '#5a3018']])); poly(ctx, [[x - 6, -38], [x - 9.5, -46], [x + 9.5, -46], [x + 6, -38]], hgrad(ctx, x - 9, x + 9, [[0, '#ffe9b0'], [0.5, '#cf9238'], [1, '#5a3018']])); ell(ctx, x, -46, 9.5, 2.2, '#2a1210'); }
      for (let i = -5; i <= 5; i++) ell(ctx, i * 8.6, -21.5 + Math.abs(i) * -0.5, 1.5, 1.5, i < 1 ? '#fff0c0' : '#a87636'); },
    live({ ctx, t }) { for (const m of [-1, 1]) for (let i = 0; i < 3; i++) { const q = (t * 0.32 + i / 3 + (m > 0 ? 0.17 : 0)) % 1; drawGlow(ctx, '#e9ded6', m * 64 + Math.sin(q * 5 + i) * 3 + q * 7, -48 - q * 30, 5 + q * 11, 0.5 * (1 - q) * smooth(0, 0.1, q)); } } },
  candy: { name: 'Candy Rocket', acc: '#28bdb2', met: { cream: WHITE, brass: ['#ffe3f1', '#ff6fae', '#c43a86', '#6a1a58'], steel: WHITE, copper: RED },
    dome: ['#ffffff', '#fff6ee', '#eddfe6', '#b59cb8', '#69547c'],
    fins({ ctx, s, sh }) { for (const m of [-1, 1]) { const p = () => { ctx.beginPath(); ctx.moveTo(m * 13, -40 + s * 0.4); ctx.bezierCurveTo(m * 30, -38, m * 44, -20, m * 43, 6); ctx.bezierCurveTo(m * 43, 16, m * 32, 16, m * 30, 8); ctx.bezierCurveTo(m * 28, -1, m * 22, 1, m * 12, 2); ctx.closePath(); }; p(); ctx.fillStyle = sh(m) ? '#35d2c4' : '#168a92'; ctx.fill(); ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.strokeStyle = sh(m) ? '#d9fff4' : '#3bb8b4'; ctx.beginPath(); ctx.moveTo(m * 18, -37 + s * 0.4); ctx.bezierCurveTo(m * 32, -33, m * 40, -18, m * 40, 3); ctx.stroke(); ell(ctx, m * 31, -9, 4.6, 4.6, sh(m) ? '#fff6e6' : '#c9d6dc'); } },
    barrel({ ctx, tube, ch, pl, angle, rr }) { const p = () => { ctx.beginPath(); ctx.moveTo(-18, -50); ctx.bezierCurveTo(-19, -66, -14, -72, -13, -84); ctx.lineTo(13, -84); ctx.bezierCurveTo(14, -72, 19, -66, 18, -50); ctx.closePath(); }; p(); ctx.fillStyle = tube(18, WHITE, angle); ctx.fill(); ctx.save(); p(); ctx.clip(); ctx.fillStyle = tube(18, RED, angle); for (let y = -112; y < -30; y += 13) { ctx.beginPath(); ctx.moveTo(-22, y + 16); ctx.quadraticCurveTo(0, y + 17, 22, y); ctx.lineTo(22, y + 6.5); ctx.quadraticCurveTo(0, y + 23.5, -22, y + 22.5); ctx.fill(); } ctx.restore(); if (ch > 0.02) { ctx.globalAlpha = ch; rr(-17, -56, 34, 2, 1, pl); ctx.globalAlpha = 1; } },
    muzzle({ ctx, rr, tube, angle }) { rr(-20, -91, 40, 11, 5.5, tube(20, this.met.brass, angle)); for (let i = 0; i < 7; i++) { ctx.save(); ctx.translate(-15 + i * 5, -83.4 + (i % 2) * 1.6); ctx.rotate(i * 1.3); ctx.fillStyle = ['#fff6e6', '#ffd84a', '#35d2c4'][i % 3]; ctx.fillRect(-1.7, -0.6, 3.4, 1.3); ctx.restore(); } ell(ctx, 0, -88.2, 16.6, 3.6, '#fff0f7'); },
    trim(ctx) { for (let i = -4; i < 4; i++) { if (i & 1) continue; ctx.beginPath(); ctx.ellipse(0, -12, Math.abs(i) * 13.5 + 0.01, 50, 0, i < 0 ? Math.PI : -Math.PI / 2, i < 0 ? Math.PI * 1.5 : 0); const j = Math.abs(i + 1) * 13.5 + 0.01; ctx.ellipse(0, -12, j, 50, 0, i < 0 ? Math.PI * 1.5 : 0, i < 0 ? Math.PI : -Math.PI / 2, true); ctx.fillStyle = 'rgba(240,72,70,.88)'; ctx.fill(); } },
    deco({ ctx, rr }) { for (let i = 0; i < 10; i++) ell(ctx, -51 + i * 11.4, -17, 6.4, 6, i % 2 ? '#ff7fb6' : '#fff6ee'); rr(-58, -21, 116, 5, 2.5, hgrad(ctx, -58, 58, [[0, '#ffffff'], [0.6, '#ff9cc6'], [1, '#a8447e']])); for (const m of [-1, 1]) { const x = m * 64; rr(x - 1.4, -26, 2.8, 22, 1, '#fff6ee'); ell(ctx, x + 0.8, -32.4, 10, 10, '#7a1f4a'); ell(ctx, x, -33, 9.6, 9.6, '#fff6ee'); ctx.fillStyle = m < 0 ? '#ff5f9e' : '#28bdb2'; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; ctx.beginPath(); ctx.moveTo(x, -33); ctx.quadraticCurveTo(x + Math.cos(a) * 7, -33 + Math.sin(a) * 7, x + Math.cos(a + 0.5) * 9.6, -33 + Math.sin(a + 0.5) * 9.6); ctx.arc(x, -33, 9.6, a + 0.5, a + 1.13); ctx.quadraticCurveTo(x + Math.cos(a + 0.6) * 7, -33 + Math.sin(a + 0.6) * 7, x, -33); ctx.fill(); } ell(ctx, x - 3.6, -37.4, 2.4, 1.5, 'rgba(255,255,255,.9)'); } } },
  arctic: { name: 'Polar Star', acc: '#2f8fe6', met: { cream: ['#ffffff', '#e9f4fb', '#9fb9d4', '#46608c'], brass: BLUE, steel: ['#eaf6ff', '#8fa9c6', '#4d668a', '#1d2c4a'], copper: ['#ffffff', '#dcecf8', '#8aa6c6', '#3a5480'] },
    dome: ['#ffffff', '#f1f8fd', '#c4d9ea', '#7f9dc2', '#2f4674'],
    fins({ ctx, s, sh }) { for (const m of [-1, 1]) { const l = sh(m); poly(ctx, [[m * 13, -52 + s * 0.4], [m * 42, -34], [m * 48, -8], [m * 34, -14], [m * 12, -8]], l ? '#f4fbff' : '#8ba4c6'); poly(ctx, [[m * 13, -30 + s * 0.4], [m * 34, -14], [m * 12, -8]], l ? '#b8d2ea' : '#536c96'); poly(ctx, [[m * 20, -47.4], [m * 27, -43.8], [m * 32, -15.3], [m * 25, -12]], l ? '#3f9be8' : '#1d56ae'); poly(ctx, [[m * 12, 2], [m * 38, 2], [m * 30, 14], [m * 12, 10]], l ? '#d5e8f6' : '#5d779f'); } },
    barrel({ ctx, rr, tube, ch, pl, angle }) { rr(-14, -84, 28, 38, 1, tube(14, this.met.cream, angle)); for (const m of [-1, 1]) rr(m * 15 - 3, -78, 6, 30, 1, tube(6, m * Math.cos(angle) < 0 ? this.met.cream : this.met.steel, angle)); ctx.fillStyle = '#16305e'; ctx.fillRect(-7, -76, 14, 20); for (let i = 0; i < 4; i++) { ctx.globalAlpha = 0.3 + 0.7 * clamp(ch * 4 - i); poly(ctx, [[-5.5, -57 - i * 4.8], [0, -60 - i * 4.8], [5.5, -57 - i * 4.8], [5.5, -59.6 - i * 4.8], [0, -62.6 - i * 4.8], [-5.5, -59.6 - i * 4.8]], ch > 0.02 ? pl : '#7fc4f4'); } ctx.globalAlpha = 1; },
    muzzle({ ctx, tube, angle, sh }) { for (const m of [-1, 1]) for (const [x, y, w] of [[21, -101, 6], [27, -92, 5]]) { const l = sh(m); poly(ctx, [[m * 11, -76], [m * (x - w), -88], [m * x, y], [m * (x + 1), -84]], l ? '#7fd0ff' : '#2a69c0'); poly(ctx, [[m * 11, -76], [m * (x - w), -88], [m * x, y]], l ? '#eafaff' : '#6db6f2'); } poly(ctx, [[-13, -76], [-18.5, -83], [-18.5, -88], [18.5, -88], [18.5, -83], [13, -76]], tube(18.5, this.met.brass, angle)); ell(ctx, 0, -88, 18.5, 4, '#dff3ff'); },
    trim(ctx) { ctx.fillStyle = hgrad(ctx, -52, 52, [[0, '#8fd0ff'], [0.35, '#2f8fe6'], [1, '#0f2b66']]); for (const m of [-1, 1]) poly(ctx, [[0, -16], [m * 60, -31], [m * 60, -22], [0, -8]], ctx.fillStyle); ctx.strokeStyle = 'rgba(30,60,110,.4)'; ctx.lineWidth = 1; for (const x of [-30, -12, 12, 30]) { ctx.beginPath(); ctx.moveTo(x, -60); ctx.lineTo(x * 1.5, -26); ctx.stroke(); } },
    deco({ ctx }) { // snow on the shoulders, icicles and ice crystals beside the plinth
      ctx.fillStyle = '#ffffff'; for (const m of [-1, 1]) { ctx.beginPath(); ctx.moveTo(m * 14, -61); ctx.bezierCurveTo(m * 34, -59, m * 46, -47, m * 51, -30); ctx.quadraticCurveTo(m * 47, -27, m * 44, -34); ctx.quadraticCurveTo(m * 41, -30, m * 37, -40); ctx.quadraticCurveTo(m * 32, -36, m * 28, -46); ctx.quadraticCurveTo(m * 22, -44, m * 14, -52); ctx.fillStyle = m < 0 ? '#ffffff' : '#c6dbf0'; ctx.fill(); } for (let i = 0; i < 11; i++) { const x = -54 + i * 10.8, l = 7 + VAL[i + 4] * 9; poly3(ctx, [x, -9 + l], [x - 3, -10], [x + 3, -10], '#f4fcff', '#8cc6f0'); }
      for (const m of [-1, 1]) for (const [x, y, w] of [[60, -34, 5], [68, -24, 5], [54, -20, 4]]) { const p = m * x; poly(ctx, [[p - w, 4], [p - w, y + 8], [p, y], [p, 4]], m < 0 ? '#f2fbff' : '#a9d6f6'); poly(ctx, [[p + w, 4], [p + w, y + 9], [p, y], [p, 4]], m < 0 ? '#69b4ee' : '#2c62ae'); } } },
  obsidian: { name: 'Volcano Heart', acc: '#ff5a1e', met: { cream: ['#a89bb8', '#3d3348', '#211a2a', '#0c0811'], brass: ['#ffd98a', '#ff7a26', '#a82a14', '#3c0b0c'], steel: ['#8f84a4', '#322a3c', '#1a1421', '#09060c'], copper: ['#8d7ba0', '#30263a', '#1b1422', '#09060c'] },
    dome: ['#9a8cb0', '#4a3e58', '#2b2234', '#17111d', '#08050a'], edge: '#b9a8d0',
    fins({ ctx, s, sh }) { for (const m of [-1, 1]) for (const [y, x, Y, b] of [[-46, 40, -58, -30], [-28, 48, -30, -10], [-10, 40, 2, 8]]) { const l = sh(m); poly(ctx, [[m * 11, y + s * 0.4], [m * x, Y], [m * 12, b]], l ? '#5b4d6c' : '#1b1422'); poly(ctx, [[m * 13, (y + b) / 2 + 2], [m * x, Y], [m * 12, b]], l ? '#241b2d' : '#0c0811'); ctx.strokeStyle = l ? '#c9b8e0' : '#5a4a6c'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(m * 12, y + s * 0.4); ctx.lineTo(m * x, Y); ctx.stroke(); ctx.strokeStyle = '#ff6a22'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(m * 13, (y + b) / 2 + 2); ctx.lineTo(m * (x - 12), Y + (b - Y) * 0.2 + 2); ctx.stroke(); } },
    barrel({ ctx, ch, t, tube, angle }) { poly(ctx, [[-19, -50], [-15, -64], [-17, -68], [-12, -82], [12, -82], [16, -70], [14, -64], [19, -50]], tube(18, this.met.cream, angle)); poly(ctx, [[-4, -50], [3, -62], [-3, -72], [2, -82], [12, -82], [16, -70], [14, -64], [19, -50]], 'rgba(8,4,12,.42)'); const f = 0.7 + 0.3 * Math.sin(t * 3), p = () => { ctx.beginPath(); ctx.moveTo(-4, -50); ctx.lineTo(3, -62); ctx.lineTo(-3, -72); ctx.lineTo(2, -82); ctx.moveTo(3, -62); ctx.lineTo(13, -66); ctx.moveTo(-3, -72); ctx.lineTo(-13, -67); }; ctx.globalAlpha = f; ctx.strokeStyle = '#d8330f'; ctx.lineWidth = 3.6; p(); ctx.stroke(); ctx.globalAlpha = 1; ctx.strokeStyle = ch > 0.5 ? '#fff0b0' : '#ffb040'; ctx.lineWidth = 1.4; p(); ctx.stroke(); },
    muzzle({ ctx, sh }) { for (const [x, y, w] of [[-26, -98, 6], [-15, -103, 6], [15, -101, 6], [27, -96, 6]]) { const m = Math.sign(x); poly3(ctx, [x, y], [x * 0.5 - w, -76], [x * 0.5 + w, -76], sh(m) ? '#8a7ba2' : '#33283f', sh(m) ? '#2a2034' : '#0c0811'); } poly(ctx, [[-13, -74], [-19, -87], [19, -87], [13, -74]], '#1d1625'); poly(ctx, [[-13, -74], [-19, -87], [-6, -87], [-4, -74]], sh(-1) ? '#64567a' : '#2a2034'); ell(ctx, 0, -88, 18.5, 4, '#ff7a26'); ell(ctx, 0, -88.2, 16, 3.2, '#ffd27a'); },
    trim(ctx) { const v = [[-52, -14], [-46, -36], [-30, -53], [-10, -61], [12, -61], [32, -52], [47, -35], [52, -14], [30, -14], [6, -14], [-20, -14]], w = [[-27, -30], [-4, -38], [22, -31]]; [[0, 1, 0], [1, 2, 0], [2, 3, 0], [3, 4, 1], [4, 5, 1], [5, 6, 2], [6, 7, 2], [7, 8, 2], [8, 9, 2], [9, 10, 1], [10, 0, 0]].forEach((f, i) => poly(ctx, [v[f[0]], v[f[1]], w[f[2]]], ['#5d5070', '#7c6d94', '#4a3f5a', '#352b42', '#241c2e', '#191320', '#120d18', '#0f0a14', '#1c1523', '#2a2134', '#403550'][i])); poly(ctx, [v[3], w[0], w[1]], '#5a4d6c'); poly(ctx, [v[4], w[1], w[2]], '#1f1828'); poly(ctx, [v[10], w[0], w[1], v[9]], '#2b2236'); poly(ctx, [v[9], w[1], w[2]], '#1a1421');
      for (const [c, l] of [['rgba(216,51,15,.75)', 4], ['#ffb347', 1.5]]) { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(-50, -22); ctx.lineTo(-27, -28); ctx.lineTo(-12, -22); ctx.lineTo(6, -27); ctx.lineTo(22, -21); ctx.lineTo(38, -28); ctx.lineTo(54, -20); ctx.moveTo(-12, -22); ctx.lineTo(-18, -12); ctx.moveTo(22, -21); ctx.lineTo(27, -12); ctx.moveTo(38, -28); ctx.lineTo(41, -44); ctx.stroke(); } },
    deco({ ctx }) { for (const m of [-1, 1]) for (const [x, y, w] of [[57, -30, 7], [69, -22, 6], [63, -44, 6]]) poly3(ctx, [m * (x + 3), y], [m * x - w, 4], [m * x + w, 4], m < 0 ? '#7a6b90' : '#33283f', m < 0 ? '#251c2f' : '#0b0710'); for (const [x, l] of [[-41, 10], [-9, 13], [24, 9], [47, 12]]) { for (const [c, w] of [['#b8270e', 4.4], ['#ff8a2a', 2.6], ['#ffe08a', 1]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, -13); ctx.lineTo(x + 1, -13 + l); ctx.stroke(); } } },
    live({ ctx, t }) { for (let i = 0; i < 6; i++) { const q = (t * 0.4 + VAL[i + 5]) % 1; drawGlow(ctx, '#ff8a30', (VAL[i + 11] - 0.5) * 110 + Math.sin(q * 6 + i) * 4, -14 - q * 62, 4.5 * (1 - q * 0.6), (1 - q)); } } },
  gold: { name: 'Champion', acc: '#d8223f', met: { cream: GOLD, brass: ['#ffffff', '#ffe27a', '#d49320', '#6a3a10'], steel: ['#fff3b8', '#e8ae2a', '#9a5c10', '#472008'], copper: GOLD },
    dome: ['#fffde8', '#ffe068', '#efaa22', '#a8640f', '#4d240a'],
    fins({ ctx, s, sh }) { for (const m of [-1, 1]) for (let i = 4; i >= 0; i--) { const l = sh(m), a = -0.98 + i * 0.36, L = 45 - i * 4.4; ctx.save(); ctx.scale(m, 1); ctx.translate(10, -30 + i * 4.6 + s * 0.4); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, -5); ctx.bezierCurveTo(L * 0.5, -9, L * 0.9, -6, L, -1); ctx.bezierCurveTo(L * 0.9, 5, L * 0.4, 6, 0, 5); ctx.closePath(); ctx.fillStyle = l ? ['#fff0a0', '#ffdf66', '#ffcf3f', '#f5b92e', '#e8a41f'][i] : ['#c98a1c', '#b97812', '#a8680e', '#95580c', '#824a0a'][i]; ctx.fill(); ctx.strokeStyle = l ? '#8a4c0c' : '#4a2206'; ctx.lineWidth = 1; ctx.stroke(); ctx.strokeStyle = l ? '#fffbe0' : '#e0a840'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(4, -3); ctx.quadraticCurveTo(L * 0.6, -6, L * 0.92, -2); ctx.stroke(); ctx.restore(); } },
    muzzle(E) { const { ctx, tube, angle } = E; for (let i = -2; i <= 2; i++) { const x = i * 10.5, h = -104 + Math.abs(i) * 1.5; poly3(ctx, [x * 1.14, h], [x - 6, -84], [x + 6, -84], '#fff0a0', '#c98118'); ell(ctx, x * 1.14, h, 2.4, 2.4, i % 2 ? '#3fc6ff' : '#ff3f5e'); ell(ctx, x * 1.14 - 0.7, h - 0.7, 0.8, 0.8, '#fff'); } lips(E, GOLD, 23, -76); E.rr(-23, -90, 46, 6.5, 3, tube(23, this.met.brass, angle)); for (let i = -2; i <= 2; i++) ell(ctx, i * 9, -86.6, 1.7, 1.7, i % 2 ? '#3fc6ff' : '#e02848'); ell(ctx, 0, -89.6, 17, 3.2, '#ffe98a'); },
    trim(ctx) { ctx.fillStyle = hgrad(ctx, -52, 52, [[0, '#ff7a78'], [0.3, '#d8223f'], [1, '#5a0c26']]); ctx.beginPath(); ctx.moveTo(-60, -19); ctx.quadraticCurveTo(0, -10, 60, -19); ctx.lineTo(60, -29); ctx.quadraticCurveTo(0, -20, -60, -29); ctx.fill(); ctx.strokeStyle = 'rgba(255,248,200,.8)'; ctx.lineWidth = 1.2; for (const o of [0, 10]) { ctx.beginPath(); ctx.moveTo(-60, -19 - o); ctx.quadraticCurveTo(0, -10 - o, 60, -19 - o); ctx.stroke(); } ctx.strokeStyle = 'rgba(130,70,10,.45)'; for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.ellipse(0, -12, i * 11, 49, 0, Math.PI, TAU); ctx.stroke(); } },
    deco({ ctx }) { for (const m of [-1, 1]) for (let i = 0; i < 7; i++) { const a = i / 6, x = m * (54 + Math.sin(a * 2.6) * 13), y = -8 - a * 50; for (const n of [-1, 1]) { ctx.save(); ctx.translate(x, y); ctx.rotate(m * (0.5 - a * 1.1) + n * 0.75); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-4, -6, 0, -12); ctx.quadraticCurveTo(4, -6, 0, 0); ctx.fillStyle = m < 0 ? (n < 0 ? '#fff0a0' : '#f0b42c') : (n < 0 ? '#e0a024' : '#94580e'); ctx.fill(); ctx.strokeStyle = 'rgba(80,36,6,.7)'; ctx.lineWidth = 0.7; ctx.stroke(); ctx.restore(); } } ell(ctx, 1, -16, 11, 11, 'rgba(60,20,8,.5)'); ell(ctx, 0, -17, 10.6, 10.6, '#fff0a0'); ell(ctx, 0.6, -16.4, 9.4, 9.4, '#c98118'); star(ctx, 0, -17, 8, '#fffbe0'); },
    live({ ctx, t }) { ctx.fillStyle = '#fffdf0'; for (let i = 0; i < 4; i++) { const q = t * 0.5 + i / 4, c = Math.floor(q), e = Math.sin((q - c) * Math.PI); ctx.globalAlpha = e; sparkle(ctx, (VAL[(c * 3 + i * 17) & 511] - 0.5) * 100, -14 - VAL[(c * 5 + i * 11) & 511] * 42, 6 * e); } ctx.globalAlpha = 1; } }
});
const bases = new Map();
function cannonBase(sector, k, lamps, id) { // the fixed dome and plinth, cached per size and lamp count
  const key = `${sector}|${k}|${lamps}|${id}`, K = SKINS[id], M = K.met; let c = bases.get(key); if (c) return c; if (bases.size > 23) bases.clear();
  const P = palette[sector], pl = P.plasma, acc = K.acc || P.accent, ink = '#1a1620'; c = canvas(152 * k, 84 * k); const ctx = c.getContext('2d'); ctx.scale(c.width / 152, c.height / 84); ctx.translate(76, 72);
  const rr = (a, b, w, h, r, f) => { ctx.beginPath(); ctx.roundRect(a, b, w, h, r); ctx.fillStyle = f; ctx.fill(); };
  /* domed base */
  const dome = () => { ctx.beginPath(); ctx.moveTo(-52, -13); ctx.bezierCurveTo(-51, -43, -29, -61, 0, -61); ctx.bezierCurveTo(29, -61, 51, -43, 52, -13); ctx.closePath(); };
  dome(); let g = ctx.createRadialGradient(-22, -46, 3, -8, -26, 66); (K.dome || ['#fffaf0', '#f4e6c9', '#cdb596', '#846f69', '#3a3140']).forEach((q, i) => g.addColorStop([0, 0.22, 0.5, 0.74, 1][i], q)); ctx.fillStyle = g; ctx.fill();
  ctx.save(); dome(); ctx.clip();
  if (K.trim) K.trim(ctx); else {
  ctx.fillStyle = hgrad(ctx, -52, 52, [[0, mix(acc, P.light, 0.35)], [0.3, acc], [0.65, mix(acc, ink, 0.4)], [1, mix(acc, ink, 0.72)]]); ctx.beginPath(); ctx.moveTo(-60, -20); ctx.quadraticCurveTo(0, -11, 60, -20); ctx.lineTo(60, -28); ctx.quadraticCurveTo(0, -19, -60, -28); ctx.fill();
  ctx.strokeStyle = 'rgba(50,32,42,.42)'; ctx.lineWidth = 1; for (const e of [17, 37]) { ctx.beginPath(); ctx.ellipse(0, -12, e, 49, 0, Math.PI, TAU); ctx.stroke(); } ctx.strokeStyle = 'rgba(255,252,240,.5)'; for (const e of [18.2, 38.2]) { ctx.beginPath(); ctx.ellipse(0, -12, e, 49, 0, Math.PI, Math.PI * 1.5); ctx.stroke(); } }
  // light edge and a crisp shadow plane
  ctx.strokeStyle = K.edge || '#fffdf3'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-50, -20); ctx.bezierCurveTo(-46, -44, -28, -58.5, -8, -60); ctx.stroke();
  ctx.fillStyle = 'rgba(38,22,42,.3)'; ctx.beginPath(); ctx.moveTo(14, -64); ctx.bezierCurveTo(36, -48, 34, -26, 24, -10); ctx.lineTo(60, -10); ctx.lineTo(60, -64); ctx.fill(); ctx.strokeStyle = css(pl, 0.35 + lamps * 0.08); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(51, -16); ctx.bezierCurveTo(49, -34, 42, -46, 32, -53); ctx.stroke(); ctx.restore();
  if (K.deco && id !== 'arctic') K.deco({ ctx, rr });
  // charge lamps
  for (let i = -2; i <= 2; i++) { const lx = i * 14.5, ly = -35 + Math.abs(i) * 1.8, on = i + 2 < lamps; ell(ctx, lx, ly, 4.1, 4.1, '#4a3338'); ell(ctx, lx - 0.6, ly - 0.6, 3.4, 3.4, '#c8954e'); ell(ctx, lx, ly, 2.6, 2.6, on ? pl : '#2c2029'); if (on) drawGlow(ctx, pl, lx, ly, 10, 0.8); ell(ctx, lx - 0.9, ly - 0.9, 0.8, 0.8, 'rgba(255,255,255,.8)'); }
  // stepped plinth
  const step = (hw, y0, hh, m) => { rr(-hw, y0, hw * 2, hh, 3, hgrad(ctx, -hw, hw, [[0, m[1]], [0.1, m[0]], [0.3, m[1]], [0.68, m[2]], [1, m[3]]])); ctx.fillStyle = 'rgba(255,250,235,.55)'; ctx.fillRect(-hw + 3, y0 + 0.4, hw * 1.15, 1.2); ctx.fillStyle = 'rgba(15,8,18,.35)'; ctx.fillRect(-hw + 2, y0 + hh - 1.8, hw * 2 - 4, 1.8); };
  step(57, -15, 7, M.brass); step(65, -8.5, 11, M.steel); for (let i = 0; i < 9; i++) { const bx = -56 + i * 14; ell(ctx, bx, -3.2, 2, 2, '#1c2029'); ell(ctx, bx - 0.4, -3.7, 1.4, 1.4, i < 5 ? '#e4e6da' : '#7d868a'); }
  if (id === 'arctic') K.deco({ ctx, rr });
  bases.set(key, c); return c;
}
function drawCannon(ctx, x, y, scale, angle, o) {
  if (!(scale > 0) || !Number.isFinite(x + y)) return; o = o || {}; angle = num(angle, 0);
  const rec = clamp(num(o.recoil, 0)), ch = clamp(num(o.charge, 0)), t = num(o.t, 0), P = palette[sec(o.sector)], pl = P.plasma, id = SKINS[o.skin] ? o.skin : 'classic', K = SKINS[id], M = K.met, acc = K.acc || P.accent, ink = '#1a1620';
  // turned metal: the highlight slides across the tube as it swings, so light stays upper left
  const tube = (hw, m, a) => { const l = -0.6 * Math.cos(a) - 0.8 * Math.sin(a), p = 0.5 + 0.34 * l, g = ctx.createLinearGradient(-hw, 0, hw, 0); g.addColorStop(0, m[l < 0 ? 1 : 3]); g.addColorStop(clamp(p - 0.09, 0.02, 0.9), m[0]); g.addColorStop(clamp(p + 0.05, 0.05, 0.93), m[0]); g.addColorStop(clamp(p + (l < 0 ? 0.24 : 0.12), 0.1, 0.95), m[1]); g.addColorStop(clamp(l < 0 ? p + 0.55 : p - 0.45), m[2]); g.addColorStop(1, m[l < 0 ? 3 : 1]); return g; };
  const rr = (a, b, w, h, r, f) => { ctx.beginPath(); ctx.roundRect(a, b, w, h, r); ctx.fillStyle = f; ctx.fill(); };
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  // ground shadow falls right
  ctx.globalAlpha = 0.42; ell(ctx, 16, 2, 80, 9, '#0a060c'); ctx.globalAlpha = 1;
  if (ch > 0) drawGlow(ctx, pl, 0, -PIVOT - 20, 88, ch * 0.32);
  /* barrel */
  ctx.save(); ctx.translate(0, -PIVOT); ctx.rotate(angle); const s = rec * 13;
  // swept fins at the breech
  const lf = clamp(0.5 + 0.6 * Math.cos(angle) * 0.6 + 0.5 * Math.sin(angle));
  const E = { ctx, tube, rr, angle, s, lf, ch, pl, t, sh: m => (m < 0 ? lf : 1 - lf) > 0.5 };
  if (K.fins) K.fins(E); else for (const m of [-1, 1]) { ctx.beginPath(); ctx.moveTo(m * 13, -46 + s * 0.4); ctx.bezierCurveTo(m * 24, -40, m * 35, -24, m * 37, 4 + s * 0.4); ctx.bezierCurveTo(m * 30, -4, m * 22, -7, m * 12, -6); ctx.closePath(); const b = m < 0 ? lf : 1 - lf; ctx.fillStyle = hgrad(ctx, m * 12, m * 37, [[0, mix(acc, ink, 0.55 - b * 0.3)], [1, mix(acc, b > 0.5 ? P.light : ink, b > 0.5 ? 0.25 : 0.35)]]); ctx.fill(); ctx.strokeStyle = css(mix(acc, '#fff6e0', b * 0.75), 0.4 + b * 0.6); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(m * 13.5, -45 + s * 0.4); ctx.bezierCurveTo(m * 24, -40, m * 35, -24, m * 37, 4 + s * 0.4); ctx.stroke(); }
  // sliding tube
  ctx.save(); ctx.translate(0, s);
  rr(-11.5, -86, 23, 40, 2, tube(11.5, M.steel, angle));
  if (K.barrel) K.barrel(E); else for (let i = 0; i < 4; i++) { const w = 19.5 - i * 1.3, yy = -57 - i * 6.6; rr(-w, yy - 2.4, w * 2, 5, 2.5, tube(w, M.copper, angle)); if (ch > 0.02) { ctx.globalAlpha = clamp(ch * 4 - i) * 0.9; rr(-w + 1.5, yy + 2.6, w * 2 - 3, 1.5, 0.7, pl); ctx.globalAlpha = 1; } ctx.fillStyle = 'rgba(20,10,18,.35)'; ctx.fillRect(-w + 2, yy + 1.4, w * 2 - 4, 1.1); }
  // flared muzzle
  if (K.muzzle) K.muzzle(E); else { ctx.beginPath(); ctx.moveTo(-12.5, -77); ctx.quadraticCurveTo(-13, -84, -18.5, -88); ctx.lineTo(18.5, -88); ctx.quadraticCurveTo(13, -84, 12.5, -77); ctx.closePath(); ctx.fillStyle = tube(18.5, M.cream, angle); ctx.fill();
  ell(ctx, 0, -88, 18.5, 4, tube(18.5, M.brass, angle)); }
  ell(ctx, 0, -88.4, 13.8, 2.7, '#120c14'); if (ch > 0.02) { ctx.globalAlpha = ch; ell(ctx, 0, -88.3, 12.4, 2.2, pl); ctx.globalAlpha = 1; drawGlow(ctx, pl, 0, -89, 16 + 14 * ch, ch * 0.85); }
  ctx.restore();
  // collar, glass chamber, breech
  rr(-20, -54, 40, 7, 2.5, tube(20, M.brass, angle));
  ctx.save(); ctx.beginPath(); ctx.moveTo(-16, -48); ctx.bezierCurveTo(-28, -43, -28, -19, -17, -13); ctx.lineTo(17, -13); ctx.bezierCurveTo(28, -19, 28, -43, 16, -48); ctx.closePath(); ctx.fillStyle = css(mix(P.sky, ink, 0.45)); ctx.fill(); ctx.clip();
  const lv = -12 - 37 * ch; if (ch > 0.01) { const g = ctx.createLinearGradient(-26, 0, 26, 0); g.addColorStop(0, css(mix(pl, ink, 0.25))); g.addColorStop(0.35, css(mix(pl, '#ffffff', 0.55))); g.addColorStop(0.6, pl); g.addColorStop(1, css(mix(pl, ink, 0.5))); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-29, -8); for (let i = 0; i <= 8; i++) ctx.lineTo(-29 + i * 7.25, lv + Math.sin(t * 7 + i * 1.1) * 1.4 * (1 - ch)); ctx.lineTo(29, -8); ctx.fill();
    ctx.globalAlpha = 0.75; for (let i = 0; i < 6; i++) { const q = (t * (0.6 + VAL[i] * 0.7) + VAL[i + 7]) % 1, by = -12 + (lv + 12) * q; ell(ctx, (VAL[i + 13] - 0.5) * 30 + Math.sin(t * 3 + i) * 2, by, 1.6, 1.6, '#ffffff'); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; drawGlow(ctx, pl, Math.sin(t * 5) * 3, -27, 22, 0.5 * ch); ctx.globalCompositeOperation = 'source-over'; }
  else { ctx.fillStyle = css(pl, 0.35); ctx.fillRect(-26, -15, 52, 6); }
  const gs = clamp(-0.6 * Math.cos(angle) - 0.8 * Math.sin(angle), -1, 1), ggx = gs * 15; ctx.fillStyle = 'rgba(10,8,18,.32)'; ctx.beginPath(); ctx.ellipse(-gs * 24, -30, 8, 24, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.62)'; ctx.beginPath(); ctx.ellipse(ggx, -34, 2.6, 9.5, gs < 0 ? 0.14 : -0.14, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(ggx * 1.05, -20, 1.7, 0, TAU); ctx.fill(); ctx.restore();
  ctx.lineWidth = 2.4; for (const m of [-1, 1]) { ctx.strokeStyle = m * gs > 0 ? M.brass[1] : M.brass[2]; ctx.beginPath(); ctx.moveTo(m * 16, -49); ctx.bezierCurveTo(m * 29, -43, m * 29, -19, m * 17, -12); ctx.stroke(); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(m * 5, -49); ctx.bezierCurveTo(m * 11, -42, m * 11, -20, m * 6, -12); ctx.stroke(); ctx.lineWidth = 2.4; }
  rr(-20.5, -15, 41, 7, 2.5, tube(20.5, M.brass, angle)); rr(-16, -9, 32, 24, 7, tube(16, M.cream, angle)); ctx.fillStyle = tube(16, [mix(acc, '#ffffff', 0.45), acc, mix(acc, ink, 0.4), mix(acc, ink, 0.7)].map(c => css(c)), angle); ctx.fillRect(-16, -5, 32, 4);
  ctx.restore();
  const k = Math.min(6, Math.hypot(ctx.getTransform().a, ctx.getTransform().b)), lamps = ch > 0.02 ? clamp(Math.floor(ch * 5 + 0.6), 0, 5) : 0;
  ctx.drawImage(cannonBase(sec(o.sector), Math.ceil(k * 8) / 8 || 1, lamps, id), -76, -72, 152, 84);
  // trunnion cap over the pivot
  ell(ctx, 1.5, -PIVOT + 2.5, 17, 17, 'rgba(25,14,26,.45)'); const cap = (r, m) => { const q = ctx.createRadialGradient(-r * 0.45, -PIVOT - r * 0.5, r * 0.08, 0, -PIVOT, r * 1.05); q.addColorStop(0, m[0]); q.addColorStop(0.42, m[1]); q.addColorStop(0.82, m[2]); q.addColorStop(1, m[3]); ell(ctx, 0, -PIVOT, r, r, q); };
  if (K.cap) K.cap(E); cap(16, M.brass); cap(12, M.cream); for (let i = 0; i < 6; i++) { const a = angle + i / 6 * TAU; ell(ctx, Math.cos(a) * 14, -PIVOT + Math.sin(a) * 14, 1.1, 1.1, '#4b2b26'); }
  ell(ctx, 0, -PIVOT, 5.6, 5.6, '#3a2830'); ell(ctx, 0, -PIVOT, 4.4, 4.4, css(mix(ink, pl, 0.35 + 0.65 * ch))); drawGlow(ctx, pl, 0, -PIVOT, 15, 0.25 + ch * 0.6); ell(ctx, -1.5, -PIVOT - 1.6, 1.3, 1.1, 'rgba(255,255,255,.85)');
  if (K.live) K.live(E);
  ctx.restore();
}

window.Art = { palette, groundY, drawScene, drawForeground, makeRock, drawRock, drawCannon, cannonMuzzle, warm, drawWeather, skins: Object.keys(SKINS).map(id => ({ id, name: SKINS[id].name })) };
})();
