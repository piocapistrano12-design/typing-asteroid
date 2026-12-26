/* Typing Asteroid: every sound and all music, made live with Web Audio. */
(function () {
  'use strict';

  const MAX_VOICES = 24;
  const LOOKAHEAD = 0.25; // seconds of music scheduled ahead of the clock
  const TICK = 60; // ms

  const PENT_MAJOR = [0, 2, 4, 7, 9], PENT_MINOR = [0, 3, 5, 7, 10];
  // One mood per sector. `root` and `pent` give the effects their key. Everything else is the sector's song:
  // chords per bar ("Dm7,G7" = two in one bar), tunes as note.sixteenths ("-" rests), and patterns of 16 steps.
  // A2 is another ending for A (its last four bars). Bass: 0 root, 5 fifth, 8 octave. Arp: steps up the chord.
  const MOODS = [
    { // Sunny surf: steel pan, marimba, congas
      root: 48, pent: PENT_MAJOR, bpm: 104, swing: 0.08,
      lead: 'pan', alt: 'marimba', line: 'whistle', arp: 'marimba', pad: 'warm', bassVoice: 'roundBass',
      A: ['C6 Am7 Dm7 G7 Em7 Am7 Dm7,G7 C6', `G4.3 C5.3 E5.4 D5.2 C5.4 | A4.3 C5.3 E5.6 -.4 | F5.3 E5.3 D5.4 C5.2 D5.4 | B4.3 D5.3 G5.6 -.4
        | G5.3 E5.3 B4.4 D5.2 E5.4 | C5.3 E5.3 A5.6 G5.4 | F5.3 D5.3 A4.2 B4.3 D5.3 F5.2 | E5.6 C5.6 -.4`],
      A2: ['Em7 Am7 Dm7,G7 C6', 'B5.3 G5.3 E5.4 G5.2 B5.4 | C6.3 A5.3 E5.6 -.4 | D5.3 F5.3 A5.2 G5.3 F5.3 D5.2 | C5.6 G5.2 C6.4 -.4'],
      B: ['Fmaj7 G Em7 Am7 Fmaj7 Fm6 C G7', `A5.6 G5.2 F5.4 C5.4 | B4.4 D5.4 G5.6 -.2 | G5.6 E5.2 D5.4 B4.4 | C5.4 E5.4 A5.6 -.2
        | A5.3 C6.3 A5.2 G5.3 F5.3 E5.2 | Ab5.6 G5.2 F5.4 D5.4 | E5.3 G5.3 C6.6 -.4 | D5.3 E5.3 F5.4 B4.2 D5.4`],
      bass: '0..0..5.8..5..0.', roll: '..2.31..4.2.13..',
      kick: 'x.....x.x.......', snare: '....x.......x...', snareVoice: 'rim', hat: 'x.xxx.xxx.xxx.xx', hatVoice: 'shaker', extra: '..x..x....x..xx.', extraVoice: 'conga',
    },
    { // Desert twang: plucked strings, whistle, shaker, hoof beats
      root: 50, pent: PENT_MINOR, bpm: 94, swing: 0.14,
      lead: 'twang', alt: 'whistle', line: 'strings', arp: 'nylon', pad: 'warm', bassVoice: 'roundBass',
      A: ['Dm G Dm C F C G7 Dm', `D5.2 F5.2 A5.8 G5.2 F5.2 | G5.6 D5.2 B4.8 | D5.2 E5.2 F5.6 E5.2 D5.4 | E5.6 C5.2 G4.4 -.4
        | A4.2 C5.2 F5.6 G5.2 A5.4 | G5.6 E5.2 C5.8 | B4.3 D5.3 G5.6 F5.4 | D5.10 -.6`],
      A2: ['F C A7 Dm', 'C5.2 F5.2 A5.6 C6.2 A5.4 | G5.4 E5.4 G5.8 | E5.3 C#5.3 A4.4 C#5.2 E5.4 | D5.4 A4.4 D5.4 -.4'],
      B: ['Bb F C Dm Bb F Gm A7', `D6.6 C6.2 Bb5.8 | A5.4 C6.4 A5.6 -.2 | G5.6 A5.2 G5.4 E5.4 | F5.4 A5.4 D5.6 -.2
        | D6.3 Bb5.3 F5.2 Bb5.4 D6.4 | C6.6 A5.2 F5.8 | G5.4 Bb5.4 G5.4 D5.4 | E5.4 C#5.4 A4.4 -.4`],
      bass: '0..0....5..5..0.', roll: '0.2.1.3.2.4.3.1.',
      kick: 'x.......x.x.....', snare: '....x.......x..x', snareVoice: 'rim', hat: 'x.xxx.xxx.xxx.xx', hatVoice: 'shaker', extra: '..x.x.....x.x...', extraVoice: 'wood',
    },
    { // Neon noir: saw lead, driving bass, machine drums
      root: 45, pent: PENT_MINOR, bpm: 112, swing: 0,
      lead: 'saw', alt: 'glass', line: 'strings', arp: 'blip', pad: 'warm', bassVoice: 'synthBass',
      A: ['Am7 Fmaj7 Dm7 Em7 Am7 Fmaj7 Dm7,E7 Am', `E5.6 D5.2 C5.4 A4.4 | C5.6 A4.2 F4.4 A4.4 | D5.6 F5.2 A5.6 G5.2 | G5.4 E5.4 B4.6 -.2
        | E5.6 G5.2 A5.4 E5.4 | F5.6 E5.2 C5.4 A4.4 | D5.4 F5.4 E5.4 G#5.4 | A5.10 -.6`],
      A2: ['Am7 Fmaj7 Dm7,E7 Am', 'C6.6 B5.2 A5.4 E5.4 | A5.6 G5.2 F5.4 C5.4 | F5.3 A5.3 D5.2 G#5.4 B4.4 | C5.4 B4.4 A4.6 -.2'],
      B: ['Fmaj7 G Em7 Am7 Fmaj7 G Dm7 E7', `A5.3 C6.3 A5.2 F5.4 C5.4 | B4.4 D5.4 G5.8 | G5.3 B5.3 G5.2 E5.4 D5.4 | C5.4 E5.4 A5.6 -.2
        | C6.6 A5.2 F5.4 A5.4 | B5.6 G5.2 D5.8 | F5.4 A5.4 D6.6 C6.2 | B5.6 G#5.2 E5.4 -.4`],
      bass: '0.0.0.8.0.0.8.0.', roll: '0.12.3.10.2.31.2',
      kick: 'x...x...x...x...', snare: '....x.......x...', snareVoice: 'clap', hat: '..x...x...x...xx', hatVoice: 'hat', extra: '.......x......x.', extraVoice: 'rim',
    },
    { // Cold and epic: choir, glass bells, fast arpeggio, toms
      root: 52, pent: PENT_MINOR, bpm: 124, swing: 0,
      lead: 'glass', alt: 'strings', line: 'choir', arp: 'blip', pad: 'choir', bassVoice: 'synthBass',
      A: ['Em C G D Em C Am B7', `B4.4 E5.8 F#5.4 | G5.10 F#5.2 E5.4 | D5.4 G5.8 A5.4 | A5.8 F#5.8
        | G5.4 B5.8 A5.4 | G5.8 E5.4 G5.4 | A5.6 G5.2 E5.4 C5.4 | D#5.8 F#5.4 -.4`],
      A2: ['Em C D Em', 'E5.4 B5.8 D6.4 | C6.6 B5.2 G5.8 | A5.6 F#5.2 D5.4 F#5.4 | E5.12 -.4'],
      B: ['C D Bm Em Am Em C B7', `E6.6 D6.2 C6.4 G5.4 | D6.6 C6.2 A5.8 | B5.6 A5.2 F#5.4 D5.4 | E5.4 G5.4 B5.6 -.2
        | C6.6 B5.2 A5.4 E5.4 | B5.6 A5.2 G5.4 E5.4 | G5.4 E5.4 C6.6 B5.2 | B5.4 A5.4 F#5.4 D#5.4`],
      bass: '0..0..0.0..0..8.', roll: '0123432101234543',
      kick: 'x.....x...x.....', snare: '....x.......x...', snareVoice: 'snare', hat: 'x.x.x.x.x.x.x.x.', hatVoice: 'hat', extra: 'x..x..x.......xx', extraVoice: 'tom',
    },
  ];
  // The order of the 8-bar parts. '-' rests the tune for a while. Two rounds, then again.
  const FORM = ['A', 'A2', 'B', 'A2', '-', 'B', 'A', 'B', 'A2', '-'];
  const BOSS_DRUMS = { bass: '0.000.000.000.80', roll: '0102010301020403', kick: 'x...x...x...x.x.', snare: '....x.......x..x', snareVoice: 'snare', hat: 'x.x.x.x.x.x.x.xx', hatVoice: 'hat', extra: 'x..x..x...x..x..', extraVoice: 'tom' };

  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const pitch = n => PC[n[0]] + (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0);
  const KINDS = { '': [0, 4, 7], m: [0, 3, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11] };
  // "Dm7" -> its notes as numbers 0 to 11, root first.
  const chordOf = name => { const [, r, kind] = /^([A-G][#b]?)(.*)$/.exec(name); return KINDS[kind].map(x => (pitch(r) + x + 12) % 12); };
  const chordsOf = text => text.split(' ').map(bar => bar.split(',').map(chordOf));
  // A tune becomes a sparse list: tune[step] = [midi, sixteenths].
  const tuneOf = text => {
    const out = [];
    let at = 0;
    for (const x of text.replace(/\|/g, ' ').trim().split(/\s+/)) {
      const [n, len] = x.split('.');
      if (n !== '-') out[at] = [12 * (+n.slice(-1) + 1) + pitch(n), +len];
      at += +len;
    }
    return out;
  };
  for (const m of MOODS) {
    const [A, A2, B] = [m.A, m.A2, m.B].map(([c, t]) => ({ chords: chordsOf(c), tune: tuneOf(t) }));
    const second = { chords: [...A.chords.slice(0, 4), ...A2.chords], tune: A.tune.slice(0, 64) };
    A2.tune.forEach((n, i) => { second.tune[64 + i] = n; });
    m.parts = { A, A2: second, B, '-': { chords: A.chords, tune: [] } };
  }

  const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, Number.isFinite(+x) ? +x : lo));
  const hz = midi => 440 * Math.pow(2, (midi - 69) / 12);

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
    p.value = 0; // else the first sample can slip out at full volume: a click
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

  // ---------- Instruments: short buffers made once, so a note costs one source and one gain ----------

  const SR = 32000, TAU = Math.PI * 2;
  const buffers = {};

  // Fills a buffer from f(seconds, index) and scales its peak to 1.
  function render(sec, f, channels = 1) {
    const n = Math.floor(sec * SR), b = ctx.createBuffer(channels, n, SR);
    for (let ch = 0; ch < channels; ch++) {
      const d = b.getChannelData(ch), g = f(ch);
      let peak = 1e-6;
      for (let i = 0; i < n; i++) { d[i] = g(i / SR, i); peak = Math.max(peak, Math.abs(d[i])); }
      for (let i = 0; i < n; i++) d[i] /= peak;
    }
    return b;
  }
  const rnd = () => Math.random() * 2 - 1;
  // Struck things: partials as [ratio, loudness, seconds to fade], plus a little knock.
  const struck = (f, sec, parts, knock = 0) => ({ f, b: render(sec, () => t => {
    let x = knock * rnd() * Math.exp(-t / 0.004);
    for (const [r, a, d] of parts) x += a * Math.sin(TAU * f * r * t) * Math.exp(-t / d);
    return x;
  }) });
  // Plucked string (Karplus-Strong). bright 0..1.
  const plucked = (f, bright, keep) => {
    const n = Math.round(SR / f - 0.5), ring = new Float32Array(n);
    let low = 0;
    for (let i = 0; i < n; i++) { low += (rnd() - low) * bright; ring[i] = low; }
    const pickAt = Math.floor(n * 0.18), first = ring.map((x, i) => x - ring[(i + n - pickAt) % n]);
    ring.set(first);
    return { f: SR / (n + 0.5), b: render(2.6, () => (t, i) => {
      const k = i % n, x = ring[k];
      ring[k] = keep * (x + ring[(k + 1) % n]) / 2;
      return x;
    }) };
  };
  // Sustained sounds: 2 s of many close partials, all whole numbers of half hertz, so they loop with no seam.
  const sustained = (loud, width, top, channels = 1) => {
    const f = 300, sec = 2;
    return { f, loop: true, b: render(sec, () => {
      const osc = [];
      for (let n = 1; n * f < top; n++) for (let k = width ? -2 : 0; k <= (width ? 2 : 0); k++) {
        const hzs = Math.round((n * f + k * width * n) * sec) / sec, ph = Math.random() * TAU, w = TAU * hzs / SR;
        osc.push([Math.sin(ph) * loud(n, n * f) * Math.exp(-k * k / 3), Math.sin(ph - w) * loud(n, n * f) * Math.exp(-k * k / 3), 2 * Math.cos(w)]);
      }
      return () => { let x = 0; for (const o of osc) { x += o[0]; const y = o[2] * o[0] - o[1]; o[1] = o[0]; o[0] = y; } return x; };
    }, channels) };
  };
  const bump = (f, at, w) => Math.exp(-(((f - at) / w) ** 2));
  const drum = (sec, from, to, fall, fade, noise = 0) => ({ b: render(sec, () => t =>
    Math.sin(TAU * (to * t + (from - to) * fall * (1 - Math.exp(-t / fall)))) * Math.exp(-t / fade) * Math.min(1, t * 800) + noise * rnd() * Math.exp(-t / 0.006)) });
  // Bright noise: differences of random numbers have no low end.
  const fizz = (sec, env) => ({ b: render(sec, () => { let a = 0, b = 0; return t => { const x = rnd(), y = x - 2 * a + b; b = a; a = x; return y * env(t); }; }) });

  const MAKE = {
    pan: () => struck(440, 1.8, [[1, 1, 0.5], [2, 0.5, 0.3], [3.01, 0.2, 0.16], [4.1, 0.1, 0.08], [6.2, 0.04, 0.04]], 0.1),
    marimba: () => struck(440, 1.2, [[1, 1, 0.3], [3.93, 0.25, 0.07], [9.2, 0.08, 0.02]], 0.1),
    glass: () => struck(600, 2.8, [[1, 1, 1], [2, 0.3, 0.7], [2.76, 0.16, 0.3], [5.4, 0.07, 0.12]], 0.03),
    blip: () => struck(330, 0.6, [1, 2, 3, 4, 5, 6, 7, 8].map(n => [n, 1 / n, 0.3 / n + 0.03])),
    twang: () => plucked(330, 0.75, 0.9985),
    nylon: () => plucked(220, 0.35, 0.995),
    roundBass: () => struck(82.5, 2, [[1, 1, 0.8], [2, 0.55, 0.5], [3, 0.25, 0.25], [4, 0.12, 0.12], [5, 0.06, 0.08]], 0.03),
    synthBass: () => struck(82.5, 1.6, Array.from({ length: 14 }, (_, i) => [i + 1, 1 / (i + 1), 0.9 / (1 + i * 0.7)])),
    whistle: () => ({ f: 600, loop: true, b: render(1, () => t => Math.sin(TAU * 600 * t + 0.6 * Math.sin(TAU * 5 * t)) + 0.08 * Math.sin(TAU * 1200 * t)) }),
    saw: () => sustained(n => 1 / n, 0.7, 7000),
    strings: () => sustained((n, f) => (0.3 + bump(f, 500, 500)) / n ** 0.8, 1.6, 4500),
    warm: () => sustained(n => 1 / n ** 1.7, 1.3, 3000, 2),
    choir: () => sustained((n, f) => (0.1 + bump(f, 650, 260) + 0.6 * bump(f, 1150, 260) + 0.25 * bump(f, 2800, 400)) / n ** 0.5, 1.8, 3700, 2),
    kick: () => drum(0.35, 130, 48, 0.03, 0.09, 0.05),
    tom: () => drum(0.5, 150, 88, 0.05, 0.14, 0.05),
    conga: () => drum(0.25, 380, 290, 0.02, 0.06, 0.12),
    wood: () => struck(900, 0.15, [[1, 1, 0.018], [1.55, 0.6, 0.012]]),
    rim: () => struck(820, 0.12, [[1, 1, 0.012], [2.1, 0.7, 0.01]], 0.8),
    snare: () => { const d = fizz(0.25, t => Math.exp(-t / 0.05)), x = d.b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = x[i] * 0.6 + 0.5 * Math.sin(TAU * 185 * i / SR) * Math.exp(-i / SR / 0.05); return d; },
    clap: () => fizz(0.2, t => Math.exp(-(t % 0.011) / 0.004) * (t < 0.033 ? 0.7 : 0) + (t >= 0.033 ? Math.exp(-(t - 0.033) / 0.035) : 0)),
    hat: () => fizz(0.12, t => Math.exp(-t / 0.018)),
    shaker: () => fizz(0.12, t => Math.min(1, t / 0.018) * Math.exp(-t / 0.03)),
    crash: () => fizz(1.6, t => Math.min(1, t / 0.004) * Math.exp(-t / 0.4)),
  };

  // Plays an instrument. o: f (left out for drums), t, a, hold, d, g, cut, cut1, rate (drums only)
  function tone(out, name, o) {
    const v = buffers[name] || (buffers[name] = MAKE[name]()), s = ctx.createBufferSource();
    s.buffer = v.b;
    s.loop = !!v.loop;
    s.playbackRate.value = o.f ? o.f / v.f : o.rate || 1;
    s.start(o.t, v.loop ? Math.random() * 0.9 : 0);
    shape(s, o.cut ? [filter(o)] : [], out, o);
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
  const penta = (i, base = 0) => { const m = mood(), p = wanted.mode === 'boss' ? PENT_MINOR : m.pent; return hz(m.root + base + 12 * Math.floor(i / 5) + p[i % 5]); };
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
    // The ones below play during a game, over major and minor chords, so they use no thirds.
    gold(o) {
      const v = newVoice(o.pan, 0.35);
      [31, 36, 43, 48, 50, 55].forEach((n, i) => {
        v.osc({ type: 'triangle', f: root(n), t: i * 0.045, d: 0.32 + i * 0.05, a: 0.002, g: 0.13 });
        v.osc({ f: root(n) * 2.76, t: i * 0.045, d: 0.12, a: 0.001, g: 0.045 });
      });
      v.hiss({ ft: 'highpass', cut: 7000, t: 0.05, a: 0.1, d: 0.55, g: 0.07 });
    },
    bomb(o) {
      const v = newVoice(o.pan, 0.5);
      v.hiss({ ft: 'highpass', cut: 1800, d: 0.09, g: 0.3, a: 0.001 });
      [0, 0.11, 0.2, 0.33, 0.5].forEach((t, i) => {
        v.osc({ f: 170 - i * 18, f1: 28, t, d: i ? 0.55 : 1.9, g: i ? 0.3 : 0.75, a: 0.003 });
        v.hiss({ cut: 5200 - i * 700, cut1: 80, t, d: i ? 0.6 : 1.7, g: i ? 0.28 : 0.5, a: 0.002 });
      });
      for (let i = 0; i < 6; i++) v.hiss({ ft: 'bandpass', cut: 600 + Math.random() * 2200, q: 5, t: 0.4 + Math.random(), d: 0.09, g: 0.12, a: 0.002 });
      duck(0.25, 0.9);
    },
    crack(o) {
      const v = newVoice(o.pan, 0.2), k = 0.94 + Math.random() * 0.12;
      [0, 0.055, 0.13].forEach((t, i) => {
        [410, 1093, 1721, 2650].forEach((f, j) => v.osc({ type: j ? 'square' : 'triangle', f: f * k * (1 - i * 0.12), t, d: 0.2 - j * 0.03, a: 0.001, g: j ? 0.05 : 0.16 }));
        v.hiss({ ft: 'bandpass', cut: 3400 - i * 700, q: 1, t, d: 0.07, a: 0.001, g: 0.28 });
      });
      v.osc({ f: 160, f1: 60, d: 0.2, a: 0.002, g: 0.35 });
    },
    split(o) {
      const v = newVoice(o.pan, 0.2);
      v.hiss({ ft: 'highpass', cut: 1500, d: 0.05, a: 0.001, g: 0.35 });
      v.osc({ f: 230, f1: 62, d: 0.24, a: 0.002, g: 0.5 });
      v.hiss({ cut: 2300, cut1: 180, t: 0.03, d: 0.3, a: 0.002, g: 0.35 });
      v.osc({ f: 180, f1: 75, t: 0.12, d: 0.2, a: 0.002, g: 0.3 });
      v.hiss({ ft: 'bandpass', cut: 900, q: 3, t: 0.12, d: 0.14, a: 0.002, g: 0.3 });
    },
    crate(o) {
      const v = newVoice(o.pan, 0.2);
      v.osc({ f: 260, f1: 520, d: 0.08, a: 0.002, g: 0.25 });
      [19, 24, 31].forEach((n, i) => v.osc({ type: 'triangle', f: root(n), t: 0.04 + i * 0.07, d: i === 2 ? 0.4 : 0.13, a: 0.003, g: 0.2 }));
      v.osc({ f: root(43), t: 0.18, d: 0.3, g: 0.07 });
    },
    freeze(o) {
      const v = newVoice(o.pan, 0.5);
      v.hiss({ ft: 'bandpass', cut: 9000, cut1: 900, q: 1.5, d: 1.1, a: 0.04, g: 0.3 });
      [55, 50, 48, 43, 38, 36].forEach((n, i) => v.osc({ f: root(n), t: i * 0.07, d: 0.6, a: 0.002, g: 0.09 }));
      v.osc({ type: 'triangle', f: 1900, f1: 420, d: 0.8, a: 0.02, g: 0.09 });
      for (let i = 0; i < 5; i++) v.hiss({ ft: 'highpass', cut: 5000, t: 0.35 + Math.random() * 0.5, d: 0.025, a: 0.001, g: 0.12 });
    },
    heal(o) {
      const v = newVoice(o.pan, 0.4);
      [0, 7, 12, 19, 24].forEach((n, i) => v.osc({ type: 'triangle', f: root(n + 12), t: i * 0.09, a: 0.08, d: 0.75, g: 0.14 }));
      v.osc({ type: 'sawtooth', f: root(0), f1: root(12), cut: 300, cut1: 1600, a: 0.25, d: 0.95, g: 0.1 });
      v.osc({ f: root(36), t: 0.4, a: 0.05, d: 0.7, g: 0.06 });
    },
    record() {
      const v = newVoice(0, 0.4);
      // "Ta ta ta taaa", then a sparkle on top.
      [[7, 12, 16, 0, 0.12], [7, 12, 16, 0.14, 0.12], [9, 14, 17, 0.28, 0.2], [12, 16, 19, 0.52, 1.5]].forEach(([a, b, c, t, d], i) => [a, b, c, a - 12].forEach((n, j) =>
        v.osc({ type: 'sawtooth', f: root(n + 12), detune: j * 4, cut: 900, cut1: i === 3 ? 1300 : 2600, t, a: 0.015, hold: d * 0.4, d, g: 0.1 })));
      chimes(v, [24, 28, 31, 36, 40, 43, 48], 0.07, { t: 0.6, d: 0.35, g: 0.1 });
      v.osc({ f: root(0), t: 0.52, d: 1, g: 0.3 });
      v.hiss({ ft: 'highpass', cut: 5500, t: 0.52, d: 1.1, g: 0.07 });
      duck(0.25, 1.6);
    },
    badge() {
      const v = newVoice(0, 0.35);
      chimes(v, [19, 24, 28, 36], 0.065, { d: 0.25, g: 0.16 });
      v.hiss({ ft: 'highpass', cut: 6500, t: 0.19, d: 0.35, g: 0.06 });
    },
    thunder(o) {
      const v = newVoice(o.pan, 0.5);
      v.hiss({ cut: 300, cut1: 70, a: 0.25, d: 4, g: 0.35 });
      for (let i = 0; i < 5; i++) v.hiss({ cut: 260 - i * 25, cut1: 60, t: 0.2 + i * 0.5 + Math.random() * 0.3, a: 0.1, d: 1.1, g: 0.3 - i * 0.04 });
      v.osc({ f: 52, f1: 32, a: 0.3, d: 3, g: 0.2 });
    },
    combo(o) {
      const k = Math.floor(clamp(o.i, 1, 4)) - 1, up = [0, 5, 7, 12][k], v = newVoice(0, 0.3);
      [12, 19, 24].forEach((n, j) => {
        v.osc({ type: 'sawtooth', f: root(n + up), detune: j * 7, cut: 1200 + k * 500, cut1: 3200 + k * 700, d: 0.3 + k * 0.07, a: 0.004, g: 0.12 });
        v.osc({ type: 'triangle', f: root(n + up + 12), t: 0.05 + j * 0.04, d: 0.3, g: 0.09 });
      });
      v.osc({ f: root(up - 12), d: 0.25, g: 0.3 });
      if (k > 1) v.hiss({ ft: 'highpass', cut: 5500, d: 0.4, g: 0.08 });
    },
    shield(o) {
      const v = newVoice(o.pan, 0.35);
      [-12, -5, 0].forEach((n, i) => v.osc({ type: 'sawtooth', f: root(n), detune: i * 9, cut: 180, cut1: 1300, a: 0.3, d: 0.7, g: 0.16 }));
      v.osc({ f: 180, f1: 700, t: 0.36, d: 0.14, a: 0.003, g: 0.4 });
      v.osc({ type: 'triangle', f: root(24), t: 0.4, d: 0.5, g: 0.1 });
    },
    shieldBreak(o) {
      const v = newVoice(o.pan, 0.4);
      v.osc({ type: 'sawtooth', f: root(12), f1: root(-12), cut: 2600, cut1: 250, d: 0.45, a: 0.003, g: 0.2 });
      v.osc({ f: 210, f1: 45, d: 0.45, a: 0.002, g: 0.55 });
      v.hiss({ ft: 'highpass', cut: 2600, d: 0.22, a: 0.001, g: 0.28 });
      for (let i = 0; i < 9; i++) v.osc({ f: 1800 + Math.random() * 3200, t: 0.03 + Math.random() * 0.4, d: 0.16, a: 0.001, g: 0.07 });
      duck(0.5, 0.35);
    },
    slowmo() {
      const v = newVoice(0, 0.3);
      v.hiss({ ft: 'bandpass', cut: 3800, cut1: 160, q: 1.4, d: 1, a: 0.06, g: 0.5 });
      v.osc({ type: 'sawtooth', f: 520, f1: 55, cut: 2000, cut1: 160, d: 1, a: 0.03, g: 0.2 });
      v.osc({ f: 300, f1: 42, d: 1.1, a: 0.03, g: 0.3 });
    },
    count(o) {
      const go = clamp(o.i, 0, 3) < 1, v = newVoice(0, go ? 0.3 : 0.12);
      (go ? [24, 31, 36] : [24]).forEach(n => {
        v.osc({ type: 'triangle', f: root(n), d: go ? 0.6 : 0.16, a: 0.003, hold: go ? 0.12 : 0.05, g: go ? 0.16 : 0.24 });
        v.osc({ f: root(n + 12), d: go ? 0.35 : 0.1, g: 0.06 });
      });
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
    const m = mood(), boss = wanted.mode === 'boss', bpm = m.bpm * (boss ? 1.12 : wanted.mode === 'menu' ? 0.78 : 1);
    // A soft echo in time with the song.
    const echo = ctx.createDelay(1.5), back = ctx.createGain();
    echo.delayTime.value = 45 / bpm; // three quarters of a beat
    back.gain.value = 0.28;
    echo.connect(back).connect(echo);
    back.connect(out);
    const s = { mode: wanted.mode, m, beat: boss ? { ...m, ...BOSS_DRUMS } : m, dur: 15 / bpm, out, wet, room, echo, back, pans: [], layer: {}, step: 0, next: t + 0.12, dead: 0 };
    // Making instruments takes a few ms each, so tick() makes one at a time before the first note.
    s.todo = [m.lead, m.alt, m.line, m.arp, m.pad, m.bassVoice, s.beat.snareVoice, s.beat.hatVoice, s.beat.extraVoice, 'kick', 'conga', 'tom', 'crash'].filter(k => !buffers[k]);
    for (const k of ['pad', 'bass', 'arp', 'perc', 'lead', 'line']) {
      const g = ctx.createGain();
      g.gain.value = mix(s)[k];
      const side = { arp: -0.3, line: 0.3 }[k];
      if (side && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = side; g.connect(p).connect(out); s.pans.push(p); } else g.connect(out);
      if (k !== 'bass' && k !== 'perc') g.connect(wet);
      if (k === 'lead') g.connect(echo);
      s.layer[k] = g;
    }
    songs.push(s);
  }

  // Loudness of each layer for a mode and the current intensity.
  function mix(s) {
    if (s.mode === 'menu') return { pad: 1, bass: 0.7, arp: 0.5, perc: 0, lead: 0.7, line: 0 };
    const x = level;
    if (s.mode === 'boss') return { pad: 0.8, bass: 1.1, arp: 0.6 + x * 0.4, perc: 0.7 + x * 0.3, lead: 0.7 + x * 0.3, line: clamp((x - 0.4) * 2) };
    // 0: pads and bass. Then drums, arpeggio and tune fade in, and last the second voice.
    return { pad: 1 - x * 0.2, bass: 0.8 + x * 0.2, arp: clamp((x - 0.05) * 1.6), perc: clamp((x - 0.1) * 1.8), lead: clamp((x - 0.05) * 2), line: clamp((x - 0.4) * 2.5) };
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
      [s.out, s.wet, s.room, s.echo, s.back, ...s.pans, ...Object.values(s.layer)].forEach(n => n.disconnect());
      return false;
    });
    const s = songs[songs.length - 1];
    if (!s || s.dead) return;
    if (s.todo.length) { const k = s.todo.pop(); buffers[k] = buffers[k] || MAKE[k](); return; }
    if (s.next < now) s.next = now + 0.05; // timer was held back: carry on from here, never catch up in a burst
    while (s.next < now + LOOKAHEAD) {
      step(s, s.next + (s.step % 2 ? s.m.swing * s.dur : 0), s.dur);
      s.next += s.dur;
      s.step++;
    }
  }

  // The boss of the sunny sector plays the same tune in minor: E and A go flat, and B under an E chord.
  const darker = (s, midi) => s.mode !== 'boss' || s.m.root !== 48 ? midi : midi - ({ 4: 1, 9: 1, 11: s.eChord ? 1 : 0 }[midi % 12] || 0);
  // The note with this pitch (0 to 11) at or above `low`.
  const above = (low, pc) => low + ((pc - low) % 12 + 12) % 12;

  // One sixteenth note of music at time t.
  function step(s, t, dur) {
    const menu = s.mode === 'menu', boss = s.mode === 'boss', i = s.step % 16, bar = Math.floor(s.step / 16), b = bar % 8;
    const L = s.layer, m = s.m, beat = s.beat, x = level, on = mix(s), human = g => g * (0.88 + Math.random() * 0.24);
    if (i === 0 && b === 0) { s.name = FORM[Math.floor(bar / 8) % FORM.length]; s.part = m.parts[s.name]; }
    const now = s.part.chords[b], c = now[i < 8 ? 0 : now.length - 1];
    if (c !== s.raw || i === 0) {
      s.raw = c;
      s.eChord = c[0] === 4;
      s.chord = c.map(n => darker(s, n + 12) % 12);
      pads(s, t, dur * 16 / now.length);
    }

    // Bass. Only the first beat of each half when the music is quiet.
    const deg = beat.bass[i], calm = menu || (!boss && x < 0.12);
    if (calm ? i % 8 === 0 : deg !== '.') {
      let n = 1;
      while (i + n < 16 && beat.bass[i + n] === '.' && !calm) n++;
      const low = above(m.root > 48 ? 34 : 33, s.chord[0]), d = dur * (calm ? 7.5 : Math.min(n, 4) * 0.92);
      const midi = low + (calm || deg === '0' ? 0 : deg === '5' ? 7 : 12);
      tone(L.bass, m.bassVoice, { f: hz(midi), t, a: 0.006, hold: d * 0.7, d: d + 0.06, g: human(0.17), cut: m.bassVoice === 'synthBass' ? 500 + x * 500 : 0 });
    }

    // Arpeggio: numbers climb the chord. Every other note when the music is calm.
    const r = beat.roll[i];
    if (on.arp > 0.03 && r !== '.' && !((menu || (!boss && x < 0.35)) && i % 2)) {
      const k = +r, c1 = s.chord, midi = above(boss ? 52 : 60, c1[k % c1.length]) + 12 * Math.floor(k / c1.length);
      tone(L.arp, m.arp, { f: hz(midi), t, a: 0.003, hold: 0.12, d: 0.45, g: human(i % 4 ? 0.085 : 0.11), cut: m.arp === 'blip' ? 1100 + x * 900 : 0 });
    }

    // The tune.
    const n = s.part.tune[b * 16 + i];
    if (n && on.lead > 0.02) {
      const midi = darker(s, n[0]) - (boss ? 12 : 0), len = n[1] * dur, sung = SUNG.has(leadVoice(s));
      const voice = leadVoice(s), g = LEAD_GAIN[voice] * (i % 4 ? 0.88 : 1) * (boss ? 1.25 : 1);
      tone(L.lead, voice, { f: hz(midi), t, a: sung ? 0.035 : 0.002, hold: len * (sung ? 0.75 : 0.9), d: len + (sung ? 0.12 : 0.35), g, cut: { saw: 2600, twang: 3000 }[voice], cut1: 1100 });
    }

    // Second voice: long chord notes that move by the smallest step.
    if (i % 8 === 4 && on.line > 0.02) {
      const last = s.lineAt || 60;
      const near = s.chord.map(pc => above(54, pc)).filter(y => y !== last).sort((p, q) => Math.abs(p - last) - Math.abs(q - last));
      s.lineAt = near[0];
      tone(L.line, m.line, { f: hz(near[0]), t, a: 0.12, hold: dur * 5, d: dur * 9, g: LEAD_GAIN[m.line] * 0.7 });
    }

    if (on.perc < 0.03) return;
    const fill = b % 4 === 3 && i > 11 && (boss || x > 0.5);
    if (beat.kick[i] === 'x' && (boss || x > 0.45 || i % 8 === 0)) tone(L.perc, 'kick', { t, a: 0.001, hold: 0.25, d: 0.34, g: 0.2 });
    if (beat.snare[i] === 'x' && (boss || x > 0.25)) tone(L.perc, beat.snareVoice, { t, a: 0.001, hold: 0.1, d: 0.2, g: human(0.1) });
    if (beat.hat[i] === 'x' && (i % 2 === 0 || boss || x > 0.55)) tone(L.perc, beat.hatVoice, { t, a: 0.001, hold: 0.06, d: 0.12, g: human(i % 4 ? 0.035 : 0.055) });
    if (beat.extra[i] === 'x' && !fill && (boss || x > 0.4)) tone(L.perc, beat.extraVoice, { t, a: 0.001, hold: 0.15, d: 0.3, g: human(0.085) });
    if (fill) tone(L.perc, m.root === 48 ? 'conga' : 'tom', { t, rate: [1.5, 1.3, 1.12, 1][i - 12], a: 0.001, hold: 0.2, d: 0.4, g: human(0.11) });
    if (s.step && b === 0 && i === 0 && (boss || x > 0.6)) tone(L.perc, 'crash', { t, a: 0.002, hold: 0.8, d: 1.5, g: 0.06 });
  }

  // Loudness of the voices that sing, because each buffer has another ring to it.
  const LEAD_GAIN = { pan: 0.17, marimba: 0.2, whistle: 0.09, twang: 0.34, strings: 0.14, saw: 0.13, glass: 0.15, choir: 0.12 };
  const SUNG = new Set(['whistle', 'strings', 'saw', 'choir']);
  const leadVoice = s => (s.name === 'B' ? s.m.alt : s.m.lead);

  // Four notes in one fixed range, so chords change by small steps.
  function pads(s, t, len) {
    [...s.chord, s.chord[0]].slice(0, 4).forEach((pc, k) => tone(s.layer.pad, s.m.pad, {
      f: hz(above(k === 3 && s.chord.length === 3 ? 65 : 53, pc)), t, a: Math.min(0.5, len * 0.25), hold: len * 0.7, d: len + 0.9, g: 0.05,
    }));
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
