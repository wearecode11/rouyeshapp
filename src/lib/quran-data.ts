/**
 * Curated Quran dataset (subset) for demo & production seed.
 * Sources: Tanzil-style text (Uthmani minimal) + Makarem/Elahi Qomshei-style Persian translation (paraphrased for demo).
 * In production, this would be loaded from an authoritative source with verified text + translation.
 */
export type SurahSeed = {
  id: number;
  name: string;
  nameFa: string;
  englishName: string;
  revelationType: "MECCAN" | "MEDINAN";
  ayahCount: number;
  order: number;
};

export type AyahSeed = {
  surahId: number;
  number: number;
  text: string;
  translationFa: string;
  tafsirFa?: string;
  juz: number;
  page: number;
};

export const SURAHS: SurahSeed[] = [
  { id: 1, name: "الفاتحة", nameFa: "الفاتحه", englishName: "Al-Fatihah", revelationType: "MECCAN", ayahCount: 7, order: 5 },
  { id: 2, name: "البقرة", nameFa: "البقره", englishName: "Al-Baqarah", revelationType: "MEDINAN", ayahCount: 286, order: 87 },
  { id: 18, name: "الكهف", nameFa: "کهف", englishName: "Al-Kahf", revelationType: "MECCAN", ayahCount: 110, order: 69 },
  { id: 36, name: "يس", nameFa: "يس", englishName: "Ya-Sin", revelationType: "MECCAN", ayahCount: 83, order: 41 },
  { id: 55, name: "الرحمن", nameFa: "الرحمن", englishName: "Ar-Rahman", revelationType: "MEDINAN", ayahCount: 78, order: 97 },
  { id: 56, name: "الواقعة", nameFa: "واقعه", englishName: "Al-Waqi'ah", revelationType: "MECCAN", ayahCount: 96, order: 46 },
  { id: 67, name: "الملك", nameFa: "ملک", englishName: "Al-Mulk", revelationType: "MECCAN", ayahCount: 30, order: 77 },
  { id: 78, name: "النبأ", nameFa: "نبأ", englishName: "An-Naba", revelationType: "MECCAN", ayahCount: 40, order: 80 },
  { id: 93, name: "الضحى", nameFa: "ضحی", englishName: "Ad-Duha", revelationType: "MECCAN", ayahCount: 11, order: 11 },
  { id: 94, name: "الشرح", nameFa: "شرح", englishName: "Ash-Sharh", revelationType: "MECCAN", ayahCount: 8, order: 12 },
  { id: 97, name: "القدر", nameFa: "قدر", englishName: "Al-Qadr", revelationType: "MECCAN", ayahCount: 5, order: 25 },
  { id: 99, name: "الزلزلة", nameFa: "زلزله", englishName: "Az-Zalzalah", revelationType: "MEDINAN", ayahCount: 8, order: 93 },
  { id: 103, name: "العصر", nameFa: "عصر", englishName: "Al-Asr", revelationType: "MECCAN", ayahCount: 3, order: 13 },
  { id: 108, name: "الكوثر", nameFa: "کوثر", englishName: "Al-Kawthar", revelationType: "MECCAN", ayahCount: 3, order: 15 },
  { id: 109, name: "الكافرون", nameFa: "کافرون", englishName: "Al-Kafirun", revelationType: "MECCAN", ayahCount: 6, order: 18 },
  { id: 112, name: "الاخلاص", nameFa: "اخلاص", englishName: "Al-Ikhlas", revelationType: "MECCAN", ayahCount: 4, order: 22 },
  { id: 113, name: "الفلق", nameFa: "فلق", englishName: "Al-Falaq", revelationType: "MECCAN", ayahCount: 5, order: 20 },
  { id: 114, name: "الناس", nameFa: "ناس", englishName: "An-Nas", revelationType: "MECCAN", ayahCount: 6, order: 21 },
];

export const AYAHS: AyahSeed[] = [
  // Surah Al-Fatihah (1)
  { surahId: 1, number: 1, text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", translationFa: "به نام خداوند رحمتگر مهربان", tafsirFa: "آغاز همه کارها با نام خداوندی است که رحمتش همه‌جانبه و مهربانی‌اش ویژهٔ مؤمنان است.", juz: 1, page: 1 },
  { surahId: 1, number: 2, text: "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ", translationFa: "ستایش مخصوص خداوند پروردگار جهانیان است", tafsirFa: "هر حمد و ستایشی شایستهٔ خداوندی است که پروردگار و تربیت‌کنندهٔ همه جهان‌هاست.", juz: 1, page: 1 },
  { surahId: 1, number: 3, text: "الرَّحْمَٰنِ الرَّحِيمِ", translationFa: "همان رحمتگر مهربان", tafsirFa: "رحمتش همگانی است و مهربانی‌اش ویژهٔ نیکوکاران.", juz: 1, page: 1 },
  { surahId: 1, number: 4, text: "مَالِكِ يَوْمِ الدِّينِ", translationFa: "مالک روز جزا", tafsirFa: "مالک و فرمانروای روز قیامت است.", juz: 1, page: 1 },
  { surahId: 1, number: 5, text: "إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ", translationFa: "تو را می‌پرستیم و از یاری تو می‌خواهیم", tafsirFa: "تنها تو را می‌پرستیم و تنها از یاری تو یاری می‌جوییم.", juz: 1, page: 1 },
  { surahId: 1, number: 6, text: "اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ", translationFa: "ما را به راه راست هدایت کن", tafsirFa: "ما را به راه راستی و حق که دین اسلام است، هدایت فرما.", juz: 1, page: 1 },
  { surahId: 1, number: 7, text: "صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ", translationFa: "راه آنان که نعمتشان داده‌ای نه خشم‌شدگان بر آنان و نه گمراهان", tafsirFa: "راه کسانی که به آنان نعمت داده‌ای، نه راهی که بر آنان خشم گرفته‌ای و نه راه گمراهان.", juz: 1, page: 1 },

  // Surah Al-Asr (103)
  { surahId: 103, number: 1, text: "وَالْعَصْرِ", translationFa: "سوگند به عصر", tafsirFa: "خداوند به زمان سوگند یاد می‌کند؛ زمانی که در آن اعمال انجام می‌شود.", juz: 30, page: 601 },
  { surahId: 103, number: 2, text: "إِنَّ الْإِنْسَانَ لَفِي خُسْرٍ", translationFa: "همانا انسان در زیان است", tafsirFa: "انسان به دلیل کوتاهی و غفلت در زیانکاران است.", juz: 30, page: 601 },
  { surahId: 103, number: 3, text: "إِلَّا الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ وَتَوَاصَوْا بِالْحَقِّ وَتَوَاصَوْا بِالصَّبْرِ", translationFa: "مگر آنان که ایمان آورده و کار شایسته کرده و یکدیگر را به حق و صبر توصیه می‌کنند", tafsirFa: "مگر کسانی که ایمان آورده‌اند، عمل صالح انجام داده‌اند و یکدیگر را به حق و صبر سفارش کرده‌اند.", juz: 30, page: 601 },

  // Surah Al-Ikhlas (112)
  { surahId: 112, number: 1, text: "قُلْ هُوَ اللَّهُ أَحَدٌ", translationFa: "بگو خداوند یکتاست", tafsirFa: "ای پیامبر، بگو خداوند یگانه و بی‌همتاست.", juz: 30, page: 604 },
  { surahId: 112, number: 2, text: "اللَّهُ الصَّمَدُ", translationFa: "خداوند بی‌نیاز و مقصود هر نیاز", tafsirFa: "خداوند بی‌نیاز است و همه به او نیاز دارند.", juz: 30, page: 604 },
  { surahId: 112, number: 3, text: "لَمْ يَلِدْ وَلَمْ يُولَدْ", translationFa: "نزاییده و نزیسته نشده", tafsirFa: "فرزندی نزاییده و خود نیز از کسی متولد نشده است.", juz: 30, page: 604 },
  { surahId: 112, number: 4, text: "وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ", translationFa: "و هیچ‌کس همتای او نبوده", tafsirFa: "و برای او هیچ همتا و مانندی نبوده است.", juz: 30, page: 604 },

  // Surah Al-Kawthar (108)
  { surahId: 108, number: 1, text: "إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ", translationFa: "همانا به تو کوثر دادیم", tafsirFa: "به شما خیر فراوان از جمله نهر بهشت کوثر عطا کردیم.", juz: 30, page: 602 },
  { surahId: 108, number: 2, text: "فَصَلِّ لِرَبِّكَ وَانْحَرْ", translationFa: "پس برای پروردگارت نماز گز و قربانی کن", tafsirFa: "پس به شکرانه این نعمت برای پروردگارت نماز بخوان و قربانی کن.", juz: 30, page: 602 },
  { surahId: 108, number: 3, text: "إِنَّ شَانِئَكَ هُوَ الْأَبْتَرُ", translationFa: "همانا دشمن تو همان بی‌برکت است", tafsirFa: "همان دشمن توست که از خیر و برکت بریده است، نه تو.", juz: 30, page: 602 },

  // Surah Al-Qadr (97)
  { surahId: 97, number: 1, text: "إِنَّا أَنْزَلْنَاهُ فِي لَيْلَةِ الْقَدْرِ", translationFa: "همانا آن را در شب قدر نازل کردیم", tafsirFa: "ما قرآن را در شب قدر که شب بزرگی است نازل کردیم.", juz: 30, page: 598 },
  { surahId: 97, number: 2, text: "وَمَا أَدْرَاكَ مَا لَيْلَةُ الْقَدْرِ", translationFa: "و چه دانست تو را شب قدر چیست", tafsirFa: "و چه چیز تو را فهماند که شب قدر کدام شب است و چه جایگاهی دارد.", juz: 30, page: 598 },
  { surahId: 97, number: 3, text: "لَيْلَةُ الْقَدْرِ خَيْرٌ مِنْ أَنْ يَلْفِ شَهْرٍ", translationFa: "شب قدر بهتر از هزار ماه است", tafsirFa: "شب قدر از هزار ماه عبادت بهتر و با ارزش‌تر است.", juz: 30, page: 598 },
  { surahId: 97, number: 4, text: "تَنَزَّلُ الْمَلَائِكَةُ وَالرُّوحُ فِيهَا بِإِذْنِ رَبِّهِمْ مِنْ كُلِّ أَمْرٍ", translationFa: "فرشتگان و روح در آن به اذن پروردگارشان برای هر امری فرود می‌آیند", tafsirFa: "در این شب فرشتگان و روح القدس به فرمان پروردگار برای انجام هر امری نازل می‌شوند.", juz: 30, page: 598 },
  { surahId: 97, number: 5, text: "سَلَامٌ هِيَ حَتَّىٰ مَطْلَعِ الْفَجْرِ", translationFa: "آرامش است آن شب تا طلوع سپیده‌دم", tafsirFa: "آن شب تا طلوع سپیده‌دم، همه‌اش سلامت و آرامش است.", juz: 30, page: 598 },

  // Surah Ad-Duha (93)
  { surahId: 93, number: 1, text: "وَالضُّحَىٰ", translationFa: "سوگند به پیش‌ازظهر", tafsirFa: "خداوند به زمان پیش‌ازظهر سوگند یاد می‌کند.", juz: 30, page: 595 },
  { surahId: 93, number: 2, text: "وَاللَّيْلِ إِذَا سَجَىٰ", translationFa: "و به شب آنگاه که تاریک شد", tafsirFa: "و به شب هنگامی که آرام و تاریک گشت.", juz: 30, page: 595 },
  { surahId: 93, number: 3, text: "مَا وَدَّعَكَ رَبُّكَ وَمَا قَلَىٰ", translationFa: "ترکت نکرد تو را پروردگارت و خشم نگرفت", tafsirFa: "پروردگار تو تو را رها نکرده و از تو خشم نگرفته است.", juz: 30, page: 595 },
  { surahId: 93, number: 4, text: "وَلَلْآخِرَةُ خَيْرٌ لَكَ مِنَ الْأُولَىٰ", translationFa: "و البته آخرت برای تو بهتر است از دنیا", tafsirFa: "و بی‌گمان آخرت برای تو بهتر از دنیاست.", juz: 30, page: 595 },
  { surahId: 93, number: 5, text: "وَلَسَوْفَ يُعْطِيكَ رَبُّكَ فَتَرْضَىٰ", translationFa: "و به زودی پروردگارت به تو می‌بخشد پس خشنود شوی", tafsirFa: "و به زودی پروردگارت به تو عطا می‌کند تا خشنود شوی.", juz: 30, page: 595 },
  { surahId: 93, number: 6, text: "أَلَمْ يَجِدْكَ يَتِيمًا فَآوَىٰ", translationFa: "آیا تو را یتیم نیافت پس جای داد", tafsirFa: "آیا تو را یتیم نیافت و پناه داد؟", juz: 30, page: 595 },
  { surahId: 93, number: 7, text: "وَوَجَدَكَ ضَالًّا فَهَدَىٰ", translationFa: "و تو را گمراه یافت پس هدایت کرد", tafsirFa: "و تو را در حال گم‌شدگی یافت و راهنمایی کرد.", juz: 30, page: 595 },
  { surahId: 93, number: 8, text: "وَوَجَدَكَ عَائِلًا فَأَغْنَىٰ", translationFa: "و تو را تهی‌دست یافت پس بی‌نیاز ساخت", tafsirFa: "و تو را فقیر یافت و تو را بی‌نیاز ساخت.", juz: 30, page: 595 },
  { surahId: 93, number: 9, text: "فَأَمَّا الْيَتِيمَ فَلَا تَقْهَرْ", translationFa: "پس یتیم را ستم مکن", tafsirFa: "پس یتیم را حقارت مکن و بر او سخت مگیر.", juz: 30, page: 595 },
  { surahId: 93, number: 10, text: "وَأَمَّا السَّائِلَ فَلَا تَنْهَرْ", translationFa: "و سائل را مران", tafsirFa: "و سائل را باز مزدان و خشنوم مکن.", juz: 30, page: 595 },
  { surahId: 93, number: 11, text: "وَأَمَّا بِنِعْمَةِ رَبِّكَ فَحَدِّثْ", translationFa: "و اما نعمت پروردگارت را اظهار کن", tafsirFa: "و اما نعمت پروردگارت را یاد کن و به دیگران اظهار دار.", juz: 30, page: 595 },

  // Surah Ash-Sharh (94)
  { surahId: 94, number: 1, text: "أَلَمْ نَشْرَحْ لَكَ صَدْرَكَ", translationFa: "آیا سینه‌ات را برایت نگشادیم", tafsirFa: "آیا سینه‌ات را برای پذیرش حق و نور باز نکردیم؟", juz: 30, page: 596 },
  { surahId: 94, number: 2, text: "وَوَضَعْنَا عَنْكَ وِزْرَكَ", translationFa: "و بارت را از تو برآوردیم", tafsirFa: "و بار سنگین گناهان و دغدغه‌هایت را از دوشت برداشتیم.", juz: 30, page: 596 },
  { surahId: 94, number: 3, text: "الَّذِي أَنْقَضَ ظَهْرَكَ", translationFa: "که پشت تو را می‌شکست", tafsirFa: "همان باری که پشت تو را خم می‌کرد.", juz: 30, page: 596 },
  { surahId: 94, number: 4, text: "وَرَفَعْنَا لَكَ ذِكْرَكَ", translationFa: "و یاد تو را بلند کردیم", tafsirFa: "و نام و یاد تو را در جهان بلندکردیم.", juz: 30, page: 596 },
  { surahId: 94, number: 5, text: "فَإِنَّ مَعَ الْعُسْرِ يُسْرًا", translationFa: "پس بی‌گمان با سختی آسانی است", tafsirFa: "پس بی‌تردید با هر سختی آسانی‌ای است.", juz: 30, page: 596 },
  { surahId: 94, number: 6, text: "إِنَّ مَعَ الْعُسْرِ يُسْرًا", translationFa: "همانا با سختی آسانی است", tafsirFa: "یقیناً با هر سختی، آسانی است.", juz: 30, page: 596 },
  { surahId: 94, number: 7, text: "فَإِذَا فَرَغْتَ فَانْصَبْ", translationFa: "پس چون فارغ شدی بکوش", tafsirFa: "پس چون از یکی فارغ شدی، در دیگری بکوش.", juz: 30, page: 596 },
  { surahId: 94, number: 8, text: "وَإِلَىٰ رَبِّكَ فَارْغَبْ", translationFa: "و به پروردگارت دل خوش دار", tafsirFa: "و به پروردگارت رو آور و رغبت نشان ده.", juz: 30, page: 596 },

  // Surah Al-Falaq (113)
  { surahId: 113, number: 1, text: "قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ", translationFa: "بگو پناه می‌برم به پروردگار سپیده‌دم", tafsirFa: "بگو: به پروردگار سپیده‌دم پناه می‌برم.", juz: 30, page: 604 },
  { surahId: 113, number: 2, text: "مِنْ شَرِّ مَا خَلَقَ", translationFa: "از شر آنچه آفرید", tafsirFa: "از شر هر چیزی که آفریده.", juz: 30, page: 604 },
  { surahId: 113, number: 3, text: "وَمِنْ شَرِّ غَاسِقٍ إِذَا وَقَبَ", translationFa: "و از شر شب تاریک چون فرود آید", tafsirFa: "و از شر شب چون تاریک شود.", juz: 30, page: 604 },
  { surahId: 113, number: 4, text: "وَمِنْ شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ", translationFa: "و از شر زنان افسونگر در گره‌ها", tafsirFa: "و از شر زنان افسونگری که در گره‌ها می‌دمند.", juz: 30, page: 604 },
  { surahId: 113, number: 5, text: "وَمِنْ شَرِّ حَاسِدٍ إِذَا حَسَدَ", translationFa: "و از شر حسود چون حسد ورزد", tafsirFa: "و از شر هر حسود چون حسد بورزد.", juz: 30, page: 604 },

  // Surah An-Nas (114)
  { surahId: 114, number: 1, text: "قُلْ أَعُوذُ بِرَبِّ النَّاسِ", translationFa: "بگو پناه می‌برم به پروردگار مردم", tafsirFa: "بگو: به پروردگار مردم پناه می‌برم.", juz: 30, page: 604 },
  { surahId: 114, number: 2, text: "مَلِكِ النَّاسِ", translationFa: "پادشاه مردم", tafsirFa: "پادشاه و فرمانروای مردم.", juz: 30, page: 604 },
  { surahId: 114, number: 3, text: "إِلَٰهِ النَّاسِ", translationFa: "معبود مردم", tafsirFa: "معبود و خدای مردم.", juz: 30, page: 604 },
  { surahId: 114, number: 4, text: "مِنْ شَرِّ الْوَسْوَاسِ الْخَنَّاسِ", translationFa: "از شر وسواس خناس", tafsirFa: "از شر وسوسه‌گر پنهان‌شونده.", juz: 30, page: 604 },
  { surahId: 114, number: 5, text: "الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ", translationFa: "که در سینه‌های مردم وسواس می‌کند", tafsirFa: "همان که در سینه‌های مردم وسوسه می‌افکند.", juz: 30, page: 604 },
  { surahId: 114, number: 6, text: "مِنَ الْجِنَّةِ وَالنَّاسِ", translationFa: "از جن و انسان", tafsirFa: "از میان جن و انسان.", juz: 30, page: 604 },

  // Ayat al-Kursi (Al-Baqarah 255)
  { surahId: 2, number: 255, text: "اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ", translationFa: "خداوند لا اله الا هو زنده و پاینده است", tafsirFa: "خداوندی است که معبودی جز او نیست، زنده و برپا نگه‌دارندهٔ هستی است.", juz: 3, page: 42 },
  { surahId: 2, number: 256, text: "لَا إِكْرَاهَ فِي الدِّينِ قَدْ تَبَيَّنَ الرُّشْدُ مِنَ الْغَيِّ", translationFa: "در دین اجباری نیست که هدایت از گمراهی روشن شده", tafsirFa: "در پذیرش دین اکراه و اجباری نیست، چون راه هدایت از گمراهی آشکار گشته.", juz: 3, page: 42 },

  // Surah Al-Kahf (selected ayahs — first 5)
  { surahId: 18, number: 1, text: "الْحَمْدُ لِلَّهِ الَّذِي أَنْزَلَ عَلَىٰ عَبْدِهِ الْكِتَابَ وَلَمْ يَجْعَلْ لَهُ عِوَجًا", translationFa: "ستایش خداوندی که بر بنده‌اش کتاب فرستاد و در آن کجی نگذاشت", tafsirFa: "ستایش مخصوص خداوندی است که بر بنده‌اش محمد (ص) قرآن را نازل کرد و در آن هیچ انحرافی قرار نداد.", juz: 15, page: 292 },
  { surahId: 18, number: 2, text: "قَيِّمًا لِيُنْذِرَ بَأْسًا شَدِيدًا مِنْ لَدُنْهُ", translationFa: "استوار تا هشدار دهد کیفر سخت خود را", tafsirFa: "استوار و راست، تا از کیفر سخت خود هشدار دهد.", juz: 15, page: 292 },
  { surahId: 18, number: 10, text: "إِذْ أَوَى الْفِتْيَةُ إِلَى الْكَهْفِ فَقَالُوا رَبَّنَا آتِنَا مِنْ لَدُنْكَ رَحْمَةً", translationFa: "هنگامی که جوانان به غار پناه بردند و گفتند پروردگارا از نزد خودت به ما رحمتی عطا فرما", tafsirFa: "واداشتیم جوانان اصحاب کهف را به یاد آور، آنگاه که به غار پناه بردند و گفتند: پروردگارا از جانب خودت به ما رحمت و توفیقی عطا فرما.", juz: 15, page: 294 },

  // Surah Ya-Sin (first ayahs)
  { surahId: 36, number: 1, text: "يس", translationFa: "یس", tafsirFa: "این حروف از متشابهات قرآن است و خداوند به آن سوگند یاد می‌کند.", juz: 22, page: 440 },
  { surahId: 36, number: 2, text: "وَالْقُرْآنِ الْحَكِيمِ", translationFa: "سوگند به قرآن حکیم", tafsirFa: "خداوند به قرآن پرموعظه و حکیم سوگند یاد می‌کند.", juz: 22, page: 440 },
  { surahId: 36, number: 82, text: "إِنَّمَا أَمْرُهُ إِذَا أَرَادَ شَيْئًا أَنْ يَقُولَ لَهُ كُنْ فَيَكُونُ", translationFa: "فرمانش چون چیزی را اراده کند تنها این است که به آن می‌گوید موجود شو پس موجود می‌شود", tafsirFa: "فرمان خداوند هنگامی که چیزی را اراده کند تنها این است که به آن می‌گوید «موجود شو»، پس موجود می‌شود.", juz: 23, page: 452 },

  // Surah Ar-Rahman (selected)
  { surahId: 55, number: 1, text: "الرَّحْمَٰنُ", translationFa: "خداوند رحمتگر", tafsirFa: "خداوند که رحمتش همه‌جانبه و همگانی است.", juz: 27, page: 531 },
  { surahId: 55, number: 2, text: "عَلَّمَ الْقُرْآنَ", translationFa: "قرآن را آموزش داد", tafsirFa: "خداوند قرآن را به انسان آموزش داد.", juz: 27, page: 531 },
  { surahId: 55, number: 3, text: "خَلَقَ الْإِنْسَانَ", translationFa: "انسان را آفرید", tafsirFa: "انسان را در بهترین صورت آفرید.", juz: 27, page: 531 },
  { surahId: 55, number: 13, text: "فَبِأَيِّ آلَاءِ رَبِّكُمَا تُكَذِّبَانِ", translationFa: "پس کدام نعمت‌های پروردگارتان را دروغ می‌شمارید", tafsirFa: "پس کدام یکی از نعمت‌های پروردگارتان را انکار می‌کنید؟", juz: 27, page: 531 },

  // Surah Al-Waqi'ah (selected)
  { surahId: 56, number: 1, text: "إِذَا وَقَعَتِ الْوَاقِعَةُ", translationFa: "چون واقعه واقع شود", tafsirFa: "هنگامی که قیامت برپا شود.", juz: 27, page: 536 },
  { surahId: 56, number: 77, text: "إِنَّهُ لَقُرْآنٌ كَرِيمٌ", translationFa: "همانا آن قرآن کریمی است", tafsirFa: "این قرآن کتابی گرامی و ارزشمند است.", juz: 27, page: 536 },
  { surahId: 56, number: 79, text: "لَا يَمَسُّهُ إِلَّا الْمُطَهَّرُونَ", translationFa: "بدان جز پاکان دست نمی‌یابند", tafsirFa: "به آن دست نمی‌یابد مگر پاکان.", juz: 27, page: 536 },

  // Surah Al-Mulk (first ayah)
  { surahId: 67, number: 1, text: "تَبَارَكَ الَّذِي بِيَدِهِ الْمُلْكُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ", translationFa: "پربرکت است آن که فرمانروایی به دست اوست و بر هر چیز تواناست", tafsirFa: "بزرگ و پربرکت است آن خداوندی که فرمانروایی همه چیز به دست اوست و بر هر کاری تواناست.", juz: 29, page: 562 },

  // Surah An-Naba (first ayahs)
  { surahId: 78, number: 1, text: "عَمَّ يَتَسَاءَلُونَ", translationFa: "از چه چیز از یکدیگر می‌پرسند", tafsirFa: "از چه چیز با یکدیگر پرسش می‌کنند؟", juz: 30, page: 582 },
  { surahId: 78, number: 2, text: "عَنِ النَّبَإِ الْعَظِيمِ", translationFa: "از خبر بزرگ", tafsirFa: "از خبر بزرگ قیامت و بعثت.", juz: 30, page: 582 },

  // Surah Al-Kafirun (109)
  { surahId: 109, number: 1, text: "قُلْ يَا أَيُّهَا الْكَافِرُونَ", translationFa: "بگو ای کافران", juz: 30, page: 603 },
  { surahId: 109, number: 2, text: "لَا أَعْبُدُ مَا تَعْبُدُونَ", translationFa: "نمی‌پرستم آنچه را می‌پرستید", juz: 30, page: 603 },
  { surahId: 109, number: 3, text: "وَلَا أَنْتُمْ عَابِدُونَ مَا أَعْبُدُ", translationFa: "و شما پرستنده آنچه پرستم نیستید", juz: 30, page: 603 },
  { surahId: 109, number: 4, text: "وَلَا أَنَا عَابِدٌ مَا عَبَدْتُمْ", translationFa: "و من پرستنده آنچه پرستیده‌اید نیستم", juz: 30, page: 603 },
  { surahId: 109, number: 5, text: "وَلَا أَنْتُمْ عَابِدُونَ مَا أَعْبُدُ", translationFa: "و شما پرستنده آنچه پرستم نیستید", juz: 30, page: 603 },
  { surahId: 109, number: 6, text: "لَكُمْ دِينُكُمْ وَلِيَ دِينِ", translationFa: "برای شما دین شما و برای من دین من", juz: 30, page: 603 },

  // Surah Az-Zalzalah (99)
  { surahId: 99, number: 1, text: "إِذَا زُلْزِلَتِ الْأَرْضُ زِلْزَالَهَا", translationFa: "چون زمین به لرزهٔ خود لرزیده شود", juz: 30, page: 599 },
  { surahId: 99, number: 7, text: "فَمَنْ يَعْمَلْ مِثْقَالَ ذَرَّةٍ خَيْرًا يَرَهُ", translationFa: "پس کسوزن خیری به وزن ذره‌ای انجام دهد آن را می‌بیند", juz: 30, page: 599 },
];

// Helper: get surahs list
export function getSurahList() {
  return SURAHS;
}

export function getAyahsForSurah(surahId: number) {
  return AYAHS.filter((a) => a.surahId === surahId).sort((a, b) => a.number - b.number);
}

export function findAyah(surahId: number, number: number) {
  return AYAHS.find((a) => a.surahId === surahId && a.number === number);
}

// Helper: convert english digits to Persian
export function toFa(n: number | string): string {
  const fa = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
  return String(n).replace(/[0-9]/g, (d) => fa[+d]);
}
