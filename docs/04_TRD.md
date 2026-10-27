# 04 · Technical Requirements — v1.0.0-beta.1

Existing module details (engine, adapter, safety gates): [ARCHITECTURE.md](ARCHITECTURE.md). This document fixes the
technical rules for v1.0 and what changes.

## 1. Locked stack

- Manifest V3, plain JavaScript, **no build step, no runtime dependency**. Dev-only: `linkedom` 0.18.13 (tests).
- Node ≥ 20 for tests (`node --test`), Python 3 standard library for packaging.
- Content scripts (order fixed): `timing.js → core.js → site-adapter.js → engine.js → assistant.js`.
- New extension pages: `sidepanel.html` + `sidepanel.css` + `sidepanel.js` (no inline script; MV3 CSP).

## 2. Browser APIs and permissions

| Item | Value | Why |
|---|---|---|
| `permissions` | `storage`, `sidePanel` | prefs/locks; native side panel. `sidePanel` has no install warning. |
| `host_permissions` | the two railway origins | lets the worker read railway tab URLs to enable the panel per tab; same hosts as the content scripts (no new warning). |
| `side_panel.default_path` | `sidepanel.html` | panel page; globally **disabled**, enabled per railway tab |
| `chrome.sidePanel.setOptions({tabId, path, enabled})` | Chrome 114+ | per-tab enablement |
| `chrome.sidePanel.setPanelBehavior({openPanelOnActionClick:true})` | 114+ | toolbar icon opens the panel |
| `chrome.sidePanel.open({tabId})` | 116+, user gesture | `toggle-panel` shortcut |
| `chrome.sidePanel.close({tabId})` | 141+ | shortcut toggles closed (feature-detected) |
| `runtime.connect` / `tabs.connect` ports | all | registry + view bridge; disconnect = panel closed or page gone |
| Firefox | no `sidePanel` | `package_firefox.py` strips `side_panel`, `sidePanel`, `version_name`; in-page panel only |

Every lifecycle API is feature-detected (`api.sidePanel?.open`, `?.close`, `?.setPanelBehavior`).

## 3. Components

| File | v1.0 responsibility |
|---|---|
| `background.js` | + per-tab panel enablement (install/startup scan, `tabs.onUpdated`, content hello), + open-panel registry (`rar-sp` ports → memory set + `railSidePanel:<tabId>` in session), + `sp_status` reply, + `toggle-panel` opens/closes the side panel where supported. All v0.9.4 lock/timing/status logic unchanged. |
| `assistant.js` | + view bridge (`rar-sp-view` port: validated sender, single port, state snapshot out, allow-listed actions in), + status chip, + view modes (inpage/side/floating/pending-side), + seat policy + migration, + bounded adaptive retry, − Live Watch remnants. |
| `core.js` | + pure helpers: `seatPolicy`, `policyFlags`, `migratePolicy`, `retryLimitMinutes`, `retryDelay`, `explainSeats`. Ranking functions unchanged. |
| `engine.js` | − Live Watch (`watch`, `watchable`, `WATCH_*`). Seat ranking, gates, click lifecycle unchanged. Plan flags `strictRows`/`flexSeats` still consumed (derived from the policy). |
| `site-adapter.js` | `blocker()` also stops on rate-limit text ("rate limit", "too many attempts"). |
| `timing.js` | − `watch_ms`. |
| `sidepanel.js` | Pure view: render `state`, send `act`, reconnect, theme, Floating toggle, sound. No site access. |

## 4. Secure messaging

- Background accepts content messages only from the two HTTPS hosts with a real `sender.tab.id` (unchanged). `sp_status`
  is added to the allow-list.
- `rar-sp` port (panel → background): accepted only when `port.sender.id === runtime.id` and `port.sender.url` is this
  extension's `sidepanel.html`; first message `{type:'bind', tabId:int}`.
- `rar-sp-view` port (panel → page): the content script accepts it only when `sender.id === runtime.id` and `sender.url` starts
  with `runtime.getURL('sidepanel.html')` (a content script's sender URL is always the web page, never this one). Newer port replaces older.
- Actions are allow-listed by control id and op; values are type-checked and length-limited; a disabled control ignores
  them. No eval, no HTML from messages (`textContent` only).
- No credentials, personal data or diagnostics leave the page through the bridge: the state carries only panel texts and
  control values that the in-page panel already shows.

## 5. Performance

- State snapshots are coalesced (one per animation frame, ≤ 1 per 50 ms) and sent only while a panel is connected;
  identical snapshots are not re-sent. The page's existing bounded scan (≤ 1 per 250 ms) is unchanged.
- The side panel re-renders only changed nodes and never overwrites a focused input.
- Engine timing is unaffected: the bridge does no work inside a click guard; panel actions are queued like user clicks.

## 6. Constraints

- The engine must stay in the page (DOM access); the side panel cannot run or speed up booking steps.
- The side panel narrows the page viewport. Seat choice uses relative geometry (ratios of seat size and pitch), so the
  same map at another width/zoom must choose the same seats (tested by scaling; live check on the owner's PC pending).
- `sidePanel.open()` needs a user gesture; the panel cannot open itself on page load.
- Width and left/right side are the user's browser settings (Chrome min ≈ 360 px); the extension cannot set them.
- Version: Chromium needs a numeric `version`; the beta ships `version: 0.99.1`, `version_name: 1.0.0-beta.1`. Final
  v1.0.0 (> 0.99.1) upgrades it. Firefox/AMO gets `0.99.1` (no `version_name`).
