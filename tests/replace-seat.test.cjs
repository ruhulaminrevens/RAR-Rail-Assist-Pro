// A later seat goes to someone else while earlier seats are held: the group is completed in the same coach.
const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../extension/core.js'),E=require('../extension/engine.js'),{fixture}=require('./fixture.cjs');
// 2 + 2 seats a row; ids by number. `state` maps a number to its state, the rest are booked.
const map=(state,rows=8)=>Array.from({length:rows*4},(_,i)=>({id:`GA-${i+1}`,coach:'GA',state:state[i+1]||'blocked',x:(i%4)*50+(i%4>1?40:0),y:Math.floor(i/4)*46,w:44,h:36}));
const ids=r=>r&&r.seats.map(s=>s.id);
const free=(...n)=>Object.fromEntries(n.map(k=>[k,'available']));
test('two seats: only a free neighbour completes a held seat',()=>{
 assert.deepEqual(ids(C.completeGroup(map({...free(10,15),9:'selected'}),['GA-9'],2)),['GA-10']);
 assert.equal(C.completeGroup(map({...free(15,16),9:'selected'}),['GA-9'],2),null);
 assert.equal(C.completeGroup(map({...free(10),9:'selected'}),['GA-9'],2,{skip:new Set(['GA-10'])}),null);
});
test('three or four seats: a pair in the group, nearest seats first, row limit respected',()=>{
 const held=['GA-9','GA-10'],state={9:'selected',10:'selected',...free(14,22,23)};
 assert.deepEqual(ids(C.completeGroup(map(state),held,3)),['GA-14']);
 assert.deepEqual(ids(C.completeGroup(map(state),held,4)),['GA-14','GA-22']);
 assert.equal(C.completeGroup(map(state),held,4,{maxRows:2}),null);
 assert.deepEqual(ids(C.completeGroup(map({9:'selected',...free(15,19,20)}),['GA-9'],3)).sort(),['GA-19','GA-20'],'one held single needs a pair elsewhere');
});
test('front and back rows only with flex; nothing missing returns an empty list',()=>{
 const state={5:'selected',6:'selected',...free(1)};
 assert.equal(C.completeGroup(map(state),['GA-5','GA-6'],3),null);
 assert.deepEqual(ids(C.completeGroup(map(state),['GA-5','GA-6'],3,{flex:true})),['GA-1']);
 assert.deepEqual(ids(C.completeGroup(map(state),['GA-5','GA-6'],2)),[]);
});
// The site marks a sent seat request_pending, then answers; the seats in `lose` go to someone else.
function site(f,lose,message){
 const events=[],sleep=f.driver.sleep,click=f.driver.click;
 f.driver.sleep=async ms=>{await sleep(ms);for(const e of events)if(!e.done&&e.at<=f.driver.now()){e.done=true;e.fn();}};
 f.driver.click=async(e,guard,before)=>{
  const id=e.dataset?.seat;if(!id)return click(e,guard,before);
  guard?.();before?.();f.calls.push(`sent:${id}`);e.classList.add('request_pending');
  events.push({at:f.driver.now()+200,fn:()=>{const b=f.document.querySelector(`[data-seat="${id}"]`);b.classList.remove('request_pending');
   if(!lose.includes(id))return b.click();
   b.className='seat booked seat-booked';b.dataset.bg='rgb(252, 192, 12)';
   if(message)b.closest('article').insertAdjacentHTML('beforeend',`<div class="form-error">${message}</div>`);}});
 };
}
const run=(f,extra)=>E.create(f.adapter,f.driver).run({...f.plan,mode:'family',...extra}).then(result=>({result}),error=>({error}));
const all=n=>Array.from({length:n},()=>'available');
test('engine: the lost third seat is replaced, held seats stay, and Continue goes once with the full count',async()=>{
 const probe=fixture({official:true,maps:{GA:all(25)}});site(probe,[]);
 const plan=(await run(probe,{count:3,minCount:3})).result.seats,third=plan[2];
 const f=fixture({official:true,maps:{GA:all(25)}});site(f,[third]);
 const {result,error}=await run(f,{count:3,minCount:3});assert.ok(result,error?.message);
 assert.equal(result.seats.length,3);assert.ok(!result.seats.includes(third));assert.deepEqual(result.seats.slice(0,2),plan.slice(0,2));
 assert.equal(f.calls.filter(c=>c===`sent:${third}`).length,1,'the lost seat is not asked for again');
 assert.equal(f.calls.filter(c=>c==='continue').length,1);
});
test('engine: when nothing completes the group, a permitted smaller count continues, otherwise the user decides',async()=>{
 const maps={GA:['blocked','available','available','blocked','blocked','blocked','available','available','available','blocked',...Array(15).fill('blocked')].map(s=>s==='blocked'?'booked':s)};
 const probe=fixture({official:true,maps});site(probe,[]);const plan=(await run(probe,{count:3,minCount:3})).result.seats;
 const less=fixture({official:true,maps});site(less,[plan[2],'GA-2','GA-3']);
 const ok=await run(less,{count:3,minCount:2,strictRows:true});assert.ok(ok.result,ok.error?.message);assert.equal(ok.result.targetCount,2);assert.equal(ok.result.reduced,true);
 const full=fixture({official:true,maps});site(full,[plan[2],'GA-2','GA-3']);
 const stop=await run(full,{count:3,minCount:3,strictRows:true});
 assert.equal(stop.error.code,'seat_refused');assert.equal(stop.error.retryable,false);assert.ok(!full.calls.includes('continue'));
});
test('engine: a refusal that names a limit is never answered with another seat',async()=>{
 const probe=fixture({official:true,maps:{GA:all(25)}});site(probe,[]);const third=(await run(probe,{count:3,minCount:3})).result.seats[2];
 const f=fixture({official:true,maps:{GA:all(25)}});site(f,[third],'Too many requests');
 const {error}=await run(f,{count:3,minCount:3});
 assert.equal(error.code,'seat_refused');assert.equal(f.calls.filter(c=>c.startsWith('sent:')).length,3);
});
