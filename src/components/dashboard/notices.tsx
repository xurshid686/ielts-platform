import {growthDB,audiencesFor} from "@/lib/dashboard-growth";
import {requireProfile} from "@/lib/auth";

export async function Notices(){
  const me=await requireProfile();
  const {data}=await growthDB().from("dashboard_messages").select("id,body")
    .gt("expires_at",new Date().toISOString()).in("audience",audiencesFor(me,Date.now()))
    .order("created_at",{ascending:false}).limit(3);
  if(!data?.length)return null;
  return <aside aria-label="Announcements" className="space-y-2">{data.map(r=>
    <p key={r.id} className="break-words rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">{r.body}</p>)}</aside>;
}
