'use strict';
// v1.0.0-beta.1: the side panel narrows the page and the user may zoom. Seat choice reads relative geometry, so the same
// coach drawn at another scale (zoom 67–200 %, i.e. a narrower or wider CSS viewport) and at another page offset must
// give exactly the same seats, for every count and every seat policy. Layouts: the owner's screenshots (tests/v091).
const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../extension/core.js');
const W=38,PITCH=55;
function coach(name,rows,cols,free){const out=[];let y=0;rows.forEach(row=>{let c=0;for(const block of row)for(const n of block){const x=cols[c++];if(n===null)continue;
  out.push({id:`${name}-${n}`,coach:name,state:free.includes(n)?'available':'blocked',x,y,w:W,h:W});}y+=PITCH;});return out;}
const threeTwo=(name,rowsN,free)=>coach(name,Array.from({length:rowsN},(_,r)=>[[5*r+1,5*r+2,5*r+3],[5*r+4,5*r+5]]),[0,50,100,210,260],free);
const scale=(map,k,dx=0,dy=0)=>map.map(s=>({...s,x:s.x*k+dx,y:s.y*k+dy,w:s.w*k,h:s.h*k}));
const ids=g=>g.seats.map(s=>s.id).sort();
const pick=(map,n,policy)=>{const f=C.policyFlags(policy);return C.chooseSeatRange(map,n,n,n===1?'solo':'family',{maxRows:2,relaxRows:!f.strictRows,flex:f.flexSeats});};
const maps={uma:threeTwo('UMA',9,[26,27,28,29,30]),gha:threeTwo('GHA',8,[26,27,28,29,30,31,32,33,34,35,39,40]),sparse:threeTwo('UMA',9,[3,13,29,30,41]),ends:threeTwo('GA',8,[1,2,6,7,8,9,36,37,38,40])};
test('same seats at zoom 67 %–200 % and any page offset, for 1–4 seats and every policy',()=>{
 for(const [name,map] of Object.entries(maps))for(const policy of C.SEAT_POLICIES)for(const n of [1,2,3,4]){
  let base;try{base=ids(pick(map,n,policy));}catch(e){base='refused';}
  for(const [k,dx,dy] of [[0.67,0,0],[0.8,12,300],[1.1,0,0],[1.25,-40,90],[1.5,200,1200],[2,0,0]]){
   let got;try{got=ids(pick(scale(map,k,dx,dy),n,policy));}catch(e){got='refused';}
   assert.deepEqual(got,base,`${name} · ${policy} · ${n} seats · zoom ${k}`);
  }
 }
});
