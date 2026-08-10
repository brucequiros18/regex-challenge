# Surface: Level Select — `.ui-craft/surfaces/levels.md`

## Wireframe

```
┌ ~/levels.list ───────────────────────────────┐
│ // pick your level                            │
│                                               │
│ ┌───────────────────────────────────────────┐ │
│ │ 01_warmup.regex   [==----]  3 rounds   ▸ │ │
│ │   simple anchors and counts               │ │
│ └───────────────────────────────────────────┘ │
│ ┌───────────────────────────────────────────┐ │
│ │ 02_formats.regex  [====--]  4 rounds   ▸ │ │
│ │   phone, email, hex, date                 │ │
│ └───────────────────────────────────────────┘ │
│ ┌───────────────────────────────────────────┐ │
│ │ 03_pro.regex      [======]  3 rounds   ▸ │ │
│ │   lookaheads, alternation, URLs           │ │
│ └───────────────────────────────────────────┘ │
│                                               │
│              [ ← back to start ]              │
└───────────────────────────────────────────────┘
```

## States

- **idle** — all levels listed, nothing played; no "best" chips yet
- **played** — session best score chip (`best 24` in lime mono) appears on that row
- **selected** — row hover/focus: violet border + caret slide (brief P3 feedback)
- **in-game** — game screen shows a small `‹ levels` exit button in the window bar (right-aligned)

## Content inventory

| Item | Type | Notes |
|---|---|---|
| Window chrome | reuse | path `~/levels.list`, dots |
| Eyebrow | text | `// pick your level` |
| 3 level rows | button | filename mono cyan, description dim, difficulty meter `[==----]`, rounds count, `▸` caret |
| Back button | ghost btn | `← back to start` |

## Decisions

- Rows are a terminal `ls`-style **list**, not a card grid (anti-slop: identical card grids are the AI tell)
- Difficulty shown as mono `[==----]` meter — no colored pills
- All levels unlocked from the start (brief P1: losing is the lesson; no gating frustration)
- Level decks drawn from the existing CHALLENGES pool, grouped by concept
- Session-best score kept in memory only (matches brief "no persistence" scope)
- Focus moves to first level row on screen entry; end screen keeps "Play Again" (same level) + adds "All Levels"
