// Full content-script execution in a DOM model, not a browser rendering test.
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs'),vm=require('node:vm');
const C=require('../extension/core.js'),A=require('../extension/site-adapter.js'),E=require('../extension/engine.js');const {fixture}=require('./fixture.cjs');
async function harness(options={}){
  const f=fixture({url:options.url,maps:options.maps,advertisedCounts:options.advertisedCounts,extraDialog:options.extraDialog}),messages=[],errors=[],timers=new Map(),storage={...options.storage};let serial=0,now=Date.parse('2026-09-13T01:59:00Z'),pointTarget,acquire;
  const {window,document}=f;
  if(options.checkoutHtml)document.querySelector('main').innerHTML=options.checkoutHtml;
  const proto=window.HTMLSelectElement.prototype,original=Object.getOwnPropertyDescriptor(proto,'value');
  if(!original.set)Object.defineProperty(proto,'value',{configurable:true,get:original.get,set(value){for(const o of this.querySelectorAll('option'))o.removeAttribute('selected');const o=[...this.querySelectorAll('option')].find(o=>o.value===String(value));if(o)o.setAttribute('selected','');}});
  window.HTMLElement.prototype.getBoundingClientRect=function(){return f.rect(this);};
  window.HTMLElement.prototype.scrollIntoView=function(){pointTarget=this;};
  document.elementFromPoint=()=>pointTarget;
  Object.defineProperty(document,'visibilityState',{value:'visible',writable:true});
  if(options.maps)document.querySelector('#select-bogie').addEventListener('change',e=>f.select(e.target.value));
  const location=f.location;location.assign=value=>messages.push({type:'assigned',target:value});location.reload=()=>messages.push({type:'reload'});
  class Clock extends Date{static now(){return now;}}
  const chrome={storage:{local:{get:async k=>({[k]:storage[k]}),set:async x=>Object.assign(storage,x),remove:async k=>{delete storage[k];}}},runtime:{
    onMessage:{addListener:()=>{}},sendMessage:async message=>{messages.push(message);if(message.type==='claim_navigation')return options.claim||{ok:false};if(message.type==='acquire'&&options.deferAcquire)return new Promise(r=>{acquire=r;});return {ok:true};}
  }};
  const session=options.session||{};let backgroundListener;const mutations=[],pendingWrites=[];
  const clone=v=>structuredClone(v);
  chrome.storage.session={get:async k=>clone({[k]:session[k]}),set:async obj=>{
    if(options.deferTiming&&Object.keys(obj).some(k=>k.startsWith('railTimingTab:')))await new Promise(r=>pendingWrites.push(r));
    Object.assign(session,clone(obj));
  },remove:async k=>{delete session[k];}};
  const workerChrome={storage:chrome.storage,runtime:{onMessage:{addListener:f=>backgroundListener=f}},action:{onClicked:{addListener(){}}},tabs:{onRemoved:{addListener(){}},sendMessage:async()=>{}}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../extension/background.js'),'utf8'),{chrome:workerChrome,URL,Date:Clock,Promise});
  chrome.runtime.sendMessage=message=>{messages.push(message);return new Promise(resolve=>{
    const handled=backgroundListener(message,{url:location.href,tab:{id:options.tabId||1},documentId:'source-doc'},resolve);
    if(!handled)resolve({ok:false});
  });};
  const T=require('../extension/timing.js');
  const context=vm.createContext({document,location,chrome,RRCore:C,RRAdapter:{...A,create:()=>f.adapter},RREngine:E,RRTiming:T,navigator:{userAgent:'synthetic-full-integration'},innerWidth:undefined,innerHeight:undefined,console:{warn:(...s)=>errors.push(s.join(' '))},Date:Clock,URL,Blob,crypto:{randomUUID:()=>`token-${++serial}`},HTMLSelectElement:window.HTMLSelectElement,Event:window.Event,performance:{now:()=>now},
    MutationObserver:class{constructor(cb){this.cb=cb;}observe(){mutations.push(this);}disconnect(){this.dead=true;}},addEventListener:()=>{},setTimeout:(fn,ms)=>{const id=++serial;timers.set(id,{fn,at:now+ms,repeat:0});return id;},clearTimeout:id=>timers.delete(id),setInterval:(fn,ms)=>{const id=++serial;timers.set(id,{fn,at:now+ms,repeat:ms});return id;},clearInterval:id=>timers.delete(id)});
  const settle=async()=>{for(let i=0;i<8;i++)await new Promise(r=>setImmediate(r));};
  vm.runInContext(fs.readFileSync(require.resolve('../extension/assistant.js'),'utf8'),context);await settle();
  const shadow=document.querySelector('rar-rail-assist')?.shadowRoot,$=id=>shadow.getElementById(id);
  const choose=()=>{$('train').value='771';$('train').onchange();};
  return {...f,$,messages,errors,storage,session,choose,settle,pendingWrites,mutate:()=>mutations.filter(m=>!m.dead).forEach(m=>m.cb([])),resolveAcquire:()=>acquire({ok:true}),advance:async ms=>{now+=ms;const due=[...timers.entries()].filter(([,t])=>t.at<=now);for(const [id,t]of due){if(!timers.has(id))continue;timers.delete(id);if(t.repeat)timers.set(id,{...t,at:now+t.repeat});await t.fn();}await settle();}};
}

test('family panel uses real worker: selection, dispatch, handoff and export ownership',async()=>{
 const h=await harness();h.choose();await h.$('run').onclick();await h.settle();
 assert.deepEqual(h.errors,[]);assert.deepEqual(h.calls,['seat:GA-1','seat:GA-2','continue']);
 const r=h.session['railTimingTab:1'];assert.equal(r.status,'handoff');assert.equal(r.segments.filter(s=>s.segment.id==='handoff').length,1);
 assert.equal(r.segments[0].environment.scenario.mode,'family');assert.equal(h.$('mode').disabled,true);
 assert.equal(h.$('run').disabled,true);
});
test('legacy loose seating preferences are migrated to mandatory pair',async()=>{
 const h=await harness({storage:{'rarRailAuto2:eticket.railway.gov.bd':{mode:'same_coach',count:4}}});
 assert.equal(h.$('mode').value,'family');assert.equal(h.$('count').value,'4');assert.equal(h.$('mode').options.length,1);
});
test('actual Stop cancels in-flight preparation and late writes cannot arm',async()=>{
 const h=await harness({deferTiming:true});h.choose();await h.$('run').onclick();await h.settle();
 assert.ok(h.pendingWrites.length);const stop=h.$('stop').onclick();
 for(let i=0;i<12;i++){for(const r of h.pendingWrites.splice(0))r();await h.settle();}
 await stop;await h.settle();assert.ok(!h.calls.includes('continue'));
 assert.equal(h.session['railTimingTab:1'].status,'cancelled');assert.equal(h.session['railTimingTab:1'].pending,undefined);
});
test('installed observer wakes predicate without a second booking click',async()=>{
 const h=await harness();const node=h.document.querySelector('[data-seat="GA-1"]');
 node.addEventListener('click',()=>{h.selected.clear();h.document.querySelector('#summary tbody').innerHTML='';node.className='seat available';node.dataset.bg='rgb(255, 255, 255)';});
 h.choose();await h.$('run').onclick();await h.settle();assert.deepEqual(h.calls,['seat:GA-1']);
 h.selected.add('GA-1');node.className='seat selected';node.dataset.bg='rgb(31, 40, 74)';
 h.document.querySelector('#summary tbody').innerHTML='<tr><td>SNIGDHA</td><td>GA-1</td><td>790</td></tr>';
 h.mutate();await h.settle();assert.deepEqual(h.calls,['seat:GA-1','seat:GA-2','continue']);
});

for(const count of [2,3,4])test(`saved Auto Continue OFF migrates to ON for ${count} seats`,async()=>{
 const h=await harness({storage:{'rarRailAuto2:eticket.railway.gov.bd':{advance:false,count}}});
 assert.equal(h.$('advance').checked,true);assert.equal(h.$('advance').disabled,true);
 h.choose();await h.$('run').onclick();await h.settle();
 assert.equal(h.calls.filter(x=>x.startsWith('seat:')).length,count);
 assert.equal(h.calls.filter(x=>x==='continue').length,1);
 assert.equal(h.calls.at(-1),'continue');
 assert.equal(h.session['railTimingTab:1'].status,'handoff');
 assert.equal(h.storage['rarRailAuto2:eticket.railway.gov.bd'].advance,true);
});

test('panel minimum setting persists, stays in range and can require exact quantity',async()=>{
 const h=await harness({storage:{'rarRailAuto2:eticket.railway.gov.bd':{count:4,minCount:3}}});
 assert.equal(h.$('minCount').value,'3');assert.equal(h.$('minCount').options.length,3);
 h.$('count').value='2';h.$('count').onchange();assert.equal(h.$('minCount').value,'2');
 h.$('count').value='4';h.$('count').onchange();h.$('minCount').value='4';h.$('minCount').onchange();
 assert.equal(h.storage['rarRailAuto2:eticket.railway.gov.bd'].minCount,4);
 assert.match(h.$('preflight').textContent,/কমানো হবে না/);
});
test('real panel and worker execute 3-to-2 fallback in one coach and Continue once',async()=>{
 const h=await harness({maps:{GA:['booked'],GHA:['available','available'],UMA:['available','available']},storage:{'rarRailAuto2:eticket.railway.gov.bd':{count:3,minCount:2}}});
 h.choose();await h.$('run').onclick();
 for(let i=0;i<10&&!h.calls.includes('continue');i++)await h.advance(200);
 await h.settle();assert.deepEqual(h.errors,[]);assert.deepEqual(h.calls.filter(x=>x.startsWith('seat:')),['seat:UMA-1','seat:UMA-2']);
 assert.equal(h.calls.filter(x=>x==='continue').length,1);assert.equal(h.session['railTimingTab:1'].status,'handoff');
 const marks=h.session['railTimingTab:1'].segments.flatMap(s=>s.marks||[]);
 const plan=marks.find(m=>m.name==='plan_ready');assert.ok(plan);
 assert.equal(h.$('run').disabled,true);
});
test('preview uses the minimum in the open coach without selecting or Continue',async()=>{
 const h=await harness({maps:{GA:['available','available']},storage:{'rarRailAuto2:eticket.railway.gov.bd':{count:3,minCount:2}}});
 h.choose();h.$('preview').onclick();assert.deepEqual(h.calls,[]);
 assert.match(h.$('status').textContent,/চাই 3টি \/ পাওয়া 2টি/);
});
test('panel exact minimum rejects insufficient seats without Continue',async()=>{
 const h=await harness({maps:{GA:['available','available']},storage:{'rarRailAuto2:eticket.railway.gov.bd':{count:3,minCount:3,autoRetry:false}}});
 h.choose();await h.$('run').onclick();await h.settle();assert.deepEqual(h.calls,[]);
 assert.match(h.$('status').textContent,/সর্বনিম্ন 3/);assert.equal(h.$('miniAction').textContent,'Retry');assert.equal(h.$('miniAction').disabled,false);
});

test('run failure survives automatic train-list scan and manual Read page',async()=>{
 const h=await harness({maps:{GA:['available','available']},storage:{'rarRailAuto2:eticket.railway.gov.bd':{count:3,minCount:3,autoRetry:false}}});
 h.choose();await h.$('run').onclick();await h.settle();const error=h.$('status').textContent;
 assert.match(error,/সর্বনিম্ন 3/);
 h.document.querySelector('main').insertAdjacentHTML('beforeend','<article><h2>NEW TRAIN (999)</h2></article>');
 h.mutate();await h.advance(300);
 assert.ok([...h.$('train').options].some(o=>o.value==='999'));
 assert.equal(h.$('status').textContent,error);assert.equal(h.$('status').classList.contains('error'),true);
 h.$('read').onclick();assert.equal(h.$('status').textContent,error);assert.deepEqual(h.calls,[]);
});
test('stopped armed run remains stopped in status after page scan',async()=>{
 const h=await harness();h.choose();await h.$('arm').onclick();await h.$('stop').onclick();await h.settle();
 const stopped=h.$('status').textContent;assert.match(stopped,/Stopped/);
 h.$('read').onclick();assert.equal(h.$('status').textContent,stopped);assert.deepEqual(h.calls,[]);
});
test('a corrected new run replaces the previous failure with its own result',async()=>{
 const h=await harness({maps:{GA:['available','available']},storage:{'rarRailAuto2:eticket.railway.gov.bd':{count:3,minCount:3,autoRetry:false}}});
 h.choose();await h.$('run').onclick();await h.settle();assert.match(h.$('status').textContent,/সর্বনিম্ন 3/);
 h.$('minCount').value='2';h.$('minCount').onchange();await h.$('run').onclick();await h.settle();
 assert.equal(h.calls.filter(s=>s==='continue').length,1);assert.match(h.$('status').textContent,/Continue Purchase একবার পাঠানো হয়েছে/);
 assert.equal(h.$('status').classList.contains('error'),false);
});

test('delayed result timeout remains visible when trains arrive after the run ended',async()=>{
 const h=await harness({storage:{'rarRailAuto2:eticket.railway.gov.bd':{autoRetry:false}}});h.choose();const main=h.document.querySelector('main');main.setAttribute('hidden','');
 await h.$('run').onclick();await h.settle();
 for(let i=0;i<26;i++)await h.advance(1000);
 const error=h.$('status').textContent;assert.match(error,/Train did not become ready/);
 main.removeAttribute('hidden');h.mutate();await h.advance(300);h.$('read').onclick();
 assert.equal(h.$('status').textContent,error);assert.deepEqual(h.calls,[]);
});

test('saved XTR Auto opt-in is visible, persists and reaches an XTR map',async()=>{
 const key='rarRailAuto2:eticket.railway.gov.bd';
 const h=await harness({maps:{GA:['booked'],XTR3:['available','available']},storage:{[key]:{includeExtra:true}}});
 assert.equal(h.$('includeExtra').checked,true);h.choose();await h.$('run').onclick();for(let i=0;i<10&&!h.calls.includes('continue');i++)await h.advance(200);await h.settle();
 assert.deepEqual(h.calls.filter(x=>x.startsWith('seat:')),['seat:XTR3-1','seat:XTR3-2']);
 assert.equal(h.storage[key].includeExtra,true);
});

test('terminal run status restores after a content-script reload in the same tab',async()=>{
 const message='Arm থেমেছে: Train did not become ready.';
 const h=await harness({session:{'railRunStatus:1':{origin:'https://eticket.railway.gov.bd',status:{message,error:true,phase:'error',outcome:'error',finishedAt:1}}}});
 assert.equal(h.$('status').textContent,message);assert.equal(h.$('phase').textContent,'থেমেছে');
});
test('checkout reconciles Railway seats with the prepared run and warns on mismatch',async()=>{
 const origin='https://eticket.railway.gov.bd',session={'railTimingTab:1':{token:'done',origin,status:'handoff',segments:[],expected:{seats:['CHA-17','CHA-18','CHA-19'],targetCount:3,requestedCount:3,coach:'CHA'}}};
 const checkoutHtml='<section><h2>JOURNEY DETAILS</h2><p>Coach: CHA</p><p>Seat Type: SNIGDHA</p><p>Seats: <strong>CHA-17</strong></p></section>';
 const h=await harness({url:origin+'/booking/train/trip-info',session,checkoutHtml});await h.settle();
 assert.equal(h.$('bookingSetup').hidden,true);assert.equal(h.$('checkoutCard').hidden,false);
 assert.equal(h.$('miniAction').hidden,true);assert.equal(h.$('miniStop').hidden,true);
 assert.match(h.$('checkoutTitle').textContent,/মিলছে না/);assert.match(h.$('checkoutSeats').textContent,/1\/3 — CHA-17/);
 assert.match(h.$('status').textContent,/অসম্পূর্ণ বা ভিন্ন selection/);assert.equal(h.$('status').classList.contains('error'),true);
});

// --- v0.6.0: Auto Retry, Continue navigation (M4) and Arm checklist ---
const KEY='rarRailAuto2:eticket.railway.gov.bd';
test('Auto Retry: no acceptable group → fresh search of the same journey after the wait, with the next attempt number',async()=>{
 const h=await harness({maps:{GA:['available','booked','available']},storage:{[KEY]:{count:2,minCount:2,retryEvery:3}}});
 h.choose();await h.$('run').onclick();await h.settle();
 assert.deepEqual(h.calls,[]);assert.equal(h.$('phase').textContent,'আবার চেষ্টা');assert.equal(h.$('status').classList.contains('error'),false);
 assert.equal(h.messages.filter(m=>m.type==='navigate').length,0);
 await h.advance(3000);
 const nav=h.messages.filter(m=>m.type==='navigate');assert.equal(nav.length,1,h.$('status').textContent);
 assert.equal(nav[0].plan.retry.attempt,2);assert.equal(nav[0].plan.refreshAtStart,false);assert.equal(h.messages.filter(m=>m.type==='assigned').length,1);
 assert.deepEqual(h.calls,[]);
});
test('Auto Retry: Stop during the wait ends the run with no further search',async()=>{
 const h=await harness({maps:{GA:['available','booked','available']},storage:{[KEY]:{retryEvery:5}}});
 h.choose();await h.$('run').onclick();await h.settle();await h.$('stop').onclick();await h.settle();await h.advance(10000);
 assert.equal(h.messages.filter(m=>m.type==='navigate').length,0);assert.match(h.$('status').textContent,/Stopped/);assert.deepEqual(h.calls,[]);
});
test('Auto Retry: a site dialog (blocker) is never retried',async()=>{
 const h=await harness({extraDialog:true,maps:{GA:['booked'],XTR2:['available','available']},storage:{[KEY]:{includeExtra:true}}});
 h.choose();await h.$('run').onclick();for(let i=0;i<6;i++)await h.advance(200);await h.advance(5000);
 assert.equal(h.messages.filter(m=>m.type==='navigate').length,0);assert.equal(h.$('status').classList.contains('error'),true);
 assert.ok(!h.calls.some(c=>c.startsWith('seat:')));
});
test('Auto Retry: the time limit ends a resumed attempt instead of searching again',async()=>{
 const f=fixture();const now=Date.parse('2026-09-13T01:59:00Z');
 const plan={...f.plan,count:2,minCount:2,mode:'family',retry:{attempt:7,startedAt:now-31*60000,every:3000,limit:30*60000}};
 const identity=JSON.stringify(['https://eticket.railway.gov.bd','/booking/train/search','Dhaka','Santahar','23-Sep-2026','SNIGDHA']);
 const session={railRunLock:{tabId:1,token:'resumed',until:now+60000,navigation:{identity,plan,expires:now+60000}}};
 const h=await harness({maps:{GA:['available','booked','available']},session});await h.settle();await h.advance(5000);
 assert.equal(h.messages.filter(m=>m.type==='navigate').length,0);assert.match(h.$('status').textContent,/সময়সীমা/);assert.match(h.$('status').textContent,/7টি চেষ্টা/);
});
test('M4: the hidden event of the expected Continue navigation does not turn a successful run into an error',async()=>{
 const h=await harness({deferTiming:true});h.choose();await h.$('run').onclick();await h.settle();
 for(let i=0;i<12&&!h.calls.includes('continue');i++){for(const r of h.pendingWrites.splice(0))r();await h.settle();}
 assert.ok(h.calls.includes('continue'));
 h.document.visibilityState='hidden';h.document.dispatchEvent(new h.window.Event('visibilitychange'));await h.settle();
 for(let i=0;i<12;i++){for(const r of h.pendingWrites.splice(0))r();await h.settle();}
 assert.equal(h.$('status').classList.contains('error'),false,h.$('status').textContent);
 assert.notEqual(h.session['railRunStatus:1']?.status?.outcome,'error');assert.equal(h.session.railRunLock,undefined);
});
test('Arm checklist lists what is missing and enables Arm only when the required items pass',async()=>{
 const h=await harness();h.$('armBox').open=true;h.$('read').onclick();await h.settle();
 assert.match(h.$('checklist').textContent,/একটি ট্রেন বাছুন/);assert.equal(h.$('arm').disabled,true);
 h.choose();await h.settle();h.$('read').onclick();await h.settle();
 assert.match(h.$('checklist').textContent,/ট্রেন 771 বাছা হয়েছে/);assert.match(h.$('checklist').textContent,/Release 08:00:00/);assert.equal(h.$('arm').disabled,false);
});
