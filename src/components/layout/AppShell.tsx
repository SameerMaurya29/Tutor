"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  History,
  Menu,
  Moon,
  NotebookPen,
  Pin,
  PinOff,
  Settings,
  Sun,
  X,
} from "lucide-react";
import { OnboardingFlow } from "@/components/onboarding/OnboardingFlow";
import { NAV_ITEMS, type NavItem } from "./nav-items";
import {
  applyThemePreference,
  getStoredThemePreference,
  resolveEffectiveTheme,
  type ResolvedTheme,
} from "@/lib/theme/theme-store";

const SIDEBAR_PIN_KEY = "flora:v1:sidebar-pinned";
const ONBOARDED_KEY = "flora:v1:onboarded";

const NAV_ICONS: Record<NavItem["href"], React.ComponentType<{ className?: string }>> = {
  "/": BookOpen,
  "/notes": NotebookPen,
  "/history": History,
  "/settings": Settings,
};

function FloraBrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f6e2ea] border border-[var(--border-soft)]"
      >
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#fffdf9]">
          <span className="flex items-center gap-1">
            <span className="h-1 w-1 rounded-full bg-[#302d35]" />
            <span className="h-1 w-1 rounded-full bg-[#302d35]" />
          </span>
        </span>
      </span>
      {!compact && (
        <div className="min-w-0">
          <p className="font-heading text-[15px] font-semibold leading-tight text-[var(--text-primary)] truncate">
            Flora
          </p>
          <p className="text-[11px] leading-tight text-[var(--text-muted)] truncate">
            Learn gently
          </p>
        </div>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [effectiveTheme, setEffectiveTheme] = useState<ResolvedTheme>("light");
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const leaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mobileCloseRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    try {
      const savedPin = window.localStorage.getItem(SIDEBAR_PIN_KEY);
      if (savedPin === "true") {
        setPinned(true);
      }
      const onboarded = window.localStorage.getItem(ONBOARDED_KEY);
      const params = new URLSearchParams(window.location.search);
      const hasSessionLink = params.has("sessionId");
      if (onboarded !== "true" && !hasSessionLink && pathname === "/") {
        setShowOnboarding(true);
      }
    } catch {
      // Ignore storage errors
    } finally {
      setOnboardingChecked(true);
    }

    const handleReplay = () => {
      setShowOnboarding(true);
    };

    const syncTheme = () => {
      setEffectiveTheme(resolveEffectiveTheme(getStoredThemePreference()));
    };
    syncTheme();

    window.addEventListener("flora-theme-change", syncTheme);
    window.addEventListener("flora-replay-onboarding", handleReplay);
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    media?.addEventListener?.("change", syncTheme);

    return () => {
      window.removeEventListener("flora-theme-change", syncTheme);
      window.removeEventListener("flora-replay-onboarding", handleReplay);
      media?.removeEventListener?.("change", syncTheme);
      if (leaveTimerRef.current) clearTimeout(leaveTimerRef.current);
    };
  }, [pathname]);

  // Move focus into the mobile drawer and allow Escape to dismiss it.
  useEffect(() => {
    if (!mobileMenuOpen) return;
    mobileCloseRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const isExpanded = pinned || hovered;

  const handleMouseEnter = () => {
    if (leaveTimerRef.current) {
      clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    setHovered(true);
  };

  const handleMouseLeave = () => {
    if (pinned) return;
    if (leaveTimerRef.current) clearTimeout(leaveTimerRef.current);
    leaveTimerRef.current = setTimeout(() => {
      setHovered(false);
    }, 220);
  };

  const togglePin = () => {
    const next = !pinned;
    setPinned(next);
    try {
      window.localStorage.setItem(SIDEBAR_PIN_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
  };

  const toggleQuickTheme = () => {
    const next: ResolvedTheme = effectiveTheme === "dark" ? "light" : "dark";
    applyThemePreference(next);
    setEffectiveTheme(next);
  };

  const isActive = (href: NavItem["href"]) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  return (
    <div className="flex min-h-dvh w-full bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-[var(--bg-surface)] focus:px-3 focus:py-2 focus:text-[13px] focus:font-medium focus:text-[var(--text-primary)] focus:outline-2 focus:outline-[var(--accent-primary)]"
      >
        Skip to main content
      </a>

      {/* Desktop Claude-inspired hover/pin sidebar */}
      <aside
        aria-label="Primary navigation"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={`hidden md:flex flex-col justify-between shrink-0 border-r border-[var(--border-soft)] bg-[var(--bg-surface)]/85 transition-[width] duration-200 ease-out overflow-hidden ${
          isExpanded ? "w-[216px]" : "w-16"
        }`}
      >
        <div className="flex flex-col gap-5 p-3">
          <div className="flex items-center justify-between pt-1 px-1">
            <Link
              href="/"
              className="rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
              aria-label="Flora Learn"
            >
              <FloraBrandMark compact={!isExpanded} />
            </Link>

            {isExpanded && (
              <button
                type="button"
                onClick={togglePin}
                className={`rounded-lg p-1.5 transition-colors cursor-pointer ${
                  pinned
                    ? "bg-[var(--bg-selected)] text-[var(--accent-primary)]"
                    : "text-[var(--text-muted)] hover:bg-[var(--bg-selected)]/45 hover:text-[var(--text-primary)]"
                }`}
                aria-label={pinned ? "Unpin sidebar" : "Pin sidebar open"}
                title={pinned ? "Unpin sidebar" : "Pin sidebar open"}
              >
                {pinned ? (
                  <PinOff className="h-3.5 w-3.5" />
                ) : (
                  <Pin className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </div>

          <nav className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = NAV_ICONS[item.href];
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={!isExpanded ? item.label : undefined}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
                    active
                      ? "bg-[var(--bg-selected)] text-[var(--accent-primary)]"
                      : "text-[var(--text-muted)] hover:bg-[var(--bg-selected)]/40 hover:text-[var(--text-primary)]"
                  } ${!isExpanded ? "justify-center px-0" : ""}`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {isExpanded && <span>{item.label}</span>}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[var(--border-soft)] p-3">
          <button
            type="button"
            onClick={toggleQuickTheme}
            title={
              effectiveTheme === "dark"
                ? "Switch to light theme"
                : "Switch to dark theme"
            }
            aria-label={
              effectiveTheme === "dark"
                ? "Switch to light theme"
                : "Switch to dark theme"
            }
            className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium text-[var(--text-muted)] hover:bg-[var(--bg-selected)]/40 hover:text-[var(--text-primary)] transition-colors cursor-pointer ${
              !isExpanded ? "justify-center px-0" : ""
            }`}
          >
            {effectiveTheme === "dark" ? (
              <Sun className="h-4 w-4 shrink-0" />
            ) : (
              <Moon className="h-4 w-4 shrink-0" />
            )}
            {isExpanded && (
              <span>{effectiveTheme === "dark" ? "Light mode" : "Dark mode"}</span>
            )}
          </button>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 min-h-0 flex-1 flex-col">
        {/* Mobile compact top bar */}
        <header className="sticky top-0 z-30 flex h-13 items-center justify-between border-b border-[var(--border-soft)] bg-[var(--bg-canvas)]/95 px-4 backdrop-blur-xs md:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-primary)] hover:bg-[var(--bg-selected)]/45 cursor-pointer"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link href="/" aria-label="Flora Learn">
            <FloraBrandMark />
          </Link>

          <button
            type="button"
            onClick={toggleQuickTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-selected)]/45 hover:text-[var(--text-primary)] cursor-pointer"
            aria-label={
              effectiveTheme === "dark"
                ? "Switch to light theme"
                : "Switch to dark theme"
            }
          >
            {effectiveTheme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </header>

        {/* Mobile tap-based slide-over drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden">
            <div
              className="fixed inset-0 bg-black/30"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Navigation menu"
              className="relative z-10 flex w-64 max-w-[80vw] flex-col justify-between border-r border-[var(--border-soft)] bg-[var(--bg-surface)] p-4"
            >
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-[var(--border-soft)]">
                  <FloraBrandMark />
                  <button
                    ref={mobileCloseRef}
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-selected)]/45 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                    aria-label="Close navigation menu"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <nav className="mt-4 flex flex-col gap-1">
                  {NAV_ITEMS.map((item) => {
                    const Icon = NAV_ICONS[item.href];
                    const active = isActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition-colors ${
                          active
                            ? "bg-[var(--bg-selected)] text-[var(--accent-primary)]"
                            : "text-[var(--text-muted)] hover:bg-[var(--bg-selected)]/40 hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </nav>
              </div>

              <p className="text-[11px] text-[var(--text-muted)]">
                Learn gently. Understand deeply.
              </p>
            </div>
          </div>
        )}

        <main id="main-content" className="flex min-w-0 min-h-0 flex-1 flex-col">{children}</main>
      </div>

      {!onboardingChecked && pathname === "/" && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-[var(--bg-canvas)]"
        />
      )}

      {showOnboarding && (
        <OnboardingFlow onComplete={() => setShowOnboarding(false)} />
      )}
    </div>
  );
}
