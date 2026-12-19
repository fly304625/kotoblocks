// Furniture for the home: beds, a table with chairs, a sofa, shelves, a rug
// and soft beds for the cats and the dog. Simple original box models.
import * as THREE from 'three';

const geoC = new Map(), matC = new Map();
const geo = (w, h, d) => { const k = `${w},${h},${d}`; if (!geoC.has(k)) geoC.set(k, new THREE.BoxGeometry(w, h, d)); return geoC.get(k); };
const mat = (c) => { if (!matC.has(c)) matC.set(c, new THREE.MeshLambertMaterial({ color: c })); return matC.get(c); };
function box(g, w, h, d, c, x, y, z) { const m = new THREE.Mesh(geo(w, h, d), mat(c)); m.position.set(x, y, z); g.add(m); return m; }

function quilt(a, b) {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d');
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * 8, j * 8, 8, 8); }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshLambertMaterial({ map: t });
}

// a bed along z: head at z = 0, length `len`, width `wid`
function bed(g, x, z, wid, len, colA, colB) {
  const b = new THREE.Group(); b.position.set(x, 0, z); g.add(b);
  const wood = '#a8723f';
  box(b, wid, 0.3, len, wood, 0, 0.25, len / 2);
  box(b, wid, 0.9, 0.12, wood, 0, 0.45, 0.06);               // headboard
  box(b, wid, 0.45, 0.1, wood, 0, 0.3, len - 0.05);          // footboard
  box(b, wid - 0.1, 0.18, len - 0.25, '#ffffff', 0, 0.48, len / 2);
  const q = new THREE.Mesh(geo(wid - 0.06, 0.08, len * 0.62), quilt(colA, colB)); q.position.set(0, 0.6, len * 0.62); b.add(q);
  for (let i = 0; i < Math.round(wid); i++) box(b, Math.min(0.8, wid - 0.2), 0.16, 0.4, '#fff7e8', (i - (Math.round(wid) - 1) / 2) * 0.95, 0.62, 0.35);
  return b;
}

function chair(g, x, z, rot) {
  const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = rot; g.add(c);
  for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) box(c, 0.07, 0.45, 0.07, '#8a5a2b', lx, 0.22, lz);
  box(c, 0.46, 0.07, 0.46, '#e8443a', 0, 0.48, 0);
  box(c, 0.46, 0.5, 0.07, '#8a5a2b', 0, 0.75, -0.2);
}

function petBed(g, x, z, r, color, name) {
  const p = new THREE.Group(); p.position.set(x, 0, z); g.add(p);
  box(p, r * 2, 0.16, r * 2, color, 0, 0.08, 0);
  box(p, r * 2 + 0.06, 0.26, 0.12, color, 0, 0.13, -r);
  box(p, r * 2 + 0.06, 0.26, 0.12, color, 0, 0.13, r);
  box(p, 0.12, 0.26, r * 2, color, -r, 0.13, 0);
  box(p, 0.12, 0.26, r * 2, color, r, 0.13, 0);
  box(p, r * 1.7, 0.06, r * 1.7, '#fff3d6', 0, 0.18, 0);
  return p;
}

export class Home {
  constructor(scene, info) {
    this.scene = scene;
    this.extras = new Map();
    const { x0, z0, y0 } = info;
    const g = new THREE.Group();
    g.position.set(x0, y0 + 1, z0); // local units = blocks, floor top at y = 0
    this.g = g;
    // beds by the north wall: a big one and a small one
    bed(g, 2.0, 1.0, 1.9, 2.6, '#ff8fb8', '#ffd1e3');
    bed(g, 4.5, 1.0, 1.0, 2.2, '#3a86ff', '#a9d1ff');
    box(g, 0.6, 0.55, 0.6, '#a8723f', 3.45, 0.28, 1.35);       // night table
    box(g, 0.2, 0.3, 0.2, '#ffd23f', 3.45, 0.7, 1.35);         // little lamp
    // rug
    box(g, 4.4, 0.03, 3.2, '#8e5be8', 7.0, 0.015, 5.2);
    box(g, 3.8, 0.035, 2.6, '#c9a8ff', 7.0, 0.02, 5.2);
    // table and four chairs
    box(g, 2.0, 0.08, 1.2, '#c88a4f', 10.5, 0.8, 2.3);
    for (const [lx, lz] of [[9.6, 1.8], [11.4, 1.8], [9.6, 2.8], [11.4, 2.8]]) box(g, 0.1, 0.78, 0.1, '#8a5a2b', lx, 0.39, lz);
    box(g, 0.5, 0.06, 0.5, '#ffffff', 10.1, 0.87, 2.3); box(g, 0.24, 0.12, 0.24, '#ff7f50', 10.9, 0.9, 2.3); // plate and a cake
    chair(g, 10.0, 1.3, 0); chair(g, 11.0, 1.3, 0); chair(g, 10.0, 3.3, Math.PI); chair(g, 11.0, 3.3, Math.PI);
    // fridge and a plant by the east wall
    box(g, 0.9, 1.9, 0.8, '#f4f6f8', 13.4, 0.95, 1.5); box(g, 0.05, 0.5, 0.05, '#8d99ae', 12.93, 1.3, 1.8);
    box(g, 0.45, 0.4, 0.45, '#c0703a', 13.5, 0.2, 8.4); box(g, 0.7, 0.8, 0.7, '#3fae58', 13.5, 0.8, 8.4);
    // sofa by the south wall, looking at the room
    const sofa = '#2ec4b6';
    box(g, 3.0, 0.45, 0.9, sofa, 3.5, 0.3, 9.4); box(g, 3.0, 0.8, 0.25, sofa, 3.5, 0.6, 9.85);
    box(g, 0.25, 0.65, 0.9, sofa, 1.9, 0.4, 9.4); box(g, 0.25, 0.65, 0.9, sofa, 5.1, 0.4, 9.4);
    box(g, 0.55, 0.3, 0.12, '#ffd23f', 2.7, 0.65, 9.65); box(g, 0.55, 0.3, 0.12, '#ff8fb8', 4.3, 0.65, 9.65); // cushions
    // bookshelf by the west wall
    box(g, 0.45, 2.0, 1.6, '#8a5a2b', 1.25, 1.0, 6.8);
    const books = ['#e84a5f', '#3a86ff', '#ffbe0b', '#06d6a0', '#8338ec', '#ff7f50'];
    for (let s = 0; s < 3; s++) for (let i = 0; i < 6; i++) box(g, 0.3, 0.38, 0.16, books[(i + s * 2) % 6], 1.32, 0.35 + s * 0.62, 6.2 + i * 0.22);
    // soft beds for the pets
    this.petSpots = [];
    const pets = [[7.2, 8.9, 0.42, '#ffbe0b'], [8.4, 9.0, 0.42, '#ff8fb8'], [9.6, 8.9, 0.42, '#90be6d'], [11.4, 8.6, 0.65, '#e84a5f']];
    for (const [x, z, r, c] of pets) { petBed(g, x, z, r, c); this.petSpots.push(new THREE.Vector3(x0 + x, y0 + 1.2, z0 + z)); }
    scene.add(g);
    // where you can lie down: the middle of each bed, in world space
    this.beds = [new THREE.Vector3(x0 + 2.0, y0 + 1, z0 + 2.3), new THREE.Vector3(x0 + 4.5, y0 + 1, z0 + 2.1)];
    this.wake = new THREE.Vector3(x0 + 3.3, y0 + 1, z0 + 4.2); // where you stand up in the morning
  }

  // furniture bought in the shop, each in its own place
  addExtra(id) {
    if (this.extras.has(id)) return;
    const e = new THREE.Group(); this.g.add(e); this.extras.set(id, e);
    if (id === 'tv') { box(e, 1.2, 0.5, 0.45, '#8a5a2b', 6.2, 0.25, 1.0); box(e, 1.3, 0.75, 0.08, '#1b1b1b', 6.2, 0.95, 0.9); this.screen = box(e, 1.18, 0.63, 0.02, '#3a86ff', 6.2, 0.95, 0.95); this.screen.material = new THREE.MeshBasicMaterial({ color: '#3a86ff' }); }
    if (id === 'aquarium') { box(e, 1.1, 0.5, 0.55, '#33415c', 8.2, 0.25, 1.0); const w = box(e, 1.0, 0.6, 0.5, '#5ec8ff', 8.2, 0.8, 1.0); w.material = new THREE.MeshLambertMaterial({ color: '#5ec8ff', transparent: true, opacity: 0.55 }); this.fish = [['#ff7f50', 0], ['#ffd23f', 2], ['#f15bb5', 4]].map(([c, ph]) => { const f = box(e, 0.14, 0.08, 0.05, c, 8.2, 0.8, 1.0); f.userData.ph = ph; return f; }); }
    if (id === 'piano') { const p = new THREE.Group(); p.position.set(13.2, 0, 6.6); p.rotation.y = -Math.PI / 2; e.add(p); box(p, 1.4, 1.0, 0.5, '#1b1b1b', 0, 0.5, 0); box(p, 1.3, 0.05, 0.25, '#ffffff', 0, 0.75, 0.35); for (let i = 0; i < 8; i++) box(p, 0.05, 0.06, 0.14, '#1b1b1b', -0.56 + i * 0.16, 0.79, 0.3); box(p, 0.6, 0.45, 0.35, '#8a5a2b', 0, 0.22, 0.75); }
    if (id === 'catTree') { box(e, 0.8, 0.1, 0.8, '#c9a8ff', 6.2, 0.05, 9.2); box(e, 0.16, 1.6, 0.16, '#d2a96a', 6.2, 0.8, 9.2); box(e, 0.6, 0.12, 0.6, '#c9a8ff', 6.2, 0.9, 9.2); box(e, 0.7, 0.4, 0.7, '#c9a8ff', 6.2, 1.75, 9.2); box(e, 0.3, 0.25, 0.05, '#5c4033', 6.2, 1.7, 9.56); }
    if (id === 'lamp') { box(e, 0.4, 0.06, 0.4, '#33415c', 1.3, 0.03, 4.3); box(e, 0.06, 1.6, 0.06, '#33415c', 1.3, 0.8, 4.3); const s = box(e, 0.5, 0.4, 0.5, '#fff3c4', 1.3, 1.75, 4.3); s.material = new THREE.MeshBasicMaterial({ color: '#fff3c4' }); }
    if (id === 'pictures') { for (const [x, c] of [[2.6, '#ffbe0b'], [4.4, '#06d6a0']]) { box(e, 0.9, 0.7, 0.05, '#8a5a2b', x, 1.75, 10.45); box(e, 0.75, 0.55, 0.02, c, x, 1.75, 10.42); box(e, 0.25, 0.25, 0.01, '#ffffff', x - 0.1, 1.8, 10.405); } }
  }

  update(dt) {
    this.t = (this.t || 0) + dt;
    if (this.screen) this.screen.material.color.setHSL((this.t * 0.15) % 1, 0.7, 0.55);
    if (this.fish) for (const f of this.fish) { const a = this.t * 0.8 + f.userData.ph; f.position.x = 8.2 + Math.sin(a) * 0.38; f.position.y = 0.75 + Math.sin(a * 1.7) * 0.12; f.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI; }
  }

  nearBed(pos) {
    for (const b of this.beds) if (Math.hypot(b.x - pos.x, b.z - pos.z) < 1.9 && Math.abs(b.y - pos.y) < 1.5) return b;
    return null;
  }

  dispose() { this.scene.remove(this.g); }
}
