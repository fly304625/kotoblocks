// The animal shelter: little animals waiting for a family. Feed them, wash them, play with them,
// and when one is happy and ready, find the family that suits it best.
import * as THREE from 'three';
import { makeLabel, heartTexture } from './cats.js';
import { buildFigure } from './people.js';

const $ = (id) => document.getElementById(id);
const KINDS = ['puppy', 'kitten', 'bunny', 'hamster'];
const NEEDS = ['feed', 'wash', 'play'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function animalMesh(kind) {
  const g = new THREE.Group();
  const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
  const box = (w, h, d, c, x, y, z, p = g) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(c)); m.position.set(x, y, z); p.add(m); return m; };
  const col = { puppy: ['#c8884a', '#7a4a24'], kitten: ['#9aa0a6', '#5c6066'], bunny: ['#f4f1ea', '#ffb3c6'], hamster: ['#f0a04b', '#fff3d6'] }[kind];
  const s = kind === 'hamster' ? 0.6 : kind === 'bunny' ? 0.85 : 1;
  const body = new THREE.Group(); body.scale.setScalar(s); g.add(body);
  box(0.36, 0.26, 0.55, col[0], 0, 0.3, 0, body);
  const head = new THREE.Group(); head.position.set(0, 0.5, 0.3); body.add(head);
  box(0.3, 0.26, 0.26, col[0], 0, 0, 0, head);
  for (const x of [-0.07, 0.07]) box(0.04, 0.05, 0.02, '#1b1b1b', x, 0.03, 0.135, head);
  box(0.06, 0.04, 0.03, '#ff8fb8', 0, -0.04, 0.14, head);
  if (kind === 'puppy') for (const x of [-0.17, 0.17]) box(0.06, 0.18, 0.12, col[1], x, -0.02, -0.02, head);
  if (kind === 'kitten') for (const x of [-0.09, 0.09]) box(0.08, 0.1, 0.05, col[0], x, 0.17, 0, head);
  if (kind === 'bunny') for (const x of [-0.06, 0.06]) { box(0.06, 0.3, 0.04, col[0], x, 0.27, -0.02, head); box(0.03, 0.22, 0.01, col[1], x, 0.27, 0.0, head); }
  if (kind === 'hamster') { for (const x of [-0.11, 0.11]) box(0.07, 0.07, 0.04, col[1], x, 0.15, 0, head); box(0.3, 0.12, 0.2, col[1], 0, -0.1, 0.05, head); }
  for (const [x, z] of [[-0.12, 0.18], [0.12, 0.18], [-0.12, -0.18], [0.12, -0.18]]) box(0.08, 0.18, 0.08, kind === 'kitten' ? '#5c6066' : col[0], x, 0.09, z, body);
  if (kind !== 'hamster') { const tail = box(kind === 'bunny' ? 0.12 : 0.06, kind === 'bunny' ? 0.12 : 0.06, kind === 'bunny' ? 0.1 : 0.3, kind === 'bunny' ? '#ffffff' : col[0], 0, kind === 'bunny' ? 0.35 : 0.42, -0.36, body); if (kind !== 'bunny') tail.rotation.x = -0.6; }
  return { g, head };
}

function signTexture(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96;
  const x = c.getContext('2d');
  x.fillStyle = '#ffe0ef'; x.fillRect(0, 0, 256, 96); x.strokeStyle = '#e84a8c'; x.lineWidth = 8; x.strokeRect(4, 4, 248, 88);
  x.fillStyle = '#b02a63'; x.textAlign = 'center'; x.font = '900 32px sans-serif'; x.fillText(text, 128, 60);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Shelter {
  constructor(game) {
    this.game = game;
    const L = game.life;
    const st = L.extra.shelter && typeof L.extra.shelter === 'object' ? L.extra.shelter : {};
    this.state = { adopted: Number.isInteger(st.adopted) ? st.adopted : 0, animals: Array.isArray(st.animals) ? st.animals.filter((a) => a && KINDS.includes(a.kind) && Number.isInteger(a.name) && Array.isArray(a.done)).slice(0, 4) : [] };
    while (this.state.animals.length < 4) this.state.animals.push(this.newAnimal());
    this.list = [];
    this.t = 0;
  }
  newAnimal() { const used = new Set(this.state.animals.map((a) => a.kind)); const free = KINDS.filter((k) => !used.has(k)); const names = new Set(this.state.animals.map((a) => a.name)); let name; do { name = Math.floor(Math.random() * 12); } while (names.has(name) && names.size < 12); return { kind: pick(free.length ? free : KINDS), name, done: [] }; }
  save() { this.game.life.extra.shelter = this.state; this.game.life.store(); }
  name(a) { return this.game.t.shelterNames[a.name % this.game.t.shelterNames.length]; }

  setup(center) {
    const g = this.game;
    this.center = center.clone();
    const grp = new THREE.Group(); grp.position.copy(center); g.scene.add(grp); this.grp = grp;
    const wood = new THREE.MeshLambertMaterial({ color: '#c88a4f' });
    const R = 3;
    for (let i = -R; i <= R; i++) for (const [x, z] of [[i, -R], [i, R], [-R, i], [R, i]]) {
      if (z === R && Math.abs(x) < 1) continue; // the gate
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.8, 0.12), wood); post.position.set(x, 0.4, z); grp.add(post);
    }
    for (const [w, d, x, z] of [[2 * R, 0.08, 0, -R], [0.08, 2 * R, -R, 0], [0.08, 2 * R, R, 0], [R - 1, 0.08, -(R + 1) / 2, R], [R - 1, 0.08, (R + 1) / 2, R]]) for (const y of [0.35, 0.65]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), wood); rail.position.set(x, y, z); grp.add(rail); }
    const floor = new THREE.Mesh(new THREE.BoxGeometry(2 * R, 0.04, 2 * R), new THREE.MeshLambertMaterial({ color: '#d9c49a' })); floor.position.y = 0.02; grp.add(floor);
    const house = new THREE.Group(); house.position.set(-R + 1.2, 0, -R + 1.0); grp.add(house);
    const red = new THREE.MeshLambertMaterial({ color: '#e84a5f' });
    const hb = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 1.1), new THREE.MeshLambertMaterial({ color: '#ffd23f' })); hb.position.y = 0.45; house.add(hb);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.2, 1.3), red); roof.position.y = 1.0; house.add(roof);
    const tex = signTexture(g.t.shelterSign);
    this.signMat = new THREE.MeshBasicMaterial({ map: tex });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 0.06), [wood, wood, wood, wood, this.signMat, this.signMat]); sign.position.set(0, 1.35, R + 0.05); grp.add(sign);
    for (const sx of [-0.75, 0.75]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.6, 0.1), wood); p.position.set(sx, 0.8, R + 0.05); grp.add(p); }
    this.build();
  }
  build() {
    for (const a of this.list) this.grp.remove(a.mesh.g);
    this.list = this.state.animals.map((st, i) => {
      const mesh = animalMesh(st.kind);
      mesh.g.position.set(-1.5 + i, 0, 0.5 + (i % 2) * 0.8);
      this.grp.add(mesh.g);
      const a = { st, mesh, target: null, t: Math.random() * 3, hearts: [] };
      this.label(a);
      return a;
    });
  }
  label(a) {
    if (a.lbl) a.mesh.g.remove(a.lbl);
    const ready = a.st.done.length >= 3;
    a.lbl = makeLabel(`${this.name(a.st)} ${ready ? '🏡' : NEEDS.map((n) => (a.st.done.includes(n) ? '💚' : '🤍')).join('')}`, ready ? 'rgba(232,74,140,.8)' : undefined);
    a.lbl.position.set(0, 1.0, 0); a.lbl.scale.multiplyScalar(0.8);
    a.mesh.g.add(a.lbl);
  }
  relabel() { if (this.signMat) { this.signMat.map.dispose(); this.signMat.map = signTexture(this.game.t.shelterSign); } for (const a of this.list) this.label(a); }
  hearts(a, n = 4) {
    for (let k = 0; k < n; k++) setTimeout(() => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartTexture(), transparent: true, depthWrite: false }));
      s.scale.setScalar(0.3); s.position.set((Math.random() - 0.5) * 0.4, 0.7, 0); a.mesh.g.add(s); a.hearts.push({ s, life: 1.2 });
    }, k * 180);
  }
  worldPos(a) { return a.mesh.g.getWorldPosition(new THREE.Vector3()); }

  action() {
    const g = this.game, t = g.t, p = g.player.pos;
    if (!this.grp || g.riding) return null;
    let best = null, bd = 1.7;
    for (const a of this.list) { if (a.leaving) continue; const w = this.worldPos(a), d = Math.hypot(w.x - p.x, w.z - p.z); if (d < bd && Math.abs(w.y - p.y) < 2) { bd = d; best = a; } }
    if (!best) return null;
    const n = this.name(best.st), need = NEEDS.find((x) => !best.st.done.includes(x));
    if (!need) return [t.shelterFamily(n), () => this.adoptCard(best)];
    return [t.shelterDo[need](n), () => this.care(best, need)];
  }

  care(a, need) {
    const g = this.game, t = g.t;
    a.st.done.push(need);
    this.save();
    this.hearts(a, need === 'play' ? 6 : 4);
    a.jump = 0.6;
    if (need === 'feed') g.audio.crunch(); else if (need === 'wash') g.audio.poof(); else g.audio.boing();
    if (a.st.kind === 'puppy') setTimeout(() => g.audio.bark(), 300); else if (a.st.kind === 'kitten') setTimeout(() => g.audio.meow(2), 300);
    this.label(a);
    g.toast(a.st.done.length >= 3 ? t.shelterReady(this.name(a.st)) : t.shelterDone[need](this.name(a.st)), 4);
    g.updateRideButton();
  }

  adoptCard(a, note) {
    const g = this.game, t = g.t, L = g.life;
    const fams = shuffle([a.st.kind, ...shuffle(KINDS.filter((k) => k !== a.st.kind)).slice(0, 2)]);
    L.ui(t.shelterAdoptTitle(this.name(a.st)), note || t.shelterAdoptInfo(t.shelterKinds[a.st.kind]), fams.map((k) => [`${t.shelterFamilies[k][0]} <small>${t.shelterFamilies[k][1]}</small>`, () => {
      if (k === a.st.kind) { L.closeUI(); this.adopt(a); } else { g.audio.hit(); this.adoptCard(a, t.shelterWrong); }
    }]).concat([[t.close, () => L.closeUI(), 'bye']]), `<div class="order"><span class="who">${t.shelterEmoji[a.st.kind]}</span><span class="ask">${t.shelterAbout[a.st.kind]}</span></div>`);
  }

  adopt(a) {
    const g = this.game, t = g.t;
    const fam = buildFigure(Math.random, false);
    const w = this.worldPos(a);
    fam.g.position.set(this.center.x, this.center.y, this.center.z + 3.8);
    g.scene.add(fam.g);
    a.leaving = { fam, t: 0, from: w };
    this.hearts(a, 8);
    g.audio.jingle();
    g.life.pay(10);
    this.state.adopted++;
    this.state.animals = this.state.animals.filter((s) => s !== a.st);
    this.save();
    g.stickers?.add('shelter');
    g.toast(t.shelterAdopted(this.name(a.st)), 6);
    setTimeout(() => { if (!this.grp) return; this.state.animals.push(this.newAnimal()); this.save(); this.build(); g.toast(t.shelterNew, 4); }, 9000);
  }

  update(dt) {
    if (!this.grp) return;
    this.t += dt;
    for (const a of this.list) {
      const m = a.mesh.g;
      for (const h of a.hearts) { h.life -= dt; h.s.position.y += dt * 0.8; h.s.material.opacity = Math.max(0, h.life); }
      a.hearts = a.hearts.filter((h) => { if (h.life > 0) return true; m.remove(h.s); return false; });
      if (a.leaving) {
        const L = a.leaving; L.t += dt;
        // the family and the new friend walk out of the gate and away
        const out = new THREE.Vector3(0, 0, 3.8 + L.t * 1.5);
        m.position.lerp(out, Math.min(1, dt * 2));
        L.fam.g.position.set(this.center.x + 0.6, this.center.y, this.center.z + 3.8 + Math.max(0, L.t - 1) * 1.5);
        L.fam.g.rotation.y = 0;
        const sw = Math.sin(L.t * 9) * 0.6; L.fam.legs[0].rotation.x = sw; L.fam.legs[1].rotation.x = -sw;
        if (L.t > 7) { this.game.scene.remove(L.fam.g); this.grp.remove(m); a.gone = true; }
        continue;
      }
      a.t -= dt;
      if (!a.target || a.t <= 0) { a.target = new THREE.Vector3((Math.random() - 0.5) * 4.4, 0, (Math.random() - 0.5) * 4.4); a.t = 2 + Math.random() * 4; }
      const d = a.target.clone().sub(m.position); d.y = 0;
      if (d.length() > 0.1) { m.position.addScaledVector(d.normalize(), dt * 0.8); m.rotation.y = Math.atan2(d.x, d.z); a.mesh.head.rotation.x = Math.sin(this.t * 10) * 0.05; }
      if (a.jump > 0) { a.jump -= dt; m.position.y = Math.sin((0.6 - a.jump) / 0.6 * Math.PI) * 0.5; } else m.position.y = 0;
    }
    this.list = this.list.filter((a) => !a.gone);
  }

  markers() { return this.center ? [{ x: this.center.x, z: this.center.z, kind: 'goal', icon: '🐾' }] : []; }

  dispose() {
    if (!this.grp) return;
    for (const a of this.list) if (a.leaving) this.game.scene.remove(a.leaving.fam.g);
    this.game.scene.remove(this.grp); this.grp = null; this.list = [];
  }
}
