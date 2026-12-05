// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from "vitest";
import { floraStorage } from "@/lib/storage/storage-adapter";
import type { LearningSession, StudyNote } from "@/lib/storage/types";
import { createInitialTutorSessionState } from "@/lib/tutor/policy";

beforeEach(() => {
  window.localStorage.clear();
});

function makeSession(overrides: Partial<LearningSession> = {}): LearningSession {
  const now = new Date().toISOString();
  return {
    id: `s-${Math.random().toString(36).slice(2, 9)}`,
    title: "Binary Search",
    mode: "challenge",
    preview: "Trace binary search",
    createdAt: now,
    updatedAt: now,
    status: "in-progress",
    messages: [],
    tutorState: createInitialTutorSessionState(),
    ...overrides,
  };
}

function makeNote(overrides: Partial<StudyNote> = {}): StudyNote {
  const now = new Date().toISOString();
  return {
    id: `n-${Math.random().toString(36).slice(2, 9)}`,
    sessionId: "s-1",
    title: "Trie Notes",
    subject: "Data Structures",
    createdAt: now,
    updatedAt: now,
    keywords: ["trie", "prefix"],
    coreConcept: "A trie stores strings by shared prefixes.",
    takeaways: ["O(L) insert and search"],
    ...overrides,
  };
}

describe("storage-adapter", () => {
  describe("session CRUD", () => {
    it("saves and retrieves a session", async () => {
      const session = makeSession();
      await floraStorage.saveSession(session);
      const res = await floraStorage.getSession(session.id);
      expect(res.ok).toBe(true);
      expect(res.data?.id).toBe(session.id);
      expect(res.data?.mode).toBe("challenge");
    });

    it("lists sessions most-recently-updated first", async () => {
      const a = makeSession({ id: "a", updatedAt: "2024-01-01T00:00:00.000Z" });
      const b = makeSession({ id: "b", updatedAt: "2024-01-02T00:00:00.000Z" });
      await floraStorage.saveSession(a);
      await floraStorage.saveSession(b);
      const all = await floraStorage.listSessions();
      expect(all.data.map((s) => s.id)).toEqual(["b", "a"]);
    });

    it("deletes a session", async () => {
      const session = makeSession();
      await floraStorage.saveSession(session);
      await floraStorage.deleteSession(session.id);
      const res = await floraStorage.getSession(session.id);
      expect(res.data).toBeNull();
    });

    it("overwrites a session with the same id on save", async () => {
      const session = makeSession({ title: "old" });
      await floraStorage.saveSession(session);
      session.title = "renamed";
      await floraStorage.saveSession(session);
      const list = await floraStorage.listSessions();
      expect(list.data).toHaveLength(1);
      expect(list.data[0].title).toBe("renamed");
    });
  });

  describe("note CRUD", () => {
    it("saves, lists, and deletes notes", async () => {
      const note = makeNote();
      await floraStorage.saveNote(note);
      const list = await floraStorage.listNotes();
      expect(list.data).toHaveLength(1);
      const got = await floraStorage.getNote(note.id);
      expect(got.data?.title).toBe("Trie Notes");
      await floraStorage.deleteNote(note.id);
      expect((await floraStorage.listNotes()).data).toHaveLength(0);
    });

    it("updates a note's updatedAt", async () => {
      const note = makeNote({ updatedAt: "2024-01-01T00:00:00.000Z" });
      await floraStorage.saveNote(note);
      note.updatedAt = "2024-06-01T00:00:00.000Z";
      note.title = "Tries (updated)";
      await floraStorage.saveNote(note);
      const got = await floraStorage.getNote(note.id);
      expect(got.data?.title).toBe("Tries (updated)");
      expect(got.data?.updatedAt).toBe("2024-06-01T00:00:00.000Z");
    });
  });

  describe("resilience", () => {
    it("returns empty results when nothing exists", async () => {
      expect((await floraStorage.listSessions()).data).toEqual([]);
      expect((await floraStorage.listNotes()).data).toEqual([]);
      expect((await floraStorage.getNote("missing")).data).toBeNull();
      expect((await floraStorage.getSession("missing")).data).toBeNull();
    });

    it("tolerates corrupted JSON in localStorage", async () => {
      window.localStorage.setItem("flora:v1:sessions", "{not json");
      const res = await floraStorage.listSessions();
      expect(res.ok).toBe(false);
      expect(res.data).toEqual([]);
    });
  });
});
