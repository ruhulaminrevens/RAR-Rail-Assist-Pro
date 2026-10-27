const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
function setup(){
  const data={};let listener,removed;
  const chrome={storage:{session:{get:async k=>({[k]:data[k]}),set:async obj=>Object.assign(data,obj),remove:async k=>{delete data[k];}}},runtime:{onMessage:{addListener:fn=>listener=fn}},action:{onClicked:{addListener:()=>{}}},tabs:{onRemoved:{addListener:fn=>removed=fn},sendMessage:async()=>{}}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../extension/background.js'),'utf8'),{chrome,URL,Date,Promise});
  const request=(type,token,tab=1,site='https://eticket.railway.gov.bd/',extra={},documentId='doc1')=>new Promise(resolve=>listener({type,token,...extra},{url:site,tab:{id:tab},documentId},resolve));
  return {data,request,listener,removed};
}
test('parallel tabs and both official hosts get exactly one shared run lock',async()=>{
  const s=setup();const r=await Promise.all([s.request('acquire','a',1),s.request('acquire','b',2,'https://train.shohoz.com/'),s.request('acquire','c',3)]);
  assert.equal(r.filter(x=>x.ok).length,1);assert.equal(s.data.railRunLock.tabId,1);
});
test('an expired lock can be replaced',async()=>{const s=setup();await s.request('acquire','a');s.data.railRunLock.until=0;assert.ok((await s.request('acquire','b',2)).ok);});
test('another token cannot release the current lock',async()=>{const s=setup();await s.request('acquire','a');await s.request('release','b');assert.equal(s.data.railRunLock.token,'a');});
test('heartbeat cannot steal another tab’s lock',async()=>{const s=setup();await s.request('acquire','a');assert.equal((await s.request('heartbeat','a',2)).ok,false);assert.equal(s.data.railRunLock.tabId,1);});
test('owner releases the lock so a new run can begin',async()=>{const s=setup();await s.request('acquire','a');await s.request('release','a');assert.ok((await s.request('acquire','b',2)).ok);});
test('unapproved hosts and protocols receive no lock',()=>{const s=setup();for(const url of ['https://example.com/','http://eticket.railway.gov.bd/','https://eticket.railway.gov.bd.example.com/'])assert.equal(s.listener({type:'acquire',token:'a'},{url,tab:{id:1}},()=>assert.fail()),undefined);assert.equal(s.data.railRunLock,undefined);});
test('closing the owner tab releases its lock',async()=>{const s=setup();await s.request('acquire','a');s.removed(1);await new Promise(r=>setImmediate(r));assert.equal(s.data.railRunLock,undefined);});
const target='https://eticket.railway.gov.bd/booking/train/search?fromcity=Dhaka&tocity=Santahar&doj=23-Sep-2026&class=SNIGDHA';
const plan={trainId:'771',count:2};
test('one intended search navigation can resume once in its original tab',async()=>{
  const s=setup();await s.request('acquire','a');assert.ok((await s.request('navigate','a',1,undefined,{target,plan})).ok);
  const r=await s.request('claim_navigation',undefined,1,target);assert.ok(r.ok);assert.equal(r.token,'a');assert.equal(r.plan.trainId,'771');assert.equal((await s.request('claim_navigation',undefined,1,target)).ok,false);
});
test('another tab and wrong journey cannot claim a navigation',async()=>{
  const s=setup();await s.request('acquire','a');await s.request('navigate','a',1,undefined,{target,plan});
  assert.equal((await s.request('claim_navigation',undefined,2,target)).ok,false);
  assert.equal((await s.request('claim_navigation',undefined,1,target.replace('Santahar','Chattogram'))).ok,false);
  assert.ok((await s.request('claim_navigation',undefined,1,target)).ok);
});
test('cross-origin, off-route and expired navigations do not resume',async()=>{
  const s=setup();await s.request('acquire','a');for(const bad of ['https://example.com/',target.replace('eticket.railway.gov.bd','train.shohoz.com'),target.replace('/booking/train/search','/login')])assert.equal((await s.request('navigate','a',1,undefined,{target:bad,plan})).ok,false);
  await s.request('navigate','a',1,undefined,{target,plan});s.data.railRunLock.navigation.expires=0;const expired=await s.request('claim_navigation',undefined,1,target);assert.equal(expired.ok,false);assert.match(expired.reason,/resume window/);
});
test('heartbeat retains navigation intent but releasing the lock cancels it',async()=>{
  const s=setup();await s.request('acquire','a');await s.request('navigate','a',1,undefined,{target,plan});await s.request('heartbeat','a');assert.ok(s.data.railRunLock.navigation);await s.request('release','a');assert.equal((await s.request('claim_navigation',undefined,1,target)).ok,false);
});
test('terminal status survives reload in the same tab and a new run clears it',async()=>{
 const s=setup(),status={message:'Stopped for a recorded reason',phase:'error',error:true};
 await s.request('run_status_save',undefined,1,undefined,{status});
 assert.equal((await s.request('run_status_get',undefined,1)).status.message,status.message);
 assert.equal((await s.request('run_status_get',undefined,2)).status,null);
 await s.request('run_status_clear',undefined,1);assert.equal((await s.request('run_status_get',undefined,1)).status,null);
});
test('prepared navigation keeps a ninety-second resume window for slow result pages',async()=>{
 const s=setup();await s.request('acquire','a');await s.request('navigate','a',1,undefined,{target,plan});
 const remaining=s.data.railRunLock.navigation.expires-Date.now();assert.ok(remaining>89000&&remaining<=90000);
});
test('prepared seat identities survive the checkout handoff for reconciliation',async()=>{
 const s=setup(),search='https://eticket.railway.gov.bd/booking/train/search',checkout='https://eticket.railway.gov.bd/booking/train/trip-info';
 await s.request('acquire','a',1,search);
 const expected={seats:['CHA-17','CHA-18','CHA-19'],targetCount:3,requestedCount:3,coach:'CHA'};
 const snapshot={segment:{id:'s1'},revision:1};
 assert.ok((await s.request('timing_prepare','a',1,search,{snapshot,expected})).ok);
 assert.ok((await s.request('timing_dispatch','a',1,search,{wall:Date.now()})).ok);
 const r=await s.request('timing_claim',undefined,1,checkout,{wall:Date.now()});assert.equal(JSON.stringify(r.expected),JSON.stringify(expected));assert.equal(r.claimed,true);
});

// --- v0.6.0 regressions ---
const search='https://eticket.railway.gov.bd/booking/train/search?fromcity=Dhaka&tocity=Santahar&doj=23-Sep-2026&class=SNIGDHA';
const tripInfo='https://eticket.railway.gov.bd/booking/train/trip-info';
test('M4: a valid Continue dispatch records a non-error status and frees the run lock',async()=>{
  const s=setup();await s.request('acquire','a',1,search);
  assert.ok((await s.request('timing_prepare','a',1,search,{snapshot:{segment:{id:'s1'},revision:1}})).ok);
  assert.ok((await s.request('timing_dispatch','a',1,search,{wall:1})).ok);
  assert.equal(s.data.railRunLock,undefined);
  assert.equal((await s.request('run_status_get',undefined,1,search)).status.outcome,'continue_dispatched');
  assert.ok((await s.request('acquire','b',1,search)).ok,'same tab can start a new run immediately');
});
test('M4: a late cancel never downgrades a confirmed handoff',async()=>{
  const s=setup();await s.request('acquire','a',1,search);
  await s.request('timing_prepare','a',1,search,{snapshot:{segment:{id:'s1'},revision:1}});
  await s.request('timing_dispatch','a',1,search,{wall:1000});
  assert.equal((await s.request('timing_claim',undefined,1,tripInfo,{wall:1600})).claimed,true);
  assert.equal((await s.request('timing_cancel','a',1,search)).ok,false);
  assert.equal(s.data['railTimingTab:1'].status,'handoff');
});
test('handoff keeps the Continue dispatch time for dispatch-to-checkout measurement',async()=>{
  const s=setup();await s.request('acquire','a',1,search);
  await s.request('timing_prepare','a',1,search,{snapshot:{segment:{id:'s1'},revision:1}});
  await s.request('timing_dispatch','a',1,search,{wall:1000});await s.request('timing_claim',undefined,1,tripInfo,{wall:1600});
  const handoff=s.data['railTimingTab:1'].segments.find(x=>x.segment.id==='handoff');
  assert.deepEqual(Array.from(handoff.marks,m=>m.name),['continue_dispatched_at','handoff_observed_at']);
  assert.equal(handoff.summary.dispatch_to_checkout_ms,600);
});
test('H1: a heartbeat from the old page never shortens a pending navigation window',async()=>{
  const s=setup();await s.request('acquire','a');await s.request('navigate','a',1,undefined,{target,plan});
  const until=s.data.railRunLock.until;await s.request('heartbeat','a');
  assert.ok(s.data.railRunLock.until>=until);assert.ok(s.data.railRunLock.navigation);
});
test('L2: the same tab may replace its own stale lock; other tabs and pending resumes are still protected',async()=>{
  const s=setup();await s.request('acquire','old',1);
  assert.equal((await s.request('acquire','x',2)).ok,false,'another tab is refused');
  assert.equal((await s.request('acquire','new',1)).ok,false,'same document cannot steal an active run');
  assert.ok((await s.request('acquire','new',1,undefined,{},'doc2')).ok,'new document in same tab takes over');assert.equal(s.data.railRunLock.token,'new');
  await s.request('navigate','new',1,undefined,{target,plan});
  assert.equal((await s.request('acquire','third',1)).ok,false,'not while a navigation waits to resume');
});
test('v0.7.0: keyboard shortcuts are forwarded to the tab they were pressed on, or the active tab',async()=>{
  const sent=[];let onCommand;const queries=[];
  const chrome={storage:{session:{get:async()=>({}),set:async()=>{},remove:async()=>{}}},runtime:{onMessage:{addListener:()=>{}}},action:{onClicked:{addListener:()=>{}}},
    commands:{onCommand:{addListener:fn=>onCommand=fn}},
    tabs:{onRemoved:{addListener:()=>{}},sendMessage:async(id,m)=>{sent.push([id,m.type,m.command]);},query:async q=>{queries.push(q);return [{id:7}];}}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../extension/background.js'),'utf8'),{chrome,URL,Date,Promise});
  onCommand('run-now',{id:3});onCommand('stop-run');onCommand('unknown',{id:3});await new Promise(r=>setImmediate(r));
  assert.deepEqual(sent,[[3,'command','run-now'],[7,'command','stop-run']]);assert.equal(queries.length,1);
  const manifest=JSON.parse(fs.readFileSync(require.resolve('../extension/manifest.json'),'utf8'));
  assert.deepEqual(Object.keys(manifest.commands),['run-now','stop-run','toggle-panel']);assert.deepEqual(manifest.permissions,['storage','sidePanel']);
});
test('v0.7.0: the panel can read the keys Chrome really assigned (a clashing suggested key comes back empty)',async()=>{
  let listener;const ask=(chrome,url='https://eticket.railway.gov.bd/')=>{vm.runInNewContext(fs.readFileSync(require.resolve('../extension/background.js'),'utf8'),{chrome,URL,Date,Promise});
    return new Promise(resolve=>{const handled=listener({type:'commands_get'},{url,tab:{id:1}},resolve);if(handled!==true)resolve({unhandled:true});});};
  const base=()=>({storage:{session:{get:async()=>({}),set:async()=>{},remove:async()=>{}}},runtime:{onMessage:{addListener:fn=>listener=fn}},action:{onClicked:{addListener:()=>{}}},tabs:{onRemoved:{addListener:()=>{}},sendMessage:async()=>{}}});
  const withCommands={...base(),commands:{onCommand:{addListener:()=>{}},getAll:async()=>[{name:'_execute_action',shortcut:''},{name:'run-now',shortcut:'Alt+Shift+R'},{name:'stop-run',shortcut:'Alt+Shift+S'},{name:'toggle-panel'}]}};
  assert.deepEqual(JSON.parse(JSON.stringify(await ask(withCommands))),{ok:true,commands:[{name:'run-now',shortcut:'Alt+Shift+R'},{name:'stop-run',shortcut:'Alt+Shift+S'},{name:'toggle-panel',shortcut:''}]});
  assert.equal((await ask(base())).ok,false);
  assert.equal((await ask(withCommands,'https://example.com/')).unhandled,true);
  const manifest=JSON.parse(fs.readFileSync(require.resolve('../extension/manifest.json'),'utf8'));
  // Chromium does not assign Alt+Shift+P (browser shortcut); measured with chrome.commands.getAll() in Chromium.
  assert.deepEqual(Object.values(manifest.commands).map(c=>c.suggested_key.default),['Alt+Shift+R','Alt+Shift+S','Alt+Shift+H']);
});

