"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  Layers,
  NotebookPen,
  Paperclip,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Surface } from "@/components/ui/Surface";
import { floraStorage } from "@/lib/storage/storage-adapter";
import type {
  LearningSession,
  RevisionCard,
  StudyNote,
} from "@/lib/storage/types";

export default function HistoryPage() {
  const [sessions, setSessions] = useState<LearningSession[]>([]);
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [cards, setCards] = useState<RevisionCard[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  useEffect(() => {
    const loadHistory = async () => {
      const [sessRes, notesRes, cardsRes] = await Promise.all([
        floraStorage.listSessions(),
        floraStorage.listNotes(),
        floraStorage.listCards(),
      ]);

      if (!sessRes.ok) {
        setStorageError(sessRes.error ?? "Unable to load session history.");
      }

      setSessions(sessRes.data);
      setNotes(notesRes.data);
      setCards(cardsRes.data);
      setLoaded(true);
    };

    void loadHistory();
  }, []);

  const noteBySession = useMemo(() => {
    const map = new Map<string, StudyNote>();
    for (const n of notes) {
      map.set(n.sessionId, n);
    }
    return map;
  }, [notes]);

  const cardCountBySession = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of cards) {
      map.set(c.sessionId, (map.get(c.sessionId) ?? 0) + 1);
    }
    return map;
  }, [cards]);

  const handleDeleteSession = async (id: string) => {
    const res = await floraStorage.deleteSession(id);
    if (!res.ok) {
      setStorageError(res.error ?? "Failed to delete session.");
      return;
    }
    setSessions((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <div className="mx-auto flex w-full max-w-[860px] flex-1 flex-col px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-soft)] pb-4">
        <div>
          <h1 className="font-heading text-[22px] font-semibold tracking-tight text-[var(--text-primary)]">
            History
          </h1>
          <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
            Revisit past learning sessions, resume unfinished runs, and open
            linked notes.
          </p>
        </div>
        <Badge tone="neutral">
          {sessions.length} {sessions.length === 1 ? "session" : "sessions"}
        </Badge>
      </header>

      {storageError && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-[var(--border-soft)] bg-[var(--accent-pink)]/45 px-4 py-2.5 text-[13px]"
        >
          {storageError}
        </div>
      )}

      {!loaded ? (
        <p className="mt-6 text-[14px] text-[var(--text-muted)]">
          Loading saved sessions...
        </p>
      ) : sessions.length === 0 ? (
        <Surface className="mt-6 p-6 space-y-3">
          <p className="text-[14px] leading-relaxed text-[var(--text-muted)]">
            No saved conversations yet. Your Binary Search Challenge runs and
            General Study sessions will appear here automatically once you send
            a message.
          </p>
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 text-[13.5px] font-medium text-white hover:bg-[var(--accent-primary-hover)] transition-colors"
          >
            <BookOpen className="h-4 w-4" />
            <span>Start Learning</span>
          </Link>
        </Surface>
      ) : (
        <div className="mt-6 space-y-3">
          {sessions.map((sess) => {
            const linkedNote = noteBySession.get(sess.id);
            const cardCount = cardCountBySession.get(sess.id) ?? 0;
            const dateLabel = new Date(sess.updatedAt).toLocaleString(undefined, {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            });

            return (
              <Surface key={sess.id} className="p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-heading text-[16px] font-semibold text-[var(--text-primary)]">
                        {sess.title}
                      </h2>
                      <Badge
                        tone={
                          sess.status === "completed" ? "success" : "lavender"
                        }
                      >
                        {sess.status === "completed"
                          ? sess.tutorState.understanding ?? "Completed"
                          : "In Progress"}
                      </Badge>
                      <Badge tone="neutral">
                        {sess.mode === "challenge"
                          ? `Challenge · Turn ${sess.tutorState.turnCount}/3`
                          : "General Study"}
                      </Badge>
                    </div>
                    <p className="text-[12px] text-[var(--text-muted)]">
                      {dateLabel}
                      {sess.mode === "challenge" &&
                        ` · Hints ${sess.tutorState.hintCount}/2`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Link
                      href={`/?sessionId=${encodeURIComponent(sess.id)}`}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--bg-selected)] px-3 text-[12px] font-medium text-[var(--accent-primary)] hover:bg-[var(--accent-lavender)]/30 transition-colors"
                    >
                      <span>
                        {sess.status === "completed" ? "Review" : "Continue"}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>

                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleDeleteSession(sess.id)}
                      aria-label={`Delete ${sess.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {sess.preview && (
                  <p className="text-[13.5px] leading-relaxed text-[var(--text-muted)] line-clamp-2">
                    {sess.preview}
                  </p>
                )}

                {(linkedNote || cardCount > 0 || (sess.attachmentMeta && sess.attachmentMeta.length > 0)) && (
                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[var(--border-soft)]/70 text-[12px]">
                    {linkedNote && (
                      <Link
                        href={`/notes?noteId=${encodeURIComponent(linkedNote.id)}`}
                        className="inline-flex items-center gap-1.5 font-medium text-[var(--accent-primary)] hover:underline"
                      >
                        <NotebookPen className="h-3.5 w-3.5" />
                        <span>Study Note</span>
                      </Link>
                    )}

                    {cardCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                        <Layers className="h-3.5 w-3.5" />
                        <span>
                          {cardCount} revision {cardCount === 1 ? "card" : "cards"}
                        </span>
                      </span>
                    )}

                    {sess.attachmentMeta && sess.attachmentMeta.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                        <Paperclip className="h-3.5 w-3.5" />
                        <span>
                          {sess.attachmentMeta.map((a) => a.name).join(", ")}
                        </span>
                      </span>
                    )}
                  </div>
                )}
              </Surface>
            );
          })}
        </div>
      )}
    </div>
  );
}
