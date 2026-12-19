// Playing with the pets: food bowls at home and a ball to throw and fetch.
import * as THREE from 'three';

const lam = (c) => new THREE.MeshLambertMaterial({ color: c });

function ballTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 32;
  const g = c.getContext('2d');
  const cols = ['#ff4d5a', '#ffd23f', '#3a86ff', '#06d6a0'];
  for (let i = 0; i < 8; i++) { g.fillStyle = cols[i % 4]; g.fillRect(i * 8, 0, 8, 32); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class PetPlay {
  constructor(game) {
    this.game = game;
    const scene = game.scene, home = game.home;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.bowls = [];
    if (home) {
      const { x0, z0, y0 } = game.world.homeInfo;
      // one bowl per companion; Koko's seed dish stands on the table
      const spots = [[7.2, 7.8, 0.22, '#3a86ff'], [8.4, 7.8, 0.22, '#ff8fb8'], [9.6, 7.8, 0.22, '#90be6d'], [11.4, 7.4, 0.3, '#e84a5f'], [10.1, 2.3, 0.16, '#ffbe0b']];
      spots.forEach(([x, z, r, col], i) => {
        const g = new THREE.Group();
        const y = i === 4 ? y0 + 1.84 : y0 + 1;
        g.position.set(x0 + x, y, z0 + z);
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.8, r * 0.55, 14, 1, true), lam(col));
        bowl.material.side = THREE.DoubleSide; bowl.position.y = r * 0.28; g.add(bowl);
        const bottom = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r * 0.8, 0.03, 14), lam(col)); bottom.position.y = 0.015; g.add(bottom);
        const food = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.8, r * 0.35, 14), lam(i === 4 ? '#f2d27a' : i === 3 ? '#9a5a32' : '#c98d5a'));
        food.position.y = r * 0.25; food.visible = false; g.add(food);
        this.group.add(g);
        this.bowls.push({ g, food, pos: g.position.clone(), full: false });
      });
    }
    // the ball waits on the rug at home, or next to the start
    const mat = new THREE.MeshLambertMaterial({ map: ballTexture() });
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), mat);
    this.group.add(this.ball);
    this.home = home ? new THREE.Vector3(game.world.homeInfo.x0 + 7, game.world.homeInfo.y0 + 1.2, game.world.homeInfo.z0 + 5.2) : game.spawn.clone().add(new THREE.Vector3(1.5, 0.3, 0));
    this.bpos = this.home.clone();
    this.bvel = new THREE.Vector3();
    this.held = false; this.carrier = null; this.fetcher = null; this.flying = null;
  }

  dispose() { this.game.scene.remove(this.group); for (const c of this.game.cats) c.task = null; }

  get companions() { return this.game.cats; }

  // ---- buttons ----
  action() {
    const g = this.game, t = g.t, p = g.player.pos;
    if (this.held) return [t.ballThrow, () => this.throwBall()];
    if (this.bowls.length && !this.feeding) {
      const near = this.bowls.some((b) => Math.hypot(b.pos.x - p.x, b.pos.z - p.z) < 1.8 && Math.abs(b.pos.y - p.y) < 2);
      if (near) return [t.feed, () => this.feed()];
    }
    if (!this.carrier && Math.hypot(this.bpos.x - p.x, this.bpos.z - p.z) < 1.6 && Math.abs(this.bpos.y - p.y - 0.3) < 1.5) return [t.ballTake, () => this.takeBall()];
    return null;
  }

  feed() {
    const g = this.game;
    this.feeding = true;
    g.stickers?.add('feed');
    for (const b of this.bowls) { b.food.visible = true; b.full = true; }
    g.audio.crunch();
    g.toast(g.t.fed, 4);
    let left = 0;
    this.companions.forEach((c, i) => {
      const b = this.bowls[Math.min(i, this.bowls.length - 1)];
      if (c === this.fetcher || c === this.carrier) return;
      left++;
      c.task = {
        target: b.pos, near: c.kind === 'dog' ? 0.75 : 0.55, speed: 4.5, eat: true, face: b.pos,
        arrive: (cc) => {
          setTimeout(() => {
            if (cc.task && cc.task.eat) cc.task = null;
            b.food.visible = false; b.full = false;
            for (let k = 0; k < 3; k++) setTimeout(() => cc.spawnHeart(), k * 200);
            if (cc.kind === 'dog') g.audio.bark(); else if (cc.kind === 'parrot') g.audio.chirp(); else g.audio.purr();
            if (--left <= 0) { this.feeding = false; for (const bb of this.bowls) bb.food.visible = false; }
          }, 3500 + Math.random() * 1500);
        },
      };
    });
    // if someone can't reach a bowl, clear up after a while
    setTimeout(() => { if (this.feeding) { this.feeding = false; for (const c of this.companions) if (c.task && c.task.eat) c.task = null; for (const b of this.bowls) b.food.visible = false; } }, 20000);
  }

  takeBall() { this.held = true; this.bvel.set(0, 0, 0); this.game.audio.place(); if (this.fetcher) { this.fetcher.task = null; this.fetcher = null; } }

  throwBall() {
    const g = this.game;
    const d = g.lookDir();
    this.held = false;
    this.bpos.copy(g.eye()).addScaledVector(d, 0.6);
    this.bvel.copy(d).multiplyScalar(11); this.bvel.y += 3.5;
    this.flying = 0;
    g.audio.boing();
  }

  // the dog loves the ball most; otherwise a random cat
  callFetcher() {
    const g = this.game;
    const list = this.companions.filter((c) => c.kind !== 'parrot' && !(c.task && c.task.eat));
    if (!list.length) return;
    const dog = list.find((c) => c.kind === 'dog');
    const c = dog && Math.random() < 0.6 ? dog : list[Math.floor(Math.random() * list.length)];
    this.fetcher = c;
    c.task = {
      target: this.bpos, near: 0.6, speed: 6,
      arrive: (cc) => {
        this.carrier = cc; this.fetcher = null;
        g.audio.place();
        cc.task = {
          target: g.player.pos, near: 1.4, speed: 5.5, face: g.player.pos,
          arrive: (c2) => {
            this.carrier = null; c2.task = null;
            const f = new THREE.Vector3(Math.sin(c2.yaw), 0, Math.cos(c2.yaw));
            this.bpos.copy(c2.pos).addScaledVector(f, 0.6); this.bpos.y += 0.3; this.bvel.set(0, 0, 0);
            for (let k = 0; k < 3; k++) setTimeout(() => c2.spawnHeart(), k * 200);
            if (c2.kind === 'dog') g.audio.bark(); else g.audio.meow(c2.index);
            g.toast(g.t.fetched(c2.name), 3);
            g.stickers?.add('fetch');
          },
        };
      },
    };
  }

  update(dt) {
    const g = this.game, w = g.world;
    // pets can't open doors: if one is stuck for too long, it just pops over (like when they follow you)
    for (const c of [this.fetcher, this.carrier]) {
      if (!c || !c.task) continue;
      c.task.time = (c.task.time || 0) + dt;
      if (c.task.time > 7 && !c.task.arrived) {
        const t = c.task.target, a = Math.random() * Math.PI * 2;
        c.pos.set(t.x + Math.cos(a) * 0.5, w.groundNear(t.x, t.y + 1, t.z), t.z + Math.sin(a) * 0.5);
        c.task.time = 0;
      }
    }
    if (this.held) {
      // in the hand, just in front of the camera
      const d = g.lookDir();
      this.bpos.copy(g.eye()).addScaledVector(d, 0.7); this.bpos.y -= 0.3;
    } else if (this.carrier) {
      const c = this.carrier;
      const f = new THREE.Vector3(Math.sin(c.yaw), 0, Math.cos(c.yaw));
      const s = c.root.scale.x;
      this.bpos.copy(c.pos).addScaledVector(f, 0.62 * s); this.bpos.y += (c.kind === 'dog' ? 0.5 : 0.42) * s;
    } else {
      // simple bouncing ball
      this.bvel.y -= 20 * dt;
      const r = 0.17;
      for (const ax of ['x', 'y', 'z']) {
        const old = this.bpos[ax];
        this.bpos[ax] += this.bvel[ax] * dt;
        const edge = this.bpos.clone(); edge[ax] += Math.sign(this.bvel[ax]) * r;
        if (w.solidAt(Math.floor(edge.x), Math.floor(edge.y), Math.floor(edge.z))) {
          this.bpos[ax] = old;
          if (ax === 'y' && this.bvel.y < 0) { if (this.bvel.y < -3) g.audio.dig(); this.bvel.y *= -0.45; this.bvel.x *= 0.8; this.bvel.z *= 0.8; if (Math.abs(this.bvel.y) < 1) this.bvel.y = 0; }
          else this.bvel[ax] *= -0.5;
        }
      }
      if (this.bpos.y < -10 || this.bpos.distanceTo(g.player.pos) > 60) { this.bpos.copy(this.home); this.bvel.set(0, 0, 0); }
      const still = Math.hypot(this.bvel.x, this.bvel.z) < 0.5 && Math.abs(this.bvel.y) < 0.5;
      if (this.flying !== undefined && this.flying !== null) {
        this.flying += dt;
        if (still && this.flying > 0.4) { this.flying = null; this.callFetcher(); }
      }
      this.ball.rotation.x += this.bvel.z * dt * 4; this.ball.rotation.z -= this.bvel.x * dt * 4;
    }
    this.ball.position.copy(this.bpos);
  }
}
