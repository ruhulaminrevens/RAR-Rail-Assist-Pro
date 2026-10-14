// Fictional multi-train maps. Timetable columns follow the user's screenshots, not captured live HTML.
const {parseHTML}=require('linkedom'),A=require('../extension/site-adapter.js');
const {URL_DEFAULT}=require('./fixture.cjs');
function slotFixture(config={}){
  const {document,window}=parseHTML('<!doctype html><html><body><main></main></body></html>');
  const location=new URL(config.url||URL_DEFAULT),calls=[],selected=new Set(),states=new Map();let time=0,stopped=false;
  const rect=e=>({x:Number(e.dataset.x||0),y:Number(e.dataset.y||0),width:Number(e.dataset.w||60),height:Number(e.dataset.h||35)});
  const style=e=>({backgroundColor:e.dataset.bg||'rgba(0,0,0,0)',visibility:'visible'}),visible=e=>!!e?.isConnected&&!e.closest('[hidden]');
  const palette={available:'rgb(255, 255, 255)',selected:'rgb(31, 40, 74)',booked:'rgb(252, 192, 12)'};
  const trip=A.create({document,location,rect,style,visible}).journey().trip;
  const data=config.trains||[{id:'771',time:'02:00 AM',maps:{GA:Array(25).fill('available')}},{id:'705',time:'04:30 AM',maps:{HA:Array(25).fill('available')}}];
  for(const [index,t] of data.entries()){
    const maps=t.maps||{GA:Array(25).fill('available')},names=Object.keys(maps),card=document.createElement('article');card.id='train'+t.id;
    card.innerHTML=`<header><h2>DEMO EXPRESS (${t.id})</h2></header><div class="timetable"><div class="boarding"><span class="date">${t.date||'23 SEP'}</span><strong class="departure">${t.time||'02:00 AM'}</strong><span class="station">${trip.from}</span></div><div class="duration">06h 00m</div><div class="arrival"><span>24 SEP</span><strong>08:00 PM</strong><span>${trip.to}</span></div></div><p class="origin">Departs from Origin on <span>22 SEP</span> <span>08:00 PM</span></p><div class="fares"><section class="fare active"><span class="seat-class-name">SNIGDHA</span><button class="book-now-btn">BOOK NOW</button></section><section class="fare"><span class="seat-class-name">S_CHAIR</span><button class="book-now-btn">BOOK NOW</button></section></div><div class="map" ${t.open===false||(t.open===undefined&&index)?'hidden':''}><select id="select-bogie"></select><div class="legend"></div><div class="grid"></div><table><thead><tr><th>Class</th><th>Seats</th><th>Fare</th></tr></thead><tbody></tbody></table><button class="continue" disabled>CONTINUE PURCHASE</button><button class="close">Close</button></div>`;
    document.querySelector('main').append(card);
    const q=s=>card.querySelector(s),control=q('select'),s={t,card,maps,current:names[0],className:'SNIGDHA'};states.set(t.id,s);
    q('.legend').innerHTML=Object.entries(palette).map(([label,bg])=>`<span><i data-w="14" data-h="14" data-bg="${bg}"></i> ${label[0].toUpperCase()+label.slice(1)}</span>`).join('');
    for(const section of card.querySelectorAll('.fare')){
      const cls=section.querySelector('span').textContent,count=t.counts?.[cls];
      if(count!==undefined){section.classList.add('single-seat-class');section.insertAdjacentHTML('beforeend',`<span class="online-seats">${count}</span>`);if(!count)section.querySelector('button').remove();}
    }
    function options(){control.replaceChildren(...names.map((name,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=`${name} - ${maps[name].filter(x=>x==='available').length} Seat(s)`;if(name===s.current)o.setAttribute('selected','');return o;}));}
    function summary(){q('tbody').innerHTML=[...selected].filter(x=>x.startsWith(s.current+'-')).map(id=>`<tr><td>${s.className}</td><td>${id}</td><td>790</td></tr>`).join('');q('.continue').disabled=!selected.size;options();}
    s.render=()=>{
      q('.grid').innerHTML=maps[s.current].map((state,i)=>{const id=`${s.current}-${i+1}`,x=[0,45,90,195,240][i%5],y=Math.floor(i/5)*45;return `<button class="seat ${selected.has(id)?'selected':state}" data-seat="${id}" data-x="${x}" data-y="${y}" data-w="35" data-h="35" data-bg="${palette[selected.has(id)?'selected':state]||'#777'}">${id}</button>`;}).join('');
      for(const b of q('.grid').querySelectorAll('button'))b.onclick=()=>{calls.push(`seat:${t.id}:${b.dataset.seat}`);if(config.conflict===b.dataset.seat){b.className='seat booked';b.dataset.bg=palette.booked;return;}selected.add(b.dataset.seat);b.className='seat selected';b.dataset.bg=palette.selected;summary();config.afterSeat?.({s,document,calls,id:b.dataset.seat});};
      summary();
    };
    s.select=value=>{s.current=names[Number(value)];calls.push(`coach:${t.id}:${s.current}`);s.render();config.afterCoach?.({s,document,calls});};
    q('h2').onclick=()=>{q('.fares').hidden=false;calls.push('expand:'+t.id);};
    for(const b of card.querySelectorAll('.book-now-btn'))b.onclick=()=>{s.className=b.parentElement.querySelector('span').textContent;for(const c of card.querySelectorAll('.fare'))c.classList.toggle('active',c===b.parentElement);q('.map').hidden=false;s.render();calls.push(`book:${t.id}:${s.className}`);config.afterBook?.({s,document,calls});};
    q('.close').onclick=()=>{q('.map').hidden=true;calls.push('close:'+t.id);};
    q('.continue').onclick=()=>{calls.push('continue:'+t.id);location.pathname='/booking/train/trip-info';};
    s.render();
  }
  const adapter=A.create({document,location,rect,style,visible});
  const driver={check:()=>{if(stopped)throw new Error('Stopped.');},now:()=>time,sleep:async ms=>{time+=ms;},progress:()=>{},click:async(e,guard,before)=>{guard?.();before?.();e.click();},select:async(e,v)=>states.get(e.closest('article').id.replace('train','')).select(v)};
  const plan={trip,trainId:'',timeSlot:'00-06',className:'SNIGDHA',count:2,minCount:2,mode:'family',coach:'auto',closeRows:true,includeExtra:false,advance:true};
  return {document,window,location,adapter,driver,plan,calls,selected,states,rect,style,visible,select:(value,id='771')=>states.get(id).select(value),stop:()=>{stopped=true;}};
}
module.exports={slotFixture};
