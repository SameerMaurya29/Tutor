import type { ChatMessage, LearningMode } from "@/components/chat/types";
import type { TutorSessionState } from "@/lib/tutor/types";
import type { DynamicVisualPayload } from "@/lib/visualizer/binary-search-steps";

export interface StudyNoteDefinition {
  term: string;
  meaning: string;
}

export interface ObservedMistakeEntry {
  mistake: string;
  correction: string;
}

export interface StudyNote {
  id: string;
  sessionId: string;
  title: string;
  subject: string;
  createdAt: string;
  updatedAt: string;
  keywords: string[];
  coreConcept: string;
  definitions?: StudyNoteDefinition[];
  formulaOrLogic?: string;
  formulaLanguage?: string;
  formulaIsMath?: boolean;
  mermaidChart?: string;
  visual?: DynamicVisualPayload;
  stepByStepExample?: string;
  takeaways: string[];
  observedMistakes?: ObservedMistakeEntry[];
}

export interface RevisionCard {
  id: string;
  noteId: string;
  sessionId: string;
  title: string;
  explanation: string;
  recallQuestion?: string;
  answer: string;
  revised: boolean;
  createdAt: string;
}

export interface LearningSessionAttachmentMeta {
  name: string;
  extension: string;
  sizeBytes: number;
  kind: string;
}

export interface LearningSession {
  id: string;
  title: string;
  mode: LearningMode;
  preview: string;
  createdAt: string;
  updatedAt: string;
  status: "in-progress" | "completed";
  messages: ChatMessage[];
  tutorState: TutorSessionState;
  noteId?: string;
  attachmentMeta?: LearningSessionAttachmentMeta[];
}
