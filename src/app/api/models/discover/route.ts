import { NextResponse } from "next/server";
import {
  getCompatibleModels,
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
    const models = await getCompatibleModels(provider, true);

    if (models.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          error: `No compatible chat models found for ${provider.displayName}.`,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      providerName: provider.displayName,
      compatibleCount: models.length,
    });
  } catch (err) {
    const message =
      err instanceof ProviderConnectionError
        ? err.message
        : err instanceof Error
          ? err.message
          : "Model discovery failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
