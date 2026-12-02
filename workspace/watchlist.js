/* Consumer Credit Matters — the watchlist (docs/watchlist-design.md, stage 1).
 * One row for each thing the reader follows: the latest figure, the change since the prior
 * report, a 13-period trend and a status. Read-only at this stage: the rows are the sector
 * benchmarks, what is in the reader's portfolio (the star's store, watch.js) or a starter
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
  function spark(vals) {
    vals = (vals || []).filter(function (v) { return v != null && isFinite(v); }).slice(-13);
    if (vals.length < 3) return '<span class="wl-sp"></span>';
    var w = 72, h = 24, lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), r = (hi - lo) || 1;
    var pts = vals.map(function (v, i) { return (i * (w - 6) / (vals.length - 1) + 1).toFixed(1) + ',' + (h - 3 - (v - lo) / r * (h - 6)).toFixed(1); });
    var last = pts[pts.length - 1].split(',');
    return '<svg class="wl-sp" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" aria-hidden="true"><polyline points="' + pts.join(' ') + '"/><circle cx="' + last[0] + '" cy="' + last[1] + '" r="2.3"/></svg>';
  }
  var load = function (url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); };

  // one row's parts from a feed item
  function fromItem(it, metrics, rule) {
    var kind = it.kind, m = it.m || {}, order = LEAD[kind] || [], key = null;
    if (rule && rule.metric && m[rule.metric]) key = rule.metric;        // a deal with a rule leads with the figure the rule is on
    for (var i = 0; !key && i < order.length; i++) if (m[order[i]]) key = order[i];
    if (!key) key = Object.keys(m)[0] || null;
    var x = key ? m[key] : null, def = (key && metrics[key]) || {}, f = def.fmt || 'pct';
    var tick = kind === 'deal' ? (it.ticker || '') + (it.series ? ' ' + it.series : '') : kind === 'benchmark' ? it.name : (it.ticker || '');
    var name = kind === 'benchmark' ? '' : kind === 'deal' ? (it.name || '') : String(it.issuer || it.name || '').replace(/\s*\([A-Z0-9-]+\)\s*$/, '');
    var st = null;
    if (rule && x && rule.value != null && x.v != null) {
      var beyond = rule.op === 'below' || rule.op === '<' || rule.op === 'lt' ? x.v < rule.value : x.v > rule.value;
      if (beyond) st = { k: 'line', t: (rule.op === 'below' || rule.op === '<' || rule.op === 'lt' ? 'Below' : 'Above') + ' your line' };
    }
    if (!st && it.st) st = it.st.k === 'deal' ? { k: 'deal', t: 'New deal' } : { k: 'rep', t: 'New report' };
    if (!st && kind === 'deal' && it.state === 'pending') st = { k: 'deal', t: 'Announced' };
    // the row's chart: a pane's page and settings, as the Overview's address writes them
    var ac = it.ac || 'loan', T = it.ticker, all = ac === 'lease' ? 'ALL-LEASE' : 'ALL', pane, what;
    if (kind === 'benchmark') { pane = ac === 'card' ? { kind: 'card', q: 'sel=ALL' } : { kind: 'perf', q: 'ac=' + ac + '&sel=' + all + '&m=dq_60plus_pct&view=calendar' }; what = 'Sector'; }
    else if (kind === 'issuer') { pane = { kind: 'perf', q: 'ac=' + ac + '&sel=' + all + ',' + T + '&m=dq_60plus_pct&view=calendar' }; what = 'Issuer'; }
    else if (kind === 'deal') { pane = { kind: 'perf', q: 'ac=' + ac + '&sel=' + T + '&m=cnl_ratio&view=vintage' }; what = 'Deal'; }
    else { pane = { kind: 'card', q: 'sel=ALL,' + T + '&m=charge_off_rate' }; what = 'Card trust'; }
    var sector = { loan: 'Auto loan', lease: 'Auto lease', card: 'Credit card' }[ac] || '';
    return { key: it.key, kind: kind, ticker: T, pane: pane, kindLabel: what + (sector ? ' \u00b7 ' + sector : ''),
             title: kind === 'deal' ? tick : kind === 'benchmark' ? it.name : (name ? name + ' (' + T + ')' : T),
             tick: tick, name: name, url: it.url, lab: def.label || '', val: x ? fmt(x.v, f) : '—',
             chg: x ? change(x.v, x.p, f) : '', sp: x ? x.s : null, asof: x ? per(x.d) : '', st: st };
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
  function rowHtml(r) {
    return '<a class="wl-r" role="row" href="' + esc(r.url || '#') + '" target="_top" data-key="' + esc(r.key) + '">' +
      '<span class="wl-nm"><b>' + esc(r.tick) + '</b>' + (r.name ? '<i>' + esc(r.name) + '</i>' : '') + '</span>' +
      '<strong class="wl-v">' + esc(r.val) + '</strong>' +
      '<span class="wl-meta"><span>' + esc([r.lab, r.asof].filter(Boolean).join(' · ')) + '</span>' + (r.st ? '<em class="wl-st wl-st-' + r.st.k + '">' + esc(r.st.t) + '</em>' : '') + '</span>' +
      '<span class="wl-tr">' + spark(r.sp) + '<span class="wl-c">' + esc(r.chg) + '</span></span></a>';
  }

  var ROW = 'ccm.overview.row';      // the row a desktop last had open
  function mount(el, opts) {
    opts = opts || {};
    if (!el || el._wl) return; el._wl = true;
    var shown = {}, picked = null;
    try { picked = localStorage.getItem(ROW); } catch (e) {}
    function mark() { Array.prototype.forEach.call(el.querySelectorAll('.wl-r'), function (a) { var on = !!opts.select && a.getAttribute('data-key') === picked; a.classList.toggle('sel', on); if (opts.select) a.setAttribute('aria-current', on ? 'true' : 'false'); }); }
    function open(key, auto) {
      var r = shown[key]; if (!r || !opts.onOpen) return false;
      picked = key; if (opts.select && !auto) { try { localStorage.setItem(ROW, key); } catch (e) {} }
      mark();
      // only what the Overview needs, and nothing a message cannot carry
      opts.onOpen({ key: r.key, kind: r.kind, ticker: r.ticker, title: r.title, kindLabel: r.kindLabel, url: r.url, pane: r.pane }, { auto: !!auto });
      return true;
    }
    el.addEventListener('click', function (ev) {
      var a = ev.target.closest ? ev.target.closest('.wl-r') : null;
      if (!a || !opts.onOpen || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return;   // a new tab is still the row's own page
      if (open(a.getAttribute('data-key'))) ev.preventDefault();
    });
    el.classList.add('wl');
    el.innerHTML = '<div class="wl-h"><h2>Watchlist</h2><span class="wl-n" id="wl-n"></span><span class="wl-sp1"></span><a class="wl-manage" href="/abs/my-portfolio/" target="_top">Manage ›</a></div>' +
      '<div class="wl-body" role="table" aria-label="Watchlist"><div class="wl-wait">Loading the watchlist…</div></div>';
    var body = el.querySelector('.wl-body');
    function draw(feed, series) {
      var W = window.CCMWatch;       // the star's store; its script may load after this one, so it is looked up at each draw
      var by = {}; (feed.items || []).forEach(function (it) { by[it.key] = it; });
      var mine = [], starter = false;
      try { if (W && W.list) mine = W.list().map(function (w) { return w.key; }).filter(function (k) { return by[k]; }); } catch (e) {}
      if (!mine.length) { mine = STARTER.filter(function (k) { return by[k]; }); starter = true; }
      var rows = (feed.benchmarks || []).map(function (b) { return fromItem(b, feed.metrics || {}, null); });
      mine.forEach(function (k) { var rule = null; try { rule = W && W.rule ? W.rule(k) : null; } catch (e) {} rows.push(fromItem(by[k], feed.metrics || {}, rule)); });
      series.forEach(function (s) { if (s) rows.push(s); });
      var html = '';
      if (starter) html += '<p class="wl-first">A starter list. Follow an issuer or watch a deal and it appears here in its place.</p>';
      GROUPS.forEach(function (g) {
        var rs = rows.filter(function (r) { return r.kind === g[0]; }); if (!rs.length) return;
        html += '<div class="wl-g" role="rowgroup"><div class="wl-gh"><span>' + g[1] + '</span><span class="wl-gn">' + rs.length + '</span></div>' + rs.map(rowHtml).join('') + '</div>';
      });
      body.innerHTML = html;
      shown = {}; rows.forEach(function (r) { shown[r.key] = r; });
      // a desktop always has a row open: the one it had last, else the first
      if (opts.select && rows.length) { if (!shown[picked]) picked = rows[0].key; open(picked, true); }
      el.querySelector('#wl-n').textContent = rows.length + (rows.length === 1 ? ' row' : ' rows');
      el.classList.toggle('wl-starter', starter);
    }
    var feedP = load(FEED), serP = Promise.all(MACRO.map(function (id) { return load('/macro/series/' + id + '.json').then(function (j) { return fromSeries(id, j); }).catch(function () { return null; }); }));
    var go = function () { return Promise.all([feedP, serP]).then(function (r) { draw(r[0], r[1]); }); };
    go().catch(function () { body.innerHTML = '<p class="wl-first wl-err">The watchlist could not be loaded. <a href="/abs/my-portfolio/" target="_top">Open My Portfolio ›</a></p>'; });
    // a star pressed anywhere (this page, a pane, another tab) redraws the list
    document.addEventListener('ccm-watch-change', function () { go().catch(function () {}); });
    window.addEventListener('storage', function (e) { if (e.key && e.key.indexOf('ccm.watch') === 0) go().catch(function () {}); });
    if (!window.CCMWatch) window.addEventListener('load', function () { if (window.CCMWatch) go().catch(function () {}); });
  }
  window.CCMWatchlist = { mount: mount };
  // the pane's page: inside the Overview a touched row is the Overview's to open; on its own, a row is a link
  var auto = document.getElementById('wl-page');
  if (auto) mount(auto, window.parent !== window ? { onOpen: function (row) { try { window.parent.postMessage({ type: 'ccm-wl-open', row: row }, location.origin); } catch (e) {} } } : {});
})();
