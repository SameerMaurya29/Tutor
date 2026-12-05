import React from "react";

interface SurfaceProps {
  children: React.ReactNode;
  paper?: boolean;
  className?: string;
}

export function Surface({
  children,
  paper = false,
  className = "",
}: SurfaceProps) {
  return (
    <div
      className={`rounded-2xl border border-[var(--border-soft)] ${
        paper ? "flora-paper" : "bg-[var(--bg-surface)]"
      } ${className}`}
    >
      {children}
    </div>
  );
}
