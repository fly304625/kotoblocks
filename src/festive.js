// Winter magic: falling snow and a New Year tree with presents near the home.
// The tree and the snow in the city and on the island appear from 1 December to 19 January.
import * as THREE from 'three';

export function festiveSeason(d = new Date()) {
  const m = d.getMonth(), day = d.getDate();
  return m === 11 || (m === 0 && day <= 19);
}

function flakeTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(8, 8, 0, 8, 8, 8);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 16, 16);
  return new THREE.CanvasTexture(c);
}

export class Snowfall {
  constructor(scene, n = 1400) {
    this.scene = scene;
    this.n = n;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) p.set([(Math.random() - 0.5) * 50, Math.random() * 30, (Math.random() - 0.5) * 50], i * 3);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.pts = new THREE.Points(this.geo, new THREE.PointsMaterial({ size: 0.22, map: flakeTexture(), transparent: true, depthWrite: false, opacity: 0.95 }));
    this.pts.frustumCulled = false;
    scene.add(this.pts);
    this.t = 0;
  }
  update(dt, center) {
    this.t += dt;
    const a = this.geo.attributes.position;
    for (let i = 0; i < this.n; i++) {
      let y = a.getY(i) - dt * (1.4 + (i % 5) * 0.15);
      let x = a.getX(i) + Math.sin(this.t * 0.8 + i) * dt * 0.4;
      if (y < -8) y += 30;
      a.setXY(i, x, y);
    }
    a.needsUpdate = true;
    this.pts.position.set(center.x, center.y - 4, center.z);
  }
  dispose() { this.scene.remove(this.pts); this.geo.dispose(); }
}

const lam = (c, e) => new THREE.MeshLambertMaterial({ color: c, emissive: e || '#000000' });
const BULBS = ['#ff4d5a', '#ffd23f', '#3a86ff', '#06d6a0', '#ff8fb8'];
const BOX_COL = [['#e84a5f', '#ffd23f'], ['#3a86ff', '#ffffff'], ['#06d6a0', '#ff4d5a'], ['#8338ec', '#ffd23f'], ['#ffbe0b', '#3a86ff']];

export class NewYearTree {
  constructor(scene, x, y, z) {
    this.scene = scene;
    const g = new THREE.Group(); g.position.set(x, y, z); this.g = g;
    const box = (w, h, d, m, px, py, pz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(px, py, pz); g.add(o); return o; };
    box(0.5, 0.8, 0.5, lam('#7a4a24'), 0, 0.4, 0);
    const green = lam('#2f9e4f', '#0d3318');
    const layers = [[2.8, 0.9], [2.3, 1.7], [1.8, 2.5], [1.3, 3.3], [0.8, 4.0]];
    for (const [w, yy] of layers) box(w, 0.8, w, green, 0, yy, 0);
    // star on top
    const star = box(0.45, 0.45, 0.12, lam('#ffd23f', '#a07800'), 0, 4.75, 0); star.rotation.z = Math.PI / 4;
    this.star = star;
    // blinking lights
    this.bulbs = [];
    const rnd = (k) => (Math.sin(k * 12.9898) * 43758.5453) % 1;
    layers.forEach(([w, yy], li) => {
      for (let k = 0; k < 8; k++) {
        const side = k % 4, t = (Math.abs(rnd(li * 10 + k)) - 0.5) * (w - 0.3);
        const px = side === 0 ? w / 2 + 0.03 : side === 1 ? -w / 2 - 0.03 : t;
        const pz = side === 2 ? w / 2 + 0.03 : side === 3 ? -w / 2 - 0.03 : t;
        const c = BULBS[(li + k) % BULBS.length];
        const m = new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.6 });
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), m);
        b.position.set(px, yy - 0.2 + (k % 2) * 0.25, pz);
        g.add(b); this.bulbs.push(b);
      }
    });
    // presents
    this.presents = [];
    const spots = [[1.3, 0.9], [-1.2, 1.1], [1.1, -1.3], [-1.3, -1.0], [0.1, 1.6]];
    spots.forEach(([px, pz], i) => {
      const pg = new THREE.Group(); pg.position.set(px, 0, pz); pg.rotation.y = i * 0.7; g.add(pg);
      const [a, b] = BOX_COL[i];
      const s = 0.5 + (i % 3) * 0.12;
      const body = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), lam(a)); body.position.y = s / 2; pg.add(body);
      const r1 = new THREE.Mesh(new THREE.BoxGeometry(s + 0.02, s + 0.02, 0.1), lam(b)); r1.position.y = s / 2; pg.add(r1);
      const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, s + 0.02, s + 0.02), lam(b)); r2.position.y = s / 2; pg.add(r2);
      const bow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.12), lam(b)); bow.position.y = s + 0.06; pg.add(bow);
      this.presents.push(pg);
    });
    scene.add(g);
    this.pos = new THREE.Vector3(x, y, z);
    this.t = 0;
  }

  setOpened(n) { this.presents.forEach((p, i) => { p.visible = i >= n; }); }

  update(dt) {
    this.t += dt;
    this.bulbs.forEach((b, i) => { b.material.emissiveIntensity = 0.25 + 0.75 * (Math.sin(this.t * 3 + i * 1.7) > 0 ? 1 : 0.2); });
    this.star.rotation.y += dt * 1.2;
  }

  dispose() { this.scene.remove(this.g); }
}

// Presents under the tree: five surprises a day, they come back the next day.
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

export class Gifts {
  constructor(game, saved) {
    this.game = game;
    const h = game.world.homeInfo;
    this.opened = saved && saved.day === today() && Number.isInteger(saved.n) ? Math.max(0, Math.min(5, saved.n)) : 0;
    this.tree = new NewYearTree(game.scene, h.x0 + 17.5, h.y0 + 1, h.z0 + 1.5);
    this.tree.setOpened(this.opened);
  }
  get left() { return 5 - this.opened; }
  toSave() { return { day: today(), n: this.opened }; }

  action() {
    const p = this.game.player.pos, t = this.tree.pos;
    if (Math.hypot(p.x - t.x, p.z - t.z) > 3.2 || Math.abs(p.y - t.y) > 2) return null;
    if (!this.left) return null;
    return [this.game.t.giftOpen, () => this.open()];
  }

  open() {
    const g = this.game, t = g.t, i = this.opened;
    if (i >= 5) return;
    this.opened++;
    this.tree.setOpened(this.opened);
    g.audio.jingle();
    const at = this.tree.pos;
    const koko = g.cats.find((k) => k.kind === 'parrot');
    if (i === 0) { // a fireworks show over the tree
      for (let k = 0; k < 6; k++) setTimeout(() => g.launchFirework(at.x + (Math.random() - 0.5) * 6, at.y + 1, at.z + (Math.random() - 0.5) * 6, k === 0), k * 450);
      g.toast(t.giftShow, 5);
    } else if (i === 1) { // a festive hat
      g.settings.outfit = { ...g.settings.outfit, hat: 'festive', hatColor: '#e3263b' };
      g.saveSettings(); g.buildMe(); g.net.sendHello();
      g.toast(t.giftHat, 6);
    } else if (i === 2) { // stars
      g.stars += 5; g.audio.star();
      g.toast(t.giftStars, 5);
    } else if (i === 3) { // the pets come running for a hug
      for (const c of g.cats) {
        const a = Math.random() * Math.PI * 2;
        const task = { target: new THREE.Vector3(at.x + Math.cos(a) * 2, at.y, at.z + Math.sin(a) * 2), near: 0.8, speed: 5, face: at };
        task.arrive = (cc) => setTimeout(() => { if (cc.task === task) cc.task = null; }, 3500);
        c.task = task;
        setTimeout(() => { if (c.task === task) c.task = null; }, 12000);
        for (let k = 0; k < 5; k++) setTimeout(() => c.spawnHeart(), 600 + k * 250);
      }
      setTimeout(() => g.audio.purr(), 700);
      g.toast(t.giftPets, 5);
    } else { // special blocks, or a big star prize in the building mode
      if (g.mode === 'adventure') {
        for (const b of g.specialBlocks) g.inventory[b] = (g.inventory[b] || 0) + 3;
        g.updateHotbar();
        g.toast(t.giftBlocks, 5);
      } else { g.stars += 10; g.toast(t.giftBig, 5); }
      g.audio.star();
    }
    if (koko) koko.say(t.kokoGift, g);
    g.burst && g.burst(at.clone().add(new THREE.Vector3(1, 0.8, 1)));
    g.updateHUD();
    g.writeSave();
    if (g.stickers) g.stickers.add('gift');
  }

  update(dt) { this.tree.update(dt); }
  dispose() { this.tree.dispose(); }
}
