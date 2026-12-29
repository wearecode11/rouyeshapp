"use client";

import * as React from "react";
import { useSession } from "@/hooks/use-session";

/** This component is kept for future use; currently auth happens via Landing page. */
export function AuthGate({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
