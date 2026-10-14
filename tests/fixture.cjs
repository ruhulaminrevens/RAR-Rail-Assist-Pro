// Synthetic public booking DOM modeled on the supplied screenshots. Not live HTML.
const {parseHTML}=require('linkedom');
const A=require('../extension/site-adapter.js');
const URL_DEFAULT='https://eticket.railway.gov.bd/booking/train/search?fromcity=Dhaka&tocity=Santahar&doj=23-Sep-2026&class=SNIGDHA';
function fixture(config={}){
  const {document,window}=parseHTML('<!doctype html><html><body><main></main></body></html>');
  const location=new URL(config.url||URL_DEFAULT),calls=[],selected=new Set();let time=0,stopped=false;
  const maps=config.maps||{GA:['available','available','booked','available','available','available','available','booked'],HA:['available','available','available','available','available']};
  let current=Object.keys(maps)[0];
  const rect=e=>({x:Number(e.dataset.x||0),y:Number(e.dataset.y||0),width:Number(e.dataset.w||60),height:Number(e.dataset.h||35)});
  const style=e=>({backgroundColor:e.dataset.bg||'rgba(0, 0, 0, 0)',visibility:'visible'});
  const visible=e=>!!e?.isConnected&&!e.closest('[hidden]');
  document.querySelector('main').innerHTML=`<article id="train771"><header><h2>RANGPUR EXPRESS (771)</h2></header><div id="fares" ${config.collapsed?'hidden':''}><section class="fare"><span class="seat-class-name">SNIGDHA</span><span>৳790</span><button class="book-now-btn">BOOK NOW</button></section><section class="fare"><span class="seat-class-name">S_CHAIR</span><button class="book-now-btn">BOOK NOW</button></section></div><div id="seatMap" ${config.open===false?'hidden':''}>
  <select id="select-bogie"></select><div id="legend"></div><div id="grid" data-x="0" data-y="0"></div>
  <table id="summary"><thead><tr><th>Class</th><th>Seats</th><th>Fare</th></tr></thead><tbody></tbody></table>
  <button id="continue" disabled>CONTINUE PURCHASE</button><button id="close">Close</button></div></article>
  <article><header><h2>EKOTA EXPRESS (705)</h2></header><section><span class="seat-class-name">SNIGDHA</span><button class="book-now-btn">BOOK NOW</button></section></article>`;
  const $=s=>document.querySelector(s);
  // Optional class boxes shaped like the official site's (div.single-seat-class): availability counts, and no
  // Book Now button when no online ticket exists (the site renders the button only for online seats > 0).
  for(const [name,box] of Object.entries(config.classBoxes||{})){
    const section=[...document.querySelectorAll('#train771 .fare')].find(s=>s.querySelector('.seat-class-name').textContent===name);
    const none=box.noButton||box.total===0||box.online===0;
    section.classList.add('single-seat-class',none?'no-seat-available-wrap':'seat-available-wrap');
    section.insertAdjacentHTML('beforeend',`<div class="seat-availability-box"><span class="available-text">Available Tickets (Counter + Online)</span>${box.total!==undefined?`<span class="all-seats">${box.total}</span>`:''}${box.online!==undefined?`<span class="online-seats">${box.online}</span>`:''}</div>`);
    if(none)section.querySelector('.book-now-btn').remove();else if(box.disabled)section.querySelector('.book-now-btn').disabled=true;
  }
  if(config.open!==false)$('#fares .fare').classList.add('active');
  const palette={available:'rgb(255, 255, 255)',selected:'rgb(31, 40, 74)',booked:'rgb(252, 192, 12)',in_progress:'rgb(9, 142, 75)'};
  $('#legend').innerHTML=Object.entries(palette).map(([state,bg])=>`<span><i data-w="14" data-h="14" data-bg="${bg}"></i> ${state==='in_progress'?'In Progress':state[0].toUpperCase()+state.slice(1)}</span>`).join('');
  function options(){const control=$('#select-bogie');control.replaceChildren(...Object.keys(maps).map((name,index)=>{const o=document.createElement('option');o.value=String(index);const actual=maps[name].filter(s=>s==='available').length-selected.size,count=config.advertisedCounts?.[name]??actual;o.textContent=`${name} - ${count} Seat(s)`;if(name===current)o.setAttribute('selected','');return o;}));}
  function summary(){
    $('#summary tbody').innerHTML=[...selected].map(id=>`<tr><td>SNIGDHA</td><td><span>${id}</span></td><td>790</td></tr>`).join('');
    $('#continue').disabled=!selected.size;options();
  }
  function render(){
    const prefix=config.prefixes?.[current]||current;
    $('#grid').innerHTML=maps[current].map((s,i)=>{
      const id=`${prefix}-${i+1}`,state=selected.has(id)?'selected':s,x=[0,45,90,195,240][i%5],y=Math.floor(i/5)*45;
      return `<button data-seat="${id}" data-x="${x}" data-y="${y}" data-w="35" data-h="35" data-bg="${palette[state]||'#777'}" class="seat ${config.opaque?'opaque':state}${config.official?` seat-${state==='in_progress'?'in-progress':state}`:''}" ${s==='disabled'?'disabled':''}><span data-x="${x+4}" data-y="${y+4}" data-w="25" data-h="25">${id}</span></button>`;
    }).join('');
    for(const e of document.querySelectorAll('[data-seat]'))e.addEventListener('click',()=>{
      const id=e.dataset.seat;calls.push(`seat:${id}`);
      if(config.conflict===id){e.className='seat booked';e.dataset.bg=palette.booked;return;}
      // The official site marks the seat 'request_pending' while its reserve request is in flight (v0.9.0 tests).
      if(config.pending?.includes(id)){e.classList.add('request_pending');return;}
      selected.add(id);e.className=config.opaque?'seat opaque':'seat selected';e.dataset.bg=palette.selected;
      if(config.selectedDisabled)e.disabled=true;
      summary();if(config.afterSeat)config.afterSeat({document,location,selected,calls,id});
    });
    summary();
  }
  render();
  $('h2').addEventListener('click',()=>{calls.push('expand:771');$('#fares').removeAttribute('hidden');});
  for(const e of document.querySelectorAll('#train771 .book-now-btn'))e.addEventListener('click',()=>{
    calls.push('book:'+e.parentElement.querySelector('span').textContent);
    for(const section of document.querySelectorAll('.fare'))section.classList.toggle('active',section===e.parentElement);
    $('#seatMap').removeAttribute('hidden');
  });
  $('#close').addEventListener('click',()=>{calls.push('close');$('#seatMap').setAttribute('hidden','');});
  $('#continue').addEventListener('click',()=>{calls.push('continue');location.pathname='/booking/train/trip-info';});
  function select(value){
    current=Object.keys(maps)[Number(value)];options();calls.push('coach:'+current);
    if(config.extraDialog&&/^XTR/.test(current)){document.body.insertAdjacentHTML('beforeend','<div role="dialog">Additional 30% Service Charge. Are you sure?<button>OKAY</button></div>');return;}
    if(!config.staleCoach)render();
  }
  const adapter=A.create({document,location,visible,rect,style});
  const driver={check:()=>{if(stopped)throw new Error('Stopped.');},now:()=>time,sleep:async ms=>{time+=ms;},progress:()=>{},click:async(e,guard,before)=>{guard?.();before?.();e.click();},select:async(e,value)=>select(value)};
  const plan={trip:adapter.journey()?.trip,trainId:'771',className:'SNIGDHA',count:2,mode:'prefer_adjacent',coach:'auto',advance:true};
  return {document,window,location,adapter,driver,plan,calls,selected,rect,style,visible,render,select,stop:()=>{stopped=true;}};
}
module.exports={fixture,URL_DEFAULT};

