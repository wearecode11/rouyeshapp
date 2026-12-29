import { NextRequest, NextResponse } from "next/server";
import { RECITERS } from "@/lib/quran-audio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Proxy API for Quran audio.
 * Fetches from everyayah.com server-side and streams back to the browser.
 * This eliminates ALL CORS issues — the browser sees same-origin audio.
 *
 * Usage: /api/quran/audio?surah=1&ayah=1&reciter=minshawy
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const surah = parseInt(searchParams.get("surah") || "1", 10);
  const ayah = parseInt(searchParams.get("ayah") || "1", 10);
  const reciterId = searchParams.get("reciter") || "minshawy";

  if (!surah || !ayah || surah < 1 || surah > 114 || ayah < 1) {
    return NextResponse.json({ error: "پارامترهای نامعتبر" }, { status: 400 });
  }

  const reciter = RECITERS.find((r) => r.id === reciterId);
  if (!reciter) {
    return NextResponse.json({ error: "قاری یافت نشد" }, { status: 400 });
  }

  const s = String(surah).padStart(3, "0");
  const a = String(ayah).padStart(3, "0");
  const upstreamUrl = `https://everyayah.com/data/${reciter.folder}/${s}${a}.mp3`;

  try {
    // Forward Range header for seeking support
    const range = req.headers.get("range");
    const headers: Record<string, string> = {
      "User-Agent": "Rouyesh/1.0",
    };
    if (range) {
      headers["Range"] = range;
    }

    const upstream = await fetch(upstreamUrl, { headers });

    if (!upstream.ok) {
      // If the specific ayah doesn't exist for this reciter, return a clear error
      if (upstream.status === 404) {
        return NextResponse.json(
          { error: `فایل صوتی برای سوره ${surah} آیه ${ayah} با قاری ${reciter.name} یافت نشد` },
          { status: 404 }
        );
      }
      return NextResponse.json(
        { error: `خطا در دریافت صوت از منبع: ${upstream.status}` },
        { status: 502 }
      );
    }

    // Stream the audio back with proper content-type and CORS headers
    const responseHeaders = new Headers();
    responseHeaders.set("Content-Type", "audio/mpeg");
    responseHeaders.set("Accept-Ranges", "bytes");
    responseHeaders.set("Cache-Control", "public, max-age=86400");

    // Forward content-length and content-range for seeking
    const contentLength = upstream.headers.get("content-length");
    const contentRange = upstream.headers.get("content-range");
    if (contentLength) responseHeaders.set("Content-Length", contentLength);
    if (contentRange) responseHeaders.set("Content-Range", contentRange);

    const status = upstream.status; // 200 or 206 for partial content

    return new NextResponse(upstream.body, {
      status,
      headers: responseHeaders,
    });
  } catch (e) {
    console.error("[quran-audio-proxy] Error:", e);
    return NextResponse.json(
      { error: "خطای شبکه در دریافت صوت" },
      { status: 500 }
    );
  }
}
