// City people who stroll around the blocks on the sidewalks and say hello.
// Simple original box figures. Original code, MIT.
import * as THREE from 'three';
import { LOT_W, G } from './world.js';
import { mulberry32 } from './noise.js';
import { METRO_BIG } from './metro.js';

const SKIN = ['#f7d5b8', '#eab894', '#cf956c', '#9a6644', '#6e4630', '#f3c9a3'];
const HAIR = ['#2b1d14', '#5a3a22', '#d2a96a', '#151515', '#a0522d', '#e9dcc0', '#8a8a8a', '#c0392b'];
const SHIRT = ['#e84a5f', '#3a86ff', '#ffbe0b', '#8338ec', '#06d6a0', '#ff7f50', '#ffffff', '#2ec4b6', '#f15bb5', '#90be6d'];
const PANTS = ['#33415c', '#5c4033', '#2d2d2d', '#4a6fa5', '#6b705c', '#8d99ae'];

const geoCache = new Map(), matCache = new Map();
const geo = (w, h, d) => { const k = `${w},${h},${d}`; if (!geoCache.has(k)) geoCache.set(k, new THREE.BoxGeometry(w, h, d)); return geoCache.get(k); };
const mat = (c) => { if (!matCache.has(c)) matCache.set(c, new THREE.MeshLambertMaterial({ color: c })); return matCache.get(c); };
function box(parent, w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(geo(w, h, d), mat(color));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const pick = (rand, arr) => arr[Math.floor(rand() * arr.length)];

function bubble(text) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 96;
  const g = c.getContext('2d');
  g.font = 'bold 40px system-ui, sans-serif';
  const w = Math.min(500, g.measureText(text).width + 40);
  g.fillStyle = '#ffffff';
  g.beginPath(); g.roundRect((512 - w) / 2, 6, w, 70, 30); g.fill();
  g.beginPath(); g.moveTo(246, 74); g.lineTo(256, 92); g.lineTo(266, 74); g.fill();
  g.fillStyle = '#1f2a44'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 42);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(2.4, 0.45, 1);
  return s;
}

export function buildFigure(rand, kid, outfit) {
    const self = { legs: [], arms: [] };
    const o = outfit || {
      skin: pick(rand, SKIN), hair: pick(rand, HAIR), shirt: pick(rand, SHIRT), pants: pick(rand, PANTS), shoes: '#3b3b3b',
      hairStyle: rand() < 0.45 ? 'long' : 'short', pattern: 'plain',
    };
    if (!outfit) { if (rand() < 0.25) { o.hat = 'cap'; o.hatColor = pick(rand, SHIRT); } else o.hat = 'none'; }
    const { skin, hair, shirt, pants } = o;
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);

    for (const sx of [-0.11, 0.11]) {
      const leg = new THREE.Group();
      leg.position.set(sx, 0.62, 0);
      box(leg, 0.18, 0.56, 0.2, pants, 0, -0.28, 0);
      box(leg, 0.19, 0.1, 0.26, o.shoes || '#3b3b3b', 0, -0.57, 0.03);
      body.add(leg); self.legs.push(leg);
    }
    box(body, 0.46, 0.6, 0.28, shirt, 0, 0.92, 0);
    // a picture on the shirt
    const deco = shirt.toLowerCase() === '#ffffff' ? '#3a86ff' : '#ffffff';
    if (o.pattern === 'stripes') for (const y of [0.74, 0.9, 1.06]) box(body, 0.47, 0.06, 0.29, deco, 0, y, 0);
    if (o.pattern === 'star') {
      box(body, 0.16, 0.06, 0.02, '#ffd23f', 0, 0.96, 0.145); box(body, 0.06, 0.16, 0.02, '#ffd23f', 0, 0.95, 0.145);
      box(body, 0.1, 0.1, 0.02, '#ffd23f', 0, 0.94, 0.144);
    }
    if (o.pattern === 'heart') {
      box(body, 0.07, 0.07, 0.02, '#ff4d7d', -0.04, 0.98, 0.145); box(body, 0.07, 0.07, 0.02, '#ff4d7d', 0.04, 0.98, 0.145);
      box(body, 0.1, 0.08, 0.02, '#ff4d7d', 0, 0.92, 0.145);
    }

    for (const sx of [-0.31, 0.31]) {
      const arm = new THREE.Group();
      arm.position.set(sx, 1.18, 0);
      box(arm, 0.14, 0.5, 0.16, shirt, 0, -0.24, 0);
      box(arm, 0.13, 0.12, 0.15, skin, 0, -0.54, 0);
      body.add(arm); self.arms.push(arm);
    }
    const head = new THREE.Group();
    head.position.set(0, 1.44, 0);
    body.add(head);

    box(head, 0.44, 0.42, 0.4, skin, 0, 0, 0);
    if (o.hairStyle !== 'none') {
      box(head, 0.46, 0.12, 0.42, hair, 0, 0.24, 0);
      box(head, 0.46, 0.3, 0.08, hair, 0, 0.08, -0.2);
      if (o.hairStyle === 'long') box(head, 0.46, 0.4, 0.1, hair, 0, -0.12, -0.21);
      if (o.hairStyle === 'spiky') for (const [x, z] of [[-0.12, 0.05], [0.12, 0.05], [0, -0.08], [0, 0.12]]) box(head, 0.1, 0.12, 0.1, hair, x, 0.34, z);
    }
    const hc = o.hatColor || '#e84a5f';
    if (o.hat === 'cap') { box(head, 0.48, 0.1, 0.46, hc, 0, 0.29, 0); box(head, 0.36, 0.04, 0.22, hc, 0, 0.25, 0.3); }
    if (o.hat === 'beanie') { box(head, 0.48, 0.18, 0.44, hc, 0, 0.27, 0); box(head, 0.49, 0.06, 0.45, '#ffffff', 0, 0.19, 0); box(head, 0.1, 0.1, 0.1, '#ffffff', 0, 0.41, 0); }
    if (o.hat === 'cat') for (const sx of [-0.14, 0.14]) { box(head, 0.12, 0.14, 0.06, hc, sx, 0.33, 0); box(head, 0.06, 0.08, 0.02, '#ffb3c6', sx, 0.32, 0.035); }
    if (o.hat === 'crown') { box(head, 0.46, 0.08, 0.42, '#ffd23f', 0, 0.3, 0); for (const [x, z] of [[-0.18, 0.17], [0, 0.17], [0.18, 0.17], [-0.18, -0.17], [0.18, -0.17]]) box(head, 0.08, 0.1, 0.06, '#ffd23f', x, 0.38, z); box(head, 0.06, 0.06, 0.02, '#e84a5f', 0, 0.3, 0.215); }
    if (o.hat === 'tophat') { box(head, 0.54, 0.04, 0.5, '#1b1b1b', 0, 0.24, 0); box(head, 0.36, 0.34, 0.34, '#1b1b1b', 0, 0.42, 0); box(head, 0.37, 0.07, 0.35, hc, 0, 0.3, 0); }
    if (o.hat === 'pirate') { box(head, 0.56, 0.16, 0.3, '#1b1b1b', 0, 0.3, 0); box(head, 0.3, 0.12, 0.2, '#1b1b1b', 0, 0.42, 0); box(head, 0.1, 0.1, 0.02, '#ffffff', 0, 0.32, 0.16); box(head, 0.14, 0.1, 0.02, '#1b1b1b', -0.1, 0.03, 0.215); }
    if (o.hat === 'helmet') { box(head, 0.5, 0.16, 0.46, '#ffbe0b', 0, 0.29, 0); box(head, 0.52, 0.04, 0.56, '#ffbe0b', 0, 0.22, 0.04); box(head, 0.08, 0.06, 0.48, '#ffd23f', 0, 0.38, 0); }
    if (o.hat === 'flowers') for (const [x, z, c] of [[-0.2, 0.12, '#ff8fb8'], [0, 0.2, '#ffd23f'], [0.2, 0.12, '#ff8fb8'], [-0.2, -0.12, '#ffffff'], [0.2, -0.12, '#ffffff'], [0, -0.2, '#ffd23f']]) { box(head, 0.12, 0.1, 0.12, c, x, 0.27, z); box(head, 0.06, 0.04, 0.06, '#90be6d', x, 0.25, z); }
    if (o.hat === 'festive') { box(head, 0.5, 0.08, 0.46, '#ffffff', 0, 0.24, 0); box(head, 0.42, 0.14, 0.4, hc, 0, 0.34, -0.01); box(head, 0.3, 0.12, 0.28, hc, 0.02, 0.46, -0.04); box(head, 0.18, 0.1, 0.16, hc, 0.06, 0.55, -0.08); box(head, 0.12, 0.12, 0.12, '#ffffff', 0.13, 0.6, -0.1); }
    for (const sx of [-0.1, 0.1]) box(head, 0.06, 0.07, 0.02, '#1b1b1b', sx, 0.03, 0.205);
    box(head, 0.14, 0.03, 0.02, '#a0524a', 0, -0.1, 0.205);
    g.scale.setScalar(kid ? 0.72 : 1);
    return { g, legs: self.legs, arms: self.arms, head };
}

class Person {
  // rect: the pavement ring around a city block that this person walks along
  constructor(scene, rand, rect, home) {
    this.rand = rand;
    const kid = rand() < 0.25;
    this.kid = kid;
    const fig = buildFigure(rand, kid);
    this.legs = fig.legs; this.arms = fig.arms; this.head = fig.head;
    const g = fig.g;
    scene.add(g);
    this.g = g;
    const r = rect || { ax: 0, bx: 1, az: 0, bz: 1 };
    this.ax = r.ax; this.bx = r.bx; this.az = r.az; this.bz = r.bz;
    this.sx = this.bx - this.ax; this.sz = this.bz - this.az;
    this.p = rand() * (this.sx + this.sz) * 2;
    this.dir = rand() < 0.5 ? 1 : -1;
    this.speed = (kid ? 1.5 : 1.0) + rand() * 0.5;
    this.pos = new THREE.Vector3();
    this.yaw = 0;
    this.walk = rand() * 6;
    this.pause = 0;
    this.blockedT = 0;
    this.greetCd = rand() * 5;
    this.bubble = null;
    this.bubbleLife = 0;
    if (home) { this.free = true; this.pos.copy(home); this.home = home.clone(); } else this.place(0);
  }

  // walking freely (friends, games, villagers): returns true while moving
  stepTo(tx, tz, speed, dt, world) {
    const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.15) return false;
    const s = Math.min(d, speed * dt), nx = this.pos.x + dx / d * s, nz = this.pos.z + dz / d * s;
    const gy = world.groundNear(nx, this.pos.y, nz);
    if (gy - this.pos.y > 1.2) { this.stuckT = (this.stuckT || 0) + dt; return true; }
    this.stuckT = 0;
    this.pos.x = nx; this.pos.z = nz;
    this.pos.y += (gy - this.pos.y) * Math.min(1, dt * 12);
    this.faceYaw = Math.atan2(dx, dz);
    return true;
  }

  pathPoint(p) {
    const sx = this.sx, sz = this.sz, P = (sx + sz) * 2;
    p = ((p % P) + P) % P;
    if (p < sx) return [this.ax + p, this.az, 1, 0];
    p -= sx;
    if (p < sz) return [this.bx, this.az + p, 0, 1];
    p -= sz;
    if (p < sx) return [this.bx - p, this.bz, -1, 0];
    p -= sx;
    return [this.ax, this.bz - p, 0, -1];
  }

  place() {
    const [x, z, dx, dz] = this.pathPoint(this.p);
    const mx = dx * this.dir, mz = dz * this.dir;
    // keep to the right of the walking direction
    this.pos.set(x - mz * 0.28, G + 1, z + mx * 0.28);
    this.mx = mx; this.mz = mz;
  }

  // guests in a shared game follow the host's copy of the crowd
  updateRemote(dt) {
    if (!this.target) return;
    const k = Math.min(1, dt * 8);
    const dx = this.target[0] - this.pos.x, dz = this.target[1] - this.pos.z;
    this.remoteMoving = Math.hypot(dx, dz) > 0.02;
    if (Math.hypot(dx, dz) > 4) { this.pos.x = this.target[0]; this.pos.z = this.target[1]; }
    else { this.pos.x += dx * k; this.pos.z += dz * k; }
    this.pos.y = G + 1;
    this.remoteYaw = this.target[2];
  }

  say(text, secs = 3) {
    if (this.bubble) this.g.remove(this.bubble);
    this.bubble = bubble(text);
    this.bubble.position.set(0, 2.25, 0);
    this.g.add(this.bubble);
    this.bubbleLife = secs;
  }

  update(dt, game) {
    const world = game.world, player = game.player;
    if (this.remote) { this.updateRemote(dt); }
    this.greetCd -= dt;
    const toP = new THREE.Vector3(player.pos.x - this.pos.x, 0, player.pos.z - this.pos.z);
    const dP = toP.length();
    if (dP < 3.2 && this.greetCd <= 0 && Math.abs(player.pos.y - this.pos.y) < 3) {
      this.greetCd = 40;
      const t = game.t;
      const name = game.settings.name;
      const lines = t.greet.slice();
      if (name) lines.push(t.greetName(name), t.greetName(name));
      this.say(lines[Math.floor(this.rand() * lines.length)]);
      this.pause = 2.2;
    }
    let moving = false;
    if (this.ctl && !this.remote) moving = this.ctl(dt, this, game);
    else if (this.remote) moving = this.remoteMoving;
    else if (this.pause > 0) this.pause -= dt;
    else {
      if (this.rand() < dt * 0.03) this.pause = 1 + this.rand() * 3;
      const ax = this.pos.x + this.mx * 0.6, az = this.pos.z + this.mz * 0.6;
      const blockAhead = world.solidAt(Math.floor(ax), G + 1, Math.floor(az)) || world.solidAt(Math.floor(ax), G + 2, Math.floor(az));
      const along = toP.x * this.mx + toP.z * this.mz, lat = Math.abs(toP.x * this.mz - toP.z * this.mx);
      const playerAhead = along > 0 && along < 1.1 && lat < 0.6;
      if (blockAhead || playerAhead) {
        this.blockedT += dt;
        if (this.blockedT > 1.5) { this.dir *= -1; this.blockedT = 0; }
      } else {
        this.blockedT = 0;
        this.p += this.dir * this.speed * dt;
        moving = true;
      }
    }
    if (!this.remote && !this.ctl) this.place();
    let want = this.remote ? this.remoteYaw : this.ctl ? (this.faceYaw ?? this.yaw) : Math.atan2(this.mx, this.mz);
    if (this.bubbleLife > 0 && dP < 5 && !(this.ctl && moving)) want = Math.atan2(toP.x, toP.z);
    let diff = want - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * Math.min(1, dt * 8);
    if (moving) this.walk += dt * this.speed * 5;
    const sw = moving ? Math.sin(this.walk) * 0.6 : 0;
    this.legs[0].rotation.x = sw; this.legs[1].rotation.x = -sw;
    this.arms[0].rotation.x = -sw; this.arms[1].rotation.x = sw;
    if (this.dance) { this.dance -= dt; const t = performance.now() / 150; this.arms[0].rotation.x = this.arms[1].rotation.x = -2.6 + Math.sin(t) * 0.5; this.bob = Math.abs(Math.sin(t)) * 0.4; if (this.dance <= 0) { this.dance = 0; this.bob = 0; } }
    if (this.bubbleLife > 0) {
      this.bubbleLife -= dt;
      this.arms[1].rotation.x = -2.6 + Math.sin(performance.now() / 120) * 0.3; // wave
      this.arms[1].rotation.z = 0.2;
      if (this.bubbleLife <= 0) { this.g.remove(this.bubble); this.bubble = null; this.arms[1].rotation.z = 0; }
    }
    if (this.hearts) { for (const h of this.hearts) { h.life -= dt; h.s.position.y += dt * 0.8; h.s.material.opacity = Math.max(0, h.life); } this.hearts = this.hearts.filter((h) => { if (h.life > 0) return true; this.g.remove(h.s); return false; }); }
    this.g.position.copy(this.pos);
    if (this.bob) this.g.position.y += this.bob;
    this.g.rotation.y = this.yaw;
  }
}

export class Crowd {
  constructor(scene, world, seed) {
    this.scene = scene;
    this.people = [];
    const rand = mulberry32(seed ^ 0xbeef);
    const L = world.lots, big = world.loc === 'metro';
    const rect = (li, lj, w = 1, d = 1) => ({ ax: L[li] + 1.5, bx: L[li + w - 1] + LOT_W - 1.5, az: L[lj] + 1.5, bz: L[lj + d - 1] + LOT_W - 1.5 });
    if (big) {
      // the megacity: one or two people around each block, more around the parks and the big places
      const seen = new Set();
      for (const b of METRO_BIG) {
        for (let a = 0; a < b.w; a++) for (let c = 0; c < b.d; c++) seen.add((b.li + a) + ',' + (b.lj + c));
        for (let k = 0; k < b.w * b.d * 2; k++) this.people.push(new Person(scene, rand, rect(b.li, b.lj, b.w, b.d)));
      }
      for (let li = 0; li < L.length; li++) for (let lj = 0; lj < L.length; lj++) {
        if (seen.has(li + ',' + lj)) continue;
        const ring = Math.max(Math.abs(li - 5.5), Math.abs(lj - 5.5));
        const n = world.lotKinds[li][lj] === 'park' ? 2 : ring < 3 ? 2 : 1;
        for (let k = 0; k < n; k++) this.people.push(new Person(scene, rand, rect(li, lj)));
      }
      return;
    }
    for (let li = 0; li < L.length; li++) for (let lj = 0; lj < L.length; lj++) {
      const n = world.lotKinds[li][lj] === 'park' ? 3 : 2;
      for (let k = 0; k < n; k++) this.people.push(new Person(scene, rand, rect(li, lj)));
    }
  }
  update(dt, game) {
    const pp = game.player.pos;
    for (const p of this.people) {
      const near = Math.abs(p.pos.x - pp.x) < 70 && Math.abs(p.pos.z - pp.z) < 70;
      p.g.visible = near;
      // far away people only take a step now and then: the megacity has a lot of them
      if (!near && !p.label) { p.farT = (p.farT || 0) + dt; if (p.farT < 0.3) continue; const step = p.farT; p.farT = 0; p.update(step, game); continue; }
      p.update(dt, game);
    }
  }
  snapshot() { const a = []; for (const p of this.people) a.push(+p.pos.x.toFixed(2), +p.pos.z.toFixed(2), +p.yaw.toFixed(2)); return a; }
  applySnapshot(a) { this.people.forEach((p, i) => { p.remote = true; p.target = [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]]; }); }
  dispose() { for (const p of this.people) this.scene.remove(p.g); this.people = []; }
}

// people in the island and snow locations: they stroll around near the home
export class Villagers {
  constructor(scene, world, seed) {
    this.scene = scene;
    this.people = [];
    const rand = mulberry32(seed ^ 0x51ab);
    const h = world.homeInfo;
    if (!h) return;
    for (let k = 0; k < 6; k++) {
      for (let tries = 0; tries < 40; tries++) {
        const x = h.x0 - 10 + rand() * 40, z = h.z0 - 12 + rand() * 36;
        const y = world.groundNear(x, h.y0 + 2, z);
        if (Math.abs(y - (h.y0 + 1)) > 3 || world.get(Math.floor(x), y - 1, Math.floor(z)) === 10) continue;
        if (x > h.x0 - 1 && x < h.x0 + 16 && z > h.z0 - 1 && z < h.z0 + 12) continue; // not inside the house
        const p = new Person(scene, rand, null, new THREE.Vector3(x, y, z));
        p.wander = { t: rand() * 3 };
        this.people.push(p);
        break;
      }
    }
  }
  update(dt, game) {
    const pp = game.player.pos;
    for (const p of this.people) {
      if (!p.ctl) p.ctl = wanderCtl;
      p.update(dt, game);
      p.g.visible = Math.abs(p.pos.x - pp.x) < 70 && Math.abs(p.pos.z - pp.z) < 70;
    }
  }
  dispose() { for (const p of this.people) this.scene.remove(p.g); this.people = []; }
}

export function wanderCtl(dt, p, game) {
  const w = p.wander || (p.wander = { t: 0 });
  if (p.pause > 0) { p.pause -= dt; return false; }
  w.t -= dt;
  if (!w.target || w.t <= 0 || (p.stuckT || 0) > 1) {
    const a = p.rand() * Math.PI * 2, r = 2 + p.rand() * 9;
    w.target = [p.home.x + Math.cos(a) * r, p.home.z + Math.sin(a) * r];
    w.t = 4 + p.rand() * 6; p.stuckT = 0;
    if (p.rand() < 0.3) { p.pause = 1 + p.rand() * 2; return false; }
  }
  return p.stepTo(w.target[0], w.target[1], p.speed * 0.8, dt, game.world);
}
