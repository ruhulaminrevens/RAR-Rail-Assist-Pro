# Architecture — RAR Rail Assist v0.6.0

A Manifest V3 extension with no build step. The five content scripts are injected in this order on the two official hosts
(`document_idle`, top frame only): `timing.js → core.js → site-adapter.js → engine.js → assistant.js`. A service worker
(`background.js`) owns all cross-page state. The only permission is `storage`; the extension makes no network requests.

## Modules

| File | Role | Side effects |
|---|---|---|
| `core.js` (`RRCore`) | Pure logic: seat count and range validation, geometric adjacency (`adjacentPairs`), family-group choice (`familyGroup`: most adjacent pairs, then most compact, then front-most), quantity fallback (`chooseSeatRange`), Bangladesh-time parsing (`dhakaTime`), Arm gate (`gate`), protected-action text guard | None |
| `site-adapter.js` (`RRAdapter`) | Reads the rendered page: journey (from the search URL or form), train cards, class sections, coach `<select>`, legend palette, seat map snapshot (id, state, evidence, geometry), selected-seat summary table, blockers (login, OTP, terms, CAPTCHA/verification, queue, notice dialogs, error page), checkout seat summary, diagnostics | Read-only. Memoises style, rect and visibility reads **within one synchronous snapshot only** |
| `engine.js` (`RREngine`) | One run: find train → expand → open the class map → coach discovery (fingerprint-stability waits) → choose group → sequential seat clicks, each acknowledged before the next → final verification → Continue Purchase once. Errors carry a `code` and `afterClick`; `retryable` is true only for `no_group`, `not_ready` or `seat_gone` before any seat click | Clicks and selects only through the injected driver |
| `assistant.js` | Shadow-DOM panel (signal-lamp board, seat picker, light/dark); Run, Arm with checklist, Stop/Esc, Auto Retry orchestration, alerts, Preview, Diagnostics, Timing export; driver implementation (occlusion-checked click, coach select, coalesced DOM-change wake); checkout reconciliation card | Page clicks via the engine; `chrome.storage.local` for preferences |
| `background.js` | Serialized message queue: single run lock (35 s lease, 8 s heartbeat; never shortened while a navigation is pending; same-tab takeover when no resume is pending), search-navigation resume for Arm and Auto Retry (90 s window, journey identity check), run status per tab, timing and handoff lifecycle per tab (dispatch records `continue_dispatched` and frees the lock) | `chrome.storage.session` |
| `timing.js` (`RRTiming`) | Recorder for marks, waits (with outcome) and leaf compute; `stitch()` for export. `instrumented_total_ms` is explicitly **not** total extension time | None |

## Run lifecycle

```
Run / Arm (panel)
  └─ acquire lock (background, per token + tab)
      ├─ journey differs, Arm, or Auto Retry → navigate (lock.navigation, 90 s) → new page → claim_navigation → resume
      └─ engine.run(plan)
           assert() before every step: Stop/epoch, tab visible, 90 s deadline, blocker(), same journey
           train → class (Book Now) → seat map
           coach discovery: fits-the-request first, open coach first, then more advertised seats
             after a switch: map unchanged for 80 ms; suspicious map: unchanged for 240 ms in total (cap 1600 ms)
           choose group: full count first, else the largest authorised fallback; never split coaches
           for each seat: fresh parse → still available + family pair intact → click → wait until the site shows it selected
           verify final selection → timing_prepare (+ expected seats) while waiting for Continue to enable
           verify again → beforeContinueClick → click Continue Purchase → timing_dispatch
  └─ finish(): run status, timing save, release lock
  └─ on failure: retryable + nothing selected + no blocker + within the time limit
       → wait 2–10 s → navigate (fresh search, attempt + 1) → resume on the new page; otherwise finish(error)
Checkout page (/booking/train/trip-info): timing_claim → handoff (single use, 120 s expiry) → reconciliation card
```

Outcomes are kept separate on purpose: *seat acknowledged*, *selection verified*, *Continue dispatched* and
*checkout observed*. None of them means a ticket was issued.

## Safety gates (code-enforced)

- `blocker()` stops on login or password fields, OTP inputs, "I agree" terms, CAPTCHA or Turnstile frames,
  queue/verification text, notice or charge dialogs, and the booking error page.
- `isProtectedAction()` refuses to click any control whose text looks like pay, confirm, login, agree, OTP, CAPTCHA or verify.
- Before each click, `elementFromPoint` checks that no site overlay covers the control. The panel itself is excluded from this check.
- An unknown seat state is never treated as available; green "In Progress" seats count as blocked.
- Once a seat click starts, the target count is frozen. A conflict stops the run: no automatic deselect, retry or smaller purchase.

## Storage keys

| Area | Key | Content |
|---|---|---|
| `local` | `rarRailAuto2:<hostname>` | Panel preferences (train, counts, coach, XTR opt-in, journey, `autoRetry`, `retryEvery`, `retryLimit`, `sound`) |
| `session` | `railRunLock` | `{tabId, token, until, navigation?}`; `navigation.plan.retry` carries `{attempt, startedAt, every, limit}` |
| `session` | `railRunStatus:<tabId>` | Last terminal run status for that tab (survives same-tab reload) |
| `session` | `railTimingTab:<tabId>` | Timing segments, pending Continue intent, expected seats, handoff state |

Closing a tab removes its lock (if it owns it), its status and its timing record.

## Messages (content script → background)

`acquire`, `heartbeat`, `release`, `navigate`, `claim_navigation`, `run_status_get|save|clear`,
`timing_save`, `timing_prepare`, `timing_dispatch`, `timing_claim`, `timing_cancel`, `timing_export`.
Every message is accepted only from the two allowed HTTPS hosts and only with a real `sender.tab.id`.

## Known design limitations

See [KNOWN_ISSUES.md](KNOWN_ISSUES.md). v0.6.0 fixes the v0.5.2 issues M4, H1, L1 and L2. The coach order and
stability windows still need live-site timing data.
