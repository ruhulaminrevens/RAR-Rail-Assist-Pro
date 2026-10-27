'use strict';
// v1.0.0-beta.1 side panel page (sidepanel.html + sidepanel.js) in linkedom with a mock extension API:
// binding, rendering of the page state, allow-listed actions, reconnect after reloads, Floating mode, Esc, theme.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
const DIR=path.join(__dirname,'..','extension');
const wait=(ms=0)=>new Promise(r=>setTimeout(r,ms));

function makePort(name){
  const p={name,sent:[],msg:[],dis:[],onMessage:{addListener:fn=>p.msg.push(fn)},onDisconnect:{addListener:fn=>p.dis.push(fn)},
    postMessage:m=>{if(p.dead)throw new Error('disconnected');p.sent.push(JSON.parse(JSON.stringify(m)));},
    deliver:m=>p.msg.forEach(fn=>fn(m)),close:()=>{p.dead=true;p.dis.forEach(fn=>fn());}};
  return p;
}
async function panel({query='?tab=4',ui,refuse=0}={}){
  const html=fs.readFileSync(path.join(DIR,'sidepanel.html'),'utf8').replace(/<script[^>]*><\/script>/,'');
  const {window,document}=parseHTML(html);
  // linkedom's <select>.value has no setter (a browser selects the matching option); same shim as tests/harness.cjs.
  const proto=window.HTMLSelectElement.prototype,original=Object.getOwnPropertyDescriptor(proto,'value');
  if(!original.set)Object.defineProperty(proto,'value',{configurable:true,get:original.get,set(value){for(const o of this.querySelectorAll('option'))o.removeAttribute('selected');const o=[...this.querySelectorAll('option')].find(o=>o.value===String(value));if(o)o.setAttribute('selected','');}});
  const views=[],workers=[],storage={...(ui?{rarPanelUi:ui}:{})};let refused=0;const updated=[],removed=[];
  const chrome={runtime:{id:'rarid',lastError:undefined,connect:({name})=>{const p=makePort(name);workers.push(p);return p;}},
    storage:{local:{get:async k=>({[k]:storage[k]}),set:async o=>Object.assign(storage,o)},onChanged:{addListener(){}}},
    tabs:{query:async()=>[{id:4}],connect:(id,{name})=>{const p=makePort(name);p.tabId=id;views.push(p);
      if(refused<refuse){refused++;setTimeout(()=>p.close(),0);}return p;},
      onUpdated:{addListener:fn=>updated.push(fn)},onRemoved:{addListener:fn=>removed.push(fn)}}};
  const ctx=vm.createContext({window,document,chrome,location:{search:query},URLSearchParams,setTimeout,clearTimeout,JSON,Number,String,Object,Array,Set,Math,Promise,console});
  vm.runInContext(fs.readFileSync(path.join(DIR,'sidepanel.js'),'utf8'),ctx);
  await wait(5);
  const $=id=>document.getElementById(id);
  const view=()=>views.at(-1);
  const acts=()=>views.flatMap(v=>v.sent).filter(m=>m.type!=='hello');
  return {window,document,$,views,workers,view,acts,storage,ctx,updated,removed,
    fire:(el,type)=>el.dispatchEvent(new window.Event(type,{bubbles:true}))};
}
function pageState(over={}){
  const c=(value,extra={})=>({value,disabled:false,...extra});
  return {version:'1.0.0-beta.1',retired:false,mode:'side',busy:false,atCheckout:false,tone:'idle',statusError:false,explanation:null,
    controls:{date:c('2026-10-30'),className:c('SNIGDHA',{options:[['SNIGDHA','SNIGDHA'],['S_CHAIR','S_CHAIR']]}),train:c('771',{options:[['','একটি ট্রেন'],['771','RANGPUR EXPRESS (771)']]}),
      coach:c('auto',{options:[['auto','Auto · সাধারণ বগি']]}),minCount:c('2',{options:[['2','সব 2টিই লাগবে']]}),seatPolicy:c('normal',{options:[['normal','স্বাভাবিক'],['strict','কড়া'],['flexible','নমনীয়']]}),
      includeExtra:{checked:false,disabled:false},autoRetry:{checked:true,disabled:false},sound:{checked:true,disabled:false},autoAgree:{checked:false,disabled:false},
      retryEvery:c('3',{options:[['2','2 সেকেন্ড'],['3','3 সেকেন্ড']]}),retryLimit:c('60',{options:[['10','10'],['60','60'],['120','120']]}),
      backup1:c('',{options:[['','— নেই —']]}),backup2:c('',{options:[['','— নেই —']]}),coachFirst:c(''),coachSkip:c(''),releaseDate:c('2026-10-28'),releaseTime:c('08:00:00'),
      run:{disabled:false},stop:{disabled:true},arm:{disabled:true},read:{disabled:false},preview:{disabled:false},diagnostics:{disabled:false},timing:{disabled:false},reset:{disabled:false}},
    texts:{phase:'প্রস্তুত',status:'4টি ট্রেন পড়া হয়েছে।',retryInfo:'',trip:'Dhaka → Santahar',pageState:'',preflight:'Train 771 · SNIGDHA',advancedState:'Retry 60′',retryNote:'',policyNote:'আগে একই বা পাশের সারি',backupCount:'',coachPrefInfo:'',clock:'—:—:—',keysNote:'',slotNote:'',checkoutTitle:'',checkoutSeats:''},
    hidden:{bookingSetup:false,checkoutCard:true,actionbar:false,minRow:true,slotBox:true,backupBox:false,retryOpts:false,retryLimitLabel:false,agreeNote:true,retryInfo:true},
    pressed:{count:2,slot:''},seatsDisabled:false,slotsDisabled:false,slots:[['00-06','12am–6am'],['06-12','6am–12pm'],['12-18','12pm–6pm'],['18-24','6pm–12am']],
    checklist:[],armOpen:false,sound:true,...over};
}

test('binds to its tab, registers with the worker, says hello and renders the page state',async()=>{
 const p=await panel();
 assert.equal(p.workers[0].name,'rar-sp');assert.deepEqual(p.workers[0].sent,[{type:'bind',tabId:4}]);
 assert.equal(p.view().name,'rar-sp-view');assert.equal(p.view().tabId,4);assert.deepEqual(p.view().sent,[{type:'hello'}]);
 assert.equal(p.$('run').disabled,true,'nothing is usable before the page state arrives');
 p.view().deliver({type:'state',v:1,state:pageState()});
 assert.equal(p.$('trip').textContent,'Dhaka → Santahar');assert.equal(p.$('train').value,'771');assert.equal(p.$('train').options.length,2);
 assert.equal(p.$('run').disabled,false);assert.equal(p.$('stop').disabled,true);assert.equal(p.$('minRow').hidden,true);
 assert.equal(p.$('version').textContent,'Pro · Smart family booking · 1.0.0-beta.1');assert.equal(p.$('policyState').textContent,'স্বাভাবিক');
 assert.equal(p.document.querySelector('#seatPicker button[data-n="2"]').getAttribute('aria-pressed'),'true');
 assert.equal(p.$('slots').children.length,4);assert.equal(p.$('retryState').textContent,'ON · 3s · 60 মিনিট');
});
test('the active tab is used when no QA tab id is given',async()=>{const p=await panel({query:''});assert.equal(p.view().tabId,4);});
test('user input becomes one allow-listed action each; the panel never changes the site itself',async()=>{
 const p=await panel();p.view().deliver({type:'state',v:1,state:pageState()});
 p.$('className').value='S_CHAIR';p.fire(p.$('className'),'change');
 p.$('autoRetry').checked=false;p.fire(p.$('autoRetry'),'change');
 p.document.querySelector('#seatPicker button[data-n="4"]').dispatchEvent(new p.window.Event('click'));
 p.document.querySelector('#policyPicker button[data-policy="flexible"]').dispatchEvent(new p.window.Event('click'));
 p.$('slots').children[1].dispatchEvent(new p.window.Event('click'));
 p.$('run').dispatchEvent(new p.window.Event('click'));
 p.$('armBox').open=true;p.fire(p.$('armBox'),'toggle');await wait(1);
 assert.deepEqual(p.acts(),[
  {type:'act',op:'set',id:'className',value:'S_CHAIR'},{type:'act',op:'set',id:'autoRetry',value:false},
  {type:'act',op:'press',id:'count',value:4},{type:'act',op:'set',id:'seatPolicy',value:'flexible'},
  {type:'act',op:'press',id:'slot',value:'06-12'},{type:'act',op:'click',id:'run'},{type:'act',op:'arm',id:'armBox',value:true}]);
});
test('a focused field is never overwritten by a state update; the explanation card lists the reasons',async()=>{
 const p=await panel();p.view().deliver({type:'state',v:1,state:pageState()});
 Object.defineProperty(p.document,'activeElement',{configurable:true,get:()=>p.$('coachFirst')}); // the user is typing here (linkedom has no focus model)
 p.$('coachFirst').value='GH';
 p.view().deliver({type:'state',v:1,state:pageState({explanation:['বগি GA · সিট GA-1, GA-2','পাশাপাশি জোড়া: GA-1 + GA-2']})});
 assert.equal(p.$('coachFirst').value,'GH');assert.equal(p.$('explainCard').hidden,false);assert.equal(p.$('explain').children.length,2);
});
test('running: Esc and the Stop button send Stop; busy tag and tone are shown',async()=>{
 const p=await panel();const s=pageState({busy:true,tone:'go'});s.controls.stop={disabled:false};s.controls.run={disabled:true};
 p.view().deliver({type:'state',v:1,state:s});assert.equal(p.$('busyTag').hidden,false);assert.equal(p.$('board').dataset.tone,'go');
 p.document.dispatchEvent(Object.assign(new p.window.Event('keydown'),{key:'Escape'}));
 p.$('stop').dispatchEvent(new p.window.Event('click'));
 assert.deepEqual(p.acts(),[{type:'act',op:'click',id:'stop'},{type:'act',op:'click',id:'stop'}]);
});
test('reload during Auto Retry: last state kept with a banner, controls locked, reconnect without user action',async()=>{
 const p=await panel();p.view().deliver({type:'state',v:1,state:pageState({texts:{...pageState().texts,phase:'আবার চেষ্টা'}})});
 const first=p.view();first.close();
 assert.equal(p.$('reconnect').hidden,false);assert.equal(p.$('phase').textContent,'আবার চেষ্টা');assert.equal(p.$('run').disabled,true);
 await wait(200);assert.ok(p.views.length>=2,'reconnected');assert.notEqual(p.view(),first);
 p.view().deliver({type:'state',v:1,state:pageState()});assert.equal(p.$('reconnect').hidden,true);assert.equal(p.$('run').disabled,false);
});
test('no railway page in the tab: after a few failed connects the panel says what to do',async()=>{
 const p=await panel({refuse:10});await wait(800);
 assert.equal(p.$('notice').hidden,false);assert.match(p.$('noticeText').textContent,/Railway পাতা পাওয়া যায়নি/);
});
test('Floating mode: only a notice and the way back; the switch is saved and sent to the page',async()=>{
 const p=await panel();p.view().deliver({type:'state',v:1,state:pageState({mode:'floating'})});
 assert.equal(p.$('notice').hidden,false);assert.equal(p.$('floatOff').hidden,false);assert.equal(p.$('bookingSetup').hidden,true);assert.equal(p.$('actionbar').hidden,true);
 p.$('run').dispatchEvent(new p.window.Event('click'));assert.deepEqual(p.acts(),[],'no actions while the page panel is in charge');
 p.$('floatOff').dispatchEvent(new p.window.Event('click'));await wait(1);
 assert.deepEqual(p.acts(),[{type:'mode',value:'side'}]);assert.equal(p.storage.rarPanelUi.mode,'side');
});
test('retired page and closed tab disable everything; theme choice is saved',async()=>{
 const p=await panel({ui:{theme:'light'}});assert.equal(p.document.documentElement.dataset.theme,'light');
 p.document.querySelector('[data-theme-v="system"]').dispatchEvent(new p.window.Event('click'));await wait(1);
 assert.equal(p.document.documentElement.dataset.theme,'system');assert.equal(p.storage.rarPanelUi.theme,'system');
 p.view().deliver({type:'state',v:1,state:pageState({retired:true})});assert.match(p.$('noticeText').textContent,/Refresh/);assert.equal(p.$('run').disabled,true);
 p.removed.forEach(fn=>fn(4));assert.match(p.$('noticeText').textContent,/tab বন্ধ/);
});
