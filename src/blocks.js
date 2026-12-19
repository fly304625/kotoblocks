// Block definitions. All art is generated in code (see textures.js).
export const B = {
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, SAND: 4, LOG: 5, LEAVES: 6, PLANKS: 7,
  GLASS: 8, BRICK: 9, WATER: 10, SNOW: 11, CANDY: 12, SUN: 13, BLUE: 14,
  ASPHALT: 15, LINE_X: 16, LINE_Z: 17, ZEBRA_X: 18, ZEBRA_Z: 19, SIDEWALK: 20,
  CONCRETE: 21, WINDOW: 22, ROOF: 23, LAMP: 24, PLASTER: 25, ICE: 26,
  DOOR: 27, DOOR_OPEN: 28, TRAMPOLINE: 29, SLIDE: 30, LIFT: 31, FIREWORK: 32,
};

// tile indices in the atlas: [top, side, bottom]
export const BLOCKS = {
  [B.GRASS]:  { key: 'grass',  tiles: [0, 1, 2],   hard: 0.45 },
  [B.DIRT]:   { key: 'dirt',   tiles: [2, 2, 2],   hard: 0.4 },
  [B.STONE]:  { key: 'stone',  tiles: [3, 3, 3],   hard: 1.1 },
  [B.SAND]:   { key: 'sand',   tiles: [4, 4, 4],   hard: 0.35 },
  [B.LOG]:    { key: 'log',    tiles: [6, 5, 6],   hard: 0.8 },
  [B.LEAVES]: { key: 'leaves', tiles: [7, 7, 7],   hard: 0.2 },
  [B.PLANKS]: { key: 'planks', tiles: [8, 8, 8],   hard: 0.7 },
  [B.GLASS]:  { key: 'glass',  tiles: [9, 9, 9],   hard: 0.25, transparent: true },
  [B.BRICK]:  { key: 'brick',  tiles: [10, 10, 10], hard: 1.1 },
  [B.WATER]:  { key: 'water',  tiles: [11, 11, 11], hard: 0, transparent: true, liquid: true },
  [B.SNOW]:   { key: 'snow',   tiles: [12, 12, 12], hard: 0.3 },
  [B.CANDY]:  { key: 'candy',  tiles: [13, 13, 13], hard: 0.4 },
  [B.SUN]:    { key: 'sun',    tiles: [14, 14, 14], hard: 0.4 },
  [B.BLUE]:   { key: 'blue',   tiles: [15, 15, 15], hard: 0.5 },
  [B.ASPHALT]:  { key: 'asphalt',  tiles: [16, 16, 16], hard: 0.9 },
  [B.LINE_X]:   { key: 'asphalt',  tiles: [17, 16, 16], hard: 0.9 },
  [B.LINE_Z]:   { key: 'asphalt',  tiles: [18, 16, 16], hard: 0.9 },
  [B.ZEBRA_X]:  { key: 'asphalt',  tiles: [19, 16, 16], hard: 0.9 },
  [B.ZEBRA_Z]:  { key: 'asphalt',  tiles: [20, 16, 16], hard: 0.9 },
  [B.SIDEWALK]: { key: 'sidewalk', tiles: [21, 22, 22], hard: 0.8 },
  [B.CONCRETE]: { key: 'concrete', tiles: [22, 22, 22], hard: 1.0 },
  [B.WINDOW]:   { key: 'window',   tiles: [22, 23, 22], hard: 0.6 },
  [B.ROOF]:     { key: 'roof',     tiles: [24, 24, 24], hard: 0.8 },
  [B.LAMP]:     { key: 'lamp',     tiles: [25, 25, 25], hard: 0.3 },
  [B.PLASTER]:  { key: 'plaster',  tiles: [26, 26, 26], hard: 0.7 },
  [B.ICE]:      { key: 'ice',      tiles: [27, 27, 27], hard: 0.4 },
  [B.DOOR]:       { key: 'door',       tiles: [8, 28, 8],   hard: 0.5 },
  [B.DOOR_OPEN]:  { key: 'door',       tiles: [29, 29, 29], hard: 0.5, transparent: true },
  [B.TRAMPOLINE]: { key: 'trampoline', tiles: [30, 31, 31], hard: 0.4 },
  [B.SLIDE]:      { key: 'slide',      tiles: [32, 32, 32], hard: 0.4 },
  [B.LIFT]:       { key: 'lift',       tiles: [33, 33, 33], hard: 0.3, transparent: true },
  [B.FIREWORK]:   { key: 'firework',   tiles: [35, 34, 34], hard: 0.2 },
};

export const PLACEABLE = [
  B.GRASS, B.DIRT, B.STONE, B.PLANKS, B.BRICK, B.GLASS, B.CONCRETE, B.WINDOW, B.PLASTER,
  B.ASPHALT, B.LAMP, B.LOG, B.LEAVES, B.SAND, B.SNOW, B.ICE, B.CANDY, B.SUN, B.BLUE,
  B.DOOR, B.TRAMPOLINE, B.SLIDE, B.LIFT, B.FIREWORK,
];
// special blocks: in Adventure you get them from treasure chests
export const SPECIAL = [B.DOOR, B.TRAMPOLINE, B.SLIDE, B.LIFT, B.FIREWORK];

// what you get in Adventure mode when breaking a block
export const DROPS = {
  [B.LINE_X]: B.ASPHALT, [B.LINE_Z]: B.ASPHALT, [B.ZEBRA_X]: B.ASPHALT, [B.ZEBRA_Z]: B.ASPHALT,
  [B.SIDEWALK]: B.STONE, [B.ROOF]: B.CONCRETE, [B.DOOR_OPEN]: B.DOOR,
};

export const isSolid = (b) => b !== B.AIR && b !== B.WATER && b !== B.DOOR_OPEN && b !== B.LIFT;
export const isOpaque = (b) => b !== B.AIR && b !== B.WATER && b !== B.GLASS && b !== B.DOOR_OPEN && b !== B.LIFT;
