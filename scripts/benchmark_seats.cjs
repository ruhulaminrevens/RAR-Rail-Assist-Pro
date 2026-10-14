// CPU-only synthetic ranking measurement. Not browser, network or reservation timing.
// Optional baseline: node scripts/benchmark_seats.cjs /path/to/v0.6.1/extension/core.js
const {performance}=require('node:perf_hooks'),path=require('node:path'),assert=require('node:assert/strict');
const current=require('../extension/core.js'),version=require('../package.json').version;
const cores=process.argv[2]?[['baseline',require(path.resolve(process.argv[2]))],['current',current]]:[['current',current]];
const map=Array.from({length:105},(_,i)=>({id:`UMA-${i+1}`,coach:'UMA',state:'available',
 x:[0,45,150,195,240][i%5],y:Math.floor(i/5)*45+(i>=55?45:0),w:35,h:35}));
for(const maxRows of [2,null])for(const count of [2,3,4]){
 const result={fixture:'105 synthetic seats; all available; center gap',node:process.version,version,count,maxRows,warmup:25,samples:100};
 for(const [name,core]of cores){
  for(let i=0;i<25;i++)core.chooseSeats(map,count,'family',{maxRows});
  const times=[];let group;
  for(let i=0;i<100;i++){const start=performance.now();group=core.chooseSeats(map,count,'family',{maxRows});times.push(performance.now()-start);}
  assert.equal(group.seats.length,count);assert.equal(core.familyGroupValid(map,group.seats.map(s=>s.id),group.pair,maxRows),true);
  times.sort((a,b)=>a-b);result[name]={p50_ms:+times[50].toFixed(3),p95_ms:+times[95].toFixed(3),seats:group.seats.map(s=>s.id)};
 }
 console.log(JSON.stringify(result));
}
