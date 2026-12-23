/* Typing Asteroid: every sound and all music, made live with Web Audio. */
(function () {
  'use strict';

  const MAX_VOICES = 24;
  const LOOKAHEAD = 0.25; // seconds of music scheduled ahead of the clock
  const TICK = 60; // ms

  const MAJOR = [0, 2, 4, 5, 7, 9, 11], DORIAN = [0, 2, 3, 5, 7, 9, 10], MINOR = [0, 2, 3, 5, 7, 8, 10];
  const PENT_MAJOR = [0, 2, 4, 7, 9], PENT_MINOR = [0, 3, 5, 7, 10];
  // Chord roots are scale steps. `dark` is used for the boss.
  const MOODS = [
    { root: 48, bpm: 76, scale: MAJOR, pent: PENT_MAJOR, bright: 1100, lead: 'triangle', progs: [[0, 5, 3, 4], [0, 2, 3, 3], [3, 0, 1, 4], [5, 3, 0, 4]], dark: [[5, 3, 1, 4], [5, 1, 3, 4]] },
    { root: 50, bpm: 84, scale: DORIAN, pent: PENT_MINOR, bright: 900, lead: 'triangle', progs: [[0, 3, 0, 6], [0, 2, 3, 6], [0, 6, 3, 3], [2, 3, 0, 0]], dark: [[0, 6, 0, 2], [0, 3, 2, 6]] },
    { root: 45, bpm: 94, scale: MINOR, pent: PENT_MINOR, bright: 1200, lead: 'square', progs: [[0, 5, 2, 6], [0, 3, 5, 6], [5, 6, 0, 0], [0, 2, 5, 3]], dark: [[0, 5, 0, 6], [0, 5, 3, 6]] },
    { root: 52, bpm: 102, scale: MINOR, pent: PENT_MINOR, bright: 1500, lead: 'sine', progs: [[0, 5, 3, 0], [5, 2, 6, 0], [0, 6, 5, 5], [3, 5, 0, 6]], dark: [[0, 0, 5, 3], [0, 5, 6, 3]] },
  ];

  const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, Number.isFinite(+x) ? +x : lo));
  const hz = midi => 440 * Math.pow(2, (midi - 69) / 12);
  const pick = a => a[Math.floor(Math.random() * a.length)];

  let ctx = null, sfxBus, musicBus, duckGain, reverb, noiseBuf;
  let paused = false;
  let volume = { sfx: 0.8, music: 0.5 };
  let wanted = { mode: null, sector: 0 }; // what music() last asked for, also before unlock
  let level = 0; // intensity
  let voices = [];
  let songs = []; // the last one plays, earlier ones are fading out

  // ---------- Set-up ----------

  function build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = new AC({ latencyHint: 'interactive' });
    sfxBus = c.createGain();
    musicBus = c.createGain();
    duckGain = c.createGain();
    sfxBus.gain.value = volume.sfx;
    musicBus.gain.value = volume.music;

    const glue = c.createDynamicsCompressor();
    glue.threshold.value = -16; glue.ratio.value = 3; glue.attack.value = 0.006; glue.release.value = 0.2;
    const limit = c.createDynamicsCompressor();
    limit.threshold.value = -4; limit.knee.value = 0; limit.ratio.value = 20; limit.attack.value = 0.001; limit.release.value = 0.1;
    // Compressors add make-up gain and let the first peak through, so trim, then bend anything left.
    const trim = c.createGain();
    trim.gain.value = 0.7;
    const soft = c.createWaveShaper();
    soft.curve = Float32Array.from({ length: 2049 }, (_, i) => {
      const x = i / 1024 - 1, a = Math.abs(x);
      return a < 0.6 ? x : Math.sign(x) * (0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35));
    });

    reverb = c.createConvolver();
    const len = Math.floor(c.sampleRate * 2.2), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let low = 0;
      for (let i = 0; i < len; i++) {
        low += (Math.random() * 2 - 1 - low) * 0.35; // darker tail
        d[i] = low * Math.pow(1 - i / len, 3) * Math.min(1, i / 300);
      }
    }
    reverb.buffer = ir;
    noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const n = noiseBuf.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;

    sfxBus.connect(glue);
    reverb.connect(sfxBus);
    musicBus.connect(duckGain).connect(glue);
    glue.connect(limit).connect(trim).connect(soft).connect(c.destination);
    ctx = c;
    setInterval(safe(tick), TICK);
    startSong();
  }

  function unlock() {
    if (!ctx) build();
    if (ctx) { paused = false; wake(); }
  }
  function wake() {
    if (ctx.state === 'closed' || ctx.state === 'running') return;
    const p = ctx.resume();
    if (p) p.catch(() => {});
  }

  // ---------- Building blocks, shared by effects and music ----------

  // Plays a source through a gain envelope into `out`, and disconnects everything at the end.
  function shape(src, chain, out, o, onDone) {
    const t = o.t, a = o.a ?? 0.004, d = o.d, g = ctx.createGain(), p = g.gain;
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(o.g, t + a);
    if (o.hold) p.setValueAtTime(o.g, t + a + o.hold);
    p.exponentialRampToValueAtTime(o.g * 0.001, t + d);
    p.linearRampToValueAtTime(0, t + d + 0.01);
    const nodes = [src, ...chain, g];
    nodes.reduce((x, y) => x.connect(y)).connect(out);
    src.onended = () => { nodes.forEach(x => x.disconnect()); src.onended = null; if (onDone) onDone(); };
    src.stop(t + d + 0.02);
  }
  function sweep(param, from, to, t, d) {
    param.setValueAtTime(from, t);
    if (to && to !== from) param.exponentialRampToValueAtTime(to, t + d);
  }
  function filter(o) {
    const f = ctx.createBiquadFilter();
    f.type = o.ft || 'lowpass';
    f.Q.value = o.q ?? 0.7;
    sweep(f.frequency, o.cut, o.cut1, o.t, o.sweep || o.d);
    return f;
  }
  // o: type, f, f1 (pitch glide), cut, cut1, q, ft (filter), t, a, hold, d, g, detune
  function osc(out, o, onDone) {
    const s = ctx.createOscillator();
    s.type = o.type || 'sine';
    if (o.detune) s.detune.value = o.detune;
    sweep(s.frequency, o.f, o.f1, o.t, o.sweep || o.d);
    s.start(o.t);
    shape(s, o.cut ? [filter(o)] : [], out, o, onDone);
    return s;
  }
  function hiss(out, o, onDone) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.loop = true;
    s.start(o.t, Math.random() * 1.9);
    shape(s, [filter(o)], out, o, onDone);
    return s;
  }

  // ---------- Effects ----------

  function freeVoice(v) {
    const i = voices.indexOf(v);
    if (i >= 0) voices.splice(i, 1);
  }

  // One effect: a small group of sources behind one gain, with pan and optional echo of the room.
  function newVoice(pan, wet) {
    if (voices.length >= MAX_VOICES) {
      const old = voices.shift(), t = ctx.currentTime;
      old.out.gain.setTargetAtTime(0, t, 0.008);
      old.sources.forEach(s => s.stop(t + 0.06));
    }
    const out = ctx.createGain(), nodes = [out], v = { out, sources: [], live: 0 };
    let end = out;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1) * 0.8;
      out.connect(p); nodes.push(p); end = p;
    }
    end.connect(sfxBus);
    if (wet) { const w = ctx.createGain(); w.gain.value = wet; end.connect(w).connect(reverb); nodes.push(w); }
    const t0 = ctx.currentTime + 0.003;
    const done = () => { if (--v.live === 0) { nodes.forEach(n => n.disconnect()); freeVoice(v); } };
    const add = make => o => { v.live++; v.sources.push(make(out, { ...o, t: t0 + (o.t || 0) }, done)); };
    v.osc = add(osc);
    v.hiss = add(hiss);
    voices.push(v);
    return v;
  }

  function duck(depth, hold) {
    const t = ctx.currentTime, g = duckGain.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(depth, t, 0.03);
    g.setTargetAtTime(1, t + hold, 0.5);
  }

  const mood = () => MOODS[wanted.sector];
  // Note number i of the current sector's five-note scale, so effects always fit the music.
  const penta = (i, base = 0) => { const m = mood(); return hz(m.root + base + 12 * Math.floor(i / 5) + m.pent[i % 5]); };
  const root = base => hz(mood().root + base);
  // Chime notes in a major chord on the sector's key.
  const chimes = (v, steps, gap, o) => steps.forEach((s, i) => {
    const last = i === steps.length - 1, d = last ? o.d * 2.2 : o.d;
    v.osc({ type: 'triangle', f: root(s), t: (o.t || 0) + i * gap, d, a: 0.006, g: o.g });
    v.osc({ f: root(s + 12), t: (o.t || 0) + i * gap, d: d * 0.7, a: 0.004, g: o.g * 0.35 });
  });

  const FX = {
    key(o) {
      const c = Math.max(0, Math.floor(o.combo) || 0), i = c < 12 ? c : 8 + (c % 4);
      const v = newVoice(0);
      v.hiss({ ft: 'bandpass', cut: 2600 + Math.random() * 500, q: 1.2, d: 0.025, a: 0.001, g: 0.16 });
      v.osc({ type: 'triangle', f: penta(i, 24 - (mood().root > 49 ? 12 : 0)), d: 0.07, a: 0.002, g: 0.07 });
    },
    shot(o) {
      const v = newVoice(o.pan, 0.06), k = 0.94 + Math.random() * 0.12;
      v.osc({ type: 'sawtooth', f: 1250 * k, f1: 190, cut: 3800, cut1: 500, q: 3, d: 0.13, a: 0.002, g: 0.15 });
      v.osc({ f: 620 * k, f1: 95, d: 0.11, a: 0.002, g: 0.2 });
    },
    bigshot(o) {
      const v = newVoice(o.pan, 0.18);
      v.osc({ type: 'sawtooth', f: 1700, f1: 130, cut: 5200, cut1: 350, q: 4, d: 0.32, g: 0.2, a: 0.003 });
      v.osc({ type: 'sawtooth', f: 1712, f1: 129, detune: 14, cut: 5200, cut1: 350, q: 4, d: 0.32, g: 0.16, a: 0.003 });
      v.osc({ f: 190, f1: 48, d: 0.3, g: 0.45, a: 0.003 });
      v.hiss({ ft: 'bandpass', cut: 5000, cut1: 700, q: 0.8, d: 0.22, g: 0.16 });
      v.osc({ type: 'triangle', f: root(36), t: 0.03, d: 0.35, g: 0.09 });
      v.osc({ type: 'triangle', f: root(43), t: 0.09, d: 0.4, g: 0.08 });
    },
    explode(o) {
      const s = clamp(o.size ?? 0.5), v = newVoice(o.pan, 0.2 + s * 0.25), d = 0.5 + s * 1.1;
      v.osc({ f: 150 - s * 50, f1: 30, sweep: d * 0.6, d, g: 0.5 + s * 0.3, a: 0.004 });
      v.hiss({ cut: 1500 + s * 1400, cut1: 70, q: 0.6, d, g: 0.4 + s * 0.25, a: 0.003 });
      v.hiss({ ft: 'highpass', cut: 2500, d: 0.09, g: 0.13, a: 0.001 });
      // Falling pieces of rock.
      for (let i = 0; i < 2 + s * 4; i++) v.hiss({ ft: 'bandpass', cut: 500 + Math.random() * 1500, q: 5, t: 0.08 + Math.random() * d * 0.6, d: 0.07, g: 0.1, a: 0.002 });
      if (s > 0.6) duck(0.55, 0.25);
    },
    miss() {
      const v = newVoice(0);
      v.osc({ f: 150, f1: 85, d: 0.13, g: 0.28, a: 0.006 });
      v.hiss({ cut: 420, d: 0.06, g: 0.14, a: 0.003 });
    },
    hit() {
      const v = newVoice(0, 0.35);
      v.osc({ f: 95, f1: 27, d: 1.7, g: 0.85, a: 0.006 });
      v.osc({ type: 'sawtooth', f: 62, f1: 30, cut: 260, cut1: 60, d: 1.3, g: 0.4, a: 0.01 });
      v.hiss({ cut: 1100, cut1: 55, d: 1.8, g: 0.65, a: 0.005 });
      v.hiss({ ft: 'bandpass', cut: 180, q: 1.5, t: 0.15, a: 0.2, d: 1.5, g: 0.35 });
      duck(0.25, 0.7);
    },
    lock() {
      const v = newVoice(0);
      v.osc({ type: 'triangle', f: root(31), d: 0.06, g: 0.11 });
      v.osc({ type: 'triangle', f: root(36), t: 0.055, d: 0.09, g: 0.11 });
    },
    nova() {
      const v = newVoice(0, 0.4);
      v.osc({ type: 'sawtooth', f: 70, f1: 900, cut: 200, cut1: 4500, q: 3, d: 0.38, a: 0.32, g: 0.2 });
      v.hiss({ ft: 'bandpass', cut: 300, cut1: 5000, q: 1.2, d: 0.38, a: 0.32, g: 0.2 });
      v.osc({ f: 170, f1: 28, t: 0.36, d: 1.6, g: 0.75 });
      v.hiss({ cut: 7000, cut1: 90, t: 0.36, d: 1.7, g: 0.5 });
      [24, 31, 36, 40].forEach((n, i) => v.osc({ type: 'triangle', f: root(n), t: 0.36 + i * 0.03, d: 1.3, g: 0.08 }));
      duck(0.25, 0.9);
    },
    novaReady() { chimes(newVoice(0, 0.3), [24, 31, 36, 43], 0.07, { d: 0.35, g: 0.12 }); },
    bossIn() {
      const v = newVoice(0, 0.4);
      // Two slow horn calls over a rumble.
      [0, 0.75].forEach(t => [-12, -5, 0].forEach((n, i) =>
        v.osc({ type: 'sawtooth', f: root(n) * 0.97, f1: root(n), sweep: 0.2, detune: i * 6, cut: 250, cut1: 1100, t, a: 0.12, hold: 0.25, d: 0.72, g: 0.15 })));
      v.osc({ f: 55, f1: 36, d: 2.1, a: 0.1, g: 0.5 });
      v.hiss({ cut: 120, cut1: 500, d: 2, a: 0.6, g: 0.4 });
      duck(0.35, 1.5);
    },
    bossDie() {
      const v = newVoice(0, 0.5);
      [0, 0.22, 0.4, 0.75].forEach((t, i) => {
        const g = i === 3 ? 0.7 : 0.35, d = i === 3 ? 2.2 : 0.5;
        v.osc({ f: 140 - i * 12, f1: 26, t, d, g });
        v.hiss({ cut: 1800 + i * 900, cut1: 60, t, d, g: g * 0.8 });
      });
      chimes(v, [24, 28, 31, 36], 0.09, { t: 1, d: 0.5, g: 0.1 });
      duck(0.2, 1.6);
    },
    win() {
      const v = newVoice(0, 0.35);
      chimes(v, [12, 16, 19, 24, 28, 31], 0.1, { d: 0.45, g: 0.15 });
      [0, 7, 12, 16].forEach(n => v.osc({ type: 'sawtooth', f: root(n), cut: 300, cut1: 1500, t: 0.5, a: 0.15, d: 1.6, g: 0.06 }));
      duck(0.35, 1.3);
    },
    lose() {
      const v = newVoice(0, 0.4);
      [19, 15, 12, 7].forEach((n, i) => v.osc({ type: 'triangle', f: root(n), t: i * 0.24, a: 0.02, d: i === 3 ? 1.6 : 0.5, g: 0.18 }));
      v.osc({ f: root(-12), f1: root(-17), t: 0.72, a: 0.08, d: 1.7, g: 0.4 });
      duck(0.3, 1.5);
    },
    unlock() {
      const v = newVoice(0, 0.45);
      chimes(v, [12, 19, 24, 28, 31, 36, 40, 43], 0.085, { d: 0.4, g: 0.12 });
      // Brass: IV, V, I.
      [[5, 9, 12], [7, 11, 14], [12, 16, 19, 24]].forEach((ch, i) => ch.forEach((n, j) =>
        v.osc({ type: 'sawtooth', f: root(n), detune: j * 5, cut: 500, cut1: i === 2 ? 900 : 2200, t: 0.15 + i * 0.3, a: 0.04, hold: i === 2 ? 0.7 : 0.1, d: i === 2 ? 2.2 : 0.34, g: 0.09 })));
      v.osc({ f: root(0), f1: root(-12), t: 0.75, d: 1.2, g: 0.4 });
      v.hiss({ ft: 'highpass', cut: 5000, t: 0.75, d: 1.3, g: 0.07 });
      duck(0.2, 2);
    },
    ui() {
      const v = newVoice(0);
      v.osc({ type: 'triangle', f: root(24), f1: root(26), d: 0.06, g: 0.13, a: 0.003 });
    },
    star(o) {
      const i = clamp(o.i, 0, 2), v = newVoice(0, 0.35), f = root([24, 28, 31][Math.floor(i)]);
      v.osc({ type: 'triangle', f, d: 0.6, g: 0.22 });
      v.osc({ f: f * 2.01, d: 0.45, g: 0.09 });
      v.osc({ f: f * 3, d: 0.2, g: 0.05 });
      v.hiss({ ft: 'highpass', cut: 6000, d: 0.12, g: 0.05 });
    },
  };

  function play(name, opts) {
    if (!ctx || paused || !Object.hasOwn(FX, name)) return;
    if (volume.sfx === 0) return;
    // While the browser still blocks sound, do not pile up effects.
    if (ctx.state !== 'running' && voices.length >= 3) return;
    // Key ticks are the least important: drop them when it is crowded.
    if (name === 'key' && voices.length >= MAX_VOICES - 4) return;
    FX[name](opts || {});
  }

  // ---------- Music ----------

  function startSong() {
    const t = ctx.currentTime;
    const old = songs[songs.length - 1];
    if (old && !old.dead) {
      old.dead = t + 2.6;
      // From wherever the fade-in is now, glide to silence.
      const g = old.out.gain;
      if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else g.cancelScheduledValues(t);
      g.setTargetAtTime(0, t, 0.4);
    }
    if (!wanted.mode) return;
    const out = ctx.createGain(), wet = ctx.createGain(), room = ctx.createConvolver();
    out.gain.setValueAtTime(0, t);
    out.gain.setTargetAtTime(1, t + 0.1, 0.7);
    out.connect(musicBus);
    room.buffer = reverb.buffer;
    wet.gain.value = 0.5;
    wet.connect(room).connect(out);
    const s = { mode: wanted.mode, m: mood(), out, wet, room, layer: {}, step: 0, next: t + 0.12, dead: 0 };
    for (const k of ['pad', 'bass', 'arp', 'perc', 'lead']) {
      const g = ctx.createGain();
      g.gain.value = mix(s)[k];
      g.connect(out);
      if (k !== 'bass' && k !== 'perc') g.connect(wet);
      s.layer[k] = g;
    }
    songs.push(s);
  }

  // Loudness of each layer for a mode and the current intensity.
  function mix(s) {
    if (s.mode === 'menu') return { pad: 1, bass: 0.7, arp: 0.7, perc: 0, lead: 0.6 };
    const x = level;
    if (s.mode === 'boss') return { pad: 0.75, bass: 1.1, arp: 0.65 + x * 0.35, perc: 0.75 + x * 0.35, lead: x * 0.7 };
    return { pad: 1, bass: 0.8 + x * 0.2, arp: 0.5 + x * 0.4, perc: 0.35 + x * 0.55, lead: clamp((x - 0.35) * 1.4) };
  }

  function applyMix() {
    const s = songs[songs.length - 1];
    if (!s || s.dead) return;
    const g = mix(s);
    for (const k in g) s.layer[k].gain.setTargetAtTime(g[k], ctx.currentTime, 0.8);
  }

  function tick() {
    if (paused || ctx.state === 'closed') return;
    const now = ctx.currentTime;
    songs = songs.filter(s => {
      if (!s.dead || now < s.dead) return true;
      [s.out, s.wet, s.room, ...Object.values(s.layer)].forEach(n => n.disconnect());
      return false;
    });
    const s = songs[songs.length - 1];
    if (!s || s.dead) return;
    if (s.next < now) s.next = now + 0.05; // timer was held back: carry on from here, never catch up in a burst
    const boss = s.mode === 'boss', bpm = s.m.bpm * (boss ? 1.18 : s.mode === 'menu' ? 0.8 : 1), dur = 60 / bpm / 4;
    while (s.next < now + LOOKAHEAD) {
      step(s, s.next, dur, boss);
      s.next += dur;
      s.step++;
    }
  }

  const note = (s, deg, base = 0) => hz(s.m.root + base + 12 * Math.floor(deg / 7) + s.m.scale[deg % 7]);

  // One sixteenth note of music at time t.
  function step(s, t, dur, boss) {
    const menu = s.mode === 'menu', i = s.step % 16, bar = Math.floor(s.step / 16), L = s.layer, chance = Math.random;
    if (i === 0) {
      if (bar % 8 === 0) {
        s.prog = pick(boss ? s.m.dark : s.m.progs);
        // Each 8-bar part rests or keeps some layers, so long sessions keep changing.
        s.airy = !boss && bar > 0 && chance() < 0.3;
        s.sparse = 0.35 + chance() * 0.35;
      }
      if (bar % 4 === 0) {
        s.pattern = Array.from({ length: 16 }, (_, k) => (k % 2 === 0 || boss) && chance() < (boss ? 0.6 : s.sparse) ? pick([0, 2, 4, 6, 7, 9]) : -1);
        s.tune = Array.from({ length: 8 }, (_, k) => chance() < (k % 2 ? 0.2 : 0.45) ? Math.floor(chance() * 8) : -1);
      }
      s.chord = s.prog[bar % 4];
      pads(s, t, dur * 16);
    }
    const c = s.chord;

    // Bass, always an octave or two below the pads.
    const low = s.m.root > 49 ? -24 : -12;
    const bassHit = boss ? i % 2 === 0 : menu ? i === 0 : i === 0 || i === 10 || (i === 6 && level > 0.5);
    if (bassHit) {
      const d = boss ? dur * 1.8 : menu ? dur * 14 : dur * (i ? 4 : 8);
      const f = note(s, c, low) * (boss && (i === 6 || i === 14) ? 2 : 1);
      osc(L.bass, { type: 'triangle', f, t, a: 0.015, d, g: 0.22 });
      osc(L.bass, { type: 'sawtooth', f, cut: boss ? 520 : 300, cut1: 110, t, a: 0.015, d, g: 0.1 });
    }

    const p = s.pattern[i];
    if (p >= 0 && !(s.airy && i % 4)) {
      const f = note(s, c + p, s.m.root > 49 ? 12 : 24);
      osc(L.arp, { type: 'triangle', f, cut: s.m.bright * 2, cut1: 500, t: t + chance() * 0.008, a: 0.006, d: boss ? 0.22 : 0.55, g: 0.05 + (i % 4 ? 0 : 0.018) });
    }

    // Slow tune, one five-note scale so it never clashes.
    if (i % 4 === 0 && bar % 4 < 3) {
      const n = s.tune[(bar % 2) * 4 + i / 4];
      if (n >= 0) {
        const m = s.m, f = hz(m.root + (m.root > 49 ? 12 : 24) + 12 * Math.floor(n / 5) + m.pent[n % 5]);
        osc(L.lead, { type: m.lead, f, cut: m.bright * 1.3, t, a: 0.05, d: dur * 7, g: m.lead === 'square' ? 0.025 : 0.055 });
      }
    }

    if (menu) return;
    const kick = boss ? i % 4 === 0 : i === 0 || i === 8 || (i === 14 && level > 0.7 && bar % 2);
    if (kick && !s.airy) osc(L.perc, { f: 115, f1: 44, sweep: 0.09, t, a: 0.003, d: 0.2, g: boss ? 0.36 : 0.24 });
    if (i === 4 || i === 12) hiss(L.perc, { ft: 'bandpass', cut: 1700, q: 0.9, t, a: 0.002, d: 0.1, g: boss ? 0.13 : 0.065 });
    if (i % 4 === 2 || ((boss || level > 0.6) && i % 2 === 1 && chance() < 0.45)) hiss(L.perc, { ft: 'highpass', cut: 7500, t, a: 0.002, d: 0.04, g: i % 4 === 2 ? 0.05 : 0.025 });
  }

  function pads(s, t, len) {
    // Root, fifth, third and ninth or seventh, spread wide.
    const bright = s.m.bright * (s.mode === 'boss' ? 0.8 : 1);
    [0, 4, 9, pick([6, 8])].forEach((deg, k) => {
      for (const detune of [-6, 6]) {
        osc(s.layer.pad, {
          type: k < 2 ? 'sawtooth' : 'triangle', f: note(s, s.chord + deg), detune: detune + Math.random() * 3,
          cut: bright * 0.45, cut1: bright, q: 0.5, t, a: Math.min(0.9, len * 0.35), hold: len * 0.5, d: len + 1.4, g: k < 2 ? 0.026 : 0.032,
        });
      }
    });
  }

  function music(mode, sector) {
    if (mode && mode !== 'menu' && mode !== 'play' && mode !== 'boss') return;
    const s = { mode: mode || null, sector: Math.round(clamp(sector ?? wanted.sector, 0, MOODS.length - 1)) };
    if (s.mode === wanted.mode && s.sector === wanted.sector) return;
    wanted = s;
    if (ctx) startSong();
  }

  // ---------- Public ----------

  // Sound must never stop the game.
  function safe(f) { return (...a) => { try { f(...a); } catch (e) { /* silent game is better than a broken one */ } }; }

  window.Sound = {
    unlock: safe(unlock),
    play: safe(play),
    music: safe(music),
    intensity: safe(x => { const v = clamp(x); if (Math.abs(v - level) < 0.01) return; level = v; if (ctx) applyMix(); }),
    setVolume: safe((v = {}) => {
      if (v.sfx != null) volume.sfx = clamp(v.sfx);
      if (v.music != null) volume.music = clamp(v.music);
      if (!ctx) return;
      sfxBus.gain.setTargetAtTime(volume.sfx, ctx.currentTime, 0.03);
      musicBus.gain.setTargetAtTime(volume.music, ctx.currentTime, 0.03);
    }),
    suspend: safe(() => { if (ctx) { paused = true; const p = ctx.suspend(); if (p) p.catch(() => {}); } }),
    resume: safe(() => { if (ctx) { paused = false; wake(); } }),
  };
})();
