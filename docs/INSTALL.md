# Install guide — RAR Rail Assist Pro

এই extension চলে Google Chrome বা Microsoft Edge-এ (desktop, Manifest V3)। Chrome Web Store-এ নেই, তাই **Load unpacked** পদ্ধতিতে install করতে হয়। পুরো কাজে ২–৩ মিনিট লাগে।

## ১. Download

- সর্বশেষ version: **[RAR-Rail-Assist-Pro-extension.zip](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/latest/download/RAR-Rail-Assist-Pro-extension.zip)**
- পুরোনো বা নির্দিষ্ট কোনো version: [Releases](https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases) page থেকে `RAR-Rail-Assist-Pro-v<version>-extension.zip` নিন।

### (ঐচ্ছিক) File ঠিক আছে কিনা যাচাই

Release page-এর `SHA256SUMS.txt`-এ প্রতিটা ZIP-এর SHA-256 দেওয়া থাকে। Windows PowerShell-এ:

```powershell
Get-FileHash .\RAR-Rail-Assist-Pro-extension.zip -Algorithm SHA256
```

যে hash আসবে, সেটা `SHA256SUMS.txt`-এর সঙ্গে হুবহু মিলতে হবে।

## ২. Extract

1. Download হওয়া ZIP-এ right-click → **Extract All…**
2. Folder-টা একটা স্থায়ী জায়গায় রাখুন, যেমন `C:\Users\<আপনি>\Documents\RAR-Rail-Assist-Pro`।
3. Extension চলার সময় এই folder **মুছবেন না বা সরাবেন না**। Chrome এখান থেকেই file পড়ে।

Folder খুললে ভেতরে `manifest.json`, `assistant.js`, `background.js` … আর `INSTALL-README.txt` দেখতে পাবেন।

## ৩. Chrome-এ install

1. Address bar-এ `chrome://extensions` লিখে Enter দিন।
2. ডান দিকের উপরে **Developer mode** চালু করুন।
3. আগের কোনো RAR Rail Assist থাকলে **Remove** করুন।
4. **Load unpacked** চাপুন, তারপর ধাপ ২-এর folder-টা বেছে নিন (যেটার ভেতরে `manifest.json` আছে)।
5. তালিকায় **RAR Rail Assist** আর তার version (যেমন 0.6.0) দেখা যাবে। চাইলে puzzle (🧩) icon থেকে pin করে রাখুন।

## ৪. Edge-এ install

1. `edge://extensions` খুলুন।
2. বাঁ দিকের নিচে **Developer mode** চালু করুন।
3. **Load unpacked** চাপুন, তারপর একই folder বেছে নিন।

## ৫. ঠিকমতো install হলো কিনা দেখা

1. `https://eticket.railway.gov.bd`-এ যান। আগে থেকে খোলা থাকলে tab Refresh করুন।
2. ডান দিকের উপরে সবুজ panel আসবে, তাতে লেখা থাকবে **Smart family booking · 0.6.0** (অথবা আপনার install করা version)।
3. Toolbar-এর extension icon চাপলে panel দেখানো বা লুকানো যায়।

## Update (নতুন version এলে)

1. নতুন ZIP download করে **আলাদা নতুন folder-এ** extract করুন।
2. `chrome://extensions`-এ পুরোনো RAR Rail Assist **Remove** করুন।
3. **Load unpacked** দিয়ে নতুন folder বেছে নিন। তারপর Railway tab Refresh করুন।
4. Panel-এ journey, সিটের সংখ্যা আর "কম পাওয়া গেলে" setting আবার মিলিয়ে নিন। Remove করলে আগের saved পছন্দ মুছে যেতে পারে।

Unpacked extension নিজে নিজে update হয় না। নতুন release এসেছে কিনা দেখতে GitHub repo-তে **Watch → Custom → Releases** চালু রাখতে পারেন।

**Rollback:** পুরোনো version-এর ZIP রেখে দিন। দরকার হলে বর্তমান version Remove করে পুরোনো folder আবার Load unpacked করুন।

## Uninstall

`chrome://extensions` → RAR Rail Assist → **Remove**। এরপর extract করা folder মুছে ফেলতে পারেন।

## সমস্যা ও সমাধান

| লক্ষণ | কারণ ও করণীয় |
|---|---|
| "Manifest file is missing or unreadable" | ভুল folder বেছে নিয়েছেন। যে folder-এর **ভেতরে সরাসরি** `manifest.json` আছে, সেটাই বাছুন। |
| Panel দেখা যাচ্ছে না | Tab Refresh করুন। URL `https://eticket.railway.gov.bd/…` বা `https://train.shohoz.com/…` কিনা দেখুন। Toolbar icon চাপুন। `chrome://extensions`-এ extension চালু আছে কিনা দেখুন। |
| Chrome শুরুতে "Disable developer mode extensions" দেখায় | Unpacked extension থাকলে এটা স্বাভাবিক। **Disable** চাপবেন না; বার্তাটা বন্ধ করে দিন। |
| Folder সরানোর পরে extension কাজ করে না | Chrome পুরোনো path থেকে file পড়ে। নতুন জায়গা থেকে Remove করে আবার Load unpacked করুন। |
| "Another railway tab already has an active run" | অন্য কোনো tab-এ Run চলছে, সেখানে Stop দিন। v0.6.0-এ একই tab-এর পুরোনো lock আর আটকায় না; v0.5.2-এ এটা known issue M4 ছিল। |
| Run থেমে বলে login / OTP / verification / notice | এগুলো ইচ্ছাকৃতভাবে automation-এর বাইরে রাখা। সাইটে নিজে সম্পন্ন করে আবার Run দিন। |

আরও status-এর অর্থ আর ব্যবহারের নিয়ম: [USER_GUIDE.bn.md](USER_GUIDE.bn.md)।

## Source থেকে চালানো (developer)

```bash
git clone https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro.git
```

তারপর Load unpacked-এ repo-র `extension/` folder বেছে নিন। Test চালানোর নিয়ম আছে [README](../README.md)-এর Development অংশে।
