import { db } from "@/lib/db";
import { getAIClient, isAIAvailable } from "./client";
import type { AIAgent } from "@prisma/client";

/**
 * AI Gateway — routes chat requests through configured agent + provider.
 * Falls back gracefully when AI is not available (env not configured).
 */
export type ChatRole = "system" | "user" | "assistant";
export interface ChatTurn {
  role: ChatRole;
  content: string;
  attachments?: { type: "image" | "file"; url: string; name?: string }[];
}

export interface ChatStreamOptions {
  agentSlug: string;
  userId: string;
  conversationId?: string;
  messages: ChatTurn[];
  context?: string; // e.g. "quran:ayah:1:5"
}

export interface ChatStreamResult {
  conversationId: string;
  /** AsyncGenerator that yields incremental text chunks. */
  stream: AsyncGenerator<string, void, unknown>;
  fallbackMode: boolean;
  agent: AIAgent | null;
}

export async function resolveAgent(slug: string): Promise<AIAgent | null> {
  return db.aIAgent.findFirst({ where: { slug, isActive: true } });
}

export async function getAgentById(id: string): Promise<AIAgent | null> {
  return db.aIAgent.findUnique({ where: { id } });
}

export async function listAgentsForRole(role: string): Promise<AIAgent[]> {
  const agents = await db.aIAgent.findMany({ where: { isActive: true }, orderBy: { createdAt: "asc" } });
  return agents.filter((a) => {
    try {
      const roles = JSON.parse(a.accessRoles) as string[];
      return roles.length === 0 || roles.includes(role);
    } catch {
      return true;
    }
  });
}

/**
 * Streaming chat completion. Returns an async generator yielding text deltas.
 * On failure (e.g. no API key), returns a single graceful fallback message.
 */
export async function streamChat(opts: ChatStreamOptions): Promise<ChatStreamResult> {
  const agent = await resolveAgent(opts.agentSlug);
  const aiAvailable = await isAIAvailable();
  let conversationId = opts.conversationId;

  // ensure conversation exists
  if (!conversationId) {
    const conv = await db.aIConversation.create({
      data: {
        userId: opts.userId,
        agentId: agent?.id ?? null,
        title: opts.messages.at(-1)?.content?.slice(0, 50) ?? "گفت‌وگوی جدید",
        context: opts.context ?? null,
      },
    });
    conversationId = conv.id;
  }

  // persist user message
  const lastUser = opts.messages.at(-1);
  if (lastUser && lastUser.role === "user") {
    await db.aIMessage.create({
      data: {
        conversationId,
        role: "user",
        content: lastUser.content,
        attachments: JSON.stringify(lastUser.attachments ?? []),
      },
    });
  }

  const systemPrompt = agent?.systemPrompt ?? DEFAULT_SYSTEM_PROMPT;
  const apiMessages = [
    { role: "system" as const, content: systemPrompt },
    ...opts.messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  if (!aiAvailable) {
    return {
      conversationId,
      agent,
      fallbackMode: true,
      stream: (async function* () {
        yield* streamFallback(opts.messages, agent);
      })(),
    };
  }

  try {
    const client = await getAIClient();
    const completion = await client.chat.completions.create({
      model: agent?.model ?? "glm-4.6",
      messages: apiMessages,
      stream: true,
      temperature: agent?.temperature ?? 0.6,
      max_tokens: agent?.maxTokens ?? 2048,
    });

    const generator = (async function* () {
      let full = "";
      let tokensOut = 0;
      try {
        for await (const chunk of completion as AsyncIterable<any>) {
          const delta = chunk?.choices?.[0]?.delta?.content ?? chunk?.choices?.[0]?.message?.content ?? "";
          if (delta) {
            full += delta;
            tokensOut += 1;
            yield delta as string;
          }
        }
      } finally {
        // persist assistant message
        try {
          await db.aIMessage.create({
            data: {
              conversationId,
              role: "assistant",
              content: full || "پاسخی دریافت نشد.",
              tokensOut,
            },
          });
          await db.aIRequest.create({
            data: {
              userId: opts.userId,
              agentId: agent?.id ?? null,
              providerId: agent?.providerId ?? null,
              prompt: lastUser?.content?.slice(0, 500) ?? "",
              status: "OK",
              tokensOut,
            },
          });
        } catch {
          // ignore persistence errors
        }
      }
    })();

    return { conversationId, agent, fallbackMode: false, stream: generator };
  } catch (err) {
    return {
      conversationId,
      agent,
      fallbackMode: true,
      stream: (async function* () {
        yield `متأسفم، در اتصال به سرویس هوش مصنوعی خطایی رخ داد.\n\n`;
        yield `خطا: ${(err as Error).message}\n\n`;
        yield `لطفاً چند لحظه دیگر تلاش کنید.`;
      })(),
    };
  }
}

const DEFAULT_SYSTEM_PROMPT =
  "تو دستیار هوشمند پلتفرم رویش هستی. به فارسی، محترمانه و ساده پاسخ بده.";

async function* streamFallback(messages: ChatTurn[], agent: AIAgent | null): AsyncGenerator<string> {
  const last = messages.at(-1)?.content?.trim() ?? "";
  const agentName = agent?.name ?? "یار رشد";

  yield `سلام! من ${agentName} هستم. 🌱\n\n`;
  yield `در حال حاضر اتصال به سرویس هوش مصنوعی فعال نیست (متغیر محیطی تنظیم نشده). `;
  yield `به‌محض فعال‌سازی، به‌طور کامل به سؤالات شما پاسخ خواهم داد.\n\n`;

  if (last.includes("سلام") || last.includes("hi") || last.toLowerCase().includes("hello")) {
    yield `\nسلام دوست من! خوبی؟ 😊`;
    return;
  }
  if (last.length === 0) {
    yield `چه کمکی از دستم برمی‌آید؟`;
    return;
  }
  yield `\n\nسؤال شما: «${last.slice(0, 200)}»\n\n`;
  yield `برای پاسخ به این سؤال، لطفاً مطمئن شوید مدیر سامانه کلید API هوش مصنوعی را در متغیرهای محیطی تنظیم کرده باشد.`;
}

/**
 * Non-streaming vision completion (for whiteboard analysis).
 */
export async function visionAnalyze(
  prompt: string,
  imageUrl: string
): Promise<string> {
  if (!(await isAIAvailable())) {
    return "تحلیل بصری در حال حاضر در دسترس نیست؛ کلید API هوش مصنوعی تنظیم نشده است.";
  }
  try {
    const client = await getAIClient();
    const result = await client.chat.completions.createVision({
      model: "glm-4.5v",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: imageUrl } },
          ],
        },
      ],
    });
    const content = result?.choices?.[0]?.message?.content;
    if (Array.isArray(content)) {
      return content.map((c: any) => c.text || "").join("\n");
    }
    return typeof content === "string" ? content : "تحلیلی دریافت نشد.";
  } catch (e) {
    return `خطا در تحلیل تصویر: ${(e as Error).message}`;
  }
}
