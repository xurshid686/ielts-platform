import { requireAdmin } from "@/lib/auth";
import { listReports, reportStatusCounts } from "@/lib/test-reports";
import { AdminReports } from "@/components/admin/admin-reports";
import { PageHeader } from "@/components/admin/ui/primitives";
import { REPORT_FIXED_XP, type ReportStatus } from "@/lib/test-reports-shared";

export const metadata = { title: "Problem reports" };

const STATUSES: ReportStatus[] = ["open", "fixed", "dismissed"];

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireAdmin();
  const { status: raw } = await searchParams;
  const status = (STATUSES as string[]).includes(raw ?? "") ? (raw as ReportStatus) : "open";
  const [reports, counts] = await Promise.all([listReports(status), reportStatusCounts()]);
  return (
    <div className="space-y-5">
      <PageHeader
        title="Problem reports"
        description={
          <>
            Sent by students from the test player. <b>Fixed</b> gives the student +{REPORT_FIXED_XP} XP and a thank-you
            (once). <b>Not a problem</b> closes it quietly.
          </>
        }
      />
      <AdminReports status={status} counts={counts} reports={reports} />
    </div>
  );
}
