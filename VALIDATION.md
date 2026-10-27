# Validation

## v1.0.0-beta.1 — 28 October 2026 (pre-release)

- **Automated:** 384 tests pass with Node 22 (`npm test`); `npm run check` passes (104 release files).
  - New test files:
    - `v100-core`: policy flags, migration, retry limits, adaptive delay bounds, slow rule, explanation.
    - `v100-panel`: review gate, plan flags, explanation in the result, limits in every mode, deadline across reloads, adaptive delay through real page reloads, rate-limit blocker.
    - `v100-background`: per-tab enablement, registry, sender check, `sp_status`, shortcut open/close, Firefox.
    - `v100-bridge`: view modes, chip, sender validation, allow-listed actions, disabled while running, Stop, single controller, Floating, reload without flash, tone delegation, orphaned page.
    - `v100-sidepanel`: binding, rendering, actions, focus kept, Esc, reconnect, no railway page, Floating, retired, theme.
    - `v100-layout-scale`: same seats at zoom 67–200 % and any offset, for 1–4 seats and every policy.
- **Benchmarks:** `scripts/benchmark.cjs`: 116/206/246 rect reads for 55/100/120 seats (the side panel bridge reads no seat-map DOM). `scripts/benchmark_seats.cjs`, p50: 3 seats 1.3 ms; 4 seats 3.7 ms (close rows) and 8.1 ms (any rows).
- **Real Chromium 141 (Playwright), fictional mock site** (`qa/run.sh`). The panel page was opened in its own window with `?tab=`, because the side-panel container cannot be driven:
  - `chrome.sidePanel`:
    - The railway tab is `{enabled:true, path:'sidepanel.html'}`.
    - Another tab is `{enabled:false}`, and the global default is `{enabled:false}`.
    - Behaviour is `openPanelOnActionClick:true`.
  - Run from the panel, 3 seats: GHA-5, 6, 9 selected, Continue → checkout card in the panel in 3.2 s. The page showed only the chip.
  - Auto Retry: RELEASE_AFTER=2, so attempts 1–2 had 0 tickets and attempt 3 reached checkout (9.7 s, 3 searches). Every reloaded page showed the chip from its first frame. The classic panel was seen only once, before the panel was opened.
  - Esc in the panel during the retry wait stopped the run 87 ms later, with no further Search.
  - Floating on → classic panel and the notice; back → chip.
  - Closing the panel restored the classic panel in 22 ms.
  - Page width 900, 1000, 1093 and 1366 px, and device scale 1.25: the same seats every time.
  - 4 seats: GHA-3…6. 1 seat: GA-6.
  - Panel screenshots at 360, 420 and 480 px in dark and light: no horizontal overflow.
- **Firefox package:** `web-ext lint` gives 0 errors and 1 warning (static shadow template, as in 0.9.3). The manifest has no side panel keys (tested).
- **Not run:** the live railway site, Microsoft Edge, Chrome 114–115, a real side-panel container (open/close by toolbar or shortcut), Firefox on a phone.

## v0.9.4 — 15 October 2026

- **Phone report (0.9.3, Firefox for Android):**
  - The panel loaded at phone width as a bottom bar and read the journey.
  - Auto Retry stopped after the first attempt for lack of an observed search route. Fixed by the default official route.
- **Tests:** 345 pass.
- **Not run:** 0.9.4 on the phone.

## v0.9.3 — 15 October 2026

- **Live (user's run, 0.9.2, Timing 12):**
  - 816 AC_S × 3 on train.shohoz.com, Auto Retry attempt 8: GHA-8 + GHA-7 (pair) + GHA-24, a far-rows group.
  - Continue was dispatched and the OTP page was observed 0.25 s later.
  - Run → Continue: 3.85 s. Token gate: 0.61 s before the first seat.
  - Evidence level: seats selected, Continue dispatched, checkout observed; not ticket issue or payment.
- **Tests:** 345 pass. `npm run check` passes.
- **Firefox package:** `web-ext lint` 0 errors, 1 warning. Manifest checked by test.
- **Chromium at phone width:** bottom bar opens; a run on the mock reached checkout.
- **Not run:** Firefox on a phone.

## v0.9.2 — 15 October 2026

- **Flexible option, layouts from the user's screenshots (`tests/v092-flex.test.cjs`):**
  - SCHA with only front and back rows free: one seat is refused (taken without the option). SCHA free 1, 2, 55, 30: SCHA-30.
  - A front-row pair (SCHA-1, 2) is taken for two seats.
  - Three seats with a lone front-row seat: refused, or SCHA-35 is used instead.
  - AC_S GHA with no pair: four separate seats 7, 12, 16, 22 (3 and 27 in the front and back rows skipped); 2 and 3 seats are still refused.
- **Live Watch removed:** the panel sends no watch window; no-group means a fresh Search after the pause.
- **Tests:** 341 pass. `npm run check` passes.
- **Chromium mock:** 3 seats 3.0 s, 4 seats 3.0 s, 1 seat 2.2 s.
- **Not run live.**

## v0.9.1 — 15 October 2026

- **Layouts from the user's screenshots (`tests/v091-layouts.test.cjs`, 14 tests), choice at each count:**

  | Screenshot | 1 seat | 2 seats | 3 seats | 4 seats |
  |---|---|---|---|---|
  | UMA, free 27–30 (26 In Progress) | UMA-29 (was 27) | 29, 30 | 27, 28, 29 | 27–30 |
  | UMA, free 26–30 | 29 | 29, 30 | 26, 27, 28 | 26–29 |
  | GHA 3+2, free 26–35, 39, 40 | 29 | 29, 30 | 26, 27, 28 | 29, 30 / 34, 35 |
  | GA, free 21, 22, 25–30 | 28 | 28, 29 | 25, 26, 27 | 21, 22 / 26, 27 |
  | GHA 2+2, 10 free | 23 | 23, 22 | 23, 22, 21 | 23, 22 / 25, 24 |
  | GHA 2+2, 7 free | 22 | 2, 3 | 25, 24, 22 | 25, 24, 22, 21 |
  | KHA, free 18–21 | 18 | 19, 20 | 19, 20, 21 | 18–21 |

- **Reported bug:** a pair plus single seats far apart in the same coach is now taken for 3 and 4 seats (`relaxed`). It is refused only with the strict-rows opt-in.
- **Tests:** 335 pass. `npm run check` passes.
- **Chromium, fictional mock (0.9.1):**
  - 3 seats: 3.1 s. 4 seats: 3.1 s. 1 seat: 2.1 s. Departure slot: 4.3 s.
  - Refused seat chosen again: 4.0 s. Live Watch hit: 9.9 s.
- **Not run live.**

## v0.9.0 — 14 October 2026

- **Site study (read-only, public JavaScript, 14 Oct 2026):** seat-button classes (`request_pending`, `seat-disabled`,
  `seat-in-progress`), the click handler that ignores clicks while a request is in flight, the reserve request carrying
  the verification token, BOOK NOW disabled until the token returns, booking disabled only while a layout loads, coach
  switching done in the page (no request), live map updates from the site's socket events. Nothing was clicked or
  searched on the live site.
- **Tests:** 321 pass. 24 are new in `tests/v090.test.cjs`: 20 fail on 0.8.2, and 4 retained-behaviour cases pass on both. `npm run check`: 72 release files.
- **Chromium, fictional mock with the site's class names (`mock-live-090`):**

  | Scenario | 0.9.0 | 0.8.2 |
  |---|---|---|
  | Token arrives 2.5 s after BOOK NOW | Checkout 5.4 s; no seat request without a token | Seat clicked without the token, refused, user's step after 20 s |
  | First seat refused once | Chosen again within 18 ms; checkout 4.0 s | — |
  | Seat released live 6 s after the map opened (Live Watch 30 s) | Selected 0.7–1.3 s after the release (two runs; the mock takes 0.25 s per coach switch); checkout 9.2–9.9 s; 1 search load | — |
  | Live Watch 15 s with no release | Fresh Search about every 19.4 s; Stop during the watch works | — |
  | A click the page never takes | Sent twice, then a fresh Search | — |

- **Regressions on the original mock (0.9.0):**
  - 771 × 3: 2.9 s.
  - 3 s seat confirmation: 11.4 s.
  - Book Now redrawn every 0.7 s: 2.7 s.
  - Busy departure slot: 4.3 s.
  - Unanswered seat click: the user's step, 1 search load.
- **Timing (8) (user's live export, 0.8.2):** 8 attempts, each ended at the card (816 SNIGDHA 0 online tickets); the
  site's train list 0.0–10.4 s per attempt; extension evaluation 24 ms in total.
- **Not run live:** 0.9.0 itself. Still to see live:
  - whether the site's verification-token mode is on;
  - how long the token takes after BOOK NOW;
  - how often an open map shows released seats.

## v0.8.2 — 14 October 2026

- **Release audit of v0.8.1 (F01–F08):** 16 regressions in `tests/audit-v081.test.cjs`; 14 fail on 0.8.1, 2 retained-behaviour cases pass on both. Real-panel-driver cases: Book Now redrawn before the driver, during the uncover wait, endlessly; an unconfirmed seat with Auto Retry ON and a late confirmation (no reload).
- **Tests:** 297 pass. `npm run check`: 71 release files, 41 relative document links.
- **Chromium, fictional mock (unpacked):** unconfirmed seat click → "আপনার ধাপ", 1 search load (0.8.1 on the same mock: reload after 20 s, 2 loads); 4 s seat confirmation → checkout 10.5 s; class boxes redrawn every 60 ms → checkout 2.7 s; every 40 ms with fixed header, shut cards and an empty first search → 6.5 s; busy departure-slot map → 4.4 s; fixed header + shut cards → 3.1 s.
- **Live evidence for v0.8.1 (user's own run, reported in the release audit):** timing export (4): Pro 0.8.1, attempt 54, GHA-11 and GHA-10 confirmed, Continue, checkout handoff. Evidence level: seats selected, Continue dispatched, checkout observed; not ticket issue or payment.
- **Not run live:** v0.8.2 itself.

## v0.8.1 — 14 October 2026

- **Live evidence (user screenshots, v0.8.0, Dhaka → Cox's Bazar, 816 AC_S, 70+ users):** "Book Now changed before dispatch" ended Auto Retry at attempt 2 (train and class 2.3 s, no seat clicked); "Seat GHA-11 did not become ready" ended it at attempt 3 (train and class 1.8 s, seat map 6.2 s, total 8.0 s) with no seat selected on the site; "Seat map did not become ready" after the site's own Book Now spinner (retried, as designed).
- **Tests:** 281 pass; the 3 new regressions fail on 0.8.0.
- **Chromium mock:** specific train 2680 ms; late cards + fixed header + two empty searches 9453 ms.
- **Not run live yet at release time.** A later successful v0.8.1 live run is recorded under v0.8.2.

## v0.8.0 — 14 October 2026

- **Tests:** 277 pass; audit F01–F14 each have a regression; the Arm no-early test fails on 0.7.3 (fired 25 ms before release at a 5.1 s offset).
- **Seat ranking:** 36,000 random maps, identical choices to the reference; 105-seat coach p50: 3 seats 0.9 ms, 4 seats 2.1 ms (close rows).
- **Chromium, multi-train mock (unpacked v0.8.0):** train 771 ×3 → GHA-5, 6, 9, checkout 2768 ms; slot 6am–12pm ×4 → 705 KA-5…8 chosen over 771, 4325 ms (busy map 4156 ms); 1 seat → GA-6, 2082 ms; pushState checkout 2733 ms; fixed header + shut cards 2898 ms; two empty searches 9294 ms (3 loads); Retry OFF: one attempt, 1 load; slot 6pm–12am with no group: retried every ~3 s, Stop from the collapsed bar, no search after Stop; hidden tab 0 searches in 8 s, resumed; Alt+Shift+H/R/S by real key presses; orphaned panel 0 errors; practice page completes.
- **Arm vs. site clock (+7.0 / −4.0 / +7.4 / −3.6 s):** fired 160 / 76 / 208 / 103 ms after the site's release second; the v0.7.3 rule started 29 ms early at −4.0 s.
- **Live site, read-only:** departure reader on Dhaka → Santahar, 23 Oct, SNIGDHA: 8 trains, all read (06:45 AM … 11:30 PM), slots 06–12: 765, 809, 771, 705; 12–18: 805; 18–24: 797, 757, 793.
- **Not run live:** departure-time Auto and one seat with real seat clicks.

## v0.7.3 — 13 October 2026

- **First live end-to-end runs (v0.7.2, the user's own login and Run, timing exports supplied by the user):**

  | | Run 1 | Run 2 |
  |---|---|---|
  | Page | seat map already open (attempt 1) | opened by Auto Retry (attempt 2), boot 285 ms |
  | Train · class | 772 · SNIGDHA, card total 5 | same |
  | Train list ready | 2 ms | 8104 ms (78 polls; the site's results) |
  | Book Now → seat map | — | 452 ms |
  | Coach | GHA open | GA open → GHA (dispatch 11 ms, new map 5 ms, stable 87 ms) |
  | Seats chosen (4 of 4, close rows on) | GHA-53, 52, 51, 54 | GHA-53, 52, 51, 54 |
  | Seat acknowledgements | 196 / 218 / 194 / 196 ms | 178 / 188 / 270 / 183 ms |
  | Continue Purchase dispatched | 864 ms after Run | 9540 ms after the run resumed on the new page (1435 ms after the train list) |
  | Extension computing (`adapter.seats` + `core.chooseSeats`) | 20 ms | 19 ms |
  | Record status | `continue_dispatched` (N11) | `continue_dispatched` (N11) |

  After Run 2 the tab was on `/booking/train/trip-info` (an in-page route of the document loaded at
  `/booking/train/search`) and showed the site's OTP **Verification** step. Evidence level: seats selected and verified,
  Continue dispatched, checkout route observed. Ticket issue and payment are not covered.
- **N11 (checkout record):** in Chromium, a pushState route to the checkout keeps `sender.url` at the search URL while
  `sender.tab.url` shows `/booking/train/trip-info`. Mock with that route: 0.7.2 `continue_dispatched`, 0.7.3 `handoff`.
- **Tests:** 196 pass (195 + 1; the new one fails on 0.7.2).
- **Packaged ZIP in Chromium:** normal 1404 ms, stale counts 2142 ms, 60 fps page 1479 ms; late-opening cards + two
  empty searches + in-page checkout: checkout in 9677 ms, record `handoff`.
- **Not established:** the checkout card's seat comparison on the live site (not readable on the OTP step).

## v0.7.2 — 13 October 2026

- **Cause (live, confirmed):** the user's *Save timing* export of a v0.7.1 run (Dhaka → Santahar, 23 Oct, 771 SNIGDHA, 4
  seats, page opened by Auto Retry, boot 313 ms): `train_found` at 6680.1 ms with `expanded: true` (the "Train" wait
  took 63 polls: the site's results arrived late), `class_checked` at 6680.4 ms (`bookable`, total 6), the "Book Now"
  wait resolved at once, `run_ended` (error) at 6696.8 ms. No seat click.
- **Site code (read from its public bundle, no request beyond the page's own scripts):** the card body's `ngClass` sets
  `trip-collapsed` when `isTripShouldExpand && !trip.is_loaded_seat_layout` and `trip-collapsed-height-auto` when
  `isTripShouldExpand && is_loaded_seat_layout`; `toggleTrip()` (click on `.trip-name`) flips `isTripShouldExpand`;
  `setIsTripShouldExpand()` only ever sets it to true, for trains that carry the searched class. CSS:
  `.trip-collapsible{height:0;overflow:hidden;transition:height .2s}`, `.trip-collapsed{height:267px}`,
  `.book-now-btn:disabled{pointer-events:none}`.
- **Tests:** 195 pass (193 + 2). The shut-card adapter test and the open-then-book engine test fail on v0.7.1.
- **Real Chromium 141, live-shaped mock copying that CSS and logic:**

  | Scenario | v0.7.1 | v0.7.2 |
  |---|---|---|
  | Cards shut at render, Book Now enabled at 600 ms, the site opens all cards at 2.5 s | Stopped (live message) | Checkout 2805 ms |
  | Cards shut until the title is clicked | Stopped (live message) | Checkout 2889 ms |
  | Same, first two searches with 0 tickets | — | Checkout 9403 ms (3 search loads) |
  | Same, with the 86 px fixed header | — | Checkout 2832 ms |

  Unchanged: normal 1391 ms, stale counts 2167 ms, 60 fps page 1436 ms.
- **Not established:** a live run from BOOK NOW through seat selection to checkout with v0.7.2.

## v0.7.1 — 13 October 2026

- **Cause (live):** the user's own run on eticket.railway.gov.bd (Dhaka → Santahar, 23 Oct, RANGPUR EXPRESS (771),
  SNIGDHA with 6 tickets on the card, 4 seats, close rows on) stopped with "Railway control-টি অন্য site element দিয়ে ঢাকা
  বা inactive" after "ট্রেন ও class 8.5s" and 2 Auto Retry attempts in 12 s. No seat was selected (the site's Seat
  Details were empty). Read-only checks on that page found one fixed element, `header.new-header` (position fixed,
  z-index 999, 0–86 px), and `history.scrollRestoration = 'manual'` (the site sets the scroll position itself).
- **Tests:** 193 pass (192 + 1 new with two cases): with a viewport and a header covering every control until it is
  centred, the run selects GA-1 and GA-2 and presses Continue (fails on v0.7.0); a backdrop covering the middle of the
  page still stops the run with no click.
- **Real Chromium 141, live-shaped mock with a fixed 86 px header** and the 771 card scrolled under it on every load:

  | Build | Result |
  |---|---|
  | v0.7.0 | Stopped: "Railway control-টি অন্য site element দিয়ে ঢাকা বা inactive" (same as live) |
  | v0.7.1 | Checkout in 2692 ms; with two empty searches first, checkout in 9205 ms (3 search loads) |

  Unchanged on v0.7.1: normal 1389 ms, stale counts 2140 ms, 60 fps page 1520 ms, backup 1422 ms (no new search),
  Auto Retry without the header 9215 ms.
- **Live seat map, read-only** (the GHA map the user had open; nothing clicked): 55 visible `button.btn-seat` elements
  with `seat-available` or `seat-booked` (booked ones disabled), 25 empty spacer buttons with `visibility: hidden`
  (ignored by the adapter's visibility filter), 55 unique labels, coach `select#select-bogie` with "GA - 0 Seat(s)" and
  "GHA - 6 Seat(s)", one Class/Seats/Fare table, one Close link. Legend: Available white, Selected rgb(56, 76, 107),
  In Progress rgb(97, 158, 11), Booked rgb(226, 138, 43). Free: GHA-1, 2, 3, 21, 22, 23.
- **Not established:** a live run from BOOK NOW through seat selection to checkout with v0.7.1.

## v0.7.0 — 13 October 2026

- **Tests:** 192 automated tests pass on Node 20, 22 and 24 (171 earlier + 21 new):
  - targets: deduplication and validation, the second and third choice tried on the same page, a stop condition ending
    the attempt at once, `no_class` everywhere being non-retryable, the combined miss message, the chosen target in the
    result;
  - coach priority: check-first order, skip only in Auto coach mode, the recorded order, all coaches skipped;
  - site clock: the offset estimate from `Date` samples (interval intersection, median fallback, bad samples ignored),
    Arm firing on site time with the site 5 s ahead, no request unless Arm is opened, the PC-clock fallback message;
  - panel: the timing line after every run and Auto Retry attempt (page load counted only when the run itself opened
    the page), keyboard commands acting like the buttons (no second run while one is active), the keys Chrome assigned
    shown in help, the site's header account menu counted as a login;
  - export: unused observer fields dropped (I1).
- **Source check:** `npm run check` passes (43 release files).
- **Real Chromium 141, fictional mock with live-shaped train cards** (host-mapped, no live requests), packaged ZIP:

  | Scenario | Result |
  |---|---|
  | First choice 0 tickets, backup (same train, S_CHAIR) has seats | Checkout in 1487 ms, 1 search load (no new search) |
  | Site clock 5 s ahead of the PC | Arm navigated 9 ms after the site's release second; 12 HEAD requests (6 on opening Arm, 6 before release) |
  | Site clock 3 s behind the PC | 75 ms after the site's release second; 12 HEAD requests |
  | Real X11 key presses (XTEST) into headed Chromium | Alt+Shift+H hid and showed the panel; Alt+Shift+R started a run; Alt+Shift+S stopped it ("Stopped (keyboard shortcut)") |
  | Panel help with Chromium's assigned keys | "Alt+Shift+R = Run · Alt+Shift+S = Stop · Alt+Shift+H = panel দেখান/লুকান" |
  | Checkout card | Shows the time split, e.g. "Seat map 0.3s · বগি যাচাই 0.3s (1টি বগি বদল) · সিট select 0.6s · মোট 1.2s · Continue → checkout 0.1s" |

  - `chrome.commands.getAll()` in Chromium 141 showed Alt+Shift+P (the planned panel key) unassigned, while
    Alt+Shift+H/L/K/Y/U/O/G/J/M were assigned; X and B were not. The panel key is therefore Alt+Shift+H.
  - Unchanged from v0.6.1: normal 1404 ms, stale counts 2151 ms, 60 fps page 1526 ms; Auto Retry with two empty searches
    9266 ms (3 search loads); a real tab switch gave 0 searches during 8 s hidden, then resumed and reached checkout;
    an orphaned panel copy after an extension reload threw 0 errors; the offline practice page completes.
- **Live site** (eticket.railway.gov.bd, 13 Oct 2026, Dhaka → Cox's Bazar, 20 Oct; the user's own login; Chrome on
  Windows). Checked without selecting any real seat:
  - The panel read both trains (816, 814) and their classes, all at 0 online tickets. The backup lists offered all six
    train·class combinations from the search.
  - Opening the Arm box measured the site clock: "সাইটের ঘড়ি: PC 0.9s এগিয়ে (±0.3s); Arm সাইটের সময়ে চলবে". A
    separate single `HEAD` request from the page agreed: offset between −1.022 s and +0.064 s, round trip 86 ms.
  - The checklist showed "Login নিশ্চিত করা যায়নি" while logged in. The site's header shows the account as
    `li.user-dropdown-railway`; v0.7.0 recognises it (N8).
  - Simulated key events from the browser-automation tool do not reach Chrome's extension shortcuts (they go to the page,
    not the browser), so shortcuts were verified with real X11 key presses in Chromium (above).
- **Not established:** live seat selection, Continue and checkout (deliberately not run: they hold real seats; covered by
  the mock); live timing with backups; Eid load; ticket issuance.

## v0.6.1 — 13 October 2026

- **Tests:** 171 automated tests pass on Node 20, 22 and 24 (146 earlier + 25 new):
  - class-card decisions: no online ticket, counter-only count, count below the minimum, online count preferred over
    the total, enough tickets, Book Now disabled during site verification, train missing from a listed result, absent
    class, collapsed card, Bangla digits, the `selected-seat-type` marker, five-digit trains;
  - panel: refresh after a no-ticket attempt, pause and resume on a hidden tab (also when an attempt starts hidden),
    stop on a hidden tab after a seat click and without Auto Retry, a login message clearing, and the disclaimer opt-in
    (never clicked when off, clicked once when on, never outside the site's disclaimer, one setting for both hosts),
    the full-count default and its one-time migration, an orphaned panel copy after an extension reload, and the
    close-rows rule (on the user's live GHA layout: 2+2 five rows apart refused, 3 in one row taken; engine and panel).
- **Extension reload with a railway tab open (real Chromium):** v0.6.0's old copy threw 2 "Extension context
  invalidated" errors when used; v0.6.1's threw none and asked for a tab refresh.
- **Source check:** `npm run check` also requires 16/32/48/128 px PNG icons of the declared sizes.
- **Real Chromium, fictional mock with live-shaped train cards** (class boxes as read from the site's public template on
  13 Oct 2026; host-mapped, no live requests). The first two searches show 0 online tickets; the third has seats.

  | Build | Run to checkout | No-ticket attempt |
  |---|---|---|
  | v0.6.0 | 59.2 s | ~25 s wait for a Book Now that never appears; the train title click collapsed the card |
  | v0.6.1 | 9.2 s | decided at once, then a fresh search after the 3 s gap |

  - A real tab switch (raw CDP, headed Chromium under Xvfb) paused Auto Retry: 0 searches during 8 s hidden, then the
    run resumed and reached checkout.
  - The earlier scenarios are unchanged: normal 1371 ms, stale counts 2120 ms, 60 fps page 1459 ms.
- **Live site** (eticket.railway.gov.bd, 13 Oct 2026, Dhaka → Cox's Bazar, 23 Oct, SNIGDHA; the user's own login; Chrome
  on Windows). Checked without selecting any real seat:
  - The disclaimer blocker showed amber "আপনার ধাপ". With the opt-in enabled, I AGREE was clicked and the board moved
    to "প্রস্তুত".
  - Train cards match the adapter's reading: `single-seat-class`, `no-seat-available-wrap`, `.all-seats`, and Book Now
    only when tickets exist.
  - 814 SNIGDHA (0 online): 43 attempts in 200 s, about 4.7 s per cycle (site load and results plus the 3 s gap). Each
    attempt reported "online টিকিট নেই (দেখাচ্ছে 0)". No click.
  - Hidden tab: "বিরতি" for about 2 min with no search; the run resumed when the tab was shown again.
  - The mini-bar Stop and Esc both stopped the run.
  - TOURIST SPECIAL (10002) is listed in the panel.
- **Not established:** live seat selection, Continue and checkout. These were deliberately not run because they hold
  real seats; they are covered by the mock. Eid load and ticket issuance are also not established.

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
