import Link from "next/link";
import { ArrowRight, Check, Clock, Gift, Crown, BookOpen } from "lucide-react";
import { testPath } from "@/lib/tests/ref";
import type { TypeStat } from "@/lib/analytics";

export type TodayTest = {
  id: string;
  slug: string | null;
  title: string;
  kind: "single" | "full";
  passage: number | null;
};

type Props = {
  latestId?: string;
  /** YYYY-MM-DD in the student's zone. */
  day: string;
  first: boolean;
  pick: { test: TodayTest; kind: "free" | "pass" | "open"; weak: TypeStat | null } | null;
  /** Bands of what they finished today (newest first); empty = not done yet. */
  doneBands: (number | null)[];
  /** The live streak (0 = none), for the done-state line. */
  streak: number;
  /** The third zone of the hero (the bands panel): right of the test on lg, below it on phones. */
  aside?: React.ReactNode;
  passesLeft: number | null;
};

function paperLine(t: TodayTest): string {
  if (t.kind === "full") return "Full reading test · 3 passages · 60 min";
  return `${t.passage ? `Reading passage ${t.passage}` : "Reading passage"} · 20 min`;
}

function KindChip({ kind, passesLeft }: { kind: "free" | "pass" | "open"; passesLeft: number | null }) {
  if (kind === "free") return <span className="rounded-full bg-success/12 px-2.5 py-0.5 text-xs font-semibold text-success">Free</span>;
  if (kind === "open")
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-premium/12 px-2.5 py-0.5 text-xs font-semibold text-premium">
        <Crown className="h-3 w-3" /> Premium
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-premium/12 px-2.5 py-0.5 text-xs font-semibold text-premium">
      <Gift className="h-3 w-3" /> Uses 1 of your {passesLeft ?? 3} free Premium tests
    </span>
  );
}

export function TodayCard({ latestId, day, first, pick, doneBands, passesLeft, streak, aside }: Props) {
  const done = doneBands.length > 0;
  const lastBand = doneBands[0] ?? null;

  return (
    <section
      aria-label="Today's test"
      data-today-card={done ? "done" : "todo"}
      className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(21rem,1fr)]"
    >
      <div className="flex min-w-0 flex-col justify-center rounded-2xl border border-border bg-surface p-5 sm:p-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4 text-sm font-semibold">
          <span className="inline-flex items-center gap-2">
            {done ? <Check className="size-5 text-success" /> : <BookOpen className="size-5 text-primary" />}
            {done ? "Practice complete" : pick ? "Reading" : "Practice"}
          </span>
          <time dateTime={day} className="font-normal text-muted">
            {new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", {weekday:"long",day:"numeric",month:"short",timeZone:"UTC"})}
          </time>
        </div>

        <div className="min-w-0 flex-1">
          {done ? (
            <>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-success">Done for today</p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                {lastBand != null ? `Band ${lastBand}` : "Test finished"}
                <span className="ml-2 align-middle text-base font-medium text-muted">
                  {doneBands.length > 1 ? `· ${doneBands.length} tests today` : ""}
                </span>
              </h2>
              <p className="mt-1.5 text-sm text-muted">
                {streak > 0 ? `${streak}-day streak, safe for today.` : "Nice work."}
              </p>
              {latestId && <Link className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground" href={`/review/${latestId}`}>Review my latest test <ArrowRight className="size-4" /></Link>}
              {pick && (
                <Link
                  href={testPath("reading", pick.test)}
                  className="group mt-4 flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-2/60 px-4 py-3 transition-colors hover:border-primary/40"
                >
                  <span className="min-w-0">
                    <span className="block text-xs font-medium text-muted">Next Reading test</span>
                    <span className="block truncate font-semibold">{pick.test.title}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                </Link>
              )}
            </>
          ) : pick ? (
            <>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                {first ? "Your first test" : "Today's test"}
              </p>
              <h2 className="mt-2 break-words text-balance text-2xl font-bold leading-tight tracking-tight sm:text-3xl">{pick.test.title}</h2>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" /> {paperLine(pick.test)}
                </span>
                <KindChip kind={pick.kind} passesLeft={passesLeft} />
              </div>
              <p className="mt-3 text-sm">
                {pick.weak ? (
                  <>
                    Focus on <strong>{pick.weak.type}</strong>
                    <span className="text-muted"> ({pick.weak.accuracy}% across tests with this type)</span>.
                  </>
                ) : first ? (
                  "Submit your answers to see your score and review each question."
                ) : (
                  "This test matches your current level. Your results help us choose the next one."
                )}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
                <Link
                  href={testPath("reading", pick.test)}
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground shadow-[var(--shadow-primary)] transition-all hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Start the test <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/reading" className="text-sm font-medium text-muted underline-offset-4 hover:text-foreground hover:underline">
                  Choose another
                </Link>
                {first && (
                  <Link href="/listening" className="text-sm font-medium text-muted underline-offset-4 hover:text-foreground hover:underline">
                    Start with Listening
                  </Link>
                )}
              </div>
            </>
          ) : (
            <>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Today</p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight">You&apos;ve done every test you can open</h2>
              <p className="mt-1.5 text-sm text-muted">New tests arrive every week. Meanwhile, try Listening or a Writing task.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/listening" className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">
                  <BookOpen className="h-4 w-4" /> Listening tests
                </Link>
                <Link href="/writing" className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold">
                  Writing practice
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
      {aside && (
        <div className="min-w-0 rounded-2xl border border-border bg-surface-2 p-5 sm:p-6">{aside}</div>
      )}
      </section>
  );
}
