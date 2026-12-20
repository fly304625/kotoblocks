// Things you can ride: your own cars (in the city) and a small plane.
// Arcade physics made for young players: no crashes, nothing breaks. Original code, MIT.
import * as THREE from 'three';
import { buildVehicle } from './vehicles.js';
import { G } from './world.js';
import { B, isSolid } from './blocks.js';

export const CAR_COLORS = ['#ff4d7d', '#3a7be8', '#f2c230', '#38b26a', '#8e5be8', '#ff8c2e'];
export const PLANE = 99;

const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
const box = (g, w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };

export function buildPlane() {
  const g = new THREE.Group();
  const body = new THREE.Group(); // tilts for climbing and banking
  body.position.y = 1.0;
  g.add(body);
  const yel = lam('#ffd23f'), red = lam('#ff4d5a'), wht = lam('#f6f6f2'), glass = lam('#3a5f80'), dark = lam('#2b2b30');
  box(body, 1.3, 1.2, 5.0, yel, 0, 0, 0);              // fuselage
  box(body, 1.32, 0.5, 1.4, glass, 0, 0.55, 0.6);      // cockpit
  box(body, 8.0, 0.18, 1.5, red, 0, 0.1, 0.4);         // wings
  box(body, 0.6, 0.2, 1.55, wht, 3.2, 0.12, 0.4); box(body, 0.6, 0.2, 1.55, wht, -3.2, 0.12, 0.4);
  box(body, 3.0, 0.14, 0.9, red, 0, 0.2, -2.2);        // tail wing
  box(body, 0.14, 1.2, 0.9, red, 0, 0.9, -2.2);        // fin
  box(body, 0.9, 0.9, 0.3, wht, 0, 0, 2.6);            // nose
  const prop = new THREE.Group(); prop.position.set(0, 0, 2.8); body.add(prop);
  box(prop, 2.4, 0.22, 0.08, dark, 0, 0, 0); box(prop, 0.22, 2.4, 0.08, dark, 0, 0, 0);
  box(g, 0.12, 0.6, 0.12, dark, 0.9, 0.3, 0.8); box(g, 0.12, 0.6, 0.12, dark, -0.9, 0.3, 0.8); box(g, 0.12, 0.5, 0.12, dark, 0, 0.3, -2.0); // legs
  box(g, 0.2, 0.36, 0.36, dark, 0.9, 0.18, 0.8); box(g, 0.2, 0.36, 0.36, dark, -0.9, 0.18, 0.8);
  return { g, body, prop, half: 2.6, width: 1.4, span: 4.0, wheels: [] };
}

export function buildRideMesh(code) {
  if (code === PLANE) return buildPlane();
  return buildVehicle('car', CAR_COLORS[(code - 1) % CAR_COLORS.length]);
}

class Ride {
  constructor(scene, code, x, y, z, h) {
    this.code = code;
    this.kind = code === PLANE ? 'plane' : 'car';
    Object.assign(this, buildRideMesh(code));
    scene.add(this.g);
    this.pos = new THREE.Vector3(x, y, z);
    this.h = h; this.v = 0; this.vy = 0; this.flying = false; this.roll = 0; this.pitch = 0;
    this.place();
  }
  get fwd() { return new THREE.Vector3(Math.sin(this.h), 0, Math.cos(this.h)); }
  place() {
    this.g.position.copy(this.pos);
    this.g.rotation.y = this.h;
    if (this.body) { this.body.rotation.set(this.pitch, 0, this.roll); }
  }
  // points around the footprint, in world space
  points(h, x, z, pad = 0) {
    const s = Math.sin(h), c = Math.cos(h), out = [];
    const half = this.half + pad, w = (this.kind === 'plane' ? this.span : this.width / 2) + pad;
    for (const a of [-half, 0, half]) for (const l of [-w, 0, w]) out.push([x + s * a + c * l, z + c * a - s * l, a]);
    return out;
  }
}

export class Rides {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.list = [];
    if (world.urban) {
      // three cars wait on the central square, in front of the flower beds
      const x0 = world.lots[world.mid] + 2, z0 = world.lots[world.mid] + 2;
      this.list.push(new Ride(scene, 1, x0 + 6, G + 1, z0 + 1, -Math.PI / 2));
      this.list.push(new Ride(scene, 2, x0 + 14, G + 1, z0 + 1, Math.PI / 2));
      this.list.push(new Ride(scene, 3, x0 + 12, G + 1, z0 + 20, -Math.PI / 2));
      const p = world.planeSpot;
      if (p) this.list.push(new Ride(scene, PLANE, p.x, p.y, p.z, p.h));
    } else {
      const s = this.flatSpot(world);
      if (s) this.list.push(new Ride(scene, PLANE, s.x, s.y, s.z, 0));
    }
  }

  // a flat dry place for the plane, near the spawn
  flatSpot(world) {
    const sp = world.findSpawn();
    for (let r = 6; r < 60; r += 2) for (let a = 0; a < 24; a++) {
      const x = Math.floor(sp.x + Math.cos(a / 24 * Math.PI * 2) * r), z = Math.floor(sp.z + Math.sin(a / 24 * Math.PI * 2) * r);
      const y = world.surfaceY(x, z);
      let ok = y > 13;
      for (let dx = -4; dx <= 4 && ok; dx++) for (let dz = -3; dz <= 3 && ok; dz++) {
        if (world.surfaceY(x + dx, z + dz) !== y || world.get(x + dx, y - 1, z + dz) === B.WATER) ok = false;
      }
      if (ok) return { x: x + 0.5, y, z: z + 0.5 };
    }
    return null;
  }

  dispose() { for (const r of this.list) this.scene.remove(r.g); this.list = []; }

  nearest(pos, maxD) {
    let best = null, bd = maxD;
    for (const r of this.list) {
      if (r.driver) continue;
      const d = Math.hypot(r.pos.x - pos.x, r.pos.z - pos.z) - (r.kind === 'plane' ? 2.5 : 1.4);
      if (d < bd && Math.abs(r.pos.y - pos.y) < 3) { bd = d; best = r; }
    }
    return best;
  }

  blocked(r, h, x, z, y) {
    const w = this.world;
    for (const [px, pz] of r.points(h, x, z)) {
      const bx = Math.floor(px), bz = Math.floor(pz), by = Math.floor(y + 0.05);
      if (bx < 0 || bz < 0 || bx >= w.size || bz >= w.size) return true;
      if (isSolid(w.get(bx, by, bz)) || isSolid(w.get(bx, by + 1, bz))) return true;
      if (r.kind === 'car' && !isSolid(w.get(bx, by - 1, bz))) return true; // no driving off a ledge
    }
    return false;
  }

  // in: { thr: -1..1, steer: -1..1, fast }
  drive(r, dt, inp, game) {
    if (r.kind === 'car') this.driveCar(r, dt, inp, game);
    else this.flyPlane(r, dt, inp);
    r.place();
    for (const wh of r.wheels) wh.rotation.x += (r.v * dt) / 0.34;
    if (r.prop) r.prop.rotation.z += dt * (r.flying || inp.thr > 0 ? 40 : 4);
  }

  driveCar(r, dt, inp, game) {
    const max = inp.fast ? 15 : 11;
    const target = inp.thr > 0 ? inp.thr * max : inp.thr < 0 ? inp.thr * 5 : 0;
    const a = Math.sign(target - r.v) !== Math.sign(r.v) && r.v !== 0 ? 16 : inp.thr ? 7 : 5;
    const dv = target - r.v;
    r.v += Math.sign(dv) * Math.min(Math.abs(dv), a * dt);
    const turn = -inp.steer * Math.max(-1, Math.min(1, r.v / 4)) * 1.9 * dt;
    // stop for people, cats and other cars in front
    if (r.v > 0.5 && this.someoneAhead(r, game)) { r.v = Math.max(0, r.v - 30 * dt); if (!r.honked) { game.audio.honk(false); r.honked = true; } }
    else r.honked = false;
    const nh = r.h + turn;
    const nx = r.pos.x + Math.sin(nh) * r.v * dt, nz = r.pos.z + Math.cos(nh) * r.v * dt;
    if (!this.blocked(r, nh, nx, nz, r.pos.y)) { r.h = nh; r.pos.x = nx; r.pos.z = nz; }
    else if (!this.blocked(r, nh, r.pos.x, r.pos.z, r.pos.y)) { r.h = nh; r.v *= -0.2; }
    else r.v *= -0.2;
  }

  someoneAhead(r, game) {
    const f = r.fwd, sign = Math.sign(r.v) || 1;
    const check = (p, rad) => {
      const rx = p.x - r.pos.x, rz = p.z - r.pos.z;
      const along = (rx * f.x + rz * f.z) * sign, lat = Math.abs(rx * f.z - rz * f.x);
      return along > 0 && along < r.half + 1.6 + rad && lat < r.width / 2 + 0.3 + rad && Math.abs(p.y - r.pos.y) < 2;
    };
    if (game.crowd) for (const p of game.crowd.people) if (check(p.pos, 0.3)) return true;
    for (const a of game.net.agents()) if (check(a.pos, 0.3)) return true;
    if (game.traffic) for (const v of game.traffic.vehicles) if (check(v.pos, v.half * 0.6)) return true;
    for (const o of this.list) if (o !== r && check(o.pos, 1)) return true;
    return false;
  }

  groundUnder(r, h, x, z) {
    let g = 0;
    for (const [px, pz] of r.points(h, x, z)) g = Math.max(g, this.world.surfaceY(px, pz));
    return g;
  }

  flyPlane(r, dt, inp) {
    const ground = this.groundUnder(r, r.h, r.pos.x, r.pos.z);
    if (!r.flying && inp.thr > 0) { r.flying = true; }
    const cruise = inp.fast ? 20 : 13;
    if (r.flying) {
      r.v += (cruise - r.v) * Math.min(1, dt * 0.8);
      const climb = r.v > 7 ? inp.thr * 7 : r.v > 4 ? 2 : 0;
      r.vy += (climb - r.vy) * Math.min(1, dt * 3);
      // touch the ground gently while going down: landing
      if (r.pos.y <= ground + 0.05 && inp.thr < 0) { r.flying = false; }
    } else {
      r.v = Math.max(0, r.v - 10 * dt);
      r.vy = 0;
    }
    const turn = -inp.steer * (r.flying ? 1.3 : r.v > 0.5 ? 1 : 0) * dt;
    const nh = r.h + turn;
    const SIZE = this.world.size;
    const nx = Math.max(3, Math.min(SIZE - 3, r.pos.x + Math.sin(nh) * r.v * dt));
    const nz = Math.max(3, Math.min(SIZE - 3, r.pos.z + Math.cos(nh) * r.v * dt));
    const ny = Math.min(80, r.pos.y + r.vy * dt);
    const g2 = this.groundUnder(r, nh, nx, nz);
    r.h = nh;
    if (g2 > ny + 1.5) {
      // a building ahead: climb up its wall instead of crashing
      r.vy = 10; r.v = Math.max(4, r.v * 0.97);
      r.pos.y = Math.min(80, r.pos.y + 10 * dt);
    } else {
      r.pos.x = nx; r.pos.z = nz;
      r.pos.y = Math.max(ny, g2);
    }
    // nicer look: bank into turns, nose follows climbing
    r.roll += ((r.flying ? inp.steer * 0.55 : 0) - r.roll) * Math.min(1, dt * 4);
    r.pitch += ((r.flying ? -r.vy * 0.06 : 0) - r.pitch) * Math.min(1, dt * 4);
  }

  // where to put the player when they get out
  exitSpot(r) {
    const w = this.world, f = r.fwd;
    const side = new THREE.Vector3(f.z, 0, -f.x);
    const off = r.kind === 'plane' ? 4.6 : 1.6;
    const cands = [side.clone().multiplyScalar(off), side.clone().multiplyScalar(-off), f.clone().multiplyScalar(-(r.half + 1)), f.clone().multiplyScalar(r.half + 1)];
    for (const c of cands) {
      const x = r.pos.x + c.x, z = r.pos.z + c.z;
      const y = w.groundNear(x, r.pos.y, z);
      if (Math.abs(y - r.pos.y) < 3 && !isSolid(w.get(Math.floor(x), y, Math.floor(z))) && !isSolid(w.get(Math.floor(x), y + 1, Math.floor(z))))
        return new THREE.Vector3(Math.floor(x) + 0.5, y, Math.floor(z) + 0.5);
    }
    return new THREE.Vector3(r.pos.x, r.pos.y + 2.2, r.pos.z);
  }

  // a plane left in the air glides down to the ground below
  land(r) {
    r.pos.y = this.groundUnder(r, r.h, r.pos.x, r.pos.z); r.flying = false; r.v = 0; r.vy = 0; r.roll = 0; r.pitch = 0;
    r.place();
  }
}
