"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import { DynamicVisualRenderer } from "@/components/visualizer/DynamicVisualRenderer";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { splitMessageIntoInlineSegments } from "./markdown-utils";

/**
 * Renders a single block of assistant content: Markdown, inline
 * <flora-visual> visuals, and safe streaming placeholders. Shared by normal
 * message bubbles and by individual lesson steps so both stay consistent.
 */
export function MessageContent({
  content,
  isStreaming = false,
}: {
  content: string;
  isStreaming?: boolean;
}) {
  const segments = splitMessageIntoInlineSegments(content, isStreaming);

  return (
    <div className="space-y-3">
      {segments.map((seg, idx) => {
        if (seg.kind === "visual") {
          return (
            <div key={`vis-${idx}`} className="py-1">
              <DynamicVisualRenderer visual={seg.payload} />
            </div>
          );
        }
        if (seg.kind === "visual-loading") {
          return (
            <div
              key={`vis-load-${idx}`}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] px-3 py-2 text-[12px] text-[var(--text-muted)]"
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent-primary)]" />
              <span>Preparing visual diagram...</span>
            </div>
          );
        }
        if (seg.kind === "visual-fallback") {
          return (
            <div
              key={`vis-fallback-${idx}`}
              className="my-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] px-4 py-3 text-[13px] text-[var(--text-muted)]"
            >
              A diagram was captured here but couldn&apos;t be displayed. Ask
              Flora to re-explain it in text at any time.
            </div>
          );
        }
        return (
          <MarkdownRenderer
            key={`md-${idx}`}
            content={seg.content}
            isStreaming={isStreaming && idx === segments.length - 1}
          />
        );
      })}
    </div>
  );
}
