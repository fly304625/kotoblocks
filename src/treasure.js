// Hidden treasure chests. Koko gives "warm / cold" hints. Each player finds their own.
import * as THREE from 'three';
import { SIZE, HEIGHT } from './world.js';
import { B } from './blocks.js';
import { mulberry32 } from './noise.js';

export const CHESTS = 8;
const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
const OK_GROUND = new Set([B.GRASS, B.SAND, B.SNOW, B.SIDEWALK, B.STONE, B.ROOF, B.CONCRETE]);

function chestMesh() {
  const g = new THREE.Group();
  const wood = lam('#a8642f'), gold = lam('#ffd23f'), dark = lam('#5a3416');
  const add = (p, w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); p.add(o); return o; };
  add(g, 0.9, 0.5, 0.6, wood, 0, 0.25, 0);
  add(g, 0.92, 0.08, 0.62, gold, 0, 0.12, 0);
  for (const x of [-0.42, 0.42]) add(g, 0.06, 0.5, 0.62, gold, x, 0.25, 0);
  const lid = new THREE.Group(); lid.position.set(0, 0.5, -0.3); g.add(lid);
  add(lid, 0.9, 0.22, 0.6, wood, 0, 0.11, 0.3);
  add(lid, 0.92, 0.06, 0.62, gold, 0, 0.2, 0.3);
  add(lid, 0.14, 0.16, 0.04, gold, 0, 0.02, 0.61);
  add(g, 0.06, 0.06, 0.02, dark, 0, 0.42, 0.31);
  const shine = add(g, 0.7, 0.05, 0.45, new THREE.MeshBasicMaterial({ color: '#fff3a0' }), 0, 0.47, 0);
  shine.visible = false;
  return { g, lid, shine };
}

export class Treasures {
  constructor(game, opened) {
    this.game = game;
    const w = game.world;
    this.opened = new Set(Array.isArray(opened) ? opened.filter((i) => Number.isInteger(i) && i >= 0 && i < CHESTS) : []);
    this.list = [];
    const rand = mulberry32((w.seed ^ 0x7ea5) >>> 0);
    const hi = w.homeInfo;
    const used = [];
    let tries = 0;
    while (this.list.length < CHESTS && tries++ < 4000) {
      const last = this.list.length === CHESTS - 1;
      let x, z;
      if (last) {
        // the last one waits somewhere high: the top of the tallest place nearby
        let best = null;
        for (let k = 0; k < 400; k++) {
          const xx = 8 + Math.floor(rand() * (SIZE - 16)), zz = 8 + Math.floor(rand() * (SIZE - 16));
          const y = w.surfaceY(xx, zz);
          if (OK_GROUND.has(w.get(xx, y - 1, zz)) && (!best || y > best[2])) best = [xx, zz, y];
        }
        if (!best) break;
        [x, z] = best;
      } else {
        x = 10 + Math.floor(rand() * (SIZE - 20)); z = 10 + Math.floor(rand() * (SIZE - 20));
      }
      const y = w.surfaceY(x, z);
      const below = w.get(x, y - 1, z);
      if (!OK_GROUND.has(below) || y >= HEIGHT - 2 || y < 3) continue;
      if (w.get(x, y, z) !== B.AIR || w.get(x, y + 1, z) !== B.AIR) continue;
      if (hi && x >= hi.x0 - 2 && x <= hi.x0 + 19 && z >= hi.z0 - 2 && z <= hi.z0 + 12) continue;
      if (!last && w.loc === 'city' && y > 12) continue; // in the city the others stay on the ground
      if (used.some(([ux, uz]) => Math.hypot(ux - x, uz - z) < 25)) continue;
      used.push([x, z]);
      const m = chestMesh();
      const i = this.list.length;
      m.g.position.set(x + 0.5, y, z + 0.5);
      m.g.rotation.y = Math.floor(rand() * 4) * Math.PI / 2;
      game.scene.add(m.g);
      const c = { i, pos: new THREE.Vector3(x + 0.5, y, z + 0.5), ...m, open: this.opened.has(i), anim: 0 };
      if (c.open) { c.lid.rotation.x = -1.9; }
      this.list.push(c);
    }
    this.hintT = 6;
  }

  get found() { return this.opened.size; }
  get total() { return this.list.length; }

  dispose() { for (const c of this.list) this.game.scene.remove(c.g); }

  nearestClosed(pos) {
    let best = null, bd = Infinity;
    for (const c of this.list) { if (c.open) continue; const d = c.pos.distanceTo(pos); if (d < bd) { bd = d; best = c; } }
    return best ? [best, bd] : [null, Infinity];
  }

  action() {
    const p = this.game.player.pos;
    for (const c of this.list) if (!c.open && Math.hypot(c.pos.x - p.x, c.pos.z - p.z) < 1.8 && Math.abs(c.pos.y - p.y) < 1.6) return [this.game.t.chestOpen, () => this.openChest(c)];
    return null;
  }

  openChest(c) {
    const g = this.game;
    c.open = true; c.anim = 0.001; c.shine.visible = true;
    this.opened.add(c.i);
    g.stars += 3;
    if (g.mode === 'adventure') { // a present: a few special blocks
      for (let k = 0; k < 3; k++) { const b = g.specialBlocks[Math.floor(Math.random() * g.specialBlocks.length)]; g.inventory[b] = (g.inventory[b] || 0) + 2; }
      g.updateHotbar();
    }
    g.audio.star();
    setTimeout(() => g.audio.star(), 250);
    g.toast(this.found >= this.total ? g.t.chestAll : g.t.chestFound(this.found, this.total), 5);
    const koko = g.cats.find((k) => k.kind === 'parrot');
    if (koko) koko.say(g.t.kokoHooray, g);
    g.burst && g.burst(c.pos.clone().add(new THREE.Vector3(0, 0.8, 0)));
    g.updateHUD();
    g.writeSave();
    if (g.stickers) g.stickers.check();
  }

  // Koko's hints: the closer you are, the warmer
  hint(dt) {
    const g = this.game;
    this.hintT -= dt;
    if (this.hintT > 0) return;
    this.hintT = 9 + Math.random() * 5;
    const koko = g.cats.find((k) => k.kind === 'parrot');
    if (!koko || g.riding) return;
    const [c, d] = this.nearestClosed(g.player.pos);
    if (!c) return;
    const t = g.t;
    const was = this.lastD;
    this.lastD = d;
    let text = d < 7 ? t.hotHot : d < 16 ? t.hot : d < 35 ? t.warm : d < 70 ? t.cool : t.cold;
    if (was !== undefined && d < 35 && d > was + 3) text = t.colder;
    koko.say(text, g);
  }

  update(dt) {
    for (const c of this.list) {
      if (c.anim > 0 && c.anim < 1) { c.anim = Math.min(1, c.anim + dt * 2); c.lid.rotation.x = -1.9 * c.anim; }
      if (c.open && c.shine.visible) { c.shine.material.color.setHSL((performance.now() / 2000) % 1, 0.9, 0.75); }
    }
    this.hint(dt);
  }
}
