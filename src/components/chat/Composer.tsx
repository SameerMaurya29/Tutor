"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUp,
  FileCode2,
  FileImage,
  FileText,
  Loader2,
  Paperclip,
  X,
} from "lucide-react";
import {
  parseAttachmentFile,
  validateAttachmentFile,
} from "@/lib/files/parser";
import { ContextualSuggestions } from "./ContextualSuggestions";
import type { ChatAttachmentDraft } from "./types";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface ComposerProps {
  onSend: (text: string, attachments: ChatAttachmentDraft[]) => void;
  onTypingChange?: (isTyping: boolean) => void;
  disabled?: boolean;
  placeholder?: string;
  showSuggestions?: boolean;
}

export function Composer({
  onSend,
  onTypingChange,
  disabled = false,
  placeholder = "Ask about Binary Search or share your step-by-step trace...",
  showSuggestions = true,
}: ComposerProps) {
  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<ChatAttachmentDraft[]>([]);
  const [attachmentNotice, setAttachmentNotice] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const nextHeight = Math.min(Math.max(el.scrollHeight, 36), 160);
    el.style.height = `${nextHeight}px`;
  }, [text]);

  useEffect(() => {
    onTypingChange?.(text.trim().length > 0);
  }, [text, onTypingChange]);

  const isProcessingAttachments = attachments.some(
    (a) => a.status === "processing"
  );
  const hasValidAttachments = attachments.some((a) => a.status === "ready");
  const canSend =
    !disabled &&
    !isProcessingAttachments &&
    (text.trim().length > 0 || hasValidAttachments);

  const handleSubmit = () => {
    if (!canSend) return;
    const readyAttachments = attachments.filter((a) => a.status === "ready");
    onSend(text.trim(), readyAttachments);
    setText("");
    setAttachments([]);
    setAttachmentNotice(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = "36px";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFilesSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    setAttachmentNotice(null);
    const pendingJobs: {
      file: File;
      id: string;
      extension: string;
      kind: NonNullable<ReturnType<typeof validateAttachmentFile>["kind"]>;
    }[] = [];

    for (const file of Array.from(fileList)) {
      const check = validateAttachmentFile(file);
      if (!check.valid || !check.kind) {
        setAttachmentNotice(check.error ?? "Unsupported attachment.");
        continue;
      }

      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      pendingJobs.push({
        file,
        id,
        extension: check.extension,
        kind: check.kind,
      });
    }

    if (pendingJobs.length > 0) {
      setAttachments((prev) => [
        ...prev,
        ...pendingJobs.map((job) => ({
          id: job.id,
          name: job.file.name,
          mimeType: job.file.type || "application/octet-stream",
          extension: job.extension,
          sizeBytes: job.file.size,
          kind: job.kind,
          status: "processing" as const,
          statusLabel: "Processing...",
        })),
      ]);

      await Promise.all(
        pendingJobs.map(async (job) => {
          const parsed = await parseAttachmentFile(
            job.file,
            job.id,
            job.extension,
            job.kind
          );
          if (parsed.previewUrl) {
            previewUrlsRef.current.add(parsed.previewUrl);
          }
          setAttachments((prev) =>
            prev.map((item) => (item.id === job.id ? parsed : item))
          );
        })
      );
    }

    e.target.value = "";
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
        previewUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
  };

  return (
    <div className="shrink-0 z-20 border-t border-[var(--border-soft)] bg-[var(--bg-canvas)]/95 px-3 py-2.5 backdrop-blur-xs sm:px-6">
      <div className="mx-auto w-full max-w-[720px] space-y-2">
        {showSuggestions && <ContextualSuggestions visible={text.length === 0} />}

        {attachmentNotice && (
          <p className="px-1 text-[12px] text-[#b4536b]" role="alert">
            {attachmentNotice}
          </p>
        )}

        <div className="flex min-h-[64px] flex-col justify-center rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] px-3 py-2.5 shadow-[0_1px_4px_rgba(48,45,53,0.04)] transition-colors focus-within:border-[var(--accent-lavender)]">
          {/* Attachment preview strip */}
          {attachments.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2 pb-1">
              {attachments.map((att) => {
                const Icon =
                  att.kind === "image"
                    ? FileImage
                    : att.kind === "code"
                      ? FileCode2
                      : FileText;
                return (
                  <div
                    key={att.id}
                    title={att.errorMessage}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-[12px] ${
                      att.status === "error"
                        ? "border-[#dca5b2] bg-[var(--accent-pink)]/45"
                        : "border-[var(--border-soft)] bg-[var(--bg-canvas)]"
                    }`}
                  >
                    {att.status === "processing" ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-primary)] shrink-0" />
                    ) : att.status === "error" ? (
                      <AlertCircle className="h-4 w-4 text-[#b4536b] shrink-0" />
                    ) : att.previewUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={att.previewUrl}
                        alt={att.name}
                        className="h-7 w-7 rounded-md object-cover border border-[var(--border-soft)]"
                      />
                    ) : (
                      <Icon className="h-4 w-4 text-[var(--accent-primary)] shrink-0" />
                    )}
                    <div className="min-w-0 leading-tight">
                      <p className="max-w-[140px] truncate font-medium text-[var(--text-primary)]">
                        {att.name}
                      </p>
                      <p className="text-[10.5px] text-[var(--text-muted)]">
                        {att.extension.toUpperCase()} · {formatBytes(att.sizeBytes)} ·{" "}
                        {att.statusLabel}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAttachment(att.id)}
                      className="rounded-md p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-selected)] hover:text-[var(--text-primary)] cursor-pointer"
                      aria-label={`Remove ${att.name}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.docx,.cpp,.java,.py"
              onChange={handleFilesSelected}
              className="hidden"
              aria-hidden="true"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled}
              className="mb-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-selected)]/60 hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
              aria-label="Attach file"
              title="Attach PDF, image, TXT, DOCX, or code file"
            >
              <Paperclip className="h-4 w-4" />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={disabled}
              placeholder={placeholder}
              aria-label="Message Flora"
              className="flora-scroll min-h-[36px] max-h-[160px] flex-1 resize-none overflow-y-auto bg-transparent py-1.5 text-[14.5px] leading-[1.5] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/80 focus:outline-none disabled:opacity-50"
            />

            <button
              type="button"
              onClick={handleSubmit}
              disabled={!canSend}
              aria-label="Send message"
              className="mb-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:bg-[var(--border-soft)] disabled:text-[var(--text-muted)] cursor-pointer disabled:cursor-default"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
