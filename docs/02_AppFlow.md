# 02 · App Flow — v1.0.0-beta.1

How the views, the run state machine, Auto Retry and recovery fit together. Data shapes: [05_Schema](05_Schema.md).

## 1. Who owns what

```
 Side Panel (sidepanel.html)          Background service worker            Railway tab (content scripts)
 ───────────────────────────          ─────────────────────────            ─────────────────────────────
 view + input only                    per-tab side panel enablement        engine + adapter + run state (owner)
 port "rar-sp-view" ⇄ tab ───────────────────────────────────────────────▶ view bridge (state out, actions in)
 port "rar-sp" ─────────────────────▶ open-panel registry (memory+session)
                                      run lock, navigation resume,  ◀───── acquire/heartbeat/navigate/claim…
                                      run status, timing (unchanged)
```

The Run controller exists **only** in the page. The side panel never clicks the site and never talks to the engine
directly; it sends allow-listed actions that press the same (hidden) in-page controls, so validation, disabled states
and safety checks are exactly those of v0.9.4.

## 2. View modes of one railway tab

| Mode | When | Page shows | Side panel shows |
|---|---|---|---|
| `inpage` | side panel closed (or browser without `sidePanel`) | classic panel (mini bar / bottom sheet) | — |
| `side` | side panel connected, Floating Mode off | status chip only | full controls |
| `floating` | side panel connected, Floating Mode on | classic panel | notice + "Side Panel-এ ফেরান" |
| `pending-side` | page just loaded and the background says a side panel is open for this tab | status chip (no flash of the classic panel) | reconnecting |

Transitions:

```
inpage ──(panel connects)──▶ side ──(Floating on)──▶ floating ──(Side Panel-এ ফেরান)──▶ side
side/floating ──(panel port closes)──▶ inpage            (run continues untouched)
page load + registry says open ──▶ pending-side ──(panel connects ≤ 4 s)──▶ side | (timeout) ──▶ inpage
```

## 3. Side panel lifecycle

1. Opened by the toolbar icon (`openPanelOnActionClick`) or `toggle-panel` (`sidePanel.open`, Chrome 116+).
2. Resolves its tab: the active tab of its window at load (tab-specific panel), never changes afterwards.
3. Connects `rar-sp` to the background (registry), then `rar-sp-view` to the tab. Receives a full `state`.
4. Renders; each user input → one `act` message; the page applies it and sends the next `state`.
5. Port to the tab drops (reload, Auto Retry search, navigation): keep the last state greyed, banner
   "পাতা load হচ্ছে…", reconnect with back-off 150 ms → 1 s until the tab answers or is closed.
6. Panel closed: ports close → background clears the registry → page returns to `inpage`.
7. Tab closed: background clears registry, lock, status and timing (as before); the panel shows "Tab বন্ধ হয়েছে".

## 4. Run state machine (unchanged phases, v0.9.4 names)

```
ready ─Run─▶ train_search ─▶ coach_scan ─▶ seat_selection ─▶ selection_confirmed ─▶ continue_dispatched ─▶ checkout_observed
  │  └Arm─▶ armed ─(release time)─▶ train_search                                 (OTP / passenger / payment: user)
  │
  ├─ retryable miss, nothing selected, no blocker, within limit ─▶ retry_wait ─(delay)─▶ train_search (fresh Search)
  ├─ tab hidden before any seat click (Auto Retry) ─▶ paused ─(visible)─▶ retry_wait(0)
  ├─ unconfirmed / refused seat while another is held ─▶ needs_user (never retried)
  ├─ blocker (login, OTP, terms, CAPTCHA/verification, queue, rate limit, dialog, error page) ─▶ error / needs_user
  ├─ Stop / Esc / shortcut / chip Stop / side panel Stop ─▶ cancelled
  └─ limit reached ─▶ error ("Auto Retry-এর সময়সীমা … শেষ")
```

`watching` (Live Watch) is removed in v1.0.

## 5. Auto Retry flow (v1.0)

```
attempt fails with retryable code (no_group, not_ready, seat_gone, redraw, seat_refused-safe)
  → nothing selected? no blocker? Continue not sent?           else → finish (error / needs_user)
  → slow = page load > 6 s, or train/class phase > 4 s, or code site_busy
  → delay = C.retryDelay(every, previous delay, slow)           every ≤ delay ≤ max(every, 15 s)
  → now − startedAt + delay > limit ?  → finish("সময়সীমা শেষ")
  → retry_wait countdown (Stop works) → navigate (lock.navigation carries plan.retry {attempt, startedAt, every, limit, delay})
  → new page: claim_navigation → same plan → execute
```

The limit (`plan.retry.limit`) is **always** set (10–120 min); the old "Stop না চাপা পর্যন্ত" is gone in every mode.

## 6. Errors and recovery

| Situation | Behaviour |
|---|---|
| Content script orphaned (extension reloaded) | Page panel/chip says "tab Refresh করুন"; side panel shows the same from the last state and disables controls. |
| Service worker restarted | Lock, navigation, run status, timing and the panel registry are in `storage.session`; the side panel's port drop makes it reconnect and re-register. |
| Side panel opened on a tab still loading | Reconnect loop; state appears when the content script is ready. |
| Legacy prefs with both strict+flexible | `policyReview`: the policy selector shows "— বেছে নিন —"; Run/Arm show the reason and do nothing. |
| Action from the side panel on a disabled control | Ignored by the page (same as a click on a disabled button). |
| Second side panel port for the same tab | The newer one wins; the older is disconnected (no duplicate controller). |
