import { NextResponse, type NextRequest } from "next/server";

/**
 * Lightweight in-memory rate limiter for the AI tutor and chat API routes.
 *
 * Uses a fixed-window counter keyed by client IP. This protects a single
 * Next.js instance from runaway AI-credit consumption; for multi-instance
 * deployments replace the Map with a shared store (e.g. Upstash Redis).
 */

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_MINUTE = 60;
const tracked = new Map<string, { count: number; resetAt: number }>();

const TRACKED_PREFIXES = ["/api/chat", "/api/tutor", "/api/models"];

/** Reject cross-site state-changing API calls (CSRF defense in depth). */
function isSameOriginMutation(req: NextRequest): boolean {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;

  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser clients do not send Origin

  const host =
    req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function clientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "anonymous"
  );
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isTracked = TRACKED_PREFIXES.some((p) => pathname.startsWith(p));
  if (!isTracked) return NextResponse.next();

  if (!isSameOriginMutation(req)) {
    return NextResponse.json(
      { error: "Cross-origin request blocked." },
      { status: 403 }
    );
  }

  // Keep the counter map bounded on long-lived instances.
  if (tracked.size > 5_000) {
    const cutoff = Date.now();
    for (const [key, value] of tracked) {
      if (value.resetAt <= cutoff) tracked.delete(key);
    }
  }

  const ip = clientIp(req);
  const now = Date.now();
  const entry = tracked.get(ip);

  if (!entry || entry.resetAt <= now) {
    tracked.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return NextResponse.next();
  }

  if (entry.count >= MAX_REQUESTS_PER_MINUTE) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down and try again shortly." },
      { status: 429 }
    );
  }

  entry.count += 1;
  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};
