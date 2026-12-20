// City traffic: cars, vans and buses that drive on the right, take turns at
// crossroads and always stop for the player, the cats and people. Original code, MIT.
import * as THREE from 'three';
import { G } from './world.js';
import { B } from './blocks.js';
import { mulberry32 } from './noise.js';

// the road grid of the current world (set when the traffic starts; there is one at a time)
let C = [], N = 0, L = 30, CLOSED = new Set();
const STOP = 2.6;
const LANE = 1.25;
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const valid = (i, j) => i >= 0 && j >= 0 && i < N && j < N;
const open = (i, j, d) => valid(i + DIRS[d][0], j + DIRS[d][1]) && !CLOSED.has(`${i},${j},${i + DIRS[d][0]},${j + DIRS[d][1]}`);

const geoCache = new Map(), matCache = new Map();
const geo = (w, h, d) => { const k = `${w},${h},${d}`; if (!geoCache.has(k)) geoCache.set(k, new THREE.BoxGeometry(w, h, d)); return geoCache.get(k); };
const mat = (c, basic) => { const k = c + (basic ? 'b' : ''); if (!matCache.has(k)) matCache.set(k, basic ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshLambertMaterial({ color: c })); return matCache.get(k); };
const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 14).rotateZ(Math.PI / 2);
const wheelMat = new THREE.MeshLambertMaterial({ color: '#2b2b30' });
const hubGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.28, 8).rotateZ(Math.PI / 2);
const hubMat = new THREE.MeshLambertMaterial({ color: '#c9ccd1' });

function part(g, w, h, d, color, x, y, z, basic) {
  const m = new THREE.Mesh(geo(w, h, d), mat(color, basic));
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

export function buildVehicle(kind, color) {
  const g = new THREE.Group();
  const wheels = [];
  const wheel = (x, z) => {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.add(new THREE.Mesh(hubGeo, hubMat));
    w.position.set(x, 0.34, z);
    g.add(w); wheels.push(w);
  };
  const glass = '#33536f';
  let half, width, height, speed;
  if (kind === 'bus') {
    part(g, 2.0, 2.0, 6.0, color, 0, 1.35, 0);
    part(g, 2.04, 0.75, 4.6, glass, 0, 1.8, -0.4);
    part(g, 1.8, 0.95, 0.05, glass, 0, 1.75, 3.0);
    part(g, 2.04, 0.14, 6.04, '#ffffff', 0, 0.95, 0);
    part(g, 0.8, 1.4, 0.04, '#e9e9e9', 0.55, 1.15, 3.0); // door
    for (const sx of [-0.7, 0.7]) { part(g, 0.32, 0.2, 0.05, '#fff6c8', sx, 0.7, 3.02, true); part(g, 0.3, 0.2, 0.05, '#ff3b3b', sx, 0.7, -3.02, true); }
    wheel(-1.0, 2.0); wheel(1.0, 2.0); wheel(-1.0, -2.0); wheel(1.0, -2.0);
    half = 3.0; width = 2.0; height = 2.4; speed = 3.8;
  } else if (kind === 'van') {
    part(g, 1.8, 1.5, 3.8, '#f4f4f2', 0, 1.15, 0);
    part(g, 1.82, 0.3, 3.82, color, 0, 1.05, 0);
    part(g, 1.6, 0.55, 0.05, glass, 0, 1.55, 1.9);
    part(g, 1.82, 0.45, 0.8, glass, 0, 1.55, 1.3);
    for (const sx of [-0.6, 0.6]) { part(g, 0.3, 0.18, 0.05, '#fff6c8', sx, 0.75, 1.92, true); part(g, 0.3, 0.2, 0.05, '#ff3b3b', sx, 0.75, -1.92, true); }
    wheel(-0.85, 1.2); wheel(0.85, 1.2); wheel(-0.85, -1.2); wheel(0.85, -1.2);
    half = 1.9; width = 1.8; height = 2.0; speed = 4.6;
  } else {
    part(g, 1.7, 0.6, 3.4, color, 0, 0.64, 0);
    part(g, 1.5, 0.55, 1.8, glass, 0, 1.2, -0.25);
    part(g, 1.52, 0.1, 1.6, color, 0, 1.5, -0.25);
    part(g, 1.72, 0.2, 0.1, '#cfd2d6', 0, 0.45, 1.72);
    part(g, 1.72, 0.2, 0.1, '#cfd2d6', 0, 0.45, -1.72);
    for (const sx of [-0.55, 0.55]) { part(g, 0.32, 0.16, 0.04, '#fff6c8', sx, 0.74, 1.71, true); part(g, 0.3, 0.16, 0.04, '#ff3b3b', sx, 0.74, -1.71, true); }
    wheel(-0.8, 1.05); wheel(0.8, 1.05); wheel(-0.8, -1.05); wheel(0.8, -1.05);
    half = 1.7; width = 1.7; height = 1.6; speed = 5.4;
  }
  return { g, wheels, half, width, height, speed };
}

class Vehicle {
  constructor(scene, kind, color, i, j, dir, s, rand) {
    Object.assign(this, buildVehicle(kind, color));
    scene.add(this.g);
    this.rand = rand;
    this.i = i; this.j = j; this.dir = dir; this.s = s;
    this.phase = 'road';
    this.v = 0;
    this.pos = new THREE.Vector3();
    this.fwd = new THREE.Vector3();
    this.blockedFor = 0;
    this.honkCd = 0;
    this.next = -1;
    this.place();
  }

  get nodeB() { const [dx, dz] = DIRS[this.dir]; return [this.i + dx, this.j + dz]; }

  chooseNext() {
    const [bi, bj] = this.nodeB;
    const opts = [];
    for (let k = 0; k < 4; k++) {
      if (k === (this.dir + 2) % 4) continue;
      if (!open(bi, bj, k)) continue;
      opts.push(k);
      if (k === this.dir) opts.push(k); // going straight is a bit more likely
    }
    return opts[Math.floor(this.rand() * opts.length)];
  }

  turnPoints(nd) {
    const [bi, bj] = this.nodeB;
    const Bx = C[bi], Bz = C[bj];
    const [ox, oz] = DIRS[this.dir], [nx, nz] = DIRS[nd];
    const rox = -oz, roz = ox, rnx = -nz, rnz = nx;
    const P0 = new THREE.Vector3(Bx - ox * STOP + rox * LANE, G + 1, Bz - oz * STOP + roz * LANE);
    const P2 = new THREE.Vector3(Bx + nx * STOP + rnx * LANE, G + 1, Bz + nz * STOP + rnz * LANE);
    const k = (rnx * ox + rnz * oz) * LANE;
    const P1 = new THREE.Vector3(Bx + rox * LANE + ox * k, G + 1, Bz + roz * LANE + oz * k);
    return [P0, P1, P2];
  }

  startTurn() {
    [this.P0, this.P1, this.P2] = this.turnPoints(this.next);
    let len = 0, prev = this.P0.clone();
    for (let t = 0.1; t <= 1.0001; t += 0.1) { const p = this.bez(t); len += p.distanceTo(prev); prev = p; }
    this.len = len;
    this.t = 0;
    this.phase = 'turn';
  }

  bez(t) {
    const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
    return new THREE.Vector3(
      a * this.P0.x + b * this.P1.x + c * this.P2.x, G + 1,
      a * this.P0.z + b * this.P1.z + c * this.P2.z);
  }

  place() {
    if (this.phase === 'road') {
      const [dx, dz] = DIRS[this.dir];
      this.pos.set(C[this.i] + dx * this.s - dz * LANE, G + 1, C[this.j] + dz * this.s + dx * LANE);
      this.fwd.set(dx, 0, dz);
    } else {
      const t = this.t;
      this.pos.copy(this.bez(t));
      this.fwd.set(
        2 * (1 - t) * (this.P1.x - this.P0.x) + 2 * t * (this.P2.x - this.P1.x), 0,
        2 * (1 - t) * (this.P1.z - this.P0.z) + 2 * t * (this.P2.z - this.P1.z)).normalize();
    }
    this.g.position.copy(this.pos);
    this.g.rotation.y = Math.atan2(this.fwd.x, this.fwd.z);
  }
}

export class Traffic {
  constructor(scene, world, seed) {
    this.scene = scene;
    this.world = world;
    this.reserved = new Map();
    this.vehicles = [];
    C = world.roads.map((r) => r + 2.5); // road centre lines = crossroad centres
    N = C.length; L = C[1] - C[0]; CLOSED = world.closed || new Set();
    const big = world.size > 200;
    const rand = mulberry32(seed ^ 0x5eed);
    const segs = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let d = 0; d < 4; d++)
      if (open(i, j, d)) segs.push([i, j, d]);
    for (let k = segs.length - 1; k > 0; k--) { const m = Math.floor(rand() * (k + 1)); [segs[k], segs[m]] = [segs[m], segs[k]]; }
    const colors = ['#e8443a', '#3a7be8', '#f2c230', '#ffffff', '#38b26a', '#ff8c2e', '#8e5be8', '#2fc0c8', '#ff7aa8'];
    const plan = [];
    for (let k = 0; k < (big ? 80 : 26); k++) plan.push(['car', colors[k % colors.length]]);
    for (let r = 0; r < (big ? 2 : 1); r++) {
      plan.push(['bus', '#2f7de0'], ['bus', '#f2b51c'], ['bus', '#38b26a'], ['bus', '#e8443a']);
      plan.push(['van', '#e8443a'], ['van', '#3a7be8'], ['van', '#38b26a'], ['van', '#ff8c2e']);
    }
    plan.forEach(([kind, color], k) => {
      const [i, j, d] = segs[k];
      this.vehicles.push(new Vehicle(scene, kind, color, i, j, d, STOP + 2 + rand() * (L - 2 * STOP - 8), rand));
    });
  }

  dispose() { for (const v of this.vehicles) this.scene.remove(v.g); this.vehicles = []; }

  obstacle(v, agents) {
    const f = v.fwd, p = v.pos;
    for (const a of agents) {
      const rx = a.pos.x - p.x, rz = a.pos.z - p.z;
      const along = rx * f.x + rz * f.z, lat = Math.abs(rx * f.z - rz * f.x);
      if (along > 0 && along < v.half + 2.2 && lat < v.width / 2 + 0.6 && Math.abs(a.pos.y - p.y) < 2.5) return a.isPlayer ? 'player' : 'agent';
    }
    for (const o of this.vehicles) {
      if (o === v) continue;
      const rx = o.pos.x - p.x, rz = o.pos.z - p.z;
      const along = rx * f.x + rz * f.z, lat = Math.abs(rx * f.z - rz * f.x);
      if (along > 0 && along < v.half + o.half + 1.2 && lat < 1.1) {
        if (v.phase === 'road' || o.phase === 'road') return 'car';
      }
    }
    const w = this.world;
    for (const d of [v.half + 0.4, v.half + 1.3]) {
      const x = Math.floor(p.x + f.x * d), z = Math.floor(p.z + f.z * d);
      if (w.solidAt(x, G + 1, z) || !w.solidAt(x, G, z) || w.get(x, G, z) === B.WATER) return 'block';
    }
    return null;
  }

  exitClear(v) {
    const P2 = v.turnPoints(v.next)[2];
    for (const o of this.vehicles) if (o !== v && o.pos.distanceTo(P2) < o.half + v.half + 0.6) return false;
    return true;
  }

  snapshot() { const a = []; for (const v of this.vehicles) a.push(+v.pos.x.toFixed(2), +v.pos.z.toFixed(2), +v.g.rotation.y.toFixed(3), +v.v.toFixed(2)); return a; }
  applySnapshot(a) { this.remote = true; this.vehicles.forEach((v, i) => { v.target = a.slice(i * 4, i * 4 + 4); }); }

  updateRemote(dt, v) {
    const t = v.target; if (!t) return;
    const k = Math.min(1, dt * 8);
    if (Math.hypot(t[0] - v.pos.x, t[1] - v.pos.z) > 6) v.pos.set(t[0], G + 1, t[1]);
    else { v.pos.x += (t[0] - v.pos.x) * k; v.pos.z += (t[1] - v.pos.z) * k; }
    let d = t[2] - v.g.rotation.y;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    v.g.rotation.y += d * k;
    v.fwd.set(Math.sin(v.g.rotation.y), 0, Math.cos(v.g.rotation.y));
    v.v = t[3];
    v.g.position.copy(v.pos);
  }

  update(dt, agents, player, audio) {
    for (const v of this.vehicles) {
      v.g.visible = Math.abs(v.pos.x - player.pos.x) < 90 && Math.abs(v.pos.z - player.pos.z) < 90;
      if (this.remote) { this.updateRemote(dt, v); for (const w of v.wheels) w.rotation.x += (v.v * dt) / 0.34; this.pushPlayer(v, player); continue; }
      let target = v.speed;
      if (v.phase === 'road') {
        const end = L - STOP;
        if (end - v.s < 4) target = Math.min(target, 2.2 + (end - v.s)); // slow down before the crossroad
        if (v.s >= end - 0.01) {
          if (v.next < 0) v.next = v.chooseNext();
          const key = v.nodeB.join(',');
          const holder = this.reserved.get(key);
          if ((holder && holder !== v) || !this.exitClear(v)) target = 0;
          else { this.reserved.set(key, v); v.startTurn(); }
        }
      }
      const ob = this.obstacle(v, agents);
      if (ob) target = 0;
      if (ob === 'player') v.blockedFor += dt; else v.blockedFor = 0;
      v.honkCd -= dt;
      if (v.blockedFor > 1.2 && v.honkCd <= 0) { v.honkCd = 6; if (v.pos.distanceTo(player.pos) < 14) audio.honk(v.half > 2.5); }
      const dv = target - v.v;
      v.v += Math.sign(dv) * Math.min(Math.abs(dv), (dv < 0 ? 14 : 3.5) * dt);
      if (v.phase === 'road') {
        v.s = Math.min(L - STOP, v.s + v.v * dt);
      } else {
        v.t += (v.v * dt) / v.len;
        if (v.t >= 1) {
          const key = v.nodeB.join(',');
          if (this.reserved.get(key) === v) this.reserved.delete(key);
          [v.i, v.j] = v.nodeB;
          v.dir = v.next; v.next = -1;
          v.s = STOP + (v.t - 1) * v.len;
          v.phase = 'road';
        }
      }
      v.place();
      for (const w of v.wheels) w.rotation.x += (v.v * dt) / 0.34;
      this.pushPlayer(v, player);
    }
  }

  // gently push the player out of a vehicle body
  pushPlayer(v, player) {
    if (player.riding) return;
    {
      const rx = player.pos.x - v.pos.x, rz = player.pos.z - v.pos.z;
      const along = rx * v.fwd.x + rz * v.fwd.z, lat = rx * v.fwd.z - rz * v.fwd.x;
      const ox = v.half + 0.3 - Math.abs(along), oz = v.width / 2 + 0.3 - Math.abs(lat);
      if (ox > 0 && oz > 0 && player.pos.y < v.pos.y + v.height && player.pos.y + 1.7 > v.pos.y) {
        if (oz < ox) { const s = Math.sign(lat) || 1; player.pos.x += v.fwd.z * oz * s; player.pos.z -= v.fwd.x * oz * s; }
        else { const s = Math.sign(along) || 1; player.pos.x += v.fwd.x * ox * s; player.pos.z += v.fwd.z * ox * s; }
      }
    }
  }
}
