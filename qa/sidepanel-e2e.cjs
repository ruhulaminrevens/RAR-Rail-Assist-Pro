// v1.0.0-beta.1 Chromium QA on the local FICTIONAL mock (qa/mock-site.cjs on 127.0.0.1:443, host-mapped). Run via qa/run.sh.
// Usage: node sp-e2e.cjs <extension dir> <out dir>   env: SCEN=run|retry|floating|close|stop|api|shots, WIDTH, COUNT, ZOOM, POLICY
// The side panel page is opened as an extension page in its own window (chrome.windows.create from the worker) with
// ?tab=<railway tab id>; the real side-panel container cannot be driven by Playwright. The worker's chrome.sidePanel
// state (per-tab enablement) is read directly.
const {chromium}=require(process.env.PLAYWRIGHT||'playwright'); // not a project dependency: install it yourself for QA
const path=require('node:path'),fs=require('node:fs'),os=require('node:os'),https=require('node:https');
const [ext,outDir]=process.argv.slice(2).map(p=>path.resolve(p));fs.mkdirSync(outDir,{recursive:true});
const SCEN=process.env.SCEN||'run',WIDTH=Number(process.env.WIDTH||1366),COUNT=process.env.COUNT||'3';
const log=[],t0=Date.now();const note=(k,v)=>{log.push({ms:Date.now()-t0,k,v});console.log(String(Date.now()-t0).padStart(6),k,typeof v==='string'?v:JSON.stringify(v));};
const get=p=>new Promise(r=>https.get({host:'127.0.0.1',port:443,path:p,servername:'eticket.railway.gov.bd',rejectUnauthorized:false},res=>{let b='';res.on('data',d=>b+=d);res.on('end',()=>r(JSON.parse(b)));}));
const pageView=page=>page.evaluate(()=>{const r=document.querySelector('rar-rail-assist')?.shadowRoot;if(!r)return null;const g=id=>r.getElementById(id);
  const vis=e=>!!e&&getComputedStyle(e).display!=='none'&&e.getClientRects().length>0;
  return {sp:g('wrap').classList.contains('sp'),panelVisible:vis(r.querySelector('.panel')),miniVisible:vis(g('mini')),chipVisible:vis(g('chip')),chip:g('chipText').textContent,phase:g('phase').textContent,vis:document.visibilityState};}).catch(()=>null);
const spView=sp=>sp.evaluate(()=>{const $=id=>document.getElementById(id);const s=globalThis.__rarSidePanel;
  return {connected:s.connected,phase:$('phase').textContent,status:$('status').textContent.slice(0,240),retry:$('retryInfo').hidden?'':$('retryInfo').textContent,reconnect:!$('reconnect').hidden,notice:$('notice').hidden?'':$('noticeText').textContent,
    explain:[...$('explain').children].map(l=>l.textContent),checkout:$('checkoutCard').hidden?'':$('checkoutSeats').textContent.slice(0,200),runDisabled:$('run').disabled,stopDisabled:$('stop').disabled};}).catch(e=>({error:e.message}));
(async()=>{
  const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'q100-')),{channel:'chromium',headless:!process.env.HEADED,
    args:[`--disable-extensions-except=${ext}`,`--load-extension=${ext}`,'--host-resolver-rules=MAP eticket.railway.gov.bd 127.0.0.1','--no-proxy-server'],
    ignoreHTTPSErrors:true,viewport:{width:WIDTH,height:768},deviceScaleFactor:Number(process.env.ZOOM||1)});
  let [sw]=ctx.serviceWorkers();if(!sw)sw=await ctx.waitForEvent('serviceworker',{timeout:15000});
  const extId=new URL(sw.url()).host;note('extension',{id:extId,version:await sw.evaluate(()=>chrome.runtime.getManifest().version_name)});
  const page=ctx.pages()[0]||await ctx.newPage();
  page.on('pageerror',e=>note('pageerror',e.message));
  page.on('console',m=>{if(m.type()==='error')note('console',m.text().slice(0,200));});
  const firstViews=[];
  page.on('domcontentloaded',async()=>{const v=await (async()=>{for(let i=0;i<40;i++){const x=await pageView(page);if(x)return x;await page.waitForTimeout(25);}return null;})();firstViews.push(v);note('page_first_view',v);});
  await page.goto('https://eticket.railway.gov.bd/booking/train/search?fromcity=Dhaka&tocity=Santahar&doj=23-Oct-2026&class=SNIGDHA');
  await page.locator('rar-rail-assist').waitFor({state:'attached',timeout:15000});await page.waitForTimeout(600);
  const tabId=await sw.evaluate(async()=>(await chrome.tabs.query({url:'https://eticket.railway.gov.bd/*'}))[0]?.id);
  note('api',await sw.evaluate(async id=>{const other=await chrome.tabs.create({url:'about:blank',active:false});await new Promise(r=>setTimeout(r,300));
    const r={has:!!chrome.sidePanel,open:typeof chrome.sidePanel?.open,railway:await chrome.sidePanel.getOptions({tabId:id}),other:await chrome.sidePanel.getOptions({tabId:other.id}),global:await chrome.sidePanel.getOptions({}),
      behavior:await chrome.sidePanel.getPanelBehavior?.()};await chrome.tabs.remove(other.id);return r;},tabId));
  note('page_before_panel',await pageView(page));
  // Open the side panel page in its own window so the railway tab stays visible (as with the real side panel).
  const spPromise=ctx.waitForEvent('page',{timeout:10000});
  await sw.evaluate(async id=>{await chrome.windows.create({url:chrome.runtime.getURL(`sidepanel.html?tab=${id}`),type:'popup',width:420,height:820});},tabId);
  const sp=await spPromise;await sp.waitForLoadState();sp.on('pageerror',e=>note('sp_pageerror',e.message));
  for(let i=0;i<40&&!(await spView(sp)).connected;i++)await sp.waitForTimeout(100);
  note('sp_connected',await spView(sp));note('page_with_panel',await pageView(page));
  await sp.screenshot({path:path.join(outDir,'sidepanel-ready.png')});await page.screenshot({path:path.join(outDir,'page-chip.png')});
  if(SCEN==='shots'){
    await sp.locator('#train').selectOption('771');await sp.locator('#seatPicker button[data-n="3"]').click();await sp.waitForTimeout(300);
    for(const [w,theme] of [[360,'dark'],[420,'dark'],[480,'dark'],[420,'light']]){
      await sp.setViewportSize({width:w,height:820});await sp.evaluate(t=>{document.documentElement.dataset.theme=t;},theme);await sp.waitForTimeout(150);
      const m=await sp.evaluate(()=>({scrollW:document.documentElement.scrollWidth,clientW:document.documentElement.clientWidth}));note('layout_'+w+'_'+theme,m);
      await sp.screenshot({path:path.join(outDir,`sp-${w}-${theme}.png`)});}
    await sp.evaluate(()=>{document.documentElement.dataset.theme='dark';for(const d of document.querySelectorAll('details'))d.open=true;});await sp.setViewportSize({width:400,height:2200});await sp.waitForTimeout(200);
    await sp.screenshot({path:path.join(outDir,'sp-400-all-open.png')});
    await finish();return;}
  if(SCEN==='api'){
    note('sw_registry',await sw.evaluate(async id=>({mem:[...spOpen.entries()],session:await chrome.storage.session.get(null)}),tabId));
    await page.reload();await page.waitForTimeout(1500);note('after_reload_page',await pageView(page));note('after_reload_sp',await spView(sp));
    await finish();return;}
  if(SCEN==='floating'){
    await sp.locator('#settingsBtn').click();await sp.locator('#floatOn').click();await page.waitForTimeout(400);
    note('floating_page',await pageView(page));note('floating_sp',await spView(sp));await sp.screenshot({path:path.join(outDir,'sidepanel-floating.png')});await page.screenshot({path:path.join(outDir,'page-floating.png')});
    await sp.locator('#floatOff').click();await page.waitForTimeout(400);note('back_page',await pageView(page));note('back_sp',await spView(sp));
    await finish();return;}
  if(SCEN==='close'){await sp.close();const at=Date.now();let v;for(let i=0;i<40;i++){v=await pageView(page);if(!v.sp)break;await page.waitForTimeout(100);}note('after_close',{...v,ms:Date.now()-at});await finish();return;}
  // Configure in the side panel exactly as a user would.
  await sp.locator('#train').selectOption(process.env.TRAIN||'771');await sp.waitForTimeout(300);
  await sp.locator(`#seatPicker button[data-n="${COUNT}"]`).click();await sp.waitForTimeout(200);
  if(process.env.POLICY)await sp.locator(`#policyPicker button[data-policy="${process.env.POLICY}"]`).click();
  await sp.locator('#retryBox summary').click();
  if(await sp.locator('#retryEvery').isEnabled())await sp.locator('#retryEvery').selectOption('3');
  note('sp_before_run',await spView(sp));
  const runAt=Date.now();await sp.locator('#run').click();
  let last='',stopped=false;const max=Number(process.env.MAX_MS||40000);
  while(Date.now()-runAt<max){
    const v=await spView(sp),pv=await pageView(page);
    const key=`${v.phase}|${v.status.split('\n')[0]}|${v.reconnect}`;if(key!==last){last=key;note('sp',{phase:v.phase,status:v.status.split('\n')[0],retry:v.retry,reconnect:v.reconnect,connected:v.connected,page:pv&&{sp:pv.sp,panel:pv.panelVisible,chip:pv.chipVisible}});}
    if(SCEN==='stop'&&!stopped&&/আবার চেষ্টা/.test(v.phase)){stopped=true;await sp.keyboard.press('Escape');note('esc_pressed',v.retry);}
    if(/trip-info/.test(page.url()))break;
    if(['থেমেছে','বন্ধ করা হয়েছে'].includes(v.phase)&&!v.reconnect){await sp.waitForTimeout(500);const q=await spView(sp);if(['থেমেছে','বন্ধ করা হয়েছে'].includes(q.phase)){note('ended',q);break;}}
    await sp.waitForTimeout(80);
  }
  if(/trip-info/.test(page.url())){await sp.waitForTimeout(1500);note('run_to_checkout_ms',Date.now()-runAt);note('sp_checkout',await spView(sp));
    note('mock_selection',await page.evaluate(()=>sessionStorage.getItem('mockSel')));await sp.screenshot({path:path.join(outDir,'sidepanel-checkout.png')});}
  await finish();
  async function finish(){
    note('page_first_views_classic_flash',firstViews.filter(v=>v&&!v.sp&&v.panelVisible).length);
    note('site_events',await get('/__evs'));const l=await get('/__loads');note('search_loads',l.length);
    fs.writeFileSync(path.join(outDir,'log.json'),JSON.stringify(log,null,1));await ctx.close();}
})().catch(e=>{note('FAILED',e.stack||e.message);fs.writeFileSync(path.join(outDir,'log.json'),JSON.stringify(log,null,1));process.exit(1);});
