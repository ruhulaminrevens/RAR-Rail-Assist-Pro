// Full content-script execution in a DOM model, not a browser rendering test.
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs'),vm=require('node:vm');
const C=require('../extension/core.js'),A=require('../extension/site-adapter.js'),E=require('../extension/engine.js');const {fixture}=require('./fixture.cjs');
async function harness(options={}){
  const contentListeners=[];
  const f=fixture({url:options.url,maps:options.maps,advertisedCounts:options.advertisedCounts,extraDialog:options.extraDialog,classBoxes:options.classBoxes,open:options.open,afterSeat:options.afterSeat}),messages=[],errors=[],timers=new Map(),storage={...options.storage};let serial=0,now=Date.parse('2026-09-13T01:59:00Z'),pointTarget,acquire;
  const {window,document}=f;
  if(options.checkoutHtml)document.querySelector('main').innerHTML=options.checkoutHtml;
  const proto=window.HTMLSelectElement.prototype,original=Object.getOwnPropertyDescriptor(proto,'value');
  if(!original.set)Object.defineProperty(proto,'value',{configurable:true,get:original.get,set(value){for(const o of this.querySelectorAll('option'))o.removeAttribute('selected');const o=[...this.querySelectorAll('option')].find(o=>o.value===String(value));if(o)o.setAttribute('selected','');}});
  window.HTMLElement.prototype.getBoundingClientRect=function(){return f.rect(this);};
  window.HTMLElement.prototype.scrollIntoView=function(){pointTarget=this;};
  // options.viewport: a real viewport with the site's fixed header on top (it covers whatever has not been centred).
  let header=null;if(options.viewport){header=document.createElement('header');header.className='new-header';document.body.prepend(header);}
  document.elementFromPoint=()=>pointTarget??header;
  Object.defineProperty(document,'visibilityState',{value:'visible',writable:true});
  if(options.maps)document.querySelector('#select-bogie').addEventListener('change',e=>f.select(e.target.value));
  const location=f.location;location.assign=value=>messages.push({type:'assigned',target:value});location.reload=()=>messages.push({type:'reload'});
  class Clock extends Date{static now(){return now;}}
  const chrome={storage:{local:{get:async k=>({[k]:storage[k]}),set:async x=>Object.assign(storage,x),remove:async k=>{delete storage[k];}}},runtime:{id:'test-extension',
    onMessage:{addListener:fn=>contentListeners.push(fn)},sendMessage:async message=>{messages.push(message);if(message.type==='claim_navigation')return options.claim||{ok:false};if(message.type==='acquire'&&options.deferAcquire)return new Promise(r=>{acquire=r;});return {ok:true};}
  }};
  const session=options.session||{};let backgroundListener;const mutations=[],pendingWrites=[];
  const clone=v=>structuredClone(v);
  chrome.storage.session={get:async k=>clone({[k]:session[k]}),set:async obj=>{
    if(options.deferTiming&&Object.keys(obj).some(k=>k.startsWith('railTimingTab:')))await new Promise(r=>pendingWrites.push(r));
    Object.assign(session,clone(obj));
  },remove:async k=>{delete session[k];}};
  const workerChrome={storage:chrome.storage,runtime:{onMessage:{addListener:f=>backgroundListener=f}},action:{onClicked:{addListener(){}}},tabs:{onRemoved:{addListener(){}},sendMessage:async()=>{}},
    ...(options.commands?{commands:{onCommand:{addListener(){}},getAll:async()=>options.commands}}:{})};
  vm.runInNewContext(fs.readFileSync(require.resolve('../extension/background.js'),'utf8'),{chrome:workerChrome,URL,Date:Clock,Promise});
  chrome.runtime.sendMessage=message=>{messages.push(message);return new Promise(resolve=>{
    const handled=backgroundListener(message,{url:location.href,tab:{id:options.tabId||1},documentId:'source-doc'},resolve);
    if(!handled)resolve({ok:false});
  });};
  const T=require('../extension/timing.js');
  const fetchCalls=[];
  const fetch=options.serverSkew===undefined?undefined:async(url,init)=>{fetchCalls.push({url:String(url),method:init?.method,credentials:init?.credentials});
    return {headers:{get:k=>k.toLowerCase()==='date'?new Date(Math.floor((now+options.serverSkew)/1000)*1000).toUTCString():null}};};
  const context=vm.createContext({fetch,document,location,chrome,RRCore:C,RRAdapter:{...A,create:()=>f.adapter},RREngine:E,RRTiming:T,navigator:{userAgent:'synthetic-full-integration'},innerWidth:options.viewport?.w,innerHeight:options.viewport?.h,console:{warn:(...s)=>errors.push(s.join(' '))},Date:Clock,URL,Blob,crypto:{randomUUID:()=>`token-${++serial}`},HTMLSelectElement:window.HTMLSelectElement,Event:window.Event,performance:{now:()=>now},
    MutationObserver:class{constructor(cb){this.cb=cb;}observe(){mutations.push(this);}disconnect(){this.dead=true;}},addEventListener:()=>{},setTimeout:(fn,ms)=>{const id=++serial;timers.set(id,{fn,at:now+ms,repeat:0});return id;},clearTimeout:id=>timers.delete(id),setInterval:(fn,ms)=>{const id=++serial;timers.set(id,{fn,at:now+ms,repeat:ms});return id;},clearInterval:id=>timers.delete(id)});
  const settle=async()=>{for(let i=0;i<8;i++)await new Promise(r=>setImmediate(r));};
  vm.runInContext(fs.readFileSync(require.resolve('../extension/assistant.js'),'utf8'),context);await settle();
  const shadow=document.querySelector('rar-rail-assist')?.shadowRoot,$=id=>shadow.getElementById(id);
  const choose=()=>{$('train').value='771';$('train').onchange();};
  return {...f,$,chrome,fetchCalls,command:name=>contentListeners.forEach(fn=>fn({type:'command',command:name})),messages,errors,storage,session,choose,settle,pendingWrites,mutate:()=>mutations.filter(m=>!m.dead).forEach(m=>m.cb([])),resolveAcquire:()=>acquire({ok:true}),advance:async ms=>{now+=ms;const due=[...timers.entries()].filter(([,t])=>t.at<=now);for(const [id,t]of due){if(!timers.has(id))continue;timers.delete(id);if(t.repeat)timers.set(id,{...t,at:now+t.repeat});await t.fn();}await settle();}};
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
 const h=await harness({storage:{'rarRailAuto2:eticket.railway.gov.bd':{count:4,minCount:3,minRule:'full-v061'}}});
 assert.equal(h.$('minCount').value,'3');assert.equal(h.$('minCount').options.length,3);
 h.$('count').value='2';h.$('count').onchange();assert.equal(h.$('minCount').value,'2');
 h.$('count').value='4';h.$('count').onchange();h.$('minCount').value='4';h.$('minCount').onchange();
 assert.equal(h.storage['rarRailAuto2:eticket.railway.gov.bd'].minCount,4);
 assert.match(h.$('preflight').textContent,/কমানো হবে না/);
});
test('real panel and worker execute 3-to-2 fallback in one coach and Continue once',async()=>{
 const h=await harness({maps:{GA:['booked'],GHA:['available','available'],UMA:['available','available']},storage:{'rarRailAuto2:eticket.railway.gov.bd':{count:3,minCount:2,minRule:'full-v061'}}});
 h.choose();await h.$('run').onclick();
 for(let i=0;i<10&&!h.calls.includes('continue');i++)await h.advance(200);
 await h.settle();assert.deepEqual(h.errors,[]);assert.deepEqual(h.calls.filter(x=>x.startsWith('seat:')),['seat:UMA-1','seat:UMA-2']);
 assert.equal(h.calls.filter(x=>x==='continue').length,1);assert.equal(h.session['railTimingTab:1'].status,'handoff');
 const marks=h.session['railTimingTab:1'].segments.flatMap(s=>s.marks||[]);
 const plan=marks.find(m=>m.name==='plan_ready');assert.ok(plan);
 assert.equal(h.$('run').disabled,true);
});
test('preview uses the minimum in the open coach without selecting or Continue',async()=>{
 const h=await harness({maps:{GA:['available','available']},storage:{'rarRailAuto2:eticket.railway.gov.bd':{count:3,minCount:2,minRule:'full-v061'}}});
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
test('help shows the shortcuts Chrome really assigned and says when one is missing',async()=>{
 const plain=await harness();assert.match(plain.$('keysNote').textContent,/Alt\+Shift\+H = panel/); // no chrome.commands: the default text stays
 const h=await harness({commands:[{name:'run-now',shortcut:'Alt+Shift+R'},{name:'stop-run',shortcut:'Ctrl+Shift+9'},{name:'toggle-panel',shortcut:''}]});await h.settle();
 const t=h.$('keysNote').textContent;assert.match(t,/Alt\+Shift\+R = Run/);assert.match(t,/Ctrl\+Shift\+9 = Stop/);assert.match(t,/\(বসানো নেই\) = panel/);assert.match(t,/নিজে দিন/);
 assert.equal(h.$('run').title,'Shortcut: Alt+Shift+R');
});
test('Arm checklist sees the official site header account menu as a login (v0.7.0 live finding)',async()=>{
 const h=await harness();h.choose();h.$('armBox').open=true;h.$('read').onclick();await h.settle();
 assert.match(h.$('checklist').textContent,/Login নিশ্চিত করা যায়নি/);
 const li=h.document.createElement('li');li.className='user-dropdown-railway';li.textContent='Account Holder';h.document.body.prepend(li);
 h.$('read').onclick();await h.settle();
 assert.match(h.$('checklist').textContent,/Login দেখা যাচ্ছে/);
});

// --- v0.6.1: no-ticket refresh, hidden-tab pause/resume, stale blocker status, opt-in disclaimer ---
const noTickets={open:false,classBoxes:{SNIGDHA:{total:0},S_CHAIR:{total:0}}};
const hide=(h,state='hidden')=>{h.document.visibilityState=state;h.document.dispatchEvent(new h.window.Event('visibilitychange'));};
test('v0.6.1: a class with no online ticket is searched again after the retry wait, without any page click',async()=>{
 const h=await harness({...noTickets,storage:{[KEY]:{retryEvery:3}}});
 h.choose();await h.$('run').onclick();await h.settle();
 assert.match(h.$('status').textContent,/online টিকিট নেই/);assert.equal(h.$('phase').textContent,'আবার চেষ্টা');
 await h.advance(3000);
 assert.equal(h.messages.filter(m=>m.type==='navigate').length,1,h.$('status').textContent);
 assert.equal(h.messages.filter(m=>m.type==='assigned').length,1);assert.deepEqual(h.calls,[]);
});
test('v0.6.1: hiding the tab during the retry wait pauses (lock released) and showing it resumes with a fresh search',async()=>{
 const h=await harness({...noTickets,storage:{[KEY]:{retryEvery:5}}});
 h.choose();await h.$('run').onclick();await h.settle();
 hide(h);await h.settle();
 assert.equal(h.$('phase').textContent,'বিরতি');assert.match(h.$('status').textContent,/বিরতিতে/);
 assert.equal(h.$('status').classList.contains('error'),false);assert.equal(h.session.railRunLock,undefined);
 assert.equal(h.$('stop').disabled,false);
 await h.advance(20000);assert.equal(h.messages.filter(m=>m.type==='navigate').length,0);
 hide(h,'visible');await h.settle();await h.advance(300);
 const nav=h.messages.filter(m=>m.type==='navigate');assert.equal(nav.length,1,h.$('status').textContent);
 assert.equal(nav[0].plan.retry.attempt,2);assert.ok(h.session.railRunLock?.navigation);assert.deepEqual(h.calls,[]);
});
test('v0.6.1: an attempt that starts while the tab is hidden pauses instead of stopping; Stop ends the pause',async()=>{
 const h=await harness({...noTickets});
 h.choose();h.document.visibilityState='hidden';await h.$('run').onclick();await h.settle();
 assert.equal(h.$('phase').textContent,'বিরতি');assert.equal(h.session.railRunLock,undefined);
 await h.$('stop').onclick();await h.settle();hide(h,'visible');await h.settle();await h.advance(5000);
 assert.equal(h.messages.filter(m=>m.type==='navigate').length,0);assert.match(h.$('status').textContent,/Stopped/);
});
test('v0.6.1: hiding the tab after a seat click still stops the run with the selected-seat warning',async()=>{
 let h;h=await harness({afterSeat:({id})=>{if(id==='GA-1')hide(h);}});
 h.choose();await h.$('run').onclick();await h.settle();await h.advance(1000);
 assert.equal(h.$('status').classList.contains('error'),true,h.$('status').textContent);assert.match(h.$('status').textContent,/selected থাকতে পারে: GA-1/);
 assert.ok(!h.calls.includes('continue'));assert.equal(h.messages.filter(m=>m.type==='navigate').length,0);
});
test('v0.6.1: without Auto Retry a hidden tab still stops the run',async()=>{
 const h=await harness({...noTickets,storage:{[KEY]:{autoRetry:false}}});
 h.choose();h.document.visibilityState='hidden';await h.$('run').onclick();await h.settle();
 assert.equal(h.$('status').classList.contains('error'),true);assert.match(h.$('status').textContent,/Tab আড়ালে/);
});
test('v0.6.1: a login message disappears once the site no longer shows a login form',async()=>{
 const h=await harness();h.document.body.insertAdjacentHTML('beforeend','<form id="login"><input type="password"></form>');
 h.mutate();await h.advance(300);assert.match(h.$('status').textContent,/login করুন/);assert.equal(h.$('phase').textContent,'আপনার ধাপ');
 h.document.getElementById('login').remove();h.mutate();await h.advance(300);
 assert.doesNotMatch(h.$('status').textContent,/login করুন/);assert.equal(h.$('phase').textContent,'প্রস্তুত');
});
const disclaimer='<app-disclaimer-modal><div class="disclaimer-bottom-sheet"><p>I acknowledge that I have fully read, understand and agree to the Terms and Conditions of eticket.railway.gov.bd website.</p><div class="disclaimer-bottom-sheet-action-btn"><button type="button" class="agree-btn">I AGREE</button></div></div></app-disclaimer-modal>';
test('v0.6.1: the site disclaimer is never accepted unless the user opts in; with the opt-in it is clicked once',async()=>{
 const h=await harness();h.document.body.insertAdjacentHTML('beforeend',disclaimer);
 const button=h.document.querySelector('.agree-btn');let agreed=0;button.addEventListener('click',()=>{agreed++;h.document.querySelector('app-disclaimer-modal').remove();});
 h.document.elementFromPoint=()=>button;
 h.mutate();await h.advance(300);
 assert.equal(agreed,0);assert.match(h.$('status').textContent,/I AGREE চাপুন/);
 assert.equal(h.$('run').disabled,true);assert.equal(h.$('autoAgree').disabled,false); // the opt-in stays reachable
 h.$('autoAgree').checked=true;h.$('autoAgree').onchange();await h.settle();
 assert.equal(agreed,1);assert.match(h.$('status').textContent,/I AGREE চাপা হয়েছে/);assert.equal(h.storage[KEY].autoAgree,true);
 assert.equal(h.$('agreeNote').hidden,false);
 h.mutate();await h.advance(300);assert.equal(agreed,1);assert.equal(h.$('run').disabled,false);
});
test('v0.6.1: the opt-in never clicks an "I agree" outside the site disclaimer',async()=>{
 const h=await harness({storage:{[KEY]:{autoAgree:true}}});h.document.body.insertAdjacentHTML('beforeend','<div role="dialog"><p>Terms</p><button id="other">I AGREE</button></div>');
 const button=h.document.getElementById('other');let clicked=0;button.addEventListener('click',()=>clicked++);h.document.elementFromPoint=()=>button;
 h.mutate();await h.advance(300);assert.equal(clicked,0);assert.match(h.$('status').textContent,/I AGREE চাপুন/);
});
test('v0.6.1: the disclaimer opt-in is one setting for both official hosts',async()=>{
 const a=await harness();a.$('autoAgree').checked=true;a.$('autoAgree').onchange();await a.settle();
 assert.equal(a.storage.rarRailAgree.on,true);
 const b=await harness({url:'https://train.shohoz.com/booking/train/search?fromcity=Dhaka&tocity=Santahar&doj=23-Sep-2026&class=SNIGDHA',storage:{rarRailAgree:{on:true}}});
 assert.equal(b.$('autoAgree').checked,true);assert.match(b.$('agreeNote').textContent,/train\.shohoz\.com/);
 const c=await harness({storage:{rarRailAgree:{on:false},[KEY]:{autoAgree:true}}});assert.equal(c.$('autoAgree').checked,false); // the latest shared choice wins
});
test('v0.6.1: after an extension reload the old copy retires quietly and asks for a tab refresh',async()=>{
 const h=await harness();h.choose();await h.settle();
 // What Chrome does to an orphaned content script: no runtime id, and every extension call throws.
 const chromeObj=h.chrome;delete chromeObj.runtime.id;chromeObj.runtime.sendMessage=()=>{throw new Error('Extension context invalidated.');};
 chromeObj.storage.local.set=()=>{throw new Error('Extension context invalidated.');};
 const before=h.messages.length;
 h.document.querySelector('main').insertAdjacentHTML('beforeend','<p>site update</p>');h.mutate();await h.advance(300);
 assert.match(h.$('status').textContent,/tab Refresh করুন/);assert.equal(h.$('run').disabled,true);assert.equal(h.$('phase').textContent,'আপনার ধাপ');
 await h.$('run').onclick();await h.advance(1000);hide(h);await h.settle();
 assert.equal(h.messages.length,before);assert.deepEqual(h.errors,[]);assert.deepEqual(h.calls,[]);
});
test('v0.6.1: the target is the full count in one coach by default; old saved minimums move to it once',async()=>{
 const fresh=await harness();assert.equal(fresh.$('count').value,'2');assert.equal(fresh.$('minCount').value,'2');
 const old=await harness({storage:{[KEY]:{count:4,minCount:2}}});await old.settle();
 assert.equal(old.$('minCount').value,'4');assert.equal(old.storage[KEY].minCount,4);assert.equal(old.storage[KEY].minRule,'full-v061');
 assert.match(old.$('retryNote').textContent,/4টি সিটই, সবগুলো একই বগিতে/);assert.match(old.$('preflight').textContent,/সব একই বগিতে কাছাকাছি সারিতে \(কমানো হবে না\)/);
 // A lower minimum chosen after the move stays, and the text says every seat is still in one coach.
 old.$('minCount').value='3';old.$('minCount').onchange();assert.equal(old.storage[KEY].minCount,3);
 assert.match(old.$('retryNote').textContent,/কখনো দুই বগিতে ভাগ হয় না/);
 const again=await harness({storage:{...old.storage}});assert.equal(again.$('minCount').value,'3');
 // Picking another seat count starts again at its full count.
 again.$('count').value='3';again.$('count').onchange();assert.equal(again.$('minCount').value,'3');
 again.$('count').value='2';again.$('count').onchange();again.$('count').value='4';again.$('count').onchange();assert.equal(again.$('minCount').value,'4');
});
test('v0.6.1: "সব সিট কাছাকাছি সারিতে" is on by default, travels in the plan and can be turned off',async()=>{
 const h=await harness({...noTickets});assert.equal(h.$('closeRows').checked,true);assert.match(h.$('retryNote').textContent,/কাছাকাছি সারিতে/);
 h.choose();await h.$('run').onclick();await h.settle();await h.advance(3000);
 const nav=h.messages.find(m=>m.type==='navigate');assert.equal(nav.plan.closeRows,true);
 await h.$('stop').onclick();await h.settle();
 h.$('closeRows').checked=false;h.$('closeRows').onchange();assert.equal(h.storage[KEY].closeRows,false);assert.doesNotMatch(h.$('retryNote').textContent,/কাছাকাছি/);
});

// --- v0.7.0 panel: backups and coach priority ---
test('v0.7.0: backup choices list every train · class on the page and a backup is booked in the same attempt',async()=>{
 const h=await harness({open:false,classBoxes:{SNIGDHA:{total:0},S_CHAIR:{total:9}}});h.choose();await h.settle();
 const values=[...h.$('backup1').options].map(o=>o.value);
 assert.deepEqual(values,['','771|S_CHAIR','705|SNIGDHA']);
 h.$('backup1').value='771|S_CHAIR';h.$('backup1').onchange();
 assert.deepEqual(JSON.parse(JSON.stringify(h.storage[KEY].backups)),[{trainId:'771',className:'S_CHAIR'}]);assert.match(h.$('preflight').textContent,/Backup: 771 · S_CHAIR/);
 assert.equal(h.$('backupCount').textContent,'· 1টি');
 await h.$('run').onclick();for(let i=0;i<10&&!h.calls.includes('continue');i++)await h.advance(200);
 assert.equal(h.calls[0],'book:S_CHAIR');assert.ok(h.calls.includes('continue'));
 assert.match(h.$('status').textContent,/২য় পছন্দ: RANGPUR EXPRESS \(771\) · S_CHAIR/);
});
test('v0.7.0: coach priority fields persist and travel in the plan',async()=>{
 const h=await harness({...noTickets});h.choose();
 h.$('coachFirst').value='GHA, UMA';h.$('coachFirst').onchange();h.$('coachSkip').value='TA';h.$('coachSkip').onchange();
 assert.equal(h.storage[KEY].coachFirst,'GHA, UMA');assert.equal(h.storage[KEY].coachSkip,'TA');assert.equal(h.$('coachPrefInfo').textContent,'· চালু');
 await h.$('run').onclick();await h.settle();await h.advance(3000);
 const nav=h.messages.find(m=>m.type==='navigate');assert.equal(nav.plan.coachFirst,'GHA, UMA');assert.equal(nav.plan.coachSkip,'TA');assert.equal(JSON.stringify(nav.plan.backups),'[]');
});
test('v0.7.0: every finished run and every Auto Retry attempt shows where its time went',async()=>{
 const ok=await harness();ok.choose();await ok.$('run').onclick();await ok.settle();
 assert.match(ok.$('status').textContent,/\nসময়: .*ট্রেন ও class [\d.]+s · Seat map [\d.]+s · বগি যাচাই [\d.]+s · সিট select [\d.]+s · Continue [\d.]+s · মোট [\d.]+s/);
 const miss=await harness({...noTickets});miss.choose();await miss.$('run').onclick();await miss.settle();
 assert.match(miss.$('status').textContent,/এই চেষ্টার সময়: .*মোট [\d.]+s/);
});
test('v0.7.0: page load is in the time split only when the run itself opened the page',async()=>{
 const url='https://eticket.railway.gov.bd/booking/train/search?fromcity=Dhaka&tocity=Santahar&doj=23-Sep-2026&class=SNIGDHA';
 const identity=JSON.stringify(['https://eticket.railway.gov.bd','/booking/train/search','Dhaka','Santahar','23-Sep-2026','SNIGDHA']);
 const plan={trip:{from:'Dhaka',to:'Santahar',date:'2026-09-23',className:'SNIGDHA'},trainId:'771',className:'SNIGDHA',count:2,minCount:2,mode:'family',coach:'auto',advance:true};
 const until=Date.parse('2026-09-13T02:30:00Z');
 const resumed=await harness({url,session:{railRunLock:{tabId:1,token:'resume',until,navigation:{identity,plan,expires:until}}}});
 for(let i=0;i<6;i++)await resumed.settle();
 assert.match(resumed.$('status').textContent,/\nসময়: পেজ লোড [\d.]+s · /,resumed.$('status').textContent);
 const own=await harness();own.choose();await own.$('run').onclick();await own.settle();
 assert.doesNotMatch(own.$('status').textContent,/পেজ লোড/);
});
test('v0.7.1 live: a control under the site\'s fixed header is centred and clicked; a real overlay still stops',async()=>{
 // Live 13 Oct 2026: Book Now sat under header.new-header (position fixed, z-index 999) after a scroll-restored reload.
 const h=await harness({viewport:{w:1280,h:800}});h.choose();await h.$('run').onclick();await h.settle();
 assert.deepEqual(h.errors,[]);assert.deepEqual(h.calls,['seat:GA-1','seat:GA-2','continue']);
 const blocked=await harness({viewport:{w:1280,h:800}});blocked.choose();
 const overlay=blocked.document.createElement('div');overlay.className='cdk-overlay-backdrop';blocked.document.body.append(overlay);
 blocked.document.elementFromPoint=()=>overlay; // a modal covers the middle of the page too
 await blocked.$('run').onclick();for(let i=0;i<20;i++)await blocked.advance(100); // it waits up to 1.5 s, never clicks through
 assert.match(blocked.$('status').textContent,/অন্য site element দিয়ে ঢাকা বা inactive \(উপরে: div\.cdk-overlay-backdrop\)/);assert.deepEqual(blocked.calls,[]);
});
test('v0.7.0: shortcuts run, stop and toggle exactly like the panel buttons',async()=>{
 const h=await harness({...noTickets});h.choose();
 h.command('toggle-panel');assert.equal(h.$('wrap').classList.contains('collapsed'),true);h.command('toggle-panel');assert.equal(h.$('wrap').classList.contains('collapsed'),false);
 h.command('run-now');await h.settle();assert.equal(h.$('phase').textContent,'আবার চেষ্টা');
 h.command('run-now');await h.settle();assert.equal(h.messages.filter(m=>m.type==='acquire').length,1); // no second run
 h.command('stop-run');await h.settle();await h.advance(5000);
 assert.match(h.$('status').textContent,/Stopped \(keyboard shortcut\)/);assert.equal(h.messages.filter(m=>m.type==='navigate').length,0);
});
test('v0.7.0: Arm fires on the site clock (Date header) and only Arm reads it',async()=>{
 // The site's clock is 5 s ahead of this PC; release 08:00:00 Bangladesh time is 60 s away on the PC clock.
 const h=await harness({...noTickets,serverSkew:5000});h.choose();
 await h.$('run').onclick();await h.settle();await h.$('stop').onclick();await h.settle();assert.equal(h.fetchCalls.length,0); // a normal Run never reads it
 h.$('armBox').open=true;h.$('armBox').dispatchEvent(new h.window.Event('toggle'));for(let i=0;i<8;i++)await h.advance(200);
 assert.equal(h.fetchCalls.length,6);assert.ok(h.fetchCalls.every(c=>c.method==='HEAD'&&c.url==='https://eticket.railway.gov.bd/'&&c.credentials==='omit'));
 assert.match(h.$('checklist').textContent,/সাইটের ঘড়ি: PC 5\.\ds পিছিয়ে/);
 await h.$('arm').onclick();await h.settle();
 const steps=async n=>{for(let i=0;i<n;i++)await h.advance(500);}; // the 8 s heartbeat keeps the lock while armed
 await steps(104);assert.equal(h.messages.filter(m=>m.type==='navigate').length,0,h.$('status').textContent);
 await steps(6);assert.equal(h.messages.filter(m=>m.type==='navigate').length,1,'fired about 5 s before the PC clock says 08:00:00: '+h.$('status').textContent);
});
test('v0.7.0: if the site clock cannot be read, Arm uses the PC clock and says so',async()=>{
 const h=await harness();h.choose();h.$('armBox').open=true;h.$('armBox').dispatchEvent(new h.window.Event('toggle'));await h.settle();
 assert.match(h.$('checklist').textContent,/সাইটের ঘড়ি এখনো মাপা হয়নি|PC-র ঘড়ি ব্যবহার হবে/);
 await h.$('arm').onclick();for(let i=0;i<118;i++)await h.advance(500);assert.equal(h.messages.filter(m=>m.type==='navigate').length,0);
 for(let i=0;i<4;i++)await h.advance(500);assert.equal(h.messages.filter(m=>m.type==='navigate').length,1,h.$('status').textContent);
});
