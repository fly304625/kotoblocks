// The hero's look: skin, hair, hat and clothes. Only colours and a few choices
// are stored (in localStorage) and sent to friends. A photo, if used, is read
// only inside this browser to pick colours and is never kept or sent anywhere.
export const SKINS = ['#f7d5b8', '#f3c9a3', '#eab894', '#cf956c', '#9a6644', '#6e4630'];
export const HAIRS = ['#151515', '#2b1d14', '#5a3a22', '#a0522d', '#d2a96a', '#e9dcc0', '#8a8a8a', '#c0392b', '#3a86ff', '#f15bb5'];
export const COLORS = ['#e84a5f', '#ff7f50', '#ffbe0b', '#90be6d', '#06d6a0', '#2ec4b6', '#3a86ff', '#33415c', '#8338ec', '#f15bb5', '#ffffff', '#8d99ae', '#5c4033', '#2d2d2d'];
export const HAIR_STYLES = ['short', 'long', 'spiky', 'none'];
export const HATS = ['none', 'cap', 'beanie', 'cat', 'crown', 'festive', 'tophat', 'pirate', 'helmet', 'flowers'];
export const SHOP_HATS = { tophat: 20, pirate: 25, helmet: 15, flowers: 20 }; // bought with play coins
export const PATTERNS = ['plain', 'stripes', 'star', 'heart'];

const HEX = /^#[0-9a-f]{6}$/i;
const pick = (rand, a) => a[Math.floor(rand() * a.length)];

export function randomOutfit(rand = Math.random) {
  return {
    skin: pick(rand, SKINS), hair: pick(rand, HAIRS.slice(0, 8)), hairStyle: pick(rand, ['short', 'short', 'long', 'spiky']),
    hat: rand() < 0.3 ? pick(rand, ['cap', 'beanie']) : 'none', hatColor: pick(rand, COLORS),
    shirt: pick(rand, COLORS), pattern: rand() < 0.3 ? pick(rand, PATTERNS) : 'plain',
    pants: pick(rand, ['#33415c', '#5c4033', '#2d2d2d', '#4a6fa5', '#6b705c', '#8d99ae']), shoes: pick(rand, ['#3b3b3b', '#ffffff', '#e84a5f', '#3a86ff']),
  };
}

// accept only known values, so nothing odd can come from a friend's message
export function cleanOutfit(o, fallback) {
  const f = fallback || randomOutfit(() => 0.5);
  if (!o || typeof o !== 'object') return f;
  const col = (v, d) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : d);
  const one = (v, list, d) => (list.includes(v) ? v : d);
  return {
    skin: col(o.skin, f.skin), hair: col(o.hair, f.hair), hairStyle: one(o.hairStyle, HAIR_STYLES, f.hairStyle),
    hat: one(o.hat, HATS, f.hat), hatColor: col(o.hatColor, f.hatColor),
    shirt: col(o.shirt, f.shirt), pattern: one(o.pattern, PATTERNS, f.pattern),
    pants: col(o.pants, f.pants), shoes: col(o.shoes, f.shoes),
  };
}

const toHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

// Average colour of a box of the image (fractions of width/height), ignoring the brightest and darkest pixels.
function regionColor(data, W, H, x0, y0, x1, y1) {
  const px = [];
  for (let y = Math.floor(y0 * H); y < Math.floor(y1 * H); y++) for (let x = Math.floor(x0 * W); x < Math.floor(x1 * W); x++) {
    const i = (y * W + x) * 4;
    px.push([data[i], data[i + 1], data[i + 2], data[i] + data[i + 1] + data[i + 2]]);
  }
  px.sort((a, b) => a[3] - b[3]);
  const mid = px.slice(Math.floor(px.length * 0.2), Math.ceil(px.length * 0.8));
  const s = [0, 0, 0];
  for (const p of mid) { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; }
  const n = Math.max(1, mid.length);
  return [s[0] / n, s[1] / n, s[2] / n];
}

const dist = (a, b) => { const h = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)); const [x, y] = [h(a), h(b)]; return (x[0] - y[0]) ** 2 + (x[1] - y[1]) ** 2 + (x[2] - y[2]) ** 2; };
const nearest = (c, list) => list.reduce((best, v) => (dist(c, v) < dist(c, best) ? v : best), list[0]);

// A full-body photo, person in the middle: hair at the top, face below it,
// then the shirt and the trousers. Returns colours only.
export async function outfitFromPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const W = 60, H = 100;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    // fit the picture, keeping its shape, into the small canvas
    const s = Math.min(W / img.width, H / img.height), w = img.width * s, h = img.height * s;
    g.fillStyle = '#808080'; g.fillRect(0, 0, W, H);
    g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
    const d = g.getImageData(0, 0, W, H).data;
    g.clearRect(0, 0, W, H);
    const hair = toHex(...regionColor(d, W, H, 0.42, 0.04, 0.58, 0.1));
    const skin = toHex(...regionColor(d, W, H, 0.44, 0.13, 0.56, 0.19));
    const shirt = toHex(...regionColor(d, W, H, 0.38, 0.32, 0.62, 0.5));
    const pants = toHex(...regionColor(d, W, H, 0.4, 0.62, 0.6, 0.8));
    const shoes = toHex(...regionColor(d, W, H, 0.38, 0.93, 0.62, 0.99));
    return { hair, skin: nearest(skin, SKINS), shirt, pants, shoes };
  } finally {
    URL.revokeObjectURL(url);
  }
}
