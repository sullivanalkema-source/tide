// Pure date and unit math. No DOM, no storage.
import { ML_PER_OZ } from './storage.js';

const minutes = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** The calendar date a moment counts toward: before rollover belongs to the day before. */
export function logicalDate(when, rollover) {
  const d = new Date(when);
  const early = d.getHours() * 60 + d.getMinutes() < minutes(rollover);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - (early ? 1 : 0), 12);
}
export const dayKey = (when, rollover) => keyOf(logicalDate(when, rollover));

export function totalsByDay(entries, rollover) {
  const totals = new Map();
  for (const e of entries) {
    const k = dayKey(e.timestamp, rollover);
    totals.set(k, (totals.get(k) || 0) + e.amountMl);
  }
  return totals;
}

export const isHit = (totalMl, goalMl) => totalMl >= goalMl - 0.5;

export function lastDays(entries, { rollover, goalMl }, now = new Date(), count = 7) {
  const totals = totalsByDay(entries, rollover);
  const today = logicalDate(now, rollover);
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (count - 1 - i), 12);
    const total = totals.get(keyOf(date)) || 0;
    return { date, total, ratio: total / goalMl, hit: isHit(total, goalMl), isToday: i === count - 1 };
  });
}

/** Consecutive goal days ending today, or ending yesterday while today is still open. */
export function streak(entries, { rollover, goalMl }, now = new Date()) {
  const totals = totalsByDay(entries, rollover);
  const d = logicalDate(now, rollover);
  const hit = () => isHit(totals.get(keyOf(d)) || 0, goalMl);
  if (!hit()) d.setDate(d.getDate() - 1);
  let n = 0;
  while (hit()) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/** Fraction of the goal you'd have by now, drinking evenly from wake to bed. */
export function pace({ wake, bed, rollover }, now = new Date()) {
  const roll = minutes(rollover);
  let t = now.getHours() * 60 + now.getMinutes();
  if (t < roll) t += 1440;
  const start = minutes(wake);
  let end = minutes(bed);
  if (end <= start) end += 1440;
  return Math.min(1, Math.max(0, (t - start) / (end - start)));
}

export const fromMl = (ml, units) => (units === 'oz' ? Math.round((ml / ML_PER_OZ) * 10) / 10 : Math.round(ml));
export const toMl = (value, units) => (units === 'oz' ? value * ML_PER_OZ : value);
export const format = (ml, units) => `${fromMl(ml, units)} ${units}`;
