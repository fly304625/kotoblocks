// The companions: three cats (Simon, Markiza, Mia), the dog Tuzik Karapuzik
// and Koko the parrot. Stylised box models of original characters.
import * as THREE from 'three';
import { moveBox, inWater } from './world.js';

function stripeTexture(base, stripe, light, vertical = false) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 64, 64);
  if (light) { g.fillStyle = light; g.fillRect(0, 44, 64, 20); }
  g.strokeStyle = stripe; g.lineWidth = 5; g.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    const p = 6 + i * 13;
    if (vertical) { g.moveTo(p, 2); g.quadraticCurveTo(p + 6, 20, p - 2, 38); }
    else { g.moveTo(2, p); g.quadraticCurveTo(20, p + 6, 38, p - 2); }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function fluffTexture(base, tip) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 64, 64);
  g.lineCap = 'round';
  for (let i = 0; i < 45; i++) {
    g.strokeStyle = tip;
    g.lineWidth = 3;
    const x = Math.random() * 64, y = Math.random() * 64;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 3, y + 4, x + (Math.random() - 0.5) * 4, y + 9); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = false;
  return m;
}

const lam = (opts) => new THREE.MeshLambertMaterial(opts);

export const CAT_DEFS = [
  {
    id: 'simon',
    build() {
      const fur = lam({ map: stripeTexture('#9aa0a6', '#4a4f55', '#d8d8d2') });
      const furHead = lam({ map: stripeTexture('#a2a7ad', '#4a4f55', null, true) });
      const light = lam({ color: '#e4e2da' });
      return { fur, furHead, light, belly: light, ear: fur, earIn: lam({ color: '#d9a3a0' }), nose: lam({ color: '#c98b86' }), eye: lam({ color: '#b6c43a', emissive: '#222' }), tail: lam({ map: stripeTexture('#9aa0a6', '#4a4f55', null, true) }), scale: 0.9, chunky: 1.25, earSize: 1 };
    },
  },
  {
    id: 'markiza',
    build() {
      const fur = lam({ map: fluffTexture('#3b3431', 'rgba(150,145,140,0.45)') });
      return { fur, furHead: fur, light: lam({ color: '#8d8a88' }), belly: fur, ear: fur, earIn: lam({ color: '#7a6262' }), nose: lam({ color: '#4a3a3a' }), eye: lam({ color: '#f0b030', emissive: '#332200' }), tail: fur, paw: lam({ color: '#efece6' }), scale: 0.85, chunky: 1.2, earSize: 0.8, fluffy: true };
    },
  },
  {
    id: 'mia',
    build() {
      const white = lam({ map: fluffTexture('#f6f4f0', 'rgba(215,210,205,0.6)') });
      const grey = lam({ color: '#7d8a99' });
      return { fur: white, furHead: white, light: white, belly: lam({ color: '#f2c9c4' }), ear: grey, earIn: lam({ color: '#efb8b5' }), nose: lam({ color: '#e7a3a3' }), eye: lam({ color: '#9fc6a0', emissive: '#112211' }), tail: grey, scale: 0.8, chunky: 0.9, earSize: 1.6, saddle: grey, cap: grey, mask: grey };
    },
  },
  {
    id: 'tuzik', kind: 'dog',
    build() {
      // a cheerful sandy mutt with a white chest, one dark ear and a red collar
      const fur = lam({ map: fluffTexture('#c8884a', 'rgba(150,95,45,0.5)') });
      const white = lam({ color: '#f4efe6' });
      return { fur, furHead: fur, light: white, belly: white, ear: lam({ color: '#5a3a24' }), earIn: lam({ color: '#5a3a24' }), nose: lam({ color: '#1f1a18' }), eye: lam({ color: '#5a3a1e', emissive: '#110800' }), tail: fur, paw: white, scale: 1.05, chunky: 1.25, earSize: 1.3, dog: true, collar: lam({ color: '#e8443a' }), tongue: lam({ color: '#ff7f8f' }), patch: lam({ color: '#5a3a24' }) };
    },
  },
];

export class Cat {
  constructor(def, name, scene, index) {
    this.id = def.id;
    this.kind = def.kind || 'cat';
    this.name = name;
    this.index = index;
    const m = def.build();
    this.root = new THREE.Group();
    const s = m.scale, c = m.chunky;
    const body = new THREE.Group();
    this.root.add(body);
    this.body = body;
    const bw = 0.36 * c, bh = 0.32 * c, bl = 0.7;
    body.add(box(bw, bh, bl, m.fur, 0, 0.38, 0));
    body.add(box(bw * 0.92, 0.04, bl * 0.8, m.belly, 0, 0.38 - bh / 2 - 0.005, 0));
    if (m.saddle) body.add(box(bw + 0.02, bh * 0.55, bl * 0.65, m.saddle, 0, 0.38 + bh * 0.25, -0.05));
    if (m.fluffy) {
      body.add(box(bw + 0.08, bh * 0.6, bl * 0.5, m.fur, 0, 0.36, 0.05));
      body.add(box(bw + 0.1, 0.18, 0.14, m.light, 0, 0.34, 0.33)); // fluffy ruff
    }
    // head
    const head = new THREE.Group();
    head.position.set(0, 0.55, 0.4);
    body.add(head);
    this.head = head;
    const hs = 0.34 * Math.max(1, c * 0.9);
    head.add(box(hs, hs * 0.85, hs * 0.85, m.furHead, 0, 0, 0));
    if (m.cap) head.add(box(hs + 0.01, hs * 0.35, hs * 0.86, m.cap, 0, hs * 0.27, 0));
    if (m.fluffy) head.add(box(hs + 0.08, hs * 0.5, hs * 0.5, m.fur, 0, -0.04, -0.02));
    if (m.mask) { // grey mask over the eyes and forehead
      head.add(box(hs * 0.38, hs * 0.3, 0.02, m.mask, -hs * 0.24, hs * 0.1, hs * 0.425));
      head.add(box(hs * 0.38, hs * 0.3, 0.02, m.mask, hs * 0.24, hs * 0.1, hs * 0.425));
    }
    if (m.dog) { // a long snout with a big black nose and a little tongue
      head.add(box(hs * 0.5, hs * 0.38, hs * 0.45, m.light, 0, -hs * 0.18, hs * 0.6));
      head.add(box(0.11, 0.08, 0.05, m.nose, 0, -hs * 0.04, hs * 0.84));
      head.add(box(0.08, 0.03, 0.1, m.tongue, 0, -hs * 0.38, hs * 0.7));
      head.add(box(hs * 0.3, hs * 0.3, 0.02, m.patch, hs * 0.24, hs * 0.12, hs * 0.43));
      body.add(box(bw + 0.03, 0.07, 0.16, m.collar, 0, 0.52, 0.36));
    } else {
      head.add(box(hs * 0.45, hs * 0.28, 0.06, m.light, 0, -hs * 0.2, hs * 0.44)); // muzzle
      head.add(box(0.06, 0.04, 0.03, m.nose, 0, -hs * 0.1, hs * 0.47));
    }
    const eyeY = hs * 0.08, eyeX = hs * 0.23;
    head.add(box(0.07, 0.07, 0.02, m.eye, -eyeX, eyeY, hs * 0.43));
    head.add(box(0.07, 0.07, 0.02, m.eye, eyeX, eyeY, hs * 0.43));
    const pupil = lam({ color: '#111' });
    head.add(box(0.025, 0.06, 0.02, pupil, -eyeX, eyeY, hs * 0.44));
    head.add(box(0.025, 0.06, 0.02, pupil, eyeX, eyeY, hs * 0.44));
    const es = 0.12 * m.earSize;
    for (const sx of [-1, 1]) {
      if (m.dog) { // floppy ears hanging at the sides
        const ear = box(0.06, es * 1.4, es * 0.9, sx < 0 ? m.fur : m.ear, sx * (hs * 0.5 + 0.03), hs * 0.05, -0.02);
        ear.rotation.z = sx * 0.15;
        head.add(ear);
        continue;
      }
      const ear = box(es, es * 1.1, 0.05, m.ear, sx * hs * 0.3, hs * 0.42 + es * 0.4, -0.02);
      ear.rotation.z = -sx * 0.25;
      ear.add(box(es * 0.55, es * 0.7, 0.02, m.earIn, 0, -es * 0.08, 0.03));
      head.add(ear);
    }
    // legs
    this.legs = [];
    for (const [lx, lz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const leg = new THREE.Group();
      leg.position.set(lx * bw * 0.32, 0.3, lz * bl * 0.36);
      leg.add(box(0.1, 0.3, 0.1, m.fur, 0, -0.15, 0));
      leg.add(box(0.11, 0.06, 0.12, m.paw || m.light, 0, -0.29, 0.01));
      body.add(leg);
      this.legs.push(leg);
    }
    // tail
    const tail = new THREE.Group();
    tail.position.set(0, 0.45, -bl / 2);
    const tw = m.fluffy ? 0.16 : (m.saddle ? 0.07 : 0.1);
    const tl = m.fluffy ? 0.5 : 0.4;
    const t1 = box(tw, tw, tl, m.tail, 0, 0.0, -tl / 2);
    tail.add(t1);
    tail.rotation.x = 0.7;
    body.add(tail);
    this.tail = tail;

    this.root.scale.setScalar(s);
    // name label
    this.label = makeLabel(name);
    this.label.position.set(0, 1.15, 0);
    this.root.add(this.label);
    this.hearts = [];
    scene.add(this.root);

    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.walk = 0;
    this.onGround = false;
    this.petCooldown = 0;
    this.attackCooldown = 0;
    this.idleTarget = null;
    this.idleTimer = 0;
    this.meowTimer = 5 + Math.random() * 20;
  }

  setName(name) {
    this.root.remove(this.label);
    this.label = makeLabel(name);
    this.label.position.set(0, 1.15, 0);
    this.root.add(this.label);
    this.name = name;
  }

  update(dt, world, player, glooms, game) {
    this.petCooldown = Math.max(0, this.petCooldown - dt);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    const toPlayer = new THREE.Vector3().subVectors(player.pos, this.pos);
    toPlayer.y = 0;
    const distP = toPlayer.length();
    if (distP > 24 || this.pos.y < -5) {
      // teleport next to the player
      const a = this.index * 2.1;
      this.pos.set(player.pos.x + Math.cos(a) * 1.5, 0, player.pos.z + Math.sin(a) * 1.5);
      this.pos.y = world.groundNear(this.pos.x, player.pos.y, this.pos.z);
      this.vel.set(0, 0, 0);
    }
    // choose a target
    let target = null, speed = 0, chase = null;
    let best = 9;
    for (const g of glooms) {
      if (g.dead) continue;
      const d = g.pos.distanceTo(this.pos);
      if (d < best && g.pos.distanceTo(player.pos) < 12) { best = d; chase = g; }
    }
    const task = this.task;
    if (task) {
      // something to do: eat from a bowl, fetch the ball, bring it back...
      chase = null;
      const tt = task.target;
      if (Math.hypot(tt.x - this.pos.x, tt.z - this.pos.z) < (task.near || 0.7)) {
        if (!task.arrived) { task.arrived = true; if (task.arrive) task.arrive(this); }
        if (task.arrived && task.face) { const d = Math.atan2(task.face.x - this.pos.x, task.face.z - this.pos.z); let df = d - this.yaw; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2; this.yaw += df * Math.min(1, dt * 6); }
      } else { target = tt; speed = task.speed || 4.5; }
    }
    else if (chase) { target = chase.pos; speed = 4.2; }
    else if (distP > 3.5) {
      const a = this.index * 2.1 + 1;
      target = new THREE.Vector3(player.pos.x + Math.cos(a) * 1.8, 0, player.pos.z + Math.sin(a) * 1.8);
      speed = distP > 8 ? 5 : 3.2;
    } else {
      this.idleTimer -= dt;
      if (this.idleTimer <= 0) {
        this.idleTimer = 2 + Math.random() * 4;
        this.idleTarget = Math.random() < 0.5 ? null : new THREE.Vector3(this.pos.x + (Math.random() - 0.5) * 4, 0, this.pos.z + (Math.random() - 0.5) * 4);
      }
      if (this.idleTarget) { target = this.idleTarget; speed = 1.4; }
    }
    if (target) {
      const dir = new THREE.Vector3(target.x - this.pos.x, 0, target.z - this.pos.z);
      const d = dir.length();
      if (d > 0.6) {
        dir.normalize();
        this.vel.x = dir.x * speed; this.vel.z = dir.z * speed;
        const want = Math.atan2(dir.x, dir.z);
        let diff = want - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yaw += diff * Math.min(1, dt * 8);
      } else { this.vel.x *= 0.5; this.vel.z *= 0.5; if (target === this.idleTarget) this.idleTarget = null; }
    } else { this.vel.x *= 0.8; this.vel.z *= 0.8; }

    if (chase && best < 1.3 && this.attackCooldown <= 0) {
      this.attackCooldown = 0.8;
      chase.hurt(1, this.pos, game);
      if (this.kind === 'dog') game.audio.bark(); else game.audio.hiss();
      this.vel.y = 4;
    }

    const water = inWater(world, this.pos);
    this.vel.y -= (water ? 8 : 25) * dt;
    if (water) this.vel.y = Math.max(this.vel.y, -2) + 14 * dt;
    const r = moveBox(world, this.pos, this.vel, 0.25, 0.6, dt);
    if (r.onGround) this.onGround = true; else if (this.vel.y !== 0) this.onGround = false;
    if (r.hitWall && (this.onGround || water)) this.vel.y = 7.5;

    // animation
    const moving = Math.hypot(this.vel.x, this.vel.z);
    this.walk += dt * moving * 4;
    const swing = Math.sin(this.walk) * Math.min(1, moving / 2) * 0.7;
    this.legs[0].rotation.x = swing; this.legs[3].rotation.x = swing;
    this.legs[1].rotation.x = -swing; this.legs[2].rotation.x = -swing;
    const t = performance.now() / 1000;
    this.tail.rotation.y = this.kind === 'dog' ? Math.sin(t * 14) * 0.6 : Math.sin(t * 2 + this.index) * 0.4;
    this.head.rotation.y = moving < 0.3 ? Math.sin(t * 0.7 + this.index * 3) * 0.4 : 0;
    this.head.rotation.x = task && task.arrived && task.eat ? 0.5 + Math.sin(t * 12) * 0.25 : 0; // munching
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
    this.label.rotation.y = -this.yaw;

    // hearts after petting
    for (const h of this.hearts) { h.life -= dt; h.sprite.position.y += dt * 0.8; h.sprite.material.opacity = Math.max(0, h.life); }
    this.hearts = this.hearts.filter((h) => { if (h.life <= 0) { this.root.remove(h.sprite); return false; } return true; });

    this.meowTimer -= dt;
    if (this.meowTimer <= 0) {
      this.meowTimer = 20 + Math.random() * 40;
      if (distP < 10) { if (this.kind === 'dog') game.audio.bark(); else game.audio.meow(this.index); }
    }
  }

  pet(game) {
    if (this.petCooldown > 0) { if (this.kind !== 'dog') game.audio.purr(); this.spawnHeart(); return false; }
    this.petCooldown = 8;
    if (this.kind === 'dog') { game.audio.bark(); setTimeout(() => game.audio.bark(), 250); this.vel.y = 5; }
    else { game.audio.meow(this.index); setTimeout(() => game.audio.purr(), 400); }
    for (let i = 0; i < 3; i++) setTimeout(() => this.spawnHeart(), i * 200);
    return true;
  }

  spawnHeart() {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartTexture(), transparent: true, depthWrite: false }));
    sprite.scale.set(0.3, 0.3, 0.3);
    sprite.position.set((Math.random() - 0.5) * 0.4, 0.9, 0.3);
    this.root.add(sprite);
    this.hearts.push({ sprite, life: 1.2 });
  }
}

let _heart;
export function heartTexture() {
  if (_heart) return _heart;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#ff5c8a';
  g.beginPath(); g.moveTo(32, 54);
  g.bezierCurveTo(4, 34, 12, 6, 32, 20);
  g.bezierCurveTo(52, 6, 60, 34, 32, 54); g.fill();
  _heart = new THREE.CanvasTexture(c);
  return _heart;
}

export function makeLabel(text, bg = 'rgba(30,30,50,0.55)', fg = '#fff') {
  const c = document.createElement('canvas');
  const g0 = c.getContext('2d');
  g0.font = 'bold 34px system-ui, sans-serif';
  const W = Math.max(256, Math.min(640, Math.ceil(g0.measureText(text).width) + 40));
  c.width = W; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 34px system-ui, sans-serif';
  const w = Math.min(W - 6, g.measureText(text).width + 28);
  g.fillStyle = bg;
  g.beginPath(); g.roundRect((W - w) / 2, 8, w, 48, 20); g.fill();
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, W / 2, 33, W - 30);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(1.2 * W / 256, 0.3, 1);
  return s;
}

// Koko the parrot: flies around the player at head height, flaps, sometimes talks.
export class Parrot {
  constructor(name, scene, index) {
    this.id = 'koko'; this.kind = 'parrot'; this.name = name; this.index = index;
    this.root = new THREE.Group();
    const green = lam({ color: '#33c25a' }), red = lam({ color: '#ff4d4d' }), yellow = lam({ color: '#ffd23f' });
    const blue = lam({ color: '#2f7de0' }), beak = lam({ color: '#f6efe0' }), dark = lam({ color: '#1d1d22' });
    const body = new THREE.Group(); this.root.add(body); this.body = body;
    body.add(box(0.26, 0.32, 0.3, green, 0, 0, 0));
    body.add(box(0.22, 0.16, 0.05, yellow, 0, -0.04, 0.15));           // yellow chest
    const head = new THREE.Group(); head.position.set(0, 0.24, 0.06); body.add(head); this.head = head;
    head.add(box(0.24, 0.22, 0.24, red, 0, 0, 0));
    head.add(box(0.1, 0.1, 0.12, beak, 0, -0.03, 0.16));
    head.add(box(0.06, 0.05, 0.06, dark, 0, -0.08, 0.2));
    for (const sx of [-1, 1]) { head.add(box(0.02, 0.06, 0.06, beak, sx * 0.12, 0.03, 0.05)); head.add(box(0.025, 0.035, 0.035, dark, sx * 0.13, 0.03, 0.06)); }
    head.add(box(0.06, 0.1, 0.06, yellow, 0, 0.14, -0.02));            // little crest
    this.wings = [];
    for (const sx of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(sx * 0.13, 0.08, 0);
      w.add(box(0.36, 0.04, 0.24, blue, sx * 0.18, 0, 0));
      w.add(box(0.18, 0.045, 0.2, green, sx * 0.07, 0.003, 0.02));
      body.add(w); this.wings.push(w);
    }
    const tail = box(0.1, 0.05, 0.36, red, 0, -0.12, -0.28); tail.rotation.x = 0.5; body.add(tail);
    for (const sx of [-1, 1]) body.add(box(0.04, 0.08, 0.04, dark, sx * 0.06, -0.2, 0.02));
    this.label = makeLabel(name); this.label.position.set(0, 0.7, 0); this.root.add(this.label);
    this.hearts = [];
    scene.add(this.root);
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.yaw = 0; this.angle = index; this.flap = 0;
    this.petCooldown = 0; this.talkTimer = 8 + Math.random() * 10;
    this.bubble = null; this.bubbleLife = 0;
  }

  setName(name) { this.root.remove(this.label); this.label = makeLabel(name); this.label.position.set(0, 0.7, 0); this.root.add(this.label); this.name = name; }

  update(dt, world, player, glooms, game) {
    this.petCooldown = Math.max(0, this.petCooldown - dt);
    const p = player.pos;
    if (this.pos.distanceTo(p) > 24 || this.pos.y < -5) this.pos.set(p.x + 1, p.y + 2, p.z + 1);
    // circle slowly around the player, a bit above the head; hover still when close
    const moving = Math.hypot(player.vel.x, player.vel.z) > 0.5 || player.riding;
    this.angle += dt * (moving ? 0.2 : 0.45);
    const r = moving ? 1.6 : 1.3;
    const ground = world.groundNear(p.x + Math.cos(this.angle) * r, p.y, p.z + Math.sin(this.angle) * r);
    const tx = p.x + Math.cos(this.angle) * r, tz = p.z + Math.sin(this.angle) * r;
    const ty = Math.max(ground + 0.8, p.y + 1.85 + Math.sin(performance.now() / 600) * 0.15);
    let k = Math.min(1, dt * (player.riding ? 6 : 3));
    const task = this.task;
    let tX = tx, tY = ty, tZ = tz;
    if (task) {
      tX = task.target.x; tY = task.target.y + 0.35; tZ = task.target.z; k = Math.min(1, dt * 2.5);
      if (this.pos.distanceTo(task.target) < 0.9 && !task.arrived) { task.arrived = true; if (task.arrive) task.arrive(this); }
    }
    const ox = this.pos.x, oz = this.pos.z;
    this.pos.x += (tX - this.pos.x) * k; this.pos.y += (tY - this.pos.y) * k; this.pos.z += (tZ - this.pos.z) * k;
    const vx = this.pos.x - ox, vz = this.pos.z - oz;
    if (Math.hypot(vx, vz) > 0.002) {
      let diff = Math.atan2(vx, vz) - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 6);
    }
    const perched = task && task.arrived;
    this.flap += dt * (perched ? 3 : 18);
    const a = Math.sin(this.flap) * (perched ? 0.1 : 0.7);
    if (perched && task.eat) this.head.rotation.x = 0.4 + Math.sin(performance.now() / 80) * 0.3; else this.head.rotation.x = 0;
    this.wings[0].rotation.z = a; this.wings[1].rotation.z = -a;
    this.head.rotation.y = Math.sin(performance.now() / 900) * 0.4;
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
    this.label.rotation.y = -this.yaw;
    for (const h of this.hearts) { h.life -= dt; h.sprite.position.y += dt * 0.8; h.sprite.material.opacity = Math.max(0, h.life); }
    this.hearts = this.hearts.filter((h) => { if (h.life <= 0) { this.root.remove(h.sprite); return false; } return true; });
    // Koko likes to talk
    this.talkTimer -= dt;
    if (this.talkTimer <= 0) {
      this.talkTimer = 18 + Math.random() * 25;
      const words = glooms.some((g) => !g.dead && g.pos.distanceTo(p) < 12) ? game.t.kokoGloom : game.t.kokoSays;
      this.say(words[Math.floor(Math.random() * words.length)], game);
    }
    if (this.bubbleLife > 0) { this.bubbleLife -= dt; if (this.bubbleLife <= 0) { this.root.remove(this.bubble); this.bubble = null; } }
  }

  say(text, game) {
    if (this.bubble) this.root.remove(this.bubble);
    this.bubble = makeLabel(text, 'rgba(255,255,255,0.92)', '#1f2a44');
    this.bubble.position.set(0, 1.0, 0);
    this.root.add(this.bubble);
    this.bubbleLife = 3;
    game.audio.chirp();
  }

  pet(game) {
    if (this.petCooldown > 0) { this.spawnHeart(); return false; }
    this.petCooldown = 8;
    this.say(game.t.kokoPetted, game);
    for (let i = 0; i < 3; i++) setTimeout(() => this.spawnHeart(), i * 200);
    return true;
  }

  spawnHeart() { Cat.prototype.spawnHeart.call(this); }
}
