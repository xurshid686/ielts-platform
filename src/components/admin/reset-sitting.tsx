"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resetMockAttempt } from "@/app/actions/mock";

/** Clears the sitting the teacher is looking at. Only rendered while it is in progress. */
export function ResetSittingButton({ attemptId, student }: { attemptId: string; student: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        variant="outline"
        disabled={pending}
        onClick={() => {
          if (
            !confirm(
              `Reset ${student}'s sitting?\n\nThey go back to the start of this same exam. Answers already entered are cleared. After they refresh, they can start again while the session is open.`,
            )
          ) {
            return;
          }
          setError(null);
          startTransition(async () => {
            const res = await resetMockAttempt(attemptId);
            if (!res.ok) {
              setError(res.error);
              return;
            }
            router.refresh();
          });
        }}
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
        Reset this sitting
      </Button>
      <p className="text-xs text-muted">
        Use this when they missed a part and are still in the exam. A finished mock is a retake request, not a reset.
      </p>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
