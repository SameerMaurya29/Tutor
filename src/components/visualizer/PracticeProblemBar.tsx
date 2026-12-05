"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import {
  PRACTICE_ARRAY,
  PRACTICE_TARGET,
} from "@/lib/visualizer/binary-search-steps";

interface PracticeProblemBarProps {
  turnCount?: number;
  maxTurns?: number;
  hintCount?: number;
  maxHints?: number;
  stage?: "exploring" | "assessing" | "completed";
}

export function PracticeProblemBar({
  turnCount = 0,
  maxTurns = 3,
  hintCount = 0,
  maxHints = 2,
  stage = "exploring",
}: PracticeProblemBarProps) {
  const [expanded, setExpanded] = useState(false);

  const stageLabel =
    stage === "exploring"
      ? "Ready"
      : stage === "assessing"
        ? "Assessed"
        : "Done";

  return (
    <section
      aria-label="Practice problem reference"
      className="shrink-0 border-b border-[var(--border-soft)] bg-[var(--bg-surface)]/85 px-4 py-2 sm:px-6"
    >
      <div className="mx-auto w-full max-w-[720px] space-y-2">
        {/* Compact single-bar summary: array & target remain always visible */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-[12px]">
            <span className="font-semibold text-[var(--accent-primary)]">
              Target{" "}
              <code
                className="rounded-md bg-[var(--bg-selected)] px-1.5 py-0.5 text-[12px] font-semibold text-[var(--text-primary)]"
                style={{ fontFamily: "var(--font-mono)" }}
              >
                {PRACTICE_TARGET}
              </code>
            </span>

            <code
              className="truncate rounded-md border border-[var(--border-soft)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[11.5px] text-[var(--text-primary)]"
              style={{ fontFamily: "var(--font-mono)" }}
            >
              [{PRACTICE_ARRAY.join(", ")}]
            </code>
          </div>

          <div className="flex items-center gap-2.5 text-[11.5px] text-[var(--text-muted)]">
            <span className="hidden sm:inline font-medium text-[var(--text-primary)]">
              {stageLabel}
            </span>
            <span>
              Turn {turnCount}/{maxTurns}
            </span>
            <span>
              Hints {hintCount}/{maxHints}
            </span>

            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-expanded={expanded}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-soft)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-selected)]/45 transition-colors cursor-pointer"
            >
              <span>{expanded ? "Compact" : "Indices"}</span>
              {expanded ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </button>
          </div>
        </div>

        {/* Collapsible 0-indexed cells & prompt checklist */}
        {expanded && (
          <div className="space-y-1.5 pt-1 border-t border-[var(--border-soft)]/70">
            <div className="flora-scroll flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {PRACTICE_ARRAY.map((val, idx) => (
                <div
                  key={idx}
                  className="flex min-w-[34px] flex-col items-center rounded-lg border border-[var(--border-soft)] bg-[var(--bg-canvas)] px-1.5 py-0.5"
                >
                  <span
                    className="text-[12.5px] font-semibold text-[var(--text-primary)]"
                    style={{ fontFamily: "var(--font-mono)" }}
                  >
                    {val}
                  </span>
                  <span
                    className="text-[10px] text-[var(--text-muted)]"
                    style={{ fontFamily: "var(--font-mono)" }}
                  >
                    [{idx}]
                  </span>
                </div>
              ))}
            </div>
            <p className="text-[11.5px] text-[var(--text-muted)]">
              Explain: initial <code style={{ fontFamily: "var(--font-mono)" }}>low/high</code>, each{" "}
              <code style={{ fontFamily: "var(--font-mono)" }}>mid</code> &amp;{" "}
              <code style={{ fontFamily: "var(--font-mono)" }}>arr[mid]</code>, boundary updates, final index, and inspected count.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
