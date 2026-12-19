# The Four Corners

A third-person open-world game that runs in the browser, published as a
Claude Artifact at

    https://claude.ai/code/artifact/953ca670-1ffb-4119-a0a9-1c0007f8fa5e

Everything in it is original work made for this project — world, creatures,
characters, props, textures and music. Nothing is modelled on, named after,
or copied from another game, and no text from any book appears in it. Keep
it that way: if something needs a new creature, building or tune, invent
one rather than reaching for an existing property's version.

## Running it

```bash
cd hyrule-open && python3 -m http.server 8781
```

Node 22 is installed via nvm (the system `node` is v8, so source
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

## The files

| File | What lives there |
|---|---|
| `main.js` | boot; puts `three` on `window` before anything imports |
| `game.js` | the game: input, camera, player, combat, props, traffic, moods |
| `world.js` | height field, erosion bake, biomes, POIs, the road, towns |
| `erode.js` | hydraulic + thermal erosion, flow map, ocean/lake resolution |
| `terrain.js` | clipmap terrain, the sea shader |
| `textures.js` | procedural albedo/normal maps, triplanar application, paving |
| `look.js` | the material factory; ink vs natural pipelines, env probe |
| `post.js` | EffectComposer chain: SSAO, bloom, grading, SMAA |
| `flora.js` | grass tufts, grown trees, boulders, bushes, road kerbs |
| `actors.js` | player, enemies, travellers, horses, carts, coaches, gear |
| `humanoid.js` | the parametric body every biped is built from |
| `skin.js` | sweep-to-skinned-mesh engine underneath all of it |
| `props.js` | waystones, delves, towns, the University, chests, effects |
| `sky.js` | sky dome, day cycle, the lighting rig, rain |
| `audio.js` | generative score, the lute voice, sound effects |
| `save.js` | three save files, artifact store with localStorage fallback |
| `ui.js` | HUD, menus, map, controls reference |

## Decisions worth knowing

- **Per-file world seed.** Each save rolls its own seed; the land is rebuilt
  when a file's seed differs from what is loaded. Noise *and* the coordinate
  hash fold the seed in, so POI placement moves with the terrain.
- **Erosion is the terrain.** `rawHeight()` is only a starting point; the
  playable field is a 1024² grid, eroded, then sampled. Detail noise fades
  out near sea level — without that it re-cuts the coastline into puddles.
- **`resolveWater`** floods from the map edge to find the real ocean; closed
  basins become lakes if large, filled ground if small.
- **The road is geometry, not a colour.** `textures.js` takes the road
  polyline as uniforms and measures distance per fragment. Never infer
  "this is road" from the vertex colour — that paved every grey rock in the
  world and was the cause of a long bug.
- **Figures' origins are at their feet.** To seat someone on a bench at
  height h, set their local y to `h − hipY`, not to `h`.
- **Riders are parented to what they ride**, not placed alongside by road
  distance; otherwise they drift off on every bend.
- **Cleared ground stays clear.** Killing a wanderer records its cell in
  `f.cleared`; the spawner skips cells cleared within an in-game day.
- **Quality governs itself.** `governQuality` watches frame time and moves
  a tier that drives pixel ratio, bloom, AA and grass reach.

## Working style

- Verify in the browser preview before publishing; drive frames manually
  with `g.update(1/60)` when rAF is throttled.
- A temporary `window.__g = game;` appended to `main.js` makes the game
  reachable from `preview_eval`. **Always remove it before publishing.**
- Module caching in the preview is sticky: reload with
  `location.href = location.pathname + '?v=' + Date.now()`.
- Publish with the full `files` map so no module goes stale.
- The page can save its own versions. If a publish is refused, read the live
  version and merge onto it rather than forcing.

## Audio notes

The score is written themes per mood (`THEMES` in `audio.js`), played on a
plucked-string voice (`_pluck`) built from stretched partials with per-note
variation and three body resonances. A −7 dB shelf and a 3.4 kHz lowpass sit
on the music bus. Melody notes are cut at the next note's attack: two notes
of a tune sounding together read as a wrong note, not harmony.

To audition a change without hunting in-game, render offline with an
`OfflineAudioContext` in the preview, mirror the bus filters, and hand the
WAV over — I cannot hear it, so a rendered file is the only honest check.
