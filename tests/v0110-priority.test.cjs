'use strict';
// Pro v0.11.0: the seat order the user asked for on 28 Dec 2026, on the coaches of the screenshots sent with it.
// Together first; the front and last rows and the facing rows in the middle come last; 2 = a pair, 3 = a block of three,
// 4 = two pairs or a block of three plus one; the middle of each half first; in AC_S and AC_B the same cabin first.
const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../extension/core.js'),E=require('../extension/engine.js'),{fixture}=require('./fixture.cjs');
const W=33,P=43,GAP=86;
// rows of seat numbers; gapAfter: rows followed by a wide gap
function coach(name,rows,cols,free,gapAfter){let y=0;return rows.flatMap((row,r)=>{const at=y;y+=gapAfter.includes(r+1)?GAP:P;
  return row.map((n,i)=>({id:`${name}-${n}`,coach:name,state:free==='all'||free.includes(n)?'available':'booked',x:cols[i],y:at,w:W,h:W}));});}
const five=count=>Array.from({length:count},(_,r)=>[1,2,3,4,5].map(i=>r*5+i));
const ga=free=>coach('GA',five(16),[0,43,86,173,216],free,[8]);           // 3 + 2, facing rows 36–40 and 41–45
const scha=free=>coach('SCHA',five(21),[0,43,130,173,216],free,[11]);     // 2 + 3, facing rows 51–55 and 56–60
const wide=(count,perRow)=>Array.from({length:count},(_,r)=>Array.from({length:perRow},(_,i)=>r*perRow+i+1));
const acs4=free=>coach('KHA',wide(9,4),[0,43,86,129],free,[2,3,5,6,7]);   // AC_S, cabins 1–8 · 9–12 · 13–20 · 21–24 · 25–28 · 29–36
const acs3=free=>coach('GA',wide(11,3),[0,43,86],free,[2,4,5,6,7,9]);     // cabins 1–6 · 7–12 · 13–15 · 16–18 · 19–21 · 22–27 · 28–33
const acb=free=>coach('KHA',wide(9,2),[0,43],free,[1,3,4,5,6,8]);         // AC_B, cabins 1–2 · 3–6 · 7–8 · 9–10 · 11–12 · 13–16 · 17–18
const pick=(map,n)=>C.chooseSeatRange(map,n,n,n===1?'solo':'family',{maxRows:2,relaxRows:true});
const nums=g=>g.seats.map(s=>Number(s.id.split('-')[1])).sort((a,b)=>a-b);

test('SCHA screenshot: the marked row 61–65 comes before the facing rows',()=>{
  const map=scha([51,52,53,54,55,56,57,58,59,60,61,62,63,64,65]);
  assert.deepEqual(nums(pick(map,2)),[61,62]);assert.deepEqual(nums(pick(map,3)),[63,64,65]);
  const four=pick(map,4);assert.ok(nums(four).every(n=>n>=61),'a block of three plus one, or two pairs, all in the marked row');
  assert.equal(four.relaxed,false);assert.ok([61,62].includes(nums(pick(map,1))[0]));
});
test('GA screenshot: with every seat free no marked row is used, and the seats are in the middle of a half',()=>{
  const marked=[1,2,3,4,5,36,37,38,39,40,41,42,43,44,45,76,77,78,79,80];
  for(const n of [1,2,3,4]){const got=nums(pick(ga('all'),n));assert.equal(got.length,n);
    assert.ok(got.every(s=>!marked.includes(s)&&(s>=16&&s<=25||s>=56&&s<=65)),`${n}: ${got}`);}
  assert.deepEqual(nums(pick(ga('all'),4)).map(s=>s%5),[4,0,4,0],'two pairs, one behind the other');
});
test('the marked rows are still used when nothing else is free',()=>{
  assert.deepEqual(nums(pick(ga([39,40]),2)),[39,40]);assert.deepEqual(nums(pick(ga([76,77,78]),3)),[76,77,78]);
});
test('two adjacent seats of a three-seat block come before a pair in a marked row',()=>{
  assert.deepEqual(nums(pick(ga([4,5,39,40,26,27]),2)),[26,27]);
});
test('AC_S screenshot: 17–20 or 22–24 in one cabin, never split over two when one holds the family',()=>{
  const map=acs4([17,18,19,20,22,23,24]);
  assert.deepEqual(nums(pick(map,4)),[17,18,19,20]);assert.deepEqual(nums(pick(map,3)),[22,23,24]);
  assert.ok(nums(pick(map,2)).every(n=>n>=22),'the smaller cabin: fewer strangers');
  assert.equal(pick(map,4).cabins,1);
});
test('AC_S with three seats a row: three take a small cabin, four stay in one cabin',()=>{
  assert.ok([13,16,19].includes(nums(pick(acs3('all'),3))[0]));
  const map=acs3([9,10,11,12,13,14,15]);
  const g=pick(map,4);assert.equal(g.cabins,1);assert.deepEqual(nums(g),[9,10,11,12]);
});
test('AC_B: two take a cabin for two, four take a cabin for four',()=>{
  assert.ok([[7,8],[9,10],[11,12]].some(c=>c.join()===nums(pick(acb('all'),2)).join()));
  assert.ok([[3,4,5,6],[13,14,15,16]].some(c=>c.join()===nums(pick(acb('all'),4)).join()));
  assert.equal(pick(acb([7,8,9,10]),4).cabins,2,'two neighbouring cabins only when no cabin holds four');
  assert.throws(()=>pick(acb([10,12]),2),/পাশাপাশি/);
});
test('an open coach with one gap is not a cabin coach',()=>assert.equal(pick(scha('all'),4).cabins,1));
test('a full coach is judged quickly',()=>{
  const map=scha('all'),from=process.hrtime.bigint();for(let i=0;i<5;i++)pick(map,4);
  assert.ok(Number(process.hrtime.bigint()-from)/5e6<150);
});
