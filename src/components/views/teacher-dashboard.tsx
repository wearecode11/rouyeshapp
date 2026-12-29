"use client";

import * as React from "react";
import {
  GraduationCap, Users, Brain, Sparkles, Trophy, RefreshCw,
  PencilRuler, ClipboardList, Megaphone, ArrowLeft, Award,
  Star, Target, BookOpen, ClipboardCheck, ChevronLeft, Info,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useHashRoute } from "@/hooks/use-hash-route";
import type { SessionUser } from "@/hooks/use-session";
import { toFa } from "@/lib/quran-data";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

type DashboardData = {
  user: SessionUser;
  levelProgress: { current: number; needed: number; pct: number };
  missions: any[];
  badges: any[];
  recentXp: any[];
  notifications: any[];
  ayahOfTheDay: any;
  quranProgress: any[];
  announcements: any[];
  leaderboard: any[];
  weeklyXp: { day: string; xp: number }[];
  prayerCompletedCount: number;
  isStaff: boolean;
};

export function TeacherDashboard({ user }: { user: SessionUser }) {
  const { navigate } = useHashRoute();
  const [dash, setDash] = React.useState<DashboardData | null>(null);
  const [loading, setLoading] = React.useState(true);

  const refresh = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.ok) setDash(await res.json());
    } catch {} finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { refresh(); }, [refresh]);

  if (loading || !dash) {
    return (
      <div className="p-4 lg:p-6 space-y-4">
        <Skeleton className="h-24 rounded-lg" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-lg" />)}
        </div>
        <Skeleton className="h-72 rounded-lg" />
      </div>
    );
  }

  const totalStudents = dash.leaderboard.length;
  const myStudents = dash.leaderboard;
  const totalXpGiven = dash.recentXp.reduce((s, tx) => s + Math.abs(tx.amount), 0);
  const recentAiQueries = dash.notifications.filter((n: any) => n.type === "AI").length;
  const activeMissions = dash.missions.length;
  const totalBadges = dash.badges.length;
  const classAvg = myStudents.length > 0
    ? Math.round(myStudents.reduce((s: number, u: any) => s + (u.xp ?? 0), 0) / myStudents.length)
    : 0;

  return (
    <div dir="rtl" className="p-4 lg:p-6 max-w-7xl mx-auto space-y-5">
      {/* Hero */}
      <Card className="p-5 lg:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-lg bg-secondary flex items-center justify-center shrink-0">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground bg-secondary rounded-full px-2 py-0.5 mb-1">
                <Sparkles className="h-3 w-3" />
                داشبورد معلم
              </div>
              <h1 className="text-2xl lg:text-3xl font-bold">سلام {user.name.split(" ")[0]}</h1>
              <p className="text-sm text-muted-foreground mt-1">بررسی وضعیت کلاس و دانش‌آموزانت</p>
            </div>
          </div>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={refresh}>
            <RefreshCw className="h-3.5 w-3.5" />
            به‌روزرسانی
          </Button>
        </div>
      </Card>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard icon={<Users className="h-4 w-4" />} label="دانش‌آموزان من" value={toFa(totalStudents)} hint="بر اساس رتبه‌بندی" />
        <KpiCard icon={<Star className="h-4 w-4" />} label="میانگین امتیاز کلاس" value={toFa(classAvg)} hint="XP میانگین" />
        <KpiCard icon={<Trophy className="h-4 w-4" />} label="امتیاز اهدایی" value={toFa(totalXpGiven)} hint="در فعالیت‌های اخیر" />
        <KpiCard icon={<Brain className="h-4 w-4" />} label="پرسش‌های AI اخیر" value={toFa(recentAiQueries)} hint="هوش مصنوعی" />
      </div>

      {/* Quick actions */}
      <Card className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="h-4 w-4 text-muted-foreground" />
          <h3 className="font-bold text-sm">اقدامات سریع</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <QuickAction
            icon={<ClipboardList className="h-4 w-4" />}
            label="ساخت آزمون"
            desc="آزمون کلاسی بساز"
            onClick={() => {
              toast({ title: "به‌زودی", description: "ساخت آزمون در نسخهٔ کامل فعال خواهد بود." });
            }}
          />
          <QuickAction
            icon={<PencilRuler className="h-4 w-4" />}
            label="باز کردن تخته"
            desc="تخته هوشمند"
            onClick={() => navigate("whiteboard")}
          />
          <QuickAction
            icon={<Megaphone className="h-4 w-4" />}
            label="اعلام مدرسه"
            desc="اطلاعیه برای کلاس/مدرسه"
            onClick={() => {
              toast({ title: "به‌زودی", description: "ثبت اطلاعیه در نسخهٔ کامل فعال خواهد بود." });
            }}
          />
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Students leaderboard */}
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-muted-foreground" />
              <h3 className="font-bold">دانش‌آموزان برتر کلاس</h3>
              <Badge variant="secondary">{toFa(myStudents.length)} نفر</Badge>
            </div>
            <Button variant="ghost" size="sm" className="text-xs" onClick={() => navigate("competitions")}>
              همه <ChevronLeft className="h-3 w-3" />
            </Button>
          </div>
          {myStudents.length === 0 ? (
            <div className="text-center py-8">
              <div className="inline-flex w-14 h-14 rounded-full bg-secondary items-center justify-center text-muted-foreground mb-3">
                <Users className="h-7 w-7" />
              </div>
              <p className="text-sm text-muted-foreground">هنوز دانش‌آموزی ثبت نشده.</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto scroll-rouyesh pr-1">
              {myStudents.map((s: any, i: number) => (
                <div
                  key={s.id}
                  className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-secondary transition-colors"
                >
                  <div className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0",
                    i < 3 ? "bg-foreground text-background" : "bg-secondary text-muted-foreground"
                  )}>
                    {i < 3 ? <Trophy className="h-3.5 w-3.5" /> : toFa(i + 1)}
                  </div>
                  <Avatar className="w-9 h-9 border">
                    <AvatarFallback className="text-xs bg-secondary">
                      {s.name?.split(" ").slice(0, 2).map((p: string) => p[0]).join("")}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{s.name}</p>
                    <p className="text-[11px] text-muted-foreground">سطح {toFa(s.level ?? 1)}</p>
                  </div>
                  <div className="text-left">
                    <p className="text-sm font-bold">{toFa(s.xp ?? 0)}</p>
                    <p className="text-[10px] text-muted-foreground">امتیاز</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Class overview */}
        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <ClipboardCheck className="h-4 w-4 text-muted-foreground" />
              <h3 className="font-bold text-sm">نمای کلاس</h3>
            </div>
            <div className="space-y-3">
              <OverviewRow icon={<Target className="h-3.5 w-3.5" />} label="مأموریت‌های فعال" value={`${toFa(activeMissions)} مأموریت`} pct={Math.min(100, activeMissions * 10)} />
              <OverviewRow icon={<Award className="h-3.5 w-3.5" />} label="نشان‌های اهدایی" value={`${toFa(totalBadges)} نشان`} pct={Math.min(100, totalBadges * 10)} />
              <OverviewRow icon={<BookOpen className="h-3.5 w-3.5" />} label="پیشرفت قرآنی کلاس" value={`${toFa(dash.quranProgress.length)} سوره`} pct={Math.min(100, dash.quranProgress.length * 15)} />
              <OverviewRow icon={<Brain className="h-3.5 w-3.5" />} label="آزمون‌های گرفته‌شده" value={`${toFa(dash.prayerCompletedCount)} آزمون`} pct={Math.min(100, dash.prayerCompletedCount * 12)} />
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <Megaphone className="h-4 w-4 text-muted-foreground" />
              <h3 className="font-bold text-sm">اعلان‌های مدرسه</h3>
            </div>
            {dash.announcements.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">اعلانی موجود نیست.</p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto scroll-rouyesh pr-1">
                {dash.announcements.slice(0, 4).map((a: any) => (
                  <div key={a.id} className="rounded-lg bg-secondary p-2.5">
                    <p className="text-xs font-semibold">{a.title}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">{a.body}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <Card className="p-4 bg-secondary">
        <div className="flex items-start gap-2 text-xs text-muted-foreground">
          <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <p>
            داده‌های این داشبورد بر اساس اطلاعات کاربر فعلی و رتبه‌بندی نمایش داده می‌شود.
            در نسخهٔ کامل، امکانات اختصاصی معلم شامل مدیریت کلاس، ارجاع مأموریت و گزارش‌های تفصیلی فعال خواهد بود.
          </p>
        </div>
      </Card>
    </div>
  );
}

function KpiCard({ icon, label, value, hint }: { icon: React.ReactNode; label: string; value: string; hint?: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground mb-2">
        {icon}
        <span>{label}</span>
      </div>
      <div className="text-2xl font-bold">{value}</div>
      {hint && <div className="text-[10px] text-muted-foreground mt-0.5">{hint}</div>}
    </Card>
  );
}

function QuickAction({ icon, label, desc, onClick }: { icon: React.ReactNode; label: string; desc: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="text-right flex items-center gap-3 rounded-lg border bg-card hover:bg-secondary p-3 transition-colors"
    >
      <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm">{label}</p>
        <p className="text-[11px] text-muted-foreground truncate">{desc}</p>
      </div>
      <ArrowLeft className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
    </button>
  );
}

function OverviewRow({ icon, label, value, pct }: { icon: React.ReactNode; label: string; value: string; pct: number }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs text-muted-foreground inline-flex items-center gap-1">{icon}{label}</span>
        <span className="text-xs font-semibold">{value}</span>
      </div>
      <Progress value={pct} className="h-1.5" />
    </div>
  );
}
