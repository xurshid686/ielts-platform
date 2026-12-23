import type { SeriesPoint } from "./admin/stats-shared";

export function groupSeries(series:SeriesPoint[],unit:string){
  const buckets=new Map<string,{revenue:number;paid:number;results:number;signups:number}>();
  for(const row of series){
    const d=new Date(row.day+"T00:00:00Z");
    if(unit==="Week")d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);
    const key=unit==="Month"?row.day.slice(0,7):d.toISOString().slice(0,10);
    const x=buckets.get(key)??{revenue:0,paid:0,results:0,signups:0};
    for(const metric of ["revenue","paid","results","signups"] as const)x[metric]+=Number(row[metric])||0;
    buckets.set(key,x);
  }
  const rows=[...buckets].sort(([a],[b])=>b.localeCompare(a));

  return rows;
}

export const audiences=["all","new","expiring","inactive"] as const;
export function audiencesFor(profile:{created_at:string;premium_until:string|null;last_activity_date:string|null},now:number){
  const groups=["all"];
  const day=86400000;
  if(Date.parse(profile.created_at)>now-7*day)groups.push("new");
  const end=Date.parse(profile.premium_until??"");
  if(end>now&&end<=now+7*day)groups.push("expiring");
  if(Date.parse(profile.last_activity_date??profile.created_at)<now-14*day)groups.push("inactive");
  return groups;
}


export function practiceWindow(today:string,days:string[],exam:string){
  const base=Date.parse(today);
  const week=Array.from({length:7},(_,i)=>new Date(base+(i-6)*86400000).toISOString().slice(0,10));
  const done=week.filter(d=>days.includes(d)).length;
  const left=exam?Math.round((Date.parse(exam)-base)/86400000):NaN;
  return {week,done,left};
}
