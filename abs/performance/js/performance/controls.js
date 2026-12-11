// Build B · Performance page — issuer picker, tabs and controls. Plain scripts sharing one scope,
// loaded in order by index.html; see web/README.md.
/* ---------- selector ---------- */
function classAvail(){ return AVAIL.filter(a=>a.asset===assetClass); }

/* Issuer picker — the live site's pattern: a button that summarises the
   selection, and a panel of checkboxes. Replaces the chip row, whose standing
   "Compare:" label described something that is only a comparison once a second
   issuer exists.

   Build B keeps a concept the live loss picker does not: selected[0] is the
   SUBJECT, and the KPI band, the Deals lens and the chart title all key off it.
   So the panel marks the subject with a star and lets a checked issuer be
   promoted, rather than treating every selection as equal.

   Single vs multiple is decided by the view, as on the Explorer: Deals and
   vintage curves describe one shelf, so there the picker takes one issuer
   (checking replaces the selection); time series compares several. */
// Vintage curves asked for while All Issuers is the subject (the phone's basis switch): the
// picker opens in one-issuer mode and the pick lands on that issuer's vintage curves.
let _pendingVintage = false;
const issMulti = () => metric !== 'deals' && mode !== 'vintage' && !_pendingVintage;
// Going to a one-issuer view keeps the subject and sets the others aside;
// coming back to time series restores them, so a comparison is not lost by
// glancing at one shelf's vintages.
let _setAside = null;
function fitSelectionToView(){
  if(!issMulti() && selected.length>1){
    // The view takes one issuer. The market line is not one (it has delinquency alone), so with All Issuers
    // leading a comparison the first real issuer is the subject: Losses pressed on "All, Santander" used to
    // keep All and say it has no losses (2026-12-02, the watchlist's issuer rows open on that comparison).
    const subj = isAll(selected[0]) ? (selected.find(t=>!isAll(t)) || selected[0]) : selected[0];
    _setAside = selected.filter(t=>t!==subj); selected = [subj];
  }
  else if(issMulti() && _setAside && selected.length===1){
    selected = [selected[0], ..._setAside.filter(t=>t!==selected[0] && AVAIL.some(a=>a.t===t && a.asset===assetClass))];
    _setAside = null;
  }
}

// An earlier issuer (no shelf of its own today; loss_history) carries its years: 'Triad (2002–2007)'.
const issText=a=>a.label+(a.years?` (${a.years})`:'')+(a.retired?' (retired)':'');
const isHist=t=>!!(AVAIL.find(a=>a.t===t)||{}).historical;
const isPort=t=>!!(AVAIL.find(a=>a.t===t)||{}).portfolio;
function updateIssBtn(){
  const parts = selected.map(t=>issText(AVAIL.find(x=>x.t===t)||{label:t}));
  const b = el('issbtn');
  // The exhibit look: the lead issuer is the page's heading and opens the list; the issuers it is
  // compared with are chips beside it, each removed with its own cross (renderCompare).
  if(LOOK() && parts.length){
    b.innerHTML = `<span class="xlead">${esc(parts[0])}</span><span class="xmore">${parts.length>1 ? ', +'+(parts.length-1)+' more' : ''}</span>`
      + '<span class="xchev" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg></span>';
    b.setAttribute('aria-label', (issMulti() ? 'Issuers: ' : 'Issuer: ') + parts.join(', ') + '. Change');
    renderCompare(); return;
  }
  if(!parts.length)        b.textContent = 'Select issuers \u25be';
  else if(parts.length<=2) b.textContent = parts.join(', ') + ' \u25be';
  else                     b.textContent = parts[0] + ', +' + (parts.length-1) + ' more \u25be';
}

function renderCompare(){
  let box = el('xcmp');
  if(!box){ box=document.createElement('div'); box.id='xcmp'; box.className='xcmp'; el('isswrap').insertAdjacentElement('afterend', box);
    box.addEventListener('click', e=>{ const x=e.target.closest('.xcx'), add=e.target.closest('.xadd');
      if(x){ window.unsel(x.dataset.tk); updateIssBtn(); }
      else if(add){ e.stopPropagation(); el('issbtn').click(); } }); }
  if(!issMulti()){ box.innerHTML=''; return; }   // curves by deal age and Deals are one issuer at a time
  const rest = selected.slice(1);
  box.innerHTML = (rest.length ? '<span class="xvs">compared with</span>' : '')
    + rest.map(t=>{ const n=issText(AVAIL.find(x=>x.t===t)||{label:t});
        return `<span class="xchip"><i style="background:${seriesColorOf(t)}"></i>${esc(n)}<button type="button" class="xcx" data-tk="${esc(t)}" aria-label="Remove ${esc(n)}" title="Remove">\u00d7</button></span>`; }).join('')
    + '<button type="button" class="xadd" aria-label="Compare with another issuer">+ Compare</button>';
}

function buildIssPanel(){
  const panel = el('isspanel');
  const opts = classAvail().sort((x,y)=>(!!x.group-!!y.group)||x.label.localeCompare(y.label));   // earlier issuers last, under their heading
  let groupShown=null;
  panel.innerHTML = '';
  if(!issMulti()){
    const h=document.createElement('div'); h.className='mss-hint';
    h.textContent = _pendingVintage  ? 'Vintage curves are one issuer at a time \u2014 pick an issuer to see each of its deals by age'
                  : metric==='deals' ? 'Deals describes one shelf at a time'
                                     : 'Vintage curves show one issuer — use Time series to compare';
    panel.appendChild(h);
  }
  for(const a of opts){
    if(a.group && a.group!==groupShown){ const g=document.createElement('div'); g.className='mss-hint mss-group'; g.textContent=a.group; panel.appendChild(g); groupShown=a.group; }
    const lbl=document.createElement('label');
    const cb=document.createElement('input');
    cb.type = issMulti() ? 'checkbox' : 'radio';
    cb.name = 'issPick'; cb.value=a.t; cb.checked = selected.includes(a.t);
    if(!issMulti() && isAll(a.t)){ cb.disabled=true; lbl.classList.add('off'); lbl.title='All Issuers has no deals of its own'; }
    if(issMulti() && a.historical){ cb.disabled=true; lbl.classList.add('off'); lbl.title='Loss curves by deal age only: there is no monthly series to compare'; }
    cb.addEventListener('change', ()=>{
      if(!issMulti()){ selected=[a.t]; }
      else if(cb.checked){ if(!selected.includes(a.t)) selected.push(a.t); }
      else {
        if(selected.length<2){ cb.checked=true; return; }   // never empty
        selected = selected.filter(x=>x!==a.t);
      }
      if(_pendingVintage){ _pendingVintage=false; setMode('vintage'); closeAdd(); if(TILE_BOX) tileControls(false); refresh(); countView(); return; }
      buildIssPanel(); updateIssBtn(); refresh(); countView();
    });
    lbl.appendChild(cb);
    lbl.appendChild(document.createTextNode(' '+issText(a)));
    if(issMulti() && selected.includes(a.t)){
      const st=document.createElement('span');
      const isSubj = selected[0]===a.t;
      st.className='mss-star'+(isSubj?' on':'');
      st.textContent='\u2605';
      st.title = isSubj ? 'Subject' : 'Make subject';
      if(!isSubj) st.onclick=(e)=>{ e.preventDefault(); e.stopPropagation();
        selected=[a.t,...selected.filter(x=>x!==a.t)];
        buildIssPanel(); updateIssBtn(); refresh(); };
      lbl.appendChild(st);
    }
    panel.appendChild(lbl);
    if(!isAll(a.t)) followMark(lbl, 'shelf:'+a.t);     // "Follow": the issuer into My Portfolio (the kit; only what the feed lists)
  }
}
function closeAdd(){ el('isspanel').classList.remove('open'); _pendingVintage=false; }
const dealsTab=()=>document.querySelector('.mtabs button[data-metric="deals"]');
// All Issuers has no deals of its own: with it leading, Deals means the sector's deals, newest
// first (kit sectorDeals: the Issuance page set to this sector, or the Overview's Deals pane).
// With one issuer leading the tab is that issuer's deals, as before. (Until 2026-12-01 the tab
// asked for an issuer here.)
const sectorName=()=>assetClass==='lease'?'Auto Lease':'Auto Loan';

async function refresh(){ fitSelectionToView(); await ensure(selected); enforceSingleIssuerViews(); updateIssBtn(); syncTabs(); renderSubject(); renderChart();
}
window.sel=t=>{ if(!selected.includes(t))selected.push(t); buildIssPanel(); refresh(); countView(); };
window.unsel=t=>{ if(selected.length<2)return; selected=selected.filter(x=>x!==t); buildIssPanel(); refresh(); };
window.makeSubject=t=>{ selected=[t,...selected.filter(x=>x!==t)]; buildIssPanel(); refresh(); };
el('issbtn').onclick=e=>{ e.stopPropagation(); if(el('isspanel').classList.contains('open')) closeAdd(); else { buildIssPanel(); el('isspanel').classList.add('open'); } };
document.addEventListener('keydown', e=>{ if(e.key==='Escape' && el('isspanel').classList.contains('open')){ closeAdd(); el('issbtn').focus(); } });   // Escape closes, focus returns to the button
document.addEventListener('click',e=>{ if(!e.target.closest('#isswrap')) closeAdd(); });
// Auto Loan and Auto Lease are both this page; the frame's highlight and
// breadcrumb follow the Loans | Leases toggle. The address follows too, by the
// kit's general rule (syncAddress: the address is the view).
function tellFrameAsset(){
  if(window.ccmFrame) ccmFrame.setActive(assetClass==='lease' ? 'abs-auto-lease' : 'abs-auto');
}
// Tabs that belong to one asset class (Repossessions: loan; Residuals: lease).
function syncTabs(){ document.querySelectorAll('.mtabs button[data-asset]').forEach(b=>{ b.hidden=b.dataset.asset!==assetClass; });
  // Deals describes one shelf; with All Issuers leading the tab opens the sector's newest deals.
  const dt=dealsTab();
  if(dt) dt.title=isAll(selected[0])?`The newest ${sectorName().toLowerCase()} deals and their presale reports`:'';
  // An earlier issuer has loss curves only (and its deals, unless it is a whole-portfolio set of originations).
  const h=isHist(selected[0]), pf=isPort(selected[0]);
  document.querySelectorAll('.mtabs button[data-metric]').forEach(b=>{
    const m=b.dataset.metric, own=!b.dataset.asset||b.dataset.asset===assetClass;
    b.hidden=!own || (h && m!=='cnl_ratio' && (m!=='deals'||pf)); });
  if(h && metric!=='cnl_ratio' && (metric!=='deals'||pf)){ metric='cnl_ratio'; mode='vintage';
    el('dqctl').style.display='none'; if(SHELVES[selected[0]]) showLens('chart');   // as the Losses tab's own click does (once the shelf has loaded)
    document.querySelectorAll('.mtabs button').forEach(b=>b.classList.toggle('on',b.dataset.metric==='cnl_ratio'));
    document.querySelectorAll('#modeseg button').forEach(b=>b.classList.toggle('on',b.dataset.mode==='vintage')); } }
document.querySelectorAll('#assetseg button').forEach(b=>b.onclick=()=>{
  if(b.dataset.asset===assetClass)return;
  document.querySelectorAll('#assetseg button').forEach(x=>x.classList.remove('on'));b.classList.add('on');
  assetClass=b.dataset.asset; selected=[CLASS_DEFAULT[assetClass]]; syncTabs(); tellFrameAsset();
  const cur=document.querySelector('.mtabs button.on'); if(cur&&cur.hidden){ document.querySelector('.mtabs button[data-metric="dq_60plus_pct"]').click(); }
  closeAdd(); buildIssPanel(); refresh(); countView();
});

document.querySelectorAll('.mtabs button').forEach(b=>b.onclick=e=>{
  if(b.dataset.metric==='deals' && isAll(selected[0])){ sectorDeals(sectorName()); return; }   // the sector's deals, not one shelf's
  document.querySelectorAll('.mtabs button').forEach(x=>x.classList.remove('on'));b.classList.add('on');metric=b.dataset.metric;
  // Deals describes one shelf, the charts can compare several — the picker
  // changes between radio and checkbox with the lens, so it offers only what
  // the current view can actually use.
  if(metric==='deals'){ fitSelectionToView(); buildIssPanel(); updateIssBtn(); showLens('deals'); syncBasisBar(); return; }
  const m=METRIC_META[metric]; if(m)setMode(m.mode); el('dqctl').style.display=(m&&m.dq)?'':'none'; syncDqSeg();
  fitSelectionToView(); buildIssPanel(); updateIssBtn(); renderSubject(); showLens('chart'); countView();});
function syncDqSeg(){ document.querySelectorAll('#dqseg button').forEach(x=>x.classList.toggle('on', x.dataset.dq===metric)); }
document.querySelectorAll('#dqseg button').forEach(b=>b.onclick=()=>{ metric=b.dataset.dq; syncDqSeg(); renderChart(); });
document.querySelectorAll('#modeseg button').forEach(b=>b.onclick=()=>{
  if(b.dataset.mode==='vintage'&&(isRepo()||isRecov()))return;   // calendar rates; no per-deal vintage curve
  if(b.dataset.mode==='calendar'&&isHist(selected[0]))return;   // an earlier issuer: curves by deal age only
  setMode(b.dataset.mode); refresh(); countView();});
document.querySelectorAll('#outseg button').forEach(b=>b.onclick=()=>setOutput(b.dataset.out));
// The phone's basis switch, on the page under the measure tabs (2026-11-29): behind the gear, a
// reader never learned vintage curves exist. It drives the same view as #modeseg, which stays in
// the controls (and on a desktop, where the CSS draws only it). Made here, not in the page's
// markup, so a page rendered before it has it too. Vintage curves on All Issuers ask for an issuer.
(function(){
  const tabs=document.querySelector('.mtabs'); if(!tabs || el('basisbar')) return;
  const bar=document.createElement('div'); bar.className='basisbar'; bar.id='basisbar'; bar.hidden=true;
  bar.setAttribute('role','group'); bar.setAttribute('aria-label','Basis');
  bar.innerHTML='<button type="button" data-mode="calendar">Time series</button><button type="button" data-mode="vintage">Vintage curves</button>';
  tabs.after(bar);
})();
document.querySelectorAll('#basisbar button').forEach(b=>b.onclick=e=>{
  if(b.getAttribute('aria-disabled')==='true') return;
  if(b.dataset.mode===mode) return;
  if(b.dataset.mode==='vintage' && anyAll()){
    e.stopPropagation(); _pendingVintage=true; buildIssPanel();
    openPicker(); return;
  }
  const twin=document.querySelector('#modeseg button[data-mode="'+b.dataset.mode+'"]'); if(twin) twin.click();
});
function syncBasisBar(){
  const bar=el('basisbar'); if(!bar) return;
  // nothing to switch: Repossessions and Recoveries are calendar rates, Deals is a table, the year overlay has no basis
  bar.hidden = isRepo() || isRecov() || metric==='deals' || output==='seasonal';
  bar.querySelectorAll('button').forEach(b=>{
    b.classList.toggle('on', b.dataset.mode===mode);
    b.setAttribute('aria-pressed', String(b.dataset.mode===mode));
    const off = b.dataset.mode==='calendar' && isHist(selected[0]);     // an earlier issuer: curves by deal age only
    b.setAttribute('aria-disabled', String(off)); b.title = off ? 'Loss curves by deal age only for an earlier issuer' : '';
  });
}
document.querySelectorAll('#recwinseg button').forEach(b=>b.onclick=()=>{ recWin=b.dataset.win; renderChart(); countView(); });
document.querySelectorAll('#recviewseg button').forEach(b=>b.onclick=()=>{ recView=b.dataset.rview; renderChart(); countView(); });
document.querySelectorAll('#poolseg button').forEach(b=>b.onclick=()=>{ pools=b.dataset.pools; renderChart(); });
document.querySelectorAll('#xfseg button').forEach(b=>b.onclick=()=>{ transform=b.dataset.transform; renderChart(); });
// Redraw on resize — height is derived from the window. On a phone, Safari's
// address bar showing and hiding while scrolling resizes the window's HEIGHT
// only; redrawing then made the chart jump, so a phone redraws only when the
// width changes (rotation).
let _rz, _rzW=window.innerWidth; addEventListener('resize',()=>{ clearTimeout(_rz); _rz=setTimeout(()=>{
  const changed = applyViewMode();
  if(isPhone() && !changed && window.innerWidth===_rzW) return;
  _rzW=window.innerWidth;
  // a pane resized while its issuer's data is still on the way (the Overview's List / Grid switch pressed as the page
  // opens, 2026-12-02): there is nothing to draw yet, and the data's arrival draws at the new size
  if(!SHELVES[selected[0]]) return;
  if(!el('perfPanel').hidden) renderChart();
}, 180); });
el('macrosel').onchange=e=>{ if(multiIssuer()){ e.target.value=''; toast('Macro overlay is for one issuer at a time — select a single issuer to use it.'); return; }
  macroId=e.target.value||null; el('macrosel').classList.toggle('on',!!macroId); renderChart(); };

