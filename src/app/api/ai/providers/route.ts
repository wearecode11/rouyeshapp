import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession, isAdmin } from "@/lib/session";

export async function GET() {
  const user = await getSession();
  if (!user || !isAdmin(user.role)) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  const providers = await db.aIProvider.findMany({ orderBy: { priority: "asc" } });
  // mask keys
  return NextResponse.json({
    providers: providers.map((p) => ({
      id: p.id,
      name: p.name,
      kind: p.kind,
      baseURL: p.baseURL,
      model: p.model,
      isActive: p.isActive,
      priority: p.priority,
      capabilities: JSON.parse(p.capabilities),
      hasKey: !!p.apiKeyEnc,
      keyMasked: p.apiKeyEnc ? p.apiKeyEnc.slice(0, 4) + "•".repeat(8) : null,
    })),
  });
}

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user || !isAdmin(user.role)) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  const { name, kind, baseURL, apiKey, model, isActive, priority, capabilities } = await req.json();
  if (!name || !baseURL || !model) {
    return NextResponse.json({ error: "نام، آدرس و مدل الزامی است" }, { status: 400 });
  }
  const provider = await db.aIProvider.create({
    data: {
      name,
      kind: kind ?? "OPENAI_COMPATIBLE",
      baseURL,
      apiKeyEnc: apiKey ? `env:${name.replace(/\s/g, "_").toUpperCase()}_API_KEY` : null,
      model,
      isActive: isActive ?? true,
      priority: priority ?? 10,
      capabilities: JSON.stringify(capabilities ?? ["chat"]),
    },
  });
  await db.auditLog.create({
    data: { actorId: user.id, action: "AI_PROVIDER_CREATE", target: provider.id, metadata: JSON.stringify({ name }) },
  });
  return NextResponse.json({ ok: true, providerId: provider.id });
}
