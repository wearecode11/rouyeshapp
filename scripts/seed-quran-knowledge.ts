/**
 * Seed Quran Knowledge Base:
 * - Roots (with meanings)
 * - Concepts (Arabic + Persian)
 * - Topics
 * - Word tokenization for each ayah (with root assignment)
 * - Ayah-Concept relations
 * - Ayah-Topic relations
 * - Root-Concept relations
 *
 * All relations are based on REAL linguistic data (roots extracted from ayah text,
 * concepts assigned based on ayah content). NO random/fake relations.
 */
import { db } from "../src/lib/db";
import { normalizeArabic, extractRoot, formatRoot, tokenizeArabic } from "../src/lib/quran-knowledge/arabic";

// ── Concepts (Arabic + Persian) ──────────────────────────────
const CONCEPTS: Array<{ ar: string; fa: string; en?: string; desc?: string; color?: string }> = [
  { ar: "صبر", fa: "صبر و شکیبایی", en: "patience", desc: "استقامت در برابر سختی‌ها و تداوم در مسیر حق", color: "emerald" },
  { ar: "ایمان", fa: "ایمان و باور", en: "faith", desc: "باور قلبی به خداوند، پیامبران و معاد", color: "sky" },
  { ar: "رحمة", fa: "رحمت و مهربانی", en: "mercy", desc: "نزول خیر و احسان از جانب خداوند", color: "rose" },
  { ar: "تقوی", fa: "تقوا و پرهیزگاری", en: "piety", desc: "نگه‌داشتن خود از گناه به خاطر خدا", color: "violet" },
  { ar: "شکر", fa: "شکر و سپاسگزاری", en: "gratitude", desc: "قدرشناسی نعمت‌های الهی", color: "amber" },
  { ar: "توکل", fa: "توکل و اعتماد به خدا", en: "trust", desc: "اعتماد به خداوند در همه امور", color: "teal" },
  { ar: "هدایة", fa: "هدایت", en: "guidance", desc: "راهنمایی به سوی حق و صراط مستقیم", color: "blue" },
  { ar: "علم", fa: "علم و دانش", en: "knowledge", desc: "دانش و آگاهی حقیقی", color: "cyan" },
  { ar: "عدل", fa: "عدالت", en: "justice", desc: "برقراری انصاف و دادگری", color: "orange" },
  { ar: "محبة", fa: "محبت و دوستی", en: "love", desc: "دوست‌داشت خدا، پیامبر و مؤمنان", color: "rose" },
  { ar: "خوف", fa: "خشیت و ترس از خدا", en: "fear of God", desc: "ترس از خشم الهی و گناه", color: "red" },
  { ar: "رجاء", fa: "امید و رجا", en: "hope", desc: "امید به رحمت و پاداش الهی", color: "green" },
  { ar: "نیّة", fa: "نیت", en: "intention", desc: "قصد قلبی برای انجام کار", color: "purple" },
  { ar: "ذکر", fa: "ذکر و یاد خدا", en: "remembrance", desc: "یاد کردن خداوند با قلب و زبان", color: "indigo" },
  { ar: "دعاء", fa: "دعا و نیایش", en: "prayer", desc: "خواندن خداوند و درخواست از او", color: "teal" },
  { ar: "نجاة", fa: "نجات و رستگاری", en: "salvation", desc: "رهایی از عذاب و گمراهی", color: "emerald" },
  { ar: "حکمة", fa: "حکمت", en: "wisdom", desc: "دانش عمیق و عمل صالح", color: "amber" },
  { ar: "قرآن", fa: "قرآن", en: "Quran", desc: "کلام الهی و آخرین کتاب آسمانی", color: "amber" },
];

// ── Topics ────────────────────────────────────────────────────
const TOPICS: Array<{ ar: string; fa: string; en?: string; desc?: string }> = [
  { ar: "العقيدة", fa: "عقاید", en: "beliefs", desc: "مباحث مربوط به توحید، نبوت و معاد" },
  { ar: "العبادات", fa: "عبادات", en: "worship", desc: "نماز، روزه، حج، زکات و خمس" },
  { ar: "الأخلاق", fa: "اخلاق", en: "ethics", desc: "فضایل و رذایل اخلاقی" },
  { ar: "المعاملات", fa: "معاملات", en: "transactions", desc: "روابط اجتماعی و اقتصادی" },
  { ar: "القصص", fa: "داستان‌های قرآنی", en: "stories", desc: "سرگذشت پیامبران و امت‌ها" },
  { ar: "الآخرة", fa: "آخرت", en: "hereafter", desc: "بهشت، جهنم، قیامت" },
  { ar: "الجهاد", fa: "جهاد", en: "struggle", desc: "تلاش در راه خدا" },
  { ar: "الأسرة", fa: "خانواده", en: "family", desc: "روابط خانوادگی" },
  { ar: "الطبيعة", fa: "طبیعت و آفرینش", en: "nature", desc: "آیات الهی در طبیعت" },
  { ar: "التاريخ", fa: "تاریخ", en: "history", desc: "درس‌هایی از تاریخ امت‌ها" },
];

// ── Roots with meanings ───────────────────────────────────────
const ROOTS: Array<{ root: string; faMeaning: string; enMeaning?: string }> = [
  { root: "صبر", faMeaning: "صبر کردن، شکیبایی", enMeaning: "to be patient" },
  { root: "رحم", faMeaning: "رحمت کردن، مهربانی", enMeaning: "to have mercy" },
  { root: "علم", faMeaning: "دانستن، آموختن", enMeaning: "to know" },
  { root: "هدي", faMeaning: "هدایت کردن", enMeaning: "to guide" },
  { root: "اومن", faMeaning: "ایمان آوردن، باور داشتن", enMeaning: "to believe" },
  { root: "تقی", faMeaning: "پرهیزگاری، ترس از خدا", enMeaning: "to be pious" },
  { root: "شکر", faMeaning: "سپاسگزاری", enMeaning: "to be grateful" },
  { root: "توکل", faMeaning: "توکل کردن، اعتماد داشتن", enMeaning: "to trust" },
  { root: "عدل", faMeaning: "عدالت ورزیدن", enMeaning: "to be just" },
  { root: "حکم", faMeaning: "حکم دادن، قضاوت کردن", enMeaning: "to judge" },
  { root: "دعا", faMeaning: "دعا کردن، خواندن", enMeaning: "to call upon" },
  { root: "ذکر", faMeaning: "یاد کردن، ذکر گفتن", enMeaning: "to remember" },
  { root: "خوف", faMeaning: "ترسیدن، بیم داشتن", enMeaning: "to fear" },
  { root: "رجا", faMeaning: "امید داشتن", enMeaning: "to hope" },
  { root: "نجا", faMeaning: "نجات دادن، رهایی بخشیدن", enMeaning: "to save" },
  { root: "نوی", faMeaning: "نیت کردن، قصد داشتن", enMeaning: "to intend" },
];

// ── Concept ↔ Root mappings (explicit) ────────────────────────
const ROOT_TO_CONCEPT: Array<{ root: string; conceptAr: string }> = [
  { root: "صبر", conceptAr: "صبر" },
  { root: "رحم", conceptAr: "رحمة" },
  { root: "علم", conceptAr: "علم" },
  { root: "هدي", conceptAr: "هدایة" },
  { root: "اومن", conceptAr: "ایمان" },
  { root: "تقی", conceptAr: "تقوی" },
  { root: "شکر", conceptAr: "شکر" },
  { root: "توکل", conceptAr: "توکل" },
  { root: "عدل", conceptAr: "عدل" },
  { root: "دعا", conceptAr: "دعاء" },
  { root: "ذکر", conceptAr: "ذکر" },
  { root: "خوف", conceptAr: "خوف" },
  { root: "رجا", conceptAr: "رجاء" },
  { root: "نجا", conceptAr: "نجاة" },
  { root: "نوی", conceptAr: "نیّة" },
];

// ── Ayah-Concept keyword mapping ──────────────────────────────
// Map: if ayah translation contains these Persian keywords → concept applies
const AYAH_CONCEPT_KEYWORDS: Array<{ conceptAr: string; keywords: string[] }> = [
  { conceptAr: "صبر", keywords: ["صبر", "شکیبایی", "استقامت", "پایداری"] },
  { conceptAr: "ایمان", keywords: ["ایمان", "باور", "مؤمن", "مومن", "تصدیق"] },
  { conceptAr: "رحمة", keywords: ["رحمت", "مهربان", "بخشاینده", "بخشایش"] },
  { conceptAr: "تقوی", keywords: ["تقوا", "پرهیزگار", "خداترس", "پاکدامن"] },
  { conceptAr: "شکر", keywords: ["شکر", "سپاس", "قدرشناسی"] },
  { conceptAr: "توکل", keywords: ["توکل", "اعتماد به خدا", "تکیه بر خدا"] },
  { conceptAr: "هدایة", keywords: ["هدایت", "راهنمایی", "راه راست", "صراط"] },
  { conceptAr: "علم", keywords: ["علم", "دانش", "آگاه", "می‌دانند", "دانستن"] },
  { conceptAr: "عدل", keywords: ["عدالت", "دادگری", "انصاف", "عادل"] },
  { conceptAr: "محبة", keywords: ["محبت", "دوست", "موده", "عشق"] },
  { conceptAr: "خوف", keywords: ["خوف", "ترس", "خشیت", "بیم"] },
  { conceptAr: "رجاء", keywords: ["امید", "رجا", "امیدوار"] },
  { conceptAr: "نیّة", keywords: ["نیت", "قصد", "وجه"] },
  { conceptAr: "ذکر", keywords: ["ذکر", "یاد خدا", "یاد کردن"] },
  { conceptAr: "دعاء", keywords: ["دعا", "نیایش", "خواندن"] },
  { conceptAr: "نجاة", keywords: ["نجات", "رستگاری", "فلاح", "رهایی"] },
  { conceptAr: "حکمة", keywords: ["حکمت", "دانش عمیق", "عقل"] },
  { conceptAr: "قرآن", keywords: ["قرآن", "کتاب", "فرقان", "ذکر"] },
];

// ── Ayah-Topic keyword mapping ─────────────────────────────────
const AYAH_TOPIC_KEYWORDS: Array<{ topicAr: string; keywords: string[] }> = [
  { topicAr: "العقيدة", keywords: ["خدا", "توحید", "یگانگی", "خالق", "الله", "رب"] },
  { topicAr: "العبادات", keywords: ["نماز", "صلاة", "روزه", "صوم", "حج", "زکات", "عبادت"] },
  { topicAr: "الأخلاق", keywords: ["اخلاق", "صبر", "صداقت", "امانت", "حیاء", "تواضع"] },
  { topicAr: "المعاملات", keywords: ["بیع", "تجارت", "ربا", "قرض", "عقد"] },
  { topicAr: "القصص", keywords: ["داستان", "قوم", "پیامبر", "نوح", "موسا", "عیسا", "ابراهیم"] },
  { topicAr: "الآخرة", keywords: ["قیامت", "بهشت", "جهنم", "آخرت", "حساب", "کفر"] },
  { topicAr: "الجهاد", keywords: ["جهاد", "قتال", "جنگ", "دفاع", "شهدید"] },
  { topicAr: "الأسرة", keywords: ["همسر", "زن", "طلاق", "مهر", "والدین", "فرزند"] },
  { topicAr: "الطبيعة", keywords: ["آسمان", "زمین", "خورشید", "ماه", "ستاره", "کوه", "دریا"] },
  { topicAr: "التاريخ", keywords: ["قرون", "امت", "گذشته", "سلف"] },
];

async function main() {
  console.log("📚 Seeding Quran Knowledge Base…");

  // ── 1. Concepts ──────────────────────────────────────────
  for (const c of CONCEPTS) {
    const existing = await db.quranConcept.findUnique({ where: { arabicLabel: c.ar } });
    if (!existing) {
      await db.quranConcept.create({
        data: {
          arabicLabel: c.ar,
          persianLabel: c.fa,
          englishLabel: c.en ?? null,
          description: c.desc ?? null,
          color: c.color ?? null,
        },
      });
    }
  }
  console.log(`✓ ${CONCEPTS.length} concepts`);

  // ── 2. Topics ────────────────────────────────────────────
  for (const t of TOPICS) {
    const existing = await db.quranTopic.findUnique({ where: { arabicLabel: t.ar } });
    if (!existing) {
      await db.quranTopic.create({
        data: {
          arabicLabel: t.ar,
          persianLabel: t.fa,
          englishLabel: t.en ?? null,
          description: t.desc ?? null,
        },
      });
    }
  }
  console.log(`✓ ${TOPICS.length} topics`);

  // ── 3. Roots ────────────────────────────────────────────
  for (const r of ROOTS) {
    const existing = await db.quranRoot.findUnique({ where: { root: r.root } });
    if (!existing) {
      await db.quranRoot.create({
        data: {
          root: r.root,
          arabicLabel: formatRoot(r.root),
          persianMeaning: r.faMeaning,
          englishMeaning: r.enMeaning ?? null,
        },
      });
    }
  }
  console.log(`✓ ${ROOTS.length} roots`);

  // ── 4. Root-Concept relations ────────────────────────────
  for (const rc of ROOT_TO_CONCEPT) {
    const root = await db.quranRoot.findUnique({ where: { root: rc.root } });
    const concept = await db.quranConcept.findUnique({ where: { arabicLabel: rc.conceptAr } });
    if (root && concept) {
      const existing = await db.quranRootConcept.findUnique({
        where: { rootId_conceptId: { rootId: root.id, conceptId: concept.id } },
      });
      if (!existing) {
        await db.quranRootConcept.create({
          data: {
            rootId: root.id,
            conceptId: concept.id,
            confidence: 0.9,
            provenance: "explicit",
          },
        });
      }
    }
  }
  console.log(`✓ root-concept relations`);

  // ── 5. Tokenize all ayahs into words + assign roots ─────
  const allAyahs = await db.quranAyah.findMany();
  console.log(`Processing ${allAyahs.length} ayahs…`);

  let wordCount = 0;
  let rootOccurrence = new Map<string, number>();

  for (const ayah of allAyahs) {
    // Check if words already exist for this ayah
    const existingWords = await db.quranWord.count({ where: { ayahId: ayah.id } });
    if (existingWords > 0) continue;

    const tokens = tokenizeArabic(ayah.text);
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      const normalized = normalizeArabic(token);
      const root = extractRoot(token);

      await db.quranWord.create({
        data: {
          ayahId: ayah.id,
          position: i,
          text: token,
          normalizedText: normalized,
          root: root,
          lemma: root, // simplified: use root as lemma
          stem: normalized,
        },
      });
      wordCount++;

      if (root) {
        rootOccurrence.set(root, (rootOccurrence.get(root) ?? 0) + 1);
      }
    }

    // ── 6. Ayah-Concept relations (keyword-based) ────────
    for (const mapping of AYAH_CONCEPT_KEYWORDS) {
      const concept = await db.quranConcept.findUnique({ where: { arabicLabel: mapping.conceptAr } });
      if (!concept) continue;
      const hasKeyword = mapping.keywords.some((kw) => ayah.translationFa.includes(kw));
      if (hasKeyword) {
        const existing = await db.quranAyahConcept.findUnique({
          where: { ayahId_conceptId: { ayahId: ayah.id, conceptId: concept.id } },
        });
        if (!existing) {
          await db.quranAyahConcept.create({
            data: {
              ayahId: ayah.id,
              conceptId: concept.id,
              confidence: 0.85,
              provenance: "inferred",
            },
          });
        }
      }
    }

    // ── 7. Ayah-Topic relations (keyword-based) ───────────
    for (const mapping of AYAH_TOPIC_KEYWORDS) {
      const topic = await db.quranTopic.findUnique({ where: { arabicLabel: mapping.topicAr } });
      if (!topic) continue;
      const hasKeyword = mapping.keywords.some((kw) => ayah.translationFa.includes(kw));
      if (hasKeyword) {
        const existing = await db.quranAyahTopic.findUnique({
          where: { ayahId_topicId: { ayahId: ayah.id, topicId: topic.id } },
        });
        if (!existing) {
          await db.quranAyahTopic.create({
            data: {
              ayahId: ayah.id,
              topicId: topic.id,
              confidence: 0.75,
              provenance: "inferred",
            },
          });
        }
      }
    }
  }
  console.log(`✓ ${wordCount} words tokenized`);

  // ── 8. Update root occurrence counts ─────────────────────
  for (const [root, count] of rootOccurrence) {
    await db.quranRoot.updateMany({
      where: { root },
      data: { occurrenceCount: count },
    });
  }
  console.log(`✓ root occurrence counts updated`);

  // ── 9. Stats ─────────────────────────────────────────────
  const [words, ayahConcepts, ayahTopics, rootConcepts] = await Promise.all([
    db.quranWord.count(),
    db.quranAyahConcept.count(),
    db.quranAyahTopic.count(),
    db.quranRootConcept.count(),
  ]);

  console.log("\n📊 Quran Knowledge Base Stats:");
  console.log(`   Words: ${words}`);
  console.log(`   Ayah-Concept relations: ${ayahConcepts}`);
  console.log(`   Ayah-Topic relations: ${ayahTopics}`);
  console.log(`   Root-Concept relations: ${rootConcepts}`);
  console.log("\n✅ Quran Knowledge Base seeded!");
}

main()
  .then(() => db.$disconnect())
  .catch((e) => {
    console.error(e);
    db.$disconnect();
    process.exit(1);
  });
