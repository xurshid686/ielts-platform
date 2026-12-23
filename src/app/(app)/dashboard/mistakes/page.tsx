import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { asAnswerKey, asAnswers, isAnswerCorrect } from "@/lib/ielts/grade";
import { DashboardTabs } from "@/components/dashboard/dashboard-tabs";
import { Notebook, type Miss } from "@/components/dashboard/notebook";
import { dayIn } from "@/lib/dashboard-shared";

export default async function Mistakes({searchParams}:{searchParams:Promise<{page?:string}>}) {
  const me=await requireProfile();
  const page=Math.max(1,Math.min(10000,parseInt((await searchParams).page??"1",10)||1));
  const db=await createClient();
  const size=12, start=(page-1)*size;
  const {data,error}=await db.from("results").select("id,test_id,skill,answers,submitted_at")
    .eq("user_id",me.id).in("skill",["reading","listening"]).not("test_id","is",null)
    .order("submitted_at",{ascending:false}).order("id",{ascending:false}).range(start,start+size);
  if(error) throw new Error("Unable to load practice history");
  const attempts=(data??[]).slice(0,size);
  // The service client only sees IDs from this user's submitted attempts.
  const ids=[...new Set(attempts.flatMap(r=>r.test_id?[r.test_id]:[]))];
  const tests=ids.length ? await createAdminClient().from("tests").select("id,title,answer_key").in("id",ids) : null;
  if(tests?.error) throw new Error("Unable to load review details");
  const missed:Miss[]=[];
  let skipped=0;
  for(const r of attempts){
    const t=tests?.data?.find(x=>x.id===r.test_id);
    const key=asAnswerKey(t?.answer_key), answers=asAnswers(r.answers);
    if(!key||!answers||!t){skipped++;continue;}
    const skill=r.skill==="listening"?"listening":"reading";
    for(const q of Object.keys(key).sort((a,b)=>Number(a)-Number(b))){
      const answer=answers[q]??"";
      if(!isAnswerCorrect(key[q],answer,skill)) missed.push({
        attempt:r.id,skill,q,title:t.title,day:dayIn(r.submitted_at,me.timezone),answer,accepted:key[q]
      });
    }
  }
  return <div className="space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">Mistake notebook</h1><DashboardTabs active="mistakes"/>
    </header>
    <p className="text-sm text-muted">{attempts.length ? "Reading and Listening attempts "+(start+1)+"–"+(start+attempts.length) : "No attempts on this page."}
      {skipped>0 && " · "+skipped+" without saved answer details."}</p>
    <Notebook key={me.id+":"+page} account={me.id} rows={missed}/>
    <nav aria-label="Attempts" className="flex flex-wrap justify-between gap-4 text-sm font-semibold text-primary">
      {page>1 && <Link href={"/dashboard/mistakes?page="+(page-1)}>← Newer attempts</Link>}
      <Link href="/reading">Practise Reading</Link><Link href="/listening">Practise Listening</Link>
      {(data?.length??0)>size && <Link href={"/dashboard/mistakes?page="+(page+1)}>Older attempts →</Link>}
    </nav>
  </div>;
}
