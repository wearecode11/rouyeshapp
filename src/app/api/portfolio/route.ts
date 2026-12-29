import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const items = await db.portfolioItem.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { type, title, description, content, imageUrl } = await req.json();
  if (!type || !title) return NextResponse.json({ error: "نوع و عنوان الزامی است" }, { status: 400 });
  const item = await db.portfolioItem.create({
    data: {
      userId: user.id,
      type,
      title,
      description,
      content,
      imageUrl,
      isPublic: true,
    },
  });
  const { awardXP } = await import("@/lib/gamification");
  await awardXP({
    userId: user.id,
    amount: 15,
    reason: `ثبت نمونه‌کار: ${title}`,
    category: type,
    refType: "portfolio",
    refId: item.id,
  });
  return NextResponse.json({ ok: true, item });
}
