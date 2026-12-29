# Task ID 8 — Minimal B&W Restyle

## Scope
Restyle 14 view files to match the minimal black & white aesthetic defined in globals.css (ChatGPT-like).

## Files Updated
1. src/components/views/quran.tsx (QuranView)
2. src/components/views/prayer.tsx (PrayerView)
3. src/components/views/growth-tree.tsx (GrowthTreeView)
4. src/components/views/competitions.tsx (CompetitionsView)
5. src/components/views/library.tsx (LibraryView)
6. src/components/views/activities.tsx (ActivitiesView)
7. src/components/views/portfolio.tsx (PortfolioView)
8. src/components/views/profile.tsx (ProfileView)
9. src/components/views/notifications.tsx (NotificationsView)
10. src/components/views/teacher-dashboard.tsx (TeacherDashboard)
11. src/components/views/deputy-dashboard.tsx (DeputyDashboard)
12. src/components/views/admin-dashboard.tsx (AdminDashboard)
13. src/components/views/settings.tsx (SettingsView)
14. src/components/views/help.tsx (HelpView)

## Pattern
- Replace `bg-*-500/15 text-*-700` with `bg-secondary`
- Replace `bg-gradient-to-br from-* to-*` with `bg-secondary`
- Replace active states (`bg-emerald-600 text-white`) with `bg-foreground text-background`
- Replace top-3 gradients (gold/silver/bronze) with `bg-foreground text-background`
- Remove decorative blur circles entirely
- Remove per-row color tinting on Progress bars
- Keep destructive red ONLY for genuine error states
- Keep emojis (content, not styling) inside neutral `bg-secondary` containers
- Removed framer-motion from growth-tree; replaced with CSS `animate-fade-in`

## Verification
- `bun run lint` → 0 errors, 0 warnings
- `bunx tsc --noEmit` → no errors in any of the 14 restyled view files
- dev.log shows `✓ Compiled` entries throughout
- All functionality preserved (APIs, state, localStorage, component composition)

See `/home/z/my-project/worklog.md` (Task ID 8 entry) for the full work log.
