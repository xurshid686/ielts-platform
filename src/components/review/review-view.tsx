import type React from "react";
import Link from "next/link";
import { TrialOffer } from "@/components/premium/trial-offer";
import { ArrowLeft, ArrowRight, Check, X, CircleSlash, FileQuestion, Crown } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PREMIUM_PLANS, formatUzs } from "@/lib/site";
import { rawToBand } from "@/lib/ielts/bandTable";
import { AnswerReview } from "./answer-review";

export type ReviewRow = {
  q: string;
  yours: string | null;
  accepted: string[];
  status: "correct" | "incorrect" | "blank";
};

export function ReviewView({
  passagePilot = false,
  title,
  skill,
  band,
  raw,
  total,
  submittedAt,
  rows,
  note,
  subjectName,
  backHref,
  backLabel,
  nextTest,
  showUpgrade = false,
  trialDays = null,
  telegramCard = null,
  lockedCount = 0,
  focus = null,
  lockedTest = null,
}: {
  passagePilot?: boolean;
  title: string;
  skill: string;
  band: number | null;
  raw: number | null;
  total: number | null;
  submittedAt: string;
  rows: ReviewRow[];
  note?: string;
  // When an admin reviews another student's attempt, name them and point the
  // back link at that student's attempts list instead of the skill page.
  subjectName?: string;
  backHref?: string;
  backLabel?: string;
  // "What next" block. Only shown to the student who sat the test — an admin
  // looking at someone else's attempt gets neither.
  nextTest?: { id: string; title: string; kind: "single" | "full" } | null;
  showUpgrade?: boolean;
  /** Offer the one-time free trial (days), or null. Own attempt only. */
  trialDays?: number | null;
  /** "Get a daily test on Telegram" — the student's own attempt only. */
  telegramCard?: React.ReactNode;
  lockedCount?: number;
  // The student's weakest question type in this skill. `nextTrainsIt` says the
  // "Keep going" paper was picked because it carries that type.
  focus?: { type: string; accuracy: number; nextTrainsIt: boolean } | null;
  // One specific Premium paper that trains that type, for the Premium card.
  lockedTest?: { title: string } | null;
}) {
  const goal = nextBand(skill, raw, total, band);
  const accuracy = raw != null && total ? Math.round((raw / total) * 100) : null;
  const correct = rows.filter((r) => r.status === "correct").length;
  const incorrect = rows.filter((r) => r.status === "incorrect").length;
  const blank = rows.filter((r) => r.status === "blank").length;

  const date = new Date(submittedAt).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <Link
          href={backHref ?? `/${skill}`}
          className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> {backLabel ?? `Back to ${skill}`}
        </Link>
        {subjectName ? (
          <p className="text-sm font-medium text-primary">{subjectName}’s attempt</p>
        ) : null}
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <p className="text-muted capitalize">
          {skill} review · {date}
        </p>
      </div>

      <div className={!subjectName && (showUpgrade || focus)
        ? "grid items-start gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(21rem,1fr)]"
        : ""}>
        <Card className="min-w-0 sm:p-7">
          <dl className="flex flex-wrap items-end gap-x-8 gap-y-4 tabular-nums">
            {!passagePilot && <div>
              <dt className="text-sm font-medium text-muted">Estimated band</dt>
              <dd className="mt-1 text-6xl font-bold tracking-tight">{band?.toFixed(1) ?? "—"}</dd>
            </div>}
            <div>
              <dt className="text-sm text-muted">{passagePilot ? "Passage score" : "Score"}</dt>
              <dd className="text-2xl font-semibold">{raw != null && total ? raw + "/" + total : "—"}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Accuracy</dt>
              <dd className="text-2xl font-semibold">{accuracy == null ? "—" : accuracy + "%"}</dd>
            </div>
          </dl>
          {goal && <p className="my-5 border-l-2 border-primary pl-3 text-sm">
            <strong>Band {goal.band.toFixed(1)}</strong> would take {goal.extra} more correct
            {goal.extra === 1 ? " answer" : " answers"} on this test.
          </p>}
          {!note && rows.length > 0 && <div className="mt-5 space-y-3">
            <div className="flex h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
              <div className="bg-success" style={{ width: `${100 * correct / rows.length}%` }} />
              <div className="bg-danger" style={{ width: `${100 * incorrect / rows.length}%` }} />
              <div className="bg-muted" style={{ width: `${100 * blank / rows.length}%` }} />
            </div>
            <div className="flex flex-wrap gap-3 text-sm">
              <Legend className="text-success" icon={<Check className="h-4 w-4" />} label={`${correct} correct`} />
              <Legend className="text-danger" icon={<X className="h-4 w-4" />} label={`${incorrect} wrong`} />
              <Legend
                className="text-muted"
                icon={<CircleSlash className="h-4 w-4" />}
                label={`${blank} blank`}
              />
            </div>
            <a href="#answers" className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline">
              Review answers ↓
            </a>
          </div>}
          {!subjectName && nextTest && (
            <Link href={"/" + skill + "/" + nextTest.id} className="mt-3 flex items-center justify-between gap-4 border-t border-border pt-4 hover:text-primary">
              <span className="min-w-0">
                <span className="block text-sm text-muted">{showUpgrade ? "Next free test" : "Next test"}{focus?.nextTrainsIt && " · " + focus.type}</span>
                <span className="break-words font-semibold">{nextTest.title}</span>
              </span>
              <ArrowRight className="size-5 shrink-0" />
            </Link>
          )}
        </Card>

        {!subjectName && (focus || showUpgrade) && (
          <aside className="min-w-0 rounded-xl border border-border bg-surface-2 p-5 sm:p-6">
            {focus && (
              <div className={showUpgrade ? "mb-4 border-b border-border pb-4" : ""}>
                <h2 className="text-lg font-semibold">Practise {focus.type}</h2>
                <p className="mt-1 text-sm text-muted">Your accuracy for this question type across your {skill} tests is {focus.accuracy}%.</p>
              </div>
            )}
            {showUpgrade && (trialDays != null ? (
              <TrialOffer days={trialDays} />
            ) : (
              <>
                <h2 className="flex items-center gap-2 text-lg font-semibold">
                  <Crown className="size-5 text-primary" /> Premium practice
                </h2>
                <p className="mt-2 text-sm leading-relaxed">
                  {lockedTest && focus ? <>Try <strong>{lockedTest.title}</strong> for more {focus.type} questions. </> : null}
                  {lockedCount > 0
                    ? <>Unlock {lockedCount} Premium {skill} {lockedCount === 1 ? "test" : "tests"}.</>
                    : "Get the full Reading and Listening library and instant mock exam entry."}
                </p>
                <dl className="my-4 space-y-2 text-sm">
                  {PREMIUM_PLANS.map(plan => (
                    <div key={plan.months} className="flex flex-wrap justify-between gap-1">
                      <dt>{plan.label}</dt>
                      <dd className="text-right font-semibold tabular-nums">{plan.price}
                        {plan.months > 1 && <span className="block text-xs font-normal text-muted">
                          {formatUzs(Math.round(plan.priceUzs / plan.months))} per month
                        </span>}
                      </dd>
                    </div>
                  ))}
                </dl>
                <Link href="/premium?from=review#prices" className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-primary px-4 font-semibold text-primary-foreground hover:brightness-95">
                  Compare Premium plans <ArrowRight className="size-4" />
                </Link>
                <p className="mt-2 text-center text-xs text-muted">One payment. No automatic renewal.</p>
              </>
            ))}
          </aside>
        )}
      </div>

      {note ? (
        <Card className="flex items-start gap-3 border-warning/30 bg-warning/5">
          <FileQuestion className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
          <p className="text-sm">{note}</p>
        </Card>
      ) : rows.length > 0 && <AnswerReview key={submittedAt} rows={rows} />}
      {!subjectName && telegramCard}
    </div>
  );
}

function nextBand(skill: string, raw: number | null, total: number | null, band: number | null) {
  if ((skill !== "reading" && skill !== "listening") || total !== 40 ||
    raw == null || !Number.isInteger(raw) || raw < 0 || raw > 40 ||
    band == null || rawToBand(skill, raw) !== band) return null;
  for (let score = raw + 1; score <= total; score++) {
    const next = rawToBand(skill, score);
    if (next > band) return { band: next, extra: score - raw };
  }
  return null;
}

function Legend({
  icon,
  label,
  className,
}: {
  icon: React.ReactNode;
  label: string;
  className: string;
}) {
  return (
    <span className={`inline-flex items-center gap-1.5 font-medium ${className}`}>
      {icon}
      {label}
    </span>
  );
}
