"use client";

import React from "react";
import { ArrowDown, ArrowRight } from "lucide-react";
import type { DynamicVisualPayload } from "@/lib/visualizer/binary-search-steps";
import { BinarySearchVisualizer } from "./BinarySearchVisualizer";

export function DynamicVisualRenderer({
  visual,
  locked = false,
}: {
  visual: DynamicVisualPayload;
  locked?: boolean;
}) {
  switch (visual.type) {
    case "binary-search-trace":
      return (
        <BinarySearchVisualizer
          array={visual.array}
          target={visual.target}
          title={visual.title ?? "Binary Search Trace"}
          initialStepIndex={visual.highlightStep ?? 0}
          locked={locked}
        />
      );

    case "process-flow":
      return (
        <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-4 space-y-3">
          <h3 className="font-heading text-[14px] font-semibold text-[var(--text-primary)]">
            {visual.title}
          </h3>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-stretch">
            {visual.steps.map((step, idx) => (
              <React.Fragment key={idx}>
                <div className="flex-1 min-w-[140px] rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--accent-primary)]">
                    Step {idx + 1}
                  </span>
                  <p className="mt-0.5 text-[13px] font-semibold text-[var(--text-primary)]">
                    {step.label}
                  </p>
                  <p className="mt-1 text-[12px] leading-relaxed text-[var(--text-muted)]">
                    {step.detail}
                  </p>
                </div>
                {idx < visual.steps.length - 1 && (
                  <div className="flex items-center justify-center text-[var(--accent-lavender)]">
                    <ArrowDown className="h-4 w-4 sm:hidden" />
                    <ArrowRight className="hidden h-4 w-4 sm:block" />
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      );

    case "comparison":
      return (
        <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-4 space-y-3 overflow-x-auto">
          <h3 className="font-heading text-[14px] font-semibold text-[var(--text-primary)]">
            {visual.title}
          </h3>
          <table className="w-full min-w-[360px] border-collapse text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-[var(--border-soft)] text-[var(--text-muted)]">
                <th className="py-1.5 pr-3 font-medium">Aspect</th>
                <th className="py-1.5 px-3 font-semibold text-[var(--accent-primary)]">
                  {visual.leftTitle}
                </th>
                <th className="py-1.5 pl-3 font-semibold text-[var(--text-primary)]">
                  {visual.rightTitle}
                </th>
              </tr>
            </thead>
            <tbody>
              {visual.rows.map((row, idx) => (
                <tr
                  key={idx}
                  className="border-b border-[var(--border-soft)]/60 last:border-none"
                >
                  <td className="py-2 pr-3 font-medium text-[var(--text-primary)]">
                    {row.aspect}
                  </td>
                  <td className="py-2 px-3 text-[var(--text-muted)]">{row.left}</td>
                  <td className="py-2 pl-3 text-[var(--text-muted)]">{row.right}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

    case "formula-highlight":
      return (
        <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-4 space-y-3">
          <h3 className="font-heading text-[14px] font-semibold text-[var(--text-primary)]">
            {visual.title}
          </h3>
          <div
            className="overflow-x-auto rounded-xl bg-[var(--bg-selected)]/60 px-3.5 py-2.5 text-[13.5px] font-medium text-[var(--text-primary)]"
            style={{ fontFamily: "var(--font-mono)" }}
          >
            {visual.formula}
          </div>
          {visual.variables.length > 0 && (
            <ul className="space-y-1 text-[12.5px]">
              {visual.variables.map((v, idx) => (
                <li key={idx} className="flex items-baseline gap-2">
                  <code
                    className="rounded bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[12px] font-semibold text-[var(--accent-primary)]"
                    style={{ fontFamily: "var(--font-mono)" }}
                  >
                    {v.symbol}
                  </code>
                  <span className="text-[var(--text-muted)]">{v.meaning}</span>
                </li>
              ))}
            </ul>
          )}
          {visual.note && (
            <p className="text-[12px] text-[var(--text-muted)]">{visual.note}</p>
          )}
        </div>
      );

    case "concept-map":
      return (
        <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-4 space-y-3">
          <h3 className="font-heading text-[14px] font-semibold text-[var(--text-primary)]">
            {visual.title}
          </h3>
          <div className="rounded-xl bg-[var(--bg-selected)] px-3 py-2 text-center text-[13px] font-semibold text-[var(--accent-primary)]">
            {visual.center}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {visual.branches.map((branch, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-2.5"
              >
                <p className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                  {branch.label}
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                  {branch.summary}
                </p>
              </div>
            ))}
          </div>
        </div>
      );
  }
}
