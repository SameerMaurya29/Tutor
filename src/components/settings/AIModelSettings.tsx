"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Surface } from "@/components/ui/Surface";
import {
  connectProviderOnServer,
  disconnectProviderOnServer,
  fetchProviderConnectionStatus,
} from "@/lib/ai/client-settings";
import type { AIProviderId } from "@/lib/tutor/types";

interface ProviderOption {
  id: AIProviderId;
  label: string;
  needsKey: boolean;
  needsBaseUrl: boolean;
  defaultBaseUrl?: string;
  hint: string;
}

const PROVIDER_OPTIONS: ProviderOption[] = [
  {
    id: "gemini",
    label: "Google Gemini",
    needsKey: true,
    needsBaseUrl: false,
    hint: "Automatically discovers compatible Gemini chat and streaming models.",
  },
  {
    id: "groq",
    label: "Groq",
    needsKey: true,
    needsBaseUrl: false,
    hint: "Automatically selects the best available Groq chat and streaming model.",
  },
  {
    id: "openai",
    label: "OpenAI / GPT",
    needsKey: true,
    needsBaseUrl: false,
    defaultBaseUrl: "https://api.openai.com/v1",
    hint: "Automatically discovers compatible GPT chat and streaming models.",
  },
  {
    id: "anthropic",
    label: "Anthropic / Claude",
    needsKey: true,
    needsBaseUrl: false,
    hint: "Automatically discovers available Claude models via Anthropic API.",
  },
  {
    id: "ollama",
    label: "Ollama (Local)",
    needsKey: false,
    needsBaseUrl: true,
    defaultBaseUrl: "http://localhost:11434/v1",
    hint: "Connects to your local Ollama server and detects installed chat models.",
  },
  {
    id: "lmstudio",
    label: "LM Studio (Local)",
    needsKey: false,
    needsBaseUrl: true,
    defaultBaseUrl: "http://localhost:1234/v1",
    hint: "Connects to your local LM Studio server and detects loaded models.",
  },
  {
    id: "compatible",
    label: "Other Compatible API",
    needsKey: true,
    needsBaseUrl: true,
    defaultBaseUrl: "https://api.openai.com/v1",
    hint: "Any OpenAI-compatible endpoint with /models and /chat/completions.",
  },
  {
    id: "mock",
    label: "No-API Demo Mode",
    needsKey: false,
    needsBaseUrl: false,
    hint: "Offline demo mode—no API key required; clearly labelled as Demo Mode.",
  },
];

export function AIModelSettings() {
  const [provider, setProvider] = useState<AIProviderId>("mock");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [baseUrl, setBaseUrl] = useState("");
  const [connectedProvider, setConnectedProvider] = useState<string | null>(null);
  const [connectionSource, setConnectionSource] = useState<
    "user" | "server" | "none"
  >("none");

  const [connecting, setConnecting] = useState(false);
  const [status, setStatus] = useState<{
    type: "idle" | "success" | "error";
    message?: string;
  }>({ type: "idle" });

  useEffect(() => {
    void fetchProviderConnectionStatus().then((info) => {
      if (info.provider) {
        setProvider(info.provider);
        const opt = PROVIDER_OPTIONS.find((p) => p.id === info.provider);
        setBaseUrl(info.baseUrl ?? opt?.defaultBaseUrl ?? "");
      }
      setConnectedProvider(info.connected ? info.providerName ?? null : null);
      setConnectionSource(info.source);
    });
  }, []);

  const activeMeta =
    PROVIDER_OPTIONS.find((p) => p.id === provider) ?? PROVIDER_OPTIONS[0];

  const handleProviderChange = (next: AIProviderId) => {
    setProvider(next);
    const opt = PROVIDER_OPTIONS.find((p) => p.id === next);
    setBaseUrl(opt?.defaultBaseUrl ?? "");
    setApiKey("");
    setStatus({ type: "idle" });
  };

  const handleConnect = async () => {
    setConnecting(true);
    setStatus({ type: "idle" });

    try {
      const res = await connectProviderOnServer({
        provider,
        apiKey: apiKey.trim() || undefined,
        baseUrl: baseUrl.trim() || undefined,
      });

      if (!res.ok) {
        setStatus({
          type: "error",
          message: res.error || "Could not connect to this AI provider.",
        });
      } else {
        setApiKey("");
        if (provider === "mock") {
          setConnectedProvider(null);
          setConnectionSource("none");
          setStatus({
            type: "success",
            message: "Switched to No-API Demo Mode.",
          });
        } else {
          setConnectedProvider(res.providerName ?? activeMeta.label);
          setConnectionSource("user");
          setStatus({
            type: "success",
            message: `Connected to ${res.providerName ?? activeMeta.label}. Compatible chat and streaming models are ready.`,
          });
        }
      }
    } catch {
      setStatus({
        type: "error",
        message: "Network error while connecting to the AI provider.",
      });
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    setConnecting(true);
    try {
      await disconnectProviderOnServer();
      setApiKey("");
      const refreshed = await fetchProviderConnectionStatus();
      setConnectedProvider(
        refreshed.connected ? refreshed.providerName ?? null : null
      );
      setConnectionSource(refreshed.source);
      setStatus({
        type: "success",
        message: "Saved session credentials removed.",
      });
    } finally {
      setConnecting(false);
    }
  };

  return (
    <Surface className="p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-selected)] text-[var(--accent-primary)]">
            <Cpu className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-heading text-[16px] font-semibold text-[var(--text-primary)]">
              AI Provider &amp; API Key
            </h2>
            <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
              Choose an AI provider and paste its API key. Flora automatically
              selects the best compatible chat model on the server.
            </p>
          </div>
        </div>

        <Badge tone={connectedProvider ? "success" : "neutral"}>
          {connectedProvider ? `Connected · ${connectedProvider}` : "Demo Mode"}
        </Badge>
      </div>

      {/* Provider selector */}
      <div className="space-y-1.5">
        <label
          htmlFor="flora-provider-select"
          className="block text-[12.5px] font-medium text-[var(--text-primary)]"
        >
          Provider
        </label>
        <select
          id="flora-provider-select"
          value={provider}
          onChange={(e) => handleProviderChange(e.target.value as AIProviderId)}
          className="w-full rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] px-3 py-2 text-[13.5px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
        >
          {PROVIDER_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>
        <p className="text-[12px] text-[var(--text-muted)]">{activeMeta.hint}</p>
      </div>

      {/* Base URL for Ollama / LM Studio / Compatible */}
      {activeMeta.needsBaseUrl && (
        <div className="space-y-1.5">
          <label
            htmlFor="flora-base-url"
            className="block text-[12.5px] font-medium text-[var(--text-primary)]"
          >
            Endpoint Base URL
          </label>
          <input
            id="flora-base-url"
            type="url"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder={activeMeta.defaultBaseUrl}
            className="w-full rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] px-3 py-2 text-[13.5px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
            style={{ fontFamily: "var(--font-mono)" }}
          />
        </div>
      )}

      {/* API Key input */}
      {activeMeta.needsKey && (
        <div className="space-y-1.5">
          <label
            htmlFor="flora-api-key"
            className="block text-[12.5px] font-medium text-[var(--text-primary)]"
          >
            API Key
          </label>

          <div className="relative flex items-center">
            <input
              id="flora-api-key"
              type={showKey ? "text" : "password"}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={
                connectionSource === "user" && connectedProvider
                  ? "Encrypted session key active (paste to replace)"
                  : "Paste your API key"
              }
              autoComplete="off"
              className="w-full rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] py-2 pl-3 pr-10 text-[13.5px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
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

          <p className="flex items-start gap-1.5 text-[11.5px] leading-relaxed text-[var(--text-muted)]">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
            <span>
              Your API key is verified on the server and stored only in an
              encrypted <code>HttpOnly</code> cookie—never stored in browser
              JavaScript storage or exposed in frontend code.
            </span>
          </p>
        </div>
      )}

      {/* Status feedback */}
      {status.type !== "idle" && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-[12.5px] ${
            status.type === "success"
              ? "border-[var(--success-border)] bg-[var(--bg-success)]/60 text-[var(--text-primary)]"
              : "border-[var(--border-soft)] bg-[var(--accent-pink)]/45 text-[var(--text-primary)]"
          }`}
        >
          {status.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#b4536b]" />
          )}
          <span>{status.message}</span>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-soft)]">
        {connectionSource === "user" ? (
          <Button
            size="sm"
            variant="ghost"
            disabled={connecting}
            onClick={() => void handleDisconnect()}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Remove saved key</span>
          </Button>
        ) : (
          <span className="text-[12px] text-[var(--text-muted)]">
            {connectionSource === "server"
              ? "Server default credentials are active unless overridden."
              : "No live provider connected yet."}
          </span>
        )}

        <Button
          size="sm"
          variant="primary"
          disabled={connecting}
          onClick={() => void handleConnect()}
        >
          {connecting ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Connecting...</span>
            </>
          ) : (
            <span>Save &amp; Connect</span>
          )}
        </Button>
      </div>
    </Surface>
  );
}
