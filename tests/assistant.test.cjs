// Full content-script execution in a DOM model, not a browser rendering test.
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs'),vm=require('node:vm');
const C=require('../extension/core.js'),A=require('../extension/site-adapter.js'),E=require('../extension/engine.js');const {fixture}=require('./fixture.cjs');
async function harness(options={}){
  const f=fixture({url:options.url}),messages=[],errors=[],timers=new Map(),storage={};let serial=0,now=Date.parse('2026-09-13T01:59:00Z'),pointTarget,acquire;
  const {window,document}=f;
  const proto=window.HTMLSelectElement.prototype,original=Object.getOwnPropertyDescriptor(proto,'value');
  if(!original.set)Object.defineProperty(proto,'value',{configurable:true,get:original.get,set(value){for(const o of this.querySelectorAll('option'))o.removeAttribute('selected');const o=[...this.querySelectorAll('option')].find(o=>o.value===String(value));if(o)o.setAttribute('selected','');}});
  window.HTMLElement.prototype.getBoundingClientRect=function(){return f.rect(this);};
  window.HTMLElement.prototype.scrollIntoView=function(){pointTarget=this;};
  document.elementFromPoint=()=>pointTarget;
  Object.defineProperty(document,'visibilityState',{value:'visible',writable:true});
  const location=f.location;location.assign=value=>messages.push({type:'assigned',target:value});location.reload=()=>messages.push({type:'reload'});
  class Clock extends Date{static now(){return now;}}
  const chrome={storage:{local:{get:async k=>({[k]:storage[k]}),set:async x=>Object.assign(storage,x),remove:async k=>{delete storage[k];}}},runtime:{id:'test-extension',
    onMessage:{addListener:()=>{}},sendMessage:async message=>{messages.push(message);if(message.type==='claim_navigation')return options.claim||{ok:false};if(message.type==='acquire'&&options.deferAcquire)return new Promise(r=>{acquire=r;});return {ok:true};}
  }};
  const context=vm.createContext({document,location,chrome,RRCore:C,RRAdapter:{...A,create:()=>f.adapter},RREngine:E,RRTiming:require('../extension/timing'),console:{warn:(...s)=>errors.push(s.join(' '))},Date:Clock,URL,Blob,crypto:{randomUUID:()=>`token-${++serial}`},HTMLSelectElement:window.HTMLSelectElement,Event:window.Event,performance:{now:()=>now},
    MutationObserver:class{observe(){}},addEventListener:()=>{},setTimeout:(fn,ms)=>{const id=++serial;timers.set(id,{fn,at:now+ms,repeat:0});return id;},clearTimeout:id=>timers.delete(id),setInterval:(fn,ms)=>{const id=++serial;timers.set(id,{fn,at:now+ms,repeat:ms});return id;},clearInterval:id=>timers.delete(id)});
  const settle=async()=>{for(let i=0;i<8;i++)await new Promise(r=>setImmediate(r));};
  vm.runInContext(fs.readFileSync(require.resolve('../extension/assistant.js'),'utf8'),context);await settle();
  const shadow=document.querySelector('rar-rail-assist')?.shadowRoot,$=id=>shadow.getElementById(id);
  const choose=()=>{$('train').value='771';$('train').onchange();};
  return {...f,$,messages,errors,storage,choose,settle,resolveAcquire:()=>acquire({ok:true}),advance:async ms=>{now+=ms;const due=[...timers.entries()].filter(([,t])=>t.at<=now);for(const [id,t]of due){if(!timers.has(id))continue;timers.delete(id);if(t.repeat)timers.set(id,{...t,at:now+t.repeat});await t.fn();}await settle();}};
}
test('the complete panel boots with automatic journey and train options, without calibration inputs',async()=>{
  const h=await harness();assert.deepEqual(h.errors,[]);assert.equal(h.$('date').value,'2026-09-23');assert.equal(h.$('className').value,'SNIGDHA');assert.ok([...h.$('train').options].some(o=>o.value==='771'));assert.equal(h.$('searchOnly'),null);assert.ok(!h.$('run').disabled);
});
test('compact panel exposes phase, sticky actions and explicit XTR scope at normal zoom',async()=>{
 const h=await harness(),html=h.document.querySelector('rar-rail-assist').shadowRoot.innerHTML;
 assert.ok(h.$('phase'));assert.ok(h.$('includeExtra'));assert.equal(h.$('includeExtra').checked,false);
 {const m=require('../extension/manifest.json');assert.ok(html.includes(`Pro · Smart family booking · ${m.version_name||m.version}`));}assert.match(html,/actionbar/);assert.match(html,/position:sticky/);assert.match(html,/max-height:calc\(100dvh - 20px\)/);
 assert.equal(h.$('miniAction').textContent,'Run');assert.equal(h.$('miniAction').disabled,false);
 // Signal-lamp tones are static colours; no animation loop is added to the page.
 assert.match(html,/data-tone="go"\] \.phase/);assert.match(html,/data-tone="stop"\] \.phase/);assert.doesNotMatch(html,/@keyframes/);
 assert.match(html,/prefers-reduced-motion:reduce/);assert.match(html,/prefers-reduced-transparency:reduce/);assert.doesNotMatch(html,/prefers-color-scheme:dark/);
 assert.doesNotMatch(html,/সাইটে login করে একবার সাধারণ Search দিন। নিচে ট্রেন ও সিটের পছন্দ বেছে নিন।/);assert.equal(h.$('pageHint'),null);
 assert.doesNotMatch(html,/একই বগিতে অন্তত একটি পাশাপাশি জোড়া/);assert.doesNotMatch(html,/সিট select হওয়া purchased ticket নয়/);assert.doesNotMatch(html,/সাইটের notice আপনি নিজে পড়বেন/);
 assert.match(h.$('minCount').options[h.$('minCount').options.length-1].textContent,/সব 2টিই লাগবে/);
 // The visible count dropdown drives the established count/minimum behavior.
 h.$('count').value='4';h.$('count').onchange();
 assert.equal(h.$('count').value,'4');assert.equal(h.$('minCount').options.length,3);assert.equal(h.$('advancedBox').hasAttribute('open'),false);
 assert.equal(h.$('autoRetry').checked,true);assert.equal(h.$('autoRetry').disabled,true);assert.equal(h.$('sound').checked,true);
 h.choose();assert.equal(h.$('autoRetry').checked,true);assert.equal(h.$('autoRetry').disabled,false); // Pro: specific-train retry on by default
});
test('Run button drives the integrated adapter and engine to official Continue handoff',async()=>{
  const h=await harness();h.choose();await h.$('run').onclick();await h.settle();assert.deepEqual(h.errors,[]);assert.deepEqual(h.calls,['seat:GA-1','seat:GA-2','continue'],h.$('status').textContent);assert.match(h.$('status').textContent,/GA-1, GA-2/);assert.equal(h.$('run').disabled,true);assert.ok(h.messages.some(m=>m.type==='release'));
});
test('changed desired date navigates once with an exact plan and waits for the next page',async()=>{
  const h=await harness();h.choose();h.$('date').value='2026-09-24';h.$('date').onchange();await h.$('run').onclick();await h.settle();
  const nav=h.messages.find(m=>m.type==='navigate');assert.ok(nav,h.$('status').textContent);assert.equal(new URL(nav.target).searchParams.get('doj'),'24-Sep-2026');assert.equal(nav.plan.trip.date,'2026-09-24');assert.equal(h.messages.filter(m=>m.type==='assigned').length,1);assert.deepEqual(h.calls,[]);
});
test('Arm performs one fresh search even if the current results have the same journey',async()=>{
  const h=await harness();h.choose();await h.$('arm').onclick();assert.deepEqual(h.calls,[]);assert.equal(h.messages.filter(m=>m.type==='navigate').length,0);
  await h.advance(60000);assert.equal(h.messages.filter(m=>m.type==='navigate').length,1,h.$('status').textContent);assert.equal(h.messages.find(m=>m.type==='navigate').plan.refreshAtStart,false);await h.advance(1000);assert.equal(h.messages.filter(m=>m.type==='navigate').length,1,h.$('status').textContent);
});
test('Stop during pending lock acquisition releases the late lock without a booking action',async()=>{
  const h=await harness({deferAcquire:true});h.choose();const p=h.$('run').onclick();await h.settle();await h.$('stop').onclick();h.resolveAcquire();await p;await h.settle();assert.deepEqual(h.calls,[]);assert.ok(h.messages.some(m=>m.type==='release'));assert.equal(h.$('run').disabled,false);
});
test('a claimed search resumes once and does not navigate in a loop',async()=>{
  const f=fixture();const h=await harness({claim:{ok:true,token:'old-token',plan:{...f.plan,refreshAtStart:false}}});await h.settle();assert.deepEqual(h.calls,['seat:GA-1','seat:GA-2','continue'],h.$('status').textContent);assert.equal(h.messages.filter(m=>m.type==='navigate').length,0);
});
test('a hidden tab cancels an armed run before its release action',async()=>{
  const h=await harness();h.choose();await h.$('arm').onclick();h.document.visibilityState='hidden';h.document.dispatchEvent(new h.window.Event('visibilitychange'));await h.settle();await h.advance(60000);assert.equal(h.messages.filter(m=>m.type==='navigate').length,0);assert.deepEqual(h.calls,[]);
});

test('direct checkout load shows handoff status and disables all booking controls',async()=>{
 const h=await harness({url:'https://eticket.railway.gov.bd/booking/train/trip-info'});
 for(const id of ['run','arm','preview','count','train'])assert.equal(h.$(id).disabled,true,id);
 assert.equal(h.$('bookingSetup').hidden,true);assert.equal(h.$('checkoutCard').hidden,false);assert.equal(h.$('actionbar').hidden,true);assert.equal(h.$('miniAction').hidden,true);assert.equal(h.$('miniStop').hidden,true);
 assert.match(h.$('status').textContent,/Checkout/);assert.ok(!h.$('status').textContent.includes('login'));assert.deepEqual(h.calls,[]);
});

