import Link from "next/link";
import { ArrowUp, Check, ChevronDown, Crown, CreditCard, FileDown, Send } from "lucide-react";
import { getProfile } from "@/lib/auth";
import { isPremiumActive } from "@/lib/premium";
import {
  FRIENDS_PLANS,
  FRIENDS_SEATS,
  PREMIUM_PLANS,
  PREMIUM_TELEGRAM_HANDLE,
  PREMIUM_TELEGRAM_URL,
  ULTIMA_PLANS,
  formatUzs,
  perPerson,
} from "@/lib/site";
import { groupOf } from "@/lib/friends";
import { ultimaUntil } from "@/lib/ultima";
import { enabledProviders } from "@/lib/payments/config";
import { PaymentLogo } from "@/components/premium/payment-logos";
import { PricingCards } from "@/components/premium/pricing-cards";
import { createClient } from "@/lib/supabase/server";
import { getSiteStats } from "@/lib/site-stats";
import { HonestReceipt } from "@/components/premium/honest-receipt";
import { Detail } from "@/components/landing/detail";

export const metadata = {
  title: "Premium",
  description: `No predictions: nobody can tell you what will be on your IELTS exam. Premium gives you easy access to every premium test on the real computer-delivered exam screen, plus instant mock exam entry. ${PREMIUM_PLANS.map(
    (p) => `${formatUzs(p.priceUzs)} for ${p.label}`,
  ).join(", ")}. Ultima for teachers adds a PDF of every reading test with answers: ${ULTIMA_PLANS.map(
    (p) => `${p.price} for ${p.label}`,
  ).join(", ")}.`,
  alternates: { canonical: "/premium" },
};

/**
 * What Premium is, what it costs and how to get it (redesigned 2026-11-24 after
 * ieltsx.com/pricing: period switch, Free / Premium / Ultima cards, ways to pay,
 * comparison, FAQ). Public: a visitor reads the prices before being asked for an
 * account. Pressing a paid plan opens the payment chooser; a guest signs in
 * first and returns with ?buy=<plan>&months=<n>, which reopens it.
 *
 * Prices are the owner's constants (lib/site.ts); counts are read at render time.
 * Real prices only: no countdowns or "was" prices (owner). Speaking is NOT sold
 * here (owner, 2026-11-10).
 *
 * Headline (owner, 2026-12-01): "We don't sell predictions". Other IELTS sites
 * sell "predicted" questions; nobody can honestly know the paper, so the page
 * says so and offers the two things we can promise instead: easy access to the
 * library and the real exam screen. Never name a competitor here.
 */
const EYEBROW = "text-xs font-semibold uppercase tracking-[0.14em] text-primary";

/** The struck-through word in the headline: the text stays readable under a hand-drawn line. */
function Struck({ children }: { children: React.ReactNode }) {
  return (
    <span className="relative inline-block whitespace-nowrap text-muted">
      {children}
      <svg
        viewBox="0 0 300 24"
        preserveAspectRatio="none"
        aria-hidden
        className="pointer-events-none absolute left-[-3%] top-[52%] h-[0.4em] w-[106%] -translate-y-1/2 overflow-visible text-primary"
      >
        <path
          d="M4 15 C 70 7, 130 16, 190 10 S 270 7, 296 11"
          pathLength={1}
          fill="none"
          stroke="currentColor"
          strokeWidth={6}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          className="strike-draw"
        />
      </svg>
    </span>
  );
}

export default async function PremiumPage({
  searchParams,
}: {
  searchParams: Promise<{ buy?: string; months?: string }>;
}) {
  const profile = await getProfile();
  const supabase = await createClient();
  const sp = await searchParams;

  // Named columns only: `tests` has column-level grants (0034).
  const { data } = await supabase.from("tests").select("skill").eq("tier", "premium").eq("track", "regular");
  const premiumTests = (data ?? []).length;

  // The library's real size (cached 1 h, null on failure: the receipt then
  // drops the counts and the shelf strip hides).
  const stats = await getSiteStats();
  const libraryTests = stats ? stats.reading + stats.listening : 0;

  const active = !!profile && isPremiumActive(profile);
  const isAdmin = profile?.role === "admin";
  const ultimaEnds = profile ? await ultimaUntil(profile.id) : null;
  const ultimaActive = isPremiumActive({ premium_until: ultimaEnds });
  // Online payment (0073): only providers whose keys are set on this host.
  const providers = enabledProviders();
  const inGroup = profile ? !!(await groupOf(profile.id)) : false;
  const online = providers.length > 0;
  const methods = providers.map((p) => p === "payme" ? "Payme" : "Click").join(" or ");
  const monthPlan = PREMIUM_PLANS.find((p) => p.months === 1) ?? PREMIUM_PLANS[0];
  const quarterPlan = PREMIUM_PLANS.find((p) => p.months === 3) ?? PREMIUM_PLANS[PREMIUM_PLANS.length - 1];
  const friendsQuarter = FRIENDS_PLANS.find((p) => p.months === 3) ?? FRIENDS_PLANS[FRIENDS_PLANS.length - 1];

  const buyPlan: "premium" | "ultima" | "friends" | null =
    sp.buy === "premium" || sp.buy === "ultima" || sp.buy === "friends" ? sp.buy : null;
  const buyMonths = Number(sp.months);
  const initialBuy = buyPlan
    ? { plan: buyPlan, months: PREMIUM_PLANS.some((p) => p.months === buyMonths) ? buyMonths : 1 }
    : null;

  return (
    <div className="mx-auto max-w-5xl space-y-12 py-4">
      <header className="pt-4 text-center sm:pt-8">
        <p className={EYEBROW}>Premium</p>
        <h1 className="mx-auto mt-4 max-w-4xl text-balance text-[2.5rem] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-6xl">
          <span className="sr-only">We don&rsquo;t sell predictions.</span>
          <span aria-hidden>
            We don&rsquo;t sell <Struck>predictions</Struck>.
          </span>
        </h1>
        <p className="mt-3 text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">Nobody honestly can.</p>
        <p className="mt-4 text-lg font-semibold tabular-nums sm:text-xl">
          <a href="#prices" className="underline-offset-4 hover:underline">
            {monthPlan.price} for a month, {quarterPlan.price} for three.
          </a>
        </p>
        <p className="mx-auto mt-5 max-w-2xl text-balance text-muted sm:text-lg">
          Nobody knows what will be on your exam: not us, and not anyone selling &ldquo;leaked&rdquo; or
          &ldquo;predicted&rdquo; questions. What we can give you is easy access to more real IELTS-format
          practice than you can finish, on the same screen you&rsquo;ll see on test day.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {active && profile?.premium_until && (
            <p className="inline-flex items-center gap-2 rounded-full border border-premium/30 bg-premium/5 px-4 py-1.5 text-sm font-medium">
              <Crown className="h-4 w-4 text-premium" />
              You have Premium until {new Date(profile.premium_until).toISOString().slice(0, 10)}
            </p>
          )}
          {ultimaActive && ultimaEnds && (
            <p className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/5 px-4 py-1.5 text-sm font-medium">
              <FileDown className="h-4 w-4 text-primary" />
              You have Ultima until {new Date(ultimaEnds).toISOString().slice(0, 10)}
            </p>
          )}
        </div>
      </header>

      {/* What we offer instead of predictions: the two promises (owner, 2026-12-01). */}
      <section aria-labelledby="instead" className="border-y border-border py-10 sm:py-12">
        <h2 id="instead" className={`${EYEBROW} text-center`}>
          What we offer instead
        </h2>
        <div className="mt-8 grid grid-cols-1 gap-12 lg:grid-cols-2 lg:gap-0 lg:divide-x lg:divide-border">
          <div className="min-w-0 lg:pr-10">
            <Offer n={1} title="Easy access to everything">
              More real IELTS-format practice than you can finish. Open any test, any time, as often as you
              like, and new tests arrive every week.
              {premiumTests > 0 && (
                <>
                  {" "}
                  Premium unlocks all <strong className="font-semibold text-foreground">{premiumTests}</strong>{" "}
                  premium tests.
                </>
              )}
            </Offer>
            <div className="mt-6">
              <HonestReceipt stats={stats} premiumTests={premiumTests} />
            </div>
          </div>
          <div className="min-w-0 lg:pl-10">
            <Offer n={2} title="The real exam screen">
              Every test runs on the same computer-delivered screen as the real exam: the timer, highlighting
              and notes, the question navigator. Practise on it enough, and on test day nothing is new.
            </Offer>
            {/* The real player capture, whole (owner, 2026-12-01: the drawn demo looked
                strange; the site's own screenshots are better). Both themes, lazy. */}
            <figure className="mt-6">
              <Detail
                name="player"
                alt="The exam player: timer in the top bar, the passage with a highlighted phrase and its Note and Highlight menu, the questions, and the question navigator."
                x={0}
                y={0}
                zoom={1}
                ratio={2160 / 1350}
                frameWidth={460}
              />
              <figcaption className="mt-3 text-center text-sm text-muted">
                The real screen: timer, highlight and notes, question navigator.
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      <div id="prices" className="scroll-mt-24 space-y-6">
        <h2 className="text-center text-2xl font-bold sm:text-3xl">How long do you want access?</h2>
        <PricingCards
          signedIn={!!profile}
          email={profile?.email ?? null}
          isAdmin={isAdmin}
          premiumActive={active}
          ultimaActive={ultimaActive}
          inGroup={inGroup}
          premiumTests={premiumTests}
          providers={providers}
          initialBuy={initialBuy}
          libraryTests={libraryTests}
        />
      </div>

      {/* Ways to pay */}
      <section aria-labelledby="ways-to-pay" className="rounded-3xl border border-border bg-surface-2/60 p-6 sm:p-8">
        <p className="text-center text-xs font-semibold uppercase tracking-widest text-muted">Accepted payments</p>
        <h2 id="ways-to-pay" className="mt-1 text-center text-2xl font-bold">
          {online ? "Ways to pay" : "How to pay"}
        </h2>
        {/* Online payment shows only when Payme/Click are switched on (owner, 2026-11-27:
            the contract is months away, so students see the Telegram way only). */}
        <div className={`mt-6 grid gap-4 ${online ? "md:grid-cols-2" : "mx-auto max-w-xl"}`}>
          {online && (
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-premium/10 text-premium">
                <CreditCard className="h-5 w-5" />
              </span>
              <div>
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  Pay online
                </p>
                <p className="mt-0.5 text-sm text-muted">
                  Pay through {methods}. Premium switches on the moment you pay.
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {providers.map((provider) => <PaymentLogo key={provider} provider={provider} height={18} />)}
            </div>
          </div>
          )}
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#229ED9]/10 text-[#229ED9]">
                <Send className="h-5 w-5" />
              </span>
              <div>
                <p className="font-semibold">Pay through Telegram</p>
                <p className="mt-0.5 text-sm text-muted">
                  Message our admin{" "}
                  <a href={PREMIUM_TELEGRAM_URL} target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">
                    {PREMIUM_TELEGRAM_HANDLE}
                  </a>
                  . We send the payment details and switch your plan on as soon as you pay.
                </p>
              </div>
            </div>
          </div>
        </div>
        <p className="mt-5 text-center text-xs text-muted">
          Every plan is one payment for a fixed period. Nothing renews or charges you again.
        </p>
      </section>

      {/* Compare plans */}
      <section aria-labelledby="compare">
        <h2 id="compare" className="text-center text-2xl font-bold">
          Compare plans
        </h2>
        <div className="mt-6 overflow-x-auto rounded-2xl border border-border bg-surface shadow-soft">
          {/* No min-width: on a phone it hid the three plan columns off the right
              edge, so the table read as a list of features with nothing to compare. */}
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-2/60 text-left">
                <th className="px-3 py-3 font-medium text-muted sm:px-4">Features</th>
                <th className="px-1.5 py-3 text-center font-semibold sm:px-4">Free</th>
                <th className="bg-premium/5 px-1.5 py-3 text-center font-semibold text-premium sm:px-4">Premium</th>
                <th className="px-1.5 py-3 text-center font-semibold text-primary sm:px-4">Ultima</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              <Row label="Free reading and listening tests" free={<Yes />} premium={<Yes />} />
              <Row label="Band score, answer review, rating, streak" free={<Yes />} premium={<Yes />} />
              <Row label="Writing practice" free={<Yes />} premium={<Yes />} />
              <Row label="Premium tests" free="Free tests only" premium={premiumTests > 0 ? `All ${premiumTests}` : "All"} />
              <Row label="Mock exam place" free="On request" premium="Instant" />
              <Row label="AI writing checks each month" free="—" premium="10" ultima="20" />
              <Row label="PDF of every reading test with answers" free="—" premium="—" ultima={<Yes />} />
              <Row label="Gold Premium badge" free="—" premium={<Yes />} />
              <Row
                label={
                  <Link href="/premium/friends" className="font-medium text-primary hover:underline">
                    Share Premium with 3 friends, {perPerson(friendsQuarter)} each
                  </Link>
                }
                free="—"
                premium="—"
                ultima="—"
              />
            </tbody>
          </table>
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq" className="mx-auto max-w-3xl">
        <h2 id="faq" className="text-center text-2xl font-bold">
          Frequently asked questions
        </h2>
        <div className="mt-6 space-y-2">
          <Faq q="Do you have predictions for my exam?">
            No, and we would be lying if we said we did. IELTS papers are not published before the exam, so
            &ldquo;predicted&rdquo; questions are guesses. What actually helps is a lot of real-format practice on
            the exam screen, and that is what Premium gives you.
          </Faq>
          <Faq q="Is this a subscription?">
            No. You pay once for 1 or 3 months. When the period ends, Premium simply stops; nothing renews and
            nobody charges your card again.
          </Faq>
          <Faq q="How do I pay?">
            Press &ldquo;Get Premium&rdquo;, choose the period and how to pay. For Friends, open &ldquo;See how it
            works&rdquo; and pay from the guide.{" "}
            {online
              ? `With ${methods}, the plan switches on the moment the payment goes through.`
              : "Message our admin on Telegram: we send the payment details and switch your plan on as soon as you pay."}
          </Faq>
          <Faq q="I already have Premium. What happens if I buy more?">
            The new period is added on top of the time you have left, so you never lose days.
          </Faq>
          <Faq q="Can I try before buying?">
            Yes. Free reading and listening tests are open to every account, with a band score and a full
            answer review. Premium is what opens the rest of the library.
          </Faq>
          <Faq q="Is this the real IELTS exam?">
            No. It is a practice platform with the same computer-delivered exam screen, so test day feels
            familiar. It is not affiliated with IDP, the British Council or Cambridge, and the band you get here
            is an estimate.
          </Faq>
          <Faq q="What happens when my Premium ends?">
            Your account, results, streak and rating stay. You keep the free tests; only the full library closes
            until you renew.
          </Faq>
          <Faq q="How does Friends work?">
            One person buys Friends ({FRIENDS_PLANS.map((p) => `${formatUzs(p.priceUzs)} for ${p.label}`).join(" or ")}) and
            gets an invite link. Up to {FRIENDS_SEATS - 1} friends open the link, sign in, and get Premium until the
            same date. Everyone keeps their own account, results and rating. Buying again extends the whole group.{" "}
            <Link href="/premium/friends" className="font-medium text-primary hover:underline">
              See the full guide
            </Link>
          </Faq>
          <Faq q="What is Ultima?">
            Ultima is for teachers. It includes Premium for the same period, plus a PDF of every reading test with
            its answers sent to your Telegram, ready to print for class, and 20 AI writing checks a month.
          </Faq>
        </div>
      </section>

      {/* Closing line: back to the prices, never a direct Telegram link (Premium prompts stay on /premium). */}
      <section aria-label="Get Premium" className="border-t border-border pt-10 text-center">
        <p className="text-balance text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">
          The library, <span className="text-primary">and the exam screen.</span>
        </p>
        <p className="mt-2 text-muted">That&rsquo;s the whole offer, and it&rsquo;s enough.</p>
        <a
          href="#prices"
          className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-premium-gradient px-6 py-3 font-semibold text-white shadow-sm hover:opacity-95"
        >
          {active ? "Back to the plans" : "Get Premium"} <ArrowUp className="h-4 w-4" />
        </a>
      </section>
    </div>
  );
}

/** One of the two promises: a large terracotta numeral beside its title, like the landing page's steps. */
function Offer({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-4">
      <span aria-hidden className="font-display text-5xl font-semibold leading-none tabular-nums text-primary">
        {n}
      </span>
      <div>
        <h3 className="text-2xl font-semibold tracking-[-0.02em]">{title}</h3>
        <p className="mt-2 text-muted">{children}</p>
      </div>
    </div>
  );
}

function Row({
  label,
  free,
  premium,
  ultima,
}: {
  label: React.ReactNode;
  free: React.ReactNode;
  premium: React.ReactNode;
  /** Ultima includes Premium, so its cell defaults to the Premium one. */
  ultima?: React.ReactNode;
}) {
  return (
    <tr>
      <th scope="row" className="px-3 py-3 text-left font-normal sm:px-4">
        {label}
      </th>
      <td className="px-1.5 py-3 text-center text-muted sm:px-4">{free}</td>
      <td className="bg-premium/5 px-1.5 py-3 text-center font-medium sm:px-4">{premium}</td>
      <td className="px-1.5 py-3 text-center font-medium sm:px-4">{ultima ?? premium}</td>
    </tr>
  );
}

function Yes() {
  return (
    <>
      <Check className="mx-auto h-4 w-4 text-success" aria-hidden />
      <span className="sr-only">Yes</span>
    </>
  );
}

function Faq({ q, children }: { q: string; children: React.ReactNode }) {
  return (
    <details className="group rounded-xl border border-border bg-surface px-5 py-4 shadow-soft">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
        {q}
        <ChevronDown className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
      </summary>
      <p className="mt-3 text-sm text-muted">{children}</p>
    </details>
  );
}
