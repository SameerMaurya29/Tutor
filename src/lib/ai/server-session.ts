import crypto from "crypto";
import type { ClientProviderConfig } from "@/lib/tutor/types";
import { ClientProviderConfigSchema } from "@/lib/tutor/schema";

const COOKIE_NAME = "flora_ai_session";
const MAX_AGE_SEC = 60 * 60 * 24 * 7; // 7 days

function getCookieSecretKey(): Buffer {
  const globalStore = globalThis as unknown as {
    __floraCookieSecret?: string;
  };
  if (!globalStore.__floraCookieSecret) {
    const configured =
      process.env.FLORA_COOKIE_SECRET?.trim() ||
      process.env.VERCEL_PROJECT_ID?.trim();

    if (configured) {
      globalStore.__floraCookieSecret = configured;
    } else if (process.env.NODE_ENV === "production") {
      // Never fall back to a published constant in production: a known secret
      // would let anyone forge an authenticated provider cookie. A random
      // per-process secret keeps cookies valid for this instance only.
      globalStore.__floraCookieSecret = crypto.randomBytes(32).toString("hex");
      console.warn(
        "[flora] FLORA_COOKIE_SECRET is not set. Using a random per-process secret; set it to keep AI sessions stable across restarts."
      );
    } else {
      globalStore.__floraCookieSecret = "flora-dev-cookie-secret-change-in-prod";
    }
  }
  return crypto
    .createHash("sha256")
    .update(globalStore.__floraCookieSecret)
    .digest();
}

function encryptPayload(jsonText: string): string {
  const key = getCookieSecretKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(jsonText, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [
    iv.toString("base64url"),
    tag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

function decryptPayload(token: string): string | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const iv = Buffer.from(parts[0], "base64url");
    const tag = Buffer.from(parts[1], "base64url");
    const encrypted = Buffer.from(parts[2], "base64url");
    const key = getCookieSecretKey();
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

export function readServerProviderCookie(
  req: Request
): ClientProviderConfig | undefined {
  const cookieHeader = req.headers.get("cookie");
  if (!cookieHeader) return undefined;

  const cookies = cookieHeader.split(";");
  for (const part of cookies) {
    const eqIndex = part.indexOf("=");
    if (eqIndex === -1) continue;
    const name = part.slice(0, eqIndex).trim();
    if (name !== COOKIE_NAME) continue;
    const value = decodeURIComponent(part.slice(eqIndex + 1).trim());
    const decrypted = decryptPayload(value);
    if (!decrypted) return undefined;
    try {
      const parsed = ClientProviderConfigSchema.safeParse(JSON.parse(decrypted));
      return parsed.success ? parsed.data : undefined;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export function buildSetProviderCookieHeader(
  config: ClientProviderConfig
): string {
  const encoded = encodeURIComponent(encryptPayload(JSON.stringify(config)));
  const secureFlag = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_NAME}=${encoded}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE_SEC}${secureFlag}`;
}

export function buildClearProviderCookieHeader(): string {
  const secureFlag = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secureFlag}`;
}
