"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, Crown, Loader2, Play, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { beginMock, joinMock, requestMock } from "@/app/actions/mock";
import { MAX_REQUEST_MESSAGE, type MockRequestStatus } from "@/lib/mock-shared";
import { localUzDigits } from "@/lib/sms/format";
import { UzPhoneInput, uzLocalIsValid } from "@/components/uz-phone-input";

/**
 * "Request this mock" — or the state of a request already sent.
 * Hand-rolled overlay in the house style (there is no dialog library here).
 * Premium members get "Join this mock" for a FIRST place. A retake is always
 * a request, including for Premium: self-join must not skip the teacher.
 */
export function MockRequestButton({
  mockId,
  mockTitle,
  status,
  isPremium = false,
  intent = "place",
}: {
  mockId: string;
  mockTitle: string;
  status: MockRequestStatus | null;
  isPremium?: boolean;
  /** "retake" is shown only after a sitting is finished. */
  intent?: "place" | "retake";
}) {
  if (intent === "place" && isPremium) return <MockJoinButton mockId={mockId} />;
  return <RequestFlow mockId={mockId} mockTitle={mockTitle} status={status} intent={intent} />;
}

/** Premium: one click takes the place. The server re-checks the membership. */
function MockJoinButton({ mockId }: { mockId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        disabled={pending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const res = await joinMock(mockId);
            if (!res.ok) {
              setError(res.error);
              return;
            }
            router.refresh();
          });
        }}
      >
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        Join this mock
      </Button>
      <p className="text-xs text-muted">Premium — no approval needed.</p>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}

/** Leads to /premium, which states the price and carries the Telegram buttons. */
function BuyPremiumLink() {
  return (
    <Link
      href="/premium"
      className="inline-flex items-center gap-2 rounded-lg bg-premium-gradient px-4 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-95"
    >
      <Crown className="h-4 w-4" /> Buy premium
    </Link>
  );
}

/** Free members: buy Premium (and join instantly) or request a place. A retake skips the upsell. */
function RequestFlow({
  mockId,
  mockTitle,
  status,
  intent,
}: {
  mockId: string;
  mockTitle: string;
  status: MockRequestStatus | null;
  intent: "place" | "retake";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const retake = intent === "retake";

  if (status === "pending" || sent) {
    return (
      <div className="flex flex-col items-start gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm text-muted">
            <Clock className="h-4 w-4" /> Waiting for approval
          </p>
          {!retake && <BuyPremiumLink />}
        </div>
        <p className="text-xs text-muted">
          {retake
            ? "Your teacher approves the retake. The result you already have stays."
            : "Premium members join instantly — no approval needed."}
        </p>
      </div>
    );
  }

  function submit() {
    setError(null);
    startTransition(async () => {
      const res = await requestMock(mockId, message);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSent(true);
      setOpen(false);
      router.refresh();
    });
  }

  const askLabel = status === "rejected" ? "Ask again" : retake ? "Ask to retake" : "Request this mock";

  return (
    <>
      <div className="flex flex-col items-start gap-1">
        <div className="flex flex-wrap items-center gap-2">
          {!retake && <BuyPremiumLink />}
          <Button variant="outline" onClick={() => setOpen(true)}>
            {askLabel}
          </Button>
        </div>
        {!retake && <p className="text-xs text-muted">Premium members join instantly — no approval needed.</p>}
        {status === "rejected" && (
          <p className="text-xs text-muted">Your last request was not approved. You can ask again.</p>
        )}
      </div>

      {open && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div className="relative w-full max-w-sm rounded-2xl border border-border bg-surface p-6 shadow-elevated">
            <button
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="absolute right-3 top-3 rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            <h2 className="pr-6 font-semibold">{retake ? "Ask to retake" : "Request"} “{mockTitle}”</h2>
            <p className="mt-1 text-sm text-muted">
              {retake
                ? "Your teacher approves each retake. The result you already have stays. A short note is optional."
                : "Your teacher approves each place. Tell them who you are or which group you are in — optional."}
            </p>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, MAX_REQUEST_MESSAGE))}
              rows={4}
              placeholder={retake ? "e.g. I would like to sit it again" : "e.g. I'm in the Monday 6pm group"}
              className="mt-3 w-full resize-none rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-primary"
            />
            <p className="mt-1 text-right text-xs tabular-nums text-muted">
              {message.length}/{MAX_REQUEST_MESSAGE}
            </p>
            {error && <p className="mt-2 text-sm text-danger">{error}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
                Cancel
              </Button>
              <Button onClick={submit} disabled={pending}>
                {pending && <Loader2 className="h-4 w-4 animate-spin" />}
                Send request
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Starts the exam clock record, then opens the first section. */
export function BeginMockButton({
  mockId,
  href,
  label,
  phone,
}: {
  mockId: string;
  href: string;
  label: string;
  /** Pass the stored number (or null) to show the optional SMS phone field (0071). */
  phone?: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const askPhone = phone !== undefined;
  const [local, setLocal] = useState(() => (phone ? localUzDigits(phone) : ""));
  const [phoneError, setPhoneError] = useState<string | null>(null);

  function start() {
    setError(null);
    // Optional, never required. Only a HALF-typed number stops the start, so a
    // student who meant to give one isn't silently left without the SMS.
    if (askPhone && !uzLocalIsValid(local)) {
      setPhoneError("Enter all 9 digits after +998, or clear the box to continue without SMS.");
      return;
    }
    setPhoneError(null);
    startTransition(async () => {
      const res = await beginMock(mockId, askPhone ? (local ? `998${local}` : "") : undefined);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(href);
    });
  }

  return (
    <div className="flex flex-col items-start gap-3">
      {askPhone && (
        <div className="w-full space-y-1.5">
          <label htmlFor="mock-sms-phone" className="block text-sm font-medium">
            Phone for your result by SMS <span className="font-normal text-muted">(optional)</span>
          </label>
          <UzPhoneInput
            id="mock-sms-phone"
            value={local}
            onChange={(v) => {
              setLocal(v);
              if (phoneError && uzLocalIsValid(v)) setPhoneError(null);
            }}
            disabled={pending}
            invalid={!!phoneError}
          />
          {phoneError ? (
            <p className="text-sm text-danger">{phoneError}</p>
          ) : (
            <p className="text-xs text-muted">Uzbek (+998) numbers only. Leave it empty if you study from abroad.</p>
          )}
        </div>
      )}
      <Button disabled={pending} onClick={start}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
        {label}
      </Button>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}

/** Re-renders the page every `everyMs` — used while a student waits for the session to start (0054). */
export function AutoRefresh({ everyMs = 20_000 }: { everyMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), everyMs);
    return () => clearInterval(t);
  }, [everyMs, router]);
  return null;
}
