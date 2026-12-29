"use client";

import * as React from "react";

export type ViewKey =
  | "dashboard"
  | "ai"
  | "quran"
  | "knowledge"
  | "prayer"
  | "missions"
  | "growth"
  | "competitions"
  | "library"
  | "whiteboard"
  | "activities"
  | "portfolio"
  | "profile"
  | "notifications"
  | "admin"
  | "teacher"
  | "deputy"
  | "settings"
  | "help";

const VALID_VIEWS = new Set<ViewKey>([
  "dashboard", "ai", "quran", "knowledge", "prayer", "missions", "growth",
  "competitions", "library", "whiteboard", "activities",
  "portfolio", "profile", "notifications", "admin", "teacher",
  "deputy", "settings", "help",
]);

export function useHashRoute() {
  const [hash, setHash] = React.useState<string>("");

  React.useEffect(() => {
    const update = () => {
      const h = window.location.hash.replace(/^#\/?/, "").trim() || "dashboard";
      setHash(h);
    };
    update();
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  const view: ViewKey = (VALID_VIEWS.has(hash.split("?")[0] as ViewKey) ? hash.split("?")[0] : "dashboard") as ViewKey;
  const param = hash.includes("/") ? hash.split("/")[1] : undefined;
  const queryString = hash.includes("?") ? hash.split("?")[1] : "";
  const params = new URLSearchParams(queryString);

  const navigate = React.useCallback((v: ViewKey, param?: string, queryString?: string) => {
    let hash = v;
    if (param) hash += `/${param}`;
    if (queryString) hash += `?${queryString}`;
    window.location.hash = hash;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  return { view, param, params, navigate };
}
