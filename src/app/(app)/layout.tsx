import { OfferClock } from "@/components/premium/new-year";
import { AppShell } from "@/components/app-shell";
import { PublicShell } from "@/components/public-shell";
import { PremiumWelcome } from "@/components/premium-welcome";
import { TimezoneSync } from "@/components/timezone-sync";
import { getProfile, isDisciplineMember } from "@/lib/auth";
import { PremiumRenewalBanner } from "@/components/premium-renewal-banner";
import { groupOf } from "@/lib/friends";
import { isPremiumActive, membershipStage, trialDaysLeft } from "@/lib/premium";
import { trialEndsAt } from "@/lib/passes";
import { TrialBanner } from "@/components/premium/trial-banner";
import { createClient } from "@/lib/supabase/server";
import type { Notification } from "@/types/database";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Not every page in this group needs an account any more: the reading and
  // listening catalogues and each test's detail page are public, so a visitor
  // arriving from Telegram or a search engine can see what exists before being
  // asked to register. The account-only pages are still guarded — by the proxy
  // (/dashboard, /admin, …) and by requireProfile() inside the pages
  // themselves — so falling through to a public shell here is safe.
  const profile = await getProfile();
  if (!profile) return <OfferClock now={Date.now()}><PublicShell>{children}</PublicShell></OfferClock>;

  const supabase = await createClient();

  // The weekly progress report is built by the cron at
  // /api/cron/weekly-reports (vercel.json: Sundays 17:00 UTC), which calls
  // cron_weekly_reports() for every active user.
  //
  // This layout used to `await rpc("ensure_weekly_report")` here as a lazy
  // fallback, with both callbacks empty — so every authenticated page render
  // blocked on a round trip that duplicated the cron's job and could not
  // report its own failure. `ensure_weekly_report` is left defined in the
  // database; nothing calls it from the app any more.

  // Decides whether the nav shows the Discipline entry at all. Admins always
  // see it (they build the programme); everyone else needs a membership row.
  const discipline =
    profile.role === "admin" ? true : await isDisciplineMember(profile.id);

  const { data: notifications } = await supabase
    .from("notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(12);

  // Members about to lose Premium, or who lost it in the last month, get one
  // slim renewal line. Admins never do: their access does not depend on it.
  const membership = membershipStage(profile.premium_until);
  const renewal =
    profile.role !== "admin" &&
    profile.premium_until &&
    (membership.stage === "expiring" || membership.stage === "lapsed")
      ? { stage: membership.stage, days: membership.days, until: profile.premium_until }
      : null;
  // Friends (0077/0078): when this Premium IS the group's (same end date), the
  // banner talks about the group: the buyer renews it, a member asks the buyer.
  // Looked up only when a banner is due, so ordinary pages pay nothing.
  let renewalGroup: { name: string; buyer: boolean; buyerName: string } | null = null;
  if (renewal) {
    const g = await groupOf(profile.id);
    if (g && Math.abs(new Date(g.expires_at).getTime() - new Date(renewal.until).getTime()) < 86400_000) {
      const b = g.members.find((m) => m.is_owner);
      renewalGroup = { name: g.name, buyer: g.owner_id === profile.id, buyerName: b?.name.split(/\s+/)[0] ?? "the buyer" };
    }
  }

  // 3-day trial (0069): a slim line while it runs. Members and admins never see it.
  const trialEnd = profile.role !== "admin" && !isPremiumActive(profile) && !renewal
    ? await trialEndsAt(profile.id)
    : null;
  const trialDays = trialDaysLeft(trialEnd);

  return (
    <OfferClock now={Date.now()}>
    <AppShell
      profile={profile}
      notifications={(notifications ?? []) as Notification[]}
      discipline={discipline}
    >
      <TimezoneSync current={profile.timezone ?? "UTC"} />
      <PremiumWelcome
        show={profile.premium_announce && isPremiumActive(profile)}
        until={profile.premium_until}
      />
      {renewal && (
        <PremiumRenewalBanner {...renewal} group={renewalGroup} />
      )}
      {trialEnd && Date.parse(trialEnd) > Date.now() - 48 * 3600000 && (
        <TrialBanner days={trialDays} end={trialEnd} />
      )}
      {children}
    </AppShell>
    </OfferClock>
  );
}
