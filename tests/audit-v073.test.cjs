'use strict';
// Pro v0.8.0: exact reproductions from the "RAR Rail Assist Pro v0.7.3 Final Upgrade Audit" (14 Oct 2026) that the
// ported regression suites do not already state verbatim. Each one failed on the reviewed v0.7.3 commit fe77521.
const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../extension/core.js'),{harness}=require('./harness.cjs');

test('F13: irregular-width map keeps a valid pair + next-row seat that the nearest-eight cutoff used to drop',()=>{
 // Audit §14 input, verbatim: KA-1/KA-2 is a valid pair and KA-12 is available in the next row.
 const cols=[0,45,90,195,240,450],free=new Set([1,2,12,13,15,17,19,21,23,25,27]);
 const map=Array.from({length:5},(_,row)=>cols.map((x,col)=>{const n=row*6+col+1;
   return {id:`KA-${n}`,coach:'KA',state:free.has(n)?'available':'blocked',x,y:row*45,w:35,h:35};})).flat();
 const g=C.chooseSeats(map,3,'family',{maxRows:2});
 assert.equal(g.seats.length,3);assert.ok(C.familyGroupValid(map,g.seats.map(s=>s.id),g.pair,2));
 const rows=g.seats.map(s=>s.y/45);assert.ok(Math.max(...rows)-Math.min(...rows)<2,'all three seats within two neighbouring rows');
 assert.ok(g.seats.every(s=>free.has(Number(s.id.slice(3)))),'never a blocked seat');
});

test('F10: contradictory clock samples report their disagreement instead of a ±510 ms band',()=>{
 const r=C.serverOffset([{sent:0,recv:20,date:0},{sent:2000,recv:2020,date:12000}]);
 assert.equal(r.method,'median');
 // The two samples disagree by about 10 s; the stated uncertainty must cover that disagreement.
 assert.ok(r.uncertainty>=10000,`uncertainty ${r.uncertainty}`);
});

test('F10: Arm never runs on a contradictory site-clock estimate; it says the PC clock is used',async()=>{
 let n=0;const dates=[0,12000,0,12000,0,12000];
 const fetch=async()=>{const d=dates[n++%dates.length];return {headers:{get:k=>k.toLowerCase()==='date'?new Date(Date.parse('2026-09-13T01:59:00Z')+d).toUTCString():null}};};
 const h=await harness({fetch});h.choose();h.$('armBox').open=true;h.$('armBox').dispatchEvent(new h.window.Event('toggle'));
 for(let i=0;i<8;i++)await h.advance(200);
 assert.equal(n,6);assert.match(h.$('checklist').textContent,/PC-র ঘড়ি ব্যবহার হবে/);assert.doesNotMatch(h.$('checklist').textContent,/সাইটের ঘড়ি: PC/);
});

test('F09: a normal Run sends no clock request at all',async()=>{
 let n=0;const h=await harness({fetch:async()=>{n++;return {headers:{get:()=>null}};}});h.choose();await h.$('run').onclick();await h.settle();
 assert.equal(n,0);assert.deepEqual(h.calls,['seat:GA-1','seat:GA-2','continue']);
});

test('v0.8.0: Arm never fires before the site clock reaches the release, whatever the sub-second offset',async()=>{
 // The harness starts at 07:59:00 Bangladesh time; release is 08:00:00. The site's Date header has 1 s resolution,
 // so the reading carries an uncertainty; firing at its midpoint could start the Search up to that much early.
 const start=Date.parse('2026-09-13T01:59:00Z'),target=Date.parse('2026-09-13T02:00:00Z');
 for(const skew of [5100,5300,5500,5700,5900]){
   const h=await harness({serverSkew:skew});h.choose();h.$('armBox').open=true;h.$('armBox').dispatchEvent(new h.window.Event('toggle'));
   let elapsed=0;for(let i=0;i<8;i++){await h.advance(200);elapsed+=200;}
   await h.$('arm').onclick();await h.settle();
   const fired=()=>h.messages.some(m=>m.type==='navigate');
   while(!fired()&&elapsed<70000){await h.advance(25);elapsed+=25;}
   assert.ok(fired(),`skew ${skew}: never fired · ${h.$('status').textContent}`);
   const late=start+elapsed+skew-target;
   assert.ok(late>=0,`skew ${skew}: fired ${-late} ms before the site's 08:00:00`);
   assert.ok(late<=1025,`skew ${skew}: fired ${late} ms after release (more than the usable uncertainty)`);
 }
});

// v0.8.1: found on the live site on 14 Oct 2026 (Dhaka → Cox's Bazar, AC_S, 70+ users on the page).
const E=require('../extension/engine.js'),{fixture}=require('./fixture.cjs');
const runE=f=>E.create(f.adapter,f.driver).run({...f.plan,mode:'family'});
const redrawBookNow=(f,times)=>{let n=0;const click=f.driver.click;
  f.driver.click=async(e,guard,before)=>{
    if(e.classList?.contains('book-now-btn')&&n<times){n++;
      const fresh=e.cloneNode(true);
      fresh.addEventListener('click',()=>{f.calls.push('book:SNIGDHA');for(const s of f.document.querySelectorAll('.fare'))s.classList.toggle('active',s===fresh.parentElement);f.document.querySelector('#seatMap').removeAttribute('hidden');});
      e.replaceWith(fresh);}
    return click(e,guard,before);};
  return ()=>n;};

test('v0.8.1: a Book Now that the site redraws just before the click is found again instead of stopping the run',async()=>{
 const f=fixture({open:false}),count=redrawBookNow(f,2);
 const r=await runE(f);
 assert.equal(count(),2);assert.equal(r.seats.length,2);assert.equal(f.calls.filter(c=>c.startsWith('book:')).length,1);
});

test('v0.8.1: a Book Now that keeps changing ends the attempt as retryable, with no seat clicked',async()=>{
 const f=fixture({open:false});redrawBookNow(f,99);
 const e=await runE(f).then(()=>null,x=>x);
 assert.equal(e.code,'not_ready');assert.equal(e.retryable,true);assert.ok(!e.afterClick);
 assert.ok(!f.calls.some(c=>c.startsWith('seat:')));
});

test('v0.8.2 (audit F01): a first seat click the site never confirms stops for the user, even with nothing selected',async()=>{
 const f=fixture(),click=f.driver.click;
 f.driver.click=async(e,guard,before)=>{if(e.dataset?.seat){guard?.();before?.();f.calls.push('ignored:'+e.dataset.seat);return;}return click(e,guard,before);};
 const t0=f.driver.now(),e=await runE(f).then(()=>null,x=>x);
 assert.equal(e.code,'ack_unknown');assert.equal(e.retryable,false);assert.equal(e.afterClick,true);
 assert.match(e.message,/Seat Details-এ এখনো কোনো সিট নেই/);
 assert.ok(f.driver.now()-t0>=20000,'waited the full confirmation time, not 8 s');
});

test('when an earlier seat is already selected, a missing confirmation still stops without retry',async()=>{
 const f=fixture(),click=f.driver.click;let seats=0;
 f.driver.click=async(e,guard,before)=>{if(e.dataset?.seat&&++seats===2){guard?.();before?.();return;}return click(e,guard,before);};
 const e=await runE(f).then(()=>null,x=>x);
 assert.equal(e.code,'ack_unknown');assert.equal(e.afterClick,true);assert.equal(e.retryable,false);assert.match(e.message,/Seat Details-এ আছে: GA-1/);
});
