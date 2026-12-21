// Credit Card page — context line and Deals (series) table. Plain scripts sharing one scope,
// loaded in order by credit_card.html; see web/README.md.
// How current the subject's data are, for a phone's caption (the kit's capText).
window.kitThrough=()=>{ const d=SHELVES[selected[0]]; const s=(d&&d.snapshot)||{}; return s.through ? 'through '+fmtMonth(s.through) : ''; };
function renderCtx(){
  const d=SHELVES[selected[0]]; if(!d) return; const s=d.snapshot||{};
  const through = `reports through <b>${fmtMonth(s.through)}</b>`;
  const more = selected.length>1 ? ` &middot; +${selected.length-1} comparison${selected.length>2?'s':''} on the chart` : '';
  if(isAll(d.ticker)){
    el('ctxline').innerHTML=`Every reporting trust, weighted by receivables &middot; ${through}${more}`;
    return;
  }
  if(d.earlier){     // a trust no longer reporting (src/metrics/cc_history.EARLIER): its span, not a series count
    el('ctxline').innerHTML=[`no longer reporting &middot; reported <b>${fmtMonth(s.since)}</b> to <b>${fmtMonth(s.through)}</b>`,
      s.balance!=null ? `receivables <b>${money(s.balance)}</b> at its last report` : '', more.replace(/^ &middot; /,'')]
      .filter(Boolean).join(' &middot; ');
    return;
  }
  el('ctxline').innerHTML=[
      s.balance!=null ? `receivables <b>${money(s.balance)}</b>` : '',
      `${s.n_active} series outstanding`, s.n_matured ? `${s.n_matured} matured` : '',
      through, more.replace(/^ &middot; /,'')
    ].filter(Boolean).join(' &middot; ');
}
function renderSubject(){
  const d=SHELVES[selected[0]];
  syncShelfIntro(metric==='deals'?'deals':'chart');   // the kit's: a trust page's figures box follows the subject
  renderCtx(); renderSponsor();
  el('dealsubj').textContent=isAll(d.ticker)?'':'— '+d.ticker+' (subject)'; renderDeals();
}
// The Deals table has one renderer — src/workflows/cc/render_trust_pages.py —
// which writes it as a fragment (data/<T>.deals.html). A static trust page
// embeds it; this page fetches it. Both show the same table, always.
const _frag={};
async function renderDeals(){
  const sh=SHELVES[selected[0]], t=sh.ticker, box=el('dealsbody');
  if(!(window.BB_PRESET&&window.BB_PRESET.static&&window.BB_PRESET.sel===t&&box.querySelector('.deals-block'))){
    if(!_frag[t]){ try{ _frag[t]=await (await fetch(dataUrl(t+'.deals.html'))).text(); }
                   catch(e){ _frag[t]='<div class="note">Series table unavailable.</div>'; } }
    box.innerHTML=_frag[t];
  }
  const blk=box.querySelector('.deals-block'); el('ndeals').textContent=blk?blk.dataset.ndeals:'';
  const sw=box.querySelector('.sw'); if(sw)sw.onclick=e=>{e.preventDefault();const rs=box.querySelectorAll('.woundrow');const shw=rs[0].style.display==='none';rs.forEach(r=>r.style.display=shw?'':'none');sw.textContent=(shw?'Hide ':'Show ')+rs.length+' matured'+(shw?' ▴':' ▾');};
}
