# Architecture — RAR Rail Assist v0.5.2

A Manifest V3 extension with no build step. The five content scripts are injected in this order on the two official hosts
(`document_idle`, top frame only): `timing.js → core.js → site-adapter.js → engine.js → assistant.js`. A service worker
(`background.js`) owns all cross-page state. The only permission is `storage`; the extension makes no network requests.

## Modules

| File | Role | Side effects |
|---|---|---|
| `core.js` (`RRCore`) | Pure logic: seat count and range validation, row clustering, geometric adjacency (`adjacentPairs`), family-group choice, quantity fallback (`chooseSeatRange`), Bangladesh-time parsing (`dhakaTime`), Arm gate (`gate`), protected-action text guard | None |
| `site-adapter.js` (`RRAdapter`) | Reads the rendered page: journey (from the search URL or form), train cards, class sections, coach `<select>`, legend palette, seat map snapshot (id, state, evidence, geometry), selected-seat summary table, blockers (login, OTP, terms, CAPTCHA/verification, queue, notice dialogs, error page), checkout seat summary, diagnostics | Read-only. Memoises style, rect and visibility reads **within one synchronous snapshot only** |
| `engine.js` (`RREngine`) | One run: find train → expand → open the class map → coach discovery → choose group → sequential seat clicks, each acknowledged before the next → final verification → Continue Purchase once | Clicks and selects only through the injected driver |
| `assistant.js` | Shadow-DOM panel; Run, Arm, Stop/Esc, Preview, Diagnostics, Timing export; driver implementation (occlusion-checked click, coach select); checkout reconciliation card | Page clicks via the engine; `chrome.storage.local` for preferences |
| `background.js` | Serialized message queue: single run lock (35 s lease, 8 s heartbeat), Arm search-navigation resume (90 s window, journey identity check), run status per tab, timing and handoff lifecycle per tab | `chrome.storage.session` |
| `timing.js` (`RRTiming`) | Recorder for marks, waits (with outcome) and leaf compute; `stitch()` for export. `instrumented_total_ms` is explicitly **not** total extension time | None |

## Run lifecycle

```
Run / Arm (panel)
  └─ acquire lock (background, per token + tab)
      ├─ journey differs or Arm → navigate (lock.navigation, 90 s) → new page → claim_navigation → resume
      └─ engine.run(plan)
           assert() before every step: Stop/epoch, tab visible, 90 s deadline, blocker(), same journey
           train → class (Book Now) → seat map
           coach discovery: advertised counts rank only; each coach is opened and freshly parsed
             (150 ms stabilisation after a switch; short settle window for suspicious maps)
           choose group: full count first, else the largest authorised fallback; never split coaches
           for each seat: fresh parse → still available + family pair intact → click → wait until the site shows it selected
           verify final selection → wait Continue ready → timing_prepare (+ expected seats)
           verify again → click Continue Purchase → timing_dispatch
  └─ finish(): run status, timing save, release lock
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
| `local` | `rarRailAuto2:<hostname>` | Panel preferences (train, counts, coach, XTR opt-in, journey) |
| `session` | `railRunLock` | `{tabId, token, until, navigation?}` |
| `session` | `railRunStatus:<tabId>` | Last terminal run status for that tab (survives same-tab reload) |
| `session` | `railTimingTab:<tabId>` | Timing segments, pending Continue intent, expected seats, handoff state |

Closing a tab removes its lock (if it owns it), its status and its timing record.

## Messages (content script → background)

`acquire`, `heartbeat`, `release`, `navigate`, `claim_navigation`, `run_status_get|save|clear`,
`timing_save`, `timing_prepare`, `timing_dispatch`, `timing_claim`, `timing_cancel`, `timing_export`.
Every message is accepted only from the two allowed HTTPS hosts and only with a real `sender.tab.id`.

## Known design limitations

See [KNOWN_ISSUES.md](KNOWN_ISSUES.md), especially M4 (the Continue navigation is treated as a hidden tab) and H1
(a heartbeat can shorten the Arm resume window).
