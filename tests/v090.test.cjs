'use strict';
// Pro v0.9.0: the site's own seat-request lifecycle (request_pending / seat-disabled / verification token, read from the
// public bundle on 14 Oct 2026) and Live Watch on an open seat map. Synthetic DOM; the live site was not driven.
const {test}=require('node:test'),assert=require('node:assert/strict');
const E=require('../extension/engine.js'),TM=require('../extension/timing.js'),{fixture}=require('./fixture.cjs'),{harness}=require('./harness.cjs');
const KEY='rarRailAuto2:eticket.railway.gov.bd';
const settleRun=p=>p.then(r=>({result:r}),e=>({error:e}));
const reloaded=h=>h.messages.some(m=>['assigned','reload'].includes(m.type));
const recorder=f=>TM.create({hrnow:()=>f.driver.now(),wallNow:()=>0});
const marks=(rec,name)=>rec.snapshot().marks.filter(m=>m.name===name);
// Site events in driver time: the engine's waits advance the fixture clock through driver.sleep.
function site(f){
  const events=[],sleep=f.driver.sleep;
  f.driver.sleep=async ms=>{await sleep(ms);const now=f.driver.now();for(const ev of events)if(!ev.done&&ev.at<=now){ev.done=true;ev.fn();}};
  return {later:(ms,fn)=>events.push({at:f.driver.now()+ms,fn})};
}
/* A seat click handled like the official site: the seat is marked request_pending at once, then the reserve answer
   arrives after `ms`: 'select' (selected), 'refuse' (pending cleared, seat still free), 'taken' (pending cleared, seat
   booked), or 'ignore' (the click is not taken at all: no pending mark). steps: {seatId:[[kind,ms],...]}. */
function reserve(f,s,steps={}){
  const click=f.driver.click;
  f.driver.click=async(e,guard,before)=>{
    const id=e.dataset?.seat;if(!id)return click(e,guard,before);
    guard?.();before?.();f.calls.push(`sent:${id}@${f.driver.now()}`);
    const [kind,ms]=(steps[id]||[]).shift()||['select',200];
    if(kind==='ignore')return;
    e.classList.add('request_pending');
    s.later(ms,()=>{const b=f.document.querySelector(`[data-seat="${id}"]`);b.classList.remove('request_pending');
      if(kind==='select')b.click();
      else if(kind==='taken'){b.className='seat booked seat-booked';b.dataset.bg='rgb(252, 192, 12)';}});
  };
}
const sent=f=>f.calls.filter(c=>c.startsWith('sent:')).map(c=>c.slice(5).split('@')[0]);
const run=(f,extra={})=>E.create(f.adapter,f.driver).run({...f.plan,mode:'family',...extra});

// ---- adapter ----
test('adapter: request_pending / seat-disabled / seat-in-progress are read from the official seat button',()=>{
 const f=fixture({official:true});
 const b=f.document.querySelector('[data-seat="GA-1"]');b.classList.add('request_pending');
 f.document.querySelector('[data-seat="GA-2"]').classList.add('seat-disabled');
 const s=f.adapter.seats('771'),x=id=>s.items.find(i=>i.id===id);
 assert.equal(x('GA-1').pending,true);assert.equal(x('GA-1').state,'blocked');assert.equal(x('GA-1').marked,true);
 assert.equal(x('GA-2').siteDisabled,true);assert.equal(x('GA-2').state,'blocked');
 assert.equal(x('GA-4').pending,false);assert.equal(x('GA-4').state,'available');assert.equal(s.counts.pending,1);
 const plain=fixture().adapter.seats('771').items[0];assert.equal(plain.marked,false);assert.equal(plain.pending,false);
});
test('adapter: tokenReady is true with any enabled BOOK NOW, false when all are disabled, unknown with none',()=>{
 const f=fixture();assert.equal(f.adapter.tokenReady().state,true);
 const all=[...f.document.querySelectorAll('.book-now-btn')];all.forEach(b=>b.disabled=true);
 assert.deepEqual(f.adapter.tokenReady(),{state:false,enabled:0,disabled:all.length});
 all[1].disabled=false;assert.equal(f.adapter.tokenReady().state,true);
 all.forEach(b=>b.remove());assert.equal(f.adapter.tokenReady().state,null);
});

// ---- pre-click gate ----
test('gate: no seat click while the site has no verification token (all BOOK NOW disabled); clicks once it is back',async()=>{
 const f=fixture({official:true}),s=site(f),rec=recorder(f);f.driver.timing=rec;reserve(f,s);
 const all=[...f.document.querySelectorAll('.book-now-btn')];all.forEach(b=>b.disabled=true);
 s.later(1500,()=>{all[2].disabled=false;});
 const {result,error}=await settleRun(run(f));assert.ok(result,error?.message);
 assert.equal(result.seats.length,2);
 const first=f.calls.find(c=>c.startsWith('sent:'));assert.ok(Number(first.split('@')[1])>=1500,first);
 const g=marks(rec,'seat_gate');assert.ok(g.length>=1);assert.ok(g[0].meta.waited_ms>=1500);assert.equal(g[0].meta.token,true);
});
test('gate: a token that never returns ends the attempt before any seat click, retryable',async()=>{
 const f=fixture({official:true}),s=site(f);reserve(f,s);
 for(const b of f.document.querySelectorAll('.book-now-btn'))b.disabled=true;
 const {error}=await settleRun(run(f));
 assert.equal(error.code,'not_ready');assert.equal(error.retryable,true);assert.ok(!error.afterClick);
 assert.match(error.message,/verification token/);assert.deepEqual(sent(f),[]);
});
test('gate: another seat request of the site in flight (the user clicked) is waited out first',async()=>{
 const f=fixture({official:true}),s=site(f),rec=recorder(f);f.driver.timing=rec;reserve(f,s);
 const other=f.document.querySelector('[data-seat="GA-7"]');other.classList.add('request_pending');
 s.later(1000,()=>other.classList.remove('request_pending'));
 const {result,error}=await settleRun(run(f));assert.ok(result,error?.message);
 assert.ok(Number(f.calls.find(c=>c.startsWith('sent:')).split('@')[1])>=1000);
 assert.ok(marks(rec,'seat_gate')[0].meta.waited_ms>=1000);
});

// ---- after the click ----
test('lifecycle: the site refuses the first seat (pending → cleared, still free): same map, chosen again, no reload',async()=>{
 const f=fixture({official:true}),s=site(f),rec=recorder(f);f.driver.timing=rec;reserve(f,s,{'GA-1':[['refuse',400]]});
 const {result,error}=await settleRun(run(f));assert.ok(result,error?.message);
 assert.equal(result.seats.length,2);assert.equal(sent(f).filter(x=>x==='GA-1').length,2);
 assert.equal(marks(rec,'seat_refused')[0].meta.outcome,'refused');assert.equal(marks(rec,'seat_refused')[0].meta.nothing_held,true);
 assert.equal(marks(rec,'replan').length,1);assert.ok(!f.calls.some(c=>c.startsWith('book:')),'no new BOOK NOW');
});
test('lifecycle: the first seat is taken meanwhile (pending → booked): another group from the same map',async()=>{
 const f=fixture({official:true}),s=site(f);reserve(f,s,{'GA-1':[['taken',300]]});
 const {result,error}=await settleRun(run(f));assert.ok(result,error?.message);
 assert.ok(!result.seats.includes('GA-1'));assert.equal(sent(f).filter(x=>x==='GA-1').length,1);assert.equal(result.seats.length,2);
});
test('lifecycle: a later seat refused while an earlier one is held stops for the user, never retried',async()=>{
 const f=fixture({official:true}),s=site(f);reserve(f,s,{'GA-2':[['refuse',300]]});
 const {error}=await settleRun(run(f));
 assert.equal(error.code,'seat_refused');assert.equal(error.retryable,false);assert.equal(error.afterClick,true);assert.equal(error.safeAfterClick,false);
 assert.match(error.message,/GA-1/);assert.deepEqual(f.calls.filter(c=>c==='continue'),[]);
});
test('lifecycle: refused again and again: bounded re-choices, then a retryable miss with nothing held',async()=>{
 const f=fixture({official:true}),s=site(f),rec=recorder(f);f.driver.timing=rec;
 reserve(f,s,{'GA-1':Array.from({length:6},()=>['refuse',200])});
 const {error}=await settleRun(run(f));
 assert.equal(error.code,'seat_refused');assert.equal(error.safeAfterClick,true);assert.equal(error.retryable,true);
 assert.equal(sent(f).length,3);assert.equal(marks(rec,'replan').length,2);
});
test('lifecycle: a click the site never took (no pending mark, still free) is sent once more',async()=>{
 const f=fixture({official:true}),s=site(f),rec=recorder(f);f.driver.timing=rec;reserve(f,s,{'GA-1':[['ignore']]});
 const {result,error}=await settleRun(run(f));assert.ok(result,error?.message);
 assert.equal(sent(f).filter(x=>x==='GA-1').length,2);assert.equal(marks(rec,'seat_click_ignored').length,1);
 const [a,b]=f.calls.filter(c=>c.startsWith('sent:GA-1')).map(c=>Number(c.split('@')[1]));assert.ok(b-a>=1500,`${b-a}`);
});
test('lifecycle: without the official class vocabulary a silent click is never sent again',async()=>{
 const f=fixture(),s=site(f);reserve(f,s,{'GA-1':[['ignore']]});
 const {error}=await settleRun(run(f));
 assert.equal(error.code,'ack_unknown');assert.equal(error.retryable,false);assert.deepEqual(sent(f),['GA-1']);
});
test('lifecycle: a request still pending after 20 s is the user\'s step, with the pending state named',async()=>{
 const f=fixture({official:true}),s=site(f);reserve(f,s,{'GA-1':[['select',25000]]});
 const {error}=await settleRun(run(f));
 assert.equal(error.code,'ack_unknown');assert.equal(error.retryable,false);assert.match(error.message,/request সাইটে এখনো চলছে/);
 assert.deepEqual(sent(f),['GA-1']);
});
test('panel: a first seat refused beyond the bound ends the attempt and Auto Retry searches again',async()=>{
 const f=fixture({official:true,pending:['GA-1','GA-2','GA-4','GA-5','GA-6','GA-7']});
 const h=await harness({fixture:f,storage:{[KEY]:{autoRetry:true,watch:0}}});h.choose();
 await h.$('run').onclick();
 for(let i=0;i<60&&!reloaded(h);i++){await h.advance(200);for(const b of h.document.querySelectorAll('.request_pending'))b.classList.remove('request_pending');}
 assert.equal(reloaded(h),true,h.$('status').textContent);
 assert.equal(h.calls.filter(c=>c.startsWith('seat:')).length,3);assert.ok(!h.calls.includes('continue'));
});

// ---- Live Watch ----
const sparse=()=>({GA:['available','booked','booked','booked','available','booked']});
test('watch: an open map without a group is watched in place; a released seat is taken without a new Search',async()=>{
 const maps=sparse(),f=fixture({maps,official:true}),s=site(f),rec=recorder(f);f.driver.timing=rec;reserve(f,s);
 let ext=0;f.driver.extendDeadline=ms=>{ext=ms;};
 s.later(5000,()=>{maps.GA[1]='available';f.render();});
 const {result,error}=await settleRun(run(f,{watchMs:30000}));assert.ok(result,error?.message);
 assert.deepEqual(result.seats.sort(),['GA-1','GA-2']);assert.equal(ext,60000);
 const hit=marks(rec,'watch_hit');assert.equal(hit.length,1);assert.ok(hit[0].meta.ms>=5000&&hit[0].meta.ms<7000,JSON.stringify(hit[0].meta));
 assert.equal(f.calls.filter(c=>c.startsWith('book:')).length,0);
});
test('watch: the window ends with a retryable no-click miss, and the export stays small',async()=>{
 const f=fixture({maps:sparse(),official:true}),rec=recorder(f);f.driver.timing=rec;
 const {error}=await settleRun(run(f,{watchMs:30000}));
 assert.equal(error.code,'no_group');assert.equal(error.retryable,true);assert.match(error.message,/নজর রাখা হয়েছে/);
 assert.ok(f.driver.now()>=30000&&f.driver.now()<33000,String(f.driver.now()));
 const end=marks(rec,'watch_ended')[0].meta;assert.equal(end.outcome,'window');assert.ok(end.passes>=20,JSON.stringify(end));
 assert.ok(rec.snapshot().marks.length<45,`${rec.snapshot().marks.length} marks`);assert.ok(rec.snapshot().waits.length<12);
 assert.ok(!f.calls.some(c=>/^(seat|sent|book):/.test(c)));
});
test('watch: off (0) keeps the immediate miss',async()=>{
 const f=fixture({maps:sparse()});const {error}=await settleRun(run(f,{watchMs:0}));
 assert.equal(error.code,'no_group');assert.ok(f.driver.now()<3000);assert.doesNotMatch(error.message,/নজর/);
});
test('watch: never when no map was reached (the card shows no online ticket)',async()=>{
 const f=fixture({open:false,classBoxes:{SNIGDHA:{total:0}}});
 const {error}=await settleRun(run(f,{watchMs:30000}));
 assert.equal(error.code,'no_group');assert.ok(f.driver.now()<3000,String(f.driver.now()));
});
test('watch: never when two maps were reached (a backup was opened): a fresh Search covers both',async()=>{
 const f=fixture({maps:sparse()});
 const {error}=await settleRun(run(f,{watchMs:30000,backups:[{trainId:'771',className:'S_CHAIR'}]}));
 assert.equal(error.code,'no_group');assert.ok(f.driver.now()<5000,String(f.driver.now()));
});
test('watch: the map closed by the site ends the watch at once; Stop ends it too',async()=>{
 const f=fixture({maps:sparse()}),s=site(f);s.later(3000,()=>f.document.querySelector('#seatMap').setAttribute('hidden',''));
 const {error}=await settleRun(run(f,{watchMs:30000}));
 assert.equal(error.code,'no_group');assert.match(error.message,/বন্ধ হয়ে গেছে/);assert.ok(f.driver.now()<6000);
 const g=fixture({maps:sparse()}),t=site(g);t.later(2000,()=>g.stop());
 const r=await settleRun(run(g,{watchMs:30000}));assert.match(r.error.message,/Stopped/);
});
test('panel: Live Watch shows its own phase, does not reload while watching, then Auto Retry searches again',async()=>{
 const f=fixture({maps:sparse()});
 const h=await harness({fixture:f,storage:{[KEY]:{autoRetry:true,watch:15,retryEvery:3}}});h.choose();
 await h.$('run').onclick();await h.advance(1500);
 assert.equal(h.$('phase').textContent,'নজর রাখছি');assert.match(h.$('status').textContent,/খোলা map-এ নজর রাখছি/);
 for(let i=0;i<12;i++)await h.advance(1000);
 assert.equal(reloaded(h),false,'no Search while watching');
 for(let i=0;i<8;i++)await h.advance(1000);
 assert.equal(reloaded(h),true,h.$('status').textContent);assert.ok(!h.calls.some(c=>c.startsWith('seat:')));
});
test('panel: a seat released while watching is selected and Continue is sent, without a reload',async()=>{
 const maps=sparse(),f=fixture({maps});
 const h=await harness({fixture:f,storage:{[KEY]:{autoRetry:true,watch:30}}});h.choose();
 await h.$('run').onclick();await h.advance(2500);assert.equal(h.$('phase').textContent,'নজর রাখছি');
 maps.GA[1]='available';f.render();h.mutate();
 for(let i=0;i<20;i++)await h.advance(200);
 assert.ok(h.calls.includes('continue'),h.$('status').textContent);assert.equal(reloaded(h),false);
 assert.deepEqual(h.calls.filter(c=>c.startsWith('seat:')).sort(),['seat:GA-1','seat:GA-2']);
});
test('panel: the watch choice is saved and shown in the options summary',async()=>{
 const h=await harness({storage:{[KEY]:{watch:60}}});
 assert.equal(h.$('watch').value,'60');assert.match(h.$('advancedState').textContent,/নজর 60s/);
 h.$('watch').value='0';h.$('watch').onchange();await h.settle();
 assert.equal(h.storage[KEY].watch,0);assert.doesNotMatch(h.$('advancedState').textContent,/নজর/);
 const d=await harness();assert.equal(d.$('watch').value,'30');
});
test('lifecycle: a click ignored twice is not re-chosen on the same page; the attempt ends retryable for a fresh Search',async()=>{
 const f=fixture({official:true}),s=site(f),rec=recorder(f);f.driver.timing=rec;reserve(f,s,{'GA-1':[['ignore'],['ignore']]});
 const {error}=await settleRun(run(f));
 assert.equal(error.code,'seat_refused');assert.equal(error.outcome,'ignored');assert.equal(error.retryable,true);
 assert.deepEqual(sent(f),['GA-1','GA-1']);assert.equal(marks(rec,'replan').length,0);
});
test('lifecycle: a refusal whose site message names a limit or another tab is never repeated or retried',async()=>{
 const f=fixture({official:true}),s=site(f);reserve(f,s,{'GA-1':[['refuse',300]]});
 const click=f.driver.click;f.driver.click=async(e,g,b)=>{await click(e,g,b);if(e.dataset?.seat)s.later(300,()=>f.document.querySelector('#seatMap').insertAdjacentHTML('beforeend','<app-form-error>Request limit exceeded. Please try again later.</app-form-error>'));};
 const {error}=await settleRun(run(f));
 assert.equal(error.code,'seat_refused');assert.equal(error.retryable,false);assert.equal(error.safeAfterClick,false);
 assert.match(error.message,/Request limit exceeded/);assert.deepEqual(sent(f),['GA-1']);
});
