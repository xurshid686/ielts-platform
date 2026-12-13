import { requireOwner } from "@/lib/auth";
import { PageHeader } from "@/components/admin/ui/primitives";
import { createClient } from "@/lib/supabase/server";
import { AdminTeam } from "@/components/admin/admin-team";
import type { Profile } from "@/types/database";

export default async function AdminTeamPage() {
  const me = await requireOwner();
  const supabase = await createClient();

  const { data } = await supabase
    .from("profiles")
    .select("id, email, name, role")
    .eq("role", "admin")
    .order("created_at", { ascending: true });

  const admins = ((data ?? []) as Pick<Profile, "id" | "email" | "name">[]).map((a) => ({
    id: a.id,
    email: a.email,
    name: a.name,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Admins"
        description="Grant or revoke admin access by email. New admins are notified automatically."
      />

      <AdminTeam admins={admins} selfId={me.id} />
    </div>
  );
}
