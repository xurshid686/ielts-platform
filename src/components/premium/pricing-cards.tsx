"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, BookOpen, FileDown, PenLine, CalendarCheck, Users } from "lucide-react";
import { CheckoutDialog, noteCheckout } from "@/components/premium/checkout-dialog";
import type { PayProvider } from "@/components/premium/payment-logos";
import { FRIENDS_PLANS, FRIENDS_SEATS, PREMIUM_PLANS, ULTIMA_PLANS, formatUzs, perPerson } from "@/lib/site";

type Buy = { plan: "premium" | "ultima" | "friends"; months: number };

// Keep the chosen plan and duration through sign-in.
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
  /** Reading + listening tests in the library (live count); 0 hides the count. */
  libraryTests?: number;
}) {
  const router = useRouter();
  useEffect(() => {
    if (signedIn && !isAdmin) noteCheckout("prices");
  }, [signedIn, isAdmin]);
  const months0 = PREMIUM_PLANS.map((p) => p.months);
  const [months, setMonths] = useState<number>(
    initialBuy && months0.includes(initialBuy.months) ? initialBuy.months : (months0.at(-1) ?? 1),
  );
  const [buying, setBuying] = useState<Buy | null>(signedIn && !isAdmin ? initialBuy : null);

  const premium = PREMIUM_PLANS.find((p) => p.months === months)!;
  const ultima = ULTIMA_PLANS.find((p) => p.months === months) ?? ULTIMA_PLANS[0];
  const monthly = PREMIUM_PLANS.find((p) => p.months === 1)!;
  const saved = monthly.priceUzs * months - premium.priceUzs;
  const ultimaMonthly = ULTIMA_PLANS.find((p) => p.months === 1)!;
  const ultimaSaved = ultimaMonthly.priceUzs * months - ultima.priceUzs;
  // Friends stays on the 3-month price. The period switch must not make the
  // 1-month per-person figure the big number.
  const friends = FRIENDS_PLANS.find((p) => p.months === 3) ?? FRIENDS_PLANS[FRIENDS_PLANS.length - 1];
  const friendsPremium = PREMIUM_PLANS.find((p) => p.months === friends.months);
  const friendsAlone = (friendsPremium?.priceUzs ?? 0) * FRIENDS_SEATS - friends.priceUzs;

  function buy(plan: Buy["plan"]) {
    if (!signedIn) {
      router.push(`/login?next=${encodeURIComponent(`/premium?buy=${plan}&months=${months}`)}`);
      return;
    }
    setBuying({ plan, months });
  }

  const perMonth = (price: number) => formatUzs(Math.round(price / months));
  const benefits = [
    { icon: BookOpen, title: "Full Reading and Listening library",
      detail: premiumTests > 0 ? premiumTests + " Premium tests, plus all free tests." : "Open any test and repeat it whenever you like." },
    { icon: PenLine, title: "10 AI writing checks each month",
      detail: "Get feedback on your essays before you rewrite them." },
    { icon: CalendarCheck, title: "Instant mock exam entry",
      detail: "Reserve your place without waiting for approval." },
  ];

  return (
    <>
      <section aria-label="Prices" className="grid overflow-hidden rounded-2xl border border-border bg-surface lg:grid-cols-[1.05fr_1fr]">
        <div className="bg-[#142b46] p-5 text-white sm:p-8 lg:p-10">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#ffb58f]">MockOnline Premium</p>
          <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-4xl">Practise IELTS with the full test library.</h1>
          <ul className="mt-6 space-y-4 sm:mt-8 sm:space-y-6">
            {benefits.map(({icon: Icon, title, detail}) => (
              <li key={title} className="flex gap-3">
                <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-[#ffb58f]" />
                <div>
                  <p className="font-semibold leading-snug">{title}</p>
                  <p className="mt-1 hidden text-sm leading-relaxed text-[#d0deea] sm:block">{detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="min-w-0 self-center p-5 sm:p-8 lg:p-10">
          <h2 className="text-xl font-semibold">Choose your study period</h2>
          <div role="tablist" aria-label="Premium period" className="mt-4 grid grid-cols-2 gap-2">
            {PREMIUM_PLANS.map((plan, index) => {
              const on = plan.months === months;
              const saving = monthly.priceUzs * plan.months - plan.priceUzs;
              return (
                <button type="button" role="tab" key={plan.months} aria-selected={on}
                  id={"period-" + plan.months} aria-controls="premium-total" tabIndex={on ? 0 : -1}
                  onClick={() => setMonths(plan.months)}
                  onKeyDown={event => {
                    const count = months0.length;
                    const next = ({ ArrowLeft: (index + count - 1) % count, ArrowRight: (index + 1) % count,
                      Home: 0, End: count - 1 } as Record<string, number>)[event.key];
                    if (typeof next !== "number") return;
                    event.preventDefault();
                    setMonths(months0[next]);
                    document.getElementById("period-" + months0[next])?.focus();
                  }}
                  className="rounded-xl border border-border px-2 py-3 text-left hover:border-primary aria-selected:border-primary aria-selected:bg-primary/5 aria-selected:ring-1 aria-selected:ring-primary sm:px-4">
                  <span className="flex flex-wrap items-center justify-between gap-1 font-bold">
                    {plan.label}{on && <Check aria-hidden className="size-4 text-primary" />}
                  </span>
                  <span className="mt-1 block text-xs text-muted sm:text-sm">
                    {saving > 0 ? "Save " + formatUzs(saving) : "Short-term access"}
                  </span>
                </button>
              );
            })}
          </div>
          <div id="premium-total" role="tabpanel" aria-labelledby={"period-" + months} aria-live="polite" className="my-5 tabular-nums">
            <p className="text-sm text-muted">Total for {premium.label}</p>
            <p className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{premium.price}</p>
            <p className="mt-2 text-sm text-muted">
              {saved > 0 ? perMonth(premium.priceUzs) + " per month. Save " + formatUzs(saved) + " compared with paying monthly." : "One month of full access from activation."}
            </p>
          </div>
          {!isAdmin && (
            <button type="button" data-buy="premium" onClick={() => buy("premium")}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-3 font-semibold hover:brightness-95">
              {premiumActive ? "Extend Premium" : "Get Premium"} <ArrowRight aria-hidden className="size-4" />
            </button>
          )}
          <p className="mt-3 text-center text-sm text-muted">One payment. No automatic renewal.</p>
          <a href="#ways-to-pay" className="mt-2 block text-center text-sm font-medium text-primary underline underline-offset-4">
            How to pay · <span lang="uz">To‘lov tartibi</span>
          </a>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p>{libraryTests > 0 ? libraryTests + " Reading and Listening tests in the library." : "Explore the library before you buy."}</p>
        <div className="flex flex-wrap gap-x-5 gap-y-2 font-semibold text-primary">
          <Link href="/reading" className="hover:underline">Try a free test</Link>
          <a href="#compare" className="hover:underline">Compare plans ↓</a>
          <a href="#friends" className="hover:underline">Study with friends ↓</a>
        </div>
      </div>

      <div className="grid gap-4 border-t border-border pt-6 md:grid-cols-2">
        <section className="flex flex-col rounded-xl border border-border bg-surface p-5 sm:p-6">
          <h2 className="text-xl font-bold">Free</h2>
          <p className="mt-2 text-2xl font-bold">0 so&apos;m</p>
          <p className="my-3 flex-1 text-sm leading-relaxed text-muted">Try selected Reading and Listening tests, review answers with a free account and practise Writing. Request a mock exam place when you’re ready.</p>
          <Link href="/reading" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border font-semibold hover:bg-surface-2">
            {signedIn && !premiumActive ? "Continue practising" : "Explore free tests"} <ArrowRight className="size-4" />
          </Link>
        </section>
        <section className="flex flex-col rounded-xl border border-border bg-surface p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-xl font-bold"><FileDown className="size-5" /> Ultima for teachers</h2>
          <p className="mt-2 text-2xl font-bold tabular-nums">{ultima.price} <span className="text-sm font-normal text-muted">for {ultima.label}</span></p>
          <p className="my-3 flex-1 text-sm leading-relaxed text-muted">Everything in Premium, with printable Reading PDFs and answer keys delivered via Telegram, plus 20 AI writing checks per month in total.</p>
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <label htmlFor="ultima-period">Study period</label>
            <select id="ultima-period" className="min-h-10 rounded-lg border border-border bg-surface px-2" value={months} onChange={e => setMonths(Number(e.target.value))}>
              {PREMIUM_PLANS.map(p => <option key={p.months} value={p.months}>{p.label}</option>)}
            </select>
            {ultimaSaved > 0 && <span className="text-muted">Save {formatUzs(ultimaSaved)}</span>}
          </div>
          {!isAdmin && <button type="button" onClick={() => buy("ultima")} data-buy="ultima"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-primary font-semibold text-primary hover:bg-primary/5">
            {ultimaActive ? "Extend Ultima" : "Get Ultima"} <ArrowRight className="size-4" />
          </button>}
        </section>
      </div>

      {/* Friends (0077): a separate group purchase with its own guide. */}
      <section
        id="friends"
        aria-label="Friends plan"
        data-plan="friends"
        className="grid scroll-mt-24 gap-6 rounded-2xl border border-border bg-surface-2 p-5 sm:p-6 lg:grid-cols-[1.1fr_1fr_auto] lg:items-center"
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
            <span className="text-3xl font-bold tabular-nums tracking-tight">{perPerson(friends)}</span>
            <span className="text-sm text-muted">each if split equally</span>
          </p>
          <p className="mt-1 text-sm text-muted">
            {formatUzs(friends.priceUzs)} for {FRIENDS_SEATS} people, {friends.label}
          </p>
          {friendsAlone > 0 && (
            <p className="mt-0.5 text-sm font-semibold text-success">
              Save {formatUzs(friendsAlone)} vs {FRIENDS_SEATS} individual Premium plans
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
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border px-5 py-3 font-semibold hover:bg-surface-2"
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
