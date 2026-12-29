import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { isAIAvailable } from "@/lib/ai/client";
import { getAIClient } from "@/lib/ai/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Semantic-ish search across Quran ayahs.
 * If AI is available, embeds query + ranks ayahs; otherwise falls back to keyword search.
 */
export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { query } = await req.json();
  if (!query || typeof query !== "string") {
    return NextResponse.json({ error: "عبارت جستجو الزامی است" }, { status: 400 });
  }

  // 1. Local keyword match first (always works)
  const localMatches = await db.quranAyah.findMany({
    where: {
      OR: [
        { translationFa: { contains: query } },
        { tafsirFa: { contains: query } },
      ],
    },
    include: { surah: true },
    take: 15,
  });

  // 2. If AI available, ask for keyword expansion
  const aiAvailable = await isAIAvailable();
  let aiExpanded: any[] = [];
  if (aiAvailable && localMatches.length < 8) {
    try {
      const client = await getAIClient();
      const completion = await client.chat.completions.create({
        model: "glm-4.6",
        messages: [
          {
            role: "system",
            content:
              "تو یک متخصص قرآن هستی. کاربر یک عبارت معنایی می‌دهد (مثلاً «امید» یا «صبر در سختی»). ۳ الی ۵ آیهٔ قرآنی مرتبط پیشنهاد بده. برای هر پیشنهاد: شمارهٔ سوره، شمارهٔ آیه، و یک جمله توضیح فارسی بنویس. فقط فرمت JSON برگردان: {\"results\":[{\"surah\":number,\"ayah\":number,\"note\":\"...\"}]}",
          },
          { role: "user", content: query },
        ],
        temperature: 0.3,
        max_tokens: 800,
      });
      const content = completion?.choices?.[0]?.message?.content ?? "";
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        aiExpanded = parsed.results ?? [];
      }
    } catch {
      // ignore AI errors
    }
  }

  // Build unified result list
  const seen = new Set<string>();
  const results: any[] = [];

  for (const a of localMatches) {
    const key = `${a.surahId}:${a.number}`;
    if (seen.has(key)) continue;
    seen.add(key);
    results.push({
      surahId: a.surahId,
      surahName: a.surah.nameFa,
      ayahNumber: a.number,
      text: a.text,
      translation: a.translationFa,
      tafsir: a.tafsirFa,
      note: null,
      source: "local",
    });
  }

  for (const r of aiExpanded) {
    const key = `${r.surah}:${r.ayah}`;
    if (seen.has(key)) continue;
    // Try to find the actual ayah text
    const ayah = await db.quranAyah.findFirst({
      where: { surahId: Number(r.surah), number: Number(r.ayah) },
      include: { surah: true },
    });
    if (ayah) {
      seen.add(key);
      results.push({
        surahId: ayah.surahId,
        surahName: ayah.surah.nameFa,
        ayahNumber: ayah.number,
        text: ayah.text,
        translation: ayah.translationFa,
        tafsir: ayah.tafsirFa,
        note: r.note ?? null,
        source: "ai",
      });
    }
  }

  // Award small XP for quran search
  const { awardXP } = await import("@/lib/gamification");
  await awardXP({
    userId: user.id,
    amount: 3,
    reason: "جستجوی قرآنی",
    category: "QURAN",
    refType: "quran_search",
  });

  return NextResponse.json({ results, aiUsed: aiAvailable });
}
