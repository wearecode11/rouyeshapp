/**
 * ROYESH AI — Tool Registry
 * هر ابزار: Schema مشخص + اعتبارسنجی + RBAC + اجرای واقعی + خروجی ساختاریافته
 */
import { db } from "@/lib/db";
import { can, type Permission } from "@/lib/rbac";
import type { Role } from "@prisma/client";
import { awardXP, levelProgress } from "@/lib/gamification";
import { getNahjByRef, searchNahj, nahjDatasetInfo, NAHJ_KIND_LABELS, type NahjKind } from "@/lib/nahj/engine";
import type { DisplayPayload, ToolContext, ToolResult, ToolSpec } from "./types";

export type ToolRunner = (args: Record<string, unknown>, ctx: ToolContext) => Promise<ToolResult>;

export interface RegisteredTool {
  spec: ToolSpec;
  run: ToolRunner;
}

const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `id-${Date.now()}-${Math.random()}`);

function fail(summary: string, error?: string): ToolResult {
  return { ok: false, state: "failed", summary, error };
}

// ── Helpers ─────────────────────────────────────────────────
function surahRef(input: unknown): { surahId?: number; ayah?: number } {
  if (typeof input === "number") return { surahId: input };
  if (typeof input !== "string") return {};
  const m = input.trim().match(/^(\d{1,3})(?:\s*[:：]\s*(\d{1,3}))?$/);
  if (m) return { surahId: Number(m[1]), ayah: m[2] ? Number(m[2]) : undefined };
  return {};
}

// نام‌های رایج فارسی سوره‌ها → شماره (پوشش کامل ۱۱۴ سوره)
const SURAH_ALIASES: Record<string, number> = {
  "حمد": 1, "فاتحه": 1, "فاتحة": 1, "بقره": 2, "آل عمران": 3, "عمران": 3, "نساء": 4, "نسا": 4, "مائده": 5, "انعام": 6,
  "اعراف": 7, "انفال": 8, "توبه": 9, "برائت": 9, "یونس": 10, "هود": 11, "یوسف": 12, "رعد": 13, "ابراهیم": 14,
  "حجر": 15, "نحل": 16, "اسراء": 17, "بنی اسرائیل": 17, "کهف": 18, "مریم": 19, "طه": 20, "انبیاء": 21, "حج": 22,
  "مؤمنون": 23, "مومنون": 23, "نور": 24, "فرقان": 25, "شعراء": 26, "نمل": 27, "قصص": 28, "عنکبوت": 29, "روم": 30,
  "لقمان": 31, "سجده": 32, "احزاب": 33, "سبأ": 34, "سبا": 34, "فاطر": 35, "یس": 36, "صافات": 37, "ص": 38,
  "زمر": 39, "غافر": 40, "فصلت": 41, "شوری": 42, "زخرف": 43, "دخان": 44, "جاثیه": 45, "احقاف": 46, "فتح": 48,
  "حجرات": 49, "ق": 50, "ذاریات": 51, "طور": 52, "نجم": 53, "قمر": 54, "رحمن": 55, "واقعه": 56, "حدید": 57,
  "مجادله": 58, "حشر": 59, "ممتحنه": 60, "صف": 61, "جمعه": 62, "منافقون": 63, "تغابن": 64, "طلاق": 65,
  "تحریم": 66, "ملک": 67, "قلم": 68, "حاقه": 69, "معارج": 70, "نوح": 71, "جن": 72, "مزمل": 73, "مدثر": 74,
  "قیامت": 75, "انسان": 76, "مرسلات": 77, "نبأ": 78, "نازعات": 79, "عبس": 80, "تکویر": 81, "انفطار": 82,
  "مطففین": 83, "انشقاق": 84, "بروج": 85, "طارق": 86, "اعلی": 87, "غاشیه": 88, "فجر": 89, "بلد": 90,
  "شمس": 91, "لیل": 92, "ضحی": 93, "شرح": 94, "تین": 95, "علق": 96, "قدر": 97, "بینه": 98, "زلزله": 99,
  "عادیات": 100, "قارعه": 101, "تکاثر": 102, "عصر": 103, "همزه": 104, "فیل": 105, "قریش": 106, "ماعون": 107,
  "کوثر": 108, "کافرون": 109, "نصر": 110, "مسد": 111, "توحید": 112, "اخلاص": 112, "فلک": 113, "ناس": 114,
};

async function resolveSurah(q: string | number): Promise<{ id: number; name: string; nameFa: string } | null> {
  if (typeof q === "number") {
    const s = await db.quranSurah.findUnique({ where: { id: q } });
    return s ? { id: s.id, name: s.name, nameFa: s.nameFa } : null;
  }
  const raw = q.trim().replace(/^سوره\s+/, "").replace(/\s*را$/, "").trim();
  if (!raw) return null;
  const byNum = surahRef(raw);
  if (byNum.surahId) {
    const s = await db.quranSurah.findUnique({ where: { id: byNum.surahId } });
    if (s) return { id: s.id, name: s.name, nameFa: s.nameFa };
  }
  // نام رایج فارسی
  const alias = SURAH_ALIASES[raw] ?? SURAH_ALIASES[raw.replace(/\s+/g, " ")];
  if (alias) {
    const s = await db.quranSurah.findUnique({ where: { id: alias } });
    if (s) return { id: s.id, name: s.name, nameFa: s.nameFa };
  }
  // اولویت: تطبیق دقیق → شروع نام → عربی → انگلیسی (جلوگیری از «حمد»→«محمد»)
  const all = await db.quranSurah.findMany();
  const strip = (x: string) => x.replace(/[\u064B-\u0652\u0670\u0640]/g, "").replace(/^[ال]/, "").replace(/\s+/g, "");
  const exact =
    all.find((s) => s.nameFa === raw) ??
    all.find((s) => strip(s.nameFa) === strip(raw)) ??
    all.find((s) => s.nameFa.startsWith(raw) || raw.startsWith(s.nameFa)) ??
    all.find((s) => strip(s.name) === strip(raw)) ??
    all.find((s) => s.englishName.toLowerCase() === raw.toLowerCase()) ??
    all.find((s) => s.nameFa.includes(raw) || s.englishName.toLowerCase().includes(raw.toLowerCase()));
  return exact ? { id: exact.id, name: exact.name, nameFa: exact.nameFa } : null;
}

async function ayahsOf(surahId: number, from: number, to: number) {
  return db.quranAyah.findMany({
    where: { surahId, number: { gte: from, lte: to } },
    orderBy: { number: "asc" },
    select: { number: true, text: true, translationFa: true },
  });
}

// ── Quran tools ─────────────────────────────────────────────
const quranSearch: RegisteredTool = {
  spec: {
    id: "quran.search",
    label: "جستجوی سوره",
    description: "پیدا کردن سوره با شماره، نام فارسی، عربی یا انگلیسی",
    parameters: [{ name: "query", type: "string", required: true, description: "نام یا شماره سوره" }],
  },
  async run(args) {
    const q = String(args.query ?? "").trim();
    if (!q) return fail("عبارت جستجو خالی است");
    const s = await resolveSurah(q);
    if (!s) return fail(`سوره‌ای برای «${q}» پیدا نشد`);
    const surah = await db.quranSurah.findUnique({ where: { id: s.id } });
    return {
      ok: true,
      state: "completed",
      summary: `سوره ${s.nameFa} (${s.name}) — شماره ${s.id}`,
      contextForLLM: `سوره: ${s.nameFa} (عربی: ${s.name})، شماره ${s.id}، تعداد آیات ${surah?.ayahCount ?? "?"}`,
    };
  },
};

const quranOpen: RegisteredTool = {
  spec: {
    id: "quran.open",
    label: "باز کردن سوره",
    description: "نمایش سوره یا محدوده آیات در محیط مطالعه قرآن",
    parameters: [
      { name: "surah", type: "string", required: true, description: "نام یا شماره سوره" },
      { name: "fromAyah", type: "number", required: false, description: "آیه شروع" },
      { name: "toAyah", type: "number", required: false, description: "آیه پایان" },
      { name: "highlightAyah", type: "number", required: false, description: "آیه برجسته" },
    ],
  },
  async run(args) {
    const ref = surahRef(args.surah);
    const s = await resolveSurah(ref.surahId ?? String(args.surah ?? ""));
    if (!s) return fail("سوره موردنظر پیدا نشد");
    const surah = await db.quranSurah.findUnique({ where: { id: s.id } });
    if (!surah) return fail("اطلاعات سوره در دسترس نیست");
    const from = Math.max(1, Number(args.fromAyah ?? ref.ayah ?? 1));
    const to = Math.min(surah.ayahCount, Number(args.toAyah ?? ref.ayah ?? Math.min(surah.ayahCount, from + 6)));
    const ayahs = await ayahsOf(s.id, from, to);
    const display: DisplayPayload = {
      type: "quran_viewer",
      id: uid(),
      refKey: `quran:${s.id}`,
      title: `سوره ${s.nameFa}`,
      source: `قرآن کریم — سوره ${s.id}`,
      surahId: s.id,
      surahName: s.name,
      surahNameFa: s.nameFa,
      fromAyah: from,
      toAyah: to,
      ayahs,
      highlightAyah: args.highlightAyah ? Number(args.highlightAyah) : ref.ayah,
    };
    return {
      ok: true,
      state: "completed",
      summary: `سوره ${s.nameFa}، آیات ${from} تا ${to} نمایش داده شد`,
      display,
      contextForLLM: ayahs.map((a) => `آیه ${a.number}: ${a.text}\nترجمه: ${a.translationFa}`).join("\n"),
    };
  },
};

// مترادف‌های موضوعی برای جستجوی بهتر در ترجمه‌ها
const TOPIC_SYNONYMS: Record<string, string[]> = {
  "امید": ["امید", "امیدوار", "رجا", "رَجاء", "آرزو"],
  "صبر": ["صبر", "شکیبایی", "استقامت"],
  "شکر": ["شکر", "سپاس", "شکرگزاری"],
  "توکل": ["توکل", "اعتماد", "تفویض"],
  "رحمت": ["رحمت", "مهربانی", "بخشش"],
  "علم": ["علم", "دانش", "دانستن"],
  "عدالت": ["عدالت", "عدل", "دادگری"],
  "والدين": ["والدین", "پدر و مادر", "پدر و مادرت"],
  "دعا": ["دعا", "نیایش", "خواندن"],
  "بخشش": ["بخشش", "آمرزش", "غفران"],
  "تقوا": ["تقوا", "پرهیزکاری", "خداپرهیز"],
};

async function findAyahsByTopic(topicRaw: string, limit = 3) {
  const base = topicRaw.trim();
  const terms = [...new Set([base, ...(TOPIC_SYNONYMS[base] ?? [])])];
  for (const t of terms) {
    const hits = await db.quranAyah.findMany({
      where: { translationFa: { contains: t } },
      take: limit,
      orderBy: { surahId: "asc" },
      include: { surah: { select: { name: true, nameFa: true } } },
    });
    if (hits.length) return { hits, term: t };
  }
  return { hits: [], term: base };
}

const quranFindByMeaning: RegisteredTool = {
  spec: {
    id: "quran.findByMeaning",
    label: "آیه درباره موضوع",
    description: "پیدا کردن آیات مرتبط با یک مفهوم (جستجو در ترجمه‌ها)",
    parameters: [{ name: "topic", type: "string", required: true, description: "موضوع مثل امید یا صبر" }],
  },
  async run(args) {
    const topic = String(args.topic ?? "").trim();
    if (topic.length < 2) return fail("موضوع خیلی کوتاه است");
    const { hits: ayahs, term } = await findAyahsByTopic(topic);
    if (!ayahs.length) return fail(`آیه‌ای با ترجمه شامل «${topic}» پیدا نشد`);
    const first = ayahs[0];
    const display: DisplayPayload = {
      type: "quran_viewer",
      id: uid(),
      refKey: `quran-meaning:${topic}`,
      title: `آیات مرتبط با «${topic}»`,
      source: `قرآن کریم — ترجمه فولادوند${term !== topic ? ` (واژهٔ یافت‌شده: ${term})` : ""}`,
      surahId: first.surahId,
      surahName: first.surah.name,
      surahNameFa: first.surah.nameFa,
      fromAyah: first.number,
      toAyah: first.number,
      ayahs: ayahs.map((a) => ({ number: a.number, text: a.text, translationFa: a.translationFa })),
      highlightAyah: first.number,
    };
    return {
      ok: true,
      state: "completed",
      summary: `${ayahs.length} آیه مرتبط با «${topic}» پیدا شد`,
      display,
      contextForLLM: ayahs.map((a) => `سوره ${a.surah.nameFa} آیه ${a.number}: ${a.text} — ${a.translationFa}`).join("\n"),
    };
  },
};

const quranCompare: RegisteredTool = {
  spec: {
    id: "quran.compare",
    label: "مقایسه آیات",
    description: "نمایش دو آیه کنار هم برای مقایسه مفهومی",
    parameters: [
      { name: "first", type: "string", required: true, description: "آیه اول مثل 2:255" },
      { name: "second", type: "string", required: true, description: "آیه دوم مثل 2:256" },
    ],
  },
  async run(args) {
    const a = surahRef(args.first);
    const b = surahRef(args.second);
    if (!a.surahId || !a.ayah || !b.surahId || !b.ayah) return fail("مرجع آیه نامعتبر است (مثال درست: 2:255)");
    const [va, vb] = await Promise.all([
      db.quranAyah.findUnique({ where: { surahId_number: { surahId: a.surahId, number: a.ayah } } }),
      db.quranAyah.findUnique({ where: { surahId_number: { surahId: b.surahId, number: b.ayah } } }),
    ]);
    if (!va || !vb) return fail("یکی از آیات پیدا نشد");
    const display: DisplayPayload = {
      type: "comparison",
      id: uid(),
      refKey: `quran-compare:${a.surahId}:${a.ayah}-${b.surahId}:${b.ayah}`,
      title: `مقایسه آیه ${a.ayah} سوره ${a.surahId} با آیه ${b.ayah} سوره ${b.surahId}`,
      source: "قرآن کریم",
      leftTitle: `سوره ${a.surahId}، آیه ${a.ayah}`,
      rightTitle: `سوره ${b.surahId}، آیه ${b.ayah}`,
      rows: [
        { label: "متن عربی", left: va.text, right: vb.text },
        { label: "ترجمه فارسی", left: va.translationFa, right: vb.translationFa },
      ],
    };
    return {
      ok: true,
      state: "completed",
      summary: "دو آیه برای مقایسه نمایش داده شد",
      display,
      contextForLLM: `آیه اول (${a.surahId}:${a.ayah}): ${va.text} — ${va.translationFa}\nآیه دوم (${b.surahId}:${b.ayah}): ${vb.text} — ${vb.translationFa}`,
    };
  },
};

// ── Prayer tools ────────────────────────────────────────────
const prayerList: RegisteredTool = {
  spec: { id: "prayer.list", label: "فهرست درس‌های نماز", description: "لیست ۷ درس تعاملی نماز و وضو", parameters: [] },
  async run() {
    const lessons = await db.prayerLesson.findMany({ orderBy: { order: "asc" }, include: { _count: { select: { steps: true } } } });
    const display: DisplayPayload = {
      type: "table",
      id: uid(),
      refKey: "prayer-lessons",
      title: "درس‌های آموزش نماز",
      source: "بخش آموزش نماز رویش",
      columns: ["درس", "توضیح", "تعداد مراحل"],
      rows: lessons.map((l) => [l.title, l.description ?? "", String(l._count.steps)]),
    };
    return { ok: true, state: "completed", summary: `${lessons.length} درس نماز پیدا شد`, display };
  },
};

const prayerOpen: RegisteredTool = {
  spec: {
    id: "prayer.open",
    label: "باز کردن درس نماز",
    description: "نمایش مراحل یک درس نماز/وضو/اذان",
    parameters: [{ name: "slug", type: "string", required: true, description: "شناسه درس مثل wudu یا fajr" }],
  },
  async run(args) {
    const slug = String(args.slug ?? "");
    const lesson = await db.prayerLesson.findFirst({
      where: { OR: [{ slug }, { title: { contains: slug } }] },
      include: { steps: { orderBy: { order: "asc" } } },
    });
    if (!lesson) return fail("درس موردنظر پیدا نشد");
    const lines = [`# ${lesson.title}`, "", lesson.description ?? "", ""];
    for (const st of lesson.steps) {
      lines.push(`## مرحله ${st.order}: ${st.title}`, st.description ?? "");
      if ((st as unknown as { arabicText?: string }).arabicText) lines.push(`> ${(st as unknown as { arabicText: string }).arabicText}`);
      if (st.tip) lines.push(`نکته: ${st.tip}`, "");
    }
    const display: DisplayPayload = {
      type: "document",
      id: uid(),
      refKey: `prayer:${lesson.id}`,
      title: lesson.title,
      source: "بخش آموزش نماز رویش",
      content: lines.join("\n"),
    };
    return {
      ok: true,
      state: "completed",
      summary: `درس «${lesson.title}» با ${lesson.steps.length} مرحله نمایش داده شد`,
      display,
      contextForLLM: lesson.steps.map((s) => `${s.order}. ${s.title}: ${s.description ?? ""}`).join("\n"),
    };
  },
};

// ── Missions & progress ─────────────────────────────────────
const missionsList: RegisteredTool = {
  spec: { id: "missions.list", label: "مأموریت‌های من", description: "مأموریت‌های فعال و امتیاز آن‌ها", parameters: [] },
  async run(_args, ctx) {
    const items = await db.userMission.findMany({
      where: { userId: ctx.userId, status: "PENDING" },
      include: { mission: true },
      orderBy: { startedAt: "desc" },
      take: 10,
    });
    const display: DisplayPayload = {
      type: "table",
      id: uid(),
      refKey: "my-missions",
      title: "مأموریت‌های فعال شما",
      columns: ["مأموریت", "دسته", "امتیاز", "شناسه"],
      rows: items.map((m) => [m.mission.title, m.mission.category, String(m.mission.xpReward), m.id]),
    };
    return {
      ok: true,
      state: "completed",
      summary: `${items.length} مأموریت فعال`,
      display,
      contextForLLM: items.map((m) => `${m.mission.title} (${m.mission.xpReward} XP)`).join("، ") || "مأموریتی فعال نیست",
    };
  },
};

const missionsComplete: RegisteredTool = {
  spec: {
    id: "missions.complete",
    label: "ثبت تکمیل مأموریت",
    description: "تکمیل یک مأموریت فعال و دریافت امتیاز",
    requiresConfirmation: true,
    parameters: [
      { name: "userMissionId", type: "string", required: false, description: "شناسه رکورد مأموریت کاربر" },
      { name: "missionTitle", type: "string", required: false, description: "عنوان مأموریت (جایگزین شناسه)" },
      { name: "confirmed", type: "boolean", required: false, description: "تأیید کاربر" },
    ],
  },
  async run(args, ctx) {
    let userMissionId = args.userMissionId ? String(args.userMissionId) : undefined;
    if (!userMissionId && args.missionTitle) {
      const t = String(args.missionTitle).trim();
      const candidates = await db.userMission.findMany({
        where: { userId: ctx.userId, status: "PENDING" },
        include: { mission: true },
      });
      const um = candidates.find((c) => c.mission.title.includes(t) || t.includes(c.mission.title) || t.includes(c.mission.title.replace(/\s/g, "")));
      if (!um) return fail("مأموریتی با این عنوان پیدا نشد");
      userMissionId = um.id;
    }
    if (!userMissionId) return fail("شناسه یا عنوان مأموریت لازم است");
    if (args.confirmed !== true) {
      return {
        ok: true,
        state: "requires_confirmation",
        summary: "ثبت تکمیل مأموریت نیازمند تأیید شماست",
        data: { userMissionId },
      };
    }
    const um = await db.userMission.findFirst({
      where: { id: userMissionId, userId: ctx.userId, status: "PENDING" },
      include: { mission: true },
    });
    if (!um) return fail("مأموریت فعال پیدا نشد");
    const res = await awardXP({
      userId: ctx.userId,
      amount: um.mission.xpReward,
      reason: `تکمیل مأموریت: ${um.mission.title}`,
      category: um.mission.category,
      refType: "mission",
      refId: um.id,
    });
    await db.userMission.update({ where: { id: um.id }, data: { status: "COMPLETED", completedAt: new Date(), xpAwarded: um.mission.xpReward } });
    return {
      ok: true,
      state: "completed",
      summary: `مأموریت «${um.mission.title}» تکمیل شد؛ +${um.mission.xpReward} XP`,
      contextForLLM: `مأموریت تکمیل شد. XP کل کاربر: ${res.xp}، سطح: ${res.level}`,
    };
  },
};

const progressDashboard: RegisteredTool = {
  spec: { id: "progress.dashboard", label: "داشبورد پیشرفت", description: "نمایش XP، سطح و نمودار فعالیت ۷ روز اخیر", parameters: [] },
  async run(_args, ctx) {
    const u = await db.user.findUnique({ where: { id: ctx.userId }, select: { xp: true, level: true, streak: true, growthScore: true } });
    if (!u) return fail("کاربر پیدا نشد");
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    since.setDate(since.getDate() - 6);
    const txs = await db.xPTransaction.findMany({ where: { userId: ctx.userId, createdAt: { gte: since } }, select: { amount: true, createdAt: true } });
    const dayKey = (d: Date) => d.toISOString().slice(0, 10);
    const days: { label: string; value: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const k = dayKey(d);
      days.push({ label: new Intl.DateTimeFormat("fa-IR", { weekday: "short" }).format(d), value: txs.filter((t) => dayKey(t.createdAt) === k).reduce((s, t) => s + t.amount, 0) });
    }
    const lp = levelProgress(u.xp);
    const display: DisplayPayload = {
      type: "progress_dashboard",
      id: uid(),
      refKey: "my-progress",
      title: "پیشرفت شما",
      stats: [
        { label: "امتیاز (XP)", value: u.xp },
        { label: "سطح", value: u.level },
        { label: "رشد", value: lp.pct, delta: `${lp.needed} XP تا سطح بعد` },
        { label: "تداوم", value: `${u.streak} روز` },
      ],
      chart: { type: "chart", id: uid(), title: "امتیاز ۷ روز اخیر", chartKind: "bar", series: [{ name: "XP", data: days, color: "#10b981" }] },
    };
    return {
      ok: true,
      state: "completed",
      summary: `داشبورد پیشرفت: ${u.xp} XP، سطح ${u.level}`,
      display,
      contextForLLM: `XP=${u.xp}, سطح=${u.level}, تداوم=${u.streak} روز. مجموع ۷ روز اخیر: ${days.reduce((s, d) => s + d.value, 0)} XP`,
    };
  },
};

// ── Library & documents ─────────────────────────────────────
const librarySearch: RegisteredTool = {
  spec: {
    id: "library.search",
    label: "جستجو در کتابخانه",
    description: "جستجوی کتاب و جزوه در کتابخانه دیجیتال",
    parameters: [{ name: "query", type: "string", required: false, description: "عبارت جستجو" }],
  },
  async run(args) {
    const q = String(args.query ?? "").trim();
    const where = q ? { OR: [{ title: { contains: q } }, { author: { contains: q } }, { category: { contains: q } }] } : {};
    const items = await db.libraryItem.findMany({ where, take: 8, orderBy: { createdAt: "desc" } });
    if (!items.length) return fail("موردی در کتابخانه پیدا نشد");
    const display: DisplayPayload = {
      type: "table",
      id: uid(),
      refKey: "library-search",
      title: q ? `نتایج کتابخانه برای «${q}»` : "کتابخانه دیجیتال",
      columns: ["عنوان", "نویسنده", "نوع", "شناسه"],
      rows: items.map((i) => [i.title, i.author ?? "—", i.type, i.id]),
    };
    return {
      ok: true,
      state: "completed",
      summary: `${items.length} مورد در کتابخانه پیدا شد`,
      display,
      contextForLLM: items.map((i) => `${i.title} (${i.type})`).join("، "),
    };
  },
};

const libraryOpen: RegisteredTool = {
  spec: {
    id: "library.open",
    label: "باز کردن کتاب",
    description: "پیدا کردن کتاب در کتابخانه و باز کردن آن در محیط مطالعه",
    parameters: [
      { name: "query", type: "string", required: false, description: "عنوان یا نویسنده" },
      { name: "page", type: "number", required: false, description: "شماره صفحه" },
    ],
  },
  async run(args) {
    const q = String(args.query ?? "").trim();
    const where = q ? { OR: [{ title: { contains: q } }, { author: { contains: q } }, { category: { contains: q } }] } : {};
    let item = await db.libraryItem.findFirst({ where, orderBy: { createdAt: "desc" } });
    if (!item && q) {
      // جستجوی فازی: بهترین تطبیق کلمه‌ای
      const all = await db.libraryItem.findMany({ where: { isActive: true }, orderBy: { createdAt: "desc" } });
      item = all.find((i) => q.split(" ").some((w) => w.length > 2 && (i.title.includes(w) || (i.author ?? "").includes(w)))) ?? null;
    }
    if (!item) {
      const available = await db.libraryItem.findMany({ where: { isActive: true }, take: 8, orderBy: { createdAt: "desc" } });
      const display: DisplayPayload = {
        type: "table",
        id: uid(),
        refKey: "library-available",
        title: q ? `کتابی با «${q}» پیدا نشد؛ کتاب‌های موجود:` : "کتابخانه دیجیتال",
        columns: ["عنوان", "نویسنده", "نوع"],
        rows: available.map((i) => [i.title, i.author ?? "—", i.type]),
      };
      return {
        ok: available.length > 0,
        state: available.length > 0 ? "completed" : "failed",
        summary: available.length > 0 ? "کتاب موردنظر نبود؛ فهرست کتاب‌های موجود نمایش داده شد" : "کتابخانه خالی است",
        display: available.length > 0 ? display : undefined,
        contextForLLM: `کتاب «${q}» پیدا نشد. کتاب‌های موجود: ${available.map((i) => i.title).join("، ")}`,
      };
    }
    if (item.fileUrl) {
      const display: DisplayPayload = {
        type: "pdf_viewer",
        id: uid(),
        refKey: `pdf:${item.id}`,
        title: item.title,
        source: item.author ?? "کتابخانه رویش",
        documentId: item.id,
        url: item.fileUrl,
        page: args.page ? Number(args.page) : undefined,
      };
      return { ok: true, state: "completed", summary: `«${item.title}» در محیط مطالعه باز شد`, display, contextForLLM: `سند «${item.title}» باز شد.` };
    }
    const display: DisplayPayload = {
      type: "document",
      id: uid(),
      refKey: `doc:${item.id}`,
      title: item.title,
      source: item.author ?? "کتابخانه رویش",
      content: item.content ?? item.description ?? "متنی برای این سند ثبت نشده است.",
    };
    return { ok: true, state: "completed", summary: `«${item.title}» نمایش داده شد`, display, contextForLLM: (item.content ?? item.description ?? "").slice(0, 2500) };
  },
};

const documentOpen: RegisteredTool = {
  spec: {
    id: "document.open",
    label: "باز کردن سند",
    description: "نمایش کتاب/جزوه در محیط مطالعه (PDF یا متن)",
    parameters: [
      { name: "documentId", type: "string", required: false, description: "شناسه سند" },
      { name: "title", type: "string", required: false, description: "عنوان سند" },
      { name: "page", type: "number", required: false, description: "شماره صفحه" },
    ],
  },
  async run(args) {
    let item = args.documentId ? await db.libraryItem.findUnique({ where: { id: String(args.documentId) } }) : null;
    if (!item && args.title) {
      item = await db.libraryItem.findFirst({ where: { title: { contains: String(args.title) } } });
    }
    if (!item) return fail("سند موردنظر پیدا نشد");
    if (item.fileUrl) {
      const display: DisplayPayload = {
        type: "pdf_viewer",
        id: uid(),
        refKey: `pdf:${item.id}`,
        title: item.title,
        source: item.author ?? "کتابخانه رویش",
        documentId: item.id,
        url: item.fileUrl,
        page: args.page ? Number(args.page) : undefined,
      };
      return { ok: true, state: "completed", summary: `«${item.title}» در محیط مطالعه باز شد`, display, contextForLLM: `سند «${item.title}» باز شد.` };
    }
    const content = item.content ?? item.description ?? "متنی برای این سند ثبت نشده است.";
    const display: DisplayPayload = {
      type: "document",
      id: uid(),
      refKey: `doc:${item.id}`,
      title: item.title,
      source: item.author ?? "کتابخانه رویش",
      content,
    };
    return { ok: true, state: "completed", summary: `«${item.title}» نمایش داده شد`, display, contextForLLM: content.slice(0, 2500) };
  },
};

// ── Quiz generation (LLM-backed with extractive fallback) ───
const quizCreate: RegisteredTool = {
  spec: {
    id: "quiz.create",
    label: "ساخت آزمون",
    description: "ساخت آزمون تعاملی از یک موضوع یا محتوای یک سند",
    parameters: [
      { name: "topic", type: "string", required: true, description: "موضوع آزمون" },
      { name: "sourceDocumentId", type: "string", required: false, description: "سند مرجع" },
      { name: "count", type: "number", required: false, description: "تعداد سؤال (پیش‌فرض ۵)" },
    ],
  },
  async run(args) {
    const topic = String(args.topic ?? "").trim();
    if (!topic) return fail("موضوع آزمون مشخص نیست");
    const count = Math.min(10, Math.max(3, Number(args.count ?? 5)));
    let sourceContent = "";
    let sourceTitle = topic;
    if (args.sourceDocumentId) {
      const item = await db.libraryItem.findUnique({ where: { id: String(args.sourceDocumentId) } });
      if (item?.content) { sourceContent = item.content.slice(0, 6000); sourceTitle = item.title; }
    }
    let questions: { id: string; prompt: string; options: string[]; correctIndex: number; explanation?: string }[] = [];
    let generatedBy = "AI";
    try {
      const { getAIClient } = await import("@/lib/ai/client");
      const client = await getAIClient();
      const sys = "تو سازنده آزمون آموزشی هستی. فقط JSON خام برگردان: {\"questions\":[{\"prompt\":\"...\",\"options\":[\"...\",\"...\",\"...\",\"...\"],\"correctIndex\":0,\"explanation\":\"...\"}]} بدون هیچ متن دیگر.";
      const user = `یک آزمون ${count} سؤالی چهارگزینه‌ای فارسی دربارهٔ «${topic}» بساز${sourceContent ? ` بر اساس این محتوا:\n${sourceContent}` : ""}.`;
      let raw = "";
      // تلاش مجدد در صورت محدودیت نرخ موقت
      for (let attempt = 0; attempt < 2 && !raw; attempt++) {
        try {
          const completion = await client.chat.completions.create({
            model: "glm-4.6",
            messages: [{ role: "system", content: sys }, { role: "user", content: user }],
            temperature: 0.4,
          });
          raw = (completion as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content ?? "";
        } catch (e) {
          if (attempt === 1) throw e;
          await new Promise((r) => setTimeout(r, 1600));
        }
      }
      const jsonStr = raw.replace(/^```(?:json)?/m, "").replace(/```$/m, "").trim();
      const parsed = JSON.parse(jsonStr) as { questions?: typeof questions };
      if (Array.isArray(parsed.questions) && parsed.questions.length) {
        questions = parsed.questions.slice(0, count).map((q, i) => ({ ...q, id: `q-${i}` }));
      }
    } catch {
      generatedBy = "EXTRACTIVE";
    }
    if (!questions.length && sourceContent) {
      // Fallback: واقعی و مبتنی بر متن — سؤال جای‌خالی از جمله‌های کلیدی
      const sentences = sourceContent.split(/[.!؟?\n]/).map((s) => s.trim()).filter((s) => s.split(" ").length > 5).slice(0, count);
      questions = sentences.map((s, i) => {
        const words = s.split(" ");
        const idx = Math.floor(words.length / 2);
        const answer = words[idx].replace(/[،؛:»«]/g, "");
        const blanked = [...words.slice(0, idx), "____", ...words.slice(idx + 1)].join(" ");
        const distractors = words.filter((w, j) => j !== idx && w.length > 3).slice(0, 3).map((w) => w.replace(/[،؛:»«]/g, ""));
        const options = [answer, ...distractors].slice(0, 4);
        while (options.length < 4) options.push("(گزینه نادرست)");
        return { id: `q-${i}`, prompt: blanked, options, correctIndex: 0, explanation: `جمله اصلی: ${s}` };
      });
    }
    if (!questions.length) return fail("ساخت آزمون نیاز به هوش مصنوعی فعال یا سند متنی دارد");
    const display: DisplayPayload = {
      type: "quiz",
      id: uid(),
      refKey: `quiz:${topic}`,
      title: `آزمون: ${topic}`,
      subject: topic,
      source: sourceContent ? sourceTitle : undefined,
      questions,
    };
    return {
      ok: true,
      state: "completed",
      summary: `آزمون ${questions.length} سؤالی از «${topic}» ساخته شد (${generatedBy === "AI" ? "تولید هوشمند" : "استخراجی از متن"})`,
      display,
      contextForLLM: `آزمون ${questions.length} سؤالی ساخته شد.`,
    };
  },
};

// ── Study plan ──────────────────────────────────────────────
const studyPlan: RegisteredTool = {
  spec: {
    id: "study.plan",
    label: "برنامه مطالعه",
    description: "ساخت برنامه مطالعه زمان‌بندی‌شده",
    parameters: [
      { name: "subject", type: "string", required: true, description: "درس/موضوع" },
      { name: "days", type: "number", required: false, description: "تعداد روز (پیش‌فرض ۷)" },
    ],
  },
  async run(args, ctx) {
    const subject = String(args.subject ?? "").trim();
    const days = Math.min(30, Math.max(1, Number(args.days ?? 7)));
    const missions = await db.userMission.findMany({ where: { userId: ctx.userId, status: "PENDING" }, include: { mission: true }, take: 3 });
    const items: { time: string; title: string; description?: string; state?: "done" | "active" | "todo" }[] = [];
    for (let d = 1; d <= days; d++) {
      items.push({
        time: `روز ${d}`,
        title: d === 1 ? `شروع: مرور کلی ${subject}` : d === days ? `جمع‌بندی و آزمون از ${subject}` : `یادگیری و تمرین ${subject} — بخش ${d}`,
        description: d === days ? "آزمون کوتاه و مرور نکات" : "۲۵ دقیقه مطالعه + ۱۰ دقیقه استراحت (پومودورو)",
        state: d === 1 ? "active" : "todo",
      });
    }
    const m = missions[0];
    const display: DisplayPayload = {
      type: "timeline",
      id: uid(),
      refKey: `plan:${subject}`,
      title: `برنامه ${days} روزه: ${subject}`,
      source: "موتور برنامه‌ریزی رویش",
      items: m ? [...items, { time: "همراه", title: `مأموریت مرتبط: ${m.mission.title}`, description: m.mission.description ?? undefined, state: "todo" }] : items,
    };
    return {
      ok: true,
      state: "completed",
      summary: `برنامه ${days} روزه برای «${subject}» ساخته شد`,
      display,
      contextForLLM: `برنامه ${days} روزه ساخته شد. ${m ? `مأموریت فعال: ${m.mission.title}` : ""}`,
    };
  },
};

// ── Nahj al-Balagha ─────────────────────────────────────────
const nahjOpen: RegisteredTool = {
  spec: {
    id: "nahj.open",
    label: "باز کردن نهج‌البلاغه",
    description: "نمایش خطبه/نامه/حکمت با متن اصلی و ترجمه",
    parameters: [
      { name: "kind", type: "string", required: true, description: "SERMON | LETTER | WISDOM" },
      { name: "number", type: "number", required: true, description: "شماره" },
    ],
  },
  async run(args) {
    const info = nahjDatasetInfo();
    if (!info.loaded) return fail("دیتاست نهج‌البلاغه هنوز بارگذاری نشده است؛ پس از ایمپورت منبع معتبر در دسترس خواهد بود");
    const kind = String(args.kind ?? "").toUpperCase() as NahjKind;
    if (!["SERMON", "LETTER", "WISDOM"].includes(kind)) return fail("نوع نامعتبر است");
    const entry = getNahjByRef(kind, Number(args.number));
    if (!entry) return fail(`${NAHJ_KIND_LABELS[kind]} ${args.number} پیدا نشد`);
    if (!entry.verified) return fail("این متن هنوز توسط کارشناس تأیید نشده است");
    const display: DisplayPayload = {
      type: "nahj_viewer",
      id: uid(),
      refKey: `nahj:${kind}:${entry.number}`,
      title: `${NAHJ_KIND_LABELS[kind]} ${entry.number}${entry.title ? ` — ${entry.title}` : ""}`,
      source: entry.source,
      kind,
      number: entry.number,
      arabic: entry.arabic,
      translationFa: entry.translationFa,
      commentary: entry.commentary,
      verified: entry.verified,
    };
    return {
      ok: true,
      state: "completed",
      summary: `${NAHJ_KIND_LABELS[kind]} ${entry.number} نمایش داده شد`,
      display,
      contextForLLM: `${NAHJ_KIND_LABELS[kind]} ${entry.number} (منبع: ${entry.source})\n${entry.arabic}\nترجمه: ${entry.translationFa}`,
    };
  },
};

const nahjSearch: RegisteredTool = {
  spec: {
    id: "nahj.search",
    label: "جستجو در نهج‌البلاغه",
    description: "جستجوی موضوعی در خطبه‌ها، نامه‌ها و حکمت‌ها",
    parameters: [{ name: "query", type: "string", required: true, description: "عبارت جستجو" }],
  },
  async run(args) {
    const info = nahjDatasetInfo();
    if (!info.loaded) return fail("دیتاست نهج‌البلاغه هنوز بارگذاری نشده است");
    const hits = searchNahj(String(args.query ?? ""));
    if (!hits.length) return fail("موردی پیدا نشد");
    const display: DisplayPayload = {
      type: "table",
      id: uid(),
      refKey: "nahj-search",
      title: `نتایج نهج‌البلاغه برای «${args.query}»`,
      columns: ["بخش", "شماره", "گزیده ترجمه"],
      rows: hits.map((h) => [NAHJ_KIND_LABELS[h.kind], String(h.number), h.translationFa.slice(0, 120) + "…"]),
    };
    return { ok: true, state: "completed", summary: `${hits.length} نتیجه پیدا شد`, display };
  },
};

// ── Chart & table builders ──────────────────────────────────
const chartBuild: RegisteredTool = {
  spec: {
    id: "chart.build",
    label: "ساخت نمودار",
    description: "ساخت نمودار میله‌ای/خطی/دایره‌ای از داده‌های داده‌شده",
    parameters: [
      { name: "title", type: "string", required: true, description: "عنوان نمودار" },
      { name: "labels", type: "string", required: true, description: "برچسب‌ها با جداکننده ویرگول" },
      { name: "values", type: "string", required: true, description: "مقادیر با جداکننده ویرگول" },
      { name: "kind", type: "string", required: false, description: "bar | line | pie | area" },
    ],
  },
  async run(args) {
    const labels = String(args.labels ?? "").split(/[,،]/).map((s) => s.trim()).filter(Boolean);
    const values = String(args.values ?? "").split(/[,،]/).map((s) => Number(s.trim())).filter((n) => !Number.isNaN(n));
    if (!labels.length || labels.length !== values.length) return fail("برچسب‌ها و مقادیر باید هم‌طول و معتبر باشند");
    const kind = (["bar", "line", "pie", "area"].includes(String(args.kind)) ? String(args.kind) : "bar") as "bar" | "line" | "pie" | "area";
    const display: DisplayPayload = {
      type: "chart",
      id: uid(),
      refKey: `chart:${args.title}`,
      title: String(args.title ?? "نمودار"),
      chartKind: kind,
      series: [{ name: String(args.title ?? "مقدار"), data: labels.map((label, i) => ({ label, value: values[i] })) }],
    };
    return { ok: true, state: "completed", summary: `نمودار «${args.title}» ساخته شد`, display };
  },
};

const tableBuild: RegisteredTool = {
  spec: {
    id: "table.build",
    label: "ساخت جدول",
    description: "ساخت جدول ساختاریافته از داده‌ها",
    parameters: [
      { name: "title", type: "string", required: true, description: "عنوان" },
      { name: "columns", type: "string", required: true, description: "ستون‌ها با ویرگول" },
      { name: "rows", type: "string", required: true, description: "سطرها؛ هر سطر یک خط، هر خانه با ویرگول" },
    ],
  },
  async run(args) {
    const columns = String(args.columns ?? "").split(/[,،]/).map((s) => s.trim()).filter(Boolean);
    const rows = String(args.rows ?? "").split(/\n|;/).map((line) => line.split(/[,،]/).map((c) => c.trim())).filter((r) => r.some(Boolean));
    if (!columns.length || !rows.length) return fail("ستون‌ها یا سطرها خالی است");
    const display: DisplayPayload = { type: "table", id: uid(), refKey: `table:${args.title}`, title: String(args.title ?? "جدول"), columns, rows };
    return { ok: true, state: "completed", summary: `جدول «${args.title}» ساخته شد`, display };
  },
};

// ── Memory ──────────────────────────────────────────────────
const memoryRemember: RegisteredTool = {
  spec: {
    id: "memory.remember",
    label: "به خاطر سپردن",
    description: "ذخیره هدف/ترجیح/نقطه ضعف برای یادگیری بلندمدت",
    parameters: [
      { name: "kind", type: "string", required: true, description: "PREFERENCE | GOAL | WEAKNESS | NOTE" },
      { name: "key", type: "string", required: true, description: "کلید کوتاه" },
      { name: "value", type: "string", required: true, description: "مقدار" },
    ],
  },
  async run(args, ctx) {
    const kind = String(args.kind ?? "NOTE").toUpperCase();
    if (!["PREFERENCE", "GOAL", "WEAKNESS", "NOTE"].includes(kind)) return fail("نوع حافظه نامعتبر است");
    const key = String(args.key ?? "").slice(0, 60);
    const value = String(args.value ?? "").slice(0, 500);
    if (!key || !value) return fail("کلید و مقدار لازم است");
    await db.agentMemory.upsert({
      where: { userId_kind_key: { userId: ctx.userId, kind, key } },
      update: { value, source: "AGENT" },
      create: { userId: ctx.userId, kind, key, value, source: "AGENT" },
    });
    return { ok: true, state: "completed", summary: `«${key}» در حافظه ذخیره شد`, contextForLLM: "اطلاععات کاربر در حافظه بلندمدت ذخیره شد." };
  },
};

const memoryRecall: RegisteredTool = {
  spec: { id: "memory.recall", label: "یادآوری حافظه", description: "بازیابی اطلاعات ذخیره‌شده کاربر", parameters: [] },
  async run(_args, ctx) {
    const mems = await db.agentMemory.findMany({ where: { userId: ctx.userId }, orderBy: { updatedAt: "desc" }, take: 12 });
    if (!mems.length) return { ok: true, state: "completed", summary: "حافظه‌ای ذخیره نشده است", contextForLLM: "حافظه بلندمدتی وجود ندارد." };
    const display: DisplayPayload = {
      type: "table",
      id: uid(),
      refKey: "memory",
      title: "حافظه یادگیری شما",
      columns: ["نوع", "موضوع", "مقدار"],
      rows: mems.map((m) => [m.kind, m.key, m.value.slice(0, 100)]),
    };
    return { ok: true, state: "completed", summary: `${mems.length} مورد در حافظه پیدا شد`, display, contextForLLM: mems.map((m) => `${m.kind}/${m.key}: ${m.value}`).join("\n") };
  },
};

// ── Registry ────────────────────────────────────────────────
const TOOLS: RegisteredTool[] = [
  quranSearch, quranOpen, quranFindByMeaning, quranCompare,
  prayerList, prayerOpen,
  missionsList, missionsComplete, progressDashboard,
  librarySearch, libraryOpen, documentOpen, quizCreate, studyPlan,
  nahjOpen, nahjSearch,
  chartBuild, tableBuild,
  memoryRemember, memoryRecall,
];

export const TOOL_REGISTRY: Record<string, RegisteredTool> = Object.fromEntries(TOOLS.map((t) => [t.spec.id, t]));

export function listToolsForRole(role: string): ToolSpec[] {
  return TOOLS.filter((t) => {
    if (!t.spec.permission) return true;
    return can(role as Role, t.spec.permission as Permission);
  }).map((t) => t.spec);
}

export function validateArgs(spec: ToolSpec, args: Record<string, unknown>): string | null {
  for (const p of spec.parameters) {
    if (p.required && (args[p.name] === undefined || args[p.name] === null || args[p.name] === "")) {
      return `پارامتر «${p.name}» الزامی است`;
    }
    if (args[p.name] !== undefined) {
      const v = args[p.name];
      if (p.type === "number" && typeof v !== "number") {
        const n = Number(v);
        if (Number.isNaN(n)) return `پارامتر «${p.name}» باید عدد باشد`;
      }
      if (p.type === "string" && typeof v !== "string" && typeof v !== "number") {
        return `پارامتر «${p.name}» باید متن باشد`;
      }
    }
  }
  return null;
}

export async function executeTool(toolId: string, args: Record<string, unknown>, ctx: ToolContext): Promise<ToolResult> {
  const tool = TOOL_REGISTRY[toolId];
  if (!tool) return fail(`ابزار «${toolId}» ثبت نشده است`);
  if (tool.spec.permission && !can(ctx.role as Role, tool.spec.permission as Permission)) {
    return fail("شما مجوز اجرای این عملیات را ندارید", "FORBIDDEN");
  }
  const invalid = validateArgs(tool.spec, args);
  if (invalid) return fail(invalid, "VALIDATION");
  try {
    return await tool.run(args, ctx);
  } catch (e) {
    return fail("خطا در اجرای ابزار", (e as Error).message);
  }
}
