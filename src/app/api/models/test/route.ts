import { NextResponse } from "next/server";
import {
  getCompatibleModels,
  NoCompatibleModelError,
  ProviderConnectionError,
  resolveProvider,
} from "@/lib/ai/provider";
import { readServerProviderCookie } from "@/lib/ai/server-session";
import { ClientProviderConfigSchema } from "@/lib/tutor/schema";

export async function POST(req: Request) {
  try {
    const json = await req.json().catch(() => ({}));
    const parsed = ClientProviderConfigSchema.safeParse(json);
    const config = parsed.success ? parsed.data : readServerProviderCookie(req);

    const provider = resolveProvider(config);
    if (provider.isMock) {
      return NextResponse.json({
        ok: true,
        providerName: provider.displayName,
        isMock: true,
      });
    }

    const models = await getCompatibleModels(provider, true);
    if (models.length === 0) {
      throw new NoCompatibleModelError(provider.displayName);
    }

    return NextResponse.json({
      ok: true,
      providerName: provider.displayName,
      isMock: false,
    });
  } catch (err) {
    const message =
      err instanceof ProviderConnectionError
        ? err.message
        : err instanceof Error
          ? err.message
          : "Unable to verify provider connection.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
