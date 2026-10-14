const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const SEARCH='https://eticket.railway.gov.bd/booking/train/search',CHECKOUT='https://eticket.railway.gov.bd/booking/train/trip-info';
function setup(){
 const data={};let listener;const clone=x=>structuredClone(x);let paused=false,release;
 const storage={get:async k=>clone({[k]:data[k]}),set:async obj=>{if(paused){paused=false;await new Promise(r=>release=r);}Object.assign(data,clone(obj));},remove:async k=>{delete data[k];}};
 const chrome={storage:{session:storage},runtime:{onMessage:{addListener:f=>listener=f}},action:{onClicked:{addListener(){}}},tabs:{onRemoved:{addListener(){}},sendMessage:async()=>{}}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../extension/background.js'),'utf8'),{chrome,URL,Date,Promise});
 const request=(type,extra={},tab=1,url=SEARCH,doc='source')=>new Promise(r=>listener({type,token:'run',...extra},{url,tab:{id:tab},documentId:doc},r));
 const seg=(revision=1)=>({schema:'rar-timing/0.2',revision,segment:{id:'source'},marks:[],waits:[],summary:{}});
 const init=async()=>{await request('acquire');await request('timing_save',{snapshot:seg()});await request('timing_prepare');};
 const raw=(message,sender)=>new Promise(r=>{if(listener(message,sender,r)!==true)r({unhandled:true});});
 return {data,request,raw,init,seg,pause:()=>paused=true,release:()=>release()};
}
const handoffs=r=>r.segments.filter(x=>x.segment.id==='handoff').length;
test('parallel handoff claims are single-use in actual serialized background',async()=>{
 const s=setup();await s.init();await s.request('timing_dispatch');
 await Promise.all(Array.from({length:5},()=>s.request('timing_claim',{},1,CHECKOUT,'checkout')));
 assert.equal(handoffs(await s.request('timing_export')),1);
});
test('landing before dispatch is deferred then matched exactly once',async()=>{
 const s=setup();await s.init();await s.request('timing_claim',{},1,CHECKOUT,'checkout');assert.equal(handoffs(await s.request('timing_export')),0);
 await s.request('timing_dispatch');assert.equal(handoffs(await s.request('timing_export')),1);
});
test('source save and checkout append overlap without lost segments',async()=>{
 const s=setup();await s.init();await s.request('timing_dispatch');s.pause();
 const save=s.request('timing_save',{snapshot:s.seg(3)});await new Promise(r=>setImmediate(r));
 const claim=s.request('timing_claim',{},1,CHECKOUT,'checkout');s.release();await Promise.all([save,claim]);
 const r=await s.request('timing_export');assert.equal(handoffs(r),1);assert.equal(r.segments.find(x=>x.segment.id==='source').revision,3);
 await s.request('timing_save',{snapshot:s.seg(2)});assert.equal((await s.request('timing_export')).segments.find(x=>x.segment.id==='source').revision,3);
});
test('cancelled run rejects delayed preparation, dispatch and saves',async()=>{
 const s=setup();await s.init();await s.request('timing_cancel');
 for(const type of ['timing_prepare','timing_dispatch','timing_save'])assert.equal((await s.request(type,{snapshot:s.seg(2)})).ok,false);
 await s.request('timing_claim',{},1,CHECKOUT,'checkout');assert.equal(handoffs(await s.request('timing_export')),0);
});
test('different real tab or document cannot dispatch or claim the run',async()=>{
 const s=setup();await s.init();assert.equal((await s.request('timing_dispatch',{},1,SEARCH,'other-doc')).ok,false);
 await s.request('timing_dispatch');await s.request('timing_claim',{},2,CHECKOUT,'checkout');
 assert.equal(handoffs(await s.request('timing_export')),0);assert.equal((await s.request('timing_export',{},2)).segments.length,0);
});
test('expired and unarmed runs never acquire a manual checkout',async()=>{
 const s=setup();await s.init();s.data['railTimingTab:1'].pending.expires=0;
 await s.request('timing_claim',{},1,CHECKOUT);assert.equal(handoffs(await s.request('timing_export')),0);
});
test('completed run can export after release and repeated checkout boot is idempotent',async()=>{
 const s=setup();await s.init();await s.request('timing_dispatch');await s.request('release');
 for(let i=0;i<3;i++)await s.request('timing_claim',{},1,CHECKOUT,'new-doc');assert.equal(handoffs(await s.request('timing_export',{},1,CHECKOUT)),1);
});
test('v0.7.3 live: a checkout reached in the same document (single-page route) is claimed only by the document that sent Continue',async()=>{
 // Live 13 Oct 2026 (train.shohoz.com): Continue Purchase pushState-navigates to /booking/train/trip-info; sender.url stays
 // the search URL and sender.tab.url shows the checkout route.
 const s=setup();await s.init();await s.request('timing_dispatch');
 const claim=(doc,path,tabUrl)=>s.raw({type:'timing_claim',wall:Date.now(),...(path?{path}:{})},{url:SEARCH,tab:{id:1,url:tabUrl},documentId:doc});
 assert.equal((await claim('other','/booking/train/trip-info',CHECKOUT)).ok,false,'another document');
 assert.equal((await claim('source',undefined,CHECKOUT)).ok,false,'no route given');
 assert.equal((await claim('source','/booking/train/trip-info',SEARCH)).ok,false,'tab not on checkout');
 assert.equal(handoffs(await s.request('timing_export')),0);
 const r=await claim('source','/booking/train/trip-info',CHECKOUT);assert.equal(r.ok,true);assert.equal(r.claimed,true);
 const x=await s.request('timing_export');assert.equal(x.status,'handoff');assert.equal(handoffs(x),1);
});
test('retained timing history reports how many old segments were truncated',async()=>{
 const s=setup();await s.request('acquire');
 for(let i=0;i<12;i++)await s.request('timing_save',{snapshot:{...s.seg(),segment:{id:'attempt-'+i}}});
 const r=await s.request('timing_export');assert.equal(r.segments.length,8);assert.equal(r.truncated,4);
});
test('same-document search from home prepares metadata and reconciles only the same-origin checkout route',async()=>{
 const s=setup(),HOME='https://eticket.railway.gov.bd/';
 const sender=(tabUrl)=>({url:HOME,tab:{id:1,url:tabUrl},documentId:'source'});
 await s.raw({type:'acquire',token:'run'},sender(SEARCH));
 await s.raw({type:'timing_save',token:'run',snapshot:s.seg()},sender(SEARCH));
 const expected={seats:['GA-1','GA-2'],targetCount:2,requestedCount:2,coach:'GA',trainId:'771',className:'SNIGDHA',trip:{from:'Dhaka',to:'Santahar',date:'2026-10-23',className:'SNIGDHA'}};
 assert.equal((await s.raw({type:'timing_prepare',token:'run',path:'/booking/train/search',expected},sender(SEARCH))).ok,true);
 assert.equal((await s.raw({type:'timing_dispatch',token:'run'},sender(SEARCH))).ok,true);
 assert.equal((await s.raw({type:'timing_claim',path:'/booking/train/trip-info'},sender('https://train.shohoz.com/booking/train/trip-info'))).ok,false);
 const r=await s.raw({type:'timing_claim',path:'/booking/train/trip-info'},sender(CHECKOUT));assert.equal(r.claimed,true);assert.equal(r.expected.trainId,'771');assert.equal(r.expected.trip.to,'Santahar');
});

