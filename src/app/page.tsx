import Link from "next/link";
import { BookOpen, Headphones, PenLine, Mic, ArrowRight } from "lucide-react";
import { CONTACT_TELEGRAM_URL, PREMIUM_PLANS, SITE_NAME, formatUzs } from "@/lib/site";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Logo } from "@/components/logo";
import { getSiteStats } from "@/lib/site-stats";
import { TryQuestion } from "@/components/landing/try-question";

const H2 =
  "text-balance text-3xl font-semibold leading-[1.12] tracking-[-0.02em] sm:text-[2.5rem]";

const FAQS: { q: string; a: string }[] = [
  {
    q: "Is it really free?",
    a: `Yes. You can create an account and practise Reading, Listening, Writing and Speaking for free. Premium adds the premium tests and instant mock exam entry, for ${PREMIUM_PLANS.map((p) => `${p.price} for ${p.label}`).join(" or ")}.`,
  },
  {
    q: "How is my band score calculated?",
    a: "Reading and Listening are graded automatically on the server against a hidden answer key the moment you submit, then converted to an IELTS band. Speaking is for practice: you answer real Part 1-3 questions and record yourself.",
  },
  {
    q: "Are the tests in the real exam format?",
    a: "Yes — passages, audio, timing and question types follow the computer-delivered IELTS format, so practising here feels like the real thing on test day.",
  },
  {
    q: "What is the rating and leaderboard?",
    a: "Every rated Reading test adjusts your rating with an Elo system — harder passages are worth more. You climb through eight tiers from Bronze to Legend and compete on global, weekly and monthly leaderboards.",
  },
  {
    q: "Do I need to install anything?",
    a: "No. It runs entirely in your browser on desktop or mobile. Just sign up and start your first test.",
  },
];

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Signed-in users skip the marketing page and go straight to their dashboard.
  if (user) redirect("/dashboard");

  // The library's real size, counted on the server (cached for an hour).
  // A figure of zero is left out: "0 tests" is worse than no figure.
  const stats = await getSiteStats();
  const feedback = process.env.APPROVED_STUDENT_QUOTE?.trim();
  const attribution = process.env.APPROVED_STUDENT_ATTRIBUTION?.trim();
  const skills = [
    { name: "Reading", Icon: BookOpen, href: "/reading", count: stats?.reading, detail: "Work through a passage and check each answer." },
    { name: "Listening", Icon: Headphones, href: "/listening", count: stats?.listening, detail: "Listen to all four parts and see your score." },
    { name: "Writing", Icon: PenLine, href: "/register?next=%2Fwriting", count: stats && stats.task1 + stats.task2, detail: "Write under exam conditions with a live word count." },
    { name: "Speaking", Icon: Mic, href: "/register?next=%2Fspeaking", count: null, detail: "Record your answers and listen back." },
  ];
  const monthly = PREMIUM_PLANS.find(p => p.months === 1);

  return (
    <div className="study-front min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
          <span className="flex items-center gap-2 font-bold sm:text-xl">
            <Logo size={30} priority />{SITE_NAME}
          </span>
          <nav className="hidden gap-8 font-medium lg:flex">
            <a href="#practice">Practice</a>
            <Link href="/register?next=%2Fmock">Mock exams</Link>
            <a href="#plans">Pricing</a>
          </nav>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link className="py-3 font-semibold" href="/login">Sign in</Link>
            <Button asChild className="hidden sm:inline-flex"><Link href="/register">Get started</Link></Button>
          </div>
        </div>
      </header>
      <main className="study-home mx-auto max-w-6xl px-5">
        <section className="grid items-center gap-10 py-10 lg:grid-cols-2 lg:gap-16 lg:py-16">
          <div>
            <p className="study-label">Computer-delivered IELTS</p>
            <h1>Get ready for IELTS.<br /><em className="text-primary">One test at a time.</em></h1>
            <p className="max-w-md text-lg leading-relaxed text-muted">
              Practise all four skills in exam format. Get instant Reading and Listening scores and see which questions you missed.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Button asChild size="lg"><Link href="/reading">Try free Reading <ArrowRight /></Link></Button>
              <a href="#plans" className="py-2 font-semibold underline underline-offset-4">Explore Premium</a>
            </div>
            <p className="mt-3 text-sm text-muted">Start without an account. Sign up to save your scores.</p>
          </div>
          <div className="study-paper"><TryQuestion /></div>
        </section>
        <section id="practice" className="scroll-mt-20 border-y border-border py-9">
          <h2 className={H2}>What would you like to practise?</h2>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {skills.map(({name, Icon, href, count, detail}) => (
              <Link key={name} href={href} className="rounded-xl border border-border bg-surface p-5 hover:border-primary">
                <div className="flex items-center gap-3"><Icon className="size-5 text-primary" />
                  <h3 className="text-xl font-bold">{name}</h3><ArrowRight className="ml-auto size-4" />
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted">{detail}</p>
                <p className="mt-3 text-sm font-semibold">{count ? count + (name === "Writing" ? " tasks" : " tests") : name === "Speaking" ? "Parts 1–3" : "Browse practice"}</p>
              </Link>
            ))}
          </div>
          <p className="mt-6">Ready for a timed sitting? <Link className="font-semibold text-primary underline" href="/register?next=%2Fmock">Take a teacher-marked mock exam</Link></p>
        </section>
        {(stats?.submissions || (feedback && attribution)) ? (
          <section aria-label="Practice on MockOnline" className="mx-auto max-w-2xl px-4 py-6 text-center">
            {!!stats?.submissions && (
              <p className="text-lg font-semibold">
                {stats.submissions.toLocaleString("en-US")} test submissions recorded on MockOnline
              </p>
            )}
            {feedback && attribution && (
              <figure className="mt-4">
                <blockquote className="text-lg leading-relaxed">“{feedback}”</blockquote>
                <figcaption className="mt-2 text-sm text-muted">{attribution}</figcaption>
              </figure>
            )}
          </section>
        ) : null}
        <section id="plans" className="my-12 grid scroll-mt-24 gap-8 rounded-xl bg-surface-2 p-6 sm:p-10 lg:grid-cols-2">
          <div>
            <h2 className={H2}>What does Premium add?</h2>
            <p className="mt-4 leading-relaxed">Move from selected free tests to the full Reading and Listening library. Get 10 AI writing checks each month and instant mock exam entry.</p>
              <details lang="uz" className="mt-2 text-sm">
                <summary className="cursor-pointer font-medium text-primary">Premium haqida o‘zbekcha</summary>
                <p className="mt-2 text-muted">
                  Barcha Reading va Listening testlarini ishlang, har oy 10 ta yozma
                  ishingizni sun’iy intellekt yordamida tekshirtiring va sinov imtihoniga
                  navbatsiz yoziling. To‘lov bir martalik. Obuna avtomatik uzaytirilmaydi.
                </p>
                <Link className="mt-2 inline-block font-medium text-primary underline" href="/premium">
                  Tariflarni ko‘rish
                </Link>
              </details>
          </div>
          <div className="rounded-lg border border-border bg-surface px-5 py-2">
            {PREMIUM_PLANS.map(plan => {
              const saving = monthly ? monthly.priceUzs * plan.months - plan.priceUzs : 0;
              return (
                <div key={plan.months} className="border-b border-border py-4">
                  <div className="flex flex-wrap justify-between gap-2 font-semibold">
                    <span>{plan.label}</span><span className="tabular-nums">{plan.price}</span>
                  </div>
                  {saving > 0 && <p className="mt-1 text-sm text-primary">{formatUzs(Math.round(plan.priceUzs / plan.months))} per month · Save {formatUzs(saving)} compared with monthly payments</p>}
                </div>
              );
            })}
            <Button asChild className="mt-5 w-full"><Link href="/premium#prices">Compare all plans <ArrowRight /></Link></Button>
            <p className="my-3 text-center text-sm text-muted">One payment. No automatic renewal.</p>
            <Link className="mb-3 block text-center text-sm underline" href="/premium#friends">Studying together? See the Friends plan</Link>
          </div>
        </section>
        <section className="pb-20 sm:pb-24">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className={H2}>
              Questions, answered
            </h2>
          </div>
          <div className="mx-auto mt-10 max-w-3xl divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
            {FAQS.map((f) => (
              <details key={f.q} className="group px-6 py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  {f.q}
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-90 group-open:text-primary" />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border/60">
        <div className="mx-auto max-w-6xl px-6 py-10">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-sm">
              <span className="flex items-center gap-2 text-base font-semibold text-foreground">
                <Logo size={24} /> {SITE_NAME}
              </span>
              <p className="mt-2 text-sm text-muted">
                Real exam-style practice with instant band scores and a competitive
                ranking that keeps you coming back.
              </p>
            </div>
            <nav className="flex flex-wrap gap-x-8 gap-y-3 text-sm">
              <Link href="/register" className="text-muted transition-colors hover:text-foreground">
                Get started
              </Link>
              <Link href="/login" className="text-muted transition-colors hover:text-foreground">
                Sign in
              </Link>
              <Link href="/reading" className="text-muted transition-colors hover:text-foreground">
                Reading
              </Link>
              <Link href="/listening" className="text-muted transition-colors hover:text-foreground">
                Listening
              </Link>
              <Link href="/register?next=%2Fwriting" className="text-muted transition-colors hover:text-foreground">
                Writing
              </Link>
              <Link href="/register?next=%2Fspeaking" className="text-muted transition-colors hover:text-foreground">
                Speaking
              </Link>
              <a
                href={CONTACT_TELEGRAM_URL}
                target="_blank"
                rel="noreferrer"
                className="text-muted transition-colors hover:text-foreground"
              >
                Contact us
              </a>
              <Link href="/premium" className="text-muted transition-colors hover:text-foreground">
                Premium
              </Link>
              <Link href="/privacy" className="text-muted transition-colors hover:text-foreground">
                Privacy
              </Link>
              <Link href="/terms" className="text-muted transition-colors hover:text-foreground">
                Terms
              </Link>
            </nav>
          </div>
          <div className="mt-8 border-t border-border/60 pt-6 text-center text-sm text-muted">
            © {new Date().getFullYear()} {SITE_NAME}. Practise daily, test confidently.
          </div>
        </div>
      </footer>
    </div>
  );
}
