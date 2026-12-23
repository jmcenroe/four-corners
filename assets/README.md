# External assets

Drop GLB files here plus a `manifest.json`, then run the game from a local
server. Anything listed is used; anything missing keeps its procedural
version. The published artifact can't fetch, so it ignores this folder
entirely — one codebase, both looks.

```json
{
  "player":     "traveller.glb",
  "waystone":   "waystone.glb",
  "delve":      "delve-mouth.glb",
  "chest":      "chest.glb",
  "statue":     "iron-wheel.glb",
  "inn":        "inn.glb",
  "university": "university.glb"
}
```

## Running with assets

```bash
python3 -c "import http.server,os;os.chdir('four-corners');H=type('H',(http.server.SimpleHTTPRequestHandler,),{'end_headers':lambda s:(s.send_header('Cache-Control','no-store'),http.server.SimpleHTTPRequestHandler.end_headers(s))});http.server.ThreadingHTTPServer(('127.0.0.1',8781),H).serve_forever()"
```

Run it from the folder that holds `four-corners`. A plain
`python3 -m http.server` works too, but the browser then keeps old copies of
the modules and you test yesterday's code.

Then open http://localhost:8781 — the loading screen will show
"looking for assets" and the models take over.

## Requirements per model

- **GLB**, Y-up, metres, origin at the base centre (feet / foundation).
- Textures embedded in the GLB.
- Keep them light: props under ~15k triangles, the player under ~25k.
- The player model must be rigged if you want the existing animation to
  drive it; unrigged, it will render as a static figure. Bone names should
  match the procedural rig (`hips`, `chest`, `neck`, `head`, `shoulderL/R`,
  `elbowL/R`, `handL/R`, `hipL/R`, `kneeL/R`).

## Meshy prompts

These describe the original designs already in the game — keep them as
written so the models match the world rather than importing someone
else's art.

**player** — "A lone traveller in a hooded wool cloak, mid-20s, road-worn.
Dark grey-brown cloak falling to mid-thigh, open at the front, hood up with
the peak lying back over the shoulders. Slate-blue tunic, pale linen shirt,
leather belt, dark trousers tucked into worn brown boots. Hair the color of flame
at the brow. Stylised realism, muted natural colours, no weapons."

**waystone** — "A leaning weathered stone monolith about 13 metres tall,
roughly square in section and tapering to a blunt crown. Grey granite,
heavily weathered, with four vertical carved channels running its height
and a band of carved marks near the top. A ring of fallen kerb stones
around the base. No inscriptions in any real language."

**delve** — "A low stone doorway into a hillside: two rough jambs, a heavy
lintel, a keystone above, and dark steps descending into shadow. Grey
weathered stone, moss in the joints, a small iron lamp bracket beside the
opening."

**chest** — "A small iron-bound wooden travelling chest, oak boards, four
iron straps, a simple hasp, worn corners. One metre wide."

**statue** — "A large iron wheel mounted upright on a rough stone plinth:
a plain circular rim with six spokes and a solid hub. Rusted iron, pitted
surface, about three metres tall overall."

**inn** — "A two-storey stone and timber roadside inn with a steep slate
roof, small shuttered windows, a stone chimney, a plank door and a hanging
sign bracket with no sign. Weathered, lived-in, no signage or lettering."

**university** — "A range of grey stone academic halls with steep slate
roofs around a courtyard, and one blunt windowless stone tower rising far
above them with corner piers and a single lit door at its foot."
