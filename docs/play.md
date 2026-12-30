# Playing it

Read before changing fights, loot, breaking things, money, talk, death, saving or people on the road.

- **Road traffic keeps its side.** A party's lane is its own half-width
  plus a little, so the two sides always have room to pass. `fore`, `aft`
  and `wide` are measured from its parts; `roadGap` is the clear road
  between two, and the one behind slows to nothing at 1.2 m. They stop for
  anybody `inTheWay`.
  People on foot step over to the kerb for horses behind them (`aside`), but
  not on the bridge, where there is none, and not in
  the turn at the end, which is drawn from the line they come into it on.
  So at the kerb they wait for either (`kerbLeft`), or they step back into
  whatever is passing.
- **Only J outruns a horse.** J's rule. `OWNER`, `VISITOR` and `TRAFFIC` in
  `bounds.js` are one decision: anybody else sprints at 6.8 m/s and the
  slowest cart goes at 7.4, on any hill, so no `load` on the road is above 1.
  Traffic used to go at 2 to 5 m/s, and slowing a man below that makes the
  world too big to cross. Whose game it is comes from `user.isOwner()` on
  the published page (`ownerHere`), so the standalone page, a preview and
  anybody signed out get the visitor's legs. It is not in the file or the
  options, where it could be copied. A cart held up behind something can
  still be passed.
- **Only J spins or glides.** J's rule too, by the same `ownerHere`: `game.owned`
  is false until the page says yes. A visitor's held attack is one swing, a
  second jump in the air does nothing, and neither the controls page, the
  cards nor a first greystone mentions either. `hasGlider` is still written to
  the file. A new way to cross a gap or clear a crowd must not need them.
- **Traffic never waits at the end of the road; it goes round.** `placeOf`
  carries on past the end as a turn of 4.5 m, on the paving, and back up the
  other side, so a place on the road is asked of it and not of `roadPointAt`.
  They used to stand until nobody was looking, with the rest queued behind,
  and the west end is just outside the University: J found "most carts and
  coaches" frozen. A cart points at its horse (`reach`), not along the curve.
  Going in, a cart swings over the ground the last one comes out across, so
  it waits short of there (`mouthTaken`) until that is clear. The distance
  along the road cannot see this: they are 20 m apart by it, and touching.
- **People are solid, speakable and mortal.** Travellers, their horses
  and townsfolk all carry `bulk`, `hp` and (for people) a `person` role.
  `eachPerson` walks them; `moveWithCollision`, `swingHit`, the arrow
  path and `folkInteraction` all go through it. Riders take their world
  position from their parent, which is set earlier in the same loop.
- **Bumping someone is an event.** The collision resolve calls `jostle`,
  which shoves them aside, turns them to face you and fires a `bark` —
  a line that rides above their head rather than opening the dialogue
  panel. The shove is re-applied every frame you stay leaning on them,
  so it is capped; without the cap a steady lean walks a traveller clean
  off the road.
- **Everyone keeps their own hand of lines.** `pickLine` deals each
  person a private shuffled deck of the pool for their role and refills
  it only once spent, so one person runs the whole pool before repeating
  and two people on the same stretch say different things.
- **Cleared ground stays clear.** Killing a wanderer records its cell in
  `f.cleared`; the spawner skips cells cleared within an in-game day.
- **Dying takes your name.** `game.alarCap` — not `f.maxAlar` — is the
  real ceiling, 55% of it while `f.nameLost`. Any waystone gives it
  back. Read Alar through the getter, never the raw field.
- **The door stays shut and the box opens (`door.js`).** J's choice. `doorAt` is
  the whole scene as numbers. It needs the box, and says how far along he is by
  turning a plate for each quarter of the greystones. `f.boxOpened` is written
  when the lid goes up, and from then `die` does not set `nameLost`. While
  `game.atDoor` is set the scene has his feet, his arms and the camera, as
  `recital` does; whatever takes him out of the room calls `stopDoor`.
- **A new name is not play.** `rename` leaves `updated` alone, or an old copy
  on one device would win over what was played on another. The name goes by
  its own time, `named`, and only between copies with the same seed.
- **Dying is written down at once, but not where.** `save(true)` keeps
  the last place on file, because `reviveAtLastSafe` returns there.
  Underground, `save` writes the delve's mouth: `p.x` and `p.z` are
  places in the room. `standingGround` finds the nearest dry, clear spot
  for a drowned swimmer and for a file whose land has changed.
- **Waystones are doors.** Waking one is the central act, not a save
  point: it advances a counter that the four-plate door at the
  University reports against, and that drives how often the Chandrian
  signs land (`signs.js`). No name is ever said in play. Skarpi says there are seven, and which
  one brings the cold, and stops there.
- **A sign is at a place, and he chooses.** They were messages at random,
  anywhere, and J saw no point in them. `beginSign` picks a place 130 to 460 m
  off, out of any town, for five minutes, and it is on the map. Going within 12 m
  counts for Bast and takes his breath and half a heart (never the last), with whatever
  that country is afraid of (`fears.js`) and a find. Keeping
  away costs nothing, but the place is empty for a day, and the second time
  running something comes to him, so that waiting is a choice and not a way out.
  `touched(id)` keeps the camp's own men away. Its clock stands still indoors.
- **The farm is part of the story path** (`farm.js`, `barrow.js`). J: a place with a name and
  music of its own has to have something to do in it. Ask Nina, find three things by day, and
  then wait for dark or go straight to Skarpi. Neither closes the other. `f.farm` holds only what is
  finished, so a night he ran from begins again. While one is still to come nothing else spawns on
  the hill (`hillKept`): bats used to keep him fighting, and the scene never began.
  Once Skarpi has told him what the signs are (`f.farm.told`), one takes half his Alar and no hearts.
- **Each land's nights are its own** (`fears.js`). J on the skeletons: "What else could they
  become but more varied bandits?", then "separated by the lands that predominantly believe in
  them". The first book, chapter 12, ties three: shamble-men in the Commonwealth, demons in Atur,
  draugar in Vintas. The other lands get wolves, because the books name nothing for them, and
  scrael near the Eld. Each is fought differently: straw burns and lets an arrow through, a draug
  is slow and hits hard, a taken man gets up once (`fallAndRise`) unless fire dropped him.
  `oddly` in actors.js is how they move; none of them may stand like a man with a sword.
- **They must not look like one another either.** J on the first set: "The clothes look almost
  identical." So sacking and a checked waistcoat, green mail with a torn lord's cloak and gold, and
  whatever a taken man had on: a nightshirt, his wedding waistcoat, a priest's robe.
- **Sweet-eaters are Tarbean's** (`eaters.js`; J: "at least Tarbean should have sweet eaters").
  Near the docks, one or two by day and three by night. Each is one of the crowd who asks for a
  drab. After dark, one who gets within nine metres becomes an enemy who feels no blow (`numb`),
  and a jot turns him back into one of the crowd. Paying is meant to be the easy way: he is ill,
  not wicked. A drab by day keeps that one off until morning.
- **The farm's shamble-men are on their stakes by day** (`standStraw`) and are the same four that
  get down at night, so nothing appears from nowhere.
- **An enemy counts your height.** `off` in `updateEnemies` is distance with
  height in it, for noticing, striking and giving up. `contends` is what the
  music and the camera ask: somebody you are gliding over is not a fight
  until he hurts you or you come down to him.
- **Loot comes off the body, not out of a table.** `dropLoot` branches
  on what the thing was: men carry coin, the blade they were swinging,
  and whatever the Medica sold them; things out of the Fae leave
  stranger salvage; a sympathist leaves a rune. Tier scales it. A blade
  you already beat is scrapped for talents rather than wasted.
- **What he fights with is `arms.js`, and no one place hands out the best.** J's order: bare
  hands, then a bar of pig iron to hit with until a smith makes a sword of it. Bandits carry what
  bandits would: a club, or a notched sword (`bladeOn` goes by the tier `makeBandit` gives a sword
  to), and one sword in eight is a better one he stole. A smith wants pig iron as well as coin.
  Camps, cellars, chests and a draccus have the pig iron. The last sword is only from Haert.
  Ask `game.arm` or `armOf(f)`, never `WEAPONS[f.weapon]`: that is not the bar, or the Ketan, or a bout.
  `f.weapon` is in people's files, so the order of `WEAPONS` stays.
- **He has not heard of the Ketan until Vashet teaches it.** J's rule. Nothing before Haert names it.
- **Nobody dies in a bout.** Three in the yard at Haert, with bare hands. `yields` in place of
  `falls` is what happens when an enemy has had enough and is not killed. `this.bout` turns off the
  bow, bombs, bindings and hitting whoever is watching, and he leaves with the hearts he came with.
- **A breakable is not an object until it is struck.** In a town, wrap what
  stands it up in `frail(kind, fn)`: the vertices and boxes made inside go
  together, and `hideSpans` folds them to a point. In a prop, list it in
  `userData.frails` with its mesh, and in `rounds`. `setBroken` takes it out
  of the picture, the solids and the camera's hull at once; do all three or
  he walks into nothing. Kinds, toughness and odds are `KINDS` in `wreck.js`.
- **What is cut is a number in `felled`**, made from where the plant stood.
  `isFelled` is asked by the drawing, `gatherSolids` and `trees.near`.
- **Mowing cuts all four grass bands**, or the grass stands up again as he
  walks away and the next band takes over.
- **Broken things mend in a day, out of sight** (`mend`). `f.smashed` is keyed
  by place and number, so adding a breakable to a plan can move a few of them
  in old files, for a day. Grass is not on file at all.
- **A felled tree is a set of one** with the wood's own shape and material, so
  tipping it over writes no shader. Hands do not fell trees; steel does.
- **A cart takes the blow for whoever is up on it.** Without that, hitting a
  cart killed its driver. When it breaks he runs off on foot.
- **Loot floats.** Grass stands near a metre, so a pickup resting on
  the ground is a pickup nobody finds. They hover ~1 m, turn, and bob.
- **A bomb bursts on what it touches**, and what it touches takes all
  18; the rest of the blast falls off with distance, you included. It
  once reached the arrow's hit code with no `dmg`, and health with a NaN
  taken off it is never `<= 0`. Every blow now goes through `soundBlow`,
  which refuses one with no number in it.
- **One key drinks.** `F` takes the tonic while you are hurt and the
  draught of Alar otherwise; fumbling a menu mid-fight is not a
  mechanic. Counts live in `f.tonics` / `f.draughts`.
- **A boss says what it will do to you, and is not scaled to you.**
  `warnOfBoss` fires once within 120 m and prints the real arithmetic
  in blows (damage lands as `hearts -= amount / 4`). Scaling boss
  damage to `maxHearts` was rejected: it quietly undoes the reward for
  having earned them.
- **`stats.scale` makes an enemy bigger; `height` and `reach` must
  follow it.** `height` sets the collision radius and the anchor the
  damage numbers float at, `reach` sets how far it can bite. The
  draccus is the book's size, six feet at the shoulder and fifteen long
  (chapter 74). It was three times that for a while, on a misreading.
- **A draccus wants to be left alone.** `shy` is how near you get before it
  minds; once hurt it uses `sight`. It bites within `reach` and breathes blue
  fire to `breath`, turning slowly while it does, so step sideways.
- **Steel does half to a scrael and fire half as much again** (`hard`,
  `burns`). `hurtEnemy` is told `how`. They come in threes.
- **Every enemy is something the books have, or could.** A bouncing blob and a
  brass machine that shot a beam were here until J asked for them to go. Wolves
  took the first one's place and numbers, quicker but slower than anybody runs;
  a deserter with a crossbow took the second's, one in each cellar with a fight in
  it. `checks/enemies.test.mjs` holds the lists of stats, bodies and links together.
- **The cutpurse is a person, not a tax.** They carry `stole` and
  `thief`, run for the wall using the movement the crowd already has,
  and `hurtPerson` returns the purse on the *first* hit — before the
  damage lands, so a swing that kills still pays out. `wasThief` keeps
  `strikeDown` from counting it against `folkSlain`: a fix you are
  punished for using is not a fix. A thief goes 1.09
  times his run (`gait`) — running never catches one, sprinting always does, so
  the chase costs Alar rather than reflexes.
- **Shops have no inventory, only prices that remember.** A real stock
  count is a number nobody sees, decremented and refilled by a timer
  nobody sees either. What a finite shop *feels* like is the second one
  costing more, so `priceHeat` counts purchases per town per line, the
  price rises 20% a step to a cap of double, and `tickDayClock` burns
  it off at dusk along with market day. Line ids are shared across
  counters on purpose — arrows are arrows.
- **He can haggle once, and it can go wrong** (`haggle.js`). Everybody has a `mark`, the most they
  take off, and a `temper` he is told of in a line that is true but not exact. At the mark or under
  he gets what he asked for and no more, one step over they name a smaller figure, further over the
  price stands. A counter's mark is dealt from the file, the day and the counter, and kept in
  `f.haggled` until dusk; people on the road carry theirs (`rec.deal`). A counter-offer is on file
  before he answers it, so closing the page is no use. The smith has always said he does not haggle.
  Loads move by half as much (`onLoads`), and nobody pays more for what is made where they are:
  either would let him buy and sell back at a gain on market day. `checks/haggle.test.mjs` holds it.
- **`input.hit` uses the press up.** So ask it only once there is something here to do with it, after
  the prompt is set. The ride once asked first and then looked for a cart, and no door, lift or person
  asked after it ever heard USE or E.
- **A ride is the same cart it was** (`rides.js`). `stopAt` on a party is how far along its way it
  pulls up, and `pullUp` in `folk.js` is all the traffic knows of it. `this.aboard.tr` is a ride,
  `.q` a lift: ask which. He is seated in `runRide`, after the traffic has moved, or he sits a frame
  behind the bench. His cloak is carried along with him whole, with the bench for a floor.
  A stop is the nearest the road goes to a town, never on the bridge or in the turn at an end.
  The fares, and that he can sleep on a coach and not on a cart, are Claude's choices.
- **A load is worth more the further it has come.** `going` in `trade.js` makes a
  price out of the distance between two towns, so there is no table of prices and
  moving a town moves them. Each town makes one thing (`GOODS`), sold and bought at
  its provisioner's. What makes what is Claude's choice. Each load moves the price
  1.5% that day, through `priceHeat`, so a big pack wants more than one kind of thing
  in it. `checks/trade.test.mjs` holds that nothing sells at a gain where it was bought.
- **An inn's work is dealt from the day and its name**, never rolled when he asks, or
  he could ask until it was good. One piece at a time (`f.job`), once a day an inn. A
  late parcel pays half; nothing is ever failed. `jobAt` is the red flag on both maps.
- **A coat takes its share off blows, not falls** (`throughCoat`), and is not seen. The
  draccus warning counts it.
- **`Trade` goes on with `defineProperties`**, because it has getters.
- **Money is two integers, never a float.** `money.js` holds each
  coinage as a whole number of its smallest coin (`drabs`, `bits`) and
  formats on the way out. The moment a talent is 0.1 of something you
  have rounding error in a purse and every comparison becomes a
  conversion bug. `coinageAt(x, z)` decides which coin prices are in where
  you stand; drops are denominated by the ground they fall on.
- **Cealdish coin is good everywhere, Vintish only in Vintas.** Pay with
  `Money.pay` and ask `Money.good`, never `spend` and `amount`, or a man
  with a talent in his pocket is turned away in Severen. The purse field
  `bits` counts shims: it is in people's saves.
- **Named people have their own bodies** (`makeBast`, `makeTrapis`,
  `makeDeoch`, `makeThrepe`). `plan` in `NAMED` is their place in the town's
  own plan, which turns with it.
- **Saving at an inn is free; the bed is not.** A thin purse must never
  lock a player out of their own progress, so `restAtInn` offers
  "sleep rough — save only" and still writes the file.
- **Ordinary conversation is a bubble, not a panel.** `ui.speech(rec,
  who, text, note)` anchors over the speaker, types out, and never
  touches `game.state` — you can walk away mid-sentence. It clamps
  itself into the viewport and slides its tail back toward the speaker,
  because on a phone someone standing to your right puts the bubble
  half off-screen. The footer is `game.folkNote(rec)`: what that role
  is actually good for, with a bearing and a distance.
- **When the Iron Wheel refuses, it says what he is short of** (`wheelRefusal`): spokes
  or coin, and the nearest delve with a spoke left. J had plenty of coin, read
  "You have 0 and 9 TALENTS", and took it for a fault.
- **Alar is only ever the green wheel.** What delves give and the Iron Wheel takes
  are iron spokes (`f.orbs`, which files already hold). They were "measures of
  Alar", and J could not tell a payment from a stamina bar. Pig iron is not spokes.
- **The panel survives only for real choices** (Bast, the Iron Wheel,
  the Four-Plate Door without the box). It sits at z-index 30, *over* the touch
  controls, so on a phone none of the buttons that dismiss it are
  reachable — `armDialogTap` makes a tap anywhere on it count, and
  ignores taps on a choice button so a choice is never a dismissal.
- **The masters come and go (`masters.js`).** J: all of them in master's robes
  but Kilvin, who is dressed for metalwork, and all of them about the campus
  now and then. Four are out in each three hours of daylight, one and Elodin
  after dark, worked out from the day and the hour, so nothing is saved. They
  walk only on the University's own ground, and one is put there or taken away
  only when the camera is not on the place. They are not `NAMED`, which is for
  people who stand still, and they do not count toward the crowd.
- **A goal is read from the file, never ticked off** (`goals.js`). `done` asks what
  the save already holds, so old files open at the right goal and what was done early
  is skipped. A new path is a new list in `PATHS`; `f.path` says which, and '' is a
  file nobody has asked. The gold flag on both maps is the goal, the red one is paid
  work. A new goal is announced only when no other title or toast is up.
- **A binding costs what its link loses** (`sympathy.js`). `HEAT` is the same through
  any link and only the Alar changes: `SPENT / keeps`, so 0.50 by chalk, 0.33 by iron,
  0.27 by a hair, 0.21 by blood, and a third off all of them with `f.stoneHeart`. The
  closest link is taken without asking. `e.taken` is what a blow left in his hand, for
  that enemy only. The worst has to stay under 0.55, which is all the Alar there is on a
  new file with its name lost.
- **Neither way of saving Alar touches sprinting**, climbing, swimming, the wind or the
  spin. They are about bindings, by J's request.
- **Elxa Dal teaches Heart of Stone after ten close bindings** (`f.closeBinds`), for
  nothing. It is his own talk (`askDal`), wherever he is walking, and not a lesson.
- **A path locks nothing.** `askPath` asks once, for a new file and for an old one that was
  never asked, and again from the menu. It only says which goals the flag follows. Admissions,
  lectures, piecework and Devi are open to him on any path.
- **The trouble with Ambrose cannot kill him or be missed** (`rival.js`). The burning takes
  half a heart, never below one, never in a fight and never indoors. The hired men come only in open country, 45 m clear
  of any town, and come again if he runs. `f.student.feud.at` only goes up, and the goals
  read it. A losing charge costs him the award and nothing else.
- **Who speaks for him is a choice with a price** (`SPONSORS` in `student.js`). What each
  master wants is read off the file, so anything done early already counts. Each is worth
  about a tenth of something.
- **A term is a season, and it can always be come back from** (`student.js`). Whoever is not
  paid up can sit admissions any day; whoever is, on the last day of the season for the next
  term. A tuition nobody paid is forgotten when the term turns, and the masters ask again.
- **The five questions are dealt from the file's seed and the term**, and each answer is saved
  as it is given, so neither asking again nor closing the page changes them.
- **Every question comes out of a lecture.** Another lecture is a row in `LECTURES`. They teach
  facts and give no powers: bindings and Alar belong elsewhere.
- **Only two pieces of work a day in the Fishery**, because the hours pass at once for the
  player. Without the limit he would click until he was rich. Plain work does not quite cover a
  term; with a lamp every other day, once he is E'lir, it does.
- **Admissions, the bursar, charges, rank and the lectures in Mains happen inside**, in front of whoever
  does them: `HOLLOWS.touch` and `MAINS.touch` say where he stands, `masters`, `bursar` and `steward` in
  `student.js` say what is said. `CRUCIBLE.touch` and `DEVIS.touch` do the same
  for alchemy and for loans. `DOORS` has the doors in the plans' own metres.
- **A book of Devi's takes one wrong answer away** from that master's question at admissions (`st.read`), and
  three hours of the day. It never gives the right answer, so lectures still matter. She stitches him once a day, only while he owes her.
- **A bed in the Mews is by the term and pays for itself in three or four nights** (`LODGINGS`, `st.beds`). An inn is 18 to 34
  drabs a night. Every bed has free nights, three meals a day at the Mess (a heart each) and a bath a day (all his
  Alar). Half a room adds one lecture a term out of the other's notes, and a room adds two hours' reading a day, which
  takes away a wrong answer as Devi's books do. Neither gives rank or a right answer by itself. The bunk moves to the west wing
  when he is E'lir.
- **Simmon and Wilem go home at seven** (`FRIENDS_HOME`); `folk.js` takes them off the square for those hours. While he is
  being burned they sit up in Wilem's room, and a night there stops it until the next morning is over (`feud.watched`). It
  puts the gram off and does not replace it.
- **A term's tuition is the yardstick for money** (about four talents for five right answers).
  J found money very easy to come by. The hundred chests alone held over twenty terms, and one
  full pack of lamps to Severen paid for three. What is found is `FOUND` in `money.js`; what is
  earned is in `trade.js`. `checks/balance.test.mjs` fails when a new way of earning is too good.
- **A deck lamp is every other day.** It is twenty hours at the bench in the book.
- **The outlaws hold camps that are there anyway** (`outlaws.js`). Which camp is worked out from
  the land, so nothing about the land moved; only `f.outlaws` is saved, 1 for down and 2 for paid.
  They come back to a camp he had already cleared, until they are down. The camp under the oak is
  the one new place. `oakSite` finds it after everything else is put down, for the same reason.
- **Country is wilder further out** (`wildness` in `world.js`): 0 by a town, 1 deep in the Eld or two
  kilometres from anybody. It sets the tier of whoever is met on open ground, not in camps.
- **The man in bright mail is told by his mail and never named.** Arrows do nothing to him and
  there is no body, as in the second book. His line in the menu does not say who he is.
- **In the Fae the danger is noise** (`hears` in `fae.js`). It fills while he moves in the dark and
  empties while he stands, so the way through is to stop when the stars go out. It is the same for
  J and for visitors, who run slower. It costs a heart and throws him back, and nothing is lost.
- **Felurian is not at home.** Kvothe is not grown, so she is never met. Only her pavilion is there.
- **The shadow is a cloak the tailor cannot sell** (`given` in `CLOAKS`). With it on, anybody sees
  him from three fifths as far (`unseen`). The tailor gives it back for nothing after a change.
