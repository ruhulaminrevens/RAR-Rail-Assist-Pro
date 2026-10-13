const {test}=require('node:test'),assert=require('node:assert/strict'),T=require('../extension/timing');
test('timeout and aborted waits retain elapsed duration, missing lag is null',()=>{
 let time=0;const t=T.create({hrnow:()=>time});const a=t.beginWait('timeout');time=8000;t.endWait(a,'timeout');const b=t.beginWait('cancel');time+=90;t.endWait(b,'aborted');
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
