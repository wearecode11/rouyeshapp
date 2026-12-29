import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const surahId = searchParams.get("surahId");
  const search = searchParams.get("search");

  if (surahId) {
    const id = parseInt(surahId);
    const surah = await db.quranSurah.findUnique({ where: { id } });
    if (!surah) return NextResponse.json({ error: "سوره یافت نشد" }, { status: 404 });
    const ayahs = await db.quranAyah.findMany({
      where: { surahId: id },
      orderBy: { number: "asc" },
    });
    return NextResponse.json({ surah, ayahs });
  }

  if (search) {
    const q = search.trim();
    const ayahs = await db.quranAyah.findMany({
      where: {
        OR: [
          { translationFa: { contains: q } },
          { tafsirFa: { contains: q } },
          { text: { contains: q } },
        ],
      },
      include: { surah: true },
      take: 30,
    });
    return NextResponse.json({
      results: ayahs.map((a) => ({
        surahId: a.surahId,
        surahName: a.surah.nameFa,
        ayahNumber: a.number,
        text: a.text,
        translation: a.translationFa,
        tafsir: a.tafsirFa,
      })),
    });
  }

  const surahs = await db.quranSurah.findMany({ orderBy: { id: "asc" } });
  return NextResponse.json({ surahs });
}
