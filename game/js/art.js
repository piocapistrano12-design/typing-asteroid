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
  if (sector === 2 && !o.calm) { const c = t % 11, f = c < 0.5 ? Math.max(0, Math.sin(c * 19)) * (1 - c * 2) : 0; if (f > 0.02) { ctx.globalCompositeOperation = 'lighter'; const x = w * (0.2 + 0.6 * VAL[Math.floor(t / 11) & 511]); drawGlow(ctx, '#b9c27a', x, h * 0.34, 300 * S.u, f * 0.4); ctx.globalCompositeOperation = 'source-over'; } }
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

/* ---------- rocks ----------
   Each variant is a shaded solid baked under 6 light directions. Drawing blends the two that match
   the current spin, so relief turns with the rock while the light stays in the upper left. */
const DIRS = 6, EXT = 1.2, pool = new Map(), COUNT = { small: 6, big: 5, iron: 4, ice: 4, boss: 1 };
const DEF = {
  small: { n: 172, planes: 13, crater: 4, bump: 0.13, warp: 0.17 }, big: { n: 236, planes: 22, crater: 9, bump: 0.12, warp: 0.16 },
  iron: { n: 196, planes: 10, crater: 3, bump: 0.05, warp: 0.07 }, ice: { n: 196, planes: 12, crater: 0, bump: 0.035, warp: 0.05 }, boss: { n: 440, planes: 26, crater: 9, bump: 0.2, warp: 0.21 } };
function buildRock(kind, sector, vi) {
  const D = DEF[kind], N = D.n, P = palette[sector], R = rng(kind.length * 977 + kind.charCodeAt(0) * 31 + vi * 131 + 5), px = 2 * EXT / N;
  const fr = [], bk = [], sx = 0.9 + R() * 0.24, sy = 1.02 / sx;
  for (let i = 0; i < D.planes; i++) { const z = 1 - 2 * (i + 0.5) / D.planes, a = i * 2.39996 + (R() - 0.5) * 1.1, q = Math.sqrt(1 - z * z), d = 0.76 + R() * 0.25; let nz = z; if (Math.abs(nz) < 0.06) nz = 0.06; (nz > 0 ? fr : bk).push([Math.cos(a) * q / nz, Math.sin(a) * q / nz, d / nz]); }
  // equator planes carve the silhouette
  const ne = kind === 'boss' ? 11 : kind === 'big' ? 9 : 7; for (let i = 0; i < ne; i++) { const a = (i + (R() - 0.5) * 0.6) / ne * TAU, d = kind === 'boss' ? 0.68 + R() * 0.34 : 0.8 + R() * 0.2; for (const [l, z] of [[fr, 0.3], [bk, -0.3]]) l.push([Math.cos(a) * 0.954 / z, Math.sin(a) * 0.954 / z, d / z]); }
  const cr = []; for (let i = 0; i < D.crater; i++) { const a = R() * TAU, q = Math.sqrt(R()) * 0.72, r = (i < 2 ? 0.2 + R() * 0.12 : 0.06 + R() * 0.12); if (cr.every(c => Math.hypot(c[0] - Math.cos(a) * q, c[1] - Math.sin(a) * q) > (c[2] + r) * 0.95)) cr.push([Math.cos(a) * q, Math.sin(a) * q, r]); }
  const seeds = [], gapS = kind === 'boss' ? 0.42 : 0.5; for (let i = 0; i < 120; i++) { const a = (R() - 0.5) * 2.2, b = (R() - 0.5) * 2.2; if (seeds.every(s => Math.hypot(s[0] - a, s[1] - b) > gapS)) seeds.push([a, b]); }
  const M = N * N, H = new Float32Array(M), T = new Float32Array(M).fill(-1), AO = new Float32Array(M), AL = new Float32Array(M), CR = new Float32Array(M), so = vi * 13.7 + kind.length * 5, isM = kind === 'iron', isI = kind === 'ice', isB = kind === 'boss', cd = isB ? 0.62 : 0.5;
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
    let x = (i + 0.5) * px - EXT, y = (j + 0.5) * px - EXT; const x0 = x, y0 = y; if (x * x + y * y > EXT * EXT) { H[k] = -1; continue; }
    x += (noise(x0 * 1.9 + so + 9, y0 * 1.9 + 3) - 0.5) * D.warp * 2; y += (noise(x0 * 1.9 + so, y0 * 1.9 + 21) - 0.5) * D.warp * 2; x *= sx; y *= sy;
    let zf = 1.1, zb = -1.1; const sm = isM || isI ? 0.03 : 0.12;
    for (const p of fr) { const z = p[2] - p[0] * x - p[1] * y, e = clamp(0.5 + 0.5 * (zf - z) / sm); zf = zf * (1 - e) + z * e - sm * e * (1 - e); }
    for (const p of bk) { const z = p[2] - p[0] * x - p[1] * y; if (z > zb) zb = z; }
    const th = zf - zb; T[k] = th; if (th <= -0.4) { H[k] = -1; continue; }
    const n1 = fbm(x0 * 3 + so, y0 * 3 + 40, 4), n2 = noise(x0 * 13 + so, y0 * 13), rd = 1 - Math.abs(2 * noise(x0 * 2.3 + so + 5, y0 * 2.3 + 60) - 1); let z = Math.max(zf, -0.6), ao = 1;
    z += (n1 - 0.5) * D.bump * 2.2 + (n2 - 0.5) * D.bump * 0.16 + (isM || isI ? 0 : (rd - 0.6) * D.bump * 0.9);
    for (const c of cr) { const w = 1 + (noise(x0 * 6 + c[0] * 9, y0 * 6) - 0.5) * 0.35, q = Math.hypot(x0 - c[0], y0 - c[1]) / (c[2] * w); if (q < 1.5) { z += c[2] * cd * (q < 1 ? q * q * 1.15 - 0.95 : 0.2 * Math.pow(1 - (q - 1) / 0.5, 2)); if (q < 1) ao -= 0.3 * (1 - q * q); } }
    // plates for cracks
    let a = 9, b = 9; const wx = x0 + (n1 - 0.5) * 0.5, wy = y0 + (noise(x0 * 4 + 7, y0 * 4 + so) - 0.5) * 0.24; for (const s of seeds) { const dx = wx - s[0], dy = wy - s[1], r = dx * dx + dy * dy; if (r < a) { b = a; a = r; } else if (r < b) b = r; }
    const e = Math.sqrt(b) - Math.sqrt(a); CR[k] = e; if (isB) { const f = smooth(0.1, 0, e); z -= f * 0.13; ao -= f * 0.4; }
    let al = 0.8 + n1 * 0.42 + (n2 - 0.5) * 0.12;
    if (isM) al = 0.82 + 0.3 * noise(x0 * 2 + so, y0 * 2) + 0.05 * Math.sin((x0 * 0.8 + y0 * 0.6 + n1 * 0.12) * 34);
    if (isB) al *= 1 - 0.55 * smooth(0.2, 0.03, e);
    if (isI) al = 0.93 + 0.2 * (n1 - 0.5) + 0.16 * smooth(0.035, 0, Math.abs(noise(x0 * 2.2 + so, y0 * 2.2 + 80) - 0.5));
    H[k] = z; AO[k] = ao; AL[k] = al;
  }
  const NX = new Float32Array(M), NY = new Float32Array(M), NZ = new Float32Array(M), A = new Float32Array(M);
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i, th = T[k]; if (th <= -0.4) continue;
    const gx = (T[k + 1] - T[k - 1]) / 2, gy = (T[k + N] - T[k - N]) / 2; A[k] = clamp(0.5 + th / (Math.hypot(gx, gy) + 1e-4)); if (!A[k]) continue;
    const x = (i + 0.5) * px - EXT, y = (j + 0.5) * px - EXT; let nx = clamp((H[k - 1] - H[k + 1]) / (2 * px), -2.4, 2.4) * 0.8 + x * 0.5, ny = clamp((H[k - N] - H[k + N]) / (2 * px), -2.4, 2.4) * 0.8 + y * 0.5; const m = 1 / Math.sqrt(nx * nx + ny * ny + 1); NX[k] = nx * m; NY[k] = ny * m; NZ[k] = m; }
  const base = isI ? mix('#8fc3cf', P.rock, 0.12) : isM ? mix('#6d6f78', P.rock, 0.25) : isB ? mix('#34282c', P.rock, 0.14) : vi % 3 === 1 ? mix(P.rock, '#5d5355', 0.4) : vi % 3 === 2 ? mix(P.rock, '#c29a78', 0.35) : hex(P.rock);
  const sh = mix(P.ink, base, isI ? 0.34 : 0.16), lt = mix(base, P.light, isI ? 0.85 : isB ? 0.4 : 0.62), L = ramp([mix(sh, P.ink, 0.35), sh, mix(sh, base, 0.55), base, mix(base, lt, 0.5), lt]);
  const rust = [168, 84, 44], rim = hex(P.light), bounce = mix(P.accent, base, 0.4);
  const V = { lit: [], hot: [], crack: [], boss: isB };
  for (let q = 0; q < DIRS; q++) { const f = q / DIRS * TAU, lx = Math.cos(f), ly = Math.sin(f), l2 = 0.8, lz = 0.6;
    V.lit.push(pixels(N, N, d => { for (let k = 0, o = 0, j = 0; j < N; j++) for (let i = 0; i < N; i++, k++, o += 4) { const al = A[k]; if (!al) continue; const x = (i + 0.5) * px - EXT, y = (j + 0.5) * px - EXT, s = x * lx + y * ly, dn = (NX[k] * lx + NY[k] * ly) * l2 + NZ[k] * lz;
      let v = smooth(-0.12, 1.02, dn) * (0.6 + 0.4 * smooth(-0.75, 0.25, s)); v = lerp(v, smooth(0.36, 0.5, v) * 0.42 + smooth(0.68, 0.84, v) * 0.3 + 0.17, 0.42) * AO[k];
      const c = (clamp(v) * 255 | 0) * 3, a = AL[k]; let r = L[c] * a, g = L[c + 1] * a, b = L[c + 2] * a;
      const ed = smooth(0.42, 0.02, T[k]), rl = ed * smooth(0.25, 0.9, s) * 0.62, bl = ed * smooth(0.3, 0.95, -s) * 0.3; r += (rim[0] - r) * rl + bounce[0] * bl * 0.6; g += (rim[1] - g) * rl + bounce[1] * bl * 0.6; b += (rim[2] - b) * rl + bounce[2] * bl * 0.6;
      if (isM || isI) { const sp = Math.pow(clamp((NX[k] * lx + NY[k] * ly) * 0.5 + NZ[k] * 0.866), isI ? 26 : 16) * (isI ? 0.62 : 0.55); r += (255 - r) * sp; g += (246 - g) * sp; b += (228 - b) * sp; if (isM) { const u = smooth(0.52, 0.68, noise(x * 3 + so + 30, y * 3)) * 0.5 * (0.35 + v); r = lerp(r, rust[0] * (0.3 + v), u); g = lerp(g, rust[1] * (0.3 + v), u); b = lerp(b, rust[2] * (0.3 + v), u); } }
      d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = al * 255; } }));
    const n2 = N >> 1; V.hot.push(pixels(n2, n2, d => { for (let j = 0, o = 0; j < n2; j++) for (let i = 0; i < n2; i++, o += 4) { const k = j * 2 * N + i * 2; if (!A[k]) continue; const x = (i + 0.5) * 2 * px - EXT, y = (j + 0.5) * 2 * px - EXT, s = x * lx + y * ly, e = clamp(smooth(-0.1, 1, s) * 0.55 + smooth(0.5, 0, T[k]) * smooth(0, 0.7, s) * 0.75) * clamp(0.35 + (NX[k] * lx + NY[k] * ly) * 1.1, 0.1, 1); d[o] = 255; d[o + 1] = 70 + 170 * e * e; d[o + 2] = 20 + 130 * e * e * e; d[o + 3] = e * (A[k] + A[k + 1] + A[k + N] + A[k + N + 1]) * 63.75; } })); }
  const ox = (R() - 0.5) * 0.5, oy = (R() - 0.5) * 0.5; for (const st of [0, 1]) V.crack.push(pixels(N, N, d => { for (let k = 0, o = 0; k < M; k++, o += 4) { if (!A[k]) continue; const x = (k % N) * px - EXT, y = (k / N | 0) * px - EXT, q = Math.hypot(x - ox, y - oy) + (noise(x * 4 + so, y * 4) - 0.5) * 0.35, reach = st ? 1 : smooth(0.62, 0.42, q), wd = (isB ? 0.055 : 0.05) * (0.45 + noise(x * 5, y * 5 + so)) * (st ? 1.25 : 1);
      const c = smooth(wd, wd * 0.15, CR[k]), gl = Math.exp(-CR[k] / (wd * 1.9)) * 0.55, I = Math.max(c, gl) * reach; const hc = isB && st ? 0.5 : 1; d[o] = 255; d[o + 1] = 66 + 176 * c * hc; d[o + 2] = 14 + 150 * c * c * hc * hc; d[o + 3] = I * A[k] * 255; } }));
  V.white = pixels(N >> 1, N >> 1, (d, n) => { for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o += 4) { d[o] = d[o + 1] = d[o + 2] = 255; const k = j * 2 * N + i * 2; d[o + 3] = (A[k] + A[k + 1] + A[k + N] + A[k + N + 1]) * 63.75; } });
  return V;
}
function variants(sector, kind) { const k = sector + kind; let v = pool.get(k); if (!v) { v = []; pool.set(k, v); } return v; }
function makeRock(seed, sector, kind) {
  sector = sec(sector); if (!DEF[kind]) kind = 'small'; seed = Math.abs(num(seed, 0) * 7919 | 0);
  const v = variants(sector, kind), i = seed % COUNT[kind]; let s = v[i];
  if (!s) { s = v.find(Boolean); if (!s) s = v[i] = buildRock(kind, sector, i); } // an unfinished pool reuses what is ready
  return { kind, sector, seed, s, ph: (seed % 97) / 97 };
}
let warmId = 0, recent = [];
function warm(sector, w, h, dpr) {
  sector = sec(sector); if (w > 0 && h > 0) { lastDpr = clamp(num(dpr, 1), 0.5, 4); getScene(w, h, sector, lastDpr); } flames();
  recent = [sector, ...recent.filter(s => s !== sector)].slice(0, 2);
  for (const k of [...pool.keys()]) if (!recent.includes(+k[0])) pool.delete(k); // rocks in flight keep their own sprites
  for (const k in COUNT) { const v = variants(sector, k); if (!v[0]) v[0] = buildRock(k, sector, 0); }
  const todo = []; for (const k in COUNT) for (let i = 1; i < COUNT[k]; i++) todo.push([k, i]); todo.sort((a, b) => a[1] - b[1]);
  const id = ++warmId, step = () => { if (id !== warmId || !todo.length) return; const [k, i] = todo.shift(), v = variants(sector, k); if (!v[i]) v[i] = buildRock(k, sector, i); setTimeout(step, 30); }; setTimeout(step, 30);
}
/* looping flame frames, shared by all rocks */
let FL = null; const FN = 24;
function flames() {
  if (FL) return FL; FL = []; const W = 72, H = 160, L = ramp(['#8c1a14', '#d63a16', '#ff7a24', '#ffb54a', '#ffe9a8', '#fffbe6']);
  for (let f = 0; f < FN; f++) FL.push(pixels(W, H, d => { for (let j = 0, o = 0; j < H; j++) for (let i = 0; i < W; i++, o += 4) { const u = (i + 0.5) / W * 2 - 1, v = (j + 0.5) / H, p = f / FN * 4;
    const n = noise(v * 2.6 + p, u * 2 + 9, 4) * 0.55 + noise(v * 5.2 + p * 2, u * 4.4 + 30, 8) * 0.3 + noise(v * 10.4 + p * 4, u * 8 + 50, 16) * 0.15, sw = (noise(v * 2 + p, 77, 4) - 0.5) * 0.7 * (1 - v), wd = 0.1 + 0.76 * Math.pow(v, 0.75), e = 1 - Math.abs(u + sw) / wd;
    const I = clamp(e * 1.2 + (n - 0.5) * 3 * (1.1 - v * 0.7) - (1 - v) * 0.42) * smooth(1, 0.8, v) * smooth(0, 0.12, v), q = (clamp(I * (0.25 + 0.85 * v)) * 255 | 0) * 3; d[o] = L[q]; d[o + 1] = L[q + 1]; d[o + 2] = L[q + 2]; d[o + 3] = smooth(0.04, 0.5, I) * 245; } }));
  return FL;
}
function drawRock(ctx, rock, x, y, r, angle, o) {
  if (!rock || !rock.s || !(r > 0) || !Number.isFinite(x + y)) return; o = o || {}; angle = num(angle, 0);
  const V = rock.s, heat = clamp(num(o.heat, 0)), dmg = clamp(num(o.damage, 0)), t = num(o.t, 0), fl = clamp(num(o.flash, 0)), P = palette[rock.sector], R = r * EXT;
  ctx.save(); const ga = ctx.globalAlpha; ctx.translate(x, y);
  if (heat > 0.02) { const F = flames(), p = ((t * 19 + rock.ph * FN) % FN + FN) % FN, i = p | 0, f = p - i, fw = r * (2.75 + heat * 0.35), fh = r * (2.3 + 3.2 * heat), yb = r * 0.98, a = smooth(0, 0.3, heat);
    drawGlow(ctx, '#ff7430', 0, -r * 0.1, r * (1.7 + heat * 0.7), 0.6 * heat); ctx.globalAlpha = ga * a; ctx.drawImage(F[i], -fw / 2, yb - fh, fw, fh); ctx.globalAlpha = ga * a * f; ctx.drawImage(F[(i + 1) % FN], -fw / 2, yb - fh, fw, fh);
    ctx.fillStyle = '#ffd27a'; for (let k = 0; k < 6; k++) { const q = (t * (0.7 + VAL[k] * 0.6) + VAL[k + 9] + rock.ph) % 1, s = r * 0.045 * (1 - q); ctx.globalAlpha = ga * heat * (1 - q); ctx.beginPath(); ctx.arc((VAL[k + 20] - 0.5) * r * 1.9 * (1 - q * 0.4) + Math.sin(q * 9 + k) * r * 0.1, -r * 0.4 - q * fh * 0.95, s, 0, TAU); ctx.fill(); } }
  if (V.boss) drawGlow(ctx, '#ff4a1c', 0, 0, r * 1.7, 0.4 + 0.1 * Math.sin(t * 2.3));
  if (o.targeted) { const pr = r * 1.24 + Math.sin(t * 6) * r * 0.025; drawGlow(ctx, P.plasma, 0, 0, r * 1.75, 0.4); ctx.globalAlpha = ga * 0.95; ctx.strokeStyle = P.plasma; ctx.lineWidth = clamp(r * 0.045, 1.5, 4); ctx.lineCap = 'round'; for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + TAU / 8 + t * 0.5; ctx.beginPath(); ctx.arc(0, 0, pr, a - 0.34, a + 0.34); ctx.stroke(); } }
  ctx.globalAlpha = ga; ctx.rotate(angle);
  const pair = (set, dir, a) => { let p = ((dir - angle) / TAU * DIRS % DIRS + DIRS) % DIRS; const i = p | 0, f = p - i; ctx.globalAlpha = a; ctx.drawImage(set[i % DIRS], -R, -R, R * 2, R * 2); if (f > 0.01) { ctx.globalAlpha = a * f; ctx.drawImage(set[(i + 1) % DIRS], -R, -R, R * 2, R * 2); } };
  pair(V.lit, LIGHT, ga); ctx.globalCompositeOperation = 'lighter';
  if (heat > 0.02) pair(V.hot, Math.PI / 2, ga * heat * 0.85);
  const seam = V.boss ? 0.75 + 0.2 * Math.sin(t * 2.3) : 0, c1 = Math.max(seam, clamp(dmg * 2)), c2 = Math.max(seam * 0.95, clamp(dmg * 2 - 1)), fk = 0.9 + 0.1 * Math.sin(t * 13 + rock.ph * 9);
  if (c1 > 0.01) { ctx.globalAlpha = ga * c1 * fk; ctx.drawImage(V.crack[0], -R, -R, R * 2, R * 2); } if (c2 > 0.01) { ctx.globalAlpha = ga * c2 * fk; ctx.drawImage(V.crack[1], -R, -R, R * 2, R * 2); }
  if (V.boss && dmg > 0.5) { ctx.globalAlpha = ga * (dmg - 0.5); ctx.drawImage(V.crack[1], -R, -R, R * 2, R * 2); }
  ctx.globalCompositeOperation = 'source-over'; if (fl > 0.01) { ctx.globalAlpha = ga * fl * 0.92; ctx.drawImage(V.white, -R, -R, R * 2, R * 2); }
  ctx.restore();
}

/* ---------- cannon ---------- */
const PIVOT = 62, TIP = 90;
function cannonMuzzle(x, y, scale, angle) { return { x: x + Math.sin(angle) * TIP * scale, y: y - PIVOT * scale - Math.cos(angle) * TIP * scale }; }
const MET = { cream: ['#fff8e6', '#ecdcbc', '#a98f78', '#4c3f45'], brass: ['#fff0b8', '#dba24e', '#8a5230', '#3b2126'], steel: ['#cfd6d2', '#707c82', '#3a434d', '#161b24'], copper: ['#ffd9b0', '#d9764a', '#8a3a2c', '#38161c'] };
const bases = new Map();
function cannonBase(sector, k, lamps) { // the fixed dome and plinth, cached per size and lamp count
  const key = `${sector}|${k}|${lamps}`; let c = bases.get(key); if (c) return c; if (bases.size > 23) bases.clear();
  const P = palette[sector], pl = P.plasma, acc = P.accent, ink = '#1a1620'; c = canvas(152 * k, 84 * k); const ctx = c.getContext('2d'); ctx.scale(c.width / 152, c.height / 84); ctx.translate(76, 72);
  const rr = (a, b, w, h, r, f) => { ctx.beginPath(); ctx.roundRect(a, b, w, h, r); ctx.fillStyle = f; ctx.fill(); };
  /* domed base */
  const dome = () => { ctx.beginPath(); ctx.moveTo(-52, -13); ctx.bezierCurveTo(-51, -43, -29, -61, 0, -61); ctx.bezierCurveTo(29, -61, 51, -43, 52, -13); ctx.closePath(); };
  dome(); let g = ctx.createRadialGradient(-22, -46, 3, -8, -26, 66); [[0, '#fffaf0'], [0.22, '#f4e6c9'], [0.5, '#cdb596'], [0.74, '#846f69'], [1, '#3a3140']].forEach(q => g.addColorStop(q[0], q[1])); ctx.fillStyle = g; ctx.fill();
  ctx.save(); dome(); ctx.clip();
  ctx.fillStyle = hgrad(ctx, -52, 52, [[0, mix(acc, P.light, 0.35)], [0.3, acc], [0.65, mix(acc, ink, 0.4)], [1, mix(acc, ink, 0.72)]]); ctx.beginPath(); ctx.moveTo(-60, -20); ctx.quadraticCurveTo(0, -11, 60, -20); ctx.lineTo(60, -28); ctx.quadraticCurveTo(0, -19, -60, -28); ctx.fill();
  ctx.strokeStyle = 'rgba(50,32,42,.42)'; ctx.lineWidth = 1; for (const e of [17, 37]) { ctx.beginPath(); ctx.ellipse(0, -12, e, 49, 0, Math.PI, TAU); ctx.stroke(); } ctx.strokeStyle = 'rgba(255,252,240,.5)'; for (const e of [18.2, 38.2]) { ctx.beginPath(); ctx.ellipse(0, -12, e, 49, 0, Math.PI, Math.PI * 1.5); ctx.stroke(); }
  // light edge and a crisp shadow plane
  ctx.strokeStyle = '#fffdf3'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-50, -20); ctx.bezierCurveTo(-46, -44, -28, -58.5, -8, -60); ctx.stroke();
  ctx.fillStyle = 'rgba(38,22,42,.3)'; ctx.beginPath(); ctx.moveTo(14, -64); ctx.bezierCurveTo(36, -48, 34, -26, 24, -10); ctx.lineTo(60, -10); ctx.lineTo(60, -64); ctx.fill(); ctx.strokeStyle = css(pl, 0.35 + lamps * 0.08); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(51, -16); ctx.bezierCurveTo(49, -34, 42, -46, 32, -53); ctx.stroke(); ctx.restore();
  // charge lamps
  for (let i = -2; i <= 2; i++) { const lx = i * 14.5, ly = -35 + Math.abs(i) * 1.8, on = i + 2 < lamps; ell(ctx, lx, ly, 4.1, 4.1, '#4a3338'); ell(ctx, lx - 0.6, ly - 0.6, 3.4, 3.4, '#c8954e'); ell(ctx, lx, ly, 2.6, 2.6, on ? pl : '#2c2029'); if (on) drawGlow(ctx, pl, lx, ly, 10, 0.8); ell(ctx, lx - 0.9, ly - 0.9, 0.8, 0.8, 'rgba(255,255,255,.8)'); }
  // stepped plinth
  const step = (hw, y0, hh, m) => { rr(-hw, y0, hw * 2, hh, 3, hgrad(ctx, -hw, hw, [[0, m[1]], [0.1, m[0]], [0.3, m[1]], [0.68, m[2]], [1, m[3]]])); ctx.fillStyle = 'rgba(255,250,235,.55)'; ctx.fillRect(-hw + 3, y0 + 0.4, hw * 1.15, 1.2); ctx.fillStyle = 'rgba(15,8,18,.35)'; ctx.fillRect(-hw + 2, y0 + hh - 1.8, hw * 2 - 4, 1.8); };
  step(57, -15, 7, MET.brass); step(65, -8.5, 11, MET.steel); for (let i = 0; i < 9; i++) { const bx = -56 + i * 14; ell(ctx, bx, -3.2, 2, 2, '#1c2029'); ell(ctx, bx - 0.4, -3.7, 1.4, 1.4, i < 5 ? '#e4e6da' : '#7d868a'); }
  bases.set(key, c); return c;
}
function drawCannon(ctx, x, y, scale, angle, o) {
  if (!(scale > 0) || !Number.isFinite(x + y)) return; o = o || {}; angle = num(angle, 0);
  const rec = clamp(num(o.recoil, 0)), ch = clamp(num(o.charge, 0)), t = num(o.t, 0), P = palette[sec(o.sector)], pl = P.plasma, acc = P.accent, ink = '#1a1620';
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
  for (const m of [-1, 1]) { ctx.beginPath(); ctx.moveTo(m * 13, -46 + s * 0.4); ctx.bezierCurveTo(m * 24, -40, m * 35, -24, m * 37, 4 + s * 0.4); ctx.bezierCurveTo(m * 30, -4, m * 22, -7, m * 12, -6); ctx.closePath(); const b = m < 0 ? lf : 1 - lf; ctx.fillStyle = hgrad(ctx, m * 12, m * 37, [[0, mix(acc, ink, 0.55 - b * 0.3)], [1, mix(acc, b > 0.5 ? P.light : ink, b > 0.5 ? 0.25 : 0.35)]]); ctx.fill(); ctx.strokeStyle = css(mix(acc, '#fff6e0', b * 0.75), 0.4 + b * 0.6); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(m * 13.5, -45 + s * 0.4); ctx.bezierCurveTo(m * 24, -40, m * 35, -24, m * 37, 4 + s * 0.4); ctx.stroke(); }
  // sliding tube
  ctx.save(); ctx.translate(0, s);
  rr(-11.5, -86, 23, 40, 2, tube(11.5, MET.steel, angle));
  for (let i = 0; i < 4; i++) { const w = 19.5 - i * 1.3, yy = -57 - i * 6.6; rr(-w, yy - 2.4, w * 2, 5, 2.5, tube(w, MET.copper, angle)); if (ch > 0.02) { ctx.globalAlpha = clamp(ch * 4 - i) * 0.9; rr(-w + 1.5, yy + 2.6, w * 2 - 3, 1.5, 0.7, pl); ctx.globalAlpha = 1; } ctx.fillStyle = 'rgba(20,10,18,.35)'; ctx.fillRect(-w + 2, yy + 1.4, w * 2 - 4, 1.1); }
  // flared muzzle
  ctx.beginPath(); ctx.moveTo(-12.5, -77); ctx.quadraticCurveTo(-13, -84, -18.5, -88); ctx.lineTo(18.5, -88); ctx.quadraticCurveTo(13, -84, 12.5, -77); ctx.closePath(); ctx.fillStyle = tube(18.5, MET.cream, angle); ctx.fill();
  ell(ctx, 0, -88, 18.5, 4, tube(18.5, MET.brass, angle)); ell(ctx, 0, -88.4, 13.8, 2.7, '#120c14'); if (ch > 0.02) { ctx.globalAlpha = ch; ell(ctx, 0, -88.3, 12.4, 2.2, pl); ctx.globalAlpha = 1; drawGlow(ctx, pl, 0, -89, 16 + 14 * ch, ch * 0.85); }
  ctx.restore();
  // collar, glass chamber, breech
  rr(-20, -54, 40, 7, 2.5, tube(20, MET.brass, angle));
  ctx.save(); ctx.beginPath(); ctx.moveTo(-16, -48); ctx.bezierCurveTo(-28, -43, -28, -19, -17, -13); ctx.lineTo(17, -13); ctx.bezierCurveTo(28, -19, 28, -43, 16, -48); ctx.closePath(); ctx.fillStyle = css(mix(P.sky, ink, 0.45)); ctx.fill(); ctx.clip();
  const lv = -12 - 37 * ch; if (ch > 0.01) { const g = ctx.createLinearGradient(-26, 0, 26, 0); g.addColorStop(0, css(mix(pl, ink, 0.25))); g.addColorStop(0.35, css(mix(pl, '#ffffff', 0.55))); g.addColorStop(0.6, pl); g.addColorStop(1, css(mix(pl, ink, 0.5))); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-29, -8); for (let i = 0; i <= 8; i++) ctx.lineTo(-29 + i * 7.25, lv + Math.sin(t * 7 + i * 1.1) * 1.4 * (1 - ch)); ctx.lineTo(29, -8); ctx.fill();
    ctx.globalAlpha = 0.75; for (let i = 0; i < 6; i++) { const q = (t * (0.6 + VAL[i] * 0.7) + VAL[i + 7]) % 1, by = -12 + (lv + 12) * q; ell(ctx, (VAL[i + 13] - 0.5) * 30 + Math.sin(t * 3 + i) * 2, by, 1.6, 1.6, '#ffffff'); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; drawGlow(ctx, pl, Math.sin(t * 5) * 3, -27, 22, 0.5 * ch); ctx.globalCompositeOperation = 'source-over'; }
  else { ctx.fillStyle = css(pl, 0.35); ctx.fillRect(-26, -15, 52, 6); }
  const gs = clamp(-0.6 * Math.cos(angle) - 0.8 * Math.sin(angle), -1, 1), ggx = gs * 15; ctx.fillStyle = 'rgba(10,8,18,.32)'; ctx.beginPath(); ctx.ellipse(-gs * 24, -30, 8, 24, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.62)'; ctx.beginPath(); ctx.ellipse(ggx, -34, 2.6, 9.5, gs < 0 ? 0.14 : -0.14, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(ggx * 1.05, -20, 1.7, 0, TAU); ctx.fill(); ctx.restore();
  ctx.lineWidth = 2.4; for (const m of [-1, 1]) { ctx.strokeStyle = m * gs > 0 ? MET.brass[1] : MET.brass[2]; ctx.beginPath(); ctx.moveTo(m * 16, -49); ctx.bezierCurveTo(m * 29, -43, m * 29, -19, m * 17, -12); ctx.stroke(); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(m * 5, -49); ctx.bezierCurveTo(m * 11, -42, m * 11, -20, m * 6, -12); ctx.stroke(); ctx.lineWidth = 2.4; }
  rr(-20.5, -15, 41, 7, 2.5, tube(20.5, MET.brass, angle)); rr(-16, -9, 32, 24, 7, tube(16, MET.cream, angle)); ctx.fillStyle = tube(16, [mix(acc, '#ffffff', 0.45), acc, mix(acc, ink, 0.4), mix(acc, ink, 0.7)].map(c => css(c)), angle); ctx.fillRect(-16, -5, 32, 4);
  ctx.restore();
  const k = Math.min(6, Math.hypot(ctx.getTransform().a, ctx.getTransform().b)), lamps = ch > 0.02 ? clamp(Math.floor(ch * 5 + 0.6), 0, 5) : 0;
  ctx.drawImage(cannonBase(sec(o.sector), Math.ceil(k * 8) / 8 || 1, lamps), -76, -72, 152, 84);
  // trunnion cap over the pivot
  ell(ctx, 1.5, -PIVOT + 2.5, 17, 17, 'rgba(25,14,26,.45)'); const cap = (r, m) => { const q = ctx.createRadialGradient(-r * 0.45, -PIVOT - r * 0.5, r * 0.08, 0, -PIVOT, r * 1.05); q.addColorStop(0, m[0]); q.addColorStop(0.42, m[1]); q.addColorStop(0.82, m[2]); q.addColorStop(1, m[3]); ell(ctx, 0, -PIVOT, r, r, q); };
  cap(16, MET.brass); cap(12, MET.cream); for (let i = 0; i < 6; i++) { const a = angle + i / 6 * TAU; ell(ctx, Math.cos(a) * 14, -PIVOT + Math.sin(a) * 14, 1.1, 1.1, '#4b2b26'); }
  ell(ctx, 0, -PIVOT, 5.6, 5.6, '#3a2830'); ell(ctx, 0, -PIVOT, 4.4, 4.4, css(mix(ink, pl, 0.35 + 0.65 * ch))); drawGlow(ctx, pl, 0, -PIVOT, 15, 0.25 + ch * 0.6); ell(ctx, -1.5, -PIVOT - 1.6, 1.3, 1.1, 'rgba(255,255,255,.85)');
  ctx.restore();
}

window.Art = { palette, groundY, drawScene, drawForeground, makeRock, drawRock, drawCannon, cannonMuzzle, warm };
})();
