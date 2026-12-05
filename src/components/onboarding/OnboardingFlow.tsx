"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  Cpu,
  Eye,
  EyeOff,
  History,
  Layers,
  Loader2,
  MessageCircle,
  NotebookPen,
  Paperclip,
  SlidersHorizontal,
} from "lucide-react";
import { FloraMascot } from "@/components/chat/FloraMascot";
import { Button } from "@/components/ui/Button";
import { connectProviderOnServer } from "@/lib/ai/client-settings";
import { playStepTransitionSound } from "@/lib/audio/sound-engine";
import type { AIProviderId } from "@/lib/tutor/types";
import { BrandRevealSignature } from "./BrandRevealSignature";

const USERNAME_KEY = "flora:v1:username";
const ONBOARDED_KEY = "flora:v1:onboarded";

const ONBOARDING_PROVIDERS: {
  id: AIProviderId;
  label: string;
  needsKey: boolean;
  isLocal?: boolean;
}[] = [
  { id: "mock", label: "Skip / Demo Mode", needsKey: false },
  { id: "gemini", label: "Google Gemini", needsKey: true },
  { id: "groq", label: "Groq", needsKey: true },
  { id: "openai", label: "OpenAI / GPT", needsKey: true },
  { id: "anthropic", label: "Anthropic / Claude", needsKey: true },
  { id: "ollama", label: "Ollama (Local)", needsKey: false, isLocal: true },
];

interface OnboardingFlowProps {
  onComplete: () => void;
}

export function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const [step, setStep] = useState(0);
  const [username, setUsername] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      return window.localStorage.getItem(USERNAME_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [selectedProvider, setSelectedProvider] = useState<AIProviderId>("mock");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [localUrl, setLocalUrl] = useState("http://localhost:11434/v1");
  const [connectingAi, setConnectingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [fadingOut, setFadingOut] = useState(false);
  const [showReveal, setShowReveal] = useState(false);

  const totalSteps = 5;

  const persistProfile = () => {
    try {
      const cleaned = username.trim();
      if (cleaned) {
        window.localStorage.setItem(USERNAME_KEY, cleaned);
      }
      window.localStorage.setItem(ONBOARDED_KEY, "true");
      window.dispatchEvent(new CustomEvent("flora-profile-change"));
    } catch {
      // Ignore storage errors
    }
  };

  const triggerBrandReveal = () => {
    persistProfile();
    setFadingOut(true);
    setTimeout(() => {
      setShowReveal(true);
    }, 320);
  };

  const handleNext = async () => {
    void playStepTransitionSound();
    if (step < totalSteps - 1) {
      setStep((s) => s + 1);
      return;
    }

    // Final step: optionally validate & store API key on the server in HttpOnly cookie
    setAiError(null);
    const needsValidation =
      selectedProvider !== "mock" &&
      (selectedProvider === "ollama" || apiKey.trim().length > 0);

    if (needsValidation) {
      setConnectingAi(true);
      try {
        const res = await connectProviderOnServer({
          provider: selectedProvider,
          apiKey: apiKey.trim() || undefined,
          baseUrl:
            selectedProvider === "ollama"
              ? localUrl.trim() || "http://localhost:11434/v1"
              : undefined,
        });
        if (!res.ok) {
          setAiError(
            res.error ||
              "Could not verify that API key. Check it or switch to Skip / Demo Mode."
          );
          setConnectingAi(false);
          return;
        }
        setApiKey("");
      } catch {
        setAiError("Network error verifying provider. You can skip for now.");
        setConnectingAi(false);
        return;
      } finally {
        setConnectingAi(false);
      }
    }

    // Automatically transition into the Flora brand reveal (no extra button)
    triggerBrandReveal();
  };

  const handleSkip = () => {
    persistProfile();
    onComplete();
  };

  if (showReveal) {
    return (
      <BrandRevealSignature
        username={username.trim() || undefined}
        onDone={onComplete}
      />
    );
  }

  const activeProviderMeta =
    ONBOARDING_PROVIDERS.find((p) => p.id === selectedProvider) ??
    ONBOARDING_PROVIDERS[0];

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col justify-between bg-[var(--bg-canvas)] px-4 py-6 sm:px-8 transition-opacity duration-300 overflow-y-auto ${
        fadingOut ? "opacity-0" : "opacity-100"
      }`}
    >
      {/* Minimal top bar with Skip */}
      <div className="mx-auto flex w-full max-w-[600px] items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[var(--accent-primary)]" />
          <span className="font-heading text-[14px] font-semibold text-[var(--text-primary)]">
            Flora
          </span>
        </div>

        <button
          type="button"
          onClick={handleSkip}
          className="rounded-lg px-2.5 py-1 text-[13px] font-medium text-[var(--text-muted)] hover:bg-[var(--bg-selected)]/45 hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          Skip
        </button>
      </div>

      {/* Centered step content */}
      <div className="mx-auto my-auto w-full max-w-[540px] py-8">
        <div
          key={step}
          className="flora-fade-up rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6"
        >
          {step === 0 && (
            <>
              <div className="flex items-center gap-3">
                <FloraMascot
                  state={username.trim() ? "listening" : "idle"}
                  size="md"
                />
                <div>
                  <p className="text-[12px] font-medium uppercase tracking-wider text-[var(--accent-primary)]">
                    Welcome
                  </p>
                  <h1 className="font-heading text-[22px] sm:text-[24px] font-semibold tracking-tight text-[var(--text-primary)]">
                    Meet Flora, your study companion
                  </h1>
                </div>
              </div>

              <p className="text-[14.5px] leading-relaxed text-[var(--text-muted)]">
                Flora helps you genuinely understand concepts—through guided
                questions, visual walkthroughs, and calm handwritten study
                notes—never just dumping quick answers.
              </p>

              <div className="space-y-2 pt-1">
                <label
                  htmlFor="flora-onboarding-username"
                  className="block text-[13px] font-medium text-[var(--text-primary)]"
                >
                  What should Flora call you?
                </label>
                <input
                  id="flora-onboarding-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleNext();
                    }
                  }}
                  placeholder="Enter a first name or nickname (optional)"
                  maxLength={40}
                  autoFocus
                  className="w-full rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-[14.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/75 focus:outline-none focus:border-[var(--accent-primary)]"
                />
                <p className="text-[11.5px] text-[var(--text-muted)]">
                  No email, password, or account needed—stored only in your
                  browser.
                </p>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div className="space-y-1.5">
                <p className="text-[12px] font-medium uppercase tracking-wider text-[var(--accent-primary)]">
                  Learn Gently
                </p>
                <h2 className="font-heading text-[21px] sm:text-[23px] font-semibold tracking-tight text-[var(--text-primary)]">
                  Understand the &ldquo;why&rdquo;, step by step
                </h2>
              </div>

              <div className="space-y-3">
                <div className="flex items-start gap-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3.5">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-selected)] text-[var(--accent-primary)]">
                    <MessageCircle className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                      Natural AI conversations
                    </p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--text-muted)]">
                      Ask follow-ups, test your thinking on practice problems,
                      and get progressive hints when you get stuck.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3.5">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-success)] text-[var(--text-primary)]">
                    <Eye className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                      Examples &amp; visual explanations
                    </p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--text-muted)]">
                      See concepts come alive with interactive traces, process
                      flows, comparisons, and clear formulas.
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="space-y-1.5">
                <p className="text-[12px] font-medium uppercase tracking-wider text-[var(--accent-primary)]">
                  Your Study Desk
                </p>
                <h2 className="font-heading text-[21px] sm:text-[23px] font-semibold tracking-tight text-[var(--text-primary)]">
                  From uploaded files to handwritten notes
                </h2>
              </div>

              <div className="space-y-3">
                <div className="flex items-start gap-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3.5">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-selected)] text-[var(--accent-primary)]">
                    <Paperclip className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                      Upload PDFs, images, docs &amp; code
                    </p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--text-muted)]">
                      Extract text locally from PDF, DOCX, TXT, Python/Java/C++,
                      or share images right in your study session.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3.5">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-pink)] text-[var(--text-primary)]">
                    <NotebookPen className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                      Handwritten-style notes &amp; flashcards
                    </p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--text-muted)]">
                      Turn any conversation into warm notebook pages, concise
                      revision cards, and searchable session history.
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="space-y-1.5">
                <p className="text-[12px] font-medium uppercase tracking-wider text-[var(--accent-primary)]">
                  Personal Space
                </p>
                <h2 className="font-heading text-[21px] sm:text-[23px] font-semibold tracking-tight text-[var(--text-primary)]">
                  Calm themes &amp; learning preferences
                </h2>
              </div>

              <div className="space-y-3">
                <div className="flex items-start gap-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3.5">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-selected)] text-[var(--accent-primary)]">
                    <SlidersHorizontal className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                      Light &amp; Dark themes, sound, and AI preferences
                    </p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--text-muted)]">
                      Switch themes, mute or enable gentle chimes, and manage
                      your AI provider anytime in Settings.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 px-1 pt-1 text-[12.5px] text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    Revision cards
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <History className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    Saved history
                  </span>
                </div>
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-selected)] text-[var(--accent-primary)]">
                  <Cpu className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[12px] font-medium uppercase tracking-wider text-[var(--accent-primary)]">
                    Optional AI Setup
                  </p>
                  <h2 className="font-heading text-[21px] sm:text-[23px] font-semibold tracking-tight text-[var(--text-primary)]">
                    Choose your AI (or skip for now)
                  </h2>
                </div>
              </div>

              <p className="text-[13.5px] leading-relaxed text-[var(--text-muted)]">
                Bring your own API key—Flora verifies compatible chat models
                automatically on the server—or skip to configure later in
                Settings.
              </p>

              <div className="flex flex-wrap gap-2">
                {ONBOARDING_PROVIDERS.map((p) => {
                  const active = selectedProvider === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedProvider(p.id);
                        setApiKey("");
                        setAiError(null);
                      }}
                      className={`rounded-xl border px-3 py-1.5 text-[13px] font-medium transition-colors cursor-pointer ${
                        active
                          ? "border-[var(--accent-primary)] bg-[var(--bg-selected)] text-[var(--accent-primary)]"
                          : "border-[var(--border-soft)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>

              {activeProviderMeta.needsKey && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="flora-onboarding-apikey"
                    className="block text-[12.5px] font-medium text-[var(--text-primary)]"
                  >
                    {activeProviderMeta.label} API Key (optional)
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="flora-onboarding-apikey"
                      type={showKey ? "text" : "password"}
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder="Paste your API key or leave blank to skip"
                      autoComplete="off"
                      className="w-full rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] py-2.5 pl-3.5 pr-10 text-[13.5px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                      style={{ fontFamily: "var(--font-mono)" }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((s) => !s)}
                      aria-label={showKey ? "Hide API key" : "Show API key"}
                      className="absolute right-2.5 rounded-md p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {showKey ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  <p className="text-[11.5px] text-[var(--text-muted)]">
                    Stored only in an encrypted server-side{" "}
                    <code>HttpOnly</code> cookie—never in frontend storage.
                  </p>
                </div>
              )}

              {activeProviderMeta.isLocal && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="flora-onboarding-ollama"
                    className="block text-[12.5px] font-medium text-[var(--text-primary)]"
                  >
                    Local Ollama Endpoint
                  </label>
                  <input
                    id="flora-onboarding-ollama"
                    type="url"
                    value={localUrl}
                    onChange={(e) => setLocalUrl(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] px-3.5 py-2 text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                    style={{ fontFamily: "var(--font-mono)" }}
                  />
                </div>
              )}

              {aiError && (
                <p role="alert" className="text-[12.5px] text-[#b4536b]">
                  {aiError}
                </p>
              )}
            </>
          )}

          {/* Footer: step indicator + Next button */}
          <div className="flex items-center justify-between pt-2 border-t border-[var(--border-soft)]">
            <div
              className="flex items-center gap-1.5"
              aria-label={`Step ${step + 1} of ${totalSteps}`}
            >
              {Array.from({ length: totalSteps }).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-all duration-200 ${
                    idx === step
                      ? "w-6 bg-[var(--accent-primary)]"
                      : idx < step
                        ? "w-2 bg-[var(--accent-lavender)]"
                        : "w-2 bg-[var(--border-soft)]"
                  }`}
                />
              ))}
            </div>

            <Button
              variant="primary"
              size="md"
              disabled={connectingAi}
              onClick={() => void handleNext()}
            >
              {connectingAi ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Connecting...</span>
                </>
              ) : (
                <>
                  <span>Next</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      <p className="mx-auto text-center text-[11.5px] text-[var(--text-muted)]">
        Learn gently. Understand deeply.
      </p>
    </div>
  );
}
