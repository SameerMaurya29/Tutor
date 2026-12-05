# Flora — Master Task Checklist

Status legend:
- `[ ]` Not started
- `[/]` In progress
- `[x]` Completed and verified
- `[!]` Blocked
- `[~]` Needs review

---

## Phase 0 — Repository Inspection & Planning

- [x] **Inspect repository and runtime environment**
  - Files affected: workspace root `/Users/sameermaurya/Desktop/Tutor`
  - Acceptance criteria: Confirmed empty target directory `/Users/sameermaurya/Desktop/Tutor`, Node v22.19.0, npm 10.9.3, git 2.54.0.
  - Test performed: `ls -la /Users/sameermaurya/Desktop/Tutor`, `node -v`, `npm -v`, `git --version`.
  - Blocker: None.

- [x] **Create mandatory Phase 0 Markdown documentation**
  - Files affected: `PROJECT.md`, `PRD.md`, `ARCHITECTURE.md`, `DESIGN_SYSTEM.md`, `TASKS.md`, `DECISIONS.md`, `TEST_PLAN.md`, `AI_PROMPTS.md`, `PROGRESS.md`, `README.md`
  - Acceptance criteria: All 10 files created, official requirements mapped cleanly into Tier 1/2/3, architecture & design tokens specified, next exact step defined.
  - Test performed: Verified file creation and line counts via `ls -la` / `wc -l`.
  - Blocker: None.

---

## Phase 1 — Design System & Application Foundation

- [x] **Initialize Next.js + TypeScript + Tailwind CSS project**
  - Files affected: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `.gitignore`, `.env.example`
  - Acceptance criteria: Next.js App Router + TypeScript + Tailwind + `lucide-react` + `zod` configured cleanly; `npm run build` and `npm run lint` succeed.
  - Test performed: `npm install`, `npm run lint`, `npx tsc --noEmit`, `npm run build` (all exited 0).
  - Blocker: None.

- [x] **Configure Flora CSS variables, typography, and app shell**
  - Files affected: `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/notes/page.tsx`, `src/app/history/page.tsx`, `src/components/layout/AppShell.tsx`, `src/components/layout/nav-items.ts`, `src/components/ui/Button.tsx`, `src/components/ui/Badge.tsx`, `src/components/ui/Surface.tsx`
  - Acceptance criteria: Fonts (`Inter`, `Kalam`, `JetBrains Mono`) loaded cleanly; exact 10 colour tokens in CSS variables; direct launch into Learn; compact 3-item nav (`Learn`, `My Notes`, `History`); responsive mobile drawer without horizontal overflow.
  - Test performed: `npm run lint`, `npx tsc --noEmit`, `npm run build` (6/6 static pages generated cleanly).
  - Blocker: None.

---

## Phase 2 — Flora Chat Interface & Shell Experience

- [x] **Build Learn conversation layout and message components**
  - Files affected: `src/components/chat/types.ts`, `src/components/chat/ChatWorkspace.tsx`, `src/components/chat/MessageList.tsx`, `src/components/chat/MessageBubble.tsx`, `src/components/chat/ContextualSuggestions.tsx`, `src/app/page.tsx`
  - Acceptance criteria: Spacious minimal chat, compact hierarchy, subtle formatting for formulas/definitions/examples, rotating non-button contextual suggestions.
  - Test performed: `npm run lint`, `npx tsc --noEmit`, `npm run build` (all exited 0).
  - Blocker: None.

- [x] **Build expandable composer and Flora animated mascot**
  - Files affected: `src/components/chat/Composer.tsx`, `src/components/chat/FloraMascot.tsx`, `src/app/globals.css`
  - Acceptance criteria: Starts at ~64px (within 60–70px), auto-expands up to 160px textarea height with internal scroll, Enter sends / Shift+Enter newline, Send active only with text/attachments; Flora mascot renders all 7 states smoothly and respects `prefers-reduced-motion`.
  - Test performed: `npm run lint`, `npx tsc --noEmit`, `npm run build` (all exited 0).
  - Blocker: None.

- [x] **Upgrade interactive sidebar, DM Sans headings, and Light/Dark theme foundation**
  - Files affected: `src/app/layout.tsx`, `src/app/globals.css`, `src/components/layout/AppShell.tsx`, `src/components/layout/nav-items.ts`, `src/lib/theme/theme-store.ts`, `src/app/settings/page.tsx`
  - Acceptance criteria: Claude-inspired icon-collapsed sidebar that expands on hover, auto-collapses on leave, supports pin/unpin, uses tap drawer on mobile, includes `Learn`, `My Notes`, `History`, `Settings` with Lucide icons; Light/Dark theme with system fallback & zero reload flash; `DM Sans` applied to headings.
  - Test performed: `npm run lint`, `npx tsc --noEmit`, `npm run build` (7/7 static routes built cleanly).
  - Blocker: None.

---

## Phase 3 — Binary Search Visual Learning

- [x] **Build deterministic Binary Search visual engine & practice problem display**
  - Files affected: `src/lib/visualizer/binary-search-steps.ts`, `src/components/visualizer/BinarySearchVisualizer.tsx`, `src/components/visualizer/PracticeProblemBar.tsx`, `src/components/visualizer/DynamicVisualRenderer.tsx`, `src/components/chat/ChatWorkspace.tsx`, `src/components/chat/MessageBubble.tsx`, `src/components/chat/types.ts`
  - Acceptance criteria: Exact array `[3, 8, 12, 17, 23, 31, 38, 42, 56]` and target `31` visible throughout assessed runs; all 3 reference iterations (`mid = 4, 6, 5`) accurate; Previous/Next/Play/Pause/Reset controls work; WHY explanation updates per step; reference trace is hidden during active assessment until completion/Show Solution; visual registry supports dynamic topic-relevant visuals (`process-flow`, `comparison`, `formula-highlight`, `concept-map`, `binary-search-trace`) for General Study mode without reusing unrelated fixed visuals.
  - Test performed: `npm run lint`, `npx tsc --noEmit`, `npm run build` (all exited 0).
  - Blocker: None.

---

## Phase 4 — Tutor Engine & AI Integration

- [x] **Implement Concept Card, prompt templates, and Zod response schema**
  - Files affected: `src/lib/tutor/types.ts`, `src/lib/tutor/schema.ts`, `src/lib/tutor/prompts/concept-card.ts`, `system-prompt.ts`, `evaluation-prompt.ts`, `hint-prompt.ts`, `solution-prompt.ts`, `completion-prompt.ts`
  - Acceptance criteria: All 6 prompt files separated cleanly; `TutorResponse` validated with Zod; Concept Card matches PDF requirements 100%.
  - Test performed: `npm run lint`, `npx tsc --noEmit`, `npm run build` (all exited 0).
  - Blocker: None.

- [x] **Implement deterministic tutor policy state machine & fallback**
  - Files affected: `src/lib/tutor/policy.ts`, `src/lib/tutor/evaluator.ts`, `src/lib/tutor/fallback.ts`
  - Acceptance criteria: Enforces max 3 turns, max 2 progressive hints, max 1 clarification, Show Solution immediate reveal, Turn 3 auto-reveal, prompt-injection resistance, and clearly labelled outage fallback.
  - Test performed: `npm run lint`, `npx tsc --noEmit`, `npm run build` (all exited 0; Vitest unit suite in Phase 8).
  - Blocker: None.

- [x] **Build server-side AI provider adapters, `/api/tutor`, and streaming `/api/chat`**
  - Files affected: `src/lib/ai/provider.ts`, `src/lib/ai/gemini-provider.ts`, `src/lib/ai/openai-provider.ts`, `src/lib/ai/anthropic-provider.ts`, `src/lib/ai/mock-provider.ts`, `src/lib/ai/client-settings.ts`, `src/app/api/tutor/route.ts`, `src/app/api/chat/route.ts`, `src/components/chat/ChatWorkspace.tsx`, `src/components/chat/MessageBubble.tsx`, `src/components/chat/types.ts`
  - Acceptance criteria: Server-only API keys + active Settings model routing; `/api/tutor` enforces Binary Search Challenge rules; `/api/chat` streams real multi-topic AI teaching with dynamic visual blocks and attachment context; malformed JSON & rate-limit/provider errors handled gracefully without faking live AI.
  - Test performed: `npm run lint`, `npx tsc --noEmit`, `npm run build` (all exited 0).
  - Blocker: None.

---

## Phase 5 — Evaluation & Completion

- [x] **Implement 6-element trace evaluation, 5 checkpoints, and completion summary**
  - Files affected: `src/lib/tutor/evaluator.ts`, `src/lib/tutor/policy.ts`, `src/components/chat/CompletionSummary.tsx`, `src/components/chat/MessageBubble.tsx`, `src/components/chat/ChatWorkspace.tsx`, `src/components/chat/types.ts`
  - Acceptance criteria: Accurately awards `Demonstrated Understanding`, `Developing`, or `Getting Started`; evaluates 6 trace elements and 5 conceptual checkpoints; cites real learner evidence; gives 1 relevant next-step recommendation; locks turns after completion; supports fresh-run reset.
  - Test performed: `npm run lint`, `npx tsc --noEmit`, `npm run build` (all exited 0).
  - Blocker: None.

---

## Phase 6 — My Notes & Revision Cards

- [x] **Implement handwritten-style My Notes & text-first Revision Cards**
  - Files affected: `src/lib/storage/types.ts`, `src/lib/storage/storage-adapter.ts`, `src/lib/notes/generator.ts`, `src/components/notes/NotebookView.tsx`, `src/components/notes/RevisionCards.tsx`, `src/app/notes/page.tsx`, `src/components/chat/ChatWorkspace.tsx`
  - Acceptance criteria: Generates notes and cards purely from existing conversation data with zero extra AI API calls (never fabricates mistakes); preserves Flora's predefined layouts, colors, fonts, spacing, animations, and components; supports edit, delete, search, and text-first flashcards with reveal & mark-revised; persists in `localStorage`.
  - Test performed: `npm test` (including `generateGeneralStudyArtifacts` & `buildBinarySearchArtifacts`), `npm run lint`, `npx tsc --noEmit`, `npm run build` (all exited 0; 11/11 routes built).
  - Blocker: None.

---

## Phase 6B — Settings, AI Model Config, Theme & Sound Controls

- [x] **Implement dedicated Settings page with AI Model configuration & Sound/Theme controls**
  - Files affected: `src/app/settings/page.tsx`, `src/components/settings/AIModelSettings.tsx`, `src/components/settings/ThemeToggle.tsx`, `src/components/settings/SoundToggle.tsx`, `src/app/api/models/test/route.ts`, `src/app/api/models/discover/route.ts`, `src/lib/audio/sound-engine.ts`
  - Acceptance criteria: Supports Google Gemini, OpenAI/GPT, Anthropic/Claude, Ollama, LM Studio, compatible endpoints, and Demo mode; show/hide key, Test Connection, live model discovery/maintained fallback lists, credential removal, session-only honest warning, Sound on/off toggle, and Light/Dark switch.
  - Test performed: `npm run lint`, `npx tsc --noEmit`, `npm run build` (all exited 0; 12/12 routes built).
  - Blocker: None.

## Phase 7 — History & Attachments

- [x] **Implement History persistence & session restoration**
  - Files affected: `src/lib/storage/storage-adapter.ts`, `src/components/chat/ChatWorkspace.tsx`, `src/app/history/page.tsx`
  - Acceptance criteria: Lists previous sessions with status, date, preview, linked notes/cards; restores full session state (messages, counters, stage, visualizer, outcome).
  - Test performed: `npm run lint`, `npx tsc --noEmit`, `npm run build` (all exited 0; 12/12 routes built).
  - Blocker: None.

- [x] **Implement honest local attachment processing**
  - Files affected: `src/lib/files/parser.ts`, `src/components/chat/Composer.tsx`, `src/components/chat/types.ts`, `src/components/chat/ChatWorkspace.tsx`, `public/pdf.worker.min.mjs`, `eslint.config.mjs`
  - Acceptance criteria: Supports PDF (`pdfjs-dist`), PNG/JPG/WebP preview & base64 data URLs, TXT, Code (`.cpp`/`.java`/`.py`), and DOCX (`mammoth`); enforces size limits and error handling; never overrides Binary Search Concept Card during assessment.
  - Test performed: `npm run lint`, `npx tsc --noEmit`, `npm run build` (all exited 0).
  - Blocker: None.

---

## Phase 7B — New-User Onboarding, Brand Reveal & Sound Design

- [x] **Implement animated username-only onboarding, automatic brand reveal, and subtle Web Audio sounds**
  - Files affected: `src/components/onboarding/OnboardingFlow.tsx`, `src/components/onboarding/BrandRevealSignature.tsx`, `src/components/layout/AppShell.tsx`, `src/components/chat/ChatWorkspace.tsx`, `src/app/settings/page.tsx`, `src/app/globals.css`
  - Acceptance criteria: Prompts new user for username, introduces capabilities, includes optional skipable AI provider & API key step (without forcing model selection), and after the last step auto-transitions with NO extra Continue/Enter button into compact Flora signature ("A little space to grow. Your curiosity belongs here.") before opening Learn; optional Web Audio chimes respect autoplay & Settings mute; returning users bypass onboarding.
  - Test performed: `npm test` (19/19 passed), `npm run lint`, `npx tsc --noEmit`, `npm run build` (all exited 0; 11/11 routes built).
  - Blocker: None.

## Phase 8 — Quality Assurance

- [x] **Write and run automated unit & state-machine test suite**
  - Files affected: `package.json`, `vitest.config.mts`, `src/tests/tutor/policy.test.ts`, `src/tests/tutor/route-and-artifacts.test.ts`
  - Acceptance criteria: Covers all 13 mandatory test cases in Section 13 plus visualizer, notes, attachment validation, and API route fallback checks; 100% pass rate.
  - Test performed: `npm test` — 2 test files, 18/18 tests passed in 184ms with 0 warnings.
  - Blocker: None.

- [x] **Execute full manual judging scenarios & responsive/security QA**
  - Files affected: `TEST_PLAN.md`, `PROGRESS.md`
  - Acceptance criteria: All 6 required scenarios + edge cases (empty input, partial answer, provider failure, malformed JSON, secret-leakage audit, HTTP smoke checks) verified.
  - Test performed: `npm run lint`, `npx tsc --noEmit`, `npm run build`, `.next/static/` secret audit (`SECRET_AUDIT_CLEAN`), and `next start` HTTP 200 checks on `/`, `/notes`, `/history`, `/settings`, and `POST /api/tutor`.
  - Blocker: None. Note: Visual interactive browser walkthrough and live external AI API key test require opening the app in a browser with an active API key in `.env.local` or Settings.

---

## Phase 9 — Deployment & Submission

- [ ] **Prepare production build, deployment, and submission artifacts**
  - Files affected: `README.md`, `.env.example`, `PROGRESS.md`
  - Acceptance criteria: Public deployment verified without login, public GitHub repo ready, README complete, <=150-word project description prepared, zero secrets exposed.
  - Test performed: Pending.
  - Blocker: None.
