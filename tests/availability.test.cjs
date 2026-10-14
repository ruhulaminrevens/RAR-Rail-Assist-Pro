// v0.6.1: decide from the train card (official site markup: div.single-seat-class, Book Now only for online seats).
const {test}=require('node:test'),assert=require('node:assert/strict');
const A=require('../extension/site-adapter.js'),E=require('../extension/engine.js'),{fixture}=require('./fixture.cjs');
const run=(f,extra={})=>E.create(f.adapter,f.driver).run({...f.plan,mode:'family',...extra});
const codeOf=async p=>{try{await p;}catch(e){return e;}throw new Error('expected a rejection');};

test('no online ticket in the class: answered at once as retryable no_group, with no click at all',async()=>{
 const f=fixture({open:false,classBoxes:{SNIGDHA:{total:0},S_CHAIR:{total:0}}});
 const e=await codeOf(run(f));
 assert.equal(e.code,'no_group');assert.equal(e.retryable,true);assert.match(e.message,/online টিকিট নেই/);
 // The open card has no Book Now button anywhere; it must still count as expanded (no collapsing title click).
 assert.deepEqual(f.calls,[]);assert.ok(f.driver.now()<200,`took ${f.driver.now()} ms`);
});
test('a counter-only count with no Book Now is still "no online ticket"',async()=>{
 const f=fixture({open:false,classBoxes:{SNIGDHA:{total:3,noButton:true}}});
 const e=await codeOf(run(f));assert.equal(e.code,'no_group');assert.match(e.message,/দেখাচ্ছে 3/);assert.deepEqual(f.calls,[]);
});
test('fewer tickets on the card than the minimum group: no Book Now click, retryable',async()=>{
 const f=fixture({open:false,classBoxes:{SNIGDHA:{total:1}}});
 const e=await codeOf(run(f,{count:3,minCount:2}));
 assert.equal(e.code,'no_group');assert.equal(e.retryable,true);assert.match(e.message,/মাত্র 1টি/);assert.deepEqual(f.calls,[]);
});
test('online count is preferred over the counter + online total',async()=>{
 const f=fixture({open:false,classBoxes:{SNIGDHA:{total:6,online:1}}});
 const e=await codeOf(run(f));assert.equal(e.code,'no_group');assert.match(e.message,/মাত্র 1টি/);
});
test('enough tickets on the card: Book Now and the family seats exactly as before',async()=>{
 const f=fixture({open:false,classBoxes:{SNIGDHA:{total:5}}});
 const r=await run(f);assert.equal(r.seats.length,2);assert.equal(f.calls[0],'book:SNIGDHA');assert.equal(f.calls.at(-1),'continue');
});
test('Book Now disabled while the site verifies the browser is a wait, not a refusal',async()=>{
 const f=fixture({open:false,classBoxes:{SNIGDHA:{total:5,disabled:true}}});
 const button=f.document.querySelector('#train771 .single-seat-class .book-now-btn');
 const sleep=f.driver.sleep;f.driver.sleep=async ms=>{await sleep(ms);if(f.driver.now()>=600)button.disabled=false;};
 const r=await run(f);assert.equal(r.seats.length,2);assert.equal(f.calls[0],'book:SNIGDHA');assert.ok(f.driver.now()>=600);
});
test('a train missing from a listed result ends quickly as retryable not_ready',async()=>{
 const f=fixture();const e=await codeOf(run(f,{trainId:'799'}));
 assert.equal(e.code,'not_ready');assert.equal(e.retryable,true);assert.match(e.message,/799 এই search-এর তালিকায় নেই \(2টি ট্রেন/);
 assert.ok(f.driver.now()<=2000,`took ${f.driver.now()} ms`);assert.deepEqual(f.calls,[]);
});
test('a class the train does not have is reported and never retried',async()=>{
 const f=fixture({open:false});const e=await codeOf(run(f,{className:'AC_B'}));
 assert.equal(e.code,'no_class');assert.equal(e.retryable,false);assert.match(e.message,/AC_B class নেই/);assert.match(e.message,/SNIGDHA, S_CHAIR/);
 assert.deepEqual(f.calls,[]);
});
test('a collapsed card is expanded once and then assessed',async()=>{
 const f=fixture({open:false,collapsed:true,classBoxes:{SNIGDHA:{total:0}}});
 const e=await codeOf(run(f));assert.equal(e.code,'no_group');assert.deepEqual(f.calls,['expand:771']);
});
test('adapter reads class boxes, Bangla digits and the searched-class marker',()=>{
 assert.equal(A.firstNumber('Available ১২'),12);assert.equal(A.firstNumber('—'),null);assert.equal(A.asciiDigits('০৯'),'09');
 const f=fixture({open:false,classBoxes:{SNIGDHA:{total:0},S_CHAIR:{total:4,online:2}}});
 const s=f.adapter.classInfo('771','SNIGDHA'),c=f.adapter.classInfo('771','S_CHAIR');
 assert.equal(s.state,'no_button');assert.equal(s.noSeat,true);assert.equal(s.total,0);assert.equal(s.button,null);
 assert.equal(c.state,'bookable');assert.equal(c.online,2);assert.equal(c.total,4);assert.equal(c.noSeat,false);
 assert.equal(f.adapter.train('771').expanded,true);
 assert.equal(f.adapter.classInfo('771','AC_B').state,'missing');
 // 'selected-seat-type' marks the searched class on the official site; it is not an open seat map.
 const box=f.document.querySelector('#train771 .single-seat-class');box.classList.add('selected-seat-type');
 assert.equal(f.adapter.activeClass('771'),null);
 const d=f.adapter.diagnostics('771');assert.equal(d.classes.length,2);assert.equal(d.classes[0].state,'no_button');assert.equal(d.trainExpanded,true);
});
test('five-digit special trains are listed and runnable (TOURIST SPECIAL (10002))',async()=>{
 assert.equal(A.trainNumber('TOURIST SPECIAL (10002)'),'10002');assert.equal(A.trainNumber('X (123456)'),'');
 const f=fixture({open:false,classBoxes:{SNIGDHA:{total:0}}});
 f.document.querySelector('#train771 h2').textContent='TOURIST SPECIAL (10002)';
 assert.ok(f.adapter.trains().some(t=>t.id==='10002'));
 const e=await codeOf(run(f,{trainId:'10002'}));assert.equal(e.code,'no_group');assert.match(e.message,/TOURIST SPECIAL \(10002\)/);
});
// The user's live GHA map (13 Oct 2026, RANGPUR EXPRESS (771) SNIGDHA): free seats GHA-1, 2, 3, 21, 22, 23.
const C=require('../extension/core.js');
const gha=()=>{const col={L1:0,L2:65,R1:195,R2:260};
 const rows=[[1,'L1',0],[2,'R1',0],[3,'R2',0],[7,'L1',1],[6,'L2',1],[4,'R1',1],[5,'R2',1],[9,'L1',2],[8,'L2',2],[10,'R1',2],[11,'R2',2],[15,'L1',3],[14,'L2',3],[12,'R1',3],[13,'R2',3],[17,'L1',4],[16,'L2',4],[18,'R1',4],[19,'R2',4],[23,'L1',5],[22,'L2',5],[20,'R1',5],[21,'R2',5],[25,'L1',6],[24,'L2',6],[26,'R1',6],[27,'R2',6]];
 const free=new Set([1,2,3,21,22,23]);return rows.map(([n,c,r])=>({id:'GHA-'+n,coach:'GHA',state:free.has(n)?'available':'blocked',x:col[c],y:r*65,w:48,h:48}));};
test('close-rows rule: two pairs at opposite ends of the coach are refused; without it they are taken',()=>{
 const far=C.chooseSeatRange(gha(),4,4,'family');assert.deepEqual(far.seats.map(s=>s.id).sort(),['GHA-2','GHA-22','GHA-23','GHA-3']);
 assert.throws(()=>C.chooseSeatRange(gha(),4,4,'family',{maxRows:2}),/কাছাকাছি সারিতে/);
 const three=C.chooseSeatRange(gha(),4,3,'family',{maxRows:2});assert.equal(three.targetCount,3);assert.deepEqual(three.seats.map(s=>s.id).sort(),['GHA-21','GHA-22','GHA-23']);
 // 2+2 in neighbouring rows is close enough.
 const near=gha().map(s=>['GHA-6','GHA-7'].includes(s.id)?{...s,state:'available'}:s);
 const g=C.chooseSeatRange(near,4,4,'family',{maxRows:2});assert.deepEqual(g.seats.map(s=>s.id).sort(),['GHA-1','GHA-2','GHA-3','GHA-6','GHA-7'].filter(id=>g.seats.some(s=>s.id===id)).sort());
 assert.equal(g.adjacentPairs>=2,true);
 const rows=new Set(g.seats.map(s=>s.y));assert.ok(rows.size<=2);
});
test('engine honours the close-rows setting only when the plan asks for it',async()=>{
 const maps={GA:['available','available','booked','booked','booked','booked','booked','booked','booked','booked','booked','booked','booked','booked','booked','available','available','booked','booked','booked']};
 const loose=fixture({maps});const r=await run(loose,{count:4,minCount:4});assert.equal(r.seats.length,4);
 const strict=fixture({maps});const e=await codeOf(run(strict,{count:4,minCount:4,closeRows:true}));
 assert.equal(e.code,'no_group');assert.equal(e.retryable,true);assert.match(e.message,/কাছাকাছি সারিতে/);assert.ok(!strict.calls.some(c=>c.startsWith('seat:')));
});
// v0.7.2 live (13 Oct 2026): the official card body is div.trip-collapsible {height:0; overflow:hidden; transition:height .2s}
// and grows to 267 px when open. Its class boxes exist (with layout boxes) while it is shut.
const clipEnv=f=>A.create({document:f.document,location:f.location,visible:f.visible,rect:f.rect,
  style:e=>({...f.style(e),overflowX:e.dataset.overflow||'visible',overflowY:e.dataset.overflow||'visible'})});
test('v0.7.2 live: a shut card body (height 0, overflow hidden) is collapsed even though its class boxes exist',()=>{
 const f=fixture({open:false,classBoxes:{SNIGDHA:{total:6}}});const body=f.document.querySelector('#fares');
 body.dataset.h='0';body.dataset.overflow='hidden';const adapter=clipEnv(f);
 assert.equal(adapter.classInfo('771','SNIGDHA').state,'collapsed');assert.equal(adapter.train('771').expanded,false);
 body.dataset.h='267';
 assert.equal(adapter.classInfo('771','SNIGDHA').state,'bookable');assert.equal(adapter.train('771').expanded,true);
});
test('v0.7.2 live: engine opens a shut card first and then books from it',async()=>{
 const f=fixture({open:false,classBoxes:{SNIGDHA:{total:6}}});const body=f.document.querySelector('#fares');
 body.dataset.h='0';body.dataset.overflow='hidden';
 f.document.querySelector('h2').addEventListener('click',()=>{body.dataset.h='267';});
 const r=await E.create(clipEnv(f),f.driver).run({...f.plan,mode:'family'});
 assert.equal(f.calls[0],'expand:771');assert.equal(f.calls[1],'book:SNIGDHA');assert.equal(r.seats.length,2);
});
