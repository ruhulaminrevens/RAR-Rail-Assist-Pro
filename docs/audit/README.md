# v0.5.2 audit (13 October 2026)

> **v0.6.0 status:** M4, H1, M1, M2, L1, L2 and L3 are fixed, and M3 is mitigated. See [../KNOWN_ISSUES.md](../KNOWN_ISSUES.md).

Full report (Bangla, 10 pages): **[RAR_Rail_Assist_v0.5.2_Audit_Report_V2.pdf](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/blob/main/docs/audit/RAR_Rail_Assist_v0.5.2_Audit_Report_V2.pdf)**.
V2 adds finding M4, which an independent review of the V1 evidence found. It also corrects the browser-QA claim from
"pass" to "functional pass with a status/lock race".

## Verdict

v0.5.2 is a stable personal-use build, but not a "fully audited final" release. The core findings were checked
independently and are reproducible. The fixes shipped in v0.6.0.

## What was verified

| Check | Result | Evidence level |
|---|---|---|
| `npm test` | 129/129 pass | fixture tests (LinkeDOM) |
| `npm run check` | 34 files: syntax, manifest, permissions, allowlist | source check |
| `scripts/benchmark.cjs` | Reproduces the VALIDATION.md call counts | synthetic call counts |
| Unmodified extension in headless Chromium 141, on a fictional mock site | Run → seats → Continue → checkout 3/3; M4 race in the saved status | real browser, mock site |
| Live site, Eid load, real-PC milliseconds, ticket issuance | Not verified | — |

## Where the time goes (mock site with known delays)

- Instrumented extension processing is **37.7 ms** for a whole run, about 2–5 ms per poll.
- Optimising the adapter cuts DOM reads per poll from 459 to 134 (15 trains), but the end-to-end time changes only
  from 1439 to 1435 ms.
- Fixed waits dominate the controllable time: 150 ms per coach switch, plus a 320–1600 ms settle for each
  suspicious (stale-count) coach. One stale coach measured **+322 ms**.

## Findings

M4 and H1 are High; M1, M2 and M3 are Medium; L1, L2 and L3 are Low; I1 is Info. Details and workarounds:
[../KNOWN_ISSUES.md](../KNOWN_ISSUES.md).

## Planned rounds

- **A (reliability):** M4 with 2 regression tests and the Continue race harness, H1, L1, L2.
- **B (measurement):** settle recorded as a wait, Continue dispatch mark, wake-source counters, boot mark,
  observer-root diagnostics.
- **C (CPU hygiene):** adapter prefilter, wake coalescing, tick-scoped memo.
- **D (latency, evidence-gated):** coach switch and settle waits, decided after live timing runs. Removing the armed
  navigation stays deferred.
