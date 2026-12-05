import type { Lesson } from "@/lib/lessons/lesson";
import type { DynamicVisualPayload } from "@/lib/visualizer/binary-search-steps";

export type SessionStage = "exploring" | "assessing" | "completed";

export type UnderstandingLabel =
  | "Demonstrated Understanding"
  | "Developing"
  | "Getting Started";

export type Correctness = "correct" | "incorrect" | "partial";

export type TutorResponseType =
  | "explanation"
  | "clarification"
  | "evaluation"
  | "hint"
  | "solution"
  | "completion"
  | "redirect";

export interface LearnerTurnRecord {
  turn: number;
  text: string;
  correctness: Correctness;
  misconception?: string;
}

export interface TutorSessionState {
  stage: SessionStage;
  turnCount: number;
  maxTurns: number;
  hintCount: number;
  maxHints: number;
  clarificationCount: number;
  maxClarifications: number;
  hintsGiven: string[];
  misconceptionsObserved: string[];
  checkpointsChecked: string[];
  learnerTurns: LearnerTurnRecord[];
  solutionRevealed: boolean;
  understanding?: UnderstandingLabel;
  completionEvidence?: string;
  nextStep?: string;
}

export interface TutorResponse {
  type: TutorResponseType;
  message: string;
  correctness?: Correctness;
  misconception?: string;
  hintLevel?: 1 | 2;
  visual?: {
    type: "binary-search-trace";
    low: number;
    high: number;
    mid: number;
    arrayValue: number;
    action: "found" | "move-left" | "move-right";
    explanation: string;
  };
  completion?: {
    understanding: UnderstandingLabel;
    evidence: string;
    nextStep: string;
  };
}

export type AIProviderId =
  | "gemini"
  | "groq"
  | "openai"
  | "anthropic"
  | "ollama"
  | "lmstudio"
  | "compatible"
  | "mock";

export interface ClientProviderConfig {
  provider: AIProviderId;
  apiKey?: string;
  baseUrl?: string;
}

export interface TutorApiMeta {
  mode: "live" | "mock";
  providerName: string;
  warning?: string;
}

export interface TutorApiResult {
  response: TutorResponse;
  state: TutorSessionState;
  meta: TutorApiMeta;
}

export interface GeneralChatTurn {
  role: "user" | "assistant";
  content: string;
  attachmentContext?: string;
  imageDataUrls?: string[];
}

export interface GeneralChatStreamEvent {
  type: "delta" | "visual" | "meta" | "error" | "done" | "lesson";
  text?: string;
  visual?: DynamicVisualPayload;
  /** A fully-generated multi-step lesson (structured `steps` array). */
  lesson?: Lesson;
  meta?: TutorApiMeta;
  error?: string;
}
