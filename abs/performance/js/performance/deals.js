// Build B · Performance page — context line and Deals table. Plain scripts sharing one scope,
// loaded in order by index.html; see web/README.md.
/* ---------- subject sections ---------- */
// A deal's life stage (active / new / wound) is decided once, in
// src/metrics/deal_status.py; the context line and the Deals table both read it.
const dealState=dl=>dl.state;
function dealCounts(sh){ const n={active:0,new:0,wound:0}; (sh.deals||[]).forEach(d=>n[dealState(d)]++); return n; }
function renderCtx(){
  const d=SHELVES[selected[0]]; if(!d) return; const ps=d.pool_snapshot||{};
  // Provenance only. The identity is already stated twice above — in the
  // picker and in the chart title — and the servicer lives on the presale
  // report, which is one click away from the Deals lens. "Data through" is
  // the newest period of whichever source the current lens draws from.
  const through = useAbsee()
    ? `loan tape through <b>${fmtMonth(ps.absee_through)}</b>`
    : `data through <b>${fmtMonth(ps.data_through||ps.as_of)}</b>` + (ps.as_of?` (reported ${fmtDate(ps.as_of)})`:'');
  // No count of issuers (2026-12-11): the set changes over the years the line covers, so one number describes no
  // month but its own. The hover box gives the count behind each point.
  if(isAll(d.ticker)){   // the market series: shelves, not deals
    el('ctxline').innerHTML=`Every reporting issuer, ${assetClass==='lease'?'leases':'loans'} added together &middot; ${through}`
      + (selected.length>1?` &middot; +${selected.length-1} comparison${selected.length>2?'s':''} on the chart`:'');
    return;
  }
  const n=dealCounts(d);
  // an earlier issuer: its deals, all wound down; a whole-portfolio set: origination years, not deals
  if(d.portfolio || d.historical){ el('ctxline').innerHTML=`${(d.deals||[]).length} ${d.portfolio?'origination years':'deals'} &middot; ${through}`; return; }
  el('ctxline').innerHTML=[
      `${n.active} active deal${n.active===1?'':'s'}`,
      n.new?`${n.new} awaiting first report`:'',
      `${n.wound} wound down`,
      through,
      selected.length>1?`+${selected.length-1} comparison${selected.length>2?'s':''} on the chart`:''
    ].filter(Boolean).join(' &middot; ');
}
// How current the subject's data are, for a phone's caption (the kit's capText): the same
// date the context line gives, which a phone does not show.
window.kitThrough=()=>{ const d=SHELVES[selected[0]]; if(!d) return ''; const ps=d.pool_snapshot||{};
  const m=useAbsee() ? ps.absee_through : (ps.data_through||ps.as_of); return m ? 'through '+fmtMonth(m) : ''; };
// The servicer report's date, for a phone's "Source & notes" (the context line carries it elsewhere).
window.kitReported=()=>{ const d=SHELVES[selected[0]]; const ps=(d&&d.pool_snapshot)||{};
  return !useAbsee() && ps.as_of ? 'Servicer reports as of '+fmtDate(ps.as_of)+'.' : ''; };
function renderSubject(){
  const d=SHELVES[selected[0]];
  syncShelfIntro(metric==='deals'?'deals':'chart');   // the kit's: a shelf page's figures box follows the subject
  renderCtx(); renderSponsor();
  el('dealsubj').textContent=isAll(d.ticker)?'':'— '+d.ticker+' (subject)'; renderDeals();
}
// The Deals table has one renderer — src/workflows/sec/shelf_detail/render_pages.py —
// which writes it as a fragment (data/<T>.deals.html). A static shelf page
// embeds it; this page fetches it. Both show the same table, always.
const _frag={};
async function renderDeals(){
  const sh=SHELVES[selected[0]], t=sh.ticker, box=el('dealsbody');
  if(!(window.BB_PRESET&&window.BB_PRESET.static&&window.BB_PRESET.sel===t&&box.querySelector('.deals-block'))){
    if(!_frag[t]){ try{ _frag[t]=await (await fetch(dataUrl(t+'.deals.html'))).text(); }
                   catch(e){ _frag[t]='<div class="note">Deals table unavailable.</div>'; } }
    box.innerHTML=_frag[t];
  }
  const blk=box.querySelector('.deals-block'); el('ndeals').textContent=blk?blk.dataset.ndeals:'';
  const sw=box.querySelector('.sw'); if(sw)sw.onclick=e=>{e.preventDefault();const rs=box.querySelectorAll('.woundrow');const shw=rs[0].style.display==='none';rs.forEach(r=>r.style.display=shw?'':'none');sw.textContent=(shw?'Hide ':'Show ')+rs.length+' wound-down'+(shw?' ▴':' ▾');};
}
