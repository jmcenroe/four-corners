# The Four Corners

A third-person open-world game that runs in the browser, published as a
Claude Artifact at

    https://claude.ai/code/artifact/953ca670-1ffb-4119-a0a9-1c0007f8fa5e

**It is set in Patrick Rothfuss's Kingkiller Chronicle** — deliberately,
as fan work, drawing on *The Name of the Wind*, *The Wise Man's Fear*,
*The Lightning Tree* / *The Narrow Road Between Desires*, and a
speculative reading of *The Doors of Stone*. See `LORE.md`, which holds
the world mapping and the Doors of Stone interpretation the game is
built on; read it before adding any place, creature or line of dialogue.

Two rules on top of that:

- **No prose from the books is reproduced** — no verse, no song, no line
  of narration. Names, places and ideas are borrowed; every word in the
  game is written for it.
- **Not for sale.** It is a personal project in someone else's world.

The art, music, terrain and code are all still original to this project,
and still procedural — see the hard constraint below.

## Running it

```bash
python3 -c "import http.server,os;os.chdir('four-corners');H=type('H',(http.server.SimpleHTTPRequestHandler,),{'end_headers':lambda s:(s.send_header('Cache-Control','no-store'),http.server.SimpleHTTPRequestHandler.end_headers(s))});http.server.ThreadingHTTPServer(('127.0.0.1',8781),H).serve_forever()"
```

A plain `python3 -m http.server 8781` works too, but caches — see
Working style. Node 22 is installed via nvm (the system `node` is v8, so source
`~/.nvm/nvm.sh` first if a tool needs it).

## Hard constraints

**The artifact sandbox blocks every external fetch.** Scripts load only from
the allowlisted CDNs; no images, models, audio files or data can be
downloaded. Everything is generated at runtime. This is why the terrain,
textures, characters and score are all procedural — it is not a stylistic
choice that can be revisited without changing where the game is hosted.

`assets.js` is the one exception path: it probes `assets/manifest.json` at
boot, fails instantly inside the artifact, and falls through to the
procedural builders. Drop GLBs in `assets/` and serve locally to see model
versions. Slots: player, waystone, delve, chest, statue, inn, university.

## The standalone version

`standalone/` makes the same game into one page that asks nobody else for
anything (three, fonts and modules all inside `index.html`), for family to play
outside Claude. J: "It needs to perpetually include any updates we make here."

- A host that is connected to the repository builds it from `master`:
  `npm --prefix standalone ci && npm --prefix standalone run build`, out of
  `standalone/dist`. So a merge is a release. Publishing the artifact is still
  a separate step. Nothing in `dist` is committed.
- `build.mjs` reads the repo's own `index.html` and `main.js` and stops if the
  few lines it swaps have changed. The checks on GitHub run it.
- `wrap.js` is what only that page has: full screen, the home screen note, and
  `look`, which asks `version.txt` whether there is a newer build and changes over
  on the title page only. `sw.js` keeps the last version for playing offline.
- Saves there are in the browser (`save.js` finds no `window.claude`), apart
  from the artifact's, and never leave that device.

## The files

| File | What lives there |
|---|---|
| `main.js` | boot; puts `three` on `window` before anything imports |
| `game.js` | the game: input, camera, player, props, waystones, delves, moods |
| `fight.js` | swings, arrows, bombs, the enemies from where they turn up to what they drop, and what he picks up and drinks |
| `arms.js` | what he fights with: bare hands, pig iron, the swords, what a smith wants for each, who drops what, and the bouts at Haert |
| `pace.js` | watching the frame time and picking the quality tier |
| `folk.js` | the people on the road and in the towns: who is about, where they walk, speaking to them, bumping them, hurting them, what happens in a town |
| `words.js` | what they say, the people with names, and what the counters say |
| `masters.js` | the nine masters: what they say, and which of them is out on the grounds at what hour |
| `world.js` | height field, erosion bake, biomes, POIs, the road, towns |
| `atlas.js` | the map in the front of the book, plotted: coast, islands, lakes, ranges, the Eld, the road |
| `erode.js` | hydraulic + thermal erosion, flow map |
| `terrain.js` | clipmap terrain, the sea shader |
| `textures.js` | procedural albedo/normal maps, triplanar application, paving |
| `look.js` | the material factory; ink vs natural pipelines, env probe |
| `post.js` | EffectComposer chain: SSAO, bloom, grading, SMAA |
| `stage.js` | shaders written before they are needed; giving memory back |
| `flora.js` | grass tufts, which tree and shrub stands where, the shared trees, boulders, road kerbs, the roof over the Eld |
| `grow.js` | what every plant is put together from: cards of leaf, tubes of bark, crowns |
| `wilds.js` | which country each plant belongs to, and the trees, undergrowth and flowers only one country has; the Eld's own |
| `actors.js` | player, enemies, travellers, horses, carts, coaches, gear |
| `motion.js` | gaits, sword strokes, bow, swimming, horses, blending between poses |
| `humanoid.js` | the parametric body every biped is built from |
| `face.js` | everybody's head: the skull, what makes one face not another, hair, beards, caps and hoods |
| `cloth.js` | the hero's cloak, simulated |
| `skin.js` | sweep-to-skinned-mesh engine underneath all of it |
| `solids.js` | triangles filed by the metre, boxes and circles: the arithmetic of not going through things |
| `bounds.js` | what is underfoot, what stops a body, where the lens may be |
| `wreck.js` | cutting grass, shrubs and trees; breaking jars, crates and carts; the pieces, and mending |
| `town.js` | the kit every town is laid with, six of the towns, and the wayside inn: houses, walls, shops, doors that open, plans |
| `farm.js` | what happened to the Mauthens: Nina, the three things to find at the farm, waiting for dark, and what Skarpi knows |
| `barrow.js` | Barrow Hill after dark: the blue fire, who stands at it, the dead who get up, and the piece of the pot |
| `trebon.js` | the plans of Trebon and the Mauthen farm, laid with the kit in `town.js` |
| `haert.js` | the plan of Haert: stone houses dug into a hillside, the school and its yard, the baths, the parks, the sword tree |
| `levinshir.js` | the plan of Levinshir: one dirt road, a porch on every house, the tavern, the mayor's at the far end |
| `college.js` | the plan of the University and its town: streets, halls, shops, inns, laid with the kit in `town.js` |
| `docks.js` | the docks of Tarbean: quay, jetties, ships, cranes and warehouses, and the lanes of Waterside behind them, laid with the kit in `town.js`; the derrick's round |
| `severen.js` | the plan of Severen: the Sheer and its two stairs, the city below, the Maer's house and the streets above, laid with the kit in `town.js` |
| `lifts.js` | riding the two lifts up the Sheer, their fares, and the horses on the walk |
| `rides.js` | hailing a cart or a coach on the Great Stone Road, the fare, the seat, and being put down |
| `haggle.js` | asking for it cheaper: who will come down, how far, and what comes of asking too much |
| `gates.js` | Severen's three gates: shut at sundown, open at sunrise, and being let through between; the doors of halls that keep hours |
| `haven.js` | the plan of Haven, the asylum in the woods: the manor, its fence and its grounds |
| `asylum.js` | the inside of Haven: the hall, the second floor, Whin's room, the copper room, and who is in them |
| `rooms.js` | the insides: the Eolian, the playhouse and every taproom, each one built whole |
| `inns.js` | what is in each of the twelve inns round the University that are not Anker's |
| `fishery.js` | the inside of the Fishery: benches, forges, kilns, drenches, fifty lamps, the stair and walkways |
| `artificers.js` | who works in the Fishery, at what, and when; their lines, and everything in there that can be tried or read |
| `indoors.js` | going in and out, who is in there, what is on, the bar, playing for the pipes |
| `instruments.js` | the fiddle, lute and flute, and how a body holds each |
| `fire.js` | the fires in hearths and camps: flames, burnt logs, coals, sparks, smoke |
| `masonry.js` | the town surfaces, and the builder that merges them |
| `props.js` | waystones, delves, the University, chests, effects |
| `warren.js` | the plan of the Underthing as numbers: rooms, passages, stairs, floors |
| `under.js` | the Underthing built from that plan, Auri, and going in and out |
| `undermap.js` | the map of the Underthing, drawn from that plan as he walks it |
| `medica.js` | the inside of the Medica: the hall, the ward, the theatre, the dispensary, the linen room and Arwyl's study |
| `physickers.js` | who works and who lies in the Medica, and when; their lines, being mended, and paying for it |
| `halls.js` | the shell the University's halls are laid with: rooms, doors in line with one another, floors at several heights, lamps that follow him |
| `hollows.js` | the inside of Hollows: the hall, the theatre and the nine masters, the hearing room, the steward, the bursar's counting room; who is in there and when |
| `mains.js` | the inside of Mains: the slate of lectures, the lecture theatre, the wrong turnings, the window into the courtyard; who is in there and when |
| `crucible.js` | the inside of the Crucible: the long laboratory, the stills, the stores, the lecture room, Simmon's bench, the scrubbing room |
| `alchemists.js` | who works in the Crucible, and when; their lines, the thing in Simmon's pan, Anisat's one question |
| `mews.js` | the inside of the Mews: the well and its stair, the baths, the two wings of beds, the third floor |
| `lodgers.js` | who lives in the Mews, by day, evening and night; Simmon and Wilem at home; sleeping there |
| `devi.js` | Devi's room over the butcher's in Imre, and what she does there: loans, stitches, and books that are read and not taken away |
| `archives.js` | the inside of the Archives: rooms, readers, and doors that swing |
| `door.js` | the Four-Plate Door: what it does when the Lackless box is held up to it, and the box opening |
| `fears.js` | what is out after dark, by whose country it is |
| `eaters.js` | the sweet-eaters of Tarbean: asking by day, the hunger after dark, and being paid off |
| `sky.js` | sky dome, day cycle, the lighting rig, rain |
| `season.js` | the time of year, from the days a file has seen |
| `weather.js` | the systems that cross the map, and the snow they leave lying |
| `cover.js` | the picture from above that tells the snow what has a roof over it |
| `audio.js` | generative score, the lute voice, sound effects |
| `scores.js` | how written music is read: chords, lines, ways of playing them; which town plays what |
| `pieces.js` | the music: a piece for the orchestra for every place but the Underthing |
| `orchestra.js` | the orchestra: strings, winds, harp and drums worked out as samples, and the hall |
| `trade.js` | goods by the load, work from the inns, the smith's coats, and what each pays |
| `goals.js` | what he is after: the paths, the goals on each, and which one a file has come to |
| `outlaws.js` | the four with a price on them: which camp each has, what he drops, the bounty, and the great oak in the Eld |
| `fae.js` | the other side of the ring in the Eld: the dusk, the dark, what listens there, and the cloak of shadow |
| `student.js` | being at the University: admissions, tuition, lectures, rank, who speaks for him, a bed in the Mews and what goes with it, paid work in the Fishery, and what Devi's loans come to |
| `rival.js` | the trouble with Ambrose: the song, the hired men, the burning, the gram, and the charge at Hollows |
| `shops.js` | every counter and its prices, the tinker, the money-changer, a bed at an inn, what the Iron Wheel asks |
| `signs.js` | the Chandrian's seven signs: which place each happens at, what it looks like, and what comes of going or keeping away |
| `sympathy.js` | binding heat into an enemy: the links, what each costs in Alar, and Heart of Stone from Elxa Dal |
| `money.js` | the two coinages, purses, and which coin is good where |
| `assets.js` | optional GLB models from `assets/`; finds nothing in the artifact |
| `save.js` | three save files, artifact store with localStorage fallback |
| `ui.js` | HUD, menus, map, controls reference, world speech |

Plus `LORE.md` — the setting, and the reading of *The Doors of Stone*
that the waystones, the signs and the four-plate door are built on —
and `NEXT.md`, the roadmap: the economy,
towns worth stopping in, seasons, and making
it playable on a phone.

## Decisions worth knowing

Hard-won, and most of them undo something that looked right. They are kept by
subject in `docs/`. **Before changing any of these, read its file first**; a
change that crosses two subjects needs both.

| Read | Before changing |
|---|---|
| [world.md](docs/world.md) | the shape of the land, water, the road, the bridge, greystones, nations, or where anything stands |
| [towns.md](docs/towns.md) | a town, its houses, walls, shops, docks, lifts or crowds |
| [interiors.md](docs/interiors.md) | an inn, the Eolian, the Archives, the Underthing, a delve, a hearth or a camp fire |
| [nature.md](docs/nature.md) | grass, trees, shrubs, stones, the Eld, the year, rain or snow |
| [graphics.md](docs/graphics.md) | a shader, material, light, the sea, quality tiers, or anything that costs frame time |
| [bodies.md](docs/bodies.md) | a figure, a gait, a stroke, the cloak, swimming, sprinting or slopes |
| [solids.md](docs/solids.md) | collision, what is underfoot, or the camera |
| [play.md](docs/play.md) | fights, loot, breaking things, money, talk, death, saving or people on the road |
| [screens.md](docs/screens.md) | the big map, the mini map, the HUD, menus or touch |
| [audio.md](docs/audio.md) | music, sound effects or how a phone is unlocked for sound |

A new decision goes in the file for its subject, not here.

These catch people whatever they are working on:

- **The player is Kvothe** (J's choice), with the red hair and green eyes.
  So Kote is nowhere in the game, Bast minds the inn at Newarre, and no
  line may treat Kvothe or the innkeeper there as somebody else.
- **`WORLD.seaLevel` is the only waterline, and it is 0.9, not 0.**
  Four systems used to disagree: the map painted ocean below 0.2, the
  water sheet drew below -0.45, swimming needed -0.75, and the field
  inside the playable radius never goes below 0.00 at all — so the
  sea was unreachable and a third of the map was flat dead ground
  that looked like grass. Anything testing for water reads `WORLD.seaLevel`.
- **`steep` is `1 - cos(angle)`, not a gradient.** It is a much
  smaller number than it feels like: 0.22 is a thirty-nine degree
  hillside. Every building placement threshold had been written as if
  it were a gradient, which let slabs onto ground no slab could sit
  on. So had the rock colours, which waited for 65 degrees and reached
  half a percent of the land; soil now gives out between 37 and 47. `GENTLE` (0.045) is about 17 degrees, `EASY` (0.06) about 20.
- **`footAt` is where a foot goes, `standAt` is where the body rides.** The
  first is the top of whatever is there. The second is smooth: it goes up a
  stair along the noses of the steps and starts up before the edge of a
  slab. Ask one of these, not `heightAt`, for anything that stands.
  Things you walk on that are not the land say so: `m.tread` in a town,
  `userData.tread` on a prop.
- **Test collision at an angle that is not 0 or 90.** `pushOutOfSolids`
  turned blocker boxes the wrong way for a long time, and it could not
  be seen at Newarre (0) or Tarbean (177). At Atur (41) over half the
  points inside walls and houses were not solid, at Severen (-151)
  three quarters.
- **`here` is where he is on the map.** Indoors and underground `p.x` and `p.z`
  are places in the room. Coin, towns, bearings and both maps ask `here`.
- **Changing what a house has outside it must not roll the dice differently**,
  or every house after it changes too. See the jars in `clutter`.
- **Lamps are descriptions; `lendLights` owns the real lights.** Every
  `PointLight` costs every lit pixel, in range or not, and the count is
  compiled into every shader, so approaching a town recompiled the
  world. The scene (`World` in `game.js`) notices a `PointLight` when
  what carries it is added: it is moved to `LAMP_LAYER` and the nearest
  3-8 (by tier) are copied into a fixed pool. So hang the lamp on its
  object *before* adding the object, or pass it to `scene.keepLamps`; a
  lamp nobody noticed is a real light, and recompiles every shader.
- **Surface hooks go on after `_decorate`.** `addWind` replaces
  `onBeforeCompile`, so anything chained before it is silently lost.
  Cloud shadow was, on everything that grows. A hook that needs a world
  position must also apply `instanceMatrix`, or every plant stands at
  the origin and the whole wood darkens at once.
- **Nothing is drawn for the first time in play.** The first bandit, cart or
  town each stopped the picture while its shader was written, about ten times
  in a lap of the road. `rehearse` draws one of everything at boot; put a new
  kind of thing in its list. `game.cast` is kept because its materials keep
  the programs alive. A change of tier asks for its shaders first
  (`askForTier`) and happens when they are ready. Delves are not covered.
- **What leaves the world goes through `clearAway`.** `scene.remove` alone
  leaves shapes and bones on the graphics card: 183 MB became 401 in three
  kilometres of road, now 75 and 103. Towns are kept, so `clearProp` spares
  them.

## Working style

- **`node --test checks/*.test.mjs` before pushing** (about 35 s). Run
  `npm --prefix standalone ci` once first, or the checks on people are skipped. GitHub runs the same on every pull request. It covers syntax,
  imports, the land on the four seeds, greystones, the road, the stair,
  `solids.js`, saves, and how everybody in `actors.js` is put together. It
  never opens a browser, so it says little about how the game looks or
  plays. New towns, greystones or save fields belong in it.
- **GitHub also plays it in a browser** (`.github/workflows/qa.yml`, running
  `checks/browser-qa.mjs`): four seeds, at a desk and on a phone both ways up,
  from BEGIN through walking, the map, the touch buttons, and save and reload.
  It is nobody's page there, so it also sees that a visitor can't spin or glide.
  A pull request is also taken to the places its files build, and master to all
  of them. The first line it writes is `QA: PASS` or `QA: FAIL`: as one comment
  on a pull request, and on master as the issue "Latest QA Findings", which is
  open while something is wrong.
  - Whoever opened a pull request fixes what it finds there before asking for a
    merge. After a merge, wait for master's run before publishing the artifact,
    and fix a failure in a new pull request.
  - It puts `window.__g` in as it serves `main.js`; the repo never holds it.
    How to run it here is at the top of the file. `--only phone` or
    `--only "seed 777"` is about a minute.
  - A new town file goes in its `PLACES`, or a change to it goes everywhere.
- Verify in the browser preview before publishing; drive frames manually
  with `g.update(1/60)` when rAF is throttled.
- **You cannot measure frame rate in this preview. At all.** An empty
  rAF loop that renders nothing measures 29 ms here — the pane paces
  itself at about 34 fps, so every ms figure it gives back is the
  harness, not the game. A synchronous `g.update()` loop is worse
  (batches of 15, 191, 237, 244 ms at a fixed viewpoint with nothing
  changing). Resolution changes nothing either, which is the tell.

  Measure **work** instead, which is honest and stable:
  `renderer.info.render.triangles` and `.calls` after an explicit
  `renderer.render()`, instance counts per Scatter, and CPU time with
  `draw` stubbed out. Budget: a busy view wants to stay near 400k
  triangles; the Eld, the worst case in the world, is the one to watch.
- A temporary `window.__g = game;` appended to `main.js` makes the game
  reachable from `preview_eval`. **Always remove it before publishing.**
- Module caching in the preview is sticky, and a query string on the
  *document* does not reach the modules it imports — the browser serves
  them from the HTTP cache and you test yesterday's code. The launch
  config therefore runs a `SimpleHTTPRequestHandler` that sends
  `Cache-Control: no-store`; a plain `python3 -m http.server` will lie to
  you. If a module still looks stale, `fetch(url, {cache: 'reload'})` the
  file list and then reload.
- Publish with the full `files` map so no module goes stale.
- The page can save its own versions. If a publish is refused, read the live
  version and merge onto it rather than forcing.
