# Insides

Read before changing an inn, the Eolian, the Archives, the Underthing, a delve, a hearth or a camp fire.

- **The Eolian is a round hall, not a mansion.** J pictured it like the
  playhouse. The book gives no outside, only the room: a round stage with
  galleries circling it on three levels. So `musicHall` is twelve sides, the
  third gallery stands up through the roof as a ring of windows, and the
  silver pipes hang on the porch. Brown shingle, straight slopes: flared and
  green, the two roofs read as a pagoda.
- **In the Eolian the stage is at the end of the bar, and the stairs spiral.** J,
  from the book. The bar runs 184 degrees round the wall from across the room to
  the stage, with Stanchion's stool at that end. `H.spiral` stands a stair in the
  room and bridges it to the edge of a gallery, so nothing comes down behind the
  bar. `counter` is where the bar can be asked at; whoever minds it walks to you.
- **An inside is a delve with better manners.** `mode` is 'delve' in there and
  `indoors` is the door he came by. J asked that every inn, tavern and music
  hall open, so a town or an inn lists `userData.venues` and `INNS` in
  `rooms.js` (or `inns.js`) says what is behind each kind: a new tavern is a line in each,
  and one in `HOSTS`. `stepInto` is the way into any room, the Archives too.
- **Each inn round the University has its own room**, J's word, Anker's left as it
  was. A row in `inns.js` gives sizes, colours and seats, and `fit` adds what no
  other has: a tree, a gilt pony, a barrel to sit in. The books give only the
  names. `limb` there is a round thing through a list of points: use it for
  animals and horns. The wayside inns share four looks, by where they stand.
  `checks/inns.test.mjs` walks every room.
- **A house that is not an inn brings its own rules.** `HOUSES` in `indoors.js`
  gives a kind an object, `u.house`: its mood, who is in (`crew`), how they hold
  themselves (`pose`), what moves (`tick`), what can be tried (`touch`). An inn
  has none and is as it was. The Fishery is the first, in `artificers.js`; its
  room is `fishery.js`, and `makeRoom` picks it.
- **The Fishery is one hall with nothing in the way of seeing it**, 32 by 24 m.
  `WALKS` is the walkways as rectangles that meet and never lap; the rails are
  worked out from them, so a new walk needs no rail drawn. All fifty lamps are
  glass, flame and halo drawn in three calls, and only five real lights carry
  the room. The floor falls 5 cm to each drain, in `floor` as well as in the mesh.
  `checks/fishery.test.mjs` walks to every bench, lamp and drench.
- **The Medica is eight rooms on one floor**, `medica.js`, with the people in
  `physickers.js`. `ROOMS` are inside faces and `DOORS` the ways between them; the
  walls, frames, floors and collision all come from those two, so a new room is a
  row in each. Neighbours are 0.2 m apart, and each draws half of the doorway.
  Four lamps are lit at a time, the nearest to him, and they fade as they change.
  `checks/medica.test.mjs` walks to every bed, seat and basin.
- **A man in a bed is the standing man laid on his back** (`lie`), under a cloth
  shaped to go over him (`cover`). `makePatient(kind, hurt, true)` is without the
  skirt of the shirt, which stands out through the blanket.
- **`work` in `artificers.js` takes a trade.** The Fishery's is `SHOP`; the
  Medica's is `CRAFT`. A trade says which strokes, which tools and how far to lean.
- **What he owes the Medica is `f.medicaOwes`, in drabs.** It is written down when
  he is mended, and the clerk in the hall settles it, in coin or in hours. Over
  40 drabs it is worked off then and there. Nobody is ever refused.
- **Somebody at work indoors is not also outside.** `shift` on a named person in
  `words.js` is the hours they are in the Fishery or the Medica, and `folk.js` leaves them out
  of the streets for those hours. `artificers.js` must not import `words.js`:
  the hours are read the other way, as the file loads.
- **`venueInteraction` stops looking past 130 m from a town's middle.** At 90 two
  of the University's inns had doors that did nothing.
- **A room says what it is**: `floor(x, z, from, foot)`, `sides` and `high`,
  `bars` and `rounds` with a bottom and a top. Three floors lie over one
  another, so whatever asks for a floor or a wall has to say how high it is.
  `u.hull` is a few hundred triangles given by hand for the camera.
- **Nothing throws a shadow in there.** `makeShade` lays a soft dark place under
  every piece of furniture and everybody, in two draws. Without it all floats.
- **A fire is cards worked out in a shader, among real logs.** `makeFire` in
  `fire.js` serves hearth and camp; the logs cut across the flames, which is
  what makes them sit in the wood. The game moves only `tickFire`'s clock. The
  cards' `position` is all zeros and the corners are in `corner`, or the SSAO
  pass draws a square there. Hide `userData.lit` for a dead fire. Hearth cards
  stand straight (`uLean`), or from above they go through the bricks.
- **Five lamps in every room**, as in a delve, or the shaders are written again.
- **What he plays at the Eolian is judged on 54 notes**, three quarters to win,
  and a string goes two thirds through. A talent to try, once a day; after
  that he plays for coin. `f.pipes`. The jot at the door is never a bar.
- **A hand closes on a thing; it is not put near one.** `grip` in
  `instruments.js` takes the point held, the way the shaft runs and the way
  the fingers go, and works the wrist back from the palm. The bow is laid on the
  strings first and the hand follows it. Placed apart, the bow floated.
- **An actor has a mark and stays on it.** He crosses on his own line (`CROSS`).
  When the mark drifted he took a two-centimetre step every other frame and
  spun to face it. What he does with his arms is eased in and out.
- **Stanchion runs the pipes** (`runPipes`), J's word: one act in three he leads
  a player up from the bar, says who it is, leaves the stage, and goes up again
  after. He leads them back to the bar as well; who wins shakes his hand and bows first. `walk`, `beside` and
  `leave` in `rooms.js` are the ways he and they go, kept clear of the tables.
  `hold` carries an instrument by the neck, in the left hand, so the right is free.
- **Marble figures are one lathe each, with round arms rooted in the shoulder.** Put
  together out of parts, heads and arms came away from the body.
- **The Archives are a building, in `archives.js`.** J's picture, from the
  book: stone doors under a carved motto, a small porch room, ordinary wooden
  doors, a front room with a desk and a scriv, then STACKS and TOMES. Beyond
  the Stacks (Claude's own) a stair goes down 7.2 m to the old rooms. `ROOMS` is the plan;
  no room lies over another, so `archiveFloor` needs only x and z. The way in
  is the porch on the front of the block, turned to face the bridge;
  `outsideDoors` keeps trees and shrubs off the ride up to it.
- **The Four-Plate Door is in a wall, not in a room of its own.** J, from the
  book: come on by chance among the shelves, in the one stretch of wall with no
  books on it. The wall's own grey, no step or frame standing out, a round hole
  in each plate, the word between them. So the old rooms are a maze of cases:
  the middle aisle runs into one, and the door is not seen from the stair.
- **A room with `userData.own` has its own walls.** `ROOM.half` does not apply;
  the hull and `bars` stop everything. A bar with no `mesh` never moves.
- **`Doors` is a pair of leaves and the boxes that stop you**, turned
  together. They open away from whoever pushes, and one closing on him pushes
  him out of the way. Bars with a mesh are what the lens asks about.
- **The Archives' lamps are baked.** `shine` works out the light at each corner
  from every lamp in that room; `Fine` cuts the stone small enough to hold it.
  They are sympathy lamps, every one, J's word: red cut glass in
  brass from `lampGlass`, no flame, no flicker, red light. Too much red and
  the grey stone reads as pink brick. J wants it dim: pools of light, dark
  between them.
  Five real lights follow him (`lendLamps`) for the people. What is not
  `Mason` work is not baked, so it is given a darker colour by hand.
- **The Underthing is one room as far as the game knows.** `mode` is 'delve',
  `inUnder` says which. `warren.js` holds the plan with no drawing in it, so
  `checks/under.test.mjs` can walk it: every passage meets its walls, nothing
  overlaps, every find can be reached and he can get back up. Change the plan
  there and `under.js` follows, holes and all.
- **The Underthing has its own map**, J's word: it was easy to get lost. Down there
  Tab and the mini map open it, on the same screen as the big map, and `mapGround`
  says what ground the sheet covers. `undermap.js` draws it from `warren.js`, so a
  change to the plan needs nothing here. `f.under.seen` is the rooms and passages he
  has stood in; `recallUnder` works it out for a file from before. A way seen and
  not taken is two broken red lines. The dial always shows the way out,
  as a ladder, and Auri as a star once met: a plain dot was taken for a person. His last
  180 m of steps are drawn and not saved.
- **`f.trail` is the surface only**, and always was: what he walks in any room is
  not on the big map.
- **Nothing in it is hostile, and a fall never kills.** J: "Nothing hostile for
  now." A crack in Vaults costs half a heart, never the last one, and puts him
  back on the edge he left. No weapons, as in the Archives.
- **Nothing in Throughbottom turns, and its canal is dry.** That is the book.
  The wheel lies on its side.
- **`userData.levels`** tells `gatherSolids` that floors lie over one another, as
  `indoors` does. The three stairs are why; `underFloor` is asked with a height.
- **`shell` in `under.js` is what the lens asks about.** Vaulted tunnels are thin
  strips, and the camera ignores a triangle under half a square metre.
- **Auri stands by the owl until you have met, then in Mantle.** She moves only when
  he is over 24 m off. `f.under` keeps finds, gifts, the key and the last door.
- **Nobody follows him underground.** `leaveAbove` sets the enemies and
  arrows of the surface aside until `exitDelve`. Left in `game.enemies` they
  were clamped inside the room's walls, undrawn, and killed him unseen.
- **A delve opens with room behind him.** You come in at `ROOM.start`, not
  at the door: 6.8 m of boom behind a man at the door was behind the wall.
- **Haven's inside is in `asylum.js`, and most of it is the book's.** Theirs: a
  marble hall with a wide stair and coloured glass, a desk with a ledger, white
  halls, 247 with quilted walls and Whin on the floor, straps on a bed, and a room
  with copper in its door, its window frames and its walls, where a thrown chair
  breaks and the glass does not. Ours: the plan, the other numbers, the sock that
  holds the copper door, faces, and every line. The door is open because J's rule is
  that an open door can be gone into; in the book it is kept shut.
- **The people in Haven are ill, not a show.** Behind the numbered doors there are
  only voices. Whin has a blanket and is left his say, and asks you not to run.
- **A polished floor is the room again, upside down**, under marble thin enough to
  see through (`mirror`). It doubles the triangles, so only the hall and the halls
  upstairs have it; the dearest view in there is about 110,000.
- **White walls must read one clean spot of the plaster sheet.** Its damp is right on
  a house and looks like dirt on a white ceiling. `asylum.js` pins `aTile` for them,
  and does the same for copper, which the iron sheet covered in rust.
- **A door opens away from whoever pushes it.** Whin's opened into the hall at first
  and swept Kvothe into the corner behind Timothy.
- **Hollows and Mains are laid by `halls.js`.** A hall is a list of rooms and a list of doors as numbers; the
  shell cuts the walls, and `baseOf` answers what is underfoot. Floors never lie over one another in either, so
  a sunk room only needs a `y`, or a `rise` where it is stairs all over (the lecture theatre).
- **The masters are one set of nine, and move while he is in another room**: the theatre to sit, the hearing room
  when he has a charge to bring, Herma alone otherwise. At certain hours some may be seen out on the grounds too.
- **A room the sun does not reach is dark because its walls are**, not for want of a lamp: the theatre in Hollows
  has dark planks and one light on the pale stage.
- **The class in Mains is `away` when he cannot see it** (`g.away`). Setting `visible` alone does not last:
  `hideFromLens` turns it on again. Thirty students were two thirds of what the hall cost to draw.
- **Whoever he hears is on the stage when he looks up** (`attend`), and he is put at the rail behind the last row.
- **The window in the old hall opens on `COURT`** (`courtAt` in `world.js`). It is the one way out that is not the door.
- **No room in the Mews is over another**, though they are on four floors. Everything indoors asks which room he is
  in by where he is on the plan (`roomAt`), so the wings go out from the well at different heights and never cross. Only the
  ring of stair is over the well's floor, and `stairAt` in `mews.js` says how high that is. A door may be right over
  another (`shell` stacks them); `way.top` keeps the front door from being solid on the floor above.
- **`followLamps` counts height**, because the well's lamps go up four floors.
- **The Crucible is laid by `halls.js` too; Devi's is one room and a workroom.** Liquids in vats and sinks are
  plaster, not `GLASS`: that sheet has leading in it. Stains are `drips` in `masonry.js`, and a spill is several
  round patches, because one flat shape reads as a mistake.
- **The flare in Simmon's pan borrows the hearth's lamp** for three seconds, so no light is added. Much over 1.5 and the room goes white.
- **A door that is not on the ground has `step` on its venue** (how far out he comes to), and `exitDelve` then
  looks for standing room at the height he went in. Without it he came out under Devi's stair.
