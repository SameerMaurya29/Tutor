"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  DEMO_ARRAY,
  DEMO_TARGET,
  generateBinarySearchTrace,
  PRACTICE_ARRAY,
  PRACTICE_BINARY_SEARCH_STEPS,
  PRACTICE_TARGET,
  type BinarySearchStep,
} from "@/lib/visualizer/binary-search-steps";

interface BinarySearchVisualizerProps {
  array?: readonly number[];
  target?: number;
  steps?: BinarySearchStep[];
  title?: string;
  initialStepIndex?: number;
  locked?: boolean;
  lockReason?: string;
}

export function BinarySearchVisualizer({
  array = DEMO_ARRAY,
  target = DEMO_TARGET,
  steps: providedSteps,
  title = "Interactive Trace",
  initialStepIndex = 0,
  locked = false,
  lockReason = "Reference trace stays hidden while you solve the assessed problem so Flora doesn't spoil your attempt.",
}: BinarySearchVisualizerProps) {
  const steps = useMemo(() => {
    if (providedSteps && providedSteps.length > 0) return providedSteps;
    if (
      array.length === PRACTICE_ARRAY.length &&
      target === PRACTICE_TARGET &&
      array.every((v, i) => v === PRACTICE_ARRAY[i])
    ) {
      return PRACTICE_BINARY_SEARCH_STEPS;
    }
    return generateBinarySearchTrace(array, target);
  }, [array, target, providedSteps]);

  const [stepIndex, setStepIndex] = useState(() =>
    Math.min(Math.max(0, initialStepIndex), Math.max(0, steps.length - 1))
  );
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setStepIndex((prev) => Math.min(prev, Math.max(0, steps.length - 1)));
  }, [steps.length]);

  useEffect(() => {
    if (!playing || locked) return;
    if (stepIndex >= steps.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => {
      setStepIndex((prev) => Math.min(prev + 1, steps.length - 1));
    }, 1700);
    return () => clearTimeout(timer);
  }, [playing, stepIndex, steps.length, locked]);

  if (locked) {
    return (
      <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-selected)] text-[var(--accent-primary)]">
            <Lock className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[13.5px] font-semibold text-[var(--text-primary)]">
              Trace locked during active assessment
            </p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-muted)]">
              {lockReason}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const current = steps[stepIndex];
  if (!current) return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === steps.length - 1;

  const actionTone =
    current.action === "found"
      ? "success"
      : current.action === "not-found"
        ? "pink"
        : "lavender";

  const actionLabel =
    current.action === "found"
      ? "Target Found"
      : current.action === "move-right"
        ? `Move Right (low = ${current.nextLow})`
        : current.action === "move-left"
          ? `Move Left (high = ${current.nextHigh})`
          : "Target Absent";

  return (
    <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-heading text-[14.5px] font-semibold text-[var(--text-primary)]">
            {title}
          </h3>
          <Badge tone="neutral">
            Target:{" "}
            <span style={{ fontFamily: "var(--font-mono)" }}>{target}</span>
          </Badge>
          <Badge tone={actionTone}>{actionLabel}</Badge>
        </div>

        <span className="text-[12px] font-medium text-[var(--text-muted)]">
          Iteration {current.iteration} of {steps.length}
        </span>
      </div>

      {/* Array cells & low / mid / high pointers */}
      <div className="flora-scroll overflow-x-auto pb-1">
        <div className="inline-flex min-w-full items-stretch gap-1.5 sm:gap-2">
          {array.map((val, idx) => {
            const inRange = idx >= current.low && idx <= current.high;
            const isMid = idx === current.mid;
            const isLow = idx === current.low;
            const isHigh = idx === current.high;
            const isFound = isMid && current.action === "found";

            const pointers: string[] = [];
            if (isLow) pointers.push("L");
            if (isMid) pointers.push("M");
            if (isHigh) pointers.push("H");

            return (
              <div
                key={idx}
                className="flex min-w-[44px] flex-1 flex-col items-center gap-1"
              >
                {/* Pointer pill */}
                <div className="h-5 flex items-center justify-center">
                  {pointers.length > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none ${
                        isFound
                          ? "bg-[var(--bg-success)] text-[var(--text-primary)] border border-[var(--success-border)]"
                          : isMid
                            ? "bg-[var(--accent-primary)] text-white"
                            : "bg-[var(--bg-selected)] text-[var(--accent-primary)]"
                      }`}
                      style={{ fontFamily: "var(--font-mono)" }}
                    >
                      {pointers.join("·")}
                    </span>
                  )}
                </div>

                {/* Cell */}
                <div
                  className={`flex h-11 w-full items-center justify-center rounded-xl border text-[14px] font-semibold transition-all ${
                    isFound
                      ? "border-[var(--success-border)] bg-[var(--bg-success)] text-[var(--text-primary)]"
                      : isMid
                        ? "border-[var(--accent-primary)] bg-[var(--bg-selected)] text-[var(--text-primary)]"
                        : inRange
                          ? "border-[var(--border-soft)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                          : "border-dashed border-[var(--border-soft)] bg-transparent text-[var(--text-muted)] opacity-45"
                  }`}
                  style={{ fontFamily: "var(--font-mono)" }}
                >
                  {val}
                </div>

                {/* Index */}
                <span
                  className={`text-[11px] ${
                    inRange
                      ? "text-[var(--text-muted)]"
                      : "text-[var(--text-muted)]/50"
                  }`}
                  style={{ fontFamily: "var(--font-mono)" }}
                >
                  {idx}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Legend + state summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-canvas)] px-3 py-2 text-[12px]">
        <div
          className="flex flex-wrap items-center gap-3 text-[var(--text-primary)]"
          style={{ fontFamily: "var(--font-mono)" }}
        >
          <span>low={current.low}</span>
          <span>high={current.high}</span>
          <span>mid={current.mid}</span>
          <span className="font-semibold text-[var(--accent-primary)]">
            {current.comparisonText}
          </span>
        </div>
        <span className="text-[11px] text-[var(--text-muted)]">
          L = low · M = mid · H = high · Faded = discarded
        </span>
      </div>

      {/* WHY explanation */}
      <p className="text-[13px] leading-relaxed text-[var(--text-primary)]">
        <strong className="font-semibold text-[var(--accent-primary)]">
          Why:{" "}
        </strong>
        {current.whyExplanation}
      </p>

      {/* Step controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-soft)]">
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setPlaying(false);
              setStepIndex((p) => Math.max(0, p - 1));
            }}
            disabled={isFirst}
            aria-label="Previous step"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Previous</span>
          </Button>

          <Button
            size="sm"
            variant="primary"
            onClick={() => {
              if (playing) {
                setPlaying(false);
              } else {
                if (isLast) setStepIndex(0);
                setPlaying(true);
              }
            }}
            aria-label={playing ? "Pause trace" : "Play trace"}
          >
            {playing ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>Play</span>
              </>
            )}
          </Button>

          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setPlaying(false);
              setStepIndex((p) => Math.min(steps.length - 1, p + 1));
            }}
            disabled={isLast}
            aria-label="Next step"
          >
            <span>Next</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>

        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setPlaying(false);
            setStepIndex(0);
          }}
          disabled={isFirst && !playing}
          aria-label="Reset trace"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset</span>
        </Button>
      </div>
    </div>
  );
}
