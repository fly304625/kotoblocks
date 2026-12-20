// Minimap in the corner and a big map on tap / M key. North is up.
import { B } from './blocks.js';
import { LOT_W } from './world.js';

const COL = {
  [B.GRASS]: [104, 186, 84], [B.DIRT]: [150, 108, 70], [B.STONE]: [150, 150, 158], [B.SAND]: [236, 214, 150],
  [B.LOG]: [128, 92, 58], [B.LEAVES]: [62, 150, 66], [B.PLANKS]: [196, 150, 96], [B.GLASS]: [190, 225, 240],
  [B.BRICK]: [178, 84, 70], [B.WATER]: [64, 140, 220], [B.SNOW]: [246, 248, 252], [B.CANDY]: [255, 143, 184],
  [B.SUN]: [255, 208, 64], [B.BLUE]: [80, 130, 230], [B.ASPHALT]: [72, 76, 86], [B.LINE_X]: [72, 76, 86],
  [B.LINE_Z]: [72, 76, 86], [B.ZEBRA_X]: [120, 124, 132], [B.ZEBRA_Z]: [120, 124, 132], [B.SIDEWALK]: [205, 198, 186],
  [B.CONCRETE]: [176, 178, 184], [B.WINDOW]: [120, 170, 215], [B.ROOF]: [120, 96, 140], [B.LAMP]: [214, 206, 190],
  [B.PLASTER]: [240, 222, 196], [B.ICE]: [180, 222, 245],
};
const CAT_COL = ['#9aa0a6', '#3d3a3a', '#f4f1ea', '#c8884a', '#33c25a'];

export class GameMap {
  constructor(game) {
    this.game = game;
    this.base = document.createElement('canvas');
    this.bctx = this.base.getContext('2d');
    this.mini = document.getElementById('minimap');
    this.big = document.getElementById('bigmap');
    this.bigCanvas = document.getElementById('bigmapCanvas');
    this.open = false;
    this.timer = 0;
    this.mini.addEventListener('click', (e) => { e.stopPropagation(); this.toggle(true); });
    this.mini.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.big.addEventListener('click', () => this.toggle(false));
    this.big.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  // full redraw of the top-down picture when a world starts
  build(world) {
    this.world = world;
    const SIZE = world.size;
    if (this.base.width !== SIZE) { this.base.width = this.base.height = SIZE; this.bctx = this.base.getContext('2d'); }
    this.img = this.bctx.createImageData(SIZE, SIZE);
    for (let z = 0; z < SIZE; z++) for (let x = 0; x < SIZE; x++) this.column(x, z);
    this.bctx.putImageData(this.img, 0, 0);
    this.dirty = false;
    world.onChange = (x, z) => { for (const [a, c] of [[x, z], [x + 1, z], [x, z + 1]]) if (a < SIZE && c < SIZE) this.column(a, c); this.dirty = true; };
  }

  column(x, z) {
    const w = this.world;
    let y = w.height - 1, b = B.AIR;
    for (; y >= 0; y--) { b = w.get(x, y, z); if (b !== B.AIR) break; }
    const c = COL[b] || [128, 128, 128];
    // taller things look lighter, so buildings stand out from the streets
    const k = 0.78 + Math.min(0.5, Math.max(0, (y - 10)) / 50);
    let r = c[0] * k, g = c[1] * k, bl = c[2] * k;
    // a soft edge where the height drops: gives buildings an outline
    const yn = this.topY(x - 1, z), yz = this.topY(x, z - 1);
    if (yn > y + 1 || yz > y + 1) { r *= 0.7; g *= 0.7; bl *= 0.7; }
    const i = (z * w.size + x) * 4;
    const d = this.img.data;
    d[i] = r; d[i + 1] = g; d[i + 2] = bl; d[i + 3] = 255;
  }

  topY(x, z) {
    const w = this.world;
    if (x < 0 || z < 0 || x >= w.size || z >= w.size) return 0;
    for (let y = w.height - 1; y >= 0; y--) if (this.world.get(x, y, z) !== B.AIR) return y;
    return 0;
  }

  toggle(on) {
    this.open = on === undefined ? !this.open : on;
    this.big.classList.toggle('hidden', !this.open);
    if (this.open) { document.getElementById('bigmapHint').textContent = this.game.t.mapHint; this.drawBig(); }
  }

  update(dt) {
    if (!this.world) return;
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.1;
    if (this.dirty) { this.bctx.putImageData(this.img, 0, 0); this.dirty = false; }
    this.drawMini();
    if (this.open) this.drawBig();
  }

  markers() {
    const g = this.game, out = [];
    if (g.traffic) for (const v of g.traffic.vehicles) out.push({ x: v.pos.x, z: v.pos.z, kind: 'car' });
    if (g.rides) for (const r of g.rides.list) if (r !== g.riding) out.push({ x: r.pos.x, z: r.pos.z, kind: r.kind === 'plane' ? 'plane' : 'mycar' });
    g.cats.forEach((c, i) => out.push({ x: c.pos.x, z: c.pos.z, kind: 'cat', color: CAT_COL[i], name: c.name }));
    for (const a of g.net.agents()) out.push({ x: a.pos.x, z: a.pos.z, kind: 'friend', name: a.name || '' });
    if (g.life && g.world) out.push(...g.life.markers());
    return out;
  }

  drawMini() {
    const cv = this.mini, ctx = cv.getContext('2d');
    const px = cv.clientWidth * (window.devicePixelRatio || 1) | 0;
    if (cv.width !== px) cv.width = cv.height = px;
    const S = cv.width, p = this.game.player.pos;
    const view = 64; // blocks across
    const sc = S / view;
    ctx.save();
    ctx.fillStyle = '#2b3550'; ctx.fillRect(0, 0, S, S);
    ctx.imageSmoothingEnabled = false;
    ctx.translate(S / 2, S / 2);
    ctx.scale(sc, sc);
    ctx.translate(-p.x, -p.z);
    ctx.drawImage(this.base, 0, 0);
    for (const m of this.markers()) this.dot(ctx, m, 1 / sc, false);
    ctx.restore();
    this.arrow(ctx, S / 2, S / 2, S * 0.07);
    ctx.fillStyle = '#fff'; ctx.font = `900 ${S * 0.11}px sans-serif`; ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = S * 0.02;
    ctx.strokeText('N', S / 2, S * 0.12); ctx.fillText('N', S / 2, S * 0.12);
  }

  drawBig() {
    const cv = this.bigCanvas, ctx = cv.getContext('2d');
    const css = Math.max(120, Math.min(window.innerWidth * 0.9, window.innerHeight - 64));
    cv.style.width = cv.style.height = css + 'px';
    const px = css * (window.devicePixelRatio || 1) | 0;
    if (cv.width !== px) cv.width = cv.height = px;
    const S = cv.width, sc = S / this.world.size, p = this.game.player.pos;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.base, 0, 0, S, S);
    ctx.save(); ctx.scale(sc, sc);
    for (const m of this.markers()) this.dot(ctx, m, 1 / sc, true);
    ctx.restore();
    const hi = this.world.homeInfo;
    if (hi) {
      const hx = (hi.x0 + 7.5) * sc, hz = (hi.z0 + 5.5) * sc;
      ctx.font = `900 ${S * 0.04}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('🏠', hx, hz); ctx.textBaseline = 'alphabetic';
    }
    if (this.world.landmarks.length) { // places worth finding in the megacity
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const m of this.world.landmarks) {
        ctx.font = `900 ${S * (m.small ? 0.022 : 0.04)}px sans-serif`;
        ctx.fillText(m.icon, m.x * sc, m.z * sc);
      }
      ctx.textBaseline = 'alphabetic';
    } else if (this.world.loc === 'city') { // street names would be too much; mark the central square instead
      const c = (this.world.lots[2] + LOT_W / 2) * sc;
      ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = `900 ${S * 0.03}px sans-serif`; ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = S * 0.006;
      ctx.strokeText('⛲', c, c + S * 0.01); ctx.fillText('⛲', c, c + S * 0.01);
    }
    this.arrow(ctx, p.x * sc, p.z * sc, S * 0.022);
    ctx.fillStyle = '#fff'; ctx.font = `900 ${S * 0.045}px sans-serif`; ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = S * 0.01;
    ctx.strokeText('N', S / 2, S * 0.06); ctx.fillText('N', S / 2, S * 0.06);
  }

  dot(ctx, m, unit, big) {
    if (m.kind === 'goal') {
      const r = 6 * unit * (big ? 1.5 : 1);
      ctx.beginPath(); ctx.arc(m.x, m.z, r, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
      ctx.lineWidth = unit * 1.5; ctx.strokeStyle = '#ff4d7d'; ctx.stroke();
      ctx.font = `${r * 1.25}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(m.icon, m.x, m.z + r * 0.08); ctx.textBaseline = 'alphabetic';
      return;
    }
    const r = (m.kind === 'car' ? 2.2 : m.kind === 'cat' ? 3.2 : m.kind === 'mycar' ? 3.4 : m.kind === 'plane' ? 4.5 : 4.5) * unit * (big ? 1.6 : 1);
    ctx.beginPath(); ctx.arc(m.x, m.z, r, 0, Math.PI * 2);
    ctx.fillStyle = m.kind === 'car' ? '#ffd23f' : m.kind === 'cat' ? m.color : m.kind === 'mycar' || m.kind === 'plane' ? '#2f9bff' : '#b27cff';
    ctx.fill();
    ctx.lineWidth = unit * (big ? 2 : 1.2); ctx.strokeStyle = m.kind === 'friend' || m.kind === 'mycar' || m.kind === 'plane' ? '#fff' : 'rgba(0,0,0,.6)'; ctx.stroke();
    if (m.kind === 'plane') { ctx.font = `900 ${r * 1.4}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText('✈', m.x, m.z + r * 0.05); ctx.textBaseline = 'alphabetic'; }
    if (big && m.kind === 'friend' && m.name) {
      ctx.font = `800 ${13 * unit}px sans-serif`; ctx.textAlign = 'center';
      ctx.lineWidth = 3 * unit; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.strokeText(m.name, m.x, m.z - r - 3 * unit);
      ctx.fillStyle = '#fff'; ctx.fillText(m.name, m.x, m.z - r - 3 * unit);
    }
  }

  // the player: a red arrow pointing where you look
  arrow(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-this.game.player.yaw);
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.4); ctx.lineTo(s, s); ctx.lineTo(0, s * 0.45); ctx.lineTo(-s, s); ctx.closePath();
    ctx.fillStyle = '#ff3d6e'; ctx.fill();
    ctx.lineWidth = s * 0.3; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.restore();
  }
}
