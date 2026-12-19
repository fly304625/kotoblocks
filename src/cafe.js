// Your own cafe: open it, people from the street come and order, you serve them.
// Some dishes use what you grew in the garden, and they pay more.
import * as THREE from 'three';
import { makeLabel } from './cats.js';
import { wanderCtl } from './people.js';

const $ = (id) => document.getElementById(id);
export const CAFE_PRICE = 80;
export const MENU = {
  tea: { price: 2, icon: '🍵' }, cocoa: { price: 3, icon: '☕' },
  juice: { price: 7, icon: '🧃', needs: 'carrot' }, omelette: { price: 6, icon: '🍳', needs: 'egg' },
  shake: { price: 10, icon: '🥤', needs: 'strawberry' }, salad: { price: 8, icon: '🥗', needs: 'tomato' },
  pie: { price: 18, icon: '🥧', needs: 'pumpkin' }, seeds: { price: 7, icon: '🌻', needs: 'sunflower' },
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function signTexture(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96;
  const x = c.getContext('2d');
  x.fillStyle = '#fff3e0'; x.fillRect(0, 0, 256, 96); x.strokeStyle = '#c0703a'; x.lineWidth = 8; x.strokeRect(4, 4, 248, 88);
  x.fillStyle = '#7a3e14'; x.textAlign = 'center'; x.font = '900 32px sans-serif'; x.fillText(text, 128, 60);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Cafe {
  constructor(game) { this.game = game; this.open = false; this.queue = []; this.spawnT = 2; }
  get owned() { return !!this.game.life.extra.cafe; }
  stock() { const L = this.game.life; return (L.extra.crops && typeof L.extra.crops === 'object') ? L.extra.crops : (L.extra.crops = {}); }
  canMake(id) { const n = MENU[id].needs; return !n || (this.stock()[n] || 0) > 0; }

  setup(center) {
    this.center = center.clone();
    this.build();
  }
  build() {
    const g = this.game;
    if (this.grp) g.scene.remove(this.grp);
    if (!this.owned || !this.center) { this.grp = null; return; }
    const grp = new THREE.Group(); grp.position.copy(this.center); g.scene.add(grp); this.grp = grp;
    const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
    const box = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(c)); m.position.set(x, y, z); grp.add(m); return m; };
    box(3.0, 1.0, 0.8, '#c0703a', 0, 0.5, 0); box(3.1, 0.1, 0.9, '#ffe0b3', 0, 1.05, 0);
    for (const x of [-1.45, 1.45]) box(0.12, 2.3, 0.12, '#8a5a2b', x, 1.15, -0.3);
    for (let i = 0; i < 6; i++) box(0.52, 0.12, 1.4, i % 2 ? '#ffffff' : '#e84a5f', -1.3 + i * 0.52, 2.35, 0.1);
    box(0.25, 0.3, 0.25, '#ffffff', -0.9, 1.25, 0); box(0.3, 0.12, 0.3, '#ff8fb8', 0.8, 1.17, 0.05); box(0.18, 0.25, 0.18, '#5ec8ff', 0.3, 1.22, -0.1);
    this.signMat = new THREE.MeshBasicMaterial({ map: signTexture(g.t.cafeSign) });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 0.06), [lam('#8a5a2b'), lam('#8a5a2b'), lam('#8a5a2b'), lam('#8a5a2b'), this.signMat, this.signMat]);
    sign.position.set(0, 2.8, 0.2); grp.add(sign);
    this.bell = box(0.15, 0.15, 0.15, '#ffd23f', 1.2, 1.18, 0.25);
  }
  relabel() { if (this.signMat) { this.signMat.map.dispose(); this.signMat.map = signTexture(this.game.t.cafeSign); } }
  // the customer side is +z of the counter, you stand at -z
  spot(k) { return new THREE.Vector3(this.center.x + (k - 1) * 0.0, this.center.y, this.center.z + 1.3 + k * 1.0); }

  action() {
    const g = this.game, t = g.t, p = g.player.pos;
    if (!this.grp || g.riding) return null;
    const d = Math.hypot(this.center.x - p.x, this.center.z - p.z);
    if (d > 3.2 || Math.abs(p.y - this.center.y) > 2) return null;
    const first = this.queue[0];
    if (this.open && first && first.arrived) return [t.cafeServe(g.friends.name(first.p)), () => this.serveCard(first)];
    return [this.open ? t.cafeClose : t.cafeOpen, () => this.toggle()];
  }

  toggle() {
    const g = this.game;
    this.open = !this.open;
    g.audio.chirp();
    if (!this.open) { for (const c of this.queue) this.leave(c, null); this.queue = []; }
    g.toast(this.open ? g.t.cafeOpened : g.t.cafeClosed, 5);
  }

  freePeople() {
    const g = this.game, busy = new Set([...(g.friends.followers || []), ...this.queue.map((c) => c.p)]);
    if (g.friends.activity) busy.add(g.friends.activity.p);
    if (g.life.job && g.life.job.targets) for (const r of g.life.job.targets) busy.add(r.p);
    return g.friends.people.filter((p) => !p.remote && (!p.ctl || p.ctl === wanderCtl) && !busy.has(p) && Math.hypot(p.pos.x - this.center.x, p.pos.z - this.center.z) < 150);
  }

  callCustomer() {
    const cand = this.freePeople();
    if (!cand.length) return;
    cand.sort((a, b) => Math.hypot(a.pos.x - this.center.x, a.pos.z - this.center.z) - Math.hypot(b.pos.x - this.center.x, b.pos.z - this.center.z));
    const p = pick(cand.slice(0, 6));
    const menu = Object.keys(MENU).filter((id) => this.canMake(id));
    const far = Math.hypot(p.pos.x - this.center.x, p.pos.z - this.center.z);
    if (far > 25 && !p.g.visible) { // someone far away hears about the cafe and comes from around the corner
      const a = Math.atan2(p.pos.z - this.center.z, p.pos.x - this.center.x), x = this.center.x + Math.cos(a) * 14, z = this.center.z + Math.sin(a) * 14;
      p.pos.set(x, this.game.world.groundNear(x, this.center.y + 2, z), z);
    }
    const c = { p, order: pick(menu), arrived: false, t: 0 };
    this.queue.push(c);
    p.ctl = (dt, pp, game) => {
      const k = this.queue.indexOf(c);
      if (k < 0) return false;
      const s = this.spot(k);
      const d = Math.hypot(s.x - pp.pos.x, s.z - pp.pos.z);
      c.t += dt;
      if (d < 0.3 || ((pp.stuckT || 0) > 2 && d < 4) || c.t > 25) { if (d >= 0.3) { pp.pos.set(s.x, s.y, s.z); } if (!c.arrived) { c.arrived = true; this.bubble(c); } pp.faceYaw = Math.PI; return false; }
      if ((pp.stuckT || 0) > 3) { pp.pos.set(s.x, s.y, s.z + 2); pp.stuckT = 0; }
      return pp.stepTo(s.x, s.z, 3.6, dt, game.world);
    };
  }
  bubble(c) {
    if (c.lbl) c.p.g.remove(c.lbl);
    c.lbl = makeLabel(MENU[c.order].icon + ' ?', 'rgba(255,255,255,.9)', '#1f2a44');
    c.lbl.position.set(0, 2.6, 0); c.p.g.add(c.lbl);
  }

  serveCard(c, note) {
    const g = this.game, t = g.t, L = g.life, st = this.stock();
    const ids = shuffle(Object.keys(MENU)).slice(0, 5);
    if (!ids.includes(c.order)) ids[Math.floor(Math.random() * ids.length)] = c.order;
    L.ui(t.cafeTitle(g.friends.name(c.p)), note || t.cafeStock(Object.entries(st).filter(([, n]) => n > 0).map(([k, n]) => `${t.cropNames[k] || k} ${n}`).join(', ') || t.cafeNoStock), ids.map((id) => {
      const it = MENU[id], ok = this.canMake(id);
      return [`${it.icon} ${t.cafeMenu[id]} <small>${it.price} 🪙${it.needs ? ' · ' + t.cafeNeeds(t.cropNames[it.needs]) : ''}</small>`, ok ? () => this.serve(c, id) : null];
    }).concat([[t.close, () => L.closeUI(), 'bye']]), `<div class="order"><span class="who">🙂</span><span class="ask">${t.cafeOrder(t.cafeMenu[c.order], MENU[c.order].icon)}</span></div>`);
  }

  serve(c, id) {
    const g = this.game, t = g.t, L = g.life;
    if (id !== c.order) { g.audio.hit(); this.serveCard(c, t.cafeWrong); return; }
    const it = MENU[id];
    if (it.needs) this.stock()[it.needs]--;
    L.store();
    const tip = Math.random() < 0.4 ? 1 + Math.floor(Math.random() * 3) : 0;
    L.pay(it.price + tip);
    L.extra.served = (L.extra.served || 0) + 1; L.store();
    g.stickers?.add('cafe');
    L.closeUI();
    g.toast(tip ? t.cafePaidTip(it.price, tip) : t.cafePaid(it.price), 3);
    this.leave(c, pick(t.cafeThanks));
  }
  leave(c, say) {
    const g = this.game;
    this.queue = this.queue.filter((x) => x !== c);
    if (c.lbl) c.p.g.remove(c.lbl);
    if (say) { c.p.say(say, 2.5); g.friends.heartsFx(c.p, 2); }
    g.friends.release(c.p);
  }

  update(dt) {
    if (!this.grp) return;
    const g = this.game;
    if (this.bell) this.bell.rotation.y += dt * (this.open ? 4 : 0);
    if (!this.open) return;
    const d = Math.hypot(this.center.x - g.player.pos.x, this.center.z - g.player.pos.z);
    if (d > 40) { this.toggle(); return; }
    this.spawnT -= dt;
    if (this.spawnT <= 0 && this.queue.length < 3) { this.spawnT = 6 + Math.random() * 5; this.callCustomer(); }
    for (const c of this.queue) if (c.arrived && !c.lbl) this.bubble(c);
  }

  markers() { return this.grp ? [{ x: this.center.x, z: this.center.z, kind: 'goal', icon: '☕' }] : []; }
  dispose() { for (const c of this.queue) { if (c.lbl) c.p.g.remove(c.lbl); } this.queue = []; this.open = false; if (this.grp) { this.game.scene.remove(this.grp); this.grp = null; } }
}
