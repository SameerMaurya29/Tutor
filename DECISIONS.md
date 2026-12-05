# Flora — Architecture & Engineering Decisions

---

## DEC-001: Next.js App Router + TypeScript + Tailwind CSS
- **Status:** Accepted
- **Date:** 2026-12-05
- **Context:** Flora requires a fast, maintainable full-stack web app with server-side AI route handlers (keeping API keys secret), responsive UI, and clean separation between client components and backend tutoring routes.
- **Decision:** Use Next.js (App Router) with TypeScript, Tailwind CSS, `lucide-react`, and `zod`.
- **Alternatives Considered:** Vite + Express separate backend (extra deployment complexity); Python FastAPI + React (two runtimes to deploy on free tier).
- **Consequences:** Single deployable repository compatible with Vercel / free Node hosting; server-only Route Handlers protect API keys naturally.

## DEC-002: Policy Enforcement in Deterministic Application Code
- **Status:** Accepted
- **Date:** 2026-12-05
- **Context:** LLMs can drift on numeric turn counters, hint limits, clarification caps, or prompt injections.
- **Decision:** Enforce all mandatory limits (`max 3 turns`, `max 2 hints`, `max 1 clarification`, explicit `Show Solution`, Turn 3 auto-reveal, understanding label assignment) inside `src/lib/tutor/policy.ts` on the server/state layer. The AI generates explanations, misconception feedback, and structured evaluation signals, which `policy.ts` validates and overrides if necessary.
- **Alternatives Considered:** Prompt-only enforcement (unreliable under adversarial/edge inputs).
- **Consequences:** 100% deterministic compliance with challenge rules and testable state transitions via Vitest.

## DEC-003: Separation of Conceptual Exploration vs. Assessed Practice
- **Status:** Accepted
- **Date:** 2026-12-05
- **Context:** Flora is both a helpful learning companion ("Ask → Understand → Explore → Practice...") and an assessed 3-turn challenge tutor. If casual pre-assessment questions ("Why must the array be sorted?") consumed assessment turns, learners could lose turns before attempting the trace; conversely, if the visualizer revealed `[4, 6, 5]` during assessment, answers would leak.
- **Decision:** Model explicit session stages (`exploring` → `assessing` → `completed`). During `exploring`, learners can ask Concept Card questions and inspect an exploratory Binary Search example without burning their 3 assessment turns. Once the assessed challenge (`[3, 8, 12, 17, 23, 31, 38, 42, 56]`, target `31`) begins, the target problem remains visible, every submission consumes 1 of 3 turns, and the reference step trace stays locked until completion or Show Solution.
- **Alternatives Considered:** Single flat 3-turn lock from message 1 (penalizes initial conceptual curiosity).
- **Consequences:** Preserves natural learning flow while strictly enforcing every rule of the 3-turn assessed run.

## DEC-004: Provider-Independent AI Adapter Pattern
- **Status:** Accepted
- **Date:** 2026-12-05
- **Context:** Model availability, free-tier quotas, and hackathon hosting constraints may require switching between Gemini and OpenAI-compatible providers, plus local UI testing without keys.
- **Decision:** Define a `TutorProvider` TypeScript interface implemented by `GeminiProvider`, `OpenAICompatibleProvider`, and `MockProvider` (dev/test only, explicitly labelled), plus a deterministic outage fallback (`fallback.ts`) triggered only on provider errors.
- **Alternatives Considered:** Direct SDK calls inside route handler.
- **Consequences:** Zero vendor lock-in; clean mocking for unit tests; resilient error handling.

## DEC-005: Replaceable LocalStorage Persistence Adapter
- **Status:** Accepted
- **Date:** 2026-12-05
- **Context:** Demo must work immediately without login; Notes, Revision Cards, and History must survive page refreshes.
- **Decision:** Wrap `window.localStorage` behind a clean `StorageAdapter` async interface (`src/lib/storage/storage-adapter.ts`).
- **Alternatives Considered:** Database + auth (overkill for 180-minute hackathon and violates zero-login demo goal).
- **Consequences:** Instant offline-friendly persistence now; trivial to swap for IndexedDB or a backend DB later.

## DEC-006: Sequencing Experience Enhancements Around Mandatory Tutor Core
- **Status:** Accepted
- **Date:** 2026-12-05
- **Context:** New requirements add Onboarding with automatic Brand Reveal, Web Audio Sound Design, Light/Dark Theme toggle, Claude-inspired hover/pin Sidebar + Settings, `DM Sans` headings, and multi-provider AI Settings (Gemini, OpenAI, Claude, Ollama, LM Studio, compatible endpoints).
- **Decision:** Keep the mandatory Binary Search tutor engine (Phases 3–5) protected and unblocked:
  1. Integrate `DM Sans`, Light/Dark theme foundation, and Claude-inspired hover/pin sidebar + `/settings` route cleanly alongside/right after Phase 2 chat UI.
  2. Integrate Anthropic/Ollama/LM Studio/Model Discovery + Settings UI in Phase 4/6B alongside the `TutorProvider` architecture.
  3. Build Onboarding + Automatic Brand Reveal + Sound Design cleanly in Phase 7B once core Learn, Notes, and History flows are solid.
- **Alternatives Considered:** Delaying Binary Search tutor engine until after onboarding/settings polish.
- **Consequences:** Ensures all highest-priority hackathon requirements stay on schedule while delivering the complete premium UI experience without breaking existing flows.

## DEC-007: Session-Only Storage for User-Supplied API Keys & Web Audio Synthesis
- **Status:** Accepted
- **Date:** 2026-12-05
- **Context:** Users can configure custom provider keys in Settings, and onboarding requires subtle optional sound effects without bundling heavy audio assets or risking autoplay errors.
- **Decision:** Keep server environment variables primary; hold user-entered custom API keys in `sessionStorage` only (explicitly noting session-only scope in UI, never claiming localStorage encryption) and proxy requests via Next.js Route Handlers (`/api/models/test`, `/api/models/discover`, `/api/tutor`, `/api/chat`). Use lightweight Web Audio API synthesis for subtle chimes wrapped in try/catch autoplay guards and a Settings toggle.
- **Alternatives Considered:** Storing custom keys in `localStorage` or shipping `.mp3` files.
- **Consequences:** Zero secret persistence across browser restarts, zero external audio asset weight, and graceful autoplay compliance.

## DEC-008: Dual-Mode Architecture (Official Challenge Mode + General AI Companion Mode)
- **Status:** Accepted
- **Date:** 2026-12-05
- **Context:** The hackathon requires a tightly bounded Binary Search Challenge Mode (Concept Card only, exact `[3,8,12,17,23,31,38,42,56]` problem, strict 3-turn/2-hint/1-clarification limits), while Flora's real AI functionality requires teaching any topic freely with streaming, dynamic topic-appropriate visuals, attachment comprehension, and live model switching.
- **Decision:** Provide an explicit mode switch in Learn (`Binary Search Challenge` vs `General Study`) with `Binary Search Challenge` immediately accessible and `General Study` powering open-ended multi-topic AI tutoring (`/api/chat` with streaming + dynamic visual blocks). Both share the active provider adapter (`GeminiProvider`, `OpenAICompatibleProvider`, `AnthropicProvider`, or clearly badged `MockProvider`).
- **Alternatives Considered:** Mixing open topics into the 3-turn Binary Search assessment route (risks violating Concept Card boundary rules).
- **Consequences:** 100% compliance with the mandatory hackathon Binary Search evaluation rules while unlocking full general-purpose AI teaching, streaming, and dynamic visual learning.

## DEC-009: Deterministic Zero-API Note Synthesis & Fixed UI Layouts
- **Status:** Accepted
- **Date:** 2026-12-05
- **Context:** Notes, Revision Cards, and History must preserve Flora's predefined visual design, layout, colors, fonts, and components across every topic, and generating notes/cards should not trigger extra AI API calls or let AI invent layouts or learner mistakes.
- **Decision:** Generate both Binary Search and General Study `StudyNote` and `RevisionCard[]` objects purely from existing conversation data (`src/lib/notes/generator.ts`) with zero extra AI API calls, removing `/api/notes/generate`. Only structured content populates the fixed `NotebookView`, `RevisionCards`, and `HistoryPage` components.
- **Alternatives Considered:** Calling an LLM endpoint to rewrite notes on save (adds latency, API cost, and drift risk).
- **Consequences:** Instantaneous, faithful note & flashcard generation with zero extra API calls and 100% consistent Flora design.

## DEC-010: Zero Hardcoded Models, Groq Support & HttpOnly Backend-Managed Failover
- **Status:** Accepted
- **Date:** 2026-12-05
- **Context:** Hardcoded model IDs age quickly and break when providers deprecate or rate-limit models; exposing model selection/switching/fallback notices in UI adds technical clutter, and holding user API keys in `sessionStorage` leaves credentials readable by browser scripts.
- **Decision:** Remove all hardcoded model lists (`MAINTAINED_MODELS`) and frontend model pickers. Support `Groq` (`src/lib/ai/groq-provider.ts`) alongside `Gemini`, `OpenAI`, `Anthropic`, `Ollama`, `LM Studio`, and compatible APIs. Store user-entered keys exclusively in an AES-256-GCM encrypted `HttpOnly` cookie via `/api/models/connect` (`src/lib/ai/server-session.ts`). Discover, rank, and silently fail over compatible chat+streaming models purely on the backend (`src/lib/ai/provider.ts`), returning a clear provider connection error if no compatible model succeeds rather than using fake responses.
- **Alternatives Considered:** Static preset lists in frontend Settings or client `sessionStorage` keys.
- **Consequences:** Zero stale model IDs, stronger credential isolation, seamless provider compatibility, and calm UI free of model-switching noise.
