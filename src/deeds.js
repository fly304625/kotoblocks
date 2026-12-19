// Good deeds: now and then someone nearby needs a hand (🙋 over their head).
// Find a lost thing, bring back a runaway pet, tidy up litter or water wilted flowers.
// Helping gives thanks, a heart of friendship and stars, never money.
import * as THREE from 'three';
import { animalMesh } from './shelter.js';
import { emojiSprite } from './life.js';
import { B } from './blocks.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const KINDS = ['lost', 'pet', 'litter', 'flowers'];
const THINGS = ['keys', 'glasses', 'ball', 'hat', 'book'];
const THING_ICON = { keys: '🔑', glasses: '👓', ball: '⚽', hat: '🧢', book: '📘' };
const STARS = { lost: 3, pet: 4, litter: 3, flowers: 2 };

export class Deeds {
  constructor(game) { this.game = game; this.ask = null; this.deed = null; this.wait = 25; }
  get L() { return this.game.life; }

  // someone free, close by and visible, who is not busy with anything else
  candidate() {
    const g = this.game, pp = g.player.pos, f = g.friends, L = this.L;
    if (!f) return null;
    const busy = new Set([...(f.followers || []), ...(L.cafe ? L.cafe.queue.map((q) => q.p) : []), ...(L.fair ? L.fair.guests : [])]);
    if (f.activity) busy.add(f.activity.p);
    if (L.job && L.job.targets) for (const r of L.job.targets) busy.add(r.p);
    const list = f.people.filter((p) => !p.remote && !busy.has(p) && (!p.ctl || p.free) && p.g.visible !== false && Math.hypot(p.pos.x - pp.x, p.pos.z - pp.z) > 4 && Math.hypot(p.pos.x - pp.x, p.pos.z - pp.z) < 30);
    return list.length ? pick(list) : null;
  }

  // a spot on the ground a bit away from `c`, not in water and not on a roof
  groundSpot(c, rMin, rMax) {
    const w = this.game.world;
    for (let k = 0; k < 30; k++) {
      const a = Math.random() * Math.PI * 2, r = rMin + Math.random() * (rMax - rMin);
      const x = Math.floor(c.x + Math.cos(a) * r), z = Math.floor(c.z + Math.sin(a) * r);
      if (x < 2 || z < 2 || x > 189 || z > 189) continue;
      const y = w.groundNear(x, c.y + 3, z);
      if (Math.abs(y - c.y) > 3 || w.get(x, y - 1, z) === B.WATER) continue;
      if (w.get(x, y, z) !== B.AIR || w.get(x, y + 1, z) !== B.AIR) continue;
      if ((this.game.rides ? this.game.rides.list : []).some((r) => Math.hypot(r.pos.x - x, r.pos.z - z) < 5)) continue; // not next to a car or the plane
      return new THREE.Vector3(x + 0.5, y, z + 0.5);
    }
    return null;
  }

  offer() {
    const g = this.game, p = this.candidate();
    if (!p) return;
    const kind = pick(KINDS.filter((k) => k !== this.lastKind));
    this.lastKind = kind;
    const a = this.ask = { p, kind, thing: pick(THINGS), pet: pick(['puppy', 'kitten', 'bunny']), t: 90 };
    a.icon = emojiSprite('🙋', 0.9); a.icon.position.set(0, 2.75, 0); p.g.add(a.icon);
    p.ctl = (dt, pp, game) => { const pl = game.player.pos; if (Math.hypot(pl.x - pp.pos.x, pl.z - pp.pos.z) < 8) pp.faceYaw = Math.atan2(pl.x - pp.pos.x, pl.z - pp.pos.z); return false; };
    p.say(g.t.deedCall, 3);
  }
  dropAsk() {
    const a = this.ask;
    if (!a) return;
    this.ask = null;
    a.p.g.remove(a.icon);
    if (!this.deed || this.deed.p !== a.p) this.game.friends?.release(a.p);
  }

  action() {
    const g = this.game, t = g.t, pp = g.player.pos;
    if (g.guest || g.riding) return null;
    const a = this.ask, d = this.deed;
    if (a && !d && Math.hypot(a.p.pos.x - pp.x, a.p.pos.z - pp.z) < 2.4) return [t.deedHelp(g.friends.name(a.p)), () => this.card()];
    if (!d) return null;
    if (d.kind === 'lost') {
      if (!d.found && Math.hypot(d.item.position.x - pp.x, d.item.position.z - pp.z) < 1.8) return [t.deedPickThing(t.things[d.thing]), () => { d.found = true; g.scene.remove(d.item); g.audio.chirp(); g.toast(t.deedGotThing(t.things[d.thing], g.friends.name(d.p)), 4); }];
      if (d.found && Math.hypot(d.p.pos.x - pp.x, d.p.pos.z - pp.z) < 2.4) return [t.deedGive(t.things[d.thing]), () => this.done()];
    }
    if (d.kind === 'pet' && !d.follow && Math.hypot(d.pet.g.position.x - pp.x, d.pet.g.position.z - pp.z) < 2) return [t.deedCallPet, () => { d.follow = true; g.audio.chirp(); g.toast(t.deedPetFollows(g.friends.name(d.p)), 4); }];
    if (d.kind === 'litter') { const it = d.items.find((m) => m.parent && Math.hypot(m.position.x - pp.x, m.position.z - pp.z) < 1.7); if (it) return [t.deedPickLitter, () => this.pickLitter(it)]; }
    if (d.kind === 'flowers') { const it = d.items.find((m) => !m.userData.ok && Math.hypot(m.position.x - pp.x, m.position.z - pp.z) < 1.8); if (it) return [t.deedWater, () => this.water(it)]; }
    return null;
  }

  card() {
    const g = this.game, t = g.t, L = this.L, a = this.ask;
    if (!a) return;
    const name = g.friends.name(a.p);
    const text = a.kind === 'lost' ? t.deedAskLost(t.things[a.thing]) : a.kind === 'pet' ? t.deedAskPet(t.petKinds[a.pet]) : a.kind === 'litter' ? t.deedAskLitter : t.deedAskFlowers;
    L.ui(`🙋 ${name}`, t.deedInfo, [[t.deedYes, () => { L.closeUI(); this.start(); }], [t.deedNo, () => { L.closeUI(); a.p.say(t.deedOk, 2); this.dropAsk(); this.wait = 40; }, 'bye']],
      `<div class="order"><span class="who">${a.kind === 'lost' ? THING_ICON[a.thing] : a.kind === 'pet' ? '🐾' : a.kind === 'litter' ? '🗑️' : '🌷'}</span><span class="ask">${text}</span></div>`);
  }

  start() {
    const g = this.game, t = g.t, a = this.ask;
    if (!a) return;
    const p = a.p, c = p.pos.clone();
    const d = { kind: a.kind, p, thing: a.thing, items: [] };
    if (a.kind === 'lost') {
      const at = this.groundSpot(c, 10, 22);
      if (!at) return this.fail();
      const s = emojiSprite(THING_ICON[a.thing], 0.6); s.position.set(at.x, at.y + 0.5, at.z); g.scene.add(s);
      d.item = s; d.hint = new THREE.Vector3(at.x + (Math.random() - 0.5) * 8, 0, at.z + (Math.random() - 0.5) * 8);
    }
    if (a.kind === 'pet') {
      const at = this.groundSpot(c, 12, 24);
      if (!at) return this.fail();
      d.pet = animalMesh(a.pet); d.pet.g.position.copy(at); g.scene.add(d.pet.g); d.petKind = a.pet; d.hop = 0;
    }
    if (a.kind === 'litter') {
      for (let k = 0; k < 5; k++) {
        const at = this.groundSpot(c, 2, 9);
        if (!at) continue;
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.3, 0.25), new THREE.MeshLambertMaterial({ color: pick(['#d62828', '#f2f2f2', '#3a86ff', '#9b9b9b']) }));
        m.position.set(at.x + (Math.random() - 0.5) * 0.4, at.y + 0.15, at.z + (Math.random() - 0.5) * 0.4); m.rotation.set(Math.random(), Math.random() * 3, Math.random());
        g.scene.add(m); d.items.push(m);
      }
      if (d.items.length < 2) { for (const m of d.items) g.scene.remove(m); return this.fail(); }
    }
    if (a.kind === 'flowers') {
      for (let k = 0; k < 3; k++) {
        const at = this.groundSpot(c, 1.5, 4);
        if (!at) continue;
        const fl = new THREE.Group(); fl.position.copy(at);
        const stem = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.06), new THREE.MeshLambertMaterial({ color: '#7a8a3a' })); stem.position.y = 0.25; fl.add(stem);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.22), new THREE.MeshLambertMaterial({ color: '#8a7a6a' })); head.position.y = 0.5; fl.add(head);
        fl.rotation.z = 0.7; fl.userData = { head, stem, color: pick(['#ff5d8f', '#ffd23f', '#b388ff', '#ff7f50']) };
        g.scene.add(fl); d.items.push(fl);
      }
      if (!d.items.length) return this.fail();
    }
    this.deed = d;
    a.p.g.remove(a.icon); this.ask = null;
    g.toast(a.kind === 'lost' ? t.deedGoLost : a.kind === 'pet' ? t.deedGoPet : a.kind === 'litter' ? t.deedGoLitter(d.items.length) : t.deedGoFlowers(d.items.length), 5);
  }
  fail() { const g = this.game; g.toast(g.t.deedNever, 3); this.dropAsk(); this.wait = 20; }

  pickLitter(m) {
    const g = this.game, d = this.deed;
    g.scene.remove(m); m.geometry.dispose(); g.audio.chirp();
    const left = d.items.filter((x) => x.parent).length;
    if (!left) this.done(); else g.toast(g.t.deedLitterLeft(left), 2);
  }
  water(fl) {
    const g = this.game, d = this.deed, u = fl.userData;
    u.ok = true; fl.rotation.z = 0; u.head.material.color.set(u.color); u.stem.material.color.set('#3f9b3a'); g.audio.chirp();
    if (d.items.every((x) => x.userData.ok)) this.done();
  }

  done() {
    const g = this.game, t = g.t, d = this.deed, L = this.L;
    if (!d) return;
    this.deed = null;
    const p = d.p;
    if (d.kind === 'pet') { const pg = d.pet.g; setTimeout(() => g.scene.remove(pg), 2500); }
    if (d.kind === 'flowers') { const items = d.items; setTimeout(() => { for (const m of items) g.scene.remove(m); }, 20000); }
    const stars = STARS[d.kind];
    g.stars += stars;
    g.friends.gain(p); g.friends.heartsFx(p, 4);
    p.say(pick(t.deedThanks), 3); p.dance = 2;
    L.extra.deeds = (L.extra.deeds || 0) + 1; L.store();
    g.stickers?.add('kind');
    if (L.extra.deeds >= 10) g.stickers?.add('kind10');
    g.audio.star(); g.updateHUD();
    g.toast(t.deedDone(g.friends.name(p), stars), 5);
    setTimeout(() => { if (!this.deed || this.deed.p !== p) g.friends?.release(p); }, 2500);
    this.wait = 45 + Math.random() * 30;
    g.writeSave();
  }

  cancel(text) {
    const g = this.game, d = this.deed;
    if (!d) return;
    this.deed = null;
    if (d.item) g.scene.remove(d.item);
    if (d.pet) g.scene.remove(d.pet.g);
    for (const m of d.items) g.scene.remove(m);
    g.friends?.release(d.p);
    if (text) g.toast(text, 4);
    this.wait = 40;
  }

  update(dt) {
    const g = this.game;
    if (g.guest || !g.friends) return;
    const pp = g.player.pos, a = this.ask, d = this.deed;
    if (!a && !d && !g.talking && !this.L.job) { this.wait -= dt; if (this.wait <= 0) { this.wait = 15; this.offer(); } }
    if (a) {
      a.t -= dt;
      a.icon.position.y = 2.75 + Math.sin(performance.now() / 250) * 0.08;
      if (a.t <= 0 || Math.hypot(a.p.pos.x - pp.x, a.p.pos.z - pp.z) > 60) { this.dropAsk(); this.wait = 30; }
    }
    if (!d) return;
    if (Math.hypot(d.p.pos.x - pp.x, d.p.pos.z - pp.z) > 70) { this.cancel(g.t.deedTooFar); return; }
    const tt = performance.now() / 300;
    if (d.item) { d.item.position.y += Math.sin(tt) * 0.004; }
    if (d.kind === 'pet') {
      const pet = d.pet.g;
      d.hop += dt;
      if (d.follow) {
        const tx = pp.x, tz = pp.z, dx = tx - pet.position.x, dz = tz - pet.position.z, dist = Math.hypot(dx, dz);
        if (dist > 1.4) { const v = Math.min(dist - 1.3, dt * (dist > 6 ? 7 : 4.2)); pet.position.x += dx / dist * v; pet.position.z += dz / dist * v; pet.rotation.y = Math.atan2(dx, dz); }
        if (dist > 20) { pet.position.set(pp.x - 1, pp.y, pp.z - 1); }
        pet.position.y = g.world.groundNear(Math.floor(pet.position.x), pet.position.y + 1.5, Math.floor(pet.position.z)) + Math.abs(Math.sin(d.hop * 8)) * 0.1;
        if (Math.hypot(d.p.pos.x - pet.position.x, d.p.pos.z - pet.position.z) < 3) this.done();
      } else {
        pet.rotation.y += Math.sin(d.hop) * dt; // sniffing around
      }
    }
  }

  status() {
    const d = this.deed, t = this.game.t;
    if (!d) return '';
    if (d.kind === 'lost') return d.found ? `${THING_ICON[d.thing]} → 🙋` : `🔍 ${THING_ICON[d.thing]}`;
    if (d.kind === 'pet') return d.follow ? '🐾 → 🙋' : `🔍 ${t.petKinds[d.petKind]}`;
    if (d.kind === 'litter') return `🗑️ ${d.items.filter((x) => !x.parent).length}/${d.items.length}`;
    if (d.kind === 'flowers') return `🌷 ${d.items.filter((x) => x.userData.ok).length}/${d.items.length}`;
    return '';
  }
  markers() {
    const out = [], a = this.ask, d = this.deed;
    if (a) out.push({ x: a.p.pos.x, z: a.p.pos.z, kind: 'goal', icon: '🙋' });
    if (d) {
      if (d.kind === 'lost' && !d.found) out.push({ x: d.hint.x, z: d.hint.z, kind: 'goal', icon: '🔍' });
      else if (d.kind === 'pet' && !d.follow) out.push({ x: d.pet.g.position.x, z: d.pet.g.position.z, kind: 'goal', icon: '🐾' });
      else out.push({ x: d.p.pos.x, z: d.p.pos.z, kind: 'goal', icon: '🙋' });
    }
    return out;
  }
  dispose() { this.cancel(); this.dropAsk(); this.wait = 25; }
}
