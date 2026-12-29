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

/* The RAR Rail app: a window that the user linked asks here for its Run and Stop, and reports its status. The key stays in
   this worker's storage and goes only to the app. No cookies, no page content; see SECURITY.md. */
const APP_API='https://rail.freebangla.com/api/window/',LINK_KEY='rarRailApp',MANIFEST=()=>{try{return api.runtime.getManifest().version;}catch{return null;}};
const appRunKey=id=>`railAppRun:${id}`;
let appTab=null; // of several railway tabs in one profile only one speaks: the running one, else a visible one
async function appCall(path,body){
  const r=await fetch(APP_API+path,{method:'POST',credentials:'omit',cache:'no-store',headers:{'content-type':'text/plain'},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
  return {status:r.status,data:await r.json().catch(()=>({}))};
}
async function appMessage(message,sender){
  const tab=sender.tab.id,link=(await api.storage.local.get(LINK_KEY))[LINK_KEY],shown=link&&{number:link.number,owner:link.owner};
  if(message.type==='app_wait'){await new Promise(r=>setTimeout(r,Math.max(0,Math.min(20000,Number(message.ms)||0))));return {ok:true};}
  if(message.type==='app_status')return {ok:true,link:shown||null};
  if(message.type==='app_link'){
    if(!/^[A-Za-z0-9_-]{43}$/.test(String(message.code)))return {ok:false};
    const {status,data}=await appCall('link',{code:message.code,confirm:message.confirm===true});
    if(status!==200)return {ok:false,expired:status===404};
    const found={number:Number(data.number),owner:String(data.owner||'').slice(0,60)};
    if(message.confirm===true)await api.storage.local.set({[LINK_KEY]:{...found,token:String(data.token)}});
    return {ok:true,link:found};
  }
  if(!link)return {ok:false,unlinked:true};
  if(message.type==='app_unlink'){await appCall('leave',{token:link.token}).catch(()=>{});await api.storage.local.remove(LINK_KEY);return {ok:true};}
  if(message.type==='app_place')return placeWindow(sender.tab,message);
  if(message.type==='app_take'){
    const {data}=await appCall('take',{token:link.token,id:String(message.id)});
    if(data.taken&&typeof message.sig==='string')await api.storage.session.set({[appRunKey(tab)]:{id:message.id,sig:message.sig}});
    return {ok:true,taken:data.taken===true};
  }
  const {sig,...state}=message.state||{},rank=state.busy||state.held?2:state.visible?1:0,now=Date.now();
  if(appTab&&appTab.tab!==tab&&now-appTab.at<75000&&appTab.rank>=rank)return {ok:false,wait:15000};
  appTab={tab,rank,at:now};
  const run=(await api.storage.session.get(appRunKey(tab)))[appRunKey(tab)];
  const {status,data}=await appCall('sync',{token:link.token,version:MANIFEST(),state:{...state,run:run&&run.sig===sig?run.id:null}});
  if(status===401){await api.storage.local.remove(LINK_KEY);return {ok:false,unlinked:true};}
  return status===200?{ok:true,...data}:{ok:false,wait:60000};
}
/* Several family windows run at once only while each can be seen, so each takes its part of the screen: 2 side by side,
   3 or 4 in a 2 × 2 grid. One window alone just comes to the front. Firefox for Android has no windows. */
async function placeWindow(tab,{index,of,area}){
  if(!api.windows?.update)return {ok:false};
  await api.tabs.update(tab.id,{active:true});
  const nums=area&&['left','top','width','height'].every(k=>Number.isFinite(area[k]));
  if(of>1&&nums){
    const rows=of>2?2:1,width=Math.floor(area.width/2),height=Math.floor(area.height/rows);
    await api.windows.update(tab.windowId,{state:'normal'});
    await api.windows.update(tab.windowId,{left:area.left+(index%2)*width,top:area.top+Math.floor(index/2)*height,width,height});
    await api.windows.update(tab.windowId,{focused:true});
  }else{
    const w=await api.windows.get(tab.windowId);
    await api.windows.update(tab.windowId,{focused:true,...(w.state==='minimized'?{state:'normal'}:{})});
  }
  return {ok:true};
}

function searchIdentity(value){
  try { const u=new URL(value);if(!allowed(value)||u.pathname!=='/booking/train/search')return null;
    const keys=['fromcity','tocity','doj','class'];if(!keys.every(k=>u.searchParams.has(k)))return null;
    return JSON.stringify([u.origin,u.pathname,...keys.map(k=>u.searchParams.get(k))]);
  } catch{return null;}
}
api.runtime.onMessage.addListener((message, sender, reply) => {
  // The panel shows the keys Chrome really assigned: a suggested key that clashes with a browser shortcut is left empty.
  if (message?.type === 'commands_get' && allowed(sender.url) && sender.tab?.id !== undefined) {
    if (!api.commands?.getAll) { reply({ok:false}); return; }
    api.commands.getAll().then(list => reply({ok:true,commands:list.filter(c=>COMMANDS.includes(c.name)).map(c=>({name:c.name,shortcut:String(c.shortcut||'')}))}))
      .catch(() => reply({ok:false}));
    return true;
  }
  // Not in the queue below: a slow network must not hold up the run lock.
  if (['app_wait','app_status','app_link','app_unlink','app_place','app_take','app_sync'].includes(message?.type) && allowed(sender.url) && sender.tab?.id !== undefined) {
    appMessage(message, sender).then(reply, () => reply({ok:false}));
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
  if (tab?.id !== undefined) { forward(tab.id); return; }
  api.tabs.query({active:true,lastFocusedWindow:true}).then(([t]) => { if (t?.id !== undefined) forward(t.id); }).catch(()=>{});
});
api.tabs.onRemoved.addListener(tabId => {
  if(appTab?.tab===tabId)appTab=null;
  queue = queue.catch(()=>{}).then(async()=>{
    const {railRunLock:lock} = await api.storage.session.get('railRunLock');
    if (lock?.tabId === tabId) await api.storage.session.remove('railRunLock');
    await api.storage.session.remove(timingKey(tabId));
    await api.storage.session.remove(statusKey(tabId));
    await api.storage.session.remove(appRunKey(tabId));
  });
});

