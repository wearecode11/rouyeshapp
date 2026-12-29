"use client";

import * as React from "react";
import {
  Settings as SettingsIcon, Sun, Moon, Globe, Bell, Flag, Info,
  Heart, Sparkles, Palette,
  Trophy, Award, Megaphone, Brain, Target,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { useTheme } from "next-themes";
import type { SessionUser } from "@/hooks/use-session";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

type FlagItem = { key: string; label: string; description?: string | null; enabled: boolean };

const NOTIF_TYPES = [
  { key: "MISSION",      label: "مأموریت‌ها",   desc: "یادآوری مأموریت‌های فعال و سررسید",      icon: <Target className="h-4 w-4" /> },
  { key: "ACHIEVEMENT",   label: "دستاوردها",   desc: "نشان‌ها و قاب‌های جدید",                 icon: <Award className="h-4 w-4" /> },
  { key: "COMPETITION",  label: "مسابقات",     desc: "ثبت‌نام و نتایج مسابقات",                icon: <Trophy className="h-4 w-4" /> },
  { key: "ANNOUNCEMENT", label: "اطلاعیه‌ها",   desc: "اعلام‌های مدرسه و کشور",                icon: <Megaphone className="h-4 w-4" /> },
  { key: "AI",           label: "یار رشد",      desc: "پاسخ‌های هوش مصنوعی",                    icon: <Brain className="h-4 w-4" /> },
] as const;

const THEME_KEY = "rouyesh:settings:theme";
const NOTIF_KEY = "rouyesh:settings:notifs";

export function SettingsView({ user }: { user: SessionUser }) {
  void user;
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  const [flags, setFlags] = React.useState<FlagItem[]>([]);
  const [brandInfo, setBrandInfo] = React.useState<Record<string, string>>({});
  const [loading, setLoading] = React.useState(true);

  const [notifs, setNotifs] = React.useState<Record<string, boolean>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const saved = localStorage.getItem(NOTIF_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return NOTIF_TYPES.reduce((acc, t) => ({ ...acc, [t.key]: true }), {} as Record<string, boolean>);
  });

  React.useEffect(() => { setMounted(true); }, []);

  React.useEffect(() => {
    if (!mounted) return;
    const saved = localStorage.getItem(THEME_KEY);
    if (saved && saved !== theme) setTheme(saved);
  }, [mounted, theme, setTheme]);

  const toggleTheme = (t: "light" | "dark") => {
    setTheme(t);
    localStorage.setItem(THEME_KEY, t);
    toast({ title: t === "dark" ? "حالت تاریک فعال شد" : "حالت روشن فعال شد" });
  };

  const toggleNotif = (key: string, value: boolean) => {
    const next = { ...notifs, [key]: value };
    setNotifs(next);
    localStorage.setItem(NOTIF_KEY, JSON.stringify(next));
  };

  React.useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/settings", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          setFlags(data.flags ?? []);
          setBrandInfo(data.settings ?? {});
        }
      } catch {} finally {
        setLoading(false);
      }
    })();
  }, []);

  const brandName = brandInfo.BRAND_NAME ?? "رویش";
  const brandSlogan = brandInfo.BRAND_SLOGAN ?? "پلتفرم هوشمند رشد دانش‌آموزی";
  const brandVersion = brandInfo.BRAND_VERSION ?? "۱.۰.۰ (دمو)";

  return (
    <div dir="rtl" className="p-4 lg:p-6 max-w-3xl mx-auto space-y-5">
      {/* Hero */}
      <Card className="p-5 lg:p-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-lg bg-secondary flex items-center justify-center shrink-0">
            <SettingsIcon className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold">تنظیمات</h1>
            <p className="text-sm text-muted-foreground mt-1">پیش‌فرض‌های شخصی خودت را تنظیم کن</p>
          </div>
        </div>
      </Card>

      {/* Display settings */}
      <Card className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <Palette className="h-4 w-4 text-muted-foreground" />
          <h3 className="font-bold">تنظیمات نمایش</h3>
        </div>
        <div className="space-y-3">
          {/* Theme */}
          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="flex items-start gap-2">
              <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center text-muted-foreground shrink-0">
                {mounted && theme === "dark" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              </div>
              <div>
                <p className="font-medium text-sm">پوستهٔ نمایش</p>
                <p className="text-[11px] text-muted-foreground">روشن یا تاریک</p>
              </div>
            </div>
            <div className="flex gap-1 rounded-lg bg-secondary p-1">
              <button
                onClick={() => toggleTheme("light")}
                className={cn(
                  "px-3 py-1 text-xs rounded-md transition-colors inline-flex items-center gap-1",
                  mounted && theme === "light" ? "bg-background shadow-sm font-medium" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Sun className="h-3 w-3" />
                روشن
              </button>
              <button
                onClick={() => toggleTheme("dark")}
                className={cn(
                  "px-3 py-1 text-xs rounded-md transition-colors inline-flex items-center gap-1",
                  mounted && theme === "dark" ? "bg-background shadow-sm font-medium" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Moon className="h-3 w-3" />
                تاریک
              </button>
            </div>
          </div>

          {/* Language (disabled) */}
          <div className="flex items-center justify-between rounded-lg border p-3 opacity-70">
            <div className="flex items-start gap-2">
              <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center text-muted-foreground shrink-0">
                <Globe className="h-4 w-4" />
              </div>
              <div>
                <p className="font-medium text-sm">زبان</p>
                <p className="text-[11px] text-muted-foreground">زبان رابط کاربری</p>
              </div>
            </div>
            <Badge variant="outline" className="text-xs gap-1">
              <Globe className="h-3 w-3" />
              فارسی
            </Badge>
          </div>
        </div>
      </Card>

      {/* Notification settings */}
      <Card className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <Bell className="h-4 w-4 text-muted-foreground" />
          <h3 className="font-bold">تنظیمات اعلان</h3>
        </div>
        <div className="space-y-2">
          {NOTIF_TYPES.map((t) => (
            <div key={t.key} className="flex items-center justify-between rounded-lg border p-3">
              <div className="flex items-start gap-2">
                <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center text-muted-foreground shrink-0">
                  {t.icon}
                </div>
                <div>
                  <p className="font-medium text-sm">{t.label}</p>
                  <p className="text-[11px] text-muted-foreground">{t.desc}</p>
                </div>
              </div>
              <Switch
                checked={notifs[t.key] ?? true}
                onCheckedChange={(v) => toggleNotif(t.key, v)}
              />
            </div>
          ))}
        </div>
        <p className="text-[10px] text-muted-foreground mt-3">
          این تنظیمات روی این مرورگر اعمال می‌شود و در نسخهٔ کامل همگن خواهد شد.
        </p>
      </Card>

      {/* Feature flags */}
      <Card className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <Flag className="h-4 w-4 text-muted-foreground" />
          <h3 className="font-bold">امکانات پلتفرم</h3>
          <Badge variant="secondary" className="text-[10px]">فقط نمایش</Badge>
        </div>
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-lg" />)}
          </div>
        ) : flags.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-4">پرچم امکاناتی موجود نیست.</p>
        ) : (
          <div className="space-y-2">
            {flags.map((f) => (
              <div key={f.key} className="flex items-center justify-between rounded-lg border p-3">
                <div className="flex items-start gap-2">
                  <div className={cn(
                    "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                    f.enabled ? "bg-secondary" : "bg-secondary text-muted-foreground"
                  )}>
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="font-medium text-sm">{f.label}</p>
                    {f.description && (
                      <p className="text-[11px] text-muted-foreground">{f.description}</p>
                    )}
                  </div>
                </div>
                <Switch checked={f.enabled} disabled />
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* About */}
      <Card className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <Info className="h-4 w-4 text-muted-foreground" />
          <h3 className="font-bold">دربارهٔ {brandName}</h3>
        </div>
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-lg bg-secondary flex items-center justify-center text-2xl font-bold shrink-0">
            رویش
          </div>
          <div className="flex-1">
            <p className="font-bold text-lg">{brandName}</p>
            <p className="text-xs text-muted-foreground">{brandSlogan}</p>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <Badge variant="outline" className="text-[10px]">نسخهٔ {brandVersion}</Badge>
              <Badge variant="outline" className="text-[10px] gap-1">
                <Heart className="h-2.5 w-2.5" />
                ساختهٔ وزارت آموزش و پرورش
              </Badge>
            </div>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t text-[11px] text-muted-foreground leading-6">
          پلتفرم هوشمند {brandName} با هدف رشد همه‌جانبهٔ دانش‌آموزان کشور در حوزه‌های دینی،
          اخلاقی، علمی، هنری و اجتماعی طراحی شده است.
        </div>
      </Card>
    </div>
  );
}
