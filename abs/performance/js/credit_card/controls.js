// Credit Card page — trust picker, tabs and controls on the kit. Plain scripts sharing one
// scope, loaded in order by credit_card.html; see web/README.md.
/* ---------- selector ---------- */
// Deals describes one trust; the charts compare several.
const issMulti = () => metric !== 'deals';
let _setAside = null;
function fitSelectionToView(){
  if(!issMulti() && selected.length>1){ _setAside = selected.slice(1); selected = [selected[0]]; }
  else if(issMulti() && _setAside && selected.length===1){
    selected = [selected[0], ..._setAside.filter(t=>t!==selected[0] && AVAIL.some(a=>a.t===t))];
    _setAside = null;
  }
}
const PICK = kitPicker({btn:'issbtn', panel:'isspanel', wrap:'isswrap', followKey:a=>'trust:'+a.t, placeholder:'Select trusts ▾',
  options:()=>AVAIL.slice().sort((x,y)=>isAll(x.t)?-1:isAll(y.t)?1:x.label.localeCompare(y.label))   // one list; a trust no longer reporting carries `ended`
                .map(a=>({...a, off:!issMulti()&&(isAll(a.t)||!!a.ended),
                          offTitle:isAll(a.t)?'All Trusts has no series of its own':'No longer reporting; no SEC-registered series on file'})),
  multi:issMulti,
  hint:()=>issMulti() ? '' : 'Deals describes one trust at a time',
  get:()=>selected, set:v=>{ selected=v; },
  onChange:why=>{ refresh(); if(why==='pick') countView(); }});
function updateIssBtn(){ PICK.updateBtn();   // then, under the look, the lead trust as the page's heading and the rest as chips
  lookHeading({names:selected.map(headName), keys:selected, multi:issMulti(), color:seriesColorOf, kind:'trust'}); }
function buildIssPanel(){ PICK.build(); }
function closeAdd(){ PICK.close(); }

async function refresh(){ fitSelectionToView(); await ensure(selected); enforceSingleIssuerViews(); updateIssBtn(); syncTabs(); renderSubject(); renderChart(); }
window.sel=t=>{ if(!selected.includes(t))selected.push(t); buildIssPanel(); refresh(); countView(); };
window.unsel=t=>{ if(selected.length<2)return; selected=selected.filter(x=>x!==t); buildIssPanel(); refresh(); };
window.makeSubject=t=>{ selected=[t,...selected.filter(x=>x!==t)]; buildIssPanel(); refresh(); };
function syncTabs(){
  document.querySelectorAll('.mtabs button').forEach(x=>x.classList.toggle('on',x.dataset.tab===tabOf()));
  // Deals describes one trust; with All Trusts leading the tab opens the sector's newest deals
  // (kit sectorDeals; the tab was greyed out here until 2026-12-01).
  const dt=document.querySelector('.mtabs button[data-tab="deals"]');
  if(dt) dt.title=isAll(selected[0])?'The newest credit card deals and their presale reports':'';
  syncDqSeg();
}
document.querySelectorAll('.mtabs button').forEach(b=>b.onclick=()=>{
  const tab=b.dataset.tab;
  if(tab==='deals' && isAll(selected[0])){ sectorDeals('Credit Card'); return; }
  if(tab==='deals'){ metric='deals'; syncTabs(); fitSelectionToView(); buildIssPanel(); updateIssBtn(); showLens('deals'); return; }
  // a tab remembers its last bucket / measure
  if(tabOf()!==tab) metric = TAB_DEFAULT[tab];
  syncTabs(); fitSelectionToView(); buildIssPanel(); updateIssBtn(); renderSubject(); showLens('chart'); countView();});
function syncDqSeg(){ document.querySelectorAll('#dqseg button').forEach(x=>x.classList.toggle('on', x.dataset.dq===metric));
  document.querySelectorAll('#xsseg button').forEach(x=>x.classList.toggle('on', x.dataset.xs===metric)); }
document.querySelectorAll('#xsseg button').forEach(b=>b.onclick=()=>{ metric=b.dataset.xs; syncDqSeg(); renderChart(); countView(); });
document.querySelectorAll('#dqseg button').forEach(b=>b.onclick=()=>{ metric=b.dataset.dq; syncDqSeg(); renderChart(); countView(); });
document.querySelectorAll('#outseg button').forEach(b=>b.onclick=()=>setOutput(b.dataset.out));
document.querySelectorAll('#xfseg button').forEach(b=>b.onclick=()=>{ transform=b.dataset.transform; renderChart(); });
let _rz, _rzW=window.innerWidth; addEventListener('resize',()=>{ clearTimeout(_rz); _rz=setTimeout(()=>{
  const changed = applyViewMode();
  if(isPhone() && !changed && window.innerWidth===_rzW) return;
  _rzW=window.innerWidth;
  if(!SHELVES[selected[0]]) return;       // resized before the trust's data has come (as the performance page, 2026-12-02): its arrival draws
  if(!el('perfPanel').hidden) renderChart();
}, 180); });
el('macrosel').onchange=e=>{ if(multiIssuer()){ e.target.value=''; toast('Macro overlay is for one trust at a time — select a single trust to use it.'); return; }
  macroId=e.target.value||null; el('macrosel').classList.toggle('on',!!macroId); renderChart(); };
if(window.ccmFrame) ccmFrame.setActive('abs-credit-card');
