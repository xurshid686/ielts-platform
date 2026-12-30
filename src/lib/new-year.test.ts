import { expect, it } from "vitest";
import { reminderPrices } from "./new-year";
import { formatUzs } from "./site";

it("quotes the live site's Premium prices in both reminder formats", () => {
  const start = Date.parse("2026-12-28T19:00:00Z");
  const end = Date.parse("2027-01-05T19:00:00Z");
  for (const time of [start, end - 1]) {
    expect(reminderPrices(time, true)).toContain(formatUzs(14700));
    expect(reminderPrices(time)).toContain(formatUzs(29700));
    expect(reminderPrices(time)).toContain("5 Jan 2027");
  }
  for (const time of [start - 1, end]) {
    expect(reminderPrices(time, true)).toBe(formatUzs(49000));
    expect(reminderPrices(time)).toContain(formatUzs(99000));
  }
});
