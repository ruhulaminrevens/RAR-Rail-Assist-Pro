# RAR Rail Assist Pro

[![CI](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/actions/workflows/ci.yml/badge.svg)](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/ruhulaminrevens/RAR-Rail-Assist-Pro?label=release)](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/latest)
![Manifest V3](https://img.shields.io/badge/Chrome%20%2F%20Edge-Manifest%20V3-0d5c43)
![Permission](https://img.shields.io/badge/permission-storage%20only-0d5c43)

বাংলাদেশ রেলওয়ের অফিসিয়াল টিকিট ওয়েবসাইটে পরিবারের জন্য **একই বগিতে পাশাপাশি সিট** খুঁজে নির্বাচন করতে সাহায্যকারী একটি personal browser extension (Chrome / Microsoft Edge)।

ট্রেন, class, বগি আর seat map এটা নিজে পড়ে নেয়। ২/৩/৪টি সিটের মধ্যে অন্তত একটা পাশাপাশি জোড়া রাখে। সিটগুলো একটা একটা করে, সাইটের নিজের button চেপে select করে, তারপর **Continue Purchase** পর্যন্ত নিয়ে যায়। OTP, যাত্রীর তথ্য আর payment সবসময় আপনি নিজে করবেন।

> **Disclaimer:** এই project বাংলাদেশ রেলওয়ে বা Shohoz-এর অফিসিয়াল কিছু নয়, তাদের সঙ্গে কোনো সম্পর্কও নেই। Extension শুধু সাইটে যে control দেখা যায় সেগুলোই ব্যবহার করে। সিট বা ticket পাওয়ার কোনো নিশ্চয়তা দেয় না।

---

## ⬇️ Download

| কী | Link |
|---|---|
| **সর্বশেষ extension (সরাসরি download)** | [**RAR-Rail-Assist-Pro-extension.zip**](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/latest/download/RAR-Rail-Assist-Pro-extension.zip) |
| নির্দিষ্টভাবে v0.5.2 | [RAR-Rail-Assist-Pro-v0.5.2-extension.zip](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/download/v0.5.2/RAR-Rail-Assist-Pro-v0.5.2-extension.zip) |
| সব release, release notes ও SHA-256 | [Releases page](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases) |
| পুরো source code (ZIP) | [main branch ZIP](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/archive/refs/heads/main.zip). এখানে extension থাকে `extension/` folder-এ। |

Release ZIP-এর root-এ `manifest.json` আছে। ফলে Extract করলে যে folder হয়, সেটাই সরাসরি "Load unpacked"-এ বেছে নেওয়া যায়। প্রতিটা release-এ `SHA256SUMS.txt` থাকে, তাই download করা file ঠিক আছে কিনা মিলিয়ে নিতে পারবেন।

## 🧩 ইনস্টল (Chrome / Edge)

1. উপরের link থেকে **RAR-Rail-Assist-Pro-extension.zip** download করুন।
2. ZIP-এ right-click করে **Extract All** দিন। Folder-টা একটা স্থায়ী জায়গায় রাখুন, যেমন `Documents\RAR-Rail-Assist-Pro`। Extension চলার সময় এই folder মুছবেন না।
3. Chrome-এ `chrome://extensions`, অথবা Edge-এ `edge://extensions` খুলুন।
4. **Developer mode** চালু করুন। পুরোনো RAR Rail Assist থাকলে আগে **Remove** করুন।
5. **Load unpacked** চাপুন এবং extract করা folder-টা বেছে নিন, যেটার ভেতরে `manifest.json` আছে।
6. Railway-র tab Refresh করুন। Panel-এ **Smart family booking · 0.5.2** লেখা দেখলে install ঠিক হয়েছে।

বিস্তারিত ধাপ, update, uninstall আর সাধারণ সমস্যার সমাধান: **[docs/INSTALL.md](docs/INSTALL.md)**।

> Chrome Web Store-এর বাইরের extension Chrome সরাসরি `.crx` হিসেবে install করতে দেয় না, তাই এখানে "Load unpacked" পদ্ধতি। Developer mode-এর সতর্কবার্তা দেখালে সেটা স্বাভাবিক, উপেক্ষা করতে পারেন।

## ✨ কী কী করে

- **Automatic detection:** সাইটের search result থেকে ট্রেন, class, বগির dropdown আর seat map পড়ে নেয়। আলাদা করে calibration লাগে না।
- **Family rule:** ২/৩/৪টি সিটের মধ্যে অন্তত ২টি পাশাপাশি, aisle-এর একই পাশে। বাকি সিট একই বগিতে কাছাকাছি। পাশাপাশি বোঝা হয় map-এর geometry দেখে; শুধু seat number ক্রমিক বলে পাশাপাশি ধরা হয় না।
- **Quantity fallback:** যেমন চাই ৪টি, কিন্তু কমপক্ষে ২টি হলেও চলবে। আগে সব বগিতে পুরো সংখ্যা খোঁজে, না পেলে অনুমোদিত সর্বোচ্চ সংখ্যা নেয় (৪ → ৩ → ২)। সিট কখনো একাধিক বগিতে ভাগ করে না।
- **Coach discovery:** বগির advertised count শুধু খোঁজার ক্রম ঠিক করে। আসল সিদ্ধান্ত হয় fresh map দেখে। XTR বগি default-এ বাদ থাকে; চাইলে একবার opt-in করে save করে রাখা যায়।
- **Safe sequential selection:** প্রতিবার click-এর আগে map নতুন করে পড়ে। সাইট আগের সিট নিশ্চিত করলে তবেই পরের সিটে click করে। শেষে সব selected সিট আর জোড়াটা আবার মিলিয়ে দেখে, তারপর **Continue Purchase** একবার চাপে।
- **Arm once:** নির্দিষ্ট Bangladesh সময়ে (২ ঘণ্টার মধ্যে) একবার fresh search করে Run চালায়।
- **Checkout reconciliation:** OTP-এর পাতায় Railway-র Journey Details-এর সিট আর Run-এর প্রত্যাশিত সিট মিলিয়ে দেখায়। না মিললে সতর্ক করে।
- **Stop / Esc, tab hidden stop, single active run lock** (একসঙ্গে শুধু একটা tab-এ Run চলবে)।
- **Timing ও Diagnostics export (JSON):** কোথায় কত সময় গেল, তা মাপার জন্য। এতে password বা OTP থাকে না।
- **Offline practice:** `START_HERE.html` → একটা কাল্পনিক সাইটে একই code চালিয়ে দেখা যায়।

## ▶️ ব্যবহার (সংক্ষেপে)

1. অফিসিয়াল সাইটে নিজে login করুন (English interface)।
2. From, To, তারিখ আর class দিয়ে সাধারণভাবে **Search Trains** দিন।
3. Panel-এ ট্রেন বাছুন। তারপর সিটের সংখ্যা (২/৩/৪) আর "কম পাওয়া গেলে কী করবেন" ঠিক করুন।
4. চাইলে আগে **সিট Preview** দেখুন। এতে কোনো click হয় না।
5. **এখন Run করুন** দিন, অথবা release-এর সময়ের জন্য **Arm once** করুন। Tab সামনে রাখুন আর PC-র clock synced রাখুন।
6. Checkout-এ পৌঁছালে OTP, যাত্রীর তথ্য আর payment নিজে সম্পন্ন করুন।

সম্পূর্ণ বাংলা ব্যবহার-নির্দেশিকা (family rule-এর উদাহরণ, fallback, status-এর অর্থ, সমস্যা হলে কী করবেন): **[docs/USER_GUIDE.bn.md](docs/USER_GUIDE.bn.md)**।

## 🛡️ যা কখনো করে না

- CAPTCHA, queue, verification, login বা OTP bypass করে না। এগুলো দেখলে থেমে যায় এবং আপনাকে জানায়।
- কোনো hidden বা private booking API ব্যবহার করে না; শুধু সাইটের দৃশ্যমান button আর dropdown।
- Payment, passenger information বা credential নেয় না, save-ও করে না। Network-এ কিছু পাঠায় না।
- একাধিক tab বা account থেকে একসঙ্গে booking করে না।
- Permission শুধু `storage`। শুধু `https://eticket.railway.gov.bd/*` আর `https://train.shohoz.com/*`-এ চলে।

বিস্তারিত: [SECURITY.md](SECURITY.md)।

## ⚠️ Known issues (v0.5.2)

| ID | কী হয় | এখনকার workaround |
|---|---|---|
| **M4** | Continue Purchase-এর পরে page বদলালে extension সফল run-কে "Tab আড়ালে গেছে" error হিসেবে save করতে পারে। কখনো run lock ~৩৫ সেকেন্ড আটকে থাকে। | সফল checkout-এর পরের ওই status উপেক্ষা করুন; Railway-র Journey Details-ই আসল। আবার Run দিলে "Another railway tab…" এলে ~৩৫ সেকেন্ড অপেক্ষা করুন, অথবা tab বন্ধ করে নতুন tab খুলুন। |
| **H1** | Arm-এর পরে search page খুব ধীরে load হলে resume window 90 সেকেন্ডের বদলে ~৩৫ সেকেন্ডে শেষ হয়ে যেতে পারে। | "resume window শেষ" দেখালে page load হওয়ার পর আবার Run দিন। |

পুরো তালিকা, প্রমাণ আর কোন version-এ ঠিক হবে: **[docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md)**। Seat click বা payment-এ এগুলোর কোনোটা ভুল action করায় না। Fix-গুলো v0.5.3-এর জন্য পরিকল্পিত।

## ✅ Validation status

- **129টি automated test pass** করে Node 20, 22 আর 24-এ (LinkeDOM synthetic DOM)। প্রতিটা push-এ GitHub Actions এগুলো আবার চালায়।
- `npm run check` চালায় JavaScript syntax, manifest, permission, host আর release allowlist-এর check।
- Headless Chromium-এ একটা কাল্পনিক mock site-এ পুরো flow চালানো হয়েছে: Run → সিট → Continue → checkout 3/3 (functional pass; M4 race পাওয়া গেছে)।
- **Live সাইট, Eid-এর ভিড়, আসল PC-তে কত ms লাগে বা ticket issue, এর কোনোটাই এই release-এ যাচাই করা হয়নি।** Audit: [docs/audit](docs/audit/README.md)।

## 🗂️ Project structure

```
extension/            Installable MV3 extension (Load unpacked this folder, or use the release ZIP)
  manifest.json       storage permission only; two exact HTTPS hosts
  core.js             Pure seat-selection logic: family pair, quantity fallback, time gate
  site-adapter.js     Reads the railway page: journey, trains, coaches, seat map, blockers, checkout
  engine.js           Booking sequence: train → class → coach discovery → sequential seats → Continue
  assistant.js        Panel UI (shadow DOM), Run/Arm/Stop, preview, diagnostics, timing export
  background.js       Service worker: single run lock, Arm navigation resume, timing/handoff store
  timing.js           Measurement recorder (instrumented time is NOT total extension time)
tests/                129 Node tests (node:test + LinkeDOM fixtures)
scripts/              check.cjs · benchmark.cjs · package.py (source ZIP) · package_extension.py (release ZIP)
practice/             Offline practice site that runs the same code on a fictional railway page
docs/                 User guide, install guide, architecture, known issues, audit, release notes
START_HERE.html       Offline entry page (practice + guides)
```

Module আর data flow-এর বিস্তারিত: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)।

## 🛠️ Development

এর জন্য Node.js 20 বা তার নতুন version লাগবে। Extension চালাতে Node, server বা API key কিছুই লাগে না; এগুলো শুধু test আর packaging-এর জন্য।

```bash
npm ci                                  # dev dependency: linkedom (tests only)
npm test                                # 129 tests
npm run check                           # syntax, manifest, permissions, allowlist
node scripts/benchmark.cjs              # synthetic DOM-read call counts (not live ms)
python3 scripts/package_extension.py    # dist/RAR-Rail-Assist-Pro-v<version>-extension.zip + SHA256SUMS.txt
```

Windows-এ `python3`-এর জায়গায় `python` লিখুন। Release কীভাবে বের হয় (manifest-এ নতুন version → `main`-এ push → GitHub Actions নিজেই tag আর Release বানিয়ে ZIP attach করে): [docs/RELEASING.md](docs/RELEASING.md)।

## 🧭 Roadmap

- **v0.5.3 (পরিকল্পিত):** M4 আর H1 fix, regression test সহ। এছাড়া checkout-এর বগির লেখা (L1), একই tab-এর lock বার্তা (L2), আর timing-এর ফাঁকগুলো পূরণ: settle, Continue dispatch, wake source।
- **পরে:** CPU hygiene (DOM read কমানো, wake coalescing)। Live timing-এর প্রমাণ দেখে coach switch আর settle-এর অপেক্ষা কমানো।
- Feature-এর প্রস্তাব (সিদ্ধান্ত বাকি): Arm-এর আগে readiness checklist, শব্দ দিয়ে alert, বগির অগ্রাধিকার তালিকা, ৪ সিটে দুই জোড়া, timing history।

## 📚 Documentation

| Document | বিষয় |
|---|---|
| [docs/INSTALL.md](docs/INSTALL.md) | Install, update, uninstall, troubleshooting |
| [docs/USER_GUIDE.bn.md](docs/USER_GUIDE.bn.md) | সম্পূর্ণ বাংলা ব্যবহার-নির্দেশিকা (v0.5.2) |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Modules, run lifecycle, lock/handoff, storage keys |
| [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) | Known issues, workarounds, planned fixes |
| [docs/audit/README.md](docs/audit/README.md) | v0.5.2 audit summary + full PDF |
| [docs/RELEASING.md](docs/RELEASING.md) | Release checklist |
| [CHANGELOG.md](CHANGELOG.md) | Version history |
| [VALIDATION.md](VALIDATION.md) | Test and validation evidence |
| [SECURITY.md](SECURITY.md) | Scope boundary and how to report a problem |

## 🔒 Privacy

আপনার journey-র পছন্দগুলো শুধু আপনার browser-এর `chrome.storage.local`-এ থাকে। Run lock, run status আর timing থাকে `chrome.storage.session`-এ, যা browser বন্ধ করলে মুছে যায়। Extension কোথাও কিছু পাঠায় না। Diagnostics বা Timing export-এ route, train, coach আর seat-এর তথ্য থাকতে পারে, তাই কাউকে শেয়ার করার আগে দেখে নিন।

## 📄 License

এখনো কোনো open-source license যোগ করা হয়নি, তাই default হিসেবে সব স্বত্ব owner-এর (all rights reserved)। ব্যবহার বা বিতরণের অনুমতির জন্য owner-এর সঙ্গে যোগাযোগ করুন।

---

### English summary

RAR Rail Assist Pro is a personal Manifest V3 extension for Chrome and Edge that helps a family book seats together on the official Bangladesh Railway e-ticket site. It detects the train, class, coach and seat map automatically. It picks 2–4 seats in one coach with at least one geometrically adjacent pair, falling back to an authorised smaller count when needed. It clicks the site's own controls one seat at a time with fresh verification before each click, then presses **Continue Purchase** once. OTP, passenger details and payment always stay with the user. It requests only the `storage` permission and runs only on the two official hosts. It never bypasses CAPTCHA, queues or verification, and it makes no network calls of its own.

**Download:** [latest extension ZIP](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/latest/download/RAR-Rail-Assist-Pro-extension.zip). Extract it, open `chrome://extensions` (or `edge://extensions`), turn on Developer mode, click **Load unpacked** and select the extracted folder.

Not affiliated with Bangladesh Railway or Shohoz. No guarantee of seat or ticket availability. v0.5.2 has known issues; see [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md).
