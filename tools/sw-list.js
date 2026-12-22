// Writes the list of files for the offline cache into sw.js (run before each release).
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..');
const files = ['./', 'index.html', 'pad.html', 'privacy.html', 'style.css', 'manifest.webmanifest',
  ...fs.readdirSync(path.join(root, 'src')).filter((f) => f.endsWith('.js')).map((f) => 'src/' + f),
  'vendor/three.module.js', 'vendor/three.core.js', 'vendor/trystero.mjs', 'vendor/qrcode.mjs',
  ...fs.readdirSync(path.join(root, 'icons')).map((f) => 'icons/' + f)];
const h = crypto.createHash('sha1');
for (const f of files) if (f !== './') h.update(fs.readFileSync(path.join(root, f)));
const version = h.digest('hex').slice(0, 10);
let sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
sw = sw.replace(/const VERSION = '[^']*';/, `const VERSION = '${version}';`).replace(/const FILES = \[[^\]]*\];/, `const FILES = ${JSON.stringify(files)};`);
fs.writeFileSync(path.join(root, 'sw.js'), sw);
console.log('sw.js', version, files.length, 'files');
