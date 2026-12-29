"use client";

import * as React from "react";
import {
  Trophy, Medal, Award, Crown, Loader2, ShieldCheck,
  Sparkles, Brain, RefreshCw, ScrollText, CheckCircle2, XCircle, TrendingUp,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { SessionUser } from "@/hooks/use-session";
import { toFa } from "@/lib/quran-data";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

type LeaderUser = {
  id: string; name: string; xp: number; level: number; rank: number;
  avatarUrl: string | null; scope?: string;
};

type LeaderData = {
  school: LeaderUser[];
  province: LeaderUser[];
  national: LeaderUser[];
  myRank: { scope: string; rank: number; total: number }[];
};

type Activity = {
  id: string; title: string; description: string; category: string;
  scope: string; xpReward: number; startDate: string;
  capacity: number | null; registered: number; isRegistered: boolean;
};

type Quiz = {
  id: string; title: string; description?: string | null;
  category: string; difficulty: string; questionCount: number;
};

const COMP_CATEGORIES = ["QURAN", "ART", "SPORTS", "CULTURE"];

const CATEGORY_LABEL: Record<string, string> = {
  QURAN: "قرآن",
  ART: "هنر",
  SPORTS: "ورزش",
  CULTURE: "فرهنگ",
};

const CATEGORY_EMOJI: Record<string, string> = {
  QURAN: "📖",
  ART: "🎨",
  SPORTS: "⚽",
  CULTURE: "🎭",
};

const SCOPE_LABEL: Record<string, string> = {
  CLASS: "کلاسی", SCHOOL: "مدرسه‌ای", DISTRICT: "ناحیه‌ای", PROVINCE: "استانی", NATIONAL: "کشوری",
};

function catLabel(c: string) {
  return CATEGORY_LABEL[c] ?? c;
}
function catEmoji(c: string) {
  return CATEGORY_EMOJI[c] ?? "✨";
}

function relativeDate(dateStr: string): string {
  try {
    return new Intl.DateTimeFormat("fa-IR", { day: "numeric", month: "long" }).format(new Date(dateStr));
  } catch {
    return dateStr;
  }
}

function rankIcon(rank: number) {
  if (rank === 1) return <Crown className="h-4 w-4" />;
  if (rank === 2) return <Medal className="h-4 w-4" />;
  if (rank === 3) return <Award className="h-4 w-4" />;
  return <span className="text-xs font-bold">{toFa(rank)}</span>;
}

function maskName(name: string, scope: string): string {
  if (scope === "province" || scope === "national") {
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 1) + "****";
    return `${parts[0]} ${parts[1].slice(0, 1)}.`;
  }
  return name;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return (parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "");
}

export function CompetitionsView({ user }: { user: SessionUser }) {
  const [tab, setTab] = React.useState<"competitions" | "leaderboard">("competitions");
  const [activities, setActivities] = React.useState<Activity[]>([]);
  const [quizzes, setQuizzes] = React.useState<Quiz[]>([]);
  const [leader, setLeader] = React.useState<LeaderData | null>(null);
  const [loadingActs, setLoadingActs] = React.useState(true);
  const [loadingQuiz, setLoadingQuiz] = React.useState(true);
  const [loadingLeader, setLoadingLeader] = React.useState(false);
  const [pending, setPending] = React.useState<string | null>(null);

  const [quizAttempt, setQuizAttempt] = React.useState<Quiz | null>(null);
  const [answers, setAnswers] = React.useState<number[]>([]);
  const [submitting, setSubmitting] = React.useState(false);
  const [result, setResult] = React.useState<{ score: number; total: number; passed: boolean; xp: number } | null>(null);

  const loadActivities = React.useCallback(async () => {
    setLoadingActs(true);
    try {
      const res = await fetch("/api/activities", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setActivities((data.activities ?? []).filter((a: Activity) => COMP_CATEGORIES.includes(a.category)));
      }
    } catch {} finally {
      setLoadingActs(false);
    }
  }, []);

  const loadQuizzes = React.useCallback(async () => {
    setLoadingQuiz(true);
    try {
      const res = await fetch("/api/quiz", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setQuizzes(data.quizzes ?? []);
      }
    } catch {} finally {
      setLoadingQuiz(false);
    }
  }, []);

  const loadLeader = React.useCallback(async () => {
    setLoadingLeader(true);
    try {
      const res = await fetch("/api/leaderboard", { cache: "no-store" });
      if (res.ok) {
        setLeader(await res.json());
      }
    } catch {} finally {
      setLoadingLeader(false);
    }
  }, []);

  React.useEffect(() => {
    loadActivities();
    loadQuizzes();
  }, [loadActivities, loadQuizzes]);

  React.useEffect(() => {
    if (tab === "leaderboard" && !leader) loadLeader();
  }, [tab, leader, loadLeader]);

  const toggleRegister = async (act: Activity) => {
    setPending(act.id);
    const action = act.isRegistered ? "unregister" : "register";
    setActivities((prev) =>
      prev.map((a) =>
        a.id === act.id
          ? { ...a, isRegistered: action === "register", registered: Math.max(0, a.registered + (action === "register" ? 1 : -1)) }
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
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error ?? "خطا");
      }
      toast({ title: action === "register" ? "ثبت‌نام شدید" : "لغو شد" });
    } catch (e) {
      setActivities((prev) =>
        prev.map((a) => (a.id === act.id ? { ...a, isRegistered: act.isRegistered, registered: act.registered } : a))
      );
      toast({ title: "خطا", description: (e as Error).message, variant: "destructive" });
    } finally {
      setPending(null);
    }
  };

  const openQuiz = (q: Quiz) => {
    setQuizAttempt(q);
    setAnswers(new Array(q.questionCount).fill(-1));
    setResult(null);
  };

  const submitQuiz = async () => {
    if (!quizAttempt) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/quiz", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ quizId: quizAttempt.id, userId: user.id, answers }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "خطا در ارسال آزمون");
      setResult({ score: data.score, total: data.total, passed: data.passed, xp: data.xp ?? 0 });
      toast({
        title: data.passed ? "آزمون موفق!" : "آزمون ثبت شد",
        description: `امتیاز: ${toFa(data.score)} از ${toFa(data.total)} · ${toFa(data.xp ?? 0)} امتیاز`,
      });
    } catch (e) {
      toast({ title: "خطا", description: (e as Error).message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div dir="rtl" className="p-4 lg:p-6 max-w-7xl mx-auto space-y-5">
      {/* Hero */}
      <Card className="p-5 lg:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground bg-secondary rounded-full px-2 py-0.5 mb-2">
              <Trophy className="h-3 w-3" />
              رویش
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold">مسابقات و رتبه‌بندی</h1>
            <p className="text-sm text-muted-foreground mt-1">
              در مسابقات شرکت کن و جایگاهت را در رتبه‌بندی ببین.
            </p>
          </div>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => { loadActivities(); loadQuizzes(); if (tab === "leaderboard") loadLeader(); }}>
            <RefreshCw className="h-3.5 w-3.5" />
            به‌روزرسانی
          </Button>
        </div>
      </Card>

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
        <TabsList className="w-full max-w-xs">
          <TabsTrigger value="competitions" className="gap-1.5">
            <Trophy className="h-4 w-4" />
            مسابقات
          </TabsTrigger>
          <TabsTrigger value="leaderboard" className="gap-1.5">
            <TrendingUp className="h-4 w-4" />
            رتبه‌بندی
          </TabsTrigger>
        </TabsList>

        {/* Competitions Tab */}
        <TabsContent value="competitions" className="space-y-5 mt-4">
          {/* Quick quiz challenges */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-lg bg-secondary flex items-center justify-center">
                  <Brain className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-bold">آزمون‌های سریع</h3>
                  <p className="text-[11px] text-muted-foreground">چند دقیقه وقت بگذار و امتیاز بگیر</p>
                </div>
              </div>
              <Badge variant="secondary" className="text-xs">{toFa(quizzes.length)} آزمون</Badge>
            </div>
            {loadingQuiz ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-lg" />)}
              </div>
            ) : quizzes.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">آزمونی موجود نیست.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {quizzes.slice(0, 6).map((q) => (
                  <button
                    key={q.id}
                    onClick={() => openQuiz(q)}
                    className="text-right rounded-lg border border-border bg-card hover:bg-secondary p-3 transition-colors"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <Badge variant="secondary" className="text-[10px]">
                        {toFa(q.questionCount)} پرسش
                      </Badge>
                      <Badge variant="outline" className="text-[10px]">
                        {q.difficulty === "EASY" ? "آسان" : q.difficulty === "HARD" ? "سخت" : "متوسط"}
                      </Badge>
                    </div>
                    <p className="font-semibold text-sm line-clamp-1">{q.title}</p>
                    {q.description && <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">{q.description}</p>}
                    <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium">
                      <Sparkles className="h-3 w-3" />
                      شروع آزمون
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Card>

          {/* Competition activities */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Trophy className="h-4 w-4 text-muted-foreground" />
              <h3 className="font-bold">مسابقات فعال</h3>
              <Badge variant="secondary" className="text-xs">{toFa(activities.length)}</Badge>
            </div>
            {loadingActs ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-52 rounded-lg" />)}
              </div>
            ) : activities.length === 0 ? (
              <Card className="p-10 text-center">
                <div className="inline-flex w-14 h-14 rounded-full bg-secondary items-center justify-center text-muted-foreground mb-3">
                  <Trophy className="h-7 w-7" />
                </div>
                <p className="text-sm font-medium">فعلاً مسابقه‌ای فعال نیست.</p>
                <p className="text-xs text-muted-foreground mt-1">بعداً سر بزن!</p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {activities.map((a) => (
                  <Card key={a.id} className={cn("p-4 flex flex-col gap-3", a.isRegistered && "ring-1 ring-foreground/30")}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center text-lg">
                          {catEmoji(a.category)}
                        </div>
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{catLabel(a.category)}</Badge>
                      </div>
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0">{SCOPE_LABEL[a.scope] ?? a.scope}</Badge>
                    </div>
                    <div>
                      <h3 className="font-bold text-base leading-tight line-clamp-1">{a.title}</h3>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{a.description}</p>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                      <ScrollText className="h-3 w-3" />
                      {relativeDate(a.startDate)}
                      <span className="opacity-50">·</span>
                      <span className="font-semibold text-foreground">+{toFa(a.xpReward)} امتیاز</span>
                    </div>
                    {a.capacity != null && (
                      <div className="text-[11px] text-muted-foreground">
                        ظرفیت: {toFa(a.registered)} / {toFa(a.capacity)}
                      </div>
                    )}
                    <div className="mt-auto">
                      {a.isRegistered ? (
                        <Button variant="outline" className="w-full gap-1.5" onClick={() => toggleRegister(a)} disabled={pending === a.id}>
                          {pending === a.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                          ثبت‌نام‌شده · لغو
                        </Button>
                      ) : (
                        <Button className="w-full gap-1.5" onClick={() => toggleRegister(a)} disabled={pending === a.id}>
                          {pending === a.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trophy className="h-3.5 w-3.5" />}
                          ثبت‌نام در مسابقه
                        </Button>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        {/* Leaderboard Tab */}
        <TabsContent value="leaderboard" className="mt-4">
          <Leaderboard leader={leader} loading={loadingLeader} userId={user.id} onRetry={loadLeader} />
        </TabsContent>
      </Tabs>

      {/* Quiz attempt dialog */}
      <Dialog open={!!quizAttempt} onOpenChange={(o) => !o && setQuizAttempt(null)}>
        <DialogContent className="max-w-lg" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Brain className="h-4 w-4" />
              {quizAttempt?.title}
            </DialogTitle>
          </DialogHeader>

          {result ? (
            <div className="py-4 text-center">
              {result.passed ? (
                <div className="inline-flex w-16 h-16 rounded-full bg-secondary items-center justify-center mb-3">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
              ) : (
                <div className="inline-flex w-16 h-16 rounded-full bg-secondary items-center justify-center mb-3">
                  <XCircle className="h-8 w-8 text-muted-foreground" />
                </div>
              )}
              <h3 className="font-bold text-lg">{result.passed ? "آفرین!" : "تلاش خوبی بود"}</h3>
              <p className="text-sm text-muted-foreground mt-1">
                امتیاز: <span className="font-bold text-foreground">{toFa(result.score)} از {toFa(result.total)}</span>
              </p>
              <p className="text-xs text-muted-foreground mt-2">
                {toFa(result.xp)} امتیاز رشد دریافت کردی
              </p>
              <Button className="mt-4" onClick={() => setQuizAttempt(null)}>بستن</Button>
            </div>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                {quizAttempt?.description ?? "آزمون کوتاه برای سنجش یادگیری."}
              </p>
              <div className="rounded-lg bg-secondary p-3 text-xs text-muted-foreground space-y-1">
                <div>تعداد پرسش: <span className="font-semibold text-foreground">{toFa(quizAttempt?.questionCount ?? 0)}</span></div>
                <div>سختی: <span className="font-semibold text-foreground">{quizAttempt?.difficulty === "EASY" ? "آسان" : quizAttempt?.difficulty === "HARD" ? "سخت" : "متوسط"}</span></div>
                <div>پاس‌نمره: <span className="font-semibold text-foreground">۶۰٪</span> برای قبولی</div>
              </div>
              <div className="space-y-3 max-h-[50vh] overflow-y-auto scroll-rouyesh pr-1">
                {Array.from({ length: quizAttempt?.questionCount ?? 0 }).map((_, i) => (
                  <div key={i} className="rounded-lg border p-3">
                    <p className="font-medium text-sm mb-2">پرسش {toFa(i + 1)}</p>
                    <RadioGroup
                      value={String(answers[i] ?? -1)}
                      onValueChange={(v) => {
                        setAnswers((prev) => {
                          const next = [...prev];
                          next[i] = parseInt(v, 10);
                          return next;
                        });
                      }}
                    >
                      {["گزینه ۱", "گزینه ۲", "گزینه ۳", "گزینه ۴"].map((opt, oi) => (
                        <div key={oi} className="flex items-center gap-2 py-1">
                          <RadioGroupItem value={String(oi)} id={`q-${i}-o-${oi}`} />
                          <Label htmlFor={`q-${i}-o-${oi}`} className="text-sm font-normal cursor-pointer">{opt}</Label>
                        </div>
                      ))}
                    </RadioGroup>
                  </div>
                ))}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setQuizAttempt(null)}>انصراف</Button>
                <Button onClick={submitQuiz} disabled={submitting || answers.some((a) => a < 0)} className="gap-1.5">
                  {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                  ثبت پاسخ‌ها
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Leaderboard({
  leader, loading, userId, onRetry,
}: {
  leader: LeaderData | null;
  loading: boolean;
  userId: string;
  onRetry: () => void;
}) {
  const [sub, setSub] = React.useState<"school" | "province" | "national">("school");

  if (loading || !leader) {
    return (
      <Card className="p-5">
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-lg" />)}
        </div>
      </Card>
    );
  }

  const list = leader[sub] ?? [];
  const myRank = leader.myRank.find((r) =>
    sub === "school" ? r.scope === "مدرسه" : sub === "province" ? false : false
  );

  return (
    <div className="space-y-4">
      {/* Privacy note */}
      <Card className="p-3">
        <div className="flex items-start gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
          <p>
            در رتبه‌بندی‌های کشور و استان، نام‌ها به‌صورت محافظه‌کارانه نمایش داده می‌شوند.
          </p>
        </div>
      </Card>

      <Tabs value={sub} onValueChange={(v) => setSub(v as typeof sub)}>
        <TabsList className="w-full max-w-sm">
          <TabsTrigger value="school" className="gap-1.5">
            <Trophy className="h-3.5 w-3.5" />
            مدرسه
          </TabsTrigger>
          <TabsTrigger value="province" className="gap-1.5">
            <Award className="h-3.5 w-3.5" />
            استان
          </TabsTrigger>
          <TabsTrigger value="national" className="gap-1.5">
            <Crown className="h-3.5 w-3.5" />
            کشور
          </TabsTrigger>
        </TabsList>

        <TabsContent value={sub} className="mt-4 space-y-2">
          {list.length === 0 ? (
            <Card className="p-10 text-center">
              <p className="text-sm text-muted-foreground">داده‌ای برای نمایش وجود ندارد.</p>
              <Button size="sm" variant="outline" className="mt-3" onClick={onRetry}>
                <RefreshCw className="h-3 w-3 ml-1" />
                تلاش دوباره
              </Button>
            </Card>
          ) : (
            list.map((u) => {
              const isMe = u.id === userId;
              const rank = u.rank;
              return (
                <Card
                  key={u.id}
                  className={cn(
                    "p-3 flex items-center gap-3 transition-colors",
                    isMe && "bg-secondary border-foreground/30"
                  )}
                >
                  <div className={cn(
                    "relative w-10 h-10 rounded-full flex items-center justify-center",
                    rank <= 3 ? "bg-foreground text-background" : "bg-secondary text-foreground"
                  )}>
                    {rankIcon(rank)}
                  </div>
                  <Avatar className="w-10 h-10 border">
                    <AvatarFallback className={cn("text-xs font-bold", isMe ? "bg-foreground/10" : "bg-secondary")}>
                      {initials(u.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-sm truncate">{maskName(u.name, sub)}</p>
                      {isMe && <Badge variant="secondary" className="text-[10px] px-1.5 py-0">شما</Badge>}
                    </div>
                    <div className="text-[11px] text-muted-foreground flex items-center gap-2">
                      <span>سطح {toFa(u.level)}</span>
                      <span className="opacity-50">·</span>
                      <span className="inline-flex items-center gap-0.5">
                        <Sparkles className="h-3 w-3" />
                        {toFa(u.xp)} امتیاز
                      </span>
                    </div>
                  </div>
                  {rank <= 3 && (
                    <Badge variant="outline" className="text-[10px]">
                      {rank === 1 ? "نفر اول" : rank === 2 ? "نفر دوم" : "نفر سوم"}
                    </Badge>
                  )}
                </Card>
              );
            })
          )}
        </TabsContent>
      </Tabs>

      {myRank && myRank.rank > 10 && (
        <Card className="p-3 text-center text-xs text-muted-foreground">
          جایگاه شما در مدرسه: <span className="font-bold text-foreground">رتبه {toFa(myRank.rank)}</span> از {toFa(myRank.total)}
        </Card>
      )}
    </div>
  );
}
