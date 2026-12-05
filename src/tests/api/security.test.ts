import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { validateProviderBaseUrl } from "@/lib/ai/url-guard";
import {
  buildSetProviderCookieHeader,
  readServerProviderCookie,
} from "@/lib/ai/server-session";
import { middleware } from "@/middleware";
import { POST as tutorRoute } from "@/app/api/tutor/route";
import { createInitialTutorSessionState } from "@/lib/tutor/policy";

function tutorRequest(body: unknown) {
  return new Request("http://localhost/api/tutor", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Provider endpoint SSRF guard", () => {
  it("allows public https endpoints", () => {
    expect(
      validateProviderBaseUrl("https://api.openai.com/v1", { allowLocal: false })
    ).toBeNull();
  });

  it("blocks cloud metadata and private network addresses", () => {
    for (const url of [
      "http://169.254.169.254/latest/meta-data",
      "http://10.0.0.5/v1",
      "http://192.168.1.10:8080/v1",
      "http://172.20.0.1/v1",
      "http://metadata.google.internal/v1",
    ]) {
      expect(validateProviderBaseUrl(url, { allowLocal: false })).toBeTruthy();
    }
  });

  it("blocks loopback unless a local provider explicitly opts in", () => {
    expect(
      validateProviderBaseUrl("http://127.0.0.1:11434/v1", { allowLocal: false })
    ).toBeTruthy();
    expect(
      validateProviderBaseUrl("http://127.0.0.1:11434/v1", { allowLocal: true })
    ).toBeNull();
  });

  it("rejects unsupported schemes and embedded credentials", () => {
    expect(validateProviderBaseUrl("file:///etc/passwd")).toBeTruthy();
    expect(
      validateProviderBaseUrl("https://user:pass@example.com/v1")
    ).toBeTruthy();
    expect(validateProviderBaseUrl("not a url")).toBeTruthy();
  });
});

describe("Encrypted provider session cookie", () => {
  it("round-trips a provider config through the HttpOnly cookie", () => {
    const header = buildSetProviderCookieHeader({
      provider: "openai",
      apiKey: "sk-test-123",
      baseUrl: "https://api.openai.com/v1",
    });
    expect(header).toContain("HttpOnly");
    expect(header).toContain("SameSite=Lax");
    expect(header).not.toContain("sk-test-123");

    const cookieValue = header.split(";")[0];
    const req = new Request("http://localhost/api/tutor", {
      headers: { cookie: cookieValue },
    });
    expect(readServerProviderCookie(req)).toMatchObject({
      provider: "openai",
      apiKey: "sk-test-123",
    });
  });

  it("rejects a tampered cookie instead of trusting it", () => {
    const header = buildSetProviderCookieHeader({ provider: "mock" });
    const cookieValue = header.split(";")[0];
    const tampered = `${cookieValue.slice(0, -3)}AAA`;
    const req = new Request("http://localhost/api/tutor", {
      headers: { cookie: tampered },
    });
    expect(readServerProviderCookie(req)).toBeUndefined();
  });
});

describe("API middleware", () => {
  const makeReq = (headers: Record<string, string> = {}) =>
    new NextRequest("http://localhost/api/tutor", {
      method: "POST",
      headers,
    });

  it("allows same-origin mutations", () => {
    const res = middleware(
      makeReq({ origin: "http://localhost", host: "localhost" })
    );
    expect(res.status).toBe(200);
  });

  it("blocks cross-origin mutations with 403", () => {
    const res = middleware(
      makeReq({ origin: "https://evil.example", host: "localhost" })
    );
    expect(res.status).toBe(403);
  });

  it("rate-limits an abusive client after the window quota", () => {
    let last = 200;
    for (let i = 0; i < 70; i += 1) {
      const res = middleware(
        makeReq({ origin: "http://localhost", host: "localhost", "x-real-ip": "203.0.113.7" })
      );
      last = res.status;
    }
    expect(last).toBe(429);
  });
});

describe("Tutor route input hardening", () => {
  it("rejects malformed payloads with 400", async () => {
    const res = await tutorRoute(tutorRequest({ nonsense: true }));
    expect(res.status).toBe(400);
  });

  it("ignores a tampered turn counter and still enforces the 3-turn cap", async () => {
    const state = createInitialTutorSessionState();
    const res = await tutorRoute(
      tutorRequest({
        sessionState: {
          ...state,
          // Client claims no turns remain, but history proves otherwise.
          turnCount: 0,
          learnerTurns: [
            { turn: 1, text: "a", correctness: "partial" },
            { turn: 2, text: "b", correctness: "partial" },
            { turn: 3, text: "c", correctness: "incorrect" },
          ],
        },
        userMessage: "one more try",
        action: "submit",
        providerConfig: { provider: "mock" },
      })
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      state: { stage: string; turnCount: number };
    };
    expect(body.state.stage).toBe("completed");
    expect(body.state.turnCount).toBe(3);
  });
});
