import crypto from "crypto";
import type {
  AIProviderId,
  ClientProviderConfig,
  GeneralChatTurn,
  TutorResponse,
  TutorSessionState,
} from "../tutor/types";
import { AnthropicProvider } from "./anthropic-provider";
import { GeminiProvider } from "./gemini-provider";
import { GroqProvider } from "./groq-provider";
import { MockProvider } from "./mock-provider";
import { OpenAICompatibleProvider } from "./openai-provider";
import { validateProviderBaseUrl } from "./url-guard";

export interface ChallengeGenerationInput {
  systemPrompt: string;
  taskPrompt: string;
  state: TutorSessionState;
  userMessage: string;
  isInjection: boolean;
  isOffTopic: boolean;
  requestedHintLevel?: 1 | 2;
}

export interface GeneralStreamInput {
  systemPrompt: string;
  messages: GeneralChatTurn[];
  /** When true, the response should be a single multi-step structured lesson. */
  lessonMode?: boolean;
}

export interface TutorProvider {
  readonly id: AIProviderId;
  readonly displayName: string;
  readonly isMock: boolean;
  readonly cacheKey: string;
  discoverCompatibleModels(): Promise<string[]>;
  generateChallengeResponse(
    model: string,
    input: ChallengeGenerationInput
  ): Promise<TutorResponse>;
  streamGeneralChat(
    model: string,
    input: GeneralStreamInput,
    onDelta: (chunk: string) => void
  ): Promise<void>;
}

export class ProviderConnectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProviderConnectionError";
  }
}

export class NoCompatibleModelError extends ProviderConnectionError {
  constructor(providerName: string) {
    super(
      `No compatible chat and streaming model is available for ${providerName}. Check your API key or account permissions in Settings.`
    );
    this.name = "NoCompatibleModelError";
  }
}

export function hashCredentialKey(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex").slice(0, 12);
}

export function extractJsonFromText(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new Error("Model output did not contain valid JSON");
  }
}

const MODEL_CACHE_TTL_MS = 5 * 60 * 1000;
const modelCache = new Map<
  string,
  { models: string[]; fetchedAt: number }
>();

export function clearModelDiscoveryCache(): void {
  modelCache.clear();
}

export async function getCompatibleModels(
  provider: TutorProvider,
  forceRefresh = false
): Promise<string[]> {
  if (!forceRefresh) {
    const cached = modelCache.get(provider.cacheKey);
    if (cached && Date.now() - cached.fetchedAt < MODEL_CACHE_TTL_MS) {
      return cached.models;
    }
  }

  const models = await provider.discoverCompatibleModels();
  if (models.length > 0) {
    modelCache.set(provider.cacheKey, { models, fetchedAt: Date.now() });
  } else {
    modelCache.delete(provider.cacheKey);
  }
  return models;
}

export async function executeChallengeWithFailover(
  provider: TutorProvider,
  input: ChallengeGenerationInput
): Promise<TutorResponse> {
  const models = await getCompatibleModels(provider);
  if (models.length === 0) {
    throw new NoCompatibleModelError(provider.displayName);
  }

  const candidates = models.slice(0, 6);
  let lastError: unknown;

  for (const model of candidates) {
    try {
      return await provider.generateChallengeResponse(model, input);
    } catch (err) {
      lastError = err;
    }
  }

  // One cache-busted refresh in case the model list rotated
  const refreshed = await getCompatibleModels(provider, true);
  const retryCandidate = refreshed.find((m) => !candidates.includes(m));
  if (retryCandidate) {
    try {
      return await provider.generateChallengeResponse(retryCandidate, input);
    } catch (err) {
      lastError = err;
    }
  }

  throw new ProviderConnectionError(
    lastError instanceof Error
      ? `${provider.displayName} connection failed: ${lastError.message}`
      : `${provider.displayName} connection failed across compatible models.`
  );
}

export async function executeStreamWithFailover(
  provider: TutorProvider,
  input: GeneralStreamInput,
  onDelta: (chunk: string) => void
): Promise<void> {
  const models = await getCompatibleModels(provider);
  if (models.length === 0) {
    throw new NoCompatibleModelError(provider.displayName);
  }

  const candidates = models.slice(0, 6);
  let lastError: unknown;

  for (const model of candidates) {
    let emittedAnyDelta = false;
    try {
      await provider.streamGeneralChat(model, input, (chunk) => {
        if (chunk) emittedAnyDelta = true;
        onDelta(chunk);
      });
      return;
    } catch (err) {
      lastError = err;
      // Only fail over silently before any text has streamed to the user
      if (emittedAnyDelta) {
        throw err;
      }
    }
  }

  const refreshed = await getCompatibleModels(provider, true);
  const retryCandidate = refreshed.find((m) => !candidates.includes(m));
  if (retryCandidate) {
    let emittedAnyDelta = false;
    try {
      await provider.streamGeneralChat(retryCandidate, input, (chunk) => {
        if (chunk) emittedAnyDelta = true;
        onDelta(chunk);
      });
      return;
    } catch (err) {
      lastError = err;
      if (emittedAnyDelta) throw err;
    }
  }

  throw new ProviderConnectionError(
    lastError instanceof Error
      ? `${provider.displayName} connection failed: ${lastError.message}`
      : `${provider.displayName} could not complete streaming across compatible models.`
  );
}

function buildProviderFromId(
  providerId: AIProviderId,
  apiKey: string | undefined,
  baseUrl: string | undefined
): TutorProvider {
  switch (providerId) {
    case "mock":
      return new MockProvider();

    case "gemini": {
      const key = apiKey?.trim() || process.env.GEMINI_API_KEY?.trim();
      if (!key) {
        throw new ProviderConnectionError(
          "No API key configured for Google Gemini. Please add your key in Settings."
        );
      }
      return new GeminiProvider({ apiKey: key });
    }

    case "groq": {
      const key = apiKey?.trim() || process.env.GROQ_API_KEY?.trim();
      if (!key) {
        throw new ProviderConnectionError(
          "No API key configured for Groq. Please add your key in Settings."
        );
      }
      return new GroqProvider({ apiKey: key, baseUrl: baseUrl?.trim() });
    }

    case "anthropic": {
      const key = apiKey?.trim() || process.env.ANTHROPIC_API_KEY?.trim();
      if (!key) {
        throw new ProviderConnectionError(
          "No API key configured for Anthropic Claude. Please add your key in Settings."
        );
      }
      return new AnthropicProvider({ apiKey: key });
    }

    case "ollama": {
      return new OpenAICompatibleProvider({
        id: "ollama",
        displayName: "Ollama",
        apiKey: apiKey?.trim() || "local-no-key",
        baseUrl: (baseUrl?.trim() || "http://localhost:11434/v1").replace(/\/+$/, ""),
      });
    }


    case "lmstudio": {
      return new OpenAICompatibleProvider({
        id: "lmstudio",
        displayName: "LM Studio",
        apiKey: apiKey?.trim() || "local-no-key",
        baseUrl: (baseUrl?.trim() || "http://localhost:1234/v1").replace(/\/+$/, ""),
      });
    }

    case "openai":
    case "compatible": {
      const key = apiKey?.trim() || process.env.AI_API_KEY?.trim();
      if (!key) {
        throw new ProviderConnectionError(
          `No API key configured for ${
            providerId === "openai" ? "OpenAI" : "Compatible API"
          }. Please add your key in Settings.`
        );
      }
      const resolvedBase = (
        baseUrl?.trim() ||
        (providerId === "compatible" ? process.env.AI_BASE_URL?.trim() : undefined) ||
        "https://api.openai.com/v1"
      ).replace(/\/+$/, "");

      // SSRF guard: the server performs this request, so reject internal hosts.
      // Local endpoints stay allowed for local providers and in development.
      const guardError = validateProviderBaseUrl(resolvedBase, {
        allowLocal: providerId === "compatible" && process.env.NODE_ENV !== "production",
      });
      if (guardError) {
        throw new ProviderConnectionError(guardError);
      }

      return new OpenAICompatibleProvider({
        id: providerId,
        displayName: providerId === "openai" ? "OpenAI" : "Compatible API",
        apiKey: key,
        baseUrl: resolvedBase,
      });
    }
  }
}

export function resolveProvider(
  clientConfig?: ClientProviderConfig
): TutorProvider {
  // 1. Explicit user/session selection
  if (clientConfig) {
    return buildProviderFromId(
      clientConfig.provider,
      clientConfig.apiKey,
      clientConfig.baseUrl
    );
  }

  // 2. Server environment defaults when no explicit client config was sent
  const envProvider = process.env.AI_PROVIDER?.trim().toLowerCase() as
    | AIProviderId
    | undefined;

  if (envProvider && envProvider !== "mock") {
    return buildProviderFromId(envProvider, undefined, process.env.AI_BASE_URL);
  }

  if (process.env.GEMINI_API_KEY?.trim()) {
    return buildProviderFromId("gemini", process.env.GEMINI_API_KEY, undefined);
  }
  if (process.env.GROQ_API_KEY?.trim()) {
    return buildProviderFromId("groq", process.env.GROQ_API_KEY, undefined);
  }
  if (process.env.ANTHROPIC_API_KEY?.trim()) {
    return buildProviderFromId("anthropic", process.env.ANTHROPIC_API_KEY, undefined);
  }
  if (process.env.AI_API_KEY?.trim()) {
    return buildProviderFromId(
      "openai",
      process.env.AI_API_KEY,
      process.env.AI_BASE_URL
    );
  }

  // 3. Explicit unconfigured Demo Mode fallback
  return new MockProvider();
}
