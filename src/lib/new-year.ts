import { formatUzs } from "./site";

// Scheduled reminders link to mockonline.uz. Match its 0b4b736 prices without
// changing checkout on the older Vercel host that runs these jobs.
const start = Date.parse("2026-12-29T00:00:00+05:00");
const end = Date.parse("2027-01-06T00:00:00+05:00");

export function reminderPrices(now: number, short = false) {
  const sale = now >= start && now < end;
  const month = formatUzs(sale ? 14700 : 49000);
  const quarter = formatUzs(sale ? 29700 : 99000);
  const prices = short ? month : `${month} for 1 month · ${quarter} for 3 months`;
  return sale ? prices + " (through 5 Jan 2027, Tashkent time)" : prices;
}
