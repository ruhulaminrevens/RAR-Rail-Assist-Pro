# Browser QA (side panel) — not part of `npm test`

`qa/run.sh` starts the **fictional** mock railway site (`mock-site.cjs`, live-shaped cards and seat maps; no real login,
ticket or payment) and drives a real Chromium with the unpacked extension (`sidepanel-e2e.cjs`). The side panel page is
opened in its own window with `?tab=<railway tab id>` because Playwright cannot drive the browser's side-panel container;
the worker's real `chrome.sidePanel` state is read directly.

| Scenario | Command | Checks |
|---|---|---|
| API | `qa/run.sh api SCEN=api` | per-tab enablement, global off, toolbar behaviour; reload shows the chip at once |
| Run | `qa/run.sh run SCEN=run SEQ=1` | Run from the side panel → seats → checkout card; page shows only the chip |
| Auto Retry | `qa/run.sh retry SCEN=retry SEQ=1 RELEASE_AFTER=2` | reloads keep the chip (no classic flash); panel reconnects |
| Stop | `qa/run.sh stop SCEN=stop SEQ=1 RELEASE_AFTER=9` | Esc in the panel during the retry wait; no further Search |
| Floating | `qa/run.sh floating SCEN=floating` | classic panel takes over; panel shows only the notice; back again |
| Close | `qa/run.sh close SCEN=close` | closing the panel restores the classic panel |
| Widths | `qa/run.sh w900 SCEN=run SEQ=1 WIDTH=900` (also 1000, 1093, `ZOOM=1.25`) | same seats at every width |
| Screens | `qa/run.sh shots SCEN=shots` | side panel at 360 / 420 / 480 px, dark and light |

Results of the beta run are recorded in [VALIDATION.md](../VALIDATION.md). Live-site behaviour is **not** covered here.
