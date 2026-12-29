import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const conversations = await db.aIConversation.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    take: 20,
    include: {
      agent: { select: { name: true, slug: true } },
      messages: { orderBy: { createdAt: "asc" }, take: 100 },
    },
  });
  return NextResponse.json({
    conversations: conversations.map((c) => ({
      id: c.id,
      title: c.title,
      agentName: c.agent?.name ?? null,
      agentSlug: c.agent?.slug ?? null,
      context: c.context,
      messages: c.messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        citations: JSON.parse(m.citations) as string[],
        createdAt: m.createdAt,
      })),
    })),
  });
}

export async function DELETE(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id لازم است" }, { status: 400 });
  const conv = await db.aIConversation.findUnique({ where: { id } });
  if (!conv || conv.userId !== user.id) {
    return NextResponse.json({ error: "یافت نشد" }, { status: 404 });
  }
  await db.aIConversation.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
