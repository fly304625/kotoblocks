// Making friends with the people who walk around: talk with ready-made phrases (no free text, nothing goes online),
// collect hearts, and once you are friends they come along and play: tag, hide and seek, dancing and building.
import * as THREE from 'three';
import { B } from './blocks.js';
import { makeLabel, heartTexture } from './cats.js';
import { wanderCtl } from './people.js';

const $ = (id) => document.getElementById(id);
const NAMES = {
  uk: {
    kid: ['Оленка', 'Тарас', 'Марійка', 'Богдан', 'Соломія', 'Остап', 'Зоряна', 'Назар', 'Ярина', 'Максим', 'Дарина', 'Андрійко', 'Софійка', 'Іванко', 'Злата', 'Матвій', 'Віра', 'Петрик', 'Христя', 'Данило'],
    adult: ['пані Ганна', 'пан Степан', 'пані Леся', 'пан Микола', 'пані Ірина', 'пан Олег', 'пані Надія', 'пан Василь', 'пані Оксана', 'пан Роман', 'пані Тетяна', 'пан Юрій'],
  },
  en: {
    kid: ['Olivia', 'Leo', 'Ava', 'Noah', 'Emma', 'Jack', 'Lily', 'Sam', 'Grace', 'Ben', 'Ruby', 'Max', 'Ella', 'Tom', 'Zoe', 'Finn', 'Ivy', 'Oscar', 'Nora', 'Theo'],
    adult: ['Mrs Hannah', 'Mr Stephen', 'Ms Lesley', 'Mr Nick', 'Mrs Irene', 'Mr Oliver', 'Ms Hope', 'Mr Basil', 'Mrs Rose', 'Mr Roman', 'Ms Tanya', 'Mr George'],
  },
};
const MAX_FOLLOW = 3;

export class Friends {
  constructor(game, people, saved) {
    this.game = game;
    this.people = people;
    this.hearts = new Map();
    if (saved && typeof saved === 'object') for (const [k, v] of Object.entries(saved)) { const i = +k; if (Number.isInteger(i) && i >= 0 && i < people.length && Number.isInteger(v)) this.hearts.set(i, Math.max(0, Math.min(3, v))); }
    this.followers = [];
    this.activity = null;
    this.cool = new Map();
    people.forEach((p, i) => { p.npcIndex = i; if (this.isFriend(p)) this.addLabel(p); });
  }

  name(p) {
    const L = NAMES[this.game.settings.lang] || NAMES.en, list = p.kid ? L.kid : L.adult;
    return list[(p.npcIndex * 7 + 3) % list.length];
  }
  heartsOf(p) { return this.hearts.get(p.npcIndex) || 0; }
  isFriend(p) { return this.heartsOf(p) >= 3; }
  toSave() { const o = {}; for (const [k, v] of this.hearts) o[k] = v; return o; }
  addLabel(p) {
    if (p.label) p.g.remove(p.label);
    p.label = makeLabel('♥ ' + this.name(p), 'rgba(232,74,140,0.75)');
    p.label.position.set(0, 2.05, 0);
    p.g.add(p.label);
  }
  relabel() { for (const p of this.people) if (p.label) this.addLabel(p); }
  heartsFx(p, n = 3) {
    p.hearts ||= [];
    for (let k = 0; k < n; k++) setTimeout(() => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartTexture(), transparent: true, depthWrite: false }));
      s.scale.setScalar(0.35); s.position.set((Math.random() - 0.5) * 0.5, 1.9, 0.2);
      p.g.add(s); p.hearts.push({ s, life: 1.3 });
    }, k * 200);
  }

  nearest(maxD) {
    const pp = this.game.player.pos;
    let best = null, bd = maxD;
    for (const p of this.people) {
      if (p.remote) continue;
      const d = Math.hypot(p.pos.x - pp.x, p.pos.z - pp.z);
      if (d < bd && Math.abs(p.pos.y - pp.y) < 2.5) { bd = d; best = p; }
    }
    return best;
  }

  action() {
    const g = this.game;
    if (g.guest || g.riding) return null;
    if (this.activity && this.activity.kind === 'hide' && this.activity.phase === 'seek') return null;
    const p = this.nearest(2.4);
    return p ? [g.t.talkTo(this.name(p)), () => this.talk(p)] : null;
  }

  // ---------- the talk card ----------
  talk(p, line) {
    const g = this.game, t = g.t;
    this.talking = p;
    g.talking = true;
    g.playing = false;
    g.hadLock = false;
    g.keys.clear();
    if (document.pointerLockElement) document.exitPointerLock();
    p.pause = 999;
    const h = this.heartsOf(p), friend = h >= 3;
    $('talkName').textContent = this.name(p);
    $('talkHearts').textContent = '♥'.repeat(h) + '♡'.repeat(3 - h);
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    $('talkLine').textContent = line || (friend ? pick(t.npcHiFriend) : h ? pick(t.npcHiAgain) : t.npcHiNew(this.name(p)));
    const opts = [];
    opts.push([t.optHow, () => this.chat(p)]);
    opts.push([t.optCandy, () => this.candy(p)]);
    if (!friend && h >= 2) opts.push([t.optBeFriends, () => this.befriend(p)]);
    if (friend) {
      const follows = this.followers.includes(p);
      opts.push(follows ? [t.optStay, () => { this.unfollow(p); this.close(t.npcOkBye); }] : [t.optFollow, () => this.follow(p)]);
      opts.push([t.optTag, () => this.start('tag', p)]);
      opts.push([t.optHide, () => this.start('hide', p)]);
      opts.push([t.optDance, () => this.start('dance', p)]);
      opts.push([t.optBuild, () => this.start('build', p)]);
    }
    opts.push([t.optBye, () => this.close(pick(t.npcBye))]);
    $('talkOpts').innerHTML = '';
    opts.forEach(([label, fn], i) => {
      const b = document.createElement('button');
      b.className = 'small' + (i === opts.length - 1 ? ' bye' : '');
      b.innerHTML = `<kbd>${i + 1}</kbd> ${label}`;
      b.onclick = () => fn();
      $('talkOpts').appendChild(b);
    });
    this.opts = opts;
    $('talk').classList.remove('hidden');
  }

  key(code) {
    if (!this.talking) return false;
    if (code === 'Escape') { this.close('', true); return true; }
    const n = code.startsWith('Digit') ? Number(code.slice(5)) - 1 : -1;
    if (n >= 0 && this.opts[n]) { this.opts[n][1](); return true; }
    return true;
  }

  close(say, esc) {
    const g = this.game, p = this.talking;
    $('talk').classList.add('hidden');
    this.talking = null;
    g.talking = false;
    if (p) { p.pause = say ? 2 : 0.5; if (say) p.say(say); }
    g.playing = true;
    if (esc) { g.pause(); return; }
    g.softLock();
    g.updateRideButton();
  }

  gain(p) {
    const now = performance.now(), last = this.cool.get(p.npcIndex) || -1e9;
    if (now - last < 15000) return false;
    this.cool.set(p.npcIndex, now);
    const h = this.heartsOf(p);
    if (h < 2) { this.hearts.set(p.npcIndex, h + 1); this.heartsFx(p, 2); this.game.audio.chirp(); }
    return true;
  }

  chat(p) {
    const t = this.game.t, got = this.gain(p);
    const line = t.npcChat[Math.floor(Math.random() * t.npcChat.length)];
    this.talk(p, got && this.heartsOf(p) < 3 ? line + ' ' + t.npcLikeYou : line);
  }

  candy(p) {
    const t = this.game.t, got = this.gain(p);
    this.heartsFx(p, 3);
    this.game.audio.crunch();
    this.talk(p, got ? t.npcThanks : t.npcFull);
  }

  befriend(p) {
    const g = this.game;
    this.hearts.set(p.npcIndex, 3);
    this.addLabel(p);
    this.heartsFx(p, 6);
    g.audio.jingle();
    g.stickers?.add('npcFriend');
    g.writeSave();
    this.talk(p, g.t.npcFriends(this.name(p)));
  }

  // ---------- coming along ----------
  follow(p) {
    const t = this.game.t;
    if (!this.followers.includes(p)) {
      if (this.followers.length >= MAX_FOLLOW) { this.talk(p, t.npcTooMany); return; }
      this.followers.push(p);
    }
    p.ctl = (dt, pp, game) => this.followCtl(dt, pp, game);
    this.close(t.npcComing);
  }
  unfollow(p) {
    this.followers = this.followers.filter((f) => f !== p);
    this.release(p);
  }
  // back to the usual walk: city people return to their street, villagers to strolling
  release(p) {
    p.dance = 0;
    if (p.free) { p.home = p.pos.clone(); p.ctl = wanderCtl; return; }
    const target = new THREE.Vector3();
    p.ctl = (dt, pp, game) => {
      const [x, z, dx, dz] = pp.pathPoint(pp.p), mx = dx * pp.dir, mz = dz * pp.dir;
      target.set(x - mz * 0.28, 0, z + mx * 0.28);
      const far = Math.hypot(target.x - pp.pos.x, target.z - pp.pos.z);
      if (far < 0.3 || (pp.stuckT || 0) > 2 || far > 60) { pp.ctl = null; pp.stuckT = 0; return false; }
      return pp.stepTo(target.x, target.z, pp.speed * 1.3, dt, game.world);
    };
  }

  behind(k) {
    const pl = this.game.player, a = pl.yaw;
    const fx = -Math.sin(a), fz = -Math.cos(a); // the player looks along -z when yaw is 0
    const side = (k - (this.followers.length - 1) / 2) * 1.1;
    return [pl.pos.x - fx * 2 + fz * side, pl.pos.z - fz * 2 - fx * side];
  }

  followCtl(dt, p, game) {
    if (this.talking === p) return false;
    const k = this.followers.indexOf(p);
    if (game.riding) return false;
    const pl = game.player.pos, d = Math.hypot(pl.x - p.pos.x, pl.z - p.pos.z);
    const [tx, tz] = this.behind(k);
    if (d > 28 || (p.stuckT || 0) > 2.5 || Math.abs(pl.y - p.pos.y) > 4 && d > 6) { this.teleport(p, tx, tz); return false; }
    if (d < 1.6) { p.faceYaw = Math.atan2(pl.x - p.pos.x, pl.z - p.pos.z); return false; }
    return p.stepTo(tx, tz, d > 5 ? 6.5 : 4.4, dt, game.world);
  }

  teleport(p, x, z) {
    const w = this.game.world, y = w.groundNear(x, this.game.player.pos.y + 1, z);
    p.pos.set(x, y, z); p.stuckT = 0;
  }

  // ---------- playing together ----------
  start(kind, p) {
    const g = this.game, t = g.t;
    if (this.activity) this.stop(true);
    let plan = null;
    if (kind === 'build' && !(plan = this.buildPlan())) { this.talk(p, t.npcNoRoom); return; }
    const a = this.activity = { kind, p, t: 0, phase: 'go', score: 0, ...(plan || {}) };
    p.dance = 0;
    p.ctl = (dt, pp, game) => this.playCtl(dt, pp, game);
    if (kind === 'tag') { a.phase = 'run'; a.left = 60; p.say(t.tagRun, 2.5); g.toast(t.tagHelp, 4); }
    if (kind === 'hide') { a.phase = 'count'; a.left = 4; $('sleepFade').classList.add('on'); g.toast(t.hideCount(3), 2); }
    if (kind === 'build') { a.left = 40; p.say(t.buildGo, 3); }
    if (kind === 'dance') {
      a.left = 9;
      this.dancers = new Set([p, ...this.followers]);
      for (const f of this.dancers) { f.dance = 9; f.ctl = (dt, pp) => { pp.faceYaw = (pp.faceYaw ?? pp.yaw) + dt * 4; return false; }; }
      this.danceMusic();
      for (const c of g.cats) if (c.spawnHeart) for (let k = 0; k < 3; k++) setTimeout(() => c.spawnHeart(), k * 500);
      g.toast(t.danceGo, 4);
    }
    this.close();
    g.stickers?.add('playGame');
  }

  stop(silent) {
    const a = this.activity;
    if (!a) return;
    this.activity = null;
    if (a.kind === 'dance' && this.dancers) for (const f of this.dancers) this.afterPlay(f);
    if (a.kind === 'hide') { $('sleepFade').classList.remove('on'); if (a.p.label) a.p.label.visible = true; }
    this.afterPlay(a.p);
    if (!silent) this.game.updateHUD();
  }

  afterPlay(p) {
    p.dance = 0;
    if (this.followers.includes(p)) p.ctl = (dt, pp, game) => this.followCtl(dt, pp, game);
    else this.release(p);
  }

  win(text, stars) {
    const g = this.game, a = this.activity;
    g.stars += stars;
    g.audio.star();
    g.toast(text, 4);
    this.heartsFx(a.p, 4);
    this.stop();
    g.writeSave();
  }

  playCtl(dt, p, game) {
    const a = this.activity;
    if (!a || a.p !== p) { this.afterPlay(p); return false; }
    const t = game.t, pl = game.player.pos;
    const d = Math.hypot(pl.x - p.pos.x, pl.z - p.pos.z);
    a.t += dt;
    if (a.kind === 'tag') {
      a.left -= dt;
      if (a.left <= 0) { this.win(t.tagEnd(a.score), 3 + a.score); return false; }
      if (a.cool > 0) { a.cool -= dt; return false; }
      if (a.phase === 'run') {
        if (d < 1.3) { a.score++; a.phase = 'chase'; a.cool = 2; p.say(t.tagGotMe, 2); game.audio.boing(); game.toast(t.tagNowRun, 3); return false; }
        a.re = (a.re || 0) - dt;
        if (!a.target || a.re <= 0 || (p.stuckT || 0) > 0.6) {
          const ang = Math.atan2(p.pos.x - pl.x, p.pos.z - pl.z) + (Math.random() - 0.5) * 1.6;
          a.target = [p.pos.x + Math.sin(ang) * 8, p.pos.z + Math.cos(ang) * 8]; a.re = 1.2; p.stuckT = 0;
        }
        if (d > 14) return false; // waits for you to come closer
        return p.stepTo(a.target[0], a.target[1], 4.6, dt, game.world);
      }
      // chasing you
      if (d < 1.1) { a.phase = 'run'; a.cool = 2; p.say(t.tagGotYou, 2); game.audio.boing(); game.toast(t.tagNowCatch, 3); return false; }
      if ((p.stuckT || 0) > 2) this.teleport(p, pl.x + 4, pl.z + 4);
      return p.stepTo(pl.x, pl.z, 4.0, dt, game.world);
    }
    if (a.kind === 'hide') {
      if (a.phase === 'count') {
        const prev = Math.ceil(a.left);
        a.left -= dt;
        if (Math.ceil(a.left) !== prev && a.left > 0) game.toast(t.hideCount(Math.ceil(a.left) - 1 || 1), 1);
        if (a.left <= 1 && !a.hidden) { a.hidden = true; this.hideSpot(p); if (p.label) p.label.visible = false; }
        if (a.left <= 0) { a.phase = 'seek'; a.left = 90; a.giggle = 6; $('sleepFade').classList.remove('on'); game.toast(t.hideSeek, 4); }
        return false;
      }
      a.left -= dt;
      if (d < 2.2) { this.win(t.hideFound, 4); p.say(t.hideFoundMe, 2.5); return false; }
      if (a.left <= 0) { p.say(t.hideHere, 3); this.win(t.hideGiveUp, 1); return false; }
      a.giggle -= dt;
      if (a.giggle <= 0) { a.giggle = 7; p.say(t.hideGiggle, 1.5); game.toast(d < 12 ? t.hideHot : d < 25 ? t.hideWarm : t.hideCold, 2); }
      p.faceYaw = Math.atan2(pl.x - p.pos.x, pl.z - p.pos.z);
      return false;
    }
    if (a.kind === 'build') {
      a.left -= dt;
      const plan = a.plan;
      if (a.left <= 0 || (!plan.length && a.phase === 'done')) { this.win(t.buildDone, 2); return false; }
      const [ox, oy, oz] = a.origin;
      const sx = ox + 0.5 + 1.6, sz = oz + 0.5;
      if (a.phase === 'go') {
        const dd = Math.hypot(sx - p.pos.x, sz - p.pos.z);
        if (dd < 0.5 || (p.stuckT || 0) > 1.5) { if (dd >= 0.5) this.teleport(p, sx, sz); a.phase = 'build'; a.next = 0.3; return false; }
        return p.stepTo(sx, sz, 4.2, dt, game.world);
      }
      if (a.phase === 'build') {
        p.faceYaw = Math.atan2(ox + 0.5 - p.pos.x, oz + 0.5 - p.pos.z);
        p.arms[1].rotation.x = -1.2 + Math.sin(a.t * 14) * 0.6;
        a.next -= dt;
        if (a.next <= 0) {
          a.next = 0.45;
          const [dx, dy, dz, b] = plan.shift();
          const x = ox + dx, y = oy + dy, z = oz + dz;
          if (game.world.get(x, y, z) === B.AIR && !overlapsAny(game, x, y, z)) { game.setBlock(x, y, z, b); game.audio.place(); }
          if (!plan.length) { a.phase = 'done'; p.arms[1].rotation.x = 0; p.say(t.buildTa, 2.5); a.left = Math.min(a.left, 1.2); }
        }
      }
      return false;
    }
    return false;
  }

  hideSpot(p) {
    const w = this.game.world, pl = this.game.player.pos;
    let best = null;
    for (let k = 0; k < 80; k++) {
      const ang = Math.random() * Math.PI * 2, r = 9 + Math.random() * 14;
      const x = pl.x + Math.cos(ang) * r, z = pl.z + Math.sin(ang) * r;
      const y = w.groundNear(x, pl.y + 2, z);
      if (Math.abs(y - pl.y) > 4 || w.get(Math.floor(x), y - 1, Math.floor(z)) === B.WATER) continue;
      const fx = Math.floor(x), fz = Math.floor(z);
      let walls = 0;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (w.solidAt(fx + a, y, fz + b) || w.solidAt(fx + a, y + 1, fz + b)) walls++;
      if (!best || walls > best[3]) best = [fx + 0.5, y, fz + 0.5, walls];
      if (walls >= 2) break;
    }
    if (best) { p.pos.set(best[0], best[1], best[2]); }
  }

  buildPlan() {
    const g = this.game, w = g.world, pl = g.player;
    const T = templates(w.loc);
    const tpl = T[Math.floor(Math.random() * T.length)];
    const fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw);
    for (const dist of [4, 5, 3, 6, 7]) for (const side of [0, 2, -2]) {
      const ox = Math.floor(pl.pos.x + fx * dist + fz * side), oz = Math.floor(pl.pos.z + fz * dist - fx * side);
      const oy = w.groundNear(ox, pl.pos.y + 1, oz);
      if (Math.abs(oy - pl.pos.y) > 2) continue;
      const ok = tpl.cells.every(([dx, dy, dz]) => w.get(ox + dx, oy + dy, oz + dz) === B.AIR && (dy > 0 || w.solidAt(ox + dx, oy - 1, oz + dz)));
      if (!ok) continue;
      return { origin: [ox, oy, oz], plan: tpl.cells.slice(), what: tpl.id };
    }
    return null;
  }

  danceMusic() {
    const au = this.game.audio;
    const notes = [523, 659, 784, 659, 587, 698, 880, 698, 523, 659, 784, 1047];
    notes.forEach((f, i) => setTimeout(() => au.tone(f, 0.18, 'square', 0.05), i * 380));
    for (let i = 0; i < 24; i++) setTimeout(() => au.tone(110 + (i % 2) * 55, 0.08, 'triangle', 0.08), i * 380);
  }

  update(dt) {
    const a = this.activity;
    if (a && a.kind === 'dance') { a.left -= dt; if (a.left <= 0) { this.activity = null; for (const f of this.dancers) this.afterPlay(f); this.game.stars += 2; this.game.toast(this.game.t.danceEnd, 3); this.game.audio.star(); this.game.updateHUD(); } }
    if (a && a.kind !== 'dance' && !a.p.g.parent) this.stop(true);
  }

  // for the HUD: what is going on right now
  status() {
    const a = this.activity, t = this.game.t;
    if (!a) return '';
    if (a.kind === 'tag') return t.tagStatus(Math.ceil(a.left), a.score, a.phase === 'run');
    if (a.kind === 'hide' && a.phase === 'seek') return t.hideStatus(Math.ceil(a.left));
    return '';
  }

  dispose() {
    if (this.talking) { $('talk').classList.add('hidden'); this.talking = null; this.game.talking = false; }
    $('sleepFade').classList.remove('on');
    for (const p of this.people) if (p.label) { p.g.remove(p.label); p.label = null; }
  }
}

function overlapsAny(game, x, y, z) {
  const o = (p, hw, h) => x + 1 > p.x - hw && x < p.x + hw && z + 1 > p.z - hw && z < p.z + hw && y + 1 > p.y && y < p.y + h;
  return o(game.player.pos, 0.3, 1.75) || game.cats.some((c) => o(c.pos, 0.25, 0.6));
}

function templates(loc) {
  const L = [
    { id: 'tree', cells: [[0, 0, 0, B.LOG], [0, 1, 0, B.LOG], [0, 2, 0, B.LOG], ...[[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]].map(([a, b]) => [a, 3, b, B.LEAVES]), [0, 3, 0, B.LEAVES], [0, 4, 0, B.LEAVES]] },
    { id: 'tower', cells: [[0, 0, 0, B.BRICK], [0, 1, 0, B.BRICK], [0, 2, 0, B.BRICK], [0, 3, 0, B.BRICK], [0, 4, 0, B.LAMP]] },
    { id: 'flowers', cells: [[-1, 0, -1, B.LEAVES], [1, 0, -1, B.LEAVES], [-1, 0, 1, B.LEAVES], [1, 0, 1, B.LEAVES], [0, 0, -1, B.CANDY], [0, 0, 1, B.CANDY], [-1, 0, 0, B.BLUE], [1, 0, 0, B.BLUE], [0, 0, 0, B.SUN]] },
    { id: 'trampoline', cells: [[0, 0, 0, B.TRAMPOLINE], [1, 0, 0, B.TRAMPOLINE], [0, 0, 1, B.TRAMPOLINE], [1, 0, 1, B.TRAMPOLINE]] },
  ];
  if (loc === 'snow') L.push({ id: 'snowman', cells: [[0, 0, 0, B.SNOW], [0, 1, 0, B.SNOW], [0, 2, 0, B.SNOW], [0, 3, 0, B.BLUE]] }, { id: 'snowman', cells: [[0, 0, 0, B.SNOW], [0, 1, 0, B.SNOW], [0, 2, 0, B.SNOW], [0, 3, 0, B.CANDY]] });
  return L;
}
