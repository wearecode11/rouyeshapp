"use client";

import * as React from "react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  LayoutDashboard, Sparkles, BookOpen, Moon, Target, TreePine,
  Trophy, Library, PenTool, CalendarDays, FolderOpen, User,
  Bell, Settings, HelpCircle, Shield, Search, BookMarked,
  GraduationCap, Users,
} from "lucide-react";
import type { ViewKey } from "@/hooks/use-hash-route";

const ITEMS: { view: ViewKey; label: string; icon: React.ComponentType<{ className?: string }>; group: string }[] = [
  { view: "dashboard", label: "داشبورد", icon: LayoutDashboard, group: "اصلی" },
  { view: "ai", label: "یار رشد — دستیار هوشمند", icon: Sparkles, group: "اصلی" },
  { view: "quran", label: "قرآن هوشمند", icon: BookOpen, group: "یادگیری" },
  { view: "prayer", label: "نماز من", icon: Moon, group: "یادگیری" },
  { view: "missions", label: "مأموریت‌ها", icon: Target, group: "یادگیری" },
  { view: "growth", label: "درخت رشد", icon: TreePine, group: "یادگیری" },
  { view: "competitions", label: "مسابقات", icon: Trophy, group: "رشد" },
  { view: "library", label: "کتابخانه دیجیتال", icon: Library, group: "رشد" },
  { view: "whiteboard", label: "تخته هوشمند", icon: PenTool, group: "ابزار" },
  { view: "activities", label: "فعالیت‌ها", icon: CalendarDays, group: "رشد" },
  { view: "portfolio", label: "استعدادهای من", icon: FolderOpen, group: "شخصی" },
  { view: "profile", label: "پروفایل", icon: User, group: "شخصی" },
  { view: "notifications", label: "اعلان‌ها", icon: Bell, group: "شخصی" },
  { view: "settings", label: "تنظیمات", icon: Settings, group: "شخصی" },
  { view: "admin", label: "پنل مدیریت", icon: Shield, group: "مدیریتی" },
  { view: "help", label: "راهنما و پشتیبانی", icon: HelpCircle, group: "شخصی" },
];

export function CommandPalette({
  open,
  onOpenChange,
  navigate,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  navigate: (v: ViewKey) => void;
}) {
  const groups = React.useMemo(() => {
    const map = new Map<string, typeof ITEMS>();
    for (const item of ITEMS) {
      const arr = map.get(item.group) ?? [];
      arr.push(item);
      map.set(item.group, arr);
    }
    return Array.from(map.entries());
  }, []);

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="جستجوی بخش، ابزار یا صفحه…" />
      <CommandList>
        <CommandEmpty>نتیجه‌ای یافت نشد.</CommandEmpty>
        {groups.map(([group, items]) => (
          <CommandGroup key={group} heading={group}>
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <CommandItem
                  key={item.view}
                  value={`${item.label} ${item.view}`}
                  onSelect={() => {
                    navigate(item.view);
                    onOpenChange(false);
                  }}
                  className="gap-3"
                >
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  <span>{item.label}</span>
                </CommandItem>
              );
            })}
          </CommandGroup>
        ))}
      </CommandList>
    </CommandDialog>
  );
}
