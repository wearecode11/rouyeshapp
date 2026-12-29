"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Mic, MicOff, Send, Square, Volume2, VolumeX, History, X, ChevronLeft, ChevronRight, Sparkles, Radio, Loader2, CheckCircle2, AlertTriangle, PanelRightOpen, PanelRightClose, Eye, EyeOff, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/hooks/use-session";
import { AgentOrb, type AgentOrbHandle } from "@/components/agent/agent-orb";
import { LocalVoiceEngine } from "@/components/agent/voice-engine";
import { GeminiLiveClient, type GeminiLiveState } from "@/components/agent/gemini-live";
import { DisplayRenderer } from "@/components/agent/display-renderer";
import type { AgentState, DisplayPayload, ToolExecution } from "@/lib/agent/types";
import { AGENT_STATE_LABELS } from "@/lib/agent/types";

type Mode = "agent-voice" | "gemini-live" | "text";
type Msg = { id: string; role: "user" | "assistant"; content: string; displays?: DisplayPayload[]; pending?: boolean };

const SUGGESTIONS = [
  "سوره حمد را باز کن و آیه‌به‌آیه توضیح بده",
  "آیه‌ای دربارهٔ امید پیدا کن",
  "درس وضو را نمایش بده",
  "یک آزمون ۵ سؤالی از فصل علوم بساز",
  "برنامه مطالعه ۷ روزه برای ریاضی بده",
  "پیشرفت من را نشان بده",
];

export function AIWorkspaceView({ user }: { user: SessionUser }) {
  const orbRef = React.useRef<AgentOrbHandle | null>(null);
  const voiceRef = React.useRef<LocalVoiceEngine | null>(null);
  const geminiRef = React.useRef<GeminiLiveClient | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);

  // ── state
  const [mode, setMode] = React.useState<Mode>("agent-voice");
  const [agentState, setAgentState] = React.useState<AgentState>("idle");
  const [geminiState, setGeminiState] = React.useState<GeminiLiveState>("disconnected");
  const [geminiEnabled, setGeminiEnabled] = React.useState(false);
  const [voiceCfgLoaded, setVoiceCfgLoaded] = React.useState(false);
  const [messages, setMessages] = React.useState<Msg[]>([]);
  const [input, setInput] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [conversationId, setConversationId] = React.useState<string | undefined>(undefined);
  const [tools, setTools] = React.useState<ToolExecution[]>([]);
  const [displays, setDisplays] = React.useState<DisplayPayload[]>([]);
  const [activeDisplay, setActiveDisplay] = React.useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const [displayOpen, setDisplayOpen] = React.useState(false);
  const [interim, setInterim] = React.useState("");
  const [micOn, setMicOn] = React.useState(false);
  const [muted, setMuted] = React.useState(false);
  const [conversations, setConversations] = React.useState<{ id: string; title: string; updatedAt: string }[]>([]);
  const [speakEnabled, setSpeakEnabled] = React.useState(true);
  const [fallbackNote, setFallbackNote] = React.useState(false);

  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const inputRef = React.useRef<HTMLTextAreaElement | null>(null);

  // ── voice config
  React.useEffect(() => {
    fetch("/api/agent/voice-config", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setGeminiEnabled(Boolean(d?.geminiLive?.enabled));
        if (d?.geminiLive?.apiKey) {
          (window as unknown as { __GEMINI_KEY?: string }).__GEMINI_KEY = d.geminiLive.apiKey;
          (window as unknown as { __GEMINI_CFG?: { model: string; voice: string } }).__GEMINI_CFG = { model: d.geminiLive.model, voice: d.geminiLive.voice };
        }
      })
      .catch(() => {})
      .finally(() => setVoiceCfgLoaded(true));
  }, []);

  // ── local voice engine
  React.useEffect(() => {
    const engine = new LocalVoiceEngine({
      onState: (s) => {
        if (modeRef.current === "agent-voice") {
          setAgentState(s === "listening" ? "listening" : s === "speaking" ? "speaking" : agentStateRef.current);
          setMicOn(s === "listening");
        }
      },
      onInterim: (t) => setInterim(t),
      onFinal: (t) => {
        setInterim("");
        if (t === "__MIC_DENIED__") {
          toast.error("دسترسی به میکروفون رد شد؛ از حالت متنی استفاده کن.");
          return;
        }
        if (t.trim()) void send(t.trim());
      },
      onLevel: (l) => orbRef.current?.setLevel(l),
    });
    voiceRef.current = engine;
    return () => engine.dispose();
  }, []);

  const modeRef = React.useRef<Mode>(mode);
  const agentStateRef = React.useRef<AgentState>(agentState);
  React.useEffect(() => { modeRef.current = mode; }, [mode]);
  React.useEffect(() => { agentStateRef.current = agentState; }, [agentState]);

  // ── history
  const refreshHistory = React.useCallback(async () => {
    try {
      const r = await fetch("/api/ai/conversations", { cache: "no-store" });
      if (r.ok) {
        const d = await r.json();
        setConversations((d.conversations ?? []).slice(0, 20).map((c: { id: string; title: string; updatedAt?: string }) => ({ id: c.id, title: c.title, updatedAt: c.updatedAt ?? "" })));
      }
    } catch {}
  }, []);
  React.useEffect(() => { refreshHistory(); }, [refreshHistory]);

  const openConversation = async (id: string) => {
    try {
      const r = await fetch("/api/ai/conversations", { cache: "no-store" });
      if (!r.ok) return;
      const d = await r.json();
      const conv = (d.conversations ?? []).find((c: { id: string }) => c.id === id);
      if (!conv) return;
      setConversationId(id);
      setMessages(
        (conv.messages ?? []).map((m: { id: string; role: string; content: string }) => ({
          id: m.id,
          role: m.role === "user" ? "user" : "assistant",
          content: m.content,
        })),
      );
      setTools([]);
      setDisplays([]);
      setHistoryOpen(false);
    } catch {}
  };

  const newConversation = () => {
    setConversationId(undefined);
    setMessages([]);
    setTools([]);
    setDisplays([]);
    setActiveDisplay(null);
    setFallbackNote(false);
  };

  // ── send pipeline (agent)
  const send = React.useCallback(async (text: string) => {
    if (!text.trim() || busy) return;
    setInput("");
    setBusy(true);
    setAgentState("processing");
    setFallbackNote(false);
    const userMsg: Msg = { id: `u-${Date.now()}`, role: "user", content: text };
    setMessages((p) => [...p, userMsg]);
    const assistantId = `a-${Date.now()}`;
    setMessages((p) => [...p, { id: assistantId, role: "assistant", content: "", pending: true }]);

    const ac = new AbortController();
    abortRef.current = ac;
    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, conversationId }),
        signal: ac.signal,
      });
      if (!res.ok || !res.body) throw new Error("agent-failed");
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      let finalText = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const events = buf.split("\n\n");
        buf = events.pop() ?? "";
        for (const ev of events) {
          const line = ev.replace(/^data: /, "").trim();
          if (!line) continue;
          let payload: { type?: string; state?: AgentState; tool?: ToolExecution; display?: DisplayPayload; text?: string };
          try {
            payload = JSON.parse(line);
          } catch {
            continue;
          }
          if (payload.type === "state" && payload.state) setAgentState(payload.state);
          if (payload.type === "tool" && payload.tool) {
            setTools((prev) => {
              const idx = prev.findIndex((t) => t.toolId === payload.tool!.toolId && t.state === "running");
              if (idx >= 0) {
                const copy = [...prev];
                copy[idx] = payload.tool!;
                return copy;
              }
              return [...prev, payload.tool!];
            });
          }
          if (payload.type === "display" && payload.display) {
            setDisplays((prev) => {
              const key = payload.display!.refKey ?? payload.display!.id;
              const existing = prev.findIndex((d) => (d.refKey ?? d.id) === key);
              if (existing >= 0) {
                const copy = [...prev];
                copy[existing] = payload.display!;
                return copy;
              }
              return [...prev, payload.display!];
            });
            setActiveDisplay(payload.display.refKey ?? payload.display.id);
            setDisplayOpen(true);
          }
          if (payload.type === "text" && payload.text != null) {
            finalText = payload.text;
            setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, content: payload.text!, pending: false } : m)));
          }
          if (payload.type === "done") {
            try {
              const meta = JSON.parse(payload.text ?? "{}");
              if (meta.conversationId) setConversationId(meta.conversationId);
              if (meta.fallback) setFallbackNote(true);
            } catch {}
          }
        }
      }
      // صدای پاسخ
      if (speakEnabled && finalText && modeRef.current === "agent-voice") {
        setAgentState("speaking");
        await voiceRef.current?.speak(finalText);
        setAgentState(displays.length ? "displaying" : "idle");
      } else {
        setAgentState("idle");
      }
      refreshHistory();
    } catch (e) {
      if ((e as Error).name !== "AbortError") {
        setAgentState("error");
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: "ارتباط با ایجنت برقرار نشد. دوباره تلاش کن.", pending: false } : m)),
        );
      }
    } finally {
      setBusy(false);
    }
  }, [busy, conversationId, speakEnabled, displays.length, refreshHistory]);

  // ── mic
  const toggleMic = async () => {
    if (micOn) {
      voiceRef.current?.stopListening();
      setMicOn(false);
      return;
    }
    const ok = await voiceRef.current?.startListening("fa-IR");
    if (!ok) {
      toast.message("تشخیص گفتار مرورگر در دسترس نیست؛ از حالت متنی استفاده کن.", { description: "برای گفتگوی زنده کامل، کلید Gemini Live را تنظیم کن." });
    }
  };

  // ── Gemini live
  const toggleGemini = async () => {
    const key = (window as unknown as { __GEMINI_KEY?: string }).__GEMINI_KEY;
    if (geminiState !== "disconnected") {
      geminiRef.current?.disconnect();
      setGeminiState("disconnected");
      setAgentState("idle");
      return;
    }
    if (!key) {
      toast.message("Gemini Live فعال نیست", { description: "متغیر GEMINI_API_KEY را در .env تنظیم کن." });
      return;
    }
    const cfg = (window as unknown as { __GEMINI_CFG?: { model: string; voice: string } }).__GEMINI_CFG;
    const client = new GeminiLiveClient({
      apiKey: key,
      model: cfg?.model,
      voice: cfg?.voice,
      handlers: {
        onStateChange: (s, detail) => {
          setGeminiState(s);
          if (s === "listening") setAgentState("listening");
          else if (s === "speaking") setAgentState("speaking");
          else if (s === "error") {
            setAgentState("error");
            if (detail) toast.error(detail);
          } else if (s === "connected") setAgentState("idle");
        },
        onUserTranscript: (t, fin) => {
          if (!fin) setInterim(t);
        },
        onAgentTranscript: (t, fin) => {
          if (fin) {
            setMessages((p) => [...p, { id: `g-${Date.now()}`, role: "assistant", content: t }]);
            setInterim("");
          }
        },
      },
    });
    geminiRef.current = client;
    await client.connect(key);
  };

  // ── confirm tool
  const confirmTool = async (t: ToolExecution) => {
    const args = { ...(t.pendingArgs ?? {}), confirmed: true };
    setTools((prev) => prev.map((x) => (x === t ? { ...x, state: "running", summary: "در حال اجرای تأییدشده…" } : x)));
    try {
      const r = await fetch("/api/agent/tools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toolId: t.toolId, args }),
      });
      const d = await r.json();
      const exec = d.execution as ToolExecution;
      setTools((prev) => prev.map((x) => (x.toolId === exec.toolId && x.state === "running" ? exec : x)));
      if (exec.display) {
        setDisplays((prev) => [...prev, exec.display!]);
        setActiveDisplay(exec.display.refKey ?? exec.display.id);
        setDisplayOpen(true);
      }
      if (exec.state === "completed") toast.success(exec.summary);
      else toast.error(exec.summary);
    } catch {
      toast.error("اجرای ابزار ناموفق بود");
    }
  };

  const stopAll = () => {
    abortRef.current?.abort();
    voiceRef.current?.stopSpeaking();
    geminiRef.current?.disconnect();
    setGeminiState("disconnected");
    setAgentState("idle");
    setBusy(false);
  };

  React.useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, interim]);

  const active = displays.find((d) => (d.refKey ?? d.id) === activeDisplay) ?? displays[displays.length - 1];
  const stateLabel = geminiState !== "disconnected" ? (geminiState === "connected" ? "متصل" : geminiState === "listening" ? "در حال شنیدن" : geminiState === "speaking" ? "در حال صحبت" : "در حال اتصال") : AGENT_STATE_LABELS[agentState];
  const effectiveState: AgentState = geminiState !== "disconnected" ? (geminiState === "listening" ? "listening" : geminiState === "speaking" ? "speaking" : geminiState === "error" ? "error" : "processing") : agentState;

  return (
    <div className="flex h-[calc(100vh-64px)] min-h-[560px] flex-col overflow-hidden bg-[#04060d] text-slate-200" dir="rtl">
      {/* پس‌زمینه نوری */}
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute right-[8%] top-[15%] h-72 w-72 rounded-full bg-emerald-500/10 blur-[100px]" />
        <div className="absolute left-[10%] top-[35%] h-80 w-80 rounded-full bg-sky-500/10 blur-[120px]" />
      </div>

      {/* ── Top bar ─────────────────────────────────────────── */}
      <header className="relative z-20 flex items-center gap-3 border-b border-white/5 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 to-teal-600 text-sm font-black text-slate-950">ر</span>
          <div>
            <div className="text-sm font-black text-slate-100">یار رشد</div>
            <div className="text-[9px] tracking-[0.25em] text-slate-500">ROYESH AI</div>
          </div>
        </div>

        <div className="mx-2 h-6 w-px bg-white/10" />

        <div className={cn("flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px]", stateTone(effectiveState))}>
          <span className={cn("h-1.5 w-1.5 rounded-full", effectiveState === "error" ? "bg-rose-400" : effectiveState === "listening" ? "bg-emerald-400 animate-pulse" : "bg-amber-400")} />
          {stateLabel}
        </div>

        <div className="hidden items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1 text-[10px] text-slate-400 sm:flex">
          <Radio className="h-3 w-3" />
          {voiceCfgLoaded ? (geminiEnabled ? "Gemini Live آماده" : "Gemini Live غیرفعال (کلید ندارد)") : "بررسی صوت…"}
        </div>

        <div className="mr-auto flex items-center gap-1.5">
          {/* mode switch */}
          <div className="flex rounded-lg border border-white/10 bg-white/5 p-0.5 text-[10px]">
            {([
              ["agent-voice", "ایجنت صوتی"],
              ["gemini-live", "گفتگوی زنده"],
              ["text", "متنی"],
            ] as [Mode, string][]).map(([m, label]) => (
              <button
                key={m}
                onClick={() => {
                  if (m === "gemini-live" && !geminiEnabled) {
                    toast.message("برای گفتگوی زنده، GEMINI_API_KEY را تنظیم کن.", { description: "در حال حاضر حالت ایجنت صوتی (تشخیص گفتار مرورگر + ابزارها) فعال است." });
                    return;
                  }
                  setMode(m);
                  if (m !== "gemini-live" && geminiState !== "disconnected") {
                    geminiRef.current?.disconnect();
                    setGeminiState("disconnected");
                  }
                }}
                className={cn("rounded-md px-2.5 py-1 transition-colors", mode === m ? "bg-emerald-500/20 text-emerald-200" : "text-slate-400 hover:text-slate-200")}
              >
                {label}
              </button>
            ))}
          </div>
          <Button variant="ghost" size="sm" className="h-8 gap-1 px-2 text-[11px] text-slate-400 hover:text-slate-100" onClick={() => setDisplayOpen((v) => !v)} aria-label="پنل محتوا">
            {displayOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
            محتوا
          </Button>
          <Button variant="ghost" size="sm" className="h-8 gap-1 px-2 text-[11px] text-slate-400 hover:text-slate-100" onClick={() => setHistoryOpen((v) => !v)} aria-label="تاریخچه">
            <History className="h-4 w-4" />
            تاریخچه
          </Button>
        </div>
      </header>

      {/* ── Body ────────────────────────────────────────────── */}
      <div className="relative z-10 flex min-h-0 flex-1">
        {/* transcript / center */}
        <main className="flex min-w-0 flex-1 flex-col">
          <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
            <div className="mx-auto flex max-w-2xl flex-col gap-3">
              {messages.length === 0 && (
                <div className="mt-6 space-y-4 text-center">
                  <div className="text-lg font-black text-slate-200">سلام {user.name?.split(" ")[0] || ""}! 👋</div>
                  <p className="text-sm text-slate-400">من یار رشد هستم؛ می‌توانم قرآن باز کنم، درس بگویم، نمودار بسازم، آزمون بگیرم و برنامه بریزم.</p>
                  <div className="flex flex-wrap justify-center gap-2 pt-2">
                    {SUGGESTIONS.map((s) => (
                      <button key={s} onClick={() => send(s)} className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] text-slate-300 transition-colors hover:border-emerald-400/40 hover:text-emerald-200">
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((m) => (
                <div key={m.id} className={cn("flex", m.role === "user" ? "justify-start" : "justify-end")}>
                  <div className={cn("max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-7", m.role === "user" ? "bg-emerald-500/15 text-emerald-50 border border-emerald-400/20" : "bg-white/5 border border-white/10 text-slate-200")}>
                    {m.pending ? (
                      <span className="flex items-center gap-2 text-slate-400"><Loader2 className="h-3.5 w-3.5 animate-spin" /> در حال فکر کردن…</span>
                    ) : (
                      <p className="whitespace-pre-wrap">{m.content}</p>
                    )}
                  </div>
                </div>
              ))}

              {interim && (
                <div className="flex justify-start">
                  <div className="max-w-[85%] rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-3.5 py-2 text-sm italic text-emerald-100/70">{interim}…</div>
                </div>
              )}
              {fallbackNote && (
                <div className="flex items-center gap-2 rounded-xl border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-[11px] text-amber-200">
                  <AlertTriangle className="h-3.5 w-3.5" /> هوش مصنوعی متنی در دسترس نبود؛ پاسخ از داده‌های واقعی ابزارها ساخته شد.
                </div>
              )}

              {/* ابزارهای در حال اجرا */}
              {tools.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {tools.map((t, i) => (
                    <div key={i} className={cn("flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px]", t.state === "completed" ? "border-emerald-400/30 text-emerald-300" : t.state === "failed" ? "border-rose-400/30 text-rose-300" : t.state === "requires_confirmation" ? "border-amber-400/40 text-amber-200" : "border-sky-400/30 text-sky-300")}>
                      {t.state === "completed" ? <CheckCircle2 className="h-3 w-3" /> : t.state === "failed" ? <X className="h-3 w-3" /> : <Loader2 className={cn("h-3 w-3", t.state === "requires_confirmation" ? "" : "animate-spin")} />}
                      {t.label}
                      <span className="text-slate-500">— {t.summary}</span>
                      {t.state === "requires_confirmation" && (
                        <button onClick={() => confirmTool(t)} className="mr-1 rounded bg-amber-400/20 px-1.5 py-0.5 font-bold hover:bg-amber-400/30">
                          تأیید
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ── Orb stage ──────────────────────────────────── */}
          <div className="relative flex flex-col items-center gap-1 pb-2">
            <div className="relative flex items-center justify-center">
              <AgentOrb ref={orbRef} state={effectiveState} size={210} />
              <button
                onClick={mode === "gemini-live" ? toggleGemini : toggleMic}
                disabled={busy && mode !== "gemini-live"}
                className={cn(
                  "absolute bottom-1 flex h-11 w-11 items-center justify-center rounded-full border transition-all",
                  (micOn || geminiState === "listening") ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200" : "border-white/15 bg-white/5 text-slate-300 hover:bg-white/10",
                )}
                aria-label="میکروفون"
              >
                {micOn || geminiState === "listening" ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
              </button>
            </div>
            <div className="text-[10px] tracking-wide text-slate-500">
              {mode === "gemini-live" ? (geminiState === "disconnected" ? "برای شروع گفتگوی زنده، میکروفون را بزن" : "برای قطع، میکروفون را بزن") : micOn ? "صحبت کن؛ صدات به متن تبدیل می‌شود" : "میکروفون: گفتار فارسی"}
            </div>
          </div>

          {/* ── Input dock ─────────────────────────────────── */}
          <div className="border-t border-white/5 bg-slate-950/70 px-4 py-3">
            <div className="mx-auto flex max-w-2xl items-end gap-2">
              <button
                onClick={toggleMic}
                className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors", micOn ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200" : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10")}
                aria-label="میکروفون"
              >
                <Mic className="h-5 w-5" />
              </button>
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send(input);
                  }
                }}
                rows={1}
                placeholder="از یار رشد بخواه: سوره‌ای باز کند، درسی توضیح دهد، نمودار بسازد…"
                className="max-h-24 min-h-[40px] flex-1 resize-none rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-slate-200 outline-none transition-colors placeholder:text-slate-500 focus:border-emerald-400/50"
              />
              <button
                onClick={() => void send(input)}
                disabled={!input.trim() || busy}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-slate-950 transition-opacity disabled:opacity-30"
                aria-label="ارسال"
              >
                <Send className="h-4.5 w-4.5" />
              </button>
              <button
                onClick={stopAll}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-400 hover:text-rose-300"
                aria-label="توقف"
              >
                <Square className="h-4 w-4" />
              </button>
              <button
                onClick={() => setSpeakEnabled((v) => !v)}
                className={cn("hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border sm:flex", speakEnabled ? "border-white/10 bg-white/5 text-slate-300" : "border-rose-400/30 text-rose-300")}
                aria-label="صدا"
              >
                {speakEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </main>

        {/* ── Display panel ─────────────────────────────────── */}
        {displayOpen && (
          <aside className="hidden w-[46%] min-w-[360px] max-w-[560px] shrink-0 flex-col border-r border-white/5 bg-slate-950/60 backdrop-blur lg:flex">
            <div className="flex items-center gap-2 border-b border-white/5 px-3 py-2">
              <Eye className="h-4 w-4 text-sky-300" />
              <span className="text-xs font-bold text-slate-300">محیط نمایش</span>
              {displays.length > 0 && <span className="rounded-full bg-sky-400/15 px-2 py-0.5 text-[10px] text-sky-300">{toFa(displays.length)} محتوا</span>}
              <button onClick={() => setDisplayOpen(false)} className="mr-auto rounded p-1 text-slate-500 hover:bg-white/10 hover:text-slate-200" aria-label="بستن پنل">
                <X className="h-4 w-4" />
              </button>
            </div>
            {/* tabs for multiple displays */}
            {displays.length > 1 && (
              <div className="flex gap-1 overflow-x-auto border-b border-white/5 px-2 py-1.5">
                {displays.map((d) => (
                  <button
                    key={d.refKey ?? d.id}
                    onClick={() => setActiveDisplay(d.refKey ?? d.id)}
                    className={cn("whitespace-nowrap rounded-md px-2 py-1 text-[10px]", (d.refKey ?? d.id) === activeDisplay ? "bg-sky-400/20 text-sky-200" : "text-slate-500 hover:text-slate-300")}
                  >
                    {d.title}
                  </button>
                ))}
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {active ? (
                <DisplayRenderer display={active} />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                  <Sparkles className="h-8 w-8 text-slate-700" />
                  <p className="text-xs text-slate-500">اینجا کتاب، آیه، نمودار و آزمون نمایش داده می‌شود.</p>
                  <p className="text-[10px] text-slate-600">مثلاً بگو: «سوره حمد را باز کن»</p>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* ── History panel ─────────────────────────────────── */}
        {historyOpen && (
          <aside className="absolute inset-y-0 right-0 z-30 flex w-80 flex-col border-l border-white/10 bg-slate-950/95 backdrop-blur">
            <div className="flex items-center gap-2 border-b border-white/5 px-3 py-2.5">
              <History className="h-4 w-4 text-sky-300" />
              <span className="text-xs font-bold">تاریخچه گفتگوها</span>
              <button onClick={() => setHistoryOpen(false)} className="mr-auto rounded p-1 text-slate-500 hover:bg-white/10" aria-label="بستن">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-2">
              <button onClick={newConversation} className="mb-2 w-full rounded-lg border border-dashed border-white/15 px-3 py-2 text-xs text-slate-300 hover:border-emerald-400/40 hover:text-emerald-200">
                + گفتگوی جدید
              </button>
              <div className="space-y-1">
                {conversations.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => openConversation(c.id)}
                    className={cn("w-full rounded-lg px-3 py-2 text-right text-xs transition-colors hover:bg-white/5", c.id === conversationId && "bg-emerald-500/10 text-emerald-200")}
                  >
                    <div className="truncate text-slate-200">{c.title}</div>
                    <div className="mt-0.5 text-[9px] text-slate-600">{c.updatedAt ? new Date(c.updatedAt).toLocaleString("fa-IR") : ""}</div>
                  </button>
                ))}
                {!conversations.length && <p className="p-3 text-center text-[11px] text-slate-600">هنوز گفتگویی ذخیره نشده.</p>}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

function stateTone(s: AgentState): string {
  if (s === "error") return "border-rose-400/30 text-rose-300";
  if (s === "listening") return "border-emerald-400/30 text-emerald-300";
  if (s === "speaking") return "border-rose-400/30 text-rose-200";
  if (s === "processing" || s === "planning" || s === "executing") return "border-amber-400/30 text-amber-300";
  return "border-white/15 text-slate-400";
}

function toFa(n: number): string {
  return String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}
