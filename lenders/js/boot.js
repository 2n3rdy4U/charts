// The Lenders page · start-up, the address, and the tab's data.
// An address carries the view after "#": #prod=card&type=bank&open=B4297. The ABS pages'
// sponsor lines link here that way.
const DEFAULTS = {...S};
// the address carries the whole linked view: what it leaves out is the default (so going back from
// #prod=auto&open=B4297 to #prod=auto closes the panel)
function readAddress() {
  for (const k of LINKED) S[k] = DEFAULTS[k];
  new URLSearchParams(location.hash.slice(1)).forEach((v, k) => { if (LINKED.includes(k)) S[k] = k === "dir" ? +v : v; });
  if (!(S.prod in TABS)) S.prod = DEFAULTS.prod;
}
function syncAddress() {
  const q = new URLSearchParams();
  for (const k of LINKED) if (S[k] != null && S[k] !== DEFAULTS[k]) q.set(k, S[k]);
  const h = q.toString(), want = h ? "#" + h : location.pathname + location.search;
  if ((location.hash || "") !== (h ? "#" + h : "")) history.replaceState(null, "", want);
}
// draw the tab the view names, fetching its file the first time; the auto and other files also hold
// the Federal Reserve's finance-company totals and the named FinCos
// the site menu has one Lenders entry, marked on every tab (the kit's ccmFrame, when framed)
function markMenu() { if (window.ccmFrame) window.ccmFrame.setActive("lenders"); }
function go() {
  return loadTab(S.prod).then(render).then(markMenu).catch(err => {
    $("sub").textContent = "The lender figures could not be loaded. Reload the page to try again.";
    if (window.console) console.error(err);
  });
}
// A link that opens a lender (the ABS pages' sponsor line, 2026-12-21) lands on its panel, not on the top of the
// table it sits in. The lender's own file and the names arrive after the first drawing and redraw the page, so
// the row is brought back into view after each redraw until the reader first scrolls, clicks, types or touches.
// A phone opens the panel as a sheet, which needs no scrolling.
function land() {
  const row = LANDING && S.open && document.querySelector(`tr.row[data-id="${CSS.escape(S.open)}"]`);
  if (row) row.scrollIntoView({block: "start"});
}
function scrollToOpen() {
  if (!S.open || PH()) return;
  LANDING = true;
  for (const t of ["wheel", "touchstart", "keydown", "mousedown"]) addEventListener(t, () => { LANDING = false; }, {once: true, passive: true});
  land();
}
function boot() {
  readAddress();
  fetch(DATA + "files.json?t=" + Date.now()).then(r => r.ok ? r.json() : null).catch(() => null)
    .then(f => { FILES = f; return getJSON("index.json"); })
    .then(i => { IDX = i; return go(); })
    .then(scrollToOpen)
    .catch(err => { $("sub").textContent = "The lender figures could not be loaded. Reload the page to try again."; if (window.console) console.error(err); });
  $("q").oninput = e => { S.q = e.target.value.trim().toLowerCase(); S.open = null; render(); };
  matchMedia("(max-width:640px)").addEventListener("change", () => { if (IDX && TAB[S.prod]) render(); });
  addEventListener("hashchange", () => { const was = S.prod; readAddress(); if (IDX) (S.prod === was ? Promise.resolve(render()) : go()); });
}
boot();
