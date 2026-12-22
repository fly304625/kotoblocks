// Bundles the game into one self-contained HTML file.
const esbuild = require('esbuild');
const fs = require('fs');
const root = require('path').resolve(__dirname, '..');
const out = esbuild.buildSync({
  entryPoints: [root + '/src/main.js'], bundle: true, minify: true, format: 'esm', write: false,
  alias: { three: root + '/vendor/three.module.js', trystero: root + '/vendor/trystero.mjs' }, target: 'es2020', legalComments: 'none',
});
// the bundled libraries' licences travel with the single file, as MIT requires
const notices = [['three.js', 'THREE_LICENSE.txt'], ['Trystero', 'TRYSTERO_LICENSE.txt'], ['QR Code Generator', 'QRCODE_LICENSE.txt']]
  .map(([n, f]) => `\nIncludes ${n}:\n` + fs.readFileSync(root + '/vendor/' + f, 'utf8').replace(/\*\//g, '* /')).join('');
let js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = fs.readFileSync(root + '/style.css', 'utf8');
let html = fs.readFileSync(root + '/index.html', 'utf8');
html = html.replace('<link rel="stylesheet" href="style.css">', `<style>${css}</style>`);
html = html.replace(/<script type="importmap">[\s\S]*?<\/script>\s*<script type="module" src="src\/main.js"><\/script>/,
  () => `<script>window.KB_NO_NET = true;</script><script type="module">/* Kotoblocks — MIT (see LICENSE).\n${notices}*/\n${js}</script>`);
html = html.replace(/<link rel="(manifest|icon|apple-touch-icon)"[^>]*>\n?/g, ''); // the single file has no icons or offline mode
fs.mkdirSync(root + '/dist', { recursive: true });
fs.writeFileSync(root + '/dist/kotoblocks.html', html);
console.log('bytes', html.length);
