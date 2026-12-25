import { readingPilot } from "@/lib/ielts/reading-pilot";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Crown, ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { PASSES_PER_WEEK, TRIAL_DAYS } from "@/lib/premium";
import { canOpenPremium, canOpenTrack } from "@/lib/tests/access";
import { passState, trialEligible } from "@/lib/passes";
import { LockedTestCard } from "@/components/premium/locked-test-card";
import { PREMIUM_PRICE_LINE } from "@/lib/site";
import { TestRunner } from "@/components/test-runner";
import { GuestTestLauncher } from "@/components/sections/guest-test-launcher";
import { testJsonLd, faqForTest, faqJsonLd, breadcrumbJsonLd } from "@/lib/seo";
import { loadTestSeoData, questionOrder } from "@/lib/seo/test-seo-data";
import { TestSeoContent } from "@/components/sections/test-seo-content";
import { RelatedTests } from "@/components/sections/related-tests";
import { refColumn, testPath } from "@/lib/tests/ref";
import { hasTestPdf, isUltima, teacherBotUsername } from "@/lib/ultima";
import type { Test } from "@/types/database";

export async function TestDetail({
  skill,
  id: ref,
}: {
  skill: "reading" | "listening";
  /** The URL segment: a slug (canonical) or a uuid (legacy). See lib/tests/ref. */
  id: string;
}) {
  // Public page: null for a logged-out visitor. They get the test's detail and
  // a sign-in prompt rather than a redirect, so a shared link is worth clicking.
  const profile = await getProfile();
  const supabase = await createClient();

  // Explicit column list — `select("*")` would ask for `answer_key`, which is
  // revoked from the `authenticated` role (migration 0034) precisely so the key
  // can never reach a page that renders for a student.
  const { data: test } = await supabase
    .from("tests")
    .select(
      "id, slug, title, subtitle, skill, kind, tier, question_types, times_done, difficulty, level, track, passage, total, created_by, created_at",
    )
    .eq(refColumn(ref), ref)
    .eq("skill", skill)
    .single();

  if (!test) notFound();
  const t = test as unknown as Test;

  // Track gate: a Pre-IELTS / Intro test is only openable by students of that
  // level, a Discipline paper only by a member of the challenge whose programme
  // it is published on (admins pass both). Guests only ever see regular-track
  // material — `viewer` gives them the default level and a null user id.
  //
  // THIS MUST BE `canOpenTrack`, NOT `canAccessTrack`. It called the latter
  // until 2026-09-05, which 404s every Discipline paper for the very students it
  // belongs to: no `profiles.level` is ever 'discipline'. `canOpenTrack` is the
  // same gate /api/test-html uses, so the page and the file agree.
  const viewer = profile ?? { role: "student", level: "regular", premium_until: null };

  // A mock paper is sat ONLY inside /mock/[id], never on this page — for
  // everyone, admins included. Here it would run the practice TestRunner, whose
  // saveResult() shows the band on submit and writes a `results` row the
  // student can read, both before the owner has released anything (0050).
  if (String(t.track) === "mock") notFound();

  const openable = await canOpenTrack({
    supabase,
    viewer,
    userId: profile?.id ?? null,
    track: t.track,
    testId: t.id,
  });
  if (!openable) notFound();

  // A signed-out visitor may TAKE a free test — proving the product beats any
  // amount of marketing copy. Their attempt is graded server-side but not
  // saved, and the result screen asks them to register. Premium stays gated.
  // A logged-out visitor now always lands on the described page first — free or
  // premium. For a free test it carries a "Start test" button that mounts the
  // runner in place, so guests keep their unauthenticated free attempt; for a
  // premium one it carries the sign-in links it always did.
  //
  // Returning TestRunner directly here used to mean a search engine saw 17
  // words and no <h1> on every free test page, because the runner is a
  // full-screen overlay around an entitlement-gated iframe.
  if (!profile) return <GuestTestGate skill={skill} test={t} />;

  // Premium tests open for a member, an admin, an active trial, or a weekly
  // free pass already spent on this test — one rule, shared with the API.
  const locked = t.tier === "premium" && !(await canOpenPremium(profile, profile.id, t.id));
  if (locked) {
    // Weekly passes apply to the main library only (claim_premium_pass checks).
    const passes = (t.track ?? "regular") === "regular" ? await passState(profile.id) : null;
    // The one-time trial is offered here too, where students actually meet the
    // paywall — no finished test needed (owner, 2026-11-24).
    const offerTrial = await trialEligible(profile, { requireResult: false });
    const format =
      t.kind === "full"
        ? "Full test"
        : skill === "reading"
          ? t.passage
            ? `Passage ${t.passage}`
            : "Single passage"
          : "Section";
    return (
      <div className="mx-auto max-w-md py-12">
        <Link
          href={`/${skill}`}
          className="mb-6 inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back to {skill}
        </Link>
        {/* One card, one filled button (owner, 2026-11-28). The header is
            server-rendered so the h1 is in the first HTML; the actions are
            LockedTestCard. */}
        <div className="rounded-2xl border border-premium/30 bg-surface p-6 shadow-soft">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-premium">
            <Crown className="h-3.5 w-3.5" />
            Premium test
          </p>
          <h1 className="mt-2 text-balance text-xl font-bold leading-snug">{t.title}</h1>
          {t.subtitle && <p className="mt-1 text-sm text-muted">{t.subtitle}</p>}
          <ul className="mt-4 flex flex-wrap gap-1.5 text-xs">
            <li className="rounded-full bg-primary/10 px-2 py-0.5 font-medium text-primary">{format}</li>
            {t.total ? (
              <li className="rounded-full bg-surface-2 px-2 py-0.5 tabular-nums text-muted">
                {t.total} questions
              </li>
            ) : null}
            {(t.question_types ?? []).map((q) => (
              <li key={q} className="rounded-full border border-border px-2 py-0.5 text-muted">
                {q}
              </li>
            ))}
          </ul>
          <LockedTestCard
            testId={t.id}
            passesLeft={PASSES_PER_WEEK > 0 && passes ? passes.left : null}
            perWeek={PASSES_PER_WEEK}
            trialDays={offerTrial ? TRIAL_DAYS : null}
            priceLine={PREMIUM_PRICE_LINE}
          />
        </div>
        <p className="mt-4 text-center text-xs text-muted">
          Included with Premium, along with every other test in the library.
        </p>
      </div>
    );
  }

  // Server-graded tests have a stored answer key — the manual score-entry
  // fallback is hidden for them (their score can't be hand-entered). `total` is
  // written alongside the key at upload, so it stands in for it here: the key
  // itself is no longer selectable from a page that renders for a student.
  const graded = (t.total ?? 0) > 0;

  // "Get a PDF" (Ultima): shown only to an Ultima account, when the teacher bot is configured and
  // this reading/listening test has a built PDF. The bot re-checks the plan, so a forged link gets nothing.
  const pdfHref =
    (skill === "reading" || skill === "listening") && teacherBotUsername() && (await isUltima(profile.id)) && (await hasTestPdf(t.id))
      ? `/api/ultima/pdf?test=${t.id}`
      : null;

  return (
    <TestRunner pilot={readingPilot(t.id)} testId={t.id} title={t.title} skill={skill} graded={graded} pdfHref={pdfHref} />
  );
}

/**
 * What a logged-out visitor sees on a test page: the test itself described in
 * full — title, format, question count, question types — and one clear action.
 * The point is that a link shared in Telegram lands on something worth reading
 * rather than on a login form.
 */
async function GuestTestGate({ skill, test }: { skill: "reading" | "listening"; test: Test }) {
  // The passage, the answer key and the explanations, rendered into the first
  // HTML response. Before this the page carried 103 indexable words, so it
  // could not match "<passage name> ielts reading answers" — the way students
  // actually phrase the search — however well its <title> was written.
  //
  // Awaited here rather than streamed behind Suspense on purpose: a crawler
  // must see this text in the initial document, which is the whole point.
  const seo = await loadTestSeoData(test.id, skill);
  const seoTest = { ...test, skill };
  const faqs = faqForTest(seoTest, { hasAnswers: questionOrder(seo.answerKey).length > 0 });

  const format =
    test.kind === "full"
      ? "Full test"
      : skill === "reading"
        ? test.passage
          ? `Passage ${test.passage}`
          : "Single passage"
        : "Section";
  // The canonical form, so a student who signs in lands on the slug URL
  // rather than bouncing through the uuid redirect afterwards.
  const next = testPath(skill, test);
  const isFree = test.tier !== "premium";

  return (
    <>
    {/* max-w-3xl, matching TestSeoContent below. While this card WAS the whole
        page, max-w-lg read as a focused prompt; with the passage under it, a
        narrow card above a wide column just looked like two pages stacked. */}
    <div className="mx-auto max-w-3xl py-10">
      {/* Structured data: what produces a rich result for practice-test
          queries. All three are built from the same row and the same FAQ text
          the page renders, so they can never describe something different from
          what the visitor sees — which is what gets a rich result revoked. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([
            testJsonLd(seoTest),
            breadcrumbJsonLd(seoTest),
            ...(faqs.length ? [faqJsonLd(faqs)] : []),
            // "<" escaped so a title containing </script> cannot end the tag.
          ]).replace(/</g, "\\u003c"),
        }}
      />
      <Link
        href={`/${skill}`}
        className="mb-6 inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back to {skill}
      </Link>

      <div className="rounded-2xl border border-border bg-surface p-6 shadow-soft">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-primary/10 px-2 py-0.5 font-medium text-primary">
            {format}
          </span>
          {test.total ? (
            <span className="rounded-full bg-surface-2 px-2 py-0.5 text-muted tabular-nums">
              {test.total} questions
            </span>
          ) : null}
          {test.tier === "premium" ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 font-semibold text-warning">
              <Crown className="h-3 w-3" /> Premium
            </span>
          ) : (
            <span className="rounded-full bg-success/15 px-2 py-0.5 font-semibold text-success">
              Free
            </span>
          )}
        </div>

        <h1 className="mt-3 text-2xl font-bold leading-snug">{test.title}</h1>
        {test.subtitle && <p className="mt-1 text-sm text-muted">{test.subtitle}</p>}

        {test.question_types?.length ? (
          <p className="mt-2 text-sm text-muted">{test.question_types.join(" · ")}</p>
        ) : null}

        <p className="mt-4 text-sm text-muted">
          This test runs in the real computer-delivered exam interface, and is marked
          automatically the moment you submit — with a band score and a question-by-question
          review of what you got wrong.
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          {isFree ? (
            <>
              <GuestTestLauncher
                pilot={readingPilot(test.id)}
                testId={test.id}
                title={test.title}
                skill={skill}
                graded={(test.total ?? 0) > 0}
              />
              <Link
                href={`/register?next=${encodeURIComponent(next)}`}
                rel="nofollow"
                prefetch={false}
                className="inline-flex h-10 items-center rounded-lg border border-border px-5 text-sm font-medium hover:bg-surface-2"
              >
                Create a free account
              </Link>
            </>
          ) : (
            <>
              <Link
                href={`/register?next=${encodeURIComponent(next)}`}
                rel="nofollow"
                prefetch={false}
                className="inline-flex h-10 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:opacity-90"
              >
                Create a free account to start
              </Link>
              <Link
                href={`/login?next=${encodeURIComponent(next)}`}
                rel="nofollow"
                prefetch={false}
                className="inline-flex h-10 items-center rounded-lg border border-border px-5 text-sm font-medium hover:bg-surface-2"
              >
                Sign in
              </Link>
            </>
          )}
        </div>
        <p className="mt-3 text-xs text-muted">
          {isFree
            ? "No account needed to try it. Create one to save your score and track your band over time."
            : "Create a free account to save your score. Premium opens this test and the rest of the library."}
        </p>
      </div>
    </div>

    <TestSeoContent test={seoTest} data={seo} />
    <RelatedTests skill={skill} excludeId={test.id} />
    </>
  );
}
