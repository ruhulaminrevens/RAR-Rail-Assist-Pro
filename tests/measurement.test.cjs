const {test}=require('node:test'),assert=require('node:assert/strict'),T=require('../extension/timing');
test('timeout and aborted waits retain elapsed duration, missing lag is null',()=>{
 let time=0;const t=T.create({hrnow:()=>time});const a=t.beginWait('timeout');t.watchInstalled(a);time=8000;t.endWait(a,'timeout');const b=t.beginWait('cancel');t.watchInstalled(b);time+=90;t.endWait(b,'aborted');
 const r=t.snapshot().summary;assert.equal(r.wait_elapsed_ms,8090);assert.equal(r.wait_elapsed_by_outcome.timeout.elapsed_ms,8000);assert.equal(r.detection_lag.max_ms,null);assert.equal(r.detection_lag.unknown,2);assert.ok(r.coverage.not_counted.length);
});
test('measurement buckets do not double count leaf and predicate duration',()=>{
 const t=T.create();t.leaf('parse',5);const w=t.beginWait('map');t.pollEval(w,2);t.readyPolled(w);t.endWait(w,'resolved');assert.equal(t.snapshot().summary.instrumented_total_ms,7);
});
test('late observation is excluded from detection lag samples',()=>{
 let time=0;const t=T.create({hrnow:()=>time});const w=t.beginWait('map');time=2;t.readyPolled(w);time=5;t.readyObserved(w);t.endWait(w,'resolved');
 const d=t.snapshot().summary.detection_lag;assert.equal(d.samples,0);assert.equal(d.observer_late.count,1);assert.equal(d.max_ms,null);
});
test('percentiles need sample size and device/scenario context',()=>{
 assert.equal(T.percentile([1,2],95,{}).reportable,false);assert.equal(T.percentile(Array.from({length:30},(_,i)=>i),95,{}).reportable,false);
});
test('I1: without an observer the export says so instead of reporting empty observer fields',()=>{
 let time=0;const t=T.create({hrnow:()=>time});const w=t.beginWait('map');time=40;t.pollEval(w,1);t.wake(w,'mutation');t.readyPolled(w);t.endWait(w,'resolved');
 const s=t.snapshot();assert.equal(s.schema,'rar-timing/0.3');assert.match(s.summary.observer,/not used/);
 assert.equal(s.summary.detection_lag,undefined);assert.equal(s.summary.observer_evals,undefined);
 assert.equal('observation' in s.waits[0],false);assert.equal(s.waits[0].wake_mutation,1);assert.equal(s.waits[0].elapsed_ms,40);
});
test('phases of one attempt come from its own marks; an early stop has fewer phases',()=>{
 let time=0;const t=T.create({hrnow:()=>time});
 const step=(name,ms,meta)=>{time+=ms;t.mark(name,meta);};
 step('run_started',0);step('target_started',5,{index:0});step('class_checked',395);step('action_dispatched_at',10,{action:'book_now'});step('seat_map_ready',590);
 step('action_dispatched_at',20,{action:'select_coach'});step('plan_ready',280);step('selection_confirmed',600);step('action_dispatched_at',150,{action:'continue_purchase'});
 const p=T.phases(t.snapshot(),812.34);
 assert.deepEqual(p.items.map(i=>[i.key,i.ms]),[['train',400],['map',600],['coach',300],['seats',600],['continue',150]]);
 assert.equal(p.total_ms,2050);assert.equal(p.coach_switches,1);assert.equal(p.boot_ms,812.3);assert.equal(p.complete,true);
 const q=T.create({hrnow:()=>0});q.mark('run_started');q.mark('target_started');const e=T.phases(q.snapshot());
 assert.deepEqual(e.items,[]);assert.equal(e.complete,false);assert.equal(e.boot_ms,null);assert.equal(T.phases({marks:[]}),null);
});
