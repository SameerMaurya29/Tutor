"use client";

import React from "react";
import type { FloraMascotState } from "./types";

interface FloraMascotProps {
  state?: FloraMascotState;
  size?: "sm" | "md";
  className?: string;
}

const STATE_ANIMATION: Record<FloraMascotState, string> = {
  idle: "flora-anim-idle",
  listening: "flora-anim-listening",
  thinking: "flora-anim-thinking",
  explaining: "flora-anim-explaining",
  "generating-notes": "flora-anim-notes",
  success: "flora-anim-success",
  error: "flora-anim-error",
};

const STATE_LABEL: Record<FloraMascotState, string> = {
  idle: "Flora is ready",
  listening: "Flora is listening",
  thinking: "Flora is thinking",
  explaining: "Flora is explaining",
  "generating-notes": "Flora is writing notes",
  success: "Flora is celebrating",
  error: "Flora noticed an issue",
};

export function FloraMascot({
  state = "idle",
  size = "md",
  className = "",
}: FloraMascotProps) {
  const px = size === "sm" ? 32 : 42;
  const animClass = STATE_ANIMATION[state];

  return (
    <div
      className={`inline-flex items-center gap-2 shrink-0 ${className}`}
      role="img"
      aria-label={STATE_LABEL[state]}
      title={STATE_LABEL[state]}
    >
      <svg
        width={px}
        height={px}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={animClass}
      >
        {/* Success sparkle */}
        {state === "success" && (
          <g>
            <path
              d="M39 7L40 10L43 11L40 12L39 15L38 12L35 11L38 10L39 7Z"
              fill="#9FC69B"
            />
            <circle cx="9" cy="11" r="2" fill="#DFEBDD" />
          </g>
        )}

        {/* Fluffy pastel-pink cloud body */}
        <circle cx="15" cy="18" r="9" fill="#F6E2EA" />
        <circle cx="33" cy="18" r="9" fill="#F6E2EA" />
        <circle cx="24" cy="13" r="10" fill="#F6E2EA" />
        <circle cx="13" cy="28" r="9" fill="#F6E2EA" />
        <circle cx="35" cy="28" r="9" fill="#F6E2EA" />
        <rect x="10" y="16" width="28" height="22" rx="11" fill="#F6E2EA" />

        {/* Subtle outline */}
        <circle
          cx="24"
          cy="25"
          r="15.5"
          stroke="#E5C8D5"
          strokeWidth="0.75"
          opacity="0.7"
        />

        {/* Rounded cream face */}
        <ellipse cx="24" cy="26" rx="11.5" ry="9.8" fill="#FFFDF9" />

        {/* Soft rosy cheeks */}
        <ellipse cx="16.8" cy="28.2" rx="2.1" ry="1.2" fill="#F2BFD0" opacity="0.85" />
        <ellipse cx="31.2" cy="28.2" rx="2.1" ry="1.2" fill="#F2BFD0" opacity="0.85" />

        {/* Eyes by state */}
        {state === "success" ? (
          <g stroke="#302D35" strokeWidth="1.7" strokeLinecap="round">
            <path d="M17.5 24.5C18.3 23 19.8 23 20.6 24.5" />
            <path d="M27.4 24.5C28.2 23 29.7 23 30.5 24.5" />
          </g>
        ) : state === "error" ? (
          <g stroke="#302D35" strokeWidth="1.6" strokeLinecap="round">
            <circle cx="19" cy="24.5" r="1.2" fill="#302D35" stroke="none" />
            <circle cx="29" cy="24.5" r="1.2" fill="#302D35" stroke="none" />
            <path d="M17 21.6L20.4 22.3" />
            <path d="M31 21.6L27.6 22.3" />
          </g>
        ) : state === "thinking" ? (
          <g>
            <circle cx="19.3" cy="23.2" r="1.35" fill="#302D35" />
            <circle cx="29.3" cy="23.2" r="1.35" fill="#302D35" />
          </g>
        ) : (
          <g className={state === "idle" ? "flora-anim-blink" : undefined}>
            <circle
              cx="19"
              cy="24.2"
              r={state === "listening" ? 1.55 : 1.35}
              fill="#302D35"
            />
            <circle
              cx="29"
              cy="24.2"
              r={state === "listening" ? 1.55 : 1.35}
              fill="#302D35"
            />
            <circle cx="19.5" cy="23.7" r="0.45" fill="#FFFFFF" />
            <circle cx="29.5" cy="23.7" r="0.45" fill="#FFFFFF" />
          </g>
        )}

        {/* Mouth by state */}
        {state === "error" ? (
          <path
            d="M21.8 29.6C22.8 28.5 25.2 28.5 26.2 29.6"
            stroke="#302D35"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        ) : state === "explaining" ? (
          <ellipse cx="24" cy="28.8" rx="1.6" ry="1.3" fill="#302D35" />
        ) : state === "thinking" ? (
          <circle cx="24.8" cy="28.8" r="1.05" fill="#302D35" />
        ) : (
          <path
            d="M21.8 28.2C22.8 29.5 25.2 29.5 26.2 28.2"
            stroke="#302D35"
            strokeWidth="1.45"
            strokeLinecap="round"
          />
        )}

        {/* Tiny pencil for generating-notes */}
        {state === "generating-notes" && (
          <g transform="translate(33, 29) rotate(-25)">
            <rect x="0" y="0" width="3.2" height="9" rx="1" fill="#A995C9" />
            <polygon points="0,9 3.2,9 1.6,12" fill="#302D35" />
          </g>
        )}
      </svg>

      {state === "thinking" && (
        <span className="inline-flex items-center gap-1" aria-hidden="true">
          <span className="flora-dot-1 h-1.5 w-1.5 rounded-full bg-[var(--accent-lavender)]" />
          <span className="flora-dot-2 h-1.5 w-1.5 rounded-full bg-[var(--accent-lavender)]" />
          <span className="flora-dot-3 h-1.5 w-1.5 rounded-full bg-[var(--accent-lavender)]" />
        </span>
      )}
    </div>
  );
}
