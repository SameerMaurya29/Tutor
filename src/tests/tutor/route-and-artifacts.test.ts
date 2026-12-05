import { describe, expect, it } from "vitest";
import { POST as testModelRoute } from "@/app/api/models/test/route";
import { POST as tutorRoute } from "@/app/api/tutor/route";
import { validateAttachmentFile } from "@/lib/files/parser";
import { splitMessageIntoInlineSegments } from "@/components/chat/markdown-utils";
import { generateStudyArtifacts } from "@/lib/notes/generator";
import { createInitialTutorSessionState } from "@/lib/tutor/policy";
import type { TutorApiResult } from "@/lib/tutor/types";
import type { ChatMessage } from "@/components/chat/types";
import {
  DEMO_ARRAY,
  DEMO_TARGET,
  generateBinarySearchTrace,
  PRACTICE_ARRAY,
  PRACTICE_BINARY_SEARCH_STEPS,
  PRACTICE_TARGET,
} from "@/lib/visualizer/binary-search-steps";

describe("API Routes, Visualizer Trace, Notes & Attachment Validation", () => {
  it("verifies exact Binary Search reference trace [4, 6, 5] for [3,8,12,17,23,31,38,42,56] target 31", () => {
    expect(PRACTICE_BINARY_SEARCH_STEPS).toHaveLength(3);
    expect(PRACTICE_BINARY_SEARCH_STEPS.map((s) => s.mid)).toEqual([4, 6, 5]);
    expect(PRACTICE_BINARY_SEARCH_STEPS.map((s) => s.value)).toEqual([
      23, 38, 31,
    ]);
    expect(PRACTICE_BINARY_SEARCH_STEPS[0]).toMatchObject({
      low: 0,
      high: 8,
      mid: 4,
      action: "move-right",
      nextLow: 5,
      nextHigh: 8,
    });
    expect(PRACTICE_BINARY_SEARCH_STEPS[1]).toMatchObject({
      low: 5,
      high: 8,
      mid: 6,
      action: "move-left",
      nextLow: 5,
      nextHigh: 5,
    });
    expect(PRACTICE_BINARY_SEARCH_STEPS[2]).toMatchObject({
      low: 5,
      high: 5,
      mid: 5,
      action: "found",
    });

    const computed = generateBinarySearchTrace(PRACTICE_ARRAY, PRACTICE_TARGET);
    expect(computed.map((s) => s.mid)).toEqual([4, 6, 5]);

    const demo = generateBinarySearchTrace(DEMO_ARRAY, DEMO_TARGET);
    expect(demo.length).toBeGreaterThan(0);
    expect(demo[demo.length - 1].action).toBe("found");
  });

  it("executes full /api/tutor route with MockProvider across Turn 1..3 and completion lock", async () => {
    let state = createInitialTutorSessionState();

    const callTutor = async (
      userMessage: string,
      action: "submit" | "show-solution" = "submit"
    ) => {
      const req = new Request("http://localhost/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionState: state,
          userMessage,
          action,
          providerConfig: { provider: "mock" },
        }),
      });
      const res = await tutorRoute(req);
      expect(res.status).toBe(200);
      return (await res.json()) as TutorApiResult;
    };

    const r1 = await callTutor("Not sure where to start");
    expect(r1.meta.mode).toBe("mock");
    expect(r1.state.turnCount).toBe(1);
    expect(r1.state.hintCount).toBe(1);
    state = r1.state;

    const r2 = await callTutor("Is it index 2?");
    expect(r2.state.turnCount).toBe(2);
    expect(r2.state.hintCount).toBe(2);
    state = r2.state;

    const r3 = await callTutor("Maybe index 7?");
    expect(r3.state.turnCount).toBe(3);
    expect(r3.state.stage).toBe("completed");
    expect(r3.response.type).toBe("solution");
    expect(r3.response.completion?.understanding).toBe("Getting Started");
  });

  it("returns a clear provider connection error instead of a fake response when a live provider endpoint fails", async () => {
    const state = createInitialTutorSessionState();
    const req = new Request("http://localhost/api/tutor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionState: state,
        userMessage: "mid is 4",
        action: "submit",
        providerConfig: {
          provider: "compatible",
          apiKey: "test-key",
          baseUrl: "http://127.0.0.1:9/v1",
        },
      }),
    });

    const res = await tutorRoute(req);
    expect(res.status).toBe(502);
    const data = (await res.json()) as { error?: string };
    expect(data.error).toBeTruthy();
  });

  it("never simulates a successful connection in /api/models/test when credentials are missing", async () => {
    const req = new Request("http://localhost/api/models/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider: "openai",
      }),
    });
    const res = await testModelRoute(req);
    const data = (await res.json()) as { ok: boolean; error?: string };
    expect(data.ok).toBe(false);
    expect(data.error).toBeTruthy();
  });

  it("never invents learner mistakes in generated notes and cards", () => {
    const messages: ChatMessage[] = [
      {
        id: "u1",
        role: "user",
        content: "Walk me through binary search for target 31",
        createdAt: "2026-12-05T12:00:00Z",
      },
      {
        id: "a1",
        role: "assistant",
        kind: "solution",
        content:
          "Binary search compares the middle value with the target and discards half of the remaining range each iteration.",
        createdAt: "2026-12-05T12:00:05Z",
      },
    ];

    const cleanState = {
      ...createInitialTutorSessionState(),
      stage: "completed" as const,
      turnCount: 1,
      understanding: "Demonstrated Understanding" as const,
      misconceptionsObserved: [],
    };
    const cleanArtifacts = generateStudyArtifacts("s-clean", messages, cleanState);
    expect(cleanArtifacts.note.observedMistakes).toBeUndefined();
    expect(
      cleanArtifacts.cards.some((c) => c.title.includes("Observed Mistake"))
    ).toBe(false);

    const mistakeState = {
      ...cleanState,
      misconceptionsObserved: [
        "Used 1-based indexing instead of 0-based indexing",
      ],
    };
    const mistakeArtifacts = generateStudyArtifacts(
      "s-mistake",
      messages,
      mistakeState
    );
    expect(mistakeArtifacts.note.observedMistakes).toHaveLength(1);
    expect(mistakeArtifacts.note.observedMistakes?.[0].mistake).toBe(
      "Used 1-based indexing instead of 0-based indexing"
    );
    expect(
      mistakeArtifacts.cards.some((c) => c.title.includes("Observed Mistake"))
    ).toBe(true);
  });

  it("validates supported attachment extensions and 5 MB size cap", () => {
    const validPdf = new File(["%PDF-1.4"], "notes.pdf", {
      type: "application/pdf",
    });
    expect(validateAttachmentFile(validPdf).valid).toBe(true);

    const invalidExe = new File(["mz"], "bad.exe", {
      type: "application/octet-stream",
    });
    expect(validateAttachmentFile(invalidExe).valid).toBe(false);

    const oversized = {
      name: "huge.txt",
      size: 6 * 1024 * 1024,
    } as File;
    expect(validateAttachmentFile(oversized).valid).toBe(false);
  });

  it("generates General Study notes and revision cards strictly from existing conversation data without extra AI calls", () => {
    const { note, cards } = generateStudyArtifacts("s-general", [
      {
        id: "u1",
        role: "user",
        content: "Explain how HTTP caching works",
        createdAt: "2026-12-05T12:00:00Z",
      },
      {
        id: "a1",
        role: "assistant",
        content:
          "HTTP caching stores reusable responses closer to the client so repeated requests avoid full server round-trips.\n\nCache-Control headers control max-age and revalidation.",
        formula: "Cache-Control: max-age=3600, must-revalidate",
        createdAt: "2026-12-05T12:00:05Z",
      },
    ]);

    expect(note.title).toBe("How HTTP caching works");
    expect(note.formulaOrLogic).toBe(
      "Cache-Control: max-age=3600, must-revalidate"
    );
    expect(note.coreConcept).toContain("HTTP caching stores reusable responses");
    expect(cards).toHaveLength(1);
    expect(cards[0].recallQuestion).toBe("Explain how HTTP caching works");
    expect(cards[0].answer).toContain("HTTP caching stores reusable responses");
  });

  it("preserves diagrams inline in notes at their position while never showing raw internals", () => {
    const { note } = generateStudyArtifacts("s-diagram", [
      {
        id: "u1",
        role: "user",
        content: "Show me how a stack pushes and pops",
        createdAt: "2026-12-05T12:00:00Z",
      },
      {
        id: "a1",
        role: "assistant",
        content: `A stack is a last-in, first-out structure.\n\n<flora-visual>{"type":"process-flow","title":"Push then Pop","steps":[{"label":"Push","detail":"Add on top"},{"label":"Pop","detail":"Remove from top"}]}</flora-visual>\n\nThe order can be drawn as:\n\n\`\`\`mermaid\ngraph TD\n  A[Push] --> B[Pop]\n\`\`\`\n`,
        createdAt: "2026-12-05T12:00:05Z",
      },
    ]);

    const combined = `${note.coreConcept} ${note.stepByStepExample ?? ""} ${note.takeaways.join(" ")}`;
    // Diagrams are PRESERVED (not stripped) so they can render at their position.
    expect(combined).toContain("flora-visual");
    expect(combined).toContain("mermaid");

    // The shared inline renderer turns the preserved block into a real visual
    // segment (rendered diagram) rather than exposing raw JSON/text to readers.
    const segments = splitMessageIntoInlineSegments(note.coreConcept);
    expect(segments.some((s) => s.kind === "visual")).toBe(true);

    // Legacy single-diagram fields stay populated for older render paths.
    expect(note.mermaidChart).toContain("graph TD");
    expect(note.visual?.type).toBe("process-flow");
  });

  it("shows a clean visual fallback instead of silently dropping an unrenderable diagram", () => {
    const segments = splitMessageIntoInlineSegments(
      'Intro text\n<flora-visual>{"type":"unknown-visual","folded":true}</flora-visual>\nAfter.',
      false
    );
    expect(segments.some((s) => s.kind === "visual-fallback")).toBe(true);
    // The raw broken payload never surfaces as markdown text.
    const markdown = segments
      .filter((s) => s.kind === "markdown")
      .map((s) => (s.kind === "markdown" ? s.content : ""))
      .join("");
    expect(markdown).not.toContain("unknown-visual");
  });
});
