/* Pure functions. No network, credentials, timers, or website side effects. */
(function(root) {
  'use strict';
  const norm = value => String(value ?? '').replace(/\s+/g, ' ').trim();
  function quantity(value) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1 || n > 4) throw new Error('Choose 1–4 seats.');
    return n;
  }
  function seatRange(count,minCount=count,mode='family') {
    const requested=quantity(count),minimum=quantity(minCount);
    if(minimum>requested)throw new Error('Minimum seats cannot exceed requested seats.');
    if(mode==='solo'&&(requested!==1||minimum!==1))throw new Error('Single-seat mode requires exactly one seat.');
    if(mode==='family'&&minimum<2)throw new Error('Family mode requires at least two seats.');
    if(mode!=='family'&&minimum!==requested)throw new Error('Quantity fallback requires family mode.');
    return {requested,minimum};
  }
  /* Full count first. With opts.maxRows (close rows) and opts.relaxRows, each count is tried close first and then
     anywhere in the same coach (still with an adjacent pair): the user's rule is "one pair at least, the rest anywhere
     in this coach", and a full group beats a smaller one. The result says which (relaxed, maxRows). */
  function chooseSeatRange(input,count,minCount=count,mode='family',opts={}) {
    const {requested,minimum}=seatRange(count,minCount,mode);let lastError;
    const relax=mode==='family'&&!!opts.maxRows&&opts.relaxRows===true;
    for(let target=requested;target>=minimum;target--){
      try{return {...chooseSeats(input,target,mode,opts),requestedCount:requested,minCount:minimum,targetCount:target,relaxed:false,maxRows:mode==='family'?opts.maxRows||null:null};}
      catch(e){lastError=e;}
      if(relax){
        try{return {...chooseSeats(input,target,mode,{...opts,maxRows:null}),requestedCount:requested,minCount:minimum,targetCount:target,relaxed:true,maxRows:null};}
        catch(e){lastError=e;}
      }
      // Flexible option, four seats only: with no adjacent pair possible, the best four separate seats of this coach.
      if(opts.flex===true&&mode==='family'&&target===4){
        try{return {...spreadGroup(input,4,relax||!opts.maxRows?null:opts.maxRows),requestedCount:requested,minCount:minimum,targetCount:target,relaxed:true,maxRows:null,spread:true};}
        catch(e){lastError=e;}
      }
    }
    throw lastError;
  }
  /* Four separate seats in one coach, no adjacent pair required (flexible option). Never in the front or back row,
     seats of two-seat blocks and window/aisle seats before middle seats, then the most compact set. */
  function spreadGroup(input,n,maxRows=null){
    const seats=input.map(s=>({...s}));
    if(new Set(seats.map(s=>s.coach)).size!==1)throw new Error('The map must identify exactly one coach.');
    if(seats.some(s=>s.state==='selected'))throw new Error('Deselect existing seats yourself before starting a new run.');
    const h=median(seats.map(s=>s.h)),w=median(seats.map(s=>s.w)),layout=seatLayout(seats,h),preference=rowPreference(layout,h),blocks=seatBlocks(seats,w,layout);
    const pool=seats.filter(s=>s.state==='available'&&!preference.end(s));
    if(pool.length<n)throw new Error(`সামনের ও পেছনের সারি ছাড়া একই বগিতে ${n}টি খালি সিট নেই (${pool.length}টি আছে)।`);
    const tier=s=>{const b=blocks.get(s.id);return b.size===2?0:b.edge?1:2;};
    const d=(a,b)=>Math.abs(a.y-b.y)/h*2+Math.abs(a.x-b.x)/w;
    let best=null;
    for(const anchor of pool){
      const g=pool.slice().sort((a,b)=>d(a,anchor)-d(b,anchor)||a.y-b.y||a.x-b.x||a.id.localeCompare(b.id)).slice(0,n);
      if(maxRows){const r=g.map(s=>layout.rowOf.get(s.id));if(Math.max(...r)-Math.min(...r)>=maxRows)continue;}
      const span=(Math.max(...g.map(s=>s.y))-Math.min(...g.map(s=>s.y)))/h*2+(Math.max(...g.map(s=>s.x))-Math.min(...g.map(s=>s.x)))/w;
      const score=[g.reduce((t,s)=>t+preference.risk(s),0),span,g.reduce((t,s)=>t+tier(s),0)];
      if(!best||score[0]<best.score[0]||(score[0]===best.score[0]&&(score[1]<best.score[1]-1e-9||(Math.abs(score[1]-best.score[1])<=1e-9&&score[2]<best.score[2]))))best={score,g};
    }
    if(!best)throw new Error(`${n}টি সিট কাছাকাছি সারিতে পাওয়া যায়নি।`);
    const g=best.g.sort((a,b)=>a.y-b.y||a.x-b.x);
    return {seats:g,kind:'spread',pair:[],adjacentPairs:adjacentPairs(seats).filter(p=>p.every(s=>g.some(x=>x.id===s.id))).length,tier:2,preference:preference.summary(g)};
  }
  function median(values) {
    const a = values.slice().sort((x,y) => x-y);
    return a.length ? a[Math.floor(a.length/2)] : 0;
  }
  function chooseSeats(input, count, mode = 'prefer_adjacent', opts = {}) {
    const n = quantity(count);
    if(mode==='family'&&n<2)throw new Error('Family mode requires 2–4 seats.');
    if(mode==='solo'&&n!==1)throw new Error('Single-seat mode requires exactly one seat.');
    if (!['adjacent','prefer_adjacent','same_coach','family','solo'].includes(mode)) throw new Error('Unknown seating preference.');
    if (!input.length) throw new Error('No readable seats in the mapped coach.');
    const seats = input.map(s => ({...s}));
    if (new Set(seats.map(s => s.coach)).size !== 1 || !seats[0].coach) throw new Error('The map must identify exactly one coach.');
    if (new Set(seats.map(s => s.id)).size !== seats.length) throw new Error('Duplicate seat labels. Recalibrate the coach map.');
    if (seats.some(s => !s.id || ![s.x,s.y,s.w,s.h].every(Number.isFinite) || s.w <= 0 || s.h <= 0)) throw new Error('Invalid seat geometry.');
    if (seats.some(s => s.state === 'selected')) throw new Error('Deselect existing seats yourself before starting a new run.');
    const available = seats.filter(s => s.state === 'available');
    if (available.length < n) throw new Error(`Only ${available.length} readable available seats; ${n} requested.`);
    const h = median(seats.map(s=>s.h));
    const w = median(seats.map(s=>s.w));
    if(mode==='solo'){
      // One seat: a seat of a two-seat block first (the "pair" side of a 3+2 row, or either side of 2+2), then the
      // window/aisle seat of a wider block, the middle seat last. Then ordinary rows before end/gap rows.
      const layout=seatLayout(seats,h),preference=rowPreference(layout,h),blocks=seatBlocks(seats,w,layout);
      const tier=s=>{const b=blocks.get(s.id);return b.size===2?0:b.edge?1:2;};
      // Flexible option: the front and back rows of the coach are never used for one seat.
      const pool=opts.flex===true?available.filter(s=>!preference.end(s)):available;
      if(!pool.length)throw new Error('১টি সিট: সামনের ও পেছনের সারি ছাড়া কোনো খালি সিট নেই।');
      const seat=pool.slice().sort((a,b)=>tier(a)-tier(b)||preference.risk(a)-preference.risk(b)||a.y-b.y||a.x-b.x||a.id.localeCompare(b.id))[0];
      return {seats:[seat],kind:'solo',pair:[],adjacentPairs:0,tier:tier(seat),preference:preference.summary([seat])};
    }
    if (mode === 'family') return familyGroup(seats, available, n, h, w, opts.maxRows, opts.flex===true);
    const rows = [];
    for (const s of seats.sort((a,b)=>a.y-b.y || a.x-b.x)) {
      const cy = s.y + s.h/2;
      let row = rows.find(r=>Math.abs(r.cy-cy) <= h*0.4);
      if (!row) { row = {cy,items:[]}; rows.push(row); }
      row.items.push(s);
    }
    const groups = [];
    for (const row of rows) {
      row.items.sort((a,b)=>a.x-b.x);
      for (let i=0;i<=row.items.length-n;i++) {
        const g = row.items.slice(i,i+n);
        if (!g.every(s=>s.state==='available')) continue;
        // Include blocked seats in the row: missing numbers never imply physical adjacency.
        if (g.some((s,j)=>j && (s.x-(g[j-1].x+g[j-1].w) > w*0.65 || s.x < g[j-1].x+g[j-1].w))) continue;
        groups.push(g);
      }
    }
    if (groups.length) return {seats:groups[0],kind:'adjacent',pair:n>=2?groups[0].slice(0,2).map(s=>s.id):[]};
    if (mode === 'adjacent') throw new Error('No adjacent group on one side of the aisle. No seats were clicked.');
    // Prefer a compact cluster in this one coach. This is a heuristic, not a cabin-layout proof.
    let best = null;
    for (const anchor of available) {
      const g = available.slice().sort((a,b) =>
        (Math.abs(a.y-anchor.y)/h*2 + Math.abs(a.x-anchor.x)/w) -
        (Math.abs(b.y-anchor.y)/h*2 + Math.abs(b.x-anchor.x)/w) || a.y-b.y || a.x-b.x).slice(0,n);
      const score = (Math.max(...g.map(s=>s.y))-Math.min(...g.map(s=>s.y)))/h*2 +
        (Math.max(...g.map(s=>s.x))-Math.min(...g.map(s=>s.x)))/w;
      if (!best || score < best.score) best = {score,seats:g};
    }
    return {seats:best.seats.sort((a,b)=>a.y-b.y || a.x-b.x),kind:'same_coach'};
  }
  /* Family choice inside ONE coach. Every candidate starts with a geometric same-side pair (clicked first).
     Among all candidates it prefers, in order: more adjacent pairs inside the group (e.g. 2+2 or a full row
     run), fewer seats in end rows / unusually wide internal gap rows, then the most compact group,
     then the top-most / left-most option. The row preference is soft; no seat is excluded by it.
     It does not infer physical seat direction. With no maxRows constraint:
     a group exists exactly when an available pair exists and at least n seats are available.
     maxRows (optional, user setting "কাছাকাছি সারিতে"): every seat of the group must lie within that many
     consecutive seat rows of this map (2 = the same row or the row in front/behind). Rows are read from the
     geometry of all seats in the map, so booked seats keep the row structure. */
  function seatLayout(seats, h) {
    const centers = [...new Set(seats.map(s => s.y + s.h/2))].sort((a,b)=>a-b), rows = [];
    for (const c of centers) {
      if (!rows.length || c - rows[rows.length-1].last > h*0.4) rows.push({last:c,centers:[c],items:[]});
      else { const row=rows[rows.length-1]; row.last=c; row.centers.push(c); }
    }
    const rowOf = new Map();
    for (const s of seats) { const c = s.y + s.h/2; let i = 0; while (i < rows.length-1 && c > rows[i].last + 1e-6) i++; rowOf.set(s.id, i); rows[i].items.push(s); }
    for (const row of rows) row.cy=median(row.centers);
    return {rowOf,rows};
  }
  function seatRows(seats, h) { return seatLayout(seats,h).rowOf; }
  /* Seat blocks: inside one row, the seats between two aisles (or a row end), read from ALL seats of the map so that
     booked seats keep the structure. Official maps: 3+2 coaches have a 3-block and a 2-block per row, 2+2 coaches two
     2-blocks, some coaches a single 3-block. Same gap rule as adjacentPairs (more than 0.65 seat widths = aisle). */
  function seatBlocks(seats, w, layout) {
    const info=new Map();
    for(const row of layout.rows){
      const items=row.items.slice().sort((a,b)=>a.x-b.x);let run=[];
      const flush=()=>{const key=run.map(s=>s.id).join('|');run.forEach((s,i)=>info.set(s.id,{key,size:run.length,edge:i===0||i===run.length-1,members:run,cy:row.cy,row:layout.rowOf.get(s.id)}));run=[];};
      for(const s of items){const prev=run[run.length-1];if(prev&&s.x-(prev.x+prev.w)>w*0.65)flush();run.push(s);}
      if(run.length)flush();
    }
    return info;
  }
  function rowPreference(layout,h) {
    const {rows,rowOf}=layout,endRows=new Set([0,rows.length-1]),gapRows=new Set();
    // A sparse terminal stub (e.g. the single last seat in the 55-seat map) belongs to the end zone
    // together with the preceding row. Read ALL seats, not just the currently available ones.
    if(rows.length>=3){
      const width=median(rows.map(r=>r.items.length));
      if(rows[0].items.length<=width/2)endRows.add(1);
      if(rows[rows.length-1].items.length<=width/2)endRows.add(rows.length-2);
    }
    // Require several ordinary row spacings before identifying a gap. Uniform maps do not acquire
    // an invented middle/facing zone. The extra-height threshold tolerates small rendering jitter.
    if(rows.length>=5){
      const gaps=rows.slice(1).map((r,i)=>r.cy-rows[i].cy),pitch=median(gaps);
      for(let i=1;i<gaps.length-1;i++)if(gaps[i]>=pitch*1.65&&gaps[i]-pitch>=h*0.6){gapRows.add(i);gapRows.add(i+1);}
    }
    const end=s=>endRows.has(rowOf.get(s.id)),gap=s=>gapRows.has(rowOf.get(s.id));
    return {risk:s=>Number(end(s)||gap(s)),end,summary:g=>({deprioritizedSeats:g.filter(s=>end(s)||gap(s)).length,endRowSeats:g.filter(end).length,wideGapSeats:g.filter(gap).length})};
  }
  function familyGroup(seats, available, n, h, w, maxRows = null, flex = false) {
    const pairs = adjacentPairs(seats).filter(g=>g.every(s=>s.state==='available'));
    if (!pairs.length) throw new Error('Family rule: পাশাপাশি ২টি সিট পাওয়া যায়নি। No seats were clicked.');
    const linked = new Map(available.map(s=>[s,new Set()]));
    for(const [a,b]of pairs){linked.get(a).add(b);linked.get(b).add(a);}
    const adjacency = g => { let c = 0; for (let i=0;i<g.length;i++) for (let j=i+1;j<g.length;j++) if (linked.get(g[i]).has(g[j])) c++; return c; };
    const span = g => {
      let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
      for(const s of g){minX=Math.min(minX,s.x);maxX=Math.max(maxX,s.x);minY=Math.min(minY,s.y);maxY=Math.max(maxY,s.y);}
      return (maxY-minY)/h*2+(maxX-minX)/w;
    };
    // Smallest k items under a strict total order, in that order: identical to items.sort(cmp).slice(0,k), without
    // sorting the whole coach for every pair (the comparator ends in the unique seat id).
    const topK = (items,k,cmp) => { const out=[];
      for(const s of items){ const full=out.length>=k; if(full&&cmp(s,out[k-1])>=0)continue;
        let i=full?k-1:out.length; while(i>0&&cmp(s,out[i-1])<0)i--; out.splice(i,0,s); if(out.length>k)out.pop(); }
      return out; };
    const layout=seatLayout(seats,h),{rowOf}=layout,preference=rowPreference(layout,h);
    const risks=new Map(available.map(s=>[s,preference.risk(s)]));
    /* Shape tier (0 = the layout's natural group for this count, chosen first; 1 = any other valid group):
       2 seats = both seats of a two-seat block; 3 seats = a whole three-seat block; 4 seats = two two-seat blocks,
       one behind the other in neighbouring rows, same columns (2 × 2). */
    const blocks=seatBlocks(seats,w,layout);
    const whole=(g,size)=>{const b=blocks.get(g[0].id);return b.size===size&&g.length===size&&b.members.every(s=>g.includes(s));};
    const pitch=(()=>{const c=layout.rows.map(r=>r.cy);const d=c.slice(1).map((y,i)=>y-c[i]);return d.length?median(d):h*1.4;})();
    const tierOf=g=>{
      if(n===2)return whole(g,2)?0:1;
      if(n===3)return whole(g,3)?0:1;
      const groups=new Map();for(const s of g){const b=blocks.get(s.id);if(!groups.has(b.key))groups.set(b.key,{b,seats:[]});groups.get(b.key).seats.push(s);}
      if(groups.size!==2)return 1;
      const [x,y]=[...groups.values()];
      if(![x,y].every(v=>v.b.size===2&&v.seats.length===2))return 1;
      if(Math.abs(x.b.row-y.b.row)!==1||Math.abs(x.b.cy-y.b.cy)>Math.max(pitch*1.6,h*2.2))return 1;
      const left=v=>Math.min(...v.seats.map(s=>s.x));
      return Math.abs(left(x)-left(y))<=w*0.6?0:1;
    };
    const close = g => {
      if(!maxRows)return true;
      let lo=Infinity,hi=-Infinity;for(const s of g){const row=rowOf.get(s.id);lo=Math.min(lo,row);hi=Math.max(hi,row);}
      return hi-lo<maxRows;
    };
    let best = null, tooFar = 0;
    // Flexible option: a seat in the front or back row is used only as part of an adjacent pair inside the group.
    const endOk = g => !flex || g.every(s=>!preference.end(s)||g.some(t=>t!==s&&linked.get(s).has(t)));
    const consider = (g, order) => {
      if (!close(g)) { tooFar++; return; }
      if (!endOk(g)) return;
      const t=tierOf(g);if(best&&t>best.t)return;
      const a = adjacency(g);if(best&&t===best.t&&a<best.a)return;
      const risk=g.reduce((sum,s)=>sum+risks.get(s),0);if(best&&t===best.t&&a===best.a&&risk>best.risk)return;
      const sp = span(g);
      if (!best || t < best.t || a > best.a || (a === best.a && (risk < best.risk || (risk === best.risk &&
        (sp < best.sp - 1e-9 || (Math.abs(sp-best.sp) <= 1e-9 && order < best.order)))))) best = {t,a,risk,sp,order,seats:g};
    };
    pairs.forEach((pair, pi) => {
      if (n === 2) { consider(pair, pi); return; }
      // Eligible extras first (row constraint applied BEFORE any shortlist), then the shortlists.
      const [p,q]=pair,pr=maxRows?Math.min(rowOf.get(p.id),rowOf.get(q.id)):0,qr=maxRows?Math.max(rowOf.get(p.id),rowOf.get(q.id)):0;
      const remaining=[],distances=new Map();
      for(const s of available){
        if(s===p||s===q)continue;
        if(flex&&preference.end(s))continue; // a single end-row seat is never an extra (pairs come from the pair loop)
        if(maxRows){const r=rowOf.get(s.id);if(Math.max(qr,r)-Math.min(pr,r)>=maxRows)continue;}
        remaining.push(s);distances.set(s,Math.min(Math.abs(s.y-p.y)/h*2+Math.abs(s.x-p.x)/w,Math.abs(s.y-q.y)/h*2+Math.abs(s.x-q.x)/w));
      }
      const byDistance=(a,b)=>distances.get(a)-distances.get(b)||a.y-b.y||a.x-b.x||a.id.localeCompare(b.id);
      // Retain nearby candidates and also preferred-row candidates: a nearby end/gap cluster must
      // not hide a valid ordinary-row alternative behind the old eight-seat shortlist.
      const rest=[...new Set([...topK(remaining,8,byDistance),...topK(remaining,8,(a,b)=>risks.get(a)-risks.get(b)||byDistance(a,b))])];
      if (rest.length < n-2) { if(maxRows)tooFar++; return; }
      const combos = n === 3 ? rest.map(s=>[s]) : rest.flatMap((s,i) => rest.slice(i+1).map(t=>[s,t]));
      combos.forEach((c, ci) => consider([...pair, ...c.slice().sort((a,b)=>a.y-b.y || a.x-b.x)], pi*1000 + ci));
      // Check every disjoint pair as a 2+2 group, even if it falls beyond the shortlists.
      if(n===4)for(let qi=pi+1;qi<pairs.length;qi++)if(pairs[qi].every(s=>!pair.includes(s)))consider([...pair,...pairs[qi]],pi*1000+200+qi);
    });
    if (!best && tooFar) throw new Error(`Family rule: ${n}টি সিট কাছাকাছি সারিতে (একই বা পাশের সারি) পাওয়া যায়নি।`);
    if (!best) throw new Error(`Only ${available.length} readable available seats; ${n} requested.`);
    const oneRow = best.seats.every(s => Math.abs((s.y+s.h/2)-(best.seats[0].y+best.seats[0].h/2)) <= h*0.4);
    return {seats: best.seats, kind: best.a === n-1 && oneRow ? 'adjacent' : 'family_pair', pair: best.seats.slice(0,2).map(s=>s.id), adjacentPairs: best.a,tier:best.t,preference:preference.summary(best.seats)};
  }
  function adjacentPairs(seats){
    if(!seats.length)return [];
    const h=median(seats.map(s=>s.h)),w=median(seats.map(s=>s.w)),pairs=[];
    for(const a of seats)for(const b of seats){
      if(a.coach!==b.coach||b.x<a.x+a.w)continue;
      if(Math.abs((a.y+a.h/2)-(b.y+b.h/2))>h*0.4||b.x-(a.x+a.w)>w*0.65)continue;
      if(seats.some(c=>c!==a&&c!==b&&c.x>a.x&&c.x<b.x&&Math.abs(c.y+c.h/2-(a.y+a.h/2))<=h*0.4))continue;
      pairs.push([a,b]);
    }
    return pairs.sort((a,b)=>a[0].y-b[0].y||a[0].x-b[0].x);
  }
  function familyPairValid(items,ids){
    const chosen=new Set(ids);
    if(chosen.size===2){
      const pair=items.filter(s=>chosen.has(s.id)).sort((a,b)=>a.x-b.x);
      if(pair.length!==2)return false;
      const [a,b]=pair,h=median(items.map(s=>s.h)),w=median(items.map(s=>s.w));
      return a.coach===b.coach&&b.x>=a.x+a.w&&b.x-(a.x+a.w)<=w*0.65&&
        Math.abs(a.y+a.h/2-(b.y+b.h/2))<=h*0.4&&
        !items.some(c=>c!==a&&c!==b&&c.x>a.x&&c.x<b.x&&Math.abs(c.y+c.h/2-(a.y+a.h/2))<=h*0.4);
    }
    return adjacentPairs(items).some(p=>p.every(s=>chosen.has(s.id)));
  }
  function familyGroupValid(items,ids,pair,maxRows=null){
    if(ids.length<2||ids.length>4||new Set(ids).size!==ids.length)return false;
    const wanted=new Set(ids),group=items.filter(s=>wanted.has(s.id));
    if(group.length!==ids.length||new Set(group.map(s=>s.coach)).size!==1||
      group.some(s=>![s.x,s.y,s.w,s.h].every(Number.isFinite)||s.w<=0||s.h<=0)||!familyPairValid(items,pair))return false;
    if(!maxRows)return true;
    const rowOf=seatRows(items,median(items.map(s=>s.h))),rows=group.map(s=>rowOf.get(s.id));
    return Math.max(...rows)-Math.min(...rows)<maxRows;
  }
  function dhakaTime(date,time) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}(:\d{2})?$/.test(time)) throw new Error('Enter a release date and time.');
    const value = `${date}T${time.length===5?time+':00':time}+06:00`;
    const ms = Date.parse(value);
    if (!Number.isFinite(ms) || new Date(ms+6*3600000).toISOString().slice(0,19) !== value.slice(0,19)) throw new Error('Invalid release date or time.');
    return ms;
  }
  /* Server clock offset (server - local, ms) from HTTP Date headers, which have one-second resolution.
     Each sample {sent, recv, date} says the header was produced between local sent and recv, at a server time in
     [date, date + 1000). So offset lies in [date - recv, date + 1000 - sent]; intersecting several samples taken
     across a second boundary narrows it to about the sample spacing. If the intervals disagree (different
     servers), fall back to the median midpoint with a wide uncertainty. */
  function serverOffset(samples) {
    const ok = (samples || []).filter(s => [s.sent, s.recv, s.date].every(Number.isFinite) && s.recv >= s.sent && s.recv - s.sent < 5000);
    if (!ok.length) return null;
    let lo = -Infinity, hi = Infinity;
    for (const s of ok) { lo = Math.max(lo, s.date - s.recv); hi = Math.min(hi, s.date + 1000 - s.sent); }
    if (lo <= hi) return {offset: Math.round((lo + hi) / 2), uncertainty: Math.round((hi - lo) / 2), samples: ok.length, method: 'interval'};
    const mids = ok.map(s => s.date + 500 - (s.sent + s.recv) / 2).sort((a, b) => a - b);
    const offset=Math.round(mids[Math.floor(mids.length / 2)]);
    return {offset,uncertainty:Math.ceil(500+Math.max(...ok.map(s=>Math.abs(s.date+500-(s.sent+s.recv)/2-offset)+(s.recv-s.sent)/2))),samples:ok.length,method:'median'};
  }
  function gate(now,target,fired,visible,lateLimit=2000) {
    if (fired) return 'done';
    if (!visible) return 'stop_hidden';
    if (now < target) return 'wait';
    return now-target > lateLimit ? 'stop_late' : 'fire';
  }
  function isProtectedAction(text) {
    return /\b(pay|payment|confirm|purchase now|login|log in|sign in|agree|accept|otp|captcha|verify|refund|cancel ticket)\b|পেমেন্ট|পরিশোধ|শর্ত|ওটিপি|ক্যাপচা/i.test(norm(text));
  }
  /* v1.0 seat policy: one choice instead of the v0.9.x strictRows + flexSeats toggles (which could contradict each other).
     The ranking above is unchanged; a policy only sets the two flags the engine and chooseSeatRange already understand. */
  const SEAT_POLICIES = ['strict', 'normal', 'flexible'];
  const POLICY_LABELS = {strict: 'কড়া', normal: 'স্বাভাবিক', flexible: 'নমনীয়'};
  const seatPolicy = value => SEAT_POLICIES.includes(value) ? value : null;
  function policyFlags(policy) {
    const p = seatPolicy(policy) || 'normal';
    return {seatPolicy: p, strictRows: p === 'strict', flexSeats: p === 'flexible'};
  }
  /* Saved v0.9.x preferences → policy. Both legacy options on contradict each other: the user must choose (review). */
  function migratePolicy(stored) {
    const s = stored || {};
    if (seatPolicy(s.seatPolicy)) return {seatPolicy: s.seatPolicy, policyReview: false};
    if (s.policyReview === true) return {seatPolicy: null, policyReview: true};
    const strict = s.strictRows === true, flex = s.flexSeats === true;
    if (strict && flex) return {seatPolicy: null, policyReview: true};
    return {seatPolicy: strict ? 'strict' : flex ? 'flexible' : 'normal', policyReview: false};
  }
  /* Auto Retry is always bounded (v1.0): 10–120 minutes, default 60. The v0.9.x "until Stop" (0) becomes the default. */
  const RETRY_LIMITS = [10, 30, 60, 90, 120], RETRY_DEFAULT_MIN = 60;
  const retryLimitMinutes = value => RETRY_LIMITS.includes(Number(value)) ? Number(value) : RETRY_DEFAULT_MIN;
  /* Adaptive delay between attempts: only ever slower than the user's interval, at most 15 s (or the interval itself if
     that is larger), in 0.5 s steps. A slow attempt grows it by half; a normal one removes half of the extra delay, so it
     returns to the chosen interval as the site recovers. */
  const RETRY_MAX_DELAY = 15000;
  function retryDelay(every, previous, slow) {
    const base = Math.max(2000, Math.min(10000, Math.round(Number(every) || 3000)));
    const cap = Math.max(base, RETRY_MAX_DELAY);
    const prev = Number.isFinite(Number(previous)) && Number(previous) >= base ? Math.min(cap, Number(previous)) : base;
    const next = slow ? Math.max(prev + 500, Math.ceil(prev * 1.5 / 500) * 500)
      : base + Math.floor((prev - base) / 2 / 500) * 500;
    return Math.max(base, Math.min(cap, next));
  }
  /* An attempt counts as slow (the site is struggling) when its page took > 6 s to load, the train list / class box
     took > 4 s (or the attempt spent > 4 s before reaching it), or the site was busy with a seat request. */
  function attemptSlow(x) {
    const v = x || {};
    if (v.code === 'site_busy') return true;
    if (Number(v.bootMs) > 6000) return true;
    const t = Number.isFinite(Number(v.trainMs)) && v.trainMs !== null ? Number(v.trainMs) : Number(v.totalMs);
    return Number.isFinite(t) && t > 4000;
  }
  /* Plain-language reasons for a chosen group (result of engine.run or chooseSeatRange + coach). One fact per line. */
  function explainSeats(result, policy) {
    if (!result || !Array.isArray(result.seats) || !result.seats.length) return [];
    const ids = result.seats.map(s => typeof s === 'string' ? s : s.id);
    const n = ids.length, lines = [];
    lines.push(`বগি ${result.coach || '—'} · সিট ${ids.join(', ')}`);
    if (n === 1) {
      lines.push(['জোড়া-পাশের সিট (২-সিটের block থেকে)', '৩-সিটের block-এর ধারের সিট (২-সিটের block-এ খালি ছিল না)',
        'অন্য ভালো সিট খালি ছিল না, তাই এই সিট'][result.tier] || 'একটি সিট');
    } else {
      const pair = Array.isArray(result.pair) ? result.pair : [];
      if (pair.length) lines.push(`পাশাপাশি জোড়া: ${pair.join(' + ')}`);
      if (result.spread) lines.push('পাশাপাশি জোড়া ছিল না; নমনীয় নীতিতে একই বগির আলাদা সিট।');
      else if (result.relaxed) lines.push('কাছাকাছি সারিতে পুরো group ছিল না, তাই জোড়ার বাকি সিট একই বগির অন্য সারিতে।');
      else lines.push(result.tier === 0 ? 'বগির নিজের block অনুযায়ী, একই বা পাশের সারিতে।' : 'একই বা পাশের সারিতে।');
    }
    const requested = Number(result.requestedCount) || n;
    if (requested > n) lines.push(`চাওয়া ${requested}টি, পাওয়া ${n}টি (আপনার অনুমোদিত কম সংখ্যা)।`);
    const p = seatPolicy(policy);
    if (p) lines.push(`সিটের নীতি: ${POLICY_LABELS[p]}${n === 1 && p === 'strict' ? ' (১ সিটে স্বাভাবিকের মতো)' : ''}`);
    return lines;
  }
  const api = {norm,quantity,seatRange,chooseSeatRange,chooseSeats,adjacentPairs,familyPairValid,familyGroupValid,dhakaTime,serverOffset,gate,isProtectedAction,
    SEAT_POLICIES,POLICY_LABELS,seatPolicy,policyFlags,migratePolicy,RETRY_LIMITS,RETRY_DEFAULT_MIN,RETRY_MAX_DELAY,retryLimitMinutes,retryDelay,attemptSlow,explainSeats};
  root.RRCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

