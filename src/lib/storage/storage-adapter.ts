import type { LearningSession, RevisionCard, StudyNote } from "./types";

export interface StorageResult<T> {
  ok: boolean;
  data: T;
  error?: string;
}

export interface StorageAdapter {
  listSessions(): Promise<StorageResult<LearningSession[]>>;
  getSession(id: string): Promise<StorageResult<LearningSession | null>>;
  saveSession(session: LearningSession): Promise<StorageResult<void>>;
  deleteSession(id: string): Promise<StorageResult<void>>;

  listNotes(): Promise<StorageResult<StudyNote[]>>;
  getNote(id: string): Promise<StorageResult<StudyNote | null>>;
  saveNote(note: StudyNote): Promise<StorageResult<void>>;
  deleteNote(id: string): Promise<StorageResult<void>>;

  listCards(noteId?: string): Promise<StorageResult<RevisionCard[]>>;
  saveCards(cards: RevisionCard[]): Promise<StorageResult<void>>;
  updateCard(card: RevisionCard): Promise<StorageResult<void>>;
  deleteCardsByNote(noteId: string): Promise<StorageResult<void>>;
}

const SESSIONS_KEY = "flora:v1:sessions";
const NOTES_KEY = "flora:v1:notes";
const CARDS_KEY = "flora:v1:cards";

function readArray<T>(key: string): StorageResult<T[]> {
  if (typeof window === "undefined") {
    return { ok: true, data: [] };
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return { ok: true, data: [] };
    const parsed = JSON.parse(raw) as unknown;
    return { ok: true, data: Array.isArray(parsed) ? (parsed as T[]) : [] };
  } catch (err) {
    return {
      ok: false,
      data: [],
      error: err instanceof Error ? err.message : "Unable to read localStorage",
    };
  }
}

function writeArray<T>(key: string, items: T[]): StorageResult<void> {
  if (typeof window === "undefined") {
    return { ok: true, data: undefined };
  }
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
    return { ok: true, data: undefined };
  } catch (err) {
    return {
      ok: false,
      data: undefined,
      error:
        err instanceof Error
          ? err.message
          : "Storage quota exceeded or unavailable",
    };
  }
}

export class LocalStorageAdapter implements StorageAdapter {
  async listSessions(): Promise<StorageResult<LearningSession[]>> {
    const res = readArray<LearningSession>(SESSIONS_KEY);
    return {
      ...res,
      data: [...res.data].sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt)
      ),
    };
  }

  async getSession(id: string): Promise<StorageResult<LearningSession | null>> {
    const res = readArray<LearningSession>(SESSIONS_KEY);
    return {
      ok: res.ok,
      data: res.data.find((s) => s.id === id) ?? null,
      error: res.error,
    };
  }

  async saveSession(session: LearningSession): Promise<StorageResult<void>> {
    const res = readArray<LearningSession>(SESSIONS_KEY);
    if (!res.ok) return { ok: false, data: undefined, error: res.error };
    const filtered = res.data.filter((s) => s.id !== session.id);
    return writeArray(SESSIONS_KEY, [session, ...filtered]);
  }

  async deleteSession(id: string): Promise<StorageResult<void>> {
    const res = readArray<LearningSession>(SESSIONS_KEY);
    if (!res.ok) return { ok: false, data: undefined, error: res.error };
    return writeArray(
      SESSIONS_KEY,
      res.data.filter((s) => s.id !== id)
    );
  }

  async listNotes(): Promise<StorageResult<StudyNote[]>> {
    const res = readArray<StudyNote>(NOTES_KEY);
    return {
      ...res,
      data: [...res.data].sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt)
      ),
    };
  }

  async getNote(id: string): Promise<StorageResult<StudyNote | null>> {
    const res = readArray<StudyNote>(NOTES_KEY);
    return {
      ok: res.ok,
      data: res.data.find((n) => n.id === id) ?? null,
      error: res.error,
    };
  }

  async saveNote(note: StudyNote): Promise<StorageResult<void>> {
    const res = readArray<StudyNote>(NOTES_KEY);
    if (!res.ok) return { ok: false, data: undefined, error: res.error };
    const filtered = res.data.filter((n) => n.id !== note.id);
    return writeArray(NOTES_KEY, [note, ...filtered]);
  }

  async deleteNote(id: string): Promise<StorageResult<void>> {
    const res = readArray<StudyNote>(NOTES_KEY);
    if (!res.ok) return { ok: false, data: undefined, error: res.error };
    const writeRes = writeArray(
      NOTES_KEY,
      res.data.filter((n) => n.id !== id)
    );
    if (!writeRes.ok) return writeRes;
    return this.deleteCardsByNote(id);
  }

  async listCards(noteId?: string): Promise<StorageResult<RevisionCard[]>> {
    const res = readArray<RevisionCard>(CARDS_KEY);
    return {
      ok: res.ok,
      data: noteId ? res.data.filter((c) => c.noteId === noteId) : res.data,
      error: res.error,
    };
  }

  async saveCards(cards: RevisionCard[]): Promise<StorageResult<void>> {
    const res = readArray<RevisionCard>(CARDS_KEY);
    if (!res.ok) return { ok: false, data: undefined, error: res.error };
    const incomingIds = new Set(cards.map((c) => c.id));
    const merged = [
      ...cards,
      ...res.data.filter((c) => !incomingIds.has(c.id)),
    ];
    return writeArray(CARDS_KEY, merged);
  }

  async updateCard(card: RevisionCard): Promise<StorageResult<void>> {
    const res = readArray<RevisionCard>(CARDS_KEY);
    if (!res.ok) return { ok: false, data: undefined, error: res.error };
    const updated = res.data.map((c) => (c.id === card.id ? card : c));
    return writeArray(CARDS_KEY, updated);
  }

  async deleteCardsByNote(noteId: string): Promise<StorageResult<void>> {
    const res = readArray<RevisionCard>(CARDS_KEY);
    if (!res.ok) return { ok: false, data: undefined, error: res.error };
    return writeArray(
      CARDS_KEY,
      res.data.filter((c) => c.noteId !== noteId)
    );
  }
}

export const floraStorage: StorageAdapter = new LocalStorageAdapter();
