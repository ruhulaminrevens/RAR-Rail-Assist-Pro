// Full content-script execution in a DOM model, not a browser rendering test.
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs'),vm=require('node:vm');
const C=require('../extension/core.js'),A=require('../extension/site-adapter.js'),E=require('../extension/engine.js');const {fixture}=require('./fixture.cjs');
async function harness(options={}){
  const contentListeners=[];
  const f=options.fixture||fixture({url:options.url,maps:options.maps,advertisedCounts:options.advertisedCounts,extraDialog:options.extraDialog,classBoxes:options.classBoxes,open:options.open,afterSeat:options.afterSeat}),messages=[],errors=[],timers=new Map(),storage={...options.storage};let serial=0,now=options.now??Date.parse('2026-09-13T01:59:00Z'),pointTarget,acquire;
  const {window,document}=f;
  if(options.checkoutHtml)document.querySelector('main').innerHTML=options.checkoutHtml;
  const proto=window.HTMLSelectElement.prototype,original=Object.getOwnPropertyDescriptor(proto,'value');
  if(!original.set)Object.defineProperty(proto,'value',{configurable:true,get:original.get,set(value){for(const o of this.querySelectorAll('option'))o.removeAttribute('selected');const o=[...this.querySelectorAll('option')].find(o=>o.value===String(value));if(o)o.setAttribute('selected','');}});
  window.HTMLElement.prototype.getBoundingClientRect=function(){return f.rect(this);};
  window.HTMLElement.prototype.scrollIntoView=function(){pointTarget=this;};
  // options.viewport: a real viewport with the site's fixed header on top (it covers whatever has not been centred).
  let header=null;if(options.viewport){header=document.createElement('header');header.className='new-header';document.body.prepend(header);}
  document.elementFromPoint=()=>pointTarget??header;
  Object.defineProperty(document,'visibilityState',{value:'visible',writable:true});
  if(options.maps)document.querySelector('#select-bogie').addEventListener('change',e=>f.select(e.target.value));
  if(options.fixture)for(const control of document.querySelectorAll('#select-bogie'))control.addEventListener('change',e=>f.select(e.target.value,e.target.closest('article').id.replace('train','')));
  const location=f.location;location.assign=value=>messages.push({type:'assigned',target:value});location.reload=()=>messages.push({type:'reload'});
  class Clock extends Date{static now(){return now;}}
  const connectListeners=[],changeListeners=[];
  const chrome={storage:{local:{get:async k=>({[k]:storage[k]}),set:async x=>Object.assign(storage,x),remove:async k=>{delete storage[k];}},onChanged:{addListener:fn=>changeListeners.push(fn)}},runtime:{id:'test-extension',
    getURL:p=>`chrome-extension://test-extension/${p}`,onConnect:{addListener:fn=>connectListeners.push(fn)},
    onMessage:{addListener:fn=>contentListeners.push(fn)},sendMessage:async message=>{messages.push(message);if(message.type==='claim_navigation')return options.claim||{ok:false};if(message.type==='acquire'&&options.deferAcquire)return new Promise(r=>{acquire=r;});return {ok:true};}
  }};
  const session=options.session||{};let backgroundListener;const mutations=[],pendingWrites=[];
  const clone=v=>structuredClone(v);
  chrome.storage.session={get:async k=>clone({[k]:session[k]}),set:async obj=>{
    if(options.deferTiming&&Object.keys(obj).some(k=>k.startsWith('railTimingTab:')))await new Promise(r=>pendingWrites.push(r));
    Object.assign(session,clone(obj));
  },remove:async k=>{delete session[k];}};
  const workerChrome={storage:chrome.storage,runtime:{id:'test-extension',onMessage:{addListener:f=>backgroundListener=f}},
    ...(options.sidePanel?{sidePanel:{setOptions:async()=>{},setPanelBehavior:async()=>{}}}:{}),action:{onClicked:{addListener(){}}},tabs:{onRemoved:{addListener(){}},sendMessage:async()=>{}},
    ...(options.commands?{commands:{onCommand:{addListener(){}},getAll:async()=>options.commands}}:{})};
  vm.runInNewContext(fs.readFileSync(require.resolve('../extension/background.js'),'utf8'),{chrome:workerChrome,URL,Date:Clock,Promise});
  chrome.runtime.sendMessage=message=>{messages.push(message);return new Promise(resolve=>{
    const handled=backgroundListener(message,{url:location.href,tab:{id:options.tabId||1},documentId:options.documentId||'source-doc'},resolve);
    if(!handled)resolve({ok:false});
  });};
  const T=require('../extension/timing.js');
  const fetchCalls=[];
  const fetch=options.fetch||(options.serverSkew===undefined?undefined:async(url,init)=>{fetchCalls.push({url:String(url),method:init?.method,credentials:init?.credentials});
    return {headers:{get:k=>k.toLowerCase()==='date'?new Date(Math.floor((now+options.serverSkew)/1000)*1000).toUTCString():null}};});
  const pageStart=now-(options.bootMs??400);
  const context=vm.createContext({fetch,document,location,chrome,RRCore:C,RRAdapter:{...A,create:()=>f.adapter},RREngine:E,RRTiming:T,navigator:{userAgent:'synthetic-full-integration'},innerWidth:options.viewport?.w,innerHeight:options.viewport?.h,console:{warn:(...s)=>errors.push(s.join(' '))},Date:Clock,URL,Blob,crypto:{randomUUID:()=>`token-${++serial}`},HTMLSelectElement:window.HTMLSelectElement,Event:window.Event,performance:{now:()=>now-pageStart}, // like a browser: ms since this page started (v1.0 slow-attempt rule reads it)
    
    MutationObserver:class{constructor(cb){this.cb=cb;}observe(){mutations.push(this);}disconnect(){this.dead=true;}},addEventListener:()=>{},setTimeout:(fn,ms)=>{const id=++serial;timers.set(id,{fn,at:now+ms,repeat:0});return id;},clearTimeout:id=>timers.delete(id),setInterval:(fn,ms)=>{const id=++serial;timers.set(id,{fn,at:now+ms,repeat:ms});return id;},clearInterval:id=>timers.delete(id)});
  const settle=async()=>{for(let i=0;i<8;i++)await new Promise(r=>setImmediate(r));};
  vm.runInContext(fs.readFileSync(require.resolve('../extension/assistant.js'),'utf8'),context);await settle();
  const shadow=document.querySelector('rar-rail-assist')?.shadowRoot,$=id=>shadow.getElementById(id);
  const choose=()=>{$('train').value='771';$('train').onchange();};
  // v1.0 side panel: a mock port as Chrome delivers it to the content script (sender = the extension page, no tab).
  const connectPanel=(sender={id:'test-extension',url:'chrome-extension://test-extension/sidepanel.html'})=>{
    const port={name:'rar-sp-view',sender,received:[],disconnected:false,msg:[],dis:[],onMessage:{addListener:fn=>port.msg.push(fn)},onDisconnect:{addListener:fn=>port.dis.push(fn)},
      postMessage:m=>port.received.push(structuredClone(m)),disconnect:()=>{port.disconnected=true;},send:m=>port.msg.forEach(fn=>fn(m)),close:()=>port.dis.forEach(fn=>fn()),
      last:()=>[...port.received].reverse().find(m=>m.type==='state')?.state};
    connectListeners.forEach(fn=>fn(port));return port;};
  const storageChange=(changes,area='local')=>changeListeners.forEach(fn=>fn(changes,area));
  return {...f,$,chrome,connectPanel,storageChange,fetchCalls,command:name=>contentListeners.forEach(fn=>fn({type:'command',command:name})),messages,errors,storage,session,choose,settle,pendingWrites,mutate:()=>mutations.filter(m=>!m.dead).forEach(m=>m.cb([])),resolveAcquire:()=>acquire({ok:true}),advance:async ms=>{now+=ms;const due=[...timers.entries()].filter(([,t])=>t.at<=now);for(const [id,t]of due){if(!timers.has(id))continue;timers.delete(id);if(t.repeat)timers.set(id,{...t,at:now+t.repeat});await t.fn();}await settle();}};
}

module.exports={harness};
