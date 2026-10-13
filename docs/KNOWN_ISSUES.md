# Known issues

Sources: the independent audit of v0.5.2 (13 October 2026, report V2; summary and full PDF in [audit/](audit/README.md)),
and the first live-site runs of v0.6.0 (13 October 2026). None of these ever caused a wrong seat click or touched payment.

## Found on the live site, fixed in v0.6.1

| ID | Severity | Problem in v0.6.0 | v0.6.1 |
|---|---|---|---|
| N1 | High | A class with 0 online tickets has no Book Now button. The engine waited 25 s for it on every attempt. First it clicked the train title, because a card without buttons looked collapsed, and that collapsed an open card. Auto Retry therefore looked as if it never refreshed. | **Fixed.** The class box is read first; "no online ticket" or "fewer than the minimum" is a retryable `no_group` at once. Live: 43 attempts in 200 s, about 4.7 s per cycle, no click. Mock: 59.2 s → 9.2 s to checkout. |
| N2 | Medium | Switching to another tab during Auto Retry stopped the whole run ("Tab আড়ালে গেছে"). | **Fixed.** Before any seat click it pauses: no click, no search, lock released. It resumes with a fresh search when the tab is visible. Live: paused ~2 min, resumed on return. |
| N3 | Low | After login inside the site's app (no page reload), the board still said "login করুন". | **Fixed.** Blocker messages clear when the blocker goes; user steps show amber "আপনার ধাপ". |
| N4 | Medium | Five-digit special trains (e.g. TOURIST SPECIAL (10002)) were not listed or runnable. | **Fixed.** 3–5 digit train numbers. |
| N5 | Low | No extension icon (grey "R" placeholder). | **Fixed.** 16/32/48/128 px icons, size-checked in `npm run check`. |
| N6 | Low | After an extension reload, panels in already-open tabs threw "Extension context invalidated" (the "Errors" button on the extensions page). | **Fixed.** The old copy retires and asks for a tab refresh; 0 errors in a Chromium reload test (v0.6.0: 2). |
| N7 | Low | "কমপক্ষে 2টি সিট একই বগিতে" read as if other seats could be in another coach (they never were); the default minimum was 2. | **Changed.** Default target is the full count, all in one coach; wording says so. A new close-rows setting (default on) also keeps all seats within two neighbouring rows. |

The site's home page shows a Disclaimer that needs I AGREE. v0.6.1 adds an **opt-in** (default off) that clicks only that
disclaimer button for the user who enables it; see [ARCHITECTURE](ARCHITECTURE.md#safety-gates-code-enforced).

## v0.5.2 audit items — status in v0.6.0 / v0.6.1

| ID | Severity | Status | Evidence |
|---|---|---|---|
| M4 | High | **Fixed** | 2 regression tests (fail on v0.5.2); 20 back-to-back Continue runs in Chromium: 0 false errors, 0 leftover locks, 0 refused runs (v0.5.2: 18 false errors) |
| H1 | High | **Fixed** | Regression test; VM repro: claim at 47 s now succeeds |
| M1 | Medium | **Fixed** | Coach-map stability and settle recorded as waits; Continue dispatch time kept in the handoff segment (`dispatch_to_checkout_ms`) |
| M2 | Medium | **Fixed** | Mutation wakes spaced ≥ 25 ms; wake source counted per wait; unused `timingMode` removed. Busy mock: 13 → 9 checks per seat wait |
| M3 | Medium | **Mitigated** | Wait and panel observers watch `<body>`; diagnostics now report `layout.trainsInsideMain` / `dialogsOutsideMain`. Live structure still unknown |
| L1 | Low | **Fixed** | Regression test; checkout card shows "GHA · SNIGDHA" |
| L2 | Low | **Fixed** | Same tab may replace its own stale lock (not while a resume is pending); test |
| L3 | Low | **Fixed** | New panel: header spans full width, text ≥ 12.5 px, version read from the manifest (checked in `npm run check`) |
| I1 | Info | Open | Observer fields in the timing export are still always empty |

## Still open

### I1 — Unused observer fields in timing export (Info)

`observer_evals` is always 0 and `observation` is always "unavailable". Use the new `wakes` totals and `wake_mutation` /
`wake_timeout` per wait instead.

### Live-site validation

v0.6.1 was checked on the live site without selecting a real seat: the disclaimer opt-in, the no-ticket refresh loop,
the hidden-tab pause, Stop and Esc, and the train list (including 10002). Real seat selection, Continue and checkout on
the live site were deliberately not run, because they hold real seats; they are verified on the mock. Two behaviours
still need live data from real seat-map runs before further tuning:

- **Coach order.** Coaches advertising more free seats are now checked first. This saves switches when the counts are
  right. When the counts are stale, it can cost one extra coach switch: on the stale-count mock, end-to-end time went from
  1756 to 2116 ms.
- **Stability window.** After a coach switch the map counts as stable once it is unchanged for 80 ms (was a fixed
  150 ms). A suspicious map must stay unchanged for 240 ms in total (was 2 × 160 ms after the 150 ms check). If the live
  site redraws a map in several steps more than 80 ms apart, a still-changing map is caught by the settle check. If it is
  not, the per-seat checks before every click still re-read the map.

Please save **Timing** and **Diagnostics** after a few real runs. They show the coach order used, every wait with its
wake source, and where the site renders the map.

### Auto Retry and site limits

Every retry loads a normal search page, and the minimum gap between attempts is 2 s. On the live site one cycle took
about 4.7 s with a 3 s gap (page and result load plus the gap). The site may rate-limit frequent searches. The extension stops on "too many requests", queue and verification pages, and it never retries after a seat
click. Use a time limit that matches your need.

---

## Fixed issues (details)

### M4 — Continue navigation treated as a hidden tab; run lock could leak (fixed in 0.6.0)

During the Continue navigation Chromium fires `pagehide`, then `visibilitychange` (hidden), on the old page.
v0.5.2 treated that hidden event as the user hiding the tab, and saved *"Tab আড়ালে গেছে…"* for a successful run. It could
also lose the release of the run lock, so the next Run in the same tab was refused for ~35 s.

v0.6.0 fix:
- The engine calls a `beforeContinueClick` hook, and after it hidden events and heartbeat failures are not a Stop.
- When the background receives a valid `timing_dispatch`, it records the `continue_dispatched` status and frees the lock.
- A cancel that arrives after the handoff is rejected.

### H1 — Heartbeat shortened the Arm resume window (fixed in 0.6.0)

The old page stays alive until the new response commits. In v0.5.2 its 8 s heartbeat rewrote the lock to `now + 35 s`.
In v0.6.0 the panel sends no heartbeat while navigating, and the background never shortens the lease while a navigation is
pending. This is not established as the cause of the earlier Arm failure.

### M1 — Timing export gaps (fixed in 0.6.0)

Coach stability and settle are now waits ("Coach map stable", "Map settle"). The handoff segment carries
`continue_dispatched_at` and `dispatch_to_checkout_ms`. Each export records `boot_ms` (content-script start after
navigation) and the Auto Retry attempt number.

### L1 — Checkout coach shown as "GHAClass" (fixed in 0.6.0)

The innermost (shortest) label now wins, so adjacent elements without whitespace no longer run together.
