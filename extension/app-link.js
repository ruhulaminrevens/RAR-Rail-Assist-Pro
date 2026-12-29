/* Hand-over between the RAR Rail app (rail.freebangla.com) and this panel. The data travels in the part of the link
   after '#', which browsers never send to a server. Pure functions; the same file is used in both extensions.
   Any website could make such a link, so everything is checked here, and a link never starts a Run or Arm, never turns
   on the disclaimer opt-in and never carries personal data. Only a window that the user linked (app-run.js) is started by
   the app, through `command`. */
(function(root){
  'use strict';
  const APP='https://rail.freebangla.com/',MAX_LENGTH=6000,MAX_AGE_MS=24*3600000;
  const SLOTS=['00-06','06-12','12-18','18-24'];
  const TRAIN=/^\d{3,5}$/,CLASS=/^[A-Z_]{2,18}$/,COACH=/^[A-Z][A-Z0-9_-]{0,11}$/,STATION=/^[A-Za-z][A-Za-z0-9_' .()-]{1,39}$/,DATE=/^\d{4}-\d{2}-\d{2}$/;
  const pick=(value,allowed,fallback)=>allowed.includes(value)?value:fallback;
  const coachList=value=>typeof value==='string'?value.toUpperCase().split(/[\s,]+/).filter(c=>COACH.test(c)).slice(0,12).join(', ').slice(0,80):'';

  function part(address,name){
    const at=String(address??'').indexOf('#');if(at<0)return null;
    const raw=String(address).slice(at+1);if(!raw.startsWith(`${name}=`)||raw.length>MAX_LENGTH)return null;
    try{const data=JSON.parse(decodeURIComponent(raw.slice(name.length+1)));return data&&typeof data==='object'&&!Array.isArray(data)&&data.v===1?data:null;}catch{return null;}
  }

  /* Settings from the app, or null when the link has none, is too old, or was already used (lastAt). */
  function settings(address,now,lastAt){
    const d=part(address,'rar');
    if(!d||!Number.isFinite(d.at)||d.at===lastAt||now-d.at>MAX_AGE_MS||d.at-now>600000)return null;
    return clean(d);
  }
  function clean(d){
    const count=Number.isInteger(d.count)&&d.count>=1&&d.count<=4?d.count:2;
    const train=TRAIN.test(String(d.train??''))?String(d.train):'';
    const release=d.release&&DATE.test(d.release.date)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(d.release.time)?{date:d.release.date,time:d.release.time}:null;
    return {
      at:d.at,trainId:train,timeSlot:pick(d.slot,SLOTS,''),count,
      minCount:count>1&&Number.isInteger(d.min)&&d.min>=2&&d.min<=count?d.min:count,
      backups:(Array.isArray(d.backups)?d.backups:[]).filter(b=>Array.isArray(b)&&TRAIN.test(String(b[0]))&&CLASS.test(String(b[1]))).slice(0,2).map(b=>({trainId:String(b[0]),className:b[1]})),
      comfortMode:pick(d.comfort,['strict','balanced','flexible'],'balanced'),
      seatArrangement:pick(d.pair,['prefer_together','together','separate'],'prefer_together'),
      strictRows:d.sameRows===true,flexSeats:d.flex===true,scanCoaches:d.scan===true,includeExtra:d.xtr===true,
      coach:COACH.test(String(d.coach??''))?d.coach:'auto',coachFirst:coachList(d.first),coachSkip:coachList(d.skip),
      autoRetry:d.retry!==false,retryEvery:pick(d.every,[2,3,5,10],3),retryLimit:pick(d.limit,[10,30,60,0],30),
      sound:d.sound!==false,release,
      // A family that searches with several IDs at once: this ID's place (0-3) among them, and the "nobody alone" rule
      pairSplit:d.pairs===true,lane:Array.isArray(d.lane)&&[2,3,4].includes(d.lane[1])&&Number.isInteger(d.lane[0])&&d.lane[0]>=0&&d.lane[0]<d.lane[1]?{index:d.lane[0],of:d.lane[1]}:null
    };
  }
  /* A Run sent by the app to a linked window: the same checked settings plus the journey, which no page has opened yet. */
  const sigOf=(trainId,trip)=>[trainId,trip?.from,trip?.to,trip?.date,trip?.className].join('|');
  function command(c,now){
    const trip=journey(c?.trip),className=String(c?.trip?.className||'');
    if(!trip||!CLASS.test(className)||typeof c.id!=='string'||!c.settings||typeof c.settings!=='object')return null;
    const s=clean({...c.settings,at:now});if(!s.trainId)return null;
    const p=Array.isArray(c.place)&&[1,2,3,4].includes(c.place[1])&&Number.isInteger(c.place[0])&&c.place[0]>=0&&c.place[0]<c.place[1]?c.place:[0,1];
    const full={...trip,className};
    return {id:c.id,releaseAt:Number.isFinite(c.releaseAt)?c.releaseAt:null,place:{index:p[0],of:p[1]},settings:s,trip:full,sig:sigOf(s.trainId,full)};
  }
  // The saved preferences with the app's choices on top. The journey is read again from the page the link opened.
  const base=(s,saved)=>({...saved,appLinkAt:s.at,trip:null,sourceTrip:null,trainId:s.trainId,timeSlot:s.timeSlot||saved.timeSlot,count:s.count,backups:s.backups,
    coach:s.coach,coachFirst:s.coachFirst,coachSkip:s.coachSkip,includeExtra:s.includeExtra,autoRetry:s.autoRetry,retryEvery:s.retryEvery,sound:s.sound});
  const forPro=(s,saved)=>({...base(s,saved),minCount:s.minCount,minRule:'full-v061',strictRows:s.strictRows,flexSeats:s.flexSeats,retryLimit:s.retryLimit,pairSplit:s.pairSplit,lane:s.lane});
  // Assist has no unlimited retry and always wants every seat, so the nearest safe choice is used.
  const forAssist=(s,saved)=>({...base(s,saved),comfortMode:s.comfortMode,seatArrangement:s.comfortMode==='strict'?'together':s.seatArrangement,
    closeRows:s.strictRows||saved.closeRows!==false,scanCoaches:s.scanCoaches,slotAutoRetry:s.autoRetry,retryLimit:s.retryLimit||60});

  const link=(name,data)=>`${APP}#${name}=${encodeURIComponent(JSON.stringify(data))}`;
  const journey=trip=>trip&&STATION.test(String(trip.from))&&STATION.test(String(trip.to))&&DATE.test(String(trip.date))?{from:trip.from,to:trip.to,date:trip.date}:null;
  /* The held seats at checkout: train, coach, seat labels and journey only. Null when something needed is unknown. */
  const seatsOf=(a,e)=>[...new Set((a.seats?.length?a.seats:e.seats||[]).map(String))].filter(s=>/^[A-Z][A-Z0-9_]*-\d{1,3}$/.test(s)).slice(0,4);
  const coachOf=(coach,seats)=>COACH.test(coach)?coach:seats[0].split('-')[0];
  const known=({actual,expected,mismatch})=>[actual||{},mismatch?{}:expected||{}]; // when the site shows something else than the Run chose, only the site counts
  // Coach and seat labels alone, for the status of a linked window.
  function held(checkout){const [a,e]=known(checkout),seats=seatsOf(a,e);return seats.length?{coach:coachOf(String(a.coach||e.coach||''),seats),seats}:null;}
  function resultLink(checkout,now){
    const [a,e]=known(checkout);
    const trip=journey(a.trip)||journey(e.trip),trainId=String(a.trainId||e.trainId||''),coach=String(a.coach||e.coach||''),className=String(a.className||e.className||'');
    const seats=seatsOf(a,e);
    if(!trip||!TRAIN.test(trainId)||!CLASS.test(className)||!seats.length)return null;
    return link('result',{v:1,at:now,train:trainId,cls:className,coach:coachOf(coach,seats),seats,...trip});
  }
  /* Seat counts that the search page shows: rows of [train, class, online seats]. */
  function countsLink(trip,rows,now){
    const j=journey(trip),list=rows.filter(r=>TRAIN.test(String(r[0]))&&CLASS.test(String(r[1]))&&Number.isInteger(r[2])&&r[2]>=0&&r[2]<=2000).slice(0,60);
    return j&&list.length?link('seats',{v:1,at:now,...j,rows:list.map(r=>[String(r[0]),r[1],r[2]])}):null;
  }
  const api={settings,command,sigOf,held,forPro,forAssist,resultLink,countsLink};
  root.RRAppLink=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
