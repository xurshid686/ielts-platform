import {requireOwner} from "@/lib/auth";
import {growthEnabled,growthDB,audiences} from "@/lib/dashboard-growth";
import {publishNotice,endNotice} from "@/app/actions/dashboard-growth";
import {CampaignLink} from "@/components/admin/campaign-link";

export default async function Outreach(){
  await requireOwner();
  const db=growthEnabled?growthDB():null;
  const result=db?await Promise.all([
    db.from("dashboard_messages").select("id,body,audience,expires_at").gt("expires_at",new Date().toISOString()).order("created_at",{ascending:false}),
    db.from("dashboard_attribution").select("source,campaign,accounts,buyers,uzs").order("accounts",{ascending:false}).limit(100),
    db.from("dashboard_history").select("id,actor,resource,operation,record_id,occurred_at").order("occurred_at",{ascending:false}).limit(100)
  ]):null;
  const panel="rounded-2xl border border-border bg-surface p-5 space-y-3";
  return <div className="space-y-5">
    <h1 className="text-2xl font-bold">Outreach and history</h1>
    <CampaignLink/>
    {!result||result.some(r=>r.error)?<p role="status" className={panel}>{db?"Unable to read outreach data. Check the optional schema.":"Campaign tracking, announcements and change history are disabled for this environment."}</p>:<>
      <section className={panel}>
        <h2 className="text-lg font-semibold">Tagged registrations</h2>
        <p className="text-sm text-muted">First campaign recorded within a day of signup. Top 100 by accounts. Revenue covers subsequent paid online orders excluding refunded orders.</p>
        <div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-left text-sm">
          <thead><tr>{["Source","Campaign","Accounts","Buyers","UZS"].map(h=><th className="p-2" key={h}>{h}</th>)}</tr></thead>
          <tbody>{result[1].data?.map(r=><tr key={r.source+":"+r.campaign} className="border-t border-border">{[r.source,r.campaign,r.accounts,r.buyers,Number(r.uzs).toLocaleString("en-US")].map((v,i)=><td key={i} className="p-2">{v}</td>)}</tr>)}</tbody>
        </table></div>
        {!result[1].data?.length&&<p>No registrations attributed yet.</p>}
      </section>
      <section className={panel}>
        <h2 className="text-lg font-semibold">Dashboard announcements</h2>
        <p className="text-sm text-muted">Shown for seven days to qualifying students. Each student sees up to three recent announcements. No email or Telegram broadcast.</p>
        <form action={publishNotice} className="grid gap-3">
          <select name="audience" className="rounded-lg border border-border bg-surface p-2" aria-label="Audience" defaultValue="expiring">
            {audiences.map((v,i)=><option key={v} value={v}>{["Everyone","Joined in the last 7 days","Premium ends within 7 days","Inactive for 14 days"][i]}</option>)}
          </select>
          <textarea className="rounded-lg border border-border bg-surface p-3" name="body" required maxLength={350} placeholder="Announcement" aria-label="Announcement"/>
          <label className="text-sm"><input type="checkbox" required name="confirmed"/> I checked the audience and text.</label>
          <button className="justify-self-start rounded-lg bg-primary px-4 py-2 text-primary-foreground">Publish to dashboard</button>
        </form>
        {result[0].data?.map(m=><form key={m.id} action={endNotice} className="flex items-center justify-between gap-3 border-t border-border py-3">
          <input type="hidden" name="id" value={m.id}/><p className="min-w-0 break-words"><strong>{m.audience}</strong> · {m.body}</p><button className="shrink-0 text-sm text-primary">End now</button>
        </form>)}
      </section>
      <section className={panel}>
        <h2 className="text-lg font-semibold">Recent changes</h2>
        <p className="text-sm text-muted">Last 100 tracked membership, test and announcement changes. Service operations may have no identifiable actor.</p>
        {result[2].data?.map(r=><div key={r.id} className="break-words border-t border-border pt-3 text-sm">
          <strong>{r.operation} · {r.resource}</strong> · {new Date(r.occurred_at).toISOString().slice(0,16).replace("T"," ")} UTC
          <p className="text-xs text-muted">Record {r.record_id} · Actor {r.actor??"unattributed"}</p>
        </div>)}
        {!result[2].data?.length&&<p>No tracked changes yet.</p>}
      </section>
    </>}
  </div>;
}
