import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as chatRoute } from "@/app/api/chat/route";
import {
  GET as connectGet,
  POST as connectPost,
} from "@/app/api/models/connect/route";
import {
  normalizeMarkdownForDisplay,
  splitMessageIntoInlineSegments,
} from "@/components/chat/markdown-utils";
import { GeminiProvider } from "@/lib/ai/gemini-provider";
import { GroqProvider } from "@/lib/ai/groq-provider";
import {
  clearModelDiscoveryCache,
  NoCompatibleModelError,
} from "@/lib/ai/provider";
import {
  buildSetProviderCookieHeader,
  readServerProviderCookie,
} from "@/lib/ai/server-session";

function sseStreamResponse(events: string[]) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const ev of events) {
        controller.enqueue(encoder.encode(`${ev}\n\n`));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { "Content-Type": "text/event-stream" },
  });
}

async function readChatSseEvents(res: Response) {
  const text = await res.text();
  return text
    .split("\n\n")
    .map((block) => block.trim())
    .filter((block) => block.startsWith("data:"))
    .map(
      (block) =>
        JSON.parse(block.slice(5).trim()) as {
          type: string;
          text?: string;
          error?: string;
          meta?: { mode: string; providerName: string };
        }
    );
}

describe("Dynamic AI Provider Discovery, Streaming & Backend Failover", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    clearModelDiscoveryCache();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("discovers compatible Gemini chat models, silently fails over on 429, and streams via /api/chat", async () => {
    const calledUrls: string[] = [];

    globalThis.fetch = vi.fn(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      calledUrls.push(url);

      if (url.includes("/v1beta/models?pageSize=")) {
        return Response.json({
          models: [
            {
              name: "models/embedding-001",
              supportedGenerationMethods: ["embedContent"],
            },
            {
              name: "models/imagen-3.0-generate-002",
              supportedGenerationMethods: ["generateContent"],
            },
            {
              name: "models/gemini-2.5-flash",
              supportedGenerationMethods: ["generateContent"],
            },
            {
              name: "models/gemini-2.5-pro",
              supportedGenerationMethods: ["generateContent"],
            },
          ],
        });
      }

      // First ranked model returns 429 rate limit
      if (url.includes("gemini-2.5-flash:streamGenerateContent")) {
        return new Response("Rate limit exceeded", { status: 429 });
      }

      // Second ranked model succeeds with real Gemini SSE chunks
      if (url.includes("gemini-2.5-pro:streamGenerateContent")) {
        return sseStreamResponse([
          `data: ${JSON.stringify({
            candidates: [{ content: { parts: [{ text: "Photosynthesis " }] } }],
          })}`,
          `data: ${JSON.stringify({
            candidates: [{ content: { parts: [{ text: "turns sunlight into glucose." }] } }],
          })}`,
        ]);
      }

      return new Response("Unexpected URL", { status: 404 });
    }) as typeof fetch;

    const gemini = new GeminiProvider({ apiKey: "gem-test-key" });
    const discovered = await gemini.discoverCompatibleModels();
    expect(discovered).not.toContain("embedding-001");
    expect(discovered).not.toContain("imagen-3.0-generate-002");
    expect(discovered[0]).toBe("gemini-2.5-flash");
    expect(discovered[1]).toBe("gemini-2.5-pro");

    const req = new Request("http://localhost/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: [{ role: "user", content: "Explain photosynthesis" }],
        providerConfig: { provider: "gemini", apiKey: "gem-test-key" },
      }),
    });

    const res = await chatRoute(req);
    expect(res.status).toBe(200);
    const events = await readChatSseEvents(res);

    const metaEvent = events.find((e) => e.type === "meta");
    expect(metaEvent?.meta).toEqual({
      mode: "live",
      providerName: "Google Gemini",
    });

    const streamedText = events
      .filter((e) => e.type === "delta")
      .map((e) => e.text ?? "")
      .join("");
    expect(streamedText).toBe("Photosynthesis turns sunlight into glucose.");
    expect(events.some((e) => e.type === "done")).toBe(true);
    expect(
      calledUrls.some((u) => u.includes("gemini-2.5-flash:streamGenerateContent"))
    ).toBe(true);
    expect(
      calledUrls.some((u) => u.includes("gemini-2.5-pro:streamGenerateContent"))
    ).toBe(true);
  });

  it("discovers compatible Groq chat models, filters out whisper/tts/guard, silently fails over, and streams via /api/chat", async () => {
    const calledModels: string[] = [];

    globalThis.fetch = vi.fn(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();

      if (url === "https://api.groq.com/openai/v1/models") {
        return Response.json({
          data: [
            { id: "whisper-large-v3", active: true, context_window: 448 },
            { id: "playai-tts", active: true, context_window: 8192 },
            { id: "meta-llama/llama-guard-4-12b", active: true, context_window: 131072 },
            { id: "llama-3.1-8b-instant", active: true, context_window: 131072 },
            { id: "llama-3.3-70b-versatile", active: true, context_window: 131072 },
          ],
        });
      }

      if (url === "https://api.groq.com/openai/v1/chat/completions") {
        const body = JSON.parse(String(init?.body ?? "{}")) as { model: string };
        calledModels.push(body.model);

        if (body.model === "llama-3.3-70b-versatile") {
          return new Response("Model overloaded", { status: 503 });
        }

        return sseStreamResponse([
          `data: ${JSON.stringify({
            choices: [{ delta: { content: "HTTP caching " } }],
          })}`,
          `data: ${JSON.stringify({
            choices: [{ delta: { content: "saves round-trips." } }],
          })}`,
          "data: [DONE]",
        ]);
      }

      return new Response("Unexpected URL", { status: 404 });
    }) as typeof fetch;

    const groq = new GroqProvider({ apiKey: "gsk-test-key" });
    const discovered = await groq.discoverCompatibleModels();
    expect(discovered).toEqual([
      "llama-3.3-70b-versatile",
      "llama-3.1-8b-instant",
    ]);

    const req = new Request("http://localhost/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: [{ role: "user", content: "How does HTTP caching work?" }],
        providerConfig: { provider: "groq", apiKey: "gsk-test-key" },
      }),
    });

    const res = await chatRoute(req);
    const events = await readChatSseEvents(res);

    expect(calledModels).toEqual([
      "llama-3.3-70b-versatile",
      "llama-3.1-8b-instant",
    ]);
    expect(
      events
        .filter((e) => e.type === "delta")
        .map((e) => e.text ?? "")
        .join("")
    ).toBe("HTTP caching saves round-trips.");
  });

  it("emits a clear provider connection error instead of a fake response when no compatible model exists", async () => {
    globalThis.fetch = vi.fn(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/models")) {
        return Response.json({
          data: [{ id: "whisper-large-v3", active: true }],
        });
      }
      return new Response("Not found", { status: 404 });
    }) as typeof fetch;

    const connectReq = new Request("http://localhost/api/models/connect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider: "groq", apiKey: "gsk-test-key" }),
    });
    const connectRes = await connectPost(connectReq);
    expect(connectRes.status).toBe(400);
    const connectJson = (await connectRes.json()) as {
      ok: boolean;
      error?: string;
    };
    expect(connectJson.ok).toBe(false);
    expect(connectJson.error).toContain("No compatible chat");

    const chatReq = new Request("http://localhost/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: [{ role: "user", content: "Hello" }],
        providerConfig: { provider: "groq", apiKey: "gsk-test-key" },
      }),
    });
    const chatRes = await chatRoute(chatReq);
    const events = await readChatSseEvents(chatRes);
    const errEvent = events.find((e) => e.type === "error");
    expect(errEvent?.error).toContain(
      new NoCompatibleModelError("Groq").message
    );
    expect(events.some((e) => e.type === "delta")).toBe(false);
  });

  it("stores user API key exclusively in an encrypted HttpOnly cookie and never returns secrets from GET /api/models/connect", async () => {
    const setCookie = buildSetProviderCookieHeader({
      provider: "groq",
      apiKey: "gsk_super_secret_value",
    });
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).not.toContain("gsk_super_secret_value");

    const cookiePair = setCookie.split(";")[0];
    const req = new Request("http://localhost/api/models/connect", {
      method: "GET",
      headers: { Cookie: cookiePair },
    });

    const parsed = readServerProviderCookie(req);
    expect(parsed).toEqual({
      provider: "groq",
      apiKey: "gsk_super_secret_value",
    });

    const res = await connectGet(req);
    const bodyText = await res.text();
    const bodyJson = JSON.parse(bodyText) as {
      connected: boolean;
      provider: string;
      source: string;
    };
    expect(bodyJson.connected).toBe(true);
    expect(bodyJson.provider).toBe("groq");
    expect(bodyJson.source).toBe("user");
    expect(bodyText).not.toContain("gsk_super_secret_value");
  });

  it("renders <flora-visual> inline inside explanations, hides incomplete streaming tags/mermaid, and normalizes LaTeX delimiters", () => {
    const inlineMsg =
      'First step:\n<flora-visual>{"type":"formula-highlight","title":"Midpoint","formula":"mid = floor((low + high)/2)","variables":[{"symbol":"mid","meaning":"middle index"}]}</flora-visual>\nThen compare.';
    const segments = splitMessageIntoInlineSegments(inlineMsg, false);
    expect(segments).toHaveLength(3);
    expect(segments[0]).toEqual({ kind: "markdown", content: "First step:\n" });
    expect(segments[1].kind).toBe("visual");
    expect(segments[2]).toEqual({ kind: "markdown", content: "\nThen compare." });

    const streamingPartial =
      'Intro prose\n<flora-visual>{"type":"process-flow","title":"Pending';
    const streamSegs = splitMessageIntoInlineSegments(streamingPartial, true);
    expect(streamSegs).toEqual([
      { kind: "markdown", content: "Intro prose\n" },
      { kind: "visual-loading" },
    ]);

    const streamingMermaid = "Look at this:\n```mermaid\nflowchart TD\nA-->B";
    const mermaidSegs = splitMessageIntoInlineSegments(streamingMermaid, true);
    expect(mermaidSegs).toEqual([
      { kind: "markdown", content: "Look at this:\n" },
      { kind: "visual-loading" },
    ]);

    const mathNormalized = normalizeMarkdownForDisplay(
      "Inline \\(x^2 + y^2\\) and block \\[\\frac{a}{b}\\] and code `\\(keep\\)`"
    );
    expect(mathNormalized).toContain("$x^2 + y^2$");
    expect(mathNormalized).toContain("$$\n\\frac{a}{b}\n$$");
    expect(mathNormalized).toContain("`\\(keep\\)`");
  });

  it("restores double-escaped newlines and repairs an unfenced Mermaid block", () => {
    // A whole single-line message whose newlines were double-escaped by the model.
    const doubled = normalizeMarkdownForDisplay(
      "Line one\\n\\n```mermaid\\ngraph TD\\nA-->B\\n```"
    );
    expect(doubled).toContain("Line one\n\n```mermaid");
    expect(doubled).not.toContain("\\n");

    // A Mermaid block whose ``` fences were dropped: a bare "mermaid" label line
    // followed by graph syntax must still render as a diagram, not raw text.
    const bare = normalizeMarkdownForDisplay(
      "Shape:\n\nmermaid\ngraph TD\n  A --> B"
    );
    expect(bare).toContain("```mermaid\ngraph TD");
    expect(bare).toContain("  A --> B");
    expect(bare.trimEnd().endsWith("```")).toBe(true);
  });
});
