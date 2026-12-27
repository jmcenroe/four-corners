/* ============================================================
   PACE — how much the machine is asked to draw

   Watches how long frames take and moves the quality tier, 0 to 4, to what
   it can keep up with. What a tier is made of is `applyTier` in `game.js`,
   which takes `Pace` on as a method of its own.
   ============================================================ */

export const Pace = {
  /** Step the quality tier from measured frame time.

      Every clock here runs in seconds and is advanced every frame. The
      cooldown used to lose one frame's worth per forty-five-frame window,
      so its two seconds lasted eighteen hundred frames and a slow machine
      spent four and a half minutes at settings it could not run. */
  governQuality(dt) {
    const log = this._frameLog;
    this._tierT -= dt;
    this._tryT += dt;
    if (this._next) {
      // three seconds is long enough to wait for a driver that says nothing
      this._next.wait -= dt;
      if (this._next.ready() || this._next.wait <= 0) this.changeTier(this._next.tier);
      log.length = 0;
      return;
    }
    log.push(dt * 1000);
    if (log.length < 45) return;
    const sorted = log.slice().sort((a, b) => a - b);
    const med = sorted[sorted.length >> 1];
    const span = log.reduce((a, b) => a + b, 0) / 1000;
    /* A screen shows a frame on its beat or not until the next, so the median
       says sixty a second until half of them are late. Count the late ones. */
    const beat = sorted[4], late = sorted.filter(ms => ms > beat * 1.5).length / log.length;
    const rough = med >= 15 && late > 0.2;
    log.length = 0;
    this._calmT = med < 18 && late <= 0.1 ? this._calmT + span : 0;
    if (this._tierT > 0) return;
    this._roughN = rough ? (this._roughN || 0) + 1 : 0;

    let tier = this.perfTier;
    /* A phone saving its battery draws thirty frames a second and no more,
       whatever it is given to draw. If even the bottom tier runs at exactly
       that, dropping bought nothing: go back to where it started, and stay
       until the rate is something other than thirty. */
    const thirty = Math.abs(med - 33.3) < 1.2;
    if (this._capped && !thirty) { this._capped = false; this._fellFrom = 0; }
    if (thirty && !this._capped && tier === 0 && this._fellFrom > 0) {
      this._capped = true;
      tier = this._fellFrom;
    } else if (this._capped) {
      return;
    } else if (med > 24 && tier > 0) {
      if (!thirty) this._fellFrom = 0;
      else if (!this._fellFrom) this._fellFrom = tier;
      // under 25 fps, one step at a time is just more bad seconds
      const next = Math.max(0, tier - (med > 40 ? 2 : 1));
      if (this._tryT < 15) this._tryFails[tier]++;   // the last step up was a mistake
      tier = next;
    } else if (this._roughN > 1 && tier > 1) {
      /* Twice running, so not a town being unpacked. Never to the bottom on
         this account: a few late frames are better than no shadows. */
      if (this._tryT < 15) this._tryFails[tier]++;
      tier--;
    } else if (tier < 4 && this._tryFails[tier + 1] < 2) {
      /* Going up. A display that waits for vsync never reports faster than
         its own refresh, so spare capacity cannot be read off the clock at
         60 Hz: the only way to know is to try. Hold the rate for a while
         first, wait longer after a failure, and stop after the second. */
      const patience = med < 13 ? 4 : 25 * (1 + this._tryFails[tier + 1] * 2);
      if (this._calmT >= patience) { tier++; this._tryT = 0; }
    }
    if (tier === this.perfTier) return;
    this._next = { tier, ready: this.askForTier(tier), wait: 3 };
  },
};
