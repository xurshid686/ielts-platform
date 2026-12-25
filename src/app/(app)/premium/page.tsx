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
} from "@/lib/site";
import { groupOf } from "@/lib/friends";
import { ultimaUntil } from "@/lib/ultima";
import { enabledProviders } from "@/lib/payments/config";
import { PaymentLogo } from "@/components/premium/payment-logos";
import { PricingCards } from "@/components/premium/pricing-cards";
import { createClient } from "@/lib/supabase/server";
import { getSiteStats } from "@/lib/site-stats";
import { Detail } from "@/components/landing/detail";

export const metadata = {
  title: "Premium",
  description: `Compare IELTS practice plans for students, teachers and groups. Premium includes all Reading and Listening tests, instant mock entry and 10 AI writing checks per month. ${PREMIUM_PLANS.map(
    (p) => `${formatUzs(p.priceUzs)} for ${p.label}`,
  ).join(", ")}. Ultima for teachers adds a PDF of every reading test with answers: ${ULTIMA_PLANS.map(
    (p) => `${p.price} for ${p.label}`,
  ).join(", ")}.`,
  alternates: { canonical: "/premium" },
};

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

  // Hide library totals when the cached count is unavailable.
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

  const buyPlan: "premium" | "ultima" | "friends" | null =
    sp.buy === "premium" || sp.buy === "ultima" || sp.buy === "friends" ? sp.buy : null;
  const buyMonths = Number(sp.months);
  const initialBuy = buyPlan
    ? { plan: buyPlan, months: PREMIUM_PLANS.some((p) => p.months === buyMonths) ? buyMonths : 1 }
    : null;

  return (
    <div className="study-prices mx-auto max-w-5xl space-y-10 pb-12">
      {((active && profile?.premium_until) || (ultimaActive && ultimaEnds)) && <div className="flex flex-wrap gap-2">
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
      </div>}
      <div id="prices" className="scroll-mt-24 space-y-5">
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
      <section aria-labelledby="ways-to-pay" className="scroll-mt-24 rounded-xl border border-border bg-surface p-5 sm:p-7">
        <h2 id="ways-to-pay" className="text-2xl font-semibold">Payment and activation</h2>
        <p className="mt-2 text-sm text-muted">Choose a plan and sign in to confirm your account. You’ll see the total before you pay.</p>
        <div className="mt-5 space-y-3">
          {online && (
            <div className="flex items-start gap-3">
              <CreditCard className="mt-0.5 size-5 shrink-0 text-primary" />
              <div>
                <p className="font-semibold">Pay with {methods}</p>
                <p className="text-sm text-muted">Your plan activates when payment is confirmed.</p>
                <div className="mt-2 flex flex-wrap gap-3">
                  {providers.map(provider => <PaymentLogo key={provider} provider={provider} height={18} />)}
                </div>
              </div>
            </div>
          )}
          <div className="flex items-start gap-3">
            <Send className="mt-0.5 size-5 shrink-0 text-primary" />
            <div className="min-w-0">
              <p className="font-semibold">Pay through Telegram</p>
              <p className="text-sm leading-relaxed text-muted">Send the prepared message to{" "}
                <a href={PREMIUM_TELEGRAM_URL} target="_blank" rel="noreferrer" className="break-all font-semibold text-primary underline">{PREMIUM_TELEGRAM_HANDLE}</a>.
                Our admin will send payment details and activate your plan after confirming payment.
              </p>
            </div>
          </div>
        </div>
        <details lang="uz" className="mt-5 border-t border-border pt-4 text-sm">
          <summary className="cursor-pointer font-semibold text-primary">To‘lov va tarifni faollashtirish</summary>
          <ol className="mt-3 list-decimal space-y-2 pl-5 leading-relaxed">
            <li>Tarif va muddatni tanlang. Hisobingizga kirmagan bo‘lsangiz, avval tizimga kiring.</li>
            {online && <li>Onlayn to‘lov tasdiqlangach, tarifingiz avtomatik faollashadi.</li>}
            <li>Telegram orqali to‘lash uchun tayyor xabarni <b className="break-all">{PREMIUM_TELEGRAM_HANDLE}</b> manziliga yuboring. Administrator to‘lov ma’lumotlarini jo‘natadi va to‘lovni tasdiqlagach, tarifingizni faollashtiradi.</li>
            <li>To‘lov bir martalik. Tarif avtomatik uzaytirilmaydi.</li>
          </ol>
        </details>
      </section>
      <section aria-labelledby="compare">
        <h2 id="compare" className="scroll-mt-24 text-center text-2xl font-bold">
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
                <th className="bg-primary/5 px-1.5 py-3 text-center font-semibold text-primary sm:px-4">Premium</th>
                <th className="px-1.5 py-3 text-center font-semibold text-primary sm:px-4">Ultima</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              <Row label="Free reading and listening tests" free={<Yes />} premium={<Yes />} />
              <Row label="Band score, answer review, rating, streak" free={<Yes />} premium={<Yes />} />
              <Row label="Writing practice" free={<Yes />} premium={<Yes />} />
              <Row label="Premium tests" free="—" premium={premiumTests > 0 ? `All ${premiumTests}` : "All"} />
              <Row label="Mock exam place" free="On request" premium="Instant" />
              <Row label="AI writing checks each month" free="—" premium="10" ultima="20" />
              <Row label="PDF of every reading test with answers" free="—" premium="—" ultima={<Yes />} />
              <Row label="Gold Premium badge" free="—" premium={<Yes />} />
            </tbody>
          </table>
        </div>
      </section>
      <section className="grid items-center gap-6 border-y border-border py-8 md:grid-cols-2">
        <div>
          <h2 className="text-2xl font-semibold">See the practice screen</h2>
          <p className="mt-3 leading-relaxed text-muted">Read the passage and answer questions side by side. Highlight key phrases, take notes and use the timer to practise under exam conditions.</p>
          <Link href="/reading" className="mt-4 inline-flex min-h-11 items-center font-semibold text-primary hover:underline">Try a free Reading test →</Link>
        </div>
        <Detail name="player" alt="Reading practice with a highlighted passage, timer and question navigator" x={0} y={0} zoom={1} ratio={2160 / 1350} frameWidth={460} />
      </section>
      {process.env.APPROVED_STUDENT_QUOTE?.trim() && process.env.APPROVED_STUDENT_ATTRIBUTION?.trim() && (
        <figure className="mx-auto max-w-2xl text-center">
          <blockquote className="text-xl leading-relaxed">“{process.env.APPROVED_STUDENT_QUOTE.trim()}”</blockquote>
          <figcaption className="mt-3 text-sm text-muted">{process.env.APPROVED_STUDENT_ATTRIBUTION.trim()}</figcaption>
        </figure>
      )}
      <section aria-labelledby="faq" className="mx-auto max-w-3xl">
        <h2 id="faq" className="text-center text-2xl font-bold">
          Frequently asked questions
        </h2>
        <div className="mt-6 space-y-2">

          <Faq q="Is this a subscription?">
            You pay once for the period you select. When it ends, you return to Free. There is no automatic renewal.
          </Faq>
          <Faq q="How do I pay?">
            Choose a period, select your plan and sign in. <a href="#ways-to-pay" className="text-primary underline">See payment instructions</a>.
          </Faq>
          <Faq q="I already have Premium. What happens if I buy more?">
            The new period is added on top of the time you have left, so you never lose days.
          </Faq>
          <Faq q="Can I try before buying?">
            Yes. Free reading and listening tests are open to every account, with a band score and a full
            answer review. Premium is what opens the rest of the library.
          </Faq>
          <Faq q="Can you predict my exam questions?">
            No. IELTS papers are confidential. The library helps you practise question types and timing.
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

      <div className="text-center">
        <a href="#prices" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-6 font-semibold text-primary-foreground">Back to plans <ArrowUp className="size-4" /></a>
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
