import type { TutorSessionState } from "../types";

export function buildEvaluationPrompt(
  state: TutorSessionState,
  userMessage: string
): string {
  const priorTurns =
    state.learnerTurns.length > 0
      ? state.learnerTurns
          .map((t) => `Turn ${t.turn}: "${t.text}" (${t.correctness})`)
          .join("\n")
      : "None yet";

  return `Assess the learner's latest submission on the Binary Search practice problem:
Array: [3, 8, 12, 17, 23, 31, 38, 42, 56], Target: 31.

Current State:
- Upcoming Turn: ${state.turnCount + 1} of ${state.maxTurns}
- Hints already given: ${state.hintCount} of ${state.maxHints}
- Clarifications already used: ${state.clarificationCount} of ${state.maxClarifications}
- Prior hints: ${state.hintsGiven.join(" | ") || "None"}
- Prior turns:
${priorTurns}

Evaluate against the 5 required trace elements:
1) Initial low=0, high=8
2) Mid indices & values: mid=4 (23), mid=6 (38), mid=5 (31)
3) Boundary updates: low=5 after iter 1, high=5 after iter 2
4) Final index: 5
5) Middle elements inspected: 3

<learner_message>
${userMessage}
</learner_message>

Decide correctness ("correct" | "partial" | "incorrect") and identify any specific misconception.`;
}
