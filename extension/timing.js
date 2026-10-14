/* Phase 0 measurement only. Pure: no DOM, no network, no timers, no storage, no booking side effects.
 *
 * Vocabulary is deliberately cautious:
 *   ready_observed_at  - when the MutationObserver path FIRST SAW the condition true.
 *                        Not "when the site became ready": observer callbacks are themselves
 *                        subject to main-thread delay, and some readiness changes produce no
 *                        DOM mutation at all.
 *   ready_polled_at    - when the polling path first saw the same condition true.
 *   detection_lag      - poll minus observer, for waits where BOTH paths saw it AND the
 *                        observer saw it first. Waits where the observer arrived later are
 *                        excluded from the distribution and reported separately - folding
 *                        them in as zero would bias the distribution toward zero.
 *   site_wait_elapsed  - elapsed until readiness was first seen. Includes network, page
 *                        JavaScript, rendering and scheduling. NOT pure server latency.
 *   instrumented_compute_ms
 *                      - NOT total extension time. See `coverage` in every summary for the
 *                        list of extension work this number does not include.
 */
(function(root){
  'use strict';

  const OUTCOMES = ['resolved','timeout','aborted','error'];

  /* Extension work that exists but is NOT inside any instrumented region.
     Stated in every export so the compute figure is never mistaken for a total. */
  const NOT_COUNTED = [
    'assert() per poll iteration: blocker() and journey() checks',
    'click(): scrollIntoView, getBoundingClientRect, elementFromPoint occlusion check',
    'driver.select() coach dropdown dispatch',
    'the pause between Auto Retry attempts and the page reload itself (each attempt is its own segment)',
    'panel rendering, scan() and MutationObserver-driven UI refresh',
    'chrome.storage reads and writes'
  ];

  function noop(){
    const w = {};
    return {enabled:false,mark(){},leaf(){},beginWait(){return w;},pollEval(){},observerEval(){},wake(){},
      watchInstalled(){},watchFailed(){},readyPolled(){},readyObserved(){},endWait(){},snapshot(){return null;}};
  }

  function create(options){
    const o = options || {};
    const hrnow = typeof o.hrnow === 'function' ? o.hrnow : (()=>0);
    const wallNow = typeof o.wallNow === 'function' ? o.wallNow : (()=>0);
    const segment = o.segment || {};
    const marks = [], waits = [], leaves = [];
    const t0 = hrnow();
    let seq = 0;

    // Leaf compute: measured regions that are never nested inside one another and never
    // inside a wait predicate. Summing them cannot double count.
    function leaf(kind, ms){
      if (!Number.isFinite(ms) || ms < 0) return;
      let entry = leaves.find(l => l.kind === kind);
      if (!entry) leaves.push(entry = {kind, count:0, ms:0, max:0});
      entry.count++; entry.ms += ms; entry.max = Math.max(entry.max, ms);
    }

    function mark(name, meta){
      marks.push({name, at:+(hrnow()-t0).toFixed(3), wall:wallNow(), seq:seq++, ...(meta?{meta}:{})});
    }

    function beginWait(label){
      const w = {
        id: seq++, label: String(label||''),
        started_at: +(hrnow()-t0).toFixed(3),
        ready_polled_at: null, ready_observed_at: null,
        poll_evals: 0, poll_eval_ms: 0,
        observer_evals: 0, observer_eval_ms: 0,
        wake_mutation: 0, wake_timeout: 0, // what woke each re-check: a DOM change or the 100 ms fallback
        observation: 'unavailable',   // unavailable | watching | seen | missed | install_failed
        watch_error: null,
        outcome: null, ended_at: null, elapsed_ms: null
      };
      waits.push(w);
      return w;
    }

    /* Called when the watcher is successfully installed - BEFORE any callback arrives.
       Without this, an installed observer that never fires is indistinguishable from
       no observer at all. */
    function watchInstalled(w){ if (w && w.observation === 'unavailable') w.observation = 'watching'; }
    function watchFailed(w, reason){
      if (!w) return;
      w.observation = 'install_failed';
      w.watch_error = String(reason && reason.message || reason || 'unknown');
    }

    function wake(w, kind){ if(!w) return; if(kind === 'mutation') w.wake_mutation++; else w.wake_timeout++; }
    function pollEval(w, ms){ if(!w) return; w.poll_evals++; if(Number.isFinite(ms)&&ms>=0) w.poll_eval_ms += ms; }
    function observerEval(w, ms){ if(!w) return; watchInstalled(w); w.observer_evals++; if(Number.isFinite(ms)&&ms>=0) w.observer_eval_ms += ms; }
    function readyPolled(w){ if(w && w.ready_polled_at === null) w.ready_polled_at = +(hrnow()-t0).toFixed(3); }
    function readyObserved(w){
      if(!w || w.ready_observed_at !== null) return;
      w.ready_observed_at = +(hrnow()-t0).toFixed(3);
      if (w.observation === 'watching' || w.observation === 'unavailable') w.observation = 'seen';
    }

    function endWait(w, outcome){
      if (!w) return;
      w.outcome = OUTCOMES.includes(outcome) ? outcome : 'error';
      w.ended_at = +(hrnow()-t0).toFixed(3);
      w.elapsed_ms = +(w.ended_at - w.started_at).toFixed(3);   // recorded for EVERY outcome
      if (w.observation === 'watching') w.observation = 'missed';
      w.poll_eval_ms = +w.poll_eval_ms.toFixed(3);
      w.observer_eval_ms = +w.observer_eval_ms.toFixed(3);
    }

    /* Signed: positive means the observer saw it first. */
    function deltaOf(w){
      if (w.ready_polled_at === null || w.ready_observed_at === null) return null;
      return +(w.ready_polled_at - w.ready_observed_at).toFixed(3);
    }

    function summary(){
      const compute = leaves.reduce((s,l)=>s+l.ms, 0);
      const pollEvalMs = waits.reduce((s,w)=>s+w.poll_eval_ms, 0);

      const deltas = waits.map(deltaOf);
      const lead = deltas.filter(d => d !== null && d >= 0);        // observer first - usable
      const late = deltas.filter(d => d !== null && d < 0);         // observer later - excluded
      const unknown = deltas.filter(d => d === null).length;

      // site-wait: entering the wait to the FIRST valid sighting by either path.
      let siteWait = 0, siteWaitCounted = 0;
      for (const w of waits){
        const seen = [w.ready_observed_at, w.ready_polled_at].filter(v=>v!==null);
        if (!seen.length) continue;
        siteWait += Math.min(...seen) - w.started_at; siteWaitCounted++;
      }

      // every wait's wall time, regardless of outcome, so a timed-out run never looks fast
      const byOutcome = {};
      for (const k of OUTCOMES){
        const group = waits.filter(w=>w.outcome===k && w.elapsed_ms !== null);
        byOutcome[k] = {count:group.length, elapsed_ms:+group.reduce((s,w)=>s+w.elapsed_ms,0).toFixed(3)};
      }

      return {
        segment,
        // Two DISJOINT buckets. Adding them is valid; adding either to site_wait_elapsed_ms is not.
        instrumented_compute_ms: +compute.toFixed(3),
        predicate_eval_ms: +pollEvalMs.toFixed(3),
        instrumented_total_ms: +(compute + pollEvalMs).toFixed(3),
        coverage: {
          note: 'instrumented_total_ms is NOT total extension time',
          not_counted: NOT_COUNTED
        },
        compute_by_kind: leaves.map(l=>({...l, ms:+l.ms.toFixed(3), max:+l.max.toFixed(3)})),

        detection_lag: {
          samples: lead.length,
          total_ms: +lead.reduce((s,v)=>s+v,0).toFixed(3),
          max_ms: lead.length ? +Math.max(...lead).toFixed(3) : null,
          observer_late: {count: late.length,
            max_behind_ms: late.length ? +Math.abs(Math.min(...late)).toFixed(3) : null},
          unknown,
          note: 'poll minus observer where the observer saw it first; late observations are excluded, not counted as zero'
        },

        site_wait_elapsed_ms: +siteWait.toFixed(3),
        site_wait_counted: siteWaitCounted,
        site_wait_note: 'includes network, page JavaScript, rendering and scheduling - not pure server latency',

        wait_elapsed_ms: +waits.reduce((s,w)=>s+(w.elapsed_ms||0),0).toFixed(3),
        wait_elapsed_by_outcome: byOutcome,

        observer_overhead_ms: +waits.reduce((s,w)=>s+w.observer_eval_ms,0).toFixed(3),
        observer_evals: waits.reduce((s,w)=>s+w.observer_evals,0),
        poll_evals: waits.reduce((s,w)=>s+w.poll_evals,0),
        wakes: {mutation: waits.reduce((s,w)=>s+(w.wake_mutation||0),0), fallback_timeout: waits.reduce((s,w)=>s+(w.wake_timeout||0),0)},
        outcomes: OUTCOMES.reduce((acc,k)=>(acc[k]=waits.filter(w=>w.outcome===k).length, acc),{}),
        observation_states: ['unavailable','watching','seen','missed','install_failed']
          .reduce((acc,k)=>(acc[k]=waits.filter(w=>w.observation===k).length, acc),{}),
        segment_elapsed_ms: marks.length ? +(marks[marks.length-1].at - marks[0].at).toFixed(3) : 0
      };
    }

    /* The panel waits by polling, woken by DOM changes (wake_mutation / wake_timeout); it installs no observer.
       When no wait used the observer path, its always-empty fields are left out of the export instead of
       reporting zeros that look like measurements (audit item I1). */
    function snapshot(){
      const used = waits.some(w => w.observation !== 'unavailable' || w.observer_evals > 0 || w.ready_observed_at !== null);
      const s = summary();
      if (used) return {schema:'rar-timing/0.3', environment:o.environment||null, segment, marks, waits, summary:s};
      const strip = ({ready_observed_at, observer_evals, observer_eval_ms, observation, watch_error, ...rest}) => rest;
      delete s.detection_lag; delete s.observer_overhead_ms; delete s.observer_evals; delete s.observation_states;
      s.observer = 'not used: waits are polled and woken by DOM changes (see wakes)';
      return {schema:'rar-timing/0.3', environment:o.environment||null, segment, marks, waits:waits.map(strip), summary:s};
    }

    return {enabled:true, mark, leaf, beginWait, pollEval, observerEval, wake, watchInstalled, watchFailed,
      readyPolled, readyObserved, endWait, snapshot};
  }

  /* Percentiles are refused unless the caller says how many samples and from where.
     A p95 without n, device and scenario is not a reportable number. */
  function percentile(values, p, context){
    const v = (values||[]).filter(Number.isFinite).slice().sort((a,b)=>a-b);
    const ctx = context || {};
    if (!v.length) return {value:null, n:0, reportable:false, reason:'no samples'};
    const missing = ['samples_from','device','scenario'].filter(k=>!ctx[k]);
    const idx = Math.min(v.length-1, Math.ceil(p/100*v.length)-1);
    return {
      value:+v[Math.max(0,idx)].toFixed(3), p, n:v.length,
      reportable: v.length >= 20 && !missing.length,
      reason: v.length < 20 ? `only ${v.length} samples; need >= 20`
        : missing.length ? `missing context: ${missing.join(', ')}` : null,
      context: ctx
    };
  }

  /* Stitch per-page segments. performance.now() restarts on navigation, so segments are
     ordered by wall clock and each keeps its own origin. No cross-segment subtraction. */
  function stitch(segments){
    const ordered = (segments||[]).slice().sort((a,b)=>(a.segment?.started_wall||0)-(b.segment?.started_wall||0));
    const sum = key => +ordered.reduce((s,x)=>s+(x.summary?.[key]||0),0).toFixed(3);
    return {
      schema:'rar-timing-run/0.3',
      segment_count: ordered.length,
      segments: ordered,
      totals: {
        instrumented_compute_ms: sum('instrumented_compute_ms'),
        predicate_eval_ms: sum('predicate_eval_ms'),
        instrumented_total_ms: sum('instrumented_total_ms'),
        site_wait_elapsed_ms: sum('site_wait_elapsed_ms'),
        wait_elapsed_ms: sum('wait_elapsed_ms'),
        observer_overhead_ms: sum('observer_overhead_ms'),
        detection_lag_samples: ordered.reduce((s,x)=>s+(x.summary?.detection_lag?.samples||0),0),
        detection_lag_unknown: ordered.reduce((s,x)=>s+(x.summary?.detection_lag?.unknown||0),0),
        observer_late: ordered.reduce((s,x)=>s+(x.summary?.detection_lag?.observer_late?.count||0),0)
      },
      coverage: {note:'instrumented_total_ms is NOT total extension time', not_counted:NOT_COUNTED},
      note: 'wall-clock gaps between segments include page load and are not attributed to the extension'
    };
  }

  /* Phases of one attempt, from its own marks (one page, one clock). Each phase runs from the previous milestone
     to the next one reached; an attempt that stopped early simply has fewer phases. Page load before the content
     script started is reported separately as boot_ms (from the page's navigation start). */
  function phases(snap, bootMs){
    const m = snap && Array.isArray(snap.marks) ? snap.marks : [];
    const at = (name, pred) => { const x = m.find(k => k.name === name && (!pred || pred(k.meta || {}))); return x ? x.at : null; };
    const start = at('run_started'); if (start === null) return null;
    const points = [['train', at('class_checked')], ['map', at('seat_map_ready')], ['coach', at('plan_ready')],
      ['seats', at('selection_confirmed')], ['continue', at('action_dispatched_at', x => x.action === 'continue_purchase')]];
    const items = []; let prev = start;
    for (const [key, t] of points) { if (t === null) break; items.push({key, ms:+(t - prev).toFixed(1)}); prev = t; }
    return {boot_ms: Number.isFinite(bootMs) ? +bootMs.toFixed(1) : null, items,
      coach_switches: m.filter(k => k.name === 'action_dispatched_at' && k.meta?.action === 'select_coach').length,
      choices_checked: Math.max(1, m.filter(k => k.name === 'target_started').length),
      // Live Watch: time spent watching an open map in place (from watch_started to its hit or end), if any.
      watch_ms: (() => { const s = at('watch_started'), e = m.find(k => k.name === 'watch_hit' || k.name === 'watch_ended'); return s !== null && e ? +(e.at - s).toFixed(1) : null; })(),
      total_ms: +(m[m.length-1].at - start).toFixed(1), complete: points.every(p => p[1] !== null)};
  }

  const api = {create, noop, percentile, stitch, phases, OUTCOMES, NOT_COUNTED};
  root.RRTiming = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

