import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { streamChat } from "@/lib/ai/gateway";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return new Response(JSON.stringify({ error: "UNAUTHORIZED" }), { status: 401, headers: { "content-type": "application/json" } });

  const body = await req.json();
  const { agentSlug, messages, conversationId, context } = body as {
    agentSlug: string;
    messages: { role: "user" | "assistant" | "system"; content: string }[];
    conversationId?: string;
    context?: string;
  };

  if (!agentSlug || !Array.isArray(messages) || messages.length === 0) {
    return new Response(JSON.stringify({ error: "پارامترهای نامعتبر" }), { status: 400, headers: { "content-type": "application/json" } });
  }

  // quota check
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayCount = await db.aIRequest.count({
    where: { userId: user.id, createdAt: { gte: today } },
  });
  if (todayCount >= 50) {
    return new Response(
      JSON.stringify({ error: "سقف روزانه درخواست هوش مصنوعی شما تکمیل شده است. فردا دوباره تلاش کنید." }),
      { status: 429, headers: { "content-type": "application/json" } }
    );
  }

  const { conversationId: convId, stream, fallbackMode, agent } = await streamChat({
    agentSlug,
    userId: user.id,
    conversationId,
    messages,
    context,
  });

  // Transform generator into a ReadableStream of SSE-style chunks
  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
      send({ type: "meta", conversationId: convId, fallbackMode, agentName: agent?.name ?? "یار رشد" });
      try {
        for await (const chunk of stream) {
          send({ type: "delta", text: chunk });
        }
        send({ type: "done" });
      } catch (e) {
        send({ type: "error", message: (e as Error).message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      "x-conversation-id": convId,
    },
  });
}
