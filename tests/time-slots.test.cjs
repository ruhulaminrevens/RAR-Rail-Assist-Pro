const {test}=require('node:test'),assert=require('node:assert/strict');
const A=require('../extension/site-adapter.js'),E=require('../extension/engine.js'),{slotFixture}=require('./slot-fixture.cjs'),{harness}=require('./harness.cjs');
const run=(f,p={})=>E.create(f.adapter,f.driver).run({...f.plan,...p});
const error=async p=>{try{await p;}catch(e){return e;}throw new Error('Expected rejection');};
const seats=n=>Array(n).fill('available'),seatCalls=f=>f.calls.filter(x=>x.startsWith('seat:'));
const selectSlot=h=>h.document.querySelector('rar-rail-assist').shadowRoot.querySelector('[data-slot="00-06"]').onclick();

test('clock parsing: midnight, noon, 24-hour and Bangla digits; invalid clocks rejected',()=>{
 for(const [text,value] of [['12:00 AM',0],['12:00 PM',720],['1:35 pm',815],['23:59',1439],['০৬:০০ AM',360],['00:15',15]])assert.equal(A.clockMinutes(text),value,text);
 for(const text of ['24:00','0:00 AM','13:00 PM','12:60','20:00 AM','2 PM','02:00 AM arrival'])assert.equal(A.clockMinutes(text),null,text);
});
test('four departure slots use half-open boundaries with no overlap or gap',()=>{
 for(let minute=0;minute<1440;minute++){const matches=A.TIME_SLOTS.filter(s=>A.inTimeSlot(minute,s.id));assert.equal(matches.length,1);assert.equal(matches[0].id,A.TIME_SLOTS[Math.floor(minute/360)].id);}
 for(const n of [-1,1440,NaN,0.5])assert.equal(A.inTimeSlot(n,'00-06'),false);
 assert.equal(A.inTimeSlot(0,'bad'),false);
});
test('timetable dates inherit the journey year, validate dates, and reject conflicting dates',()=>{
 assert.equal(A.timetableDate('24 OCT 12:15 AM','2026-10-24'),'2026-10-24');
 assert.equal(A.timetableDate('২৪ OCT ২০২৬ ১২:১৫ AM','2026-10-24'),'2026-10-24');
 assert.equal(A.timetableDate('2027-01-01 00:15','2027-01-01'),'2027-01-01');
 for(const text of ['31 FEB','24 XYZ','24 OCT 2025 25 OCT 2025'])assert.equal(A.timetableDate(text,'2026-10-24'),'');
});
test('reads boarding departure, not arrival or prior-day origin time, including overnight arrival',()=>{
 const f=slotFixture({url:'https://eticket.railway.gov.bd/booking/train/search?fromcity=Santahar&tocity=Dhaka&doj=24-Oct-2026&class=SNIGDHA',trains:[{id:'772',date:'24 OCT',time:'12:15 AM'},{id:'766',date:'24 OCT',time:'11:25 PM'}]});
 assert.equal(f.adapter.departure('772').minutes,15);assert.equal(f.adapter.departure('766').minutes,1405);
 assert.deepEqual(f.adapter.slotTrains('00-06').eligible.map(x=>x.trainId),['772']);
 assert.deepEqual(f.adapter.slotTrains('18-24').eligible.map(x=>x.trainId),['766']);
});
test('unknown, mismatched-date, ambiguous and origin-only departure evidence never matches a slot',()=>{
 for(const kind of ['missing','wrongdate','ambiguous','origin','nested-origin','two-clocks','invalid']){
  const f=slotFixture({trains:[{id:'771',time:'02:00 AM'}]}),column=f.document.querySelector('.boarding');
  if(kind==='missing')column.querySelector('strong').remove();
  if(kind==='wrongdate')column.querySelector('.date').textContent='24 SEP';
  if(kind==='ambiguous')column.insertAdjacentHTML('afterend','<div><span>Dhaka</span><span>23 SEP</span><strong>03:00 AM</strong></div>');
  if(kind==='origin')column.insertAdjacentHTML('afterbegin','<span>Departs from Origin</span>');
  if(kind==='nested-origin'){const wrap=f.document.createElement('p');column.replaceWith(wrap);wrap.append('Departs from ',column);}
  if(kind==='two-clocks')column.insertAdjacentHTML('beforeend','<span>04:00 AM</span>');
  if(kind==='invalid')column.querySelector('strong').textContent='24:00';
  assert.equal(f.adapter.departure('771').known,false,kind);assert.equal(f.adapter.slotTrains('00-06').eligible.length,0,kind);
 }
});
test('Auto scans all eligible trains/coaches before dispatch and chooses ordinary rows over end rows',async()=>{
 const f=slotFixture({trains:[{id:'771',time:'01:00 AM',maps:{GA:['available','available',...Array(23).fill('booked')],KA:seats(25)}},{id:'705',time:'02:00 AM',maps:{HA:seats(25)}}]});
 const r=await run(f);assert.equal(r.trainId,'771');assert.equal(r.coach,'KA');assert.deepEqual(r.seats,['KA-9','KA-10']);assert.equal(r.timeSlot,'00-06');
 const first=f.calls.findIndex(x=>x.startsWith('seat:'));assert.ok(f.calls.slice(0,first).includes('book:705:SNIGDHA'));assert.ok(f.calls.slice(0,first).includes('coach:771:KA'));assert.equal(f.calls.at(-1),'continue:771');
});
test('a later train with a better row group beats an earlier end-row group',async()=>{
 const f=slotFixture({trains:[{id:'771',time:'01:00 AM',maps:{GA:['available','available',...Array(23).fill('booked')]}},{id:'705',time:'03:00 AM',maps:{HA:seats(25)}}]});
 const r=await run(f);assert.equal(r.trainId,'705');assert.deepEqual(r.seats,['HA-9','HA-10']);
});
test('full requested count on another train beats an authorized reduced group',async()=>{
 const f=slotFixture({trains:[{id:'771',time:'01:00 AM',maps:{GA:['available','available',...Array(23).fill('booked')]}},{id:'705',time:'03:00 AM',maps:{HA:seats(25)}}]});
 const r=await run(f,{count:4,minCount:2});assert.equal(r.trainId,'705');assert.equal(r.targetCount,4);assert.equal(r.reduced,false);
});
test('slot never opens an out-of-window train or a different class; explicit train ignores saved slot',async()=>{
 const f=slotFixture({trains:[{id:'771',time:'06:00 AM',counts:{SNIGDHA:20}},{id:'705',time:'05:59 AM',counts:{SNIGDHA:0,S_CHAIR:20}}]});
 const e=await error(run(f));assert.equal(e.code,'no_group');assert.equal(e.retryable,true);assert.deepEqual(f.calls,[]);
 const g=slotFixture({trains:[{id:'771',time:'06:00 AM'}]});const r=await run(g,{trainId:'771',timeSlot:'00-06'});assert.equal(r.trainId,'771');assert.equal(r.timeSlot,null);
});
test('same quality uses earliest departure even if DOM order differs; never uses another date',async()=>{
 const f=slotFixture({trains:[{id:'771',time:'04:00 AM',maps:{GA:seats(25)}},{id:'705',time:'02:00 AM',maps:{HA:seats(25)}},{id:'799',date:'24 SEP',time:'01:00 AM',maps:{JA:seats(25)}}]});
 const r=await run(f);assert.equal(r.trainId,'705');assert.ok(!f.calls.some(c=>c.includes(':799:')));
});
test('no eligible train or no class produces a retryable pre-click miss',async()=>{
 for(const trains of [[{id:'771',time:'07:00 AM'}],[{id:'771',time:'02:00 AM'}]]){
  const f=slotFixture({trains}),p=trains[0].time==='02:00 AM'?{trip:{...f.plan.trip,className:'AC_B'},className:'AC_B'}:{};
  // Search journey must continue to match the requested class.
  if(p.trip)f.location.search=f.location.search.replace('SNIGDHA','AC_B');
  const e=await error(run(f,p));assert.equal(e.code,'no_group');assert.equal(e.retryable,true);assert.equal(seatCalls(f).length,0);
 }
});
test('winner is read fresh; degrading remembered best group triggers refresh rather than a smaller group',async()=>{
 const f=slotFixture({trains:[{id:'771',time:'01:00 AM',maps:{GA:seats(25)}},{id:'705',time:'03:00 AM',maps:{HA:seats(25)}}],afterBook:({s})=>{if(s.t.id==='705'){const first=f.states.get('771');first.maps.GA=['available','available',...Array(23).fill('booked')];first.render();}}});
 const e=await error(run(f,{count:4,minCount:2}));assert.equal(e.code,'no_group');assert.equal(e.retryable,true);assert.equal(seatCalls(f).length,0);
});
test('departure revalidation at actual seat boundary rejects a newly out-of-slot train',async()=>{
 const f=slotFixture({trains:[{id:'771',time:'01:00 AM'}]}),click=f.driver.click;
 f.driver.click=async(e,guard,before)=>{if(e.dataset.seat)f.document.querySelector('.departure').textContent='08:00 AM';return click(e,guard,before);};
 const e=await error(run(f));assert.equal(e.retryable,true);assert.equal(seatCalls(f).length,0);
});
test('Stop, blockers and a post-click conflict stop Auto without retry',async()=>{
 const stopped=slotFixture();stopped.stop();assert.match((await error(run(stopped))).message,/Stopped/);assert.equal(seatCalls(stopped).length,0);
 const blocked=slotFixture({afterBook:({document})=>document.body.insertAdjacentHTML('beforeend','<div role="dialog">Additional charge</div>')});const b=await error(run(blocked));assert.equal(b.retryable,false);assert.equal(seatCalls(blocked).length,0);
 const conflict=slotFixture({conflict:'GA-10'});const c=await error(run(conflict));assert.equal(c.afterClick,true);assert.equal(c.retryable,false);assert.ok(!conflict.calls.some(x=>x.startsWith('continue:')));
});
test('slot scan respects skipped and XTR coaches; normal specific-train path remains first acceptable',async()=>{
 const f=slotFixture({trains:[{id:'771',maps:{GA:['available','available',...Array(23).fill('booked')],XTR1:seats(25)}},{id:'705',maps:{HA:seats(25)}}]});
 const r=await run(f,{coachSkip:'HA'});assert.equal(r.coach,'GA');assert.ok(!f.calls.some(x=>x.includes('XTR1')));
 const g=slotFixture({trains:[{id:'771',maps:{GA:['available','available',...Array(23).fill('booked')]}},{id:'705',maps:{HA:seats(25)}}]});const old=await run(g,{trainId:'771',backups:[{trainId:'705',className:'SNIGDHA'}]});assert.equal(old.trainId,'771');assert.ok(!g.calls.includes('book:705:SNIGDHA'));
});
test('compact UI moves XTR into more options, replaces manual number with four slots, keeps selected train mode',async()=>{
 const h=await harness({fixture:slotFixture()});assert.equal(h.$('trainNumber'),null);assert.ok(h.$('advancedBox').contains(h.$('includeExtra')));
 assert.equal(h.$('slotBox').hidden,false);assert.equal(h.$('autoRetry').checked,true);assert.equal(h.$('autoRetry').disabled,true);
 assert.equal(h.$('retryLimitLabel').hidden,false);selectSlot(h);assert.match(h.$('preflight').textContent,/Auto 12am–6am/);
 h.choose();assert.equal(h.$('slotBox').hidden,true);assert.equal(h.$('autoRetry').checked,true); // Pro: specific-train retry is on by defaultassert.equal(h.$('autoRetry').disabled,false);assert.equal(h.$('retryLimitLabel').hidden,false);
 h.$('train').value='';h.$('train').onchange();assert.equal(h.$('slotBox').hidden,false);assert.match(h.$('preflight').textContent,/Auto 12am–6am/);assert.equal(h.storage['rarRailAuto2:eticket.railway.gov.bd'].autoRetry,true);
});
test('slot choice is mandatory; no implicit all-day or first-train booking',async()=>{
 const h=await harness({fixture:slotFixture()});await h.$('run').onclick();await h.settle();assert.match(h.$('status').textContent,/চারটি ছাড়ার সময়/);assert.deepEqual(h.calls,[]);assert.ok(!h.messages.some(m=>m.type==='acquire'));
});
test('slot miss refreshes same URL and resumes exact Auto plan across successive page loads',async()=>{
 const f=slotFixture({trains:[{id:'771',time:'02:00 AM',counts:{SNIGDHA:0}}]}),h=await harness({fixture:f});selectSlot(h);await h.$('run').onclick();await h.settle();assert.equal(h.$('phase').textContent,'আবার চেষ্টা');
 await h.advance(3000);assert.equal(h.messages.filter(m=>m.type==='reload').length,1);assert.equal(h.messages.filter(m=>m.type==='assigned').length,0);
 const nav=h.messages.find(m=>m.type==='navigate');assert.equal(nav.plan.trainId,'');assert.equal(nav.plan.timeSlot,'00-06');assert.equal(nav.plan.retry.limit,3600000);assert.equal(nav.plan.retry.attempt,2);assert.equal(nav.plan.refreshAtStart,false);
 const h2=await harness({fixture:slotFixture({trains:[{id:'771',counts:{SNIGDHA:0}}]}),session:h.session,storage:h.storage,documentId:'reload-2',now:Date.parse('2026-09-13T01:59:04Z')});
 await h2.advance(3000);assert.equal(h2.messages.filter(m=>m.type==='reload').length,1);assert.equal(h2.messages.find(m=>m.type==='navigate').plan.retry.attempt,3);
 const h3=await harness({fixture:slotFixture(),session:h2.session,storage:h2.storage,documentId:'reload-3',now:Date.parse('2026-09-13T01:59:08Z')});await h3.settle();
 assert.equal(h3.calls.at(-1),'continue:771',h3.$('status').textContent);assert.match(h3.$('status').textContent,/Auto 12am–6am/);assert.equal(h3.$('train').value,'');assert.ok(!h3.messages.some(m=>m.type==='navigate'));
});
test('Stop during slot retry countdown prevents refresh; hidden retry pauses and resumes safely',async()=>{
 const make=()=>slotFixture({trains:[{id:'771',counts:{SNIGDHA:0}}]});
 const h=await harness({fixture:make()});selectSlot(h);await h.$('run').onclick();await h.settle();await h.$('stop').onclick();await h.advance(5000);assert.ok(!h.messages.some(m=>m.type==='reload'));assert.equal(h.calls.length,0);
 const h2=await harness({fixture:make()});selectSlot(h2);await h2.$('run').onclick();await h2.settle();h2.document.visibilityState='hidden';h2.document.dispatchEvent(new h2.window.Event('visibilitychange'));await h2.settle();await h2.advance(5000);assert.equal(h2.$('phase').textContent,'বিরতি');assert.ok(!h2.messages.some(m=>m.type==='reload'));
 h2.document.visibilityState='visible';h2.document.dispatchEvent(new h2.window.Event('visibilitychange'));await h2.settle();assert.equal(h2.messages.filter(m=>m.type==='reload').length,1);assert.equal(h2.calls.length,0);
});
