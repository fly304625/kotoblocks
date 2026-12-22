// Kotoblocks: main game. Original code, MIT licence.
import * as THREE from 'three';
import { B, BLOCKS, PLACEABLE, DROPS, SPECIAL } from './blocks.js';
import { Fireworks } from './fireworks.js';
import { World, moveBox, inWater, G, LOCATIONS } from './world.js';
import { Net, newCode, cleanCode, EMOTES, probeRelays, RELAYS } from './net.js';
import { Traffic } from './vehicles.js';
import { Crowd, Villagers } from './people.js';
import { Friends } from './friends.js';
import { Life } from './life.js';
import { Decor } from './decor.js';
import { makeAtlasCanvas, makeEmissiveCanvas, makeAtlasTexture, tileUV, blockIcon } from './textures.js';
import { Cat, CAT_DEFS, Parrot } from './cats.js';
import { Gloom } from './glooms.js';
import { Audio } from './audio.js';
import { GameMap } from './map.js';
import { Wardrobe } from './wardrobe.js';
import { Home } from './home.js';
import { PetPlay } from './play.js';
import { Treasures } from './treasure.js';
import { Stickers } from './stickers.js';
import { saveBackupFile, readBackupFile, applyBackup } from './backup.js';
import { festiveSeason, Snowfall, Gifts } from './festive.js';
import { randomOutfit, cleanOutfit } from './outfit.js';
import { buildFigure } from './people.js';
import { Campus } from './campus.js';
import { Rides, PLANE } from './rides.js';
import { STRINGS } from './i18n.js';
import { TV, tvWanted, setTvMode } from './tv.js';

const overlapsPlayer = (p, x, y, z) => p.x + 0.3 > x && p.x - 0.3 < x + 1 && p.z + 0.3 > z && p.z - 0.3 < z + 1 && p.y + 1.75 > y && p.y < y + 1;
const saveKey = (loc) => `kotoblocks.save.${loc}.${loc === "city" ? "v4" : loc === "metro" ? "v1" : "v3"}`; // bumped when the world generator changes
const SETTINGS_KEY = 'kotoblocks.settings.v1';
const DAY_LENGTH = 480; // seconds for a full day + night
const MAX_HP = 10;

const $ = (id) => document.getElementById(id);

class Game {
  constructor() {
    this.audio = new Audio();
    const navLang = (navigator.languages || [navigator.language || 'en']).some((l) => /^(uk|ru|be)\b/i.test(l)) ? 'uk' : 'en';
    this.settings = Object.assign({ name: '', lang: navLang, sound: true, loc: 'city', maxPlayers: 4, hwGate: false }, readJSON(SETTINGS_KEY));
    this.settings.outfit = cleanOutfit(this.settings.outfit, randomOutfit());
    if (!LOCATIONS.includes(this.settings.loc)) this.settings.loc = 'city';
    this.audio.muted = !this.settings.sound;
    this.saves = {};
    for (const l of LOCATIONS) this.saves[l] = readJSON(saveKey(l));
    this.net = new Net(this);
    this.netAllowed = !window.KB_NO_NET && typeof RTCPeerConnection !== 'undefined';
    this.keys = new Set();
    this.mouse = { left: false, right: false };
    this.playing = false;
    this.selected = 0;
    this.breakProgress = 0;
    this.breakTarget = null;
    this.actionCooldown = 0;
    this.glooms = [];
    this.spawnTimer = 0;
    this.msgTimer = 0;
    this.touch = { mx: 0, mz: 0, jump: false, brk: false, place: false };
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    this.tv = !window.KB_NO_NET && tvWanted() ? new TV(this) : null; // big screen, a phone is the gamepad
    if (this.tv) this.isTouch = true; // the same help texts and auto-jump as on a touch screen
    this.noLock = this.isTouch;
    this.hadLock = false;

    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: !this.tv });
    } catch (e) {
      // no 3D support: show the menu with a friendly note instead of a blank card
      console.warn(e);
      this.noGL = true;
      this.buildMenu();
      return;
    }
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    $('game').appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 400);
    this.scene.add(this.camera);
    this.scene.fog = new THREE.Fog(0x8fd3ff, 45, 110);

    this.hemi = new THREE.HemisphereLight(0xdff2ff, 0x6b5a40, 1.4);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff3d6, 1.8);
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.atlasCanvas = makeAtlasCanvas();
    const atlas = makeAtlasTexture(this.atlasCanvas);
    this.materials = {
      opaque: new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true, emissive: 0xffffff, emissiveMap: makeAtlasTexture(makeEmissiveCanvas()), emissiveIntensity: 0 }),
      trans: new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    };
    this.makeSky();
    this.makeHighlight();
    this.makeHand();

    this.map = new GameMap(this);
    this.wardrobe = new Wardrobe(this);
    this.stickers = new Stickers(this);
    this.life = new Life(this);
    this.specialBlocks = SPECIAL;
    this.actionProviders = [
      () => (this.decor && this.decor.placing ? this.decor.action() : null),
      () => { const r = this.rides && this.rides.nearest(this.player.pos, 2.2); return r ? [r.kind === 'plane' ? this.t.ridePlane : this.t.rideCar, () => this.enterRide(r)] : null; },
      () => (this.treasures ? this.treasures.action() : null),
      () => (this.gifts ? this.gifts.action() : null),
      () => this.doorAction(),
      () => (this.campus ? this.campus.action() : null),
      () => { const f = this.findNear([B.FIREWORK], 2.4); return f ? [this.t.fireworkGo, () => this.launchFirework(f.x + 0.5, f.y + 1, f.z + 0.5, true)] : null; },
      () => (this.petPlay ? this.petPlay.action() : null),
      () => (this.world ? this.life.action() : null),
      () => (this.friends ? this.friends.action() : null),
      () => (this.decor ? this.decor.action() : null),
      () => (this.home && this.home.nearBed(this.player.pos) ? [this.t.sleep, () => this.sleep()] : null),
    ];
    this.setupInstall();
    this.keepSaves();
    this.bindInput();
    this.buildMenu();
    window.addEventListener('resize', () => this.onResize());
    this.last = performance.now();
    this.tv?.start();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  get t() { return STRINGS[this.settings.lang]; }
  get save() { return this.saves[this.settings.loc] || null; }

  // ---------------- world lifecycle ----------------
  startWorld(fresh, guest) {
    if (this.world) this.disposeWorld();
    const loc = guest ? guest.loc : this.settings.loc;
    const sv = guest || fresh ? null : this.saves[loc];
    const seed = guest ? guest.seed : sv ? sv.seed : Math.floor(Math.random() * 1e9);
    this.mode = guest ? guest.mode : this.chosenMode || (sv && sv.mode) || 'build';
    this.guest = !!guest;
    this.world = new World(seed, guest ? guest.edits : sv ? sv.edits : [], loc);
    this.world.buildAll(this.scene, this.materials);
    this.spawn = this.world.findSpawn();
    this.home = this.world.homeInfo ? new Home(this.scene, this.world.homeInfo) : null;
    if (this.home) for (const id of this.life.furniture()) this.home.addExtra(id);
    if (sv && Array.isArray(sv.bed) && sv.bed.every(Number.isFinite)) this.spawn = new THREE.Vector3(...sv.bed);
    const urban = this.world.urban;
    this.traffic = urban ? new Traffic(this.scene, this.world, seed) : null;
    this.crowd = urban ? new Crowd(this.scene, this.world, seed) : null;
    this.villagers = !urban ? new Villagers(this.scene, this.world, seed) : null;
    this.makeOutskirts(loc);
    this.rides = new Rides(this.scene, this.world);
    this.riding = null;
    this.player = {
      pos: sv ? new THREE.Vector3(sv.player.x, sv.player.y, sv.player.z) : this.spawn.clone(),
      vel: new THREE.Vector3(), yaw: sv ? sv.player.yaw : this.world.spawnYaw, pitch: sv ? sv.player.pitch : -0.1,
      hp: sv ? sv.player.hp : MAX_HP, onGround: false, dead: false, hurtTimer: 0, regen: 0, minVy: 0,
    };
    this.inventory = sv ? sv.inventory || {} : {};
    this.bedSet = !!(sv && sv.bed);
    this.time = guest ? guest.time : sv ? sv.time : 0.02;
    this.stars = sv ? sv.stars || 0 : 0;
    this.wasNight = this.isNight();
    this.cats = [...CAT_DEFS, { id: 'koko', parrot: true }].map((d, i) => {
      const c = d.parrot ? new Parrot(this.t.names.koko, this.scene, i) : new Cat(d, this.t.names[d.id], this.scene, i);
      const a = i * 2.1;
      c.pos.set(this.player.pos.x + Math.cos(a) * 2, 0, this.player.pos.z + Math.sin(a) * 2);
      c.pos.y = this.world.groundNear(c.pos.x, this.player.pos.y, c.pos.z);
      return c;
    });
    this.map.build(this.world);
    this.petPlay = new PetPlay(this);
    this.treasures = new Treasures(this, sv && sv.chests);
    const season = festiveSeason();
    this.snowfall = loc === 'snow' || season ? new Snowfall(this.scene) : null;
    this.friends = new Friends(this, (this.crowd || this.villagers).people, sv && sv.npc);
    this.life.setupWorld();
    this.campus = this.world.campus ? new Campus(this) : null;
    this.decor = new Decor(this, sv && sv.decor);
    this.gifts = season && this.world.homeInfo ? new Gifts(this, sv && sv.gifts) : null;
    this.buildMe();
    this.stickers.visit(loc);
    this.saveTimer = 0;
    this.updateHotbar();
    this.updateHUD();
    this.toast(this.t.hello(this.settings.name || '🙂'));
  }

  disposeWorld() {
    for (const ms of this.world.meshes.values()) for (const m of ms) { this.scene.remove(m); m.geometry.dispose(); }
    for (const c of this.cats) this.scene.remove(c.root);
    for (const g of this.glooms) g.dispose();
    this.glooms = [];
    this.traffic?.dispose();
    if (this.riding) this.exitRide(true);
    this.rides?.dispose();
    this.petPlay?.dispose(); this.petPlay = null;
    this.treasures?.dispose(); this.treasures = null;
    this.gifts?.dispose(); this.gifts = null;
    this.snowfall?.dispose(); this.snowfall = null;
    this.home?.dispose(); this.home = null;
    if (this.me) { this.scene.remove(this.me.g); this.me = null; }
    this.friends?.dispose(); this.friends = null;
    this.life.disposeWorld();
    this.campus?.dispose(); this.campus = null;
    this.decor?.dispose(); this.decor = null;
    this.crowd?.dispose();
    this.villagers?.dispose(); this.villagers = null;
    this.scene.remove(this.outskirts);
    this.world = null;
  }

  writeSave() {
    if (!this.world || this.guest || this.restoring) return;
    const p = this.player;
    const loc = this.world.loc;
    const save = this.saves[loc] = {
      kind: loc, seed: this.world.seed, mode: this.mode, edits: [...this.world.edits],
      player: { x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw, pitch: p.pitch, hp: p.hp },
      inventory: this.inventory, time: this.time, stars: this.stars, bed: this.bedSet ? this.spawn.toArray() : undefined, chests: this.treasures ? [...this.treasures.opened] : [], gifts: this.gifts ? this.gifts.toSave() : undefined, npc: this.friends ? this.friends.toSave() : undefined, decor: this.decor ? this.decor.toSave() : undefined,
    };
    try { localStorage.setItem(saveKey(loc), JSON.stringify(save)); } catch (e) { console.warn('save failed', e); this.saveFailed(); }
  }

  // ---------------- scene extras ----------------
  makeOutskirts(loc) {
    // land, sea or snow around the world so its edge doesn't look empty
    const m = new THREE.MeshLambertMaterial({ color: { city: 0x74c862, metro: 0x74c862, island: 0x3f8fd8, snow: 0xf2f6fb }[loc] });
    const Y = { city: G + 0.99, metro: G + 0.99, island: 12.9, snow: 36 }[loc];
    const SIZE = this.world.size;
    const grp = new THREE.Group();
    const E = 500;
    const add = (w, d, x, z) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.position.set(x, Y, z); grp.add(p); };
    add(SIZE + 2 * E, E, SIZE / 2, -E / 2); add(SIZE + 2 * E, E, SIZE / 2, SIZE + E / 2);
    add(E, SIZE, -E / 2, SIZE / 2); add(E, SIZE, SIZE + E / 2, SIZE / 2);
    this.outskirts = grp;
    this.scene.add(grp);
  }

  makeSky() {
    const disc = (inner, outer, size) => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, inner); grad.addColorStop(0.35, inner); grad.addColorStop(0.45, outer); grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), fog: false, depthWrite: false, transparent: true }));
      s.scale.set(size, size, 1);
      return s;
    };
    this.sunSprite = disc('#fffbe0', 'rgba(255,220,120,0.4)', 50);
    this.moonSprite = disc('#eef2ff', 'rgba(180,200,255,0.3)', 30);
    this.scene.add(this.sunSprite, this.moonSprite);
    const pts = [];
    for (let i = 0; i < 600; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 + 0.05, Math.random() - 0.5).normalize().multiplyScalar(300);
      pts.push(v.x, v.y, v.z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.starPoints = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true }));
    this.scene.add(this.starPoints);
  }

  makeHighlight() {
    const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004));
    this.highlight = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }));
    this.highlight.visible = false;
    this.scene.add(this.highlight);
  }

  makeHand() {
    this.hand = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), this.materials.opaque);
    this.hand.position.set(0.45, -0.38, -0.75);
    this.hand.rotation.set(0.2, 0.7, 0);
    const n = this.hand.geometry.attributes.position.count;
    this.hand.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n * 3).fill(1), 3));
    this.camera.add(this.hand);
    this.handBob = 0;
  }

  setHandBlock(b) {
    const def = BLOCKS[b];
    const uv = this.hand.geometry.attributes.uv;
    const sides = [1, 1, 0, 2, 1, 1]; // +x -x +y -y +z -z
    for (let f = 0; f < 6; f++) {
      const [u0, v0, u1, v1] = tileUV(def.tiles[sides[f]]);
      const base = [[0, 1], [1, 1], [0, 0], [1, 0]];
      for (let i = 0; i < 4; i++) uv.setXY(f * 4 + i, u0 + base[i][0] * (u1 - u0), v0 + base[i][1] * (v1 - v0));
    }
    uv.needsUpdate = true;
    this.hand.material = def.transparent ? this.materials.trans : this.materials.opaque;
  }

  // ---------------- input ----------------
  bindInput() {
    const canvas = this.renderer.domElement;
    document.addEventListener('keydown', (e) => {
      if (this.talking) { if (this.uiKey) this.uiKey(e.code); else this.friends?.key(e.code); e.preventDefault(); return; }
      if (!this.playing) return;
      this.keys.add(e.code);
      if (e.code.startsWith('Digit')) {
        const n = e.code === 'Digit0' ? 9 : Number(e.code.slice(5)) - 1;
        if (n < PLACEABLE.length) { this.selected = n; this.updateHotbar(); }
      }
      if (e.code === 'KeyE') this.tryPet();
      if (e.code === 'KeyM') this.map.toggle();
      if (e.code === 'KeyV') this.toggleView();
      if (e.code === 'KeyF') this.toggleRide();
      if (e.code === 'KeyR' && this.decor) { if (this.decor.placing) this.decor.rotate(); else if (!this.riding) this.decor.open(); }
      if (e.code === 'KeyX' && this.decor) this.decor.cancel();
      const emo = ['KeyG', 'KeyH', 'KeyJ', 'KeyK'].indexOf(e.code);
      if (emo >= 0) this.emote(emo);
      if (e.code === 'Space' && this.riding) this.audio.honk(this.riding.kind === 'plane');
      if (e.code === 'Space') e.preventDefault();
    });
    document.addEventListener('keyup', (e) => this.keys.delete(e.code));
    canvas.addEventListener('mousedown', (e) => {
      if (!this.playing) return;
      if (document.pointerLockElement !== canvas && !this.noLock) { this.lock(); return; }
      if (this.noLock && e.pointerType === 'touch') return;
      this.drag = { x: e.clientX, y: e.clientY, moved: 0, button: e.button };
      if (e.button === 0 && !this.noLock) { this.mouse.left = true; this.onLeftDown(); }
      if (e.button === 2) { this.mouse.right = true; this.actionCooldown = 0; this.tryPlace(); this.actionCooldown = 0.3; }
    });
    document.addEventListener('mouseup', (e) => {
      if (this.noLock && this.drag && this.drag.button === 0 && this.drag.moved < 6 && this.playing) { this.onLeftDown(); if (this.mode === 'adventure') { this.mouse.left = true; setTimeout(() => (this.mouse.left = false), 50); } }
      this.drag = null;
      if (e.button === 0) { this.mouse.left = false; this.breakProgress = 0; }
      if (e.button === 2) this.mouse.right = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('mousemove', (e) => {
      if (!this.playing) return;
      if (document.pointerLockElement !== canvas) {
        if (!this.noLock || !this.drag) return;
        this.drag.moved += Math.abs(e.movementX) + Math.abs(e.movementY);
        if (this.drag.moved < 6) return;
      }
      this.player.yaw -= e.movementX * 0.0024;
      this.player.pitch = Math.max(-1.55, Math.min(1.55, this.player.pitch - e.movementY * 0.0024));
    });
    document.addEventListener('wheel', (e) => {
      if (!this.playing) return;
      this.selected = (this.selected + (e.deltaY > 0 ? 1 : -1) + PLACEABLE.length) % PLACEABLE.length;
      this.updateHotbar();
    }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement === canvas) { this.hadLock = true; this.softTry = false; }
      else if (this.playing && this.hadLock) { this.hadLock = false; this.pause(); }
    });
    document.addEventListener('pointerlockerror', () => { if (this.softTry) { this.softTry = false; return; } this.noLock = true; this.toast(this.t.dragHint, 4); });
    document.addEventListener('keydown', (e) => { if (e.code === 'Escape' && this.playing && this.noLock) this.pause(); });
    $('hotbar').addEventListener('click', (e) => {
      const slot = e.target.closest('.slot'); if (!slot) return;
      this.selected = Number(slot.dataset.i); this.updateHotbar();
    });
    this.bindTouch();
    window.addEventListener('beforeunload', () => this.writeSave());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.writeSave(); });
  }

  fullscreen() {
    const el = document.documentElement;
    if (document.fullscreenElement || !el.requestFullscreen) return;
    el.requestFullscreen({ navigationUI: 'hide' }).then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch { /* ignore */ } }).catch(() => {});
  }

  // a card over the game (talks, jobs): the world waits, the mouse is free
  openUI(keyFn) {
    this.talking = true; this.uiKey = keyFn || null;
    this.playing = false; this.hadLock = false; this.keys.clear();
    this.mouse.left = this.mouse.right = false;
    if (document.pointerLockElement) document.exitPointerLock();
  }
  closeUI(esc) {
    this.talking = false; this.uiKey = null;
    this.playing = true;
    if (esc) { this.pause(); return; }
    this.softLock();
    this.updateRideButton();
  }

  // try to take the mouse back after a talk; if the browser says no, a click on the game does it
  softLock() {
    if (this.noLock) return;
    this.softTry = true;
    try { const p = this.renderer.domElement.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* the next click locks */ }
  }

  lock() {
    if (this.noLock) return;
    const c = this.renderer.domElement;
    try { const p = c.requestPointerLock(); if (p && p.catch) p.catch(() => { this.noLock = true; }); } catch { this.noLock = true; }
  }

  bindTouch() {
    document.body.classList.toggle('touch', this.isTouch && !this.tv);
    const stick = $('stick'), knob = $('knob');
    let stickId = null, cx = 0, cy = 0;
    stick.addEventListener('pointerdown', (e) => {
      stickId = e.pointerId; stick.setPointerCapture(e.pointerId);
      const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2;
      move(e);
    });
    const move = (e) => {
      if (e.pointerId !== stickId) return;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const max = stick.clientWidth / 2, l = Math.hypot(dx, dy);
      if (l > max) { dx *= max / l; dy *= max / l; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.touch.mx = dx / max; this.touch.mz = dy / max;
    };
    stick.addEventListener('pointermove', move);
    const end = (e) => { if (e.pointerId !== stickId) return; stickId = null; knob.style.transform = ''; this.touch.mx = this.touch.mz = 0; };
    stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);

    // look: drag anywhere on the canvas
    const canvas = this.renderer.domElement;
    let lookId = null, lx = 0, ly = 0;
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch' || lookId !== null) return;
      lookId = e.pointerId; lx = e.clientX; ly = e.clientY;
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== lookId || !this.playing) return;
      this.player.yaw -= (e.clientX - lx) * 0.006;
      this.player.pitch = Math.max(-1.55, Math.min(1.55, this.player.pitch - (e.clientY - ly) * 0.006));
      lx = e.clientX; ly = e.clientY;
    });
    const lend = (e) => { if (e.pointerId === lookId) lookId = null; };
    canvas.addEventListener('pointerup', lend); canvas.addEventListener('pointercancel', lend);

    const hold = (id, on, off) => {
      const el = $(id);
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('down'); this.audio.ensure(); on(); });
      const up = () => { el.classList.remove('down'); off && off(); };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    };
    hold('btnJump', () => { if (this.riding) this.audio.honk(this.riding.kind === 'plane'); else this.touch.jump = true; }, () => (this.touch.jump = false));
    hold('btnView', () => this.toggleView());
    hold('btnDecor', () => { if (this.decor && !this.riding) this.decor.open(); });
    hold('decoRot', () => this.decor?.rotate());
    hold('decoX', () => this.decor?.cancel());
    $('rideBtn').addEventListener('pointerdown', (e) => e.stopPropagation());
    $('rideBtn').addEventListener('click', (e) => { e.stopPropagation(); this.audio.ensure(); this.toggleRide(); });
    hold('btnBreak', () => { this.mouse.left = true; this.onLeftDown(); }, () => { this.mouse.left = false; this.breakProgress = 0; });
    hold('btnPlace', () => { this.mouse.right = true; this.tryPlace(); this.actionCooldown = 0.35; }, () => (this.mouse.right = false));
    hold('btnPet', () => this.tryPet());
    hold('btnPause', () => { if (this.playing) this.pause(); });
    document.addEventListener('gesturestart', (e) => e.preventDefault());
  }

  askConfirm(text) {
    return new Promise((resolve) => {
      $('confirmText').textContent = text;
      $('confirmYes').textContent = this.t.yes;
      $('confirmNo').textContent = this.t.no;
      $('confirm').classList.remove('hidden');
      const done = (v) => { $('confirm').classList.add('hidden'); resolve(v); };
      $('confirmYes').onclick = () => done(true);
      $('confirmNo').onclick = () => done(false);
    });
  }

  // ---------------- menus ----------------
  buildMenu() {
    const t = this.t;
    document.documentElement.lang = this.settings.lang === 'uk' ? 'uk' : 'en';
    document.title = t.title;
    $('title').textContent = t.title;
    $('subtitle').textContent = t.subtitle;
    $('askName').textContent = t.askName;
    $('nameInput').placeholder = t.namePh;
    $('nameInput').value = this.settings.name;
    $('modeLabel').textContent = t.mode;
    $('modeBuild').querySelector('b').textContent = t.build;
    $('modeBuild').querySelector('span').textContent = t.buildHint;
    $('modeAdv').querySelector('b').textContent = t.adventure;
    $('modeAdv').querySelector('span').textContent = t.adventureHint;
    const mode = this.chosenMode || (this.save && this.save.mode) || 'build';
    this.chosenMode = mode;
    $('modeBuild').classList.toggle('on', mode === 'build');
    $('modeAdv').classList.toggle('on', mode === 'adventure');
    $('playBtn').textContent = this.save ? t.cont : t.play;
    $('newBtn').textContent = t.newWorld;
    $('newBtn').style.display = this.save ? '' : 'none';
    $('langBtn').textContent = this.settings.lang === 'uk' ? 'English' : 'Українська';
    $('fsBtn').textContent = document.fullscreenElement ? t.fsOff : t.fsOn;
    $('soundBtn').textContent = `${t.sound}: ${this.settings.sound ? '🔊' : '🔇'}`;
    $('privacy').textContent = t.privacy;
    $('privacyLink').textContent = t.privacyLink;
    $('privacyLink').href = window.KB_NO_NET ? 'https://fly304625.github.io/kotoblocks/privacy.html' : 'privacy.html';
    if (this.noGL) { $('privacy').textContent = t.noGL; $('privacy').classList.add('warn'); $('playBtn').disabled = true; $('hostBtn').disabled = true; $('joinBtn').disabled = true; }
    $('pausedTitle').textContent = t.paused;
    $('resumeBtn').textContent = t.resume;
    $('menuBtn').textContent = t.menu;
    $('heroBtn').textContent = t.hero;
    $('installBtn').textContent = t.install;
    $('installBtn').classList.toggle('hidden', !this.canInstall());
    $('iosTitle').textContent = this.isIOS ? t.iosTitle : t.androidTitle;
    $('iosSteps').innerHTML = (this.isIOS ? t.iosSteps : t.androidSteps).map((x) => `<li>${x}</li>`).join('');
    $('iosOk').textContent = t.iosOk;
    $('heroBtn2').textContent = t.hero;
    $('backupTitle').textContent = t.backupTitle; $('backupHint').textContent = t.backupHint;
    $('backupSave').textContent = t.backupSave; $('backupLoad').textContent = t.backupLoad;
    $('parentTitle').textContent = t.parentTitle; $('parentHint').textContent = t.parentHint;
    $('hwGateBtn').textContent = this.settings.hwGate ? t.hwGateOn : t.hwGateOff;
    $('stickersBtn').textContent = $('stickersBtn2').textContent = t.stickersBtn;
    $('controlsTitle').textContent = t.controls;
    $('controlsList').innerHTML = (this.isTouch ? t.ctlTouch : t.ctl).map(([k, v]) => `<li><kbd>${k}</kbd> ${v}</li>`).join('');
    $('controlsList2').innerHTML = $('controlsList').innerHTML;
    $('controlsTitle2').textContent = t.controls;
    $('locLabel').textContent = t.location;
    for (const l of LOCATIONS) {
      const el = $('loc-' + l);
      el.querySelector('b').textContent = t.locs[l][0];
      el.querySelector('span').textContent = t.locs[l][1];
      el.classList.toggle('on', l === this.settings.loc);
    }
    $('friendsTitle').textContent = t.friends;
    $('friendsHint').textContent = this.netAllowed ? t.friendsHint : t.friendsOnlyWeb;
    $('netBox').style.display = this.netAllowed ? '' : 'none';
    $('hostBtn').textContent = t.host;
    $('howTitle').textContent = t.howTitle;
    $('howList').innerHTML = t.how.map((x) => `<li>${x}</li>`).join('');
    $('maxLabel').textContent = t.maxPlayers;
    $('maxHint').textContent = this.settings.maxPlayers > 4 ? t.maxHint : '';
    $('maxSel').querySelectorAll('button').forEach((b) => b.classList.toggle('on', +b.dataset.n === this.settings.maxPlayers));
    $('joinBtn').textContent = t.join;
    $('codeInput').placeholder = t.codePh;
    $('roomPause').textContent = this.net.active && this.net.isHost ? t.roomCode(this.net.code) : '';
    $('shareBtn2').classList.toggle('hidden', !(this.net.active && this.net.isHost));
    $('shareBtn2').textContent = $('inviteBtn').textContent = t.share;
    $('togetherBtn').innerHTML = `<b>${t.together}</b><span>${t.togetherSub}</span>`;
    $('tvBtn').innerHTML = `<b>${t.tvBtn}</b><span>${t.tvBtnSub}</span>`;
    $('tvBtn').classList.toggle('hidden', !this.netAllowed);
    $('inviteTitle').textContent = t.inviteTitle(cleanCode($('codeInput').value));
    $('inviteJoin').textContent = t.join;

    if (!this.menuBound) {
      for (const l of LOCATIONS) $('loc-' + l).onclick = () => {
        this.settings.loc = l; this.saveSettings();
        this.chosenMode = (this.save && this.save.mode) || 'build';
        this.buildMenu();
      };
      const m = location.hash.match(/^#room-([A-Za-z0-9]{5})$/);
      if (m) { $('codeInput').value = m[1].toUpperCase(); $('friendsBox').open = true; $('inviteBanner').classList.remove('hidden'); }
      if (document.documentElement.requestFullscreen) $('fsBtn').classList.add('can');
      $('fsBtn').onclick = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else this.fullscreen(); };
      document.addEventListener('fullscreenchange', () => this.buildMenu());
      $('maxSel').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; this.settings.maxPlayers = +b.dataset.n; this.saveSettings(); this.buildMenu(); };
      $('codeInput').addEventListener('input', (e) => { e.target.value = cleanCode(e.target.value); });
      const host = (together) => {
        const code = newCode();
        if (together) this.chosenMode = 'build';
        this.play(false);
        if (together && this.mode !== 'build') { this.mode = 'build'; this.updateHotbar(); }
        this.net.host(code, this.settings.maxPlayers);
        this.updateHUD();
        this.toast(this.t.tellCode(code), 8);
        probeRelays().then((n) => { if (n === 0 && this.net.active) this.toast(this.t.netFail.blocked, 12); });
      };
      $('tvBtn').onclick = () => { setTvMode(true); location.hash = '#tv'; location.reload(); };
      $('hostBtn').onclick = () => host(false);
      $('togetherBtn').onclick = () => host(true);
      $('inviteBtn').onclick = () => this.shareRoom();
      $('shareBtn2').onclick = () => this.shareRoom();
      $('lockBtn').onclick = () => { this.net.setLocked(!this.net.locked); this.buildHostBox(); };
      $('undoBtn').onclick = async () => {
        if (!this.net.undo.size) { this.toast(this.t.undoNone, 3); return; }
        if (!(await this.askConfirm(this.t.undoConfirm))) return;
        const n = this.net.undoFriends(); this.writeSave(); this.toast(this.t.undoDone(n), 4); this.buildHostBox();
      };
      $('inviteJoin').onclick = () => { $('inviteBanner').classList.add('hidden'); history.replaceState(null, '', location.pathname + location.search); $('friendsBox').open = true; $('joinBtn').click(); };
      document.querySelectorAll('#emoBar button').forEach((b, i) => { b.onclick = (e) => { e.stopPropagation(); this.emote(i); }; b.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true }); });
      $('joinBtn').onclick = () => {
        const code = cleanCode($('codeInput').value);
        if (code.length !== 5) { $('netStatus').textContent = this.t.codeBad; return; }
        this.audio.ensure();
        $('joinBtn').disabled = true;
        // a live status: seconds, how many relay servers answer, and whether the friend was found
        const st = { sec: 0, relays: null, found: false };
        const show = () => { $('netStatus').textContent = `${st.found ? this.t.netFound : this.t.connecting} ${st.sec} ${this.t.sec}` + (st.relays !== null ? ` · ${this.t.netRelays(st.relays, RELAYS.length)}` : ''); };
        show();
        clearInterval(this.joinTick);
        this.joinTick = setInterval(() => { st.sec++; show(); }, 1000);
        this.net.join(code, (reason) => {
          clearInterval(this.joinTick);
          $('joinBtn').disabled = false;
          $('netStatus').textContent = (this.t.netFail[reason] || this.t.netFail.notfound) + ' ' + this.t.netRetry;
        }, (stage, n) => { if (stage === 'relays') st.relays = n; if (stage === 'found') st.found = true; show(); });
      };
      this.menuBound = true;
      $('nameInput').addEventListener('input', (e) => { this.settings.name = e.target.value.slice(0, 20); this.saveSettings(); });
      $('modeBuild').onclick = () => { this.chosenMode = 'build'; this.buildMenu(); };
      $('modeAdv').onclick = () => { this.chosenMode = 'adventure'; this.buildMenu(); };
      $('langBtn').onclick = () => { this.settings.lang = this.settings.lang === 'uk' ? 'en' : 'uk'; this.saveSettings(); this.friends?.relabel(); this.life.relabel(); this.buildMenu(); };
      $('soundBtn').onclick = () => { this.settings.sound = !this.settings.sound; this.audio.muted = !this.settings.sound; this.saveSettings(); this.buildMenu(); };
      $('playBtn').onclick = () => this.play(false);
      // grown-ups: homework before play. Turning it on is free, turning it off asks a grown-up sum
      $('hwGateBtn').onclick = () => {
        if (!this.settings.hwGate) { this.settings.hwGate = true; this.saveSettings(); $('parentStatus').textContent = this.t.hwGateSaved; this.buildMenu(); return; }
        const a = 12 + Math.floor(Math.random() * 30), b = 3 + Math.floor(Math.random() * 6);
        this.parentAns = a * b;
        $('parentQ').textContent = this.t.parentQ(a, b); $('parentA').value = ''; $('parentCheck').classList.remove('hidden'); $('parentA').focus();
      };
      const parentOk = () => {
        if (Number($('parentA').value) === this.parentAns) { this.settings.hwGate = false; this.saveSettings(); $('parentStatus').textContent = this.t.hwGateOffDone; }
        else $('parentStatus').textContent = this.t.parentWrong;
        $('parentCheck').classList.add('hidden'); this.buildMenu();
      };
      $('parentOk').onclick = parentOk;
      $('parentA').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') parentOk(); });
      $('installBtn').onclick = async () => {
        if (this.installEvent) { this.installEvent.prompt(); const r = await this.installEvent.userChoice.catch(() => null); if (r && r.outcome === 'accepted') this.installEvent = null; this.buildMenu(); }
        else { $('menu').classList.add('hidden'); $('iosTip').classList.remove('hidden'); }
      };
      $('iosOk').onclick = () => { $('iosTip').classList.add('hidden'); $('menu').classList.remove('hidden'); };
      $('heroBtn').onclick = () => { $('menu').classList.add('hidden'); this.wardrobe.open(() => $('menu').classList.remove('hidden')); };
      $('backupSave').onclick = async () => {
        if (this.world && !this.guest) this.writeSave();
        const r = await saveBackupFile(this.isTouch);
        $('backupStatus').textContent = r === 'cancel' ? '' : this.t.backupSaved;
      };
      $('backupLoad').onclick = () => { $('backupFile').value = ''; $('backupFile').click(); };
      $('backupFile').onchange = async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        let b;
        try { b = await readBackupFile(f); } catch (err) { $('backupStatus').textContent = this.t.backupBad; return; }
        if (!(await this.askConfirm(this.t.backupConfirm(b.date)))) return;
        this.net.close();
        this.restoring = true;
        applyBackup(b.entries);
        location.reload();
      };
      $('stickersBtn').onclick = () => { $('menu').classList.add('hidden'); this.stickers.open(() => $('menu').classList.remove('hidden')); };
      $('stickersBtn2').onclick = () => { $('pause').classList.add('hidden'); this.stickers.open(() => $('pause').classList.remove('hidden')); };
      $('heroBtn2').onclick = () => { $('pause').classList.add('hidden'); this.wardrobe.open(() => { $('pause').classList.remove('hidden'); this.buildMe(); this.net.sendHello(); }); };
      $('newBtn').onclick = async () => { if (await this.askConfirm(this.t.confirmNew)) this.play(true); };
      $('resumeBtn').onclick = () => this.resume();
      $('menuBtn').onclick = () => { this.writeSave(); this.net.close(); if (this.guest) { this.disposeWorld(); } $('pause').classList.add('hidden'); this.playing = false; this.showMenu(); };
    }
  }

  // the Install button: Chrome/Edge/Android give us a prompt; on iPhone/iPad Safari we show how to add it by hand
  get installed() { return matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true; }
  get isIOS() { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  get isAndroid() { return /Android/i.test(navigator.userAgent); }
  canInstall() { return !this.installed && !window.KB_NO_NET && (!!this.installEvent || this.isIOS || this.isAndroid); }

  setupInstall() {
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); this.installEvent = e; this.buildMenu(); });
    window.addEventListener('appinstalled', () => { this.installEvent = null; this.buildMenu(); this.toast(this.t.installed, 4); });
    if ('serviceWorker' in navigator && !window.KB_NO_NET && (location.protocol === 'https:' || location.hostname === 'localhost'))
      navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.tv ? { ...this.settings, ...this.tv.own } : this.settings)); } catch (e) { this.saveFailed(); } }

  // The browser refused to save (storage full or blocked): tell the player once a minute, so progress is not lost silently.
  saveFailed() {
    const now = Date.now();
    if (this.saveWarnAt && now - this.saveWarnAt < 60000) return;
    this.saveWarnAt = now;
    this.toast(this.t.saveFail, 8);
  }

  // Ask the browser to keep the saves (Safari and Chrome may otherwise clear the data of sites not opened for a while).
  keepSaves() { try { navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {}); } catch (e) { /* not supported */ } }

  // the host's room panel in the pause menu: players with a Remove button, closing the room, undoing friends' blocks
  buildHostBox() {
    const show = this.net.active && this.net.isHost;
    $('hostBox').classList.toggle('hidden', !show);
    if (!show) return;
    const t = this.t, box = $('roomPlayers');
    box.textContent = '';
    const list = this.net.players();
    const head = document.createElement('p'); head.className = 'fine'; head.textContent = list.length ? t.playersTitle : t.playersNone; box.appendChild(head);
    for (const { id, name } of list) {
      const row = document.createElement('div'); row.className = 'row';
      const n = document.createElement('span'); n.className = 'pname'; n.textContent = name;
      const b = document.createElement('button'); b.className = 'small'; b.textContent = t.kickBtn;
      b.onclick = async () => { if (await this.askConfirm(t.kickConfirm(name))) { this.net.kick(id); this.toast(t.kickDone(name), 3); } $('pause').classList.remove('hidden'); this.buildHostBox(); };
      row.append(n, b); box.appendChild(row);
    }
    $('lockBtn').textContent = this.net.locked ? t.lockOff : t.lockOn;
    $('undoBtn').textContent = t.undoBtn;
  }

  showMenu() { this.map.toggle(false); this.buildMenu(); $('hud').classList.add('hidden'); if (this.tv) this.tv.lobby(); else $('menu').classList.remove('hidden'); }

  play(fresh) {
    this.audio.ensure();
    if (fresh || !this.world || this.guest || this.world.loc !== this.settings.loc) this.startWorld(fresh);
    else { this.mode = this.chosenMode; this.updateHotbar(); }
    this.enterGame();
  }

  // a friend's world arrived: play in it (nothing is saved on this device)
  startGuestWorld(data) {
    this.startWorld(true, data);
    clearInterval(this.joinTick);
    $('joinBtn').disabled = false;
    $('netStatus').textContent = '';
    this.enterGame();
    this.toast(this.t.joined, 4);
  }

  // the host removed this player from the room
  onKicked() {
    this.toast(this.t.kicked, 5);
    setTimeout(() => { this.playing = false; $('pause').classList.add('hidden'); this.disposeWorld(); this.showMenu(); }, 2500);
    this.updateHUD();
  }

  onRoomClosed() {
    this.toast(this.t.roomClosed, 4);
    if (this.guest) setTimeout(() => { this.playing = false; $('pause').classList.add('hidden'); this.disposeWorld(); this.showMenu(); }, 2500);
    this.updateHUD();
  }

  setBlock(x, y, z, b) {
    if (this.world.set(x, y, z, b)) { this.net.ownEdit(x, y, z); this.net.sendSet(x, y, z, b); }
  }

  enterGame() {
    if (this.isTouch && !this.tv) this.fullscreen();
    for (const c of this.cats) c.setName(this.t.names[c.id]);
    $('menu').classList.add('hidden');
    $('hud').classList.remove('hidden');
    this.playing = true;
    this.lock();
    this.updateHUD();
    if (this.life.hw.needed()) this.life.hw.start(true); // a grown-up asked for homework before play
    else if (!this.life.hw.doneToday && !this.guest) setTimeout(() => { if (this.world && !this.talking) this.toast(this.t.hwReminder, 6); }, 4000);
  }

  pause() {
    this.map.toggle(false);
    this.decor?.cancel();
    this.playing = false;
    this.keys.clear();
    this.mouse.left = this.mouse.right = false;
    this.writeSave();
    this.buildHostBox();
    $('pause').classList.remove('hidden');
  }

  resume() {
    $('pause').classList.add('hidden');
    this.playing = true;
    this.lock();
  }

  onResize() {
    this.tv?.setQuality(this.tv.q);
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  // ---------------- HUD ----------------
  updateHotbar() {
    const bar = $('hotbar');
    if (!this.icons) this.icons = PLACEABLE.map((b) => blockIcon(this.atlasCanvas, BLOCKS[b].tiles[1]));
    bar.innerHTML = PLACEABLE.map((b, i) => {
      const count = this.mode === 'adventure' ? (this.inventory[b] || 0) : '';
      const empty = this.mode === 'adventure' && !count ? ' empty' : '';
      return `<div class="slot${i === this.selected ? ' sel' : ''}${empty}" data-i="${i}"><img src="${this.icons[i]}" alt=""><i>${count}</i></div>`;
    }).join('');
    const b = PLACEABLE[this.selected];
    $('blockName').textContent = this.t.blocks[BLOCKS[b].key];
    this.setHandBlock(b);
  }

  updateHUD() {
    if (!this.player) return;
    this.stickers.check();
    const hosting = this.net.active && this.net.isHost;
    $('invite').classList.toggle('hidden', !(hosting && !this.net.friends));
    if (hosting) $('inviteCode').textContent = this.t.waitingFriend(this.net.code);
    $('emoBar').classList.toggle('hidden', !(this.net.active && this.net.friends));
    const hp = Math.max(0, Math.ceil(this.player.hp));
    $('hearts').innerHTML = this.mode === 'adventure' ? Array.from({ length: MAX_HP }, (_, i) => `<span class="${i < hp ? 'full' : ''}">♥</span>`).join('') : '';
    $('clock').textContent = this.isNight() ? '🌙' : '☀️';
    $('stars').textContent = (this.mode === 'adventure' || this.stars ? `⭐ ${this.stars}` : '') + (this.life.coins ? `  🪙 ${this.life.coins}` : '') + (this.treasures ? `  🎁 ${this.treasures.found}/${this.treasures.total}` : '');
    $('roomInfo').textContent = this.net.active ? (this.net.isHost ? this.t.roomCode(this.net.code) + ' · ' : '') + this.t.friendsCount(this.net.friends) + (this.net.isHost ? ` / ${this.net.limit - 1}` : '') : '';
    $('playerName').textContent = this.settings.name;
  }

  toast(text, secs = 3) {
    $('toast').textContent = text;
    $('toast').classList.add('show');
    this.msgTimer = secs;
  }

  // ---------------- actions ----------------
  eye() { return new THREE.Vector3(this.player.pos.x, this.player.pos.y + 1.6, this.player.pos.z); }
  lookDir() {
    const p = this.player;
    return new THREE.Vector3(-Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch));
  }

  gloomInSight() {
    const o = this.eye(), d = this.lookDir();
    let best = null, bestT = 3.5;
    for (const g of this.glooms) {
      if (g.dead || g.leaving) continue;
      const c = g.pos.clone(); c.y += 0.4;
      const oc = c.sub(o);
      const tca = oc.dot(d);
      if (tca < 0) continue;
      const d2 = oc.lengthSq() - tca * tca;
      if (d2 < 0.5 * 0.5 && tca < bestT) { bestT = tca; best = g; }
    }
    return best;
  }

  onLeftDown() {
    const g = this.gloomInSight();
    if (g) {
      g.hurt(1, this.player.pos, this);
      this.audio.hit();
      return;
    }
    if (this.mode === 'build') { this.tryBreak(); this.actionCooldown = 0.3; }
  }

  tryBreak() {
    const hit = this.world.raycast(this.eye(), this.lookDir());
    if (!hit) return;
    this.setBlock(hit.x, hit.y, hit.z, B.AIR);
    this.audio.breakBlock();
    if (this.mode === 'adventure') {
      const drop = DROPS[hit.block] ?? hit.block;
      this.inventory[drop] = (this.inventory[drop] || 0) + 1;
      this.updateHotbar();
    }
  }

  tryPlace() {
    const hit = this.world.raycast(this.eye(), this.lookDir());
    if (!hit) return;
    const b = PLACEABLE[this.selected];
    if (this.mode === 'adventure' && !(this.inventory[b] > 0)) return;
    const x = hit.x + hit.normal[0], y = hit.y + hit.normal[1], z = hit.z + hit.normal[2];
    if (!this.world.inside(x, y, z)) return;
    const cur = this.world.get(x, y, z);
    if (cur !== B.AIR && cur !== B.WATER) return;
    // don't place inside the player or a cat
    const overlaps = (p, hw, h) => x + 1 > p.x - hw && x < p.x + hw && z + 1 > p.z - hw && z < p.z + hw && y + 1 > p.y && y < p.y + h;
    if (overlaps(this.player.pos, 0.3, 1.75)) return;
    if (this.cats.some((c) => overlaps(c.pos, 0.25, 0.6))) return;
    if (this.crowd && this.crowd.people.some((c) => overlaps(c.pos, 0.25, 1.7))) return;
    if (this.traffic && this.traffic.vehicles.some((v) => overlaps(v.pos, v.half, v.height))) return;
    if (this.net.agents().some((a) => overlaps(a.pos, 0.3, 1.75))) return;
    this.setBlock(x, y, z, b);
    this.audio.place();
    this.handBob = 1;
    this.stickers.placedBlock();
    if (this.mode === 'adventure') { this.inventory[b]--; this.updateHotbar(); }
  }

  nearestCat(maxDist) {
    let best = null, bd = maxDist;
    for (const c of this.cats) { const d = c.kind === 'parrot' ? Math.hypot(c.pos.x - this.player.pos.x, c.pos.z - this.player.pos.z) : c.pos.distanceTo(this.player.pos); if (d < bd) { bd = d; best = c; } }
    return best;
  }

  // ---------------- doors and fireworks ----------------
  findNear(kinds, maxD) {
    const p = this.player.pos, w = this.world;
    let best = null, bd = maxD;
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) for (let dy = -1; dy <= 2; dy++) {
      const x = Math.floor(p.x) + dx, y = Math.floor(p.y) + dy, z = Math.floor(p.z) + dz;
      if (!kinds.includes(w.get(x, y, z))) continue;
      const d = Math.hypot(x + 0.5 - p.x, z + 0.5 - p.z);
      if (d < bd) { bd = d; best = { x, y, z }; }
    }
    return best;
  }

  doorAction() {
    const d = this.findNear([B.DOOR, B.DOOR_OPEN], 2.2);
    if (!d) return null;
    const open = this.world.get(d.x, d.y, d.z) === B.DOOR_OPEN;
    return [open ? this.t.doorClose : this.t.doorOpen, () => this.toggleDoor(d, open)];
  }

  toggleDoor(d, open) {
    const w = this.world, from = open ? B.DOOR_OPEN : B.DOOR, to = open ? B.DOOR : B.DOOR_OPEN;
    // the whole door: neighbours above/below and side by side
    const seen = new Set(), stack = [[d.x, d.y, d.z]];
    while (stack.length && seen.size < 12) {
      const [x, y, z] = stack.pop(), k = `${x},${y},${z}`;
      if (seen.has(k) || w.get(x, y, z) !== from) continue;
      seen.add(k);
      if (open && overlapsPlayer(this.player.pos, x, y, z)) continue;
      this.setBlock(x, y, z, to);
      for (const [a, b, c] of [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) stack.push([x + a, y + b, z + c]);
    }
    this.audio.place();
    this.stickers.add('door');
  }

  launchFirework(x, y, z, share) {
    if (!this.fireworks) this.fireworks = new Fireworks(this.scene, this.audio);
    this.fireworks.launch(x, y, z);
    if (share) this.net.send({ t: 'fw', x: +x.toFixed(1), y: +y.toFixed(1), z: +z.toFixed(1) });
    if (share && this.stickers) this.stickers.add('fireworks');
  }

  // ---------------- building together ----------------
  shareRoom() {
    if (!this.net.active) return;
    const url = location.origin + location.pathname + '#room-' + this.net.code;
    const t = this.t;
    if (navigator.share) { navigator.share({ title: t.title || 'Kotoblocks', text: t.shareText(this.net.code), url }).catch(() => {}); return; }
    const done = () => this.toast(t.linkCopied, 5);
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, () => this.toast(url, 8)); else this.toast(url, 8);
  }

  emote(i) {
    if (!this.net.active || !this.net.friends || !EMOTES[i]) return;
    const now = performance.now();
    if (now - (this.emoT || 0) < 900) return;
    this.emoT = now;
    this.net.send({ t: 'emo', e: i });
    this.toast(this.t.youSent(EMOTES[i]), 1.5);
    this.audio.chirp();
  }

  // a friend's new block glows for a moment so you can see what they build
  flashBlock(x, y, z) {
    if (!this.flashGeo) this.flashGeo = new THREE.BoxGeometry(1.06, 1.06, 1.06);
    const m = new THREE.Mesh(this.flashGeo, new THREE.MeshBasicMaterial({ color: '#b98cff', transparent: true, opacity: 0.55, depthWrite: false }));
    m.position.set(x + 0.5, y + 0.5, z + 0.5);
    this.scene.add(m);
    (this.flashes ||= []).push({ m, life: 1 });
  }

  // ---------------- sleeping in the home ----------------
  sleep() {
    if (this.sleeping) return;
    this.sleeping = true;
    const fade = $('sleepFade');
    fade.classList.add('on');
    const night = this.isNight();
    setTimeout(() => {
      if (!this.world) { this.sleeping = false; fade.classList.remove('on'); return; }
      const p = this.player;
      if (night && !this.guest) { this.time = 0.02; this.wasNight = false; for (const g of this.glooms) g.leaving = true; this.life.newDay(); }
      p.hp = MAX_HP; p.dead = false;
      this.spawn = this.home.wake.clone(); this.bedSet = true; this.stickers.add('sleep');
      p.pos.copy(this.home.wake); p.vel.set(0, 0, 0); p.yaw = Math.PI; p.pitch = -0.15;
      // the pets were sleeping in their beds too
      this.cats.forEach((c, i) => { const s = this.home.petSpots[Math.min(i, this.home.petSpots.length - 1)]; c.pos.set(s.x, c.kind === 'parrot' ? s.y + 1.5 : s.y - 0.1, s.z); if (c.vel) c.vel.set(0, 0, 0); });
      this.writeSave();
      this.updateHUD();
      this.toast(night && !this.guest ? this.t.sleptNight : this.t.sleptDay, 5);
      fade.classList.remove('on');
      setTimeout(() => { this.sleeping = false; }, 1200);
    }, 1400);
  }

  // ---------------- the hero seen from behind ----------------
  buildMe() {
    if (this.me) this.scene.remove(this.me.g);
    if (!this.world) { this.me = null; return; }
    this.me = buildFigure(Math.random, false, this.settings.outfit);
    this.me.walk = 0;
    this.me.g.visible = false;
    this.scene.add(this.me.g);
  }

  toggleView() {
    if (!this.playing) return;
    this.thirdPerson = !this.thirdPerson;
    this.camDist3 = 0;
  }

  updateMe(dt) {
    const me = this.me; if (!me) return;
    const p = this.player;
    me.g.visible = !!this.thirdPerson && !this.riding;
    if (!me.g.visible) return;
    me.g.position.copy(p.pos);
    me.g.rotation.y = p.yaw + Math.PI;
    const sp = Math.hypot(p.vel.x, p.vel.z);
    me.walk += dt * sp * 2.2;
    const sw = sp > 0.3 ? Math.sin(me.walk) * 0.6 : 0;
    me.legs[0].rotation.x = sw; me.legs[1].rotation.x = -sw;
    me.arms[0].rotation.x = -sw + (this.mouse.left ? -1.2 : 0); me.arms[1].rotation.x = sw;
  }

  thirdPersonCamera(dt) {
    const eye = this.eye(), d = this.lookDir();
    const want = 3.6;
    let dist = want;
    for (let s = 0.5; s <= want; s += 0.25) {
      const q = eye.clone().addScaledVector(d, -s); q.y += 0.35 * s / want;
      if (this.world.solidAt(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z))) { dist = Math.max(0.3, s - 0.4); break; }
    }
    this.camDist3 = this.camDist3 ? this.camDist3 + (dist - this.camDist3) * Math.min(1, dt * (dist < this.camDist3 ? 15 : 3)) : dist;
    const cam = eye.addScaledVector(d, -this.camDist3); cam.y += 0.35 * this.camDist3 / want;
    this.camera.position.copy(cam);
    this.camera.rotation.set(this.player.pitch, this.player.yaw, 0, 'YXZ');
  }

  // ---------------- cars and the plane ----------------
  // F key / the big pink button: do whatever makes sense here (ride, sleep, feed, play...)
  toggleRide() {
    if (!this.playing) return;
    this.updateRideButton();
    if (this.pillAct) this.pillAct();
  }

  enterRide(r) {
    this.riding = r; r.driver = true;
    this.stickers.add(r.kind === 'plane' ? 'plane' : 'car');
    this.player.riding = true;
    this.player.vel.set(0, 0, 0);
    this.camYaw = r.h; this.camDist = 0;
    document.body.classList.add('riding');
    this.toast(r.kind === 'plane' ? (this.isTouch ? this.t.planeHelpTouch : this.t.planeHelp) : (this.isTouch ? this.t.carHelpTouch : this.t.carHelp), 6);
  }

  exitRide(silent) {
    const r = this.riding; if (!r) return;
    if (r.kind === 'plane') this.rides.land(r);
    r.v = 0; r.driver = false;
    this.riding = null; this.player.riding = false;
    if (!silent) {
      this.player.pos.copy(this.rides.exitSpot(r));
      this.player.yaw = r.h + Math.PI; this.player.pitch = -0.1;
    }
    this.player.vel.set(0, 0, 0);
    document.body.classList.remove('riding');
  }

  updateRide(dt) {
    const r = this.riding, k = this.keys;
    const thr = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - this.touch.mz;
    const steer = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) + this.touch.mx;
    const fast = k.has('ShiftLeft') || k.has('ShiftRight');
    this.rides.drive(r, dt, { thr: Math.max(-1, Math.min(1, thr)), steer: Math.max(-1, Math.min(1, steer)), fast }, this);
    this.player.pos.set(r.pos.x, r.pos.y, r.pos.z);
    this.player.vel.set(0, 0, 0);
    this.player.yaw = r.h + Math.PI;
    this.player.minVy = 0;
  }

  chaseCamera(dt) {
    const r = this.riding;
    let d = r.h - this.camYaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.camYaw += d * Math.min(1, dt * 3);
    const plane = r.kind === 'plane';
    const want = plane ? 11 : 7.5, up = plane ? 3.6 : 3.2;
    const target = new THREE.Vector3(r.pos.x, r.pos.y + (plane ? 1.6 : 1.3), r.pos.z);
    const back = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    // pull the camera in when a wall is in the way
    let dist = want;
    for (let s = 1; s <= want; s += 0.5) {
      const q = target.clone().addScaledVector(back, s); q.y += up * s / want;
      if (this.world.solidAt(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z))) { dist = Math.max(1.5, s - 0.8); break; }
    }
    this.camDist = this.camDist ? this.camDist + (dist - this.camDist) * Math.min(1, dt * (dist < this.camDist ? 12 : 2)) : dist;
    const cam = target.clone().addScaledVector(back, this.camDist); cam.y += up * this.camDist / want;
    this.camera.position.copy(cam);
    this.camera.lookAt(target.x, target.y + 0.6, target.z);
  }

  // things you can do nearby; the first one that fits is shown on the button
  findAction() {
    const t = this.t, p = this.player;
    if (this.riding) return [t.rideExit, () => this.exitRide()];
    if (!this.world || p.dead || this.sleeping) return null;
    for (const provider of this.actionProviders) { const a = provider(); if (a) return a; }
    return null;
  }

  updateRideButton() {
    const btn = $('rideBtn');
    const a = this.findAction();
    this.pillAct = a ? a[1] : null;
    let label = a ? a[0] : '';
    if (label && !this.isTouch) label += ' (F)';
    if (btn.textContent !== label) btn.textContent = label;
    btn.classList.toggle('hidden', !label);
  }

  tryPet() {
    const c = this.nearestCat(2.6);
    if (!c) return;
    if (c.pet(this)) {
      this.stickers.pet(c.index);
      this.player.hp = Math.min(MAX_HP, this.player.hp + 2);
      this.toast(this.t.petted(c.name, c.kind));
      this.updateHUD();
    }
  }

  hurtPlayer(n, from) {
    const p = this.player;
    if (p.dead || this.mode !== 'adventure') return;
    p.hp -= n;
    p.hurtTimer = 0.4;
    p.regen = 0;
    if (from) {
      const push = new THREE.Vector3().subVectors(p.pos, from).setY(0).normalize().multiplyScalar(7);
      p.vel.x = push.x; p.vel.z = push.z; p.vel.y = 5;
    }
    this.audio.ouch();
    $('flash').classList.add('on');
    setTimeout(() => $('flash').classList.remove('on'), 150);
    if (p.hp <= 0) {
      p.dead = true;
      this.toast(this.t.ouch, 3);
      setTimeout(() => {
        p.pos.copy(this.spawn); p.vel.set(0, 0, 0); p.hp = MAX_HP; p.dead = false;
        for (const g of this.glooms) g.leaving = true;
        this.updateHUD();
      }, 2000);
    }
    this.updateHUD();
  }

  onGloomDefeated(g) {
    this.audio.poof();
    setTimeout(() => this.audio.star(), 200);
    this.stars++;
    this.stickers.add('gloom');
    this.burst(g.pos);
    this.updateHUD();
  }

  burst(pos) {
    const n = 14, pts = [], vels = [];
    for (let i = 0; i < n; i++) { pts.push(pos.x, pos.y + 0.4, pos.z); vels.push(new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 4, (Math.random() - 0.5) * 4)); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffe36e, size: 0.18 }));
    this.scene.add(m);
    (this.bursts ||= []).push({ m, vels, life: 1 });
  }

  // ---------------- day / night ----------------
  sunHeight() { return Math.sin(this.time * Math.PI * 2); }
  isNight() { return this.sunHeight() < -0.05; }

  updateSky() {
    const h = this.sunHeight();
    const day = new THREE.Color(0x8fd3ff), dusk = new THREE.Color(0xffb38a), night = new THREE.Color(0x141b38);
    let sky;
    if (h > 0.2) sky = day;
    else if (h > -0.05) sky = dusk.clone().lerp(day, (h + 0.05) / 0.25);
    else sky = night.clone().lerp(dusk, Math.max(0, (h + 0.3) / 0.25));
    this.scene.background = sky;
    this.scene.fog.color.copy(sky);
    const light = Math.max(0, Math.min(1, (h + 0.15) / 0.4));
    this.hemi.intensity = 0.45 + light * 0.95;
    this.hemi.color.setHex(light > 0.5 ? 0xdff2ff : 0x9fb0ff);
    this.sun.intensity = light * 1.8;
    this.materials.opaque.emissiveIntensity = (1 - light) * 0.95;
    const a = this.time * Math.PI * 2;
    const dir = new THREE.Vector3(Math.cos(a), Math.sin(a), 0.35).normalize();
    const p = this.player.pos;
    this.sun.position.copy(p).addScaledVector(dir, 50);
    this.sun.target.position.copy(p);
    this.sunSprite.position.copy(p).addScaledVector(dir, 250);
    this.moonSprite.position.copy(p).addScaledVector(dir, -250);
    this.starPoints.position.copy(p);
    this.starPoints.material.opacity = Math.max(0, Math.min(1, -h * 3));
    this.starPoints.visible = h < 0.1;
  }

  // ---------------- main loop ----------------
  frame() {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.tv?.tick(dt, now);
    this.hand.visible = !!this.world && !this.riding && !this.thirdPerson;
    if (this.world && this.playing) this.update(dt);
    if (this.world) {
      this.updateSky();
      const p = this.player;
      this.updateMe(dt);
      if (this.riding) this.chaseCamera(dt);
      else if (this.thirdPerson) this.thirdPersonCamera(dt);
      else {
        this.camera.position.set(p.pos.x, p.pos.y + 1.6, p.pos.z);
        this.camera.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
      }
      $('underwater').classList.toggle('on', this.world.get(Math.floor(p.pos.x), Math.floor(p.pos.y + 1.6), Math.floor(p.pos.z)) === B.WATER);
    } else {
      // menu background: slowly turning view of a demo island
      this.scene.background = new THREE.Color(0x8fd3ff);
    }
    this.renderer.render(this.scene, this.camera);
  }

  update(dt) {
    const p = this.player;
    // time of day
    this.time = (this.time + dt / DAY_LENGTH) % 1;
    const night = this.isNight();
    if (night !== this.wasNight) {
      this.wasNight = night;
      if (this.mode === 'adventure') this.toast(night ? this.t.night : this.t.day, 4);
      if (!night) { for (const g of this.glooms) g.leaving = true; if (!this.guest) this.life.newDay(); }
      this.updateHUD();
    }

    // movement
    if (this.riding) this.updateRide(dt);
    else if (!p.dead) {
      const forward = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) - this.touch.mz;
      const strafe = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) + this.touch.mx;
      const jump = this.keys.has('Space') || this.touch.jump;
      const runTouch = Math.hypot(this.touch.mx, this.touch.mz) > 0.95;
      const water = inWater(this.world, p.pos);
      const W = this.world, fx = Math.floor(p.pos.x), fz = Math.floor(p.pos.z);
      const under = W.get(fx, Math.floor(p.pos.y - 0.05), fz);
      const inLift = W.get(fx, Math.floor(p.pos.y + 0.1), fz) === B.LIFT || W.get(fx, Math.floor(p.pos.y + 1), fz) === B.LIFT;
      const onSlide = under === B.SLIDE && p.onGround;
      let speed = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || runTouch ? 6.5 : 4.3;
      if (onSlide) speed = 10;
      if (water) speed *= 0.6;
      const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
      let mx = -sin * forward + cos * strafe, mz = -cos * forward - sin * strafe;
      const len = Math.hypot(mx, mz);
      if (len > 1) { mx /= len; mz /= len; }
      const accel = onSlide ? (len > 0.1 ? 3 : 0.6) : p.onGround || water ? 12 : 4;
      p.vel.x += (mx * speed - p.vel.x) * Math.min(1, dt * accel);
      p.vel.z += (mz * speed - p.vel.z) * Math.min(1, dt * accel);
      if (water) {
        p.vel.y -= 6 * dt;
        if (jump) p.vel.y = Math.min(p.vel.y + 20 * dt, 3.5);
        p.vel.y = Math.max(p.vel.y, -3);
      } else {
        p.vel.y -= 25 * dt;
        if (jump && p.onGround) p.vel.y = 8.2;
      }
      if (inLift) { p.vel.y = jump ? 6 : -2.2; p.minVy = 0; } // the magic lift: hold jump to go up, let go to float down
      p.minVy = Math.min(p.minVy, p.vel.y);
      const r = moveBox(this.world, p.pos, p.vel, 0.3, 1.75, dt);
      if (r.onGround && W.get(fx, Math.floor(p.pos.y - 0.05), fz) === B.TRAMPOLINE) { p.vel.y = jump ? 17 : 14; p.minVy = 0; r.onGround = false; this.audio.boing(); this.stickers.add('trampoline'); }
      p.onGround = r.onGround;
      if (r.onGround) {
        if (p.minVy < -17 && !water) this.hurtPlayer(Math.floor((-p.minVy - 15) / 3));
        p.minVy = 0;
      }
      if (water) p.minVy = 0;
      if (p.pos.y < -20) { p.pos.copy(this.spawn); p.vel.set(0, 0, 0); }
      // gentle step-up when walking into a 1-block ledge while holding forward
      if (r.hitWall && p.onGround && len > 0.3 && this.isTouch) p.vel.y = 8.2; // auto-jump on touch screens
    }

    // health regen
    p.regen += dt;
    if (p.regen > 6 && p.hp < MAX_HP && !p.dead) { p.hp = Math.min(MAX_HP, p.hp + 1); p.regen = 0; this.updateHUD(); }

    // block interaction
    this.actionCooldown -= dt;
    const hit = this.riding ? null : this.world.raycast(this.eye(), this.lookDir());
    if (hit) {
      this.highlight.visible = true;
      this.highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    } else this.highlight.visible = false;
    if (this.mouse.left && hit && !this.gloomInSight()) {
      if (this.mode === 'build') {
        if (this.actionCooldown <= 0) { this.tryBreak(); this.actionCooldown = 0.25; }
      } else {
        const key = `${hit.x},${hit.y},${hit.z}`;
        if (this.breakTarget !== key) { this.breakTarget = key; this.breakProgress = 0; }
        this.breakProgress += dt;
        if (Math.random() < dt * 6) this.audio.dig();
        if (this.breakProgress >= BLOCKS[hit.block].hard) { this.tryBreak(); this.breakProgress = 0; }
      }
    } else this.breakProgress = 0;
    const hard = hit ? BLOCKS[hit.block].hard : 1;
    const frac = this.mode === 'adventure' && this.breakProgress > 0 ? Math.min(1, this.breakProgress / hard) : 0;
    $('breakRing').style.setProperty('--p', frac);
    $('breakRing').style.opacity = frac > 0 ? 1 : 0;
    if (this.mouse.right && this.actionCooldown <= 0 && !this.riding) { this.tryPlace(); this.actionCooldown = 0.25; }

    this.world.updateDirty();
    this.cullT = (this.cullT || 0) - dt;
    if (this.cullT <= 0) { this.cullT = 0.25; const c = this.camera.position; this.world.cull(c.x, c.z, this.scene.fog.far + 8); }
    this.updateRideButton();

    // cats
    for (const c of this.cats) c.update(dt, this.world, p, this.glooms, this);
    this.petPlay?.update(dt);
    this.fireworks?.update(dt);
    this.treasures?.update(dt);
    this.campus?.update(dt);
    this.gifts?.update(dt);
    this.stickers.update(dt);
    if (this.flashes) this.flashes = this.flashes.filter((f) => { f.life -= dt; f.m.material.opacity = Math.max(0, f.life * 0.55); f.m.scale.setScalar(1 + (1 - f.life) * 0.15); if (f.life > 0) return true; this.scene.remove(f.m); f.m.material.dispose(); return false; });
    this.snowfall?.update(dt, this.camera.position);
    const near = this.nearestCat(2.6);
    $('hint').textContent = near ? (this.isTouch ? `🐾 ${near.name}` : this.t.petHint(near.name)) : '';

    // city life and friends
    this.net.update(dt);
    this.map.update(dt);
    if (this.crowd) this.crowd.update(dt, this);
    if (this.villagers) this.villagers.update(dt, this);
    this.life.update(dt);
    this.home?.update(dt);
    this.decor?.update(dt);
    if (this.friends) { this.friends.update(dt); const st = this.friends.status() || this.life.status(); if ($('playStatus').textContent !== st) $('playStatus').textContent = st; }
    if (this.traffic) {
      const r = this.riding, carPts = r && r.kind === 'car' ? [-1, 1].map((k) => ({ pos: r.pos.clone().addScaledVector(r.fwd, k * r.half), isPlayer: true })) : [];
      const agents = [{ pos: p.pos, isPlayer: true }, ...carPts, ...this.rides.list.filter((o) => o.kind === 'car' && o !== r).map((o) => ({ pos: o.pos })), ...this.crowd.people, ...this.cats, ...this.glooms, ...this.net.agents()];
      this.traffic.update(dt, agents, p, this.audio);
    }

    // glooms
    if (this.mode === 'adventure' && night && !p.dead) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.glooms.filter((g) => !g.dead).length < 5) {
        this.spawnTimer = 7;
        const a = Math.random() * Math.PI * 2, d = 14 + Math.random() * 8;
        const x = p.pos.x + Math.cos(a) * d, z = p.pos.z + Math.sin(a) * d;
        if (x > 1 && z > 1 && x < this.world.size - 1 && z < this.world.size - 1) {
          const y = this.world.groundNear(x, p.pos.y, z);
          if (y < this.world.height - 1 && Math.abs(y - p.pos.y) < 4 && this.world.get(Math.floor(x), y, Math.floor(z)) === B.AIR && this.world.get(Math.floor(x), y - 1, Math.floor(z)) !== B.WATER)
            this.glooms.push(new Gloom(this.scene, new THREE.Vector3(x, y, z)));
        }
      }
    }
    if (this.mode !== 'adventure') for (const g of this.glooms) g.leaving = true;
    for (const g of this.glooms) g.update(dt, this.world, p, this);
    this.glooms = this.glooms.filter((g) => { if (g.dead) { if (!g.leaving) this.burst(g.pos); g.dispose(); return false; } return true; });

    // particles
    if (this.bursts) {
      for (const b of this.bursts) {
        b.life -= dt;
        const arr = b.m.geometry.attributes.position;
        b.vels.forEach((v, i) => { v.y -= 6 * dt; arr.setXYZ(i, arr.getX(i) + v.x * dt, arr.getY(i) + v.y * dt, arr.getZ(i) + v.z * dt); });
        arr.needsUpdate = true;
        if (b.life <= 0) { this.scene.remove(b.m); b.m.geometry.dispose(); }
      }
      this.bursts = this.bursts.filter((b) => b.life > 0);
    }

    // hand bob
    const moving = Math.hypot(p.vel.x, p.vel.z);
    this.handBob = Math.max(0, this.handBob - dt * 5);
    const tt = performance.now() / 1000;
    this.hand.position.set(0.45, -0.38 + (p.onGround ? Math.sin(tt * 9) * 0.015 * Math.min(1, moving / 4) : 0) + this.handBob * 0.05, -0.75 + this.handBob * 0.08);

    // toast
    if (this.msgTimer > 0) { this.msgTimer -= dt; if (this.msgTimer <= 0) $('toast').classList.remove('show'); }

    // autosave
    this.saveTimer += dt;
    if (this.saveTimer > 15) { this.saveTimer = 0; this.writeSave(); }
  }
}

function readJSON(key) {
  try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : null; } catch { return null; }
}

function boot(data) {
  // If browser storage is unavailable, fall back to the state the page host kept for us.
  const hot = (data && data.saves) || {};
  const game = new Game();
  for (const l of LOCATIONS) if (!game.saves[l] && hot[l]) game.saves[l] = hot[l];
  game.buildMenu();
  window.game = game;
  window.claude?.hot?.snapshot?.(() => { game.writeSave(); return { saves: game.saves }; });
}
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data ?? {});
