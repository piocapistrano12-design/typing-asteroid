/* Typing Asteroid: effects. Plain script, exposes window.FX.
   Sprites are pre-rendered once per colour; particles are pooled and only ever blit those sprites. */
(function () {
  'use strict';

  var TAU = Math.PI * 2, CAP = 700, SOFT_CAP = 560;
  var PUFF = 1, ROCK = 2, SPARK = 3, EMBER = 4, GLOW = 5, RING = 6, STAR = 7, NOVA = 8, STAGE = 9;
  var reduced = false;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }
  function outCubic(t) { t = 1 - t; return 1 - t * t * t; }

  // ---------- colour ----------
  var probe = document.createElement('canvas').getContext('2d');
  function rgb(css) {
    probe.fillStyle = '#ffb347';
    probe.fillStyle = css || '#ffb347';
    var s = probe.fillStyle, m;
    if (s.charAt(0) === '#') return [parseInt(s.substr(1, 2), 16), parseInt(s.substr(3, 2), 16), parseInt(s.substr(5, 2), 16)];
    m = s.match(/[\d.]+/g) || [255, 179, 71];
    return [+m[0], +m[1], +m[2]];
  }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function css(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a === undefined ? 1 : a) + ')'; }
  var CREAM = [255, 246, 220], EMBERC = [255, 138, 48], INK = [22, 20, 34];

  function sheet(w, h, paint) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    paint(c.getContext('2d'), w, h);
    return c;
  }

  // ---------- plasma sprites, one set per colour ----------
  function paintGlow(col) {
    return sheet(128, 128, function (g) {
      var f = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      f.addColorStop(0, css(mix(col, CREAM, 0.75), 0.95));
      f.addColorStop(0.16, css(mix(col, CREAM, 0.35), 0.62));
      f.addColorStop(0.42, css(col, 0.22));
      f.addColorStop(0.72, css(col, 0.06));
      f.addColorStop(1, css(col, 0));
      g.fillStyle = f; g.fillRect(0, 0, 128, 128);
    });
  }
  // teardrop: head at right, tip at left
  function drop(g, x0, x1, cy, half) {
    g.beginPath();
    g.moveTo(x0, cy);
    g.bezierCurveTo(x0 + (x1 - x0) * 0.5, cy - half * 0.35, x1 - half * 2.1, cy - half, x1 - half, cy - half);
    g.arc(x1 - half, cy, half, -Math.PI / 2, Math.PI / 2);
    g.bezierCurveTo(x1 - half * 2.1, cy + half, x0 + (x1 - x0) * 0.5, cy + half * 0.35, x0, cy);
    g.fill();
  }
  function paintStreak(col) {
    return sheet(128, 16, function (g) {
      var f = g.createLinearGradient(0, 0, 128, 0);
      f.addColorStop(0, css(col, 0)); f.addColorStop(0.55, css(col, 0.75)); f.addColorStop(1, css(mix(col, CREAM, 0.5), 1));
      g.fillStyle = f; drop(g, 2, 126, 8, 6);
      f = g.createLinearGradient(40, 0, 128, 0);
      f.addColorStop(0, css(CREAM, 0)); f.addColorStop(1, css(CREAM, 1));
      g.fillStyle = f; drop(g, 40, 124, 8, 3);
    });
  }
  function paintComet(col) {
    return sheet(320, 80, function (g) {
      var i, f, deep = mix(col, [60, 20, 90], 0.25);
      for (i = 0; i < 5; i++) { // soft outer halo in steps, keeps an inked, banded edge
        f = g.createLinearGradient(0, 0, 320, 0);
        f.addColorStop(0, css(deep, 0)); f.addColorStop(1, css(mix(deep, col, i / 4), 0.10 + i * 0.05));
        g.fillStyle = f; drop(g, 4 + i * 9, 316 - i * 3.2, 40, 36 - i * 3.6);
      }
      f = g.createLinearGradient(60, 0, 300, 0);
      f.addColorStop(0, css(col, 0)); f.addColorStop(0.5, css(col, 0.7)); f.addColorStop(1, css(mix(col, CREAM, 0.12), 1));
      g.fillStyle = f; drop(g, 50, 301, 40, 18);
      f = g.createLinearGradient(110, 0, 300, 0);
      f.addColorStop(0, css(CREAM, 0)); f.addColorStop(0.45, css(CREAM, 0.85)); f.addColorStop(1, 'rgba(255,253,242,1)');
      g.fillStyle = f; drop(g, 110, 297, 40, 10);
    });
  }
  // irregular tapered spikes: used for muzzle, impact splash and explosion core
  function paintStar(col, spikes, spread) {
    return sheet(192, 192, function (g) {
      var pass, i, a, l, w, seeds = [];
      for (i = 0; i < spikes; i++) seeds.push(rnd(0.5, 1), rnd(-0.16, 0.16));
      g.translate(96, 96);
      for (pass = 0; pass < 2; pass++) {
        g.fillStyle = pass ? css(CREAM, 0.95) : css(col, 0.9);
        for (i = 0; i < spikes; i++) {
          a = (spread >= TAU ? i / spikes : i / (spikes - 1) - 0.5) * spread + seeds[i * 2 + 1];
          l = 90 * seeds[i * 2] * (spread < TAU ? Math.cos(a * 0.8) : 1) * (pass ? 0.62 : 1);
          w = pass ? 5 : 10;
          g.save(); g.rotate(a);
          g.beginPath(); g.moveTo(0, -w); g.quadraticCurveTo(l * 0.35, -w * 0.5, l, 0); g.quadraticCurveTo(l * 0.35, w * 0.5, 0, w); g.fill();
          g.restore();
        }
        g.beginPath(); g.arc(0, 0, pass ? 9 : 14, 0, TAU); g.fill();
      }
    });
  }
  var plasmaCache = new Map();
  function plasma(color) {
    var p = plasmaCache.get(color), c;
    if (p) return p;
    if (plasmaCache.size > 32) plasmaCache.clear();
    c = rgb(color);
    p = {
      glow: paintGlow(c), streak: paintStreak(c), comet: paintComet(c),
      muzzle: paintStar(c, 7, 1.7), star: paintStar(c, 13, TAU),
      css: css(c), light: css(mix(c, CREAM, 0.7)), deep: css(mix(c, INK, 0.25))
    };
    plasmaCache.set(color, p);
    return p;
  }

  // ---------- puffs: 3 cauliflower shapes x cooling stages, hot side faces -x ----------
  var PS = 160;
  var SUB = 3; // sub-steps between ramp stages: fine enough that one blit per puff needs no crossfade
  function paintPuffs(ramp) {
    var shapes = [], s, k, i, n, a, d, lobes, frames, q, tone;
    ramp = ramp.map(function (t) { return t.map(rgb); });
    for (s = 0; s < 4; s++) {
      lobes = []; n = 9 + s;
      for (i = 0; i < n; i++) {
        a = i / n * TAU + rnd(-0.2, 0.2); d = rnd(0.19, 0.27);
        lobes.push([Math.cos(a) * d, Math.sin(a) * d, rnd(0.12, 0.2)]);
      }
      for (i = 0; i < 4; i++) lobes.push([rnd(-0.12, 0.12), rnd(-0.12, 0.12), rnd(0.17, 0.23)]);
      lobes.sort(function (p, q) { return q[0] - p[0]; });
      frames = [];
      for (k = 0; k <= (ramp.length - 1) * SUB; k++) {
        q = Math.min(k / SUB | 0, ramp.length - 2);
        tone = ramp[q].map(function (c, j) { return mix(c, ramp[q + 1][j], k / SUB - q); });
        frames.push(paintPuff(lobes, tone, k / SUB / (ramp.length - 1)));
      }
      shapes.push(frames);
    }
    return shapes;
  }
  function paintPuff(lobes, tone, age) {
    var lite = tone[0], mid = tone[1], dark = tone[2];
    return sheet(PS, PS, function (g) {
      var i, x, y, r, f, t, edge = 0.95 - age * 0.22;
      g.translate(PS / 2, PS / 2);
      for (i = 0; i < lobes.length; i++) {
        x = lobes[i][0] * PS; y = lobes[i][1] * PS; r = lobes[i][2] * PS;
        t = clamp(lobes[i][0] / 0.27 * 0.5 + 0.5, 0, 1); // 0 = hot side
        f = g.createRadialGradient(x - r * 0.42, y - r * 0.12, r * 0.05, x, y, r);
        f.addColorStop(0, css(mix(lite, mid, t * 0.85)));
        f.addColorStop(0.5, css(mix(mid, dark, t * 0.45)));
        f.addColorStop(edge - 0.06, css(mix(mid, dark, 0.45 + t * 0.55)));
        f.addColorStop(1, css(dark, 0));
        g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      }
    });
  }
  var FIRE = paintPuffs([
    ['#fffef4', '#fff3cc', '#ffdb8a'],
    ['#fff3c0', '#ffc654', '#f7912f'],
    ['#ffcb66', '#f3802c', '#c64d22'],
    ['#e87640', '#a53f2a', '#5f2a30'],
    ['#86524c', '#4f3740', '#2f2934'],
    ['#544a59', '#3a3643', '#272a37']
  ]);
  var DUST = paintPuffs([
    ['#fff6d6', '#ffd88e', '#f0a552'],
    ['#ffdc9c', '#e8a35a', '#b56c3e'],
    ['#e6b887', '#b07c57', '#785343'],
    ['#b8998a', '#84695f', '#58494f'],
    ['#8b7a7a', '#625760', '#43404d']
  ]);
  var WARM = plasma('#ff9a3c'), HOT = plasma('#ffc46a');
  // embers and flame tails blend normally: additive orange over teal sky would turn grey-white
  var EMB = sheet(32, 32, function (g) {
    var f = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    f.addColorStop(0, '#ffe2a0'); f.addColorStop(0.3, css(EMBERC, 0.95)); f.addColorStop(0.55, 'rgba(226,78,28,0.4)'); f.addColorStop(1, 'rgba(200,50,20,0)');
    g.fillStyle = f; g.fillRect(0, 0, 32, 32);
  });
  var FLAME = sheet(160, 40, function (g) {
    [['rgba(190,44,26,0)', 'rgba(214,66,28,0.75)', 0, 18], ['rgba(240,96,30,0)', 'rgba(250,132,40,0.9)', 44, 12], ['rgba(255,190,90,0)', 'rgba(255,220,140,1)', 90, 6.5]].forEach(function (l) {
      var f = g.createLinearGradient(l[2], 0, 160, 0);
      f.addColorStop(0, l[0]); f.addColorStop(0.75, l[1]); g.fillStyle = f; drop(g, l[2], 158, 20, l[3]);
    });
  });

  // ---------- rock chunks: every tumble frame re-lit from the top left ----------
  var RS = 56, RSHAPES = 5, RFRAMES = 16, rockCache = new Map();
  var chunks = [];
  (function () {
    var s, i, n, pts;
    for (s = 0; s < RSHAPES; s++) {
      n = 6 + s % 3; pts = [];
      for (i = 0; i < n; i++) pts.push([(i + rnd(-0.28, 0.28)) / n * TAU, rnd(0.62, 1) * RS * 0.42]);
      chunks.push({ pts: pts, cx: rnd(-5, 5), cy: rnd(-5, 5), sq: rnd(0.68, 0.95) });
    }
  })();
  function rockSheet(color) {
    var c = rockCache.get(color), base;
    if (c) return c;
    if (rockCache.size > 24) rockCache.clear();
    base = rgb(color);
    c = sheet(RS * RFRAMES, RS * RSHAPES, function (g) {
      var s, f, i, j, ch, rot, n, x, y, a, l, px = [], py = [], cx, cy, co, si, tone;
      g.lineJoin = 'round';
      for (s = 0; s < RSHAPES; s++) for (f = 0; f < RFRAMES; f++) {
        ch = chunks[s]; n = ch.pts.length; rot = f / RFRAMES * TAU; co = Math.cos(rot); si = Math.sin(rot);
        px.length = py.length = 0;
        for (i = 0; i < n; i++) {
          x = Math.cos(ch.pts[i][0]) * ch.pts[i][1]; y = Math.sin(ch.pts[i][0]) * ch.pts[i][1] * ch.sq;
          px.push(x * co - y * si); py.push(x * si + y * co);
        }
        cx = ch.cx * co - ch.cy * si; cy = ch.cx * si + ch.cy * co;
        g.save(); g.translate((f + 0.5) * RS, (s + 0.5) * RS);
        for (i = 0; i < n; i++) {
          j = (i + 1) % n;
          a = Math.atan2(px[i] - px[j], py[j] - py[i]) + Math.PI; // outward normal
          l = -(Math.cos(a) * -0.6 + Math.sin(a) * -0.8);
          tone = l > 0.45 ? mix(base, CREAM, 0.42) : l > -0.1 ? base : l > -0.6 ? mix(base, INK, 0.45) : mix(base, INK, 0.68);
          g.fillStyle = g.strokeStyle = css(tone); g.lineWidth = 1;
          g.beginPath(); g.moveTo(cx, cy); g.lineTo(px[i], py[i]); g.lineTo(px[j], py[j]); g.closePath(); g.fill(); g.stroke();
        }
        g.strokeStyle = css(mix(base, INK, 0.82), 0.9); g.lineWidth = 2;
        g.beginPath(); for (i = 0; i < n; i++) g.lineTo(px[i], py[i]); g.closePath(); g.stroke();
        g.restore();
      }
    });
    rockCache.set(color, c);
    return c;
  }

  // ---------- pools ----------
  function Part() {
    this.k = 0; this.t = 0; this.life = 1; this.x = 0; this.y = 0; this.vx = 0; this.vy = 0; this.g = 0; this.drag = 0;
    this.s0 = 0; this.s1 = 0; this.rot = 0; this.vr = 0; this.a = 1; this.img = null; this.sh = 0; this.q0 = 0; this.q1 = 0;
    this.w = 0; this.trail = 0; this.tilt = 1; this.pl = null; this.rock = ''; this.color = ''; this.big = false;
  }
  var P = [], n = 0, i0, trash = new Part();
  for (i0 = 0; i0 < CAP; i0++) P.push(new Part());
  function add(k, x, y, life) {
    var p = n < (k === EMBER ? SOFT_CAP : CAP) ? P[n++] : trash;
    p.k = k; p.t = 0; p.life = life; p.x = x; p.y = y; p.vx = p.vy = p.g = p.drag = 0;
    p.s0 = p.s1 = 1; p.rot = p.vr = 0; p.a = 1; p.img = null; p.sh = 0; p.q0 = p.q1 = 0; p.w = 0; p.trail = 0; p.tilt = 1; p.big = false;
    return p;
  }

  function Bolt() { this.on = false; this.t = 0; this.dur = 0.12; this.x1 = this.y1 = this.x2 = this.y2 = this.x = this.y = this.ang = 0; this.power = 0; this.target = null; this.onHit = null; this.pl = null; this.color = ''; this.trail = 0; this.seed = 0; }
  var B = []; for (i0 = 0; i0 < 24; i0++) B.push(new Bolt());

  function Label() { this.on = false; this.t = 0; this.x = this.y = 0; this.str = ''; this.color = ''; this.size = 20; this.font = ''; }
  var T = []; for (i0 = 0; i0 < 20; i0++) T.push(new Label());

  // ---------- emitters ----------
  function puff(set, x, y, ang, speed, s0, s1, life, q0, q1) {
    var p = add(PUFF, x, y, life);
    p.img = set; p.sh = (Math.random() * 4) | 0; p.rot = ang; p.vr = rnd(-0.5, 0.5);
    p.vx = Math.cos(ang) * speed; p.vy = Math.sin(ang) * speed; p.drag = 4.2; p.g = -26;
    p.s0 = s0; p.s1 = s1; p.q0 = q0; p.q1 = q1;
    return p;
  }
  function sparks(count, x, y, a0, spread, v0, v1, size, life, pl, g) {
    var i, a, v, p;
    if (reduced) count = Math.min(3, count >> 2);
    for (i = 0; i < count; i++) {
      a = a0 + (Math.random() - 0.5) * spread; v = rnd(v0, v1);
      p = add(SPARK, x, y, life * rnd(0.5, 1.15));
      p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v; p.drag = 2.4; p.g = g;
      p.s0 = size * rnd(0.6, 1.2); p.img = pl.streak;
    }
  }
  function debris(count, x, y, a0, spread, v0, v1, size, rock, r, burn) {
    var i, a, v, p, sh;
    if (reduced) return;
    sh = rockSheet(rock);
    for (i = 0; i < count; i++) {
      a = a0 + (i + Math.random()) / count * spread - spread / 2; v = rnd(v0, v1);
      p = add(ROCK, x + Math.cos(a) * r * rnd(0.1, 0.5), y + Math.sin(a) * r * rnd(0.1, 0.5), rnd(0.9, 1.5));
      p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v; p.g = 520; p.drag = 0.5;
      p.s0 = size * (i % 4 === 0 ? rnd(0.9, 1.25) : rnd(0.35, 0.7)); p.img = sh; p.sh = i % RSHAPES;
      p.rot = rnd(0, TAU); p.vr = rnd(4, 11) * (Math.random() < 0.5 ? -1 : 1); p.w = burn;
    }
  }
  function glow(img, x, y, s0, s1, life, a) {
    var p = add(GLOW, x, y, life); p.img = img; p.s0 = s0; p.s1 = s1; p.a = a; return p;
  }
  function star(img, x, y, rot, s0, s1, life) {
    var p = add(STAR, x, y, life); p.img = img; p.rot = rot; p.s0 = s0; p.s1 = s1; return p;
  }
  function ring(pl, x, y, r0, r1, width, life, tilt, rot) {
    var p = add(RING, x, y, life); p.pl = pl; p.s0 = r0; p.s1 = r1; p.w = width; p.tilt = tilt; p.rot = rot; return p;
  }

  function blast(x, y, r, color, rock, full) {
    var pl = plasma(color), i, j, k, v, c, a;
    if (reduced) {
      glow(WARM.glow, x, y, r * 3.2, r * 3.4, 0.4, 0.8);
      for (i = 0; i < 4; i++) { a = i * 1.57 + 0.5; puff(FIRE, x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.35, a, 0, r * 1.1, r * 1.2, 0.45, 1, 3); }
      return;
    }
    // smoke shell, already behind everything
    c = full ? 9 : 4;
    for (i = 0; i < c; i++) {
      a = i / c * TAU + rnd(-0.35, 0.35);
      puff(FIRE, x, y, a, r * rnd(3.4, 6.6), r * 0.5, r * rnd(0.6, 1.25), rnd(1, 1.7), 3, 5);
    }
    // jets: puffs that shrink and cool towards the tip, giving the ball a ragged silhouette
    c = full ? 5 : 3; j = rnd(0, TAU);
    for (i = 0; i < c; i++) {
      a = j + (i + rnd(-0.25, 0.25)) / c * TAU; v = rnd(0.8, 1.2);
      for (k = full ? 3 : 2; k > 0; k--) puff(FIRE, x, y, a + rnd(-0.1, 0.1), r * (1.6 + k * 1.75) * v, r * 0.42, r * (1 - k * 0.2) * rnd(0.85, 1.1), rnd(0.7, 1) - k * 0.06, 0.2 + k * 0.3, 4.6);
    }
    // the heart stays hot longest and is drawn last
    c = full ? 7 : 3;
    for (i = 0; i < c; i++) {
      a = i / c * TAU + rnd(-0.4, 0.4);
      puff(FIRE, x, y, a, r * rnd(0.8, 2.6), r * 0.6, r * rnd(0.55, 1), rnd(0.55, 0.85), 0, 4);
    }
    glow(WARM.glow, x, y, r * 4.4, r * 5.6, 0.5, 0.6);
    glow(HOT.glow, x, y, r * 3.4, r * 1.6, 0.17, 1);
    star(HOT.star, x, y, rnd(0, TAU), r * 2.2, r * 4.4, 0.16);
    debris(full ? 13 : 5, x, y, 0, TAU, r * 2.5 + 60, r * 5 + 170, r * 0.78, rock, r, 1);
    sparks(full ? 16 : 7, x, y, 0, TAU, r * 5 + 100, r * 11 + 220, clamp(r * 0.11, 3, 8), 0.55, HOT, 260);
    sparks(full ? 11 : 4, x, y, 0, TAU, r * 4 + 100, r * 9 + 200, clamp(r * 0.12, 3, 8), 0.65, pl, 200);
  }

  function impactSplash(b, x, y) {
    var pw = b.power, back = b.ang + Math.PI, s = 1 + pw * 0.9;
    glow(b.pl.glow, x, y, 60 * s, 84 * s, 0.2, 0.95);
    if (reduced) return;
    star(b.pl.star, x, y, rnd(0, TAU), 26 * s, 66 * s, 0.13 + pw * 0.04);
    sparks(5 + pw * 5, x, y, back, 2.3, 150, 380 + pw * 160, 3.4 + pw * 1.4, 0.3, b.pl, 320);
    if (pw) ring(b.pl, x, y, 10, 48, 6, 0.26, 1, 0);
  }

  // ---------- shake, flash ----------
  var trauma = 0, clock = 0, off = { x: 0, y: 0 };
  var flashT = 9, flashA = 0, flashC = '#fff', FLASH = 0.25, FLASH_GAP = 0.34;
  function shake(a) { if (!reduced) trauma = Math.max(trauma, clamp(num(a, 0), 0, 1)); }
  function flash(color, a) {
    if (reduced || flashT < FLASH_GAP) return; // photosensitivity: at most 3 per second
    flashC = css(rgb(color)); flashA = clamp(num(a, 0.2), 0, 0.35); flashT = 0;
  }

  // ---------- update ----------
  function stepBolts(dt) {
    var i, b, t, e, dx, dy, x, y, cb, p;
    for (i = 0; i < B.length; i++) {
      b = B[i]; if (!b.on) continue;
      b.t += dt;
      if (b.target) { b.x2 = num(b.target.x, b.x2); b.y2 = num(b.target.y, b.y2); }
      dx = b.x2 - b.x1; dy = b.y2 - b.y1;
      if (dx || dy) b.ang = Math.atan2(dy, dx);
      t = b.t / b.dur;
      if (t >= 1) {
        cb = b.onHit; x = b.x2; y = b.y2;
        b.on = false; b.onHit = b.target = null; // released first: the callback may fire, clear or explode
        impactSplash(b, x, y);
        if (cb) try { cb(x, y); } catch (err) { console.error(err); }
        continue;
      }
      e = t * (0.75 + 0.25 * t);
      x = b.x; y = b.y; b.x = b.x1 + dx * e; b.y = b.y1 + dy * e;
      if (!reduced) for (e = 0; e < 1 + b.power * 2; e++) { // plasma droplets shed along the path
        t = Math.random();
        p = add(EMBER, x + (b.x - x) * t, y + (b.y - y) * t, rnd(0.16, 0.34));
        p.img = b.pl.glow; p.s0 = rnd(7, 13) * (1 + b.power * 0.5); p.vx = rnd(-46, 46); p.vy = rnd(-20, 60);
      }
    }
  }
  function stepParts(dt) {
    var i, w = 0, p, q, d, r;
    for (i = 0; i < n; i++) {
      p = P[i]; p.t += dt;
      if (p.t >= p.life) {
        if (p.k === STAGE) finishStage(p);
        continue;
      }
      if (p.drag) { d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.k === ROCK && p.w && p.t < p.life * 0.62) {
        p.trail += dt;
        while (p.trail > 0.028) {
          p.trail -= 0.028; r = Math.random() * dt;
          q = add(EMBER, p.x - p.vx * r + rnd(-2, 2), p.y - p.vy * r + rnd(-2, 2), rnd(0.18, 0.5));
          q.img = EMB; q.s0 = p.s0 * rnd(0.45, 0.8) * (1 - p.t / p.life); q.vx = p.vx * 0.12; q.vy = p.vy * 0.12 - 10; q.a = 0.8;
        }
      } else if (p.k === NOVA && !reduced) {
        p.trail += dt;
        r = novaR(p);
        while (p.trail > 0.012) {
          p.trail -= 0.012; d = -Math.PI / 2 + rnd(-1.35, 1.35);
          q = add(SPARK, p.x + Math.cos(d) * r, p.y + Math.sin(d) * r, rnd(0.25, 0.6));
          q.img = Math.random() < 0.4 ? HOT.streak : p.pl.streak; q.s0 = rnd(3, 6); q.drag = 2;
          q.vx = Math.cos(d) * rnd(250, 700); q.vy = Math.sin(d) * rnd(250, 700);
        }
      }
      if (w !== i) { P[i] = P[w]; P[w] = p; } // stable compaction keeps layering order
      w++;
    }
    n = w;
  }
  function finishStage(p) {
    blast(p.x, p.y, p.s0, p.color, p.rock, p.big);
    if (p.big) {
      ring(plasma(p.color), p.x, p.y, p.s0 * 0.5, p.s0 * 4.6, p.s0 * 0.42, 0.75, 0.34, -0.3);
      shake(0.9); flash('#ffe9b8', 0.3);
    } else shake(0.35);
  }

  // ---------- draw ----------
  var A = 1, Bq = 0, C = 0, D = 1, E = 0, F = 0; // base transform of the current draw call
  function base(ctx) { var m = ctx.getTransform(); A = m.a; Bq = m.b; C = m.c; D = m.d; E = m.e; F = m.f; }
  function place(ctx, x, y, co, si) {
    ctx.setTransform(A * co + C * si, Bq * co + D * si, C * co - A * si, D * co - Bq * si, A * x + C * y + E, Bq * x + D * y + F);
  }
  function unplace(ctx) { ctx.setTransform(A, Bq, C, D, E, F); }

  function heat(p) { return p.q0 + (p.q1 - p.q0) * Math.pow(p.t / p.life, 0.9); }
  function drawPuffs(ctx, lo, hi) {
    var i, p, h, t, s, a, k, set;
    for (i = 0; i < n; i++) {
      p = P[i]; if (p.k !== PUFF) continue;
      h = heat(p); if (h < lo || h >= hi) continue;
      t = p.t / p.life; s = p.s0 + (p.s1 - p.s0) * outCubic(t); a = p.a;
      if (t > 0.45) { // break up into shrinking cloudlets instead of one big fade
        k = (t - 0.45) / 0.55; a *= reduced ? 1 - k : 1 - k * k * k;
        if (!reduced) s *= 1 - 0.62 * k * k;
      }
      set = p.img[p.sh];
      place(ctx, p.x, p.y, Math.cos(p.rot), Math.sin(p.rot));
      ctx.globalAlpha = a; ctx.drawImage(set[Math.min(Math.round(h * SUB), set.length - 1)], -s, -s, s * 2, s * 2);
    }
  }
  function drawBack(ctx) {
    base(ctx);
    drawPuffs(ctx, 4, 99); drawPuffs(ctx, 3, 4);
    unplace(ctx); ctx.globalAlpha = 1;
  }

  function novaR(p) { return p.s1 * (0.06 + 0.94 * Math.pow(p.t / p.life, 1.25)); }
  function drawNova(ctx, p) {
    var t = p.t / p.life, r = reduced ? p.s1 * 0.6 : novaR(p), i, a, w, rr, fade = Math.min(1, (1 - t) * 4);
    if (reduced) fade = 0.4 * (1 - t);
    // poster bands: each thinner and fainter than the one ahead
    for (i = 6; i >= 0; i--) {
      w = Math.max(1.5, r * 0.053); rr = r * (1 - i * 0.047);
      ctx.globalAlpha = fade * (i === 0 ? 0.95 : 0.62 - i * 0.095);
      ctx.strokeStyle = i === 0 ? p.pl.light : i < 4 ? p.pl.css : p.pl.deep;
      ctx.lineWidth = i === 0 ? w * 0.42 : w * 0.9;
      ctx.beginPath(); ctx.arc(p.x, p.y, rr, -Math.PI - 0.5, 0.5); ctx.stroke();
    }
  }
  // Tilted rings pass behind the fire on their far side and in front on the near side; flat ones stay behind.
  function drawRings(ctx, front) {
    var i, p, t, r, w, k, a0, a1;
    for (i = 0; i < n; i++) {
      p = P[i]; if (p.k !== RING || (front && p.tilt === 1)) continue;
      t = p.t / p.life; r = p.s0 + (p.s1 - p.s0) * outCubic(t); w = p.w * (1 - t) * (1 - t) + 0.8;
      a0 = front ? 0 : p.tilt === 1 ? 0 : Math.PI; a1 = p.tilt === 1 ? TAU : a0 + Math.PI;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, p.tilt);
      ctx.globalAlpha = Math.min(1, (1 - t) * 1.8);
      for (k = 0; k < 2; k++) { // coloured crescent, then a thin cream leading edge
        ctx.fillStyle = k ? p.pl.light : p.pl.css;
        ctx.beginPath(); ctx.arc(0, 0, r, a0, a1);
        ctx.arc(k ? 0 : w * 0.28, k ? 0 : p.tilt === 1 ? w * 0.34 : 0, Math.max(0.1, r - (k ? w * 0.12 + 0.6 : w)), a1, a0, true);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  function drawBolt(ctx, b) {
    var dx = b.x - b.x1, dy = b.y - b.y1, d = Math.sqrt(dx * dx + dy * dy), h = 24 + b.power * 24, len = Math.max(h * 1.7, Math.min(d + 14, 130 + b.power * 120)), i, k, s, x;
    place(ctx, b.x, b.y, Math.cos(b.ang), Math.sin(b.ang));
    ctx.globalAlpha = 0.45; s = h * 2.6; ctx.drawImage(b.pl.glow, -s / 2 - h * 0.2, -s / 2, s, s);
    ctx.globalAlpha = 1; ctx.drawImage(b.pl.comet, -len + h * 0.4, -h / 2, len, h);
    if (reduced) return;
    s = b.seed + ((b.t * 45) | 0) * 7.7; // crackle re-jags about 45 times a second
    for (k = 0; k < 1 + b.power; k++) {
      ctx.globalAlpha = 0.6; ctx.strokeStyle = b.pl.light; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, 0);
      for (i = 1; i <= 7; i++) { x = -i / 7 * len * 0.85; ctx.lineTo(x, Math.sin(s * i * 3.1 + k * 40 + i * i) * h * 0.34 * (1 - i / 9)); }
      ctx.stroke();
    }
  }
  function draw(ctx) {
    var i, p, t, s, l, a, f, v, e;
    base(ctx);
    drawRings(ctx, false);
    drawPuffs(ctx, 2, 3); drawPuffs(ctx, 1, 2); drawPuffs(ctx, -1, 1);
    unplace(ctx);
    drawRings(ctx, true);
    for (i = 0; i < n; i++) {
      p = P[i]; t = p.t / p.life;
      if (p.k === EMBER && p.img === EMB) {
        unplace(ctx); s = p.s0 * (1 - t * 0.7); ctx.globalAlpha = 1 - t; ctx.drawImage(EMB, p.x - s / 2, p.y - s / 2, s, s);
      } else if (p.k === ROCK && p.w && t < 0.66) {
        v = Math.sqrt(p.vx * p.vx + p.vy * p.vy) || 1; l = (clamp(v * 0.2, 8, 90) + p.s0 * 0.5) * (1 - t * 0.9); s = p.s0 * 0.8 * (1 - t * 0.8);
        place(ctx, p.x, p.y, p.vx / v, p.vy / v); ctx.globalAlpha = 1 - t * 1.5; ctx.drawImage(FLAME, -l, -s / 2, l + s * 0.3, s);
      }
    }
    unplace(ctx);
    for (i = 0; i < n; i++) {
      p = P[i]; if (p.k !== ROCK) continue;
      t = p.t / p.life; ctx.globalAlpha = t > 0.75 ? (1 - t) * 4 : 1;
      f = (p.rot / TAU * RFRAMES) % RFRAMES; if (f < 0) f += RFRAMES;
      s = p.s0; ctx.drawImage(p.img, (f | 0) * RS, p.sh * RS, RS, RS, p.x - s / 2, p.y - s / 2, s, s);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < n; i++) {
      p = P[i]; t = p.t / p.life;
      switch (p.k) {
        case SPARK:
          v = Math.sqrt(p.vx * p.vx + p.vy * p.vy) || 1; l = clamp(v * 0.075, p.s0 * 1.6, 70); s = p.s0 * (1 - t * 0.6);
          place(ctx, p.x, p.y, p.vx / v, p.vy / v); ctx.globalAlpha = 1 - t * t; ctx.drawImage(p.img, -l, -s / 2, l, s); break;
        case EMBER:
          if (p.img === EMB) break;
          unplace(ctx); s = p.s0 * (1 - t * 0.7); ctx.globalAlpha = p.a * (1 - t); ctx.drawImage(p.img, p.x - s / 2, p.y - s / 2, s, s); break;
        case GLOW:
          e = p.s0 + (p.s1 - p.s0) * outCubic(t); a = 1 - t; s = e * p.tilt;
          unplace(ctx); ctx.globalAlpha = p.a * a * a; ctx.drawImage(p.img, p.x - e / 2, p.y - s / 2, e, s); break;
        case STAR:
          s = (p.s0 + (p.s1 - p.s0) * outCubic(t)) * (1 - t * t * 0.55);
          place(ctx, p.x, p.y, Math.cos(p.rot), Math.sin(p.rot)); ctx.globalAlpha = 1 - t * t; ctx.drawImage(p.img, -s / 2, -s / 2, s, s); break;
        case NOVA: unplace(ctx); drawNova(ctx, p); break;
      }
    }
    unplace(ctx);
    ctx.globalCompositeOperation = 'source-over'; // bolts blend normally so the sheath keeps its colour
    for (i = 0; i < B.length; i++) if (B[i].on) drawBolt(ctx, B[i]);
    for (i = 0; i < T.length; i++) if (T[i].on) drawText(ctx, T[i]);
    unplace(ctx); ctx.globalAlpha = 1;
  }
  var TEXT_LIFE = 0.95;
  function drawText(ctx, l) {
    var t = l.t / TEXT_LIFE, s = 1, y = l.y;
    if (!reduced) {
      s = l.t < 0.09 ? 0.4 + l.t / 0.09 * 0.85 : 1 + 0.25 * Math.exp(-(l.t - 0.09) * 14);
      y -= 46 * outCubic(t);
    }
    ctx.setTransform(A * s, Bq * s, C * s, D * s, A * l.x + C * y + E, Bq * l.x + D * y + F);
    ctx.globalAlpha = t > 0.6 ? (1 - t) / 0.4 : 1;
    ctx.font = l.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#14202b'; ctx.lineWidth = l.size * 0.26; ctx.strokeText(l.str, 0, l.size * 0.05);
    ctx.fillStyle = l.color; ctx.fillText(l.str, 0, 0);
  }

  // ---------- public ----------
  window.FX = {
    bolt: function (o) {
      var i, b = null, p;
      for (i = 0; i < B.length; i++) if (!B[i].on) { b = B[i]; break; }
      if (!b) B.push(b = new Bolt()); // never drop a bolt: its onHit carries game state
      b.on = true; b.t = 0; b.power = num(o.power, 0) >= 0.5 ? 1 : 0; b.dur = b.power ? 0.16 : 0.12;
      b.x = b.x1 = num(o.x1, 0); b.y = b.y1 = num(o.y1, 0); b.target = o.target || null; b.onHit = o.onHit || null;
      b.x2 = num(o.target && o.target.x, b.x1); b.y2 = num(o.target && o.target.y, b.y1 - 100);
      b.ang = Math.atan2(b.y2 - b.y1, b.x2 - b.x1); b.pl = plasma(o.color); b.seed = Math.random() * 100;
      glow(b.pl.glow, b.x1, b.y1, 70 + b.power * 60, 40 + b.power * 40, 0.14, 0.9);
      if (reduced) return;
      p = star(b.pl.muzzle, b.x1, b.y1, b.ang, 60 + b.power * 50, 92 + b.power * 80, 0.09 + b.power * 0.03);
      sparks(2 + b.power * 5, b.x1, b.y1, b.ang, 1.3, 120, 380, 3, 0.2, b.pl, 0);
    },
    explode: function (o) {
      var x = num(o.x, 0), y = num(o.y, 0), r = clamp(num(o.r, 40), 8, 220), i, a, p, rock = o.rock || '#8a6a5c';
      if (!o.big || reduced) {
        blast(x, y, r, o.color, rock, true);
        if (!reduced) ring(plasma(o.color), x, y, r * 0.6, r * 3.1, r * 0.34, 0.46, 1, 0);
        return;
      }
      for (i = 0; i < 6; i++) { // boss: a chain of cracks across the hull, then the whole thing goes
        a = i * 2.4 + rnd(0, 0.8);
        p = add(STAGE, i < 5 ? x + Math.cos(a) * r * 0.6 : x, i < 5 ? y + Math.sin(a) * r * 0.6 : y, i < 5 ? 0.001 + i * 0.12 : 0.66);
        p.s0 = i < 5 ? r * rnd(0.36, 0.5) : r * 1.05; p.color = o.color; p.rock = rock; p.big = i === 5;
      }
    },
    chip: function (o) {
      var x = num(o.x, 0), y = num(o.y, 0), pl = plasma(o.color), i, a;
      glow(WARM.glow, x, y, 46, 60, 0.16, 0.7);
      if (reduced) return;
      debris(5, x, y, Math.PI / 2, 4.4, 90, 260, 13, o.rock || '#8a6a5c', 8, 0);
      sparks(6, x, y, Math.PI / 2, 5, 120, 340, 3.2, 0.32, HOT, 420);
      sparks(3, x, y, Math.PI / 2, 5, 120, 340, 3.2, 0.32, pl, 420);
      for (i = 0; i < 3; i++) { a = rnd(0, TAU); puff(DUST, x, y, a, rnd(20, 60), 5, rnd(11, 17), rnd(0.3, 0.5), 1.4, 4); }
    },
    impact: function (o) {
      var x = num(o.x, 0), y = num(o.y, 0), r = clamp(num(o.r, 40), 8, 220), pl = plasma(o.color), i, k, a, p, h;
      p = glow(WARM.glow, x, y, r * 7, r * 9, reduced ? 0.45 : 0.4, 1); p.tilt = 0.32;
      if (reduced) {
        for (i = 0; i < 4; i++) puff(DUST, x + (i - 1.5) * r * 0.6, y - r * 0.4, -1.57, 0, r * 0.8, r * 0.9, 0.5, 1.5, 4);
        return;
      }
      for (i = 0; i < 18; i++) { // skirt rolling out along the ground, smaller towards the rim
        h = (i >> 1) / 8; a = i % 2 ? rnd(-0.2, 0) : Math.PI + rnd(0, 0.2);
        p = puff(DUST, x, y - r * 0.1, a, r * (1 + h * 12), r * 0.35, r * (0.85 - h * 0.45) * rnd(0.85, 1.15), rnd(0.9, 1.5), 1.6 + h * 0.6, 4.4); p.g = -10;
      }
      for (i = 0; i < 30; i++) { // crown: a fan of dust plumes, tallest in the middle, widening as they rise
        k = i % 6; h = (i / 6 | 0) / 4; a = (k - 2.5) / 2.5; // a: -1..1 across the fan
        p = puff(DUST, x + a * r * 0.3, y - r * 0.2, -Math.PI / 2 + a * 0.85 + rnd(-0.1, 0.1), r * (2 + h * (17 - Math.abs(a) * 6)) * rnd(0.85, 1.1), r * 0.4, r * rnd(0.75, 1.1) * (1.1 - Math.abs(a) * 0.25), 0.8 + h * 0.6 + rnd(0, 0.25), 1.5 - h * 0.7, 4.4);
        p.rot = Math.PI / 2 + a * 0.6; p.g = 34; // underlit by the blast, sags back down
      }
      for (i = 0; i < 6; i++) puff(FIRE, x + rnd(-0.4, 0.4) * r, y - r * 0.2, -Math.PI / 2 + rnd(-0.9, 0.9), r * rnd(1.5, 4.5), r * 0.55, r * rnd(0.6, 0.9), rnd(0.3, 0.46), 0, 2.9);
      glow(HOT.glow, x, y - r * 0.3, r * 4, r * 2, 0.18, 1);
      star(HOT.muzzle, x, y, -Math.PI / 2, r * 3.4, r * 7, 0.16);
      ring(pl, x, y, r * 0.6, r * 6.2, r * 0.6, 0.62, 0.22, 0);
      debris(14, x, y - r * 0.3, -Math.PI / 2, 2.2, r * 5 + 120, r * 9 + 260, r * 0.65, o.rock || '#8a6a5c', r, 1);
      sparks(20, x, y - r * 0.2, -Math.PI / 2, 2.9, r * 6 + 120, r * 14 + 260, clamp(r * 0.11, 3, 8), 0.6, HOT, 520);
    },
    nova: function (o) {
      var w = num(o.w, 1280), h = num(o.h, 720), x = num(o.x, w / 2), y = num(o.y, h), p = add(NOVA, x, y, reduced ? 0.5 : 0.95), dx = Math.max(x, w - x);
      p.pl = plasma(o.color); p.s1 = Math.sqrt(dx * dx + y * y) * 1.12;
      glow(p.pl.glow, x, y, h * 0.5, h * 0.8, 0.45, 0.9);
      if (!reduced) star(p.pl.star, x, y, 0, 120, 320, 0.2);
    },
    text: function (o) {
      var i, l = T[0];
      for (i = 0; i < T.length; i++) { if (!T[i].on) { l = T[i]; break; } if (T[i].t > l.t) l = T[i]; }
      l.on = true; l.t = 0; l.x = num(o.x, 0); l.y = num(o.y, 0); l.str = String(o.str === undefined ? '' : o.str);
      l.color = o.color || '#fff3d0'; l.size = num(o.size, 24);
      l.font = o.font && /\dpx/.test(o.font) ? o.font : '700 ' + l.size + 'px ' + (o.font || 'sans-serif');
    },
    shake: shake,
    offset: function () {
      var k = trauma * trauma * 9.9; // 9.9 per axis = 14px on the diagonal
      off.x = k * (Math.sin(clock * 47) * 0.6 + Math.sin(clock * 83 + 1.3) * 0.4);
      off.y = k * (Math.sin(clock * 53 + 2.1) * 0.6 + Math.sin(clock * 71 + 0.4) * 0.4);
      return off;
    },
    flash: flash,
    update: function (dt) {
      var i;
      dt = clamp(num(dt, 0), 0, 0.05);
      clock += dt; flashT += dt; trauma = Math.max(0, trauma - dt * 1.7);
      stepParts(dt); stepBolts(dt);
      for (i = 0; i < T.length; i++) if (T[i].on && (T[i].t += dt) >= TEXT_LIFE) T[i].on = false;
    },
    drawBack: drawBack,
    draw: draw,
    drawScreen: function (ctx, w, h) {
      if (flashT >= FLASH) return;
      var k = 1 - flashT / FLASH;
      ctx.globalAlpha = flashA * k * k; ctx.fillStyle = flashC; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
    },
    // Drops everything, including bolts in flight: their onHit is not called. flashT survives so the 3-per-second limit holds.
    clear: function () {
      var i;
      n = 0; trauma = 0; flashA = 0;
      for (i = 0; i < B.length; i++) { B[i].on = false; B[i].onHit = B[i].target = null; }
      for (i = 0; i < T.length; i++) T[i].on = false;
    },
    busy: function () { for (var i = 0; i < B.length; i++) if (B[i].on) return true; return false; },
    setReduced: function (v) { reduced = !!v; if (reduced) { trauma = 0; flashA = 0; } }
  };
})();
