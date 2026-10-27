# 06 · Implementation Plan — v1.0.0-beta.1

Branch: `beta/v1.0.0-beta.1` from `main` @ 008f5f5 (v0.9.4). Status values: TODO · IN PROGRESS · DONE (only after the
listed verification ran and passed) · BLOCKED.

Standard verification (`V`): `npm test` (all pass) and `npm run check`.

| # | Task | Pri | Depends | Acceptance | Verification | Status |
|---|---|---|---|---|---|---|
| T1 | Spec docs 01–06, CLAUDE.md, .cursorrules | P0 | — | consistent with code and each other | review; `npm run check` (links) | DONE |
| T2 | Core helpers: `seatPolicy`, `policyFlags`, `migratePolicy`, `retryLimitMinutes`, `retryDelay`, `explainSeats` | P0 | T1 | pure, unit-tested | `node --test tests/v100-core.test.cjs` + V | DONE |
| T3 | Seat policy in the page panel (selector, review gate, plan flags, Preview, explanation in result) | P0 | T2 | AC2.1–2.4, US4 | `tests/v100-panel.test.cjs` + V | DONE |
| T4 | Bounded adaptive retry in the page (limit all modes, 90/120 options, adaptive delay, deadline across navigation/pause) | P0 | T2 | AC3.1–3.4 | `tests/v100-panel.test.cjs` (retry tests) + `v100-core` + V | DONE |
| T5 | Remove Live Watch (engine, timing, panel remnants); rate-limit blocker text | P1 | — | no `watch` code paths; old tests replaced | V | DONE |
| T6 | Background: per-tab side panel enablement, registry, `sp_status`, shortcut open/close, Firefox-safe | P0 | T1 | AC1.1, AC1.5 | `tests/v100-background.test.cjs` + V | DONE |
| T7 | Page view bridge + status chip + view modes + sound delegation | P0 | T3,T4,T6 | AC1.2–1.4, AC1.6, F2–F4 | `tests/v100-bridge.test.cjs` + V | DONE |
| T8 | Side panel page (html/css/js): render, actions, reconnect, theme, Floating, a11y | P0 | T7 | US1, 03_UI_Spec | `tests/v100-sidepanel.test.cjs` + V + Chromium mock e2e | DONE |
| T9 | Versioning 0.99.1 / 1.0.0-beta.1; check.cjs, packaging, Firefox strip, release workflow (prerelease) | P0 | — | packages build; Firefox manifest clean | V + `python3 scripts/package_extension.py && python3 scripts/package_firefox.py` | DONE |
| T10 | Real Chromium e2e on the local mock: side panel run → checkout, retry/limit, Stop, Floating, reload continuity, widths 900/1000/1366 | P0 | T8,T9 | no duplicate UI; same seats at each width | `qa/` scripts (see VALIDATION) | DONE |
| T11 | README, CHANGELOG, USER_GUIDE, INSTALL, KNOWN_ISSUES, VALIDATION, release notes, ARCHITECTURE pointer | P0 | T10 | consistent versions and links | V | DONE |
| T12 | Push branch, PR, beta prerelease (tag `v1.0.0-beta.1`), verify SHA-256 | P0 | T11 | assets downloadable and match sums | `gh release view`, `sha256sum -c` | DONE |

## Verification record (28 Oct 2026)

- T1–T9: `npm test` 384 pass, `npm run check` passes (104 files), both packages build with SHA-256.
- T10: `qa/run.sh` scenarios api, run, retry, stop, floating, close, w900/w1000/w1093, z125, c4, c1, shots, all as
  expected (details in VALIDATION.md). Edge, the real side-panel container, the live site and phones are not covered here.
- T11: docs updated; `npm run check` verifies every relative link.
- T12: draft PR #1; CI (pull_request) passed; Release workflow (manual run on the beta branch) published pre-release
  `v1.0.0-beta.1` at 11bc0f4 (prerelease=true; `latest` is still v0.9.4); the three ZIPs match `SHA256SUMS.txt`.

## Owner validation before v1.0 final (not automatable here)

1. PC Chrome: side panel open/close, a real search, Preview, one Run to checkout (owner completes OTP/payment or stops).
2. PC Edge: same smoke (side panel API on Edge unverified in this environment).
3. Android Firefox: install the AMO-signed 0.99.1 build; bottom sheet; one Run.
4. Auto Retry for ≥ 10 min with the side panel open: no flicker, limit honoured, Stop works.
