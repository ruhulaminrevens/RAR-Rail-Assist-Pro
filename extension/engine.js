(function(root){
  'use strict';
  const C=root.RRCore||(typeof require==='function'?require('./core.js'):null);
  const A=root.RRAdapter||(typeof require==='function'?require('./site-adapter.js'):null);
  const TM=root.RRTiming||(typeof require==='function'?(()=>{try{return require('./timing.js');}catch{return null;}})():null);

  /* Error codes let the panel decide whether an Auto Retry is safe. Only failures that happen before any seat click
     is dispatched, with nothing selected on the site, are ever retried; the panel re-checks the page before retrying.
     A seat click that was sent but never confirmed ('ack_unknown') is never retried: an empty or unreadable page is
     not proof that the request failed, and the site may still give the seat later. */
  const RETRYABLE=new Set(['no_group','not_ready','seat_gone','redraw']);
  // The site confirms a seat click with a server round trip (about 0.2 s on a normal day). On a crowded release it
  // can take many seconds; a slow confirmation must not be mistaken for a refusal.
  const SEAT_ACK_MS=20000;
  // A control the site redraws between finding it and clicking it is found again this many times (no seat clicked yet).
  const REDRAW_TRIES=4;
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

  // Primary train · class first, then up to two backups (same search page). Duplicates and malformed entries are dropped.
  const TARGET_LIMIT=3;
  function planTargets(plan){
    const out=[];
    for(const t of [{trainId:plan.trainId,className:plan.className},...(Array.isArray(plan.backups)?plan.backups:[])]){
      const trainId=String(t?.trainId??''),className=String(t?.className??'').toUpperCase();
      if(!/^\d{3,5}$/.test(trainId)||!/^[A-Z_]{2,18}$/.test(className))continue;
      if(out.some(o=>o.trainId===trainId&&o.className===className))continue;
      out.push({trainId,className});if(out.length===TARGET_LIMIT)break;
    }
    return out;
  }
  // "GHA, uma ,KA" -> ['GHA','UMA','KA'] (coach names as shown in the site's coach dropdown)
  const coachList=v=>String(v??'').split(/[,;\s]+/).map(x=>x.trim().toUpperCase()).filter(x=>/^[A-Z0-9_-]{1,8}$/.test(x)).slice(0,12);
  // Compare only accepted groups: full count first, then the same adjacency/row/compactness policy as core.
  // Descriptors contain no DOM nodes or old availability; the winner is reopened and read again before selection.
  const groupScore=(group,items)=>{
    const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)]||1;
    const g=group.seats,h=median(items.map(s=>s.h)),w=median(items.map(s=>s.w));
    const span=(Math.max(...g.map(s=>s.y))-Math.min(...g.map(s=>s.y)))/h*2+(Math.max(...g.map(s=>s.x))-Math.min(...g.map(s=>s.x)))/w;
    return [-g.length,-(group.adjacentPairs||0),group.preference?.deprioritizedSeats||0,span];
  };
  const compareScore=(a,b)=>{for(let i=0;i<a.length;i++){const d=a[i]-b[i];if(Math.abs(d)>1e-9)return d;}return 0;};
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
      const {requested,minimum}=C.seatRange(plan.count,plan.minCount??plan.count,plan.mode),slotMode=!plan.trainId;
      if(slotMode?(!A.timeSlot(plan.timeSlot)||plan.className!==plan.trip?.className):!/^\d{3,5}$/.test(String(plan.trainId)))throw new Error('Choose the intended train or departure time slot first.');
      T.mark('run_started',{count:requested,minCount:minimum,mode:plan.mode,coach:plan.coach,advance:!!plan.advance,attempt:plan.retry?.attempt||1});
      let clicked=false,continued=false;
      try{
        return await body();
      }catch(e){
        if(clicked)e.afterClick=true;
        e.retryable=!e.afterClick&&RETRYABLE.has(e.code);
        // The decision that ended this attempt, saved with its timing before any reload (bounded, no page content).
        T.mark('run_error',{code:e.code||null,retryable:!!e.retryable,seat_dispatched:clicked,continue_dispatched:continued,message:String(e.message||'').slice(0,600)});
        throw e;
      }
      async function body(){
      const assert=()=>{driver.check();
        if(!clicked&&plan.retry?.limit&&driver.now()-plan.retry.startedAt>=plan.retry.limit)throw fail('retry_expired','Auto Retry-এর সময়সীমা শেষ। কোনো নতুন সিট click করা হয়নি।');
        const b=adapter.blocker();if(b)throw fail('blocker',b.message);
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
          throw fail('not_ready',`${label} did not become ready (সাইট ${Math.round(ms/1000)} সেকেন্ডেও দেয়নি)। ${last}`.trim());
        }catch(e){
          if(!w.outcome)T.endWait(w,/^Stopped\.$/.test(e.message)?'aborted':'error');
          throw e;
        }
      };
      const ready=e=>e&&!e.disabled&&e.getAttribute('aria-disabled')!=='true'&&adapter.visible(e);
      assert();if(adapter.selectedAnywhere().length)throw new Error('সিট আগে থেকেই selected আছে। সেগুলো নিয়ে Continue করুন, অথবা নিজে deselect করে নতুন Run দিন।');
      let targets;
      if(slotMode){
        const listed=await wait(()=>adapter.trains().length?adapter.slotTrains(plan.timeSlot,plan.trip):null,'Train timetable',8000);
        targets=listed.eligible;
        T.mark('slot_targets',{slot:plan.timeSlot,targets,unknown:listed.unknown});
        if(!targets.length)throw fail('no_group',`${A.timeSlot(plan.timeSlot).label}-এ ${plan.trip.from} থেকে নির্ভরযোগ্য departure/date-সহ কোনো ট্রেন পাওয়া যায়নি।${listed.unknown.length?` ${listed.unknown.length}টি ট্রেনের সময় নিশ্চিত নয়; সেগুলো বাদ দেওয়া হয়েছে।`:''} কোনো সিট click করা হয়নি।`);
      }else targets=planTargets(plan);
      if(!targets.length)throw new Error('Choose the intended train and class first.');
      const seatOpts={maxRows:plan.closeRows===true?2:null}; // user setting: all seats within two neighbouring rows
      const prefer=coachList(plan.coachFirst),skip=coachList(plan.coachSkip);
      const ordinal=i=>['১ম','২য়','৩য়'][i]||`${i+1}`;
      const clean=m=>String(m||'').replace(/\s*কোনো সিট click করা হয়নি।\s*$/,'').trim();

      /* Look for an acceptable group for ONE train · class, without clicking any seat. Only harmless controls are used
         (expand the card, Book Now, coach dropdown, Close). Returns the open map with its group, or throws a coded
         error. Every seat of a group is in one coach. */
      async function discover(target,index){
        const {trainId,className}=target;
        T.mark(target.coachName?'target_rechecked':'target_started',{index,trainId,className});
        driver.progress(slotMode?`${A.timeSlot(plan.timeSlot).label} · ট্রেন ${trainId} · ${className} যাচাই করছি…`:index?`${ordinal(index)} পছন্দ দেখছি: ট্রেন ${trainId} · ${className}`:'আপনার নির্দিষ্ট ট্রেন ও class খুঁজছি…','train_search');
        let listedSince=null;
        const t=await wait(()=>{
          const found=attempt(()=>adapter.train(trainId));if(found)return found;
          const listed=attempt(()=>adapter.trains().length)||0;
          if(!listed){listedSince=null;return null;}
          listedSince??=driver.now();
          if(driver.now()-listedSince>=TRAIN_GRACE_MS)throw fail('not_ready',`ট্রেন ${trainId} এই search-এর তালিকায় নেই (${listed}টি ট্রেন দেখা যাচ্ছে)। কোনো সিট click করা হয়নি।`);
          return null;
        },'Train');
        const assertSlot=()=>{if(slotMode){const d=adapter.departure(trainId,plan.trip);if(!d.known||!A.inTimeSlot(d.minutes,plan.timeSlot))throw fail('no_group',`ট্রেন ${trainId}-এর departure/date বদলেছে বা নিশ্চিত নয়। আবার fresh Search প্রয়োজন।`);}};
        assertSlot();
        T.mark('train_found',{trainId,expanded:t.expanded});
        /* Decide from the train card before opening anything. The site shows Book Now only when online seats exist,
           and its count is a fresh server value from this search, so a class that cannot hold the minimum group is
           answered at once instead of waiting for a button that never comes. */
        /* The train card decides before anything opens. Whatever it decides is recorded with what it saw (counts,
           Book Now, requested and minimum), so an export explains a rejection without later page reads. */
        const assess=(c,stage='card')=>{
          const reject=(code,reason,message)=>{T.mark('class_rejected',{trainId,className,stage,reason,state:c.state,online:c.online??null,total:c.total??null,noSeat:!!c.noSeat,book_now:!!c.button,book_now_ready:!!(c.button&&ready(c.button)),requested,minimum});return fail(code,message);};
          if(c.state==='missing')throw reject('no_class','class_missing',`${t.name}-এ ${className} class নেই। এই ট্রেনে আছে: ${c.classes.join(', ')}।`);
          const shown=c.online??c.total;
          if(c.state==='no_button'&&(c.noSeat||shown!==null))throw reject('no_group','no_online_ticket',`${t.name}-এর ${className}-এ এখন online টিকিট নেই${shown!==null?` (দেখাচ্ছে ${shown})`:''}। কোনো সিট click করা হয়নি।`);
          if(shown!==null&&shown<minimum)throw reject('no_group','fewer_than_minimum',`${t.name}-এর ${className}-এ মাত্র ${shown}টি টিকিট দেখাচ্ছে; একই বগিতে কমপক্ষে ${minimum}টি লাগবে। কোনো সিট click করা হয়নি।`);
          return c;
        };
        // The card title can be redrawn by the site's live counters too: find it again rather than ending the run.
        if(!t.expanded)for(let tries=1;;tries++){
          const title=tries===1?t.title:await wait(()=>{const x=attempt(()=>adapter.train(trainId));return x&&!x.expanded?x.title:x?.expanded?'open':null;},'Train');
          if(title==='open')break;
          try{await driver.click(title,assert);}
          catch(e){if(e.code!=='redraw')throw e;T.mark('control_redrawn',{action:'expand_train',trainId,tries});
            if(tries>=REDRAW_TRIES)throw fail('not_ready','সাইট ট্রেনের card বারবার নতুন করে আঁকছে, তাই খোলা যায়নি। কোনো সিট click হয়নি; আবার চেষ্টা হবে।');
            await change(100);continue;}
          T.mark('action_dispatched_at',{action:'expand_train',trainId});break;
        }
        let current=attempt(()=>adapter.coaches(trainId));
        const active=()=>adapter.activeClass(trainId)||driver.openClass?.(trainId);
        const matchingMap=()=>!!attempt(()=>adapter.coaches(trainId))&&active()===className;
        const cls=await wait(()=>{const c=adapter.classInfo(trainId,className);return c.state==='collapsed'?null:c;},t.expanded?'Train classes':'Expanded train',8000);
        if(!matchingMap())assess(cls);
        T.mark('class_checked',{trainId,className,state:cls.state,online:cls.online,total:cls.total,noSeat:cls.noSeat});
        if(current){
          if(active()!==className){
            // No selected seats exist. Close an unidentified map through its normal UI.
            await driver.click(adapter.closeButton(trainId),()=>{assert();if(adapter.selectedAnywhere().length)throw new Error('Existing seat selection detected.');});T.mark('action_dispatched_at',{action:'close_map',trainId});
            await wait(()=>!attempt(()=>adapter.coaches(trainId)),'Seat map close',8000);current=null;
          }
        }
        // Book Now can stay disabled while the site finishes its own verification; that is a wait, not a refusal.
        /* The live site redraws its train cards while its live counters update ("users are trying to book"), so the
           Book Now found a moment ago can be replaced before the click. No seat has been clicked: find it again, a few
           times, instead of ending the run; a card that keeps changing is a retryable attempt, never a hard stop. */
        if(!current)for(let tries=1;;tries++){
          const section=await wait(()=>{const c=assess(adapter.classInfo(trainId,className),'book_now_wait');return c.button&&ready(c.button)?c:null;},'Book Now');
          try{await driver.click(section.button,()=>{assert();const c=assess(adapter.classInfo(trainId,className),'book_now_dispatch');if(c.button!==section.button||!ready(c.button))throw fail('redraw','Book Now changed before dispatch.');if(adapter.selectedAnywhere().length)throw new Error('Existing seat selection detected.');});}
          catch(e){if(e.code!=='redraw')throw e;T.mark('control_redrawn',{action:'book_now',trainId,tries});
            if(tries>=REDRAW_TRIES)throw fail('not_ready','সাইট BOOK NOW বারবার নতুন করে আঁকছে, তাই click করা যায়নি। কোনো সিট click হয়নি; আবার চেষ্টা হবে।');
            await change(100);continue;}
          T.mark('action_dispatched_at',{action:'book_now',trainId,className});break;
        }
        let snapshot=await wait(()=>adapter.seats(trainId),'Seat map');
        T.mark('seat_map_ready',{trainId,coach:snapshot.coach.name,seats:snapshot.items.length,unknown:snapshot.unknown});
        if(snapshot.items.some(x=>x.state==='selected'))throw new Error('Existing seat selection detected. Continue manually.');
        const all=snapshot.options;
        let choices=plan.coach&&plan.coach!=='auto'?all.filter(o=>o.name===plan.coach):all.filter(o=>plan.includeExtra||!o.extra);
        const excludedExtra=(!plan.coach||plan.coach==='auto')&&!plan.includeExtra?all.filter(o=>o.extra):[];
        // The user's "skip" list removes coaches; it never applies to an explicitly chosen coach.
        const skipped=(!plan.coach||plan.coach==='auto')?choices.filter(o=>skip.includes(o.name.toUpperCase())):[];
        choices=choices.filter(o=>!skipped.includes(o));
        if(target.coachName)choices=choices.filter(o=>o.name===target.coachName);
        // Order: the user's "check first" coaches in their order, then coaches advertised to fit the request, the open
        // coach (no switch), and more advertised seats. Advertised counts only rank; they may be stale and never exclude.
        const rank=o=>{const i=prefer.indexOf(o.name.toUpperCase());return i<0?prefer.length:i;};
        const fits=o=>o.count===null||o.count>=requested;
        choices.sort((a,b)=>rank(a)-rank(b)||Number(fits(b))-Number(fits(a))||
          Number(b.value===snapshot.coach.value)-Number(a.value===snapshot.coach.value)||
          (b.count??Infinity)-(a.count??Infinity));
        T.mark('coach_order',{trainId,order:choices.map(o=>o.name),skipped:skipped.map(o=>o.name)});
        if(!choices.length)throw fail('no_group',excludedExtra.length&&!skipped.length?`সাধারণ বগি নেই। ${excludedExtra.map(o=>o.name).join(', ')} XTR বগি আছে, কিন্তু Auto-তে XTR বন্ধ। চাইলে “Auto-তে XTR বগিও খুঁজুন” চালু করুন। কোনো সিট click করা হয়নি।`:`দেখার মতো কোনো বগি নেই${skipped.length?` (বাদ দেওয়া: ${skipped.map(o=>o.name).join(', ')})`:''}। কোনো সিট click করা হয়নি।`);
        const scanAll=slotMode&&!target.coachName;
        let group=null,fallback=null,best=null,lastError='';
        const mapStatus=s=>{
          const c=s.counts||{available:s.items.filter(x=>x.state==='available').length,selected:s.items.filter(x=>x.state==='selected').length,blocked:s.items.filter(x=>x.state==='blocked').length,unknown:s.unknown||0};
          if(c.unknown)return `Map-এ ${s.items.length}টি seat পাওয়া গেছে, কিন্তু ${c.unknown}টির state নির্ভরযোগ্যভাবে পড়া যায়নি। কোনো অনুমান করা হয়নি।`;
          return `খোলা map-এ Available ${c.available}টি; Booked / In Progress ${c.blocked}টি।`;
        };
        /* Re-read the open map until its LAYOUT (coach, seat identities, positions and sizes) has been unchanged for
           `stableMs`, counting from `since`. Availability on a busy site changes all the time: it is simply taken from the
           latest read and does not restart the clock. Seats still without a readable state (unknown count changing)
           mean the map is still being drawn and do restart it. A layout that never holds still is a no-click,
           retryable failure; nothing is selected from it. */
        const stabilize=async(label,stableMs,maxMs,since)=>{
          const w=T.beginWait(label);const end=driver.now()+maxMs;let changedAt=since??driver.now(),stateChanges=0,layoutChanges=0;
          try{
            while(driver.now()<end){
              const left=stableMs-(driver.now()-changedAt);
              if(left<=0){T.readyPolled(w);T.endWait(w,'resolved');T.mark('layout_stable',{label,coach:snapshot.coach.name,layout_changes:layoutChanges,availability_changes:stateChanges});return changedAt;}
              T.wake(w,await change(Math.min(100,left),snapshot.map?.isConnected?snapshot.map:undefined));
              assert();
              const s=hr();const next=adapter.seats(trainId);T.pollEval(w,hr()-s);
              if(next.coach.value!==snapshot.coach.value)throw fail('not_ready','Coach changed while its map was loading.');
              if(next.layout!==snapshot.layout||next.unknown!==snapshot.unknown){changedAt=driver.now();layoutChanges++;}
              else if(next.states!==snapshot.states)stateChanges++;
              snapshot=next;
            }
            T.endWait(w,'timeout');T.mark('layout_unstable',{label,coach:snapshot.coach.name,layout_changes:layoutChanges,availability_changes:stateChanges});
            throw fail('not_ready',`${snapshot.coach.name}-এর seat map ${(maxMs/1000).toFixed(1)} সেকেন্ডেও স্থির হয়নি (সিটের জায়গা বা আকার বদলাচ্ছিল)। কোনো সিটে click করা হয়নি।`);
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
          assert();snapshot=timed('adapter.seats',()=>adapter.seats(trainId));
          if(snapshot.items.some(x=>x.state==='selected'))throw new Error('A seat was selected outside this run. Check the page.');
          let stableSince;
          if(snapshot.coach.value!==option.value){
            const oldNodes=new Set(snapshot.items.map(s=>s.node)),oldIds=new Set(snapshot.items.map(s=>s.id));
            driver.progress(`বগি দেখছি: ${option.name}`,'coach_scan');await driver.select(snapshot.control,option.value);
            T.mark('action_dispatched_at',{action:'select_coach',trainId,coach:option.name});
            snapshot=await wait(()=>{const s=adapter.seats(trainId);
              const newIdentity=s.items.every(x=>!oldIds.has(x.id));
              const replaced=s.items.every(x=>!oldNodes.has(x.node));
              return s.coach.value===option.value&&(newIdentity||replaced)?s:null;},'New coach map',12000);
            stableSince=await stabilize('Coach map stable',SWITCH_STABLE_MS,SWITCH_MAX_MS);
          }
          if(snapshot.coach.value!==option.value)throw fail('not_ready','Coach changed during discovery.');
          await settleMap(option,stableSince);
        };
        for(const option of choices){
          await openCoach(option);
          try{
            const candidate=timed('core.chooseSeats',()=>C.chooseSeatRange(snapshot.items,requested,minimum,plan.mode,seatOpts));
            if(scanAll){
              const score=groupScore(candidate,snapshot.items);
              if(!best||compareScore(score,best.score)<0)best={option,score};
              continue;
            }
            if(candidate.targetCount===requested){group=candidate;break;}
            // On an equal fallback keep the currently open/latest coach. If no full group is
            // found, this avoids switching back solely to re-open an equivalent group.
            if(!fallback||candidate.targetCount>=fallback.count)fallback={option,count:candidate.targetCount};
          }catch(e){lastError=`${mapStatus(snapshot)} ${e.message}`;}
        }
        if(scanAll&&best){assertSlot();return {trainId,className,trainName:t.name,coachName:best.option.name,score:best.score,departure:target.departure};}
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
        return {trainId,className,trainName:t.name,group,snapshot};
      }

      // Primary first, then the user's backups, all on this one search page. The first train · class with an
      // acceptable group wins; only when none has one is the attempt over (Auto Retry then searches again).
      let found=null;const misses=[];
      for(const [index,target] of targets.entries()){
        try{const candidate={...await discover(target,index),index};
          if(!slotMode){found=candidate;break;}
          // Targets are in departure order; equal quality retains the earlier departure, then stable train/coach order.
          if(!found||compareScore(candidate.score,found.score)<0)found=candidate;
        }
        catch(e){
          if(!['no_group','not_ready','no_class'].includes(e.code)||(!slotMode&&targets.length===1))throw e;
          misses.push({index,target,code:e.code,message:clean(e.message)});
          T.mark('target_missed',{index,trainId:target.trainId,className:target.className,code:e.code});
        }
      }
      if(!found){
        const text=misses.map(m=>`${slotMode?'':`${ordinal(m.index)} পছন্দ `}(ট্রেন ${m.target.trainId} · ${m.target.className}): ${m.message}`).join('\n');
        throw fail(!slotMode&&misses.every(m=>m.code==='no_class')?'no_class':'no_group',`${slotMode?`${A.timeSlot(plan.timeSlot).label}-এর ${misses.length}টি ট্রেনের কোনোটিতেই`:'কোনো পছন্দেই'} এখন গ্রহণযোগ্য সিট নেই। কোনো সিট click করা হয়নি।\n${text}`);
      }
      if(slotMode){
        const descriptor=found;
        found={...await discover(descriptor,descriptor.index),index:descriptor.index};
        if(compareScore(groupScore(found.group,found.snapshot.items),descriptor.score)>0)throw fail('no_group','সেরা group আবার যাচাই করার সময় বদলেছে। কোনো সিট click করা হয়নি; fresh Search প্রয়োজন।');
      }
      const {trainId,className,group}=found;let snapshot=found.snapshot;
      const targetCount=group.seats.length;
      if(slotMode||found.index)driver.progress(`${slotMode?A.timeSlot(plan.timeSlot).label:ordinal(found.index)+' পছন্দ'}: ${found.trainName} · ${className}`,'coach_scan');
      if(targetCount<requested)driver.progress(`চেয়েছেন ${requested}টি; আপনার fallback পছন্দ অনুযায়ী পাশাপাশি জোড়াসহ ${targetCount}টি নেওয়া হচ্ছে।`,'fallback_selected');
      T.mark('plan_ready',{trainId,className,targetIndex:found.index,coach:snapshot.coach.name,kind:group.kind,requestedCount:requested,minCount:minimum,targetCount,seats:group.seats.map(s=>s.id),adjacentPairs:group.adjacentPairs,preference:group.preference});
      driver.found?.({trainId,className,targetIndex:found.index,coach:snapshot.coach.name,seats:group.seats.map(s=>s.id),targetCount,requestedCount:requested});
      const coach=snapshot.coach.name,done=[];
      const intended=group.seats.map(s=>s.id);
      const assertFamily=items=>{if(plan.mode==='family'&&!C.familyGroupValid(items,intended,group.pair||intended.slice(0,2),seatOpts.maxRows))throw new Error('Family group layout বদলেছে। No further clicks / Continue.');};
      const validateSelection=()=>{
        assert();const s=timed('adapter.seats',()=>adapter.seats(trainId));
        if(slotMode){const d=adapter.departure(trainId,plan.trip);if(!d.known||!A.inTimeSlot(d.minutes,plan.timeSlot))throw fail('no_group','নির্বাচিত ট্রেনের departure/date আর এই slot-এর সাথে মিলছে না।');}
        if(s.coach.name!==coach)throw new Error('Coach changed during selection.');
        const active=adapter.activeClass(trainId)||driver.openClass?.(trainId);
        if(active!==className)throw new Error('Class changed during selection.');
        assertFamily(s.items);const selected=s.items.filter(x=>x.state==='selected');
        if(selected.length!==done.length||selected.some(x=>!done.includes(x.id)))throw new Error('Seat selection changed outside this run.');
        const anywhere=adapter.selectedAnywhere();if(anywhere.some(id=>!done.includes(id)))throw new Error('Seat selection changed outside this run.');
        return s;
      };
      for(const seat of group.seats){
        // A seat button the site redraws before this click is sent (same seat, still available) is read again and
        // clicked fresh; nothing was dispatched for it. A seat that is no longer available still stops as before.
        for(let tries=1,sent=false;;tries++){
          assert();snapshot=timed('adapter.seats',()=>adapter.seats(trainId));
          if(snapshot.coach.name!==coach)throw new Error('Coach changed during selection.');
          assertFamily(snapshot.items);
          const selected=snapshot.items.filter(s=>s.state==='selected');
          if(selected.length!==done.length||selected.some(s=>!done.includes(s.id)))throw new Error('Seat selection changed outside this run.');
          const candidate=snapshot.items.find(s=>s.id===seat.id);
          if(!candidate||candidate.state!=='available')throw (done.length?new Error(`Seat ${seat.id} is no longer available. No retry was sent.`):fail('seat_gone',`Seat ${seat.id} is no longer available. No retry was sent.`));
          driver.progress(`সিট নির্বাচন: ${seat.id} · ${done.length+1}/${targetCount}`,'seat_selection');
          try{
            await driver.click(candidate.node,()=>{const fresh=validateSelection(),current=fresh.items.find(x=>x.id===seat.id);
              if(current&&current.state==='available'&&current.node!==candidate.node)throw fail('redraw',`Seat ${seat.id} was redrawn before dispatch.`);
              if(!current||current.state!=='available')throw fail('seat_gone',`Seat ${seat.id} changed before dispatch. No retry was sent.`);
            },()=>{clicked=true;sent=true;});
          }catch(e){
            if(e.code!=='redraw'||sent)throw e;
            T.mark('control_redrawn',{action:'seat_click',seat:seat.id,tries});
            if(tries>=REDRAW_TRIES)throw fail('not_ready',`সাইট ${seat.id} বারবার নতুন করে আঁকছে, তাই click করা যায়নি।`);
            await change(100);continue;
          }
          break;
        }
        T.mark('action_dispatched_at',{action:'seat_click',seat:seat.id,index:done.length+1,of:targetCount});
        try{await wait(()=>adapter.seats(trainId).items.find(s=>s.id===seat.id)?.state==='selected',`Seat ${seat.id}`,SEAT_ACK_MS);}
        catch(e){
          if(e.code!=='not_ready')throw e;
          /* The click was really sent and the site has not confirmed it. Whether the page now shows nothing, cannot be
             read, or shows the seat taken, none of it proves the request failed: stop here, with no further click and
             no new Search, and let the user look at the page. Known empty, known selected and unreadable are reported
             separately. */
          const ev=attempt(()=>adapter.selectionEvidence()),own=attempt(()=>adapter.seats(trainId).items.find(s=>s.id===seat.id)?.state);
          const shown=ev?.known?(ev.labels.length?`Seat Details-এ আছে: ${ev.labels.join(', ')}`:'Seat Details-এ এখনো কোনো সিট নেই'):'Seat Details পড়া যায়নি';
          T.mark('seat_ack_unknown',{seat:seat.id,index:done.length+1,summary:ev?.known?'known':'unknown',selected:ev?.labels?.length??null,state:own??'unreadable'});
          throw fail('ack_unknown',`Seat ${seat.id}: click পাঠানো হয়েছে, কিন্তু সাইট ${SEAT_ACK_MS/1000} সেকেন্ডেও নিশ্চিত করেনি (${shown}${own==='blocked'?`; ${seat.id} এখন Booked/In Progress দেখাচ্ছে`:own==null?`; ${seat.id} map-এ পড়া যায়নি`:''})। সাইট পরে সিটটা দিতে পারে, তাই আর কোনো click বা নতুন Search করা হয়নি। Map দেখে নিন: সিট selected হলে Continue করুন, না হলে আবার Run দিন।`);
        }
        done.push(seat.id);
      }
      const verifyFinal=()=>{
        const final=validateSelection();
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
        let prepareError=null;
        const prepared=driver.prepareContinue?Promise.resolve(driver.prepareContinue({seats:done.slice(),coach,targetCount,requestedCount:requested,trainId,className,trip:{...plan.trip}})).catch(e=>{prepareError=Object.assign(e,{code:'handoff_prepare'});}):null;
        try{await wait(()=>{if(prepareError)throw prepareError;const e=adapter.continueButton(trainId);return ready(e)?e:null;},'Continue Purchase',8000);}
        catch(e){if(prepared)await prepared.catch(()=>{});throw e;}
        if(prepared)await prepared;if(prepareError)throw prepareError;
        verifyFinal();
        const button=adapter.continueButton(trainId);
        if(!ready(button))throw new Error('Continue is no longer ready.');
        try{await driver.click(button,()=>{verifyFinal();if(adapter.continueButton(trainId)!==button||!ready(button))throw new Error('Continue changed before dispatch.');},()=>{continued=true;driver.beforeContinueClick?.();});}
        catch(e){driver.continueFailed?.();throw e;}
        T.mark('action_dispatched_at',{action:'continue_purchase'});
        if(driver.continueDispatched)await driver.continueDispatched();
        driver.progress('Continue Purchase একবার পাঠানো হয়েছে; checkout page-এর অপেক্ষা।','continue_dispatched');
      }
      T.mark('run_finished',{seats:done.length,continued:!!plan.advance});
      return {seats:done,coach,trainId,className,trainName:found.trainName,targetIndex:found.index,timeSlot:slotMode?plan.timeSlot:null,requestedCount:requested,minCount:minimum,targetCount,reduced:targetCount<requested,group:group.kind,pair:group.pair||[],adjacentPairs:group.adjacentPairs,preference:group.preference,continued:!!plan.advance,ticketConfirmed:false};
      }
    }
    return {run};
  }
  const api={create,RETRYABLE,planTargets,coachList};root.RREngine=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

