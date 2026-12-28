"use client";
import { useOffer } from "@/components/premium/new-year";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { CheckoutDialog } from "@/components/premium/checkout-dialog";
import type { PayProvider } from "@/components/premium/payment-logos";
import { FRIENDS_PLANS, FRIENDS_SEATS, formatUzs } from "@/lib/site";
import { cn } from "@/lib/utils";

/**
 * The Friends price + buy button on /premium/friends: a 1/3-month switch and
 * "Get Friends", which opens the same payment window as /premium (Telegram
 * only while online payment is paused). A guest signs in first and comes back
 * with ?buy=friends&months=…, which reopens the window.
 */
export function FriendsBuy({
  signedIn,
  email,
  isAdmin,
  inGroup,
  providers,
  initialMonths,
}: {
  signedIn: boolean;
  email: string | null;
  isAdmin: boolean;
  inGroup: boolean;
  providers: PayProvider[];
  /** From ?buy=friends&months=…: open the payment window straight away. */
  initialMonths: number | null;
}) {
  const router = useRouter();
  const valid = FRIENDS_PLANS.map((p) => p.months);
  const [months, setMonths] = useState<number>(
    initialMonths && valid.includes(initialMonths) ? initialMonths : (valid.at(-1) ?? 1),
  );
  const [open, setOpen] = useState<boolean>(signedIn && !isAdmin && !inGroup && initialMonths != null);
  const plan = FRIENDS_PLANS.find((p) => p.months === months) ?? FRIENDS_PLANS[0];
  const [people, setPeople] = useState(FRIENDS_SEATS);
  const individual = useOffer().plans.find(p => p.months === months);
  const difference = individual ? individual.priceUzs * people - plan.priceUzs : 0;
  const share = plan.priceUzs / people;

  const buy = () => {
    if (!signedIn) {
      router.push(`/login?next=${encodeURIComponent(`/premium/friends?buy=friends&months=${months}`)}`);
      return;
    }
    setOpen(true);
  };

  return (
    <div id="friends-price" className="min-w-0 scroll-mt-24 rounded-2xl border border-border bg-surface p-5 sm:p-7">
      <h2 className="text-xl font-bold">Split the cost</h2>
      <p className="mt-1 text-sm text-muted">One person pays for the group. Choose how you’d split it.</p>
      <fieldset className="mt-5">
        <legend className="mb-2 text-sm font-semibold">Study period</legend>
        <div className="grid grid-cols-2 gap-2">
          {FRIENDS_PLANS.map(p => (
            <button key={p.months} type="button" aria-pressed={months === p.months} onClick={() => setMonths(p.months)}
              className="min-h-11 rounded-lg border border-border text-sm font-semibold hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary/5 aria-pressed:text-primary aria-pressed:ring-1 aria-pressed:ring-primary">
              {p.label}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-4">
        <legend className="mb-2 text-sm font-semibold">People sharing, including you</legend>
        <div className="flex gap-2">
          {Array.from({length: FRIENDS_SEATS - 1}, (_,i) => i + 2).map(n => (
            <button type="button" key={n} aria-pressed={people === n} aria-label={n + " people"} onClick={() => setPeople(n)}
              className="min-h-11 flex-1 rounded-lg border border-border font-semibold hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary/5 aria-pressed:text-primary aria-pressed:ring-1 aria-pressed:ring-primary">
              {n}
            </button>
          ))}
        </div>
      </fieldset>
      <div aria-live="polite" aria-atomic="true" className="my-5 border-y border-border py-4 tabular-nums">
        <p className="text-sm text-muted">Each person for {plan.label}</p>
        <p className="mt-1 text-3xl font-bold tracking-tight">{formatUzs(share)}</p>
        <p className="mt-2 text-sm font-medium">Group total <strong>{plan.price}</strong> · {FRIENDS_SEATS} seats</p>
        <p className={cn("mt-2 text-sm", difference > 0 ? "text-success" : "text-muted")}>
          {difference > 0 ? "Together you save " + formatUzs(difference) + " over " + people + " separate Premium plans."
            : difference < 0 ? <><Link href="/premium#prices" className="font-semibold underline">Individual Premium</Link> costs {formatUzs(-difference)} less for {people} people in total.</>
            : "Your group keeps all four seats."}
        </p>
      </div>
      {isAdmin ? (
        <p className="text-sm text-muted">You are an admin: create groups from a student&apos;s page in the admin panel.</p>
      ) : inGroup ? (
        <Link
          href="/premium/group"
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-primary/50 px-6 py-3 font-semibold text-primary hover:bg-primary/10"
        >
          Open my group <ArrowRight className="h-4 w-4" />
        </Link>
      ) : (
        <button
          type="button"
          onClick={buy}
          data-buy="friends"
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-2 py-3 text-sm font-semibold text-primary-foreground hover:opacity-95 sm:text-base"
        >
          Get Friends · {plan.price} <ArrowRight className="h-4 w-4" />
        </button>
      )}

      {!isAdmin && !inGroup && <p className="mt-3 text-center text-xs text-muted">One payment. No automatic renewal.</p>}

      {open && (
        <CheckoutDialog
          plan="friends"
          months={months}
          email={email}
          providers={providers}
          onClose={() => {
            setOpen(false);
            if (initialMonths != null) router.replace("/premium/friends", { scroll: false });
          }}
        />
      )}
    </div>
  );
}
