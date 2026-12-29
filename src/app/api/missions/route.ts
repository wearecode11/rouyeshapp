import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const missions = await db.userMission.findMany({
    where: { userId: user.id },
    include: { mission: true },
    orderBy: { startedAt: "desc" },
    take: 30,
  });

  const available = await db.mission.findMany({
    where: { isActive: true },
    orderBy: { type: "asc" },
  });

  return NextResponse.json({
    active: missions.filter((m) => m.status === "PENDING"),
    completed: missions.filter((m) => m.status === "COMPLETED"),
    available,
  });
}

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { action, missionId, proofNote } = await req.json();

  if (action === "assign") {
    const mission = await db.mission.findUnique({ where: { id: missionId } });
    if (!mission) return NextResponse.json({ error: "مأموریت یافت نشد" }, { status: 404 });

    // prevent duplicate active mission per day
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const existing = await db.userMission.findFirst({
      where: { userId: user.id, missionId, startedAt: { gte: today } },
    });
    if (existing) return NextResponse.json({ error: "این مأموریت را امروز شروع کرده‌ای" }, { status: 400 });

    const um = await db.userMission.create({
      data: { userId: user.id, missionId, status: "PENDING" },
      include: { mission: true },
    });
    return NextResponse.json({ ok: true, userMission: um });
  }

  if (action === "complete") {
    const um = await db.userMission.findFirst({
      where: { userId: user.id, missionId, status: "PENDING" },
      include: { mission: true },
    });
    if (!um) return NextResponse.json({ error: "مأموریت یافت نشد" }, { status: 404 });

    // award XP
    const { awardXP } = await import("@/lib/gamification");
    const result = await awardXP({
      userId: user.id,
      amount: um.mission.xpReward,
      reason: `تکمیل مأموریت: ${um.mission.title}`,
      category: um.mission.category,
      refType: "mission",
      refId: um.id,
    });

    await db.userMission.update({
      where: { id: um.id },
      data: { status: "COMPLETED", completedAt: new Date(), xpAwarded: um.mission.xpReward, proofNote: proofNote ?? null },
    });

    // notify
    await db.notification.create({
      data: {
        userId: user.id,
        type: "MISSION",
        title: `مأموریت تکمیل شد: ${um.mission.title}`,
        body: `🎉 ${um.mission.xpReward} امتیاز تجربه کسب کردی!`,
        link: "#missions",
      },
    });

    return NextResponse.json({ ok: true, xp: result.xp, level: result.level });
  }

  return NextResponse.json({ error: "action نامعتبر" }, { status: 400 });
}
