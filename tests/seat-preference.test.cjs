const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../extension/core.js'),E=require('../extension/engine.js'),{fixture}=require('./fixture.cjs');

// Geometry reconstructed from the user's marked screenshots, with fictional availability.
// The screenshots establish the layout, not which seats can currently be reserved.
const schaRows=[[3,null,2,1],[7,6,5,4],[11,10,9,8],[15,14,13,12],[19,18,17,16],[23,22,21,20],[27,26,25,24],
 [31,30,29,28],[35,34,33,32],[39,38,37,36],[43,42,41,40],[47,46,45,44],[51,50,49,48],[54,53,null,52],[null,null,null,55]];
function scha(free=null){return schaRows.flatMap((row,r)=>row.flatMap((n,c)=>n===null?[]:[{id:`SCHA-${n}`,coach:'SCHA',state:free===null||free.includes(n)?'available':'blocked',x:[0,45,150,195][c],y:r*45+(r>6?45:0),w:35,h:35}]));}
function grid(rows=9,{cols=[0,45,150,195],gapAfter=null,free=null,ys=null,coach='KA'}={}){
 return Array.from({length:rows},(_,r)=>cols.map((x,c)=>{const n=r*cols.length+c+1;return {id:`${coach}-${n}`,coach,state:free===null||free.includes(n)?'available':'blocked',x,y:ys?.[r]??r*45+(gapAfter!==null&&r>gapAfter?45:0),w:35,h:35};})).flat();
}
const uma=free=>grid(21,{cols:[0,45,150,195,240],gapAfter:10,coach:'UMA',free});
const ids=g=>g.seats.map(s=>s.id);
const choose=(map,n,opts={maxRows:2})=>C.chooseSeats(map,n,'family',opts);
function checkGroup(map,g,n){
 assert.equal(g.seats.length,n);assert.ok(g.seats.every(s=>s.state==='available'));
 assert.deepEqual(g.pair,ids(g).slice(0,2));assert.equal(C.familyGroupValid(map,ids(g),g.pair,2),true);
}

for(const [name,build,marked]of [
 ['55-seat SCHA',scha,[1,2,3,24,25,26,27,28,29,30,31,52,53,54,55]],
 ['105-seat UMA',uma,[1,2,3,4,5,51,52,53,54,55,56,57,58,59,60,101,102,103,104,105]]
])for(const n of [2,3,4])test(`${name}: ${n} seats use ordinary rows when equally connected groups exist`,()=>{
 const map=build(),g=choose(map,n);checkGroup(map,g,n);
 assert.ok(g.seats.every(s=>!marked.includes(Number(s.id.split('-')[1]))));
 assert.deepEqual(g.preference,{deprioritizedSeats:0,endRowSeats:0,wideGapSeats:0});
});

test('marked front, middle-gap and rear pairs lose to the same-quality ordinary pair',()=>{
 const map=scha([1,2,26,27,30,31,53,54,18,19]);assert.deepEqual(ids(choose(map,2)),['SCHA-19','SCHA-18']);
});
test('a sparse final seat keeps the preceding incomplete row in the end zone',()=>{
 const map=scha([50,51,53,54,55]),g=choose(map,2);assert.deepEqual(ids(g),['SCHA-51','SCHA-50']);assert.equal(g.preference.endRowSeats,0);
});
test('the first row remains usable when it is the only valid pair',()=>{
 const map=uma([1,2]),g=choose(map,2);checkGroup(map,g,2);assert.deepEqual(ids(g),['UMA-1','UMA-2']);assert.equal(g.preference.endRowSeats,2);
});
test('middle-gap 2+2 remains usable when it is the only close four-seat group',()=>{
 const map=scha([26,27,30,31]),g=choose(map,4);checkGroup(map,g,4);assert.equal(g.adjacentPairs,2);assert.equal(g.preference.wideGapSeats,4);
});
test('uniform spacing does not penalize a middle row by its seat number or position',()=>{
 const map=grid(7,{free:[13,14,17,18]}),g=choose(map,2);assert.deepEqual(ids(g),['KA-13','KA-14']);assert.equal(g.preference.wideGapSeats,0);
});
test('small row-spacing variations are not a special middle gap',()=>{
 const map=grid(7,{free:[13,14,17,18],ys:[0,45,90,140,185,230,275]});assert.deepEqual(ids(choose(map,2)),['KA-13','KA-14']);
});
test('a large gap immediately after the front row does not invent an internal facing zone',()=>{
 const map=grid(7,{free:[5,6,9,10],gapAfter:0}),g=choose(map,2);assert.deepEqual(ids(g),['KA-9','KA-10']);assert.equal(g.preference.wideGapSeats,0); // nearer the middle
});
test('blocked seats preserve the real row structure when only two pairs are available',()=>{
 const map=uma([6,7,96,97]),g=choose(map,2);assert.deepEqual(ids(g),['UMA-96','UMA-97']);assert.equal(g.preference.deprioritizedSeats,0);
});
test('requested four seats in an end row outrank a comfortable reduced-count fallback',()=>{
 const map=grid(9,{free:[1,2,3,4,21,22]}),g=C.chooseSeatRange(map,4,2,'family',{maxRows:2});
 assert.equal(g.targetCount,4);checkGroup(map,g,4);assert.equal(g.preference.endRowSeats,4);
});
test('a connected three-seat block retains priority over an ordinary pair plus a singleton',()=>{
 const map=grid(9,{cols:[0,45,90,195,240],free:[1,2,3,21,22,24]}),g=choose(map,3);
 assert.equal(g.kind,'adjacent');assert.equal(g.adjacentPairs,2);assert.deepEqual(ids(g),['KA-1','KA-2','KA-3']);
});
test('preferred-row third seat is not hidden behind eight nearby middle-gap seats',()=>{
 const map=scha([22,23,24,25,26,27,28,29,30,31,50]),g=choose(map,3,{maxRows:null});
 assert.equal(g.preference.deprioritizedSeats,0);assert.deepEqual(new Set(ids(g)),new Set(['SCHA-23','SCHA-22','SCHA-50']));
});
test('ordinary 2+2 is considered even when its second pair is beyond the nearest eight seats',()=>{
 const free=[2,3,4,6,7,51,52]; // v0.9.1: without KA-1, rows 1–2 hold no 2 × 2 blockfor(let r=2;r<=8;r++)free.push(r*5+1,r*5+3,r*5+5);
 const map=grid(13,{cols:[0,45,150,195,240],free}),g=choose(map,4,{maxRows:null});
 assert.equal(g.adjacentPairs,2);assert.equal(g.preference.deprioritizedSeats,0);
 assert.deepEqual(new Set(ids(g)),new Set(['KA-6','KA-7','KA-51','KA-52']));
});
test('row preference never relaxes the user close-rows condition',()=>{
 const map=grid(9,{free:[1,2,3,4,13,14,29,30]}),g=choose(map,4);
 checkGroup(map,g,4);assert.deepEqual(new Set(ids(g)),new Set(['KA-1','KA-2','KA-3','KA-4']));
});
test('seat-label changes, input order, zoom and translation keep the same geometric choice',()=>{
 const map=scha([1,2,26,27,30,31,53,54,18,19]),before=JSON.stringify(map),g=choose(map,2);
 const changed=map.map(s=>({...s,id:`OTHER-${1000-Number(s.id.split('-')[1])}`,coach:'OTHER',x:s.x*1.75+700,y:s.y*1.75-400,w:s.w*1.75,h:s.h*1.75})).reverse();
 assert.deepEqual(choose(changed,2).seats.map(s=>1000-Number(s.id.split('-')[1])),g.seats.map(s=>Number(s.id.split('-')[1])));
 assert.equal(JSON.stringify(map),before);
});
test('Run clicks the preferred ordinary pair first and checks Continue normally',async()=>{
 const f=fixture({maps:{GA:Array(35).fill('available')}}),r=await E.create(f.adapter,f.driver).run({...f.plan,mode:'family',closeRows:true});
 assert.deepEqual(f.calls,['seat:GA-19','seat:GA-20','continue']);assert.deepEqual(r.pair,['GA-19','GA-20']);assert.equal(r.preference.deprioritizedSeats,0);
});
test('a preferred-seat conflict after the first click does not restart with an end-row pair',async()=>{
 const f=fixture({maps:{GA:Array(35).fill('available')},conflict:'GA-20'});
 await assert.rejects(E.create(f.adapter,f.driver).run({...f.plan,mode:'family',closeRows:true}),e=>e.afterClick===true&&e.retryable===false);
 assert.deepEqual(f.calls,['seat:GA-19','seat:GA-20']);assert.deepEqual([...f.selected],['GA-19']);
});
