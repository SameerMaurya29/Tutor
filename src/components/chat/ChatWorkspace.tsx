"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  Eye,
  EyeOff,
  Lightbulb,
  NotebookPen,
  RotateCcw,
  Sparkles,
  Target,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { BinarySearchVisualizer } from "@/components/visualizer/BinarySearchVisualizer";
import { ChallengeStepGuide } from "@/components/visualizer/ChallengeStepGuide";
import { PracticeProblemBar } from "@/components/visualizer/PracticeProblemBar";
import { generateStudyArtifacts } from "@/lib/notes/generator";
import { isLessonRequest, lessonToMarkdown } from "@/lib/lessons/lesson";
import { floraStorage } from "@/lib/storage/storage-adapter";
import type { LearningSession } from "@/lib/storage/types";
import { createInitialTutorSessionState } from "@/lib/tutor/policy";
import type {
  GeneralChatStreamEvent,
  TutorApiMeta,
  TutorApiResult,
  TutorSessionState,
} from "@/lib/tutor/types";
import {
  DEMO_ARRAY,
  DEMO_TARGET,
  PRACTICE_ARRAY,
  PRACTICE_TARGET,
} from "@/lib/visualizer/binary-search-steps";
import { Composer } from "./Composer";
import { FloraMascot } from "./FloraMascot";
import { MessageList } from "./MessageList";
import type {
  ChatAttachmentDraft,
  ChatMessage,
  FloraMascotState,
  LearningMode,
} from "./types";

const CHALLENGE_WELCOME: ChatMessage[] = [
  {
    id: "welcome-challenge",
    role: "assistant",
    kind: "explanation",
    createdAt: "initial",
    content:
      "Hi, I'm Flora. Let's trace Binary Search together for the sorted array `[3, 8, 12, 17, 23, 31, 38, 42, 56]` with target `31`.\n\nUse the **Guided Steps** below to work through it one stage at a time. In up to 3 turns, tell me your initial `low`/`high`, each `mid` and `arr[mid]`, how a boundary updates, the final index, and how many middle elements you inspected.",
    formula: "mid = floor((low + high) / 2)",
  },
];

const GENERAL_WELCOME: ChatMessage[] = [
  {
    id: "welcome-general",
    role: "assistant",
    kind: "explanation",
    createdAt: "initial",
    content:
      "Hi! In General Study mode, we can explore any topic together — science, math, coding, writing, or uploaded study materials.\n\nWhat would you like to understand deeply today?",
  },
];

export function ChatWorkspace() {
  const [mode, setMode] = useState<LearningMode>("challenge");
  const [sessionId, setSessionId] = useState<string>(() => `sess-${Date.now()}`);
  const [sessionCreatedAt, setSessionCreatedAt] = useState<string>(() =>
    new Date().toISOString()
  );
  const [messages, setMessages] = useState<ChatMessage[]>(CHALLENGE_WELCOME);
  const [tutorState, setTutorState] = useState<TutorSessionState>(() =>
    createInitialTutorSessionState()
  );
  const [mascotState, setMascotState] = useState<FloraMascotState>("idle");
  const [isThinking, setIsThinking] = useState(false);
  const [showDemoVisualizer, setShowDemoVisualizer] = useState(false);
  const [apiMeta, setApiMeta] = useState<TutorApiMeta | null>(null);
  const [savingNotes, setSavingNotes] = useState(false);
  const [savedNoteId, setSavedNoteId] = useState<string | null>(null);
  const [learnerName, setLearnerName] = useState<string>("");
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const syncName = () => {
      try {
        setLearnerName(window.localStorage.getItem("flora:v1:username") ?? "");
      } catch {
        setLearnerName("");
      }
    };
    syncName();
    window.addEventListener("flora-profile-change", syncName);
    return () => window.removeEventListener("flora-profile-change", syncName);
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
    };
  }, []);

  // Restore session when navigated from History or My Notes (?sessionId=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedId = params.get("sessionId");
    if (!requestedId) return;

    void floraStorage.getSession(requestedId).then((res) => {
      if (!res.ok || !res.data) return;
      const saved = res.data;
      setSessionId(saved.id);
      setSessionCreatedAt(saved.createdAt);
      setMode(saved.mode);
      setMessages(saved.messages);
      setTutorState(saved.tutorState);
      setSavedNoteId(saved.noteId ?? null);
      setShowDemoVisualizer(false);
    });
  }, []);

  const scheduleIdle = (ms = 1600) => {
    const t = setTimeout(() => setMascotState("idle"), ms);
    timersRef.current.push(t);
  };

  const handleTypingChange = useCallback(
    (isTyping: boolean) => {
      if (isThinking) return;
      setMascotState((prev) => {
        if (prev === "explaining" || prev === "success" || prev === "error") {
          return prev;
        }
        return isTyping ? "listening" : "idle";
      });
    },
    [isThinking]
  );

  const handleModeSwitch = (nextMode: LearningMode) => {
    if (nextMode === mode || isThinking) return;
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
    setMode(nextMode);
    setSessionId(`sess-${Date.now()}`);
    setSessionCreatedAt(new Date().toISOString());
    setMessages(nextMode === "challenge" ? CHALLENGE_WELCOME : GENERAL_WELCOME);
    setTutorState(createInitialTutorSessionState());
    setIsThinking(false);
    setMascotState("idle");
    setShowDemoVisualizer(false);
    setApiMeta(null);
    setSavedNoteId(null);
  };

  const handleReset = () => {
    if (isThinking) return;
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
    setSessionId(`sess-${Date.now()}`);
    setSessionCreatedAt(new Date().toISOString());
    setMessages(mode === "challenge" ? CHALLENGE_WELCOME : GENERAL_WELCOME);
    setTutorState(createInitialTutorSessionState());
    setIsThinking(false);
    setMascotState("idle");
    setShowDemoVisualizer(false);
    setSavedNoteId(null);
  };

  const persistSessionSnapshot = useCallback(
    async (
      nextMessages: ChatMessage[],
      nextTutorState: TutorSessionState,
      noteId?: string
    ) => {
      const firstUser = nextMessages.find((m) => m.role === "user")?.content;
      const title =
        mode === "challenge"
          ? "Binary Search Challenge"
          : firstUser
            ? firstUser.slice(0, 48)
            : "General Study";

      const sanitizedMessages = nextMessages.map((msg) => ({
        ...msg,
        attachments: msg.attachments?.map((att) => ({
          ...att,
          previewUrl: undefined,
          imageDataUrl: undefined,
        })),
      }));

      const attachmentMeta = sanitizedMessages.flatMap((msg) =>
        (msg.attachments ?? []).map((att) => ({
          name: att.name,
          extension: att.extension,
          sizeBytes: att.sizeBytes,
          kind: att.kind,
        }))
      );

      const session: LearningSession = {
        id: sessionId,
        title,
        mode,
        preview:
          firstUser?.slice(0, 90) ??
          sanitizedMessages[sanitizedMessages.length - 1]?.content.slice(0, 90) ??
          "",
        createdAt: sessionCreatedAt,
        updatedAt: new Date().toISOString(),
        status:
          mode === "challenge" && nextTutorState.stage === "completed"
            ? "completed"
            : "in-progress",
        messages: sanitizedMessages,
        tutorState: nextTutorState,
        noteId: noteId ?? savedNoteId ?? undefined,
        attachmentMeta: attachmentMeta.length > 0 ? attachmentMeta : undefined,
      };
      await floraStorage.saveSession(session);
    },
    [mode, savedNoteId, sessionCreatedAt, sessionId]
  );

  // Auto-save active sessions after user activity. Streaming updates fire many
  // times per second, so debounce the (synchronous) localStorage write.
  useEffect(() => {
    if (isThinking) return;
    if (!messages.some((m) => m.role === "user")) return;
    // Persist completed runs immediately so History never misses the outcome.
    const timer = setTimeout(
      () => {
        void persistSessionSnapshot(messages, tutorState);
      },
      tutorState.stage === "completed" ? 0 : 500
    );
    return () => clearTimeout(timer);
  }, [isThinking, messages, persistSessionSnapshot, tutorState]);

  const handleSaveNotes = async () => {
    if (savingNotes || isThinking) return;
    setSavingNotes(true);
    setMascotState("generating-notes");

    try {
      // One topic-agnostic generator for every mode & subject — synthesized
      // purely from the real conversation (plus genuinely observed mistakes).
      const { note, cards } = generateStudyArtifacts(
        sessionId,
        messages,
        tutorState
      );

      await floraStorage.saveNote(note);
      await floraStorage.saveCards(cards);
      await persistSessionSnapshot(messages, tutorState, note.id);

      setSavedNoteId(note.id);
      setMascotState("success");
      scheduleIdle(1800);
    } catch {
      setMascotState("error");
      scheduleIdle(1800);
    } finally {
      setSavingNotes(false);
    }
  };

  const submitChallenge = async (
    userText: string,
    action: "submit" | "show-solution" = "submit",
    attachments: ChatAttachmentDraft[] = []
  ) => {
    if (action === "submit" && userText.trim().length === 0) return;

    const displayText =
      action === "show-solution" && !userText.trim()
        ? "Please show me the worked solution."
        : userText;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: displayText,
      attachments: attachments.length > 0 ? attachments : undefined,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsThinking(true);
    setMascotState("thinking");

    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionState: tutorState,
          userMessage: displayText,
          action,
        }),
      });

      const data = (await res.json()) as TutorApiResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || `Provider connection error (${res.status})`);
      }

      setTutorState(data.state);
      setApiMeta(data.meta);

      const revealPracticeTrace =
        data.state.stage === "completed" &&
        (data.response.type === "solution" ||
          data.response.type === "completion");

      const assistantMessage: ChatMessage = {
        id: `flora-${Date.now()}`,
        role: "assistant",
        kind: data.response.type,
        content: data.response.message,
        completion: data.response.completion,
        checkpointsChecked: data.state.checkpointsChecked,
        visual: revealPracticeTrace
          ? {
              type: "binary-search-trace",
              title: "Worked Trace: Target 31",
              array: [...PRACTICE_ARRAY],
              target: PRACTICE_TARGET,
            }
          : undefined,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
      setIsThinking(false);

      if (data.response.correctness === "correct") {
        setMascotState("success");
        scheduleIdle(2400);
      } else {
        setMascotState("explaining");
        scheduleIdle(1600);
      }
    } catch (err) {
      setIsThinking(false);
      setMascotState("error");
      const errMsg =
        err instanceof Error
          ? err.message
          : "Could not reach the AI provider. Please check Settings and try again.";
      setMessages((prev) => [
        ...prev,
        {
          id: `flora-err-${Date.now()}`,
          role: "assistant",
          kind: "redirect",
          content: `${errMsg}\n\nNo turn was consumed. Check your API provider configuration in Settings.`,
          createdAt: new Date().toISOString(),
        },
      ]);
      scheduleIdle(2200);
    }
  };

  const submitGeneralStream = async (
    userText: string,
    attachments: ChatAttachmentDraft[],
    lessonMode = false
  ) => {
    const attachmentContext = attachments
      .map((a) =>
        a.textPreview
          ? `File: ${a.name} (${a.extension})\n${a.textPreview}`
          : `Attached file: ${a.name} (${a.extension}, ${a.sizeBytes} bytes)`
      )
      .join("\n\n");

    const imageDataUrls = attachments
      .map((a) => a.imageDataUrl)
      .filter((u): u is string => Boolean(u))
      .slice(0, 3);

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: userText || `Uploaded ${attachments.map((a) => a.name).join(", ")}`,
      attachments: attachments.length > 0 ? attachments : undefined,
      createdAt: new Date().toISOString(),
    };

    const assistantId = `flora-${Date.now() + 1}`;
    const historyPayload = [
      ...messages
        .filter((m) => m.createdAt !== "initial")
        .map((m) => ({ role: m.role, content: m.content })),
      {
        role: "user" as const,
        content: userMsg.content,
        attachmentContext: attachmentContext || undefined,
        imageDataUrls: imageDataUrls.length > 0 ? imageDataUrls : undefined,
      },
    ];

    setMessages((prev) => [
      ...prev,
      userMsg,
      {
        id: assistantId,
        role: "assistant",
        kind: "explanation",
        content: "",
        createdAt: new Date().toISOString(),
        lessonPending: lessonMode,
      },
    ]);
    setIsThinking(true);
    setMascotState("thinking");

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: historyPayload,
          lessonMode: lessonMode || undefined,
        }),
      });

      if (!res.ok || !res.body) {
        const errPayload = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(
          errPayload?.error || `Provider connection error (${res.status})`
        );
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n\n");
        buffer = lines.pop() ?? "";

        for (const chunk of lines) {
          const line = chunk.trim();
          if (!line.startsWith("data:")) continue;
          try {
            const event = JSON.parse(
              line.slice(5).trim()
            ) as GeneralChatStreamEvent;

            if (event.type === "meta" && event.meta) {
              setApiMeta(event.meta);
            } else if (event.type === "delta" && event.text) {
              setMascotState("explaining");
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: m.content + event.text }
                    : m
                )
              );
            } else if (event.type === "visual" && event.visual) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, visual: event.visual } : m
                )
              );
            } else if (event.type === "lesson" && event.lesson) {
              // Structured lesson arrived in a single call: keep the whole
              // lesson on the message (persisted with the session) and store a
              // Markdown copy in `content` for history replay + note generation.
              const lesson = event.lesson;
              setMascotState("explaining");
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        lesson,
                        lessonPending: false,
                        content: lessonToMarkdown(lesson),
                      }
                    : m
                )
              );
            } else if (event.type === "error") {
              setMascotState("error");
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        lessonPending: false,
                        content:
                          m.content ||
                          `Provider error: ${event.error ?? "Unable to generate response."}`,
                      }
                    : m
                )
              );
            }
          } catch {
            // Ignore malformed SSE event
          }
        }
      }

      // Lesson mode: the structured lesson arrives on its own `lesson` event
      // (parsed server-side). Navigating its steps afterwards is purely local —
      // no further API calls — and the whole lesson is kept on the message.
      if (lessonMode) {
        setMessages((prev) =>
          prev.map((m) => {
            if (m.id !== assistantId) return m;
            if (m.lesson) return { ...m, lessonPending: false };
            if (!m.content.trim()) {
              return {
                ...m,
                lessonPending: false,
                content:
                  "I couldn't assemble that lesson just now. Please ask again and I'll rebuild it.",
              };
            }
            return { ...m, lessonPending: false };
          })
        );
      }

      setIsThinking(false);
      scheduleIdle(1400);
    } catch (err) {
      setIsThinking(false);
      setMascotState("error");
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                lessonPending: false,
                content:
                  err instanceof Error
                    ? `Could not connect to AI chat route: ${err.message}`
                    : "Could not connect to AI chat route.",
              }
            : m
        )
      );
      scheduleIdle(2000);
    }
  };

  const handleSend = (text: string, attachments: ChatAttachmentDraft[]) => {
    if (mode === "challenge") {
      void submitChallenge(text, "submit", attachments);
      return;
    }
    // A "learn a topic" ask becomes a single-call, multi-step guided lesson;
    // everything else (follow-ups, clarifications, personalization) stays a
    // normal single streaming reply.
    const lessonMode = isLessonRequest(text);
    void submitGeneralStream(text, attachments, lessonMode);
  };

  const isChallengeCompleted =
    mode === "challenge" && tutorState.stage === "completed";

  return (
    <div className="flex h-[calc(100dvh-3.25rem)] md:h-dvh flex-col overflow-hidden">
      {/* Compact fixed top Learn header */}
      <header className="shrink-0 z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-soft)] bg-[var(--bg-canvas)]/95 px-4 py-2 sm:px-6">
        <div className="flex items-center gap-2.5 min-w-0">
          <FloraMascot state={mascotState} size="sm" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-heading text-[17px] sm:text-[19px] font-semibold tracking-tight text-[var(--text-primary)] truncate">
                {mode === "challenge"
                  ? "Binary Search Challenge"
                  : "General Study"}
              </h1>
              {apiMeta && (
                <Badge
                  tone={apiMeta.mode === "live" ? "success" : "neutral"}
                  className="shrink-0"
                >
                  {apiMeta.mode === "live"
                    ? `Live · ${apiMeta.providerName}`
                    : "Demo Mode"}
                </Badge>
              )}
            </div>
            <p className="hidden sm:block text-[11.5px] text-[var(--text-muted)] truncate">
              {learnerName ? `Welcome, ${learnerName} · ` : ""}
              {mode === "challenge"
                ? "Teach, don't tell · Concept Card grounded"
                : "Any topic · guided explanations & dynamic visuals"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Learning mode"
            className="inline-flex rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-0.5"
          >
            <button
              type="button"
              aria-pressed={mode === "challenge"}
              onClick={() => handleModeSwitch("challenge")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[12px] font-medium transition-colors cursor-pointer ${
                mode === "challenge"
                  ? "bg-[var(--bg-selected)] text-[var(--accent-primary)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Target className="h-3.5 w-3.5" />
              <span>Challenge</span>
            </button>
            <button
              type="button"
              aria-pressed={mode === "general"}
              onClick={() => handleModeSwitch("general")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[12px] font-medium transition-colors cursor-pointer ${
                mode === "general"
                  ? "bg-[var(--bg-selected)] text-[var(--accent-primary)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>General</span>
            </button>
          </div>

          {mode === "challenge" && (
            <>
              <Button
                variant={showDemoVisualizer ? "subtle" : "secondary"}
                size="sm"
                onClick={() => setShowDemoVisualizer((v) => !v)}
                aria-expanded={showDemoVisualizer}
                title="Toggle sample Binary Search visualizer"
              >
                {showDemoVisualizer ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">Visual Demo</span>
              </Button>

              {!isChallengeCompleted && (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isThinking}
                  onClick={() => void submitChallenge("", "show-solution")}
                  title="Reveal the complete worked solution and end this run"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Show Solution</span>
                </Button>
              )}
            </>
          )}

          {mode === "general" && messages.length > 1 && (
            savedNoteId ? (
              <Link
                href={`/notes?noteId=${encodeURIComponent(savedNoteId)}`}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--bg-success)] px-3 text-xs font-medium text-[var(--text-primary)] border border-[var(--success-border)]"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Open Note</span>
              </Link>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                disabled={savingNotes || isThinking}
                onClick={() => void handleSaveNotes()}
              >
                <NotebookPen className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {savingNotes ? "Saving..." : "Save Notes"}
                </span>
              </Button>
            )
          )}

          <Button
            variant="ghost"
            size="sm"
            disabled={isThinking}
            onClick={handleReset}
            aria-label="Start fresh run"
            title="Start a fresh run"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">New run</span>
          </Button>
        </div>
      </header>

      {/* Practice problem always visible during Challenge Mode */}
      {mode === "challenge" && (
        <PracticeProblemBar
          turnCount={tutorState.turnCount}
          maxTurns={tutorState.maxTurns}
          hintCount={tutorState.hintCount}
          maxHints={tutorState.maxHints}
          stage={tutorState.stage}
        />
      )}

      {/* Progressive, one-stage-at-a-time guidance (never reveals the answer) */}
      {mode === "challenge" && <ChallengeStepGuide tutorState={tutorState} />}

      {/* Collapsible conceptual demo visualizer (bounded height so conversation stays scrollable) */}
      {mode === "challenge" && showDemoVisualizer && (
        <div className="flora-scroll shrink-0 max-h-[38dvh] overflow-y-auto border-b border-[var(--border-soft)] bg-[var(--bg-canvas)] px-4 py-3 sm:px-6">
          <div className="mx-auto w-full max-w-[720px]">
            <BinarySearchVisualizer
              array={DEMO_ARRAY}
              target={DEMO_TARGET}
              title="Conceptual Demo (Sample Array)"
            />
          </div>
        </div>
      )}

      <MessageList messages={messages} isThinking={isThinking} />

      {isChallengeCompleted ? (
        <div className="shrink-0 z-20 border-t border-[var(--border-soft)] bg-[var(--bg-canvas)]/95 px-4 py-2.5 sm:px-6">
          <div className="mx-auto flex w-full max-w-[720px] flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] px-4 py-3">
            <div>
              <p className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                Run complete · {tutorState.understanding}
              </p>
              <p className="text-[12px] text-[var(--text-muted)]">
                No additional turns remain in this run. Start a fresh run to
                practice again.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {savedNoteId ? (
                <Link
                  href={`/notes?noteId=${encodeURIComponent(savedNoteId)}`}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--bg-success)] px-3 text-xs font-medium text-[var(--text-primary)] border border-[var(--success-border)]"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Open Notes &amp; Cards</span>
                </Link>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={savingNotes}
                  onClick={() => void handleSaveNotes()}
                >
                  <NotebookPen className="h-3.5 w-3.5" />
                  <span>{savingNotes ? "Generating..." : "Save Study Notes"}</span>
                </Button>
              )}

              <Button variant="primary" size="sm" onClick={handleReset}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Start Fresh Run</span>
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <Composer
          onSend={handleSend}
          onTypingChange={handleTypingChange}
          disabled={isThinking}
          placeholder={
            mode === "challenge"
              ? "Trace initial low/high, every mid step, boundary updates, final index, and count..."
              : "Ask Flora about any concept, or attach notes/code..."
          }
        />
      )}
    </div>
  );
}
