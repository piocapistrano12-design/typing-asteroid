const assert = require('assert');
const C = require('../game/js/content.js');

// Seeded, so a failure repeats.
let seed = 12345;
const rng = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------- Level table ----------
const range = {
  easy: { wpm: [7, 18], count: [10, 20], max: [1, 3], fall: [24, 17] },
  medium: { wpm: [18, 32], count: [16, 26], max: [2, 4], fall: [18, 14] },
  hard: { wpm: [30, 48], count: [20, 32], max: [3, 5], fall: [15, 12] },
  insane: { wpm: [45, 75], count: [26, 40], max: [4, 6], fall: [13, 10] },
};
assert.deepStrictEqual(C.sectors.map(s => s.id), Object.keys(range));
for (const s of C.sectors) {
  assert.strictEqual(s.levels.length, 10);
  assert.strictEqual(new Set(s.levels.map(l => l.name)).size, 10);
  for (const k of ['wpm', 'count', 'max', 'fall']) {
    assert.strictEqual(s.levels[0][k], range[s.id][k][0], s.id + k);
    assert.strictEqual(s.levels[9][k], range[s.id][k][1], s.id + k);
    for (let i = 1; i < 10; i++) {
      const d = s.levels[i][k] - s.levels[i - 1][k];
      assert(k === 'fall' ? d <= 0 : d >= 0, `${s.id} ${i + 1} ${k}`);
    }
  }
  s.levels.forEach((l, i) => {
    assert(l.name && l.teaches && l.tip);
    assert(i === 9 ? l.boss.name && l.boss.phrases > 0 : l.boss === null);
  });
}

// ---------- Words ----------
assert(C.words.length >= 3500 && new Set(C.words).size === C.words.length, 'words: ' + C.words.length);
for (const w of C.words) assert(/^[a-z]{3,16}$/.test(w), w);

// ---------- Texts ----------
const BAD = /fuck|shit|cunt|bitch|dick|cock(?!pit)|piss|slut|whore|nazi|nigg|fag|\brape|porn|sex|damn|penis|vagina|\bkill|murder|suicid|drug|wtf|fck|kkk/i;
const len = (a, b) => t => t.length >= a && t.length <= b;
const both = (...f) => t => f.every(g => (g.test ? g.test(t) : g(t)));
const either = (...f) => t => f.some(g => (g.test ? g.test(t) : g(t)));
const lower = (a, b) => new RegExp(`^[a-z]{${a},${b}}$`);
const num2 = /^\d{1,2}$/, name = /^[A-Z][a-z]+$/;
const camel = /^[a-z]+[A-Z][a-z]+$/, wordNum = /^[a-z]{3,6}\d{1,2}$/, punct = /^[A-Za-z][a-z]+[.,!?]$/, caps = /^[A-Z]+$/;
const mixed = t => /^[A-Za-z]{5,8}$/.test(t) && [...t].every((c, i) => !i || /[A-Z]/.test(c) !== /[A-Z]/.test(t[i - 1]));
const dates = /^(\d{4}|\d{1,2}\/\d{1,2}|\d{4}-\d\d-\d\d|\d{1,2}:\d\d|\d{1,2}\.\d{1,2})$/;
const two = /^[a-z]+ [a-z]+$/, hyphen = /^[a-z]+(-[a-z]+)+$/, contr = /^[A-Za-z]+'[a-z]+( [a-z]+)?$/, code = /^[A-Z]{1,3}-\d{2,3}$/;
const rcase = both(/^[A-Za-z]{5,8}$/, /[a-z]/, /[A-Z]/), sym = both(/[@#$%&*!?+=_]/, /^\S+$/);
const pass = both(/^\S{6,12}$/, /[A-Z]/, /[a-z]/, /\d/, /[@#$%&*!?+=_]/), email = /^[a-z]+([._][a-z]+|\d+)@[a-z]+\.[a-z]+$/;
const longCap = /^([A-Z][a-z]{8,13}[!?]?|[A-Z]{9,14}|[a-z]{9,14}_\d\d)$/;
const medMix = either(lower(5, 7), caps, wordNum, camel, punct, /^\d{3,4}$/);
const hardMix = either(lower(7, 10), mixed, dates, two, hyphen, contr, code);
const insMix = either(lower(9, 14), rcase, sym, pass, email, longCap);
const rules = [
  [/^[asdfjkl]+$/, /^[asdfghjkl]{2,}$/, /^[qwertyuiop]{2,}$/, both(/^[a-z]+$/, /[zxcvbnm]/), lower(3, 4), name,
    /^([A-Za-z]|([A-Z][a-z]|[a-z][A-Z]))$/, num2, either(lower(3, 5), num2), either(lower(3, 5), name, num2)],
  [lower(5, 6), lower(5, 7), both(name, len(4, 7)), both(caps, len(4, 7)), /^\d{2,4}$/, wordNum, camel, punct, medMix, medMix],
  [lower(7, 8), two, contr, hyphen, dates, code, lower(8, 10), mixed, hardMix, hardMix],
  [lower(9, 11), lower(10, 14), sym, rcase, longCap, pass, email, either(sym, pass, dates, code, rcase), insMix, insMix],
];
const typable = t => { assert(t && t === t.trim() && /^[ -~]+$/.test(t) && !t.includes('  '), JSON.stringify(t)); assert(!BAD.test(t), t); };

C.sectors.forEach((s, si) => s.levels.forEach((l, li) => {
  let recent = [], seen = new Set();
  const lens = [[], []];
  for (let i = 0; i < 500; i++) {
    const avoid = new Set(recent.slice(-(l.max - 1) || recent.length).map(t => t[0].toLowerCase()));
    const progress = i % 2;
    const t = C.next(si, li, { avoid, recent, weak: { e: 0.8 }, progress, rng });
    const at = `${s.id} ${li + 1}: "${t}"`;
    typable(t);
    const rule = rules[si][li];
    assert(rule.test ? rule.test(t) : rule(t), 'rule ' + at);
    assert(!avoid.has(t[0].toLowerCase()), 'avoid ' + at);
    assert(!recent.includes(t), 'recent ' + at);
    recent = [...recent, t].slice(-8);
    seen.add(t);
    lens[progress].push(t.length);
  }
  const mean = a => a.reduce((x, y) => x + y) / a.length;
  assert(mean(lens[1]) >= mean(lens[0]) - 0.15, `length ${s.id} ${li + 1}`);
  assert(seen.size >= 20, `variety ${s.id} ${li + 1}: ${seen.size}`);
  if (process.argv.includes('-v')) console.log(s.id, li + 1, seen.size, [...seen].slice(0, 12).join(' | '));
}));

// Impossible requests still give a text; no options at all works too.
const all = new Set('abcdefghijklmnopqrstuvwxyz0123456789');
typable(C.next(0, 0, { avoid: all, rng }));
typable(C.next(1, 1));
// Only one free first letter: it must be found.
all.delete('z');
for (let i = 0; i < 20; i++) assert.strictEqual(C.next(1, 1, { avoid: all, rng })[0], 'z');
// Weak keys appear more often.
const share = weak => { let n = 0; for (let i = 0; i < 1500; i++) n += /z/.test(C.next(0, 4, { weak, rng })); return n; };
assert(share({ z: 1 }) > share({}) * 1.5);

C.sectors.forEach((s, si) => {
  const all = new Set();
  let before = [];
  for (let i = 0; i < 200; i++) {
    const p = C.bossPhrases(si, rng);
    assert(!p.some(x => before.includes(x)), 'boss repeats ' + s.id);
    before = p;
    p.forEach(x => all.add(x));
    assert.strictEqual(p.length, s.levels[9].boss.phrases);
    assert.strictEqual(new Set(p).size, p.length);
    p.forEach(typable);
    if (!i && process.argv.includes('-v')) console.log(p.join(' | '));
  }
  assert(all.size >= 24, 'boss phrases ' + s.id + all.size);
});
// ---------- Practice ----------
const verbose = process.argv.includes('-v');
const sets = [['f', 'j'], ['q'], ['x', 'z'], ['e', 'r', 't'], ['X'], ['A', 'B'], ['7'], ['3', '8', '0'], [';'], ['#', '('], ["'"], ['-'], [' '], ['\\'], ['q', 'P', '4', '!'], ['a', 'a', 'é', '', 'ab', null], [], [..."abcdefghijklmnopqrstuvwxyz"]];
for (const keys of sets) for (const progress of [0, 0.5, 1]) {
  const recent = [], seen = new Set(), real = keys.filter(k => k && /^[ -~]$/.test(k));
  let rich = 0;
  for (let i = 0; i < 120; i++) {
    const avoid = new Set(recent.slice(-3).map(t => t[0].toLowerCase()));
    const t = C.practice({ keys, avoid, recent: recent.slice(-8), progress, rng }), at = `practice ${keys} ${progress}: "${t}"`;
    typable(t);
    assert(t.length >= 2 && t.length <= 12, at);
    assert(!avoid.has(t[0].toLowerCase()), 'avoid ' + at);
    assert(!recent.slice(-8).includes(t), 'recent ' + at);
    rich += real.some(k => t.includes(k));
    recent.push(t); seen.add(t);
  }
  assert(!real.length || rich >= 114, `practice ${keys} ${progress}: only ${rich}`);
  assert(seen.size >= 25, `practice variety ${keys} ${progress}: ${seen.size}`);
  if (verbose) console.log('practice', keys.join(''), progress, rich, seen.size, [...seen].slice(0, 12).join(' | '));
}
typable(C.practice());
typable(C.practice({ keys: ['a'], avoid: new Set('abcdefghijklmnopqrstuvwxyz') }));

// ---------- Minions ----------
const tiny = [/^[a-z]{3,5}$/, either(lower(3, 5), /^[A-Z][a-z]{2,4}$/, /^\d{3,4}$/, /^[a-z]{3,4}\d$/), /^[A-Za-z0-9:-]{3,5}$/, /^[!-~]{3,5}$/];
tiny.forEach((rule, si) => {
  let recent = [];
  const seen = new Set();
  for (let i = 0; i < 500; i++) {
    const avoid = new Set(recent.slice(-4).map(t => t[0].toLowerCase())), t = C.minion(si, { avoid, recent, rng });
    typable(t);
    assert(t.length >= 3 && t.length <= 5 && (rule.test ? rule.test(t) : rule(t)), `minion ${si} "${t}"`);
    assert(!avoid.has(t[0].toLowerCase()) && !recent.includes(t), `minion avoid ${si} "${t}"`);
    recent = [...recent, t].slice(-8);
    seen.add(t);
  }
  assert(seen.size > 150);
  if (verbose) console.log('minion', si, [...seen].slice(0, 20).join(' | '));
});
typable(C.minion(9));

// ---------- Story ----------
assert.strictEqual(C.story.length, 4);
for (const two of [...C.story, C.ending]) {
  assert.strictEqual(two.length, 2);
  for (const x of two) { typable(x); assert(/^[A-Z].*[.!]$/.test(x) && x.length < 100, x); }
}
console.log('content ok,', C.words.length, 'words');
