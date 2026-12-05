# Flora Progress

## Current Phase
AI Provider Architecture Upgrade Complete & Verified (Ready for User Deployment / Live Keys)

## Completed
- Improvement cycle (audit-driven hardening):
  - **Problem alignment:** off-topic detection no longer misclassifies learner uncertainty ("not sure", "I don't know") as off-topic; correct traces written with number words ("index five", "three middle elements") are now evaluated; completion evidence and next steps are always derived deterministically from real turns instead of model text.
  - **Policy integrity:** `normalizeIncomingTutorState` re-derives turn/hint/clarification counters from persisted turn history so a stale or tampered client snapshot cannot exceed the 3-turn / 2-hint / 1-clarification limits.
  - **Security:** new `src/lib/ai/url-guard.ts` blocks SSRF via user-supplied provider endpoints (cloud metadata, loopback/private ranges, non-http schemes, embedded credentials); production cookie secret no longer falls back to a published constant; middleware blocks cross-origin API mutations and prunes its rate-limit map.
  - **Performance:** session autosave is debounced (500 ms) instead of writing localStorage on every streaming token.
  - **Accessibility:** skip-to-content link, focus moved into the mobile drawer, Escape closes it, and learning-mode buttons now use correct `aria-pressed` semantics instead of incomplete tab roles.
  - **Testing:** Vitest now includes `.tsx` component tests (previously silently skipped), Oxc JSX transform enabled, Testing Library cleanup registered, and new unit/security/journey suites added (off-topic & evaluator edge cases, SSRF guard, cookie tamper, middleware rate limiting & CSRF, tampered-state enforcement, all six judging scenarios end-to-end).
- Guided Lesson Rendering Fix (literal `\n` + missing Mermaid fences):
  - Fixed a bug where a lesson step showed raw `\n` sequences and a Mermaid diagram as plain text. Root cause: some models double-escape JSON newlines, so a step body arrived as a single physical line with literal `\n` runs (and the dropped fence meant the diagram never rendered).
  - `src/lib/lessons/lesson.ts`: added `normalizeEscapedNewlines` and applied it in `parseLesson` and `asLesson`, so double-escaped step bodies are restored to real line breaks at parse time (stored/serialized lessons stay clean for history + notes).
  - `src/components/chat/markdown-utils.ts`: `normalizeMarkdownForDisplay` now actually performs the double-escape repair its comment promised (guarded to text with no real newlines so LaTeX like `\nabla` is untouched), and added `repairUnfencedMermaid` to wrap a bare `mermaid` label line + graph syntax back into a real ` ```mermaid ` fence so it renders as a diagram instead of raw text.
  - Softened the lesson system prompt to spell out standard JSON escaping and forbid double-escaping.
  - Tests added/updated: `lesson.test.ts` (double-escaped step bodies) and `ai-providers.test.ts` (double-escaped newline restore + unfenced Mermaid repair).

- Progressive Binary Search Challenge + Notes Diagram Preservation:
  - Challenge Mode: added `src/components/visualizer/ChallengeStepGuide.tsx` — a six-stage guide (initial low/high -> calculate mid -> compare arr[mid] -> update a boundary -> final index -> inspected count) revealing one small stage at a time (one-line prompt + conceptual low/mid/high schematic) with Previous/Next/jump navigation. Completed stages get a check mark derived read-only from the existing `evaluateBinarySearchTrace` result. No stage exposes the actual trace, so the worked solution is never revealed prematurely.
  - Integrated the guide into `ChatWorkspace.tsx` under `PracticeProblemBar.tsx` (array/target stay visible) and shortened the challenge welcome to point at the guided steps. `policy.ts` / `evaluator.ts`, the required problem, the exact 3-turn / 2-hint / 1-clarification policy, Show Solution behaviour, understanding labels and next-step recommendation are unchanged.
  - My Notes: `generateStudyArtifacts` (`src/lib/notes/generator.ts`) now preserves diagrams in note bodies (`preserveDiagramsForNote` keeps inline mermaid fences and `<flora-visual>` blocks and repairs dangling tags; `safeTruncateMarkdown` truncates without cutting a diagram open). Core Idea / Worked Example keep diagrams at their original position for any subject/topic.
  - `NotebookView.tsx` renders Core Idea / Worked Example through the shared `MessageContent` (inline diagram rendering); legacy single Visual/Diagram sections kept only as a fallback for older notes. Handwritten notebook design preserved.
  - `markdown-utils.ts` / `MessageContent.tsx` gained a clean `visual-fallback` segment so an unparseable diagram shows a clean message instead of being silently dropped; raw JSON/text never leaks. Zero extra AI API calls.
  - Tests updated/added in `src/tests/tutor/route-and-artifacts.test.ts` (diagrams preserved inline at position; clean fallback for unrenderable visuals).

- Phases 0–8 + Deterministic Conversation-Only Notes + Optional AI Onboarding Step.
- My Notes System Fix (Dynamic, Topic-Agnostic, Rich Rendering):
  - Replaced the hardcoded Binary Search note template (`buildBinarySearchArtifacts`) with a single topic-agnostic `generateStudyArtifacts` used by **both** General Study and Challenge modes (`src/lib/notes/generator.ts`).
  - Notes are now synthesized purely from the real conversation for any subject: Core Idea = most substantive explanation, Worked Example = remaining explanations/examples/code, plus dynamic Key Terms, Formula/Logic, Visual, Mermaid diagram, Takeaways, and Q&A revision cards. Zero extra AI API calls.
  - Removed all topic-specific hardcoded definitions/formulas/examples/cards and the hardcoded Binary Search mistake corrections. Observed mistakes still come only from genuinely logged `misconceptionsObserved`, with corrections reused from the session's own solution text.
  - Fixed `NotebookView.tsx` rendering: math formulas now render via KaTeX (`formulaIsMath`), Mermaid diagrams now render via `MermaidDiagram`, and Core Idea / Worked Example / Takeaways render as Markdown — while preserving the approved handwritten notebook UI (paper, hand-font headings, badges, colors, layout).
  - Verified raw `<flora-visual>` JSON, Mermaid syntax, and internal metadata never leak into notes (existing scrubbers + new regression test).

- Credit-Efficient Step-by-Step Teaching (General Study "learn a topic" turns) — **structured single-call lesson architecture**:
  - A "learn a topic" ask makes **one** AI call whose response is a single structured JSON object `{"title":..., "steps":[{"title":..., "content":...}]}` (prompt contract, not a text-marker protocol).
  - `src/lib/tutor/prompts/system-prompt.ts` (`buildGeneralStudySystemPrompt(lessonMode)`): lesson-mode branch demands the JSON `steps` array, one concept per step, adapts the step **count/depth** to the topic (never a fixed number), places exercises/practice in **later** steps, and ends with a recap step.
  - `src/app/api/chat/route.ts`: in lesson mode the raw model output is **never** streamed to the client; it is buffered, parsed server-side, and emitted as a single `lesson` SSE event (`GeneralChatStreamEvent` gained a `lesson` type + field in `src/lib/tutor/types.ts`).
  - `src/lib/lessons/lesson.ts`: `parseLessonPayload` prefers the JSON `steps` array (tolerant of code fences, surrounding prose, and unescaped newlines/tabs via `repairJsonNewlines`/`coerceLessonJson`), and falls back to marker/heading segmentation (`parseLesson`/`stripLessonMarkers`) if the model ignored the contract. `lessonToMarkdown` serializes a lesson back to Markdown.
  - Extension of `isLessonRequest` (fixes the trigger bug): now also matches "Explain the basics of …", "explain how …", "the fundamentals of …", "an introduction to …", "an overview of …", etc., so the exact test prompt "Explain the basics of Two Pointers" starts lesson mode.
  - `ChatWorkspace.tsx` consumes the `lesson` event, keeps the **whole** lesson on the message (persisted with the session) and stores a Markdown copy in `content` for history replay + note generation. Rendering only the current step is done by `LessonStepper.tsx` (shared `MessageContent.tsx`), which shows **Previous** / **Continue** plus a jump-to-step progress bar; navigation is purely local `useState` and makes **no** additional API calls.
  - The number of steps is decided by the model per topic; a response that cannot be structured into 2+ steps gracefully falls back to a normal streamed message so content is never lost.
  - Follow-ups, clarifications and personalized help still make a separate single streaming reply (`lessonMode` false).
  - `MockProvider` streams a structured 4-step JSON Demo lesson when `lessonMode` is set; `src/tests/tutor/lesson.test.ts` covers the structured parse path, the fallback, `lessonToMarkdown`, and the exact "Explain the basics of Two Pointers" trigger.

- DSA Code Language Policy:
  - `buildGeneralStudySystemPrompt` now instructs Flora to ALWAYS write DSA / algorithm / solution code in **C++ with full boilerplate** (`#include <bits/stdc++.h>`, `using namespace std;`, `int main()`), never Python, unless the learner explicitly asks for another language.

- Backend-Managed Dynamic AI Provider Architecture:
  - Added `GroqProvider` (`src/lib/ai/groq-provider.ts`) alongside `GeminiProvider`, `OpenAICompatibleProvider`, `AnthropicProvider`, and `MockProvider`.
  - Removed all hardcoded model IDs (`MAINTAINED_MODELS`) and frontend model pickers/badges/fallback notices.
  - Built live model discovery + dynamic capability ranking + silent backend auto-failover (`executeChallengeWithFailover`, `executeStreamWithFailover` in `src/lib/ai/provider.ts`).
  - Replaced client `sessionStorage` key handling with AES-256-GCM encrypted `HttpOnly` cookie storage via `/api/models/connect` (`src/lib/ai/server-session.ts`).
  - Updated `/api/tutor` and `/api/chat` to return clear provider connection errors when no compatible model is available instead of fake responses.
  - Added `src/tests/tutor/ai-providers.test.ts` verifying Gemini & Groq discovery, filtering, SSE streaming, silent failover, no-compatible-model error handling, and HttpOnly cookie security.

- Chat Layout & Scrolling UX Fix:
  - Made `PracticeProblemBar.tsx` compact by default (`Target 31`, inline `[3, 8, 12, 17, 23, 31, 38, 42, 56]`, `Turn`, `Hints`) with an `Indices` expand/collapse toggle.
  - Locked `ChatWorkspace.tsx` (`overflow-hidden`) and `AppShell.tsx` (`min-h-0`) so header and composer stay fixed while only `MessageList.tsx` scrolls independently.
  - Implemented intelligent near-bottom auto-scroll during new messages and streaming responses without force-scrolling when the user reads older messages, plus a floating `New messages` scroll-to-bottom button.

- Rich Rendering, Math & Diagram Pipeline Upgrade:
  - Installed `react-markdown`, `remark-gfm`, `remark-math`, `rehype-katex`, `rehype-highlight`, `katex`, and `mermaid`.
  - Built `MarkdownRenderer.tsx` (headings, lists, tables, blockquotes, links, inline code, syntax-highlighted code blocks with Copy button, KaTeX math) and `markdown-utils.ts` (LaTeX delimiter normalization + inline `<flora-visual>` splitting + streaming partial-tag/mermaid suppression).
  - Built `MermaidDiagram.tsx` with Flora Light/Dark theming, zoom/pan/reset controls, and clean non-raw error fallback.
  - Updated `/api/chat/route.ts` and `system-prompt.ts` to stream `<flora-visual>` and Mermaid diagrams inline inside explanations rather than only at the bottom.

## In Progress
- Phase 9 external deployment (requires user-supplied live API keys / GitHub push / hosting).

## Pending (Requires User Accounts / Environment)
- Test against live external Gemini and Groq API endpoints with real user keys (no live keys are present in this environment).
- Push to public GitHub repository and deploy to Vercel / free-tier host.

## Blocked
- None locally.

## Important Files
- `src/lib/ai/provider.ts`, `gemini-provider.ts`, `groq-provider.ts`, `openai-provider.ts`, `anthropic-provider.ts`, `server-session.ts`, `client-settings.ts`
- `src/app/api/models/connect/route.ts`, `test/route.ts`, `discover/route.ts`
- `src/app/api/chat/route.ts`, `src/app/api/tutor/route.ts`
- `src/components/settings/AIModelSettings.tsx`, `src/components/onboarding/OnboardingFlow.tsx`, `src/components/chat/ChatWorkspace.tsx`
- `src/lib/lessons/lesson.ts`, `src/components/chat/LessonStepper.tsx`, `src/components/chat/MessageContent.tsx`
- `src/tests/tutor/ai-providers.test.ts`, `src/tests/tutor/lesson.test.ts`

## Last Verified Tests
- `npm test` → passed (4 files, 42/42 tests passed)
- `npm run lint` → passed (0 errors, 0 warnings)
- `npx tsc --noEmit` → passed (0 errors)
- `npm run build` → passed (12/12 routes built cleanly)

## Next Exact Action
For the user: open Flora locally (`npm run dev`), paste a real Gemini or Groq API key in Settings (or `.env.local`), verify live streaming in General Study & Challenge Mode, then push to GitHub and deploy.
