# Котоблоки / Kotoblocks

**English** · [Українська](#українська)

A 3D block-building game that runs in the browser. Build with colourful toy blocks and explore a city, an island and a snowy valley
together with three cat friends: Simon, Markiza and Mia. Play alone or with up to 8 friends.
The game speaks **English and Ukrainian**: it picks your browser's language, and you can switch any time with one button in the menu.

### ▶ Play: https://fly304625.github.io/kotoblocks/

Works on computers (keyboard and mouse) and on phones and tablets (touch controls, best in landscape). No install, no sign-up, no ads.

| | |
|---|---|
| ![A city street with cats](docs/city.jpg) | ![The city from above](docs/city-air.jpg) |
| ![The city at night](docs/city-night.jpg) | ![The main menu](docs/menu.jpg) |
| ![Cat Island](docs/island.jpg) | ![Snowy Valley](docs/snow.jpg) |

### Locations
- **City:** streets with lane markings and crossings, houses, shops, towers with stairs inside, parks and street lamps.
  Cars, vans and buses drive around and stop for you, your cats and people. People stroll on the sidewalks and say hello.
  At night the windows light up.
- **Cat Island:** forests, hills, beaches and the sea.
- **Snowy Valley:** pine trees, a frozen lake, mountains all around and a snowman.

Each location is 192×192 blocks and is saved separately on your device.

### Modes
- **Building:** unlimited blocks, nobody bothers you.
- **Adventure:** collect blocks by breaking them. At night the soft purple Glooms come out, and the cats help chase them away.
  Pet a cat to get health back.

### Playing with friends
Open *Play with friends → Create a room* and tell your friends the 5-letter code. They type it in and join your world
(up to 8 players). There is no chat. Under the hood the game uses WebRTC through [Trystero](https://github.com/dmotz/trystero):
browsers find each other through public Nostr relays (only an encrypted handshake goes there), and game data then flows directly
between the players' browsers. Some strict school or mobile networks block direct connections.

### Controls
| Keyboard and mouse | Touch |
|---|---|
| WASD walk, Shift run, Space jump/swim | Joystick on the left (push to the edge to run) |
| Mouse to look | Drag on the screen to look |
| Left click break, right click place | ⛏ break (hold), 🧱 place, ⬆ jump |
| 1–9, 0 or wheel: pick a block | Tap a block at the bottom |
| E pet a cat, Esc pause | 🐾 pet a cat, ⏸ pause |

### Run it yourself
Serve the folder with any static web server, e.g. `python3 -m http.server`, and open `http://localhost:8000`. There is no build step.
`node tools/build.js` (needs `esbuild`) bundles a single-file offline copy into `dist/kotoblocks.html`, which has no multiplayer.

### Privacy
No accounts, no ads, no analytics. Your name and worlds are stored only in your browser.
In a shared room, the other players in that room see your name and moves, and, as with any WebRTC connection, their browsers can see your network address.

### Licence
MIT. See [LICENSE](LICENSE) and [CREDITS.md](CREDITS.md). Kotoblocks is an independent original game with its own art, characters and sounds,
not affiliated with any other game or company.

---

## Українська

[English](#котоблоки--kotoblocks) · **Українська**

3D-гра в кубики, яка працює просто в браузері. Будуй з яскравих іграшкових блоків і досліджуй місто, острів і сніжну долину
разом із трьома котиками: Саймоном, Маркізою та Мією. Грай сам або з друзями, до 8 гравців.
Гра **українською та англійською**: мова вибирається за мовою браузера, а змінити її можна однією кнопкою в меню.

### ▶ Грати: https://fly304625.github.io/kotoblocks/

Працює на комп'ютері (клавіатура й мишка) і на телефоні чи планшеті (сенсорне керування, найзручніше горизонтально).
Нічого не треба встановлювати й реєструватися, реклами немає.

### Локації
- **Місто:** вулиці з розміткою й зебрами, будинки, крамниці, багатоповерхівки зі сходами всередині, парки й ліхтарі.
  Їздять машини, фургони й автобуси, які зупиняються перед тобою, котами й людьми. Люди гуляють тротуарами й вітаються.
  Вночі світяться вікна.
- **Котячий острів:** ліси, пагорби, пляжі й море.
- **Сніжна долина:** ялинки, замерзле озеро, гори довкола й сніговик.

Кожна локація має розмір 192×192 блоки й зберігається окремо на твоєму пристрої.

### Режими
- **Будування:** блоків скільки завгодно, ніхто не заважає.
- **Пригода:** блоки треба добувати. Вночі виходять пухнасті фіолетові Темнюки, а котики допомагають їх проганяти.
  Погладь котика, щоб відновити здоров'я.

### Гра з друзями
Натисни *Грати з друзями → Створити кімнату* і скажи друзям код із 5 символів. Вони вводять його і з'являються у твоєму світі
(до 8 гравців). Чату немає. Гра з'єднує браузери напряму через WebRTC (бібліотека [Trystero](https://github.com/dmotz/trystero)):
гравці знаходять одне одного через публічні Nostr-сервери (туди йде лише зашифроване «рукостискання»), а дані гри передаються
безпосередньо між браузерами. Деякі шкільні чи мобільні мережі блокують пряме з'єднання.

### Керування
| Клавіатура й мишка | Сенсорний екран |
|---|---|
| WASD ходити, Shift бігти, Пробіл стрибнути/плисти | Джойстик зліва (до краю = бігти) |
| Мишка: озиратися | Тягни пальцем по екрану, щоб озиратися |
| Ліва кнопка ламає, права ставить блок | ⛏ ламати (тримай), 🧱 поставити, ⬆ стрибнути |
| 1–9, 0 або коліщатко: вибір блока | Торкнись блока внизу |
| E погладити котика, Esc пауза | 🐾 погладити котика, ⏸ пауза |

### Приватність
Без акаунтів, реклами й аналітики. Ім'я і світи зберігаються лише у твоєму браузері.
У спільній кімнаті інші гравці бачать твоє ім'я й рухи, а їхні браузери, як і за будь-якого WebRTC-з'єднання, бачать твою мережеву адресу.

### Ліцензія
MIT. Див. [LICENSE](LICENSE) і [CREDITS.md](CREDITS.md). «Котоблоки» — самостійна оригінальна гра з власною графікою, персонажами
й звуками, не пов'язана з жодною іншою грою чи компанією.
