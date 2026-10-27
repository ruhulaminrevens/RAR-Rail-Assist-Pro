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
- Store panel preferences in `chrome.storage.local` and run, timing and handoff state in `chrome.storage.session`.
- v1.0: show its controls in the browser's own **Side Panel** on those two sites only. The side panel is an extension page
  that only displays the panel state and passes the user's own button presses to the page through an allow-listed
  message port; it never reads or clicks the site itself.

## What it must never do

- Bypass, solve or automate CAPTCHA, Turnstile, queues, waiting rooms, verification, login or OTP.
- Use hidden, private or undocumented booking APIs, or make any network request of its own other than the clock reading
  above.
- Collect, store or transmit passwords, OTPs, passenger details, contact details or payment information.
- Accept any other notice, terms box or extra-charge dialog on the user's behalf, or submit payment.
- Run parallel bookings across tabs or accounts, or retry without a time limit (Auto Retry stops after at most 120 minutes).

Manifest permissions are limited to `storage` and `sidePanel` (v1.0; no install warning), plus the two exact HTTPS host
matches (as content-script matches and as `host_permissions`, used only to enable the side panel on those tabs). `scripts/check.cjs` fails the build
if the permissions, hosts, `externally_connectable` or `web_accessible_resources` change.

## Reporting a problem

Report a security or privacy problem privately through the repository's **Security → Report a vulnerability** page. Do not
open a public issue for it. For ordinary bugs, open an issue. If you attach a *Save diagnostics* or *Save timing* JSON,
review it first: it can contain route, train, coach and seat details. It never contains passwords or OTPs.
