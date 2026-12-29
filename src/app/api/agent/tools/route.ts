import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { runToolDirect } from "@/lib/agent/orchestrator";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * POST /api/agent/tools — اجرای مستقیم یک ابزار (برای جریان تأیید کاربر)
 * body: { toolId, args }
 */
export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { toolId, args } = (await req.json()) as { toolId?: string; args?: Record<string, unknown> };
  if (!toolId) return NextResponse.json({ error: "toolId الزامی است" }, { status: 400 });

  const exec = await runToolDirect({ userId: user.id, role: user.role, toolId, args: args ?? {} });

  // ثبت وقفه برای پاسخگویی
  await db.auditLog.create({
    data: {
      actorId: user.id,
      action: `agent.tool.${toolId}`,
      target: String(args?.documentId ?? args?.userMissionId ?? args?.surah ?? ""),
      metadata: JSON.stringify({ state: exec.state, summary: exec.summary }),
    },
  });

  return NextResponse.json({ execution: exec });
}
