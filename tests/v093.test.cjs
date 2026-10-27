'use strict';
// Pro v0.9.3: from the user's successful live run (Timing 12, 15 Oct 2026, 816 AC_S × 3, shohoz.com checkout).
const {test}=require('node:test'),assert=require('node:assert/strict');
const {parseHTML}=require('linkedom');const A=require('../extension/site-adapter.js'),E=require('../extension/engine.js'),TM=require('../extension/timing.js'),{fixture}=require('./fixture.cjs');
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');

test('after a far-rows group, the optional look at more coaches skips coaches advertising too few seats',async()=>{
 // GA: pair GA-14+15 with far singles (a far-rows group for 3). HA's dropdown says 1 seat: not opened for the better look.
 const maps={GA:Array.from({length:25},(_,i)=>[0,13,14,21].includes(i)?'available':'booked'),HA:['available','available','available','booked','booked']};
 const f=fixture({maps,advertisedCounts:{HA:1}}),rec=TM.create({hrnow:()=>f.driver.now(),wallNow:()=>0});f.driver.timing=rec;
 const r=await E.create(f.adapter,f.driver).run({...f.plan,mode:'family',count:3,minCount:3});
 assert.equal(r.coach,'GA');assert.equal(r.relaxed,true);assert.ok(!f.calls.includes('coach:HA'),f.calls.join(' '));
 assert.deepEqual(rec.snapshot().marks.filter(m=>m.name==='coach_skipped').map(m=>m.meta.coach),['HA']);
 const g=fixture({maps});const q=await E.create(g.adapter,g.driver).run({...g.plan,mode:'family',count:3,minCount:3});assert.equal(q.coach,'HA','with a fitting count the close group is still found');
});
test('without a far-rows group, advertised counts still never exclude a coach',async()=>{
 const f=fixture({maps:{GA:Array(25).fill('booked'),HA:['available','available','available','booked','booked']},advertisedCounts:{HA:0}});
 const r=await E.create(f.adapter,f.driver).run({...f.plan,mode:'family',count:3,minCount:3});assert.equal(r.coach,'HA');
});
const page=(url,html)=>{const {document}=parseHTML(`<!doctype html><html><body>${html}</body></html>`);
  return A.create({document,location:new URL(url),visible:e=>!!e?.isConnected,rect:()=>({x:0,y:0,width:40,height:40}),style:()=>({backgroundColor:'',visibility:'visible'})});};
test('checkout: the OTP step is recognised; a comma-separated seat list after OTP is read',()=>{
 const otp=page('https://train.shohoz.com/booking/train/trip-info','<h3>Verification</h3><p>Enter Your OTP Code</p><input maxlength="1">');
 const s=otp.checkoutSummary();assert.equal(s.readable,false);assert.equal(s.otpStep,true);
 const after=page('https://train.shohoz.com/booking/train/trip-info','<h3>Passenger Details</h3><p>Coach: GHA</p><p>Class: AC_S</p><div><span>Seat(s): GHA-8, GHA-7, GHA-24</span></div>');
 const t=after.checkoutSummary();assert.equal(t.readable,true);assert.deepEqual(t.seats.sort(),['GHA-24','GHA-7','GHA-8']);assert.equal(t.otpStep,undefined);
});
test('Firefox package: same code, event-page background, fixed add-on id, no shortcuts',()=>{
 const root=path.join(__dirname,'..');execFileSync('python3',[path.join(root,'scripts','package_firefox.py')],{cwd:root});
 const src=JSON.parse(fs.readFileSync(path.join(root,'extension','manifest.json'),'utf8')),v=src.version;
 const zip=path.join(root,'dist',`RAR-Rail-Assist-Pro-v${src.version_name||v}-firefox.zip`);assert.ok(fs.existsSync(zip));
 const m=JSON.parse(execFileSync('python3',['-c',`import zipfile,sys;print(zipfile.ZipFile(sys.argv[1]).read('manifest.json').decode())`,zip]).toString());
 assert.deepEqual(m.background,{scripts:['background.js']});assert.equal(m.commands,undefined);
 assert.equal(m.browser_specific_settings.gecko.id,'rar-rail-assist-pro@nabiad.com');assert.equal(m.version,v);
 assert.deepEqual(m.permissions,['storage']);
 // v1.0: no native side panel in Firefox (desktop or Android): the in-page panel stays; numeric version only.
 assert.equal(m.side_panel,undefined);assert.equal(m.version_name,undefined);assert.match(m.version,/^\d+(\.\d+)+$/);
 assert.deepEqual(m.host_permissions,src.host_permissions);
 const names=execFileSync('python3',['-c',`import zipfile,sys;print('\\n'.join(zipfile.ZipFile(sys.argv[1]).namelist()))`,zip]).toString().split('\n');
 assert.ok(!names.some(n=>n.startsWith('sidepanel.')),names.join(','));assert.ok(names.includes('assistant.js'));
});
