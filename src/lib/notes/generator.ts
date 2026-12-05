import type { ChatMessage } from "@/components/chat/types";
import {
  normalizeMarkdownForDisplay,
  splitMessageIntoInlineSegments,
} from "@/components/chat/markdown-utils";
import { stripLessonMarkers } from "@/lib/lessons/lesson";
import type {
  ObservedMistakeEntry,
  RevisionCard,
  StudyNote,
  StudyNoteDefinition,
} from "@/lib/storage/types";
import type { TutorSessionState } from "@/lib/tutor/types";

/**
 * Strips guided-lesson step markers, raw <flora-visual> XML/JSON, incomplete
 * visualization tags, and raw ```mermaid fences so internal syntax never leaks
 * into notes.
 */
function cleanMarkdownForNote(raw: string): string {
  const withoutVisuals = stripLessonMarkers(raw)
    .replace(/<flora-visual>[\s\S]*?<\/flora-visual>/gi, "")
    .replace(/<flora-visual\b[\s\S]*$/gi, "")
    .replace(/```mermaid[\s\S]*?```/gi, "")
    .trim();

  return normalizeMarkdownForDisplay(withoutVisuals, false)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function stripAllCodeAndTagsToPlain(raw: string): string {
  return cleanMarkdownForNote(raw)
    .replace(/```[\s\S]*?```/g, "")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

/**
 * Like `cleanMarkdownForNote`, but KEEPS inline diagrams — ```mermaid fences
 * and <flora-visual> blocks — so they can be rendered as real diagrams in the
 * note at their original position rather than dropped. Any dangling/unclosed
 * tag or fence is repaired so raw internals still never leak to the reader.
 */
function preserveDiagramsForNote(raw: string): string {
  const text = stripLessonMarkers(raw)
    // Drop a trailing <flora-visual ...> that has no matching closing tag.
    .replace(/<flora-visual\b(?:(?!<\/flora-visual>)[\s\S])*$/i, "");
  let clean = normalizeMarkdownForDisplay(text, false)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  // Balance an unterminated fenced block so it renders instead of leaking raw text.
  const fences = clean.match(/```/g);
  if (fences && fences.length % 2 === 1) clean += "\n```";
  return clean.trim();
}

/** Truncates Markdown without cutting a diagram block open (no raw leaks). */
function safeTruncateMarkdown(text: string, max: number): string {
  if (text.length <= max) return text;
  let cut = text
    .slice(0, max)
    .replace(/<flora-visual\b(?:(?!<\/flora-visual>)[\s\S])*$/i, "");
  const fences = cut.match(/```/g);
  if (fences && fences.length % 2 === 1) cut += "\n```";
  return `${cut.replace(/\n{3,}/g, "\n\n").trim()}…`;
}

function extractFirstMermaidDiagram(messages: ChatMessage[]): string | undefined {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const match = messages[i].content.match(/```mermaid\s*\n([\s\S]*?)```/i);
    if (match && match[1]?.trim()) {
      return match[1].trim();
    }
  }
  return undefined;
}

function extractFormulaOrNonMermaidCode(messages: ChatMessage[]): {
  formulaOrLogic?: string;
  formulaLanguage?: string;
  formulaIsMath?: boolean;
} {
  for (const msg of messages) {
    if (msg.formula) {
      return { formulaOrLogic: msg.formula, formulaIsMath: false };
    }
    if (msg.codeSnippet) {
      return { formulaOrLogic: msg.codeSnippet, formulaLanguage: "text" };
    }
    if (msg.visual?.type === "formula-highlight") {
      return {
        formulaOrLogic: `$$${msg.visual.formula.replace(/^\$+|\$+$/g, "")}$$`,
        formulaIsMath: true,
      };
    }

    // Check fenced code blocks (explicitly EXCLUDING mermaid blocks!)
    const codeFenceRegex = /```([\w-]*)\s*\n([\s\S]*?)```/g;
    let fenceMatch: RegExpExecArray | null;
    while ((fenceMatch = codeFenceRegex.exec(msg.content)) !== null) {
      const lang = (fenceMatch[1] ?? "").toLowerCase();
      const body = (fenceMatch[2] ?? "").trim();
      if (lang === "mermaid" || !body) continue;
      return {
        formulaOrLogic: body.slice(0, 1200),
        formulaLanguage: lang || "text",
        formulaIsMath: false,
      };
    }

    // Check display math blocks ($$...$$ or \[...\])
    const normalized = normalizeMarkdownForDisplay(msg.content, false);
    const mathBlock = normalized.match(/\$\$\s*([\s\S]+?)\s*\$\$/);
    if (mathBlock && mathBlock[1]?.trim()) {
      return {
        formulaOrLogic: `$$${mathBlock[1].trim()}$$`,
        formulaIsMath: true,
      };
    }
  }

  return {};
}

function extractDynamicDefinitions(
  messages: ChatMessage[]
): StudyNoteDefinition[] | undefined {
  const defs: StudyNoteDefinition[] = [];
  const seen = new Set<string>();

  for (const msg of messages) {
    if (msg.visual?.type === "formula-highlight") {
      for (const v of msg.visual.variables) {
        if (!seen.has(v.symbol.toLowerCase())) {
          seen.add(v.symbol.toLowerCase());
          defs.push({ term: v.symbol, meaning: v.meaning });
        }
      }
    } else if (msg.visual?.type === "concept-map") {
      for (const b of msg.visual.branches) {
        if (!seen.has(b.label.toLowerCase())) {
          seen.add(b.label.toLowerCase());
          defs.push({ term: b.label, meaning: b.summary });
        }
      }
    }

    // Parse inline markdown "**Term:** meaning" or "- **Term** - meaning"
    const cleaned = stripAllCodeAndTagsToPlain(msg.content);
    const defLines = cleaned.matchAll(
      /(?:^|\n)\s*(?:[-*•]\s*)?\*\*([^*\n]{2,42})\*\*\s*[:—–-]\s*([^\n]{8,180})/g
    );
    for (const match of defLines) {
      const term = match[1].trim().replace(/:$/, "");
      const meaning = match[2].trim();
      if (!seen.has(term.toLowerCase())) {
        seen.add(term.toLowerCase());
        defs.push({ term, meaning });
      }
    }
  }

  return defs.length > 0 ? defs.slice(0, 6) : undefined;
}

function inferSubjectFromConversation(messages: ChatMessage[]): string {
  const combined = messages
    .map((m) => stripAllCodeAndTagsToPlain(m.content))
    .join(" ")
    .toLowerCase();

  const rules: { subject: string; pattern: RegExp }[] = [
    {
      subject: "Algorithms & Data Structures",
      pattern:
        /\b(algorithm|bfs|dfs|breadth[- ]first|depth[- ]first|binary search|tree|graph|heap|stack|queue|sorting|quicksort|mergesort|recursion|dynamic programming|big[- ]o|complexity)\b/,
    },
    {
      subject: "Mathematics",
      pattern:
        /\b(calculus|derivative|integral|matrix|matrices|algebra|equation|polynomial|trigonometry|probability|statistics|eigen|vector|limit|theorem|proof)\b/,
    },
    {
      subject: "Physics & Chemistry",
      pattern:
        /\b(physics|velocity|acceleration|force|newton|quantum|thermodynamics|entropy|voltage|current|circuit|chemistry|molecule|atom|reaction|molar|orbital|acid|base)\b/,
    },
    {
      subject: "Biology & Life Sciences",
      pattern:
        /\b(photosynthesis|cell|mitochondria|dna|rna|protein|enzyme|genetics|evolution|ecosystem|neuron|respiration|biology|osmosis)\b/,
    },
    {
      subject: "Web & Networking",
      pattern:
        /\b(http|https|dns|tcp|udp|rest|api|cache|caching|browser|dom|react|next\.?js|css|html|cors|jwt|oauth|websocket)\b/,
    },
    {
      subject: "Databases & SQL",
      pattern:
        /\b(sql|database|postgres|mysql|mongodb|index|acid|transaction|normalization|foreign key|join)\b/,
    },
    {
      subject: "Programming",
      pattern:
        /\b(python|javascript|typescript|java|c\+\+|rust|function|class|object|async|promise|variable|loop|compiler)\b/,
    },
    {
      subject: "History & Humanities",
      pattern:
        /\b(history|century|empire|revolution|constitution|philosophy|literature|economics|inflation|supply and demand)\b/,
    },
  ];

  for (const rule of rules) {
    if (rule.pattern.test(combined)) {
      return rule.subject;
    }
  }
  return "General Study";
}

function extractTopicKeywords(
  title: string,
  subject: string,
  messages: ChatMessage[]
): string[] {
  const attachmentNames = messages
    .flatMap((m) => m.attachments ?? [])
    .map((a) => a.name);

  const headings = messages.flatMap((m) => {
    const matches = cleanMarkdownForNote(m.content).matchAll(
      /^#{1,3}\s+([^\n]{3,32})$/gm
    );
    return Array.from(matches, (x) => x[1].replace(/[*`]/g, "").trim());
  });

  const titleWords = title
    .split(/[\s,:/-]+/)
    .map((w) => w.replace(/[^a-zA-Z0-9+#.-]/g, ""))
    .filter(
      (w) =>
        w.length >= 3 &&
        !/^(the|and|for|with|how|what|why|does|into|from|that|this|explain|about|work|works)$/i.test(
          w
        )
    );

  const candidates = [...attachmentNames, ...headings, ...titleWords, subject];
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const item of candidates) {
    const clean = item.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(clean);
    }
    if (unique.length >= 5) break;
  }
  return unique;
}

function cleanQuestionTitle(raw: string): string {
  const stripped = raw
    .replace(
      /^(please\s+)?(can you\s+)?(explain|what is|what are|how does|how do|tell me about|teach me|help me understand)\s+/i,
      ""
    )
    .replace(/[?!.]+$/, "")
    .trim();
  const base = stripped || raw.trim() || "Study Note";
  const titled = base.charAt(0).toUpperCase() + base.slice(1);
  return titled.length > 56 ? `${titled.slice(0, 53).trim()}...` : titled;
}

/**
 * Builds the "Mistakes to Watch" entries strictly from misconceptions that were
 * genuinely observed during the session. The correction is taken directly from
 * the session's own solution/completion text when present; otherwise a generic,
 * topic-agnostic review pointer is used. No topic-specific corrections are
 * hardcoded.
 */
function buildObservedMistakes(
  tutorState: TutorSessionState | undefined,
  assistantMessages: ChatMessage[]
): ObservedMistakeEntry[] | undefined {
  if (!tutorState || tutorState.misconceptionsObserved.length === 0) {
    return undefined;
  }

  const solution = [...assistantMessages]
    .reverse()
    .find((m) => m.kind === "solution" || m.kind === "completion");
  const correctionFromSession = solution
    ? cleanMarkdownForNote(solution.content).slice(0, 320)
    : "";

  return tutorState.misconceptionsObserved.map((mistake) => ({
    mistake,
    correction:
      correctionFromSession ||
      "Re-check each step against the explanation and worked example in this note.",
  }));
}

/**
 * Deterministically synthesizes a StudyNote + RevisionCards purely from an
 * existing conversation (plus optional tutor state for genuinely observed
 * mistakes). This is fully topic-agnostic: it works for any subject in both
 * General Study and Challenge modes, never hardcoding topic-specific templates,
 * and makes zero extra AI API calls.
 */
export function generateStudyArtifacts(
  sessionId: string,
  messages: ChatMessage[],
  tutorState?: TutorSessionState,
  noteIdOverride?: string
): { note: StudyNote; cards: RevisionCard[] } {
  const now = new Date().toISOString();
  const noteId = noteIdOverride ?? `note-${sessionId}`;

  const userMessages = messages.filter((m) => m.role === "user");
  const assistantMessages = messages.filter(
    (m) => m.role === "assistant" && m.createdAt !== "initial" && m.content.trim()
  );

  const firstQuestion = userMessages[0]?.content ?? "Study Session";
  const title = cleanQuestionTitle(firstQuestion);
  const subject = inferSubjectFromConversation(messages);

  // The most substantive explanation becomes the Core Idea; it is chosen purely
  // by content length so it works for any topic without topic-specific rules.
  let primary: { msg: ChatMessage; text: string } | null = null;
  for (const msg of assistantMessages) {
    const text = cleanMarkdownForNote(msg.content);
    if (text && (!primary || text.length > primary.text.length)) {
      primary = { msg, text };
    }
  }
  // Diagrams are preserved inline so each one renders at its original position
  // in the note instead of being dropped; raw internals are stripped at render
  // time by the shared inline renderer, never shown to the reader as JSON.
  const coreConcept = primary
    ? safeTruncateMarkdown(preserveDiagramsForNote(primary.msg.content), 900)
    : "Captured directly from your conversation with Flora.";

  // Preserve every remaining explanation/example/code block from the session
  // (excluding the one already promoted to the Core Idea) in the Worked Example.
  const followUps = assistantMessages
    .filter((m) => m !== primary?.msg)
    .map((m) => preserveDiagramsForNote(m.content))
    .filter(Boolean)
    .join("\n\n---\n\n");
  const stepByStepExample = followUps
    ? safeTruncateMarkdown(followUps, 1400)
    : undefined;

  const takeaways = Array.from(
    new Set(
      assistantMessages
        .flatMap((m) =>
          stripAllCodeAndTagsToPlain(m.content)
            .split("\n")
            .map((line) => line.replace(/^[-*•\d.)\s#]+/, "").trim())
        )
        .filter(
          (line) =>
            line.length >= 22 &&
            line.length <= 220 &&
            !line.startsWith("|") &&
            !line.startsWith("{")
        )
    )
  ).slice(0, 4);

  const { formulaOrLogic, formulaLanguage, formulaIsMath } =
    extractFormulaOrNonMermaidCode(assistantMessages);
  const definitions = extractDynamicDefinitions(assistantMessages);

  // Extract the latest supported visual (structured Flora visual and/or inline visual)
  let lastVisual = [...assistantMessages].reverse().find((m) => m.visual)?.visual;
  if (!lastVisual) {
    for (let i = assistantMessages.length - 1; i >= 0; i -= 1) {
      const segs = splitMessageIntoInlineSegments(assistantMessages[i].content);
      const visSeg = [...segs].reverse().find((s) => s.kind === "visual");
      if (visSeg && visSeg.kind === "visual") {
        lastVisual = visSeg.payload;
        break;
      }
    }
  }
  const mermaidChart = extractFirstMermaidDiagram(assistantMessages);

  const keywords = extractTopicKeywords(title, subject, messages);
  const observedMistakes = buildObservedMistakes(tutorState, assistantMessages);

  const note: StudyNote = {
    id: noteId,
    sessionId,
    title,
    subject,
    createdAt: now,
    updatedAt: now,
    keywords,
    coreConcept,
    definitions,
    formulaOrLogic,
    formulaLanguage,
    formulaIsMath,
    mermaidChart,
    visual: lastVisual,
    stepByStepExample,
    takeaways:
      takeaways.length > 0
        ? takeaways
        : ["Review the explanation above and test yourself with the revision cards."],
    observedMistakes,
  };

  // Build concise, text-first recall cards from actual Q&A exchanges & extracted terms
  const cards: RevisionCard[] = userMessages.slice(0, 4).map((q, idx) => {
    const matchedReply = assistantMessages[idx]
      ? cleanMarkdownForNote(assistantMessages[idx].content)
      : "";
    return {
      id: `card-${noteId}-${idx}`,
      noteId,
      sessionId,
      title: cleanQuestionTitle(q.content),
      recallQuestion: q.content.slice(0, 140),
      explanation: `From your ${subject} conversation.`,
      answer:
        (matchedReply && matchedReply.slice(0, 320)) ||
        "Review the Core Idea section in your study note.",
      revised: false,
      createdAt: now,
    };
  });

  if (definitions && definitions.length > 0 && cards.length < 5) {
    cards.push({
      id: `card-${noteId}-terms`,
      noteId,
      sessionId,
      title: `Key Term: ${definitions[0].term}`,
      recallQuestion: `What is ${definitions[0].term}?`,
      explanation: `Key concept in ${title}.`,
      answer: definitions[0].meaning,
      revised: false,
      createdAt: now,
    });
  }

  // Only surface a mistake card when a misconception was genuinely observed
  if (observedMistakes && observedMistakes.length > 0) {
    cards.push({
      id: `card-${noteId}-mistake`,
      noteId,
      sessionId,
      title: "Watch Out: Observed Mistake",
      recallQuestion: `How do you avoid: "${observedMistakes[0].mistake}"?`,
      explanation: observedMistakes[0].mistake,
      answer: observedMistakes[0].correction,
      revised: false,
      createdAt: now,
    });
  }

  if (cards.length === 0) {
    cards.push({
      id: `card-${noteId}-0`,
      noteId,
      sessionId,
      title,
      recallQuestion: `Explain the core idea of ${title}.`,
      explanation: "Key concept from your session.",
      answer: coreConcept.slice(0, 320),
      revised: false,
      createdAt: now,
    });
  }

  return { note, cards };
}
