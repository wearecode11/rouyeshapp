import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { visionAnalyze } from "@/lib/ai/gateway";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Accepts a data-URL screenshot of the whiteboard + a prompt,
 * returns AI analysis.
 */
export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { imageUrl, prompt } = await req.json();
  if (!imageUrl || !imageUrl.startsWith("data:image/")) {
    return NextResponse.json({ error: "تصویر معتبر لازم است" }, { status: 400 });
  }

  const defaultPrompt =
    "این تصویر محتوای یک تخته هوشمند آموزشی است. محتوا را تحلیل کن؛ موضوع اصلی را شناسایی کن، نکات کلیدی را فهرست کن و یک پیشنهاد برای ادامهٔ یادگیری ارائه بده. پاسخ را به فارسی و با لحن دوستانه و ساختار یافته (با عنوان‌بندی) بنویس.";

  // log request
  await db.aIRequest.create({
    data: {
      userId: user.id,
      prompt: (prompt ?? defaultPrompt).slice(0, 500),
      status: "OK",
    },
  });

  const result = await visionAnalyze(prompt ?? defaultPrompt, imageUrl);
  return NextResponse.json({ ok: true, analysis: result });
}
