"use client";

import * as React from "react";
import {
  Bell, CheckCheck, RefreshCw, Trophy, Sparkles, Target, Megaphone,
  Brain, Award, Calendar, Inbox, Loader2,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { SessionUser } from "@/hooks/use-session";
import { toFa } from "@/lib/quran-data";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

type Notif = {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
};

const TYPE_META: Record<string, { label: string; icon: React.ReactNode }> = {
  MISSION:      { label: "مأموریت",   icon: <Target className="h-4 w-4" /> },
  ACHIEVEMENT:  { label: "دستاورد",   icon: <Award className="h-4 w-4" /> },
  COMPETITION:  { label: "مسابقه",   icon: <Trophy className="h-4 w-4" /> },
  ANNOUNCEMENT: { label: "اطلاعیه",   icon: <Megaphone className="h-4 w-4" /> },
  AI:           { label: "هوش مصنوعی", icon: <Brain className="h-4 w-4" /> },
  SCHOOL:       { label: "مدرسه",     icon: <Bell className="h-4 w-4" /> },
  SYSTEM:       { label: "سیستم",     icon: <Bell className="h-4 w-4" /> },
};

function typeMeta(t: string) {
  return TYPE_META[t] ?? TYPE_META.SYSTEM;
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

export function NotificationsView({ user }: { user: SessionUser }) {
  void user;
  const [notifs, setNotifs] = React.useState<Notif[]>([]);
  const [unread, setUnread] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [markingAll, setMarkingAll] = React.useState(false);
  const [markingOne, setMarkingOne] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) throw new Error("خطا در دریافت اعلان‌ها");
      const data = await res.json();
      setNotifs(data.notifications ?? []);
      setUnread(data.unread ?? 0);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    refresh();
  }, [refresh]);

  const markAllRead = async () => {
    setMarkingAll(true);
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      if (!res.ok) throw new Error("خطا");
      setNotifs((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnread(0);
      toast({ title: "همهٔ اعلان‌ها خوانده شدند" });
    } catch (e) {
      toast({ title: "خطا", description: (e as Error).message, variant: "destructive" });
    } finally {
      setMarkingAll(false);
    }
  };

  const markOneRead = async (id: string) => {
    setMarkingOne(id);
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) throw new Error("خطا");
      setNotifs((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnread((u) => Math.max(0, u - 1));
    } catch {
      // silent
    } finally {
      setMarkingOne(null);
    }
  };

  const onNotifClick = (n: Notif) => {
    if (!n.isRead) markOneRead(n.id);
    if (n.link) {
      const target = n.link.startsWith("#") ? n.link.slice(1) : n.link;
      window.location.hash = target;
    }
  };

  return (
    <div dir="rtl" className="p-4 lg:p-6 max-w-3xl mx-auto space-y-5">
      {/* Hero */}
      <Card className="p-5 lg:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground bg-secondary rounded-full px-2 py-0.5 mb-2">
              <Bell className="h-3 w-3" />
              رویش
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold flex items-center gap-2">
              اعلان‌ها
              {unread > 0 && (
                <span className="inline-flex items-center justify-center min-w-6 h-6 px-1.5 rounded-full bg-foreground text-background text-xs font-bold">
                  {toFa(unread)}
                </span>
              )}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              جدیدترین اخبار رویش، دستاوردها و یادآوری‌ها.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={refresh} disabled={loading}>
              <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
              به‌روزرسانی
            </Button>
            <Button
              size="sm"
              className="gap-1.5"
              onClick={markAllRead}
              disabled={markingAll || unread === 0}
            >
              {markingAll ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCheck className="h-3.5 w-3.5" />}
              علامت‌گذاری همه
            </Button>
          </div>
        </div>
      </Card>

      {/* Content */}
      {error ? (
        <Card className="p-6 border-destructive/30 bg-destructive/5">
          <p className="text-sm text-destructive">{error}</p>
          <Button size="sm" variant="outline" className="mt-3" onClick={refresh}>تلاش دوباره</Button>
        </Card>
      ) : loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-lg" />)}
        </div>
      ) : notifs.length === 0 ? (
        <Card className="p-10 text-center">
          <div className="inline-flex w-14 h-14 rounded-full bg-secondary items-center justify-center text-muted-foreground mb-3">
            <Inbox className="h-7 w-7" />
          </div>
          <p className="text-sm font-medium">اعلان جدیدی نداری</p>
          <p className="text-xs text-muted-foreground mt-1">وقتی اتفاقی بیفتد، اینجا به تو خبر می‌دهیم.</p>
        </Card>
      ) : (
        <div className="space-y-2">
          {notifs.map((n) => {
            const tm = typeMeta(n.type);
            return (
              <Card
                key={n.id}
                className={cn(
                  "relative p-3 cursor-pointer transition-colors hover:bg-secondary/60",
                  !n.isRead && "border-r-4 border-r-foreground bg-secondary/40"
                )}
                onClick={() => onNotifClick(n)}
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-secondary flex items-center justify-center shrink-0">
                    {tm.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-sm truncate">{n.title}</p>
                      {!n.isRead && (
                        <span className="w-2 h-2 rounded-full bg-foreground shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{n.body}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{tm.label}</Badge>
                      <span className="text-[10px] text-muted-foreground inline-flex items-center gap-0.5">
                        <Calendar className="h-2.5 w-2.5" />
                        {timeAgo(n.createdAt)}
                      </span>
                      {n.link && (
                        <span className="text-[10px] font-medium mr-auto inline-flex items-center gap-0.5">
                          مشاهده ←
                          <Sparkles className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </div>
                  </div>
                  {!n.isRead && markingOne === n.id && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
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
