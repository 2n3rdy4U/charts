// The Lenders page · a lender's panel: its history charts, its events, who it is, its ABS
// programs with the share of its book in them, and the figures only its own sector reports.
// The lender's file is fetched the first time its panel opens.
const mUSD = v => v == null ? "n/a" : "$" + (v / 1e9).toFixed(2) + "B";
const loading = id => { loadLender(id).then(() => { if (S.open === id || S.sel === id) render(); }).catch(() => { LEN[id] = {failed: true}; render(); });
  return '<div class="note" style="padding:20px 0">Loading…</div>'; };
const failed = '<div class="note" style="padding:20px 0">This lender\'s history could not be loaded. Reload the page to try again.</div>';

// one line of the Securitization block for a program
function programLine(p) {
  const how = p.how === "affiliate" ? " (affiliate's program)" : "";
  if (p.bal == null) return `<dt><b>${esc(p.program)}</b>${how}</dt><dd>no report that month</dd>`;
  const what = p.kind === "card" ? "receivables in the trust" : p.deals + (p.deals === 1 ? " deal" : " deals") + " outstanding";
  let h = `<dt><b>${esc(p.program)}</b>${how} · ${what}, ${monLabel(p.month)}${p.ended ? " (last report)" : ""}</dt><dd>$${(p.bal / 1e9).toFixed(1)}B</dd>`;
  if (p.kind === "card" && (p.charge_off_rate != null || p.dq != null))
    h += `<dt>${esc(p.program)} ${p.charge_off_basis === "gross" ? "gross" : "net"} charge-off rate / past due 30+</dt><dd>${fPct(p.charge_off_rate)} / ${fPct(p.dq)}</dd>`;
  return h;
}
// Above the cards, the whole lender (its file's "whole"): assets, loans, and one bar of what its loans are.
// Sizes and mix only; the rates stay with each book. A FinCo's line adds up its consumer books alone.
const WCOL = {auto: "#2f6f8f", card: "#8a5cc2", other: "#a3acb9", mortgages: "#c9b27c", rest: "#e3e7ee"};
const WLAB = {auto: "Auto", card: "Cards", other: "Other consumer", mortgages: "Mortgages and home equity", rest: "Business and other"};
function wholeLine(id) {
  const L = LEN[id], w = L && !L.failed && L.whole; if (!w) return "";
  const fin = id.startsWith("F:"), t = fin ? w.consumer : w.loans; if (!t) return "";
  const pct = v => { const x = 100 * v / t; return x > 0 && x < 0.5 ? "<1%" : x.toFixed(0) + "%"; };
  const cons = ["auto", "card", "other"].filter(k => w[k] > 0);
  const rest = fin ? [] : w.mortgages == null ? ["rest"] : ["mortgages", "rest"];
  const lab = k => k === "rest" && w.mortgages == null ? "All other loans" : WLAB[k];
  const parts = cons.concat(rest).filter(k => w[k] > 0);
  const bar = parts.map(k => `<i style="width:${(100 * w[k] / t).toFixed(2)}%;background:${WCOL[k]}"></i>`).join("");
  const key = k => `<span><i style="background:${WCOL[k]}"></i>${lab(k)} ${pct(w[k])}</span>`;
  const share = w.consumer / t, brk = !fin && share >= 0.12 ? `<div class="wbrk" style="width:${(100 * share).toFixed(2)}%"><span>consumer</span></div>` : "";
  let head, nums;
  if (fin) {
    const src = NAMES ? [...new Set(Object.values((NAMES.lenders.find(e => e.id === id) || {books: {}}).books).map(b => b.source))] : [];
    head = `<b>Whole company</b><span>${monLabel(w.period)}, ${src.length === 1 && src[0] !== "10-Q" ? "its ABS prospectus" : src.length > 1 ? "its 10-Q and ABS prospectus" : "its 10-Q"}</span>`;
    nums = `<span>Consumer receivables <b>${fB(w.consumer)}</b> across ${cons.length} ${cons.length === 1 ? "book" : "books"}</span>`;
  } else {
    head = `<b>${L.sector === BANK ? "Whole bank" : "Whole credit union"}</b><span>${qLabel(w.period)}, ${L.sector === BANK ? "FDIC" : "NCUA"} call report</span>`;
    nums = `<span>Assets <b>${fB(w.assets)}</b></span><span>Loans <b>${fB(w.loans)}</b></span><span>Consumer <b>${fB(w.consumer)}</b>, ${pct(w.consumer)} of loans</span>`;
  }
  return `<div class="whole"><div class="wh1">${head}</div><div class="wh2">${nums}</div>
    <div class="wbar ${brk ? "brk" : ""}">${brk}<div class="segs">${bar}</div></div>
    <div class="wleg">${cons.map(key).join("")}${rest.length ? '<span class="sep"></span>' + rest.filter(k => w[k] > 0 || k === "mortgages").map(key).join("") : ""}</div></div>`;
}
const panelTop = id => wholeLine(id) + bookStrip(id);

// At the top of a panel, a card for each of the lender's books (data/names.json): its balance, its place on
// that tab, its past due. Each book keeps its own rates; nothing is blended. The book shown is marked; a click
// on another opens that tab with the panel still open.
function bookStrip(id) {
  if (!NAMES) { loadNames(); return ""; }
  const l = NAMES.lenders.find(e => e.id === id); if (!l) return "";
  const card = p => { const b = l.books[p]; if (!b) return "";
    const fin = !b.of, place = fin ? "FinCo · " + (b.source === "10-Q" ? "its own 10-Q" : "its ABS prospectus") : b.rank ? `#${b.rank} of ${b.of} named` : "Named";
    const F = fin ? ((TAB[p] || {}).fincos || []).find(f => f.id === id) : null;
    const wo = F && F.writeoff_at ? (F.over120 != null ? `<br>Over 120 days, kept until ${esc(F.writeoff_at)}: ${fPct(F.over120, 1)}` : F.writeoff_at === "120 days" ? "<br>None over 120 days: written off at 120" : "") : "";
    const dq = `Past due${b.dq_core ? ", core" : ""} ${fPct(b.dq)}${fin && b.dq != null ? " ‡" : ""}${wo}`;
    const inner = `<span class="bk1">${PRODUCTS[p]}</span><span class="bkv">${fB(b.bal)}</span><span class="bks">${place}</span><span class="bks">${dq}</span>`;
    return p === S.prod ? `<div class="bk on" aria-current="true">${inner}</div>`
      : `<button type="button" class="bk" data-bp="${p}" aria-label="Open ${esc(l.name)} on ${PRODUCTS[p]}">${inner}</button>`; };
  return `<div class="bkstrip">${Object.keys(PRODUCTS).map(card).join("")}</div>`;
}
// The lender's place differs from tab to tab, so its row moves: the page scrolls by the same amount, and the
// strip stays where it was under the reader's pointer. (On a phone the sheet keeps its own scroll.)
const scroller = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
  const o = getComputedStyle(p).overflowY; if ((o === "auto" || o === "scroll") && p.scrollHeight > p.clientHeight) return p; }
  return document.scrollingElement; };
const stripNow = () => document.querySelector("#t tr.detail .bkstrip, #scatter .bkstrip");
document.addEventListener("click", e => { const b = e.target.closest("button[data-bp]"); if (!b) return; e.stopPropagation();
  const was = PH() ? null : b.closest(".bkstrip").getBoundingClientRect().top;
  S.prod = b.dataset.bp; S.type = "all"; S.abs = "all"; S.ent = ""; S.sel = null;
  go().then(() => { const s = was == null ? null : stripNow(); if (!s) return;
    const box = scroller(s), d = s.getBoundingClientRect().top - was; if (Math.abs(d) > 1) box.scrollTo({top: box.scrollTop + d, behavior: "instant"}); }); }, true);
const programLinks = ps => { const a = ps.map(p => absHref(p) ? `<a class="xgo" href="${absHref(p)}">${esc(p.program)} performance&nbsp;›</a>` : "").join(""); return a ? `<div class="xgos">${a}</div>` : ""; };

// which history the panel draws for a lender that absorbed others: buttons for a few choices, a list for more
function entBar(ents, ent) {
  if (!ents.length) return "";
  const opts = [{key: "", label: "Combined, with absorbed lenders"}].concat(ents), cur = ent ? ent.key : "";
  const pick = opts.length <= 3
    ? `<span class="seg" id="fent">${opts.map(e => `<button type="button" data-ent="${e.key}" class="${e.key === cur ? "on" : ""}">${esc(e.label)}</button>`).join("")}</span>`
    : `<label class="pmw entsel"><span>${esc(opts.find(e => e.key === cur).label)}</span><svg viewBox="0 0 12 12"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg><select id="fent" aria-label="History shown">${opts.map(e => `<option value="${e.key}" ${e.key === cur ? "selected" : ""}>${esc(e.label)}</option>`).join("")}</select></label>`;
  return `<div class="entbar"><label style="font-size:12px;color:var(--muted)">History shown</label>${pick}</div>`;
}
function detail(id) {
  const L = LEN[id]; if (!L) return loading(id); if (L.failed) return failed;
  const p = S.prod, LP = L.products[p];
  if (!LP) return `<div class="note">${esc(L.name)} holds less than $1 billion of ${PWORDS[p]}, so it is not shown on this tab.</div>`;
  const t = L.sector, col = t === BANK ? "var(--bank)" : "var(--cu)", sh = TAB[p].sector_history[t] || [], pr = L.profile || {}, o = L.own || {};
  const ents = (pr.absorbed ? [{key: "filed", label: "As filed", hist: LP.as_filed}] : [])
    .concat((L.absorbed || []).map(a => ({key: a.id, label: `${tName(a.name)}, to ${monLabel(a.last_period)}`, hist: a.products[p] || []})));
  const ent = ents.find(e => e.key === S.ent), h = ent ? ent.hist : LP.combined, solo = ent && ent.key !== "filed";
  const sect = t === BANK ? "all banks" : "all credit unions", ev = LP.events || [], qtr = S.nco === "qtr";
  const span = {t0: Math.floor(tOf(LP.combined[0].period)), t1: Math.ceil(tOf(LP.combined[LP.combined.length - 1].period)), ev, yearAt: 11.5 / 12};
  let own;
  if (solo) own = "<dt>Not shown for an absorbed lender</dt><dd></dd>";
  else if (t === BANK) own = p === "auto"
      ? `<dt>Past due 30–89 days</dt><dd>${mUSD(o.auto_dq_30_89)}</dd><dt>Past due 90+ days, still accruing</dt><dd>${mUSD(o.auto_dq_90plus)}</dd><dt>Nonaccrual</dt><dd>${mUSD(o.auto_nonaccrual)}</dd>`
      : p === "card" ? `<dt>Unused card lines</dt><dd>${mUSD(o.card_unused_lines)}</dd>`
      : `<dt>Other consumer loans (student loans included)</dt><dd>${mUSD(o.other_consumer_bal)}</dd><dt>Other revolving credit lines</dt><dd>${mUSD(o.other_revolving_bal)}</dd><dt>Past due 30–89 days</dt><dd>${mUSD(o.other_consumer_dq_30_89)}</dd><dt>Past due 90+ days, still accruing</dt><dd>${mUSD(o.other_consumer_dq_90plus)}</dd><dt>Nonaccrual</dt><dd>${mUSD(o.other_consumer_nonaccrual)}</dd>`;
  else own = p === "auto"
      ? `<dt>New vehicle loans</dt><dd>${mUSD(o.auto_new_bal)}</dd><dt>Used vehicle loans</dt><dd>${mUSD(o.auto_used_bal)}</dd><dt>Indirect auto loans</dt><dd>${mUSD(o.indirect_auto_bal)}</dd><dt>Rate, new / used</dt><dd>${o.auto_new_rate == null ? "n/a" : (100 * o.auto_new_rate).toFixed(2) + "%"} / ${o.auto_used_rate == null ? "n/a" : (100 * o.auto_used_rate).toFixed(2) + "%"}</dd><dt>Past due 30–59 days</dt><dd>${mUSD(o.dq_30_59)}</dd><dt>Past due 60+ days</dt><dd>${mUSD(o.dq_60plus)}</dd>`
      : p === "card" ? `<dt>Members</dt><dd>${o.members == null ? "n/a" : Math.round(o.members).toLocaleString()}</dd><dt>Private student loans</dt><dd>${mUSD(o.student_bal)}</dd>`
      : `<dt>Unsecured loans and lines</dt><dd>${mUSD(o.other_unsecured_bal)}</dd><dt>Other secured, not real estate</dt><dd>${mUSD(o.other_secured_bal)}</dd><dt>Private student loans</dt><dd>${mUSD(o.student_bal)}</dd><dt>Payday alternative loans</dt><dd>${mUSD(o.pal_bal)}</dd><dt>Past due 30–59 days</dt><dd>${mUSD(o.other_dq_30_59)}</dd><dt>Past due 60+ days</dt><dd>${mUSD(o.other_dq_60plus)}</dd>`;
  // securitization: the share first, then each program, then the call report's own line
  const A = solo ? null : LP.abs, progs = A ? A.programs : [], sold = t === BANK ? (p === "auto" ? o.sec_auto_bal : p === "card" ? o.sec_card_bal : o.sec_other_consumer_bal) : null;
  const shareRow = !A || A.share == null ? "" : `<dt>Share of its ${PWORDS[p]} in ABS on this site</dt><dd class="big">${(v => v < 10 ? v.toFixed(1) : v.toFixed(0))(100 * A.share)}%</dd>`;
  const abs = shareRow + progs.map(programLine).join("") + (t === BANK && !solo ? `<dt>Sold and securitized, off the balance sheet (call report)</dt><dd>${mUSD(sold)}</dd>` : "");
  const billions = v => (v / 1e9).toFixed(v / 1e9 < 10 ? 1 : 0), pct1 = v => (100 * v).toFixed(1) + "%";
  const balSeries = ent ? [{p: ser(LP.combined, "bal"), c: "#c9d0dc", w: 1.2}, {p: ser(h, "bal"), c: col}]
    : [...ents.map(e => ({p: ser(e.hist, "bal"), c: "#9aa3b2", dash: 1, w: 1.2})), {p: ser(h, "bal"), c: col}];
  return `<div class="dgrid">
    ${entBar(ents, ent)}
    <div class="chart"><h4>${PRODUCTS[p]} outstanding, $B</h4>${lineChart(balSeries, {...span, fmt: billions, label: PRODUCTS[p] + " outstanding"})}<div class="leg">${ent ? "Solid: " + esc(ent.label) + ". Grey: combined." : ents.length ? "Solid: combined. Dashed: each piece on its own filings." : "As filed; no lenders absorbed."}</div></div>
    <div class="chart"><h4>Past due 30 days or more</h4>${lineChart([{p: ser(sh, "dq"), c: "#9aa3b2", dash: 1, w: 1.3}, {p: ser(h, "dq"), c: col}], {...span, fmt: pct1, label: "Past due 30 days or more"})}<div class="leg">Solid: this lender. Dashed: ${sect}.</div></div>
    <div class="chart"><h4>Net charge-offs, ${NCOL()}</h4>${lineChart([{p: ser(h, qtr ? "nco" : "nco_quarter"), c: "#c9d0dc", w: 1}, {p: ser(sh, "nco"), c: "#9aa3b2", dash: 1, w: 1.3}, {p: ser(h, qtr ? "nco_quarter" : "nco"), c: col}], {...span, fmt: pct1, label: "Net charge-offs"})}<div class="leg">Solid: this lender. Dashed: ${sect}, last four quarters. Thin grey: ${qtr ? "last four quarters" : "single quarter, annualized"}.</div></div>
    ${evList(ev)}
    <div class="facts"><h4>${esc(ent ? ent.label : L.name)}</h4><dl>
      <dt>Source</dt><dd>${t === BANK ? "FDIC call report" : "NCUA call report"}</dd>
      <dt>Figures through</dt><dd>${qLabel(L.own_period)}</dd>
      <dt>State</dt><dd>${esc(pr.state)}</dd>${pr.parent ? `<dt>Parent</dt><dd>${esc(pr.parent.length > 30 ? pr.parent.slice(0, 29) + "…" : pr.parent)}</dd>` : ""}
      <dt>Lenders absorbed since 2011</dt><dd>${pr.absorbed || 0}</dd>
      <dt>Recovery rate, last four quarters <a href="${METH}#recovery" title="Compare within one sector only. Banks charge off at 120 days, usually before the car is sold; credit unions usually sell first. Click for the evidence.">†</a></dt><dd>${fPct(lastOf(h, "recovery"), 0)}</dd>${p === "card" ? `<dt>Utilization</dt><dd>${fPct(lastOf(h, "utilization"), 0)}</dd>` : ""}</dl></div>
    <div class="facts"><h4>Securitization</h4><dl>${abs || "<dt>No ABS program on this site</dt><dd></dd>"}</dl>${programLinks(progs)}
      ${progs.some(q => q.how !== "affiliate") ? '<div class="note">Receivables in a trust the bank consolidates are counted in its loans above. The call report\'s "securitized" line counts only loans sold off the balance sheet.</div>' : ""}</div>
    <div class="facts"><h4>Reported by ${t === BANK ? "banks" : "credit unions"} only <span class="lpill ${t === BANK ? "bank_only" : "cu_only"}">${t === BANK ? "Banks only" : "Credit unions only"}</span></h4><dl>${own}</dl>
      <div class="note">${t === BANK ? "Compare these with other banks only: credit unions report them differently or not at all." : "Compare these with other credit unions only: banks report them differently or not at all."}</div></div></div>`;
}

// a finance company: its own periods, on its own definitions
function detailFin(id) {
  const F = (TAB[S.prod].fincos || []).find(f => f.id === id), L = LEN[id]; if (!F) return ""; if (!L) return loading(id); if (L.failed) return failed;
  const LP = (L.products || {})[S.prod] || {}, c = "#3d4553", H = LP.history || [], X = F.core || F, whole = !!F.core, ev = LP.events || [], A = L.abs, progs = A ? A.programs : [];
  const years = H.filter(h => h.span_months === 12 && h.net_loss_rate != null);
  const full = years.map(h => [tOf(h.period), h.net_loss_rate]);
  const part = H.filter(h => h.span_months && h.span_months !== 12 && h.net_loss_rate != null).slice(-2).map(h => [tOf(h.period), h.net_loss_rate]);
  const yearEnd = years.length ? +years[years.length - 1].period.slice(5, 7) : 12;
  const m = v => v == null ? "n/a" : "$" + (v >= 1e9 ? (v / 1e9).toFixed(2) + "B" : (v / 1e6).toFixed(0) + "M");
  const per = !X.span_months ? "" : X.span_months === 12 ? ", fiscal year" : ", first " + X.span_months + " months of the fiscal year";
  const tenQ = X.source === "10-Q", opt = {ev, min: 2, empty: "Not reported by this company."};
  const book = S.prod === "auto" ? "Auto loan portfolio" : S.prod === "card" ? "Card balances" : "Consumer loan portfolio";
  // where it keeps loans past 120 days: every loan 31+ days late, as a dashed line behind the 31-120 day share
  const all31 = F.writeoff_at && F.writeoff_at !== "120 days" ? H.filter(h => h.dq != null && h.over120 != null).map(h => [tOf(h.period), h.dq + h.over120]) : [];
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return `<div class="dgrid">
    <div class="chart"><h4>${book}${whole ? ", core" : ""}, $B</h4>${lineChart([{p: ser(H, "bal"), c}], {...opt, fmt: v => (v / 1e9).toFixed(v / 1e9 < 10 ? 1 : 0), label: book})}<div class="leg">${tenQ ? "Period ends from the company's 10-Q and 10-K filings" : "Every period end printed in a prospectus"}${H.length ? " since " + H[0].period.slice(0, 4) : ""}.</div></div>
    <div class="chart"><h4>Past due${whole ? ", core" : ""} ‡</h4>${lineChart([{p: ser(H, "dq"), c}].concat(all31.length ? [{p: all31, c: "#9aa3b2", dash: 1}] : []), {...opt, fmt: v => (100 * v).toFixed(1) + "%", label: "Past due"})}<div class="leg">${all31.length ? `Solid: 31 to 120 days late, comparable with other lenders. Dashed: every loan 31 days or more late, including those over 120 days it keeps until ${esc(F.writeoff_at)}. ` : ""}${X.dq_basis ? esc(X.dq_basis[0].toUpperCase() + X.dq_basis.slice(1)) + ". " : ""}Year-ends and interim dates are mixed, so some movement is seasonal.</div></div>
    <div class="chart"><h4>Net loss rate${whole ? ", core" : ""} ‡</h4>${lineChart([{p: full, c}, {p: part, c: "#9aa3b2", dots: 1}], {...opt, fmt: v => (100 * v).toFixed(1) + "%", label: "Net loss rate"})}<div class="leg">Line: full fiscal years. Grey dots: the latest part-year, annualized, and the same months a year earlier.</div></div>
    ${evList(ev)}
    <div class="facts"><h4>${esc(F.name)}</h4><dl>
      ${whole ? `<dt>Whole book</dt><dd>${mUSD(F.bal)}, ${monLabel(F.period)}</dd><dt>Core portfolio</dt><dd>${mUSD(X.bal)}, ${monLabel(X.period)}</dd><dt>Core past due ‡</dt><dd>${fPct(X.dq)}</dd>` : `<dt>As of</dt><dd>${monLabel(F.period)}</dd>`}<dt>Contracts</dt><dd>${X.contracts == null ? "n/a" : Math.round(X.contracts).toLocaleString()}</dd>
      <dt>${tenQ ? "Fiscal year ends" : "Year in its prospectus tables ends"}</dt><dd>${months[yearEnd - 1]}</dd>
      ${S.prod === "auto" ? `<dt>Share of all US auto loans</dt><dd>${fPct(F.share, 1)}</dd>` : ""}</dl></div>
    <div class="facts"><h4>Losses${whole ? ", core" : ""}${per}</h4><dl>
      <dt>Gross charge-offs</dt><dd>${m(X.gross_charge_offs)}</dd><dt>Recoveries</dt><dd>${m(X.recoveries)}</dd><dt>Net losses</dt><dd>${m(X.net_loss)}</dd>
      <dt>Recovery rate</dt><dd>${X.recovery_rate == null ? "n/a" : fPct(X.recovery_rate, 0)}</dd><dt>Net loss rate, annualized</dt><dd>${fPct(X.net_loss_rate)}</dd></dl>
      ${F.loss_caveat ? `<div class="note"><b>When losses are counted.</b> ${esc(F.loss_caveat)}${F.loss_note ? " " + esc(F.loss_note) : ""}</div>` : F.loss_note ? `<div class="note">${esc(F.loss_note)}</div>` : X.gross_charge_offs == null ? '<div class="note">This sponsor prints net losses only.</div>' : ""}</div>
    <div class="facts"><h4>Source</h4><dl>
      <dt>ABS shelf on this site</dt><dd>${progs.length ? esc(progs.map(q => q.program).join(", ")) : "none"}</dd>${!A || A.share == null ? "" : `<dt>Receivables in its outstanding deals, ${monLabel(A.period)}</dt><dd>$${(A.bal / 1e9).toFixed(1)}B</dd><dt>Share of ${whole ? "its whole book" : "the portfolio above"} in those deals</dt><dd class="big">${(100 * A.share).toFixed(0)}%</dd>`}${whole ? `<dt>Whole book: 10-Q filed</dt><dd>${esc(F.filed)}</dd><dt>Core: prospectus filed</dt><dd>${esc(X.filed)}</dd>` : `<dt>${tenQ ? "10-Q filed" : "Newest prospectus read"}</dt><dd>${esc(F.filed)}</dd>`}<dt>Periods on file</dt><dd>${H.length}</dd></dl>
      ${programLinks(progs)}
      <div class="note">${esc([F.notes, F.overlap_note].filter(Boolean).join(" "))} ‡ The company's own definitions; compare with its own past, not with other lenders.</div></div></div>`;
}
document.addEventListener("click", e => { const b = e.target.closest("button[data-ent]"); if (b) { e.stopPropagation(); S.ent = b.dataset.ent; render(); } }, true);
document.addEventListener("change", e => { if (e.target.id === "fent" && e.target.tagName === "SELECT") { S.ent = e.target.value; render(); } });
