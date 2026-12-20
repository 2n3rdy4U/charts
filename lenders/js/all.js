// The Lenders page · the All consumer credit tab (data/all.json): each lender's auto loans, cards and other consumer
// loans added up. Sizes and mix only: across books a past-due or charge-off rate mostly measures how much of the
// book is cards, so the rates stay on each product's tab, one click away. No scatter, no panel: a book's balance
// opens that tab with the lender open, and a row opens its largest book. Sizes compare whoever reports them, so
// FinCos are ranked with the banks and credit unions; a FinCo figure more than a quarter older is marked ‡, and
// one that is loans the company services rather than holds is listed but not ranked.
const MIXCOL = {auto: "#2f6f8f", card: "#8a5cc2", other: "#a3acb9"};
const MAINLY = {auto: "Auto", card: "Cards", other: "Other", mixed: "Mixed"};
const ALL_SORTS = ["name", "bal", "auto", "card", "other", "chg", "pct"];
const mixBar = (r, w) => r.bal > 0 ? `<span class="mix" style="width:${w}px">${Object.keys(PRODUCTS).filter(p => r[p] > 0)
  .map(p => `<i style="width:${(100 * r[p] / r.bal).toFixed(2)}%;background:${MIXCOL[p]}"></i>`).join("")}</span>` : "";
const bigBook = r => (r.named_on || []).slice().sort((a, b) => r[b] - r[a])[0];
const openBook = (p, id) => { S.prod = p; S.type = "all"; S.abs = "all"; S.open = id || null; S.ent = ""; S.sel = null; S.sort = "bal"; S.dir = -1; go(); };

// one list, sorted; the rank counts only the rows that are ranked
function allRows() {
  const adj = S.basis === "adj", row = (r, fin) => ({id: r.id, name: r.name, t: fin ? FIN : r.sector, fin, state: r.state || "",
    asof: fin ? monLabel(r.period) : "", src: fin ? r.sources : null, bal: r.bal, auto: r.auto, card: r.card, other: r.other,
    mainly: r.mainly, named_on: r.named_on || [], held: fin ? r.held : true, older: fin && r.older, chg: adj || fin ? r.change : r.change_filed, pct: adj || fin ? r.growth : r.growth_filed});
  let rows = S.type === FIN ? [] : VIEW().rows.map(r => row(r, false));
  if (SEC()) rows = rows.filter(r => r.t === S.type);
  let fin = S.type === "all" || S.type === FIN ? (TAB.all.fincos || []).map(r => row(r, true)) : [];
  if (S.q) { rows = rows.filter(r => r.name.toLowerCase().includes(S.q)); fin = fin.filter(r => r.name.toLowerCase().includes(S.q)); }
  const k = S.sort, by = (a, b) => k === "name" ? S.dir * a.name.localeCompare(b.name) : (a[k] == null) - (b[k] == null) || S.dir * (a[k] - b[k]);
  rows = rows.concat(fin).sort(by);
  let n = 0;
  for (const r of rows) r.rank = r.fin && !r.held ? null : ++n;
  return rows;
}

function renderAll() {
  const P = TAB.all, ph = PH(), period = VIEW().period, adj = S.basis === "adj";
  if (!ALL_SORTS.includes(S.sort)) { S.sort = "bal"; S.dir = -1; }
  $("sub").innerHTML = ["Auto, card and other consumer loans added up", `banks and credit unions, ${qLabel(period)}`, "FinCos, latest filing", "$1B or more in all named", `<a href="${METH}#all">Sources and definitions</a>`].join(" · ");
  drawTabs();
  // the tiles: each sector's consumer loans, the change from a year ago, and its mix
  const tiles = [BANK, CU].map(s => { const t = P.sectors[s]; return (viewKey() === s && t.at_latest) || t.at_common; }).filter(Boolean);
  const F = viewKey() === "all" ? P.fed : null;
  const key = `<span class="mkey">${Object.keys(PRODUCTS).map(p => `<span><i style="background:${MIXCOL[p]}"></i>${PSHORT[p]}</span>`).join("")}</span>`;
  const pcts = t => Object.keys(PRODUCTS).map(p => `${PSHORT[p]} ${(100 * t[p] / t.bal).toFixed(0)}%`).join(" · ");
  if (ph) $("tiles").innerHTML = `<div class="tile ptile"><div class="ptg ptg3"><span></span><span class="h">Consumer loans</span><span class="h">1-yr chg.</span><span class="h">Mix</span>`
    + tiles.map(t => `<span class="n"><i style="background:${sectorColor(t.sector)}"></i>${t.sector === BANK ? "Banks" : "Credit unions"}</span><span class="v">${fB(t.bal)}</span><span class="v">${fChgN(t.growth, pc1)}</span><span class="v">${mixBar(t, 64)}</span>`).join("")
    + (F ? `<span class="n"><i style="background:${sectorColor(FIN)}"></i>FinCos</span><span class="v">${fB(F.bal)}</span><span class="v">${fChgN(F.growth, pc1)}</span><span class="v">${mixBar(F, 64)}</span>` : "")
    + `</div><div class="src">${key} FinCos: Federal Reserve estimate.</div></div>`;
  else $("tiles").innerHTML = tiles.map(t => `<div class="tile ${t.sector === BANK ? "" : "cu"}"><h3>${t.sector === BANK ? "All banks" : "All credit unions"} · consumer loans${t.period !== period ? " · " + qLabel(t.period) : ""}</h3><div class="nums nums3">
      <div><div class="v">${fB(t.bal)}</div><div class="l">Outstanding</div></div>
      <div><div class="v">${fChgN(t.growth, pc1)}</div><div class="l">Change from a year ago</div></div>
      <div>${mixBar(t, 150)}<div class="l">${pcts(t)}</div></div></div></div>`).join("")
    + (F ? `<div class="tile fin"><h3>FinCos · consumer loans</h3><div class="nums nums3">
      <div><div class="v">${fB(F.bal)}</div><div class="l">Outstanding</div></div>
      <div><div class="v">${fChgN(F.growth, pc1)}</div><div class="l">Change from a year ago</div></div>
      <div>${mixBar(F, 150)}<div class="l">${pcts(F)}</div></div></div>
      <div class="src">Federal Reserve estimates, added up; not in the bank and credit union totals.</div></div>` : "");
  // the controls this tab uses: who is shown, the growth basis, the search
  showControls(false);
  seg($("ftype"), [["all", ph ? "All" : "All lenders"], [BANK, "Banks"], [CU, "Credit unions"], [FIN, "FinCos"]], "type");
  seg($("fbasis"), [["adj", "Merger-adjusted"], ["filed", "As filed"]], "basis");
  $("elsewhere").innerHTML = ""; $("scatter").innerHTML = "";
  const gap = $("gap"); gap.innerHTML = gapLine();
  gap.onclick = e => { const a = e.target.closest("a[data-gap]"); if (a) { e.preventDefault(); S.type = a.dataset.gap; render(); } };
  $("tnote").innerHTML = "";
  $("notice").innerHTML = `<div class="notice"><b>Sizes and mix, not rates.</b> Rates are on each product's tab: click a book. <a href="${METH}#all" title="Across kinds of loan a past-due or charge-off rate mostly shows how much of the book is cards.">Why</a></div>`;
  $("notice2").innerHTML = S.type === FIN || S.type === "all" ? `<div class="notice"><b>FinCos are ranked by size with banks and credit unions,</b> from each company's own 10-Q or ABS prospectus (the date beside its name; ‡ more than a quarter older than ${qLabel(period)}). A FinCo whose figure is loans it services for others is listed but not ranked. <a href="${METH}#all">More</a></div>` : "";
  const rows = allRows(), fin = rows.filter(r => r.fin), named = rows.filter(r => !r.fin);
  // the table
  // two header rows, as on the product tabs: the books under one heading, the change under another
  const T = $("t"), so = k => S.sort === k ? (S.dir < 0 ? " ▾" : " ▴") : "";
  const th = (k, l, rs) => `<th data-k="${k}"${rs ? ' rowspan="2"' : ""} class="${S.sort === k ? "sorted" : ""}"><span class="hl">${l}${so(k)}</span></th>`;
  T.tHead.innerHTML = `<tr><th rowspan="2">#</th>${th("name", "Lender", 1)}<th class="mixh" rowspan="2">Mix</th>${th("bal", "Consumer loans", 1)}<th class="grph" colspan="3"><span class="hl">Books</span></th><th class="grph" colspan="2"><span class="hl">Change from a year ago</span></th></tr>`
    + `<tr>${th("auto", "Auto")}${th("card", "Cards")}${th("other", "Other")}${th("chg", "$")}${th("pct", "%")}</tr>`;
  T.tHead.onclick = e => { const th = e.target.closest("th[data-k]"); if (!th) return; const k = th.dataset.k;
    if (S.sort === k) S.dir = -S.dir; else { S.sort = k; S.dir = k === "name" ? 1 : -1; } render(); };
  const sq = r => `<i class="sq" style="background:${sectorColor(r.t)}" title="${sectorWord(r.t)}"></i>`;
  const book = (r, p) => !(r[p] > 0) ? '<span class="na">—</span>'
    : r[p] < 5e6 ? '<span class="bkn" title="Under $5 million">&lt;$0.01B</span>'
    : r.named_on.includes(p) ? `<a href="#" class="bkl" data-gp="${p}" data-gid="${r.id}" title="Open ${esc(r.name)} on ${PRODUCTS[p]}">${fB(r[p])}</a>`
    : `<span class="bkn" title="Under $1 billion: not named on ${PRODUCTS[p]}; counted in its totals">${fB(r[p])}</span>`;
  const finLine = r => `${r.src.length === 1 && r.src[0] === "10-Q" ? "10-Q" : r.src.includes("10-Q") ? "10-Q, prospectus" : "prospectus"}, ${esc(r.asof)}${r.older ? " ‡" : ""}${r.held ? "" : " · services, not ranked"}`;
  const tr = r => `<tr class="row arow${r.fin ? " finrow" : ""}${bigBook(r) ? "" : " nolink"}" data-id="${r.id}"><td>${r.rank || ""}</td>
    <td class="nm" title="${esc(r.name)}">${sq(r)}${esc(tName(r.name))}${r.fin ? `<span class="st" title="${r.older ? "More than a quarter older than the banks' and credit unions' figures. " : ""}${r.held ? "" : "Loans it services for others, not loans it holds."}">${finLine(r)}</span>` : ""}</td>
    <td class="mixc">${mixBar(r, 90)}<span class="ml">${MAINLY[r.mainly] || ""}</span></td>
    <td><b>${fB(r.bal)}</b></td><td>${book(r, "auto")}</td><td>${book(r, "card")}</td><td>${book(r, "other")}</td>
    <td class="sz">${fChgN(r.chg, fBc)}</td><td class="sz">${fChgN(r.pct, pc1)}</td></tr>`;
  $("tcard").style.display = "";
  let k = $("key"); if (!k) { k = document.createElement("div"); k.id = "key"; k.className = "key"; $("tcard").before(k); }
  k.style.display = ph ? "none" : "";
  k.innerHTML = (S.type === "all" ? `<span><i class="sq" style="background:${sectorColor(BANK)}"></i>Bank</span><span><i class="sq" style="background:${sectorColor(CU)}"></i>Credit union</span><span><i class="sq" style="background:${sectorColor(FIN)}"></i>FinCo</span><span class="sep"></span>` : "")
    + key + `<span class="sep"></span><span>Mainly: ${Math.round(100 * P.mainly_share)}% or more of the total</span>`;
  T.tBodies[0].innerHTML = ph ? "" : rows.map(tr).join("");
  T.tBodies[0].onclick = e => { const a = e.target.closest("a[data-gp]"); if (a) { e.preventDefault(); openBook(a.dataset.gp, a.dataset.gid); return; }
    const row = e.target.closest("tr.arow"); if (!row) return; const r = rows.find(x => x.id === row.dataset.id), p = r && bigBook(r); if (p) openBook(p, r.id); };
  $("foot").innerHTML = `Click a book to open the lender on its tab; click a row for its largest book. <a href="${METH}#all">Definitions</a><br>${rows.length} lenders shown${fin.length && named.length ? ` (${fin.length} FinCos)` : ""}. A balance in grey is under $1 billion, so the lender is not named on that tab; it is counted in the tab's totals. `
    + (adj ? "Merger-adjusted growth compares today's balance with the combined year-ago balance of the lender and every lender it has since absorbed." : "As-filed growth compares the lender's own filings, so an acquisition shows up as growth.")
    + " FinCo growth is from each company's own filings.";
  renderAllPhone(rows);
  syncAddress();
}

// On a phone: a ranked list, the total large, the mix and the change under it. A row opens its largest book's tab.
function renderAllPhone(rows) {
  const sh = $("sheet"), pl = $("plist");
  sh.className = ""; sh.innerHTML = ""; document.body.style.overflow = "";
  if (!PH()) { pl.innerHTML = ""; return; }
  const PMA = [["bal", "Consumer loans"], ["pct", "Growth from a year ago"], ["auto", "Auto loans"], ["card", "Credit cards"], ["other", "Other consumer"]];
  if (!PMA.some(m => m[0] === S.sort)) { S.sort = "bal"; S.dir = -1; return render(); }
  const k = S.sort, big = r => k === "pct" ? fChgN(r.pct, pc1) : fB(r[k]);
  const row = r => `<div class="prow arow" data-id="${r.id}"><div class="p1"><span class="pn">${r.rank || ""}</span><span class="pname">${esc(tName(r.name))}</span><span class="pv">${big(r)}</span></div>
    <div class="p2"><span>${mixBar(r, 64)} ${MAINLY[r.mainly] || ""}${r.fin ? " · FinCo · " + esc(r.asof) + (r.older ? " ‡" : "") + (r.held ? "" : " · services, not ranked") : ""}</span><span>${k === "pct" ? fB(r.bal) : fChgN(r.pct, pc1) + " y/y"}</span></div></div>`;
  pl.style.display = "";
  pl.innerHTML = `<div class="pbar"><label class="pmw"><span>${PMA.find(m => m[0] === k)[1]}</span><svg viewBox="0 0 12 12"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg><select id="pm" aria-label="Measure">${PMA.map(([v, l]) => `<option value="${v}" ${v === k ? "selected" : ""}>${l}</option>`).join("")}</select></label><button id="pd" type="button">${S.dir < 0 ? "High to low ▾" : "Low to high ▴"}</button></div>
    <div class="plist">${rows.map(row).join("")}</div>`;
  $("pm").onchange = e => { S.sort = e.target.value; S.dir = -1; render(); };
  $("pd").onclick = () => { S.dir = -S.dir; render(); };
  pl.querySelector(".plist").onclick = e => { const el = e.target.closest(".prow.arow"); if (!el) return;
    const r = rows.find(x => x.id === el.dataset.id), p = r && bigBook(r); if (p) openBook(p, r.id); };
}
