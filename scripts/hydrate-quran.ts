/**
 * هیدراته‌کردن متن کامل ۱۱۴ سوره قرآن + ترجمه فارسی
 * منبع: alquran.cloud — متن: quran-uthmani، ترجمه: fa.fooladvand (محمد مهدی فولادوند)
 * اجرا: bun run scripts/hydrate-quran.ts
 */
import { db } from "../src/lib/db";

const BASE = "https://api.alquran.cloud/v1/surah";
const TEXT_EDITION = "quran-uthmani";
const TRANS_EDITION = "fa.fooladvand";

type Ayah = { numberInSurah: number; text: string; juz: number; page: number };

async function fetchEdition(n: number, edition: string): Promise<Ayah[]> {
  const res = await fetch(`${BASE}/${n}/${edition}`);
  if (!res.ok) throw new Error(`HTTP ${res.status} surah ${n} ${edition}`);
  const json = (await res.json()) as { data: { ayahs: Ayah[] } };
  return json.data.ayahs;
}

async function main() {
  let total = 0;
  for (let n = 1; n <= 114; n++) {
    const [arabic, fa] = await Promise.all([fetchEdition(n, TEXT_EDITION), fetchEdition(n, TRANS_EDITION)]);
    const faMap = new Map(fa.map((a) => [a.numberInSurah, a.text.trim()]));
    for (const a of arabic) {
      const translation = faMap.get(a.numberInSurah) ?? "";
      await db.quranAyah.upsert({
        where: { surahId_number: { surahId: n, number: a.numberInSurah } },
        update: { text: a.text.trim(), translationFa: translation, juz: a.juz, page: a.page },
        create: { surahId: n, number: a.numberInSurah, text: a.text.trim(), translationFa: translation, juz: a.juz, page: a.page },
      });
      total++;
    }
    if (n % 10 === 0) console.log(`✓ سوره ${n}/114`);
  }
  const empty = await db.quranAyah.count({ where: { translationFa: "" } });
  console.log(`\n✓ متن کامل ${total} آیه ذخیره شد (منبع: alquran.cloud — ${TEXT_EDITION} + ${TRANS_EDITION})`);
  if (empty) console.log(`! تعداد ${empty} آیه بدون ترجمه مانده است`);
}

main()
  .catch((e) => {
    console.error("خطا:", e);
    process.exit(1);
  })
  .finally(() => process.exit(0));
