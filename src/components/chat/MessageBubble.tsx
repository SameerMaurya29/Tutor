"use client";

import React from "react";
import { FileCode2, FileImage, FileText, Loader2 } from "lucide-react";
import { DynamicVisualRenderer } from "@/components/visualizer/DynamicVisualRenderer";
import { CompletionSummary } from "./CompletionSummary";
import { FloraMascot } from "./FloraMascot";
import { LessonStepper } from "./LessonStepper";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { MessageContent } from "./MessageContent";
import type { ChatAttachmentDraft, ChatMessage } from "./types";

const KIND_LABELS: Record<NonNullable<ChatMessage["kind"]>, string> = {
  explanation: "Concept",
  clarification: "Clarification",
  evaluation: "Check-in",
  hint: "Hint",
  solution: "Worked Solution",
  completion: "Summary",
  redirect: "Focus",
};

function AttachmentTag({ attachment }: { attachment: ChatAttachmentDraft }) {
  const Icon =
    attachment.kind === "image"
      ? FileImage
      : attachment.kind === "code"
        ? FileCode2
        : FileText;

  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-soft)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] text-[var(--text-primary)]">
      <Icon className="h-3.5 w-3.5 text-[var(--accent-primary)] shrink-0" />
      <span className="max-w-[160px] truncate">{attachment.name}</span>
    </span>
  );
}

export function MessageBubble({
  message,
  isStreaming = false,
}: {
  message: ChatMessage;
  isStreaming?: boolean;
}) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] sm:max-w-[76%] space-y-2 rounded-2xl rounded-br-md bg-[var(--bg-selected)] px-4 py-2.5 text-[14.5px] leading-[1.55] text-[var(--text-primary)]">
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {message.attachments.map((att) => (
                <AttachmentTag key={att.id} attachment={att} />
              ))}
            </div>
          )}
          {message.content && (
            <p className="whitespace-pre-wrap break-words">{message.content}</p>
          )}
        </div>
      </div>
    );
  }

  const lessonPending = Boolean(message.lessonPending && !message.lesson);

  if (message.lesson) {
    return (
      <div className="flex items-start gap-3">
        <div className="mt-0.5 shrink-0">
          <FloraMascot state="idle" size="sm" />
        </div>
        <div className="min-w-0 flex-1 space-y-2.5 pt-0.5">
          <LessonStepper lesson={message.lesson} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 shrink-0">
        <FloraMascot state={isStreaming ? "explaining" : "idle"} size="sm" />
      </div>

      <div className="min-w-0 flex-1 space-y-2.5 pt-0.5">
        {message.kind && (
          <span className="inline-block text-[11px] font-medium uppercase tracking-wider text-[var(--accent-primary)]">
            {KIND_LABELS[message.kind]}
          </span>
        )}

        {lessonPending ? (
          <div className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] px-3 py-2 text-[12px] text-[var(--text-muted)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent-primary)]" />
            <span>Building your step-by-step lesson...</span>
          </div>
        ) : (
          <MessageContent content={message.content} isStreaming={isStreaming} />
        )}

        {message.formula && (
          <div
            className="overflow-x-auto rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-[13px] text-[var(--text-primary)]"
            style={{ fontFamily: "var(--font-mono)" }}
          >
            {message.formula}
          </div>
        )}

        {message.codeSnippet && (
          <MarkdownRenderer
            content={`\`\`\`\n${message.codeSnippet}\n\`\`\``}
          />
        )}

        {message.visual && (
          <div className="pt-1">
            <DynamicVisualRenderer visual={message.visual} />
          </div>
        )}

        {message.completion && (
          <CompletionSummary
            completion={message.completion}
            checkpointsChecked={message.checkpointsChecked}
          />
        )}
      </div>
    </div>
  );
}
