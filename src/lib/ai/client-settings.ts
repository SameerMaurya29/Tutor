import type { AIProviderId, ClientProviderConfig } from "../tutor/types";

export interface ProviderConnectionStatus {
  connected: boolean;
  provider: AIProviderId | null;
  providerName?: string;
  source: "user" | "server" | "none";
  baseUrl?: string;
}

export async function fetchProviderConnectionStatus(): Promise<ProviderConnectionStatus> {
  const res = await fetch("/api/models/connect", {
    method: "GET",
    cache: "no-store",
  });
  if (!res.ok) {
    return { connected: false, provider: null, source: "none" };
  }
  return (await res.json()) as ProviderConnectionStatus;
}

export async function connectProviderOnServer(
  config: ClientProviderConfig
): Promise<{ ok: boolean; providerName?: string; error?: string }> {
  const res = await fetch("/api/models/connect", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(config),
  });
  const data = (await res.json()) as {
    ok: boolean;
    providerName?: string;
    error?: string;
  };
  if (data.ok && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("flora-provider-change"));
  }
  return data;
}

export async function disconnectProviderOnServer(): Promise<void> {
  await fetch("/api/models/connect", { method: "DELETE" });
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("flora-provider-change"));
  }
}
