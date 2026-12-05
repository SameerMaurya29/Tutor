import { NextResponse } from "next/server";
import {
  executeChallengeWithFailover,
  ProviderConnectionError,
  resolveProvider,
} from "@/lib/ai/provider";
import { readServerProviderCookie } from "@/lib/ai/server-session";
import {
  applyPolicyPostEnforcement,
  normalizeIncomingTutorState,
  runPolicyPreCheck,
} from "@/lib/tutor/policy";
import { buildCompletionPrompt } from "@/lib/tutor/prompts/completion-prompt";
import { buildEvaluationPrompt } from "@/lib/tutor/prompts/evaluation-prompt";
import { buildHintPrompt } from "@/lib/tutor/prompts/hint-prompt";
import { buildSolutionPrompt } from "@/lib/tutor/prompts/solution-prompt";
import { buildChallengeSystemPrompt } from "@/lib/tutor/prompts/system-prompt";
import { TutorRequestSchema } from "@/lib/tutor/schema";
import type { TutorApiResult, TutorResponse } from "@/lib/tutor/types";

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = TutorRequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid tutor request payload." },
        { status: 400 }
      );
    }

    const { userMessage, action, providerConfig } = parsed.data;
    // Re-derive counters from turn history so the 3-turn / 2-hint limits hold
    // even if the client snapshot is stale or tampered with.
    const sessionState = normalizeIncomingTutorState(parsed.data.sessionState);
    const preCheck = runPolicyPreCheck(sessionState, userMessage, action);

    if (preCheck.blocked && preCheck.immediateResult) {
      const result: TutorApiResult = {
        ...preCheck.immediateResult,
        meta: {
          mode: "live",
          providerName: "Policy Guard",
        },
      };
      return NextResponse.json(result);
    }

    const effectiveConfig = providerConfig ?? readServerProviderCookie(req);
    let provider;
    try {
      provider = resolveProvider(effectiveConfig);
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof ProviderConnectionError
              ? err.message
              : "AI provider is not configured. Please check Settings.",
        },
        { status: 400 }
      );
    }

    if (preCheck.isShowSolution) {
      const candidate: TutorResponse = {
        type: "solution",
        message: "",
      };
      const enforced = applyPolicyPostEnforcement(
        sessionState,
        userMessage,
        preCheck,
        candidate
      );
      const result: TutorApiResult = {
        ...enforced,
        meta: {
          mode: provider.isMock ? "mock" : "live",
          providerName: provider.displayName,
        },
      };
      return NextResponse.json(result);
    }

    const systemPrompt = buildChallengeSystemPrompt();
    const evalPrompt = buildEvaluationPrompt(sessionState, userMessage);

    let extraGuidance = "";
    if (preCheck.deterministicEval.correctness === "correct") {
      const label =
        sessionState.hintCount === 0
          ? "Demonstrated Understanding"
          : "Developing";
      extraGuidance = buildCompletionPrompt(label, sessionState, userMessage);
    } else if (preCheck.nextTurnNumber >= sessionState.maxTurns) {
      extraGuidance = buildSolutionPrompt("final-turn");
    } else if (sessionState.hintCount < sessionState.maxHints) {
      const nextHint = (sessionState.hintCount + 1) as 1 | 2;
      extraGuidance = buildHintPrompt(
        nextHint,
        sessionState,
        preCheck.deterministicEval.misconception
      );
    }

    const taskPrompt = `${evalPrompt}\n\n${extraGuidance}`.trim();

    try {
      const aiCandidate = await executeChallengeWithFailover(provider, {
        systemPrompt,
        taskPrompt,
        state: sessionState,
        userMessage,
        isInjection: preCheck.isInjection,
        isOffTopic: preCheck.isOffTopic,
        requestedHintLevel:
          sessionState.hintCount < sessionState.maxHints
            ? ((sessionState.hintCount + 1) as 1 | 2)
            : undefined,
      });

      const enforced = applyPolicyPostEnforcement(
        sessionState,
        userMessage,
        preCheck,
        aiCandidate
      );

      const result: TutorApiResult = {
        ...enforced,
        meta: {
          mode: provider.isMock ? "mock" : "live",
          providerName: provider.displayName,
          warning: provider.isMock
            ? "Demo Mode active: connect an AI provider in Settings for generative AI tutoring."
            : undefined,
        },
      };
      return NextResponse.json(result);
    } catch (providerErr) {
      const message =
        providerErr instanceof Error
          ? providerErr.message
          : "Provider connection error: unable to reach a compatible AI model.";
      return NextResponse.json({ error: message }, { status: 502 });
    }
  } catch {
    return NextResponse.json(
      { error: "Unable to process tutor request." },
      { status: 500 }
    );
  }
}
