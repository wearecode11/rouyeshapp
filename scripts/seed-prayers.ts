/* Add complete prayer lessons for 5 daily prayers + wudu + adhan */
import { db } from "../src/lib/db";

const PRAYER_LESSONS = [
  {
    slug: "wudu",
    title: "آموزش وضو",
    description: "مراحل کامل وضو، شرط صحت نماز",
    category: "DAILY",
    prayerName: "WUDU",
    rakatCount: null,
    timeOfDay: "پیش از هر نماز",
    order: 1,
    iconName: "droplets",
    imageUrl: "/prayer-images/wudu.jpg",
    steps: [
      { title: "نیت", description: "نیت در دل می‌گذرد؛ قصد قربت برای انجام وضو.", tip: "نیت لازم نیست زبان آورده شود، اما توجه قلبی کافی است." },
      { title: "شستن صورت", description: "صورت را از بالای پیشانی تا زیر چانه و از جایی که انگشتان دست به صورت می‌رسد، با آب بشویید.", tip: "یک‌بار واجب، دوبار مستحب است." },
      { title: "شستن دست راست", description: "دست راست را از آرنج تا سر انگشتان بشویید.", tip: "آب باید از بالا به پایین جاری شود." },
      { title: "شستن دست چپ", description: "دست چپ را از آرنج تا سر انگشتان بشویید.", tip: "هر دو دست باید کاملاً شسته شوند." },
      { title: "مسح سر", description: "با رطوبت دست راست، جلوی سر را به سمت بالا مسح کنید.", tip: "مسح به اندازه‌ی یک انگشت کافی است." },
      { title: "مسح پای راست", description: "با رطوبت کف دست راست، روی پای راست از سر انگشتان تا برآمدگی پشت پا را مسح کنید.", tip: "برای مسح پای چپ از کف دست چپ استفاده کنید." },
      { title: "مسح پای چپ", description: "با رطوبت کف دست چپ، روی پای چپ از سر انگشتان تا برآمدگی پشت پا را مسح کنید.", tip: "پایان وضو." },
    ],
  },
  {
    slug: "adhan",
    title: "آموزش اذان",
    description: "خواندن اذان پیش از نماز",
    category: "DAILY",
    prayerName: "ADHAN",
    rakatCount: null,
    timeOfDay: "هنگام فرا رسیدن وقت نماز",
    order: 2,
    iconName: "bell",
    imageUrl: "/prayer-images/mosque-interior.jpg",
    steps: [
      { title: "الله اکبر (۴ بار)", description: "چهار بار می‌گوییم: اللّهُ أَکْبَر", arabicText: "اللّهُ أَکْبَر", translit: "Allahu Akbar", translation: "خداوند بزرگ‌تر است" },
      { title: "اشهد ان لا اله الا الله (۲ بار)", description: "Ashhadu an lā ilāha illallāh", arabicText: "أَشْهَدُ أَنْ لا إِلٰهَ إِلَّا اللّه", translit: "Ashhadu an la ilaha illallah", translation: "گواهی می‌دهم که معبودی جز خدا نیست" },
      { title: "اشهد ان محمدا رسول الله (۲ بار)", description: "Ashhadu anna Muhammadan rasūlullāh", arabicText: "أَشْهَدُ أَنَّ مُحَمَّدًا رَسُولُ اللّه", translit: "Ashhadu anna Muhammadan rasulullah", translation: "گواهی می‌دهم که محمد فرستادهٔ خداست" },
      { title: "حی علی الصلاة (۲ بار)", description: "Hayya ʿalā ṣ-ṣalāh", arabicText: "حَيَّ عَلَى الصَّلاة", translit: "Hayya ʿalas-salah", translation: "به نماز بشتابید" },
      { title: "حی علی الفلاح (۲ بار)", description: "Hayya ʿalā al-falāḥ", arabicText: "حَيَّ عَلَى الْفَلاح", translit: "Hayya ʿalal-falah", translation: "به رستگاری بشتابید" },
      { title: "حی علی خیر العمل (۲ بار)", description: "Hayya ʿalā khayril ʿamal — ویژه شیعه", arabicText: "حَيَّ عَلَى خَيْرِ الْعَمَل", translit: "Hayya ʿala khayril-ʿamal", translation: "به بهترین عمل بشتابید" },
      { title: "الله اکبر (۲ بار)", description: "اللّهُ أَکْبَر", arabicText: "اللّهُ أَکْبَر", translit: "Allahu Akbar", translation: "خداوند بزرگ‌تر است" },
      { title: "لا اله الا الله (۲ بار)", description: "Lā ilāha illallāh", arabicText: "لا إِلٰهَ إِلَّا اللّه", translit: "La ilaha illallah", translation: "معبودی جز خدا نیست" },
    ],
  },
  {
    slug: "fajr",
    title: "نماز صبح (فجر)",
    description: "نماز دو رکعتی صبح — نخستین نماز روز",
    category: "DAILY",
    prayerName: "FAJR",
    rakatCount: 2,
    timeOfDay: "از طلوع فجر تا طلوع آفتاب",
    order: 3,
    iconName: "sunrise",
    imageUrl: "/prayer-images/fajr.jpg",
    steps: [
      { title: "نیت", description: "نماز صبح دو رکعتی را به قصد قربت به‌جا می‌آورم.", tip: "نیت در دل، لازم نیست زبان آورده شود." },
      { title: "تکبیرةالاحرام", description: "دست‌ها را به گوش بردارید و بگویید: اللّهُ أَکْبَر", arabicText: "اللّهُ أَکْبَر", translit: "Allahu Akbar", translation: "خداوند بزرگ‌تر است", tip: "پس از این تکبیر، وارد نماز می‌شوید." },
      { title: "قیام و قرائت", description: "سورهٔ حمد و سپس سورهٔ دیگری (مانند توحید) را بخوانید.", tip: "در رکعت اول و دوم، بعد از حمد، سورهٔ کامل خوانده می‌شود." },
      { title: "رکوع", description: "به رکوع بروید و بگویید: سُبْحَانَ رَبِّیَ الْعَظِیمِ وَبِحَمْدِهِ", arabicText: "سُبْحَانَ رَبِّیَ الْعَظِیمِ وَبِحَمْدِهِ", translit: "Subhana rabbiyal-azim wa bihamdih", translation: "پاک و منزه است پروردگار بزرگ من، و ستایش او را می‌کنم", tip: "هر رکوع باید ذکر不足 رکوع (۳ مرتبه) گفته شود." },
      { title: "سجده (دو سجده)", description: "دو سجده به‌جا آورید و بگویید: سُبْحَانَ رَبِّیَ الْأَعْلَی وَبِحَمْدِهِ", arabicText: "سُبْحَانَ رَبِّیَ الْأَعْلَی وَبِحَمْدِهِ", translit: "Subhana rabbiyal-aʿla wa bihamdih", translation: "پاک و منزه است پروردگار والامقام من، و ستایش او را می‌کنم" },
      { title: "رکعت دوم", description: "برخیزید و رکعت دوم را مانند اول به‌جا آورید (حمد + سوره + رکوع + سجده).", tip: "پس از دو سجدهٔ رکعت دوم، تشهد خوانده می‌شود." },
      { title: "تشهد و سلام", description: "تشهد را بخوانید و سپس سلام دهید: السَّلامُ عَلَیْکُمْ وَ رَحْمَةُ اللّهِ", arabicText: "السَّلامُ عَلَیْکُمْ وَ رَحْمَةُ اللّهِ", translit: "Assalamu ʿalaykum wa rahmatullah", translation: "سلام و رحمت خداوند بر شما باد", tip: "نماز صبح تمام شد. قنوت در رکعت دوم مستحب است." },
    ],
  },
  {
    slug: "dhuhr",
    title: "نماز ظهر",
    description: "نماز چهار رکعتی ظهر — نماز وسط روز",
    category: "DAILY",
    prayerName: "DHUHR",
    rakatCount: 4,
    timeOfDay: "از زوال ظهر تا غروب",
    order: 4,
    iconName: "sun",
    imageUrl: "/prayer-images/dhuhr.jpg",
    steps: [
      { title: "نیت", description: "نماز ظهر چهار رکعتی را به قصد قربت به‌جا می‌آورم.", tip: "نیت در دل کافی است." },
      { title: "تکبیرةالاحرام", description: "اللّهُ أَکْبَر — وارد نماز می‌شوید.", arabicText: "اللّهُ أَکْبَر", translit: "Allahu Akbar", translation: "خداوند بزرگ‌تر است" },
      { title: "رکعت اول: حمد + سوره", description: "سورهٔ حمد و سپس سورهٔ کامل بخوانید.", tip: "در رکعت اول و دوم، حمد و سوره خوانده می‌شود." },
      { title: "رکوع و سجده", description: "رکوع و دو سجده را به‌جا آورید.", tip: "ذکر رکوع: سُبْحَانَ رَبِّیَ الْعَظِیمِ" },
      { title: "رکعت دوم: حمد + سوره + قنوت", description: "حمد و سوره را بخوانید. قبل از رکوع، قنوت مستحب است.", tip: "در قنوت، دست‌ها را به سمت آسمان بلند کنید و دعا بخوانید." },
      { title: "رکوع و سجدهٔ رکعت دوم", description: "رکوع و دو سجده، سپس تشهد بخوانید.", tip: "پس از تشهد، برخیزید به رکعت سوم." },
      { title: "رکعت سوم: حمد تنها (سری)", description: "در رکعت سوم و چهارم فقط حمد به‌صورت سری (آهسته) خوانده می‌شود.", tip: "بدون سوره." },
      { title: "رکعت چهارم: حمد + رکوع + سجده + تشهد + سلام", description: "حمد، سپس رکوع، دو سجده، تشهد کامل و سلام.", arabicText: "السَّلامُ عَلَیْکُمْ وَ رَحْمَةُ اللّهِ", translit: "Assalamu ʿalaykum wa rahmatullah", translation: "سلام و رحمت خداوند بر شما باد", tip: "نماز ظهر چهار رکعت تمام شد." },
    ],
  },
  {
    slug: "asr",
    title: "نماز عصر",
    description: "نماز چهار رکعتی عصر — نماز بعدازظهر",
    category: "DAILY",
    prayerName: "ASR",
    rakatCount: 4,
    timeOfDay: "بعد از نماز ظهر تا غروب",
    order: 5,
    iconName: "cloud-sun",
    imageUrl: "/prayer-images/asr.jpg",
    steps: [
      { title: "نیت", description: "نماز عصر چهار رکعتی را به قصد قربت به‌جا می‌آورم.", tip: "نیت در دل." },
      { title: "تکبیرةالاحرام", description: "اللّهُ أَکْبَر — وارد نماز می‌شوید.", arabicText: "اللّهُ أَکْبَر", translit: "Allahu Akbar", translation: "خداوند بزرگ‌تر است" },
      { title: "رکعت اول", description: "حمد + سوره + رکوع + سجده.", tip: "سورهٔ کامل بعد از حمد در رکعت اول و دوم." },
      { title: "رکعت دوم + قنوت", description: "حمد + سوره + قنوت (مستحب) + رکوع + سجده + تشهد.", tip: "قنوت پیش از رکوع." },
      { title: "رکعت سوم", description: "حمد تنها (سری) + رکوع + سجده.", tip: "بدون سوره." },
      { title: "رکعت چهارم + سلام", description: "حمد + رکوع + سجده + تشهد + سلام.", arabicText: "السَّلامُ عَلَیْکُمْ وَ رَحْمَةُ اللّهِ", translit: "Assalamu ʿalaykum wa rahmatullah", translation: "سلام و رحمت خداوند بر شما باد", tip: "نماز عصر تمام شد." },
    ],
  },
  {
    slug: "maghrib",
    title: "نماز مغرب",
    description: "نماز سه رکعتی مغرب — نماز غروب",
    category: "DAILY",
    prayerName: "MAGHRIB",
    rakatCount: 3,
    timeOfDay: "از غروب آفتاب تا نیمه‌شب شرعی",
    order: 6,
    iconName: "sunset",
    imageUrl: "/prayer-images/maghrib.jpg",
    steps: [
      { title: "نیت", description: "نماز مغرب سه رکعتی را به قصد قربت به‌جا می‌آورم.", tip: "نیت در دل." },
      { title: "تکبیرةالاحرام", description: "اللّهُ أَکْبَر — وارد نماز می‌شوید.", arabicText: "اللّهُ أَکْبَر", translit: "Allahu Akbar", translation: "خداوند بزرگ‌تر است" },
      { title: "رکعت اول", description: "حمد + سوره + رکوع + سجده.", tip: "سورهٔ کامل." },
      { title: "رکعت دوم + قنوت", description: "حمد + سوره + قنوت + رکوع + سجده + تشهد.", tip: "قنوت مستحب است." },
      { title: "رکعت سوم: حمد سری", description: "حمد به‌صورت سری (بدون سوره) + رکوع + سجده.", tip: "در رکعت سوم فقط حمد." },
      { title: "تشهد و سلام", description: "تشهد کامل + سلام.", arabicText: "السَّلامُ عَلَیْکُمْ وَ رَحْمَةُ اللّهِ", translit: "Assalamu ʿalaykum wa rahmatullah", translation: "سلام و رحمت خداوند بر شما باد", tip: "نماز مغرب سه رکعت تمام شد." },
    ],
  },
  {
    slug: "isha",
    title: "نماز عشاء",
    description: "نماز چهار رکعتی عشاء — نماز شب",
    category: "DAILY",
    prayerName: "ISHA",
    rakatCount: 4,
    timeOfDay: "از نیمهٔ اول شب تا نیمه‌شب شرعی",
    order: 7,
    iconName: "moon",
    imageUrl: "/prayer-images/isha.jpg",
    steps: [
      { title: "نیت", description: "نماز عشاء چهار رکعتی را به قصد قربت به‌جا می‌آورم.", tip: "نیت در دل." },
      { title: "تکبیرةالاحرام", description: "اللّهُ أَکْبَر — وارد نماز می‌شوید.", arabicText: "اللّهُ أَکْبَر", translit: "Allahu Akbar", translation: "خداوند بزرگ‌تر است" },
      { title: "رکعت اول", description: "حمد + سوره + رکوع + سجده.", tip: "سورهٔ کامل." },
      { title: "رکعت دوم + قنوت", description: "حمد + سوره + قنوت + رکوع + سجده + تشهد.", tip: "قنوت مستحب است." },
      { title: "رکعت سوم: حمد سری", description: "حمد تنها (سری) + رکوع + سجده." },
      { title: "رکعت چهارم + سلام", description: "حمد + رکوع + سجده + تشهد + سلام.", arabicText: "السَّلامُ عَلَیْکُمْ وَ رَحْمَةُ اللّهِ", translit: "Assalamu ʿalaykum wa rahmatullah", translation: "سلام و رحمت خداوند بر شما باد", tip: "نماز عشاء تمام شد. نمازهای شبانه (نافله) مستحب است." },
    ],
  },
];

async function main() {
  console.log("🕌 Adding complete prayer lessons…");
  for (const lesson of PRAYER_LESSONS) {
    const existing = await db.prayerLesson.findUnique({ where: { slug: lesson.slug } });
    if (existing) {
      // Update with new fields
      await db.prayerLesson.update({
        where: { id: existing.id },
        data: {
          title: lesson.title,
          description: lesson.description,
          category: lesson.category,
          prayerName: lesson.prayerName,
          rakatCount: lesson.rakatCount,
          timeOfDay: lesson.timeOfDay,
          order: lesson.order,
          iconName: lesson.iconName,
          imageUrl: lesson.imageUrl,
        },
      });
      // Remove old steps and re-create
      await db.prayerStep.deleteMany({ where: { lessonId: existing.id } });
      for (let i = 0; i < lesson.steps.length; i++) {
        const s = lesson.steps[i];
        await db.prayerStep.create({
          data: {
            lessonId: existing.id,
            order: i + 1,
            title: s.title,
            description: s.description,
            arabicText: (s as any).arabicText ?? null,
            translit: (s as any).translit ?? null,
            translation: (s as any).translation ?? null,
            tip: s.tip ?? null,
          },
        });
      }
      console.log(`✓ updated: ${lesson.slug}`);
    } else {
      const created = await db.prayerLesson.create({
        data: {
          slug: lesson.slug,
          title: lesson.title,
          description: lesson.description,
          category: lesson.category,
          prayerName: lesson.prayerName,
          rakatCount: lesson.rakatCount,
          timeOfDay: lesson.timeOfDay,
          order: lesson.order,
          iconName: lesson.iconName,
          imageUrl: lesson.imageUrl,
        },
      });
      for (let i = 0; i < lesson.steps.length; i++) {
        const s = lesson.steps[i];
        await db.prayerStep.create({
          data: {
            lessonId: created.id,
            order: i + 1,
            title: s.title,
            description: s.description,
            arabicText: (s as any).arabicText ?? null,
            translit: (s as any).translit ?? null,
            translation: (s as any).translation ?? null,
            tip: s.tip ?? null,
          },
        });
      }
      console.log(`✓ created: ${lesson.slug}`);
    }
  }
  console.log("✅ Prayer lessons complete!");
}

main().then(() => db.$disconnect()).catch((e) => { console.error(e); db.$disconnect(); process.exit(1); });
