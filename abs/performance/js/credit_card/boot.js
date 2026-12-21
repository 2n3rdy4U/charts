// Credit Card page — deep links, analytics and start-up. Plain scripts sharing one scope,
// loaded in order by credit_card.html; see web/README.md.
const METRIC_SHORT={dq_30plus:'dq30',dq_30_60:'dq3060',dq_61_90:'dq6190',dq_91_120:'dq91120',dq_120plus:'dq120',charge_off_rate:'co',payment_rate:'pr',portfolio_yield:'yld',excess_3mo:'xs3',excess_weakest:'xs1',trust_balance:'bal'};
function serializeState(){
  const p=new URLSearchParams();
  p.set('sel',selected.join(','));
  if(metric)p.set('m',metric);
  if(output!=='chart')p.set('out',output);
  if(range&&range!=='all')p.set('range',range);
  if(macroId)p.set('macro',macroId);
  if(transform!=='rate')p.set('transform',transform);
  return p;
}
window.CC_CHART_SHARE_URL=function(){   // explicit Copy-link only; never writes the address bar
  try{ let base=(window.CC_CHART_META&&window.CC_CHART_META.url)||(location.origin+location.pathname);
    return base.split('#')[0].split('?')[0]+'?'+serializeState().toString();
  }catch(e){ return (window.CC_CHART_META&&window.CC_CHART_META.url)||location.href; }
};
function applyState(){   // restore a shared view from ?params on load
  const q=new URLSearchParams(location.search);
  const known=t=>AVAIL.some(a=>a.t===t);
  const sel=(q.get('sel')||'').split(',').map(s=>s.trim()).filter(known);
  if(sel.length)selected=sel;
  // links from before 2026-10-31 name the old excess views: the 3-month average stands in for both
  const m={excess_trigger:'excess_3mo', excess_spread:'excess_3mo'}[q.get('m')]||q.get('m');
  if(m&&(METRIC_META[m]||m==='deals'))metric=m;
  if(metric==='deals'&&selected.length>1)selected=[selected[0]];
  if(metric==='deals'&&isAll(selected[0]))metric='dq_30plus';
  const o=q.get('out'); if(o==='table'||o==='seasonal'||o==='chart')output=o;
  const r=q.get('range'); if(r)range=r==='all'?'all':parseInt(r);
  const mc=q.get('macro'); if(mc)macroId=mc;
  const xf=q.get('transform'); if(xf==='yoy-delta'||xf==='yoy-pct')transform=xf;
  document.querySelectorAll('#outseg button').forEach(x=>x.classList.toggle('on',x.dataset.out===output));
}
let _cvT=null;
function countView(){
  clearTimeout(_cvT);
  _cvT=setTimeout(()=>{ if(!(window.goatcounter&&window.goatcounter.count))return;
    const ms=METRIC_SHORT[metric]||'other', primary=selected[0]||'-';
    try{ window.goatcounter.count({path:`/abs/credit-card/${ms}/${primary}`,
      title:`Credit Card — ${lab(primary)} · ${metricTitle()}`, event:false}); }catch(e){} },600);
}

// A trust page's Deals table is behind the Deals tab, as on the app (2026-12-21): a page rendered before then
// shows it, so it is put away before the data arrive; a ?m=deals link opens it again below.
if(shelfPage()) el('dealsPanel').hidden=true;
Promise.all([fetch('data/trusts.json?t='+Date.now()).then(r=>r.json()), loadFiles()]).then(([trusts])=>{
  AVAIL.push(...trusts);
  if(window.BB_PRESET){ selected=[window.BB_PRESET.sel]; }
  applyState(); syncTabs();
  fetch(dataUrl('macro.json')).then(r=>r.json()).then(m=>{ MACRO=m;
    el('macrosel').innerHTML='<option value="">＋ overlay</option>'+m.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('');
    if(macroId){ el('macrosel').value=macroId; el('macrosel').classList.add('on'); renderChart(); } }).catch(()=>{});
  buildIssPanel();
  return refresh();
}).then(()=>{ loadSponsors();   // the sponsor line: the Lenders build's file, after the view is up
  if(metric==='deals') showLens('deals'); countView(); });

/* ---------- the Watchlist's level (2026-12-05) ----------
   A trust's row, or the sector's, may carry a level (an email when a figure crosses a value). The Watchlist tells
   this page the level; while the chart is that figure the kit draws a line at the value, and a drag of its
   handle is told back. Nothing is kept here. (The performance page has had this for a deal since stage 4.) */
let refRule=null;
const REF_METRIC={co:'charge_off_rate', dq30:'dq_30plus', pay:'payment_rate', yield:'portfolio_yield', excess:'excess_3mo'};
function drawRef(){
  const box=el('chart'); if(!box) return;
  const on=refRule && REF_METRIC[refRule.metric]===metric && output==='chart' && isFinite(+refRule.value);
  refLine(box, on ? {value:+refRule.value/100, step:0.0005, text:v=>'Your threshold \u00b7 '+(v*100).toFixed(2)+'%',
    onSet:v=>{ refRule={...refRule, value:+(v*100).toFixed(2)};
      try{ window.parent.postMessage({type:'ccm-refline-set', value:refRule.value}, location.origin); }catch(e){} }} : null);
}
window.addEventListener('message',e=>{ if(e.origin!==location.origin || !e.data || e.data.type!=='ccm-refline') return; refRule=e.data.rule||null; drawRef(); });
document.addEventListener('ccm-chart-drawn',drawRef);
