// Finding each other: relay list, room codes and joining a room. Shared by the game and the phone gamepad page.
import { joinRoom } from 'trystero';

const APP_ID = 'kotoblocks.github.io/v1';
// The same list for everyone, so host and guest always meet on the same relays.
// Many relays at once: if a network or a filtering DNS blocks some, the rest still work.
export const RELAYS = [
  'wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net', 'wss://relay.snort.social', 'wss://relay.nostr.net',
  'wss://nostr-pub.wellorder.net', 'wss://nostr.mom', 'wss://relay.nostr.com', 'wss://yabu.me', 'wss://relay.ditto.pub',
];
// When two phones cannot reach each other directly (mobile internet, strict routers), the traffic goes
// through a free public relay server (Open Relay, static auth). It stays encrypted end to end.
const TURN_HOST = 'staticauth.openrelay.metered.ca', TURN_SECRET = 'openrelayprojectsecret';
let turnServers = [];
async function makeTurn() {
  try {
    const user = `${Math.floor(Date.now() / 1000) + 24 * 3600}:kotoblocks`;
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(TURN_SECRET), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
    const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(user)));
    const credential = btoa(String.fromCharCode(...sig));
    turnServers = [{ urls: [`turn:${TURN_HOST}:80`, `turn:${TURN_HOST}:80?transport=tcp`, `turn:${TURN_HOST}:443`, `turns:${TURN_HOST}:443?transport=tcp`], username: user, credential }];
  } catch { turnServers = []; }
}
makeTurn();
setInterval(makeTurn, 6 * 3600 * 1000);

// how many relays answer from this network: for a clear message when something blocks them
export function probeRelays(ms = 6000) {
  return Promise.all(RELAYS.map((url) => new Promise((res) => {
    let ws, done = false;
    const end = (ok) => { if (done) return; done = true; try { ws && ws.close(); } catch { /* ignore */ } res(ok); };
    try { ws = new WebSocket(url); ws.onopen = () => end(true); ws.onerror = () => end(false); } catch { end(false); }
    setTimeout(() => end(false), ms);
  }))).then((a) => a.filter(Boolean).length);
}
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newCode() {
  const a = new Uint32Array(5);
  crypto.getRandomValues(a);
  return [...a].map((v) => ALPHA[v % ALPHA.length]).join('');
}
export const cleanCode = (s) => (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
// Names of other players are the only free text a child sees from strangers, so they are kept short and plain:
// no links, no phone numbers, no rude words (then the player is shown just as a smiley).
const BAD_NAME = /(https?:|www\.|\.(com|net|org|ua|ru|io|me|gg|ly|tv)\b|t\.me|@|хуй|хує|хуе|пизд|бля|єба|еба|ебл|йоб|сука|сучк|fuck|shit|bitch|dick|cunt|porn|sex|секс|nigg|fag)/i;
export const cleanName = (s) => {
  const n = String(s || '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
  if (!n || BAD_NAME.test(n.replace(/[\s._\-*]/g, '')) || BAD_NAME.test(n)) return '🙂';
  return n.replace(/\d{4,}/g, '…').slice(0, 16);
};
// join a room by name; `secret` goes into the password that protects the handshake
export function openRoom(name, secret, maxUsers) {
  return joinRoom({ appId: APP_ID, password: 'kotoblocks-' + secret, maxUsers, identity: 'none', relayConfig: { urls: RELAYS, warnOnRelayFailure: false }, turnConfig: turnServers }, name);
}
