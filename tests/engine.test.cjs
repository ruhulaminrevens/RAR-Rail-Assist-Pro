const {test}=require('node:test');const assert=require('node:assert/strict');
const E=require('../extension/engine.js');const {fixture}=require('./fixture.cjs');
const run=(f,p={})=>E.create(f.adapter,f.driver).run({...f.plan,...p});
test('normal run selects exactly two seats and clicks Continue once',async()=>{
  const f=fixture();const r=await run(f);assert.deepEqual(r.seats,['GA-1','GA-2']);assert.deepEqual(f.calls,['seat:GA-1','seat:GA-2','continue']);assert.equal(r.ticketConfirmed,false);
});
test('collapsed train expands and uses only its requested class booking button',async()=>{
  const f=fixture({collapsed:true,open:false});const r=await run(f);assert.equal(r.seats.length,2);assert.deepEqual(f.calls.slice(0,2),['expand:771','book:SNIGDHA']);assert.equal(f.calls.filter(x=>x.startsWith('book')).length,1);
});
test('four-seat request never silently becomes two or three',async()=>{const f=fixture();const r=await run(f,{count:4});assert.equal(r.seats.length,4);assert.equal(f.selected.size,4);});
test('five-seat requests make no website clicks',async()=>{const f=fixture();await assert.rejects(run(f,{count:5}),/1–4/);assert.deepEqual(f.calls,[]);});
test('selected-state summary works even when selected buttons are disabled',async()=>{const f=fixture({selectedDisabled:true});assert.equal((await run(f)).seats.length,2);});
test('strict adjacency scans eligible normal coaches and selects an adjacent group',async()=>{
  const f=fixture({maps:{GA:['available','booked','available'],HA:['available','available','available']}});const r=await run(f,{mode:'adjacent'});assert.equal(r.coach,'HA');assert.deepEqual(r.seats,['HA-1','HA-2']);assert.ok(f.calls.includes('coach:HA'));
});
test('Auto excludes extra-charge coaches by default and reports the excluded scope',async()=>{const f=fixture({maps:{GA:['booked'],XTR2:['available','available']}});await assert.rejects(run(f),/Auto search-এর বাইরে/);assert.deepEqual(f.calls,[]);});
test('Auto can include an XTR coach only with explicit saved opt-in',async()=>{const f=fixture({maps:{GA:['booked'],XTR2:['available','available']}}),r=await run(f,{includeExtra:true});assert.equal(r.coach,'XTR2');assert.deepEqual(f.calls.slice(0,3),['coach:XTR2','seat:XTR2-1','seat:XTR2-2']);});
test('stale advertised zero does not hide seats present in the fresh coach map',async()=>{const f=fixture({maps:{GA:['booked'],HA:['available','available']},advertisedCounts:{HA:0}}),r=await run(f);assert.equal(r.coach,'HA');assert.equal(r.seats.length,2);});
test('screenshot-style green In Progress seats are never guessed to be Available',async()=>{
 const f=fixture({maps:{CHA:['in_progress','in_progress','booked','in_progress','booked','in_progress']},advertisedCounts:{CHA:1}});
 await assert.rejects(run(f,{count:3,minCount:3}),/Available 0টি; Booked \/ In Progress 6টি/);assert.deepEqual(f.calls,[]);
});
test('explicit extra coach stops at the official charge dialog with no seat clicks',async()=>{
  const f=fixture({extraDialog:true,maps:{GA:['available','available'],XTR2:['available','available']}});await assert.rejects(run(f,{coach:'XTR2'}),/dialog/);assert.deepEqual(f.calls,['coach:XTR2']);
});
test('changed coach dropdown with stale old seat map is not used',async()=>{
  const f=fixture({staleCoach:true,maps:{GA:['available','available'],HA:['available','available']}});await assert.rejects(run(f,{coach:'HA'}),/New coach map/);assert.deepEqual(f.calls,['coach:HA']);
});
test('a conflicting seat is clicked once, then the run stops without a replacement or Continue',async()=>{
  const f=fixture({conflict:'GA-2'});await assert.rejects(run(f),/Seat GA-2/);assert.deepEqual(f.calls,['seat:GA-1','seat:GA-2']);assert.equal(f.selected.size,1);
});
test('existing selected seats stop a new run before any new click',async()=>{
  const f=fixture();f.adapter.seats('771').items[0].node.click();f.calls.length=0;await assert.rejects(run(f),/selected/);assert.deepEqual(f.calls,[]);
});
test('wrong journey date causes no booking actions',async()=>{const f=fixture();await assert.rejects(run(f,{trip:{...f.plan.trip,date:'2026-09-24'}}),/Journey changed/);assert.deepEqual(f.calls,[]);});
test('journey changing during seat selection prevents all later actions',async()=>{
  const f=fixture({afterSeat:({location})=>location.searchParams.set('tocity','Chattogram')});await assert.rejects(run(f),/Journey changed/);assert.deepEqual(f.calls,['seat:GA-1']);
});
test('outside selection during a run stops subsequent seat clicks',async()=>{
  const f=fixture({afterSeat:({document,id})=>{if(id==='GA-1'){const e=document.querySelector('[data-seat="GA-4"]');e.className='seat selected';}}});await assert.rejects(run(f),/outside this run/);assert.deepEqual(f.calls,['seat:GA-1']);
});
test('Continue can be disabled by the user plan',async()=>{const f=fixture();const r=await run(f,{advance:false});assert.equal(r.continued,false);assert.ok(!f.calls.includes('continue'));});
test('explicit cancellation stops without any click',async()=>{const f=fixture();f.stop();await assert.rejects(run(f),/Stopped/);assert.deepEqual(f.calls,[]);});
test('a mismatched open class closes once and opens the intended class',async()=>{const f=fixture();const sections=f.document.querySelectorAll('.fare');sections[0].classList.remove('active');sections[1].classList.add('active');await run(f);assert.deepEqual(f.calls.slice(0,2),['close','book:SNIGDHA']);});
