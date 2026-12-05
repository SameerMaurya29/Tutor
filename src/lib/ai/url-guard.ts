/**
 * Guards user-supplied AI provider endpoints against Server-Side Request
 * Forgery (SSRF). The server fetches these URLs, so a malicious value could
 * otherwise reach cloud metadata services or internal networks.
 */

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "::1", "[::1]"]);

type HostScope = "loopback" | "private" | null;

function classifyHost(hostname: string): HostScope {
  const host = hostname.toLowerCase();

  if (LOOPBACK_HOSTS.has(host)) return "loopback";
  if (host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    return "private";
  }

  const v4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const a = Number(v4[1]);
    const b = Number(v4[2]);
    if (a === 127 || a === 0) return "loopback";
    if (a === 10) return "private";
    if (a === 169 && b === 254) return "private"; // link-local / cloud metadata
    if (a === 192 && b === 168) return "private";
    if (a === 172 && b >= 16 && b <= 31) return "private";
  }

  if (host.startsWith("fe80") || host.startsWith("fc") || host.startsWith("fd")) {
    return "private";
  }

  return null;
}

/**
 * Returns an error message when the endpoint is unsafe, or null when valid.
 * Local endpoints are only allowed where the caller opts in (Ollama / LM Studio,
 * or non-production development).
 */
export function validateProviderBaseUrl(
  rawUrl: string,
  options: { allowLocal?: boolean } = {}
): string | null {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return "Provider endpoint must be a valid http(s) URL.";
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return "Provider endpoint must use http or https.";
  }

  if (url.username || url.password) {
    return "Provider endpoint must not embed credentials.";
  }

  const allowLocal = options.allowLocal === true;

  if (!allowLocal && process.env.NODE_ENV === "production" && url.protocol === "http:") {
    return "Provider endpoint must use https in production.";
  }

  const scope = classifyHost(url.hostname);
  if (scope && !allowLocal) {
    return "Provider endpoint must be a public host; local and private network addresses are blocked.";
  }

  return null;
}
