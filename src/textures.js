// Procedurally painted "toy block" textures: smooth colours, soft bevels.
// Everything here is original art drawn with the Canvas API.
import * as THREE from 'three';
import { mulberry32 } from './noise.js';

export const TILE = 64;
export const ATLAS_COLS = 4;
export const ATLAS_ROWS = 9;

function bevel(ctx, x, y, s, light = 0.18, dark = 0.18, r = 10) {
  // soft rounded inner edge: lighter top-left, darker bottom-right
  const g1 = ctx.createLinearGradient(x, y, x + s, y + s);
  g1.addColorStop(0, `rgba(255,255,255,${light})`);
  g1.addColorStop(0.5, 'rgba(255,255,255,0)');
  g1.addColorStop(0.5, 'rgba(0,0,0,0)');
  g1.addColorStop(1, `rgba(0,0,0,${dark})`);
  ctx.save();
  ctx.lineWidth = 5;
  ctx.strokeStyle = g1;
  roundRect(ctx, x + 3, y + 3, s - 6, s - 6, r);
  ctx.stroke();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fill(ctx, x, y, s, c1, c2) {
  const g = ctx.createLinearGradient(x, y, x, y + s);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, s, s);
}

function blobs(ctx, x, y, s, rand, n, color, rmin, rmax) {
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const cx = x + 6 + rand() * (s - 12), cy = y + 6 + rand() * (s - 12);
    const r = rmin + rand() * (rmax - rmin);
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * (0.6 + rand() * 0.4), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
}

const painters = [
  // 0 grass top
  (c, x, y, s, r) => { fill(c, x, y, s, '#7fd36b', '#6cc35a'); blobs(c, x, y, s, r, 10, 'rgba(255,255,200,0.25)', 2, 5); blobs(c, x, y, s, r, 8, 'rgba(40,120,50,0.25)', 2, 4); bevel(c, x, y, s); },
  // 1 grass side: dirt with wavy green top
  (c, x, y, s, r) => {
    fill(c, x, y, s, '#72c95f', '#4f9e45'); blobs(c, x, y, s, r, 7, 'rgba(30,90,40,0.25)', 2, 4);
    c.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 4; i++) { const fx = x + 10 + i * 14, fy = y + 14 + (i % 2) * 22; c.beginPath(); c.arc(fx, fy, 2.5, 0, 7); c.fill(); }
    bevel(c, x, y, s);
  },
  // 2 dirt
  (c, x, y, s, r) => { fill(c, x, y, s, '#c08a5a', '#a8744a'); blobs(c, x, y, s, r, 9, 'rgba(90,50,30,0.25)', 2, 5); blobs(c, x, y, s, r, 5, 'rgba(255,220,180,0.2)', 1, 3); bevel(c, x, y, s); },
  // 3 stone: rounded pebbles
  (c, x, y, s, r) => { fill(c, x, y, s, '#a9aeb8', '#959aa5'); blobs(c, x, y, s, r, 6, 'rgba(255,255,255,0.18)', 5, 10); blobs(c, x, y, s, r, 6, 'rgba(60,60,80,0.15)', 3, 7); bevel(c, x, y, s, 0.25, 0.25); },
  // 4 sand
  (c, x, y, s, r) => { fill(c, x, y, s, '#f6e3a1', '#ecd48a'); blobs(c, x, y, s, r, 14, 'rgba(200,160,80,0.25)', 1, 2.5); bevel(c, x, y, s, 0.3, 0.12); },
  // 5 log side: vertical smooth bark
  (c, x, y, s) => { fill(c, x, y, s, '#9a6a3f', '#8a5c35'); c.strokeStyle = 'rgba(60,35,20,0.35)'; c.lineWidth = 3; for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(x + i * s / 5, y + 4); c.bezierCurveTo(x + i * s / 5 + 5, y + s / 3, x + i * s / 5 - 5, y + 2 * s / 3, x + i * s / 5, y + s - 4); c.stroke(); } bevel(c, x, y, s); },
  // 6 log top: rings
  (c, x, y, s) => { fill(c, x, y, s, '#e3bf85', '#d6af74'); c.strokeStyle = 'rgba(140,90,50,0.45)'; c.lineWidth = 2.5; for (let i = 1; i < 4; i++) { c.beginPath(); c.arc(x + s / 2, y + s / 2, i * 8, 0, Math.PI * 2); c.stroke(); } c.strokeStyle = '#8a5c35'; c.lineWidth = 6; c.strokeRect(x + 3, y + 3, s - 6, s - 6); },
  // 7 leaves: round leaf shapes
  (c, x, y, s, r) => { fill(c, x, y, s, '#4fae58', '#3f9a4a'); blobs(c, x, y, s, r, 9, 'rgba(160,240,140,0.35)', 4, 7); blobs(c, x, y, s, r, 6, 'rgba(20,80,30,0.3)', 3, 6); bevel(c, x, y, s, 0.15, 0.2); },
  // 8 planks: three horizontal boards
  (c, x, y, s) => { fill(c, x, y, s, '#e0a868', '#d0985a'); c.fillStyle = 'rgba(120,70,30,0.35)'; for (let i = 1; i < 3; i++) c.fillRect(x, y + i * s / 3 - 1.5, s, 3); c.fillStyle = 'rgba(120,70,30,0.5)'; [[0.2, 0.17], [0.75, 0.17], [0.4, 0.5], [0.85, 0.5], [0.25, 0.83], [0.65, 0.83]].forEach(([a, b]) => { c.beginPath(); c.arc(x + a * s, y + b * s, 2, 0, 7); c.fill(); }); bevel(c, x, y, s); },
  // 9 glass: frame + shine
  (c, x, y, s) => { c.clearRect(x, y, s, s); c.fillStyle = 'rgba(200,235,255,0.18)'; c.fillRect(x, y, s, s); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 4; roundRect(c, x + 3, y + 3, s - 6, s - 6, 8); c.stroke(); c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 14, y + 30); c.lineTo(x + 30, y + 14); c.moveTo(x + 18, y + 40); c.lineTo(x + 40, y + 18); c.stroke(); },
  // 10 brick: rounded bricks
  (c, x, y, s) => { fill(c, x, y, s, '#e9e2d8', '#ddd5ca'); c.fillStyle = '#d4664f'; for (let row = 0; row < 4; row++) for (let col = -1; col < 3; col++) { const off = row % 2 ? s / 4 : 0; roundRect(c, x + col * s / 2 + off + 2, y + row * s / 4 + 2, s / 2 - 4, s / 4 - 4, 4); c.fill(); } c.clearRect(x - 1, y, 0, 0); },
  // 11 water
  (c, x, y, s) => { fill(c, x, y, s, 'rgba(70,160,230,0.75)', 'rgba(50,130,210,0.75)'); c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2; for (let i = 0; i < 3; i++) { c.beginPath(); const yy = y + 12 + i * 18; c.moveTo(x + 6, yy); c.quadraticCurveTo(x + 18, yy - 6, x + 30, yy); c.quadraticCurveTo(x + 42, yy + 6, x + 56, yy); c.stroke(); } },
  // 12 snow
  (c, x, y, s, r) => { fill(c, x, y, s, '#ffffff', '#eef4fb'); blobs(c, x, y, s, r, 8, 'rgba(170,200,240,0.25)', 2, 5); bevel(c, x, y, s, 0.1, 0.15); },
  // 13 candy pink with hearts
  (c, x, y, s) => { fill(c, x, y, s, '#ffb3d1', '#ff9cc3'); c.fillStyle = 'rgba(255,255,255,0.55)'; [[0.3, 0.3], [0.7, 0.7]].forEach(([a, b]) => heart(c, x + a * s, y + b * s, 7)); bevel(c, x, y, s); },
  // 14 sun block: yellow with star
  (c, x, y, s) => { fill(c, x, y, s, '#ffe066', '#ffd23f'); c.fillStyle = 'rgba(255,255,255,0.7)'; star(c, x + s / 2, y + s / 2, 16, 7); bevel(c, x, y, s, 0.35, 0.15); },
  // 15 blue tile
  (c, x, y, s) => { fill(c, x, y, s, '#7ab8ff', '#5c9ff0'); c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 3; roundRect(c, x + 14, y + 14, s - 28, s - 28, 6); c.stroke(); bevel(c, x, y, s, 0.3, 0.2); },
  // 16 asphalt
  (c, x, y, s, r) => { fill(c, x, y, s, '#5d626c', '#575c66'); blobs(c, x, y, s, r, 16, 'rgba(255,255,255,0.08)', 1, 2); blobs(c, x, y, s, r, 10, 'rgba(0,0,0,0.12)', 1, 2); },
  // 17 asphalt + line along x
  (c, x, y, s, r) => { painters[16](c, x, y, s, r); c.fillStyle = '#f4efe0'; c.fillRect(x, y + s / 2 - 4, s, 8); },
  // 18 asphalt + line along z
  (c, x, y, s, r) => { painters[16](c, x, y, s, r); c.fillStyle = '#f4efe0'; c.fillRect(x + s / 2 - 4, y, 8, s); },
  // 19 zebra (bars along x)
  (c, x, y, s, r) => { painters[16](c, x, y, s, r); c.fillStyle = '#f4f4f0'; for (let i = 0; i < 4; i++) c.fillRect(x, y + 4 + i * 16, s, 8); },
  // 20 zebra (bars along z)
  (c, x, y, s, r) => { painters[16](c, x, y, s, r); c.fillStyle = '#f4f4f0'; for (let i = 0; i < 4; i++) c.fillRect(x + 4 + i * 16, y, 8, s); },
  // 21 sidewalk tiles
  (c, x, y, s, r) => { fill(c, x, y, s, '#dedad2', '#d4d0c7'); c.strokeStyle = 'rgba(120,110,100,0.35)'; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, s / 2 - 2, s / 2 - 2); c.strokeRect(x + s / 2 + 1, y + 1, s / 2 - 2, s / 2 - 2); c.strokeRect(x + 1, y + s / 2 + 1, s / 2 - 2, s / 2 - 2); c.strokeRect(x + s / 2 + 1, y + s / 2 + 1, s / 2 - 2, s / 2 - 2); blobs(c, x, y, s, r, 6, 'rgba(0,0,0,0.05)', 2, 4); },
  // 22 concrete
  (c, x, y, s, r) => { fill(c, x, y, s, '#d0d3d8', '#c4c7cd'); blobs(c, x, y, s, r, 7, 'rgba(255,255,255,0.18)', 3, 6); blobs(c, x, y, s, r, 5, 'rgba(0,0,0,0.05)', 2, 5); bevel(c, x, y, s, 0.2, 0.15, 4); },
  // 23 window
  (c, x, y, s, r) => { painters[22](c, x, y, s, r); const g = c.createLinearGradient(x, y + 10, x + s, y + s - 10); g.addColorStop(0, '#8fc3ee'); g.addColorStop(1, '#3f73a6'); c.fillStyle = g; roundRect(c, x + 10, y + 10, s - 20, s - 20, 4); c.fill(); c.fillStyle = '#c4c7cd'; c.fillRect(x + s / 2 - 2, y + 10, 4, s - 20); c.fillRect(x + 10, y + s / 2 - 2, s - 20, 4); c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x + 15, y + 26); c.lineTo(x + 26, y + 15); c.stroke(); },
  // 24 roof gravel
  (c, x, y, s, r) => { fill(c, x, y, s, '#767a83', '#6d717a'); blobs(c, x, y, s, r, 20, 'rgba(255,255,255,0.12)', 1, 2.5); blobs(c, x, y, s, r, 14, 'rgba(0,0,0,0.12)', 1, 2.5); },
  // 25 lamp
  (c, x, y, s) => { fill(c, x, y, s, '#fff1b8', '#ffe28a'); const g = c.createRadialGradient(x + s / 2, y + s / 2, 2, x + s / 2, y + s / 2, s / 2); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x, y, s, s); c.strokeStyle = '#5b5f68'; c.lineWidth = 6; c.strokeRect(x + 3, y + 3, s - 6, s - 6); },
  // 26 plaster
  (c, x, y, s, r) => { fill(c, x, y, s, '#f5e6c8', '#ecdcbc'); blobs(c, x, y, s, r, 8, 'rgba(180,150,100,0.12)', 2, 5); bevel(c, x, y, s, 0.2, 0.12, 4); },
  // 27 ice
  (c, x, y, s) => { fill(c, x, y, s, '#cfeeff', '#a9dcf7'); c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 8, y + 50); c.lineTo(x + 26, y + 30); c.lineTo(x + 40, y + 36); c.lineTo(x + 56, y + 14); c.moveTo(x + 26, y + 30); c.lineTo(x + 22, y + 12); c.stroke(); bevel(c, x, y, s, 0.4, 0.1, 6); },
  // 28 door: wooden boards, a small round window and a knob
  (c, x, y, s) => { fill(c, x, y, s, '#c98a4f', '#a86a35'); c.fillStyle = 'rgba(0,0,0,0.12)'; for (let i = 1; i < 4; i++) c.fillRect(x + i * 16 - 1, y, 2, s); c.fillStyle = '#8fd3ff'; c.beginPath(); c.arc(x + s / 2, y + 18, 8, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#6b4320'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(x + s - 13, y + 38, 4, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#6b4320'; c.lineWidth = 4; c.strokeRect(x + 2, y + 2, s - 4, s - 4); },
  // 29 open door: just the frame, you can walk through
  (c, x, y, s) => { c.clearRect(x, y, s, s); c.strokeStyle = '#a86a35'; c.lineWidth = 6; c.strokeRect(x + 3, y + 3, s - 6, s - 6); },
  // 30 trampoline top: bouncy mat with a target
  (c, x, y, s) => { fill(c, x, y, s, '#3a86ff', '#2f6fd6'); c.fillStyle = '#1f2a44'; roundRect(c, x + 6, y + 6, s - 12, s - 12, 10); c.fill(); c.fillStyle = '#ff4d7d'; c.beginPath(); c.arc(x + s / 2, y + s / 2, 16, 0, Math.PI * 2); c.fill(); c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(x + s / 2, y + s / 2, 8, 0, Math.PI * 2); c.fill(); },
  // 31 trampoline side: springs
  (c, x, y, s) => { fill(c, x, y, s, '#3a86ff', '#2f6fd6'); c.strokeStyle = '#e8eef5'; c.lineWidth = 3; for (let k = 0; k < 3; k++) { c.beginPath(); for (let i = 0; i <= 6; i++) c.lineTo(x + 10 + k * 20 + (i % 2 ? 6 : -6) * 0.8, y + 14 + i * 7); c.stroke(); } c.fillStyle = '#1f2a44'; c.fillRect(x, y, s, 10); },
  // 32 slide: shiny orange plastic with arrows
  (c, x, y, s) => { fill(c, x, y, s, '#ffb347', '#ff7f2a'); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x + 6, y, 8, s); c.fillStyle = 'rgba(255,255,255,0.8)'; for (const yy of [16, 40]) { c.beginPath(); c.moveTo(x + 24, y + yy - 8); c.lineTo(x + 40, y + yy); c.lineTo(x + 24, y + yy + 8); c.closePath(); c.fill(); } bevel(c, x, y, s, 0.35, 0.15, 8); },
  // 33 lift: a see-through magic tube with up arrows
  (c, x, y, s) => { c.clearRect(x, y, s, s); c.fillStyle = 'rgba(120,200,255,0.35)'; c.fillRect(x, y, s, s); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 3; c.strokeRect(x + 2, y + 2, s - 4, s - 4); c.fillStyle = 'rgba(255,255,255,0.85)'; for (const yy of [14, 38]) { c.beginPath(); c.moveTo(x + s / 2, y + yy - 8); c.lineTo(x + s / 2 + 10, y + yy + 4); c.lineTo(x + s / 2 - 10, y + yy + 4); c.closePath(); c.fill(); } },
  // 34 firework side: red tube with stars
  (c, x, y, s) => { fill(c, x, y, s, '#ff4d5a', '#d93644'); c.fillStyle = '#ffd23f'; star(c, x + 20, y + 22, 9, 4); star(c, x + 44, y + 42, 9, 4); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(x, y + 4, s, 4); c.fillRect(x, y + s - 8, s, 4); },
  // 35 firework top: fuse
  (c, x, y, s) => { fill(c, x, y, s, '#ff4d5a', '#d93644'); c.fillStyle = '#1f2a44'; c.beginPath(); c.arc(x + s / 2, y + s / 2, 9, 0, Math.PI * 2); c.fill(); c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(x + s / 2, y + s / 2, 4, 0, Math.PI * 2); c.fill(); },
];

function heart(c, x, y, r) {
  c.beginPath(); c.moveTo(x, y + r);
  c.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.6, y - r * 1.4, x, y - r * 0.4);
  c.bezierCurveTo(x + r * 0.6, y - r * 1.4, x + r * 1.6, y - r * 0.2, x, y + r);
  c.fill();
}
function star(c, x, y, R, r) {
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  c.closePath(); c.fill();
}

export function makeAtlasCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = TILE * ATLAS_COLS;
  canvas.height = TILE * ATLAS_ROWS;
  const ctx = canvas.getContext('2d');
  painters.forEach((p, i) => {
    const x = (i % ATLAS_COLS) * TILE, y = Math.floor(i / ATLAS_COLS) * TILE;
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, TILE, TILE); ctx.clip();
    p(ctx, x, y, TILE, mulberry32(1000 + i * 77));
    ctx.restore();
  });
  return canvas;
}

// Glow map: only city windows and lamps light up at night.
export function makeEmissiveCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = TILE * ATLAS_COLS;
  canvas.height = TILE * ATLAS_ROWS;
  const c = canvas.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, canvas.width, canvas.height);
  const at = (i) => [(i % ATLAS_COLS) * TILE, Math.floor(i / ATLAS_COLS) * TILE];
  let [x, y] = at(23);
  c.fillStyle = '#ffd27a'; c.fillRect(x + 10, y + 10, TILE - 20, TILE - 20);
  c.fillStyle = '#000'; c.fillRect(x + TILE / 2 - 2, y + 10, 4, TILE - 20); c.fillRect(x + 10, y + TILE / 2 - 2, TILE - 20, 4);
  [x, y] = at(25);
  c.fillStyle = '#ffe9a8'; c.fillRect(x + 6, y + 6, TILE - 12, TILE - 12);

  return canvas;
}

export function makeAtlasTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter; // no mipmaps -> no atlas bleeding
  tex.generateMipmaps = false;
  tex.anisotropy = 4;
  return tex;
}

export function tileUV(tile) {
  const pad = 1.5 / (TILE * ATLAS_COLS);
  const u0 = (tile % ATLAS_COLS) / ATLAS_COLS + pad;
  const u1 = (tile % ATLAS_COLS + 1) / ATLAS_COLS - pad;
  const row = Math.floor(tile / ATLAS_COLS);
  const v1 = 1 - row / ATLAS_ROWS - pad;
  const v0 = 1 - (row + 1) / ATLAS_ROWS + pad;
  return [u0, v0, u1, v1];
}

// Small icon (data URL) of a block for the hotbar.
export function blockIcon(atlas, tile) {
  const c = document.createElement('canvas');
  c.width = c.height = TILE;
  const ctx = c.getContext('2d');
  ctx.drawImage(atlas, (tile % ATLAS_COLS) * TILE, Math.floor(tile / ATLAS_COLS) * TILE, TILE, TILE, 0, 0, TILE, TILE);
  return c.toDataURL();
}
