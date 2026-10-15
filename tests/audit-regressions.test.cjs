'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const E=require('../extension/engine'),{fixture,URL_DEFAULT}=require('./fixture.cjs'),{harness}=require('./harness.cjs');
const KEY='rarRailAuto2:eticket.railway.gov.bd';
const run=f=>E.create(f.adapter,f.driver).run({...f.plan,mode:'family'});
const coverContinue=h=>{let target=null,covered=true;h.window.HTMLElement.prototype.scrollIntoView=function(){target=this;};
  h.document.elementFromPoint=()=>target?.id==='continue'&&covered?null:target;return()=>{covered=false;};};

for(const change of ['journey','selection','pair','blocker','class'])test(`actual Continue dispatch rejects ${change} changed during its coverage wait`,async()=>{
 const h=await harness();h.choose();const uncover=coverContinue(h);await h.$('run').onclick();await h.settle();
 assert.deepEqual(h.calls,['seat:GA-1','seat:GA-2']);
 if(change==='journey')h.location.searchParams.set('tocity','Chattogram');
 if(change==='selection')h.document.querySelector('#summary tbody').innerHTML='<tr><td>SNIGDHA</td><td>GA-4</td><td>790</td></tr><tr><td>SNIGDHA</td><td>GA-5</td><td>790</td></tr>';
 if(change==='pair')h.document.querySelector('[data-seat="GA-2"]').dataset.x='999';
 if(change==='blocker')h.document.body.insertAdjacentHTML('beforeend','<input type="password">');
 if(change==='class'){const sections=h.document.querySelectorAll('.fare');sections[0].classList.remove('active');sections[1].classList.add('active');}
 uncover();await h.advance(100);assert.ok(!h.calls.includes('continue'));assert.equal(h.$('status').classList.contains('error'),true);
});
test('actual click wait still completes when the authorized selection stays unchanged',async()=>{
 const h=await harness();h.choose();const uncover=coverContinue(h);await h.$('run').onclick();await h.settle();uncover();await h.advance(100);
 assert.deepEqual(h.calls,['seat:GA-1','seat:GA-2','continue']);assert.equal(h.session['railTimingTab:1'].status,'handoff');
});
test('Stop during covered Continue prevents dispatch and frees the lock',async()=>{
 const h=await harness();h.choose();const uncover=coverContinue(h);await h.$('run').onclick();await h.settle();await h.$('stop').onclick();uncover();await h.advance(100);
 assert.ok(!h.calls.includes('continue'));assert.equal(h.session.railRunLock,undefined);
});
for(const change of ['state','geometry'])test(`old coach ${change} changes do not prove a new map generation`,async()=>{
 const f=fixture({staleCoach:true,maps:{GA:Array(5).fill('available'),HA:Array(5).fill('booked')}}),select=f.driver.select;
 f.driver.select=async(e,v)=>{await select(e,v);const s=f.document.querySelector('[data-seat="GA-5"]');
   if(change==='state'){s.className='seat booked';s.dataset.bg='rgb(252, 192, 12)';}else s.dataset.y='100';};
 await assert.rejects(E.create(f.adapter,f.driver).run({...f.plan,mode:'family',coach:'HA'}),/New coach map/);
 assert.deepEqual(f.calls,['coach:HA']);
});
test('genuine replaced coach nodes remain usable even with another seat-label prefix',async()=>{
 const f=fixture({prefixes:{XTR2:'CHA'},maps:{GA:['booked'],XTR2:['available','available']}});
 const r=await E.create(f.adapter,f.driver).run({...f.plan,mode:'family',includeExtra:true});assert.equal(r.coach,'XTR2');assert.deepEqual(r.seats,['CHA-1','CHA-2']);
});
test('full-group closeRows is checked after asynchronous handoff preparation',async()=>{
 const f=fixture({maps:{GA:Array(15).fill('available')}});
 await assert.rejects(E.create(f.adapter,{...f.driver,prepareContinue:async x=>{f.document.querySelector('[data-seat="'+x.seats[2]+'"]').dataset.y='900';}})
   .run({...f.plan,count:3,minCount:3,mode:'family',closeRows:true}),/group layout/);
 assert.ok(!f.calls.includes('continue'));
});
test('matching fresh open map takes precedence over a stale card count',async()=>{
 const f=fixture({classBoxes:{SNIGDHA:{total:1}},maps:{GA:Array(5).fill('available')}});const r=await run(f);
 assert.equal(r.seats.length,2);assert.deepEqual(f.calls,['seat:GA-4','seat:GA-5','continue']); // v0.9.1: the whole two-seat block first
});
test('Stop before startup storage completes invalidates the pending run',async()=>{
 const h=await harness();h.choose();const send=h.chrome.runtime.sendMessage;let release;
 h.chrome.runtime.sendMessage=m=>m.type==='run_status_clear'?new Promise(r=>release=r):send(m);
 const pending=h.$('run').onclick();await h.settle();h.command('stop-run');await h.settle();release({ok:true});await pending;await h.settle();
 assert.deepEqual(h.calls,[]);assert.equal(h.messages.filter(m=>m.type==='acquire').length,0);
});
test('double Run while initial storage is pending acquires exactly one run',async()=>{
 const h=await harness();h.choose();const send=h.chrome.runtime.sendMessage;let release,clears=0;
 h.chrome.runtime.sendMessage=m=>m.type==='run_status_clear'?(clears++,new Promise(r=>release=r)):send(m);
 const a=h.$('run').onclick(),b=h.$('run').onclick();await h.settle();assert.equal(clears,1);release({ok:true});await Promise.all([a,b]);await h.settle();
 assert.equal(h.messages.filter(m=>m.type==='acquire').length,1);assert.equal(h.calls.filter(x=>x==='continue').length,1);
});
test('Stop before navigation status-save completes prevents Search assignment',async()=>{
 const h=await harness();h.choose();h.$('date').value='2026-09-24';h.$('date').onchange();const send=h.chrome.runtime.sendMessage;let release;
 h.chrome.runtime.sendMessage=m=>m.type==='run_status_save'&&m.status.phase==='train_search'?new Promise(r=>release=r):send(m);
 await h.$('run').onclick();await h.settle();await h.$('stop').onclick();release({ok:true});await h.settle();
 assert.ok(!h.messages.some(m=>['assigned','reload'].includes(m.type)));assert.equal(h.session.railRunLock,undefined);
});
test('failed background handoff preparation prevents automatic Continue',async()=>{
 const h=await harness();h.choose();const send=h.chrome.runtime.sendMessage;h.chrome.runtime.sendMessage=m=>m.type==='timing_prepare'?Promise.resolve({ok:false}):send(m);
 await h.$('run').onclick();await h.settle();assert.deepEqual(h.calls,['seat:GA-1','seat:GA-2']);assert.match(h.$('status').textContent,/handoff প্রস্তুত করা যায়নি/);
 assert.equal(h.session['railTimingTab:1'].status,'cancelled');
});
test('expired navigation resume never dispatches a seat or Search',async()=>{
 const now=Date.parse('2026-09-13T01:59:00Z'),u=new URL(URL_DEFAULT),plan={...fixture().plan,mode:'family',minCount:2,retry:{attempt:9,every:3000,startedAt:now-1801000,limit:1800000}};
 const navigation={identity:JSON.stringify([u.origin,u.pathname,...['fromcity','tocity','doj','class'].map(k=>u.searchParams.get(k))]),expires:now+90000,plan};
 const h=await harness({session:{railRunLock:{tabId:1,token:'expired',until:now+95000,navigation}}});await h.settle();
 assert.deepEqual(h.calls,[]);assert.ok(!h.messages.some(m=>['assigned','reload'].includes(m.type)));assert.match(h.$('status').textContent,/সময়সীমা/);
});
test('a no-ticket retry attempt is persisted before the next Search',async()=>{
 const h=await harness({open:false,classBoxes:{SNIGDHA:{total:0}},storage:{[KEY]:{autoRetry:true}}});h.choose();await h.$('run').onclick();await h.settle();
 const rec=h.session['railTimingTab:1'];assert.ok(rec.segments[0].marks.some(m=>m.name==='attempt_ended'&&m.meta.outcome==='retry'));
 await h.advance(3000);assert.ok(h.messages.some(m=>m.type==='reload'));assert.ok(h.session['railTimingTab:1'].segments.length);
});
test('checkout warns on readable class or train mismatch despite identical seat IDs',async()=>{
 const expected={seats:['GA-1','GA-2'],coach:'GA',className:'SNIGDHA',trainId:'771',targetCount:2,requestedCount:2};
 const h=await harness({url:'https://eticket.railway.gov.bd/booking/train/trip-info',session:{'railTimingTab:1':{origin:'https://eticket.railway.gov.bd',status:'handoff',expected,segments:[]}},checkoutHtml:'<h2>EKOTA EXPRESS (705)</h2><p>Coach: GA</p><p>Class: S_CHAIR</p><strong>GA-1</strong><strong>GA-2</strong>'});
 await h.settle();assert.match(h.$('checkoutTitle').textContent,/মিলছে না/);
});
test('blocked first seat cannot be clicked after the occlusion wait',async()=>{
 const h=await harness();h.choose();let target=null,covered=true;
 h.window.HTMLElement.prototype.scrollIntoView=function(){target=this;};h.document.elementFromPoint=()=>target?.dataset.seat==='GA-1'&&covered?null:target;
 await h.$('run').onclick();await h.settle();const seat=h.document.querySelector('[data-seat="GA-1"]');seat.className='seat booked';seat.dataset.bg='rgb(252, 192, 12)';covered=false;await h.advance(100);
 assert.deepEqual(h.calls,[]);assert.ok(!h.messages.some(m=>['assigned','reload'].includes(m.type)));
});
test('failed preparation while Continue remains disabled stops without an unhandled rejection',async()=>{
 const h=await harness({afterSeat:({document})=>{document.querySelector('#continue').disabled=true;}});h.choose();const send=h.chrome.runtime.sendMessage;
 h.chrome.runtime.sendMessage=m=>m.type==='timing_prepare'?Promise.resolve({ok:false}):send(m);await h.$('run').onclick();await h.settle();await h.advance(100);
 assert.ok(!h.calls.includes('continue'));assert.match(h.$('status').textContent,/handoff প্রস্তুত/);assert.deepEqual(h.errors,[]);
});
test('clock fetches that never resolve time out and restore the explicit PC-clock fallback',async()=>{
 let calls=0;const h=await harness({fetch:()=>{calls++;return new Promise(()=>{});}});h.choose();h.$('armBox').open=true;h.$('armBox').dispatchEvent(new h.window.Event('toggle'));
 for(let i=0;i<18;i++)await h.advance(2000);
 assert.equal(calls,6);assert.match(h.$('checklist').textContent,/PC-র ঘড়ি ব্যবহার হবে/);assert.doesNotMatch(h.$('checklist').textContent,/মাপা হচ্ছে/);
});
test('readable checkout journey mismatch is flagged and expected route stays visible',async()=>{
 const expected={seats:['GA-1','GA-2'],coach:'GA',className:'SNIGDHA',trainId:'771',targetCount:2,requestedCount:2,trip:{from:'Dhaka',to:'Santahar',date:'2026-10-23',className:'SNIGDHA'}};
 const h=await harness({url:'https://eticket.railway.gov.bd/booking/train/trip-info',session:{'railTimingTab:1':{origin:'https://eticket.railway.gov.bd',status:'handoff',expected,segments:[]}},checkoutHtml:'<h2>RANGPUR EXPRESS (771)</h2><p>Coach: GA</p><p>Class: SNIGDHA</p><p>From: Dhaka</p><p>To: Chattogram</p><p>Journey Date: 23-Oct-2026</p><strong>GA-1</strong><strong>GA-2</strong>'});
 await h.settle();assert.match(h.$('checkoutTitle').textContent,/মিলছে না/);assert.match(h.$('checkoutSeats').textContent,/Dhaka → Santahar/);
});
test('saved disclaimer opt-in never clicks its button in a hidden tab; Reset revokes it',async()=>{
 const h=await harness({storage:{rarRailAgree:{on:true}}});h.document.visibilityState='hidden';h.document.body.insertAdjacentHTML('beforeend','<app-disclaimer-modal><button>I AGREE</button></app-disclaimer-modal>');
 const b=h.document.querySelector('app-disclaimer-modal button');let clicks=0;b.addEventListener('click',()=>clicks++);h.document.elementFromPoint=()=>b;h.mutate();await h.advance(300);assert.equal(clicks,0);
 await h.$('reset').onclick();assert.equal(h.storage.rarRailAgree.on,false);
});
