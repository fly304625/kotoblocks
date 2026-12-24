// TV mode: the game runs on a big screen; a phone is the gamepad (pad.html), or the TV's own remote (remote.js).
// One player on the TV; friends join from their own devices with the usual room code (net.js).
// The gamepad has its own small room, so both connections work side by side.
import { BLOCKS, PLACEABLE } from './blocks.js';
import { blockIcon } from './textures.js';
import { LOCATIONS } from './world.js';
import { cleanOutfit } from './outfit.js';
import { openRoom, probeRelays, newCode, cleanCode, cleanName } from './link.js';
import { Remote } from './remote.js';
import { qrcode } from '../vendor/qrcode.mjs';

const $ = (id) => document.getElementById(id);
const MODE_KEY = 'kb.tv', CODE_KEY = 'kb.tvcode', Q_KEY = 'kb.tvq';
const CODE_LIFE = 24 * 3600 * 1000; // the same code for a day, so the phone comes back without scanning again
// picture height in pixels, fog start and fog end: the game picks a level the TV can keep smooth
const QUALITY = [[400, 22, 50], [540, 30, 64], [720, 38, 84], [900, 45, 110], [1080, 45, 110]];

const num = (v, lim = 1) => (typeof v === 'number' && isFinite(v) ? Math.max(-lim, Math.min(lim, v)) : 0);
const load = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const store = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } };

// a TV opens this mode by itself; any other screen remembers the choice
export function tvWanted() {
  if (location.hash === '#tv') return true;
  if (/^#room-/.test(location.hash)) return false;
  const m = load(MODE_KEY);
  return m ? m === 'on' : /Android TV|Google ?TV|SMART-?TV|SmartTV|HbbTV|Tizen.*TV|Web0S|BRAVIA|AFT[A-Z]|TV Bro/i.test(navigator.userAgent);
}
export function setTvMode(on) { store(MODE_KEY, on ? 'on' : 'off'); }

export class TV {
  constructor(game) {
    this.game = game;
    this.own = { name: game.settings.name, outfit: game.settings.outfit }; // this device's own hero; the phone brings another one
    this.pad = null; // the connected phone: { id, peer, name, seen }
    this.x = this.z = this.lx = this.ly = 0;
    this.sendT = 0; this.beatT = 0; this.lostAt = 0;
    const q = Number(load(Q_KEY) ?? 2);
    this.q = Number.isInteger(q) && QUALITY[q] ? q : 2;
    this.qMax = QUALITY.length - 1;
    this.fpsN = 0; this.fpsT = 0; this.goodT = 0;
    this.remote = new Remote(this);
  }

  start() {
    document.body.classList.add('tv');
    $('menu').classList.add('hidden');
    let saved = null;
    try { saved = JSON.parse(load(CODE_KEY)); } catch { /* a new code then */ }
    if (saved && Date.now() - saved.at < CODE_LIFE && cleanCode(saved.code).length === 5) this.code = cleanCode(saved.code);
    else { this.code = newCode(); store(CODE_KEY, JSON.stringify({ code: this.code, at: Date.now() })); }
    this.url = new URL('pad.html', location.origin + location.pathname).href + '#' + this.code;
    this.drawCode($('tvQr')); this.drawCode($('tvQr2'));
    document.addEventListener('pointerdown', (e) => { if (e.isTrusted) { this.pointer = true; this.gesture(e); this.lobbyStatus(); } });
    document.addEventListener('keydown', (e) => { if (e.isTrusted) this.gesture(e); });
    this.remote.start();
    this.bindLobby();
    this.lobby();
    this.setQuality(this.q);
    this.awake();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.awake(); });
    if (this.game.netAllowed) this.open(); else $('tvStatus').textContent = this.game.t.tvNoNet;
    window.addEventListener('pagehide', () => { try { this.room.leave(); } catch { /* closing anyway */ } });
  }
  // sound and full screen need one real press on this device (the OK button of the TV remote)
  gesture(e) { this.game.audio.ensure(); if (e.target.id !== 'tvExit') this.game.fullscreen(); setTimeout(() => this.soundHint(), 300); }
  awake() { try { navigator.wakeLock?.request('screen').catch(() => {}); } catch { /* not supported */ } }

  // ---------------- the phone ----------------
  open() {
    this.room = openRoom('tv-' + this.code, 'tv-' + this.code, 8);
    this.act = this.room.makeAction('p');
    this.act.onMessage((d, ctx) => { try { this.onMsg(d, ctx.peerId); } catch (e) { console.warn(e); } });
    this.room.onPeerLeave(({ peerId }) => { if (this.pad && this.pad.peer === peerId) this.lost(); });
    this.room.onError((e) => console.warn('tv', e.code, e.message));
    probeRelays().then((n) => { if (!n && !this.pad) $('tvStatus').textContent = this.game.t.tvNoNet; });
  }
  send(msg, peer = this.pad && this.pad.peer) { if (this.act && peer) this.act.send(msg, { target: peer }).catch(() => {}); }
  lost() { this.letGo(); this.pad = null; this.lostAt = performance.now(); this.lobbyStatus(); }

  onMsg(d, peer) {
    if (!d || typeof d !== 'object') return;
    if (d.t === 'hello') { this.hello(d, peer); return; }
    if (!this.pad || this.pad.peer !== peer) { if (!this.pad) this.send({ t: 'who' }, peer); return; } // the TV page was reloaded: ask the phone to introduce itself
    const g = this.game;
    this.pad.seen = performance.now();
    if (d.t === 'bye') this.lost();
    else if (d.t === 'ready') this.sentCard = this.sentState = ''; // now the phone knows us: tell it what is on the screen
    else if (d.t === 'i') { this.x = num(d.x); this.z = num(d.z); this.lx += num(d.lx, 2000); this.ly += num(d.ly, 2000); }
    else if (d.t === 'b') this.button(d.k, !!d.d);
    else if (d.t === 'tap') this.tap(d);
    else if (d.t === 'sel' && g.world && Number.isInteger(d.i) && PLACEABLE[d.i] !== undefined) { g.selected = d.i; g.updateHotbar(); }
  }

  hello(d, peer) {
    if (typeof d.id !== 'string' || !/^[\w-]{8,40}$/.test(d.id)) return;
    if (this.pad && this.pad.id !== d.id) { this.send({ t: 'full' }, peer); return; } // one gamepad at a time
    const g = this.game, name = cleanName(d.name);
    this.pad = { id: d.id, peer, name, seen: performance.now() };
    this.sentState = this.sentCard = '';
    const outfit = cleanOutfit(d.o, g.settings.outfit), changed = name !== g.settings.name || JSON.stringify(outfit) !== JSON.stringify(g.settings.outfit);
    if (changed) {
      g.settings.name = name; g.settings.outfit = outfit;
      if (g.world) { g.buildMe(); g.updateHUD(); }
      if (g.net.active) g.net.sendHello();
    }
    const icons = PLACEABLE.map((b) => blockIcon(g.atlasCanvas, BLOCKS[b].tiles[1]));
    this.send({ t: 'seat', lang: g.settings.lang });
    this.send({ t: 'icons', icons, names: PLACEABLE.map((b) => g.t.blocks[BLOCKS[b].key]) });
    g.audio.chirp();
    this.lobbyStatus();
  }

  button(k, down) {
    const g = this.game;
    if (!down) {
      if (k === 'jump') g.touch.jump = false;
      if (k === 'brk') { g.mouse.left = false; g.breakProgress = 0; }
      if (k === 'put') g.mouse.right = false;
      return;
    }
    if (!g.playing) return;
    if (k === 'jump') { if (g.riding) g.audio.honk(g.riding.kind === 'plane'); else g.touch.jump = true; }
    else if (k === 'brk' && !g.riding) { g.mouse.left = true; g.onLeftDown(); }
    else if (k === 'put' && !g.riding) { g.mouse.right = true; g.tryPlace(); g.actionCooldown = 0.35; }
    else if (k === 'pet') g.tryPet();
    else if (k === 'act') g.toggleRide();
    else if (k === 'view') g.toggleView();
    else if (k === 'map') g.map.toggle();
    else if (k === 'pause') g.pause();
    else if (k === 'decor' && g.decor && !g.riding) g.decor.open();
    else if (k === 'rot') g.decor?.rotate();
    else if (k === 'x') g.decor?.cancel();
    else if (/^e[0-3]$/.test(k)) g.emote(Number(k[1]));
  }
  // let go of everything the phone was holding
  letGo() {
    const g = this.game;
    this.x = this.z = this.lx = this.ly = 0;
    g.touch.mx = g.touch.mz = 0; g.touch.jump = false;
    g.mouse.left = g.mouse.right = false;
  }

  // ---------------- cards on the phone ----------------
  // Whatever card is open on the TV, its buttons are shown on the phone too, so nobody has to aim at the TV.
  card() {
    const open = document.querySelectorAll('.overlay:not(.hidden)'), top = open[open.length - 1];
    if (!top) return null;
    const seen = (e) => !e.closest('[data-tvonly]') && e.offsetParent !== null;
    const btns = [...top.querySelectorAll('button')].filter(seen);
    const label = (b) => { const c = b.cloneNode(true); for (const x of c.querySelectorAll('kbd,i')) x.remove(); return [...c.childNodes].map((n) => n.textContent.trim()).filter(Boolean).join('\n').slice(0, 160); };
    const text = [...top.querySelectorAll('.fine,.room,.pname,.question,.ask,.talkline,.hwans,#confirmText')].filter(seen).map((e) => e.textContent.trim()).filter(Boolean).join('\n').slice(0, 500);
    const h = top.querySelector('h2');
    return { title: h ? h.textContent.trim() : '', text, btns, list: btns.map((b) => [label(b), b.disabled ? 1 : 0, b.classList.contains('big') || b.classList.contains('ok') ? 1 : b.classList.contains('on') ? 2 : 0]) };
  }
  tap(d) {
    const c = this.card();
    if (!c || !Number.isInteger(d.i) || !c.btns[d.i] || c.list[d.i][0] !== d.l || c.btns[d.i].disabled) return; // the card has changed meanwhile
    c.btns[d.i].click();
  }

  tellPhone() {
    const g = this.game, c = g.playing ? null : this.card();
    const card = JSON.stringify(g.playing ? { t: 'ui' } : { t: 'ui', title: c ? c.title : '', text: c ? c.text : '', list: c ? c.list : [] });
    if (card !== this.sentCard) { this.sentCard = card; this.send(JSON.parse(card)); }
    if (!g.world) return;
    const r = g.riding, state = {
      t: 'st', a: g.pillAct ? $('rideBtn').textContent : '', s: g.selected, r: r ? 1 : 0, d: g.decor && g.decor.placing ? 1 : 0,
      f: g.net.active && g.net.friends ? 1 : 0, c: g.mode === 'adventure' ? PLACEABLE.map((b) => g.inventory[b] || 0) : null,
    };
    const j = JSON.stringify(state);
    if (j !== this.sentState) { this.sentState = j; this.send(state); }
  }

  // ---------------- every frame ----------------
  tick(dt, now) {
    const g = this.game;
    this.measure(now);
    if (this.pad && now - this.pad.seen > 1500) this.letGo(); // the phone went quiet: do not keep walking
    if (this.pad && now - this.pad.seen > 6000) this.lost();
    if (g.world && g.playing) {
      if (!this.pad && now - this.lostAt > 3000 && this.lostAt) { this.lostAt = 0; g.pause(); }
      // the look drag is spread over a few frames, so 30 messages a second still turn smoothly
      const k = Math.min(1, dt * 22), x = this.lx * k, y = this.ly * k, p = g.player;
      this.lx -= x; this.ly -= y;
      if (!g.riding && (x || y)) { p.yaw -= x * 0.006; p.pitch = Math.max(-1.55, Math.min(1.55, p.pitch - y * 0.006)); }
      g.touch.mx = this.x; g.touch.mz = this.z;
      this.remote.tick(dt);
    } else { this.remote.tick(dt); this.lx = this.ly = 0; if (this.pad) { g.touch.jump = false; g.mouse.left = g.mouse.right = false; } }
    if (!this.pad) return;
    this.sendT -= dt; this.beatT -= dt;
    if (this.sendT <= 0) { this.sendT = 0.08; this.tellPhone(); }
    if (this.beatT <= 0) { this.beatT = 1; this.send({ t: 'hb' }); }
  }

  setQuality(q) {
    this.q = q; store(Q_KEY, q);
    const g = this.game, [px, near, far] = QUALITY[q];
    g.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, px / Math.max(1, window.innerHeight)));
    g.scene.fog.near = near; g.scene.fog.far = far;
  }
  // watch the frame rate and pick a picture size this screen can keep smooth
  measure(now) {
    if (!this.fpsT || now - this.fpsT > 5000 || document.hidden) { this.fpsT = now; this.fpsN = 0; return; }
    this.fpsN++;
    if (now - this.fpsT < 2000) return;
    const fps = Math.round(this.fpsN * 1000 / (now - this.fpsT));
    this.fpsT = now; this.fpsN = 0;
    if (!this.game.world || !this.game.playing) return;
    $('tvFps').textContent = this.game.t.tvFps(fps, this.q + 1, QUALITY.length); // seen in the pause card
    if (fps < 27 && this.q > 0) { this.qMax = this.q - 1; this.goodT = 0; this.setQuality(this.q - 1); }
    else if (fps >= 50) { if (++this.goodT >= 5 && this.q < this.qMax) { this.goodT = 0; this.setQuality(this.q + 1); } } else this.goodT = 0;
  }

  // ---------------- the first screen ----------------
  drawCode(cv) {
    const qr = qrcode(0, 'M');
    qr.addData(this.url); qr.make();
    const n = qr.getModuleCount(), k = 8, q = 4;
    cv.width = cv.height = (n + 2 * q) * k;
    const c = cv.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
    c.fillStyle = '#000';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) c.fillRect((x + q) * k, (y + q) * k, k, k);
  }
  soundHint() { const a = this.game.audio.ctx; $('tvSound').classList.toggle('hidden', !!a && a.state === 'running'); }

  bindLobby() {
    const g = this.game;
    const add = (box, key, v, fn) => { const b = document.createElement('button'); b.className = 'small'; b.dataset[key] = v; b.onclick = () => { fn(); this.lobbyText(); }; $(box).appendChild(b); };
    for (const l of LOCATIONS) add('tvLocs', 'loc', l, () => $('loc-' + l).click());
    for (const m of ['build', 'adventure']) add('tvModes', 'mode', m, () => { g.chosenMode = m; g.buildMenu(); });
    $('tvPlay').onclick = () => { $('tvLobby').classList.add('hidden'); g.play(false); };
    $('tvFriends').onclick = () => { $('tvLobby').classList.add('hidden'); $('hostBtn').click(); };
    $('tvLang').onclick = () => { $('langBtn').click(); this.lobbyText(); };
    $('tvExit').onclick = () => { setTvMode(false); g.writeSave(); history.replaceState(null, '', location.pathname); location.reload(); };
  }
  lobby() {
    $('tvLobby').classList.remove('hidden');
    this.lobbyText();
    this.soundHint();
  }
  lobbyText() {
    const g = this.game, t = g.t;
    $('tvTitle').textContent = t.tvTitle;
    $('tvSteps').innerHTML = t.tvSteps.map((x) => `<li>${x}</li>`).join('');
    $('tvLink').textContent = this.url.replace(/^https?:\/\//, '');
    $('tvSound').textContent = t.tvSound; $('tvLang').textContent = g.settings.lang === 'uk' ? 'English' : 'Українська'; $('tvExit').textContent = t.tvExit; $('tvMore').textContent = t.tvMore;
    for (const b of $('tvLocs').children) { b.textContent = t.locs[b.dataset.loc][0]; b.classList.toggle('on', b.dataset.loc === g.settings.loc); }
    for (const b of $('tvModes').children) { b.textContent = t[b.dataset.mode]; b.classList.toggle('on', b.dataset.mode === g.chosenMode); }
    $('tvPlay').textContent = g.save ? t.cont : t.play;
    $('tvFriends').textContent = t.tvFriends; $('tvFriendsHint').textContent = t.tvFriendsHint;
    this.lobbyStatus();
  }
  lobbyStatus() {
    const t = this.game.t;
    // a press that moved a pointer instead of the marked button: the browser keeps the arrows for itself
    $('tvStatus').textContent = this.pad ? t.tvReady(this.pad.name) : this.pointer && !this.remote.used ? t.rem.pointer : t.tvNobody;
  }
}
