// v0.7.0: backup train · class choices and coach priority.
const {test}=require('node:test'),assert=require('node:assert/strict');
const E=require('../extension/engine.js'),{fixture}=require('./fixture.cjs');
const run=(f,extra={})=>E.create(f.adapter,f.driver).run({...f.plan,mode:'family',...extra});
const codeOf=async p=>{try{await p;}catch(e){return e;}throw new Error('expected a rejection');};

test('targets: primary first, at most two backups, duplicates and malformed entries dropped',()=>{
 const t=E.planTargets({trainId:'771',className:'SNIGDHA',backups:[{trainId:'771',className:'snigdha'},{trainId:'705',className:'SNIGDHA'},{trainId:'x',className:'AC_B'},{trainId:'771',className:'S_CHAIR'},{trainId:'757',className:'AC_S'}]});
 assert.deepEqual(t,[{trainId:'771',className:'SNIGDHA'},{trainId:'705',className:'SNIGDHA'},{trainId:'771',className:'S_CHAIR'}]);
 assert.deepEqual(E.coachList(' gha, Uma ,,KA;x  ঘ TOOLONGNAME1 '),['GHA','UMA','KA','X']);
});
test('primary class has no ticket: the backup class on the same page is booked in the same attempt',async()=>{
 const f=fixture({open:false,classBoxes:{SNIGDHA:{total:0},S_CHAIR:{total:9}}});
 const r=await run(f,{backups:[{trainId:'771',className:'S_CHAIR'}]});
 assert.equal(r.targetIndex,1);assert.equal(r.className,'S_CHAIR');assert.equal(r.trainId,'771');assert.equal(r.seats.length,2);
 assert.equal(f.calls[0],'book:S_CHAIR');assert.equal(f.calls.at(-1),'continue');
});
test('no choice has a group: one retryable no_group listing every choice, nothing clicked',async()=>{
 const f=fixture({open:false,classBoxes:{SNIGDHA:{total:0},S_CHAIR:{total:1}}});
 const e=await codeOf(run(f,{backups:[{trainId:'771',className:'S_CHAIR'},{trainId:'799',className:'SNIGDHA'}]}));
 assert.equal(e.code,'no_group');assert.equal(e.retryable,true);
 assert.match(e.message,/১ম পছন্দ \(ট্রেন 771 · SNIGDHA\): .*online টিকিট নেই/);assert.match(e.message,/২য় পছন্দ \(ট্রেন 771 · S_CHAIR\): .*মাত্র 1টি/);
 assert.match(e.message,/৩য় পছন্দ \(ট্রেন 799 · SNIGDHA\): .*তালিকায় নেই/);assert.deepEqual(f.calls,[]);
});
test('a missing class among the choices does not stop the others from being retried',async()=>{
 const f=fixture({open:false,classBoxes:{SNIGDHA:{total:0}}});
 const e=await codeOf(run(f,{className:'AC_B',backups:[{trainId:'771',className:'SNIGDHA'}]}));
 assert.equal(e.code,'no_group');assert.equal(e.retryable,true);
 const only=await codeOf(run(fixture({open:false}),{className:'AC_B',backups:[{trainId:'771',className:'AC_S'}]}));
 assert.equal(only.code,'no_class');assert.equal(only.retryable,false);
});
test('a blocker during a backup stops the whole run (never skipped)',async()=>{
 const f=fixture({open:false,classBoxes:{SNIGDHA:{total:0},S_CHAIR:{total:9}}});
 f.document.querySelector('#train771 .single-seat-class:nth-child(2) .book-now-btn')?.addEventListener('click',()=>f.document.body.insertAdjacentHTML('beforeend','<div role="dialog">Are you sure? Additional charge</div>'));
 const e=await codeOf(run(f,{backups:[{trainId:'771',className:'S_CHAIR'}]}));
 assert.equal(e.code,'blocker');assert.equal(e.retryable,false);assert.ok(!f.calls.some(c=>c.startsWith('seat:')));
});
test('coach priority: "check first" coaches come first and "skip" coaches are never opened',async()=>{
 const maps={GA:['available','available','booked'],HA:['available','available','booked'],JA:['available','available','booked']};
 const first=fixture({maps});const r=await run(first,{coachFirst:'ja, ha'});assert.equal(r.coach,'JA');
 const skip=fixture({maps});const s=await run(skip,{coachSkip:'GA'});assert.equal(s.coach,'HA');assert.ok(!skip.calls.some(c=>c.startsWith('seat:GA')));
 const none=fixture({maps});const e=await codeOf(run(none,{coachSkip:'GA HA JA'}));assert.equal(e.code,'no_group');assert.match(e.message,/বাদ দেওয়া: GA, HA, JA/);
 // An explicitly chosen coach is not affected by the skip list.
 const chosen=fixture({maps});const c=await run(chosen,{coach:'GA',coachSkip:'GA'});assert.equal(c.coach,'GA');
});
