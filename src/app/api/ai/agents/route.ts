import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { listAgentsForRole } from "@/lib/ai/gateway";

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ agents: [] });

  const agents = await listAgentsForRole(user.role);
  const conversations = await db.aIConversation.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    take: 20,
    include: {
      agent: { select: { name: true, slug: true } },
      _count: { select: { messages: true } },
    },
  });
  return NextResponse.json({
    agents: agents.map((a) => ({
      id: a.id,
      name: a.name,
      slug: a.slug,
      description: a.description,
      model: a.model,
    })),
    conversations: conversations.map((c) => ({
      id: c.id,
      title: c.title,
      agentName: c.agent?.name ?? null,
      agentSlug: c.agent?.slug ?? null,
      messageCount: c._count.messages,
      updatedAt: c.updatedAt,
    })),
  });
}
