"use client";

import { useEffect, useState, useTransition } from "react";
import { Check, Loader2, Send, X } from "lucide-react";
import { startCheckout } from "@/app/actions/payments";
import { PaymentLogo, type PayProvider } from "@/components/premium/payment-logos";
import {
  FRIENDS_PLANS,
  FRIENDS_SEATS,
  PREMIUM_PLANS,
  PREMIUM_TELEGRAM_HANDLE,
  ULTIMA_PLANS,
  formatUzs,
  friendsRequestUrl,
  premiumRequestUrl,
  ultimaRequestUrl,
} from "@/lib/site";

export function noteCheckout(step: "prices" | "open" | "telegram" | "online") {
  void fetch(`/api/checkout-step?step=${step}`, {
    method: "POST", keepalive: true,
  }).catch(() => undefined);
}

type Method = PayProvider | "telegram";

/**
 * "Choose how to pay": opens after a signed-in student presses a plan's button
 * (owner, 2026-11-24, modelled on ieltsx.com/pricing). Payme/Click go through
 * startCheckout (the server prices the order); a provider that is not switched
 * on is shown as "Coming soon" and cannot be picked. Telegram always works.
 * Ultima is paid the same way (0074: the order carries the plan).
 */
export function CheckoutDialog({
  plan,
  months,
  email,
  providers,
  onClose,
}: {
  plan: "premium" | "ultima" | "friends";
  months: number;
  email: string | null;
  providers: PayProvider[];
  onClose: () => void;
}) {
  const table = plan === "ultima" ? ULTIMA_PLANS : plan === "friends" ? FRIENDS_PLANS : PREMIUM_PLANS;
  const chosen = table.find((p) => p.months === months) ?? table[0];
  const online: PayProvider[] = providers;
  const [method, setMethod] = useState<Method>(online[0] ?? "telegram");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const label = plan === "ultima" ? "Ultima" : plan === "friends" ? `Friends (${FRIENDS_SEATS} people)` : "Premium";
  const price = formatUzs(chosen.priceUzs);
  const period = chosen.label;
  const requestUrl = plan === "ultima" ? ultimaRequestUrl : plan === "friends" ? friendsRequestUrl : premiumRequestUrl;
  const telegramUrl = requestUrl(email, chosen.months);
  const draft = new URL(telegramUrl).searchParams.get("text");

  useEffect(() => { noteCheckout("open"); }, []);

  function go() {
    setError(null);
    if (method === "telegram") {
      noteCheckout("telegram");
      window.location.assign(telegramUrl);
      return;
    }
    start(async () => {
      try {
        const res = await startCheckout(chosen.months, method, plan);
        if (!res.ok) return setError(res.error);
        noteCheckout("online");
        window.location.assign(res.url);
      } catch {
        setError("Could not open checkout. Check your connection or contact us on Telegram.");
      }
    });
  }

  const rows: { id: Method; title: React.ReactNode; note: string; enabled: boolean }[] = [
    // Only providers that are switched on are listed (owner, 2026-11-27: no "Coming soon" rows).
    ...online.map((p) => ({
      id: p as Method,
      title: <PaymentLogo provider={p} height={16} />,
      note: `Uzcard, Humo or Visa. ${label} switches on instantly.`,
      enabled: true,
    })),
    {
      id: "telegram",
      title: (
        <span className="inline-flex items-center gap-2 font-semibold">
          <Send className="h-4 w-4 text-[#229ED9]" /> Telegram
        </span>
      ),
      note: `Send the draft to ${PREMIUM_TELEGRAM_HANDLE}. Our admin will reply with payment details and activate your plan after payment.`,
      enabled: true,
    },
  ];

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-title"
        className="relative max-h-[95dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-border bg-surface p-6 shadow-elevated sm:rounded-2xl"
      >
        <button
          onClick={() => !pending && onClose()}
          className="absolute right-3 top-3 text-muted hover:text-foreground"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
        <h3 id="checkout-title" className="text-lg font-bold">
          {online.length ? "Choose how to pay" : `Get ${label}`}
        </h3>
        <div className="mt-3 flex items-baseline justify-between rounded-xl bg-surface-2 px-4 py-3">
          <span className="text-sm">
            <b>{label}</b> · {period}
          </span>
          <span className="text-lg font-extrabold tabular-nums">{price}</span>
        </div>

        <div className="mt-4 space-y-2" role="radiogroup" aria-label="Payment method">
          {rows.map((r) => {
            const selected = method === r.id;
            return (
              <button
                key={r.id}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-disabled={!r.enabled}
                disabled={!r.enabled || pending}
                data-method={r.id}
                onClick={() => setMethod(r.id)}
                className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                  selected
                    ? "border-premium bg-premium/5 ring-1 ring-premium"
                    : "border-border hover:bg-surface-2"
                } ${r.enabled ? "" : "cursor-not-allowed opacity-55 hover:bg-transparent"}`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                    selected ? "border-premium bg-premium text-white" : "border-border"
                  }`}
                >
                  {selected && <Check className="h-3 w-3" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block">{r.title}</span>
                  <span className={`mt-1 block text-xs ${r.enabled ? "text-muted" : "font-semibold uppercase tracking-wide text-premium"}`}>
                    {r.note}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {error && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {error}
          </p>
        )}

        <button
          onClick={go}
          disabled={pending}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-premium-gradient px-5 py-3 font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
        >
          {pending && <Loader2 className="h-4 w-4 animate-spin" />}
          {method === "telegram" ? "Continue on Telegram" : `Pay ${price}`}
        </button>
        {method === "telegram" && draft && (
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-medium text-primary">Telegram opened without a message?</summary>
            <p className="mt-2 text-muted">Copy this request and send it to {PREMIUM_TELEGRAM_HANDLE}.</p>
            <textarea
              aria-label="Telegram payment request"
              readOnly
              rows={4}
              value={draft}
              onFocus={(event) => event.currentTarget.select()}
              className="mt-2 w-full rounded-lg border border-border bg-surface-2 p-2 text-base"
            />
          </details>
        )}
        <p className="mt-3 text-center text-xs text-muted">One payment. Nothing renews automatically.</p>
      </div>
    </div>
  );
}
