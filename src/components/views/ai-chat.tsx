"use client";

import * as React from "react";
import {
  Sparkles, Send, Square, Plus, MessageSquare, Trash2, Edit2,
  Check, X, Menu, AlertTriangle, ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle,
} from "@/components/ui/sheet";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import type { SessionUser } from "@/hooks/use-session";
import { cn } from "@/lib/utils";

type Agent = { id: string; name: string; slug: string; description: string; model: string };
type Message = { id: string; role: "user" | "assistant" | "system"; content: string };
type Conversation = {
  id: string;
  title: string;
  agentName: string | null;
  agentSlug: string | null;
  context: string | null;
  messages: Message[];
};

const SUGGESTIONS = [
  { text: "یک آیه دربارهٔ امید پیدا کن و ساده توضیح بده.", agentSlug: "quran-mentor" },
  { text: "چطور می‌تونم تو نماز حضور قلب بیشتری داشته باشم؟", agentSlug: "prayer-mentor" },
  { text: "برای امتحان ریاضی هفته آینده یه برنامهٔ ساده بنویس.", agentSlug: "life-coach" },
  { text: "سلام! یک نقل قول انگیزشی از قرآن بگو.", agentSlug: "yar-rouyesh" },
];

const SENSITIVE_KEYWORDS = ["خودکشی", "آسیب", "کشتن", "زخم", "خشونت", "تنهایی شدید", "افسردگی شدید"];

export function AIChatView({ user }: { user: SessionUser }) {
  const [agents, setAgents] = React.useState<Agent[]>([]);
  const [conversations, setConversations] = React.useState<Conversation[]>([]);
  const [currentId, setCurrentId] = React.useState<string | null>(null);
  const [selectedAgent, setSelectedAgent] = React.useState<string>("yar-rouyesh");
  const [messages, setMessages] = React.useState<Message[]>([]);
  const [input, setInput] = React.useState("");
  const [streaming, setStreaming] = React.useState(false);
  const [fallbackMode, setFallbackMode] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = React.useState(false);
  const [renameId, setRenameId] = React.useState<string | null>(null);
  const [renameText, setRenameText] = React.useState("");
  const [deleteId, setDeleteId] = React.useState<string | null>(null);
  const [showSensitiveWarning, setShowSensitiveWarning] = React.useState(false);
  const [typingIndicator, setTypingIndicator] = React.useState(false);
  const abortRef = React.useRef<AbortController | null>(null);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);

  const refresh = React.useCallback(async () => {
    try {
      const res = await fetch("/api/ai/agents", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setAgents(d.agents ?? []);
        setConversations(d.conversations ?? []);
      }
    } catch {}
    setLoading(false);
  }, []);

  React.useEffect(() => { refresh(); }, [refresh]);

  const currentConv = conversations.find((c) => c.id === currentId);

  const openConversation = (id: string) => {
    const c = conversations.find((c) => c.id === id);
    if (!c) return;
    setCurrentId(id);
    setMessages(c.messages);
    if (c.agentSlug) setSelectedAgent(c.agentSlug);
    setMobileSidebarOpen(false);
  };

  const newConversation = () => {
    setCurrentId(null);
    setMessages([]);
    setFallbackMode(false);
    setMobileSidebarOpen(false);
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  const send = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || streaming) return;

    // Sensitive content check
    if (SENSITIVE_KEYWORDS.some((k) => text.includes(k))) {
      setShowSensitiveWarning(true);
      return;
    }

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
    };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setStreaming(true);
    setTypingIndicator(true);
    setFallbackMode(false);

    const controller = new AbortController();
    abortRef.current = controller;

    const assistantMsgId = `a-${Date.now()}`;
    setMessages((prev) => [...prev, { id: assistantMsgId, role: "assistant", content: "" }]);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          agentSlug: selectedAgent,
          messages: newMessages.map((m) => ({ role: m.role, content: m.content })),
          conversationId: currentId,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error("خطا در ارتباط با سرور");
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error("stream خوانده نشد");

      const decoder = new TextDecoder();
      let buffer = "";
      let firstDelta = true;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const ev = JSON.parse(line);
            if (ev.type === "meta") {
              if (ev.conversationId && !currentId) {
                setCurrentId(ev.conversationId);
              }
              if (ev.fallbackMode) setFallbackMode(true);
              if (firstDelta) {
                setTypingIndicator(false);
                firstDelta = false;
              }
            } else if (ev.type === "delta") {
              setTypingIndicator(false);
              firstDelta = false;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId ? { ...m, content: m.content + ev.text } : m
                )
              );
            } else if (ev.type === "done") {
              // ok
            } else if (ev.type === "error") {
              setTypingIndicator(false);
              toast.error(ev.message);
            }
          } catch {}
        }
      }
      // refresh conversation list after first message
      if (!currentId) {
        setTimeout(refresh, 500);
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") {
        toast.error("خطا در ارتباط با یار رشد");
      }
    } finally {
      setStreaming(false);
      setTypingIndicator(false);
      abortRef.current = null;
    }
  };

  const stop = () => {
    abortRef.current?.abort();
    setStreaming(false);
    setTypingIndicator(false);
  };

  const renameConversation = async (id: string, title: string) => {
    setRenameId(null);
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c)));
    // Note: rename API not implemented; this is local-only for demo
    toast.success("عنوان تغییر کرد");
  };

  const deleteConversation = async () => {
    if (!deleteId) return;
    try {
      await fetch(`/api/ai/conversations?id=${deleteId}`, { method: "DELETE" });
      setConversations((prev) => prev.filter((c) => c.id !== deleteId));
      if (currentId === deleteId) newConversation();
      toast.success("گفت‌وگو حذف شد");
    } catch {
      toast.error("خطا در حذف");
    }
    setDeleteId(null);
  };

  // Auto-resize textarea
  React.useEffect(() => {
    const ta = inputRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 200) + "px";
  }, [input]);

  // Auto-scroll
  React.useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, typingIndicator]);

  const currentAgent = agents.find((a) => a.slug === selectedAgent);

  const Sidebar = (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b">
        <Button onClick={newConversation} className="w-full gap-2" variant="outline">
          <Plus className="h-4 w-4" />
          گفت‌وگوی جدید
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto scroll-rouyesh p-2 space-y-0.5">
        {loading ? (
          [1, 2, 3].map((i) => <Skeleton key={i} className="h-10 mb-1" />)
        ) : conversations.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-4">
            هنوز گفت‌وگویی نداری.
          </p>
        ) : (
          conversations.map((c) => (
            <div
              key={c.id}
              className={cn(
                "group rounded-lg p-2 cursor-pointer transition-colors",
                currentId === c.id ? "bg-secondary" : "hover:bg-secondary/60"
              )}
              onClick={() => openConversation(c.id)}
            >
              {renameId === c.id ? (
                <div className="flex items-center gap-1">
                  <input
                    value={renameText}
                    onChange={(e) => setRenameText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") renameConversation(c.id, renameText);
                      if (e.key === "Escape") setRenameId(null);
                    }}
                    className="flex-1 bg-transparent text-xs outline-none border-b border-foreground"
                    autoFocus
                  />
                  <button onClick={(e) => { e.stopPropagation(); renameConversation(c.id, renameText); }}>
                    <Check className="h-3 w-3" />
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); setRenameId(null); }}>
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="flex-1 text-xs truncate">{c.title}</span>
                  <div className="hidden group-hover:flex items-center gap-0.5">
                    <button
                      onClick={(e) => { e.stopPropagation(); setRenameId(c.id); setRenameText(c.title); }}
                      className="p-0.5 hover:bg-secondary rounded"
                    >
                      <Edit2 className="h-3 w-3" />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); setDeleteId(c.id); }}
                      className="p-0.5 hover:bg-secondary rounded text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
      {/* Agent footer */}
      <div className="p-2 border-t">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="w-full flex items-center gap-2 p-2 rounded-lg hover:bg-secondary text-right">
              <div className="w-6 h-6 rounded-full bg-foreground text-background flex items-center justify-center">
                <Sparkles className="h-3 w-3" />
              </div>
              <span className="flex-1 text-xs truncate">{currentAgent?.name ?? "یار رشد"}</span>
              <ChevronDown className="h-3 w-3 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            {agents.map((a) => (
              <DropdownMenuItem
                key={a.id}
                onClick={() => setSelectedAgent(a.slug)}
                className="flex flex-col items-start gap-0.5"
              >
                <span className="text-sm">{a.name}</span>
                <span className="text-[10px] text-muted-foreground">{a.description}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );

  return (
    <div className="flex h-[calc(100vh-3rem-2.5rem)] lg:h-[calc(100vh-3rem-2.5rem)] bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-l border-border bg-secondary/30">
        {Sidebar}
      </aside>

      {/* Mobile sidebar */}
      <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
        <SheetContent side="right" className="w-72 p-0">
          <SheetHeader className="p-3 border-b">
            <SheetTitle className="text-sm text-right">گفت‌وگوها</SheetTitle>
          </SheetHeader>
          {Sidebar}
        </SheetContent>
      </Sheet>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="flex items-center gap-2 px-3 h-12 border-b border-border">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden h-8 w-8"
            onClick={() => setMobileSidebarOpen(true)}
          >
            <Menu className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-full bg-foreground text-background flex items-center justify-center shrink-0">
              <Sparkles className="h-3 w-3" />
            </div>
            <span className="text-sm font-medium truncate">
              {currentConv?.title ?? (currentAgent?.name ?? "یار رشد")}
            </span>
          </div>
          <div className="flex-1" />
          {fallbackMode && (
            <span className="text-[10px] text-muted-foreground px-2 py-0.5 rounded bg-secondary">
              حالت محلی
            </span>
          )}
          {currentId && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-destructive"
              onClick={() => setDeleteId(currentId)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </header>

        {/* Messages — ChatGPT-style: centered, no harsh bubbles */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto scroll-rouyesh">
          {messages.length === 0 ? (
            <div className="h-full flex items-center justify-center">
              <div className="text-center max-w-md px-4">
                <div className="w-12 h-12 rounded-full bg-foreground text-background flex items-center justify-center mx-auto mb-4">
                  <Sparkles className="h-6 w-6" />
                </div>
                <h2 className="text-xl font-semibold mb-1">
                  سلام {user.name.split(" ")[0]}!
                </h2>
                <p className="text-sm text-muted-foreground mb-6">
                  من {currentAgent?.name ?? "یار رشد"} هستم. چه کمکی از دستم برمی‌آید؟
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s.text}
                      onClick={() => {
                        setSelectedAgent(s.agentSlug);
                        send(s.text);
                      }}
                      className="text-right text-xs p-3 rounded-lg border hover:bg-secondary transition-colors"
                    >
                      {s.text}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto py-4 px-4 space-y-6">
              {messages.map((m, idx) => (
                <MessageBubble key={m.id} message={m} userName={user.name} isStreaming={streaming && idx === messages.length - 1 && m.role === "assistant"} />
              ))}
              {typingIndicator && (
                <div className="flex gap-3">
                  <div className="w-7 h-7 rounded-full bg-foreground text-background flex items-center justify-center shrink-0">
                    <Sparkles className="h-3.5 w-3.5" />
                  </div>
                  <div className="flex items-center pt-2">
                    <span className="typing-dot" />
                    <span className="typing-dot" />
                    <span className="typing-dot" />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sensitive warning */}
        {showSensitiveWarning && (
          <div className="px-4 py-2 bg-secondary border-t border-border flex items-center gap-2 text-xs">
            <AlertTriangle className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <span className="text-muted-foreground">
              اگر در شرایط سخت یا خطرناکی هستی، لطفاً با یک بزرگتر یا مشاور مورد اعتماد صحبت کن. شمارهٔ تلفن ملی اورژانس اجتماعی: ۱۴۸۰.
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 text-xs mr-auto"
              onClick={() => setShowSensitiveWarning(false)}
            >
              متوجه شدم
            </Button>
          </div>
        )}

        {/* Input area — ChatGPT-style: centered pill */}
        <div className="border-t border-border bg-background">
          <div className="max-w-3xl mx-auto p-3">
            <div className="relative rounded-2xl border border-border bg-card focus-within:border-foreground/30 transition-colors">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder={`از ${currentAgent?.name ?? "یار رشد"} بپرس…`}
                rows={1}
                className="w-full bg-transparent resize-none px-3.5 py-3 pl-12 text-sm outline-none max-h-48 scroll-rouyesh"
                disabled={streaming}
              />
              <div className="absolute bottom-2 left-2">
                {streaming ? (
                  <Button
                    size="icon"
                    variant="default"
                    className="h-8 w-8 rounded-lg"
                    onClick={stop}
                  >
                    <Square className="h-3.5 w-3.5" />
                  </Button>
                ) : (
                  <Button
                    size="icon"
                    className="h-8 w-8 rounded-lg"
                    disabled={!input.trim()}
                    onClick={() => send()}
                  >
                    <Send className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>
            <p className="text-[10px] text-muted-foreground text-center mt-2">
              پاسخ‌های یار رشد جایگزین نظر متخصص نیست. Enter برای ارسال، Shift+Enter برای خط جدید.
            </p>
          </div>
        </div>
      </div>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={(v) => !v && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف گفت‌وگو؟</AlertDialogTitle>
            <AlertDialogDescription>
              این گفت‌وگو برای همیشه حذف می‌شود.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>انصراف</AlertDialogCancel>
            <AlertDialogAction onClick={deleteConversation} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function MessageBubble({
  message,
  userName,
  isStreaming,
}: {
  message: Message;
  userName: string;
  isStreaming?: boolean;
}) {
  if (message.role === "user") {
    return (
      <div className="flex gap-3 justify-end">
        <div className="max-w-[80%] rounded-2xl rounded-tl-sm bg-foreground text-background px-4 py-2.5 text-sm">
          {message.content}
        </div>
        <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center shrink-0 text-xs font-medium">
          {userName[0]}
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3">
      <div className="w-7 h-7 rounded-full bg-foreground text-background flex items-center justify-center shrink-0">
        <Sparkles className="h-3.5 w-3.5" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="ai-message text-sm">
          {message.content ? (
            <ReactMarkdown>{message.content}</ReactMarkdown>
          ) : (
            <span className="text-muted-foreground">…</span>
          )}
          {isStreaming && message.content && (
            <span className="inline-block w-1 h-4 bg-foreground ml-0.5 animate-pulse" />
          )}
        </div>
      </div>
    </div>
  );
}
