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

interface GeminiPart {
  text?: string;
  inlineData?: { mimeType: string; data: string };
}

interface GeminiModelEntry {
  name?: string;
  supportedGenerationMethods?: string[];
}

const EXCLUDED_GEMINI_KEYWORDS = [
  "embedding",
  "aqa",
  "imagen",
  "veo",
  "tts",
  "audio",
  "robotics",
  "computer-use",
  "lyria",
  "deep-research",
  "nano-banana",
  "bisheng",
  "bison",
  "gecko",
];

function scoreGeminiModel(id: string): number {
  const lower = id.toLowerCase();
  let score = 0;

  if (lower.startsWith("gemini-")) score += 200;
  else if (lower.startsWith("gemma-")) score += 40;

  // Parse numeric version dynamically (e.g. 2.5 -> 2.5, 3 -> 3.0)
  const verMatch = lower.match(/(\d+)(?:\.(\d+))?/);
  if (verMatch) {
    const major = Number.parseInt(verMatch[1], 10);
    const minor = verMatch[2] ? Number.parseInt(verMatch[2], 10) : 0;
    score += major * 30 + minor * 3;
  }

  if (lower.includes("flash")) score += 28;
  else if (lower.includes("pro")) score += 18;

  if (lower.includes("lite")) score -= 6;
  if (lower.includes("exp")) score -= 12;
  if (lower.includes("preview")) score -= 4;

  // Prefer cleaner canonical aliases over dated snapshots
  if (/-\d{3,}$/.test(lower) || /-\d{2}-\d{2}$/.test(lower)) {
    score -= 8;
  }

  return score;
}

function parseDataUrl(url: string): { mimeType: string; data: string } | null {
  const match = url.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

function toGeminiContents(messages: GeneralChatTurn[]) {
  return messages.map((msg) => {
    const parts: GeminiPart[] = [];
    const combinedText = msg.attachmentContext
      ? `${msg.content}\n\n[Attached study material context]\n${msg.attachmentContext}`
      : msg.content;
    if (combinedText) {
      parts.push({ text: combinedText });
    }
    if (msg.imageDataUrls) {
      for (const dataUrl of msg.imageDataUrls) {
        const parsed = parseDataUrl(dataUrl);
        if (parsed) {
          parts.push({ inlineData: parsed });
        }
      }
    }
    return {
      role: msg.role === "assistant" ? "model" : "user",
      parts,
    };
  });
}

export class GeminiProvider implements TutorProvider {
  readonly id = "gemini" as const;
  readonly displayName = "Google Gemini";
  readonly isMock = false;
  readonly cacheKey: string;
  private readonly apiKey: string;

  constructor({ apiKey }: { apiKey: string }) {
    this.apiKey = apiKey;
    this.cacheKey = `gemini:${hashCredentialKey(apiKey)}`;
  }

  async discoverCompatibleModels(): Promise<string[]> {
    const res = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models?pageSize=100",
      {
        headers: { "x-goog-api-key": this.apiKey },
      }
    );

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new ProviderConnectionError(
        `Gemini authentication or discovery failed (${res.status}): ${detail.slice(0, 140)}`
      );
    }

    const data = (await res.json()) as { models?: GeminiModelEntry[] };

    const compatible = (data.models ?? [])
      .filter((m) =>
        m.supportedGenerationMethods?.includes("generateContent")
      )
      .map((m) => (m.name ?? "").replace(/^models\//, "").trim())
      .filter((id) => {
        if (!id) return false;
        const lower = id.toLowerCase();
        return !EXCLUDED_GEMINI_KEYWORDS.some((kw) => lower.includes(kw));
      });

    return Array.from(new Set(compatible)).sort(
      (a, b) => scoreGeminiModel(b) - scoreGeminiModel(a)
    );
  }

  async generateChallengeResponse(
    model: string,
    input: ChallengeGenerationInput
  ): Promise<TutorResponse> {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: input.systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: input.taskPrompt }] }],
          generationConfig: {
            temperature: 0.3,
            responseMimeType: "application/json",
          },
        }),
      }
    );

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`Gemini error (${res.status}): ${detail.slice(0, 180)}`);
    }

    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error("Gemini returned an empty response");
    }

    const parsedJson = extractJsonFromText(rawText);
    return TutorResponseSchema.parse(parsedJson);
  }

  async streamGeneralChat(
    model: string,
    input: GeneralStreamInput,
    onDelta: (chunk: string) => void
  ): Promise<void> {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: input.systemPrompt }] },
          contents: toGeminiContents(input.messages),
          generationConfig: {
            temperature: 0.6,
          },
        }),
      }
    );

    if (!res.ok || !res.body) {
      const detail = await res.text().catch(() => "");
      throw new Error(
        `Gemini stream error (${res.status}): ${detail.slice(0, 180)}`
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
            candidates?: { content?: { parts?: { text?: string }[] } }[];
          };
          const text = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) onDelta(text);
        } catch {
          // Ignore partial SSE JSON chunks
        }
      }
    }
  }
}
