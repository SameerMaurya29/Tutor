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

type AnthropicContentBlock =
  | { type: "text"; text: string }
  | {
      type: "image";
      source: { type: "base64"; media_type: string; data: string };
    };

function parseDataUrl(url: string): { mediaType: string; data: string } | null {
  const match = url.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mediaType: match[1], data: match[2] };
}

function toAnthropicMessages(messages: GeneralChatTurn[]) {
  return messages.map((msg) => {
    const combinedText = msg.attachmentContext
      ? `${msg.content}\n\n[Attached study material context]\n${msg.attachmentContext}`
      : msg.content;

    if (msg.role === "user" && msg.imageDataUrls && msg.imageDataUrls.length > 0) {
      const blocks: AnthropicContentBlock[] = [];
      for (const url of msg.imageDataUrls) {
        const parsed = parseDataUrl(url);
        if (parsed) {
          blocks.push({
            type: "image",
            source: {
              type: "base64",
              media_type: parsed.mediaType,
              data: parsed.data,
            },
          });
        }
      }
      blocks.push({ type: "text", text: combinedText });
      return { role: "user" as const, content: blocks };
    }

    return { role: msg.role, content: combinedText };
  });
}

export class AnthropicProvider implements TutorProvider {
  readonly id = "anthropic" as const;
  readonly displayName = "Anthropic Claude";
  readonly isMock = false;
  readonly cacheKey: string;
  private readonly apiKey: string;

  constructor({ apiKey }: { apiKey: string }) {
    this.apiKey = apiKey;
    this.cacheKey = `anthropic:${hashCredentialKey(apiKey)}`;
  }

  private headers(): Record<string, string> {
    return {
      "Content-Type": "application/json",
      "x-api-key": this.apiKey,
      "anthropic-version": "2023-06-01",
    };
  }

  async discoverCompatibleModels(): Promise<string[]> {
    const res = await fetch("https://api.anthropic.com/v1/models", {
      headers: this.headers(),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new ProviderConnectionError(
        `Anthropic authentication or discovery failed (${res.status}): ${detail.slice(0, 140)}`
      );
    }

    const data = (await res.json()) as {
      data?: { id?: string; created_at?: string }[];
    };

    const models = (data.data ?? [])
      .filter((m) => Boolean(m.id && m.id.toLowerCase().includes("claude")))
      .sort((a, b) =>
        (b.created_at ?? "").localeCompare(a.created_at ?? "")
      )
      .map((m) => m.id!.trim());

    return Array.from(new Set(models));
  }

  async generateChallengeResponse(
    model: string,
    input: ChallengeGenerationInput
  ): Promise<TutorResponse> {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        model,
        max_tokens: 800,
        temperature: 0.3,
        system: input.systemPrompt,
        messages: [{ role: "user", content: input.taskPrompt }],
      }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(
        `Anthropic API error (${res.status}): ${detail.slice(0, 180)}`
      );
    }

    const data = (await res.json()) as {
      content?: { type?: string; text?: string }[];
    };
    const rawText = data.content?.find((b) => b.type === "text")?.text;
    if (!rawText) {
      throw new Error("Anthropic returned an empty response");
    }

    const parsedJson = extractJsonFromText(rawText);
    return TutorResponseSchema.parse(parsedJson);
  }

  async streamGeneralChat(
    model: string,
    input: GeneralStreamInput,
    onDelta: (chunk: string) => void
  ): Promise<void> {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        model,
        max_tokens: 1800,
        temperature: 0.6,
        stream: true,
        system: input.systemPrompt,
        messages: toAnthropicMessages(input.messages),
      }),
    });

    if (!res.ok || !res.body) {
      const detail = await res.text().catch(() => "");
      throw new Error(
        `Anthropic stream error (${res.status}): ${detail.slice(0, 180)}`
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
        if (!payload) continue;
        try {
          const parsed = JSON.parse(payload) as {
            type?: string;
            delta?: { type?: string; text?: string };
          };
          if (
            parsed.type === "content_block_delta" &&
            parsed.delta?.type === "text_delta" &&
            parsed.delta.text
          ) {
            onDelta(parsed.delta.text);
          }
        } catch {
          // Ignore partial SSE JSON chunks
        }
      }
    }
  }
}
