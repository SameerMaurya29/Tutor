"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { MessageContent } from "@/components/chat/MessageContent";
import { MarkdownRenderer } from "@/components/chat/MarkdownRenderer";
import { MermaidDiagram } from "@/components/visualizer/MermaidDiagram";
import { DynamicVisualRenderer } from "@/components/visualizer/DynamicVisualRenderer";
import type { StudyNote } from "@/lib/storage/types";

interface NotebookViewProps {
  note: StudyNote;
  onSaveEdit: (updated: StudyNote) => void;
  onDelete: (id: string) => void;
}

/**
 * True when the note body already carries diagrams inline (a <flora-visual>
 * block or a ```mermaid fence). In that case the legacy single-diagram
 * sections are skipped so the same diagram isn't shown twice.
 */
function noteHasInlineDiagram(note: StudyNote): boolean {
  const body = `${note.coreConcept}\n${note.stepByStepExample ?? ""}`;
  return /<flora-visual>|```mermaid/i.test(body);
}

function HandDrawnUnderline() {
  return (
    <svg
      viewBox="0 0 220 10"
      fill="none"
      aria-hidden="true"
      className="mt-0.5 h-2.5 w-44 text-[var(--accent-lavender)]"
    >
      <path
        d="M2 6.5C48 2.5 132 2 218 6"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function HandSectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3
      className="inline-block text-[22px] leading-snug text-[var(--text-primary)] decoration-[var(--accent-pink)]"
      style={{ fontFamily: "var(--font-hand)" }}
    >
      <span className="rounded-sm bg-[var(--accent-pink)]/65 px-1.5 py-0.5">
        {children}
      </span>
    </h3>
  );
}

export function NotebookView({
  note,
  onSaveEdit,
  onDelete,
}: NotebookViewProps) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [draftTitle, setDraftTitle] = useState(note.title);
  const [draftConcept, setDraftConcept] = useState(note.coreConcept);
  const [draftFormula, setDraftFormula] = useState(note.formulaOrLogic ?? "");
  const [draftExample, setDraftExample] = useState(note.stepByStepExample ?? "");
  const [draftTakeaways, setDraftTakeaways] = useState(
    note.takeaways.join("\n")
  );

  const hasInlineDiagram = noteHasInlineDiagram(note);

  const startEditing = () => {
    setDraftTitle(note.title);
    setDraftConcept(note.coreConcept);
    setDraftFormula(note.formulaOrLogic ?? "");
    setDraftExample(note.stepByStepExample ?? "");
    setDraftTakeaways(note.takeaways.join("\n"));
    setEditing(true);
    setConfirmDelete(false);
  };

  const handleSave = () => {
    const cleanedTakeaways = draftTakeaways
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    onSaveEdit({
      ...note,
      title: draftTitle.trim() || note.title,
      coreConcept: draftConcept.trim() || note.coreConcept,
      formulaOrLogic: draftFormula.trim() || undefined,
      stepByStepExample: draftExample.trim() || undefined,
      takeaways:
        cleanedTakeaways.length > 0 ? cleanedTakeaways : note.takeaways,
      updatedAt: new Date().toISOString(),
    });
    setEditing(false);
  };

  const formattedDate = new Date(note.createdAt).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <article className="flora-paper rounded-2xl border border-[var(--border-soft)] p-5 sm:p-7 space-y-6">
      {/* Top metadata & actions */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-soft)] pb-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="pink">{note.subject}</Badge>
            <span className="text-[12px] text-[var(--text-muted)]">
              {formattedDate}
            </span>
          </div>

          {editing ? (
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              aria-label="Note title"
              className="mt-1 w-full rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] px-3 py-1.5 text-[22px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              style={{ fontFamily: "var(--font-hand)" }}
            />
          ) : (
            <div>
              <h2
                className="text-[26px] sm:text-[29px] leading-tight text-[var(--text-primary)]"
                style={{ fontFamily: "var(--font-hand)" }}
              >
                {note.title}
              </h2>
              <HandDrawnUnderline />
            </div>
          )}

          {note.keywords.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {note.keywords.map((kw) => (
                <span
                  key={kw}
                  className="rounded-md bg-[var(--bg-selected)]/65 px-2 py-0.5 text-[11px] font-medium text-[var(--accent-primary)]"
                >
                  #{kw}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!editing ? (
            <>
              <Link
                href={`/?sessionId=${encodeURIComponent(note.sessionId)}`}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-soft)] bg-[var(--bg-surface)] px-2.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-selected)]/45 transition-colors"
              >
                <span>Open session</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>

              <Button size="sm" variant="secondary" onClick={startEditing}>
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit</span>
              </Button>

              {confirmDelete ? (
                <div className="inline-flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => onDelete(note.id)}
                  >
                    Confirm delete
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setConfirmDelete(true)}
                  aria-label="Delete note"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </>
          ) : (
            <>
              <Button size="sm" variant="primary" onClick={handleSave}>
                <Check className="h-3.5 w-3.5" />
                <span>Save changes</span>
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setEditing(false)}
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Core Concept */}
      <section className="space-y-2">
        <HandSectionTitle>Core Idea</HandSectionTitle>
        {editing ? (
          <textarea
            rows={3}
            value={draftConcept}
            onChange={(e) => setDraftConcept(e.target.value)}
            aria-label="Core concept"
            className="w-full rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-3 text-[14.5px] leading-relaxed text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
          />
        ) : (
          <MessageContent content={note.coreConcept} />
        )}
      </section>

      {/* Definitions (only if present) */}
      {note.definitions && note.definitions.length > 0 && (
        <section className="space-y-2.5">
          <HandSectionTitle>Key Terms</HandSectionTitle>
          <dl className="grid gap-2 sm:grid-cols-2">
            {note.definitions.map((def, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)]/80 px-3.5 py-2.5"
              >
                <dt
                  className="text-[13px] font-semibold text-[var(--accent-primary)]"
                  style={{ fontFamily: "var(--font-mono)" }}
                >
                  {def.term}
                </dt>
                <dd className="mt-0.5 text-[13.5px] leading-relaxed text-[var(--text-primary)]">
                  {def.meaning}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {/* Formula / Key Logic */}
      {(note.formulaOrLogic || editing) && (
        <section className="space-y-2">
          <HandSectionTitle>Formula &amp; Logic</HandSectionTitle>
          {editing ? (
            <textarea
              rows={5}
              value={draftFormula}
              onChange={(e) => setDraftFormula(e.target.value)}
              aria-label="Formula or key logic"
              className="w-full rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-3 text-[13px] leading-relaxed text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              style={{ fontFamily: "var(--font-mono)" }}
            />
          ) : note.formulaIsMath ? (
            <div className="overflow-x-auto rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] px-4 py-3">
              <MarkdownRenderer content={note.formulaOrLogic ?? ""} />
            </div>
          ) : (
            <pre
              className="overflow-x-auto rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] px-4 py-3 text-[13px] leading-relaxed text-[var(--text-primary)]"
              style={{ fontFamily: "var(--font-mono)" }}
            >
              <code>{note.formulaOrLogic}</code>
            </pre>
          )}
        </section>
      )}

      {/* Visual Explanation (legacy fallback for notes saved before inline
          diagrams were preserved — skipped when the body already shows them) */}
      {!hasInlineDiagram && note.visual && (
        <section className="space-y-2.5">
          <HandSectionTitle>Visual Walkthrough</HandSectionTitle>
          <DynamicVisualRenderer visual={note.visual} />
        </section>
      )}

      {/* Diagram (rendered properly, or never shown as raw Mermaid syntax) */}
      {!hasInlineDiagram && note.mermaidChart && (
        <section className="space-y-2.5">
          <HandSectionTitle>Diagram</HandSectionTitle>
          <MermaidDiagram chart={note.mermaidChart} />
        </section>
      )}

      {/* Step-by-step example */}
      {(note.stepByStepExample || editing) && (
        <section className="space-y-2">
          <HandSectionTitle>Worked Example</HandSectionTitle>
          {editing ? (
            <textarea
              rows={4}
              value={draftExample}
              onChange={(e) => setDraftExample(e.target.value)}
              aria-label="Worked example"
              className="w-full rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-3 text-[14px] leading-relaxed text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
            />
          ) : (
            <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)]/85 px-4 py-3">
              <MessageContent content={note.stepByStepExample ?? ""} />
            </div>
          )}
        </section>
      )}

      {/* Observed Mistakes (strictly omitted if none observed) */}
      {note.observedMistakes && note.observedMistakes.length > 0 && (
        <section className="space-y-2">
          <HandSectionTitle>Mistakes to Watch</HandSectionTitle>
          <div className="space-y-2">
            {note.observedMistakes.map((item, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[var(--border-soft)] bg-[var(--accent-pink)]/35 px-4 py-3 text-[14px] leading-relaxed"
              >
                <p className="font-medium text-[var(--text-primary)]">
                  Observed: {item.mistake}
                </p>
                <p className="mt-1 text-[var(--text-muted)]">
                  Correction: {item.correction}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Takeaways */}
      {(note.takeaways.length > 0 || editing) && (
        <section className="space-y-2">
          <HandSectionTitle>Key Takeaways</HandSectionTitle>
          {editing ? (
            <textarea
              rows={3}
              value={draftTakeaways}
              onChange={(e) => setDraftTakeaways(e.target.value)}
              aria-label="Key takeaways, one per line"
              className="w-full rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-3 text-[14px] leading-relaxed text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
            />
          ) : (
            <ul className="space-y-1.5 pl-1">
              {note.takeaways.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-[14.5px] leading-relaxed text-[var(--text-primary)]"
                >
                  <span
                    className="mt-1 text-[var(--accent-primary)] font-bold"
                    style={{ fontFamily: "var(--font-hand)" }}
                  >
                    →
                  </span>
                  <div className="min-w-0 flex-1">
                    <MarkdownRenderer content={item} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </article>
  );
}
