// Build B · Performance page — deep links, analytics and start-up. Plain scripts sharing one scope,
// loaded in order by index.html; see web/README.md.
/* ---------- deep-link + analytics (mirrors live macro CC_CHART_SHARE_URL convention) ---------- */
const METRIC_SHORT={dq_60plus_pct:'dq60',dq_31_60_pct:'dq3059',dq_30plus_pct:'dq30',cnl_ratio:'loss',repo_rate:'repo',recovery_rate:'recov',rv_gl_cum_ratio:'resid',turn_in_ratio:'turnin'};
function serializeState(){
  const p=new URLSearchParams();
  p.set('ac',assetClass); p.set('sel',selected.join(','));
  if(metric)p.set('m',metric);
  p.set('view',mode);
  if(output!=='chart')p.set('out',output);
  if(range&&range!=='all')p.set('range',range);
  if(mode==='vintage'&&vint!=='10')p.set('vint',vint);
  if(focusOn())p.set('deal',dealFocus);
  if(macroId)p.set('macro',macroId);
  if(pools!=='all')p.set('pools',pools);
  if(transform!=='rate')p.set('transform',transform);   // the Explorer's own name and values
  if(metric==='recovery_rate'){ if(recWin!=='12')p.set('win',recWin); if(recView!=='time')p.set('rview',recView); }
  return p;
}
window.CC_CHART_SHARE_URL=function(){   // explicit Copy-link only; never writes the address bar (can't affect rendering)
  try{ let base=(window.CC_CHART_META&&window.CC_CHART_META.url)||(location.origin+location.pathname);
    return base.split('#')[0].split('?')[0]+'?'+serializeState().toString();
  }catch(e){ return (window.CC_CHART_META&&window.CC_CHART_META.url)||location.href; }
};
function applyState(){   // restore a shared view from ?params on load
  const q=new URLSearchParams(location.search);
  const ac=q.get('ac'); if(ac==='loan'||ac==='lease')assetClass=ac;
  const inClass=t=>{const a=AVAIL.find(x=>x.t===t);return a&&a.asset===assetClass;};
  const sel=(q.get('sel')||'').split(',').map(s=>s.trim()).filter(inClass);
  if(sel.length)selected=sel; else if(!inClass(selected[0]))selected=[CLASS_DEFAULT[assetClass]];
  const m=q.get('m'); if(m&&(METRIC_META[m]||m==='deals'))metric=m;
  if((metric==='repo_rate'||metric==='recovery_rate')&&assetClass==='lease') metric='dq_60plus_pct';   // a tab of the other asset class
  if(q.get('win')==='6')recWin='6';
  const rvw=q.get('rview'); if(rvw==='ltv'||rvw==='veh')recView=rvw;
  if((metric==='rv_gl_cum_ratio'||metric==='turn_in_ratio')&&assetClass==='loan') metric='dq_60plus_pct';
  if(metric==='deals'&&selected.length>1)selected=[selected[0]];   // Deals describes one shelf
  if(metric==='deals'&&isAll(selected[0]))metric='dq_60plus_pct';  // ... and All Issuers has none
  const v=q.get('view'); if(v==='vintage'||v==='calendar')mode=v;
  const o=q.get('out'); if(o==='table'||o==='seasonal'||o==='chart')output=o;
  const r=q.get('range'); if(r)range=r;
  const vt=q.get('vint'); if(vt&&/^(5|10|all|\d{4}-\d{4})$/.test(vt))vint=vt;
  const df=q.get('deal'); if(df&&/^[A-Za-z0-9-]{1,16}$/.test(df))dealFocus=df;
  const mc=q.get('macro'); if(mc)macroId=mc;
  if(q.get('pools')==='seasoned')pools='seasoned';
  const xf=q.get('transform'); if(xf==='yoy-delta'||xf==='yoy-pct')transform=xf;
  document.querySelectorAll('#assetseg button').forEach(x=>x.classList.toggle('on',x.dataset.asset===assetClass));
  document.querySelectorAll('.mtabs button').forEach(x=>x.classList.toggle('on',x.dataset.metric===metric));
  document.querySelectorAll('#modeseg button').forEach(x=>x.classList.toggle('on',x.dataset.mode===mode));
  document.querySelectorAll('#outseg button').forEach(x=>x.classList.toggle('on',x.dataset.out===output));
  syncDqSeg();
  const mm=METRIC_META[metric]; el('dqctl').style.display=(mm&&mm.dq)?'':'none';
}
let _cvT=null;
function countView(){   // light GoatCounter granularity: one virtual pageview per meaningful view (guarded + debounced)
  clearTimeout(_cvT);
  _cvT=setTimeout(()=>{ if(!(window.goatcounter&&window.goatcounter.count))return;
    const ms=METRIC_SHORT[metric]||'other', primary=selected[0]||'-';
    try{ window.goatcounter.count({path:`/auto/performance/${assetClass}/${ms}/${primary}`,
      title:`Performance — ${lab(primary)} · ${metricTitle()}`, event:false}); }catch(e){} },600);
}

// A shelf page's Deals table is behind the Deals tab, as on the app (2026-12-21): a page rendered before then
// shows it, so it is put away before the data arrive; a ?m=deals link opens it again below.
if(shelfPage()) el('dealsPanel').hidden=true;
Promise.all([fetch('data/shelves.json?t='+Date.now()).then(r=>r.json()), loadFiles()]).then(([shelves])=>{
  AVAIL.push(...shelves);
  if(window.BB_PRESET){ assetClass=window.BB_PRESET.ac; selected=[window.BB_PRESET.sel]; }
  applyState(); syncTabs(); tellFrameAsset();   // a deep link may open the other asset class
  // Macro overlay list: fetched after the deep link is applied, so a shared
  // ?macro= view selects its series whichever script loads first.
  fetch(dataUrl('macro.json')).then(r=>r.json()).then(m=>{ MACRO=m;
    el('macrosel').innerHTML='<option value="">＋ overlay</option>'+m.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('');
    if(macroId){ el('macrosel').value=macroId; el('macrosel').classList.add('on'); renderChart(); } }).catch(()=>{});
  buildIssPanel();
  return refresh();
}).then(()=>{ loadSponsors();   // the sponsor line: the Lenders build's file, after the view is up
  if(metric==='deals'){ showLens('deals'); syncBasisBar(); } countView(); });

/* ---------- the Overview's threshold (stage 4, 2026-12-02) ----------
   A deal's row in the Overview may carry a threshold (an email when a figure crosses a value). The Overview
   tells this page the rule; while the chart is that deal's own curve of that figure (?deal=, by deal age) the
   kit draws a line at the value, and a drag of its handle is told back. Nothing is kept here. */
let refRule=null, refKind=null;
const REF_METRIC={cnl:'cnl_ratio', dq60:'dq_60plus_pct', dq30:'dq_30plus_pct', repo:'repo_rate'};
function drawRef(){
  const box=el('chart'); if(!box) return;
  // a deal's line is on the deal's own curve; an issuer's or a sector's (a row's own level, 2026-12-05) on its time series
  const where=refKind && refKind!=='deal' ? mode==='calendar' : focusOn();
  const on=refRule && where && REF_METRIC[refRule.metric]===metric && output==='chart' && isFinite(+refRule.value);
  refLine(box, on ? {value:+refRule.value/100, step:0.0005, text:v=>'Your threshold \u00b7 '+(v*100).toFixed(2)+'%',
    onSet:v=>{ refRule={...refRule, value:+(v*100).toFixed(2)};
      try{ window.parent.postMessage({type:'ccm-refline-set', value:refRule.value}, location.origin); }catch(e){} }} : null);
}
window.addEventListener('message',e=>{ if(e.origin!==location.origin || !e.data || e.data.type!=='ccm-refline') return; refRule=e.data.rule||null; refKind=e.data.kind||null; drawRef(); });
document.addEventListener('ccm-chart-drawn',drawRef);
