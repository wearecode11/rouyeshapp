import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { normalizeArabic, extractRoot } from "@/lib/quran-knowledge/arabic";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/quran-knowledge/graph?surahId=1&ayah=1&root=صبر&conceptId=xxx&topicId=xxx&query=...
 *
 * Returns a knowledge graph centered on the requested node.
 * Graph is built LAZILY — only important immediate relations are returned.
 * The client can request expansion of specific nodes.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const surahId = searchParams.get("surahId");
  const ayah = searchParams.get("ayah");
  const root = searchParams.get("root");
  const conceptId = searchParams.get("conceptId");
  const topicId = searchParams.get("topicId");
  const word = searchParams.get("word");

  const nodes: any[] = [];
  const edges: any[] = [];
  const seenNodeIds = new Set<string>();

  function addNode(id: string, type: string, label: string, labelFa?: string, data?: any) {
    if (seenNodeIds.has(id)) return;
    seenNodeIds.add(id);
    nodes.push({ id, type, label, labelFa, data });
  }

  function addEdge(source: string, target: string, type: string, evidence?: string, confidence?: number) {
    const edgeId = `${source}-${target}-${type}`;
    if (edges.some((e) => e.id === edgeId)) return;
    edges.push({ id: edgeId, source, target, type, evidence, confidence });
  }

  // ── Center on an Ayah ────────────────────────────────────
  if (surahId && ayah) {
    const ayahRecord = await db.quranAyah.findFirst({
      where: { surahId: parseInt(surahId), number: parseInt(ayah) },
      include: { surah: true },
    });
    if (ayahRecord) {
      const ayahNodeId = `ayah:${ayahRecord.id}`;
      addNode(ayahNodeId, "ayah",
        `${ayahRecord.surah.nameFa} ${ayahRecord.number}`,
        undefined,
        { surahId: ayahRecord.surahId, ayahNumber: ayahRecord.number, text: ayahRecord.text, translation: ayahRecord.translationFa }
      );

      // Important words in this ayah (with roots)
      const words = await db.quranWord.findMany({
        where: { ayahId: ayahRecord.id, root: { not: null } },
        take: 8,
      });
      for (const w of words) {
        const wordNodeId = `word:${w.id}`;
        addNode(wordNodeId, "word", w.text, undefined, { root: w.root, lemma: w.lemma });
        addEdge(ayahNodeId, wordNodeId, "CONTAINS_WORD", `کلمه در آیه`, 1.0);

        // Root of this word
        if (w.root) {
          const rootRecord = await db.quranRoot.findUnique({ where: { root: w.root } });
          const rootNodeId = `root:${w.root}`;
          addNode(rootNodeId, "root",
            rootRecord?.arabicLabel ?? w.root,
            rootRecord?.persianMeaning ?? undefined,
            { root: w.root, meaning: rootRecord?.persianMeaning, occurrenceCount: rootRecord?.occurrenceCount }
          );
          addEdge(wordNodeId, rootNodeId, "DERIVED_FROM_ROOT", `ریشه ${w.root}`, 0.9);
        }
      }

      // Concepts for this ayah
      const conceptRels = await db.quranAyahConcept.findMany({
        where: { ayahId: ayahRecord.id },
        include: { concept: true },
        take: 5,
      });
      for (const cr of conceptRels) {
        const conceptNodeId = `concept:${cr.concept.id}`;
        addNode(conceptNodeId, "concept", cr.concept.arabicLabel, cr.concept.persianLabel,
          { description: cr.concept.description, color: cr.concept.color });
        addEdge(ayahNodeId, conceptNodeId, "RELATED_TO_CONCEPT", cr.concept.persianLabel, cr.confidence);
      }

      // Topics for this ayah
      const topicRels = await db.quranAyahTopic.findMany({
        where: { ayahId: ayahRecord.id },
        include: { topic: true },
        take: 5,
      });
      for (const tr of topicRels) {
        const topicNodeId = `topic:${tr.topic.id}`;
        addNode(topicNodeId, "topic", tr.topic.arabicLabel, tr.topic.persianLabel,
          { description: tr.topic.description });
        addEdge(ayahNodeId, topicNodeId, "RELATED_TO_TOPIC", tr.topic.persianLabel, tr.confidence);
      }

      // Related ayahs (sharing roots)
      const ayahRoots = words.map((w) => w.root).filter(Boolean);
      if (ayahRoots.length > 0) {
        const relatedWords = await db.quranWord.findMany({
          where: { root: { in: ayahRoots as string[] }, ayahId: { not: ayahRecord.id } },
          include: { ayah: { include: { surah: true } } },
          take: 8,
          distinct: ["ayahId"],
        });
        for (const rw of relatedWords) {
          const relatedNodeId = `ayah:${rw.ayah.id}`;
          addNode(relatedNodeId, "ayah",
            `${rw.ayah.surah.nameFa} ${rw.ayah.number}`,
            undefined,
            { surahId: rw.ayah.surahId, ayahNumber: rw.ayah.number, text: rw.ayah.text, translation: rw.ayah.translationFa }
          );
          addEdge(ayahNodeId, relatedNodeId, "SHARED_ROOT", `ریشه مشترک: ${rw.root}`, 0.7);
        }
      }
    }
  }

  // ── Center on a Root ─────────────────────────────────────
  if (root) {
    const rootRecord = await db.quranRoot.findUnique({ where: { root } });
    if (rootRecord) {
      const rootNodeId = `root:${root}`;
      addNode(rootNodeId, "root", rootRecord.arabicLabel, rootRecord.persianMeaning,
        { root, meaning: rootRecord.persianMeaning, occurrenceCount: rootRecord.occurrenceCount });

      // Words with this root
      const words = await db.quranWord.findMany({
        where: { root },
        include: { ayah: { include: { surah: true } } },
        take: 10,
        distinct: ["ayahId"],
      });
      for (const w of words) {
        const wordNodeId = `word:${w.id}`;
        addNode(wordNodeId, "word", w.text, undefined, { root: w.root });
        addEdge(rootNodeId, wordNodeId, "DERIVED_FROM_ROOT", `کلمه از ریشه ${root}`, 0.9);

        const ayahNodeId = `ayah:${w.ayah.id}`;
        addNode(ayahNodeId, "ayah",
          `${w.ayah.surah.nameFa} ${w.ayah.number}`,
          undefined,
          { surahId: w.ayah.surahId, ayahNumber: w.ayah.number, text: w.ayah.text, translation: w.ayah.translationFa }
        );
        addEdge(wordNodeId, ayahNodeId, "CONTAINS_WORD", `کلمه در آیه`, 1.0);
      }

      // Concepts linked to this root
      const rootConcepts = await db.quranRootConcept.findMany({
        where: { rootId: rootRecord.id },
        include: { concept: true },
      });
      for (const rc of rootConcepts) {
        const conceptNodeId = `concept:${rc.concept.id}`;
        addNode(conceptNodeId, "concept", rc.concept.arabicLabel, rc.concept.persianLabel,
          { description: rc.concept.description, color: rc.concept.color });
        addEdge(rootNodeId, conceptNodeId, "RELATED_TO_CONCEPT", rc.concept.persianLabel, rc.confidence);
      }
    }
  }

  // ── Center on a Concept ──────────────────────────────────
  if (conceptId) {
    const concept = await db.quranConcept.findUnique({ where: { id: conceptId } });
    if (concept) {
      const conceptNodeId = `concept:${concept.id}`;
      addNode(conceptNodeId, "concept", concept.arabicLabel, concept.persianLabel,
        { description: concept.description, color: concept.color });

      // Ayahs with this concept
      const ayahConcepts = await db.quranAyahConcept.findMany({
        where: { conceptId: concept.id },
        include: { ayah: { include: { surah: true } } },
        take: 10,
      });
      for (const ac of ayahConcepts) {
        const ayahNodeId = `ayah:${ac.ayah.id}`;
        addNode(ayahNodeId, "ayah",
          `${ac.ayah.surah.nameFa} ${ac.ayah.number}`,
          undefined,
          { surahId: ac.ayah.surahId, ayahNumber: ac.ayah.number, text: ac.ayah.text, translation: ac.ayah.translationFa }
        );
        addEdge(conceptNodeId, ayahNodeId, "RELATED_TO_CONCEPT", concept.persianLabel, ac.confidence);
      }

      // Roots linked to this concept
      const rootConcepts = await db.quranRootConcept.findMany({
        where: { conceptId: concept.id },
        include: { root: true },
      });
      for (const rc of rootConcepts) {
        const rootNodeId = `root:${rc.root.root}`;
        addNode(rootNodeId, "root", rc.root.arabicLabel, rc.root.persianMeaning,
          { root: rc.root.root, occurrenceCount: rc.root.occurrenceCount });
        addEdge(conceptNodeId, rootNodeId, "RELATED_TO_CONCEPT", rc.root.persianMeaning, rc.confidence);
      }
    }
  }

  // ── Center on a Topic ────────────────────────────────────
  if (topicId) {
    const topic = await db.quranTopic.findUnique({ where: { id: topicId } });
    if (topic) {
      const topicNodeId = `topic:${topic.id}`;
      addNode(topicNodeId, "topic", topic.arabicLabel, topic.persianLabel,
        { description: topic.description });

      const ayahTopics = await db.quranAyahTopic.findMany({
        where: { topicId: topic.id },
        include: { ayah: { include: { surah: true } } },
        take: 10,
      });
      for (const at of ayahTopics) {
        const ayahNodeId = `ayah:${at.ayah.id}`;
        addNode(ayahNodeId, "ayah",
          `${at.ayah.surah.nameFa} ${at.ayah.number}`,
          undefined,
          { surahId: at.ayah.surahId, ayahNumber: at.ayah.number, text: at.ayah.text, translation: at.ayah.translationFa }
        );
        addEdge(topicNodeId, ayahNodeId, "RELATED_TO_TOPIC", topic.persianLabel, at.confidence);
      }
    }
  }

  // ── Center on a Word (query) ─────────────────────────────
  if (word) {
    const normalized = normalizeArabic(word);
    const words = await db.quranWord.findMany({
      where: { normalizedText: { contains: normalized } },
      include: { ayah: { include: { surah: true } } },
      take: 10,
      distinct: ["ayahId"],
    });
    for (const w of words) {
      const ayahNodeId = `ayah:${w.ayah.id}`;
      addNode(ayahNodeId, "ayah",
        `${w.ayah.surah.nameFa} ${w.ayah.number}`,
        undefined,
        { surahId: w.ayah.surahId, ayahNumber: w.ayah.number, text: w.ayah.text, translation: w.ayah.translationFa }
      );

      // Root
      if (w.root) {
        const rootRecord = await db.quranRoot.findUnique({ where: { root: w.root } });
        const rootNodeId = `root:${w.root}`;
        addNode(rootNodeId, "root",
          rootRecord?.arabicLabel ?? w.root,
          rootRecord?.persianMeaning,
          { root: w.root, meaning: rootRecord?.persianMeaning }
        );
        addEdge(ayahNodeId, rootNodeId, "DERIVED_FROM_ROOT", `ریشه ${w.root}`, 0.9);
      }
    }
  }

  return NextResponse.json({ nodes, edges });
}
