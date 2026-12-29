import { db } from "../src/lib/db";
import { ALL_SURAHS } from "../src/lib/quran-all-surahs";

async function main() {
  console.log(`📚 Seeding all ${ALL_SURAHS.length} surahs…`);
  let added = 0;
  let skipped = 0;

  for (const s of ALL_SURAHS) {
    const existing = await db.quranSurah.findUnique({ where: { id: s.id } });
    if (existing) {
      skipped++;
      continue;
    }
    await db.quranSurah.create({
      data: {
        id: s.id,
        name: s.name,
        nameFa: s.nameFa,
        englishName: s.englishName,
        revelationType: s.revelationType,
        ayahCount: s.ayahCount,
        order: s.order,
      },
    });
    added++;
    if (added % 10 === 0) console.log(`  +${added} surahs added…`);
  }

  const total = await db.quranSurah.count();
  console.log(`\n✅ Done: ${added} added, ${skipped} already existed.`);
  console.log(`📊 Total surahs in database: ${total}`);
}

main().then(() => db.$disconnect()).catch((e) => { console.error(e); db.$disconnect(); process.exit(1); });
