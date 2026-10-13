/* Bangladesh Railway DOM adapter. Reads rendered public booking controls only. */
(function(root){
  'use strict';
  const norm=v=>String(v??'').replace(/\s+/g,' ').trim();
  const seatLabel=v=>/^[A-Z\u0980-\u09ff][A-Z\u0980-\u09ff\d_ ]{0,13}-[0-9\u09e6-\u09ef]{1,3}$/i.test(norm(v));
  const trainNumber=v=>norm(v).match(/\((\d{3,4})\)\s*$/)?.[1]||'';
  function coachName(v){return norm(v).replace(/\s*-\s*\d+\s*Seat\(s\)\s*$/i,'').trim();}
  function coachCount(v){const m=norm(v).match(/-\s*(\d+)\s*Seat\(s\)\s*$/i);return m?Number(m[1]):null;}
  function dateISO(v){
    v=norm(v);let result=v;
    const m=v.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
    if(m){const i=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(m[2].toLowerCase());if(i<0)return '';result=`${m[3]}-${String(i+1).padStart(2,'0')}-${m[1].padStart(2,'0')}`;}
    if(!/^\d{4}-\d{2}-\d{2}$/.test(result))return '';
    const d=new Date(result+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===result?result:'';
  }
  function dateDisplay(v){const d=dateISO(v);if(!d)throw new Error('Invalid journey date.');const [y,m,day]=d.split('-');return `${day}-${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(m)-1]}-${y}`;}
  function classState(value){
    const s=norm(value).replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase().replace(/[_-]+/g,' ');
    if(/\b(unavailable|booked|reserved|blocked|sold|occupied|disabled|in progress|processing|pending)\b/.test(s))return 'blocked';
    if(/\b(selected|checked|chosen)\b/.test(s))return 'selected';
    if(/\b(available|vacant|unreserved|free)\b/.test(s))return 'available';
    return 'unknown';
  }
  const color=v=>norm(v).toLowerCase().replace(/\s+/g,'');
  const solid=v=>v && !['transparent','rgba(0,0,0,0)',''].includes(color(v));
  const sameTrip=(a,b)=>!!a&&!!b&&['from','to','date','className'].every(k=>norm(a[k]).toLowerCase()===norm(b[k]).toLowerCase());
  const hosts=['eticket.railway.gov.bd','train.shohoz.com'];
  function safeSearchURL(origin,trip,template){
    const u=new URL(origin);if(u.protocol!=='https:'||!hosts.includes(u.hostname)||u.port)throw new Error('Unsupported railway origin.');
    if(!template||template.path!=='/booking/train/search'||!['fromcity','tocity','doj','class'].every(k=>template.keys.includes(k)))throw new Error('Open one normal official train search first so its route can be recognised.');
    if(!trip?.from||!trip?.to||!dateISO(trip.date)||!trip.className)throw new Error('Complete the journey before starting.');
    const result=new URL(template.path,u.origin);
    for(const [k,v] of [['fromcity',trip.from],['tocity',trip.to],['doj',template.dateFormat==='iso'?dateISO(trip.date):dateDisplay(trip.date)],['class',trip.className]])result.searchParams.set(k,v);
    return result.href;
  }
  function create(env){
    const doc=env.document, loc=env.location;
    const readStyle=env.style||((e)=>doc.defaultView.getComputedStyle(e));
    const readRect=env.rect||((e)=>e.getBoundingClientRect());
    // Memoize only inside ONE synchronous snapshot. Never reuse across polls or clicks.
    let memo=null;
    const cached=(kind,node,read)=>{if(!memo)return read(node);const m=memo[kind];if(!m.has(node))m.set(node,read(node));return m.get(node);};
    const css=e=>cached('style',e,readStyle),rect=e=>cached('rect',e,readRect);
    const rawVisible=env.visible||((e)=>!!e?.isConnected&&e.getClientRects().length>0&&css(e).visibility!=='hidden');
    const visible=e=>cached('visible',e,rawVisible);
    const text=e=>norm(e?.textContent);
    const all=(s,r=doc)=>[...r.querySelectorAll(s)].filter(visible);
    // Cheap pure predicate first, layout-reading visibility only on matches. Same result and order as
    // all(s).filter(p): both checks are pure, so their order cannot change which elements match.
    const allWhere=(s,p,r=doc)=>{const out=[];for(const e of r.querySelectorAll(s))if(p(e)&&visible(e))out.push(e);return out;};
    const anyWhere=(s,p,r=doc)=>{for(const e of r.querySelectorAll(s))if(p(e)&&visible(e))return true;return false;};
    const isTrainHeading=e=>!!trainNumber(text(e));
    const one=(xs,label)=>{if(xs.length!==1)throw new Error(`${label}: ${xs.length} matches. Read page again.`);return xs[0];};
    const optionList=e=>[...e.querySelectorAll('option')];
    const chosenOption=e=>optionList(e).find(o=>o.value===e.value)||optionList(e).find(o=>o.selected);
    function journey(){
      const u=new URL(loc.href),p=u.searchParams;
      if(u.pathname==='/booking/train/search'&&['fromcity','tocity','doj','class'].every(k=>p.has(k))){
        const t={from:norm(p.get('fromcity')),to:norm(p.get('tocity')),date:dateISO(p.get('doj')),className:norm(p.get('class')).toUpperCase()};
        if(Object.values(t).every(Boolean))return {trip:t,template:{path:u.pathname,keys:['fromcity','tocity','doj','class'],dateFormat:/^\d{4}-/.test(p.get('doj'))?'iso':'display'}};
      }
      const value=id=>norm(doc.getElementById(id)?.value);
      const t={from:value('dest_from'),to:value('dest_to'),date:dateISO(value('doj')),className:value('choose_class')};
      return Object.values(t).every(Boolean)?{trip:t,template:null}:null;
    }
    function trainCard(title){
      let card=title.parentElement,expanded=false;
      for(let i=0,p=title.parentElement;i<8&&p&&p!==doc.body;i++,p=p.parentElement){
        const names=allWhere('h2',isTrainHeading,p);
        if(names.length>1)break;
        card=p;
        if(anyWhere('.seat-class-name',()=>true,p)&&anyWhere('button.book-now-btn',()=>true,p)){expanded=true;break;}
      }
      return {id:trainNumber(text(title)),name:text(title),title,card,expanded};
    }
    function trains(){return allWhere('h2',isTrainHeading).map(trainCard);}
    // Build the card only for headings of the requested train; the per-heading walk is identical.
    function train(id){const want=String(id);return one(allWhere('h2',e=>trainNumber(text(e))===want).map(trainCard),'Train');}
    function classSection(id,name){
      const t=train(id);const label=one(all('span.seat-class-name',t.card).filter(e=>text(e)===name),'Train class');
      for(let p=label.parentElement,i=0;p&&i<6&&t.card.contains(p);p=p.parentElement,i++){
        const buttons=all('button.book-now-btn',p);
        if(buttons.length===1&&all('.seat-class-name',p).length===1)return {train:t,label,root:p,button:buttons[0]};
      }
      throw new Error('The class booking button is not uniquely identified.');
    }
    function coaches(id){
      const t=train(id),s=one(all('select#select-bogie',t.card),'Coach selector');
      const options=optionList(s).filter(o=>!o.disabled&&o.value!==''&&coachName(text(o))).map(o=>({value:o.value,name:coachName(text(o)),count:coachCount(text(o)),extra:/^XTR/i.test(coachName(text(o)))}));
      const selected=chosenOption(s);if(!selected)throw new Error('Select a coach on the website.');
      return {element:s,options,current:{value:s.value,name:coachName(text(selected)),count:coachCount(text(selected)),extra:/^XTR/i.test(coachName(text(selected)))},card:t.card};
    }
    function selectedLabels(card){
      const sets=[];
      for(const table of all('table',card)){
        const rows=all('tr',table);if(!rows.length)continue;
        const headings=[...rows[0].querySelectorAll('th,td')].map(text);
        const col=headings.findIndex(t=>/^seats?$/i.test(t));
        if(col<0||!headings.some(t=>/^(class|fare)$/i.test(t)))continue;
        const values=rows.slice(1).map(r=>text(r.querySelectorAll('td')[col])).filter(seatLabel);
        sets.push(values);
      }
      if(sets.length>1)throw new Error('Multiple selected-seat summary tables are visible.');
      return sets.length?{known:true,labels:new Set(sets[0])}:{known:false,labels:new Set()};
    }
    function legend(card){
      const labels={available:/^Available$/i,selected:/^Selected$/i,blocked:/^(Booked|In Progress)$/i};
      const palette={available:[],selected:[],blocked:[]};
      const save=(state,n)=>{if(!n||n.nodeType!==1||!visible(n))return false;const b=rect(n);if(b.width<8||b.width>28||b.height<8||b.height>28||!solid(css(n).backgroundColor))return false;palette[state].push(color(css(n).backgroundColor));return true;};
      const legendHit=e=>Object.values(labels).some(r=>r.test(text(e)))||[...e.childNodes].some(n=>n.nodeType===3&&Object.values(labels).some(r=>r.test(norm(n.textContent))));
      const legendNodes=allWhere('span,div,label,small,p',legendHit,card);
      for(const parent of legendNodes)for(const node of [...parent.childNodes]){
        if(node.nodeType!==3)continue;const state=Object.keys(labels).find(k=>labels[k].test(norm(node.textContent)));if(!state)continue;
        let previous=node.previousSibling;while(previous&&previous.nodeType!==1)previous=previous.previousSibling;
        if(!save(state,previous))save(state,parent.previousElementSibling);
      }
      for(const e of legendNodes){
        const state=Object.keys(labels).find(k=>labels[k].test(text(e)));if(!state)continue;
        let parent=e;
        for(let level=0;level<3&&parent;level++,parent=parent.parentElement){
          const swatches=[parent,...parent.querySelectorAll('span,i,div,input,button,svg,rect')].filter(n=>{
            if(!visible(n)||text(n))return false;
            const b=rect(n);return b.width>=8&&b.width<=28&&b.height>=8&&b.height<=28&&solid(css(n).backgroundColor);
          });
          if(swatches.length===1){palette[state].push(color(css(swatches[0]).backgroundColor));break;}
        }
      }
      return palette;
    }
    function selectedAnywhere(){
      const labels=new Set();
      for(const table of all('table')){const rows=all('tr',table);if(!rows.length)continue;const headers=[...rows[0].querySelectorAll('th,td')].map(text);const col=headers.findIndex(t=>/^seats?$/i.test(t));if(col<0||!headers.some(t=>/^(class|fare)$/i.test(t)))continue;
        for(const r of rows.slice(1)){const label=text(r.querySelectorAll('td')[col]);if(seatLabel(label))labels.add(label);}}
      return [...labels];
    }
    function activeClass(id){
      const t=train(id),active=[];
      for(const label of all('span.seat-class-name',t.card)){try{const c=classSection(id,text(label));
        if([c.root,c.button].some(e=>/\b(active|selected|chosen)\b/i.test(String(e.className).replace(/[-_]/g,' '))||e.getAttribute('aria-expanded')==='true'))active.push(text(label));
      }catch{}}
      return active.length===1?active[0]:null;
    }
    function closeButton(id){return one(all('button,a,span',train(id).card).filter(e=>/^close$/i.test(text(e))),'Seat map Close');}
    function seats(id){
      memo={style:new Map(),rect:new Map(),visible:new Map()};
      try{return readSeats(id);}finally{memo=null;}
    }
    function readSeats(id){
      const co=coaches(id),summary=selectedLabels(co.card),palette=legend(co.card);
      const candidates=new Map();
      for(const e of allWhere('button,[role="button"],[title],span,div',e=>seatLabel(text(e))||seatLabel(e.getAttribute('title')),co.card)){
        const table=e.closest('table');
        if(table){const headers=[...table.querySelectorAll('tr:first-child th,tr:first-child td')].map(text);if(headers.some(t=>/^seats?$/i.test(t))&&headers.some(t=>/^(class|fare)$/i.test(t)))continue;}
        const label=seatLabel(text(e))?text(e):seatLabel(e.getAttribute('title'))?norm(e.getAttribute('title')):'';
        if(!label)continue;const b=rect(e);
        if(b.width<12||b.height<12||b.width>130||b.height>130)continue;
        const sem=classState(e.className+' '+['data-state','data-status'].map(a=>e.getAttribute(a)||'').join(' '));
        const score=(e.tagName==='BUTTON'?20:e.getAttribute('role')==='button'?16:0)+(sem!=='unknown'?8:0)+(solid(css(e).backgroundColor)?2:0);
        const old=candidates.get(label);
        if(old && !old.el.contains(e)&&!e.contains(old.el))throw new Error('The same seat label occurs in separate visible maps.');
        if(!old||score>old.score)candidates.set(label,{el:e,label,score,sem});
      }
      if(candidates.size<1||candidates.size>400)throw new Error('The seat grid is not ready or its layout is unsupported.');
      let map=[...candidates.values()][0].el.parentElement;
      while(map&&![...candidates.values()].every(x=>map.contains(x.el)))map=map.parentElement;
      if(!map||map===doc.body||map.tagName==='SELECT')throw new Error('A single coach seat map could not be identified.');
      const origin=rect(map);
      const items=[...candidates.values()].map(x=>{
        const b=rect(x.el),bg=color(css(x.el).backgroundColor);let state='blocked',evidence='unknown';
        if(summary.labels.has(x.label)){state='selected';evidence='seat-summary';}
        else if(x.el.disabled||x.el.getAttribute('aria-disabled')==='true'||x.sem==='blocked'){evidence='disabled-or-blocked';}
        else if(x.el.getAttribute('aria-selected')==='true'||x.el.getAttribute('aria-pressed')==='true'||x.sem==='selected'){state='selected';evidence='selected-state';}
        else if(palette.blocked.includes(bg)){evidence='blocked-legend';}
        else if(x.sem==='available'){state='available';evidence='available-state';}
        else if(palette.available.includes(bg)&&!palette.selected.includes(bg)){state='available';evidence='available-legend';}
        else if(palette.selected.includes(bg)&&!palette.available.includes(bg)){state='selected';evidence='selected-legend';}
        return {id:x.label,coach:co.current.name,state,evidence,x:b.x-origin.x,y:b.y-origin.y,w:b.width,h:b.height,node:x.el};
      });
      for(const label of summary.labels)if(!candidates.has(label))throw new Error('Selected seats from another coach exist. Continue manually.');
      const counts={available:0,selected:0,blocked:0,unknown:0};
      for(const item of items){counts[item.state]++;if(item.evidence==='unknown')counts.unknown++;}
      return {items,map,coach:co.current,options:co.options,control:co.element,summaryKnown:summary.known,counts,
        fingerprint:JSON.stringify(items.map(s=>[s.id,s.state,s.evidence,s.x,s.y])),unknown:counts.unknown};
    }
    function checkoutSummary(){
      if(!/\/booking\/train\/trip-info/.test(new URL(loc.href).pathname))return null;
      const leaves=all('span,strong,b,td,dd,p,div').filter(e=>seatLabel(text(e))&&!all('*',e).some(c=>seatLabel(text(c))));
      const seats=[...new Set(leaves.map(text))];
      // Innermost (shortest) label wins, so 'Coach: GHA' is not read from a parent whose text runs on into 'Class: …'.
      const labeled=all('p,span,div,td,dd').map(text).filter(v=>v.length<100).sort((a,b)=>a.length-b.length);
      const coach=norm(labeled.map(v=>v.match(/(?:^|\s)Coach\s*:\s*([A-Z0-9_\-]+)/i)?.[1]).find(Boolean));
      const className=norm(labeled.map(v=>v.match(/(?:^|\s)(?:Seat Type|Class)\s*:\s*([A-Z0-9_\-]+)/i)?.[1]).find(Boolean));
      return {seats,coach,className,readable:seats.length>0};
    }
    function continueButton(id){return one(all('button',train(id).card).filter(e=>/^continue purchase$/i.test(text(e))),'Continue Purchase');}
    function blocker(){
      const path=new URL(loc.href).pathname;
      if(path==='/booking/train/error')return {kind:'booking_error',message:'Booking error page. Run বন্ধ। সাইটের error দেখুন; নির্বাচিত সিট থাকলে আগে যাচাই করুন।'};
      if(/\/login|\/register/.test(path)||anyWhere('input[type="password"]',()=>true))return {kind:'login',message:'সাইটে নিজে login করুন। Password assistant-এ লাগবে না।'};
      if(/\/booking\/train\/trip-info/.test(path))return {kind:'handoff',message:'OTP / যাত্রী তথ্যের ধাপে এসেছেন। সাইটে নিজে সম্পূর্ণ করুন।'};
      if(anyWhere('input[autocomplete="one-time-code"]',()=>true))return {kind:'handoff',message:'সাইটের OTP নিজে দিন।'};
      if(anyWhere('button',e=>/^i agree$/i.test(text(e))))return {kind:'terms',message:'সাইটের terms নিজে পড়ে I AGREE চাপুন।'};
      const frames=allWhere('iframe',e=>/captcha|turnstile/i.test((e.title||'')+' '+(e.getAttribute('src')||''))).filter(e=>rect(e).height>65);
      if(frames.length)return {kind:'verification',message:'সাইটের CAPTCHA / verification নিজে সম্পূর্ণ করুন।'};
      if(anyWhere('[role="alert"],h1,h2',e=>/checking your browser|verify.*human|access denied|too many requests|waiting room|you are in.*queue|automated traffic/i.test(text(e))))return {kind:'verification',message:'সাইটের queue / access / verification message দেখাচ্ছে। সাইটে নিজে পরের ধাপ নিন।'};
      const dialogs=allWhere('[role="dialog"],.swal2-container,.swal2-popup,.modal.show,.modal.in',e=>!!text(e));
      const other=dialogs.find(e=>/additional|service charge|are you sure|attention|captcha|queue|access denied|verification|error|unable|failed/i.test(text(e)));
      if(other)return {kind:'dialog',message:'সাইটে একটি notice / charge / verification dialog খোলা আছে। পড়ে নিজে সম্পূর্ণ করুন, তারপর আবার Run দিন।'};
      return null;
    }
    function diagnostics(id){
      const result={application:'RAR Rail Assist',adapter:'smart-family-0.6',path:new URL(loc.href).pathname,journey:journey()?.trip||null,trains:trains().map(t=>({id:t.id,name:t.name,expanded:t.expanded})),blocker:blocker()?.kind||null};
      result.pageType=result.blocker||(/search$/.test(result.path)?'search':'other');
      if(id&&!['handoff','booking_error'].includes(result.blocker)){try{const s=seats(id);result.coach=s.coach;result.options=s.options;result.palette=legend(train(id).card);result.seats=s.items.map(x=>({id:x.id,state:x.state,evidence:x.evidence,tag:x.node.tagName,classes:[...x.node.classList],background:color(css(x.node).backgroundColor),x:x.x,y:x.y,w:x.w,h:x.h}));}catch(e){result.seatError=e.message;}}
      result.hasSeatMap=Array.isArray(result.seats)&&result.seats.length>0;
      // Where the site renders things decides which DOM changes wake the readiness checks.
      const main=doc.querySelector('main');
      result.layout={hasMain:!!main,trainsInsideMain:!!main&&trains().every(t=>main.contains(t.card)),
        dialogsOutsideMain:all('[role="dialog"],.modal.show,.swal2-container').filter(e=>!main||!main.contains(e)).length};
      if(result.blocker==='handoff')result.checkout=checkoutSummary();
      if(!result.hasSeatMap&&!result.checkout)result.captureNote='Seat map নেই। Book Now-এর পরে seat grid দৃশ্যমান অবস্থায় diagnostics নিন।';
      return result;
    }
    return {journey,trains,train,classSection,coaches,seats,checkoutSummary,continueButton,blocker,diagnostics,selectedAnywhere,activeClass,closeButton,visible,rect,text,all};
  }
  const api={create,norm,seatLabel,trainNumber,coachName,coachCount,dateISO,dateDisplay,classState,sameTrip,safeSearchURL};
  root.RRAdapter=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
