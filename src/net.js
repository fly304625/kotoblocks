// Playing with friends: peer-to-peer (WebRTC) through Trystero.
// Players find each other with a short room code over public Nostr relays;
// game data then flows directly between browsers. No accounts, no chat.
import * as THREE from 'three';
import { joinRoom } from 'trystero';
import { buildFigure } from './people.js';
import { buildRideMesh } from './rides.js';
import { cleanOutfit } from './outfit.js';
import { makeLabel } from './cats.js';
import { mulberry32 } from './noise.js';
import { SIZE } from './world.js';

const APP_ID = 'kotoblocks.github.io/v1';
// The same list for everyone, so host and guest always meet on the same relays.
// Many relays at once: if a network or a filtering DNS blocks some, the rest still work.
export const RELAYS = [
  'wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net', 'wss://relay.snort.social', 'wss://relay.nostr.net',
  'wss://nostr-pub.wellorder.net', 'wss://nostr.mom', 'wss://relay.nostr.com', 'wss://yabu.me', 'wss://relay.ditto.pub',
];
// When two phones cannot reach each other directly (mobile internet, strict routers), the traffic goes
// through a free public relay server (Open Relay, static auth). It stays encrypted end to end.
const TURN_HOST = 'staticauth.openrelay.metered.ca', TURN_SECRET = 'openrelayprojectsecret';
let turnServers = [];
async function makeTurn() {
  try {
    const user = `${Math.floor(Date.now() / 1000) + 24 * 3600}:kotoblocks`;
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(TURN_SECRET), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
    const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(user)));
    const credential = btoa(String.fromCharCode(...sig));
    turnServers = [{ urls: [`turn:${TURN_HOST}:80`, `turn:${TURN_HOST}:80?transport=tcp`, `turn:${TURN_HOST}:443`, `turns:${TURN_HOST}:443?transport=tcp`], username: user, credential }];
  } catch { turnServers = []; }
}
makeTurn();
setInterval(makeTurn, 6 * 3600 * 1000);

// how many relays answer from this network: for a clear message when something blocks them
export function probeRelays(ms = 6000) {
  return Promise.all(RELAYS.map((url) => new Promise((res) => {
    let ws, done = false;
    const end = (ok) => { if (done) return; done = true; try { ws && ws.close(); } catch { /* ignore */ } res(ok); };
    try { ws = new WebSocket(url); ws.onopen = () => end(true); ws.onerror = () => end(false); } catch { end(false); }
    setTimeout(() => end(false), ms);
  }))).then((a) => a.filter(Boolean).length);
}
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const MAX_PLAYERS = 8;

export function newCode() {
  const a = new Uint32Array(5);
  crypto.getRandomValues(a);
  return [...a].map((v) => ALPHA[v % ALPHA.length]).join('');
}
export const cleanCode = (s) => (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
// Names of other players are the only free text a child sees from strangers, so they are kept short and plain:
// no links, no phone numbers, no rude words (then the player is shown just as a smiley).
const BAD_NAME = /(https?:|www\.|\.(com|net|org|ua|ru|io|me|gg|ly|tv)\b|t\.me|@|хуй|хує|хуе|пизд|бля|єба|еба|ебл|йоб|сука|сучк|fuck|shit|bitch|dick|cunt|porn|sex|секс|nigg|fag)/i;
export const cleanName = (s) => {
  const n = String(s || '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
  if (!n || BAD_NAME.test(n.replace(/[\s._\-*]/g, '')) || BAD_NAME.test(n)) return '🙂';
  return n.replace(/\d{4,}/g, '…').slice(0, 16);
};
const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);

export const EMOTES = ['👋', '❤️', '👍', '🎉'];

let _emoTex = {};
function emoteSprite(e) {
  if (!_emoTex[e]) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(64, 60, 54, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(52, 108); g.lineTo(64, 126); g.lineTo(76, 108); g.fill();
    g.font = '64px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 64, 64);
    _emoTex[e] = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: _emoTex[e], transparent: true, depthWrite: false }));
  s.scale.set(0.9, 0.9, 0.9);
  return s;
}

function hash(s) { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }

class Avatar {
  constructor(scene, name) {
    this.name = name;
    const fig = buildFigure(mulberry32(hash(name)), false);
    Object.assign(this, fig);
    this.label = makeLabel(name);
    this.label.position.set(0, 2.15, 0);
    this.g.add(this.label);
    scene.add(this.g);
    this.scene = scene;
    this.pos = new THREE.Vector3(0, -100, 0);
    this.target = null;
    this.yaw = 0;
    this.walk = 0;
  }
  setRide(code, roll) {
    if (code < 0 || code > 99) code = 0;
    if (code !== this.rideCode) {
      if (this.ride) this.g.remove(this.ride.g);
      this.ride = code ? buildRideMesh(code) : null;
      if (this.ride) { this.ride.g.rotation.y = 0; this.g.add(this.ride.g); }
      this.rideCode = code;
      for (const o of this.g.children) if (o !== this.label && (!this.ride || o !== this.ride.g)) o.visible = !code;
    }
    if (this.ride && this.ride.body) { this.ride.body.rotation.z = roll || 0; this.ride.prop.rotation.z += 0.9; }
    this.label.position.y = code ? 3.0 : 2.15;
  }
  setOutfit(o) {
    const key = JSON.stringify(o);
    if (key === this.outfitKey) return;
    this.outfitKey = key;
    const fig = buildFigure(mulberry32(hash(this.name)), false, o);
    for (const c of [this.label, this.ride && this.ride.g]) if (c) { this.g.remove(c); fig.g.add(c); }
    if (this.rideCode) for (const c of fig.g.children) if (c !== this.label && (!this.ride || c !== this.ride.g)) c.visible = false;
    fig.g.position.copy(this.g.position); fig.g.rotation.copy(this.g.rotation); fig.g.visible = this.g.visible;
    this.scene.remove(this.g);
    Object.assign(this, fig);
    this.scene.add(this.g);
  }
  emote(e) {
    if (this.bubble) this.g.remove(this.bubble.s);
    const s = emoteSprite(e); s.position.set(0, (this.rideCode ? 3.0 : 2.15) + 0.75, 0); this.g.add(s);
    this.bubble = { s, life: 2.6 };
  }
  setName(name) { this.g.remove(this.label); this.label = makeLabel(name); this.label.position.set(0, 2.15, 0); this.g.add(this.label); }
  update(dt) {
    if (this.bubble) { this.bubble.life -= dt; this.bubble.s.material.opacity = Math.min(1, this.bubble.life * 2); if (this.bubble.life <= 0) { this.g.remove(this.bubble.s); this.bubble = null; } }
    if (!this.target) { this.g.visible = false; return; }
    this.g.visible = true;
    const [x, y, z, yaw] = this.target;
    const d = Math.hypot(x - this.pos.x, z - this.pos.z);
    const k = Math.min(1, dt * 10);
    if (d > 8) this.pos.set(x, y, z); else { this.pos.x += (x - this.pos.x) * k; this.pos.y += (y - this.pos.y) * k; this.pos.z += (z - this.pos.z) * k; }
    let dy = yaw - this.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    this.yaw += dy * k;
    const moving = d > 0.03;
    if (moving) this.walk += dt * 9;
    const sw = moving ? Math.sin(this.walk) * 0.6 : 0;
    this.legs[0].rotation.x = sw; this.legs[1].rotation.x = -sw;
    this.arms[0].rotation.x = -sw; this.arms[1].rotation.x = sw;
    this.g.position.copy(this.pos);
    this.g.rotation.y = this.yaw + Math.PI; // the player's yaw looks along -z
  }
  dispose() { this.scene.remove(this.g); }
}

export class Net {
  constructor(game) {
    this.game = game;
    this.room = null;
    this.avatars = new Map();
    this.sendT = 0;
    this.tickT = 0;
    this.blocked = new Set(); // players the host removed: their messages are ignored
    this.locked = false; // the host closed the room to new players
    this.undo = new Map(); // block index -> what was there before a friend changed it (host only)
    this.rate = new Map(); // peerId -> { all, set, t }
  }

  // At most ~40 messages and ~12 block changes a second from one player; the rest is dropped.
  allow(peerId, isSet) {
    const now = performance.now() / 1000;
    let r = this.rate.get(peerId);
    if (!r) { r = { all: 60, set: 30, t: now }; this.rate.set(peerId, r); }
    const dt = Math.min(5, now - r.t); r.t = now;
    r.all = Math.min(60, r.all + dt * 40); r.set = Math.min(30, r.set + dt * 12);
    if (r.all < 1) return false;
    r.all--;
    if (isSet) { if (r.set < 1) return false; r.set--; }
    return true;
  }

  // ---- host controls ----
  players() { return [...this.avatars.entries()].map(([id, a]) => ({ id, name: a.name })); }
  kick(peerId) {
    if (!this.isHost || !this.room) return;
    this.send({ t: 'kick' }, peerId);
    this.send({ t: 'ban', id: peerId });
    this.blocked.add(peerId);
    const a = this.avatars.get(peerId);
    if (a) { a.dispose(); this.avatars.delete(peerId); }
    this.game.updateHUD();
  }
  setLocked(v) { this.locked = !!v; }
  // put back every block that friends changed in this room
  undoFriends() {
    const w = this.game.world;
    if (!this.isHost || !w) return 0;
    let n = 0;
    for (const [i, b] of this.undo) {
      const x = i % SIZE, z = Math.floor(i / SIZE) % SIZE, y = Math.floor(i / (SIZE * SIZE));
      if (w.set(x, y, z, b)) { this.sendSet(x, y, z, b); n++; }
    }
    this.undo.clear();
    return n;
  }
  ownEdit(x, y, z) { if (this.isHost && this.undo.size && this.game.world) this.undo.delete(this.game.world.idx(x, y, z)); }

  get active() { return !!this.room; }
  get friends() { return this.avatars.size; }

  open(code, isHost, limit = MAX_PLAYERS) {
    this.limit = Math.max(2, Math.min(MAX_PLAYERS, limit | 0));
    this.close();
    this.code = code;
    this.isHost = isHost;
    this.hostPeer = null;
    this.welcomed = isHost;
    this.peerTrouble = false;
    this.blocked = new Set(); this.locked = false; this.undo = new Map(); this.rate = new Map();
    this.room = joinRoom({ appId: APP_ID, password: 'kotoblocks-' + code, maxUsers: isHost ? this.limit : MAX_PLAYERS, identity: 'none', relayConfig: { urls: RELAYS, warnOnRelayFailure: false }, turnConfig: turnServers }, 'room-' + code);
    this.act = this.room.makeAction('m');
    this.act.onMessage((d, ctx) => { try { this.onMsg(d, ctx.peerId); } catch (e) { console.warn(e); } });
    this.room.onPeerJoin(({ peerId }) => this.onJoin(peerId));
    this.room.onPeerLeave(({ peerId }) => this.onLeave(peerId));
    this.room.onError((e) => {
      console.warn('net', e.code, e.message);
      if (e.code === 'room-full' && !this.isHost) this.fail('full');
      if (e.code === 'peer-connect-failed' || e.code === 'handshake-failed') { this.peerTrouble = true; if (this.onStage) this.onStage('found'); }
    });
  }

  host(code, limit) { this.open(code, true, limit); }

  join(code, onFail, onStage) {
    this.onFail = onFail; this.onStage = onStage;
    this.open(code, false);
    clearTimeout(this.joinTimer);
    this.relaysUp = null;
    probeRelays().then((n) => { this.relaysUp = n; if (this.onStage && this.room && !this.welcomed) this.onStage('relays', n); });
    this.joinTimer = setTimeout(() => {
      if (this.welcomed) return;
      this.fail(navigator.onLine === false ? 'offline' : this.relaysUp === 0 ? 'blocked' : this.peerTrouble ? 'nat' : 'notfound');
    }, 40000);
  }

  fail(reason) {
    clearTimeout(this.joinTimer);
    const cb = this.onFail;
    this.onStage = null;
    this.close();
    if (cb) cb(reason);
  }

  close() {
    clearTimeout(this.joinTimer);
    if (this.room) { try { this.room.leave(); } catch { /* ignore */ } }
    this.room = null;
    for (const a of this.avatars.values()) a.dispose();
    this.avatars.clear();
  }

  sendHello(peerId) { const g = this.game; this.send({ t: 'hello', name: cleanName(g.settings.name), o: g.settings.outfit }, peerId); }

  send(msg, target) { if (this.room) this.act.send(msg, target ? { target } : undefined).catch(() => {}); }

  onJoin(peerId) {
    const g = this.game;
    if (this.blocked.has(peerId)) return;
    if (this.isHost && this.locked) { this.send({ t: 'locked' }, peerId); return; }
    if (this.isHost && this.avatars.size + 1 >= this.limit) { this.send({ t: 'full' }, peerId); return; }
    this.sendHello(peerId);
    if (this.isHost && g.world) {
      this.send({ t: 'welcome', loc: g.world.loc, seed: g.world.seed, mode: g.mode, time: g.time, edits: [...g.world.edits] }, peerId);
      g.toast(g.t.friendJoined, 3);
    }
  }

  onLeave(peerId) {
    const a = this.avatars.get(peerId);
    if (a) { a.dispose(); this.avatars.delete(peerId); this.game.updateHUD(); }
    if (!this.isHost && peerId === this.hostPeer) {
      this.close();
      this.game.onRoomClosed();
    }
  }

  avatar(peerId, name) {
    let a = this.avatars.get(peerId);
    if (!a) { a = new Avatar(this.game.scene, cleanName(name)); this.avatars.set(peerId, a); this.game.updateHUD(); }
    return a;
  }

  onMsg(d, peerId) {
    if (!d || typeof d !== 'object' || this.blocked.has(peerId)) return;
    if (!this.allow(peerId, d.t === 'set')) return;
    const g = this.game;
    const fromHost = !this.isHost && peerId === this.hostPeer;
    switch (d.t) {
      case 'full': if (!this.isHost && !this.welcomed) this.fail('full'); break;
      case 'locked': if (!this.isHost && !this.welcomed) this.fail('locked'); break;
      case 'kick': if (fromHost) { const cb = g.onKicked && (() => g.onKicked()); this.close(); if (cb) cb(); } break;
      case 'ban': if (fromHost && typeof d.id === 'string') { this.blocked.add(d.id); const a = this.avatars.get(d.id); if (a) { a.dispose(); this.avatars.delete(d.id); g.updateHUD(); } } break;
      case 'hello': { this.game.stickers?.add('friend'); const a = this.avatar(peerId, d.name); a.name = cleanName(d.name); a.setName(a.name); if (d.o) a.setOutfit(cleanOutfit(d.o)); break; }
      case 'welcome':
        if (this.isHost || this.welcomed) return;
        this.welcomed = true;
        this.hostPeer = peerId;
        clearTimeout(this.joinTimer);
        g.startGuestWorld({
          loc: ['city', 'island', 'snow'].includes(d.loc) ? d.loc : 'city', seed: num(d.seed) | 0,
          mode: d.mode === 'adventure' ? 'adventure' : 'build', time: num(d.time) % 1,
          edits: Array.isArray(d.edits) ? d.edits.slice(0, 3e6).filter((e) => Array.isArray(e) && e.length === 2).map(([i, b]) => [num(i) | 0, num(b) | 0]) : [],
        });
        break;
      case 'p': if (g.world) { const a = this.avatar(peerId, '…'); a.target = [num(d.x), num(d.y), num(d.z), num(d.yaw)]; a.setRide(num(d.r) | 0, num(d.rr)); } break;
      case 'emo': { const e = EMOTES[num(d.e) | 0]; const a = this.avatars.get(peerId); if (e && a && g.world) { a.emote(e); g.toast(`${a.name}: ${e}`, 2.5); g.audio.chirp(); } break; }
      case 'fw': if (g.world) g.launchFirework(num(d.x), num(d.y), num(d.z), false); break;
      case 'set': if (g.world && this.welcomed && this.avatars.has(peerId)) {
        const x = num(d.x) | 0, y = num(d.y) | 0, z = num(d.z) | 0, w = g.world;
        if (!w.inside(x, y, z)) break;
        if (this.isHost) { const i = w.idx(x, y, z); if (!this.undo.has(i)) this.undo.set(i, w.data[i]); }
        w.set(x, y, z, num(d.b) & 63); g.flashBlock?.(x, y, z);
      } break;
      case 'tick':
        if (this.isHost || peerId !== this.hostPeer || !g.world) return;
        g.time = num(d.time) % 1;
        if (Array.isArray(d.cars) && g.traffic) g.traffic.applySnapshot(d.cars.map(num));
        if (Array.isArray(d.ppl) && g.crowd) g.crowd.applySnapshot(d.ppl.map(num));
        break;
    }
  }

  sendSet(x, y, z, b) { this.send({ t: 'set', x, y, z, b }); }

  update(dt) {
    if (!this.room) return;
    const g = this.game;
    for (const a of this.avatars.values()) a.update(dt);
    if (!g.world || !this.welcomed) return;
    this.sendT -= dt;
    if (this.sendT <= 0 && this.avatars.size) {
      this.sendT = 0.1;
      const p = g.player.pos;
      const ride = g.riding;
      this.send({ t: 'p', x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), yaw: +g.player.yaw.toFixed(2), r: ride ? ride.code : 0, rr: ride && ride.kind === 'plane' ? +ride.roll.toFixed(2) : 0 });
    }
    this.tickT -= dt;
    if (this.isHost && this.tickT <= 0 && this.avatars.size) {
      this.tickT = this.avatars.size > 3 ? 0.3 : 0.2;
      this.send({ t: 'tick', time: g.time, cars: g.traffic ? g.traffic.snapshot() : null, ppl: g.crowd ? g.crowd.snapshot() : null });
    }
  }

  agents() { return [...this.avatars.values()].filter((a) => a.target); }
}
