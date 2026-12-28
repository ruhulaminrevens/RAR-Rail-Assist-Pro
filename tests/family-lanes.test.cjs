// Several family IDs searching at the same moment: each has its own rows, and nobody is left with a single seat.
const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../extension/core'),L=require('../extension/app-link.js'),{harness}=require('./harness.cjs');
const coach=(rows,free=()=>true)=>Array.from({length:rows*5},(_,i)=>({id:`GA-${i+1}`,coach:'GA',state:free(Math.floor(i/5),i%5)?'available':'booked',x:[0,45,90,195,240][i%5],y:Math.floor(i/5)*45,w:35,h:35}));
const opts={maxRows:2,relaxRows:true};
const ids=g=>g.seats.map(s=>s.id);
test('four IDs in one coach choose four different groups',()=>{
  const map=coach(16),all=[0,1,2,3].flatMap(index=>ids(C.chooseSeatRange(map,4,4,'family',{...opts,lane:{index,of:4}})));
  assert.equal(new Set(all).size,16);
});
test('an ID whose own rows are full still takes seats elsewhere in the coach',()=>{
  const g=C.chooseSeatRange(coach(16,row=>row===12),4,4,'family',{...opts,lane:{index:0,of:4}});
  assert.equal(g.seats.length,4);assert.ok(g.seats.every(s=>s.state==='available'&&s.y===12*45));
});
test('the full count elsewhere in the coach comes before a smaller group in the own rows',()=>{
  const g=C.chooseSeatRange(coach(16,(row,col)=>row===1&&col>2||row===12),4,2,'family',{...opts,lane:{index:0,of:4}});
  assert.equal(g.targetCount,4);
});
test('a damaged lane changes nothing',()=>{
  const plain=ids(C.chooseSeatRange(coach(16),4,4,'family',opts));
  for(const lane of [null,{index:4,of:4},{index:0,of:9},{index:'0',of:4}])assert.deepEqual(ids(C.chooseSeatRange(coach(16),4,4,'family',{...opts,lane})),plain);
});
test('pair split: four become two, never three; three never become two',()=>{
  const three=coach(8,(row,col)=>row===3&&col<3);
  assert.equal(C.chooseSeatRange(three,4,2,'family',opts).targetCount,3);
  assert.equal(C.chooseSeatRange(three,4,2,'family',{...opts,pairSplit:true}).targetCount,2);
  const two=coach(8,(row,col)=>row===3&&col>2);
  assert.throws(()=>C.chooseSeatRange(two,3,2,'family',{...opts,pairSplit:true}));
  assert.throws(()=>C.chooseSeatRange(three,4,4,'family',{...opts,pairSplit:true}),'a smaller group still needs permission');
});
const NOW=Date.parse('2026-09-13T01:59:00Z'),KEY='rarRailAuto2:eticket.railway.gov.bd';
const url=data=>`https://eticket.railway.gov.bd/booking/train/search?fromcity=Dhaka&tocity=Santahar&doj=23-Sep-2026&class=SNIGDHA#rar=${encodeURIComponent(JSON.stringify({v:1,at:NOW-5000,train:'771',count:4,min:2,...data}))}`;
test('the app link carries the place of this ID; anything else is dropped',()=>{
  assert.deepEqual(L.settings(url({pairs:true,lane:[2,4]}),NOW).lane,{index:2,of:4});
  for(const lane of [[4,4],[0,1],[0,5],['0',4],'x',null,undefined])assert.equal(L.settings(url({lane}),NOW).lane,null);
  assert.equal(L.settings(url({pairs:'yes'}),NOW).pairSplit,false);
});
test('the panel shows which family ID it is and saves both choices',async()=>{
  const h=await harness({url:url({pairs:true,lane:[1,4]})});
  assert.deepEqual(h.errors,[]);assert.match(h.$('appNote').textContent,/ID 2\/4/);
  assert.equal(h.$('pairSplit').checked,true);assert.equal(h.storage[KEY].pairSplit,true);assert.deepEqual(h.storage[KEY].lane,{index:1,of:4});
});
