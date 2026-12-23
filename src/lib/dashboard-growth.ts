import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SupabaseClient } from "@supabase/supabase-js";

// Optional schema. Call only from owner handlers or with an authenticated student's own ID.
export const growthEnabled = process.env.DASHBOARD_GROWTH==="1";
export function growthDB(){
  if(!growthEnabled)throw new Error("Dashboard extension disabled");
  return createAdminClient() as unknown as SupabaseClient;
}
export { audiences, audiencesFor } from "./dashboard-summary";
