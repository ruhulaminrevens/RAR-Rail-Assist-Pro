const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../extension/core'),E=require('../extension/engine'),{fixture}=require('./fixture.cjs');
const seats=states=>states.map((state,i)=>({id:`GA-${i+1}`,coach:'GA',state,x:[0,45,90,195,240][i%5],y:Math.floor(i/5)*45,w:35,h:35}));
for(const n of [2,3,4])test(`family ${n}: exact quantity includes a pair, selected first`,()=>{
 const map=seats(['available','available','booked','available','booked','available','booked','available','booked','available']);
 const g=C.chooseSeats(map,n,'family');assert.equal(g.seats.length,n);assert.equal(new Set(g.seats.map(s=>s.id)).size,n);
 assert.ok(C.familyPairValid(map,g.seats.slice(0,2).map(s=>s.id)));assert.deepEqual(g.pair,g.seats.slice(0,2).map(s=>s.id));
});
test('family rejects isolated available seats even when enough exist',()=>{
 const map=seats(['available','booked','available','available','booked','available','booked','available','available','booked']);
 for(const n of [2,3,4])assert.throws(()=>C.chooseSeats(map,n,'family'),/Family rule/);
});
test('aisle and overlapping tiles are never an adjacent pair',()=>{
 const map=seats(['booked','booked','available','available','booked']);assert.throws(()=>C.chooseSeats(map,2,'family'));
 assert.equal(C.familyPairValid([{id:'a',coach:'x',x:0,y:0,w:35,h:35},{id:'b',coach:'x',x:10,y:0,w:35,h:35}],['a','b']),false);
});
test('family requires at least two seats',()=>assert.throws(()=>C.chooseSeats(seats(['available']),1,'family')));
test('family invariant across 1024 availability patterns and 2/3/4 counts',()=>{
 for(let mask=0;mask<1024;mask++){
   const map=seats(Array.from({length:10},(_,i)=>mask&(1<<i)?'available':'booked'));
   for(const n of [2,3,4]){let g;try{g=C.chooseSeats(map,n,'family');}catch{continue;}
    assert.equal(g.seats.length,n);assert.ok(g.seats.every(s=>s.state==='available'));assert.ok(C.familyPairValid(map,g.seats.map(s=>s.id)));
   }
 }
});
test('family engine refuses all coaches without a pair: zero seat clicks',async()=>{
 const f=fixture({maps:{GA:['available','booked','available','available','booked']}});
 await assert.rejects(E.create(f.adapter,f.driver).run({...f.plan,count:3,mode:'family'}));assert.deepEqual(f.calls,[]);
});
test('Stop during pre-Continue await prevents Continue',async()=>{
 const f=fixture();await assert.rejects(E.create(f.adapter,{...f.driver,prepareContinue:async()=>f.stop()}).run({...f.plan,mode:'family'}),/Stopped/);
 assert.ok(!f.calls.includes('continue'));
});
test('geometry changes during preparation prevent family Continue',async()=>{
 const f=fixture();await assert.rejects(E.create(f.adapter,{...f.driver,prepareContinue:async()=>{f.document.querySelector('[data-seat="GA-2"]').dataset.x='100';}}).run({...f.plan,mode:'family'}),/layout/);
 assert.ok(!f.calls.includes('continue'));
});
test('replacement selected IDs cannot pass final quantity-only check',async()=>{
 const f=fixture();await assert.rejects(E.create(f.adapter,{...f.driver,prepareContinue:async()=>{
 f.document.querySelector('#summary tbody').innerHTML='<tr><td>SNIGDHA</td><td>GA-4</td><td>790</td></tr><tr><td>SNIGDHA</td><td>GA-5</td><td>790</td></tr>';
 }}).run({...f.plan,mode:'family'}));assert.ok(!f.calls.includes('continue'));
});
test('fresh snapshots read changed legend, geometry and replaced nodes',()=>{
 const f=fixture({opaque:true});const first=f.adapter.seats('771');
 const node=f.document.querySelector('[data-seat="GA-1"]');node.dataset.bg='rgb(252, 192, 12)';node.dataset.x='321';
 const next=f.adapter.seats('771').items.find(s=>s.id==='GA-1');assert.equal(next.state,'blocked');assert.equal(next.x,321);
 f.render();const last=f.adapter.seats('771');assert.notEqual(last.items[0].node,first.items[0].node);assert.equal(last.items[0].state,'available');
});
test('booking error diagnostics identify page without train mismatch',()=>{
 const f=fixture({url:'https://eticket.railway.gov.bd/booking/train/error'});const d=f.adapter.diagnostics('771');assert.equal(d.pageType,'booking_error');assert.equal(d.hasSeatMap,false);assert.equal(d.seatError,undefined);
});

// --- v0.6.0: best group inside one coach ---
const grid=(rows,cols=[0,45,150,195])=>rows.flatMap((r,ri)=>r.map((state,ci)=>({id:`KA-${ri*cols.length+ci+1}`,coach:'KA',state,x:cols[ci],y:ri*45,w:35,h:35})));
const A_='available',B_='booked';
test('4 seats prefer two side-by-side pairs over a pair plus single seats',()=>{
 const map=grid([[A_,A_,A_,B_],[A_,A_,B_,A_],[B_,A_,A_,A_]]);const g=C.chooseSeats(map,4,'family');
 assert.deepEqual(g.seats.map(s=>s.id),['KA-1','KA-2','KA-5','KA-6']);assert.equal(g.adjacentPairs,2);
});
test('3 seats take a full three-seat row block when one exists',()=>{
 const map=grid([[A_,A_,B_,A_,A_],[A_,A_,A_,B_,B_]],[0,45,90,195,240]);const g=C.chooseSeats(map,3,'family');
 assert.deepEqual(g.seats.map(s=>s.id),['KA-6','KA-7','KA-8']);assert.equal(g.kind,'adjacent');
});
test('2 seats break equal-preference ties by the top-most, left-most pair',()=>{
 const map=grid([[B_,A_,A_,A_],[A_,A_,B_,B_]]);assert.deepEqual(C.chooseSeats(map,2,'family').seats.map(s=>s.id),['KA-3','KA-4']);
});
test('engine marks no-group failures retryable and anything after a seat click not retryable',async()=>{
 const f=fixture({maps:{GA:['available','booked','available']}});
 const e1=await E.create(f.adapter,f.driver).run({...f.plan,count:2,mode:'family'}).catch(e=>e);
 assert.equal(e1.code,'no_group');assert.equal(e1.retryable,true);assert.deepEqual(f.calls,[]);
 const g=fixture({maps:{GA:['available','available']},conflict:'GA-2'});
 const e2=await E.create(g.adapter,g.driver).run({...g.plan,mode:'family'}).catch(e=>e);
 assert.equal(e2.afterClick,true);assert.equal(e2.retryable,false);
 const h=fixture({extraDialog:true,maps:{GA:['booked'],XTR2:['available','available']}});
 const e3=await E.create(h.adapter,h.driver).run({...h.plan,mode:'family',includeExtra:true}).catch(e=>e);
 assert.equal(e3.code,'blocker');assert.equal(e3.retryable,false);
});
test('coach discovery tries the coach advertising the most seats first after the open coach',async()=>{
 const f=fixture({maps:{GA:['booked'],HA:['available','available'],UMA:['available','available']},advertisedCounts:{GA:0,HA:2,UMA:6}});
 const r=await E.create(f.adapter,f.driver).run({...f.plan,mode:'family',count:2});
 assert.equal(r.coach,'UMA');assert.ok(!f.calls.includes('coach:HA'));
});

