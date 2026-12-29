"use client";

import * as React from "react";
import { Landing } from "@/components/views/landing";
import { AuthGate } from "@/components/auth/auth-gate";
import { AppShell } from "@/components/app-shell";
import { useSession } from "@/hooks/use-session";

export default function Home() {
  const { user, loading } = useSession();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="relative w-16 h-16">
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 animate-pulse" />
            <div className="absolute inset-2 rounded-xl bg-background flex items-center justify-center text-2xl">
              🌱
            </div>
          </div>
          <p className="text-muted-foreground text-sm">در حال بارگذاری رویش…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Landing />;
  }

  return (
    <AppShell user={user}>
      {/* placeholder, will be replaced by view router */}
    </AppShell>
  );
}
