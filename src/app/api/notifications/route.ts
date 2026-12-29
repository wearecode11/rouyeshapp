import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const notifs = await db.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
  return NextResponse.json({ notifications: notifs, unread: notifs.filter((n) => !n.isRead).length });
}

export async function PATCH(req: Request) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { id, all } = await req.json();
  if (all) {
    await db.notification.updateMany({ where: { userId: user.id, isRead: false }, data: { isRead: true } });
    return NextResponse.json({ ok: true });
  }
  if (id) {
    await db.notification.update({ where: { id }, data: { isRead: true } });
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "id یا all لازم است" }, { status: 400 });
}
