// The Lenders page · what it shows, the view the reader has chosen, and the data files.
// The page only formats and draws: every figure comes from the data files written by
// src/workflows/lenders/lender_data.py out of src/metrics/lenders.py.
//
//   data/index.json          each sector's newest quarter, which sectors are ahead of the
//                            combined view, how far each measure compares, the sector-only columns
//   data/<product>.json      one per tab, fetched when the tab is first shown (all.json: the All consumer credit tab)
//   data/lenders/<id>.json   one per lender, fetched when its panel is first opened
//   data/names.json          every tab's names, fetched at the first search or the first panel: a search finds a
//                            lender on any tab, and a panel shows a card for each of the lender's books
const PRODUCTS = {auto: "Auto loans", card: "Credit cards", other: "Other consumer loans"};
const PSHORT = {auto: "Auto", card: "Cards", other: "Other", all: "All"};      // the phone's tabs and the mix key
const TABS = {all: "All consumer credit", ...PRODUCTS};        // All (js/all.js) first, then the product tabs
const PWORDS = {auto: "auto loans", card: "card balances", other: "other consumer loans"};
const CMP_LABEL = {aligned: "Aligned", aligned_with_caveat: "Aligned, with caveat", not_comparable: "Not comparable", cu_only: "Credit unions only", bank_only: "Banks only"};
const METH = "methodology/";
const BANK = "bank", CU = "credit_union", FIN = "fin";
// the view: product tab, sectors shown, growth basis, sort, search, the open lender, table or scatter, ...
const S = {prod: "all", type: "all", basis: "adj", sort: "bal", dir: -1, q: "", open: null, view: "table", abs: "all", sy: "nco", nco: "t4q", ent: "", top: "all", sel: null, unrep: false};
const LINKED = ["prod", "type", "view", "open", "sort", "sy", "top", "nco", "basis"];       // what a copied address carries
const PH = () => matchMedia("(max-width:640px)").matches;
let LANDING = false;              // boot.js: a link opened a lender, and the reader has not yet moved the page
// the phone list's measure picker
const PM = [["bal", "Outstanding"], ["pct", "Growth from a year ago"], ["dq", "Past due 30 days or more"], ["dqchg", "Past due, change from a year ago"], ["t4q", "Net charge-offs"], ["t4qchg", "Charge-offs, change from a year ago"]];

let IDX = null;                 // data/index.json
const TAB = {}, LEN = {};       // product files and lender files, as fetched
const DATA = window.LENDERS_DATA || "data/";
let FILES = null;               // data/files.json: each file's content hash, so a file is kept until it changes
const dataUrl = name => DATA + name + "?" + (FILES && FILES[name] ? "v=" + FILES[name] : "t=" + Date.now());
const getJSON = name => fetch(dataUrl(name)).then(r => { if (!r.ok) throw new Error(name + ": " + r.status); return r.json(); });
const fileId = id => id.replace(":", "-");
const loadTab = p => TAB[p] ? Promise.resolve(TAB[p]) : getJSON(p + ".json").then(d => (TAB[p] = d));
const loadLender = id => LEN[id] ? Promise.resolve(LEN[id]) : getJSON("lenders/" + fileId(id) + ".json").then(d => (LEN[id] = d));
let NAMES = null, NAMES_ASKED = false;     // data/names.json: every tab's names, for the search and a panel's books; fetched when first needed
const loadNames = () => { if (NAMES || NAMES_ASKED) return; NAMES_ASKED = true;
  getJSON("names.json").then(d => { NAMES = d; if ((S.q || S.open) && IDX && TAB[S.prod]) render(); }).catch(() => { NAMES_ASKED = false; }); };

// Which quarter a view shows. A sector on its own shows its newest quarter; a view that sets
// sectors side by side shows the newest quarter all of them have filed (the data files hold
// a sector's own view only while it is ahead).
const SEC = () => S.type === BANK || S.type === CU;
const viewKey = () => SEC() && TAB[S.prod].views[S.type] ? S.type : "all";
const VIEW = () => TAB[S.prod].views[viewKey()];
const atView = pair => (pair && ((viewKey() !== "all" && pair.at_latest) || pair.at_common)) || null;
const sectorTile = s => { const t = TAB[S.prod].sectors[s]; return (viewKey() === s && t.at_latest) || t.at_common; };
const otherGroup = s => { const t = TAB[S.prod].others[s]; return (viewKey() === s && t.at_latest) || t.at_common; };
// the Federal Reserve's finance-company estimate and the named FinCos, on the tabs that have them
const FED = () => TAB[S.prod] && TAB[S.prod].fed;
const hasFin = () => !!(TAB[S.prod] && (TAB[S.prod].fincos || []).length);

// formatting (the figures are dollars and fractions)
const $ = id => document.getElementById(id);
const NA = '<span class="na">n/a</span>';
const fB = v => v == null ? NA : (b => b >= 1000 ? "$" + (b / 1000).toFixed(2) + "T" : "$" + b.toFixed(b >= 100 ? 0 : b >= 10 ? 1 : 2) + "B")(v / 1e9);
const fPct = (v, d = 2) => v == null ? NA : (100 * v).toFixed(d) + "%";
const fChg = (v, f) => { if (v == null) return NA; const s = f(Math.abs(v)); if (!/[1-9]/.test(s)) return `<span class="flat">${s}</span>`;
  return `<span class="${v >= 0 ? "up" : "down"}">${v >= 0 ? "+" : "−"}${s}</span>`; };
const bad = h => h.replace(/class="(up|down)"/, (m, c) => `class="${c === "up" ? "down" : "up"}"`);   // a rise in past dues is not good news
// a change in size is neither good nor bad news: signed, not colored (color is kept for credit quality)
const fChgN = (v, f) => fChg(v, f).replace(/class="(up|down)"/, 'class="nt"');
// a change in dollars: one decimal in billions, millions under a billion
const fBc = v => v >= 1e9 ? "$" + (v / 1e9).toFixed(1) + "B" : "$" + Math.round(v / 1e6) + "M";
// the name in a list row: the common suffixes shortened so a row stays one line; the full name is in its tooltip and panel
const tName = n => n.replace(/\s+/g, " ").replace(/^The /, "").replace(/ Federal Credit Union\b/, " FCU").replace(/ Credit Union\b/, " CU")
  .replace(/ National Bank$| Bank USA$| Bank Delaware$|, National Association$|, N\.A\.$/, "");
const bp = v => Math.round(1e4 * v) + " bp", pc1 = v => (100 * v).toFixed(1) + "%";
const qLabel = p => "Q" + Math.ceil(+p.slice(5, 7) / 3) + " " + p.slice(0, 4);
const monLabel = p => MON[+p.slice(5, 7) - 1] + " " + p.slice(0, 4);
const tOf = p => +p.slice(0, 4) + (+p.slice(5, 7) - 0.5) / 12;            // a period end sits at the middle of its last month
const sectorWord = (t, plural) => t === BANK ? (plural ? "banks" : "Bank") : t === FIN ? (plural ? "FinCos" : "FinCo") : (plural ? "credit unions" : "Credit union");
const sectorColor = t => t === BANK ? "#0034A5" : t === FIN ? "#5b6472" : "#b45309";

// how far a measure means the same thing for banks and for credit unions
const cmpRow = col => (IDX.comparability || {})[col] || {};
const pill = (c, col) => c && c !== "aligned" ? `<button type="button" class="cmpb" data-col="${col || ""}" aria-label="${esc(CMP_LABEL[c])}"><span class="lpill ${c}">${CMP_LABEL[c]}</span></button>` : "";

// The way across to the ABS pages. A program is linked only when the data file gives it codes
// its page is known to accept: a page given a code it does not know shows All Issuers.
// An ABS program's page: one code opens the issuer's or trust's own page (2026-12-21; the address search
// engines know it by); a program the page shows as several codes (Carvana) opens the app with all of them.
const absHref = p => !p.codes || !p.codes.length ? ""
  : p.codes.length === 1 ? (p.page === "credit-card" ? "/abs/credit-card/" : "/abs/performance/") + p.codes[0] + "/"
  : p.page === "credit-card" ? "/abs/credit-card/?sel=" + p.codes.join(",") : "/abs/performance/?ac=" + p.kind + "&sel=" + p.codes.join(",");
const ownPrograms = r => (r.programs || []).filter(p => p.how !== "affiliate"), affPrograms = r => (r.programs || []).filter(p => p.how === "affiliate");

// explanations and book lines for the period shown
const noteOf = id => (TAB[S.prod].explanations || {})[id];
const bookOf = id => (TAB[S.prod].books || {})[id];
const kindOf = id => (bookOf(id) || {}).kind || "";                 // the Other tab's "Mainly" column
const fairValue = id => !!(bookOf(id) || {}).fair_value;           // a book carried at fair value books no charge-offs
const whyNote = id => { const n = noteOf(id); return n ? `<div class="why ${n.status === "explained" ? "" : "open"}"><b>${n.status === "open" ? "Large move, not yet explained." : "What moved."}</b>${esc(n.note)}<span class="src">Source: ${esc(n.sources)}</span></div>` : ""; };
// above a lender's history: what its book is (a mixed category only), then what moved
const why = id => { const b = bookOf(id); return (b ? `<div class="bookd"><b>What this book is.</b> ${esc(b.book)}<span class="src">Source: ${esc(b.sources)}</span></div>` : "") + whyNote(id); };

function seg(box, opts, key) {
  box.innerHTML = opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${S[key] === v ? "on" : ""}">${l}</button>`).join("");
  box.onclick = e => { const b = e.target.closest("button"); if (b) { S[key] = b.dataset.v; if (key !== "nco" && key !== "view") S.open = null; render(); } };
}
