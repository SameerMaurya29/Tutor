import { NextResponse } from "next/server";
import {
  clearModelDiscoveryCache,
  getCompatibleModels,
  NoCompatibleModelError,
  ProviderConnectionError,
  resolveProvider,
} from "@/lib/ai/provider";
import {
  buildClearProviderCookieHeader,
  buildSetProviderCookieHeader,
  readServerProviderCookie,
} from "@/lib/ai/server-session";
import { ClientProviderConfigSchema } from "@/lib/tutor/schema";

export async function GET(req: Request) {
  const cookieConfig = readServerProviderCookie(req);
  if (cookieConfig) {
    try {
      const provider = resolveProvider(cookieConfig);
      return NextResponse.json({
        connected: !provider.isMock,
        provider: cookieConfig.provider,
        providerName: provider.displayName,
        source: cookieConfig.provider === "mock" ? "none" : "user",
        baseUrl: cookieConfig.baseUrl,
      });
    } catch {
      return NextResponse.json({
        connected: false,
        provider: cookieConfig.provider,
        source: "none",
      });
    }
  }

  try {
    const envProvider = resolveProvider(undefined);
    return NextResponse.json({
      connected: !envProvider.isMock,
      provider: envProvider.isMock ? "mock" : envProvider.id,
      providerName: envProvider.displayName,
      source: envProvider.isMock ? "none" : "server",
    });
  } catch {
    return NextResponse.json({
      connected: false,
      provider: "mock",
      source: "none",
    });
  }
}

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = ClientProviderConfigSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Invalid provider configuration." },
        { status: 400 }
      );
    }

    const config = parsed.data;
    if (config.provider === "mock") {
      const res = NextResponse.json({
        ok: true,
        provider: "mock",
        providerName: "Demo Mode",
      });
      res.headers.set("Set-Cookie", buildSetProviderCookieHeader({ provider: "mock" }));
      return res;
    }

    const provider = resolveProvider(config);
    clearModelDiscoveryCache();
    const models = await getCompatibleModels(provider, true);

    if (models.length === 0) {
      throw new NoCompatibleModelError(provider.displayName);
    }

    const res = NextResponse.json({
      ok: true,
      provider: provider.id,
      providerName: provider.displayName,
    });
    res.headers.set("Set-Cookie", buildSetProviderCookieHeader(config));
    return res;
  } catch (err) {
    const message =
      err instanceof ProviderConnectionError
        ? err.message
        : err instanceof Error
          ? err.message
          : "Unable to connect to the selected AI provider.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}

export async function DELETE() {
  clearModelDiscoveryCache();
  const res = NextResponse.json({ ok: true });
  res.headers.set("Set-Cookie", buildClearProviderCookieHeader());
  return res;
}
