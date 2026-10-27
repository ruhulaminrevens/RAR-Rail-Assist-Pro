'use strict';
// Pro v0.9.2: the opt-in "সিট পাওয়ার সম্ভাবনা বাড়ান (flexible)" (user request, 15 Oct 2026, with screenshots of SCHA 2+2
// and AC_S GHA three-seat rows). Front and back rows: never for one seat; for 2–4 seats only as an adjacent pair.
// Four seats with no adjacent pair anywhere: the best four separate seats of the same coach. 2–3 seats still need a pair.
const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../extension/core.js'),E=require('../extension/engine.js'),{fixture}=require('./fixture.cjs'),{harness}=require('./harness.cjs');
const KEY='rarRailAuto2:eticket.railway.gov.bd',W=38,P=55;
function coach(name,rows,cols,free,gaps={}){const out=[];let y=0;rows.forEach((row,r)=>{let c=0;for(const n of row){const x=cols[c++];if(n===null)continue;
  out.push({id:`${name}-${n}`,coach:name,state:free.includes(n)?'available':'blocked',x,y,w:W,h:W});}y+=P+(gaps[r]||0);});return out;}
// Screenshot 1: SCHA 2+2, 55 seats, front row 3 · 2 1, back rows 54 53 · 52 and a lone 55; wide gap after row 7.
const schaRows=[[3,null,2,1],[7,6,5,4],[11,10,9,8],[15,14,13,12],[19,18,17,16],[23,22,21,20],[27,26,25,24],[31,30,29,28],[35,34,33,32],[39,38,37,36],[43,42,41,40],[47,46,45,44],[51,50,49,48],[54,53,null,52],[null,null,null,55]];
const scha=free=>coach('SCHA',schaRows,[0,50,160,210],free,{6:90});
// Screenshot 2: AC_S GHA, one three-seat block per row, numbered right to left, with gaps.
const acs=free=>coach('GHA',[[3,2,1],[6,5,4],[9,8,7],[12,11,10],[15,14,13],[18,17,16],[21,20,19],[24,23,22],[27,26,25]],[0,50,100],free,{1:40,3:40,4:40,5:40,6:40});
const uma=free=>coach('UMA',Array.from({length:9},(_,r)=>[5*r+1,5*r+2,5*r+3,5*r+4,5*r+5]),[0,50,100,210,260],free);
const F={maxRows:2,relaxRows:true,flex:true},N={maxRows:2,relaxRows:true};
const pick=(map,n,o=F)=>C.chooseSeatRange(map,n,n,n===1?'solo':'family',o);
const ids=g=>g.seats.map(s=>s.id).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));

test('1 seat, flexible: never the front or back row; refuses when only those are free',()=>{
 assert.throws(()=>pick(scha([1,2,3,52,53,54,55]),1),/সামনের ও পেছনের সারি/);
 assert.equal(pick(scha([1,2,3,52,53,54,55]),1,N).seats.length,1,'without the option an end-row seat is still taken');
 assert.deepEqual(ids(pick(scha([1,2,55,30]),1)),['SCHA-30']);
});
test('1 seat, flexible: two-seat block, then a window/aisle seat, the middle seat last',()=>{
 assert.deepEqual(ids(pick(uma([12,13,14]),1)),['UMA-14']); // row 3: 11 12 13 | 14 15
 assert.deepEqual(ids(pick(uma([12,13]),1)),['UMA-13']);    // 13 is the aisle-side edge of 11-12-13; 12 is the middle
 assert.deepEqual(ids(pick(uma([12]),1)),['UMA-12']);       // only the middle seat is left: taken
});
test('2 seats, flexible: a front-row pair is allowed; no pair is still refused',()=>{
 assert.deepEqual(ids(pick(scha([1,2]),2)),['SCHA-1','SCHA-2']);
 assert.throws(()=>pick(acs([7,27]),2),/পাশাপাশি/);
});
test('3 seats, flexible: a lone front-row seat is never the third seat; another seat of the coach is',()=>{
 assert.throws(()=>pick(scha([3,30,31]),3));
 assert.equal(pick(scha([3,30,31]),3,N).seats.length,3,'without the option it is taken');
 assert.deepEqual(ids(pick(scha([3,30,31,35]),3)),['SCHA-30','SCHA-31','SCHA-35']);
 assert.throws(()=>pick(acs([7,10,16,22]),3),/পাশাপাশি/,'3 seats still need a pair');
});
test('4 seats, flexible: no adjacent pair anywhere → the best four separate seats, never a lone front/back-row seat',()=>{
 const map=acs([3,7,12,16,22,27]);
 assert.throws(()=>pick(map,4,N),/পাশাপাশি/);
 const g=pick(map,4);assert.equal(g.spread,true);assert.equal(g.seats.length,4);assert.deepEqual(ids(g),['GHA-7','GHA-12','GHA-16','GHA-22']);
 assert.throws(()=>pick(acs([3,7,12,27]),4),/সামনের ও পেছনের সারি ছাড়া/);
});
test('4 seats, flexible: a pair group always comes before separate seats',()=>{
 const g=pick(uma([12,13,22,31,40]),4);assert.ok(!g.spread);assert.ok(['UMA-12','UMA-13'].every(id=>g.seats.some(s=>s.id===id)));
});
test('engine: four separate seats are clicked in one coach and Continue is sent (flexible on); refused when off',async()=>{
 const maps={GA:Array.from({length:30},(_,i)=>[5,12,15,22].includes(i)?'available':'booked')};
 const f=fixture({maps});const r=await E.create(f.adapter,f.driver).run({...f.plan,mode:'family',count:4,minCount:4,flexSeats:true});
 assert.equal(r.spread,true);assert.equal(r.seats.length,4);assert.ok(f.calls.includes('continue'));
 const g=fixture({maps});await assert.rejects(E.create(g.adapter,g.driver).run({...g.plan,mode:'family',count:4,minCount:4}),e=>e.code==='no_group');
});
test('panel: the flexible policy is off by default, saved, and travels in the plan (v1.0 seat policy)',async()=>{
 const h=await harness();assert.equal(h.$('seatPolicy').value,'normal');assert.equal(h.$('flexSeats'),null);
 h.$('seatPolicy').value='flexible';h.$('seatPolicy').onchange();await h.settle();assert.equal(h.storage[KEY].seatPolicy,'flexible');assert.equal(h.storage[KEY].flexSeats,undefined);assert.match(h.$('policyNote').textContent,/৪ সিটে জোড়া না থাকলে/);
 const again=await harness({storage:{[KEY]:h.storage[KEY]}});assert.equal(again.$('seatPolicy').value,'flexible');
 again.choose();await again.$('run').onclick();await again.settle();assert.ok(again.calls.length>0,again.$('status').textContent);
});
