"use client";

import { useState } from "react";
import { Check, CircleSlash, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { ReviewRow } from "./review-view";

export function AnswerReview({ rows }: { rows: ReviewRow[] }) {
  const [missedOnly, setMissedOnly] = useState(false);
  const missed = rows.filter(row => row.status !== "correct");
  return (
    <section id="answers" className="scroll-mt-24 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Answer review</h2>
        {missed.length > 0 && (
          <button type="button" aria-pressed={missedOnly} onClick={() => setMissedOnly(!missedOnly)}
            className="min-h-11 rounded-lg border border-border bg-surface px-4 text-sm font-semibold aria-pressed:bg-foreground aria-pressed:text-background">
            Mistakes and blanks ({missed.length})
          </button>
        )}
      </div>
      <Card className="overflow-hidden p-0">
        <div className="grid grid-cols-[3rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-2 border-b border-border bg-surface-2/50 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted">
          <span>Q</span>
          <span>Your answer</span>
          <span>Correct answer</span>
        </div>
        <ul className="divide-y divide-border [overflow-wrap:anywhere]">
          {(missedOnly ? missed : rows).map((r) => (
            <li
              key={r.q}
              className="grid grid-cols-[3rem_minmax(0,1fr)_minmax(0,1fr)] items-start gap-x-2 px-4 py-3 text-sm"
            >
              <span className="flex items-center gap-2 font-semibold tabular-nums">
                <span className="sr-only">{r.status}</span><StatusDot status={r.status} />
                {r.q}
              </span>
              <span
                className={
                  r.status === "correct"
                    ? "text-success"
                    : r.status === "incorrect"
                      ? "text-danger"
                      : "italic text-muted"
                }
              >
                {r.yours?.trim() || "Blank"}
              </span>
              <span className="text-foreground">{r.accepted.join(" / ") || "—"}</span>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}

function StatusDot({ status }: { status: ReviewRow["status"] }) {
  if (status === "correct")
    return (
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-success/15 text-success">
        <Check className="h-3.5 w-3.5" />
      </span>
    );
  if (status === "incorrect")
    return (
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-danger/15 text-danger">
        <X className="h-3.5 w-3.5" />
      </span>
    );
  return (
    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-surface-2 text-muted">
      <CircleSlash className="h-3.5 w-3.5" />
    </span>
  );
}
