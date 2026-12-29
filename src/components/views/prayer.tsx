"use client";

import * as React from "react";
import {
  Moon, Droplets, Bell, Sunrise, Sun, CloudSun, Sunset, Check,
  ChevronLeft, X, BookOpen, Sparkles, Award, Clock, RotateCw,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { useHashRoute } from "@/hooks/use-hash-route";
import type { SessionUser } from "@/hooks/use-session";
import { toFa } from "@/lib/quran-data";
import { cn } from "@/lib/utils";

type Step = {
  id: string;
  order: number;
  title: string;
  description: string;
  arabicText: string | null;
  translit: string | null;
  translation: string | null;
  tip: string | null;
};

type Lesson = {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  prayerName: string | null;
  rakatCount: number | null;
  timeOfDay: string | null;
  order: number;
  iconName: string | null;
  imageUrl: string | null;
  steps: Step[];
  progress: { completedSteps: string[]; completed: boolean };
};

const PRAYER_META: Record<string, { icon: any; color: string; label: string }> = {
  WUDU: { icon: Droplets, color: "from-sky-400 to-blue-600", label: "وضو" },
  ADHAN: { icon: Bell, color: "from-amber-400 to-orange-600", label: "اذان" },
  FAJR: { icon: Sunrise, color: "from-sky-400 to-blue-600", label: "صبح" },
  DHUHR: { icon: Sun, color: "from-amber-400 to-yellow-600", label: "ظهر" },
  ASR: { icon: CloudSun, color: "from-orange-400 to-amber-600", label: "عصر" },
  MAGHRIB: { icon: Sunset, color: "from-rose-400 to-pink-600", label: "مغرب" },
  ISHA: { icon: Moon, color: "from-violet-400 to-purple-600", label: "عشاء" },
};

export function PrayerView({ user }: { user: SessionUser }) {
  const { navigate } = useHashRoute();
  const [lessons, setLessons] = React.useState<Lesson[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [activeLesson, setActiveLesson] = React.useState<Lesson | null>(null);
  const [completedSteps, setCompletedSteps] = React.useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = React.useState(false);

  const refresh = React.useCallback(async () => {
    try {
      const res = await fetch("/api/prayer", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setLessons(d.lessons ?? []);
      }
    } catch {}
    setLoading(false);
  }, []);

  React.useEffect(() => { refresh(); }, [refresh]);

  const openLesson = (l: Lesson) => {
    setActiveLesson(l);
    setCompletedSteps(new Set(l.progress.completedSteps.map(String)));
  };

  const toggleStep = (stepId: string) => {
    setCompletedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(stepId)) next.delete(stepId);
      else next.add(stepId);
      return next;
    });
  };

  const submitProgress = async () => {
    if (!activeLesson) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/prayer", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          lessonId: activeLesson.id,
          completedSteps: Array.from(completedSteps),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "خطا");
      if (data.xpAwarded > 0) {
        toast.success(`🎉 تبریک! ${toFa(data.xpAwarded)} امتیاز کسب کردی`);
      } else {
        toast.success("پیشرفت ذخیره شد");
      }
      refresh();
      setActiveLesson(null);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 max-w-6xl mx-auto space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4, 5, 6, 7].map((i) => <Skeleton key={i} className="h-48" />)}
        </div>
      </div>
    );
  }

  const totalLessons = lessons.length;
  const completedLessons = lessons.filter((l) => l.progress.completed).length;
  const totalSteps = lessons.reduce((s, l) => s + l.steps.length, 0);
  const completedStepsAll = lessons.reduce(
    (s, l) => s + l.progress.completedSteps.length,
    0
  );
  const overallPct = totalSteps > 0 ? Math.round((completedStepsAll / totalSteps) * 100) : 0;

  return (
    <div className="p-4 lg:p-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-purple-700 flex items-center justify-center">
            <Moon className="h-4 w-4 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">نماز من</h1>
            <p className="text-xs text-muted-foreground">آموزش کامل وضو، اذان و ۵ نماز یومیه</p>
          </div>
        </div>
      </div>

      {/* Overall progress */}
      <Card className="p-4 mb-6 bg-gradient-to-br from-violet-500/10 via-card to-purple-500/5">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-muted-foreground">پیشرفت کلی یادگیری نماز</span>
          <span className="text-sm font-semibold">{toFa(overallPct)}٪</span>
        </div>
        <Progress value={overallPct} className="h-2 mb-3" />
        <div className="grid grid-cols-3 gap-3 text-center">
          <div>
            <div className="text-lg font-bold text-violet-600 dark:text-violet-300">{toFa(completedLessons)}</div>
            <div className="text-[10px] text-muted-foreground">درس تکمیل‌شده</div>
          </div>
          <div>
            <div className="text-lg font-bold text-violet-600 dark:text-violet-300">{toFa(completedStepsAll)}</div>
            <div className="text-[10px] text-muted-foreground">مرحلهٔ انجام‌شده</div>
          </div>
          <div>
            <div className="text-lg font-bold text-violet-600 dark:text-violet-300">{toFa(totalLessons)}</div>
            <div className="text-[10px] text-muted-foreground">مجموع دروس</div>
          </div>
        </div>
      </Card>

      {/* Lesson cards grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {lessons.map((l) => {
          const meta = l.prayerName ? PRAYER_META[l.prayerName] : null;
          const Icon = meta?.icon ?? BookOpen;
          const color = meta?.color ?? "from-violet-500 to-purple-700";
          const stepCount = l.steps.length;
          const doneCount = l.progress.completedSteps.length;
          const pct = stepCount > 0 ? Math.round((doneCount / stepCount) * 100) : 0;

          return (
            <Card
              key={l.id}
              className="overflow-hidden lift-on-hover cursor-pointer"
              onClick={() => openLesson(l)}
            >
              {/* Image header */}
              {l.imageUrl && (
                <div className="relative h-32 bg-secondary overflow-hidden">
                  <img
                    src={l.imageUrl}
                    alt={l.title}
                    className="absolute inset-0 w-full h-full object-cover"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
                  <div className="absolute top-2 right-2">
                    {l.progress.completed ? (
                      <Badge className="bg-emerald-500 text-white gap-1">
                        <Check className="h-3 w-3" />
                        کامل
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="bg-white/90 text-foreground">
                        {toFa(doneCount)}/{toFa(stepCount)}
                      </Badge>
                    )}
                  </div>
                  <div className="absolute bottom-2 right-3 left-3 flex items-center gap-2">
                    <div className={cn("w-8 h-8 rounded-lg bg-gradient-to-br flex items-center justify-center shrink-0", color)}>
                      <Icon className="h-4 w-4 text-white" />
                    </div>
                    <div className="text-white">
                      <div className="text-sm font-semibold drop-shadow">{l.title}</div>
                      {l.rakatCount && (
                        <div className="text-[10px] opacity-90">{toFa(l.rakatCount)} رکعت</div>
                      )}
                    </div>
                  </div>
                </div>
              )}
              <div className="p-3">
                {!l.imageUrl && (
                  <div className="flex items-center gap-2 mb-2">
                    <div className={cn("w-9 h-9 rounded-lg bg-gradient-to-br flex items-center justify-center", color)}>
                      <Icon className="h-4 w-4 text-white" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold">{l.title}</div>
                      {l.rakatCount && <div className="text-[10px] text-muted-foreground">{toFa(l.rakatCount)} رکعت</div>}
                    </div>
                    {l.progress.completed && (
                      <Badge className="bg-emerald-500 text-white gap-1 mr-auto">
                        <Check className="h-3 w-3" /> کامل
                      </Badge>
                    )}
                  </div>
                )}
                <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{l.description}</p>
                {l.timeOfDay && (
                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground mb-2">
                    <Clock className="h-3 w-3" />
                    <span>{l.timeOfDay}</span>
                  </div>
                )}
                <Progress value={pct} className="h-1" />
                <div className="flex items-center justify-between mt-1.5">
                  <span className="text-[10px] text-muted-foreground">{toFa(pct)}٪ تکمیل</span>
                  <Button size="sm" variant="ghost" className="h-6 text-xs">
                    {doneCount > 0 ? "ادامه" : "شروع"}
                    <ChevronLeft className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* AI mentor card */}
      <Card className="mt-6 p-4 bg-gradient-to-br from-emerald-500/10 via-card to-teal-500/5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center shrink-0">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          <div className="flex-1">
            <div className="text-sm font-semibold">مربی هوشمند نماز</div>
            <div className="text-xs text-muted-foreground">هر سؤالی دربارهٔ نماز داری از مربی نماز بپرس</div>
          </div>
          <Button size="sm" variant="outline" onClick={() => navigate("ai")}>
            پرسش از مربی
          </Button>
        </div>
      </Card>

      {/* Lesson dialog with step-by-step */}
      <Dialog open={!!activeLesson} onOpenChange={(v) => !v && setActiveLesson(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-hidden p-0 flex flex-col">
          {activeLesson && (
            <>
              <DialogHeader className="p-4 border-b shrink-0">
                <DialogTitle className="flex items-center gap-2 text-right">
                  {(() => {
                    const meta = activeLesson.prayerName ? PRAYER_META[activeLesson.prayerName] : null;
                    const Icon = meta?.icon ?? BookOpen;
                    const color = meta?.color ?? "from-violet-500 to-purple-700";
                    return (
                      <div className={cn("w-8 h-8 rounded-lg bg-gradient-to-br flex items-center justify-center", color)}>
                        <Icon className="h-4 w-4 text-white" />
                      </div>
                    );
                  })()}
                  <div>
                    <div>{activeLesson.title}</div>
                    {activeLesson.rakatCount && (
                      <div className="text-xs text-muted-foreground font-normal">
                        {toFa(activeLesson.rakatCount)} رکعت • {toFa(activeLesson.steps.length)} مرحله
                      </div>
                    )}
                  </div>
                </DialogTitle>
              </DialogHeader>

              <div className="flex-1 overflow-y-auto scroll-rouyesh p-4 space-y-2.5">
                {activeLesson.imageUrl && (
                  <div className="relative h-32 rounded-lg overflow-hidden mb-2">
                    <img
                      src={activeLesson.imageUrl}
                      alt={activeLesson.title}
                      className="absolute inset-0 w-full h-full object-cover"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                    {activeLesson.timeOfDay && (
                      <div className="absolute bottom-2 right-3 text-white text-xs flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {activeLesson.timeOfDay}
                      </div>
                    )}
                  </div>
                )}

                {activeLesson.steps.map((step) => {
                  const isDone = completedSteps.has(String(step.order));
                  return (
                    <div
                      key={step.id}
                      className={cn(
                        "rounded-lg border p-3 transition-all",
                        isDone ? "bg-emerald-500/5 border-emerald-500/30" : "bg-card"
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <button
                          onClick={() => toggleStep(String(step.order))}
                          className={cn(
                            "w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-all border-2",
                            isDone
                              ? "bg-emerald-500 border-emerald-500 text-white"
                              : "border-border hover:border-foreground"
                          )}
                        >
                          {isDone ? <Check className="h-3.5 w-3.5" /> : <span className="text-xs font-medium">{toFa(step.order)}</span>}
                        </button>
                        <div className="flex-1 min-w-0">
                          <div className={cn("text-sm font-medium", isDone && "line-through text-muted-foreground")}>
                            {step.title}
                          </div>
                          <div className="text-xs text-muted-foreground mt-1 leading-relaxed">
                            {step.description}
                          </div>
                          {step.arabicText && (
                            <div className="mt-2 rounded-md bg-secondary/60 p-2.5">
                              <div className="ayah-text text-base text-center leading-loose" dir="rtl">
                                {step.arabicText}
                              </div>
                              {step.translit && (
                                <div className="text-[11px] text-muted-foreground text-center mt-1 italic">
                                  {step.translit}
                                </div>
                              )}
                              {step.translation && (
                                <div className="text-xs text-center mt-1 text-foreground/80">
                                  «{step.translation}»
                                </div>
                              )}
                            </div>
                          )}
                          {step.tip && (
                            <div className="mt-2 flex items-start gap-1.5 text-[11px] text-amber-700 dark:text-amber-300">
                              <Sparkles className="h-3 w-3 mt-0.5 shrink-0" />
                              <span>{step.tip}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-3 border-t flex items-center gap-2 shrink-0">
                <div className="flex-1">
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
                    <span>{toFa(completedSteps.size)} از {toFa(activeLesson.steps.length)} مرحله</span>
                    <span>{toFa(Math.round((completedSteps.size / activeLesson.steps.length) * 100))}٪</span>
                  </div>
                  <Progress value={(completedSteps.size / activeLesson.steps.length) * 100} className="h-1" />
                </div>
                <Button
                  size="sm"
                  onClick={submitProgress}
                  disabled={submitting || completedSteps.size === 0}
                >
                  {submitting ? (
                    <div className="h-3.5 w-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                  ) : completedSteps.size === activeLesson.steps.length ? (
                    <>
                      <Award className="h-3.5 w-3.5 ml-1" />
                      تکمیل درس
                    </>
                  ) : (
                    "ذخیره پیشرفت"
                  )}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
