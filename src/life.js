// City life: jobs that are little games, coins you earn (play money only), and school courses that open new jobs.
// Everything stays on this device.
import * as THREE from 'three';
import { B, PLACEABLE } from './blocks.js';
import { G } from './world.js';
import { SHOP_HATS } from './outfit.js';
import { DECOR } from './decor.js';
import { Shelter } from './shelter.js';
import { Farm, CROPS, EGG_PRICE } from './farm.js';
import { Cafe, CAFE_PRICE } from './cafe.js';
import { Fair } from './fair.js';
import { Deeds } from './deeds.js';
import { Homework } from './homework.js';
const HOUSE_PRICE = 150;

export const FURNITURE = { tv: 30, aquarium: 40, piano: 50, catTree: 25, lamp: 15, pictures: 10 };
const TREATS_PRICE = 5;

const KEY = 'kotoblocks.life.v1';
const $ = (id) => document.getElementById(id);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export const JOBS = [
  { id: 'mail', icon: '📩', pay: 5 },
  { id: 'baker', icon: '🥐', pay: 2 },
  { id: 'vet', icon: '🩺', pay: 3, needs: 'animals' },
  { id: 'bus', icon: '🚌', pay: 6, needs: 'driving', city: true },
  { id: 'builder', icon: '🏗️', pay: 25, needs: 'building' },
];
export const COURSES = [
  { id: 'animals', icon: '🐾' },
  { id: 'driving', icon: '🚦' },
  { id: 'building', icon: '🧱' },
];

function boardTexture(t) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#2f6fd6'; g.fillRect(0, 0, 256, 160);
  g.fillStyle = '#fff'; g.fillRect(8, 8, 240, 144);
  g.fillStyle = '#2f6fd6'; g.textAlign = 'center';
  g.font = '900 30px sans-serif'; g.fillText(t.boardSign1, 128, 62);
  g.font = '900 25px sans-serif'; g.fillText(t.boardSign2, 128, 108);
  g.font = '28px sans-serif'; g.fillText('💼  🎓  🪙', 128, 145);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function emojiSprite(e, size = 0.8) {
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(48, 48, 44, 0, Math.PI * 2); g.fill();
  g.font = '56px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 48, 52);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  s.scale.setScalar(size);
  return s;
}

export class Life {
  constructor(game) {
    this.game = game;
    let s = {};
    try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { s = {}; }
    this.coins = Number.isFinite(s.coins) ? Math.max(0, Math.floor(s.coins)) : 0;
    this.diplomas = new Set((Array.isArray(s.diplomas) ? s.diplomas : []).filter((d) => COURSES.some((c) => c.id === d)));
    this.extra = s.extra && typeof s.extra === 'object' ? s.extra : {}; // room for the shop and the home later
    this.job = null;
    this.hw = new Homework(this);
  }
  store() { try { localStorage.setItem(KEY, JSON.stringify({ coins: this.coins, diplomas: [...this.diplomas], extra: this.extra })); } catch (e) { /* storage blocked */ } }

  newDay() { this.extra.day = (this.extra.day || 0) + 1; this.store(); this.fair?.newDay(); }
  pay(n) {
    const g = this.game;
    this.coins += n;
    this.store();
    g.audio.coin();
    g.updateHUD();
    g.stickers?.add('firstJob');
  }
  owns(id) { return Array.isArray(this.extra.owned) && this.extra.owned.includes(id); }
  furniture() { return Object.keys(FURNITURE).filter((id) => this.owns(id)); }
  decorInv() { return (this.extra.decor && typeof this.extra.decor === 'object') ? this.extra.decor : (this.extra.decor = {}); }
  takeDecor(id) { const inv = this.decorInv(); if (!(inv[id] > 0)) return false; inv[id]--; this.store(); return true; }
  giveDecor(id, n = 1) { const inv = this.decorInv(); inv[id] = (inv[id] || 0) + n; this.store(); }
  houseAt(loc) { const h = this.extra.houses && this.extra.houses[loc]; return Array.isArray(h) && h.length === 3 && h.every(Number.isFinite) ? h : null; }
  get treats() { return this.extra.treats || 0; }
  spend(n) { if (this.coins < n) return false; this.coins -= n; this.store(); this.game.updateHUD(); return true; }

  // ---------- the board in each world ----------
  setupWorld() {
    const g = this.game, w = g.world;
    let x, z;
    if (w.urban) { x = w.lots[w.mid] + 21.5; z = w.lots[w.mid] + 14.5; }
    else if (w.homeInfo) { x = w.homeInfo.x0 + 19.5; z = w.homeInfo.z0 + 8.5; }
    else { x = g.spawn.x + 3; z = g.spawn.z + 3; }
    const spot = this.freeSpot(x, z, g.spawn.y);
    const grp = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: '#7a4a24' });
    for (const sx of [-0.8, 0.8]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.2, 0.15), wood); post.position.set(sx, 1.1, 0); grp.add(post); }
    this.signMat = new THREE.MeshBasicMaterial({ map: boardTexture(g.t) });
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2, 1.25, 0.1), [wood, wood, wood, wood, this.signMat, this.signMat]);
    panel.position.set(0, 1.75, 0); grp.add(panel);
    grp.position.set(spot[0], spot[1], spot[2]);
    grp.rotation.y = Math.atan2(g.spawn.x - spot[0], g.spawn.z - spot[2]);
    g.scene.add(grp);
    this.board = grp;
    this.boardPos = new THREE.Vector3(spot[0], spot[1], spot[2]);
    this.houseSign();
    this.reserved = w.urban ? [{ x: w.lots[w.mid] + 12.5, z: w.lots[w.mid] + 12.5, r: 10 }] : []; // the central square is kept for the festival
    this.shelter = new Shelter(g);
    const c = this.spotFor('shelter', 7, w.urban ? 90 : 60, w.urban ? new THREE.Vector3(w.lots[w.mid] + 12.5, G + 1, w.lots[w.mid - 1] + 12.5) : null);
    if (c) { this.shelter.setup(new THREE.Vector3(c[0], c[1], c[2])); this.reserved.push({ x: c[0], z: c[2], r: 4.5 }); }
    this.farm = new Farm(g, w.loc);
    const f = this.spotFor('farm', 9, w.urban ? 90 : 60);
    if (f) { this.farm.setup(new THREE.Vector3(f[0], f[1], f[2] - 0.6)); this.reserved.push({ x: f[0], z: f[2], r: 5.5 }); }
    this.cafe = new Cafe(g);
    const cf = this.spotFor('cafe', 5, w.urban ? 90 : 60);
    if (cf) { this.cafe.setup(new THREE.Vector3(cf[0], cf[1], cf[2] - 1)); this.reserved.push({ x: cf[0], z: cf[2], r: 3.5 }); }
    this.deeds = new Deeds(g);
    this.fair = new Fair(g);
    if (w.urban) this.fair.setup(new THREE.Vector3(w.lots[w.mid] + 12.5, G + 1, w.lots[w.mid] + 12.5), true); // around the fountain
    else {
      const fa = this.spotFor('fair', 11, 60, null, 6) || this.spotFor('fair', 9, 90, null, 6) || this.spotFor('fair', 7, 90, null, 6);
      if (fa) { this.fair.setup(new THREE.Vector3(fa[0], fa[1], fa[2])); this.reserved.push({ x: fa[0], z: fa[2], r: 7 }); }
    }
  }
  relabel() { if (this.signMat) { this.signMat.map.dispose(); this.signMat.map = boardTexture(this.game.t); } if (this.game.world) this.houseSign(); this.shelter?.relabel(); this.farm?.relabel(); this.cafe?.relabel(); this.fair?.relabel(); this.game.campus?.relabel(); }
  // a flat open square of `n` blocks near the board, for things made of models (not blocks)
  flatArea(n, R, from, clear) {
    const w = this.game.world, base = from || this.boardPos, h = (n - 1) / 2;
    const CLR = new Set(w.urban ? [B.LEAVES, B.LOG, B.PLANKS, B.CANDY, B.SUN] : [B.LEAVES, B.LOG]);
    const free = (b) => b === B.AIR || (clear && CLR.has(b));
    const ground = (x, z, from) => { let yy = Math.floor(from); while (yy > 1 && free(w.get(x, yy - 1, z))) yy--; return yy; }; // trees do not count as ground
    const rides = this.game.rides ? this.game.rides.list : [];
    const ROADISH = new Set([B.ASPHALT, B.LINE_X, B.LINE_Z, B.ZEBRA_X, B.ZEBRA_Z, B.WATER]);
    const house = this.houseAt(w.loc), hi = w.homeInfo;
    const spots = [];
    for (let dx = -R; dx <= R; dx += 2) for (let dz = -R; dz <= R; dz += 2) { const d = Math.hypot(dx, dz); if (d >= 4 && d <= R) spots.push([d, dx, dz]); }
    spots.sort((a, b) => a[0] - b[0]);
    for (const [, dx, dz] of spots) {
      const cx = Math.floor(base.x + dx), cz = Math.floor(base.z + dz);
      let y = w.groundNear(cx, base.y + 2, cz);
      if (clear) y = w.urban ? Math.round(base.y) : ground(cx, cz, base.y + 5);
      if (Math.abs(y - base.y) > 3) continue;
      if (Math.abs(cx - this.boardPos.x) < h + 2 && Math.abs(cz - this.boardPos.z) < h + 2) continue;
      if (rides.some((r) => Math.hypot(r.pos.x - cx, r.pos.z - cz) < h + 6)) continue;
      if ((this.reserved || []).some((r) => Math.hypot(r.x - cx, r.z - cz) < r.r + h + 1.5)) continue;
      if (house && cx + h + 1 > house[0] - 1 && cx - h - 1 < house[0] + 8 && cz + h + 1 > house[2] - 2 && cz - h - 1 < house[2] + 7) continue;
      if (hi && cx + h > hi.x0 - 2 && cx - h < hi.x0 + 21 && cz + h > hi.z0 - 2 && cz - h < hi.z0 + 12) continue;
      if (this.inCampus(cx - h - 2, cz - h - 2, cx + h + 2, cz + h + 2)) continue;
      let ok = true;
      for (let x = -h - 1; x <= h + 1 && ok; x++) for (let z = -h - 1; z <= h + 1 && ok; z++) {
        if (clear) { // the ground must be level (trees, and in the city benches and flowers, can be cleared)
          if (w.loc === 'metro' && w.surfaceY(cx + x, cz + z) > y + 9) { ok = false; continue; }
          const gy = ground(cx + x, cz + z, y + 3);
          if (gy > y || gy < y - (w.urban ? 0 : 2) || ROADISH.has(w.get(cx + x, gy - 1, cz + z))) ok = false;
          continue;
        }
        if (w.loc === 'metro' && w.surfaceY(cx + x, cz + z) > y + 9) { ok = false; continue; } // not inside a building
        const gy = w.groundNear(cx + x, y + 1, cz + z);
        if (gy > y || gy < y - (w.urban ? 0 : 1) || ROADISH.has(w.get(cx + x, gy - 1, cz + z))) ok = false;
        else if (w.get(cx + x, y, cz + z) !== B.AIR || w.get(cx + x, y + 1, cz + z) !== B.AIR) ok = false;
      }
      if (ok) return [cx + 0.5, y, cz + 0.5];
    }
    return null;
  }

  // the big buildings of the megacity (school, mall) are never built over
  inCampus(x0, z0, x1, z1) {
    const c = this.game.world.campus;
    return !!c && c.areas.some((a) => x1 > a.x0 - 1 && x0 < a.x1 + 1 && z1 > a.z0 - 1 && z0 < a.z1 + 1);
  }

  // a place for something made of models: found once per world and remembered, so it never wanders off.
  // If no open spot is near, trees (and in the city benches and flower beds) are cleared to make room.
  spotFor(key, n, R, from, trim = 0) {
    const g = this.game, w = g.world;
    const all = this.extra.spots && typeof this.extra.spots === 'object' ? this.extra.spots : {};
    const saved = all[w.loc] && all[w.loc][key];
    if (Array.isArray(saved) && saved.length === 3 && saved.every(Number.isFinite)) return saved;
    let at = this.flatArea(n, R, from), cleared = false;
    if (!at) { at = this.flatArea(n, R, from, true) || this.flatArea(n, R * 1.6, from, true); cleared = !!at; }
    if (!at || g.guest) return at;
    this.extra.spots = { ...all, [w.loc]: { ...(all[w.loc] || {}), [key]: at } };
    this.store();
    const r = Math.max(trim, cleared ? (n + 1) / 2 : 0);
    if (r) {
      const [cx, cy, cz] = at.map(Math.floor), CLR = w.urban ? [B.LEAVES, B.LOG, B.PLANKS, B.CANDY, B.SUN] : [B.LEAVES, B.LOG];
      for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) for (let y = 0; y < 10; y++) { const b = w.get(cx + x, cy + y, cz + z); if (CLR.includes(b)) g.setBlock(cx + x, cy + y, cz + z, B.AIR); }
    }
    if (cleared && !w.urban) { // fill little dips so the ground is level
      const [cx, cy, cz] = at.map(Math.floor), h = Math.ceil((n + 1) / 2);
      for (let x = -h; x <= h; x++) for (let z = -h; z <= h; z++) for (let y = cy - 3; y < cy; y++) if (w.get(cx + x, y, cz + z) === B.AIR) g.setBlock(cx + x, y, cz + z, y === cy - 1 ? B.GRASS : B.DIRT);
    }
    return at;
  }

  freeSpot(x, z, y) {
    const w = this.game.world;
    for (let r = 0; r < 8; r++) for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      const xx = Math.floor(x) + dx, zz = Math.floor(z) + dz, yy = w.groundNear(xx, y + 2, zz);
      if (Math.abs(yy - y) > 3 || w.get(xx, yy - 1, zz) === B.WATER) continue;
      if (w.get(xx, yy, zz) !== B.AIR || w.get(xx, yy + 1, zz) !== B.AIR || w.get(xx, yy + 2, zz) !== B.AIR) continue;
      return [xx + 0.5, yy, zz + 0.5];
    }
    return [x, y, z];
  }
  disposeWorld() {
    this.stopJob(true);
    if (this.board) { this.game.scene.remove(this.board); this.board = null; }
    if (this.sign) { this.game.scene.remove(this.sign); this.sign = null; }
    this.shelter?.dispose(); this.shelter = null;
    this.farm?.dispose(); this.farm = null;
    this.cafe?.dispose(); this.cafe = null;
    this.fair?.dispose(); this.fair = null;
    this.deeds?.dispose(); this.deeds = null;
  }

  action() {
    const g = this.game, p = g.player.pos, t = g.t;
    if (g.guest) return null;
    const j = this.job;
    if (j && j.id === 'mail') {
      for (const r of j.targets) if (!r.done && Math.hypot(r.p.pos.x - p.x, r.p.pos.z - p.z) < 2.3) return [t.mailGive(g.friends.name(r.p)), () => this.deliver(r)];
    }
    const sh = (this.shelter && this.shelter.action()) || (this.farm && this.farm.action()) || (this.cafe && this.cafe.action()) || (this.fair && this.fair.action()) || (this.deeds && this.deeds.action()); if (sh) return sh;
    if (this.treats > 0 && !g.riding) { const c = g.nearestCat(2.2); if (c) return [t.treatGive(c.name), () => this.giveTreat(c)]; }
    if (this.boardPos && !g.riding && Math.hypot(this.boardPos.x - p.x, this.boardPos.z - p.z) < 2.6) return [t.boardOpen, () => this.openBoard()];
    return null;
  }

  // ---------- the menus on the board ----------
  ui(title, info, opts, body = '') {
    const g = this.game;
    this.keyHook = null;
    if (!g.talking) g.openUI((code) => this.key(code));
    $('lifeTitle').textContent = title;
    $('lifeInfo').textContent = info;
    $('lifeBody').innerHTML = body;
    $('lifeOpts').innerHTML = '';
    opts.forEach(([label, fn, cls], i) => {
      const b = document.createElement('button');
      b.className = 'small' + (cls ? ' ' + cls : '');
      b.innerHTML = `<kbd>${i + 1}</kbd> ${label}`;
      if (fn) b.onclick = () => fn(); else b.disabled = true;
      $('lifeOpts').appendChild(b);
    });
    this.opts = opts;
    $('life').classList.remove('hidden');
  }
  key(code) {
    if (this.keyHook) { this.keyHook(code); return; }
    if (code === 'Escape') { this.closeUI(true); return; }
    const n = code.startsWith('Digit') ? Number(code.slice(5)) - 1 : -1;
    if (n >= 0 && this.opts[n] && this.opts[n][1]) this.opts[n][1]();
  }
  closeUI(esc) {
    clearInterval(this.timer); this.timer = null;
    this.keyHook = null;
    $('life').classList.add('hidden');
    this.game.closeUI(esc);
  }

  openBoard() {
    const t = this.game.t, city = this.game.world.urban;
    const opts = JOBS.map((j) => {
      const locked = j.needs && !this.diplomas.has(j.needs);
      const away = j.city && !city;
      const label = `${j.icon} ${t.jobs[j.id][0]} <small>${away ? t.onlyCity : locked ? t.needCourse(t.courses[j.needs][0]) : t.payFor(j.pay, t.jobs[j.id][2])}</small>`;
      return [label, locked || away ? null : () => this.startJob(j.id)];
    });
    opts.push([t.schoolOpen, () => this.openSchool(), 'school']);
    opts.push([t.shopOpen, () => this.openShop(), 'shop']);
    opts.push([t.marketOpen, () => this.openMarket(), 'shop']);
    opts.push([t.close, () => this.closeUI(), 'bye']);
    this.ui(t.boardTitle, t.coinsHave(this.coins) + ' ' + (this.fair && this.fair.grp ? (this.fair.on ? t.fairBoardOn : t.fairBoardOff) : ''), opts);
  }

  openSchool() {
    const t = this.game.t;
    const opts = COURSES.map((c) => [`${c.icon} ${t.courses[c.id][0]} <small>${this.diplomas.has(c.id) ? t.courseDone : t.courseOpens(t.jobs[JOBS.find((j) => j.needs === c.id).id][0])}</small>`, () => this.quiz(c.id)]);
    opts.unshift([`📝 ${t.hwTitle} <small>${this.hw.doneToday ? t.hwDoneToday : t.hwWaiting}</small>`, () => this.hw.start(false), 'school']);
    opts.push([t.back, () => this.openBoard(), 'bye']);
    this.ui(t.schoolTitle, t.schoolInfo, opts);
  }

  // ---------- the market: sell what the garden and the hens gave ----------
  openMarket(note) {
    const g = this.game, t = g.t, crops = (this.extra.crops && typeof this.extra.crops === 'object') ? this.extra.crops : {};
    const price = (id) => (id === 'egg' ? EGG_PRICE : CROPS[id].price);
    const ids = [...Object.keys(CROPS), 'egg'].filter((id) => crops[id] > 0);
    const sell = (list) => { let sum = 0; for (const id of list) { sum += crops[id] * price(id); crops[id] = 0; } if (sum) { this.pay(sum); g.stickers?.add('market'); } this.openMarket(sum ? t.marketSold(sum) : ''); };
    const opts = ids.map((id) => [`${id === 'egg' ? '🥚' : CROPS[id].icon} ${t.cropNames[id]} × ${crops[id]} <small>${t.marketEach(price(id))}</small>`, () => sell([id])]);
    if (ids.length > 1) opts.push([t.marketAll, () => sell(ids)]);
    opts.push([t.back, () => this.openBoard(), 'bye']);
    this.ui(t.marketTitle, note || (ids.length ? t.marketInfo : t.marketEmpty), opts);
  }

  // ---------- the shop ----------
  openShop(note) {
    const g = this.game, t = g.t;
    const opts = [
      [t.shopClothes, () => this.shopList('hats')], [t.shopHome, () => this.shopList('home')], [t.shopDecor, () => this.shopDecor()],
      [this.houseAt(g.world.loc) ? `🏡 ${t.houseOwned}` : `🏡 ${t.houseBuy} <small>${HOUSE_PRICE} 🪙</small>`, this.houseAt(g.world.loc) || this.coins < HOUSE_PRICE ? null : () => this.buyHouse()],
      [this.extra.cafe ? `☕ ${t.cafeOwned}` : `☕ ${t.cafeBuy} <small>${CAFE_PRICE} 🪙</small>`, this.extra.cafe || this.coins < CAFE_PRICE ? null : () => this.buyCafe()],
      [`🍖 ${t.treatsBuy(TREATS_PRICE)} <small>${t.treatsHave(this.treats)}</small>`, () => this.buy('treats', TREATS_PRICE, 'treats')],
      [t.back, () => this.openBoard(), 'bye'],
    ];
    this.ui(t.shopTitle, note || t.coinsShop(this.coins), opts);
  }
  shopDecor(note) {
    const t = this.game.t, inv = this.decorInv();
    const opts = Object.entries(DECOR).map(([id, price]) => [`${t.decor[id]} <small>${price} 🪙${inv[id] ? ' · ' + t.inBox(inv[id]) : ''}</small>`, this.coins >= price ? () => { if (!this.spend(price)) return; this.giveDecor(id); this.game.audio.coin(); this.game.stickers?.add('shopper'); this.shopDecor(t.decorBought); } : null]);
    opts.push([t.back, () => this.openShop(), 'bye']);
    this.ui(t.shopDecor, note || t.coinsShop(this.coins) + ' ' + t.decorHow, opts);
  }

  buyCafe() {
    const g = this.game;
    if (!this.spend(CAFE_PRICE)) return;
    this.extra.cafe = true; this.store();
    g.audio.jingle();
    this.cafe?.build();
    g.stickers?.add('shopper');
    this.closeUI();
    g.toast(this.cafe && this.cafe.grp ? g.t.cafeReady : g.t.cafeReadyAway, 8);
  }

  // your own house: built block by block next to the board, with a few things inside to start
  buyHouse() {
    const g = this.game, t = g.t, w = g.world, base = this.boardPos;
    const W = 7, D = 6;
    let at = null;
    const ROADISH = new Set([B.ASPHALT, B.LINE_X, B.LINE_Z, B.ZEBRA_X, B.ZEBRA_Z, B.WATER]);
    const CLEAR = new Set(w.urban ? [B.AIR, B.LEAVES, B.LOG, B.PLANKS, B.CANDY, B.SUN, B.LAMP] : [B.AIR, B.LEAVES, B.LOG]); // in the city a bench or a flower bed may make room
    const tryAt = (ox, oz) => {
      const oy = w.urban ? Math.round(base.y) : w.groundNear(ox + 3, base.y + 2, oz + 3);
      if (Math.abs(oy - base.y) > 3) return null;
      for (let x = -1; x <= W; x++) for (let z = -1; z <= D; z++) {
        const gy = w.urban ? (w.solidAt(ox + x, oy - 1, oz + z) ? oy : -1) : w.groundNear(ox + x, oy + 1, oz + z);
        if (gy > oy || gy < oy - (w.urban ? 0 : 2) || ROADISH.has(w.get(ox + x, gy - 1, oz + z))) return null;
        if (this.boardPos && Math.abs(ox + x + 0.5 - base.x) < 1.5 && Math.abs(oz + z + 0.5 - base.z) < 1.5) return null;
        for (let y = 0; y < 6; y++) if (!CLEAR.has(w.get(ox + x, oy + y, oz + z))) return null;
      }
      if ((this.reserved || []).some((r) => ox + W + 1 > r.x - r.r && ox - 1 < r.x + r.r && oz + D + 1 > r.z - r.r && oz - 1 < r.z + r.r)) return null;
      if (this.inCampus(ox - 2, oz - 2, ox + W + 2, oz + D + 2)) return null;
      const hi = w.homeInfo; if (hi && ox + W + 1 > hi.x0 - 2 && ox - 1 < hi.x0 + 19 && oz + D + 1 > hi.z0 - 2 && oz - 1 < hi.z0 + 12) return null;
      return [ox, oy, oz];
    };
    const R = w.urban ? 90 : 40, spots = [];
    for (let dx = -R; dx <= R; dx += 2) for (let dz = -R; dz <= R; dz += 2) { const d = Math.hypot(dx, dz); if (d >= 5 && d <= R) spots.push([d, dx, dz]); }
    spots.sort((a, b) => a[0] - b[0]);
    for (const [, dx, dz] of spots) { at = tryAt(Math.floor(base.x + dx - 3), Math.floor(base.z + dz - 3)); if (at) break; }
    if (!at) { this.openShop(t.houseNoRoom); return; }
    if (!this.spend(HOUSE_PRICE)) { this.openShop(t.notEnough); return; }
    this.extra.houses = { ...(this.extra.houses || {}), [w.loc]: at };
    for (const id of ['sofa', 'bed', 'table', 'chair', 'chair', 'rug', 'plant']) this.giveDecor(id);
    this.store();
    this.closeUI();
    const [ox, oy, oz] = at, cells = [];
    for (let x = -1; x <= W; x++) for (let z = -1; z <= D; z++) {
      for (let y = 0; y < 6; y++) if (w.get(ox + x, oy + y, oz + z) !== B.AIR) cells.push([x, y, z, B.AIR, true]);
      for (let y = w.groundNear(ox + x, oy + 1, oz + z) - oy; y < 0; y++) cells.push([x, y, z, y === -1 && x >= 0 && x < W && z >= 0 && z < D ? B.PLANKS : B.DIRT]);
    }
    for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) cells.push([x, -1, z, B.PLANKS]);
    for (let y = 0; y < 3; y++) for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
      if (x > 0 && x < W - 1 && z > 0 && z < D - 1) continue;
      let b = B.PLASTER;
      if (z === 0 && (x === 3) && y < 2) b = B.DOOR;
      else if (y === 1 && ((z === 0 || z === D - 1) && (x === 1 || x === 5) || (x === 0 || x === W - 1) && (z === 2 || z === 3))) b = B.GLASS;
      cells.push([x, y, z, b]);
    }
    for (let x = -1; x <= W; x++) for (let z = -1; z <= D; z++) cells.push([x, 3, z, B.ROOF]);
    for (let x = 1; x < W - 1; x++) for (let z = 1; z < D - 1; z++) cells.push([x, 4, z, B.ROOF]);
    cells.push([3, 2, 3, B.AIR]); cells.push([3, 3, 3, B.LAMP]);
    let i = 0;
    const step = () => {
      if (!g.world || g.world !== w) return;
      for (let k = 0; k < 6 && i < cells.length; k++, i++) { const [x, y, z, b] = cells[i]; if (w.get(ox + x, oy + y, oz + z) !== b) g.setBlock(ox + x, oy + y, oz + z, b); }
      g.audio.place();
      if (i < cells.length) setTimeout(step, 60); else { this.houseSign(); g.audio.jingle(); g.toast(t.houseReady, 8); g.stickers?.add('homeOwner'); g.writeSave(); }
    };
    step();
    g.toast(t.houseBuilding, 4);
  }

  houseSign() {
    const g = this.game, h = this.houseAt(g.world.loc);
    if (this.sign) { g.scene.remove(this.sign); this.sign = null; }
    if (!h) return;
    const c = document.createElement('canvas'); c.width = 256; c.height = 96;
    const x = c.getContext('2d');
    x.fillStyle = '#fff3c4'; x.fillRect(0, 0, 256, 96); x.strokeStyle = '#8a5a2b'; x.lineWidth = 8; x.strokeRect(4, 4, 248, 88);
    x.fillStyle = '#5c4033'; x.textAlign = 'center'; x.font = '900 30px sans-serif';
    x.fillText(g.t.houseSign(g.settings.name || ''), 128, 60);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const grp = new THREE.Group();
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.2, 0.12), new THREE.MeshLambertMaterial({ color: '#7a4a24' })); post.position.y = 0.6; grp.add(post);
    const m = new THREE.MeshBasicMaterial({ map: tex });
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.45, 0.06), [m, m, m, m, m, m]); board.position.y = 1.35; grp.add(board);
    grp.position.set(h[0] + 1.5, h[1], h[2] - 1.3);
    g.scene.add(grp);
    this.sign = grp;
  }

  shopList(kind, note) {
    const g = this.game, t = g.t;
    const list = kind === 'hats' ? SHOP_HATS : FURNITURE;
    const opts = Object.entries(list).map(([id, price]) => {
      const name = kind === 'hats' ? t.hats[id] : t.furniture[id];
      if (this.owns(id)) return kind === 'hats' ? [`✅ ${name} <small>${t.putOn}</small>`, () => this.wear(id)] : [`✅ ${name} <small>${t.atHome}</small>`, null];
      return [`${name} <small>${price} 🪙</small>`, this.coins >= price ? () => this.buy(id, price, kind) : null];
    });
    opts.push([t.back, () => this.openShop(), 'bye']);
    this.ui(kind === 'hats' ? t.shopClothes : t.shopHome, note || t.coinsShop(this.coins), opts);
  }
  buy(id, price, kind) {
    const g = this.game, t = g.t;
    if (!this.spend(price)) { this.openShop(t.notEnough); return; }
    g.audio.coin();
    if (kind === 'treats') { this.extra.treats = this.treats + 3; this.store(); this.openShop(t.boughtTreats); return; }
    this.extra.owned = [...(this.extra.owned || []), id];
    this.store();
    g.stickers?.add('shopper');
    if (kind === 'hats') { this.wear(id, true); this.shopList('hats', t.boughtHat); return; }
    g.home?.addExtra(id);
    this.shopList('home', g.home ? t.boughtHome : t.boughtHomeAway);
  }
  wear(id, quiet) {
    const g = this.game;
    g.settings.outfit = { ...g.settings.outfit, hat: id };
    g.saveSettings(); g.buildMe(); g.net.sendHello();
    if (!quiet) this.shopList('hats', g.t.wearing);
  }
  giveTreat(c) {
    const g = this.game;
    this.extra.treats = this.treats - 1; this.store();
    for (let k = 0; k < 6; k++) setTimeout(() => c.spawnHeart && c.spawnHeart(), k * 160);
    if (c.vel) c.vel.y = 5.5;
    if (c.kind === 'dog') g.audio.bark(); else if (c.kind === 'parrot') g.audio.chirp(); else g.audio.meow(c.index);
    if (c.kind === 'parrot' && c.say) c.say(g.t.kokoYum, g);
    g.toast(g.t.treatGiven(c.name, this.treats), 3);
  }

  // a short lesson: three questions, two right answers give the diploma
  quiz(course) {
    const t = this.game.t;
    const qs = shuffle(t.quiz[course]).slice(0, 2);
    const a = 2 + Math.floor(Math.random() * 9), b = 2 + Math.floor(Math.random() * 9);
    qs.splice(Math.floor(Math.random() * 3), 0, [t.mathQ(a, b), String(a + b), String(a + b + 1), String(a + b - 2)]);
    let i = 0, right = 0;
    const ask = (note) => {
      if (i >= qs.length) {
        const pass = right >= 2;
        if (pass && !this.diplomas.has(course)) { this.diplomas.add(course); this.store(); this.game.stickers?.add('diploma'); this.game.audio.jingle(); }
        this.ui(t.courses[course][0], pass ? t.quizPass(right, t.courses[course][0]) : t.quizFail(right), [[t.back, () => this.openSchool()], [t.close, () => this.closeUI(), 'bye']], pass ? '<div class="diploma">🎓</div>' : '');
        return;
      }
      const [q, ok, ...wrong] = qs[i];
      const answers = shuffle([ok, ...wrong]);
      this.ui(`${t.courses[course][0]} · ${i + 1}/${qs.length}`, note || t.quizInfo, answers.map((ans) => [ans, () => {
        i++;
        if (ans === ok) { right++; this.game.audio.star(); ask(t.right); } else { this.game.audio.hit(); ask(t.wrong(ok)); }
      }]), `<p class="question">${q}</p>`);
    };
    ask();
  }

  // ---------- jobs ----------
  startJob(id) {
    const g = this.game, t = g.t;
    this.stopJob(true);
    if (id === 'baker' || id === 'vet') { this.counterGame(id); return; }
    this.closeUI();
    const j = this.job = { id, t: 0, earned: 0 };
    if (id === 'mail') {
      const pp = g.player.pos;
      const people = shuffle(g.friends.people.filter((p) => !p.remote && !p.label && Math.hypot(p.pos.x - pp.x, p.pos.z - pp.z) > 8 && Math.hypot(p.pos.x - pp.x, p.pos.z - pp.z) < 70));
      j.targets = people.slice(0, 3).map((p) => { const s = emojiSprite('📩'); s.position.set(0, 2.7, 0); p.g.add(s); return { p, s, done: false }; });
      if (!j.targets.length) { this.job = null; g.toast(t.mailNobody, 4); return; }
      j.left = 150;
      g.toast(t.mailStart(j.targets.length), 6);
    }
    if (id === 'bus') {
      const W = g.world, C = W.roads.map((r) => r + 2.5), pp = g.player.pos, all = [];
      for (const x of C) for (const z of C) if (x > 5 && z > 5 && x < W.size - 4 && z < W.size - 4) all.push([x, z]);
      let cur = [pp.x, pp.z];
      j.stops = [];
      for (let k = 0; k < 4; k++) {
        const near = all.filter(([x, z]) => !j.stops.some((s) => s.x === x && s.z === z) && Math.hypot(x - cur[0], z - cur[1]) > 25 && Math.hypot(x - cur[0], z - cur[1]) < 75);
        const [x, z] = pick(near.length ? near : all);
        j.stops.push({ x, z }); cur = [x, z];
      }
      j.next = 0; j.left = 200;
      j.ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.25, 8, 24), new THREE.MeshBasicMaterial({ color: '#ffd23f' }));
      j.ring.rotation.x = Math.PI / 2;
      j.pin = emojiSprite('🚏', 1.6);
      g.scene.add(j.ring, j.pin);
      this.placeStop();
      g.toast(t.busStart, 7);
    }
    if (id === 'builder') {
      const plan = this.blueprint();
      if (!plan) { this.job = null; g.toast(t.builderNoRoom, 5); return; }
      Object.assign(j, plan);
      if (g.mode === 'adventure') { for (const c of j.cells) g.inventory[c[3]] = (g.inventory[c[3]] || 0) + 1; }
      const bi = PLACEABLE.indexOf(B.BRICK); if (bi >= 0) g.selected = bi;
      g.updateHotbar();
      j.check = 0;
      g.toast(t.builderStart, 7);
    }
  }

  placeStop() {
    const j = this.job, s = j.stops[j.next];
    j.ring.position.set(s.x, G + 1.3, s.z);
    j.pin.position.set(s.x, G + 4.5, s.z);
  }

  blueprint() {
    const g = this.game, w = g.world, base = this.boardPos;
    const cells = [];
    for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) for (let z = 0; z < 3; z++) {
      if (x === 1 && z === 1) continue;
      if (x === 1 && z === 0) continue; // the doorway
      cells.push([x, y, z, B.BRICK]);
    }
    for (let x = 0; x < 3; x++) for (let z = 0; z < 3; z++) cells.push([x, 2, z, B.PLANKS]);
    for (const [ox0, oz0] of [[3, -1], [-5, -1], [-1, 3], [-1, -5], [4, 3], [-6, 3], [4, -6], [-6, -6]]) {
      const ox = Math.floor(base.x) + ox0, oz = Math.floor(base.z) + oz0, oy = w.groundNear(ox + 1, base.y + 1, oz + 1);
      if (Math.abs(oy - base.y) > 1) continue;
      let ok = true;
      for (let x = -1; x <= 3 && ok; x++) for (let z = -1; z <= 3 && ok; z++) {
        if (!w.solidAt(ox + x, oy - 1, oz + z)) ok = false;
        for (let y = 0; y < 4; y++) if (w.get(ox + x, oy + y, oz + z) !== B.AIR) ok = false;
      }
      if (!ok) continue;
      const geo = new THREE.BoxGeometry(1.02, 1.02, 1.02);
      const mats = { [B.BRICK]: new THREE.MeshBasicMaterial({ color: '#ff6b5a', transparent: true, opacity: 0.35, depthWrite: false }), [B.PLANKS]: new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.35, depthWrite: false }) };
      const ghosts = cells.map(([x, y, z, b]) => { const m = new THREE.Mesh(geo, mats[b]); m.position.set(ox + x + 0.5, oy + y + 0.5, oz + z + 0.5); g.scene.add(m); return m; });
      return { origin: [ox, oy, oz], cells, ghosts, geo, mats };
    }
    return null;
  }

  deliver(r) {
    const g = this.game, t = g.t, j = this.job;
    r.done = true; r.p.g.remove(r.s);
    r.p.say(pick(t.mailThanks), 3); r.p.pause = 2;
    g.friends.heartsFx(r.p, 2);
    j.earned += 5; this.pay(5);
    const left = j.targets.filter((x) => !x.done).length;
    if (!left) { this.pay(5); this.finish(t.mailDone(j.earned + 5)); } else g.toast(t.mailOne(left), 3);
  }

  finish(text) {
    const g = this.game;
    g.toast(text, 6);
    g.audio.jingle();
    this.stopJob(true);
    g.writeSave();
  }

  stopJob(silent) {
    const j = this.job, g = this.game;
    if (!j) return;
    this.job = null;
    if (j.targets) for (const r of j.targets) if (!r.done) r.p.g.remove(r.s);
    if (j.ring) { g.scene.remove(j.ring, j.pin); j.ring.geometry.dispose(); }
    if (j.ghosts) { for (const m of j.ghosts) g.scene.remove(m); j.geo.dispose(); }
    if (!silent) g.toast(g.t.jobStopped, 3);
  }

  update(dt) {
    const hr = this.hw.run;
    if (hr && hr.forced && $('life').classList.contains('hidden')) { this.game.talking = false; this.hw.show(); } // back from pause: homework first
    this.shelter?.update(dt);
    this.farm?.update(dt);
    this.cafe?.update(dt);
    this.fair?.update(dt);
    this.deeds?.update(dt);
    const j = this.job, g = this.game;
    if (!j) return;
    const t = g.t;
    j.t += dt;
    if (j.left !== undefined) { j.left -= dt; if (j.left <= 0) { this.finish(t.jobTime(j.earned)); return; } }
    if (j.id === 'bus') {
      j.ring.rotation.z += dt * 2;
      const s = j.stops[j.next], car = g.riding && g.riding.kind === 'car' ? g.riding : null;
      if (car && Math.hypot(car.pos.x - s.x, car.pos.z - s.z) < 4.5) {
        j.next++; j.earned += 6; this.pay(6); g.audio.honk(false);
        if (j.next >= j.stops.length) { this.pay(6); this.finish(t.busDone(j.earned + 6)); return; }
        this.placeStop(); g.toast(t.busStop(j.next, j.stops.length), 3);
      }
      if (!car && j.t > 2 && !j.nagged) { j.nagged = true; g.toast(t.busGetCar, 5); }
      if (car) j.nagged = false;
    }
    if (j.id === 'builder') {
      j.check -= dt;
      if (j.check <= 0) {
        j.check = 0.3;
        const [ox, oy, oz] = j.origin;
        let done = 0;
        j.cells.forEach(([x, y, z, b], i) => { const ok = g.world.get(ox + x, oy + y, oz + z) === b; j.ghosts[i].visible = !ok; if (ok) done++; });
        j.done = done;
        if (done === j.cells.length) { j.earned = 25; this.pay(25); this.finish(t.builderDone); }
      }
    }
  }

  status() {
    const j = this.job, t = this.game.t;
    if (!j) return (this.deeds && this.deeds.status()) || (this.fair && this.fair.hud()) || '';
    if (j.id === 'mail') return `📩 ${j.targets.filter((r) => r.done).length}/${j.targets.length} · ${Math.ceil(j.left)} ${t.sec}`;
    if (j.id === 'bus') return `🚌 ${j.next}/${j.stops.length} · ${Math.ceil(j.left)} ${t.sec}`;
    if (j.id === 'builder') return `🏗️ ${j.done || 0}/${j.cells.length}`;
    return '';
  }

  markers() {
    const j = this.job, out = [];
    if (this.boardPos) out.push({ x: this.boardPos.x, z: this.boardPos.z, kind: 'goal', icon: '💼' });
    if (j && j.id === 'mail') for (const r of j.targets) if (!r.done) out.push({ x: r.p.pos.x, z: r.p.pos.z, kind: 'goal', icon: '📩' });
    if (j && j.id === 'bus') { const s = j.stops[j.next]; if (s) out.push({ x: s.x, z: s.z, kind: 'goal', icon: '🚏' }); }
    if (j && j.id === 'builder') out.push({ x: j.origin[0] + 1.5, z: j.origin[2] + 1.5, kind: 'goal', icon: '🏗️' });
    if (this.shelter) out.push(...this.shelter.markers());
    if (this.farm) out.push(...this.farm.markers());
    if (this.cafe) out.push(...this.cafe.markers());
    if (this.fair) out.push(...this.fair.markers());
    if (this.deeds) out.push(...this.deeds.markers());
    const h = this.game.world && this.houseAt(this.game.world.loc); if (h) out.push({ x: h[0] + 3.5, z: h[2] + 3, kind: 'goal', icon: '🏡' });
    return out;
  }

  // ---------- the bakery and the animal clinic: quick games on the card ----------
  counterGame(id) {
    const g = this.game, t = g.t;
    const items = id === 'baker' ? t.bakery : t.clinic;
    let left = 45, earned = 0, served = 0, cur = null;
    const pay = id === 'baker' ? 2 : 3;
    const next = (note) => {
      if (left <= 0) return;
      cur = pick(items);
      const who = id === 'baker' ? pick(['🧒', '👵', '👨', '👩', '🧑', '👴']) : pick(['🐶', '🐱', '🐰', '🐹', '🦜', '🐢']);
      const opts = shuffle(items).map((it) => [`${it.icon} ${it.name}`, () => answer(it)]);
      this.ui(`${JOBS.find((j) => j.id === id).icon} ${t.jobs[id][0]} · ⏱ ${Math.ceil(left)} · 🪙 ${earned}`, note || t.jobs[id][1], opts,
        `<div class="order"><span class="who">${who}</span><span class="ask">${id === 'baker' ? cur.ask : cur.problem}</span></div>`);
    };
    const answer = (it) => {
      if (it === cur) { served++; earned += pay; this.pay(pay); next(pick(t.goodJob)); } else { g.audio.hit(); next(t.notThat); }
    };
    next();
    this.timer = setInterval(() => {
      left -= 1;
      const h = $('lifeTitle'); if (h) h.textContent = `${JOBS.find((j) => j.id === id).icon} ${t.jobs[id][0]} · ⏱ ${Math.max(0, left)} · 🪙 ${earned}`;
      if (left <= 0) {
        clearInterval(this.timer); this.timer = null;
        g.audio.jingle();
        this.ui(t.jobs[id][0], t.counterDone(served, earned), [[t.again, () => this.counterGame(id)], [t.back, () => this.openBoard()], [t.close, () => this.closeUI(), 'bye']]);
      }
    }, 1000);
  }
}
