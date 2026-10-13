(async function(){
  'use strict';
  if(document.querySelector('rar-rail-assist'))return;
  const bootMs=globalThis.performance?.now?.()??0; // ms since this page's navigation started
  const loc=location.protocol==='file:'&&globalThis.RRPractice?.location?globalThis.RRPractice.location:location;
  const C=globalThis.RRCore,A=globalThis.RRAdapter,adapter=A.create({document,location:loc});
  const VERSION=(()=>{try{return chrome.runtime.getManifest?.().version;}catch{return null;}})()||'0.7.3';
  const key=`rarRailAuto2:${loc.hostname}`,stored=(await chrome.storage.local.get(key))[key]||{};
  // The disclaimer opt-in is one decision for both official hosts (same railway e-ticket terms), unlike per-host preferences.
  const AGREE_KEY='rarRailAgree',agreeShared=(await chrome.storage.local.get(AGREE_KEY))[AGREE_KEY];
  const cfg={count:2,mode:'prefer_adjacent',advance:true,trainId:'',coach:'auto',includeExtra:false,trip:null,template:null,...stored};
  delete cfg.timingMode; // unused setting from older versions
  cfg.advance=true; // User-authorized automatic Continue; migrate previously saved false.
  cfg.mode='family';cfg.count=Math.max(2,Math.min(4,Math.trunc(Number(cfg.count))||2));
  cfg.minCount=Number.isInteger(Number(stored.minCount))?Math.max(2,Math.min(cfg.count,Number(stored.minCount))):cfg.count; // pair is mandatory
  // v0.6.1: the default target is the full count, all in one coach (user decision, 13 Oct 2026). Earlier saved minimums
  // are moved to the full count once; a smaller minimum chosen after this stays saved.
  if(stored.minRule!=='full-v061'){cfg.minCount=cfg.count;cfg.minRule='full-v061';}
  cfg.includeExtra=stored.includeExtra===true;
  cfg.autoRetry=stored.autoRetry!==false;
  cfg.retryEvery=[2,3,5,10].includes(Number(stored.retryEvery))?Number(stored.retryEvery):3;
  cfg.retryLimit=[10,30,60,0].includes(Number(stored.retryLimit))?Number(stored.retryLimit):30;
  cfg.sound=stored.sound!==false;
  cfg.closeRows=stored.closeRows!==false; // default on: all seats within the same or the neighbouring row
  cfg.backups=(Array.isArray(stored.backups)?stored.backups:[]).filter(b=>/^\d{3,5}$/.test(String(b?.trainId))&&/^[A-Z_]{2,18}$/.test(String(b?.className))).slice(0,2);
  cfg.coachFirst=typeof stored.coachFirst==='string'?stored.coachFirst.slice(0,80):'';cfg.coachSkip=typeof stored.coachSkip==='string'?stored.coachSkip.slice(0,80):'';
  cfg.autoAgree=typeof agreeShared?.on==='boolean'?agreeShared.on:stored.autoAgree===true; // opt-in only: the user's own acceptance of the site's disclaimer
  let busy=false,pending=false,epoch=0,token=null,heartbeat=null,timer=null,retryTimer=null,navigating=false,continueSent=false,deadline=0;
  let lastRunResult=null,currentPhase='ready',checkoutExpected=null,activeRetry=null,checkoutAlerted=false; // Terminal outcome is also mirrored in session storage.
  let paused=null,retryPlan=null,shownBlocker=null,agreeClicks=0; // Auto Retry pause (tab hidden), last failed attempt, blocker on the board
  let scanTimer=null,pageObserver=null,retired=false,pageLoadedByRun=false; // pageLoadedByRun: this page is a search the run itself opened (Arm/Auto Retry) // retired: this copy was orphaned by an extension reload/update
  let lastSiteTrip='',lastOptions='',openClasses=new Map(),outlines=[];
  const host=document.createElement('rar-rail-assist');
  host.style.cssText='position:fixed;right:12px;top:12px;z-index:2147483600;display:block';
  const shadow=host.attachShadow({mode:'open'});
  const seatGlyphs=n=>`<span class="glyph g${n}" aria-hidden="true">${'<i></i>'.repeat(n)}</span>`;
  shadow.innerHTML=`<style>
  :host{all:initial;--rail:#0b5d45;--rail-2:#13805e;--ink:#16211c;--muted:#56675f;--paper:#ffffff;--wash:#f2f6f4;--line:#d3ddd8;
    --go:#14894f;--wait:#c88a06;--stop:#c62839;--board:#0d2a20;--board-ink:#eaf4ef;--board-muted:#a9c4b8;
    font:13.5px/1.5 "Segoe UI","Nirmala UI","Noto Sans Bengali","Hind Siliguri",system-ui,sans-serif;color:var(--ink);color-scheme:light}
  @media (prefers-color-scheme:dark){:host{--ink:#e4ede9;--muted:#9fb3aa;--paper:#141c19;--wash:#1b2622;--line:#2d3b35;--rail-2:#3fbf8f;--board:#081a14;color-scheme:dark}}
  *{box-sizing:border-box}button,input,select{font:inherit;color:inherit}
  button{cursor:pointer;border:1px solid var(--line);background:var(--paper);border-radius:8px;padding:7px 10px;font-weight:600;transition:background-color .12s,border-color .12s}
  button:hover:not(:disabled){border-color:var(--rail-2)}button:disabled,input:disabled,select:disabled{opacity:.5;cursor:default}
  :focus-visible{outline:2px solid var(--rail-2);outline-offset:2px}
  @media (prefers-reduced-motion:reduce){*{transition:none!important}}
  .panel{width:372px;max-width:calc(100vw - 20px);max-height:calc(100dvh - 20px);overflow:auto;overscroll-behavior:contain;background:var(--paper);border:1px solid var(--line);border-radius:14px;box-shadow:0 14px 40px rgba(9,40,29,.22)}
  header{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;background:var(--rail);color:#fff;position:sticky;top:0;z-index:4}
  .brand{display:flex;align-items:center;gap:9px}.brand svg{flex:none}h1{font-size:16px;line-height:1.2;margin:0;font-weight:700;letter-spacing:.1px}
  header small{display:block;font-size:12px;color:#cfe8dd}
  header button{background:transparent;color:#fff;border-color:#ffffff66;padding:2px 10px;font-size:16px;line-height:1.3}
  .board{display:grid;grid-template-columns:14px 1fr;gap:4px 10px;align-items:start;padding:11px 12px 12px;background:var(--board);color:var(--board-ink)}
  .lamp{width:12px;height:12px;border-radius:50%;margin-top:4px;background:#6f8a7f;box-shadow:0 0 0 3px #ffffff14}
  [data-tone="go"] .lamp,.mini[data-tone="go"] .lamp{background:#2ee08a;box-shadow:0 0 0 3px #2ee08a33,0 0 10px #2ee08a99}
  [data-tone="wait"] .lamp,.mini[data-tone="wait"] .lamp{background:#ffc23d;box-shadow:0 0 0 3px #ffc23d33,0 0 10px #ffc23d99}
  [data-tone="stop"] .lamp,.mini[data-tone="stop"] .lamp{background:#ff5367;box-shadow:0 0 0 3px #ff536733,0 0 10px #ff536799}
  .phase{font-size:12.5px;font-weight:700;color:var(--board-muted)}
  .status{white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}.board .status.error{color:#ffb3bc}
  .retry-info{grid-column:2;font-size:12.5px;color:#ffd77a;font-variant-numeric:tabular-nums}
  .body{padding:10px 12px 0}
  label{display:block;font-size:12.5px;color:var(--muted);margin:7px 0 0}
  input,select{display:block;width:100%;margin-top:3px;padding:6px 8px;border:1px solid var(--line);border-radius:8px;background:var(--paper);color:var(--ink)}
  input:focus,select:focus{border-color:var(--rail-2)}
  .row{display:flex;gap:8px}.row>*{flex:1;min-width:0}
  .journey{padding:9px 10px;border-radius:10px;background:var(--wash)}
  .trip{font-size:15.5px;font-weight:700;margin:0;overflow-wrap:anywhere}
  .muted{font-size:12.5px;color:var(--muted);margin:2px 0 0}
  details{margin-top:9px}summary{cursor:pointer;font-weight:600;font-size:13px;padding:3px 0}
  .field{margin-top:8px}.flabel{display:block;font-size:12.5px;color:var(--muted)}
  .seats{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:3px}
  .seats button{display:flex;align-items:center;justify-content:center;gap:7px;padding:7px 4px;font-size:15px}
  .seats button[aria-checked="true"]{background:var(--rail);border-color:var(--rail);color:#fff}
  .glyph{display:grid;gap:2px}.glyph.g2{grid-template-columns:repeat(2,8px)}.glyph.g3,.glyph.g4{grid-template-columns:repeat(2,8px)}
  .glyph i{width:8px;height:8px;border-radius:2px 2px 1px 1px;border:1.5px solid currentColor;display:block}
  .sr{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
  .toggles{display:grid;gap:3px;margin-top:9px}
  .toggle{display:flex;align-items:center;gap:8px;margin:0;color:var(--ink);font-size:13px}
  .toggle input{width:auto;margin:0;accent-color:var(--rail)}
  .note{font-size:12.5px;color:var(--muted);margin:5px 0 0}
  .badge{font-size:12px;font-weight:600;color:var(--rail-2);margin-left:4px}
  .plan{margin-top:9px;padding:8px 10px;border:1px dashed var(--line);border-radius:10px;font-size:13px;white-space:pre-wrap}
  .clock{font:700 20px/1.2 Consolas,"Cascadia Mono",monospace;margin:6px 0;font-variant-numeric:tabular-nums}
  .checklist{list-style:none;padding:0;margin:6px 0 8px;display:grid;gap:3px;font-size:13px}
  .checklist li{display:grid;grid-template-columns:18px 1fr;gap:4px}.checklist .ok::before{content:"✓";color:var(--go);font-weight:700}
  .checklist .bad::before{content:"✕";color:var(--stop);font-weight:700}.checklist .unk::before{content:"?";color:var(--wait);font-weight:700}
  .checklist .info::before{content:"i";color:var(--muted);font-weight:700}
  .tools{margin-top:9px}.help button{margin:6px 6px 0 0}
  .checkout-card{padding:10px;border-radius:10px;background:var(--wash);border:1px solid var(--line);margin-bottom:6px}
  .checkout-card strong{display:block;font-size:14.5px;margin-bottom:3px}
  .actionbar{position:sticky;bottom:0;z-index:3;margin:10px -12px 0;padding:9px 12px 11px;background:var(--paper);border-top:1px solid var(--line)}
  .actionbar button{min-height:40px;font-size:14px}
  .go{background:var(--go);border-color:var(--go);color:#fff}.go:hover:not(:disabled){background:#0f7341}
  .halt{color:var(--stop);border-color:#e9a9b1}.halt:not(:disabled){background:#fff5f6}
  @media (prefers-color-scheme:dark){.halt{color:#ff8b98;border-color:#6b2f37}.halt:not(:disabled){background:#2a1418}}
  .mini{display:none;align-items:center;gap:6px;max-width:min(440px,calc(100vw - 20px));padding:6px 7px;border-radius:12px;background:var(--board);color:var(--board-ink);box-shadow:0 8px 24px rgba(9,40,29,.35)}
  .mini .lamp{margin:0 2px 0 4px;flex:none}
  #expand{background:transparent;border-color:transparent;color:inherit;min-width:0;flex:1;text-align:left;padding:4px 6px}
  #miniText{display:block;max-width:240px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  #miniAction{background:var(--go);border-color:var(--go);color:#fff;white-space:nowrap}
  #miniStop{background:var(--stop);border-color:var(--stop);color:#fff;white-space:nowrap}
  .collapsed .panel{display:none}.collapsed .mini{display:flex}[hidden]{display:none!important}
  </style><div id="wrap">
  <div id="mini" class="mini" data-tone="idle"><span class="lamp" aria-hidden="true"></span><button id="expand" title="Panel খুলুন"><span id="miniText">RAR Rail Assist</span></button><button id="miniAction">Run</button><button id="miniStop">Stop</button></div>
  <section class="panel" aria-label="RAR Rail Assist">
  <header><div class="brand"><svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><rect x="5" y="3" width="16" height="16" rx="4" fill="none" stroke="#fff" stroke-width="2"/><path d="M8 9h10M8 13h10" stroke="#fff" stroke-width="2"/><path d="M8 19l-3 5M18 19l3 5" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg><div><h1>RAR Rail Assist</h1><small>Smart family booking · ${VERSION}</small></div></div><button id="collapse" title="ছোট করুন" aria-label="Panel ছোট করুন">–</button></header>
  <div class="board" id="board" data-tone="idle"><span class="lamp" aria-hidden="true"></span><div><div id="phase" class="phase">প্রস্তুত</div><div id="status" class="status" role="status" aria-live="polite">পেজ থেকে তথ্য পড়ছি…</div></div><div id="retryInfo" class="retry-info" hidden></div></div>
  <div class="body">
  <div class="checkout-card" id="checkoutCard" hidden><strong id="checkoutTitle">Checkout পাওয়া গেছে</strong><div id="checkoutSeats" class="status"></div></div>
  <div id="bookingSetup">
  <div class="journey"><p class="trip" id="trip">সাইটের journey পূরণ করুন</p><p class="muted" id="pageState"></p><div class="row"><label>যাত্রার তারিখ<input id="date" type="date"></label><label>Class<select id="className"></select></label></div></div>
  <label>ট্রেন<select id="train"><option value="">সাইটে Search Trains দিন</option></select></label>
  <details><summary>ট্রেন এখনো তালিকায় নেই?</summary><label>পছন্দের train number<input id="trainNumber" inputmode="numeric" pattern="[0-9]{3,5}" maxlength="5" placeholder="যেমন 816"></label><p class="note">ওই ট্রেনটি নির্বাচিত route/date-এ না থাকলে রান থামবে।</p></details>
  <details id="backupBox"><summary>Backup পছন্দ <span class="badge" id="backupCount"></span></summary><div class="row"><label>২য় পছন্দ<select id="backup1"></select></label><label>৩য় পছন্দ<select id="backup2"></select></label></div><p class="note">প্রথম পছন্দে না পেলে একই page-এ ক্রম অনুযায়ী এগুলো দেখবে। কোথাও না পেলে তবেই আবার Search।</p></details>
  <div class="field"><span class="flabel" id="seatLabel">কয়টি সিট</span><div class="seats" id="seatPicker" role="radiogroup" aria-labelledby="seatLabel">
    <button type="button" role="radio" data-n="2">${seatGlyphs(2)}<b>2</b></button><button type="button" role="radio" data-n="3">${seatGlyphs(3)}<b>3</b></button><button type="button" role="radio" data-n="4">${seatGlyphs(4)}<b>4</b></button></div>
    <select id="count" class="sr" tabindex="-1" aria-hidden="true"><option value="2">2</option><option value="3">3</option><option value="4">4</option></select></div>
  <label>কম পাওয়া গেলে<select id="minCount"></select></label>
  <label>বগি<select id="coach"><option value="auto">Auto · সাধারণ বগি</option></select></label>
  <details id="coachBox"><summary>বগির অগ্রাধিকার <span class="badge" id="coachPrefInfo"></span></summary><div class="row"><label>আগে দেখুন<input id="coachFirst" maxlength="80" placeholder="যেমন GHA, UMA" autocomplete="off" spellcheck="false"></label><label>বাদ দিন<input id="coachSkip" maxlength="80" placeholder="যেমন TA" autocomplete="off" spellcheck="false"></label></div><p class="note">বগির নাম কমা দিয়ে লিখুন, সাইটের dropdown-এ যেমন আছে। Auto-তে প্রযোজ্য।</p></details>
  <div class="toggles">
    <label class="toggle" title="XTR বগিতে অতিরিক্ত charge প্রযোজ্য হতে পারে।"><input id="includeExtra" type="checkbox">Auto-তে XTR বগিও খুঁজুন</label>
    <label class="toggle" title="বন্ধ করলে একই বগির যেকোনো জায়গার জোড়া নিতে পারে।"><input id="closeRows" type="checkbox">সব সিট কাছাকাছি সারিতে (একই বা পাশের সারি)</label>
    <label class="toggle"><input id="autoRetry" type="checkbox">না পেলে fresh Search করে আবার খুঁজুন</label>
    <label class="toggle"><input id="sound" type="checkbox">ফলাফল শব্দে জানান</label>
    <label class="toggle" title="শুধু eticket.railway.gov.bd-এর Disclaimer-এর I AGREE। OTP, CAPTCHA, XTR charge notice বা payment কখনো নয়।"><input id="autoAgree" type="checkbox">সাইটের Disclaimer-এ I AGREE নিজে চাপুক</label>
  </div>
  <p class="note" id="agreeNote" hidden>চালু রেখে আপনি জানাচ্ছেন যে সাইটের Terms and Conditions আপনি পড়েছেন ও মেনে নিচ্ছেন। এই setting দুই অফিসিয়াল সাইটেই (eticket.railway.gov.bd, train.shohoz.com) কাজ করে। Extension শুধু Disclaimer-এর I AGREE চাপবে।</p>
  <div class="row" id="retryOpts"><label>প্রতি চেষ্টার মাঝে<select id="retryEvery"><option value="2">2 সেকেন্ড</option><option value="3">3 সেকেন্ড</option><option value="5">5 সেকেন্ড</option><option value="10">10 সেকেন্ড</option></select></label><label>সর্বোচ্চ সময়<select id="retryLimit"><option value="10">10 মিনিট</option><option value="30">30 মিনিট</option><option value="60">60 মিনিট</option><option value="0">Stop না চাপা পর্যন্ত</option></select></label></div>
  <p class="note" id="retryNote"></p>
  <label hidden>পরিবারের সিট<select id="mode"><option value="family">পরিবারের সিট</option></select></label>
  <div class="plan" id="preflight" aria-live="polite"></div>
  <input id="advance" type="checkbox" checked disabled hidden>
  <details id="armBox"><summary>নির্দিষ্ট সময়ে চালান (Arm)</summary><div class="row"><label>Release date<input id="releaseDate" type="date"></label><label>সময় (বাংলাদেশ)<input id="releaseTime" type="time" step="1" value="08:00:00"></label></div><div id="clock" class="clock">—:—:—</div><ul class="checklist" id="checklist"></ul><button id="arm" class="go" style="width:100%">Arm once</button></details>
  <div class="row tools"><button id="read">পেজ আবার পড়ুন</button><button id="preview">সিট Preview</button></div>
  </div>
  <details class="help"><summary>সাহায্য ও diagnostics</summary><p class="note">Preview করতে পছন্দের class-এর Book Now চাপুন। Timing ও diagnostics-এ password/OTP থাকে না, তবে route ও seat context থাকতে পারে।</p><span class="note" id="keysNote" style="display:block">Shortcut: Alt+Shift+R = Run · Alt+Shift+S = Stop · Alt+Shift+H = panel দেখান/লুকান। বদলাতে chrome://extensions/shortcuts।</span><button id="diagnostics">Save diagnostics</button><button id="timing">Save timing</button><button id="reset">পছন্দ Reset</button></details>
  <div class="actionbar row" id="actionbar"><button id="run" class="go" title="Shortcut: Alt+Shift+R">এখন Run করুন</button><button id="stop" class="halt">Stop · Esc</button></div>
  </div></section></div>`;
  document.documentElement.append(host);
  /* After the extension is reloaded or updated, this content script keeps running in already-open tabs, but every
     chrome.* call throws "Extension context invalidated". Such a copy retires quietly and asks for a tab refresh. */
  const alive=()=>{try{return !!chrome.runtime?.id;}catch{return false;}};
  const $=id=>shadow.getElementById(id);
  const persist=()=>{if(!alive()){retire();return Promise.resolve();}try{return chrome.storage.local.set({[key]:cfg});}catch{retire();return Promise.resolve();}};
  const send=message=>{if(!alive()){retire();return Promise.reject(new Error('Extension context invalidated.'));}try{return chrome.runtime.sendMessage(message);}catch(e){retire();return Promise.reject(e);}};
  function retire(){
    if(retired)return;retired=true;++epoch;busy=false;pending=false;paused=null;
    clearTimeout(timer);clearTimeout(retryTimer);clearInterval(heartbeat);clearTimeout(scanTimer);try{pageObserver?.disconnect();}catch{}
    try{for(const wake of [...waitCancels])wake();}catch{}
    currentPhase='needs_user';$('phase').textContent=phaseLabels.needs_user;$('status').classList.remove('error');
    $('status').textContent=$('miniText').textContent='RAR Rail Assist update বা Reload হয়েছে। নতুন version চালাতে এই tab Refresh করুন।';
    $('board').dataset.tone=$('mini').dataset.tone='wait';
    for(const e of shadow.querySelectorAll('input,select,#run,#arm,#read,#preview,#reset,#stop,#miniAction,#miniStop,#seatPicker button,#diagnostics,#timing'))e.disabled=true;
  }
  const collapsed=value=>$('wrap').classList.toggle('collapsed',value);
  const phaseLabels={ready:'প্রস্তুত',armed:'সময়ের অপেক্ষা',train_search:'ট্রেন খোঁজা',coach_scan:'বগি যাচাই',fallback_selected:'Fallback',seat_selection:'সিট নির্বাচন',selection_confirmed:'সিট যাচাই',continue_dispatched:'Continue পাঠানো',checkout_observed:'Checkout দেখা গেছে',completed:'সম্পন্ন',error:'থেমেছে',cancelled:'বন্ধ করা হয়েছে',retry_wait:'আবার চেষ্টা',paused:'বিরতি',needs_user:'আপনার ধাপ'};
  const toneOf=phase=>['error','cancelled'].includes(phase)?'stop':['armed','retry_wait','paused','needs_user'].includes(phase)?'wait':phase==='ready'?'idle':'go';
  const info=(message,error=false,phase)=>{if(phase)currentPhase=phase;$('phase').textContent=phaseLabels[currentPhase]||currentPhase;$('status').textContent=message;$('status').classList.toggle('error',error);
    const tone=error?'stop':toneOf(currentPhase);$('board').dataset.tone=tone;$('mini').dataset.tone=tone;$('miniText').textContent=message.split('\n')[0];};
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
      scenario:{count:cfg.count,minCount:cfg.minCount,mode:cfg.mode,className:cfg.trip?.className,includeExtra:cfg.includeExtra,attempt:plan?.retry?.attempt||1}},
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
      const exact=!!expected&&actual.seats.length===expected.seats.length&&expected.seats.every(x=>actual.seats.includes(x));
      const mismatch=!!expected&&!exact;
      title=mismatch?'Seat count / identity মিলছে না':'Railway seat দেখা গেছে';
      message=`Railway seats: ${actual.seats.length}/${wanted} — ${actual.seats.join(', ')}`;
      if(actual.coach)message+=`\nবগি: ${actual.coach}${actual.className?` · ${actual.className}`:''}`;
      if(mismatch)message+='\nঅসম্পূর্ণ বা ভিন্ন selection—payment-এর আগে Railway details যাচাই করুন।';
      else if(exact)message+='\nRun-এর final selection-এর সঙ্গে মিলেছে।';
    }else if(expected)message=`Run expected: ${expected.targetCount}/${expected.requestedCount} — ${expected.seats.join(', ')}\nRailway Journey Details এখনো readable নয়; payment-এর আগে নিজে মিলিয়ে নিন।`;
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
        try{const r=await fetch(`${loc.origin}/`,{method:'HEAD',cache:'no-store',credentials:'omit'});const recv=Date.now();
          const d=Date.parse(r.headers.get('date')||'');if(Number.isFinite(d))samples.push({sent,recv,date:d});}catch{}
        if(i<5)await new Promise(res=>setTimeout(res,170));
      }
      const est=C.serverOffset(samples);clockFailed=!est;if(est)clockSync={...est,at:Date.now()};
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
  function checklist(){
    const block=attempt(()=>adapter.blocker()),rel=releaseCheck(),login=attempt(loggedIn);
    return [
      {state:cfg.trip&&cfg.template?'ok':'bad',label:cfg.trip&&cfg.template?'Journey আর search route চেনা গেছে':'সাইটে একবার সাধারণ Search দিন',required:true},
      {state:/^\d{3,5}$/.test(cfg.trainId)?'ok':'bad',label:/^\d{3,5}$/.test(cfg.trainId)?`ট্রেন ${cfg.trainId} বাছা হয়েছে`:'একটি ট্রেন বাছুন',required:true},
      {state:rel.ok?'ok':'bad',label:rel.label,required:true},
      {state:block?'bad':'ok',label:block?block.message:'সাইটে login, notice বা verification-এর বাধা নেই',required:true},
      {state:login?'ok':'unk',label:login?'Login দেখা যাচ্ছে':'Login নিশ্চিত করা যায়নি; নিজে একবার দেখে নিন'},
      {state:'info',label:cfg.autoRetry?`Auto Retry চালু: প্রতি ${cfg.retryEvery} সেকেন্ডে, ${cfg.retryLimit?`সর্বোচ্চ ${cfg.retryLimit} মিনিট`:'Stop না চাপা পর্যন্ত'}`:'Auto Retry বন্ধ: একবারই চেষ্টা হবে'},
      clockItem(),
      {state:'info',label:'Tab সামনে রাখুন, PC sleep/lock বন্ধ রাখুন'}
    ];
  }
  function render(){
    if(retired)return;
    $('trip').textContent=cfg.trip?`${cfg.trip.from} → ${cfg.trip.to}`:'সাইটে From / To / Date / Class পূরণ করুন';
    if(shadow.activeElement!==$('date'))$('date').value=cfg.trip?.date||'';
    options($('minCount'),Array.from({length:cfg.count-1},(_,i)=>{const n=i+2;return [String(n),n===cfg.count?`সব ${cfg.count}টিই লাগবে (কমানো হবে না)`:`না পেলে ${n}টি নিলেও চলবে`];}),cfg.minCount);
    $('count').value=String(cfg.count);$('mode').value=cfg.mode;$('advance').checked=!!cfg.advance;
    for(const b of shadow.querySelectorAll('#seatPicker button'))b.setAttribute('aria-checked',String(Number(b.dataset.n)===cfg.count));
    $('includeExtra').checked=cfg.includeExtra;$('autoRetry').checked=cfg.autoRetry;$('sound').checked=cfg.sound;$('autoAgree').checked=cfg.autoAgree;$('closeRows').checked=cfg.closeRows;$('agreeNote').hidden=!cfg.autoAgree;
    $('retryEvery').value=String(cfg.retryEvery);$('retryLimit').value=String(cfg.retryLimit);$('retryOpts').hidden=!cfg.autoRetry;
    // All selected seats are always in one coach; only the count can be lowered, and only if the user allows it.
    $('retryNote').textContent=cfg.minCount<cfg.count?`সব সিট সবসময় একই বগিতে${cfg.closeRows?' কাছাকাছি সারিতে':''}, কখনো দুই বগিতে ভাগ হয় না। ${cfg.count}টি একসাথে না পেলে একই বগিতে কমপক্ষে ${cfg.minCount}টি নিয়ে Continue দেবে।`:`লক্ষ্য: ${cfg.count}টি সিটই, সবগুলো একই বগিতে${cfg.closeRows?' কাছাকাছি সারিতে':''}, পাশাপাশি জোড়াসহ। কম নেবে না${cfg.autoRetry?'; না পাওয়া পর্যন্ত Auto Retry খুঁজবে।':'।'}`;
    $('bookingSetup').hidden=atCheckout();$('checkoutCard').hidden=!atCheckout();$('actionbar').hidden=atCheckout();
    if(atCheckout()){const c=checkoutState();$('checkoutTitle').textContent=c.title;$('checkoutSeats').textContent=c.message;}
    if(shadow.activeElement!==$('trainNumber'))$('trainNumber').value=cfg.trainId;
    const locked=busy||pending||finishing;
    const isBlocked=blockedControls();
    for(const e of shadow.querySelectorAll('input,select,#run,#arm,#read,#preview,#reset,#seatPicker button'))e.disabled=locked||isBlocked;
    $('autoAgree').disabled=locked; // must stay usable while the disclaimer itself is the blocker
    $('stop').disabled=$('miniStop').disabled=!(busy||pending);
    const selected=(attempt(()=>adapter.selectedAnywhere())||[]).length;
    const miniAction=$('miniAction');miniAction.hidden=atCheckout();$('miniStop').hidden=atCheckout();
    if(locked){miniAction.textContent=paused?'Paused':busy?'Running':'Wait';miniAction.dataset.action='none';miniAction.disabled=true;}
    else if(selected){miniAction.textContent='Check seats';miniAction.dataset.action='inspect';miniAction.disabled=false;}
    else{miniAction.textContent=['error','cancelled'].includes(currentPhase)?'Retry':'Run';miniAction.dataset.action='run';miniAction.disabled=isBlocked;}
    $('mode').disabled=true;$('advance').disabled=true;
    $('backupCount').textContent=cfg.backups.length?`· ${cfg.backups.length}টি`:'';
    $('coachPrefInfo').textContent=cfg.coachFirst||cfg.coachSkip?'· চালু':'';
    if(shadow.activeElement!==$('coachFirst'))$('coachFirst').value=cfg.coachFirst;if(shadow.activeElement!==$('coachSkip'))$('coachSkip').value=cfg.coachSkip;
    if($('armBox').open&&!locked){const items=checklist();
      $('checklist').replaceChildren(...items.map(i=>{const li=document.createElement('li');li.className=i.state;const span=document.createElement('span');span.textContent=i.label;li.append(span);return li;}));
      $('arm').disabled=isBlocked||items.some(i=>i.required&&i.state!=='ok');}
    $('preflight').textContent=cfg.trip?`${cfg.trip.from} → ${cfg.trip.to}, ${cfg.trip.date}, ${cfg.trip.className}, ট্রেন ${cfg.trainId||'—'}\nচাই ${cfg.count}টি, সব একই বগিতে${cfg.closeRows?' কাছাকাছি সারিতে':''} (${cfg.minCount===cfg.count?'কমানো হবে না':`না পেলে কমপক্ষে ${cfg.minCount}টি`}) · ${cfg.includeExtra?'সাধারণ + XTR বগি':'শুধু সাধারণ বগি'}${cfg.autoRetry?' · Auto Retry':''}${cfg.backups.length?`\nBackup: ${cfg.backups.map(b=>`${b.trainId} · ${b.className}`).join(', ')}`:''}${cfg.coachFirst?`\nআগে দেখবে: ${cfg.coachFirst}`:''}${cfg.coachSkip?`\nবাদ: ${cfg.coachSkip}`:''}`:'সাইটে journey নির্বাচন করে Search দিন।';
  }
  /* Opt-in (default off): click the official site's Disclaimer "I AGREE" for the user. Only that one component's
     button, only when visible and not covered, at most a few times per page. Every other protected action
     (OTP, CAPTCHA, verification, XTR charge notice, payment) still refuses. */
  function agreeDisclaimer(){
    if(!cfg.autoAgree||agreeClicks>=3)return false;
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
      }
      $('pageState').textContent=`পেজে: ${A.dateDisplay(j.trip.date)}, ${j.trip.className}${A.sameTrip(cfg.trip,j.trip)?'':' — Run-এ নতুন date/class search হবে'}`;
    }else $('pageState').textContent='সাধারণ Search-এর ফল এলে train list দেখা যাবে।';
    const trains=adapter.trains(),trainOptions=[['','একটি ট্রেন বেছে নিন'],...trains.map(t=>[t.id,t.name])];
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
    if(digest!==lastOptions){lastOptions=digest;if(!lastRunResult)info(trains.length?`${trains.length}টি ট্রেন পড়া হয়েছে। ট্রেন ও সিটের পছন্দ ঠিক করে Run দিন।`:'সাইটে From / To / Date / Class দিয়ে Search Trains দিন।',false,'ready');}
    render();
  }
  function collect(){
    if(!cfg.trip)throw new Error('প্রথমে সাইটে journey পূরণ করে Search দিন।');
    const date=A.dateISO($('date').value);if(!date)throw new Error('যাত্রার তারিখ দিন।');
    cfg.trip={...cfg.trip,date,className:$('className').value};cfg.count=C.quantity($('count').value);cfg.mode='family';if(cfg.count<2)throw new Error('Family booking requires 2–4 seats.');cfg.minCount=C.seatRange(cfg.count,$('minCount').value,'family').minimum;cfg.advance=true;cfg.coach=$('coach').value||'auto';cfg.includeExtra=$('includeExtra').checked===true;
    if(!/^\d{3,5}$/.test(cfg.trainId))throw new Error('একটি ট্রেন বেছে নিন অথবা সঠিক train number দিন।');
    if(cfg.mode!=='family')throw new Error('Choose a seating preference.');
    const backups=cfg.backups.filter(b=>!(b.trainId===cfg.trainId&&b.className===cfg.trip.className));
    return {trip:{...cfg.trip},trainId:cfg.trainId,className:cfg.trip.className,backups,coachFirst:cfg.coachFirst,coachSkip:cfg.coachSkip,count:cfg.count,minCount:cfg.minCount,mode:cfg.mode,coach:cfg.coach,includeExtra:cfg.includeExtra,closeRows:cfg.closeRows,advance:cfg.advance,
      retry:cfg.autoRetry?{attempt:1,startedAt:0,every:cfg.retryEvery*1000,limit:cfg.retryLimit*60000}:null};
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
    return `\nসময়: ${p.boot_ms!==null?`পেজ লোড ${sec(p.boot_ms)} · `:''}${parts.length?parts.join(' · ')+' · ':''}মোট ${sec(p.total_ms)}${p.choices_checked>1?` · ${p.choices_checked}টি পছন্দ দেখা হয়েছে`:''}`;
  }
  const retrySummary=r=>r&&r.attempt>1?`\nAuto Retry: ${r.attempt}টি চেষ্টা, ${Math.max(1,Math.round((Date.now()-r.startedAt)/1000))} সেকেন্ডে।`:'';
  async function finish(message,error=false,cancelled=false){
    if(finishing)return;
    finishing=true;++epoch;busy=false;pending=false;paused=null;retryPlan=null;cleanup();clearPreview();
    for(const wake of [...waitCancels])wake();
    const old=token,r=recorder;token=null;recorder=null;
    if(error||cancelled){const selected=attempt(()=>adapter.selectedAnywhere())||[];
      if(selected.length)message+=`\n${selected.length} সিট selected থাকতে পারে: ${selected.join(', ')}। স্বয়ংক্রিয় deselect / retry হয়নি।`;
    }
    message+=timingLine(r)+retrySummary(activeRetry);activeRetry=null;$('retryInfo').hidden=true;
    const outcome=cancelled?'cancelled':error?'error':'completed';
    currentPhase=cancelled?'cancelled':error?'error':currentPhase==='continue_dispatched'?'continue_dispatched':'completed';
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
  async function click(e,runEpoch){
    check(runEpoch);const b=adapter.blocker();if(b)throw new Error(b.message);
    if(!e?.isConnected||e.disabled||e.getAttribute('aria-disabled')==='true')throw new Error('The website control is not ready.');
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
      center();free=hit();if(free)break;
      await new Promise(r=>setTimeout(r,100));check(runEpoch);free=hit();
    }
    if(!free){const what=top?`${top.tagName.toLowerCase()}${top.className&&typeof top.className==='string'?'.'+top.className.trim().split(/\s+/).slice(0,2).join('.'):''}`:'কিছু নেই (control-টি দেখা যাচ্ছে না)';
      throw new Error(`Railway control-টি অন্য site element দিয়ে ঢাকা বা inactive (উপরে: ${what.slice(0,60)})। Notice/modal বন্ধ করে আবার Run দিন।`);}
    e.click();
  }
  function showRetry(r,extra=''){
    if(!r||r.attempt<=1&&!extra){$('retryInfo').hidden=true;return;}
    const secs=Math.max(0,Math.round((Date.now()-(r.startedAt||Date.now()))/1000));
    $('retryInfo').hidden=false;$('retryInfo').textContent=`চেষ্টা #${r.attempt} · ${Math.floor(secs/60)}:${String(secs%60).padStart(2,'0')} মিনিট${extra}`;
  }
  /* Auto Retry: only for failures before any seat click, with nothing selected on the site and no blocker.
     Each new attempt is a fresh official search (page reload), exactly like Arm. Stop/Esc ends it at any time. */
  function onRunError(e,plan,runEpoch){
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
        if(r.limit&&Date.now()-r.startedAt+r.every>r.limit){finish(`${e.message}\nAuto Retry-এর সময়সীমা (${Math.round(r.limit/60000)} মিনিট) শেষ।`,true);return;}
        scheduleRetry(plan,e,runEpoch);return;
      }
    }
    finish(e.message,true);
  }
  function scheduleRetry(plan,e,runEpoch,delay=plan.retry.every){
    const r=plan.retry,next={...plan,refreshAtStart:true,retry:{...r,attempt:r.attempt+1}};
    activeRetry=r;retryPlan=plan;const at=Date.now()+delay;
    const reason=String(e.message||'').split('\n')[0].split(/(?<=[।.])\s/)[0].slice(0,120);
    const took=timingLine(recorder).replace('\nসময়:','\nএই চেষ্টার সময়:');
    info(`${reason}${took}\nএকটু পরে fresh Search করে আবার খুঁজবে। থামাতে Stop বা Esc চাপুন।`,false,'retry_wait');
    const tick=()=>{if(runEpoch!==epoch)return;const left=Math.max(0,at-Date.now());
      showRetry(r,` · পরের চেষ্টা ${Math.ceil(left/1000)}s`);$('miniText').textContent=`↻ চেষ্টা #${r.attempt} · ${Math.ceil(left/1000)}s`;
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
    const old=token;token=null;recorder=null;paused={plan,since:Date.now()};activeRetry=plan.retry;
    showRetry(plan.retry,' · বিরতিতে');
    info('Tab আড়ালে গেছে, তাই Auto Retry বিরতিতে। কোনো সিট click করা হয়নি।\nএই tab-এ ফিরলেই fresh Search করে আবার খুঁজবে। থামাতে Stop বা Esc চাপুন।',false,'paused');
    $('miniText').textContent='⏸ Auto Retry বিরতিতে · tab-এ ফিরলে চলবে';render();
    if(old)await send({type:'release',token:old}).catch(()=>{});
    if(document.visibilityState==='visible')resumeRetry();
  }
  async function resumeRetry(){
    const p=paused;if(!p||finishing)return;paused=null;
    const r=p.plan.retry;
    if(r.limit&&Date.now()-r.startedAt>=r.limit){await finish(`Auto Retry-এর সময়সীমা (${Math.round(r.limit/60000)} মিনিট) tab আড়ালে থাকার সময় শেষ হয়েছে। দরকার হলে আবার Run দিন।`,true);return;}
    const runEpoch=++epoch,newToken=crypto.randomUUID();
    info('Tab-এ ফিরেছেন। Auto Retry আবার শুরু হচ্ছে…',false,'retry_wait');render();
    const result=await send({type:'acquire',token:newToken}).catch(()=>null);
    if(runEpoch!==epoch){if(result?.ok)await send({type:'release',token:newToken}).catch(()=>{});return;}
    if(!result?.ok){await finish(result?.reason||'Run lock পাওয়া যায়নি। আবার Run দিন।',true);return;}
    token=newToken;keepLease(runEpoch);scheduleRetry(p.plan,{message:'Tab-এ ফিরেছেন।'},runEpoch,0);
  }
  async function execute(plan,runEpoch){
    plan={...plan,mode:'family',advance:true};if(plan.count<2||plan.count>4)throw new Error('Family booking requires 2–4 seats.');
    activeRetry=plan.retry||null;showRetry(plan.retry);
    check(runEpoch);deadline=Date.now()+90000;collapsed(true);clearPreview();
    const b=adapter.blocker();if(b)throw new Error(b.message);
    if(adapter.selectedAnywhere().length)throw new Error('সিট আগে থেকেই selected আছে। সেগুলো নিয়ে সাইটে Continue করুন।');
    if(plan.refreshAtStart||loc.pathname!=='/booking/train/search'||!A.sameTrip(adapter.journey()?.trip,plan.trip)){
      const target=A.safeSearchURL(loc.origin,plan.trip,cfg.template);info(plan.retry?.attempt>1?`চেষ্টা #${plan.retry.attempt}: journey আবার Search করা হচ্ছে…`:'আপনার journey একবার Search করা হচ্ছে…',false,plan.retry?.attempt>1?'retry_wait':'train_search');
      const r=await send({type:'navigate',token,target,plan:{...plan,refreshAtStart:false}});check(runEpoch);if(!r?.ok)throw new Error(r?.reason||'Search navigation could not be prepared.');
      await send({type:'run_status_save',status:{message:'Search page load হচ্ছে; তারপর একই Run resume হবে।',error:false,phase:'train_search',outcome:'running',finishedAt:null}}).catch(()=>{});
      navigating=true;loc.assign(target);return;
    }
    recorder=makeRecorder(plan);revision=0;recorder?.mark('execute_entered',{attempt:plan.retry?.attempt||1});
    const runToken=token;
    const engine=globalThis.RREngine.create(adapter,{
      check:()=>check(runEpoch),now:()=>Date.now(),hrnow:()=>performance.now(),timing:recorder||undefined,waitChange,
      prepareContinue:async expected=>{if(!recorder)return;const x=snapshot(recorder);await timingSend({type:'timing_prepare',token:runToken,snapshot:x,expected});check(runEpoch);},
      beforeContinueClick:()=>{continueSent=true;}, // hidden/unload after this point is the expected checkout navigation
      continueDispatched:async()=>{if(!recorder)return;await timingSend({type:'timing_dispatch',token:runToken,wall:Date.now()});await claimHandoff();},
      sleep:ms=>new Promise(r=>setTimeout(r,ms)),progress:(message,phase)=>info(message,false,phase),click:e=>click(e,runEpoch),openClass:id=>openClasses.get(id),
      select:async(e,value)=>{check(runEpoch);if(!adapter.visible(e)||e.disabled)throw new Error('Coach dropdown is not ready.');const set=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set;set.call(e,value);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}
    });
    const result=await engine.run(plan);if(runEpoch!==epoch)return;
    await finish(`সিট নির্বাচিত: ${result.targetCount}/${result.requestedCount}${result.reduced?' (আপনার অনুমোদিত fallback)':''}\n${result.targetIndex?`${['','২য়','৩য়'][result.targetIndex]} পছন্দ: `:''}${result.trainName||`ট্রেন ${result.trainId}`} · ${result.className}\n${result.seats.join(', ')} — বগি ${result.coach}\nপাশাপাশি জোড়া: ${result.pair.join(' + ')}\n${result.continued?'Continue Purchase একবার পাঠানো হয়েছে; checkout page এখনো নিশ্চিত নয়।':'সাইটে Continue Purchase চাপুন।'} OTP / passenger information / payment সাইটে সম্পূর্ণ করুন।`);
  }
  async function start(scheduled){
    if(retired||busy||pending||finishing)return;let plan,target;
    try{plan=collect();const b=adapter.blocker();if(b)throw new Error(b.message);if(adapter.selectedAnywhere().length)throw new Error('আগের selected সিট নিয়ে সাইটে Continue করুন, অথবা নিজে deselect করুন।');
      if(loc.pathname!=='/booking/train/search'||!A.sameTrip(adapter.journey()?.trip,plan.trip))A.safeSearchURL(loc.origin,plan.trip,cfg.template);
      if(scheduled){A.safeSearchURL(loc.origin,plan.trip,cfg.template);plan.refreshAtStart=true;target=C.dhakaTime($('releaseDate').value,$('releaseTime').value);const delay=target-serverNow();if(delay<=0||delay>7200000)throw new Error('Release সময় এখন থেকে ২ ঘণ্টার মধ্যে দিন।');}
    }catch(e){info(e.message,true);return;}
    unlockAudio();clearTimeout(titleTimer);if(titleBase!==null){document.title=titleBase;}
    lastRunResult=null;continueSent=false;currentPhase=scheduled?'armed':'train_search';await send({type:'run_status_clear'}).catch(()=>{});pending=true;const runEpoch=++epoch,newToken=crypto.randomUUID();render();const result=await send({type:'acquire',token:newToken}).catch(()=>null);
    if(runEpoch!==epoch){if(result?.ok)await send({type:'release',token:newToken}).catch(()=>{});return;}pending=false;
    if(!result?.ok){info(result?.reason||'Extension reload করুন। Run lock পাওয়া যায়নি।',true);render();return;}
    token=newToken;busy=true;deadline=0;keepLease(runEpoch);render();try{await persist();}catch{await finish('পছন্দ save করা যায়নি। Extension reload করুন।',true);return;}
    // The retry clock starts when the first attempt really starts (now, or at the Arm release time).
    const perform=()=>{if(plan.retry)plan.retry={...plan.retry,startedAt:Date.now()};return execute(plan,runEpoch).catch(e=>onRunError(e,plan,runEpoch));};if(!scheduled){perform();return;}
    const wall=Date.now(),mono=performance.now();let fired=false,resynced=false;
    if(clockStale())measureServerClock();
    const tick=()=>{if(runEpoch!==epoch)return;if(Math.abs(Date.now()-wall-(performance.now()-mono))>1000){finish('Windows clock বদলেছে। সময় মিলিয়ে আবার Arm দিন।',true);return;}
      const now=serverNow(); // the site's clock when it could be read, else the PC clock
      if(!resynced&&target-now<75000&&target-now>20000){resynced=true;measureServerClock();} // fresh reading shortly before release
      const gate=C.gate(now,target,fired,document.visibilityState!=='hidden');
      if(gate==='stop_hidden'||gate==='stop_late'){finish(gate==='stop_hidden'?'Tab আড়ালে গেছে। Run বন্ধ।':'সময় ২ সেকেন্ডের বেশি পেরিয়ে গেছে। Run বন্ধ।',true);return;}
      if(gate==='fire'){fired=true;$('clock').textContent='RUN';perform();return;}
      const seconds=Math.ceil((target-now)/1000);$('clock').textContent=`${String(Math.floor(seconds/3600)).padStart(2,'0')}:${String(Math.floor(seconds/60)%60).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;timer=setTimeout(tick,Math.min(200,Math.max(10,target-now)));
    };info('Armed: নির্ধারিত বাংলাদেশ সময়ে (সাইটের ঘড়িতে) একবার fresh Search করে চালাবে। এই tab সামনে রাখুন।',false,'armed');tick();
  }
  const setCount=n=>{cfg.count=C.quantity(n);cfg.minCount=cfg.count;clearPreview();render();persist().catch(()=>{});};
  $('collapse').onclick=()=>collapsed(true);$('expand').onclick=()=>collapsed(false);$('stop').onclick=$('miniStop').onclick=()=>finish('Stopped. Selected সিট থাকলে সাইটে দেখে পরের ধাপ নিন।',false,true);
  $('miniAction').onclick=()=>{$('miniAction').dataset.action==='inspect'?collapsed(false):$('miniAction').dataset.action==='run'&&start(false);};
  $('run').onclick=()=>start(false);$('arm').onclick=()=>start(true);$('read').onclick=()=>{lastOptions='';scan();};
  for(const b of shadow.querySelectorAll('#seatPicker button'))b.onclick=()=>{$('count').value=b.dataset.n;$('count').onchange();};
  for(const id of ['count','minCount','coach'])$(id).onchange=()=>{const before=cfg.count;cfg[id]=id==='coach'?$(id).value:C.quantity($(id).value);
    // A new seat count starts at its full count (all seats, one coach); the user can lower it afterwards.
    cfg.minCount=id==='count'&&cfg.count!==before?cfg.count:Math.min(cfg.count,cfg.minCount);clearPreview();render();persist().catch(()=>{});};
  $('includeExtra').onchange=()=>{cfg.includeExtra=$('includeExtra').checked;clearPreview();render();persist().catch(()=>{});};
  $('autoRetry').onchange=()=>{cfg.autoRetry=$('autoRetry').checked;render();persist().catch(()=>{});};
  $('closeRows').onchange=()=>{cfg.closeRows=$('closeRows').checked;clearPreview();render();persist().catch(()=>{});};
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
  $('trainNumber').onchange=()=>{cfg.trainId=$('trainNumber').value.trim();cfg.coach='auto';scan();persist().catch(()=>{});};
  for(const id of ['date','className'])$(id).onchange=()=>{if(cfg.trip){cfg.trip={...cfg.trip,[id]:$(id).value};scan();persist().catch(()=>{});}};
  $('preview').onclick=()=>{try{clearPreview();const p=collect(),b=adapter.blocker();if(b)throw new Error(b.message);if(!A.sameTrip(adapter.journey()?.trip,p.trip))throw new Error('Preview-এর জন্য সাইটে ওই journey search করে map খুলুন।');
    const s=adapter.seats(p.trainId);if(p.coach!=='auto'&&p.coach!==s.coach.name)throw new Error('Preview-এর আগে সাইটে ওই বগি বেছে নিন।');const group=C.chooseSeatRange(s.items,p.count,p.minCount,p.mode,{maxRows:p.closeRows?2:null});
    for(const seat of group.seats){const e=seat.node;outlines.push([e,e.style.outline,e.style.outlineOffset]);e.style.outline='3px dashed #c88a06';e.style.outlineOffset='2px';}info(`Preview (শুধু খোলা বগি): চাই ${p.count}টি / পাওয়া ${group.targetCount}টি\n${group.seats.map(x=>x.id).join(', ')} — বগি ${s.coach.name}\nপাশাপাশি জোড়া: ${group.pair.join(' + ')}\nRun অন্য উপযুক্ত বগিতেও চাওয়া সংখ্যা খুঁজবে। কোনো সিট click করা হয়নি।`);
  }catch(e){info(e.message,true);}};
  $('diagnostics').onclick=()=>{const data=adapter.diagnostics(cfg.trainId);data.extensionVersion=VERSION;data.liveBookingVerified=false;data.lastRun=lastRunResult;const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='RAR_Rail_Assist_Diagnostics.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  $('timing').onclick=async()=>{try{
    const r=await timingSend({type:'timing_export'});
    if(!r.segments?.length){info('এই tab-এ timing record নেই। Practice mode-এও flow দেখা যায়।',true);return;}
    const data=globalThis.RRTiming.stitch(r.segments);data.status=r.status;
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='RAR_Rail_Assist_Timing.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    info(`Timing saved (${r.status}): ${data.totals.instrumented_total_ms} ms instrumented processing। এটা মোট extension time নয়।`);
  }catch(e){info(e.message,true);}};
  $('reset').onclick=async()=>{clearPreview();if(!alive()){retire();return;}await chrome.storage.local.remove(key);loc.reload();};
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
  const queueScan=()=>{if(retired)return;clearTimeout(scanTimer);scanTimer=setTimeout(scan,250);};
  // Watch the whole body: the site may render results, maps or dialogs outside <main>, or replace <main>.
  pageObserver=new MutationObserver(queueScan);pageObserver.observe(document.body||document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['class','disabled','selected']});
  if(cfg.minRule==='full-v061'&&stored.minRule!=='full-v061')persist().catch(()=>{}); // remember the one-time move to the full count
  document.addEventListener('input',queueScan);document.addEventListener('change',queueScan);addEventListener('popstate',queueScan);scan();
  loadShortcuts();
  const claim=await send({type:'claim_navigation'}).catch(()=>null);
  if(claim?.ok){pageLoadedByRun=true;const runEpoch=++epoch;busy=true;token=claim.token;cfg.trip={...claim.plan.trip};cfg.sourceTrip={...claim.plan.trip};cfg.trainId=claim.plan.trainId;cfg.count=claim.plan.count;cfg.minCount=claim.plan.minCount??claim.plan.count;cfg.includeExtra=claim.plan.includeExtra===true;currentPhase='train_search';keepLease(runEpoch);render();execute(claim.plan,runEpoch).catch(e=>onRunError(e,claim.plan,runEpoch));}
  else if(!atCheckout()&&claim?.reason){currentPhase='error';lastRunResult={message:claim.reason,error:true,phase:'error',outcome:'error',finishedAt:Date.now()};info(claim.reason,true,'error');await send({type:'run_status_save',status:lastRunResult}).catch(()=>{});render();}
  else if(!atCheckout()){const restored=await send({type:'run_status_get'}).catch(()=>null);if(restored?.status){lastRunResult=restored.status;currentPhase=restored.status.phase||restored.status.outcome||'error';info(restored.status.message,!!restored.status.error,currentPhase);render();}}
})().catch(error=>{console.warn('RAR Rail Assist:',error.message);});
