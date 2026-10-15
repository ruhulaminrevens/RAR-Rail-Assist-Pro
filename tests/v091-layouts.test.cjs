'use strict';
// Pro v0.9.1: seat choice on the coach layouts in the user's screenshots of 15 Oct 2026 (UMA/GHA 3+2, GHA 2+2 with
// zig-zag numbering and a missing seat, KHA 3-only with row gaps). Geometry is reconstructed from the pictures;
// availability is what the pictures showed. Rule asked for by the user:
//   1 seat  → a seat of a two-seat block (the "pair" side), not the middle of a three-seat block;
//   2 seats → both seats of a two-seat block;   3 seats → a whole three-seat block;
//   4 seats → two two-seat blocks one behind the other (2 × 2); otherwise as before;
//   2–4 seats always need one adjacent pair; the rest close by if possible, else anywhere in the same coach.
const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../extension/core.js'),E=require('../extension/engine.js'),{fixture}=require('./fixture.cjs');
const W=38,PITCH=55;
// rows: arrays of blocks; a block is an array of seat numbers (null = no seat at that position). gaps: extra y after row i.
function coach(name,rows,cols,free,{gaps={},progress=[]}={}){
  const out=[];let y=0;
  rows.forEach((row,r)=>{let c=0;for(const block of row)for(const n of block){const x=cols[c++];if(n===null)continue;
    out.push({id:`${name}-${n}`,coach:name,state:free.includes(n)?'available':'blocked',x,y,w:W,h:W,progress:progress.includes(n)});}
    y+=PITCH+(gaps[r]||0);});
  return out;
}
// 3+2 (UMA, GHA, GA in the screenshots): seat n = 5·(r-1)+1…+5, three on the left, two on the right of the aisle.
const threeTwo=(name,rowsN,free,opts)=>coach(name,Array.from({length:rowsN},(_,r)=>[[5*r+1,5*r+2,5*r+3],[5*r+4,5*r+5]]),[0,50,100,210,260],free,opts);
// 2+2 GHA with the site's zig-zag numbering and a missing seat beside GHA-1 (screenshots 5, 6 and 8).
const gha22=free=>coach('GHA',[[[1,null],[2,3]],[[7,6],[4,5]],[[9,8],[10,11]],[[15,14],[12,13]],[[17,16],[18,19]],[[23,22],[20,21]],[[25,24],[26,27]],
  [[30,31],[28,29]],[[33,32],[34,35]],[[39,38],[36,37]]],[0,50,160,210],free,{gaps:{6:80}});
// KHA: one three-seat block per row, with gaps (screenshot 4).
const kha=free=>coach('KHA',[[[1,2,3]],[[4,5,6]],[[7,8,9]],[[10,11,12]],[[13,14,15]],[[16,17,18]],[[19,20,21]]],[0,50,100],free,{gaps:{1:60,2:60,4:60}});
const pick=(map,n,opts={maxRows:2,relaxRows:true})=>C.chooseSeatRange(map,n,n,n===1?'solo':'family',opts);
const ids=g=>g.seats.map(s=>s.id).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));

test('UMA screenshot: one seat goes to the two-seat side (UMA-29), not the middle seat UMA-27',()=>{
 const map=threeTwo('UMA',9,[27,28,29,30]); // UMA-26 is In Progress
 const g=pick(map,1);assert.deepEqual(ids(g),['UMA-29']);assert.equal(g.tier,0);
});
test('UMA screenshot: two seats are the whole two-seat block UMA-29 + UMA-30',()=>{
 assert.deepEqual(ids(pick(threeTwo('UMA',9,[27,28,29,30]),2)),['UMA-29','UMA-30']);
});
test('UMA (5 free in one row): three seats are the whole three-seat block 26–28',()=>{
 const g=pick(threeTwo('UMA',9,[26,27,28,29,30]),3);assert.deepEqual(ids(g),['UMA-26','UMA-27','UMA-28']);assert.equal(g.tier,0);assert.equal(g.relaxed,false);
});
test('UMA (5 free in one row): four seats are found in that row',()=>{
 const g=pick(threeTwo('UMA',9,[26,27,28,29,30]),4);assert.equal(g.seats.length,4);assert.equal(g.relaxed,false);assert.equal(g.adjacentPairs,2);
});
test('GHA 3+2 screenshot: 2 × 2 on the two-seat side (29, 30 / 34, 35) for four seats',()=>{
 const free=[26,27,28,29,30,31,32,33,34,35,39,40];const map=threeTwo('GHA',8,free);
 const g=pick(map,4);assert.deepEqual(ids(g),['GHA-29','GHA-30','GHA-34','GHA-35']);assert.equal(g.tier,0);
 assert.deepEqual(ids(pick(map,3)),['GHA-26','GHA-27','GHA-28']);assert.deepEqual(ids(pick(map,2)),['GHA-29','GHA-30']);assert.deepEqual(ids(pick(map,1)),['GHA-29']);
});
// GA (screenshot 7): the first row has two seats on each side (GA-1, 2 | 3, 4), then 3+2 rows from GA-5.
const ga=free=>coach('GA',[[[1,2,null],[3,4]],...Array.from({length:7},(_,r)=>[[5*r+5,5*r+6,5*r+7],[5*r+8,5*r+9]])],[0,50,100,210,260],free);
test('GA screenshot: three seats = the free row block 25–27; two seats = 28 + 29',()=>{
 const map=ga([21,22,25,26,27,28,29,30]);
 assert.deepEqual(ids(pick(map,3)),['GA-25','GA-26','GA-27']);assert.deepEqual(ids(pick(map,2)),['GA-28','GA-29']);
 const four=pick(map,4);assert.equal(four.seats.length,4);assert.equal(four.relaxed,false);
});
test('GHA 2+2 screenshot (10 free): 2 × 2 = 23, 22 / 25, 24; never across the wide gap to 28, 29',()=>{
 const map=gha22([21,22,23,24,25,26,27,28,29,30]);
 const g=pick(map,4);assert.deepEqual(ids(g),['GHA-22','GHA-23','GHA-24','GHA-25']);assert.equal(g.tier,0);
 assert.equal(pick(map,2).tier,0);
});
test('GHA 2+2 screenshot (7 free): four seats 21, 22, 24, 25 in rows 6–7 (one pair, close); two seats are a whole two-seat block',()=>{
 const map=gha22([1,2,3,21,22,24,25]);
 const g=pick(map,4);assert.deepEqual(ids(g),['GHA-21','GHA-22','GHA-24','GHA-25']);assert.equal(g.relaxed,false);
 const two=pick(map,2);assert.equal(two.tier,0);assert.equal(two.seats.length,2); // 2,3 (front row) and 25,24 (beside the wide gap) are equally deprioritised
});
test('KHA screenshot: three seats = 19, 20, 21; four = 18 + 19–21; one seat is never the middle seat',()=>{
 const map=kha([18,19,20,21]);
 assert.deepEqual(ids(pick(map,3)),['KHA-19','KHA-20','KHA-21']);
 assert.deepEqual(ids(pick(map,4)),['KHA-18','KHA-19','KHA-20','KHA-21']);
 assert.notEqual(pick(map,1).seats[0].id,'KHA-20');
});
test('reported bug: a pair plus single seats far apart in the same coach is now taken for 3 and 4 seats (rest anywhere)',()=>{
 const map=threeTwo('UMA',9,[3,13,29,30,41]);
 for(const n of [3,4]){const g=pick(map,n);assert.equal(g.seats.length,n);assert.equal(g.relaxed,true);assert.equal(g.maxRows,null);
   assert.ok(['UMA-29','UMA-30'].every(id=>g.seats.some(s=>s.id===id)),'the adjacent pair is part of the group');
   assert.equal(C.familyGroupValid(map,g.seats.map(s=>s.id),g.pair,g.maxRows),true);}
 // Strict rows (opt-in) keeps the old refusal; no pair at all is still refused.
 assert.throws(()=>pick(map,4,{maxRows:2}),/কাছাকাছি সারিতে/);
 assert.throws(()=>pick(threeTwo('UMA',9,[3,13,29,41]),3),/পাশাপাশি/);
});
test('a full group far apart beats a smaller close one; close always beats far for the same count',()=>{
 const far=C.chooseSeatRange(threeTwo('UMA',9,[3,13,29,30,41]),4,2,'family',{maxRows:2,relaxRows:true});assert.equal(far.targetCount,4);assert.equal(far.relaxed,true);
 const close=C.chooseSeatRange(threeTwo('UMA',9,[3,24,25,29,30,41]),4,2,'family',{maxRows:2,relaxRows:true});
 assert.equal(close.relaxed,false);assert.deepEqual(ids(close),['UMA-24','UMA-25','UMA-29','UMA-30']);
});

// ---- engine and coach choice ----
const run=(f,extra={})=>E.create(f.adapter,f.driver).run({...f.plan,mode:'family',...extra});
const settle=p=>p.then(r=>({result:r}),e=>({error:e}));
const sparse=()=>({GA:Array.from({length:25},(_,i)=>[0,13,14,21].includes(i)?'available':'booked')}); // GA-1, GA-14 + GA-15 (a pair), GA-22
test('engine: the reported case selects seats by default and refuses only with strict rows',async()=>{
 const f=fixture({maps:sparse()});const {result,error}=await settle(run(f,{count:3,minCount:3}));assert.ok(result,error?.message);
 assert.equal(result.seats.length,3);assert.ok(result.seats.includes('GA-14')&&result.seats.includes('GA-15'));assert.ok(f.calls.includes('continue'));
 const s=fixture({maps:sparse()});const r=await settle(run(s,{count:3,minCount:3,strictRows:true}));assert.equal(r.error.code,'no_group');assert.ok(!s.calls.some(c=>c.startsWith('seat:')));
});
test('engine: a far-rows group in the first coach gives way to a close group in the next coach',async()=>{
 const f=fixture({maps:{GA:sparse().GA,HA:['booked','available','available','available','booked']}});
 const {result,error}=await settle(run(f,{count:3,minCount:3}));assert.ok(result,error?.message);
 assert.equal(result.coach,'HA');assert.deepEqual(result.seats.slice().sort(),['HA-2','HA-3','HA-4']);
});
test('engine: one seat on the UMA-like row clicks the two-seat side',async()=>{
 const f=fixture({maps:{GA:['booked','booked','booked','booked','booked','booked','available','available','available','available']}});
 const r=await E.create(f.adapter,f.driver).run({...f.plan,count:1,minCount:1,mode:'solo'});assert.deepEqual(r.seats,['GA-9']);
});
