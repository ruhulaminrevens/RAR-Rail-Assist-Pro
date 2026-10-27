# CLAUDE.md — working rules for RAR Rail Assist Pro

Read these before changing anything: [docs/01_PRD.md](docs/01_PRD.md), [02_AppFlow](docs/02_AppFlow.md),
[03_UI_Spec](docs/03_UI_Spec.md), [04_TRD](docs/04_TRD.md), [05_Schema](docs/05_Schema.md), [06_Plan](docs/06_Plan.md),
[SECURITY.md](SECURITY.md), [ARCHITECTURE.md](docs/ARCHITECTURE.md). The specs win over habits; if code and spec disagree,
fix one of them in the same change.

## Scope boundary (never change without the owner's explicit decision)
- No CAPTCHA / Turnstile / queue / OTP / login bypass; no hidden or private API; never use site config values (e.g. `bypassKey`).
- OTP, passenger information and payment are always the user's. Never enter passwords.
- No parallel seat clicks, multiple booking tabs or 0-ms refresh loops; Auto Retry is always bounded (≤ 120 min, ≥ 2 s).
- Never retry an ambiguous seat action that may already have succeeded (`ack_unknown`, refusal while seats are held).
- Keep "seat selected", "Continue dispatched", "checkout observed", "ticket issued" separate. No seat/speed guarantees.
- No new permission, host, `web_accessible_resources` or `externally_connectable` without updating SECURITY.md,
  04_TRD and `scripts/check.cjs` together.

## Architecture rules
- The engine and DOM adapter run only in the railway page. The side panel is a view: it sends allow-listed `act`
  messages to the page and renders `state`; it never touches the site.
- One Run controller per tab; the side panel and the classic panel are never both active.
- Seat ranking (`core.js` solo/family/flex) is proven on the owner's layouts — change it only with layout tests.
- Feature-detect browser APIs (`sidePanel`, `commands`, `documentId`); Firefox has no side panel.

## Workflow
1. Inspect code + spec → 2. smallest change → 3. tests (`npm test`, `npm run check`) → 4. docs → 5. mark the task in
   06_Plan.md DONE only after its verification passed. Never claim a test ran when it did not.
- Versions: `manifest.version` (numeric) + `version_name` (display) ; `package.json.version` = display version;
  `assistant.js` fallback = display version. `npm run check` enforces this.
- New behaviour needs a test that fails without it. Keep fixture tests, mock-browser runs and live-site checks clearly labelled.
- User-facing text: Bangla first, technical terms in English; never expose account names, phones or emails from screenshots.
- Keep every published release; v0.9.4 is the rollback for the beta.
