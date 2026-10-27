/* RAR Rail Assist Pro · native side panel (Chrome / Edge). A VIEW of the one Run controller that lives in the railway
   page (assistant.js): it renders the page's panel state and sends allow-listed actions that press the same controls.
   It never reads or clicks the railway site itself. Contracts: docs/05_Schema.md §3; flows: docs/02_AppFlow.md. */
(function(){
  'use strict';
  const api=globalThis.browser?.runtime?.id?globalThis.browser:globalThis.chrome;
  const $=id=>document.getElementById(id);
  const UI_KEY='rarPanelUi';
  const CONTROL_IDS=['date','className','train','coach','minCount','seatPolicy','includeExtra','autoRetry','sound','autoAgree','retryEvery','retryLimit','backup1','backup2','coachFirst','coachSkip','releaseDate','releaseTime'];
  const BUTTON_IDS=['run','stop','arm','read','preview','diagnostics','timing','reset'];
  const TYPING=new Set(['coachFirst','coachSkip']);
  const POLICY_LABEL={strict:'কড়া',normal:'স্বাভাবিক',flexible:'নমনীয়'};
  let ui={theme:'dark',mode:'side'},tabId=null,view=null,state=null,everConnected=false,failures=0,retryDelay=150,retryTimer=null,tabGone=false,syncingArm=false;

  /* ---------- theme and view preferences ---------- */
  function applyTheme(){
    const theme=['dark','light','system'].includes(ui.theme)?ui.theme:'dark';document.documentElement.dataset.theme=theme;
    for(const b of document.querySelectorAll('[data-theme-v]'))b.setAttribute('aria-pressed',String(b.dataset.themeV===theme));
  }
  async function loadUi(){try{const v=(await api.storage.local.get(UI_KEY))[UI_KEY];if(v&&typeof v==='object')ui={...ui,...v};}catch{}applyTheme();}
  function saveUi(){try{api.storage.local.set({[UI_KEY]:{theme:ui.theme,mode:ui.mode==='floating'?'floating':'side'}})?.catch?.(()=>{});}catch{}}

  /* ---------- sound (the user's click was here, so this page may play it) ---------- */
  let audio=null;
  const unlock=()=>{try{audio=audio||new (globalThis.AudioContext||globalThis.webkitAudioContext)();audio.resume?.();}catch{audio=null;}};
  function tone(kind){
    if(!state?.sound)return;
    try{unlock();if(!audio)return;const tones=kind==='success'?[[880,0],[1320,.16]]:[[330,0],[262,.22]];
      for(const [freq,at] of tones){const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=freq;o.type='sine';
        g.gain.setValueAtTime(.0001,audio.currentTime+at);g.gain.exponentialRampToValueAtTime(.18,audio.currentTime+at+.02);g.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+at+.18);
        o.connect(g).connect(audio.destination);o.start(audio.currentTime+at);o.stop(audio.currentTime+at+.2);}}catch{}
  }

  /* ---------- connection: worker registry + page view port ---------- */
  const post=msg=>{try{view?.postMessage(msg);return true;}catch{return false;}};
  function act(op,id,value){
    if(!view||!state||state.retired||state.mode==='floating')return;
    if(op==='arm'){post({type:'act',op:'arm',id:'armBox',value:!!value});return;}
    post({type:'act',op,id,...(value!==undefined?{value}:{})});
  }
  async function resolveTab(){
    // ?tab=<id> is used only by the project's browser QA (an extension page opened as a tab); a real side panel uses its window's active tab.
    const q=Number(new URLSearchParams(location.search).get('tab'));if(Number.isInteger(q)&&q>0)return q;
    try{const [t]=await api.tabs.query({active:true,currentWindow:true});return Number.isInteger(t?.id)?t.id:null;}catch{return null;}
  }
  function bindWorker(){
    try{const port=api.runtime.connect({name:'rar-sp'});port.postMessage({type:'bind',tabId});
      port.onDisconnect.addListener(()=>{void api.runtime.lastError;if(!tabGone)setTimeout(bindWorker,500);});} // worker restarted: register again
    catch{setTimeout(bindWorker,1000);}
  }
  function scheduleReconnect(){clearTimeout(retryTimer);if(tabGone)return;retryTimer=setTimeout(connect,retryDelay);retryDelay=Math.min(1000,retryDelay*2);}
  function connect(){
    clearTimeout(retryTimer);retryTimer=null;if(tabGone||tabId===null||view)return;
    let port;try{port=api.tabs.connect(tabId,{name:'rar-sp-view'});}catch{failures++;offline();scheduleReconnect();return;}
    view=port;let got=false;
    port.onMessage.addListener(m=>{
      if(port!==view||!m||typeof m!=='object')return;
      if(m.type==='state'&&m.state&&typeof m.state==='object'){got=true;everConnected=true;failures=0;retryDelay=150;state=m.state;render();}
      else if(m.type==='alert')tone(m.kind);
    });
    port.onDisconnect.addListener(()=>{void api.runtime.lastError;if(port!==view)return;view=null;if(!got)failures++;offline();scheduleReconnect();});
    if(!post({type:'hello'})){view=null;failures++;offline();scheduleReconnect();}
  }
  function offline(){
    $('main').classList.add('offline');setDisabled(true);
    if(everConnected){$('reconnect').hidden=false;return;}
    if(failures>=3)showNotice('এই tab-এ Railway পাতা পাওয়া যায়নি। eticket.railway.gov.bd খুলুন, অথবা extension update-এর পরে tab-টি Refresh করুন।');
  }
  function setDisabled(all){
    for(const id of [...CONTROL_IDS,...BUTTON_IDS]){const e=$(id);if(e)e.disabled=all||!!state?.controls?.[id]?.disabled;}
    for(const b of document.querySelectorAll('#seatPicker button,#slots button,#policyPicker button'))b.disabled=all;
  }
  function showNotice(text,floating=false){$('notice').hidden=false;$('noticeText').textContent=text;$('floatOff').hidden=!floating;}

  /* ---------- render the page's state ---------- */
  function options(el,items){
    const sig=JSON.stringify(items||[]);if(el.dataset.sig===sig)return;el.dataset.sig=sig;
    el.replaceChildren(...(items||[]).map(([v,t])=>{const o=document.createElement('option');o.value=v;o.textContent=t;return o;}));
  }
  function render(){
    const s=state;if(!s)return;
    $('main').classList.remove('offline');$('reconnect').hidden=true;
    $('version').textContent=`Pro · Smart family booking · ${s.version||''}`;
    const tone=s.statusError?'stop':(s.tone||'idle');$('board').dataset.tone=tone;$('lamp').dataset.tone=tone;$('busyTag').hidden=!s.busy;
    const floating=s.mode==='floating';
    if(floating)showNotice('Floating mode চালু: Railway পাতার ভেতরের panel থেকে চালান। দুটো panel একসাথে চলে না।',true);
    else if(s.retired)showNotice('RAR Rail Assist Pro update বা Reload হয়েছে। নতুন version চালাতে Railway tab Refresh করুন।');
    else $('notice').hidden=true;
    $('floatOn').hidden=floating;
    for(const [id,t] of Object.entries(s.texts||{})){const e=$(id);if(e&&e.textContent!==t)e.textContent=t;}
    $('status').classList.toggle('error',!!s.statusError);
    for(const [id,h] of Object.entries(s.hidden||{})){const e=$(id);if(e)e.hidden=!!h;}
    $('bookingSetup').hidden=floating||!!s.hidden?.bookingSetup;$('actionbar').hidden=floating||!!s.hidden?.actionbar;
    $('checkoutCard').hidden=floating||!!s.hidden?.checkoutCard;$('helpBox').hidden=floating;
    for(const [id,c] of Object.entries(s.controls||{})){
      const e=$(id);if(!e)continue;e.disabled=!!c.disabled||!!s.retired;
      if(BUTTON_IDS.includes(id))continue;
      if(e.type==='checkbox'){e.checked=!!c.checked;continue;}
      if(e.tagName==='SELECT')options(e,c.options);
      if(document.activeElement!==e&&e.value!==c.value)e.value=c.value??'';
    }
    for(const b of document.querySelectorAll('#seatPicker button')){b.setAttribute('aria-pressed',String(Number(b.dataset.n)===s.pressed?.count));b.disabled=!!s.seatsDisabled||!!s.retired;}
    const slots=$('slots');
    if(slots.dataset.sig!==JSON.stringify(s.slots||[])){slots.dataset.sig=JSON.stringify(s.slots||[]);
      slots.replaceChildren(...(s.slots||[]).map(([id,label])=>{const b=document.createElement('button');b.type='button';b.dataset.slot=id;b.textContent=label;b.addEventListener('click',()=>act('press','slot',id));return b;}));}
    for(const b of slots.children){b.setAttribute('aria-pressed',String(b.dataset.slot===s.pressed?.slot));b.disabled=!!s.slotsDisabled||!!s.retired;}
    const policy=s.controls?.seatPolicy?.value||'';
    for(const b of document.querySelectorAll('#policyPicker button')){b.setAttribute('aria-pressed',String(b.dataset.policy===policy));b.disabled=!!s.controls?.seatPolicy?.disabled||!!s.retired;}
    $('policyState').textContent=POLICY_LABEL[policy]||'বেছে নিন';$('policyNote').classList.toggle('error-text',!policy);
    if(!policy)$('policyBox').open=true;
    const retryOn=!!s.controls?.autoRetry?.checked;
    $('retryState').textContent=retryOn?`ON · ${s.controls?.retryEvery?.value||'?'}s · ${s.controls?.retryLimit?.value||'?'} মিনিট`:'OFF';
    $('checklist').replaceChildren(...(s.checklist||[]).map(i=>{const li=document.createElement('li');li.className=['ok','bad','unk','info'].includes(i.state)?i.state:'info';const span=document.createElement('span');span.textContent=i.label;li.append(span);return li;}));
    if(!!$('armBox').open!==!!s.armOpen&&!floating){syncingArm=true;$('armBox').open=!!s.armOpen;setTimeout(()=>{syncingArm=false;},0);}
    const lines=Array.isArray(s.explanation)?s.explanation:[];
    $('explainCard').hidden=floating||!lines.length;$('explain').replaceChildren(...lines.map(t=>{const li=document.createElement('li');li.textContent=t;return li;}));
    document.title=`${s.texts?.phase||'RAR'} · RAR Rail Assist Pro`;
  }

  /* ---------- user input → one allow-listed action each ---------- */
  function wire(){
    for(const id of CONTROL_IDS){
      const e=$(id);if(!e||id==='seatPolicy')continue;
      if(e.type==='checkbox'){e.addEventListener('change',()=>act('set',id,e.checked));continue;}
      e.addEventListener('change',()=>act('set',id,e.value));
      if(TYPING.has(id)){let t=null;e.addEventListener('input',()=>{clearTimeout(t);t=setTimeout(()=>act('set',id,e.value),500);});}
      if(id==='releaseDate'||id==='releaseTime')e.addEventListener('input',()=>act('set',id,e.value));
    }
    for(const id of BUTTON_IDS)$(id).addEventListener('click',()=>{if(id==='run'||id==='arm')unlock();act('click',id);});
    for(const b of document.querySelectorAll('#seatPicker button'))b.addEventListener('click',()=>act('press','count',Number(b.dataset.n)));
    for(const b of document.querySelectorAll('#policyPicker button'))b.addEventListener('click',()=>act('set','seatPolicy',b.dataset.policy));
    $('armBox').addEventListener('toggle',()=>{if(!syncingArm)act('arm',null,$('armBox').open);});
    $('settingsBtn').addEventListener('click',()=>{const open=$('settings').hidden;$('settings').hidden=!open;$('settingsBtn').setAttribute('aria-expanded',String(open));});
    for(const b of document.querySelectorAll('[data-theme-v]'))b.addEventListener('click',()=>{ui.theme=b.dataset.themeV;applyTheme();saveUi();});
    $('floatOn').addEventListener('click',()=>{ui.mode='floating';saveUi();post({type:'mode',value:'floating'});});
    $('floatOff').addEventListener('click',()=>{ui.mode='side';saveUi();post({type:'mode',value:'side'});});
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&state?.busy&&!state.controls?.stop?.disabled){e.preventDefault();act('click','stop');}
    });
    try{api.storage.onChanged?.addListener((changes,area)=>{if(area==='local'&&changes[UI_KEY]?.newValue){ui={...ui,...changes[UI_KEY].newValue};applyTheme();}});}catch{}
    try{
      api.tabs.onUpdated?.addListener((id,info)=>{if(id===tabId&&info.status==='complete'&&!view){retryDelay=150;connect();}});
      api.tabs.onRemoved?.addListener(id=>{if(id!==tabId)return;tabGone=true;clearTimeout(retryTimer);view=null;setDisabled(true);
        showNotice('Railway tab বন্ধ হয়েছে। অন্য Railway tab-এ Side Panel আবার খুলুন।');});
    }catch{}
  }

  async function start(){
    await loadUi();wire();setDisabled(true);
    tabId=await resolveTab();
    if(tabId===null){showNotice('Railway tab খুঁজে পাওয়া যায়নি। Railway পাতায় গিয়ে আবার খুলুন।');return;}
    bindWorker();connect();
  }
  start();
  globalThis.__rarSidePanel={get state(){return state;},get tabId(){return tabId;},get connected(){return !!view;}}; // read-only, for QA
})();
