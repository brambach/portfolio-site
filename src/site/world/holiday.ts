/* When the lakeside keeps the holiday: from the first of December to Twelfth Night, winter brings a night with lights
   in the willow, on the swing and in the windows across the lake. ?glow=1 or ?glow=0 forces it either way. A visitor
   can switch it in the dial, and that's remembered for the visit. */

const KEY = 'wd-glow';

export function holidayNow(date = new Date(), search = typeof location === 'undefined' ? '' : location.search) {
  const asked = new URLSearchParams(search).get('glow');
  if (asked === '1' || asked === '0') return asked === '1';
  try {
    const kept = sessionStorage.getItem(KEY);
    if (kept === '1' || kept === '0') return kept === '1';
  } catch { /* private window */ }
  const m = date.getMonth(), d = date.getDate();
  return m === 11 || (m === 0 && d <= 6);
}

export function keepHoliday(on: boolean) {
  try { sessionStorage.setItem(KEY, on ? '1' : '0'); } catch { /* fine */ }
}

/** Where the year opens: in the holiday, a winter night with the lights already on; otherwise early in the season
 *  the calendar is in (0 spring, 0.25 summer, 0.5 autumn, 0.75 winter). */
export function openingYear(holiday: boolean, date = new Date()) {
  if (holiday) return 0.8;
  const m = date.getMonth();
  const q = m >= 2 && m <= 4 ? 0 : m >= 5 && m <= 7 ? 0.25 : m >= 8 && m <= 10 ? 0.5 : 0.75;
  return q + 0.02;
}

/** The four seasons and where each one is at its fullest, as a fraction of the year. */
export const SEASON_AT = { spring: 0.06, summer: 0.31, autumn: 0.56, winter: 0.81 } as const;
