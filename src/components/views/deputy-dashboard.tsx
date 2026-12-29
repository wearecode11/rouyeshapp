"use client";

import * as React from "react";
import {
  ShieldCheck, Users, BookOpen, HeartHandshake, Calendar, Trophy,
  Sparkles, RefreshCw, Megaphone, TrendingUp, Award, Plus, Info,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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

export function DeputyDashboard({ user }: { user: SessionUser }) {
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
  const quranParticipants = dash.quranProgress.length;
  const prayerParticipants = dash.prayerCompletedCount;
  const activitiesCount = dash.missions.length;
  const weeklyTotal = dash.weeklyXp.reduce((s, d) => s + d.xp, 0);
  const maxDay = Math.max(...dash.weeklyXp.map((d) => d.xp), 1);

  return (
    <div dir="rtl" className="p-4 lg:p-6 max-w-7xl mx-auto space-y-5">
      {/* Hero */}
      <Card className="p-5 lg:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-lg bg-secondary flex items-center justify-center shrink-0">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground bg-secondary rounded-full px-2 py-0.5 mb-1">
                <Sparkles className="h-3 w-3" />
                داشبورد معاون پرورشی
              </div>
              <h1 className="text-2xl lg:text-3xl font-bold">سلام {user.name.split(" ")[0]}</h1>
              <p className="text-sm text-muted-foreground mt-1">نمای کلی پرورشی مدرسهٔ شما</p>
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
        <KpiCard icon={<Users className="h-4 w-4" />} label="مجموع دانش‌آموزان" value={toFa(totalStudents)} hint="فعال در رتبه‌بندی" />
        <KpiCard icon={<BookOpen className="h-4 w-4" />} label="مشارکت قرآنی" value={toFa(quranParticipants)} hint="در حال حفظ/خواندن" />
        <KpiCard icon={<HeartHandshake className="h-4 w-4" />} label="یادگیری نماز" value={toFa(prayerParticipants)} hint="درس‌های تکمیل‌شده" />
        <KpiCard icon={<Calendar className="h-4 w-4" />} label="فعالیت‌های فعال" value={toFa(activitiesCount)} hint="مأموریت‌ها و رویدادها" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Weekly chart */}
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
              <h3 className="font-bold">رشد هفتگی دانش‌آموزان</h3>
            </div>
            <Badge variant="secondary" className="text-xs">
              مجموع: {toFa(weeklyTotal)} امتیاز
            </Badge>
          </div>
          <div className="grid grid-cols-7 gap-2 h-40">
            {dash.weeklyXp.map((d, i) => {
              const h = Math.max(8, Math.round((d.xp / maxDay) * 100));
              return (
                <div key={i} className="flex flex-col items-center gap-1">
                  <div className="flex-1 w-full flex items-end">
                    <div
                      className={cn(
                        "w-full rounded-t transition-all",
                        d.xp > 0 ? "bg-foreground" : "bg-secondary"
                      )}
                      style={{ height: `${h}%` }}
                      title={`${d.xp} امتیاز`}
                    />
                  </div>
                  <div className="text-[10px] text-muted-foreground">{d.day}</div>
                  <div className="text-[10px] font-semibold">{toFa(d.xp)}</div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Quick action */}
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <Megaphone className="h-4 w-4 text-muted-foreground" />
            <h3 className="font-bold text-sm">اعلام جدید</h3>
          </div>
          <p className="text-xs text-muted-foreground mb-4">
            برای دانش‌آموزان مدرسه اطلاعیهٔ جدید ثبت کن.
          </p>
          <Button className="w-full gap-1.5" onClick={() => {
            toast({ title: "اعلام ثبت شد", description: "اطلاعیه در نسخهٔ کامل برای دانش‌آموزان نمایش داده خواهد شد." });
          }}>
            <Plus className="h-3.5 w-3.5" />
            ثبت اعلام جدید
          </Button>
          <div className="mt-4 pt-4 border-t">
            <p className="text-[10px] text-muted-foreground mb-2">اعلام‌های اخیر</p>
            {dash.announcements.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-3">اعلانی موجود نیست.</p>
            ) : (
              <div className="space-y-1.5 max-h-32 overflow-y-auto scroll-rouyesh pr-1">
                {dash.announcements.slice(0, 3).map((a: any) => (
                  <div key={a.id} className="rounded-lg bg-secondary p-2">
                    <p className="text-xs font-semibold">{a.title}</p>
                    <p className="text-[10px] text-muted-foreground line-clamp-1">{a.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Top students */}
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-4">
            <Trophy className="h-4 w-4 text-muted-foreground" />
            <h3 className="font-bold">دانش‌آموزان برتر</h3>
            <Badge variant="secondary" className="text-xs">{toFa(dash.leaderboard.length)} نفر</Badge>
          </div>
          {dash.leaderboard.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">هنوز دانش‌آموزی ثبت نشده.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto scroll-rouyesh pr-1">
              {dash.leaderboard.map((s: any, i: number) => (
                <div
                  key={s.id}
                  className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-secondary transition-colors"
                >
                  <div className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0",
                    i < 3 ? "bg-foreground text-background" : "bg-secondary text-muted-foreground"
                  )}>
                    {i < 3 ? <Award className="h-3.5 w-3.5" /> : toFa(i + 1)}
                  </div>
                  <Avatar className="w-8 h-8 border">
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
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Announcements list */}
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-4">
            <Megaphone className="h-4 w-4 text-muted-foreground" />
            <h3 className="font-bold">اطلاعیه‌های اخیر</h3>
            <Badge variant="secondary" className="text-xs">{toFa(dash.announcements.length)}</Badge>
          </div>
          {dash.announcements.length === 0 ? (
            <div className="text-center py-6">
              <div className="inline-flex w-12 h-12 rounded-full bg-secondary items-center justify-center text-muted-foreground mb-2">
                <Megaphone className="h-6 w-6" />
              </div>
              <p className="text-xs text-muted-foreground">اعلانی ثبت نشده.</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto scroll-rouyesh pr-1">
              {dash.announcements.map((a: any) => (
                <div key={a.id} className="rounded-lg border bg-card p-3">
                  <div className="flex items-center justify-between mb-1">
                    <p className="font-semibold text-sm">{a.title}</p>
                    <Badge variant="outline" className="text-[10px]">
                      {a.scope === "SCHOOL" ? "مدرسه" : a.scope === "NATIONAL" ? "کشوری" : a.scope}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2">{a.body}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card className="p-4 bg-secondary">
        <div className="flex items-start gap-2 text-xs text-muted-foreground">
          <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <p>
            داده‌ها بر اساس رتبه‌بندی و داشبورد فعلی محاسبه می‌شود. در نسخهٔ کامل،
            گزارش‌های تفصیلی پرورشی، نگرش دانش‌آموزان و آمار participation در دسترس خواهد بود.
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
