"use client";

import React from "react";
import { Check, CheckCircle2, Circle, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { CONCEPTUAL_CHECKPOINTS } from "@/lib/tutor/evaluator";
import type { TutorResponse } from "@/lib/tutor/types";

interface CompletionSummaryProps {
  completion: NonNullable<TutorResponse["completion"]>;
  checkpointsChecked?: string[];
}

export function CompletionSummary({
  completion,
  checkpointsChecked = [],
}: CompletionSummaryProps) {
  const tone =
    completion.understanding === "Demonstrated Understanding"
      ? "success"
      : completion.understanding === "Developing"
        ? "lavender"
        : "pink";

  return (
    <div className="mt-2 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--text-primary)]">
          <CheckCircle2 className="h-4 w-4 text-[var(--accent-primary)]" />
          <span>Assessment Summary</span>
        </div>
        <Badge tone={tone}>{completion.understanding}</Badge>
      </div>

      <div className="space-y-2 text-[13px] leading-relaxed">
        <p className="text-[var(--text-primary)]">
          <strong className="font-semibold">Evidence: </strong>
          {completion.evidence}
        </p>

        <p className="text-[var(--text-muted)]">
          <strong className="font-semibold text-[var(--text-primary)]">
            Next step:{" "}
          </strong>
          {completion.nextStep}
        </p>
      </div>

      {checkpointsChecked.length > 0 && (
        <div className="border-t border-[var(--border-soft)] pt-2.5">
          <p className="mb-1.5 flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
            <Sparkles className="h-3 w-3 text-[var(--accent-primary)]" />
            <span>Concept Checkpoints Observed</span>
          </p>
          <ul className="grid gap-1 sm:grid-cols-2">
            {CONCEPTUAL_CHECKPOINTS.map((cp) => {
              const hit = checkpointsChecked.includes(cp.id);
              return (
                <li
                  key={cp.id}
                  className={`flex items-center gap-1.5 text-[11.5px] ${
                    hit ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]/70"
                  }`}
                >
                  {hit ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                  ) : (
                    <Circle className="h-3 w-3 shrink-0 opacity-50" />
                  )}
                  <span>{cp.label}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
