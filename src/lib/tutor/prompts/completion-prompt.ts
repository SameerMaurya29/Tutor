import type { TutorSessionState, UnderstandingLabel } from "../types";

export function buildCompletionPrompt(
  label: UnderstandingLabel,
  state: TutorSessionState,
  latestMessage: string
): string {
  const turnsSummary = [
    ...state.learnerTurns.map((t) => `Turn ${t.turn}: ${t.text}`),
    `Latest: ${latestMessage}`,
  ].join("\n");

  const nextStepRule =
    label === "Demonstrated Understanding"
      ? "Since no gap was shown, recommend an extension from the Concept Card such as tracing a search where the target is absent (e.g. searching for 20 until low > high)."
      : "Recommend one concrete next step from the Binary Search Concept Card addressing the learner's specific gap (e.g. practicing mid = floor((low + high)/2) or boundary updates low = mid + 1 / high = mid - 1).";

  return `Generate a concise completion summary (50–80 words).
Required label: "${label}"
Learner's actual responses:
${turnsSummary}

Requirements:
1. Reference brief, accurate evidence from the learner's actual responses above (never invent facts).
2. ${nextStepRule}
Return type "completion" with completion.understanding = "${label}".`;
}
