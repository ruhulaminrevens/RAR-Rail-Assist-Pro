# 03 · UI Spec — v1.0.0-beta.1

Applies to `extension/sidepanel.html|css|js` and the page status chip in `assistant.js`. The classic in-page panel of
v0.9.4 (glass, light) is kept as the Floating / Firefox UI; its controls change only where the seat policy and retry
limits changed.

## 1. Design direction

A railway **signal cabin at night**: deep slate-green surfaces, one signal colour per state (green go, amber wait, red
stop), tabular numbers for times. Calm by default; colour is spent only on state and the primary action. Bangla first,
technical words in English.

## 2. Tokens

| Token | Dark (default) | Light | Use |
|---|---|---|---|
| `--bg` | `#0f1a17` | `#f4f7f5` | page |
| `--surface` | `#16241f` | `#ffffff` | cards, sections |
| `--surface-2` | `#1d2f29` | `#eef3f0` | inputs, segmented controls |
| `--line` | `#2a4038` | `#d4e0da` | borders, dividers |
| `--ink` | `#e6f0ec` | `#15302a` | primary text |
| `--muted` | `#93aba2` | `#5a7168` | secondary text |
| `--brand` | `#2fbf8a` | `#0e7a55` | primary button, selected segment, focus |
| `--brand-ink` | `#05261b` | `#ffffff` | text on brand |
| `--go` | `#34d399` | `#0f9a63` | lamp: running / done |
| `--wait` | `#fbbf24` | `#b77900` | lamp: armed, retry, paused, user's step |
| `--stop` | `#f87171` | `#c0392b` | lamp: error, cancelled; Stop button |
| `--focus` | `#7dd3fc` | `#0369a1` | `:focus-visible` ring (2 px + 2 px offset) |

Contrast: body text ≥ 7:1 on `--bg`/`--surface` in both themes; muted ≥ 4.5:1; lamp colours are never the only signal
(phase text always accompanies them). Theme: `rarPanelUi.theme` = `dark` | `light` | `system` (system follows
`prefers-color-scheme`).

## 3. Type

System UI stack with Bangla coverage: `"Segoe UI","Nirmala UI","Noto Sans Bengali",system-ui,sans-serif`; numbers
`font-variant-numeric: tabular-nums`; countdown/clock `ui-monospace,Consolas,monospace`.
Scale (px): 12 meta · 13 body · 14 field · 16 section title · 18 trip line · 20 clock. Line-height 1.45 (Bangla needs
the room). Weights 500 / 650 / 700. Sentence case, no all-caps labels.

## 4. Layout (360–480 px wide, any height)

```
┌ header (fixed) ─────────────────────────────┐
│ ● RAR Rail Assist Pro      1.0.0-beta.1  ⚙  │  lamp + name; ⚙ opens theme / mode menu
├ status (sticky under header) ───────────────┤
│ phase · status text (≤ 6 lines, scroll)      │
│ retry line (attempt · elapsed · next in Ns)  │
├ scroll body ────────────────────────────────┤
│ Journey card: Dhaka → Santahar · date · class│
│ ট্রেন  [select]   or   departure slots (2×2) │
│ সিট [1][2][3][4]   বগি [select]              │
│ কম সিট পাওয়া গেলে [select]                    │
│ Run summary (2 lines)                        │
│ ▸ সিটের নীতি  (Strict | Normal | Flexible)   │
│ ▸ Auto Retry  (interval · limit · note)      │
│ ▸ আরও options (XTR, sound, I AGREE, backups, coach priority)
│ ▸ নির্দিষ্ট সময়ে চালান (date, time, clock, checklist, Arm once)
│ ▸ সাহায্য ও diagnostics                       │
├ action bar (fixed bottom) ──────────────────┤
│ [ এখন Run করুন ············ ] [ Stop ]       │
└─────────────────────────────────────────────┘
```

- Width < 380 px: departure slots 2×2, action bar buttons full height 44 px; ≥ 420 px: slots 4×1.
- Checkout route: setup sections hidden; the checkout card (title + reconciliation text) is shown instead.
- Reconnecting banner (amber, under the status) while the tab reloads; controls disabled meanwhile, last values kept.
- Floating Mode: body replaced by one card ("Floating mode চালু · পাতার panel ব্যবহার করুন") + "Side Panel-এ ফেরান".
- Unsupported tab / no content script: one card "Railway পাতা খুলুন বা এই tab Refresh করুন".

## 5. Components

| Component | Spec |
|---|---|
| Lamp | 10 px circle + 3 px halo of the same colour at 18 % alpha; `data-tone` idle/go/wait/stop. |
| Segmented control (seats, policy) | `role=group`, buttons with `aria-pressed`; 40 px high; selected = `--brand` fill. |
| Select / input | 40 px high, radius 10, `--surface-2`, border `--line`; focus ring `--focus`. |
| Section (details) | Summary row 44 px with chevron; right-aligned muted state text (e.g. "Retry ON · 60 মিনিট"). |
| Primary button | `--brand` fill, `--brand-ink` text, 48 px high; disabled 45 % opacity. |
| Stop | outline `--stop`, text `--stop`; enabled only while a run is active. |
| Checklist | ✓ ok (`--go`), ✕ required missing (`--stop`), ? unknown (`--wait`), i info (`--muted`). |
| Explanation card | after a selection: policy, coach, seats, pair, row situation, fallback reason (one fact per line). |
| Page chip | fixed top-right, 36 px high pill, lamp + one-line text (max 46 ch, ellipsis) + Stop when active; same light/dark as the classic panel's mini bar. |

## 6. Accessibility

Landmarks (`header`, `main`, `footer` action bar); status region `role=status aria-live=polite`; every input has a
visible label; full keyboard use (Tab order = visual order; Esc = Stop while running; Enter on Run); focus never lost on
state updates (inputs that have focus are not overwritten); `prefers-reduced-motion` disables transitions; touch targets
≥ 40 px; text zoom to 200 % keeps a single column without horizontal scroll.

## 7. Copy rules

Actions say what happens: "এখন Run করুন", "Stop", "Arm once", "Side Panel-এ ফেরান". Errors say what happened and what to
do next. Outcomes never claim a ticket. Policy names: কড়া (Strict), স্বাভাবিক (Normal), নমনীয় (Flexible).
