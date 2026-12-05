"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, User } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Surface } from "@/components/ui/Surface";
import { AIModelSettings } from "@/components/settings/AIModelSettings";
import { SoundToggle } from "@/components/settings/SoundToggle";
import { ThemeToggle } from "@/components/settings/ThemeToggle";

const USERNAME_KEY = "flora:v1:username";
const ONBOARDED_KEY = "flora:v1:onboarded";

export default function SettingsPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [savedMsg, setSavedMsg] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(USERNAME_KEY);
      if (saved) setUsername(saved);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleSaveName = () => {
    try {
      const trimmed = username.trim();
      if (trimmed) {
        window.localStorage.setItem(USERNAME_KEY, trimmed);
      } else {
        window.localStorage.removeItem(USERNAME_KEY);
      }
      window.dispatchEvent(new CustomEvent("flora-profile-change"));
      setSavedMsg(true);
      setTimeout(() => setSavedMsg(false), 1800);
    } catch {
      // Ignore storage errors
    }
  };

  const handleReplayOnboarding = () => {
    try {
      window.localStorage.removeItem(ONBOARDED_KEY);
    } catch {
      // Ignore storage errors
    }
    router.push("/");
  };

  return (
    <div className="mx-auto flex w-full max-w-[780px] flex-1 flex-col px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-soft)] pb-4">
        <div>
          <h1 className="font-heading text-[22px] font-semibold tracking-tight text-[var(--text-primary)]">
            Settings
          </h1>
          <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
            Personalize your name, theme, sounds, and AI provider.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="ghost" onClick={handleReplayOnboarding}>
            <Sparkles className="h-3.5 w-3.5" />
            <span>Replay intro</span>
          </Button>
          <Badge tone="lavender">Preferences</Badge>
        </div>
      </header>

      <div className="mt-6 space-y-5">
        <Surface className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-selected)] text-[var(--accent-primary)]">
                <User className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-heading text-[16px] font-semibold text-[var(--text-primary)]">
                  Learner Name
                </h2>
                <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
                  Flora uses your first name only—no email or account required.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Your name"
                aria-label="Learner name"
                maxLength={40}
                className="w-40 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[13.5px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
              <Button size="sm" variant="secondary" onClick={handleSaveName}>
                {savedMsg ? "Saved" : "Save"}
              </Button>
            </div>
          </div>
        </Surface>

        <ThemeToggle />
        <SoundToggle />
        <AIModelSettings />
      </div>
    </div>
  );
}
