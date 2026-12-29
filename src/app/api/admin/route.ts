import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession, isAdmin } from "@/lib/session";

export async function GET() {
  const user = await getSession();
  if (!user || !isAdmin(user.role)) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const [
    totalStudents,
    totalTeachers,
    totalSchools,
    totalConversations,
    totalAiRequests,
    aiRequestsToday,
    totalMissions,
    totalBadges,
    totalQuizzes,
    totalActivities,
    totalDocuments,
    totalKbs,
    aiErrors,
    recentAudit,
    providerStats,
    agentStats,
    weeklyRequests,
  ] = await Promise.all([
    db.user.count({ where: { role: "STUDENT" } }),
    db.user.count({ where: { role: "TEACHER" } }),
    db.school.count(),
    db.aIConversation.count(),
    db.aIRequest.count(),
    db.aIRequest.count({
      where: { createdAt: { gte: new Date(Date.now() - 86400000) } },
    }),
    db.mission.count(),
    db.badge.count(),
    db.quiz.count(),
    db.activity.count(),
    db.document.count(),
    db.knowledgeBase.count(),
    db.aIRequest.count({ where: { status: { not: "OK" } } }),
    db.auditLog.findMany({ take: 20, orderBy: { createdAt: "desc" }, include: { actor: { select: { name: true, role: true } } } }),
    db.aIProvider.findMany({ include: { _count: { select: { agents: true, requests: true } } }, orderBy: { priority: "asc" } }),
    db.aIAgent.findMany({ include: { _count: { select: { conversations: true, requests: true } } } }),
    db.aIRequest.findMany({
      where: { createdAt: { gte: new Date(Date.now() - 7 * 86400000) } },
      select: { status: true, tokensIn: true, tokensOut: true, createdAt: true, agentId: true },
    }),
  ]);

  // Weekly chart data
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (6 - i));
    return d;
  });
  const weeklyData = days.map((d) => {
    const next = new Date(d);
    next.setDate(d.getDate() + 1);
    const reqs = weeklyRequests.filter(
      (r) => r.createdAt >= d && r.createdAt < next
    );
    return {
      day: ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"][(d.getDay() + 1) % 7],
      requests: reqs.length,
      tokensIn: reqs.reduce((sum, r) => sum + (r.tokensIn ?? 0), 0),
      tokensOut: reqs.reduce((sum, r) => sum + (r.tokensOut ?? 0), 0),
    };
  });

  return NextResponse.json({
    metrics: {
      totalStudents,
      totalTeachers,
      totalSchools,
      totalConversations,
      totalAiRequests,
      aiRequestsToday,
      aiErrors,
      totalMissions,
      totalBadges,
      totalQuizzes,
      totalActivities,
      totalDocuments,
      totalKbs,
    },
    providers: providerStats.map((p) => ({
      id: p.id,
      name: p.name,
      kind: p.kind,
      model: p.model,
      isActive: p.isActive,
      priority: p.priority,
      agentsCount: p._count.agents,
      requestsCount: p._count.requests,
      hasKey: !!p.apiKeyEnc,
    })),
    agents: agentStats.map((a) => ({
      id: a.id,
      name: a.name,
      slug: a.slug,
      model: a.model,
      temperature: a.temperature,
      isActive: a.isActive,
      version: a.version,
      conversationsCount: a._count.conversations,
      requestsCount: a._count.requests,
    })),
    recentAudit: recentAudit.map((log) => ({
      id: log.id,
      action: log.action,
      target: log.target,
      actor: log.actor?.name ?? null,
      createdAt: log.createdAt,
    })),
    weeklyData,
    errorRate: totalAiRequests > 0 ? Math.round((aiErrors / totalAiRequests) * 1000) / 10 : 0,
  });
}
