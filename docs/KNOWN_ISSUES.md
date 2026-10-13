# Known issues — v0.5.2

Source: independent audit of v0.5.2 (13 October 2026, report V2). Summary and full PDF: [audit/](audit/README.md).
None of these causes a wrong seat click or touches payment. Line numbers refer to the v0.5.2 source.

| ID | Severity | Status |
|---|---|---|
| M4 | High | Fix prototyped; planned for v0.5.3 |
| H1 | High | Fix prototyped; planned for v0.5.3 |
| M1 | Medium | Planned for v0.5.3 (measurement) |
| M2 | Medium | Planned |
| M3 | Medium | Needs live diagnostics first |
| L1 | Low | Fix prototyped; planned for v0.5.3 |
| L2 | Low | Planned for v0.5.3 |
| L3 | Low | Planned |
| I1 | Info | Planned |

---

## M4 — Continue navigation treated as a hidden tab; run lock can leak (High)

**Symptom.** After a successful run (seats selected, Continue Purchase sent, checkout reached), the run status saved for
that tab may read *"Tab আড়ালে গেছে। Run বন্ধ। 3 সিট selected থাকতে পারে…"*. Returning to the search page or saving
diagnostics then shows that false error. Sometimes the run lock stays for ~35 s, and a new Run in the same tab is refused
with *"Another railway tab already has an active run"*. A late cancel can also downgrade a confirmed handoff to
`cancelled` (proven by test; not seen in browser runs).

**Cause.** During navigation Chromium fires `pagehide` and then `visibilitychange` (hidden) on the old page. The panel
ignores hidden events only while `navigating` is true, and that flag is set for the Arm search navigation but not for
Continue (`assistant.js:247`). If `finish()` starts first, it clears the token (`:152`), `pagehide` skips the release
(`:248`) and the page unloads before `finish()` sends its own release (`:166`).

**Evidence.** 20 runs in real headless Chromium on a fictional mock site: 18 false errors, 1 run with no status,
1 completed; checkout 3/3 and handoff in all 20.

**Workaround.** Ignore that status after a successful checkout; Railway's Journey Details is authoritative. If the next
Run is refused, wait ~35 s or close the tab and open a new one (closing the tab clears the lock; a reload does not).

**Planned fix (prototyped, 131/131 tests, 0/20 errors).** The engine calls a `beforeContinueClick` hook; after it,
hidden events and heartbeat failures are not treated as Stop. When the background receives a valid `timing_dispatch`
it records a non-error `continue_dispatched` status and frees that run's lock. A cancel after handoff is rejected.

## H1 — Heartbeat shortens the Arm resume window from 90 s to ~35 s (High)

**Symptom.** With Arm on a slow server, the reloaded search page can stop with *"resume window শেষ হয়েছে"* even though
the documented window is 90 s.

**Cause.** The old page stays alive until the new response commits and keeps sending 8 s heartbeats. A heartbeat
rewrites `until = now + 35 s` (`background.js:120`), shortening the 95 s set by `navigate` (`:115`).

**Evidence.** Unmodified `background.js` in a VM harness: the claim succeeds at 45 s without a heartbeat and fails at
47 s with one heartbeat 2 s after navigation. This is *not* established as the cause of the earlier Arm failure.

**Workaround.** If you see the resume-window message, let the page finish loading and press Run again.

**Planned fix.** No heartbeat while navigating; the background never shortens `until` while a navigation is pending.

## M1 — Timing export gaps (Medium)

- The map *settle* sleeps (`engine.js:70–83`) are not recorded as a wait and are not listed in `NOT_COUNTED`. About
  330 ms per suspicious coach was invisible in the mock run.
- After Continue, the page navigates before `finish()` saves timing. The export ends at `selection_confirmed`.
- The handoff drops `pending.dispatched`, so *Continue dispatched → checkout observed* cannot be measured.

## M2 — Mutation wake has no minimum interval; `timingMode` is unused (Medium)

Every DOM mutation re-runs the full readiness predicate. On a page with a 60 fps animation, predicate runs per seat wait
went from 3 to 13 (mock). The saved `timingMode: 'poll-only'` setting is never read. Plan: coalesce wakes, keep the
100 ms fallback, and record the wake source.

## M3 — Observers watch only `<main>` (Medium)

If the live site renders the seat map or a dialog outside `<main>`, or replaces `<main>` on an SPA route change, waits
fall back to 100 ms polling and the panel's auto-refresh may stop. Live structure unknown; diagnostics fields are
planned first.

## L1 — Checkout card shows the coach as "GHAClass" (Low)

When the page has no whitespace between elements, the coach and class labels run together. Display only; the seat
comparison is unaffected.

## L2 — Lost release on a plain reload (Low)

If a reload loses the `release` message, the same tab is told *"Another railway tab…"* for up to 35 s. The systematic
case after Continue is M4.

## L3 — UI polish (Low)

The header does not span the scrollbar gutter. Secondary Bangla text at 11 px is small at 100% zoom. The version string
is hard-coded in `assistant.js`.

## I1 — Unused observer fields in timing export (Info)

`observer_evals` is always 0 and `observation` is always "unavailable". These fields can confuse readers of the export.
