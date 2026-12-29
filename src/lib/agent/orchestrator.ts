/**
 * ROYESH AI — Agent Orchestrator
 * User Input → Intent → Context → Planning → Permission → Tools → Validation → Render → Reply
 */
import { db } from "@/lib/db";
import { can, type Permission } from "@/lib/rbac";
import type { Role } from "@prisma/client";
import { executeTool, TOOL_REGISTRY, listToolsForRole } from "./tools";
import type { AgentRunResult, AgentState, DisplayPayload, ToolExecution } from "./types";

export interface OrchestratorEvent {
  type: "state" | "tool" | "display" | "text" | "done" | "memory";
  state?: AgentState;
  tool?: ToolExecution;
  display?: DisplayPayload;
  text?: string;
}

export interface RunAgentInput {
  userId: string;
  role: string;
  message: string;
  conversationId?: string;
  onEvent?: (e: OrchestratorEvent) => void;
}

// ── Text normalization ──────────────────────────────────────
function norm(s: string): string {
  return s
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/‌/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const CRISIS_PATTERNS = ["خودکشی", "میخوام بمیرم", "میخواهم بمیرم", "به خودم آسیب", "زخم میزنم", "پایان بدم"];
const SENSITIVE_PATTERNS = ["افسردگی", "اضطراب شدید", "تنهایی شدید", "آسیب", "خشونت", "ترس شدید", "کسل کننده"];

const CRISIS_REPLY =
  "خیلی مهم است که این حس را با کسی در میان بگذاری. من هوش مصنوعی‌ام و جایگزین یک انسان مهربان نیستم؛ اما قدم‌های امنی هست که همین حالا می‌توانی برداری: با مشاور مدرسه، والدین یا یک بزرگ‌تر مورد اعتماد صحبت کن. اگر احساس خطر فوری می‌کنی، با اورژانس اجتماعی ۱۲۳ تماس بگیر. تو تنها نیستی و این حس قابل تغییر است. آیا می‌خواهی با هم یک قدم کوچک برای آرام‌شدن پیدا کنیم؟";

const SENSITIVE_GUIDANCE =
  "\n\nنکته مهم: من هوش مصنوعی هستم و در موضوعات احساسی جایگزین مشاور انسانی نیستم. اگر این موضوع برایت سنگین است، حتماً با مشاور مدرسه یا یک بزرگ‌تر مورد اعتماد صحبت کن؛ گفتن این حس، قوت است نه ضعف.";

// ── Intent rules ────────────────────────────────────────────
type PlannedCall = { toolId: string; args: Record<string, unknown> };

function extractQuoted(s: string): string | null {
  const m = s.match(/«([^»]+)»|"([^"]+)"/);
  return m ? (m[1] ?? m[2]).trim() : null;
}

function planByRules(message: string): PlannedCall[] | null {
  const m = norm(message);
  const lower = m.toLowerCase();

  // ۱) حفظ در حافظه
  if (/یادت باشه|یادت باشد|به خاطر بسپار|در حافظه ذخیره/.test(m)) {
    const topic = extractQuoted(m) ?? m.replace(/.*?(یادت باشه|یادت باشد|به خاطر بسپار|در حافظه ذخیره)/, "").trim();
    return [{ toolId: "memory.remember", args: { kind: "NOTE", key: topic.slice(0, 40) || "یادداشت", value: topic || m } }];
  }

  // ۲) آیه مشخص: «آیه ۲۵۵ سوره بقره»
  const ayahRef = m.match(/ایه\s*(\d{1,3})\s*(?:از\s*)?(?:سوره|سور)\s*([^\s،,.]+)/);
  if (ayahRef) {
    return [{ toolId: "quran.open", args: { surah: ayahRef[2], fromAyah: Number(ayahRef[1]), toAyah: Number(ayahRef[1]), highlightAyah: Number(ayahRef[1]) } }];
  }

  // ۳) «آیه درباره X»
  const meaning = m.match(/ایه[^؟?]*?(درباره|در مورد)\s*(?:ی\s*)?("[^"]+"|«[^»]+»|[^\s،,.]+)/);
  if (meaning && /ایه/.test(m)) {
    return [{ toolId: "quran.findByMeaning", args: { topic: meaning[2].replace(/["«»]/g, "").trim() } }];
  }

  // ۴) باز کردن سوره
  const surahOpen = m.match(/سوره\s*([^\s،,.؟?]+(?:\s[^\s،,.؟?]+)?)/);
  if (surahOpen && /(باز|نمایش|بخوان|بیاور|بگو|پخش)/.test(m)) {
    return [{ toolId: "quran.open", args: { surah: surahOpen[1].replace(/را$/, "").trim() } }];
  }
  if (surahOpen && /^(سوره|سور)\s/.test(m) && m.split(" ").length <= 3) {
    return [{ toolId: "quran.open", args: { surah: surahOpen[1].replace(/را$/, "").trim() } }];
  }

  // ۵) نماز و وضو
  const prayerSlugs: Record<string, string> = { وضو: "wudu", اذان: "adhan", "نماز صبح": "fajr", صبح: "fajr", "نماز ظهر": "dhuhr", ظهر: "dhuhr", "نماز عصر": "asr", عصر: "asr", "نماز مغرب": "maghrib", مغرب: "maghrib", "نماز عشاء": "isha", عشاء: "isha", "نماز شب": "isha" };
  if (/(نماز|وضو|اذان)/.test(m)) {
    for (const [k, slug] of Object.entries(prayerSlugs)) {
      if (m.includes(k)) {
        if (/(درس|آموزش|مرحله|چطور|چگونه|یاد بده|نمایش|باز)/.test(m) || m.split(" ").length <= 3) {
          return [{ toolId: "prayer.open", args: { slug } }];
        }
      }
    }
    if (/(درس|آموزش|لیست|چه درس|کدوم درس)/.test(m)) return [{ toolId: "prayer.list", args: {} }];
  }

  // ۶) مأموریت‌ها
  if (/(ماموریت|مأموریت)/.test(m)) {
    if (/(تکمیل|انجام دادم|انجام شد)/.test(m)) {
      const title = m
        .replace(/.*?(ماموریت|مأموریت)/, "")
        .replace(/\s(را|رو)(\s|$)/g, " ")
        .replace(/(تکمیل|انجام دادم|انجام شد|کن|بده|لطفا)/g, "")
        .trim();
      return [{ toolId: "missions.complete", args: { missionTitle: title || undefined } }];
    }
    return [{ toolId: "missions.list", args: {} }];
  }

  // ۷) پیشرفت و امتیاز
  if (/(پیشرفت|پيشرفت|امتیازم|امتیاز من|سطحم|چند امتیاز|ایکس پی|ایکس‌پی|xp)/.test(lower) || /نمودار.*پیشرفت|پیشرفت.*نمودار/.test(m)) {
    return [{ toolId: "progress.dashboard", args: {} }];
  }

  // ۸) نهج‌البلاغه (با مرز واژه برای «نامه» تا «برنامه» قفل نشود)
  if (/(نهج البلاغه|نهج البلاغه|خطبه|حکمت)/.test(m) || /(^|\s)نامه(\s|$)/.test(m)) {
    const kindMatch = m.match(/(خطبه|نامه|حکمت)\s*(\d{1,3})?/);
    const kind = kindMatch?.[1];
    const num = kindMatch?.[2] ? Number(kindMatch[2]) : null;
    const map: Record<string, string> = { خطبه: "SERMON", نامه: "LETTER", حکمت: "WISDOM" };
    if (kind && num) return [{ toolId: "nahj.open", args: { kind: map[kind], number: num } }];
    return [{ toolId: "nahj.search", args: { query: extractQuoted(m) ?? (m.replace(/(نهج البلاغه|نهج‌البلاغه|خطبه|نامه|حکمت)/g, "").trim() || m) } }];
  }

  // ۸.۵) یادآوری حافظه
  if (/(یادت هست|یادت باشد|چی از من|حافظه|چیزهایی که یادت)/.test(m)) {
    return [{ toolId: "memory.recall", args: {} }];
  }

  // ۹) آزمون
  if (/(ازمون|آزمون|امتحان|سوال|سؤال)/.test(m) && /(بساز|بگیر|ازم بگیر|از من|بده)/.test(m)) {
    const topic = extractQuoted(m) ?? m.replace(/(یه|یک|از|برای من|برام)?\s*(ازمون|آزمون|امتحان|سوال|سؤال).*/g, "").replace(/(بساز|بگیر|ازم بگیر|بده)/g, "").trim();
    return [{ toolId: "quiz.create", args: { topic: topic || m.slice(0, 40) } }];
  }

  // ۱۰) برنامه مطالعه
  if (/برنامه/.test(m) && /(مطالعه|درس|امتحان|ریاضی|علوم|خواندن)/.test(m)) {
    const subject = extractQuoted(m) ?? m.replace(/.*?برنامه/, "").replace(/(مطالعه|ریزی|برای|بساز|بده|کن)/g, "").trim();
    const days = m.match(/(\d{1,2})\s*روز/);
    return [{ toolId: "study.plan", args: { subject: subject || "مطالعه", days: days ? Number(days[1]) : undefined } }];
  }

  // ۱۱) باز کردن کتاب/سند — «کتاب علوم» به «علوم» تبدیل می‌شود؛ اگر کتابی نبود، کتابخانه پیشنهاد می‌دهد
  if (/(کتاب|جزوه|پی دی اف|پی‌دی‌اف|pdf|فایل)/.test(lower) && /(باز|نمایش|بخوان|بیاور|پیدا)/.test(m)) {
    const q = extractQuoted(m) ?? m.replace(/(کتاب|جزوه|پی دی اف|پی‌دی‌اف|pdf|فایل|را|رو|باز کن|نمایش بده|بخوان|بیاور|پیدا کن)/g, "").trim();
    return [{ toolId: "library.open", args: { query: q || undefined } }];
  }

  // ۱۲) جدول
  if (/جدول/.test(m) && /(بساز|درست کن|نشون بده|نمایش)/.test(m)) {
    return [{ toolId: "table.build", args: { title: "جدول درخواستی", columns: "", rows: "", __llm: true } } as PlannedCall];
  }

  // ۱۳) نمودار
  if (/نمودار/.test(m) && /(بساز|درست کن|نشون بده|نمایش)/.test(m)) {
    return [{ toolId: "chart.build", args: { title: "نمودار درخواستی", labels: "", values: "", __llm: true } } as PlannedCall];
  }

  return null;
}

// ── LLM planning (fallback) ─────────────────────────────────
async function planWithLLM(message: string, role: string, history: { role: string; content: string }[]): Promise<PlannedCall[] | { reply: string } | null> {
  try {
    const { getAIClient } = await import("@/lib/ai/client");
    const client = await getAIClient();
    const tools = listToolsForRole(role);
    const sys = `تو برنامه‌ریز ابزار در پلتفرم آموزشی «رویش» هستی. فهرست ابزارها (JSON):
${JSON.stringify(tools.map((t) => ({ id: t.id, description: t.description, parameters: t.parameters })))}

اگر درخواست کاربر با یکی از ابزارها قابل اجراست، فقط JSON خام بده:
{"tools":[{"toolId":"...","args":{...}}]}
اگر هیچ ابزاری لازم نیست، فقط JSON: {"reply":"پاسخ فارسی کوتاه"}
قوانین: متن آیه/حدیث را از خودت نساز؛ برای قرآن از ابزار quran استفاده کن. برای موضوعات حساس ابزار اجرا نکن و به مشاور ارجاع بده.`;
    const completion = await client.chat.completions.create({
      model: "glm-4.6",
      messages: [
        { role: "system", content: sys },
        ...history.slice(-6).map((h) => ({ role: h.role as "user" | "assistant", content: h.content })),
        { role: "user", content: message },
      ],
      temperature: 0.2,
    });
    const raw = (completion as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content ?? "";
    const jsonStr = raw.replace(/^```(?:json)?/m, "").replace(/```$/m, "").trim();
    const parsed = JSON.parse(jsonStr) as { tools?: { toolId: string; args?: Record<string, unknown> }[]; reply?: string };
    if (parsed.reply) return { reply: parsed.reply };
    if (Array.isArray(parsed.tools) && parsed.tools.length) {
      return parsed.tools.filter((t) => TOOL_REGISTRY[t.toolId]).map((t) => ({ toolId: t.toolId, args: t.args ?? {} }));
    }
    return null;
  } catch {
    return null;
  }
}

async function composeReply(message: string, toolContexts: string[], role: string, history: { role: string; content: string }[], sensitive: boolean, memoryBlock: string, fallbackBase: string): Promise<{ reply: string; fallback: boolean }> {
  const sys = `تو «یار رشد» هستی؛ دستیار هوشمند مرکزی پلتفرم رویش برای دانش‌آموزان ایرانی.
- فارسی، ساده، دوستانه و محترمانه پاسخ بده؛ نوجوان‌پسند اما نه childish.
- اگر نتیجه ابزارها را داری، فقط بر اساس همان داده‌ها پاسخ بده و منبع را نام ببر (مثلاً «سوره فلق، آیه ۱»).
- هرگز آیه، حدیث یا متن دینی را از خودت نساز؛ اگر داده‌ای نیست، صادقانه بگو.
- از فتوا دادن پرهیز کن؛ در احکام به مراجع تقلید ارجاع بده.
- در موضوعات حساس، کاربر را به مشاور انسانی هدایت کن.
${memoryBlock ? `\nحافظه کاربر:\n${memoryBlock}` : ""}`;
  try {
    const { getAIClient } = await import("@/lib/ai/client");
    const client = await getAIClient();
    const toolBlock = toolContexts.length ? `\n\nنتایج ابزارهای اجراشده (منبع واقعی):\n${toolContexts.join("\n---\n")}` : "";
    const completion = await client.chat.completions.create({
      model: "glm-4.6",
      messages: [
        { role: "system", content: sys },
        ...history.slice(-8).map((h) => ({ role: h.role as "user" | "assistant", content: h.content })),
        { role: "user", content: `${message}${toolBlock}` },
      ],
      temperature: 0.5,
      max_tokens: 800,
    });
    const reply = (completion as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content?.trim();
    if (reply) return { reply: reply + (sensitive ? SENSITIVE_GUIDANCE : ""), fallback: false };
  } catch {}
  // Fallback: پاسخ مبتنی بر خروجی واقعی ابزارها
  const base = fallbackBase || "پردازش این درخواست الان ممکن نیست؛ لطفاً کمی دیگر تلاش کن یا سؤال را ساده‌تر بپرس.";
  return { reply: base + (sensitive ? SENSITIVE_GUIDANCE : ""), fallback: true };
}

// ── Main run ────────────────────────────────────────────────
export async function runAgent(input: RunAgentInput): Promise<AgentRunResult> {
  const emit = (e: OrchestratorEvent) => input.onEvent?.(e);
  const { userId, role, message } = input;
  const m = norm(message);

  // ۱) بحران: بدون ابزار
  if (CRISIS_PATTERNS.some((p) => m.includes(p))) {
    const conversationId = await ensureConversation(userId, input.conversationId, message);
    await persistMessages(userId, conversationId, message, CRISIS_REPLY, []);
    return { conversationId, state: "idle", reply: CRISIS_REPLY, displays: [], tools: [], fallback: false, memoryUsed: false };
  }
  const sensitive = SENSITIVE_PATTERNS.some((p) => m.includes(p));

  emit({ type: "state", state: "planning" });

  // ۲) Context
  const [user, memories, history] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true, grade: true, xp: true, level: true, role: true } }),
    db.agentMemory.findMany({ where: { userId }, orderBy: { updatedAt: "desc" }, take: 8 }),
    loadHistory(userId, input.conversationId),
  ]);
  const memoryUsed = memories.length > 0;
  const profileBlock = user ? `نام: ${user.name}، پایه: ${user.grade || "نامشخص"}، سطح: ${user.level}` : "";
  const memoryBlock = [profileBlock, ...memories.map((x) => `- ${x.kind}/${x.key}: ${x.value}`)].filter(Boolean).join("\n");

  // ۳) Planning
  let planned: PlannedCall[] | null = planByRules(message);
  let llmReply: string | null = null;
  if (!planned) {
    const lp = await planWithLLM(message, role, history);
    if (lp && "reply" in lp) llmReply = lp.reply;
    else if (lp) planned = lp;
  }

  // ۴) Permission filter
  const allowedTools = new Set(listToolsForRole(role).map((t) => t.id));
  const calls = (planned ?? []).filter((c) => allowedTools.has(c.toolId));

  // ۵) Execute
  const executions: ToolExecution[] = [];
  const displays: DisplayPayload[] = [];
  const contexts: string[] = [];
  let conversationId = input.conversationId ?? "";

  if (calls.length) {
    conversationId = await ensureConversation(userId, input.conversationId, message);
    for (const call of calls) {
      const tool = TOOL_REGISTRY[call.toolId];
      const exec: ToolExecution = { toolId: call.toolId, label: tool?.spec.label ?? call.toolId, state: "running", summary: "در حال اجرا…", startedAt: Date.now() };
      emit({ type: "state", state: "executing" });
      emit({ type: "tool", tool: { ...exec } });
      const args = { ...call.args };
      // ابزارهای LLM-arg: اگر برچسب‌های خالی آمدند، از پیام اصلی بساز
      if (args.__llm) {
        delete args.__llm;
        Object.assign(args, await synthesizeArgsFromMessage(call.toolId, message));
      }
      const result = await executeTool(call.toolId, args, { userId, role, conversationId });
      exec.finishedAt = Date.now();
      exec.state = result.state;
      exec.summary = result.summary;
      exec.display = result.display;
      exec.requiresConfirmation = tool?.spec.requiresConfirmation && result.state === "requires_confirmation";
      exec.pendingArgs = result.state === "requires_confirmation" ? (result.data as Record<string, unknown>) : undefined;
      if (result.display) {
        displays.push(result.display);
        emit({ type: "display", display: result.display });
      }
      if (result.contextForLLM) contexts.push(`[ابزار: ${exec.label}]\n${result.contextForLLM}`);
      else if (!result.ok) contexts.push(`[ابزار: ${exec.label}] نتیجه: ${result.summary}`);
      executions.push(exec);
      emit({ type: "tool", tool: { ...exec } });
    }
  }

  // ۶) Reply
  emit({ type: "state", state: "speaking" });
  let reply: string;
  let fallback = false;
  if (llmReply) {
    reply = llmReply + (sensitive ? SENSITIVE_GUIDANCE : "");
  } else {
    const fallbackBase = executions.length
      ? `این کارها را انجام دادم: ${executions.map((e) => `${e.label} — ${e.summary}`).join("؛ ")}`
      : "";
    const composed = await composeReply(message, contexts, role, history, sensitive, memoryBlock, fallbackBase);
    reply = composed.reply;
    fallback = composed.fallback;
  }

  if (!conversationId) conversationId = await ensureConversation(userId, input.conversationId, message);
  await persistMessages(userId, conversationId, message, reply, displays);

  emit({ type: "state", state: displays.length ? "displaying" : "idle" });
  return { conversationId, state: "idle", reply, displays, tools: executions, fallback, memoryUsed };
}

// ابزارهایی که آرگومانشان را مدل باید از متن بسازد
async function synthesizeArgsFromMessage(toolId: string, message: string): Promise<Record<string, unknown>> {
  try {
    const { getAIClient } = await import("@/lib/ai/client");
    const client = await getAIClient();
    const prompt =
      toolId === "chart.build"
        ? `از این درخواست JSON بساز: {"title":"...","labels":"برچسب1,برچسب2","values":"12,34","kind":"bar"} درخواست: ${message}`
        : `از این درخواست JSON بساز: {"title":"...","columns":"ستون1,ستون2","rows":"مقدار1,مقدار2\\nمقدار3,مقدار4"} درخواست: ${message}`;
    const c = await client.chat.completions.create({
      model: "glm-4.6",
      messages: [{ role: "user", content: prompt + "\nفقط JSON خام." }],
      temperature: 0.2,
    });
    const raw = (c as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content ?? "";
    return JSON.parse(raw.replace(/^```(?:json)?/m, "").replace(/```$/m, "").trim());
  } catch {
    return {};
  }
}

// ── Persistence ─────────────────────────────────────────────
async function ensureConversation(userId: string, conversationId: string | undefined, title: string): Promise<string> {
  if (conversationId) {
    const exists = await db.aIConversation.findUnique({ where: { id: conversationId } });
    if (exists) return conversationId;
  }
  const agent = await db.aIAgent.findFirst({ where: { slug: "yar-rouyesh" } });
  const conv = await db.aIConversation.create({
    data: { userId, agentId: agent?.id ?? null, title: title.slice(0, 50) || "گفت‌وگوی جدید", context: "rouyesh-ai" },
  });
  return conv.id;
}

async function loadHistory(userId: string, conversationId?: string): Promise<{ role: string; content: string }[]> {
  if (!conversationId) return [];
  const msgs = await db.aIMessage.findMany({ where: { conversationId }, orderBy: { createdAt: "desc" }, take: 8 });
  return msgs.reverse().map((m) => ({ role: m.role, content: m.content }));
}

async function persistMessages(userId: string, conversationId: string, userMsg: string, assistantMsg: string, displays: DisplayPayload[]) {
  await db.aIMessage.create({ data: { conversationId, role: "user", content: userMsg, attachments: "[]" } });
  await db.aIMessage.create({
    data: {
      conversationId,
      role: "assistant",
      content: assistantMsg,
      attachments: JSON.stringify(displays.map((d) => ({ type: d.type, refKey: d.refKey ?? d.id, title: d.title }))),
    },
  });
  await db.aIConversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
}

// ── Direct tool execution (confirmation flow) ───────────────
export async function runToolDirect(input: { userId: string; role: string; toolId: string; args: Record<string, unknown> }): Promise<ToolExecution> {
  const tool = TOOL_REGISTRY[input.toolId];
  if (!tool) throw new Error("ابزار ثبت نشده است");
  if (tool.spec.permission && !can(input.role as Role, tool.spec.permission as Permission)) {
    return { toolId: input.toolId, label: tool.spec.label, state: "failed", summary: "مجوز ندارید", startedAt: Date.now(), finishedAt: Date.now() };
  }
  const result = await executeTool(input.toolId, input.args, { userId: input.userId, role: input.role });
  return {
    toolId: input.toolId,
    label: tool.spec.label,
    state: result.state,
    summary: result.summary,
    startedAt: Date.now(),
    finishedAt: Date.now(),
    display: result.display,
  };
}
