"use client";

import * as React from "react";
import {
  CalendarDays, Users, Flame, MapPin, CheckCircle2, Loader2,
  Search, Sparkles, RefreshCw, X, Inbox,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import type { SessionUser } from "@/hooks/use-session";
import { toFa } from "@/lib/quran-data";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

type Activity = {
  id: string;
  title: string;
  description: string;
  category: string;
  scope: string;
  xpReward: number;
  startDate: string;
  capacity: number | null;
  registered: number;
  isRegistered: boolean;
};

const CATEGORY_LABEL: Record<string, { label: string; emoji: string }> = {
  QURAN:    { label: "قرآن",      emoji: "📖" },
  PRAYER:   { label: "نماز",      emoji: "🕌" },
  CULTURE:  { label: "فرهنگ",     emoji: "🎭" },
  ART:      { label: "هنر",       emoji: "🎨" },
  SPORTS:   { label: "ورزش",      emoji: "⚽" },
  SOCIAL:   { label: "اجتماعی",   emoji: "🤝" },
  FESTIVAL: { label: "جشنواره",   emoji: "🎉" },
  TRIP:     { label: "بازی و سفر", emoji: "🧭" },
  MEETING:  { label: "جلسه",      emoji: "👥" },
  LEARNING: { label: "یادگیری",   emoji: "📚" },
};

const SCOPE_LABEL: Record<string, string> = {
  CLASS: "کلاس",
  SCHOOL: "مدرسه",
  DISTRICT: "ناحیه",
  PROVINCE: "استان",
  NATIONAL: "کشوری",
};

function catMeta(cat: string) {
  return CATEGORY_LABEL[cat] ?? { label: cat, emoji: "✨" };
}
function scopeLabel(s: string) {
  return SCOPE_LABEL[s] ?? s;
}

function formatJalali(dateStr: string): string {
  try {
    return new Intl.DateTimeFormat("fa-IR", { day: "numeric", month: "long", year: "numeric" }).format(new Date(dateStr));
  } catch {
    return dateStr;
  }
}

function relativeOrAbsolute(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = date.getTime() - now.getTime();
  const dayMs = 86400000;
  if (diffMs > 0 && diffMs < dayMs) {
    const hours = Math.round(diffMs / 3600000);
    return hours <= 1 ? "به‌زودی" : `${toFa(hours)} ساعت دیگر`;
  }
  if (diffMs > dayMs) {
    const days = Math.round(diffMs / dayMs);
    if (days < 14) return `${toFa(days)} روز دیگر`;
  }
  return formatJalali(dateStr);
}

export function ActivitiesView({ user }: { user: SessionUser }) {
  void user;
  const [activities, setActivities] = React.useState<Activity[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState<string>("ALL");
  const [query, setQuery] = React.useState("");
  const [pending, setPending] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/activities", { cache: "no-store" });
      if (!res.ok) throw new Error("خطا در دریافت فعالیت‌ها");
      const data = await res.json();
      setActivities(data.activities ?? []);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    refresh();
  }, [refresh]);

  const categories = React.useMemo(() => {
    const set = new Set(activities.map((a) => a.category));
    return ["ALL", ...Array.from(set)];
  }, [activities]);

  const filtered = React.useMemo(() => {
    return activities.filter((a) => {
      if (filter !== "ALL" && a.category !== filter) return false;
      if (query.trim()) {
        const q = query.trim();
        if (!a.title.includes(q) && !a.description.includes(q)) return false;
      }
      return true;
    });
  }, [activities, filter, query]);

  const toggleRegistration = async (act: Activity) => {
    setPending(act.id);
    const action = act.isRegistered ? "unregister" : "register";
    setActivities((prev) =>
      prev.map((a) =>
        a.id === act.id
          ? {
              ...a,
              isRegistered: action === "register",
              registered: Math.max(0, a.registered + (action === "register" ? 1 : -1)),
            }
          : a
      )
    );
    try {
      const res = await fetch("/api/activities", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ activityId: act.id, action }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "خطا در عملیات");
      }
      toast({
        title: action === "register" ? "ثبت‌نام شدید" : "ثبت‌نام لغو شد",
        description: action === "register"
          ? `برای «${act.title}» ثبت‌نام شدید.`
          : `ثبت‌نام برای «${act.title}» لغو شد.`,
      });
    } catch (e) {
      setActivities((prev) =>
        prev.map((a) =>
          a.id === act.id
            ? {
                ...a,
                isRegistered: act.isRegistered,
                registered: act.registered,
              }
            : a
        )
      );
      toast({ title: "خطا", description: (e as Error).message, variant: "destructive" });
    } finally {
      setPending(null);
    }
  };

  return (
    <div dir="rtl" className="p-4 lg:p-6 max-w-7xl mx-auto space-y-5">
      {/* Hero */}
      <Card className="p-5 lg:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground bg-secondary rounded-full px-2 py-0.5 mb-2">
              <Sparkles className="h-3 w-3" />
              رویش
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold">فعالیت‌های پرورشی</h1>
            <p className="text-sm text-muted-foreground mt-1">
              در رویدادهای مدرسه و کشور شرکت کن و امتیاز رشدت را ببر.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={refresh} disabled={loading}>
              <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
              به‌روزرسانی
            </Button>
          </div>
        </div>

        {/* Search */}
        <div className="relative mt-4">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="جستجوی فعالیت…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pr-9"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="پاک‌کردن"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Filter chips */}
        {!loading && activities.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {categories.map((c) => {
              const meta = c === "ALL" ? { label: "همه", emoji: "✨" } : catMeta(c);
              const active = filter === c;
              return (
                <button
                  key={c}
                  onClick={() => setFilter(c)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    active
                      ? "bg-foreground text-background border-foreground"
                      : "bg-card hover:bg-secondary border-border"
                  )}
                >
                  <span>{meta.emoji}</span>
                  {meta.label}
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* Content */}
      {error ? (
        <Card className="p-6 border-destructive/30 bg-destructive/5">
          <p className="text-sm text-destructive">{error}</p>
          <Button size="sm" variant="outline" className="mt-3" onClick={refresh}>
            تلاش دوباره
          </Button>
        </Card>
      ) : loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-56 rounded-lg" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center">
          <div className="inline-flex w-14 h-14 rounded-full bg-secondary items-center justify-center text-muted-foreground mb-3">
            <Inbox className="h-7 w-7" />
          </div>
          <p className="text-sm font-medium">
            {activities.length === 0 ? "فعلاً فعالیتی ثبت نشده." : "موردی با این فیلتر یافت نشد."}
          </p>
          <p className="text-xs text-muted-foreground mt-1">بعداً سر بزن!</p>
          {(filter !== "ALL" || query) && (
            <Button
              size="sm"
              variant="outline"
              className="mt-3"
              onClick={() => { setFilter("ALL"); setQuery(""); }}
            >
              حذف فیلترها
            </Button>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((a) => {
            const cm = catMeta(a.category);
            const sm = scopeLabel(a.scope);
            const capPct = a.capacity ? Math.min(100, Math.round((a.registered / a.capacity) * 100)) : 0;
            const full = a.capacity != null && a.registered >= a.capacity;
            return (
              <Card
                key={a.id}
                className={cn(
                  "group relative p-4 flex flex-col gap-3 transition-colors hover:bg-secondary/40",
                  a.isRegistered && "ring-1 ring-foreground/30"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center text-lg">
                      {cm.emoji}
                    </div>
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{sm}</Badge>
                  </div>
                  <Badge variant="outline" className="gap-1 text-[10px] font-semibold">
                    <Flame className="h-3 w-3" />
                    {toFa(a.xpReward)} امتیاز
                  </Badge>
                </div>

                <div>
                  <h3 className="font-bold text-base leading-tight line-clamp-2">{a.title}</h3>
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{a.description}</p>
                </div>

                {/* Date + location */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3 w-3" />
                    {relativeOrAbsolute(a.startDate)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {sm}
                  </span>
                </div>

                {/* Capacity */}
                {a.capacity != null && (
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        ظرفیت
                      </span>
                      <span className="font-medium">
                        {toFa(a.registered)} / {toFa(a.capacity)}
                      </span>
                    </div>
                    <Progress value={capPct} className="h-1.5" />
                  </div>
                )}

                {/* CTA */}
                <div className="mt-auto pt-1">
                  {a.isRegistered ? (
                    <Button
                      variant="outline"
                      className="w-full gap-1.5"
                      onClick={() => toggleRegistration(a)}
                      disabled={pending === a.id}
                    >
                      {pending === a.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                      ثبت‌نام‌شده · لغو
                    </Button>
                  ) : (
                    <Button
                      className="w-full gap-1.5"
                      onClick={() => toggleRegistration(a)}
                      disabled={pending === a.id || full}
                    >
                      {pending === a.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : full ? (
                        <Users className="h-3.5 w-3.5" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      {full ? "ظرفیت تکمیل است" : "ثبت‌نام"}
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
