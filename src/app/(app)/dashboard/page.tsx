import Link from "next/link";
import { FriendChallenge } from "@/components/dashboard/friend-challenge";
import { Campaign } from "@/components/dashboard/campaign";
import { Notices } from "@/components/dashboard/notices";
import { growthEnabled } from "@/lib/dashboard-growth";
import { ContinueWriting, LatestReport } from "@/components/dashboard/continue-work";
import { StudyPlan } from "@/components/dashboard/study-plan";
import { dayIn } from "@/lib/dashboard-shared";
import { testPath } from "@/lib/tests/ref";
import { Suspense } from "react";
import { Flame } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { loadDashboard, todayView } from "@/lib/dashboard-data";
import { estimatedOverall, skillSnapshot, streakAtRisk } from "@/lib/dashboard-shared";
import { groupOf, myInvites } from "@/lib/friends";
import { DashboardTabs } from "@/components/dashboard/dashboard-tabs";
import { TodayCard } from "@/components/dashboard/today-card";
import { PassesCard } from "@/components/dashboard/passes-card";
import { SkillsSnapshot } from "@/components/dashboard/skills-snapshot";
import { RecentActivity } from "@/components/dashboard/recent-activity";
import { MockStatusCard } from "@/components/dashboard/mock-status-card";
import { WritingReportsCard } from "@/components/dashboard/writing-reports-card";
import { TelegramDailyCard } from "@/components/premium/telegram-daily-card";
import { InviteBanner } from "@/components/premium/invite-banner";
import { MyGroupCard } from "@/components/premium/my-group-card";

// The student dashboard is "Today" (owner, 2026-11-28): ONE test to do today, picked by
// lib/today-pick.ts (the same pick as the 10:00 Telegram message), then the bands at a
// glance and whatever needs attention. Every chart and
// statistic the old one-page dashboard had lives on /dashboard/progress.
//
// Speed: one Promise.all (lib/dashboard-data.ts); the cards that need their own reads
// (mock, Friends, Telegram) stream in under <Suspense> and never hold up the Today card.

export default async function DashboardPage() {
  const profile = await requireProfile();
  const d = await loadDashboard(profile);
  const today = todayView(profile, d);

  const first = d.results.length === 0;
  const atRisk = streakAtRisk(profile.streak, today.practisedToday);
  const snap = skillSnapshot(d.results, d.writingBand);
  const overall = estimatedOverall(snap).band;
  const gap = overall != null && profile.target_band != null ? Number(profile.target_band) - Number(overall) : null;
  const trends = (["reading", "listening"] as const).map(skill => {
    const scores = d.results.filter(r => r.skill === skill && r.band != null).slice(0, 2);
    return { skill, bands: scores.map(r => Number(r.band).toFixed(1)).reverse() };
  }).filter(row => row.bands.length);
  const firstName = profile.name?.trim().split(/\s+/)[0] || "there";

  const titles = new Map(d.catalogue.map((t) => [t.id, t.title]));
  const recent = d.results.slice(0, 3).map((r) => ({
    id: r.id,
    skill: r.skill,
    title: r.test_id ? (titles.get(r.test_id) ?? null) : null,
    band: r.band != null ? Number(r.band) : null,
    raw: r.raw,
    total: r.total,
    at: r.submitted_at,
  }));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-bold tracking-tight sm:text-3xl">
            {today.greeting}, {firstName}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            {profile.streak > 0 ? (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold ${
                  atRisk ? "bg-warning/12 text-warning" : "bg-primary/10 text-primary"
                }`}
              >
                <Flame className="h-4 w-4" />
                {profile.streak}-day streak{atRisk ? ": practise today to keep it" : ""}
              </span>
            ) : (
              <span className="text-muted">
                {first
                  ? "One test and this page fills in with your band and what to practise next."
                  : today.practisedToday
                    ? "Good work today. Come back tomorrow to start a streak."
                    : "Do today's test to start a streak."}
              </span>
            )}
          </div>
        </div>
        <DashboardTabs active="today" />
      </header>

      {/* The hero: date | today's test | your bands, full width. */}
      <TodayCard
        latestId={["reading","listening"].includes(today.doneToday[0]?.skill ?? "") ? today.doneToday[0]?.id : undefined}
        day={today.day}
        first={first}
        pick={today.pick}
        doneBands={today.doneToday.map((r) => (r.band != null ? Number(r.band) : null))}
        passesLeft={d.passes?.left ?? null}
        streak={profile.streak}
        aside={<SkillsSnapshot skills={snap} overall={overall} target={profile.target_band} first={first} />}
      />

      {!first && (
        <nav aria-label="Practice progress" className="grid gap-3 rounded-2xl border border-border bg-surface p-3 sm:grid-cols-2">
          <Link href="/dashboard/progress" className="min-w-0 rounded-xl p-3 hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-primary">
            <span className="block text-sm font-semibold">Recent bands →</span>
            <span className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
              {trends.map(({ skill, bands }) => (
                <span key={skill} className="capitalize">{skill} {bands.join(" → ")}</span>
              ))}
              {!trends.length && "View your practice history"}
            </span>
            {gap != null && <span className="mt-1 block text-xs text-muted">
              {gap > 0 ? gap.toFixed(1) + " below your target" : "At or above your target"} · estimated overall
            </span>}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/dashboard/progress#practice-focus" className="inline-flex min-h-11 items-center rounded-xl bg-primary/10 px-3 text-sm font-semibold text-primary hover:underline">What to practise next →</Link>
            <Link href="/dashboard/mistakes" className="inline-flex min-h-11 items-center px-3 text-sm font-medium hover:underline">Review mistakes</Link>
          </div>
        </nav>
      )}

      {growthEnabled && <><Campaign signedIn/><Suspense fallback={null}><Notices/></Suspense></>}
      <Suspense fallback={null}><ContinueWriting userId={profile.id}/></Suspense>

      <StudyPlan key={profile.id} account={profile.id} today={today.day} target={profile.target_band}
        days={[...new Set([...d.results.map(r => dayIn(r.submitted_at, profile.timezone)), ...d.reports.map(r => dayIn(r.at, profile.timezone))])]}
        skills={snap} streak={profile.streak}
        practice={today.pick ? testPath("reading", today.pick.test) : "/reading"}
        focus={today.pick?.weak?.type ?? null} />

      {/* Cards in even rows: two per row on wider screens, and an odd last card spans the row,
          so neither side is ever left empty. A card with nothing to say renders no element at
          all (Suspense adds none either), so the rows re-flow by themselves. */}
      <div
        data-dashboard-grid
        className="grid gap-6 empty:hidden md:grid-cols-2 [&>*]:min-w-0 md:[&>*:last-child:nth-child(odd)]:col-span-2"
      >

        <Suspense fallback={null}>
          <MockStatusCard userId={profile.id} />
        </Suspense>
        <Suspense fallback={null}>
          <WritingReportsCard reports={d.reports} />
        </Suspense>
        <Suspense fallback={null}><LatestReport userId={profile.id}/></Suspense>
        {d.passes && <PassesCard left={d.passes.left} tests={today.passPicks} />}
        <Suspense fallback={null}>
          <FriendsSlot userId={profile.id} />
        </Suspense>
        <Suspense fallback={null}>
          <TelegramDailyCard userId={profile.id} />
        </Suspense>

        {growthEnabled && <FriendChallenge/>}

      </div>

      {!first && (
        <RecentActivity items={recent} total={d.results.length} more={{ href: "/dashboard/progress", label: "All your progress" }} />
      )}
    </div>
  );
}

/** The Friends group card, or the invitation banner (0078). Its own reads, streamed. */
async function FriendsSlot({ userId }: { userId: string }) {
  const [group, invites] = await Promise.all([groupOf(userId).catch(() => null), myInvites(userId).catch(() => [])]);
  return group ? <MyGroupCard group={group} me={userId} /> : <InviteBanner invites={invites} />;
}
