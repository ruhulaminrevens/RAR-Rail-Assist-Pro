# Known issues

## v1.0.0-beta.1 (pre-release): to validate before v1.0 final

- **Edge:** the side panel uses `chrome.sidePanel`, which Edge implements, but no Edge was available here. If the
  toolbar icon does nothing on Edge, use Floating mode or v0.9.4 and report it.
- **Real side-panel container:** QA opened the panel page in its own window. Opening and closing it from the toolbar or
  `Alt+Shift+H`, and the browser's own width/side settings, need the owner's check. `close()` exists only from Chrome 141;
  older Chrome closes it with the panel's own ✕.
- **Narrower page:** with the panel open, the railway page is narrower. Seat choice is scale-invariant (tested), but how the
  live site lays out its train cards at that width is not yet observed.
- **Sound:** with the side panel in charge, the tone plays in the panel (after a click there). A run started only by
  shortcut may be silent until the panel was clicked once.
- **Firefox:** no side panel (desktop or Android); the classic panel keeps every v1.0 rule (policy, limits).

Sources: the independent audit of v0.5.2 (13 October 2026, report V2; summary and full PDF in [audit/](audit/README.md)),
and the live-site runs of v0.6.0, v0.6.1 and v0.7.0 (13 October 2026). None of these ever caused a wrong seat click or
touched payment.

## v0.9.0: built from the site's own code, still to observe live

v0.9.0 follows the site's seat-request lifecycle and verification token as read from its public JavaScript
(14 October 2026). Mock runs confirm the logic; the live site has not been run with 0.9.0 yet. To observe:

- **Verification-token mode.** Whether the site has it on, and how long the token takes after a BOOK NOW. While every
  BOOK NOW is disabled, 0.9.0 waits (up to 10 s) before a seat click. If the site ever disables every BOOK NOW for
  another reason, the first seat would wait the full 10 s and the attempt would be retried with no click.
- **Live Watch value.** How often an open map shows released seats (socket updates) within the window. Seats that come
  back without a socket event (for example an expired hold, if the site does not announce it) appear only after a fresh
  Search, so a long window delays them; 15 s or Off is the choice when that matters more.
- **Refusals.** Which reasons the site gives for a refused seat (inline message or dialog). A dialog stops the run as
  before (the user's step).
- **One tab.** The site's own code has a multiple-tab error (`MULTIPLE_TAB_RUNNING`). Keep the railway site in one tab.

## Release audit of v0.8.1 (14 October 2026), fixed in v0.8.2

Source: "RAR Rail Assist Pro v0.8.1 — Final Release Readiness Audit" (commit e6878fe; 10 offline probes). No wrong live
click, duplicate hold or account problem was observed; these are code paths the probes exposed.

| ID | Severity | Problem in v0.8.1 | v0.8.2 |
|---|---|---|---|
| F01 | High | After the first seat click was sent, an unconfirmed seat with an empty or unreadable page was retried with a fresh Search (`no_ack`). | **Fixed.** Never retried; stops as the user's step and reports known-empty / known / unreadable Seat Details. |
| F02 | High | Book Now detached before the panel driver's first check gave a generic terminal error; Auto Retry did not run. | **Fixed.** Coded `redraw` at every driver check; Book Now, title and seats are found again; endless redraw is a no-click retry. |
| F03 | Medium | Stability ignored seat sizes, waited the full window on availability-only changes, and selected after an unsettled layout. | **Fixed.** Layout (ids, x/y/w/h) separate from availability; unsettled layout is a no-click retry. |
| F04 | Medium | A card rejection's counts and reason were not in the export; retry reasons were cut to one sentence. | **Fixed.** `class_rejected`, `run_error`; full reason on the panel; context on the mini bar. |
| F05 | Medium | Continuous page changes postponed the panel refresh indefinitely. | **Fixed.** Bounded: one scan per 250 ms at most, never postponed. |
| F06 | Low | 8 attempts + handoff kept 9 segments with `truncated: 0`. | **Fixed.** Cap after the handoff too; limit stated in the export. |
| F07 | Medium | The full-source archive lacked SECURITY.md, the guides and release notes; README links broke. | **Fixed.** Packaged; `npm run check` verifies relative links. |
| F08 | Low | Docs disagreed with the retry rule, live status, update steps and clock scope. | **Fixed.** Aligned. |

### Still to observe live (v0.8.2)
- The user's step after an unconfirmed seat click: how often the live site confirms late, and what it shows then.
- Departure-time Auto and one seat with real clicks.

## Final upgrade audit of v0.7.3 (14 October 2026), fixed in v0.8.0

Source: "RAR Rail Assist Pro v0.7.3 Final Upgrade Audit" (code review of commit fe77521). None of these was seen to
cause a wrong click on the live site; each is a gap that a regression test now covers.

| ID | Problem in v0.7.3 | v0.8.0 |
|---|---|---|
| F01 | A click's check could run before a scroll, re-centre or wait, and the click itself came later. | **Fixed.** The guard runs immediately before `element.click()`; "clicked" is recorded only at real dispatch. |
| F02 | After a coach switch, a changed map could be accepted from colour or position changes of the old map. | **Fixed.** Every seat node replaced or every seat ID new, else no click. |
| F03 | Stop pressed during start-up or across a storage/navigation step could lose to the run; a second Run could race the status clear. | **Fixed.** Ownership is reserved at start and re-checked after each asynchronous step. |
| F04 | The close-rows rule was checked when the group was chosen, not for the whole group during selection. | **Fixed.** Whole-group validation on every seat click and before Continue. |
| F05 | A stale ticket count on the card could reject a train whose open map showed enough seats. | **Fixed.** A fresh open map of the same train and class wins. |
| F06 | An expired Auto Retry limit could still start one more attempt. | **Fixed.** Checked before a new attempt, search and first seat click. |
| F07 | Continue could be sent without the background confirming the handoff preparation. | **Fixed.** Continue waits for the confirmation. |
| F08 | A failed attempt's timing could be lost on navigation; the 8-attempt history dropped older ones silently. | **Fixed.** Saved before navigation; the export states how many were dropped. |
| F09 | A site-clock request had no timeout. | **Fixed.** 2 s per reading; a normal Run sends none. |
| F10 | Contradictory clock readings reported a narrow (±0.5 s) uncertainty. | **Fixed.** Uncertainty covers the disagreement; the site clock is used only from ≥ 3 consistent readings within ±1 s. |
| F11 | The disclaimer opt-in could act in a hidden tab, and Reset kept the shared consent. | **Fixed.** Never in a hidden tab; Reset revokes it. |
| F12 | The checkout comparison checked seats only, not the train, class and journey. | **Fixed.** All are saved and compared when readable. |
| F13 | The nearest-eight shortlist could drop a valid group on an irregular-width map. | **Fixed.** Preferred-row shortlist plus every disjoint pair; the audit's KA map now gives a valid group. |
| F14 | A document that started on the home page and reached checkout by in-page routes lost its checkout record. | **Fixed.** Accepted for the dispatching document by `documentId`. |

The audit also asked for: one-seat booking, departure-time Auto when no train is chosen, XTR under "আরও options", a
visible Retry ON/OFF, soft row comfort, less seat-ranking CPU, the compact glass panel, removal of unreachable code, a
corrected timing claim and consistent branding. All are in v0.8.0 (see CHANGELOG).

### Still to observe live (v0.8.0)
- Departure-time Auto and one seat with a real seat click. The departure reader was checked read-only on a live search
  (8 trains, all read and grouped correctly); the full flow is verified on the multi-train mock.
- Row comfort changes which group wins when groups are otherwise equal. Example from the live GHA map (free 1, 2, 3 in
  the front row and 21, 22, 23 in row 5): three seats now usually go to GHA-21, 22, 23 instead of GHA-1, 2, 3.

## Found on the live site, fixed in v0.7.3

| ID | Severity | Problem in v0.7.2 (and earlier) | v0.7.3 |
|---|---|---|---|
| N11 | Low | Continue Purchase on the live site is an in-page route change (pushState) to `/booking/train/trip-info`, not a new page. The background checked `sender.url`, which keeps the first URL of the document, so the checkout claim was refused: no handoff record, no success alert, no checkout timing line. Seat selection and Continue were not affected. | **Fixed.** The claim carries the route; it is accepted only from the document that sent Continue, with the tab on the checkout route. |

### Still to observe live
- The checkout card's seat comparison on the live site. On the OTP **Verification** step the card said "Journey Details থেকে seat এখনো পড়া যায়নি"; the seat list may appear only after OTP.

## Found on the live site, fixed in v0.7.2

| ID | Severity | Problem in v0.7.1 (and earlier) | v0.7.2 |
|---|---|---|---|
| N10 | High | The site renders each train card body shut (`div.trip-collapsible`: height 0, overflow hidden) and opens it later itself or on a title click. Its class boxes and Book Now already exist, so the adapter counted a shut card as open, and Book Now was clicked while it could not be seen: the run stopped with "অন্য site element দিয়ে ঢাকা". Confirmed with the user's timing export (results after 6.7 s, `expanded: true`, stop 16 ms after `class_checked`). Every live run with tickets could hit it. No seat was selected. | **Fixed.** A clipped class label counts as not visible, so the engine opens the card first; a covered control is re-checked for up to 1.5 s (the opening animation takes 0.2 s). Mock copying the site's behaviour: v0.7.1 stopped, v0.7.2 reached checkout. |

## Found on the live site, fixed in v0.7.1

| ID | Severity | Problem in v0.7.0 (and earlier) | v0.7.1 |
|---|---|---|---|
| N9 | High | The official site has a fixed header (`header.new-header`, z-index 999, 86 px). A control under it was inside the viewport, so it was not scrolled, and the click check found the header on top: the run stopped with "Railway control-টি অন্য site element দিয়ে ঢাকা বা inactive". It could happen on every run whose BOOK NOW, train title or seat sat under the header. Never seen earlier because no earlier live run had tickets on the card. No seat was selected. | **Fixed.** A covered control is centred once and tested again; a modal or backdrop still stops. Chromium mock with the same header: v0.7.0 stopped, v0.7.1 reached checkout (2.7 s). |

## Found on the live site, fixed in v0.7.0

| ID | Severity | Problem in v0.6.1 | v0.7.0 |
|---|---|---|---|
| N8 | Low | The Arm checklist said "Login নিশ্চিত করা যায়নি" while the user was logged in. The site shows the account as a header menu (`li.user-dropdown-railway`), not a visible "Logout" link. Information only; it never blocked Arm. | **Fixed.** The header account menu counts as logged in; regression test. |

While testing v0.7.0 before release, Chromium 141 left the planned panel shortcut Alt+Shift+P unassigned (it clashes with
a browser shortcut). It was changed to Alt+Shift+H before release, and the panel's help now shows the keys Chrome
actually assigned, so a clash on another browser version is visible to the user.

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

## v0.5.2 audit items — status in v0.6.0 / v0.6.1 / v0.7.0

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
| I1 | Info | **Fixed (0.7.0)** | Unused observer fields are dropped from the export (schema `rar-timing/0.3`); `summary.observer` says why; test |

## Still open

### Live-site validation

v0.6.1 was checked on the live site without selecting a real seat: the disclaimer opt-in, the no-ticket refresh loop,
the hidden-tab pause, Stop and Esc, and the train list (including 10002). v0.7.0 added the backup lists and the site-clock
reading on the live site. The user's first live runs with tickets found N9 (fixed in v0.7.1) and N10 (fixed in v0.7.2), and the live seat map
was read without clicking: its structure matches the adapter. With v0.7.2 the user's own runs then completed live:
4 seats selected in one coach and Continue Purchase pressed, reaching the site's OTP Verification step (see
VALIDATION.md, v0.7.3). Ticket issue and payment remain the user's. Real seat selection, Continue and checkout on
the live site were deliberately not run, because they hold real seats; they are verified on the mock. Two behaviours
still need live data from real seat-map runs before further tuning:

- **Coach order.** Coaches advertising more free seats are now checked first. This saves switches when the counts are
  right. When the counts are stale, it can cost one extra coach switch: on the stale-count mock, end-to-end time went from
  1756 to 2116 ms.
- **Stability window.** After a coach switch the map counts as stable once it is unchanged for 80 ms (was a fixed
  150 ms). A suspicious map must stay unchanged for 240 ms in total (was 2 × 160 ms after the 150 ms check). If the live
  site redraws a map in several steps more than 80 ms apart, a still-changing map is caught by the settle check. If it is
  not, the per-seat checks before every click still re-read the map.

The panel now shows each run's time split (train and class, seat map, coach check, seat selection). Please note those
lines, or save **Timing** and **Diagnostics**, after a few real runs. They show the coach order used, every wait with its
wake source, and where the site renders the map.

### Site clock for Arm

The site's `Date` header has one-second resolution. The estimate narrows the offset by combining 6 readings; on the live
site it was ±0.3 s. Since v0.8.0 Arm fires when the earliest possible site time has reached the release, so it never
starts the Search inside the uncertainty before the release second (an early Search shows 0 tickets and costs a whole
retry pause). This is measured from the site's HTTP `Date` header; it is not a guarantee about the booking server's own
release clock. On the mock, with the site 7 s ahead of or 4 s behind the PC, Arm fired 160 ms and 76 ms after the site's
release second (v0.7.3's midpoint rule: 29 ms early in the second case). If the readings fail or disagree, the checklist
says so and Arm uses the PC clock.

### Backups and Auto Retry

Backups are checked on the same results page, so they add no searches. A backup whose class shows tickets opens that
class's seat map inside the same attempt, which adds the map and coach time to that attempt. On the mock, a first choice
with 0 tickets followed by a backup with seats reached checkout in 1.5 s. Live timing with backups is not measured.

### Auto Retry and site limits

Every retry loads a normal search page, and the minimum gap between attempts is 2 s. On the live site one cycle took
about 4.7 s with a 3 s gap (page and result load plus the gap). Departure-time Auto keeps searching until Stop. The site may rate-limit frequent searches. The extension stops on "too many requests", queue and verification pages, and it never retries after a seat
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
