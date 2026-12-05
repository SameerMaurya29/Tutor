// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ChallengeStepGuide } from "@/components/visualizer/ChallengeStepGuide";
import { createInitialTutorSessionState } from "@/lib/tutor/policy";
import type { TutorSessionState } from "@/lib/tutor/types";

const STAGE_LABELS = [
  "Initial low & high",
  "Calculate mid",
  "Compare arr[mid]",
  "Update a boundary",
  "Final index",
  "Elements inspected",
];

function stateWith(turns: TutorSessionState["learnerTurns"]): TutorSessionState {
  return { ...createInitialTutorSessionState(), learnerTurns: turns };
}

describe("ChallengeStepGuide", () => {
  it("renders exactly six guided stages", () => {
    render(<ChallengeStepGuide tutorState={createInitialTutorSessionState()} />);
    expect(screen.getByLabelText("Binary Search guided steps")).toBeInTheDocument();
    expect(screen.getByText(/Step 1 of 6/)).toBeInTheDocument();
  });

  it("starts on the first stage when no turns have been made", () => {
    render(<ChallengeStepGuide tutorState={createInitialTutorSessionState()} />);
    // Stage 1 button has aria-current="step"
    const buttons = screen.getAllByRole("button");
    const stepButton = buttons.find(
      (b) => b.getAttribute("aria-current") === "step"
    );
    expect(stepButton).toBeTruthy();
    expect(stepButton?.textContent).toContain("1");
  });

  it("shows navigation buttons with aria-labels", () => {
    render(<ChallengeStepGuide tutorState={createInitialTutorSessionState()} />);
    expect(screen.getByLabelText("Previous step")).toBeInTheDocument();
    expect(screen.getByLabelText("Next step")).toBeInTheDocument();
  });

  it("advances to the next stage when Next is clicked", () => {
    render(<ChallengeStepGuide tutorState={createInitialTutorSessionState()} />);
    const next = screen.getByLabelText("Next step");
    fireEvent.click(next);
    expect(screen.getByText(/Step 2 of 6/)).toBeInTheDocument();
  });

  it("does not go below stage 1", () => {
    render(<ChallengeStepGuide tutorState={createInitialTutorSessionState()} />);
    const prev = screen.getByLabelText("Previous step");
    expect(prev).toBeDisabled();
  });

  it("marks stages complete based on the learner's actual trace", () => {
    const fullTrace =
      "low=0 high=8, mid=4 arr[4]=23<31 so low=5, mid=6 arr[6]=38>31 so high=5, mid=5 arr[5]=31 found at index 5. inspected 3 middle elements.";
    render(
      <ChallengeStepGuide
        tutorState={stateWith([{ turn: 1, text: fullTrace, correctness: "correct" }])}
      />
    );
    // All stage badges should be checkmarks (no numbered badges for incomplete)
    const numberedBadges = screen
      .getAllByRole("button")
      .filter((b) => /^\d+$/.test(b.textContent?.trim() || ""));
    expect(numberedBadges.length).toBe(0);
  });

  it("never reveals the actual trace values in the guidance text", () => {
    render(<ChallengeStepGuide tutorState={createInitialTutorSessionState()} />);
    const text = screen
      .getByLabelText("Binary Search guided steps")
      .textContent || "";
    // Must not leak the deterministic mid sequence or final index
    expect(text).not.toMatch(/\bmid\s*=\s*4\b/);
    expect(text).not.toMatch(/\bindex\s*5\b/);
  });

  it("renders all six stage labels in the stepper", () => {
    render(<ChallengeStepGuide tutorState={createInitialTutorSessionState()} />);
    const buttons = screen.getAllByRole("button");
    const allText = buttons.map((b) => b.textContent || "").join(" ");
    for (const label of STAGE_LABELS) {
      expect(allText).toContain(label);
    }
  });
});
