# Android ফোনে RAR Rail Assist Pro (Firefox)

একই extension Android ফোনের **Firefox**-এ চলে, যেমন Samsung Galaxy A56-এ। Chrome-এর Android version কোনো extension চালায় না, আর Samsung Internet শুধু নিজের তালিকার add-on নেয়। তাই ফোনে Firefox লাগবে। Firefox-এর version 128 বা তার নতুন হতে হবে।

Firefox শুধু Mozilla-র sign করা extension install করতে দেয়। তাই নিচের ধাপ ১ একবারই করতে হবে। পরের প্রতিটা version-এ শুধু ধাপ ১-এর upload আর ধাপ ২ আবার করবেন।

## ১. Mozilla দিয়ে sign করানো (PC বা ফোন থেকে, একবারের account)

1. https://addons.mozilla.org/developers/ খুলে একটা Firefox account দিয়ে login করুন। Account না থাকলে বিনামূল্যে খুলুন।
2. **Submit a New Add-on** চাপুন।
3. **On your own** বেছে নিন। এর মানে extension Mozilla-র public store-এ দেখাবে না, শুধু আপনি sign করা file পাবেন।
4. Release-এর `RAR-Rail-Assist-Pro-v<version>-firefox.zip` file-টা upload করুন।
5. Mozilla-র স্বয়ংক্রিয় যাচাই শেষ হলে signed **.xpi** file download করুন। সাধারণত কয়েক মিনিট লাগে।

আপনার Mozilla password কাউকে দেবেন না। Extension বা এই guide কখনো password চায় না।

## ২. ফোনে install

1. Signed **.xpi** file ফোনে আনুন, যেমন Downloads folder-এ।
2. Firefox খুলুন → **Settings** → **About Firefox**।
3. Firefox-এর logo-তে দ্রুত পাঁচবার tap করুন। এতে লুকানো option চালু হয়।
4. **Settings**-এ ফিরে **Install Extension from File** খুলুন।
5. .xpi file বেছে নিন, তারপর **Add** চাপুন।
6. Extension-এর অনুমতিতে eticket.railway.gov.bd আর train.shohoz.com-এর access চালু আছে কিনা দেখুন: Firefox menu → **Extensions** → RAR Rail Assist Pro → **Permissions**।

**পরের version:** নতুন firefox.zip আগের add-on-এর নতুন version হিসেবে upload করুন (**Upload New Version**)। তারপর একইভাবে নতুন .xpi install করুন। আগের settings থেকে যাবে।

## ৩. ফোনে ব্যবহার

- Railway সাইটে নিজে login করুন, From / To / Date / Class দিয়ে **Search Trains** দিন।
- পাতার নিচে **RAR Rail Assist Pro**-র ছোট bar দেখা যাবে। bar-এ tap করলে panel খোলে, **−** চাপলে আবার ছোট হয়।
- ট্রেন, সিট সংখ্যা আর options আগের মতোই বাছুন, তারপর **এখন Run করুন** চাপুন। Run চলার সময় panel নিজে থেকে ছোট bar হয়ে যায়। bar-এই status আর **Stop** থাকে।
- Run চলার সময় পর্দা চালু রাখুন, আর Firefox সামনে রাখুন। ফোন lock হলে বা অন্য app-এ গেলে Auto Retry বিরতিতে যায়, Firefox-এ ফিরলে আবার চলে।
- Keyboard shortcut ফোনে নেই।
- একই account-এ ফোন আর PC দুটোতে একসাথে Run দেবেন না। সাইট একাধিক tab বা browser ধরতে পারে।

## ৪. প্রথমবার: diagnostics পাঠান

ফোনে railway সাইটের layout PC-র থেকে আলাদা হতে পারে। তাই প্রথমে একবার এভাবে যাচাই করুন, কোনো সিট select না করে:

1. Search দিন, তারপর নিজে একটা ট্রেনের class-এর **BOOK NOW** চাপুন, যাতে seat map খোলে।
2. Panel খুলে **সাহায্য ও diagnostics** → **Save diagnostics** চাপুন।
3. Downloads-এ যে file আসে, সেটা পাঠান। এতে password বা OTP থাকে না।

এই file দিয়ে ফোনের seat map ঠিকমতো পড়া যাচ্ছে কিনা মিলিয়ে নেওয়া হবে। তারপর আসল Run দিন।

## সীমা

- এটা ফোনের Firefox browser-এর জন্য। সরকারি **Rail Sheba app**-এর ভেতরে কোনো extension চলে না।
- iPhone (Safari)-এ এই package চলে না।
- সিট বা ticket পাওয়ার কোনো নিশ্চয়তা নেই। OTP, যাত্রীর তথ্য আর payment সবসময় আপনার।
