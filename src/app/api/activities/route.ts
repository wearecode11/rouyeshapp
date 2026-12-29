import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";

export async function GET() {
  const user = await getSession();
  const items = await db.activity.findMany({
    where: { isActive: true },
    include: { _count: { select: { registrations: true } } },
    orderBy: { startDate: "asc" },
    take: 30,
  });
  const myRegs = user
    ? await db.activityRegistration.findMany({
        where: { userId: user.id },
        select: { activityId: true, status: true },
      })
    : [];
  return NextResponse.json({
    activities: items.map((a) => ({
      id: a.id,
      title: a.title,
      description: a.description,
      category: a.category,
      scope: a.scope,
      xpReward: a.xpReward,
      startDate: a.startDate,
      capacity: a.capacity,
      registered: a._count.registrations,
      isRegistered: myRegs.some((r) => r.activityId === a.id),
    })),
  });
}

export async function POST(req: Request) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { activityId, action } = await req.json();
  if (!activityId) return NextResponse.json({ error: "activityId الزامی است" }, { status: 400 });

  if (action === "register") {
    try {
      await db.activityRegistration.create({ data: { userId: user.id, activityId } });
      await db.notification.create({
        data: {
          userId: user.id,
          type: "COMPETITION",
          title: "ثبت‌نام در فعالیت",
          body: "ثبت‌نام شما با موفقیت انجام شد.",
          link: "#activities",
        },
      });
      return NextResponse.json({ ok: true });
    } catch {
      return NextResponse.json({ error: "قبلاً ثبت‌نام کرده‌ای" }, { status: 400 });
    }
  }
  if (action === "unregister") {
    await db.activityRegistration.deleteMany({ where: { userId: user.id, activityId } });
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "action نامعتبر" }, { status: 400 });
}
