"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  clearResultEmailStamp,
  emailMockReceipt,
  emailMockResult,
  emailMockResults,
  retryFailedResultEmails,
} from "@/lib/mock-email";
import {
  addWritingViolation,
  beginSection,
  beginWriting,
  getMock,
  markVideoDone,
  saveSectionDraft,
  saveVideoProgress,
  saveWriting,
  sectionView,
  startAttempt,
  submitRequest,
  submitSection,
  type BeginSectionResult,
  type BeginWritingResult,
  type WritingSaveResult,
  type WritingViolationResult,
} from "@/lib/mock";
import {
  approveRequest,
  bulkApprove,
  bulkRelease,
  cancelAttempt,
  closeMockSession,
  deleteMock,
  duplicateMock,
  grantByEmail,
  gradeWriting,
  recordSelfTest,
  rejectRequest,
  releaseAttempt,
  resetAttempt,
  removeTask1Image,
  reopenMockSession,
  reprofilePaper,
  saveMock,
  selfJoinMock,
  setMockPublished,
  setMockVideo,
  setPaperDefaultMinutes,
  startMockSession,
  uploadMockPaper,
  unreleaseAttempt,
  uploadTask1Image,
  type BulkOutcome,
  type MockInput,
  type PaperUploadResult,
} from "@/lib/mock-admin";
import { MAX_REQUEST_MESSAGE, SECTION_ORDER, WRITING_MAX_VIOLATIONS, type MockSection } from "@/lib/mock-shared";
import { notifyMockFinished, notifyMockJoined, notifyMockRequest } from "@/lib/telegram/notify";
import { isPremiumActive } from "@/lib/premium";
import { clearResultSmsStamp, smsMockResult, smsMockResults } from "@/lib/mock-sms";
import { normalizeUzPhone } from "@/lib/sms/format";

// Server actions for the Mock exam section (migration 0050).
//
// The rules live in @/lib/mock, which is service-role and authorisation-free by
// design. These are the doors: each establishes WHO is asking — the verified
// session for a student, assertAdmin() for the owner — then calls the library.
// The user id always comes from the session, never from the caller.
//
// Note what the student actions return: `{ ok }` and an error, never a score.
// A mock result reaches the browser only through /mock/[id]/result, and only
// once released.

export type MockActionResult = { ok: true } | { ok: false; error: string };

async function sessionUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

async function assertAdmin() {
  const { supabase, user } = await sessionUser();
  if (!user) return { user: null, ok: false as const, error: "Not signed in." };
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if ((data as { role?: string } | null)?.role !== "admin") {
    return { user, ok: false as const, error: "Admins only." };
  }
  return { user, ok: true as const, error: null };
}

function refreshStudent(mockId?: string) {
  revalidatePath("/mock");
  if (mockId) revalidatePath(`/mock/${mockId}`);
}

function refreshAdmin() {
  revalidatePath("/admin/mocks");
  revalidatePath("/admin");
  revalidatePath("/mock");
}

// --------------------------------------------------------------- the student

export async function requestMock(mockId: string, message: string): Promise<MockActionResult> {
  const { supabase, user } = await sessionUser();
  if (!user) return { ok: false, error: "Sign in to request a mock." };

  const note = String(message ?? "").slice(0, MAX_REQUEST_MESSAGE);
  const res = await submitRequest(user.id, mockId, note);
  if (!res.ok) return res;

  const [{ data: prof }, mock] = await Promise.all([
    supabase.from("profiles").select("name, email").eq("id", user.id).maybeSingle(),
    getMock(mockId),
  ]);
  const who = (prof as { name?: string | null; email?: string | null } | null) ?? {};

  // After the response: an unreachable Telegram can neither delay nor fail the request.
  after(() =>
    notifyMockRequest({
      requestId: res.id,
      name: who.name ?? null,
      email: who.email ?? user.email ?? null,
      mockTitle: mock?.title ?? "a mock",
      message: note.trim(),
    }),
  );

  refreshStudent(mockId);
  revalidatePath("/admin/mocks");
  return { ok: true };
}

/**
 * A PREMIUM member takes a place directly — no request, no approval (owner,
 * 2026-09-18). Free students still go through requestMock. Membership is read
 * here with the service role from the verified session, never from the client.
 */
export async function joinMock(mockId: string): Promise<MockActionResult> {
  const { user } = await sessionUser();
  if (!user) return { ok: false, error: "Sign in to join a mock." };

  const { data: prof } = await createAdminClient()
    .from("profiles")
    .select("name, email, premium_until")
    .eq("id", user.id)
    .maybeSingle();
  const who = (prof as { name?: string | null; email?: string | null; premium_until?: string | null } | null) ?? {};
  if (!isPremiumActive({ premium_until: who.premium_until ?? null })) {
    return { ok: false, error: "Premium members only — send a request instead." };
  }

  const res = await selfJoinMock(user.id, mockId);
  if (!res.ok) return res;

  const mock = await getMock(mockId);
  after(() =>
    notifyMockJoined({
      name: who.name ?? null,
      email: who.email ?? user.email ?? null,
      mockTitle: mock?.title ?? "a mock",
    }),
  );

  refreshStudent(mockId);
  revalidatePath("/admin/mocks");
  return { ok: true };
}

/**
 * `phone` is the OPTIONAL number for an SMS of the result (0071): undefined
 * leaves the profile alone, "" clears it, anything else must be an Uzbek
 * mobile. It is the student's own field, so it goes through their own client
 * (profiles_update_self), like setTargetBand.
 */
export async function beginMock(mockId: string, phone?: string | null): Promise<MockActionResult> {
  const { supabase, user } = await sessionUser();
  if (!user) return { ok: false, error: "Sign in first." };
  if (phone !== undefined) {
    const digits = (phone ?? "").replace(/\D/g, "");
    const empty = digits === "" || digits === "998"; // a bare "+998" prefix counts as empty
    const normalized = empty ? null : normalizeUzPhone(digits);
    if (!empty && !normalized) {
      return { ok: false, error: "That phone number doesn't look right. Enter 9 digits after +998, or leave it empty." };
    }
    const { error } = await supabase
      .from("profiles")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- phone (0071) is not in the generated types yet
      .update({ phone: normalized } as any)
      .eq("id", user.id);
    if (error) console.error("[beginMock] phone save failed", error.message);
  }
  const res = await startAttempt(user.id, mockId);
  if (res.ok) refreshStudent(mockId);
  return res;
}

const isSection = (s: unknown): s is MockSection => (SECTION_ORDER as unknown[]).includes(s);

export type SectionDescriptor =
  | { ok: true; phase: "video" | "ready" | "active"; minutes: number; video: { url: string; duration: number } | null; videoPos: number; blocked: string | null }
  | { ok: false; error: string };

/**
 * Everything the client needs to OPEN the next section, without a page render
 * (2026-09-17). The between-sections menu calls this while the student reads it,
 * so "Continue to Reading" has nothing left to wait for.
 *
 * Read-only: it starts no clock and writes nothing. The fields are ALLOWLISTED
 * by hand — never spread `view`, which would be a route for a paper, a writing
 * prompt or a key to reach the browser early. `sectionView` re-checks admission
 * and that this really is the student's next section, so a stale menu cannot
 * open something out of order.
 *
 * Deliberately NOT a route prefetch: rendering a section page calls
 * `startSection`/`startWriting`, which record a reload — and a reload is one of
 * the three violations that auto-submit Writing.
 */
export async function nextSectionDescriptor(mockId: string, section: MockSection): Promise<SectionDescriptor> {
  const { user } = await sessionUser();
  if (!user) return { ok: false, error: "Your session expired. Sign in again." };
  if (!isSection(section)) return { ok: false, error: "Unknown section." };
  const view = await sectionView(user.id, mockId, section);
  if (!view.ok) return { ok: false, error: view.error };
  return {
    ok: true,
    phase: view.phase,
    minutes: view.minutes,
    video: view.video ? { url: view.video.url, duration: view.video.duration } : null,
    videoPos: view.videoPos,
    blocked: view.blocked,
  };
}

/**
 * Instruction video progress (0054). No revalidatePath on any of these: the
 * section page must not re-render under the student (a render of an active
 * section records a reload).
 */
export async function saveMockVideoProgress(
  mockId: string,
  section: MockSection,
  pos: number,
): Promise<{ ok: true; pos: number } | { ok: false; error: string }> {
  const { user } = await sessionUser();
  if (!user) return { ok: false, error: "Your session expired. Sign in again." };
  if (!isSection(section)) return { ok: false, error: "Unknown section." };
  return saveVideoProgress(user.id, mockId, section, pos);
}

/** `skipped` = the student pressed Skip rather than watching it through. */
export async function finishMockVideo(mockId: string, section: MockSection, skipped = false): Promise<MockActionResult> {
  const { user } = await sessionUser();
  if (!user) return { ok: false, error: "Your session expired. Sign in again." };
  if (!isSection(section)) return { ok: false, error: "Unknown section." };
  return markVideoDone(user.id, mockId, section, skipped === true);
}

/** The "Start <section>" click after the video: starts the section clock. */
export async function beginMockSection(
  mockId: string,
  section: MockSection,
): Promise<BeginSectionResult | BeginWritingResult> {
  const { user } = await sessionUser();
  if (!user) return { ok: false, error: "Your session expired. Sign in again." };
  if (!isSection(section)) return { ok: false, error: "Unknown section." };
  return section === "writing" ? beginWriting(user.id, mockId) : beginSection(user.id, mockId, section);
}

/** Listening or Reading answers from the CDI player. Returns no score, by design. */
export async function submitMockSection(
  mockId: string,
  section: "listening" | "reading",
  answers: unknown,
): Promise<MockActionResult> {
  const { user } = await sessionUser();
  if (!user) return { ok: false, error: "Your session expired. Sign in again — your answers were not saved." };
  if (section !== "listening" && section !== "reading") return { ok: false, error: "Unknown section." };

  // NO revalidatePath here, deliberately. A server action that revalidates makes
  // Next re-render the CURRENT route when it returns — and the section page
  // redirects away from a submitted section, which unmounted the "submitted —
  // continue" screen before the student could read it (caught in the E2E run).
  // Every /mock page is dynamic, so there is no cache to invalidate anyway.
  return submitSection(user.id, mockId, section, answers);
}

/**
 * Listening/Reading autosave (0052): the page's current answers and how far the
 * audio got. No revalidatePath, for the same reason as submitMockSection.
 */
export async function saveMockSectionDraft(
  mockId: string,
  section: "listening" | "reading",
  answers: unknown,
  audioPos: number | null,
): Promise<MockActionResult> {
  const { user } = await sessionUser();
  if (!user) return { ok: false, error: "Your session expired. Sign in again." };
  if (section !== "listening" && section !== "reading") return { ok: false, error: "Unknown section." };
  return saveSectionDraft(user.id, mockId, section, answers, audioPos);
}

export async function saveMockWriting(
  mockId: string,
  task1: string,
  task2: string,
  final: boolean,
): Promise<WritingSaveResult> {
  const { user } = await sessionUser();
  if (!user) return { ok: false, error: "Your session expired. Sign in again." };

  const res = await saveWriting(user.id, mockId, String(task1 ?? ""), String(task2 ?? ""), !!final);
  if (res.ok && res.submitted) await notifyWritingIn(user, mockId);
  return res;
}

/**
 * A mock has just been handed in: tell the owner on Telegram, and send the
 * student their receipt (0055). Every finishing path — a normal submit, the
 * clock running out and the 3-violation auto-submit — comes through here.
 */
async function notifyWritingIn(user: { id: string; email?: string | null }, mockId: string) {
  const [mock, { supabase }] = await Promise.all([getMock(mockId), sessionUser()]);
  const { data: prof } = await supabase.from("profiles").select("name, email").eq("id", user.id).maybeSingle();
  const who = (prof as { name?: string | null; email?: string | null } | null) ?? {};
  after(() =>
    notifyMockFinished({
      name: who.name ?? null,
      email: who.email ?? user.email ?? null,
      mockTitle: mock?.title ?? "a mock",
    }),
  );
  // No revalidatePath: same reason as submitMockSection.
  const attemptId = await attemptIdFor(user.id, mockId);
  if (attemptId) after(() => emailMockReceipt(attemptId));
}

/** The sitting just handed in: the highest attempt_no. Two rows make maybeSingle fail. */
async function attemptIdFor(userId: string, mockId: string): Promise<string | null> {
  const { data, error } = await createAdminClient()
    .from("mock_attempts")
    .select("id")
    .eq("user_id", userId)
    .eq("mock_id", mockId)
    .order("attempt_no", { ascending: false })
    .limit(1);
  if (error) return null;
  return ((data as { id: string }[] | null) ?? [])[0]?.id ?? null;
}

/** Writing v3: a tab/app switch or a big paste. Three hand the writing in. */
export async function reportWritingViolation(
  mockId: string,
  kind: "switch" | "paste",
  detail: { ms?: number; words?: number; task?: 1 | 2 },
  task1: string,
  task2: string,
): Promise<WritingViolationResult> {
  const { user } = await sessionUser();
  if (!user) return { ok: false, error: "Your session expired. Sign in again." };
  const res = await addWritingViolation(user.id, mockId, kind, detail ?? {}, String(task1 ?? ""), String(task2 ?? ""));
  if (res.ok && res.submitted && res.violations >= WRITING_MAX_VIOLATIONS) await notifyWritingIn(user, mockId);
  return res;
}

// ----------------------------------------------------------------- the owner
//
// Every owner action catches its own failures and returns them as an error
// result, so a network or database failure shows up as a message in the panel
// instead of an unhandled rejection that loses the owner's edits.

async function guarded<T extends { ok: boolean }>(
  label: string,
  fn: (adminId: string) => Promise<T>,
): Promise<T | { ok: false; error: string }> {
  const gate = await assertAdmin();
  if (!gate.ok) return { ok: false, error: gate.error };
  try {
    return await fn(gate.user.id);
  } catch (e) {
    console.error(`[mock action] ${label}`, e);
    return { ok: false, error: "Something went wrong on the server. Nothing was changed — try again." };
  }
}

export type MockAdminResult = { ok: true; note?: string } | { ok: false; error: string; issues?: string[] };

export async function approveMockRequest(requestId: string): Promise<MockAdminResult> {
  return guarded("approve", async (adminId) => {
    const res = await approveRequest(requestId, adminId);
    if (res.ok) refreshAdmin();
    return res;
  });
}

export async function rejectMockRequest(requestId: string): Promise<MockAdminResult> {
  return guarded("reject", async (adminId) => {
    const res = await rejectRequest(requestId, adminId);
    if (res.ok) refreshAdmin();
    return res;
  });
}

export async function bulkApproveMockRequests(requestIds: string[]): Promise<{ ok: true; outcome: BulkOutcome } | { ok: false; error: string }> {
  return guarded("bulk approve", async (adminId) => {
    const outcome = await bulkApprove(requestIds, adminId);
    refreshAdmin();
    return { ok: true as const, outcome };
  });
}

export async function grantMockByEmail(email: string, mockId: string): Promise<MockAdminResult> {
  return guarded("grant", async (adminId) => {
    if (!email.trim()) return { ok: false, error: "Enter an email address." };
    if (!mockId) return { ok: false, error: "Pick a mock." };
    const res = await grantByEmail(email, mockId, adminId);
    if (res.ok) refreshAdmin();
    return res;
  });
}

export async function cancelMockAttempt(attemptId: string): Promise<MockAdminResult> {
  return guarded("cancel", async () => {
    const res = await cancelAttempt(attemptId);
    if (res.ok) refreshAdmin();
    return res;
  });
}

/** Clears an in-progress sitting back to the start. A finished sitting is not touched. */
export async function resetMockAttempt(attemptId: string): Promise<MockAdminResult> {
  return guarded("reset", async () => {
    const res = await resetAttempt(attemptId);
    if (res.ok) {
      refreshAdmin();
      if (res.mockId) refreshStudent(res.mockId);
      revalidatePath(`/admin/mocks/attempts/${attemptId}`);
    }
    return res;
  });
}

export async function saveMockDefinition(
  input: MockInput,
): Promise<{ ok: true; id: string; issues: string[] } | { ok: false; error: string; issues?: string[] }> {
  return guarded("save mock", async () => {
    const res = await saveMock(input);
    if (res.ok) refreshAdmin();
    return res;
  });
}

export async function setMockPublishedAction(mockId: string, published: boolean): Promise<MockAdminResult> {
  return guarded("publish", async () => {
    const res = await setMockPublished(mockId, published);
    if (res.ok) refreshAdmin();
    return res;
  });
}

export async function duplicateMockAction(mockId: string): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  return guarded("duplicate", async () => {
    const res = await duplicateMock(mockId);
    if (res.ok) refreshAdmin();
    return res;
  });
}

export async function uploadMockTask1Image(formData: FormData): Promise<MockAdminResult> {
  return guarded("upload image", async () => {
    const mockId = String(formData.get("mockId") || "");
    const file = formData.get("file");
    if (!mockId) return { ok: false, error: "Save the mock first." };
    if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose an image." };
    const res = await uploadTask1Image(mockId, file);
    if (res.ok) refreshAdmin();
    return res;
  });
}

export async function removeMockTask1Image(mockId: string): Promise<MockAdminResult> {
  return guarded("remove image", async () => {
    const res = await removeTask1Image(mockId);
    if (res.ok) refreshAdmin();
    return res;
  });
}

/**
 * OWNER ONLY (2026-09-16), because it deletes students' records: the mock, every
 * place on it with its bands, essays and answers, the requests, and the Task 1
 * pictures. The typed title is re-checked in the library.
 */
export async function deleteMockDefinition(mockId: string, expectTitle?: string): Promise<MockAdminResult> {
  return guarded("delete mock", async () => {
    const { supabase } = await sessionUser();
    const { data: me } = await supabase.auth.getUser();
    const { data: prof } = me.user
      ? await supabase.from("profiles").select("is_owner").eq("id", me.user.id).maybeSingle()
      : { data: null };
    if (!(prof as { is_owner?: boolean } | null)?.is_owner) {
      return { ok: false as const, error: "Only the owner can delete a mock and its results." };
    }
    const res = await deleteMock(mockId, expectTitle);
    if (res.ok) refreshAdmin();
    return res.ok
      ? { ok: true as const, note: res.removed ? `Deleted with ${res.removed} attempt${res.removed === 1 ? "" : "s"}.` : undefined }
      : res;
  });
}

// ----------------------------------------------------- sessions, papers, videos (0054)

export async function startMockSessionAction(mockId: string): Promise<MockAdminResult> {
  return guarded("start session", async (adminId) => {
    const res = await startMockSession(mockId, adminId);
    if (res.ok) {
      refreshAdmin();
      refreshStudent(mockId);
    }
    return res;
  });
}

export async function reopenMockSessionAction(mockId: string): Promise<MockAdminResult> {
  return guarded("reopen session", async (adminId) => {
    const res = await reopenMockSession(mockId, adminId);
    if (res.ok) {
      refreshAdmin();
      refreshStudent(mockId);
    }
    return res;
  });
}

export async function closeMockSessionAction(mockId: string): Promise<MockAdminResult> {
  return guarded("end session", async (adminId) => {
    const res = await closeMockSession(mockId, adminId);
    if (res.ok) {
      refreshAdmin();
      refreshStudent(mockId);
    }
    return res;
  });
}

/** Upload a paper from the mock form. FormData: file, skill, title (optional). */
export async function uploadMockPaperAction(formData: FormData): Promise<PaperUploadResult> {
  return guarded("upload paper", async (adminId) => {
    const file = formData.get("file");
    const skill = String(formData.get("skill") || "");
    if (skill !== "reading" && skill !== "listening") return { ok: false as const, error: "Pick Listening or Reading." };
    if (!(file instanceof File) || file.size === 0) return { ok: false as const, error: "Choose an HTML file." };
    if (!/\.html?$/i.test(file.name) && file.type !== "text/html") return { ok: false as const, error: "The paper must be an .html file." };
    const res = await uploadMockPaper({
      html: await file.text(),
      fileName: file.name,
      skill,
      title: String(formData.get("title") || ""),
      adminId,
    });
    if (res.ok) {
      refreshAdmin();
      revalidatePath("/admin/tests");
    }
    return res;
  });
}

export async function reprofileMockPaperAction(testId: string): Promise<PaperUploadResult> {
  return guarded("reprofile paper", async () => {
    const res = await reprofilePaper(testId);
    if (res.ok) refreshAdmin();
    return res;
  });
}

export async function recordMockSelfTestAction(
  testId: string,
  checks: { id: string; label: string; ok: boolean; detail?: string }[],
): Promise<PaperUploadResult> {
  return guarded("self-test", async () => {
    const res = await recordSelfTest(testId, Array.isArray(checks) ? checks : []);
    if (res.ok) refreshAdmin();
    return res;
  });
}

export async function setMockPaperMinutesAction(testId: string, minutes: number): Promise<MockAdminResult> {
  return guarded("paper minutes", async () => setPaperDefaultMinutes(testId, minutes));
}

export async function setMockVideoAction(section: string, url: string, durationS: number): Promise<MockAdminResult> {
  return guarded("set video", async (adminId) => {
    const res = await setMockVideo(section, url, durationS, adminId);
    if (res.ok) refreshAdmin();
    return res;
  });
}

export async function gradeMockWriting(
  attemptId: string,
  input: { task1: number; task2: number; writing: number | null; feedback: string },
): Promise<MockAdminResult> {
  return guarded("grade", async (adminId) => {
    const res = await gradeWriting(attemptId, input, adminId);
    if (res.ok) {
      refreshAdmin();
      revalidatePath(`/admin/mocks/attempts/${attemptId}`);
    }
    return res;
  });
}

export async function releaseMockAttempt(attemptId: string): Promise<MockAdminResult> {
  return guarded("release", async (adminId) => {
    const res = await releaseAttempt(attemptId, adminId);
    if (res.ok) {
      refreshAdmin();
      revalidatePath(`/admin/mocks/attempts/${attemptId}`);
      // After the response (0055): building the PDF and calling Resend must not
      // hold up the owner's click, and an email failure never undoes a release.
      after(() => emailMockResult(attemptId));
      after(() => smsMockResult(attemptId));
    }
    return res;
  });
}

export async function bulkReleaseMockAttempts(attemptIds: string[]): Promise<{ ok: true; outcome: BulkOutcome } | { ok: false; error: string }> {
  return guarded("bulk release", async (adminId) => {
    const outcome = await bulkRelease(attemptIds, adminId);
    refreshAdmin();
    // Only the ones this call actually released; emailMockResults paces itself
    // for Resend's rate limit and skips anything already emailed.
    const released = [...new Set(attemptIds)].filter((id) => !outcome.skipped.some((s) => s.id === id));
    after(() => emailMockResults(released));
    after(() => smsMockResults(released));
    return { ok: true as const, outcome };
  });
}

/** The owner's "Retry failed (n)" on the email status bar (0056). */
export async function retryFailedResultEmailsAction(mockId: string): Promise<MockAdminResult> {
  return guarded("retry result emails", async () => {
    const { sent, failed } = await retryFailedResultEmails(mockId);
    refreshAdmin();
    if (!sent && !failed) return { ok: true as const, note: "Nothing to retry." };
    return failed
      ? { ok: false as const, error: `${sent} sent, ${failed} still failing. Check the addresses.` }
      : { ok: true as const, note: `${sent} email${sent === 1 ? "" : "s"} sent.` };
  });
}

/** The owner's "Send again" on an attempt — re-sends even if it went out before. */
export async function sendMockResultEmailAction(attemptId: string): Promise<MockAdminResult> {
  return guarded("send result email", async () => {
    const res = await emailMockResult(attemptId, true);
    revalidatePath(`/admin/mocks/attempts/${attemptId}`);
    refreshAdmin();
    if (res.sent) return { ok: true as const, note: "Result emailed to the student." };
    return { ok: false as const, error: res.skipped ?? res.error ?? "The email could not be sent." };
  });
}

/** The owner's "Send SMS again" on an attempt (0071). */
export async function sendMockResultSmsAction(attemptId: string): Promise<MockAdminResult> {
  return guarded("send result sms", async () => {
    const res = await smsMockResult(attemptId, true);
    revalidatePath(`/admin/mocks/attempts/${attemptId}`);
    if (res.sent) return { ok: true as const, note: "Result texted to the student." };
    return { ok: false as const, error: res.skipped ?? res.error ?? "The SMS could not be sent." };
  });
}

export async function unreleaseMockAttempt(attemptId: string): Promise<MockAdminResult> {
  return guarded("unrelease", async () => {
    const res = await unreleaseAttempt(attemptId);
    if (res.ok) {
      // A re-release should email again (0055).
      await clearResultEmailStamp(attemptId);
      await clearResultSmsStamp(attemptId);
      refreshAdmin();
      revalidatePath(`/admin/mocks/attempts/${attemptId}`);
    }
    return res;
  });
}
