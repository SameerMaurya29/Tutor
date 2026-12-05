import type { TutorSessionState } from "../types";

export function buildHintPrompt(
  nextHintLevel: 1 | 2,
  state: TutorSessionState,
  misconception?: string
): string {
  const hintFocus =
    nextHintLevel === 1
      ? "Hint 1 (15–30 words): Guide the learner to set initial low=0, high=8, compute the first mid = floor((0+8)/2), and compare arr[mid] with target 31. Do NOT reveal the final index or full trace."
      : "Hint 2 (15–30 words): Acknowledge the first comparison (arr[4]=23 < 31) and help the learner narrow the remaining search range (updating low or high) without directly revealing mid=6, mid=5, or final index 5.";

  return `Generate a concise progressive hint.
${hintFocus}
Observed misconception to address gently: ${misconception ?? "Incomplete or incorrect trace"}.
Do NOT repeat earlier hints: ${state.hintsGiven.join(" | ") || "None"}.
Return type "hint" with hintLevel ${nextHintLevel}.`;
}
