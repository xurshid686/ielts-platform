import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { loadTestStats } from "@/lib/admin/stats";
import { testTitle,testCanonical,testDescription,type SeoTest } from "@/lib/seo";

type Params=Promise<{q?:string;filter?:string;page?:string}>;
export default async function Health({searchParams}:{searchParams:Params}){
  await requireAdmin();
  const db=await createClient();
  const {q="",filter="all",page="1"}=await searchParams;
  const [catalogue,stats]=await Promise.all([
    fetchAll<SeoTest & {track:string|null}>("public tests",(from,to)=>db.from("tests")
      .select("id,slug,title,subtitle,skill,kind,tier,passage,total,question_types,track")
      .in("skill",["reading","listening"]).order("id").range(from,to)),loadTestStats()
  ]);
  const tests=catalogue.filter(t=>(t.track??"regular")==="regular");
  const counts=new Map<string,number>();
  for(const t of tests){const k=testTitle(t).trim().toLowerCase();counts.set(k,(counts.get(k)??0)+1);}
  const all=tests.map(t=>{
    const title=testTitle(t);
    const stat=stats.get(t.id);
    return {t,title,stat,duplicate:(counts.get(title.trim().toLowerCase())??0)>1,
      reports:stat?.open_reports??0,missing:!t.question_types?.length};
  }).sort((a,b)=>b.reports-a.reports||a.title.localeCompare(b.title));
  const groups=[
    ["all","All public tests",all.length],["reports","Open reports",all.filter(x=>x.reports).length],
    ["duplicate","Repeated search titles",all.filter(x=>x.duplicate).length],["missing","No question tags",all.filter(x=>x.missing).length]
  ] as const;
  const items=all.filter(x=>(filter==="reports"?x.reports:filter==="duplicate"?x.duplicate:filter==="missing"?x.missing:true)
    && (x.t.title+" "+x.title+" "+x.t.id).toLowerCase().includes(String(q).trim().toLowerCase()));
  const pages=Math.max(1,Math.ceil(items.length/25)),current=Math.min(pages,Math.max(1,parseInt(page,10)||1));
  const url=(f:string,p:number)=>"/admin/health?"+new URLSearchParams({filter:f,page:String(p),q:String(q)});
  return <div className="space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">Catalogue health</h1>
      <div className="flex flex-wrap gap-4 text-sm text-primary"><Link href="/admin/tests">Edit tests</Link><Link href="/admin/reports">Resolve reports</Link><a href="https://search.google.com/search-console?resource_id=https%3A%2F%2Fmockonline.uz%2F">Search Console ↗</a></div>
    </header>
    <p className="text-sm text-muted">Public Reading and Listening tests. Preview text uses catalogue metadata. Google chooses what appears in search.</p>
    <nav className="grid grid-cols-2 gap-3 lg:grid-cols-4">{groups.map(([key,label,n])=><Link key={key} href={url(key,1)} className={"rounded-xl border p-4 "+(key===filter?"border-primary bg-primary/5":"border-border bg-surface")}>
      <strong className="block text-xl">{n}</strong><span className="text-sm">{label}</span></Link>)}</nav>
    <form className="flex flex-wrap gap-2"><input name="filter" type="hidden" value={filter}/>
      <input name="q" type="search" aria-label="Title or test ID" placeholder="Title or test ID" defaultValue={q} className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-3"/>
      <button className="rounded-lg bg-primary px-4 py-2 text-primary-foreground">Search</button>
    </form>
    <div className="divide-y divide-border rounded-xl border border-border bg-surface">
      {!items.length && <p className="p-4">No matching tests.</p>}
      {items.slice((current-1)*25,current*25).map(({t,title,reports,stat,duplicate,missing})=><article key={t.id} className="space-y-2 p-4">
        <a className="break-words font-semibold text-primary hover:underline" href={testCanonical(t)}>{title} ↗</a>
        <p className="text-sm text-muted">{testDescription(t)}</p>
        <p className="text-xs">{stat?.attempts??0} attempts · {reports} open reports {duplicate?" · Repeated title":""} {missing?" · Missing question tags":""}</p>
      </article>)}
    </div>
    <nav className="flex justify-between gap-4 text-sm">{current>1&&<Link href={url(filter,current-1)}>← Previous</Link>}<span>{current} / {pages}</span>{current<pages&&<Link href={url(filter,current+1)}>Next →</Link>}</nav>
  </div>;
}
