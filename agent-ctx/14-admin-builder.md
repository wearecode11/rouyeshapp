# Task 14 — AdminDashboard Builder

## Task
Build AdminDashboard view (`src/components/views/admin-dashboard.tsx`) — overwriting the stub — with 5 tabs: Overview, AI Providers, AI Agents, RAG (Knowledge Base), and Audit Log.

## Work Log
- Read `worklog.md` to understand prior work (Tasks 1, 7-a, 10).
- Inspected the stub, `use-session.ts`, the four relevant API routes (`/api/admin`, `/api/ai/providers`, `/api/settings`, `/api/health`), and the Prisma schema (AIProvider, AIAgent, SystemSetting, FeatureFlag).
- Verified available shadcn/ui components (Tabs, Table, Dialog, Select, Input, Label, Checkbox, Switch, Card, Badge, Progress, Skeleton, ScrollArea, Button), helpers (`cn`, `toFa`, `toast`), and existing `timeAgo` pattern in `student-dashboard.tsx`.
- Wrote ~950-line production-grade RTL Persian dashboard exporting `AdminDashboard({ user })` with:
  - Header (gradient Shield icon, brand name from settings, last-updated indicator, Refresh button with spinning icon).
  - 6 KPI cards (emerald/amber/rose themed, with trend indicators + Persian digits).
  - 5 tabs each with a Lucide icon.
  - Overview: Recharts BarChart (h-64 fixed height, dir=ltr wrapper) with emerald bars and Persian-localized tooltip; active providers list with ping health dot; top-5 agents leaderboard with violet rank badges + Progress bars; quick-stats card.
  - AI Providers: shadcn Table with status/key badges + "افزودن پروایدر" Dialog posting to `/api/ai/providers` (full form: name/kind/baseURL/model/apiKey/priority/capabilities checkboxes/isActive Switch + toast feedback).
  - AI Agents: responsive card grid (1/2/3 cols) sorted by usage, each card has gradient avatar + Progress bar; details Dialog with 6-cell stat grid.
  - RAG: 4-card stats row + amber info banner + 4 KB placeholder cards (قرآن کریم / آموزش نماز / اخلاق اسلامی / مفاهیم پرورشی) each with "آپلود سند" Dialog.
  - Audit: shadcn Table with action-target-actor-timestamp; `actionLabel()` maps known actions to Persian labels + tone-based Badge color; `timeAgo()` relative timestamps with Clock icon; empty state.
- 30s auto-refresh via `setInterval` + manual Refresh button; loading skeletons for KPI row + content; error banner with retry; 403 specifically handled for non-admin users.
- `bun run lint` clean (only pre-existing seed.ts warning). `bunx tsc --noEmit` shows zero errors in `admin-dashboard.tsx`.

## Stage Summary
- Production-grade AdminDashboard view delivered.
- Files changed: `src/components/views/admin-dashboard.tsx` (overwrote stub).
- APIs consumed: GET /api/admin, GET/POST /api/ai/providers, GET /api/settings.
- No new packages (Recharts already installed), no schema changes, no new API routes.
- Fully RTL, emerald primary theme, mobile-first responsive, with loading/empty/error states throughout.
