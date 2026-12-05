import { DynamicVisualSchema } from "@/lib/tutor/schema";
import type { DynamicVisualPayload } from "@/lib/visualizer/binary-search-steps";

export type InlineMessageSegment =
  | { kind: "markdown"; content: string }
  | { kind: "visual"; payload: DynamicVisualPayload }
  | { kind: "visual-loading" }
  | { kind: "visual-fallback" };

function parseVisualJson(raw: string): DynamicVisualPayload | null {
  try {
    const trimmed = raw.trim();
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start === -1 || end <= start) return null;
    const parsed = JSON.parse(trimmed.slice(start, end + 1)) as unknown;
    const validated = DynamicVisualSchema.safeParse(parsed);
    return validated.success ? validated.data : null;
  } catch {
    return null;
  }
}

/**
 * Splits a streamed or complete assistant message into ordered inline segments
 * so <flora-visual> blocks render right where they appear in the explanation,
 * and incomplete tags during streaming never leak raw XML/JSON to the user.
 */
export function splitMessageIntoInlineSegments(
  rawText: string,
  isStreaming = false
): InlineMessageSegment[] {
  const segments: InlineMessageSegment[] = [];
  const regex = /<flora-visual>([\s\S]*?)<\/flora-visual>/gi;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(rawText)) !== null) {
    const before = rawText.slice(lastIndex, match.index);
    if (before.trim()) {
      segments.push({ kind: "markdown", content: before });
    }

    const payload = parseVisualJson(match[1]);
    if (payload) {
      segments.push({ kind: "visual", payload });
    } else {
      // A complete visual block that can't be parsed still occupies a position —
      // surface a clean fallback instead of silently dropping the diagram.
      segments.push({ kind: "visual-fallback" });
    }
    lastIndex = regex.lastIndex;
  }

  let tail = rawText.slice(lastIndex);

  // Strip any incomplete opening <flora-visual... tag while streaming
  const partialTagIndex = tail.search(/<flora-visual\b/i);
  if (partialTagIndex !== -1) {
    const beforePartial = tail.slice(0, partialTagIndex);
    if (beforePartial.trim()) {
      segments.push({ kind: "markdown", content: beforePartial });
    }
    if (isStreaming) {
      segments.push({ kind: "visual-loading" });
    }
    tail = "";
  }

  // Strip any incomplete trailing ```mermaid block while streaming so raw Mermaid never flashes
  if (isStreaming && tail) {
    const lastMermaidIdx = tail.toLowerCase().lastIndexOf("```mermaid");
    if (lastMermaidIdx !== -1) {
      const afterFence = tail.slice(lastMermaidIdx + 10);
      if (!/\n\s*```/.test(afterFence)) {
        const beforeMermaid = tail.slice(0, lastMermaidIdx);
        if (beforeMermaid.trim()) {
          segments.push({ kind: "markdown", content: beforeMermaid });
        }
        segments.push({ kind: "visual-loading" });
        tail = "";
      }
    }
  }

  if (tail.trim()) {
    segments.push({ kind: "markdown", content: tail });
  }

  return segments;
}

/**
 * Repairs a Mermaid diagram whose opening ``` fence was dropped by the model —
 * a bare "mermaid" label line directly followed by diagram syntax. Without this
 * the block renders as raw text; wrapping it in a fence makes it a real diagram.
 * The block is taken up to the next blank line (or the end of the content).
 */
function repairUnfencedMermaid(text: string): string {
  if (!/^[ \t]*mermaid[ \t]*$/im.test(text)) return text;

  const diagramStart =
    /^[ \t]{0,3}(graph|flowchart|sequenceDiagram|classDiagram|stateDiagram(?:-v2)?|erDiagram|journey|gantt|pie|gitGraph|mindmap|timeline|quadrantChart|block-beta)\b/;

  const lines = text.split("\n");
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    if (
      /^[ \t]*mermaid[ \t]*$/.test(lines[i]) &&
      i + 1 < lines.length &&
      diagramStart.test(lines[i + 1])
    ) {
      out.push("```mermaid");
      i += 1; // drop the bare "mermaid" label line
      while (i < lines.length && lines[i].trim() !== "") {
        out.push(lines[i]);
        i += 1;
      }
      out.push("```");
    } else {
      out.push(lines[i]);
      i += 1;
    }
  }
  return out.join("\n");
}

/**
 * Normalizes LaTeX delimiters (\(..\), \[..\]) and handles incomplete Markdown
 * fences/math blocks cleanly during live streaming without altering code blocks.
 */
export function normalizeMarkdownForDisplay(
  raw: string,
  isStreaming = false
): string {
  let text = raw.replace(/\r\n/g, "\n");

  // Some models double-escape JSON newlines, so a whole message can arrive as a
  // SINGLE physical line containing literal "\n" runs (e.g. "...shape:\n\n
  // ```mermaid\n graph TD..."). Restore the intended line breaks so paragraphs,
  // lists and fenced diagrams render instead of showing "\n" as visible text.
  // Guarded to text with no real newlines so LaTeX such as \nabla is untouched.
  if (!text.includes("\n") && text.includes("\\n")) {
    text = text
      .replace(/\\r\\n/g, "\n")
      .replace(/\\n/g, "\n")
      .replace(/\\t/g, "\t");
  }

  // Rescue a Mermaid block whose ``` fences the model forgot to write.
  text = repairUnfencedMermaid(text);

  // Split by fenced code blocks so we never mutate delimiters inside code snippets
  const parts = text.split(/(```[\s\S]*?```)/g);
  const normalizedParts = parts.map((part, idx) => {
    if (idx % 2 === 1 && part.startsWith("```")) {
      return part;
    }

    // Protect inline code spans `...`
    const inlineParts = part.split(/(`[^`\n]+`)/g);
    return inlineParts
      .map((seg, sIdx) => {
        if (sIdx % 2 === 1 && seg.startsWith("`")) {
          return seg;
        }
        // Convert \[ ... \] display math -> $$ ... $$
        let out = seg.replace(/\\\[([\s\S]*?)\\\]/g, (_m, inner) => {
          return `\n$$\n${String(inner).trim()}\n$$\n`;
        });
        // Convert \( ... \) inline math -> $ ... $
        out = out.replace(/\\\(([\s\S]*?)\\\)/g, (_m, inner) => {
          return `$${String(inner).trim()}$`;
        });
        return out;
      })
      .join("");
  });

  text = normalizedParts.join("");

  if (isStreaming) {
    // Close an unclosed fenced code block cleanly during streaming
    const fenceMatches = text.match(/```/g);
    if (fenceMatches && fenceMatches.length % 2 === 1) {
      text += "\n```";
    }
  }

  return text;
}
