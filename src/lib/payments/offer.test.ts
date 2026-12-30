import { afterEach, expect, it, vi } from "vitest";
import { END } from "../new-year";
import { FRIENDS_PLANS, ULTIMA_PLANS } from "../site";
import { planFor } from "./orders";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({}));
vi.mock("@/lib/site", () => import("../site"));

afterEach(() => { vi.useRealTimers(); });

it("uses the sale price in tiyin for Premium only and restores the base price at midnight", () => {
  vi.useFakeTimers();
  vi.setSystemTime(END - 1);
  expect(planFor(1)?.amountTiyin).toBe(1470000);
  expect(planFor(3)?.amountTiyin).toBe(2970000);
  expect(planFor(1, "friends")?.priceUzs).toBe(FRIENDS_PLANS[0].priceUzs);
  expect(planFor(1, "ultima")?.priceUzs).toBe(ULTIMA_PLANS[0].priceUzs);
  vi.setSystemTime(END);
  expect(planFor(1)?.amountTiyin).toBe(4900000);
  expect(planFor(3)?.amountTiyin).toBe(9900000);
});

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => ({ auth: { getUser: () => ({ data: { user: { id: "test" } } }) } }),
}));
vi.mock("@/lib/payments/orders", () => import("./orders"));
vi.mock("@/lib/payments/config", () => ({ paymeConfig: () => ({}), clickConfig: () => ({}) }));
vi.mock("@/lib/payments/payme-shared", () => ({}));
vi.mock("@/lib/payments/click-shared", () => ({}));

it("rejects a stale confirmed amount before creating a payment order", async () => {
  const { startCheckout } = await import("../../app/actions/payments");
  vi.useFakeTimers();
  vi.setSystemTime(END);
  const result = await startCheckout(3, "payme", "premium", 29700);
  expect(result).toMatchObject({ ok: false, error: expect.stringContaining("Prices changed") });
});
