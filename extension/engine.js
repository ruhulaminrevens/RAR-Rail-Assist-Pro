(function(root){
  'use strict';
  const C=root.RRCore||(typeof require==='function'?require('./core.js'):null);
  const A=root.RRAdapter||(typeof require==='function'?require('./site-adapter.js'):null);
  const TM=root.RRTiming||(typeof require==='function'?(()=>{try{return require('./timing.js');}catch{return null;}})():null);

  /* Error codes let the panel decide whether an Auto Retry is safe. Only failures that happen before any seat
     click, with nothing selected on the site, are ever retried; the panel re-checks the page before retrying. */
  const RETRYABLE=new Set(['no_group','not_ready','seat_gone']);
  const fail=(code,message)=>Object.assign(new Error(message),{code});

  // Coach-map stability. A map counts as settled when its fingerprint (ids, states, geometry) stays unchanged
  // for the given time; DOM changes wake the re-check early, a 100 ms fallback covers silent updates.
  const SWITCH_STABLE_MS=80;    // after changing coach (was a fixed 150 ms sleep + one re-read)
  const SETTLE_STABLE_MS=240;   // a suspicious map (unknown states or fewer seats than advertised); was 2 x 160 ms
  const SETTLE_MAX_MS=1600;
  const SWITCH_MAX_MS=1500;
  // The result list renders in one go. Once other trains are listed and the requested one is not, waiting longer
  // cannot help; a fresh search can (Auto Retry). Short grace only for a list that is still being added.
  const TRAIN_GRACE_MS=1500;

  function create(adapter,driver){
    const attempt=fn=>{try{return fn();}catch{return null;}};
    const T=driver.timing||(TM?TM.noop():{mark(){},leaf(){},beginWait(){return{};},pollEval(){},
      observerEval(){},wake(){},readyPolled(){},readyObserved(){},endWait(){}});
    const hr=typeof driver.hrnow==='function'?driver.hrnow:driver.now;
    const timed=(kind,fn)=>{const s=hr();try{return fn();}finally{T.leaf(kind,hr()-s);}};
    // Wait for a DOM change (optionally inside `root`) or `ms`; resolves 'mutation' or 'timeout'.
    const change=async(ms,root)=>{
      if(driver.waitChange){const r=await driver.waitChange(ms,root);return r==='mutation'?'mutation':'timeout';}
      await driver.sleep(ms);return 'timeout';
    };
    async function run(plan){
      const {requested,minimum}=C.seatRange(plan.count,plan.minCount??plan.count,plan.mode);if(!/^\d{3,5}$/.test(String(plan.trainId)))throw new Error('Choose the intended train first.');
      T.mark('run_started',{count:requested,minCount:minimum,mode:plan.mode,coach:plan.coach,advance:!!plan.advance,attempt:plan.retry?.attempt||1});
      let clicked=false;
      try{
        return await body();
      }catch(e){
        if(clicked)e.afterClick=true;
        e.retryable=!e.afterClick&&RETRYABLE.has(e.code);
        throw e;
      }
      async function body(){
      const assert=()=>{driver.check();const b=adapter.blocker();if(b)throw fail('blocker',b.message);
        const current=adapter.journey()?.trip;if(!A.sameTrip(current,plan.trip))throw fail('journey','Journey changed. No further seats will be clicked.');};
      const wait=async(fn,label,ms=25000)=>{
        const w=T.beginWait(label);
        const end=driver.now()+ms;let last='';
        try{
          while(driver.now()<end){
            assert();
            const s=hr();let v=null;
            try{v=fn();}catch(e){if(e.code)throw e;last=e.message;} // coded errors are decisions, not 'not ready yet'
            T.pollEval(w,hr()-s);
            if(v){T.readyPolled(w);T.endWait(w,'resolved');return v;}
            T.wake(w,await change(100));
          }
          T.endWait(w,'timeout');
          throw fail('not_ready',`${label} did not become ready. ${last}`);
        }catch(e){
          if(!w.outcome)T.endWait(w,/^Stopped\.$/.test(e.message)?'aborted':'error');
          throw e;
        }
      };
      const ready=e=>e&&!e.disabled&&e.getAttribute('aria-disabled')!=='true'&&adapter.visible(e);
      assert();if(adapter.selectedAnywhere().length)throw new Error('সিট আগে থেকেই selected আছে। সেগুলো নিয়ে Continue করুন, অথবা নিজে deselect করে নতুন Run দিন।');
      driver.progress('আপনার নির্দিষ্ট ট্রেন ও class খুঁজছি…','train_search');
      let listedSince=null;
      const t=await wait(()=>{
        const found=attempt(()=>adapter.train(plan.trainId));if(found)return found;
        const listed=attempt(()=>adapter.trains().length)||0;
        if(!listed){listedSince=null;return null;}
        listedSince??=driver.now();
        if(driver.now()-listedSince>=TRAIN_GRACE_MS)throw fail('not_ready',`ট্রেন ${plan.trainId} এই search-এর তালিকায় নেই (${listed}টি ট্রেন দেখা যাচ্ছে)। কোনো সিট click করা হয়নি।`);
        return null;
      },'Train');
      T.mark('train_found',{trainId:plan.trainId,expanded:t.expanded});
      /* Decide from the train card before opening anything. The site shows Book Now only when online seats exist,
         and its count is a fresh server value from this search, so a class that cannot hold the minimum group is
         answered at once (and Auto Retry searches again) instead of waiting for a button that never comes. */
      const assess=c=>{
        if(c.state==='missing')throw fail('no_class',`${t.name}-এ ${plan.className} class নেই। এই ট্রেনে আছে: ${c.classes.join(', ')}।`);
        const shown=c.online??c.total;
        if(c.state==='no_button'&&(c.noSeat||shown!==null))throw fail('no_group',`${t.name}-এর ${plan.className}-এ এখন online টিকিট নেই${shown!==null?` (দেখাচ্ছে ${shown})`:''}। কোনো সিট click করা হয়নি।`);
        if(shown!==null&&shown<minimum)throw fail('no_group',`${t.name}-এর ${plan.className}-এ মাত্র ${shown}টি টিকিট দেখাচ্ছে; একই বগিতে কমপক্ষে ${minimum}টি লাগবে। কোনো সিট click করা হয়নি।`);
        return c;
      };
      if(!t.expanded){await driver.click(t.title);T.mark('action_dispatched_at',{action:'expand_train'});}
      const cls=assess(await wait(()=>{const c=adapter.classInfo(plan.trainId,plan.className);return c.state==='collapsed'?null:c;},t.expanded?'Train classes':'Expanded train',8000));
      T.mark('class_checked',{state:cls.state,online:cls.online,total:cls.total,noSeat:cls.noSeat});
      let current=attempt(()=>adapter.coaches(plan.trainId));
      if(current){
        const active=adapter.activeClass(plan.trainId)||driver.openClass?.(plan.trainId);
        if(active!==plan.className){
          // No selected seats exist. Close an unidentified map through its normal UI.
          await driver.click(adapter.closeButton(plan.trainId));T.mark('action_dispatched_at',{action:'close_map'});
          await wait(()=>!attempt(()=>adapter.coaches(plan.trainId)),'Seat map close',8000);current=null;
        }
      }
      // Book Now can stay disabled while the site finishes its own verification; that is a wait, not a refusal.
      if(!current){const section=await wait(()=>{const c=assess(adapter.classInfo(plan.trainId,plan.className));return c.button&&ready(c.button)?c:null;},'Book Now');await driver.click(section.button);T.mark('action_dispatched_at',{action:'book_now',className:plan.className});}
      let snapshot=await wait(()=>adapter.seats(plan.trainId),'Seat map');
      T.mark('seat_map_ready',{coach:snapshot.coach.name,seats:snapshot.items.length,unknown:snapshot.unknown});
      if(snapshot.items.some(x=>x.state==='selected'))throw new Error('Existing seat selection detected. Continue manually.');
      const all=snapshot.options;
      let choices=plan.coach&&plan.coach!=='auto'?all.filter(o=>o.name===plan.coach):all.filter(o=>plan.includeExtra||!o.extra);
      const excludedExtra=(!plan.coach||plan.coach==='auto')&&!plan.includeExtra?all.filter(o=>o.extra):[];
      // Advertised counts only rank discovery. They may be stale, so they never exclude a coach.
      // Order: coaches advertised to fit the request, the open coach first (no switch), then more advertised seats.
      const fits=o=>o.count===null||o.count>=requested;
      choices.sort((a,b)=>Number(fits(b))-Number(fits(a))||
        Number(b.value===snapshot.coach.value)-Number(a.value===snapshot.coach.value)||
        (b.count??Infinity)-(a.count??Infinity));
      if(!choices.length)throw fail('no_group',excludedExtra.length?`সাধারণ বগি নেই। ${excludedExtra.map(o=>o.name).join(', ')} XTR বগি আছে, কিন্তু Auto-তে XTR বন্ধ। চাইলে “Auto-তে XTR বগিও খুঁজুন” চালু করুন। কোনো সিট click করা হয়নি।`:`No eligible coach: একই বগিতে সর্বনিম্ন ${minimum}টি সিট পাওয়া যাচ্ছে না। কোনো সিট click করা হয়নি।`);
      let group=null,fallback=null,lastError='';
      const seatOpts={maxRows:plan.closeRows===true?2:null}; // user setting: all seats within two neighbouring rows
      const mapStatus=s=>{
        const c=s.counts||{available:s.items.filter(x=>x.state==='available').length,selected:s.items.filter(x=>x.state==='selected').length,blocked:s.items.filter(x=>x.state==='blocked').length,unknown:s.unknown||0};
        if(c.unknown)return `Map-এ ${s.items.length}টি seat পাওয়া গেছে, কিন্তু ${c.unknown}টির state নির্ভরযোগ্যভাবে পড়া যায়নি। কোনো অনুমান করা হয়নি।`;
        return `খোলা map-এ Available ${c.available}টি; Booked / In Progress ${c.blocked}টি।`;
      };
      // Re-read the open map until its fingerprint has been unchanged for `stableMs` (counting from `since`).
      const stabilize=async(label,stableMs,maxMs,since)=>{
        const w=T.beginWait(label);const end=driver.now()+maxMs;let changedAt=since??driver.now();
        try{
          while(driver.now()<end){
            const left=stableMs-(driver.now()-changedAt);
            if(left<=0){T.readyPolled(w);T.endWait(w,'resolved');return changedAt;}
            T.wake(w,await change(Math.min(100,left),snapshot.map?.isConnected?snapshot.map:undefined));
            assert();
            const s=hr();const next=adapter.seats(plan.trainId);T.pollEval(w,hr()-s);
            if(next.coach.value!==snapshot.coach.value)throw fail('not_ready','Coach changed while its map was loading.');
            if(next.fingerprint!==snapshot.fingerprint)changedAt=driver.now();
            snapshot=next;
          }
          T.endWait(w,'timeout');return changedAt; // proceed with the latest fresh read, as before
        }catch(e){if(!w.outcome)T.endWait(w,/^Stopped\.$/.test(e.message)?'aborted':'error');throw e;}
      };
      const settleMap=async(option,stableSince)=>{
        const c=snapshot.counts||{};
        const suspicious=(snapshot.unknown||0)>0||((c.available||0)<minimum&&(option.count===null||option.count>=minimum));
        if(!suspicious)return;
        driver.progress(`Seat map স্থির হওয়ার অপেক্ষা: ${option.name}`,'coach_scan');
        await stabilize('Map settle',SETTLE_STABLE_MS,SETTLE_MAX_MS,stableSince);
      };
      const openCoach=async option=>{
        assert();snapshot=timed('adapter.seats',()=>adapter.seats(plan.trainId));
        if(snapshot.items.some(x=>x.state==='selected'))throw new Error('A seat was selected outside this run. Check the page.');
        let stableSince;
        if(snapshot.coach.value!==option.value){
          const old=snapshot.fingerprint;driver.progress(`বগি দেখছি: ${option.name}`,'coach_scan');await driver.select(snapshot.control,option.value);
          T.mark('action_dispatched_at',{action:'select_coach',coach:option.name});
          snapshot=await wait(()=>{const s=adapter.seats(plan.trainId);return s.coach.value===option.value&&s.fingerprint!==old?s:null;},'New coach map',12000);
          stableSince=await stabilize('Coach map stable',SWITCH_STABLE_MS,SWITCH_MAX_MS);
        }
        if(snapshot.coach.value!==option.value)throw fail('not_ready','Coach changed during discovery.');
        await settleMap(option,stableSince);
      };
      for(const option of choices){
        await openCoach(option);
        try{
          const candidate=timed('core.chooseSeats',()=>C.chooseSeatRange(snapshot.items,requested,minimum,plan.mode,seatOpts));
          if(candidate.targetCount===requested){group=candidate;break;}
          // On an equal fallback keep the currently open/latest coach. If no full group is
          // found, this avoids switching back solely to re-open an equivalent group.
          if(!fallback||candidate.targetCount>=fallback.count)fallback={option,count:candidate.targetCount};
        }catch(e){lastError=`${mapStatus(snapshot)} ${e.message}`;}
      }
      if(!group&&fallback){
        // Remember only coach/count, never reuse seat nodes or old availability across maps.
        await openCoach(fallback.option);
        try{group=timed('core.chooseSeats',()=>C.chooseSeatRange(snapshot.items,fallback.count,fallback.count,plan.mode,seatOpts));}
        catch(e){throw fail('no_group',`${fallback.option.name}-এর আগে দেখা group আর নেই। ${e.message}`);}
      }
      if(!group){
        if(excludedExtra.some(o=>o.count===null||o.count>=minimum))throw fail('no_group',`সাধারণ বগিতে গ্রহণযোগ্য সিট পাওয়া যায়নি। ${excludedExtra.map(o=>`${o.name}${o.count===null?'':` (${o.count})`}`).join(', ')} XTR option Auto search-এর বাইরে আছে।`);
        throw fail('no_group',`একই বগিতে সর্বনিম্ন ${minimum}টি গ্রহণযোগ্য সিট পাওয়া যায়নি। ${lastError||'The requested seat group is not available.'}`);
      }
      const targetCount=group.seats.length;
      if(targetCount<requested)driver.progress(`চেয়েছেন ${requested}টি; আপনার fallback পছন্দ অনুযায়ী পাশাপাশি জোড়াসহ ${targetCount}টি নেওয়া হচ্ছে।`,'fallback_selected');
      T.mark('plan_ready',{coach:snapshot.coach.name,kind:group.kind,requestedCount:requested,minCount:minimum,targetCount,seats:group.seats.map(s=>s.id),adjacentPairs:group.adjacentPairs});
      driver.found?.({coach:snapshot.coach.name,seats:group.seats.map(s=>s.id),targetCount,requestedCount:requested});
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
        if(!candidate||candidate.state!=='available')throw (done.length?new Error(`Seat ${seat.id} is no longer available. No retry was sent.`):fail('seat_gone',`Seat ${seat.id} is no longer available. No retry was sent.`));
        driver.progress(`সিট নির্বাচন: ${seat.id} · ${done.length+1}/${targetCount}`,'seat_selection');clicked=true;await driver.click(candidate.node);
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
        // The handoff intent is prepared while the site enables Continue; it still completes before the click,
        // and the await below remains a cancellation/layout-change boundary.
        const prepared=driver.prepareContinue?driver.prepareContinue({seats:done.slice(),coach,targetCount,requestedCount:requested}):null;
        try{await wait(()=>{const e=adapter.continueButton(plan.trainId);return ready(e)?e:null;},'Continue Purchase',8000);}
        catch(e){if(prepared)await prepared.catch(()=>{});throw e;}
        if(prepared)await prepared;
        verifyFinal();
        const button=adapter.continueButton(plan.trainId);
        if(!ready(button))throw new Error('Continue is no longer ready.');
        driver.beforeContinueClick?.(); // this click starts an expected page navigation
        await driver.click(button);
        T.mark('action_dispatched_at',{action:'continue_purchase'});
        if(driver.continueDispatched)await driver.continueDispatched();
        driver.progress('Continue Purchase একবার পাঠানো হয়েছে; checkout page-এর অপেক্ষা।','continue_dispatched');
      }
      T.mark('run_finished',{seats:done.length,continued:!!plan.advance});
      return {seats:done,coach,requestedCount:requested,minCount:minimum,targetCount,reduced:targetCount<requested,group:group.kind,pair:group.pair||[],adjacentPairs:group.adjacentPairs,continued:!!plan.advance,ticketConfirmed:false};
      }
    }
    return {run};
  }
  const api={create,RETRYABLE};root.RREngine=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
