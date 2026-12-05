"use client";

import React, { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Surface } from "@/components/ui/Surface";
import {
  isSoundEnabled,
  playStepTransitionSound,
  setSoundEnabled,
} from "@/lib/audio/sound-engine";

export function SoundToggle() {
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    setEnabled(isSoundEnabled());
  }, []);

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    setSoundEnabled(next);
    if (next) {
      void playStepTransitionSound();
    }
  };

  return (
    <Surface className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-selected)] text-[var(--accent-primary)]">
            {enabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </span>
          <div>
            <h2 className="font-heading text-[16px] font-semibold text-[var(--text-primary)]">
              Subtle Sound Effects
            </h2>
            <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
              Gentle chimes during onboarding transitions and the Flora brand
              reveal.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {enabled && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void playStepTransitionSound()}
            >
              Preview chime
            </Button>
          )}
          <Button
            size="sm"
            variant={enabled ? "subtle" : "secondary"}
            role="switch"
            aria-checked={enabled}
            onClick={toggle}
          >
            {enabled ? "Sound On" : "Sound Off"}
          </Button>
        </div>
      </div>
    </Surface>
  );
}
