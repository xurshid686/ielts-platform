import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SupabaseClient } from "@supabase/supabase-js";

// Optional schema. Call only from owner handlers or with an authenticated student's own ID.
export const growthEnabled = process.env.DASHBOARD_GROWTH==="1";
export function growthDB(){
  if(!growthEnabled)throw new Error("Dashboard extension disabled");
  return createAdminClient() as unknown as SupabaseClient;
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
