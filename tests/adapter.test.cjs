const {test}=require('node:test');const assert=require('node:assert/strict');
const A=require('../extension/site-adapter.js'),C=require('../extension/core.js');const {fixture,URL_DEFAULT}=require('./fixture.cjs');
test('reads real selector names from a synthetic public search and two separate train cards',()=>{
  const f=fixture();assert.deepEqual(f.adapter.trains().map(t=>t.id),['771','705']);assert.equal(f.adapter.classSection('771','SNIGDHA').button.closest('article').id,'train771');
  assert.deepEqual(f.adapter.journey().trip,{from:'Dhaka',to:'Santahar',date:'2026-09-23',className:'SNIGDHA'});
});
test('coach identity ignores availability-count changes',()=>{assert.equal(A.coachName('GA - 10 Seat(s)'),'GA');assert.equal(A.coachName('GA - 0 Seat(s)'),'GA');assert.equal(A.coachCount('XTR2 - 13 Seat(s)'),13);});
test('available and unavailable class names cannot be confused',()=>{
  for(const c of ['seat-unavailable','seat-booked','seatInProgress','is_disabled'])assert.equal(A.classState(c),'blocked');
  assert.equal(A.classState('seat-available'),'available');assert.equal(A.classState('seatUnreserved'),'available');assert.equal(A.classState('emptyUnknown'),'unknown');
});
test('maps nested seat labels to one actual button each; ignores the selected-seat table',()=>{
  const f=fixture({selectedDisabled:true});let s=f.adapter.seats('771');assert.equal(s.items.length,8);assert.equal(s.items[0].node.tagName,'BUTTON');
  s.items[0].node.click();s=f.adapter.seats('771');assert.equal(s.items.length,8);assert.equal(s.items[0].state,'selected');assert.equal(s.items[0].evidence,'seat-summary');assert.deepEqual(f.adapter.selectedAnywhere(),['GA-1']);
});
test('legend colors identify opaque states including booked and in progress',()=>{
  const f=fixture({opaque:true,maps:{GA:['available','booked','in_progress','available']}});const s=f.adapter.seats('771');assert.deepEqual(s.items.map(x=>x.state),['available','blocked','blocked','available']);
  s.items[0].node.click();assert.equal(f.adapter.seats('771').items[0].state,'selected');
});
test('unknown seat styles remain blocked',()=>{const f=fixture({opaque:true,maps:{GA:['mystery','available']}});assert.equal(f.adapter.seats('771').items[0].state,'blocked');});
test('seat numbers alone do not create adjacency across an aisle',()=>{const f=fixture({maps:{GA:['booked','booked','available','available','booked']}});assert.throws(()=>C.chooseSeats(f.adapter.seats('771').items,2,'adjacent'),/adjacent/);});
test('extra coach can legitimately have a different seat-label prefix',()=>{const f=fixture({maps:{XTR2:['available','available']},prefixes:{XTR2:'UMA'}});const s=f.adapter.seats('771');assert.equal(s.coach.name,'XTR2');assert.equal(s.items[0].id,'UMA-1');assert.equal(s.items[0].coach,'XTR2');});
test('duplicate seat labels in separate maps stop detection',()=>{const f=fixture();f.document.querySelector('#grid').append(f.document.querySelector('[data-seat]').cloneNode(true));assert.throws(()=>f.adapter.seats('771'),/separate visible maps/);});
test('calendar parsing rejects impossible dates and preserves display format',()=>{assert.equal(A.dateISO('23-Sep-2026'),'2026-09-23');assert.equal(A.dateISO('31-Feb-2026'),'');assert.equal(A.dateISO('2026-02-30'),'');assert.equal(A.dateDisplay('2026-09-23'),'23-Sep-2026');});
test('public search navigation is derived from an observed template and exact approved origin',()=>{
  const f=fixture();const t=f.adapter.journey();const url=new URL(A.safeSearchURL(f.location.origin,{...t.trip,to:'Cox\'s Bazar'},t.template));assert.equal(url.searchParams.get('tocity'),"Cox's Bazar");assert.equal(url.searchParams.size,4);
  assert.throws(()=>A.safeSearchURL('https://example.com',t.trip,t.template),/origin/);// v0.9.4: no observed route (Firefox for Android) → the official default route, date as on the site (25-Oct-2026).
  const d=new URL(A.safeSearchURL(f.location.origin,t.trip,null));assert.equal(d.pathname,'/booking/train/search');assert.equal(d.searchParams.get('doj'),'23-Sep-2026');assert.equal(d.searchParams.size,4);
  assert.throws(()=>A.safeSearchURL(f.location.origin,t.trip,{path:'/other',keys:['fromcity','tocity','doj','class']}),/normal official train search/);
  assert.throws(()=>A.safeSearchURL('https://eticket.railway.gov.bd:123',t.trip,t.template),/origin/);
});
test('login, OTP, terms and charge notices stop the runner at the public UI boundary',()=>{
  const f=fixture();for(const [path,kind]of [['/login','login'],['/booking/train/trip-info','handoff']]){f.location.pathname=path;assert.equal(f.adapter.blocker().kind,kind);}f.location.href=URL_DEFAULT;
  f.document.body.insertAdjacentHTML('beforeend','<div role="dialog">Additional Service Charge. Are you sure?</div>');assert.equal(f.adapter.blocker().kind,'dialog');
});
test('diagnostics do not read account, password, OTP or hidden storage',()=>{
  const f=fixture();f.document.body.insertAdjacentHTML('beforeend','<div>PRIVATE_PERSON</div><input type="password" value="PRIVATE_SECRET"><input autocomplete="one-time-code" value="1234">');const result=JSON.stringify(f.adapter.diagnostics('771'));assert.ok(!result.includes('PRIVATE_PERSON'));assert.ok(!result.includes('PRIVATE_SECRET'));assert.ok(!result.includes('1234'));assert.ok(result.includes('seat-summary')===false);assert.ok(result.includes('GA-1'));
});
test('checkout summary reads only coach, class and Railway seat identities',()=>{
 const f=fixture();f.location.pathname='/booking/train/trip-info';
 f.document.querySelector('main').innerHTML='<section><h2>JOURNEY DETAILS</h2><p>Coach: CHA</p><p>Seat Type: SNIGDHA</p><p>Seats: <strong>CHA-17</strong></p><input value="PRIVATE PERSON"><p>Mobile: 01700000000</p></section>';
 assert.deepEqual(f.adapter.checkoutSummary(),{seats:['CHA-17'],coach:'CHA',className:'SNIGDHA',trainId:'',readable:true});
 const data=JSON.stringify(f.adapter.diagnostics());assert.ok(!data.includes('PRIVATE PERSON'));assert.ok(!data.includes('01700000000'));
});
test('checkout coach is read from the innermost label even without whitespace between elements',()=>{
 const f=fixture({url:'https://eticket.railway.gov.bd/booking/train/trip-info'});
 f.document.querySelector('main').innerHTML='<div id="d"><p>Coach: GHA</p><p>Class: SNIGDHA</p><span>GHA-5</span><span>GHA-6</span></div>';
 const c=f.adapter.checkoutSummary();assert.equal(c.coach,'GHA');assert.equal(c.className,'SNIGDHA');assert.deepEqual(c.seats,['GHA-5','GHA-6']);
});

