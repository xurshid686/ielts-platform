import { formatUzs, PREMIUM_PLANS, PREMIUM_TELEGRAM_URL, premiumRequestUrl, type Plan } from "./site";

export const START = Date.parse("2026-12-29T00:00:00+05:00");
export const END = Date.parse("2027-01-06T00:00:00+05:00");
export const onSale = (now: number) => now >= START && now < END;

export const salePlans: Plan[] = PREMIUM_PLANS.map(({ months, label, priceUzs }) => {
  const total = Math.round(priceUzs * 0.3);
  const note = months === 3 ? `Save ${formatUzs(priceUzs - total)}` : undefined;
  return { months, label, priceUzs: total, price: formatUzs(total), usd: "", note };
});

export function reminderPrices(now: number, short = false) {
  const sale = onSale(now);
  const plans = sale ? salePlans : PREMIUM_PLANS;
  const prices = short ? plans[0].price : plans.map(p => p.price + " for " + p.label).join(" · ");
  return sale ? prices + " (through 5 Jan 2027, Tashkent time)" : prices;
}

export function validRecipient(raw: string, buyer: string | null) {
  const address = raw.trim();
  return address.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)
    && address.toLowerCase() !== buyer?.trim().toLowerCase();
}

// Draft only. Staff verify the account, campaign deadline and payment before granting access.
export function premiumDraft(buyer: string | null, months: number, sale: boolean, recipient?: string) {
  if (!sale && recipient === undefined) return premiumRequestUrl(buyer, months);
  const plan = (sale ? salePlans : PREMIUM_PLANS).find(p => p.months === months);
  if (!plan || (recipient !== undefined && !validRecipient(recipient, buyer))) return null;
  const lines = [
    recipient ? "MockOnline Premium GIFT" : "MockOnline Premium",
    plan.label + " · " + plan.price,
    sale && "New Year 70% off · through 5 Jan 2027 (Tashkent)",
    "Buyer account: " + (buyer || "Please confirm with me"),
    recipient && "Activate or extend ONLY this recipient account: " + recipient.trim(),
    "Please confirm the account and total before I pay.",
  ];
  return PREMIUM_TELEGRAM_URL + "?text=" + encodeURIComponent(lines.filter(Boolean).join("\n"));
}
