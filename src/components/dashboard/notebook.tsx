"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

export type Miss={attempt:string;skill:string;q:string;title:string;day:string;answer:string;accepted:string[]};
const id=(r:Miss)=>r.attempt+":"+r.q;
function listen(fn:()=>void){
  window.addEventListener("storage",fn);window.addEventListener("review-change",fn);
  return ()=>{window.removeEventListener("storage",fn);window.removeEventListener("review-change",fn);};
}
export function Notebook({account,rows}:{account:string;rows:Miss[]}){
  const [filter,setFilter]=useState("All");
  const [query,setQuery]=useState("");
  const key="mock-reviewed:"+account;
  const stored=useSyncExternalStore(listen,()=>{try{return localStorage.getItem(key)||"[]";}catch{return "[]";}},()=>"[]");
  const reviewed=new Set<string>();
  try{for(const k of JSON.parse(stored))reviewed.add(k);}catch{/* Ignore invalid local preferences. */}
  const matches=rows.filter(r=>(filter==="All"|| (filter==="To revise"?!reviewed.has(id(r)):filter==="Blank"?!r.answer.trim():r.skill===filter.toLowerCase()))&&r.title.toLowerCase().includes(query.trim().toLowerCase()));
  function toggle(r:Miss){
    const next=new Set(reviewed);
    if(next.has(id(r)))next.delete(id(r));else next.add(id(r));
    try{localStorage.setItem(key,JSON.stringify([...next]));window.dispatchEvent(new Event("review-change"));}
    catch{window.alert("Unable to save progress on this device.");}
  }
  return <section className="rounded-2xl border border-border bg-surface shadow-soft">
    <div className="space-y-3 p-4 sm:p-6">
      <h2 className="text-lg font-semibold">{rows.filter(r=>reviewed.has(id(r))).length} of {rows.length} reviewed on this page</h2>
      <p className="text-sm text-muted">Recall the answer before opening a question. Review marks stay on this device.</p>
      <div className="flex flex-wrap gap-2">{["All","To revise","Reading","Listening","Blank"].map(f=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)} className={"min-h-10 rounded-lg px-3 text-sm "+(filter===f?"bg-primary text-primary-foreground":"bg-surface-2")}>{f}</button>)}
        <input type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label="Search tests on this page" placeholder="Search by test title" className="min-h-10 min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 text-sm"/>
      </div>
    </div>
    {!matches.length && <p role="status" className="p-5 text-sm">{rows.length?"No matching questions.":"No recorded mistakes on this page."}</p>}
    {matches.map(r=><details key={id(r)} className="border-t border-border px-4 sm:px-6">
      <summary className="cursor-pointer py-4 text-sm font-medium"><span className="mr-2 text-primary">{reviewed.has(id(r))?"✓ ":""}Q{r.q}</span>{r.title} <span className="text-xs text-muted">· {r.skill} · {r.day}</span></summary>
      <div className="grid gap-3 break-words rounded-xl bg-surface-2 p-4 text-sm sm:grid-cols-2">
        <p><span className="block text-xs text-muted">Your answer</span>{r.answer.trim()||"Blank"}</p>
        <p><span className="block text-xs text-muted">Accepted answers</span>{r.accepted.join(" / ")}</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm font-semibold text-primary">
        <Link href={"/review/"+r.attempt}>Full review →</Link>
        <button className="min-h-10 rounded-lg border border-border px-3" onClick={()=>toggle(r)}>{reviewed.has(id(r))?"Mark for revision":"Mark reviewed"}</button>
      </div>
    </details>)}
  </section>;
}
