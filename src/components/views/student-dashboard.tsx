"use client";

import * as React from "react";
import {
  Flame, Star, TreePine, Target, Trophy, BookOpen, Moon,
  Sparkles, ChevronLeft, TrendingUp, Award, Quote, Lightbulb,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useHashRoute } from "@/hooks/use-hash-route";
import type { SessionUser } from "@/hooks/use-session";
import { toFa } from "@/lib/quran-data";
import { cn } from "@/lib/utils";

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

export function StudentDashboard({ user }: { user: SessionUser }) {
  const { navigate } = useHashRoute();
  const [data, setData] = React.useState<DashboardData | null>(null);
  const [loading, setLoading] = React.useState(true);

  const refresh = React.useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } catch {}
    setLoading(false);
  }, []);

  React.useEffect(() => { refresh(); }, [refresh]);

  if (loading || !data) {
    return (
      <div className="p-6 max-w-6xl mx-auto space-y-4">
        <Skeleton className="h-20" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      </div>
    );
  }

  const greeting = getGreeting();
  const ayah = data.ayahOfTheDay;

  return (
    <div className="p-4 lg:p-6 max-w-6xl mx-auto">
      {/* Greeting */}
      <div className="mb-6 relative overflow-hidden rounded-2xl border bg-gradient-to-br from-emerald-500/10 via-card to-amber-500/5 p-5">
        <div className="absolute -top-10 -left-10 w-32 h-32 rounded-full bg-emerald-400/10 blur-2xl" />
        <div className="relative">
          <p className="text-xs text-muted-foreground">{greeting}</p>
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight mt-0.5">
            سلام {user.name.split(" ")[0]} 👋
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            امروز برای رشدت چه برنامه‌ای داری؟
          </p>
          <Button
            size="sm"
            className="mt-3 gap-1.5 shadow-sm"
            onClick={() => navigate("ai")}
          >
            <Sparkles className="h-3.5 w-3.5" />
            پرسش از یار رشد
          </Button>
        </div>
      </div>

      {/* Stats row — warm cultural accents */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mb-6">
        <StatChip icon={<Flame className="h-3.5 w-3.5" />} label="روز پیاپی" value={toFa(user.streak)} color="from-orange-400/20 to-amber-500/10 text-orange-600 dark:text-orange-300" />
        <StatChip icon={<Star className="h-3.5 w-3.5" />} label="امتیاز" value={toFa(user.xp)} color="from-emerald-400/20 to-teal-500/10 text-emerald-600 dark:text-emerald-300" />
        <StatChip icon={<TreePine className="h-3.5 w-3.5" />} label="رشد من" value={`${toFa(user.growthScore)}٪`} color="from-green-400/20 to-emerald-500/10 text-green-600 dark:text-green-300" />
        <StatChip icon={<Trophy className="h-3.5 w-3.5" />} label="سطح" value={toFa(user.level)} color="from-amber-400/20 to-yellow-500/10 text-amber-600 dark:text-amber-300" />
      </div>

      {/* Level progress */}
      <Card className="p-4 mb-6">
        <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
          <span>پیشرفت تا سطح بعد</span>
          <span>{toFa(data.levelProgress.current)} / {toFa(data.levelProgress.needed)} امتیاز</span>
        </div>
        <Progress value={data.levelProgress.pct} className="h-1.5" />
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left column (2/3) */}
        <div className="lg:col-span-2 space-y-4">
          {/* Today's missions */}
          <Card className="p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold">مأموریت‌های امروز</h2>
                <span className="text-xs text-muted-foreground">{toFa(data.missions.length)}</span>
              </div>
              <Button variant="ghost" size="sm" className="text-xs h-7" onClick={() => navigate("missions")}>
                همه <ChevronLeft className="h-3 w-3" />
              </Button>
            </div>
            {data.missions.length === 0 ? (
              <EmptyMini icon={<Target className="h-6 w-6" />} text="مأموریت فعالی نداری" />
            ) : (
              <div className="space-y-1.5">
                {data.missions.slice(0, 4).map((um: any) => (
                  <button
                    key={um.id}
                    onClick={() => navigate("missions")}
                    className="w-full flex items-center gap-3 rounded-md p-2 hover:bg-secondary text-right transition-colors"
                  >
                    <div className="w-4 h-4 rounded border border-border shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm truncate">{um.mission.title}</div>
                      <div className="text-[11px] text-muted-foreground">+{toFa(um.mission.xpReward)} امتیاز</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Card>

          {/* Weekly XP chart */}
          <Card className="p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold">رشد هفتگی</h2>
              </div>
              <span className="text-xs text-muted-foreground">
                مجموع: {toFa(data.weeklyXp.reduce((s, d) => s + d.xp, 0))} امتیاز
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5 h-24">
              {data.weeklyXp.map((d, i) => {
                const max = Math.max(...data.weeklyXp.map((x) => x.xp), 1);
                const h = Math.max(8, Math.round((d.xp / max) * 100));
                return (
                  <div key={i} className="flex flex-col items-center gap-1">
                    <div className="flex-1 w-full flex items-end">
                      <div
                        className={cn(
                          "w-full rounded-t transition-all",
                          d.xp > 0 ? "bg-gradient-to-t from-primary to-emerald-400" : "bg-secondary"
                        )}
                        style={{ height: `${h}%` }}
                      />
                    </div>
                    <div className="text-[9px] text-muted-foreground">{d.day}</div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Quran progress */}
          <Card className="p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold">پیشرفت قرآنی</h2>
              </div>
              <Button variant="ghost" size="sm" className="text-xs h-7" onClick={() => navigate("quran")}>
                ادامه <ChevronLeft className="h-3 w-3" />
              </Button>
            </div>
            {data.quranProgress.length === 0 ? (
              <EmptyMini icon={<BookOpen className="h-6 w-6" />} text="هنوز سوره‌ای شروع نکرده‌ای" />
            ) : (
              <div className="space-y-2">
                {data.quranProgress.map((p: any) => {
                  const pct = Math.round((p.lastAyah / p.ayahCount) * 100);
                  return (
                    <div key={p.surahId}>
                      <div className="flex items-center justify-between mb-1 text-xs">
                        <span>سورهٔ {p.surahName}</span>
                        <span className="text-muted-foreground">{toFa(p.lastAyah)}/{toFa(p.ayahCount)} • {toFa(pct)}٪</span>
                      </div>
                      <Progress value={pct} className="h-1" />
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Recent activity */}
          <Card className="p-4">
            <h2 className="text-sm font-semibold mb-3">فعالیت‌های اخیر</h2>
            <div className="space-y-0.5 max-h-48 overflow-y-auto scroll-rouyesh">
              {data.recentXp.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-3">هنوز فعالیتی ثبت نشده.</p>
              ) : (
                data.recentXp.map((tx: any) => (
                  <div key={tx.id} className="flex items-center gap-2 py-1.5 px-1 rounded hover:bg-secondary/60">
                    <span className="text-[10px] font-medium text-muted-foreground">+{toFa(tx.amount)}</span>
                    <span className="flex-1 text-xs">{tx.reason}</span>
                    <span className="text-[10px] text-muted-foreground">{timeAgo(tx.createdAt)}</span>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>

        {/* Right column (1/3) */}
        <div className="space-y-4">
          {/* Ayah of the day */}
          {ayah && (
            <Card className="p-4">
              <div className="flex items-center gap-1.5 mb-2">
                <Quote className="h-3 w-3 text-muted-foreground" />
                <h3 className="text-xs font-medium text-muted-foreground">آیهٔ امروز</h3>
              </div>
              <div className="ayah-text text-lg text-center leading-loose py-2" dir="rtl">
                {ayah.text}
              </div>
              <div className="text-center text-xs text-muted-foreground mb-3">
                {ayah.translationFa}
              </div>
              <Button variant="outline" size="sm" className="w-full text-xs h-8" onClick={() => navigate("quran")}>
                <Sparkles className="h-3 w-3 ml-1" />
                تفسیر این آیه
              </Button>
            </Card>
          )}

          {/* AI suggestion */}
          <Card className="p-4">
            <div className="flex items-center gap-1.5 mb-2">
              <Lightbulb className="h-3 w-3 text-muted-foreground" />
              <h3 className="text-xs font-medium text-muted-foreground">پیشنهاد یار رشد</h3>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              امروز ۵ دقیقه دربارهٔ یک هدف کوچک برای این هفته فکر کن و آن را یادداشت کن.
            </p>
            <Button variant="ghost" size="sm" className="mt-2 text-xs h-7" onClick={() => navigate("ai")}>
              گفتگو با یار رشد
              <ChevronLeft className="h-3 w-3" />
            </Button>
          </Card>

          {/* Prayer progress */}
          <Card className="p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <Moon className="h-3 w-3 text-muted-foreground" />
                <h3 className="text-xs font-medium text-muted-foreground">نماز من</h3>
              </div>
              <Button variant="ghost" size="sm" className="text-xs h-6" onClick={() => navigate("prayer")}>
                ادامه
              </Button>
            </div>
            <div className="text-center py-2">
              <div className="text-2xl font-bold">{toFa(data.prayerCompletedCount)}</div>
              <div className="text-[10px] text-muted-foreground mt-0.5">درس تکمیل‌شده</div>
            </div>
          </Card>

          {/* Badges */}
          <Card className="p-4">
            <div className="flex items-center gap-1.5 mb-3">
              <Award className="h-3 w-3 text-muted-foreground" />
              <h3 className="text-xs font-medium text-muted-foreground">نشان‌های من</h3>
            </div>
            {data.badges.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-2">هنوز نشان‌ای کسب نکرده‌ای.</p>
            ) : (
              <div className="grid grid-cols-4 gap-1.5">
                {data.badges.slice(0, 8).map((ub: any) => (
                  <div
                    key={ub.id}
                    className="aspect-square rounded-md bg-secondary flex items-center justify-center text-base"
                    title={ub.badge.name}
                  >
                    {iconForBadge(ub.badge.icon)}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Leaderboard */}
          <Card className="p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1.5">
                <Trophy className="h-3 w-3 text-muted-foreground" />
                <h3 className="text-xs font-medium text-muted-foreground">برترین‌ها</h3>
              </div>
              <Button variant="ghost" size="sm" className="text-xs h-6" onClick={() => navigate("competitions")}>
                همه
              </Button>
            </div>
            <div className="space-y-0.5">
              {data.leaderboard.slice(0, 5).map((u: any, i: number) => (
                <div key={u.id} className="flex items-center gap-2 py-1 px-1 rounded hover:bg-secondary/60">
                  <span className="w-4 text-[10px] text-muted-foreground">{toFa(i + 1)}</span>
                  <span className="flex-1 text-xs truncate">{u.name}</span>
                  <span className="text-[11px] font-medium">{toFa(u.xp)}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* Announcements */}
          {data.announcements.length > 0 && (
            <Card className="p-4">
              <h3 className="text-xs font-medium text-muted-foreground mb-2">اعلان‌ها</h3>
              <div className="space-y-1.5 max-h-32 overflow-y-auto scroll-rouyesh">
                {data.announcements.map((a: any) => (
                  <div key={a.id} className="rounded-md bg-secondary/60 p-2">
                    <div className="text-xs font-medium">{a.title}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">{a.body}</div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function StatChip({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string; color?: string }) {
  return (
    <div className={cn("rounded-lg border p-3 bg-gradient-to-br", color || "from-secondary/60 to-secondary/20")}>
      <div className="flex items-center gap-1.5 text-[10px] opacity-80 mb-1">
        {icon}
        <span>{label}</span>
      </div>
      <div className="text-xl font-bold">{value}</div>
    </div>
  );
}

function EmptyMini({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="text-center py-6">
      <div className="inline-flex w-10 h-10 rounded-full bg-secondary items-center justify-center text-muted-foreground mb-2">
        {icon}
      </div>
      <p className="text-xs text-muted-foreground">{text}</p>
    </div>
  );
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 5) return "شب بخیر";
  if (h < 12) return "صبح بخیر";
  if (h < 17) return "ظهر بخیر";
  if (h < 20) return "عصر بخیر";
  return "شب بخیر";
}

function timeAgo(dateStr: string): string {
  const date = new Date(dateStr);
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (minutes < 1) return "همین الان";
  if (minutes < 60) return `${toFa(minutes)} دقیقه پیش`;
  if (hours < 24) return `${toFa(hours)} ساعت پیش`;
  return `${toFa(days)} روز پیش`;
}

function iconForBadge(iconName: string): string {
  const map: Record<string, string> = {
    "footprints": "👣",
    "book-open": "📖",
    "sparkles": "✨",
    "flame": "🔥",
    "palette": "🎨",
    "graduation-cap": "🎓",
    "award": "🏆",
    "heart-handshake": "🤝",
  };
  return map[iconName] ?? "🏅";
}
