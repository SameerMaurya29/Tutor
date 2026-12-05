"use client";

import React, { useEffect, useState } from "react";
import { Monitor, Moon, Palette, Sun } from "lucide-react";
import { Surface } from "@/components/ui/Surface";
import {
  applyThemePreference,
  getStoredThemePreference,
  type ThemePreference,
} from "@/lib/theme/theme-store";

const THEME_OPTIONS: {
  value: ThemePreference;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export function ThemeToggle() {
  const [themePref, setThemePref] = useState<ThemePreference>("system");

  useEffect(() => {
    setThemePref(getStoredThemePreference());
  }, []);

  const handleThemeSelect = (pref: ThemePreference) => {
    setThemePref(pref);
    applyThemePreference(pref);
  };

  return (
    <Surface className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-selected)] text-[var(--accent-primary)]">
            <Palette className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-heading text-[16px] font-semibold text-[var(--text-primary)]">
              Appearance
            </h2>
            <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
              Warm ivory light mode, warm dark mode, or match your system.
            </p>
          </div>
        </div>

        <div
          role="radiogroup"
          aria-label="Theme preference"
          className="inline-flex rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-1"
        >
          {THEME_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = themePref === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => handleThemeSelect(opt.value)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--bg-selected)] text-[var(--accent-primary)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </Surface>
  );
}
