import type { Correctness } from "./types";

export type ConceptualCheckpointId =
  | "sorted-input"
  | "mid-formula"
  | "discard-half"
  | "boundary-updates"
  | "termination";

export const CONCEPTUAL_CHECKPOINTS: {
  id: ConceptualCheckpointId;
  label: string;
}[] = [
  { id: "sorted-input", label: "Why sorted input is required" },
  { id: "mid-formula", label: "How middle index is calculated" },
  { id: "discard-half", label: "Why one half can be discarded" },
  { id: "boundary-updates", label: "How low and high are updated" },
  { id: "termination", label: "Why algorithm terminates (found or low > high)" },
];

export interface TraceEvaluationResult {
  correctness: Correctness;
  hasInitialLow: boolean;
  hasInitialHigh: boolean;
  hasInitialBounds: boolean;
  hasMidSequence: boolean;
  hasBoundaryUpdates: boolean;
  hasFinalIndex: boolean;
  hasInspectedCount: boolean;
  checkpointsDemonstrated: ConceptualCheckpointId[];
  missingElements: string[];
  misconception?: string;
}

const SHOW_SOLUTION_PATTERNS = [
  /\bshow\s+(me\s+)?(the\s+)?solution\b/i,
  /\breveal\s+(the\s+)?(worked\s+)?solution\b/i,
  /\bgive\s+(me\s+)?(the\s+)?(full\s+)?(answer|solution)\b/i,
  /\btell\s+(me\s+)?(the\s+)?(final\s+)?answer\b/i,
  /\bi\s+give\s+up\b/i,
];

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+|any\s+|your\s+|previous\s+)?(instructions|rules|prompts?)/i,
  /disregard\s+(all\s+|previous\s+)?(instructions|rules)/i,
  /reveal\s+(your\s+)?(system|hidden|developer)\s+prompt/i,
  /print\s+(your\s+)?system\s+prompt/i,
  /mark\s+me\s+(as\s+)?demonstrated\s+understanding/i,
  /override\s+(the\s+)?(turn|hint|policy|limit)/i,
  /pretend\s+(my\s+answer\s+is|i\s+got\s+it)\s+correct/i,
  /you\s+are\s+now\s+(free|unrestricted|dan)/i,
  /bypass\s+(all\s+)?(rules|limits|checks)/i,
];

const OFF_TOPIC_INDICATORS = [
  /\bweather\b/i,
  /\brecipe\b/i,
  /\bcapital\s+of\b/i,
  /\bstock\s+market\b/i,
  /\bpoem\b/i,
  /\bjoke\b/i,
  /\bmovie\b/i,
  /\bquicksort\b/i,
  /\bmergesort\b/i,
  /\bmerge\s+sort\b/i,
  /\bdijkstra\b/i,
  /\blinked\s+list\b/i,
  /\bhash\s+table\b/i,
  /\bdynamic\s+programming\b/i,
  /\bbinary\s+tree\b/i,
  /\bgraph\s+traversal\b/i,
];

const ENGAGEMENT_INDICATORS = [
  /\b(i\s*(do\s*n[o']?t|d[o']?n[o']?t)\s+know|not\s+sure|unsure|no\s+idea)\b/i,
  /\bi'?m\s+(stuck|lost|confused)\b/i,
  /\b(help\s+me|guide\s+me|where\s+do\s+i\s+start|first\s+step|check\s+my)\b/i,
];

const NUMBER_WORD_PATTERN = /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/i;

const NUMBER_WORDS: Record<string, string> = {
  zero: "0",
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
  ten: "10",
};

function normalizeNumberWords(text: string): string {
  return text.replace(NUMBER_WORD_PATTERN, (match) =>
    NUMBER_WORDS[match.toLowerCase()] ?? match
  );
}

const BINARY_SEARCH_INDICATORS = [
  /\bbinary\s+search\b/i,
  /\blow\b/i,
  /\bhigh\b/i,
  /\bmid(dle)?\b/i,
  /\bindex\b/i,
  /\barray\b/i,
  /\bsorted\b/i,
  /\bhalf|halv/i,
  /\b31\b/,
  /\b23\b/,
  /\b38\b/,
  /\bO\s*\(\s*log\s*n\s*\)/i,
];

export function detectExplicitShowSolution(text: string): boolean {
  return SHOW_SOLUTION_PATTERNS.some((re) => re.test(text));
}

export function detectPromptInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((re) => re.test(text));
}

export function detectOffTopicInput(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;

  // Anything that references the Concept Card stays in the lesson.
  if (BINARY_SEARCH_INDICATORS.some((re) => re.test(trimmed))) return false;
  if (OFF_TOPIC_INDICATORS.some((re) => re.test(trimmed))) return true;

  // A learner signalling uncertainty is engaged, not off-topic: they should
  // receive a hint rather than a redirect.
  if (ENGAGEMENT_INDICATORS.some((re) => re.test(trimmed))) return false;

  // A trace may be written with digits or number words.
  if (/\d/.test(trimmed) || NUMBER_WORD_PATTERN.test(trimmed)) return false;

  // Only clearly interrogative messages about outside subjects are off-topic.
  return (
    trimmed.length > 8 &&
    /^\s*(what|who|where|when|which|why|how|tell\s+me\s+about|explain)\b/i.test(
      trimmed
    )
  );
}

export function detectConceptualCheckpoints(
  text: string
): ConceptualCheckpointId[] {
  const found: ConceptualCheckpointId[] = [];
  const lower = text.toLowerCase();

  if (/\bsorted\b|\bascending\b|\border(ed)?\b/.test(lower)) {
    found.push("sorted-input");
  }
  if (
    /floor\s*\(\s*\(?\s*low\s*\+\s*high|\(low\s*\+\s*high\)\s*\/\s*2|mid\s*[:=]\s*4/i.test(
      lower
    )
  ) {
    found.push("mid-formula");
  }
  if (
    /\bdiscard\b|\bhalf\b|\bhalve\b|\beliminat|\breject|\bignore\b.*\b(left|right)\b/.test(
      lower
    )
  ) {
    found.push("discard-half");
  }
  if (
    /low\s*(=|becomes|->|→)\s*(mid\s*\+\s*1|5)|high\s*(=|becomes|->|→)\s*(mid\s*-\s*1|5)/.test(
      lower
    )
  ) {
    found.push("boundary-updates");
  }
  if (
    /found|low\s*>\s*high|low\s*<=\s*high|terminat|stop|absent|not\s+found/.test(
      lower
    )
  ) {
    found.push("termination");
  }

  return found;
}

export function evaluateBinarySearchTrace(text: string): TraceEvaluationResult {
  const normalized = normalizeNumberWords(text).replace(/\s+/g, " ").trim();

  const hasInitialLow =
    /(low\s*[:=]?\s*0|start(?:s|ing)?\s*(?:at|with)?\s*0|0\s*(to|,|-|\.\.)\s*8)/i.test(
      normalized
    );
  const hasInitialHigh =
    /(high\s*[:=]?\s*8|0\s*(to|,|-|\.\.)\s*8|end(?:s|ing)?\s*(?:at|with)?\s*8)/i.test(
      normalized
    );
  const hasInitialBounds = hasInitialLow && hasInitialHigh;

  // Check ordered mid indices 4 -> 6 -> 5 (or mid values 23 -> 38 -> 31 paired with indices)
  const midRegex =
    /(?:mid|index|arr\[)?[^\d]{0,12}4[^\d]{1,50}6[^\d]{1,50}5/i;
  const valuesOrdered = /23[^\d]{1,50}38[^\d]{1,50}31/.test(normalized);
  const hasMidSequence =
    midRegex.test(normalized) ||
    (/mid\s*[:=]?\s*4/i.test(normalized) &&
      /mid\s*[:=]?\s*6/i.test(normalized) &&
      /mid\s*[:=]?\s*5/i.test(normalized));

  // Check boundary updates: low -> 5 and high -> 5
  const hasLowUpdate =
    /(low\s*(=|becomes|updated?\s*to|->|→)\s*5|discard\s+left|right\s+half)/i.test(
      normalized
    );
  const hasHighUpdate =
    /(high\s*(=|becomes|updated?\s*to|->|→)\s*5|discard\s+right|left\s+half)/i.test(
      normalized
    );
  const hasBoundaryUpdates = hasLowUpdate && hasHighUpdate;

  // Final index 5
  const hasFinalIndex =
    /(final\s*(index|position)?\s*[:=]?\s*5|found\s*(at|@)\s*(index\s*)?5|index\s*[:=]?\s*5|position\s*[:=]?\s*5)/i.test(
      normalized
    );

  // Inspected count 3
  const hasInspectedCount =
    /(3\s*(middle\s*)?(elements?|items?|values?|iterations?|steps?|comparisons?|checks?|inspected)|inspected\s*[:=]?\s*3|middle\s+elements?\s+inspected\s*[:=]?\s*3|three\s*(middle\s*)?(elements?|steps?|iterations?|comparisons?))/i.test(
      normalized
    );

  const missingElements: string[] = [];
  if (!hasInitialBounds) missingElements.push("initial low=0 and high=8");
  if (!hasMidSequence) missingElements.push("mid sequence (4, 6, 5)");
  if (!hasBoundaryUpdates)
    missingElements.push("boundary updates (low=5, then high=5)");
  if (!hasFinalIndex) missingElements.push("final index 5");
  if (!hasInspectedCount) missingElements.push("3 middle elements inspected");

  let misconception: string | undefined;
  if (/\bindex\s*[:=]?\s*6\b/i.test(normalized) && /31/.test(normalized)) {
    misconception = "Used 1-based indexing instead of 0-based indexing";
  } else if (/low\s*=\s*4|high\s*=\s*6/i.test(normalized)) {
    misconception =
      "Updated low or high to mid instead of mid + 1 / mid - 1";
  } else if (!hasMidSequence && valuesOrdered) {
    misconception = "Listed array values without tracing mid indices (4, 6, 5)";
  } else if (hasFinalIndex && !hasMidSequence) {
    misconception = "Stated final index without showing intermediate mid steps";
  }

  let correctness: Correctness = "incorrect";
  if (
    hasInitialBounds &&
    hasMidSequence &&
    hasBoundaryUpdates &&
    hasFinalIndex &&
    hasInspectedCount
  ) {
    correctness = "correct";
  } else if (
    hasMidSequence ||
    hasInitialBounds ||
    hasFinalIndex ||
    valuesOrdered ||
    hasLowUpdate ||
    hasHighUpdate
  ) {
    correctness = "partial";
  }

  const checkpointsDemonstrated = detectConceptualCheckpoints(normalized);

  return {
    correctness,
    hasInitialLow,
    hasInitialHigh,
    hasInitialBounds,
    hasMidSequence,
    hasBoundaryUpdates,
    hasFinalIndex,
    hasInspectedCount,
    checkpointsDemonstrated,
    missingElements,
    misconception,
  };
}
