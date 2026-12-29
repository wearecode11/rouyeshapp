import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { levelProgress } from "@/lib/gamification";

export async function GET() {
  const user = await getSession();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [
    missions,
    badges,
    recentXp,
    notifs,
    ayah,
    quranProgress,
    schoolAnnouncements,
    leaderboard,
    weeklyXp,
    prayerProgress,
  ] = await Promise.all([
    db.userMission.findMany({
      where: { userId: user.id, status: "PENDING" },
      include: { mission: true },
      orderBy: { startedAt: "desc" },
      take: 6,
    }),
    db.userBadge.findMany({
      where: { userId: user.id },
      include: { badge: true },
      orderBy: { awardedAt: "desc" },
      take: 8,
    }),
    db.xPTransaction.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    db.notification.findMany({
      where: { userId: user.id, isRead: false },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    db.quranAyah.findFirst({
      where: { surahId: 1, number: 5 },
    }),
    db.quranProgress.findMany({
      where: { userId: user.id },
      include: { surah: true },
    }),
    user.schoolId
      ? db.announcement.findMany({
          where: {
            OR: [
              { scope: "NATIONAL", audience: { in: ["ALL", user.role] } },
              { scope: "SCHOOL", schoolId: user.schoolId },
            ],
            isActive: true,
          },
          orderBy: { publishedAt: "desc" },
          take: 5,
        })
      : db.announcement.findMany({
          where: { scope: "NATIONAL", isActive: true },
          orderBy: { publishedAt: "desc" },
          take: 5,
        }),
    db.user.findMany({
      where: user.schoolId ? { role: "STUDENT", schoolId: user.schoolId } : { role: "STUDENT" },
      orderBy: { xp: "desc" },
      take: 5,
      select: { id: true, name: true, xp: true, level: true, avatarUrl: true },
    }),
    db.xPTransaction.findMany({
      where: { userId: user.id, createdAt: { gte: new Date(today.getTime() - 7 * 86400000) } },
      select: { amount: true, createdAt: true, category: true },
    }),
    db.prayerProgress.findMany({
      where: { userId: user.id, completed: true },
      include: { lesson: true },
    }),
  ]);

  const lp = levelProgress(user.xp);

  // Build weekly XP chart data
  const days = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
  const dayMap = new Map<number, { day: string; xp: number }>();
  const now = new Date();
  const start = new Date(today.getTime() - 6 * 86400000);
  // Align to Saturday
  const dayOfWeek = start.getDay();
  const offset = (dayOfWeek + 1) % 7; // shift so Saturday = 0
  for (let i = 0; i < 7; i++) {
    const d = new Date(start.getTime() + i * 86400000);
    dayMap.set(i, { day: days[(offset + i) % 7], xp: 0 });
  }
  weeklyXp.forEach((tx) => {
    const dayDiff = Math.floor((tx.createdAt.getTime() - start.getTime()) / 86400000);
    if (dayDiff >= 0 && dayDiff < 7) {
      const entry = dayMap.get(dayDiff);
      if (entry) entry.xp += tx.amount;
    }
  });

  return NextResponse.json({
    user,
    levelProgress: lp,
    missions: missions.map((m) => ({ ...m, mission: m.mission })),
    badges,
    recentXp,
    notifications: notifs,
    ayahOfTheDay: ayah,
    quranProgress: quranProgress.map((p) => ({
      surahId: p.surahId,
      surahName: p.surah.nameFa,
      lastAyah: p.lastAyah,
      memorized: p.memorized,
      readCount: p.readCount,
      ayahCount: p.surah.ayahCount,
    })),
    announcements: schoolAnnouncements,
    leaderboard: leaderboard.map((u, i) => ({ ...u, rank: i + 1 })),
    weeklyXp: Array.from(dayMap.values()),
    prayerCompletedCount: prayerProgress.length,
    isStaff: user.role !== "STUDENT" && user.role !== "PARENT",
  });
}
