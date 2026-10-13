(async function(){
  'use strict';
  if(document.querySelector('rar-rail-assist'))return;
  const loc=location.protocol==='file:'&&globalThis.RRPractice?.location?globalThis.RRPractice.location:location;
  const C=globalThis.RRCore,A=globalThis.RRAdapter,adapter=A.create({document,location:loc});
  const key=`rarRailAuto2:${loc.hostname}`,stored=(await chrome.storage.local.get(key))[key]||{};
  const cfg={count:2,mode:'prefer_adjacent',advance:true,trainId:'',coach:'auto',includeExtra:false,trip:null,template:null,timingMode:'poll-only',...stored};
  cfg.advance=true; // User-authorized automatic Continue; migrate previously saved false.
  cfg.mode='family';cfg.count=Math.max(2,Math.min(4,Math.trunc(Number(cfg.count))||2));
  cfg.minCount=Number.isInteger(Number(stored.minCount))?Math.max(2,Math.min(cfg.count,Number(stored.minCount))):2; // migrate old preferences: pair is mandatory
  cfg.includeExtra=stored.includeExtra===true;
  let busy=false,pending=false,epoch=0,token=null,heartbeat=null,timer=null,navigating=false,deadline=0;
  let lastRunResult=null,currentPhase='ready',checkoutExpected=null; // Terminal outcome is also mirrored in session storage.
  let lastSiteTrip='',lastOptions='',openClasses=new Map(),outlines=[];
  const host=document.createElement('rar-rail-assist');
  host.style.cssText='position:fixed;right:12px;top:12px;z-index:2147483600;display:block;color-scheme:light';
  const shadow=host.attachShadow({mode:'open'});
  shadow.innerHTML=`<style>
  :host{all:initial;font:13px/1.5 "Segoe UI","Nirmala UI",sans-serif;color:#123c32}*{box-sizing:border-box}button,input,select{font:inherit}button{cursor:pointer}button:disabled,input:disabled,select:disabled{opacity:.55;cursor:default}
  .panel{width:360px;max-width:calc(100vw - 20px);max-height:calc(100dvh - 20px);overflow:auto;overscroll-behavior:contain;scrollbar-gutter:stable;background:linear-gradient(145deg,rgba(248,255,252,.92),rgba(221,240,233,.84));border:1px solid rgba(255,255,255,.82);border-radius:18px;box-shadow:0 18px 48px #123d3245,inset 1px 1px 0 #ffffffd9,inset -1px -1px 0 #7ba89533;backdrop-filter:blur(8px) saturate(118%);-webkit-backdrop-filter:blur(8px) saturate(118%);isolation:isolate}header{background:linear-gradient(135deg,rgba(7,82,61,.96),rgba(17,122,91,.9));color:white;padding:10px 13px;display:flex;align-items:center;justify-content:space-between;position:sticky;top:0;z-index:4;box-shadow:inset 0 1px 0 #ffffff38,0 5px 16px #123c3230}h1{font-size:17px;margin:0;letter-spacing:.1px}header small{font-size:9px;color:#d7f2e8;text-transform:uppercase;letter-spacing:.7px}header button{background:#ffffff18;color:white;border:1px solid #ffffff55;padding:3px 10px;border-radius:8px}.body{padding:8px 10px 3px}#preflight{font-weight:600;white-space:pre-wrap}p{margin:3px 0 7px}.muted{font-size:11px;color:#567568}.row{display:flex;gap:7px}.row>*{flex:1;min-width:0}label{display:block;font-size:12px;margin:5px 0}input,select{width:100%;padding:6px 8px;border:1px solid #a9c7ba;border-radius:8px;background:rgba(255,255,255,.82);color:#143f30;outline:none;box-shadow:inset 0 1px 2px #245b4620}input:focus,select:focus{border-color:#188364;box-shadow:0 0 0 3px #18836418}button{padding:7px 9px;border:1px solid #b1ccbf;border-radius:9px;background:rgba(255,255,255,.8);color:#174734;font-weight:600;box-shadow:0 2px 7px #214f3d17,inset 0 1px 0 #fff}button:hover{filter:brightness(.97)}.primary{background:linear-gradient(145deg,#17795a,#0d6549);color:white;border-color:#137052}.danger{color:#9b2821;border-color:#e9b9b1;background:rgba(255,241,237,.86)}.card{padding:8px 9px;background:rgba(255,255,255,.68);border:1px solid rgba(255,255,255,.88);border-radius:11px;margin:6px 0;box-shadow:0 5px 15px #174b3820,inset 0 1px 0 #fff}.badge{font-size:9px;letter-spacing:1px;font-weight:800;color:#527565}.trip{font-size:14px;font-weight:650;overflow-wrap:anywhere}.check{display:flex;gap:7px;align-items:center}.check input{width:auto;margin:0;accent-color:#146349}.auto-line{display:flex;align-items:center;justify-content:space-between;margin:5px 0;font-size:12px}.auto-line .phase{margin:0}details summary{cursor:pointer;font-weight:650}details[open] summary{margin-bottom:7px}.status{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px}.status-card{border-color:#acd8c6;background:rgba(248,255,252,.72)}.phase{display:inline-block;padding:2px 7px;border-radius:999px;background:#dff2eadd;color:#0c6047;font-size:10px;font-weight:750;margin-bottom:4px}.error{color:#a63125}.clock{font:650 20px Consolas,monospace;margin:5px 0;font-variant-numeric:tabular-nums}.checkout-card{border-color:#83c6ac;background:rgba(245,255,251,.78)}.checkout-card strong{display:block;font-size:14px;margin:3px 0}.actionbar{position:sticky;bottom:0;z-index:3;margin:7px -10px 0;padding:8px 10px;background:rgba(232,244,239,.82);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);border-top:1px solid #ffffffc9}.actionbar button{min-height:38px}#mini{display:none;background:linear-gradient(145deg,rgba(12,62,49,.96),rgba(14,79,61,.92));color:white;border:1px solid #ffffff35;border-radius:13px;box-shadow:0 7px 22px #092b2345,inset 0 1px 0 #ffffff30;max-width:min(430px,calc(100vw - 20px));padding:6px;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}#mini button{padding:4px 8px;background:#103d33cc;border-radius:8px}#expand{color:white;border-color:#527b70;min-width:0;flex:1}#miniAction{color:#74ffb2;border-color:#36c77b;text-shadow:0 0 7px #23ff86;box-shadow:inset 0 0 9px #1fff7926;white-space:nowrap}#miniStop{color:#ff8c8c;border-color:#e45c5c;text-shadow:0 0 7px #ff3131;box-shadow:inset 0 0 9px #ff303026;white-space:nowrap}#miniAction:disabled{opacity:.5;text-shadow:none;box-shadow:none}#miniStop:disabled{opacity:.55;text-shadow:0 0 4px #ff3131;box-shadow:none}#miniText{max-width:230px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;display:inline-block;vertical-align:middle}.collapsed .panel{display:none}.collapsed #mini{display:flex;gap:6px;align-items:center}[hidden]{display:none!important}@media(prefers-reduced-transparency:reduce){.panel,#mini,.actionbar{backdrop-filter:none;-webkit-backdrop-filter:none}}
  </style><div id="wrap"><div id="mini"><button id="expand"><span id="miniText">RAR Rail Assist</span></button><button id="miniAction">Run</button><button id="miniStop">Stop</button></div>
  <section class="panel"><header><div><small>Smart family booking · 0.5.2</small><h1>RAR Rail Assist</h1></div><button id="collapse" title="Minimize">−</button></header><div class="body">
  <div class="card status-card"><div class="badge">CURRENT STATUS</div><div id="phase" class="phase">প্রস্তুত</div><div id="status" class="status" role="status" aria-live="polite">পেজ থেকে তথ্য পড়ছি…</div></div>
  <div class="card checkout-card" id="checkoutCard" hidden><div class="badge">CHECKOUT RECONCILIATION</div><strong id="checkoutTitle">Checkout পাওয়া গেছে</strong><div id="checkoutSeats" class="status"></div></div>
  <div id="bookingSetup">
  <div class="card"><div class="badge">JOURNEY FROM WEBSITE</div><p class="trip" id="trip">সাইটের journey পূরণ করুন</p><div class="row"><label>যাত্রার তারিখ<input id="date" type="date"></label><label>Class<select id="className"></select></label></div><p class="muted" id="pageState"></p></div>
  <label>ট্রেন<select id="train"><option value="">সাইটে Search Trains দিন</option></select></label>
  <details><summary>ট্রেন এখনো তালিকায় নেই?</summary><label>পছন্দের train number<input id="trainNumber" inputmode="numeric" pattern="[0-9]{3,4}" maxlength="4" placeholder="যেমন 816"></label><p class="muted">ওই ট্রেনটি নির্বাচিত route/date-এ না থাকলে রান থামবে।</p></details>
  <div class="row"><label>পছন্দের সিট সংখ্যা<select id="count"><option value="2">2</option><option value="3">3</option><option value="4">4</option></select></label><label>বগি<select id="coach"><option value="auto">Auto · সাধারণ বগি</option></select></label></div>
  <label>কম সিট পাওয়া গেলে কী করবেন?<select id="minCount"></select></label>
  <label class="check" title="XTR বগিতে অতিরিক্ত charge প্রযোজ্য হতে পারে।"><input id="includeExtra" type="checkbox"><span><b>Auto-তে XTR বগিও খুঁজুন</b></span></label>
  <label hidden>পরিবারের সিট<select id="mode"><option value="family">পরিবারের সিট</option></select></label>
  <div class="card" id="preflight" aria-live="polite"></div>
  <div class="auto-line" title="সব সিট final verification-এর পরে Continue Purchase একবার পাঠাবে।"><span>Auto Continue</span><span class="phase">ON</span><input id="advance" type="checkbox" checked disabled hidden></div>
  <details class="card"><summary>নির্দিষ্ট সময়ে চালান</summary><div class="row"><label>Release date<input id="releaseDate" type="date"></label><label>সময় · Bangladesh<input id="releaseTime" type="time" step="1" value="08:00:00"></label></div><div id="clock" class="clock">—:—:—</div><button id="arm" class="primary">Arm once</button><p class="muted">PC awake, tab সামনে এবং Windows clock synced রাখুন।</p></details>
  <div class="row"><button id="read">পেজ আবার পড়ুন</button><button id="preview">সিট Preview</button></div>
  </div>
  <details class="card"><summary>সাহায্য ও diagnostics</summary><p class="muted">Preview করতে পছন্দের class-এর Book Now চাপুন। Timing ও diagnostics-এ password/OTP থাকে না, তবে route ও seat context থাকতে পারে।</p><button id="diagnostics">Save diagnostics</button><button id="timing">Save timing</button><button id="reset">পছন্দ Reset</button></details>
  <div class="actionbar row" id="actionbar"><button id="run" class="primary">এখন Run করুন</button><button id="stop" class="danger">Stop / Esc</button></div>
  </div></section></div>`;
  document.documentElement.append(host);
  const $=id=>shadow.getElementById(id),persist=()=>chrome.storage.local.set({[key]:cfg}),send=message=>chrome.runtime.sendMessage(message);
  const collapsed=value=>$('wrap').classList.toggle('collapsed',value);
  const phaseLabels={ready:'প্রস্তুত',armed:'সময় অপেক্ষা',train_search:'ট্রেন খোঁজা',coach_scan:'বগি যাচাই',fallback_selected:'Fallback',seat_selection:'সিট নির্বাচন',selection_confirmed:'সিট যাচাই',continue_dispatched:'Continue পাঠানো',checkout_observed:'Checkout দেখা গেছে',completed:'সম্পন্ন',error:'থেমেছে',cancelled:'বন্ধ করা হয়েছে'};
  const info=(message,error=false,phase)=>{if(phase)currentPhase=phase;$('phase').textContent=phaseLabels[currentPhase]||currentPhase;$('status').textContent=message;$('status').classList.toggle('error',error);$('miniText').textContent=(busy?'● ':'')+message.split('\n')[0];};
  const attempt=fn=>{try{return fn();}catch{return null;}};
  const clearPreview=()=>{for(const [e,a,b]of outlines){e.style.outline=a;e.style.outlineOffset=b;}outlines=[];};
  function options(el,items,value){
    const signature=JSON.stringify(items);if(el.dataset.options!==signature){el.replaceChildren(...items.map(([v,t])=>{const o=document.createElement('option');o.value=v;o.textContent=t;return o;}));el.dataset.options=signature;}
    el.value=String(value??'');
  }
  const atCheckout=()=>loc.pathname==='/booking/train/trip-info';
  const blockedControls=()=>!!adapter.blocker();
  let recorder=null,revision=0,finishing=false;
  const waitCancels=new Set();
  const timingSend=msg=>send(msg).catch(()=>({ok:false}));
  const makeRecorder=()=>globalThis.RRTiming?.create({hrnow:()=>performance.now(),wallNow:()=>Date.now(),
    environment:{extensionVersion:'0.5.2',userAgent:globalThis.navigator?.userAgent||'unknown',
      scenario:{count:cfg.count,minCount:cfg.minCount,mode:cfg.mode,className:cfg.trip?.className,includeExtra:cfg.includeExtra}},
    segment:{id:crypto.randomUUID(),started_wall:Date.now(),path:loc.pathname}})||null;
  function snapshot(r){if(!r)return null;const x=r.snapshot();return {...x,revision:++revision};}
  async function saveTiming(t,r=recorder){const x=snapshot(r);if(t&&x)return timingSend({type:'timing_save',token:t,snapshot:x});return {ok:false};}
  async function claimHandoff(){if(!atCheckout())return {ok:false};const r=await timingSend({type:'timing_claim',wall:Date.now()});if(r?.expected)checkoutExpected=r.expected;return r;}
  function waitChange(ms){
    return new Promise(resolve=>{
      let ended=false,observer=null,id;
      const done=()=>{if(ended)return;ended=true;clearTimeout(id);try{observer?.disconnect();}catch{}waitCancels.delete(done);resolve();};
      waitCancels.add(done);id=setTimeout(done,ms);
      try{observer=new MutationObserver(done);observer.observe(document.querySelector('main')||document.body,{subtree:true,childList:true,characterData:true,attributes:true,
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
    return {actual,expected,title,message,mismatch:!!expected&&actual.readable&&title.includes('মিলছে না')};
  }
  function render(){
    $('trip').textContent=cfg.trip?`${cfg.trip.from} → ${cfg.trip.to}`:'সাইটে From / To / Date / Class পূরণ করুন';
    if(shadow.activeElement!==$('date'))$('date').value=cfg.trip?.date||'';
    options($('minCount'),Array.from({length:cfg.count-1},(_,i)=>{const n=i+2;return [String(n),n===cfg.count?`সব ${cfg.count}টিই লাগবে`:`কমপক্ষে ${n}টি পেলেও চলবে`];}),cfg.minCount);
    $('count').value=String(cfg.count);$('mode').value=cfg.mode;$('advance').checked=!!cfg.advance;
    $('includeExtra').checked=cfg.includeExtra;
    $('bookingSetup').hidden=atCheckout();$('checkoutCard').hidden=!atCheckout();$('actionbar').hidden=atCheckout();
    if(atCheckout()){const c=checkoutState();$('checkoutTitle').textContent=c.title;$('checkoutSeats').textContent=c.message;}
    if(shadow.activeElement!==$('trainNumber'))$('trainNumber').value=cfg.trainId;
    const locked=busy||pending||finishing;
    const isBlocked=blockedControls();
    for(const e of shadow.querySelectorAll('input,select,#run,#arm,#read,#preview,#reset'))e.disabled=locked||isBlocked;
    $('stop').disabled=$('miniStop').disabled=!(busy||pending);
    const selected=(attempt(()=>adapter.selectedAnywhere())||[]).length;
    const miniAction=$('miniAction');miniAction.hidden=atCheckout();$('miniStop').hidden=atCheckout();
    if(locked){miniAction.textContent=busy?'Running':'Wait';miniAction.dataset.action='none';miniAction.disabled=true;}
    else if(selected){miniAction.textContent='Check seats';miniAction.dataset.action='inspect';miniAction.disabled=false;}
    else{miniAction.textContent=['error','cancelled'].includes(currentPhase)?'Retry':'Run';miniAction.dataset.action='run';miniAction.disabled=isBlocked;}
    $('mode').disabled=true;$('advance').disabled=true;
    $('preflight').textContent=cfg.trip?`${cfg.trip.from} → ${cfg.trip.to}\n${cfg.trip.date} · ${cfg.trip.className} · Train ${cfg.trainId||'—'}\nচাই ${cfg.count}টি · ${cfg.minCount===cfg.count?'কমানো হবে না':`কমপক্ষে ${cfg.minCount}টি চলবে`} · ${cfg.includeExtra?'সাধারণ + XTR':'শুধু সাধারণ বগি'}`:'সাইটে journey নির্বাচন করে Search দিন।';
  }
  async function scan(){
    if(atCheckout())await claimHandoff();
    if(busy||pending||finishing)return;
    if(atCheckout()){const c=checkoutState();info(c.mismatch?`${checkoutText}\n${c.message}`:checkoutText,c.mismatch,'checkout_observed');render();return;}
    const block=adapter.blocker();if(block){info(block.message,true);render();return;}
    const j=adapter.journey();
    if(j){const sig=JSON.stringify(j.trip);
      if(sig!==lastSiteTrip){
        if(!cfg.trip||JSON.stringify(cfg.sourceTrip)!==sig)cfg.trip={...j.trip};
        cfg.sourceTrip={...j.trip};lastSiteTrip=sig;if(j.template)cfg.template=j.template;persist().catch(()=>{});
      }
      $('pageState').textContent=`পেজে: ${A.dateDisplay(j.trip.date)} · ${j.trip.className}${A.sameTrip(cfg.trip,j.trip)?'':' · Run-এ নতুন date/class search হবে'}`;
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
    const digest=JSON.stringify([trains.map(t=>t.id),co?.current.name]);
    if(digest!==lastOptions){lastOptions=digest;if(!lastRunResult)info(trains.length?`${trains.length}টি ট্রেন পড়া হয়েছে। ট্রেন ও সিটের পছন্দ ঠিক করে Run দিন।`:'সাইটে login করে সাধারণ Search Trains দিন।');}
    render();
  }
  function collect(){
    if(!cfg.trip)throw new Error('প্রথমে সাইটে journey পূরণ করে Search দিন।');
    const date=A.dateISO($('date').value);if(!date)throw new Error('যাত্রার তারিখ দিন।');
    cfg.trip={...cfg.trip,date,className:$('className').value};cfg.count=C.quantity($('count').value);cfg.mode='family';if(cfg.count<2)throw new Error('Family booking requires 2–4 seats.');cfg.minCount=C.seatRange(cfg.count,$('minCount').value,'family').minimum;cfg.advance=true;cfg.coach=$('coach').value||'auto';cfg.includeExtra=$('includeExtra').checked===true;
    if(!/^\d{3,4}$/.test(cfg.trainId))throw new Error('একটি ট্রেন বেছে নিন অথবা সঠিক train number দিন।');
    if(cfg.mode!=='family')throw new Error('Choose a seating preference.');
    return {trip:{...cfg.trip},trainId:cfg.trainId,className:cfg.trip.className,count:cfg.count,minCount:cfg.minCount,mode:cfg.mode,coach:cfg.coach,includeExtra:cfg.includeExtra,advance:cfg.advance};
  }
  function check(runEpoch){if(runEpoch!==epoch||!busy)throw new Error('Stopped.');if(document.visibilityState==='hidden')throw new Error('Tab আড়ালে গেছে। আবার Run দেওয়ার আগে সাইটের সিট দেখুন।');if(deadline&&Date.now()>deadline)throw new Error('Run timeout. সাইটের অবস্থা দেখে নিজে পরের ধাপ নিন।');}
  function cleanup(){clearTimeout(timer);timer=null;clearInterval(heartbeat);heartbeat=null;}
  async function finish(message,error=false,cancelled=false){
    if(finishing)return;
    finishing=true;++epoch;busy=false;pending=false;cleanup();clearPreview();
    for(const wake of [...waitCancels])wake();
    const old=token,r=recorder;token=null;recorder=null;
    if(error||cancelled){const selected=attempt(()=>adapter.selectedAnywhere())||[];
      if(selected.length)message+=`\n${selected.length} সিট selected থাকতে পারে: ${selected.join(', ')}। স্বয়ংক্রিয় deselect / retry হয়নি।`;
    }
    const outcome=cancelled?'cancelled':error?'error':'completed';
    currentPhase=cancelled?'cancelled':error?'error':currentPhase==='continue_dispatched'?'continue_dispatched':'completed';
    lastRunResult={message,error,phase:currentPhase,outcome,finishedAt:Date.now()};
    info(message,error,currentPhase);render();
    await send({type:'run_status_save',status:lastRunResult}).catch(()=>{});
    // Allow the checked engine wait to settle before freezing its cancellation record.
    await Promise.resolve();await Promise.resolve();
    if(r&&old){r.mark('run_ended',{outcome:cancelled?'cancelled':error?'error':'completed'});await saveTiming(old,r);}
    if(old&&(error||cancelled))await timingSend({type:'timing_cancel',token:old});
    if(!error&&!cancelled)await claimHandoff();
    if(old)await send({type:'release',token:old}).catch(()=>{});
    navigating=false;finishing=false;render();
  }
  function keepLease(runEpoch){heartbeat=setInterval(async()=>{if(runEpoch!==epoch||!busy)return;const r=await send({type:'heartbeat',token}).catch(()=>null);if(runEpoch===epoch&&!r?.ok)finish(r?.reason||'Run lock হারিয়েছে। আবার সাইট দেখুন।',true);},8000);}
  async function click(e,runEpoch){
    check(runEpoch);const b=adapter.blocker();if(b)throw new Error(b.message);
    if(!e?.isConnected||e.disabled||e.getAttribute('aria-disabled')==='true')throw new Error('The website control is not ready.');
    if(C.isProtectedAction(adapter.text(e)))throw new Error('এই ধাপ সাইটে নিজে সম্পূর্ণ করুন।');
    const before=e.getBoundingClientRect();
    if(!(before.width&&before.height&&before.x>=0&&before.y>=0&&before.x+before.width<=globalThis.innerWidth&&before.y+before.height<=globalThis.innerHeight))
      e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    const r=e.getBoundingClientRect();let top=null,oldPointer=host.style.pointerEvents;
    try{host.style.pointerEvents='none';top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);}finally{host.style.pointerEvents=oldPointer;}
    if(!r.width||!r.height||!top||!(top===e||e.contains(top)))throw new Error('Railway control-টি অন্য site element দিয়ে ঢাকা বা inactive। Notice/modal বন্ধ করে আবার Run দিন।');e.click();
  }
  async function execute(plan,runEpoch){
    plan={...plan,mode:'family',advance:true};if(plan.count<2||plan.count>4)throw new Error('Family booking requires 2–4 seats.');
    check(runEpoch);deadline=Date.now()+90000;collapsed(true);clearPreview();
    const b=adapter.blocker();if(b)throw new Error(b.message);
    if(adapter.selectedAnywhere().length)throw new Error('সিট আগে থেকেই selected আছে। সেগুলো নিয়ে সাইটে Continue করুন।');
    if(plan.refreshAtStart||loc.pathname!=='/booking/train/search'||!A.sameTrip(adapter.journey()?.trip,plan.trip)){
      const target=A.safeSearchURL(loc.origin,plan.trip,cfg.template);info('আপনার journey একবার Search করা হচ্ছে…');
      const r=await send({type:'navigate',token,target,plan:{...plan,refreshAtStart:false}});check(runEpoch);if(!r?.ok)throw new Error(r?.reason||'Search navigation could not be prepared.');
      await send({type:'run_status_save',status:{message:'Search page load হচ্ছে; তারপর একই Run resume হবে।',error:false,phase:'train_search',outcome:'running',finishedAt:null}}).catch(()=>{});
      navigating=true;loc.assign(target);return;
    }
    recorder=makeRecorder();revision=0;recorder?.mark('execute_entered');
    const runToken=token;
    const engine=globalThis.RREngine.create(adapter,{
      check:()=>check(runEpoch),now:()=>Date.now(),hrnow:()=>performance.now(),timing:recorder||undefined,waitChange,
      prepareContinue:async expected=>{if(!recorder)return;const x=snapshot(recorder);await timingSend({type:'timing_prepare',token:runToken,snapshot:x,expected});check(runEpoch);},
      continueDispatched:async()=>{if(!recorder)return;await timingSend({type:'timing_dispatch',token:runToken,wall:Date.now()});await claimHandoff();},
      sleep:ms=>new Promise(r=>setTimeout(r,ms)),progress:(message,phase)=>info(message,false,phase),click:e=>click(e,runEpoch),openClass:id=>openClasses.get(id),
      select:async(e,value)=>{check(runEpoch);if(!adapter.visible(e)||e.disabled)throw new Error('Coach dropdown is not ready.');const set=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set;set.call(e,value);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}
    });
    const result=await engine.run(plan);if(runEpoch!==epoch)return;
    await finish(`সিট যাচাই: ${result.targetCount}/${result.requestedCount}${result.reduced?' · আপনার অনুমোদিত fallback':''}\n${result.seats.join(', ')} · ${result.coach}\nপাশাপাশি জোড়া: ${result.pair.join(' + ')}\n${result.continued?'Continue Purchase একবার পাঠানো হয়েছে; checkout page এখনো নিশ্চিত নয়।':'সাইটে Continue Purchase চাপুন।'} OTP / passenger information / payment সাইটে সম্পূর্ণ করুন।`);
  }
  async function start(scheduled){
    if(busy||pending||finishing)return;let plan,target;
    try{plan=collect();const b=adapter.blocker();if(b)throw new Error(b.message);if(adapter.selectedAnywhere().length)throw new Error('আগের selected সিট নিয়ে সাইটে Continue করুন, অথবা নিজে deselect করুন।');
      if(loc.pathname!=='/booking/train/search'||!A.sameTrip(adapter.journey()?.trip,plan.trip))A.safeSearchURL(loc.origin,plan.trip,cfg.template);
      if(scheduled){A.safeSearchURL(loc.origin,plan.trip,cfg.template);plan.refreshAtStart=true;target=C.dhakaTime($('releaseDate').value,$('releaseTime').value);const delay=target-Date.now();if(delay<=0||delay>7200000)throw new Error('Release সময় এখন থেকে ২ ঘণ্টার মধ্যে দিন।');}
    }catch(e){info(e.message,true);return;}
    lastRunResult=null;currentPhase=scheduled?'armed':'train_search';await send({type:'run_status_clear'}).catch(()=>{});pending=true;const runEpoch=++epoch,newToken=crypto.randomUUID();render();const result=await send({type:'acquire',token:newToken}).catch(()=>null);
    if(runEpoch!==epoch){if(result?.ok)await send({type:'release',token:newToken}).catch(()=>{});return;}pending=false;
    if(!result?.ok){info(result?.reason||'Extension reload করুন। Run lock পাওয়া যায়নি।',true);render();return;}
    token=newToken;busy=true;deadline=0;keepLease(runEpoch);render();try{await persist();}catch{await finish('পছন্দ save করা যায়নি। Extension reload করুন।',true);return;}
    const perform=()=>execute(plan,runEpoch).catch(e=>{if(runEpoch===epoch)finish(e.message,true);});if(!scheduled){perform();return;}
    const wall=Date.now(),mono=performance.now();let fired=false;
    const tick=()=>{if(runEpoch!==epoch)return;const now=Date.now();if(Math.abs(now-wall-(performance.now()-mono))>1000){finish('Windows clock বদলেছে। সময় মিলিয়ে আবার Arm দিন।',true);return;}
      const gate=C.gate(now,target,fired,document.visibilityState!=='hidden');
      if(gate==='stop_hidden'||gate==='stop_late'){finish(gate==='stop_hidden'?'Tab আড়ালে গেছে। Run বন্ধ।':'সময় ২ সেকেন্ডের বেশি পেরিয়ে গেছে। Run বন্ধ।',true);return;}
      if(gate==='fire'){fired=true;$('clock').textContent='RUN';perform();return;}
      const seconds=Math.ceil((target-now)/1000);$('clock').textContent=`${String(Math.floor(seconds/3600)).padStart(2,'0')}:${String(Math.floor(seconds/60)%60).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;timer=setTimeout(tick,Math.min(200,Math.max(10,target-now)));
    };info('Armed · নির্ধারিত Bangladesh সময়ে একবার চালাবে। এই tab সামনে রাখুন।',false,'armed');tick();
  }
  $('collapse').onclick=()=>collapsed(true);$('expand').onclick=()=>collapsed(false);$('stop').onclick=$('miniStop').onclick=()=>finish('Stopped. Selected সিট থাকলে সাইটে দেখে পরের ধাপ নিন।',false,true);
  $('miniAction').onclick=()=>{$('miniAction').dataset.action==='inspect'?collapsed(false):$('miniAction').dataset.action==='run'&&start(false);};
  $('run').onclick=()=>start(false);$('arm').onclick=()=>start(true);$('read').onclick=()=>{lastOptions='';scan();};
  for(const id of ['count','minCount','coach'])$(id).onchange=()=>{cfg[id]=id==='coach'?$(id).value:C.quantity($(id).value);cfg.minCount=Math.min(cfg.count,cfg.minCount);clearPreview();render();persist().catch(()=>{});};
  $('includeExtra').onchange=()=>{cfg.includeExtra=$('includeExtra').checked;clearPreview();render();persist().catch(()=>{});};
  $('train').onchange=()=>{cfg.trainId=$('train').value;cfg.coach='auto';clearPreview();scan();persist().catch(()=>{});};
  $('trainNumber').onchange=()=>{cfg.trainId=$('trainNumber').value.trim();cfg.coach='auto';scan();persist().catch(()=>{});};
  for(const id of ['date','className'])$(id).onchange=()=>{if(cfg.trip){cfg.trip={...cfg.trip,[id]:$(id).value};scan();persist().catch(()=>{});}};
  $('preview').onclick=()=>{try{clearPreview();const p=collect(),b=adapter.blocker();if(b)throw new Error(b.message);if(!A.sameTrip(adapter.journey()?.trip,p.trip))throw new Error('Preview-এর জন্য সাইটে ওই journey search করে map খুলুন।');
    const s=adapter.seats(p.trainId);if(p.coach!=='auto'&&p.coach!==s.coach.name)throw new Error('Preview-এর আগে সাইটে ওই বগি বেছে নিন।');const group=C.chooseSeatRange(s.items,p.count,p.minCount,p.mode);
    for(const seat of group.seats){const e=seat.node;outlines.push([e,e.style.outline,e.style.outlineOffset]);e.style.outline='3px dashed #ce9000';e.style.outlineOffset='2px';}info(`Preview · শুধু খোলা বগি · চাই ${p.count}টি / পাওয়া ${group.targetCount}টি\n${group.seats.map(x=>x.id).join(', ')} · ${s.coach.name}\nপাশাপাশি জোড়া: ${group.pair.join(' + ')}\nRun অন্য উপযুক্ত বগিতেও চাওয়া সংখ্যা খুঁজবে। কোনো সিট click করা হয়নি।`);
  }catch(e){info(e.message,true);}};
  $('diagnostics').onclick=()=>{const data=adapter.diagnostics(cfg.trainId);data.liveBookingVerified=false;data.lastRun=lastRunResult;const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='RAR_Rail_Assist_Diagnostics.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  $('timing').onclick=async()=>{try{
    const r=await timingSend({type:'timing_export'});
    if(!r.segments?.length){info('এই tab-এ timing record নেই। Practice mode-এও flow দেখা যায়।',true);return;}
    const data=globalThis.RRTiming.stitch(r.segments);data.status=r.status;
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='RAR_Rail_Assist_Timing.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    info(`Timing saved · ${r.status} · ${data.totals.instrumented_total_ms} ms instrumented processing। মোট extension time নয়।`);
  }catch(e){info(e.message,true);}};
  $('reset').onclick=async()=>{clearPreview();await chrome.storage.local.remove(key);loc.reload();};
  $('releaseDate').value=new Date(Date.now()+21600000).toISOString().slice(0,10);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(busy||pending))finish('Stopped with Esc. সাইটের selected সিট নিজে দেখুন।',false,true);});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&!navigating&&(busy||pending))finish('Tab আড়ালে গেছে। Run বন্ধ।',true);});
  addEventListener('pagehide',()=>{cleanup();if(token&&!navigating)send({type:'release',token}).catch(()=>{});});
  chrome.runtime.onMessage.addListener(m=>{if(m?.type==='toggle')collapsed(!$('wrap').classList.contains('collapsed'));});
  document.addEventListener('click',e=>{const button=e.target.closest?.('button.book-now-btn');if(!button)return;for(const t of adapter.trains())if(t.card.contains(button))for(const label of t.card.querySelectorAll('span.seat-class-name')){const name=A.norm(label.textContent),section=attempt(()=>adapter.classSection(t.id,name));if(section?.button===button)openClasses.set(t.id,name);}},true);
  let scanTimer;const queueScan=()=>{clearTimeout(scanTimer);scanTimer=setTimeout(scan,250);};
  new MutationObserver(queueScan).observe(document.querySelector('main')||document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','disabled','selected']});
  document.addEventListener('input',queueScan);document.addEventListener('change',queueScan);addEventListener('popstate',queueScan);scan();
  const claim=await send({type:'claim_navigation'}).catch(()=>null);
  if(claim?.ok){const runEpoch=++epoch;busy=true;token=claim.token;cfg.trip={...claim.plan.trip};cfg.sourceTrip={...claim.plan.trip};cfg.trainId=claim.plan.trainId;cfg.count=claim.plan.count;cfg.minCount=claim.plan.minCount??claim.plan.count;cfg.includeExtra=claim.plan.includeExtra===true;currentPhase='train_search';keepLease(runEpoch);render();execute(claim.plan,runEpoch).catch(e=>{if(runEpoch===epoch)finish(e.message,true);});}
  else if(!atCheckout()&&claim?.reason){currentPhase='error';lastRunResult={message:claim.reason,error:true,phase:'error',outcome:'error',finishedAt:Date.now()};info(claim.reason,true,'error');await send({type:'run_status_save',status:lastRunResult}).catch(()=>{});render();}
  else if(!atCheckout()){const restored=await send({type:'run_status_get'}).catch(()=>null);if(restored?.status){lastRunResult=restored.status;currentPhase=restored.status.phase||restored.status.outcome||'error';info(restored.status.message,!!restored.status.error,currentPhase);render();}}
})().catch(error=>{console.warn('RAR Rail Assist:',error.message);});
