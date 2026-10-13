'use strict';
// This shim runs only when this fictional HTML is opened as a local file.
const fakeURL=new URL('https://eticket.railway.gov.bd/booking/train/search?fromcity=Dhaka&tocity=Santahar&doj=23-Sep-2026&class=SNIGDHA');
fakeURL.assign=()=>{throw new Error('Practice-এ বর্তমান journey রেখে Run now ব্যবহার করুন।');};
fakeURL.reload=()=>window.location.reload();
window.RRPractice={location:fakeURL};
const memory={},listeners=[];
const storage={get:async k=>structuredClone({[k]:memory[k]}),set:async v=>Object.assign(memory,structuredClone(v)),remove:async k=>{delete memory[k];}};
window.chrome={storage:{local:storage,session:storage},runtime:{id:'rar-practice',onMessage:{addListener:fn=>listeners.push(fn)},
 sendMessage:m=>new Promise(resolve=>{let handled=false;for(const f of listeners){if(f(m,{url:fakeURL.href,tab:{id:1},documentId:'practice'},resolve)===true)handled=true;}if(!handled)resolve({ok:false});})},
 action:{onClicked:{addListener(){}}},tabs:{onRemoved:{addListener(){}},sendMessage:async()=>{}}};
const $=s=>document.querySelector(s),chosen=new Set();
function render(){
  const coach=$('#select-bogie').value;chosen.clear();$('#summary').replaceChildren();$('#continue').disabled=true;$('#grid').replaceChildren();
  for(let i=0;i<15;i++){
    if(i%5===3){const aisle=document.createElement('span');$('#grid').append(aisle);}
    const b=document.createElement('button'),label=`${coach}-${i+1}`;b.textContent=label;
    b.className=[2,7,12].includes(i)?'booked':i===8?'in_progress':'available';
    b.onclick=()=>{if(!b.classList.contains('available')||chosen.size>=4)return;chosen.add(label);b.className='selected';const row=document.createElement('tr');for(const value of ['SNIGDHA',label,'৳790.00']){const td=document.createElement('td');td.textContent=value;row.append(td);}$('#summary').append(row);$('#continue').disabled=false;};
    $('#grid').append(b);
  }
}
$('.book-now-btn').onclick=()=>{$('#map').hidden=false;$('.fare').classList.add('active');render();};
$('#select-bogie').onchange=render;
$('#close').onclick=()=>{$('#map').hidden=true;$('.fare').classList.remove('active');};
$('#continue').onclick=()=>{fakeURL.pathname='/booking/train/trip-info';$('#handoff').textContent=`Practice complete: ${[...chosen].join(', ')} selected. বাস্তব সাইটে এখন OTP / passenger information / payment নিজে করবেন।`;};
