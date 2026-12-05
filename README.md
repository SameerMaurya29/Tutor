# Flora — AI Learning Companion

> **Learn gently. Understand deeply.**  
> Built for *The AI Learning Companion — Teach, Don't Tell* challenge.

---

## Project Description (≤150 Words)

Flora is an AI-powered learning companion built on the principle **Teach, Don't Tell**. Instead of handing out instant answers, Flora guides learners step by step through explanations, progressive hints, and deterministic visual walkthroughs. Its dedicated **Binary Search Challenge Mode** strictly enforces the official Concept Card (`[3, 8, 12, 17, 23, 31, 38, 42, 56]`, target `31`), a 3-turn cap, 2-hint progression, 1-clarification limit, explicit Show Solution, automatic Turn 3 reveal, and accurate understanding labels (`Demonstrated Understanding`, `Developing`, `Getting Started`) in application code. Alongside the challenge, Flora's **General Study Mode** supports streaming AI conversations across any topic using Gemini, Groq, OpenAI/GPT, Anthropic/Claude, Ollama, or LM Studio, local PDF/DOCX/TXT/code/image parsing, and turns completed conversations directly into handwritten-style **My Notes**, text-first **Revision Cards**, and restorable **History**.

---

## Core Features

- **Username-Only Onboarding & Brand Reveal:** Calm multi-step introduction asking only for a learner's name, followed by an automatic animated Flora wordmark reveal (*"A little space to grow. Your curiosity belongs here."*) with optional Web Audio chimes.
- **Direct Learn Workspace (`/`):** Opens into a minimal conversational space with an expandable `64px` composer, subtle rotating suggestions, Light/Dark themes, a Claude-inspired hover/pin sidebar, and a 7-state pastel-pink Flora mascot.
- **Binary Search Challenge Mode (Official Challenge Core):**
  - Keeps `[3, 8, 12, 17, 23, 31, 38, 42, 56]` (target `31`) visible throughout assessment while isolating the reference trace (`4, 6, 5`) until completion.
  - Enforces max 3 turns, max 2 hints, max 1 neutral clarification, explicit Show Solution, Turn 3 auto-reveal, prompt-injection defense, and 5 conceptual checkpoints deterministically in `src/lib/tutor/policy.ts`.
- **General Study Mode:** Streaming multi-topic AI tutoring (`/api/chat`) with topic-relevant structured visuals (`process-flow`, `comparison`, `formula-highlight`, `concept-map`, `binary-search-trace`).
- **My Notes & Revision Cards (`/notes`):** Synthesizes handwritten-style paper notebook pages (`Kalam` + `Inter` + `JetBrains Mono`) and concise text-first recall flashcards directly from existing conversation data—with **zero extra AI API calls** and zero fabricated learner mistakes.
- **History & Local Attachments (`/history`):** Automatically persists sessions in `localStorage` (`StorageAdapter`) with full state restoration (`/?sessionId=...`), plus local parsing for PDF (`pdfjs-dist`), DOCX (`mammoth`), TXT, `.cpp`/`.java`/`.py`, and images.
- **Settings (`/settings`):** Light/Dark/System theme toggle, Sound on/off, Learner Name, and AI provider configuration (`Gemini`, `Groq`, `OpenAI`, `Anthropic`, `Ollama`, `LM Studio`, `Compatible API`, and `Demo Mode`) with automatic backend model discovery and failover.

---

## Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide React
- **Validation & Testing:** Zod, Vitest
- **Backend:** Next.js Route Handlers (`/api/tutor`, `/api/chat`, `/api/models/connect`, `/api/models/test`, `/api/models/discover`)
- **Storage & Local Files:** `localStorage` via `StorageAdapter`, `pdfjs-dist`, `mammoth`

---

## Local Setup & Commands

```bash
# 1. Install dependencies
npm install

# 2. Configure server-side environment variables
cp .env.example .env.local
# Add GEMINI_API_KEY, AI_API_KEY, or ANTHROPIC_API_KEY in .env.local

# 3. Start local development server
npm run dev

# 4. Run automated unit & state-machine tests
npm test

# 5. Run ESLint, TypeScript check, and production build
npm run lint
npx tsc --noEmit
npm run build
npm start
```

---

## Environment Variables (Server-Side Only)

Copy `.env.example` to `.env.local`. Never prefix secrets with `NEXT_PUBLIC_`.

| Variable | Purpose | Default |
|---|---|---|
| `AI_PROVIDER` | Primary server provider (`gemini` \| `groq` \| `openai` \| `anthropic` \| `mock`) | Auto-detect or `mock` |
| `GEMINI_API_KEY` | Google Gemini API key (server-only) | — |
| `GROQ_API_KEY` | Groq API key (server-only) | — |
| `AI_API_KEY` | OpenAI / compatible API key (server-only) | — |
| `AI_BASE_URL` | Base URL for OpenAI-compatible endpoints | `https://api.openai.com/v1` |
| `ANTHROPIC_API_KEY` | Anthropic Claude API key (server-only) | — |
| `FLORA_COOKIE_SECRET` | Secret for encrypting user-supplied `HttpOnly` provider cookies | Dev fallback |

---

## AI & Prompt Architecture

- **Provider Independence:** `TutorProvider` (`src/lib/ai/provider.ts`) abstracts `GeminiProvider`, `GroqProvider`, `OpenAICompatibleProvider`, `AnthropicProvider`, and `MockProvider`. Compatible chat and streaming models are discovered dynamically from each provider's model-list API on the backend with silent automatic failover—zero hardcoded model IDs.
- **Policy-in-Code:** All tutoring limits, label assignment, and injection/off-topic defenses are enforced deterministically in `src/lib/tutor/policy.ts` and `evaluator.ts`, with Zod runtime validation (`src/lib/tutor/schema.ts`).
- **Modular Prompts (`src/lib/tutor/prompts/`):** `concept-card.ts`, `system-prompt.ts`, `evaluation-prompt.ts`, `hint-prompt.ts`, `solution-prompt.ts`, and `completion-prompt.ts`.

---

## Deployment (No-Cost Hosting)

1. Push the repository to a public GitHub repo (ensure `.env.local` is ignored by `.gitignore`).
2. Import the project into a no-cost Next.js host (such as **Vercel**).
3. Add `AI_PROVIDER=gemini` and `GEMINI_API_KEY` (or your chosen eligible free-tier provider env vars) in the host's server environment settings.
4. Deploy and verify the public URL loads without login.

---

## Security & Known Limitations

- **Secret Protection:** Server env keys never enter client bundles (`.next/static/` verified clean). Optional user-entered keys in Settings or Onboarding are verified on the server and stored only in an AES-256-GCM encrypted `HttpOnly` cookie—never stored in browser `localStorage`/`sessionStorage` or exposed in frontend code.
- **Local Storage:** Notes, Revision Cards, and History are stored locally in the browser (`localStorage`), so clearing browser site data resets saved local items.
- **PDF Extraction:** `pdfjs-dist` extracts selectable text locally; scanned image-only PDFs require OCR or uploading page screenshots directly.
