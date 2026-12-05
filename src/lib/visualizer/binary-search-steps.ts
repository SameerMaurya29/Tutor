export type BinarySearchAction = "found" | "move-left" | "move-right" | "not-found";

export interface BinarySearchStep {
  iteration: number;
  low: number;
  high: number;
  mid: number;
  value: number;
  target: number;
  action: BinarySearchAction;
  nextLow: number;
  nextHigh: number;
  comparisonText: string;
  whyExplanation: string;
}

export const PRACTICE_ARRAY = [3, 8, 12, 17, 23, 31, 38, 42, 56] as const;
export const PRACTICE_TARGET = 31 as const;

export const PRACTICE_BINARY_SEARCH_STEPS: BinarySearchStep[] = [
  {
    iteration: 1,
    low: 0,
    high: 8,
    mid: 4,
    value: 23,
    target: 31,
    action: "move-right",
    nextLow: 5,
    nextHigh: 8,
    comparisonText: "arr[4] = 23 < 31",
    whyExplanation:
      "Because 23 is smaller than 31 and the array is sorted in ascending order, every value at indices 0 through 4 is too small. Discard the left half and set low = mid + 1 = 5.",
  },
  {
    iteration: 2,
    low: 5,
    high: 8,
    mid: 6,
    value: 38,
    target: 31,
    action: "move-left",
    nextLow: 5,
    nextHigh: 5,
    comparisonText: "arr[6] = 38 > 31",
    whyExplanation:
      "Because 38 is greater than 31, every value at indices 6 through 8 is too large. Discard the right half and set high = mid - 1 = 5.",
  },
  {
    iteration: 3,
    low: 5,
    high: 5,
    mid: 5,
    value: 31,
    target: 31,
    action: "found",
    nextLow: 5,
    nextHigh: 5,
    comparisonText: "arr[5] = 31 == 31",
    whyExplanation:
      "arr[5] equals the target 31. The search succeeds at index 5 after inspecting 3 middle elements (indices 4, 6, and 5).",
  },
];

// Separate exploratory teaching example so practice trace [4, 6, 5] is never leaked during active assessment
export const DEMO_ARRAY = [4, 9, 14, 19, 25, 33, 40] as const;
export const DEMO_TARGET = 25 as const;

export function generateBinarySearchTrace(
  arr: readonly number[],
  target: number
): BinarySearchStep[] {
  const steps: BinarySearchStep[] = [];
  let low = 0;
  let high = arr.length - 1;
  let iteration = 1;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const value = arr[mid];

    if (value === target) {
      steps.push({
        iteration,
        low,
        high,
        mid,
        value,
        target,
        action: "found",
        nextLow: mid,
        nextHigh: mid,
        comparisonText: `arr[${mid}] = ${value} == ${target}`,
        whyExplanation: `arr[${mid}] matches target ${target}. Search stops at index ${mid} after ${iteration} middle comparison${iteration === 1 ? "" : "s"}.`,
      });
      break;
    }

    if (value < target) {
      const nextLow = mid + 1;
      const exhausted = nextLow > high;
      steps.push({
        iteration,
        low,
        high,
        mid,
        value,
        target,
        action: exhausted ? "not-found" : "move-right",
        nextLow,
        nextHigh: high,
        comparisonText: `arr[${mid}] = ${value} < ${target}`,
        whyExplanation: exhausted
          ? `${value} is less than ${target}, so low becomes ${nextLow} > high (${high}). The search range is empty—target ${target} is absent.`
          : `Since ${value} < ${target}, discard indices ${low}..${mid} and move low = mid + 1 = ${nextLow}.`,
      });
      low = nextLow;
    } else {
      const nextHigh = mid - 1;
      const exhausted = low > nextHigh;
      steps.push({
        iteration,
        low,
        high,
        mid,
        value,
        target,
        action: exhausted ? "not-found" : "move-left",
        nextLow: low,
        nextHigh,
        comparisonText: `arr[${mid}] = ${value} > ${target}`,
        whyExplanation: exhausted
          ? `${value} is greater than ${target}, so high becomes ${nextHigh} < low (${low}). The search range is empty—target ${target} is absent.`
          : `Since ${value} > ${target}, discard indices ${mid}..${high} and move high = mid - 1 = ${nextHigh}.`,
      });
      high = nextHigh;
    }

    iteration += 1;
  }

  return steps;
}

export type DynamicVisualPayload =
  | {
      type: "binary-search-trace";
      title?: string;
      array: number[];
      target: number;
      highlightStep?: number;
    }
  | {
      type: "process-flow";
      title: string;
      steps: { label: string; detail: string }[];
    }
  | {
      type: "comparison";
      title: string;
      leftTitle: string;
      rightTitle: string;
      rows: { aspect: string; left: string; right: string }[];
    }
  | {
      type: "formula-highlight";
      title: string;
      formula: string;
      variables: { symbol: string; meaning: string }[];
      note?: string;
    }
  | {
      type: "concept-map";
      title: string;
      center: string;
      branches: { label: string; summary: string }[];
    };
