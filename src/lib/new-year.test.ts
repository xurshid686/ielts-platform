import { describe, expect, it } from "vitest";
import { END, onSale, premiumDraft, reminderPrices, salePlans } from "./new-year";
import { PREMIUM_PLANS } from "./site";

describe("New Year Premium", () => {
  it("uses inclusive Tashkent dates, even on UTC servers", () => {
    expect(onSale(Date.parse("2026-12-28T18:59:59Z"))).toBe(false);
    expect(onSale(Date.parse("2026-12-28T19:00:00Z"))).toBe(true);
    expect(onSale(Date.parse("2027-01-05T18:59:59Z"))).toBe(true);
    expect(onSale(Date.parse("2027-01-05T19:00:00Z"))).toBe(false);
  });
  it("keeps base prices intact and quotes both discounted periods", () => {
    expect(PREMIUM_PLANS.map(p => p.priceUzs)).toEqual([49000, 99000]);
    expect(salePlans.map(p => p.priceUzs)).toEqual([14700, 29700]);
    for (const p of salePlans) {
      expect(new URL(premiumDraft("a@b.uz", p.months, true)!).searchParams.get("text")).toContain(p.price);
    }
  });
  it("shows the three-month saving against the regular three-month price", () => {
    expect(salePlans[0].note).toBeUndefined();
    expect(salePlans[1].note).toBe("Save 69\u00a0300 so'm");
  });

  it("expires both email and Telegram prices at midnight in Tashkent", () => {
    for (const plan of salePlans) expect(reminderPrices(END - 1)).toContain(plan.price);
    expect(reminderPrices(END - 1, true)).toContain(salePlans[0].price);
    expect(reminderPrices(END - 1, true)).toContain("5 Jan 2027");
    expect(reminderPrices(END, true)).toBe(PREMIUM_PLANS[0].price);
    for (const plan of PREMIUM_PLANS) expect(reminderPrices(END)).toContain(plan.price);
  });

  it("separates buyer from recipient, including plus aliases", () => {
    const text = new URL(premiumDraft("a@b.uz", 3, true, "c+ielts@b.uz")!).searchParams.get("text");
    expect(text).toContain("Buyer account: a@b.uz");
    expect(text).toContain("recipient account: c+ielts@b.uz");
    for (const invalid of ["", "A@b.uz", "x", "x@y.uz\na@b.uz"]) {
      expect(premiumDraft("a@b.uz", 3, true, invalid)).toBeNull();
    }
    expect(premiumDraft("a@b.uz", 6, true, "c@d.uz")).toBeNull();
    expect(new URL(premiumDraft("a@b.uz", 1, false, "c@d.uz")!).searchParams.get("text")).toContain(PREMIUM_PLANS[0].price);
  });
});
