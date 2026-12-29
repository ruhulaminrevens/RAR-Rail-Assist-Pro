# Security and scope boundary

## What the extension may do

- Read the rendered pages of `https://eticket.railway.gov.bd/*` and `https://train.shohoz.com/*` (top frame only).
- Click the site's own visible controls for: expanding a train, **Book Now**, choosing a coach, selecting seats, and
  **Continue Purchase**. It clicks only after the checks described in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
- Only if the user turns on the opt-in **সাইটের Disclaimer-এ I AGREE নিজে চাপুক** (default off): click the **I AGREE**
  button of the site's home-page Disclaimer for that user. Turning it on is the user's own acceptance of the site's terms.
- Only for Arm (when the Arm box is opened, and once 20–75 s before the release time): send up to 6 `HEAD` requests to the
  home page of the **same** official site, without cookies or cache, and read only the HTTP `Date` header to learn the
  site's clock. Nothing is sent in them, and no other header or body is read.
- Only in a window that the user linked to their own RAR Rail app account, by confirming it in the panel: ask
  `https://rail.freebangla.com/api/window/` for a Run or Stop, and report the version, the phase and message of the Run,
  whether the tab is visible, and held seat labels. The app can press only what the panel itself offers (Run, Arm, Stop),
  with the same checks. It can never turn on the disclaimer opt-in. The link ends from the panel or from the app.
- Move and resize its own browser window at the start of such a Run, so that several family windows stay visible.
- Store panel preferences in `chrome.storage.local` and run, timing and handoff state in `chrome.storage.session`.

## What it must never do

- Bypass, solve or automate CAPTCHA, Turnstile, queues, waiting rooms, verification, login or OTP.
- Use hidden, private or undocumented booking APIs, or make any network request of its own other than the clock reading
  and the app link above.
- Collect, store or transmit passwords, OTPs, passenger details, contact details or payment information.
- Accept any other notice, terms box or extra-charge dialog on the user's behalf, or submit payment.
- Run parallel bookings in the tabs of one account, or start more than four family IDs from the app at once. Several IDs
  together are the owner's decision of 28 December 2026: each is a family member's own account, in its own browser
  profile, signed in by that member and with their consent.

Manifest permissions are limited to `storage`, plus the two exact HTTPS host matches. `scripts/check.cjs` fails the build
if the permissions, hosts, `externally_connectable` or `web_accessible_resources` change.

## Reporting a problem

Report a security or privacy problem privately through the repository's **Security → Report a vulnerability** page. Do not
open a public issue for it. For ordinary bugs, open an issue. If you attach a *Save diagnostics* or *Save timing* JSON,
review it first: it can contain route, train, coach and seat details. It never contains passwords or OTPs.
