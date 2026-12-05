"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { FloraMascot } from "./FloraMascot";
import { MessageBubble } from "./MessageBubble";
import type { ChatMessage } from "./types";

interface MessageListProps {
  messages: ChatMessage[];
  isThinking: boolean;
}

const NEAR_BOTTOM_THRESHOLD_PX = 84;

export function MessageList({ messages, isThinking }: MessageListProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);
  const prevCountRef = useRef(messages.length);
  const prevLastContentRef = useRef(
    messages[messages.length - 1]?.content ?? ""
  );

  const [hasNewBelow, setHasNewBelow] = useState(false);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    const container = scrollContainerRef.current;
    if (!container) return;
    container.scrollTo({
      top: container.scrollHeight,
      behavior,
    });
    isNearBottomRef.current = true;
    setHasNewBelow(false);
  }, []);

  const handleScroll = () => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    const near = distanceFromBottom <= NEAR_BOTTOM_THRESHOLD_PX;
    isNearBottomRef.current = near;
    if (near) {
      setHasNewBelow(false);
    }
  };

  const lastMessage = messages[messages.length - 1];
  const lastContent = lastMessage?.content ?? "";
  const lastRole = lastMessage?.role;

  useEffect(() => {
    const countChanged = messages.length !== prevCountRef.current;
    const contentGrew = lastContent.length > prevLastContentRef.current.length;
    const resetToWelcome = messages.length <= 1;

    prevCountRef.current = messages.length;
    prevLastContentRef.current = lastContent;

    // When user sends a new message or resets chat, always bring view to latest message
    if ((countChanged && lastRole === "user") || resetToWelcome) {
      scrollToBottom("smooth");
      return;
    }

    if (isNearBottomRef.current) {
      // Use instant scroll during high-frequency streaming deltas to avoid animation lag
      scrollToBottom(contentGrew && !countChanged ? "auto" : "smooth");
    } else if (countChanged || contentGrew || isThinking) {
      setHasNewBelow(true);
    }
  }, [
    messages.length,
    lastContent,
    lastRole,
    isThinking,
    scrollToBottom,
  ]);

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flora-scroll h-full overflow-y-auto px-4 py-5 sm:px-6"
      >
        <div className="mx-auto flex w-full max-w-[720px] flex-col gap-5 pb-4">
          {messages.map((message, idx) => (
            <MessageBubble
              key={message.id}
              message={message}
              isStreaming={
                isThinking &&
                idx === messages.length - 1 &&
                message.role === "assistant"
              }
            />
          ))}

          {isThinking && (
            <div
              className="flex items-center gap-3"
              role="status"
              aria-live="polite"
            >
              <FloraMascot state="thinking" size="sm" />
              <span className="text-[13px] text-[var(--text-muted)]">
                Flora is thinking...
              </span>
            </div>
          )}

          <div ref={bottomRef} className="h-1" />
        </div>
      </div>

      {/* Small scroll-to-bottom button when new messages arrive while user is reading older messages */}
      {hasNewBelow && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-4">
          <button
            type="button"
            onClick={() => scrollToBottom("smooth")}
            aria-label="Scroll to latest messages"
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[var(--border-soft)] bg-[var(--bg-surface)] px-3 py-1.5 text-[12px] font-medium text-[var(--accent-primary)] shadow-[0_2px_10px_rgba(48,45,53,0.12)] hover:bg-[var(--bg-selected)] transition-colors cursor-pointer"
          >
            <ArrowDown className="h-3.5 w-3.5" />
            <span>New messages</span>
          </button>
        </div>
      )}
    </div>
  );
}
