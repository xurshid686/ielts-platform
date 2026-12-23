import { RevenueBook } from "@/components/admin/revenue-book";
import Link from "next/link";
import {
  UserPlus,
  CheckCircle2,
  Crown,
  ClipboardCheck,
  Flag,
  ArrowRight,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { workloadCounts } from "@/lib/mock-admin";
import { ONLINE_PAYMENTS_PAUSED, enabledProviders } from "@/lib/payments/config";
import { reportStatusCounts } from "@/lib/test-reports";
import { formatUzs } from "@/lib/site";
import { timeAgo } from "@/lib/utils";
import { checkoutSummary, backlogAges, loadDashboardStats, loadRecentActivity, type ActivityItem } from "@/lib/admin/stats";
import { friendsStats } from "@/lib/admin/groups";
import { RANGES, asRange, pct, pctDelta } from "@/lib/admin/stats-shared";
import { Badge, Empty, PageHeader, Panel, Segmented, StatTile } from "@/components/admin/ui/primitives";
import { TimeChart } from "@/components/admin/ui/time-chart";

// Admin overview v2 (owner, 2026-11-27). Every number comes from one
// SECURITY DEFINER aggregate (0076) instead of pulling rows through PostgREST,
// which used to cap the student count at 1000 while the site had ~1,260.

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const days = asRange((await searchParams).days);

  const [stats, work, feed, reports, friends, funnel] = await Promise.all([
    loadDashboardStats(days),
    workloadCounts(),
    loadRecentActivity(30),
    reportStatusCounts(),
    friendsStats(days),
    checkoutSummary(days),
  ]);
  const ages = backlogAges(stats);
  const providers = enabledProviders();
  const { cur, prev } = stats.period;
  const t = stats.totals;
  const series = stats.series;
  const now = new Date();
  const date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tashkent" }).format(now);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tashkent", hour: "2-digit", minute: "2-digit" }).format(now);
  const today = series.find(point => point.day.slice(0, 10) === date);

  const activation = pct(cur.activated, cur.signups);
  const activationPrev = pct(prev.activated, prev.signups);

  // Orders a student opened but never finished (last 7 days). No page lists
  // them yet. Hidden while online payment is paused (owner, 2026-11-27).
  const waiting: { label: string; value: number; href: string | null; age: string | null }[] = [
    { label: "Mock requests", value: work.pending, href: "/admin/mocks?tab=requests", age: null },
    {
      label: "Needs grading",
      value: work.needsGrading,
      href: "/admin/mocks?tab=results&stage=needs_grading",
      age: work.needsGrading > 0 ? ages.grading : null,
    },
    {
      label: "Ready to release",
      value: work.readyToRelease,
      href: "/admin/mocks?tab=results&stage=ready_to_release",
      age: null,
    },
    {
      label: "Open problem reports",
      value: reports.open,
      href: "/admin/reports",
      age: reports.open > 0 ? ages.reports : null,
    },
  ];
  if (!ONLINE_PAYMENTS_PAUSED) {
    waiting.push({ label: "Unfinished checkouts (7 days)", value: t.orders_stuck, href: null, age: null });
  }
  const queue = waiting.filter((w) => w.href && w.value > 0);
  const notes = waiting.filter((w) => !w.href && w.value > 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Overview"
        description={`Last ${days} days, compared with the ${days} days before. Dates in Tashkent time.`}
        actions={
          <Segmented
            label="Period"
            value={String(days)}
            options={RANGES.map((r) => ({ id: String(r), label: `${r} days` }))}
            hrefFor={(id) => `/admin?days=${id}`}
          />
        }
      />

      <section aria-labelledby="daily-heading" className="rounded-xl border border-border bg-surface p-4 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="daily-heading" className="text-lg font-semibold">Today in Tashkent</h2>
          <form action="/admin" method="get">
            <input type="hidden" name="days" value={days} />
            <span className="mr-3 text-xs text-muted">As of {time}</span>
            <button className="min-h-11 rounded-lg border border-border px-3 text-sm font-medium hover:border-primary">Refresh</button>
          </form>
        </div>
        {today ? (
          <dl className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ["New registrations", today.signups.toLocaleString("en-US")],
              ["Students submitting tests", today.active.toLocaleString("en-US")],
              ["Tests submitted", today.results.toLocaleString("en-US")],
              ["Online revenue", formatUzs(Math.round(today.revenue))],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg bg-surface-2 p-3">
                <dt className="text-xs text-muted">{label}</dt>
                <dd className="mt-1 break-words text-xl font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        ) : <p className="py-3 text-sm text-muted">Today’s figures are unavailable.</p>}
        <h3 className="mb-2 mt-5 text-sm font-semibold">Student follow-up</h3>
        <nav aria-label="Student follow-up" className="grid gap-2 sm:grid-cols-3">
          {[
            ["inactive", "Inactive students", "Last active at least 7 days ago"],
            ["unstarted", "No recorded activity", "Joined at least 7 days ago"],
            ["engaged", "Active without Premium", "Active in the past week with a recorded streak of 3+ days"],
          ].map(([stage, label, detail]) => (
            <Link key={stage} href={`/admin/members?stage=${stage}&sort=active`}
              className="rounded-lg border border-border p-3 hover:border-primary focus-visible:ring-2 focus-visible:ring-primary">
              <span className="flex items-center justify-between text-sm font-medium">{label}<ArrowRight aria-hidden className="size-4 shrink-0 text-primary" /></span>
              <span className="mt-1 block text-xs text-muted">{detail}</span>
            </Link>
          ))}
        </nav>
      </section>

      <nav aria-label="Admin shortcuts" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ["/admin/members", "Find a student"],
          ["/admin/tests?upload=1", "Upload a test"],
          ["/admin/mocks?tab=mocks", "Mock schedule"],
          ["/admin/health", "Catalogue health"],
        ].map(([href, label]) => (
          <Link key={href} href={href} className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-medium hover:border-primary focus-visible:ring-2 focus-visible:ring-primary">
            {label}<ArrowRight aria-hidden className="size-4 shrink-0 text-primary" />
          </Link>
        ))}
      </nav>

      {/* Work waiting on the owner comes first. Rows are only the jobs that
          have something in them, so a clear queue does not look like five zeros. */}
      <Panel title={queue.length ? `Waiting on you · ${queue.reduce((sum, item) => sum + item.value, 0)} items` : "Waiting on you"} bodyClassName="p-0">
        {queue.length === 0 ? (
          <Empty>Nothing is waiting.</Empty>
        ) : (
          <ul className="divide-y divide-border">
            {queue.map((w) => (
              <li key={w.label}>
                <Link href={w.href!} className="flex items-center gap-4 px-4 py-3 hover:bg-surface-2">
                  <span className="w-12 text-xl font-semibold tabular-nums text-primary">{w.value}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium">{w.label}</span>
                    {w.age && <span className="block text-xs text-muted">oldest waiting {w.age}</span>}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {notes.map((w) => (
          <p key={w.label} className="border-t border-border px-4 py-3 text-xs text-muted">
            {w.value} checkout{w.value === 1 ? "" : "s"} opened and not finished in the last 7 days. There is no list
            for them yet.
          </p>
        ))}
      </Panel>

      <nav aria-label="Admin shortcuts" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["/admin/members?stage=expiring", t.premium_expiring_7d+" renewals due", "Ends within 7 days"],
          ["/admin/members?stage=lapsed","Recover members","Recently expired plans"],
          ["/admin/tests?upload=1","Publish tests","Single or batch upload"],
          ["/admin/health","Catalogue health","Reports and search metadata"],
        ].map(([href,title,desc])=><Link key={href} href={href} className="rounded-xl border border-border bg-surface p-4 hover:border-primary">
          <strong className="block text-sm text-primary">{title} →</strong><span className="text-xs text-muted">{desc}</span>
        </Link>)}
      </nav>
      <nav className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-primary" aria-label="Mock exam tools">
        <Link href="/admin/mocks?tab=mocks">Mock schedule →</Link>
        <Link href="/admin/mocks?tab=results&stage=in_progress">In progress →</Link>
        <Link href="/admin/mocks?tab=results&stage=needs_grading">Grade submissions →</Link>
        <Link href="/admin/mocks?tab=results&stage=ready_to_release">Release results →</Link>
      </nav>
      <details className="rounded-xl border border-border bg-surface p-4">
        <summary className="cursor-pointer text-sm font-semibold">Student activity · {cur.signups} signups · {cur.active} active</summary>
        <p className="mt-2 text-sm">{cur.signups ? cur.signups-cur.activated+" signups without a first test recorded within seven days. Recent signups may still activate." : "No signups in this period."}</p>
        <p className="mt-1 text-sm text-muted">{cur.active ? (cur.results/cur.active).toFixed(1)+" tests per active student." : "No active students in this period."}</p>
      </details>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="New students"
          value={cur.signups.toLocaleString("en-US")}
          delta={pctDelta(cur.signups, prev.signups)}
          hint={`${t.accounts.toLocaleString("en-US")} accounts in all`}
        />
        <StatTile
          label="Activation (test within 7 days)"
          value={`${activation}%`}
          delta={activationPrev > 0 ? activation - activationPrev : null}
          deltaUnit=" pts"
          hint={`${cur.activated} of ${cur.signups} new students`}
        />
        <StatTile
          label="Active students"
          value={cur.active.toLocaleString("en-US")}
          delta={pctDelta(cur.active, prev.active)}
          hint="took at least one test"
        />
        <StatTile
          label="Tests taken"
          value={cur.results.toLocaleString("en-US")}
          delta={pctDelta(cur.results, prev.results)}
          hint={`${t.results_total.toLocaleString("en-US")} all time`}
        />
        <StatTile
          label="Revenue (online)"
          value={formatUzs(Math.round(cur.revenue))}
          delta={pctDelta(cur.revenue, prev.revenue)}
          hint={
            ONLINE_PAYMENTS_PAUSED
              ? "online payments paused (Telegram + admin grants)"
              : providers.length
                ? `${cur.paid} paid orders`
                : "online payments are switched off"
          }
        />
        <StatTile
          label="Premium members now"
          value={t.premium_active}
          hint={`${t.premium_expiring_7d} end within 7 days · Ultima ${t.ultima_active}`}
          href="/admin/members?stage=expiring"
        />
        <StatTile
          label="Trials started"
          value={cur.trials}
          delta={pctDelta(cur.trials, prev.trials)}
          hint={`${t.trials_active} running now`}
        />
        <StatTile
          label="Free passes claimed"
          value={cur.passes}
          delta={pctDelta(cur.passes, prev.passes)}
          hint="3 premium tests a week per student"
        />
      </div>

      <Panel title="Checkout" description="Unique signed-in students during the selected period. Repeat visits count once.">
        {funnel ? (
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {([
              ["Pricing or checkout", funnel.visitors],
              ["Opened checkout", funnel.opened],
              ["Telegram clicks", funnel.telegram],
              ["Online redirects", funnel.online],
              ["Online buyers", funnel.paid],
            ] as const).map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="text-2xl font-semibold tabular-nums">{value.toLocaleString("en-US")}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p role="status">Checkout data unavailable. Check the checkout funnel migration and database connection.</p>
        )}
        <div className="mt-3 space-y-1 text-sm text-muted">
          {!!funnel?.visitors && (
            <p>{(100 * funnel.opened / funnel.visitors).toFixed(1)}% opened checkout.
              {funnel.opened > 0 && ` ${(100 * funnel.telegram / funnel.opened).toFixed(1)}% of those clicked Telegram.`}
            </p>
          )}
          <p>Telegram clicks do not confirm a message or payment. Online buyers have a paid order on or after their first online redirect day in this period.</p>
          <p>Payme and Click are {ONLINE_PAYMENTS_PAUSED ? "paused by site configuration" : "controlled by merchant settings"}.
            {" "}Enabled here: {providers.join(", ") || "Telegram only"}.</p>
        </div>
      </Panel>

      <RevenueBook series={series} />
      {/* Friends plan (0077/0078) */}
      <Link
        href="/admin/groups"
        className="flex flex-wrap items-center gap-x-8 gap-y-2 rounded-2xl border border-border bg-surface px-4 py-3 shadow-soft transition-colors hover:border-primary/40"
      >
        <span className="text-xs font-medium text-muted">Friends plan</span>
        <span className="text-[13px]">
          <b className="text-base tabular-nums">{friends.active}</b> active groups
          <span className="text-muted"> of {friends.groups}</span>
        </span>
        <span className="text-[13px]">
          <b className="text-base tabular-nums">{friends.members}</b> members in them
        </span>
        <span className="text-[13px]">
          <b className="text-base tabular-nums">{formatUzs(Math.round(friends.revenueUzs))}</b> paid online · last {days} days
          <span className="text-muted"> ({friends.paidOrders} orders)</span>
        </span>
        <span className="ml-auto text-xs font-medium text-primary">Manage groups →</span>
      </Link>

      <div className="grid gap-3 xl:grid-cols-2">
        <Panel title="New students per day">
          <TimeChart label="New students per day" points={series.map((s) => ({ day: s.day, value: s.signups }))} unit="students" />
        </Panel>
        <Panel title="Active students per day" description="Distinct students who submitted a test">
          <TimeChart
            label="Active students per day"
            kind="line"
            points={series.map((s) => ({ day: s.day, value: s.active }))}
            unit="students"
          />
        </Panel>
        <Panel title="Tests taken per day">
          <TimeChart label="Tests taken per day" points={series.map((s) => ({ day: s.day, value: s.results }))} unit="tests" />
        </Panel>
        <Panel
          title="Revenue per day"
          description={ONLINE_PAYMENTS_PAUSED ? "Payme / Click are paused: payments go through Telegram" : "Paid Payme / Click orders, so'm"}
        >
          <TimeChart label="Revenue per day" points={series.map((s) => ({ day: s.day, value: s.revenue }))} unit="so'm" />
        </Panel>
      </div>

      <div className="grid gap-3 xl:grid-cols-[1.4fr_1fr]">
        <Panel
          title="Weekly cohorts"
          description="Students who signed up that week: took a test, came back on another day, ever had Premium"
          bodyClassName="p-0"
        >
          <CohortTable cohorts={stats.cohorts} />
        </Panel>
        <Panel title="Catalogue" description="Regular-track tests by skill and tier" bodyClassName="p-0">
          <CatalogueTable rows={stats.catalogue} total={t.tests_total} />
        </Panel>
      </div>

      <Panel
        title="Live activity"
        description="Newest signups, tests, payments, mock submissions and problem reports"
        bodyClassName="p-0"
      >
        <ActivityFeed items={feed} />
      </Panel>
    </div>
  );
}

function CohortTable({ cohorts }: { cohorts: { week: string; signups: number; took_test: number; returned: number; premium: number }[] }) {
  if (cohorts.length === 0) return <Empty>No signups in the last 8 weeks.</Empty>;
  const cell = (n: number, of: number) => (
    <td className="px-3 py-2 text-right tabular-nums">
      {n} <span className="text-muted">· {pct(n, of)}%</span>
    </td>
  );
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px]">
        <thead className="text-xs text-muted">
          <tr className="border-b border-border">
            <th className="px-3 py-2 text-left font-medium">Week of</th>
            <th className="px-3 py-2 text-right font-medium">Signed up</th>
            <th className="px-3 py-2 text-right font-medium">Took a test</th>
            <th className="px-3 py-2 text-right font-medium">Came back</th>
            <th className="px-3 py-2 text-right font-medium">Premium</th>
          </tr>
        </thead>
        <tbody>
          {[...cohorts].reverse().map((c) => (
            <tr key={c.week} className="border-b border-border last:border-0">
              <td className="px-3 py-2">{c.week}</td>
              <td className="px-3 py-2 text-right font-medium tabular-nums">{c.signups}</td>
              {cell(c.took_test, c.signups)}
              {cell(c.returned, c.signups)}
              {cell(c.premium, c.signups)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CatalogueTable({ rows, total }: { rows: { skill: string; tier: string; n: number }[]; total: number }) {
  const skills = [...new Set(rows.map((r) => r.skill))];
  const get = (s: string, t: string) => rows.find((r) => r.skill === s && r.tier === t)?.n ?? 0;
  return (
    <table className="w-full text-[13px]">
      <thead className="text-xs text-muted">
        <tr className="border-b border-border">
          <th className="px-3 py-2 text-left font-medium">Skill</th>
          <th className="px-3 py-2 text-right font-medium">Free</th>
          <th className="px-3 py-2 text-right font-medium">Premium</th>
        </tr>
      </thead>
      <tbody>
        {skills.map((s) => (
          <tr key={s} className="border-b border-border last:border-0">
            <td className="px-3 py-2 capitalize">{s}</td>
            <td className="px-3 py-2 text-right tabular-nums">{get(s, "free")}</td>
            <td className="px-3 py-2 text-right tabular-nums">{get(s, "premium")}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td colSpan={3} className="px-3 py-2 text-xs text-muted">
            {total} tests in the database, including Pre-IELTS, Intro, Discipline and Mock papers.{" "}
            <Link href="/admin/tests" className="text-primary hover:underline">
              Manage tests
            </Link>
          </td>
        </tr>
      </tfoot>
    </table>
  );
}

const KIND: Record<ActivityItem["kind"], { icon: React.ComponentType<{ className?: string }>; label: string; tone: "neutral" | "primary" | "success" | "premium" | "warning" }> = {
  signup: { icon: UserPlus, label: "Signed up", tone: "neutral" },
  result: { icon: CheckCircle2, label: "Test", tone: "primary" },
  payment: { icon: Crown, label: "Payment", tone: "premium" },
  mock: { icon: ClipboardCheck, label: "Mock", tone: "success" },
  report: { icon: Flag, label: "Report", tone: "warning" },
};

function ActivityFeed({ items }: { items: ActivityItem[] }) {
  if (items.length === 0) return <Empty>Nothing yet.</Empty>;
  return (
    <ul className="divide-y divide-border">
      {items.map((a, i) => {
        const k = KIND[a.kind] ?? KIND.signup;
        const Icon = k.icon;
        const target =
          a.kind === "mock" && a.ref_id
            ? `/admin/mocks/attempts/${a.ref_id}`
            : a.kind === "report"
              ? "/admin/reports"
              : a.kind === "result" && a.ref_id
                ? `/review/${a.ref_id}`
                : null;
        return (
          <li key={`${a.kind}-${a.ref_id ?? a.user_id}-${i}`} className="flex items-center gap-3 px-4 py-2.5">
            <Icon className="h-4 w-4 shrink-0 text-muted" />
            <Badge tone={k.tone} className="w-16 justify-center">
              {k.label}
            </Badge>
            <div className="min-w-0 flex-1 text-[13px]">
              {a.user_id ? (
                <Link href={`/admin/members/${a.user_id}`} className="font-medium hover:text-primary hover:underline">
                  {a.name || "Unnamed student"}
                </Link>
              ) : (
                <span className="font-medium text-muted">{a.name || "Deleted account"}</span>
              )}
              {a.label && (
                <>
                  <span className="text-muted"> · </span>
                  {target ? (
                    <Link href={target} className="hover:underline">
                      {a.label}
                    </Link>
                  ) : (
                    <span>{a.label}</span>
                  )}
                </>
              )}
              {a.detail && <span className="text-muted"> · {a.detail}</span>}
            </div>
            <time className="shrink-0 text-xs text-muted tabular-nums" dateTime={a.at}>
              {timeAgo(a.at)}
            </time>
            {target && (
              <Link href={target} aria-label="Open" className="text-muted hover:text-foreground">
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
