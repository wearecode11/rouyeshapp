# Task 11 — missions-growth-builder

Built two production-grade RTL Persian views for the Rouyesh platform.

## Files changed
- `src/components/views/missions.tsx` (overwrote stub, ~680 lines)
- `src/components/views/growth-tree.tsx` (overwrote stub, ~440 lines)

## MissionsView
- 3 tabs: فعال / تکمیل‌شده / همه مأموریت‌ها
- Active card: title, timeAgo(startedAt), description, category/difficulty/type/proof badges, XP reward, "انجام دادم" or "انجام مأموریت" (proof) button
- Available card: same badges, "شروع" button → POST /api/missions {action:"assign"}
- Completed card: green check, formatted completion date, xpAwarded, optional proof note excerpt
- Proof dialog (Textarea + hint + char counter ۳-min length), submit POST {action:"complete", missionId, proofNote}
- Category filter chips (ALL + detected categories)
- Empty states per tab, loading skeletons, error banner with retry
- 10 category colors, 3 difficulty badges (with dot meter), 6 type badges
- Toast feedback on assign/complete (with XP/level toast)

## GrowthTreeView
- Header with brand gradient + 3 hero stats (XP/level/streak)
- Big animated SVG gauge (200px, gradient stroke emerald→amber) showing user.growthScore as %
- Top-3 branches highlighted below gauge
- "Tree" section with 10 branch cards (each: emoji circle, name, animated progress bar, %, rank badge, "درخشان" indicator if ≥85)
- 10 branches: معنویت/قرآن/دانش/اخلاق/اجتماعی/هنر/ورزش/خلاقیت/ارتباطی/هدف‌گذاری
- Mobile: vertical trunk line on right with branch node dots + stacked cards
- Desktop (sm+): 2-col grid of branch cards with tree SVG decoration above
- Decorative growth-rings SVG behind gauge
- Framer Motion: fade/slide-in staggered animations on cards
- branchScore() deterministic calc: base=growthScore + charCodeAt hash bias + streak bias, clamped [5,100]
- Disclaimer footer "این شاخص‌ها صرفاً ابزاری برای رشد شخصی هستند — نه ابزار قضاوت"

## APIs / libs used
- GET /api/missions, POST /api/missions {action:"assign"|"complete", missionId, proofNote?}
- No new packages (framer-motion already in deps)
- shadcn/ui: Card, Button, Badge, Tabs, Dialog, Textarea, Skeleton, ScrollArea
- Helpers: cn(), toFa(), toast

## Verification
- `bun run lint` clean (0 errors; only pre-existing seed.ts warning)
- Dev server `✓ Compiled` cleanly
