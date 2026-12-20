// The Lenders page · growth against credit quality: each lender's change in balance from a
// year ago (across) against the change in its charge-off rate or past-due share (up).
// A lender's own change over a year is compared with itself, so the different bank and credit
// union definitions matter less here than in a comparison of levels.
function scatter(rows) {
  const p = S.prod, yk = S.sy === "nco" ? "t4qchg" : "dqchg", yName = S.sy === "nco" ? "net charge-off rate (" + NCOL() + ")" : "share of loans past due 30 days or more";
  let pts = rows.concat(FINROWS).filter(r => r.pct != null && r[yk] != null).map(r => ({...r, X: 100 * r.pct, Y: 1e4 * r[yk]}));
  // the size filter: the largest 25 or 50 by balance, of whatever the Show filter has left
  const all = pts.length, top = +S.top || 0;
  if (top) pts = [...pts].sort((a, b) => b.bal - a.bal).slice(0, top);
  if (!pts.length) return '<div class="card">No lenders to plot.</div>';
  const ph = PH(), HI = ph ? S.sel : S.open;
  const W = ph ? 390 : 1180, H = ph ? 500 : 540, m = ph ? {l: 62, r: 18, t: 20, b: 42} : {l: 76, r: 20, t: 22, b: 46};
  const ys = pts.map(q => q.Y).sort((a, b) => a - b), q = f => ys[Math.min(ys.length - 1, Math.floor(f * ys.length))];
  const x0 = -35, x1 = 50, yr = Math.max(40, Math.ceil(Math.max(Math.abs(q(0.03)), Math.abs(q(0.97))) * 1.25 / 20) * 20), y0 = -yr, y1 = yr;
  const x = v => m.l + (W - m.l - m.r) * (Math.max(x0, Math.min(x1, v)) - x0) / (x1 - x0), y = v => m.t + (H - m.t - m.b) * (1 - (Math.max(y0, Math.min(y1, v)) - y0) / (y1 - y0));
  const maxB = Math.max(...pts.map(q => q.bal)), rad = b => ph ? 3 + 15 * Math.sqrt(b / maxB) : 4 + 26 * Math.sqrt(b / maxB);
  let g = "";
  for (let v = -30; v <= 50; v += 10) g += `<line x1="${x(v)}" x2="${x(v)}" y1="${m.t}" y2="${H - m.b}" stroke="${v ? "#eef0f5" : "#9aa3b2"}"/><text x="${x(v)}" y="${H - m.b + 15}" text-anchor="middle" font-size="11" fill="#5b6472">${v > 0 ? "+" : ""}${v}%</text>`;
  for (let v = y0; v <= y1; v += yr / 4) g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="${v ? "#eef0f5" : "#9aa3b2"}"/><text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="#5b6472">${v > 0 ? "+" : ""}${v} bp</text>`;
  g += `<text x="${(m.l + W - m.r) / 2}" y="${H - 7}" text-anchor="middle" font-size="${ph ? 12 : 13.5}" font-weight="600" fill="#0f1b33">${ph ? "Change in balance from a year ago" : `Change in ${PRODUCTS[p].toLowerCase()} outstanding from a year ago (${S.basis === "adj" ? "merger-adjusted" : "as filed"})`}</text>`;
  g += `<text transform="translate(${ph ? 10 : 14} ${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle" font-size="${ph ? 12 : 13.5}" font-weight="600" fill="#0f1b33">Change in ${S.sy === "nco" ? "charge-off rate" + (ph ? "" : " (" + NCOL() + ")") : "past-due share"} from a year ago</text>`;
  const QS = ph ? 'style="font-size:9px"' : "", QC = ph ? "" : "CREDIT ";
  g += `<text class="quad" ${QS} x="${W - m.r - 6}" y="${m.t + 13}" text-anchor="end">GROWING, ${QC}WORSENING</text><text class="quad" ${QS} x="${m.l + 6}" y="${m.t + 13}">SHRINKING, ${QC}WORSENING</text>`
     + `<text class="quad" ${QS} x="${W - m.r - 6}" y="${H - m.b - 7}" text-anchor="end">GROWING, ${QC}IMPROVING</text><text class="quad" ${QS} x="${m.l + 6}" y="${H - m.b - 7}">SHRINKING, ${QC}IMPROVING</text>`;
  const label = new Set([...pts].sort((a, b) => b.bal - a.bal).slice(0, 5).map(q => q.id));
  [...pts].sort((a, b) => Math.abs(b.Y) - Math.abs(a.Y)).slice(0, 5).forEach(q => label.add(q.id));
  pts.filter(q => q.X > x1 || q.X < x0 || Math.abs(q.Y) > yr).forEach(q => label.add(q.id));
  if (HI) label.add(HI);
  let pinned = 0; const noted = [], labs = [], circs = [];
  for (const q of [...pts].sort((a, b) => b.bal - a.bal)) {
    const pin = q.X > x1 || q.X < x0 || Math.abs(q.Y) > yr; pinned += pin;
    const c = sectorColor(q.t), r = rad(q.bal), nt = noteOf(q.id); if (q.fin || nt) label.add(q.id); if (nt) noted.push([q, nt]);
    const progs = ownPrograms(q).map(a => a.program).join(", ");
    g += `<circle data-id="${q.id}" cx="${x(q.X)}" cy="${y(q.Y)}" r="${r}" fill="${c}" fill-opacity="${q.id === HI ? .75 : .32}" stroke="${q.id === HI ? "#111827" : c}" stroke-width="${q.id === HI ? 2 : 1}" ${pin ? 'stroke-dasharray="3 2"' : ""}><title>${esc(q.name)}${q.fin ? " (finance company, as of " + q.asof + ", sponsor's own definitions)" : " (" + q.state + ")"}\nOutstanding $${(q.bal / 1e9).toFixed(1)}B\nGrowth ${q.X.toFixed(1)}%\nChange in ${yName}: ${q.Y >= 0 ? "+" : ""}${q.Y.toFixed(0)} bp${progs ? "\nABS on this site: " + progs : ""}${nt ? "\n\n" + (nt.status === "open" ? "Large move, not yet explained. " : "What moved. ") + esc(nt.note) : ""}</title></circle>`;
    if (label.has(q.id)) labs.push({q, r, pin, nt, cx: x(q.X), cy: y(q.Y)});
    circs.push([x(q.X), y(q.Y), r]);
  }
  // Labels are placed after every circle is drawn, each where it overlaps no other label: beside its circle
  // if there is room, else a little way off with a thin leader line. The selected lender and the lenders with
  // an explanation always get a label; any other label that would touch another label, and a finance company's
  // name that would sit on other lenders' circles, is left off (its name is still in the circle's tooltip
  // and in the table).
  const boxes = [[W - m.r - 215, m.t, 215, 20], [m.l, m.t, 225, 20], [W - m.r - 205, H - m.b - 22, 205, 22], [m.l, H - m.b - 22, 215, 22]];
  const ov = (A, B) => Math.max(0, Math.min(A[0] + A[2], B[0] + B[2]) - Math.max(A[0], B[0])) * Math.max(0, Math.min(A[1] + A[3], B[1] + B[3]) - Math.max(A[1], B[1]));
  const must = l => l.q.id === HI || l.nt, rank = l => (l.q.id === HI ? 0 : l.nt ? 1 : l.pin ? 2 : 3);
  if (ph) { labs.splice(0, labs.length, ...labs.filter(l => l.q.id === HI)); boxes.length = 0; }   // a phone names the tapped lender only
  labs.sort((a, b) => rank(a) - rank(b) || b.q.bal - a.q.bal);
  let lg = "";
  for (const l of labs) {
    const txt = l.q.name.replace(/ (Federal )?Credit Union$/, "") + (l.pin ? ` (${l.q.X > x1 || l.q.X < x0 ? (l.q.X > 0 ? "+" : "") + l.q.X.toFixed(0) + "%" : (l.q.Y > 0 ? "+" : "") + l.q.Y.toFixed(0) + " bp"})` : "");
    const w = txt.length * 5.9 + (l.nt ? 16 : 0) + 4, hh = 14, r = l.r, cands = [];
    for (const d of [0, 12, 24, 38, 54, 78, 104]) for (const [ux, uy] of [[1, 0], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 1], [-1, -1], [-1, 1]]) {
      const k = (ux && uy ? .72 : 1) * (r + 4 + d), ax = l.cx + ux * k, ay = l.cy + uy * k;
      cands.push({bx: ux > 0 ? ax : ux < 0 ? ax - w : ax - w / 2, by: uy < 0 ? ay - hh : uy > 0 ? ay : ay - hh / 2, ax, ay, d});
    }
    let best = null;
    for (const c of cands) {
      if (c.bx < m.l + 2 || c.bx + w > W - m.r - 2 || c.by < m.t + 2 || c.by + hh > H - m.b - 2) continue;
      const B = [c.bx, c.by, w, hh];
      const lo = boxes.reduce((s, o) => s + ov(B, o), 0);
      const co = circs.reduce((s, o) => (o[0] === l.cx && o[1] === l.cy) ? s : s + ov(B, [o[0] - o[2] * .7, o[1] - o[2] * .7, o[2] * 1.4, o[2] * 1.4]), 0);
      // "clear space": the name's box touches no other lender's circle
      const touch = circs.some(o => !(o[0] === l.cx && o[1] === l.cy) && ov(B, [o[0] - o[2], o[1] - o[2], 2 * o[2], 2 * o[2]]) > 0);
      if (l.q.fin && !must(l) && (touch || lo > 0 || c.d > 12)) continue;   // and it is beside its own circle, not at the end of a long line
      const cost = lo * 20 + co + c.d * 6;
      if (!best || cost < best.cost) best = {...c, cost, lo, co, B};
    }
    if (!best || (best.lo > 0 && !must(l))) continue;
    boxes.push(best.B);
    if (best.d) lg += `<line x1="${l.cx + (best.ax - l.cx) * r / Math.hypot(best.ax - l.cx, best.ay - l.cy)}" y1="${l.cy + (best.ay - l.cy) * r / Math.hypot(best.ax - l.cx, best.ay - l.cy)}" x2="${best.ax}" y2="${best.ay}" stroke="#9aa3b2" stroke-width=".8" style="pointer-events:none"/>`;
    lg += `<text x="${best.bx + 2}" y="${best.by + 11}" font-size="11" fill="#111827" stroke="#fff" stroke-width="3" paint-order="stroke" stroke-linejoin="round" style="pointer-events:none">${esc(txt)}${l.nt ? ' <tspan fill="#b45309" font-weight="700">ⓘ</tspan>' : ""}</text>`;
  }
  g += lg;
  const mv = q => `${q.X >= 0 ? "+" : "−"}${Math.abs(q.X).toFixed(0)}% balance, ${q.Y >= 0 ? "+" : "−"}${Math.abs(q.Y).toFixed(0)} bp ${S.sy === "nco" ? "charge-offs" : "past due"}`;
  const moves = noted.length ? `<details class="moves"><summary>Large moves on this chart, explained (${noted.length})</summary>${noted.sort((a, b) => Math.abs(b[0].X) - Math.abs(a[0].X)).map(([q, nt]) => `<div class="why ${nt.status === "explained" ? "" : "open"}"><b><a href="#" data-open="${q.id}">${esc(q.name)}</a></b> <span class="mv">${mv(q)}</span><br>${nt.status === "open" ? "<b>Not yet explained.</b>" : ""}${esc(nt.note)}<span class="src">Source: ${esc(nt.sources)}</span></div>`).join("")}</details>` : "";
  const sel = ph && HI && pts.find(q => q.id === HI);
  return `<div class="card"><div class="controls" style="margin:4px 0 6px"><label>Credit quality measure</label><span class="seg">
      <button type="button" data-sy="nco" class="${S.sy === "nco" ? "on" : ""}">Charge-off rate</button><button type="button" data-sy="dq" class="${S.sy === "dq" ? "on" : ""}">Past due 30 days or more</button></span>
      <label style="margin-left:14px">Lenders plotted</label><span class="seg">${[["25", "Largest 25"], ["50", "Largest 50"], ["all", "All"]].map(([k, l]) => `<button type="button" data-top="${k}" class="${S.top === k ? "on" : ""}">${l}</button>`).join("")}</span>
      <span class="note" style="margin:0;${ph ? "display:none" : ""}"><span style="color:#0034A5">●</span> Bank <span style="color:#b45309;margin-left:8px">●</span> Credit union${hasFin() ? ' <span style="color:#5b6472;margin-left:8px">●</span> FinCo (prospectus or 10-Q figures)' : ""}. Circle size shows the balance. <span style="color:#b45309;font-weight:700">ⓘ</span> marks a large move with an explanation. Not every circle is named: hover or click one for the lender, its explanation and its history.</span></div>
    ${ph ? `<div class="note" style="margin:0 0 4px"><span style="color:#0034A5">●</span> Bank <span style="color:#b45309;margin-left:8px">●</span> Credit union${hasFin() ? ' <span style="color:#5b6472;margin-left:8px">●</span> FinCo' : ""} · size shows the balance · tap a circle</div>` : ""}
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Growth against credit quality, ${esc(PRODUCTS[p].toLowerCase())}">${g}</svg>
    ${sel ? (q => { const nt = noteOf(q.id); return `<div class="psel"><b>${esc(q.name)}</b><span class="mv">${sectorWord(q.t)} · $${(q.bal / 1e9).toFixed(1)}B · ${mv(q)}</span>${nt ? `<div class="why ${nt.status === "explained" ? "" : "open"}" style="margin:0 0 8px"><b>${nt.status === "open" ? "Large move, not yet explained." : "What moved."}</b>${esc(nt.note)}</div>` : ""}<a class="xgo" href="#" data-open="${q.id}">History and details&nbsp;›</a></div>`; })(sel) : ""}
    <div class="note">${top && all > pts.length ? `The ${pts.length} largest of ${all} lenders plotted` : pts.length + " lenders plotted"}${pinned ? `; ${pinned} beyond the axes are drawn at the edge with a dashed outline and their value` : ""}. A lender's own change over a year is compared with itself, so the different bank and credit union definitions matter less here than in a comparison of levels.</div>
    ${!ph && S.open ? `<div style="border-top:1px solid var(--border);margin-top:12px;padding-top:12px">${panelTop(S.open)}${why(S.open)}${S.open.startsWith("F:") ? detailFin(S.open) : detail(S.open)}</div>` : ""}${moves}</div>`;
}
