import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category");
  const type = searchParams.get("type");

  const where: any = { isActive: true };
  if (category) where.category = category;
  if (type) where.type = type;

  const items = await db.libraryItem.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { title, author, type, category, description, content, pages } = await req.json();
  if (!title || !type) return NextResponse.json({ error: "عنوان و نوع الزامی است" }, { status: 400 });
  const item = await db.libraryItem.create({
    data: {
      title,
      author,
      type,
      category: category ?? "GENERAL",
      description,
      content,
      pages,
      tags: JSON.stringify([category ?? "GENERAL"]),
    },
  });
  return NextResponse.json({ ok: true, item });
}
