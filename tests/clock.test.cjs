// v0.7.0: server clock offset from HTTP Date headers (one-second resolution).
const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../extension/core.js');
// The site's server stamps its own time, floored to the second, when the response is produced (mid-flight).
const sample=(skew,rtt,spacing,n,start)=>{const out=[];let t=start;for(let i=0;i<n;i++){out.push({sent:t,recv:t+rtt,date:Math.floor((t+rtt/2+skew)/1000)*1000});t+=rtt+spacing;}return out;};
test('six samples across a second boundary pin the offset to about the sample spacing',()=>{
 for(const [skew,rtt] of [[1400,40],[-2750,120],[0,300],[93000,60],[-61234,25]]){
  const r=C.serverOffset(sample(skew,rtt,170,6,1791900000123));
  assert.equal(r.method,'interval');assert.ok(Math.abs(r.offset-skew)<=r.uncertainty,`${skew}: ${JSON.stringify(r)}`);
  assert.ok(r.uncertainty<=Math.max(200,rtt+100),`${skew}: uncertainty ${r.uncertainty}`);
 }
});
test('no usable sample gives no offset; inconsistent servers fall back to a wide median',()=>{
 assert.equal(C.serverOffset([]),null);assert.equal(C.serverOffset([{sent:5,recv:1,date:0},{sent:0,recv:9000,date:0}]),null);
 const r=C.serverOffset([{sent:0,recv:50,date:10000},{sent:200,recv:250,date:20000}]);assert.equal(r.method,'median');assert.ok(r.uncertainty>=500);
});
