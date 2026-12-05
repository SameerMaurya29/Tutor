"use client";

import React, { useState } from "react";
import { Check, Eye, EyeOff, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { RevisionCard } from "@/lib/storage/types";

interface RevisionCardsProps {
  cards: RevisionCard[];
  onToggleRevised: (card: RevisionCard) => void;
}

export function RevisionCards({ cards, onToggleRevised }: RevisionCardsProps) {
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  if (cards.length === 0) {
    return (
      <p className="text-[13.5px] text-[var(--text-muted)]">
        No revision cards generated for this note yet.
      </p>
    );
  }

  const revisedCount = cards.filter((c) => c.revised).length;

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-[var(--text-muted)]">
          Text-first recall flashcards ·{" "}
          <strong className="font-medium text-[var(--text-primary)]">
            {revisedCount} of {cards.length} revised
          </strong>
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {cards.map((card) => {
          const isRevealed = Boolean(revealedIds[card.id]);
          return (
            <article
              key={card.id}
              className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors ${
                card.revised
                  ? "border-[var(--success-border)] bg-[var(--bg-success)]/45"
                  : "border-[var(--border-soft)] bg-[var(--bg-surface)]"
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-heading text-[14.5px] font-semibold text-[var(--text-primary)]">
                    {card.title}
                  </h3>
                  {card.revised && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-success)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)] border border-[var(--success-border)]">
                      <Check className="h-3 w-3" />
                      Revised
                    </span>
                  )}
                </div>

                {card.recallQuestion && (
                  <p className="text-[13.5px] font-medium leading-relaxed text-[var(--text-primary)]">
                    {card.recallQuestion}
                  </p>
                )}

                {isRevealed ? (
                  <div className="mt-2 space-y-1.5 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3 text-[13px] leading-relaxed">
                    <p className="text-[var(--text-primary)]">{card.answer}</p>
                    {card.explanation && (
                      <p className="text-[12px] text-[var(--text-muted)]">
                        {card.explanation}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-[12px] italic text-[var(--text-muted)]">
                    Try answering in your head first, then reveal.
                  </p>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-soft)]/70">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => toggleReveal(card.id)}
                >
                  {isRevealed ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>Hide</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span>Reveal answer</span>
                    </>
                  )}
                </Button>

                <Button
                  size="sm"
                  variant={card.revised ? "ghost" : "subtle"}
                  onClick={() =>
                    onToggleRevised({ ...card, revised: !card.revised })
                  }
                >
                  {card.revised ? (
                    <>
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Unmark</span>
                    </>
                  ) : (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Mark revised</span>
                    </>
                  )}
                </Button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
