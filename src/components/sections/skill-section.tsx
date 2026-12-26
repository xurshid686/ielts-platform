import Link from "next/link";
import { BookOpen, Headphones } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { avg } from "@/lib/utils";
import { isPremiumActive } from "@/lib/premium";
import { ultimaPdfIds } from "@/lib/ultima";
import { hasActiveTrial, passState } from "@/lib/passes";
import { fullReadingNumbers, readingCoverFor } from "./reading-covers";
import styles from "./practice.module.css";
import { TestBrowser, type BrowserItem } from "@/components/sections/test-browser";
import { TestIndexLinks } from "@/components/sections/test-index-links";
import { RecentBandsChart, type RecentBandPoint } from "@/components/sections/recent-bands";
import { PremiumContact } from "@/components/premium-contact";
import type { Result, Test } from "@/types/database";
import { rows } from "@/types/database";

const META = {
  reading: { title: "Reading", icon: BookOpen, blurb: "Practise one passage or take a full Academic Reading test." },
  listening: { title: "Listening", icon: Headphones, blurb: "Focus on one section or take a full Listening test with audio." },
} as const;

export async function SkillSection({ skill }: { skill: "reading" | "listening" }) {
  // Public page: `profile` is null for a logged-out visitor, who still gets the
  // full catalogue. Anything personal (attempts, best band) is simply
  // absent for them.
  const profile = await getProfile();
  const supabase = await createClient();

  // Note: file_url/file_path are intentionally NOT selected — premium content
  // is fetched only via /api/test-html (which gates access).
  const baseCols =
    "id, slug, title, subtitle, skill, kind, tier, question_types, times_done, total, level, passage, created_at, track";

  // Only the three columns this page actually reads. `select("*")` also pulled
  // `results.answers` — the whole 40-question response map for every attempt —
  // to compute an average and a count.
  type AttemptRow = Pick<Result, "test_id" | "band" | "submitted_at">;

  const [tests, results] = await Promise.all([
    supabase
      .from("tests")
      .select(baseCols)
      .eq("skill", skill)
      .order("created_at", { ascending: false })
      .then((r) => rows<Test>(r.data)),
    profile
      ? supabase
          .from("results")
          .select("test_id, band, submitted_at")
          .eq("user_id", profile.id)
          .eq("skill", skill)
          .order("submitted_at", { ascending: false })
          .then((r) => rows<AttemptRow>(r.data))
      : Promise.resolve(null),
  ]);

  // Only the normal IELTS tests belong on these pages; level-specific tests
  // (pre_ielts / intro) live in their own menus. Missing track = regular.
  const testList = ((tests ?? []) as Test[]).filter((t) => (t.track ?? "regular") === "regular");
  const res = results ?? [];
  const member = !!profile && (profile.role === "admin" || isPremiumActive(profile));
  // Weekly free passes + the 3-day trial (0069). Read only for a signed-in non-member.
  const [trialOn, passes] =
    profile && !member
      ? await Promise.all([hasActiveTrial(profile.id), passState(profile.id)])
      : [false, null];
  const canAccessPremium = member || trialOn;
  // Ultima teachers get a "PDF" button on every reading/listening card that has one. [] for everyone else.
  const pdfIds = (skill === "reading" || skill === "listening") && profile ? await ultimaPdfIds(profile.id) : [];

  // Attempts indexed by test, built in ONE pass. This was a `res.filter` per
  // card, i.e. O(tests x attempts) — 185 cards against a student's whole
  // history on every render of this page.
  const byTest = new Map<string, { count: number; best: number | null }>();
  for (const r of res) {
    if (!r.test_id) continue;
    const entry = byTest.get(r.test_id) ?? { count: 0, best: null };
    entry.count++;
    if (r.band != null) {
      const b = Number(r.band);
      entry.best = entry.best == null ? b : Math.max(entry.best, b);
    }
    byTest.set(r.test_id, entry);
  }

  // Enrich each test with the user's attempt count + best band. Newest uploads
  // first so freshly added tests appear at the top.
  const items: BrowserItem[] = [...testList]
    .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
    .map((t) => {
      const attempts = byTest.get(t.id);
      return {
        id: t.id,
        slug: t.slug,
        readingCover: readingCoverFor(skill, t.kind, t.id),
        fullReadingNumber: skill === "reading" && t.kind === "full" ? fullReadingNumbers[t.id] : undefined,
        title: t.title,
        subtitle: t.subtitle ?? null,
        kind: t.kind ?? "single",
        tier: t.tier ?? "free",
        passage: t.passage,
        level: t.level,
        questionTypes: t.question_types ?? [],
        questionCount: t.total ?? null,
        timesDone: t.times_done ?? 0,
        attempts: attempts?.count ?? 0,
        best: attempts?.best ?? null,
        createdAt: t.created_at,
      };
    });

  const bands = res.filter((r) => r.band != null).map((r) => Number(r.band));
  const average = avg(bands);
  const best = bands.length ? Math.max(...bands) : null;

  const freeTotal = items.filter((i) => i.tier !== "premium").length;
  const Meta = META[skill];
  const Icon = Meta.icon;
  // Last 12 scored attempts with dates, oldest first (chart order).
  const recent: RecentBandPoint[] = res
    .filter((r) => r.band != null)
    .slice(0, 12)
    .reverse()
    .map((r) => ({ band: Number(r.band), at: r.submitted_at }));

  return (
    <div data-study={skill} className={styles.library}>
      <header className={styles.masthead}>
        <div>
          <div className={styles.kicker}><Icon size={17} /> IELTS practice</div>
          <h1>{Meta.title}</h1>
          <p className="mt-2 text-sm text-muted sm:text-base">{Meta.blurb}</p>
        </div>
        {!profile && (
          <div className="text-sm sm:text-right">
            <p className="font-semibold">{freeTotal} free tests available</p>
            <Link href="/register" className="font-medium text-primary hover:underline">Create a free account</Link>
            <span className="text-muted"> to save your scores.</span>
            <Link href="/login" className="ml-2 hidden underline underline-offset-4 sm:inline">Sign in</Link>
          </div>
        )}
      </header>

      {res.length > 0 && (
        <section aria-label="Your progress" className={styles.progress}>
          <dl className="flex justify-between gap-2 sm:justify-start sm:gap-12">
            {[
              ["Average band", average ?? "—"],
              ["Best band", best ?? "—"],
              ["Tests taken", res.length],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted sm:text-sm">{label}</dt>
                <dd className="text-xl font-bold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          {recent.length >= 2 && (
            <details className="mt-3">
              <summary className="w-fit cursor-pointer text-sm font-semibold text-primary">Recent band scores</summary>
              <div className="mt-3">
                <RecentBandsChart points={recent} color="var(--primary)" avgColor="var(--accent)" />
              </div>
            </details>
          )}
        </section>
      )}

      {/* ONE catalogue — free and premium together, searchable and filterable.
          Premium used to render in a separate block above this one, so the
          first thing a free user saw was a grid of locked cards and the
          reasonable conclusion was that the whole library is paid. Everything
          the viewer can actually start now sorts first. */}
      <TestBrowser
        practice
        items={items}
        skill={skill}
        canAccessPremium={canAccessPremium}
        isAdmin={profile?.role === "admin"}
        isGuest={!profile}
        pdfIds={pdfIds}
        passTestIds={passes ? [...passes.testIds] : []}
        passesLeft={passes && !canAccessPremium ? passes.left : null}
      />

      {!canAccessPremium && <PremiumContact className="mt-2" />}

      {/* The crawlable index. TestBrowser above caps itself at 24 cards behind
          a client-side button, so without this the other ~150 papers have no
          `<a href>` anywhere on the site. See `TestIndexLinks`. */}
      <TestIndexLinks items={items} skill={skill} />
    </div>
  );
}
