import type { DynamicVisualPayload } from "@/lib/visualizer/binary-search-steps";
import type { Lesson } from "@/lib/lessons/lesson";
import type { TutorResponse } from "@/lib/tutor/types";

export type FloraMascotState =
  | "idle"
  | "listening"
  | "thinking"
  | "explaining"
  | "generating-notes"
  | "success"
  | "error";

export type LearningMode = "challenge" | "general";

export type AttachmentKind = "pdf" | "image" | "txt" | "docx" | "code";

export interface ChatAttachmentDraft {
  id: string;
  name: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  kind: AttachmentKind;
  status: "processing" | "ready" | "error";
  statusLabel: string;
  previewUrl?: string;
  imageDataUrl?: string;
  textPreview?: string;
  errorMessage?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  kind?:
    | "explanation"
    | "clarification"
    | "evaluation"
    | "hint"
    | "solution"
    | "completion"
    | "redirect";
  formula?: string;
  codeSnippet?: string;
  visual?: DynamicVisualPayload;
  completion?: TutorResponse["completion"];
  checkpointsChecked?: string[];
  attachments?: ChatAttachmentDraft[];
  /** Parsed multi-step guided lesson (General Study "learn a topic" turns). */
  lesson?: Lesson;
  /** True while the single lesson-generation call is still streaming. */
  lessonPending?: boolean;
}
