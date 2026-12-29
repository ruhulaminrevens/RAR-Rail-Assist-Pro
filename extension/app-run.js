/* Runs started from the RAR Rail app (rail.freebangla.com). A window takes part only after the user confirmed its link in
   this panel. It then asks the app every few seconds whether to run or stop, and reports phase, message and held seats.
   The app can press the panel's own Run, Arm and Stop, nothing else: every check of a Run stays the same.
   Waiting and network calls happen in the worker, because Chrome slows the timers of a tab that is behind another window. */
(function(root){
  'use strict';
  const PREPARE_MS=150000,PUSH_GAP_MS=1200; // a waiting Run takes its place on the screen this long before the tickets open
  const CODE=/#rarlink=([A-Za-z0-9_-]{43})$/;
  const linkCode=address=>CODE.exec(String(address??''))?.[1]||null;

  /* deps: send(message) to the worker, state() of this window, run(command,scheduled), stop(), hold(command) while a Run
     waits for its time, changed(link|null) when the link appears or ends. */
  function create(deps){
    let active=false,busy=false,again=false,lastSent='',lastPush=0,pushTimer=null,dead=false,waitUntil=0;
    const sleep=ms=>new Promise(r=>setTimeout(r,ms));
    async function sync(){
      if(busy){again=true;return null;}
      busy=true;
      try{
        const state=deps.state();lastSent=JSON.stringify(state);lastPush=Date.now();
        const r=await deps.send({type:'app_sync',state}).catch(()=>null);
        if(r?.unlinked){active=false;deps.changed(null);return null;}
        if(r?.ok)await handle(r);
        return r;
      }finally{busy=false;if(again&&active){again=false;push();}}
    }
    const take=(id,sig)=>deps.send({type:'app_take',id,sig}).then(r=>r?.taken===true,()=>false);
    async function handle(r){
      waitUntil=0;
      if(r.stop&&await take(r.stop)){deps.stop();return;}
      const command=r.command&&root.RRAppLink.command(r.command,Date.now());
      if(!command||deps.state().busy)return;
      const early=command.releaseAt?command.releaseAt-Date.now():0;
      if(early>PREPARE_MS){waitUntil=command.releaseAt-PREPARE_MS;deps.hold(command);return;}
      if(await take(command.id,command.sig))await deps.run(command,early>3000);
    }
    async function loop(){
      while(active&&!dead){
        const r=await sync();if(!active||dead)return;
        let left=r?.next||r?.wait||5000;if(waitUntil)left=Math.min(left,Math.max(1000,waitUntil-Date.now()));
        while(left>0&&active&&!dead){const part=Math.min(left,20000);if(!(await deps.send({type:'app_wait',ms:part}).catch(()=>null))?.ok)await sleep(part);left-=part;}
      }
    }
    // Called whenever the panel's status changes; sends it at once, but not more often than every 1.2 s.
    function push(){
      if(!active||dead||pushTimer)return;
      pushTimer=setTimeout(()=>{pushTimer=null;if(active&&JSON.stringify(deps.state())!==lastSent)sync();},Math.max(0,lastPush+PUSH_GAP_MS-Date.now()));
    }
    function begin(link){deps.changed(link);if(!active){active=true;loop();}}
    return {push,begin,
      start:async()=>{const r=await deps.send({type:'app_status'}).catch(()=>null);if(r?.link)begin(r.link);},
      end:()=>{dead=true;active=false;clearTimeout(pushTimer);}};
  }
  const api={create,linkCode};
  root.RRAppRun=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
