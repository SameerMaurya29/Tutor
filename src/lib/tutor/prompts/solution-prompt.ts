export function buildSolutionPrompt(reason: "explicit" | "final-turn"): string {
  const lead =
    reason === "explicit"
      ? "The learner explicitly requested the worked solution. Reveal it clearly and warmly."
      : "The learner finished Turn 3 without completing the full correct trace. Automatically reveal the complete worked solution encouragingly.";

  return `${lead}

Provide the complete worked trace for Array [3, 8, 12, 17, 23, 31, 38, 42, 56], Target 31:
- Iteration 1: low=0, high=8, mid=4, arr[4]=23 < 31 -> update low = 5
- Iteration 2: low=5, high=8, mid=6, arr[6]=38 > 31 -> update high = 5
- Iteration 3: low=5, high=5, mid=5, arr[5]=31 == 31 -> Target found at index 5
- Summary: Target 31 found at index 5 after 3 middle elements inspected.

Return type "solution" and include completion with understanding "Getting Started", brief evidence from the learner's turns, and one next-step recommendation from the Concept Card.`;
}
