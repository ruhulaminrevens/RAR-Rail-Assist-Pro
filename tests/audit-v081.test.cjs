'use strict';
// Pro v0.8.2: regressions from "RAR Rail Assist Pro v0.8.1 — Final Release Readiness Audit" (14 Oct 2026), F01–F03.
// Each reproduces an audit probe (P01–P03, P07–P09) or an acceptance case; the probes failed on v0.8.1 (commit e6878fe).
const {test}=require('node:test'),assert=require('node:assert/strict');
const E=require('../extension/engine.js'),{fixture}=require('./fixture.cjs'),{harness}=require('./harness.cjs');
const KEY='rarRailAuto2:eticket.railway.gov.bd';
const run=(f,extra={})=>E.create(f.adapter,f.driver).run({...f.plan,mode:'family',...extra});
const settleRun=p=>p.then(()=>null,e=>e);
const reloaded=h=>h.messages.some(m=>['assigned','reload'].includes(m.type));
// The seat click is sent (guard + dispatch hook run) but the site never answers it.
const silentSeats=(f,after)=>{const click=f.driver.click;f.driver.click=async(e,guard,before)=>{
  if(e.dataset?.seat){guard?.();before?.();f.calls.push('sent:'+e.dataset.seat);after?.(e);return;}return click(e,guard,before);};};

// ---- F01: a sent seat click that was never confirmed is never retried ----
test('F01/P01: map unreadable after the first seat is sent: user step, not a retry',async()=>{
 const f=fixture(),read=f.adapter.seats;let sent=false;f.adapter.seats=id=>{if(sent)throw new Error('Map unavailable after dispatch');return read(id);};
 silentSeats(f,()=>{sent=true;});
 const e=await settleRun(run(f));
 assert.equal(e.code,'ack_unknown');assert.equal(e.retryable,false);assert.equal(e.afterClick,true);assert.match(e.message,/map-এ পড়া যায়নি/);
 assert.deepEqual(f.calls,['sent:GA-1']);
});
test('F01: Seat Details table missing after the click is reported as unknown, never as "nothing selected"',async()=>{
 const f=fixture();silentSeats(f,()=>f.document.querySelector('#summary').remove());
 const e=await settleRun(run(f));
 assert.equal(e.code,'ack_unknown');assert.equal(e.retryable,false);assert.match(e.message,/Seat Details পড়া যায়নি/);
});
test('F01: the clicked seat disappears from the map: user step, not a retry',async()=>{
 const f=fixture();silentSeats(f,e=>e.remove());
 const e=await settleRun(run(f));
 assert.equal(e.code,'ack_unknown');assert.equal(e.retryable,false);assert.match(e.message,/GA-1 map-এ পড়া যায়নি/);
});
test('F01/P07: full panel with Auto Retry ON: an unconfirmed first seat never reloads, even after a late confirmation',async()=>{
 const f=fixture({conflict:'GA-1'});
 const h=await harness({fixture:f,storage:{[KEY]:{autoRetry:true}}});h.choose();
 await h.$('run').onclick();for(let i=0;i<50;i++)await h.advance(500);
 assert.deepEqual(h.calls,['seat:GA-1']);assert.equal(reloaded(h),false);
 assert.equal(h.$('phase').textContent,'আপনার ধাপ');assert.match(h.$('status').textContent,/Seat GA-1: click পাঠানো হয়েছে/);
 // The site confirms it late: the panel still does nothing on its own.
 const seat=h.document.querySelector('[data-seat="GA-1"]');seat.className='seat selected';seat.dataset.bg='rgb(31, 40, 74)';
 for(let i=0;i<10;i++)await h.advance(1000);
 assert.equal(reloaded(h),false);assert.deepEqual(h.calls,['seat:GA-1']);
});
test('F01: before any seat is sent, a missing group is still retried with a fresh Search',async()=>{
 const h=await harness({open:false,classBoxes:{SNIGDHA:{total:1}},storage:{[KEY]:{autoRetry:true}}});h.choose();
 await h.$('run').onclick();await h.settle();await h.advance(3000);
 assert.equal(reloaded(h),true);assert.deepEqual(h.calls,[]);
});

// ---- F02: Book Now redrawn by the site, through the real panel driver ----
const redrawingBookNow=(f,times)=>{let n=0;const info=f.adapter.classInfo;
  f.adapter.classInfo=(...a)=>{const c=info(...a);
    if(c?.button&&n<times){const old=c.button;queueMicrotask(()=>{if(!old.isConnected)return;n++;const fresh=old.cloneNode(true);
      fresh.addEventListener('click',()=>{f.calls.push('book:SNIGDHA');for(const s of f.document.querySelectorAll('.fare'))s.classList.toggle('active',s===fresh.parentElement);f.document.querySelector('#seatMap').removeAttribute('hidden');});
      old.replaceWith(fresh);});}
    return c;};
  return ()=>n;};
test('F02/P02: Book Now replaced before the panel driver runs is found again and the run completes',async()=>{
 const f=fixture({open:false}),count=redrawingBookNow(f,2);
 const h=await harness({fixture:f,storage:{[KEY]:{autoRetry:true}}});h.choose();
 await h.$('run').onclick();for(let i=0;i<20;i++)await h.advance(200);
 assert.ok(count()>=2);assert.ok(h.calls.includes('book:SNIGDHA'));assert.ok(h.calls.includes('continue'),h.$('status').textContent);
});
test('F02: a Book Now that never stops changing is a no-click retry with Auto Retry ON, not a terminal stop',async()=>{
 const f=fixture({open:false});redrawingBookNow(f,1e9);
 const h=await harness({fixture:f,storage:{[KEY]:{autoRetry:true}}});h.choose();
 await h.$('run').onclick();for(let i=0;i<40;i++)await h.advance(200);
 assert.ok(!h.calls.some(c=>/^(seat|book):/.test(c)));assert.equal(reloaded(h),true,h.$('status').textContent);
});
test('F02: a control redrawn while the driver waits for it to be uncovered is found again; a covered one is never clicked',async()=>{
 const f=fixture({open:false});
 const h=await harness({fixture:f,storage:{[KEY]:{autoRetry:false}}});h.choose();
 // The original Book Now is covered (a card still opening); the site then redraws it, uncovered.
 const original=h.document.querySelector('#train771 .book-now-btn');let target=null;
 h.window.HTMLElement.prototype.scrollIntoView=function(){target=this;};
 h.document.elementFromPoint=()=>target===original?h.document.body:target;
 await h.$('run').onclick();await h.advance(200);
 assert.ok(!h.calls.includes('book:SNIGDHA'),'the covered control is not clicked');
 const fresh=original.cloneNode(true);
 fresh.addEventListener('click',()=>{h.calls.push('book:SNIGDHA');for(const s of h.document.querySelectorAll('.fare'))s.classList.toggle('active',s===fresh.parentElement);h.document.querySelector('#seatMap').removeAttribute('hidden');});
 original.replaceWith(fresh);
 for(let i=0;i<30;i++)await h.advance(200);
 assert.ok(h.calls.includes('book:SNIGDHA'),h.$('status').textContent);assert.ok(h.calls.includes('continue'),h.$('status').textContent);
});

// ---- F03: layout must hold still; availability may change ----
const churn=(f,mutate)=>{let switched=false,switchAt=null,firstSeatAt=null;const select=f.driver.select,click=f.driver.click,sleep=f.driver.sleep;
  f.driver.select=async(...a)=>{await select(...a);switched=true;switchAt=f.driver.now();};
  f.driver.click=async(e,g,b)=>{if(e.dataset?.seat&&firstSeatAt===null)firstSeatAt=f.driver.now();return click(e,g,b);};
  let tick=0;f.driver.sleep=async ms=>{await sleep(ms);if(switched)mutate(f.document,++tick);};
  return ()=>({switchAt,firstSeatAt});};
test('F03/P09: availability changing on unrelated seats does not hold the map back',async()=>{
 const f=fixture(),times=churn(f,(d,t)=>{const s=d.querySelector('[data-seat="HA-5"]');if(!s)return;
   if(t%2){s.className='seat booked';s.dataset.bg='rgb(252, 192, 12)';}else{s.className='seat';s.dataset.bg='rgb(9, 142, 75)';}});
 const r=await run(f,{coach:'HA'});const {switchAt,firstSeatAt}=times();
 assert.equal(r.seats.length,2);assert.ok(!r.seats.includes('HA-5'));
 assert.ok(firstSeatAt-switchAt<600,`waited ${firstSeatAt-switchAt} ms on availability churn (v0.8.1: about 1,500 ms)`);
});
test('F03/P03: a map whose seats keep moving is never clicked; the attempt is a no-click retry',async()=>{
 const f=fixture();churn(f,(d,t)=>{const s=d.querySelector('[data-seat="HA-3"]');if(s)s.dataset.y=String(t%2?6:0);});
 const e=await settleRun(run(f,{coach:'HA'}));
 assert.equal(e.code,'not_ready');assert.equal(e.retryable,true);assert.ok(!e.afterClick);
 assert.ok(!f.calls.some(c=>c.startsWith('seat:')));assert.match(e.message,/স্থির হয়নি/);
});
test('F03/P08: seat size changes alone count as layout changes',async()=>{
 const f=fixture();churn(f,(d,t)=>{const s=d.querySelector('[data-seat="HA-3"]');if(s)s.dataset.w=String(t%2?70:35);});
 const e=await settleRun(run(f,{coach:'HA'}));
 assert.equal(e.code,'not_ready');assert.ok(!f.calls.some(c=>c.startsWith('seat:')));
 const d=fixture(),before=d.adapter.seats('771');d.document.querySelector('[data-seat="GA-1"]').dataset.w='70';
 const after=d.adapter.seats('771');assert.notEqual(after.layout,before.layout);assert.equal(after.states,before.states);
});
test('F03: a seat lost at the last moment is still refused at dispatch',async()=>{
 const f=fixture(),click=f.driver.click;
 f.driver.click=async(e,guard,before)=>{if(e.dataset?.seat==='GA-1'){e.className='seat booked';e.dataset.bg='rgb(252, 192, 12)';}return click(e,guard,before);};
 const e=await settleRun(run(f));
 assert.equal(e.code,'seat_gone');assert.ok(!f.calls.some(c=>c.startsWith('seat:')));
});

// ---- F04: the decision that ended an attempt is kept, in the export and on the panel ----
const {slotFixture}=require('./slot-fixture.cjs');
test('F04/P04: a card with fewer tickets than the minimum is recorded with its counts before the next Search',async()=>{
 const h=await harness({open:false,classBoxes:{SNIGDHA:{total:1}},storage:{[KEY]:{autoRetry:true}}});h.choose();
 await h.$('run').onclick();await h.settle();
 const marks=h.session['railTimingTab:1'].segments[0].marks,rej=marks.find(m=>m.name==='class_rejected'),err=marks.find(m=>m.name==='run_error');
 assert.ok(rej,'class_rejected recorded');assert.equal(rej.meta.total,1);assert.equal(rej.meta.minimum,2);assert.equal(rej.meta.requested,2);
 assert.equal(rej.meta.reason,'fewer_than_minimum');assert.equal(rej.meta.stage,'card');assert.equal(rej.meta.book_now,true);
 assert.ok(err);assert.equal(err.meta.code,'no_group');assert.equal(err.meta.retryable,true);assert.equal(err.meta.seat_dispatched,false);assert.match(err.meta.message,/মাত্র 1টি/);
 assert.ok(marks.some(m=>m.name==='attempt_ended'&&m.meta.outcome==='retry'));
});
test('F04/P06: every train reason stays in the expanded panel during Auto Retry; the mini bar says what is being looked for',async()=>{
 const f=slotFixture({trains:[{id:'771',time:'02:00 AM',counts:{SNIGDHA:0}},{id:'705',time:'04:30 AM',counts:{SNIGDHA:1}}]}),h=await harness({fixture:f});
 h.document.querySelector('rar-rail-assist').shadowRoot.querySelector('[data-slot="00-06"]').onclick();
 await h.$('run').onclick();await h.settle();await h.advance(300);
 const status=h.$('status').textContent;
 assert.equal(h.$('phase').textContent,'আবার চেষ্টা');assert.match(status,/ট্রেন 771/);assert.match(status,/ট্রেন 705/);assert.match(status,/online টিকিট নেই/);assert.match(status,/মাত্র 1টি/);
 assert.match(h.$('miniText').textContent,/12am–6am · SNIGDHA · 2টি/);
});

// ---- F05: the panel refreshes even while the page never stops changing ----
test('F05/P10: a newly listed train reaches the panel while the page keeps changing every 100 ms',async()=>{
 const h=await harness();await h.settle();
 h.document.querySelector('main').insertAdjacentHTML('beforeend','<article><header><h2>TEST EXPRESS (777)</h2></header><section><span class="seat-class-name">SNIGDHA</span><button class="book-now-btn">BOOK NOW</button></section></article>');
 let seen=false;for(let i=0;i<10&&!seen;i++){h.mutate();await h.advance(100);seen=[...h.$('train').options].some(o=>o.value==='777');}
 assert.ok(seen,'777 appeared within 1 s of continuous changes (v0.8.1: only after a quiet period)');
});

// ---- F06: the kept history never exceeds its stated limit, handoff included ----
test('F06/P05: eight attempts plus the checkout handoff keep eight segments, the handoff newest, and count the dropped one',async()=>{
 const vm=require('node:vm'),fs=require('node:fs');const data={};let listener;
 const chrome={storage:{session:{get:async k=>({[k]:data[k]}),set:async o=>Object.assign(data,o),remove:async k=>{delete data[k];}}},runtime:{onMessage:{addListener:fn=>listener=fn}},action:{onClicked:{addListener(){}}},tabs:{onRemoved:{addListener(){}},sendMessage:async()=>{}}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../extension/background.js'),'utf8'),{chrome,URL,Date,Promise});
 const search='https://eticket.railway.gov.bd/booking/train/search?fromcity=Dhaka&tocity=Santahar&doj=23-Sep-2026&class=SNIGDHA',tripInfo='https://eticket.railway.gov.bd/booking/train/trip-info';
 const req=(type,token,url,extra={})=>new Promise(r=>listener({type,token,...extra},{url,tab:{id:1},documentId:'doc1'},r));
 await req('acquire','a',search);
 for(let i=1;i<=7;i++)await req('timing_save','a',search,{snapshot:{segment:{id:'s'+i},revision:1}});
 await req('timing_prepare','a',search,{snapshot:{segment:{id:'s8'},revision:1}});
 await req('timing_dispatch','a',search,{wall:1000});
 assert.equal((await req('timing_claim',undefined,tripInfo,{wall:1600})).claimed,true);
 const rec=data['railTimingTab:1'];
 assert.equal(rec.segments.length,8);assert.equal(rec.truncated,1);assert.equal(rec.segments.at(-1).segment.id,'handoff');assert.equal(rec.segments[0].segment.id,'s2');
 const exp=await req('timing_export','a',search);assert.equal(exp.limit,8);assert.equal(exp.truncated,1);
});
