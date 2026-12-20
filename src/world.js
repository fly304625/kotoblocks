// Voxel world: an island surrounded by sea. Original code, MIT.
import * as THREE from 'three';
import { B, BLOCKS, isOpaque, isSolid } from './blocks.js';
import { mulberry32, makeNoise2D, fbm, hash2 } from './noise.js';

export const LOCATIONS = ['city', 'metro', 'island', 'snow'];
const SEA = 12;
import { tileUV } from './textures.js';
import { METRO } from './metro.js';

export const CHUNK = 16;
export const CHUNKS = 12; // 12x12 chunks
export const SIZE = CHUNK * CHUNKS; // 192
export const HEIGHT = 48;
export const G = 10; // ground level
export const ROADS = [2, 32, 62, 92, 122, 152, 182]; // road strips, 5 wide
export const ROAD_W = 5;
export const LOTS = [7, 37, 67, 97, 127, 157]; // city blocks, 25 wide (2-tile sidewalk ring)
export const LOT_W = 25;
export const METRO_SIZE = 384, METRO_HEIGHT = 64;
export const METRO_ROADS = Array.from({ length: 13 }, (_, i) => 2 + i * 30);
export const METRO_LOTS = Array.from({ length: 12 }, (_, i) => 7 + i * 30);
export const HOME_W = 15, HOME_D = 11;

// face definitions: normal, corners BL, BR, TR, TL (as seen from outside)
const FACES = [
  { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], side: 1 },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], side: 1 },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], side: 0 },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], side: 2 },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], side: 1 },
  { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], side: 1 },
];
const AO_LEVELS = [0.45, 0.65, 0.82, 1.0];

export class World {
  constructor(seed, edits = [], loc = 'city') {
    this.seed = seed;
    this.loc = loc;
    // the megacity is four times as big as the other places and taller
    const big = loc === 'metro';
    this.urban = loc === 'city' || big;
    this.size = big ? METRO_SIZE : SIZE;
    this.height = big ? METRO_HEIGHT : HEIGHT;
    this.chunks = this.size / CHUNK;
    this.roads = big ? METRO_ROADS : ROADS;
    this.lots = big ? METRO_LOTS : LOTS;
    this.mid = big ? 5 : 2; // the lot with the central square
    this.landmarks = [];
    this.data = new Uint8Array(this.size * this.size * this.height);
    this.edits = new Map(edits);
    this.meshes = new Map();
    this.dirty = new Set();
    this.generate();
    for (const [i, b] of this.edits) this.data[i] = b;
  }

  roadAt(v) { for (const r of this.roads) if (v >= r && v < r + ROAD_W) return r; return -1; }
  lotAt(v) { const L = this.lots; for (let i = 0; i < L.length; i++) if (v >= L[i] && v < L[i] + LOT_W) return i; return -1; }

  idx(x, y, z) { return (y * this.size + z) * this.size + x; }
  inside(x, y, z) { return x >= 0 && z >= 0 && y >= 0 && x < this.size && z < this.size && y < this.height; }

  get(x, y, z) {
    if (y < 0) return B.STONE;
    if (!this.inside(x, y, z)) return B.AIR;
    return this.data[this.idx(x, y, z)];
  }

  // for physics: outside horizontal bounds is a wall
  solidAt(x, y, z) {
    if (x < 0 || z < 0 || x >= this.size || z >= this.size) return true;
    if (y < 0) return true;
    if (y >= this.height) return false;
    return isSolid(this.data[this.idx(x, y, z)]);
  }

  set(x, y, z, b) {
    if (!this.inside(x, y, z)) return false;
    const i = this.idx(x, y, z);
    this.data[i] = b;
    this.edits.set(i, b);
    if (this.onChange) this.onChange(x, z);
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    this.markDirty(cx, cz);
    const lx = x - cx * CHUNK, lz = z - cz * CHUNK;
    if (lx === 0) this.markDirty(cx - 1, cz);
    if (lx === CHUNK - 1) this.markDirty(cx + 1, cz);
    if (lz === 0) this.markDirty(cx, cz - 1);
    if (lz === CHUNK - 1) this.markDirty(cx, cz + 1);
    if (lx === 0 && lz === 0) this.markDirty(cx - 1, cz - 1);
    if (lx === CHUNK - 1 && lz === CHUNK - 1) this.markDirty(cx + 1, cz + 1);
    if (lx === 0 && lz === CHUNK - 1) this.markDirty(cx - 1, cz + 1);
    if (lx === CHUNK - 1 && lz === 0) this.markDirty(cx + 1, cz - 1);
    return true;
  }

  markDirty(cx, cz) {
    if (cx >= 0 && cz >= 0 && cx < this.chunks && cz < this.chunks) this.dirty.add(cx + ',' + cz);
  }

  generate() {
    if (this.urban) this.generateCity();
    else this.generateNature();
  }

  // ---------- island and snowy valley ----------
  heightAt(x, z) {
    const n = this.noise;
    const cx = x - this.size / 2, cz = z - this.size / 2;
    const d = Math.sqrt(cx * cx + cz * cz) / (this.size / 2); // 0 centre .. 1 edge
    const hills = fbm(n, x / 40, z / 40, 4);
    if (this.loc === 'snow') {
      // a valley with a frozen lake, ringed by tall mountains
      const ring = Math.pow(Math.max(0, d - 0.55) / 0.45, 1.6) * 30;
      const lake = Math.max(0, 1 - Math.hypot(cx + 20, cz - 15) / 26) * 9;
      const peaks = Math.max(0, fbm(n, x / 45 + 100, z / 45 - 100, 3)) * 18;
      const h = SEA + 3 + hills * 6 + ring + peaks * Math.min(1, d * 1.4) - lake;
      return Math.max(2, Math.min(this.height - 6, Math.floor(h)));
    }
    const shape = fbm(n, x / 90 + 50, z / 90 + 50, 3) * 0.6;
    const island = 1 - Math.pow(Math.min(1, d + shape * 0.6), 2.2);
    const mountain = Math.max(0, fbm(n, x / 60 + 100, z / 60 - 100, 3)) * 34;
    const h = SEA - 6 + island * 14 + hills * 8 + mountain * island;
    return Math.max(2, Math.min(this.height - 8, Math.floor(h)));
  }

  generateNature() {
    this.noise = makeNoise2D(this.seed);
    const snow = this.loc === 'snow';
    const heights = new Int16Array(this.size * this.size);
    for (let z = 0; z < this.size; z++) for (let x = 0; x < this.size; x++) {
      const h = this.heightAt(x, z);
      heights[z * this.size + x] = h;
      for (let y = 0; y <= Math.max(h, SEA); y++) {
        let b;
        if (y > h) b = snow && y === SEA ? B.ICE : B.WATER;
        else if (y === h) {
          if (snow) b = h > 34 ? B.STONE : B.SNOW;
          else if (h <= SEA + 1) b = B.SAND;
          else if (h > 30) b = B.SNOW;
          else b = B.GRASS;
        } else if (y > h - 4) b = snow ? B.DIRT : h <= SEA + 1 ? B.SAND : B.DIRT;
        else b = B.STONE;
        this.data[this.idx(x, y, z)] = b;
      }
    }
    // trees
    const ground = snow ? B.SNOW : B.GRASS;
    for (let z = 3; z < this.size - 3; z++) for (let x = 3; x < this.size - 3; x++) {
      const h = heights[z * this.size + x];
      if (this.data[this.idx(x, h, z)] !== ground || h > 30) continue;
      if (Math.hypot(x - this.size / 2, z - this.size / 2) < 9) continue; // open meadow at the spawn
      const forest = fbm(this.noise, x / 30 + 300, z / 30, 2);
      const chance = forest > 0.1 ? 0.04 : 0.006;
      if (hash2(x, z, this.seed) > chance) continue;
      if (snow) { this.pine(x, h, z); continue; }
      const th = 4 + Math.floor(hash2(x, z, this.seed + 1) * 3);
      for (let y = h + 1; y <= h + th; y++) this.data[this.idx(x, y, z)] = B.LOG;
      const top = h + th;
      for (let dy = -2; dy <= 1; dy++) {
        const r = dy >= 0 ? 1 : 2;
        for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
          if (Math.abs(dx) === r && Math.abs(dz) === r && hash2(x + dx, z + dz + dy, this.seed) > 0.5) continue;
          const xx = x + dx, yy = top + dy, zz = z + dz;
          if (this.inside(xx, yy, zz) && this.data[this.idx(xx, yy, zz)] === B.AIR) this.data[this.idx(xx, yy, zz)] = B.LEAVES;
        }
      }
    }
    if (snow) this.snowman(this.size / 2 + 4, this.size / 2 - 3);
    // a cosy home near the start, on the flattest dry spot close to the middle
    const site = this.homeSite();
    if (site) {
      this.home(site.x, site.z, site.y, snow);
      this.spawnOverride = { x: site.x + HOME_W + 2.5, y: site.y + 1, z: site.z + 5.5, yaw: Math.PI / 2 };
    }
  }

  homeSite() {
    const c = this.size / 2;
    for (let r = 0; r < 60; r += 2) for (let a = 0; a < 24; a++) {
      const x = Math.floor(c + Math.cos(a / 24 * Math.PI * 2) * r) - 8, z = Math.floor(c + Math.sin(a / 24 * Math.PI * 2) * r) - 6;
      let lo = 99, hi = 0, ok = true;
      for (let dx = -1; dx <= HOME_W + 4 && ok; dx++) for (let dz = -1; dz <= HOME_D && ok; dz++) {
        const h = this.heightAt(x + dx, z + dz);
        if (h <= SEA + 1) ok = false;
        lo = Math.min(lo, h); hi = Math.max(hi, h);
      }
      if (ok && hi - lo <= 3) return { x, z, y: Math.round((lo + hi) / 2) };
    }
    return null;
  }

  // The home: a hollow house, 15 x 11, door on the east (+x) side. Furniture meshes come from home.js.
  // y0 is the floor level; the house stands on a levelled pad.
  home(x0, z0, y0, snow) {
    const S = (x, y, z, b) => this.S2(x, y, z, b);
    const W = HOME_W, D = HOME_D, H = 5;
    const ground = this.urban ? B.SIDEWALK : snow ? B.SNOW : B.GRASS;
    // level the pad (with a margin and a path in front of the door)
    for (let x = x0 - 1; x <= x0 + W + 3; x++) for (let z = z0 - 1; z <= z0 + D; z++) {
      for (let y = y0 + 1; y < this.height; y++) S(x, y, z, B.AIR);
      for (let y = Math.max(1, y0 - 4); y < y0; y++) if (!isSolid(this.get(x, y, z))) S(x, y, z, B.DIRT);
      S(x, y0, z, ground);
    }
    for (let x = x0 + W; x <= x0 + W + 3; x++) for (const z of [z0 + 4, z0 + 5, z0 + 6]) S(x, y0, z, B.SIDEWALK);
    const wall = this.loc === 'snow' ? B.LOG : this.loc === 'island' ? B.PLANKS : B.BRICK;
    for (let x = x0; x < x0 + W; x++) for (let z = z0; z < z0 + D; z++) {
      S(x, y0, z, B.PLANKS);
      const ex = x === x0 || x === x0 + W - 1, ez = z === z0 || z === z0 + D - 1;
      if (!ex && !ez) continue;
      for (let lv = 1; lv <= H; lv++) {
        let b = ex && ez ? B.LOG : wall;
        const along = ex ? z - z0 : x - x0;
        if ((lv === 2 || lv === 3) && !(ex && ez)) {
          if (ez && (along === 3 || along === 4 || along === 10 || along === 11)) b = B.GLASS;
          if (x === x0 && (along === 4 || along === 6)) b = B.GLASS;
        }
        S(x, y0 + lv, z, b);
      }
    }
    // door (2 wide, 2 high) on the east wall, and a little lamp over it
    for (const z of [z0 + 4, z0 + 5]) for (let lv = 1; lv <= 2; lv++) S(x0 + W - 1, y0 + lv, z, B.DOOR);
    S(x0 + W, y0 + 4, z0 + 6, B.LAMP);
    // roof: a stepped pyramid with a glowing lamp in the ceiling
    const roof = this.loc === 'snow' ? B.SNOW : B.ROOF;
    for (let k = 0; k * 2 < D + 2; k++)
      for (let x = x0 - 1 + k; x <= x0 + W - k; x++) for (let z = z0 - 1 + k; z <= z0 + D - k; z++) S(x, y0 + H + 1 + k, z, k === 0 ? B.PLANKS : roof);
    S(x0 + 7, y0 + H, z0 + 5, B.LAMP);
    S(x0 + 3, y0 + H, z0 + 5, B.LAMP);
    this.homeInfo = { x0, z0, y0 };
  }

  pine(x, h, z) {
    const put = (xx, yy, zz, b) => { if (this.inside(xx, yy, zz) && this.data[this.idx(xx, yy, zz)] === B.AIR) this.data[this.idx(xx, yy, zz)] = b; };
    const th = 6 + Math.floor(hash2(x, z, this.seed + 1) * 3);
    for (let y = h + 1; y <= h + th; y++) this.data[this.idx(x, y, z)] = B.LOG;
    for (let k = 0; k < th - 1; k++) {
      const y = h + th - k;
      const r = k === 0 ? 0 : Math.min(3, Math.floor((k + 1) / 2));
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        if (Math.abs(dx) + Math.abs(dz) > r + 1) continue;
        put(x + dx, y, z + dz, B.LEAVES);
        if (k % 2 === 0 || r === 0) put(x + dx, y + 1, z + dz, B.SNOW);
      }
    }
    put(x, h + th + 1, z, B.SNOW);
  }

  snowman(x, z) {
    const y = this.surfaceY(x, z);
    for (let dy = 0; dy < 3; dy++) this.S2(x, y + dy, z, B.SNOW);
    this.S2(x, y + 3, z, B.SNOW);
    this.S2(x, y + 2, z + 1, B.SUN); // a sunny nose
  }

  S2(x, y, z, b) { if (this.inside(x, y, z)) this.data[this.idx(x, y, z)] = b; }

  // ---------- city generation ----------
  generateCity() {
    const d = this.data;
    const rand = mulberry32(this.seed);
    this.rand = rand;
    const S = (x, y, z, b) => { if (this.inside(x, y, z)) d[this.idx(x, y, z)] = b; };
    this.S = S;
    for (let z = 0; z < this.size; z++) for (let x = 0; x < this.size; x++) {
      for (let y = 0; y < G; y++) S(x, y, z, y < G - 3 ? B.STONE : B.DIRT);
      const rx = this.roadAt(x), rz = this.roadAt(z), lx = this.lotAt(x), lz = this.lotAt(z);
      let top = B.GRASS;
      if (rx >= 0 || rz >= 0) {
        top = B.ASPHALT;
        if (rz >= 0 && rx < 0) { // road along x
          if (z === rz + 2 && ((x >> 1) & 1)) top = B.LINE_X;
          if (lx >= 0) { const o = x - this.lots[lx]; if (o <= 1 || o >= LOT_W - 2) top = B.ZEBRA_X; }
        } else if (rx >= 0 && rz < 0) { // road along z
          if (x === rx + 2 && ((z >> 1) & 1)) top = B.LINE_Z;
          if (lz >= 0) { const o = z - this.lots[lz]; if (o <= 1 || o >= LOT_W - 2) top = B.ZEBRA_Z; }
        }
      } else if (lx >= 0 && lz >= 0) {
        const ox = x - this.lots[lx], oz = z - this.lots[lz];
        if (ox <= 1 || oz <= 1 || ox >= LOT_W - 2 || oz >= LOT_W - 2) top = B.SIDEWALK;
      }
      S(x, G, z, top);
    }
    if (this.loc === 'metro') { this.generateMetro(); return; }
    // lots
    this.lotKinds = [];
    for (let li = 0; li < this.lots.length; li++) {
      this.lotKinds[li] = [];
      for (let lj = 0; lj < this.lots.length; lj++) {
        const x0 = this.lots[li], z0 = this.lots[lj];
        // street lamps on the outer sidewalk row
        for (const o of [4, 12, 20]) {
          this.lamp(x0 + o, z0); this.lamp(x0 + o, z0 + LOT_W - 1);
          this.lamp(x0, z0 + o); this.lamp(x0 + LOT_W - 1, z0 + o);
        }
        const ix = x0 + 2, iz = z0 + 2; // inner 21x21
        // downtown in the middle: the closer to the centre, the taller and denser
        const ring = Math.max(Math.abs(li - 2.5), Math.abs(lj - 2.5)); // 0.5 centre .. 2.5 edge
        let kind;
        const r = rand();
        if (li === 2 && lj === 2) kind = 'square';
        else if (li === 2 && lj === 1) kind = 'airfield';
        else if (li === 1 && lj === 2) kind = 'home';
        else if (ring < 1) kind = 'tower';
        else if (ring < 2) kind = r < 0.55 ? 'tower' : r < 0.94 ? 'quads' : 'park';
        else kind = r < 0.2 ? 'tower' : r < 0.92 ? 'quads' : 'park';
        this.lotKinds[li][lj] = kind;
        if (kind === 'square') this.square(ix, iz);
        else if (kind === 'airfield') this.airfield(ix, iz);
        else if (kind === 'home') { this.plaza(ix, iz, 21, 21); this.home(ix + 2, iz + 5, G, false); for (const [tx, tz] of [[ix + 2, iz + 1], [ix + 9, iz + 1], [ix + 2, iz + 19], [ix + 9, iz + 19]]) { this.S(tx, G, tz, B.GRASS); this.tree(tx, tz); } }
        else if (kind === 'park') this.park(ix, iz, false);
        else if (kind === 'tower') {
          this.plaza(ix, iz, 21, 21);
          const hTall = ring < 1 ? 27 + Math.floor(rand() * 3) * 3 : ring < 2 ? 15 + Math.floor(rand() * 4) * 3 : 12 + Math.floor(rand() * 3) * 3;
          const style = Math.floor(rand() * 4);
          if (ring >= 1 && rand() < 0.4) {
            // two slimmer towers side by side
            const h2 = Math.max(9, hTall - 3 * Math.floor(rand() * 3));
            this.tower(ix + 1, iz + 3, 9, 13, hTall, style);
            this.tower(ix + 11, iz + 3, 9, 13, h2, (style + 1) % 4);
          } else {
            const w = 13 + Math.floor(rand() * 4), dd = 13 + Math.floor(rand() * 4);
            const bx = ix + Math.floor((21 - w) / 2), bz = iz + Math.floor((21 - dd) / 2);
            this.tower(bx, bz, w, dd, hTall, style);
          }
          // a few city details on the plaza
          this.lamp(ix + 1, iz + 1); this.lamp(ix + 19, iz + 1);
        } else {
          this.plaza(ix, iz, 21, 21);
          for (let qx = 0; qx < 2; qx++) for (let qz = 0; qz < 2; qz++) {
            const qx0 = ix + qx * 11, qz0 = iz + qz * 11;
            const door = qz === 0 ? 3 : 1; // 3: -z side, 1: +z side
            const rr = rand();
            if (rr < 0.4) this.house(qx0 + 1, qz0 + 1, 8, 8, door);
            else if (rr < 0.9) this.shop(qx0 + 1, qz0 + 1, 8, 8, door);
            else this.yard(qx0, qz0, 10);
          }
        }
      }
    }
  }

  // a small airfield: a runway with markings and a windsock; the plane waits here
  airfield(x0, z0) {
    const S = this.S;
    for (let x = 0; x < 21; x++) for (let z = 0; z < 21; z++) {
      let b = z >= 6 && z <= 14 ? B.ASPHALT : B.GRASS;
      if (z === 10 && x % 4 < 2) b = B.LINE_X;
      if ((z === 6 || z === 14)) b = B.SIDEWALK;
      S(x0 + x, G, z0 + z, b);
    }
    for (let y = G + 1; y <= G + 4; y++) S(x0 + 1, y, z0 + 1, B.CONCRETE);
    S(x0 + 2, G + 4, z0 + 1, B.CANDY); S(x0 + 3, G + 4, z0 + 1, B.PLASTER); S(x0 + 4, G + 4, z0 + 1, B.CANDY);
    for (const x of [0, 5, 10, 15, 20]) { S(x0 + x, G + 1, z0 + 5, B.LAMP); S(x0 + x, G + 1, z0 + 15, B.LAMP); }
    this.planeSpot = { x: x0 + 10.5, y: G + 1, z: z0 + 10.5, h: Math.PI / 2 };
  }

  // central square with a fountain, benches, flower beds and lamps
  square(x0, z0) {
    const S = this.S;
    for (let x = 0; x < 21; x++) for (let z = 0; z < 21; z++) {
      const chk = ((x >> 1) + (z >> 1)) & 1;
      S(x0 + x, G, z0 + z, chk ? B.SIDEWALK : B.STONE);
    }
    const cx = x0 + 10, cz = z0 + 10;
    // fountain: round basin, water, a pillar with a glowing top and falling water
    for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) {
      const d2 = dx * dx + dz * dz;
      if (d2 > 18) continue;
      if (d2 > 11) S(cx + dx, G + 1, cz + dz, B.CONCRETE);
      else { S(cx + dx, G, cz + dz, B.WATER); S(cx + dx, G - 1, cz + dz, B.CONCRETE); }
    }
    for (let y = G; y <= G + 3; y++) S(cx, y, cz, B.CONCRETE);
    S(cx, G + 4, cz, B.LAMP);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) S(cx + dx, G + 3, cz + dz, B.WATER);
    // flower beds in the corners and benches facing the fountain
    for (const [fx, fz] of [[1, 3], [17, 3], [1, 15], [17, 15]]) { // the rows at the north and south edge stay free for parked cars
      for (let dx = 0; dx < 3; dx++) for (let dz = 0; dz < 3; dz++) {
        S(x0 + fx + dx, G, z0 + fz + dz, B.GRASS);
        if ((dx + dz) % 2 === 0) S(x0 + fx + dx, G + 1, z0 + fz + dz, (dx + dz) % 4 === 0 ? B.CANDY : B.SUN);
      }
    }
    for (const [bx, bz, along] of [[cx - 2, z0 + 3, 'x'], [cx - 2, z0 + 17, 'x'], [x0 + 3, cz - 2, 'z'], [x0 + 17, cz - 2, 'z']])
      for (let k = 0; k < 5; k++) S(along === 'x' ? bx + k : bx, G + 1, along === 'x' ? bz : bz + k, B.PLANKS);
    for (const [lx, lz] of [[5, 5], [15, 5], [5, 15], [15, 15]]) this.lamp(x0 + lx, z0 + lz);
  }

  lamp(x, z) { for (let y = G + 1; y <= G + 3; y++) this.S(x, y, z, B.CONCRETE); this.S(x, G + 4, z, B.LAMP); }

  tree(x, z) {
    const h = G;
    const th = 3 + Math.floor(this.rand() * 3);
    for (let y = h + 1; y <= h + th; y++) this.S(x, y, z, B.LOG);
    const top = h + th;
    for (let dy = -1; dy <= 1; dy++) {
      const r = dy === 1 ? 1 : 2;
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        if (Math.abs(dx) === r && Math.abs(dz) === r && this.rand() > 0.5) continue;
        const xx = x + dx, yy = top + dy, zz = z + dz;
        if (this.inside(xx, yy, zz) && this.data[this.idx(xx, yy, zz)] === B.AIR) this.data[this.idx(xx, yy, zz)] = B.LEAVES;
      }
    }
  }

  plaza(x0, z0, w, d) { for (let x = x0; x < x0 + w; x++) for (let z = z0; z < z0 + d; z++) this.S(x, G, z, B.SIDEWALK); }

  yard(x0, z0, n) { // a little courtyard: a lawn, one tree and a bench
    for (let x = 2; x < n - 2; x++) for (let z = 2; z < n - 2; z++) this.S(x0 + x, G, z0 + z, B.GRASS);
    this.tree(x0 + (n >> 1), z0 + (n >> 1));
    for (let k = 3; k < n - 3; k++) this.S(x0 + k, G + 1, z0 + 1, B.PLANKS);
  }

  park(x0, z0, spawnPark) {
    const rand = this.rand;
    // paths in a cross
    for (let i = 0; i < 21; i++) { this.S(x0 + 10, G, z0 + i, B.SIDEWALK); this.S(x0 + i, G, z0 + 10, B.SIDEWALK); }
    // pond
    const px = x0 + 4, pz = z0 + 4;
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
      if (dx * dx + dz * dz > 10) continue;
      this.S(px + dx, G, pz + dz, B.WATER);
      if (dx * dx + dz * dz < 5) this.S(px + dx, G - 1, pz + dz, B.WATER);
    }
    // sandbox with plank edge
    const sx = x0 + 14, sz = z0 + 14;
    for (let dx = 0; dx < 5; dx++) for (let dz = 0; dz < 5; dz++) {
      const edge = dx === 0 || dz === 0 || dx === 4 || dz === 4;
      this.S(sx + dx, G, sz + dz, B.SAND);
      if (edge) this.S(sx + dx, G + 1, sz + dz, B.PLANKS);
    }
    // trees, avoiding the paths, pond, sandbox and the spawn corner
    for (let k = 0; k < 7; k++) {
      const tx = x0 + 1 + Math.floor(rand() * 19), tz = z0 + 1 + Math.floor(rand() * 19);
      if (Math.abs(tx - x0 - 10) < 3 || Math.abs(tz - z0 - 10) < 3) continue;
      if (Math.hypot(tx - px, tz - pz) < 5) continue;
      if (tx >= sx - 2 && tz >= sz - 2) continue;
      if (spawnPark && tx > x0 + 12) continue;
      this.tree(tx, tz);
    }
  }

  // hollow building with floors every 3 levels and a small staircase
  shell(x0, z0, w, d, h, wall, floor, door) {
    const S = this.S;
    for (let x = x0; x < x0 + w; x++) for (let z = z0; z < z0 + d; z++) {
      S(x, G, z, floor);
      for (let lv = 0; lv < h; lv++) {
        const y = G + 1 + lv;
        const ex = x === x0 || x === x0 + w - 1, ez = z === z0 || z === z0 + d - 1;
        if (ex || ez) S(x, y, z, wall(x, z, lv, ex && ez, ex ? z - z0 : x - x0, ex ? d : w));
        else if (lv > 0 && lv % 3 === 0 && lv < h) S(x, y, z, floor);
      }
    }
    // staircase along the back inner wall
    const bz = door === 3 ? z0 + d - 2 : z0 + 1;
    for (let L = 0; L + 3 < h; L += 3) {
      for (let k = 0; k < 3; k++) S(x0 + 1 + k, G + 1 + L + k, bz, floor);
      for (let k = 1; k < 3; k++) S(x0 + 1 + k, G + 1 + L + 3, bz, B.AIR);
      for (let k = 1; k < 3; k++) S(x0 + 1 + k, G + 1 + L + 3, bz + (door === 3 ? -1 : 1), B.AIR);
    }
    // door (2 high, 2 wide) and a path to the sidewalk
    const dx = x0 + Math.floor(w / 2) - 1;
    const dz = door === 3 ? z0 : z0 + d - 1;
    const step = door === 3 ? -1 : 1;
    for (let i = 0; i < 2; i++) for (let lv = 0; lv < 2; lv++) S(dx + i, G + 1 + lv, dz, B.AIR);
    for (let k = 1; k < 4; k++) for (let i = 0; i < 2; i++) {
      const z = dz + step * k;
      if (this.get(dx + i, G, z) === B.GRASS) S(dx + i, G, z, B.SIDEWALK);
    }
  }

  house(x0, z0, w, d, door) {
    const rand = this.rand;
    const wallB = [B.PLASTER, B.BRICK, B.PLANKS, B.PLASTER][Math.floor(rand() * 4)];
    const h = 6;
    this.shell(x0, z0, w, d, h, (x, z, lv, corner, along) => {
      if (corner) return wallB === B.PLANKS ? B.LOG : wallB;
      if (lv % 3 === 1 && along % 3 === 1 && along > 0) return B.GLASS;
      return wallB;
    }, B.PLANKS, door);
    // stepped roof
    const roofB = wallB === B.BRICK ? B.ROOF : B.BRICK;
    for (let k = 0; k * 2 < Math.min(w, d); k++)
      for (let x = x0 + k; x < x0 + w - k; x++) for (let z = z0 + k; z < z0 + d - k; z++) this.S(x, G + 1 + h + k, z, roofB);
  }

  shop(x0, z0, w, d, door) {
    const rand = this.rand;
    const wallB = [B.CANDY, B.SUN, B.BLUE, B.PLASTER][Math.floor(rand() * 4)];
    const h = 6;
    const frontZ = door === 3 ? z0 : z0 + d - 1;
    this.shell(x0, z0, w, d, h, (x, z, lv, corner, along) => {
      if (corner) return B.CONCRETE;
      if (z === frontZ && lv < 3) return B.GLASS;
      if (lv % 3 === 1 && along % 2 === 1) return B.GLASS;
      return wallB;
    }, B.CONCRETE, door);
    for (let x = x0; x < x0 + w; x++) for (let z = z0; z < z0 + d; z++) {
      this.S(x, G + 1 + h, z, B.ROOF);
      if (x === x0 || z === z0 || x === x0 + w - 1 || z === z0 + d - 1) this.S(x, G + 2 + h, z, wallB);
    }
    // a glowing sign over the shop window
    for (let x = x0 + 2; x < x0 + w - 2; x++) this.S(x, G + 4, frontZ + (door === 3 ? -1 : 1), B.LAMP);
  }

  tower(x0, z0, w, d, h, style) {
    // 0 concrete office, 1 plaster flats, 2 glass skyscraper, 3 brick flats
    const wallB = [B.CONCRETE, B.PLASTER, B.BLUE, B.BRICK][style % 4];
    this.shell(x0, z0, w, d, h, (x, z, lv, corner, along) => {
      if (corner) return style === 2 ? B.CONCRETE : wallB;
      if (style === 2) return lv % 3 === 0 && lv > 0 ? B.CONCRETE : B.WINDOW;
      if (lv % 3 === 0) return wallB;
      if (style === 1 || style === 3) return along % 3 === 0 ? wallB : B.WINDOW;
      return B.WINDOW;
    }, B.CONCRETE, 3);
    if (h >= 27) { // antenna with a light on the tallest towers
      const ax = x0 + (w >> 1), az = z0 + (d >> 1);
      for (let y = G + 2 + h; y < Math.min(this.height - 1, G + 6 + h); y++) this.S(ax, y, az, B.CONCRETE);
      this.S(ax, Math.min(this.height - 1, G + 6 + h), az, B.LAMP);
    }
    for (let x = x0; x < x0 + w; x++) for (let z = z0; z < z0 + d; z++) {
      this.S(x, G + 1 + h, z, B.ROOF);
      if (x === x0 || z === z0 || x === x0 + w - 1 || z === z0 + d - 1) this.S(x, G + 2 + h, z, wallB);
    }
  }

  surfaceY(x, z) { // first air above the topmost solid block
    x = Math.floor(x); z = Math.floor(z);
    for (let y = this.height - 1; y >= 0; y--) if (isSolid(this.get(x, y, z))) return y + 1;
    return 0;
  }

  // nearest standing spot at (x, z) close to height y
  groundNear(x, y, z) {
    x = Math.floor(x); z = Math.floor(z);
    for (let yy = Math.min(this.height - 2, Math.floor(y) + 3); yy >= 1; yy--)
      if (isSolid(this.get(x, yy - 1, z)) && !isSolid(this.get(x, yy, z)) && !isSolid(this.get(x, yy + 1, z))) return yy;
    return this.surfaceY(x, z);
  }

  findSpawn() {
    this.spawnYaw = -Math.PI / 2;
    // city: on the central square, looking down the main street at the skyscrapers
    if (this.loc === 'city') return new THREE.Vector3(this.lots[2] + 18.5, G + 1, this.lots[2] + 10.5);
    // megacity: on the west side of the central square, looking at the school across the street
    if (this.loc === 'metro') { this.spawnYaw = Math.PI / 2; return new THREE.Vector3(this.lots[this.mid] + 3.5, G + 1, this.lots[this.mid] + 8.5); }
    this.spawnYaw = 0;
    if (this.spawnOverride) { const o = this.spawnOverride; this.spawnYaw = o.yaw; return new THREE.Vector3(o.x, o.y, o.z); }
    const c = this.size / 2;
    for (let r = 0; r < this.size / 2; r++) {
      for (let a = 0; a < 16; a++) {
        const x = Math.floor(c + Math.cos(a / 16 * Math.PI * 2) * r), z = Math.floor(c + Math.sin(a / 16 * Math.PI * 2) * r);
        const y = this.surfaceY(x, z);
        const below = this.get(x, y - 1, z);
        if (y > SEA + 1 && (below === B.GRASS || below === B.SAND || below === B.SNOW)) return new THREE.Vector3(x + 0.5, y + 0.01, z + 0.5);
      }
    }
    return new THREE.Vector3(c, this.height - 2, c);
  }

  // ---------- meshing ----------
  buildAll(scene, materials) {
    this.scene = scene;
    this.materials = materials;
    for (let cz = 0; cz < this.chunks; cz++) for (let cx = 0; cx < this.chunks; cx++) this.buildChunk(cx, cz);
  }

  // hide chunks that are lost in the fog anyway (the megacity is big)
  cull(px, pz, far) {
    for (const [k, ms] of this.meshes) {
      const i = k.indexOf(','), cx = +k.slice(0, i), cz = +k.slice(i + 1);
      const dx = Math.max(0, Math.abs(px - (cx + 0.5) * CHUNK) - CHUNK / 2), dz = Math.max(0, Math.abs(pz - (cz + 0.5) * CHUNK) - CHUNK / 2);
      const v = dx * dx + dz * dz < far * far;
      for (const m of ms) m.visible = v;
    }
  }

  updateDirty() {
    for (const k of this.dirty) {
      const [cx, cz] = k.split(',').map(Number);
      this.buildChunk(cx, cz);
    }
    this.dirty.clear();
  }

  buildChunk(cx, cz) {
    const key = cx + ',' + cz;
    const old = this.meshes.get(key);
    if (old) {
      for (const m of old) { this.scene.remove(m); m.geometry.dispose(); }
    }
    const opaque = { pos: [], nor: [], uv: [], col: [], idx: [] };
    const trans = { pos: [], nor: [], uv: [], col: [], idx: [] };
    const x0 = cx * CHUNK, z0 = cz * CHUNK;
    for (let y = 0; y < this.height; y++) for (let z = z0; z < z0 + CHUNK; z++) for (let x = x0; x < x0 + CHUNK; x++) {
      const b = this.data[this.idx(x, y, z)];
      if (b === B.AIR) continue;
      const def = BLOCKS[b];
      const target = def.transparent ? trans : opaque;
      for (const f of FACES) {
        const nx = x + f.n[0], ny = y + f.n[1], nz = z + f.n[2];
        if (ny < 0) continue;
        const nb = this.get(nx, ny, nz);
        if (def.transparent) {
          if (nb === b || isOpaque(nb)) continue;
          if (b === B.WATER && nb !== B.AIR) continue;
        } else if (isOpaque(nb)) continue;
        this.addFace(target, x, y, z, f, def.tiles[f.side], !def.transparent);
      }
    }
    const meshes = [];
    if (opaque.idx.length) meshes.push(this.toMesh(opaque, this.materials.opaque));
    if (trans.idx.length) {
      const m = this.toMesh(trans, this.materials.trans);
      m.renderOrder = 1;
      meshes.push(m);
    }
    for (const m of meshes) this.scene.add(m);
    this.meshes.set(key, meshes);
  }

  addFace(t, x, y, z, f, tile, ao) {
    const base = t.pos.length / 3;
    const [u0, v0, u1, v1] = tileUV(tile);
    const uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    const aoVals = [];
    const axis = f.n[0] ? 0 : f.n[1] ? 1 : 2;
    const ta = (axis + 1) % 3, tb = (axis + 2) % 3;
    for (let i = 0; i < 4; i++) {
      const c = f.c[i];
      t.pos.push(x + c[0], y + c[1], z + c[2]);
      t.nor.push(f.n[0], f.n[1], f.n[2]);
      t.uv.push(uvs[i][0], uvs[i][1]);
      let level = 3;
      if (ao) {
        const p = [x + f.n[0], y + f.n[1], z + f.n[2]];
        const s1 = [0, 0, 0], s2 = [0, 0, 0];
        s1[ta] = c[ta] ? 1 : -1;
        s2[tb] = c[tb] ? 1 : -1;
        const o = (d) => isOpaque(this.get(p[0] + d[0], p[1] + d[1], p[2] + d[2])) ? 1 : 0;
        const a = o(s1), bb = o(s2), cc = o([s1[0] + s2[0], s1[1] + s2[1], s1[2] + s2[2]]);
        level = a && bb ? 0 : 3 - (a + bb + cc);
      }
      aoVals.push(level);
      const v = AO_LEVELS[level];
      t.col.push(v, v, v);
    }
    if (aoVals[0] + aoVals[2] < aoVals[1] + aoVals[3]) t.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
    else t.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  toMesh(t, mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(t.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(t.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(t.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(t.col, 3));
    g.setIndex(t.idx);
    g.computeBoundingSphere();
    return new THREE.Mesh(g, mat);
  }

  // ---------- ray casting (voxel DDA) ----------
  raycast(origin, dir, maxDist = 6) {
    let x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
    const stepX = Math.sign(dir.x), stepY = Math.sign(dir.y), stepZ = Math.sign(dir.z);
    const tdx = Math.abs(1 / dir.x), tdy = Math.abs(1 / dir.y), tdz = Math.abs(1 / dir.z);
    let tmx = stepX > 0 ? (x + 1 - origin.x) * tdx : (origin.x - x) * tdx;
    let tmy = stepY > 0 ? (y + 1 - origin.y) * tdy : (origin.y - y) * tdy;
    let tmz = stepZ > 0 ? (z + 1 - origin.z) * tdz : (origin.z - z) * tdz;
    let normal = [0, 0, 0], t = 0;
    while (t <= maxDist) {
      const b = this.get(x, y, z);
      if (b !== B.AIR && b !== B.WATER) return { x, y, z, block: b, normal, dist: t };
      if (tmx < tmy && tmx < tmz) { x += stepX; t = tmx; tmx += tdx; normal = [-stepX, 0, 0]; }
      else if (tmy < tmz) { y += stepY; t = tmy; tmy += tdy; normal = [0, -stepY, 0]; }
      else { z += stepZ; t = tmz; tmz += tdz; normal = [0, 0, -stepZ]; }
    }
    return null;
  }
}

// Generic AABB-vs-voxel mover used by the player, cats and creatures.
export function moveBox(world, pos, vel, halfW, height, dt) {
  let onGround = false, hitWall = false;
  const axes = ['x', 'y', 'z'];
  for (const ax of axes) {
    const delta = vel[ax] * dt;
    if (delta === 0) continue;
    pos[ax] += delta;
    const minX = Math.floor(pos.x - halfW), maxX = Math.floor(pos.x + halfW - 1e-6);
    const minY = Math.floor(pos.y), maxY = Math.floor(pos.y + height - 1e-6);
    const minZ = Math.floor(pos.z - halfW), maxZ = Math.floor(pos.z + halfW - 1e-6);
    let collided = false;
    for (let y = minY; y <= maxY && !collided; y++)
      for (let z = minZ; z <= maxZ && !collided; z++)
        for (let x = minX; x <= maxX && !collided; x++)
          if (world.solidAt(x, y, z)) collided = true;
    if (collided) {
      if (ax === 'y') {
        if (delta < 0) { pos.y = minY + 1; onGround = true; } else pos.y = maxY - height;
      } else if (ax === 'x') {
        pos.x = delta > 0 ? maxX - halfW : minX + 1 + halfW;
        hitWall = true;
      } else {
        pos.z = delta > 0 ? maxZ - halfW : minZ + 1 + halfW;
        hitWall = true;
      }
      vel[ax] = 0;
    }
  }
  return { onGround, hitWall };
}

export function inWater(world, pos) {
  return world.get(Math.floor(pos.x), Math.floor(pos.y + 0.4), Math.floor(pos.z)) === B.WATER;
}

Object.assign(World.prototype, METRO);
