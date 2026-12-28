# Version history

## 0.12.0 — Run and Stop from the RAR Rail app · 29 December 2026

### Added
- **Linked windows:** a one-time link from the app connects this browser profile as "family ID n". The panel shows whose app it is and links only after **যুক্ত করুন**. Afterwards one Run in the app starts every linked window, and Stop ends them.
- **Status in the app:** phase, message and held seats of each window. No account name, password, OTP or passenger detail is sent.
- **Windows side by side:** a Run of several IDs places the windows in halves (2) or quarters (3–4) of the screen, because a covered window stops.
- **Run set beforehand:** the window waits, also behind other windows, and arms itself 150 s before the tickets open.

### Changed
- The extension now makes one more kind of network request, only in linked windows and only to `https://rail.freebangla.com`. No new permission. See SECURITY.md.

### Unchanged
- A link still never starts a Run by itself. Login, OTP, CAPTCHA, disclaimer, passenger details and payment stay with the user.

## 0.11.0 — Several family IDs at the same moment; nobody left alone · 28 December 2026

### Added
- **Own rows for each family ID:** a link from the RAR Rail app can say "ID 2 of 4". IDs that search the same coach at the same moment then try their own band of rows first and the whole coach afterwards, so they do not all want the same best seats. The IDs do not talk to each other: each runs in its own Chrome profile, signed in by its own member.
- **"Nobody alone" option** (off by default, or set by the app link): when a smaller group is allowed, a number that leaves exactly one person without a seat is skipped, so 4 becomes 2 and never 3. The remaining seats are a new Run by the user.

### Changed: which seats are taken first (the user's order of 28 December 2026)
- Together first: one coach, then as many adjacent seats as possible. 2 seats are a pair, 3 a block of three, 4 two pairs or a block of three plus one.
- The front row, the last row and the two facing rows in the middle come last, also before the "natural" shape: two adjacent seats of a three-seat block in an ordinary row beat a pair in a facing row. They are still taken when nothing else fits.
- Among equal groups the middle of each half of the coach comes first (before: the top-most row).
- Cabin coaches (AC_S, AC_B, recognised by three or more wide gaps in the map): all seats in one cabin first, then the cabin with the fewest other passengers. When a group needs two cabins, up to two more coaches are checked first. One adjacent pair is still required.

### Unchanged
- One run is still one coach, the full count comes first, and at most 4 seats per ID. Login, OTP, CAPTCHA, passenger details and payment stay with the user.

### Validation
- 374 tests, including the coaches of the user's screenshots.
- Not yet run on the live site, with one ID or with several.

## 0.10.0 — RAR Rail app hand-over; replacement for a lost seat · 28 December 2026

### Added
- **Settings from the RAR Rail app:** the app opens the official search page with the preferences in the address fragment (`#rar=…`). The panel validates and fills them. A link works once, for at most 24 hours. It never starts Run or Arm and never turns on the I AGREE option.
- **Results to the app:** a button on the checkout card opens the app with the held seats, and one in the panel opens it with the online seat counts. Both open only when pressed, and carry no login, passenger or payment data.
- **Replacement seat:** when a seat is lost to someone else after others are already held, the best remaining seat in the same coach completes the group (at most 4 replacements). Held seats are never released. A click the site ignored, or a message naming a limit, still stops the run.

### Unchanged
- Permissions (`storage` only). Login, OTP, CAPTCHA, passenger details and payment stay with the user.

### Validation
- 358 tests.
- Mock portal in Chromium with simulated delays and competing buyers, 96 runs: the full group was held in 86 (77 before this change). No wrong seat.
- Not yet run on the live site.

## 0.9.4 — Auto Retry on Firefox for Android: default official search route · 15 October 2026

The user's first phone run (Firefox for Android, 0.9.3) stopped after attempt 1 with "Open one normal official train search first so its route can be recognised". The results page had been reached without the route in the address bar, so no search template was learned and Auto Retry could not build its fresh-search URL.

### Fixed
- `safeSearchURL` uses the official default route when no template was observed. The route is `/booking/train/search` with `fromcity`, `tocity`, `doj` and `class`, the date written as on the site (25-Oct-2026), on the same approved origin only. A template with any other route is still refused.
- A route seen later in the address bar is remembered even when the journey itself did not change.
- The Arm checklist accepts a known journey without an observed route.

### Validation
- 345 tests; the route test now covers the default.
- Not yet re-run on the phone.

## 0.9.3 — Firefox for Android build; quicker extra coach look; OTP-step checkout card · 15 October 2026

Source: the user's first successful 0.9.2 live run (Timing 12): 816 AC_S × 3 on train.shohoz.com, Run to Continue in 3.9 s.
- Train list: 1.59 s. Map: 0.40 s. Coach checks: 0.41 s, four switches after a far-rows group. Token wait: 0.61 s. Three seats: 0.69 s. Continue → checkout: 0.25 s.
- Extension compute: about 0.14 s.

### Added
- **Firefox (desktop and Android) package:** `scripts/package_firefox.py` builds `RAR-Rail-Assist-Pro-v<version>-firefox.zip` from the same code, and the release workflow publishes it.
  - Manifest: MV3 event-page background, add-on id `rar-rail-assist-pro@nabiad.com`, Firefox 128+, no shortcuts.
  - The content script and worker use the `browser` namespace when present.
  - The worker accepts a per-document id from the content script where Firefox gives no `documentId`.
  - `action` and `commands` are optional, and download links are attached to the page for Firefox.
  - Phone screens (≤ 600 px): the panel is a bottom bar that opens on tap, with larger touch targets.
  - Guide: `docs/FIREFOX_ANDROID.bn.md`, covering unlisted signing on addons.mozilla.org and install from file in Firefox for Android.

### Changed
- After a far-rows group, the optional look at up to 2 more coaches skips coaches whose dropdown advertises fewer seats than requested. The skip is marked `coach_skipped`. Elsewhere advertised counts still never exclude a coach.
- Checkout card: the OTP step is recognised (`otpStep`) and named. A comma-separated seat list ("Seat(s): GHA-8, GHA-7, GHA-24") is read on the next page.

### Validation
- 345 tests: 4 new in `tests/v093.test.cjs`, including the Firefox manifest.
- `web-ext lint`: 0 errors, 1 warning (the panel's static innerHTML template).
- Chromium at 412 px: the bottom bar works and the mock run reached checkout.
- Not run in Firefox on a phone yet.

## 0.9.2 — Flexible seats option; Live Watch removed from the panel · 15 October 2026

Requested by the user, 15 Oct 2026, with SCHA 2+2 and AC_S GHA three-seat-row screenshots. The first and last columns are confirmed to mean the coach's front and back rows. 2–3 seats must keep an adjacent pair.

### Added
- **Option "সিট পাওয়ার সম্ভাবনা বাড়ান (flexible)" (`flexSeats`, default off).** All previous rules stay. With the option on:
  - The front and back rows (the rowPreference end rows, including a sparse last row and the row before it) are never used for one seat.
  - For 2–4 seats, a front or back row seat is used only as part of an adjacent pair inside the group.
  - Four seats with no adjacent-pair group anywhere in the coach: the best four separate seats of that coach (`spread`).
    - They are never in the front or back row.
    - Two-seat-block and window/aisle seats come before middle seats, and the most compact set wins.
    - Strict rows still limits the spread.
    - A spread group ranks below any pair group across coaches.

### Removed
- **Live Watch** ("খোলা map-এ নজর") is removed from the panel; the user found it cost time without benefit. No watch window is sent, and a map without an acceptable group goes straight to a fresh Search. The engine capability stays dormant.

### Validation
- 341 automated tests: 8 new in `tests/v092-flex.test.cjs`. Three Live Watch panel tests were replaced by one test for the removal.
- Chromium mock: 3 seats 3.0 s, 4 seats 3.0 s, 1 seat 2.2 s.
- Not run on the live site.

## 0.9.1 — Seat choice by the coach's own blocks; pair first, the rest anywhere in the coach · 15 October 2026

Source: the user's screenshots of 15 Oct 2026 (UMA/GHA/GA 3+2, GHA 2+2 with zig-zag numbering, KHA three-seat rows) and two
reports: one seat went to UMA-27 (the middle of a three-seat block, next to an In Progress seat) while UMA-29/30 were free;
and 3 or 4 seats were not taken although the coach had an adjacent pair and single seats elsewhere.

### Changed
- **Seat blocks.** Core reads each row's blocks (seats between aisles) from all seats of the map. Within a coach the natural shape for the count comes first:
  - 1 seat: a seat of a two-seat block, then the edge of a wider block, the middle seat last;
  - 2 seats: a whole two-seat block;
  - 3 seats: a whole three-seat block;
  - 4 seats: two two-seat blocks in neighbouring rows, same columns (2 × 2; never across a wide row gap).
  - Otherwise the previous ranking applies: adjacent pairs, ordinary rows, compactness.
- **Rows: close first, then anywhere in the coach.**
  - 2–4 seats still need one adjacent pair. Close rows (same or neighbouring) are tried first, then the rest anywhere in the same coach.
  - The full count anywhere beats a smaller close group.
  - A full close group is taken in the first coach that has one.
  - A group that needed far rows is kept while at most 2 more coaches are checked for a close one.
  - The old hard limit is an opt-in, **শুধু একই বা পাশের সারি** (`strictRows`, default off). The old `closeRows` key (on for everyone by default) is not carried over.
- The timing mark `plan_ready` and the result carry `tier` and `relaxed`. The success message says when the rest of the group is in other rows.

### Validation
- 335 automated tests:
  - 14 new in `tests/v091-layouts.test.cjs`, built on the screenshot layouts.
  - 12 existing tests updated to the pair-side policy. One fixture seat changed so that tests about dispatch and guards keep their original seats.
- Chromium mock:
  - 3 seats: 3.1 s. 4 seats: 3.1 s. 1 seat: 2.1 s. Departure slot: 4.3 s.
  - Refused seat chosen again: 4.0 s. Live Watch hit: 9.9 s.
- Not run on the live site.

## 0.9.0 — The site's own seat-request lifecycle, verification-token gate, Live Watch · 14 October 2026

Source: a read-only study of the official site's public JavaScript (14 Oct 2026; no Search, BOOK NOW or seat click on the
live site) and the user's timing export (8).

### What the site does (evidence: its public code, not yet observed live)
- A seat click marks the seat `request_pending` at once and sends the reserve request with the site's current verification
  token. While a request is in flight (verification-token mode) the other free seats get `seat-disabled` and the site
  ignores every seat click.
- After each BOOK NOW the site fetches a fresh verification token; until it arrives every BOOK NOW is disabled. A seat
  request sent in that gap goes out without a token.
- A refused request clears `request_pending`; the seat stays free, or turns Booked when the answer says it is taken. The
  reason is shown inline in the map or as a dialog.
- An open seat map is updated live from the site's own socket events (reserved, released, in progress). The ticket
  counts on the train cards are not.
- The site has its own multiple-tab error (`MULTIPLE_TAB_RUNNING`): keep the railway site in one tab.

### New
- **Verification-token gate.** Before every seat click the engine waits until no seat request of the site is in flight
  and the token looks ready (any BOOK NOW on the page enabled), for up to 10 s, clicking nothing meanwhile. A timeout
  before the first seat is a no-click retry.
- **Seat request lifecycle.** After a click:
  - selected → the next seat;
  - pending, then cleared with the seat still free (refused) or now taken → `seat_refused`;
  - never pending and still plainly free after 1.5 s → the click was not taken and is sent once more. This applies only when the button uses the site's own class names;
  - anything else after 20 s → the user's step, as before, now saying when the request is still in flight.
- **A refused first seat with nothing held is chosen again from the same open map.**
  - Up to 2 re-choices per attempt, with no reload and no new BOOK NOW. After that it is a retryable miss (`seat_refused` with `safeAfterClick`).
  - A click the page ignored twice goes straight to a fresh Search.
  - A refusal whose site message names a limit or another tab or browser is never repeated or retried.
  - A refused later seat while earlier seats are held stops for the user (amber) and is never retried.
- **Live Watch** (panel: আরও options → খোলা map-এ নজর).
  - Choices: Off / 15 / 30 / 60 s. Default 30 s.
  - When it runs: the only seat map this attempt opened has no acceptable group. That map is watched in place.
  - Passes: on map changes, at most every 0.4 s and at least every 0.8 s. Read-only: only the coach dropdown is used, and nothing is sent to the site.
  - A hit goes straight to selection. When the window ends, the attempt ends as before and Auto Retry searches again.
  - Not used when no map was reached (the card shows no online ticket) or when two or more maps were reached: a fresh Search covers those.
  - Panel phase: **নজর রাখছি**, with seconds left and passes.
  - Timing marks: `watch_started`, `watch_pass` (sampled), `watch_hit`, `watch_ended`. Passes add no per-pass marks, so the export stays small.
- Adapter additions:
  - Per-seat `pending`, `siteDisabled`, `inProgress` and `marked`, plus `counts.pending`.
  - `tokenReady()`.
  - `siteMessage()`: the map's inline error, up to 180 characters.
- Timing additions:
  - Marks `seat_gate`, `seat_gate_timeout`, `seat_refused`, `seat_click_ignored` and `replan`.
  - The panel's time line includes the watch time.

### Timing (8) (user's export, 0.8.2, Dhaka → Cox's Bazar, 816 SNIGDHA, 2 seats)
- 8 attempts, all ended at the train card: SNIGDHA showed 0 online tickets (`class_rejected`, `no_online_ticket`).
- The site's train list took 0.0–10.4 s per attempt. Extension evaluation was 24 ms in total. Each gap was the 3 s pause plus about 0.25 s of reload.
- No map was opened, so Live Watch would not change this case; only a fresh Search shows new card counts.

### Validation
- 321 automated tests. 24 are new (`tests/v090.test.cjs`): 20 fail on 0.8.2, and 4 retained-behaviour cases pass on both.
- Real Chromium, fictional mock using the site's class names:
  - Token arriving 2.5 s after BOOK NOW: seat clicks waited, checkout in 5.4 s. 0.8.2 on the same mock clicked without the token, was refused and stopped as the user's step after 20 s.
  - First seat refused once: chosen again within 18 ms, checkout in 4.0 s.
  - Seat released live while watching: selected 0.7–1.3 s later (two runs; the mock takes 0.25 s per coach switch), checkout in 9.2–9.9 s, 1 search load.
  - 15 s watch with no release: fresh Search about every 19.4 s; Stop works during the watch.
  - A click the page never takes: sent twice, then a fresh Search.
- Regressions on the original mock:
  - 771 × 3: 2.9 s.
  - 3 s seat confirmation: 11.4 s.
  - Book Now redrawn every 0.7 s: 2.7 s.
  - Busy departure slot: 4.3 s.
  - Unanswered seat click: the user's step, 1 search load.
- Not run on the live site.

## 0.8.2 — Final release hardening (v0.8.1 release audit F01–F08) · 14 October 2026

Source: "RAR Rail Assist Pro v0.8.1 — Final Release Readiness Audit" (14 Oct 2026, commit e6878fe): 2 High, 4 Medium, 2 Low.

### Fixed
- **F01 (High) · a sent seat click that was never confirmed is never retried.** 0.8.1 retried (fresh Search) when the first seat was not confirmed within 20 s and the page showed nothing selected, including when the map or the Seat Details table could not be read. An empty or unreadable page is not proof that the request failed; the site can still give the seat. Now any unconfirmed seat click stops with no further click and no new Search, as **আপনার ধাপ** (amber), and says what the page showed: Seat Details known empty, known with seats, or unreadable, and whether the seat now shows Booked/In Progress. Before any seat click, retries are unchanged. New adapter reader `selectionEvidence()` separates "known" from "unknown"; a missing table is never "nothing selected".
- **F02 (High) · Book Now redraw through the real panel driver.** The driver rejected a Book Now detached before its first check with a generic, non-retryable error ("The website control is not ready."), so the run stopped. Detached or disabled controls at any driver check, including during the uncover wait, are now coded `redraw`. Book Now, the train title and seat buttons are found again (up to 4 times) before anything is dispatched for them; a control that keeps changing ends the attempt as a no-click retry. A connected control that is covered is still never clicked through.
- **F03 (Medium) · map stability.** The stability check compared positions but not sizes, waited out the full window when only availability changed, and then selected from a map whose layout never settled. Layout (coach, seat identities, relative x/y/w/h) and availability are now separate: availability changes no longer restart the clock; layout or size changes, and seats still without a readable state, do. A layout that does not settle in time is a no-click, retryable failure. Timing records `layout_stable` / `layout_unstable` with layout and availability change counts.
- **F04 (Medium) · evidence.** A card rejection is recorded as `class_rejected` (train, class, stage, reason, online/total, Book Now present/ready, requested, minimum) before any reload; every ended attempt records `run_error` (code, retryable, seat dispatched, Continue dispatched, message up to 600 characters). During Auto Retry the expanded panel keeps the whole reason (every train or choice); the collapsed bar shows the attempt, countdown, train or slot, class and seat count.
- **F05 (Medium) · panel refresh.** Page changes restarted a 250 ms timer each time, so a page that kept changing could keep the panel from refreshing (new trains did not appear). Refresh is now bounded: at most one scan per 250 ms, never postponed; text changes are observed too.
- **F06 (Low) · timing history.** The checkout handoff was appended after the 8-segment cap, giving 9 segments with `truncated: 0`. The cap now runs after the handoff too (the handoff is kept as the newest), and the export states its limit and whether the handoff is included.
- **F07 (Medium) · source package.** The full-source archive now contains SECURITY.md, the install, user, architecture, known-issues and releasing guides, the audit summary and all release notes, and is named `RAR-Rail-Assist-Pro-v<version>-source.zip`. `npm run check` verifies that every relative link in packaged Markdown and HTML points at a packaged file (41 links).
- **F08 (Low) · documentation.** Retry rules, live-validation status, update instructions (same-Pro update vs. Original → Pro), START_HERE (1 seat, departure-time Auto) and the clock wording now match the code. The site-clock estimate comes from the site's HTTP `Date` header; it is not a guarantee about the booking server's own release clock.

### Validation
- 297 automated tests; the 16 new release-audit regressions in `tests/audit-v081.test.cjs` include real-panel-driver cases (Book Now redraw before the driver, during the uncover wait, endless redraw; unconfirmed seat with Auto Retry ON and a late confirmation). 14 of them fail on 0.8.1; 2 retained-behaviour cases pass on both.
- Real Chromium, fictional mock: a seat click the site never answers stops as the user's step with 1 search load (0.8.1: a reload after 20 s, 2 loads); a 4 s seat confirmation still completes (10.5 s to checkout); class boxes redrawn every 40–60 ms still complete (2.7 s; 6.5 s after an empty search, fixed header, shut cards); busy departure-slot map 4.4 s.
- Not run on the live site yet.

## 0.8.1 — Fixes from the first crowded live runs · 14 October 2026

Found on the user's live runs (Dhaka → Cox's Bazar, 24 Oct, PARJOTAK EXPRESS (816), AC_S, 70+ users on the page).

### Fixed
- **Book Now redrawn before the click stopped the run.** The site redraws its train cards while its live counters update. v0.8.0's dispatch guard (F01) saw the replaced button and threw a plain error, which ended Auto Retry although no seat had been clicked. Book Now is now found again and clicked, up to 4 times; a card that keeps changing ends the attempt as retryable (`not_ready`). A control that disappears or is disabled at dispatch is coded `redraw`, retryable only before any seat click.
- **A first seat the site never confirmed stopped the run with nothing selected.** On the crowded site a seat confirmation can take many seconds; the wait was 8 s. It is now 20 s. When the first seat is still not confirmed and no seat is selected anywhere on the site, the attempt is retryable (`no_ack`): nothing is held. After any seat has been selected, a missing confirmation still stops without retry or deselect, as before.
- The "did not become ready" message now says how long the site was given.

### Validation
- 281 automated tests; the 3 new ones fail on 0.8.0. Chromium mock: specific train 2680 ms; two empty searches then seats 9453 ms (late-opening cards, fixed header).
- Not yet run on the live site.

## 0.8.0 — Final upgrade: audit fixes, one seat, departure-time Auto, cleaner panel · 14 October 2026

This release closes the 14 findings of the "RAR Rail Assist Pro v0.7.3 Final Upgrade Audit" (14 Oct 2026). It also carries over the reviewed work of the original repository's v0.6.0–v0.6.3, which started from this Pro source. Pro policies stay: the full seat count is the default, and specific-train Auto Retry is on unless the user turned it off.

### Audit findings fixed
- **F01 · actual-dispatch guard.** Every click's check now runs immediately before `element.click()`, after any scroll, re-centring or wait. It re-checks the journey, train and class, coach, already-selected seat IDs, the whole group's geometry, the node's identity and site blockers. A seat counts as clicked only when the click was really dispatched.
- **F02 · coach map generation proof.** After a coach switch, a map is used only when every seat node was replaced or every seat ID is new. A change in the old map's colours or positions alone never allows a click.
- **F03 · Stop and ownership race.** Stop invalidates the run at start-up and after each storage or navigation step. A second Run cannot race the first one's status clear.
- **F04 · whole-group rows.** The "all within two neighbouring rows" rule is checked for the whole intended group on every seat click and before Continue, not only when the group was chosen.
- **F05 · fresh map first.** An open seat map of the same train and class wins over a stale ticket count on the train card.
- **F06 · retry deadline.** An expired Auto Retry limit stops before a new attempt, a new search or a first seat click.
- **F07 · checked handoff.** Automatic Continue waits for the background to confirm that the handoff was prepared.
- **F08 · retry history.** A failed attempt is saved before the next search starts. The timing history keeps 8 attempts and states how many older ones were dropped.
- **F09 · clock request timeout.** Each site-clock reading is aborted after 2 s. A normal Run sends no clock request at all.
- **F10 · clock consistency.** Readings that contradict each other report an uncertainty that covers the disagreement. Arm uses the site clock only when at least 3 readings agree within ±1 s; otherwise the checklist says the PC clock is used.
- **F11 · disclaimer opt-in.** It never clicks in a hidden tab. **পছন্দ Reset** also revokes the shared disclaimer consent.
- **F12 · checkout context.** The expected train, class and journey are saved with the seats and compared with what the checkout page shows.
- **F13 · nearest-eight cutoff.** Seat ranking keeps preferred-row seats and checks every disjoint available pair for four seats. The audit's irregular-width map (KA-1/KA-2 with KA-12) now gives a valid three-seat group; it gave none on v0.7.3.
- **F14 · home → search → checkout in one page.** The checkout record is accepted for the document that pressed Continue even when that document started on the home page and moved by in-page routes.

### Added
- **One seat.** Choose 1 for exactly one seat: ordinary rows first, end or wide-gap rows only when nothing else is free. No pair rule and no fallback for one seat.
- **Departure-time Auto.** With no train chosen, the panel offers four slots (12am–6am, 6am–12pm, 12pm–6pm, 6pm–12am). The time used is the departure from the user's own From station on the journey date, read from the card's boarding column; arrival times and "Departs from origin" notices are ignored, and a card whose time is unclear is skipped. All trains in the slot are compared (full count first, then adjacency, row comfort and compactness, then the earlier departure). The winner's map is opened and read again before any seat is clicked. Auto Retry is always on in this mode and runs until Stop.
- **Row comfort.** Among equally good groups, seats in the first or last row and next to an unusually wide gap are avoided. This is a soft preference: the count, the pair and the close-rows rule still come first.

### Changed
- **Arm never starts early.** Arm now fires when the earliest possible site time has reached the release, so it can no longer start the Search inside the clock's uncertainty before the release second. In Chromium with the site clock 4 s behind the PC, v0.7.3's rule started the search 29 ms early; v0.8.0 started 76 ms after the release. The cost is at most the uncertainty the checklist shows.
- **Panel.** Same light glass style, reorganised for laptop screens: the status line with its signal lamp stays at the top while the panel scrolls; the seat count is one tap (1 · 2 · 3 · 4); the run summary no longer repeats the route; the minimum-seat choice appears only for 3–4 seats; the page note appears only when the page differs from the panel. On short screens (≤ 760 px high) spacing tightens so the main choices fit at 1366 × 768. XTR, Backup and coach priority are under **আরও options**, which shows Retry ON/OFF. The dark colour scheme is gone; the panel stays light.
- Departure-time Auto messages name the slot and the trains checked instead of "পছন্দ".
- After an Auto Retry search the panel no longer flashes "প্রস্তুত" before the run resumes.
- Branding is "RAR Rail Assist Pro" in the panel, collapsed bar, toolbar tooltip, shortcut description, diagnostics and install note.
- Seat ranking is faster with identical results: 36,000 random maps chose exactly the same seats as before. 105-seat coach, median: 3 seats 0.9 ms, 4 seats 2.1 ms with close rows (2.9 ms and 4.4 ms without).

### Correction to 0.7.3
- The 0.7.3 notes said the extension's own work was about 20 ms per run and the rest was the site's. The 20 ms covers only the instrumented computing steps (`adapter.seats` and `core.chooseSeats`). The extension's waits, polling intervals, stability windows and click dispatch are not in that figure, so the rest of the time is not all the site's.

### Validation
- 277 automated tests (196 earlier, plus the original repository's audit, time-slot, single-seat and seat-preference suites, plus 5 new): each audit finding has a regression; the Arm no-early test fails on 0.7.3.
- Real Chromium on the fictional multi-train mock (boarding times, per-train seat maps): specific train 3 seats 2.8 s; departure slot 6am–12pm, 4 seats, chose train 705 KA-5…8 over train 771 in 4.3 s (also with a constantly changing map); 1 seat 2.1 s; in-page checkout route 2.7 s; fixed header with shut cards 2.9 s; two empty searches then seats 9.3 s; slot with no group retried every ~3 s and stopped cleanly from the collapsed bar; hidden tab 0 searches in 8 s, then resumed; real key presses for Alt+Shift+H/R/S; no errors from an orphaned panel; practice page completes.
- Live site, read-only (no seat clicked): the departure reader read all 8 trains of a Dhaka → Santahar search correctly and grouped them by slot.
- Not yet run live: departure-time Auto and one seat with a real seat click.

## 0.7.3 — First live end-to-end runs; checkout record on the site's in-page route · 13 October 2026

### Live evidence (v0.7.2, the user's own runs, timing exports)
- Two runs on train 772, SNIGDHA (5 tickets on the card), 4 seats, full count (close rows on in the panel the user showed). Both selected **GHA-53, GHA-52, GHA-51, GHA-54** in one coach (one geometric pair, all within two neighbouring rows), verified the selection and pressed **Continue Purchase** once. The tab then showed the site's checkout route (`/booking/train/trip-info`) with its OTP **Verification** step. Ticket issue and payment are the user's and are not part of this evidence.
  - Run 1 (seat map already open): Continue dispatched **864 ms** after Run. The four seat acknowledgements took 196, 218, 194 and 196 ms; the instrumented computing steps (`adapter.seats` + `core.chooseSeats`) took 20 ms in total. *Correction (0.8.0): that figure excludes the extension's own waits, polling intervals and click dispatch, so it is not the extension's whole share of the time.*
  - Run 2 (Auto Retry attempt 2, page opened by the run): the site's train list appeared after **8104 ms**. From there to Continue took **1435 ms**: Book Now to seat map 452 ms, switching coach GA → GHA 93 ms, four seat acknowledgements 178–270 ms each.

### Fixed
- **N11:** on the live site Continue Purchase does not load a new page. The single-page app moves the same document to `/booking/train/trip-info` with `history.pushState`. `sender.url` keeps the document's first URL (measured in Chromium: `/booking/train/search`, while `sender.tab.url` is the checkout route), so the background refused the checkout claim. The runs ended as `continue_dispatched` with no handoff record, no success alert and no checkout timing line, although the panel showed the checkout. The claim now carries the page's route. The background accepts it only from the document that dispatched Continue (`documentId`), with the tab itself on the checkout route; any other document or route is refused as before.

### Validation
- 196 automated tests (new: same-document checkout claim accepted only from the dispatching document; fails on 0.7.2).
- Real Chromium, mock with an in-page (pushState) checkout route: 0.7.2 left the record at `continue_dispatched`; 0.7.3 records `handoff` (2769 ms). A full page load to checkout still gives `handoff`. Packaged ZIP: normal 1404 ms, stale counts 2142 ms, busy page 1479 ms; late-opening cards, two empty searches and an in-page checkout together reached checkout in 9677 ms with `handoff`.
- Not established: the checkout card reading seats from the live Journey Details. On the live OTP step it said "seat এখনো পড়া যায়নি"; the details may render only after OTP.

## 0.7.2 — Fix: Book Now inside a train card that is still shut · 13 October 2026

### Fixed
- **N10:** v0.7.1 still stopped with "Railway control-টি অন্য site element দিয়ে ঢাকা বা inactive" on the live site. The user's timing export (v0.7.1, Dhaka → Santahar, 23 Oct, 771 SNIGDHA) shows why: the train list appeared after 6680 ms, `train_found` reported `expanded: true`, `class_checked` was `bookable` (6 tickets), Book Now was already enabled, and the run ended 16 ms later at the click check.
  - The site's own code renders every card body as `div.trip-collapsible` with `height: 0; overflow: hidden; transition: height .2s`. It opens it (class `trip-collapsed`, 267 px; `trip-collapsed-height-auto` once a seat map is loaded) only when `isTripShouldExpand` becomes true. That happens either by `toggleTrip()` on a click of `.trip-name`, or by the site itself shortly after the results load.
  - While the body is shut, its class boxes and Book Now exist and have layout boxes, so the adapter counted the card as open and the engine clicked a Book Now that could not be seen.
  - Now a class label is visible only if no overflow-hidden ancestor inside the card clips it away (`clipped()` in the adapter), so a shut card is `collapsed` and the engine opens it with the title first. The site only ever sets `isTripShouldExpand` to true itself, so its own opening never closes a card that the engine opened.
- **Opening animation:** a control covered at the click check is re-centred and checked again every 100 ms for up to 1.5 s, which covers the 0.2 s opening. It is never clicked through. If it is still covered, the message names the covering element, e.g. "(উপরে: div.cdk-overlay-backdrop)".

### Validation
- 195 automated tests: a shut card body (height 0, overflow hidden) with class boxes is `collapsed` and becomes `bookable` when opened; the engine opens a shut card first, then books; an overlay is named in the message after the 1.5 s wait. Both new adapter/engine tests fail on v0.7.1.
- Real Chromium, live-shaped mock that copies the site's card CSS and logic (`LIVE_CARD`): cards shut at render, Book Now enabled after 600 ms, the site opening every card itself at 2.5 s. v0.7.1 stopped with the live message; v0.7.2 reached checkout in 2805 ms. Cards that stay shut until clicked: v0.7.1 stopped; v0.7.2 reached checkout in 2889 ms, and in 9403 ms after two empty searches. With the fixed header as well: 2832 ms. Unchanged: normal 1391 ms, stale counts 2167 ms, busy page 1436 ms.

## 0.7.1 — Fix: controls under the site's fixed header · 13 October 2026

### Fixed
- **N9:** a run stopped with "Railway control-টি অন্য site element দিয়ে ঢাকা বা inactive" when the control to click (BOOK NOW, the train card title or a seat) lay under the official site's fixed header (`header.new-header`, `position: fixed`, z-index 999, 86 px). The click check only scrolled controls that were outside the viewport, so a control under the header counted as visible and the header won the `elementFromPoint` test. Now a covered control is scrolled to the middle of the viewport once and tested again; a control still covered there (a modal, notice or backdrop) stops the run as before. Found on the user's own live run (13 Oct 2026, RANGPUR EXPRESS (771), SNIGDHA, 6 tickets on the card): the first live run with tickets, which stopped at a click before the seat map after 8.5 s in the train-and-class step. No seat was selected. *Correction (0.7.2):* the user's timing export showed that the time was the site's late search results (6.7 s in the exported run), and that the stop itself had a second cause, a train card that was still shut (N10, fixed in 0.7.2).

### Validation
- 193 automated tests: a header covering every control until it is centred (v0.7.0 fails it; v0.7.1 reaches checkout), and a backdrop covering the middle of the page still stops without any click.
- Real Chromium, live-shaped mock with a fixed 86 px header and the 771 card scrolled under it on every page load: v0.7.0 stopped with the same message as on the live site; v0.7.1 reached checkout in 2692 ms, and with two empty searches first in 9205 ms. Unchanged: normal 1389 ms, stale counts 2140 ms, busy page 1520 ms, backup 1422 ms, Auto Retry 9215 ms.
- Live site, read-only on the user's open seat map (GHA): 55 visible seat buttons (`button.btn-seat` with `seat-available` / `seat-booked`; 25 hidden empty spacers with `visibility: hidden`), coach `select#select-bogie` ("GA - 0 Seat(s)", "GHA - 6 Seat(s)"), the Class/Seats/Fare summary table and one Close link. This matches what the adapter reads. Free seats: GHA-1, 2, 3, 21, 22, 23.

## 0.7.0 — Backup choices, coach priority, site clock, run timing, shortcuts · 13 October 2026

### Added
- **Backup choices.** Up to two more train·class choices (২য় / ৩য় পছন্দ), picked from what the current search lists. One attempt checks the first choice and then the backups, in order, on the same results page. Auto Retry runs a fresh search only when none of them has an acceptable group. A stop condition (blocker, journey change, hidden tab, anything after a seat click) ends the attempt at once. A class the train does not have (`no_class`) moves on to the next choice; the run is non-retryable only when every choice is missing. Duplicate and invalid entries are dropped (`planTargets`, at most 3 targets). The miss message lists each choice with its reason. The success message names the backup that was used.
- **Coach priority.** Two coach lists: **আগে দেখুন** (check first) and **বাদ দিন** (skip), up to 12 names each, written as in the site's coach dropdown. Check-first coaches are tried in the given order before the usual order (fits the request, open coach, more advertised seats). Skip applies only in Auto coach mode, never to a coach chosen by hand. Timing records the order used (`coach_order`, with `skipped`).
- **Arm on the site's clock.** When the Arm box is opened, the panel sends 6 `HEAD` requests (170 ms apart, without cookies or cache) to the same official site's home page and reads only the HTTP `Date` header. The offset is the intersection of `[date − received, date + 1 s − sent]` over the samples, with a median fallback (`C.serverOffset`). Arm waits on site time, and takes one fresh reading 20–75 s before release. The checklist shows the offset and its uncertainty, or says that the PC clock is used when no reading was possible. No other request is made.
- **Run timing in the panel.** After a run the board shows where the time went: page load (only when the run itself opened the page), train and class, seat map, coach check with the number of coach switches, seat selection, total, and how many choices were checked. Each Auto Retry attempt shows the same line, and the checkout card adds Continue → checkout (`RRTiming.phases`).
- **Keyboard shortcuts.** Alt+Shift+R = Run, Alt+Shift+S = Stop, Alt+Shift+H = show or hide the panel; changeable at `chrome://extensions/shortcuts`. They act exactly like the panel buttons, on the railway tab in front. The help section shows the keys Chrome actually assigned, and says so when one was not assigned. Chromium 141 does not assign Alt+Shift+P (measured with `chrome.commands.getAll()`), so the panel key planned as P is H.

### Fixed
- **I1:** the timing export no longer carries the always-empty observer fields (schema `rar-timing/0.3`; a note in `summary.observer` says why).
- The Arm checklist said "Login নিশ্চিত করা যায়নি" on the live site while the user was logged in. The site shows the signed-in account as a header menu (`li.user-dropdown-railway`); that is now recognised. Found during the v0.7.0 live checks.

### Validation
- 192 automated tests (171 earlier + 21 new) on Node 20/22/24: targets and backups, coach priority, the server-clock estimate, the Arm gate on site time, timing phases (page load only when the run opened the page), shortcuts and the assigned-key display, and the header login.
- Real Chromium on the fictional live-shaped mock, packaged ZIP:
  - first choice with 0 tickets, backup with seats: checkout in 1487 ms with no new search;
  - site clock +5 s / −3 s from the PC: Arm fired 9 ms / 75 ms after the site's release second (12 HEAD requests each run);
  - real X11 key presses (XTEST) into headed Chromium: Alt+Shift+H hid and showed the panel, Alt+Shift+R started a run, Alt+Shift+S stopped it;
  - unchanged: normal 1404 ms, stale counts 2151 ms, busy page 1526 ms; Auto Retry with two empty searches 9.3 s; hidden tab 0 searches in 8 s, then resumed; no errors from an orphaned panel copy; practice page completes.
- Live site (eticket.railway.gov.bd, 13 Oct 2026, the user's own login), without selecting any seat: the backup lists show both trains' classes from the search; the site clock reading was "PC 0.9 s ahead (±0.3 s)", and a separate single HEAD request agreed (offset between −1.02 s and +0.06 s, round trip 86 ms).
- Live seat selection, Continue and checkout were not exercised. They would hold real seats, so they were verified on the mock only.

## 0.6.1 — Live-site fixes: no-ticket refresh, tab pause, icon · 13 October 2026

### Fixed (found by running v0.6.0 on the live site)
- No-ticket classes no longer stall Auto Retry. The site renders **BOOK NOW** only when online seats exist. v0.6.0 waited 25 s per attempt for that button, and first clicked the train title because a card without buttons looked collapsed, which collapsed an open card. The engine now reads the class box (`div.single-seat-class`: `no-seat-available-wrap`, `.all-seats`, `.online-seats`) and fails at once with retryable `no_group` when there is no online ticket, or when the card shows fewer tickets than the minimum. A requested train missing from a listed result is `not_ready` after 1.5 s (was 25 s). A Book Now that is disabled while the site verifies the browser is still a wait. A class the train does not have is `no_class` and is not retried.
- Auto Retry pauses instead of stopping when the tab is hidden before any seat click. Nothing is clicked or searched while paused, the run lock is released, and a fresh search starts as soon as the tab is visible again. After a seat click, or with Auto Retry off, a hidden tab still stops the run. The time limit keeps counting while paused.
- A blocker message (login, disclaimer) is replaced once the site no longer shows it. The site's app moves from login to home without a reload, so v0.6.0 kept "login করুন" on the board after login. Blockers that need the user are now amber **আপনার ধাপ**, not red.
- Five-digit train numbers (e.g. TOURIST SPECIAL (10002)) are recognised; 3–5 digits are accepted everywhere.
- The extension has an icon (16/32/48/128 px) in the extensions list and toolbar. `npm run check` verifies every declared icon size.

- A copy of the panel left running in an open tab after the extension is reloaded or updated no longer throws "Extension context invalidated" errors, which appeared on the extensions page. It retires quietly: timers and observers stop, controls are disabled, and the board asks for a tab refresh.

### Changed
- The default target is the **full seat count, all in one coach** (user decision). Seats were never split across coaches; the old wording "কমপক্ষে 2টি সিট একই বগিতে" read as if they could be. Saved minimums move to the full count once (`minRule: 'full-v061'`). A lower minimum chosen afterwards stays saved. Choosing another seat count starts again at its full count. The board and the plan now say "সব একই বগিতে".

- New setting, on by default: **সব সিট কাছাকাছি সারিতে (একই বা পাশের সারি)**. Every seat of the group must lie within two neighbouring seat rows of the map. Rows are read from the geometry of all seats, booked ones included. Without it, a 4-seat request on the user's live GHA map (free: 1, 2, 3, 21, 22, 23) took GHA-2+3 and GHA-22+23, two pairs about five rows apart. With it, that map gives no 4-seat group, so Auto Retry searches again; with "3 is enough" it takes GHA-1, 2, 3 in one row. Turning it off restores the previous choice, which has no distance limit.

### Added
- Opt-in, default off: **সাইটের Disclaimer-এ I AGREE নিজে চাপুক**. One setting covers both official hosts (`rarRailAgree`). When enabled by the user, only the site's disclaimer component button (`app-disclaimer-modal` / `.disclaimer-bottom-sheet`) is clicked, only when visible and not covered, at most 3 times per page. Every other protected action still refuses. The option stays usable while the disclaimer blocks the panel.
- Diagnostics list each class box of the chosen train: state, online/total counts, Book Now present/disabled.

### Validation
- 171 automated tests (146 earlier + 25 new) on Node 20/22/24. Orphaned-copy check in real Chromium after `chrome.runtime.reload()`: v0.6.0 threw 2 "Extension context invalidated" errors; v0.6.1 threw none and showed the refresh message.
- Real Chromium on a fictional mock with live-shaped cards, where the first 2 searches show 0 tickets: v0.6.0 took 59.2 s to reach checkout (about 25 s per no-ticket attempt, plus the card collapse). v0.6.1 took 9.2 s. A real tab switch (raw CDP, headed) gave 0 searches while hidden for 8 s, then resumed and reached checkout. The earlier normal/stale/busy scenarios are unchanged (1371 / 2120 / 1459 ms).
- Live site (eticket.railway.gov.bd, 13 Oct 2026, user's own login), checked without selecting any real seat:
  - the disclaimer opt-in worked;
  - a 0-ticket class retried 43 times in 200 s, about 4.7 s per cycle, with no click;
  - the hidden tab paused for ~2 min with no search, then resumed;
  - Stop and Esc both worked;
  - train 10002 is listed.
- Live seat selection, Continue and checkout were not exercised. They would hold real seats, so they were verified on the mock only.

## 0.6.0 — Faster, better seats, Auto Retry · 13 October 2026

### Added
- New panel design: a signal-lamp status board (green = running/success, amber = waiting/Auto Retry, red = stopped), seat-count buttons with seat glyphs, light/dark mode, text at 12.5 px or larger, and a matching mini bar. No animation loop; reduced motion respected.
- **Auto Retry** (on by default): when no acceptable group exists in any single coach, the panel waits 2/3/5/10 s, runs a fresh official search and tries again. It stops when seats are found, on Stop/Esc, or at a 10/30/60-minute limit (or never, if chosen). It retries only failures before any seat click, with nothing selected and no login, notice, queue or verification page. The engine marks errors with codes (`no_group`, `not_ready`, `seat_gone`, `blocker`, `journey`) and `afterClick`.
- **Arm checklist**: journey/route, train, release time and site blockers are checked before Arm is enabled. Login detection and the Auto Retry setting are shown as information.
- **Alerts**: a short success or stop tone (best effort under browser autoplay rules) and a ✅/⚠️ tab-title marker.

### Improved
- Family group choice inside a coach now prefers the most adjacent pairs, then the most compact group, then the front-most option (e.g. 2+2 for four seats, a full three-seat block for three). Feasibility is unchanged and a geometric pair is still mandatory and clicked first.
- Coach switching waits for the map to be unchanged for 80 ms instead of a fixed 150 ms. The suspicious-map settle needs 240 ms in total instead of 2 × 160 ms after the 150 ms check (cap 1600 ms).
- Coach discovery order: coaches advertised to fit the request, the open coach first, then the coaches advertising more seats.
- The Continue handoff intent is prepared while the site enables Continue. It still completes, and the selection is re-verified, before the click.
- Adapter reads: the cheap text test runs before the layout-reading visibility check, and only the requested train's card is built. Outputs are identical; DOM visibility reads per check drop from 277–579 to 134–214 in the Chromium benchmark.
- Mutation wakes are spaced at least 25 ms apart. Wait and panel observers watch `<body>`.

### Fixed
- M4: the expected Continue navigation no longer records "Tab আড়ালে গেছে" or leaks the run lock. The background records `continue_dispatched` and frees the lock on dispatch, and a late cancel cannot downgrade a handoff.
- H1: heartbeats no longer shorten a pending Arm/retry navigation window.
- L1: the checkout coach label is read from the innermost element.
- L2: the same tab may replace its own stale lock when no resume is pending.
- Timing: coach stability and settle are recorded as waits, the handoff keeps `continue_dispatched_at` and `dispatch_to_checkout_ms`, and exports include `boot_ms`, the retry attempt and wake sources. The unused `timingMode` setting is removed.

### Validation
- 146 automated tests (129 earlier + 17 new) on Node 20/22/24; `npm run check` now also checks that the panel's fallback version matches the manifest.
- Headless Chromium 141 on a fictional mock site: the normal, stale-count, busy-page, dark-mode and Auto Retry (third attempt) flows reached checkout 3/3. 20 back-to-back Continue runs gave 0 false errors and 0 leftover locks. The offline practice page also works.
- Live-site timing, Eid load and ticket issuance are not verified.

## Repository — RAR-Rail-Assist-Pro · 13 October 2026

- v0.5.2 imported unchanged: every v0.5.2 file in `extension/`, `tests/`, `scripts/` and `practice/` is byte-identical to the v0.5.2 release (`scripts/` only gains `package_extension.py`).
- Added the repository README, install guide, architecture, known issues (from the v0.5.2 audit V2), security policy and release notes.
- Added CI (tests on Node 20/22/24, source check, benchmark) and a Release workflow that publishes the installable extension ZIP with SHA-256 sums whenever a new manifest version reaches `main` (or a `vX.Y.Z` tag is pushed).
- Added `scripts/package_extension.py`, a reproducible extension ZIP with `manifest.json` at the root.
- No extension behaviour changed; the known issues M4 and H1 remain until v0.5.3.

## 0.5.2 — Glass Compact UI · 15 September 2026

- Removed the permanent login/Search instruction block from the main panel; current status and journey state already provide the necessary guidance.
- Added a restrained frosted 3D glass surface using static translucent gradients, borders, inset highlights and shadows.
- Blur is limited to the panel, mini bar and sticky action strip, uses no animation or JavaScript, and falls back to the translucent background when unsupported.
- `prefers-reduced-transparency` disables backdrop blur while preserving readability and operation.
- Booking, seat parsing, retry, Stop, Continue and checkout state logic are unchanged.

## 0.5.1 — Smart Retry mini bar · 15 September 2026

- Collapsed mini bar now shows a context-aware green action beside the red Stop control: **Run** when ready and **Retry** after a clean error/Stop.
- During an active or pending run, the green action becomes disabled (`Running`/`Wait`), so repeated clicks cannot start a duplicate run.
- If Railway already shows selected seats, the action becomes **Check seats** and opens the full panel instead of starting another run.
- At `/booking/train/trip-info` OTP/Verification checkout, both mini actions disappear; only checkout status remains.
- Green/red glow uses static CSS text-shadow only—no animation loop, timer, observer or booking-path computation was added.
- Existing 129-test suite includes the new state and checkout visibility assertions.

## 0.5.0 — Reconciled Final · 15 September 2026

- Main panel is narrower and removes the four repeated static explanations for family seating, Auto Continue, XTR and ticket issuance. The logic remains enforced; compact live state stays visible.
- Screenshot-style green **In Progress** seats remain blocked. The adapter never guesses an unknown state as Available and now reports readable Available versus Booked/In Progress counts.
- A suspicious or partially rendered map receives a short stability window before the coach is rejected. Dropdown counts remain discovery hints; the rendered map remains authoritative.
- Hit testing temporarily ignores the extension overlay, preventing the panel itself from causing a false “control covered” stop. A real Railway modal or site overlay still stops the action.
- Continue preparation persists exact expected seat IDs, coach, requested count and accepted fallback count for the checkout handoff.
- On `/booking/train/trip-info`, booking controls and Run/Stop are hidden. A reconciliation card compares Railway Journey Details with the exact prepared selection and warns on count or identity mismatch.
- Checkout extraction is limited to coach, class and seat identities; passenger/contact fields are not collected.
- 129 automated tests pass, including the supplied green-seat/In Progress case, compact UI assertions, prepared handoff identity and checkout mismatch reconciliation.

## 0.4.0 — Smart Family workflow · 15 September 2026

- Compact 380px panel with sticky status and Run/Stop controls, clearer fallback labels and visible run phases.
- Saved `includeExtra` opt-in lets Auto inspect XTR coaches; default remains OFF and charge/notice acceptance stays manual.
- Advertised coach counts rank discovery but never exclude a coach before its fresh map is read.
- Equal-size fallback keeps the latest/current valid coach, avoiding an otherwise unnecessary return switch while still reparsing before clicks.
- Terminal result survives same-tab content-script reload through serialized session storage. A new Run clears it. Navigation resume window increased from 30 to 90 seconds with explicit expiry/journey-mismatch errors.
- Selection acknowledged, final selection verified, Continue dispatched and checkout observed are distinct UI phases.
- Timing snapshot and pending Continue intent can be prepared in one background transaction; Stop and final fresh verification remain boundaries.
- 125 automated tests pass, including compact-panel structure, XTR, stale-count, status persistence and slow-resume-window cases. Synthetic DOM tests are not live booking or native browser visual QA.
- Same permissions/hosts; no CAPTCHA, authentication, notice or payment automation.

## 0.3.3 — Preserve terminal run status · 14 September 2026

- Confirmed v0.3.2 bug: routine scan replaced run errors and Stop messages with the generic train-count prompt. Reproduced in the real panel/background VM harness before the fix.
- Routine train-list refresh and Read page preserve the terminal status until a new run starts. Current checkout/blocker messages and explicit user actions may still show their own status.
- Diagnostics includes the current page's last run result (message, outcome, error flag, finish time). This in-memory record does not survive full page reload or extension replacement.
- 118 tests pass: 114 prior tests plus four focused integration regressions (failure preservation, Stop preservation, corrected new run, late results after timeout).
- Seat selection, quantity fallback, Arm navigation and wait deadlines unchanged. The supplied screenshot does not identify the underlying Arm failure; timing evidence is still needed. This release fixes lost error visibility, not an established Arm root cause.
- No additional permissions or live booking performed.

## 0.3.2 — Authorized family quantity fallback · 14 September 2026

- Desired 2/3/4 and user-visible minimum 2..desired; migrated minimum defaults to 2 as requested. Set minimum=desired for exact quantity.
- Discovery prioritizes coaches advertised to fit the desired count; first valid full-count group ends discovery. Otherwise use the largest authorized fallback from scanned coaches.
- Mandatory geometric adjacent pair, one coach, sequential acknowledgements and one checked Continue retained.
- Revisit fallback coach using a fresh map; no cross-map node/state cache. Freeze target before the first seat click; conflict never triggers a smaller purchase or replacement retry.
- Preview is explicitly limited to the currently open coach. Summary and timing distinguish desired, minimum and selected target.
- 114 tests pass: 98 prior tests plus 12 fallback regression/property tests and 4 real panel/worker integration tests. 0/2/2 screenshot scenario included.
- No new permissions, hosts, external services, credential handling or payment automation. Local checks are not a comprehensive security audit or live speed guarantee.
- Native browser and live reservation QA not performed for this release.

## 0.3.1 — Automatic Continue hotfix · 14 September 2026

- User-facing Run always advances once after complete selection and final verification.
- Persisted `advance:false` from previous versions migrates to true.
- Auto Continue displayed as locked ON; no second user confirmation required.
- Resumed search plans also request automatic Continue.
- Preview, Stop/Esc, conflict checks, family rule, quantity and payment boundaries retained.
- 98 automated tests pass, including 2/3/4-seat migration through the real panel/background harness.
- No new live booking or native browser QA performed for this hotfix.

## 0.3.0 — Family Edition · 14 September 2026

Baseline: original v0.2.1 source; reviewed Phase 0 pure timing recorder and engine markers were selectively integrated. Experimental page-side handoff writer and dual observer parsing were replaced.

### Added
- Mandatory minimum adjacent pair for 2/3/4 seats; pair-first selection and remaining seats nearby in the same coach.
- Final exact selected-ID and family geometry verification, including after async pre-Continue preparation.
- Serialized background timing writer, real browser tab ownership, prepared/dispatch/landing/cancel lifecycle, expiry and revision-aware upsert.
- Family summary, Preview pair IDs, partial-selection message and error-page diagnostics.
- Reproducible benchmark and focused correctness/integration tests.

### Optimized
- Per-snapshot memoization only; no persistent stale seat-map cache.
- Single legend candidate list per snapshot.
- Mutation-driven readiness wake with 100ms fallback; no independent observer predicate loop.
- Skip unnecessary scroll while keeping occlusion and connected-node checks.

### Retained
- Exact requested quantity, one coach, sequential acknowledged clicks, one optional Continue.
- Stop/Esc, hidden-tab stop, single active run, fresh scheduled search, unsupported-state stop.
- User handles authentication, OTP, passenger information and payment.

### Known validation limits
Native browser QA unavailable in the build environment; live v0.3.0 reservation and peak-load timing not verified. See VALIDATION.md.

## 0.2.2 — external Phase 0 review candidates
Not adopted wholesale. Several local handoff attribution/concurrency issues were found during review. Do not install an earlier review ZIP expecting the v0.3.0 family rule.

## 0.2.1 — checkout control fix
Checkout status corrected and Run/Arm/Preview locked; 67 local tests in the historical record.

## 0.2.0 — automatic adapter
Automatic train/class/coach/seat discovery replaced manual calibration.
