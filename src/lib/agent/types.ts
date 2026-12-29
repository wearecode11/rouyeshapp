/**
 * ROYESH AI — Agent Core Types
 * پروتکل ارتباط بین Orchestrator، ابزارها و رابط چندوجهی
 */

// ── Agent visual states ─────────────────────────────────────
export type AgentState =
  | "idle"
  | "listening"
  | "processing"
  | "planning"
  | "executing"
  | "speaking"
  | "displaying"
  | "error"
  | "reconnecting";

export const AGENT_STATE_LABELS: Record<AgentState, string> = {
  idle: "آماده",
  listening: "در حال شنیدن",
  processing: "در حال تحلیل",
  planning: "برنامه‌ریزی",
  executing: "در حال اجرا",
  speaking: "در حال صحبت",
  displaying: "نمایش محتوا",
  error: "خطا",
  reconnecting: "اتصال مجدد",
};

// ── Display protocol (Agent → Frontend) ─────────────────────
export interface DisplayBase {
  id: string;
  title: string;
  source?: string; // منبع محتوا (کتاب/سوره/خطبه)
  /** شناسه برای به‌روزرسانی محتوای موجود به‌جای ساخت پنل تکراری */
  refKey?: string;
}

export interface QuranDisplay extends DisplayBase {
  type: "quran_viewer";
  surahId: number;
  surahName: string;
  surahNameFa: string;
  fromAyah: number;
  toAyah: number;
  ayahs: { number: number; text: string; translationFa: string }[];
  highlightAyah?: number;
  focusWord?: string;
  reciter?: string;
}

export interface NahjDisplay extends DisplayBase {
  type: "nahj_viewer";
  kind: "SERMON" | "LETTER" | "WISDOM";
  number: number;
  arabic: string;
  translationFa: string;
  commentary?: string;
  verified: boolean;
}

export interface PdfDisplay extends DisplayBase {
  type: "pdf_viewer";
  documentId: string;
  url: string;
  page?: number;
  highlight?: string;
  extractedNote?: string;
}

export interface ChartSeries {
  name: string;
  data: { label: string; value: number }[];
  color?: string;
}

export interface ChartDisplay extends DisplayBase {
  type: "chart";
  chartKind: "bar" | "line" | "pie" | "area";
  series: ChartSeries[];
  insight?: string;
  unit?: string;
}

export interface TableDisplay extends DisplayBase {
  type: "table";
  columns: string[];
  rows: (string | number)[][];
  caption?: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface QuizDisplay extends DisplayBase {
  type: "quiz";
  questions: QuizQuestion[];
  subject?: string;
  source?: string;
}

export interface TimelineDisplay extends DisplayBase {
  type: "timeline";
  items: { time: string; title: string; description?: string; state?: "done" | "active" | "todo" }[];
}

export interface DocumentDisplay extends DisplayBase {
  type: "document";
  content: string; // markdown
}

export interface ComparisonDisplay extends DisplayBase {
  type: "comparison";
  leftTitle: string;
  rightTitle: string;
  rows: { label: string; left: string; right: string }[];
}

export interface MathDisplay extends DisplayBase {
  type: "math";
  expression: string;
  steps?: string[];
}

export interface CodeDisplay extends DisplayBase {
  type: "code";
  language: string;
  code: string;
}

export interface ProgressDisplay extends DisplayBase {
  type: "progress_dashboard";
  stats: { label: string; value: string | number; delta?: string }[];
  chart?: ChartDisplay;
}

export type DisplayPayload =
  | QuranDisplay
  | NahjDisplay
  | PdfDisplay
  | ChartDisplay
  | TableDisplay
  | QuizDisplay
  | TimelineDisplay
  | DocumentDisplay
  | ComparisonDisplay
  | MathDisplay
  | CodeDisplay
  | ProgressDisplay;

// ── Tools ───────────────────────────────────────────────────
export type ToolState = "pending" | "running" | "completed" | "failed" | "requires_confirmation";

export interface ToolSpec {
  id: string;
  label: string;
  description: string;
  /** سطح مجوز لازم برای اجرا (کلید Permission در rbac.ts) — خالی یعنی همه کاربران واردشده */
  permission?: string;
  /** ابزار حساس: پیش از اجرا تأیید کاربر لازم است */
  requiresConfirmation?: boolean;
  parameters: { name: string; type: "string" | "number" | "boolean"; required: boolean; description: string }[];
}

export interface ToolContext {
  userId: string;
  role: string;
  conversationId?: string;
}

export interface ToolResult {
  ok: boolean;
  state: ToolState;
  summary: string;
  display?: DisplayPayload;
  data?: unknown;
  error?: string;
  /** متن ساختاریافته برای تزریق به LLM */
  contextForLLM?: string;
}

export interface ToolExecution {
  toolId: string;
  label: string;
  state: ToolState;
  summary: string;
  startedAt: number;
  finishedAt?: number;
  display?: DisplayPayload;
  requiresConfirmation?: boolean;
  pendingArgs?: Record<string, unknown>;
}

// ── Orchestrator response ───────────────────────────────────
export interface AgentRunResult {
  conversationId: string;
  state: AgentState;
  reply: string;
  displays: DisplayPayload[];
  tools: ToolExecution[];
  fallback: boolean;
  memoryUsed: boolean;
}
