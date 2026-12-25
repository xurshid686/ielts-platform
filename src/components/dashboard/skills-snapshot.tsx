import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { SkillSnapshot } from "@/lib/dashboard-shared";

const META = {
  reading: { label: "Reading", bar: "bg-skill-reading", href: "/reading" },
  listening: { label: "Listening", bar: "bg-skill-listening", href: "/listening" },
  writing: { label: "Writing", bar: "bg-skill-writing", href: "/writing" },
} as const;

const MIN = 4;
const MAX = 9;
const pct = (b: number) => Math.max(0, Math.min(100, ((b - MIN) / (MAX - MIN)) * 100));

export function SkillsSnapshot({
  skills,
  overall,
  target,
  first = false,
}: {
  skills: SkillSnapshot[];
  overall: number | null;
  target: number | null;
  /** No results yet: say where the bands will come from instead of three empty bars. */
  first?: boolean;
}) {
  return (
    <div aria-label="Your bands" data-bands className="flex h-full flex-col">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div>
          <h2 className="text-sm font-medium text-muted">Estimated band</h2>
          <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums">{overall?.toFixed(1) ?? "—"}</p>
        </div>
        <div className="text-right">
          <p className="text-sm text-muted">Target</p>
          {target != null ? <p className="mt-1 text-4xl font-bold tabular-nums">{Number(target).toFixed(1)}</p>
            : <Link className="inline-block py-2 font-semibold text-primary underline" href="/dashboard/progress">Set a goal</Link>}
        </div>
      </div>
      {overall != null && <p className="mt-3 text-sm text-muted">
        Based on {skills.filter(s => s.band != null).map(s => META[s.key].label).join(", ")}
      </p>}
      {first && overall == null ? (
        <p className="mt-3 text-sm text-muted">
          Start with a Reading or Listening test to see your first estimate. A marked essay adds your Writing score.
        </p>
      ) : (
        <>
          <ul className="mt-4 space-y-3">
            {skills.map((s) => {
              const m = META[s.key];
              return (
                <li key={s.key}>
                  <Link href={m.href} className="group block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
                    <div className="mb-1 flex items-center justify-between text-sm">
                      <span className="font-medium group-hover:text-primary">{m.label}</span>
                      <span className="tabular-nums">
                        {s.band != null ? (
                          <span className="font-semibold">{s.band.toFixed(1)}</span>
                        ) : (
                          <span className="text-xs text-muted">{s.key === "writing" ? "Write an essay to see it" : "No tests yet"}</span>
                        )}
                      </span>
                    </div>
                    <div className="relative h-2 rounded-full bg-foreground/10">
                      {s.band != null && <div className={`h-full rounded-full ${m.bar}`} style={{ width: `${pct(s.band)}%` }} />}
                      {target != null && (
                        <span
                          aria-hidden
                          className="absolute -top-1 h-4 w-0.5 rounded-full bg-foreground/60"
                          style={{ left: `calc(${pct(target)}% - 1px)` }}
                        />
                      )}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="mt-2 flex justify-between text-[11px] tabular-nums text-muted" aria-hidden>
            {[4, 5, 6, 7, 8, 9].map((n) => (
              <span key={n}>{n}</span>
            ))}
          </div>
        </>
      )}

      <Link
        href="/dashboard/progress"
        className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        See your progress <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}
