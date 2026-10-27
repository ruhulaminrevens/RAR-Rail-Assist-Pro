# Architecture — RAR Rail Assist Pro v1.0.0-beta.1

> v1.0 specifications: [01_PRD](01_PRD.md) · [02_AppFlow](02_AppFlow.md) · [03_UI_Spec](03_UI_Spec.md) · [04_TRD](04_TRD.md) ·
> [05_Schema](05_Schema.md) · [06_Plan](06_Plan.md). This page describes the engine, adapter and safety gates, which v1.0
> keeps unchanged; the side panel, seat policy and bounded retry are specified there.

## v1.0 in one picture

```
sidepanel.html/js (view) ──port rar-sp-view──▶ assistant.js (the only Run controller; engine + adapter in the page)
        │                                           │  state snapshots ◀── classic panel controls (hidden while the chip shows)
        └──port rar-sp──▶ background.js: per-tab side panel enablement, open-panel registry, run lock, navigation, timing
```
Seat policy (`strict | normal | flexible`) only sets the engine's `strictRows` / `flexSeats` flags. Auto Retry always
carries a limit (10–120 min) and an adaptive delay (chosen interval … 15 s) in `plan.retry`. Live Watch is removed.


A Manifest V3 extension with no build step. The five content scripts are injected in this order on the two official hosts
(`document_idle`, top frame only): `timing.js → core.js → site-adapter.js → engine.js → assistant.js`. A service worker
(`background.js`) owns all cross-page state and forwards keyboard commands. Permissions: `storage` and (v1.0) `sidePanel`. The only
network request the extension makes itself is the Arm clock reading: cookie-less `HEAD` requests to the same official
site, of which only the `Date` header is read.

## Modules

| File | Role | Side effects |
|---|---|---|
| `core.js` (`RRCore`) | Pure logic: seat count and range validation, geometric adjacency (`adjacentPairs`), one seat (`solo`: ordinary rows first) and family-group choice (`familyGroup`: most adjacent pairs, then fewer seats in end or wide-gap rows (`seatLayout`, `rowPreference`; a soft preference), then most compact, then front-most; a preferred-row shortlist plus every disjoint pair for four seats, top-k selection instead of full sorts; optional `maxRows` limit from the panel's close-rows setting, rows read from all seats' geometry), quantity fallback (`chooseSeatRange`), Bangladesh-time parsing (`dhakaTime`), Arm gate (`gate`), site-clock offset from `Date` header samples (`serverOffset`: intersection of `[date − received, date + 1 s − sent]`, median fallback), protected-action text guard | None |
| `site-adapter.js` (`RRAdapter`) | Reads the rendered page: journey (from the search URL or form), train cards (3–5 digit numbers), the departure from the user's From station on the journey date (`departure`: only the boarding column with one clock, the journey date and the exact station name; arrival and "Departs from origin" notices never qualify) and the trains of a departure slot (`slotTrains`, four `TIME_SLOTS`; unknown, ambiguous or wrong-date cards are skipped), class boxes with their availability (`classInfo`: Book Now present, `no-seat-available-wrap`, `.all-seats` / `.online-seats` counts), coach `<select>`, legend palette, seat map snapshot (id, state, evidence, geometry), selected-seat summary table, blockers (login, OTP, terms, CAPTCHA/verification, queue, notice dialogs, error page), checkout seat summary, diagnostics | Read-only. Memoises style, rect and visibility reads **within one synchronous snapshot only** |
| `engine.js` (`RREngine`) | One run over up to 3 targets (`planTargets`: first choice + 2 backups, deduplicated, validated), or, in departure-slot mode, over every eligible train of the slot: each is scanned without clicks, groups are compared by `groupScore` (count, adjacent pairs, end/gap seats, span; equal → earlier departure), and the winner is reopened and read again before any seat click. Per target: find train → expand → open the class map → coach discovery (fingerprint-stability waits) → choose group → sequential seat clicks, each acknowledged before the next → final verification → Continue Purchase once. Decides from the train card before opening a map (no online ticket or fewer than the minimum → `no_group`; train missing from a listed result → `not_ready` after 1.5 s; class absent → `no_class`). Coach order: the user's check-first list (`coachList`), then fits the request, the open coach, more advertised seats; the skip list applies only in Auto coach mode. A target miss moves to the next target on the same page; a non-retryable code stops at once; the combined miss is `no_group` unless every target was `no_class`. Errors carry a `code` and `afterClick`; `retryable` is true only for `no_group`, `not_ready` or `seat_gone` before any seat click | Clicks and selects only through the injected driver |
| `assistant.js` | Shadow-DOM glass panel (sticky signal-lamp status, 1–4 seat buttons, departure-slot buttons; light only); Run, Arm with checklist and site clock (`measureServerClock`, `serverNow`; 2 s timeout per reading; used only from ≥ 3 consistent readings within ±1 s; Arm fires when `serverNow() − uncertainty` reaches the release, so never before it), Stop/Esc, keyboard commands, Auto Retry orchestration (with pause while the tab is hidden), backups and coach priority settings, run timing line, opt-in disclaimer agree, alerts, Preview, Diagnostics, Timing export; driver implementation (occlusion-checked click, coach select, coalesced DOM-change wake); checkout reconciliation card | Page clicks via the engine; `chrome.storage.local` for preferences |
| `background.js` | Keyboard commands (`run-now`, `stop-run`, `toggle-panel`) forwarded to the tab they were pressed on; `commands_get` returns the keys Chrome assigned. Serialized message queue: single run lock (35 s lease, 8 s heartbeat; never shortened while a navigation is pending; same-tab takeover when no resume is pending), search-navigation resume for Arm and Auto Retry (90 s window, journey identity check), run status per tab, timing and handoff lifecycle per tab (dispatch records `continue_dispatched` and frees the lock) | `chrome.storage.session` |
| `timing.js` (`RRTiming`) | Recorder for marks, waits (with outcome) and leaf compute; `stitch()` for export; `phases()` for the panel's time split. Schema `rar-timing/0.3` (unused observer fields dropped). `instrumented_total_ms` is explicitly **not** total extension time | None |

## Run lifecycle

```
Run / Arm (panel)
  └─ acquire lock (background, per token + tab)
      ├─ journey differs, Arm, or Auto Retry → navigate (lock.navigation, 90 s) → new page → claim_navigation → resume
      └─ engine.run(plan)
           assert() before every step: Stop/epoch, tab visible, 90 s deadline, blocker(), same journey
           targets: first choice + backups, or (no train chosen) every train of the departure slot
           for each target (same page; slot mode scans every target, then reopens and re-reads the best one):
           train (listed? else not_ready after 1.5 s) → class box: Book Now? count ≥ minimum? (else no_group at once)
           → Book Now (waits while the site keeps it disabled) → seat map
           coach discovery: check-first list, fits-the-request, open coach, then more advertised seats (skip list in Auto)
           miss → next target; all missed → combined no_group (retryable) or no_class
           (Live Watch of v0.9.0 was removed from the panel in v0.9.2 and from the engine in v1.0)
             after a switch: map unchanged for 80 ms; suspicious map: unchanged for 240 ms in total (cap 1600 ms)
           choose group (v0.9.1): full count first; per count close rows, then (unless strictRows) the rest anywhere in
             the coach with one adjacent pair; inside a coach the natural block shape first (1: two-seat block seat;
             2: whole two-seat block; 3: whole three-seat block; 4: 2 × 2 two-seat blocks); never split coaches.
             A full close group is taken in the first coach; a far-rows group waits for ≤ 2 more coaches
           for each seat: gate (v0.9.0): no seat request of the site in flight (request_pending) and the verification
             token ready (any BOOK NOW enabled), ≤ 10 s, no click meanwhile →
             fresh parse → still available + whole group valid (pair, rows) → scroll/centre → guard runs at
             the moment of dispatch (journey, train/class, coach, selected IDs, group, node identity, blockers) → click
             → read the site's own request state: selected → next seat;
               pending → cleared and still free / taken → seat_refused (first seat, nothing held: re-choose from the same
                 map, ≤ 2 per attempt, then retryable; later seat: the user's step);
               never pending and still free after 1.5 s (site class names only) → sent once more;
               otherwise after 20 s → stop as the user's step (ack_unknown: never retried; Seat Details known empty /
                 known with seats / unreadable, and a request still in flight, are reported)
           verify final selection → timing_prepare (+ expected seats) while waiting for Continue to enable
           verify again → beforeContinueClick → click Continue Purchase → timing_dispatch
  └─ finish(): run status, timing save, release lock
  └─ on failure: retryable + nothing selected + no blocker + within the time limit
       → wait (chosen 2–10 s, adaptive up to 15 s when the site was slow; limit 10–120 min in every mode) → navigate (fresh search, attempt + 1) → resume on the new page; otherwise finish(error)
  └─ tab hidden during Auto Retry, before any seat click (`check()` throws code `hidden`):
       → pause: release the lock, no click or search → tab visible → acquire again → fresh search at once
       (after a seat click, or without Auto Retry, a hidden tab still finishes the run with an error)
Checkout page (/booking/train/trip-info): timing_claim → handoff (single use, 120 s expiry) → reconciliation card
  (on the live site this is an in-page pushState route of the search document; sender.url keeps the search URL, so the
  claim carries the route and is accepted only from the document that dispatched Continue, with the tab on checkout)
```

Outcomes are kept separate on purpose: *seat acknowledged*, *selection verified*, *Continue dispatched* and
*checkout observed*. None of them means a ticket was issued.

## Safety gates (code-enforced)

- `blocker()` stops on login or password fields, OTP inputs, "I agree" terms, CAPTCHA or Turnstile frames,
  queue/verification text, notice or charge dialogs, and the booking error page.
- `isProtectedAction()` refuses to click any control whose text looks like pay, confirm, login, agree, OTP, CAPTCHA or verify.
  The one exception is opt-in and default off: with **সাইটের Disclaimer-এ I AGREE নিজে চাপুক** enabled by the user, the
  panel clicks the site's disclaimer button only (inside `app-disclaimer-modal` / `.disclaimer-bottom-sheet`), only when
  visible and not covered, at most 3 times per page. It never applies to any other agree, notice or charge dialog.
- Before each click, `elementFromPoint` checks that no site overlay covers the control. The panel itself is excluded from this check. If the control is covered (for example by the site's fixed header, `header.new-header`, z-index 999, or by a train card that is still opening), it is re-centred and checked again every 100 ms for up to 1.5 s; a control still covered then (a modal or notice) stops the run, and the message names the covering element.
- A train card counts as open only if a class label is not clipped away by an overflow-hidden ancestor (`clipped()`): the official card body is `div.trip-collapsible` with height 0 until the site or a title click opens it.
- Every click's guard runs immediately before `element.click()`, after any scroll, re-centring or wait; a step counts as
  clicked only when the click was really dispatched.
- After a coach switch, a map is trusted only when every seat node was replaced or every seat ID is new.
- The whole intended group (pair and the two-neighbouring-rows rule) is re-validated on every seat click and before Continue.
- Automatic Continue waits for the background to confirm `timing_prepare`; an expired Auto Retry limit stops before a new
  attempt, search or first seat click.
- An unknown seat state is never treated as available; green "In Progress" seats count as blocked.
- Once a seat click starts, the target count is frozen. A conflict stops the run: no automatic deselect, retry or smaller purchase.
  The one exception (v0.9.0): the site itself finished the first seat's request without giving it (its `request_pending`
  mark appeared and cleared) and nothing is selected anywhere; then the same open map is read again and a group chosen
  from it (≤ 2 per attempt), and after that the attempt is a retryable miss.
- No seat click while the site has a seat request in flight or every BOOK NOW is disabled (its verification token is
  being renewed); the wait is bounded (10 s) and clicks nothing.
- A click is sent a second time only when the button uses the site's own class names, never showed `request_pending`,
  and is still plainly free 1.5 s later (the site did not take it). Once.
- The side panel never touches the site: it can only press the in-page panel's own controls through an allow-listed,
  sender-checked port (v1.0), so every gate above applies unchanged.

## Storage keys

| Area | Key | Content |
|---|---|---|
| `local` | `rarRailAuto2:<hostname>` | Panel preferences (train or `timeSlot`, counts 1–4, `minRule`, coach, XTR opt-in, journey, `autoRetry`, `retryEvery`, `retryLimit`, `sound`, `strictRows` (v0.9.1; the older `closeRows` is ignored), `flexSeats` (v0.9.2), `watch` (v0.9.0, ignored since v0.9.2), `backups` (≤ 2 `{trainId, className}`), `coachFirst`, `coachSkip`, `watch` (Live Watch seconds: 0, 15, 30 or 60)) |
| `local` | `rarRailAgree` | `{on, at}`: the disclaimer opt-in, shared by both official hosts |
| `session` | `railRunLock` | `{tabId, token, until, navigation?}`; `navigation.plan.retry` carries `{attempt, startedAt, every, limit}` |
| `session` | `railRunStatus:<tabId>` | Last terminal run status for that tab (survives same-tab reload) |
| `session` | `railTimingTab:<tabId>` | Timing segments, pending Continue intent, expected seats, handoff state |
| `session` | `railSidePanel:<tabId>` | v1.0: a side panel is connected for that tab |
| `local` | `rarPanelUi` | v1.0: side panel theme and mode (`side` / `floating`) |

v1.0 preference changes (`seatPolicy`, `policyReview`, `retryLimit` 10–120, removed keys): [05_Schema.md](05_Schema.md).

Closing a tab removes its lock (if it owns it), its status and its timing record.

## Messages (content script → background)

`acquire`, `heartbeat`, `release`, `navigate`, `claim_navigation`, `run_status_get|save|clear`,
`timing_save`, `timing_prepare`, `timing_dispatch`, `timing_claim`, `timing_cancel`, `timing_export`, `commands_get`.
Background → content script: `toggle` (toolbar icon) and `command` (keyboard shortcut).
Every message is accepted only from the two allowed HTTPS hosts and only with a real `sender.tab.id`.

## Known design limitations

See [KNOWN_ISSUES.md](KNOWN_ISSUES.md). v0.6.0 fixes the v0.5.2 issues M4, H1, L1 and L2; v0.6.1 fixes the live-site
issues N1–N7; v0.7.0 fixes N8 and I1; v0.7.1 fixes N9; v0.7.2 fixes N10; v0.7.3 fixes N11; v0.8.0 fixes the final-audit findings F01–F14; v0.8.1 re-finds a redrawn Book Now; v0.8.2 fixes the release-audit findings F01–F08 (an unconfirmed seat click is never retried; redraw recovery covers the real driver; layout-only map stability); v0.9.0 follows the site's own seat-request lifecycle and verification token and adds Live Watch (built from the site's public code; not yet observed live). The coach order and stability windows still need live-site timing data from real seat-map runs.
