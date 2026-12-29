# معماری ROYESH AI — یار رشد

نسخه ۱.۰ — دستیار چندوجهی، صوتی و عامل‌محور پلتفرم رویش

## نمای کلی

```
User (متن / صدا / فرمان نمایش)
   │
   ▼
Orchestrator (src/lib/agent/orchestrator.ts)
   ├─ Intent Detection (قواعد فارسی + LLM planner)
   ├─ Context Resolution (پروفایل + حافظه + تاریخچه)
   ├─ Permission Check (RBAC — src/lib/rbac.ts)
   ├─ Tool Selection & Execution (src/lib/agent/tools.ts)
   ├─ Result Validation
   └─ Multimodal Rendering (Display Protocol → display-renderer.tsx)
   │
   ▼
Reply (متن + صدا) + Displays (قرآن/PDF/نمودار/جدول/آزمون/...)
```

## ماژول‌ها

| ماژول | مسیر | نقش |
|---|---|---|
| agent-core | `src/lib/agent/types.ts` | پروتکل نمایش، وضعیت‌ها، ابزار |
| agent-orchestrator | `src/lib/agent/orchestrator.ts` | تصمیم‌گیری، برنامه‌ریزی، اجرا، پاسخ |
| tool-registry | `src/lib/agent/tools.ts` | ۱۸ ابزار واقعی متصل به دیتابیس با RBAC |
| multimodal-renderer | `src/components/agent/display-renderer.tsx` | رندر ۱۲ نوع محتوا |
| voice-engine | `src/components/agent/voice-engine.ts` | STT/TTS محلی + VAD + سطح صدا |
| gemini-live | `src/components/agent/gemini-live.ts` | مکالمه صوتی زنده (WebSocket) |
| pdf-reader | `src/components/agent/pdf-reader.tsx` | خوانش PDF با pdf.js + جستجوی متن |
| nahj-engine | `src/lib/nahj/engine.ts` | موتور نهج‌البلاغه + ایمپورت داده معتبر |
| memory-engine | مدل `AgentMemory` + orchestrator | حافظه ۴ سطحی (نشست/مکالمه/پیشرفت/ترجیح) |
| permission-engine | `src/lib/rbac.ts` | ۱۹ نقش، ۳۵+ مجوز |
| audit-engine | مدل `AuditLog` | ثبت اجرای ابزارها |

## جریان اجرای درخواست

1. `POST /api/agent` → احراز هویت + Rate Limit (۳۰/دقیقه)
2. تشخیص بحران (خودکشی/آسیب) → پاسخ حمایتی بدون ابزار
3. قواعد فارسی (سوره/آیه/نماز/مأموریت/آزمون/برنامه/نهج‌البلاغه/کتاب/نمودار/جدول/حافظه)
4. اگر قاعده نداشت → LLM Planner (JSON) با فهرست ابزارهای مجاز نقش
5. فیلتر RBAC → اجرای ترتیبی ابزارها → رویدادهای زنده SSE
6. ساخت پاسخ نهایی با LLM (زمین‌شده به خروجی ابزار) یا fallback مبتنی بر داده واقعی
7. ذخیره مکالمه + نمایش‌ها در `AIConversation` / `AIMessage`

## پروتکل نمایش (Display Protocol)

انواع: `quran_viewer`, `nahj_viewer`, `pdf_viewer`, `chart`, `table`, `quiz`, `timeline`, `document`, `comparison`, `math`, `code`, `progress_dashboard`.

هر payload دارای `refKey` است؛ رندرکننده با تطابق refKey محتوای موجود را **به‌روزرسانی** می‌کند نه اینکه پنل تکراری بسازد (مثلاً «نمودار را بزرگ کن» روی همان نمودار اعمال می‌شود).

## صوت

### حالت ۱ — ایجنت صوتی (پیش‌فرض، بدون کلید)
میکروفون → Web Speech API (fa-IR) → `/api/agent` → ابزارها + نمایش → TTS فارسی.

### حالت ۲ — گفتگوی زنده Gemini Live
WebSocket مستقیم به `BidiGenerateContent`، PCM16/16k ورودی، PCM/24k خروجی، barge-in، مدیریت قطع.

### TinyASR (اختیاری)
`TINYASR_ENDPOINT` در `.env` → استفاده از موتور Rust برای STT آفلاین/ارزیابی تلاوت.
ارزیابی تخصصی تلاوت (مخارج، مد، غنه) به مدل Aligner/Phoneme نیاز دارد و در این نسخه
به‌عنوان زیرسیستم مستندشده باقی می‌ماند؛ صحت تجوید هرگز صرفاً با ASR اعلام نمی‌شود.

## امنیت

- RBAC روی هر ابزار (Backend مرجع قطعی مجوز است، نه مدل)
- جداسازی داده: ابزارها فقط با `ctx.userId` کار می‌کنند
- Rate limit + Audit log اجرای ابزارها
- فیلتر بحران/محتوای حساس + ارجاع به مشاور انسانی
- اعتبارسنجی ورودی ابزارها (schema + نوع)
- در تولید: Ephemeral Token برای Gemini Live (نه کلید خام در کلاینت)

## تنظیم .env

```env
# اختیاری — فعال‌سازی گفتگوی زنده
GEMINI_API_KEY=
GEMINI_LIVE_MODEL=gemini-2.0-flash-live-001
GEMINI_LIVE_VOICE=Puck

# اختیاری — موتور ASR محلی
TINYASR_ENDPOINT=
```

## وضعیت فعلی صادقانه

| قابلیت | وضعیت |
|---|---|
| Orchestrator + ۱۸ ابزار واقعی | فعال (متصل به DB و سرویس‌ها) |
| رابط JARVIS (Orb، ۹ وضعیت، پنل‌ها) | فعال |
| نمایش چندوجهی (۱۲ نوع) | فعال |
| PDF Reader | فعال (pdf.js) |
| قرآن (۱۱۴ سوره از DB) | فعال |
| نهج‌البلاغه | موتور فعال؛ **دیتاست باید ایمپورت شود** |
| حافظه بلندمدت | فعال (مدل AgentMemory) |
| Gemini Live | کد کامل؛ **نیازمند GEMINI_API_KEY** |
| TinyASR | اداپتور آماده؛ **نیازمند سرویس Rust** |
| ارزیابی تخصصی تلاوت | معماری آماده؛ نیازمند مدل Aligner |

## اجرای سناریوها (دستی)

1. «سوره حمد را باز کن» → quran.open → نمایش آیات
2. «آیه ۲۵۵ سوره بقره» → نمایش آیه برجسته
3. «درس وضو» → مراحل وضو
4. «یک آزمون از فصل علوم بساز» → آزمون تعاملی
5. «برنامه ۷ روزه ریاضی» → Timeline
6. «پیشرفت من» → داشبورد + نمودار XP
7. «مأموریت‌هایم» → جدول؛ «مأموریت نماز صبح را تکمیل کن» → تأیید → +XP
8. «کتاب X را باز کن» → PDF/متن در محیط مطالعه
9. «یادت باشه هدفم قبولی در آزمون است» → حافظه
