// The megacity's big places come alive: signs, chalk boards and teachers in the school,
// lessons at a desk, the pool, the canteen, and the shop counters in the mall. Original code, MIT.
import * as THREE from 'three';
import { inWater } from './world.js';
import { buildFigure } from './people.js';
import { mulberry32 } from './noise.js';
import { makeTask } from './homework.js';

const $ = (id) => document.getElementById(id);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export const SUBJECTS = ['math', 'lang', 'english', 'nature', 'world', 'safety', 'art', 'music', 'cats'];
const QUESTIONS = 5;
const GRADE = [2, 4, 6, 8, 10, 12]; // the Ukrainian 12-point scale, by right answers out of 5
const FACE = { n: Math.PI, s: 0, e: Math.PI / 2, w: -Math.PI / 2 }; // rotation.y so the front looks that way

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function fitText(g, text, maxW, size, weight = 900) {
  let s = size;
  do { g.font = `${weight} ${s}px sans-serif`; s -= 2; } while (g.measureText(text).width > maxW && s > 10);
}
function signTex(text, sub, bg, fg) {
  return canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    fitText(g, text, w - 40, sub ? 62 : 74);
    g.fillText(text, w / 2, sub ? h * 0.4 : h / 2 + 4);
    if (sub) { fitText(g, sub, w - 40, 30, 700); g.fillText(sub, w / 2, h * 0.78); }
  });
}
function boardTex(icon, title, doodle) {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#7a4a24'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2f5a3c'; g.fillRect(10, 10, w - 20, h - 20);
    g.fillStyle = 'rgba(255,255,255,.06)'; for (let i = 0; i < 40; i++) g.fillRect(Math.random() * w, Math.random() * h, 40, 3);
    g.fillStyle = '#f4f4ea'; g.textAlign = 'center'; g.textBaseline = 'middle';
    fitText(g, `${icon} ${title}`, w - 60, 52, 800);
    g.fillText(`${icon} ${title}`, w / 2, 70);
    g.fillStyle = '#ffe9a8';
    fitText(g, doodle, w - 60, 46, 700);
    g.fillText(doodle, w / 2, 165);
    g.fillStyle = '#fff'; g.fillRect(w - 90, h - 26, 30, 8);
  });
}

export class Campus {
  constructor(game) {
    this.game = game;
    const c = game.world.campus;
    this.data = c;
    this.group = new THREE.Group();
    game.scene.add(this.group);
    this.signs = [];
    for (const s of c.signs) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.w / 4), new THREE.MeshBasicMaterial({ transparent: false }));
      m.position.set(s.x, s.y, s.z); m.rotation.y = FACE[s.face];
      this.group.add(m); this.signs.push({ m, key: s.key });
    }
    this.boards = [];
    this.teachers = [];
    const rand = mulberry32(game.world.seed ^ 0x5c401);
    for (const r of c.rooms) {
      const b = r.board;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.w / 2), new THREE.MeshBasicMaterial());
      m.position.set(b.x, b.y, b.z); m.rotation.y = FACE[b.face];
      this.group.add(m); this.boards.push({ m, id: r.id });
      const f = buildFigure(rand, false);
      f.g.position.set(r.teacher[0], r.y, r.teacher[1]);
      f.g.rotation.y = r.yaw + Math.PI; // facing the class
      this.group.add(f.g);
      this.teachers.push({ g: f.g, room: r });
    }
    this.relabel();
  }

  relabel() {
    const t = this.game.t;
    const SIGN = { school: ['#2f6fd6', '#fff'], pool: ['#18a8c8', '#fff'], mall: ['#e8447a', '#fff'], bc: ['#24324d', '#cfe6ff'] };
    for (const s of this.signs) {
      const [bg, fg] = SIGN[s.key];
      if (s.m.material.map) s.m.material.map.dispose();
      s.m.material.map = signTex(t.campusSigns[s.key][0], t.campusSigns[s.key][1], bg, fg);
      s.m.material.needsUpdate = true;
    }
    for (const b of this.boards) {
      const sub = t.subjects[b.id];
      if (b.m.material.map) b.m.material.map.dispose();
      b.m.material.map = boardTex(sub[1], sub[0], sub[2]);
      b.m.material.needsUpdate = true;
    }
  }

  dispose() {
    this.game.scene.remove(this.group);
    this.group.traverse((o) => { if (o.material && o.material.map) o.material.map.dispose(); });
  }

  get L() { return this.game.life; }
  get st() {
    const e = this.L.extra;
    if (!e.school || typeof e.school !== 'object') e.school = {};
    const s = e.school;
    if (!s.grades || typeof s.grades !== 'object') s.grades = {};
    if (!Array.isArray(s.seen)) s.seen = [];
    if (!s.paid || typeof s.paid !== 'object' || s.paid.day !== today()) s.paid = { day: today(), list: [] };
    return s;
  }

  roomAt(p) {
    for (const r of this.data.rooms) if (p.x >= r.x0 && p.x < r.x1 && p.z >= r.z0 && p.z < r.z1 && Math.abs(p.y - r.y) < 1.2) return r;
    return null;
  }

  // what you can do here: sit at a desk, have lunch, look at the timetable, buy things in the mall
  action() {
    const g = this.game, t = g.t, p = g.player.pos;
    if (g.riding) return null;
    const r = this.roomAt(p);
    if (r) {
      let best = null, bd = 1.3;
      for (const s of r.seats) { const d = Math.hypot(s[0] - p.x, s[1] - p.z); if (d < bd) { bd = d; best = s; } }
      if (best) return [t.sitDown(t.subjects[r.id][0]), () => this.sit(r, best)];
    }
    for (const c of this.data.counters) {
      if (Math.abs(c.y - p.y) > 1.2 || Math.hypot(c.x - p.x, c.z - p.z) > 1.9) continue;
      return [t.counters[c.kind], () => this.counter(c.kind)];
    }
    return null;
  }

  update(dt) {
    const g = this.game, p = g.player.pos;
    for (const tc of this.teachers) tc.g.visible = Math.abs(tc.room.y - p.y) < 12 && Math.hypot(tc.g.position.x - p.x, tc.g.position.z - p.z) < 50;
    this.slow = (this.slow || 0) - dt;
    if (this.slow > 0) return;
    this.slow = 0.5;
    if (inWater(g.world, p) && this.data.pools.some((q) => p.x >= q.x0 && p.x < q.x1 && p.z >= q.z0 && p.z < q.z1)) {
      if (!this.swam) { this.swam = true; g.toast(g.t.poolHello, 4); g.stickers?.add('pool'); }
    }
    if (p.y > 40 && !g.riding) g.stickers?.add('skyscraper');
  }

  // ---------- lessons ----------
  sit(room, seat) {
    const g = this.game, pl = g.player;
    pl.pos.set(seat[0], room.y, seat[1]); pl.vel.set(0, 0, 0);
    pl.yaw = room.yaw; pl.pitch = -0.12;
    g.audio.bell();
    this.lesson = { room, id: room.id, i: 0, right: 0, results: [], qs: this.makeQuestions(room.id) };
    this.intro();
  }

  makeQuestions(id) {
    const t = this.game.t;
    if (id === 'math') {
      const level = this.L.hw ? this.L.hw.st.level : 2;
      return Array.from({ length: QUESTIONS }, () => {
        const task = makeTask(t, level), a = task.a;
        const wrong = new Set();
        for (const d of shuffle([1, 2, -1, -2, 10, 3, -3])) { const v = a + d; if (v >= 0 && v !== a) wrong.add(v); if (wrong.size >= 2) break; }
        return [task.q, String(a), ...[...wrong].map(String)];
      });
    }
    if (id === 'english') {
      const words = shuffle(t.wordPairs).slice(0, QUESTIONS);
      return words.map(([ask, ans]) => {
        const others = shuffle(t.wordPairs.filter((w) => w[1] !== ans)).slice(0, 2).map((w) => w[1]);
        return [t.wordQ(ask), ans, ...others];
      });
    }
    return shuffle(t.lessons[id]).slice(0, QUESTIONS);
  }

  intro() {
    const g = this.game, t = g.t, l = this.lesson, sub = t.subjects[l.id];
    this.L.ui(`${sub[1]} ${t.lessonTitle(sub[0])}`, pick(t.teacherHello), [
      [t.lessonStart, () => this.ask()],
      [t.lessonLeave, () => this.leave(), 'bye'],
    ], `<div class="diploma">${sub[1]}</div>`);
  }

  ask(note) {
    const g = this.game, t = g.t, l = this.lesson;
    if (l.i >= l.qs.length) { this.finish(note); return; }
    const [q, ok, ...wrong] = l.qs[l.i];
    const sub = t.subjects[l.id];
    const dots = Array.from({ length: QUESTIONS }, (_, k) => (k < l.results.length ? (l.results[k] ? '🟢' : '🟠') : k === l.i ? '🔵' : '⚪')).join('');
    this.L.ui(`${sub[1]} ${sub[0]} · ${l.i + 1}/${QUESTIONS}`, note || t.quizInfo, shuffle([ok, ...wrong]).map((ans) => [ans, () => {
      l.i++;
      const right = ans === ok;
      l.results.push(right);
      if (right) { l.right++; g.audio.star(); this.ask(pick(t.lessonPraise)); } else { g.audio.hit(); this.ask(t.wrong(ok)); }
    }]), `<div class="hwdots">${dots}</div><p class="question">${q}</p>`);
  }

  finish(note) {
    const g = this.game, t = g.t, l = this.lesson, st = this.st, sub = t.subjects[l.id];
    const grade = GRADE[Math.max(0, Math.min(5, Math.round(l.right * 5 / QUESTIONS)))];
    st.grades[l.id] = grade;
    if (!st.seen.includes(l.id)) st.seen.push(l.id);
    let msg = `${note ? note + ' ' : ''}${t.lessonGrade(grade)}`;
    if (!st.paid.list.includes(l.id)) {
      st.paid.list.push(l.id);
      const coins = 2 + Math.floor(l.right / 2);
      this.L.coins += coins;
      if (l.right >= 3) g.stars += 1;
      msg += ' ' + t.lessonReward(coins, l.right >= 3);
    } else msg += ' ' + t.lessonPractice;
    this.L.store();
    g.stickers?.add('lesson');
    if (SUBJECTS.every((s) => st.seen.includes(s))) g.stickers?.add('allLessons');
    g.audio.bell();
    g.updateHUD(); g.writeSave?.();
    const koko = g.cats.find((c) => c.kind === 'parrot'); if (koko && koko.say && grade >= 10) koko.say(t.kokoGrade(grade), g);
    this.L.ui(`${sub[1]} ${t.lessonTitle(sub[0])}`, msg, [
      [t.lessonAgain, () => { l.i = 0; l.right = 0; l.results = []; l.qs = this.makeQuestions(l.id); g.audio.bell(); this.ask(); }],
      [t.lessonLeave, () => this.leave(), 'bye'],
    ], `<div class="diploma">${grade >= 10 ? '🌟' : grade >= 6 ? '👍' : '💪'} ${grade}</div>`);
  }

  leave() { this.lesson = null; this.L.closeUI(); }

  // the school diary: the last grade in every subject
  diary() {
    const g = this.game, t = g.t, st = this.st;
    const rows = SUBJECTS.map((id) => `<tr><td>${t.subjects[id][1]} ${t.subjects[id][0]}</td><td><b>${st.grades[id] || '—'}</b></td></tr>`).join('');
    this.L.ui(t.diaryTitle, t.diaryInfo, [[t.back, () => this.timetable()], [t.close, () => this.L.closeUI(), 'bye']], `<table class="diary">${rows}</table>`);
  }

  timetable() {
    const g = this.game, t = g.t, L = this.L;
    L.ui(t.timetableTitle, t.timetableInfo, [
      [t.diaryOpen, () => this.diary()],
      [t.schoolOpen, () => L.openSchool()],
      [t.close, () => L.closeUI(), 'bye'],
    ], `<p class="tt">${t.timetableFloors.map((f) => `<span>${f}</span>`).join('')}</p>`);
  }

  // ---------- counters: the canteen, the timetable, the mall ----------
  counter(kind) {
    const g = this.game, t = g.t, L = this.L;
    if (kind === 'timetable') return this.timetable();
    if (kind === 'clothes') return L.shopList('hats');
    if (kind === 'furniture') return L.shopList('home');
    if (kind === 'decor' || kind === 'toys') return L.shopDecor();
    if (kind === 'pets') return L.openShop();
    if (kind === 'market') return L.openMarket();
    if (kind === 'cinema') return this.cinema();
    // canteen and ice cream: free food that makes you feel good
    g.player.hp = g.maxHp || 10;
    g.audio.crunch();
    g.toast(pick(kind === 'canteen' ? t.canteenEat : t.iceEat), 4);
    g.updateHUD();
  }

  cinema() {
    const g = this.game, t = g.t, L = this.L, film = pick(t.films);
    let k = 0;
    const show = () => {
      const [pic, line] = film.scenes[k];
      L.ui(`🎬 ${film.title}`, line, [[t.cinemaLeave, () => L.closeUI(), 'bye']], `<div class="film">${pic}</div>`);
    };
    show();
    clearInterval(L.timer);
    L.timer = setInterval(() => {
      k++;
      if (k >= film.scenes.length) { clearInterval(L.timer); L.timer = null; g.audio.jingle(); L.ui(`🎬 ${film.title}`, t.cinemaEnd, [[t.close, () => L.closeUI(), 'bye']], '<div class="film">👏🍿</div>'); return; }
      show();
    }, 2800);
  }
}

