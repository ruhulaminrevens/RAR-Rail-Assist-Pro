'use strict';
// Chrome / Edge use `chrome`; Firefox (desktop and Android) also offers the promise-based `browser` namespace.
const api=globalThis.browser?.runtime?.id?globalThis.browser:chrome;
// Firefox does not report docOf(sender,message); the content script then sends its own per-document id (`doc`).
// Only this extension's own content scripts can send these messages, so the id is as trustworthy as the sender.
const docOf=(sender,message)=>sender.documentId||(typeof message?.doc==='string'&&/^[a-z0-9]{8,40}$/.test(message.doc)?`cs:${message.doc}`:null);
const allowed = url => { try { const u=new URL(url); return u.protocol==='https:' && ['eticket.railway.gov.bd','train.shohoz.com'].includes(u.hostname); } catch { return false; } };
let queue = Promise.resolve();
const COMMANDS=['run-now','stop-run','toggle-panel'];
const timingTypes=['timing_save','timing_prepare','timing_dispatch','timing_claim','timing_cancel','timing_export'];
const timingKey=id=>`railTimingTab:${id}`;
/* v1.0 native side panel (Chrome / Edge; Firefox has no chrome.sidePanel and keeps the in-page panel).
   The panel is disabled globally and enabled per railway tab; a connected panel registers itself on port "rar-sp" so
   the page can show only its status chip (also right after a reload, before the panel reconnects). */
const SP_PATH='sidepanel.html',RAILWAY_TABS=['https://eticket.railway.gov.bd/*','https://train.shohoz.com/*'];
const spKey=id=>`railSidePanel:${id}`;
const spOpen=new Map(); // tabId -> number of connected panel ports (memory; mirrored in session storage)
async function enablePanel(tabId,url){
  if(!api.sidePanel?.setOptions||!Number.isInteger(tabId))return;
  try{await api.sidePanel.setOptions(allowed(url||'')?{tabId,path:SP_PATH,enabled:true}:{tabId,enabled:false});}catch{}
}
function setupSidePanel(){
  if(!api.sidePanel)return;
  try{api.sidePanel.setOptions?.({enabled:false})?.catch?.(()=>{});}catch{}
  try{api.sidePanel.setPanelBehavior?.({openPanelOnActionClick:true})?.catch?.(()=>{});}catch{}
  try{api.tabs.query({url:RAILWAY_TABS}).then(tabs=>tabs.forEach(t=>enablePanel(t.id,t.url))).catch(()=>{});}catch{}
}
setupSidePanel();
api.runtime.onInstalled?.addListener(setupSidePanel);
api.runtime.onStartup?.addListener(setupSidePanel);
api.tabs.onUpdated?.addListener((tabId,info,tab)=>{if(info.url!==undefined||info.status==='loading')enablePanel(tabId,info.url||tab?.url);});
// This extension's own sidepanel.html (a content script's sender.url is the web page, never this extension URL).
const panelSender=sender=>{try{return sender?.id===api.runtime.id&&String(sender.url||'').startsWith(api.runtime.getURL(SP_PATH));}catch{return false;}};
api.runtime.onConnect?.addListener(port=>{
  if(port.name!=='rar-sp')return;
  if(!panelSender(port.sender)){try{port.disconnect();}catch{}return;}
  let bound=null;
  port.onMessage.addListener(m=>{
    if(bound!==null||m?.type!=='bind'||!Number.isInteger(m.tabId)||m.tabId<0)return;
    bound=m.tabId;spOpen.set(bound,(spOpen.get(bound)||0)+1);
    api.storage.session.set({[spKey(bound)]:{open:true,at:Date.now()}}).catch(()=>{});
  });
  port.onDisconnect.addListener(()=>{
    if(bound===null)return;const n=(spOpen.get(bound)||1)-1;
    if(n>0){spOpen.set(bound,n);return;}
    spOpen.delete(bound);api.storage.session.remove(spKey(bound)).catch(()=>{});
  });
});
const statusKey=id=>`railRunStatus:${id}`;
function safeExpected(value){
  if(!value||!Array.isArray(value.seats)||value.seats.length<1||value.seats.length>4)return null;
  const seats=value.seats.map(v=>String(v||'').trim());
  if(seats.some(v=>!/^[A-Z\u0980-\u09ff][A-Z\u0980-\u09ff\d_ ]{0,13}-[0-9\u09e6-\u09ef]{1,3}$/i.test(v))||new Set(seats).size!==seats.length)return null;
  const targetCount=Number(value.targetCount),requestedCount=Number(value.requestedCount);
  if(targetCount!==seats.length||!Number.isInteger(requestedCount)||requestedCount<targetCount||requestedCount>4)return null;
  if(targetCount===1&&requestedCount!==1)return null; // a family request never silently reduces to a solo ticket
  const trainId=value.trainId?String(value.trainId):null,className=value.className?String(value.className):null;
  if(trainId&&!/^\d{3,5}$/.test(trainId)||className&&!/^[A-Z_]{2,18}$/.test(className))return null;
  let trip=null;if(value.trip){const t=value.trip;if(!['from','to','date','className'].every(k=>typeof t[k]==='string'&&t[k].length>0&&t[k].length<100)||!/^\d{4}-\d{2}-\d{2}$/.test(t.date))return null;trip={from:t.from,to:t.to,date:t.date,className:t.className};}
  return {seats,targetCount,requestedCount,coach:String(value.coach||'').slice(0,24),...(trainId?{trainId}:{}),...(className?{className}:{}),...(trip?{trip}:{})};
}
// At most HISTORY_LIMIT segments are kept, the checkout handoff included (it is always the newest); older attempt
// segments are dropped and counted in `truncated`, so the export's "limit" and "truncated" always describe what is kept.
const HISTORY_LIMIT=8;
function capHistory(rec){if(rec.segments.length>HISTORY_LIMIT){rec.truncated=(rec.truncated||0)+rec.segments.length-HISTORY_LIMIT;rec.segments=rec.segments.slice(-HISTORY_LIMIT);}}
// All timing mutations use the SAME background queue. No page-side read/modify/write.
async function timingMessage(message,sender,lock){
  const key=timingKey(sender.tab.id),storage=api.storage.session;
  let rec=(await storage.get(key))[key];
  const origin=new URL(sender.url).origin,now=Date.now();
  const owns=rec&&rec.token===message.token&&rec.origin===origin;
  const active=lock&&lock.tabId===sender.tab.id&&lock.token===message.token&&lock.until>now;
  if(message.type==='timing_export')return {ok:true,segments:rec?.origin===origin?rec.segments:[],status:rec?.status||'unavailable',truncated:rec?.origin===origin?rec.truncated||0:0,limit:HISTORY_LIMIT};
  if(message.type==='timing_save'){
    const x=message.snapshot;
    if(!x?.segment?.id||JSON.stringify(x).length>200000)return {ok:false};
    if(!owns){if(!active)return {ok:false};rec={token:message.token,origin,sourceDoc:docOf(sender,message)||null,segments:[],status:'running'};}
    if(rec.status==='cancelled')return {ok:false};
    const id=x.segment.id,at=rec.segments.findIndex(v=>v.segment.id===id);
    if(at<0)rec.segments.push(x);
    else if((x.revision||0)>=(rec.segments[at].revision||0))rec.segments[at]=x;
    capHistory(rec);
  }else if(message.type==='timing_prepare'){
    const senderPath=new URL(sender.url).pathname;
    const inPlace=message.path==='/booking/train/search'&&rec?.sourceDoc&&rec.sourceDoc===docOf(sender,message)&&
      (!sender.tab.url||(new URL(sender.tab.url).origin===origin&&new URL(sender.tab.url).pathname==='/booking/train/search'));
    if(!active||(senderPath!=='/booking/train/search'&&!inPlace))return {ok:false};
    if(!owns)rec={token:message.token,origin,sourceDoc:docOf(sender,message)||null,segments:[],status:'running'};
    if(rec.status==='cancelled')return {ok:false};
    const x=message.snapshot;
    if(x?.segment?.id&&JSON.stringify(x).length<=200000){
      const at=rec.segments.findIndex(v=>v.segment.id===x.segment.id);
      if(at<0)rec.segments.push(x);
      else if((x.revision||0)>=(rec.segments[at].revision||0))rec.segments[at]=x;
      capHistory(rec);
    }
    const expected=safeExpected(message.expected);if(message.expected&&!expected)return {ok:false};
    rec.sourceDoc=docOf(sender,message)||null;
    if(expected)rec.expected=expected;
    rec.pending={state:'prepared',created:now,expires:now+120000};
  }else if(message.type==='timing_cancel'){
    if(!owns)return {ok:false};
    if(rec.status==='handoff')return {ok:false}; // a late cancel never downgrades a confirmed handoff
    rec.status='cancelled';delete rec.pending;
  }else if(message.type==='timing_dispatch'){
    if(!owns||rec.status==='cancelled'||!rec.pending||rec.pending.expires<=now||
       (rec.sourceDoc&&docOf(sender,message)!==rec.sourceDoc))return {ok:false};
    rec.pending.state='dispatched';rec.pending.dispatched=message.wall||now;
    rec.status='continue_dispatched';rec.dispatchedWall=rec.pending.dispatched;
    // The page usually unloads before its own finish()/release messages leave, so the worker records the
    // non-error terminal status and frees this run's lock as soon as the owner's dispatch arrives.
    await storage.set({[statusKey(sender.tab.id)]:{origin,status:{message:'Continue Purchase একবার পাঠানো হয়েছে; checkout বা ticket এখনো নিশ্চিত নয়। OTP / passenger information / payment সাইটে নিজে সম্পূর্ণ করুন।',error:false,phase:'continue_dispatched',outcome:'continue_dispatched',finishedAt:now}}});
    if(lock&&lock.tabId===sender.tab.id&&lock.token===message.token)await storage.remove('railRunLock');
  }else if(message.type==='timing_claim'){
    // The official site is a single-page app: Continue Purchase moves the SAME document to the checkout route with
    // history.pushState, and sender.url keeps that document's first URL (measured in Chromium). Accept that case only
    // from the document that dispatched Continue, with the tab itself on the checkout route.
    const senderPath=new URL(sender.url).pathname,checkoutPath='/booking/train/trip-info';
    const inPlace=message.path===checkoutPath&&!!rec?.sourceDoc&&docOf(sender,message)===rec.sourceDoc&&
      (()=>{try{const u=new URL(sender.tab.url);return u.origin===origin&&u.pathname===checkoutPath;}catch{return !sender.tab?.url;}})();
    if(!rec||rec.origin!==origin||rec.status==='cancelled'||(senderPath!==checkoutPath&&!inPlace))return {ok:false};
    if(rec.status==='handoff')return {ok:true,claimed:false,expected:rec.expected||null};
    if(!rec.pending)return {ok:false};
    if(rec.pending.expires<=now){delete rec.pending;await storage.set({[key]:rec});return {ok:false};}
    // A landing may arrive before the dispatch message; retain it without claiming success.
    if(!rec.pending.landing)rec.pending.landing={wall:message.wall||now};
  }
  if(rec.pending?.state==='dispatched'&&rec.pending.landing&&rec.status!=='cancelled'){
    rec.segments.push({schema:'rar-timing/0.3',revision:1,
      segment:{id:'handoff',kind:'handoff',path:'/booking/train/trip-info',started_wall:rec.pending.landing.wall},
      marks:[{name:'continue_dispatched_at',at:rec.pending.dispatched-rec.pending.landing.wall,wall:rec.pending.dispatched},
        {name:'handoff_observed_at',at:0,wall:rec.pending.landing.wall}],waits:[],
      summary:{dispatch_to_checkout_ms:rec.pending.landing.wall-rec.pending.dispatched,note:'wall clock; includes network and page load'}});
    rec.status='handoff';delete rec.pending;capHistory(rec);
  }
  await storage.set({[key]:rec});
  return {ok:true,claimed:rec.status==='handoff',expected:rec.expected||null};
}

function searchIdentity(value){
  try { const u=new URL(value);if(!allowed(value)||u.pathname!=='/booking/train/search')return null;
    const keys=['fromcity','tocity','doj','class'];if(!keys.every(k=>u.searchParams.has(k)))return null;
    return JSON.stringify([u.origin,u.pathname,...keys.map(k=>u.searchParams.get(k))]);
  } catch{return null;}
}
api.runtime.onMessage.addListener((message, sender, reply) => {
  // v1.0: the page asks at start-up whether a side panel is open for its tab (then it shows only the status chip).
  if (message?.type === 'sp_status' && allowed(sender.url) && sender.tab?.id !== undefined) {
    const tabId=sender.tab.id;enablePanel(tabId,sender.url);
    if (!api.sidePanel) { reply({ok:true,open:false}); return; }
    if (spOpen.has(tabId)) { reply({ok:true,open:true}); return; }
    api.storage.session.get(spKey(tabId)).then(r=>reply({ok:true,open:!!r[spKey(tabId)]?.open})).catch(()=>reply({ok:true,open:false}));
    return true;
  }
  // The panel shows the keys Chrome really assigned: a suggested key that clashes with a browser shortcut is left empty.
  if (message?.type === 'commands_get' && allowed(sender.url) && sender.tab?.id !== undefined) {
    if (!api.commands?.getAll) { reply({ok:false}); return; }
    api.commands.getAll().then(list => reply({ok:true,commands:list.filter(c=>COMMANDS.includes(c.name)).map(c=>({name:c.name,shortcut:String(c.shortcut||'')}))}))
      .catch(() => reply({ok:false}));
    return true;
  }
  if (!allowed(sender.url) || sender.tab?.id === undefined || ![...timingTypes,'run_status_get','run_status_save','run_status_clear','acquire','heartbeat','release','navigate','claim_navigation'].includes(message?.type)) return;
  queue = queue.catch(()=>{}).then(async () => {
    const {railRunLock:lock} = await api.storage.session.get('railRunLock');
    if(timingTypes.includes(message.type)){reply(await timingMessage(message,sender,lock));return;}
    if(message.type==='run_status_get'){
      const rec=(await api.storage.session.get(statusKey(sender.tab.id)))[statusKey(sender.tab.id)];
      reply({ok:true,status:rec?.origin===new URL(sender.url).origin?rec.status:null});return;
    }
    if(message.type==='run_status_clear'){
      await api.storage.session.remove(statusKey(sender.tab.id));reply({ok:true});return;
    }
    if(message.type==='run_status_save'){
      const value=message.status;
      if(!value||JSON.stringify(value).length>12000){reply({ok:false});return;}
      await api.storage.session.set({[statusKey(sender.tab.id)]:{origin:new URL(sender.url).origin,status:value}});
      reply({ok:true});return;
    }
    const same = lock?.tabId === sender.tab.id && lock?.token === message.token;
    const active = lock && lock.until > Date.now();
    if(message.type==='claim_navigation'){
      if(!lock?.navigation||lock.tabId!==sender.tab.id){reply({ok:false});return;}
      if(!active||lock.navigation.expires<Date.now()){reply({ok:false,reason:'Search page load হওয়ার আগে resume window শেষ হয়েছে। আবার Run/Arm দিন।'});return;}
      if(searchIdentity(sender.url)!==lock.navigation.identity){reply({ok:false,reason:'Search journey বদলে গেছে; নিরাপত্তার জন্য automatic resume বন্ধ।'});return;}
      const plan=lock.navigation.plan;delete lock.navigation;lock.until=Date.now()+35000;lock.documentId=docOf(sender,message)||null;
      await api.storage.session.set({railRunLock:lock});reply({ok:true,token:lock.token,plan});return;
    }
    if (message.type === 'release') {
      if (same) await api.storage.session.remove('railRunLock');
      reply({ok:true}); return;
    }
    if (message.type === 'heartbeat' && (!active || !same)) { reply({ok:false,reason:'Run lock expired. Arm again.'}); return; }
    if(message.type==='navigate'){
      const identity=searchIdentity(message.target);
      if(!active||!same||!identity||new URL(message.target).origin!==new URL(sender.url).origin||!message.plan||JSON.stringify(message.plan).length>4096){reply({ok:false,reason:'Cannot prepare this search navigation.'});return;}
      lock.navigation={identity,plan:message.plan,expires:Date.now()+90000};lock.until=Date.now()+95000;
      await api.storage.session.set({railRunLock:lock});reply({ok:true});return;
    }
    // A tab has one top-level document: a new run in the SAME tab may replace that tab's stale lock unless a
    // search navigation is waiting to resume there. Other tabs are still refused.
    const sameTabTakeover=message.type==='acquire'&&lock?.tabId===sender.tab.id&&!lock.navigation&&!!docOf(sender,message)&&!!lock.documentId&&docOf(sender,message)!==lock.documentId;
    if (active && !same && !sameTabTakeover) { reply({ok:false,reason:'Another railway tab already has an active run. Stop it first.'}); return; }
    if (typeof message.token !== 'string' || message.token.length > 80) { reply({ok:false}); return; }
    const keepNav=same&&lock.navigation; // a heartbeat never shortens a pending navigation window
    await api.storage.session.set({railRunLock:{tabId:sender.tab.id,token:message.token,documentId:docOf(sender,message)||null,until:keepNav?Math.max(lock.until,Date.now()+35000):Date.now()+35000,...(keepNav?{navigation:lock.navigation}:{})}});
    reply({ok:true});
  }).catch(()=>reply({ok:false,reason:'The local run lock is unavailable.'}));
  return true;
});
api.action?.onClicked.addListener(tab => {
  if (tab.id !== undefined) api.tabs.sendMessage(tab.id,{type:'toggle'}).catch(()=>{});
});
// Keyboard shortcuts (chrome://extensions/shortcuts). Only forwarded to the active tab; a tab without the panel ignores it.
api.commands?.onCommand.addListener((command, tab) => {
  if (!COMMANDS.includes(command)) return;
  const forward = id => api.tabs.sendMessage(id,{type:'command',command}).catch(()=>{});
  /* toggle-panel opens the native side panel (a keyboard shortcut is a user gesture, so open() is allowed; Chrome 116+)
     and closes it where close() exists (141+). No await before open(): the gesture must still be current. */
  if (command === 'toggle-panel' && api.sidePanel?.open && tab?.id !== undefined && allowed(tab.url || '')) {
    if (spOpen.has(tab.id) && api.sidePanel.close) { api.sidePanel.close({tabId:tab.id}).catch(()=>forward(tab.id)); return; }
    api.sidePanel.open({tabId:tab.id}).catch(()=>forward(tab.id)); return;
  }
  if (tab?.id !== undefined) { forward(tab.id); return; }
  api.tabs.query({active:true,lastFocusedWindow:true}).then(([t]) => { if (t?.id !== undefined) forward(t.id); }).catch(()=>{});
});
api.tabs.onRemoved.addListener(tabId => {
  queue = queue.catch(()=>{}).then(async()=>{
    const {railRunLock:lock} = await api.storage.session.get('railRunLock');
    if (lock?.tabId === tabId) await api.storage.session.remove('railRunLock');
    await api.storage.session.remove(timingKey(tabId));
    await api.storage.session.remove(statusKey(tabId));
    spOpen.delete(tabId);await api.storage.session.remove(spKey(tabId));
  });
});

