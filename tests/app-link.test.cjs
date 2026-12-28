// Hand-over with the RAR Rail app: the link format, what is refused, and what the panel does with it.
const {test}=require('node:test');const assert=require('node:assert/strict');
const L=require('../extension/app-link.js');const {harness}=require('./harness.cjs');
const SEARCH='https://eticket.railway.gov.bd/booking/train/search?fromcity=Dhaka&tocity=Santahar&doj=23-Sep-2026&class=SNIGDHA';
const KEY='rarRailAuto2:eticket.railway.gov.bd',NOW=Date.parse('2026-09-13T01:59:00Z');
const FULL={v:1,at:NOW-5000,train:'771',slot:'06-12',backups:[['705','SNIGDHA']],count:3,min:2,comfort:'flexible',pair:'separate',sameRows:true,flex:true,coach:'auto',first:'GHA, UMA',skip:'TA',scan:false,xtr:true,
  release:{date:'2026-09-13',time:'08:30'},retry:true,every:5,limit:0,sound:false};
const address=data=>`${SEARCH}#rar=${encodeURIComponent(JSON.stringify(data))}`;
const dataOf=link=>JSON.parse(decodeURIComponent(link.split('=').slice(1).join('=')));
test('settings link: valid choices are read, damaged or used links are ignored',()=>{
  const s=L.settings(address(FULL),NOW);
  assert.deepEqual([s.trainId,s.count,s.minCount,s.backups,s.coachFirst,s.release],['771',3,2,[{trainId:'705',className:'SNIGDHA'}],'GHA, UMA',{date:'2026-09-13',time:'08:30'}]);
  for(const bad of [SEARCH,`${SEARCH}#rar=%7Bbroken`,address({...FULL,v:2}),address({...FULL,at:NOW-25*3600000}),address({...FULL,at:NOW+3600000}),address([FULL]),`${SEARCH}#rar=${'x'.repeat(7000)}`,undefined])assert.equal(L.settings(bad,NOW),null);
  assert.equal(L.settings(address(FULL),NOW,FULL.at),null,'the same link is used once');
});
test('settings link: unknown values fall back to safe ones',()=>{
  const s=L.settings(address({v:1,at:NOW,train:'<b>',slot:'x',count:9,min:7,coach:'<img>',first:'GHA,<script>',backups:[['1','x'],'no',null],xtr:'yes',every:1,limit:999,release:{date:'2026-09-13',time:'29:00'},autoAgree:true}),NOW);
  assert.deepEqual([s.trainId,s.timeSlot,s.count,s.minCount,s.coach,s.coachFirst,s.backups,s.includeExtra,s.retryEvery,s.retryLimit,s.release],['','',2,2,'auto','GHA',[],false,3,30,null]);
  for(const saved of [L.forPro(s,{}),L.forAssist(s,{})])assert.ok(!('autoAgree' in saved),'the disclaimer opt-in never comes from a link');
});
test('the panel fills in the app choices, asks the user to check them, and starts nothing',async()=>{
  const h=await harness({url:address(FULL),storage:{[KEY]:{count:1,trainId:'705',trip:{from:'Old',to:'Old',date:'2026-01-01',className:'AC_B'},autoAgree:false}}});
  assert.deepEqual(h.errors,[]);
  const cfg=h.storage[KEY];
  assert.equal(cfg.trainId,'771');assert.equal(cfg.count,3);assert.equal(cfg.includeExtra,true);assert.equal(cfg.sound,false);assert.equal(cfg.retryEvery,5);assert.equal(cfg.autoAgree,false);
  assert.equal(cfg.trip.from,'Dhaka');assert.equal(cfg.appLinkAt,FULL.at);
  assert.equal(h.$('appNote').hidden,false);assert.match(h.$('appNote').textContent,/RAR Rail app/);
  assert.equal(h.$('releaseDate').value,'2026-09-13');assert.equal(h.$('releaseTime').value,'08:30:00');assert.ok(h.$('armBox').open);
  assert.deepEqual(h.replaced,['/booking/train/search?fromcity=Dhaka&tocity=Santahar&doj=23-Sep-2026&class=SNIGDHA']);
  assert.ok(!h.messages.some(m=>['acquire','assigned'].includes(m.type)));assert.deepEqual(h.calls,[]);
});
test('without an app link nothing changes and no note is shown',async()=>{
  const h=await harness({storage:{[KEY]:{count:4,trainId:'705'}}});
  assert.equal(h.$('appNote').hidden,true);assert.equal(h.$('count').value,'4');assert.deepEqual(h.replaced,[]);
});
test('seat counts of the search page go to the app as train, class and number only',async()=>{
  const h=await harness({classBoxes:{SNIGDHA:{online:7,total:20}}});
  h.$('counts').onclick();
  const [link,target,features]=h.opened[0],d=dataOf(link);
  assert.ok(link.startsWith('https://rail.freebangla.com/#seats='));assert.equal(target,'_blank');assert.equal(features,'noopener');
  assert.deepEqual([d.from,d.to,d.date],['Dhaka','Santahar','2026-09-23']);assert.deepEqual(d.rows.find(r=>r[0]==='771'&&r[1]==='SNIGDHA'),['771','SNIGDHA',7]);
  assert.ok(!d.rows.some(r=>r[0]==='705'),'a class without a readable count is left out');
});
test('held seats: result link needs train, journey and seats, and a mismatch uses only what the site shows',()=>{
  const trip={from:'Dhaka',to:"Cox's Bazar",date:'2026-09-23',className:'SNIGDHA'},expected={trainId:'771',coach:'GHA',className:'SNIGDHA',seats:['GHA-7','GHA-8'],trip};
  const d=dataOf(L.resultLink({actual:{seats:[],coach:'',className:''},expected},NOW));
  assert.deepEqual(d,{v:1,at:NOW,train:'771',cls:'SNIGDHA',coach:'GHA',seats:['GHA-7','GHA-8'],from:'Dhaka',to:"Cox's Bazar",date:'2026-09-23'});
  assert.equal(L.resultLink({actual:{seats:['KA-1'],coach:'KA',className:'SNIGDHA'},expected,mismatch:true},NOW),null);
  assert.deepEqual(dataOf(L.resultLink({actual:{seats:['KA-1'],coach:'KA',className:'SNIGDHA',trainId:'705',trip},expected,mismatch:true},NOW)).seats,['KA-1']);
  assert.equal(L.resultLink({actual:null,expected:null},NOW),null);
});
test('checkout shows the hand-over button only when the seats are known',async()=>{
  const tripInfo='https://eticket.railway.gov.bd/booking/train/trip-info';
  const expected={requestedCount:2,targetCount:2,trainId:'705',coach:'GHA',className:'SNIGDHA',seats:['GHA-7','GHA-8'],trip:{from:'Dhaka',to:'Santahar',date:'2026-09-23',className:'SNIGDHA'}};
  const h=await harness({url:tripInfo,session:{'railTimingTab:1':{origin:'https://eticket.railway.gov.bd',status:'handoff',expected,segments:[]}},checkoutHtml:'<h2>EKOTA EXPRESS (705)</h2><p>Coach: GHA</p><p>Class: SNIGDHA</p><span>GHA-7</span><span>GHA-8</span>'});
  assert.equal(h.$('toApp').hidden,false);h.$('toApp').onclick();
  assert.ok(h.opened[0][0].startsWith('https://rail.freebangla.com/#result='));assert.deepEqual(dataOf(h.opened[0][0]).seats,['GHA-7','GHA-8']);
  const empty=await harness({url:tripInfo,checkoutHtml:'<h2>Enter your OTP code</h2>'});assert.equal(empty.$('toApp').hidden,true);
});
