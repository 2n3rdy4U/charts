/* Consumer Credit Matters — the watchlist (docs/watchlist-design.md, stage 1).
 * One row for each thing the reader follows: the latest figure, the change since the prior
 * report, a 13-period trend and a status. Read-only at this stage: the rows are the sector
 * benchmarks, what the reader has starred (the star's store, watch.js) or a starter
 * set when it is empty, and two macro series. A row opens its chart in the Overview (stage 2:
 * beside the list on a desktop, over the pane on a phone); its link is its own page, which is
 * where it goes when there is no Overview around it or the reader asks for a new tab.
 * Drawn from one file, /abs/performance/data/watch.json (a macro row from its series file).
 * Used twice: beside the panes on a desktop (workspace.js mounts it) and as a pane's page
 * on a phone (/workspace/watchlist.html). Plain script, no build step. */
(function () {
  var FEED = '/abs/performance/data/watch.json';
  var STARTER = ['shelf:SDART', 'shelf:CAOT', 'shelf:TAOT', 'trust:CHAIT', 'trust:COMET'];
  var MACRO = ['UNRATE', 'CORCCACBS'];     // two rates: a level in millions of dollars needs units the row has no room to state
  var LEAD = { issuer: ['dq60', 'dq30', 'anl'], deal: ['cnl', 'dq60', 'factor'], trust: ['co', 'dq30', 'pay'], benchmark: ['dq60', 'co', 'dq30'] };
  var GROUPS = [['benchmark', 'Benchmarks'], ['issuer', 'Issuers'], ['deal', 'Deals'], ['trust', 'Card trusts'], ['macro', 'Macro']];
  var MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var per = function (d) { return d ? MON[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4) : ''; };
  var MINUS = '−';
  function fmt(v, f, dec) {
    if (v == null || !isFinite(v)) return '—';
    if (f === 'fac') return (+v).toFixed(3);
    if (f === 'pct') { var x = v * 100; return x.toFixed(dec != null ? dec : 2) + '%'; }     // two decimals down the column, so the figures line up
    return (+v).toLocaleString('en-US', { minimumFractionDigits: dec || 0, maximumFractionDigits: dec || 0 });
  }
  function change(v, p, f) {       // against the prior report: percentage points for a rate, the unit's own for the rest
    if (v == null || p == null) return '';
    var d = v - p, s = d > 0 ? '+' : d < 0 ? MINUS : '';
    if (f === 'pct') { var x = Math.abs(d * 100); return x < 0.005 ? 'unch.' : s + x.toFixed(2) + ' pp'; }
    if (f === 'fac') return Math.abs(d) < 0.0005 ? 'unch.' : s + Math.abs(d).toFixed(3);
    return '';
  }
  // `lvl` (a row's level, fromItem): a dashed line at the level, where the figure's last 13 points put it; a level
  // beyond what they span lies at the sparkline's edge, since stretching the scale to reach it would flatten the trend.
  function spark(vals, lvl) {
    vals = (vals || []).filter(function (v) { return v != null && isFinite(v); }).slice(-13);
    if (vals.length < 3) return '<span class="wl-sp"></span>';
    var w = 72, h = 24, lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), r = (hi - lo) || 1;
    var pts = vals.map(function (v, i) { return (i * (w - 6) / (vals.length - 1) + 1).toFixed(1) + ',' + (h - 3 - (v - lo) / r * (h - 6)).toFixed(1); });
    var last = pts[pts.length - 1].split(','), line = '';
    if (lvl && isFinite(lvl.lim)) { var y = Math.max(1, Math.min(h - 1, h - 3 - (lvl.lim - lo) / r * (h - 6))).toFixed(1); line = '<line class="wl-lvl" x1="0" x2="' + w + '" y1="' + y + '" y2="' + y + '"/>'; }
    return '<svg class="wl-sp' + (lvl && lvl.hit ? ' hit' : '') + '" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" aria-hidden="true">' + line + '<polyline points="' + pts.join(' ') + '"/><circle cx="' + last[0] + '" cy="' + last[1] + '" r="2.3"/></svg>';
  }
  var load = function (url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); };

  // one row's parts from a feed item
  function fromItem(it, metrics, rule, own) {
    var kind = it.kind, m = it.m || {}, order = LEAD[kind] || [], key = null;
    if (own && m[own]) key = own;                                        // a row of a metric of its own shows that metric
    else if (rule && rule.metric && m[rule.metric]) key = rule.metric;   // a deal with a rule leads with the figure the rule is on
    for (var i = 0; !key && i < order.length; i++) if (m[order[i]]) key = order[i];
    if (!key) key = Object.keys(m)[0] || null;
    var x = key ? m[key] : null, def = (key && metrics[key]) || {}, f = def.fmt || 'pct';
    var tick = kind === 'deal' ? (it.ticker || '') + (it.series ? ' ' + it.series : '') : kind === 'benchmark' ? it.name : (it.ticker || '');
    var name = kind === 'benchmark' ? '' : kind === 'deal' ? (it.name || '') : String(it.issuer || it.name || '').replace(/\s*\([A-Z0-9-]+\)\s*$/, '');
    var st = null, lvl = null;
    if (rule && x && rule.value != null && x.v != null && rule.metric === key) {      // said on the row that shows the rule's figure
      // the level is as the reader typed it, a percent ("7" is 7%) for every figure but the pool factor; the feed's
      // values are fractions. They were compared as they stood (2026-12-05): "above" was never said, "below" always.
      var lim = f === 'fac' ? +rule.value : +rule.value / 100, below = rule.op === 'below' || rule.op === '<' || rule.op === 'lt';
      var beyond = below ? x.v < lim : x.v > lim;
      // The row's level as a tag (">5%") and a line on its sparkline, red when the figure is beyond it (option A,
      // 2026-12-05). It was said only once breached, in words ("Above your threshold"); a level not yet reached was not shown.
      lvl = { t: (below ? '<' : '>') + (+rule.value) + (f === 'fac' ? '' : '%'), hit: beyond, lim: lim,
              says: beyond ? (below ? 'Below' : 'Above') + ' your threshold' : 'Your level: an email when it goes ' + (below ? 'below ' : 'above ') + (+rule.value) + (f === 'fac' ? '' : '%') };
    }
    if (!st && it.st && it.st.k !== 'deal') st = { k: 'rep', t: 'New report' };      // an issuer's new deal is its New deals row's to say (dealsRow)
    if (!st && kind === 'deal' && it.state === 'pending') st = { k: 'deal', t: 'Announced' };
    // the row's chart: a pane's page and settings, as the Overview's address writes them
    var ac = it.ac || 'loan', T = it.ticker, all = ac === 'lease' ? 'ALL-LEASE' : 'ALL', pane, what;
    if (kind === 'benchmark') { pane = ac === 'card' ? { kind: 'card', q: 'sel=ALL' } : { kind: 'perf', q: 'ac=' + ac + '&sel=' + all + '&m=dq_60plus_pct&view=calendar' }; what = 'Sector'; }
    else if (kind === 'issuer') { pane = { kind: 'perf', q: 'ac=' + ac + '&sel=' + all + ',' + T + '&m=dq_60plus_pct&view=calendar' }; what = 'Issuer'; }
    else if (kind === 'deal') { pane = { kind: 'perf', q: 'ac=' + ac + '&sel=' + T + '&m=cnl_ratio&view=vintage' + (it.series ? '&deal=' + encodeURIComponent(it.series) : '') }; what = 'Deal'; }   // the deal bold against its shelf
    else { pane = { kind: 'card', q: 'sel=ALL,' + T + '&m=charge_off_rate' }; what = 'Card trust'; }
    // The row's chart is of the figure the row shows (2026-12-05): a row of a metric of its own, or a row whose
    // level is on another figure than its kind leads with, opened the kind's usual chart, and the level's line
    // was not on it. The reader's own view of the row, when there is one, is still what opens (workspace.js).
    var cm = (own || rule) && key ? (pane.kind === 'card' ? CARDM : PERFM)[key] : null;
    if (cm) { var pq = new URLSearchParams(pane.q); pq.set('m', cm); pane = { kind: pane.kind, q: decodeURIComponent(pq.toString()) }; }
    var sector = { loan: 'Auto loan', lease: 'Auto lease', card: 'Credit card' }[ac] || '';
    return { key: it.key, kind: kind, ticker: T, pane: pane, kindLabel: what + (sector ? ' \u00b7 ' + sector : ''),
             title: kind === 'deal' ? tick : kind === 'benchmark' ? it.name : (name ? name + ' (' + T + ')' : T),
             tick: tick, name: name, url: it.url, lab: def.label || '', val: x ? fmt(x.v, f) : '—',
             chg: x ? change(x.v, x.p, f) : '', sp: x ? x.s : null, asof: x ? per(x.d) : '', st: st, lvl: lvl };
  }
  function fromSeries(id, j) {
    var lin = (j.transforms && j.transforms.lin) || [], n = lin.length; if (!n) return null;
    var v = lin[n - 1][1], p = n > 1 ? lin[n - 2][1] : null, dec = j.decimals != null ? j.decimals : 1;
    var rate = /rate|percent|%/i.test((j.value_label || '') + ' ' + (j.title || '')) && Math.abs(v) < 100;
    var d = p == null ? null : v - p, s = d > 0 ? '+' : d < 0 ? MINUS : '';
    var chg = d == null ? '' : Math.abs(d) < 1e-9 ? 'unch.' : rate ? s + Math.abs(d).toFixed(dec) + ' pp' : s + Math.abs(d / p * 100).toFixed(1) + '%';
    var cat = encodeURIComponent(j.category || '').replace(/%20/g, '+');
    return { key: 'macro:' + id, kind: 'macro', ticker: id, pane: { kind: 'macro', q: 'cat=' + cat + '&series=' + encodeURIComponent(id) }, kindLabel: 'Macro series',
             title: j.title || j.short_label || id, tick: j.short_label || j.title || id, name: '', lab: j.freq === 'q' || /quarter/i.test(j.freq || '') ? 'Quarterly' : 'Monthly',
             url: '/macro/index.html?cat=' + encodeURIComponent(j.category || '').replace(/%20/g, '+') + '&series=' + encodeURIComponent(id),
             val: rate ? (+v).toFixed(dec) + '%' : fmt(v, 'num', Math.abs(v) >= 1000 ? 0 : dec), chg: chg, sp: lin.slice(-13).map(function (r) { return r[1]; }), asof: per(lin[n - 1][0]), st: null };
  }
  // A row says what it is doing in symbols (option A, 2026-12-05; the reader's word: nothing crowded or wordy).
  // Its level is a tag on its second line and a dashed line on its sparkline; what is new since the reader looked
  // (a report, an issuer's deal) is a green dot where it was a badge in words; an event row (New deals) has its
  // event where a figure row has its value. A deal not yet reporting keeps its word ("Announced"): it is a state.
  function rowHtml(r) {
    var tk = r.tickler, isNew = r.st && (r.st.k === 'rep' || (tk && r.st.k === 'deal'));
    var dot = isNew ? '<em class="wl-dot" role="img" title="' + esc(r.st.t) + '" aria-label="' + esc(r.st.t) + '"></em>' : '';
    var tag = r.lvl ? '<em class="wl-lv' + (r.lvl.hit ? ' hit' : '') + '" title="' + esc(r.lvl.says) + '" aria-label="' + esc(r.lvl.says) + '">' + esc(r.lvl.t) + '</em>' : '';
    return '<a class="wl-r' + (tk ? ' wl-tk' + (r.url ? '' : ' wl-tk-none') : '') + (r.lvl && r.lvl.hit ? ' wl-hit' : '') + '" role="row" href="' + esc(r.url || '#') + '" target="_top" data-key="' + esc(r.key) + '">' +
      '<span class="wl-nm"><b>' + esc(r.tick) + '</b>' + (r.name ? '<i>' + esc(r.name) + '</i>' : '') + '</span>' +
      '<strong class="wl-v">' + (tk ? dot : '') + esc(r.val) + '</strong>' +
      '<span class="wl-meta"><span>' + esc([r.lab, r.asof].filter(Boolean).join(' · ')) + '</span>' + tag + (tk ? '' : dot) + (r.st && !isNew ? '<em class="wl-st wl-st-' + r.st.k + '">' + esc(r.st.t) + '</em>' : '') + '</span>' +
      '<span class="wl-tr">' + (tk ? '' : spark(r.sp, r.lvl)) + '<span class="wl-c">' + esc(r.chg) + '</span></span></a>';
  }

  var ROW = 'ccm.overview.row';      // the row a desktop last had open
  // The reader's own list (stage 3). Until the reader changes something the list is made up as it was at
  // stage 1 (the benchmarks, what is starred or a starter set, two macro rates) and nothing is kept. The first
  // add, removal or move makes it theirs: `rows` is then every row's key, in the reader's order. `starred` is
  // what the star's store held when the list was last drawn, so a star pressed elsewhere adds its row and a
  // star taken off elsewhere removes it. `views` is each row's chart as the reader left it (workspace.js).
  // Watching is the list's; a star is still what an email alert hangs on, and its caps are the star's own:
  // a row added past them is on the list and not starred.
  var LIST = 'ccm.watchlist.v1';
  // A row is a subject and a metric (2026-12-04): "shelf:SDART" is Santander on the figure its kind leads with,
  // "shelf:SDART|dq30" is Santander on 30+ day delinquency, and both may be on the list. The part before the bar
  // is the subject: what the feed, the star's store, the bell and a threshold know it by. `rows` and `views` are
  // kept by the whole id; `starred` by subject.
  var S = function (id) { return String(id).split('|')[0]; };
  var M = function (id) { var i = String(id).indexOf('|'); return i < 0 ? '' : String(id).slice(i + 1); };
  // a chart's measure as the feed names it (the chart pages' own names on the left)
  var FEEDM = { dq_60plus_pct: 'dq60', dq_30plus_pct: 'dq30', repo_rate: 'repo', rv_gl_cum_ratio: 'gl',
                charge_off_rate: 'co', dq_30plus: 'dq30', payment_rate: 'pay', portfolio_yield: 'yield', excess_3mo: 'excess' };
  // An issuer's "New deals" row (2026-12-04): "shelf:EART|deals". It is on the list to say when the issuer brings
  // a deal: while it has none it says so and goes nowhere; when a deal is announced (the feed's state pending or
  // new: named, not yet reporting) the row names it and is a link to its presale report. The issuer's bell is
  // this row's: an email when that happens. The "New deal" badge is this row's alone; a metric row has "New report".
  var DEALS = 'deals';
  var BELLSAYS = { deals: 'an email when it announces a deal', data: 'an email when its monthly report is filed' };
  var day = function (d) { return d ? MON[+d.slice(5, 7) - 1] + ' ' + (+d.slice(8, 10)) : ''; };
  function dealsRow(it, feed, since) {
    var open = (feed.items || []).filter(function (d) { return d.kind === 'deal' && d.ticker === it.ticker && (d.state === 'pending' || d.state === 'new'); });
    open.sort(function (a, b) { var x = a.filed || a.close || '', y = b.filed || b.close || ''; return x < y ? 1 : x > y ? -1 : 0; });
    var d = open[0] || null, T = it.ticker, name = String(it.issuer || it.name || '').replace(/\s*\([A-Z0-9-]+\)\s*$/, '');
    // the row opens the deal's PSR, and nothing else (2026-12-06: a deal without one linked to the issuer's charts)
    var psr = d && /\/presale\/|lease_psr_/.test(d.url || '') ? d.url : '';
    return { key: it.key + '|' + DEALS, skey: it.key, kind: 'issuer', tickler: true, ticker: T, pane: null, kindLabel: 'New deals',
             title: (name ? name + ' (' + T + ')' : T) + ' \u00b7 New deals', tick: T, name: name, lab: 'New deals',
             // the event, where a figure row has its value and its change: the deal and when it was announced, or that there is none
             url: psr, val: d ? (d.series || 'New') + (psr ? ' PSR \u203a' : '') : 'None' + (since ? ' since ' + day(since) : ' yet'),
             asof: '', chg: d ? (d.filed ? 'announced ' + day(d.filed) : 'announced') + (d.close && d.close > (d.filed || '') ? ', closes ' + day(d.close) : '') : '',
             sp: null, st: d ? { k: 'deal', t: 'New deal' } : null, deal: d ? d.key : null,
             note: d ? (psr ? '' : T + ' ' + (d.series || '') + ' was announced' + (d.filed ? ' ' + day(d.filed) : '') + '. Its PSR is not out yet; this row will open it when it is.')
                     : 'No new deal from ' + (name || T) + (since ? ' since ' + day(since) : ' yet') + '. This row will name it when one is announced.' };
  }
  // the feed's name for a figure, as the chart pages name it (FEEDM the other way)
  var PERFM = { dq60: 'dq_60plus_pct', dq30: 'dq_30plus_pct', cnl: 'cnl_ratio', repo: 'repo_rate', gl: 'rv_gl_cum_ratio' };
  var CARDM = { co: 'charge_off_rate', dq30: 'dq_30plus', pay: 'payment_rate', 'yield': 'portfolio_yield', excess: 'excess_3mo' };
  function leadOf(it) { var m = it.m || {}, o = LEAD[it.kind] || []; for (var i = 0; i < o.length; i++) if (m[o[i]]) return o[i]; return Object.keys(m)[0] || ''; }
  // the row a chart of this subject, set this way, is: the subject's own row when the chart shows what that row leads with
  function idFor(it, q) {
    var p; try { p = new URLSearchParams(q || ''); } catch (e) { return it.key; }
    var c = p.get('m') || ''; if (c === DEALS && it.kind === 'issuer') return it.key + '|' + DEALS;      // an issuer's Deals tab: its New deals row
    var f = c === 'cnl_ratio' ? ((it.m || {}).cnl ? 'cnl' : (it.m || {}).anl ? 'anl' : '') : (FEEDM[c] || '');
    return f && (it.m || {})[f] && f !== leadOf(it) ? it.key + '|' + f : it.key;
  }
  function readList() { try { var j = JSON.parse(localStorage.getItem(LIST) || 'null'); if (j && typeof j === 'object') return { rows: Array.isArray(j.rows) ? j.rows : null, starred: Array.isArray(j.starred) ? j.starred : [], views: j.views && typeof j.views === 'object' ? j.views : {}, who: j.who || '', since: j.since && typeof j.since === 'object' ? j.since : {} }; } catch (e) {} return { rows: null, starred: [], views: {}, since: {} }; }
  // The list is kept in the account as well when the account keeps rows (migration 0006, change 1): the same
  // list on every device, and a bell for each row. A project without the table, or a reader signed out, has
  // the browser's copy alone, as before. The browser's copy is still what the page reads; it follows the account.
  function acctRows() { var w = window.CCMWatch; try { return w && w.rows ? w.rows() : null; } catch (e) { return null; } }
  function pushList(l) {
    var w = window.CCMWatch; if (!l.rows || acctRows() === null) return;
    try { w.saveRows(l.rows.map(function (id) { return { id: id, view: (l.views || {})[id] || null, since: (l.since || {})[id] || null }; })); } catch (e) {}
  }
  function writeList(l) { try { localStorage.setItem(LIST, JSON.stringify(l)); pushList(l); return true; } catch (e) { return false; } }
  // the account's list becomes the browser's (true when that changed it); an account with none yet is given the browser's
  function pullList() {
    var rr = acctRows(); if (rr === null) return false;
    var l = readList();
    if (!rr.length) { if (l.rows) pushList(l); return false; }
    rr.sort(function (a, b) { return a.pos - b.pos; });
    var rows = rr.map(function (r) { return r.id; }), views = {}, since = {};
    rr.forEach(function (r) { if (r.view) views[r.id] = r.view; if (r.since) since[r.id] = r.since; });
    if (l.rows && l.rows.join('\n') === rows.join('\n') && JSON.stringify(l.views) === JSON.stringify(views) && JSON.stringify(l.since || {}) === JSON.stringify(since)) return false;
    l.rows = rows; l.views = views; l.since = since;
    try { localStorage.setItem(LIST, JSON.stringify(l)); } catch (e) {}
    return true;
  }
  var KEYBELL = '<svg class="wl-kb" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 21h4"/></svg>';
  var MAG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
  var KIND = { benchmark: 'Sector', issuer: 'Issuer', deal: 'Deal', trust: 'Card trust', macro: 'Macro series' };
  var SECTOR = { loan: 'Auto loan', lease: 'Auto lease', card: 'Credit card' };

  function mount(el, opts) {
    opts = opts || {};
    if (!el) return null; if (el._wl) return el._wl;
    var shown = {}, order = [], picked = null, editing = false, feed = null, cat = null, by = {}, series = {};
    try { picked = localStorage.getItem(ROW); } catch (e) {}
    el.classList.add('wl');
    el.innerHTML = '<div class="wl-h"><h2>Watchlist</h2><span class="wl-n" id="wl-n"></span><span class="wl-sp1"></span>' +
      '<button type="button" class="wl-plus" id="wl-plus" aria-label="Add an issuer, deal, trust or series" title="Add to your watchlist" aria-expanded="false" aria-controls="wl-find">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>' +
      '<button type="button" class="wl-btn" id="wl-edit" aria-pressed="false">Edit</button></div>' +
      '<div class="wl-shade" id="wl-shade" hidden></div>' +
      '<button type="button" class="wl-btn wl-done" id="wl-done" hidden>Done</button>' +
      '<div class="wl-find" id="wl-find" role="combobox" aria-expanded="false" aria-haspopup="listbox">' + MAG +
        '<input id="wl-q" type="search" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder="Add an issuer, deal, trust or series" aria-label="Add an issuer, deal, trust or series" aria-controls="wl-res">' +
        '<div class="wl-res" id="wl-res" role="listbox" hidden></div></div>' +
      '<div class="wl-body" role="table" aria-label="Watchlist"><div class="wl-wait">Loading the watchlist…</div></div>' +
      '<div class="wl-toast" id="wl-toast" role="status" aria-live="polite" hidden></div>';
    var body = el.querySelector('.wl-body'), q = el.querySelector('#wl-q'), res = el.querySelector('#wl-res'), find = el.querySelector('#wl-find'), toastEl = el.querySelector('#wl-toast');
    var W = function () { return window.CCMWatch; };
    var wkeys = function () { var w = W(), out = []; try { if (w && w.list) out = w.list().map(function (x) { return x.key; }).filter(function (k) { return by[k]; }); } catch (e) {} return out; };
    var isStar = function (k) { var it = by[S(k)]; return !!it && (it.kind === 'issuer' || it.kind === 'deal' || it.kind === 'trust'); };
    var starItem = function (it) { return { key: it.key, kind: it.kind, ac: it.ac || '', ticker: it.ticker || '', name: it.name || it.key, series: it.series || null, url: it.url || '' }; };

    function mark() { Array.prototype.forEach.call(el.querySelectorAll('.wl-r'), function (a) { var on = !!opts.select && a.getAttribute('data-key') === picked; a.classList.toggle('sel', on); if (opts.select) a.setAttribute('aria-current', on ? 'true' : 'false'); }); }
    function open(key, auto) {
      var r = shown[key]; if (!r || !opts.onOpen || r.tickler) return false;
      picked = key; if (opts.select && !auto) { try { localStorage.setItem(ROW, key); } catch (e) {} }
      mark();
      // only what the Overview needs, and nothing a message cannot carry
      opts.onOpen({ key: r.key, skey: r.skey || r.key, kind: r.kind, ticker: r.ticker, title: r.title, kindLabel: r.kindLabel, url: r.url, pane: r.pane }, { auto: !!auto });
      return true;
    }

    // which rows, in which order
    function keysNow() {
      var l = readList(), w = wkeys();
      if (!l.rows) {
        var mine = w.length ? w : STARTER.filter(function (k) { return by[k]; });
        return { keys: (feed.benchmarks || []).map(function (b) { return b.key; }).concat(mine, MACRO.map(function (id) { return 'macro:' + id; })), own: false, starter: !w.length };
      }
      // Signing in or out changes which store answers (the account's, or this browser's own): that is not a star
      // taken off, and no row leaves the list for it. The list remembers whose stars it last read.
      var who = ''; try { who = (W() && W().account && W().account.id) || ''; } catch (e) {}
      var same = (l.who || '') === who;
      var rows = l.rows.filter(function (k) { return !(same && l.starred.indexOf(S(k)) > -1 && w.indexOf(S(k)) < 0); });       // unstarred elsewhere: every row of it
      w.forEach(function (k) { if (!rows.some(function (r) { return S(r) === k; }) && l.starred.indexOf(k) < 0) rows.push(k); });   // starred elsewhere
      if (rows.join('|') !== l.rows.join('|') || w.join('|') !== l.starred.join('|') || !same) { l.rows = rows; l.starred = w; l.who = who; writeList(l); }
      return { keys: rows, own: true, starter: false };
    }
    // a new row of a subject already on the list goes under that subject's last row; anything else at the foot
    function placeRow(rows, id) { var at = -1; rows.forEach(function (k, i) { if (S(k) === S(id)) at = i; }); if (at < 0) rows.push(id); else rows.splice(at + 1, 0, id); }
    function stamp(l, id) { if (M(id) === DEALS) { l.since = l.since || {}; if (!l.since[id]) l.since[id] = new Date().toISOString().slice(0, 10); } }
    // After the account's list is taken, "starred" is the stars that have a row: one starred on another page since
    // has none yet, and is given its row at the next draw (it was counted as already seen, and never got one).
    function pull() { if (pullList()) { var l = readList(); l.starred = wkeys().filter(function (k) { return l.rows.some(function (r) { return S(r) === k; }); }); try { l.who = (W() && W().account && W().account.id) || ''; } catch (e) {} try { localStorage.setItem(LIST, JSON.stringify(l)); } catch (e) {} return true; } return false; }
    var stored = function () { return acctRows() !== null; };
    // the row's own bell at its making, when the account keeps rows: an issuer's New deals row and a deal are
    // on the list to be told about, so their bell is on from the start (the reader's word, 2026-12-04)
    function firstBell(id) {
      if (!stored() || !W().account) return null;
      var it = by[S(id)], what = M(id) === DEALS ? 'deals' : it && it.kind === 'deal' ? 'data' : null;
      if (!what || W().bell(id)) return null;
      return W().setBell(id, true) ? what : null;
    }
    function own() { var l = readList(); if (!l.rows) { l.rows = order.slice(); l.starred = wkeys(); try { l.who = (W() && W().account && W().account.id) || ''; } catch (e) {} writeList(l); } return l; }

    function draw() {
      var k = keysNow(), need = k.keys.filter(function (x) { return x.indexOf('macro:') === 0 && series[x] === undefined; });
      if (need.length && opts.apart) need.forEach(function (x) { series[x] = null; });      // a chart page's star draws no rows: nothing is fetched for them
      else if (need.length) {      // a macro row reads its own series file: its value is the macro page's
        return Promise.all(need.map(function (x) { var id = x.slice(6); return load('/macro/series/' + id + '.json').then(function (j) { series[x] = fromSeries(id, j); }).catch(function () { series[x] = null; }); })).then(draw);
      }
      var rows = [];
      k.keys.forEach(function (key) {
        if (key.indexOf('macro:') === 0) { if (series[key]) rows.push(series[key]); return; }
        var it = by[S(key)]; if (!it) return;
        if (M(key) === DEALS) { if (it.kind === 'issuer') rows.push(dealsRow(it, feed, (readList().since || {})[key] || '')); return; }
        var rule = null; try { rule = leveled() ? W().level(key) : it.kind !== 'benchmark' && W() && W().rule ? W().rule(S(key)) : null; } catch (e) {}
        var row = fromItem(it, feed.metrics || {}, rule, M(key)); row.key = key; row.skey = S(key);
        rows.push(row);
      });
      var html = '';
      if (k.starter) html += '<p class="wl-first">A starter list. Add or remove anything to make it yours.</p>';
      // one list in the reader's order, with no headings by kind (stage 4): a row says what it is on its second line
      if (rows.length) html += '<div class="wl-g" role="rowgroup">' + rows.map(rowHtml).join('') + '</div>';
      if (!rows.length) html = '<div class="wl-empty"><h3>Your watchlist is empty</h3><p>Search above to add an issuer, a deal, a card trust or a macro series.</p><button type="button" class="wl-restore">Restore the starter list</button></div>';
      // The foot held a link to the Issuance page, "New deals and presale reports" (to 2026-12-05). It read as a
      // row that was not one, and led to deals already issued where the reader wanted to be told of the next:
      // that is an issuer's New deals row, asked for in the search above or by the issuer's bell on the Issuance page.
      // the foot: the key to the rows' symbols, and (a list the reader has made theirs) the way back to the starter list
      if (rows.length) html += '<p class="wl-foot"><span class="wl-key">' + KEYBELL + ' emails you <i>\u00b7</i> <em class="wl-lv">&gt;5%</em> your level <i>\u00b7</i> <em class="wl-dot"></em> new</span>' +
        (k.own ? '<button type="button" class="wl-restore">Restore the starter list</button>' : '') + '</p>';
      body.innerHTML = html;
      swOpen = null; sw = null;      // the rows are new: none of them is swept open (a row removed by its swipe left the next tap swallowed)
      shown = {}; order = []; rows.forEach(function (r) { shown[r.key] = r; });
      Array.prototype.forEach.call(body.querySelectorAll('.wl-r'), function (a) { order.push(a.getAttribute('data-key')); });   // as drawn: the reader's order
      bells();
      if (editing) dress();
      // a desktop always has a row open: the one it had last, else the first
      // the reader's own choice comes back when its row does: signing in may draw the list once without a row just added (2026-12-23)
      var want = null; if (opts.select) { try { want = localStorage.getItem(ROW); } catch (e) {} }
      if (want && shown[want] && !shown[want].tickler) picked = want;
      if (opts.select && rows.length) { if (!shown[picked] || shown[picked].tickler) picked = order.filter(function (k) { return !shown[k].tickler; })[0] || null; if (picked) open(picked, true); }
      el.querySelector('#wl-n').textContent = rows.length + (rows.length === 1 ? ' row' : ' rows');
      el.querySelector('#wl-edit').hidden = !rows.length;
      tell();
      return Promise.resolve();
    }
    // What a chart is a chart of: the row a pane's page and settings belong to. The lead issuer that is not the
    // market line (a deal when the chart is one deal's), a card trust, a macro series; else the sector's benchmark.
    function subjectOf(kind, q) {
      var p; try { p = new URLSearchParams(q || ''); } catch (e) { return null; }
      var sel = (p.get('sel') || '').split(',').filter(Boolean);
      if (kind === 'perf') {
        var ac = p.get('ac') === 'lease' ? 'lease' : 'loan', lead = sel.filter(function (t) { return t !== 'ALL' && t !== 'ALL-LEASE'; })[0], deal = p.get('deal');
        if (lead && deal) { var d = (feed.items || []).filter(function (it) { return it.kind === 'deal' && it.ticker === lead && it.series === deal; })[0]; if (d) return d.key; }
        if (lead) return by['shelf:' + lead] ? 'shelf:' + lead : null;
        return ac === 'lease' ? 'shelf:ALL-LEASE' : 'shelf:ALL';
      }
      if (kind === 'card') { var t = sel.filter(function (x) { return x !== 'ALL'; })[0]; return t ? (by['trust:' + t] ? 'trust:' + t : null) : 'trust:ALL'; }
      if (kind === 'macro') { var id = (p.get('series') || '').split(',')[0]; return id ? 'macro:' + id : null; }
      return null;
    }
    // a chart becomes a row, with the chart as the row's view; false when it has no row to be
    function takeChart(kind, q, star) {
      var key = subjectOf(kind, q); if (!key || (key.indexOf('macro:') !== 0 && !by[key])) return null;
      var sk = key; if (by[sk]) key = idFor(by[sk], q);
      var l = own();
      if (l.rows.indexOf(key) < 0) placeRow(l.rows, key);
      // asked for by name ("Add to Overview"): followed as well, even when it was already a row of the starter list
      if (star && isStar(key) && W() && W().available) { try { if (!W().has(sk)) W().add(starItem(by[sk])); } catch (e) {} }
      l.views[key] = q; l.starred = wkeys(); writeList(l);
      return key;
    }
    var justAdded = null;
    function intake() {
      // once: the panes a reader had arranged in the old Overview become rows, each with its pane as its view
      try {
        if (!localStorage.getItem('ccm.overview.carried')) {
          localStorage.setItem('ccm.overview.carried', '1');
          var mem = localStorage.getItem('ccm.overview.v1') || '', n = 4, tiles = [];
          mem.split('&').forEach(function (part) { var i = part.indexOf('='); if (i < 0) return; var k = part.slice(0, i), v = decodeURIComponent(part.slice(i + 1));
            if (k === 'n') n = +v || 4; var m = /^t([1-4])$/.exec(k); if (m) { var bits = v.split(';'); tiles[+m[1] - 1] = [bits.shift(), bits.join('&')]; } });
          if (tiles.length) { order = keysNow().keys; tiles.slice(0, n).forEach(function (t) { if (t) takeChart(t[0], t[1], false); }); }
        }
      } catch (e) {}
      // "Add to Overview" on a chart page left a note (workspace.js): that chart joins the list
      try {
        var note = sessionStorage.getItem('ccm.wl.add');
        if (note) { sessionStorage.removeItem('ccm.wl.add'); var bits = note.split(';'), kind = bits.shift(); order = keysNow().keys; justAdded = takeChart(kind, bits.join('&'), true); if (!justAdded) justAdded = false; }
      } catch (e) {}
    }
    // the Grid draws these same rows as charts, in this order (workspace.js)
    function tell() { if (opts.onRows) opts.onRows(order.filter(function (k) { return shown[k] && !shown[k].tickler; }).map(function (key) { var r = shown[key]; return { key: r.key, skey: r.skey || r.key, kind: r.kind, ticker: r.ticker, title: r.title, kindLabel: r.kindLabel, url: r.url, pane: r.pane }; })); }
    function go() {
      return (feed ? Promise.resolve() : load(FEED).then(function (f) { feed = f; by = {}; (f.items || []).forEach(function (it) { by[it.key] = it; }); (f.benchmarks || []).forEach(function (b) { by[b.key] = b; }); pull(); intake(); })).then(draw).then(function () {
        if (justAdded === null) return;
        var key = justAdded; justAdded = null;
        if (key === false) { toast('That chart has no row of its own to add.'); return; }
        if (opts.select) open(key);
        var a = body.querySelector('.wl-r[data-key="' + (window.CSS && CSS.escape ? CSS.escape(key) : key) + '"]'); if (a) { a.classList.add('wl-just'); try { a.scrollIntoView({ block: 'nearest' }); } catch (e) {} setTimeout(function () { a.classList.remove('wl-just'); }, 2400); }
        toast('Added ' + nameOf(key) + ' to your watchlist, with this chart as its view.', function () { remove(key, true); });
      });
    }

    // ── a line at the foot: what was just done, and the way to undo it ──
    var toastT = null;
    function toast(text, undo) {
      toastEl.innerHTML = '<span></span>' + (undo ? '<button type="button">Undo</button>' : ''); toastEl.firstChild.textContent = text; toastEl.hidden = false;
      if (undo) toastEl.querySelector('button').addEventListener('click', function () { toastEl.hidden = true; undo(); });
      clearTimeout(toastT); toastT = setTimeout(function () { toastEl.hidden = true; }, undo ? 6000 : 3200);
    }
    var nameOf = function (key) { var r = shown[key], it = by[S(key)], m = M(key), lab = m && feed && (feed.metrics || {})[m] ? ' \u00b7 ' + feed.metrics[m].label : '';
      return (r ? r.title : it ? (it.name || it.ticker || key) : key) + lab; };      // a thing not on the list has the feed's name

    // ── adding, removing, moving ──
    function add(key, o) {
      var say = (o && o.say) || toast;
      if (order.indexOf(key) > -1) { say(nameOf(key) + ' is already on your list.'); return; }
      var l = own(), starred = false, full = false, sk = S(key);
      if (isStar(key) && W() && W().available) { try { starred = W().has(sk) || W().add(starItem(by[sk])); full = !starred; } catch (e) {} }
      placeRow(l.rows, key); stamp(l, key); l.starred = wkeys(); writeList(l);
      var rung = firstBell(key);
      draw().then(function () {
        var a = body.querySelector('.wl-r[data-key="' + (window.CSS && CSS.escape ? CSS.escape(key) : key) + '"]');
        if (a) { a.classList.add('wl-just'); try { a.scrollIntoView({ block: 'nearest' }); } catch (e) {} setTimeout(function () { a.classList.remove('wl-just'); }, 2400); }
        var m = readList(); if (m.rows) { m.rows = order.slice(); writeList(m); }      // kept as it is shown
        if (opts.select) open(key);
        if (o && o.onAdd) o.onAdd(key);
        say('Added ' + nameOf(key) + (rung ? '. Its bell is on: ' + BELLSAYS[rung] + '.' : full && !stored() ? '. Your account is full, so its bell cannot be turned on.' : '.'), function () { remove(key, true); });
      });
    }
    function remove(key, quiet, say) {
      var l = own(), at = l.rows.indexOf(key); if (at < 0) return;
      var name = nameOf(key), was = false, sk = S(key), it = by[sk];
      var last = !l.rows.some(function (k, i) { return i !== at && S(k) === sk; });      // the subject's other rows keep its star
      var rule = null;       // the star's rule goes with the star, and comes back with an Undo
      try { was = last && !!(W() && W().has && W().has(sk)); if (was) { rule = W().rule ? W().rule(sk) : null; W().remove(sk); } } catch (e) {}
      l.rows.splice(at, 1); delete l.views[key]; if (l.since) delete l.since[key]; l.starred = wkeys(); writeList(l);
      draw().then(function () {
        if (quiet) return;
        (say || toast)('Removed ' + name, function () {
          var m = readList(); if (!m.rows) return; if (m.rows.indexOf(key) < 0) m.rows.splice(Math.min(at, m.rows.length), 0, key);
          try { if (was && it && W()) { W().add(starItem(it)); if (rule && W().setRule) W().setRule(sk, rule); } } catch (e) {}
          m.starred = wkeys(); writeList(m); draw();
        });
      });
    }
    function saveOrder() {      // the rows as they now stand on the page
      var l = own(), dom = []; Array.prototype.forEach.call(body.querySelectorAll('.wl-r'), function (a) { dom.push(a.getAttribute('data-key')); });
      l.rows = dom.concat(l.rows.filter(function (k) { return dom.indexOf(k) < 0; })); writeList(l); order = dom; tell();
    }
    function move(a, d) {       // one place up or down
      var sib = d < 0 ? a.previousElementSibling : a.nextElementSibling; if (!sib || !sib.classList.contains('wl-r')) return false;
      if (d < 0) a.parentNode.insertBefore(a, sib); else a.parentNode.insertBefore(sib, a);
      saveOrder(); return true;
    }

    // ── the bell: a row's emails (stage 4). Filled when the row emails; a tap opens its sheet, which the
    //    page's account script draws (site/shell/watch/account.js): the Overview's own when this list is a pane ──
    var BELL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="b" d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15z"/><path d="M10 21h4"/></svg>';
    function account() { try { if (window.parent !== window && window.parent.CCMAccount) return window.parent.CCMAccount; } catch (e) {} return window.CCMAccount || null; }
    var leveled = function () { var w = W(); try { return !!(w && w.account && stored() && w.levels && w.levels()); } catch (e) { return false; } };
    // the metric a row's level is on: the row's own, or (a plain row) whichever of the subject's the reader picks
    function levelOpts(id) {
      var it = by[S(id)] || {}, m = M(id); if (m) return it.m && it.m[m] ? [m] : null;
      var lead = leadOf(it), all = Object.keys(it.m || {});
      return (lead ? [lead] : []).concat(all.filter(function (k) { return k !== lead; }));      // the row's own figure first: what a new level starts on
    }
    // A reader signed out sees the bell on every row that can carry a level as well (2026-12-10): a sector's only
    // alert is a level, which an account keeps, so its bell leads to the sign-in. A macro series has no alert at all.
    var signedOut = function () { var w = W(); try { return !!(w && !w.account); } catch (e) { return false; } };
    function canAlert(id) { return isStar(id) || ((leveled() || signedOut()) && M(id) !== DEALS && !!by[S(id)] && !!(levelOpts(id) || []).length); }
    function bellOn(key) { var w = W(); try { if (w && w.account && stored()) return w.bell(key) || (leveled() && !!w.level(key)); key = S(key); return !!(w && w.account && w.has(key) && w.emailOn(key)); } catch (e) { return false; } }
    // The store as the alerts' sheet asks it, for one row (the account keeps rows): on and off are the row's bell.
    // A threshold is still the subject's (change 2 gives it to the row).
    function rowStore(id) {
      var base = W(), w = Object.create(base);
      w.has = function () { return true; };
      w.emailOn = function () { return base.bell(id); };
      w.setEmail = function (k, on) { return base.setBell(id, on); };
      w.add = function (item, o) { base.setBell(id, !!(o && o.email)); return true; };
      if (leveled()) { w.rule = function () { return base.level(id); }; w.setRule = function (k, r) { return base.setLevel(id, r); }; }
      return w;
    }
    function rowCopy(id) {      // what the row's one switch says
      var it = by[S(id)] || {};
      if (M(id) === DEALS) return it.kind === 'trust' ? { only: true, b: 'New series', small: 'Email upon filing' }
                                                       : { only: true, b: 'New deals', small: 'Email with PSR when filed' };
      if (it.kind === 'issuer') return { only: true, b: 'New monthly data', small: 'Email upon filing' };
      return null;
    }
    function paintBell(b, key) {
      var on = bellOn(key), name = nameOf(key);
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', (on ? 'Email is on for ' : 'Get email about ') + name); b.title = on ? 'Email is on \u00b7 change' : 'Get email about this';
    }
    function bells() {
      Array.prototype.forEach.call(body.querySelectorAll('.wl-r'), function (a) {
        var key = a.getAttribute('data-key'); if (!canAlert(key) || a.querySelector('.wl-bell')) return;
        var b = document.createElement('button'); b.type = 'button'; b.className = 'ac-bell wl-bell'; b.innerHTML = BELL; paintBell(b, key); a.appendChild(b);
      });
    }
    function rectOf(node) {      // where the bell is on the page that draws the sheet
      var r = node.getBoundingClientRect(), x = 0, y = 0;
      try { if (window.frameElement && account() !== window.CCMAccount) { var f = window.frameElement.getBoundingClientRect(); x = f.left; y = f.top; } } catch (e) {}
      return { top: r.top + y, bottom: r.bottom + y, left: r.left + x, right: r.right + x, width: r.width, height: r.height };
    }
    function bell(key, node) {
      var A = account(), w = W(), it = by[S(key)]; if (!A || !w || !it || !canAlert(key)) return false;
      if (!w.account && !isStar(key)) { A.signIn({ pending: { level: { name: nameOf(key) } } }); return true; }      // nothing to switch on yet: a level is set once the reader is in
      own();        // the list is the reader's from here: turning a bell on stars the row, and a starter list would otherwise give way to it
      var byRow = !!w.account && stored();
      var lv = byRow && leveled(), sector = it.kind === 'benchmark';
      // An issuer's row offers its new deals too (2026-12-05), as a shortcut that makes the issuer's New deals row
      // with its bell on (2026-12-06). It is not a second switch: once the row is there, its bell is the one
      // place that email is turned on and off, and the sheet only says where it is.
      var dealsId = S(key) + '|' + DEALS;
      var extra = it.kind === 'issuer' && M(key) !== DEALS && it.ac !== 'card' && byRow ? {
        state: function () { return keysNow().keys.indexOf(dealsId) < 0 ? 'none' : bellOn(dealsId) ? 'on' : 'off'; },
        add: function () {
          if (keysNow().keys.indexOf(dealsId) < 0) putChart(dealsId, '');
          if (keysNow().keys.indexOf(dealsId) > -1 && !bellOn(dealsId)) { W().setBell(dealsId, true); repaint(); }
        } } : null;
      A.alerts({ extra: extra, W: byRow ? rowStore(key) : w, copy: byRow ? rowCopy(key) : null, free: lv, opts: lv && M(key) !== DEALS ? levelOpts(key) : null, nobell: sector,
                 item: sector ? { key: it.key, kind: 'benchmark', ac: it.ac || '', ticker: '', name: it.name || it.key, series: null, url: it.url || '' } : starItem(it),
                 // an empty bell's first tap turns the row's one email on; where the sheet has a level as well, the reader chooses
                 it: it, rect: node ? rectOf(node) : null, turnOn: !!w.account && !bellOn(key) && !(lv && M(key) !== DEALS),
                 onChange: function () {
                   var l = readList(), id = S(key) + '|' + DEALS;
                   if (l.rows) { l.starred = wkeys(); if (!byRow && it.kind === 'issuer' && bellOn(key) && l.rows.indexOf(id) < 0) { placeRow(l.rows, id); stamp(l, id); writeList(l); draw(); return; } writeList(l); }
                   repaint(); },
                 onLine: it.kind === 'deal' && opts.onLine ? function () { opts.onLine(key); } : null,
                 onClose: node && node.classList.contains('wl-bell') ? function () { var b = body.querySelector('.wl-r[data-key="' + (window.CSS && CSS.escape ? CSS.escape(key) : key) + '"] .wl-bell'); if (b) b.focus(); }
                        : node ? function () { try { node.focus(); } catch (e) {} } : null });
      return true;
    }
    function repaint() {
      Array.prototype.forEach.call(body.querySelectorAll('.wl-bell'), function (b) { paintBell(b, b.parentNode.getAttribute('data-key')); });
      if (opts.onBells) opts.onBells();
    }

    // ── Edit: a handle to move a row and a cross to remove it ──
    function dress() {
      Array.prototype.forEach.call(body.querySelectorAll('.wl-r'), function (a) {
        if (a.querySelector('.wl-grip')) return;
        var name = nameOf(a.getAttribute('data-key'));
        var g = document.createElement('button'); g.type = 'button'; g.className = 'wl-grip'; g.setAttribute('aria-label', 'Move ' + name + ': drag, or press the up and down arrows');
        var x = document.createElement('button'); x.type = 'button'; x.className = 'wl-x'; x.setAttribute('aria-label', 'Remove ' + name); x.textContent = '×';
        a.appendChild(g); a.appendChild(x);
      });
    }
    function setEdit(on) {
      editing = !!on; el.classList.toggle('wl-editing', editing);
      var b = el.querySelector('#wl-edit'); b.textContent = editing ? 'Done' : 'Edit'; b.setAttribute('aria-pressed', String(editing));
      if (editing) dress(); else Array.prototype.forEach.call(body.querySelectorAll('.wl-grip, .wl-x'), function (n) { n.remove(); });
    }
    el.querySelector('#wl-edit').addEventListener('click', function () { setEdit(!editing); });
    // ── a touch sweeping a row to the left shows Remove at its right (2026-12-04), as a phone's own lists do.
    //    The row follows the finger; let go past 44px it stays open, 88px in, and Remove takes the row away (the
    //    line at the foot undoes it). A touch anywhere else, a scroll, or a sweep back shuts it. Not in Edit, which
    //    has its own cross; not a mouse. The row keeps up-and-down strokes for the page (touch-action: pan-y). ──
    var SWW = 88, sw = null, swOpen = null, swAte = false;
    function swShut(a) {
      a = a || swOpen; if (!a) return; if (a === swOpen) swOpen = null;
      a.style.transition = 'transform .18s ease-out'; a.style.transform = '';
      var x = a.querySelector('.wl-swx'); setTimeout(function () { if (a !== swOpen) { a.classList.remove('wl-swept'); if (x) x.remove(); a.style.transition = ''; } }, 200);
    }
    // Touch events, not pointer events (2026-12-04): a phone cancels a touch's pointer events the moment it takes
    // the stroke for a scroll, and a sweep that began a little off level snapped back. Here the stroke is ours
    // once it is read as level (the page is told not to scroll for it), and the page's until then.
    var pt = function (ev) { var t = (ev.touches && ev.touches[0]) || (ev.changedTouches && ev.changedTouches[0]); return t ? { x: t.clientX, y: t.clientY } : null; };
    body.addEventListener('touchstart', function (ev) {
      swAte = false;             // a new touch: whatever the last one left is spent
      if (editing || !ev.touches || ev.touches.length !== 1) { sw = null; return; }
      var a = ev.target.closest ? ev.target.closest('.wl-r') : null, at = pt(ev);
      if (swOpen && a !== swOpen) { swShut(); swAte = true; sw = null; return; }      // this touch shuts the swept row, and its tap does nothing more
      if (!a || !at || ev.target.closest('.wl-swx')) { sw = null; return; }
      sw = { a: a, x: at.x, y: at.y, from: a === swOpen ? -SWW : 0, on: false, off: false, at: 0 };
    }, { passive: true });
    body.addEventListener('touchmove', function (ev) {
      if (!sw || sw.off) return; var at = pt(ev); if (!at) return;
      var dx = at.x - sw.x, dy = at.y - sw.y;
      if (!sw.on) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { sw.off = true; return; }     // up or down: the page's own scroll
        if (Math.abs(dx) < 8 || Math.abs(dx) < 1.2 * Math.abs(dy)) return;
        if (dx > 0 && !sw.from) { sw.off = true; return; }           // rightward on a shut row is nothing of ours
        sw.on = true; sw.a.classList.add('wl-swept'); sw.a.style.transition = 'none';
        if (!sw.a.querySelector('.wl-swx')) {
          var x = document.createElement('button'); x.type = 'button'; x.className = 'wl-swx'; x.textContent = 'Remove';
          x.setAttribute('aria-label', 'Remove ' + nameOf(sw.a.getAttribute('data-key'))); sw.a.appendChild(x);
        }
      }
      if (ev.cancelable) ev.preventDefault();                        // the stroke is the row's: the page does not scroll with it
      var to = Math.min(0, sw.from + dx); if (to < -SWW) to = -SWW - (-SWW - to) * 0.25;       // past the button it drags stiffly
      sw.at = to; sw.a.style.transform = 'translateX(' + to + 'px)';
    }, { passive: false });
    function swEnd(ev) {
      var s = sw; sw = null; if (!s || !s.on) return;
      swAte = true;
      if (ev.type === 'touchend' && s.at <= -SWW / 2) {
        if (swOpen && swOpen !== s.a) swShut();
        swOpen = s.a; s.a.style.transition = 'transform .18s ease-out'; s.a.style.transform = 'translateX(' + (-SWW) + 'px)';
      } else swShut(s.a);
      if (ev.cancelable) ev.preventDefault();                        // no tap follows a sweep
    }
    body.addEventListener('touchend', swEnd); body.addEventListener('touchcancel', swEnd);
    body.addEventListener('scroll', function () { if (swOpen && !sw) swShut(); }, { passive: true });

    // a drag by the handle: the row follows the pointer among the rows
    var drag = null;
    body.addEventListener('pointerdown', function (ev) {
      var g = ev.target.closest ? ev.target.closest('.wl-grip') : null; if (!g) return;
      var a = g.closest('.wl-r'); drag = { a: a, id: ev.pointerId, moved: false }; a.classList.add('wl-drag');
      try { g.setPointerCapture(ev.pointerId); } catch (e) {} ev.preventDefault();
    });
    body.addEventListener('pointermove', function (ev) {
      if (!drag || ev.pointerId !== drag.id) return;
      var sibs = Array.prototype.filter.call(drag.a.parentNode.children, function (n) { return n.classList.contains('wl-r') && n !== drag.a; });
      for (var i = 0; i < sibs.length; i++) {
        var r = sibs[i].getBoundingClientRect(), mid = r.top + r.height / 2, before = !!(drag.a.compareDocumentPosition(sibs[i]) & Node.DOCUMENT_POSITION_FOLLOWING);
        if (before && ev.clientY > mid) { drag.a.parentNode.insertBefore(sibs[i], drag.a); drag.moved = true; }
        else if (!before && ev.clientY < mid) { drag.a.parentNode.insertBefore(drag.a, sibs[i]); drag.moved = true; }
      }
    });
    body.addEventListener('dragstart', function (ev) { if (editing) ev.preventDefault(); });      // a row is a link, and a link drags as one: not while it is being moved
    var drop = function (ev) { if (!drag || (ev && ev.pointerId !== drag.id)) return; drag.a.classList.remove('wl-drag'); if (drag.moved) saveOrder(); drag = null; };
    body.addEventListener('pointerup', drop); body.addEventListener('pointercancel', drop);
    body.addEventListener('keydown', function (ev) {
      var g = ev.target.closest ? ev.target.closest('.wl-grip') : null; if (!g || (ev.key !== 'ArrowUp' && ev.key !== 'ArrowDown')) return;
      ev.preventDefault(); if (move(g.closest('.wl-r'), ev.key === 'ArrowUp' ? -1 : 1)) g.focus();
    });
    el.addEventListener('click', function (ev) {
      var t = ev.target, c = function (sel) { return t.closest ? t.closest(sel) : null; };
      if (c('.wl-restore')) { var l = readList(); l.rows = null; l.starred = []; writeList(l); setEdit(false); draw().then(function () { toast('The starter list is back.'); }); return; }
      if (c('.wl-x') || c('.wl-swx')) { swAte = false; ev.preventDefault(); remove(c('.wl-r').getAttribute('data-key')); return; }
      if (swAte) { swAte = false; ev.preventDefault(); return; }
      if (swOpen) { swShut(); ev.preventDefault(); return; }               // a tap on the swept row itself shuts it      // the tap that ended a sweep, or shut a swept row
      if (c('.wl-grip')) { ev.preventDefault(); return; }
      if (c('.wl-bell')) { ev.preventDefault(); bell(c('.wl-r').getAttribute('data-key'), c('.wl-bell')); return; }
      var a = c('.wl-r'); if (!a) return;
      if (editing) { ev.preventDefault(); return; }             // in Edit a row is something to move or remove, not to open
      var tk = shown[a.getAttribute('data-key')];
      if (tk && tk.tickler) { if (!tk.url) { ev.preventDefault(); toast(tk.note); } return; }      // with a deal the row is a link to its presale report
      if (!opts.onOpen || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return;   // a new tab is still the row's own page
      if (open(a.getAttribute('data-key'))) ev.preventDefault();
    });

    // ── the one search: every kind at once. finder() wires a field and its list of results; the list's own is one,
    //    and the Grid's open tile and its "+ Add" are others (api.finder, below) ──
    function catalogue() {      // the macro series' names, fetched when the field is first used
      if (cat) return Promise.resolve(cat);
      return load('/macro/series/index.json').then(function (j) { cat = j.series || {}; return cat; }).catch(function () { cat = {}; return cat; });
    }
    function finder(find, q, res, o) {
    var hits = [], cur = -1;
    function closeRes() { res.hidden = true; res.innerHTML = ''; hits = []; cur = -1; find.setAttribute('aria-expanded', 'false'); }
    function search() {
      var words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
      if (!words.length || !feed) { closeRes(); return; }
      var m = function (text) { text = text.toLowerCase(); return words.every(function (w) { return text.indexOf(w) > -1; }); };
      var out = { benchmark: [], issuer: [], deal: [], trust: [], macro: [] };
      (feed.benchmarks || []).forEach(function (b) { if (m(b.name)) out.benchmark.push({ key: b.key, a: b.name, b: 'Sector benchmark' }); });
      (feed.items || []).forEach(function (it) {
        var sec = SECTOR[it.ac] || '';
        if (it.kind === 'issuer' && m(it.ticker + ' ' + it.name)) { var nm = String(it.issuer || it.name).replace(/\s*\([A-Z0-9-]+\)\s*$/, '');
          out.issuer.push({ key: it.key, a: it.ticker, b: nm + ' · ' + sec });
          if (it.ac !== 'card') out.issuer.push({ key: it.key + '|' + DEALS, a: it.ticker, b: 'New deals and PSRs', alert: true }); }
        else if (it.kind === 'trust' && m(it.ticker + ' ' + it.name)) out.trust.push({ key: it.key, a: it.ticker, b: it.name });
        else if (it.kind === 'deal' && m(it.ticker + ' ' + (it.series || '') + ' ' + (it.name || ''))) out.deal.push({ key: it.key, a: it.ticker + ' ' + (it.series || ''), b: it.name || '', d: it.close || it.filed || '' });
      });
      out.deal.sort(function (x, y) { return y.d < x.d ? -1 : y.d > x.d ? 1 : 0; });          // the newest deals first
      Object.keys(cat || {}).forEach(function (id) { var c = cat[id]; if (m(id + ' ' + (c.title || '') + ' ' + (c.short_label || '') + ' ' + (c.category || ''))) out.macro.push({ key: 'macro:' + id, a: c.short_label || c.title || id, b: (c.title || '') + ' · ' + (c.category || '') }); });
      var MAXN = { benchmark: 3, issuer: 5, deal: 5, trust: 4, macro: 5 }, html = ''; hits = [];
      var esc2 = function (t) { var h = esc(t); words.forEach(function (w) { h = h.replace(new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'), '<mark>$1</mark>'); }); return h; };
      GROUPS.forEach(function (g) {
        var list = out[g[0]]; if (!list.length) return;
        html += '<div class="wl-rh">' + g[1] + (list.length > MAXN[g[0]] ? '<span>' + MAXN[g[0]] + ' of ' + list.length + '</span>' : '') + '</div>';
        list.slice(0, MAXN[g[0]]).forEach(function (h) {
          var have = order.indexOf(h.key) > -1; hits.push(h);
          html += '<div class="wl-it" role="option" data-i="' + (hits.length - 1) + '" data-key="' + esc(h.key) + '"><b>' + esc2(h.a) + '</b><i>' + esc2(h.b) + '</i>' + (have ? '<span class="wl-have">✓ On your list</span>' : '<span class="wl-add">' + (h.alert ? '+ Alert me' : '+ Add') + '</span>') + '</div>';
        });
      });
      res.innerHTML = html || '<div class="wl-none">Nothing on the site matches <b>' + esc(q.value.trim()) + '</b>. Try a ticker, an issuer or a series name.</div>';
      res.hidden = false; find.setAttribute('aria-expanded', 'true'); cur = -1; point(hits.length ? 0 : -1);
      if (o.place) o.place(find, res);
    }
    function point(i) { cur = i; Array.prototype.forEach.call(res.querySelectorAll('.wl-it'), function (n) { n.classList.toggle('cur', +n.getAttribute('data-i') === cur); n.setAttribute('aria-selected', String(+n.getAttribute('data-i') === cur)); if (+n.getAttribute('data-i') === cur) { try { n.scrollIntoView({ block: 'nearest' }); } catch (e) {} } }); }
    function choose(i) { var h = hits[i]; if (!h) return; var key = h.key; q.value = ''; closeRes(); if (order.indexOf(key) > -1) { (o.say || toast)(h.a + ' is already on your list.'); if (opts.select) open(key); return; } add(key, o); }
    q.addEventListener('focus', function () { catalogue().then(function () { if (q.value.trim()) search(); }); });
    q.addEventListener('input', function () { catalogue().then(search); });
    q.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowDown') { ev.preventDefault(); if (hits.length) point((cur + 1) % hits.length); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); if (hits.length) point((cur - 1 + hits.length) % hits.length); }
      else if (ev.key === 'Enter') { ev.preventDefault(); if (cur > -1) choose(cur); }
      else if (ev.key === 'Escape') { if (!res.hidden || q.value) { ev.preventDefault(); ev.stopPropagation(); q.value = ''; closeRes(); } }
    });
    res.addEventListener('mousedown', function (ev) { ev.preventDefault(); });          // the field keeps the focus
    res.addEventListener('click', function (ev) { var n = ev.target.closest ? ev.target.closest('.wl-it') : null; if (n) choose(+n.getAttribute('data-i')); });
    document.addEventListener('click', function (ev) { if (!find.contains(ev.target)) closeRes(); });

    }
    finder(find, q, res, {});
    // A phone's pane (2026-12-18): the field is out of sight until the heading's plus is pressed, then it takes the
    // heading's place with the keyboard up and the list shaded behind it. It stays open after an add, so several
    // can be added in a row; Done, the shade or Escape on an empty field closes it. An empty list keeps the field
    // in view (watchlist.css), and so does a desktop, where the plus is not drawn.
    var plus = el.querySelector('#wl-plus'), shade = el.querySelector('#wl-shade'), done = el.querySelector('#wl-done');
    function adding(on) {
      el.classList.toggle('wl-adding', on); shade.hidden = done.hidden = !on; plus.setAttribute('aria-expanded', String(on));
      if (on) { try { q.focus({ preventScroll: true }); } catch (e) { q.focus(); } }
      else { q.value = ''; q.dispatchEvent(new Event('input')); q.blur(); }
    }
    plus.addEventListener('click', function () { adding(!el.classList.contains('wl-adding')); });
    done.addEventListener('click', function () { adding(false); plus.focus(); });
    shade.addEventListener('click', function () { adding(false); });
    q.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !q.value && el.classList.contains('wl-adding')) { ev.preventDefault(); adding(false); plus.focus(); } });

    var api = {}; el._wl = api;
    // ── a chart page's star (2026-12-04; web/js/kit/core.js). The chart's subjects (the sector, each issuer, the
    //    deal, each trust), whether each is on the list, and putting one on or taking it off, with the chart as
    //    the row's view. The list is the same one, kept the same way, whether or not it is drawn on the page. ──
    function subjectsOf(kind, q) {
      var p; try { p = new URLSearchParams(q || ''); } catch (e) { return []; }
      var sel = (p.get('sel') || '').split(',').filter(Boolean), keys = [];
      if (kind === 'perf') {
        var all = p.get('ac') === 'lease' ? 'ALL-LEASE' : 'ALL', deal = p.get('deal');
        var lead = sel.filter(function (t) { return t !== 'ALL' && t !== 'ALL-LEASE'; })[0];
        if (!sel.length) sel = [all];
        sel.forEach(function (t) {
          if (t === lead && deal) { var d = (feed.items || []).filter(function (it) { return it.kind === 'deal' && it.ticker === lead && it.series === deal; })[0]; if (d) { keys.push(d.key); return; } }
          keys.push('shelf:' + t);
        });
      } else if (kind === 'card') { if (!sel.length) sel = ['ALL']; sel.forEach(function (t) { keys.push('trust:' + t); }); }
      else if (kind === 'macro') { var first = (p.get('series') || '').split(',').filter(Boolean)[0]; if (first) keys.push('macro:' + first); }      // the Macro page: the series it leads with
      // on the list means on the reader's own list: a starter list is not theirs, and its rows' stars are hollow
      var now = keysNow(), on = now.own ? now.keys : now.keys.filter(function (k) { return wkeys().indexOf(S(k)) > -1; }), lead1 = subjectOf(kind, q);
      return keys.filter(function (k, i) { return (by[k] || k.indexOf('macro:') === 0) && keys.indexOf(k) === i; })
                 .map(function (k) { var id = by[k] ? idFor(by[k], q) : k; return { key: id, name: nameOf(id), on: on.indexOf(id) > -1, lead: k === lead1 }; });
    }
    function putChart(key, q) {
      var sk = S(key); if (!by[sk] && sk.indexOf('macro:') !== 0) return false;
      order = keysNow().keys; var l = own();
      if (l.rows.indexOf(key) < 0) placeRow(l.rows, key);
      if (isStar(key) && W() && W().available) { try { if (!W().has(sk)) W().add(starItem(by[sk])); } catch (e) {} }
      var isNew = !(acctRows() || []).some(function (r) { return r.id === key; });
      if (M(key) === DEALS) stamp(l, key); else l.views[key] = q;
      l.starred = wkeys(); writeList(l);
      var rung = isNew ? firstBell(key) : null; draw();
      return { bell: rung };
    }
    api.ready = go(); api.subjects = subjectsOf; api.put = putChart;
    // the Grid's tiles put in a new order (workspace.js): the same rows in the same store, so the list follows.
    // keys is every chart row in its new order; a row that is no chart (a ticker of new deals) keeps its place.
    api.reorder = function (keys) {
      var l = own(), n = 0, next = order.map(function (k) { return keys.indexOf(k) > -1 ? keys[n++] : k; });
      if (n !== keys.length) return false;
      l.rows = next.concat(l.rows.filter(function (k) { return next.indexOf(k) < 0; })); writeList(l); draw(); return true;
    };
    // the Grid's own ways to add and remove (workspace.js): the same search in a field of its making, a row taken
    // off with an Undo, and a few things worth trying that are not on the list yet. o.say(text, undo) is where the
    // Grid says what was done (the list's own foot is not on the screen there); o.place lays the results out.
    api.finder = function (host, o) {
      o = o || {};
      host.innerHTML = '<div class="wl-find" role="combobox" aria-expanded="false" aria-haspopup="listbox">' + MAG +
        '<input type="search" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder="Issuer, deal, trust or series" aria-label="Add an issuer, deal, trust or series">' +
        '<div class="wl-res" role="listbox" hidden></div></div>';
      var f = host.firstChild; finder(f, f.querySelector('input'), f.querySelector('.wl-res'), o); return f.querySelector('input');
    };
    api.add = function (key, o) { add(key, o); };
    // a row the page opened itself ("Show it on the chart"): the list's own choice, so a redraw does not take the chart back
    api.pick = function (key) { if (!opts.select || !key) return; picked = key; try { localStorage.setItem(ROW, key); } catch (e) {} mark(); };
    api.drop = function (key, say) { order = keysNow().keys; own(); remove(key, false, say); };
    var TRY = [['shelf:FCAOT', 'Ford'], ['trust:SYNIT', 'Synchrony'], ['macro:UMCSENT', 'Consumer sentiment'], ['shelf:AART', 'Ally'], ['shelf:GMCAR', 'GM Financial'], ['shelf:HAROT', 'Honda']];
    api.suggest = function (n) { return TRY.filter(function (t) { return order.indexOf(t[0]) < 0 && (t[0].indexOf('macro:') === 0 || by[t[0]]); }).slice(0, n || 3).map(function (t) { return { key: t[0], label: t[1] }; }); };
    api.take = function (key) { order = keysNow().keys; own(); remove(key, true); };
    api.ready.catch(function () { body.innerHTML = '<p class="wl-first wl-err">The watchlist could not be loaded. Reload the page to try again.</p>'; });
    // a star pressed anywhere (this page, a pane, another tab) redraws the list
    document.addEventListener('ccm-watch-change', function () { if (feed) { pull(); draw(); } });
    window.addEventListener('storage', function (e) { if (feed && e.key && (e.key.indexOf('ccm.watch') === 0)) draw(); });
    if (!window.CCMWatch) window.addEventListener('load', function () { if (window.CCMWatch && feed) draw(); });
    document.addEventListener('ccm-watch-session', function () { if (feed) { pull(); draw(); } });
    // what the Overview's Grid needs of a row's bell (workspace.js)
    return Object.assign(api, { levels: leveled, bell: bell, bellOn: bellOn, canBell: canAlert, rule: function (key) { var w = W(); try { if (leveled()) return w.level(key); key = S(key); return w && w.account && w.has(key) && w.emailOn(key) ? w.rule(key) : null; } catch (e) { return null; } },
             setRule: function (key, rule) { var w = W(); if (leveled()) { var ok = w.setLevel(key, rule); repaint(); return ok; } key = S(key); if (!w || !w.has(key)) return false; w.setRule(key, rule); repaint(); return true; }, item: function (key) { return by[S(key)] || null; }, metrics: function () { return (feed && feed.metrics) || {}; } });
  }
  // a page with no list on it (a chart's page) asks through a list that is never shown
  var apart = null;
  function forChart() { if (!apart) { var m = mount(document.createElement('div'), { apart: true }); apart = m.ready.then(function () { return m; }); } return apart; }
  window.CCMWatchlist = { mount: mount, forChart: forChart };
  // the pane's page: inside the Overview a touched row is the Overview's to open; on its own, a row is a link
  var auto = document.getElementById('wl-page');
  if (auto) mount(auto, window.parent !== window ? { onOpen: function (row) { try { window.parent.postMessage({ type: 'ccm-wl-open', row: row }, location.origin); } catch (e) {} } } : {});
})();
