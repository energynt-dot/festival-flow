// Woodford runs on Queensland time all year (UTC+10, no daylight saving). Crew phones may be set to
// NSW or Victorian time, so nothing here uses the phone's own time zone.
const OFFSET = 10 * 36e5;
export const MIN = 6e4;
/** Sessions before 4 am belong to the night before. */
const DAY_STARTS_AT = 4 * 36e5;

const local = (ms: number) => new Date(ms + OFFSET);

export const festivalDay = (ms: number) => local(ms - DAY_STARTS_AT).toISOString().slice(0, 10);
export const dayStart = (day: string) => Date.parse(`${day}T04:00:00+10:00`);

/** Turns a day and "HH:MM" into a time. Hours before 4 am count as late that night. */
export function atTime(day: string, hhmm: string) {
  const ms = Date.parse(`${day}T${hhmm}:00+10:00`);
  return ms < dayStart(day) ? ms + 24 * 36e5 : ms;
}

export function clock(ms: number) {
  const d = local(ms);
  const h = d.getUTCHours();
  return `${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

export function dayLabel(day: string) {
  const d = new Date(`${day}T00:00:00Z`);
  return {
    week: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()]!,
    date: `${d.getUTCDate()} ${d.getUTCMonth() === 11 ? 'Dec' : 'Jan'}`,
  };
}

/** Dark from about 7 pm to 5 am at Woodford in late December. */
export function isDark(ms: number) {
  const h = local(ms).getUTCHours();
  return h >= 19 || h < 5;
}
