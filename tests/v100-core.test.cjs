'use strict';
// v1.0.0-beta.1: pure helpers for the seat policy, bounded adaptive retry and the seat explanation.
const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../extension/core.js');

test('seat policy flags: strict / normal / flexible map onto the proven engine flags; unknown = normal',()=>{
 assert.deepEqual(C.policyFlags('strict'),{seatPolicy:'strict',strictRows:true,flexSeats:false});
 assert.deepEqual(C.policyFlags('normal'),{seatPolicy:'normal',strictRows:false,flexSeats:false});
 assert.deepEqual(C.policyFlags('flexible'),{seatPolicy:'flexible',strictRows:false,flexSeats:true});
 assert.deepEqual(C.policyFlags('both'),C.policyFlags('normal'));assert.deepEqual(C.policyFlags(undefined),C.policyFlags('normal'));
});
test('migration of v0.9.x preferences: never both flags; contradictory legacy flags require a review',()=>{
 assert.deepEqual(C.migratePolicy({}),{seatPolicy:'normal',policyReview:false});
 assert.deepEqual(C.migratePolicy({strictRows:true}),{seatPolicy:'strict',policyReview:false});
 assert.deepEqual(C.migratePolicy({flexSeats:true}),{seatPolicy:'flexible',policyReview:false});
 assert.deepEqual(C.migratePolicy({strictRows:true,flexSeats:true}),{seatPolicy:null,policyReview:true});
 // an explicit v1.0 choice wins over leftovers, and the migration is idempotent
 assert.deepEqual(C.migratePolicy({seatPolicy:'flexible',strictRows:true,flexSeats:true}),{seatPolicy:'flexible',policyReview:false});
 const once=C.migratePolicy({strictRows:true,flexSeats:true});assert.deepEqual(C.migratePolicy(once),once);
 assert.deepEqual(C.migratePolicy({seatPolicy:'bogus',strictRows:true}),{seatPolicy:'strict',policyReview:false});
 assert.deepEqual(C.migratePolicy(null),{seatPolicy:'normal',policyReview:false});
});
test('retry limit: 10/30/60/90/120 minutes; unlimited (0) and anything else becomes the 60-minute default',()=>{
 for(const v of [10,30,60,90,120])assert.equal(C.retryLimitMinutes(v),v);
 for(const v of [0,'0',-1,5,121,240,null,undefined,'x'])assert.equal(C.retryLimitMinutes(v),60);
 assert.equal(C.retryLimitMinutes('90'),90);
});
test('adaptive delay: never below the chosen interval, never above 15 s, grows only when slow and returns when normal',()=>{
 for(const every of [2000,3000,5000,10000]){
  let d=C.retryDelay(every,undefined,false);assert.equal(d,every);
  const seen=[];for(let i=0;i<10;i++){d=C.retryDelay(every,d,true);seen.push(d);assert.ok(d>=every&&d<=15000,`${every}: ${d}`);}
  assert.equal(seen.at(-1),15000);for(let i=1;i<seen.length;i++)assert.ok(seen[i]>=seen[i-1]);
  for(let i=0;i<12;i++){const n=C.retryDelay(every,d,false);assert.ok(n<=d&&n>=every);d=n;}
  assert.equal(d,every,'back to the chosen interval');
 }
 assert.equal(C.retryDelay(3000,3000,true),4500);assert.equal(C.retryDelay(3000,15000,false),9000);
 // hostile inputs stay inside the bounds
 assert.equal(C.retryDelay(0,0,false),3000);assert.equal(C.retryDelay(1000,0,false),2000);assert.equal(C.retryDelay(999999,999999,true),15000);assert.equal(C.retryDelay(3000,1e9,true),15000);
 assert.equal(C.retryDelay(3000,500,false),3000);assert.equal(C.retryDelay('abc',NaN,true),4500);
});
test('explanation: coach, seats, pair, row situation, fallback reason and policy, one fact per line',()=>{
 const fam=C.explainSeats({coach:'GHA',seats:['GHA-29','GHA-30','GHA-34','GHA-35'],pair:['GHA-29','GHA-30'],tier:0,relaxed:false,requestedCount:4},'normal');
 assert.deepEqual(fam,['বগি GHA · সিট GHA-29, GHA-30, GHA-34, GHA-35','পাশাপাশি জোড়া: GHA-29 + GHA-30','বগির নিজের block অনুযায়ী, একই বা পাশের সারিতে।','সিটের নীতি: স্বাভাবিক']);
 const far=C.explainSeats({coach:'UMA',seats:['UMA-3','UMA-29','UMA-30'],pair:['UMA-29','UMA-30'],tier:1,relaxed:true,requestedCount:4},'normal');
 assert.match(far.join('\n'),/অন্য সারিতে/);assert.match(far.join('\n'),/চাওয়া 4টি, পাওয়া 3টি/);
 assert.match(C.explainSeats({coach:'GA',seats:['GA-1','GA-9','GA-14','GA-22'],pair:[],spread:true,relaxed:true,requestedCount:4},'flexible').join('\n'),/আলাদা সিট[\s\S]*নমনীয়/);
 assert.deepEqual(C.explainSeats({coach:'UMA',seats:[{id:'UMA-29'}],tier:0,requestedCount:1},'strict'),['বগি UMA · সিট UMA-29','জোড়া-পাশের সিট (২-সিটের block থেকে)','সিটের নীতি: কড়া (১ সিটে স্বাভাবিকের মতো)']);
 assert.deepEqual(C.explainSeats(null),[]);assert.deepEqual(C.explainSeats({seats:[]}),[]);
});
test('slow attempt: page load > 6 s, train/class > 4 s (or > 4 s before reaching it), or a busy seat request',()=>{
 assert.equal(C.attemptSlow({}),false);assert.equal(C.attemptSlow(null),false);
 assert.equal(C.attemptSlow({bootMs:6500}),true);assert.equal(C.attemptSlow({bootMs:5000,trainMs:3000}),false);
 assert.equal(C.attemptSlow({trainMs:4100}),true);assert.equal(C.attemptSlow({trainMs:900,totalMs:20000}),false);
 assert.equal(C.attemptSlow({trainMs:null,totalMs:4500}),true);assert.equal(C.attemptSlow({code:'site_busy'}),true);
});
