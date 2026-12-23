import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
import { secretsMatch } from "@/lib/telegram/auth";
import {
  buildDaily,
  dailyRecipients,
  disableDailyForUser,
  loadReadingCatalogue,
  markDailySent,
  tashkentDay,
} from "@/lib/student-bot";
import { sendStudentText, studentBotConfigured } from "@/lib/telegram/student-api";
import { startTestKeyboard } from "@/lib/telegram/bot-copy";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return secretsMatch(req.headers.get("authorization") ?? "", `Bearer ${secret}`);
}

// Daily at 05:00 UTC (10:00 Tashkent), vercel.json. One test per linked
// student with the daily push on. `last_daily` makes a second run on the same
// day send nothing. ?dry=1 builds every message and sends none.
export async function GET(req: Request) {
  if (!authorized(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  if (!studentBotConfigured()) return NextResponse.json({ ok: true, configured: false });
  const dry = new URL(req.url).searchParams.get("dry") === "1";
  const started = Date.now();
  const day = tashkentDay();
  const catalogue = await loadReadingCatalogue();
  const out = { recipients: 0, sent: 0, skipped: 0, blocked: 0, failed: 0, nothing: 0, dry };

  for (const r of await dailyRecipients()) {
    out.recipients++;
    if (r.last_daily === day) {
      out.skipped++;
      continue;
    }
    if (Date.now() - started > 240_000) break; // stay inside maxDuration
    const msg = await buildDaily(r.user_id, catalogue);
    if (!msg) {
      out.nothing++;
      continue;
    }
    if (dry) {
      out.sent++;
      continue;
    }
    // A Mini App button: the paper opens inside Telegram, signed in (/tg). English, like the text:
    // a cron has no update to read the student's app language from.
    let text = msg.text;
    // Optional Monday summary, in the existing opted-in daily message only.
    if(process.env.TELEGRAM_WEEKLY_SUMMARY==="1" && new Date(day+"T00:00:00Z").getUTCDay()===1){
      const since=new Date(Date.parse(day+"T00:00:00+05:00")-7*86400000).toISOString();
      const {data}=await createAdminClient().from("weekly_reports").select("id,tests_completed")
        .eq("user_id",r.user_id).gte("created_at",since).order("created_at",{ascending:false}).limit(1).maybeSingle();
      if(data)text+="\n\nWeekly report · "+data.tests_completed+" tests\n"+SITE_URL+"/reports/"+data.id;
    }
    const res = await sendStudentText(r.chat_id, text, startTestKeyboard("en", SITE_URL, msg.path));
    if (res.ok) {
      out.sent++;
      await markDailySent(r.user_id, day);
    } else if (res.code === 403) {
      // The student blocked the bot: stop rather than retry forever.
      out.blocked++;
      await disableDailyForUser(r.user_id);
    } else {
      out.failed++;
    }
    await new Promise((s) => setTimeout(s, 50)); // ~20 msg/s, under Telegram's 30/s
  }
  return NextResponse.json({ ok: true, ...out });
}
