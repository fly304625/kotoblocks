// The phone as a gamepad for the TV mode (pad.html). It only sends stick and button presses to the TV
// and shows the buttons of the card that is open there. The game itself runs on the TV, see tv.js.
import { openRoom, cleanCode, cleanName } from './link.js';
import { cleanOutfit, randomOutfit } from './outfit.js';
import { STRINGS } from './i18n.js';

const $ = (id) => document.getElementById(id);
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const game = read('kotoblocks.settings.v1'), mine = read('kb.pad'); // the name and hero from the game on this phone, if there are any
const navLang = (navigator.languages || [navigator.language || 'en']).some((l) => /^(uk|ru|be)\b/i.test(l)) ? 'uk' : 'en';
let t = STRINGS[STRINGS[game.lang] ? game.lang : navLang];
const newId = () => [...crypto.getRandomValues(new Uint8Array(12))].map((v) => v.toString(16).padStart(2, '0')).join('');
const me = { id: typeof mine.id === 'string' && /^[\w-]{8,40}$/.test(mine.id) ? mine.id : newId(), name: mine.name || game.name || '', o: cleanOutfit(game.outfit || mine.o, randomOutfit()) };
const keep = () => { try { localStorage.setItem('kb.pad', JSON.stringify(me)); } catch { /* storage blocked */ } };

let code = cleanCode(location.hash.slice(1)), room = null, act = null, tv = null, ready = false;
let seenAt = 0, openedAt = 0, wasIn = false, full = false, icons = [], adv = null, sel = 0;
const inp = { x: 0, z: 0, lx: 0, ly: 0 };
let last = '', lastAt = 0;

function texts() {
  document.documentElement.lang = t === STRINGS.uk ? 'uk' : 'en';
  $('title').textContent = t.padTitle; $('go').textContent = t.padGo; $('name').placeholder = t.askName; $('code').placeholder = t.padCode;
  $('walkT').textContent = t.padWalk; $('lookT').textContent = t.padLook; $('turn').textContent = t.padTurn;
}
texts();
$('name').value = me.name;
$('code').classList.toggle('hidden', code.length === 5);

// ---------- connection ----------
const send = (m) => { if (act && tv) act.send(m, { target: tv }).catch(() => {}); };
const hello = (peer) => { if (ready && act) act.send({ t: 'hello', id: me.id, name: cleanName(me.name), o: me.o }, peer ? { target: peer } : undefined).catch(() => {}); };
function connect() {
  if (code.length !== 5) return;
  if (room) { try { room.leave(); } catch { /* already gone */ } }
  tv = null; openedAt = performance.now();
  room = openRoom('tv-' + code, 'tv-' + code, 8);
  act = room.makeAction('p');
  act.onMessage((d, ctx) => { try { onMsg(d, ctx.peerId); } catch (e) { console.warn(e); } });
  room.onPeerJoin(({ peerId }) => hello(peerId)); // other phones in the room ignore it, the TV answers with 'seat'
  room.onPeerLeave(({ peerId }) => { if (peerId === tv) { tv = null; openedAt = performance.now(); } });
  room.onError((e) => console.warn('pad', e.code, e.message));
}
function status() {
  if (!ready) return;
  const now = performance.now();
  if (tv && now - seenAt > 5000) { tv = null; openedAt = 0; } // the phone slept or the network changed
  if (!tv && now - openedAt > 45000) { full = false; connect(); }
  $('msg').classList.toggle('hidden', !!tv);
  if (tv) return;
  $('msgText').textContent = full ? t.padFull : wasIn ? t.padAgain : t.padLooking;
  $('msgHelp').textContent = !full && (wasIn || now - startedAt > 20000) ? t.padHelp : '';
}
let startedAt = 0;

function onMsg(d, peer) {
  if (!d || typeof d !== 'object') return;
  if (d.t === 'who') { hello(peer); return; }
  if (d.t === 'full') { full = true; status(); return; }
  if (d.t === 'seat') {
    tv = peer; wasIn = true; full = false; last = '';
    if (STRINGS[d.lang]) { t = STRINGS[d.lang]; texts(); }
    $('who').textContent = cleanName(me.name);
    send({ t: 'ready' });
    buzz(60);
  }
  if (peer !== tv) return;
  seenAt = performance.now();
  if (d.t === 'icons') {
    icons = Array.isArray(d.icons) ? d.icons.filter((u) => typeof u === 'string' && u.startsWith('data:image/png')) : [];
    buildBlocks(Array.isArray(d.names) ? d.names : []);
  }
  if (d.t === 'seat') status();
  if (d.t === 'ui') showCard(d);
  if (d.t === 'st') {
    $('act').textContent = String(d.a || '').slice(0, 60);
    $('act').classList.toggle('hidden', !d.a);
    $('pad').classList.toggle('riding', !!d.r);
    $('jump').textContent = d.r ? '📯' : '⬆';
    $('place').classList.toggle('hidden', !d.d);
    $('emo').classList.toggle('hidden', !d.f);
    adv = Array.isArray(d.c) ? d.c : null;
    markBlocks(d.s | 0);
  }
}

// ---------- blocks ----------
function buildBlocks(names) {
  $('blocks').textContent = '';
  icons.forEach((src, i) => {
    const b = document.createElement('button'), im = document.createElement('img'), n = document.createElement('i');
    im.src = src; im.alt = ''; b.setAttribute('aria-label', String(names[i] || i + 1));
    b.append(im, n);
    b.onclick = () => { buzz(10); send({ t: 'sel', i }); markBlocks(i); };
    $('blocks').appendChild(b);
  });
  const now = Math.max(0, sel); sel = -1; markBlocks(now);
}
function markBlocks(i) {
  const list = $('blocks').children;
  for (let k = 0; k < list.length; k++) {
    list[k].classList.toggle('on', k === i);
    list[k].classList.toggle('none', !!adv && !adv[k]);
    list[k].lastChild.textContent = adv ? adv[k] || 0 : '';
  }
  if (i !== sel && list[i]) list[i].scrollIntoView({ inline: 'center', block: 'nearest' });
  sel = i;
}

// ---------- the card that is open on the TV ----------
function showCard(d) {
  const list = Array.isArray(d.list) ? d.list : null;
  $('ui').classList.toggle('hidden', !list);
  if (!list) return;
  letGo();
  $('uiTitle').textContent = d.title || '';
  $('uiText').textContent = d.text || (list.length ? '' : t.padPhone);
  const box = $('uiList');
  box.textContent = '';
  const short = list.filter((b) => b[0].length <= 2).length;
  box.classList.toggle('keys', short >= 6); // the number pad of the maths homework
  list.forEach(([label, off, kind], i) => {
    const b = document.createElement('button');
    b.textContent = label; b.disabled = !!off;
    b.className = (kind === 1 ? 'go' : kind === 2 ? 'on' : '') + (label.length > 2 ? ' wide' : '');
    b.onclick = () => { buzz(15); send({ t: 'tap', i, l: label }); };
    box.appendChild(b);
  });
}

// ---------- stick, looking around, buttons ----------
const buzz = (ms) => { try { navigator.vibrate && navigator.vibrate(ms); } catch { /* not allowed */ } };
const R = 62;
let walkId = null, wx = 0, wy = 0, lookId = null, px = 0, py = 0;
const walk = $('walk'), ring = $('ring'), knob = $('knob'), lookZone = $('look');
walk.addEventListener('pointerdown', (e) => { // the stick appears under the thumb, so you can keep your eyes on the TV
  if (walkId !== null) return;
  walkId = e.pointerId; walk.setPointerCapture(walkId);
  const r = walk.getBoundingClientRect();
  wx = e.clientX; wy = e.clientY;
  ring.style.left = wx - r.left + 'px'; ring.style.top = wy - r.top + 'px';
});
walk.addEventListener('pointermove', (e) => {
  if (e.pointerId !== walkId) return;
  let dx = e.clientX - wx, dy = e.clientY - wy;
  const l = Math.hypot(dx, dy);
  if (l > R) { dx *= R / l; dy *= R / l; }
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
  const dead = l < 8;
  inp.x = dead ? 0 : dx / R; inp.z = dead ? 0 : dy / R;
});
const stopWalk = (e) => { if (e && e.pointerId !== walkId) return; walkId = null; inp.x = inp.z = 0; knob.style.transform = ring.style.left = ring.style.top = ''; };
walk.addEventListener('pointerup', stopWalk); walk.addEventListener('pointercancel', stopWalk);
lookZone.addEventListener('pointerdown', (e) => { if (lookId !== null) return; lookId = e.pointerId; lookZone.setPointerCapture(lookId); px = e.clientX; py = e.clientY; });
lookZone.addEventListener('pointermove', (e) => { if (e.pointerId !== lookId) return; inp.lx += e.clientX - px; inp.ly += e.clientY - py; px = e.clientX; py = e.clientY; });
const stopLook = (e) => { if (!e || e.pointerId === lookId) lookId = null; };
lookZone.addEventListener('pointerup', stopLook); lookZone.addEventListener('pointercancel', stopLook);

for (const b of document.querySelectorAll('[data-b]')) {
  const k = b.dataset.b;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('down'); buzz(12); send({ t: 'b', k, d: 1 }); });
  const up = () => { if (!b.classList.contains('down')) return; b.classList.remove('down'); send({ t: 'b', k, d: 0 }); };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
}
function letGo() {
  stopWalk(); stopLook(); inp.lx = inp.ly = 0;
  for (const b of document.querySelectorAll('.down')) { b.classList.remove('down'); send({ t: 'b', k: b.dataset.b, d: 0 }); }
}
setInterval(() => {
  if (!tv) return;
  const f = (v, k) => Math.round(v * k) / k, x = f(inp.x, 100), z = f(inp.z, 100), key = x + ',' + z, now = performance.now();
  if (key === last && !inp.lx && !inp.ly && now - lastAt < 400) return; // a message at least every 0.4 s shows the phone is here
  send({ t: 'i', x, z, lx: f(inp.lx, 10), ly: f(inp.ly, 10) });
  inp.lx = inp.ly = 0; last = key; lastAt = now;
}, 33);
setInterval(status, 500);

// ---------- start ----------
let lock = null;
const awake = () => { try { navigator.wakeLock?.request('screen').then((l) => (lock = l), () => {}); } catch { /* not supported */ } };
$('go').onclick = () => {
  if (code.length !== 5) { code = cleanCode($('code').value); if (code.length !== 5) { $('code').focus(); return; } history.replaceState(null, '', '#' + code); connect(); }
  me.name = $('name').value.trim().slice(0, 16); keep();
  ready = true; startedAt = performance.now();
  $('start').classList.add('hidden');
  const el = document.documentElement;
  if (el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch { /* not supported */ } }).catch(() => {});
  awake(); hello(); status();
};
document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); else if (ready) { if (!lock || lock.released) awake(); status(); } });
window.addEventListener('pagehide', () => { send({ t: 'bye' }); });
window.addEventListener('hashchange', () => location.reload());
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
connect();
