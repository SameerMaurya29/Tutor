"use client";

import React, { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { Lesson } from "@/lib/lessons/lesson";
import { MessageContent } from "./MessageContent";

/**
 * Progressive stepper for a single-call guided lesson.
 *
 * The whole lesson is already in memory (parsed once from one AI response), so
 * Previous/Continue only change the visible step — they NEVER trigger another
 * API call. Learners can also jump to any step via the progress bar.
 */
export function LessonStepper({ lesson }: { lesson: Lesson }) {
  const [index, setIndex] = useState(0);

  const total = lesson.steps.length;
  const step = lesson.steps[index];
  const isFirst = index === 0;
  const isLast = index === total - 1;

  return (
    <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)]/55 p-3.5 sm:p-4">
      <div className="mb-2.5 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          {lesson.title && (
            <p className="mb-0.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[var(--accent-primary)]">
              <Sparkles className="h-3 w-3" />
              <span className="truncate">{lesson.title}</span>
            </p>
          )}
          <p className="font-heading text-[15px] font-semibold text-[var(--text-primary)]">
            {step.title}
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-[var(--border-soft)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)]">
          Step {index + 1} of {total}
        </span>
      </div>

      <div className="mb-3.5 flex items-center gap-1.5" role="group" aria-label="Lesson steps">
        {lesson.steps.map((s, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setIndex(i)}
            aria-label={`Go to step ${i + 1}: ${s.title}`}
            aria-current={i === index}
            className={`h-1.5 flex-1 cursor-pointer rounded-full transition-colors ${
              i <= index
                ? "bg-[var(--accent-primary)]"
                : "bg-[var(--bg-selected)] hover:bg-[var(--accent-lavender)]/50"
            }`}
          />
        ))}
      </div>

      <div className="min-h-[36px]">
        <MessageContent content={step.content} />
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border-soft)] pt-3">
        <Button
          variant="ghost"
          size="sm"
          disabled={isFirst}
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>Previous</span>
        </Button>

        {isLast ? (
          <span className="inline-flex items-center gap-1.5 text-[12px] text-[var(--text-muted)]">
            <Check className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            <span>Lesson complete — ask a follow-up to go deeper.</span>
          </span>
        ) : null}

        <Button
          variant="primary"
          size="sm"
          disabled={isLast}
          onClick={() => setIndex((i) => Math.min(total - 1, i + 1))}
        >
          <span>Continue</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
