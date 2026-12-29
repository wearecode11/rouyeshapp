"use client";

import * as React from "react";
import {
  HelpCircle, LifeBuoy, MessageSquare, Mail, Phone, Bug, Send,
  ChevronDown, Info, Heart, ShieldCheck, Sparkles, Loader2, Globe,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";
import type { SessionUser } from "@/hooks/use-session";
import { toast } from "@/hooks/use-toast";

const FAQS = [
  {
    q: "رویش چیست و چه کمکی به من می‌کند؟",
    a: "رویش پلتفرمی هوشمند برای رشد همه‌جانبهٔ دانش‌آموزان است. در این پلتفرم می‌توانید قرآن بخوانید، نماز را یاد بگیرید، مأموریت‌های روزانه انجام دهید، در مسابقات شرکت کنید، از یار رشد (هوش مصنوعی) سؤال بپرسید و درخت رشد خود را ببینید. هر فعالیتی به شما امتیاز و سطح می‌دهد.",
  },
  {
    q: "چطور امتیاز رشد بگیرم و سطحم بالا برود؟",
    a: "با انجام مأموریت‌های روزانه و هفتگی، تکمیل درس‌های نماز، خواندن و حفظ آیات قرآن، شرکت در آزمون‌ها و مسابقات، ثبت نمونه‌کارها و کار با یار رشد، امتیاز جمع می‌کنید. هر ۱۰۰ امتیاز اول، شما را به سطح بعد می‌رساند. در صفحهٔ داشبورد، نوار پیشرفت تا سطح بعد را می‌بینید.",
  },
  {
    q: "یار رشد چیست و چطور از آن استفاده کنم؟",
    a: "یار رشد یک دستیار هوش مصنوعی است که می‌تواند به سؤال‌های درسی، قرآنی و پرورشی شما پاسخ دهد. کافی است از منوی کناری به بخش «یار رشد» بروید، گفت‌وگوی جدیدی شروع کنید و سؤالتان را بپرسید. پاسخ‌های یار رشد راهنمایی‌اند و جایگزین نظر متخصص نمی‌شوند.",
  },
  {
    q: "آیا اطلاعات من امن است؟",
    a: "بله. اطلاعات شما طبق سیاست حریم خصوصی رویش نگهداری می‌شود و در اختیار اشخاص ثالث قرار نمی‌گیرد. در بخش تنظیمات می‌توانید کنترل کنید چه کسی پروفایل و نمونه‌کارهایتان را می‌بیند و آیا در رتبه‌بندی نمایش داده می‌شوید یا خیر. در رتبه‌بندی استان و کشور، نام‌ها به‌صورت محافظه‌کارانه نمایش داده می‌شوند.",
  },
  {
    q: "چطور در مسابقات شرکت کنم؟",
    a: "از منوی «مسابقات و رتبه‌بندی» می‌توانید مسابقات فعال را ببینید و در آن‌ها ثبت‌نام کنید. همچنین آزمون‌های سریع در دسترس هستند که با پاسخ به پرسش‌ها، امتیاز سریع می‌گیرید. جایگاه خود را در رتبه‌بندی مدرسه، استان و کشور هم می‌توانید ببینید.",
  },
  {
    q: "اگر به مشکل برخوردم یا پیشنهاد داشتم چه کنم؟",
    a: "از بخش «گزارش مشکل» در همین صفحه می‌توانید مشکل یا پیشنهاد خود را برای ما ارسال کنید. همچنین می‌توانید با پشتیبانی از طریق ایمیل یا تلفن تماس بگیرید. تیم ما در اسرع وقت پاسخ خواهد داد.",
  },
];

export function HelpView({ user }: { user: SessionUser }) {
  void user;
  const [openBug, setOpenBug] = React.useState(false);
  const [bugTitle, setBugTitle] = React.useState("");
  const [bugBody, setBugBody] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const submitBug = async () => {
    if (!bugTitle.trim() || !bugBody.trim()) {
      toast({ title: "عنوان و توضیح را پر کن", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    await new Promise((r) => setTimeout(r, 800));
    toast({
      title: "گزارش ارسال شد",
      description: "ممنون از همراهیت! تیم پشتیبانی به‌زودی بررسی می‌کند.",
    });
    setBugTitle("");
    setBugBody("");
    setOpenBug(false);
    setSubmitting(false);
  };

  return (
    <div dir="rtl" className="p-4 lg:p-6 max-w-3xl mx-auto space-y-5">
      {/* Hero */}
      <Card className="p-5 lg:p-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-lg bg-secondary flex items-center justify-center shrink-0">
            <LifeBuoy className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold">راهنما و پشتیبانی</h1>
            <p className="text-sm text-muted-foreground mt-1">سؤالات رایج و راه‌های ارتباط با تیم رویش</p>
          </div>
        </div>
      </Card>

      {/* FAQ */}
      <Card className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <HelpCircle className="h-4 w-4 text-muted-foreground" />
          <h3 className="font-bold">سؤالات متداول</h3>
        </div>
        <Accordion type="single" collapsible className="w-full">
          {FAQS.map((f, i) => (
            <AccordionItem key={i} value={`item-${i}`} className="border-b last:border-0">
              <AccordionTrigger className="text-right hover:no-underline py-3 text-sm font-medium">
                <span className="flex-1 text-right">{f.q}</span>
                <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
              </AccordionTrigger>
              <AccordionContent className="text-sm text-muted-foreground leading-7 pb-4">
                {f.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Card>

      {/* Contact support */}
      <Card className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <MessageSquare className="h-4 w-4 text-muted-foreground" />
          <h3 className="font-bold">تماس با پشتیبانی</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <a
            href="mailto:support@rouyesh.ir"
            className="rounded-lg border bg-card hover:bg-secondary p-4 transition-colors flex items-start gap-3"
          >
            <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center shrink-0">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-sm">ایمیل</p>
              <p className="text-xs text-muted-foreground mt-0.5" dir="ltr">support@rouyesh.ir</p>
            </div>
          </a>
          <a
            href="tel:1840"
            className="rounded-lg border bg-card hover:bg-secondary p-4 transition-colors flex items-start gap-3"
          >
            <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center shrink-0">
              <Phone className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-sm">تلفن پشتیبانی</p>
              <p className="text-xs text-muted-foreground mt-0.5" dir="ltr">۱۸۴۰ (داخلی آموزش)</p>
            </div>
          </a>
        </div>
        <Button variant="outline" className="w-full mt-4 gap-1.5" onClick={() => setOpenBug(true)}>
          <Bug className="h-3.5 w-3.5" />
          گزارش مشکل
        </Button>
      </Card>

      {/* About Rouyesh */}
      <Card className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <Info className="h-4 w-4 text-muted-foreground" />
          <h3 className="font-bold">دربارهٔ رویش</h3>
        </div>
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-lg bg-secondary flex items-center justify-center text-xl font-bold shrink-0">
            رویش
          </div>
          <div className="flex-1">
            <p className="font-bold text-base">رویش</p>
            <p className="text-xs text-muted-foreground">پلتفرم هوشمند رشد دانش‌آموزی</p>
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              <Badge variant="outline" className="text-[10px]">نسخهٔ ۱.۰.۰ (دمو)</Badge>
              <Badge variant="outline" className="text-[10px] gap-1">
                <Heart className="h-2.5 w-2.5" />
                وزارت آموزش و پرورش
              </Badge>
            </div>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t grid grid-cols-3 gap-2 text-center">
          <Stat icon={<Sparkles className="h-3.5 w-3.5" />} label="امکانات" value="۲۰+" />
          <Stat icon={<Globe className="h-3.5 w-3.5" />} label="استان‌ها" value="۳۱" />
          <Stat icon={<ShieldCheck className="h-3.5 w-3.5" />} label="حریم خصوصی" value="محترم" />
        </div>
      </Card>

      {/* Bug dialog */}
      <Dialog open={openBug} onOpenChange={setOpenBug}>
        <DialogContent className="max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bug className="h-4 w-4" />
              گزارش مشکل
            </DialogTitle>
            <DialogDescription>
              مشکل یا پیشنهادت را برای ما بنویس.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="bug-title" className="text-xs">عنوان</Label>
              <Input
                id="bug-title"
                value={bugTitle}
                onChange={(e) => setBugTitle(e.target.value)}
                placeholder="خلاصهٔ مشکل…"
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="bug-body" className="text-xs">توضیح</Label>
              <Textarea
                id="bug-body"
                value={bugBody}
                onChange={(e) => setBugBody(e.target.value)}
                rows={5}
                placeholder="شرح کامل مشکل یا پیشنهاد…"
                className="mt-1 resize-none"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenBug(false)}>انصراف</Button>
            <Button onClick={submitBug} disabled={submitting} className="gap-1.5">
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              ارسال گزارش
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-lg bg-secondary p-2">
      <div className="inline-flex items-center justify-center text-muted-foreground mb-1">
        {icon}
      </div>
      <p className="text-sm font-bold">{value}</p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}
