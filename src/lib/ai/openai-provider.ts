import { TutorResponseSchema } from "../tutor/schema";
import type { AIProviderId, GeneralChatTurn, TutorResponse } from "../tutor/types";
import {
  extractJsonFromText,
  hashCredentialKey,
  ProviderConnectionError,
  type ChallengeGenerationInput,
  type GeneralStreamInput,
  type TutorProvider,
} from "./provider";

type OpenAIContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

const EXCLUDED_GENERIC_KEYWORDS = [
  "embed",
  "whisper",
  "tts",
  "audio",
  "realtime",
  "transcribe",
  "dall-e",
  "moderation",
  "sora",
  "rerank",
  "instruct",
  "image",
];

function isCompatibleOpenAIChatModel(id: string, isOfficialOpenAI: boolean): boolean {
  const lower = id.toLowerCase();
  if (EXCLUDED_GENERIC_KEYWORDS.some((kw) => lower.includes(kw))) {
    return false;
  }
  if (!isOfficialOpenAI) return true;
  return (
    lower.startsWith("gpt-") ||
    lower.startsWith("chatgpt-") ||
    /^o[1-9]\b/.test(lower) ||
    /^o[1-9]-/.test(lower)
  );
}

function scoreOpenAIModel(id: string): number {
  const lower = id.toLowerCase();
  let score = 0;

  if (lower.includes("mini")) score += 20;
  const verMatch = lower.match(/(\d+)(?:\.(\d+))?/);
  if (verMatch) {
    const major = Number.parseInt(verMatch[1], 10);
    const minor = verMatch[2] ? Number.parseInt(verMatch[2], 10) : 0;
    score += major * 10 + minor * 2;
  }
  if (/-\d{4}-\d{2}-\d{2}$/.test(lower)) score -= 5;
  if (lower.includes("search") || lower.includes("codex")) score -= 20;

  return score;
}

function toOpenAIMessages(systemPrompt: string, messages: GeneralChatTurn[]) {
  const formatted: {
    role: "system" | "user" | "assistant";
    content: string | OpenAIContentPart[];
  }[] = [{ role: "system", content: systemPrompt }];

  for (const msg of messages) {
    const combinedText = msg.attachmentContext
      ? `${msg.content}\n\n[Attached study material context]\n${msg.attachmentContext}`
      : msg.content;

    if (msg.role === "user" && msg.imageDataUrls && msg.imageDataUrls.length > 0) {
      const parts: OpenAIContentPart[] = [{ type: "text", text: combinedText }];
      for (const url of msg.imageDataUrls) {
        parts.push({ type: "image_url", image_url: { url } });
      }
      formatted.push({ role: "user", content: parts });
    } else {
      formatted.push({ role: msg.role, content: combinedText });
    }
  }

  return formatted;
}

export class OpenAICompatibleProvider implements TutorProvider {
  readonly id: AIProviderId;
  readonly displayName: string;
  readonly isMock = false;
  readonly cacheKey: string;
  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor({
    id,
    displayName,
    apiKey,
    baseUrl,
  }: {
    id: AIProviderId;
    displayName: string;
    apiKey: string;
    baseUrl: string;
  }) {
    this.id = id;
    this.displayName = displayName;
    this.apiKey = apiKey;
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.cacheKey = `${id}:${this.baseUrl}:${hashCredentialKey(apiKey)}`;
  }

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (this.apiKey && this.apiKey !== "local-no-key") {
      headers.Authorization = `Bearer ${this.apiKey}`;
    }
    return headers;
  }

  async discoverCompatibleModels(): Promise<string[]> {
    const res = await fetch(`${this.baseUrl}/models`, {
      headers: this.buildHeaders(),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new ProviderConnectionError(
        `${this.displayName} authentication or discovery failed (${res.status}): ${detail.slice(0, 140)}`
      );
    }

    const data = (await res.json()) as { data?: { id?: string }[] };
    const isOfficialOpenAI = this.baseUrl.includes("api.openai.com");

    const compatible = (data.data ?? [])
      .map((m) => (m.id ?? "").trim())
      .filter((id) => Boolean(id) && isCompatibleOpenAIChatModel(id, isOfficialOpenAI));

    return Array.from(new Set(compatible)).sort(
      (a, b) => scoreOpenAIModel(b) - scoreOpenAIModel(a)
    );
  }

  async generateChallengeResponse(
    model: string,
    input: ChallengeGenerationInput
  ): Promise<TutorResponse> {
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: this.buildHeaders(),
      body: JSON.stringify({
        model,
        temperature: 0.3,
        messages: [
          { role: "system", content: input.systemPrompt },
          { role: "user", content: input.taskPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(
        `${this.displayName} API error (${res.status}): ${detail.slice(0, 180)}`
      );
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const rawText = data.choices?.[0]?.message?.content;
    if (!rawText) {
      throw new Error(`${this.displayName} returned an empty response`);
    }

    const parsedJson = extractJsonFromText(rawText);
    return TutorResponseSchema.parse(parsedJson);
  }

  async streamGeneralChat(
    model: string,
    input: GeneralStreamInput,
    onDelta: (chunk: string) => void
  ): Promise<void> {
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: this.buildHeaders(),
      body: JSON.stringify({
        model,
        temperature: 0.6,
        stream: true,
        messages: toOpenAIMessages(input.systemPrompt, input.messages),
      }),
    });

    if (!res.ok || !res.body) {
      const detail = await res.text().catch(() => "");
      throw new Error(
        `${this.displayName} stream error (${res.status}): ${detail.slice(0, 180)}`
      );
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const parsed = JSON.parse(payload) as {
            choices?: { delta?: { content?: string } }[];
          };
          const text = parsed.choices?.[0]?.delta?.content;
          if (text) onDelta(text);
        } catch {
          // Ignore partial SSE JSON chunks
        }
      }
    }
  }
}
