import { z } from "zod";

export const TutorResponseSchema = z.object({
  type: z.enum([
    "explanation",
    "clarification",
    "evaluation",
    "hint",
    "solution",
    "completion",
    "redirect",
  ]),
  message: z.string().min(1),
  correctness: z.enum(["correct", "incorrect", "partial"]).optional(),
  misconception: z.string().optional(),
  hintLevel: z.union([z.literal(1), z.literal(2)]).optional(),
  visual: z
    .object({
      type: z.literal("binary-search-trace"),
      low: z.number().int().min(0).max(8),
      high: z.number().int().min(0).max(8),
      mid: z.number().int().min(0).max(8),
      arrayValue: z.number(),
      action: z.enum(["found", "move-left", "move-right"]),
      explanation: z.string(),
    })
    .optional(),
  completion: z
    .object({
      understanding: z.enum([
        "Demonstrated Understanding",
        "Developing",
        "Getting Started",
      ]),
      evidence: z.string(),
      nextStep: z.string(),
    })
    .optional(),
});

export const TutorSessionStateSchema = z.object({
  stage: z.enum(["exploring", "assessing", "completed"]),
  turnCount: z.number().int().min(0).max(3),
  maxTurns: z.literal(3),
  hintCount: z.number().int().min(0).max(2),
  maxHints: z.literal(2),
  clarificationCount: z.number().int().min(0).max(1),
  maxClarifications: z.literal(1),
  hintsGiven: z.array(z.string()),
  misconceptionsObserved: z.array(z.string()),
  checkpointsChecked: z.array(z.string()),
  learnerTurns: z.array(
    z.object({
      turn: z.number().int().min(1).max(3),
      text: z.string(),
      correctness: z.enum(["correct", "incorrect", "partial"]),
      misconception: z.string().optional(),
    })
  ),
  solutionRevealed: z.boolean(),
  understanding: z
    .enum(["Demonstrated Understanding", "Developing", "Getting Started"])
    .optional(),
  completionEvidence: z.string().optional(),
  nextStep: z.string().optional(),
});

export const ClientProviderConfigSchema = z.object({
  provider: z.enum([
    "gemini",
    "groq",
    "openai",
    "anthropic",
    "ollama",
    "lmstudio",
    "compatible",
    "mock",
  ]),
  apiKey: z.string().max(500).optional(),
  baseUrl: z.string().max(400).optional(),
});

export const TutorRequestSchema = z.object({
  sessionState: TutorSessionStateSchema,
  userMessage: z.string().max(4000),
  action: z.enum(["submit", "show-solution"]).default("submit"),
  providerConfig: ClientProviderConfigSchema.optional(),
});

export const GeneralChatRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(16000),
        attachmentContext: z.string().max(24000).optional(),
        imageDataUrls: z.array(z.string().max(2_000_000)).max(3).optional(),
      })
    )
    .min(1)
    .max(40),
  lessonMode: z.boolean().optional(),
  providerConfig: ClientProviderConfigSchema.optional(),
});

export const DynamicVisualSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("binary-search-trace"),
    title: z.string().optional(),
    array: z.array(z.number()).min(1).max(15),
    target: z.number(),
    highlightStep: z.number().int().min(0).optional(),
  }),
  z.object({
    type: z.literal("process-flow"),
    title: z.string(),
    steps: z
      .array(z.object({ label: z.string(), detail: z.string() }))
      .min(2)
      .max(6),
  }),
  z.object({
    type: z.literal("comparison"),
    title: z.string(),
    leftTitle: z.string(),
    rightTitle: z.string(),
    rows: z
      .array(
        z.object({
          aspect: z.string(),
          left: z.string(),
          right: z.string(),
        })
      )
      .min(1)
      .max(8),
  }),
  z.object({
    type: z.literal("formula-highlight"),
    title: z.string(),
    formula: z.string(),
    variables: z.array(
      z.object({ symbol: z.string(), meaning: z.string() })
    ),
    note: z.string().optional(),
  }),
  z.object({
    type: z.literal("concept-map"),
    title: z.string(),
    center: z.string(),
    branches: z
      .array(z.object({ label: z.string(), summary: z.string() }))
      .min(2)
      .max(6),
  }),
]);
