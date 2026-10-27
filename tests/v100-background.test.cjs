'use strict';
// v1.0.0-beta.1 worker: native side panel enablement per railway tab, open-panel registry, sp_status, shortcut, Firefox.
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const SRC=fs.readFileSync(require.resolve('../extension/background.js'),'utf8');
const EXT='chrome-extension://rarid/';
const tick=()=>new Promise(r=>setImmediate(r));
const J=x=>x===undefined?x:JSON.parse(JSON.stringify(x)); // objects made inside the worker's vm realm
function port(name,sender){
  const p={name,sender,sent:[],disconnected:false,msg:[],dis:[],
    onMessage:{addListener:fn=>p.msg.push(fn)},onDisconnect:{addListener:fn=>p.dis.push(fn)},
    postMessage:m=>p.sent.push(m),disconnect:()=>{p.disconnected=true;},
    deliver:m=>p.msg.forEach(fn=>fn(m)),close:()=>p.dis.forEach(fn=>fn())};
  return p;
}
function setup({sidePanel=true,tabs=[{id:4,url:'https://eticket.railway.gov.bd/booking/train/search'},{id:5,url:'https://example.com/'}]}={}){
  const data={},calls=[],sent=[];let onMessage,onConnect,onUpdated,onCommand,onRemoved;
  const sp=sidePanel?{setOptions:async o=>{calls.push(['setOptions',o]);},setPanelBehavior:async o=>{calls.push(['behavior',o]);},
    open:async o=>{calls.push(['open',o]);},close:async o=>{calls.push(['close',o]);}}:undefined;
  const chrome={storage:{session:{get:async k=>({[k]:data[k]}),set:async o=>Object.assign(data,o),remove:async k=>{delete data[k];}}},
    runtime:{id:'rarid',getURL:p=>EXT+p,onMessage:{addListener:fn=>onMessage=fn},onConnect:{addListener:fn=>onConnect=fn},onInstalled:{addListener:()=>{}},onStartup:{addListener:()=>{}}},
    action:{onClicked:{addListener:()=>{}}},commands:{onCommand:{addListener:fn=>onCommand=fn}},sidePanel:sp,
    tabs:{onRemoved:{addListener:fn=>onRemoved=fn},onUpdated:{addListener:fn=>onUpdated=fn},sendMessage:async(id,m)=>{sent.push([id,m.type,m.command]);},
      query:async q=>{calls.push(['query',q]);return Array.isArray(q.url)?tabs.filter(t=>/^https:\/\/(eticket\.railway\.gov\.bd|train\.shohoz\.com)\//.test(t.url)):[{id:9}];}}};
  vm.runInNewContext(SRC,{chrome,URL,Date,Promise});
  const ask=(type,tab=4,url='https://eticket.railway.gov.bd/booking/train/search')=>new Promise(resolve=>{const r=onMessage({type},{url,tab:{id:tab}},v=>resolve(J(v)));if(r!==true&&r!==undefined)resolve(J(r));});
  return {data,calls,sent,ask,connect:p=>onConnect(p),updated:(...a)=>onUpdated(...a),command:(...a)=>onCommand(...a),removed:id=>onRemoved(id)};
}
const opts=s=>J(s.calls.filter(c=>c[0]==='setOptions').map(c=>c[1]));

test('setup: the side panel is off globally, the toolbar icon opens it, and open railway tabs are enabled',async()=>{
 const s=setup();await tick();
 assert.deepEqual(opts(s)[0],{enabled:false});
 assert.deepEqual(J(s.calls.find(c=>c[0]==='behavior')[1]),{openPanelOnActionClick:true});
 assert.deepEqual(opts(s).filter(o=>o.tabId!==undefined),[{tabId:4,path:'sidepanel.html',enabled:true}]);
});
test('tab updates: railway URLs enable the panel for that tab only; leaving the site disables it',async()=>{
 const s=setup();await tick();s.calls.length=0;
 s.updated(7,{url:'https://train.shohoz.com/booking/train/search'},{});await tick();
 s.updated(7,{url:'https://example.com/'},{});await tick();
 s.updated(8,{status:'loading'},{url:'http://eticket.railway.gov.bd/'});await tick(); // http is never allowed
 s.updated(8,{title:'x'},{url:'https://eticket.railway.gov.bd/'});await tick();      // no url/status change: nothing
 assert.deepEqual(opts(s),[{tabId:7,path:'sidepanel.html',enabled:true},{tabId:7,enabled:false},{tabId:8,enabled:false}]);
});
test('registry: only this extension\'s sidepanel.html may register; sp_status follows connect and disconnect',async()=>{
 const s=setup();
 for(const sender of [{id:'other',url:EXT+'sidepanel.html'},{id:'rarid',url:'https://eticket.railway.gov.bd/booking/train/search',tab:{id:4}},{id:'rarid',url:EXT+'evil.html'}]){
  const p=port('rar-sp',sender);s.connect(p);assert.equal(p.disconnected,true,JSON.stringify(sender));}
 assert.deepEqual(await s.ask('sp_status'),{ok:true,open:false});
 const a=port('rar-sp',{id:'rarid',url:EXT+'sidepanel.html'});s.connect(a);a.deliver({type:'bind',tabId:4});await tick();
 assert.equal(a.disconnected,false);assert.equal(s.data['railSidePanel:4'].open,true);
 assert.deepEqual(await s.ask('sp_status'),{ok:true,open:true});assert.deepEqual(await s.ask('sp_status',5),{ok:true,open:false},'another tab is isolated');
 a.deliver({type:'bind',tabId:5});assert.equal(s.data['railSidePanel:5'],undefined,'a port binds once');
 a.close();await tick();assert.equal(s.data['railSidePanel:4'],undefined);assert.deepEqual(await s.ask('sp_status'),{ok:true,open:false});
});
test('registry survives a worker restart through session storage, and tab close clears it',async()=>{
 const s=setup();s.data['railSidePanel:4']={open:true,at:1};
 assert.deepEqual(await s.ask('sp_status'),{ok:true,open:true});
 s.removed(4);await tick();await tick();assert.equal(s.data['railSidePanel:4'],undefined);
});
test('sp_status is refused off the railway hosts and enables the panel for the asking railway tab',async()=>{
 const s=setup();await tick();s.calls.length=0;
 const r=await new Promise(resolve=>{const v=s.ask('sp_status',6,'https://example.com/');setTimeout(()=>resolve('no reply'),20);v.then(resolve);});
 assert.notDeepEqual(r,{ok:true,open:true});
 await s.ask('sp_status',6,'https://train.shohoz.com/booking/train/search');
 assert.deepEqual(opts(s).at(-1),{tabId:6,path:'sidepanel.html',enabled:true});
});
test('shortcut toggle-panel opens the side panel (gesture), closes it when open, other commands still go to the page',async()=>{
 const s=setup();const tab={id:4,url:'https://eticket.railway.gov.bd/booking/train/search'};
 s.command('toggle-panel',tab);await tick();assert.deepEqual(J(s.calls.filter(c=>c[0]==='open').map(c=>c[1])),[{tabId:4}]);assert.deepEqual(s.sent,[]);
 const p=port('rar-sp',{id:'rarid',url:EXT+'sidepanel.html'});s.connect(p);p.deliver({type:'bind',tabId:4});
 s.command('toggle-panel',tab);await tick();assert.deepEqual(J(s.calls.filter(c=>c[0]==='close').map(c=>c[1])),[{tabId:4}]);
 s.command('run-now',tab);await tick();assert.deepEqual(s.sent,[[4,'command','run-now']]);
 s.command('toggle-panel',{id:5,url:'https://example.com/'});await tick();assert.deepEqual(s.sent.at(-1),[5,'command','toggle-panel'],'not a railway tab: page fallback only');
});
test('Firefox (no chrome.sidePanel): nothing breaks, sp_status is always closed, toggle-panel toggles the page panel',async()=>{
 const s=setup({sidePanel:false});await tick();
 assert.deepEqual(await s.ask('sp_status'),{ok:true,open:false});
 s.command('toggle-panel',{id:4,url:'https://eticket.railway.gov.bd/'});await tick();assert.deepEqual(s.sent,[[4,'command','toggle-panel']]);
 assert.deepEqual(opts(s),[]);
});
