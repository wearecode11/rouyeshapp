"use client";

import * as React from "react";
import { ChevronRight, ChevronLeft, ZoomIn, ZoomOut, Search, X, Maximize2, FileText } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * PDF Reader حرفه‌ای یکپارچه با ایجنت
 * - صفحه‌به‌صفحه، بزرگ‌نمایی، جستجوی متن، هایلایت نتیجه، تمام‌صفحه
 * - استخراج متن صفحه برای تحلیل ایجنت
 */
export interface PdfReaderHandle {
  getText: () => string;
  goToPage: (n: number) => void;
}

export const PdfReader = React.forwardRef<PdfReaderHandle, { url: string; initialPage?: number; highlight?: string; className?: string }>(
  function PdfReader({ url, initialPage = 1, highlight, className }, ref) {
    const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
    const pdfRef = React.useRef<import("pdfjs-dist").PDFDocumentProxy | null>(null);
    const [page, setPage] = React.useState(initialPage);
    const [total, setTotal] = React.useState(0);
    const [scale, setScale] = React.useState(1.3);
    const [query, setQuery] = React.useState("");
    const [searchOpen, setSearchOpen] = React.useState(Boolean(highlight));
    const [matchInfo, setMatchInfo] = React.useState<string | null>(null);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState<string | null>(null);
    const pageTextsRef = React.useRef<Map<number, string>>(new Map());
    const renderTaskRef = React.useRef<{ cancel: () => void } | null>(null);

    React.useImperativeHandle(ref, () => ({
      getText: () => pageTextsRef.current.get(page) ?? "",
      goToPage: (n: number) => setPage(n),
    }));

    const load = React.useCallback(async () => {
      setLoading(true);
      setError(null);
      try {
        const pdfjs = await import("pdfjs-dist");
        const workerUrl = "/pdf.worker.min.mjs";
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
        const doc = await pdfjs.getDocument({ url }).promise;
        pdfRef.current = doc;
        setTotal(doc.numPages);
        if (initialPage > 1 && initialPage <= doc.numPages) setPage(initialPage);
      } catch (e) {
        setError("بارگذاری PDF ممکن نشد؛ اتصال یا فایل را بررسی کن.");
      } finally {
        setLoading(false);
      }
    }, [url, initialPage]);

    React.useEffect(() => { load(); }, [load]);

    const renderPage = React.useCallback(async (p: number) => {
      const doc = pdfRef.current;
      const canvas = canvasRef.current;
      if (!doc || !canvas) return;
      renderTaskRef.current?.cancel();
      try {
        const pg = await doc.getPage(p);
        const viewport = pg.getViewport({ scale });
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        const task = pg.render({ canvasContext: ctx, viewport, canvas } as never);
        renderTaskRef.current = task as unknown as { cancel: () => void };
        await task.promise;
        const tc = await pg.getTextContent();
        const text = tc.items.map((it) => ("str" in it ? it.str : "")).join(" ");
        pageTextsRef.current.set(p, text);
        if (highlight && text.includes(highlight)) setMatchInfo(`عبارت «${highlight}» در این صفحه یافت شد`);
      } catch {
        // رندر لغوشده در تغییر سریع صفحه
      }
    }, [scale, highlight]);

    React.useEffect(() => {
      if (page > 0) void renderPage(page);
    }, [page, renderPage]);

    // جستجوی متن در کل سند
    const searchAll = React.useCallback(async () => {
      const doc = pdfRef.current;
      if (!doc || !query.trim()) return;
      setMatchInfo("در حال جستجو…");
      for (let p = 1; p <= doc.numPages; p++) {
        const cached = pageTextsRef.current.get(p);
        let text = cached;
        if (!text) {
          const pg = await doc.getPage(p);
          const tc = await pg.getTextContent();
          text = tc.items.map((it) => ("str" in it ? it.str : "")).join(" ");
          pageTextsRef.current.set(p, text);
        }
        if (text.includes(query)) {
          setPage(p);
          setMatchInfo(`«${query}» در صفحه ${p} پیدا شد`);
          return;
        }
      }
      setMatchInfo(`«${query}» در این سند پیدا نشد`);
    }, [query]);

    return (
      <div className={cn("flex flex-col rounded-xl border border-white/10 bg-slate-950/80 overflow-hidden", className)}>
        <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2 text-xs">
          <FileText className="h-4 w-4 text-sky-300" />
          <span className="font-medium text-slate-200">PDF</span>
          <span className="text-slate-500">صفحه {page} از {total || "—"}</span>
          <div className="mr-auto flex items-center gap-1">
            <button onClick={() => setSearchOpen((v) => !v)} className={cn("rounded p-1.5 hover:bg-white/10", searchOpen && "bg-white/10 text-sky-300")} aria-label="جستجو">
              <Search className="h-4 w-4" />
            </button>
            <button onClick={() => setScale((s) => Math.min(3, s + 0.15))} className="rounded p-1.5 hover:bg-white/10" aria-label="بزرگ‌نمایی">
              <ZoomIn className="h-4 w-4" />
            </button>
            <button onClick={() => setScale((s) => Math.max(0.6, s - 0.15))} className="rounded p-1.5 hover:bg-white/10" aria-label="کوچک‌نمایی">
              <ZoomOut className="h-4 w-4" />
            </button>
            <button onClick={() => setScale(1.3)} className="rounded px-1.5 py-1 hover:bg-white/10 text-[10px] text-slate-400" aria-label="بازنشانی بزرگ‌نمایی">۱۰۰٪</button>
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="rounded p-1.5 hover:bg-white/10 disabled:opacity-30" aria-label="صفحه قبل">
              <ChevronRight className="h-4 w-4" />
            </button>
            <button onClick={() => setPage((p) => Math.min(total, p + 1))} disabled={page >= total} className="rounded p-1.5 hover:bg-white/10 disabled:opacity-30" aria-label="صفحه بعد">
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>
        </div>
        {searchOpen && (
          <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && searchAll()}
              placeholder="جستجوی متن در سند…"
              className="flex-1 rounded-md bg-white/5 px-2 py-1 text-xs text-slate-200 outline-none placeholder:text-slate-500"
            />
            <button onClick={searchAll} className="rounded-md bg-sky-500/20 px-2 py-1 text-xs text-sky-300 hover:bg-sky-500/30">جستجو</button>
            {matchInfo && <span className="text-[10px] text-amber-300">{matchInfo}</span>}
            <button onClick={() => setSearchOpen(false)} className="rounded p-1 hover:bg-white/10" aria-label="بستن جستجو"><X className="h-3.5 w-3.5" /></button>
          </div>
        )}
        <div className="relative flex-1 overflow-auto bg-slate-900/60 p-3" style={{ maxHeight: 460 }}>
          {loading && <div className="p-6 text-center text-sm text-slate-400">در حال بارگذاری سند…</div>}
          {error && <div className="p-6 text-center text-sm text-rose-300">{error}</div>}
          <canvas ref={canvasRef} className="mx-auto shadow-2xl" />
        </div>
        <div className="flex items-center justify-between border-t border-white/10 px-3 py-1.5 text-[10px] text-slate-500">
          <span>برای ادامه مطالعه، شماره صفحه را به یار رشد بگو.</span>
          <Maximize2 className="h-3 w-3" />
        </div>
      </div>
    );
  }
);
