'use strict';
// v1.0.0-beta.1 page side of the native side panel: view modes, status chip, validated port, state snapshots and
// allow-listed actions that press the classic panel's own controls (one controller per tab). Synthetic DOM.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./harness.cjs');
const KEY='rarRailAuto2:eticket.railway.gov.bd';
const sp=h=>h.$('wrap').classList.contains('sp');
const flush=async h=>{await h.advance(50);await h.settle();};

test('no side panel: the classic panel is shown and the chip is not',async()=>{
 const h=await harness();assert.equal(sp(h),false);assert.equal(h.$('chipStop').hidden,true);
 assert.ok(h.messages.some(m=>m.type==='sp_status'),'the page asks the worker once at start-up');
});
test('only this extension\'s sidepanel.html may connect; a valid panel switches the page to the status chip and gets the state',async()=>{
 const h=await harness();
 for(const sender of [{id:'other-extension',url:'chrome-extension://other-extension/sidepanel.html'},{id:'test-extension',url:'https://eticket.railway.gov.bd/booking/train/search',tab:{id:1}},{id:'test-extension',url:'chrome-extension://test-extension/x.html'}]){
  const bad=h.connectPanel(sender);assert.equal(bad.disconnected,true,JSON.stringify(sender));assert.equal(sp(h),false);}
 const p=h.connectPanel();await flush(h);assert.equal(p.disconnected,false);assert.equal(sp(h),true);
 const s=p.last();assert.ok(s,'state sent');assert.equal(s.version,'1.0.0-beta.1');assert.equal(s.mode,'side');assert.equal(s.busy,false);
 assert.deepEqual(Object.keys(s.controls).sort(),['autoAgree','autoRetry','arm','backup1','backup2','className','coach','coachFirst','coachSkip','date','diagnostics','includeExtra','minCount','preview','read','releaseDate','releaseTime','reset','retryEvery','retryLimit','run','seatPolicy','sound','stop','timing','train'].sort());
 assert.equal(s.controls.seatPolicy.value,'normal');assert.deepEqual(s.controls.retryLimit.options.map(o=>o[0]),['10','30','60','90','120']);
 assert.equal(s.slots.length,4);assert.equal(typeof s.texts.status,'string');
});
test('actions press the same controls: seat count, policy, retry limit, train, Run; invalid values and unknown ids are ignored',async()=>{
 const h=await harness();const p=h.connectPanel();await flush(h);
 p.send({type:'act',op:'set',id:'train',value:'771'});p.send({type:'act',op:'press',id:'count',value:3});
 p.send({type:'act',op:'set',id:'seatPolicy',value:'flexible'});p.send({type:'act',op:'set',id:'retryLimit',value:'120'});await flush(h);
 const saved=h.storage[KEY];assert.equal(saved.trainId,'771');assert.equal(saved.count,3);assert.equal(saved.seatPolicy,'flexible');assert.equal(saved.retryLimit,120);
 p.send({type:'act',op:'set',id:'retryLimit',value:'0'});p.send({type:'act',op:'set',id:'seatPolicy',value:'both'});
 p.send({type:'act',op:'set',id:'status',value:'x'});p.send({type:'act',op:'click',id:'collapse'});p.send({type:'act',op:'eval',id:'run'});
 p.send({type:'act',op:'set',id:'includeExtra',value:'true'});await flush(h);
 assert.equal(h.storage[KEY].retryLimit,120);assert.equal(h.storage[KEY].seatPolicy,'flexible');assert.equal(h.storage[KEY].includeExtra,false);
 assert.equal(p.last().pressed.count,3);assert.equal(p.last().controls.seatPolicy.value,'flexible');
 p.send({type:'act',op:'press',id:'count',value:2});await flush(h);
 p.send({type:'act',op:'click',id:'run'});await h.settle();
 assert.deepEqual(h.calls,['seat:GA-1','seat:GA-2','continue']);
 await flush(h);const s=p.last();assert.ok(Array.isArray(s.explanation)&&s.explanation.some(l=>/বগি GA/.test(l)),JSON.stringify(s.explanation));
});
test('while a run is active the panel cannot change settings (disabled controls ignore actions), and its Stop works',async()=>{
 const h=await harness({maps:{GA:['available','booked','available']},storage:{[KEY]:{autoRetry:true,retryEvery:5}}});h.choose();
 const p=h.connectPanel();await flush(h);
 p.send({type:'act',op:'click',id:'run'});await h.settle();await flush(h);
 const s=p.last();assert.equal(s.busy,true);assert.equal(s.controls.date.disabled,true);assert.equal(s.controls.stop.disabled,false);
 p.send({type:'act',op:'press',id:'count',value:4});p.send({type:'act',op:'set',id:'seatPolicy',value:'strict'});await flush(h);
 assert.notEqual(h.storage[KEY].count,4);assert.notEqual(h.storage[KEY].seatPolicy,'strict');
 assert.equal(h.$('chipStop').hidden,false,'the page chip offers Stop while running');
 p.send({type:'act',op:'click',id:'stop'});await h.settle();await h.advance(6000);
 assert.equal(h.$('phase').textContent,'বন্ধ করা হয়েছে');assert.equal(h.messages.filter(m=>m.type==='navigate').length,0);
});
test('the page chip Stop ends a run started from the side panel',async()=>{
 const h=await harness({maps:{GA:['available','booked','available']},storage:{[KEY]:{autoRetry:true,retryEvery:5}}});h.choose();
 const p=h.connectPanel();await flush(h);p.send({type:'act',op:'click',id:'run'});await h.settle();
 h.$('chipStop').onclick();await h.settle();await h.advance(6000);assert.equal(h.$('phase').textContent,'বন্ধ করা হয়েছে');assert.equal(h.$('chipStop').hidden,true);
});
test('closing the panel brings the classic panel back; a newer panel replaces an older one (never two controllers)',async()=>{
 const h=await harness();const a=h.connectPanel();await flush(h);const b=h.connectPanel();await flush(h);
 assert.equal(a.disconnected,true);assert.equal(b.disconnected,false);assert.equal(sp(h),true);
 a.close();assert.equal(sp(h),true,'the replaced port closing changes nothing');
 b.close();assert.equal(sp(h),false);
});
test('Floating mode: the classic panel stays in charge and the side panel shows only a notice; switching back restores the chip',async()=>{
 const h=await harness({storage:{rarPanelUi:{mode:'floating'}}});const p=h.connectPanel();await flush(h);
 assert.equal(sp(h),false);assert.equal(p.last().mode,'floating');
 p.send({type:'mode',value:'side'});await flush(h);assert.equal(sp(h),true);assert.equal(p.last().mode,'side');
 h.storageChange({rarPanelUi:{newValue:{mode:'floating'}}});await flush(h);assert.equal(sp(h),false);
});
test('reload with the side panel open: the page starts with the chip (no flash) and falls back if the panel never reconnects',async()=>{
 const h=await harness({sidePanel:true,session:{'railSidePanel:1':{open:true,at:1}}});
 assert.equal(sp(h),true);await h.advance(3900);assert.equal(sp(h),true);await h.advance(200);assert.equal(sp(h),false);
 const g=await harness({sidePanel:true,session:{'railSidePanel:1':{open:true,at:1}}});const p=g.connectPanel();await g.advance(5000);assert.equal(sp(g),true);assert.equal(p.disconnected,false);
});
test('the result tone is played by the side panel when it is in charge (the page does not play it)',async()=>{
 const h=await harness();h.choose();const p=h.connectPanel();await flush(h);
 p.send({type:'act',op:'click',id:'run'});await h.settle();
 const alerts=p.received.filter(m=>m.type==='alert');assert.ok(alerts.length>=1);assert.ok(alerts.every(m=>m.kind==='success'));
});
test('an orphaned page (extension reloaded) disconnects the panel and disables every control',async()=>{
 const h=await harness();const p=h.connectPanel();await flush(h);
 h.chrome.runtime.id=undefined;h.$('read').onclick();await h.settle();
 assert.equal(p.disconnected,true);assert.equal(h.$('chipStop').disabled,true);assert.match(h.$('chipText').textContent,/Refresh/);
});
