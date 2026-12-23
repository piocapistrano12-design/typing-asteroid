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
for (const s of S) for (const L of s.levels) L.count = Math.round(L.count * 1.35); // long levels, about 1 to 3 minutes each
const app = $('app'), stage = $('stage'), cv = $('cv'), ctx = cv.getContext('2d');
const touch = matchMedia('(hover:none) and (pointer:coarse)').matches;

/* ---------- saved progress: this browser, plus the player's private cloud copy when signed in ---------- */
const KEY = 'typing-asteroid-1';
let save = { epoch: 0, levels: {}, keys: {}, fails: {}, set: { sfx: 80, music: 45, keys: true, calm: matchMedia('(prefers-reduced-motion:reduce)').matches } };
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o) save = { ...save, ...o, set: { ...save.set, ...o.set } }; } catch {}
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
  if (o.epoch > save.epoch) { save.epoch = o.epoch; save.levels = o.levels; save.keys = o.keys || {}; save.fails = o.fails || {}; return; }
  for (const k in o.levels) {
    const a = save.levels[k], b = o.levels[k];
    save.levels[k] = a ? { stars: Math.max(a.stars, b.stars), score: Math.max(a.score, b.score), wpm: Math.max(a.wpm, b.wpm) } : b;
  }
  for (const k in o.keys) if (!save.keys[k]) save.keys[k] = o.keys[k];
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
let time = 0, last = 0, aim = 0, aimTo = 0, recoil = 0, ramp = 1, hintT = 0, caps = false, shiftTap = false;

/* ---------- layout ---------- */
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  const oldG = ground, oldW = W;
  W = w; H = h; dpr = Math.min(2, window.devicePixelRatio || 1);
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
    const dock = document.querySelector('.dock').offsetHeight + 54;
    sceneH = Math.max(360, H - dock + 70); ground = Art.groundY(W, sceneH, scene);
    cx = W * (W > 820 ? .7 : .72); cy = ground + (sceneH - ground) * .3;
    cs = clamp(Math.min(sceneH / 560, W / 520), .5, 1.3);
  } else sceneH = H;
}
let sceneH = 600;
new ResizeObserver(resize).observe(stage);

function theme(s) {
  scene = s;
  const p = Art.palette[s];
  for (const k of ['sky', 'ink', 'accent', 'plasma']) document.documentElement.style.setProperty('--' + k, p[k]);
}
function show(name) {
  screen = name; app.dataset.screen = name;
  $('deck').classList.toggle('off', !touch && !save.set.keys);
  resize(); place();
}

/* ---------- rocks ---------- */
const KINDS = [['small', 'big'], ['small', 'big', 'iron'], ['big', 'iron', 'ice'], ['ice', 'iron', 'big']];
const fontSize = r => r.boss ? clamp(W / 24, 20, 34) : clamp(W / 34, 21, 29);
function labelWidth(r) { return r.text.length * fontSize(r) * .62 + 26; }

function spawn(text, opt = {}) {
  const kinds = KINDS[scene], kind = opt.boss ? 'boss' : kinds[Math.random() * kinds.length | 0];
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
  r.x = r.x0; if (!opt.y) r.y = -r.r;
  rocks.push(r);
  return r;
}

/* ---------- a level ---------- */
function start() {
  const L = S[sector].levels[level], id = sector + '-' + level;
  // after failed tries the level eases off a little, so nobody stays stuck
  const ease = 1 - Math.min(.3, .07 * Math.max(0, (save.fails[id] || 0) - 1));
  run = {
    L, id, ease, left: L.count, made: 0, killed: 0, shield: SHIELD, score: 0, combo: 0, best: 0, hits: 0, misses: 0, active: 0, lastKey: 0,
    wait: .5, recent: [], nova: 0, slow: 0, trouble: {}, phase: 'rocks', end: 0
  };
  rocks = []; target = null; ramp = 0; FX.clear();
  theme(sector); show('play');
  $('h-level').innerHTML = esc(S[sector].name) + ' ' + (level + 1) + '<i> of 10</i>'; $('h-name').textContent = L.name;
  hud(); setNova(0); coach();
  Sound.music('play', sector); Sound.intensity?.(level / 10);
}
const speedOf = wpm => wpm * 5 / 60;

function weakKeys() {
  const o = {};
  for (const k in save.keys) { const [h, m] = save.keys[k]; if (m && h + m > 5) o[k] = clamp(m / (h + m) * 4, 0, 1); }
  return o;
}
function tickRun(dt) {
  const L = run.L, live = rocks.filter(r => !r.dying);
  run.slow = Math.max(0, run.slow - dt);
  const pace = run.ease * (run.slow ? .3 : 1);
  if (run.phase === 'rocks') {
    run.wait -= dt * (run.slow ? .5 : 1);
    if (!live.length) run.wait = Math.min(run.wait, .45);
    if (run.made < L.count && live.length < L.max && run.wait <= 0) {
      const avoid = new Set(live.map(r => r.text[0].toLowerCase()));
      const text = Content.next(sector, level, { avoid, recent: run.recent, weak: weakKeys(), progress: run.made / L.count, rng: Math.random });
      run.recent = [text, ...run.recent].slice(0, 14);
      spawn(text, { fall: L.fall }); run.made++;
      // calm start, rush at the end
      run.wait = (text.length + 1.2) / speedOf(L.wpm) * (1.15 - .4 * run.made / L.count) / run.ease;
      coach();
    }
    if (run.made === L.count && !rocks.length) {
      if (L.boss) bossIn(); else { run.phase = 'won'; run.end = 1; }
    }
  } else if (run.phase === 'won' || run.phase === 'lost') {
    if ((run.end -= dt) <= 0) finish(run.phase === 'won');
    if (run.phase === 'lost') return;
  }
  for (const r of rocks) {
    if (r.dying) continue;
    if (r.home && r.y < r.home && !(r.push > 0)) { r.y += dt * H * .28; r.x = r.x0; continue; } // the boss glides in
    r.y += (ground + r.r) / r.fall * pace * dt * (r.push > 0 ? 0 : 1);
    if (r.push > 0) { const d = Math.min(r.push, dt * H * 1.1); r.push -= d; r.y = Math.max(r.home || -r.r * .4, r.y - d); }
    const p = clamp(r.y / ground, 0, 1);
    r.x = r.x0 + (cx - r.x0) * .22 * p;
    if (r.y + r.r * .5 >= ground) { landed(r); if (!run || run.phase === 'lost') break; }
  }
}
function bossIn() {
  const phrases = Content.bossPhrases(sector, Math.random), chars = phrases.join('').length;
  run.phase = 'boss';
  const r = spawn(phrases[0], { boss: { name: run.L.boss.name, phrases, i: 0 }, fall: chars / speedOf(run.L.wpm) * 1.55 + 12, spin: .12 });
  r.home = r.r * .75 + 60; target = r;
  Sound.play('bossIn'); Sound.music('boss', sector); FX.shake(.5);
  hint(run.L.boss.name + '. Do not let it land!', 3); hud(); coach();
}
function landed(r) {
  rocks = rocks.filter(o => o !== r);
  if (target === r) target = null;
  FX.impact({ x: r.x, y: ground, r: r.r, color: Art.palette[scene].accent }); FX.shake(r.boss ? 1 : .6); FX.flash(Art.palette[scene].accent, .22);
  Sound.play('hit', { pan: r.x / W * 2 - 1 });
  run.shield = r.boss ? 0 : run.shield - 1; run.combo = 0; run.killed++;
  if (run.shield <= 0 && run.phase !== 'lost') {
    run.phase = 'lost'; run.end = 1.5; target = null; Sound.music(null);
    for (const o of rocks) { o.dying = true; FX.explode({ x: o.x, y: o.y, r: o.r, color: Art.palette[scene].accent, rock: Art.palette[scene].rock }); }
    rocks = [];
  }
  hud(); coach();
}
function killed(r, x, y) {
  const p = Art.palette[scene];
  rocks = rocks.filter(o => o !== r);
  FX.explode({ x, y, r: r.r, color: p.plasma, rock: p.rock, big: !!r.boss }); FX.shake(r.boss ? 1 : .1 + r.r / 400);
  Sound.play(r.boss ? 'bossDie' : 'explode', { size: clamp(r.r / 90, .2, 1), pan: x / W * 2 - 1 });
  if (screen === 'menu') { setTimeout(() => screen === 'menu' && brief(), 420); return; }
  if (!run) return;
  run.killed++;
  if (r.boss) { run.phase = 'won'; run.end = 2.2; FX.flash(p.plasma, .3); }
  hud();
}

/* ---------- typing ---------- */
function type(ch) {
  if (screen === 'menu' && !rocks.length) return;
  if (screen === 'play' && (!run || run.phase === 'won' || run.phase === 'lost')) return;
  let r = target;
  if (!r) {
    const live = rocks.filter(o => !o.dying).sort((a, b) => b.y - a.y);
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
    run.score += 10 * mult(); setNova(run.nova + 1 / 70);
    const k = save.keys[want] || (save.keys[want] = [0, 0]);
    k[0]++; if (k[0] > 60) { k[0] /= 2; k[1] /= 2; } // recent typing counts most
  }
  Sound.play('key', { combo: run ? run.combo : 0 });
  const boss = r.boss;
  if (last && (!boss || boss.i === boss.phrases.length - 1)) {
    r.dying = true; target = null;
    Sound.play('bigshot', { pan: r.x / W * 2 - 1 });
    if (run) {
      const pts = r.text.length * 20 * mult() * (r.clean ? 2 : 1); run.score += pts;
      if (r.clean) setNova(run.nova + .05);
      FX.text({ x: r.x, y: r.y - r.r * .4, str: (r.clean ? 'Perfect +' : '+') + pts, color: '#fbf3e4', size: 20, font: 'Dela,sans-serif' });
    }
    FX.bolt({ x1: m.x, y1: m.y, target: r, power: 1, color: p.plasma, onHit: (x, y) => killed(r, x, y) });
  } else if (last) {
    boss.i++; r.text = boss.phrases[boss.i]; r.typed = 0; r.clean = true; r.hurt = boss.i / boss.phrases.length;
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
  Sound.play('miss'); keyFlash(ch, 'bad');
  r.wrong = .3;
  if (want.toLowerCase() === ch.toLowerCase()) hint(caps ? 'Caps Lock is on. This needs a small ' + want + '.' : want !== want.toLowerCase() ? 'Big ' + want + '. Hold Shift, or use Caps Lock.' : 'Small ' + want + '. Let go of Shift.', 1.8);
  if (!run) return;
  run.misses++; run.combo = 0; r.clean = false;
  run.lastKey = run.lastKey && performance.now();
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
  if (was < 1 && run.nova >= 1) { Sound.play('novaReady'); if (!save.nova) { hint('Nova ready. Press Enter to push everything back.', 3.5); } }
}
function nova() {
  if (screen !== 'play' || !run || run.nova < 1 || run.end) return;
  save.nova = 1; setNova(0); run.slow = 4;
  Sound.play('nova'); FX.nova({ x: cx, y: cy - 100 * cs, w: W, h: H, color: Art.palette[scene].plasma }); FX.shake(.35);
  for (const r of rocks) if (!r.dying) { r.push = H * (r.boss ? .18 : .4); r.flash = .8; }
}

/* ---------- keyboard input ---------- */
addEventListener('keydown', e => {
  caps = e.getModifierState?.('CapsLock') || false; litCaps();
  if ($('settings').open || e.ctrlKey && !e.altKey || e.metaKey) return;
  Sound.unlock();
  const k = e.key;
  if (k === 'Escape') { e.preventDefault(); if (screen === 'play') pause(); else if (cardKeys.Escape) cardKeys.Escape(); return; }
  if (e.target.closest?.('button') && (k === 'Enter' || k === ' ') && screen !== 'play') return; // focused button acts by itself
  if (k === 'Enter') {
    e.preventDefault(); if (e.repeat) return;
    if (screen === 'play') nova(); else if (screen === 'menu') brief(); else cardKeys.Enter?.();
    return;
  }
  if (screen === 'card') { const f = cardKeys[k.toLowerCase()]; if (f && !e.repeat) { e.preventDefault(); f(); } return; }
  if (k === 'Backspace') { e.preventDefault(); release(); return; }
  if (k === 'Shift') keyFlash('Shift', 'down');
  if (k.length === 1 && !e.repeat) { e.preventDefault(); type(k); }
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
$('deck').classList.toggle('touch', touch);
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
  const r = target || rocks.filter(o => !o.dying).sort((a, b) => b.y - a.y)[0];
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
  const b = rocks.find(r => r.boss), n = run.L.count;
  $('h-bar').style.width = b ? (1 - b.boss.i / b.boss.phrases.length) * 100 + '%' : Math.min(1, run.killed / n) * 100 + '%';
  $('h-left').textContent = b ? b.boss.name : run.killed < n ? plural(n - run.killed, 'asteroid') + ' to go' : 'Sky clear';
}
function hint(s, t) { $('hint').textContent = s; $('hint').classList.add('on'); hintT = t; }

/* ---------- cards: brief, pause, result ---------- */
function card(html, keys, fresh) {
  cardKeys = keys; app.classList.toggle('fresh', !!fresh);
  $('card').innerHTML = '<div class="panel">' + html + '</div>';
  for (const b of $('card').querySelectorAll('button')) b.addEventListener('click', () => { Sound.play('ui'); keys[b.dataset.k](); });
  show('card');
}
function brief() {
  if (!open(sector, level)) return;
  const L = S[sector].levels[level], seen = [];
  for (let i = 0; i < 4; i++) seen.push(Content.next(sector, level, { avoid: new Set(seen.map(s => s[0].toLowerCase())), recent: seen, weak: {}, progress: .4, rng: Math.random }));
  run = null; rocks = []; target = null; FX.clear(); theme(sector); Sound.play('ui');
  const eased = (save.fails[sector + '-' + level] || 0) > 1;
  card(`<div class="kick">${esc(S[sector].name)}, level ${level + 1} of 10</div><h2>${esc(L.name)}</h2>
    <p>${esc(L.teaches)}${L.boss ? '. Then the boss: ' + esc(L.boss.name) + '.' : '.'}</p>
    <div class="samples">${seen.map(s => '<span>' + esc(s) + '</span>').join('')}</div>
    <p>${esc(L.tip)}</p>${eased ? '<p>The asteroids are a bit slower this time.</p>' : ''}
    <div class="btns"><button class="plain" data-k="Escape">Back</button><button class="big" data-k="Enter">Start<kbd>Enter</kbd></button></div>`,
  { Enter: start, Escape: menu }, true);
  setTimeout(() => Art.warm(scene, W, H, dpr), 60); // paint this place while the player reads
}
function pause() {
  if (screen !== 'play') return;
  $('hint').classList.remove('on'); hintT = 0;
  Sound.intensity?.(0);
  card(`<h2>Paused</h2><p>${esc(S[sector].name)}, level ${level + 1}. ${plural(Math.max(0, run.shield), 'shield')} left.</p>
    <div class="btns"><button class="big" data-k="Enter">Keep playing<kbd>Enter</kbd></button></div>
    <div class="btns"><button class="plain" data-k="r">Restart level</button><button class="plain" data-k="s">Settings</button><button class="plain" data-k="m">Quit to menu</button></div>`,
  { Enter: resume, Escape: resume, r: start, s: settings, m: menu });
}
function resume() { ramp = 0; run.lastKey = 0; show('play'); coach(); Sound.intensity?.(level / 10); }

function finish(won) {
  const id = run.id, acc = run.hits ? run.hits / (run.hits + run.misses) : 0;
  const wpm = run.active > 1500 ? Math.round(run.hits / 5 / (run.active / 60000)) : 0;
  const st = !won ? 0 : acc >= .96 && run.shield === SHIELD ? 3 : acc >= .9 && run.shield >= 3 ? 2 : 1;
  const old = save.levels[id], firstClear = won && !old, nextUp = level < 9 || sector < 3;
  if (won) { run.score += run.shield * 250; save.fails[id] = 0; save.levels[id] = { stars: Math.max(st, old?.stars || 0), score: Math.max(run.score, old?.score || 0), wpm: Math.max(wpm, old?.wpm || 0) }; }
  else save.fails[id] = (save.fails[id] || 0) + 1;
  store();
  const bad = Object.entries(run.trouble).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]);
  const opened = won && level === 9 && firstClear;
  Sound.music('menu', sector); Sound.play(!won ? 'lose' : opened ? 'unlock' : 'win');
  if (won) for (let i = 0; i < st; i++) setTimeout(() => Sound.play('star', { i }), 250 + i * 250);
  const title = !won ? 'Earth was hit' : level < 9 ? 'Sky clear' : sector < 3 ? S[sector + 1].name + (opened ? ' unlocked' : ' awaits') : 'You saved Earth';
  const why = !won ? 'Your place is safe. Try this level again.' : level === 9 && sector === 3 ? 'All 40 levels finished. Go back for any missing stars.'
    : st === 3 ? (old && run.score > old.score ? 'Three stars and a new best score.' : 'Perfect defence.')
    : st === 2 ? 'For three stars: 96% accuracy and no asteroid landing.' : 'For more stars: type carefully first, fast second.';
  const go = () => { if (level < 9) level++; else { sector++; level = 0; } brief(); };
  card(`<div class="kick">${esc(S[sector].name)}, level ${level + 1}: ${esc(run.L.name)}</div><h2>${esc(title)}</h2>
    ${won ? `<div class="rating" role="img" aria-label="${st} of 3 stars">${stars(st)}</div>` : ''}<p>${why}</p>
    <div class="stats"><div><b>${wpm}</b><span>words a minute</span></div><div><b>${Math.floor(acc * 100)}%</b><span>accuracy</span></div>
    <div><b>${run.best}</b><span>best streak</span></div><div><b>${run.score.toLocaleString('en')}</b><span>score</span></div></div>
    ${bad.length ? `<div class="samples" style="align-items:center">Practise these keys ${bad.map(c => '<span>' + (c === ' ' ? 'Space' : esc(c)) + '</span>').join('')}</div>` : ''}
    <div class="btns"><button class="plain" data-k="m">Menu</button>${won && nextUp ? `<button class="plain" data-k="r">Play again</button><button class="big" data-k="Enter">Next level<kbd>Enter</kbd></button>` : `<button class="big" data-k="Enter">${won ? 'Play' : 'Try'} again<kbd>Enter</kbd></button>`}</div>`,
  { Enter: won && nextUp ? go : start, r: start, m: menu, Escape: menu });
  rocks = []; target = null; $('hint').classList.remove('on');
}

/* ---------- menu ---------- */
function pickLatest() { // the first open level not finished yet
  for (let s = 0; s < 4; s++) for (let l = 0; l < 10; l++) if (!done(s, l)) { if (open(s, l)) { sector = s; level = l; } return; }
  sector = 3; level = 9;
}
function menu() {
  run = null; rocks = []; target = null; cardKeys = {}; FX.clear(); pickLatest(); picked = false;
  theme(sector); show('menu'); renderMenu(); menuRock(); Sound.music('menu', sector);
}
function menuRock() {
  rocks = []; target = null;
  const x = cx + (W > 820 ? -W * .02 : 0);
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
}
$('levels').addEventListener('click', e => { const b = e.target.closest('.lv'); if (b && !b.disabled) { picked = true; level = +b.dataset.l; Sound.play('ui'); renderMenu(); } });
$('levels').addEventListener('dblclick', e => { if (e.target.closest('.lv:not(:disabled)')) brief(); });
$('b-play').addEventListener('click', brief);
$('b-pause').addEventListener('click', pause);
$('nova').addEventListener('click', e => { e.currentTarget.blur(); nova(); });
$('b-set').addEventListener('click', settings);

/* ---------- settings ---------- */
function settings() {
  const s = save.set;
  $('s-sfx').value = s.sfx; $('s-music').value = s.music; $('s-keys').checked = s.keys; $('s-calm').checked = s.calm;
  $('s-reset').textContent = 'Erase my progress'; $('settings').showModal();
}
function applySet() {
  const s = save.set;
  s.sfx = +$('s-sfx').value; s.music = +$('s-music').value; s.keys = $('s-keys').checked; s.calm = $('s-calm').checked;
  Sound.setVolume({ sfx: s.sfx / 100, music: s.music / 100 }); FX.setReduced(s.calm); store();
}
for (const id of ['s-sfx', 's-music', 's-keys', 's-calm']) $(id).addEventListener('input', applySet);
$('s-sfx').addEventListener('change', () => Sound.play('bigshot'));
$('s-close').addEventListener('click', () => $('settings').close());
$('settings').addEventListener('close', () => show(screen));
$('s-reset').addEventListener('click', e => {
  if (e.target.textContent[0] === 'E') { e.target.textContent = 'Really erase everything?'; return; }
  save.epoch++; save.levels = {}; save.keys = {}; save.fails = {}; store(); $('settings').close(); menu();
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
  for (let i = 0; i < 4; i++) { const o = taken.find(t => x < t.x + t.w && x + bw > t.x && y < t.y + t.h && y + bh > t.y); if (!o) break; y = o.y - bh - 4; }
  if (y < 60) y = 60;
  taken.push({ x, y, w: bw, h: bh });
  const danger = r.y > ground * .68 && !r.hover;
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
  Art.drawScene(ctx, W, sceneH, scene, time, { dpr, damage: run ? 1 - Math.max(0, run.shield) / SHIELD : 0, calm });
  FX.drawBack(ctx);
  for (const r of rocks) {
    const heat = r.hover ? .55 : clamp(.35 + r.y / ground * .65, 0, 1) * (r.push > 0 || run?.slow ? .35 : 1);
    Art.drawRock(ctx, r.sprite, r.x, r.y, r.r, r.angle, { heat, damage: r.boss ? r.hurt : r.typed / r.text.length * .8, t: time, targeted: r === target, flash: r.flash });
  }
  Art.drawForeground?.(ctx, W, sceneH, scene, time);
  Art.drawCannon(ctx, cx, cy, cs, aim, { recoil, charge: run ? .25 + .75 * run.nova : .7, t: time, sector: scene });
  FX.draw(ctx);
  const taken = [];
  if (screen !== 'card') for (const r of rocks.filter(r => !r.dying).sort((a, b) => (b === target) - (a === target) || b.y - a.y)) drawLabel(r, taken);
  ctx.restore();
  FX.drawScreen(ctx, W, H);
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000 || 0, 0, .05); last = now;
  step(dt); draw();
}
function step(dt) {
  if (screen === 'card' && run && !run.end) return; // paused: the picture freezes
  time += dt;
  ramp = Math.min(1, ramp + dt / 1.1);
  if (screen === 'play' && run) tickRun(dt * ramp);
  for (const r of rocks) {
    if (r.hover) { r.x = r.x0 + Math.sin(time * .5) * 14; r.y = sceneH * (W > 820 ? .27 : .43) + Math.sin(time * .8) * 9; if (W <= 820) r.y = Math.max(r.y, 215); }
    r.angle += r.spin * dt; r.flash = Math.max(0, r.flash - dt * 5); r.wrong = Math.max(0, (r.wrong || 0) - dt);
  }
  const lead = target || rocks.filter(r => !r.dying).sort((a, b) => b.y - a.y)[0];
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
window.TA = { get s() { return { screen, sector, level, rocks, target, run, W, H, ground, save }; }, type, step, start, go(s, l) { sector = s; level = l; brief(); } };
}
