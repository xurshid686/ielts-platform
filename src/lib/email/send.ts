import { reminderPrices } from "../new-year";
// Transactional email via Resend (https://resend.com). Server-only.
//
// Needs RESEND_API_KEY. EMAIL_FROM should be an address on a domain verified in
// Resend (e.g. "MockOnline <results@mockonline.uz>"). Without a verified domain
// Resend's onboarding sender only delivers to your own Resend account address —
// fine for testing, useless for students.
//
// Every sender degrades gracefully: with no RESEND_API_KEY it returns
// { sent: false } instead of throwing, so the calling action still succeeds. A
// released result must never depend on an email provider being up.
//
// The HTML lives in ./mock-templates.ts, which imports nothing and is unit
// tested; this module is the transport and the branding.
import "server-only";

import { CONTACT_TELEGRAM_URL, SITE_NAME, SITE_URL } from "@/lib/site";
import {
  buildAdminPromotionEmail,
  buildMockReceiptEmail,
  buildMockResultEmail,
  buildWritingCheckEmail,
  type Brand,
  type ReceiptEmailInput,
  type ResultEmailInput,
  type WritingCheckEmailInput,
} from "./mock-templates";
import {
  buildFriendsInviteEmail,
  buildInactiveEmail,
  buildPremiumExpiringEmail,
  buildStreakEmail,
  buildWeeklyReportEmail,
} from "./reminder-templates";

/** Overridable so an end-to-end run can point the sender at a local recorder. */
const API_BASE = (process.env.RESEND_BASE_URL || "https://api.resend.com").replace(/\/+$/, "");

/**
 * The base every link in an email is built from. SITE_URL is the canonical
 * public address and is inlined at BUILD time, so a dev-preview build would send
 * students to production; EMAIL_LINK_BASE overrides it at RUN time. One constant
 * for the body and the footer, so they can never disagree.
 */
export const EMAIL_BASE_URL = (process.env.EMAIL_LINK_BASE || SITE_URL).replace(/\/+$/, "");

const BRAND: Brand = { name: SITE_NAME, url: EMAIL_BASE_URL, contactUrl: CONTACT_TELEGRAM_URL };

/** `id` is Resend's own email id — the key a delivery webhook is matched on (0056). */
export type SendResult = { sent: boolean; id?: string; error?: string };

export type Attachment = {
  filename: string;
  /** Raw bytes; base64-encoded on the way out. */
  content: Uint8Array;
};

/** True when email is configured at all, so the panel can say so rather than guess. */
export function emailConfigured(): boolean {
  return !!process.env.RESEND_API_KEY;
}

async function sendEmail(opts: {
  to: string;
  subject: string;
  html: string;
  attachments?: Attachment[];
  /** Extra message headers (the reminders' List-Unsubscribe pair). */
  headers?: Record<string, string>;
}): Promise<SendResult> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { sent: false, error: "Email isn't configured (no RESEND_API_KEY)." };
  const from = process.env.EMAIL_FROM || `${SITE_NAME} <onboarding@resend.dev>`;
  const to = opts.to.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return { sent: false, error: `Not a valid address: ${to}` };

  try {
    const res = await fetch(`${API_BASE}/emails`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [to],
        subject: opts.subject,
        html: opts.html,
        ...(opts.headers ? { headers: opts.headers } : {}),
        ...(opts.attachments?.length
          ? {
              attachments: opts.attachments.map((a) => ({
                filename: a.filename,
                content: Buffer.from(a.content).toString("base64"),
              })),
            }
          : {}),
      }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      return { sent: false, error: `Resend ${res.status}: ${detail.slice(0, 200)}` };
    }
    const body = (await res.json().catch(() => null)) as { id?: unknown } | null;
    return { sent: true, id: typeof body?.id === "string" ? body.id : undefined };
  } catch (e) {
    return { sent: false, error: e instanceof Error ? e.message : "Email failed" };
  }
}

/** Notifies a user that they've been granted admin access. */
export function sendAdminPromotionEmail(to: string, name?: string | null): Promise<SendResult> {
  const { subject, html } = buildAdminPromotionEmail(BRAND, name);
  return sendEmail({ to, subject, html });
}

/** The released mock result, with the results paper attached (0055). */
export function sendMockResultEmail(
  input: ResultEmailInput & { to: string; pdf?: Attachment },
): Promise<SendResult> {
  const { subject, html } = buildMockResultEmail(BRAND, { ...input, attached: !!input.pdf });
  return sendEmail({ to: input.to, subject, html, attachments: input.pdf ? [input.pdf] : [] });
}

/** An AI writing check, with the student's report attached (0064). Transactional. */
export function sendWritingCheckEmail(
  input: Omit<WritingCheckEmailInput, "logoUrl"> & { to: string; pdf: Attachment },
): Promise<SendResult> {
  const { subject, html } = buildWritingCheckEmail(BRAND, { ...input, logoUrl: `${EMAIL_BASE_URL}/logo.png` });
  return sendEmail({ to: input.to, subject, html, attachments: [input.pdf] });
}

/** "We have your mock" — sent when the student finishes, with no scores. */
export function sendMockReceiptEmail(input: ReceiptEmailInput & { to: string }): Promise<SendResult> {
  const { subject, html } = buildMockReceiptEmail(BRAND, input);
  return sendEmail({ to: input.to, subject, html });
}

/** The four reminders (0061). Which one, and its numbers, come from lib/reminder-email.ts. */
export type ReminderEmail =
  | { kind: "streak"; streak: number }
  | { kind: "inactive"; everPractised: boolean }
  | { kind: "weekly_report"; tests: number; avgBand: number | null; bestBand: number | null; ratingDelta: number | null; reportId: string }
  | {
      kind: "premium_expiring";
      stage: "before" | "after";
      endsOn: string;
      /** Friends (0078): this Premium is a group's, ending the same day. */
      group?: { name: string; buyer: boolean; buyerName: string } | null;
    };

/**
 * One reminder email. Every one carries the unsubscribe link in its footer AND
 * the List-Unsubscribe header pair, which is what puts the mail client's own
 * "Unsubscribe" button next to the sender (POST /api/unsubscribe answers it).
 */
export function sendReminderEmail(
  to: string,
  who: { name?: string | null; unsubscribeToken: string },
  email: ReminderEmail,
): Promise<SendResult> {
  const unsubscribeUrl = `${EMAIL_BASE_URL}/unsubscribe/${who.unsubscribeToken}`;
  const common = { name: who.name, unsubscribeUrl };
  const built =
    email.kind === "streak"
      ? buildStreakEmail(BRAND, { ...common, streak: email.streak })
      : email.kind === "inactive"
        ? buildInactiveEmail(BRAND, { ...common, everPractised: email.everPractised })
        : email.kind === "weekly_report"
          ? buildWeeklyReportEmail(BRAND, {
              ...common,
              tests: email.tests,
              avgBand: email.avgBand,
              bestBand: email.bestBand,
              ratingDelta: email.ratingDelta,
              reportUrl: `${EMAIL_BASE_URL}/reports/${email.reportId}`,
            })
          : buildPremiumExpiringEmail(BRAND, {
              ...common,
              stage: email.stage,
              endsOn: email.endsOn,
              priceLine: reminderPrices(Date.now()),
              group: email.group ?? null,
            });
  return sendEmail({
    to,
    subject: built.subject,
    html: built.html,
    headers: {
      "List-Unsubscribe": `<${EMAIL_BASE_URL}/api/unsubscribe?token=${who.unsubscribeToken}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  });
}

/** A Friends group invitation (0078). Transactional, so no List-Unsubscribe. */
export function sendFriendsInviteEmail(input: {
  to: string;
  name?: string | null;
  inviter: string;
  groupName: string;
  expiresOn: string;
}): Promise<SendResult> {
  const { subject, html } = buildFriendsInviteEmail(BRAND, {
    ...input,
    acceptUrl: `${EMAIL_BASE_URL}/premium/group/invites`,
  });
  return sendEmail({ to: input.to, subject, html });
}
