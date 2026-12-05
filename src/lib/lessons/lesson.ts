/**
 * Learn-mode "guided lesson" model.
 *
 * A lesson is generated in a SINGLE AI call: the model writes the whole lesson
 * as one stream of Markdown, splitting it into logical steps with a lightweight
 * line-level marker (`<<<STEP: Title>>>`). We parse it once on the client so that
 * navigating between steps never triggers another API request, and the complete
 * lesson stays in the session.
 *
 * Robustness: the marker line is matched tolerantly (extra spaces, surrounding
 * Markdown emphasis/backticks, and blockquote/list/heading prefixes), and if a
 * response ever arrives WITHOUT markers we still split it into steps by its
 * Markdown headings. Only a response that cannot be segmented at all falls back
 * to being rendered as an ordinary message — so a full single-shot answer is
 * never dumped all at once.
 *
 * The number of steps is decided by the model per topic (never a fixed count).
 */

export interface LessonStep {
  /** Short, human-readable step title shown in the stepper header. */
  title: string;
  /** Step body: Markdown, and may contain inline <flora-visual> / ```mermaid. */
  content: string;
}

export interface Lesson {
  /** Optional overall lesson title (a leading Markdown heading if provided). */
  title?: string;
  steps: LessonStep[];
}

/**
 * A step-marker line. Tolerant of common formatting the model may add:
 * leading/trailing spaces, surrounding Markdown emphasis or backticks, and
 * blockquote/list/heading prefixes (e.g. `**<<<STEP: Intro>>>**`, `- <<<STEP:
 * Intro>>>`, `## <<<STEP: Intro>>>`).
 */
const MARKER_LINE_SOURCE =
  "^[ \\t]*(?:[>#*+\\-]+[ \\t]*)?[ \\t]*<{3}[ \\t]*STEP[ \\t]*:[ \\t]*(.*?)[ \\t]*>{3}[ \\t]*(?:[*_`]+)?[ \\t]*$";

function createMarkerRegex(): RegExp {
  return new RegExp(MARKER_LINE_SOURCE, "gim");
}

/** Explicit "teach me a topic" phrasing that should start a guided lesson. */
const LESSON_ASK =
  /\b(teach me|learn about|learn how|i want to learn|i'd like to learn|i wanna learn|help me (learn|understand|study|master)|walk me through|guide me through|step[- ]?by[- ]?step|give me a (lesson|tutorial|walkthrough|crash course)|start (a |the )?lesson|tutorial on|a lesson on|crash course on|take me through|basics of|fundamentals of|introduction to|overview of|explain (the )?(basics|fundamentals|concept|concepts|theory|idea|intuition|working|mechanics|types|overview)|explain how)\b/i;

/** Short clarifications/follow-ups about the current content stay normal turns. */
const FOLLOW_UP_ONLY =
  /^(can you |could you |please )?(explain (this|that|it)( more)?( simply| again| better| in simple terms)?|clarify|what do you mean|i (don'?t|do not) (get|understand)|more detail|why(\?| is that)?|show me (an?|another) example|another example|example\??|go on|continue)\b/i;

/**
 * Heuristically decides whether a learner message is an explicit "learn a
 * topic" request that should trigger a single-call guided lesson rather than an
 * ordinary reply. Deliberately conservative: follow-ups, clarifications, and
 * references to the current content return false so they stay normal turns.
 */
export function isLessonRequest(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (FOLLOW_UP_ONLY.test(trimmed)) return false;
  if (!LESSON_ASK.test(trimmed)) return false;
  if (
    trimmed.length < 90 &&
    /\b(this|that|it|these|those|again|above|previous)\b/i.test(trimmed)
  ) {
    return false;
  }
  return true;
}

function cleanTitle(raw: string): string {
  return raw.replace(/[*_`]/g, "").trim();
}

/** Removes every step marker (used for clean history replay + note generation). */
export function stripLessonMarkers(text: string): string {
  return text
    .replace(createMarkerRegex(), "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractLessonTitle(text: string): string | undefined {
  const match = text.match(/^[ \t]*#{1,3}[ \t]+([^\n]{3,80})[ \t]*$/m);
  return match ? cleanTitle(match[1]) : undefined;
}

interface Heading {
  line: number;
  level: number;
  title: string;
}

/** Collect ATX Markdown headings, ignoring any that sit inside fenced code. */
function collectHeadings(lines: string[]): Heading[] {
  const headings: Heading[] = [];
  let inFence = false;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = line.match(/^\s{0,3}(#{1,6})[ \t]+(.+?)[ \t]*#*[ \t]*$/);
    if (match) {
      headings.push({ line: i, level: match[1].length, title: cleanTitle(match[2]) });
    }
  }
  return headings;
}

/**
 * Rescue path: when no step markers are present, split the lesson by Markdown
 * headings. Picks the shallowest heading level that repeats (2+ times) as the
 * step boundary and treats any higher-level heading as the lesson title.
 */
function parseHeadingLesson(text: string): Lesson | undefined {
  const lines = text.split("\n");
  const headings = collectHeadings(lines);
  if (headings.length < 2) return undefined;

  const counts = new Map<number, number>();
  for (const h of headings) counts.set(h.level, (counts.get(h.level) ?? 0) + 1);

  const stepLevel = [...counts.keys()]
    .sort((a, b) => a - b)
    .find((level) => (counts.get(level) ?? 0) >= 2);
  if (!stepLevel) return undefined;

  const stepHeadings = headings.filter((h) => h.level === stepLevel);
  if (stepHeadings.length < 2) return undefined;

  const titleHeading = headings.find((h) => h.level < stepLevel);

  const firstStepLine = stepHeadings[0].line;
  let preambleLines = lines.slice(0, firstStepLine);
  if (titleHeading) {
    preambleLines = preambleLines.filter((_, idx) => idx !== titleHeading.line);
  }
  const preamble = preambleLines.join("\n").trim();

  const steps: LessonStep[] = [];
  for (let i = 0; i < stepHeadings.length; i += 1) {
    const start = stepHeadings[i].line + 1;
    const end = i + 1 < stepHeadings.length ? stepHeadings[i + 1].line : lines.length;
    let content = lines.slice(start, end).join("\n").trim();
    if (i === 0 && preamble) {
      content = `${preamble}\n\n${content}`.trim();
    }
    if (content) steps.push({ title: stepHeadings[i].title, content });
  }

  if (steps.length < 2) return undefined;

  return { title: titleHeading?.title, steps };
}

/**
 * Parses a full lesson response into progressive steps. Returns `undefined`
 * only when the content truly cannot be segmented (so callers render it as a
 * normal message instead).
 */
export function parseLesson(raw: string): Lesson | undefined {
  const text = normalizeEscapedNewlines(raw.replace(/\r\n/g, "\n"));

  // Collect every marker position to slice the content between markers.
  const markers: { index: number; end: number; title: string }[] = [];
  const regex = createMarkerRegex();
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    markers.push({
      index: match.index,
      end: regex.lastIndex,
      title: cleanTitle(match[1] ?? ""),
    });
  }

  if (markers.length > 0) {
    const preamble = text.slice(0, markers[0].index).trim();
    const steps: LessonStep[] = [];

    for (let i = 0; i < markers.length; i += 1) {
      const start = markers[i].end;
      const end = i + 1 < markers.length ? markers[i + 1].index : text.length;
      const content = text.slice(start, end).trim();
      const title = markers[i].title || `Step ${i + 1}`;
      if (content) {
        steps.push({ title, content });
      } else if (markers[i].title) {
        steps.push({ title, content: "" });
      }
    }

    if (steps.length >= 2) {
      const title = extractLessonTitle(preamble);
      // Fold any intro prose that sits before the first marker into step 1 so
      // no part of the generated lesson is dropped.
      const introText = title
        ? preamble.replace(/^[ \t]*#{1,3}[ \t]+[^\n]*$/m, "").trim()
        : preamble;
      if (introText) {
        steps[0] = {
          ...steps[0],
          content: `${introText}\n\n${steps[0].content}`.trim(),
        };
      }
      return { title, steps };
    }
  }

  // No usable markers — fall back to heading-based segmentation so a full
  // single-shot answer still arrives as progressive steps, never in one block.
  return parseHeadingLesson(text);
}

/**
 * Repairs the most common model JSON defect: literal (unescaped) newlines and
 * tabs inside string values, which make `JSON.parse` throw.
 */
function repairJsonNewlines(text: string): string {
  let out = "";
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
      } else if (ch === "\\") {
        out += ch;
        escaped = true;
      } else if (ch === '"') {
        out += ch;
        inString = false;
      } else if (ch === "\n") {
        out += "\\n";
      } else if (ch === "\r") {
        // drop
      } else if (ch === "\t") {
        out += "\\t";
      } else {
        out += ch;
      }
    } else if (ch === '"') {
      inString = true;
      out += ch;
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * Some models double-escape JSON newlines, so a step body arrives as a SINGLE
 * physical line containing literal "\n" runs. Restore real line breaks when no
 * genuine newline is present, so fenced code and Mermaid diagrams render instead
 * of showing "\n" as visible text. LaTeX (e.g. \nabla) inside a normal
 * multi-line body is left untouched because the guard then short-circuits.
 */
function normalizeEscapedNewlines(text: string): string {
  if (text.includes("\n") || !text.includes("\\n")) return text;
  return text
    .replace(/\\r\\n/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\\t/g, "\t");
}

/** Best-effort JSON extraction from raw model text (fenced, sliced, repaired). */
function coerceLessonJson(raw: string): unknown | null {
  const trimmed = raw.trim();
  const candidates: string[] = [trimmed];

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) candidates.push(fenced[1].trim());

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start !== -1 && end > start) {
    const sliced = trimmed.slice(start, end + 1);
    candidates.push(sliced, repairJsonNewlines(sliced));
  }

  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      return JSON.parse(candidate) as unknown;
    } catch {
      // try the next candidate
    }
  }
  return null;
}

/** Validates an unknown value into a Lesson, or null when it lacks 2+ steps. */
function asLesson(value: unknown): Lesson | null {
  if (!value || typeof value !== "object") return null;
  const obj = value as Record<string, unknown>;
  if (!Array.isArray(obj.steps)) return null;

  const steps: LessonStep[] = [];
  for (const entry of obj.steps) {
    if (!entry || typeof entry !== "object") continue;
    const step = entry as Record<string, unknown>;
    const content =
      typeof step.content === "string"
        ? normalizeEscapedNewlines(step.content).trim()
        : "";
    if (!content) continue;
    const title =
      typeof step.title === "string" && step.title.trim()
        ? step.title.trim()
        : `Step ${steps.length + 1}`;
    steps.push({ title, content });
  }
  if (steps.length < 2) return null;

  const title =
    typeof obj.title === "string" && obj.title.trim()
      ? obj.title.trim()
      : undefined;
  return { title, steps };
}

/**
 * Turns a full lesson response into a Lesson. Prefers an explicit structured
 * JSON payload with a `steps` array; if the model ignored that contract it
 * falls back to marker/heading segmentation. Returns null only when nothing
 * usable can be recovered.
 */
export function parseLessonPayload(raw: string): Lesson | null {
  const coerced = coerceLessonJson(raw);
  if (coerced !== null) {
    const lesson = asLesson(coerced);
    if (lesson) return lesson;
  }
  return parseLesson(raw) ?? null;
}

/** Serializes a lesson back to Markdown (for history replay + note generation). */
export function lessonToMarkdown(lesson: Lesson): string {
  const blocks: string[] = [];
  if (lesson.title) blocks.push(`# ${lesson.title}`);
  lesson.steps.forEach((step, index) => {
    blocks.push(
      `## ${step.title || `Step ${index + 1}`}\n\n${step.content}`
    );
  });
  return blocks.join("\n\n").trim();
}
