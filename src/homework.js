// Maths homework: 8 tasks a day, typed on a number pad. The level adapts to how it goes.
// A grown-up can turn on "homework before play": then the game starts with today's homework.
const $ = (id) => document.getElementById(id);
const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const HW_TASKS = 8;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

// each maker returns { q, a } where q is the text and a the whole-number answer
function addSub(max) {
  if (Math.random() < 0.5) { const a = R(1, max - 1), b = R(1, max - a); return { q: `${a} + ${b} = ?`, a: a + b }; }
  const a = R(2, max), b = R(1, a - 1); return { q: `${a} − ${b} = ?`, a: a - b };
}
function missing(max) {
  const a = R(1, max - 2), b = R(1, max - a);
  return Math.random() < 0.5 ? { q: `${a} + ? = ${a + b}`, a: b } : { q: `${a + b} − ? = ${a}`, a: b };
}
function times(tables) { const n = pick(tables), k = R(1, 10); return Math.random() < 0.5 ? { q: `${n} × ${k} = ?`, a: n * k } : { q: `${k} × ${n} = ?`, a: n * k }; }
function divide(tables) { const n = pick(tables), k = R(1, 10); return { q: `${n * k} : ${n} = ?`, a: k }; }
function twoStep() { const a = R(2, 9), b = R(2, 9), c = R(1, 20); return Math.random() < 0.5 ? { q: `${a} × ${b} + ${c} = ?`, a: a * b + c } : { q: `${c + a * b} − ${a} × ${b} = ?`, a: c }; }
function tens() { const a = R(1, 9) * 10 + R(0, 9) * 100, b = R(1, 9) * 10; return Math.random() < 0.5 || a < b ? { q: `${a} + ${b} = ?`, a: a + b } : { q: `${a} − ${b} = ?`, a: a - b }; }
function story(t, level) {
  const s = pick(t.hwStories);
  return s(level >= 3 ? R(2, 5) : R(2, 9), level >= 3 ? R(2, 6) : R(1, 9), level);
}

// logic tasks: patterns, cat balances, heads and paws, digits, the odd one out, "I thought of a number"
function logic(t, level) {
  const L = t.hwLogic, hard = level >= 5;
  const kinds = ['seq', 'balance', 'more', 'odd', 'think', 'clock'].concat(level >= 4 ? ['legs', 'digits'] : []).concat(hard ? ['seq', 'balance', 'legs'] : []);
  const k = pick(kinds);
  if (k === 'seq') {
    const v = hard ? pick(['step', 'down', 'double', 'alt', 'fib', 'square']) : pick(['step', 'step', 'down', 'double']);
    let a;
    if (v === 'step') { const s = R(2, hard ? 12 : 6), b = R(1, 20); a = [0, 1, 2, 3, 4].map((n) => b + n * s); }
    if (v === 'down') { const s = R(2, hard ? 9 : 5), b = R(5 * s, 5 * s + 30); a = [0, 1, 2, 3, 4].map((n) => b - n * s); }
    if (v === 'double') { const b = R(1, hard ? 6 : 3); a = [0, 1, 2, 3, 4].map((n) => b * 2 ** n); }
    if (v === 'alt') { const x = R(3, 9), y = R(1, x - 1), b = R(1, 10); a = [b]; for (let n = 1; n < 6; n++) a.push(a[n - 1] + (n % 2 ? x : -y)); }
    if (v === 'fib') { const x = R(1, 3), y = R(1, 4); a = [x, y]; while (a.length < 6) a.push(a[a.length - 1] + a[a.length - 2]); }
    if (v === 'square') { const b = R(1, 3); a = [0, 1, 2, 3, 4].map((n) => (b + n) ** 2); }
    const ans = a.pop();
    return { q: L.seq(a.join(', ')), a: ans };
  }
  if (k === 'balance') {
    const c = R(2, hard ? 15 : 9), d = R(2, hard ? 15 : 9);
    if (!hard) return { q: L.balance2(2 * c, c + d), a: d };
    const m = R(2, 12);
    return { q: L.balance3(3 * c, c + d, d + m), a: m };
  }
  if (k === 'more') { const x = R(2, hard ? 25 : 10), d = R(1, hard ? 12 : 6); return { q: L.more(d, 2 * x + d), a: x }; }
  if (k === 'odd') {
    const n = hard ? pick([3, 4, 6, 7]) : pick([2, 5, 10]);
    const set = new Set(); while (set.size < 3) set.add(n * R(2, 12));
    let odd; do { odd = R(5, n * 12); } while (odd % n === 0);
    const all = [...set, odd].sort(() => Math.random() - 0.5);
    return { q: L.odd(all.join(', ')), a: odd };
  }
  if (k === 'think') {
    const x = R(2, hard ? 15 : 12);
    if (!hard) { const p = R(3, 20); return { q: L.think1(p, x + p), a: x }; }
    const m = R(2, 5), s = R(1, 9);
    return { q: L.think2(m, s, x * m - s), a: x };
  }
  if (k === 'clock') { const st = R(hard ? 8 : 1, hard ? 11 : 6), d = R(2, hard ? 6 : 5); const e = ((st + d - 1) % 12) + 1; return { q: L.clock(st, d), a: e }; }
  if (k === 'legs') { const h = R(3, hard ? 12 : 6), c = R(1, h - 1); return { q: L.legs(h, 4 * c + 2 * (h - c)), a: c }; }
  if (k === 'digits') {
    if (Math.random() < 0.5) { const ds = new Set(); while (ds.size < 3) ds.add(R(1, 9)); const d = [...ds].sort((x, y) => y - x); return { q: L.bigNum([...ds].join(', ')), a: d[0] * 10 + d[1] }; }
    const n = R(100, 999); return { q: L.digitSum(n), a: [...String(n)].reduce((x, y) => x + +y, 0) };
  }
  return addSub(100);
}
function bigTimes() { const a = R(11, 49), b = R(2, 9); return { q: `${a} × ${b} = ?`, a: a * b }; }
function hundreds() { const a = R(120, 899), b = R(15, 99); return Math.random() < 0.5 ? { q: `${a} + ${b} = ?`, a: a + b } : { q: `${a} − ${b} = ?`, a: a - b }; }

export const MAX_LEVEL = 8, START_LEVEL = 3;
export function makeTask(t, level) {
  const T2 = [2, 3, 4, 5, 10], ALL = [2, 3, 4, 5, 6, 7, 8, 9, 10];
  const lg = () => logic(t, level);
  const by = {
    1: [() => addSub(10), () => addSub(20), () => addSub(20), () => missing(10), () => story(t, 1)],
    2: [() => addSub(20), () => addSub(100), () => missing(20), () => story(t, 2), lg],
    3: [() => addSub(100), () => missing(100), () => times(T2), () => story(t, 3), lg, lg],
    4: [() => times(ALL), () => divide(T2), () => twoStep(), () => story(t, 4), lg, lg],
    5: [() => times(ALL), () => divide(ALL), () => tens(), lg, lg, lg],
    6: [() => twoStep(), () => divide(ALL), () => hundreds(), lg, lg, lg],
    7: [() => bigTimes(), () => twoStep(), () => hundreds(), lg, lg, lg, lg],
    8: [() => bigTimes(), () => hundreds(), () => divide(ALL), lg, lg, lg, lg, lg],
  };
  return pick(by[Math.max(1, Math.min(MAX_LEVEL, level))])();
}

export class Homework {
  constructor(life) { this.L = life; }
  get game() { return this.L.game; }
  get st() { const e = this.L.extra; if (!e.hw || typeof e.hw !== 'object') e.hw = { level: START_LEVEL, days: 0, v: 2 }; if (!Number.isFinite(e.hw.level)) e.hw.level = START_LEVEL; if (e.hw.v !== 2) { e.hw.v = 2; e.hw.level = Math.max(e.hw.level, START_LEVEL + 1); } return e.hw; }
  get doneToday() { return this.st.done === today(); }
  needed() { return !!this.game.settings.hwGate && !this.doneToday; }

  // start today's homework (or practice once it is done). `forced`: the grown-up setting, no way out until done
  start(forced) {
    const t = this.game.t;
    this.run = { forced: !!forced, practice: this.doneToday, i: 0, right: 0, results: [], typed: '', tries: 0, streak: 0 };
    this.run.task = makeTask(t, this.st.level);
    this.show();
  }

  show(note) {
    const g = this.game, t = g.t, L = this.L, r = this.run;
    const dots = Array.from({ length: HW_TASKS }, (_, k) => (k < r.results.length ? (r.results[k] ? '🟢' : '🟠') : k === r.i ? '🔵' : '⚪')).join('');
    const pad = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✔'].map((k) => `<button class="small${k === '✔' ? ' ok' : ''}" data-k="${k}">${k}</button>`).join('');
    const title = `📝 ${r.practice ? t.hwPractice : t.hwTitle} · ${t.hwLevel(this.st.level)}`;
    L.ui(title, note || (r.forced ? t.hwForced : t.hwInfo), r.forced ? [] : [[t.close, () => this.close(), 'bye']],
      `<div class="hwdots">${dots}</div><div class="question hwq${r.task.q.length > 24 ? ' long' : ''}">${r.task.q}</div><div class="hwans">${r.typed || '&nbsp;'}</div><div class="hwpad">${pad}</div>`);
    for (const b of $('lifeBody').querySelectorAll('.hwpad button')) b.onclick = () => this.press(b.dataset.k);
    L.keyHook = (code) => this.key(code);
  }
  key(code) {
    if (code === 'Escape') { if (!this.run.forced) this.close(true); return; }
    const m = /^(?:Digit|Numpad)(\d)$/.exec(code);
    if (m) this.press(m[1]);
    else if (code === 'Backspace') this.press('⌫');
    else if (code === 'Enter' || code === 'NumpadEnter' || code === 'KeyF') this.press('✔');
  }
  press(k) {
    const r = this.run;
    if (!r) return;
    if (k === '⌫') r.typed = r.typed.slice(0, -1);
    else if (k === '✔') { if (r.typed) { this.check(); return; } }
    else if (r.typed.length < 4) r.typed = (r.typed === '0' ? '' : r.typed) + k;
    const a = $('lifeBody').querySelector('.hwans'); if (a) a.innerHTML = r.typed || '&nbsp;';
  }
  check() {
    const g = this.game, t = g.t, r = this.run, st = this.st;
    const ok = Number(r.typed) === r.task.a;
    if (!ok && r.tries === 0) { r.tries = 1; r.typed = ''; g.audio.hit(); r.streak = 0; this.show(t.hwTryAgain); return; }
    const first = ok && r.tries === 0;
    r.results.push(first);
    if (first) { r.right++; r.streak++; g.audio.coin(); } else g.audio.hit();
    // the level follows how it goes: 3 right in a row moves up, a miss after two tries moves down
    if (first && r.streak >= 3 && st.level < MAX_LEVEL) { st.level++; r.streak = 0; r.up = true; }
    if (!ok && st.level > START_LEVEL) { st.level--; r.streak = 0; }
    this.L.store();
    const note = ok ? (r.tries ? t.hwRightNow : pick(t.hwPraise)) : t.hwShow(r.task.q.replace('?', r.task.a));
    r.i++; r.typed = ''; r.tries = 0;
    if (r.i >= HW_TASKS) { this.finish(note); return; }
    r.task = makeTask(t, st.level);
    this.show(note + (r.up ? ' ' + t.hwLevelUp : ''));
    r.up = false;
  }
  finish(note) {
    const g = this.game, t = g.t, L = this.L, r = this.run, st = this.st;
    let msg = `${note} ${t.hwDone(r.right, HW_TASKS)}`;
    if (!r.practice) {
      st.done = today(); st.days = (st.days || 0) + 1;
      L.coins += 10; g.stars += 3; L.store();
      msg += ' ' + t.hwReward;
      g.stickers?.add('homework');
      if (st.days >= 5) g.stickers?.add('homework5');
      const koko = g.cats.find((c) => c.kind === 'parrot'); if (koko && koko.say) koko.say(t.hwKoko, g);
      g.updateHUD(); g.writeSave?.();
    }
    g.audio.jingle();
    L.keyHook = null;
    L.ui(`📝 ${t.hwTitle}`, msg, [[t.hwMore, () => this.start(false)], [r.forced ? t.hwToPlay : t.close, () => this.close(), 'bye']], `<div class="diploma">${r.right >= 6 ? '🌟' : '👍'}</div>`);
  }
  close(esc) { this.run = null; this.L.keyHook = null; this.L.closeUI(esc); }
}
