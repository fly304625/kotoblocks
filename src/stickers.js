// Sticker book: little achievements kept on this device only (localStorage), shared by all locations.
const KEY = 'kotoblocks.stickers.v1';
export const STICKERS = [
  ['chest', '🗝️'], ['allChests', '👑'], ['gift', '🎄'], ['fireworks', '🎆'],
  ['car', '🚗'], ['plane', '✈️'], ['feed', '🍲'], ['fetch', '🎾'],
  ['pet', '🐾'], ['allPets', '💞'], ['sleep', '🌙'], ['door', '🚪'],
  ['trampoline', '🤸'], ['hero', '👕'], ['friend', '🤝'], ['builder', '🧱'],
  ['explorer', '🗺️'], ['gloom', '⚡'], ['stars50', '⭐'], ['npcFriend', '🤗'], ['playGame', '🏃'], ['firstJob', '💼'], ['diploma', '🎓'], ['shopper', '🛍️'], ['homeOwner', '🏡'], ['shelter', '🐶'], ['farmer', '🥕'], ['market', '🧺'], ['cafe', '☕'], ['fair', '🎪'], ['champion', '🏅'], ['kind', '💗'], ['kind10', '🌟'], ['homework', '📝'], ['homework5', '🧮'], ['lesson', '🏫'], ['allLessons', '📚'], ['pool', '🏊'], ['skyscraper', '🏙️'],
];
const IDS = new Set(STICKERS.map(([id]) => id));
const $ = (id) => document.getElementById(id);

export class Stickers {
  constructor(game) {
    this.game = game;
    let s = {};
    try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { s = {}; }
    const arr = (a) => (Array.isArray(a) ? a : []);
    this.got = new Set(arr(s.got).filter((id) => IDS.has(id)));
    this.locs = new Set(arr(s.locs).filter((l) => typeof l === 'string').slice(0, 4));
    this.petted = new Set(arr(s.petted).filter(Number.isInteger).slice(0, 8));
    this.placed = Number.isFinite(s.placed) ? s.placed : 0;
    this.queue = [];
    this.popT = 0;
  }
  get count() { return this.got.size; }
  get total() { return STICKERS.length; }
  store() {
    try { localStorage.setItem(KEY, JSON.stringify({ got: [...this.got], locs: [...this.locs], petted: [...this.petted], placed: this.placed })); } catch (e) { /* storage full or blocked */ }
  }

  add(id) {
    if (!IDS.has(id) || this.got.has(id)) return;
    this.got.add(id);
    this.store();
    this.queue.push(id);
  }

  // things counted over time
  visit(loc) { this.locs.add(loc); this.store(); if (this.locs.size >= 3) this.add('explorer'); }
  pet(index) { this.add('pet'); this.petted.add(index); this.store(); if (this.petted.size >= 5) this.add('allPets'); }
  placedBlock() { this.placed++; if (this.placed % 10 === 0 || this.placed >= 100) this.store(); if (this.placed >= 100) this.add('builder'); }
  check() {
    const g = this.game, tr = g.treasures;
    if (tr && tr.found >= 1) this.add('chest');
    if (tr && tr.total && tr.found >= tr.total) this.add('allChests');
    if (g.stars >= 50) this.add('stars50');
  }

  // a small card slides in at the top for every new sticker
  update(dt) {
    if (this.popT > 0) { this.popT -= dt; if (this.popT <= 0) $('stickerPop').classList.remove('show'); return; }
    if (!this.queue.length) return;
    const id = this.queue.shift(), t = this.game.t;
    const [, emoji] = STICKERS.find(([k]) => k === id);
    $('stickerPop').innerHTML = `<span class="em">${emoji}</span><span><small>${t.newSticker}</small><b>${t.stickers[id][0]}</b></span>`;
    $('stickerPop').classList.add('show');
    this.game.audio.sticker();
    this.popT = 3.2;
  }

  open(onClose) {
    const t = this.game.t;
    $('stkTitle').textContent = t.stickersTitle;
    $('stkCount').textContent = t.stickersCount(this.count, this.total);
    $('stkClose').textContent = t.close;
    $('stkGrid').innerHTML = STICKERS.map(([id, em]) => {
      const has = this.got.has(id), [name, hint] = t.stickers[id];
      return `<div class="stk${has ? '' : ' locked'}"><span class="em">${has ? em : '?'}</span><b>${name}</b>${has ? '' : `<small>${hint}</small>`}</div>`;
    }).join('');
    $('stickers').classList.remove('hidden');
    $('stkClose').onclick = () => { $('stickers').classList.add('hidden'); if (onClose) onClose(); };
  }
}
