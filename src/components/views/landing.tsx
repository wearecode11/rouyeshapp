"use client";

import * as React from "react";
import {
  Sparkles, BookOpen, Moon, Target, Trophy, Library, PenTool,
  TreePine, CalendarDays, FolderOpen, Shield, ArrowLeft,
  GraduationCap, Users, Brain, Check, Heart, Star, Quote,
  Sun, Sunrise, Sunset, CloudSun,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useSession } from "@/hooks/use-session";
import { cn } from "@/lib/utils";

const QUICK_ACCOUNTS = [
  { role: "student", label: "دانش‌آموز", icon: GraduationCap, color: "from-emerald-500 to-teal-600" },
  { role: "teacher", label: "معلم", icon: Users, color: "from-sky-500 to-blue-600" },
  { role: "deputy", label: "معاون پرورشی", icon: Shield, color: "from-amber-500 to-orange-600" },
  { role: "admin", label: "مدیر سیستم", icon: Shield, color: "from-rose-500 to-pink-600" },
];

const FEATURES = [
  { icon: Sparkles, title: "یار رشد", desc: "دستیار هوشمند فارسی‌زبان برای سؤال، برنامه‌ریزی و یادگیری", color: "from-emerald-500 to-teal-600" },
  { icon: BookOpen, title: "قرآن هوشمند", desc: "آیات، ترجمه، تفسیر و جستجوی معنایی", color: "from-amber-500 to-yellow-600" },
  { icon: Moon, title: "نماز من", desc: "آموزش تعاملی کامل ۵ نماز یومیه و وضو", color: "from-violet-500 to-purple-600" },
  { icon: Target, title: "مأموریت روزانه", desc: "چالش‌های معنادان برای رشد همه‌جانبه", color: "from-rose-500 to-pink-600" },
  { icon: TreePine, title: "درخت رشد", desc: "مسیر رشد شخصی در ابعاد مختلف", color: "from-green-500 to-emerald-600" },
  { icon: Trophy, title: "مسابقات", desc: "چالش‌های مدرسه‌ای، منطقه‌ای و ملی", color: "from-yellow-500 to-amber-600" },
  { icon: Library, title: "کتابخانه دیجیتال", desc: "کتاب، جزوه، صوت و ویدئو", color: "from-sky-500 to-blue-600" },
  { icon: PenTool, title: "تخته هوشمند", desc: "تخته تعاملی با تحلیل هوش مصنوعی", color: "from-cyan-500 to-teal-600" },
  { icon: CalendarDays, title: "فعالیت‌های پرورشی", desc: "ثبت‌نام در اردو، جشنواره و طرح‌ها", color: "from-fuchsia-500 to-purple-600" },
  { icon: FolderOpen, title: "نمونه‌کار دانش‌آموز", desc: "نمایش استعدادهای هنری، علمی و اجتماعی", color: "from-lime-500 to-green-600" },
];

const TESTIMONIALS = [
  { name: "علی، پایهٔ هشتم", text: "با یار رشد دربارهٔ معنای «صبر» صحبت کردم؛ خیلی بهتر از کتاب درسی یاد گرفتم.", role: "دانش‌آموز" },
  { name: "سرکار خانم محمدی", text: "داشبورد معاون پرورشی به من اجازه می‌دهد دقیق ببینم کدام دانش‌آموزان فعال‌ترند.", role: "معاون پرورشی" },
  { name: "آقای کریمی", text: "از تختهٔ هوشمند برای درس علوم استفاده می‌کنم؛ AI از روی نقاشی‌ها خلاصه می‌سازد.", role: "معلم" },
];

const PRAYER_TIMES = [
  { name: "صبح", icon: Sunrise, color: "from-sky-400 to-blue-500" },
  { name: "ظهر", icon: Sun, color: "from-amber-400 to-yellow-500" },
  { name: "عصر", icon: CloudSun, color: "from-orange-400 to-amber-500" },
  { name: "مغرب", icon: Sunset, color: "from-rose-400 to-pink-500" },
  { name: "عشاء", icon: Moon, color: "from-violet-400 to-purple-500" },
];

export function Landing() {
  const { quickLogin } = useSession();
  const [authMode, setAuthMode] = React.useState<"none" | "login" | "register">("none");
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  // login/register form state
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [role, setRole] = React.useState<"STUDENT" | "TEACHER" | "PARENT">("STUDENT");
  const [grade, setGrade] = React.useState("");
  const [schoolCode, setSchoolCode] = React.useState("SCH-1001");
  const [showPassword, setShowPassword] = React.useState(false);

  const handleQuickLogin = async (r: string) => {
    setBusy(r);
    setError(null);
    try {
      await quickLogin(r);
      window.location.hash = "#/ai";
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("form");
    setError(null);
    try {
      if (authMode === "login") {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "خطا در ورود");
        window.location.reload();
      } else {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name, email, password, role,
            grade: grade || null,
            schoolCode: schoolCode || null,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "خطا در ثبت‌نام");
        window.location.reload();
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-40 glass border-b border-border">
        <div className="max-w-6xl mx-auto px-4 lg:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Logo />
            <div>
              <div className="font-bold text-sm">رویش</div>
              <div className="text-[10px] text-muted-foreground -mt-0.5">پلتفرم رشد دانش‌آموز</div>
            </div>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">امکانات</a>
            <a href="#prayer" className="hover:text-foreground transition-colors">نماز</a>
            <a href="#quran" className="hover:text-foreground transition-colors">قرآن</a>
            <a href="#ai" className="hover:text-foreground transition-colors">هوش مصنوعی</a>
          </nav>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setAuthMode("login")}>ورود</Button>
            <Button size="sm" onClick={() => setAuthMode("register")} className="gap-1.5">
              ثبت‌نام
              <ArrowLeft className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </header>

      {/* Auth modal */}
      {authMode !== "none" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm" onClick={() => setAuthMode("none")}>
          <div
            className="max-w-md w-full rounded-2xl border bg-card p-6 shadow-xl animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-center mb-5">
              <div className="inline-flex w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 items-center justify-center mb-3 shadow-md">
                {authMode === "login" ? <Shield className="h-5 w-5 text-white" /> : <GraduationCap className="h-5 w-5 text-white" />}
              </div>
              <h2 className="text-lg font-bold">{authMode === "login" ? "ورود به حساب" : "ثبت‌نام در رویش"}</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {authMode === "login" ? "ایمیل و گذرواژه خود را وارد کنید" : "حساب جدید بسازید — رایگان"}
              </p>
            </div>

            <form onSubmit={handleAuth} className="space-y-3">
              {authMode === "register" && (
                <input
                  required minLength={3}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="نام و نام خانوادگی"
                  className="w-full h-10 px-3 rounded-md border bg-transparent text-sm outline-none focus:border-primary"
                />
              )}
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ایمیل"
                className="w-full h-10 px-3 rounded-md border bg-transparent text-sm outline-none focus:border-primary"
              />
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={authMode === "register" ? 6 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={authMode === "register" ? "گذرواژه (حداقل ۶ کاراکتر)" : "گذرواژه"}
                  className="w-full h-10 px-3 pl-10 rounded-md border bg-transparent text-sm outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs"
                >
                  {showPassword ? "پنهان" : "نمایش"}
                </button>
              </div>

              {authMode === "register" && (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    {([
                      { v: "STUDENT", label: "دانش‌آموز", icon: GraduationCap },
                      { v: "TEACHER", label: "معلم", icon: Users },
                      { v: "PARENT", label: "والد", icon: Heart },
                    ] as const).map((r) => {
                      const Icon = r.icon;
                      return (
                        <button
                          key={r.v}
                          type="button"
                          onClick={() => setRole(r.v)}
                          className={cn(
                            "flex flex-col items-center gap-1 p-2 rounded-lg border text-xs transition-colors",
                            role === r.v ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-secondary"
                          )}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {r.label}
                        </button>
                      );
                    })}
                  </div>
                  {role === "STUDENT" && (
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={grade}
                        onChange={(e) => setGrade(e.target.value)}
                        className="h-10 px-3 rounded-md border bg-transparent text-sm"
                      >
                        <option value="">پایهٔ تحصیلی</option>
                        {Array.from({ length: 12 }, (_, i) => i + 1).map((g) => (
                          <option key={g} value={g}>پایهٔ {g}</option>
                        ))}
                      </select>
                      <input
                        value={schoolCode}
                        onChange={(e) => setSchoolCode(e.target.value)}
                        placeholder="کد مدرسه (SCH-1001)"
                        className="h-10 px-3 rounded-md border bg-transparent text-sm font-mono"
                      />
                    </div>
                  )}
                </>
              )}

              {error && <p className="text-xs text-destructive">{error}</p>}

              <Button type="submit" className="w-full" disabled={busy !== null}>
                {busy !== null ? (
                  <div className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                ) : authMode === "login" ? "ورود" : "ثبت‌نام"}
              </Button>

              <div className="text-center text-xs text-muted-foreground">
                {authMode === "login" ? (
                  <>
                    حساب ندارید؟{" "}
                    <button type="button" onClick={() => setAuthMode("register")} className="text-primary hover:underline font-medium">
                      ثبت‌نام کنید
                    </button>
                  </>
                ) : (
                  <>
                    حساب دارید؟{" "}
                    <button type="button" onClick={() => setAuthMode("login")} className="text-primary hover:underline font-medium">
                      وارد شوید
                    </button>
                  </>
                )}
              </div>
            </form>

            <div className="mt-4 pt-4 border-t">
              <p className="text-[10px] text-muted-foreground text-center mb-2">ورود سریع دمو</p>
              <div className="grid grid-cols-4 gap-1.5">
                {QUICK_ACCOUNTS.map((acc) => {
                  const Icon = acc.icon;
                  return (
                    <button
                      key={acc.role}
                      onClick={() => handleQuickLogin(acc.role)}
                      disabled={busy !== null}
                      className="flex flex-col items-center gap-1 p-2 rounded-lg border hover:bg-secondary transition-colors disabled:opacity-50"
                    >
                      <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-[10px]">{acc.label}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[10px] text-muted-foreground text-center mt-2">
                demo accounts: admin@rouyesh.ir, ali@rouyesh.ir, …
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Hero */}
      <section className="relative overflow-hidden bg-pattern-islamic">
        <div className="absolute inset-0 bg-grid opacity-50 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
        <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-emerald-400/15 blur-3xl" />
        <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-amber-400/10 blur-3xl" />

        <div className="relative max-w-4xl mx-auto px-4 lg:px-6 py-16 lg:py-24 text-center">
          <Badge variant="outline" className="mb-5 bg-primary/5 border-primary/30 text-primary">
            <Sparkles className="h-3 w-3 ml-1" />
            پلتفرم هوشمند رشد دانش‌آموز
          </Badge>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.15]">
            رشد تو،
            <br />
            از همین <span className="text-gradient">امروز</span> شروع می‌شود.
          </h1>
          <p className="mt-6 text-base sm:text-lg text-muted-foreground leading-relaxed max-w-xl mx-auto">
            رویش، پلتفرمی ملی برای رشد همه‌جانبهٔ دانش‌آموزان است؛ قرآن، نماز، یادگیری و مهارت زندگی در کنار دستیار هوشمند.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button
              size="lg"
              className="gap-2 rounded-full px-7 h-12 text-sm shadow-md shadow-primary/20"
              onClick={() => setAuthMode("register")}
            >
              <GraduationCap className="h-4 w-4" />
              شروع ثبت‌نام
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="gap-2 rounded-full px-7 h-12 text-sm bg-background/60"
              onClick={() => handleQuickLogin("student")}
              disabled={busy !== null}
            >
              <Sparkles className="h-4 w-4" />
              گفتگو با یار رشد
            </Button>
          </div>

          <p className="mt-4 text-xs text-muted-foreground">
            رایگان برای همهٔ دانش‌آموزان ایران — فقط با یک ایمیل ثبت‌نام کنید.
          </p>

          {/* Prayer times visual */}
          <div className="mt-12">
            <p className="text-xs text-muted-foreground mb-3">۵ نماز یومیه — آموزش کامل و تعاملی</p>
            <div className="flex items-center justify-center gap-1.5 sm:gap-2">
              {PRAYER_TIMES.map((p, i) => {
                const Icon = p.icon;
                return (
                  <React.Fragment key={p.name}>
                    <div className="flex flex-col items-center gap-1">
                      <div className={cn("w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-br flex items-center justify-center", p.color)}>
                        <Icon className="h-4 w-4 text-white" />
                      </div>
                      <span className="text-[10px] sm:text-xs">{p.name}</span>
                    </div>
                    {i < PRAYER_TIMES.length - 1 && (
                      <div className="w-4 sm:w-6 h-px bg-border" />
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-16 lg:py-24 border-t">
        <div className="max-w-6xl mx-auto px-4 lg:px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <Badge variant="outline" className="mb-3">امکانات</Badge>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">یک پلتفرم، تمام مسیر رشد</h2>
            <p className="text-muted-foreground mt-3 text-sm">از قرآن و نماز تا مهارت زندگی و خلاقیت — همه‌چیز تعاملی و هوشمند.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <Card
                  key={f.title}
                  className="group relative overflow-hidden p-5 lift-on-hover"
                >
                  <div className={cn("w-11 h-11 rounded-xl bg-gradient-to-br mb-3 flex items-center justify-center shadow-sm", f.color)}>
                    <Icon className="h-5 w-5 text-white" />
                  </div>
                  <h3 className="font-semibold text-sm mb-1.5">{f.title}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">{f.desc}</p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Prayer section */}
      <section id="prayer" className="py-16 lg:py-24 border-t bg-secondary/30">
        <div className="max-w-6xl mx-auto px-4 lg:px-6">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <Badge variant="outline" className="mb-3 bg-violet-500/5 border-violet-500/30 text-violet-600 dark:text-violet-300">نماز من</Badge>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-3">آموزش کامل ۵ نماز یومیه</h2>
            <p className="text-muted-foreground text-sm">
              وضو، اذان، و آموزش کامل نمازهای صبح، ظهر، عصر، مغرب و عشاء — گام‌به‌گام، تعاملی و با تصویر.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-10">
            {PRAYER_TIMES.map((p, i) => {
              const Icon = p.icon;
              const lessons = ["آموزش وضو", "آموزش اذان", "نماز صبح", "نماز ظهر", "نماز عصر", "نماز مغرب", "نماز عشاء"];
              return (
                <Card key={p.name} className="overflow-hidden p-4 text-center lift-on-hover">
                  <div className={cn("w-10 h-10 rounded-full bg-gradient-to-br mx-auto mb-3 flex items-center justify-center", p.color)}>
                    <Icon className="h-4 w-4 text-white" />
                  </div>
                  <div className="text-sm font-semibold">{p.name}</div>
                  <div className="text-[10px] text-muted-foreground mt-0.5">
                    {["۲ رکعت", "۴ رکعت", "۴ رکعت", "۳ رکعت", "۴ رکعت"][i]}
                  </div>
                </Card>
              );
            })}
          </div>

          <Card className="overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
              <div className="p-6 lg:p-8">
                <h3 className="text-xl font-bold mb-3">آموزش تعاملی و گام‌به‌گام</h3>
                <p className="text-sm text-muted-foreground mb-5 leading-relaxed">
                  هر مرحله از نماز با توضیح ساده، متن عربی، ترجمه و نکته‌های کاربردی.
                  پس از تکمیل هر درس، امتیاز رشد کسب می‌کنی.
                </p>
                <ul className="space-y-2.5 mb-6">
                  {[
                    "آموزش وضو و اذان",
                    "تمام ۵ نماز یومیه با جزئیات",
                    "مربی هوشمند نماز برای پرسش‌و‌پاسخ",
                    "آزمون و تمرین مرحله‌به‌مرحله",
                  ].map((t) => (
                    <li key={t} className="flex items-start gap-2 text-sm">
                      <Check className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
                <Button onClick={() => handleQuickLogin("student")} size="sm" className="gap-2" disabled={busy !== null}>
                  <Moon className="h-4 w-4" />
                  شروع آموزش نماز
                </Button>
              </div>
              <div className="relative bg-secondary min-h-[240px]">
                <img
                  src="/prayer-images/mosque-interior.jpg"
                  alt="فضای آرام مسجد"
                  className="absolute inset-0 w-full h-full object-cover"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                />
                <div className="absolute inset-0 bg-gradient-to-l from-transparent to-secondary/40" />
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* Quran section */}
      <section id="quran" className="py-16 lg:py-24 border-t">
        <div className="max-w-6xl mx-auto px-4 lg:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <Badge variant="outline" className="mb-3 bg-amber-500/5 border-amber-500/30 text-amber-600 dark:text-amber-300">قرآن هوشمند</Badge>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4">قرآن را هوشمندانه‌تر بیاموز</h2>
              <p className="text-muted-foreground leading-relaxed mb-6 text-sm">
                از جستجوی معنایی آیات تا حفظ، مرور هوشمند و داستان‌های قرآنی. هر آیه با ترجمه، تفسیر ساده و پیام کاربردی.
              </p>
              <ul className="space-y-2.5 mb-7">
                {[
                  "جستجوی معنایی: «یک آیه دربارهٔ امید می‌خوام»",
                  "برنامهٔ حفظ با spaced repetition",
                  "تلاوت آیه‌به‌آیه با متن عربی",
                  "آیهٔ امروز با پیام تأملی",
                ].map((t) => (
                  <li key={t} className="flex items-start gap-2 text-sm">
                    <Check className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
              <Button onClick={() => handleQuickLogin("student")} variant="outline" size="sm" disabled={busy !== null}>
                ورود به قرآن هوشمند
              </Button>
            </div>
            <div className="relative">
              <Card className="p-6">
                <div className="text-center mb-3">
                  <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300">سورهٔ شرح • آیهٔ ۵</Badge>
                </div>
                <div className="ayah-text text-2xl text-center leading-loose py-6" dir="rtl">
                  فَإِنَّ مَعَ الْعُسْرِ يُسْرًا
                </div>
                <div className="text-center text-sm text-muted-foreground mb-3">
                  «پس بی‌گمان با سختی، آسانی است.»
                </div>
                <div className="rounded-md bg-secondary/60 p-3 text-xs">
                  <div className="font-medium mb-1">پیام کاربردی</div>
                  خداوند به ما یاد می‌دهد که هیچ سختی‌ای بدون پاداش و آسانیِ همراهش نیست.
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* AI section */}
      <section id="ai" className="py-16 lg:py-24 border-t bg-secondary/30">
        <div className="max-w-6xl mx-auto px-4 lg:px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <Badge variant="outline" className="mb-3 bg-emerald-500/5 border-emerald-500/30 text-emerald-600 dark:text-emerald-300">یار رشد</Badge>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-3">دستیار هوشمند، همه‌جا همراهت</h2>
            <p className="text-muted-foreground text-sm">از سؤال دربارهٔ درس و قرآن تا برنامه‌ریزی و خلاصه‌سازی؛ یار رشد با لحنی دوستانه پاسخ می‌دهد.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 max-w-4xl mx-auto mb-12">
            {[
              { icon: BookOpen, name: "مربی قرآن", desc: "توضیح سادهٔ آیات و کمک به حفظ", color: "from-amber-500 to-yellow-600" },
              { icon: Moon, name: "مربی نماز", desc: "پاسخ به سؤالات احکام و نماز", color: "from-violet-500 to-purple-600" },
              { icon: Brain, name: "مشاور رشد", desc: "هدف‌گذاری، مهارت زندگی و انگیزه", color: "from-emerald-500 to-teal-600" },
            ].map((agent) => {
              const Icon = agent.icon;
              return (
                <Card key={agent.name} className="p-5 text-center">
                  <div className={cn("w-12 h-12 rounded-xl bg-gradient-to-br mx-auto mb-3 flex items-center justify-center", agent.color)}>
                    <Icon className="h-5 w-5 text-white" />
                  </div>
                  <div className="font-semibold text-sm">{agent.name}</div>
                  <div className="text-xs text-muted-foreground mt-1">{agent.desc}</div>
                </Card>
              );
            })}
          </div>

          <div className="max-w-2xl mx-auto">
            <Card className="p-6">
              <div className="space-y-3">
                <div className="flex justify-end">
                  <div className="rounded-2xl rounded-tl-sm bg-primary text-primary-foreground px-3.5 py-2 max-w-sm text-sm">
                    یک آیه دربارهٔ امید پیدا کن و ساده توضیح بده.
                  </div>
                </div>
                <div className="flex gap-2">
                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center shrink-0">
                    <Sparkles className="h-3.5 w-3.5 text-white" />
                  </div>
                  <div className="rounded-2xl rounded-tr-sm bg-secondary px-3.5 py-2 max-w-md text-sm space-y-1.5">
                    <p className="text-xs text-muted-foreground">سورهٔ شرح، آیهٔ ۵ و ۶:</p>
                    <div className="ayah-text text-sm text-center" dir="rtl">فَإِنَّ مَعَ الْعُسْرِ يُسْرًا • إِنَّ مَعَ الْعُسْرِ يُسْرًا</div>
                    <p className="text-xs text-muted-foreground">خداوند دو بار تأکید می‌کند که با هر سختی، آسانی است.</p>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-16 lg:py-24 border-t">
        <div className="max-w-6xl mx-auto px-4 lg:px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <Badge variant="outline" className="mb-3">تجربه‌ها</Badge>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">رویش را چه می‌گویند؟</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {TESTIMONIALS.map((t) => (
              <Card key={t.name} className="p-5">
                <Quote className="h-6 w-6 text-primary/30 mb-2" />
                <p className="text-sm leading-relaxed mb-4 text-muted-foreground">«{t.text}»</p>
                <div className="flex items-center gap-2 pt-3 border-t">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-white text-xs font-medium">
                    {t.name[0]}
                  </div>
                  <div>
                    <div className="text-xs font-medium">{t.name}</div>
                    <div className="text-[11px] text-muted-foreground">{t.role}</div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 lg:py-24 border-t">
        <div className="max-w-3xl mx-auto px-4 lg:px-6 text-center">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4">همین الان شروع کن</h2>
          <p className="text-muted-foreground mb-8 text-sm">
            رویش برای همهٔ دانش‌آموزان ایران رایگان است.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <Button size="lg" className="gap-2 rounded-full px-7 h-11" onClick={() => setAuthMode("register")}>
              <GraduationCap className="h-4 w-4" />
              ثبت‌نام کنید
            </Button>
            <Button size="lg" variant="outline" className="gap-2 rounded-full px-7 h-11" onClick={() => handleQuickLogin("student")} disabled={busy !== null}>
              <Sparkles className="h-4 w-4" />
              تجربهٔ سریع
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t">
        <div className="max-w-6xl mx-auto px-4 lg:px-6 py-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-6">
            <div className="col-span-2">
              <div className="flex items-center gap-2 mb-2">
                <Logo />
                <div>
                  <div className="font-semibold text-sm">رویش</div>
                  <div className="text-[10px] text-muted-foreground">پلتفرم رشد دانش‌آموز</div>
                </div>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed max-w-md">
                پلتفرم ملی هوشمند رشد، یادگیری و پرورش دانش‌آموز؛ با محوریت قرآن، نماز، یادگیری، مهارت زندگی و خلاقیت.
              </p>
            </div>
            <div>
              <h4 className="font-medium text-xs mb-2">امکانات</h4>
              <ul className="space-y-1.5 text-xs text-muted-foreground">
                <li><a href="#features" className="hover:text-foreground">قرآن هوشمند</a></li>
                <li><a href="#prayer" className="hover:text-foreground">نماز من</a></li>
                <li><a href="#ai" className="hover:text-foreground">یار رشد</a></li>
                <li><a href="#features" className="hover:text-foreground">تخته هوشمند</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-medium text-xs mb-2">دسترسی</h4>
              <ul className="space-y-1.5 text-xs text-muted-foreground">
                <li><button onClick={() => setAuthMode("register")} className="hover:text-foreground">ثبت‌نام</button></li>
                <li><button onClick={() => setAuthMode("login")} className="hover:text-foreground">ورود</button></li>
                <li><button onClick={() => handleQuickLogin("student")} className="hover:text-foreground">تجربهٔ سریع</button></li>
              </ul>
            </div>
          </div>
          <div className="pt-4 border-t flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span>© ۱۴۰۴ معاونت پرورشی و فرهنگی آموزش‌وپرورش</span>
            <span>ساخته‌شده برای نسل آیندهٔ ایران</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Logo({ className }: { className?: string }) {
  return (
    <div className={cn("relative w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center shadow-sm", className)}>
      <svg viewBox="0 0 24 24" className="w-4 h-4 text-white" fill="currentColor">
        <path d="M12 3 C 8 6, 6 10, 8 14 C 9 17, 11 19, 12 20 C 13 19, 15 17, 16 14 C 18 10, 16 6, 12 3 Z" opacity="0.95"/>
      </svg>
    </div>
  );
}
