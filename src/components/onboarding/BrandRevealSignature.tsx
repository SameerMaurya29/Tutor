"use client";

import React, { useEffect, useState } from "react";
import { FloraMascot } from "@/components/chat/FloraMascot";
import { playBrandRevealSound } from "@/lib/audio/sound-engine";

interface BrandRevealSignatureProps {
  username?: string;
  onDone: () => void;
}

export function BrandRevealSignature({
  username,
  onDone,
}: BrandRevealSignatureProps) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    void playBrandRevealSound();

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const pauseMs = prefersReduced ? 1100 : 2300;
    const exitDurationMs = prefersReduced ? 100 : 420;

    const fadeTimer = setTimeout(() => {
      setExiting(true);
    }, pauseMs);

    const doneTimer = setTimeout(() => {
      onDone();
    }, pauseMs + exitDurationMs);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [onDone]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-50 flex items-center justify-center px-6 transition-opacity duration-400 ${
        exiting ? "opacity-0" : "opacity-100"
      }`}
      style={{
        background:
          "radial-gradient(circle at 50% 44%, var(--bg-selected) 0%, var(--bg-canvas) 62%)",
      }}
    >
      <div className="relative flex max-w-sm flex-col items-center text-center">
        {/* Subtle breathing halo detail behind wordmark */}
        <div
          aria-hidden="true"
          className="flora-halo-breathe pointer-events-none absolute -top-6 h-28 w-28 rounded-full bg-[var(--accent-pink)]/55 blur-xl"
        />

        {/* Compact, elegant Flora signature */}
        <div className="flora-fade-up relative flex items-center gap-2.5">
          <FloraMascot state="idle" size="sm" />
          <span className="font-heading text-[24px] font-semibold tracking-tight text-[var(--text-primary)]">
            Flora
          </span>
          {/* Subtle botanical accent */}
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            className="text-[var(--accent-primary)] opacity-80"
          >
            <path
              d="M3 13C3 7.5 7.5 3 13 3C13 8.5 8.5 13 3 13Z"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path
              d="M3 13L9.5 6.5"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <p className="flora-fade-up-delay-1 mt-4 font-heading text-[16px] font-semibold text-[var(--text-primary)]">
          A little space to grow.
        </p>

        <p className="flora-fade-up-delay-2 mt-1 text-[13.5px] italic text-[var(--text-muted)]">
          {username
            ? `Your curiosity belongs here, ${username}.`
            : "Your curiosity belongs here."}
        </p>
      </div>
    </div>
  );
}
