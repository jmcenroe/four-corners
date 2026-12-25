# Music and sound

Read before changing music, sound effects or how a phone is unlocked for sound.

- **A phone needs two separate unlocks and neither exists on a desktop.**
  `Score._unlockForPhone` does both, from the BEGIN click — the one
  guaranteed user gesture. (1) iOS silences Web Audio outright when the
  ring/silent switch is on unless the page has declared itself media
  playback: `navigator.audioSession.type = 'playback'` on 16.4+, and a
  looping silent `<audio>` (built by `silentWav`, a data URI so the CSP
  allows it) as the fallback. Do not shorten that clip — a two-sample
  loop retriggers thousands of times a second. (2) The context is
  suspended every time the tab backgrounds, which on a phone is every
  call and every lock; `Score.armWake` resumes it on any pointerdown
  and on `visibilitychange`.
- **`M` mutes, and a phone has no `M`.** The Options pane carries an
  `optMute` checkbox; the key handler writes back to it so the two
  never disagree.


The score is written themes per mood (`THEMES` in `audio.js`), played on a
plucked-string voice (`_pluck`) built from stretched partials with per-note
variation and three body resonances. A −7 dB shelf and a 3.4 kHz lowpass sit
on the music bus. Melody notes are cut at the next note's attack: two notes
of a tune sounding together read as a wrong note, not harmony.

**The Underthing is one tune, arranged by the room.** The mood is `under`,
three in a bar (`three`); `UNDER` in `audio.js` says how each `kind` of room in
`warren.js` plays it, and `setPlace` changes it at the next bar without losing
the place in the tune. A new kind of room needs a row there. It stops one note
short of home everywhere but Mantle (`HOMED`), and Auri hums it when he is by
her. Keep it 2 or 3 dB under the other moods: it is a quiet place.
`checks/audio.test.mjs` plays every mood to a stand-in for Web Audio.

**Every place has a piece for the orchestra, in `pieces.js`**, because J asked for
it; the Underthing stays sparse, J's word. `scores.js` reads the notation;
`orchestra.js` is the players. `TOWN_MUSIC` says which town plays which, and a new
town needs a line there. `streamWorld` picks the mood: a fight, the Mauthen farm,
the nearest town, the University, an inn, the Eld. A piece starts at its first bar,
and after a fight goes back to the start of the section it was in.

**Trebon is a harvest dance, and the grief is at the farm.** The first Trebon was a
slow piece in E minor with a tolling bell, and J heard a funeral dirge. The town is
at work, so it is quick and in G, and the unease is a low E under the oboe and one
bell. The farm plays the town's own tune, far off, and it stops in the seventh bar.
There the burnt house explains the silence; in the town it sounded like a fault.
Haven's cannot settle between major and minor. That is meant.
J liked it once more but found it too sweeping, so it is a village band: no brass
and nothing louder than 0.6, which was Claude's answer. No drum, and a quarter faster
(130 to the minute), are J's own words; the Eld went a quarter faster with it.

**What J has said of the rest**: Haven is the best of them, Severen great, the
Archives, Newarre and the farm right as they are. The Eld was too dramatic: it wants
to be ancient, and a little magical, so it is bare fifths, low voices and chords
that do not belong together going by calmly. No climax there. Atur is chant by
itself, one line in unison and no instruments, not even a bell (`chant` in
`pieces.js`), in a church: `room: 'church'` on a piece picks one of `HALLS` in
`orchestra.js`, and nobody sings again until the echo of the many has gone. Tarbean's is a hauling song, sung on the docks as well: `streamWorld` asks `docksDist`.

**The University's streets are a round**, bright and busy, a town full of students:
Claude's idea, and J liked it. It took the place of a tense piece with drums. The
harmony of the round goes over every two bars, so each player can come in two bars
behind the last; a new phrase for it has to fit all the others.

**It is background music, not a feature performance.** J's words, and all of it
repeats. So `compile` in `scores.js` squeezes every `dyn` to under half its swing
(`under`), and `ORCH` in `audio.js` keeps the orchestra level with the road's music or
below it. Write swells as you like; that is where they are held down. Haven's
winding down, the breaths in Atur's chant and the stop at the farm are meant.

**A note is a sample worked out at runtime**, every third semitone, three
milliseconds at a time (`Score._rehearse`), while the music before goes on: 0.1 to
1.5 s of work and 5 to 47 MB, let go when another score takes over. When parts
change, render the tune and its accompaniment apart (keep only some of a section's
`parts`) and compare them, bass rolled off: the tune wants 2 dB or more over the
rest. Solo winds were once 12 dB under their strings and nothing else showed it.
Look for semitones held together for a beat or more as well; a passing one is
music, and two bars of one is a mistake.

To audition a change without hunting in-game, render offline with an
`OfflineAudioContext` in the preview, mirror the bus filters, and hand the
WAV over — I cannot hear it, so a rendered file is the only honest check.
