'use strict';
{
/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const STAR = '<svg viewBox="0 0 24 24" class="CLS"><path d="M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7.1L12 17.7l-6.3 3.5L7 14.1 1.8 9.2l7.1-.9z"/></svg>';
const stars = n => [1, 2, 3].map(i => STAR.replace('CLS', i <= n ? 'on' : '')).join('');
const S = Content.sectors, SHIELD = 5, FONT = '"HyperMono",Consolas,Menlo,monospace';
for (const s of S) for (const L of s.levels) L.count = Math.round(L.count * 1.35);
for (const [s, l] of [[0, 6], [0, 7], [1, 4]]) S[s].levels[l].count = Math.round(S[s].levels[l].count * 1.4); // single letters go by fast // long levels, about 1 to 3 minutes each
const app = $('app'), stage = $('stage'), cv = $('cv'), ctx = cv.getContext('2d', { alpha: false });
const touch = matchMedia('(hover:none) and (pointer:coarse)').matches;

/* ---------- saved progress: this browser, plus the player's private cloud copy when signed in ---------- */
const KEY = 'typing-asteroid-1';
const blank = () => ({ levels: {}, keys: {}, fails: {}, badges: {}, hist: [], seen: {}, tot: { chars: 0, miss: 0, ms: 0, rocks: 0, games: 0 }, endless: { score: 0, stage: 0, killed: 0 }, daily: { day: '', score: 0, streak: 0 }, skin: 'classic', own: '' });
let save = { epoch: 0, ...blank(), set: { sfx: 80, music: 45, keys: true, calm: matchMedia('(prefers-reduced-motion:reduce)').matches } };
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o) { for (const k in o) if (o[k] == null) delete o[k]; save = { ...save, ...o, set: { ...save.set, ...o.set } }; } } catch {}
let cloud = null, cloudBusy = false, cloudDirty = false;
function store() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {}
  cloudDirty = true; pushCloud();
}
async function pushCloud() {
  if (!cloud || cloudBusy || !cloudDirty) return;
  cloudBusy = true; cloudDirty = false;
  const { set, ...rest } = save;
  try { await cloud.set({ json: JSON.stringify(rest) }); } catch {}
  cloudBusy = false;
  if (cloudDirty) pushCloud();
}
function merge(o) { // a newer erase wins, otherwise the best of both copies is kept
  if (!o || !o.levels || o.epoch < save.epoch) return;
  o = { ...blank(), ...o };
  if (o.epoch > save.epoch) { save = { ...o, set: save.set }; return; }
  for (const k in o.levels) {
    const a = save.levels[k], b = o.levels[k];
    save.levels[k] = a ? { stars: Math.max(a.stars, b.stars), score: Math.max(a.score, b.score), wpm: Math.max(a.wpm, b.wpm) } : b;
  }
  for (const k in o.keys) if (!save.keys[k]) save.keys[k] = o.keys[k];
  save.badges = { ...o.badges, ...save.badges }; save.seen = { ...o.seen, ...save.seen };
  if (o.tot.chars > save.tot.chars) save.tot = o.tot;
  if (o.hist.length > save.hist.length) save.hist = o.hist;
  for (const k in save.endless) save.endless[k] = Math.max(save.endless[k], o.endless[k]);
  const a = save.daily, b = o.daily;
  if (b.day > a.day) save.daily = b; else if (b.day === a.day) { a.score = Math.max(a.score, b.score); a.streak = Math.max(a.streak, b.streak); }
  if (save.skin === 'classic') save.skin = o.skin;
  if (!save.own) save.own = o.own;
}
(async () => {
  try {
    if (!window.claude?.use) return;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    const id = db && user && await user.id();
    if (!id) return;
    const ref = db.doc('data/users/' + id + '/progress'), snap = await ref.get();
    if (snap.exists) merge(JSON.parse(snap.data().json));
    cloud = ref; store();
    if (screen === 'menu') { if (!picked) pickLatest(); renderMenu(); }
  } catch {}
})();

const done = (s, l) => save.levels[s + '-' + l];
const open = (s, l) => l ? !!done(s, l - 1) : !s || !!done(s - 1, 9);

/* ---------- state ---------- */
let screen = 'menu', sector = 0, level = 0, picked = false;
let W = 800, H = 600, dpr = 1, ground = 500, cx = 400, cy = 540, cs = 1;
let rocks = [], target = null, run = null, cardKeys = {}, scene = 0;
let time = 0, last = 0, aim = 0, aimTo = 0, recoil = 0, ramp = 1, hintT = 0, caps = false, shiftTap = false, tempo = 1, veil = 0, veilTo = 0;

/* ---------- layout ---------- */
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  const oldG = ground, oldW = W;
  W = w; H = h; dpr = Math.min(sharp, window.devicePixelRatio || 1);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  place();
  for (const r of rocks) { r.y *= ground / oldG; r.x0 *= W / oldW; }
}
function place() {
  const menu = screen === 'menu';
  // on the menu the dock covers the bottom, so the ground sits right above it
  ground = Art.groundY(W, H, scene);
  cs = clamp(Math.min(H / 560, W / 420), .55, 1.35);
  cx = W / 2; cy = ground + (H - ground) * .45;
  if (menu) {
    const dock = document.querySelector('.dock').offsetHeight + 54; headY = document.querySelector('.head').offsetHeight;
    sceneH = Math.max(360, H - dock + 70); ground = Art.groundY(W, sceneH, scene);
    cx = W * (W > 820 ? .7 : .72); cy = ground + (sceneH - ground) * .3;
    cs = clamp(Math.min(sceneH / 560, W / 520), .5, 1.3);
  } else sceneH = H;
}
let cardAt = -1e4, headFree = 0;
let sharp = 2, slowMs = 0, slowN = 0, before = null, settled = false; // picture sharpness, lowered on slow computers only while that makes the game faster
let sceneH = 600, headY = 200;
new ResizeObserver(resize).observe(stage);

function theme(s) {
  scene = s;
  const p = Art.palette[s];
  for (const k of ['sky', 'ink', 'accent', 'plasma']) document.documentElement.style.setProperty('--' + k, p[k]);
}
function show(name) {
  screen = name; app.dataset.screen = name;
  document.activeElement?.blur();
  $('deck').classList.toggle('off', !touch && !save.set.keys);
  resize(); place();
}

/* ---------- rocks ---------- */
const KINDS = [['small', 'big'], ['small', 'big', 'iron'], ['big', 'iron', 'ice'], ['ice', 'iron', 'big']];
const fontSize = r => (r.boss ? clamp(W / 24, 20, 34) : clamp(W / 34, 21, 29)) * (save.set.big ? 1.25 : 1);
function labelWidth(r) { return r.text.length * fontSize(r) * .62 + 26; }

function spawn(text, opt = {}) {
  const kinds = KINDS[scene], kind = opt.kind || kinds[Math.random() * kinds.length | 0];
  const base = clamp(Math.min(W, H) / 640, .62, 1.15);
  const r = {
    text, typed: 0, boss: null, angle: Math.random() * 6, spin: (Math.random() - .5) * .7, flash: 0, dying: false, clean: true,
    r: (26 + Math.min(text.length, 12) * 2.2 + Math.random() * 6) * base, y: 0, x: 0, x0: 0, seed: Math.random(), hurt: 0, ...opt
  };
  if (r.boss) r.r = clamp(Math.min(W * .24, H * .17), 60, 150);
  r.sprite = Art.makeRock(Math.random() * 1e6 | 0, scene, kind);
  const half = Math.min(W / 2 - 8, Math.max(labelWidth(r) / 2, r.r) + 8);
  let best = -1e9;
  for (let i = 0; i < 14; i++) { // the emptiest column wins
    const x = half + Math.random() * (W - 2 * half);
    let room = 0;
    for (const o of rocks) if (!o.dying) {
      const gap = Math.abs(o.x - x) - (labelWidth(o) + labelWidth(r)) / 2, near = clamp(1 - o.y / (ground * .8), 0, 1);
      room += Math.min(gap, 40) * near;
    }
    if (room > best + 1) { best = room; r.x0 = x; }
  }
  if (r.boss) r.x0 = W / 2;
  if (opt.x0) r.x0 = opt.x0;
  if (kind === 'comet') r.r *= .75;
  if (kind === 'crate') { r.r = 34 * base; r.angle = 0; r.spin = 0; }
  if (kind === 'gold') r.r *= .9;
  r.x = r.x0; if (!opt.y) r.y = -r.r;
  rocks.push(r);
  return r;
}

/* ---------- a run: campaign level, endless, daily mission or practice ---------- */
const speedOf = wpm => wpm * 5 / 60;
const free = r => !r.dying && !r.hold; // can be typed right now
const lowest = () => rocks.filter(free).sort((a, b) => b.y - a.y)[0];
const pan = x => x / W * 2 - 1;
const HOME_WPM = () => clamp(Math.max(12, ...(save.hist.length ? save.hist.slice(-12).map(h => h[1]) : Object.values(save.levels).map(l => l.wpm || 0))), 12, 120);

// where each special asteroid first shows up: [difficulty, level]
const SPECIAL = {
  crate: { at: [0, 2], name: 'Supply crate', text: 'Type it to get help: a shield, a freeze, a full Nova or double points.' },
  gold: { at: [0, 5], name: 'Golden asteroid', text: 'Falls faster. Worth five times the points, and it repairs one shield.' },
  bomb: { at: [0, 7], name: 'Bomb asteroid', text: 'Blow it up and it takes nearby asteroids with it.' },
  split: { at: [1, 1], name: 'Twin asteroid', text: 'Breaks into two small ones when you hit it.' },
  comet: { at: [1, 5], name: 'Comet', text: 'A short word, but very fast.' },
  armor: { at: [2, 1], name: 'Armoured asteroid', text: 'Needs two words: one for the plates, one for the rock.' }
};
const newHere = (s, l) => Object.keys(SPECIAL).find(k => SPECIAL[k].at[0] === s && SPECIAL[k].at[1] === l);
const allowed = (s, l) => Object.keys(SPECIAL).filter(k => { const [a, b] = SPECIAL[k].at; return s > a || s === a && l >= b; });

const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const dayNo = s => Math.round(Date.UTC(...s.split('-').map((n, i) => i === 1 ? n - 1 : +n)) / 864e5);
function seeded(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

let jobs = []; // small timed events inside a run
const later = (t, f) => jobs.push({ t, f });
let retry = null; // starts the same run again

function begin(o) {
  run = {
    ease: 1, made: 0, killed: 0, shield: SHIELD, score: 0, combo: 0, best: 0, hits: 0, misses: 0, active: 0, lastKey: 0, rng: Math.random,
    wait: .5, recent: [], nova: 0, slow: 0, twice: 0, trouble: {}, phase: 'rocks', end: 0, crate: 14, specials: [], shown: {}, stage: 0, ...o
  };
  run.total = run.L.count;
  rocks = []; jobs = []; target = null; ramp = 0; tempo = 1; veil = veilTo = 0; FX.clear();
  theme(run.scene); show('play');
  hud(); setNova(0); coach(); $('hint').classList.remove('on');
  Sound.music('play', scene); Sound.intensity?.(run.heat || 0);
}
function start() {
  const id = sector + '-' + level, L = S[sector].levels[level];
  retry = start;
  // after failed tries the level eases off a little, so nobody stays stuck
  begin({
    mode: 'campaign', id, L, scene: sector, specials: allowed(sector, level), debut: newHere(sector, level), heat: .25 + level * .07,
    ease: 1 - Math.min(.3, .07 * Math.max(0, (save.fails[id] || 0) - 1)),
    pick: o => Content.next(sector, level, { ...o, progress: run.made / L.count })
  });
}
// all 40 levels in one line, used to choose words that fit a speed
const LINE = S.flatMap((s, i) => s.levels.map((L, l) => ({ s: i, l, wpm: L.wpm })));
const wordsFor = (wpm, o) => {
  const fit = LINE.filter(x => x.wpm <= wpm * 1.05 && x.wpm >= wpm * .45), x = fit[o.rng() * fit.length | 0] || LINE[0];
  return Content.next(x.s, x.l, { ...o, progress: o.rng() });
};
function endless() {
  retry = endless;
  const from = clamp(HOME_WPM() * .5, 9, 45); // starts near the player's own speed, so nobody waits for the fun
  begin({ mode: 'endless', from, scene: clamp(Math.floor(from / 12), 0, 3), L: { name: 'Endless', count: Infinity }, specials: Object.keys(SPECIAL), pick: o => wordsFor(run.L.wpm, o) });
  nextStage();
}
function nextStage() {
  const n = ++run.stage, wpm = run.from + (n - 1) * 4;
  run.next = run.killed + 12;
  Object.assign(run.L, { wpm, fall: Math.max(8.5, 21 - wpm * .17), max: Math.min(7, 2 + Math.floor(wpm / 14)) });
  Sound.intensity?.(clamp(.2 + n * .08, 0, 1));
  hud();
  if (n > 1) { hint('Stage ' + n + '. Faster now!', 2.2); Sound.play('combo', { i: 1 + n % 4 }); }
}
function daily() {
  retry = daily;
  const d = today(), rng = seeded(dayNo(d) * 7919), list = [], N = 50;
  for (let i = 0; i < N; i++) list.push(wordsFor(10 + i / N * 34, { rng, weak: {}, recent: list.slice(-14).reverse(), avoid: new Set(list.slice(-3).map(t => t[0].toLowerCase())) }));
  begin({
    mode: 'daily', day: d, rng, scene: dayNo(d) % 4, L: { name: 'Daily mission', count: N, max: 4, fall: 16, wpm: 14 }, heat: .5, specials: ['gold', 'bomb', 'crate', 'split'],
    pick: o => { // same words for everyone today, in the same order unless two would start alike
      const i = Math.max(0, list.findIndex(t => !o.avoid.has(t[0].toLowerCase())));
      run.L.wpm = 12 + run.made / N * 26; run.L.fall = 18 - run.made / N * 5;
      return list.splice(i, 1)[0] || Content.minion(1, o);
    }
  });
}
function practice(opt) {
  retry = () => practice(opt);
  const own = opt.words?.slice(), wpm = clamp(HOME_WPM() * .8, 8, 70);
  let bag = [];
  begin({
    mode: 'practice', safe: true, scene: opt.scene ?? sector, heat: .3, L: { name: opt.name, count: own ? clamp(own.length, 12, 60) : 30, wpm, fall: 22, max: 3 },
    pick: o => {
      if (!own) return Content.practice({ ...o, keys: opt.keys, progress: run.made / run.L.count });
      if (!bag.length) bag = own.slice().sort(() => Math.random() - .5);
      return bag.splice(Math.max(0, bag.findIndex(t => !o.avoid.has(t[0].toLowerCase()))), 1)[0];
    }
  });
}

function weakKeys() {
  const o = {};
  for (const k in save.keys) { const [h, m] = save.keys[k]; if (m && h + m > 5) o[k] = clamp(m / (h + m) * 4, 0, 1); }
  return o;
}
const ask = () => ({ avoid: new Set(rocks.filter(r => !r.dying).map(r => r.text[0].toLowerCase())), recent: run.recent, weak: weakKeys(), rng: run.rng });
const remember = t => { run.recent = [t, ...run.recent].slice(0, 14); return t; };

function wave() {
  const L = run.L, text = remember(run.pick(ask()));
  let kind = null;
  if (run.debut && run.debut !== 'crate' && !run.shown[run.debut] && run.made >= L.count * .15) kind = run.debut;
  else if (run.made > 2 && run.rng() < .17) { const list = run.specials.filter(k => k !== 'crate'); kind = list[run.rng() * list.length | 0]; }
  if (kind === 'comet' && text.length > 6) kind = null;
  const o = { fall: L.fall };
  if (kind) { run.shown[kind] = 1; o.kind = kind; }
  if (kind === 'gold') o.fall *= .8;
  if (kind === 'comet') o.fall *= .52;
  if (kind === 'armor') { o.more = [remember(run.pick(ask()))]; o.fall *= 1.35; }
  spawn(text, o); run.made++;
  // calm start, rush at the end
  const rush = L.count === Infinity ? .95 : 1.15 - .4 * run.made / L.count;
  run.wait = (text.length + (o.more ? o.more[0].length + 1 : 0) + 1.2) / speedOf(L.wpm) * rush / run.ease;
  coach();
}
function tickRun(dt) {
  const L = run.L, live = rocks.filter(r => !r.dying);
  run.slow = Math.max(0, run.slow - dt); run.twice = Math.max(0, run.twice - dt); boosts();
  for (const j of jobs.slice()) if ((j.t -= dt) <= 0) { jobs.splice(jobs.indexOf(j), 1); j.f(); if (!run) return; }
  if (!live.some(free)) run.lastKey = 0; // waiting for the next asteroid is not typing time
  const pace = run.ease * (run.slow ? .25 : 1);
  if (run.phase === 'rocks') {
    run.wait -= dt * (run.slow ? .5 : 1);
    const real = live.filter(r => r.kind !== 'crate');
    if (!real.length) run.wait = Math.min(run.wait, .45);
    if (run.mode === 'endless' && run.killed >= run.next) {
      nextStage();
      if (run.stage % 5 === 0) run.bossDue = true;
      else if (run.stage % 4 === 0) run.move = true;
    }
    if (run.bossDue || run.move) { // wait for a clear sky, then the boss comes or the journey goes on
      if (!rocks.length) { if (run.bossDue) { run.bossDue = false; bossIn({ name: S[scene].levels[9].boss.name, phrases: 3 }); } else travel(); }
    } else if (run.made < L.count && real.length < L.max && run.wait <= 0) wave();
    if (run.specials.includes('crate') && run.made > 3 && run.made < L.count && (run.crate -= dt) <= 0 && !live.some(r => r.kind === 'crate')) {
      run.crate = 24 + run.rng() * 16;
      spawn(remember(run.mode === 'daily' ? Content.minion(1, ask()) : run.pick(ask())), { kind: 'crate', fall: Math.max(13, (L.fall || 16) * .95) });
      if (!save.seen.crate) { save.seen.crate = 1; hint('A supply crate! Type its word to get help.', 3); }
    }
    if (run.made >= L.count && !rocks.length && !jobs.length) {
      if (L.boss && !run.bossDone) bossIn(L.boss); else { run.phase = 'won'; run.end = 1; }
    }
  } else if (run.phase === 'won' || run.phase === 'lost') {
    if ((run.end -= dt) <= 0) finish(run.phase === 'won');
    if (run?.phase !== 'won') return;
  } else if (run.phase === 'boss') {
    const b = rocks.find(r => r.boss);
    if (b?.hold && !run.guards && !rocks.some(r => r.guard)) {
      b.hold = false; target = b; Sound.play('shieldBreak'); FX.shake(.3); hud(); coach();
      FX.chip({ x: b.x, y: b.y, color: Art.palette[scene].plasma, rock: Art.palette[scene].rock });
    }
  }
  for (const r of rocks.slice()) {
    if (r.dying || !rocks.includes(r)) continue;
    if (r.home && r.y < r.home && !(r.push > 0)) { r.y += dt * H * .28; r.x = r.x0; continue; } // the boss glides in
    if (r.push > 0) { const d = Math.min(r.push, dt * H * 1.1); r.push -= d; r.y = Math.max(r.home || -r.r * .4, r.y - d); }
    else if (!r.hold) r.y += (ground + r.r) / r.fall * pace * dt;
    const p = clamp(r.y / ground, 0, 1);
    if (r.kick) { r.x0 += r.kick * dt; r.kick *= 1 - 3 * dt; r.x0 = clamp(r.x0, r.r + 8, W - r.r - 8); }
    r.x = r.x0 + (cx - r.x0) * .22 * p + (r.kind === 'comet' ? (r.x0 < W / 2 ? 1 : -1) * W * .22 * p : r.kind === 'crate' ? Math.sin(time * 1.1 + r.seed * 9) * 14 : 0);
    if (r.y + r.r * .5 >= ground) { landed(r); if (!run || run.phase === 'lost') break; }
  }
}
function travel() { // endless mode flies on to the next place while the screen is dark
  run.move = false; run.phase = 'travel'; veilTo = 1;
  later(.5, () => {
    theme((scene + 1) % 4); Art.warm(scene, W, H, dpr); place(); veilTo = 0;
    hint(S[scene].place, 2.4); Sound.music('play', scene); run.phase = 'rocks'; run.wait = .8;
  });
}
function bossIn(B) {
  const n = B.phrases, phrases = Content.bossPhrases(scene, run.rng).slice(-n), chars = phrases.join('').length;
  run.phase = 'boss';
  const r = spawn(phrases[0], { kind: 'boss', boss: { name: B.name, phrases, i: 0 }, fall: chars / speedOf(run.L.wpm) * 1.55 + 12, spin: 0, angle: 0 });
  r.home = r.r * .95 + 52; target = r;
  Sound.play('bossIn'); Sound.music('boss', scene); Sound.intensity?.(1); FX.shake(.5);
  hint(B.name + '. Do not let it land!', 3); hud(); coach();
}
function guards(b) { // the boss hides behind a bubble until its little helpers are gone
  const n = run.mode === 'endless' ? 2 : sector + (b.boss.i > 3 ? 1 : 0);
  if (!n) return;
  b.hold = true; target = null; run.guards = n;
  later(.35, () => Sound.play('shield'));
  for (let i = 0; i < n; i++) later(.5 + i * .55, () => {
    run.guards--;
    const m = spawn(remember(Content.minion(scene, ask())), { fall: Math.max(8, 17 - run.L.wpm * .12), guard: true, x0: b.x, y: b.y, kick: (i % 2 ? 1 : -1) * W * (.5 + .22 * i) });
    m.r *= .8; hud(); coach();
  });
  if (!save.seen.guard) { save.seen.guard = 1; hint('Its helpers keep it safe. Clear them first!', 3); }
}
function landed(r) {
  const p = Art.palette[scene];
  rocks = rocks.filter(o => o !== r);
  if (target === r) { target = null; run.grace = time + .7; }
  if (r.kind === 'crate') { FX.chip({ x: r.x, y: ground - 10, color: '#e8d2a0', rock: '#8a6a43' }); coach(); return; }
  FX.text({ x: clamp(r.x, 90, W - 90), y: ground - r.r - 30, str: r.text, color: '#fbf3e4', size: 24, font: '700 24px HyperMono,monospace' }); // the word that got away
  FX.impact({ x: r.x, y: ground, r: r.r, color: p.accent }); FX.shake(r.boss ? 1 : .6); FX.flash(p.accent, .22);
  Sound.play('hit', { pan: pan(r.x) });
  run.combo = 0; run.landed = (run.landed || 0) + 1;
  if (!r.guard && !r.boss) run.killed++;
  if (!run.safe) run.shield = r.boss ? 0 : run.shield - 1;
  if (run.shield <= 0 && run.phase !== 'lost') {
    run.phase = 'lost'; run.end = 1.5; target = null; jobs = []; Sound.music(null);
    for (const o of rocks) FX.explode({ x: o.x, y: o.y, r: o.r, color: p.accent, rock: p.rock });
    rocks = [];
  }
  hud(); coach();
}
function heal() { if (run.shield < SHIELD && !run.safe) { run.shield++; Sound.play('heal'); return true; } }
function boost(r) {
  const list = ['freeze', 'twice', ...(run.nova < 1 ? ['nova'] : []), ...(run.shield < SHIELD ? ['shield', 'shield'] : [])], k = list[run.rng() * list.length | 0];
  if (k === 'freeze') { run.slow = 7; Sound.play('freeze'); } else if (k === 'twice') run.twice = 12; else if (k === 'nova') setNova(1); else heal();
  FX.text({ x: r.x, y: r.y - r.r, str: { freeze: 'Freeze!', twice: 'Double points!', nova: 'Nova full!', shield: 'Shield +1' }[k], color: '#fbf3e4', size: 24, font: 'Dela,sans-serif' });
}
function killed(r, x, y) {
  if (!rocks.includes(r)) return;
  const p = Art.palette[scene], text = (str, color) => FX.text({ x, y: y - r.r * 1.2, str, color, size: 22, font: 'Dela,sans-serif' });
  rocks = rocks.filter(o => o !== r);
  if (r.kind === 'crate') { FX.explode({ x, y, r: r.r * .7, color: p.plasma, rock: '#a77b45' }); Sound.play('crate'); boost(r); hud(); return; }
  FX.explode({ x, y, r: r.r * (r.kind === 'bomb' ? 1.7 : 1), color: r.kind === 'gold' ? '#ffd25e' : p.plasma, rock: r.kind === 'gold' ? '#d9a02e' : p.rock, big: !!r.boss });
  FX.shake(r.boss ? 1 : r.kind === 'bomb' ? .7 : .1 + r.r / 400);
  Sound.play(r.boss ? 'bossDie' : 'explode', { size: clamp(r.r / 90, .2, 1), pan: pan(x) });
  if (screen === 'menu') { setTimeout(() => screen === 'menu' && brief(), 420); return; }
  if (!run) return;
  save.tot.rocks++;
  if (r.kind === 'gold') { Sound.play('gold'); text(heal() ? 'Gold! Shield +1' : 'Gold!', '#ffd25e'); run.gold = 1; }
  if (r.kind === 'bomb') {
    Sound.play('bomb');
    const near = rocks.filter(o => !o.dying && !o.boss && o.kind !== 'crate' && Math.hypot(o.x - x, o.y - y) < Math.max(230, Math.min(W, H) * .48));
    near.forEach((o, i) => { o.dying = true; if (target === o) { target = null; run.grace = time + .7; } run.score += 100 * mult(); later(.12 + i * .1, () => killed(o, o.x, o.y)); });
    if (near.length) { text('Chain x' + near.length, '#ffb35c'); run.chain = Math.max(run.chain || 0, near.length); }
  }
  if (r.kind === 'split') {
    Sound.play('split'); run.total += 2;
    for (const d of [-1, 1]) spawn(remember(Content.minion(run.mode === 'campaign' ? sector : Math.min(scene, 2), ask())), { fall: run.L.fall * 1.15, x0: x, y: y - 6, kick: d * Math.min(420, W * .5), part: true }).r *= .72;
  }
  if (!r.guard && !r.boss) run.killed++;
  if (r.boss) {
    tempo = .22; Sound.play('slowmo'); FX.flash(p.plasma, .3);
    if (run.mode === 'endless') { run.phase = 'rocks'; run.wait = 2.5; run.bosses = (run.bosses || 0) + 1; heal(); Sound.music('play', scene); }
    else { run.bossDone = true; run.phase = 'won'; run.end = 2; }
  }
  hud(); coach();
}

/* ---------- typing ---------- */
function type(ch) {
  if (screen === 'menu' && !rocks.length) return;
  if (screen === 'play' && (!run || /won|lost|travel/.test(run.phase))) return;
  let r = target;
  if (!r) {
    const live = rocks.filter(free).sort((a, b) => b.y - a.y);
    r = live.find(o => o.text[0] === ch);
    if (r) { target = r; Sound.play('lock'); }
    else {
      const twin = live.find(o => o.text[0].toLowerCase() === ch.toLowerCase());
      if (!live.length) return;
      return miss(ch, twin || live[0]);
    }
  }
  const want = r.text[r.typed];
  if (ch !== want) return miss(ch, r);
  r.typed++; keyFlash(ch, 'down');
  const p = Art.palette[scene], last = r.typed === r.text.length, m = Art.cannonMuzzle(cx, cy, cs, aimAt(r));
  aim = aimTo = aimAt(r); recoil = last ? 1 : .45;
  if (run) {
    const now = performance.now();
    run.active += Math.min(2000, run.lastKey ? now - run.lastKey : 400); run.lastKey = now;
    run.hits++; run.combo++; run.best = Math.max(run.best, run.combo);
    run.score += 10 * mult() * (run.twice ? 2 : 1); setNova(run.nova + 1 / 70);
    const k = save.keys[want] || (save.keys[want] = [0, 0]);
    k[0]++; if (k[0] > 60) { k[0] /= 2; k[1] /= 2; } // recent typing counts most
  }
  Sound.play('key', { combo: run ? run.combo : 0 });
  const boss = r.boss, more = r.more?.length;
  if (run && run.combo % 25 === 0 && run.combo <= 100) { Sound.play('combo', { i: run.combo / 25 }); FX.text({ x: cx, y: cy - 190 * cs, str: 'Points x' + mult(), color: p.plasma, size: 30, font: 'Dela,sans-serif' }); }
  if (last && !more && (!boss || boss.i === boss.phrases.length - 1)) {
    r.dying = true; target = null;
    Sound.play('bigshot', { pan: r.x / W * 2 - 1 });
    if (run) {
      const pts = r.text.length * 20 * mult() * (r.clean ? 2 : 1) * (r.kind === 'gold' ? 5 : 1) * (run.twice ? 2 : 1); run.score += pts;
      if (r.clean) setNova(run.nova + .05);
      FX.text({ x: r.x, y: r.y - r.r * .4, str: (r.clean ? 'Perfect +' : '+') + pts, color: '#fbf3e4', size: 20, font: 'Dela,sans-serif' });
    }
    FX.bolt({ x1: m.x, y1: m.y, target: r, power: 1, color: p.plasma, onHit: (x, y) => killed(r, x, y) });
  } else if (last && more) { // plates off, one more word
    r.text = r.more.shift(); r.typed = 0; r.bare = true; target = null; if (run) run.score += 200;
    Sound.play('bigshot');
    FX.bolt({ x1: m.x, y1: m.y, target: r, power: 1, color: p.plasma, onHit: (x, y) => {
      r.armor = 0; r.flash = 1; r.push = H * .06; Sound.play('crack'); FX.explode({ x, y, r: r.r * .5, color: p.plasma, rock: '#8d8f94' }); FX.shake(.25);
    } });
  } else if (last) {
    boss.i++; r.text = boss.phrases[boss.i]; r.typed = 0; r.clean = true; r.hurt = boss.i / boss.phrases.length; if (run) guards(r);
    Sound.play('bigshot'); if (run) run.score += 500;
    FX.bolt({ x1: m.x, y1: m.y, target: r, power: 1, color: p.plasma, onHit: (x, y) => {
      r.flash = 1; r.push = H * .1; FX.chip({ x, y, color: p.plasma, rock: p.rock }); FX.explode({ x, y: y + r.r * .3, r: r.r * .35, color: p.plasma, rock: p.rock }); FX.shake(.4); Sound.play('explode', { size: .6 });
    } });
  } else {
    Sound.play('shot', { pan: r.x / W * 2 - 1 });
    FX.bolt({ x1: m.x, y1: m.y, target: r, power: 0, color: p.plasma, onHit: (x, y) => { if (!r.dying) r.flash = .28; FX.chip({ x, y, color: p.plasma, rock: p.rock }); } });
  }
  hud(); coach();
}
const mult = () => Math.min(5, 1 + Math.floor(run.combo / 25));
const aimAt = r => clamp(Math.atan2(r.x - cx, cy - 80 * cs - r.y), -1.25, 1.25);

function miss(ch, r) {
  const want = r.text[r.typed];
  if (run && !target && time < run.grace) return; // the word was taken away while they were typing it
  Sound.play('miss'); keyFlash(ch, 'bad');
  r.wrong = .3;
  if (want.toLowerCase() === ch.toLowerCase()) {
    const big = want !== want.toLowerCase();
    hint(touch ? (big ? 'Big ' + want + '. Tap Shift first.' : 'Small ' + want + '. Turn Shift off.') : caps ? (big ? 'Caps Lock is on. Press ' + want + ' without Shift.' : 'Caps Lock is on. This needs a small ' + want + '.') : big ? 'Big ' + want + '. Hold Shift, or use Caps Lock.' : 'Small ' + want + '. Let go of Shift.', 1.8);
  }
  if (!run) return;
  run.misses++; run.combo = 0; r.clean = false;
  if (run.lastKey) { const now = performance.now(); run.active += Math.min(2000, now - run.lastKey); run.lastKey = now; }
  if (target === r || want.toLowerCase() === ch.toLowerCase()) {
    (save.keys[want] || (save.keys[want] = [0, 0]))[1]++;
    run.trouble[want] = (run.trouble[want] || 0) + 1;
  }
  hud();
}
function release() {
  if (!target || target.boss) return;
  target.typed = 0; target = null; coach();
}
function setNova(v) {
  const was = run.nova; run.nova = clamp(v, 0, 1);
  $('n-bar').style.width = run.nova * 100 + '%';
  $('nova').classList.toggle('ready', run.nova >= 1);
  if (was < 1 && run.nova >= 1) { Sound.play('novaReady'); if (!save.nova) { hint('Nova ready. ' + (touch ? 'Tap Nova' : 'Press Enter') + ' to push everything back.', 3.5); } }
}
function nova() {
  if (screen !== 'play' || !run || run.nova < 1 || run.end || !rocks.some(free)) return;
  save.nova = 1; setNova(0); run.slow = 4;
  Sound.play('nova'); FX.nova({ x: cx, y: cy - 100 * cs, w: W, h: H, color: Art.palette[scene].plasma }); FX.shake(.35);
  for (const r of rocks) if (free(r)) { r.push = H * (r.boss ? .18 : .4); r.flash = .8; }
}

/* ---------- keyboard input ---------- */
addEventListener('keydown', e => {
  caps = e.getModifierState?.('CapsLock') || false; litCaps();
  if ($('settings').open || e.ctrlKey && !e.altKey || e.metaKey) return;
  const writing = e.target.matches?.('textarea,input');
  if (writing && e.key !== 'Escape') return;
  Sound.unlock();
  const k = e.key;
  if (screen === 'card' && performance.now() - cardAt < 900) { e.preventDefault(); return; } // fingers are still typing when a run ends
  if (k === 'Escape') { e.preventDefault(); if (screen === 'play') pause(); else if (cardKeys.Escape) cardKeys.Escape(); return; }
  if (e.target.closest?.('button') && (k === 'Enter' || k === ' ') && screen !== 'play') return; // focused button acts by itself
  if (k === 'Enter') {
    e.preventDefault(); if (e.repeat) return;
    if (screen === 'play') nova(); else if (screen === 'menu') brief(); else cardKeys.Enter?.();
    return;
  }
  if (screen === 'card') return;
  if (k === 'Backspace') { e.preventDefault(); release(); return; }
  if (k === 'Shift') keyFlash('Shift', 'down');
  const w = target ? target.text[target.typed] : lowest()?.text[0];
  if (k === 'Dead' && w && '\'"^~`'.includes(w)) { e.preventDefault(); type(w); } // international keyboards hold these back
  else if (k.length === 1 && k > '~') { e.preventDefault(); if (!e.repeat) hint('Please change your keyboard to English.', 2.5); }
  else if (k.length === 1 && !e.repeat) { e.preventDefault(); type(k); }
  else if (k === ' ') e.preventDefault();
});
addEventListener('keyup', e => { caps = e.getModifierState?.('CapsLock') || false; litCaps(); });
addEventListener('pointerdown', () => Sound.unlock(), true);
addEventListener('blur', () => { if (screen === 'play' && !run?.end) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (screen === 'play') pause(); Sound.suspend(); } else Sound.resume(); });

/* ---------- on-screen keyboard and finger coach ---------- */
const DESK = [['`~', '1!', '2@', '3#', '4$', '5%', '6^', '7&', '8*', '9(', '0)', '-_', '=+', 'Back'],
  ['Tab', ...'qwertyuiop', '[{', ']}', '\\|'], ['Caps', ...'asdfghjkl', ';:', '\'"', 'Enter'],
  ['LShift', ...'zxcvbnm', ',<', '.>', '/?', 'RShift'], ['Space']];
const TOUCH = [['1!', '2@', '3#', '4$', '5%', '6^', '7&', '8*', '9(', '0)'], [...'qwertyuiop'], [...'asdfghjkl', '\'"'],
  ['LShift', ...'zxcvbnm', 'Back'], ['-_', '=+', ',<', 'Space', '.>', ';:', '/?']];
const WIDE = { Back: ['Back', 1.9], Tab: ['', 1.5], Caps: ['Caps Lock', 1.9], Enter: ['Enter', 2.1], LShift: ['Shift', 2.4], RShift: ['Shift', 2.7], Space: ['Space', 6] };
const FINGERS = { 'left little': '`1qaz', 'left ring': '2wsx', 'left middle': '3edc', 'left index': '45rtfgvb', 'right index': '67yuhjnm', 'right middle': '8ik,', 'right ring': '9ol.', 'right little': '0-=p[]\\;\'/' };
const keyEl = {}, finger = {}, base = {};
for (const f in FINGERS) for (const c of FINGERS[f]) finger[c] = f;
$('deck').classList.toggle('touch', touch); app.classList.toggle('touch', touch);
$('keys').innerHTML = (touch ? TOUCH : DESK).map(row => '<div class="kr">' + row.map(k => {
  const w = WIDE[k];
  if (w) return `<button tabindex="-1" class="k wide" data-k="${k}" style="--w:${touch ? { Space: 3.4 }[k] || 1.5 : w[1]}">${touch && k === 'Back' ? 'Drop' : w[0]}</button>`;
  return `<button tabindex="-1" class="k${/^[fj]$/.test(k) ? ' home' : ''}" data-k="${esc(k[0])}">${k[1] ? `<small>${esc(k[1])}</small>` : ''}${esc(k[0])}</button>`;
}).join('') + '</div>').join('');
for (const el of document.querySelectorAll('.k')) keyEl[el.dataset.k] = el;
for (const row of DESK) for (const k of row) if (!WIDE[k]) { base[k[0]] = [k[0], false]; base[k[1] || k.toUpperCase()] = [k[0], true]; }
base[' '] = ['Space', false];
const elsOf = ch => ch === 'Shift' ? [keyEl.LShift, keyEl.RShift] : [keyEl[(base[ch] || [])[0]]];
function keyFlash(ch, cls) {
  for (const el of elsOf(ch)) if (el) { el.classList.add(cls); clearTimeout(el['_' + cls]); el['_' + cls] = setTimeout(() => el.classList.remove(cls), cls === 'bad' ? 260 : 90); }
}
function litCaps() { keyEl.Caps?.classList.toggle('lit', caps); keyEl.LShift?.classList.toggle('lit', touch && shiftTap); }
$('keys').addEventListener('pointerdown', e => {
  const k = e.target.closest('.k')?.dataset.k;
  if (!k) return;
  e.preventDefault(); Sound.unlock();
  if (screen !== 'play') return;
  if (k === 'Back') return release();
  if (k === 'Enter') return nova();
  if (/Shift|Caps/.test(k)) { shiftTap = !shiftTap; litCaps(); return; }
  if (k === 'Tab') return;
  let ch = k === 'Space' ? ' ' : k;
  if (shiftTap) { const up = Object.keys(base).find(c => base[c][0] === k && base[c][1]); ch = up || ch; }
  // keep Shift on while the next letter also needs it, so BIG words are easy on a phone
  type(ch);
  const want = target && target.text[target.typed];
  shiftTap = shiftTap && !!want && !!base[want]?.[1];
  litCaps();
});
let lit = [];
function coach() {
  for (const el of lit) el.classList.remove('next');
  lit = [];
  const line = $('coach');
  if (screen !== 'play') return;
  const r = target || lowest();
  if (!r) { line.textContent = 'Fingers on the home row: F and J'; return; }
  const ch = r.text[r.typed], b = base[ch];
  if (!b) return;
  if (keyEl[b[0]]) lit.push(keyEl[b[0]]);
  const f = ch === ' ' ? 'thumb' : finger[b[0]];
  const run3 = /^[A-Z]{3}/.test(r.text.slice(r.typed));
  if (b[1]) lit.push(keyEl[touch || f.startsWith('right') ? 'LShift' : 'RShift']); // Shift goes with the other hand
  for (const el of lit) el?.classList.add('next');
  lit = lit.filter(Boolean);
  if (touch) { line.innerHTML = ch === ' ' ? 'Tap Space' : `Tap <b>${esc(ch)}</b>${b[1] ? ' with Shift' : ''}`; return; }
  line.innerHTML = ch === ' ' ? 'Space bar, either thumb' : `<b>${esc(ch)}</b> ${f} finger${b[1] ? run3 && !caps ? ', with Caps Lock on' : caps && /[A-Z]/.test(ch) ? '' : ', hold ' + (f.startsWith('right') ? 'left' : 'right') + ' Shift' : ''}`;
}

/* ---------- hud ---------- */
$('h-shield').innerHTML = '<svg viewBox="0 0 22 26"><path d="M11 1l9 3.4v8.1c0 5.6-3.7 9.9-9 12.5C5.7 22.4 2 18.1 2 12.500V4.400z"/></svg>'.repeat(SHIELD);
const pips = [...$('h-shield').children];
function hud() {
  if (!run) return;
  pips.forEach((p, i) => p.classList.toggle('off', i >= run.shield));
  $('h-shield').setAttribute('aria-label', 'Earth shield ' + Math.max(0, run.shield) + ' of ' + SHIELD);
  $('h-score').textContent = run.score.toLocaleString('en');
  $('h-combo').textContent = run.combo > 4 ? run.combo + ' in a row' + (mult() > 1 ? ' x' + mult() : '') : '';
  const b = rocks.find(r => r.boss), end = run.mode === 'endless', n = end ? 12 : run.total, k = end ? 12 - Math.max(0, run.next - run.killed) : run.killed;
  const [t, sub] = run.mode === 'campaign' ? [S[sector].name + ' ' + (level + 1) + '<i> of 10</i>', run.L.name] : [run.L.name, end ? 'Stage ' + run.stage : run.safe ? 'No losing here' : '50 asteroids'];
  $('h-level').innerHTML = t; $('h-name').textContent = sub; $('h-shield').hidden = !!run.safe;
  $('h-bar').style.width = b ? (1 - b.boss.i / b.boss.phrases.length) * 100 + '%' : Math.min(1, k / n) * 100 + '%';
  $('h-left').textContent = b ? (b.hold ? 'Clear its helpers' : b.boss.name) : k < n ? plural(n - k, 'asteroid') + (end ? ' to stage ' + (run.stage + 1) : ' to go') : 'Sky clear';
}
let boostText = '';
function boosts() { // runs every frame, so it only touches the page when the text changes
  const t = [run.slow > .05 ? 'Slow time ' + Math.ceil(run.slow) : '', run.twice > .05 ? 'Double points ' + Math.ceil(run.twice) : ''].filter(Boolean).join('   ');
  if (t !== boostText) { boostText = t; $('boost').textContent = t; $('boost').classList.toggle('on', !!t); }
}
function hint(s, t) { $('hint').textContent = s; $('hint').classList.add('on'); hintT = t; }

/* ---------- cards: brief, pause, result ---------- */
function card(html, keys, fresh, wide) {
  cardKeys = keys; app.classList.toggle('fresh', !!fresh);
  $('card').innerHTML = '<div class="panel' + (wide ? ' wide' : '') + '">' + html + '</div>';
  for (const b of $('card').querySelectorAll('button[data-k]')) b.addEventListener('click', () => { Sound.play('ui'); keys[b.dataset.k](); });
  show('card'); $('card').scrollTop = 0;
  pictures($('card'));
}
function pictures(root) { // small drawings of special asteroids and cannons
  for (const c of root.querySelectorAll('canvas[data-pic]')) {
    const g = c.getContext('2d'), w = c.width / 2, h = c.height / 2, [kind, id] = c.dataset.pic.split(':');
    g.scale(2, 2);
    if (kind === 'skin') Art.drawCannon(g, w / 2, h - 10, h / 190, .32, { recoil: 0, charge: .8, t: 1, sector: scene, skin: id });
    else Art.drawRock(g, Art.makeRock(11, scene, id), w / 2, h * (id === 'crate' ? .7 : .6), h * (id === 'crate' ? .2 : .29), id === 'crate' ? .08 : .4, { heat: .7, damage: 0, t: 1, armor: 1, flash: 0 });
  }
}
const btn = (k, text, big, key) => `<button class="${big ? 'big' : 'plain'}" data-k="${k}">${text}${key ? '<kbd>' + key + '</kbd>' : ''}</button>`;
const quiet = () => { run = null; rocks = []; jobs = []; target = null; FX.clear(); };
function brief() {
  if (!open(sector, level)) return;
  const L = S[sector].levels[level], seen = [], fresh = newHere(sector, level);
  for (let i = 0; i < 4; i++) seen.push(Content.next(sector, level, { avoid: new Set(seen.map(s => s[0].toLowerCase())), recent: seen, weak: {}, progress: .4, rng: Math.random }));
  quiet(); theme(sector); Sound.play('ui');
  const eased = (save.fails[sector + '-' + level] || 0) > 1;
  card(`<div class="kick">${esc(S[sector].name)}, level ${level + 1} of 10</div><h2>${esc(L.name)}</h2>
    ${level === 0 && !done(sector, 0) ? `<p class="story">${Content.story[sector].map(esc).join(' ')}</p>` : ''}
    <p>${esc(L.teaches)}${L.boss ? '. Then the boss: ' + esc(L.boss.name) + '.' : '.'}</p>
    <div class="samples">${seen.map(s => '<span>' + esc(s) + '</span>').join('')}</div>
    ${fresh ? `<div class="fresh-kind"><canvas width="150" height="170" data-pic="rock:${fresh}"></canvas><p><b>New: ${SPECIAL[fresh].name}</b>${SPECIAL[fresh].text}</p></div>` : touch ? '' : `<p>${esc(L.tip)}</p>`}
    ${eased ? '<p>The asteroids are a bit slower this time.</p>' : ''}
    <div class="btns">${btn('Escape', 'Back')}${btn('Enter', 'Start', 1, 'Enter')}</div>`,
  { Enter: start, Escape: () => menu(true) }, true);
  setTimeout(() => Art.warm(scene, W, H, dpr), 60); // paint this place while the player reads
}
function warmThen(s) { theme(s); setTimeout(() => Art.warm(s, W, H, dpr), 60); }
function endlessCard() {
  quiet(); const e = save.endless;
  card(`<div class="kick">Endless</div><h2>How long can you last?</h2>
    <p>It never stops and it keeps getting faster. It starts close to your own speed. A boss comes every five stages.</p>
    ${e.score ? `<div class="stats three"><div><b>${e.score.toLocaleString('en')}</b><span>best score</span></div><div><b>${e.stage}</b><span>best stage</span></div><div><b>${e.killed}</b><span>most asteroids</span></div></div>` : ''}
    <div class="btns">${btn('Escape', 'Back')}${btn('Enter', 'Start', 1, 'Enter')}</div>`, { Enter: endless, Escape: menu }, true);
  warmThen(clamp(Math.floor(clamp(HOME_WPM() * .5, 9, 45) / 12), 0, 3));
}
const streakNow = () => save.daily.day && dayNo(today()) - dayNo(save.daily.day) <= 1 ? save.daily.streak : 0;
function dailyCard() {
  quiet(); const d = save.daily, played = d.day === today(), n = streakNow();
  card(`<div class="kick">Daily mission, ${new Date().toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })}</div><h2>${played ? 'Beat your score' : 'Today’s 50 asteroids'}</h2>
    <p>Everyone gets the same words today. New ones come tomorrow.</p>
    ${n || played ? `<div class="stats three"><div><b>${plural(n, 'day')}</b><span>in a row</span></div>${played ? `<div><b>${d.score.toLocaleString('en')}</b><span>your best today</span></div>` : ''}</div>` : ''}
    <div class="btns">${btn('Escape', 'Back')}${btn('Enter', 'Start', 1, 'Enter')}</div>`, { Enter: daily, Escape: menu }, true);
  warmThen(dayNo(today()) % 4);
}
const DRILLS = [['Home row', 'asdfghjkl;'], ['Top row', 'qwertyuiop'], ['Bottom row', 'zxcvbnm'], ['Left hand', 'qwertasdfgzxcvb'], ['Right hand', 'yuiophjklnm'], ['Numbers', '0123456789'], ['BIG letters', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], ['Symbols', '!@#$%&*?+=-_']];
const PLAIN = { ł: 'l', Ł: 'L', ø: 'o', Ø: 'O', ß: 'ss', æ: 'ae', Æ: 'AE', œ: 'oe', Œ: 'OE', đ: 'd', Đ: 'D', ı: 'i' };
const ownWords = s => [...new Set(s.replace(/[łŁøØßæÆœŒđĐı]/g, c => PLAIN[c]).normalize('NFKD').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').split(/[\s]+/).map(w => w.replace(touch ? /[^\x21-\x7e]|[\[\]{}\\|~`]/g : /[^\x21-\x7e]/g, '').slice(0, 18)).filter(Boolean))].slice(0, 400);
function practiceCard() {
  quiet(); theme(sector);
  const weak = Object.entries(weakKeys()).sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[0]).filter(k => k !== ' ');
  const go = o => () => practice(o), keys = { Escape: menu };
  if (weak.length) keys.weak = keys.Enter = go({ name: 'Your hard keys', keys: weak });
  DRILLS.forEach(([n, k], i) => keys['d' + i] = go({ name: n, keys: [...k] }));
  keys.own = () => {
    const words = ownWords($('own').value);
    if (words.length < 3) { $('own-note').textContent = $('own').value.trim().split(/\s+/).length > 2 ? 'Please use words with English letters.' : 'Please write at least 3 different words.'; return; }
    practice({ name: 'Your own words', words });
  };
  card(`<div class="kick">Practice</div><h2>Train without losing</h2><p>Asteroids can land here and nothing breaks.</p>
    ${weak.length ? `<div class="samples" style="align-items:center">Your hard keys ${weak.map(c => '<span>' + esc(c) + '</span>').join('')}</div>${btn('weak', 'Train my hard keys', 1, 'Enter')}` : ''}
    <div class="grid4">${DRILLS.map(([n], i) => btn('d' + i, n)).join('')}</div>
    <label class="own" for="own">Or use your own words. Paste a spelling list, song title or homework.<textarea id="own" rows="3" maxlength="6000" spellcheck="false">${esc(save.own || '')}</textarea></label>
    <p id="own-note" role="status"></p>
    <div class="btns">${btn('Escape', 'Back')}${btn('own', 'Play my words')}</div>`, keys, true, true);
  $('own').addEventListener('input', () => { save.own = $('own').value; });
  $('own').addEventListener('change', store);
  warmThen(sector);
}
function pause() {
  if (screen !== 'play' || !run || run.end) return;
  $('hint').classList.remove('on'); hintT = 0;
  Sound.intensity?.(0);
  card(`<h2>Paused</h2><p>${run.mode === 'campaign' ? esc(S[sector].name) + ', level ' + (level + 1) : esc(run.L.name)}.${run.safe ? '' : ' ' + plural(Math.max(0, run.shield), 'shield') + ' left.'}</p>
    <div class="btns">${btn('Enter', 'Keep playing', 1, 'Enter')}</div>
    <div class="btns">${btn('again', 'Start again')}${btn('settings', 'Settings')}${btn('quit', run.mode === 'campaign' ? 'Quit to menu' : 'Stop here')}</div>`,
  { Enter: resume, Escape: resume, again: () => retry(), settings, quit: () => run.mode === 'campaign' || !run.hits ? menu() : finish(false) });
}
function resume() { ramp = 0; run.lastKey = 0; show('play'); coach(); Sound.intensity?.(run.heat || .4); }

function finish(won) {
  const R = run, id = R.id, acc = R.hits ? R.hits / (R.hits + R.misses) : 0, camp = R.mode === 'campaign';
  const wpm = R.active > 1500 ? Math.round(R.hits / 5 / (R.active / 60000)) : 0;
  const st = !won ? 0 : acc >= .96 && !R.landed ? 3 : acc >= .9 && R.shield >= 3 ? 2 : 1;
  const old = save.levels[id], opened = camp && won && level === 9 && !old;
  if (won && !R.safe) R.score += R.shield * 250;
  // totals, history and records
  save.tot.chars += R.hits; save.tot.miss += R.misses; save.tot.ms += R.active; save.tot.games++;
  if (R.hits >= 30) { save.hist.push([today(), wpm, Math.floor(acc * 100)]); save.hist = save.hist.slice(-300); }
  let record = false;
  if (camp) {
    if (won) { save.fails[id] = 0; save.levels[id] = { stars: Math.max(st, old?.stars || 0), score: Math.max(R.score, old?.score || 0), wpm: Math.max(wpm, old?.wpm || 0) }; }
    else save.fails[id] = (save.fails[id] || 0) + 1;
  } else if (R.mode === 'endless') {
    const e = save.endless; record = R.score > e.score && e.score > 0;
    save.endless = { score: Math.max(e.score, R.score), stage: Math.max(e.stage, R.stage), killed: Math.max(e.killed, R.killed) };
  } else if (R.mode === 'daily' && (won || R.made >= 25)) { // half the mission counts as a day
    const d = save.daily, same = d.day === R.day; record = same && R.score > d.score;
    save.daily = { day: R.day, score: same ? Math.max(d.score, R.score) : R.score, streak: same ? d.streak : d.day && dayNo(R.day) - dayNo(d.day) === 1 ? d.streak + 1 : 1 };
  }
  const news = award({ won, acc, wpm, R });
  store();
  const bad = Object.entries(R.trouble).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]), nextUp = level < 9 || sector < 3;
  Sound.music('menu', scene); Sound.play(record ? 'record' : camp && !won ? 'lose' : opened ? 'unlock' : 'win');
  if (won && camp) for (let i = 0; i < st; i++) setTimeout(() => Sound.play('star', { i }), 250 + i * 250);
  if (news.length) setTimeout(() => Sound.play('badge'), 1100);
  const nextSkin = PRICE.findIndex(p => p > allStars()), toGo = nextSkin > 0 ? plural(PRICE[nextSkin] - allStars(), 'more star') + ' for the ' + Art.skins[nextSkin].name + ' cannon.' : '';
  const title = !camp ? (record ? 'New best!' : R.mode === 'endless' ? 'You reached stage ' + R.stage : R.mode === 'daily' ? (won ? 'Mission complete' : 'Mission over') : 'Good practice')
    : !won ? 'Earth was hit' : level < 9 ? 'Sky clear' : sector < 3 ? S[sector + 1].name + (opened ? ' unlocked' : ' awaits') : 'You saved Earth';
  const why = !camp ? (R.mode === 'endless' ? `You stopped ${plural(R.killed, 'asteroid')}. Your best stage is ${save.endless.stage}.` : R.mode === 'daily' ? `${plural(save.daily.streak, 'day')} in a row. Your best today is ${save.daily.score.toLocaleString('en')}.` : bad.length ? 'Slow down a little on the keys below. Speed comes by itself.' : 'No hard keys this time.')
    : !won ? 'Your place is safe. Try this level again.' : level === 9 && sector === 3 ? Content.ending.join(' ')
    : st === 3 ? (old && R.score > old.score ? 'Three stars and a new best score.' : 'Perfect defence.')
    : st === 2 ? 'For three stars: 96% accuracy and no asteroid landing.' : 'For more stars: type carefully first, fast second.';
  const again = () => retry(), go = () => { if (level < 9) level++; else { sector++; level = 0; } brief(); };
  const fwd = camp && won && nextUp, share = R.mode === 'endless' || R.mode === 'daily';
  const drill = bad.filter(c => c !== ' '), keys = { Enter: fwd ? go : again, again, menu, Escape: menu, copy: () => shareText(R, wpm, acc), drill: () => practice({ name: 'Your hard keys', keys: drill, scene: scene }) };
  cardAt = performance.now();
  card(`<div class="kick">${camp ? esc(S[sector].name) + ', level ' + (level + 1) + ': ' : ''}${esc(R.L.name)}</div><h2>${esc(title)}</h2>
    ${won && camp ? `<div class="rating" role="img" aria-label="${st} of 3 stars">${stars(st)}</div>` : ''}<p>${esc(why)}</p>
    <div class="stats"><div><b>${wpm}</b><span>words a minute</span></div><div><b>${Math.floor(acc * 100)}%</b><span>accuracy</span></div>
    <div><b>${R.best}</b><span>best streak</span></div><div><b>${R.score.toLocaleString('en')}</b><span>score</span></div></div>
    ${bad.length ? `<div class="samples" style="align-items:center">Keys to practise ${bad.map(c => '<span>' + (c === ' ' ? 'Space' : esc(c)) + '</span>').join('')}${drill.length ? btn('drill', 'Practise them') : ''}</div>` : ''}
    ${news.map(n => `<div class="won-badge">${MEDAL}<p><b>${esc(n[0])}</b>${esc(n[1])}</p></div>`).join('')}
    ${camp && won && toGo ? `<p>${toGo}</p>` : ''}
    <div class="btns">${btn('menu', 'Menu')}${share ? btn('copy', 'Copy result') : ''}${fwd ? btn('again', 'Play again') : ''}${btn('Enter', fwd ? 'Next level' : camp && !won ? 'Try again' : 'Play again', 1, 'Enter')}</div>`, keys, true);
  rocks = []; jobs = []; target = null; run = null; $('hint').classList.remove('on');
}
async function shareText(R, wpm, acc) {
  const site = /\.vercel\.app$/.test(location.hostname) ? ' ' + location.origin : '';
  const t = `Typing Asteroid, ${R.mode === 'daily' ? 'daily mission ' + R.day : 'endless stage ' + R.stage}: ${R.score.toLocaleString('en')} points, ${wpm} words a minute, ${Math.floor(acc * 100)}% accuracy.${site}`;
  const b = $('card').querySelector('[data-k=copy]');
  try { await navigator.clipboard.writeText(t); b.textContent = 'Copied'; } catch { b.textContent = 'Could not copy'; }
}

/* ---------- badges, cannons, stats ---------- */
const MEDAL = '<svg viewBox="0 0 24 24"><path d="M7 1h4l1 4 1-4h4l-3 8.300a7 7 0 11-4 0z"/><path class="in" d="M12 11.500l1.300 2.700 3 .4-2.200 2.100.500 3-2.600-1.400-2.600 1.400.500-3-2.200-2.100 3-.4z"/></svg>';
const allStars = () => Object.values(save.levels).reduce((n, l) => n + l.stars, 0);
const BADGES = [
  ['first', 'First light', 'Finish your first level', c => c.won && c.R.mode === 'campaign'],
  ['easy', 'Beach guard', 'Finish Easy', () => done(0, 9)], ['medium', 'Desert guard', 'Finish Medium', () => done(1, 9)],
  ['hard', 'City guard', 'Finish Hard', () => done(2, 9)], ['insane', 'Earth guard', 'Finish Insane', () => done(3, 9)],
  ['clean', 'No mistakes', '100% accuracy with 60 letters or more', c => c.acc === 1 && c.R.hits >= 60],
  ['s100', 'Hot hands', '100 right letters in a row', c => c.R.best >= 100], ['s300', 'On fire', '300 right letters in a row', c => c.R.best >= 300],
  ['w30', 'Quick', '30 words a minute', c => c.wpm >= 30 && c.R.hits >= 60], ['w50', 'Fast', '50 words a minute', c => c.wpm >= 50 && c.R.hits >= 60], ['w80', 'Lightning', '80 words a minute', c => c.wpm >= 80 && c.R.hits >= 60],
  ['chain', 'Big boom', 'Take 3 asteroids with one bomb', c => c.R.chain >= 3], ['end10', 'Long night', 'Reach Endless stage 10', c => c.R.mode === 'endless' && c.R.stage >= 10],
  ['day3', 'Good habit', 'Play the daily mission 3 days in a row', () => save.daily.streak >= 3], ['day7', 'Every day', 'Play the daily mission 7 days in a row', () => save.daily.streak >= 7],
  ['k10', 'Ten thousand', 'Type 10,000 right letters', () => save.tot.chars >= 10000]
];
const PRICE = [0, 12, 30, 55, 85, 120]; // stars needed for each cannon
let starsBefore = 0;
function award(c) {
  const news = [];
  for (const [id, name, what, ok] of BADGES) if (!save.badges[id] && ok(c)) { save.badges[id] = today(); news.push(['Badge: ' + name, what]); }
  const n = allStars();
  Art.skins.forEach((k, i) => { if (n >= PRICE[i] && !save.badges['skin-' + k.id] && i) { save.badges['skin-' + k.id] = today(); news.push(['New cannon: ' + k.name, 'Choose it under Cannons in the menu.']); } });
  return news;
}
function cannonCard() {
  quiet(); theme(sector);
  const n = allStars(), keys = { Escape: menu, Enter: menu };
  Art.skins.forEach((k, i) => keys['s' + i] = () => { if (n < PRICE[i]) return; save.skin = k.id; store(); cannonCard(); });
  card(`<div class="kick">${plural(n, 'star')} of 120</div><h2>Choose your cannon</h2><p>Earn stars in the levels to unlock more.</p>
    <div class="skins">${Art.skins.map((k, i) => `<button data-k="s${i}" class="skin" ${n < PRICE[i] ? 'disabled' : ''} aria-pressed="${(save.skin || 'classic') === k.id}"><canvas width="240" height="250" data-pic="skin:${k.id}"></canvas><b>${esc(k.name)}</b><span>${n < PRICE[i] ? PRICE[i] + ' stars' : (save.skin || 'classic') === k.id ? 'In use' : 'Unlocked'}</span></button>`).join('')}</div>
    <div class="btns">${btn('Enter', 'Done', 1)}</div>`, keys, true, true);
}
function statsCard() {
  quiet(); theme(sector);
  const t = save.tot, h = save.hist.slice(-40), top = Math.max(0, ...save.hist.map(x => x[1])), avg = a => a.length ? Math.round(a.reduce((n, x) => n + x[1], 0) / a.length) : 0;
  const now = avg(save.hist.slice(-5)), was = avg(save.hist.slice(0, 5)), max = Math.max(20, ...h.map(x => x[1])) * 1.1;
  const X = i => 34 + i * (556 / Math.max(1, h.length - 1)), Y = v => 128 - v / max * 112, step = max > 90 ? 30 : max > 45 ? 20 : 10;
  const lines = []; for (let v = 0; v < max; v += step) lines.push(`<path class="g" d="M34 ${Y(v)}H590"/><text x="26" y="${Y(v) + 5}" text-anchor="end">${v}</text>`);
  const heat = DESK.slice(0, 4).map(row => '<div class="kr">' + row.filter(k => !WIDE[k]).map(k => {
    const get = c => save.keys[c] || [0, 0], a = get(k[0]), b = get(k[1] || k.toUpperCase()), n = a[0] + a[1] + b[0] + b[1], m = n ? (a[1] + b[1]) / n : 0;
    const lvl = n < 6 ? 'none' : m < .03 ? 'good' : m < .08 ? 'ok' : 'hard';
    return `<i class="${lvl}" title="${esc(k[0])}: ${n < 6 ? 'not enough typing yet' : Math.round((1 - m) * 100) + '% right'}">${esc(k[0])}</i>`;
  }).join('') + '</div>').join('');
  card(`<div class="kick">Your typing</div><h2>${!h.length ? 'Play a level to see your progress' : save.hist.length > 9 && now > was ? 'You are ' + (now - was) + ' words a minute faster than when you started' : 'You type ' + now + ' words a minute'}</h2>
    <div class="stats"><div><b>${top}</b><span>best words a minute</span></div><div><b>${t.chars ? Math.floor(t.chars / (t.chars + t.miss) * 100) : 0}%</b><span>accuracy</span></div>
    <div><b>${t.rocks.toLocaleString('en')}</b><span>asteroids stopped</span></div><div><b>${t.ms < 6e6 ? Math.round(t.ms / 6e4) + ' min' : (t.ms / 36e5).toFixed(1) + ' h'}</b><span>of typing</span></div></div>
    ${h.length > 1 ? `<figure><figcaption>Words a minute, last ${h.length} games</figcaption><svg class="chart" viewBox="0 0 600 136" role="img" aria-label="From ${h[0][1]} to ${h[h.length - 1][1]} words a minute">${lines.join('')}<polyline points="${h.map((x, i) => X(i) + ',' + Y(x[1])).join(' ')}"/><circle cx="${X(h.length - 1)}" cy="${Y(h[h.length - 1][1])}" r="5"/></svg></figure>` : ''}
    <figure><figcaption>Your keys: <span class="chip good">strong</span> <span class="chip ok">fine</span> <span class="chip hard">needs practice</span></figcaption><div class="heat">${heat}</div></figure>
    <figure><figcaption>Badges: ${BADGES.filter(b => save.badges[b[0]]).length} of ${BADGES.length}</figcaption><div class="badges">${BADGES.map(([id, n, w]) => `<div class="${save.badges[id] ? 'on' : ''}">${MEDAL}<p><b>${esc(n)}</b>${esc(w)}</p></div>`).join('')}</div></figure>
    <div class="btns">${btn('practice', 'Practice')}${btn('Enter', 'Done', 1)}</div>`, { Escape: menu, Enter: menu, practice: practiceCard }, true, true);
}

/* ---------- menu ---------- */
function pickLatest() { // the first open level not finished yet
  for (let s = 0; s < 4; s++) for (let l = 0; l < 10; l++) if (!done(s, l)) { if (open(s, l)) { sector = s; level = l; } return; }
  sector = 3; level = 9;
}
function menu(stay) {
  quiet(); cardKeys = {}; veil = veilTo = 0; tempo = 1; if (stay !== true) pickLatest(); picked = false;
  theme(sector); show('menu'); renderMenu(); menuRock(); Sound.music('menu', sector);
}
function menuRock() {
  rocks = []; target = null;
  if (W <= 820 && ground - headY < 210) return;
  const x = W > 820 ? cx - W * .02 : W * .34;
  spawn('start', { x0: x, y: 1, hover: true, fall: 1e9 });
  rocks[0].r = clamp(Math.min(W, sceneH) * (W > 820 ? .115 : .085), 34, 92);
}
const thumbs = {};
function renderMenu() {
  const nav = $('sectors');
  nav.innerHTML = '';
  S.forEach((s, i) => {
    const ok = open(i, 0), n = s.levels.filter((_, l) => done(i, l)).length, b = document.createElement('button');
    b.className = 'sector' + (ok ? '' : ' locked'); b.disabled = !ok; b.setAttribute('aria-pressed', i === sector);
    b.innerHTML = `<b>${esc(s.name)}</b><span>${ok ? n + ' of 10 done' : 'Finish ' + esc(S[i - 1].name) + ' first'}</span>${ok ? '' : '<svg class="lock" viewBox="0 0 24 24"><path d="M6 10V7a6 6 0 0112 0v3h1.500v11h-15V10zm3 0h6V7a3 3 0 00-6 0z"/></svg>'}`;
    if (thumbs[i]) b.prepend(thumbs[i]);
    b.addEventListener('click', () => {
      picked = true; sector = i; level = 0;
      for (let l = 0; l < 10; l++) if (open(i, l)) { level = l; if (!done(i, l)) break; }
      Sound.play('ui'); theme(i); place(); renderMenu(); menuRock(); Sound.music('menu', i);
    });
    nav.append(b);
  });
  $('levels').innerHTML = S[sector].levels.map((L, l) => `<button class="lv${L.boss ? ' boss' : ''}" data-l="${l}" ${open(sector, l) ? '' : 'disabled'} aria-pressed="${l === level}" aria-label="Level ${l + 1}, ${esc(L.name)}${L.boss ? ', boss' : ''}, ${plural(done(sector, l)?.stars || 0, 'star')}">${l + 1}<span class="stars">${stars(done(sector, l)?.stars || 0)}</span></button>`).join('');
  const L = S[sector].levels[level], d = done(sector, level);
  $('m-info').innerHTML = `<b>${esc(L.name)}</b><span>${esc(L.teaches)}${d ? '. Best ' + d.wpm + ' words a minute' : ''}</span>`;
  $('b-play').textContent = 'Play level ' + (level + 1);
  $('n-stars').textContent = allStars() + ' stars';
  $('n-daily').textContent = save.daily.day === today() ? 'Done today' : streakNow() ? plural(streakNow(), 'day') + ' in a row' : 'New today';
  $('n-endless').textContent = save.endless.score ? 'Best stage ' + save.endless.stage : 'How far can you go?';
}
$('levels').addEventListener('click', e => { const b = e.target.closest('.lv'); if (b && !b.disabled) { picked = true; level = +b.dataset.l; Sound.play('ui'); renderMenu(); if (e.detail === 2) brief(); } });
$('b-play').addEventListener('click', brief);
$('b-pause').addEventListener('click', pause);
for (const [id, f] of [['m-endless', endlessCard], ['m-daily', dailyCard], ['m-practice', practiceCard], ['m-stats', statsCard], ['m-cannon', cannonCard]]) $(id).addEventListener('click', () => { Sound.play('ui'); f(); });
$('nova').addEventListener('click', e => { e.currentTarget.blur(); nova(); });
$('b-set').addEventListener('click', settings);

/* ---------- settings ---------- */
function settings() {
  const s = save.set;
  $('s-sfx').value = s.sfx; $('s-music').value = s.music; $('s-keys').checked = s.keys; $('s-calm').checked = s.calm; $('s-big').checked = !!s.big;
  $('s-reset').textContent = 'Erase my progress'; $('settings').showModal();
}
function applySet() {
  const s = save.set;
  s.sfx = +$('s-sfx').value; s.music = +$('s-music').value; s.keys = $('s-keys').checked; s.calm = $('s-calm').checked; s.big = $('s-big').checked;
  Sound.setVolume({ sfx: s.sfx / 100, music: s.music / 100 }); FX.setReduced(s.calm); store();
}
for (const id of ['s-sfx', 's-music', 's-keys', 's-calm', 's-big']) $(id).addEventListener('input', applySet);
$('s-sfx').addEventListener('change', () => Sound.play('bigshot'));
$('s-close').addEventListener('click', () => $('settings').close());
$('settings').addEventListener('close', () => show(screen));
$('s-reset').addEventListener('click', e => {
  if (e.detail > 1) return; // a double click must not count as yes
  if (e.target.textContent[0] === 'E') { e.target.textContent = 'Really erase everything?'; return; }
  save = { epoch: save.epoch + 1, ...blank(), set: save.set }; store(); $('settings').close(); menu();
});

/* ---------- drawing ---------- */
function drawLabel(r, taken) {
  const p = Art.palette[scene], fs = fontSize(r), sel = r === target;
  ctx.font = `600 ${fs}px ${FONT}`;
  const cw = ctx.measureText('0').width, max = Math.max(8, Math.floor((W - 44) / cw));
  // long phrases wrap at spaces on narrow screens
  const lines = [];
  let from = 0;
  while (r.text.length - from > max) { let cut = r.text.lastIndexOf(' ', from + max - 1); if (cut <= from) cut = from + max - 1; lines.push([from, cut + 1]); from = cut + 1; }
  lines.push([from, r.text.length]);
  const lh = fs * 1.3, bw = Math.max(...lines.map(l => l[1] - l[0])) * cw + 22, bh = lines.length * lh + 10;
  const shake = r.wrong > 0 && !save.set.calm ? Math.sin(time * 70) * 5 : 0;
  let x = clamp(r.x - bw / 2, 6, W - bw - 6), y = clamp(r.y + (r.boss ? r.r * .5 : r.r * .35), W > 820 ? 66 : 92, ground - bh - 4);
  if (screen === 'menu') y = r.y - bh / 2 + r.r * .5;
  const minY = W > 820 ? 66 : 92, y0 = y, hits = () => taken.find(t => x < t.x + t.w && x + bw > t.x && y < t.y + t.h && y + bh > t.y);
  for (let i = 0, o; i < 6 && (o = hits()); i++) y = o.y - bh - 4;
  if (y < minY && screen !== 'menu') { y = Math.max(minY, y0); for (let i = 0, o; i < 6 && (o = hits()); i++) y = o.y + o.h + 4; } // no room above, so go below
  taken.push({ x, y, w: bw, h: bh });
  const danger = r.y > ground * .68 && !r.hover && r.kind !== 'crate';
  ctx.globalAlpha = 1;
  ctx.fillStyle = p.ink; ctx.beginPath(); ctx.roundRect(x + shake, y, bw, bh, 9);
  ctx.globalAlpha = sel ? .96 : .82; ctx.fill(); ctx.globalAlpha = 1;
  if (sel || danger || r.wrong > 0) { ctx.lineWidth = 3; ctx.strokeStyle = r.wrong > 0 || danger && Math.sin(time * 9) > -.2 ? p.accent : p.plasma; ctx.stroke(); }
  ctx.textBaseline = 'middle';
  lines.forEach(([a, b], n) => {
    const lx = x + shake + (bw - (b - a) * cw) / 2, ly = y + 5 + lh * (n + .5);
    for (let i = a; i < b; i++) {
      const c = r.text[i], gx = lx + (i - a) * cw, next = i === r.typed;
      if (next && sel) { ctx.fillStyle = p.plasma; ctx.beginPath(); ctx.roundRect(gx - 1, ly - lh * .46, cw + 2, lh * .9, 4); ctx.fill(); }
      ctx.fillStyle = next && sel ? p.ink : i < r.typed ? p.plasma : '#fbf3e4';
      ctx.globalAlpha = i < r.typed ? .58 : 1;
      if (c === ' ') { ctx.globalAlpha *= next && sel ? 1 : .45; ctx.fillRect(gx + cw / 2 - 1.5, ly - 1.5, 3, 3); } else ctx.fillText(c, gx, ly + 1);
      ctx.globalAlpha = 1;
    }
  });
}
function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const o = FX.offset(), z = 1 + 2 * Math.max(Math.abs(o.x), Math.abs(o.y)) / Math.min(W, H);
  ctx.save();
  ctx.translate(W / 2 + o.x, H / 2 + o.y); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2);
  const calm = save.set.calm;
  Art.drawScene(ctx, W, sceneH, scene, time, { dpr, damage: run && !run.safe ? 1 - Math.max(0, run.shield) / SHIELD : 0, calm });
  FX.drawBack(ctx);
  for (const r of rocks) {
    const heat = r.hover ? .55 : clamp(.35 + r.y / ground * .65, 0, 1) * (r.push > 0 || run?.slow ? .35 : 1);
    Art.drawRock(ctx, r.sprite, r.x, r.y, r.r, r.kind === 'crate' ? Math.sin(time * 1.4 + r.seed * 9) * .13 : r.boss ? Math.sin(time * .5) * .06 : r.angle, { heat, damage: r.boss ? r.hurt : r.typed / r.text.length * .8, t: time, targeted: r === target, flash: r.flash, armor: r.armor ?? 1, shield: r.hold ? 1 : 0, dir: r.kind === 'comet' ? (r.x0 < W / 2 ? .35 : -.35) : 0 });
  }
  Art.drawForeground?.(ctx, W, sceneH, scene, time);
  if (veil < .98) Art.drawCannon(ctx, cx, cy, cs, aim, { recoil, charge: run ? .25 + .75 * run.nova : .7, t: time, sector: scene, skin: save.skin });
  FX.draw(ctx);
  if (Art.drawWeather(ctx, W, sceneH, scene, time, { intensity: run ? .45 + (run.heat || .3) * .5 : .5, calm })?.lightning && screen === 'play') Sound.play('thunder');
  const taken = [];
  if (screen !== 'card') for (const r of rocks.filter(free).sort((a, b) => (b === target) - (a === target) || b.y - a.y)) drawLabel(r, taken);
  ctx.restore();
  FX.drawScreen(ctx, W, H);
  if (run?.slow) { ctx.globalAlpha = Math.min(.16, run.slow * .1); ctx.fillStyle = '#bfe9ff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  if (veil > .01) { ctx.globalAlpha = veil; ctx.fillStyle = Art.palette[scene].ink; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
}
function tuneSharpness(avg) {
  if (settled) return;
  if (before && avg > before.avg * .87) { sharp = before.dpr; settled = true; resize(); return; } // no faster, so keep the sharp picture
  before = null;
  if (avg > 24 && dpr > .75) { before = { avg, dpr }; sharp = Math.max(.75, dpr - .5); resize(); }
}
function frame(now) {
  requestAnimationFrame(frame);
  const ms = now - last, dt = clamp(ms / 1000 || 0, 0, .05); last = now;
  if (screen === 'play' && ms < 200) {
    slowMs += ms;
    if (++slowN === 90) { tuneSharpness(slowMs / slowN); slowMs = slowN = 0; }
  }
  step(dt); draw();
}
function step(dt) {
  if (screen === 'card' && run && !run.end) return; // paused: the picture freezes
  tempo = Math.min(1, tempo + dt * .7); veil += (veilTo - veil) * Math.min(1, dt * 9);
  dt *= tempo; time += dt;
  ramp = Math.min(1, ramp + dt / 1.1);
  if (screen === 'play' && run) tickRun(dt * ramp);
  for (const r of rocks) {
    if (r.hover) { r.x = r.x0 + Math.sin(time * .5) * 14; r.y = sceneH * (W > 820 ? .27 : .43) + Math.sin(time * .8) * 9; if (W <= 820) r.y = headY + r.r + 34 + Math.sin(time * .8) * 5; }
    r.angle += r.spin * dt; r.flash = Math.max(0, r.flash - dt * 5); r.wrong = Math.max(0, (r.wrong || 0) - dt);
  }
  const lead = target || lowest();
  if (lead) aimTo = aimAt(lead); else aimTo = 0;
  aim += (aimTo - aim) * Math.min(1, dt * (target ? 22 : 4)); recoil = Math.max(0, recoil - dt * 6);
  if (hintT > 0 && (hintT -= dt) <= 0) $('hint').classList.remove('on');
  FX.update(dt);
}

/* ---------- go ---------- */
Sound.setVolume({ sfx: save.set.sfx / 100, music: save.set.music / 100 }); FX.setReduced(save.set.calm);
menu();
requestAnimationFrame(frame);
// difficulty pictures are painted one at a time after the first screen is up
let ti = 0;
(function paint() {
  const c = document.createElement('canvas'), big = document.createElement('canvas');
  big.width = 640; big.height = 460; c.width = 560; c.height = 260;
  Art.drawScene(big.getContext('2d'), 640, 460, ti, 0, { dpr: 1, damage: 0, calm: true });
  c.getContext('2d').drawImage(big, 0, 200, 560, 260, 0, 0, 560, 260);
  thumbs[ti] = c; if (screen === 'menu') $('sectors').children[ti]?.prepend(c);
  if (++ti < 4) setTimeout(paint, 60);
})();
if (location.protocol === 'https:' && self === top && !window.claude) { // the website: works offline and can be installed
  document.head.insertAdjacentHTML('beforeend', '<link rel="manifest" href="manifest.webmanifest">');
  navigator.serviceWorker?.register('sw.js').catch(() => {});
}
window.TA = { get s() { return { screen, sector, level, rocks, target, run, W, H, ground, save }; }, type, step, spawn, start, endless, daily, practice, cards: { statsCard, cannonCard, practiceCard, endlessCard, dailyCard }, menu, nova, go(s, l) { sector = s; level = l; brief(); } };
}
