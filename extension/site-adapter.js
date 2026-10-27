/* Bangladesh Railway DOM adapter. Reads rendered public booking controls only. */
(function(root){
  'use strict';
  const norm=v=>String(v??'').replace(/\s+/g,' ').trim();
  const seatLabel=v=>/^[A-Z\u0980-\u09ff][A-Z\u0980-\u09ff\d_ ]{0,13}-[0-9\u09e6-\u09ef]{1,3}$/i.test(norm(v));
  // 3-5 digits: special trains are listed with five-digit numbers, e.g. TOURIST SPECIAL (10002).
  const trainNumber=v=>norm(v).match(/\((\d{3,5})\)\s*$/)?.[1]||'';
  const asciiDigits=v=>String(v??'').replace(/[\u09e6-\u09ef]/g,d=>String(d.charCodeAt(0)-0x09e6));
  const TIME_SLOTS=[
    {id:'00-06',label:'12am–6am',start:0,end:360},
    {id:'06-12',label:'6am–12pm',start:360,end:720},
    {id:'12-18',label:'12pm–6pm',start:720,end:1080},
    {id:'18-24',label:'6pm–12am',start:1080,end:1440}
  ];
  const timeSlot=id=>TIME_SLOTS.find(s=>s.id===id)||null;
  const inTimeSlot=(minutes,id)=>Number.isInteger(minutes)&&minutes>=0&&minutes<1440&&!!timeSlot(id)&&minutes>=timeSlot(id).start&&minutes<timeSlot(id).end;
  function clockMinutes(value){
    const m=asciiDigits(norm(value)).match(/^(\d{1,2}):([0-5]\d)\s*(AM|PM)?$/i);if(!m)return null;
    let h=Number(m[1]);if(m[3]){if(h<1||h>12)return null;h=h%12+(/^pm$/i.test(m[3])?12:0);}else if(h>23)return null;
    return h*60+Number(m[2]);
  }
  // A timetable date without a year inherits the selected journey year, never the PC's year.
  function timetableDate(value,expected){
    const s=asciiDigits(norm(value)),dates=[];
    for(const m of s.matchAll(/\b(\d{4}-\d{2}-\d{2})\b/g))dates.push(dateISO(m[1]));
    for(const m of s.matchAll(/\b(\d{1,2})[\s-]+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:[\s,-]+(\d{4})(?!\d))?\b/gi))dates.push(dateISO(`${m[1]}-${m[2]}-${m[3]||String(expected||'').slice(0,4)}`));
    return dates.length&&dates.every(d=>d&&d===dates[0])?dates[0]:'';
  }
  const firstNumber=v=>{const m=asciiDigits(norm(v)).match(/\d+/);return m?Number(m[0]):null;};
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
  /* The official search route, as both sites use it on desktop (…/booking/train/search?fromcity=&tocity=&doj=25-Oct-2026
     &class=). Used when the page itself has not shown its route in the address bar: on Firefox for Android the results
     page can be reached without the query (v0.9.4, user report), and Auto Retry still needs a fresh search to load. */
  const DEFAULT_TEMPLATE={path:'/booking/train/search',keys:['fromcity','tocity','doj','class'],dateFormat:'display'};
  function safeSearchURL(origin,trip,template){
    const u=new URL(origin);if(u.protocol!=='https:'||!hosts.includes(u.hostname)||u.port)throw new Error('Unsupported railway origin.');
    template=template||DEFAULT_TEMPLATE;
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
    // The official site's train card body is a div with height 0 and overflow hidden until it opens (it then grows to
    // 267 px over 0.2 s). Its class boxes already exist and have layout boxes, but none of it can be seen or clicked.
    const clipped=(e,stop)=>{const r=rect(e);if(!r.width||!r.height)return true;
      for(let p=e.parentElement,i=0;p&&p!==stop&&i<10;p=p.parentElement,i++){const s=css(p);
        if(/hidden|clip/.test(`${s.overflowX||''} ${s.overflowY||''} ${s.overflow||''}`)){const b=rect(p);
          if(Math.min(r.x+r.width,b.x+b.width)-Math.max(r.x,b.x)<=0||Math.min(r.y+r.height,b.y+b.height)-Math.max(r.y,b.y)<=0)return true;}}
      return false;};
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
        // Expanded = its class boxes are visible. A class with no online ticket has no Book Now button, so buttons
        // cannot be required here (that made an open card look collapsed, and the title click then closed it).
        if(anyWhere('.seat-class-name',e=>!clipped(e,p),p)){expanded=true;break;}
      }
      return {id:trainNumber(text(title)),name:text(title),title,card,expanded};
    }
    function trains(){return allWhere('h2',isTrainHeading).map(trainCard);}
    // Build the card only for headings of the requested train; the per-heading walk is identical.
    function train(id){const want=String(id);return one(allWhere('h2',e=>trainNumber(text(e))===want).map(trainCard),'Train');}
    /* Read only the boarding-station column: one visible clock, one date and an exact From station label.
       The sibling arrival column and the lower "Departs from <origin>" notice cannot qualify. If the website
       changes this structure, Auto skips that card rather than guessing from the first clock on the card. */
    function departure(id,trip=journey()?.trip){
      if(!trip?.from||!dateISO(trip.date))return {known:false,reason:'journey'};
      const t=train(id),wanted=norm(trip.from).toLowerCase(),found=[];
      const joined=e=>norm([...e.childNodes].map(n=>n.nodeType===3?n.textContent:n.nodeType===1&&visible(n)?joined(n):'').join(' '));
      const clocksIn=s=>[...s.matchAll(/(?<![\d:])(\d{1,2}:[0-5]\d\s*(?:AM|PM)?)(?![\d:])/gi)];
      const originNotice=/\bdeparts?\s+from\b|\borigin(?:ating)?\b/i;
      const stationNodes=all('*',t.card).filter(e=>text(e).toLowerCase()===wanted&&!Array.from(e.children).some(c=>text(c).toLowerCase()===wanted));
      for(const station of stationNodes){
        // A notice may put the station/date/time inside a nested span and "Departs from" outside that span.
        let origin=false;for(let p=station;p&&p!==t.card;p=p.parentElement){const s=asciiDigits(joined(p));if(originNotice.test(s)&&clocksIn(s).length<=1){origin=true;break;}}
        if(origin)continue;
        for(let p=station;p&&t.card.contains(p);p=p.parentElement){
          if(!visible(p)||clipped(station,t.card))break;
          const s=asciiDigits(joined(p));
          if(originNotice.test(s))break;
          const clocks=clocksIn(s);
          if(clocks.length>1)break;
          if(clocks.length===1){const date=timetableDate(s,trip.date);if(date){
            const minutes=clockMinutes(clocks[0][1]);if(date===trip.date&&minutes!==null)found.push({minutes,date,clock:norm(clocks[0][1])});
            break;
          }}
          if(p===t.card)break;
        }
      }
      const values=new Map(found.map(d=>[`${d.date}|${d.minutes}`,d]));
      return values.size===1?{known:true,...values.values().next().value}:{known:false,reason:values.size?'ambiguous':'unreadable_or_date_mismatch'};
    }
    function slotTrains(id,trip=journey()?.trip){
      if(!timeSlot(id))throw new Error('Choose a departure time slot.');
      const list=trains(),eligible=[],unknown=[];
      for(const t of list){
        if(list.filter(x=>x.id===t.id).length!==1){unknown.push({id:t.id,reason:'duplicate_train'});continue;}
        const d=departure(t.id,trip);
        if(!d.known)unknown.push({id:t.id,reason:d.reason});
        else if(inTimeSlot(d.minutes,id))eligible.push({trainId:t.id,className:trip.className,departure:d.minutes});
      }
      eligible.sort((a,b)=>a.departure-b.departure||a.trainId.localeCompare(b.trainId));
      return {eligible,unknown,total:list.length};
    }
    // A class's own box: the largest ancestor (inside the train card) that holds exactly this one class name.
    // On the official site that is div.single-seat-class; its Book Now button exists only when online seats exist.
    function classBox(label,card){
      let box=label.parentElement;
      for(let p=label.parentElement;p&&p!==card&&card.contains(p);p=p.parentElement){
        if(all('.seat-class-name',p).length!==1)break;
        box=p;if(p.classList?.contains('single-seat-class'))break;
      }
      return box;
    }
    /* What the train card says about one class, without clicking anything:
       state 'collapsed' (no class visible yet), 'missing' (train has no such class), 'bookable' (Book Now shown),
       'no_button' (no Book Now: the site shows it only when online seats exist). Counts are hints from the card:
       `online` from .online-seats, `total` (counter + online) from .all-seats; null when not shown. */
    function classInfo(id,name){
      const t=train(id),labels=all('span.seat-class-name',t.card).filter(e=>!clipped(e,t.card));
      if(!labels.length)return {train:t,state:'collapsed'};
      const mine=labels.filter(e=>text(e)===name);
      if(!mine.length)return {train:t,state:'missing',classes:labels.map(text)};
      const label=one(mine,'Train class'),box=classBox(label,t.card),buttons=all('button.book-now-btn',box);
      if(buttons.length>1)throw new Error('The class booking button is not uniquely identified.');
      const count=sel=>{const e=all(sel,box)[0];return e?firstNumber(text(e)):null;};
      return {train:t,label,root:box,button:buttons[0]||null,state:buttons.length?'bookable':'no_button',
        noSeat:!!box.classList?.contains('no-seat-available-wrap'),online:count('.online-seats'),total:count('.all-seats')};
    }
    function classSection(id,name){
      const c=classInfo(id,name);
      if(c.state==='collapsed'||c.state==='missing')throw new Error(c.state==='missing'?'Train class not found on this train.':'Train classes are not visible yet.');
      if(!c.button)throw new Error('The class booking button is not uniquely identified.');
      return {train:c.train,label:c.label,root:c.root,button:c.button};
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
    /* What the page's own Seat Details table says about selected seats: known (exactly one such table, read) with its
       labels, or unknown (no table, or more than one). Unknown is never treated as "nothing selected". */
    function selectionEvidence(){
      const tables=all('table').filter(table=>{const rows=all('tr',table);if(!rows.length)return false;const h=[...rows[0].querySelectorAll('th,td')].map(text);return h.some(t=>/^seats?$/i.test(t))&&h.some(t=>/^(class|fare)$/i.test(t));});
      if(tables.length!==1)return {known:false,labels:selectedAnywhere()};
      return {known:true,labels:selectedAnywhere()};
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
        // The official site marks the searched class with 'selected-seat-type' and the class whose map is open with 'selected'.
        if([c.root,c.button].some(e=>/\b(active|selected|chosen)\b/i.test(String(e.className).replace(/\bselected-seat-type\b/g,'').replace(/[-_]/g,' '))||e.getAttribute('aria-expanded')==='true'))active.push(text(label));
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
        if(!old||score>old.score)candidates.set(label,{el:e,label,score,sem,flags:siteFlags(e)});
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
        return {id:x.label,coach:co.current.name,state,evidence,x:b.x-origin.x,y:b.y-origin.y,w:b.width,h:b.height,node:x.el,...x.flags};
      });
      for(const label of summary.labels)if(!candidates.has(label))throw new Error('Selected seats from another coach exist. Continue manually.');
      const counts={available:0,selected:0,blocked:0,unknown:0,pending:0};
      for(const item of items){counts[item.state]++;if(item.evidence==='unknown')counts.unknown++;if(item.pending)counts.pending++;}
      // layout: what must hold still before seats are chosen (coach, identities, positions and sizes, relative to the
      // map); states: availability, which a busy site changes all the time. fingerprint keeps both.
      const r=v=>Math.round(v);
      const layout=JSON.stringify([co.current.value,items.map(s=>[s.id,r(s.x),r(s.y),r(s.w),r(s.h)])]),states=JSON.stringify(items.map(s=>[s.id,s.state,s.evidence]));
      return {items,map,coach:co.current,options:co.options,control:co.element,summaryKnown:summary.known,counts,
        layout,states,fingerprint:layout+states,unknown:counts.unknown};
    }
    /* The official seat button carries the site's own request state in its class list (read from the public bundle,
       14 Oct 2026): 'request_pending' while the site's reserve/release request for that seat is in flight,
       'seat-disabled' on the other seats while such a request is in flight (or the seat limit is reached),
       'seat-in-progress' for another user's in-progress ticket. `marked` says the button uses that class vocabulary
       at all; without it, the absence of 'request_pending' proves nothing. */
    function siteFlags(e){
      const c=` ${String(e.className||'')} `;const has=n=>c.includes(` ${n} `);
      return {pending:has('request_pending'),siteDisabled:has('seat-disabled'),inProgress:has('seat-in-progress'),
        marked:['seat-available','seat-booked','seat-selected','seat-in-progress','request_pending','seat-disabled'].some(has)};
    }
    /* Whether the site's verification token looks ready. The site disables every BOOK NOW while its token is missing
       (after a BOOK NOW it fetches a fresh one) and while a seat layout is loading; a seat request sent in that gap goes
       out without the token. Any enabled BOOK NOW on the page: ready. All disabled: not ready. None: unknown. */
    function tokenReady(){
      const buttons=[...doc.querySelectorAll('button.book-now-btn')].filter(b=>b.isConnected);
      const enabled=buttons.filter(b=>!b.disabled&&b.getAttribute('aria-disabled')!=='true').length;
      return {state:buttons.length?enabled>0:null,enabled,disabled:buttons.length-enabled};
    }
    // The site's own inline message inside the open seat map (e.g. why a seat request was refused); bounded.
    function siteMessage(id){
      try{const card=train(id).card;const m=all('app-form-error,.form-error',card).map(text).filter(Boolean);return m.length?m.join(' · ').slice(0,180):'';}
      catch{return '';}
    }
    function checkoutSummary(){
      if(!/\/booking\/train\/trip-info/.test(new URL(loc.href).pathname))return null;
      const leaves=all('span,strong,b,td,dd,p,div').filter(e=>seatLabel(text(e))&&!all('*',e).some(c=>seatLabel(text(c))));
      // A seat list in one element ("GHA-8, GHA-7, GHA-24", optionally after "Seat(s):"), as on the passenger-details page.
      const listed=all('span,strong,b,td,dd,p,div,li').map(text).filter(v=>v.length<120).map(v=>v.replace(/^(?:seats?(?:\s*no\.?)?|seat\(s\))\s*:\s*/i,''))
        .filter(v=>/,/.test(v)&&v.split(/\s*,\s*/).every(seatLabel)).flatMap(v=>v.split(/\s*,\s*/).map(norm));
      const seats=[...new Set([...leaves.map(text),...listed])];
      // Innermost (shortest) label wins, so 'Coach: GHA' is not read from a parent whose text runs on into 'Class: …'.
      const labeled=all('p,span,div,td,dd').map(text).filter(v=>v.length<100).sort((a,b)=>a.length-b.length);
      const coach=norm(labeled.map(v=>v.match(/(?:^|\s)Coach\s*:\s*([A-Z0-9_\-]+)/i)?.[1]).find(Boolean));
      const className=norm(labeled.map(v=>v.match(/(?:^|\s)(?:Seat Type|Class)\s*:\s*([A-Z0-9_\-]+)/i)?.[1]).find(Boolean));
      const trainIds=[...new Set(all('h2,h3,strong').map(e=>trainNumber(text(e))).filter(Boolean))];
      const labeledValue=name=>norm(labeled.map(v=>v.match(new RegExp('^'+name+'\\s*:\\s*(.+)$','i'))?.[1]).find(Boolean));
      const from=labeledValue('From'),to=labeledValue('To'),date=dateISO(labeledValue('Journey Date'));
      // The OTP step shows no seat numbers yet (shohoz.com and eticket both); the card says so instead of "not readable".
      const otpStep=!seats.length&&(anyWhere('input[autocomplete="one-time-code"]',()=>true)||anyWhere('h1,h2,h3,h4,h5,p,label,div',e=>/^(enter your otp code|verify your phone number|verification)$/i.test(text(e))));
      return {seats,coach,className,trainId:trainIds.length===1?trainIds[0]:'',...(from&&to&&date&&className?{trip:{from,to,date,className}}:{}),readable:seats.length>0,...(otpStep?{otpStep:true}:{})};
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
      if(anyWhere('[role="alert"],h1,h2',e=>/checking your browser|verify.*human|access denied|too many (?:requests|attempts)|rate.?limit(?:ed)?|request limit exceeded|waiting room|you are in.*queue|automated traffic/i.test(text(e))))return {kind:'verification',message:'সাইটের queue / access / verification message দেখাচ্ছে। সাইটে নিজে পরের ধাপ নিন।'};
      const dialogs=allWhere('[role="dialog"],.swal2-container,.swal2-popup,.modal.show,.modal.in',e=>!!text(e));
      const other=dialogs.find(e=>/additional|service charge|are you sure|attention|captcha|queue|access denied|verification|error|unable|failed/i.test(text(e)));
      if(other)return {kind:'dialog',message:'সাইটে একটি notice / charge / verification dialog খোলা আছে। পড়ে নিজে সম্পূর্ণ করুন, তারপর আবার Run দিন।'};
      return null;
    }
    function diagnostics(id){
      const result={application:'RAR Rail Assist Pro',adapter:'smart-family-slots',path:new URL(loc.href).pathname,journey:journey()?.trip||null,trains:trains().map(t=>({id:t.id,name:t.name,expanded:t.expanded,departure:attemptDeparture(t.id)})),blocker:blocker()?.kind||null};
      function attemptDeparture(trainId){try{return departure(trainId);}catch{return {known:false,reason:'unreadable'};}}
      result.pageType=result.blocker||(/search$/.test(result.path)?'search':'other');
      if(id&&!['handoff','booking_error'].includes(result.blocker)){try{const s=seats(id);result.coach=s.coach;result.options=s.options;result.palette=legend(train(id).card);result.seats=s.items.map(x=>({id:x.id,state:x.state,evidence:x.evidence,tag:x.node.tagName,classes:[...x.node.classList],background:color(css(x.node).backgroundColor),x:x.x,y:x.y,w:x.w,h:x.h}));}catch(e){result.seatError=e.message;}}
      if(id){try{const t=train(id);result.classes=all('span.seat-class-name',t.card).map(l=>{const c=classInfo(id,text(l));
        return {name:text(l),state:c.state,online:c.online,total:c.total,noSeat:c.noSeat,buttonDisabled:c.button?!!c.button.disabled:null,boxClasses:String(c.root?.className||'').slice(0,120)};});result.trainExpanded=t.expanded;}catch(e){result.classError=e.message;}}
      result.hasSeatMap=Array.isArray(result.seats)&&result.seats.length>0;
      // Where the site renders things decides which DOM changes wake the readiness checks.
      const main=doc.querySelector('main');
      result.layout={hasMain:!!main,trainsInsideMain:!!main&&trains().every(t=>main.contains(t.card)),
        dialogsOutsideMain:all('[role="dialog"],.modal.show,.swal2-container').filter(e=>!main||!main.contains(e)).length};
      if(result.blocker==='handoff')result.checkout=checkoutSummary();
      if(!result.hasSeatMap&&!result.checkout)result.captureNote='Seat map নেই। Book Now-এর পরে seat grid দৃশ্যমান অবস্থায় diagnostics নিন।';
      return result;
    }
    return {journey,trains,train,departure,slotTrains,classInfo,classSection,coaches,seats,checkoutSummary,continueButton,blocker,diagnostics,selectedAnywhere,selectionEvidence,activeClass,closeButton,tokenReady,siteMessage,visible,rect,text,all};
  }
  const api={create,DEFAULT_TEMPLATE,norm,asciiDigits,firstNumber,seatLabel,trainNumber,coachName,coachCount,dateISO,dateDisplay,classState,sameTrip,safeSearchURL,TIME_SLOTS,timeSlot,inTimeSlot,clockMinutes,timetableDate};
  root.RRAdapter=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

