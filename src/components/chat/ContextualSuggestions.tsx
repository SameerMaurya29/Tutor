"use client";

import React, { useEffect, useState } from "react";

const SUGGESTIONS = [
  "Explain it visually...",
  "Why does this work?",
  "Show me an example...",
  "Give me a practice question...",
  "Explain this more simply...",
];

export function ContextualSuggestions({ visible = true }: { visible?: boolean }) {
  const [index, setIndex] = useState(0);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (!visible) return;

    let fadeTimer: ReturnType<typeof setTimeout> | null = null;
    const interval = setInterval(() => {
      setFading(true);
      fadeTimer = setTimeout(() => {
        setIndex((prev) => (prev + 1) % SUGGESTIONS.length);
        setFading(false);
      }, 280);
    }, 4200);

    return () => {
      clearInterval(interval);
      if (fadeTimer) clearTimeout(fadeTimer);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <p
      aria-live="off"
      className={`select-none px-1 text-[12px] text-[var(--text-muted)] transition-opacity duration-300 ${
        fading ? "opacity-25" : "opacity-80"
      }`}
    >
      Try asking: <span className="italic">{SUGGESTIONS[index]}</span>
    </p>
  );
}
