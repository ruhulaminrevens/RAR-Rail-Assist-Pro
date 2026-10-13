# Validation

## v0.6.0 — 13 October 2026

- **Tests:** 146 automated tests pass on Node 20, 22 and 24 (129 earlier + 17 new). The new tests cover:
  - Auto Retry: fresh search with the next attempt, Stop during the wait, no retry on a site dialog, and the time limit.
  - M4: on the panel side (a hidden event after Continue is not an error) and on the worker side (status and lock on
    dispatch, a late cancel after handoff).
  - H1 heartbeat window, L2 same-tab takeover, dispatch-to-checkout timing.
  - Seat choice: 2+2 for four seats, a full row block for three, front-most pair for two.
  - Engine error codes and `afterClick`, coach ranking, checkout coach label, and the Arm checklist.
- **Source check:** `npm run check` also verifies that the panel's fallback version matches the manifest.
- **Real headless Chromium 141, fictional mock site (host-mapped; no live requests):**

  | Scenario | Result | End-to-end |
  |---|---|---|
  | Normal | Checkout 3/3 | 1408 ms (v0.5.2: 1439 ms) |
  | Stale advertised counts | Checkout 3/3 | 2116 ms (v0.5.2: 1756 ms; one extra coach from the new count-based order) |
  | 60 fps animated page | Checkout 3/3 | 1470 ms; 9 checks per seat wait (was 13) |
  | Auto Retry, seats open on the third load | Checkout 3/3 | 10.3 s |
  | Dark mode | Checkout 3/3 | — |

  - 20 back-to-back Continue runs: 20/20 `continue_dispatched`, 0 false errors, 0 leftover locks, 0 refused runs.
  - The offline practice page completes a run.
- **Adapter benchmark (same DOM, Chromium):** outputs identical to v0.5.2. Visibility reads per check drop from
  277–579 to 134–214, and median time per check is 11–25% lower. Synthetic DOM, container CPU.
- **Not established:** live-site behaviour and timing, Eid load, physical seat adjacency on every layout, and ticket
  issuance.

Date: 15 September 2026. Build environment: Node.js v24.19.0, LinkeDOM synthetic DOM.

## v0.5.2 focused evidence

- The permanent login/Search hint is absent from panel markup and no stale element reference remains.
- Glass styling is CSS-only: no keyframes, JavaScript timer, observer or booking-path branch was added.
- Reduced-transparency fallback removes blur without changing layout or actions.

## v0.5.1 focused evidence

- Mini action renders **Run** while idle, **Retry** after a clean terminal error/Stop, and disables during pending/active execution.
- Selected-seat state cannot launch a repeat run from the mini bar. Checkout hides both Run/Retry and Stop.
- Static green/red text-shadow is source-checked with no keyframe animation or additional timer.

## v0.5.0 focused evidence

- 129 automated tests pass. New coverage includes strict green In Progress handling, map-state count reporting, checkout field extraction, prepared expected-seat persistence, compact checkout locking and 1/3 mismatch reconciliation.
- The four user-identified static explanation blocks are absent from the main panel; the same safety rules remain in code, tooltips, live errors and documentation.
- Extension-overlay hit testing is excluded before a site control is declared covered. Real site dialogs remain blockers.

- Prior focused coverage remains: compact-panel structure, saved XTR Auto opt-in, stale advertised zero with a valid fresh map, equal fallback without a return coach switch, same-tab terminal status restoration and a 90-second slow-navigation resume window.
- Existing Stop-during-prepare, duplicate Continue prevention, fresh journey/map/seat verification, exact selected IDs, family geometry, timing serialization and handoff attribution tests still pass.
- Source check validates JavaScript syntax, version parity, manifest permissions/hosts and the 34-file release allowlist.
- Synthetic benchmark snapshots remain identical by seat ID, state, evidence and geometry. This release does not claim measured live milliseconds.
- No Chrome/Edge executable was available for native extension visual/install QA. Panel layout is source-reviewed and exercised in LinkeDOM only.

## Fallback validation

- 0/2/2 coach availability with desired=3/minimum=2 selects one valid pair and clicks Continue once.
- Desired count in another coach wins over a smaller group. A 3-seat fallback wins over a 2-seat fallback for a request of 4.
- Explicit minimum and coach choice, Auto extra-charge exclusion, unavailable/isolated pairs, fresh reparse on returning to a coach, cancellation and partial conflicts tested.
- 256 synthetic availability patterns × all 6 legal desired/minimum combinations: maximize authorized quantity within a coach, preserve pair and available-state invariants.
- Full real-panel/real-worker VM harness exercises multi-coach fallback, preview without clicks, persisted minimum settings, clamping and exact-count refusal.

## Prior Auto Continue validation

Three new real panel/background integration tests load persisted `advance:false` with requested counts 2, 3 and 4, and verify migration to ON, exact selected count, one Continue, handoff and persisted ON. The original Stop and conflict gates continue to pass. Generic engine selection-only API remains tested, but the user-facing panel always requests automatic Continue.

## What passed

- 129 automated tests across adapter, panel, background, core, engine, fallback, family invariants, integration, measurement and timing lifecycle suites.
- Family invariant checks cover all 1,024 available/blocked patterns of a 10-seat synthetic map, with requests of 2, 3 and 4. Every returned group has the requested count and a geometric same-side adjacent pair. The function may reject instead of guessing.
- Exact selected identities, pair geometry changes, cancellation after async preparation, unavailable seats, existing selection, mixed coach/state and unsupported geometry.
- Real panel code with real background message-handler logic in a VM harness: family selection through Continue and same-document handoff, old preference migration, deferred storage with Stop, event-driven readiness wake.
- Background storage test doubles clone values to avoid reference-aliasing hiding bugs. Concurrent claims, overlapping source-save/claim, older revision writes, cancelled late writes, other tab/document, expiry, release and repeated checkout claims tested.
- JavaScript syntax, manifest version/references, local resource links and release allowlist checked by `npm run check`.
- Release packager checks ZIP CRC/integrity and expected file count.

## Synthetic performance evidence

Identical old/new snapshots compared by seat ID, state, evidence and geometry. Each case contains two train cards and supplied synthetic geometry. Counts are direct calls into the injected read functions; not forced browser layout counts and not predicted milliseconds.

| Seat count | Rect calls old → new | Style calls old → new | Visibility checks old → new |
|---|---|---|---|
| 55 | 174 → 115 | 181 → 114 | 284 → 136 |
| 100 | 309 → 205 | 316 → 204 | 464 → 226 |
| 120 | 369 → 245 | 376 → 244 | 544 → 266 |

Run `node scripts/benchmark.cjs` to reproduce. No ratios from the previous hardcoded fast-path prototype are claimed for this release.

## Security scope of this change

Runtime edits cover the engine, panel and serialized background state. Lock ownership, adapter state rules and payment/authentication protection are retained. Manifest still grants only `storage` and injects on the same two HTTPS hosts. The package excludes uploads, credentials and dependencies; it introduces no network API, account data collection or automatic payment. This is source/regression review, not an independent security audit. Journey and seat context remain present in user-requested diagnostic/timing exports.

## What is not established

- Native Chrome/Edge extension installation, rendering, scrolling and hit-testing in this environment. Playwright is installed but its browser binary was missing; browser download timed out. No successful browser QA is claimed.
- v0.5.2 live authenticated reservation, OTP/provider flow, payment or ticket issuance.
- Physical seating adjacency for every train/coach/berth layout. The algorithm uses visible map geometry, not an authoritative coach seating database.
- Real Chrome milliseconds, end-to-end p95, Eid availability or success rate.
- Browser shutdown/unload guarantees for asynchronous timing messages. Missing timing remains possible; prepared intent alone does not become confirmed handoff.

## Measurement semantics

`instrumented_total_ms` is the sum of selected leaf compute regions and checked predicate evaluations. Coverage is incomplete and explicitly listed in every export. DOM mutations wake the same checked predicate; there is no second observer-side parsing loop. `ready_polled_at` retains its schema name and means the checked evaluation first saw readiness, whether woken by mutation or fallback.

`wait_elapsed_ms` includes resolved, timeout, aborted and error waits. Readiness elapsed is not pure server latency and overlaps predicate compute; do not add these buckets to manufacture an end-to-end total. Handoff is a separate segment. No cross-page performance-clock subtraction is used.

Timing is optional evidence: unavailable storage or lost messages must not manufacture booking success. The official site remains authoritative for selected/reserved/issued status.

## Baseline history

The earlier v0.2.x conversation contains user-reported checkout successes. Those observations are historical evidence only and do not certify this release. Experimental v0.2.2 test count was 93; this release starts from v0.2.1 and selectively integrates tested changes, so suite membership differs.

## v0.3.3 focused evidence

Two new regression cases failed against v0.3.2 before the fix: a run error and an explicit Stop were both replaced by the generic train-count prompt. After the fix, all four new integration cases pass: those two cases, a corrected new run replacing the old result, and a 25-second Train wait timeout remaining visible after results arrive. These are synthetic DOM/clock tests, not evidence of why the user's live Arm run stopped.

Production changes: panel status retention and diagnostic export metadata only. No changes to the engine, adapter, background ownership, scheduling, seat ranking, quantity selection, click order or timeout settings in this hotfix. The last-result snapshot is page-local and is lost on full reload.
