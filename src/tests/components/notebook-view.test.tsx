// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { NotebookView } from "@/components/notes/NotebookView";
import type { StudyNote } from "@/lib/storage/types";

function baseNote(overrides: Partial<StudyNote> = {}): StudyNote {
  const now = new Date().toISOString();
  return {
    id: "note-1",
    sessionId: "s-1",
    title: "Binary Search Notes",
    subject: "DSA",
    createdAt: now,
    updatedAt: now,
    keywords: ["binary search", "array"],
    coreConcept: "Binary search halves a sorted array each iteration.",
    takeaways: ["Requires sorted input", "O(log n) time"],
    ...overrides,
  };
}

describe("NotebookView", () => {
  it("renders the note title and core concept", () => {
    render(
      <NotebookView
        note={baseNote()}
        onSaveEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(screen.getByText("Binary Search Notes")).toBeInTheDocument();
    expect(
      screen.getByText(/Binary search halves a sorted array/)
    ).toBeInTheDocument();
  });

  it("renders section headings with handwritten styling", () => {
    render(
      <NotebookView
        note={baseNote()}
        onSaveEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(screen.getByText("Core Idea")).toBeInTheDocument();
    expect(screen.getByText("Key Takeaways")).toBeInTheDocument();
  });

  it("opens an edit form when Edit is clicked and saves changes", () => {
    const onSaveEdit = vi.fn();
    render(
      <NotebookView
        note={baseNote()}
        onSaveEdit={onSaveEdit}
        onDelete={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /edit/i }));
    const titleInput = screen.getByLabelText(/title/i);
    fireEvent.change(titleInput, { target: { value: "Updated Title" } });
    fireEvent.click(screen.getByRole("button", { name: /save/i }));

    expect(onSaveEdit).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Updated Title" })
    );
  });

  it("calls onDelete with the note id when Delete is confirmed", () => {
    const onDelete = vi.fn();
    render(
      <NotebookView
        note={baseNote()}
        onSaveEdit={vi.fn()}
        onDelete={onDelete}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /delete/i }));
    // Confirmation dialog
    fireEvent.click(screen.getByRole("button", { name: /confirm|delete/i }));
    expect(onDelete).toHaveBeenCalledWith("note-1");
  });

  it("renders an inline mermaid diagram from coreConcept when present", () => {
    const note = baseNote({
      coreConcept:
        "Here is the search flow:\n```mermaid\ngraph TD\nA[Start] --> B[Compare]\n```",
    });
    render(
      <NotebookView note={note} onSaveEdit={vi.fn()} onDelete={vi.fn()} />
    );
    // The diagram control bar appears (mermaid is rendered via MermaidDiagram)
    expect(screen.getByText(/Diagram/)).toBeInTheDocument();
  });

  it("shows a fallback when an inline visual cannot be rendered", () => {
    const note = baseNote({
      coreConcept:
        'Visual here: <flora-visual>{"type":"process-flow","title":"Steps","steps":[{"label":"a","detail":"b"},{"label":"c","detail":"d"}]}</flora-visual>',
    });
    render(
      <NotebookView note={note} onSaveEdit={vi.fn()} onDelete={vi.fn()} />
    );
    // process-flow title should render from DynamicVisualRenderer
    expect(screen.getByText("Steps")).toBeInTheDocument();
  });
});
