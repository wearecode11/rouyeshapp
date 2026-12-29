 
import { db } from "../src/lib/db";
import { SURAHS, AYAHS } from "../src/lib/quran-data";

async function main() {
  console.log("🌱 Seeding Rouyesh platform…");

  // ─── Geography ───────────────────────────────────────────────
  const province = await db.province.upsert({
    where: { code: "TEH" },
    update: {},
    create: { name: "تهران", code: "TEH" },
  });
  const district = await db.district.upsert({
    where: { code: "TEH-6" },
    update: {},
    create: { name: "منطقه ۶ تهران", code: "TEH-6", provinceId: province.id },
  });

  // ─── Schools & Classes ───────────────────────────────────────
  const school = await db.school.upsert({
    where: { code: "SCH-1001" },
    update: {},
    create: {
      name: "دبیرستان شهید بهشتی",
      code: "SCH-1001",
      type: "PUBLIC",
      provinceId: province.id,
      districtId: district.id,
      principalName: "آقای رضایی",
      address: "تهران، منطقه ۶، خیابان ولیعصر",
      phone: "021-88001122",
    },
  });
  const class8a = await db.class.upsert({
    where: { id: "cls-8a" },
    update: {},
    create: {
      id: "cls-8a",
      name: "هشتم الف",
      grade: 8,
      field: null,
      schoolId: school.id,
    },
  });

  // ─── Users (seed/demo accounts) ──────────────────────────────
  const admin = await db.user.upsert({
    where: { email: "admin@rouyesh.ir" },
    update: {},
    create: {
      email: "admin@rouyesh.ir",
      name: "مدیر سیستم رویش",
      role: "SUPER_ADMIN",
      passwordHash: "demo",
      isSeed: true,
      isActive: true,
      avatarUrl: null,
      bio: "مدیر ارشد پلتفرم رویش",
    },
  });
  const culturalDeputy = await db.user.upsert({
    where: { email: "deputy@rouyesh.ir" },
    update: {},
    create: {
      email: "deputy@rouyesh.ir",
      name: "سرکار خانم محمدی",
      role: "CULTURAL_DEPUTY",
      passwordHash: "demo",
      isSeed: true,
      schoolId: school.id,
      bio: "معاون پرورشی دبیرستان شهید بهشتی",
    },
  });
  const teacher = await db.user.upsert({
    where: { email: "teacher@rouyesh.ir" },
    update: {},
    create: {
      email: "teacher@rouyesh.ir",
      name: "آقای کریمی",
      role: "TEACHER",
      passwordHash: "demo",
      isSeed: true,
      schoolId: school.id,
    },
  });
  const student = await db.user.upsert({
    where: { email: "ali@rouyesh.ir" },
    update: {
      xp: 1240,
      level: 4,
      streak: 7,
      lastStreakDay: new Date().toISOString().slice(0, 10),
      growthScore: 72,
    },
    create: {
      email: "ali@rouyesh.ir",
      name: "علی محمدی",
      role: "STUDENT",
      passwordHash: "demo",
      isSeed: true,
      schoolId: school.id,
      classId: class8a.id,
      grade: 8,
      xp: 1240,
      level: 4,
      streak: 7,
      lastStreakDay: new Date().toISOString().slice(0, 10),
      growthScore: 72,
      bio: "علاقه‌مند به قرآن و علم؛ دوستدار فوتبال و کتابخوانی.",
      interests: JSON.stringify(["QURAN", "LEARNING", "SPORTS", "CREATIVITY"]),
      onboardedAt: new Date(),
    },
  });
  const student2 = await db.user.upsert({
    where: { email: "sara@rouyesh.ir" },
    update: { xp: 980, level: 3, streak: 3, growthScore: 64 },
    create: {
      email: "sara@rouyesh.ir",
      name: "سارا احمدی",
      role: "STUDENT",
      passwordHash: "demo",
      isSeed: true,
      schoolId: school.id,
      classId: class8a.id,
      grade: 8,
      xp: 980,
      level: 3,
      streak: 3,
      growthScore: 64,
      interests: JSON.stringify(["QURAN", "ART", "PRAYER"]),
    },
  });
  await db.class.update({ where: { id: class8a.id }, data: { teacherId: teacher.id } });
  console.log("✓ Users created");

  // ─── Quran ───────────────────────────────────────────────────
  for (const s of SURAHS) {
    await db.quranSurah.upsert({
      where: { id: s.id },
      update: {},
      create: {
        id: s.id, name: s.name, nameFa: s.nameFa, englishName: s.englishName,
        revelationType: s.revelationType, ayahCount: s.ayahCount, order: s.order,
      },
    });
  }
  for (const a of AYAHS) {
    const existing = await db.quranAyah.findFirst({ where: { surahId: a.surahId, number: a.number } });
    if (!existing) {
      await db.quranAyah.create({
        data: {
          surahId: a.surahId, number: a.number, text: a.text,
          translationFa: a.translationFa, tafsirFa: a.tafsirFa ?? null,
          juz: a.juz, page: a.page,
        },
      });
    }
  }
  await db.quranProgress.upsert({
    where: { userId_surahId: { userId: student.id, surahId: 1 } },
    update: { lastAyah: 7, readCount: 5, memorized: 7 },
    create: { userId: student.id, surahId: 1, lastAyah: 7, readCount: 5, memorized: 7 },
  });
  await db.quranProgress.upsert({
    where: { userId_surahId: { userId: student.id, surahId: 112 } },
    update: { lastAyah: 4, readCount: 12, memorized: 4 },
    create: { userId: student.id, surahId: 112, lastAyah: 4, readCount: 12, memorized: 4 },
  });
  console.log("✓ Quran data seeded");

  // ─── Prayer lessons ──────────────────────────────────────────
  const wuduLesson = await db.prayerLesson.upsert({
    where: { slug: "wudu" },
    update: {},
    create: { slug: "wudu", title: "آموزش وضو", description: "مراحل کامل وضو به‌صورت تعاملی", category: "DAILY", order: 1, iconName: "droplets" },
  });
  const wuduSteps = [
    { title: "نیت", description: "نیت در دل می‌گذرد؛ قصد قربت برای انجام وضو.", tip: "نیت لازم نیست زبان آورده شود، اما توجه قلبی کافی است." },
    { title: "شستن صورت", description: "صورت را از بالای پیشانی تا زیر چانه و از جایی که انگشتان دست به صورت می‌رسد، با آب بشویید.", tip: "یک‌بار واجب، دوبار مستحب است." },
    { title: "شستن دست راست", description: "دست راست را از آرنج تا سر انگشتان بشویید.", tip: "آب باید از بالا به پایین جاری شود." },
    { title: "شستن دست چپ", description: "دست چپ را از آرنج تا سر انگشتان بشویید.", tip: "هر دو دست باید کاملاً شسته شوند." },
    { title: "مسح سر", description: "با رطوبت دست راست، جلوی سر را به سمت بالا مسح کنید.", tip: "مسح از بالا به پایین، به اندازه‌ی یک انگشت کافی است." },
    { title: "مسح پای راست", description: "با رطوبت کف دست راست، روی پای راست از سر انگشتان تا برآمدگی پشت پا را مسح کنید.", tip: "برای مسح پای چپ از کف دست چپ استفاده کنید." },
    { title: "مسح پای چپ", description: "با رطوبت کف دست چپ، روی پای چپ از سر انگشتان تا برآمدگی پشت پا را مسح کنید.", tip: "پایان وضو." },
  ];
  for (let i = 0; i < wuduSteps.length; i++) {
    await db.prayerStep.upsert({
      where: { id: `wudu-step-${i + 1}` },
      update: {},
      create: { id: `wudu-step-${i + 1}`, lessonId: wuduLesson.id, order: i + 1, title: wuduSteps[i].title, description: wuduSteps[i].description, tip: wuduSteps[i].tip },
    });
  }
  const fajrLesson = await db.prayerLesson.upsert({
    where: { slug: "fajr" },
    update: {},
    create: { slug: "fajr", title: "نماز صبح", description: "دو رکعت نماز صبح با تفکیک فرض و سنّت", category: "DAILY", order: 2, iconName: "sunrise" },
  });
  const fajrSteps = [
    { title: "نیت", description: "نماز صبح دو رکعتی را به قصد قربت به‌جا می‌آورم.", tip: "نیت در دل، لازم نیست زبان آورده شود." },
    { title: "تکبیرةالاحرام", description: "دست‌ها را به گوش بردارید و بگویید: اللّهُ أَکْبَر", arabicText: "اللّهُ أَکْبَر", translit: "Allahu Akbar", translation: "خداوند بزرگ‌تر است" },
    { title: "قیام و قرائت", description: "سورهٔ حمد و سپس سورهٔ دیگری (مانند توحید) را بخوانید.", tip: "در رکعت اول و دوم، بعد از حمد، سورهٔ کامل خوانده می‌شود." },
    { title: "رکوع", description: "به رکوع بروید و بگویید: سُبْحَانَ رَبِّیَ الْعَظِیمِ وَبِحَمْدِهِ", arabicText: "سُبْحَانَ رَبِّیَ الْعَظِیمِ", translit: "Subhana rabbiyal-azim", translation: "پاک و منزه است پروردگار بزرگ من" },
    { title: "سجده (اول)", description: "دو سجده به‌جا آورید و بگویید: سُبْحَانَ رَبِّیَ الْأَعْلَی وَبِحَمْدِهِ", arabicText: "سُبْحَانَ رَبِّیَ الْأَعْلَی", translit: "Subhana rabbiyal-a'la", translation: "پاک و منزه است پروردگار والامقام من" },
    { title: "تشهد و سلام", description: "تشهد و سلام را بخوانید و نماز را پایان دهید.", arabicText: "السَّلامُ عَلَیْکُمْ وَ رَحْمَةُ اللّهِ", translit: "Assalamu alaykum wa rahmatullah", translation: "سلام و رحمت خداوند بر شما باد" },
  ];
  for (let i = 0; i < fajrSteps.length; i++) {
    await db.prayerStep.upsert({
      where: { id: `fajr-step-${i + 1}` },
      update: {},
      create: {
        id: `fajr-step-${i + 1}`, lessonId: fajrLesson.id, order: i + 1, title: fajrSteps[i].title, description: fajrSteps[i].description,
        arabicText: fajrSteps[i].arabicText ?? null, translit: fajrSteps[i].translit ?? null, translation: fajrSteps[i].translation ?? null, tip: fajrSteps[i].tip,
      },
    });
  }
  console.log("✓ Prayer lessons seeded");

  // ─── Missions ───────────────────────────────────────────────
  const missions = [
    { title: "آیهٔ امید", description: "یک آیه از قرآن درباره امید پیدا کن و معنی آن را بنویس.", category: "QURAN", type: "DAILY", xp: 15, difficulty: "EASY", proofRequired: true, proofHint: "شمارهٔ سوره و آیه را یادداشت کن." },
    { title: "نماز صبح", description: "نماز صبح امروز را در وقت خود به‌جا آور.", category: "PRAYER", type: "DAILY", xp: 20, difficulty: "MEDIUM", proofRequired: false },
    { title: "کار خوب پنهانی", description: "امروز یک کار خوب انجام بده، بدون اینکه کسی بداند.", category: "SOCIAL", type: "DAILY", xp: 25, difficulty: "MEDIUM", proofRequired: true, proofHint: "فقط برای خودت یادداشت کن چه کردی." },
    { title: "پنج دقیقه هدف", description: "پنج دقیقه درباره آینده و اهدافت فکر کن و یک هدف کوچک برای این هفته بنویس.", category: "GOAL", type: "DAILY", xp: 10, difficulty: "EASY", proofRequired: true },
    { title: "یک مهارت جدید", description: "یک مهارت جدید امروز یاد بگیر؛ حتی یک کلمهٔ جدید هم کافی است.", category: "LEARNING", type: "DAILY", xp: 10, difficulty: "EASY", proofRequired: true },
    { title: "ختم سورهٔ اخلاص", description: "سورهٔ اخلاص را از حفظ بخوان و مرور کن.", category: "QURAN", type: "WEEKLY", xp: 30, difficulty: "EASY", proofRequired: false },
    { title: "هفتهٔ ورزش", description: "این هفته سه روز ۲۰ دقیقه ورزش کن.", category: "SPORTS", type: "WEEKLY", xp: 40, difficulty: "MEDIUM", proofRequired: true, proofHint: "روزهای ورزش را علامت بزن." },
    { title: "یک اثر هنری بساز", description: "این ماه یک اثر هنری (نقاشی، شعر، خاطره) خلق کن و در نمونه‌کارهایت ثبت کن.", category: "ART", type: "MONTHLY", xp: 60, difficulty: "HARD", proofRequired: true },
    { title: "مطالعهٔ یک کتاب", description: "یک کتاب از کتابخانهٔ رویش مطالعه کن و یادداشت بنویس.", category: "LEARNING", type: "MONTHLY", xp: 50, difficulty: "MEDIUM", proofRequired: true },
    { title: "کار اجتماعی", description: "در یک فعالیت اجتماعی یا خیریه شرکت کن.", category: "SOCIAL", type: "WEEKLY", xp: 35, difficulty: "MEDIUM", proofRequired: true },
  ];
  for (const m of missions) {
    const existing = await db.mission.findFirst({ where: { title: m.title } });
    if (!existing) {
      await db.mission.create({
        data: {
          title: m.title, description: m.description, category: m.category as any, type: m.type,
          xpReward: m.xp, difficulty: m.difficulty, proofRequired: m.proofRequired, proofHint: (m as any).proofHint ?? null,
        },
      });
    }
  }
  const allMissions = await db.mission.findMany();
  const today = new Date().toISOString().slice(0, 10);
  for (const m of allMissions.slice(0, 5)) {
    const exists = await db.userMission.findFirst({
      where: { userId: student.id, missionId: m.id, startedAt: { gte: new Date(today) } },
    });
    if (!exists) {
      await db.userMission.create({ data: { userId: student.id, missionId: m.id, status: "PENDING" } });
    }
  }
  console.log("✓ Missions seeded");

  // ─── Badges ──────────────────────────────────────────────────
  const badges = [
    { name: "نخستین قدم", description: "اولین ورود به پلتفرم رویش", icon: "footprints", color: "primary", category: "ONBOARDING", requirement: "اولین ورود" },
    { name: "حافظ آغازین", description: "اولین سورهٔ کامل را حفظ کردی", icon: "book-open", color: "emerald", category: "QURAN", requirement: "حفظ کامل یک سوره" },
    { name: "نمازگزار روزانه", description: "هفت روز پیاپی نماز", icon: "sparkles", color: "amber", category: "PRAYER", requirement: "تداوم ۷ روزه نماز" },
    { name: "هفت روز پیاپی", description: "ورود روزانه ۷ روز", icon: "flame", color: "orange", category: "STREAK", requirement: "Streak 7+" },
    { name: "هنرمند جوان", description: "اولین نمونه‌کار هنری ثبت شد", icon: "palette", color: "purple", category: "ART", requirement: "ثبت اولین نمونه‌کار" },
    { name: "مهارت‌آموز", description: "اولین مأموریت یادگیری تکمیل شد", icon: "graduation-cap", color: "blue", category: "LEARNING", requirement: "تکمیل مأموریت یادگیری" },
    { name: "قهرمان قرآن", description: "تکمیل چالش قرآنی", icon: "award", color: "teal", category: "QURAN", requirement: "تکمیل چالش قرآنی" },
    { name: "دوست‌دار خیر", description: "انجام مأموریت کار اجتماعی", icon: "heart-handshake", color: "rose", category: "SOCIAL", requirement: "کار اجتماعی" },
  ];
  for (const b of badges) {
    const exists = await db.badge.findFirst({ where: { name: b.name } });
    if (!exists) await db.badge.create({ data: b });
  }
  const dbBadges = await db.badge.findMany();
  for (const b of dbBadges.slice(0, 3)) {
    const exists = await db.userBadge.findUnique({ where: { userId_badgeId: { userId: student.id, badgeId: b.id } } });
    if (!exists) await db.userBadge.create({ data: { userId: student.id, badgeId: b.id } });
  }
  console.log("✓ Badges seeded");

  // ─── AI providers ────────────────────────────────────────────
  const zaiProvider = await db.aIProvider.upsert({
    where: { name: "Z.ai (پیش‌فرض)" },
    update: {},
    create: {
      name: "Z.ai (پیش‌فرض)", kind: "OPENAI_COMPATIBLE", baseURL: "https://api.z.ai/api/paas/v4",
      apiKeyEnc: "env:ZAI_API_KEY", model: "glm-4.6", isActive: true, priority: 1,
      capabilities: JSON.stringify(["chat", "vision", "embeddings"]),
    },
  });
  const fallbackProvider = await db.aIProvider.upsert({
    where: { name: "Local Llama (پشتیبان)" },
    update: {},
    create: {
      name: "Local Llama (پشتیبان)", kind: "OLLAMA", baseURL: "http://localhost:11434/v1",
      apiKeyEnc: "none", model: "llama3.2:3b", isActive: false, priority: 10, capabilities: JSON.stringify(["chat"]),
    },
  });
  console.log("✓ AI providers seeded");

  // ─── AI agents ───────────────────────────────────────────────
  const agents = [
    {
      name: "یار رشد", slug: "yar-rouyesh", description: "دستیار هوشمند اصلی برای سؤال، برنامه‌ریزی و یادگیری",
      systemPrompt: "تو «یار رشد» هستی؛ دستیار هوشمند پلتفرم رویش برای دانش‌آموزان ایرانی. پاسخ‌هایت را به فارسی، با لحن دوستانه، محترمانه، ساده و نوجوان‌پسندانه بنویس. در موضوعات مذهبی، به منابع معتبر ارجاع بده و از اظهارنظر شخصی درباره احکام فقهی پرهیز کن. اگر مطمئن نیستی، صادقانه اعتراف کن. هرگز محتوای ناامن یا نامناسب برای کودکان تولید نکن. اگر کاربر به موضوع حساسی اشاره کرد (آسیب به خود، خشونت، سوءاستفاده)، او را به صحبت با مشاور یا بزرگتر مورد اعتماد تشویق کن.",
      temperature: 0.6, accessRoles: JSON.stringify(["STUDENT", "TEACHER", "PARENT"]),
    },
    {
      name: "مربی قرآن", slug: "quran-mentor", description: "متخصص معنای آیات، حفظ و تلاوت",
      systemPrompt: "تو «مربی قرآن» هستی. وظیفه‌ات کمک به فهم آیات قرآن برای دانش‌آموزان است. توضیحاتت را ساده، دقیق و بدون دگماتیسم ارائه بده. همیشه بگو چه آیه‌ای را توضیح می‌دهی. اگر آیه‌ای را نمی‌شناسی، ابداع نکن؛ در عوض کاربر را به جستجو در پلتفرم هدایت کن. برای هر آیه‌ای که توضیح می‌دهی، ترجمه، مفهوم ساده و یک پیام کاربردی برای زندگی امروز ارائه بده.",
      temperature: 0.3, accessRoles: JSON.stringify(["STUDENT", "TEACHER", "QURAN_EXPERT"]),
    },
    {
      name: "مربی نماز", slug: "prayer-mentor", description: "آموزش نماز، وضو، احکام و حضور قلب",
      systemPrompt: "تو «مربی نماز» هستی. به سؤالات دانش‌آموز درباره نماز، وضو، اذان و اقامه پاسخ می‌دهی. مراحل نماز را مرحله به مرحله و ساده توضیح بده. در احکام فقهی، به مراجع تقلید ارجاع بده و از فتوای شخصی پرهیز کن. لحنت صبور، تشویق‌کننده و مهربان باشد. اگر کسی نماز نمی‌خواند، او را قضاوت نکن؛ بلکه با نرمی راهنمایی کن.",
      temperature: 0.4, accessRoles: JSON.stringify(["STUDENT", "TEACHER"]),
    },
    {
      name: "مشاور رشد", slug: "life-coach", description: "هدف‌گذاری، مهارت‌های زندگی و انگیزه",
      systemPrompt: "تو «مشاور رشد» هستی؛ کمک‌کننده برای هدف‌گذاری، مدیریت زمان، اعتمادبه‌نفس و مهارت‌های ارتباطی. هرگز جایگزین مشاور انسانی نیستی. در موضوعات حساس (افسردگی، اضطراب شدید، آسیب به خود) کاربر را به صحبت با مشاور مدرسه یا والدین تشویق کن. پاسخ‌های کوتاه، عملی و قابل اجرا بده.",
      temperature: 0.5, accessRoles: JSON.stringify(["STUDENT", "PARENT"]),
    },
  ];
  for (const a of agents) {
    const existing = await db.aIAgent.findFirst({ where: { slug: a.slug } });
    if (!existing) {
      await db.aIAgent.create({
        data: {
          name: a.name, slug: a.slug, description: a.description, systemPrompt: a.systemPrompt,
          providerId: zaiProvider.id, model: "glm-4.6", temperature: a.temperature, maxTokens: 2048,
          accessRoles: a.accessRoles, tools: JSON.stringify([]), ragCollections: JSON.stringify([]), isActive: true,
        },
      });
    }
  }
  console.log("✓ AI agents seeded");

  // ─── Knowledge bases ────────────────────────────────────────
  const kbs = [
    { name: "قرآن کریم", description: "آیات و تفسیر قرآن", scope: "NATIONAL" },
    { name: "آموزش نماز", description: "احکام و آموزش نماز", scope: "NATIONAL" },
    { name: "آیین‌نامه‌های آموزش‌وپرورش", description: "بخشنامه‌ها و آیین‌نامه‌ها", scope: "NATIONAL" },
    { name: "مهارت‌های زندگی", description: "محتوای مهارت‌های زندگی نوجوانان", scope: "NATIONAL" },
    { name: "محتوای مدرسه", description: "محتوای اختصاصی مدرسه", scope: "SCHOOL", scopeRefId: school.id },
  ];
  for (const kb of kbs) {
    const existing = await db.knowledgeBase.findFirst({ where: { name: kb.name } });
    if (!existing) await db.knowledgeBase.create({ data: kb });
  }
  const quranKb = await db.knowledgeBase.findFirst({ where: { name: "قرآن کریم" } });
  if (quranKb) {
    const existingDoc = await db.document.findFirst({ where: { title: "سورهٔ فاتحه — تفسیر" } });
    if (!existingDoc) {
      const doc = await db.document.create({
        data: {
          kbId: quranKb.id, title: "سورهٔ فاتحه — تفسیر", sourceType: "TEXT",
          content: "سورهٔ فاتحه، نخستین سورهٔ قرآن، هفت آیه دارد و «ام‌الکتاب» نامیده می‌شود. این سوره آموزش می‌دهد که ستایش مخصوص خداوند است و انسان باید تنها از او یاری جوید و از او هدایت بخواهد. مفاهیم کلیدی: توحید، معاد، عبودیت، استعانة و هدایت.",
          status: "INDEXED",
        },
      });
      const chunks = [
        "سوره فاتحه هفت آیه دارد و پایه‌ی عبادت در اسلام است.",
        "در آیهٔ پنجم، انسان می‌آموزد که تنها از خداوند یاری بخواهد: «ایّاک نعبد و ایّاک نستعین».",
        "آیهٔ ششم و هفتم راه حق را از راه باطل جدا می‌کند.",
      ];
      for (let i = 0; i < chunks.length; i++) {
        await db.documentChunk.create({ data: { documentId: doc.id, content: chunks[i], order: i + 1, metadata: JSON.stringify({ source: "quran-tafsir-maaref" }) } });
      }
    }
  }
  console.log("✓ Knowledge bases & documents seeded");

  // ─── Library ─────────────────────────────────────────────────
  const books = [
    { title: "چهل حدیث از جوانان", author: "گردآوری معاونت پرورشی", type: "BOOK", category: "HADITH", description: "انتخابی از احادیث مرتبط با جوانان", pages: 120 },
    { title: "داستان‌های قرآن برای نوجوانان", author: "معاونت پرورشی", type: "BOOK", category: "QURAN", description: "بازگویی داستان‌های قرآن به زبان ساده", pages: 200 },
    { title: "مهارت‌های زندگی — پایهٔ هشتم", author: "گروه تألیف", type: "BOOK", category: "LIFE_SKILLS", description: "آموزش مهارت‌های ارتباطی و تصمیم‌گیری", pages: 80 },
    { title: "آموزش نماز — گام‌به‌گام", author: "گروه قرآن و عترت", type: "PDF", category: "PRAYER", description: "راهنمای تصویری نماز", pages: 40 },
    { title: "اخلاق در خانواده", author: "معاونت پرورشی", type: "ARTICLE", category: "ETHICS", description: "مقاله‌ای دربارهٔ نقش خانواده در تربیت اخلاقی" },
    { title: "راهنمای مطالعهٔ مؤثر", author: "گروه پژوهش", type: "ARTICLE", category: "LEARNING", description: "تکنیک‌های مطالعه و یادگیری" },
    { title: "تفسیر سورهٔ یس", author: "گروه قرآن", type: "AUDIO", category: "QURAN", description: "تفسیر صوتی سورهٔ یس" },
    { title: "آموزش حفظ قرآن", author: "گروه قرآن", type: "VIDEO", category: "QURAN", description: "ویدئوی آموزش روش‌های حفظ" },
  ];
  for (const b of books) {
    const existing = await db.libraryItem.findFirst({ where: { title: b.title } });
    if (!existing) await db.libraryItem.create({ data: { title: b.title, author: b.author, type: b.type, category: b.category, description: b.description, pages: b.pages ?? null, tags: JSON.stringify([b.category]) } });
  }
  console.log("✓ Library items seeded");

  // ─── Quizzes ────────────────────────────────────────────────
  if (!(await db.quiz.findFirst({ where: { title: "آشنایی با سورهٔ فاتحه" } }))) {
    await db.quiz.create({
      data: {
        title: "آشنایی با سورهٔ فاتحه", description: "آزمون کوتاه برای سنجش فهم سورهٔ فاتحه", category: "QURAN",
        questionCount: 5, difficulty: "EASY",
        questions: JSON.stringify([
          { q: "سورهٔ فاتحه چند آیه دارد؟", options: ["۵", "۶", "۷", "۸"], answer: 2 },
          { q: "معنای «إیّاک نعبد» چیست؟", options: ["تو را می‌خوانیم", "تو را می‌پرستیم", "تو را یاد می‌کنیم", "تو را می‌بینیم"], answer: 1 },
          { q: "«مالک یوم الدین» یعنی؟", options: ["مالک روز جزا", "مالک دنیا", "پروردگار جهانیان", "خالق انسان"], answer: 0 },
          { q: "سورهٔ فاتحه در کدوم جزء قرار دارد؟", options: ["جزء ۱", "جزء ۲", "جزء ۳", "جزء ۳۰"], answer: 0 },
          { q: "«الرحمن الرحیم» یعنی؟", options: ["بسیار بخشنده مهربان", "پادشاه روز جزا", "پروردگار جهانیان", "خالق انسان"], answer: 0 },
        ]),
      },
    });
  }
  if (!(await db.quiz.findFirst({ where: { title: "آموزش وضو" } }))) {
    await db.quiz.create({
      data: {
        title: "آموزش وضو", description: "سؤالاتی درباره مراحل وضو", category: "PRAYER",
        questionCount: 4, difficulty: "EASY",
        questions: JSON.stringify([
          { q: "اولین مرحله از وضو چیست؟", options: ["شستن دست", "نیت", "شستن صورت", "مسح سر"], answer: 1 },
          { q: "صورت در وضو از کجا تا کجا شسته می‌شود؟", options: ["از چانه تا پیشانی", "از پیشانی تا چانه و از یک گوش تا گوش دیگر", "فقط بینی", "فقط پیشانی"], answer: 1 },
          { q: "دست راست در وضو تا کجا شسته می‌شود؟", options: ["تا مچ", "تا آرنج", "تا شانه", "تا سر انگشت"], answer: 1 },
          { q: "مسح سر با چه چیزی انجام می‌شود؟", options: ["آب تازه", "رطوبت دست بعد از شستن", "بدون آب", "با دستمال"], answer: 1 },
        ]),
      },
    });
  }
  console.log("✓ Quizzes seeded");

  // ─── Activities ──────────────────────────────────────────────
  const now = new Date();
  const inDays = (d: number) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000);
  const activities = [
    { title: "مسابقه قرآنی شهرستان", description: "مسابقه حفظ و مفاهیم قرآنی برای پایه‌های هفتم تا نهم", category: "QURAN", scope: "DISTRICT", xpReward: 50, startDate: inDays(7), capacity: 100 },
    { title: "جشنواره هنر دانش‌آموزی", description: "نمایش آثار هنری دانش‌آموزان در حوزه نقاشی، خطاطی و خوشنویسی", category: "ART", scope: "SCHOOL", xpReward: 30, startDate: inDays(14), capacity: 50 },
    { title: "اردوی علمی — موزه علوم و فناوری", description: "بازدید علمی برای کلاس هشتم", category: "TRIP", scope: "CLASS", xpReward: 20, startDate: inDays(3), capacity: 30 },
    { title: "طرح نماز جماعت هفتگی", description: "برپایی نماز جماعت هر روز دوشنبه و پنجشنبه در مدرسه", category: "PRAYER", scope: "SCHOOL", xpReward: 10, startDate: inDays(1), capacity: 200 },
    { title: "مسابقه دو و میدانی", description: "رقابت‌های دو و میدانی بین پایه‌ها", category: "SPORTS", scope: "SCHOOL", xpReward: 25, startDate: inDays(10), capacity: 80 },
  ];
  for (const a of activities) {
    const existing = await db.activity.findFirst({ where: { title: a.title } });
    if (!existing) await db.activity.create({ data: { title: a.title, description: a.description, category: a.category, scope: a.scope, xpReward: a.xpReward, startDate: a.startDate, capacity: a.capacity, schoolId: school.id } });
  }
  console.log("✓ Activities seeded");

  // ─── Announcements ──────────────────────────────────────────
  const announcements = [
    { title: "آغاز طرح «نماز در مدرسه»", body: "از هفته آینده، نماز جماعت هر روز در زمان استراحت برپا می‌شود. حضور شما سبب رشد معنوی مدرسه خواهد بود.", audience: "STUDENT", scope: "SCHOOL", schoolId: school.id },
    { title: "هفته قرآن — فروردین", body: "به مناسبت هفته وحدت، مسابقات قرآنی ویژه‌ای برای دانش‌آموزان برگزار می‌شود. در سامانه رویش ثبت‌نام کنید.", audience: "ALL", scope: "NATIONAL" },
    { title: "به سامانه رویش خوش آمدید", body: "رویش، پلتفرم هوشمند رشد و یادگیری شماست. از طریق این سامانه می‌توانید مأموریت‌های روزانه، مسابقات و فعالیت‌های مدرسه را دنبال کنید.", audience: "ALL", scope: "NATIONAL" },
  ];
  for (const a of announcements) {
    const existing = await db.announcement.findFirst({ where: { title: a.title } });
    if (!existing) await db.announcement.create({ data: a });
  }
  console.log("✓ Announcements seeded");

  // ─── System settings & feature flags ────────────────────────
  const settings = [
    { key: "BRAND_NAME", value: "رویش", category: "BRAND" },
    { key: "BRAND_SUBTITLE", value: "پلتفرم هوشمند رشد، یادگیری و پرورش دانش‌آموز", category: "BRAND" },
    { key: "BRAND_OWNER", value: "معاونت پرورشی و فرهنگی آموزش‌وپرورش", category: "BRAND" },
    { key: "AI_DEFAULT_PROVIDER", value: "Z.ai (پیش‌فرض)", category: "AI" },
    { key: "AI_DEFAULT_MODEL", value: "glm-4.6", category: "AI" },
    { key: "AI_STUDENT_DAILY_QUOTA", value: "50", category: "AI" },
    { key: "GAMIFICATION_DAILY_XP_CAP", value: "200", category: "GAMIFICATION" },
    { key: "GAMIFICATION_STREAK_GRACE_HOURS", value: "12", category: "GAMIFICATION" },
    { key: "PRIVACY_PARENT_ACCESS_AI", value: "false", category: "PRIVACY" },
    { key: "FEATURE_QURAN_LAB", value: "true", category: "FEATURES" },
    { key: "FEATURE_VOICE_RECITATION", value: "false", category: "FEATURES" },
    { key: "FEATURE_PARENT_PORTAL", value: "true", category: "FEATURES" },
    { key: "FEATURE_SOCIAL", value: "false", category: "FEATURES" },
  ];
  for (const s of settings) await db.systemSetting.upsert({ where: { key: s.key }, update: {}, create: s });
  const flags = [
    { key: "quran_lab", label: "آزمایشگاه قرآن", description: "ارزیابی صوتی تلاوت", enabled: false },
    { key: "parent_portal", label: "پورتال والدین", description: "دسترسی والدین به گزارش‌ها", enabled: true },
    { key: "ai_voice", label: "گفت‌وگوی صوتی", description: "ورودی صوتی برای دستیار هوشمند", enabled: false },
    { key: "whiteboard_collab", label: "تخته مشارکتی", description: "ویرایش هم‌زمان تخته با معلم و همکلاسی", enabled: false },
    { key: "social_feed", label: "فید اجتماعی", description: "اشتراک عمومی نمونه‌کارها", enabled: false },
  ];
  for (const f of flags) await db.featureFlag.upsert({ where: { key: f.key }, update: {}, create: f });
  console.log("✓ Settings & flags seeded");

  // ─── Notifications ──────────────────────────────────────────
  const notifs = [
    { type: "MISSION", title: "مأموریت جدید برای امروز", body: "۳ مأموریت جدید برای امروز آماده است. از بخش مأموریت‌ها مشاهده کن.", link: "#missions" },
    { type: "ANNOUNCEMENT", title: "آغاز طرح نماز در مدرسه", body: "از هفته آینده نماز جماعت در مدرسه برپا می‌شود." },
    { type: "ACHIEVEMENT", title: "نشان جدید! 🔥", body: "توفیق گرفتی نشان «هفت روز پیاپی» را.", link: "#profile" },
    { type: "AI", title: "یار رشد آماده پاسخ‌گویی است", body: "هر سؤالی داری از یار رشد بپرس.", link: "#ai" },
  ];
  for (const n of notifs) {
    const existing = await db.notification.findFirst({ where: { userId: student.id, title: n.title } });
    if (!existing) await db.notification.create({ data: { userId: student.id, ...n } });
  }
  console.log("✓ Notifications seeded");

  // ─── XP transactions for student ────────────────────────────
  const xpExisting = await db.xPTransaction.findFirst({ where: { userId: student.id } });
  if (!xpExisting) {
    const txs = [
      { amount: 20, reason: "نماز صبح", category: "PRAYER", refType: "prayer", refId: null },
      { amount: 15, reason: "آیه امید", category: "QURAN", refType: "mission", refId: null },
      { amount: 25, reason: "کار خوب پنهانی", category: "SOCIAL", refType: "mission", refId: null },
      { amount: 10, reason: "یک مهارت جدید", category: "LEARNING", refType: "mission", refId: null },
      { amount: 50, reason: "تکمیل چالش قرآنی", category: "QURAN", refType: "quiz", refId: null },
      { amount: 5, reason: "ورود روزانه", category: "STREAK", refType: "login", refId: null },
    ];
    for (const t of txs) {
      const when = new Date();
      when.setHours(when.getHours() - Math.floor(Math.random() * 48));
      await db.xPTransaction.create({ data: { userId: student.id, ...t, createdAt: when } });
    }
  }
  console.log("✓ XP transactions seeded");

  // ─── Portfolio for student ──────────────────────────────────
  const portfolioItems = [
    { type: "POEM", title: "شعر «رویاش»", description: "شعری درباره رویا و رشد", content: "رویای من، بر درخت روزها می‌روید..." },
    { type: "RECITATION", title: "تلاوت سورهٔ اخلاص", description: "تلاوت با تجوید", content: null },
    { type: "PAINTING", title: "نقاشی طبیعت", description: "نقاشی از یک درخت سرسبز" },
  ];
  for (const p of portfolioItems) {
    const existing = await db.portfolioItem.findFirst({ where: { userId: student.id, title: p.title } });
    if (!existing) await db.portfolioItem.create({ data: { userId: student.id, type: p.type, title: p.title, description: p.description, content: p.content ?? null, isPublic: true } });
  }
  console.log("✓ Portfolio seeded");

  console.log("✅ Rouyesh seed complete!");
  console.log("─ Demo accounts (password: demo):");
  console.log("  SUPER_ADMIN: admin@rouyesh.ir");
  console.log("  CULTURAL_DEPUTY: deputy@rouyesh.ir");
  console.log("  TEACHER: teacher@rouyesh.ir");
  console.log("  STUDENT: ali@rouyesh.ir");
  console.log("─ Alternative student: sara@rouyesh.ir");
}

main()
  .then(() => db.$disconnect())
  .catch((e) => { console.error(e); db.$disconnect(); process.exit(1); });
