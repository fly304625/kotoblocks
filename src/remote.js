// TV mode without a phone: the TV's own remote. It has few buttons (four arrows, OK and sometimes Back), so
//   walking: up/down = forward/back, left/right = turn, OK = the thing that makes sense here;
//   building: the arrows aim, OK places or breaks a block;
//   two quick presses of the down arrow (or Back, if the TV browser gives it to pages) = the row of actions.
// Nothing needs a long press of OK or Back: many TV browsers keep those for themselves.
import { B, PLACEABLE } from './blocks.js';
import { inWater } from './world.js';

const $ = (id) => document.getElementById(id);
const BY_KEY = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Up: 'up', Down: 'down', Left: 'left', Right: 'right', Enter: 'ok', Select: 'ok', Accept: 'ok', GoBack: 'back', BrowserBack: 'back', Escape: 'back', ContextMenu: 'menu' };
const BY_CODE = { 37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'ok', 27: 'back', 93: 'menu', 461: 'back', 10009: 'back' }; // 461 and 10009: LG and Samsung

export class Remote {
  constructor(tv) {
    this.tv = tv; this.game = tv.game;
    this.used = false; // a remote key has been seen
    this.held = new Map(); // direction -> seconds held
    this.tool = 'walk'; // walk, put, brk
    this.row = null; // the open row of actions
    this.at = 0;
    this.pick = false; // choosing a block in the bar below
    this.downAt = 0; this.jumpT = 0; this.dig = null; this.backAt = 0; this.focusOn = null;
  }

  start() {
    // before the game's own keys, where the arrows step sideways
    window.addEventListener('keydown', (e) => this.onKey(e, true), true);
    window.addEventListener('keyup', (e) => this.onKey(e, false), true);
    window.addEventListener('blur', () => this.letGo());
    // Back of the remote reaches a page only as "go back in history" or as leaving the full screen
    window.addEventListener('popstate', () => { this.armed = false; this.back(); });
    document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) this.wasFull = true; else if (this.wasFull) { this.wasFull = false; if (this.used) this.back(); } });
  }
  letGo() { this.held.clear(); this.dig = null; }

  onKey(e, down) {
    const k = BY_KEY[e.key] || BY_CODE[e.keyCode];
    if (!k) {
      if (down && this.game.playing && /^\d$/.test(e.key) && !e.code) { this.game.selected = (Number(e.key) + 9) % 10; this.game.updateHotbar(); } // number buttons that come without a code
      return;
    }
    e.preventDefault(); e.stopImmediatePropagation();
    if (!down) { this.held.delete(k); if (k === 'ok') this.jumpT = Math.min(this.jumpT, 0.15); return; }
    if (!this.used) { this.used = true; this.tv.lobbyStatus(); }
    if (e.isTrusted) this.tv.gesture(e);
    if (k === 'back') { if (!e.repeat) this.back(); return; }
    if (!this.game.playing) { if (!(k === 'ok' && e.repeat)) this.cardKey(k); return; }
    this.arm();
    this.playKey(k, e.repeat);
  }
  // one extra step in the history, so that Back opens the row of actions instead of leaving the game
  arm() { if (!this.armed) { this.armed = true; try { history.pushState({ kb: 1 }, ''); } catch { /* not allowed */ } } }

  back() {
    const g = this.game, now = performance.now();
    if (now - this.backAt < 500) return; // one press may come in two ways
    this.backAt = now;
    if (!g.playing) {
      const b = this.buttons(), out = b.find((x) => x.id === 'resumeBtn' || x.id === 'confirmNo' || x.id === 'stkClose' || x.classList.contains('bye'));
      if (out) out.click();
      return;
    }
    if (g.map.open) { g.map.toggle(false); return; }
    if (this.row || this.pick) this.closeRow(); else this.openRow();
  }

  // ---------------- playing ----------------
  playKey(k, repeat) {
    const g = this.game, now = performance.now();
    if (g.map.open) { if (!repeat) g.map.toggle(false); return; }
    if (this.pick) { this.pickKey(k, repeat); return; }
    if (this.row) { this.rowKey(k, repeat); return; }
    if (k === 'menu') { this.openRow(); return; }
    if (k === 'ok') { if (!repeat) this.ok(); return; }
    this.dig = null;
    if (k === 'down' && !repeat) {
      if (now - this.downAt < 380) { this.downAt = 0; this.openRow(); return; }
      this.downAt = now;
    }
    if (!repeat || !this.held.size) { this.held.clear(); this.held.set(k, 0); } // a remote sends one button at a time
  }

  ok() {
    const g = this.game, placing = g.decor && g.decor.placing;
    if (g.gloomInSight()) { g.onLeftDown(); return; }
    if (this.tool === 'put' && !g.riding && !placing) { g.tryPlace(); return; }
    if (this.tool === 'brk' && !g.riding && !placing) {
      if (g.mode === 'build') g.onLeftDown(); else this.dig = this.target(); // digging goes on until the block breaks or another button is pressed
      return;
    }
    const p = g.player, lift = g.world.get(Math.floor(p.pos.x), Math.floor(p.pos.y + 0.1), Math.floor(p.pos.z)) === B.LIFT;
    if (g.pillAct && !lift) { g.toggleRide(); return; }
    if (!lift && !inWater(g.world, p.pos) && g.nearestCat(1.8)) { g.tryPet(); return; }
    this.jumpT = lift || inWater(g.world, p.pos) ? 60 : 0.2; // up the lift or to the surface while the button is held
  }
  target() { const h = this.game.world.raycast(this.game.eye(), this.game.lookDir()); return h ? `${h.x},${h.y},${h.z}` : null; }

  // called every frame before the player moves; the phone's stick is already in game.touch
  tick(dt) {
    const g = this.game;
    this.chip();
    if (!g.playing || !g.world) { this.letGo(); this.jumpT = 0; this.closeRow(); this.focusCard(); return; }
    this.focusOn = null;
    if (!this.used) return;
    if (g.riding || (g.decor && g.decor.placing)) this.tool = 'walk';
    let walk = 0;
    for (const [k, t] of this.held) {
      this.held.set(k, t + dt);
      const ramp = Math.min(1, 0.3 + t * 1.8), side = k === 'left' ? 1 : k === 'right' ? -1 : 0, up = k === 'up' ? 1 : k === 'down' ? -1 : 0, p = g.player;
      if (g.riding) { if (side) g.touch.mx = -side; else walk = up; }
      else if (this.tool === 'walk') { p.yaw += side * ramp * 2.1 * dt; if (up) { walk = up; p.pitch += (-0.12 - p.pitch) * Math.min(1, dt * 3); } }
      else { p.yaw += side * ramp * 1.3 * dt; p.pitch = Math.max(-1.55, Math.min(1.55, p.pitch + up * ramp * 1.1 * dt)); }
    }
    if (walk) g.touch.mz = -walk;
    if (this.jumpT > 0) { this.jumpT -= dt; g.touch.jump = true; this.jumping = true; } else if (this.jumping) { this.jumping = false; g.touch.jump = false; }
    if (this.dig) { g.mouse.left = this.target() === this.dig; if (!g.mouse.left) this.dig = null; this.digging = true; } else if (this.digging) { this.digging = false; g.mouse.left = false; }
  }

  // ---------------- the row of actions ----------------
  items() {
    const g = this.game, t = g.t.rem, one = (id, icon, fn) => ({ id, icon, label: t[id], fn });
    const tool = (id, icon) => one(id, icon, () => { this.tool = id; g.toast(t[id + 'Help'], 4); });
    const map = one('map', '🗺️', () => g.map.toggle(true)), pause = one('pause', '⏸', () => g.pause());
    if (g.decor && g.decor.placing) return [one('rot', '🔄', () => { g.decor.rotate(); this.keep = true; }), one('cancel', '✖', () => g.decor.cancel()), pause];
    if (g.riding) return [one('honk', '📯', () => g.audio.honk(g.riding.kind === 'plane')), map, pause];
    const list = [tool('put', '🧱'), one('block', '🎨', () => { this.pick = true; $('hotbar').classList.add('pick'); g.toast(t.blockHelp, 4); }), tool('brk', '⛏'), one('jump', '⬆', () => { this.jumpT = 0.2; }), one('pet', '🐾', () => g.tryPet()), one('view', '👁', () => g.toggleView()), map, one('decor', '🛋️', () => g.decor && g.decor.open())];
    if (g.net.active && g.net.friends) ['👋', '❤️', '👍', '🎉'].forEach((e, i) => list.push({ id: 'emo', icon: e, label: t.emo, fn: () => g.emote(i) }));
    list.push(pause);
    if (this.tool !== 'walk') list.unshift(tool('walk', '🚶'));
    return list;
  }
  openRow(at = 0) {
    this.letGo();
    this.row = this.items(); this.at = Math.min(at, this.row.length - 1);
    const box = $('tvRow');
    box.textContent = '';
    for (const it of this.row) { const e = document.createElement('div'), s = document.createElement('small'); e.textContent = it.icon; s.textContent = it.label; e.onclick = () => this.run(it); e.appendChild(s); box.appendChild(e); }
    box.classList.remove('hidden');
    this.mark();
  }
  mark() { [...$('tvRow').children].forEach((e, i) => e.classList.toggle('on', i === this.at)); }
  closeRow() {
    if (this.row) { this.row = null; $('tvRow').classList.add('hidden'); }
    if (this.pick) { this.pick = false; $('hotbar').classList.remove('pick'); }
  }
  rowKey(k, repeat) {
    const n = this.row.length;
    if (k === 'left' || k === 'right') { this.at = (this.at + (k === 'left' ? n - 1 : 1)) % n; this.mark(); }
    else if (!repeat) { if (k === 'ok') this.run(this.row[this.at]); else this.closeRow(); }
  }
  run(it) {
    const at = this.at;
    this.closeRow(); this.keep = false;
    it.fn();
    if (this.keep) this.openRow(at); // turning furniture: press OK again for one more turn
  }
  pickKey(k, repeat) {
    const g = this.game, n = PLACEABLE.length;
    if (k === 'left' || k === 'right') { g.selected = (g.selected + (k === 'left' ? n - 1 : 1)) % n; g.updateHotbar(); $('hotbar').querySelector('.sel')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }
    else if (!repeat) { this.closeRow(); if (k === 'ok') { this.tool = 'put'; g.toast(g.t.rem.putHelp, 4); } }
  }

  // a small reminder in the corner of what the buttons do now
  chip() {
    const g = this.game, t = g.t.rem, on = this.used && !this.tv.pad && g.playing && !this.row && !this.pick;
    const text = !on ? '' : g.riding ? t.chipRide : t[{ walk: 'chipWalk', put: 'chipPut', brk: 'chipBrk' }[this.tool]];
    document.body.classList.toggle('aiming', this.used && this.tool !== 'walk'); // OK builds now, so the action button is hidden
    if ($('tvChip').textContent !== text) $('tvChip').textContent = text;
  }

  // ---------------- cards: shops, lessons, pause, the first screen ----------------
  top() { const open = document.querySelectorAll('.overlay:not(.hidden)'); return open[open.length - 1]; }
  buttons() { const top = this.top(); return top ? [...top.querySelectorAll('button')].filter((b) => !b.disabled && b.offsetParent !== null) : []; }
  // keeps one button marked; when a card redraws itself, the button in the same place stays marked
  focusCard() {
    if (!this.used) return;
    const top = this.top(), old = this.focusOn;
    if (!top) { this.focusOn = null; return; }
    if (old && old.b.isConnected && !old.b.disabled && old.top === top && old.b.offsetParent !== null) { if (document.activeElement !== old.b) old.b.focus({ preventScroll: true }); return; }
    const list = this.buttons(), title = top.querySelector('h2')?.textContent || '';
    if (!list.length) return;
    let b = null;
    if (old && old.top === top) b = list.find((x) => x.dataset.k && x.dataset.k === old.key) || (old.title === title ? list[Math.min(old.i, list.length - 1)] : null);
    this.mark2(b || list.find((x) => x.classList.contains('big')) || list[0]);
  }
  mark2(b) {
    const top = this.top();
    document.querySelector('.tvfocus')?.classList.remove('tvfocus');
    b.classList.add('tvfocus');
    this.focusOn = { b, top, key: b.dataset.k, i: this.buttons().indexOf(b), title: top.querySelector('h2')?.textContent || '' };
    b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' });
  }
  cardKey(k) {
    this.focusCard();
    const cur = this.focusOn && this.focusOn.b;
    if (!cur) return;
    if (k === 'ok') { cur.click(); return; }
    const c = cur.getBoundingClientRect(), dx = k === 'left' ? -1 : k === 'right' ? 1 : 0, dy = k === 'up' ? -1 : k === 'down' ? 1 : 0;
    if (!dx && !dy) return;
    let best = null, bd = Infinity;
    for (const b of this.buttons()) {
      if (b === cur) continue;
      const r = b.getBoundingClientRect();
      // the gap between the edges in the pressed direction, and how far aside the button is
      const ahead = dx ? (dx > 0 ? r.left - c.right : c.left - r.right) : dy > 0 ? r.top - c.bottom : c.top - r.bottom;
      if (ahead < -4) continue;
      const aside = dx ? Math.max(0, r.top - c.bottom, c.top - r.bottom) : Math.max(0, r.left - c.right, c.left - r.right);
      if (dx && aside > 0) continue;
      const mid = dx ? Math.abs(r.top + r.bottom - c.top - c.bottom) / 2 : Math.abs(r.left + r.right - c.left - c.right) / 2;
      const d = Math.max(0, ahead) * 2 + aside * 2 + mid * 0.3;
      if (d < bd) { bd = d; best = b; }
    }
    if (best) this.mark2(best); else if (dy) this.top().scrollBy({ top: dy * 120 });
  }
}
