import {
  executeStreamWithFailover,
  extractJsonFromText,
  ProviderConnectionError,
  resolveProvider,
} from "@/lib/ai/provider";
import { readServerProviderCookie } from "@/lib/ai/server-session";
import { parseLessonPayload } from "@/lib/lessons/lesson";
import { buildGeneralStudySystemPrompt } from "@/lib/tutor/prompts/system-prompt";
import {
  DynamicVisualSchema,
  GeneralChatRequestSchema,
} from "@/lib/tutor/schema";
import type { GeneralChatStreamEvent } from "@/lib/tutor/types";

function encodeEvent(event: GeneralChatStreamEvent): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(event)}\n\n`);
}

function getPartialTagPrefixLength(text: string): number {
  const tag = "<flora-visual";
  const lower = text.toLowerCase();
  for (let len = Math.min(tag.length, lower.length); len >= 1; len -= 1) {
    if (lower.endsWith(tag.slice(0, len))) {
      return len;
    }
  }
  return 0;
}

function validateVisualJson(rawInner: string): string | null {
  try {
    const rawJson = extractJsonFromText(rawInner);
    const parsed = DynamicVisualSchema.safeParse(rawJson);
    return parsed.success ? JSON.stringify(parsed.data) : null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const parsed = GeneralChatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return new Response(
      JSON.stringify({ error: "Invalid chat request payload." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const { messages, lessonMode, providerConfig } = parsed.data;
  const effectiveConfig = providerConfig ?? readServerProviderCookie(req);

  let provider;
  try {
    provider = resolveProvider(effectiveConfig);
  } catch (err) {
    return new Response(
      JSON.stringify({
        error:
          err instanceof ProviderConnectionError
            ? err.message
            : "AI provider is not configured. Please check Settings.",
      }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const systemPrompt = buildGeneralStudySystemPrompt(Boolean(lessonMode));
  const isLesson = Boolean(lessonMode);

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(
        encodeEvent({
          type: "meta",
          meta: {
            mode: provider.isMock ? "mock" : "live",
            providerName: provider.displayName,
            warning: provider.isMock
              ? "Demo Mode: connect a live AI provider in Settings for real-time general tutoring."
              : undefined,
          },
        })
      );

      let pending = "";
      // In lesson mode we do NOT stream the raw model output to the client.
      // The complete response is buffered, parsed into a structured lesson
      // (steps array), and emitted as a single `lesson` event so the learner
      // only ever sees one step at a time.
      let lessonRaw = "";

      const flushInlineSafe = (flushEnd: boolean) => {
        while (pending.length > 0) {
          const openIdx = pending.search(/<flora-visual\b/i);

          if (openIdx === -1) {
            const partialLen = flushEnd ? 0 : getPartialTagPrefixLength(pending);
            const emitLen = pending.length - partialLen;
            if (emitLen > 0) {
              controller.enqueue(
                encodeEvent({ type: "delta", text: pending.slice(0, emitLen) })
              );
              pending = pending.slice(emitLen);
            }
            break;
          }

          // Emit all prose preceding the <flora-visual> tag immediately
          if (openIdx > 0) {
            controller.enqueue(
              encodeEvent({ type: "delta", text: pending.slice(0, openIdx) })
            );
            pending = pending.slice(openIdx);
          }

          const openCloseBracket = pending.indexOf(">");
          if (openCloseBracket === -1) {
            if (flushEnd) pending = "";
            break;
          }

          const closeMatch = pending
            .slice(openCloseBracket + 1)
            .match(/<\/flora-visual>/i);
          if (!closeMatch || closeMatch.index === undefined) {
            // Incomplete tag while streaming — drop cleanly if stream ended without closing
            if (flushEnd) pending = "";
            break;
          }

          const innerStart = openCloseBracket + 1;
          const innerEnd = innerStart + closeMatch.index;
          const closeEnd = innerEnd + closeMatch[0].length;
          const validJson = validateVisualJson(
            pending.slice(innerStart, innerEnd)
          );

          if (validJson) {
            controller.enqueue(
              encodeEvent({
                type: "delta",
                text: `\n\n<flora-visual>${validJson}</flora-visual>\n\n`,
              })
            );
          }

          pending = pending.slice(closeEnd);
        }
      };

      try {
        await executeStreamWithFailover(
          provider,
          { systemPrompt, messages, lessonMode: isLesson },
          (chunk) => {
            if (isLesson) {
              lessonRaw += chunk;
              return;
            }
            pending += chunk;
            flushInlineSafe(false);
          }
        );

        if (isLesson) {
          const lesson = parseLessonPayload(lessonRaw);
          if (lesson) {
            controller.enqueue(encodeEvent({ type: "lesson", lesson }));
          } else if (lessonRaw.trim()) {
            // Could not structure the response — deliver it as a normal reply
            // so content is never lost.
            pending += lessonRaw;
            flushInlineSafe(true);
          }
        } else {
          flushInlineSafe(true);
        }

        controller.enqueue(encodeEvent({ type: "done" }));
      } catch (err) {
        controller.enqueue(
          encodeEvent({
            type: "error",
            error:
              err instanceof Error
                ? err.message
                : "Provider connection error: unable to stream from a compatible model.",
          })
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
