import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function ContinueWriting({userId}:{userId:string}){
  const {data}=await createAdminClient().from("writing_practice_attempts")
    .select("practice_id,kind,word_count,word_count2").eq("user_id",userId)
    .is("submitted_at",null).order("started_at",{ascending:false}).limit(1).maybeSingle();
  if(!data)return null;
  return <Link href={"/writing/practice/"+data.practice_id+"?kind="+encodeURIComponent(data.kind)} prefetch={false} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/5 p-4">
    <span className="font-semibold">Continue Writing · {data.kind==="full"?"Full test":data.kind==="task1"?"Task 1":"Task 2"}</span>
    <span className="text-sm text-primary">{(data.word_count??0)+(data.word_count2??0)} words saved →</span>
  </Link>;
}
export async function LatestReport({userId}:{userId:string}){
  const db=await createClient();
  const {data}=await db.from("weekly_reports").select("id,period_start,period_end,tests_completed,best_band")
    .eq("user_id",userId).order("period_end",{ascending:false}).limit(1).maybeSingle();
  if(!data)return null;
  return <Link href={"/reports/"+data.id} className="rounded-xl border border-border bg-surface p-5 shadow-soft">
    <p className="text-xs text-muted">{data.period_start} – {data.period_end}</p>
    <h2 className="my-2 font-semibold">Weekly report · {data.tests_completed} tests</h2>
    {data.best_band!=null&&<p className="text-sm">Best band {data.best_band}</p>}
    <p className="mt-3 text-sm font-semibold text-primary">Read report →</p>
  </Link>;
}
