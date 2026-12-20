// The megacity: a city four times as big as the first one, with a big school
// (classrooms on three floors and a swimming pool), a shopping mall, business centres
// with lifts to the roof, a central park and two forest parks. Original code, MIT.
// These are World methods (mixed into World.prototype in world.js).
import { B } from './blocks.js';

const G = 10, LOT_W = 25; // the same as in world.js

// big places that take more than one city block; the streets between their blocks are closed
export const METRO_BIG = [
  { kind: 'school', li: 4, lj: 5, w: 1, d: 2 },
  { kind: 'mall', li: 7, lj: 5, w: 1, d: 2 },
  { kind: 'bigpark', li: 5, lj: 6, w: 2, d: 2 },
  { kind: 'forest', li: 1, lj: 1, w: 2, d: 2 },
  { kind: 'forest', li: 8, lj: 8, w: 2, d: 2 },
];

// the lessons in the school, floor by floor: west room, east room, south-east room
export const SCHOOL_ROOMS = [
  ['math', 'lang', 'english'],
  ['nature', 'world', 'safety'],
  ['art', 'music', 'cats'],
];

export const METRO = {
  closeSeg(i, j, i2, j2) { this.closed.add(`${i},${j},${i2},${j2}`); this.closed.add(`${i2},${j2},${i},${j}`); },

  generateMetro() {
    const rand = this.rand, L = this.lots, N = L.length, mid = this.mid, S = this.S;
    this.closed = new Set();
    this.campus = { rooms: [], counters: [], signs: [], pools: [], areas: [] };
    this.lotKinds = Array.from({ length: N }, () => []);
    const owner = new Map();
    for (const b of METRO_BIG) {
      for (let a = 0; a < b.w; a++) for (let c = 0; c < b.d; c++) { owner.set((b.li + a) + ',' + (b.lj + c), b); this.lotKinds[b.li + a][b.lj + c] = b.kind; }
      for (let c = 1; c < b.d; c++) for (let i = b.li; i < b.li + b.w; i++) this.closeSeg(i, b.lj + c, i + 1, b.lj + c);
      for (let a = 1; a < b.w; a++) for (let j = b.lj; j < b.lj + b.d; j++) this.closeSeg(b.li + a, j, b.li + a, j + 1);
      // the closed streets become a pavement; the whole inside is cleared for the builder
      const X0 = L[b.li], Z0 = L[b.lj], X1 = L[b.li + b.w - 1] + LOT_W - 1, Z1 = L[b.lj + b.d - 1] + LOT_W - 1;
      for (let x = X0; x <= X1; x++) for (let z = Z0; z <= Z1; z++) S(x, G, z, B.SIDEWALK);
      for (let o = 4; o <= X1 - X0; o += 8) { this.lamp(X0 + o, Z0); this.lamp(X0 + o, Z1); }
      for (let o = 4; o <= Z1 - Z0; o += 8) { this.lamp(X0, Z0 + o); this.lamp(X1, Z0 + o); }
      b.ix = X0 + 2; b.iz = Z0 + 2; b.iw = X1 - X0 - 3; b.id = Z1 - Z0 - 3;
    }
    for (let li = 0; li < N; li++) for (let lj = 0; lj < N; lj++) {
      const big = owner.get(li + ',' + lj);
      if (big) { if (big.li === li && big.lj === lj) this.buildBig(big); continue; }
      const x0 = L[li], z0 = L[lj];
      for (const o of [4, 12, 20]) {
        this.lamp(x0 + o, z0); this.lamp(x0 + o, z0 + LOT_W - 1);
        this.lamp(x0, z0 + o); this.lamp(x0 + LOT_W - 1, z0 + o);
      }
      const ix = x0 + 2, iz = z0 + 2;
      const ring = Math.max(Math.abs(li - 5.5), Math.abs(lj - 5.5)); // 0.5 centre .. 5.5 edge
      const r = rand();
      let kind;
      if (li === mid && lj === mid) kind = 'square';
      else if (li === mid && lj === mid - 1) kind = 'airfield';
      else if (li === mid + 1 && lj === mid) kind = 'home';
      else if (ring < 1.6) kind = 'bc';
      else if (ring < 2.6) kind = r < 0.25 ? 'bc' : r < 0.75 ? 'tower' : r < 0.9 ? 'quads' : 'park';
      else if (ring < 4) kind = r < 0.4 ? 'tower' : r < 0.8 ? 'quads' : 'park';
      else kind = r < 0.18 ? 'tower' : r < 0.8 ? 'quads' : 'park';
      this.lotKinds[li][lj] = kind;
      if (kind === 'square') { this.square(ix, iz); this.landmarks.push({ icon: '⛲', x: ix + 10.5, z: iz + 10.5 }); }
      else if (kind === 'airfield') this.airfield(ix, iz);
      else if (kind === 'home') { this.plaza(ix, iz, 21, 21); this.home(ix + 2, iz + 5, G, false); for (const [tx, tz] of [[ix + 2, iz + 1], [ix + 9, iz + 1], [ix + 2, iz + 19], [ix + 9, iz + 19]]) { S(tx, G, tz, B.GRASS); this.tree(tx, tz); } }
      else if (kind === 'park') this.park(ix, iz, false);
      else if (kind === 'bc') this.businessCentre(ix, iz, ring);
      else if (kind === 'tower') {
        this.plaza(ix, iz, 21, 21);
        const h = ring < 2.6 ? 24 + Math.floor(rand() * 5) * 3 : ring < 4 ? 15 + Math.floor(rand() * 5) * 3 : 12 + Math.floor(rand() * 3) * 3;
        const style = Math.floor(rand() * 4);
        if (rand() < 0.4) {
          const h2 = Math.max(9, h - 3 * Math.floor(rand() * 3));
          this.tower(ix + 1, iz + 3, 9, 13, h, style); this.liftShaft(ix + 8, iz + 14, h);
          this.tower(ix + 11, iz + 3, 9, 13, h2, (style + 1) % 4); this.liftShaft(ix + 18, iz + 14, h2);
        } else {
          const w = 13 + Math.floor(rand() * 4), dd = 13 + Math.floor(rand() * 4);
          const bx = ix + Math.floor((21 - w) / 2), bz = iz + Math.floor((21 - dd) / 2);
          this.tower(bx, bz, w, dd, h, style); this.liftShaft(bx + w - 2, bz + dd - 2, h);
        }
        this.lamp(ix + 1, iz + 1); this.lamp(ix + 19, iz + 1);
      } else {
        this.plaza(ix, iz, 21, 21);
        for (let qx = 0; qx < 2; qx++) for (let qz = 0; qz < 2; qz++) {
          const qx0 = ix + qx * 11, qz0 = iz + qz * 11;
          const door = qz === 0 ? 3 : 1;
          const rr = rand();
          if (rr < 0.4) this.house(qx0 + 1, qz0 + 1, 8, 8, door);
          else if (rr < 0.88) this.shop(qx0 + 1, qz0 + 1, 8, 8, door);
          else this.yard(qx0, qz0, 10);
        }
      }
    }
  },

  buildBig(b) {
    if (b.kind === 'school') this.school(b.ix, b.iz);
    else if (b.kind === 'mall') this.mall(b.ix, b.iz);
    else if (b.kind === 'bigpark') this.bigPark(b.ix, b.iz, b.iw, b.id);
    else this.forest(b.ix, b.iz, b.iw, b.id);
  },

  // a glowing lift column from the ground to the roof: hold jump to go up, let go to go down
  liftShaft(x, z, h) { for (let y = G + 1; y <= G + 1 + h; y++) this.S(x, y, z, B.LIFT); },

  businessCentre(ix, iz, ring) {
    const rand = this.rand;
    this.plaza(ix, iz, 21, 21);
    const h = Math.min(this.height - G - 9, (ring < 1 ? 39 : 33) + Math.floor(rand() * 3) * 3);
    const style = rand() < 0.7 ? 2 : 0;
    this.tower(ix + 2, iz + 2, 17, 17, h, style);
    this.liftShaft(ix + 17, iz + 17, h);
    this.liftShaft(ix + 16, iz + 17, h);
    // a glass lobby door and flower boxes
    for (const x of [ix + 3, ix + 16]) { this.S(x, G + 1, iz, B.GRASS); this.S(x, G + 2, iz, B.SUN); }
    this.campus.signs.push({ key: 'bc', x: ix + 10.5, y: G + 4.6, z: iz + 1.97, face: 'n', w: 7 });
    this.landmarks.push({ icon: '🏢', x: ix + 10.5, z: iz + 10.5, small: true });
  },

  // a staircase from floor F to F + 5, four steps; lane A goes +z from z0, lane B goes -z from z0
  flight(xa, z0, F, dir, mat) {
    for (let k = 0; k < 4; k++) for (let dx = 0; dx < 2; dx++) {
      const z = z0 + dir * k;
      this.S(xa + dx, F + 1 + k, z, mat);
      for (let y = F + 2 + k; y <= F + 5; y++) this.S(xa + dx, y, z, B.AIR); // head room through the floor above
    }
    // a glass rail around the hole upstairs, open only where the stairs arrive
    const zs = [z0, z0 + dir * 3], zlo = Math.min(...zs), zhi = Math.max(...zs);
    const back = dir > 0 ? zlo - 1 : zhi + 1;
    for (let y = F + 6; y <= F + 7; y++) {
      for (let z = zlo - (dir > 0 ? 1 : 0); z <= zhi + (dir > 0 ? 0 : 1); z++) { this.S(xa - 1, y, z, B.GLASS); this.S(xa + 2, y, z, B.GLASS); }
      for (let x = xa - 1; x <= xa + 2; x++) this.S(x, y, back, B.GLASS);
    }
  },

  // ---------- the school: 4 floors, a pool on the ground floor, classrooms upstairs, a yard ----------
  school(ix, iz) {
    const S = this.S, W = 21, D = 38, H = 5, FLOORS = 4;
    const zb = iz + 1;
    const P = (X, y, Z, b) => S(ix + X, y, zb + Z, b);
    const TOP = G + H * FLOORS; // the roof
    // walls, floors and roof
    for (let X = 0; X < W; X++) for (let Z = 0; Z < D; Z++) {
      const edge = X === 0 || Z === 0 || X === W - 1 || Z === D - 1;
      const corner = (X === 0 || X === W - 1) && (Z === 0 || Z === D - 1);
      P(X, G, Z, B.PLANKS);
      for (let s = 1; s < FLOORS; s++) P(X, G + H * s, Z, B.PLANKS);
      P(X, TOP, Z, B.ROOF);
      if (edge) P(X, TOP + 1, Z, B.SUN);
      if (!edge) continue;
      const along = X === 0 || X === W - 1 ? Z : X;
      for (let y = G + 1; y < TOP; y++) {
        const lv = (y - G) % H;
        let b = lv === 0 ? B.SUN : B.PLASTER;
        if (corner) b = B.BRICK;
        else if ((lv === 2 || lv === 3) && along % 3 !== 0) b = B.GLASS;
        P(X, y, Z, b);
      }
    }
    // ground floor: the swimming pool (north) behind a glass wall, the hall (south)
    for (let X = 1; X < W - 1; X++) for (let Z = 1; Z < 20; Z++) P(X, G, Z, B.CONCRETE);
    for (let X = 4; X <= 16; X++) for (let Z = 3; Z <= 15; Z++) {
      for (let y = G - 2; y <= G; y++) P(X, y, Z, B.WATER);
      P(X, G - 3, Z, B.BLUE);
    }
    for (let X = 3; X <= 17; X++) for (const Z of [2, 16]) for (let y = G - 3; y < G; y++) P(X, y, Z, B.BLUE);
    for (let Z = 2; Z <= 16; Z++) for (const X of [3, 17]) for (let y = G - 3; y < G; y++) P(X, y, Z, B.BLUE);
    for (let X = 4; X <= 16; X += 3) P(X, G, 2, B.SUN); // lane starts
    for (let X = 1; X < W - 1; X++) for (let y = G + 1; y < G + H; y++) P(X, y, 20, X >= 9 && X <= 11 && y <= G + 2 ? B.AIR : B.GLASS);
    // diving board and a water slide
    P(10, G + 1, 18, B.CONCRETE); P(10, G + 2, 17, B.CONCRETE); P(9, G + 1, 17, B.CONCRETE); P(11, G + 1, 17, B.CONCRETE);
    for (const Z of [16, 15, 14]) P(10, G + 2, Z, B.PLANKS);
    for (let y = G + 1; y <= G + 3; y++) P(1, y, 6, B.LIFT);
    for (let X = 1; X <= 2; X++) for (let Z = 4; Z <= 5; Z++) { P(X, G + 1, Z, B.CONCRETE); P(X, G + 2, Z, B.SUN); }
    P(3, G + 2, 5, B.SLIDE); P(4, G + 1, 5, B.SLIDE);
    for (let y = G + 1; y <= G + 2; y++) P(18, y, 9, B.PLANKS); P(18, G + 3, 9, B.CANDY); // the lifeguard's chair
    for (const [X, Z] of [[6, 18], [14, 18], [6, 1], [14, 1]]) P(X, G + H, Z, B.LAMP);
    this.campus.pools.push({ x0: ix + 4, z0: zb + 3, x1: ix + 17, z1: zb + 16 });
    // the hall: a wide entrance to the east, the canteen and the timetable board
    for (let Z = 27; Z <= 29; Z++) for (let y = G + 1; y <= G + 3; y++) P(W - 1, y, Z, B.AIR);
    for (let Z = 26; Z <= 30; Z++) P(W, G, Z, B.SIDEWALK);
    for (const Z of [25, 31]) { P(W, G + 1, Z, B.GRASS); P(W, G + 2, Z, B.SUN); }
    for (let X = 13; X <= 17; X += 2) for (let Z = 32; Z <= 35; Z += 3) { P(X, G + 1, Z, B.PLANKS); P(X + 1, G + 1, Z, B.PLANKS); }
    for (let Z = 22; Z <= 24; Z++) { P(19, G + 1, Z, B.CONCRETE); }
    P(19, G + 2, 22, B.SUN); P(19, G + 2, 24, B.CANDY);
    this.campus.counters.push({ kind: 'canteen', x: ix + 18.5, y: G + 1, z: zb + 23.5 });
    for (let Z = 30; Z <= 31; Z++) for (let y = G + 1; y <= G + 2; y++) P(9, y, Z, B.BLUE);
    this.campus.counters.push({ kind: 'timetable', x: ix + 10.5, y: G + 1, z: zb + 30.5 });
    for (const [X, Z] of [[12, 22], [16, 28], [12, 35]]) P(X, G + H, Z, B.LAMP);
    // classrooms on the upper floors
    for (let s = 1; s < FLOORS; s++) {
      const F = G + H * s;
      for (let y = F + 1; y < F + H; y++) {
        for (let X = 1; X < W - 1; X++) P(X, y, 20, (X >= 7 && X <= 8) || (X >= 12 && X <= 13) ? (y <= F + 2 ? B.AIR : B.PLASTER) : B.PLASTER);
        for (let Z = 1; Z < D - 1; Z++) P(10, y, Z, Z >= 22 && Z <= 23 && y <= F + 2 ? B.AIR : B.PLASTER);
      }
      for (const [X, Z] of [[5, 10], [15, 10], [15, 29], [8, 32]]) P(X, F + H, Z, B.LAMP); // lights in the ceiling
      const ids = SCHOOL_ROOMS[s - 1];
      this.classroom(ids[0], s, ix, zb, 1, 9, 1, 19, -1, F);
      this.classroom(ids[1], s, ix, zb, 11, 19, 1, 19, -1, F);
      this.classroom(ids[2], s, ix, zb, 11, 19, 21, 36, 1, F);
    }
    // stairs: lane A (x 2..3) on the ground and second floor, lane B (x 5..6) on the first floor
    for (let s = 0; s < FLOORS - 1; s++) {
      const F = G + H * s;
      if (s % 2 === 0) this.flight(ix + 2, zb + 23, F, 1, B.CONCRETE);
      else this.flight(ix + 5, zb + 27, F, -1, B.CONCRETE);
    }
    // the lift: from the hall to the roof
    for (let X = 1; X <= 2; X++) for (let Z = 33; Z <= 34; Z++) for (let y = G + 1; y <= TOP; y++) P(X, y, Z, B.LIFT);
    // a roof garden
    for (let X = 4; X <= 16; X += 6) for (let Z = 4; Z <= 30; Z += 6) { P(X, TOP + 1, Z, B.GRASS); P(X + 1, TOP + 1, Z, B.GRASS); P(X, TOP + 2, Z, B.CANDY); P(X + 1, TOP + 2, Z, B.SUN); }
    this.campus.signs.push({ key: 'school', x: ix + W + 0.02, y: G + 5.4, z: zb + 28.5, face: 'e', w: 9 });
    this.campus.signs.push({ key: 'pool', x: ix + 10.5, y: G + 3.6, z: zb + 21.03, face: 's', w: 6 });
    this.campus.areas.push({ kind: 'school', x0: ix, z0: zb, x1: ix + W, z1: zb + D });
    this.landmarks.push({ icon: '🏫', x: ix + 10.5, z: zb + 19 });
    // the school yard: a football pitch with goals, a flag and trees
    const yz = zb + D + 1;
    for (let X = 0; X < W; X++) for (let Z = 0; Z < 11; Z++) {
      const line = X === 1 || X === W - 2 || Z === 0 || Z === 10 || X === 10;
      S(ix + X, G, yz + Z, line ? B.SIDEWALK : B.GRASS);
    }
    for (const X of [1, W - 2]) {
      for (const Z of [3, 7]) for (let y = G + 1; y <= G + 2; y++) S(ix + X, y, yz + Z, B.CONCRETE);
      for (let Z = 3; Z <= 7; Z++) S(ix + X, G + 3, yz + Z, B.CONCRETE);
    }
    for (let y = G + 1; y <= G + 7; y++) S(ix + W, y, zb + 34, B.CONCRETE);
    for (let k = 1; k <= 3; k++) { S(ix + W, G + 7, zb + 34 + k, B.BLUE); S(ix + W, G + 6, zb + 34 + k, B.SUN); }
  },

  // one classroom: a board, the teacher's desk, rows of desks; dir -1: the board is on the north wall
  classroom(id, floor, ix, zb, X0, X1, Z0, Z1, dir, F) {
    const P = (X, y, Z, b) => this.S(ix + X, y, zb + Z, b);
    const front = dir < 0 ? Z0 : Z1, back = dir < 0 ? Z1 : Z0, fwd = -dir; // fwd: from the board into the room
    const cx = (X0 + X1) / 2;
    P(Math.floor(cx), F + 1, front + fwd * 2, B.PLANKS); P(Math.ceil(cx), F + 1, front + fwd * 2, B.PLANKS); // teacher's desk
    const seats = [];
    for (let r = 0; ; r++) {
      const Z = front + fwd * (5 + r * 2);
      if ((Z - back) * fwd >= 0) break;
      for (let X = X0 + 1; X <= X1; X += 2) {
        P(X, F + 1, Z, B.PLANKS);
        seats.push([ix + X + 0.5, zb + Z + fwd + 0.5]);
      }
    }
    this.campus.rooms.push({
      id, floor, y: F + 1, seats,
      x0: ix + X0, x1: ix + X1 + 1, z0: zb + Z0, z1: zb + Z1 + 1,
      board: { x: ix + cx + 0.5, y: F + 2.9, z: zb + front + (dir < 0 ? 0.03 : 0.97), face: dir < 0 ? 's' : 'n', w: Math.min(7, X1 - X0 - 1) },
      teacher: [ix + cx + 0.5, zb + front + fwd * 1 + 0.5],
      yaw: dir < 0 ? 0 : Math.PI, // seated, looking at the board
    });
  },

  // ---------- the shopping mall: 3 floors of shops around an atrium, a play zone and a roof playground ----------
  mall(ix, iz) {
    const S = this.S, W = 21, D = 49, H = 5, FLOORS = 3;
    const zb = iz + 1;
    const P = (X, y, Z, b) => S(ix + X, y, zb + Z, b);
    const TOP = G + H * FLOORS;
    const atrium = (X, Z) => X >= 8 && X <= 12 && Z >= 6 && Z <= 40;
    for (let X = 0; X < W; X++) for (let Z = 0; Z < D; Z++) {
      const edge = X === 0 || Z === 0 || X === W - 1 || Z === D - 1;
      P(X, G, Z, B.CONCRETE);
      for (let s = 1; s < FLOORS; s++) P(X, G + H * s, Z, atrium(X, Z) ? B.AIR : B.CONCRETE);
      P(X, TOP, Z, atrium(X, Z) ? B.GLASS : B.ROOF);
      if (edge) P(X, TOP + 1, Z, B.CONCRETE);
      if (!edge) continue;
      const along = X === 0 || X === W - 1 ? Z : X;
      for (let y = G + 1; y < TOP; y++) {
        const lv = (y - G) % H;
        P(X, y, Z, lv === 0 ? B.BLUE : along % 4 === 0 ? B.CONCRETE : B.WINDOW);
      }
    }
    // glass rails around the atrium upstairs
    for (let s = 1; s < FLOORS; s++) {
      for (let y = G + H * s + 1; y <= G + H * s + 2; y++) {
        for (let X = 7; X <= 13; X++) { P(X, y, 5, B.GLASS); P(X, y, 41, B.GLASS); }
        for (let Z = 5; Z <= 41; Z++) { P(7, y, Z, B.GLASS); P(13, y, Z, B.GLASS); }
      }
    }
    // entrances: west (to the city centre), north and south
    for (let y = G + 1; y <= G + 3; y++) {
      for (let X = 8; X <= 12; X++) { P(X, y, 0, B.AIR); P(X, y, D - 1, B.AIR); }
    }
    // shops: bays along both sides on every floor, each with its own colour and a glowing sign
    const COLS = [B.CANDY, B.SUN, B.BLUE, B.PLASTER, B.BRICK, B.PLANKS];
    const KINDS = [['clothes', 'toys', 'pets'], ['furniture', 'decor', 'market'], ['icecream', 'cinema', 'icecream']];
    let n = 0;
    for (let s = 0; s < FLOORS; s++) {
      const F = G + H * s;
      for (const side of [0, 1]) {
        const xs = side === 0 ? [1, 4] : [16, 19], wallX = side === 0 ? 1 : 19, frontX = side === 0 ? 5 : 15;
        for (let k = 0; k < 5; k++) {
          const z0 = 2 + k * 8, z1 = z0 + 6, col = COLS[(n++) % COLS.length];
          for (let y = F + 1; y < F + H; y++) {
            for (let X = xs[0]; X <= xs[1]; X++) { P(X, y, z0 - 1, B.PLASTER); P(X, y, z1 + 1, B.PLASTER); }
            for (let Z = z0; Z <= z1; Z++) P(wallX, y, Z, col);
          }
          for (let Z = z0 - 1; Z <= z1 + 1; Z++) P(frontX, F + 4, Z, Z === z0 - 1 || Z === z1 + 1 ? B.PLASTER : B.LAMP);
          const kind = k % 2 === 0 ? KINDS[s][(k / 2 + side) % 3] : null;
          if (kind) {
            const cx = side === 0 ? 2 : 18;
            for (let Z = z0 + 2; Z <= z0 + 4; Z++) P(cx, F + 1, Z, B.CONCRETE);
            P(cx, F + 2, z0 + 3, col === B.PLASTER ? B.SUN : col);
            this.campus.counters.push({ kind, x: ix + cx + (side === 0 ? 1.5 : -0.5), y: F + 1, z: zb + z0 + 3.5 });
          } else {
            // shelves with goods
            for (let Z = z0; Z <= z1; Z += 2) { P(wallX + (side === 0 ? 1 : -1), F + 1, Z, col); P(wallX + (side === 0 ? 1 : -1), F + 2, Z, B.GLASS); }
          }
        }
      }
    }
    // the west entrance, through the shops, towards the city centre
    for (let X = 0; X <= 5; X++) for (let Z = 25; Z <= 27; Z++) for (let y = G + 1; y <= G + 3; y++) P(X, y, Z, B.AIR);
    for (let X = 1; X <= 5; X++) for (const Z of [24, 28]) for (let y = G + 1; y <= G + 3; y++) P(X, y, Z, B.PLASTER);
    // the atrium: a fountain, trampolines and a slide for the children
    for (let X = 9; X <= 11; X++) for (let Z = 23; Z <= 25; Z++) { P(X, G, Z, B.WATER); P(X, G - 1, Z, B.BLUE); }
    for (let X = 8; X <= 12; X++) for (const Z of [22, 26]) P(X, G + 1, Z, B.CONCRETE);
    for (let Z = 22; Z <= 26; Z++) for (const X of [8, 12]) P(X, G + 1, Z, B.CONCRETE);
    P(10, G + 1, 24, B.CONCRETE); P(10, G + 2, 24, B.LAMP);
    for (const [X, Z] of [[8, 10], [9, 10], [11, 10], [12, 10], [8, 11], [9, 11], [11, 11], [12, 11]]) P(X, G, Z, B.TRAMPOLINE);
    P(10, G + 1, 31, B.CONCRETE); P(10, G + 2, 32, B.CONCRETE); P(10, G + 1, 32, B.CONCRETE);
    P(10, G + 2, 33, B.SLIDE); P(10, G + 1, 34, B.SLIDE);
    for (const Z of [15, 30]) { P(7, G + 1, Z, B.PLANKS); P(13, G + 1, Z, B.PLANKS); }
    // stairs at the south end and a glass lift at the north end, up to the roof playground
    for (let s = 0; s < FLOORS - 1; s++) {
      const F = G + H * s;
      if (s % 2 === 0) this.flight(ix + 8, zb + 43, F, 1, B.CONCRETE);
      else this.flight(ix + 11, zb + 47, F, -1, B.CONCRETE);
    }
    for (let X = 9; X <= 11; X++) for (let Z = 2; Z <= 3; Z++) for (let y = G + 1; y <= TOP; y++) P(X, y, Z, B.LIFT);
    for (const [X, Z] of [[3, 10], [4, 10], [16, 30], [17, 30], [3, 30], [17, 10]]) P(X, TOP, Z, B.TRAMPOLINE);
    for (let X = 2; X <= 4; X++) for (let Z = 44; Z <= 46; Z++) P(X, TOP + 1, Z, X === 3 && Z === 45 ? B.SUN : B.GRASS);
    this.campus.signs.push({ key: 'mall', x: ix - 0.02, y: G + 5.4, z: zb + 26.5, face: 'w', w: 10 });
    this.campus.areas.push({ kind: 'mall', x0: ix, z0: zb, x1: ix + W, z1: zb + D });
    this.landmarks.push({ icon: '🛍️', x: ix + 10.5, z: zb + 24.5 });
  },

  // ---------- the central park: a lake with an island and bridges, a playground, lots of trees ----------
  bigPark(ix, iz, w, d) {
    const S = this.S, rand = this.rand;
    const cx = ix + Math.floor(w / 2), cz = iz + Math.floor(d / 2);
    for (let x = ix; x < ix + w; x++) for (let z = iz; z < iz + d; z++) S(x, G, z, B.GRASS);
    const path = (x, z) => Math.abs(x - cx) <= 1 || Math.abs(z - cz) <= 1 || x - ix === 2 || x - ix === 3 || z - iz === 2 || z - iz === 3 || ix + w - 1 - x === 2 || ix + w - 1 - x === 3 || iz + d - 1 - z === 2 || iz + d - 1 - z === 3;
    const lake = (x, z) => { const r = Math.hypot((x - cx) / 13, (z - cz) / 10); return r < 1 && r > 0.3; };
    for (let x = ix; x < ix + w; x++) for (let z = iz; z < iz + d; z++) {
      if (lake(x, z)) {
        const onPath = Math.abs(x - cx) <= 1 || Math.abs(z - cz) <= 1;
        if (onPath) { S(x, G, z, B.PLANKS); S(x, G - 1, z, B.WATER); }
        else { S(x, G, z, B.WATER); S(x, G - 1, z, B.WATER); }
      } else if (path(x, z)) S(x, G, z, B.SIDEWALK);
    }
    // bridge rails
    for (let x = ix; x < ix + w; x++) for (let z = iz; z < iz + d; z++) {
      if (!lake(x, z)) continue;
      if ((Math.abs(x - cx) === 2 && Math.abs(z - cz) > 2) || (Math.abs(z - cz) === 2 && Math.abs(x - cx) > 2)) S(x, G + 1, z, B.LOG);
    }
    // a gazebo on the island
    for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) for (let y = G + 1; y <= G + 3; y++) S(cx + dx, y, cz + dz, B.LOG);
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) if (Math.abs(dx) + Math.abs(dz) <= 5) S(cx + dx, G + 4, cz + dz, B.ROOF);
    S(cx, G + 5, cz, B.LAMP);
    // the playground in the north-west corner
    const px = ix + 6, pz = iz + 6;
    for (let x = px; x < px + 12; x++) for (let z = pz; z < pz + 9; z++) S(x, G, z, B.SAND);
    for (const [x, z] of [[1, 1], [2, 1], [1, 2], [2, 2], [5, 1], [6, 1]]) S(px + x, G, pz + z, B.TRAMPOLINE);
    for (let y = G + 1; y <= G + 3; y++) S(px + 9, y, pz + 1, B.CONCRETE);
    for (let y = G + 1; y <= G + 3; y++) S(px + 10, y, pz + 1, B.LIFT);
    S(px + 9, G + 3, pz + 2, B.SLIDE); S(px + 9, G + 2, pz + 3, B.SLIDE); S(px + 9, G + 1, pz + 4, B.SLIDE);
    for (let x = 1; x <= 6; x++) S(px + x, G + 1, pz + 7, B.PLANKS);
    // flower beds and benches by the paths, lamps and trees everywhere else
    for (let k = 0; k < 10; k++) {
      const x = ix + 5 + Math.floor(rand() * (w - 10)), z = iz + 5 + Math.floor(rand() * (d - 10));
      if (lake(x, z) || path(x, z) || (x >= px - 1 && x <= px + 12 && z >= pz - 1 && z <= pz + 9)) continue;
      S(x, G + 1, z, rand() < 0.5 ? B.CANDY : B.SUN);
    }
    for (const [x, z] of [[cx - 6, iz + 5], [cx + 3, iz + 5], [cx - 6, iz + d - 6], [cx + 3, iz + d - 6]]) for (let k = 0; k < 4; k++) S(x + k, G + 1, z, B.PLANKS);
    for (let k = 6; k < w - 4; k += 10) { this.lamp(ix + k, cz + 2); this.lamp(cx + 2, iz + k); }
    for (let k = 0; k < 70; k++) {
      const x = ix + 2 + Math.floor(rand() * (w - 4)), z = iz + 2 + Math.floor(rand() * (d - 4));
      if (path(x, z) || path(x + 1, z) || path(x - 1, z) || path(x, z + 1) || path(x, z - 1)) continue;
      if (Math.hypot((x - cx) / 13, (z - cz) / 10) < 1.25) continue;
      if (x >= px - 2 && x <= px + 13 && z >= pz - 2 && z <= pz + 10) continue;
      if (this.get(x, G + 1, z) !== B.AIR || this.get(x, G, z) !== B.GRASS) continue;
      this.tree(x, z);
    }
    this.landmarks.push({ icon: '🌳', x: cx + 0.5, z: cz + 0.5 });
  },

  // ---------- a forest park: dense trees, a pond and trails ----------
  forest(ix, iz, w, d) {
    const S = this.S, rand = this.rand;
    const cx = ix + Math.floor(w / 2), cz = iz + Math.floor(d / 2);
    for (let x = ix; x < ix + w; x++) for (let z = iz; z < iz + d; z++) S(x, G, z, B.GRASS);
    const trail = (x, z) => Math.abs(x - z - (cx - cz)) <= 1 || Math.abs(x + z - (cx + cz)) <= 1;
    const pond = (x, z) => Math.hypot(x - cx - 9, z - cz + 8) < 6;
    for (let x = ix; x < ix + w; x++) for (let z = iz; z < iz + d; z++) {
      if (pond(x, z)) { S(x, G, z, B.WATER); S(x, G - 1, z, B.WATER); }
      else if (trail(x, z)) S(x, G, z, B.DIRT);
    }
    for (let k = 0; k < 220; k++) {
      const x = ix + 2 + Math.floor(rand() * (w - 4)), z = iz + 2 + Math.floor(rand() * (d - 4));
      if (trail(x, z) || trail(x + 1, z) || trail(x, z + 1) || trail(x - 1, z) || trail(x, z - 1) || pond(x, z) || Math.hypot(x - cx - 9, z - cz + 8) < 8) continue;
      if (this.get(x, G + 1, z) !== B.AIR) continue;
      this.tree(x, z);
    }
    for (let k = 0; k < 4; k++) S(cx - 2 + k, G + 1, cz + 3, B.PLANKS);
    this.lamp(cx + 3, cz + 3);
    this.landmarks.push({ icon: '🌲', x: cx + 0.5, z: cz + 0.5 });
  },
};
