import { NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { runAgent, type OrchestratorEvent } from "@/lib/agent/orchestrator";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * POST /api/agent  — اجرای مرکزی ایجنت با رویدادهای زنده (SSE-style stream)
 * body: { message, conversationId? }
 */
export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return new Response(JSON.stringify({ error: "UNAUTHORIZED" }), { status: 401 });

  const { message, conversationId } = (await req.json()) as { message?: string; conversationId?: string };
  if (!message?.trim()) return new Response(JSON.stringify({ error: "پیام خالی است" }), { status: 400 });

  // Rate limit ساده: حداکثر ۳۰ درخواست در دقیقه برای هر کاربر
  const minuteAgo = new Date(Date.now() - 60_000);
  const recent = await db.aIRequest.count({ where: { userId: user.id, createdAt: { gte: minuteAgo } } });
  if (recent > 30) {
    return new Response(JSON.stringify({ error: "تعداد درخواست زیاد است؛ کمی صبر کن." }), { status: 429 });
  }
  await db.aIRequest.create({
    data: { userId: user.id, prompt: `agent: ${message.slice(0, 180)}`, status: "OK" },
  });

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: OrchestratorEvent) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(e)}\n\n`));
      try {
        const result = await runAgent({
          userId: user.id,
          role: user.role,
          message,
          conversationId,
          onEvent: (e) => {
            if (e.type === "text") return; // متن نهایی جداگانه ارسال می‌شود
            send(e);
          },
        });
        // متن پاسخ به‌صورت تدریجی برای حس زنده بودن
        const words = result.reply.split(/(\s+)/);
        let acc = "";
        for (let i = 0; i < words.length; i += 3) {
          acc += words.slice(i, i + 3).join("");
          send({ type: "text", text: acc });
          await new Promise((r) => setTimeout(r, 24));
        }
        send({ type: "done", text: JSON.stringify({ conversationId: result.conversationId, fallback: result.fallback, memoryUsed: result.memoryUsed }) });
      } catch (e) {
        send({ type: "state", state: "error" });
        send({ type: "text", text: "خطایی رخ داد. دوباره تلاش کن." });
        send({ type: "done", text: "{}" });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
