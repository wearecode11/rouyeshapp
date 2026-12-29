"use client";

import * as React from "react";
import {
  GraduationCap, Users, Shield, Sparkles, ArrowLeft, ArrowRight,
  User, Mail, Lock, BookOpen, Eye, EyeOff, Check, X, Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSession } from "@/hooks/use-session";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Mode = "landing" | "login" | "register";

export function AuthScreen() {
  const { login, quickLogin } = useSession();
  const [mode, setMode] = React.useState<Mode>("landing");
  const [busy, setBusy] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);

  // login form
  const [loginEmail, setLoginEmail] = React.useState("");
  const [loginPassword, setLoginPassword] = React.useState("");

  // register form
  const [regName, setRegName] = React.useState("");
  const [regEmail, setRegEmail] = React.useState("");
  const [regPassword, setRegPassword] = React.useState("");
  const [regRole, setRegRole] = React.useState<"STUDENT" | "TEACHER" | "PARENT">("STUDENT");
  const [regGrade, setRegGrade] = React.useState("");
  const [regSchoolCode, setRegSchoolCode] = React.useState("SCH-1001");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await login(loginEmail, loginPassword);
      toast.success("خوش آمدید!");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: regName,
          email: regEmail,
          password: regPassword,
          role: regRole,
          grade: regGrade || null,
          schoolCode: regSchoolCode || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "خطا در ثبت‌نام");
      }
      toast.success("ثبت‌نام موفق! خوش آمدید.");
      // Refresh page to load session
      window.location.reload();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleQuick = async (role: string) => {
    setBusy(true);
    try {
      await quickLogin(role);
      toast.success("وارد شدید!");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (mode === "landing") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-pattern-islamic">
        <div className="max-w-md w-full">
          <div className="text-center mb-8">
            <div className="inline-flex w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 items-center justify-center mb-4 shadow-lg">
              <svg viewBox="0 0 24 24" className="w-9 h-9 text-white" fill="currentColor">
                <path d="M12 2 C 8 5, 6 9, 8 14 C 9 17, 11 19, 12 20 C 13 19, 15 17, 16 14 C 18 9, 16 5, 12 2 Z" opacity="0.95"/>
              </svg>
            </div>
            <h1 className="text-2xl font-bold">به رویش خوش آمدید</h1>
            <p className="text-sm text-muted-foreground mt-2">برای ادامه، یکی از گزینه‌ها را انتخاب کنید</p>
          </div>

          <div className="space-y-2">
            <Button
              className="w-full h-12 justify-start gap-3"
              onClick={() => setMode("register")}
            >
              <User className="h-5 w-5" />
              <div className="text-right">
                <div className="font-medium">ثبت‌نام جدید</div>
                <div className="text-xs opacity-80">برای دانش‌آموزان، معلمان و والدین</div>
              </div>
            </Button>
            <Button
              variant="outline"
              className="w-full h-12 justify-start gap-3"
              onClick={() => setMode("login")}
            >
              <Lock className="h-5 w-5" />
              <div className="text-right">
                <div className="font-medium">ورود به حساب</div>
                <div className="text-xs text-muted-foreground">اگر حساب دارید، وارد شوید</div>
              </div>
            </Button>
          </div>

          <div className="my-6 flex items-center gap-3">
            <div className="flex-1 h-px bg-border" />
            <span className="text-[10px] text-muted-foreground">یا ورود سریع دمو</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          <div className="grid grid-cols-2 gap-2">
            {[
              { role: "student", label: "دانش‌آموز", icon: GraduationCap },
              { role: "teacher", label: "معلم", icon: Users },
              { role: "deputy", label: "معاون", icon: Shield },
              { role: "admin", label: "مدیر", icon: Shield },
            ].map((acc) => {
              const Icon = acc.icon;
              return (
                <button
                  key={acc.role}
                  onClick={() => handleQuick(acc.role)}
                  disabled={busy}
                  className="flex flex-col items-center gap-1.5 p-3 rounded-lg border hover:border-foreground/40 hover:bg-secondary/60 transition-colors disabled:opacity-50"
                >
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs">{acc.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (mode === "login") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-pattern-islamic">
        <div className="max-w-md w-full">
          <Button
            variant="ghost"
            size="sm"
            className="mb-4"
            onClick={() => setMode("landing")}
          >
            <ArrowRight className="h-4 w-4 ml-1" />
            بازگشت
          </Button>

          <div className="rounded-2xl border bg-card p-6 shadow-sm">
            <div className="text-center mb-6">
              <div className="inline-flex w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 items-center justify-center mb-3">
                <Lock className="h-5 w-5 text-white" />
              </div>
              <h1 className="text-xl font-bold">ورود به حساب</h1>
              <p className="text-xs text-muted-foreground mt-1">ایمیل و گذرواژه خود را وارد کنید</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs">ایمیل</Label>
                <div className="relative">
                  <Mail className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="example@rouyesh.ir"
                    className="pr-9"
                    autoComplete="email"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-xs">گذرواژه</Label>
                <div className="relative">
                  <Lock className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="pr-9 pl-9"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? <div className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" /> : "ورود"}
              </Button>
            </form>

            <div className="mt-4 text-center text-xs text-muted-foreground">
              حساب ندارید؟{" "}
              <button onClick={() => setMode("register")} className="text-primary hover:underline font-medium">
                ثبت‌نام کنید
              </button>
            </div>

            <div className="mt-4 rounded-lg bg-muted/60 p-3 text-[11px] text-muted-foreground">
              <div className="font-medium mb-1">حساب‌های دمو:</div>
              <div>admin@rouyesh.ir • ali@rouyesh.ir • teacher@rouyesh.ir</div>
              <div>گذرواژهٔ همه: <span className="font-mono">demo</span></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // register mode
  const passwordChecks = {
    length: regPassword.length >= 6,
    hasLetter: /[a-zA-Zآ-ی]/.test(regPassword),
    hasNumber: /[0-9۰-۹]/.test(regPassword),
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-pattern-islamic">
      <div className="max-w-md w-full">
        <Button
          variant="ghost"
          size="sm"
          className="mb-4"
          onClick={() => setMode("landing")}
        >
          <ArrowRight className="h-4 w-4 ml-1" />
          بازگشت
        </Button>

        <div className="rounded-2xl border bg-card p-6 shadow-sm">
          <div className="text-center mb-6">
            <div className="inline-flex w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 items-center justify-center mb-3">
              <User className="h-5 w-5 text-white" />
            </div>
            <h1 className="text-xl font-bold">ثبت‌نام در رویش</h1>
            <p className="text-xs text-muted-foreground mt-1">حساب جدید بسازید — رایگان</p>
          </div>

          <form onSubmit={handleRegister} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-xs">نام و نام خانوادگی</Label>
              <div className="relative">
                <User className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="name"
                  required
                  minLength={3}
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="مثلاً علی محمدی"
                  className="pr-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reg-email" className="text-xs">ایمیل</Label>
              <div className="relative">
                <Mail className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="reg-email"
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="example@gmail.com"
                  className="pr-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reg-password" className="text-xs">گذرواژه</Label>
              <div className="relative">
                <Lock className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="reg-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="حداقل ۶ کاراکتر"
                  className="pr-9 pl-9"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {regPassword.length > 0 && (
                <div className="flex items-center gap-3 text-[10px] mt-1">
                  <span className={cn("flex items-center gap-0.5", passwordChecks.length ? "text-emerald-600" : "text-muted-foreground")}>
                    {passwordChecks.length ? <Check className="h-2.5 w-2.5" /> : <X className="h-2.5 w-2.5" />} طول کافی
                  </span>
                  <span className={cn("flex items-center gap-0.5", passwordChecks.hasLetter ? "text-emerald-600" : "text-muted-foreground")}>
                    {passwordChecks.hasLetter ? <Check className="h-2.5 w-2.5" /> : <X className="h-2.5 w-2.5" />} حروف
                  </span>
                  <span className={cn("flex items-center gap-0.5", passwordChecks.hasNumber ? "text-emerald-600" : "text-muted-foreground")}>
                    {passwordChecks.hasNumber ? <Check className="h-2.5 w-2.5" /> : <X className="h-2.5 w-2.5" />} عدد
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">نقش</Label>
              <div className="grid grid-cols-3 gap-2">
                {([
                  { v: "STUDENT", label: "دانش‌آموز", icon: GraduationCap },
                  { v: "TEACHER", label: "معلم", icon: Users },
                  { v: "PARENT", label: "والد", icon: Shield },
                ] as const).map((r) => {
                  const Icon = r.icon;
                  return (
                    <button
                      key={r.v}
                      type="button"
                      onClick={() => setRegRole(r.v)}
                      className={cn(
                        "flex flex-col items-center gap-1 p-2.5 rounded-lg border text-xs transition-colors",
                        regRole === r.v
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border hover:bg-secondary/60"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      {r.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {regRole === "STUDENT" && (
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label htmlFor="grade" className="text-xs">پایه</Label>
                  <select
                    id="grade"
                    value={regGrade}
                    onChange={(e) => setRegGrade(e.target.value)}
                    className="w-full h-9 px-3 rounded-md border bg-transparent text-sm"
                  >
                    <option value="">—</option>
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((g) => (
                      <option key={g} value={g}>پایهٔ {g}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="schoolCode" className="text-xs">کد مدرسه</Label>
                  <div className="relative">
                    <Building2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="schoolCode"
                      value={regSchoolCode}
                      onChange={(e) => setRegSchoolCode(e.target.value)}
                      placeholder="SCH-1001"
                      className="pr-9 font-mono text-xs"
                    />
                  </div>
                </div>
              </div>
            )}

            <Button type="submit" className="w-full" disabled={busy || !passwordChecks.length}>
              {busy ? <div className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" /> : "ثبت‌نام"}
            </Button>

            <div className="text-center text-xs text-muted-foreground pt-2">
              حساب دارید؟{" "}
              <button type="button" onClick={() => setMode("login")} className="text-primary hover:underline font-medium">
                وارد شوید
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
