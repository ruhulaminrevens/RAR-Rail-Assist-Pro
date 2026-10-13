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
    if(mode==='family'&&minimum<2)throw new Error('Family mode requires at least two seats.');
    if(mode!=='family'&&minimum!==requested)throw new Error('Quantity fallback requires family mode.');
    return {requested,minimum};
  }
  function chooseSeatRange(input,count,minCount=count,mode='family',opts={}) {
    const {requested,minimum}=seatRange(count,minCount,mode);let lastError;
    for(let target=requested;target>=minimum;target--){
      try{return {...chooseSeats(input,target,mode,opts),requestedCount:requested,minCount:minimum,targetCount:target};}
      catch(e){lastError=e;}
    }
    throw lastError;
  }
  function median(values) {
    const a = values.slice().sort((x,y) => x-y);
    return a.length ? a[Math.floor(a.length/2)] : 0;
  }
  function chooseSeats(input, count, mode = 'prefer_adjacent', opts = {}) {
    const n = quantity(count);
    if(mode==='family'&&n<2)throw new Error('Family mode requires 2–4 seats.');
    if (!['adjacent','prefer_adjacent','same_coach','family'].includes(mode)) throw new Error('Unknown seating preference.');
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
    if (mode === 'family') return familyGroup(seats, available, n, h, w, opts.maxRows);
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
    if (mode === 'family') {
      // Every candidate starts with a geometric pair; the first two clicks secure that pair.
      const pairs = adjacentPairs(seats).filter(g=>g.every(s=>s.state==='available'));
      if(!pairs.length)throw new Error('Family rule: পাশাপাশি ২টি সিট পাওয়া যায়নি। No seats were clicked.');
      let best=null;
      for(const pair of pairs){
        const rest=available.filter(s=>!pair.some(p=>p.id===s.id)).sort((a,b)=>{
          const distance=s=>Math.min(...pair.map(p=>Math.abs(s.y-p.y)/h*2+Math.abs(s.x-p.x)/w));
          return distance(a)-distance(b)||a.y-b.y||a.x-b.x||a.id.localeCompare(b.id);
        }).slice(0,n-2);
        const g=[...pair,...rest];
        const span=(Math.max(...g.map(s=>s.y))-Math.min(...g.map(s=>s.y)))/h*2+
          (Math.max(...g.map(s=>s.x))-Math.min(...g.map(s=>s.x)))/w;
        if(!best||span<best.score)best={score:span,seats:g};
      }
      return {seats:best.seats,kind:'family_pair',pair:best.seats.slice(0,2).map(s=>s.id)};
    }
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
     run), then the most compact group, then the front-most / left-most option. Feasibility is unchanged:
     a group exists exactly when an available pair exists and at least n seats are available.
     maxRows (optional, user setting "কাছাকাছি সারিতে"): every seat of the group must lie within that many
     consecutive seat rows of this map (2 = the same row or the row in front/behind). Rows are read from the
     geometry of all seats in the map, so booked seats keep the row structure. */
  function seatRows(seats, h) {
    const centers = [...new Set(seats.map(s => s.y + s.h/2))].sort((a,b)=>a-b), rows = [];
    for (const c of centers) { if (!rows.length || c - rows[rows.length-1].last > h*0.4) rows.push({last:c}); else rows[rows.length-1].last = c; }
    const rowOf = new Map();
    for (const s of seats) { const c = s.y + s.h/2; let i = 0; while (i < rows.length-1 && c > rows[i].last + 1e-6) i++; rowOf.set(s.id, i); }
    return rowOf;
  }
  function familyGroup(seats, available, n, h, w, maxRows = null) {
    const pairs = adjacentPairs(seats).filter(g=>g.every(s=>s.state==='available'));
    if (!pairs.length) throw new Error('Family rule: পাশাপাশি ২টি সিট পাওয়া যায়নি। No seats were clicked.');
    const key = (a,b) => a.id < b.id ? a.id + '\u0000' + b.id : b.id + '\u0000' + a.id;
    const linked = new Set(pairs.map(([a,b]) => key(a,b)));
    const adjacency = g => { let c = 0; for (let i=0;i<g.length;i++) for (let j=i+1;j<g.length;j++) if (linked.has(key(g[i],g[j]))) c++; return c; };
    const span = g => (Math.max(...g.map(s=>s.y))-Math.min(...g.map(s=>s.y)))/h*2 + (Math.max(...g.map(s=>s.x))-Math.min(...g.map(s=>s.x)))/w;
    const distance = (s,pair) => Math.min(...pair.map(p=>Math.abs(s.y-p.y)/h*2+Math.abs(s.x-p.x)/w));
    const rowOf = maxRows ? seatRows(seats, h) : null;
    const close = g => !rowOf || Math.max(...g.map(s=>rowOf.get(s.id))) - Math.min(...g.map(s=>rowOf.get(s.id))) < maxRows;
    let best = null, tooFar = 0;
    const consider = (g, order) => {
      if (!close(g)) { tooFar++; return; }
      const a = adjacency(g), sp = span(g);
      if (!best || a > best.a || (a === best.a && (sp < best.sp - 1e-9 || (Math.abs(sp-best.sp) <= 1e-9 && order < best.order)))) best = {a, sp, order, seats: g};
    };
    pairs.forEach((pair, pi) => {
      if (n === 2) { consider(pair, pi); return; }
      const rest = available.filter(s=>!pair.includes(s)).sort((a,b) =>
        distance(a,pair)-distance(b,pair) || a.y-b.y || a.x-b.x || a.id.localeCompare(b.id)).slice(0, 8);
      if (rest.length < n-2) return;
      const combos = n === 3 ? rest.map(s=>[s]) : rest.flatMap((s,i) => rest.slice(i+1).map(t=>[s,t]));
      combos.forEach((c, ci) => consider([...pair, ...c.slice().sort((a,b)=>a.y-b.y || a.x-b.x)], pi*1000 + ci));
    });
    if (!best && tooFar) throw new Error(`Family rule: ${n}টি সিট কাছাকাছি সারিতে (একই বা পাশের সারি) পাওয়া যায়নি।`);
    if (!best) throw new Error(`Only ${available.length} readable available seats; ${n} requested.`);
    const oneRow = best.seats.every(s => Math.abs((s.y+s.h/2)-(best.seats[0].y+best.seats[0].h/2)) <= h*0.4);
    return {seats: best.seats, kind: best.a === n-1 && oneRow ? 'adjacent' : 'family_pair', pair: best.seats.slice(0,2).map(s=>s.id), adjacentPairs: best.a};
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
    return adjacentPairs(items).some(p=>p.every(s=>chosen.has(s.id)));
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
    return {offset: Math.round(mids[Math.floor(mids.length / 2)]), uncertainty: Math.round(500 + Math.max(...ok.map(s => s.recv - s.sent)) / 2), samples: ok.length, method: 'median'};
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
  const api = {norm,quantity,seatRange,chooseSeatRange,chooseSeats,adjacentPairs,familyPairValid,dhakaTime,serverOffset,gate,isProtectedAction};
  root.RRCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
