const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../extension/core'),E=require('../extension/engine'),{fixture}=require('./fixture.cjs');
const pair=['available','available'],triple=[...pair,'available'];
const run=(f,extra={})=>E.create(f.adapter,f.driver).run({...f.plan,mode:'family',count:3,minCount:2,...extra});
const seatClicks=f=>f.calls.filter(s=>s.startsWith('seat:'));

test('screenshot 0/2/2 coach counts: request 3 takes one pair and Continue once',async()=>{
 const f=fixture({maps:{GA:['booked'],GHA:pair,UMA:pair}}),r=await run(f);
 assert.equal(r.requestedCount,3);assert.equal(r.targetCount,2);assert.equal(r.reduced,true);
 assert.equal(new Set(r.seats.map(s=>s.split('-')[0])).size,1);assert.equal(r.coach,'UMA');
 assert.equal(f.calls.filter(s=>s==='coach:GHA').length,1);assert.equal(f.calls.filter(s=>s==='coach:UMA').length,1);
 assert.equal(seatClicks(f).length,2);assert.equal(f.calls.filter(s=>s==='continue').length,1);
});
test('full requested count in a later coach wins over an earlier pair',async()=>{
 const f=fixture({maps:{GA:pair,HA:triple}}),r=await run(f);
 assert.equal(r.coach,'HA');assert.equal(r.targetCount,3);assert.equal(r.reduced,false);
 assert.ok(!seatClicks(f).some(s=>s.startsWith('seat:GA')));
});
test('request 4 fallback prefers 3 in one coach over 2 in another',async()=>{
 const f=fixture({maps:{GA:pair,HA:triple}}),r=await run(f,{count:4});
 assert.equal(r.coach,'HA');assert.equal(r.targetCount,3);
});
test('fallback rejects enough isolated seats and chooses a real pair elsewhere',async()=>{
 const f=fixture({maps:{GA:['available','booked','available','available'],HA:pair}}),r=await run(f);
 assert.equal(r.coach,'HA');assert.equal(r.targetCount,2);
});
test('minimum 3 never falls to 2; invalid ranges make no clicks',async()=>{
 const f=fixture({maps:{GA:pair,HA:pair}});await assert.rejects(run(f,{count:4,minCount:3}));assert.deepEqual(seatClicks(f),[]);
 for(const extra of [{minCount:1},{minCount:4},{minCount:2.5},{minCount:NaN}]){
  const g=fixture();await assert.rejects(run(g,extra));assert.deepEqual(g.calls,[]);
 }
});
test('exact-count family plans remain exact when minimum is omitted',async()=>{
 const f=fixture({maps:{GA:pair}});await assert.rejects(run(f,{minCount:undefined}));assert.deepEqual(f.calls,[]);
});
test('fallback respects explicit coach and skips extra-charge coaches in Auto',async()=>{
 const f=fixture({maps:{GA:pair,HA:triple}}),r=await run(f,{coach:'GA'});
 assert.equal(r.coach,'GA');assert.equal(r.targetCount,2);assert.ok(!f.calls.includes('coach:HA'));
 const g=fixture({maps:{GA:pair,XTR2:triple}}),s=await run(g);assert.equal(s.coach,'GA');assert.ok(!g.calls.includes('coach:XTR2'));
});
test('revisited fallback coach is reparsed; newly blocked pair stops before clicks',async()=>{
 const f=fixture({maps:{GA:pair,HA:['available','booked','available']}}),select=f.driver.select;
 f.driver.select=async(e,value)=>{await select(e,value);if(value==='0'){
  const s=f.document.querySelector('[data-seat="GA-2"]');s.className='seat booked';s.dataset.bg='rgb(252, 192, 12)';
 }};
 await assert.rejects(run(f));assert.deepEqual(seatClicks(f),[]);assert.ok(!f.calls.includes('continue'));
});
test('fallback pair conflict leaves partial selection and never retries or Continues',async()=>{
 const f=fixture({maps:{GA:pair},conflict:'GA-2'});await assert.rejects(run(f),/Seat GA-2/);
 assert.deepEqual(f.calls,['seat:GA-1','seat:GA-2']);assert.equal(f.selected.size,1);
});
test('conflict after full group starts cannot silently downgrade to acknowledged pair',async()=>{
 const f=fixture({maps:{GA:triple},conflict:'GA-3'});await assert.rejects(run(f),/Seat GA-3/);
 assert.equal(f.selected.size,2);assert.ok(!f.calls.includes('continue'));assert.equal(seatClicks(f).length,3);
});
test('Stop during reduced selection preparation blocks Continue',async()=>{
 const f=fixture({maps:{GA:pair}});f.driver.prepareContinue=async()=>f.stop();
 await assert.rejects(run(f),/Stopped/);assert.equal(seatClicks(f).length,2);assert.ok(!f.calls.includes('continue'));
});
test('range chooser maximizes authorized count and never returns an isolated pair',()=>{
 for(let mask=0;mask<256;mask++){
  const seats=Array.from({length:8},(_,i)=>({id:`GA-${i}`,coach:'GA',state:mask&(1<<i)?'available':'booked',x:[0,45,90,195][i%4],y:Math.floor(i/4)*45,w:35,h:35}));
  for(const count of [2,3,4])for(let min=2;min<=count;min++){
   let expected=null;for(let n=count;n>=min;n--){try{expected=C.chooseSeats(seats,n,'family');break;}catch{}}
   if(!expected){assert.throws(()=>C.chooseSeatRange(seats,count,min));continue;}
   const r=C.chooseSeatRange(seats,count,min);assert.equal(r.targetCount,expected.seats.length);
   assert.ok(r.targetCount>=min&&r.targetCount<=count);assert.ok(C.familyPairValid(seats,r.pair));
   assert.ok(r.seats.every(s=>s.state==='available'));
  }
 }
});
