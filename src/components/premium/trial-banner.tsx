import { OfferPrices } from "@/components/premium/new-year";
import Link from "next/link";
import { ArrowRight, Crown } from "lucide-react";

/**
 * Slim line shown on every app page while the 3-day trial runs (0069).
 * Links to /premium only — every Premium prompt does (owner, 2026-11-10).
 */
export function TrialBanner({ days, end }: { days: number; end?: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-premium/30 bg-premium/5 px-4 py-2.5 text-sm">
      <span className="flex items-center gap-2">
        <Crown className="h-4 w-4 text-premium" />
        <span>
          {days === 0 ? (
            <strong>Your trial has ended. Your scores are saved. </strong>
          ) : (
            <strong>
              {days === 1 ? "Last day of your trial" : `${days} days left in your trial`}
              {end && ` · Ends ${new Intl.DateTimeFormat("en-GB", {
                timeZone: "Asia/Tashkent", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
              }).format(new Date(end))} (Tashkent)`}.{" "}
            </strong>
          )}
          No automatic charge.
        </span>
      </span>
      <Link href="/premium#prices" className="inline-flex items-center gap-1 font-semibold text-premium hover:underline">
        {days === 0 ? "Reopen all tests from" : "Keep access from"} <OfferPrices short /> <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
