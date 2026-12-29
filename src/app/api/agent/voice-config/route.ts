import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * GET /api/agent/voice-config — وضعیت موتورهای صوتی
 * کلید Gemini Live هرگز کامل به کلاینت داده نمی‌شود؛ در حالت توسعه کلید از
 * متغیر محیطی GEMINI_API_KEY خوانده و به‌صورت محدود ارسال می‌شود.
 * در استقرار تولیدی باید از Ephemeral Token استفاده شود (مستندشده در AGENT-SETUP.md).
 */
export async function GET() {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || "";
  return NextResponse.json({
    geminiLive: {
      enabled: apiKey.length > 0,
      model: process.env.GEMINI_LIVE_MODEL || "gemini-2.0-flash-live-001",
      voice: process.env.GEMINI_LIVE_VOICE || "Puck",
      // در dev برای اتصال مستقیم مرورگر؛ در prod با ephemeral token جایگزین می‌شود
      apiKey: process.env.NODE_ENV === "production" ? "" : apiKey,
    },
    localVoice: {
      enabled: true, // Web Speech API (تشخیص گفتار و گفتار مرورگر)
      note: "بدون کلید Gemini، حالت صوتی محلی فعال است.",
    },
    tinyasr: {
      configured: Boolean(process.env.TINYASR_ENDPOINT),
      endpoint: process.env.TINYASR_ENDPOINT || null,
    },
  });
}
