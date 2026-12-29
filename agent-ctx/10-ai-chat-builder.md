# Task ID: 10 — Agent: ai-chat-builder

## Task
Build AIChatView (`src/components/views/ai-chat.tsx`) — production-grade RTL Persian chat UI with streaming, agent selection, conversation history, and safety features.

## Work Log
- Read worklog.md, existing stub file (`src/components/views/ai-chat.tsx`), `use-session.ts` hook, existing AI API routes (`/api/ai/agents`, `/api/ai/conversations`, `/api/ai/chat`), `lib/ai/gateway.ts`, and confirmed shadcn/ui components available.
- Confirmed `react-markdown@10.1.0`, `lucide-react`, and `next-themes` installed.
- Built AIChatView with:
  - **Left sidebar** (desktop, fixed `w-[300px]`): brand header (یار رشد), "گفت‌وگوی جدید" button, conversation list (ScrollArea) with relative-time stamp, message count (Persian digits), inline rename (Pencil → input + Check/X), delete button.
  - **Mobile sidebar**: rendered inside a `Sheet` opened by `Menu` icon button in header.
  - **Header**: agent selector dropdown (DropdownMenu) with gradient icon per agent + description; context badge (`Tooltip` + `Badge` secondary); fallback badge (`ShieldAlert` + amber outline) when `fallbackMode: true`; "گفت‌وگوی جدید" button.
  - **Messages area**: auto-scrolling div (scrollbarWidth: thin). Empty state: friendly intro + 4 suggestion cards that auto-send on click. Loading: ChatLoadingSkeleton with user/assistant bubble shapes.
  - **User messages**: right-aligned bubble, `bg-primary text-primary-foreground`, `rounded-2xl rounded-tr-sm`, Avatar with user initial.
  - **Assistant messages**: left-aligned, `bg-muted/60` bubble, Avatar with gradient + `Sparkles` icon, `ReactMarkdown` rendering with prose styles, blinking cursor while streaming, typing indicator (3 bouncing dots) before first delta, citations as outline badges, and disclaimer "پاسخ‌های یار رشد جایگزین نظر متخصص نیست." below each AI message.
  - **Input area**: auto-growing `Textarea` (max 200px), Enter to send / Shift+Enter for newline, Send button or Stop (Square icon) button to abort streaming via `AbortController`.
  - **Streaming logic**: `fetch('/api/ai/chat')` → `response.body.getReader()` → decode UTF-8 → split on `\n` → JSON-parse each line → handle `meta` (capture `conversationId`, set `fallbackMode`, `agentName`), `delta` (append text), `done`, `error`. New conversations are inserted into the sidebar list once `meta.conversationId` arrives.
  - **Sensitive-content detection**: scans user input for keywords (آسیب، خودکشی، خشونت، زخم، کشتن، مردن، تنهایی، افسردگی). When hit, shows an amber warning strip above the input with helpline 1480 reference.
- All texts Persian, RTL via `dir="rtl"` wrapper.
- Used shadcn/ui: Card, Button, Badge, Skeleton, Avatar, ScrollArea, Textarea, Tooltip, Sheet, DropdownMenu, AlertDialog — all pre-existing.
- `cn()` from `@/lib/utils`, `toast` from `@/hooks/use-toast`, `ReactMarkdown` from `react-markdown`.
- Lucide icons only: Sparkles, Send, Plus, MessageSquare, Trash2, Pencil, Check, X, Menu, Bot, ChevronDown, Loader2, AlertTriangle, ShieldAlert, Info, Square.
- `bun run lint` clean (0 errors; only pre-existing seed.ts warning).

## Stage Summary
- Production-grade AIChatView delivered with: streaming chat (real-time delta append + AbortController stop), 4-agent selector (یار رشد، مربی قرآن، مربی نماز، مشاور رشد), conversation history with rename/delete (AlertDialog confirm), empty state with suggestion cards, fallback-mode badge, sensitive-content warning strip, per-message disclaimer, mobile Sheet sidebar, auto-grow textarea, auto-scroll, loading skeletons.
- Files changed: `src/components/views/ai-chat.tsx` (overwrote stub).
- No new packages installed; no schema changes; no new API routes needed (all existing APIs used as-is).
- Future agents can extend: rename API endpoint (currently rename is local-only optimistic), conversation pinning, agent-specific context input UI.
