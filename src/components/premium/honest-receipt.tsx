import { Fragment } from "react";
import type { SiteStats } from "@/lib/site-stats";

/**
 * The /premium "honest receipt" (agy + Grok, 2026-12-01): the library's real
 * size printed as a till slip, with the things other sites sell itemised at
 * zero. Every figure is a live count (getSiteStats); nothing here is invented.
 * Static on purpose: the headline's strike line is the page's one flourish.
 */
export function HonestReceipt({ stats, premiumTests }: { stats: SiteStats | null; premiumTests: number }) {
  const library = stats ? stats.reading + stats.listening : 0;
  // Months of one Reading or Listening test a day, at 30.4 days a month.
  const months = Math.floor(library / 30.4);

  const counted: [string, number][] = stats
    ? (
        [
          ["Reading tests", stats.reading],
          ["Listening tests", stats.listening],
          ["Writing Task 2 questions", stats.task2],
          ["Writing Task 1 charts", stats.task1],
        ] as [string, number][]
      ).filter(([, n]) => n > 0)
    : [];

  return (
    <figure className="receipt relative mx-auto w-full max-w-sm">
      <div className="bg-surface px-5 pb-4 pt-6 text-sm sm:px-6">
        {/* The stamp: static, slightly turned, in the headline's ink. */}
        <span
          aria-hidden
          className="absolute right-3 top-3 rotate-[8deg] rounded-md border-2 border-primary! px-2 py-0.5 text-xs font-extrabold uppercase leading-tight tracking-[0.1em] text-primary opacity-90"
        >
          No
          <br />
          predictions
        </span>
        <figcaption className="pr-24">
          <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-muted">Receipt</span>
          <span className="mt-0.5 block font-display text-lg font-semibold">What you actually get</span>
        </figcaption>

        <dl className="mt-4 flex flex-col gap-1.5 border-t border-dashed border-border pt-3">
          {counted.map(([label, n]) => (
            <Fragment key={label}>
              <Line label={label} value={n.toLocaleString("en-US")} />
              {/* The premium count is of Reading + Listening, so it sits right under them. */}
              {label === "Listening tests" && premiumTests > 0 && (
                <Line label="of these, premium" value={premiumTests.toLocaleString("en-US")} muted />
              )}
            </Fragment>
          ))}
          <Line label="The real exam screen" value="included" />
        </dl>

        <dl className="mt-3 flex flex-col gap-1.5 border-t border-dashed border-border pt-3">
          <Line label="Predicted questions" value="0" accent />
          <Line label="Leaked papers" value="0" accent />
          <Line label="Band guarantees" value="none" accent />
        </dl>

        {months >= 2 && (
          <p className="mt-3 border-t border-dashed border-border pt-3 text-center text-sm">
            One test a day lasts <strong className="font-semibold">{months} months</strong>.
          </p>
        )}
        <p className="mt-2 text-center text-xs text-muted">The price on the card is the price. Nothing renews.</p>
      </div>
      {/* Torn bottom edge. */}
      <div aria-hidden className="receipt-tear h-2.5" />
    </figure>
  );
}

function Line({
  label,
  value,
  muted = false,
  accent = false,
}: {
  label: string;
  value: string;
  muted?: boolean;
  accent?: boolean;
}) {
  return (
    <div className={`flex items-baseline gap-2 ${muted ? "pl-3 text-muted" : ""}`}>
      <dt className="shrink-0">{label}</dt>
      <span aria-hidden className="min-w-4 flex-1 translate-y-[-0.2em] border-b border-dotted border-muted/50" />
      <dd className={`shrink-0 font-semibold tabular-nums ${accent ? "text-primary" : ""}`}>{value}</dd>
    </div>
  );
}
