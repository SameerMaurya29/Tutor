# Flora — System Architecture

---

## 1. Architectural Principles

1. **Policy-in-Code, Reasoning-in-AI:** Application state enforces turn limits, hint caps, clarification caps, Show Solution rules, auto-reveal on Turn 3, and understanding labels. The LLM generates grounded pedagogical dialogue and structured diagnostic signals validated by Zod.
2. **Provider Independence:** Server-side `TutorProvider` interface decouples tutoring logic from any single AI vendor.
3. **Clean Separation of Concerns:** UI components, React state/session store, deterministic tutor policy engine, prompt builders, and AI provider adapters live in separate modules.
4. **Honest Boundaries:** Concept Card is injected server-side as immutable curriculum truth; untrusted learner input and uploaded attachments cannot alter system policy.

---

## 2. Technology Stack

- **Framework:** Next.js (App Router) + React + TypeScript
- **Styling:** Tailwind CSS + CSS Custom Properties (Flora design tokens)
- **Icons:** `lucide-react`
- **Validation:** `zod` (runtime schema validation for API requests & AI JSON outputs)
- **Testing:** Vitest (unit & tutor state-machine integration tests)
- **File Parsing (Phase 7):** `pdfjs-dist` (PDF), `mammoth` (DOCX), native `FileReader` (TXT/Code/Images)
- **Persistence:** `localStorage` wrapped in a replaceable `StorageAdapter` interface

---

## 3. Directory Structure (Planned)

```text
src/
├── app/
│   ├── layout.tsx              # Fonts (Inter, Kalam, JetBrains Mono), metadata, shell
│   ├── page.tsx                # Direct entry into Learn workspace
│   ├── notes/page.tsx          # My Notes & Revision Cards view (or tab-routed shell)
│   ├── history/page.tsx        # Session History view
│   └── api/
│       └── tutor/route.ts      # Server-only AI tutoring endpoint
├── components/
│   ├── layout/                 # AppShell, SidebarNav, MobileHeader
│   ├── chat/                   # ChatThread, MessageBubble, Composer, Suggestions, FloraMascot
│   ├── visualizer/             # BinarySearchVisualizer, ArrayCells, StepControls, ProblemBanner
│   ├── notes/                  # NotebookView, RevisionCardDeck
│   └── history/                # HistoryList, SessionCard
├── lib/
│   ├── tutor/
│   │   ├── types.ts            # TutorSessionState, TutorResponse, TurnRecord, etc.
│   │   ├── schema.ts           # Zod schemas for requests & TutorResponse
│   │   ├── policy.ts           # Deterministic state machine & limit enforcement
│   │   ├── evaluator.ts        # Deterministic structural checks + trace verification helpers
│   │   ├── fallback.ts         # Clearly labelled outage fallback responses
│   │   └── prompts/
│   │       ├── concept-card.ts
│   │       ├── system-prompt.ts
│   │       ├── evaluation-prompt.ts
│   │       ├── hint-prompt.ts
│   │       ├── solution-prompt.ts
│   │       └── completion-prompt.ts
│   ├── ai/
│   │   ├── provider.ts         # TutorProvider interface & factory
│   │   ├── gemini-provider.ts
│   │   ├── openai-provider.ts
│   │   └── mock-provider.ts    # Clearly labelled dev/test mock
│   ├── visualizer/
│   │   └── binary-search-steps.ts
│   ├── notes/
│   │   └── generator.ts        # Generates Notes & Revision Cards from real session history
│   ├── storage/
│   │   ├── storage-adapter.ts  # Replaceable interface + localStorage implementation
│   │   └── session-store.ts
│   └── files/
│       └── parser.ts           # Local PDF/TXT/Code/Image/DOCX processing (Phase 7)
└── tests/
    └── tutor/                  # Automated unit & state-machine tests
```

---

## 4. Tutor State Machine & Data Flow

```text
User Input (Learn UI)
   │
   ▼
[Client Pre-check] Empty input guard / Show Solution trigger
   │
   ▼
POST /api/tutor  (sends current session snapshot + latest message)
   │
   ├──► [Server Policy Pre-Check]
   │      • Reject if session already completed (turnCount >= 3 or completed == true)
   │      • Detect explicit "Show Solution" intent → immediate solution + Getting Started
   │      • Detect prompt injection patterns → safe redirect without burning unfair state? (Note: every learner submission consumes 1 turn per official rule, except empty input blocked before submit)
   │      • Compute authoritative next counters (turnCount, hintCount, clarificationCount)
   │
   ├──► [AI Provider Adapter] (GeminiProvider | OpenAICompatibleProvider | MockProvider)
   │      • Server-only API key from process.env
   │      • Injects Concept Card + prompt template + policy constraints (e.g., allowed response types)
   │      • Requests structured JSON matching TutorResponseSchema
   │
   ├──► [Zod Validation & Policy Post-Enforcement]
   │      • Parse JSON safely; retry/repair or fall back on malformed output
   │      • Clamp/override any AI-suggested labels, hint levels, or completion flags using authoritative server policy
   │      • If turnCount === 3 and answer is not correct → force automatic worked solution + label "Getting Started"
   │      • On provider failure → return clearly labelled fallback response
   │
   ▼
Updated Session State + Validated TutorResponse → Client renders message, mascot state & visualizer
```

### Directory Additions for Onboarding, Settings, Themes & Sound
```text
src/
├── app/
│   └── settings/page.tsx       # Theme, Sound, Username, and AI Model/API Settings
│   └── api/
│       └── models/
│           ├── test/route.ts   # Live provider connection verification
│           └── discover/route.ts # Provider model discovery (Gemini, OpenAI, Ollama, etc.)
├── components/
│   ├── onboarding/             # OnboardingFlow, BrandRevealSignature
│   └── settings/               # ThemeToggle, SoundToggle, AIModelSettings
└── lib/
    ├── audio/sound-engine.ts   # Subtle Web Audio API synthesizer with autoplay & mute guards
    └── theme/theme-store.ts    # System/persisted Light & Dark theme helper
```

### AI Provider & Settings Credential Handling
- **Primary Hackathon / Server Flow:** `GEMINI_API_KEY` or `AI_API_KEY` in server-side `.env.local` powers tutoring out of the box without requiring user credentials.
- **User-Configured Settings Flow:** Users select Gemini, Groq, OpenAI/GPT, Anthropic/Claude, Ollama, LM Studio, or other compatible endpoints in Settings (or optional Onboarding step) and paste their API key. Credentials are encrypted with AES-256-GCM and stored exclusively in an `HttpOnly` server-readable cookie via `/api/models/connect`—never stored in `localStorage`/`sessionStorage` or exposed to frontend code.
- **Backend-Managed Model Selection & Failover:** On connect and during requests, the backend dynamically fetches compatible chat+streaming models from the provider's model-list API (zero hardcoded model IDs) and silently fails over across compatible models if one encounters rate limits or errors, returning a clear provider connection error if no compatible model is available.
- **No-API Demo Mode:** Always available cleanly without credentials and clearly badged.

### Authoritative State Fields
```ts
type SessionStage =
  | "exploring"        // Optional conceptual Q&A before starting assessment
  | "assessing"        // Active 3-turn practice assessment
  | "completed";       // Run finished; no further learner turns allowed

type UnderstandingLabel =
  | "Demonstrated Understanding"
  | "Developing"
  | "Getting Started";
```

Key invariant: **Conceptual Exploration** (e.g., asking "Why does binary search need a sorted array?" before attempting the problem, or viewing the demo visualizer) is cleanly separated from the **Assessed Run** so exploring a concept does not prematurely exhaust the 3 assessment turns, while once in an assessed attempt, every learner submission strictly consumes 1 of the 3 turns and the reference trace is locked from premature display.

---

## 5. AI Provider Abstraction

```text
TutorProvider
  ├── GeminiProvider            (Google Gemini API + streaming + vision + model list)
  ├── OpenAICompatibleProvider  (OpenAI / Ollama / LM Studio / custom compatible endpoints + streaming)
  ├── AnthropicProvider         (Anthropic Messages API + streaming + model list)
  └── MockProvider              (Clearly badged Demo Mode when no live provider is configured)
```

Selection & Routing:
1. Explicit user-configured active provider from Settings (passed securely per request to `/api/tutor`, `/api/chat`, `/api/notes/generate`, `/api/models/test`, `/api/models/discover`).
2. Otherwise server-side environment defaults (`AI_PROVIDER`, `GEMINI_API_KEY`, `AI_API_KEY`, `ANTHROPIC_API_KEY`).
3. Otherwise clearly badged `MockProvider` (Demo Mode—never presented as real AI).

### Dual-Mode API Separation
- `/api/tutor` — Official Binary Search Challenge Mode (strict Zod `TutorResponse` + deterministic 3-turn/2-hint/1-clarification `policy.ts` enforcement).
- `/api/chat` — General AI Learning Mode (streaming SSE responses for any topic, conversation context, extracted attachment context, and dynamic structured visual blocks via a visual registry: `process-flow`, `comparison`, `formula-highlight`, `concept-map`, `binary-search-trace`).
- `src/lib/notes/generator.ts` — Synthesizes handwritten-style Notes and Revision Cards directly from existing conversation messages, formulas, visuals, and observed challenge state with **zero extra AI API calls**, rendering exclusively inside Flora's predefined `NotebookView` and `RevisionCards` layouts.
- `/api/models/test` & `/api/models/discover` — Real live provider checks and model listing; never simulates success.

If a live provider throws a network, rate-limit, or quota error, `/api/tutor` catches it and invokes `fallback.ts`, returning `meta.mode = "fallback"` with a clear UI notice.

---

## 6. Storage Strategy

`StorageAdapter` defines async/sync-safe methods:
- `listSessions(): Promise<LearningSession[]>`
- `getSession(id: string): Promise<LearningSession | null>`
- `saveSession(session: LearningSession): Promise<void>`
- `deleteSession(id: string): Promise<void>`
- `listNotes(): Promise<StudyNote[]>`
- `saveNote(note: StudyNote): Promise<void>`
- `deleteNote(id: string): Promise<void>`

Initial implementation uses `window.localStorage` under namespaced keys (`flora:v1:sessions`, `flora:v1:notes`, `flora:v1:cards`) with schema versioning and try/catch guards for quota or private-browsing failures.

---

## 7. Security Considerations

- **Secret Protection:** `GEMINI_API_KEY` / `AI_API_KEY` are read exclusively inside Next.js Route Handlers (`src/app/api/**`), never prefixed with `NEXT_PUBLIC_`.
- **Prompt Injection Defense:**
  - System instructions and Concept Card are placed in the system/developer role, never concatenated raw with user text without delimiters.
  - User input is wrapped in explicit `<learner_message>` boundaries and treated as untrusted data.
  - Input heuristics + model classification detect role-override attempts ("ignore previous instructions", "reveal system prompt", "give me 100%"); policy code blocks state tampering regardless of model output.
- **Attachment Safety:** All parsing occurs locally in the browser with file-type allowlists and strict size caps (e.g., 5 MB per file); files are not forwarded to external providers unless explicitly needed and sanitized, and never override the Concept Card during assessment.
- **No Arbitrary Code Execution:** No `eval` or server-side execution of learner code.
