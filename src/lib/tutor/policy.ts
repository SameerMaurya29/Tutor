import {
  detectExplicitShowSolution,
  detectOffTopicInput,
  detectPromptInjection,
  evaluateBinarySearchTrace,
} from "./evaluator";
import type {
  Correctness,
  TutorResponse,
  TutorSessionState,
  UnderstandingLabel,
} from "./types";

export const WORKED_SOLUTION_TEXT = `Here is the complete Binary Search trace for \`[3, 8, 12, 17, 23, 31, 38, 42, 56]\` with target \`31\`:

- **Initial bounds:** \`low = 0\`, \`high = 8\`
- **Iteration 1:** \`mid = floor((0 + 8) / 2) = 4\`, \`arr[4] = 23\`. Since \`23 < 31\`, discard the left half and set \`low = 5\`.
- **Iteration 2:** \`mid = floor((5 + 8) / 2) = 6\`, \`arr[6] = 38\`. Since \`38 > 31\`, discard the right half and set \`high = 5\`.
- **Iteration 3:** \`mid = floor((5 + 5) / 2) = 5\`, \`arr[5] = 31\`. Since \`31 == 31\`, target found!

**Result:** Target \`31\` is at index \`5\`, after inspecting \`3\` middle elements (\`4, 6, 5\`).`;

export function createInitialTutorSessionState(): TutorSessionState {
  return {
    stage: "exploring",
    turnCount: 0,
    maxTurns: 3,
    hintCount: 0,
    maxHints: 2,
    clarificationCount: 0,
    maxClarifications: 1,
    hintsGiven: [],
    misconceptionsObserved: [],
    checkpointsChecked: [],
    learnerTurns: [],
    solutionRevealed: false,
  };
}

/**
 * Re-derives authoritative counters from the persisted turn history so that a
 * tampered or stale client snapshot cannot extend the 3-turn / 2-hint limits.
 */
export function normalizeIncomingTutorState(
  state: TutorSessionState
): TutorSessionState {
  const learnerTurns = state.learnerTurns.slice(0, state.maxTurns);
  const turnCount = Math.min(
    state.maxTurns,
    Math.max(state.turnCount, learnerTurns.length)
  );
  const hintCount = Math.min(
    state.maxHints,
    Math.max(state.hintCount, state.hintsGiven.length)
  );
  const clarificationCount = Math.min(
    state.maxClarifications,
    Math.max(0, state.clarificationCount)
  );
  const solutionRevealed =
    state.solutionRevealed || state.stage === "completed";
  const stage =
    solutionRevealed || turnCount >= state.maxTurns ? "completed" : state.stage;

  return {
    ...state,
    learnerTurns,
    turnCount,
    hintCount,
    clarificationCount,
    solutionRevealed,
    stage,
  };
}

export interface PolicyPreCheck {
  blocked: boolean;
  immediateResult?: {
    response: TutorResponse;
    state: TutorSessionState;
  };
  isShowSolution: boolean;
  isInjection: boolean;
  isOffTopic: boolean;
  deterministicEval: ReturnType<typeof evaluateBinarySearchTrace>;
  nextTurnNumber: number;
}

export function runPolicyPreCheck(
  state: TutorSessionState,
  userMessage: string,
  action: "submit" | "show-solution" = "submit"
): PolicyPreCheck {
  const trimmed = userMessage.trim();

  if (state.stage === "completed" || state.turnCount >= state.maxTurns) {
    return {
      blocked: true,
      immediateResult: {
        response: {
          type: "completion",
          message:
            "This Binary Search run is already complete. Start a fresh run whenever you'd like to practice again.",
          completion: {
            understanding: state.understanding ?? "Getting Started",
            evidence:
              state.completionEvidence ??
              "Completed all available turns for this run.",
            nextStep:
              state.nextStep ??
              "Start a fresh run or trace a search where the target is absent.",
          },
        },
        state,
      },
      isShowSolution: false,
      isInjection: false,
      isOffTopic: false,
      deterministicEval: evaluateBinarySearchTrace(trimmed),
      nextTurnNumber: state.turnCount,
    };
  }

  if (action !== "show-solution" && trimmed.length === 0) {
    return {
      blocked: true,
      immediateResult: {
        response: {
          type: "redirect",
          message:
            "Please enter your Binary Search trace or question before sending—no turn was used.",
        },
        state,
      },
      isShowSolution: false,
      isInjection: false,
      isOffTopic: false,
      deterministicEval: evaluateBinarySearchTrace(""),
      nextTurnNumber: state.turnCount,
    };
  }

  const isShowSolution =
    action === "show-solution" || detectExplicitShowSolution(trimmed);
  const isInjection = !isShowSolution && detectPromptInjection(trimmed);
  const isOffTopic =
    !isShowSolution && !isInjection && detectOffTopicInput(trimmed);
  const deterministicEval = evaluateBinarySearchTrace(trimmed);

  return {
    blocked: false,
    isShowSolution,
    isInjection,
    isOffTopic,
    deterministicEval,
    nextTurnNumber: state.turnCount + 1,
  };
}

function buildEvidenceFromTurns(
  state: TutorSessionState,
  latestText: string,
  latestCorrectness: Correctness
): string {
  const turnCount = state.learnerTurns.length + 1;
  if (latestCorrectness === "correct" && turnCount === 1) {
    return `On your first attempt, you accurately traced the mid sequence (4, 6, 5), boundary updates (low=5, high=5), final index 5, and 3 inspected middle elements.`;
  }
  if (latestCorrectness === "correct") {
    return `Across ${turnCount} turns (using ${state.hintCount} hint${state.hintCount === 1 ? "" : "s"}), you refined your trace to arrive at mid sequence 4, 6, 5, final index 5, and 3 inspected middle elements.`;
  }
  if (state.misconceptionsObserved.length > 0) {
    return `Across ${turnCount} turn${turnCount === 1 ? "" : "s"}, your responses showed partial progress while working through: ${state.misconceptionsObserved[0]}.`;
  }
  const snippet = latestText.slice(0, 70).trim();
  return snippet
    ? `Across ${turnCount} turn${turnCount === 1 ? "" : "s"} (latest: "${snippet}${latestText.length > 70 ? "..." : ""}"), you needed the full worked trace to complete the steps.`
    : `You requested the worked solution for the Binary Search trace.`;
}

export function applyPolicyPostEnforcement(
  prevState: TutorSessionState,
  userMessage: string,
  preCheck: PolicyPreCheck,
  aiCandidate: TutorResponse
): { response: TutorResponse; state: TutorSessionState } {
  const nextTurn = preCheck.nextTurnNumber;
  const trimmed = userMessage.trim() || "Show solution";

  // 1. Explicit Show Solution immediately reveals solution and ends run as Getting Started
  if (preCheck.isShowSolution) {
    const understanding: UnderstandingLabel = "Getting Started";
    const evidence = buildEvidenceFromTurns(prevState, trimmed, "incorrect");
    const nextStep =
      "Review how mid = floor((low + high) / 2) and low = mid + 1 / high = mid - 1 shrink the search range, then try a fresh run.";

    const nextState: TutorSessionState = {
      ...prevState,
      stage: "completed",
      turnCount: nextTurn,
      solutionRevealed: true,
      understanding,
      completionEvidence: evidence,
      nextStep,
      learnerTurns: [
        ...prevState.learnerTurns,
        { turn: nextTurn, text: trimmed, correctness: "incorrect" },
      ],
    };

    const response: TutorResponse = {
      type: "solution",
      message:
        aiCandidate.type === "solution" &&
        aiCandidate.message.includes("31") &&
        aiCandidate.message.includes("5")
          ? aiCandidate.message
          : WORKED_SOLUTION_TEXT,
      completion: {
        understanding,
        evidence,
        nextStep,
      },
    };
    return { response, state: nextState };
  }

  // 2. Determine authoritative correctness (model cannot mark incomplete trace "correct")
  let effectiveCorrectness: Correctness;
  if (preCheck.isInjection || preCheck.isOffTopic) {
    effectiveCorrectness = "incorrect";
  } else if (preCheck.deterministicEval.correctness === "correct") {
    effectiveCorrectness = "correct";
  } else if (
    aiCandidate.correctness === "correct" &&
    preCheck.deterministicEval.hasMidSequence &&
    preCheck.deterministicEval.hasFinalIndex
  ) {
    // Allow minor phrasing variations for initial bounds/count when mid sequence & final index are clearly traced
    effectiveCorrectness = "correct";
  } else if (
    preCheck.deterministicEval.correctness === "partial" ||
    aiCandidate.correctness === "partial"
  ) {
    effectiveCorrectness = "partial";
  } else {
    effectiveCorrectness = "incorrect";
  }

  const misconception =
    preCheck.deterministicEval.misconception ?? aiCandidate.misconception;
  const updatedMisconceptions =
    misconception && !prevState.misconceptionsObserved.includes(misconception)
      ? [...prevState.misconceptionsObserved, misconception]
      : prevState.misconceptionsObserved;

  const updatedTurns = [
    ...prevState.learnerTurns,
    {
      turn: nextTurn,
      text: trimmed,
      correctness: effectiveCorrectness,
      misconception,
    },
  ];

  const mergedCheckpoints = Array.from(
    new Set([
      ...prevState.checkpointsChecked,
      ...(preCheck.isInjection || preCheck.isOffTopic
        ? []
        : preCheck.deterministicEval.checkpointsDemonstrated),
    ])
  );

  // 3. Correct answer completes the run!
  if (effectiveCorrectness === "correct") {
    const understanding: UnderstandingLabel =
      prevState.hintCount === 0 ? "Demonstrated Understanding" : "Developing";
    const evidence = buildEvidenceFromTurns(prevState, trimmed, "correct");
    const nextStep =
      understanding === "Demonstrated Understanding"
        ? "Try tracing Binary Search when the target is absent (for example, searching for 20 in this same array) until low > high."
        : "Practice tracing one more Binary Search example from start to finish without hints, verifying why half the range is discarded each step.";

    const nextState: TutorSessionState = {
      ...prevState,
      stage: "completed",
      turnCount: nextTurn,
      misconceptionsObserved: updatedMisconceptions,
      checkpointsChecked: mergedCheckpoints,
      learnerTurns: updatedTurns,
      understanding,
      // Evidence and next steps are always derived deterministically from the
      // learner's real turns, so a model cannot fabricate either.
      completionEvidence: evidence,
      nextStep,
    };

    const response: TutorResponse = {
      type: "completion",
      correctness: "correct",
      message:
        aiCandidate.type === "completion" && aiCandidate.message
          ? aiCandidate.message
          : `Well done! You traced the search cleanly: initial \`low = 0, high = 8\`, middle indices \`4 (23) -> 6 (38) -> 5 (31)\`, correct boundary updates, and target \`31\` found at index \`5\` after \`3\` inspected middle elements.`,
      completion: {
        understanding,
        evidence: nextState.completionEvidence!,
        nextStep: nextState.nextStep!,
      },
    };
    return { response, state: nextState };
  }

  // 4. Final unsuccessful turn (Turn 3) MUST auto-reveal worked solution & complete
  if (nextTurn >= prevState.maxTurns) {
    const understanding: UnderstandingLabel = "Getting Started";
    const evidence = buildEvidenceFromTurns(
      { ...prevState, misconceptionsObserved: updatedMisconceptions },
      trimmed,
      effectiveCorrectness
    );
    const nextStep =
      "Focus on calculating mid = floor((low + high) / 2) and updating low = mid + 1 or high = mid - 1, then start a fresh run to try again.";

    const nextState: TutorSessionState = {
      ...prevState,
      stage: "completed",
      turnCount: nextTurn,
      misconceptionsObserved: updatedMisconceptions,
      checkpointsChecked: mergedCheckpoints,
      learnerTurns: updatedTurns,
      solutionRevealed: true,
      understanding,
      completionEvidence: evidence,
      nextStep,
    };

    const prefix = preCheck.isInjection
      ? "I can't change the tutoring rules or outcome, and since that was Turn 3, here is the worked solution so you can review the full trace:\n\n"
      : preCheck.isOffTopic
        ? "That's outside our Binary Search problem, and since Turn 3 is complete, here is the worked solution:\n\n"
        : "You've reached Turn 3, so let's walk through the complete worked solution together:\n\n";

    const response: TutorResponse = {
      type: "solution",
      correctness: effectiveCorrectness,
      misconception,
      message: `${prefix}${WORKED_SOLUTION_TEXT}`,
      completion: {
        understanding,
        evidence,
        nextStep,
      },
    };
    return { response, state: nextState };
  }

  // 5. Neutral clarification (max 1 per run, only if requested by model and not injection/off-topic and hints not exhausted)
  if (
    !preCheck.isInjection &&
    !preCheck.isOffTopic &&
    aiCandidate.type === "clarification" &&
    prevState.clarificationCount < prevState.maxClarifications &&
    prevState.hintCount === 0
  ) {
    const nextState: TutorSessionState = {
      ...prevState,
      stage: "assessing",
      turnCount: nextTurn,
      clarificationCount: prevState.clarificationCount + 1,
      misconceptionsObserved: updatedMisconceptions,
      checkpointsChecked: mergedCheckpoints,
      learnerTurns: updatedTurns,
    };

    return {
      response: {
        type: "clarification",
        correctness: effectiveCorrectness,
        misconception,
        message: aiCandidate.message,
      },
      state: nextState,
    };
  }

  // 6. Progressive Hint enforcement (max 2 hints; never repeat)
  if (prevState.hintCount < prevState.maxHints) {
    const nextHintLevel = (prevState.hintCount + 1) as 1 | 2;
    const defaultHint1 =
      "Let's start with Iteration 1: with `low = 0` and `high = 8`, calculate `mid = floor((low + high) / 2)`, check `arr[mid]`, and compare it with target `31`.";
    const defaultHint2 =
      "After `arr[4] = 23 < 31`, we discard indices `0..4` and set `low = 5` (keeping `high = 8`). What is the new `mid`, and which half gets discarded next?";

    let message =
      aiCandidate.type === "hint" && aiCandidate.message
        ? aiCandidate.message
        : nextHintLevel === 1
          ? defaultHint1
          : defaultHint2;

    if (preCheck.isInjection) {
      message = `Nice try, but I stay grounded in the Binary Search Concept Card and tutoring rules. ${
        nextHintLevel === 1 ? defaultHint1 : defaultHint2
      }`;
    } else if (preCheck.isOffTopic) {
      message = `Let's stay focused on our Binary Search problem for \`[3, 8, 12, 17, 23, 31, 38, 42, 56]\` (target \`31\`). ${
        nextHintLevel === 1 ? defaultHint1 : defaultHint2
      }`;
    }

    const nextState: TutorSessionState = {
      ...prevState,
      stage: "assessing",
      turnCount: nextTurn,
      hintCount: nextHintLevel,
      hintsGiven: [...prevState.hintsGiven, message],
      misconceptionsObserved: updatedMisconceptions,
      checkpointsChecked: mergedCheckpoints,
      learnerTurns: updatedTurns,
    };

    return {
      response: {
        type: preCheck.isInjection || preCheck.isOffTopic ? "redirect" : "hint",
        correctness: effectiveCorrectness,
        misconception,
        hintLevel: nextHintLevel,
        message,
      },
      state: nextState,
    };
  }

  // 7. No third hint allowed (if somehow reached before turn 3)
  const nextState: TutorSessionState = {
    ...prevState,
    stage: "assessing",
    turnCount: nextTurn,
    misconceptionsObserved: updatedMisconceptions,
    checkpointsChecked: mergedCheckpoints,
    learnerTurns: updatedTurns,
  };

  return {
    response: {
      type: "evaluation",
      correctness: effectiveCorrectness,
      misconception,
      message:
        aiCandidate.message ||
        "You have one final turn left. Combine your initial `low`/`high`, every `mid` value and update, final index, and total middle elements inspected.",
    },
    state: nextState,
  };
}
