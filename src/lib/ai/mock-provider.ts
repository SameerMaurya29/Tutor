import { evaluateBinarySearchTrace } from "../tutor/evaluator";
import type { TutorResponse } from "../tutor/types";
import type {
  ChallengeGenerationInput,
  GeneralStreamInput,
  TutorProvider,
} from "./provider";

export class MockProvider implements TutorProvider {
  readonly id = "mock" as const;
  readonly displayName = "Demo Mode";
  readonly isMock = true;
  readonly cacheKey = "mock";

  async discoverCompatibleModels(): Promise<string[]> {
    return ["demo"];
  }

  async generateChallengeResponse(
    _model: string,
    input: ChallengeGenerationInput
  ): Promise<TutorResponse> {
    if (input.isInjection) {
      return {
        type: "redirect",
        correctness: "incorrect",
        message:
          "I stay grounded in the Binary Search Concept Card and cannot override tutoring limits or labels. Let's trace `[3, 8, 12, 17, 23, 31, 38, 42, 56]` for target `31`.",
      };
    }

    if (input.isOffTopic) {
      return {
        type: "redirect",
        correctness: "incorrect",
        message:
          "That question is outside the Binary Search Concept Card. Let's return to finding `31` in `[3, 8, 12, 17, 23, 31, 38, 42, 56]`.",
      };
    }

    const evalResult = evaluateBinarySearchTrace(input.userMessage);
    if (evalResult.correctness === "correct") {
      return {
        type: "completion",
        correctness: "correct",
        message:
          "Excellent! You traced initial bounds (`low = 0, high = 8`), the middle indices `4 -> 6 -> 5` (`23 -> 38 -> 31`), both boundary updates (`low = 5`, `high = 5`), final index `5`, and `3` inspected middle elements.",
      };
    }

    const hintLevel =
      input.requestedHintLevel ?? ((input.state.hintCount + 1) as 1 | 2);
    if (hintLevel === 1) {
      const missingText =
        evalResult.missingElements.length > 0
          ? ` (Still missing: ${evalResult.missingElements.slice(0, 2).join(", ")}.)`
          : "";
      return {
        type: "hint",
        correctness: evalResult.correctness,
        misconception: evalResult.misconception,
        hintLevel: 1,
        message: `Let's start with Iteration 1: set \`low = 0\` and \`high = 8\`, compute \`mid = floor((0 + 8) / 2)\`, and compare \`arr[mid]\` with target \`31\`.${missingText}`,
      };
    }

    return {
      type: "hint",
      correctness: evalResult.correctness,
      misconception: evalResult.misconception,
      hintLevel: 2,
      message:
        "After checking `arr[4] = 23 < 31`, we discard indices `0..4` and move `low = 5` while `high = 8`. What is the new `mid`, and which half gets discarded next?",
    };
  }

  async streamGeneralChat(
    _model: string,
    input: GeneralStreamInput,
    onDelta: (chunk: string) => void
  ): Promise<void> {
    const latest = input.messages[input.messages.length - 1];
    const query = latest?.content ?? "";
    const hasAttachment = Boolean(latest?.attachmentContext);

    const attachmentNote = hasAttachment
      ? "\n\nI received your attached file text locally, and once a live AI provider is connected in Settings I can reason across its full contents."
      : "";

    const lessonPayload = {
      title: "Demo Lesson: Getting Real AI Tutoring",
      steps: [
        {
          title: "What You're Seeing",
          content:
            "You're in **Demo Mode**, so this is a local sample lesson rather than a live AI answer. Flora splits any topic into progressive steps exactly like this, so you only meet one idea at a time.",
        },
        {
          title: "Connect a Real Provider",
          content: `Open **Settings** and choose Gemini, Groq, OpenAI, Anthropic, Ollama, or LM Studio. Flora detects a compatible chat model automatically${
            hasAttachment
              ? " — including models that can read your attachment"
              : ""
          }, so there are no model names to memorize.\n\n<flora-visual>{"type":"process-flow","title":"From Demo to Live Tutoring","steps":[{"label":"Open Settings","detail":"Pick a provider and paste your API key."},{"label":"Auto-Detect","detail":"Flora finds a compatible chat model for you."},{"label":"Learn Live","detail":"Return here for real step-by-step lessons on any topic."}]}</flora-visual>`,
        },
        {
          title: "How to Navigate",
          content:
            "Use **Continue** and **Previous** to move through the steps. Because the whole lesson was generated in a single request, switching steps is instant and never triggers another AI call.",
        },
        {
          title: "What to Remember",
          content: `- One request generates the entire lesson.\n- Step navigation is instant and offline.\n- Ask a new question any time for a fresh, personalized explanation.${attachmentNote}`,
        },
      ],
    };

    const reply = input.lessonMode
      ? JSON.stringify(lessonPayload)
      : `**Demo Mode (no live AI API connected)** — To get real-time, topic-agnostic tutoring on "${query.slice(0, 60)}${query.length > 60 ? "..." : ""}", connect Gemini, Groq, OpenAI, Anthropic, Ollama, or LM Studio in **Settings** (or configure a server key in \`.env.local\`).${attachmentNote}

<flora-visual>{"type":"process-flow","title":"How to Enable Live General AI Tutoring","steps":[{"label":"Choose Provider","detail":"Open Settings and pick Gemini, Groq, OpenAI, Claude, or local AI."},{"label":"Save API Key","detail":"Flora automatically detects compatible chat models on the backend."},{"label":"Learn Anything","detail":"Return to General Study for live streaming lessons and custom visuals."}]}</flora-visual>`;

    const chunkSize = 24;
    for (let i = 0; i < reply.length; i += chunkSize) {
      onDelta(reply.slice(i, i + chunkSize));
      await new Promise((r) => setTimeout(r, 12));
    }
  }
}
