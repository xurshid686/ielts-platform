import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") !== "same-origin") {
    return new Response(null, { status: 403 });
  }
  const step = new URL(request.url).searchParams.get("step");
  if (!step || !["prices", "open", "telegram", "online"].includes(step)) {
    return new Response(null, { status: 400 });
  }
  const db = await createClient();
  // The RPC uses the current session and skips admins. Remove the cast after type generation.
  const client = db as unknown as {
    rpc(name: "note_checkout", args: { p_step: string }): PromiseLike<{ error: unknown }>;
  };
  const { error } = await client.rpc("note_checkout", { p_step: step });
  return new Response(null, { status: error ? 503 : 204 });
}
