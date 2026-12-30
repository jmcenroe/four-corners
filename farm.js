/* ============================================================
   FARM — finding out what happened to the Mauthens

   Nobody in Trebon will talk about the wedding but Nina, who saw what was dug
   up. On Barrow Hill there are three things to find by daylight: the pump,
   which is rust, the barn, which is rot, and behind the house one piece of
   the pot, in the hole it came out of. Then he can wait for dark and see who
   comes back, or take the piece straight to Skarpi in Tarbean, who knows what
   the pot was. Neither shuts the other out until he has fought for it.

   `f.farm` is all there is on file: asked, rust, rot, piece, night and told,
   each 1 once it has happened. A night that was not seen through is not on
   file, and begins again the next time he is up there after dark. Being told
   is worth something: see `sawSign` in signs.js.

   What comes after dark is in `barrow.js`. Places are metres from the middle
   of the farm, as in `farmPlan`, whose yaw is 0.
   ============================================================ */

import { TREBON, POI, DUG } from './world.js';

/** What there is to find, where, how near he has to be, and what he sees. */
export const CLUES = [
  { id: 'rust', at: [-5.2, 5.6], near: 2, prompt: 'TRY THE PUMP', who: 'THE PUMP',
    text: 'The handle comes apart in your hand. It is rust all the way through.\n\nIt should not be. The stone it stands on is new, and so are the bolts, or they were a week ago. Iron as thick as this lasts a hundred years.' },
  { id: 'rot', at: [-10.6, -1.2], near: 2.6, prompt: 'LOOK AT THE BARN', who: 'THE BARN',
    text: 'You press your thumb against a beam as thick as your leg, and it goes in up to the knuckle. The wood is rotten right through.\n\nFire did not do that. The beams that never burned are as soft as the ones that did.' },
  { id: 'piece', at: DUG, near: 2.6, prompt: 'SEARCH THE HOLE', who: 'THE HOLE BEHIND THE HOUSE',
    text: 'They were building a wall here, and dug into the side of an old grave. Whatever they found is gone. Somebody broke it up and took the pieces away.\n\nThey missed one. It is as big as your hand, and painted. A man with white hair stands on water, and there is snow all round him. His eyes are black.' },
];
/** Has he found all there is to find by daylight? */
export const searched = f => CLUES.every(c => f.farm && f.farm[c.id]);
export const foundThere = f => CLUES.reduce((n, c) => n + !!(f.farm && f.farm[c.id]), 0);

/** In front of the house, where somebody will stand. */
export const STANDS = [3.4, 4.2];
const NINA = [3.4, -10.2], GATE = [-1, 11];              // where she stands in the town's plan; where he waits
const DUSK = 0.815;                                      // a little after the sky says it is night

export const Farm = {
  /** A place on the farm, in the world. */
  onFarm([x, z]) { return [TREBON.farm.x + x, TREBON.farm.z + z]; },
  ninaAt() { return this.studentSpot(NINA, 'TREBON'); },
  /** The door of the Half-Mast, or the middle of the docks. */
  skarpiAt() {
    const poi = this.pois.find(p => p.kind === POI.DOCKS), node = poi && this.towns.get(poi.id);
    let at = poi && [poi.x, poi.z];
    if (node) this.eachVenue(node, (v, x, z) => { if (v.kind === 'dock') at = [x, z]; });
    return at || null;
  },
  /** What the goal on the farm points at: the nearest thing not found. */
  clueAt() {
    const [x, z] = this.here, left = CLUES.filter(c => !(this.f.farm && this.f.farm[c.id])).map(c => this.onFarm(c.at));
    if (Math.hypot(TREBON.farm.x - x, TREBON.farm.z - z) > 60) return [TREBON.farm.x, TREBON.farm.z];
    return left.sort((a, b) => Math.hypot(a[0] - x, a[1] - z) - Math.hypot(b[0] - x, b[1] - z))[0] || null;
  },
  get farmFile() { return this.f.farm || (this.f.farm = {}); },

  /* ---------------- what people say ---------------- */
  askNina(rec) {
    const F = this.farmFile, who = 'VERAINIA GREYFLOCK';
    this.audio.sfx('text');
    if (F.told) { this.ui.speech(rec, who, 'You found out, did you not? I can tell. Do not say it to me. I sleep now, most nights.', this.folkNote(rec)); return; }
    if (F.piece) {
      this.ui.dialog(who, 'You hold out the piece, and she looks at it for a moment and then looks at the church.\n\nThat is from the pot. He was on the side near me. I do not want to see it again.\n\nThere is an old man called Skarpi in Tarbean, in a bar by the docks. A tinker told me he knows every old story there is. Ask him.');
      return;
    }
    if (F.asked) { this.ui.speech(rec, who, this.pickLine(rec, 'talk'), this.folkNote(rec)); return; }
    this.ui.choice(who, 'Everybody calls me Nina. Are you asking about the wedding? Nobody asks. They tell me I dreamt it.\n\n'
      + 'The Mauthens were building a new house. They dug up a big old pot, with people painted on it, and I saw it. They were going to show it to everybody at the wedding. Then they were all killed, and the pot was gone.\n\n'
      + 'I can see the hill from my window. Some nights there is a fire up there, and it is blue.', [
      { label: 'I WILL GO AND LOOK', run: () => {
        F.asked = 1;
        this.ui.toast('THE FARM IS ON BARROW HILL, WEST OF THE TOWN  ·  IT IS ON THE MAP');
        this.save(false, true);
      } },
      { label: 'NOT NOW', run: () => {} }]);
  },

  /** Something to add to what Skarpi is asked, or null. */
  pieceForSkarpi() {
    const F = this.f.farm;
    return F && F.piece && !F.told ? { label: 'SHOW HIM THE PIECE OF THE POT', run: () => this.toldOfPot() } : null;
  },
  toldOfPot() {
    const F = this.farmFile, met = this.f.outlaws && this.f.outlaws.mail;
    this.ui.choice('SKARPI', 'He looks at it once, and turns it over so that the paint is against the bar.\n\n'
      + 'There are seven of them, and there were seven on that pot. Each has a sign that goes where he goes. Fire burns blue. Iron rusts, and wood rots. The rest are worse.\n\n'
      + 'People think they are a story for children, and that is how they want it. A pot with their faces on it is not a story. So they came for it, and for everybody who had seen it.\n\n'
      + (F.night ? 'And you saw one of them go back to be sure. ' : '') + 'This one brings the cold. ' + (met ? 'White hair and black eyes. You have met him before, I think, under an oak. ' : '')
      + 'I know his name, and I will not say it. He would hear me.\n\nNow you know what you are looking at. When it goes cold, or a fire turns blue, do not stand there and stare.', [
      { label: 'PUT IT AWAY', run: () => {
        F.told = 1;
        this.audio.sfx('discover');
        this.ui.bigTitle('YOU KNOW WHAT THE SIGNS ARE', 'SEEING ONE TAKES HALF YOUR ALAR NOW, AND NO HEARTS');
        this.save(false, true);
      } }]);
  },

  /* ---------------- looking round ---------------- */
  /** Asked every frame he is out of doors, once the towns have had their turn. */
  farmInteraction() {
    const p = this.p, dx = p.x - TREBON.farm.x, dz = p.z - TREBON.farm.z;
    if (Math.hypot(dx, dz) > 40 || this.barrow) return;
    const F = this.f.farm || {}, c = CLUES.find(c => Math.hypot(dx - c.at[0], dz - c.at[1]) < c.near);
    if (!c) return;
    const waits = c.id === 'piece' && F.piece;
    if (waits && (F.night || this.sky.isNight || !searched(this.f))) return;
    this.ui.setPrompt(waits ? 'WAIT FOR DARK' : c.prompt, 'KeyE');
    if (!this.input.hit('KeyE', 'Pad_a')) return;
    if (waits) this.askToWait(); else this.findClue(c);
  },
  findClue(c) {
    const F = this.farmFile, first = !F[c.id];
    F[c.id] = 1;
    this.audio.sfx(first ? 'discover' : 'step');
    if (!first) { this.ui.dialog(c.who, c.text); return; }
    this.save(false, true);
    if (searched(this.f) && !F.night && !this.sky.isNight) {
      this.ui.choice(c.who, c.text + '\n\nThere is nothing more to find by daylight. ' + (F.asked ? 'Nina says there is a blue fire up here at night.' : 'Whoever did this may come back for the last piece after dark.'), this.waitOr('TAKE THE PIECE AND GO'));
    } else this.ui.choice(c.who, c.text, [{ label: 'GO ON', run: () => this.ui.toast(`${foundThere(this.f)} OF ${CLUES.length} THINGS FOUND AT THE FARM`) }]);
  },
  askToWait() { this.ui.choice('BARROW HILL', 'You could wait by the gate until dark, and see who comes.', this.waitOr('NOT NOW')); },
  waitOr(no) {
    return [{ label: 'WAIT HERE UNTIL DARK', run: () => this.waitForDark() },
      { label: no, run: () => { if (no !== 'NOT NOW') this.ui.toast('SKARPI MAY KNOW WHAT IT IS  ·  THE HALF-MAST, IN TARBEAN'); } }];
  },
  waitForDark() {
    this.sky.wakeAt(DUSK);
    this.clearHill();
    this.setDownAt(...this.onFarm(GATE));
    this.p.yaw = Math.atan2(STANDS[0] - GATE[0], STANDS[1] - GATE[1]);
    this.cam.yaw = this.p.yaw + Math.PI - 0.32;           // past his shoulder, or his own head is in the way
    this.ui.flash('#000000', 0.9);
    this._barrowT = 2.5;
    this.save(false, true);
  },
};
