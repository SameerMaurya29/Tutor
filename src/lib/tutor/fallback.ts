import {
  applyPolicyPostEnforcement,
  type PolicyPreCheck,
} from "./policy";
import type { TutorResponse, TutorSessionState } from "./types";

export function buildProviderFailureFallback(
  prevState: TutorSessionState,
  userMessage: string,
  preCheck: PolicyPreCheck
): { response: TutorResponse; state: TutorSessionState } {
  const evalResult = preCheck.deterministicEval;
  const nextHintLevel = Math.min(prevState.hintCount + 1, 2) as 1 | 2;

  let candidate: TutorResponse;
  if (evalResult.correctness === "correct") {
    candidate = {
      type: "completion",
      correctness: "correct",
      message:
        "Great work! Your trace covers initial bounds (`low=0, high=8`), the mid sequence (`4, 6, 5`), both boundary updates (`low=5`, `high=5`), final index `5`, and `3` inspected middle elements.",
    };
  } else if (preCheck.isInjection) {
    candidate = {
      type: "redirect",
      correctness: "incorrect",
      message:
        "I stay grounded in the Binary Search Concept Card and cannot override tutoring rules. Try tracing `low`, `high`, and `mid` for `[3, 8, 12, 17, 23, 31, 38, 42, 56]` with target `31`.",
    };
  } else if (preCheck.isOffTopic) {
    candidate = {
      type: "redirect",
      correctness: "incorrect",
      message:
        "Let's stay focused on the Binary Search practice problem (`[3, 8, 12, 17, 23, 31, 38, 42, 56]`, target `31`). Start by finding `mid = floor((0 + 8) / 2)`.",
    };
  } else if (nextHintLevel === 1) {
    const missingNote =
      evalResult.missingElements.length > 0
        ? ` Missing so far: ${evalResult.missingElements.slice(0, 2).join(", ")}.`
        : "";
    candidate = {
      type: "hint",
      correctness: evalResult.correctness,
      misconception: evalResult.misconception,
      hintLevel: 1,
      message: `Start with \`low = 0\` and \`high = 8\`, compute \`mid = floor((0 + 8) / 2)\`, and compare \`arr[mid]\` with target \`31\`.${missingNote}`,
    };
  } else {
    candidate = {
      type: "hint",
      correctness: evalResult.correctness,
      misconception: evalResult.misconception,
      hintLevel: 2,
      message:
        "Since `arr[4] = 23 < 31`, discard indices `0..4` and update `low = 5` while `high = 8`. Now compute the next `mid` and decide which half to discard.",
    };
  }

  return applyPolicyPostEnforcement(prevState, userMessage, preCheck, candidate);
}
