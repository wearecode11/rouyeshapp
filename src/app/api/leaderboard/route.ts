import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getLeaderboard } from "@/lib/gamification";
import { getSession } from "@/lib/session";

export async function GET() {
  const user = await getSession();
  const schoolId = user?.schoolId;
  const [school, province, national] = await Promise.all([
    getLeaderboard({ scope: "SCHOOL", schoolId, limit: 10 }),
    getLeaderboard({ scope: "PROVINCE", limit: 10 }),
    getLeaderboard({ scope: "NATIONAL", limit: 10 }),
  ]);
  // Get user's rank if applicable
  let myRank: { scope: string; rank: number; total: number }[] = [];
  if (user) {
    const schoolCount = await db.user.count({ where: { schoolId, role: "STUDENT" } });
    const schoolUsers = await db.user.findMany({
      where: { schoolId, role: "STUDENT" },
      orderBy: { xp: "desc" },
      select: { id: true },
    });
    const rankInSchool = schoolUsers.findIndex((u) => u.id === user.id) + 1;
    if (rankInSchool > 0) myRank.push({ scope: "مدرسه", rank: rankInSchool, total: schoolCount });
  }
  return NextResponse.json({
    school: school.map((u) => ({ ...u, scope: "school" })),
    province: province.map((u) => ({ ...u, scope: "province" })),
    national: national.map((u) => ({ ...u, scope: "national" })),
    myRank,
  });
}
