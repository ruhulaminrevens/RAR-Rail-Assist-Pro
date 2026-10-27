# RAR Rail Assist Pro — ব্যবহার-নির্দেশিকা (v1.0.0-beta.1)

**আপনার পরিবার: ২/৩/৪টি সিটের মধ্যে অন্তত ২টি পাশাপাশি, aisle-এর একই পাশে। বাকি সিট একই বগিতে কাছাকাছি।**

এই rule panel-এ বাধ্যতামূলক। পুরোনো loose seating preferences migrate হয়। Pair না পেলে extension ছড়ানো সিট নিয়ে Continue দেয় না।

## v1.0.0-beta.1: Side Panel, সিটের নীতি, সীমিত Auto Retry (beta)

### Side Panel (Chrome / Edge)
- **খোলা:** Railway পাতায় থেকে toolbar-এর সবুজ train icon চাপুন, বা **Alt+Shift+H**। ব্রাউজারের পাশে panel খোলে; আবার Alt+Shift+H দিলে বন্ধ হয় (Chrome 141+), অথবা panel-এর ✕ চাপুন।
- **পাতায়:** শুধু উপরে-ডানে ছোট chip: অবস্থা আর এক লাইন। Run চললে chip-এ **Stop**।
- **Auto Retry-র reload:** panel আগের অবস্থা রেখে "পাতা load হচ্ছে…" দেখায়, নিজে আবার যুক্ত হয়। কিছু চাপতে হয় না।
- **Esc:** Side Panel-এ থাকা অবস্থায় Esc চাপলে Run থামে (পাতায় থাকলে আগের মতো পাতার Esc)।
- **⚙ (উপরে ডানে):** Theme (Dark / Light / System) আর **Floating mode**। Floating mode-এ পাতার ভেতরের পুরোনো panel চালায়; Side Panel-এ শুধু "Side Panel-এ ফেরান"।
- Side Panel বন্ধ করলে পাতার panel ফিরে আসে; Run থামে না। দুটো panel কখনো একসাথে চালু থাকে না।
- Side Panel ডানে/বামে আর কত চওড়া, সেটা browser-এর নিজের setting; টেনে চওড়া বদলানো যায়।
- Firefox (PC ও ফোন)-এ Side Panel নেই; আগের মতো পাতার panel।

### সিটের নীতি
| নীতি | ১ সিট | ২–৪ সিট |
|---|---|---|
| **কড়া** | স্বাভাবিকের মতো | শুধু একই বা পাশের সারি; দূরের সিট নেবে না |
| **স্বাভাবিক** (default) | জোড়া-পাশ → ৩-সিটের ধার → মাঝ | আগে কাছের সারি; না পেলে একটা জোড়া + বাকি সিট একই বগির যেকোনো জায়গায় |
| **নমনীয়** | সামনের ও পেছনের সারি পুরো বাদ | জোড়া অবশ্যই (২/৩); সামনের/পেছনের সারি শুধু জোড়া হলে; ৪ সিটে জোড়া না থাকলে একই বগির আলাদা ৪টি |

আগের version-এ "শুধু একই বা পাশের সারি" আর "flexible" দুটোই চালু থাকলে প্রথমবার নীতি বেছে নিতে বলবে; তার আগে Run/Arm হবে না।
সিট নেওয়ার পরে **কেন এই সিট** অংশে বগি, সিট, জোড়া, সারির অবস্থা আর নীতি দেখায়।

### Auto Retry-এর সীমা
- সর্বোচ্চ সময় 10 / 30 / 60 / 90 / 120 মিনিট (default 60), সব mode-এ। আর "Stop না চাপা পর্যন্ত" নেই।
- সাইট ধীর হলে বিরতি নিজে বাড়ে (আপনার বাছা সময়ের কম কখনো নয়, সর্বোচ্চ ১৫ সেকেন্ড); তখন status-এ লেখে "সাইট ধীর, তাই বিরতি … সেকেন্ড"। সাইট ঠিক হলে ধীরে ধীরে আপনার সময়ে ফেরে।
- "Rate limit" বা "too many attempts" দেখালে থামে।

> নিচের পুরোনো অংশে "আরও options → শুধু একই বা পাশের সারি", "flexible" বা "Stop না চাপা পর্যন্ত" লেখা থাকলে v1.0-এ সেগুলোর জায়গায় উপরের **সিটের নীতি** আর **সীমা**।

## v0.9.3: ফোনে Firefox

Android ফোনে Firefox দিয়ে চালানোর ধাপ: [FIREFOX_ANDROID.bn.md](FIREFOX_ANDROID.bn.md)। একই account-এ ফোন আর PC দুটোতে একসাথে Run দেবেন না।

## v0.9.2: সিট পাওয়ার সম্ভাবনা বাড়ান (flexible)

**আরও options → সিট পাওয়ার সম্ভাবনা বাড়ান (flexible)**। Default বন্ধ। চালু করলে আগের সব নিয়ম থাকে, সাথে:

- **১টি সিট:** জোড়া-সারির সিট → ৩-সিটের ধারের সিট → শেষে মাঝের সিট। সামনের ও পেছনের সারি পুরোপুরি বাদ।
- **২/৩টি সিট:** পাশাপাশি জোড়া অবশ্যই লাগবে। সামনের/পেছনের সারির সিট শুধু জোড়ার অংশ হলে নেবে।
- **৪টি সিট:** জোড়াসহ group না পেলে একই বগির সবচেয়ে ভালো আলাদা ৪টা সিট। সামনের বা পেছনের সারির একা সিট কখনো নেবে না।
- সব সিট সবসময় একই বগিতে থাকে।

**খোলা map-এ নজর** v0.9.2-এ panel থেকে বাদ দেওয়া হয়েছে; নিচের v0.9.0 অংশে এর বর্ণনা শুধু ইতিহাস হিসেবে আছে।

## v0.9.1: জোড়া-সারির সিট আগে

- **১টি সিট:** জোড়া-সারির (২-সিটের দিকের) একটা সিট, যেমন UMA-29। ৩-সিটের সারির মাঝের সিট সবার শেষে।
- **২টি:** জোড়া-সারির দুটো সিটই (যেমন UMA-29 + 30)।
- **৩টি:** ৩-সিটের সারির পুরো তিনটা (যেমন UMA-26, 27, 28)।
- **৪টি:** জোড়া-সারির ২ কলাম × পরপর ২ সারি (যেমন GHA-29, 30 / 34, 35)।
- এগুলো না পেলে আগের নিয়মে বাছে।
- **২/৩/৪ সিটে অন্তত একটা পাশাপাশি জোড়া লাগবেই:**
  - বাকি সিট আগে একই বা পাশের সারিতে খোঁজে; না পেলে একই বগির যেকোনো জায়গায় নেয়।
  - তখন সফল বার্তায় লেখা থাকে যে বাকি সিট অন্য সারিতে।
- **কড়া নিয়ম:** দূরের সিট একদম না চাইলে **আরও options → শুধু একই বা পাশের সারি (দূরের সিট নেবে না)** চালু করুন।

## v0.9.0: সাইটের নিজের নিয়ম মেনে click, আর খোলা map-এ নজর

- **Token-এর অপেক্ষা:**
  - প্রতিটা BOOK NOW-এর পরে সাইট একটা নতুন verification token আনে; ততক্ষণ সব BOOK NOW বন্ধ থাকে।
  - Extension এখন সেই token আসা পর্যন্ত (সর্বোচ্চ ১০ সেকেন্ড) সিটে click করে না। সাইটের আগের কোনো সিট request চলতে থাকলেও অপেক্ষা করে।
  - এতে token ছাড়া request গিয়ে সাইটের ফিরিয়ে দেওয়ার ঝুঁকি কমে।
- **সাইট সিট ফিরিয়ে দিলে সঙ্গে সঙ্গে বোঝে:**
  - Click-এর পরে সিট ফিকে হয়ে আবার খালি হলো, বা অন্য কেউ নিয়ে নিল: সাইট request ফিরিয়ে দিয়েছে।
  - প্রথম সিটে এমন হলে, আর আপনার নামে কোনো সিট ধরা না থাকলে, একই map থেকে আবার বাছে (সর্বোচ্চ ২ বার)। তারপর fresh Search।
  - আগের সিট ধরা থাকা অবস্থায় পরের সিট ফিরিয়ে দিলে Run থামে আর **আপনার ধাপ** দেখায়।
  - সাইটের বার্তায় কোনো সীমা বা অন্য tab/browser-এর কথা থাকলে আর চেষ্টা করে না; বার্তাটা দেখে নিজে পরের ধাপ নিন।
- **খোলা map-এ নজর:**
  - কোথায়: **আরও options → খোলা map-এ নজর**। বন্ধ / 15 / 30 / 60 সেকেন্ড; default 30।
  - Map খোলা আছে কিন্তু পছন্দমতো group নেই, তখন reload না করে map-টার দিকে নজর রাখে। কেউ সিট ছাড়লেই সঙ্গে সঙ্গে নেয়।
  - নজরের সময় শুধু বগি বদলে দেখে; কোনো সিটে click করে না, সাইটে কোনো request পাঠায় না।
  - সময় শেষ হলে আগের মতো fresh Search দেয়। Panel-এ **নজর রাখছি** আর কত সেকেন্ড বাকি দেখায়।
  - Card-এ online টিকিট 0 থাকলে (map-ই খোলে না) নজর হয় না, সরাসরি fresh Search।
- **একটাই tab:** সাইটের code-এ একাধিক tab ধরার error আছে। Railway সাইট একটাই tab-এ খোলা রাখুন।

## v0.8.2: সিট-click নিশ্চিত না হলে আপনার ধাপ

- সিটে click পাঠানোর পরে সাইট ২০ সেকেন্ডে নিশ্চিত না করলে Run থামে, হলুদ **আপনার ধাপ** দেখায়। আর কোনো click বা নতুন Search করে না, কারণ সাইট পরে সিটটা দিতে পারে।
- তখন map দেখুন: সিট selected (নীল) হলে **CONTINUE PURCHASE** চাপুন। না হলে আবার **এখন Run করুন** দিন।
- বার্তায় লেখা থাকে Seat Details-এ কী ছিল (ফাঁকা / কোন সিট / পড়া যায়নি), আর সিটটা Booked/In Progress দেখাচ্ছিল কিনা।
- কোনো সিটে click পাঠানোর আগে পর্যন্ত (সিট নেই, map আসেনি, BOOK NOW বারবার বদলাচ্ছে, map-এর layout স্থির হয়নি) Auto Retry আগের মতোই চলে।
- Auto Retry চলার সময় panel খুললে প্রতিটা ট্রেনের বাদ পড়ার কারণ পুরোটা দেখা যায়; ছোট bar-এ লেখা থাকে কোন ট্রেন/সময়, class আর কয়টা সিট খোঁজা হচ্ছে।

## v0.8.1: ভিড়ের সময় Run আর অকারণে থামে না

- সাইট BOOK NOW নতুন করে আঁকলে extension বোতামটা আবার খুঁজে নেয়।
- প্রথম সিট সাইট নিশ্চিত করতে দেরি করলে ২০ সেকেন্ড অপেক্ষা করে। (তারপর Auto Retry চালানোর নিয়মটা v0.8.2-এ বাদ; উপরে দেখুন।)
- একটা সিট select হওয়ার পরে পরেরটা না পেলে আগের মতোই থামে। তখন selected সিট নিয়ে Continue করবেন, নাকি deselect করে আবার Run দেবেন, সেটা আপনার সিদ্ধান্ত।

## v0.8.0: ১টি সিট, সময় দিয়ে Auto, নতুন panel

- **সিট সংখ্যা:** panel-এ 1 · 2 · 3 · 4 বোতামের একটা চাপুন। 1 মানে ঠিক ১টি সিট।
- **সময় দিয়ে Auto:** "ট্রেন" ঘর ফাঁকা রাখুন (একটি ট্রেন বেছে নিন · অথবা সময়ভিত্তিক Auto), তারপর চারটা সময়ের একটা চাপুন। আপনার From station থেকে ওই সময়ে ছাড়া সব ট্রেন দেখে সেরা group নেয়। Stop না চাপা পর্যন্ত Retry চলে।
- **XTR, Backup, বগির অগ্রাধিকার, Retry:** সব **আরও options**-এ। পাশে Retry ON/OFF লেখা থাকে।
- **সারির আরাম:** একই মানের group হলে বগির প্রথম/শেষ সারি আর বড় ফাঁকার পাশের সিট এড়ায়।
- **Arm:** সাইটের ঘড়ির ± ভুলের সীমার মধ্যেও release-এর আগে Search দেয় না।

## v0.7.3: আসল সাইটে পূর্ণ Run, আর checkout-এর রেকর্ড

v0.7.2 দিয়ে আসল সাইটে Run সিট select করে **Continue Purchase** পর্যন্ত গেছে, তারপর সাইটের OTP **Verification** ধাপ এসেছে। এরপর OTP, যাত্রীর তথ্য আর payment আপনার কাজ।

সাইট Continue-এর পরে নতুন page খোলে না, একই page-এ checkout-এ যায়। তাই v0.7.2 checkout-এর রেকর্ড রাখতে পারত না: সফলতার শব্দ বাজত না, checkout card-এ সময়ের লাইন আসত না। v0.7.3-এ এটা ঠিক হয়েছে।

Checkout card OTP-র ধাপে লিখতে পারে "Journey Details থেকে seat এখনো পড়া যায়নি"। তখন সাইটের পাতায় ট্রেন, বগি আর সিট নিজে মিলিয়ে নিন।

## v0.7.2: বন্ধ card-এর ভেতরের BOOK NOW

সাইট search-এর পরে ট্রেনের card প্রথমে বন্ধ রাখে (ভেতরের অংশ লুকানো), পরে নিজে খোলে। BOOK NOW তখনও ভেতরে তৈরি থাকে, কিন্তু দেখা যায় না। v0.7.1 পর্যন্ত extension এমন বন্ধ card-কে খোলা ভাবত, আর লুকানো BOOK NOW-এ click করতে গিয়ে থেমে যেত। v0.7.2 আগে ট্রেনের নামে click করে card খোলে, খোলার animation (০.২ সেকেন্ড) শেষ হলে BOOK NOW চাপে। সাইট নিজে card খুললেও সেটা আবার বন্ধ হয় না।

## v0.7.1: স্থির header-এর নিচে ঢাকা বোতাম

সাইটের উপরের header (Home, Verify Ticket… লেখা অংশ) page scroll করলেও জায়গায় থাকে। v0.7.0-এ BOOK NOW বা কোনো সিট এর নিচে পড়লে Run থেমে যেত: *"Railway control-টি অন্য site element দিয়ে ঢাকা বা inactive"*। v0.7.1 সেই বোতাম পর্দার মাঝখানে এনে আবার যাচাই করে, তারপর click করে। সত্যিকারের notice বা modal ঢেকে রাখলে আগের মতোই থামে আর জানায়।

## v0.7.0-এ নতুন

### Backup পছন্দ (২য় ও ৩য়)

Panel-এর **Backup পছন্দ** খুলে আরও দুটো ট্রেন·class বাছুন। তালিকায় আসে বর্তমান search-এর ট্রেন আর তাদের class, যেমন "PARJOTAK EXPRESS (816) · S_CHAIR"। প্রথম পছন্দের ট্রেন·class তালিকায় থাকে না।

- প্রথম পছন্দে লক্ষ্য অনুযায়ী সিট না পেলে একই result page-এ ২য়, তারপর ৩য় পছন্দ দেখে।
- কোথাও না পেলে তবেই Auto Retry অপেক্ষা করে নতুন Search দেয়। তাই backup থাকলে Search-এর সংখ্যা বাড়ে না।
- সিট পেলে সফল বার্তায় লেখা থাকে কোন পছন্দে পাওয়া গেছে, যেমন *"২য় পছন্দ: … · S_CHAIR"*। Checkout-এ Railway-র Journey Details দেখে ট্রেন ও class মিলিয়ে নিন।
- না পেলে প্রতিটা পছন্দের কারণ আলাদা লাইনে দেখায়, যেমন *"১ম পছন্দ (ট্রেন 771 · SNIGDHA): … online টিকিট নেই"*।
- সব নিয়ম (একই বগি, পুরো সংখ্যা, কাছাকাছি সারি) backup-এও একই।
- Backup একটা ভিন্ন journey নয়: From, To আর তারিখ একই থাকে।

### বগির অগ্রাধিকার

**বগির অগ্রাধিকার** খুলে বগির নাম লিখুন, কমা দিয়ে, সাইটের বগির dropdown-এ যেমন লেখা আছে (যেমন `GHA, UMA`)।

- **আগে দেখুন:** এই বগিগুলো লেখা ক্রমে আগে দেখে। তারপর বাকি বগি আগের নিয়মে (চাওয়া সংখ্যা ধরবে এমন বগি, খোলা বগি, বেশি খালি দেখানো বগি)।
- **বাদ দিন:** এই বগিগুলো Auto-তে দেখেই না। হাতে কোনো বগি বেছে দিলে সেটা বাদ যায় না।
- প্রতিটা তালিকায় সর্বোচ্চ ১২টা নাম।

### Arm সাইটের ঘড়িতে চলে

**নির্দিষ্ট সময়ে চালান (Arm)** খুললে panel একই রেলওয়ে সাইটে ৬টা ছোট `HEAD` request পাঠিয়ে সাইটের সময় (HTTP `Date` header) পড়ে। এতে cookie বা আপনার কোনো তথ্য যায় না।

- Checklist-এ দেখায়, যেমন *"সাইটের ঘড়ি: PC 0.9s এগিয়ে (±0.3s); Arm সাইটের সময়ে চলবে"*, অথবা *"PC-র ঘড়ি সাইটের সাথে মিলছে"*।
- Release-এর ২০–৭৫ সেকেন্ড আগে আরেকবার মেপে নেয়।
- মাপা না গেলে লেখে *"সাইটের ঘড়ি পড়া যায়নি; PC-র ঘড়ি ব্যবহার হবে"*। তখন PC-র ঘড়ি Windows-এর "Sync now" দিয়ে মিলিয়ে নিন।
- Login থাকলে checklist-এ এখন *"Login দেখা যাচ্ছে"* আসে (আগে ভুল করে "নিশ্চিত করা যায়নি" দেখাত)।

### কোথায় কত সময় গেল

Run শেষে board-এ একটা লাইন আসে, যেমন:

*"সময়: ট্রেন ও class 0.0s · Seat map 0.3s · বগি যাচাই 0.3s (1টি বগি বদল) · সিট select 0.6s · মোট 1.2s"*

- Run নিজে page খুললে (Arm বা Auto Retry) শুরুতে "পেজ লোড"-ও থাকে।
- Auto Retry-এর প্রতিটা চেষ্টার পরে "এই চেষ্টার সময়" দেখায়।
- Checkout card-এ "Continue → checkout"-এর সময়ও দেখায়।
- এটা extension-এর মাপা কাজের সময়; সাইট বা network-এর পুরো সময় নয়।

### Keyboard shortcut

Railway tab সামনে থাকলে:

| Key | কাজ |
|---|---|
| **Alt+Shift+R** | Run (panel-এর "এখন Run করুন"-এর মতোই) |
| **Alt+Shift+S** | Stop |
| **Alt+Shift+H** | Panel দেখান/লুকান |

- বদলাতে `chrome://extensions/shortcuts` (Edge-এ `edge://extensions/shortcuts`)।
- **সাহায্য ও diagnostics**-এ Chrome আসলে কোন key দিয়েছে তা দেখায়। কোনো key অন্য shortcut-এর সাথে মিলে গেলে Chrome সেটা দেয় না, তখন সেখানে "(বসানো নেই)" লেখা থাকে। তখন উপরের page-এ নিজে key বসিয়ে নিন।
- Checkout page-এ Run/Stop shortcut কাজ করে না।

## v0.6.1-এ নতুন

### পুরো সংখ্যা, সব একই বগিতে (default)

সিট সবসময় একই বগিতে নেওয়া হয়, কখনো দুই বগিতে ভাগ হয় না। v0.6.1 থেকে default লক্ষ্য **পুরো সংখ্যা**: ৪টি চাইলে ৪টিই, সবগুলো একই বগিতে, পাশাপাশি জোড়াসহ। না পেলে Auto Retry খুঁজতে থাকে, কম নেয় না।

- আগে save করা "কমপক্ষে 2/3টি" একবার পুরো সংখ্যায় বদলে গেছে।
- কম নিতে রাজি থাকলে **কম পাওয়া গেলে** থেকে "না পেলে 3টি নিলেও চলবে" ধরনের option বাছুন। তখনও সব সিট একই বগিতেই থাকবে। এই পছন্দ save থাকে।
- সিটের সংখ্যা (২/৩/৪) বদলালে লক্ষ্য আবার পুরো সংখ্যায় ফেরে।

### সারির নিয়ম (v0.9.1)

Default-এ আগে একই বা পাশের সারিতে খোঁজে; না পেলে একটা জোড়াসহ বগির যেকোনো জায়গায় নেয়। **শুধু একই বা পাশের সারি (দূরের সিট নেবে না)** চালু করলে group-এর সব সিট একই সারিতে, অথবা ঠিক সামনে-পেছনের দুই সারির মধ্যে থাকবে। নিচের উদাহরণ এই কড়া নিয়মের।

- উদাহরণ: একটা বগিতে খালি GHA-1, 2, 3 (সামনের সারি) আর GHA-21, 22, 23 (৫ সারি পেছনে)।
  - 4টি চাইলে কাছাকাছি 4টি নেই, তাই নেবে না, Auto Retry আবার খুঁজবে।
  - "3টি নিলেও চলবে" দিলে সামনের সারির GHA-1, 2, 3 নেবে।
- এই setting বন্ধ থাকলে (default) 4টি চাইলে একই বগির দূরের দুই জোড়াও নিতে পারে (যেমন GHA-2+3 আর GHA-22+23)।

### সিট না পেলে সঙ্গে সঙ্গে আবার খোঁজা

সাইট কোনো class-এ online টিকিট না থাকলে **BOOK NOW** বোতামই দেখায় না। এখন extension ট্রেনের card দেখেই সঙ্গে সঙ্গে বোঝে, আর panel-এ লেখে:

- *"COXS BAZAR EXPRESS (814)-এর SNIGDHA-এ এখন online টিকিট নেই (দেখাচ্ছে 0)।"*, অথবা
- *"… মাত্র 1টি টিকিট দেখাচ্ছে; একই বগিতে কমপক্ষে 3টি লাগবে।"*

তারপর Auto Retry-এর অপেক্ষা (২/৩/৫/১০ সেকেন্ড) শেষে নতুন করে Search দেয়। এসব ক্ষেত্রে কোনো বোতামে click হয় না। আসল সাইটে ৩ সেকেন্ড বিরতিতে একটা চক্রে প্রায় ৪–৫ সেকেন্ড লাগে। চাওয়া ট্রেনটা তালিকায় না থাকলে দেড় সেকেন্ড পরেই আবার খোঁজে।

### অন্য tab-এ গেলে: বিরতি, Stop নয়

Auto Retry চলার সময় অন্য tab-এ গেলে বা window minimize করলে Run বন্ধ হয় না।

- Panel হলুদ **বিরতি** দেখায়, mini bar-এ "⏸ Auto Retry বিরতিতে"।
- এই সময় কোনো click বা search হয় না।
- Railway tab-এ ফিরলেই সঙ্গে সঙ্গে fresh Search দিয়ে আবার খোঁজে।
- **সর্বোচ্চ সময়** বিরতির সময়েও গোনা হয়। সময় পেরিয়ে গেলে ফেরার পর Run থেমে যায় আর সেটা জানায়।
- কোনো সিটে click শুরু হয়ে গেলে tab লুকালে আগের মতোই থামে আর selected সিট দেখতে বলে।
- Auto Retry বন্ধ থাকলেও tab লুকালে থামে।

ভালো অভ্যাস: Railway tab-টা আলাদা Chrome window-এ খুলে রাখুন, আর কাজ করুন অন্য window-এ। তবে window পুরো ঢেকে বা minimize করবেন না।

### "আপনার ধাপ" আর ঐচ্ছিক I AGREE

Login, Disclaimer-এর মতো কাজ আপনাকে করতে হলে board হলুদ **আপনার ধাপ** দেখায়। কাজটা হয়ে গেলে বার্তাটা নিজেই সরে যায়।

**সাইটের Disclaimer-এ I AGREE নিজে চাপুক** (default বন্ধ):
- চালু করলে home page-এর Disclaimer-এর I AGREE extension নিজে চাপে।
- এটা চালু রাখা মানে সাইটের Terms and Conditions আপনি পড়েছেন ও মেনে নিচ্ছেন।
- অন্য কোনো "I agree", OTP, CAPTCHA, XTR charge notice বা payment-এ extension কখনো click করে না।

### অন্যান্য

- Extension-এর এখন নিজস্ব সবুজ train icon আছে।
- Extension Reload বা update করলে আগে থেকে খোলা Railway tab-এর panel লেখে "এই tab Refresh করুন"। Refresh দিলে নতুন version চলবে।
- ৫ অঙ্কের ট্রেন (যেমন TOURIST SPECIAL (10002)) তালিকায় আসে।
- Diagnostics-এ ট্রেনের প্রতিটা class-এর টিকিট সংখ্যা আর Book Now-এর অবস্থা থাকে।

## v0.6.0-এ নতুন

### Panel চেনা

- **উপরের কালো-সবুজ board:** বাতির রং দেখে অবস্থা বোঝা যায়। ধূসর মানে প্রস্তুত, সবুজ মানে চলছে বা সফল, হলুদ মানে সময়ের অপেক্ষা বা Auto Retry, লাল মানে থেমেছে। নিচে বর্তমান কাজ লেখা থাকে। Auto Retry চললে হলুদ লাইনে দেখায় "চেষ্টা #n · সময় · পরের চেষ্টা কত সেকেন্ডে"।
- **কয়টি সিট:** সিটের ছবিওয়ালা বোতাম (২/৩/৪) চাপুন।
- **কম পাওয়া গেলে:** "সব Nটিই লাগবে" (v0.6.1 থেকে default) মানে পুরো সংখ্যা ছাড়া নেবে না। "না পেলে Kটি নিলেও চলবে" মানে অনুমোদিত কম সংখ্যাও নেবে। দুই ক্ষেত্রেই সব সিট একই বগিতে।
- **Run শুরু হলে** panel ছোট হয়ে mini bar হয়ে যায়। সেখানেও বাতি, বর্তমান কাজ, Run/Retry আর লাল Stop থাকে।
- Computer-এর Dark mode চালু থাকলে panel-ও dark হয়।

### Auto Retry: সিট না পাওয়া পর্যন্ত চেষ্টা

**না পেলে fresh Search করে আবার খুঁজুন** চালু থাকলে (default চালু):

1. Run একই বগিতে লক্ষ্য অনুযায়ী সিট না পেলে, নির্ধারিত সেকেন্ড (২/৩/৫/১০) অপেক্ষা করে।
2. তারপর একই journey-র সাধারণ Search page নতুন করে load করে আবার খোঁজে।
3. এভাবে চলে যতক্ষণ না সিট পাওয়া যায়, আপনি **Stop / Esc** চাপেন, বা **সর্বোচ্চ সময়** (১০/৩০/৬০ মিনিট, অথবা Stop না চাপা পর্যন্ত) শেষ হয়।

**লক্ষ্য কী:** "কম পাওয়া গেলে" setting-ই ঠিক করে, কতটা পেলে খোঁজা থামবে। **পুরো সংখ্যা ছাড়া থামাতে না চাইলে "সব Nটিই লাগবে" বাছুন।**

**কখন retry হবে না:**
- কোনো সিটে click হয়ে গেলে বা সাইটে কোনো সিট selected থাকলে।
- সাইটে login, notice বা charge dialog, queue, "too many requests" বা verification দেখালে।
- Journey বদলে গেলে। (Tab লুকালে v0.6.1 থেকে Stop নয়, বিরতি নেয়; উপরে দেখুন।)

প্রতিটা চেষ্টায় সাইটে একটা Search page load হয়। খুব ঘন ঘন search দিলে সাইট নিজের নিয়মে আটকাতে পারে, তাই প্রয়োজনের বেশি সময় চালু রাখবেন না।

### আরও ভালো সিট বাছাই

একই বগিতে যত বেশি পাশাপাশি জোড়া আর যত কাছাকাছি সম্ভব, সেই group বাছে।
- **৪ সিট:** সামনে-পেছনে দুই জোড়া (2+2) পেলে সেটাই আগে।
- **৩ সিট:** সারিতে পুরো ৩-সিটের block পেলে সেটা।
- **২ সিট:** সামনের দিকের প্রথম জোড়া।

সবসময় প্রথমে পাশাপাশি জোড়াটা click হয়।

### দ্রুত বগি যাচাই

বগি বদলের পরে map স্থির হলেই এগোয় (~৮০ ms)। আগে ছিল fixed ১৫০ ms। Map সন্দেহজনক হলে (state পড়া যাচ্ছে না, অথবা dropdown-এ যত সিট দেখায় map-এ তার চেয়ে কম) মোট ২৪০ ms স্থিরতা দেখে। যে বগিতে বেশি খালি সিট দেখায়, সেটা আগে দেখে।

### Arm checklist ও alert

**নির্দিষ্ট সময়ে চালান (Arm)** খুললে একটা checklist দেখায়:

- ✓ Journey ও search route চেনা গেছে
- ✓ ট্রেন বাছা হয়েছে
- ✓ Release সময় ২ ঘণ্টার মধ্যে
- ✓ সাইটে কোনো বাধা নেই
- ? Login নিশ্চিত করা যায়নি; নিজে দেখুন
- i Auto Retry-এর অবস্থা আর tab/PC-সংক্রান্ত সতর্কতা

প্রয়োজনীয় সবগুলো ✓ হলে তবেই **Arm once** চালু হয়।

সিট select হয়ে Continue গেলে, বা Run থেমে গেলে ছোট শব্দ বাজে, আর tab-এর নামের শুরুতে ✅ বা ⚠️ বসে। **ফলাফল শব্দে জানান** দিয়ে শব্দ বন্ধ করা যায়। Browser কখনো নিজের নিয়মে শব্দ আটকাতে পারে, কিন্তু panel-এর লেখা সবসময় ঠিক থাকে।

### অন্যান্য ঠিক করা বিষয়

- Continue-এর পরে আর ভুল "Tab আড়ালে গেছে" দেখায় না।
- Checkout থেকে ফিরে সঙ্গে সঙ্গে আবার Run দেওয়া যায়; আর ৩৫ সেকেন্ড অপেক্ষা লাগে না।
- Arm-এর ৯০ সেকেন্ডের resume window ঠিক থাকে।
- Checkout card-এ বগির নাম ঠিক দেখায়।

---

নিচের অংশ আগের version-গুলোর পরিবর্তন আর বিস্তারিত নিয়ম। এগুলো v0.7.3-এও প্রযোজ্য, তবে উপরের নতুন আচরণ সেখানে যা বলা আছে তার জায়গা নিয়েছে। পুরোনো অংশে "Smart family booking · 0.5.2" লেখা আছে; এখন panel-এ 0.7.3 দেখাবে।

## v0.5.2-এর মূল পরিবর্তন

- অপ্রয়োজনীয় স্থায়ী login/Search instruction block সরানো হয়েছে; panel আরও ছোট হয়েছে।
- Panel, cards, inputs ও minimized bar-এ static frosted 3D glass styling যোগ হয়েছে।
- কোনো animation বা JavaScript visual loop নেই। Unsupported/reduced-transparency browser-এ readable fallback background থাকবে।
- Booking, parsing, Run/Retry, Stop ও checkout operation v0.5.1-এর মতোই আছে।

## v0.5.1-এর মূল পরিবর্তন

- Minimized bar-এ লাল glowing **Stop**-এর পাশে সবুজ context-aware action আছে: ready হলে **Run**, clean error/Stop-এর পরে **Retry**।
- Run চললে action disabled হয়ে **Running/Wait** দেখায়; duplicate Run শুরু হয় না। আগে selected seat থাকলে **Check seats** full panel খুলবে, নতুন Run দেবে না।
- `/booking/train/trip-info` OTP/Verification ধাপে পৌঁছালে Run/Retry এবং Stop—দুটিই লুকিয়ে শুধু checkout status থাকবে।
- Glow static CSS; কোনো animation timer বা booking-path কাজ যোগ হয়নি।

## v0.5.0-এর মূল পরিবর্তন

- Main UI থেকে family rule, Auto Continue, XTR এবং ticket disclaimer-এর পুনরাবৃত্ত static লেখা সরানো হয়েছে। Live status ও বর্তমান plan সামনে থাকে।
- Railway legend-এর সবুজ seat **In Progress** হিসেবে blocked থাকে; extension কোনো unknown state-কে Available ধরে click করে না।
- Map render সন্দেহজনক হলে স্বল্প সময় stability যাচাই হয়। Error-এ map-এর Available এবং Booked/In Progress সংখ্যা আলাদা দেখা যায়।
- Extension panel নিজে site control ঢেকে false stop তৈরি করবে না; প্রকৃত site notice/modal থাকলে action বন্ধ থাকবে।
- Checkout page-এ booking controls গোপন হয়ে Railway seat বনাম Run-এর exact expected seat reconciliation দেখা যায়। ১/৩-এর মতো mismatch হলে payment-এর আগে warning দেখায়।

## v0.4.0-এর মূল পরিবর্তন

- Compact modern panel: status ও Run/Stop সবসময় সামনে; current phase আলাদা badge-এ দেখা যায়।
- Auto-তে **XTR বগিও খুঁজুন** opt-in একবার save করলে পরের run-এ থাকে। Default OFF। XTR charge/notice স্বয়ংক্রিয়ভাবে accept হয় না।
- Coach dropdown-এর advertised count শুধু ranking hint। Count 0/পুরোনো হলেও fresh map-এ সিট থাকলে বগিটি বাদ পড়ে না।
- সমান fallback group-এর জন্য আগের বগিতে অপ্রয়োজনীয় ফিরে যাওয়া কমানো হয়েছে; বর্তমানে খোলা valid group fresh parse করে ব্যবহার করে।
- terminal error/Stop একই tab-এর reload/navigation-এর পর session-এ থাকে। Scheduled search resume window 30 থেকে 90 seconds; mismatch/expiry হলে কারণ দেখায়। এটি আগের live Arm failure-এর নিশ্চিত root cause নয়।
- Seat acknowledgement, selection verified, Continue dispatched এবং checkout observed আলাদা status। Continue পাঠানো মানেই checkout/issued ticket নয়।
- Continue-এর আগে timing snapshot + intent একটি serialized message-এ save হয়; cancellation ও final seat verification অপরিবর্তিত।

## Quantity fallback

আপনার অনুমোদিত default: **পছন্দের সংখ্যা ২/৩/৪; সর্বনিম্ন ২; একই বগিতে পাশাপাশি জোড়া আবশ্যক; Auto Continue ON।** Panel-এ সর্বনিম্ন ২ থেকে পছন্দের সংখ্যা পর্যন্ত বেছে নিতে পারবেন। তিনটি সিটই প্রয়োজন হলে চাই ৩ / সর্বনিম্ন ৩ দিন।

- আগে eligible সাধারণ বগিতে চাওয়া পুরো সংখ্যার valid family group খোঁজে। একটি পাওয়া গেলে আর বগি বদলে আরও ভালো layout খুঁজতে সময় ব্যয় করে না।
- পুরো সংখ্যা কোথাও না পেলে, দেখা valid group-গুলোর মধ্যে সর্বাধিক অনুমোদিত সংখ্যা নেয়: ৪ → ৩ → ২। এটি একাধিক বগিতে সিট ভাগ করে না।
- যেমন GA ০ / GHA ২ / UMA ২, চাই ৩ / সর্বনিম্ন ২ হলে: GHA বা UMA-তে valid pair থাকলে সেটি নেয়। খালি ২টি থাকলেই পাশাপাশি ধরে না।
- Coach count শুধু discovery hint; আসল map থেকে geometry ও availability যাচাই হয়। Auto-তে XTR default-এ বাদ; saved opt-in চালু করলে XTR map-ও দেখে। নির্দিষ্ট বগি বাছলে অন্য বগিতে যায় না।
- Fallback coach-এ ফিরলে নতুন করে map পড়ে group বানায়। পুরোনো node/state cache থেকে click হয় না। আগে দেখা group আর না থাকলে থামে।
- একটি seat click শুরু হলে target count স্থির। পরে conflict হলে remaining acknowledged pair নিয়ে স্বয়ংক্রিয় Continue হয় না; partial selection জানিয়ে থামে।
- Preview শুধু বর্তমানে খোলা বগির ফল দেখায়; Run-এর অন্য বগি যাচাইকে অনুকরণ করে না।
- সংরক্ষিত পুরোনো preference-এ minimum না থাকলে panel-এ ২ দেখাবে। Run-এর আগে **চাই / সর্বনিম্ন** summary মিলিয়ে নিন।

## Auto Continue

আপনার নির্দেশ অনুযায়ী Run সব সিট নির্বাচন ও final verification-এর পরে Continue Purchase একবার চাপবে। Auto Continue স্থায়ীভাবে ON; আগের saved OFF setting migrate হয়। আলাদা confirmation click লাগে না। Readiness/seat conflict, Stop/Esc বা blocked control থাকলে Continue দেওয়া হবে না। Preview এখনো কোনো সিট select বা Continue করে না। OTP ও payment ব্যবহারকারীর হাতে। Continue মানেই issued ticket নয়।

## Install / update

1. ZIP সম্পূর্ণ Extract All করুন, একটি স্থায়ী folder-এ রাখুন।
2. Chrome-এ `chrome://extensions` অথবা Edge-এ `edge://extensions` খুলুন।
3. পুরোনো RAR Rail Assist Remove করুন। Developer mode চালু করুন।
4. Load unpacked → package-এর `extension` folder নির্বাচন করুন (`manifest.json` ওই folder-এ)।
5. Railway tab Refresh করুন। Panel-এ **Smart family booking · 0.5.2** মিলিয়ে নিন।
6. Extension চালাতে Node/Python/server/API key লাগে না।

পুরোনো version সরালে তার preferences হারাতে পারে। নতুন version-এ journey ও seat count মিলিয়ে নেবেন। Extract করা folder মুছবেন না।

## কীভাবে ব্যবহার করবেন

1. নিজের browser-এ official railway site-এ login করুন; English interface ব্যবহার করুন।
2. From, To, date ও class দিয়ে স্বাভাবিক Search Trains দিন।
3. Panel-এ train বেছে journey summary মিলিয়ে নিন। ২/৩/৪টি সিট এবং কম পাওয়া গেলে exact না minimum—সহজ ভাষার option বেছে নিন।
4. Coach Auto রাখলে সাধারণ coach খুঁজবে। XTR-ও দেখতে চাইলে saved checkbox চালু করুন; নির্দিষ্ট coach-ও বাছতে পারেন।
5. Optional Preview: সাইটের Book Now দিয়ে map খুলুন → সিট Preview। এটি কোনো সিট click করে না। Pair ও প্রস্তাবিত সিট status-এ দেখাবে।
6. Run দিন। পাশাপাশি জোড়াটি আগে select হবে; প্রতিটি acknowledgement দেখে পরের seat click হবে।
7. নির্ধারিত target-এর সব selected ID ও family pair আবার যাচাই করে, Continue Purchase স্বয়ংক্রিয়ভাবে একবার চাপবে।
8. OTP, passenger details ও payment সাইটে নিজে সম্পন্ন করবেন। Checkout-এ Run/Arm বন্ধ থাকে।

## Family rule — নির্বাচিত সংখ্যার উদাহরণ

| Requested seats | কী গ্রহণযোগ্য |
|---|---|
| ২ | একই সারিতে, aisle-এর একই পাশে একটি pair |
| ৩ | একটি pair + একই বগিতে কাছাকাছি আরেকটি |
| ৪ | একটি pair + একই বগিতে কাছাকাছি আরও দুটি; দ্বিতীয় pair বাধ্যতামূলক নয় |

সব সিট একসঙ্গে পাশাপাশি পাওয়া গেলে সেটি আগে নেয়। না হলে valid pair থেকে nearest remaining seats বেছে compact group তৈরি করে। একই বগিতে কাছাকাছি বাছাই একটি distance heuristic; সব সম্ভাব্য combination-এর global optimality দাবি করা হচ্ছে না।

**Adjacency দৃশ্যমান seat-map geometry থেকে নির্ধারিত।** ধারাবাহিক seat number মানেই পাশাপাশি নয়। অস্বাভাবিক schematic/berth layout-এ physical seating relationship নিশ্চিত নাও হতে পারে; Preview ও railway map মিলিয়ে নিন। এই build সব train/coach layout-এ live verified নয়।

## সমস্যা হলে

| Status | মানে / করণীয় |
|---|---|
| Family rule: পাশাপাশি ২টি নেই | Eligible coach-এ pair পাওয়া যায়নি। Preference silently loosen করা হয়নি। |
| No longer available / conflict | অন্য কেউ seat নিয়েছে বা state বদলেছে; পরের click/Continue থেমেছে। |
| Partial selection | ইতিমধ্যে কয়েকটি সিট selected থাকতে পারে; সাইটে দেখুন। Automatic deselect/rollback/retry হয় না। |
| Layout changed | Selected group-এর pair geometry বদলেছে; Continue দেওয়া হয়নি। |
| Booking error page | সাইটের error দেখুন। ওই পেজ থেকে নতুন Run চলবে না। |
| Login / OTP / verification / charge notice | সাইটে নিজে সম্পন্ন করুন। |
| Control ঢাকা আছে | Notice দেখুন, panel ছোট করুন। অন্ধভাবে click করা হয় না। |
| Timing নেই | এই tab-এ record হয়নি বা browser session শেষ। Booking success অনুমান করবেন না। |

Stop/Esc future actions থামায়। ইতিমধ্যে সাইটে পৌঁছানো request ফিরিয়ে নিতে পারে না; selected seats review করুন।

## Speed improvements

- একটি synchronous map snapshot-এর মধ্যে repeated style/rect/visibility reads memoize করা হয়।
- Snapshot শেষ হলে memo পুরোপুরি বাদ যায়। পরের poll/click-এ fresh geometry, legend ও seat state পড়া হয়।
- Legend-এর একই candidate list একই snapshot-এ পুনর্ব্যবহার হয়।
- DOM mutation হলে checked readiness predicate আগে আবার চালানো হয়; event না এলে ১০০ms fallback। Duplicate observer-side full parsing নেই।
- Discovery-তে পুরো সংখ্যার সম্ভাবনাযুক্ত বগি আগে দেখে; valid পুরো group পেলে আগেই search থামে। সমান fallback হলে বর্তমানে খোলা valid coach নেয়, তাই শুধু আগের সমান group-এ ফেরার switch লাগে না।
- Control viewport-এ থাকলে অপ্রয়োজনীয় scroll বাদ; fresh rect ও occlusion check বজায় থাকে।
- Coach পরিবর্তনের existing stabilization check ও ১৫০ms wait রাখা হয়েছে। Armed run fresh search-ও বজায় আছে।

## Timing ও handoff reliability

Timing metadata শুধু একটি serialized background writer পরিচালনা করে। Ownership browser-provided `sender.tab.id` দিয়ে নির্ধারিত; site sessionStorage ID দিয়ে নয়।

1. Continue-এর আগে checked selection snapshot ও pending intent একই serialized background transaction-এ prepare হয়।
2. Await-এর পরে cancellation এবং selection আবার যাচাই করা হয়।
3. Click-এর পরে dispatch message যায়। শুধু prepared intent handoff success নয়।
4. Checkout আগে এলে landing observation অপেক্ষা করে; matching dispatch এলে handoff তৈরি হয়।
5. Claim, cancel, save ও dispatch একই queue-তে চলে; segment ID + revision পুরোনো snapshot overwrite আটকায়।
6. Pending intent ১২০ সেকেন্ডে expire হয়। Stop/error সেটি cancel করে; late dispatch/preparation ফিরিয়ে আনে না।

Save timing একই tab-এর latest run export করে। Data `chrome.storage.session`-এ থাকে: navigation/service-worker restart-এ থাকে, browser restart/extension reload-এর পর স্থায়ী ইতিহাস নয়। Tab close হলে ওই tab-এর timing মুছে যায়।

**Instrumented time মোট extension time নয়।** Export-এর coverage তালিকা, সব outcome-এর wait duration ও status পড়ুন। Unload/message delivery ব্যর্থ হলে timing/handoff অনুপস্থিত হতে পারে; সেটি সফল booking প্রমাণ করে না। কোনো payment result সংগ্রহ করা হয় না।

## Offline practice

`START_HERE.html` খুলে Offline Practice চাপুন, অথবা `practice/practice.html` খুলুন। একই core, adapter, engine, panel এবং background timing queue একটি fictional site-এ চলে। কোনো real ticket, login বা payment নেই।

Practice-এ train 771, একই journey, Run now ব্যবহার করুন। Date navigation বা release scheduling অনুকরণ করা হয় না। আবার শুরু করতে page Reload করুন।

## Validation status

- ১২৯টি Node automated test pass, including baseline regressions, compact panel structure, strict In Progress handling, XTR opt-in, stale advertised count, checkout reconciliation, resume/status persistence, family invariants, cancellation এবং concurrent storage lifecycle।
- Family rule ১,০২৪ availability pattern × ২/৩/৪ requested count-এর ওপর invariant check করা হয়েছে।
- Synthetic performance benchmark-এ old/new snapshot-এর seat ID, state, evidence ও geometry একই।
- JavaScript/manifest/resource checks এবং ZIP integrity যাচাই করা হয়েছে; বিস্তারিত VALIDATION.md।
- **এই পরিবেশে native Chrome/Edge visual/extension-install QA করা যায়নি:** browser executable অনুপস্থিত এবং download timeout হয়েছে।
- v0.5.2-এর live authenticated booking, Eid load, physical seat adjacency বা issued ticket যাচাই হয়নি। পূর্ববর্তী user-reported success এই নতুন build-এর live verification নয়।

এই package complete installable release; “সব live layout-এ নিশ্চিত” বা “২–৩ সেকেন্ডে নিশ্চিত ticket” দাবি নয়।

## Privacy / action boundaries

শুধু `storage` permission ও manifest-এর দুই exact HTTPS host। Hidden booking API, CAPTCHA bypass, parallel account booking, payment submission বা credentials collection নেই। Journey preferences local; timing export-এ train/coach/seat context থাকতে পারে। শেয়ার করার আগে দেখে নিন।

## Developer checks

Node 20+:

```bash
npm ci
npm test
npm run check
node scripts/benchmark.cjs
python scripts/package.py
```

`tests/fixtures/adapter-v0.2.1.cjs` শুধু benchmark reference; extension runtime-এ load হয় না।

## Rollback

পুরোনো v0.2.1 ZIP রেখে দিন। প্রয়োজনে বর্তমান extension Remove করে আগের `extension` folder Load unpacked এবং railway tab Refresh করুন। **পুরোনো version-এ mandatory family pair নেই।**

Repository reference: https://github.com/ruhulaminrevens/RAR-Rail-Assist
এই deliverable দিয়ে remote repository update করা হয়নি।

## Status ও Arm evidence

আগের build-এ পেজে train list বদলালে “ট্রেন পড়া হয়েছে… Run দিন” লেখা শেষ error-কে সরিয়ে দিত। v0.3.3-এর fix বহাল আছে। v0.5.2 একই tab-এর full reload/navigation-এর পরও terminal status session-এ রাখে; নতুন Run সেটি clear করে। Browser restart, extension reload/remove বা tab close-এর পর এটি স্থায়ী history নয়।

আগের Arm reload-এর পর কেন থেমেছিল, supplied screenshot থেকে প্রতিষ্ঠিত হয়নি। v0.5.2 slow search-page load-এর resume window 90 seconds রাখে এবং expiry/journey mismatch-এর কারণ দেখায়। ২৫-second Train wait অপরিবর্তিত। সমস্যা হলে **Save timing** নিন; এই release পুরোনো unknown cause-কে নিশ্চিতভাবে fixed দাবি করে না।
