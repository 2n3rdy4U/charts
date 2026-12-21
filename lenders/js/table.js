// A lender that writes a loan off only at foreclosure or title keeps loans more than 120 days late on its books:
// the share on them, and when its loss rate books a loss, under its two rates (the panel gives the whole reason)
const woDq = r => !r.wo ? "" : r.over120 != null ? `+${fPct(r.over120, 1)} over 120 days` : r.wo === "120 days" ? "none over 120 days" : "";
const woLoss = r => r.wo ? "loss at " + r.wo : "";
const sub = s => s ? `<span class="tsub">${esc(s)}</span>` : "";
// The Lenders page · the summary tiles, the controls, the table, and on a phone the ranked
// list and the lender sheet. render() draws the whole page from S and the data files.
const NCOL = () => S.nco === "qtr" ? "latest quarter, annualized" : "last four quarters";
let FINROWS = [];

// the rows of the view: named lenders, then each sector's lenders under the naming line as one
// row, then (on the tabs that have them) the finance companies
function tableRows() {
  const P = TAB[S.prod], q = S.nco === "qtr", adj = S.basis === "adj";
  let rows = VIEW().rows.map(r => { const so = {}; (r.sector_only || []).forEach((v, i) => { so["b" + (i + 1)] = v; });
    return {...so, id: r.id, name: r.name, t: r.sector, state: r.state, bal: r.bal, share: r.share, shareChg: r.share_change,
            chg: adj ? r.change : r.change_filed, pct: adj ? r.growth : r.growth_filed, dq: r.dq, dqchg: r.dq_change,
            t4q: q ? r.nco_quarter : r.nco, t4qchg: q ? r.nco_quarter_change : r.nco_change, rec: r.recovery, util: r.utilization,
            t4qChanged: !q && r.t4q_changed, differs: r.absorbed_in_year, programs: r.programs || []}; });
  if (SEC()) rows = rows.filter(r => r.t === S.type);
  if (S.type === FIN) rows = [];
  if (S.q) rows = rows.filter(r => r.name.toLowerCase().includes(S.q));
  if (S.abs === "abs") rows = rows.filter(r => r.programs.length);
  const k = S.sort, by = (a, b) => k === "name" ? S.dir * a.name.localeCompare(b.name) : (a[k] == null) - (b[k] == null) || S.dir * (a[k] - b[k]);
  rows.sort(by);
  const other = [];
  if (!S.q && S.abs === "all" && S.type !== FIN) for (const s of [BANK, CU]) { if (SEC() && s !== S.type) continue;
    const o = otherGroup(s); if (!o) continue;
    other.push({other: true, t: s, name: `All other ${sectorWord(s, true)} (${o.lenders.toLocaleString()} lenders under $1B)`, bal: o.bal, dq: o.dq,
                t4q: q ? o.nco_quarter : o.nco, rec: o.recovery, share: o.share, util: o.utilization, chg: o.change, pct: o.growth}); }
  if (hasFin() && S.type === "all" && !S.q && S.abs === "all" && viewKey() === "all" && FED()) { const F = FED();
    other.push({other: true, t: FIN, name: "All FinCos (Federal Reserve estimate; no lender detail)", bal: F.finance_companies, share: F.share, chg: F.change, pct: F.growth}); }
  let fin = hasFin() && (S.type === "all" || S.type === FIN) ? (P.fincos || []).map(f => ({
    fin: true, t: FIN, id: f.id, name: f.name, state: "", asof: monLabel(f.period), bal: f.bal, share: f.share, chg: f.change, pct: f.growth,
    dq: f.dq, dqchg: f.dq_change, t4q: f.net_loss_rate, t4qchg: f.net_loss_rate_change, basis: f.dq_basis, over120: f.over120, wo: f.writeoff_at, span: f.span_months,
    notes: [f.notes, f.overlap_note].filter(Boolean).join(" "), filed: f.filed, whole: !!f.core, src: f.source === "10-Q" ? "10-Q" : "prospectus", programs: f.programs || []})) : [];
  if (S.q) fin = fin.filter(r => r.name.toLowerCase().includes(S.q));
  if (S.abs === "abs") fin = fin.filter(r => r.programs.length);
  fin.sort(by);
  FINROWS = fin;
  return [rows, other];
}

// lenders a reader may look for that publish no figures to show (config/lenders/unreported_lenders.csv): named,
// unranked, under the FinCo rows; folded unless opened or matched by the search
function unrepRows() {
  if (!hasFin() || !(S.type === "all" || S.type === FIN) || S.abs !== "all") return [];
  const U = TAB[S.prod].unreported || [];
  return S.q ? U.filter(u => u.name.toLowerCase().includes(S.q) || u.filer.toLowerCase().includes(S.q)) : U;
}
const unrepLine = u => u.kind === "private" ? `Files no quarterly reports with the SEC; securitizes privately (Form ABS-15G, as ${u.filer}).` : u.note;
const unrepHead = (n, open) => `<b>Lenders without public figures</b> (${n}) · named so a search finds them, not counted above · <button type="button" class="ulink" data-unrep>${open ? "Hide" : "Show"}</button> · <a href="${METH}#unreported">Why</a>`;

// A search looks across every tab (data/names.json): a lender named on another tab is offered above the table,
// with its balance and place there; one click opens that tab with the lender's panel open. So is a lender
// without public figures listed on another tab.
const ELSE_MAX = 8;
function elsewhere() {
  const box = $("elsewhere"); if (!box) return;
  if (!S.q) { box.innerHTML = ""; return; }
  if (!NAMES) { box.innerHTML = ""; loadNames(); return; }
  const here = S.prod, hit = s => s.toLowerCase().includes(S.q);
  const link = (p, id, b) => `<a href="#" data-gp="${p}" data-gid="${id || ""}">${PRODUCTS[p]}</a>`
    + (b ? ` ${fB(b.bal)}${b.rank ? `, #${b.rank} of ${b.of}` : ""}` : "");
  const lines = [];
  let onHere = false;
  for (const l of NAMES.lenders.filter(l => hit(l.name))) {
    onHere = onHere || !!l.books[here];
    const away = Object.keys(PRODUCTS).filter(p => p !== here && l.books[p]);
    if (!away.length) continue;
    const links = away.map(p => link(p, l.id, l.books[p])).join(" · ");
    lines.push(l.books[here] ? `<div><b>${esc(l.name)}</b> is also on ${links}</div>`
                             : `<div><b>${esc(l.name)}</b> is not named on ${PRODUCTS[here]}. It is on ${links}</div>`);
  }
  for (const u of NAMES.unreported.filter(u => hit(u.name) || hit(u.filer))) {
    onHere = onHere || u.products.includes(here);
    if (!u.products.includes(here)) lines.push(`<div><b>${esc(u.name)}</b> publishes no figures; it is listed on ${u.products.map(p => link(p, "")).join(" · ")}</div>`);
  }
  const more = lines.length > ELSE_MAX ? `<div class="sm">and ${lines.length - ELSE_MAX} more; type more of the name</div>` : "";
  box.innerHTML = lines.length ? `<div class="elsew">${lines.slice(0, ELSE_MAX).join("")}${more}</div>`
    : onHere ? "" : `<div class="elsew none">No named lender matches “${esc(S.q)}” on any tab. A lender with less than $1 billion of a kind of loan is not named; its loans are in the totals above.</div>`;
  box.onclick = e => { const a = e.target.closest("a[data-gp]"); if (!a) return; e.preventDefault();
    S.prod = a.dataset.gp; S.type = "all"; S.abs = "all"; S.open = a.dataset.gid || null; S.ent = ""; S.sel = null; go(); };
}

// the line that says which quarter the view shows, when one sector has filed ahead of the other
function gapLine() {
  const ahead = (IDX.sectors_ahead || [])[0]; if (!ahead) return "";
  const A = sectorWord(ahead, true), Aup = A[0].toUpperCase() + A.slice(1), behind = sectorWord(ahead === BANK ? CU : BANK, true);
  const newQ = qLabel(IDX.latest[ahead]), commonQ = qLabel(IDX.combined_period);
  if (S.type === ahead) return `<div class="gapline"><b>${Aup}, ${newQ}.</b> ${behind[0].toUpperCase() + behind.slice(1)} have not yet filed ${newQ}. <a href="#" data-gap="all">Compare with ${behind} at ${commonQ}&nbsp;›</a></div>`;
  if (SEC() || S.type === FIN) return "";
  return `<div class="gapline"><b>${Aup} have filed ${newQ}.</b> This view compares at ${commonQ}, the latest quarter both banks and credit unions have filed. <a href="#" data-gap="${ahead}">See ${A} alone at ${newQ}&nbsp;›</a></div>`;
}

function absBadges(r) {
  const own = ownPrograms(r), aff = affPrograms(r);
  return own.map(p => absHref(p) ? `<a href="${absHref(p)}" title="${r.fin ? "Sponsor of" : "This lender sponsors"} ${esc(p.program)}. Opens the ABS page on this site."><span class="lbadge abs">ABS · ${esc(p.program)}</span></a>` : `<span class="lbadge abs">ABS · ${esc(p.program)}</span>`).join("")
    + (aff.length ? `<span class="lbadge absaff" title="An affiliate, not this bank, sponsors ${esc(aff.map(p => p.program).join(", "))}. The loans in those deals may not be on this bank's books.">Affiliate ABS · ${esc(aff.map(p => p.program).join(", "))}</span>` : "");
}

function cavPop(b) {
  // inside the page, so its style stays scoped; fixed to the window, so it closes when the page scrolls
  let p = document.getElementById("cavpop"); if (!p) { p = document.createElement("div"); p.id = "cavpop"; document.querySelector(".ln-page").appendChild(p);
    document.addEventListener("click", e => { if (!e.target.closest("#cavpop, .cmpb")) p.style.display = "none"; });
    addEventListener("scroll", () => { p.style.display = "none"; }, {passive: true}); }
  const col = b.dataset.col, row = cmpRow(col), r = b.getBoundingClientRect();
  p.innerHTML = `<b>${{aligned: "The same measure for banks and credit unions", aligned_with_caveat: "Built to match, with a caveat"}[b.querySelector(".lpill").classList[1]] || esc(b.getAttribute("aria-label"))}</b><br>${esc(row.caveat || "The same measure for banks and credit unions.")} <a href="${METH}#${col}">Definitions&nbsp;›</a>`;
  p.style.display = "block"; p.style.left = Math.min(innerWidth - 300, Math.max(8, r.left - 140)) + "px"; p.style.top = r.bottom + 8 + "px";
}

// the tab bar; a move to or from the All tab starts on its largest lenders (the columns differ)
function drawTabs() {
  const ph = PH();
  $("tabs").innerHTML = Object.entries(TABS).map(([k, l]) => `<button type="button" data-v="${k}" class="${k === S.prod ? "on" : ""}">${ph ? PSHORT[k] : l}</button>`).join("");
  $("tabs").onclick = e => { const b = e.target.closest("button[data-v]"); if (!b || b.dataset.v === S.prod) return;
    if (b.dataset.v === "all" || S.prod === "all") { S.sort = "bal"; S.dir = -1; }
    S.prod = b.dataset.v; S.open = null; S.sel = null; go(); };
}
// the controls the All tab has no use for (scatter, charge-off basis, ABS filter)
function showControls(on) { for (const id of ["fview", "fnco", "fabs"]) $(id).parentElement.style.display = on ? "" : "none"; }

function render() {
  if (LANDING) queueMicrotask(land);              // a link that opened a lender: keep its row in view as the page fills in
  if (!TAB[S.prod]) return;
  if (!hasFin() && S.type === FIN) S.type = "all";
  if (S.prod === "all") return renderAll();
  showControls(true);
  const P = TAB[S.prod], prod = S.prod, ph = PH(), period = VIEW().period;
  $("sub").innerHTML = [`Whole ${PRODUCTS[prod].toLowerCase().replace(/s$/, "")} books`, `${hasFin() ? "banks and credit unions, " : ""}${qLabel(period)}`]
    .concat(hasFin() ? ["FinCos, latest filing"] : [], ["$1B or more named", `<a href="${METH}">Sources and definitions</a>`]).join(" · ");
  drawTabs();
  // the tiles
  const sectors = [BANK, CU].map(sectorTile).filter(Boolean), F = hasFin() && viewKey() === "all" ? FED() : null, q = S.nco === "qtr";
  if (ph) $("tiles").innerHTML = `<div class="tile ptile"><div class="ptg"><span></span><span class="h">Balance</span><span class="h">1-yr chg.</span><span class="h">Past due</span><span class="h">Net C/Os</span>`
    + sectors.map(s => `<span class="n"><i style="background:${sectorColor(s.sector)}"></i>${s.sector === BANK ? "Banks" : "Credit unions"}</span><span class="v">${fB(s.bal)}</span><span class="v">${fChgN(s.growth, pc1)}</span><span class="v">${fPct(s.dq)}</span><span class="v">${fPct(q ? s.nco_quarter : s.nco)}</span>`).join("")
    + (F ? `<span class="n"><i style="background:#5b6472"></i>FinCos</span><span class="v">${fB(F.finance_companies)}</span><span class="v">${fChgN(F.growth, pc1)}</span><span class="v na">n/a</span><span class="v na">n/a</span>` : "")
    + `</div><div class="src">Past due: 30+ days. Net C/Os: ${NCOL()}.${F ? " FinCos: Federal Reserve estimate." : ""}</div></div>`;
  else $("tiles").innerHTML = sectors.map(s => `<div class="tile ${s.sector === BANK ? "" : "cu"}"><h3>${s.sector === BANK ? "All banks" : "All credit unions"} · ${PRODUCTS[prod]}${s.period !== period ? " · " + qLabel(s.period) : ""}</h3><div class="nums">
      <div><div class="v">${fB(s.bal)}</div><div class="l">Outstanding</div></div>
      <div><div class="v">${fChgN(s.growth, pc1)}</div><div class="l">Change from a year ago</div></div>
      <div><div class="v">${fPct(s.dq)}</div><div class="l">Past due 30 days or more</div></div>
      <div><div class="v">${fPct(q ? s.nco_quarter : s.nco)}</div><div class="l">Net charge-offs, ${NCOL()}</div></div></div></div>`).join("")
    + (F ? `<div class="tile fin"><h3>FinCos · ${PRODUCTS[prod]}</h3><div class="nums">
      <div><div class="v">${fB(F.finance_companies)}</div><div class="l">Outstanding</div></div>
      <div><div class="v">${fChgN(F.growth, pc1)}</div><div class="l">Change from a year ago</div></div>
      ${prod === "auto" ? `<div><div class="v">${fPct(F.share, 0)}</div><div class="l">Share of all US auto loans ($${(F.total / 1e12).toFixed(2)}T)</div></div>
      <div><div class="v">${fB(F.leases)}</div><div class="l">Leases, not in the loan total</div></div>` : ""}</div>
      <div class="src">Federal Reserve estimate${prod === "auto" ? "" : (prod === "card" ? " of revolving credit" : " of student, personal and other loans") + "; not in the bank and credit union total"}. No past-due or charge-off figures.</div></div>` : "");
  // under the tiles: what the FinCo total covers, and what the Federal Reserve's estimate counts
  $("tnote").innerHTML = F && F.coverage ? `<div class="tnote">${(F.coverage.left_out || []).length ? F.coverage.companies + " of the " + (P.fincos || []).length : "The " + F.coverage.companies} FinCos named below hold ${fB(F.coverage.named)} of the FinCo estimate (${fPct(F.coverage.share, 0)})${(F.coverage.left_out || []).length ? `; not counted: ${esc(F.coverage.left_out.join(", "))}, whose figure is loans it services for others` : ""}. <a href="${METH}#fincos">Why the rest is not named</a></div>` : "";
  // the controls
  seg($("ftype"), [["all", ph ? "All" : hasFin() ? "All lenders" : "Banks and credit unions"], [BANK, "Banks"], [CU, "Credit unions"]].concat(hasFin() ? [[FIN, "FinCos"]] : []), "type");
  seg($("fbasis"), [["adj", "Merger-adjusted"], ["filed", "As filed"]], "basis");
  seg($("fabs"), [["all", "All"], ["abs", "With ABS on this site"]], "abs");
  seg($("fnco"), [["t4q", "Last four quarters"], ["qtr", "Latest quarter"]], "nco");
  seg($("fview"), [["table", ph ? "List" : "Table"], ["scatter", ph ? "Scatter" : "Growth against credit quality"]], "view");
  const cmp = col => cmpRow(col).comparability;
  // [sort key, heading, comparability, methodology anchor, a sector-only column, the group above it, a tooltip]
  const G = {chg: "Change from a year ago", dq: "Past due 30+ days", nco: "Net charge-offs, " + (q ? "latest qtr, annualized" : "last 4 qtrs")};
  const cols = [["name", "Lender", null], ["bal", "Outstanding", cmp(prod + "_bal"), prod + "_bal"],
                ["share", "Share", cmp(prod + "_share"), prod + "_share", false, null, prod === "auto" ? "Share of all US auto loans (Federal Reserve total)" : "Share of the bank and credit union total"],
                ["chg", "$", null, null, false, "chg"], ["pct", "%", null, null, false, "chg"],
                ["dq", "Rate", cmp(prod + "_dq_30plus"), prod + "_dq_30plus", false, "dq", "Past due 30 days or more, share of the balance"], ["dqchg", "1-yr chg", null, null, false, "dq", "Past due, change from a year ago"],
                ["t4q", "Rate", cmp(prod + "_nco_rate_t4q"), prod + "_nco_rate_t4q", false, "nco", "Net charge-offs, " + NCOL()], ["t4qchg", "1-yr chg", null, null, false, "nco", "Net charge-offs, change from a year ago"]];
  const showRec = SEC(), own = S.type === BANK ? "bank_only" : "cu_only";
  if (showRec) cols.push(["rec", "Recovery rate †", own, prod + "_recovery_rate_t4q", true]);
  if (prod === "card") cols.push(["util", "Utilization", cmp("card_utilization"), "card_utilization"]);
  const extra = SEC() ? ((IDX.sector_only || {})[S.type] || {})[prod] || [] : [];
  extra.forEach((c, i) => cols.push(["b" + (i + 1), c.label, own, "buckets", true]));
  // two header rows: a group's name spans its columns, the short labels sit under it; the rest span both rows.
  // A caveat dot sits right after the label it qualifies (on a group: the measure's rate).
  const head2 = (cols, xth) => { const sorted = k => S.sort === k ? (S.dir < 0 ? " ▾" : " ▴") : "";
    const th = ([k, l, c, a, o, g, tt], rs) => `<th data-k="${k}"${rs ? ' rowspan="2"' : ""} class="${S.sort === k ? "sorted" : ""} ${o ? "own" : ""}"${tt ? ` title="${esc(tt)}"` : ""}><span class="hl">${l}${sorted(k)}${g ? "" : `<span class="cmp">${pill(c, a)}</span>`}</span></th>`;
    let r1 = '<tr><th rowspan="2">#</th>', r2 = "<tr>";
    cols.forEach((col, i) => { const g = col[5];
      if (!g) r1 += th(col, true);
      else { if (cols[i - 1][5] !== g) { const lead = cols.find(x => x[5] === g && x[2]); r1 += `<th class="grph" colspan="${cols.filter(x => x[5] === g).length}"><span class="hl">${G[g]}${lead ? `<span class="cmp">${pill(lead[2], lead[3])}</span>` : ""}</span></th>`; }
        r2 += th(col, false); }
      if (i === 0) r1 += xth.replace(/<th /g, '<th rowspan="2" '); });
    return r1 + "</tr>" + r2 + "</tr>"; };
  elsewhere();
  const gap = $("gap"); gap.innerHTML = gapLine();
  gap.onclick = e => { const a = e.target.closest("a[data-gap]"); if (a) { e.preventDefault(); S.type = a.dataset.gap; S.open = null; render(); } };
  // what a reader must know before reading any figure sits above the table (the mixed category); the rest sits under it
  $("notice").innerHTML = prod === "other" ? `<div class="notice"><b>A mixed category:</b> student, personal, point-of-sale, timeshare, boat and RV loans. Books differ, so compare a lender with its own history first. <a href="${METH}#other">More</a></div>` : "";
  $("notice2").innerHTML = S.type === FIN ? `<div class="notice"><b>FinCos file no call report.</b> Figures are from each company's newest ABS prospectus or 10-Q, as marked beside its name, on its own definitions (‡). Compare a company with its own past. <a href="${METH}#fincos">More</a></div>`
    : `<div class="notice"><b>Banks and credit unions file different reports.</b> Past due and charge-off figures are built to match but are not identical. <a href="${METH}#shown">How they differ</a>.${prod === "other" ? " Banks do not report student loans apart; credit unions do." : ""}</div>`;
  const T = $("t");
  const [rows0] = tableRows(), absCol = rows0.concat(FINROWS).some(r => ownPrograms(r).length || affPrograms(r).length), mainCol = prod === "other";
  const xth = (absCol ? '<th class="absh" title="Securitizations covered by the site’s ABS pages">ABS</th>' : "") + (mainCol ? '<th class="mainh">Mainly</th>' : "");
  T.tHead.innerHTML = head2(cols, xth);
  T.tHead.onclick = e => { const cb = e.target.closest(".cmpb"); if (cb) { e.stopPropagation(); cavPop(cb); return; } if (e.target.closest("a")) return; const th = e.target.closest("th[data-k]"); if (!th) return;
    const k = th.dataset.k; if (S.sort === k) S.dir = -S.dir; else { S.sort = k; S.dir = k === "name" ? 1 : -1; } render(); };

  const [rows, other] = tableRows(), maxBal = Math.max(1, ...VIEW().rows.map(r => r.bal)), nx = (absCol ? 1 : 0) + (mainCol ? 1 : 0), ncols = cols.length + 1 + nx;
  const marks = new Set(), fn = (k, on) => on ? (marks.add(k), `<sup class="fn">${k}</sup>`) : "";
  const sq = r => S.type === "all" || r.fin ? `<i class="sq" style="background:${sectorColor(r.t)}" title="${r.fin ? "FinCo" : sectorWord(r.t)}"></i>` : "";
  const absCell = r => { const own = ownPrograms(r), aff = affPrograms(r);
    return own.map(p => absHref(p) ? `<a class="absl" href="${absHref(p)}" title="Sponsor of ${esc(p.program)}. Opens its ABS page.">${esc(p.program)}</a>` : `<span class="absl">${esc(p.program)}</span>`).join(", ")
      + (aff.length ? `${own.length ? ", " : ""}<span class="absaff2" title="An affiliate, not this bank, sponsors these. The loans in those deals may not be on this bank's books.">${esc(aff.map(p => p.program).join(", "))}${fn("c", true)}</span>` : ""); };
  const xtd = r => (absCol ? `<td class="absc">${r.other ? "" : absCell(r)}</td>` : "") + (mainCol ? `<td class="mainc">${r.other ? "" : esc(kindOf(r.id))}</td>` : "");
  const bar = r => `<span class="bar" style="width:${Math.max(2, 60 * Math.min(r.bal, maxBal) / maxBal)}px;background:${sectorColor(r.t)}"></span>`;
  const open = (r, fin) => r.id && r.id === S.open && S.view === "table" && !ph ? `<tr class="detail"><td colspan="${ncols}">${panelTop(r.id)}${why(r.id)}${fin ? detailFin(r.id) : detail(r.id)}</td></tr>` : "";
  const tr = (r, i) => `<tr class="${r.other ? "other" : "row"}" data-id="${r.id || ""}"><td>${r.other ? "" : i + 1}</td>
    <td class="nm"${r.other ? "" : ` title="${esc(r.name)}"`}>${r.other ? "" : sq(r)}${esc(r.other ? r.name : tName(r.name))}</td>${xtd(r)}
    <td>${fB(r.bal)}${bar(r)}</td>
    <td>${fPct(r.share, 1)}${r.shareChg == null ? "" : `<span class="sm">${r.shareChg >= 0 ? "+" : "−"}${Math.abs(1e4 * r.shareChg).toFixed(0)} bp</span>`}</td>
    <td class="sz">${fChgN(r.chg, fBc)}</td><td class="sz">${fChgN(r.pct, pc1)}${fn("a", r.differs)}</td>
    <td>${fPct(r.dq)}</td><td>${r.other ? "" : bad(fChg(r.dqchg, bp))}</td>
    <td>${fairValue(r.id) ? '<span class="na">n/m</span>' + fn("d", true) : fPct(r.t4q) + fn("b", r.t4qChanged)}</td>
    <td>${r.other || fairValue(r.id) ? "" : bad(fChg(r.t4qchg, bp))}</td>${showRec ? `<td>${fPct(r.rec, 0)}</td>` : ""}${prod === "card" ? `<td>${fPct(r.util, 0)}</td>` : ""}
    ${extra.map((c, j) => `<td>${r.other ? "" : fPct(r["b" + (j + 1)], c.digits)}</td>`).join("")}</tr>` + open(r, false);
  const pad = "<td></td>".repeat(Math.max(0, cols.length - 9));
  const trFin = r => `<tr class="row finrow" data-id="${r.id}"><td></td><td class="nm">${sq(r)}<span title="${esc(r.name)}">${esc(tName(r.name))}</span><span class="st" title="${r.src === "10-Q" ? "10-Q" : "Prospectus"} filed ${esc(r.filed)}. ${esc(r.notes)}">${r.src}, ${esc(r.asof)}</span></td>${xtd(r)}
    <td>${fB(r.bal)}${bar(r)}</td><td>${fPct(r.share, 1)}</td>
    <td class="sz">${fChgN(r.chg, fBc)}</td><td class="sz">${fChgN(r.pct, pc1)}</td>
    <td title="${r.whole ? "Not reported for the whole book. Open the row for the core portfolio." : r.dq == null ? "Not reported by this company." : "Company's definition: " + esc(r.basis)}">${r.dq == null ? NA : fPct(r.dq) + " ‡"}${sub(woDq(r))}</td><td>${bad(fChg(r.dqchg, bp))}</td>
    <td title="${r.t4q == null ? "Not reported by this company." : r.whole ? "Net charge-offs over the last four quarters, over the average balance, from the company's 10-Q" : "Net losses for the " + (r.span === 12 ? "fiscal year" : "first " + r.span + " months of the fiscal year") + ", annualized, over the average balance"}">${r.t4q == null ? NA : fPct(r.t4q) + " ‡"}${sub(woLoss(r))}</td><td>${bad(fChg(r.t4qchg, bp))}</td>${pad}</tr>` + open(r, true);
  const finHead = FINROWS.length && S.type !== FIN ? `<tr class="grp"><td colspan="${ncols}"><b>FinCos</b> (finance companies) · from each company's ABS prospectus or 10-Q, as marked · ‡ its own definitions, not ranked against the lenders above</td></tr>` : "";
  $("tcard").style.display = S.view === "table" ? "" : "none";
  let key = $("key"); if (!key) { key = document.createElement("div"); key.id = "key"; key.className = "key"; $("tcard").before(key); }
  key.style.display = S.view === "table" && !ph ? "" : "none";
  key.innerHTML = (S.type === "all" ? `<span><i class="sq" style="background:${sectorColor(BANK)}"></i>Bank</span><span><i class="sq" style="background:${sectorColor(CU)}"></i>Credit union</span>${FINROWS.length ? `<span><i class="sq" style="background:${sectorColor(FIN)}"></i>FinCo</span>` : ""}<span class="sep"></span>` : "")
    + `<span><span class="lg aligned_with_caveat"></span>built to match, with a caveat: click the dot</span>`;
  const U = unrepRows(), uOpen = S.unrep || !!S.q;
  const unrep = U.length ? `<tr class="grp ugrp"><td colspan="${ncols}">${unrepHead(U.length, uOpen)}</td></tr>`
    + (uOpen ? U.map(u => `<tr class="unrep"><td></td><td class="nm" colspan="${ncols - 1}">${esc(u.name)}<span class="st">${esc(unrepLine(u))}</span></td></tr>`).join("") : "") : "";
  T.tBodies[0].innerHTML = S.view === "table" && !ph ? rows.map(tr).join("") + other.map(tr).join("") + finHead + FINROWS.map(trFin).join("") + unrep : "";
  T.tBodies[0].onclick = e => { if (e.target.closest("[data-unrep]")) { S.unrep = !S.unrep; render(); return; } if (e.target.closest("a")) return;
    const row = e.target.closest("tr.row"); if (row) { S.open = S.open === row.dataset.id ? null : row.dataset.id; S.ent = ""; render(); } };
  const sc = $("scatter"); sc.innerHTML = S.view === "scatter" ? scatter(rows) : "";
  sc.onclick = e => { const b = e.target.closest("button[data-sy]"); if (b) { S.sy = b.dataset.sy; render(); return; }
    const tb = e.target.closest("button[data-top]"); if (tb) { S.top = tb.dataset.top; render(); return; }
    const o = e.target.closest("a[data-open]"); if (o) { e.preventDefault(); S.open = o.dataset.open; render(); return; }
    const c = e.target.closest("circle[data-id]"); if (c) { if (PH()) S.sel = S.sel === c.dataset.id ? null : c.dataset.id; else { S.open = S.open === c.dataset.id ? null : c.dataset.id; S.ent = ""; } render(); } };
  const FN = {a: `Absorbed another lender in the past year. Merger-adjusted growth counts the absorbed lender's loans in the year-ago figure. <a href="${METH}#mergers">Mergers</a>`,
    b: `Absorbed another lender during these four quarters. The absorbed lender's charge-offs before the merger are not counted, so the rate is slightly low. <a href="${METH}#mergers">Mergers</a>`,
    c: "Sponsored by an affiliate, not this bank. The loans in those deals may not be on this bank's books.",
    d: "Not meaningful: the lender carries nearly all of these loans at fair value, so losses lower the loans' value and are not booked as charge-offs. Open the row for the lender's own loss rates."};
  $("foot").innerHTML = (marks.size ? `<div class="fns">${[...marks].sort().map(k => `<div><sup class="fn">${k}</sup> ${FN[k]}</div>`).join("")}</div>` : "")
    + `Click a column to sort, a row for the lender's history. <a href="${METH}">Definitions</a><br>${S.type === FIN ? FINROWS.length + " finance companies" : rows.length + " lenders"} shown. Rates are for the lender's whole ${prod === "auto" ? "auto loan" : prod === "card" ? "card" : "other consumer loan"} book as reported to its regulator, not for any securitized pool. `
    + (prod === "auto" && P.share_total ? `Share is of all US motor vehicle loans ($${(P.share_total / 1e12).toFixed(2)} trillion, Federal Reserve), which includes finance companies. ` : "")
    + (showRec ? `<br>† Recovery rates are shown within one sector only. Banks must charge off an auto loan at 120 days past due, often before the car is sold, and book the sale proceeds as a recovery; credit unions usually sell first and charge off only the shortfall. Net charge-offs are not affected. <a href="${METH}#recovery">Evidence and sources</a>.<br>` : "")
    + (S.basis === "adj" ? "Merger-adjusted growth compares today's balance with the combined year-ago balance of the lender and every lender it has since absorbed." : "As-filed growth compares the lender's own filings, so an acquisition shows up as growth.");
  renderPhone(rows, other);
  syncAddress();
}

// The phone layout. The table becomes a ranked list of two-line rows: the measure picked above the list is the
// large figure, its companion (the change for a level, the level for a change) sits under it. A row opens the
// lender's detail as a full-screen sheet.
function punrep() {
  const U = unrepRows(), open = S.unrep || !!S.q; if (!U.length) return "";
  return `<div class="pgrp ugrp">${unrepHead(U.length, open)}</div>` + (open ? U.map(u => `<div class="prow urow"><div class="p1"><span class="pname">${esc(u.name)}</span></div><div class="p2"><span>${esc(unrepLine(u))}</span></div></div>`).join("") : "");
}
function renderPhone(rows, other) {
  const sh = $("sheet"), pl = $("plist");
  const shut = () => { sh.className = ""; sh.innerHTML = ""; delete sh.dataset.id; document.body.style.overflow = ""; };
  if (!PH()) { pl.innerHTML = ""; shut(); return; }
  if (!PM.some(m => m[0] === S.sort)) { S.sort = "bal"; S.dir = -1; return render(); }
  const cell = (r, k) => k === "bal" ? fB(r.bal) : k === "pct" ? fChgN(r.pct, pc1) : k === "dq" ? fPct(r.dq) + (r.fin && r.dq != null ? " ‡" : "")
    : k === "dqchg" ? bad(fChg(r.dqchg, bp)) : k === "t4q" ? fPct(r.t4q) + (r.fin && r.t4q != null ? " ‡" : "") : bad(fChg(r.t4qchg, bp));
  const PAIR = {bal: "pct", pct: "bal", dq: "dqchg", dqchg: "dq", t4q: "t4qchg", t4qchg: "t4q"}, TAIL = {pct: " y/y", bal: "", dq: " past due", dqchg: " y/y", t4q: " charge-offs", t4qchg: " y/y"};
  const k = S.sort, k2 = PAIR[k], lvl = k === "bal" || k === "pct";
  const row = (r, i) => { const nt = r.id && noteOf(r.id);
    const left = r.other ? "" : [r.fin ? "FinCo · " + esc(r.asof) : sectorWord(r.t), esc(r.state), lvl ? "" : fB(r.bal)].filter(Boolean).join(" · ");
    const right = r.other && (k2 === "dqchg" || k2 === "t4qchg") ? "" : cell(r, k2) + TAIL[k2];
    return `<div class="prow ${r.other ? "oth" : ""}" data-id="${r.id || ""}"><div class="p1"><span class="pn">${r.other || r.fin ? "" : i + 1}</span><span class="pname">${esc(r.other ? r.name : tName(r.name))}${nt ? '<span class="pmark" title="A large move, with an explanation">ⓘ</span>' : ""}</span><span class="pv">${cell(r, k)}${r.fin ? sub(k === "dq" ? woDq(r) : k === "t4q" ? woLoss(r) : "") : ""}</span></div>
      <div class="p2"><span>${left}</span><span>${right}</span></div></div>`; };
  pl.style.display = S.view === "table" ? "" : "none";
  pl.innerHTML = `<div class="pbar"><label class="pmw"><span>${PM.find(m => m[0] === k)[1]}</span><svg viewBox="0 0 12 12"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg><select id="pm" aria-label="Measure">${PM.map(([v, l]) => `<option value="${v}" ${v === k ? "selected" : ""}>${l}</option>`).join("")}</select></label><button id="pd" type="button">${S.dir < 0 ? "High to low ▾" : "Low to high ▴"}</button></div>
    <div class="plist">${rows.map(row).join("")}${other.map(row).join("")}${FINROWS.length && S.type !== FIN ? '<div class="pgrp"><b>FinCos</b> (finance companies) · from each company\'s prospectus or 10-Q · ‡ its own definitions, not ranked against the lenders above</div>' : ""}${FINROWS.map(row).join("")}${punrep()}</div>`;
  pl.querySelector(".plist").addEventListener("click", e => { if (e.target.closest("[data-unrep]")) { e.stopPropagation(); S.unrep = !S.unrep; render(); } }, true);
  $("pm").onchange = e => { S.sort = e.target.value; S.dir = -1; render(); };
  $("pd").onclick = () => { S.dir = -S.dir; render(); };
  pl.querySelector(".plist").onclick = e => { const r = e.target.closest(".prow"); if (r && r.dataset.id) { S.open = r.dataset.id; S.ent = ""; render(); } };
  // the sheet
  const id = S.open, fin = id && id.startsWith("F:");
  const R = id && (fin ? (TAB[S.prod].fincos || []).find(f => f.id === id) : VIEW().rows.find(r => r.id === id) || LEN[id]);
  if (!R) { shut(); return; }
  const keep = sh.dataset.id === id ? sh.scrollTop : 0;
  sh.innerHTML = `<div class="shead"><button class="sx" type="button" aria-label="Back to the list">‹</button><b>${esc(R.name)}<span class="st">${fin ? "FinCo · " + monLabel(R.period) : sectorWord(R.sector) + (R.state ? " · " + esc(R.state) : "") + " · " + PRODUCTS[S.prod]}</span></b></div>
    <div class="sbody">${panelTop(id)}${why(id)}${fin ? detailFin(id) : detail(id)}</div>`;
  sh.className = "on"; sh.dataset.id = id; sh.scrollTop = keep; document.body.style.overflow = "hidden";
  sh.onclick = e => { if (e.target.closest(".sx")) { S.open = null; S.ent = ""; render(); } };
}
