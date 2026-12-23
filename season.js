/* ============================================================
   SEASON — what time of year it is

   The year is one number, 0 to 1, counted from the first day of spring and
   worked out from the days a file has lived through. Nothing here knows
   about trees: anything that wants to change with the year (the ground, the
   light, the weather) reads `yearAt` and does its own changing.
   ============================================================ */

/** Days in a season. At eighteen minutes a day, four is a little over an hour. */
export const SEASON_DAYS = 4;
/** A new file opens on the first day of summer, the greenest the land gets. */
export const FIRST_SEASON = 1;

export const SEASONS = ['SPRING', 'SUMMER', 'AUTUMN', 'WINTER'];

/** The year, 0 to 1, on day `day` of a file at `time` of day (also 0 to 1). */
export function yearAt(day, time = 0) {
  const y = (FIRST_SEASON * SEASON_DAYS + (day || 0) + time) / (SEASON_DAYS * SEASONS.length);
  return y - Math.floor(y);
}

/** Which season that is: 0 spring, 1 summer, 2 autumn, 3 winter. */
export const seasonOf = year => Math.floor(year * SEASONS.length) % SEASONS.length;

/** How much of a winter it is, 0 to 1: none from late spring to early autumn,
    all of it through the winter itself, and the hills feel it first. */
export function coldOf(year) {
  const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  return Math.max(ease((year - 0.60) / 0.18), 1 - ease(year / 0.13));
}
