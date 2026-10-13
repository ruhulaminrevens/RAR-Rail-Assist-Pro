// Synthetic API-call counts only. No live Chrome timing or predicted milliseconds.
const old=require('../tests/fixtures/adapter-v0.2.1.cjs'),next=require('../extension/site-adapter.js');
const {fixture}=require('../tests/fixture.cjs');
for(const size of [55,100,120]){
 const f=fixture({maps:{GA:Array.from({length:size},(_,i)=>i%7===0?'booked':'available')}});
 const rows=[];
 for(const [version,A]of [['0.2.1',old],['0.3.0',next]]){
  const calls={rect:0,style:0,visible:0};const wrap=(key,fn)=>e=>{calls[key]++;return fn(e);};
  const a=A.create({document:f.document,location:f.location,rect:wrap('rect',f.rect),style:wrap('style',f.style),visible:wrap('visible',f.visible)});
  const s=a.seats('771');rows.push({version,calls,signature:JSON.stringify(s.items.map(x=>[x.id,x.state,x.evidence,x.x,x.y,x.w,x.h]))});
 }
 if(rows[0].signature!==rows[1].signature)throw new Error('Snapshot mismatch');
 console.log(JSON.stringify({fixture:'2 train cards, synthetic geometry',seats:size,identicalSnapshot:true,baseline:rows[0].calls,current:rows[1].calls}));
}
