(async function(){
  'use strict';
  // Chrome / Edge: `chrome`. Firefox (desktop and Android): the promise-based `browser` namespace.
  const chrome=globalThis.browser?.runtime?.id?globalThis.browser:globalThis.chrome;
  // Per-document id for the worker (Firefox does not report sender.documentId).
  const DOC=Math.random().toString(36).slice(2,12)+Date.now().toString(36);
  if(document.querySelector('rar-rail-assist'))return;
  const bootMs=globalThis.performance?.now?.()??0; // ms since this page's navigation started
  const loc=location.protocol==='file:'&&globalThis.RRPractice?.location?globalThis.RRPractice.location:location;
  const C=globalThis.RRCore,A=globalThis.RRAdapter,adapter=A.create({document,location:loc});
  const VERSION=(()=>{try{const m=chrome.runtime.getManifest?.();return m?.version_name||m?.version;}catch{return null;}})()||'1.0.0-beta.1';
  const key=`rarRailAuto2:${loc.hostname}`,stored=(await chrome.storage.local.get(key))[key]||{};
  // The disclaimer opt-in is one decision for both official hosts (same railway e-ticket terms), unlike per-host preferences.
  const AGREE_KEY='rarRailAgree',agreeShared=(await chrome.storage.local.get(AGREE_KEY))[AGREE_KEY];
  /* v1.0 view modes (docs/02_AppFlow.md §2). The worker says whether a native side panel is open for this tab, so a page
     that an Auto Retry search just reloaded shows only the status chip at once (no flash of the classic panel). */
  const UI_KEY='rarPanelUi';let uiMode='side',spExpected=false;
  try{uiMode=(await chrome.storage.local.get(UI_KEY))[UI_KEY]?.mode==='floating'?'floating':'side';}catch{}
  try{spExpected=!!(await chrome.runtime.sendMessage({type:'sp_status',doc:DOC}))?.open;}catch{}
  const cfg={count:2,mode:'prefer_adjacent',advance:true,trainId:'',coach:'auto',includeExtra:false,trip:null,template:null,...stored};
  delete cfg.timingMode; // unused setting from older versions
  cfg.advance=true; // User-authorized automatic Continue; migrate previously saved false.
  cfg.count=Math.max(1,Math.min(4,Math.trunc(Number(cfg.count))||2));cfg.mode=cfg.count===1?'solo':'family';
  cfg.minCount=cfg.count===1?1:Number.isInteger(Number(stored.minCount))?Math.max(2,Math.min(cfg.count,Number(stored.minCount))):cfg.count; // pair remains mandatory for 2–4 seats
  // Pro v0.6.1 rule (user decision, 13 Oct 2026): the default target is the full count, all in one coach. Minimums saved
  // before that release are moved to the full count once; a smaller minimum chosen afterwards stays saved.
  if(stored.minRule!=='full-v061'){cfg.minCount=cfg.count;cfg.minRule='full-v061';}
  cfg.includeExtra=stored.includeExtra===true;
  cfg.autoRetry=stored.autoRetry!==false; // Pro: specific-train Auto Retry is on unless the user saved it off
  cfg.timeSlot=A.timeSlot(stored.timeSlot)?stored.timeSlot:'';
  const slotMode=()=>!cfg.trainId;
  const retryEnabled=()=>slotMode()||cfg.autoRetry;
  cfg.retryEvery=[2,3,5,10].includes(Number(stored.retryEvery))?Number(stored.retryEvery):3;
  // v1.0: Auto Retry is always bounded, in every mode: 10–120 minutes (default 60; the old "until Stop" becomes 60).
  cfg.retryLimit=C.retryLimitMinutes(stored.retryLimit);
  cfg.sound=stored.sound!==false;
  /* v1.0 seat policy (strict | normal | flexible) replaces the v0.9.1 strictRows and v0.9.2 flexSeats toggles, which
     could both be on and contradict each other. Both on → the user chooses once (policyReview) before the next Run.
     Ranking is unchanged: the policy only sets the same two flags for the engine. */
  Object.assign(cfg,C.migratePolicy(stored));
  for(const k of ['strictRows','flexSeats','closeRows','watch'])delete cfg[k];
  cfg.prefsVersion=2;
  cfg.backups=(Array.isArray(stored.backups)?stored.backups:[]).filter(b=>/^\d{3,5}$/.test(String(b?.trainId))&&/^[A-Z_]{2,18}$/.test(String(b?.className))).slice(0,2);
  cfg.coachFirst=typeof stored.coachFirst==='string'?stored.coachFirst.slice(0,80):'';cfg.coachSkip=typeof stored.coachSkip==='string'?stored.coachSkip.slice(0,80):'';
  cfg.autoAgree=typeof agreeShared?.on==='boolean'?agreeShared.on:stored.autoAgree===true; // opt-in only: the user's own acceptance of the site's disclaimer
  let busy=false,pending=false,epoch=0,token=null,heartbeat=null,timer=null,retryTimer=null,navigating=false,continueSent=false,deadline=0;
  let lastRunResult=null,currentPhase='ready',checkoutExpected=null,activeRetry=null,checkoutAlerted=false,claiming=true; // Terminal outcome is also mirrored in session storage.
  let paused=null,retryPlan=null,shownBlocker=null,agreeClicks=0; // Auto Retry pause (tab hidden), last failed attempt, blocker on the board
  let scanTimer=null,pageObserver=null,retired=false,pageLoadedByRun=false; // pageLoadedByRun: this page is a search the run itself opened (Arm/Auto Retry) // retired: this copy was orphaned by an extension reload/update
  let lastSiteTrip='',lastOptions='',openClasses=new Map(),outlines=[],lastExplanation=null,spPort=null,spStateTimer=null,spLast='',spWait=null;
  const host=document.createElement('rar-rail-assist');
  /* Phone (narrow screen, e.g. Firefox for Android): the panel sits at the bottom across the width and starts as the
     small bar, so the railway page stays visible; tap the bar to open it. Desktop keeps the top-right panel. */
  const narrow=globalThis.matchMedia?.('(max-width: 600px)');
  const place=()=>{const phone=!!narrow?.matches;host.toggleAttribute('data-phone',phone);
    host.style.cssText=phone?'position:fixed;left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));top:auto;z-index:2147483600;display:block;color-scheme:light'
      :'position:fixed;right:12px;top:12px;z-index:2147483600;display:block;color-scheme:light';};
  place();
  const shadow=host.attachShadow({mode:'open'});
  shadow.innerHTML=`<style>
  :host{all:initial;--ink:#12382e;--muted:#557266;--line:#cfe1d8;--field:#fffffff0;--edge:#b6d0c4;--green:#0e6a4e;--green-hi:#15855e;--red:#b5382b;
    font:13px/1.45 "Segoe UI","Nirmala UI","Noto Sans Bengali",system-ui,sans-serif;color:var(--ink)}
  *{box-sizing:border-box}button,input,select{font:inherit;color:inherit}button{cursor:pointer}p{margin:0}
  button:disabled,input:disabled,select:disabled{opacity:.5;cursor:default}:focus-visible{outline:2px solid var(--green-hi);outline-offset:2px}[hidden]{display:none!important}
  .panel{width:min(356px,calc(100vw - 24px));max-height:calc(100dvh - 20px);display:flex;flex-direction:column;overflow:hidden;isolation:isolate;
    background:linear-gradient(160deg,rgba(250,255,253,.95),rgba(225,242,235,.9));border:1px solid rgba(255,255,255,.92);border-radius:16px;
    box-shadow:0 16px 42px #0f3a2e42,inset 0 1px 0 #fff;backdrop-filter:blur(10px) saturate(120%);-webkit-backdrop-filter:blur(10px) saturate(120%)}
  header{flex-shrink:0;display:flex;align-items:center;gap:10px;padding:9px 10px 9px 13px;color:#fff;background:linear-gradient(135deg,#0a5641,#13805b);box-shadow:inset 0 1px 0 #ffffff33}
  .brand{flex:1;min-width:0}h1{margin:0;font-size:15px;line-height:1.25;font-weight:700}header small{display:block;font-size:10.5px;color:#cbeee0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  header button{flex-shrink:0;width:30px;height:30px;padding:0;border-radius:9px;border:1px solid #ffffff5c;background:#ffffff1f;color:#fff;font-size:17px;line-height:1}
  .body{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;padding:0 10px;scrollbar-width:thin;scrollbar-color:#a8cbbd transparent;scrollbar-gutter:stable}
  /* Status: a railway signal lamp that stays in view while the panel scrolls. */
  .board{position:sticky;top:0;z-index:3;display:grid;grid-template-columns:10px 1fr;gap:10px;align-items:start;margin:0 -10px 9px;padding:9px 12px 9px 14px;background:#f2faf6;border-bottom:1px solid var(--line);box-shadow:0 4px 10px -8px #0f3a2e66}
  .lamp{width:10px;height:10px;margin-top:4px;border-radius:50%;background:#a3bcb1;box-shadow:0 0 0 3px #a3bcb12e}
  [data-tone="go"] .lamp{background:#13a06c;box-shadow:0 0 0 3px #13a06c2e,0 0 9px #13a06caa}[data-tone="wait"] .lamp{background:#e2a300;box-shadow:0 0 0 3px #e2a3002e,0 0 9px #e2a300aa}[data-tone="stop"] .lamp{background:#d4402f;box-shadow:0 0 0 3px #d4402f2e,0 0 9px #d4402faa}
  .phase{font-size:11.5px;font-weight:700;color:var(--green);line-height:1.3}[data-tone="go"] .phase{color:#0a7a52}[data-tone="wait"] .phase{color:#8a5c00}[data-tone="stop"] .phase{color:var(--red)}
  .status{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12.5px}.board .status{max-height:9em;overflow:auto}.error{color:var(--red)}
  .retry-info{font-size:11.5px;color:var(--muted);margin-top:2px;font-variant-numeric:tabular-nums}
  .card{background:rgba(255,255,255,.74);border:1px solid rgba(255,255,255,.96);border-radius:12px;padding:9px 10px;margin:0 0 9px;box-shadow:0 3px 12px #174b381a}
  .checkout-card{border-left:3px solid var(--green-hi)}.checkout-card strong{display:block;font-size:14px;margin:0 0 3px}
  label,.field{display:block;font-size:11.5px;font-weight:600;color:var(--muted);margin:0 0 9px}.flabel{display:block}
  input,select{display:block;width:100%;height:32px;margin-top:3px;padding:3px 8px;border:1px solid var(--edge);border-radius:8px;background:var(--field);color:var(--ink);font-size:13px;font-weight:500;outline:none}
  input:focus,select:focus{border-color:var(--green-hi);box-shadow:0 0 0 3px #15855e24}
  .row{display:flex;gap:8px}.row>*{flex:1;min-width:0}
  .trip{font-size:14.5px;font-weight:700;margin:0 0 7px;overflow-wrap:anywhere}.journey label{margin:0}.muted{font-size:11.5px;color:var(--muted);margin-top:6px}.muted:empty{display:none}
  .seg,.slots{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}.seg{margin-top:3px}
  .seg button,.slots button{height:32px;padding:0 2px;border:1px solid var(--edge);border-radius:8px;background:var(--field);color:var(--ink);font-weight:650;box-shadow:none;white-space:nowrap}
  .slots button{font-size:11.5px}.seg button{font-size:13.5px}
  .seg button[aria-pressed="true"],.slots button[aria-pressed="true"]{background:var(--green);border-color:var(--green);color:#fff}
  .note{font-size:11.5px;color:var(--muted);margin:4px 0 9px}
  button{padding:7px 10px;border:1px solid #bad3c7;border-radius:9px;background:rgba(255,255,255,.88);color:var(--ink);font-size:12.5px;font-weight:650;box-shadow:0 1px 4px #214f3d14}
  button:hover:not(:disabled){filter:brightness(.97)}.primary{background:linear-gradient(150deg,#16865f,#0d6248);border-color:var(--green);color:#fff}.danger{background:#fff3f0;border-color:#ecc1b9;color:var(--red)}
  .summary{border-left:3px solid var(--green-hi)}#preflight{white-space:pre-wrap;font-size:12.5px;font-weight:600;line-height:1.5}
  .auto-line{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px;padding-top:6px;border-top:1px dashed var(--line);font-size:11.5px;color:var(--muted)}
  .on{flex-shrink:0;font-size:11px;font-weight:700;color:var(--green);background:#dcf2e8;border-radius:999px;padding:1px 8px}
  details.fold{margin:0 0 9px;padding:0 10px;border-radius:12px;background:rgba(255,255,255,.62);border:1px solid rgba(255,255,255,.96)}details.fold[open]{padding-bottom:9px}
  summary{list-style:none;display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:650;font-size:12.5px}summary::-webkit-details-marker{display:none}
  details.fold>summary{margin:0 -10px;padding:8px 10px}details.sub{margin:4px 0 8px}details.sub>summary{font-size:12px;padding:3px 0}details.sub[open]>summary{margin-bottom:6px}
  summary::before{content:"";flex-shrink:0;width:6px;height:6px;margin:0 2px 2px 1px;border-right:2px solid var(--muted);border-bottom:2px solid var(--muted);transform:rotate(-45deg);transition:transform .15s}details[open]>summary::before{transform:rotate(45deg)}
  .option-state{margin-left:auto;font-size:11px;font-weight:600;color:var(--green);text-align:right}
  .toggles{display:grid;gap:7px;margin:4px 0 9px}.toggle{display:flex;gap:8px;align-items:center;margin:0;font-size:12.5px;font-weight:500;color:var(--ink)}
  .toggle input{width:16px;height:16px;margin:0;flex-shrink:0;accent-color:var(--green)}
  .clock{font:650 20px Consolas,monospace;margin:2px 0 6px;font-variant-numeric:tabular-nums}
  .checklist{list-style:none;padding:0;margin:0 0 8px;display:grid;gap:3px;font-size:11.5px}.checklist li{display:grid;grid-template-columns:14px 1fr;gap:4px}
  .checklist .ok::before{content:"✓";color:#086747}.checklist .bad::before{content:"✕";color:var(--red)}.checklist .unk::before{content:"?";color:#8a5c00}.checklist .info::before{content:"i";color:var(--muted)}
  #arm{width:100%}.tools{margin:0 0 9px}.tools button{font-size:12px}.help button{margin:6px 6px 0 0}
  .actionbar{position:sticky;bottom:0;z-index:3;margin:0 -10px;padding:8px 10px 10px;background:rgba(236,247,242,.95);border-top:1px solid var(--line)}.actionbar button{min-height:40px;font-size:13.5px}#run{flex:1.6}
  #mini{display:none;gap:6px;align-items:center;max-width:min(430px,calc(100vw - 24px));padding:6px;border-radius:13px;background:linear-gradient(145deg,rgba(12,62,49,.96),rgba(14,79,61,.93));border:1px solid #ffffff35;box-shadow:0 7px 22px #092b2345}
  #mini button{padding:5px 9px;border-radius:8px;background:#103d33cc;box-shadow:none}#expand{flex:1;min-width:0;color:#fff;border-color:#527b70;text-align:left}
  #expand::before{content:"";display:inline-block;width:8px;height:8px;margin-right:7px;border-radius:50%;background:#a3bcb1;vertical-align:middle}#mini[data-tone="go"] #expand::before{background:#2fd08f}#mini[data-tone="wait"] #expand::before{background:#ffc531}#mini[data-tone="stop"] #expand::before{background:#ff6b5c}
  #miniAction{color:#7dffb9;border-color:#36c77b;white-space:nowrap}#miniStop{color:#ff9a9a;border-color:#e45c5c;white-space:nowrap}
  #miniText{max-width:230px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;display:inline-block;vertical-align:middle}.collapsed .panel{display:none}.collapsed #mini{display:flex}
  /* Short laptop screens (1366×768 and below): tighter rhythm so the main choices fit without scrolling. */
  @media(max-height:760px){.board{padding:7px 12px 7px 14px;margin-bottom:7px}.card,details.fold,label,.field{margin-bottom:7px}.card{padding:8px 9px}
    input,select,.seg button,.slots button{height:30px}#slotNote{display:none}.slots{margin-bottom:7px}.actionbar{padding:7px 10px 8px}.actionbar button{min-height:36px}}
  @media(max-width:360px){.slots{grid-template-columns:repeat(2,minmax(0,1fr))}}
  /* Phone: bottom sheet across the width, at most 72% of the screen high; the bar is the default; bigger touch targets. */
  :host([data-phone]) .panel{width:100%;max-height:min(72dvh,calc(100dvh - 24px));border-radius:16px 16px 14px 14px}
  :host([data-phone]) #mini{max-width:none;width:100%;padding:7px}
  :host([data-phone]) #mini button{min-height:42px;font-size:13.5px}:host([data-phone]) #miniText{max-width:none}
  :host([data-phone]) input,:host([data-phone]) select,:host([data-phone]) .seg button,:host([data-phone]) .slots button{height:40px;font-size:15px}
  :host([data-phone]) header button{width:38px;height:38px}:host([data-phone]) .actionbar button{min-height:44px}
  :host([data-phone]) .toggle input{width:20px;height:20px}:host([data-phone]) .board .status{max-height:6.5em}:host([data-phone]) #keysNote{display:none!important}
  /* v1.0 status chip: the only page UI while the native side panel is in charge. */
  #chip{display:none;align-items:center;gap:8px;max-width:min(400px,calc(100vw - 24px));min-height:36px;padding:3px 4px 3px 12px;border-radius:999px;
    background:linear-gradient(145deg,rgba(12,62,49,.96),rgba(14,79,61,.93));color:#fff;border:1px solid #ffffff35;box-shadow:0 7px 22px #092b2345;font-size:12.5px}
  #chip .dot{width:8px;height:8px;border-radius:50%;background:#a3bcb1;flex-shrink:0}#chip[data-tone="go"] .dot{background:#2fd08f}#chip[data-tone="wait"] .dot{background:#ffc531}#chip[data-tone="stop"] .dot{background:#ff6b5c}
  #chipText{min-width:0;max-width:46ch;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  #chipStop{flex-shrink:0;padding:5px 12px;border-radius:999px;background:#103d33cc;color:#ff9a9a;border-color:#e45c5c;box-shadow:none}
  .sp .panel,.sp #mini{display:none!important}.sp #chip{display:flex}
  @media(prefers-reduced-transparency:reduce){.panel{backdrop-filter:none;-webkit-backdrop-filter:none;background:#f3faf7}}
  @media(prefers-reduced-motion:reduce){*{transition:none!important}}
  </style><div id="wrap">
  <div id="chip" data-tone="idle" role="status" aria-live="polite" title="RAR Rail Assist Pro · বিস্তারিত Side Panel-এ"><span class="dot" aria-hidden="true"></span><span id="chipText">RAR Rail Assist Pro · Side Panel</span><button id="chipStop" hidden>Stop</button></div>
  <div id="mini" class="mini" data-tone="idle"><button id="expand" title="Panel খুলুন"><span id="miniText">RAR Rail Assist Pro</span></button><button id="miniAction">Run</button><button id="miniStop">Stop</button></div>
  <section class="panel" aria-label="RAR Rail Assist Pro">
  <header><div class="brand"><h1>RAR Rail Assist Pro</h1><small>Pro · Smart family booking · ${VERSION}</small></div><button id="collapse" title="ছোট করুন" aria-label="Panel ছোট করুন">−</button></header>
  <div class="body">
  <div class="board" id="board" data-tone="idle"><span class="lamp" aria-hidden="true"></span><div><div id="phase" class="phase">পড়ছি</div><div id="status" class="status" role="status" aria-live="polite">পেজ থেকে তথ্য পড়ছি…</div><div id="retryInfo" class="retry-info" hidden></div></div></div>
  <div class="card checkout-card" id="checkoutCard" hidden><strong id="checkoutTitle">Checkout পাওয়া গেছে</strong><div id="checkoutSeats" class="status"></div></div>
  <div id="bookingSetup">
  <div class="card journey"><p class="trip" id="trip">সাইটের journey পূরণ করুন</p><div class="row"><label>যাত্রার তারিখ<input id="date" type="date"></label><label>Class<select id="className"></select></label></div><p class="muted" id="pageState"></p></div>
  <label>ট্রেন<select id="train"><option value="">সাইটে Search Trains দিন</option></select></label>
  <div id="slotBox"><div class="slots" role="group" aria-label="From station থেকে ছাড়ার সময়">${A.TIME_SLOTS.map(s=>`<button type="button" data-slot="${s.id}" aria-pressed="false">${s.label}</button>`).join('')}</div><p class="note" id="slotNote">From station থেকে এই সময়ে ছাড়া যেকোনো ট্রেন · Auto Retry সবসময় চালু, নির্ধারিত সর্বোচ্চ সময় পর্যন্ত</p></div>
  <div class="row"><div class="field"><span class="flabel" id="countLabel">সিট</span><div class="seg" id="seatPicker" role="group" aria-labelledby="countLabel">${[1,2,3,4].map(n=>`<button type="button" data-n="${n}" aria-pressed="false">${n}</button>`).join('')}</div><select id="count" hidden tabindex="-1" aria-hidden="true"><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option></select></div><label>বগি<select id="coach"><option value="auto">Auto · সাধারণ বগি</option></select></label></div>
  <label id="minRow">কম সিট পাওয়া গেলে<select id="minCount"></select></label>
  <label>সিটের নীতি<select id="seatPolicy"></select></label><p class="note" id="policyNote"></p>
  <div class="card summary"><div id="preflight" aria-live="polite"></div><div class="auto-line" title="Final verification-এর পরে Continue একবার পাঠাবে।"><span>Auto Continue · সব সিট যাচাইয়ের পরে একবার</span><span class="on">ON</span><input id="advance" type="checkbox" checked disabled hidden></div></div>
  <details class="fold" id="advancedBox"><summary>আরও options <span class="option-state" id="advancedState"></span></summary>
    <div class="toggles">
      <label class="toggle" title="XTR বগিতে অতিরিক্ত charge প্রযোজ্য হতে পারে।"><input id="includeExtra" type="checkbox">Auto-তে XTR বগিও খুঁজুন</label>
      <label class="toggle"><input id="autoRetry" type="checkbox">না পেলে আবার Search করুন</label>
      <label class="toggle"><input id="sound" type="checkbox">ফলাফল শব্দে জানান</label>
      <label class="toggle" title="শুধু official Disclaimer; OTP, CAPTCHA, XTR charge বা payment নয়।"><input id="autoAgree" type="checkbox">Disclaimer-এ I AGREE নিজে চাপুক</label>
    </div>
    <p class="note" id="agreeNote" hidden>চালু করে আপনি নিশ্চিত করছেন যে Terms and Conditions পড়েছেন ও মেনে নিচ্ছেন। এই setting eticket.railway.gov.bd ও train.shohoz.com-এ শুধু Disclaimer-এর I AGREE চাপবে।</p>
    <div class="row" id="retryOpts"><label>প্রতি চেষ্টার মাঝে<select id="retryEvery"><option value="2">2 সেকেন্ড</option><option value="3">3 সেকেন্ড</option><option value="5">5 সেকেন্ড</option><option value="10">10 সেকেন্ড</option></select></label><label id="retryLimitLabel">সর্বোচ্চ সময়<select id="retryLimit"><option value="10">10 মিনিট</option><option value="30">30 মিনিট</option><option value="60">60 মিনিট</option><option value="90">90 মিনিট</option><option value="120">120 মিনিট</option></select></label></div>
    <p class="note" id="retryNote"></p>
    <details class="sub" id="backupBox"><summary>Backup পছন্দ <span class="option-state" id="backupCount"></span></summary><div class="row"><label>২য় পছন্দ<select id="backup1"></select></label><label>৩য় পছন্দ<select id="backup2"></select></label></div><p class="note">প্রথম acceptable group নেয়। সবগুলোতে না পেলে তবেই fresh Search।</p></details>
    <details class="sub" id="coachBox"><summary>বগির অগ্রাধিকার <span class="option-state" id="coachPrefInfo"></span></summary><div class="row"><label>আগে দেখুন<input id="coachFirst" maxlength="80" placeholder="GHA, UMA" autocomplete="off" spellcheck="false"></label><label>বাদ দিন<input id="coachSkip" maxlength="80" placeholder="TA" autocomplete="off" spellcheck="false"></label></div><p class="note">Dropdown-এর বগির নাম কমা দিয়ে লিখুন।</p></details>
  </details>
  <label hidden>সিটের নিয়ম<select id="mode"><option value="solo">একক সিট</option><option value="family">পরিবারের সিট</option></select></label>
  <details class="fold" id="armBox"><summary>নির্দিষ্ট সময়ে চালান</summary><div class="row"><label>Release date<input id="releaseDate" type="date"></label><label>সময় · Bangladesh<input id="releaseTime" type="time" step="1" value="08:00:00"></label></div><div id="clock" class="clock">—:—:—</div><ul class="checklist" id="checklist"></ul><button id="arm" class="primary">Arm once</button></details>
  <div class="row tools"><button id="read">পেজ আবার পড়ুন</button><button id="preview">সিট Preview</button></div>
  </div>
  <details class="fold help"><summary>সাহায্য ও diagnostics</summary><p class="note">Preview-এর জন্য class-এর Book Now চাপুন। Diagnostics-এ route/seat context থাকতে পারে।</p><span class="note" id="keysNote" style="display:block">Shortcut: Alt+Shift+R = Run · Alt+Shift+S = Stop · Alt+Shift+H = panel। বদলাতে chrome://extensions/shortcuts।</span><button id="diagnostics">Save diagnostics</button><button id="timing">Save timing</button><button id="reset">পছন্দ Reset</button></details>
  <div class="actionbar row" id="actionbar"><button id="run" class="primary" title="Shortcut: Alt+Shift+R">এখন Run করুন</button><button id="stop" class="danger">Stop / Esc</button></div>
  </div></section></div>`;
  document.documentElement.append(host);
  /* After the extension is reloaded or updated, this content script keeps running in already-open tabs, but every
     chrome.* call throws "Extension context invalidated". Such a copy retires quietly and asks for a tab refresh. */
  const alive=()=>{try{return !!chrome.runtime?.id;}catch{return false;}};
  const $=id=>shadow.getElementById(id);
  const persist=()=>{if(!alive()){retire();return Promise.resolve();}try{return chrome.storage.local.set({[key]:cfg});}catch{retire();return Promise.resolve();}};
  const send=message=>{if(!alive()){retire();return Promise.reject(new Error('Extension context invalidated.'));}try{return chrome.runtime.sendMessage({...message,doc:DOC});}catch(e){retire();return Promise.reject(e);}};
  function retire(){
    if(retired)return;retired=true;++epoch;busy=false;pending=false;paused=null;
    clearTimeout(timer);clearTimeout(retryTimer);clearInterval(heartbeat);clearTimeout(scanTimer);try{pageObserver?.disconnect();}catch{}
    try{for(const wake of [...waitCancels])wake();}catch{}
    currentPhase='needs_user';$('phase').textContent=phaseLabels.needs_user;$('status').classList.remove('error');
    $('status').textContent=$('miniText').textContent='RAR Rail Assist Pro update বা Reload হয়েছে। নতুন version চালাতে এই tab Refresh করুন।';
    $('board').dataset.tone=$('mini').dataset.tone='wait';
    for(const e of shadow.querySelectorAll('input,select,[data-slot],#run,#arm,#read,#preview,#reset,#stop,#miniAction,#miniStop,#chipStop,#seatPicker button,#diagnostics,#timing'))e.disabled=true;
    updateChip();try{spPort?.disconnect();}catch{}spPort=null;
  }
  const collapsed=value=>$('wrap').classList.toggle('collapsed',value);
  if(host.hasAttribute('data-phone'))collapsed(true);
  try{narrow?.addEventListener?.('change',place);}catch{}
  const phaseLabels={ready:'প্রস্তুত',armed:'সময়ের অপেক্ষা',train_search:'ট্রেন খোঁজা',coach_scan:'বগি যাচাই',fallback_selected:'Fallback',seat_selection:'সিট নির্বাচন',selection_confirmed:'সিট যাচাই',continue_dispatched:'Continue পাঠানো',checkout_observed:'Checkout দেখা গেছে',completed:'সম্পন্ন',error:'থেমেছে',cancelled:'বন্ধ করা হয়েছে',retry_wait:'আবার চেষ্টা',paused:'বিরতি',needs_user:'আপনার ধাপ'};
  const toneOf=phase=>['error','cancelled'].includes(phase)?'stop':['armed','retry_wait','paused','needs_user'].includes(phase)?'wait':phase==='ready'?'idle':'go';
  const info=(message,error=false,phase)=>{if(phase)currentPhase=phase;$('phase').textContent=phaseLabels[currentPhase]||currentPhase;$('status').textContent=message;$('status').classList.toggle('error',error);
    const tone=error?'stop':toneOf(currentPhase);$('board').dataset.tone=tone;$('mini').dataset.tone=tone;$('miniText').textContent=message.split('\n')[0];updateChip();};
  const attempt=fn=>{try{return fn();}catch{return null;}};
  const clearPreview=()=>{for(const [e,a,b]of outlines){e.style.outline=a;e.style.outlineOffset=b;}outlines=[];};
  function options(el,items,value){
    const signature=JSON.stringify(items);if(el.dataset.options!==signature){el.replaceChildren(...items.map(([v,t])=>{const o=document.createElement('option');o.value=v;o.textContent=t;return o;}));el.dataset.options=signature;}
    el.value=String(value??'');
  }
  const atCheckout=()=>loc.pathname==='/booking/train/trip-info';
  const blockedControls=()=>!!adapter.blocker();

  /* Alerts: a short tone (best effort; browsers may block audio on a page the user has not clicked) and a
     tab-title marker. Neither is needed for safety; the panel status is authoritative. */
  let audio=null,titleBase=null,titleTimer=null;
  const unlockAudio=()=>{try{audio=audio||new (globalThis.AudioContext||globalThis.webkitAudioContext)();audio.resume?.();}catch{audio=null;}};
  function alertUser(kind){
    try{
      if(titleBase===null)titleBase=document.title;clearTimeout(titleTimer);
      document.title=`${kind==='success'?'✅ সিট পাওয়া গেছে':'⚠️ Run থেমেছে'} · ${titleBase}`;
      titleTimer=setTimeout(()=>{document.title=titleBase;},20000);
    }catch{}
    if(!cfg.sound)return;
    // With the side panel in charge the tone plays there (the user's click was in the panel, so its audio is allowed).
    if(spPort&&uiMode==='side'){try{spPort.postMessage({type:'alert',kind});return;}catch{}}
    try{
      unlockAudio();if(!audio||audio.state==='closed')return;
      const tones=kind==='success'?[[880,0],[1320,.16]]:[[330,0],[262,.22]];
      for(const [freq,at] of tones){const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=freq;o.type='sine';
        g.gain.setValueAtTime(.0001,audio.currentTime+at);g.gain.exponentialRampToValueAtTime(.18,audio.currentTime+at+.02);g.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+at+.18);
        o.connect(g).connect(audio.destination);o.start(audio.currentTime+at);o.stop(audio.currentTime+at+.2);}
    }catch{}
  }

  let recorder=null,revision=0,finishing=false;
  const waitCancels=new Set();
  const timingSend=msg=>send(msg).catch(()=>({ok:false}));
  const makeRecorder=plan=>globalThis.RRTiming?.create({hrnow:()=>performance.now(),wallNow:()=>Date.now(),
    environment:{extensionVersion:VERSION,userAgent:globalThis.navigator?.userAgent||'unknown',boot_ms:+bootMs.toFixed?.(1)||bootMs,server_clock:clockSync?{offset_ms:clockSync.offset,uncertainty_ms:clockSync.uncertainty,samples:clockSync.samples}:null,page_loaded_by_run:pageLoadedByRun,
      scenario:{count:cfg.count,minCount:cfg.minCount,mode:cfg.mode,className:cfg.trip?.className,includeExtra:cfg.includeExtra,timeSlot:plan?.timeSlot||null,attempt:plan?.retry?.attempt||1}},
    segment:{id:crypto.randomUUID(),started_wall:Date.now(),path:loc.pathname}})||null;
  function snapshot(r){if(!r)return null;const x=r.snapshot();return {...x,revision:++revision};}
  async function saveTiming(t,r=recorder){const x=snapshot(r);if(t&&x)return timingSend({type:'timing_save',token:t,snapshot:x});return {ok:false};}
  async function claimHandoff(){if(!atCheckout())return {ok:false};const r=await timingSend({type:'timing_claim',wall:Date.now(),path:loc.pathname});if(r?.expected)checkoutExpected=r.expected;
    if(r?.ok&&r.claimed&&!checkoutAlerted){checkoutAlerted=true;alertUser('success');loadCheckoutTiming();}return r;}
  /* At checkout the run's own page is gone; its timing lives in the tab's timing record (prepared before the
     Continue click) plus the handoff segment (Continue → checkout). Show both on the checkout card. */
  let checkoutTiming='';
  // Show the keys Chrome actually assigned (it leaves a suggested key empty when it clashes with a browser shortcut).
  function loadShortcuts(){
    send({type:'commands_get'}).then(r=>{
      if(!r?.ok||!Array.isArray(r.commands)||retired)return;
      const keyOf=name=>r.commands.find(c=>c.name===name)?.shortcut||'';
      const part=(name,label)=>`${keyOf(name)||'(বসানো নেই)'} = ${label}`;
      const missing=['run-now','stop-run','toggle-panel'].some(n=>!keyOf(n));
      $('keysNote').textContent=`Shortcut: ${part('run-now','Run')} · ${part('stop-run','Stop')} · ${part('toggle-panel','panel দেখান/লুকান')}। ${missing?'যেটা বসানো নেই, Chrome সেটা অন্য shortcut-এর সাথে মিলে যাওয়ায় দেয়নি; chrome://extensions/shortcuts-এ নিজে দিন।':'বদলাতে chrome://extensions/shortcuts।'}`;
      $('run').title=keyOf('run-now')?`Shortcut: ${keyOf('run-now')}`:'';
    }).catch(()=>{});
  }
  async function loadCheckoutTiming(){
    const r=await timingSend({type:'timing_export'});const segs=(r?.segments||[]).slice().sort((a,b)=>(a.segment?.started_wall||0)-(b.segment?.started_wall||0));
    const run=[...segs].reverse().find(s=>s.marks?.some(m=>m.name==='run_started'));if(!run)return;
    const d=segs.find(s=>s.segment?.id==='handoff')?.summary?.dispatch_to_checkout_ms;
    checkoutTiming=timingLine({snapshot:()=>run},run.environment?.boot_ms).trim()+(Number.isFinite(d)?` · Continue → checkout ${sec(d)}`:'');render();
  }

  /* Wake on a DOM change (anywhere in <body>, or inside `root`) or after `ms`. Wakes are spaced at least 25 ms
     apart so a page that animates every frame cannot make the readiness checks run at frame rate. */
  let lastWake=0;
  function waitChange(ms,root){
    return new Promise(resolve=>{
      let ended=false,observer=null,id,gap;
      const done=kind=>{if(ended)return;ended=true;clearTimeout(id);clearTimeout(gap);try{observer?.disconnect();}catch{}waitCancels.delete(cancel);lastWake=performance.now();resolve(kind);};
      const cancel=()=>done('timeout');
      waitCancels.add(cancel);id=setTimeout(()=>done('timeout'),ms);
      try{observer=new MutationObserver(()=>{if(ended||gap!==undefined)return;const delay=lastWake+25-performance.now();if(delay<=0)done('mutation');else gap=setTimeout(()=>done('mutation'),delay);});
        observer.observe(root&&root.isConnected?root:(document.body||document.documentElement),{subtree:true,childList:true,characterData:true,attributes:true,
        attributeFilter:['class','style','disabled','aria-disabled','aria-selected','aria-pressed','data-state','data-status','selected','value']});}catch{}
    });
  }
  const checkoutText='Checkout পাওয়া গেছে। Railway-এর Journey Details মিলিয়ে নিন।';
  function checkoutState(){
    const actual=attempt(()=>adapter.checkoutSummary())||{seats:[],coach:'',className:'',readable:false};
    const expected=checkoutExpected;
    let title='Checkout পাওয়া গেছে',message='Journey Details থেকে seat এখনো পড়া যায়নি।';
    if(actual.readable){
      const wanted=expected?.targetCount||actual.seats.length;
      const contextMatches=(!actual.coach||!expected?.coach||actual.coach===expected.coach)&&
        (!actual.className||!expected?.className||actual.className===expected.className)&&
        (!actual.trainId||!expected?.trainId||actual.trainId===expected.trainId)&&
        (!actual.trip||!expected?.trip||A.sameTrip(actual.trip,{...expected.trip,className:expected.className||expected.trip.className}));
      const exact=!!expected&&contextMatches&&actual.seats.length===expected.seats.length&&expected.seats.every(x=>actual.seats.includes(x));
      const mismatch=!!expected&&!exact;
      title=mismatch?'Seat count / identity মিলছে না':'Railway seat দেখা গেছে';
      message=`Railway seats: ${actual.seats.length}/${wanted} — ${actual.seats.join(', ')}`;
      if(actual.coach)message+=`\nবগি: ${actual.coach}${actual.className?` · ${actual.className}`:''}`;
      if(mismatch)message+='\nঅসম্পূর্ণ বা ভিন্ন selection—payment-এর আগে Railway details যাচাই করুন।';
      else if(exact)message+='\nRun-এর seat IDs ও readable booking details মিলেছে।';
      if(expected?.trainId)message+=`\nExpected train: ${expected.trainId} · ${expected.className||''}`;
      if(expected?.trip)message+=`\nExpected journey: ${expected.trip.from} → ${expected.trip.to}, ${expected.trip.date}। Railway details নিজে মিলিয়ে নিন।`;
    }else if(expected)message=`Run expected: ${expected.targetCount}/${expected.requestedCount} — ${expected.seats.join(', ')}\n${actual.otpStep?'সাইট এখন OTP ধাপে; এই ধাপে সাইট সিট নম্বর দেখায় না। OTP দেওয়ার পরে যাত্রীর তথ্যের পাতায় সিট দেখালে এখানে নিজে থেকে মিলিয়ে দেখাবে।':'Railway Journey Details এখনো readable নয়; payment-এর আগে নিজে মিলিয়ে নিন।'}`;
    if(checkoutTiming)message+=`\n${checkoutTiming}`;
    return {actual,expected,title,message,mismatch:!!expected&&actual.readable&&title.includes('মিলছে না')};
  }
  // eticket.railway.gov.bd shows the signed-in account as a header menu (li.user-dropdown-railway); Logout sits inside it.
  const loggedIn=()=>[...document.querySelectorAll('a,button')].some(e=>/^(log ?out|sign ?out|my profile|my account)$/i.test(A.norm(e.textContent))&&adapter.visible(e))||
    [...document.querySelectorAll('.user-dropdown-railway')].some(e=>A.norm(e.textContent).length>1&&adapter.visible(e));
  /* Arm runs on the railway site's clock. Only when Arm is used, the panel sends a few HEAD requests to the same
     site's home page and reads the HTTP Date header (no data is sent, nothing else is read). See C.serverOffset. */
  let clockSync=null,clockMeasuring=null,clockFailed=false;
  const serverNow=()=>Date.now()+(clockSync?.offset||0);
  function measureServerClock(){
    if(clockMeasuring)return clockMeasuring;
    if(typeof globalThis.fetch!=='function'||globalThis.location?.protocol!=='https:')return Promise.resolve(null);
    clockMeasuring=(async()=>{
      const samples=[];
      for(let i=0;i<6;i++){
        const sent=Date.now();
        let timeout,controller;
        try{controller=typeof AbortController==='function'?new AbortController():null;
          const request=fetch(`${loc.origin}/`,{method:'HEAD',cache:'no-store',credentials:'omit',...(controller?{signal:controller.signal}:{})});
          const r=await Promise.race([request,new Promise((_,reject)=>{timeout=setTimeout(()=>{controller?.abort();reject(new Error('Clock request timeout'));},2000);})]);const recv=Date.now();
          const d=Date.parse(r.headers.get('date')||'');if(Number.isFinite(d))samples.push({sent,recv,date:d});}catch{}
        finally{clearTimeout(timeout);}
        if(i<5)await new Promise(res=>setTimeout(res,170));
      }
      const est=C.serverOffset(samples),usable=est?.method==='interval'&&est.samples>=3&&est.uncertainty<=1000;
      clockFailed=!usable;clockSync=usable?{...est,at:Date.now()}:null;
      clockMeasuring=null;render();return clockSync;
    })();
    render();return clockMeasuring;
  }
  const clockStale=()=>!clockSync||Date.now()-clockSync.at>300000;
  function clockItem(){
    if(clockMeasuring)return {state:'unk',label:'সাইটের ঘড়ি মাপা হচ্ছে…'};
    if(!clockSync)return {state:'unk',label:clockFailed?'সাইটের ঘড়ি পড়া যায়নি; PC-র ঘড়ি ব্যবহার হবে':'সাইটের ঘড়ি এখনো মাপা হয়নি'};
    const {offset,uncertainty}=clockSync,s=v=>(Math.abs(v)/1000).toFixed(1);
    return {state:'ok',label:Math.abs(offset)<=Math.max(150,uncertainty)?`PC-র ঘড়ি সাইটের সাথে মিলছে (±${s(uncertainty)}s)`:`সাইটের ঘড়ি: PC ${s(offset)}s ${offset>0?'পিছিয়ে':'এগিয়ে'} (±${s(uncertainty)}s); Arm সাইটের সময়ে চলবে`};
  }
  function releaseCheck(){
    try{const target=C.dhakaTime($('releaseDate').value,$('releaseTime').value),delay=target-serverNow();
      if(delay<=0)return {ok:false,label:'Release সময় পার হয়ে গেছে।'};
      if(delay>7200000)return {ok:false,label:'Release সময় এখন থেকে ২ ঘণ্টার মধ্যে দিন।'};
      return {ok:true,label:`Release ${$('releaseTime').value} — আর ${Math.ceil(delay/60000)} মিনিট`};
    }catch(e){return {ok:false,label:e.message};}
  }
  function policyNote(){
    if(cfg.policyReview)return 'আগের version-এ "শুধু একই বা পাশের সারি" আর "flexible" দুটোই চালু ছিল। একটি নীতি বেছে নিন; তার আগে Run/Arm হবে না।';
    const p=cfg.seatPolicy,one=cfg.count===1;
    if(p==='strict')return one?'১ সিটে কড়া আর স্বাভাবিক একই: আগে জোড়া-পাশের সিট, তারপর ধারের, শেষে মাঝের।':'শুধু একই বা পাশের সারি। দূরের সারির সিট নেবে না; না পেলে Auto Retry।';
    if(p==='flexible')return one?'সামনের ও পেছনের সারি পুরো বাদ; জোড়া-পাশ → ধার → মাঝ।':'জোড়া অবশ্যই (২/৩ সিট)। সামনের/পেছনের সারি শুধু পাশাপাশি জোড়া হলে। ৪ সিটে জোড়া না থাকলে একই বগির সবচেয়ে ভালো আলাদা ৪টি।';
    return one?'আগে জোড়া-পাশের সিট, তারপর ৩-সিটের ধারের, শেষে মাঝের।':'আগে একই বা পাশের সারি; না পেলে একটা পাশাপাশি জোড়া আর বাকি সিট একই বগির যেকোনো জায়গায়।';
  }
  function checklist(){
    const block=attempt(()=>adapter.blocker()),rel=releaseCheck(),login=attempt(loggedIn);
    return [
      {state:cfg.trip?'ok':'bad',label:cfg.trip?(cfg.template?'Journey আর search route চেনা গেছে':'Journey চেনা গেছে; fresh Search হবে সাইটের সাধারণ route-এ'):'সাইটে একবার সাধারণ Search দিন',required:true},
      ...(cfg.policyReview?[{state:'bad',label:'সিটের নীতি একবার বেছে নিন (আগের দুটো সারি-option একসাথে চালু ছিল)',required:true}]:[]),
      {state:/^\d{3,5}$/.test(cfg.trainId)||(slotMode()&&A.timeSlot(cfg.timeSlot))?'ok':'bad',label:cfg.trainId?`ট্রেন ${cfg.trainId} বাছা হয়েছে`:A.timeSlot(cfg.timeSlot)?`Auto · ${A.timeSlot(cfg.timeSlot).label}`:'একটি ট্রেন অথবা ছাড়ার সময় বাছুন',required:true},
      {state:rel.ok?'ok':'bad',label:rel.label,required:true},
      {state:block?'bad':'ok',label:block?block.message:'সাইটে login, notice বা verification-এর বাধা নেই',required:true},
      {state:login?'ok':'unk',label:login?'Login দেখা যাচ্ছে':'Login নিশ্চিত করা যায়নি; নিজে একবার দেখে নিন'},
      {state:'info',label:(retryEnabled()?`Auto Retry চালু: প্রতি চেষ্টার পরে কমপক্ষে ${cfg.retryEvery} সেকেন্ড বিরতি (সাইট ধীর হলে ১৫ সেকেন্ড পর্যন্ত), সর্বোচ্চ ${cfg.retryLimit} মিনিট`:'Auto Retry বন্ধ: একবারই চেষ্টা হবে')},
      clockItem(),
      {state:'info',label:'Tab সামনে রাখুন, PC sleep/lock বন্ধ রাখুন'}
    ];
  }
  function render(){
    if(retired)return;
    cfg.mode=cfg.count===1?'solo':'family';
    $('trip').textContent=cfg.trip?`${cfg.trip.from} → ${cfg.trip.to}`:'সাইটে From / To / Date / Class পূরণ করুন';
    if(shadow.activeElement!==$('date'))$('date').value=cfg.trip?.date||'';
    options($('minCount'),cfg.count===1?[['1','১টি সিটই লাগবে']]:Array.from({length:cfg.count-1},(_,i)=>{const n=i+2;return [String(n),n===cfg.count?`সব ${cfg.count}টিই লাগবে`:`কমপক্ষে ${n}টি পেলেও চলবে`];}),cfg.minCount);
    $('count').value=String(cfg.count);$('mode').value=cfg.mode;$('minRow').hidden=cfg.count<=2; // 1 or 2 seats: there is nothing lower to choose
    for(const b of shadow.querySelectorAll('#seatPicker button'))b.setAttribute('aria-pressed',String(Number(b.dataset.n)===cfg.count));$('advance').checked=!!cfg.advance;
    $('includeExtra').checked=cfg.includeExtra;$('autoRetry').checked=retryEnabled();$('sound').checked=cfg.sound;$('autoAgree').checked=cfg.autoAgree;$('agreeNote').hidden=!cfg.autoAgree;
    options($('seatPolicy'),[...(cfg.policyReview?[['','— বেছে নিন —']]:[]),['normal','স্বাভাবিক (default)'],['strict','কড়া · শুধু একই বা পাশের সারি'],['flexible','নমনীয় · সিট পাওয়ার সম্ভাবনা বেশি']],cfg.seatPolicy||'');
    $('policyNote').textContent=policyNote();$('policyNote').classList.toggle('error',!!cfg.policyReview);
    $('retryEvery').value=String(cfg.retryEvery);$('retryLimit').value=String(cfg.retryLimit);$('retryOpts').hidden=!retryEnabled();$('retryLimitLabel').hidden=false;
    $('slotBox').hidden=!slotMode();$('backupBox').hidden=slotMode();
    for(const b of shadow.querySelectorAll('[data-slot]'))b.setAttribute('aria-pressed',String(b.dataset.slot===cfg.timeSlot));
    // All selected seats are always in one coach; only the count can be lowered, and only if the user allows it.
    $('retryNote').textContent=cfg.count===1?'লক্ষ্য: ১টি available সিট। ভালো সাধারণ সারি আগে; অন্য কোনো সিট না থাকলে end/gap সারিও নেওয়া যাবে।':cfg.minCount<cfg.count?`সব সিট সবসময় একই বগিতে${cfg.seatPolicy==='strict'?' কাছাকাছি সারিতে':''}, কখনো দুই বগিতে ভাগ হয় না। ${cfg.count}টি একসাথে না পেলে একই বগিতে কমপক্ষে ${cfg.minCount}টি নিয়ে Continue দেবে।`:`লক্ষ্য: ${cfg.count}টি সিটই, সবগুলো একই বগিতে${cfg.seatPolicy==='strict'?' কাছাকাছি সারিতে':''}, ${cfg.seatPolicy==='flexible'?'জোড়া থাকলে জোড়াসহ':'পাশাপাশি জোড়াসহ'}${cfg.seatPolicy==='strict'?'':' (আগে কাছাকাছি সারি, না পেলে বাকি সিট বগির যেকোনো জায়গায়)'}। কম নেবে না${retryEnabled()?`; Auto Retry সর্বোচ্চ ${cfg.retryLimit} মিনিট খুঁজবে।`:'।'}`;
    $('bookingSetup').hidden=atCheckout();$('checkoutCard').hidden=!atCheckout();$('actionbar').hidden=atCheckout();
    if(atCheckout()){const c=checkoutState();$('checkoutTitle').textContent=c.title;$('checkoutSeats').textContent=c.message;}
    const locked=busy||pending||finishing;
    const isBlocked=blockedControls();
    for(const e of shadow.querySelectorAll('input,select,[data-slot],#seatPicker button,#run,#arm,#read,#preview,#reset'))e.disabled=locked||isBlocked;
    $('autoAgree').disabled=locked; // must stay usable while the disclaimer itself is the blocker
    $('autoRetry').disabled=locked||isBlocked||slotMode();
    $('stop').disabled=$('miniStop').disabled=!(busy||pending);updateChip();
    const selected=(attempt(()=>adapter.selectedAnywhere())||[]).length;
    const miniAction=$('miniAction');miniAction.hidden=atCheckout();$('miniStop').hidden=atCheckout();
    if(locked){miniAction.textContent=paused?'Paused':busy?'Running':'Wait';miniAction.dataset.action='none';miniAction.disabled=true;}
    else if(selected){miniAction.textContent='Check seats';miniAction.dataset.action='inspect';miniAction.disabled=false;}
    else{miniAction.textContent=['error','cancelled'].includes(currentPhase)?'Retry':'Run';miniAction.dataset.action='run';miniAction.disabled=isBlocked;}
    $('mode').disabled=true;$('advance').disabled=true;
    $('backupCount').textContent=cfg.backups.length?`· ${cfg.backups.length}টি`:'';
    $('coachPrefInfo').textContent=cfg.coachFirst||cfg.coachSkip?'· চালু':'';
    $('advancedState').textContent=[!slotMode()&&cfg.backups.length?`Backup ${cfg.backups.length}`:'',retryEnabled()?`Retry ${cfg.retryLimit}′`:'Retry OFF',cfg.includeExtra?'XTR ON':'',cfg.coachFirst||cfg.coachSkip?'Coach ✓':'',cfg.autoAgree?'Agree ON':''].filter(Boolean).join(' · ');
    if(shadow.activeElement!==$('coachFirst'))$('coachFirst').value=cfg.coachFirst;if(shadow.activeElement!==$('coachSkip'))$('coachSkip').value=cfg.coachSkip;
    if($('armBox').open&&!locked){const items=checklist();
      $('checklist').replaceChildren(...items.map(i=>{const li=document.createElement('li');li.className=i.state;const span=document.createElement('span');span.textContent=i.label;li.append(span);return li;}));
      $('arm').disabled=isBlocked||items.some(i=>i.required&&i.state!=='ok');}
    // What Run will do, in two lines; the journey card above already names the route.
    $('preflight').textContent=cfg.trip?`${cfg.trainId?`Train ${cfg.trainId}`:`Auto ${A.timeSlot(cfg.timeSlot)?.label||'· সময় বাছুন'}`} · ${cfg.trip.className} · ${attempt(()=>A.dateDisplay(cfg.trip.date))||cfg.trip.date}\nচাই ${cfg.count}টি · ${cfg.minCount===cfg.count?'কমানো হবে না':`কমপক্ষে ${cfg.minCount}টি চলবে`} · ${cfg.includeExtra?'সাধারণ + XTR':'শুধু সাধারণ বগি'}`:'সাইটে journey নির্বাচন করে Search দিন।';
  }
  /* Opt-in (default off): click the official site's Disclaimer "I AGREE" for the user. Only that one component's
     button, only when visible and not covered, at most a few times per page. Every other protected action
     (OTP, CAPTCHA, verification, XTR charge notice, payment) still refuses. */
  function agreeDisclaimer(){
    if(document.visibilityState==='hidden'||!cfg.autoAgree||agreeClicks>=3)return false;
    const button=[...document.querySelectorAll('app-disclaimer-modal button,.disclaimer-bottom-sheet button')].find(b=>
      (/^i agree$/i.test(A.norm(b.textContent))||b.classList.contains('agree-btn'))&&adapter.visible(b)&&!b.disabled);
    if(!button)return false;
    const r=button.getBoundingClientRect();let top=null;const old=host.style.pointerEvents;
    try{host.style.pointerEvents='none';top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);}finally{host.style.pointerEvents=old;}
    if(!r.width||!r.height||!top||!(top===button||button.contains(top)))return false;
    agreeClicks++;button.click();info('Disclaimer-এ I AGREE চাপা হয়েছে (আপনার setting অনুযায়ী)।',false,'ready');return true;
  }
  async function scan(){
    if(retired)return;if(!alive()){retire();return;}
    if(atCheckout())await claimHandoff();
    if(busy||pending||finishing)return;
    if(atCheckout()){const c=checkoutState();info(c.mismatch?`${checkoutText}\n${c.message}`:checkoutText,c.mismatch,'checkout_observed');render();return;}
    const block=adapter.blocker();
    if(block){if(block.kind==='terms'&&agreeDisclaimer()){render();return;}
      // After a failed run the blocker is shown as part of that stop (red); otherwise it is simply the user's next step.
      shownBlocker=block.kind;if(lastRunResult?.error)info(block.message,true);else info(block.message,false,'needs_user');render();return;}
    // The blocker is gone (for example login finished inside the site's app without a page reload): replace its
    // message instead of leaving it on the board.
    if(shownBlocker){shownBlocker=null;lastOptions='';if(currentPhase==='needs_user')currentPhase='ready';
      if(lastRunResult)info(lastRunResult.message,!!lastRunResult.error,lastRunResult.phase||'error');}
    const j=adapter.journey();
    if(j){const sig=JSON.stringify(j.trip);
      if(sig!==lastSiteTrip){
        if(!cfg.trip||JSON.stringify(cfg.sourceTrip)!==sig)cfg.trip={...j.trip};
        cfg.sourceTrip={...j.trip};lastSiteTrip=sig;if(j.template)cfg.template=j.template;persist().catch(()=>{});
      }else if(j.template&&JSON.stringify(j.template)!==JSON.stringify(cfg.template)){cfg.template=j.template;persist().catch(()=>{});}
      // Only a difference needs words: the card above already shows the date and class the page has.
      $('pageState').textContent=A.sameTrip(cfg.trip,j.trip)?'':`পেজে: ${A.dateDisplay(j.trip.date)}, ${j.trip.className} — Run-এ নতুন date/class search হবে`;
    }else $('pageState').textContent='সাধারণ Search-এর ফল এলে train list দেখা যাবে।';
    const trains=adapter.trains(),trainOptions=[['','একটি ট্রেন বেছে নিন · অথবা সময়ভিত্তিক Auto'],...trains.map(t=>[t.id,t.name])];
    if(cfg.trainId&&!trains.some(t=>t.id===cfg.trainId))trainOptions.push([cfg.trainId,`Train ${cfg.trainId} · ফলাফলের অপেক্ষা`]);
    options($('train'),trainOptions,cfg.trainId);
    const classNames=new Set([cfg.trip?.className,j?.trip.className].filter(Boolean));
    for(const e of document.querySelectorAll('#choose_class option,span.seat-class-name')){const t=A.norm(e.matches('option')?e.value:e.textContent);if(/^[A-Z_]{2,18}$/.test(t))classNames.add(t);}
    options($('className'),[...classNames].map(x=>[x,x]),cfg.trip?.className);
    const co=cfg.trainId?attempt(()=>adapter.coaches(cfg.trainId)):null;
    const coachOptions=[['auto',cfg.includeExtra?'Auto · সাধারণ + XTR':'Auto · সাধারণ বগি'],...(co?.options||[]).map(o=>[o.name,`${o.name}${o.extra?' · extra charge':''}${o.count===null?'':` · ${o.count} সিট`}`])];
    if(cfg.coach!=='auto'&&!coachOptions.some(o=>o[0]===cfg.coach))coachOptions.push([cfg.coach,`${cfg.coach} · map খুললে যাচাই হবে`]);
    options($('coach'),coachOptions,cfg.coach);
    // Backup choices: every train · class listed on this search page except the primary one.
    const primary=`${cfg.trainId}|${cfg.trip?.className||''}`,combos=[];
    for(const t of trains)for(const c of new Set([...t.card.querySelectorAll('span.seat-class-name')].map(e=>A.norm(e.textContent)).filter(n=>/^[A-Z_]{2,18}$/.test(n))))
      if(`${t.id}|${c}`!==primary)combos.push([`${t.id}|${c}`,`${t.name} · ${c}`]);
    for(const b of cfg.backups){const v=`${b.trainId}|${b.className}`;if(v!==primary&&!combos.some(o=>o[0]===v))combos.push([v,`Train ${b.trainId} · ${b.className} · ফলাফলের অপেক্ষা`]);}
    ['backup1','backup2'].forEach((id,i)=>{const b=cfg.backups[i];options($(id),[['','— নেই —'],...combos],b?`${b.trainId}|${b.className}`:'');});
    const digest=JSON.stringify([trains.map(t=>t.id),co?.current.name]);
    // Until the page knows whether an Auto Retry search opened it, keep "reading" instead of flashing "ready".
    if(digest!==lastOptions&&!claiming){lastOptions=digest;if(!lastRunResult)info(trains.length?`${trains.length}টি ট্রেন পড়া হয়েছে। ট্রেন ও সিটের পছন্দ ঠিক করে Run দিন।`:'সাইটে From / To / Date / Class দিয়ে Search Trains দিন।',false,'ready');}
    render();
  }
  function collect(){
    if(!cfg.trip)throw new Error('প্রথমে সাইটে journey পূরণ করে Search দিন।');
    const date=A.dateISO($('date').value);if(!date)throw new Error('যাত্রার তারিখ দিন।');
    cfg.trip={...cfg.trip,date,className:$('className').value};cfg.count=C.quantity($('count').value);cfg.mode=cfg.count===1?'solo':'family';cfg.minCount=C.seatRange(cfg.count,$('minCount').value,cfg.mode).minimum;cfg.advance=true;cfg.coach=$('coach').value||'auto';cfg.includeExtra=$('includeExtra').checked===true;
    if(slotMode()?!A.timeSlot(cfg.timeSlot):!/^\d{3,5}$/.test(cfg.trainId))throw new Error('একটি ট্রেন অথবা নিচের চারটি ছাড়ার সময়ের একটি বেছে নিন।');
    if(cfg.policyReview||!C.seatPolicy(cfg.seatPolicy))throw new Error('সিটের নীতি একবার বেছে নিন: আগের version-এ "শুধু একই বা পাশের সারি" আর "flexible" দুটোই চালু ছিল, যা একসাথে চলে না।');
    const flags=C.policyFlags(cfg.seatPolicy);
    const backups=cfg.backups.filter(b=>!(b.trainId===cfg.trainId&&b.className===cfg.trip.className));
    return {trip:{...cfg.trip},trainId:cfg.trainId,timeSlot:slotMode()?cfg.timeSlot:null,className:cfg.trip.className,backups:slotMode()?[]:backups,coachFirst:cfg.coachFirst,coachSkip:cfg.coachSkip,count:cfg.count,minCount:cfg.minCount,mode:cfg.mode,coach:cfg.coach,includeExtra:cfg.includeExtra,advance:cfg.advance,
      seatPolicy:flags.seatPolicy,strictRows:flags.strictRows,flexSeats:flags.flexSeats,
      retry:retryEnabled()?{attempt:1,startedAt:0,every:cfg.retryEvery*1000,limit:cfg.retryLimit*60000,delay:cfg.retryEvery*1000}:null};
  }
  function check(runEpoch){if(runEpoch!==epoch||!busy)throw new Error('Stopped.');if(document.visibilityState==='hidden')throw Object.assign(new Error('Tab আড়ালে গেছে। আবার Run দেওয়ার আগে সাইটের সিট দেখুন।'),{code:'hidden'});
    if(deadline&&Date.now()>deadline)throw Object.assign(new Error('Run timeout. সাইটের অবস্থা দেখে নিজে পরের ধাপ নিন।'),{code:'not_ready'});}
  function cleanup(){clearTimeout(timer);timer=null;clearTimeout(retryTimer);retryTimer=null;clearInterval(heartbeat);heartbeat=null;}
  // "সময়: ট্রেন ও class 0.4s · Seat map 0.6s · …" from the attempt's own timing marks (shown after every run).
  const phaseLabel={train:'ট্রেন ও class',map:'Seat map',coach:'বগি যাচাই',seats:'সিট select',continue:'Continue'};
  const sec=ms=>`${(ms/1000).toFixed(ms<10000?1:0)}s`;
  function timingLine(r,boot=bootMs){
    // Page load counts only when the run itself opened this page (Arm or an Auto Retry search).
    const snap=r?attempt(()=>r.snapshot()):null,p=snap&&globalThis.RRTiming?.phases?attempt(()=>globalThis.RRTiming.phases(snap,snap.environment?.page_loaded_by_run?boot:null)):null;if(!p)return '';
    const parts=p.items.map(i=>`${phaseLabel[i.key]} ${sec(i.ms)}${i.key==='coach'&&p.coach_switches?` (${p.coach_switches}টি বগি বদল)`:''}`);
    return `\nসময়: ${p.boot_ms!==null?`পেজ লোড ${sec(p.boot_ms)} · `:''}${parts.length?parts.join(' · ')+' · ':''}মোট ${sec(p.total_ms)}${p.choices_checked>1?` · ${p.choices_checked}টি ${slotMode()?'ট্রেন':'পছন্দ'} দেখা হয়েছে`:''}`;
  }
  const retrySummary=r=>r&&r.attempt>1?`\nAuto Retry: ${r.attempt}টি চেষ্টা, ${Math.max(1,Math.round((Date.now()-r.startedAt)/1000))} সেকেন্ডে।`:'';
  async function finish(message,error=false,cancelled=false,phase=null){
    if(finishing)return;
    finishing=true;++epoch;busy=false;pending=false;paused=null;retryPlan=null;cleanup();clearPreview();
    for(const wake of [...waitCancels])wake();
    const old=token,r=recorder;token=null;recorder=null;
    if(error||cancelled){const selected=attempt(()=>adapter.selectedAnywhere())||[];
      if(selected.length)message+=`\n${selected.length} সিট selected থাকতে পারে: ${selected.join(', ')}। স্বয়ংক্রিয় deselect / retry হয়নি।`;
    }
    message+=timingLine(r)+retrySummary(activeRetry);activeRetry=null;$('retryInfo').hidden=true;
    const outcome=cancelled?'cancelled':error?'error':'completed';
    currentPhase=phase||(cancelled?'cancelled':error?'error':currentPhase==='continue_dispatched'?'continue_dispatched':'completed');
    lastRunResult={message,error,phase:currentPhase,outcome,finishedAt:Date.now()};
    info(message,error,currentPhase);render();
    if(error&&!cancelled)alertUser('error');else if(!error&&!cancelled)alertUser('success');
    await send({type:'run_status_save',status:lastRunResult}).catch(()=>{});
    // Allow the checked engine wait to settle before freezing its cancellation record.
    await Promise.resolve();await Promise.resolve();
    if(r&&old){r.mark('run_ended',{outcome:cancelled?'cancelled':error?'error':'completed'});await saveTiming(old,r);}
    if(old&&(error||cancelled))await timingSend({type:'timing_cancel',token:old});
    if(!error&&!cancelled)await claimHandoff();
    if(old)await send({type:'release',token:old}).catch(()=>{});
    navigating=false;finishing=false;render();
  }
  // No heartbeat while a page change is in flight: the old page would otherwise renew the lock with a short lease.
  function keepLease(runEpoch){heartbeat=setInterval(async()=>{if(runEpoch!==epoch||!busy||navigating||continueSent)return;const r=await send({type:'heartbeat',token}).catch(()=>null);if(runEpoch===epoch&&!navigating&&!continueSent&&!r?.ok)finish(r?.reason||'Run lock হারিয়েছে। আবার সাইট দেখুন।',true);},8000);}
  /* 'redraw': the control the engine found is gone or switched off before the click was sent (the site redraws its
     cards while its live counters update). The engine finds it again; before any seat click it is retryable. A control
     that is still there but covered is never treated as a redraw and never clicked through. */
  const redrawn=what=>Object.assign(new Error(what),{code:'redraw'});
  async function click(e,runEpoch,guard,beforeDispatch){
    check(runEpoch);const b=adapter.blocker();if(b)throw new Error(b.message);
    if(!e?.isConnected)throw redrawn('The website control was redrawn before the click.');
    if(e.disabled||e.getAttribute('aria-disabled')==='true')throw redrawn('The website control is not ready.');
    if(C.isProtectedAction(adapter.text(e)))throw new Error('এই ধাপ সাইটে নিজে সম্পূর্ণ করুন।');
    const center=()=>e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    let top=null;
    const hit=()=>{const r=e.getBoundingClientRect();const oldPointer=host.style.pointerEvents;
      try{host.style.pointerEvents='none';top=r.width&&r.height?document.elementFromPoint(r.x+r.width/2,r.y+r.height/2):null;}finally{host.style.pointerEvents=oldPointer;}
      return !!top&&(top===e||e.contains(top));};
    const before=e.getBoundingClientRect();
    if(!(before.width&&before.height&&before.x>=0&&before.y>=0&&before.x+before.width<=globalThis.innerWidth&&before.y+before.height<=globalThis.innerHeight))center();
    /* Covered is checked again, never clicked through:
       - the site's fixed header (z-index 999) covers a control scrolled under it: bring it to the middle;
       - a train card that is still opening (height animates 0 → 267 px in 0.2 s, overflow hidden) hides its Book Now
         for a moment: wait up to 1.5 s, re-centring as the layout moves. A real modal or notice still covers it then. */
    let free=hit();
    for(const end=Date.now()+1500;!free&&Date.now()<end;){
      if(!e.isConnected)throw redrawn('The website control was redrawn while it was being uncovered.');
      center();free=hit();if(free)break;
      await new Promise(r=>setTimeout(r,100));check(runEpoch);
      if(!e.isConnected)throw redrawn('The website control was redrawn while it was being uncovered.');
      free=hit();
    }
    if(!free){const what=top?`${top.tagName.toLowerCase()}${top.className&&typeof top.className==='string'?'.'+top.className.trim().split(/\s+/).slice(0,2).join('.'):''}`:'কিছু নেই (control-টি দেখা যাচ্ছে না)';
      throw new Error(`Railway control-টি অন্য site element দিয়ে ঢাকা বা inactive (উপরে: ${what.slice(0,60)})। Notice/modal বন্ধ করে আবার Run দিন।`);}
    check(runEpoch);const latestBlocker=adapter.blocker();if(latestBlocker)throw new Error(latestBlocker.message);
    if(!e.isConnected||e.disabled||e.getAttribute('aria-disabled')==='true')throw redrawn('The website control changed before dispatch.'); // retryable only before any seat click
    guard?.();check(runEpoch);beforeDispatch?.();e.click();
  }
  function showRetry(r,extra=''){
    if(!r||r.attempt<=1&&!extra){$('retryInfo').hidden=true;return;}
    const secs=Math.max(0,Math.round((Date.now()-(r.startedAt||Date.now()))/1000));
    $('retryInfo').hidden=false;$('retryInfo').textContent=`চেষ্টা #${r.attempt} · ${Math.floor(secs/60)}:${String(secs%60).padStart(2,'0')} মিনিট${extra}`;
  }
  /* Auto Retry: only for failures before any seat click, with nothing selected on the site and no blocker.
     Each new attempt is a fresh official search (page reload), exactly like Arm. Stop/Esc ends it at any time. */
  async function onRunError(e,plan,runEpoch){
    if(runEpoch!==epoch)return;
    const r=plan.retry;
    if(r&&e.code==='hidden'&&!e.afterClick&&!continueSent){
      const selected=attempt(()=>adapter.selectedAnywhere());
      if(Array.isArray(selected)&&!selected.length){pauseRetry(plan);return;}
    }
    if(r&&e.retryable&&!continueSent){
      const selected=attempt(()=>adapter.selectedAnywhere());
      const blocked=attempt(()=>adapter.blocker());
      if(Array.isArray(selected)&&!selected.length&&!blocked){
        const delay=C.retryDelay(r.every,r.delay,slowAttempt(e));
        if(Date.now()-r.startedAt+delay>r.limit){finish(`${e.message}\nAuto Retry-এর সময়সীমা (${Math.round(r.limit/60000)} মিনিট) শেষ।`,true);return;}
        await scheduleRetry(plan,e,runEpoch,delay,delay);return;
      }
    }
    // A sent seat click the site never confirmed, or refused while other seats are held, is the user's step (amber).
    finish(e.message,true,false,['ack_unknown','seat_refused'].includes(e.code)?'needs_user':null);
  }
  /* Was this attempt slow on the site's side? (page load, train list, busy seat request) → C.retryDelay grows the pause. */
  function slowAttempt(e){
    const snap=recorder?attempt(()=>recorder.snapshot()):null;
    const p=snap&&globalThis.RRTiming?.phases?attempt(()=>globalThis.RRTiming.phases(snap,snap.environment?.page_loaded_by_run?bootMs:null)):null;
    return C.attemptSlow({code:e?.code,bootMs:p?.boot_ms??null,trainMs:p?.items.find(i=>i.key==='train')?.ms??null,totalMs:p?.total_ms??null});
  }
  async function scheduleRetry(plan,e,runEpoch,delay=plan.retry.delay||plan.retry.every,adaptive=null){
    if(recorder){recorder.mark('attempt_ended',{outcome:'retry',code:e.code||null,...(adaptive!==null?{delay_ms:adaptive}:{})});await saveTiming(token,recorder);}
    if(runEpoch!==epoch||!busy)return;
    const r=plan.retry,next={...plan,refreshAtStart:true,retry:{...r,attempt:r.attempt+1,delay:adaptive??r.delay??r.every}};
    activeRetry=r;retryPlan=plan;const at=Date.now()+delay;
    // The expanded panel keeps the whole reason (every train/choice line); the mini bar names what is being looked for.
    const reason=String(e.message||'').trim().slice(0,700);
    const looking=`${plan.trainId?`ট্রেন ${plan.trainId}`:A.timeSlot(plan.timeSlot)?.label||'Auto'} · ${plan.className} · ${plan.count}টি`;
    const took=timingLine(recorder).replace('\nসময়:','\nএই চেষ্টার সময়:');
    const slower=adaptive!==null&&adaptive>r.every?`\nসাইট ধীর, তাই বিরতি ${Math.round(adaptive/100)/10} সেকেন্ড (আপনার বাছা ${r.every/1000} সেকেন্ডের বেশি, সর্বোচ্চ ১৫)।`:'';
    info(`${reason}${took}${slower}\nএকটু পরে fresh Search করে আবার খুঁজবে। থামাতে Stop বা Esc চাপুন।`,false,'retry_wait');
    const tick=()=>{if(runEpoch!==epoch)return;const left=Math.max(0,at-Date.now());
      showRetry(r,` · পরের চেষ্টা ${Math.ceil(left/1000)}s`);$('miniText').textContent=`↻ #${r.attempt} · ${Math.ceil(left/1000)}s · ${looking}`;
      if(left<=0){retryTimer=null;retryPlan=null;execute(next,runEpoch).catch(err=>onRunError(err,next,runEpoch));return;}
      retryTimer=setTimeout(tick,Math.min(250,left));};
    tick();
  }
  /* Auto Retry pause: the tab was hidden before any seat click. Chrome slows hidden tabs and nobody is watching,
     so nothing is clicked; the run lock is released and the next attempt starts (fresh search) as soon as the
     tab is visible again. Stop/Esc ends it; the time limit keeps counting while paused. */
  async function pauseRetry(plan){
    if(paused||finishing||!busy)return;
    ++epoch;clearTimeout(retryTimer);retryTimer=null;retryPlan=null;clearInterval(heartbeat);heartbeat=null;
    for(const wake of [...waitCancels])wake();
    const old=token,r=recorder;token=null;recorder=null;paused={plan,since:Date.now()};activeRetry=plan.retry;
    showRetry(plan.retry,' · বিরতিতে');
    info('Tab আড়ালে গেছে, তাই Auto Retry বিরতিতে। কোনো সিট click করা হয়নি।\nএই tab-এ ফিরলেই fresh Search করে আবার খুঁজবে। থামাতে Stop বা Esc চাপুন।',false,'paused');
    $('miniText').textContent='⏸ Auto Retry বিরতিতে · tab-এ ফিরলে চলবে';render();
    if(old&&r){r.mark('attempt_ended',{outcome:'paused'});await saveTiming(old,r);}
    if(old)await send({type:'release',token:old}).catch(()=>{});
    if(document.visibilityState==='visible')resumeRetry();
  }
  async function resumeRetry(){
    const p=paused;if(!p||finishing)return;paused=null;
    const r=p.plan.retry;
    if(Date.now()-r.startedAt>=r.limit){await finish(`Auto Retry-এর সময়সীমা (${Math.round(r.limit/60000)} মিনিট) tab আড়ালে থাকার সময় শেষ হয়েছে। দরকার হলে আবার Run দিন।`,true);return;}
    const runEpoch=++epoch,newToken=crypto.randomUUID();
    info('Tab-এ ফিরেছেন। Auto Retry আবার শুরু হচ্ছে…',false,'retry_wait');render();
    const result=await send({type:'acquire',token:newToken}).catch(()=>null);
    if(runEpoch!==epoch){if(result?.ok)await send({type:'release',token:newToken}).catch(()=>{});return;}
    if(!result?.ok){await finish(result?.reason||'Run lock পাওয়া যায়নি। আবার Run দিন।',true);return;}
    token=newToken;keepLease(runEpoch);scheduleRetry(p.plan,{message:'Tab-এ ফিরেছেন।'},runEpoch,0);
  }
  async function execute(plan,runEpoch){
    const count=C.quantity(plan.count);plan={...plan,count,mode:count===1?'solo':'family',advance:true};
    // A plan from v0.9.x (navigation in flight across an update) may carry limit 0 (unlimited): bound it like every v1.0 plan.
    if(plan.retry&&!(plan.retry.limit>0))plan.retry={...plan.retry,limit:C.RETRY_DEFAULT_MIN*60000};
    activeRetry=plan.retry||null;showRetry(plan.retry);
    if(runEpoch!==epoch||!busy)throw new Error('Stopped.');deadline=0;check(runEpoch);
    if(plan.retry&&Date.now()-plan.retry.startedAt>=plan.retry.limit)throw Object.assign(new Error('Auto Retry-এর সময়সীমা শেষ। কোনো নতুন সিট click করা হয়নি।'),{code:'retry_expired'});
    deadline=Date.now()+90000;collapsed(true);clearPreview();
    const b=adapter.blocker();if(b)throw new Error(b.message);
    if(adapter.selectedAnywhere().length)throw new Error('সিট আগে থেকেই selected আছে। সেগুলো নিয়ে সাইটে Continue করুন।');
    if(plan.refreshAtStart||loc.pathname!=='/booking/train/search'||!A.sameTrip(adapter.journey()?.trip,plan.trip)){
      const target=A.safeSearchURL(loc.origin,plan.trip,cfg.template);info(plan.retry?.attempt>1?`চেষ্টা #${plan.retry.attempt}: journey আবার Search করা হচ্ছে…`:'আপনার journey একবার Search করা হচ্ছে…',false,plan.retry?.attempt>1?'retry_wait':'train_search');
      const r=await send({type:'navigate',token,target,plan:{...plan,refreshAtStart:false}});check(runEpoch);if(!r?.ok)throw new Error(r?.reason||'Search navigation could not be prepared.');
      if(recorder){await saveTiming(token,recorder);check(runEpoch);}
      await send({type:'run_status_save',status:{message:'Search page load হচ্ছে; তারপর একই Run resume হবে।',error:false,phase:'train_search',outcome:'running',finishedAt:null}}).catch(()=>{});check(runEpoch);
      if(plan.retry&&Date.now()-plan.retry.startedAt>=plan.retry.limit)throw new Error('Auto Retry-এর সময়সীমা শেষ। Search পাঠানো হয়নি।');
      navigating=true;if(target===loc.href)loc.reload();else loc.assign(target);return;
    }
    recorder=makeRecorder(plan);revision=0;recorder?.mark('execute_entered',{attempt:plan.retry?.attempt||1});
    const runToken=token;
    const engine=globalThis.RREngine.create(adapter,{
      check:()=>check(runEpoch),now:()=>Date.now(),hrnow:()=>performance.now(),timing:recorder||undefined,waitChange,
      prepareContinue:async expected=>{if(!recorder)throw new Error('Timing recorder unavailable; selected সিট নিয়ে সাইটে Continue করুন।');const x=snapshot(recorder);
        const r=await timingSend({type:'timing_prepare',token:runToken,snapshot:x,expected,path:loc.pathname});check(runEpoch);
        if(!r?.ok)throw new Error('Checkout handoff প্রস্তুত করা যায়নি। Selected সিট নিজে যাচাই করে সাইটে Continue করুন।');},
      beforeContinueClick:()=>{continueSent=true;}, // hidden/unload after this point is the expected checkout navigation
      continueFailed:()=>{continueSent=false;},
      continueDispatched:async()=>{if(!recorder)return;await timingSend({type:'timing_dispatch',token:runToken,wall:Date.now()});await claimHandoff();},
      extendDeadline:ms=>{if(runEpoch===epoch&&deadline)deadline=Math.max(deadline,Date.now()+ms);},
      sleep:ms=>new Promise(r=>setTimeout(r,ms)),progress:(message,phase)=>info(message,false,phase),click:(e,guard,before)=>click(e,runEpoch,guard,before),openClass:id=>openClasses.get(id),
      select:async(e,value)=>{check(runEpoch);if(!adapter.visible(e)||e.disabled)throw new Error('Coach dropdown is not ready.');const set=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set;set.call(e,value);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}
    });
    const result=await engine.run(plan);if(runEpoch!==epoch)return;
    await finish(`সিট নির্বাচিত: ${result.targetCount}/${result.requestedCount}${result.reduced?' (আপনার অনুমোদিত fallback)':''}\n${result.timeSlot?`Auto ${A.timeSlot(result.timeSlot).label}: `:result.targetIndex?`${['','২য়','৩য়'][result.targetIndex]} পছন্দ: `:''}${result.trainName||`ট্রেন ${result.trainId}`} · ${result.className}\n${(lastExplanation=C.explainSeats(result,plan.seatPolicy)).join('\n')}\n${result.continued?'Continue Purchase একবার পাঠানো হয়েছে; checkout page এখনো নিশ্চিত নয়।':'সাইটে Continue Purchase চাপুন।'} OTP / passenger information / payment সাইটে সম্পূর্ণ করুন।`);
  }
  async function start(scheduled){
    if(retired||busy||pending||finishing)return;let plan,target;
    try{plan=collect();const b=adapter.blocker();if(b)throw new Error(b.message);if(adapter.selectedAnywhere().length)throw new Error('আগের selected সিট নিয়ে সাইটে Continue করুন, অথবা নিজে deselect করুন।');
      if(loc.pathname!=='/booking/train/search'||!A.sameTrip(adapter.journey()?.trip,plan.trip))A.safeSearchURL(loc.origin,plan.trip,cfg.template);
      if(scheduled){A.safeSearchURL(loc.origin,plan.trip,cfg.template);plan.refreshAtStart=true;target=C.dhakaTime($('releaseDate').value,$('releaseTime').value);const delay=target-serverNow();if(delay<=0||delay>7200000)throw new Error('Release সময় এখন থেকে ২ ঘণ্টার মধ্যে দিন।');}
    }catch(e){info(e.message,true);return;}
    unlockAudio();clearTimeout(titleTimer);if(titleBase!==null){document.title=titleBase;}
    lastRunResult=null;lastExplanation=null;continueSent=false;currentPhase=scheduled?'armed':'train_search';pending=true;const runEpoch=++epoch,newToken=crypto.randomUUID();render();
    await send({type:'run_status_clear'}).catch(()=>{});if(runEpoch!==epoch)return;
    const result=await send({type:'acquire',token:newToken}).catch(()=>null);
    if(runEpoch!==epoch){if(result?.ok)await send({type:'release',token:newToken}).catch(()=>{});return;}pending=false;
    if(!result?.ok){info(result?.reason||'Extension reload করুন। Run lock পাওয়া যায়নি।',true);render();return;}
    token=newToken;busy=true;deadline=0;keepLease(runEpoch);render();try{await persist();}catch{await finish('পছন্দ save করা যায়নি। Extension reload করুন।',true);return;}if(runEpoch!==epoch)return;
    // The retry clock starts when the first attempt really starts (now, or at the Arm release time).
    const perform=()=>{if(plan.retry)plan.retry={...plan.retry,startedAt:Date.now()};return execute(plan,runEpoch).catch(e=>onRunError(e,plan,runEpoch));};if(!scheduled){perform();return;}
    const wall=Date.now(),mono=performance.now();let fired=false,resynced=false;
    if(clockStale())measureServerClock();
    const tick=()=>{if(runEpoch!==epoch)return;if(Math.abs(Date.now()-wall-(performance.now()-mono))>1000){finish('Windows clock বদলেছে। সময় মিলিয়ে আবার Arm দিন।',true);return;}
      const now=serverNow(); // the site's clock when it could be read, else the PC clock
      if(!resynced&&target-now<75000&&target-now>20000){resynced=true;measureServerClock();} // fresh reading shortly before release
      // Fire only when even the earliest possible site time has reached the release: an early Search shows 0 tickets and
      // costs a whole retry pause, while waiting out the measured uncertainty costs at most that uncertainty.
      const gate=C.gate(now-(clockSync?.uncertainty||0),target,fired,document.visibilityState!=='hidden');
      if(gate==='stop_hidden'||gate==='stop_late'){finish(gate==='stop_hidden'?'Tab আড়ালে গেছে। Run বন্ধ।':'সময় ২ সেকেন্ডের বেশি পেরিয়ে গেছে। Run বন্ধ।',true);return;}
      if(gate==='fire'){fired=true;$('clock').textContent='RUN';perform();return;}
      const seconds=Math.ceil((target-now)/1000);$('clock').textContent=`${String(Math.floor(seconds/3600)).padStart(2,'0')}:${String(Math.floor(seconds/60)%60).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;timer=setTimeout(tick,Math.min(200,Math.max(10,target-now)));
    };info('Armed: নির্ধারিত বাংলাদেশ সময়ে (সাইটের ঘড়িতে) একবার fresh Search করে চালাবে। এই tab সামনে রাখুন।',false,'armed');tick();
  }
  $('collapse').onclick=()=>collapsed(true);$('expand').onclick=()=>collapsed(false);$('stop').onclick=$('miniStop').onclick=$('chipStop').onclick=()=>finish('Stopped. Selected সিট থাকলে সাইটে দেখে পরের ধাপ নিন।',false,true);
  $('miniAction').onclick=()=>{$('miniAction').dataset.action==='inspect'?collapsed(false):$('miniAction').dataset.action==='run'&&start(false);};
  $('run').onclick=()=>start(false);$('arm').onclick=()=>start(true);$('read').onclick=()=>{lastOptions='';scan();};
  for(const b of shadow.querySelectorAll('#seatPicker button'))b.onclick=()=>{if(b.disabled)return;$('count').value=b.dataset.n;$('count').onchange();};
  for(const id of ['count','minCount','coach'])$(id).onchange=()=>{const before=cfg.count;cfg[id]=id==='coach'?$(id).value:C.quantity($(id).value);
    // A new seat count starts at its full count (all seats, one coach); the user can lower it afterwards.
    cfg.minCount=id==='count'&&cfg.count!==before?cfg.count:Math.min(cfg.count,cfg.minCount);cfg.mode=cfg.count===1?'solo':'family';clearPreview();render();persist().catch(()=>{});};
  $('includeExtra').onchange=()=>{cfg.includeExtra=$('includeExtra').checked;clearPreview();render();persist().catch(()=>{});};
  $('autoRetry').onchange=()=>{cfg.autoRetry=$('autoRetry').checked;render();persist().catch(()=>{});};
  $('seatPolicy').onchange=()=>{const v=C.seatPolicy($('seatPolicy').value);if(!v){render();return;}cfg.seatPolicy=v;cfg.policyReview=false;clearPreview();render();persist().catch(()=>{});};
  for(const id of ['backup1','backup2'])$(id).onchange=()=>{
    const picks=[$('backup1').value,$('backup2').value].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).map(v=>{const [trainId,className]=v.split('|');return {trainId,className};});
    cfg.backups=picks.slice(0,2);render();persist().catch(()=>{});};
  for(const id of ['coachFirst','coachSkip']){$(id).oninput=()=>{cfg[id]=$(id).value.slice(0,80);render();};$(id).onchange=()=>{cfg[id]=$(id).value.slice(0,80);render();persist().catch(()=>{});};}
  $('sound').onchange=()=>{cfg.sound=$('sound').checked;if(cfg.sound){unlockAudio();}persist().catch(()=>{});};
  $('autoAgree').onchange=()=>{cfg.autoAgree=$('autoAgree').checked;agreeClicks=0;render();persist().catch(()=>{});
    if(alive())chrome.storage.local.set({[AGREE_KEY]:{on:cfg.autoAgree,at:Date.now()}}).catch(()=>{});scan();};
  for(const id of ['retryEvery','retryLimit'])$(id).onchange=()=>{cfg[id]=Number($(id).value);render();persist().catch(()=>{});};
  $('armBox').addEventListener('toggle',()=>{if($('armBox').open&&clockStale())measureServerClock();render();});for(const id of ['releaseDate','releaseTime'])$(id).addEventListener('input',()=>render());
  $('train').onchange=()=>{cfg.trainId=$('train').value;cfg.coach='auto';clearPreview();scan();persist().catch(()=>{});};
  for(const b of shadow.querySelectorAll('[data-slot]'))b.onclick=()=>{cfg.timeSlot=b.dataset.slot;clearPreview();render();persist().catch(()=>{});};
  for(const id of ['date','className'])$(id).onchange=()=>{if(cfg.trip){cfg.trip={...cfg.trip,[id]:$(id).value};scan();persist().catch(()=>{});}};
  $('preview').onclick=()=>{try{clearPreview();const p=collect(),b=adapter.blocker();if(b)throw new Error(b.message);if(!A.sameTrip(adapter.journey()?.trip,p.trip))throw new Error('Preview-এর জন্য সাইটে ওই journey search করে map খুলুন।');
    const open=p.trainId?[p.trainId]:adapter.slotTrains(p.timeSlot,p.trip).eligible.filter(t=>attempt(()=>adapter.coaches(t.trainId))&&adapter.activeClass(t.trainId)===p.className).map(t=>t.trainId);
    if(open.length!==1)throw new Error('Preview-এর জন্য ওই সময়ের ঠিক একটি train-এর নির্বাচিত class-এর map খুলুন।');
    const s=adapter.seats(open[0]);if(p.coach!=='auto'&&p.coach!==s.coach.name)throw new Error('Preview-এর আগে সাইটে ওই বগি বেছে নিন।');const group=C.chooseSeatRange(s.items,p.count,p.minCount,p.mode,{maxRows:2,relaxRows:!p.strictRows,flex:p.flexSeats===true});
    for(const seat of group.seats){const e=seat.node;outlines.push([e,e.style.outline,e.style.outlineOffset]);e.style.outline='3px dashed #c88a06';e.style.outlineOffset='2px';}info(`Preview (শুধু খোলা বগি): চাই ${p.count}টি / পাওয়া ${group.targetCount}টি\n${group.seats.map(x=>x.id).join(', ')} — বগি ${s.coach.name}${group.pair.length?`\nপাশাপাশি জোড়া: ${group.pair.join(' + ')}`:''}\nRun অন্য উপযুক্ত বগিতেও চাওয়া সংখ্যা খুঁজবে। কোনো সিট click করা হয়নি।`);
  }catch(e){info(e.message,true);}};
  $('diagnostics').onclick=()=>{const data=adapter.diagnostics(cfg.trainId);data.extensionVersion=VERSION;data.liveBookingVerified=false;data.lastRun=lastRunResult;const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='RAR_Rail_Assist_Diagnostics.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  $('timing').onclick=async()=>{try{
    const r=await timingSend({type:'timing_export'});
    if(!r.segments?.length){info('এই tab-এ timing record নেই। Practice mode-এও flow দেখা যায়।',true);return;}
    const data=globalThis.RRTiming.stitch(r.segments);data.status=r.status;data.history={retained:r.segments.length,truncated:r.truncated||0,limit:r.limit||8,includes_handoff:r.segments.some(s=>s.segment?.id==='handoff')};
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='RAR_Rail_Assist_Timing.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    info(`Timing saved (${r.status}): ${data.totals.instrumented_total_ms} ms instrumented processing। এটা মোট extension time নয়।`);
  }catch(e){info(e.message,true);}};
  $('reset').onclick=async()=>{clearPreview();if(!alive()){retire();return;}await chrome.storage.local.set({[AGREE_KEY]:{on:false,at:Date.now()}});await chrome.storage.local.remove(key);loc.reload();};
  $('releaseDate').value=new Date(Date.now()+21600000).toISOString().slice(0,10);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(busy||pending))finish('Stopped with Esc. সাইটের selected সিট নিজে দেখুন।',false,true);});
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState!=='hidden'){if(paused)resumeRetry();return;}
    if(navigating||continueSent||!(busy||pending)||paused||finishing)return;
    if(busy&&activeRetry&&retryTimer&&retryPlan){pauseRetry(retryPlan);return;} // between attempts
    // During an Auto Retry attempt the engine stops at its next check: before any seat click that pauses,
    // after a seat click it stops as before. Wake its waits so that check happens now.
    if(busy&&activeRetry){for(const wake of [...waitCancels])wake();return;}
    finish('Tab আড়ালে গেছে। Run বন্ধ।',true);
  });
  addEventListener('pagehide',()=>{cleanup();if(token&&!navigating)send({type:'release',token}).catch(()=>{});});
  chrome.runtime.onMessage.addListener(m=>{
    if(retired)return;
    if(m?.type==='toggle'||m?.type==='command'&&m.command==='toggle-panel'){collapsed(!$('wrap').classList.contains('collapsed'));return;}
    if(m?.type!=='command'||atCheckout())return;
    // A shortcut is the user's own Run/Stop, with exactly the same checks as the buttons.
    if(m.command==='run-now'&&!(busy||pending||finishing))start(false);
    else if(m.command==='stop-run'&&(busy||pending))finish('Stopped (keyboard shortcut)। Selected সিট থাকলে সাইটে দেখে পরের ধাপ নিন।',false,true);
  });
  document.addEventListener('click',e=>{const button=e.target.closest?.('button.book-now-btn');if(!button)return;for(const t of adapter.trains())if(t.card.contains(button))for(const label of t.card.querySelectorAll('span.seat-class-name')){const name=A.norm(label.textContent),section=attempt(()=>adapter.classSection(t.id,name));if(section?.button===button)openClasses.set(t.id,name);}},true);
  /* ---- v1.0 native side panel bridge (docs/05_Schema.md §3) ----
     The side panel is a second VIEW of this one controller. It receives a snapshot of the panel (texts, control values,
     disabled/hidden states) and sends allow-listed actions that press these same controls, so every check, disabled
     state and safety rule is exactly the classic panel's. Only this extension's sidepanel.html may connect. */
  const CONTROL_IDS=['date','className','train','coach','minCount','seatPolicy','includeExtra','autoRetry','sound','autoAgree','retryEvery','retryLimit','backup1','backup2','coachFirst','coachSkip','releaseDate','releaseTime'];
  const BUTTON_IDS=['run','stop','arm','read','preview','diagnostics','timing','reset'];
  const TEXT_IDS=['phase','status','retryInfo','trip','pageState','preflight','advancedState','retryNote','policyNote','backupCount','coachPrefInfo','clock','keysNote','slotNote','checkoutTitle','checkoutSeats'];
  const HIDE_IDS=['bookingSetup','checkoutCard','actionbar','minRow','slotBox','backupBox','retryOpts','retryLimitLabel','agreeNote','retryInfo'];
  function applyView(){
    const side=uiMode==='side'&&(!!spPort||spExpected);
    $('wrap').classList.toggle('sp',side);updateChip();
  }
  function updateChip(){
    const chip=$('chip');if(!chip)return;
    chip.dataset.tone=$('board').dataset.tone||'idle';
    const first=($('status').textContent||'').split('\n')[0];
    $('chipText').textContent=`${$('phase').textContent}${first?` · ${first}`:''}`;
    $('chipStop').hidden=!(busy||pending)||retired;
    pushState(false); // coalesced; also driven by the shadow-root MutationObserver below
  }
  function viewState(){
    const controls={};
    for(const id of CONTROL_IDS){const e=$(id);if(!e)continue;const c={disabled:!!e.disabled};
      if(e.type==='checkbox')c.checked=!!e.checked;else c.value=String(e.value??'');
      if(e.tagName==='SELECT')c.options=[...e.options].map(o=>[o.value,o.textContent]);
      controls[id]=c;}
    for(const id of BUTTON_IDS){const e=$(id);controls[id]={disabled:!!e.disabled,label:e.textContent};}
    const texts={},hidden={};for(const id of TEXT_IDS)texts[id]=$(id)?.textContent||'';for(const id of HIDE_IDS)hidden[id]=!!$(id)?.hidden;
    const seatButton=shadow.querySelector('#seatPicker button'),slotButton=shadow.querySelector('[data-slot]');
    return {version:VERSION,retired,mode:uiMode,busy:busy||pending,atCheckout:atCheckout(),tone:$('board').dataset.tone||'idle',
      statusError:$('status').classList.contains('error'),explanation:lastExplanation,controls,texts,hidden,
      pressed:{count:cfg.count,slot:cfg.timeSlot||''},seatsDisabled:!!seatButton?.disabled,slotsDisabled:!!slotButton?.disabled,
      slots:A.TIME_SLOTS.map(s=>[s.id,s.label]),checklist:[...$('checklist').children].map(li=>({state:li.className,label:li.textContent})),
      armOpen:!!$('armBox').open,sound:!!cfg.sound};
  }
  function pushState(force){
    if(!spPort)return;if(force)spLast='';
    if(spStateTimer)return;
    spStateTimer=setTimeout(()=>{spStateTimer=null;if(!spPort)return;
      let state;try{state=viewState();}catch{return;}
      const text=JSON.stringify(state);if(text===spLast)return;spLast=text;
      try{spPort.postMessage({type:'state',v:1,state});}catch{spPort=null;applyView();}
    },40);
  }
  function setMode(mode){if(mode!=='side'&&mode!=='floating')return;uiMode=mode;if(mode==='floating')collapsed(false);applyView();pushState(true);}
  function onPanelMessage(port,m){
    if(retired||port!==spPort||!m||typeof m!=='object')return;
    if(m.type==='hello'){pushState(true);return;}
    if(m.type==='mode'){setMode(m.value);return;}
    if(m.type!=='act'||typeof m.id!=='string')return;
    const {op,id}=m;
    // A button's own handler, exactly as a click on it (handlers never read the event); disabled buttons do nothing.
    const press=e=>{if(!e||e.disabled)return;if(typeof e.onclick==='function')e.onclick();else e.click();};
    if(op==='click'){if(BUTTON_IDS.includes(id))press($(id));return;}
    if(op==='press'){
      const b=id==='count'?shadow.querySelector(`#seatPicker button[data-n="${Math.trunc(Number(m.value))}"]`):id==='slot'?[...shadow.querySelectorAll('[data-slot]')].find(x=>x.dataset.slot===String(m.value)):null;
      press(b);return;}
    if(op==='arm'){const box=$('armBox'),open=m.value===true;if(box.open!==open){box.open=open;box.dispatchEvent(new Event('toggle'));}return;}
    if(op!=='set'||!CONTROL_IDS.includes(id))return;
    const e=$(id);if(!e||e.disabled)return;
    if(e.type==='checkbox'){if(typeof m.value!=='boolean')return;e.checked=m.value;e.dispatchEvent(new Event('change'));return;}
    if(typeof m.value!=='string'&&typeof m.value!=='number')return;
    const value=String(m.value).slice(0,120);
    if(e.tagName==='SELECT'&&![...e.options].some(o=>o.value===value))return;
    e.value=value;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'));
  }
  try{
    chrome.runtime.onConnect?.addListener(port=>{
      if(port?.name!=='rar-sp-view')return;
      let ok=false;try{ok=port.sender?.id===chrome.runtime.id&&!port.sender.tab&&String(port.sender.url||'').startsWith(chrome.runtime.getURL('sidepanel.html'));}catch{}
      if(!ok||retired){try{port.disconnect();}catch{}return;}
      if(spPort&&spPort!==port){try{spPort.disconnect();}catch{}} // the newer panel wins: never two controllers
      spPort=port;spExpected=false;clearTimeout(spWait);applyView();
      port.onMessage.addListener(m=>onPanelMessage(port,m));
      port.onDisconnect.addListener(()=>{if(spPort===port){spPort=null;applyView();}});
      pushState(true);
    });
    chrome.storage.onChanged?.addListener((changes,area)=>{if(area==='local'&&changes[UI_KEY])setMode(changes[UI_KEY].newValue?.mode==='floating'?'floating':'side');});
  }catch{}
  // Every visible change of the classic panel (texts, values, disabled/hidden) reaches the side panel, coalesced.
  try{new MutationObserver(()=>pushState(false)).observe(shadow,{subtree:true,childList:true,characterData:true,attributes:true});}catch{}
  // A panel that the worker reported open but that does not reconnect within 4 s (closed meanwhile): classic panel back.
  if(spExpected)spWait=setTimeout(()=>{if(!spPort){spExpected=false;applyView();}},4000);
  applyView();
  /* Bounded refresh: while one is pending, further page changes only mark the panel dirty. The site's live counters
     change the page several times a second, and a timer that restarted on every change could postpone the refresh
     for as long as they kept changing (new trains or classes would not appear). At most one scan per 250 ms. */
  const queueScan=()=>{if(retired||scanTimer)return;scanTimer=setTimeout(()=>{scanTimer=null;scan();},250);};
  // Watch the whole body: the site may render results, maps or dialogs outside <main>, or replace <main>.
  pageObserver=new MutationObserver(queueScan);pageObserver.observe(document.body||document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','disabled','selected']});
  if(cfg.minRule==='full-v061'&&stored.minRule!=='full-v061')persist().catch(()=>{}); // remember the one-time move to the full count
  document.addEventListener('input',queueScan);document.addEventListener('change',queueScan);addEventListener('popstate',queueScan);scan();
  loadShortcuts();
  const claim=await send({type:'claim_navigation'}).catch(()=>null);claiming=false;
  if(claim?.ok){pageLoadedByRun=true;const runEpoch=++epoch;busy=true;token=claim.token;cfg.trip={...claim.plan.trip};cfg.sourceTrip={...claim.plan.trip};cfg.trainId=claim.plan.trainId||'';if(!cfg.trainId)cfg.timeSlot=claim.plan.timeSlot;cfg.count=claim.plan.count;cfg.minCount=claim.plan.minCount??claim.plan.count;cfg.includeExtra=claim.plan.includeExtra===true;currentPhase='train_search';keepLease(runEpoch);render();execute(claim.plan,runEpoch).catch(e=>onRunError(e,claim.plan,runEpoch));}
  else if(!atCheckout()&&claim?.reason){currentPhase='error';lastRunResult={message:claim.reason,error:true,phase:'error',outcome:'error',finishedAt:Date.now()};info(claim.reason,true,'error');await send({type:'run_status_save',status:lastRunResult}).catch(()=>{});render();}
  else if(!atCheckout()){const restored=await send({type:'run_status_get'}).catch(()=>null);if(restored?.status){lastRunResult=restored.status;currentPhase=restored.status.phase||restored.status.outcome||'error';info(restored.status.message,!!restored.status.error,currentPhase);render();}}
  if(!busy)scan();
})().catch(error=>{console.warn('RAR Rail Assist Pro:',error.message);});

