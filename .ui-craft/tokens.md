# Regex Challenge Game — Token Spine

Flat minimal dark. Neutral gray surfaces, hairline borders, one accent (violet) + one reserved error color (rose). No decorative color. Tokens declared in `style.css :root`.

## Layer 1 — Primitives (raw values)

| Category | Tokens |
|---|---|
| Neutrals | `--bg: #0e1015` · `--panel: #141821` · `--panel-border: #262d3b` · `--sunken: #10141b` (inputs, regex display) · `--chip: #1a1f2b` (sound toggle) · `--text: #e7e9ee` · `--text-dim: #98a0b3` · `--placeholder: #7d88a5` (≥4.5:1 on sunken) |
| Semantic | `--accent: #8c7cff` · `--accent-light: #9d8fff` (hover) · `--accent-ring: rgba(140,124,255,0.35)` (focus) · `--accent-soft: rgba(140,124,255,0.18)` (typing glow) · `--danger: #ff6b81` (errors only) |
| Type | `--font-sans: 'Inter'…` (all UI text) · `--font-mono: 'JetBrains Mono'…` (pattern display, HUD numbers, score) |
| Radius | `--radius: 12px` (panels) · `--radius-sm: 8px` (inputs/buttons/rows) |
| Shadow | `--shadow: 0 24px 48px -24px rgba(0,0,0,0.55)` (single soft drop on the panel) |
| Motion | pop: 280ms spring `cubic-bezier(0.34,1.56,0.64,1)` · pulse: 350ms `ease-out` · transition: 120ms |

## Layer 2 — Semantic roles (how primitives are used)

| Role | Mapping |
|---|---|
| Canvas / panel / border | `--bg` / `--panel` / `--panel-border` |
| Text primary / dim / placeholder | `--text` / `--text-dim` / `--placeholder` |
| Accent (the ONLY color) | primary button bg, focus rings, typing glow (`is-on-track`), combo ≥x2, correct feedback, score pop, best-score chip, title cursor, hint border, caret |
| Error (reserved) | wrong-answer feedback + shake, timer `is-low` (≤3 pts) |
| Sound toggle | neutral chip, dimmed when muted; no status color |

## Layer 3 — Component rules (decided on use)

- Panels: single card per screen, `--panel` bg, 1px hairline border, radius 12, centered text only on welcome/end
- Buttons: primary = `--accent` bg + `--bg` text (≥4.5:1), hover `--accent-light`; ghost = transparent + hairline border, dim text, accent border on hover; min-height 44px except `.btn--exit` (40px)
- Input shell: sunken bg, accent border + ring on `:focus-within`; `is-on-track` accent ring while typing a valid prefix; readOnly lock → `.is-locked` (opacity .55)
- HUD: 4 equal items (Round / Score / Combo / Points now), mono tabular numbers; combo dim → accent when ≥x2; timer neutral → danger when low
- Pattern display: plain mono text, **no syntax token colors** (all `.tok-*` map to `--text`)

## Intentional dark decisions

- Canvas `#0e1015` (backlight-bleed rule), text `#e7e9ee` (halation rule)
- Elevation via tint + hairline border; one soft drop shadow on the panel
- `--accent-light #9d8fff` keeps hover contrast ≥4.5:1 on `--bg`
- `--placeholder #7d88a5` passes AA (≥4.5:1) on `--sunken`
- Danger rose appears only for errors — never for decoration

## Removed in the flat-minimal pass (2026-08-09)

- Traffic-light dots (`--dot-idle`), window bar (`--bar`), glow background, cyan/amber/lime accents, syntax token colors, filename-level names, `//` comment styling
