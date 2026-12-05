"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, Layers, NotebookPen, Search } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Surface } from "@/components/ui/Surface";
import { NotebookView } from "@/components/notes/NotebookView";
import { RevisionCards } from "@/components/notes/RevisionCards";
import { floraStorage } from "@/lib/storage/storage-adapter";
import type { RevisionCard, StudyNote } from "@/lib/storage/types";

export default function NotesPage() {
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [cards, setCards] = useState<RevisionCard[]>([]);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"notebook" | "cards">("notebook");
  const [searchQuery, setSearchQuery] = useState("");
  const [storageError, setStorageError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const loadAll = async () => {
      const [notesRes, cardsRes] = await Promise.all([
        floraStorage.listNotes(),
        floraStorage.listCards(),
      ]);

      if (!notesRes.ok) setStorageError(notesRes.error ?? "Failed to load notes.");
      if (!cardsRes.ok) setStorageError(cardsRes.error ?? "Failed to load cards.");

      setNotes(notesRes.data);
      setCards(cardsRes.data);

      // Optional deep-link ?noteId=...
      const params = new URLSearchParams(window.location.search);
      const requestedId = params.get("noteId");
      if (requestedId && notesRes.data.some((n) => n.id === requestedId)) {
        setSelectedNoteId(requestedId);
      } else if (notesRes.data.length > 0) {
        setSelectedNoteId(notesRes.data[0].id);
      }
      setLoaded(true);
    };

    void loadAll();
  }, []);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.subject.toLowerCase().includes(q) ||
        n.keywords.some((k) => k.toLowerCase().includes(q)) ||
        n.coreConcept.toLowerCase().includes(q)
    );
  }, [notes, searchQuery]);

  const activeNote = useMemo(
    () =>
      filteredNotes.find((n) => n.id === selectedNoteId) ??
      filteredNotes[0] ??
      null,
    [filteredNotes, selectedNoteId]
  );

  const activeCards = useMemo(
    () => (activeNote ? cards.filter((c) => c.noteId === activeNote.id) : []),
    [cards, activeNote]
  );

  const handleSaveEdit = async (updated: StudyNote) => {
    const res = await floraStorage.saveNote(updated);
    if (!res.ok) {
      setStorageError(res.error ?? "Unable to save note changes.");
      return;
    }
    setStorageError(null);
    setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
  };

  const handleDeleteNote = async (id: string) => {
    const res = await floraStorage.deleteNote(id);
    if (!res.ok) {
      setStorageError(res.error ?? "Unable to delete note.");
      return;
    }
    setStorageError(null);
    const remaining = notes.filter((n) => n.id !== id);
    setNotes(remaining);
    setCards((prev) => prev.filter((c) => c.noteId !== id));
    setSelectedNoteId(remaining[0]?.id ?? null);
  };

  const handleToggleCardRevised = async (updatedCard: RevisionCard) => {
    const res = await floraStorage.updateCard(updatedCard);
    if (!res.ok) {
      setStorageError(res.error ?? "Unable to update revision card.");
      return;
    }
    setStorageError(null);
    setCards((prev) =>
      prev.map((c) => (c.id === updatedCard.id ? updatedCard : c))
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-[980px] flex-1 flex-col px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-soft)] pb-4">
        <div>
          <h1 className="font-heading text-[22px] font-semibold tracking-tight text-[var(--text-primary)]">
            My Notes
          </h1>
          <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
            Handwritten-style digital notebook and concise revision flashcards.
          </p>
        </div>
        <Badge tone="pink">
          {notes.length} {notes.length === 1 ? "note" : "notes"}
        </Badge>
      </header>

      {storageError && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-[var(--border-soft)] bg-[var(--accent-pink)]/50 px-4 py-2.5 text-[13px] text-[var(--text-primary)]"
        >
          {storageError}
        </div>
      )}

      {!loaded ? (
        <div className="mt-8 text-[14px] text-[var(--text-muted)]">
          Loading your study notebook...
        </div>
      ) : notes.length === 0 ? (
        <Surface paper className="mt-6 p-6 sm:p-8 space-y-3">
          <h2
            className="text-[26px] leading-tight text-[var(--text-primary)]"
            style={{ fontFamily: "var(--font-hand)" }}
          >
            Your notebook is waiting
          </h2>
          <p className="max-w-[540px] text-[14px] leading-relaxed text-[var(--text-muted)]">
            Complete a Binary Search Challenge run or have a study conversation
            in Learn, then click <strong>Save Study Notes</strong> to turn it
            into handwritten study pages and revision flashcards.
          </p>
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 text-[13.5px] font-medium text-white hover:bg-[var(--accent-primary-hover)] transition-colors"
          >
            <BookOpen className="h-4 w-4" />
            <span>Go to Learn</span>
          </Link>
        </Surface>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[250px_1fr]">
          {/* Topic search & note selector */}
          <aside className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Find notes by topic..."
                aria-label="Search notes by topic"
                className="w-full rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] py-2 pl-9 pr-3 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </div>

            <div className="space-y-1.5">
              {filteredNotes.length === 0 ? (
                <p className="px-2 py-3 text-[13px] text-[var(--text-muted)]">
                  No notes match &ldquo;{searchQuery}&rdquo;.
                </p>
              ) : (
                filteredNotes.map((n) => {
                  const selected = activeNote?.id === n.id;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => setSelectedNoteId(n.id)}
                      className={`w-full rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                        selected
                          ? "border-[var(--accent-lavender)] bg-[var(--bg-selected)]/70"
                          : "border-[var(--border-soft)] bg-[var(--bg-surface)] hover:bg-[var(--bg-selected)]/35"
                      }`}
                    >
                      <p className="text-[13.5px] font-medium text-[var(--text-primary)] truncate">
                        {n.title}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-[var(--text-muted)] truncate">
                        {n.subject} ·{" "}
                        {new Date(n.createdAt).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                        })}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Active Notebook / Revision Cards area */}
          {activeNote && (
            <div className="min-w-0 space-y-4">
              <div
                role="tablist"
                aria-label="Study view"
                className="inline-flex rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "notebook"}
                  onClick={() => setActiveTab("notebook")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors cursor-pointer ${
                    activeTab === "notebook"
                      ? "bg-[var(--bg-selected)] text-[var(--accent-primary)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <NotebookPen className="h-3.5 w-3.5" />
                  <span>Notebook Page</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "cards"}
                  onClick={() => setActiveTab("cards")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors cursor-pointer ${
                    activeTab === "cards"
                      ? "bg-[var(--bg-selected)] text-[var(--accent-primary)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>Revision Cards ({activeCards.length})</span>
                </button>
              </div>

              {activeTab === "notebook" ? (
                <NotebookView
                  note={activeNote}
                  onSaveEdit={handleSaveEdit}
                  onDelete={handleDeleteNote}
                />
              ) : (
                <RevisionCards
                  cards={activeCards}
                  onToggleRevised={handleToggleCardRevised}
                />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
