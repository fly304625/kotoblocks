# Котоблоки / Kotoblocks

A small 3D block-building game for the browser, made for one young builder and open for everyone.
Build with colourful toy blocks and explore with three cat friends: Simon, Markiza and Mia.
Ukrainian and English. Works with keyboard and mouse, and on phones and tablets with touch controls.

**Play:** https://fly304625.github.io/kotoblocks/

## Locations
- **City** – streets with lane markings and crossings, houses, shops, towers you can go inside, parks,
  street lamps, and traffic: cars, vans and buses that stop for you, your cats and people. People stroll
  on the sidewalks and say hello.
- **Cat Island** – forests, hills, beaches and the sea.
- **Snowy Valley** – pine trees, a frozen lake and mountains all around.

Each location is 192×192 blocks and is saved separately on your device.

## Modes
- **Building:** unlimited blocks, nobody bothers you.
- **Adventure:** collect blocks by breaking them; at night the soft purple Glooms come out, and the cats help.

## Playing with friends
Press *Play with friends → Create a room*, and tell a friend the 5-letter code. They type it in and join your world
(up to 4 players). There is no chat. The game uses WebRTC through [Trystero](https://github.com/dmotz/trystero):
browsers find each other through public Nostr relays (only an encrypted handshake goes there), and then game data
flows directly between the players' browsers. Some strict school or mobile networks block direct connections.

## Controls
Keyboard: WASD walk, Space jump/swim, Shift run, mouse look, left click break, right click place,
1–9/0 or the wheel to pick a block, E pet a cat, Esc pause.
Touch: joystick to walk, drag to look, buttons to break, place, jump and pet; tap a block at the bottom to pick it.

## Run locally
Serve the folder with any static server, e.g. `python3 -m http.server`, and open `http://localhost:8000`.
No build step. `tools/build.js` (needs `esbuild`) bundles a single-file offline copy into `dist/kotoblocks.html`
(that copy has no multiplayer).

## Privacy
No accounts, no ads, no analytics. Your name and worlds are stored only in your browser.
In a shared room, the other players in that room see your name and moves; as with any WebRTC connection,
their browsers can see your network address.

## Licence
MIT. See [LICENSE](LICENSE) and [CREDITS.md](CREDITS.md). This is an independent original game;
it is not affiliated with any other game or company.
