# Install guide — RAR Rail Assist Pro

এই extension চলে Google Chrome বা Microsoft Edge-এ (desktop, Manifest V3)। Chrome Web Store-এ নেই, তাই **Load unpacked** পদ্ধতিতে install করতে হয়। পুরো কাজে ২–৩ মিনিট লাগে।

## ১. Download

- সর্বশেষ version: **[RAR-Rail-Assist-Pro-extension.zip](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/latest/download/RAR-Rail-Assist-Pro-extension.zip)**
- পুরোনো বা নির্দিষ্ট কোনো version: [Releases](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases) page থেকে `RAR-Rail-Assist-Pro-v<version>-extension.zip` নিন।

### (ঐচ্ছিক) File ঠিক আছে কিনা যাচাই

Release page-এর `SHA256SUMS.txt`-এ প্রতিটা ZIP-এর SHA-256 দেওয়া থাকে। Windows PowerShell-এ:

```powershell
Get-FileHash .\RAR-Rail-Assist-Pro-extension.zip -Algorithm SHA256
```

যে hash আসবে, সেটা `SHA256SUMS.txt`-এর সঙ্গে হুবহু মিলতে হবে।

## ২. Extract

1. Download হওয়া ZIP-এ right-click → **Extract All…**
2. Folder-টা একটা স্থায়ী জায়গায় রাখুন, যেমন `C:\Users\<আপনি>\Documents\RAR-Rail-Assist-Pro`।
3. Extension চলার সময় এই folder **মুছবেন না বা সরাবেন না**। Chrome এখান থেকেই file পড়ে।

Folder খুললে ভেতরে `manifest.json`, `assistant.js`, `background.js` … আর `INSTALL-README.txt` দেখতে পাবেন।

## ৩. Chrome-এ install

1. Address bar-এ `chrome://extensions` লিখে Enter দিন।
2. ডান দিকের উপরে **Developer mode** চালু করুন।
3. **প্রথমবার Pro:** Original RAR Rail Assist থাকলে সেটা বন্ধ (toggle off) করুন; দুটো একসাথে চালু রাখবেন না। Original-এর settings Pro-তে নিজে থেকে আসে না, Pro-তে পছন্দগুলো আবার দিন। **আগে থেকে Pro থাকলে** এই অংশ নয়, নিচের "Update" দেখুন; Remove করবেন না।
4. **Load unpacked** চাপুন, তারপর ধাপ ২-এর folder-টা বেছে নিন (যেটার ভেতরে `manifest.json` আছে)।
5. তালিকায় সবুজ train icon-সহ **RAR Rail Assist** আর তার version (যেমন 1.0.0-beta.1) দেখা যাবে। চাইলে puzzle (🧩) icon থেকে pin করে রাখুন।

## ৪. Edge-এ install

1. `edge://extensions` খুলুন।
2. বাঁ দিকের নিচে **Developer mode** চালু করুন।
3. **Load unpacked** চাপুন, তারপর একই folder বেছে নিন।

## ৫. ঠিকমতো install হলো কিনা দেখা

1. `https://eticket.railway.gov.bd`-এ যান। আগে থেকে খোলা থাকলে tab Refresh করুন।
2. **v1.0 beta (Chrome / Edge):** toolbar-এর extension icon চাপুন (বা **Alt+Shift+H**)। ব্রাউজারের পাশে **Side Panel** খুলবে, তাতে লেখা থাকবে **Pro · Smart family booking · 1.0.0-beta.1**। পাতার উপরে ডানে শুধু ছোট একটা status chip থাকবে। Side Panel বন্ধ করলে পাতার ভেতরের পুরোনো panel ফিরে আসে। Side Panel ডানে না বামে বসবে আর কত চওড়া হবে, সেটা browser-এর setting (Chrome: Settings → Appearance → Side panel position; চওড়া টেনে বদলানো যায়)।
3. **Stable 0.9.4 ও Firefox:** ডান দিকের উপরে সবুজ panel আসে; toolbar icon বা **Alt+Shift+H** দিলে দেখানো বা লুকানো যায়।

## Keyboard shortcut

| Key | কাজ |
|---|---|
| Alt+Shift+R | Run |
| Alt+Shift+S | Stop |
| Alt+Shift+H | Panel দেখান/লুকান |

Chrome-এ `chrome://extensions/shortcuts` (Edge-এ `edge://extensions/shortcuts`) খুলে key বদলানো যায়। কোনো key অন্য shortcut-এর সাথে মিলে গেলে browser সেটা বসায় না; panel-এর **সাহায্য ও diagnostics**-এ তখন "(বসানো নেই)" লেখা থাকে। তখন ওই page-এ নিজে একটা key দিন।

## Update (নতুন version এলে)

**একই Pro-র update — সাধারণ পথ (পছন্দগুলো থেকে যায়):**
1. নতুন ZIP-এর সব file আপনার **আগের extension folder-এ** বসিয়ে দিন। Windows জিজ্ঞেস করলে "Replace" দিন।
2. `chrome://extensions`-এ RAR Rail Assist card-এর **↻ Reload** চাপুন।
3. Railway tab Refresh করুন। Panel-এ নতুন version দেখা যাবে।

**নতুন folder-এ রাখতে চাইলে (সাধারণ update-এ দরকার নেই):**
1. নতুন ZIP **আলাদা নতুন folder-এ** extract করুন।
2. `chrome://extensions`-এ পুরোনো RAR Rail Assist **Remove** করুন।
3. **Load unpacked** দিয়ে নতুন folder বেছে নিন, তারপর Railway tab Refresh করুন।
4. Remove করলে আগের saved পছন্দ মুছে যেতে পারে। তাই journey, সিটের সংখ্যা আর "কম পাওয়া গেলে" setting আবার মিলিয়ে নিন।

Unpacked extension নিজে নিজে update হয় না। নতুন release এসেছে কিনা দেখতে GitHub repo-তে **Watch → Custom → Releases** চালু রাখতে পারেন।

**Rollback:** পুরোনো version-এর ZIP রেখে দিন। দরকার হলে বর্তমান version Remove করে পুরোনো folder আবার Load unpacked করুন।

## Uninstall

`chrome://extensions` → RAR Rail Assist → **Remove**। এরপর extract করা folder মুছে ফেলতে পারেন।

## সমস্যা ও সমাধান

| লক্ষণ | কারণ ও করণীয় |
|---|---|
| "Manifest file is missing or unreadable" | ভুল folder বেছে নিয়েছেন। যে folder-এর **ভেতরে সরাসরি** `manifest.json` আছে, সেটাই বাছুন। |
| Panel দেখা যাচ্ছে না | Tab Refresh করুন। URL `https://eticket.railway.gov.bd/…` বা `https://train.shohoz.com/…` কিনা দেখুন। Toolbar icon চাপুন। `chrome://extensions`-এ extension চালু আছে কিনা দেখুন। |
| Chrome শুরুতে "Disable developer mode extensions" দেখায় | Unpacked extension থাকলে এটা স্বাভাবিক। **Disable** চাপবেন না; বার্তাটা বন্ধ করে দিন। |
| Folder সরানোর পরে extension কাজ করে না | Chrome পুরোনো path থেকে file পড়ে। নতুন জায়গা থেকে Remove করে আবার Load unpacked করুন। |
| "Another railway tab already has an active run" | অন্য কোনো tab-এ Run চলছে, সেখানে Stop দিন। v0.6.0-এ একই tab-এর পুরোনো lock আর আটকায় না; v0.5.2-এ এটা known issue M4 ছিল। |
| Run থেমে বলে login / OTP / verification / notice | এগুলো ইচ্ছাকৃতভাবে automation-এর বাইরে রাখা। সাইটে নিজে সম্পন্ন করে আবার Run দিন। (শুধু home page-এর Disclaimer-এর I AGREE চাইলে panel-এর ঐচ্ছিক setting দিয়ে extension-কে চাপতে দিতে পারেন।) |
| Panel হলুদ "বিরতি" দেখাচ্ছে | Auto Retry চলার সময় Railway tab আড়ালে গিয়েছিল। Tab-এ ফিরলেই নিজে আবার শুরু হবে। থামাতে Stop বা Esc। |
| Extension-এর icon ধূসর "R" | v0.6.0 বা তার আগের version চলছে। নতুন version-এর file বসিয়ে ↻ Reload চাপুন। |
| Shortcut কাজ করে না | Railway tab সামনে আছে কিনা দেখুন। Panel-এর **সাহায্য ও diagnostics**-এ "(বসানো নেই)" থাকলে `chrome://extensions/shortcuts`-এ নিজে key দিন। Update-এর পরে Railway tab Refresh করুন। |
| Arm checklist-এ "সাইটের ঘড়ি পড়া যায়নি" | Network বা সাইট সাড়া দেয়নি। Arm তখন PC-র ঘড়িতে চলবে; Windows-এর Date & time → **Sync now** দিয়ে ঘড়ি মিলিয়ে নিন। |

আরও status-এর অর্থ আর ব্যবহারের নিয়ম: [USER_GUIDE.bn.md](USER_GUIDE.bn.md)।

## Source থেকে চালানো (developer)

```bash
git clone https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro.git
```

তারপর Load unpacked-এ repo-র `extension/` folder বেছে নিন। Test চালানোর নিয়ম আছে [README](../README.md)-এর Development অংশে।
