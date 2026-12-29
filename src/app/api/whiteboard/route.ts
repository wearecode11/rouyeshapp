import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { visionAnalyze } from "@/lib/ai/gateway";

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const boards = await db.whiteboard.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    take: 30,
  });
  return NextResponse.json({ whiteboards: boards });
}

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { title, data } = await req.json();
  const board = await db.whiteboard.create({
    data: {
      userId: user.id,
      title: title ?? "تخته بدون عنوان",
      data: typeof data === "string" ? data : JSON.stringify(data ?? {}),
    },
  });
  return NextResponse.json({ ok: true, whiteboard: board });
}

export async function PATCH(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { id, title, data } = await req.json();
  const board = await db.whiteboard.findUnique({ where: { id } });
  if (!board || board.userId !== user.id) {
    return NextResponse.json({ error: "تخته یافت نشد" }, { status: 404 });
  }
  const updated = await db.whiteboard.update({
    where: { id },
    data: {
      ...(title !== undefined ? { title } : {}),
      ...(data !== undefined ? { data: typeof data === "string" ? data : JSON.stringify(data) } : {}),
    },
  });
  return NextResponse.json({ ok: true, whiteboard: updated });
}
