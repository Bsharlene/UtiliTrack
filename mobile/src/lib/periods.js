// Billing period helpers. Period keys use YYYY-MM so they sort correctly;
// the friendly label ("December 2026") is stored beside the key.

export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function makeKey(year, monthIndex) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

export function parseKey(key) {
  const [y, m] = String(key).split('-').map(Number);
  return { year: y, monthIndex: m - 1 };
}

/** "2026-12" -> "December 2026" */
export function periodLabel(key) {
  const { year, monthIndex } = parseKey(key);
  return `${MONTHS[monthIndex]} ${year}`;
}

/** Moves a period key by n months (negative goes back). */
export function shiftPeriod(key, n) {
  const { year, monthIndex } = parseKey(key);
  const d = new Date(year, monthIndex + n, 1);
  return makeKey(d.getFullYear(), d.getMonth());
}

/**
 * The billing period a date falls in. A cycle that starts on day 15 means
 * 15 Dec - 14 Jan is the "December" period.
 */
export function periodKeyForDate(date = new Date(), cycleStartDay = 1) {
  const start = Math.min(Math.max(Number(cycleStartDay) || 1, 1), 28);
  let year = date.getFullYear();
  let month = date.getMonth();
  if (date.getDate() < start) {
    month -= 1;
    if (month < 0) {
      month = 11;
      year -= 1;
    }
  }
  return makeKey(year, month);
}

/** "Dec 15 – Jan 14" for a period and cycle start day. */
export function cycleRange(key, cycleStartDay = 1) {
  const start = Math.min(Math.max(Number(cycleStartDay) || 1, 1), 28);
  const { year, monthIndex } = parseKey(key);
  const from = new Date(year, monthIndex, start);
  const to = new Date(year, monthIndex + 1, start - 1);
  const fmt = (d) => `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`;
  return `${fmt(from)} – ${fmt(to)}`;
}

export function shortLabel(key) {
  const { year, monthIndex } = parseKey(key);
  return `${MONTHS[monthIndex].slice(0, 3)} ${String(year).slice(2)}`;
}

/** 6-character tenant join code without look-alike characters (0/O, 1/I). */
export function generateJoinCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}
