"use client";

import * as React from "react";
import ReactMarkdown from "react-markdown";
import { BookOpen, Play, CheckCircle2, XCircle, ChevronDown, ExternalLink, FileText } from "lucide-react";
import type { DisplayPayload, QuranDisplay, ChartDisplay } from "@/lib/agent/types";
import { cn } from "@/lib/utils";
import { PdfReader } from "./pdf-reader";

// ── Quran viewer ────────────────────────────────────────────
function QuranViewer({ d }: { d: QuranDisplay }) {
  const [selWord, setSelWord] = React.useState<string | null>(null);
  return (
    <div className="space-y-3" dir="rtl">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span className="font-bold text-emerald-300">{d.title}</span>
        <span>{d.source}</span>
      </div>
      {d.ayahs.map((a) => (
        <div key={a.number} className={cn("rounded-xl border p-3 transition-colors", a.number === d.highlightAyah ? "border-amber-400/60 bg-amber-400/10" : "border-white/10 bg-white/5")}>
          <div className="mb-1 flex items-center gap-2 text-[10px] text-slate-500">
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-300">آیه {toFa(a.number)}</span>
            <span className="rounded-full bg-slate-500/15 px-2 py-0.5">سوره {d.surahNameFa}</span>
          </div>
          <p className="font-arabic text-xl leading-[2.1] text-slate-100">
            {a.text.split(" ").map((w, i) => (
              <button
                key={i}
                onClick={() => setSelWord(w === selWord ? null : w)}
                className={cn("rounded px-0.5 transition-colors hover:bg-emerald-400/20", w === selWord && "bg-emerald-400/30 text-emerald-200")}
              >
                {w}
              </button>
            ))}
          </p>
          <p className="mt-1.5 text-sm leading-7 text-slate-300">{a.translationFa}</p>
          {selWord && (
            <div className="mt-2 flex items-center gap-2 rounded-lg bg-slate-800/80 px-3 py-2 text-xs text-slate-300">
              <span className="font-arabic text-base text-amber-200">{selWord}</span>
              <span className="text-slate-500">— برای معنی و ریشهٔ این واژه از یار رشد بپرس.</span>
              <button onClick={() => setSelWord(null)} className="mr-auto text-slate-500 hover:text-slate-300">بستن</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ── Nahj viewer ─────────────────────────────────────────────
function NahjViewer({ d }: { d: Extract<DisplayPayload, { type: "nahj_viewer" }> }) {
  const kindLabel = d.kind === "SERMON" ? "خطبه" : d.kind === "LETTER" ? "نامه" : "حکمت";
  return (
    <div className="space-y-3" dir="rtl">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-violet-300">{kindLabel} {toFa(d.number)}</span>
        <span className="text-slate-500">{d.source}</span>
      </div>
      {d.verified ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-300">
          <CheckCircle2 className="h-3 w-3" /> تأیید کارشناس
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] text-amber-300">نیازمند تأیید کارشناس</span>
      )}
      <p className="font-arabic rounded-xl border border-violet-400/20 bg-violet-500/5 p-4 text-xl leading-[2.1] text-slate-100">{d.arabic}</p>
      <p className="text-sm leading-7 text-slate-300">{d.translationFa}</p>
      {d.commentary && <p className="rounded-lg bg-white/5 p-3 text-xs leading-6 text-slate-400">شرح: {d.commentary}</p>}
    </div>
  );
}

// ── Charts ──────────────────────────────────────────────────
function ChartCard({ d }: { d: ChartDisplay }) {
  const [lib, setLib] = React.useState<typeof import("recharts") | null>(null);
  React.useEffect(() => {
    import("recharts").then(setLib);
  }, []);
  if (!lib) return <div className="py-8 text-center text-xs text-slate-500">در حال ساخت نمودار…</div>;
  const { ResponsiveContainer, BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, CartesianGrid, AreaChart, Area } = lib;
  const data = d.series[0]?.data ?? [];
  const common = (
    <>
      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
      <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
      <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} width={36} />
      <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, fontSize: 12, color: "#e2e8f0" }} />
    </>
  );
  const color = d.series[0]?.color ?? "#34d399";
  const chart =
    d.chartKind === "pie" ? (
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="label" outerRadius={90} label={{ fill: "#e2e8f0", fontSize: 11 }}>
          {data.map((_, i) => (
            <Cell key={i} fill={["#34d399", "#22d3ee", "#a78bfa", "#fbbf24", "#fb7185"][i % 5]} />
          ))}
        </Pie>
        <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, fontSize: 12 }} />
      </PieChart>
    ) : d.chartKind === "line" ? (
      <LineChart data={data}>
        {common}
        <Line type="monotone" dataKey="value" stroke={color} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
      </LineChart>
    ) : d.chartKind === "area" ? (
      <AreaChart data={data}>
        {common}
        <Area type="monotone" dataKey="value" stroke={color} fill={color} fillOpacity={0.25} strokeWidth={2} />
      </AreaChart>
    ) : (
      <BarChart data={data}>
        {common}
        <Bar dataKey="value" fill={color} radius={[6, 6, 0, 0]} />
      </BarChart>
    );
  return (
    <div className="space-y-2" dir="rtl">
      <div className="text-sm font-bold text-sky-300">{d.title}</div>
      <div style={{ width: "100%", height: 230 }} dir="ltr">
        <ResponsiveContainer>{chart}</ResponsiveContainer>
      </div>
      {d.insight && <p className="rounded-lg bg-sky-500/10 p-2 text-xs leading-6 text-sky-200">{d.insight}</p>}
    </div>
  );
}

// ── Table ───────────────────────────────────────────────────
function TableCard({ d }: { d: Extract<DisplayPayload, { type: "table" }> }) {
  return (
    <div className="space-y-2" dir="rtl">
      <div className="text-sm font-bold text-sky-300">{d.title}</div>
      <div className="overflow-auto rounded-xl border border-white/10">
        <table className="w-full min-w-[420px] text-xs">
          <thead>
            <tr className="bg-white/5 text-slate-300">
              {d.columns.map((c, i) => (
                <th key={i} className="px-3 py-2 text-right font-semibold">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {d.rows.map((r, i) => (
              <tr key={i} className="border-t border-white/5 text-slate-400">
                {r.map((cell, j) => (
                  <td key={j} className="px-3 py-2">{String(cell)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {d.caption && <p className="text-[10px] text-slate-500">{d.caption}</p>}
    </div>
  );
}

// ── Quiz ────────────────────────────────────────────────────
function QuizCard({ d }: { d: Extract<DisplayPayload, { type: "quiz" }> }) {
  const [answers, setAnswers] = React.useState<Record<string, number>>({});
  const [revealed, setRevealed] = React.useState(false);
  const score = d.questions.reduce((s, q) => s + (answers[q.id] === q.correctIndex ? 1 : 0), 0);
  return (
    <div className="space-y-3" dir="rtl">
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold text-amber-300">{d.title}</span>
        <span className="text-[10px] text-slate-500">{d.source ? `منبع: ${d.source}` : ""}</span>
      </div>
      {d.questions.map((q, qi) => {
        const selected = answers[q.id];
        const correct = revealed && selected === q.correctIndex;
        const wrong = revealed && selected !== undefined && selected !== q.correctIndex;
        return (
          <div key={q.id} className={cn("rounded-xl border p-3", correct ? "border-emerald-400/50 bg-emerald-400/10" : wrong ? "border-rose-400/50 bg-rose-400/10" : "border-white/10 bg-white/5")}>
            <p className="mb-2 text-sm font-medium text-slate-200">{toFa(qi + 1)}. {q.prompt}</p>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {q.options.map((opt, oi) => (
                <button
                  key={oi}
                  disabled={revealed}
                  onClick={() => setAnswers((a) => ({ ...a, [q.id]: oi }))}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-right text-xs transition-colors",
                    selected === oi ? "border-sky-400 bg-sky-400/20 text-sky-100" : "border-white/10 text-slate-300 hover:bg-white/5",
                    revealed && oi === q.correctIndex && "border-emerald-400 bg-emerald-400/20 text-emerald-100",
                  )}
                >
                  {opt}
                </button>
              ))}
            </div>
            {revealed && q.explanation && <p className="mt-2 text-[11px] leading-5 text-slate-400">توضیح: {q.explanation}</p>}
          </div>
        );
      })}
      <div className="flex items-center gap-2 pt-1">
        {!revealed ? (
          <button onClick={() => setRevealed(true)} className="rounded-lg bg-amber-400/20 px-4 py-2 text-xs font-bold text-amber-200 hover:bg-amber-400/30">
            دیدن نتایج
          </button>
        ) : (
          <span className={cn("rounded-lg px-3 py-1.5 text-xs font-bold", score >= d.questions.length / 2 ? "bg-emerald-400/20 text-emerald-300" : "bg-rose-400/20 text-rose-300")}>
            نتیجه: {toFa(score)} از {toFa(d.questions.length)}
          </span>
        )}
        <button onClick={() => { setAnswers({}); setRevealed(false); }} className="text-[11px] text-slate-500 hover:text-slate-300">شروع دوباره</button>
      </div>
    </div>
  );
}

// ── Timeline ────────────────────────────────────────────────
function TimelineCard({ d }: { d: Extract<DisplayPayload, { type: "timeline" }> }) {
  return (
    <div className="space-y-1" dir="rtl">
      <div className="mb-2 text-sm font-bold text-violet-300">{d.title}</div>
      {d.items.map((it, i) => (
        <div key={i} className="flex gap-3">
          <div className="flex flex-col items-center">
            <span className={cn("mt-1 h-2.5 w-2.5 shrink-0 rounded-full", it.state === "done" ? "bg-emerald-400" : it.state === "active" ? "bg-amber-400 ring-4 ring-amber-400/20" : "bg-slate-600")} />
            {i < d.items.length - 1 && <span className="w-px flex-1 bg-white/10" />}
          </div>
          <div className="pb-4">
            <div className="text-xs font-semibold text-slate-200">{it.title}</div>
            <div className="text-[10px] text-slate-500">{it.time}{it.description ? ` — ${it.description}` : ""}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Document (markdown) ─────────────────────────────────────
function DocumentCard({ d }: { d: Extract<DisplayPayload, { type: "document" }> }) {
  return (
    <div className="prose prose-invert prose-sm max-w-none prose-headings:text-emerald-200 prose-p:leading-7 prose-li:leading-7" dir="rtl">
      <ReactMarkdown>{d.content}</ReactMarkdown>
    </div>
  );
}

// ── Comparison ──────────────────────────────────────────────
function ComparisonCard({ d }: { d: Extract<DisplayPayload, { type: "comparison" }> }) {
  return (
    <div className="space-y-2" dir="rtl">
      <div className="text-sm font-bold text-sky-300">{d.title}</div>
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-lg bg-emerald-400/10 p-2 text-center font-bold text-emerald-200">{d.leftTitle}</div>
        <div className="rounded-lg bg-sky-400/10 p-2 text-center font-bold text-sky-200">{d.rightTitle}</div>
      </div>
      {d.rows.map((r, i) => (
        <div key={i} className="grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-white/10 p-3">
            {r.label === "متن عربی" ? <p className="font-arabic text-base leading-8 text-slate-100">{r.left}</p> : <p className="text-xs leading-6 text-slate-300">{r.left}</p>}
          </div>
          <div className="rounded-lg border border-white/10 p-3">
            {r.label === "متن عربی" ? <p className="font-arabic text-base leading-8 text-slate-100">{r.right}</p> : <p className="text-xs leading-6 text-slate-300">{r.right}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Progress dashboard ──────────────────────────────────────
function ProgressCard({ d }: { d: Extract<DisplayPayload, { type: "progress_dashboard" }> }) {
  return (
    <div className="space-y-3" dir="rtl">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {d.stats.map((s, i) => (
          <div key={i} className="rounded-xl border border-white/10 bg-white/5 p-3 text-center">
            <div className="text-lg font-black text-emerald-300">{s.value}</div>
            <div className="text-[10px] text-slate-400">{s.label}</div>
            {s.delta && <div className="mt-1 text-[9px] text-slate-500">{s.delta}</div>}
          </div>
        ))}
      </div>
      {d.chart && <ChartCard d={d.chart} />}
    </div>
  );
}

// ── Math / code ─────────────────────────────────────────────
function MathCard({ d }: { d: Extract<DisplayPayload, { type: "math" }> }) {
  return (
    <div className="space-y-2" dir="rtl">
      <div className="text-sm font-bold text-sky-300">{d.title}</div>
      <div className="rounded-xl bg-slate-900 p-4 text-center text-xl text-slate-100" dir="ltr">{d.expression}</div>
      {d.steps?.map((s, i) => (
        <div key={i} className="text-xs text-slate-400">{toFa(i + 1)}. {s}</div>
      ))}
    </div>
  );
}

function CodeCard({ d }: { d: Extract<DisplayPayload, { type: "code" }> }) {
  return (
    <div className="space-y-2">
      <div className="text-sm font-bold text-sky-300">{d.title} <span className="text-[10px] text-slate-500">({d.language})</span></div>
      <pre className="overflow-auto rounded-xl bg-slate-950 p-3 text-xs leading-6 text-slate-200" dir="ltr">{d.code}</pre>
    </div>
  );
}

// ── Main renderer ───────────────────────────────────────────
export function DisplayRenderer({ display }: { display: DisplayPayload }) {
  switch (display.type) {
    case "quran_viewer":
      return <QuranViewer d={display} />;
    case "nahj_viewer":
      return <NahjViewer d={display} />;
    case "pdf_viewer": {
      const d = display as Extract<DisplayPayload, { type: "pdf_viewer" }>;
      return (
        <div className="space-y-2" dir="rtl">
          <div className="text-sm font-bold text-sky-300">{d.title}</div>
          <PdfReader url={d.url} initialPage={d.page ?? 1} highlight={d.highlight} />
        </div>
      );
    }
    case "chart":
      return <ChartCard d={display} />;
    case "table":
      return <TableCard d={display} />;
    case "quiz":
      return <QuizCard d={display} />;
    case "timeline":
      return <TimelineCard d={display} />;
    case "document":
      return <DocumentCard d={display} />;
    case "comparison":
      return <ComparisonCard d={display} />;
    case "progress_dashboard":
      return <ProgressCard d={display} />;
    case "math":
      return <MathCard d={display} />;
    case "code":
      return <CodeCard d={display} />;
    default:
      return null;
  }
}

function toFa(n: number): string {
  return String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}
