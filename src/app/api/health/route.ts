import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAIAvailable, getAIError } from "@/lib/ai/client";

export async function GET() {
  const checks: { name: string; ok: boolean; detail?: string }[] = [];

  // database
  try {
    await db.user.count();
    checks.push({ name: "database", ok: true });
  } catch (e) {
    checks.push({ name: "database", ok: false, detail: (e as Error).message });
  }

  // AI
  const aiOk = await isAIAvailable();
  checks.push({ name: "ai", ok: aiOk, detail: aiOk ? undefined : await getAIError() ?? "no key" });

  // counts (sanity)
  let counts: Record<string, number> = {};
  try {
    const [users, surahs, missions, agents] = await Promise.all([
      db.user.count(),
      db.quranSurah.count(),
      db.mission.count(),
      db.aIAgent.count(),
    ]);
    counts = { users, surahs, missions, agents };
  } catch {}

  const allOk = checks.every((c) => c.ok);
  return NextResponse.json(
    {
      status: allOk ? "ok" : "degraded",
      ts: new Date().toISOString(),
      checks,
      counts,
    },
    { status: allOk ? 200 : 503 }
  );
}
