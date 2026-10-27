const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../extension/core.js'),E=require('../extension/engine.js'),{fixture}=require('./fixture.cjs'),{slotFixture}=require('./slot-fixture.cjs'),{harness}=require('./harness.cjs');
const KEY='rarRailAuto2:eticket.railway.gov.bd';
const solo=f=>E.create(f.adapter,f.driver).run({...f.plan,count:1,minCount:1,mode:'solo'});
test('one-seat selection needs no adjacent pair and prefers ordinary rows',()=>{
 const f=fixture({maps:{GA:Array(25).fill('available')}}),input=f.adapter.seats('771').items;
 const g=C.chooseSeatRange(input,1,1,'solo');assert.equal(g.seats.length,1);assert.equal(g.seats[0].id,'GA-9');assert.deepEqual(g.pair,[]);assert.equal(g.preference.deprioritizedSeats,0);
 const isolated=input.map(s=>({...s,state:s.id==='GA-8'?'available':'blocked'}));assert.equal(C.chooseSeatRange(isolated,1,1,'solo').seats[0].id,'GA-8');
});
test('solo falls back to the only valid end seat and never uses blocked or unknown seats',()=>{
 const f=fixture({maps:{GA:Array(25).fill('booked')}}),items=f.adapter.seats('771').items;
 items[0].state='available';assert.equal(C.chooseSeatRange(items,1,1,'solo').seats[0].id,'GA-1');items[0].state='unknown';assert.throws(()=>C.chooseSeatRange(items,1,1,'solo'),/Only 0/);
});
test('solo count is exactly one; family still rejects reduction below two',()=>{
 assert.throws(()=>C.seatRange(2,1,'solo'),/exactly one/);assert.throws(()=>C.seatRange(2,1,'family'),/at least two/);
 const f=fixture();assert.throws(()=>C.chooseSeats(f.adapter.seats('771').items,2,'solo'),/exactly one/);
});
test('specific-train solo dispatches exactly one seat and Continue once',async()=>{
 const f=fixture({maps:{GA:Array(25).fill('available')}}),r=await solo(f);assert.equal(r.targetCount,1);assert.deepEqual(r.pair,[]);assert.deepEqual(f.calls,['seat:GA-9','continue']);
});
test('Auto slot solo compares trains and coaches without adding an unwanted second seat',async()=>{
 const f=slotFixture({trains:[{id:'771',time:'01:00 AM',maps:{GA:['available',...Array(24).fill('booked')]}},{id:'705',time:'02:00 AM',maps:{HA:Array(25).fill('available')}}]});
 const r=await solo(f);assert.equal(r.trainId,'705');assert.equal(r.seats.length,1);assert.equal(r.preference.deprioritizedSeats,0);assert.equal(f.calls.filter(c=>c.startsWith('seat:')).length,1);assert.equal(f.calls.at(-1),'continue:705');
});
test('solo honors blockers, existing selection and a conflict after its one click',async()=>{
 // v0.8.2 (audit F01): a sent click the site never confirmed is never retried, even with nothing selected afterwards.
 const f=fixture({conflict:'GA-4'});await assert.rejects(solo(f),e=>e.code==='ack_unknown'&&e.afterClick===true&&e.retryable===false&&/Booked\/In Progress/.test(e.message));assert.ok(!f.calls.includes('continue'));
 const g=fixture();g.selected.add('GA-3');g.render();await assert.rejects(solo(g),/selected/);assert.deepEqual(g.calls,[]);
 const b=fixture();b.document.body.insertAdjacentHTML('beforeend','<div role="dialog">OTP verification</div>');await assert.rejects(solo(b),e=>e.retryable===false);assert.deepEqual(b.calls,[]);
});
test('solo UI, minimum, persisted choice and transitions preserve family rules',async()=>{
 const h=await harness({maps:{GA:Array(25).fill('available')}});h.choose();assert.deepEqual([...h.$('count').options].map(o=>o.value),['1','2','3','4']);
 h.$('count').value='1';h.$('count').onchange();assert.equal(h.$('minCount').value,'1');assert.equal(h.$('minCount').options.length,1);assert.equal(h.$('strictRows'),null);assert.match(h.$('policyNote').textContent,/জোড়া-পাশের/);assert.equal(h.storage[KEY].mode,'solo');
 h.$('count').value='4';h.$('count').onchange();assert.equal(h.$('minCount').value,'4');assert.deepEqual([...h.$('minCount').options].map(o=>o.value),['2','3','4']);assert.equal(h.$('seatPolicy').disabled,false);
 h.$('count').value='1';h.$('count').onchange();await h.$('run').onclick();await h.settle();assert.deepEqual(h.calls,['seat:GA-9','continue'],h.$('status').textContent);assert.doesNotMatch(h.$('status').textContent,/পাশাপাশি জোড়া/);
 const restored=await harness({storage:{[KEY]:h.storage[KEY]}});assert.equal(restored.$('count').value,'1');assert.equal(restored.$('minCount').value,'1');
});
test('solo retry resumes after refresh with exactly one seat and retains its selected slot',async()=>{
 const f=slotFixture({trains:[{id:'771',counts:{SNIGDHA:0}}]}),h=await harness({fixture:f,storage:{[KEY]:{count:1,timeSlot:'00-06'}}});
 await h.$('run').onclick();await h.settle();await h.advance(3000);const nav=h.messages.find(m=>m.type==='navigate');assert.equal(nav.plan.mode,'solo');assert.equal(nav.plan.count,1);assert.equal(nav.plan.minCount,1);
 const next=await harness({fixture:slotFixture(),session:h.session,storage:h.storage,documentId:'solo-reload',now:Date.parse('2026-09-13T01:59:04Z')});await next.settle();assert.equal(next.calls.filter(c=>c.startsWith('seat:')).length,1);assert.equal(next.calls.at(-1),'continue:771');assert.equal(next.$('count').value,'1');
});
test('worker rejects a one-seat handoff for a larger family request',async()=>{
 const h=await harness();await h.chrome.runtime.sendMessage({type:'acquire',token:'solo-test'});
 const send=requestedCount=>h.chrome.runtime.sendMessage({type:'timing_prepare',token:'solo-test',path:'/booking/train/search',expected:{seats:['GA-6'],targetCount:1,requestedCount,coach:'GA',trainId:'771',className:'SNIGDHA'}});
 assert.equal((await send(2)).ok,false);assert.equal((await send(1)).ok,true);assert.equal(h.session['railTimingTab:1'].expected.requestedCount,1);
});
