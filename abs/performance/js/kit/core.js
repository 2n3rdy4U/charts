// Build B · page kit — what every performance page shares: the chart primitives
// (Vega-Lite config, hover, legend, axis, sizing), the time-series chart, the
// calendar table, the year overlay, the macro overlay, the range bar, the
// per-series chips, the picker and the phone layout classes. Plain scripts
// sharing one scope; a page loads format.js, its own state.js, then this file.
//
// What a page must define for the kit (the contract): SHELVES, selected, metric,
// mode ('calendar' when the page has no vintage view), output, range, macroId,
// MACRO, transform, calOf(sh), calKey(), metricAxis(), metricLabel(), axFmt(vals),
// renderChart(), renderDeals(), serializeState() (the view as URL params); and may
// set window.KIT_ROW_LABEL (the calendar table's first column: 'Issuer' unless
// told otherwise). A page calls syncAddress() at the end of its renderChart().
//
// DATA FILES (2026-11-30). data/files.json holds each data file's content hash (written
// by the page's renderer, src/utils/data_files.py). A page asks for data/<name>?v=<hash>,
// so a browser or Cloudflare keeps a file until its content changes; without the list
// (an older build, a failed fetch) the address is ?t=<now>, as it always was. The
// roster and the list itself are small and always fetched fresh.
//
// THE HOUSE STYLE (docs/charts-mockups/rulebook.md, 2026-11-26). The ink, the series
// colours and each issuer's home colour are KIT_TOKENS, the block below, which
// src/utils/chart_tokens.py writes from config/chart_tokens.json (edit the JSON, never the
// block; a test fails when they differ). It sits in this file, not one of its own, so a
// page rendered before the theme still finds it. What the theme sets:
// Inter; ink text and soft axis labels; horizontal gridlines only and no plot border; the
// unit on the top tick and no y-axis title (the measure is in the caption, capText);
// years as 2017 ’18 ’19; a colour that belongs to the issuer (homeColors); a label at
// each line's end, name and latest value, for up to four series (the legend past that).
let FILES=null;
const loadFiles=()=>fetch('data/files.json?t='+Date.now()).then(r=>r.ok?r.json():null).then(f=>{ FILES=f; }).catch(()=>{});
const dataUrl=name=>'data/'+name+'?'+(FILES&&FILES[name]?'v='+FILES[name]:'t='+Date.now());
/* TOKENS:BEGIN */
const KIT_TOKENS = {"font":"Inter, system-ui, -apple-system, 'Segoe UI', sans-serif","ink":{"text":"#1a202e","soft":"#5b6270","faint":"#8b919c","grid":"#e4e6ea","base":"#9aa0aa","zero":"#6b7280","band":"#f0f1f4","navy":"#0034a5"},"series":["#0034a5","#d9622b","#149a6c","#c98a00","#c9548a","#3f8f2f","#7a5fd0","#d14545"],"market":"#1a202e","years":["#a9bbe6","#0a2a78"],"homes":{"auto":{"SDART":0,"TAOT":1,"CAOT":2,"GMCAR":3,"AMCAR":4,"AART":5,"BAAT":6,"BLAST":7,"BMWLT":0,"BMWOT":2,"BMWPORT":1,"CFAST":3,"CMXS":5,"COPAR":4,"CRART":7,"CRVNAN":0,"CRVNAP":2,"DRIVE":6,"EART":1,"EARTS":3,"FCALT":4,"FCAOT":6,"FRANK":5,"FTAT":7,"GMALT":1,"HAROT":0,"HART":2,"HUNT":4,"LBAAT":3,"MBALT":5,"MBART":6,"NALT":7,"NAROT":0,"PILOT":2,"TRIAD":1,"UPFC":4,"USAOT":5,"VALET":3,"VWALT":6,"WOALT":3,"WOART":7,"WOSAT":0,"ALLYPORT":2},"card":{"AMEXIT":0,"AMXCA":1,"BACCT":2,"CCCIT":3,"CHAIT":4,"COMET":5,"DCENT":6,"DRYROCK":7,"FNBO":0,"HAFF":1,"HSBCCC":2,"HSBCPL":3,"METRIS":4,"NATCITY":5,"PROVIDIAN":6,"SEARS2":7,"SYNCCMNT":0,"SYNIT":1,"WFCARD":2,"WFNN":3}}};
/* TOKENS:END */
const TK=KIT_TOKENS, INK=TK.ink;
// A colour per key, in the order picked. The market series is ink. Each key starts from
// its home; when a home is taken in this view the later pick moves to the next free one.
function homeColors(keys, kind, isMarket){
  const pal=TK.series, homes=TK.homes[kind]||{}, used=new Set(), out={};
  const hash=k=>[...String(k)].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7);
  keys.forEach(k=>{ if(isMarket && isMarket(k)){ out[k]=TK.market; return; }
    let i=homes[k]!=null?homes[k]:hash(k)%pal.length, n=0;
    while(used.has(i) && n<pal.length){ i=(i+1)%pal.length; n++; }
    used.add(i); out[k]=pal[i]; });
  return out;
}
// n colours of one hue, light to dark: years against each other, vintages past eight deals.
function rampColors(n){
  const h=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)), a=h(TK.years[0]), b=h(TK.years[1]);
  return Array.from({length:n},(_,i)=>{ const t=n<2?1:i/(n-1);
    return '#'+a.map((v,j)=>Math.round(v+(b[j]-v)*t).toString(16).padStart(2,'0')).join(''); });
}
// The y axis: about five gridlines at round values, the unit on the top tick only ("8%" then
// 6, 4, 2, 0), and for a rate no more decimals than the step between gridlines needs (the
// page's own format said 8.00%; the tooltip and the table keep the full figure).
function unitAxis(fmt, vals){
  const v=(vals||[]).filter(x=>x!=null);
  if(v.length && /%$/.test(fmt)){
    const step=(Math.max(0,...v)-Math.min(0,...v))/5*100;
    fmt=(fmt[0]==='+'?'+':'')+'.'+(step>=0.7?0:step>=0.07?1:step>=0.007?2:3)+'%';
  }
  return {format:fmt, tickCount:5, labelExpr:"datum.index==1 ? datum.label : replace(datum.label,'%','')"};
}
// A darker line at zero when the values cross it.
const zeroRule=(vals,Y,w)=>Math.min(0,...vals.filter(x=>x!=null))<0 ? [{data:{values:[{z:0}]},mark:{type:"rule",color:INK.zero,strokeWidth:w||1},encoding:{y:{...Y,field:"z"}}}] : [];
// The caption under the title says only what the title, the chips and the menus do not:
// the measure's denominator (the measure's name too when the title lacks it), then any
// setting the page reports, which it does only for one changed from its default.
function capText(){
  const a=[].concat(metricAxis()), t=titleFor().toLowerCase();
  const den=a[1]?String(a[1]).replace(/^\(|\)$/g,''):'', named=t.includes(String(a[0]).toLowerCase()) || (typeof window.kitTitleNames==='function' && window.kitTitleNames());   // a pane's short title ("DQ 60+") names the measure in other words
  const m=named ? den : a[0]+(den?', '+den:'');
  // A phone has no context line (2026-11-29: it wrapped to two lines above everything); how
  // current the data are moves to the end of this line instead, beside the figures it dates.
  const thr=isPhone() && !isEmbed() && typeof window.kitThrough==='function' ? window.kitThrough() : '';
  return [m, ...subtitleFor().split(' \u00b7 ').filter(x=>x && x!==a[0]), thr].filter(Boolean).join(' \u00b7 ');
}
// A d3 format the kit's own text can use (chips, the end labels are Vega's): ".2%", "+.1%", ",.1f".
function fmtNum(v, f){
  // a dollar format ('$,.1f', the card trusts' balance) is read too: it used to fall through and print the raw number, thirteen digits long
  const m=/^(\+?)(\$?)(,?)\.(\d)([%f])$/.exec(f||'.2%'); if(v==null||!m) return v==null?'':String(v);
  const x=m[5]==='%'?v*100:v, t=Math.abs(x).toLocaleString('en-US',{minimumFractionDigits:+m[4],maximumFractionDigits:+m[4],useGrouping:!!m[3]});
  return (x<0?'\u2212':(m[1]&&x>0?'+':''))+m[2]+t+(m[5]==='%'?'%':'');
}
const markBy={}, axisBy={};   // per-series: seriesKey -> 'line'|'bar', 'left'|'right' (live-dashboard model)
const seriesMark=k=>markBy[k]||'line', seriesAxis=k=>axisBy[k]||'left';
window.setSeriesMark=(k,m)=>{ markBy[k]=m; renderChart(); };
window.setSeriesAxis=(k,s)=>{ axisBy[k]=s; renderChart(); };
// Year over year, as the Explorer drew it: each point against the same month a
// year earlier — a change in percentage points, or a percent change; months
// with no year-earlier reading are left out.
function applyYoy(pts){
  const by=new Map(pts.map(p=>[String(p[0]).slice(0,7), p[1]]));
  const prior=d=>{ const y=+d.slice(0,4)-1; return by.get(y+d.slice(4,7)); };
  return pts.map(p=>{ const d=String(p[0]).slice(0,7), q=prior(d);
    if(q==null) return null;
    const v = transform==='yoy-delta' ? p[1]-q : (q===0 ? null : (p[1]-q)/q);
    return v==null ? null : [p[0], v, p[2]]; }).filter(Boolean);
}
// The address is the view: after a reader changes a control the address bar
// is rewritten (no reload, no history entry) to the page's own deep link, so
// copying the address sends exactly what is on screen and a reload reproduces
// it. On arrival the address is left as it came. On a static page (one shelf
// or trust) a change of subject moves the address to the section's index.
let _addrDirty = false;
document.addEventListener('click', e=>{ if(e.target.closest('.mtabs, .chartrail, #assetseg, #isswrap, #isspanel')) _addrDirty=true; }, true);
document.addEventListener('change', e=>{ if(e.target.closest('.chartrail, #isspanel')) _addrDirty=true; }, true);
function syncAddress(){
  if(!_addrDirty || typeof serializeState!=='function') return;
  let path=location.pathname;
  const pre=window.BB_PRESET;
  if(pre && pre.static && (selected[0]!==pre.sel || (pre.ac && typeof assetClass!=='undefined' && assetClass!==pre.ac)))
    path=path.replace(/[^/]+\/$/, '') + 'index.html';    // <T>/ → ../index.html
  const query='?' + serializeState().toString().replace(/%2C/g, ',');   // a readable list: sel=A,B
  // As a workspace tile (?embed=1) the page keeps the flag, so a reload stays a tile, and tells
  // the workspace its new settings, which is how the workspace's own address follows the tile.
  const tile=document.documentElement.classList.contains('ccm-embed');
  try{ history.replaceState(null, '', path + query + (tile?'&embed=1':'')); }catch(e){}
  if(tile){ const tf=el('tilefull'); if(tf) tf.href=tileFullHref(); }
  if(tile && window.parent!==window){ try{ window.parent.postMessage({type:'ccm-tile-state', path, search:query}, location.origin); }catch(e){} }
}
// Views that describe ONE issuer: the year overlay (its years against each
// other) and the macro overlay (its series against a macro series). With two
// or more issuers they are unavailable, and the page says so rather than
// silently drawing only the first one.
const multiIssuer=()=>selected.length>1;
// The star in a chart's title (2026-12-04): hollow when the chart's subject is not on the reader's watchlist,
// filled when it is; a press puts it on (with the chart, as set, as the row's view) or takes it off. One
// control for it everywhere: it replaced "+ Add to Watchlist" at the end of the source line and the Follow
// button in an issuer's heading. A chart of several things (an issuer against its sector) asks which. Never
// inside a pane, and never in the exported PNG. The list is the Watchlist's own (/workspace/watchlist.js).
const STAR_SVG='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3.2l2.7 5.6 6.2.8-4.5 4.3 1.2 6.1L12 17.1 6.4 20l1.2-6.1L3.1 9.6l6.2-.8z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
function chartAsSet(){
  const kind=location.pathname.indexOf('/credit-card/')>-1 ? 'card' : 'perf';
  const q=(typeof serializeState==='function' ? serializeState().toString().replace(/%2C/g, ',') : location.search.slice(1))
    .split('&').filter(p=>p && !/^embed=/.test(p)).join('&');
  return {kind, q};
}
let _wlApi=null, _wlAsked=false;
function wlList(){
  if(_wlApi) return Promise.resolve(_wlApi);
  if(!window.CCMWatchlist || !window.CCMWatchlist.forChart) return Promise.resolve(null);
  return window.CCMWatchlist.forChart().then(m=>(_wlApi=m)).catch(()=>null);
}
function closeStarMenu(){ const m=document.querySelector('.wlstar-menu'); if(m) m.remove(); const b=document.querySelector('.wlstar'); if(b) b.setAttribute('aria-expanded','false'); }
function paintStar(){
  const b=document.querySelector('.wlstar'); if(!b || !_wlApi) return;
  const c=chartAsSet(), subs=_wlApi.subjects(c.kind, c.q), lead=subs.find(x=>x.lead) || subs[0];
  b.hidden=!subs.length; if(!lead) return;
  const on=subs.length>1 ? subs.every(x=>x.on) : lead.on;
  b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
  // An issuer's chart: beside the star, the bell of its new deals (2026-12-05), the same one as on the Issuance
  // page's New-deal alerts (watch.js upgradeBell): the star puts the issuer on the list, the bell is the email.
  const iss=subs.map(x=>String(x.key).split('|')[0]).filter((k,i,a)=>/^shelf:/.test(k) && !/^shelf:ALL/.test(k) && a.indexOf(k)===i);
  const want=iss.length===1 && c.kind==='perf' ? iss[0] : '', w=b.parentNode, had=w.querySelector('[data-wl-deals]');
  if(!had || had.getAttribute('data-wl-deals')!==want){ if(had) had.remove();
    if(want){ const s=document.createElement('span'); s.setAttribute('data-wl-deals', want); s.setAttribute('data-wl-name', want.slice(6)); w.appendChild(s); } }
  const t=subs.length>1 ? 'Add to your watchlist' : (on ? 'On your watchlist: press to remove ' : 'Add to your watchlist: ')+lead.name;
  b.title=t; b.setAttribute('aria-label', t);
}
function starToast(text){ try{ if(window.CCMWatch && window.CCMWatch.toast) window.CCMWatch.toast(text, '/'); }catch(e){} }
function flipSubject(sub){
  const c=chartAsSet();
  if(sub.on){ _wlApi.take(sub.key); starToast('Removed '+sub.name+' from your watchlist'); }
  else { const r=_wlApi.put(sub.key, c.q);
    if(r) starToast('Added '+sub.name+' to your watchlist'+(r.bell ? '. Its bell is on: '+(r.bell==='deals' ? 'an email when it announces a deal' : 'an email when its monthly report is filed') : '')); }
}
function starPressed(b){
  wlList().then(api=>{
    if(!api) return;
    const c=chartAsSet(), subs=api.subjects(c.kind, c.q);
    if(!subs.length) return;
    if(subs.length===1){ flipSubject(subs[0]); paintStar(); return; }
    if(document.querySelector('.wlstar-menu')){ closeStarMenu(); return; }
    const m=document.createElement('div'); m.className='wlstar-menu'; m.setAttribute('role','menu'); m.setAttribute('data-html2canvas-ignore','');
    const draw=()=>{ const now=api.subjects(c.kind, c.q); m.innerHTML='<div class="wlstar-h">Watchlist</div>';
      now.forEach(x=>{ const r=document.createElement('button'); r.type='button'; r.className='wlstar-it'+(x.on?' on':''); r.setAttribute('role','menuitemcheckbox'); r.setAttribute('aria-checked', String(x.on));
        r.innerHTML=STAR_SVG+'<span></span>'; r.lastChild.textContent=x.name;
        r.addEventListener('click', ev=>{ ev.stopPropagation(); flipSubject(x); draw(); paintStar(); }); m.appendChild(r); }); };
    draw(); b.parentNode.appendChild(m); b.setAttribute('aria-expanded','true');
  });
}
document.addEventListener('click', ev=>{ if(!(ev.target.closest && ev.target.closest('.wlstar, .wlstar-menu'))) closeStarMenu(); });
document.addEventListener('keydown', ev=>{ if(ev.key==='Escape') closeStarMenu(); });
document.addEventListener('ccm-watch-change', ()=>setTimeout(paintStar, 0));
function addOvLink(){
  if(isEmbed()) return;
  const h=el('viewTitle'); if(!h) return;
  let w=h.querySelector('.wlstar-wrap') || addOvLink._w;
  if(!w){
    w=document.createElement('span'); w.className='wlstar-wrap'; w.setAttribute('data-html2canvas-ignore','');
    const b=document.createElement('button'); b.type='button'; b.className='wlstar'; b.hidden=true; b.innerHTML=STAR_SVG;
    b.setAttribute('aria-pressed','false'); b.setAttribute('aria-haspopup','true'); b.setAttribute('aria-expanded','false');
    b.addEventListener('click', ev=>{ ev.stopPropagation(); starPressed(b); });
    w.appendChild(b); addOvLink._w=w;
  }
  // the look: one group of buttons, at the head's right on a desktop and at the row's right on a phone
  const host=LOOK() ? (lookPlace(), isPhone() ? el('tilebar') : el('xacts')) : null;
  if(host){ const before=isPhone() ? el('tilectl') : el('xcust'); if(w.parentNode!==host || w.nextSibling!==before) host.insertBefore(w, before); }
  else if(w.parentNode!==h) h.appendChild(w);       // the title is written afresh at each draw
  closeStarMenu();
  if(_wlApi) paintStar();
  else if(!_wlAsked){ _wlAsked=true; const go=()=>wlList().then(api=>{ if(api) paintStar(); });
    // the list's script is in the page's head; a page rendered before it was (or a copy without it) fetches it
    const need=()=>{ if(window.CCMWatchlist && window.CCMWatchlist.forChart){ go(); return; }
      const sc=document.createElement('script'); sc.src='/workspace/watchlist.js'; sc.onload=go; document.head.appendChild(sc); };
    if(window.CCMWatchlist && window.CCMWatchlist.forChart) go(); else if(document.readyState==='complete') need(); else window.addEventListener('load', need); }
}
function toast(msg){
  let t=el('toast'); if(!t){ t=document.createElement('div'); t.id='toast'; t.className='toast'; document.body.appendChild(t); }
  t.textContent=msg; t.classList.add('show'); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove('show'),4200);
}
// A shelf's or trust's own page (/abs/performance/<T>/, /abs/credit-card/<T>/): the app with the subject preset
// and its figures and Deals table in the file, for search. Since 2026-12-21 it works as the app does: the Deals
// tab swaps the chart for the table. Until then it showed both panels and hid the tab (on the auto pages the
// tab came back from 10-22 and drew an empty "this metric" chart).
const shelfPage=()=>!!(window.BB_PRESET&&window.BB_PRESET.static);
// Its Latest figures box describes the page's own subject: shown on a chart tab while that subject leads,
// hidden on the Deals tab and once the reader picks another (it kept the first one's figures until 2026-12-21).
function syncShelfIntro(which){
  const box=document.querySelector('.shelf-intro'), pre=window.BB_PRESET; if(!box||!pre) return;
  box.hidden = which!=='chart' || selected[0]!==pre.sel || (pre.ac && typeof assetClass!=='undefined' && assetClass!==pre.ac);
}
// The sponsor line (2026-12-21, design step 5a; placement approved from a mock): the lender behind the
// subject's deals, linked to its panel on the Lenders page, with its book and the share of that book in
// these deals. data/sponsors.json is the Lenders build's own file (src/workflows/lenders/lender_data.py,
// the share from src/metrics/lenders.py), copied beside the page, so the two pages cannot disagree; the
// figures are written as the Lenders panel writes them. One subject only: nothing on All Issuers / All
// Trusts or while issuers are compared. A missing file draws no line.
let SPONSORS=null;
function loadSponsors(){
  if(!(FILES&&FILES['sponsors.json'])) return Promise.resolve();   // not rendered with the file: no line, no request
  return fetch(dataUrl('sponsors.json')).then(r=>r.ok?r.json():null)
    .then(j=>{ SPONSORS=(j&&j.codes)||null; renderSponsor(); }).catch(()=>{});
}
const SPONSOR_WORDS={auto:'auto loans', card:'card balances'};
function sponsorHTML(code){
  const s=SPONSORS&&SPONSORS[code]; if(!s) return '';
  const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const per=!s.period?'':(s.id.startsWith('F:') ? MON[+s.period.slice(5,7)-1]+' '+s.period.slice(0,4)
                                                : 'Q'+Math.ceil(+s.period.slice(5,7)/3)+' '+s.period.slice(0,4));
  const bil=v=>(b=>b>=1000?'$'+(b/1000).toFixed(2)+'T':'$'+b.toFixed(b>=100?0:b>=10?1:2)+'B')(v/1e9);
  const shr=v=>(x=>(x<10?x.toFixed(1):x.toFixed(0))+'%')(100*v);
  const href='/lenders/#prod='+encodeURIComponent(s.product)+'&open='+encodeURIComponent(s.id);
  const label=s.how==='affiliate'?'Lender affiliated with the sponsor':'Sponsor';
  const figs=(s.how==='own'||s.how==='finance_company')&&s.book!=null
    ? [`${bil(s.book)} of ${SPONSOR_WORDS[s.product]||'loans'} on its books, ${per}`].concat(s.share!=null?[`${shr(s.share)} in these deals`]:[])
    : [];
  return `${label}: <a href="${href}">${esc(s.name)}&nbsp;›</a>`+figs.map(f=>' &middot; '+f).join('');
}
// Its two places, made here: under the context line (a wide screen) and over the Deals table (a phone).
function sponsorSlot(id, place){
  let e=el(id); if(e) return e;
  e=document.createElement('div'); e.className='sponsorline'; e.id=id; e.hidden=true; place(e); return e;
}
function renderSponsor(){
  const one=selected.length===1 && !isAll(selected[0]), h=one?sponsorHTML(selected[0]):'';
  const ctx=el('ctxline'), body=el('dealsbody');
  const slots=[ctx&&sponsorSlot('sponsorline', e=>ctx.after(e)), body&&sponsorSlot('dealsponsor', e=>body.before(e))];
  slots.forEach(e=>{ if(e){ e.innerHTML=h; e.hidden=!h; } });
}
function showLens(which){
  el('perfPanel').hidden  = which!=='chart';
  el('dealsPanel').hidden = which!=='deals';
  syncShelfIntro(which);
  // Redraw on entry: Vega sizes to its container, so a chart drawn while its
  // panel was hidden measures zero width.
  if(which==='deals'){ renderDeals(); syncAddress(); } else renderChart();
}
function heatBG(v,lo,hi){ if(v==null||hi<=lo) return ''; const a=Math.max(0,Math.min(1,(v-lo)/(hi-lo)))*0.6; return `background:rgba(192,73,47,${a.toFixed(3)})`; }
function renderCalendarTable(box,S){  // rows = issuer(s), cols = calendar years; cell = annual avg of monthly readings; global heat
  const rows=S.map(s=>{const by={}; s.pts.forEach(([x,y])=>{const yr=String(x).slice(0,4); (by[yr]=by[yr]||[]).push(y);});   // (a YOY series averages its monthly changes)
    const avg={}; for(const yr in by) avg[yr]=by[yr].reduce((a,b)=>a+b,0)/by[yr].length; return {name:s.series,avg};});
  const years=[...new Set(rows.flatMap(r=>Object.keys(r.avg)))].sort(), partial=years[years.length-1];
  const allv=rows.flatMap(r=>Object.values(r.avg)), lo=Math.min(...allv), hi=Math.max(...allv);
  const th=`<th>${window.KIT_ROW_LABEL||'Issuer'}</th>`+years.map(y=>`<th class="num">${y}${y===partial?'†':''}</th>`).join('');
  const body=rows.map(r=>`<tr><td><b>${esc(r.name)}</b></td>`+years.map(y=>{const v=r.avg[y];return `<td class="num" style="${heatBG(v,lo,hi)}">${v==null?'·':pct(v,2)}</td>`;}).join('')+'</tr>').join('');
  box.innerHTML=`<div class="otscroll"><table class="otable"><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table></div>
    <div class="otnote">Annual average of monthly readings, by calendar year · shaded globally (darker = higher) · <b>†</b> ${partial} is a partial-year (YTD) average.</div>`;
}
function renderSeasonal(box){
  if(typeof vegaEmbed==='undefined'){ box.innerHTML='<div class="chartph">loading chart library…</div>'; return; }
  const subj=SHELVES[selected[0]], sk=calKey(), cal=calOf(subj);
  const k=typeof scaleOf==='function'?scaleOf():1;
  const data=cal.filter(p=>p[sk]!=null).map(p=>{const a=p.date.split('-').map(Number);return {mn:a[1],y:p[sk]*k,year:String(a[0])};});
  if(!data.length){ box.innerHTML='<div class="chartph">no seasonal data for this metric</div>'; return; }
  const seasYears=[...new Set(data.map(d=>d.year))].sort();   // one hue, the newest year darkest
  const spec={
    $schema:"https://vega.github.io/schema/vega-lite/v5.json", width:"container", height:chartHeight(new Set(data.map(d=>d.year)).size,6), background:null,
    data:{values:data},
    params:[{name:"hl",select:{type:"point",fields:["year"]},bind:"legend"}],
    mark:{type:"line",strokeWidth:2,point:{size:22,filled:true},interpolate:"monotone"},
    encoding:{
      x:{field:"mn",type:"quantitative",title:null,scale:{domain:[1,12],nice:false},
         axis:{values:[1,2,3,4,5,6,7,8,9,10,11,12],labelExpr:"['','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][datum.value]",labelAngle:0}},
      y:{field:"y",type:"quantitative",title:null,axis:unitAxis(axFmt(data.map(d=>d.y)),data.map(d=>d.y)),scale:{zero:true}},
      color:{field:"year",type:"ordinal",title:"Year",scale:{domain:seasYears,range:rampColors(seasYears.length)},legend:legendCfg()},
      opacity:{condition:{param:"hl",value:1},value:0.2},
      tooltip:[{field:"year",title:"Year"},{field:"mn",title:"Month"},{field:"y",title:metricAxis()[0],format:typeof valueFormat==="function"?valueFormat():".2%"}]
    },
    config:CHART_CFG
  };
  vegaEmbed(box,spec,VEGA_OPTS).then(()=>{ describeChart(box); return fitChart(box,spec); }).catch(e=>{box.innerHTML='<div class="chartph">chart error: '+esc(e.message)+'</div>';});
}
function renderOverlay(box){
  const subj=SHELVES[selected[0]], sk=calKey(), mlab=metricLabel();
  const cal=calOf(subj), m=MACRO&&MACRO.find(x=>x.id===macroId);
  if(!m){ box.innerHTML='<div class="chartph">overlay data not loaded</div>'; return; }
  const k=typeof scaleOf==='function'?scaleOf():1;
  let absA=cal.filter(p=>p[sk]!=null).map(p=>({date:p.date,y:p[sk]*k}));
  if(!absA.length){ box.innerHTML='<div class="chartph">no calendar data for this metric</div>'; return; }
  const d0=absA[0].date.slice(0,7), d1=absA[absA.length-1].date.slice(0,7);
  let macA=m.values.filter(([d])=>d.slice(0,7)>=d0&&d.slice(0,7)<=d1).map(([d,v])=>({date:d,v}));
  if(range!=='all'){ const latest=absA[absA.length-1].date, cut=(parseInt(latest.slice(0,4))-range)+latest.slice(4);
    absA=absA.filter(p=>p.date>=cut); macA=macA.filter(p=>p.date>=cut); }
  const aMk=seriesMark('ovmetric'), aAx=axisBy['ovmetric']||'left';
  if(axisBy['ovmacro']==null) axisBy['ovmacro']='right';              // macro defaults to the right axis, and its chip says so
  const mMk=seriesMark('ovmacro'),  mAx=axisBy['ovmacro'];
  const cA=typeof seriesColorOf==='function'?seriesColorOf(selected[0]):TK.series[0], cM=TK.series.find(c=>c!==cA && c!==TK.series[0])||TK.series[1];
  renderSeriesChips([{key:'ovmetric',name:`${subj.ticker} ${mlab}`,color:cA},{key:'ovmacro',name:m.name,color:cM}], true);
  const absMk = aMk==='bar'?{type:"bar",color:cA,opacity:0.6}:{type:"line",color:cA,strokeWidth:2.2,interpolate:"monotone"};
  const macMk = mMk==='bar'?{type:"bar",color:cM,opacity:0.45}:{type:"line",color:cM,strokeWidth:2.2,interpolate:"monotone"};
  // a level index (CPI, sentiment, sales) gets a non-zero baseline so its shape shows; a rate axis stays zero-based
  const macScale = mMk==='bar' ? {zero:false,nice:true} : {zero:false,nice:true};
  embed(box,{ $schema:"https://vega.github.io/schema/vega-lite/v5.json", width:"container", height:chartHeight(selected.length,6), background:null,
    encoding:{x:{field:"date",type:"temporal",title:null,axis:dateAxis(new Set(absA.map(p=>p.date.slice(0,7))).size, plotWidth(box, true))}},
    layer:[
      {data:{values:macA},mark:macMk,
       encoding:{y:{field:"v",type:"quantitative",title:m.name,scale:macScale,axis:{orient:mAx,grid:false,tickCount:5,titleColor:cM,labelColor:cM}},
         tooltip:[{field:"date",type:"temporal",title:"Date",format:"%b %Y"},{field:"v",title:m.name}]}},
      {data:{values:absA},mark:absMk,
       encoding:{y:{field:"y",type:"quantitative",title:mlab,scale:{zero:true},axis:{...unitAxis(axFmt(absA.map(d=>d.y)),absA.map(d=>d.y)),orient:aAx,grid:aAx==='left',titleColor:cA,labelColor:cA}},
         tooltip:[{field:"date",type:"temporal",title:"Date",format:"%b %Y"},{field:"y",title:metricAxis()[0],format:typeof valueFormat==="function"?valueFormat():".2%"}]}}
    ],
    resolve:{scale:{y:"independent"}}, config:CHART_CFG });
}
function applyRange(S,isVin){   // vintage: cap age <= range months; calendar: trailing `range` years from latest
  if(range==='all') return S;
  if(isVin) return S.map(s=>({...s,pts:s.pts.filter(p=>p[0]<=range)}));
  let latest=''; S.forEach(s=>s.pts.forEach(p=>{ if(typeof p[0]==='string'&&p[0]>latest) latest=p[0]; }));
  if(!latest) return S;
  const cut=(parseInt(latest.slice(0,4))-range)+latest.slice(4);
  return S.map(s=>({...s,pts:s.pts.filter(p=>p[0]>=cut)}));
}
function renderRangeBar(){
  const grp=el('rangegroup'), bar=el('rangebar'); if(!bar) return;
  if(output==='seasonal'){ if(grp)grp.style.display='none'; return; }   // year-overlay is already Jan–Dec
  if(grp)grp.style.display='';
  lookPlace();
  const isVin = mode==='vintage' && !macroId;   // overlay is calendar
  const opts = isVin ? [['12','12'],['24','24'],['36','36'],['48','48'],['all','All']]   // months of deal age (the row is labelled so)
                     : [['1','1Y'],['3','3Y'],['5','5Y'],['all','All']];
  if(!opts.some(o=>o[0]===String(range))) range='all';   // reset if the unit no longer applies (mode switch)
  bar.innerHTML=opts.map(([v,l])=>`<button class="rpill ${String(range)===v?'on':''}" onclick="setRange('${v}')">${l}</button>`).join('');
}
window.setRange=v=>{ range = v==='all'?'all':parseInt(v); renderChart(); };
// The house chart settings (see THE HOUSE STYLE at the top of this file).
// aria:false drops Vega's per-mark ARIA (hundreds of unlabeled graphics-symbol nodes); the
// chart box carries one description instead (describeChart) and the Table display is the text.
const CHART_CFG={aria:false, font:TK.font,
  axis:{labelFont:TK.font,titleFont:TK.font,labelFontSize:12,labelColor:INK.soft,titleFontSize:12.5,titleFontWeight:500,titleColor:INK.soft,
        gridColor:INK.grid,gridWidth:1,domain:false,ticks:false,labelPadding:8},
  axisX:{grid:false,domain:true,domainColor:INK.base,domainWidth:1.2,ticks:true,tickColor:INK.base,tickSize:5,labelPadding:6},
  legend:{labelFont:TK.font,titleFont:TK.font,labelFontSize:12,labelColor:INK.text,titleFontSize:12,titleFontWeight:600,titleColor:INK.soft},
  text:{font:TK.font},
  view:{stroke:null,continuousHeight:300,continuousWidth:300}};
// The page is its own window now (the frame is stamped into it), so the
// layout classes come from this window's size, and the visible height for a
// landscape chart is the frame's content area, which is what scrolls.
// A workspace tile (?embed=1; the site frame marks it too) is neither a desktop page nor a
// phone. It shows the chart and nothing else: the title, a row of chips that is the legend
// (name and newest value), the plot sized to the height left in the tile, the source line.
// Every control the page has (the picker, the tabs, the settings rail) is one press away,
// behind the Controls button, which slides them out beside the chart (css/performance.css,
// html.ccm-embed and .ctl-open). The page's own head script may have classed a small tile
// as a phone before this file ran, so the classes are cleared here.
const isEmbed=()=>document.documentElement.classList.contains('ccm-embed');
// Deals asked of a whole sector (All Issuers, All Trusts leading): the sector's deals, newest first.
// On the page that is the Issuance page set to the sector; in an Overview pane the pane becomes the
// Deals list set to it (the workspace hears 'ccm-tile-open'), so the Overview stays on screen.
function sectorDeals(sector){
  const q='sector='+encodeURIComponent(sector);
  if(isEmbed() && window.parent!==window){ try{ window.parent.postMessage({type:'ccm-tile-open', kind:'deals', search:q}, location.origin); return; }catch(e){} }
  window.top.location.href='/abs/issuance/index.html?'+q;
}
if(/[?&]embed=1(&|$)/.test(location.search)){ const c=document.documentElement.classList; c.add('ccm-embed'); c.remove('bb-phone','bb-land'); }
const isPhone=()=>document.documentElement.classList.contains('bb-phone');
/* ---------- the exhibit look (2026-12-11, charts roadmap row 1.6) ----------
   A page that sets window.KIT_LOOK='exhibit' (the auto performance page) draws its one chart as the
   newsletter draws an exhibit: a headline that states the finding where a rule can write one
   (findingHeadline, the newsletter's own rule), larger type, three to five gridlines with the figures
   sitting on them, a heavier line drawn point to point, a short source line with the logo, and on a
   desktop the settings behind one Customize button (the range stays in view). Never in a pane. */
const LOOK=()=>window.KIT_LOOK==='exhibit' && !isEmbed();
const CTL_SVG='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h7M14.5 6H21M3 12h2.5M10 12h11M3 18h10M17.5 18H21"/><circle cx="12.25" cy="6" r="2.25"/><circle cx="7.75" cy="12" r="2.25"/><circle cx="15.25" cy="18" r="2.25"/></svg>';
if(LOOK()) document.documentElement.classList.add('look-x');
function lookRail(open){
  const c=document.documentElement.classList, on=open==null ? !c.contains('x-rail') : !!open;
  c.toggle('x-rail', on && !isPhone());
  const b=el('xcust'); if(b) b.setAttribute('aria-expanded', String(c.contains('x-rail')));
}
function lookSetup(){
  if(!LOOK() || el('xhead')) return;
  const h=el('viewTitle'), cap=el('chartcap'), rail=document.querySelector('.chartrail'); if(!h || !cap) return;
  const head=document.createElement('div'); head.id='xhead'; head.className='xhead';
  const tt=document.createElement('div'); tt.className='xtitles';
  const acts=document.createElement('div'); acts.id='xacts'; acts.className='xacts'; acts.setAttribute('data-html2canvas-ignore','');
  h.parentNode.insertBefore(head, h); tt.appendChild(h); tt.appendChild(cap); head.appendChild(tt); head.appendChild(acts);
  const cust=document.createElement('button'); cust.type='button'; cust.id='xcust'; cust.className='xcust';
  cust.setAttribute('aria-expanded','false'); cust.innerHTML=CTL_SVG+'<span>Customize</span>';
  cust.onclick=()=>lookRail(); acts.appendChild(cust);
  const tools=document.createElement('div'); tools.id='xtools'; tools.className='xtools'; tools.setAttribute('data-html2canvas-ignore','');
  head.insertAdjacentElement('afterend', tools);
  if(rail){ const d=document.createElement('button'); d.type='button'; d.className='xdone'; d.textContent='Done'; d.onclick=()=>lookRail(false); rail.insertBefore(d, rail.firstChild); }
  document.addEventListener('keydown', e=>{ if(e.key==='Escape') lookRail(false); });
}
// The range stays in view on a desktop (the row under the caption); on a phone it is in the sheet with the rest.
let _rangeHome=null;
function lookPlace(){
  if(!LOOK()) return;
  lookSetup();
  const g=el('rangegroup'), tools=el('xtools'); if(!g || !tools) return;
  if(!_rangeHome){ _rangeHome=document.createComment('home of the range'); g.parentNode.insertBefore(_rangeHome, g); }
  if(isPhone()){ if(g.parentNode===tools) _rangeHome.parentNode.insertBefore(g, _rangeHome.nextSibling); lookRail(false); }
  else if(g.parentNode!==tools) tools.appendChild(g);
  tools.classList.toggle('xvin', typeof mode!=='undefined' && mode==='vintage' && !macroId);   // "Deal age, months" needs its label
}
// The page's top under the look, for any page of the kit: the lead subject is the heading and opens the list
// (#issbtn); the subjects it is compared with are chips beside it (#xcmp), each removed by its own cross
// (window.unsel), and "+ Compare" opens the list. c: {names, keys, multi, color:key=>css, kind:'issuer'|'trust'}.
const CHEV_SVG='<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg>';
function lookHeading(c){
  const b=el('issbtn'), wrap=el('isswrap'); if(!LOOK() || !b || !wrap || !c.names.length) return false;
  b.innerHTML=`<span class="xlead">${esc(c.names[0])}</span><span class="xmore">${c.names.length>1 ? ', +'+(c.names.length-1)+' more' : ''}</span><span class="xchev" aria-hidden="true">${CHEV_SVG}</span>`;
  const K=c.kind.charAt(0).toUpperCase()+c.kind.slice(1);
  b.setAttribute('aria-label', (c.multi ? K+'s: ' : K+': ')+c.names.join(', ')+'. Change');
  let box=el('xcmp');
  if(!box){ box=document.createElement('div'); box.id='xcmp'; box.className='xcmp'; wrap.insertAdjacentElement('afterend', box);
    box.addEventListener('click', e=>{ const x=e.target.closest('.xcx'), add=e.target.closest('.xadd');
      if(x){ window.unsel(x.dataset.tk); if(typeof updateIssBtn==='function') updateIssBtn(); }
      else if(add){ e.stopPropagation(); b.click(); } }); }
  if(!c.multi){ box.innerHTML=''; return true; }   // a view of one subject at a time has nothing to compare
  box.innerHTML=(c.names.length>1 ? '<span class="xvs">compared with</span>' : '')
    + c.names.slice(1).map((n,i)=>{ const k=c.keys[i+1];
        return `<span class="xchip"><i style="background:${c.color(k)}"></i>${esc(n)}<button type="button" class="xcx" data-tk="${esc(k)}" aria-label="Remove ${esc(n)}" title="Remove">×</button></span>`; }).join('')
    + `<button type="button" class="xadd" aria-label="Compare with another ${c.kind}">+ Compare</button>`;
  return true;
}
// The newsletter's headline rule for a level and for a change from a year earlier
// (src/utils/newsletter_macro_chart.draft_headline), on the points the chart draws: first match wins, and
// every clause is true of `pts`. `all` is the series before the range was cut (a new high is dated in it).
// pts and all: [[date 'YYYY-MM-DD', value as a fraction], ...]. o.yoy: 'yoy-delta' | 'yoy-pct' | null.
const FULL_MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
function findingHeadline(noun, pts, all, o){
  o=o||{};
  const P=(pts||[]).filter(p=>p[1]!=null).slice().sort((a,b)=>a[0]<b[0]?-1:1), n=P.length; if(!n) return '';
  const xs=P.map(p=>String(p[0])), ys=P.map(p=>p[1]), last=ys[n-1], yr=i=>xs[i].slice(0,4), pc=v=>(Math.abs(v)*100).toFixed(2)+'%';
  const when=d=>(d.slice(0,4)===xs[n-1].slice(0,4) ? '' : ' '+d.slice(0,4)).replace(/^/, FULL_MONTHS[+d.slice(5,7)-1]);
  if(o.yoy){
    const a=Math.abs(last)*100, amt=o.yoy==='yoy-delta' ? a.toFixed(2)+' percentage point'+(a.toFixed(2)==='1.00'?'':'s') : a.toFixed(1)+'%';
    return `${noun} is ${last>=0?'up':'down'} ${amt} from a year earlier`;
  }
  if(n<2) return `${noun} stands at ${pc(last)}`;
  const rng=(Math.max(...ys)-Math.min(...ys))||1, prev=ys.slice(0,-1);
  const full=(all||[]).filter(p=>p[1]!=null && String(p[0])<xs[n-1]).sort((a,b)=>a[0]<b[0]?-1:1);
  for(const [isNew,pred,word] of [[last>Math.max(...prev), v=>v>=last, 'highest'], [last<Math.min(...prev), v=>v<=last, 'lowest']]){
    if(!isNew || !full.length) continue;
    let hit=-1; for(let j=full.length-1;j>=0;j--) if(pred(full[j][1])){ hit=j; break; }
    if(hit<0){ const yrs=Math.floor((new Date(xs[n-1])-new Date(full[0][0]))/864e5/365.25);
      return yrs>=2 ? `${noun} is at its ${word} in at least ${yrs} years` : `${noun} is at its ${word} in the period shown`; }
    if(full.length-hit>=3) return `${noun} is at its ${word} since ${when(String(full[hit][0]))}`;
  }
  const pk=ys.indexOf(Math.max(...ys)), tr=ys.indexOf(Math.min(...ys));
  if(pk<n-2 && ys[pk]-last>=0.25*rng && pk>tr) return `${noun} has eased from its ${yr(pk)} peak`;
  if(tr<n-2 && last-ys[tr]>=0.25*rng && tr>pk) return `${noun} has climbed from its ${yr(tr)} low`;
  let k=0; while(k<n-1 && (ys[n-1-k]-ys[n-2-k])*(ys[n-1]-ys[n-2])>0) k++;
  if(k>=3) return `${noun} has ${ys[n-1]<ys[n-2]?'fallen':'risen'} for ${k} straight months`;
  if(last-ys[tr]<=0.15*rng && tr>=n-13) return `${noun} remains near its ${yr(tr)} low`;
  if(ys[pk]-last<=0.15*rng && pk>=n-13) return `${noun} remains near its ${yr(pk)} high`;
  if(ys[pk]-last>=0.4*rng && pk<n-6) return `${noun} remains well below its ${yr(pk)} peak`;
  if(last-ys[tr]>=0.4*rng && tr<n-6) return `${noun} remains well above its ${yr(tr)} low`;
  return `${noun} holds near ${pc(last)}`;
}
// The y axis of the look: at most five gridlines at round values that span the data, each figure sitting
// on its line at the plot's left edge (the x scale leaves it room: calendarChart's lead), the unit on the top one.
function lookAxis(fmt, vals, zero, unit){   // unit {prefix, suffix}: figures that are not rates (the card trusts' balance, '$' and ' bn')
  const v=(vals||[]).filter(x=>x!=null), ph=isPhone();
  const on={labelAlign:"left",labelBaseline:"bottom",labelPadding:0,labelOffset:-4,labelFontSize:ph?12.5:14};
  const lo=v.length ? (zero?Math.min(0,...v):Math.min(...v)) : 0, hi=v.length ? (zero?Math.max(0,...v):Math.max(...v)) : 0;
  const pct=/%$/.test(fmt);
  if(!v.length || (!pct && !unit) || !(hi>lo)) return {axis:{...unitAxis(fmt,vals), ...on}};
  // A gridline the data barely reaches past is dropped, so the plot is not half empty: the
  // line then runs a little beyond the last labelled gridline, as in the newsletter's charts.
  let best=null;
  for(let k=-6;k<=(pct?1:9);k++) for(const m of [1,2,5]){ const s=m*Math.pow(10,k);
    let a=Math.floor(lo/s+1e-9), b=Math.ceil(hi/s-1e-9), top=b*s, bot=a*s;
    if(b-a>=3 && hi-(b-1)*s<0.4*s && hi-(b-1)*s>1e-12){ b--; top=hi+0.05*(hi-lo); }
    if(b-a>=3 && (a+1)*s-lo<0.4*s && (a+1)*s-lo>1e-12){ a++; bot=lo-0.05*(hi-lo); }
    if(b-a>=1 && b-a<=4 && (!best || s<best.s)) best={s,a,b,top,bot}; }
  if(!best) return {axis:{...unitAxis(fmt,vals), ...on}};
  const values=[]; for(let i=best.a;i<=best.b;i++) values.push(+(i*best.s).toFixed(10));
  const p=pct ? best.s*100 : best.s, dec=p>=1 ? 0 : Math.ceil(-Math.log10(p)-1e-9), top=values[values.length-1];
  if(!pct) return {domain:[best.bot, best.top],
          axis:{values, format:',.'+dec+'f', labelExpr:"datum.value==0 ? '0' : datum.value=="+top+" ? '"+(unit.prefix||'')+"' + datum.label + '"+(unit.suffix||'')+"' : datum.label", ...on}};
  return {domain:[best.bot, best.top],
          axis:{values, format:(fmt[0]==='+'?'+':'')+'.'+dec+'%',
                labelExpr:"datum.value==0 ? '0' : datum.value=="+top+" ? datum.label : replace(datum.label,'%','')", ...on}};
}

const isLandscapePhone=()=>document.documentElement.classList.contains('bb-land');
// The chips under the title name the series, so the plot carries no legend. Not on a phone held
// sideways: there the chips are not drawn (no height to spare) and the legend sits beside the plot.
const chipLegend=()=>isEmbed()||(isPhone()&&!isLandscapePhone());
// The controls panel (2026-11-26). Controls slides the page's own controls out beside the
// chart, which stays where it is and redraws as they change. A frame cannot draw outside
// itself, so the workspace enlarges this tile's frame over its neighbours and hands back
// the chart's box inside it (ccmTileBox: x, y, w, h, the panel's side and width); the page
// pins the chart to that box and leaves the rest of the frame clear. Opened on its own
// (no workspace above it), the panel takes the frame's right side, or its foot when narrow.
const PANEL_W=310;
let TILE_BOX=null, _afterOpen=null, _sheetFit=false, _sheetPx=0;   // _sheetPx: the open sheet's height on a phone. _sheetFit: a phone's chart was redrawn shorter to sit above its open sheet
const tileBottom=()=>TILE_BOX ? TILE_BOX.y+TILE_BOX.h : window.innerHeight;
const inWorkspace=()=>{ try{ return window.parent!==window && typeof window.parent.ccmTilePanel==='function'; }catch(e){ return false; } };
// The panel leaves as it came (2026-11-28): the page plays the closing animation and whoever
// holds the frame (the workspace, or this page itself) lets go of it when the animation is done.
// Returns the milliseconds to wait; 0 for a reader who asked for reduced motion.
let _closing=false;
window.ccmTileClosing=function(){
  if(!TILE_BOX || _closing || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
  _closing=true; document.documentElement.classList.add('ctl-closing');
  return 380;      // every panel leaves in the time it takes to arrive
};
window.ccmTileBox=function(b){
  const root=document.documentElement, c=root.classList, was=TILE_BOX;
  _closing=false; c.remove('ctl-closing');
  TILE_BOX=b||null;
  c.toggle('ctl-open', !!b); c.remove('ctl-right','ctl-left','ctl-bottom');
  if(b){
    c.add('ctl-'+b.side);
    const px=b.side==='left' ? b.x-b.pw : b.x+b.w;
    [['--tx',b.x],['--ty',b.y],['--tw',b.w],['--th',b.h],['--pw',b.pw],['--px',px]].forEach(([k,v])=>root.style.setProperty(k, Math.round(v)+'px'));
    if(b.ph) root.style.setProperty('--ph', Math.round(b.ph)+'px'); else root.style.removeProperty('--ph');   // a sheet's height, when the workspace made room for it under the chart
    if(b.resized) renderChart();                 // the chart gave up some width to the panel
    const f=_afterOpen; _afterOpen=null; if(f) setTimeout(f, 0);
  } else if(was){ sheetMode(false); const refit=_sheetFit; _sheetFit=false; _sheetPx=0; if(was.resized || refit) renderChart(); const t=el('tilectl'); if(t) t.focus(); if(_popAfter){ _popAfter=false; setTimeout(openPop, 0); } }
};
function tileControls(open, then){
  if(_closing) return;
  if(open === !!TILE_BOX){ if(open && then) then(); return; }
  _afterOpen = open ? (then||null) : null;
  if(inWorkspace()){ window.parent.ccmTilePanel(window, open); return; }
  if(!open){ const ms=window.ccmTileClosing(); if(ms) setTimeout(()=>window.ccmTileBox(null), ms); else window.ccmTileBox(null); return; }
  const W=window.innerWidth, H=window.innerHeight, side=W>=PANEL_W+320;
  if(!isEmbed()){ window.ccmTileBox({x:0,y:0,w:W,h:H,side:isLandscapePhone()?'right':'bottom',pw:W,resized:isLandscapePhone()}); phoneSheet(); return; }   // turned on its side, the chart redraws beside the panel
  window.ccmTileBox(side ? {x:0,y:0,w:W-PANEL_W,h:H,side:'right',pw:PANEL_W,resized:true} : {x:0,y:0,w:W,h:H,side:'bottom',pw:W});
}
const tileFullHref=()=>location.pathname+location.search.replace(/([?&])embed=1(&|$)/,(m,a,b)=>b?a:'');
function setupTile(){
  const cap=el('chartcap'), page=document.querySelector('.bb-page'); if(!cap || !page || el('tilebar')) return;
  const bar=document.createElement('div'); bar.id='tilebar'; bar.className='tilebar';
  bar.innerHTML='<div class="tilechips" id="tilechips"></div><button type="button" class="tilebtn tilegear" id="tilectl" aria-expanded="false" aria-label="Chart controls" title="Chart controls">'+CTL_SVG+'</button>';
  cap.insertAdjacentElement('afterend', bar);
  // The panel holds the page's own controls: they are moved, not copied, so every one works as it does on the full page.
  const panel=document.createElement('aside'); panel.id='tilepanel'; panel.className='tilepanel'; panel.setAttribute('aria-label','Chart controls');
  panel.innerHTML='<div class="tilepanel-head"><div class="tphandle" id="tphandle" role="button" tabindex="0" aria-label="Resize the controls"><i></i></div><span>Chart controls</span><button type="button" class="tilebtn tileshare" id="tileshare" aria-label="Share or copy this chart" title="Share or copy this chart"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg></button><button type="button" class="tilebtn on" id="tiledone">Done</button></div>';
  const full=document.createElement('a'); full.className='tilefull'; full.id='tilefull'; full.target='_top'; full.textContent='Open the full page \u203a';
  full.href=tileFullHref();
  panel.appendChild(full);
  page.appendChild(panel);
  el('tilectl').onclick=openGear;
  el('tiledone').onclick=()=>tileControls(false);
  el('tileshare').onclick=()=>{ if(window.ChartShare) window.ChartShare.share(); };   // a phone's Share: in the sheet's heading, beside Done
  sheetHandle(el('tphandle'));
  { const plot=el('chart'); if(plot) plot.addEventListener('click', ()=>{ if(TILE_BOX) tileControls(false); }); }   // a press on the chart closes it too
  document.addEventListener('keydown', e=>{ if(e.key==='Escape' && TILE_BOX) tileControls(false); });
  // The panel stays until the reader closes it (the gear, Done, Escape, a press on the chart). A press elsewhere does
  // not close it: a control that redraws itself (line or bar on a series chip) is gone from the
  // page by the time its press is heard, and so looked like a press outside.
  new MutationObserver(()=>el('tilectl').setAttribute('aria-expanded', String(document.documentElement.classList.contains('ctl-open'))))
    .observe(document.documentElement, {attributes:true, attributeFilter:['class']});
}
// Where the controls live (2026-11-27). A tile keeps all three blocks in the panel; a phone page
// keeps the tabs on the page (Deals is one of them) and puts the picker and the settings rail in
// the panel, which rises from the foot as a sheet; a desktop page has them where the markup put
// them. They are moved, never copied, and each remembers its place, so a window dragged from
// phone width to desktop width gets its page back.
const GEAR_PARTS=['.selector','.mtabs','.chartrail'], _home={};
const gearParts=()=>isEmbed() ? GEAR_PARTS : isPhone() ? ['.selector','.chartrail'] : [];
function placeControls(){
  const panel=el('tilepanel'), foot=el('tilefull'); if(!panel) return;
  const want=gearParts();
  GEAR_PARTS.forEach(q=>{
    const n=document.querySelector(q); if(!n) return;
    if(!_home[q]){ _home[q]=document.createComment('home of '+q); n.parentNode.insertBefore(_home[q], n); }
    const inside=n.parentNode===panel;
    if(want.includes(q) && !inside) panel.insertBefore(n, foot);
    else if(!want.includes(q) && inside) _home[q].parentNode.insertBefore(n, _home[q].nextSibling);
  });
  if(!want.length && TILE_BOX) window.ccmTileBox(null);
}
// A phone's sheet: the chart is brought to the top of the screen and the sheet takes what is
// left beneath it, so the reader watches the chart change (never less than 40% of the screen).
function setSheet(px){ _sheetPx=Math.round(px); document.documentElement.style.setProperty('--sheet', _sheetPx+'px'); }
function phoneSheet(){
  const root=document.documentElement, r=el('export-region'), c=el('chart');
  if(isLandscapePhone() || !r || !c){ _sheetPx=0; root.style.removeProperty('--sheet'); return; }
  const H=window.innerHeight;
  setSheet(H*0.7);     // room to scroll first: the page ends in the sheet's height (css)
  r.scrollIntoView({block:'start', behavior:'auto'});
  // The chart is as tall as the screen allows (phoneHeight), which leaves the sheet no room: it is redrawn to
  // end where the sheet's least height (40% of the screen) begins, and drawn whole again when the sheet goes.
  if(c.getBoundingClientRect().bottom > H*0.6 - 8 + 1){ setSheet(H*0.4); _sheetFit=true; renderChart(); return; }
  const left=H - c.getBoundingClientRect().bottom - 8;
  setSheet(Math.max(H*0.4, Math.min(left, H*0.7)));
}
// The sheet's handle (2026-12-17): the grey bar at its top follows the finger, and the sheet keeps the height it
// is left at, between a quarter of the screen and 92% of it; left under a fifth, it closes. The chart is redrawn
// to end where the sheet begins. A press (or Enter) takes it between tall and its usual height; the arrow keys
// move it a tenth of the screen.
function sheetHandle(h){
  if(!h) return;
  const root=document.documentElement, H=()=>window.innerHeight, tall=()=>el('tilepanel').getBoundingClientRect().height;
  const settle=px=>{
    if(isLandscapePhone() || !isPhone()) return;
    if(px < H()*0.2){ tileControls(false); return; }
    setSheet(Math.max(H()*0.25, Math.min(px, H()*0.92)));
    const r=el('export-region'); if(r) r.scrollIntoView({block:'start', behavior:'auto'});
    _sheetFit=true; renderChart();
  };
  const press=()=>settle(tall() > H()*0.6 ? H()*0.4 : H()*0.85);
  let y0=null, h0=0, moved=false, dragged=false;
  h.addEventListener('pointerdown', e=>{ if(isLandscapePhone() || !isPhone()) return; y0=e.clientY; h0=tall(); moved=false;
    try{ h.setPointerCapture(e.pointerId); }catch(x){} root.classList.add('sheet-drag'); });
  h.addEventListener('pointermove', e=>{ if(y0==null) return; const dy=e.clientY-y0; if(Math.abs(dy)>4) moved=true;
    if(moved) root.style.setProperty('--sheet', Math.round(Math.max(60, Math.min(h0-dy, H()*0.92)))+'px'); });
  const drop=()=>{ if(y0==null) return; y0=null; root.classList.remove('sheet-drag');
    if(moved){ dragged=true; setTimeout(()=>{ dragged=false; }, 0); settle(tall()); } };
  h.addEventListener('pointerup', drop); h.addEventListener('pointercancel', drop);
  h.addEventListener('click', ()=>{ if(dragged){ dragged=false; return; } press(); });
  h.addEventListener('keydown', e=>{
    if(e.key==='Enter' || e.key===' '){ e.preventDefault(); press(); }
    else if(e.key==='ArrowUp'){ e.preventDefault(); settle(tall()+H()*0.1); }
    else if(e.key==='ArrowDown'){ e.preventDefault(); settle(tall()-H()*0.1); } });
}
setupTile(); placeControls();
// A phone shows every measure tab at once as one segmented row, which needs short names
// (2026-11-28: the full words ran off the screen's right edge). The short name rides on the tab
// as data-short and the stylesheet prints it on a phone; the tab's text, and so its accessible
// name, stays the full word.
const TAB_SHORT={dq_60plus_pct:'DQ', cnl_ratio:'Losses', repo_rate:'Repos', recovery_rate:'Recovs', rv_gl_cum_ratio:'Resid.',
                 turn_in_ratio:'Turn-in', deals:'Deals', dq:'DQ', co:'C/Os', pr:'Pmt', yld:'Yield', xs:'XS', bal:'Bal.'};
document.querySelectorAll('.mtabs button').forEach(b=>{
  const short=TAB_SHORT[b.dataset.metric||b.dataset.tab];
  if(short){ b.dataset.short=short; if(!b.title) b.title=b.textContent.trim(); }
});
// The tile's legend: a chip per series (swatch, short name, newest value) and the picker's
// button, named for what it picks ("Issuers ▾"; a page sets window.KIT_PICK_LABEL). It read
// "+ Add", which undersold it: the picker also drops and swaps. A view of one subject with no
// series chips (a vintage view) has the subject itself as the button ("Ford (FCAOT) ▾"; the
// page's window.kitSubject names it).
const pickLabel=()=>typeof window.KIT_PICK_LABEL==='string'?window.KIT_PICK_LABEL:'Issuers';
// A phone's Overview pane has two sheets (2026-12-01): the corner button's holds the list alone
// ("which"), the gear's holds everything else ("how") and a line that leads to the list. One
// panel, told which it is by html.ctl-pick; anywhere else the one panel holds it all, as before.
const pickTop=()=>document.documentElement.classList.contains('ws-pick-top');
function sheetMode(pick){
  const on=!!pick && pickTop(); document.documentElement.classList.toggle('ctl-pick', on);
  const h=document.querySelector('#tilepanel .tilepanel-head span'); if(h) h.textContent=on ? pickLabel() : 'Chart controls';
  const b=el('issbtn'); if(b) b.dataset.kind=pickLabel();
  if(!on){ const p=el('isspanel'); if(p) p.classList.remove('open'); }
}
// A desktop pane (html.ws-pick-desk, 2026-12-01, the owner's request: every button its own job). The
// corner button lets the list down under itself (html.pick-pop: the panel, drawn as a small
// dropdown holding the list and a search field); the gear's panel holds how the chart is drawn
// and not the list; the measure is a menu in the pane's top row (workspace.js). The dropdown
// goes at a press outside it, Escape, the button again, or when the pane loses the pointer.
const pickDesk=()=>document.documentElement.classList.contains('ws-pick-desk');
const popOpen=()=>document.documentElement.classList.contains('pick-pop');
let _popAfter=false;
function pickFilter(){
  const q=el('pickq'), p=el('isspanel'); if(!q || !p) return;
  const w=q.value.trim().toLowerCase();
  p.querySelectorAll('label').forEach(l=>{ l.hidden=!!w && !l.textContent.toLowerCase().includes(w); });
}
function openPop(){
  if(TILE_BOX){ _popAfter=true; tileControls(false); return; }      // the gear's panel leaves first
  const wrap=el('isswrap'), p=el('isspanel'), b=el('issbtn'); if(!wrap || !p) return;
  if(!el('pickq')){
    const q=document.createElement('input'); q.type='search'; q.id='pickq'; q.className='pickq'; q.autocomplete='off';
    q.placeholder='Search '+pickLabel().toLowerCase()+'\u2026'; q.setAttribute('aria-label','Search '+pickLabel().toLowerCase());
    q.addEventListener('input', pickFilter); q.addEventListener('click', e=>e.stopPropagation());
    wrap.insertBefore(q, p);
    new MutationObserver(pickFilter).observe(p, {childList:true});      // a pick redraws the list: the search still holds
  }
  document.documentElement.classList.add('pick-pop');
  const t=el('tileadd'); if(t) t.setAttribute('aria-expanded','true');
  if(b && !p.classList.contains('open')) b.click();
  if(!('ontouchstart' in window)) el('pickq').focus();
}
function closePop(){
  if(!popOpen()) return;
  document.documentElement.classList.remove('pick-pop');
  const p=el('isspanel'), q=el('pickq'), t=el('tileadd');
  if(p) p.classList.remove('open'); if(q){ q.value=''; pickFilter(); } if(t) t.setAttribute('aria-expanded','false');
}
window.ccmPickClose=closePop;
document.addEventListener('click', e=>{ if(popOpen() && !e.target.closest('#tilepanel, #tileadd')) closePop(); }, true);
document.addEventListener('keydown', e=>{ if(e.key==='Escape' && popOpen()){ closePop(); const t=el('tileadd'); if(t) t.focus(); } });
window.addEventListener('blur', closePop);
// the list let down by the page itself (vintage curves, asked of All Issuers: "pick one") comes as the dropdown too
{ const p=el('isspanel'); if(p) new MutationObserver(()=>{ if(pickDesk() && !popOpen() && p.classList.contains('open')) openPop(); }).observe(p, {attributes:true, attributeFilter:['class']}); }
function openPicker(){
  if(pickDesk()){ if(popOpen()) closePop(); else openPop(); return; }
  if(pickTop() && TILE_BOX && document.documentElement.classList.contains('ctl-pick')){ tileControls(false); return; }   // the corner button again puts its sheet away
  sheetMode(true);
  tileControls(true, ()=>{ const b=el('issbtn'), p=el('isspanel'); if(b && !(p && p.classList.contains('open'))) b.click(); });
}
function openGear(){
  closePop();
  if(TILE_BOX && document.documentElement.classList.contains('ctl-pick')){ sheetMode(false); return; }   // from the list's sheet the gear turns to its own
  sheetMode(false); tileControls(!TILE_BOX);
}
// In the gear's sheet the picker's own button is the line that leads to the list.
document.addEventListener('click', e=>{
  if(!pickTop() || !TILE_BOX || document.documentElement.classList.contains('ctl-pick') || !e.target.closest('#issbtn')) return;
  e.stopPropagation(); e.preventDefault(); openPicker();
}, true);
// A tile's chips keep to one row: those that do not fit give way to "+N more", which opens the
// controls. (They used to wrap, and a tile with a second row of chips had its plot lower than
// its neighbour's.)
function fitChips(){
  const box=el('tilechips'), more=el('tilemore'); if(!box || !more) return;
  const chips=[...box.querySelectorAll('.tchip:not(.tadd)')];
  chips.forEach(c=>{ c.hidden=false; }); more.hidden=true;
  if(!isEmbed() || window.innerWidth<480) return;     // a phone's one tile wraps its chips: it has no neighbour to line up with
  for(let n=1; n<chips.length && box.scrollWidth>box.clientWidth+1; n++){
    chips[chips.length-n].hidden=true; more.hidden=false; more.textContent='+'+n+' more';
  }
}
// A phone's Overview pane has the picker's button at its top right (html.ws-pick-top): the title
// leaves it the room it takes, whatever its label (an issuer's name can be long).
function pickRoom(){ const b=el('tileadd'); if(b) document.documentElement.style.setProperty('--pick-w', (b.offsetWidth+14)+'px'); }
try{ new MutationObserver(pickRoom).observe(document.documentElement,{attributes:true,attributeFilter:['class']}); }catch(e){}     // the Overview sets the class after the page has drawn
function renderTileChips(list){
  const box=el('tilechips'); if(!box) return;
  const solo=!(list||[]).length && typeof window.kitSubject==='function' ? (window.kitSubject()||'') : '';
  const drop=(list||[]).length>1 && typeof window.unsel==='function';     // the last series stays
  // The picker leads the row (2026-11-28): which issuers is the first thing a reader reaches for,
  // so it is the first thing in the row, a filled button, and the series' chips follow it.
  const pick=solo ? `<button type="button" class="tchip tadd tpick tsolo" id="tileadd" title="Choose another"><span class="tp-name">${esc(solo)}</span><span class="tp-kind">${esc(pickLabel())}</span> \u25be</button>`
                  : `<button type="button" class="tchip tadd tpick" id="tileadd">${esc(pickLabel())} \u25be</button>`;
  box.innerHTML=pick+(list||[]).map(s=>`<span class="tchip${drop&&s.tk?'':' nox'}"><i style="background:${s.color}"></i>${esc(s.short||s.name)}${s.val?` <b>${esc(s.val)}</b>`:''}${drop&&s.tk?`<button type="button" class="tx" data-tk="${esc(s.tk)}" aria-label="Remove ${esc(s.short||s.name)}" title="Remove">×</button>`:''}</span>`).join('')
    +'<button type="button" class="tchip tadd tmore" id="tilemore" hidden></button>';
  box.querySelectorAll('.tx').forEach(b=>b.onclick=()=>window.unsel(b.dataset.tk));
  el('tileadd').onclick=openPicker;
  el('tilemore').onclick=()=>tileControls(true);
  pickRoom(); fitChips();
}
function applyViewMode(){   // returns true when the layout changed
  const w = innerWidth, h = innerHeight;
  const c = document.documentElement.classList, before = c.contains('bb-phone') + ':' + c.contains('bb-land');
  if(isEmbed()){ c.remove('bb-phone','bb-land'); return before !== 'false:false'; }
  const land = w > h && h <= 500;
  c.toggle('bb-land', land); c.toggle('bb-phone', land || w <= 640);
  const changed = before !== c.contains('bb-phone') + ':' + c.contains('bb-land');
  if(changed){ if(TILE_BOX) window.ccmTileBox(null); placeControls(); }   // the sheet does not survive a turn of the phone
  return changed;
}
const scroller = () => document.getElementById('main') || document.scrollingElement;
const visibleHeight = () => (scroller() && scroller().clientHeight) || window.innerHeight;
// Legend under the plot, columns by screen width — the Explorer's legendColumns().
const legendCols=()=>isPhone()?4:window.matchMedia('(max-width:1024px)').matches?6:9;
// Issuer names ("Santander (SDART)") are long: fewer, wider columns on a phone.
// Landscape phone: height is the scarce dimension, so the legend goes to the
// right of the plot instead of under it.
const longCols=()=>Math.max(1,Math.min(6,Math.floor(((el('chart')||{}).clientWidth||600)/190)));   // issuer names need about 190px each
const legendCfg=(long)=>isLandscapePhone()
  ? {orient:"right",direction:"vertical",columns:long?1:2,columnPadding:8,labelLimit:long?150:70,labelFontSize:10.5,symbolSize:80,symbolLimit:1000,symbolType:"stroke",symbolStrokeWidth:2,title:null,rowPadding:2}
  : ({orient:"bottom",direction:"horizontal",columns:long?longCols():legendCols(),columnPadding:isPhone()?10:24,labelLimit:long?170:90,...(long||isPhone()?{title:null}:{}),symbolSize:110,symbolLimit:1000,symbolType:"stroke",symbolStrokeWidth:2});
// Calendar x-axis. The tick step is chosen from the pixels the plot has, not
// from the orientation: a label needs about 44px of room as a year and 70px as
// "Mar 2026" (labelFontSize 10–11); with less room per label the next coarser
// step is tried (months 1·2·3·6, years 1·2·5·10) and, when the coarsest still
// does not fit, the labels are angled, which needs about 18px each. Vega's
// own overlap removal stays on as the safety net. A 23-year card trust on a
// 260px plot (Safari at 150% zoom, or the iPhone Duo's outer screen) used to
// print every other year on top of its neighbour. `plotPx` is the box width
// less the y axis; the kit's own charts pass it from the box.
const AXIS_PX = {year: 44, month: 70, angled: 18};
function dateAxis(nMonths, plotPx){
  const px = plotPx > 0 ? plotPx : 640, months = nMonths > 0 ? nMonths : 120;
  const fits = (n, w) => n * w <= px;
  let a, n;
  if(months <= 24){
    const step = [1, 2, 3, 6].find(st => fits(Math.ceil(months / st), AXIS_PX.month)) || 6;
    n = Math.ceil(months / step);
    a = {tickCount: step === 1 ? "month" : {interval: "month", step}, format: "%b %Y"};
  } else {
    const years = Math.max(2, months / 12), labels = st => Math.max(2, Math.round(years / st));
    const step = [1, 2, 5, 10].find(st => fits(labels(st), AXIS_PX.year)) || 10;
    n = labels(step);
    // the first and the last year in full, those between as ’18 ’19 (the exhibits' rule)
    a = {tickCount: step === 1 ? "year" : {interval: "year", step}, format: "%Y",
         labelExpr: "datum.index==0||datum.index==1 ? timeFormat(datum.value,'%Y') : '\u2019'+timeFormat(datum.value,'%y')"};
  }
  a.labelOverlap = true;                       // parity: drops every other label only if they still collide
  a.labelSeparation = 4;
  if(isPhone()){ a.labelFontSize = 10; }
  if(!fits(n, months <= 24 ? AXIS_PX.month : AXIS_PX.year)){ a.labelAngle = -45; a.labelFontSize = 10; }
  return a;
}
// The plot's width: the box less the y axis (two when a series is on the right axis).
const plotWidth = (box, dual) => (box && box.clientWidth ? box.clientWidth : 0) - (dual ? 110 : 55);
// The Explorer's hover: a large invisible target that snaps to the nearest
// point, a dot on the point, and a dashed guide line down to the axis. The
// tooltip rides on the dot, so the reader never has to land on a 1.5px line.
function hoverLayers(data, x, y, tooltip, name){
  return [
    {data:{values:data}, params:[{name, select:{type:"point",nearest:true,on:"mouseover",clear:"mouseout"}}],
     mark:{type:"circle",opacity:0,size:900}, encoding:{x, y}},
    {data:{values:data}, mark:{type:"point",filled:true,size:90,strokeWidth:1.5},
     encoding:{x, y, color:tooltip.color,
       opacity:{condition:{param:name,empty:false,value:1},value:0}, tooltip:tooltip.rows}},
    {data:{values:data}, transform:[{filter:{param:name,empty:false}}],
     mark:{type:"rule",color:INK.base,strokeWidth:1,strokeDash:[3,3]}, encoding:{x}}
  ];
}
const VEGA_OPTS={actions:false,renderer:'svg',tooltip:{disableDefaultStyle:true}};
// Space kept clear beneath the plot: the source line (~15px), its gap, and
// deliberate breathing room so nothing sits flush against the window edge.
// Used by BOTH the initial height estimate and the corrective fit pass — when
// these disagreed the fit pass ran last and clawed the margin back.
const BOTTOM_RESERVE=78;
const bottomReserve=()=>isEmbed()?46:BOTTOM_RESERVE;   // a tile keeps one line for "Source & notes" and 12px of air under it
// A tile's plot sits in a fixed frame (2026-11-28), so the plots of the Overview's tiles line up:
// the same space at the left for the y-axis numbers, at the right for the labels at the lines'
// ends, above and below. Vega is told the plot's own size and these margins (autosize "none");
// left to fit its content, the plot moved with the width of a label or the height of a number.
// The macro tile uses the same numbers (generate_fred_dashboard.py, TILE_FRAME).
// left: room for the widest figure a rate's axis prints, "0.25%" (42 cut its first digit: the auto lease pane, to 2026-12-16)
const TILE_FRAME={left:48, right:104, plain:16, top:12, bottom:28};
// A pane shown alone (a phone, a narrow window: the Overview's one-pane view, workspace.js narrowQ)
// has no neighbour to line up with, so its right-hand space is what its end labels need and no
// more (2026-12-02: a phone's single-series pane gave 104px to a 60px label).
const paneAlone=()=>{ try{ return isEmbed() && window.parent!==window &&
  window.parent.matchMedia('(max-width: 900px), (orientation: landscape) and (max-height: 500px)').matches; }catch(e){ return false; } };
const endLabelRoom=(texts)=>Math.min(TILE_FRAME.right, Math.max(40, ...texts.map(([t,px])=>String(t||'').length*px))+20);
// A pane's vintage curves take the same frame (2026-11-29): no axis title under the plot and the
// legend in the right-hand space, so their x-axis meets a time series' beside them.
function tileVintageFrame(box){
  const tf=TILE_FRAME;
  return {width:Math.max(120, (box.clientWidth||0)-tf.left-tf.right), height:Math.max(80, chartHeight(1,6)+30-tf.top-tf.bottom),
          padding:{left:tf.left, right:tf.right, top:tf.top, bottom:tf.bottom}, autosize:"none"};
}
const tileLegend=(title)=>({orient:"right",direction:"vertical",title:title,titleFontSize:10.5,titlePadding:4,labelFontSize:10.5,labelLimit:TILE_FRAME.right-30,
  symbolSize:60,symbolType:"stroke",symbolStrokeWidth:2,rowPadding:1,offset:8,symbolLimit:14});

function describeChart(box){   // the box is the image; the SVG's own node tree says nothing a reader needs
  const t=(el('viewTitle')||{}).textContent||'Chart';
  box.setAttribute('role','img'); box.setAttribute('aria-label', t+'. The Table display lists the same figures.');
  box.querySelectorAll('svg').forEach(s=>s.setAttribute('aria-hidden','true'));
}
function fitChart(box,spec,pass){
  // One corrective pass. The plot box is the only part Vega sizes to order;
  // axis, axis title and legend are added on top, so the rendered SVG is the
  // only honest measure of what the chart actually occupies.
  const svg=box.querySelector('svg'); if(!svg||typeof spec.height!=='number'||isLandscapePhone()) return;
  if(isPhone()){   // portrait: what the legend added under the plot comes off the plot, down to its floor
    // The box as drawn, not the first estimate: the chips over the chart are drawn after it and may wrap
    // to a second row, which moves the chart down. So the measure is taken once more a moment later.
    pass=pass||0;
    const extra=box.getBoundingClientRect().height-phoneRoom(box), h=Math.max(120, Math.round(spec.height-extra));   // 120: a plot with a legend under it may go below the 170 a plain chart keeps, so the whole chart stays on a short screen
    const later=sp=>pass<2 ? new Promise(r=>setTimeout(r,80)).then(()=>box.querySelector('svg')&&isPhone()&&!isLandscapePhone() ? fitChart(box,sp,pass+1) : null) : null;
    if(extra>4 && h<spec.height-4){ const sp={...spec,height:h}; return vegaEmbed(box,sp,VEGA_OPTS).then(r=>{ box._view=r&&r.view; describeChart(box); return later(sp); }).catch(()=>{}); }
    return later(spec);
  }
  const avail=(isEmbed()?tileBottom():window.innerHeight)-box.getBoundingClientRect().top-bottomReserve();
  const over=svg.getBoundingClientRect().height-avail;
  if(over>4 && spec.height-over>=(isEmbed()?80:200)){
    return vegaEmbed(box,{...spec,height:Math.round(spec.height-over)},VEGA_OPTS).then(r=>{ box._view=r&&r.view; describeChart(box); }).catch(()=>{});
  }
}
// The drawn chart's view is kept on its box (its scales place a reference line, below), and the box says when it is drawn.
function embed(box,spec){ if(typeof vegaEmbed==='undefined'){ box.innerHTML='<div class="chartph">loading chart library…</div>'; return; }
  box._view=null;
  return vegaEmbed(box,spec,VEGA_OPTS).then(r=>{ box._view=r&&r.view; describeChart(box); return fitChart(box,spec); })
    .then(()=>{ box.dispatchEvent(new CustomEvent('ccm-chart-drawn',{bubbles:true})); })
    .catch(e=>{box.innerHTML='<div class="chartph">chart error: '+esc(e.message)+'</div>';}); }
/* ---------- a reference line across the plot (2026-12-02: the Overview's threshold on a deal's chart) ----------
   A dashed line at a value of the y scale, named at its right end, with a handle to drag (or the up and down
   arrows). Drawn over the chart, not in it, so a redraw of the chart does not have to know of it: the page
   asks again when its box says "ccm-chart-drawn". o: {value, step, text(v), onSet(v)}; null takes the line away.
   A redraw while the reader is on the handle keeps the handle focused, and a value set by the arrows and not yet
   told is kept and told by the new line (2026-12-22: the page asks again each time a value is told, and the chart
   redraws its box, line and all, so a keyboard reader lost the handle). Both are kept on the box, which stays. */
function refLine(box,o){
  const old=box.querySelector(':scope > .refline'); if(old) old.remove();
  const ae=document.activeElement, had=!!box._refOn && (!ae || ae===document.body || box.contains(ae)), held=box._refHeld;
  box._refOn=false;
  const view=box._view, svg=box.querySelector('svg'); if(!o||!view||!svg) return;          // no line now: a press not yet told is still told
  let ys; try{ ys=view.scale('y'); }catch(e){ return; }
  if(!ys||!ys.invert) return;
  clearTimeout(box._refKt); box._refHeld=null;                                              // the new line tells it instead
  if(!document.getElementById('refline-css')){ const st=document.createElement('style'); st.id='refline-css'; st.textContent=
    '.refline{position:absolute;height:0;border-top:2px dashed #a3261c;z-index:3;pointer-events:none}'
    +'.refline span{position:absolute;right:20px;bottom:5px;font:600 12px Inter,system-ui,sans-serif;color:#a3261c;background:rgba(255,255,255,.92);padding:1px 6px;border-radius:4px;white-space:nowrap}'
    +'.refline.low span{bottom:auto;top:5px}'
    +'.refline button{position:absolute;right:-9px;top:-11px;width:20px;height:20px;padding:0;border-radius:10px;background:#fff;border:2px solid #a3261c;box-shadow:0 1px 4px rgba(0,0,0,.2);cursor:ns-resize;pointer-events:auto;touch-action:none}'
    +'.refline button::before{content:"";position:absolute;left:4px;top:4px;width:8px;height:8px;background:radial-gradient(circle,#a3261c 1.1px,transparent 1.4px) 0 0/4px 4px}'
    +'.refline button:focus-visible{outline:2px solid #0034a5;outline-offset:2px}';
    document.head.appendChild(st); }
  if(getComputedStyle(box).position==='static') box.style.position='relative';
  const org=view.origin(), pad=view.padding()||{}, b=box.getBoundingClientRect(), r=svg.getBoundingClientRect();   // the plot's corner: the view's padding, then its origin
  const left=r.left-b.left+(pad.left||0)+org[0], top=r.top-b.top+(pad.top||0)+org[1], w=view.width(), h=view.height(), step=o.step||0.0005;
  const line=document.createElement('div'); line.className='refline'; line.style.left=left+'px'; line.style.width=w+'px';
  const lab=document.createElement('span'), grip=document.createElement('button'); grip.type='button';
  line.appendChild(lab); line.appendChild(grip); box.appendChild(line);
  let v=(held!=null) ? held : o.value;
  const place=()=>{ const y=ys(v), off=y<0||y>h, at=Math.max(0,Math.min(h,y));
    line.style.top=(top+at-1)+'px'; line.classList.toggle('low',at<22);
    lab.textContent=o.text(v)+(off?(y<0?' (above this chart)':' (below this chart)'):'');
    grip.setAttribute('aria-label',o.text(v)+'. Drag, or press the up and down arrows, to change it'); };
  place();
  const snap=x=>Math.round(x/step)*step;
  let id=null;
  grip.addEventListener('pointerdown',e=>{ id=e.pointerId; try{ grip.setPointerCapture(id); }catch(x){} e.preventDefault(); });
  grip.addEventListener('pointermove',e=>{ if(e.pointerId!==id) return;
    const y=Math.max(0,Math.min(h,e.clientY-box.getBoundingClientRect().top-top)); v=snap(ys.invert(y)); place(); });
  const drop=e=>{ if(e.pointerId!==id) return; id=null; if(o.onSet) o.onSet(v); };
  grip.addEventListener('pointerup',drop); grip.addEventListener('pointercancel',drop);
  grip.addEventListener('focus',()=>{ box._refOn=true; });
  grip.addEventListener('blur',()=>{ if(grip.isConnected) box._refOn=false; });      // a handle taken away with the redraw is not a reader leaving it
  const tell=()=>{ clearTimeout(box._refKt); box._refHeld=v; box._refKt=setTimeout(()=>{ box._refHeld=null; if(o.onSet) o.onSet(v); },500); };
  grip.addEventListener('keydown',e=>{ if(e.key!=='ArrowUp'&&e.key!=='ArrowDown') return; e.preventDefault();
    v=snap(v+(e.key==='ArrowUp'?1:-1)*step*(e.shiftKey?10:1)); place(); tell(); });
  if(held!=null) tell();
  if(had) grip.focus({preventScroll:true});
}
function hideChips(){ const g=el('seriesgroup'); if(g)g.style.display='none'; const b=el('serieschips'); if(b)b.innerHTML=''; renderTileChips([]); }
function renderSeriesChips(list, showAxis){   // each chart series: [swatch] name [≡|▋] [L|R]  (live-dashboard chip model)
  const bar=el('serieschips'), g=el('seriesgroup'); if(!bar) return;
  if(!list||!list.length){ hideChips(); return; }
  renderTileChips(list);
  if(g)g.style.display='';
  const drop=list.length>1 && typeof window.unsel==='function';
  bar.innerHTML=list.map(s=>{
    const mk=seriesMark(s.key), ax=seriesAxis(s.key);
    const mb=['line','bar'].map(m=>`<button class="cm ${mk===m?'on':''}" title="${m}" onclick="setSeriesMark('${s.key}','${m}')">${m==='line'?'≡':'▮'}</button>`).join('');
    const ab=showAxis?`<span class="cgrp">${['left','right'].map(a=>`<button class="cm ${ax===a?'on':''}" title="${a} axis" onclick="setSeriesAxis('${s.key}','${a}')">${a==='left'?'L':'R'}</button>`).join('')}</span>`:'';
    const val=s.val?`<span class="sval">${esc(s.val)}</span>`:'';
    // a series is taken off here as it is at its chip over the chart (2026-12-16): the last one stays
    const x=drop&&s.tk?`<button type="button" class="sx" data-tk="${esc(s.tk)}" aria-label="Remove ${esc(s.name)}" title="Remove">×</button>`:'';
    return `<span class="schip"><span class="ssw" style="background:${s.color}"></span><span class="snm">${esc(s.name)}</span>${val}<span class="cgrp">${mb}</span>${ab}${x}</span>`;
  }).join('');
  bar.querySelectorAll('.sx').forEach(b=>b.onclick=()=>window.unsel(b.dataset.tk));
}
// Portrait phone: the plot takes what the screen has left under the chart's top edge, so the x-axis and
// the source line sit above the tab bar without a scroll, on a short screen and a tall one alike (it was a
// fixed 280px, which a short, wide phone cut off at the axis). Measured against the smallest viewport
// (100svh), which does not change as the browser's bars slide away, so a scroll never resizes the chart.
// Between 170px and 440px; a legend under the plot is taken off by fitChart's corrective pass.
let _svh=null;
function smallViewport(){
  if(!_svh){ _svh=document.createElement('div'); _svh.style.cssText='position:fixed;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none'; document.body.appendChild(_svh); }
  return _svh.offsetHeight || window.innerHeight;
}
function phoneBottom(box){   // where the chart must end: the tab bar's top edge, less everything the page draws under the chart (the source line and its margins)
  const nav=document.getElementById('mobile-nav'), src=document.querySelector('.chart-src');
  const tail=src ? Math.max(20, src.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom) : 30;
  return smallViewport() - ((nav && nav.offsetHeight) || 0) - tail - 8;
}
function phoneTop(box){ const sc=scroller(); return box.getBoundingClientRect().top + (window.scrollY||0) + ((sc && sc!==document.scrollingElement && sc.scrollTop) || 0); }
function phoneRoom(box){   // the height the chart's box may take
  const r=el('export-region');
  if(_sheetFit && r) return window.innerHeight - (_sheetPx || window.innerHeight*0.4) - 8 - (box.getBoundingClientRect().top - r.getBoundingClientRect().top);   // above the open sheet, the chart's region at the top of the screen
  return phoneBottom(box) - phoneTop(box);
}
function phoneHeight(){
  const box=el('chart'); if(!box) return 280;
  return Math.max(170, Math.min(440, Math.round(phoneRoom(box) - 46)));   // 46: the x-axis labels under the plot and the box's own padding
}
function chartHeight(nEntries, nCols){
  if(isLandscapePhone()){
    // Title, plot, axis and source line together fill the screen: the reader
    // sees the whole chart without scrolling; the controls are a scroll away.
    const head = el('viewTitle').offsetHeight + el('chartcap').offsetHeight;   // the chips sit in the title's row here (css), so they cost no height
    const xh = LOOK() && el('xhead');                                          // the look's header has its accent bar and margins too
    return Math.max(140, Math.round(visibleHeight() - (xh ? Math.max(head, xh.offsetHeight + 8) : head) - 46 - 26 - 14));
  }
  if(isPhone()) return phoneHeight();
  nEntries = nEntries || 1; nCols = nCols || 6;
  // Whatever remains below the chart's top edge, less room for the source
  // line and the panel's own padding. Floored so it never collapses to a
  // sliver on a short window; above the floor the page scrolls instead
  // (see the body media query).
  const box = el('chart');
  if(!box) return 400;
  const top = box.getBoundingClientRect().top + window.scrollY;
  // Below the plot box Vega still draws: x-axis labels + title (~46) and the
  // bottom legend (~22 per row). BOTTOM_RESERVE keeps the source line clear
  // of the window edge on top of that.
  const legendRows = Math.max(1, Math.ceil(nEntries/Math.max(1,nCols)));
  // A tile: the plot takes exactly what is left above the x-axis labels and the source line, so
  // nothing falls below the tile's edge; a legend (vintage curves, the year overlay) is taken
  // off by fitChart's corrective pass.
  if(isEmbed()) return Math.max(90, Math.round(tileBottom() - top - 30 - bottomReserve()));
  const chrome = 46 + (legendRows*22) + bottomReserve();
  return Math.max(260, Math.round(window.innerHeight - top - chrome));
}
// Landscape phone: after loading, rotating, or any tab/control change, settle
// the page on the chart so it fills the screen and the result is in view.
let _focusNext = true;
function focusChart(){
  if(!isLandscapePhone()) return;
  const r = el('export-region'); if(r) r.scrollIntoView({block:'start', behavior:'smooth'});
}
document.addEventListener('click', e=>{ if(e.target.closest('.mtabs, .chartrail, #assetseg, #isspanel')) _focusNext=true; }, true);
addEventListener('orientationchange', ()=>{ _focusNext=true; });
// Desktop: the page does not scroll (the chart is sized to the window), so the
// control rail must — with the credit-score, vehicle and year-over-year
// groups it can be taller than a laptop window, and Range sat below the edge.
function fitRail(){
  const rail = document.querySelector('.chartrail'); if(!rail) return;
  if(isEmbed() || (LOOK() && !isPhone())){ rail.style.maxHeight=''; rail.style.overflowY=''; return; }   // in a tile the rail is inside the controls panel; in the look it is a panel over the chart's right side (css)
  if(isPhone() || document.body.scrollHeight > window.innerHeight + 1){ rail.style.maxHeight = ''; rail.style.overflowY = ''; return; }
  rail.style.maxHeight = Math.max(200, Math.round(window.innerHeight - rail.getBoundingClientRect().top - 12)) + 'px';
  rail.style.overflowY = 'auto';
}
// The calendar (time-series) chart: per-series chips (line/bar + L/R axis),
// dual axes via yL/yR fields, the Explorer's hover. `o`: axisTitle, axisFormat(vals),
// tip {series,x,y}, valueFormat, extraRows, boldTest (Vega expression), nEntries, xTitle.
// A series with `seg` set is one piece of a line drawn in pieces (a gap breaks it); with `dash` set, that
// piece is drawn dashed (a provisional reading). Opt-in, for series that carry an uncertainty:
// o.band (each point's extra holds lo/hi: a shaded margin per series) and o.points (a dot per point,
// drawn hollow and grey where the point's extra has flag:true). o.yZero:false lets a rate axis fit its data.
function calendarChart(box,S,o){
  const grps=[...new Set(S.map(s=>s.grp))], col=g=>S.find(s=>s.grp===g).color;
  // The newest reading of each series: its chip says it, and so does the label at its line's end.
  const lastOf=g=>{ let b=null; S.filter(s=>s.grp===g).forEach(s=>s.pts.forEach(p=>{ if(p[1]!=null && (!b||p[0]>=b[0])) b=p; })); return b; };
  const allVals=S.flatMap(s=>s.pts.map(p=>p[1])).filter(v=>v!=null), vMax=Math.max(0,...allVals.map(Math.abs));
  const axF=o.axisFormat(allVals), vf=o.valueFormat||'.2%';
  // the label's own format: a signed change keeps its sign, a rate reads to a tenth (a hundredth under 2%)
  const labF=o.labelFormat || (axF[0]==='+' ? axF : /%$/.test(vf) ? (vMax<0.02?'.2%':'.1%') : vf);
  // CALENDAR: per-series chips (line/bar + L/R axis) → dual-axis via yL/yR fields
  renderSeriesChips(grps.map(g=>({key:g,name:g,tk:(S.find(x=>x.grp===g)||{}).tk,short:(S.find(x=>x.grp===g)||{}).short,color:col(g),val:lastOf(g)?fmtNum(lastOf(g)[1],labF):''})), grps.length>1);
  // Up to four series are named at their line ends, so the legend goes; past four it stays.
  // a pane names its series by ticker at the lines' ends, as a narrow plot does: its right-hand
  // space is fixed (TILE_FRAME), and "Synchrony (SYNIT)" was cut to "Synchrony (..."
  const tight=(box.clientWidth||0)<560 || isEmbed();
  const LK=LOOK(), ph=isPhone(), one=grps.length===1;
  let direct=grps.length<=4;
  // One series: the title names it, so its end label is the value and the period alone.
  const shortOf=g=>{ const s=S.find(x=>x.grp===g); return tight && s.short ? s.short : g; };
  let solo=grps.length===1;
  let labPx=solo ? (LK?(ph?96:122):78) : direct ? Math.min(tight?(LK?132:120):(LK?270:230), Math.max(...grps.map(g=>(shortOf(g).length+7)*(tight?(LK?7:6.4):(LK?8.2:7.1))))+14) : 0;
  // The labels need the plot to keep its width: on a screen too narrow for both (a folded phone's
  // outer screen, Safari at 150%) the plot wins and the legend names the series, as past four.
  if(labPx && plotWidth(box, false)-labPx < 190){ direct=false; solo=false; labPx=0; }
  const data=[]; S.forEach(s=>{ const ax=seriesAxis(s.grp); s.pts.forEach(([x,y,xl,extra])=>data.push({x,xl,series:s.series,grp:s.grp,seg:s.seg||s.series, dash:!!s.dash, yL:ax==='left'?y:null, yR:ax==='right'?y:null, ...(extra||{})})); });
  const nMonths=new Set(data.map(d=>String(d.x).slice(0,7))).size;
  const dual = grps.some(g=>seriesAxis(g)==='right') && grps.some(g=>seriesAxis(g)==='left');
  // A calendar axis needs no title; a page passes xTitle only when the dates mean something else.
  const X={field:"x",type:"temporal",title:isEmbed()?null:(o.xTitle||null),    // a tile's x-axis carries no title: it would lift that tile's axis above its neighbours'

           axis:{...dateAxis(nMonths, (plotWidth(box, dual)-labPx)/(LK?1.25:1)), titleAnchor:"start", titleLimit:Math.max(120, plotWidth(box, dual)-labPx)}};
  // The look: larger axis type, and room at the plot's left for the figures that sit on the gridlines.
  const onLines=LK && !dual;
  if(LK){ const a=X.axis; a.labelFontSize=a.labelAngle ? (ph?11:12) : (ph?12.5:14); a.tickSize=ph?5:6; a.labelPadding=ph?6:8; }
  if(onLines){ const ds=data.map(d=>+new Date(d.x)).filter(t=>!isNaN(t)); if(ds.length){ const t0=Math.min(...ds), t1=Math.max(...ds);
    X.scale={domain:[t0-Math.max(t1-t0, 30*864e5)*(tight?0.13:0.06), t1+864e5], nice:false}; } }
  const C={field:"grp",type:"nominal",title:"Series",scale:{domain:grps,range:grps.map(col)}};
  const T=o.tip;
  // One group per axis side: that side's lines/bars AND its hover layers share
  // one y encoding — one scale, one axis. (A hover layer with a y of its own
  // made Vega draw a second default axis on each side, two scales printed on
  // top of each other.) With series on both sides, the two groups get
  // independent scales: the point of putting a series on the right axis.
  const side=(sd)=>{
    const yf = sd==='left'?'yL':'yR', gs=grps.filter(g=>seriesAxis(g)===sd);
    if(!gs.length) return null;
    // When both axes are in use, colour each axis like its series (one series)
    // so the reader can tell which line reads against which scale.
    const ac = dual && gs.length===1 ? {titleColor:col(gs[0]),labelColor:col(gs[0])} : {};
    // One scale: no axis title, the unit on the top tick. Two scales: each keeps its title, in its colour.
    const la=onLines ? lookAxis(o.axisFormat(data.map(r=>r[yf])), data.map(r=>r[yf]), o.yZero!==false, o.unit) : null;
    const Y={field:yf,type:"quantitative",title:dual?o.axisTitle:null,scale:la && la.domain ? {domain:la.domain,nice:false,zero:false} : {zero:o.yZero!==false,nice:true},
             axis:{...(la ? la.axis : {...unitAxis(o.axisFormat(data.map(r=>r[yf])),data.map(r=>r[yf])), ...(LK?{labelFontSize:ph?12.5:14}:{})}),grid:sd==='left'||!dual,orient:sd,...ac}};
    const d=data.filter(r=>r[yf]!=null);
    const marks=['line','bar'].map(mk=>{ const ms=gs.filter(g=>seriesMark(g)===mk); if(!ms.length) return null;
      return {data:{values:d.filter(r=>ms.includes(r.grp))},
        mark: mk==='bar'?{type:"bar",opacity:0.75}:LK?{type:"line",interpolate:"linear",strokeJoin:"round",strokeCap:"round"}:{type:"line",interpolate:"monotone"},
        encoding:{y:Y, detail:{field:"seg"},
          ...(mk==='line' ? {strokeWidth:{condition:{test:o.boldTest, value:LK?3.6:3}, value:LK?(one?3.4:2.8):2},
                             strokeDash:{condition:{test:"datum.dash", value:[5,4]}, value:[1,0]}} : {})}}; }).filter(Boolean);
    // The margin sits under the lines; the dots on top. Both read the same y scale as the lines.
    const band = o.band ? [{data:{values:d.filter(r=>r.lo!=null&&r.hi!=null&&!r.dash)},
        mark:{type:"area",interpolate:LK?"linear":"monotone",opacity:gs.length>2?0.10:0.16},
        encoding:{y:{...Y,field:"lo"}, y2:{field:"hi"}, detail:{field:"seg"}}}] : [];
    const dots = o.points ? [{data:{values:d},
        mark:{type:"point",filled:true,size:28,strokeWidth:1.6},
        encoding:{y:Y,
          fill:{condition:{test:"datum.flag || datum.dash", value:"#ffffff"}, field:"grp", type:"nominal", scale:C.scale, legend:null},
          stroke:{condition:{test:"datum.flag", value:"#8a929e"}, field:"grp", type:"nominal", scale:C.scale, legend:null}}}] : [];
    // The line's end: a dot with a white ring, and (to four series) the name and the newest value,
    // pushed apart so two close endings never print over one another.
    const lasts=gs.map(g=>({g, p:lastOf(g)})).filter(e=>e.p);
    const ends=lasts.map(e=>({x:e.p[0], [yf]:e.p[1], grp:e.g}));
    const endDots=[{data:{values:ends}, mark:{type:"point",filled:true,size:LK?(ph?80:100):64,stroke:"#fff",strokeWidth:2,opacity:1}, encoding:{y:Y}}];
    const ys=d.map(r=>r[yf]), lo=o.yZero!==false?Math.min(0,...ys):Math.min(...ys), hi=Math.max(...ys);
    const gap=((hi-lo)||1)*(LK?(tight?19:23):(tight?17:19))/Math.max(80,chartHeight(o.nEntries,6)-30);
    const xEnd=data.reduce((m,r)=>r.x>m?r.x:m,'');
    const labs=lasts.map(e=>({x:xEnd, [yf]:e.p[1], grp:e.g, nm:shortOf(e.g), v:e.p[1], xl:e.p[2]||''})).sort((a,b)=>a[yf]-b[yf]);
    labs.forEach((l,i)=>{ if(i && l[yf]-labs[i-1][yf]<gap) l[yf]=labs[i-1][yf]+gap; });
    const lim=isEmbed() ? {limit:TILE_FRAME.right-12} : {};     // a tile: a long name is cut, the space is fixed
    const endLabs = solo ? [
        {data:{values:labs}, transform:[{calculate:`format(datum.v, '${LK && labF==='.1%' ? '.2%' : labF}')${LK && o.unit && o.unit.suffix ? " + '"+o.unit.suffix+"'" : ''}`, as:"lab"}],     // the look reads a rate to a hundredth, as the exhibits do
         mark:{type:"text",align:"left",baseline:"bottom",dx:LK?13:10,dy:LK?0:1,fontSize:LK?(ph?19:22):16,fontWeight:LK?800:700,...lim},
         encoding:{y:Y, text:{field:"lab"}, color:{value:col(gs[0])}}},
        {data:{values:labs}, mark:{type:"text",align:"left",baseline:"top",dx:LK?13:10,dy:LK?5:4,fontSize:LK?(ph?12.5:14):11.5,fontWeight:500,...lim},
         encoding:{y:Y, text:{field:"xl"}, color:{value:INK.soft}}}]
      : direct ? [{data:{values:labs}, transform:[{calculate:`datum.nm + '  ' + format(datum.v, '${labF}')${LK && o.unit && o.unit.suffix ? " + '"+o.unit.suffix+"'" : ''}`, as:"lab"}],
        mark:{type:"text",align:"left",baseline:"middle",dx:LK?12:9,fontSize:LK?(tight?12.5:14.5):(tight?11.5:12.5),fontWeight:600,...lim},
        encoding:{y:Y, text:{field:"lab"}, color:{value:INK.text}}}] : [];
    return {layer: zeroRule(ys,Y,LK?1.6:1).concat(band, marks, dots, endDots, endLabs, hoverLayers(d, X, Y,
      {color:C, rows:[{field:"series",type:"nominal",title:T.series},{field:"xl",type:"nominal",title:T.x},{field:yf,type:"quantitative",title:T.y,format:o.valueFormat||".2%"}, ...(o.extraRows||[])]}, "hover"+sd))};
  };
  const groups=[side('left'),side('right')].filter(Boolean);
  const tf=TILE_FRAME, alone=paneAlone();
  // alone: one series needs its value (16px bold) and its period (11.5px); several need their longest name and value
  const fitR=!labPx ? tf.plain : !alone ? tf.right
    : solo ? endLabelRoom(grps.map(g=>lastOf(g)).filter(Boolean).flatMap(p=>[[fmtNum(p[1],labF),9.6],[p[2]||'',6.3]]))
    : Math.min(tf.right, labPx);
  const padR=fitR;
  const size=isEmbed() && !dual
    ? {width:Math.max(120, (box.clientWidth||0)-tf.left-padR), height:Math.max(80, chartHeight(o.nEntries,6)+30-tf.top-tf.bottom),
       padding:{left:tf.left, right:padR, top:tf.top, bottom:tf.bottom}, autosize:"none"}
    : {width:"container", height:chartHeight(o.nEntries,6)};
  return embed(box,{ $schema:"https://vega.github.io/schema/vega-lite/v5.json", ...size, background:null,
    // symbolOpacity: with a band, the legend would otherwise take the band's faint opacity.
    encoding:{ x:X, color:{...C, legend: !direct && grps.length>1 && !chipLegend() ? {...legendCfg(true), ...(o.band?{symbolOpacity:1}:{})} : null} },
    layer: groups.length>1 ? groups : groups[0].layer,
    ...(groups.length>1 ? {resolve:{scale:{y:"independent"}}} : {}), config:CHART_CFG });
}
/* Picker — a button that summarises the selection and a panel of checkboxes
   (radio when the view takes one). The subject is selected[0]: the panel
   marks it with a star and lets a checked entry be promoted.
   cfg: {btn, panel, wrap, placeholder, options() → [{t,label,retired,ended,off,offTitle,group}],
         multi() → bool, hint() → text or '', get() → selected, set(arr),
         onChange('pick' | 'subject')}
   `ended` (a year) marks an entry no longer reporting: 'to 2005' at the row's right, ' (to 2005)' on the button. */
// "Follow" at the end of a picker row (2026-12-02): an issuer or a card trust goes into My Portfolio from
// the list a pane's reader already opens, so nothing is added to the pane itself. The control is the
// site's own star (watch.js upgrades the marker: the cap, the toast, the header's count), drawn here as
// one quiet word because a selected row already carries a star of its own (the subject).
// What can be followed is the portfolio feed's word (watch.json), fetched once when a list first opens.
let _followFeed=null;
function followFeed(){
  if(!_followFeed) _followFeed=fetch('/abs/performance/data/watch.json').then(r=>r.ok?r.json():{items:[]})
    .then(d=>{ const m={}; (d.items||[]).forEach(it=>{ if(it.kind==='issuer'||it.kind==='trust') m[it.key]=it; }); return m; }).catch(()=>({}));
  return _followFeed;
}
function followMark(lbl, key){
  if(!window.CCMWatch) return;
  followFeed().then(m=>{
    const it=m[key]; if(!it || !lbl.isConnected || lbl.querySelector('.mss-follow')) return;
    const w=document.createElement('span'); w.className='mss-follow';
    const s=document.createElement('span');
    Object.entries({'data-watch':it.key,'data-watch-kind':it.kind,'data-watch-ac':it.ac||'','data-watch-ticker':it.ticker||'',
      'data-watch-name':it.name||it.key,'data-watch-series':'','data-watch-url':it.url||'','data-watch-label':''}).forEach(([k,v])=>s.setAttribute(k,v));
    w.appendChild(s); lbl.appendChild(w);
  });
}
function kitPicker(cfg){
  const btn=el(cfg.btn), panel=el(cfg.panel);
  const text=a=>a.label+(a.retired?' (retired)':'');
  const btnText=a=>text(a)+(a.ended?' (to '+a.ended+')':'');
  function updateBtn(){
    const parts = cfg.get().map(t=>btnText(cfg.options().find(x=>x.t===t)||{label:t}));
    if(!parts.length)        btn.textContent = cfg.placeholder;
    else if(parts.length<=2) btn.textContent = parts.join(', ') + ' \u25be';
    else                     btn.textContent = parts[0] + ', +' + (parts.length-1) + ' more \u25be';
  }
  function build(){
    const multi=cfg.multi(), selected=cfg.get();
    panel.innerHTML = '';
    const hint=cfg.hint();
    if(hint){ const h=document.createElement('div'); h.className='mss-hint'; h.textContent=hint; panel.appendChild(h); }
    let groupShown=null;
    for(const a of cfg.options()){
      // a grouped entry sits under its heading; options() lists groups last
      if(a.group && a.group!==groupShown){ const g=document.createElement('div'); g.className='mss-hint mss-group'; g.textContent=a.group; panel.appendChild(g); groupShown=a.group; }
      const lbl=document.createElement('label');
      const cb=document.createElement('input');
      cb.type = multi ? 'checkbox' : 'radio';
      cb.name = cfg.btn+'Pick'; cb.value=a.t; cb.checked = selected.includes(a.t);
      if(a.off){ cb.disabled=true; lbl.classList.add('off'); lbl.title=a.offTitle||''; }
      cb.addEventListener('change', ()=>{
        if(!multi){ cfg.set([a.t]); }
        else if(cb.checked){ if(!selected.includes(a.t)) cfg.set([...selected, a.t]); }
        else {
          if(selected.length<2){ cb.checked=true; return; }   // never empty
          cfg.set(selected.filter(x=>x!==a.t));
        }
        build(); updateBtn(); cfg.onChange('pick');
      });
      lbl.appendChild(cb);
      lbl.appendChild(document.createTextNode(' '+text(a)));
      if(a.ended){ const e=document.createElement('span'); e.className='mss-ended'; e.textContent='to '+a.ended; lbl.appendChild(e); }
      if(multi && selected.includes(a.t)){
        const st=document.createElement('span');
        const isSubj = selected[0]===a.t;
        st.className='mss-star'+(isSubj?' on':'');
        st.textContent='\u2605';
        st.title = isSubj ? 'Subject' : 'Make subject';
        if(!isSubj) st.onclick=(e)=>{ e.preventDefault(); e.stopPropagation();
          cfg.set([a.t,...selected.filter(x=>x!==a.t)]);
          build(); updateBtn(); cfg.onChange('subject'); };
        lbl.appendChild(st);
      }
      panel.appendChild(lbl);
      if(cfg.followKey && !a.off) followMark(lbl, cfg.followKey(a));
    }
  }
  const close=()=>panel.classList.remove('open');
  btn.onclick=e=>{ e.stopPropagation(); build(); panel.classList.toggle('open'); };
  document.addEventListener('click',e=>{ if(!e.target.closest('#'+cfg.wrap)) close(); });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape' && panel.classList.contains('open')){ close(); btn.focus(); } });   // Escape closes, focus returns to the button
  return {build, updateBtn, close};
}
// Inter is served by the site (style.css). When it arrives after the first draw Vega has
// measured its labels in the fallback font, so the chart is drawn once more.
if(document.fonts && document.fonts.load && !document.fonts.check("12px Inter")){
  document.fonts.load("12px Inter").then(f=>{ if(f && f.length && typeof renderChart==='function'){ try{ renderChart(); }catch(e){} } }).catch(()=>{});
}
