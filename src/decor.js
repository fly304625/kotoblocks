// Furniture you buy and place anywhere you like: aim at the floor, turn it, put it down, pick it up again.
// Kept per location in the save (only on this device).
import * as THREE from 'three';
import { B } from './blocks.js';

const $ = (id) => document.getElementById(id);
const geoC = new Map(), matC = new Map();
const geo = (w, h, d) => { const k = `${w},${h},${d}`; if (!geoC.has(k)) geoC.set(k, new THREE.BoxGeometry(w, h, d)); return geoC.get(k); };
const mat = (c) => { if (!matC.has(c)) matC.set(c, new THREE.MeshLambertMaterial({ color: c })); return matC.get(c); };
function box(g, w, h, d, c, x, y, z) { const m = new THREE.Mesh(geo(w, h, d), mat(c)); m.position.set(x, y, z); g.add(m); return m; }

export const DECOR = { sofa: 20, bed: 25, table: 15, chair: 8, plant: 6, lamp: 10, rug: 10, shelf: 18, tv: 30, aquarium: 40, piano: 50, catTree: 25, snowglobe: 12, xmasTree: 15 };

// every model stands on y = 0 and looks along +z
export function makeDecor(id) {
  const g = new THREE.Group();
  if (id === 'sofa') { const c = '#2ec4b6'; box(g, 2.0, 0.45, 0.9, c, 0, 0.3, 0); box(g, 2.0, 0.8, 0.25, c, 0, 0.6, -0.4); box(g, 0.25, 0.65, 0.9, c, -1, 0.4, 0); box(g, 0.25, 0.65, 0.9, c, 1, 0.4, 0); box(g, 0.5, 0.3, 0.12, '#ffd23f', -0.45, 0.65, -0.22); box(g, 0.5, 0.3, 0.12, '#ff8fb8', 0.45, 0.65, -0.22); }
  if (id === 'bed') { box(g, 1.1, 0.3, 2.1, '#a8723f', 0, 0.25, 0); box(g, 1.1, 0.9, 0.12, '#a8723f', 0, 0.45, -1.0); box(g, 1.0, 0.18, 1.9, '#ffffff', 0, 0.48, 0); box(g, 1.04, 0.08, 1.3, '#8338ec', 0, 0.6, 0.35); box(g, 0.8, 0.16, 0.4, '#fff7e8', 0, 0.62, -0.7); }
  if (id === 'table') { box(g, 1.4, 0.08, 1.0, '#c88a4f', 0, 0.8, 0); for (const [x, z] of [[-0.6, -0.4], [0.6, -0.4], [-0.6, 0.4], [0.6, 0.4]]) box(g, 0.1, 0.78, 0.1, '#8a5a2b', x, 0.39, z); box(g, 0.3, 0.2, 0.3, '#ff7f50', 0.2, 0.94, 0); }
  if (id === 'chair') { for (const [x, z] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) box(g, 0.07, 0.45, 0.07, '#8a5a2b', x, 0.22, z); box(g, 0.46, 0.07, 0.46, '#e8443a', 0, 0.48, 0); box(g, 0.46, 0.5, 0.07, '#8a5a2b', 0, 0.75, -0.2); }
  if (id === 'plant') { box(g, 0.45, 0.4, 0.45, '#c0703a', 0, 0.2, 0); box(g, 0.7, 0.8, 0.7, '#3fae58', 0, 0.8, 0); box(g, 0.2, 0.2, 0.2, '#ff8fb8', 0.2, 1.25, 0.1); }
  if (id === 'lamp') { box(g, 0.4, 0.06, 0.4, '#33415c', 0, 0.03, 0); box(g, 0.06, 1.6, 0.06, '#33415c', 0, 0.8, 0); const s = box(g, 0.5, 0.4, 0.5, '#fff3c4', 0, 1.75, 0); s.material = new THREE.MeshBasicMaterial({ color: '#fff3c4' }); }
  if (id === 'rug') { box(g, 2.4, 0.03, 1.6, '#f15bb5', 0, 0.015, 0); box(g, 2.0, 0.035, 1.2, '#ffd1e3', 0, 0.02, 0); }
  if (id === 'shelf') { box(g, 1.6, 2.0, 0.45, '#8a5a2b', 0, 1.0, 0); const books = ['#e84a5f', '#3a86ff', '#ffbe0b', '#06d6a0', '#8338ec', '#ff7f50']; for (let s = 0; s < 3; s++) for (let i = 0; i < 6; i++) box(g, 0.16, 0.38, 0.3, books[(i + s * 2) % 6], -0.55 + i * 0.22, 0.35 + s * 0.62, 0.08); }
  if (id === 'tv') { box(g, 1.2, 0.5, 0.45, '#8a5a2b', 0, 0.25, 0); box(g, 1.3, 0.75, 0.08, '#1b1b1b', 0, 0.95, -0.1); const s = box(g, 1.18, 0.63, 0.02, '#3a86ff', 0, 0.95, -0.05); s.material = new THREE.MeshBasicMaterial({ color: '#3a86ff' }); g.userData.screen = s; }
  if (id === 'aquarium') { box(g, 1.1, 0.5, 0.55, '#33415c', 0, 0.25, 0); const w = box(g, 1.0, 0.6, 0.5, '#5ec8ff', 0, 0.8, 0); w.material = new THREE.MeshLambertMaterial({ color: '#5ec8ff', transparent: true, opacity: 0.55 }); g.userData.fish = [['#ff7f50', 0], ['#ffd23f', 2], ['#f15bb5', 4]].map(([c, ph]) => { const f = box(g, 0.14, 0.08, 0.05, c, 0, 0.8, 0); f.userData.ph = ph; return f; }); }
  if (id === 'piano') { box(g, 1.4, 1.0, 0.5, '#1b1b1b', 0, 0.5, -0.1); box(g, 1.3, 0.05, 0.25, '#ffffff', 0, 0.75, 0.25); for (let i = 0; i < 8; i++) box(g, 0.05, 0.06, 0.14, '#1b1b1b', -0.56 + i * 0.16, 0.79, 0.2); box(g, 0.6, 0.45, 0.35, '#8a5a2b', 0, 0.22, 0.65); }
  if (id === 'catTree') { box(g, 0.8, 0.1, 0.8, '#c9a8ff', 0, 0.05, 0); box(g, 0.16, 1.6, 0.16, '#d2a96a', 0, 0.8, 0); box(g, 0.6, 0.12, 0.6, '#c9a8ff', 0, 0.9, 0); box(g, 0.7, 0.4, 0.7, '#c9a8ff', 0, 1.75, 0); box(g, 0.3, 0.25, 0.05, '#5c4033', 0, 1.7, 0.36); }
  if (id === 'snowglobe') { box(g, 0.5, 0.15, 0.5, '#8a5a2b', 0, 0.08, 0); const s = box(g, 0.45, 0.45, 0.45, '#dff6ff', 0, 0.38, 0); s.material = new THREE.MeshLambertMaterial({ color: '#dff6ff', transparent: true, opacity: 0.6 }); box(g, 0.12, 0.2, 0.12, '#ffffff', 0, 0.3, 0); box(g, 0.08, 0.08, 0.08, '#ffffff', 0, 0.44, 0); }
  if (id === 'xmasTree') { box(g, 0.2, 0.3, 0.2, '#7a4a24', 0, 0.15, 0); for (const [w, y] of [[1.0, 0.45], [0.75, 0.85], [0.5, 1.2]]) box(g, w, 0.4, w, '#2f9e4f', 0, y, 0); const s = box(g, 0.2, 0.2, 0.06, '#ffd23f', 0, 1.55, 0); s.rotation.z = Math.PI / 4; for (const [x, y, z, c] of [[0.5, 0.5, 0.2, '#ff4d5a'], [-0.38, 0.85, 0.1, '#3a86ff'], [0.2, 1.2, 0.26, '#ffd23f'], [-0.5, 0.45, -0.2, '#06d6a0']]) box(g, 0.1, 0.1, 0.1, c, x, y, z); }
  return g;
}

export function animateDecor(g, t) {
  const u = g.userData;
  if (u.screen) u.screen.material.color.setHSL((t * 0.15) % 1, 0.7, 0.55);
  if (u.fish) for (const f of u.fish) { const a = t * 0.8 + f.userData.ph; f.position.x = Math.sin(a) * 0.38; f.position.y = 0.75 + Math.sin(a * 1.7) * 0.12; f.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI; }
}

export class Decor {
  constructor(game, saved) {
    this.game = game;
    this.items = [];
    this.placing = null;
    this.t = 0;
    if (Array.isArray(saved)) for (const d of saved.slice(0, 300)) {
      if (!d || !DECOR[d.id] || ![d.x, d.y, d.z, d.r].every(Number.isFinite)) continue;
      this.add(d.id, d.x, d.y, d.z, d.r);
    }
  }
  add(id, x, y, z, r) {
    const g = makeDecor(id);
    g.position.set(x, y, z); g.rotation.y = r;
    this.game.scene.add(g);
    const it = { id, g };
    this.items.push(it);
    return it;
  }
  toSave() { return this.items.map(({ id, g }) => ({ id, x: +g.position.x.toFixed(2), y: +g.position.y.toFixed(2), z: +g.position.z.toFixed(2), r: +g.rotation.y.toFixed(3) })); }

  // the picker: what you have in your boxes
  open() {
    const g = this.game, t = g.t, L = g.life, inv = L.decorInv();
    const ids = Object.keys(DECOR).filter((id) => inv[id] > 0);
    if (!ids.length) { g.toast(t.decorNone, 4); return; }
    L.ui(t.decorTitle, t.decorHelp, [...ids.map((id) => [`${t.decor[id]} <small>× ${inv[id]}</small>`, () => { L.closeUI(); this.startPlacing(id); }]), [t.close, () => L.closeUI(), 'bye']]);
  }

  startPlacing(id) {
    this.cancel();
    const g = makeDecor(id);
    g.traverse((o) => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.6; } });
    this.game.scene.add(g);
    this.placing = { id, g, r: this.game.player.yaw + Math.PI };
    document.body.classList.add('placing');
    this.game.toast(this.game.isTouch ? this.game.t.decorPlaceTouch : this.game.t.decorPlace, 5);
  }
  cancel() {
    if (!this.placing) return;
    this.game.scene.remove(this.placing.g);
    this.placing = null;
    document.body.classList.remove('placing');
  }
  rotate() { if (this.placing) { this.placing.r += Math.PI / 2; this.game.audio.place(); } }

  spot() {
    const g = this.game, hit = g.world.raycast(g.eye(), g.lookDir(), 7);
    if (hit && hit.normal[1] === 1) return [hit.x + 0.5, hit.y + 1, hit.z + 0.5];
    const p = g.player.pos, a = g.player.yaw, x = p.x - Math.sin(a) * 2, z = p.z - Math.cos(a) * 2;
    return [Math.floor(x) + 0.5, g.world.groundNear(x, p.y + 1, z), Math.floor(z) + 0.5];
  }
  put() {
    const pl = this.placing, g = this.game;
    if (!pl) return;
    if (!g.life.takeDecor(pl.id)) { this.cancel(); return; }
    const [x, y, z] = this.spot();
    this.add(pl.id, x, y, z, pl.r);
    g.audio.place();
    g.writeSave();
    const left = g.life.decorInv()[pl.id] || 0;
    if (!left) this.cancel();
    g.updateRideButton();
  }
  pickUp(it) {
    const g = this.game;
    this.game.scene.remove(it.g);
    this.items = this.items.filter((x) => x !== it);
    g.life.giveDecor(it.id);
    g.audio.dig();
    g.toast(g.t.decorPicked(g.t.decor[it.id]), 3);
    g.writeSave();
  }

  action() {
    const g = this.game, t = g.t;
    if (this.placing) return [t.decorPut(t.decor[this.placing.id]), () => this.put()];
    if (g.riding) return null;
    const p = g.player.pos;
    let best = null, bd = 1.6;
    for (const it of this.items) { const d = Math.hypot(it.g.position.x - p.x, it.g.position.z - p.z); if (d < bd && Math.abs(it.g.position.y - p.y) < 2) { bd = d; best = it; } }
    return best ? [t.decorTake(t.decor[best.id]), () => this.pickUp(best)] : null;
  }

  update(dt) {
    this.t += dt;
    for (const it of this.items) animateDecor(it.g, this.t);
    const pl = this.placing;
    if (pl) { const [x, y, z] = this.spot(); pl.g.position.set(x, y, z); pl.g.rotation.y = pl.r; }
  }

  dispose() { this.cancel(); for (const it of this.items) this.game.scene.remove(it.g); this.items = []; }
}
