const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
function setup(){
  const data={};let listener,removed;
  const chrome={storage:{session:{get:async k=>({[k]:data[k]}),set:async obj=>Object.assign(data,obj),remove:async k=>{delete data[k];}}},runtime:{onMessage:{addListener:fn=>listener=fn}},action:{onClicked:{addListener:()=>{}}},tabs:{onRemoved:{addListener:fn=>removed=fn},sendMessage:async()=>{}}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../extension/background.js'),'utf8'),{chrome,URL,Date,Promise});
  const request=(type,token,tab=1,site='https://eticket.railway.gov.bd/',extra={})=>new Promise(resolve=>listener({type,token,...extra},{url:site,tab:{id:tab}},resolve));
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
