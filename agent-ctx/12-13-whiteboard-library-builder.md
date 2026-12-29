# Task 12-13: Whiteboard + Library Builder

## WhiteboardView (`src/components/views/whiteboard.tsx`)
- Real HTML5 canvas (1200×700) with 7 tools: pen, eraser, text, rectangle, circle, line, arrow
- 8-color palette, stroke-width slider (1-12), undo/redo via ImageData snapshot history (max 50, branch truncation)
- Pointer events (down/move/up/cancel) with setPointerCapture → supports mouse + touch
- Save: serializes canvas PNG inside JSON `{type:"png-snapshot", png, w, h}` → POST/PATCH /api/whiteboard
- Sidebar of saved boards (load via Image into canvas); thumbnails shown
- "Analyze with AI" → canvas.toDataURL → POST /api/whiteboard/analyze → Dialog with ReactMarkdown analysis
- Export PNG, Clear all, New board, editable title
- RTL, emerald theme, mobile-first responsive, TooltipProvider wraps toolbar buttons

## LibraryView (`src/components/views/library.tsx`)
- Search + 7 category chips + 5 type chips + bookmarks-only toggle (localStorage `rouyesh:library:bookmarks`)
- Responsive 1/2/3/4-col grid of LibraryCard with gradient cover per type, type icon, type Badge, bookmark button, pages Badge for BOOK, category pill, description, "مطالعه" button (icon swaps per type)
- ReaderDialog: type-aware body:
  - ARTICLE → react-markdown render of `content` with custom components (emerald headings, blockquotes, lists, links)
  - BOOK/PDF → gradient cover + "شروع مطالعه" + page nav buttons + placeholder + content excerpt
  - AUDIO → player placeholder (violet play button → toast, fake progress bar, Persian timestamps)
  - VIDEO → aspect-video cover with center Play → toast
- Empty state (with reset-filters CTA), loading skeletons, error banner
- RTL, amber→emerald theme, mobile-first responsive

## Quality
- `bun run lint`: 0 errors (only pre-existing seed.ts warning)
- `bunx tsc --noEmit`: no errors in either file
- Dev server: ✓ Compiled
