// The garden and the hen house: plant seeds, water them, harvest when ripe, collect eggs, sell at the market.
// Plants keep growing while you are away (the time is kept in the save on this device).
import * as THREE from 'three';
import { makeLabel } from './cats.js';

export const CROPS = { carrot: { seed: 2, price: 4, time: 60, icon: '🥕' }, tomato: { seed: 3, price: 6, time: 80, icon: '🍅' }, strawberry: { seed: 4, price: 8, time: 100, icon: '🍓' }, sunflower: { seed: 3, price: 6, time: 90, icon: '🌻' }, pumpkin: { seed: 6, price: 14, time: 150, icon: '🎃' } };
export const EGG_PRICE = 3;
const EGG_TIME = 90; // seconds for a hen to lay an egg
const BEDS = 6;
const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
const box = (p, w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(c)); m.position.set(x, y, z); p.add(m); return m; };

function plantMesh(crop, stage) {
  const g = new THREE.Group();
  if (stage === 0) { box(g, 0.08, 0.15, 0.08, '#5fbf4a', 0, 0.08, 0); box(g, 0.18, 0.04, 0.06, '#5fbf4a', 0, 0.15, 0); return g; }
  if (stage === 1) { box(g, 0.1, 0.35, 0.1, '#3f9e3a', 0, 0.18, 0); box(g, 0.35, 0.08, 0.12, '#4fb045', 0, 0.3, 0); box(g, 0.12, 0.08, 0.35, '#4fb045', 0, 0.22, 0); return g; }
  if (crop === 'carrot') { for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [0, 0], [-0.3, 0.3], [0.3, 0.3]]) { box(g, 0.14, 0.12, 0.14, '#ff8c1a', x, 0.05, z); box(g, 0.06, 0.3, 0.06, '#3f9e3a', x, 0.25, z); box(g, 0.2, 0.06, 0.04, '#4fb045', x, 0.38, z); } }
  if (crop === 'tomato') { box(g, 0.08, 0.8, 0.08, '#3f9e3a', 0, 0.4, 0); box(g, 0.5, 0.35, 0.5, '#4fb045', 0, 0.6, 0); for (const [x, y, z] of [[0.25, 0.5, 0.1], [-0.22, 0.65, 0.2], [0.05, 0.75, -0.25], [-0.15, 0.45, -0.2]]) box(g, 0.16, 0.16, 0.16, '#e8323c', x, y, z); }
  if (crop === 'strawberry') { for (const [x, z] of [[-0.3, -0.25], [0.25, -0.3], [0, 0.05], [-0.25, 0.3], [0.3, 0.25]]) { box(g, 0.3, 0.12, 0.3, '#4fb045', x, 0.08, z); box(g, 0.12, 0.12, 0.12, '#ff3b5c', x + 0.08, 0.1, z + 0.12); } }
  if (crop === 'sunflower') { box(g, 0.08, 1.4, 0.08, '#3f9e3a', 0, 0.7, 0); box(g, 0.3, 0.06, 0.12, '#4fb045', 0.12, 0.6, 0); const h = box(g, 0.5, 0.5, 0.08, '#ffd23f', 0, 1.45, 0.06); box(g, 0.24, 0.24, 0.04, '#6b4423', 0, 1.45, 0.11); h.rotation.x = -0.2; }
  if (crop === 'pumpkin') { box(g, 0.7, 0.45, 0.6, '#ff8c1a', 0, 0.23, 0); box(g, 0.08, 0.15, 0.08, '#5c4033', 0, 0.52, 0); box(g, 0.35, 0.06, 0.2, '#4fb045', 0.2, 0.48, 0.1); }
  return g;
}

function henMesh() {
  const g = new THREE.Group();
  box(g, 0.3, 0.25, 0.4, '#ffffff', 0, 0.25, 0); box(g, 0.2, 0.2, 0.18, '#ffffff', 0, 0.45, 0.2);
  box(g, 0.06, 0.06, 0.08, '#ffb020', 0, 0.43, 0.32); box(g, 0.06, 0.08, 0.1, '#e8323c', 0, 0.58, 0.2);
  for (const x of [-0.06, 0.06]) box(g, 0.04, 0.12, 0.04, '#ffb020', x, 0.06, 0);
  return g;
}

function signTexture(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96;
  const x = c.getContext('2d');
  x.fillStyle = '#eaffd8'; x.fillRect(0, 0, 256, 96); x.strokeStyle = '#4f9e3a'; x.lineWidth = 8; x.strokeRect(4, 4, 248, 88);
  x.fillStyle = '#2f6e22'; x.textAlign = 'center'; x.font = '900 32px sans-serif'; x.fillText(text, 128, 60);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Farm {
  constructor(game, loc) {
    this.game = game;
    const L = game.life;
    L.extra.farm ||= {};
    const st = L.extra.farm[loc] && typeof L.extra.farm[loc] === 'object' ? L.extra.farm[loc] : {};
    const beds = Array.isArray(st.beds) ? st.beds : [];
    this.state = { beds: Array.from({ length: BEDS }, (_, i) => { const b = beds[i]; return b && CROPS[b.crop] && Number.isFinite(b.at) ? { crop: b.crop, at: b.at, wet: !!b.wet } : null; }), egg: Number.isFinite(st.egg) ? st.egg : Date.now() };
    L.extra.farm[loc] = this.state;
    this.loc = loc;
  }
  save() { this.game.life.store(); }
  crops() { const L = this.game.life; return (L.extra.crops && typeof L.extra.crops === 'object') ? L.extra.crops : (L.extra.crops = {}); }

  setup(center) {
    const g = this.game;
    this.center = center.clone();
    const grp = new THREE.Group(); grp.position.copy(center); g.scene.add(grp); this.grp = grp;
    const wood = lam('#c88a4f');
    this.beds = [];
    for (let i = 0; i < BEDS; i++) {
      const x = -1.9 + (i % 3) * 1.9, z = -1.6 + Math.floor(i / 3) * 2.0;
      const soil = box(grp, 1.5, 0.16, 1.5, '#7a5230', x, 0.08, z);
      box(grp, 1.6, 0.2, 0.08, '#a8723f', x, 0.1, z - 0.78); box(grp, 1.6, 0.2, 0.08, '#a8723f', x, 0.1, z + 0.78);
      const holder = new THREE.Group(); holder.position.set(x, 0.16, z); grp.add(holder);
      this.beds.push({ i, x, z, soil, holder, stage: -1, crop: null, lbl: null });
    }
    // a hen house with two hens
    const coop = new THREE.Group(); coop.position.set(0, 0, 2.6); grp.add(coop);
    box(coop, 1.4, 0.8, 0.9, '#e8443a', 0, 0.4, 0); box(coop, 1.6, 0.14, 1.1, '#8a5a2b', 0, 0.86, 0); box(coop, 0.4, 0.4, 0.04, '#3b2a1a', 0, 0.3, 0.46);
    this.eggMesh = box(coop, 0.14, 0.18, 0.14, '#fff3d6', 0.4, 0.09, 0.62);
    this.hens = [henMesh(), henMesh()];
    this.hens.forEach((h, k) => { h.position.set(-1 + k * 2, 0, 3.4); grp.add(h); h.userData = { t: k, tx: h.position.x, tz: h.position.z }; });
    this.signMat = new THREE.MeshBasicMaterial({ map: signTexture(g.t.farmSign) });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 0.06), [wood, wood, wood, wood, this.signMat, this.signMat]); sign.position.set(-2.9, 1.1, 0); sign.rotation.y = Math.PI / 2; grp.add(sign);
    const post = box(grp, 0.08, 1.0, 0.08, '#7a4a24', -2.9, 0.5, 0); post.visible = true;
    this.refresh(true);
  }
  relabel() { if (this.signMat) { this.signMat.map.dispose(); this.signMat.map = signTexture(this.game.t.farmSign); } this.refresh(true); }

  stageOf(b) {
    if (!b) return -1;
    if (!b.wet) return 0;
    const p = (Date.now() - b.at) / 1000 / CROPS[b.crop].time;
    return p >= 1 ? 2 : p >= 0.4 ? 1 : 0;
  }
  progress(b) { return b && b.wet ? Math.min(1, (Date.now() - b.at) / 1000 / CROPS[b.crop].time) : 0; }

  refresh(force) {
    const t = this.game.t;
    for (const bed of this.beds) {
      const b = this.state.beds[bed.i], stage = this.stageOf(b), crop = b ? b.crop : null;
      bed.soil.material.color.set(b && b.wet ? '#5a3a1e' : '#8a6038');
      const key = `${crop}:${stage}:${b && b.wet}`;
      if (!force && bed.key === key) continue;
      bed.key = key;
      bed.holder.clear();
      if (b) bed.holder.add(plantMesh(crop, stage));
      if (bed.lbl) { this.grp.remove(bed.lbl); bed.lbl = null; }
      const text = !b ? '' : !b.wet ? `${CROPS[crop].icon} 💧?` : stage === 2 ? `${CROPS[crop].icon} ✅` : '';
      if (text) { bed.lbl = makeLabel(text); bed.lbl.position.set(bed.x, 1.3, bed.z); bed.lbl.scale.multiplyScalar(0.7); this.grp.add(bed.lbl); }
    }
  }

  nearBed() {
    const p = this.game.player.pos;
    let best = null, bd = 1.4;
    for (const bed of this.beds) { const d = Math.hypot(this.center.x + bed.x - p.x, this.center.z + bed.z - p.z); if (d < bd) { bd = d; best = bed; } }
    return best;
  }
  get eggReady() { return (Date.now() - this.state.egg) / 1000 >= EGG_TIME; }

  action() {
    const g = this.game, t = g.t, p = g.player.pos;
    if (!this.grp || g.riding || Math.abs(p.y - this.center.y) > 2.5) return null;
    const ce = new THREE.Vector3(this.center.x, 0, this.center.z + 2.6);
    if (Math.hypot(ce.x - p.x, ce.z - p.z) < 1.8) return this.eggReady ? [t.farmEggs, () => this.collectEgg()] : [t.farmEggWait(Math.ceil(EGG_TIME - (Date.now() - this.state.egg) / 1000)), () => g.toast(t.farmEggSoon, 3)];
    const bed = this.nearBed();
    if (!bed) return null;
    const b = this.state.beds[bed.i];
    if (!b) return [t.farmPlant, () => this.seedCard(bed)];
    if (!b.wet) return [t.farmWater(t.cropNames[b.crop]), () => this.water(bed)];
    if (this.stageOf(b) === 2) return [t.farmHarvest(t.cropNames[b.crop]), () => this.harvest(bed)];
    return [t.farmGrowing(t.cropNames[b.crop], Math.floor(this.progress(b) * 100)), () => g.toast(t.farmWait, 3)];
  }

  seedCard(bed, note) {
    const g = this.game, t = g.t, L = g.life;
    L.ui(t.farmSeedsTitle, note || t.farmSeedsInfo(L.coins), Object.entries(CROPS).map(([id, c]) => [`${c.icon} ${t.cropNames[id]} <small>${t.farmSeedPrice(c.seed, c.price, Math.round(c.time))}</small>`, L.coins >= c.seed ? () => {
      if (!L.spend(c.seed)) return;
      this.state.beds[bed.i] = { crop: id, at: Date.now(), wet: false };
      this.save(); L.closeUI(); g.audio.dig(); this.refresh(); g.toast(t.farmPlanted(t.cropNames[id]), 4);
    } : null]).concat([[t.close, () => L.closeUI(), 'bye']]));
  }
  water(bed) {
    const b = this.state.beds[bed.i], g = this.game;
    b.wet = true; b.at = Date.now();
    this.save(); g.audio.poof(); this.refresh();
    this.splash(bed);
    g.toast(g.t.farmWatered, 4);
  }
  splash(bed) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.05, 1.4), new THREE.MeshBasicMaterial({ color: '#5ec8ff', transparent: true, opacity: 0.6 }));
    s.position.set(bed.x, 0.2, bed.z); this.grp.add(s);
    (this.fx ||= []).push({ m: s, life: 0.8 });
  }
  harvest(bed) {
    const b = this.state.beds[bed.i], g = this.game, t = g.t;
    const crops = this.crops();
    const n = b.crop === 'pumpkin' ? 1 : 3;
    crops[b.crop] = (crops[b.crop] || 0) + n;
    this.state.beds[bed.i] = null;
    this.save(); g.audio.star(); this.refresh();
    g.stickers?.add('farmer');
    g.toast(t.farmGot(CROPS[b.crop].icon, n), 4);
  }
  collectEgg() {
    const g = this.game, crops = this.crops(), n = 1 + Math.min(2, Math.floor((Date.now() - this.state.egg) / 1000 / EGG_TIME) - 1);
    crops.egg = (crops.egg || 0) + n;
    this.state.egg = Date.now();
    this.save(); g.audio.chirp();
    g.toast(g.t.farmEggGot(n), 3);
  }

  update(dt) {
    if (!this.grp) return;
    this.tick = (this.tick || 0) - dt;
    if (this.tick <= 0) { this.tick = 1; this.refresh(); }
    this.eggMesh.visible = this.eggReady;
    for (const h of this.hens) {
      const u = h.userData; u.t -= dt;
      if (u.t <= 0) { u.t = 1.5 + Math.random() * 3; u.tx = (Math.random() - 0.5) * 5; u.tz = 3.2 + Math.random() * 0.6; }
      const dx = u.tx - h.position.x, dz = u.tz - h.position.z, d = Math.hypot(dx, dz);
      if (d > 0.05) { h.position.x += dx / d * dt * 0.7; h.position.z += dz / d * dt * 0.7; h.rotation.y = Math.atan2(dx, dz); h.position.y = Math.abs(Math.sin(performance.now() / 90)) * 0.04; }
    }
    if (this.fx) { for (const f of this.fx) { f.life -= dt; f.m.material.opacity = Math.max(0, f.life * 0.7); } this.fx = this.fx.filter((f) => { if (f.life > 0) return true; this.grp.remove(f.m); return false; }); }
  }

  markers() { return this.center ? [{ x: this.center.x, z: this.center.z, kind: 'goal', icon: '🥕' }] : []; }
  dispose() { if (this.grp) { this.game.scene.remove(this.grp); this.grp = null; } }
}
