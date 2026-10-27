'use strict';
// v1.0.0-beta.1 page panel: seat policy (migration, review gate, plan flags, explanation) and bounded adaptive Auto Retry.
// Synthetic DOM through the real assistant.js + background.js (tests/harness.cjs); the live site is not driven.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./harness.cjs'),{slotFixture}=require('./slot-fixture.cjs');
const KEY='rarRailAuto2:eticket.railway.gov.bd';
const noGroup={maps:{GA:['available','booked','available']}};
const navs=h=>h.messages.filter(m=>m.type==='navigate');

test('migration: both legacy row options on → review required; Run and Arm refuse until a policy is chosen',async()=>{
 const h=await harness({storage:{[KEY]:{strictRows:true,flexSeats:true,count:2}}});h.choose();
 assert.equal(h.$('seatPolicy').value,'');assert.equal(h.$('seatPolicy').options[0].value,'');assert.match(h.$('policyNote').textContent,/দুটোই চালু ছিল/);
 await h.$('run').onclick();await h.settle();
 assert.match(h.$('status').textContent,/সিটের নীতি একবার বেছে নিন/);assert.ok(!h.messages.some(m=>m.type==='acquire'));assert.deepEqual(h.calls,[]);
 h.$('armBox').open=true;h.$('armBox').dispatchEvent(new h.window.Event('toggle'));await h.settle();
 assert.ok([...h.$('checklist').children].some(li=>li.className==='bad'&&/সিটের নীতি/.test(li.textContent)));assert.equal(h.$('arm').disabled,true);
 h.$('seatPolicy').value='normal';h.$('seatPolicy').onchange();await h.settle();
 const saved=h.storage[KEY];assert.equal(saved.seatPolicy,'normal');assert.equal(saved.policyReview,false);
 for(const k of ['strictRows','flexSeats','closeRows','watch'])assert.equal(k in saved,false,k);
 assert.equal([...h.$('seatPolicy').options].some(o=>o.value===''),false);
 await h.$('run').onclick();await h.settle();assert.deepEqual(h.calls,['seat:GA-1','seat:GA-2','continue']);
});
test('migration: strict only → Strict, flexible only → Flexible, nothing → Normal; the plan carries the matching flags',async()=>{
 for(const [stored,policy,strict,flex] of [[{strictRows:true},'strict',true,false],[{flexSeats:true},'flexible',false,true],[{},'normal',false,false]]){
  const h=await harness({...noGroup,storage:{[KEY]:{...stored,autoRetry:true,retryEvery:3}}});h.choose();
  assert.equal(h.$('seatPolicy').value,policy);
  await h.$('run').onclick();await h.settle();await h.advance(3000);
  const plan=navs(h)[0]?.plan;assert.ok(plan,h.$('status').textContent);
  assert.deepEqual([plan.seatPolicy,plan.strictRows,plan.flexSeats],[policy,strict,flex]);
 }
});
test('explanation: a completed selection names coach, seats, pair, row situation and policy',async()=>{
 const h=await harness();h.choose();await h.$('run').onclick();await h.settle();
 const text=h.$('status').textContent;
 assert.match(text,/বগি GA · সিট GA-1, GA-2/);assert.match(text,/পাশাপাশি জোড়া: GA-1 \+ GA-2/);assert.match(text,/সিটের নীতি: স্বাভাবিক/);
});
test('retry limit: options are 10/30/60/90/120; a saved "until Stop" (0) becomes 60; the limit is shown for every mode',async()=>{
 const h=await harness({fixture:slotFixture(),storage:{[KEY]:{retryLimit:0}}});
 assert.deepEqual([...h.$('retryLimit').options].map(o=>o.value),['10','30','60','90','120']);
 assert.equal(h.$('retryLimit').value,'60');assert.equal(h.$('retryLimitLabel').hidden,false);
 assert.doesNotMatch(h.$('slotNote').textContent,/Stop না চাপা পর্যন্ত/);
});
test('departure-time Auto is bounded too: the plan carries the chosen limit, and an expired limit stops with no new Search',async()=>{
 const f=slotFixture({trains:[{id:'771',time:'02:00 AM',counts:{SNIGDHA:0}}]});
 const h=await harness({fixture:f,storage:{[KEY]:{retryLimit:10}}});
 h.document.querySelector('rar-rail-assist').shadowRoot.querySelector('[data-slot="00-06"]').onclick();
 await h.$('run').onclick();await h.settle();await h.advance(3000);
 const plan=navs(h)[0].plan;assert.equal(plan.retry.limit,600000);assert.equal(plan.retry.every,3000);
 // The run started 10 minutes ago (deadline over) and its next search page now loads: no new attempt, no click, a clear stop.
 h.session.railRunLock.navigation.plan.retry.startedAt-=600000;
 const late=await harness({fixture:slotFixture({trains:[{id:'771',counts:{SNIGDHA:0}}]}),session:h.session,storage:h.storage,documentId:'late',now:Date.parse('2026-09-13T01:59:04Z')});
 await late.settle();await late.advance(5000);
 assert.equal(late.$('phase').textContent,'থেমেছে',late.$('status').textContent);assert.match(late.$('status').textContent,/সময়সীমা/);
 assert.equal(navs(late).length,0);assert.equal(late.calls.length,0);
});
test('retry deadline survives reloads: startedAt is copied unchanged to every later attempt',async()=>{
 const h=await harness({...noGroup,storage:{[KEY]:{autoRetry:true,retryEvery:3,retryLimit:30}}});h.choose();
 await h.$('run').onclick();await h.settle();await h.advance(3000);const first=navs(h)[0].plan.retry;
 const h2=await harness({...noGroup,session:h.session,storage:h.storage,documentId:'r2',now:first.startedAt+20000});
 await h2.settle();await h2.advance(3000);const second=navs(h2)[0]?.plan.retry;assert.ok(second,h2.$('status').textContent);
 assert.equal(second.startedAt,first.startedAt);assert.equal(second.limit,1800000);assert.equal(second.attempt,first.attempt+1);
});
test('adaptive delay: a slow page load lengthens the pause (never below the chosen 3 s); a normal one returns to it',async()=>{
 const h=await harness({...noGroup,storage:{[KEY]:{autoRetry:true,retryEvery:3}}});h.choose();
 await h.$('run').onclick();await h.settle();await h.advance(3000);const p1=navs(h)[0].plan.retry;assert.equal(p1.delay,3000);
 // This search page took 7 s to load (the run opened it): the next pause becomes 4.5 s.
 const slow=await harness({...noGroup,session:h.session,storage:h.storage,documentId:'slow',bootMs:7000,now:p1.startedAt+10000});
 await slow.settle();assert.match(slow.$('status').textContent,/সাইট ধীর/);
 await slow.advance(3000);assert.equal(navs(slow).length,0,'not yet after 3 s');
 await slow.advance(1500);const p2=navs(slow)[0]?.plan.retry;assert.ok(p2,slow.$('status').textContent);assert.equal(p2.delay,4500);
 // A normal page load brings it back toward the chosen interval.
 const ok=await harness({...noGroup,session:slow.session,storage:slow.storage,documentId:'ok',bootMs:500,now:p1.startedAt+20000});
 await ok.settle();await ok.advance(3000);assert.equal(navs(ok).length,0);await ok.advance(500);const p3=navs(ok)[0]?.plan.retry;assert.ok(p3,ok.$('status').textContent);assert.equal(p3.delay,3500,'half of the extra pause is removed');
});
test('rate-limit text on the page is a blocker like queue/verification: Run refuses, Auto Retry stops',async()=>{
 const {fixture}=require('./fixture.cjs');
 for(const text of ['Too many attempts, please wait','You are rate limited','Rate-limit reached','Request limit exceeded']){
  const f=fixture();const h=f.document.createElement('h2');h.textContent=text;f.document.body.append(h);
  assert.equal(f.adapter.blocker()?.kind,'verification',text);
 }
 const ok=fixture();const p=ok.document.createElement('h2');p.textContent='Limited seats left';ok.document.body.append(p);assert.equal(ok.adapter.blocker(),null);
});
