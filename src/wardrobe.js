// The wardrobe: choose the hero's skin, hair, hat and clothes, with a turning preview.
import * as THREE from 'three';
import { buildFigure } from './people.js';
import { SKINS, HAIRS, COLORS, HAIR_STYLES, HATS, SHOP_HATS, PATTERNS, randomOutfit, cleanOutfit, outfitFromPhoto } from './outfit.js';

const $ = (id) => document.getElementById(id);

export class Wardrobe {
  constructor(game) {
    this.game = game;
    $('wardDone').onclick = () => this.close();
    $('wardRandom').onclick = () => { this.set(randomOutfit()); };
    $('wardPhoto').onclick = () => $('wardFile').click();
    $('wardFile').onchange = async (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = ''; // forget the file right away
      if (!f) return;
      try { this.set(Object.assign({}, this.o, await outfitFromPhoto(f))); $('wardNote').textContent = this.t.wardPhotoOk; }
      catch { $('wardNote').textContent = this.t.wardPhotoFail; }
    };
    $('wardOpts').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-k]'); if (!b) return;
      this.set(Object.assign({}, this.o, { [b.dataset.k]: b.dataset.v }));
    });
  }

  get t() { return this.game.t; }

  open(onClose) {
    this.onClose = onClose;
    this.o = cleanOutfit(this.game.settings.outfit);
    $('wardTitle').textContent = this.t.wardTitle;
    $('wardPhoto').textContent = this.t.wardPhoto;
    $('wardRandom').textContent = this.t.wardRandom;
    $('wardDone').textContent = this.t.wardDone;
    $('wardNote').textContent = this.t.wardNote;
    $('wardrobe').classList.remove('hidden');
    this.render();
    this.startPreview();
  }

  close() {
    $('wardrobe').classList.add('hidden');
    this.game.settings.outfit = this.o;
    this.game.saveSettings();
    this.stopPreview();
    this.game.stickers?.add('hero');
    if (this.onClose) this.onClose();
  }

  set(o) { this.o = cleanOutfit(o, this.o); this.render(); this.rebuild(); }

  render() {
    const t = this.t, o = this.o;
    const sw = (k, list) => `<div class="sws">${list.map((c) => `<button data-k="${k}" data-v="${c}" class="sw2${o[k] === c ? ' on' : ''}" style="background:${c}" aria-label="${c}"></button>`).join('')}${list.includes(o[k]) ? '' : `<button data-k="${k}" data-v="${o[k]}" class="sw2 on" style="background:${o[k]}" aria-label="${o[k]}"></button>`}</div>`;
    const ch = (k, list, names) => `<div class="chips">${list.map((v) => `<button data-k="${k}" data-v="${v}" class="chip${o[k] === v ? ' on' : ''}">${names[v]}</button>`).join('')}</div>`;
    $('wardOpts').innerHTML = [
      [t.wardSkin, sw('skin', SKINS)],
      [t.wardHair, ch('hairStyle', HAIR_STYLES, t.hairStyles) + sw('hair', HAIRS)],
      [t.wardHat, ch('hat', HATS.filter((h) => !SHOP_HATS[h] || this.game.life.owns(h)), t.hats) + (!['none', 'crown', 'pirate', 'flowers'].includes(o.hat) ? sw('hatColor', COLORS) : '')],
      [t.wardShirt, ch('pattern', PATTERNS, t.patterns) + sw('shirt', COLORS)],
      [t.wardPants, sw('pants', COLORS)],
      [t.wardShoes, sw('shoes', COLORS)],
    ].map(([h, body]) => `<div class="wrow"><div class="lbl">${h}</div>${body}</div>`).join('');
  }

  startPreview() {
    if (this.game.noGL) return;
    const cv = $('wardCanvas');
    if (!this.r) {
      try { this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch { return; }
      this.scene = new THREE.Scene();
      this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 2.2));
      const d = new THREE.DirectionalLight(0xffffff, 1.2); d.position.set(2, 3, 4); this.scene.add(d);
      this.cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
      this.cam.position.set(0, 1.15, 4.4); this.cam.lookAt(0, 0.95, 0);
    }
    this.rebuild();
    const loop = () => {
      if (!this.running) return;
      const w = cv.clientWidth, h = cv.clientHeight;
      if (w && (cv.width !== w * 2 || cv.height !== h * 2)) { this.r.setPixelRatio(2); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
      if (this.fig) this.fig.g.rotation.y += 0.012;
      this.r.render(this.scene, this.cam);
      requestAnimationFrame(loop);
    };
    this.running = true;
    loop();
  }

  stopPreview() { this.running = false; }

  rebuild() {
    if (!this.scene) return;
    const rot = this.fig ? this.fig.g.rotation.y : 0.4;
    if (this.fig) this.scene.remove(this.fig.g);
    this.fig = buildFigure(Math.random, false, this.o);
    this.fig.g.rotation.y = rot;
    this.scene.add(this.fig.g);
  }
}
