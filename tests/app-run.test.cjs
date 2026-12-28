// Runs started from the RAR Rail app: what a window accepts, when it starts, and what the worker keeps to itself.
const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm'),fs=require('node:fs');
globalThis.RRAppLink=require('../extension/app-link.js');
const L=globalThis.RRAppLink,R=require('../extension/app-run.js');
const trip={from:'Dhaka',to:"Cox's Bazar",date:'2027-01-07',className:'SNIGDHA'};
const raw=(more={})=>({id:'c1',releaseAt:null,place:[1,2],trip,settings:{train:'816',count:3,min:3,first:'KHA, KA',lane:[1,2],retry:true,every:3,limit:30,autoAgree:true},...more});
const turn=()=>new Promise(r=>setImmediate(r));

test('a command is checked like a link and never carries the disclaimer opt-in',()=>{
  const c=L.command(raw(),1000);
  assert.deepEqual([c.settings.trainId,c.settings.count,c.settings.lane,c.place,c.trip],['816',3,{index:1,of:2},{index:1,of:2},trip]);
  assert.ok(!('autoAgree' in L.forPro(c.settings,{})));
  for(const bad of [null,{},raw({trip:{...trip,from:'<b>'}}),raw({trip:{...trip,className:'x y'}}),raw({settings:null}),raw({settings:{train:'drop'}})])assert.equal(L.command(bad,1000),null);
  assert.deepEqual(L.command(raw({place:[5,9]}),1000).place,{index:0,of:1});
});
test('only a complete link code is read',()=>{
  const code='a'.repeat(43);
  assert.equal(R.linkCode(`https://eticket.railway.gov.bd/#rarlink=${code}`),code);
  for(const bad of [undefined,'https://x/#rarlink=short',`https://x/#rar=${code}`])assert.equal(R.linkCode(bad),null);
});
function window(answers,{busy=false,taken=true}={}){
  const log=[],state={busy,phase:'ready'};let release;
  const send=async m=>{log.push(m);if(m.type==='app_sync')return answers.shift()||{ok:true,next:20000};if(m.type==='app_take')return {ok:true,taken};
    if(m.type==='app_wait')return new Promise(r=>{release=()=>r({ok:true});});return {ok:true};};
  const seen=[];
  const w=R.create({send,state:()=>({...state}),run:async(c,scheduled)=>{seen.push(['run',c.id,scheduled]);},stop:()=>seen.push(['stop']),hold:c=>seen.push(['hold',c.id]),changed:l=>seen.push(['link',l&&l.number])});
  return {w,log,seen,next:async()=>{release?.();for(let i=0;i<6;i++)await turn();}};
}
test('a Run is taken once and started; a second tab that lost it starts nothing',async()=>{
  const a=window([{ok:true,next:2000,command:raw()}]);a.w.begin({number:2});await a.next();
  assert.deepEqual(a.seen,[['link',2],['run','c1',false]]);assert.equal(a.log.find(m=>m.type==='app_take').sig,L.sigOf('816',trip));a.w.end();
  const b=window([{ok:true,next:2000,command:raw()}],{taken:false});b.w.begin({number:2});await b.next();assert.deepEqual(b.seen,[['link',2]]);b.w.end();
});
test('a busy window leaves a new Run alone but obeys Stop',async()=>{
  const a=window([{ok:true,next:2000,command:raw()},{ok:true,next:2000,stop:'s1'}],{busy:true});a.w.begin({number:1});await a.next();
  assert.deepEqual(a.seen,[['link',1]]);await a.next();assert.deepEqual(a.seen.at(-1),['stop']);a.w.end();
});
test('a Run for later is held, and armed shortly before the tickets open',async()=>{
  const a=window([{ok:true,next:20000,command:raw({releaseAt:Date.now()+3600000})},{ok:true,next:20000,command:raw({releaseAt:Date.now()+100000})}]);
  a.w.begin({number:1});await a.next();assert.deepEqual(a.seen.at(-1),['hold','c1']);assert.ok(!a.log.some(m=>m.type==='app_take'));
  await a.next();assert.deepEqual(a.seen.at(-1),['run','c1',true]);a.w.end();
});
test('an ended link stops the questions',async()=>{
  const a=window([{ok:false,unlinked:true}]);a.w.begin({number:1});await a.next();
  assert.deepEqual(a.seen.at(-1),['link',null]);assert.ok(!a.log.some(m=>m.type==='app_wait'));
});

function worker(fetch){
  const store=init=>{const data={...init};return {data,get:async k=>({[k]:data[k]}),set:async o=>{Object.assign(data,o);},remove:async k=>{delete data[k];}};};
  const local=store({}),session=store({}),moves=[];let listener;
  const chrome={storage:{local,session},runtime:{getManifest:()=>({version:'0.12.0'}),onMessage:{addListener:f=>listener=f}},action:{onClicked:{addListener(){}}},
    tabs:{onRemoved:{addListener(){}},sendMessage:async()=>{},update:async()=>{}},windows:{update:async(id,o)=>{moves.push([id,o]);},get:async()=>({state:'maximized'})}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../extension/background.js'),'utf8'),{chrome,URL,Date,Promise,JSON,setTimeout,AbortSignal,fetch});
  const ask=(message,tab=1,url='https://eticket.railway.gov.bd/')=>new Promise(resolve=>{if(!listener(message,{url,tab:{id:tab,windowId:7}},resolve))resolve(undefined);});
  return {ask,local,session,moves};
}
const app=replies=>{const calls=[];return {calls,fetch:async(url,init)=>{calls.push({url,...init,body:JSON.parse(init.body)});const [status,data]=replies[url.split('/').pop()](JSON.parse(init.body));return {status,json:async()=>data};}};};
const code='c'.repeat(43),token='t'.repeat(43);
const linkReply=b=>[200,{number:2,owner:'Ruhul',...(b.confirm?{token}:{})}];

test('worker: the key is stored only after the user agreed and never reaches the page',async()=>{
  const a=app({link:linkReply}),w=worker(a.fetch);
  assert.equal((await w.ask({type:'app_link',code})).link.owner,'Ruhul');assert.equal(w.local.data.rarRailApp,undefined);
  const r=await w.ask({type:'app_link',code,confirm:true});assert.ok(!JSON.stringify(r).includes(token));
  assert.equal(w.local.data.rarRailApp.token,token);assert.ok(!JSON.stringify(await w.ask({type:'app_status'})).includes(token));
  assert.ok(a.calls.every(c=>c.url.startsWith('https://rail.freebangla.com/api/window/')&&c.credentials==='omit'));
  assert.equal(await w.ask({type:'app_link',code},1,'https://evil.example/'),undefined);
});
test('worker: one tab speaks for the profile, and a status names the Run only for the same journey',async()=>{
  const a=app({link:linkReply,take:()=>[200,{taken:true}],sync:()=>[200,{next:2000}]}),w=worker(a.fetch);
  assert.equal((await w.ask({type:'app_sync',state:{}})).unlinked,true);
  await w.ask({type:'app_link',code,confirm:true});await w.ask({type:'app_take',id:'c1',sig:'S'});
  const state=(sig,more)=>({type:'app_sync',state:{sig,visible:true,busy:false,...more}});
  assert.ok((await w.ask(state('S'))).ok);assert.equal(a.calls.at(-1).body.state.run,'c1');assert.ok(!('sig' in a.calls.at(-1).body.state));
  await w.ask(state('other'));assert.equal(a.calls.at(-1).body.state.run,null);
  assert.equal((await w.ask(state('S'),2)).ok,false);assert.ok((await w.ask(state('S',{busy:true}),2)).ok,'a running tab takes over');
});
test('worker: a removed link is forgotten',async()=>{
  const a=app({link:linkReply,sync:()=>[401,{}]}),w=worker(a.fetch);await w.ask({type:'app_link',code,confirm:true});
  assert.equal((await w.ask({type:'app_sync',state:{}})).unlinked,true);assert.equal(w.local.data.rarRailApp,undefined);
});
test('worker: windows of several IDs share the screen; one alone only comes to the front',async()=>{
  const a=app({link:linkReply}),w=worker(a.fetch);await w.ask({type:'app_link',code,confirm:true});
  const area={left:0,top:0,width:1920,height:1040};
  await w.ask({type:'app_place',index:3,of:4,area});assert.equal(JSON.stringify(w.moves[1][1]),JSON.stringify({left:960,top:520,width:960,height:520}));
  await w.ask({type:'app_place',index:1,of:2,area});assert.equal(JSON.stringify(w.moves[4][1]),JSON.stringify({left:960,top:0,width:960,height:1040}));
  w.moves.length=0;await w.ask({type:'app_place',index:0,of:1,area});assert.equal(JSON.stringify(w.moves),JSON.stringify([[7,{focused:true}]]));
});
