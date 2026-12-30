"use client";
import { useOffer } from "@/components/premium/new-year";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Crown, FileDown, Sparkles, Users } from "lucide-react";
import { CheckoutDialog, noteCheckout } from "@/components/premium/checkout-dialog";
import type { PayProvider } from "@/components/premium/payment-logos";
import { FRIENDS_PLANS, FRIENDS_SEATS, PREMIUM_PLANS, ULTIMA_PLANS, formatUzs, perPerson } from "@/lib/site";

type Buy = { plan: "premium" | "ultima" | "friends"; months: number; gift?: boolean };

/**
 * The /premium price row (owner, 2026-11-24, after ieltsx.com/pricing):
 * a period switch, then Free / Premium / Ultima side by side. Pressing a paid
 * plan opens the payment chooser; a guest signs in first and comes back with
 * ?buy=… so the chooser opens by itself. Offer prices follow the campaign clock.
 */
export function PricingCards({
  signedIn,
  email,
  isAdmin,
  premiumActive,
  ultimaActive,
  premiumTests,
  providers,
  initialBuy,
  inGroup = false,
  libraryTests = 0,
}: {
  signedIn: boolean;
  email: string | null;
  isAdmin: boolean;
  premiumActive: boolean;
  ultimaActive: boolean;
  premiumTests: number;
  providers: PayProvider[];
  initialBuy: Buy | null;
  /** Already in a Friends group (organiser or member): the card links to it. */
  inGroup?: boolean;
  /** Reading + listening tests in the library (live count); 0 hides the shelf strip. */
  libraryTests?: number;
}) {
  const router = useRouter();
  useEffect(() => {
    if (signedIn && !isAdmin) noteCheckout("prices");
  }, [signedIn, isAdmin]);
  const { sale, plans } = useOffer();
  const months0 = plans.map((p) => p.months);
  const [months, setMonths] = useState<number>(
    initialBuy && months0.includes(initialBuy.months) ? initialBuy.months : (months0.at(-1) ?? 1),
  );
  const [buying, setBuying] = useState<Buy | null>(signedIn && !isAdmin ? initialBuy : null);

  const premium = plans.find((p) => p.months === months)!;
  const ultima = ULTIMA_PLANS.find((p) => p.months === months) ?? ULTIMA_PLANS[0];
  const monthly = plans.find((p) => p.months === 1)!;
  const saved = monthly.priceUzs * months - premium.priceUzs;
  const ultimaMonthly = ULTIMA_PLANS.find((p) => p.months === 1)!;
  const ultimaSaved = ultimaMonthly.priceUzs * months - ultima.priceUzs;
  // Friends stays on the 3-month price. The period switch must not make the
  // 1-month per-person figure the big number.
  const friends = FRIENDS_PLANS.find((p) => p.months === 3) ?? FRIENDS_PLANS[FRIENDS_PLANS.length - 1];
  const friendsPremium = plans.find((p) => p.months === friends.months);
  const friendsAlone = (friendsPremium?.priceUzs ?? 0) * FRIENDS_SEATS - friends.priceUzs;

  function buy(plan: Buy["plan"], gift = false) {
    if (!signedIn) {
      router.push(`/login?next=${encodeURIComponent(`/premium?buy=${plan}&months=${months}${gift ? "&gift=1" : ""}`)}`);
      return;
    }
    setBuying({ plan, months, gift });
  }

  const tests = premiumTests > 0 ? `${Math.floor(premiumTests / 10) * 10}+ premium tests` : "Every premium test";

  return (
    <>
      <p className="mb-2 text-center text-sm font-semibold">Compare Premium prices</p>
      <div className="flex justify-center">
        <div className="grid w-full max-w-md grid-cols-2 gap-2 sm:gap-3" role="radiogroup" aria-label="Period">
          {plans.map((p) => {
            const save = monthly.priceUzs * p.months - p.priceUzs;
            const on = p.months === months;
            return (
              <label
                key={p.months}
                className={`cursor-pointer rounded-xl border-2 px-1 py-3 text-center text-sm font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary sm:px-3 ${
                  on
                    ? "border-foreground bg-foreground text-surface"
                    : "border-border bg-surface text-foreground hover:border-muted"
                }`}
              >
                <input
                  type="radio"
                  name="premium-period"
                  className="sr-only"
                  value={p.months}
                  checked={on}
                  onChange={() => setMonths(p.months)}
                />
                <span className="mb-1 flex items-center justify-center gap-2">
                  <span aria-hidden className={`grid size-4 shrink-0 place-items-center rounded-full border-2 ${on ? "border-surface bg-surface text-foreground" : "border-muted"}`}>
                    {on && <Check className="size-3" strokeWidth={3} />}
                  </span>
                  {p.label}
                </span>
                {sale && <s className="block text-xs opacity-80">{PREMIUM_PLANS.find(x => x.months === p.months)?.price}</s>}
                <span className="block text-base font-bold tabular-nums sm:text-xl">{p.price}</span>
                <span className="mt-1 block text-xs">
                  {save > 0 ? `Save ${formatUzs(save)}` : "One-time payment"}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {libraryTests > 0 && <Shelf months={months} priceUzs={premium.priceUzs} library={libraryTests} />}

      <section aria-label="Prices" className="grid items-stretch gap-4 lg:grid-cols-3">
        {/* Free */}
        <Card>
          <CardHead title="Free" />
          <Price main="0 so'm" sub="forever · no card needed" />
          {isAdmin ? null : signedIn && !premiumActive ? (
            <span className="mt-5 inline-flex w-full items-center justify-center rounded-xl border border-border px-5 py-3 font-semibold text-muted">
              Your plan
            </span>
          ) : (
            <Link
              href="/reading"
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border px-5 py-3 font-semibold hover:bg-surface-2"
            >
              Start practising <ArrowRight className="h-4 w-4" />
            </Link>
          )}
          <Features
            items={[
              "Free reading and listening tests",
              "Band score and full answer review",
              "Writing practice (Task 1, Task 2, full test)",
              "Mock exams on request",
            ]}
          />
        </Card>

        {/* Premium */}
        <Card highlight>
          <CardHead title="Premium" tag={sale ? "70% OFF" : "For students"} icon={<Crown className="h-4 w-4" />} />
          {sale && <s className="mt-3 block text-muted">{PREMIUM_PLANS.find(p => p.months === months)?.price}</s>}
          <div key={months} className={sale ? "ny27price" : undefined}>
          <Price
            main={formatUzs(premium.priceUzs)}
            per={`/ ${premium.label}`}
            sub={sale ? "New Year offer · through 5 January" : `≈ ${premium.usd}${months > 1 ? ` · ${formatUzs(Math.round(premium.priceUzs / months))} a month` : ""}`}
            save={saved > 0 ? `Save ${formatUzs(saved)}` : undefined}
          />
          </div>
          {!isAdmin && (
            <button
              onClick={() => buy("premium")}
              data-buy="premium"
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-premium-gradient px-5 py-3 font-semibold text-white shadow-sm hover:opacity-95"
            >
              {premiumActive ? "Add more Premium" : "Get Premium"} <ArrowRight className="h-4 w-4" />
            </button>
          )}
          {!isAdmin && (
            <button type="button" onClick={() => buy("premium", true)} className="mt-3 w-full rounded-xl border border-premium py-3 font-semibold">
              Gift Premium to a friend
            </button>
          )}
          <Features
            lead="Everything in Free, plus:"
            items={[tests, "Mock exam place instantly", "10 AI writing checks a month", "Gold Premium badge on your profile"]}
            accent
          />
        </Card>

        {/* Ultima */}
        <Card>
          <CardHead title="Ultima" tag="For teachers" icon={<FileDown className="h-4 w-4" />} />
          <Price
            main={formatUzs(ultima.priceUzs)}
            per={`/ ${ultima.label}`}
            sub={`≈ ${ultima.usd} · includes Premium for the same period`}
            save={ultimaSaved > 0 ? `Save ${formatUzs(ultimaSaved)}` : undefined}
          />
          {!isAdmin && (
            <button
              onClick={() => buy("ultima")}
              data-buy="ultima"
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-primary/50 px-5 py-3 font-semibold text-primary hover:bg-primary/10"
            >
              {ultimaActive ? "Add more Ultima" : "Get Ultima"} <ArrowRight className="h-4 w-4" />
            </button>
          )}
          <Features
            lead="Everything in Premium, plus:"
            items={["PDF of every reading test with answers", "Sent to your Telegram, ready to print", "20 AI writing checks a month"]}
          />
        </Card>
      </section>

      {/* Friends (0077): one wide card under the three, so the main row stays readable at 1280px. */}
      <section
        id="friends"
        aria-label="Friends plan"
        data-plan="friends"
        className="grid scroll-mt-24 gap-6 rounded-2xl border border-border bg-surface p-6 shadow-soft md:grid-cols-[1.1fr_1fr_auto] md:items-center"
      >
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex items-center gap-2 text-2xl font-bold">
              <span className="text-premium">
                <Users className="h-5 w-5" />
              </span>
              <Link href="/premium/friends" className="hover:underline">
                Friends
              </Link>
            </h2>
            <span className="rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success">
              Up to {FRIENDS_SEATS} people
            </span>
          </div>
          <p className="mt-3 flex flex-wrap items-baseline gap-x-1.5">
            <span className="text-4xl font-extrabold tabular-nums tracking-tight">{perPerson(friends)}</span>
            <span className="text-sm text-muted">per person</span>
          </p>
          <p className="mt-1 text-sm text-muted">
            {formatUzs(friends.priceUzs)} for {FRIENDS_SEATS} people, {friends.label}
          </p>
          {friendsAlone > 0 && (
            <p className="mt-0.5 text-sm font-semibold text-success">
              Save {formatUzs(friendsAlone)} vs {FRIENDS_SEATS} separate Premiums
            </p>
          )}
        </div>
        <ul className="space-y-2.5 text-sm">
          {[
            `Premium for you and ${FRIENDS_SEATS - 1} friends`,
            "Friends join with your invite link",
            "Everyone keeps their own account and progress",
            "See who practised most this week",
          ].map((i) => (
            <li key={i} className="flex items-start gap-2.5">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-premium" aria-hidden />
              <span>{i}</span>
            </li>
          ))}
        </ul>
        {!isAdmin && (
          <div className="md:w-52">
            {inGroup ? (
              <Link
                href="/premium/group"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-primary/50 px-5 py-3 font-semibold text-primary hover:bg-primary/10"
              >
                Open my group <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              // Owner, 2026-11-27: clicking the plan opens its guide; buying happens there.
              <Link
                href="/premium/friends"
                data-friends-guide
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-premium-gradient px-5 py-3 font-semibold text-white shadow-sm hover:opacity-95"
              >
                See how it works <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        )}
      </section>

      {isAdmin && (
        <p className="text-center text-sm text-muted">
          You are an admin, so every test is already open to you. This is the page students see.
        </p>
      )}

      {buying && (
        <CheckoutDialog
          plan={buying.plan}
          gift={buying.gift}
          months={buying.months}
          email={email}
          providers={providers}
          onClose={() => {
            setBuying(null);
            // Drop ?buy= so a reload doesn't reopen the chooser.
            if (initialBuy) router.replace("/premium", { scroll: false });
          }}
        />
      )}
    </>
  );
}

function Card({ highlight = false, children }: { highlight?: boolean; children: React.ReactNode }) {
  return (
    <div
      // On phones the cards stack: Premium goes first so it is on the first screen.
      className={`flex flex-col rounded-2xl border bg-surface p-6 shadow-soft ${
        highlight ? "order-first border-premium/60 shadow-elevated ring-1 ring-premium/30 lg:order-none" : "border-border"
      }`}
    >
      {children}
    </div>
  );
}

function CardHead({ title, tag, icon }: { title: string; tag?: string; icon?: React.ReactNode }) {
  return (
    <div className="flex min-h-7 items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-2xl font-bold">
        {icon && <span className="text-premium">{icon}</span>}
        {title}
      </h2>
      {tag && (
        <span className="inline-flex items-center gap-1 rounded-full bg-premium-gradient px-2.5 py-0.5 text-xs font-semibold text-white">
          <Sparkles className="h-3 w-3" /> {tag}
        </span>
      )}
    </div>
  );
}

function Price({ main, per, sub, save }: { main: string; per?: string; sub?: string; save?: string }) {
  return (
    <div className="mt-4 min-h-[5.5rem]">
      <p className="flex flex-wrap items-baseline gap-x-1.5">
        <span className="text-4xl font-extrabold tabular-nums tracking-tight">{main}</span>
        {per && <span className="text-sm text-muted">{per}</span>}
      </p>
      {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      {save && <p className="mt-0.5 text-sm font-semibold text-success">{save}</p>}
    </div>
  );
}

function Features({ lead, items, accent = false }: { lead?: string; items: string[]; accent?: boolean }) {
  return (
    <div className="mt-6 border-t border-border pt-5">
      {lead && <p className="mb-3 text-sm font-semibold">{lead}</p>}
      <ul className="space-y-2.5 text-sm">
        {items.map((i) => (
          <li key={i} className="flex items-start gap-2.5">
            <Check className={`mt-0.5 h-4 w-4 shrink-0 ${accent ? "text-premium" : "text-success"}`} aria-hidden />
            <span>{i}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * "The unfinished shelf" (Grok's idea, 2026-12-01): what the chosen period is
 * in tests, at one a day, so the library's size is felt against the price.
 * Plain arithmetic on the live count and the real price — no "was" price, no
 * urgency. A month is counted as 30 days, and the copy says so.
 */
function Shelf({ months, priceUzs, library }: { months: number; priceUzs: number; library: number }) {
  const days = months * 30;
  const opened = Math.min(days, library);
  const left = library - opened;
  const perDay = Math.round(priceUzs / days / 10) * 10;
  const share = Math.max(2, Math.round((opened / library) * 100));
  return (
    <div className="mx-auto max-w-2xl text-center" aria-live="polite">
      <p className="text-balance text-sm sm:text-base">
        At one test a day, {days} days opens{" "}
        <strong className="font-semibold tabular-nums">{opened}</strong> of{" "}
        <span className="tabular-nums">{library}</span> Reading and Listening tests.{" "}
        {left > 0 ? (
          <>
            <strong className="font-semibold tabular-nums text-primary">{left}</strong> stay on the shelf.
          </>
        ) : (
          "You could open every one."
        )}
      </p>
      <div className="mx-auto mt-3 h-1.5 max-w-md overflow-hidden rounded-full bg-surface-2" aria-hidden>
        <div
          className="h-full rounded-full bg-primary motion-safe:transition-[width] motion-safe:duration-500"
          style={{ width: `${share}%` }}
        />
      </div>
      <p className="mt-2 text-xs text-muted">
        About {formatUzs(perDay)} a day, counting a month as 30 days.
      </p>
    </div>
  );
}
