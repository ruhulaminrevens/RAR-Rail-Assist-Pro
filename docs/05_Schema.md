# 05 · Schema — storage, migration, messages (v1.0.0-beta.1)

No database. Two browser stores only: `storage.local` (preferences, survives restarts) and `storage.session` (run
coordination, cleared when the browser closes; readable by the worker and the side panel, not by content scripts).

## 1. `storage.local`

### `rarRailAuto2:<hostname>` — panel preferences (one per official host)

| Field | Type / values | Default | Notes |
|---|---|---|---|
| `prefsVersion` | `2` | — | set when v1.0 saves; absent = v0.9.x data |
| `trip` | `{from,to,date:'YYYY-MM-DD',className}` \| null | null | |
| `sourceTrip`, `template` | as v0.9.4 | | `template` may be null (default route, v0.9.4) |
| `trainId` | `'' \| /^\d{3,5}$/` | `''` | `''` = departure-time Auto |
| `timeSlot` | `'00-06' \| '06-12' \| '12-18' \| '18-24' \| ''` | `''` | |
| `count` | 1–4 | 2 | |
| `minCount`, `minRule` | as v0.9.4 | | |
| `coach` | `'auto' \| name` | `'auto'` | |
| `includeExtra`, `autoRetry`, `sound`, `autoAgree` | boolean | false, true, true, false | |
| `retryEvery` | 2 \| 3 \| 5 \| 10 (s) | 3 | |
| `retryLimit` | **10 \| 30 \| 60 \| 90 \| 120** (min) | **60** | v0.9.x `0` (unlimited) → 60 |
| `seatPolicy` | `'strict' \| 'normal' \| 'flexible'` \| null | `'normal'` | null only while `policyReview` |
| `policyReview` | boolean | false | true when both legacy flags were on; cleared when the user picks |
| `backups` | ≤ 2 × `{trainId, className}` | [] | |
| `coachFirst`, `coachSkip` | string ≤ 80 | '' | |
| removed on save | `strictRows`, `flexSeats`, `closeRows`, `watch`, `timingMode` | | read once for migration |

### Migration (`C.migratePolicy(stored)`, idempotent)

| Stored | Result |
|---|---|
| valid `seatPolicy` | kept; `policyReview` false |
| `strictRows:true`, `flexSeats:true` | `seatPolicy:null`, `policyReview:true` (Run/Arm refused until chosen) |
| `strictRows:true` only | `strict` |
| `flexSeats:true` only | `flexible` |
| neither | `normal` |

Policy → engine flags (`C.policyFlags`): strict → `{strictRows:true, flexSeats:false}`; normal → `{false,false}`;
flexible → `{false,true}`. For 1 seat, strict behaves as normal (the row limit applies to groups only).

### `rarRailAgree` — unchanged `{on, at}`.

### `rarPanelUi` — side panel view preferences (all hosts)

`{theme:'dark'|'light'|'system' (default 'dark'), mode:'side'|'floating' (default 'side')}`. Written by the side panel;
the content script reads `mode` (and listens to changes) to decide between chip and classic panel.

## 2. `storage.session`

| Key | Content | Writer |
|---|---|---|
| `railRunLock` | `{tabId, token, documentId, until, navigation?:{identity, plan, expires}}` | worker |
| `railRunStatus:<tabId>` | last terminal status | worker (from page) |
| `railTimingTab:<tabId>` | timing segments, pending Continue, expected seats, handoff | worker |
| `railSidePanel:<tabId>` | `{open:true, at}` while a side panel port for that tab is connected | worker |

`plan.retry` (inside `navigation.plan`, ≤ 4 KB total):
`{attempt:int≥1, startedAt:ms epoch, every:ms (2000–10000), limit:ms (600000–7200000, never 0), delay:ms (every…max(every,15000))}`.
`startedAt` is set once at the first attempt and copied unchanged to every later attempt; the deadline is
`startedAt + limit`.

Tab close removes that tab's lock (if owner), status, timing and panel keys.

## 3. Messages

### Content → worker (`runtime.sendMessage`, hosts allow-listed; unchanged + one)
`acquire`, `heartbeat`, `release`, `navigate`, `claim_navigation`, `run_status_get|save|clear`, `timing_*`,
`commands_get`, **`sp_status`** → `{ok:true, open:boolean}` (enables the panel for that tab as a side effect).

### Worker → content
`toggle` (toolbar, only where the side panel is unavailable), `command` (`run-now`, `stop-run`, `toggle-panel` fallback).

### Port `rar-sp` (side panel → worker)
- panel → worker: `{type:'bind', tabId}` once.
- Disconnect = panel closed → `railSidePanel:<tabId>` removed.

### Port `rar-sp-view` (side panel → content script of the bound tab)
Content → panel:
- `{type:'state', v:1, state}` where `state` =
  ```
  { version, retired:bool, mode:'side'|'floating', busy:bool, running:bool, atCheckout:bool,
    tone:'idle'|'go'|'wait'|'stop', phase, status, statusError:bool, retryInfo|null,
    checkout:{title,text}|null, explanation|null,
    controls:{ <id>: {value?, checked?, disabled, hidden, options?:[[value,label],…]} },
    texts:{ <id>: string }, hidden:{ <id>: bool },
    pressed:{ count:1–4, slot:string },
    checklist:[{state:'ok'|'bad'|'unk'|'info', label}], armOpen:bool, sound:bool }
  ```
- `{type:'alert', kind:'success'|'error'}` (the panel plays the tone; the page then does not).

Panel → content:
- `{type:'act', op:'set', id, value}` — ids: `date className train coach minCount seatPolicy includeExtra autoRetry
  sound autoAgree retryEvery retryLimit backup1 backup2 coachFirst coachSkip releaseDate releaseTime`.
- `{type:'act', op:'click', id}` — ids: `run stop arm read preview diagnostics timing reset`.
- `{type:'act', op:'press', id:'count'|'slot', value}`.
- `{type:'act', op:'arm', value:bool}` — open/close the Arm section (checklist + clock run only while open).
- `{type:'mode', value:'side'|'floating'}`; `{type:'hello'}` → full state.

Values: strings ≤ 120 chars; booleans for checkboxes; unknown ids/ops are ignored.
