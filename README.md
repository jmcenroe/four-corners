# The Four Corners

A third-person open-world game that runs in a browser tab, set in the world of
Patrick Rothfuss's *Kingkiller Chronicle*. A personal fan project.

**[Play it](https://claude.ai/artifact/KRrB2A5mnbRwYCrAjQDYy3)** on a computer,
phone or tablet. There is nothing to install.

![The University from above, a street beside it, the Great Stone Bridge from the water, and the square by the Archives](docs/screenshots.jpg)

## What is in it

- **You are Kvothe**, on a map laid out after the one in the front of the books.
  The land itself is grown fresh for each new save.
- **Two paths**, and you can switch at any time: follow the greystones that have
  started to wake, or get into the University and pay for it.
- **Places to walk into**: the University and its Archives, Imre and the Eolian,
  Tarbean, Severen, Trebon, Haert, Levinshir, and the Underthing.
- **Things to do**: swords, bows and sympathy, trade between towns, haggling,
  rides on carts and coaches, and playing for your pipes.
- **Weather, seasons, day and night.**

Everything is made by code as the game runs: land, textures, people and music.
It loads no image, model or sound files.

## Controls

| | Keyboard and mouse | Touch |
|---|---|---|
| Move | WASD | Thumbstick |
| Look | Mouse | Drag |
| Jump | Space | JUMP |
| Sprint | Shift | Double-tap the stick and hold |
| Attack | Left click | HIT |
| Use, talk, open | E | USE |
| Map | Tab | Tap the mini map |
| Menu | Esc | MENU |

Gamepads work too. The full list is in the game: press H.

## Run it yourself

There is no build step. From the repository folder:

```bash
python3 -m http.server 8781
```

Then open <http://localhost:8781>. It needs a connection, because three.js and
the fonts come from a CDN. If a change does not show up, the browser has cached
the old file.

To make one page that works offline, with Node 22:

```bash
npm --prefix standalone ci
npm --prefix standalone run build
```

Open `standalone/dist/index.html`.

## Check a change

```bash
npm --prefix standalone ci        # once
node --test checks/*.test.mjs
```

GitHub runs these on every pull request, and also plays the game in a real
browser when code has changed.

## Where to read more

| | |
|---|---|
| [CLAUDE.md](CLAUDE.md) | how the code is laid out, file by file, and the rules for changing it |
| [docs/](docs) | why things are the way they are, by subject |
| [LORE.md](LORE.md) | the setting, and what is from the books and what is ours |
| [NEXT.md](NEXT.md) | what is done and what is still open |

## About the books

The world, its names and its people belong to Patrick Rothfuss. This is
unofficial fan work, not connected to him or his publishers, and not for sale.
No text from the books is used: every line in the game was written for it.
