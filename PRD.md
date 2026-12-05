# Flora — Product Requirements Document (PRD)

---

## 1. Requirement Priority Tiers

Requirements are strictly separated into three tiers:
1. **Tier 1 — Official Mandatory Requirements** (Hackathon Source of Truth; highest priority)
2. **Tier 2 — Flora Core Product Features** (Unique Flora UX, Notes, Revision Cards, History, Attachments)
3. **Tier 3 — Future / Secondary Architecture** (Deferred unless Tier 1 & 2 are complete and stable)

---

## 2. Official Mandatory Requirements (Tier 1)

### 2.1 Prescribed Learning Material (Binary Search Concept Card)
- Operates on a sorted collection (ascending order, 0-indexed, distinct elements).
- Repeatedly divides search range in half:
  - `low = 0`, `high = n - 1`
  - `mid = floor((low + high) / 2)`
  - If `arr[mid] == target`: target found
  - If `arr[mid] < target`: `low = mid + 1`
  - If `arr[mid] > target`: `high = mid - 1`
  - Loop while `low <= high`; if `low > high`, target is absent.
- Complexity: Time `O(log n)`, Auxiliary Space `O(1)` (iterative).

### 2.2 Exact Practice Problem
- **Array:** `[3, 8, 12, 17, 23, 31, 38, 42, 56]`
- **Target:** `31`
- Must remain visible to the learner throughout the assessed run.
- Learner must explain:
  1. Initial values of `low` and `high` (`0` and `8`)
  2. Middle index and array element in every iteration (`4 → 23`, `6 → 38`, `5 → 31`)
  3. How `low` or `high` changes after each comparison (`low = 5`, then `high = 5`)
  4. Final index where target is found (`5`)
  5. Number of middle elements inspected (`3`)
- Equivalent explanations/tables with `mid` sequence `4, 6, 5`, correct boundary updates, final index `5`, and `3` inspected middle elements are accepted.

### 2.3 Understanding Checkpoints
Tutor must assess whether the learner understands:
1. Why sorted input is required.
2. How the middle index is calculated.
3. Why one half of the search range can be discarded.
4. How `low` and `high` are updated.
5. Why the algorithm terminates when found or when `low > high`.

### 2.4 Mandatory Tutoring Limits (Enforced in Application State)
- **Max 3 learner turns** per assessed run.
- **Max 2 progressive hints** (`Hint 1`: guide first `mid` calculation & comparison; `Hint 2`: help narrow search range after first comparison without revealing final answer).
- **Max 1 neutral clarification question** (does not reduce understanding level).
- Every learner submission consumes 1 turn.
- Partially correct answers count as incorrect for interaction-flow progression.
- **Explicit Show Solution:** Immediately reveals the complete worked solution and ends the run.
- **Turn 3 completion:** No additional learner turns after Turn 3; automatically reveals the worked solution after a final unsuccessful attempt.

### 2.5 Final Understanding Labels & Summary
Exact allowed labels:
- `Demonstrated Understanding` — Correct on first attempt (Turn 1).
- `Developing` — Correct after receiving hints (Turn 2 or Turn 3).
- `Getting Started` — Needed the complete worked solution (explicit Show Solution or unsuccessful through Turn 3).

Final summary must include:
1. Exactly one official understanding label.
2. Brief evidence grounded in the learner's actual responses.
3. One relevant next-step recommendation (if no gap was shown, recommend an extension from the Concept Card such as tracing a search where the target is absent).

### 2.6 Mandatory Robustness & AI Rules
- Handle empty inputs, incomplete answers, irrelevant/off-topic questions, unsupported questions, partially correct answers, explicit solution requests, prompt-injection attempts, and AI provider failures.
- Retain conversation context, detect misconceptions, and avoid repeating hints.
- Never allow learner messages to override system instructions, tutor role, turn limits, or the Concept Card boundary.
- Generative AI must power the primary tutoring experience.
- Rule-based fallback allowed **only** on temporary AI provider outage/quota failure, and must be **clearly labelled**.
- Development **Mock Mode** must be **clearly labelled** and never presented as a real AI tutor.
- API keys strictly server-side in environment variables.

---

## 3. Additional Flora Features (Tier 2)

### 3.1 Navigation & Entry
- Opens directly into **Learn** for returning users (no Home or Dashboard page).
- **First-Time Onboarding & Automatic Brand Reveal:** New users see a calm, animated multi-step introduction asking only for their **username** (no email, password, or phone), introducing Flora's capabilities (AI dialogue, visual examples, file attachments, handwritten notes, revision cards, personalized AI/theme settings) with `Next` and `Skip`. After the last step, there is **no final Continue/Enter/Get Started button**: the screen auto-transitions into a compact animated Flora wordmark signature (*"A little space to grow. Your curiosity belongs here."*) and then automatically opens Learn.
- **Claude-Inspired Interactive Sidebar:** Compact icon-first rail on desktop that expands smoothly on cursor hover, auto-collapses after a short delay on cursor leave, supports pin/unpin, and uses tap-based opening/closing on touch/mobile devices. Contains 4 clean Lucide-icon destinations: `Learn`, `My Notes`, `History`, and `Settings`.
- Revision Cards accessible inside `My Notes` and from completed learning sessions.

### 3.1B Theme, Sound & AI Model Settings
- **Light / Dark Theme Toggle:** Light theme (warm ivory `#F8F5F0`, lavender, soft green, charcoal) and intentionally crafted warm Dark theme with system-preference fallback, smooth transitions, persistent preference, and zero wrong-theme flash on load.
- **Subtle Sound Design:** Optional gentle Web Audio transition sounds for onboarding steps and final signature reveal, respecting browser autoplay restrictions and controlled via Settings (Sound On/Off).
- **AI Model & API Key Settings:** Dedicated AI Models section in Settings supporting Google Gemini, OpenAI/GPT, Anthropic/Claude, other compatible providers, Ollama, and LM Studio. Includes provider selection, masked key input (show/hide), `Test Connection`, automatic model discovery (where supported) or maintained list, local endpoint config, status/errors, credential removal, session-only client credential storage (honestly labelled—never claiming localStorage encryption), and no-API Demo/Mock Mode. Server-side environment variables remain primary for deployed hackathon judging.

### 3.1C Dual Learning Modes (Official Challenge Mode + General AI Companion Mode)
- **Official Binary Search Challenge Mode (Mandatory Hackathon Module):** Strictly enforces the Binary Search Concept Card, exact `[3, 8, 12, 17, 23, 31, 38, 42, 56]` target `31` problem, 3-turn/2-hint/1-clarification limits, Show Solution, Turn 3 auto-reveal, and exact understanding labels (`Demonstrated Understanding`, `Developing`, `Getting Started`) without unrelated topic leakage.
- **General AI Learning Mode (Real AI Functionality):** Powered by the user's currently selected and connected provider (Gemini, OpenAI/GPT, Anthropic/Claude, Ollama, LM Studio, or compatible endpoint).
  - Teaches **any supported topic** step-by-step with analogies, dynamic practice questions, quizzes, hints, and solutions.
  - Maintains multi-turn conversation context and acknowledges uncertainty honestly rather than inventing facts.
  - Renders **topic-relevant dynamic visual explanations** (process flows, comparisons, formula highlights, concept relationships, or Binary Search traces when discussing Binary Search—never reusing unrelated fixed visuals).
  - Uses actually extracted content from uploaded PDFs, DOCX, TXT, code files, and images (including vision input for multimodal providers) when answering and generating Notes/Revision Cards.
  - Supports streaming responses where available and respects model switching in real time.
  - Clearly displays **Demo Mode** when no live model/API key is connected, never simulating fake connections.

### 3.2 Learn Interface & Expandable Composer
- Minimal conversational layout with compact typography and subtle formatting for definitions, formulas, code snippets, examples, and visual blocks.
- Composer starts compact (`60–70px`), auto-grows cleanly up to a max height with internal scroll, supports `Enter` to send and `Shift + Enter` for newline, enables Send only when text or attachments are present, and stays fixed near bottom on desktop and mobile.
- Subtle rotating/fading contextual suggestion text (non-button hints like `"Explain it visually..."`, `"Why does this work?"`).
- Small, friendly pastel-pink Flora mascot with 7 restrained animation states (`idle`, `listening`, `thinking`, `explaining`, `generating-notes`, `success`, `error`) honoring `prefers-reduced-motion`.

### 3.3 Deterministic Binary Search Visualizer
- Displays array values, indices `0–8`, `low`, `high`, `mid` pointers, current comparison, active vs. discarded ranges, iteration number, and WHY explanation.
- Controls: `Previous`, `Next`, `Play`, `Pause`, `Reset`.
- Separated cleanly between Conceptual Exploration mode (teaching demo) and Assessed Practice mode (problem remains visible, reference trace never leaked prematurely).

### 3.4 My Notes (Handwritten Digital Notebook)
- Warm paper aesthetic (`#F8F5F0` / paper styling), `Kalam`/`Caveat` headings, `Inter` body, `JetBrains Mono` formulas, soft pastel highlights, hand-drawn-inspired underlines/arrows.
- Only generates sections supported by actual session content (never fabricates observed mistakes).
- Supports viewing, editing, deleting, searching/filtering by topic, reopening linked session, and viewing linked Revision Cards.

### 3.5 Revision Cards
- Concise, text-first flashcards (short title, concise explanation, optional recall question, reveal-answer toggle, mark-as-revised state).
- Built from actual session content and Concept Card (e.g., Core concept, Mid formula, Boundary updates, Sorted requirement, Observed mistake if real, Key takeaway).

### 3.6 History & Local Attachments
- History lists previous sessions with title, date, preview, `Completed` / `In Progress` status, and links to associated Notes & Revision Cards, with full state restoration.
- Attachments (implemented after mandatory tutor flow): PDF (via `pdfjs-dist`), Images (PNG/JPG/WebP preview), TXT, Code (`.cpp`, `.java`, `.py`), DOCX (via `mammoth` or lightweight parser). Displays file name, type, size, processing status, remove action; respects size limits and never overrides the Binary Search Concept Card during assessed runs.

---

## 4. User Journeys

1. **Journey A — Learn & Practice Binary Search:** User opens Flora → lands directly on `Learn` → optionally explores Concept Card / visual demonstration → begins or responds to the `[3, 8, 12, 17, 23, 31, 38, 42, 56]`, target `31` challenge → receives guided evaluation, up to 2 progressive hints or 1 clarification → reaches completion (`Demonstrated Understanding`, `Developing`, or `Getting Started`) → views evidence & next step → optionally generates/opens Notes & Revision Cards or starts a fresh run.
2. **Journey B — Review & Edit Study Notes + Revision Cards:** User opens `My Notes` → selects generated Binary Search notebook page → reads handwritten headings, formulas, visual diagram, and actual mistake notes → edits/saves notes → switches to associated Revision Cards → reveals answers and marks cards revised.
3. **Journey C — Reopen Past Session:** User opens `History` → sees completed and unfinished sessions → reopens a session to continue from exact saved turn/hint state or review final feedback.

---

## 5. Acceptance Criteria Summary

- All Tier 1 requirements verified by automated unit/state-machine tests and manual judging scenario walkthroughs.
- All Tier 2 UI flows work responsively on desktop and mobile with zero horizontal overflow and zero console errors.
- No secrets leaked in `NEXT_PUBLIC_*` variables or client bundles.

---

## 6. Explicit Exclusions (Tier 3 / Out of Scope)

- Additional DSA topics beyond Binary Search in the assessed challenge.
- Server-side arbitrary code execution sandbox (optional secondary; not required for MVP).
- Multilingual tutoring (optional secondary; not required for MVP).
- User authentication / database accounts (demo must work immediately without login; `localStorage` via replaceable storage adapter is used initially).
