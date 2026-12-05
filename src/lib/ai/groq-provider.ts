import { TutorResponseSchema } from "../tutor/schema";
import type { GeneralChatTurn, TutorResponse } from "../tutor/types";
import {
  extractJsonFromText,
  hashCredentialKey,
  ProviderConnectionError,
  type ChallengeGenerationInput,
  type GeneralStreamInput,
  type TutorProvider,
} from "./provider";

interface GroqModelEntry {
  id?: string;
  active?: boolean;
  context_window?: number;
  max_completion_tokens?: number;
}

const EXCLUDED_GROQ_KEYWORDS = [
  "whisper",
  "tts",
  "orpheus",
  "guard",
  "safeguard",
  "embed",
  "audio",
  "speech",
];

function scoreGroqModel(entry: GroqModelEntry): number {
  const id = (entry.id ?? "").toLowerCase();
  let score = 0;

  if (entry.context_window) {
    score += Math.min(entry.context_window / 8192, 20);
  }
  if (id.includes("versatile")) score += 30;
  if (id.includes("instruct")) score += 22;
  if (id.includes("70b") || id.includes("120b")) score += 20;
  if (id.includes("scout") || id.includes("maverick")) score += 18;
  if (id.includes("llama") || id.includes("qwen") || id.includes("gpt-oss"))
    score += 12;
  if (id.includes("instant") || id.includes("8b")) score += 6;
  if (id.includes("preview") || id.includes("specdec")) score -= 8;

  return score;
}

type GroqContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

function toGroqMessages(systemPrompt: string, messages: GeneralChatTurn[]) {
  const formatted: {
    role: "system" | "user" | "assistant";
    content: string | GroqContentPart[];
  }[] = [{ role: "system", content: systemPrompt }];

  for (const msg of messages) {
    const combinedText = msg.attachmentContext
      ? `${msg.content}\n\n[Attached study material context]\n${msg.attachmentContext}`
      : msg.content;

    if (msg.role === "user" && msg.imageDataUrls && msg.imageDataUrls.length > 0) {
      const parts: GroqContentPart[] = [{ type: "text", text: combinedText }];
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

export class GroqProvider implements TutorProvider {
  readonly id = "groq" as const;
  readonly displayName = "Groq";
  readonly isMock = false;
  readonly cacheKey: string;
  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor({ apiKey, baseUrl }: { apiKey: string; baseUrl?: string }) {
    this.apiKey = apiKey;
    this.baseUrl = (baseUrl || "https://api.groq.com/openai/v1").replace(
      /\/+$/,
      ""
    );
    this.cacheKey = `groq:${this.baseUrl}:${hashCredentialKey(apiKey)}`;
  }

  private headers(): Record<string, string> {
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${this.apiKey}`,
    };
  }

  async discoverCompatibleModels(): Promise<string[]> {
    const res = await fetch(`${this.baseUrl}/models`, {
      headers: this.headers(),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new ProviderConnectionError(
        `Groq authentication or discovery failed (${res.status}): ${detail.slice(0, 140)}`
      );
    }

    const data = (await res.json()) as { data?: GroqModelEntry[] };

    const compatible = (data.data ?? [])
      .filter((m) => {
        if (!m.id) return false;
        if (m.active === false) return false;
        const lower = m.id.toLowerCase();
        return !EXCLUDED_GROQ_KEYWORDS.some((kw) => lower.includes(kw));
      })
      .sort((a, b) => scoreGroqModel(b) - scoreGroqModel(a))
      .map((m) => m.id!.trim());

    return Array.from(new Set(compatible));
  }

  async generateChallengeResponse(
    model: string,
    input: ChallengeGenerationInput
  ): Promise<TutorResponse> {
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: this.headers(),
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
      throw new Error(`Groq API error (${res.status}): ${detail.slice(0, 180)}`);
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const rawText = data.choices?.[0]?.message?.content;
    if (!rawText) {
      throw new Error("Groq returned an empty response");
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
      headers: this.headers(),
      body: JSON.stringify({
        model,
        temperature: 0.6,
        stream: true,
        messages: toGroqMessages(input.systemPrompt, input.messages),
      }),
    });

    if (!res.ok || !res.body) {
      const detail = await res.text().catch(() => "");
      throw new Error(
        `Groq stream error (${res.status}): ${detail.slice(0, 180)}`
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
