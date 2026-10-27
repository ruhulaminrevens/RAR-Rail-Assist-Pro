# RAR Rail Assist Pro

[![CI](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/actions/workflows/ci.yml/badge.svg)](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/ruhulaminrevens/RAR-Rail-Assist-Pro?label=release)](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/latest)
![Manifest V3](https://img.shields.io/badge/Chrome%20%2F%20Edge-Manifest%20V3-0d5c43)
![Permissions](https://img.shields.io/badge/permissions-storage%20%2B%20sidePanel-0d5c43)
![Beta](https://img.shields.io/badge/next-v1.0.0--beta.1%20Side%20Panel-b77900)

বাংলাদেশ রেলওয়ের অফিসিয়াল টিকিট ওয়েবসাইটে পরিবারের জন্য **একই বগিতে পাশাপাশি সিট** খুঁজে নির্বাচন করতে সাহায্যকারী একটি personal browser extension (Chrome / Microsoft Edge)।

**v1.0.0-beta.1 থেকে** Chrome / Edge-এ এর controls browser-এর নিজের **Side Panel**-এ বসে; পাতায় থাকে শুধু ছোট একটা status chip। (Firefox-এ আগের মতো পাতার ভেতরের panel।)

ট্রেন, class, বগি আর seat map এটা নিজে পড়ে নেয়। একই বগিতে সবচেয়ে বেশি পাশাপাশি আর কাছাকাছি ২/৩/৪টি সিট বাছে। সিটগুলো একটা একটা করে, সাইটের নিজের button চেপে select করে, তারপর **Continue Purchase** পর্যন্ত নিয়ে যায়। সিট না পেলে চাইলে fresh Search করে বারবার চেষ্টা করে (Auto Retry), যতক্ষণ না পাওয়া যায়, আপনি Stop চাপেন, বা আপনার বাছা সর্বোচ্চ সময় (১০–১২০ মিনিট) শেষ হয়। OTP, যাত্রীর তথ্য আর payment সবসময় আপনি নিজে করবেন।

> **Disclaimer:** এই project বাংলাদেশ রেলওয়ে বা Shohoz-এর অফিসিয়াল কিছু নয়, তাদের সঙ্গে কোনো সম্পর্কও নেই। Extension শুধু সাইটে যে control দেখা যায় সেগুলোই ব্যবহার করে। সিট বা ticket পাওয়ার কোনো নিশ্চয়তা দেয় না।

---

## ⬇️ Download

| কী | Link |
|---|---|
| 🧪 **Beta: v1.0.0-beta.1 (Side Panel)** | [RAR-Rail-Assist-Pro-v1.0.0-beta.1-extension.zip](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/download/v1.0.0-beta.1/RAR-Rail-Assist-Pro-v1.0.0-beta.1-extension.zip) · Firefox: [RAR-Rail-Assist-Pro-v1.0.0-beta.1-firefox.zip](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/download/v1.0.0-beta.1/RAR-Rail-Assist-Pro-v1.0.0-beta.1-firefox.zip) · [notes](docs/release-notes/v1.0.0-beta.1.md). Beta: আসল সাইটে যাচাই বাকি; সমস্যা হলে v0.9.4-এ ফিরুন। |
| **সর্বশেষ stable (সরাসরি download)** | [**RAR-Rail-Assist-Pro-extension.zip**](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/latest/download/RAR-Rail-Assist-Pro-extension.zip) |
| নির্দিষ্টভাবে v0.9.4 (stable, beta-র rollback) | [RAR-Rail-Assist-Pro-v0.9.4-extension.zip](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/download/v0.9.4/RAR-Rail-Assist-Pro-v0.9.4-extension.zip) |
| Android ফোন (Firefox) | [RAR-Rail-Assist-Pro-v0.9.4-firefox.zip](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/download/v0.9.4/RAR-Rail-Assist-Pro-v0.9.4-firefox.zip): Mozilla দিয়ে sign করিয়ে install; ধাপ [docs/FIREFOX_ANDROID.bn.md](docs/FIREFOX_ANDROID.bn.md) |
| আগের version (rollback) | [v0.9.3](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/tag/v0.9.3) · [v0.9.2](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/tag/v0.9.2) · [v0.9.1](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/tag/v0.9.1) · [v0.9.0](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/tag/v0.9.0) · [v0.8.2](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/tag/v0.8.2) · [v0.8.1](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/tag/v0.8.1) · [v0.8.0](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/tag/v0.8.0) · [v0.7.3](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/tag/v0.7.3) · [v0.7.2](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/tag/v0.7.2) · [v0.7.1](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/tag/v0.7.1) · [v0.7.0](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/tag/v0.7.0) · [v0.6.1](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/tag/v0.6.1) · [v0.6.0](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/tag/v0.6.0) · [v0.5.2](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/tag/v0.5.2) |
| সব release, release notes ও SHA-256 | [Releases page](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases) |
| পুরো source code (ZIP) | [main branch ZIP](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/archive/refs/heads/main.zip). এখানে extension থাকে `extension/` folder-এ। |

> Repo private থাকলে এই link-গুলো শুধু GitHub-এ login করা আর access থাকা account থেকে কাজ করে; অন্যদের জন্য 404 দেখায়।

Release ZIP-এর root-এ `manifest.json` আছে। ফলে Extract করলে যে folder হয়, সেটাই সরাসরি "Load unpacked"-এ বেছে নেওয়া যায়। প্রতিটা release-এ `SHA256SUMS.txt` থাকে, তাই download করা file ঠিক আছে কিনা মিলিয়ে নিতে পারবেন।

## 🧩 ইনস্টল (Chrome / Edge)

1. উপরের link থেকে **RAR-Rail-Assist-Pro-extension.zip** download করুন।
2. ZIP-এ right-click করে **Extract All** দিন। Folder-টা একটা স্থায়ী জায়গায় রাখুন, যেমন `Documents\RAR-Rail-Assist-Pro`। Extension চলার সময় এই folder মুছবেন না।
3. Chrome-এ `chrome://extensions`, অথবা Edge-এ `edge://extensions` খুলুন।
4. **Developer mode** চালু করুন। Original RAR Rail Assist থাকলে সেটা বন্ধ (toggle off) করুন; দুটো একসাথে চালু থাকলে একই tab-এ দুটো panel আসবে। Original-এর settings Pro-তে নিজে থেকে আসে না।
5. **Load unpacked** চাপুন এবং extract করা folder-টা বেছে নিন, যেটার ভেতরে `manifest.json` আছে।
6. Railway-র tab Refresh করুন। Beta-তে toolbar-এর সবুজ train icon চাপলে **Side Panel** খুলবে, তাতে **Pro · Smart family booking · 1.0.0-beta.1** দেখলে install ঠিক হয়েছে (stable 0.9.4-এ পাতার ভেতরে panel আসে)।

**আগের version থেকে update:** নতুন ZIP-এর সব file আগের extension folder-এ বসিয়ে দিন (replace)। তারপর `chrome://extensions`-এ RAR Rail Assist-এর **↻ Reload** চাপুন, আর Railway tab Refresh করুন। এভাবে আপনার saved পছন্দগুলো থেকে যায়।

বিস্তারিত ধাপ, update, uninstall আর সাধারণ সমস্যার সমাধান: **[docs/INSTALL.md](docs/INSTALL.md)**।

> Chrome Web Store-এর বাইরের extension Chrome সরাসরি `.crx` হিসেবে install করতে দেয় না, তাই এখানে "Load unpacked" পদ্ধতি। Developer mode-এর সতর্কবার্তা দেখালে সেটা স্বাভাবিক, উপেক্ষা করতে পারেন।

## ✨ কী কী করে

**v1.0.0-beta.1: Native Side Panel Edition (beta)**
- **Side Panel:** Chrome / Edge-এর নিজের Side Panel-এ সব control (Dark default, Light/System theme; 360–480 px চওড়ায় সাজানো)। শুধু Railway tab-এ খোলে; toolbar icon বা Alt+Shift+H। পাতায় শুধু ছোট status chip, Run চললে তাতে Stop। Auto Retry-এর reload-এ panel নিভে যায় না, আগের অবস্থা দেখিয়ে আবার যুক্ত হয়। **Floating mode** দিলে পাতার ভেতরের পুরোনো panel। দুটো panel কখনো একসাথে চালু থাকে না।
- **সিটের নীতি:** দুটো আলাদা option-এর (শুধু কাছের সারি / flexible) জায়গায় একটা পছন্দ: **কড়া · স্বাভাবিক (default) · নমনীয়**। সিট বাছাইয়ের নিয়ম আগের মতোই; আগে দুটো একসাথে চালু থাকলে একবার বেছে নিতে বলে।
- **কেন এই সিট:** ফলাফলে বগি, সিট, জোড়া, সারির অবস্থা আর কোন নীতিতে নেওয়া হলো।
- **Auto Retry সবসময় সীমিত:** 10/30/60/90/120 মিনিট (default 60), Auto (ছাড়ার সময়) mode-এও। সাইট ধীর হলে বিরতি নিজে বাড়ে (আপনার বাছা সময়ের কম কখনো নয়, সর্বোচ্চ ১৫ সেকেন্ড), ঠিক হলে আবার কমে। "Rate limit / too many attempts" দেখলেও থামে।
- খোলা map-এ নজর (Live Watch)-এর পুরোনো code পুরো সরানো হয়েছে।

**v0.9.4: ফোনে Auto Retry-এর fix** — address bar-এ search route না দেখালেও (ফোনের Firefox) fresh Search সাইটের সাধারণ route-এ হয়।

**v0.9.3: ফোনের Firefox build**
- Android ফোনের Firefox-এর জন্য আলাদা package (একই code); ফোনে panel নিচে ছোট bar। Mozilla দিয়ে একবার sign করাতে হয়: [docs/FIREFOX_ANDROID.bn.md](docs/FIREFOX_ANDROID.bn.md)।
- দূরের সারিসহ group পেলে বাড়তি বগি যাচাইয়ে কম-সিটের বগি আর খোলে না; OTP ধাপে checkout card পরিষ্কার বার্তা দেয়।

**v0.9.2: সিট পাওয়ার সম্ভাবনা বাড়ান (flexible, ঐচ্ছিক)**
- চালু করলে: ১ সিটে সামনের ও পেছনের সারি পুরোপুরি বাদ; ২/৩/৪ সিটে ওই সারির সিট শুধু পাশাপাশি জোড়া হলে; ৪ সিটে কোনো জোড়া না থাকলে একই বগির সবচেয়ে ভালো আলাদা ৪টি সিট। ২/৩ সিটে জোড়া অবশ্যই লাগে।
- "খোলা map-এ নজর" panel থেকে বাদ; পছন্দমতো সিট না থাকলে সঙ্গে সঙ্গে fresh Search।

**v0.9.1: জোড়া-সারির সিট আগে**
- ১টি সিট: জোড়া-সারির (২-সিটের দিকের) সিট, মাঝের সিট নয়। ২টি: জোড়া-সারির দুটোই। ৩টি: ৩-সিটের সারির পুরো তিনটা। ৪টি: জোড়া-সারির ২ কলাম × পরপর ২ সারি। না পেলে আগের নিয়মে।
- ২/৩/৪ সিটে অন্তত একটা পাশাপাশি জোড়া লাগবেই; বাকি সিট আগে কাছাকাছি সারিতে, না পেলে একই বগির যেকোনো জায়গায়। (কড়া নিয়ম চাইলে: আরও options → শুধু একই বা পাশের সারি।)

**v0.9.0: সাইটের নিজের নিয়ম মেনে, আরও দ্রুত (সাইটের public code পড়ে তৈরি; live-এ এখনো চালানো হয়নি)**
- **Token-এর অপেক্ষা:** BOOK NOW-এর পরে সাইটের নতুন verification token না আসা পর্যন্ত, আর সাইটের আগের সিট request চলতে থাকলে, সিটে click করে না (সর্বোচ্চ ১০ সেকেন্ড)।
- **Click-এর ফল সঙ্গে সঙ্গে বোঝে:** সাইট সিট ফিরিয়ে দিলে ২০ সেকেন্ড বসে থাকে না। প্রথম সিটে হলে, আর কিছু ধরা না থাকলে, একই map থেকে আবার বাছে। সাইট click না নিলে একবার আবার click করে।
- **খোলা map-এ নজর (Live Watch):** v0.9.2-এ panel থেকে বাদ দেওয়া হয়েছে।
- **একটাই tab:** সাইটের code-এ একাধিক tab ধরার error আছে; Railway সাইট একটাই tab-এ খোলা রাখুন।

**v0.8.2: Final release hardening (release audit F01–F08)**
- সিটে click পাঠানোর পরে সাইট নিশ্চিত না করলে আর নিজে থেকে নতুন Search হয় না; Run থেমে "আপনার ধাপ" দেখায়, পাতায় কী দেখা গেছে তা লেখে। (v0.8.1-এর "২০ সেকেন্ড পরে Auto Retry" নিয়ম বাদ।)
- BOOK NOW, ট্রেনের title বা সিটের বোতাম সাইট নতুন করে আঁকলে panel-এর আসল click-পথেও আবার খুঁজে নেয়।
- Map স্থির কিনা দেখে শুধু সিটের জায়গা আর আকার দিয়ে; রং বদলালে আর অপেক্ষা করে না, layout স্থির না হলে click করে না।
- বাদ পড়ার কারণ timing file-এ আর panel-এ পুরোটা থাকে; panel অনবরত বদলানো পাতাতেও refresh হয়; source package-এ সব guide আছে।

**v0.8.1: ভিড়ের সময়ের দুটো fix**
- সাইট BOOK NOW নতুন করে আঁকলে আর Run থামে না, বোতামটা আবার খুঁজে নেয়।
- সাইট প্রথম সিট নিশ্চিত করতে দেরি করলে ২০ সেকেন্ড অপেক্ষা করে। (তারপর Auto Retry চালানোর নিয়মটা v0.8.2-এ বাদ দেওয়া হয়েছে; উপরে দেখুন।)

**v0.8.0: Final upgrade**
- Audit-এর ১৪টি সমস্যা (F01–F14) ঠিক: click-এর ঠিক আগে যাচাই, বগি বদলের প্রমাণ, Stop-এর race, পুরো group-এর সারি, retry-এর সময়সীমা, ঘড়ির timeout ও মিল, checkout-এ ট্রেন/class/journey মেলানো ইত্যাদি।
- **১টি সিট**, আর ট্রেন না বাছলে **ছাড়ার সময় দিয়ে Auto** (12am–6am, 6am–12pm, 12pm–6pm, 6pm–12am; Stop না চাপা পর্যন্ত Retry)।
- **সারির আরাম:** একই মানের group-এ প্রথম/শেষ সারি ও বড় ফাঁকার পাশের সিট এড়ায়।
- **Arm সাইটের ঘড়ির মাপের ± সীমার মধ্যেও release-এর আগে Search দেয় না।** (মাপটা সাইটের `Date` header থেকে; booking server-এর ঘড়ির নিশ্চয়তা নয়।)
- **নতুন গোছানো glass panel:** status সবসময় উপরে, সিট সংখ্যা এক চাপে (1·2·3·4), laptop-এ scroll ছাড়াই মূল পছন্দ।

**v0.7.3: আসল সাইটে প্রথম পূর্ণ Run**
- v0.7.2 দিয়ে user-এর নিজের দুটো Run আসল সাইটে 4টি সিট একই বগিতে (GHA-51, 52, 53, 54) select করে **Continue Purchase** চেপেছে, তারপর সাইটের OTP Verification ধাপ এসেছে। সিট map খোলা থাকলে Run থেকে Continue 0.86 s; নতুন page-এ সাইটের ট্রেন তালিকা আসার পরে 1.4 s।
- ঠিক করা: সাইট Continue-এর পরে নতুন page load করে না, একই page-এ checkout route-এ যায়। তাই extension checkout-এর রেকর্ড (সফলতার শব্দ, checkout-এর সময়) রাখতে পারছিল না। এখন রাখে।

**v0.7.2 (জরুরি fix, আসল সাইটে ধরা পড়া)**
- সাইট ট্রেনের card প্রথমে বন্ধ (উচ্চতা 0) রাখে, পরে নিজে খোলে; ভেতরের BOOK NOW আগেই তৈরি থাকে। v0.7.1 পর্যন্ত extension বন্ধ card-কে খোলা ভেবে লুকানো BOOK NOW-এ click করতে গিয়ে থেমে যেত। এখন আগে card খোলে, খোলার animation শেষ হলে click করে। User-এর Save timing file দিয়ে কারণ নিশ্চিত করা।

**v0.7.1 (জরুরি fix, আসল সাইটে ধরা পড়া)**
- সাইটের উপরের স্থির header-এর নিচে BOOK NOW বা কোনো সিট ঢাকা পড়লে v0.7.0 "অন্য site element দিয়ে ঢাকা" বলে থেমে যেত। এখন বোতামটা পর্দার মাঝখানে এনে আবার যাচাই করে click করে। সত্যিকারের notice বা modal ঢেকে রাখলে আগের মতোই থামে।

**v0.7.0-এ নতুন**
- **Backup পছন্দ:** আরও দুটো ট্রেন·class (২য় ও ৩য় পছন্দ)। প্রথমটায় না পেলে একই result page-এ ক্রমে এগুলো দেখে; কোথাও না পেলে তবেই নতুন Search। কোনটায় পাওয়া গেল, সফল বার্তায় লেখা থাকে।
- **বগির অগ্রাধিকার:** "আগে দেখুন" তালিকার বগি আগে দেখে; "বাদ দিন" তালিকার বগি Auto-তে দেখেই না।
- **Arm সাইটের ঘড়িতে:** Arm-এর ঘর খুললে একই রেলওয়ে সাইটের `Date` header থেকে সাইটের সময় মাপে (৬টা ছোট HEAD request, cookie ছাড়া)। Checklist-এ দেখায় PC কত সেকেন্ড এগিয়ে বা পিছিয়ে। Release-এর আগে আরেকবার মাপে।
- **সময়ের হিসাব panel-এ:** Run শেষে দেখায় ট্রেন ও class, seat map, বগি যাচাই, সিট select আর মোট কত সময় লেগেছে; Auto Retry-এর প্রতিটা চেষ্টায় আর checkout card-এও।
- **Keyboard shortcut:** Alt+Shift+R = Run, Alt+Shift+S = Stop, Alt+Shift+H = panel দেখান/লুকান। Help অংশে Chrome-এর আসলে বসানো key দেখায়।
- **ঠিক করা:** login থাকলেও Arm checklist-এ "Login নিশ্চিত করা যায়নি" দেখানো; timing export-এর খালি observer field (I1)।

**v0.6.1-এ নতুন (আসল সাইটে চালিয়ে যাচাই করা)**
- **সিট না পেলে সঙ্গে সঙ্গে আবার খোঁজে:** কোনো class-এ online টিকিট 0 হলে, বা দরকারের চেয়ে কম দেখালে, ট্রেনের card থেকেই সঙ্গে সঙ্গে বোঝে। তারপর Auto Retry-এর সময় শেষে fresh Search দেয়। আগে প্রতিবার ২৫ সেকেন্ড আটকে থাকত। আসল সাইটে একটা চক্র ~৪.৭ সেকেন্ড (৩ সেকেন্ড অপেক্ষাসহ)।
- **Tab লুকালে বিরতি:** Auto Retry চলার সময় অন্য tab-এ গেলে Run বন্ধ হয় না, থেমে অপেক্ষা করে। কোনো click বা search করে না। Tab-এ ফিরলেই আবার খোঁজে। সিটে click হয়ে যাওয়ার পরে tab লুকালে আগের মতোই থামে।
- **I AGREE (ঐচ্ছিক, default বন্ধ):** চালু করলে সাইটের home page-এর Disclaimer-এর I AGREE extension নিজে চাপে। অন্য কোনো notice, OTP, CAPTCHA, charge বা payment-এ কখনো নয়।
- **পুরো সংখ্যা, সব একই বগিতে (default):** ৪টি চাইলে ৪টিই, একই বগিতে। আগে একই বা পাশের সারিতে খোঁজে; v0.9.1 থেকে না পেলে একটা জোড়াসহ বগির যেকোনো জায়গায় নেয় (কড়া নিয়ম ঐচ্ছিক)। কম নিতে চাইলে panel থেকে বদলাতে হয়।
- **Icon, ৫ অঙ্কের ট্রেন (যেমন 10002), login-এর পরে পুরোনো "login করুন" বার্তা না থাকা, আর extension Reload-এর পরে পুরোনো tab-এ error না জমা।**

**v0.6.0-এ নতুন**
- **নতুন panel:** উপরে signal-বাতির status board। সবুজ মানে চলছে বা সফল, হলুদ মানে অপেক্ষা বা Auto Retry, লাল মানে থেমেছে। সিটের সংখ্যা বাছা যায় সিটের ছবিওয়ালা বোতাম দিয়ে। Light/Dark mode আর পড়ার মতো Bangla লেখার আকার।
- **Auto Retry:** লক্ষ্য অনুযায়ী সিট একই বগিতে না পেলে কয়েক সেকেন্ড অপেক্ষা করে fresh Search দেয়, তারপর আবার খোঁজে। এভাবে চলে যতক্ষণ না পাওয়া যায়, Stop/Esc চাপা হয়, বা আপনার বাছা সময়সীমা শেষ হয়। কোনো সিট select হয়ে গেলে বা সাইটে login, notice, queue বা verification দেখালে কখনো retry করে না।
- **আরও ভালো সিট:** একই বগিতে যত বেশি পাশাপাশি জোড়া আর যত কাছাকাছি সম্ভব, সেই group বাছে। যেমন ৪ সিটে সামনে-পেছনে দুই জোড়া (2+2), আর ৩ সিটে সারির পুরো ৩-সিট block।
- **দ্রুত বগি যাচাই:** বগি বদলের পরে fixed অপেক্ষার বদলে map স্থির হলেই এগোয় (~৮০ ms)। সন্দেহজনক map-এ অপেক্ষাও কম। খালি সিট বেশি দেখানো বগি আগে দেখে।
- **Arm checklist ও alert:** Arm-এর আগে journey, ট্রেন, সময় আর সাইটের অবস্থা যাচাই করে। সিট পেলে বা Run থামলে ছোট শব্দ বাজে আর tab-এর নামে চিহ্ন বসে।
- **Reliability fix:** Continue-এর পরে আর ভুল "Tab আড়ালে গেছে" দেখায় না, আর run lock আটকে থাকে না (M4)। Arm-এর ৯০ সেকেন্ডের resume window ঠিক থাকে (H1)। Checkout-এ বগির নাম ঠিক দেখায় (L1)।

**মূল সুবিধা**
- **Automatic detection:** সাইটের search result থেকে ট্রেন, class, বগির dropdown আর seat map পড়ে নেয়। আলাদা করে calibration লাগে না।
- **Family rule:** ২/৩/৪টি সিটের মধ্যে অন্তত ২টি পাশাপাশি, aisle-এর একই পাশে, বাকিগুলো একই বগিতে। পাশাপাশি বোঝা হয় map-এর geometry দেখে; শুধু seat number ক্রমিক বলে পাশাপাশি ধরা হয় না।
- **Quantity fallback:** যেমন চাই ৪টি, কিন্তু কমপক্ষে ২টি হলেও চলবে। পুরো সংখ্যা না পেলে অনুমোদিত সর্বোচ্চ সংখ্যা নেয় (৪ → ৩ → ২)। সিট কখনো একাধিক বগিতে ভাগ করে না।
- **Safe sequential selection:** প্রতিবার click-এর আগে map নতুন করে পড়ে। সাইট আগের সিট নিশ্চিত করলে তবেই পরের সিটে click করে। শেষে সব selected সিট আর জোড়াটা আবার মিলিয়ে দেখে, তারপর **Continue Purchase** একবার চাপে।
- **Arm once:** নির্দিষ্ট বাংলাদেশ সময়ে (২ ঘণ্টার মধ্যে) fresh Search করে Run চালায়। Auto Retry চালু থাকলে release-এর পরেও চেষ্টা চালিয়ে যায়।
- **Checkout reconciliation:** OTP-এর পাতায় Railway-র Journey Details-এর সিট আর Run-এর প্রত্যাশিত সিট মিলিয়ে দেখায়। না মিললে সতর্ক করে।
- **নিরাপত্তা:** Stop/Esc; tab লুকালে Auto Retry বিরতিতে যায়, আর সিট click শুরু হয়ে গেলে Run থামে; একসঙ্গে শুধু একটা tab-এ Run চলে।
- **Timing ও Diagnostics export (JSON):** কোথায় কত সময় গেল, তা মাপার জন্য। এতে password বা OTP থাকে না।
- **Offline practice:** `START_HERE.html` খুলে একটা কাল্পনিক সাইটে একই code চালিয়ে দেখা যায়।

## ▶️ ব্যবহার (সংক্ষেপে)

1. অফিসিয়াল সাইটে নিজে login করুন (English interface)। Disclaimer-এর I AGREE নিজে চাপুন, অথবা panel-এ ঐচ্ছিক "I AGREE নিজে চাপুক" চালু রাখুন।
2. From, To, তারিখ আর class দিয়ে সাধারণভাবে **Search Trains** দিন।
3. Panel-এ ট্রেন বাছুন আর সিটের বোতাম (২/৩/৪) চাপুন। চাইলে **Backup পছন্দ**-এ আরও দুটো ট্রেন·class, আর **বগির অগ্রাধিকার**-এ পছন্দের বা বাদ দেওয়ার বগি লিখুন। Default হলো **সব Nটিই লাগবে**: পুরো সংখ্যা, সবগুলো একই বগিতে। সিট কখনো দুই বগিতে ভাগ হয় না। পুরো সংখ্যা না পেলে কম নিতে রাজি থাকলে "কম পাওয়া গেলে" থেকে বেছে নিন।
4. **সিটের নীতি** বাছুন (কড়া / স্বাভাবিক / নমনীয়)। **না পেলে fresh Search করে আবার খুঁজুন** চালু রাখুন, আর চেষ্টার মাঝের সময় ও সর্বোচ্চ সময় (১০–১২০ মিনিট) ঠিক করুন।
5. চাইলে আগে **সিট Preview** দেখুন। এতে কোনো click হয় না।
6. **এখন Run করুন** দিন (বা Alt+Shift+R), অথবা release-এর জন্য **নির্দিষ্ট সময়ে চালান** খুলে checklist সবুজ হলে **Arm once** দিন। Arm সাইটের ঘড়ি মেপে সেই সময়ে চলে। Railway tab সামনে রাখুন (অন্য tab-এ গেলে Auto Retry বিরতিতে যায়)।
7. Checkout-এ পৌঁছালে OTP, যাত্রীর তথ্য আর payment নিজে সম্পন্ন করুন।

> **Auto Retry সম্পর্কে:** প্রতিটা চেষ্টায় সাইটে একটা সাধারণ Search page load হয়, আর দুই চেষ্টার মাঝে কমপক্ষে ২ সেকেন্ড বিরতি থাকে। আসল সাইটে ৩ সেকেন্ড বিরতিতে মোটামুটি প্রতি ৪–৫ সেকেন্ডে একবার search হয়। খুব ঘন ঘন search দিলে সাইট নিজের নিয়মে আপনাকে আটকে দিতে পারে। "Too many requests", queue বা verification দেখালে extension নিজেই থেমে যায়। প্রয়োজনের বেশি সময় চালু রাখবেন না।

সম্পূর্ণ বাংলা ব্যবহার-নির্দেশিকা (family rule-এর উদাহরণ, fallback, status-এর অর্থ, সমস্যা হলে কী করবেন): **[docs/USER_GUIDE.bn.md](docs/USER_GUIDE.bn.md)**।

## 🛡️ যা কখনো করে না

- CAPTCHA, queue, verification, login বা OTP bypass করে না। এগুলো দেখলে থেমে যায় এবং আপনাকে জানায়।
- কোনো hidden বা private booking API ব্যবহার করে না; শুধু সাইটের দৃশ্যমান button আর dropdown।
- Payment, passenger information বা credential নেয় না, save-ও করে না। নিজে থেকে network-এ যায় শুধু Arm-এর সময়, একই রেলওয়ে সাইটের ঘড়ি পড়তে: cookie ছাড়া `HEAD` request, শুধু `Date` header পড়ে।
- একাধিক tab বা account থেকে একসঙ্গে booking করে না। (সাইটের নিজের code-এ একাধিক tab ধরার error আছে; Railway সাইট একটাই tab-এ রাখুন।)
- Permission শুধু `storage` আর (v1.0) `sidePanel`। শুধু `https://eticket.railway.gov.bd/*` আর `https://train.shohoz.com/*`-এ চলে।

বিস্তারিত: [SECURITY.md](SECURITY.md)।

## ⚠️ Known issues

আসল সাইটে পাওয়া সমস্যাগুলো ঠিক হয়েছে: N1–N7 v0.6.1-এ, N8 (login থাকলেও checklist-এ "Login নিশ্চিত করা যায়নি") v0.7.0-এ, N9 (স্থির header-এর নিচে ঢাকা BOOK NOW) v0.7.1-এ, N10 (বন্ধ card-এর ভেতরের BOOK NOW) v0.7.2-এ, আর N11 (একই page-এ checkout route) v0.7.3-এ। v0.5.2-এর M4, H1, L1, L2, L3 ঠিক হয়েছিল v0.6.0-এ, আর I1 v0.7.0-এ। বাকি শুধু পর্যবেক্ষণের বিষয়: live site-এ seat map কোথায় render হয় (M3, diagnostics-এ দেখা যায়)। আসল সাইটে সিট select থেকে Continue পর্যন্ত এখন মাপা হয়েছে (v0.7.3-এর VALIDATION দেখুন); checkout card-এর সিট মেলানো live-এ এখনো যাচাই হয়নি। পুরো তালিকা আর প্রমাণ: **[docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md)**।

## ✅ Validation status

- **v1.0.0-beta.1: 384টি automated test pass**; Side Panel আসল Chromium-এ কাল্পনিক mock site-এ চালানো হয়েছে (Run → checkout, Auto Retry reload-এ chip, Stop, Floating, panel বন্ধ, 900–1366 px চওড়ায় একই সিট)। আসল সাইটে, Edge-এ আর ফোনে beta এখনো চালানো হয়নি। বিস্তারিত: [VALIDATION.md](VALIDATION.md)।
- **v0.9.4: 345টি automated test pass** করে Node 20, 22 আর 24-এ (LinkeDOM synthetic DOM)। এর মধ্যে আছে backup পছন্দ, বগির অগ্রাধিকার, সাইটের ঘড়ির হিসাব, shortcut, card দেখে "টিকিট নেই" বোঝা, tab লুকালে বিরতি, I AGREE opt-in, Auto Retry, M4/H1/L2 regression, 2+2 সিট বাছাই আর Arm checklist-এর test। প্রতিটা push-এ GitHub Actions এগুলো আবার চালায়।
- `npm run check` চালায় JavaScript syntax, manifest, permission, host, release allowlist, icon-এর আকার আর version-এর মিলের check।
- Chromium 141-এ একটা কাল্পনিক mock site-এ:
  - v0.9.0: সাইটের নিজের class নামসহ mock-এ token-এর দেরি (checkout 5.4 s; v0.8.2 একই অবস্থায় ২০ সেকেন্ড আটকে থাকত), সিট ফিরিয়ে দেওয়া (একই map থেকে আবার বাছাই, 4.0 s), আর নজরের সময় সিট খালি হওয়া (0.7–1.3 সেকেন্ডে select, একটাই Search)।
  - normal, stale-count আর ব্যস্ত page-এ পুরো flow চালানো হয়েছে।
  - v0.7.0: প্রথম পছন্দে 0 টিকিট থাকলে backup-এ নতুন Search ছাড়াই 1.5 s-এ checkout; সাইটের ঘড়ি PC থেকে +5 s / −3 s হলেও Arm সাইটের সময়ে চলেছে (9 / 75 ms পরে); আসল X11 key press-এ তিনটা shortcut কাজ করেছে।
  - Auto Retry সফল: দুবার সিট নেই, তৃতীয় চেষ্টায় পাওয়া গেছে।
  - টানা ২০টা Continue-এ কোনো false error বা আটকে থাকা lock নেই।
  - Light/Dark দুই mode-এই screenshot দেখা হয়েছে।
- **আসল সাইটে (v0.7.0, 13 Oct 2026):** backup তালিকায় search-এর সব ট্রেন·class এসেছে; সাইটের ঘড়ি "PC 0.9s এগিয়ে (±0.3s)", আলাদা HEAD request দিয়েও মিলেছে। User-এর নিজের Run-এ প্রথমবার BOOK NOW পর্যন্ত গিয়ে স্থির header-এর সমস্যা (N9) ধরা পড়ে, কোনো সিট select হয়নি; v0.7.1-এ ঠিক করা, আসল Chromium-এ একই অবস্থা বানিয়ে যাচাই করা।
- **আসল সাইটে (v0.6.1, 13 Oct 2026, নিজের login-এ, কোনো সিট select না করে):**
  - Disclaimer opt-in কাজ করেছে।
  - 0-টিকিট class-এ 200 সেকেন্ডে 43টা চেষ্টা হয়েছে, কোনো click হয়নি।
  - Tab লুকালে ~২ মিনিট বিরতি নিয়েছে, ফিরলে আবার শুরু করেছে।
  - Stop আর Esc কাজ করেছে।
  - 10002 তালিকায় এসেছে।
- **আসল সাইটে সিট select, Continue বা checkout ইচ্ছা করেই চালানো হয়নি।** এগুলো আসল সিট ধরে রাখে, তাই mock-এ যাচাই করা হয়েছে। Eid-এর ভিড় বা ticket issue যাচাই করা হয়নি। প্রমাণের বিস্তারিত: [VALIDATION.md](VALIDATION.md)। Audit: [docs/audit](docs/audit/README.md)।

## 🗂️ Project structure

```
extension/            Installable MV3 extension (Load unpacked this folder, or use the release ZIP)
  manifest.json       storage + sidePanel permissions; two exact HTTPS hosts; version 0.99.1 / version_name 1.0.0-beta.1
  icons/              Extension icons (16/32/48/128 px)
  core.js             Pure seat-selection logic: best family group (pairs, compactness), quantity fallback, time gate
  site-adapter.js     Reads the railway page: journey, trains, coaches, seat map, blockers, checkout
  engine.js           Booking sequence: targets (first choice + up to 2 backups) → train → class → coach discovery (priority, stability) → sequential seats → Continue; retryable error codes
  assistant.js        Panel UI (shadow DOM), Run/Arm/Stop, Auto Retry, backups, coach priority, site clock for Arm, run timing line, shortcuts
  background.js       Service worker: single run lock, Arm navigation resume, timing/handoff store, keyboard commands
  timing.js           Measurement recorder and phase summary (instrumented time is NOT total extension time)
  sidepanel.html/css/js  v1.0 native side panel: a view of the page's controller (state in, allow-listed actions out)
tests/                384 Node tests (node:test + LinkeDOM fixtures)
qa/                   Real-Chromium side panel QA on a fictional mock site (not part of npm test)
scripts/              check.cjs · benchmark.cjs · package.py (source ZIP) · package_extension.py (release ZIP)
practice/             Offline practice site that runs the same code on a fictional railway page
docs/                 01_PRD … 06_Plan (v1.0 specs), user guide, install guide, architecture, known issues, audit, release notes
START_HERE.html       Offline entry page (practice + guides)
```

Module আর data flow-এর বিস্তারিত: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)।

## 🛠️ Development

এর জন্য Node.js 20 বা তার নতুন version লাগবে। Extension চালাতে Node, server বা API key কিছুই লাগে না; এগুলো শুধু test আর packaging-এর জন্য।

```bash
npm ci                                  # dev dependency: linkedom (tests only)
npm test                                # 384 tests
npm run check                           # syntax, manifest, permissions, allowlist, version match
node scripts/benchmark.cjs              # synthetic DOM-read call counts (not live ms)
python3 scripts/package_extension.py    # dist/RAR-Rail-Assist-Pro-v<version>-extension.zip + SHA256SUMS.txt
python3 scripts/package_firefox.py      # dist/RAR-Rail-Assist-Pro-v<version>-firefox.zip (no side panel)
```

Windows-এ `python3`-এর জায়গায় `python` লিখুন। Release কীভাবে বের হয় (manifest-এ নতুন version → `main`-এ push → GitHub Actions নিজেই tag আর Release বানিয়ে ZIP attach করে): [docs/RELEASING.md](docs/RELEASING.md)।

## 🧭 Roadmap

- **এর পরে:** আসল সাইটে কয়েকটা run-এর panel-এর সময়ের লাইন আর Timing/Diagnostics JSON দেখে বগি switch আর settle-এর অপেক্ষা আরও tune করা।
- **সম্ভাব্য feature (সিদ্ধান্ত বাকি):** opt-in timing history (n≥20 হলে p50/p95)।

## 📚 Documentation

| Document | বিষয় |
|---|---|
| [docs/01_PRD.md](docs/01_PRD.md) … [docs/06_Plan.md](docs/06_Plan.md) | v1.0 specs: requirements, flows, UI, technical, schema, plan |
| [docs/release-notes/v1.0.0-beta.1.md](docs/release-notes/v1.0.0-beta.1.md) | Beta-র বাংলা release notes ও পরীক্ষার তালিকা |
| [docs/INSTALL.md](docs/INSTALL.md) | Install, update, uninstall, troubleshooting |
| [docs/USER_GUIDE.bn.md](docs/USER_GUIDE.bn.md) | সম্পূর্ণ বাংলা ব্যবহার-নির্দেশিকা |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Modules, run lifecycle, lock/handoff, storage keys |
| [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) | Known issues, কী ঠিক হয়েছে, কী বাকি |
| [docs/audit/README.md](docs/audit/README.md) | v0.5.2 audit summary + full PDF |
| [docs/RELEASING.md](docs/RELEASING.md) | Release checklist |
| [CHANGELOG.md](CHANGELOG.md) | Version history |
| [VALIDATION.md](VALIDATION.md) | Test and validation evidence |
| [SECURITY.md](SECURITY.md) | Scope boundary and how to report a problem |

## 🔒 Privacy

আপনার journey-র পছন্দগুলো শুধু আপনার browser-এর `chrome.storage.local`-এ থাকে। Run lock, run status আর timing থাকে `chrome.storage.session`-এ, যা browser বন্ধ করলে মুছে যায়। Extension কোথাও কিছু পাঠায় না; Arm-এর জন্য শুধু একই রেলওয়ে সাইটে cookie ছাড়া `HEAD` request দিয়ে সাইটের সময় পড়ে। Diagnostics বা Timing export-এ route, train, coach আর seat-এর তথ্য থাকতে পারে, তাই কাউকে শেয়ার করার আগে দেখে নিন।

## 📄 License

এখনো কোনো open-source license যোগ করা হয়নি, তাই default হিসেবে সব স্বত্ব owner-এর (all rights reserved)। ব্যবহার বা বিতরণের অনুমতির জন্য owner-এর সঙ্গে যোগাযোগ করুন।

---

### English summary

RAR Rail Assist Pro is a personal Manifest V3 extension for Chrome and Edge that helps a family book seats together on the official Bangladesh Railway e-ticket site. It detects the train, class, coach and seat map automatically. It picks the best 2–4 seats in one coach (the most adjacent pairs, then the most compact group) with at least one geometrically adjacent pair, falling back to an authorised smaller count when needed. With Auto Retry it runs a fresh search and tries again until the seats are found, the user presses Stop/Esc, or the chosen time limit ends. It never retries after a seat click or when the site shows a login, notice, queue or verification page. It clicks the site's own controls one seat at a time with fresh verification before each click, then presses **Continue Purchase** once. OTP, passenger details and payment always stay with the user. Up to two backup train·class choices are checked on the same results page before a new search, and coaches can be given a check-first or skip list. Arm waits on the site's own clock, read from the HTTP `Date` header of cookie-less `HEAD` requests to the same official site; that is the only request the extension makes itself. The panel shows where each run's time went, and Alt+Shift+R / S / H run, stop and show or hide it. It requests only the `storage` and (v1.0) `sidePanel` permissions and runs only on the two official hosts. From v1.0.0-beta.1 its controls live in the browser's native side panel on Chrome / Edge (the page keeps a small status chip; Firefox keeps the in-page panel), the row rule is one seat policy (Strict / Normal / Flexible), and every Auto Retry is bounded (10–120 min, adaptive slow-down only, ≤ 15 s). It never bypasses CAPTCHA, queues or verification.

**Download:** [latest extension ZIP](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/latest/download/RAR-Rail-Assist-Pro-extension.zip). Extract it, open `chrome://extensions` (or `edge://extensions`), turn on Developer mode, click **Load unpacked** and select the extracted folder.

Not affiliated with Bangladesh Railway or Shohoz. No guarantee of seat or ticket availability. v0.7.0's backup lists and site clock and v0.6.1's no-ticket refresh, hidden-tab pause, disclaimer opt-in and Stop/Esc were checked on the live site. The first live Book Now clicks found the fixed-header and shut-card problems fixed in v0.7.1 and v0.7.2. With v0.7.2 the user's own runs then selected 4 seats in one coach and pressed Continue Purchase on the live site, reaching its OTP step (864 ms from Run with the map open; 1.4 s after the site's train list on a fresh page). Ticket issue and payment remain with the user. See [VALIDATION.md](VALIDATION.md) and [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md).
