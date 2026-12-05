"use client";

import React, { useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import {
  evaluateBinarySearchTrace,
  type TraceEvaluationResult,
} from "@/lib/tutor/evaluator";
import type { TutorSessionState } from "@/lib/tutor/types";

type StagePointer = "bounds" | "mid" | "compare" | "boundary" | "final" | "count";

interface StageDef {
  id: string;
  label: string;
  guidance: string;
  pointer: StagePointer;
  done: (evaluation: TraceEvaluationResult, learnerText: string) => boolean;
}

/**
 * The six micro-stages the learner works through, matching the Problem
 * Statement (initial low/high → mid → comparison → boundary update → final
 * index → inspected count). Each carries only a short, conceptual prompt — no
 * stage ever exposes the actual answer, so the worked solution is never
 * revealed prematurely.
 */
const STAGES: StageDef[] = [
  {
    id: "bounds",
    label: "Initial low & high",
    guidance:
      "Start with the whole sorted array in range: low at the first index, high at the last.",
    pointer: "bounds",
    done: (e) => e.hasInitialBounds,
  },
  {
    id: "mid",
    label: "Calculate mid",
    guidance:
      "Find the middle of the current range with mid = floor((low + high) / 2).",
    pointer: "mid",
    done: (e) => e.hasMidSequence,
  },
  {
    id: "compare",
    label: "Compare arr[mid]",
    guidance:
      "Read arr[mid] and compare it with the target: is it smaller, equal, or greater?",
    pointer: "compare",
    done: (e, text) =>
      e.hasMidSequence ||
      /arr\s*\[\s*\d+\s*\]|[<>]=?\s*31|==\s*31|less than|greater than|equal to|compare/i.test(
        text
      ),
  },
  {
    id: "boundary",
    label: "Update a boundary",
    guidance:
      "Discard the half that cannot hold the target, then set low = mid + 1 or high = mid − 1.",
    pointer: "boundary",
    done: (e) => e.hasBoundaryUpdates,
  },
  {
    id: "final",
    label: "Final index",
    guidance:
      "When a comparison matches, note the index where the target is found.",
    pointer: "final",
    done: (e) => e.hasFinalIndex,
  },
  {
    id: "count",
    label: "Elements inspected",
    guidance:
      "Count how many middle elements you compared before the search finished.",
    pointer: "count",
    done: (e) => e.hasInspectedCount,
  },
];

/** Tiny conceptual low / mid / high schematic that highlights the active pointer. */
function RangeSchematic({ pointer }: { pointer: StagePointer }) {
  const boundsActive = pointer === "bounds" || pointer === "boundary";
  const midActive =
    pointer === "mid" ||
    pointer === "compare" ||
    pointer === "final" ||
    pointer === "count";

  const marker = (active: boolean) =>
    `h-2 w-2 rounded-full ${
      active ? "bg-[var(--accent-primary)]" : "bg-[var(--border-soft)]"
    }`;
  const label = (active: boolean) =>
    `text-[10px] font-semibold ${
      active ? "text-[var(--accent-primary)]" : "text-[var(--text-muted)]"
    }`;

  return (
    <div className="flex items-center gap-1.5 pt-1" aria-hidden="true">
      <span className={label(boundsActive)}>low</span>
      <span className={marker(boundsActive)} />
      <span className="h-px flex-1 bg-[var(--border-soft)]" />
      <span className={marker(midActive)} />
      <span className={label(midActive)}>mid</span>
      <span className="h-px flex-1 bg-[var(--border-soft)]" />
      <span className={marker(boundsActive)} />
      <span className={label(boundsActive)}>high</span>
    </div>
  );
}

/**
 * Progressive step-by-step guide shown throughout a Challenge run. It surfaces
 * one small stage at a time (with simple guidance and a visual cue) instead of
 * a single lengthy explanation, keeping the practice array and target visible
 * above. Progress marks reuse the deterministic trace evaluator read-only, so
 * the assessment policy, turn/hint limits and required problem are unchanged.
 */
export function ChallengeStepGuide({
  tutorState,
}: {
  tutorState: TutorSessionState;
}) {
  const learnerText = useMemo(
    () => tutorState.learnerTurns.map((t) => t.text).join("\n"),
    [tutorState.learnerTurns]
  );
  const evaluation = useMemo(
    () => evaluateBinarySearchTrace(learnerText),
    [learnerText]
  );

  const doneFlags = STAGES.map((stage) => stage.done(evaluation, learnerText));
  const firstPending = doneFlags.findIndex((isDone) => !isDone);
  const suggested =
    tutorState.stage === "completed" || firstPending === -1
      ? STAGES.length - 1
      : firstPending;

  // Follow the suggested stage automatically until the learner navigates.
  const [manualIndex, setManualIndex] = useState<number | null>(null);
  const activeIndex = manualIndex ?? suggested;
  const stage = STAGES[activeIndex];

  const go = (next: number) =>
    setManualIndex(Math.min(STAGES.length - 1, Math.max(0, next)));

  return (
    <section
      aria-label="Binary Search guided steps"
      className="shrink-0 border-b border-[var(--border-soft)] bg-[var(--bg-surface)]/70 px-4 py-2 sm:px-6"
    >
      <div className="mx-auto w-full max-w-[720px] space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11.5px] font-semibold text-[var(--text-primary)]">
            Guided Steps{" "}
            <span className="text-[var(--text-muted)]">
              · Step {activeIndex + 1} of {STAGES.length}
            </span>
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => go(activeIndex - 1)}
              disabled={activeIndex === 0}
              aria-label="Previous step"
              className="rounded-md border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-0.5 text-[var(--text-primary)] hover:bg-[var(--bg-selected)]/45 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => go(activeIndex + 1)}
              disabled={activeIndex === STAGES.length - 1}
              aria-label="Next step"
              className="rounded-md border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-0.5 text-[var(--text-primary)] hover:bg-[var(--bg-selected)]/45 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flora-scroll flex items-center gap-1 overflow-x-auto pb-0.5">
          {STAGES.map((s, idx) => {
            const isDone = doneFlags[idx];
            const isCurrent = idx === activeIndex;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setManualIndex(idx)}
                aria-current={isCurrent ? "step" : undefined}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  isCurrent
                    ? "border-[var(--accent-primary)] bg-[var(--bg-selected)] text-[var(--accent-primary)]"
                    : "border-[var(--border-soft)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-full text-[9.5px] font-bold ${
                    isDone
                      ? "bg-[var(--bg-success)] text-[var(--text-primary)]"
                      : "bg-[var(--bg-selected)]/70 text-[var(--text-muted)]"
                  }`}
                >
                  {isDone ? <Check className="h-2.5 w-2.5" /> : idx + 1}
                </span>
                <span className="hidden sm:inline">{s.label}</span>
              </button>
            );
          })}
        </div>

        <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] px-3 py-1.5">
          <p className="text-[12.5px] leading-relaxed">
            <span className="font-semibold text-[var(--accent-primary)]">
              {stage.label}:
            </span>{" "}
            <span className="text-[var(--text-muted)]">{stage.guidance}</span>
          </p>
          <RangeSchematic pointer={stage.pointer} />
        </div>
      </div>
    </section>
  );
}
