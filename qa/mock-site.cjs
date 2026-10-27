// Local FICTIONAL multi-train mock (v0.8.0 QA), served only to a test browser via --host-resolver-rules.
// Cards follow the official site's structure read on 13 Oct 2026 (div.single-trip-wrapper > .trip-name + .trip-collapsible >
// .seat-classes-row > div.single-seat-class, BOOK NOW only when online seats > 0, disabled until the verification token).
// Each card also carries a boarding column (date · time · From station) and an arrival column, plus an origin notice,
// like the timetable the user showed. Every train with seats has its own seat map; opening one closes the others.
// No real login, ticket or payment. Env: RELEASE_AFTER, TURNSTILE_MS, FIXED_HEADER, LIVE_CARD=auto|shut, OPEN_MS,
// SPA_CHECKOUT, BACKUP_SEATS, CLOCK_SKEW_MS, BUSY_705 (705's map keeps changing an unrelated seat every 150 ms).
// v0.9.0 additions (official seat-button classes, read from the public bundle 14 Oct 2026): seat buttons carry
// seat-available/seat-booked/seat-selected/seat-in-progress and request_pending while a reserve is in flight; other seats get
// seat-disabled meanwhile and clicks are ignored (SEQ=1). TOKEN_MS: after BOOK NOW every BOOK NOW is disabled for that long
// (fresh verification token); a reserve sent meanwhile is refused. REFUSE_ONCE=GA-1,..: first reserve of those seats refused.
// SPARSE_771=1: 771 has no adjacent pair; RELEASE_LIVE=GA-2@4000: that seat is released live, ms after the map opened.
const https=require('node:https'),fs=require('node:fs'),path=require('node:path');
// Self-signed test certificate made by qa/run.sh (QA_CERT_DIR); the test browser ignores certificate errors.
const certDir=process.env.QA_CERT_DIR||__dirname;
const opts={key:fs.readFileSync(path.join(certDir,'key.pem')),cert:fs.readFileSync(path.join(certDir,'cert.pem'))};
const B='booked',A='available',P='in_progress';
const TRAINS=[
 {id:'771',name:'RANGPUR EXPRESS (771)',dep:'09:10 AM',arr:'02:40 PM',
  maps:process.env.SPARSE_771?{GA:[A,B,B,B,B,A,B,B,B,B,B,B,B,B,B,B],GHA:Array(16).fill(B),UMA:Array(16).fill(B)}:{GA:[A,B,P,A,B,A,P,B,A,B,B,A,P,B,A,B],GHA:[B,B,A,A,A,A,B,P,A,B,B,B,P,B,A,A],UMA:Array(16).fill(B)}},
 {id:'705',name:'EKOTA EXPRESS (705)',dep:'10:15 AM',arr:'03:20 PM',
  maps:{KA:[B,B,B,B,A,A,A,A,B,P,B,B,B,B,A,B],KHA:Array(16).fill(B)}},
 {id:'757',name:'DRUTOJAN EXPRESS (757)',dep:'08:45 PM',arr:'01:50 AM',maps:{}},
 {id:'793',name:'PANCHAGARH EXPRESS (793)',dep:'11:30 PM',arr:'04:35 AM',maps:{CHA:[B,B,B,B,A,A,B,B,B,B,B,B,B,B,B,B]}}];
const counts=m=>Object.fromEntries(Object.entries(m).map(([c,s])=>[c,s.filter(x=>x===A).length]));
const ACK_MS=Number(process.env.ACK_MS||180),COACH_MS=250,BOOK_MS=300,TURNSTILE_MS=Number(process.env.TURNSTILE_MS||400);
let searchLoads=0;const evs=[];const loads=[];const heads=[];
function searchPage(u){
  searchLoads++;loads.push(Date.now());
  const closed=Number(process.env.RELEASE_AFTER||0)>=searchLoads,backupSeats=Number(process.env.BACKUP_SEATS||0);
  const from=u.searchParams.get('fromcity')||'Dhaka',to=u.searchParams.get('tocity')||'Santahar',doj=u.searchParams.get('doj')||'23-Oct-2026';
  const [d,mon]=doj.split('-');const day=`${d} ${mon}`;
  const classes={ '771':{SNIGDHA:closed?0:13,S_CHAIR:backupSeats||(closed?0:2),AC_S:0},'705':{SNIGDHA:closed?0:4,S_CHAIR:9,AC_S:1},'757':{SNIGDHA:0,S_CHAIR:3,AC_S:0},'793':{SNIGDHA:closed?0:2,S_CHAIR:0,AC_S:6}};
  const box=(t,c,n)=>`<div class="single-seat-class ${n>0?'seat-available-wrap':'no-seat-available-wrap'}${c==='SNIGDHA'?' selected-seat-type':''}"><div class="seat-class-and-fare"><span class="seat-class-name">${c}</span><span class="seat-class-fare">৳1443</span><span class="seat-class-vat">Including VAT</span></div><div class="seat-availability-box"><div class="available-text"><span>Available Tickets<br>(Counter + Online)</span><span class="all-seats text-left">${n}</span></div>${n>0?`<div class="book-now-btn-wrapper"><button type="button" class="book-now-btn" disabled data-train="${t}" data-class="${c}">BOOK NOW</button></div>`:''}</div></div>`;
  const timetable=t=>`<div class="journey-row d-flex"><div class="journey-start"><span class="journey-date">${day}</span>, <span class="journey-time">${t.dep}</span><span class="journey-location">${from}</span></div><div class="journey-duration">05h 30m</div><div class="journey-end"><span class="journey-date">${day}</span>, <span class="journey-time">${t.arr}</span><span class="journey-location">${to}</span></div></div><p class="origin-note">Departs from origin station on <span>${day}</span> <span>${t.dep}</span></p>`;
  const map=t=>Object.keys(t.maps).length?`<div class="seatmap" hidden><select id="select-bogie" class="select-bogie"></select><div class="legend"><span><i style="background:rgb(255, 255, 255)"></i> Available</span><span><i style="background:rgb(252, 192, 12)"></i> Booked</span><span><i style="background:rgb(31, 40, 74)"></i> Selected</span><span><i style="background:rgb(9, 142, 75)"></i> In Progress</span></div><div class="grid"></div><table class="summary"><thead><tr><th>Class</th><th>Seats</th><th>Fare</th></tr></thead><tbody></tbody></table><button class="continue" disabled>CONTINUE PURCHASE</button> <button class="close">Close</button></div>`:'';
  return `<!doctype html><html><head><meta charset="utf-8"><title>Mock search (live-shaped, multi-train)</title><style>
  body{font:14px system-ui;margin:0;background:#f4f6f5}nav{background:#0b5a3f;color:#fff;padding:10px}main{max-width:1000px;margin:0 0 0 20px}
  .single-trip-wrapper{background:#fff;border:1px solid #ccd;margin:10px 0;padding:10px}.trip-name{cursor:pointer;display:flex;justify-content:space-between}.trip-name h2{color:#d8803e;font-size:17px;margin:4px 0}
  .journey-row{display:flex;gap:24px}.journey-row>div>span{display:block}.origin-note{font-size:12px;color:#666}
  .seat-classes-row{display:flex;gap:10px}.single-seat-class{border:1px solid #ddd;padding:6px;width:120px}.no-seat-available-wrap{background:#f6e3e5}.seat-available-wrap{background:#e6ecea}.single-seat-class.selected{border-color:#0b5a3f}
  .all-seats{display:block;font-weight:700}.seatmap[hidden],.trip-collapsible[hidden]{display:none}.legend span{margin-right:12px}.legend i{display:inline-block;width:14px;height:14px;border:1px solid #888;vertical-align:middle}
  .grid{display:grid;grid-template-columns:38px 38px 46px 38px 38px;gap:8px;width:max-content;margin:8px 0}.seat{width:38px;height:38px;padding:0;border:1px solid #777;font-size:9px}
  .summary td,.summary th{border:1px solid #ccc;padding:2px 6px}${process.env.LIVE_CARD?'.trip-collapsible{height:0;overflow:hidden;transition:height .2s}.trip-collapsed{height:200px}.trip-collapsed.map-open{height:auto}':''}</style></head><body>${process.env.FIXED_HEADER?'<header class="new-header" style="position:fixed;top:0;left:0;right:0;height:86px;z-index:999;background:#fdf6e9;border-bottom:1px solid #ccc">Fixed site header (mock)</header>':''}<nav>MOCK RAILWAY (fictional test site, live-shaped cards) · search #${searchLoads}</nav><main><h1>Search results</h1>
  ${TRAINS.map(t=>`<div class="row single-trip-wrapper list_rows" data-id="${t.id}"><div class="trip-name d-flex"><div class="trip-left-info"><h2>${t.name}</h2>${timetable(t)}</div><button type="button" class="trip-collapse-btn">⌃</button></div><div class="trip-collapsible trip-div"><div class="seat-classes-row d-flex">${Object.entries(classes[t.id]).map(([c,k])=>box(t.id,c,k)).join('')}</div>${map(t)}</div></div>`).join('')}
  </main>${process.env.FIXED_HEADER?'<div style="height:3000px"></div><script>addEventListener("load",()=>{const b=document.querySelector(\'[data-id="771"] .book-now-btn\');if(b)scrollTo(0,b.getBoundingClientRect().top+scrollY-30);});</script>':''}<script>
  const T=${JSON.stringify(Object.fromEntries(TRAINS.map(t=>[t.id,{maps:t.maps,counts:counts(t.maps)}])))},bg={available:'rgb(255, 255, 255)',booked:'rgb(252, 192, 12)',in_progress:'rgb(9, 142, 75)',selected:'rgb(31, 40, 74)'};
  const st={};for(const id in T)st[id]={coach:Object.keys(T[id].maps)[0],selected:[],cls:''};
  const LIVE=${JSON.stringify(process.env.LIVE_CARD||'')};window.__events=[];const PENDING=new Set(),REFUSED=new Set(),SEQ=${JSON.stringify(!!process.env.SEQ)},REFUSE_ONCE=${JSON.stringify((process.env.REFUSE_ONCE||'').split(',').filter(Boolean))};window.__token=false;const __push=window.__events.push.bind(window.__events);window.__events.push=x=>{const v=x+'@'+(Date.now()%100000);try{fetch('/__ev',{method:'POST',body:v,keepalive:true});}catch{}return __push(v);};
  const card=id=>document.querySelector('[data-id="'+id+'"]'),q=(id,s)=>card(id).querySelector(s);
  if(LIVE==='auto')setTimeout(()=>document.querySelectorAll('.trip-collapsible').forEach(c=>c.classList.add('trip-collapsed')),${Number(process.env.OPEN_MS||400)});
  setTimeout(()=>token(true),${TURNSTILE_MS});
  function options(id){const s=st[id];q(id,'.select-bogie').innerHTML=Object.keys(T[id].maps).map((c,i)=>'<option value="'+i+'"'+(c===s.coach?' selected':'')+'>'+c+' - '+T[id].counts[c]+' Seat(s)</option>').join('');}
  function grid(id){const s=st[id];q(id,'.grid').innerHTML=T[id].maps[s.coach].map((x,i)=>{const sid=s.coach+'-'+(i+1),v=s.selected.includes(sid)?'selected':x,pend=PENDING.has(sid),dis=SEQ&&PENDING.size&&!pend&&v==='available';
    const cls=['seat','seat-'+(v==='in_progress'?'in-progress':v),v==='selected'?'seat-available':'',pend?'request_pending':'',dis?'seat-disabled':''].filter(Boolean).join(' ');
    return '<button class="'+cls+'" title="'+sid+'" data-id="'+sid+'" style="background:'+bg[v]+'"'+(v==='booked'||v==='in_progress'?' disabled':'')+'>'+sid+'</button>'+(i%4===1?'<i></i>':'');}).join('');}
  function token(on){document.querySelectorAll('.book-now-btn').forEach(b=>b.disabled=!on);window.__token=on;}
  function summary(id){const s=st[id];q(id,'.summary tbody').innerHTML=s.selected.map(x=>'<tr><td>'+s.cls+'</td><td>'+x+'</td><td>790</td></tr>').join('');q(id,'.continue').disabled=!s.selected.length;}
  function closeMap(id){const m=q(id,'.seatmap');if(!m||m.hidden)return;m.hidden=true;q(id,'.trip-collapsible').classList.remove('map-open');st[id].selected=[];card(id).querySelectorAll('.single-seat-class').forEach(f=>f.classList.remove('selected'));}
  ${process.env.REDRAW_MS?`setInterval(()=>{document.querySelectorAll('.seat-classes-row').forEach(r=>{const keep=[...r.querySelectorAll('.book-now-btn')].map(b=>b.disabled);r.innerHTML=r.innerHTML;r.querySelectorAll('.book-now-btn').forEach((b,i)=>b.disabled=keep[i]);});window.__redraws=(window.__redraws||0)+1;},${Number(process.env.REDRAW_MS)});`:''}
  ${process.env.BUSY_705?`setInterval(()=>{const m=T['705'].maps.KA;m[15]=m[15]==='${B}'?'${P}':'${B}';const s=st['705'];if(s.coach==='KA'&&!q('705','.seatmap').hidden)grid('705');},150);`:''}
  document.addEventListener('click',e=>{
    const head=e.target.closest('.trip-name');if(head){const c=head.parentElement.querySelector('.trip-collapsible');if(LIVE)c.classList.toggle('trip-collapsed');else c.hidden=!c.hidden;window.__toggles=(window.__toggles||0)+1;return;}
    const b=e.target.closest('.book-now-btn');if(b){const id=b.dataset.train;if(!Object.keys(T[id].maps).length)return;
      for(const o in T)if(o!==id)closeMap(o);
      card(id).querySelectorAll('.single-seat-class').forEach(f=>f.classList.toggle('selected',f===b.closest('.single-seat-class')));
      window.__events.push('book:'+id+':'+b.dataset.class);
      const coll=b.closest('.trip-collapsible'),cls=b.dataset.class;
      if(${Number(process.env.TOKEN_MS||0)}){token(false);setTimeout(()=>token(true),${Number(process.env.TOKEN_MS||0)});}
      setTimeout(()=>{const s=st[id];s.cls=cls;q(id,'.seatmap').hidden=false;coll.classList.add('map-open');b.parentElement.hidden=true;options(id);grid(id);summary(id);window.__events.push('map:'+id+'@'+Date.now());
        for(const r of ${JSON.stringify((process.env.RELEASE_LIVE||'').split(',').filter(Boolean))}){const [sid,ms]=r.split('@'),[c,n]=sid.split('-');setTimeout(()=>{T[id].maps[c][Number(n)-1]='available';window.__events.push('released:'+sid);if(!q(id,'.seatmap').hidden&&st[id].coach===c)grid(id);},Number(ms));}
      },${BOOK_MS});return;}
    const w=e.target.closest('.single-trip-wrapper');if(!w)return;const id=w.dataset.id;
    const s=e.target.closest('.seat');if(s&&s.classList.contains('seat-available')&&!s.classList.contains('seat-selected')){const sid=s.dataset.id;
      if(SEQ&&PENDING.size){window.__events.push('ignored:'+sid);return;}
      if(PENDING.has(sid))return;
      const tok=window.__token;window.__events.push('seat:'+sid+(tok?'':':no_token'));if(${JSON.stringify((process.env.NOACK_SEATS||'').split(',').filter(Boolean))}.includes(sid))return;
      PENDING.add(sid);grid(id);
      setTimeout(()=>{PENDING.delete(sid);const refuse=!tok||(REFUSE_ONCE.includes(sid)&&!REFUSED.has(sid));
        if(refuse){REFUSED.add(sid);window.__events.push('refused:'+sid);let m=q(id,'app-form-error');if(!m){m=document.createElement('app-form-error');q(id,'.grid').after(m);}m.textContent=tok?'Seat could not be reserved, try again':'Invalid request token';}
        else{st[id].selected.push(sid);const m=q(id,'app-form-error');if(m)m.remove();}
        grid(id);summary(id);},${ACK_MS});return;}
    if(e.target.closest('.continue')){const x=st[id];window.__events.push('continue:'+id);sessionStorage.setItem('mockSel',JSON.stringify({train:id,coach:x.coach,cls:x.cls,seats:x.selected}));if(${JSON.stringify(!!process.env.SPA_CHECKOUT)}){setTimeout(()=>{history.pushState({},'','/booking/train/trip-info');document.querySelector('main').innerHTML='<h1>Journey Details</h1><p>Train: '+id+'</p><p>Coach: '+x.coach+'</p><p>Class: '+x.cls+'</p>'+x.selected.map(v=>'<span>'+v+'</span> ').join('')+'<p>OTP and passenger details would be entered here by the user (mock, same-document route).</p>';},150);}else location.href='/booking/train/trip-info';return;}
    if(e.target.closest('.close')){window.__events.push('close:'+id);closeMap(id);}
  });
  document.addEventListener('change',e=>{if(e.target.classList.contains('select-bogie')){const id=e.target.closest('.single-trip-wrapper').dataset.id;st[id].coach=Object.keys(T[id].maps)[Number(e.target.value)];window.__events.push('coach:'+id+':'+st[id].coach);q(id,'.grid').innerHTML='';setTimeout(()=>grid(id),${COACH_MS});}});
  </script></body></html>`;
}
function tripInfo(){return `<!doctype html><html><head><meta charset="utf-8"><title>Mock trip info</title><style>body{font:14px system-ui;margin:20px}</style></head><body><h1>Journey Details</h1><div id="d"></div><p>OTP and passenger details would be entered here by the user (mock).</p><script>const s=JSON.parse(sessionStorage.getItem('mockSel')||'{}');document.getElementById('d').innerHTML='<p>Train: '+s.train+'</p><p>Coach: '+s.coach+'</p><p>Class: '+s.cls+'</p>'+(s.seats||[]).map(x=>'<span>'+x+'</span> ').join('');</script></body></html>`;}
https.createServer(opts,(req,res)=>{
  const u=new URL(req.url,'https://eticket.railway.gov.bd');
  const skew=Number(process.env.CLOCK_SKEW_MS||0);if(skew)res.setHeader('Date',new Date(Date.now()+skew).toUTCString());
  if(req.method==='HEAD'||u.pathname==='/'){heads.push({method:req.method,path:u.pathname,at:Date.now()});}
  if(u.pathname==='/booking/train/search'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(searchPage(u));}
  else if(u.pathname==='/booking/train/trip-info'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(tripInfo());}
  else if(u.pathname==='/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(req.method==='HEAD'?undefined:'<!doctype html><title>home</title><p>Mock home</p>');}
  else if(u.pathname==='/__heads'){res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(heads));}
  else if(u.pathname==='/__ev'&&req.method==='POST'){let d='';req.on('data',c=>d+=c);req.on('end',()=>{evs.push(d);res.writeHead(204);res.end();});}
  else if(u.pathname==='/__evs'){res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(evs));}
  else if(u.pathname==='/__loads'){res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(loads));}
  else {res.writeHead(404);res.end('not found');}
}).listen(443,'127.0.0.1',()=>console.log('mock on 443'));
