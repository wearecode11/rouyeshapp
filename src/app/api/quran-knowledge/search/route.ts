import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { normalizeArabic, extractRoot, isArabic } from "@/lib/quran-knowledge/arabic";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/quran-knowledge/search?q=QUERY
 *
 * Bilingual search (Arabic + Persian) across the Quran Knowledge Base.
 * Returns categorized results:
 * - exactMatches: ayahs containing the exact query
 * - rootMatches: ayahs sharing the same root
 * - semanticMatches: ayahs sharing concepts
 * - thematicMatches: ayahs sharing topics
 * - concepts: matching concepts
 * - topics: matching topics
 * - roots: matching roots
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();

  if (!q) {
    return NextResponse.json({
      exactMatches: [],
      rootMatches: [],
      semanticMatches: [],
      thematicMatches: [],
      concepts: [],
      topics: [],
      roots: [],
    });
  }

  const normalizedQ = normalizeArabic(q);
  const queryRoot = extractRoot(q);
  const isAr = isArabic(q);

  // ── 1. Exact / substring matches in Arabic text ─────────
  // Search both normalized text (Arabic) and translation (Persian)
  const arabicMatches = isAr
    ? await db.quranAyah.findMany({
        where: { text: { contains: q } },
        include: { surah: true },
        take: 20,
      })
    : [];

  const persianMatches = await db.quranAyah.findMany({
    where: { translationFa: { contains: q } },
    include: { surah: true },
    take: 20,
  });

  // Also search by normalized Arabic
  const normalizedMatches = isAr
    ? await db.quranWord.findMany({
        where: { normalizedText: { contains: normalizedQ } },
        include: { ayah: { include: { surah: true } } },
        take: 20,
        distinct: ["ayahId"],
      })
    : [];

  const exactMatches = [
    ...arabicMatches.map(formatAyah),
    ...persianMatches.map(formatAyah),
    ...normalizedMatches.map((w) => formatAyah(w.ayah)),
  ].filter((v, i, a) => a.findIndex((x) => x.id === v.id) === i);

  // ── 2. Root matches ─────────────────────────────────────
  let rootMatches: any[] = [];
  if (queryRoot) {
    const wordsWithRoot = await db.quranWord.findMany({
      where: { root: queryRoot },
      include: { ayah: { include: { surah: true } } },
      take: 20,
      distinct: ["ayahId"],
    });
    rootMatches = wordsWithRoot.map((w) => ({
      ...formatAyah(w.ayah),
      relationType: "SHARED_ROOT",
      root: queryRoot,
    }));
  }

  // ── 3. Concept matches (semantic) ────────────────────────
  // Find concepts matching the query (by Arabic or Persian label)
  const matchingConcepts = await db.quranConcept.findMany({
    where: {
      OR: [
        { arabicLabel: { contains: q } },
        { persianLabel: { contains: q } },
        { englishLabel: { contains: q } },
        { description: { contains: q } },
      ],
    },
    take: 10,
  });

  const semanticMatches: any[] = [];
  for (const concept of matchingConcepts) {
    const relations = await db.quranAyahConcept.findMany({
      where: { conceptId: concept.id },
      include: { ayah: { include: { surah: true } } },
      take: 10,
    });
    for (const r of relations) {
      semanticMatches.push({
        ...formatAyah(r.ayah),
        relationType: "RELATED_TO_CONCEPT",
        concept: concept.persianLabel,
        conceptAr: concept.arabicLabel,
      });
    }
  }

  // ── 4. Topic matches (thematic) ──────────────────────────
  const matchingTopics = await db.quranTopic.findMany({
    where: {
      OR: [
        { arabicLabel: { contains: q } },
        { persianLabel: { contains: q } },
        { description: { contains: q } },
      ],
    },
    take: 10,
  });

  const thematicMatches: any[] = [];
  for (const topic of matchingTopics) {
    const relations = await db.quranAyahTopic.findMany({
      where: { topicId: topic.id },
      include: { ayah: { include: { surah: true } } },
      take: 10,
    });
    for (const r of relations) {
      thematicMatches.push({
        ...formatAyah(r.ayah),
        relationType: "RELATED_TO_TOPIC",
        topic: topic.persianLabel,
        topicAr: topic.arabicLabel,
      });
    }
  }

  // ── 5. Roots matching ────────────────────────────────────
  const roots = queryRoot
    ? await db.quranRoot.findMany({
        where: { root: { contains: queryRoot } },
        take: 10,
      })
    : [];

  return NextResponse.json({
    query: q,
    normalizedQuery: normalizedQ,
    detectedRoot: queryRoot,
    exactMatches,
    rootMatches,
    semanticMatches,
    thematicMatches,
    concepts: matchingConcepts.map((c) => ({
      id: c.id,
      arabicLabel: c.arabicLabel,
      persianLabel: c.persianLabel,
      description: c.description,
      color: c.color,
    })),
    topics: matchingTopics.map((t) => ({
      id: t.id,
      arabicLabel: t.arabicLabel,
      persianLabel: t.persianLabel,
      description: t.description,
    })),
    roots: roots.map((r) => ({
      id: r.id,
      root: r.root,
      arabicLabel: r.arabicLabel,
      persianMeaning: r.persianMeaning,
      occurrenceCount: r.occurrenceCount,
    })),
  });
}

function formatAyah(ayah: any) {
  return {
    id: ayah.id,
    surahId: ayah.surahId,
    surahName: ayah.surah?.nameFa ?? "",
    surahArabicName: ayah.surah?.name ?? "",
    ayahNumber: ayah.number,
    text: ayah.text,
    translationFa: ayah.translationFa,
    tafsirFa: ayah.tafsirFa,
  };
}
