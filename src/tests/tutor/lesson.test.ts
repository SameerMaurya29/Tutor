import { describe, expect, it } from "vitest";
import {
  isLessonRequest,
  lessonToMarkdown,
  parseLesson,
  parseLessonPayload,
  stripLessonMarkers,
} from "@/lib/lessons/lesson";

const SAMPLE = `# Introduction to Photosynthesis

<<<STEP: Why It Matters>>>
Plants convert light into chemical energy.

<<<STEP: The Equation>>>
The overall reaction is:

$$6CO_2 + 6H_2O \\rightarrow C_6H_{12}O_6 + 6O_2$$

<<<STEP: What to Remember>>>
- Chlorophyll captures light.
- Glucose stores energy.
`;

describe("parseLesson", () => {
  it("splits a single-call response into progressive steps with titles", () => {
    const lesson = parseLesson(SAMPLE);
    expect(lesson).toBeDefined();
    expect(lesson?.title).toBe("Introduction to Photosynthesis");
    expect(lesson?.steps).toHaveLength(3);
    expect(lesson?.steps[0].title).toBe("Why It Matters");
    expect(lesson?.steps[1].title).toBe("The Equation");
    expect(lesson?.steps[2].title).toBe("What to Remember");
  });

  it("keeps each step's own bodies, formulas and lists intact", () => {
    const lesson = parseLesson(SAMPLE);
    expect(lesson?.steps[1].content).toContain("6CO_2 + 6H_2O");
    expect(lesson?.steps[2].content).toContain("Chlorophyll captures light.");
    // Step markers themselves never appear inside step bodies.
    for (const step of lesson?.steps ?? []) {
      expect(step.content).not.toContain("<<<STEP");
    }
  });

  it("returns undefined for a response without enough steps so callers fall back", () => {
    expect(parseLesson("Just a normal single answer, no markers here.")).toBeUndefined();
    expect(parseLesson("<<<STEP: Only One>>>\nToo little to paginate.")).toBeUndefined();
  });

  it("still parses decorated markers (emphasis, list, heading prefixes)", () => {
    const decorated = parseLesson(
      "**<<<STEP: Intro>>>**\nFirst idea.\n\n- <<<STEP: Detail>>>\nSecond idea."
    );
    expect(decorated?.steps.map((s) => s.title)).toEqual(["Intro", "Detail"]);
    expect(decorated?.steps[0].content).toBe("First idea.");
  });

  it("rescues a marker-less lesson by splitting on Markdown headings", () => {
    const rescued = parseLesson(
      "# Big O Notation\n\nA short intro.\n\n## Growth Rates\nLinear vs quadratic.\n\n## Common Classes\nO(1), O(log n), O(n)."
    );
    expect(rescued?.title).toBe("Big O Notation");
    expect(rescued?.steps).toHaveLength(2);
    expect(rescued?.steps[0].title).toBe("Growth Rates");
    // Preamble before the first step is folded into the first step, not dropped.
    expect(rescued?.steps[0].content).toContain("A short intro.");
  });
});

describe("stripLessonMarkers", () => {
  it("removes every step marker and collapses the leftover gaps", () => {
    const stripped = stripLessonMarkers(SAMPLE);
    // Markers (and the titles they carry) are gone, but the lesson bodies remain.
    expect(stripped).not.toContain("<<<STEP");
    expect(stripped).not.toContain("Why It Matters");
    expect(stripped).toContain("Plants convert light into chemical energy.");
    expect(stripped).toContain("Chlorophyll captures light.");
    expect(stripped).not.toMatch(/\n{3,}/);
  });
});

describe("isLessonRequest", () => {
  it("detects explicit learn-a-topic asks", () => {
    expect(isLessonRequest("Teach me about recursion in Python")).toBe(true);
    expect(isLessonRequest("I want to learn linear algebra")).toBe(true);
    expect(isLessonRequest("Give me a lesson on the water cycle")).toBe(true);
    // The user's exact verification prompt must trigger lesson mode.
    expect(isLessonRequest("Explain the basics of Two Pointers")).toBe(true);
    expect(isLessonRequest("explain how hash maps work")).toBe(true);
  });

  it("keeps follow-ups, clarifications and personalization as normal turns", () => {
    expect(isLessonRequest("Can you explain this more simply?")).toBe(false);
    expect(isLessonRequest("why?")).toBe(false);
    expect(isLessonRequest("Walk me through this again")).toBe(false);
    expect(isLessonRequest("Show me another example")).toBe(false);
    expect(isLessonRequest("")).toBe(false);
  });
});

describe("parseLessonPayload (structured steps array)", () => {
  const jsonLesson = JSON.stringify({
    title: "Two Pointers",
    steps: [
      { title: "The Idea", content: "Use two indices moving toward each other." },
      { title: "Practice", content: "Try: does a sorted array contain a pair summing to 9?\n\n```cpp\n#include <bits/stdc++.h>\n```" },
    ],
  });

  it("parses a clean JSON response with a steps array", () => {
    const lesson = parseLessonPayload(jsonLesson);
    expect(lesson?.title).toBe("Two Pointers");
    expect(lesson?.steps).toHaveLength(2);
    expect(lesson?.steps[1].content).toContain("#include <bits/stdc++.h>");
  });

  it("recovers JSON wrapped in code fences or padded with prose", () => {
    expect(parseLessonPayload("```json\n" + jsonLesson + "\n```")?.steps).toHaveLength(2);
    expect(parseLessonPayload("Here you go:\n" + jsonLesson + "\nEnjoy!")?.steps).toHaveLength(2);
  });

  it("repairs unescaped newlines inside JSON string values", () => {
    const broken =
      '{"title":"X","steps":[{"title":"A","content":"line one\nline two"},{"title":"B","content":"body"}]}';
    const lesson = parseLessonPayload(broken);
    expect(lesson?.steps[0].content).toBe("line one\nline two");
  });

  it("recovers a lesson whose step content double-escaped its newlines", () => {
    // The model wrote \\n in the JSON, so JSON.parse yields a SINGLE line with
    // literal "\n" runs; the parser must restore real line breaks so the fenced
    // Mermaid diagram renders instead of being shown as raw text.
    const literal = "A trie stores strings.\\n\\n```mermaid\\ngraph TD\\n root --> c\\n```";
    const doubled = JSON.stringify({
      title: "Tries",
      steps: [
        { title: "What is a Trie?", content: literal },
        { title: "Wrap", content: "Second body" },
      ],
    });

    const lesson = parseLessonPayload(doubled);
    const content = lesson?.steps[0].content ?? "";
    expect(content).toContain("A trie stores strings.");
    expect(content).not.toContain("\\n");
    // Real line breaks restored, so the fence sits on its own line.
    expect(content).toMatch(/```mermaid\ngraph TD/);
  });

  it("falls back to marker segmentation when the model ignores the JSON contract", () => {
    const lesson = parseLessonPayload(SAMPLE);
    expect(lesson?.steps).toHaveLength(3);
  });

  it("returns null when nothing usable can be recovered", () => {
    expect(parseLessonPayload("Just a plain sentence with no structure.")).toBeNull();
    expect(parseLessonPayload('{"title":"x","steps":[{"title":"only","content":"one"}]}')).toBeNull();
  });
});

describe("lessonToMarkdown", () => {
  it("serializes a lesson back to Markdown for history + notes", () => {
    const md = lessonToMarkdown({
      title: "Two Pointers",
      steps: [
        { title: "Idea", content: "Two indices." },
        { title: "Practice", content: "Try this." },
      ],
    });
    expect(md).toContain("# Two Pointers");
    expect(md).toContain("## Idea");
    expect(md).toContain("## Practice");
  });
});
