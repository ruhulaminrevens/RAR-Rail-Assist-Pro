(function(root){
  'use strict';
  const C=root.RRCore||(typeof require==='function'?require('./core.js'):null);
  const A=root.RRAdapter||(typeof require==='function'?require('./site-adapter.js'):null);
  const TM=root.RRTiming||(typeof require==='function'?(()=>{try{return require('./timing.js');}catch{return null;}})():null);
  function create(adapter,driver){
    const attempt=fn=>{try{return fn();}catch{return null;}};
    /* Phase 0 instrumentation. The POLL still decides every wait; the observer only records
       what it saw and when. Removing the recorder must not change a single booking action. */
    const T=driver.timing||(TM?TM.noop():{mark(){},leaf(){},beginWait(){return{};},pollEval(){},
      observerEval(){},readyPolled(){},readyObserved(){},endWait(){}});
    const hr=typeof driver.hrnow==='function'?driver.hrnow:driver.now;
    const timed=(kind,fn)=>{const s=hr();try{return fn();}finally{T.leaf(kind,hr()-s);}};
    async function run(plan){
      const {requested,minimum}=C.seatRange(plan.count,plan.minCount??plan.count,plan.mode);if(!/^\d{3,4}$/.test(String(plan.trainId)))throw new Error('Choose the intended train first.');
      T.mark('run_started',{count:requested,minCount:minimum,mode:plan.mode,coach:plan.coach,advance:!!plan.advance});
      const assert=()=>{driver.check();const b=adapter.blocker();if(b)throw new Error(b.message);
        const current=adapter.journey()?.trip;if(!A.sameTrip(current,plan.trip))throw new Error('Journey changed. No further seats will be clicked.');};
      const wait=async(fn,label,ms=25000)=>{
        const w=T.beginWait(label);
        const end=driver.now()+ms;let last='';
        try{
          while(driver.now()<end){
            assert();
            const s=hr();let v=null;
            try{v=fn();}catch(e){last=e.message;}
            T.pollEval(w,hr()-s);
            if(v){T.readyPolled(w);T.endWait(w,'resolved');return v;}
            await (driver.waitChange?driver.waitChange(100):driver.sleep(100));
          }
          T.endWait(w,'timeout');
          throw new Error(`${label} did not become ready. ${last}`);
        }catch(e){
          if(!w.outcome)T.endWait(w,/^Stopped\.$/.test(e.message)?'aborted':'error');
          throw e;
        }
      };
      const ready=e=>e&&!e.disabled&&e.getAttribute('aria-disabled')!=='true'&&adapter.visible(e);
      assert();if(adapter.selectedAnywhere().length)throw new Error('সিট আগে থেকেই selected আছে। সেগুলো নিয়ে Continue করুন, অথবা নিজে deselect করে নতুন Run দিন।');
      driver.progress('আপনার নির্দিষ্ট ট্রেন ও class খুঁজছি…','train_search');
      const t=await wait(()=>adapter.train(plan.trainId),'Train');
      T.mark('train_found',{trainId:plan.trainId});
      if(!t.expanded){await driver.click(t.title);T.mark('action_dispatched_at',{action:'expand_train'});await wait(()=>adapter.classSection(plan.trainId,plan.className),'Expanded train');}
      let current=attempt(()=>adapter.coaches(plan.trainId));
      if(current){
        const active=adapter.activeClass(plan.trainId)||driver.openClass?.(plan.trainId);
        if(active!==plan.className){
          // No selected seats exist. Close an unidentified map through its normal UI.
          await driver.click(adapter.closeButton(plan.trainId));T.mark('action_dispatched_at',{action:'close_map'});
          await wait(()=>!attempt(()=>adapter.coaches(plan.trainId)),'Seat map close',8000);current=null;
        }
      }
      if(!current){const section=await wait(()=>{const s=adapter.classSection(plan.trainId,plan.className);return ready(s.button)?s:null;},'Book Now');await driver.click(section.button);T.mark('action_dispatched_at',{action:'book_now',className:plan.className});}
      let snapshot=await wait(()=>adapter.seats(plan.trainId),'Seat map');
      T.mark('seat_map_ready',{coach:snapshot.coach.name,seats:snapshot.items.length,unknown:snapshot.unknown});
      if(snapshot.items.some(x=>x.state==='selected'))throw new Error('Existing seat selection detected. Continue manually.');
      const all=snapshot.options;
      let choices=plan.coach&&plan.coach!=='auto'?all.filter(o=>o.name===plan.coach):all.filter(o=>plan.includeExtra||!o.extra);
      const excludedExtra=(!plan.coach||plan.coach==='auto')&&!plan.includeExtra?all.filter(o=>o.extra):[];
      // Advertised counts only rank discovery. They may be stale, so they never exclude a coach.
      choices.sort((a,b)=>Number(b.count===null||b.count>=requested)-Number(a.count===null||a.count>=requested)||
        Number(b.value===snapshot.coach.value)-Number(a.value===snapshot.coach.value));
      if(!choices.length)throw new Error(excludedExtra.length?`সাধারণ বগি নেই। ${excludedExtra.map(o=>o.name).join(', ')} XTR বগি আছে, কিন্তু Auto-তে XTR বন্ধ। চাইলে “Auto-তে XTR বগিও খুঁজুন” চালু করুন। কোনো সিট click করা হয়নি।`:`No eligible coach: একই বগিতে সর্বনিম্ন ${minimum}টি সিট পাওয়া যাচ্ছে না। কোনো সিট click করা হয়নি।`);
      let group=null,fallback=null,lastError='';
      const mapStatus=s=>{
        const c=s.counts||{available:s.items.filter(x=>x.state==='available').length,selected:s.items.filter(x=>x.state==='selected').length,blocked:s.items.filter(x=>x.state==='blocked').length,unknown:s.unknown||0};
        if(c.unknown)return `Map-এ ${s.items.length}টি seat পাওয়া গেছে, কিন্তু ${c.unknown}টির state নির্ভরযোগ্যভাবে পড়া যায়নি। কোনো অনুমান করা হয়নি।`;
        return `খোলা map-এ Available ${c.available}টি; Booked / In Progress ${c.blocked}টি।`;
      };
      const settleMap=async option=>{
        const c=snapshot.counts||{};
        const suspicious=(snapshot.unknown||0)>0||((c.available||0)<minimum&&(option.count===null||option.count>=minimum));
        if(!suspicious)return;
        driver.progress(`Seat map স্থির হওয়ার অপেক্ষা: ${option.name}`,'coach_scan');
        let previous=snapshot.fingerprint,stable=0;
        const end=driver.now()+1600;
        while(driver.now()<end&&stable<2){
          await driver.sleep(160);assert();
          const next=timed('adapter.seats',()=>adapter.seats(plan.trainId));
          if(next.coach.value!==option.value)throw new Error('Coach changed while its map was loading.');
          stable=next.fingerprint===previous?stable+1:0;previous=next.fingerprint;snapshot=next;
        }
      };
      const openCoach=async option=>{
        assert();snapshot=timed('adapter.seats',()=>adapter.seats(plan.trainId));
        if(snapshot.items.some(x=>x.state==='selected'))throw new Error('A seat was selected outside this run. Check the page.');
        if(snapshot.coach.value!==option.value){
          const old=snapshot.fingerprint;driver.progress(`বগি দেখছি: ${option.name}`,'coach_scan');await driver.select(snapshot.control,option.value);
          T.mark('action_dispatched_at',{action:'select_coach',coach:option.name});
          snapshot=await wait(()=>{const s=adapter.seats(plan.trainId);return s.coach.value===option.value&&s.fingerprint!==old?s:null;},'New coach map',12000);
          const first=snapshot.fingerprint;await driver.sleep(150);assert();snapshot=timed('adapter.seats',()=>adapter.seats(plan.trainId));
          if(snapshot.fingerprint!==first)snapshot=await wait(()=>adapter.seats(plan.trainId),'Updated coach map',4000);
        }
        if(snapshot.coach.value!==option.value)throw new Error('Coach changed during discovery.');
        await settleMap(option);
      };
      for(const option of choices){
        await openCoach(option);
        try{
          const candidate=timed('core.chooseSeats',()=>C.chooseSeatRange(snapshot.items,requested,minimum,plan.mode));
          if(candidate.targetCount===requested){group=candidate;break;}
          // On an equal fallback keep the currently open/latest coach. If no full group is
          // found, this avoids switching back solely to re-open an equivalent group.
          if(!fallback||candidate.targetCount>=fallback.count)fallback={option,count:candidate.targetCount};
        }catch(e){lastError=`${mapStatus(snapshot)} ${e.message}`;}
      }
      if(!group&&fallback){
        // Remember only coach/count, never reuse seat nodes or old availability across maps.
        await openCoach(fallback.option);
        group=timed('core.chooseSeats',()=>C.chooseSeatRange(snapshot.items,fallback.count,fallback.count,plan.mode));
      }
      if(!group){
        if(excludedExtra.some(o=>o.count===null||o.count>=minimum))throw new Error(`সাধারণ বগিতে গ্রহণযোগ্য সিট পাওয়া যায়নি। ${excludedExtra.map(o=>`${o.name}${o.count===null?'':` (${o.count})`}`).join(', ')} XTR option Auto search-এর বাইরে আছে।`);
        throw new Error(`একই বগিতে সর্বনিম্ন ${minimum}টি গ্রহণযোগ্য সিট পাওয়া যায়নি। ${lastError||'The requested seat group is not available.'}`);
      }
      const targetCount=group.seats.length;
      if(targetCount<requested)driver.progress(`চেয়েছেন ${requested}টি; আপনার fallback পছন্দ অনুযায়ী পাশাপাশি জোড়াসহ ${targetCount}টি নেওয়া হচ্ছে।`,'fallback_selected');
      T.mark('plan_ready',{coach:snapshot.coach.name,kind:group.kind,requestedCount:requested,minCount:minimum,targetCount,seats:group.seats.map(s=>s.id)});
      const coach=snapshot.coach.name,done=[];
      const intended=group.seats.map(s=>s.id);
      const assertFamily=items=>{if(plan.mode==='family'&&!C.familyPairValid(items,group.pair||intended.slice(0,2)))throw new Error('Family pair layout বদলেছে। No further clicks / Continue.');};
      for(const seat of group.seats){
        assert();snapshot=timed('adapter.seats',()=>adapter.seats(plan.trainId));
        if(snapshot.coach.name!==coach)throw new Error('Coach changed during selection.');
        assertFamily(snapshot.items);
        const selected=snapshot.items.filter(s=>s.state==='selected');
        if(selected.length!==done.length||selected.some(s=>!done.includes(s.id)))throw new Error('Seat selection changed outside this run.');
        const candidate=snapshot.items.find(s=>s.id===seat.id);
        if(!candidate||candidate.state!=='available')throw new Error(`Seat ${seat.id} is no longer available. No retry was sent.`);
        driver.progress(`সিট নির্বাচন: ${seat.id} · ${done.length+1}/${targetCount}`,'seat_selection');await driver.click(candidate.node);
        T.mark('action_dispatched_at',{action:'seat_click',seat:seat.id,index:done.length+1,of:targetCount});
        await wait(()=>adapter.seats(plan.trainId).items.find(s=>s.id===seat.id)?.state==='selected',`Seat ${seat.id}`,8000);done.push(seat.id);
      }
      const verifyFinal=()=>{
        assert();const final=timed('adapter.seats',()=>adapter.seats(plan.trainId));
        const selected=final.items.filter(s=>s.state==='selected');
        if(final.coach.name!==coach||selected.length!==targetCount||selected.some(s=>!done.includes(s.id)))
          throw new Error('Selected-seat summary changed. Check the website.');
        assertFamily(final.items);
        return final;
      };
      verifyFinal();
      T.mark('selection_confirmed',{coach,seats:done.slice()});
      driver.progress('সব নির্বাচিত সিট আবার যাচাই হয়েছে।','selection_confirmed');
      if(plan.advance){
        await wait(()=>{const e=adapter.continueButton(plan.trainId);return ready(e)?e:null;},'Continue Purchase',8000);
        if(driver.prepareContinue)await driver.prepareContinue({seats:done.slice(),coach,targetCount,requestedCount:requested});
        // The preparation await is a cancellation/layout-change boundary.
        verifyFinal();
        const button=adapter.continueButton(plan.trainId);
        if(!ready(button))throw new Error('Continue is no longer ready.');
        await driver.click(button);
        T.mark('action_dispatched_at',{action:'continue_purchase'});
        if(driver.continueDispatched)await driver.continueDispatched();
        driver.progress('Continue Purchase একবার পাঠানো হয়েছে; checkout page-এর অপেক্ষা।','continue_dispatched');
      }
      T.mark('run_finished',{seats:done.length,continued:!!plan.advance});
      return {seats:done,coach,requestedCount:requested,minCount:minimum,targetCount,reduced:targetCount<requested,group:group.kind,pair:group.pair||[],continued:!!plan.advance,ticketConfirmed:false};
    }
    return {run};
  }
  const api={create};root.RREngine=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
