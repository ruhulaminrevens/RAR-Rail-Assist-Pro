# Known issues

Source: independent audit of v0.5.2 (13 October 2026, report V2). Summary and full PDF: [audit/](audit/README.md).
None of these ever caused a wrong seat click or touched payment.

## Status in v0.6.0

| ID | Severity | v0.6.0 status | Evidence |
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

v0.6.0 was verified with tests and a fictional mock site in real Chromium, not on the live railway site. Two behaviours
need live data before further tuning:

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

Every retry loads a normal search page, and the minimum gap between attempts is 2 s. The site may rate-limit frequent
searches. The extension stops on "too many requests", queue and verification pages, and it never retries after a seat
click. Use a time limit that matches your need.

---

## Fixed issues (details)

### M4 — Continue navigation treated as a hidden tab; run lock could leak (fixed in 0.6.0)

During the Continue navigation Chromium fires `pagehide`, then `visibilitychange` (hidden), on the old page.
v0.5.2 treated that hidden event as the user hiding the tab, and saved *"Tab আড়ালে গেছে…"* for a successful run. It could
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
