# 01 · Product Requirements — RAR Rail Assist Pro v1.0.0-beta.1

Status: **approved for development** (owner: Ruhul Amin, 28 Oct 2026). Baseline: `main` at v0.9.4 (commit 008f5f5).
Rollback: v0.9.4 stays published and is the GitHub "latest" release until the owner validates the beta.

Related specs: [02_AppFlow](02_AppFlow.md) · [03_UI_Spec](03_UI_Spec.md) · [04_TRD](04_TRD.md) · [05_Schema](05_Schema.md) ·
[06_Plan](06_Plan.md). Scope boundary: [SECURITY.md](../SECURITY.md).

## 1. Product

A personal browser assistant for the official Bangladesh Railway e-ticket sites (`eticket.railway.gov.bd`,
`train.shohoz.com`). It reads the site's own pages, picks 1–4 seats in **one coach** by the owner's rules, clicks them
one at a time through the site's normal flow, and presses Continue Purchase once. OTP, passenger information and payment
always remain the user's own steps.

v1.0 moves the controls into the browser's **native Side Panel** (Chrome/Edge), keeps the proven engine unchanged, makes
the seat rules a single clear choice, and bounds every Auto Retry.

## 2. Users and platforms

| Platform | UI | Status in beta |
|---|---|---|
| Chrome 116+ desktop | Native Side Panel (+ page status chip); Floating Mode fallback | Primary target |
| Edge (Chromium) desktop | Same as Chrome (`chrome.sidePanel`) | Expected; **not verified on a real Edge** |
| Chrome 114–115 | Side panel by toolbar icon only (no `open()`); otherwise as above | Best effort |
| Firefox desktop / Android 128+ | Existing in-page panel (bottom sheet on phones) | Preserved; no side panel |

## 3. Features and priorities

| ID | Priority | Feature |
|---|---|---|
| F1 | P0 | **Native Side Panel** for railway tabs only; opened by the toolbar icon or the `toggle-panel` shortcut; fixed header, scrolling body, sticky Run/Stop; Dark (default), Light, System themes; usable at 360–480 px. |
| F2 | P0 | **Single controller**: one Run engine per tab (in the page). The side panel and the in-page panel are two views of it; never both active, never two Run buttons visible. |
| F3 | P0 | **Page status chip** while the side panel is in charge: phase lamp, one-line status, Stop while a run is active. |
| F4 | P0 | **Floating Mode** (explicit): the classic in-page panel takes over; the side panel shows only a notice and a "Side Panel-এ ফেরান" button. When the side panel is closed, the in-page panel is shown automatically (same as v0.9.4). |
| F5 | P0 | **Seat Policy** — one selector replaces `strictRows` + `flexSeats`: **Strict**, **Normal (default)**, **Flexible**. Ranking logic of v0.9.1/v0.9.2 unchanged. |
| F6 | P0 | **Safe migration** of saved preferences; both legacy options on → the user must choose a policy before the next Run/Arm. |
| F7 | P0 | **Seat explanation** after selection: coach, seats, adjacent pair, row situation, fallback reason, policy. |
| F8 | P0 | **Bounded Auto Retry** in every mode: default 60 min, choices 10/30/60/90/120 min, no unlimited. |
| F9 | P1 | **Adaptive delay** (slow-down only): never below the chosen interval, at most 15 s, returns to the chosen interval as the site recovers. |
| F10 | P0 | Retry deadline and adaptive delay survive page reloads, navigation, pause/resume and service-worker restarts. |
| F11 | P0 | Stop on CAPTCHA/verification, queue, access restriction, rate limit (existing `blocker()`, extended for rate-limit text). |
| F12 | P1 | No UI flicker during Auto Retry: the side panel keeps the last state through reloads; the page shows only the chip. |
| F13 | P1 | Remove the dormant Live Watch code and obsolete settings (`watch`, `watchMs`, `closeRows`, `strictRows`, `flexSeats` after migration). |
| F14 | P0 | Firefox (desktop + Android) package keeps working with the in-page panel. |

## 4. User stories and acceptance criteria

**US1 — Side panel.** As the owner I open a railway tab and click the toolbar icon; the side panel opens beside the page.
- AC1.1 Only on `https://eticket.railway.gov.bd/*` and `https://train.shohoz.com/*` tabs; other tabs have no RAR side panel.
- AC1.2 While the side panel is connected and Floating Mode is off, the page shows only the status chip (no in-page panel).
- AC1.3 Every control of v0.9.4 is available in the side panel with the same validation and the same disabled states.
- AC1.4 Closing the side panel brings back the in-page panel within 2 s; a running Run is not interrupted.
- AC1.5 Two railway tabs each get their own panel bound to their own tab; the single run lock still allows one run.
- AC1.6 Auto Retry reloads do not blank the side panel; it shows "পাতা load হচ্ছে…" with the last state, then resumes.

**US2 — Seat policy.** As the owner I choose one rule for how far apart seats may be.
- AC2.1 Strict = only the same or neighbouring rows (old `strictRows`); for 1 seat it equals Normal.
- AC2.2 Normal = close rows first, then one adjacent pair + the rest anywhere in the same coach (v0.9.1 default).
- AC2.3 Flexible = v0.9.2 behaviour (1 seat avoids front/back rows; front/back rows only as pairs; 4 separate seats if no pair).
- AC2.4 Old `strictRows` only → Strict; `flexSeats` only → Flexible; neither → Normal; both → "review required": Run and Arm refuse with a clear message until a policy is chosen.

**US3 — Bounded retry.** As the owner I know every retry stops by itself.
- AC3.1 Every mode (specific train and departure-time Auto) stops at the chosen limit (default 60 min, max 120).
- AC3.2 The delay between attempts is ≥ the chosen interval, ≤ 15 s, grows only when the site was slow, and shrinks back.
- AC3.3 The original start time is kept across reloads, pause (hidden tab) and resume.
- AC3.4 Verification/queue/rate-limit text stops the run; nothing is clicked.

**US4 — Explanation.** After a selection the result names coach, seats, pair, row situation and the policy that allowed it.

## 5. Non-goals (unchanged scope boundary)

No CAPTCHA/Turnstile/queue/OTP bypass; no hidden or private API; no site config values (e.g. `bypassKey`); no parallel
seat clicks or multiple booking tabs; no 0-ms refresh loops; no password entry; no automatic OTP, passenger data or
payment; no guarantee of a seat or ticket; no speed claims. "Seat selected", "Continue dispatched", "checkout observed"
and "ticket issued" stay separate outcomes. No server, account system or database. No new third-party dependency in the
extension.

## 6. Release criteria (beta)

All automated tests pass; `npm run check` passes; packages build with checksums; the side panel works in a real
Chromium against the local mock; Firefox package builds. Live-site and real-device validation (PC Chrome/Edge, Android
Firefox) is the owner's step before v1.0 final — the beta never claims production readiness.
