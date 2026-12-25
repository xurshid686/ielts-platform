import { readingPilot } from "@/lib/ielts/reading-pilot";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireProfile } from "@/lib/auth";
import { isPremiumActive, TRIAL_DAYS } from "@/lib/premium";
import { hasActiveTrial, trialEligible } from "@/lib/passes";
import { asAnswerKey, asAnswers, isAnswerCorrect } from "@/lib/ielts/grade";
import { computeTypeStats, weakestType, type ResultLite } from "@/lib/analytics";
import { lockedForWeakType, recommendForWeakType } from "@/lib/recommend";
import { ReviewView, type ReviewRow } from "@/components/review/review-view";
import { TelegramDailyCard } from "@/components/premium/telegram-daily-card";
import type { Result, Test } from "@/types/database";
import { rows as asRows } from "@/types/database";

export default async function ReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const viewer = await requireProfile();
  const supabase = await createClient();

  // RLS restricts results to the owner (or admin), so no manual user filter needed.
  const { data: resultRow } = await supabase
    .from("results")
    .select("*")
    .eq("id", id)
    .single();

  if (!resultRow) notFound();
  const result = resultRow as Result;

  // If an admin is viewing another student's attempt (allowed by RLS), name the
  // student. There is no per-student attempts list any more, so no back link.
  let subjectName: string | undefined;
  const backHref: string | undefined = undefined;
  const backLabel: string | undefined = undefined;
  if (result.user_id !== viewer.id) {
    const { data: subjRow } = await supabase
      .from("profiles")
      .select("name, email")
      .eq("id", result.user_id)
      .single();
    const subj = subjRow as { name: string | null; email: string | null } | null;
    subjectName = subj?.name || subj?.email || "Student";
  }

  let title = "Test review";
  let answerKey = null as ReturnType<typeof asAnswerKey>;
  if (result.test_id) {
    // The key is read with the SERVICE-ROLE client: `answer_key` is revoked
    // from the `authenticated` role (migration 0034). It is safe here because
    // this page only ever renders the key for questions the student has already
    // submitted, and RLS above has already proven they own this result.
    const { data: testRow } = await createAdminClient()
      .from("tests")
      .select("title, answer_key")
      .eq("id", result.test_id)
      .single();
    const t = testRow as Pick<Test, "title" | "answer_key"> | null;
    if (t?.title) title = t.title;
    answerKey = asAnswerKey(t?.answer_key);
  }

  const answers = asAnswers(result.answers);

  // "What next": the next test in this skill the student hasn't attempted, and
  // how much of the library is still behind the paywall. Only computed for the
  // student's own attempt — an admin reviewing someone else sees neither.
  const isOwnAttempt = result.user_id === viewer.id;
  const member = viewer.role === "admin" || isPremiumActive(viewer);
  // The 3-day trial opens the library like a membership does (tests only), and
  // a student who has never had either is offered it here, at the moment of
  // their result (0069, owner 2026-11-23).
  const [trialOn, offerTrial] =
    isOwnAttempt && !member
      ? await Promise.all([hasActiveTrial(viewer.id), trialEligible(viewer)])
      : [false, false];
  const hasPremium = member || trialOn;
  let nextTest: { id: string; title: string; kind: "single" | "full" } | null = null;
  let lockedCount = 0;
  // The question type this student is weakest at in this skill, and whether
  // the next test was chosen because it trains that type (lib/recommend.ts).
  let focus: { type: string; accuracy: number; nextTrainsIt: boolean } | null = null;
  // One specific Premium paper for that type, named in the Premium prompt.
  let lockedTest: { title: string } | null = null;

  if (isOwnAttempt) {
    const [{ data: catalogue }, { data: mine }] = await Promise.all([
      supabase
        .from("tests")
        .select("id, title, kind, tier, track, question_types, difficulty, created_at")
        .eq("skill", result.skill)
        .order("created_at", { ascending: false }),
      supabase
        .from("results")
        .select("test_id, skill, raw, total")
        .eq("user_id", viewer.id)
        .eq("skill", result.skill),
    ]);

    type Row = {
      id: string;
      title: string;
      kind: "single" | "full";
      tier: string;
      track: string | null;
      question_types: string[] | null;
      difficulty: number | null;
    };
    const rowsAll = asRows<Row>(catalogue).filter(
      (t) => (t.track ?? "regular") === "regular",
    );
    const myResults = asRows<ResultLite>(mine);
    // This paper counts as attempted even if the row above is somehow missing.
    const attempted = new Set<string | null>([...myResults.map((r) => r.test_id), result.test_id]);

    lockedCount = hasPremium ? 0 : rowsAll.filter((t) => t.tier === "premium").length;

    // Weakest question type across everything they have sat in this skill,
    // this attempt included. Null until at least one tagged test is scored.
    const weak = weakestType(computeTypeStats(myResults, rowsAll, result.skill));
    const options = {
      attempted,
      weakType: weak?.type ?? null,
      canOpenPremium: hasPremium,
      rating: viewer.rating ?? 1000,
      limit: 1,
    };
    const forWeakType = weak ? recommendForWeakType(rowsAll, options)[0] : undefined;
    // No type signal, or nothing left that trains it: the newest paper they
    // have not attempted, which is what this block always offered.
    const candidate =
      forWeakType ??
      rowsAll.find((t) => (t.tier !== "premium" || hasPremium) && !attempted.has(t.id));
    if (candidate) {
      nextTest = { id: candidate.id, title: candidate.title, kind: candidate.kind };
    }
    if (weak) focus = { type: weak.type, accuracy: weak.accuracy, nextTrainsIt: !!forWeakType };

    const locked = lockedForWeakType(rowsAll, options);
    if (locked) lockedTest = { title: locked.title };
  }

  // Build the per-question rows. We can only show a true correct/incorrect
  // breakdown when both the answer key and the saved answers exist.
  let rows: ReviewRow[] = [];
  let note: string | undefined;

  if (!answerKey) {
    note =
      "This test has no stored answer key, so a question-by-question breakdown isn't available. Your overall score is shown above.";
  } else if (!answers) {
    note =
      "Answers weren't recorded for this attempt (it predates answer-saving, or was entered manually). Retake the test to get a full breakdown next time.";
  } else {
    // `results.skill` is the wider Skill union; only the two auto-graded ones
    // reach this branch (the others have no answer key).
    const markingSkill = result.skill === "listening" ? "listening" : "reading";
    // isAnswerCorrect is the SAME matcher gradeAnswers uses to compute the
    // score, skill and all. Re-implementing it here as a bare
    // `accepted.includes(given)` dropped the listening space-insensitive rule,
    // so this breakdown could mark an answer wrong that the band was awarded for.
    rows = Object.keys(answerKey)
      .sort((a, b) => Number(a) - Number(b))
      .map((q) => {
        const yours = answers[q] ?? null;
        const status: ReviewRow["status"] = !yours?.trim()
          ? "blank"
          : isAnswerCorrect(answerKey![q], yours, markingSkill)
            ? "correct"
            : "incorrect";
        return { q, yours, accepted: answerKey![q], status };
      });
  }

  return (
    <ReviewView
      passagePilot={readingPilot(result.test_id) && result.total !== 40}
      title={title}
      skill={result.skill}
      band={result.band != null ? Number(result.band) : null}
      raw={result.raw}
      total={result.total}
      submittedAt={result.submitted_at}
      rows={rows}
      note={note}
      subjectName={subjectName}
      backHref={backHref}
      backLabel={backLabel}
      nextTest={nextTest}
      showUpgrade={isOwnAttempt && !hasPremium}
      trialDays={offerTrial ? TRIAL_DAYS : null}
      telegramCard={isOwnAttempt ? <TelegramDailyCard userId={viewer.id} /> : null}
      lockedCount={lockedCount}
      focus={focus}
      lockedTest={lockedTest}
    />
  );
}
