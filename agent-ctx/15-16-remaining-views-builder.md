# Task 15-16: Remaining Views Builder

## Files Built
1. `src/components/views/activities.tsx` — `ActivitiesView`
2. `src/components/views/competitions.tsx` — `CompetitionsView`
3. `src/components/views/portfolio.tsx` — `PortfolioView`
4. `src/components/views/profile.tsx` — `ProfileView`
5. `src/components/views/notifications.tsx` — `NotificationsView`
6. `src/components/views/teacher-dashboard.tsx` — `TeacherDashboard`
7. `src/components/views/deputy-dashboard.tsx` — `DeputyDashboard`
8. `src/components/views/settings.tsx` — `SettingsView`
9. `src/components/views/help.tsx` — `HelpView`

## APIs Consumed
- GET/POST `/api/activities`
- GET `/api/leaderboard`
- GET/POST `/api/portfolio`
- GET/PATCH `/api/notifications`
- GET `/api/quiz` + POST `/api/quiz`
- GET `/api/dashboard`
- GET `/api/settings`
- `useTheme()` from `next-themes`

## Conventions Followed
- RTL Persian UI, Vazirmatn
- shadcn/ui components only (Card, Button, Badge, Tabs, Dialog, Switch, Progress, Skeleton, Avatar, Accordion, RadioGroup, Select, ScrollArea, etc.)
- Lucide icons
- `cn()` from `@/lib/utils`
- `toFa()` from `@/lib/quran-data`
- `toast` from `@/hooks/use-toast`
- Mobile-first responsive (grid-cols-1 → md → lg)
- Loading skeletons + empty states + error states throughout
- Subtle gradients, decorative blurred orbs in heroes
- Hash-based navigation via `useHashRoute()`

## Lint Status
- `bun run lint` → 0 errors, 0 warnings (clean)
- `bunx tsc --noEmit` → 0 errors in any of the 9 view files
- Dev server compiling successfully (`✓ Compiled` entries in dev.log)
