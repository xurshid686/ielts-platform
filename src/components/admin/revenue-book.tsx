"use client";
import { groupSeries } from "@/lib/dashboard-summary";
import { useState } from "react";
import type { SeriesPoint } from "@/lib/admin/stats-shared";

export function RevenueBook({series}:{series:SeriesPoint[]}){
  const [unit,setUnit]=useState("Week");
  const rows=groupSeries(series,unit);
  const heads=["Period start","Signups","Tests","Orders","Online UZS"];
  const csv=[heads,...rows.map(([date,x])=>[date,x.signups,x.results,x.paid,x.revenue])].map(r=>r.join(",")).join("\r\n");
  return <details className="rounded-xl border border-border bg-surface p-4">
    <summary className="cursor-pointer font-semibold">Revenue and activity breakdown</summary>
    <div className="my-3 flex flex-wrap items-center gap-2">
      {["Day","Week","Month"].map(u=><button key={u} aria-pressed={unit===u} onClick={()=>setUnit(u)} className={"rounded-lg px-3 py-2 text-sm "+(unit===u?"bg-primary text-primary-foreground":"bg-surface-2")}>{u}</button>)}
      <a download={"online-"+unit+".csv"} href={"data:text/csv;charset=utf-8,"+encodeURIComponent(csv)} className="ml-auto text-sm font-medium text-primary">Download CSV ↓</a>
    </div>
    <p className="mb-3 text-xs text-muted">Selected dates only. Weeks start Monday. First and last periods may be partial. Excludes offline payments.</p>
    <div className="max-h-80 overflow-auto"><table className="w-full whitespace-nowrap text-right text-sm">
      <thead className="sticky top-0 bg-surface-2"><tr>{heads.map(h=><th className="p-2 first:text-left" key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map(([date,x])=><tr key={date} className="border-t border-border"><th className="p-2 text-left font-medium">{date}</th>
        {[x.signups,x.results,x.paid,x.revenue].map((n,i)=><td key={i} className="p-2">{n.toLocaleString("en-US")}</td>)}</tr>)}</tbody>
    </table></div>
  </details>;
}
