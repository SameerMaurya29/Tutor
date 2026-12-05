import React from "react";

type BadgeTone = "neutral" | "lavender" | "pink" | "success";

interface BadgeProps {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral:
    "bg-[var(--bg-canvas)] text-[var(--text-muted)] border border-[var(--border-soft)]",
  lavender:
    "bg-[var(--bg-selected)] text-[var(--accent-primary)] border border-[var(--accent-lavender)]/40",
  pink:
    "bg-[var(--accent-pink)] text-[var(--text-primary)] border border-[var(--border-soft)]",
  success:
    "bg-[var(--bg-success)] text-[var(--text-primary)] border border-[#c5d9c2]",
};

export function Badge({
  children,
  tone = "neutral",
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium leading-4 ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
