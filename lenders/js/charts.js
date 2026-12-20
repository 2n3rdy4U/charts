// The Lenders page · the small history charts in a lender's panel, and their event markers.
// One chart: lines over time on a shared time axis, a gridline at four levels, a year label
// every third year. A series is {p: [[t, value or null], ...], c, w, dash, dots}; a null breaks the line.

// dated events: a marker on each chart, and one line each under the charts
const evMarks = (ev, x, top, bottom, lo, hi) => ev.map((e, i) => { const X = x(e.t); if (X < lo - 0.5 || X > hi + 0.5) return "";
  return `<g><title>${esc(e.when + ": " + e.headline)}</title><line x1="${X.toFixed(1)}" x2="${X.toFixed(1)}" y1="${top}" y2="${bottom}" stroke="#3d4553" stroke-width="1" stroke-dasharray="2 2"/><path d="M${X.toFixed(1)} ${top - 4}l3 4l-3 4l-3 -4z" fill="#3d4553"/>${ev.length > 1 ? `<text x="${(X - 4.5).toFixed(1)}" y="${top + 5}" text-anchor="end" font-size="8.5" fill="#3d4553">${i + 1}</text>` : ""}<line x1="${X.toFixed(1)}" x2="${X.toFixed(1)}" y1="${top}" y2="${bottom}" stroke="transparent" stroke-width="9"/></g>`; }).join("");
const evList = ev => ev.length ? `<ul class="evl">${ev.map((e, i) => `<li>${ev.length > 1 ? `<span class="n">${i + 1}</span>` : `<span class="n">◆</span>`}<b>${esc(e.when)}</b>${esc(e.headline)}.${e.told ? "" : `<span class="src">Source: ${esc(e.sources)}</span>`}</li>`).join("")}</ul>` : "";

function lineChart(series, o) {
  const W = 300, H = 130, m = {l: 38, r: 6, t: 6, b: 18};
  const pts = series.flatMap(s => s.p).filter(q => q[1] != null);
  if (pts.length < (o.min || 1)) return `<div class="note" style="padding:30px 0">${o.empty || "No data"}</div>`;
  const ts = pts.map(q => q[0]), vals = pts.map(q => q[1]);
  const t0 = o.t0 != null ? o.t0 : Math.floor(Math.min(...ts)), t1 = o.t1 != null ? o.t1 : Math.ceil(Math.max(...ts));
  let lo = Math.min(0, ...vals), hi = Math.max(...vals); if (hi === lo) hi = lo + 1; hi = lo + (hi - lo) * 1.08;
  const x = v => m.l + (W - m.l - m.r) * (v - t0) / Math.max(1e-9, t1 - t0), y = v => m.t + (H - m.t - m.b) * (1 - (v - lo) / (hi - lo));
  let g = "";
  for (let k = 0; k <= 3; k++) { const v = lo + (hi - lo) * k / 3;
    g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="#e6e9f0"/><text x="${m.l - 5}" y="${y(v) + 3.5}" text-anchor="end" font-size="9.5" fill="#5b6472">${o.fmt(v)}</text>`; }
  for (let yr = Math.ceil(t0); yr <= t1; yr++) if (yr % 3 === 0) { const X = x(yr + (o.yearAt || 0)); if (X >= m.l && X <= W - m.r) g += `<text x="${X.toFixed(1)}" y="${H - 4}" text-anchor="middle" font-size="9.5" fill="#5b6472">${yr}</text>`; }
  for (const s of series) {
    if (s.dots) { g += s.p.filter(q => q[1] != null).map(q => `<circle cx="${x(q[0]).toFixed(1)}" cy="${y(q[1]).toFixed(1)}" r="2.6" fill="${s.c}"/>`).join(""); continue; }
    let d = "", pen = false;
    for (const [t, v] of s.p) { if (v == null) { pen = false; continue; } d += (pen ? "L" : "M") + x(t).toFixed(1) + " " + y(v).toFixed(1); pen = true; }
    if (d) g += `<path d="${d}" fill="none" stroke="${s.c}" stroke-width="${s.w || 1.8}" ${s.dash ? 'stroke-dasharray="3 3"' : ""}/>`;
  }
  g += evMarks(o.ev || [], x, m.t, H - m.b, m.l, W - m.r);
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(o.label || "")}">${g}</svg>`;
}
// a lender's quarters as one series of a chart
const ser = (hist, key) => (hist || []).map(h => [tOf(h.period), h[key] == null ? null : h[key]]);
const lastOf = (hist, key) => { for (let i = (hist || []).length - 1; i >= 0; i--) if (hist[i][key] != null) return hist[i][key]; return null; };
