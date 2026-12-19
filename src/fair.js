// The festival with a fair: every other game day the fairground near the board comes alive.
// People gather and dance, there are contests (ring toss, dance, harvest show, a race around flags),
// a fair stall pays more for your harvest, and fireworks go up in the evening.
import * as THREE from 'three';
import { makeLabel } from './cats.js';
import { CROPS } from './farm.js';

const $ = (id) => document.getElementById(id);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
export const CONTESTS = ['toss', 'dance', 'show', 'race'];
const PRIZE = { toss: 6, dance: 6, race: 8 };
const SHOW_PRIZE = [12, 7, 4];
const MOVES = ['👏', '🙌', '🦶', '🌀'];
const FLAGS = 6;

export class Fair {
  constructor(game) { this.game = game; this.guests = []; this.race = null; this.fwT = 0; }
  get L() { return this.game.life; }
  get day() { return this.L.extra.day || 0; }
  get on() { return this.day % 2 === 0; }
  won() { const L = this.L; if (!L.extra.fair || L.extra.fair.day !== this.day) L.extra.fair = { day: this.day, won: [] }; return L.extra.fair.won; }

  // `square`: in the city the fair is held around the fountain on the central square
  setup(center, square) {
    const g = this.game;
    this.center = center.clone();
    this.square = !!square;
    const grp = this.grp = new THREE.Group(); grp.position.copy(center); g.scene.add(grp);
    const box = (w, h, d, c, x, y, z, parent = grp) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(c)); m.position.set(x, y, z); parent.add(m); return m; };
    // corner poles with bunting (on the square the street lamps hold it)
    const cols = ['#e84a5f', '#ffd23f', '#3a86ff', '#06d6a0', '#8338ec', '#ff7f50'];
    const corners = square ? [[-5, -5], [5, -5], [5, 5], [-5, 5]] : [[-4, -4], [4, -4], [4, 4], [-4, 4]], top = square ? 3.4 : 2.75;
    if (!square) for (const [x, z] of corners) box(0.15, 3, 0.15, '#8a5a2b', x, 1.5, z);
    for (let k = 0; k < 4; k++) {
      const [x0, z0] = corners[k], [x1, z1] = corners[(k + 1) % 4], n = square ? 15 : 12;
      for (let i = 1; i < n; i++) {
        const f = i / n, sag = Math.sin(f * Math.PI) * 0.5;
        const m = box(0.35, 0.4, 0.05, cols[(i + k) % cols.length], x0 + (x1 - x0) * f, top - sag, z0 + (z1 - z0) * f);
        m.rotation.y = Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2;
      }
    }
    this.riders = [];
    if (!square) this.makeCarousel(grp, box);
    this.makeStalls(grp, box, cols);
  }
  makeCarousel(grp, box) {
    // carousel with little cats going round
    const car = this.carousel = new THREE.Group(); grp.add(car);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.25, 20), lam('#ffe0b3')); base.position.y = 0.12; car.add(base);
    box(0.15, 2.6, 0.15, '#ffd23f', 0, 1.4, 0, car);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2, 0.9, 12), lam('#e84a5f')); roof.position.y = 3.05; car.add(roof);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2, r = new THREE.Group(); r.position.set(Math.cos(a) * 1.2, 0.9, Math.sin(a) * 1.2); r.rotation.y = -a; car.add(r);
      const c = ['#9aa3ad', '#3c3c46', '#f2f2f2', '#ffb347'][i];
      box(0.05, 1.8, 0.05, '#ffffff', 0, 0.4, 0, r);
      box(0.3, 0.3, 0.6, c, 0, 0, 0, r); box(0.3, 0.3, 0.3, c, 0, 0.2, 0.35, r);
      box(0.08, 0.12, 0.06, c, -0.09, 0.4, 0.35, r); box(0.08, 0.12, 0.06, c, 0.09, 0.4, 0.35, r);
      box(0.06, 0.06, 0.35, c, 0, 0.1, -0.45, r);
      this.riders.push(r);
    }
  }
  makeStalls(grp, box, cols) {
    const center = this.center, sq = this.square;
    // stalls on the corners (on the square: between the fountain and the benches, facing out)
    this.stalls = {};
    const stall = (id, x, z, color, icon) => {
      const s = new THREE.Group(); s.position.set(x, 0, z); grp.add(s);
      box(1.5, 0.9, 0.7, '#c0703a', 0, 0.45, 0, s);
      for (const px of [-0.7, 0.7]) for (const pz of [-0.3, 0.3]) box(0.08, 2.1, 0.08, '#8a5a2b', px, 1.05, pz, s);
      const r = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.8, 4), lam(color)); r.position.y = 2.45; r.rotation.y = Math.PI / 4; s.add(r);
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), lam(pick(cols))); b.position.set(0.75, 3.1, 0); s.add(b);
      s.rotation.y = sq ? Math.atan2(x, z) : Math.atan2(-x, -z);
      const k = sq ? 1.2 : 0.8;
      this.stalls[id] = { g: s, icon, balloon: b, pos: new THREE.Vector3(center.x + x * k, center.y, center.z + z * k) };
    };
    if (sq) { stall('toss', 0, -5.6, '#e84a5f', '🎯'); stall('dance', 5.6, 0, '#8338ec', '💃'); stall('show', 0, 5.6, '#06d6a0', '🏆'); stall('shop', -5.6, 0, '#ffd23f', '🎪'); }
    else { stall('toss', -3, -3, '#e84a5f', '🎯'); stall('dance', 3, -3, '#8338ec', '💃'); stall('show', -3, 3, '#06d6a0', '🏆'); stall('shop', 3, 3, '#ffd23f', '🎪'); }
    // the race start
    const sp = sq ? [-6.5, 3.5] : [0, 4.3];
    const start = new THREE.Group(); start.position.set(sp[0], 0, sp[1]); grp.add(start);
    box(0.1, 2, 0.1, '#ffffff', 0, 1, 0, start);
    const fl = box(0.7, 0.45, 0.04, '#1f2a44', 0.38, 1.75, 0, start);
    this.stalls.race = { g: start, icon: '🏁', flag: fl, pos: new THREE.Vector3(center.x + sp[0], center.y, center.z + sp[1]) };
    this.relabel();
  }
  relabel() {
    if (!this.grp) return;
    const t = this.game.t;
    for (const [id, s] of Object.entries(this.stalls)) {
      if (s.lbl) s.g.remove(s.lbl);
      s.lbl = makeLabel(`${s.icon} ${t.fairNames[id]}`, 'rgba(255,255,255,.9)', '#1f2a44');
      s.lbl.position.set(0, id === 'race' ? 2.5 : 3.3, 0); s.g.add(s.lbl);
    }
    if (this.banner) this.grp.remove(this.banner);
    this.banner = makeLabel(this.on ? t.fairToday : t.fairTomorrow, this.on ? 'rgba(232,74,95,.92)' : 'rgba(30,30,50,.6)', '#fff');
    this.banner.position.set(0, 4.2, 0); this.banner.scale.multiplyScalar(1.4); this.grp.add(this.banner);
  }

  // a new game day has started (morning, or after sleeping through the night)
  newDay() {
    this.relabel();
    if (this.on) this.game.toast(this.game.t.fairStarts, 6);
    else this.endCrowd();
  }

  near(maxD) {
    const p = this.game.player.pos;
    let best = null, bd = maxD;
    for (const [id, s] of Object.entries(this.stalls)) { const d = Math.hypot(s.pos.x - p.x, s.pos.z - p.z); if (d < bd && Math.abs(p.y - s.pos.y) < 2.5) { bd = d; best = id; } }
    return best;
  }
  action() {
    const g = this.game, t = g.t;
    if (!this.grp || g.riding || g.guest) return null;
    if (this.race) return null;
    const id = this.near(2.3);
    if (!id) return null;
    if (!this.on) return [`${this.stalls[id].icon} ${t.fairClosed}`, () => g.toast(t.fairWhen, 4)];
    return [`${this.stalls[id].icon} ${t.fairNames[id]}`, () => this.open(id)];
  }
  open(id) {
    if (id === 'toss') this.toss();
    else if (id === 'dance') this.dance();
    else if (id === 'show') this.show();
    else if (id === 'shop') this.shop();
    else if (id === 'race') this.raceCard();
  }
  // a prize is paid once per contest each festival; playing again is just for fun
  win(id, coins, text) {
    const g = this.game, t = g.t, L = this.L, won = this.won();
    let msg = text;
    if (!won.includes(id)) {
      won.push(id); L.store();
      L.pay(coins); msg += ' ' + t.fairPrize(coins);
      g.stickers?.add('fair');
      if (CONTESTS.every((c) => won.includes(c))) { g.stickers?.add('champion'); msg += ' ' + t.fairChampion; }
    } else msg += ' ' + t.fairAgainFun;
    g.audio.jingle();
    this.cheer();
    return msg;
  }
  cheer() { for (const p of this.guests) { p.dance = 3; if (Math.random() < 0.4) p.say(pick(this.game.t.fairCheers), 2); } }
  // what the little status line shows: the race, or your medals while you are at the fair
  hud() {
    if (this.race) return this.raceStatus();
    if (!this.grp || !this.on) return '';
    const p = this.game.player.pos, n = this.won().length;
    return n && Math.hypot(this.center.x - p.x, this.center.z - p.z) < 14 ? `🏅 ${n}/${CONTESTS.length}` : '';
  }

  // ---------- ring toss: stop the moving mark in the green zone ----------
  toss(throws = 5, hits = 0, note) {
    const g = this.game, t = g.t, L = this.L;
    clearInterval(L.timer); L.timer = null;
    if (throws <= 0) {
      const ok = hits >= 3;
      L.ui(`🎯 ${t.fairNames.toss}`, ok ? this.win('toss', PRIZE.toss, t.tossWin(hits)) : t.tossLose(hits), [[t.again, () => this.toss()], [t.close, () => L.closeUI(), 'bye']]);
      return;
    }
    const zone = 35 + Math.random() * 30, w = 16;
    let x = 0, dir = 1;
    const speed = 1.6 + (5 - throws) * 0.25;
    L.ui(`🎯 ${t.fairNames.toss} · ${t.tossLeft(throws)} · ✅ ${hits}`, note || t.tossHelp, [[t.tossThrow, () => {
      clearInterval(L.timer); L.timer = null;
      const hit = x >= zone && x <= zone + w;
      if (hit) g.audio.coin(); else g.audio.hit();
      this.toss(throws - 1, hits + (hit ? 1 : 0), hit ? t.tossHit : t.tossMiss);
    }], [t.close, () => L.closeUI(), 'bye']], `<div class="tossbar"><div class="zone" style="left:${zone}%;width:${w}%"></div><div class="mark" style="left:0%"></div></div>`);
    L.timer = setInterval(() => {
      x += dir * speed; if (x >= 97) { x = 97; dir = -1; } if (x <= 0) { x = 0; dir = 1; }
      const m = $('lifeBody').querySelector('.mark'); if (m) m.style.left = x + '%';
    }, 30);
  }

  // ---------- dance contest: watch the moves, then repeat them ----------
  dance(round = 0) {
    const g = this.game, t = g.t, L = this.L;
    clearInterval(L.timer); L.timer = null;
    if (round >= 3) { L.ui(`💃 ${t.fairNames.dance}`, this.win('dance', PRIZE.dance, t.danceWin), [[t.again, () => this.dance()], [t.close, () => L.closeUI(), 'bye']]); return; }
    const seq = Array.from({ length: 3 + round }, () => pick(MOVES));
    let i = 0;
    const show = (txt) => L.ui(`💃 ${t.fairNames.dance} · ${round + 1}/3`, t.danceWatch, [[t.danceWait, null], [t.close, () => L.closeUI(), 'bye']], `<div class="dancemove">${txt}</div>`);
    show('🎵');
    L.timer = setInterval(() => {
      if (i < seq.length) { show(seq[i]); g.audio.tone(400 + MOVES.indexOf(seq[i]) * 120, 0.15, 'triangle', 0.05); i++; return; }
      clearInterval(L.timer); L.timer = null;
      this.danceInput(seq, [], round);
    }, 900);
  }
  danceInput(seq, got, round) {
    const g = this.game, t = g.t, L = this.L;
    const tap = (m) => {
      const next = got.concat(m);
      if (seq[got.length] !== m) { g.audio.hit(); L.ui(`💃 ${t.fairNames.dance}`, t.danceOops, [[t.again, () => this.dance(round)], [t.close, () => L.closeUI(), 'bye']], `<div class="dancemove">${seq.join(' ')}</div>`); return; }
      g.audio.tone(400 + MOVES.indexOf(m) * 120, 0.15, 'triangle', 0.05);
      if (next.length === seq.length) { this.cheer(); this.dance(round + 1); return; }
      this.danceInput(seq, next, round);
    };
    L.ui(`💃 ${t.fairNames.dance} · ${round + 1}/3`, t.danceRepeat(got.length, seq.length), MOVES.map((m, k) => [`${m} ${t.danceMoves[k]}`, () => tap(m)]).concat([[t.close, () => L.closeUI(), 'bye']]), `<div class="dancemove">${got.join(' ') || '…'}</div>`);
  }

  // ---------- harvest show: bring one thing from your garden, the judges give places ----------
  show() {
    const g = this.game, t = g.t, L = this.L, st = (L.extra.crops && typeof L.extra.crops === 'object') ? L.extra.crops : {};
    const ids = Object.keys(CROPS).filter((id) => st[id] > 0);
    const enter = (id) => {
      st[id]--; L.store();
      const score = CROPS[id].price * 2 + Math.floor(Math.random() * 10);
      const place = score >= 26 ? 0 : score >= 15 ? 1 : 2;
      const text = t.showPlace(place + 1, t.cropNames[id]);
      L.ui(`🏆 ${t.fairNames.show}`, this.win('show', SHOW_PRIZE[place], text), [[t.close, () => L.closeUI(), 'bye']], `<div class="dancemove">${['🥇', '🥈', '🥉'][place]} ${CROPS[id].icon}</div>`);
    };
    const opts = ids.map((id) => [`${CROPS[id].icon} ${t.cropNames[id]} <small>${t.fairHave(st[id])}</small>`, () => enter(id)]);
    opts.push([t.close, () => L.closeUI(), 'bye']);
    L.ui(`🏆 ${t.fairNames.show}`, ids.length ? t.showInfo : t.showNothing, opts);
  }

  // ---------- the fair stall: holiday prices for your harvest, sweets for the pets ----------
  shop(note) {
    const g = this.game, t = g.t, L = this.L, st = (L.extra.crops && typeof L.extra.crops === 'object') ? L.extra.crops : {};
    const ids = Object.keys(CROPS).filter((id) => st[id] > 0);
    const sell = () => { let sum = 0; for (const id of ids) { sum += Math.ceil(CROPS[id].price * 1.5) * st[id]; st[id] = 0; } L.store(); if (sum) { L.pay(sum); g.stickers?.add('market'); } this.shop(sum ? t.marketSold(sum) : ''); };
    const opts = [
      [`🧺 ${t.fairSell} <small>${ids.length ? ids.map((id) => `${CROPS[id].icon}×${st[id]}`).join(' ') : t.fairNoCrops}</small>`, ids.length ? sell : null],
      [`🍭 ${t.fairCandy} <small>3 🪙 · ${t.treatsHave(L.treats)}</small>`, L.coins >= 3 ? () => { if (!L.spend(3)) return; L.extra.treats = L.treats + 3; L.store(); g.audio.coin(); this.shop(t.fairCandyBought); } : null],
      [`🎆 ${t.fairRocket} <small>2 🪙</small>`, L.coins >= 2 ? () => { if (!L.spend(2)) return; L.closeUI(); const c = this.center; g.launchFirework(c.x, c.y + 4, c.z, true); } : null],
      [t.close, () => L.closeUI(), 'bye'],
    ];
    L.ui(`🎪 ${t.fairNames.shop}`, note || t.coinsShop(L.coins), opts);
  }

  // ---------- the race: run through all the flags before time runs out ----------
  raceCard() {
    const t = this.game.t, L = this.L;
    L.ui(`🏁 ${t.fairNames.race}`, t.raceInfo(FLAGS), [[t.raceGo, () => { L.closeUI(); this.startRace(); }], [t.close, () => L.closeUI(), 'bye']]);
  }
  startRace() {
    const g = this.game, w = g.world, c = this.center, pts = [];
    const a0 = Math.random() * Math.PI * 2;
    for (let k = 0; k < FLAGS; k++) {
      const a = a0 + k * Math.PI * 2 / FLAGS;
      let ok = null;
      for (const r of [13, 10, 16, 8]) {
        const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, y = w.groundNear(Math.floor(x), c.y + 4, Math.floor(z));
        if (Math.abs(y - c.y) <= 4) { ok = new THREE.Vector3(x, y, z); break; }
      }
      pts.push(ok || new THREE.Vector3(c.x + Math.cos(a) * 6, c.y, c.z + Math.sin(a) * 6));
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.15, 8, 24), new THREE.MeshBasicMaterial({ color: '#ffd23f' }));
    g.scene.add(ring);
    this.race = { pts, next: 0, left: 50, ring };
    this.placeFlag();
    g.toast(g.t.raceStart(FLAGS), 4);
  }
  placeFlag() { const r = this.race, p = r.pts[r.next]; r.ring.position.set(p.x, p.y + 1.3, p.z); }
  endRace(text) {
    const r = this.race, g = this.game;
    if (!r) return;
    g.scene.remove(r.ring); r.ring.geometry.dispose(); this.race = null;
    if (text) g.toast(text, 6);
  }

  // ---------- people come to the festival ----------
  gather() {
    const g = this.game, c = this.center;
    if (this.guests.length >= 8 || !g.friends) return;
    const busy = new Set([...(g.friends.followers || []), ...(this.L.cafe ? this.L.cafe.queue.map((q) => q.p) : [])]);
    if (g.friends.activity) busy.add(g.friends.activity.p);
    if (this.L.job && this.L.job.targets) for (const r of this.L.job.targets) busy.add(r.p);
    const cand = g.friends.people.filter((p) => !p.remote && !busy.has(p) && !this.guests.includes(p) && (!p.ctl || p.free) && Math.hypot(p.pos.x - c.x, p.pos.z - c.z) < 150);
    if (!cand.length) return;
    const p = pick(cand);
    if (Math.hypot(p.pos.x - c.x, p.pos.z - c.z) > 25 && !p.g.visible) {
      const a = Math.random() * Math.PI * 2, x = c.x + Math.cos(a) * 12, z = c.z + Math.sin(a) * 12;
      p.pos.set(x, g.world.groundNear(Math.floor(x), c.y + 3, Math.floor(z)), z);
    }
    this.guests.push(p);
    const spot = { x: 0, z: 0, t: 0 };
    p.ctl = (dt, pp, game) => {
      if (!this.guests.includes(pp)) return false;
      if (pp.dance > 0) { pp.faceYaw = (pp.faceYaw ?? pp.yaw) + dt * 3; return false; }
      spot.t -= dt;
      if (spot.t <= 0 || (pp.stuckT || 0) > 1.5) {
        const a = Math.random() * Math.PI * 2, r = this.square ? 7.5 + Math.random() * 1.5 : 5 + Math.random() * 3;
        spot.x = c.x + Math.cos(a) * r; spot.z = c.z + Math.sin(a) * r; spot.t = 5 + Math.random() * 6; pp.stuckT = 0;
        if (Math.random() < 0.25) pp.dance = 2 + Math.random() * 2;
      }
      if (Math.hypot(spot.x - pp.pos.x, spot.z - pp.pos.z) < 0.4) { pp.faceYaw = Math.atan2(c.x - pp.pos.x, c.z - pp.pos.z); return false; }
      return pp.stepTo(spot.x, spot.z, 3.4, dt, game.world);
    };
  }
  endCrowd() { const list = this.guests; this.guests = []; for (const p of list) this.game.friends?.release(p); }

  update(dt) {
    if (!this.grp) return;
    const g = this.game, c = this.center, pp = g.player.pos;
    const near = Math.hypot(c.x - pp.x, c.z - pp.z);
    const spin = this.on ? 1 : 0.15;
    if (this.carousel) this.carousel.rotation.y += dt * 0.8 * spin;
    const tt = performance.now() / 400;
    this.riders.forEach((r, i) => { r.position.y = 0.9 + Math.sin(tt + i * 1.6) * 0.2 * spin; });
    for (const s of Object.values(this.stalls)) if (s.balloon) s.balloon.position.y = 3.1 + Math.sin(tt * 0.7 + s.pos.x) * 0.12;
    if (this.stalls.race.flag) this.stalls.race.flag.rotation.y = Math.sin(tt * 2) * 0.3;
    // the crowd
    if (this.on && near < 70 && !g.guest) { this.gT = (this.gT || 0) - dt; if (this.gT <= 0) { this.gT = 1.5; this.gather(); } }
    else if (this.guests.length && (!this.on || near > 110)) this.endCrowd();
    // evening fireworks on festival days
    if (this.on && g.isNight() && near < 60) {
      if (!this.fwDone) { this.fwDone = true; this.fwLeft = 8; this.fwT = 0; g.toast(g.t.fairFireworks, 4); }
    } else if (!g.isNight()) this.fwDone = false;
    if (this.fwLeft > 0) { this.fwT -= dt; if (this.fwT <= 0) { this.fwT = 0.7; this.fwLeft--; g.launchFirework(c.x + (Math.random() - 0.5) * 8, c.y + 3, c.z + (Math.random() - 0.5) * 8, false); } }
    // the race
    const r = this.race;
    if (r) {
      r.left -= dt; r.ring.rotation.y += dt * 2;
      const f = r.pts[r.next];
      if (!g.riding && Math.hypot(f.x - pp.x, f.z - pp.z) < 1.8 && Math.abs(f.y - pp.y) < 3) {
        r.next++; g.audio.coin();
        if (r.next >= r.pts.length) { const msg = this.win('race', PRIZE.race, g.t.raceWin(Math.round(50 - r.left))); this.endRace(msg); return; }
        this.placeFlag();
      }
      if (r.left <= 0) this.endRace(g.t.raceLose);
      else if (near > 60) this.endRace(g.t.raceAway);
    }
  }
  raceStatus() { const r = this.race; return r ? `🏁 ${r.next}/${r.pts.length} · ${Math.ceil(r.left)} ${this.game.t.sec}` : ''; }
  markers() {
    const out = this.grp ? [{ x: this.center.x, z: this.center.z, kind: 'goal', icon: '🎪' }] : [];
    if (this.race) { const f = this.race.pts[this.race.next]; out.push({ x: f.x, z: f.z, kind: 'goal', icon: '🏁' }); }
    return out;
  }
  dispose() {
    this.endRace(); this.endCrowd(); this.fwLeft = 0;
    if (this.grp) { this.game.scene.remove(this.grp); this.grp = null; }
  }
}
