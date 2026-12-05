# Flora — Project Overview

**Product Name:** Flora  
**Tagline:** *Learn gently. Understand deeply.*  
**Challenge Alignment:** *The AI Learning Companion — Teach, Don't Tell*

---

## 1. Product Overview

Flora is an interactive, AI-powered learning companion designed to teach computer science concepts through guided dialogue, progressive hints, deterministic visual traces, structured practice, and reflective study artifacts.

Rather than functioning as a generic chatbot that immediately hands out final answers, Flora guides learners through the complete learning cycle:

**Ask → Understand → Explore → Practice → Evaluate → Save Notes → Revise**

---

## 2. Product Vision

Flora combines the calm, minimal feel of a modern study tool with a disciplined Socratic tutoring engine:

- **Teach, don't tell:** Help students understand *what* a concept means, *how* it works, *why* it works, *where* misconceptions occur, and *how* to trace solutions independently.
- **Calm academic identity:** Warm ivory paper tones, soft lavender accents, compact typography, and a small, gentle pastel-pink companion mascot that stays out of the way of learning.
- **Lasting study artifacts:** Automatically distill completed sessions into handwritten-style digital notebook pages (**My Notes**) and concise, text-first **Revision Cards**, backed by browsable **History**.

---

## 3. Official Challenge Objective (Highest Priority)

The hackathon problem statement (**The AI Learning Companion — Teach, Don't Tell**) mandates a focused, verifiable tutoring experience grounded exclusively in the supplied **Binary Search Concept Card**:

- **Learning Objective:** The learner should be able to explain how Binary Search works on a sorted array, trace changes to search boundaries (`low`, `high`, `mid`), and identify the target's position.
- **Assessed Practice Problem:**
  - Array (0-indexed, ascending, distinct): `[3, 8, 12, 17, 23, 31, 38, 42, 56]`
  - Target: `31`
  - Reference trace:
    - Iteration 1: `low = 0, high = 8, mid = 4, arr[4] = 23` → target is greater; `low = 5`
    - Iteration 2: `low = 5, high = 8, mid = 6, arr[6] = 38` → target is smaller; `high = 5`
    - Iteration 3: `low = 5, high = 5, mid = 5, arr[5] = 31` → target found at index `5` (`3` middle elements inspected)
- **Strict Policy Enforcement:** Turn limits (max 3 learner turns), hint limits (max 2 progressive hints), clarification limits (max 1 neutral clarification), explicit "Show Solution" handling, automatic solution reveal after Turn 3 failure, and official understanding labels (`Demonstrated Understanding`, `Developing`, `Getting Started`) are enforced deterministically by application code—never delegated solely to the LLM.

---

## 4. User Experience & Main Features

1. **Learn (Primary Entry Screen):** Opens directly into a calm conversational workspace with the Binary Search practice problem visible throughout assessment, an expandable composer, subtle contextual suggestions, and the animated Flora mascot.
2. **Visual Learning Engine:** Deterministic React Binary Search array/pointer visualizer (`low`, `high`, `mid`, eliminated range, step controls) separated cleanly from the assessment flow so answers are never leaked prematurely.
3. **AI Tutor Engine:** Provider-independent server-side AI integration (`GeminiProvider`, `OpenAICompatibleProvider`, and clearly labelled development `MockProvider` + temporary-outage fallback) validated with Zod schemas and prompt-injection safeguards.
4. **My Notes (Handwritten Digital Notebook):** Warm paper-styled study notes generated from actual session dialogue and observed mistakes, featuring selective handwriting headings (`Kalam`/`Caveat`), readable body (`Inter`), mono formulas (`JetBrains Mono`), and Binary Search visual blocks.
5. **Revision Cards:** Concise, text-first flashcards with reveal-answer and mark-as-revised interactions accessible from My Notes and completed sessions.
6. **History & Attachments:** LocalStorage-backed session persistence (with clean storage abstraction) to reopen sessions, plus honest, local client-side attachment parsing (PDF, TXT, code, images, DOCX) implemented after core tutoring is verified.

---

## 5. Project Boundaries

### In Scope (Mandatory First, Then Flora Enhancements)
- Binary Search Concept Card and the exact supplied practice problem as the sole assessed curriculum.
- Full application-state enforcement of tutoring limits, evaluation, evidence, and understanding labels.
- Server-side generative AI integration with server-only API keys.
- Flora Design System, Learn chat, deterministic Binary Search visualizer, My Notes, Revision Cards, History, and safe local attachments.

### Explicit Exclusions
- Unrelated DSA topics, external datasets, or additional assessed lessons.
- Fake analytics, leaderboards, decorative dashboards, or separate Home/Dashboard landing pages.
- Unsandboxed execution of arbitrary user code on the application server.
- Exposing API keys in frontend bundles or relying on hard-coded decision trees as the primary tutor.
- Presenting Mock Mode as a real generative AI tutor.

---

## 6. Success Criteria

- Opens directly into **Learn** with Flora's exact colour tokens and compact typography.
- Generative AI powers primary tutoring, grounded strictly in the Binary Search Concept Card.
- All 6 mandatory judging scenarios (1st-attempt pass, hint-assisted pass, 3-turn fail + auto-reveal, explicit Show Solution, off-topic redirect, prompt-injection block) and edge cases pass reliably.
- Notes, Revision Cards, and History accurately reflect real session data and persist across refreshes.
- Automated unit/state-machine tests and build checks pass, and the deployed app works without login.
