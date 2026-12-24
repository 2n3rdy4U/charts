/* Consumer Credit Matters — the workspace (charts roadmap, phase 3, step 1).
 * One to four tiles. A tile is an existing chart page in its embed mode
 * (?embed=1: the site frame is hidden, the page fills the tile), so every
 * control the page has works in the tile, in a panel that slides out beside it. The address is the workspace:
 *   ?n=3&t1=perf;ac=loan;sel=ALL,SDART;m=dq_60plus_pct&t2=card;sel=CHAIT
 * n is how many tiles are shown; tN is a tile's page and that page's own
 * settings, ';' between them. A tile tells this page when its settings change
 * (the kit's syncAddress posts 'ccm-tile-state'), and the address follows.
 * This format is kept when a tile's inside becomes a chart drawn directly.
 * Plain script, no build step. */
(function () {
  // The home page is the Overview at every size (a phone's too, since 2026-11-30; it was a menu
  // of tiles there and loaded no chart). HOME keeps the address "/" (writeAddress, below).
  var HOME = !!document.getElementById('welcome');
  var narrowQ = '(max-width: 900px), (orientation: landscape) and (max-height: 500px)';
  boot();
  function boot() {
  var KINDS = {
    perf: { path: '/abs/performance/index.html' },
    card: { path: '/abs/credit-card/index.html' },
    macro: { path: '/macro/tile.html' },      // the pane's page: the catalogue inline, each series fetched as drawn (2026-11-29)
    deals: { path: '/workspace/deals.html' },     // a list, not a chart: the newest deals and their presale reports
    watch: { path: '/workspace/watchlist.html' }  // the watchlist as a pane (a phone's first; docs/watchlist-design.md, stage 1)
  };
  // What the tile's menu offers; each starts from a view worth opening.
  var TYPES = [
    { id: 'loan',  label: 'Auto Loan',   kind: 'perf', q: 'ac=loan&sel=ALL,SDART,TAOT,CAOT&m=dq_60plus_pct&view=calendar' },
    { id: 'lease', label: 'Auto Lease',  kind: 'perf', q: 'ac=lease&sel=ALL-LEASE,NALT,GMALT&m=dq_60plus_pct&view=calendar' },
    { id: 'card',  label: 'Credit Card', kind: 'card', q: 'sel=ALL,CHAIT,COMET,SYNIT' },
    { id: 'macro', label: 'Macro',       kind: 'macro', q: 'cat=Labor+Market&series=UNRATE' },
    { id: 'deals', label: 'Deals',       kind: 'deals', q: '' },
    { id: 'watch', label: 'Watchlist',   kind: 'watch', q: '' }
  ];
  var T = function (kind, q) { return { kind: kind, q: q }; };
  // What the Overview opens on: one of each kind of thing the site has. A small window shows the first two.
  var DEFAULT = [
    T('perf', 'ac=loan&sel=ALL,SDART,TAOT,CAOT&m=dq_60plus_pct&view=calendar'),
    T('card', 'sel=ALL,CHAIT,COMET,SYNIT'),
    T('macro', 'cat=Labor+Market&series=UNRATE'),
    T('deals', '')
  ];
  var MAX = 4;
  // The Grid of rows (2026-12-16): four, six or eight of the watchlist's rows to a screen, the reader's choice
  // (ccm.overview.per), and a tile dragged to a new place is the list's order. SLOTS is how many tiles the page
  // makes (eight for the reader's own rows; a shared link's panes are still MAX at most, set below once the
  // address is read). A column is never narrower than COL: a window too narrow for the choice shows the most
  // that fit, and the choice comes back when it widens.
  var SLOTS = MAX, PERS = [4, 6, 8], PERKEY = 'ccm.overview.per', COL = 260;
  var $ = function (id) { return document.getElementById(id); };
  var grid = $('ws-grid'), tabs = $('ws-tabs');
  var narrow = function () { return window.matchMedia(narrowQ).matches; };

  // ── the address ──
  function clean(q) {            // a page's settings without the embed flag, as "k=v;k=v"
    return String(q || '').replace(/^\?/, '').split('&').filter(function (p) { return p && !/^embed=/.test(p); }).join(';');
  }
  function parse(search) {
    var out = { n: 0, tiles: [] };
    String(search || '').replace(/^\?/, '').split('&').forEach(function (part) {
      var i = part.indexOf('='); if (i < 0) return;
      var k = part.slice(0, i), v = part.slice(i + 1);
      try { v = decodeURIComponent(v); } catch (e) { return; }
      if (k === 'n') { var n = parseInt(v, 10); if (n >= 1 && n <= MAX) out.n = n; return; }
      var m = /^t([1-4])$/.exec(k); if (!m) return;
      var bits = v.split(';'), kind = bits.shift();
      if (KINDS[kind]) out.tiles[+m[1] - 1] = T(kind, bits.join('&'));
    });
    return out;
  }
  function address() {
    var parts = ['n=' + state.n];
    state.tiles.forEach(function (t, i) { if (t && i < MAX) parts.push('t' + (i + 1) + '=' + t.kind + (t.q ? ';' + clean(t.q) : '')); });
    return '/workspace/?' + parts.join('&');     // the Overview's own address, wherever it is shown
  }
  // The browser remembers the reader's last arrangement (2026-11-28) and a bare address opens on
  // it. An address that names its charts (a shared link) shows the sender's and is not
  // remembered: the reader's own arrangement is still there at the bare address.
  var MEM = 'ccm.overview.v1';
  // a short line at the foot of the screen, for what "Add to Overview" did
  function note(text, undo) {
    var t = document.getElementById('ws-note');
    if (!t) { t = document.createElement('div'); t.id = 'ws-note'; t.className = 'ws-note'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); document.body.appendChild(t); }
    t.textContent = text; t.classList.toggle('ws-note-undo', !!undo);
    if (undo) { var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Undo'; b.addEventListener('click', function () { t.classList.remove('show'); undo(); }); t.appendChild(b); }
    t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('show'); }, undo ? 6000 : 3600);
  }
  function recall() { try { return parse(localStorage.getItem(MEM) || ''); } catch (e) { return { n: 0, tiles: [] }; } }
  function writeAddress(tidy) {
    if (ROWS) return;          // the rows are kept by the list (watchlist.js); the address stays bare
    var a = address();
    if (!HOME) { try { history.replaceState(null, '', a); } catch (e) {} }     // the home page's address stays "/"
    if (!tidy && BARE) { try { localStorage.setItem(MEM, a.split('?')[1]); if (acted) localStorage.setItem(MINE, '1'); } catch (e) {} mine(); }
  }
  // "Your layout · Reset" in the bar once the reader has changed the Overview (2026-12-01). A change counts when the
  // reader has pressed or typed something this visit (a pane restating its own settings as it loads is not one), or
  // when the remembered arrangement has other panes or another count than the page starts with.
  var MINE = 'ccm.overview.mine', acted = false;
  var act = function () { acted = true; hintOff(); };
  function kinds(ts) { return ts.map(function (t) { return t ? typeOf(t) : ''; }).join(','); }
  function mine() {
    var el = $('ws-mine'); if (!el) return;
    if (ROWS) { el.hidden = true; return; }      // an arrangement of panes is no longer something a reader keeps
    var on = false;
    try { var m = recall(); on = (BARE || OWN) && (localStorage.getItem(MINE) === '1' || (m.tiles.length > 0 && kinds(m.tiles) !== kinds(DEFAULT)) || (m.n > 0 && m.n !== (!narrow() && window.innerWidth < 1100 ? 2 : 4))); } catch (e) {}
    el.hidden = !on;
  }
  // One line, on a first visit only, that says a pane can be changed; it goes at the first press, after a while, or at "Got it".
  var HINT = 'ccm.overview.hint', hintEl = null;
  function hintOff() { if (!hintEl) return; var h = hintEl; hintEl = null; h.classList.remove('show'); setTimeout(function () { h.remove(); }, 400); }
  function hint() {
    if (ROWS) return;
    try { if (!BARE || localStorage.getItem(HINT) || localStorage.getItem(MEM)) return; localStorage.setItem(HINT, '1'); } catch (e) { return; }
    hintEl = document.createElement('div'); hintEl.className = 'ws-hint'; hintEl.id = 'ws-hint'; hintEl.setAttribute('role', 'status');
    hintEl.innerHTML = '<span>Each pane is yours to change: choose its market, measure and issuers.</span><button type="button">Got it</button>';
    document.body.appendChild(hintEl);
    var h = hintEl; setTimeout(function () { h.classList.add('show'); }, 60); setTimeout(function () { if (hintEl === h) hintOff(); }, 14000);
  }

  // ── state: what the address says, else the four-chart set (two abreast on a small window; a phone
  //    shows one at a time, so its switcher carries all four) ──
  var given = parse(location.search), BARE = !given.n && !given.tiles.length;
  // an address that names the reader's own remembered arrangement (a reload of it) is still theirs
  var OWN = false; try { OWN = !BARE && location.search.replace(/^\?/, '') === (localStorage.getItem(MEM) || ''); } catch (e) {}
  // One collection (2026-12-02, docs/watchlist-design.md): the reader's Overview is the watchlist, and Grid is its rows
  // drawn as charts, four to a screen. ROWS is that mode: a bare address (or the reader's own old one). An address
  // that names its charts, a shared link, still shows the sender's panes as it always did, and changes nothing of the reader's.
  var ROWS = BARE || OWN;
  // The watchlist (docs/watchlist-design.md, stage 1). The Overview has two views: List, the watchlist
  // with the panes beside it in one column, and Grid, the panes alone as before. List is what a reader
  // meets; the choice is kept (ccm.overview.view), and ?view=grid|list in an address sets it. A phone has
  // one pane at a time, so there the list is a pane: the first of the four it opens on (the Deals list
  // gives way; it is still in every pane's menu). In Grid a phone opens on the four charts as before.
  // A shared link (an address that names its charts) opens in Grid whatever is kept.
  var VIEW = 'ccm.overview.view';
  var view = (function () {
    var m = /(?:^|[?&])view=(list|grid)(?:&|$)/.exec(location.search), v = m && m[1];
    try { if (v) localStorage.setItem(VIEW, v); else v = localStorage.getItem(VIEW); } catch (e) {}
    if (m) {       // the choice is kept; the address goes back to what it was without it (the home page's stays "/")
      try { var q = location.search.replace(/^\?/, '').split('&').filter(function (x) { return x && !/^view=/.test(x); }).join('&');
            history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash); } catch (e) {}
    }
    // an address that names its charts and is not the reader's own (a shared link) shows the sender's charts: Grid, for this visit
    if (!m && !BARE && !OWN) return 'grid';
    return v === 'grid' ? 'grid' : 'list';
  })();
  if (ROWS) given = { n: 0, tiles: [] };      // the rows say what is shown (fillGrid); a phone shows the list itself
  var state = { n: ROWS ? (narrow() ? 1 : 4) : (given.n || (!narrow() && window.innerWidth < 1100 ? 2 : 4)), tiles: [], cur: 0, max: -1 };
  for (var i = 0; i < MAX; i++) state.tiles[i] = given.tiles[i] || DEFAULT[i];
  if (ROWS && narrow()) state.tiles[0] = T('watch', '');

  var typeOf = function (t) { return t.kind === 'macro' ? 'macro' : t.kind === 'deals' ? 'deals' : t.kind === 'watch' ? 'watch' : t.kind === 'card' ? 'card' : (/(^|&)ac=lease(&|$)/.test(t.q) ? 'lease' : 'loan'); };
  var labelOf = function (t) { return TYPES.filter(function (x) { return x.id === typeOf(t); })[0].label; };
  var srcOf = function (t) { return KINDS[t.kind].path + '?' + (t.q ? t.q + '&' : '') + 'embed=1'; };

  // ── tiles ──
  // A watchlist row opens its chart in a tile of its own (docs/watchlist-design.md, stage 2): the fifth
  // tile, never one of the reader's four and never in the address. On a desktop in List view it is the
  // only tile shown, beside the list, and the four panes are not loaded at all. On a phone it takes the
  // screen when a row is touched, with the way back where the switcher was.
  SLOTS = ROWS ? 8 : MAX;
  var DET = SLOTS, detail = null;
  var wl = $('wl'), seg = $('ws-view');
  var listMode = function () { return ROWS && view === 'list' && !narrow() && !!wl && !!window.CCMWatchlist; };
  // Grid in ROWS mode: the watchlist's rows, a page of four at a time (fillGrid)
  var gridRows = [], gp = 0, tileRow = [], tileActed = [];
  var detMode = function () { return !narrow() && listMode(); };      // a phone has no chart beside its list: a row opens the chart's Markets page (openRow)
  var els = [];
  function build() {
    grid.innerHTML = ''; els = [];
    for (var i = 0; i < SLOTS; i++) mkTile(i);
  }
  // one tile; the fifth (DET), which a watchlist row opens in, is made when a row first opens
  function mkTile(i) {
    (function (i) {
      var rec = {}, isDet = i === DET, at = function () { return els.indexOf(rec); };      // a tile keeps its row when the rows are reordered, so its place is looked up, not remembered (seat(), below)
      var tile = document.createElement('section'); tile.className = 'ws-tile' + (i === DET ? ' ws-det' : ''); tile.setAttribute('aria-label', 'Chart ' + (i + 1));
      var head = document.createElement('div'); head.className = 'ws-tile-head';
      var sel = document.createElement('select'); sel.className = 'ws-sel'; sel.setAttribute('aria-label', 'Chart ' + (i + 1) + ' shows');
      TYPES.forEach(function (x) { var o = document.createElement('option'); o.value = x.id; o.textContent = x.label; sel.appendChild(o); });
      sel.addEventListener('change', function () {
        // a phone's menu ends with "Remove this pane" (menu(), below): the pane goes, the menu is put back
        var i = at(); if (sel.value === REMOVE) { sel.value = typeOf(state.tiles[i]); closeTile(i); return; }
        var x = TYPES.filter(function (y) { return y.id === sel.value; })[0];
        closePanel(); state.tiles[i] = T(x.kind, x.q); load(i); writeAddress(); drawTabs();
      });
      // Two dots at the top left, as on a Mac window: red closes this chart, green shows it alone
      // (and brings the others back). Each shows its sign when the pointer is over the pair.
      var X = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3.6 3.6l4.8 4.8M8.4 3.6l-4.8 4.8" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" fill="none"/></svg>';
      var OUT = '<svg viewBox="0 0 12 12" aria-hidden="true"><path class="o" d="M3 3h4.2L3 7.2zM9 9H4.8L9 4.8z" fill="currentColor"/><path class="i" d="M5.6 5.6H2.2l3.4-3.4zM6.4 6.4h3.4L6.4 9.8z" fill="currentColor"/></svg>';
      var dot = function (cls, label, glyph, fn) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'ws-dot ' + cls; b.title = label; b.setAttribute('aria-label', label);
        b.innerHTML = '<span>' + glyph + '</span>'; b.addEventListener('click', fn); return b;
      };
      var shut = dot('ws-shut', 'Close this chart', X, function () { closeTile(at()); });
      var grow = dot('ws-grow', 'Show this chart alone', OUT, function () { var i = at(); closePanel(); state.max = state.max === i ? -1 : i; show(); });
      // a row's tile has no red dot to pair with (a row is removed in the list, with Edit): its green one is drawn as a plain enlarge sign (workspace.css, .ws-rows)
      grow.insertAdjacentHTML('beforeend', '<svg class="ws-exp" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/></svg>');
      var dots = document.createElement('div'); dots.className = 'ws-dots'; dots.appendChild(shut); dots.appendChild(grow);
      // The tile's own top row (2026-11-28): the dots at its left, the menu beside them (2026-12-01:
      // the pane's right corner is the page's picker button, as on a phone; it was the menu's), the page
      // under it. They used to lie over the page's title, which was indented to clear them; now
      // every tile's title starts at the tile's left edge and the tiles' plots line up. With no
      // dots to show (one chart, or a phone) there is no row: the menu lies over the title's
      // right end, as before (workspace.css, the narrow rules). 2026-12-01: one chart on a desktop keeps the row, for the menu.
      var top = document.createElement('div'); top.className = 'ws-tile-top';
      // The measure (2026-12-01, the owner's request: a pane's top row reads "Auto Loan, Delinquencies"
      // and its corner says whose). The menu is the page's own tabs, read from the pane (measure(),
      // below); choosing here presses the tab there. A pane with no tabs (Macro, Deals) has no menu.
      var meas = document.createElement('select'); meas.className = 'ws-sel ws-meas'; meas.hidden = true; meas.setAttribute('aria-label', 'Chart ' + (i + 1) + ' measure');
      meas.addEventListener('change', function () {
        if (isDet) detActed = true; else tileActed[at()] = true;      // the row's measure, chosen from the tile's own menu
        try { var b = rec.frame.contentDocument.querySelector('.mtabs button[data-k="' + meas.value + '"]'); if (b) b.click(); } catch (x) {}
        setTimeout(function () { measure(rec); }, 60);
      });
      var name = document.createElement('span'); name.className = 'ws-rowname';      // the row this tile draws (Grid of rows): where the pane menu was
      // the row's bell beside its name (stage 4): the same bell, and the same sheet, as the row's in the list
      var bell = document.createElement('button'); bell.type = 'button'; bell.className = 'ac-bell ws-bell'; bell.hidden = true;
      bell.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="b" d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15z"/><path d="M10 21h4"/></svg>';
      bell.addEventListener('click', function () { var r = tileRow[at()]; if (r && wlApi) wlApi.bell(r.key, bell); });
      // the detail's measure as a row of pills (stage 4): every choice in view, as on the chart's own page and a phone
      var pills = null;
      if (i === DET) {
        pills = document.createElement('div'); pills.className = 'ws-pills'; pills.hidden = true; pills.setAttribute('role', 'group'); pills.setAttribute('aria-label', 'Measure');
        pills.addEventListener('click', function (ev) { var b = ev.target.closest ? ev.target.closest('button') : null; if (!b || b.disabled) return; meas.value = b.dataset.k; meas.dispatchEvent(new Event('change')); });
      }
      // the handle a row's tile is moved by (Grid of rows): dragged, or the arrow keys (drag, below)
      var grip = document.createElement('button'); grip.type = 'button'; grip.className = 'ws-grip'; grip.hidden = isDet;
      grip.innerHTML = '<svg viewBox="0 0 10 14" aria-hidden="true"><circle cx="2.5" cy="2.5" r="1.3"/><circle cx="7.5" cy="2.5" r="1.3"/><circle cx="2.5" cy="7" r="1.3"/><circle cx="7.5" cy="7" r="1.3"/><circle cx="2.5" cy="11.5" r="1.3"/><circle cx="7.5" cy="11.5" r="1.3"/></svg>';
      dots.insertBefore(grip, dots.firstChild);
      head.appendChild(name); head.appendChild(bell); head.appendChild(sel); head.appendChild(meas); if (pills) head.appendChild(pills); top.appendChild(dots); top.appendChild(head); tile.appendChild(top);
      // a row's tile is taken off the watchlist here too (2026-12-16; it was the list's Edit alone): at the tile's foot, with an Undo
      var rm = document.createElement('button'); rm.type = 'button'; rm.className = 'ws-rm'; rm.hidden = isDet; rm.textContent = '\u2715 Remove';
      rm.addEventListener('click', function () { var r = tileRow[at()]; if (r && wlApi && wlApi.drop) { closePanel(); wlApi.drop(r.key, note); } });
      tile.appendChild(rm);
      grid.appendChild(tile);
      rec.rm = rm; rec.tile = tile; rec.sel = sel; rec.meas = meas; rec.pills = pills; rec.bell = bell; rec.name = name; rec.head = head; rec.grow = grow; rec.shut = shut; rec.grip = grip; rec.top = top; rec.frame = null; rec.loaded = '';
      els[i] = rec;
    })(i);
  }
  // A phone has no window dots, so its pane is removed from the pane's own menu: the last entry,
  // under a rule, while more than one pane is shown (2026-11-29; "Remove" used to sit beside the
  // switcher's dots, where it read as part of moving between panes).
  var REMOVE = '-remove';
  function menu(e) {
    var want = narrow() && state.n > 1, have = e.sel.querySelectorAll('.ws-opt-x');
    if (want === !!have.length) return;
    if (!want) { have.forEach(function (o) { o.remove(); }); return; }
    var rule = document.createElement('option'); rule.className = 'ws-opt-x'; rule.disabled = true; rule.textContent = '\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500';
    var out = document.createElement('option'); out.className = 'ws-opt-x'; out.value = REMOVE; out.textContent = 'Remove this pane';
    e.sel.appendChild(rule); e.sel.appendChild(out);
  }
  // no dots: the title takes the corner. On a phone the corner is the page's own picker button
  // (Issuers, Trusts, Series: ws-pick-top, 2026-11-30) and this page's menu is in the switcher's row.
  function measure(e) {
    var m = e.meas, tabs = [];
    try {
      // the page the pane is leaving has no say: until the next one is in, the frame still holds the last (2026-12-23)
      if (e.loaded && e.frame.contentWindow.location.pathname !== new URL(e.loaded, location.href).pathname) throw 0;
      tabs = [].slice.call(e.frame.contentDocument.querySelectorAll('.mtabs button')).filter(function (b) { return !b.hidden; });
    } catch (x) {}
    m.hidden = !tabs.length; if (e.pills) e.pills.hidden = !tabs.length || narrow(); e.tile.classList.toggle('ws-haspills', !!e.pills && !e.pills.hidden);
    if (!tabs.length) return;
    var sig = tabs.map(function (b) { return (b.dataset.metric || b.dataset.tab) + (b.disabled ? '!' : '') + (b.classList.contains('on') ? '*' : ''); }).join(',');
    if (m.dataset.sig === sig) { var on = tabs.filter(function (b) { return b.classList.contains('on'); })[0]; if (on) m.value = on.dataset.k; pillsOf(e); return; }   // a choice that did not take (Deals, with no issuer yet) reads as what is drawn
    m.dataset.sig = sig; m.innerHTML = '';
    tabs.forEach(function (b) {
      var k = b.dataset.metric || b.dataset.tab; b.dataset.k = k;
      var o = document.createElement('option'); o.value = k; o.textContent = b.dataset.short || b.textContent.trim(); o.title = b.textContent.trim();   // the short names a phone's tabs print: DQ, Repos, Recovs o.disabled = b.disabled;
      if (b.classList.contains('on')) o.selected = true;
      m.appendChild(o);
    });
    pillsOf(e);
  }
  function pillsOf(e) {
    if (!e.pills) return;
    var have = [].slice.call(e.pills.children), opts = [].slice.call(e.meas.options);
    if (have.length !== opts.length || have.some(function (b, n) { return b.dataset.k !== opts[n].value || b.disabled !== opts[n].disabled; })) {
      e.pills.innerHTML = '';
      opts.forEach(function (o) { var b = document.createElement('button'); b.type = 'button'; b.dataset.k = o.value; b.textContent = o.title || o.textContent; b.disabled = o.disabled; e.pills.appendChild(b); });
    }
    [].forEach.call(e.pills.children, function (b) { b.setAttribute('aria-pressed', String(b.dataset.k === e.meas.value)); });
  }
  function solo(e) { try { var c = e.frame.contentDocument.documentElement.classList; c.toggle('ws-solo', narrow()); c.toggle('ws-pick-top', narrow()); c.toggle('ws-pick-desk', !narrow());
    // a desktop pane with a picker: its button and gear are on the top row's own line, at the pane's right corner, so the page comes up under the row
    e.tile.classList.toggle('ws-over', !narrow() && !!e.frame.contentDocument.getElementById('tilebar')); } catch (x) {} }
  // ── Tab follows the screen. A dragged tile is placed by CSS order and stays where it was in the page
  //    (a moved frame reloads), so the browser's own Tab would walk the tiles in the order they were made.
  //    Only the step that would go to the wrong place is taken here: every other Tab is the browser's. ──
  function tabbables(doc) {
    return [].filter.call(doc.querySelectorAll('a[href],button,input,select,textarea,iframe,[tabindex]'), function (n) {
      return !n.disabled && (n.tagName === 'IFRAME' || n.tabIndex >= 0) && n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden';
    });
  }
  function tabKey(ev, frame) {
    if (ev.key !== 'Tab' || ev.ctrlKey || ev.metaKey || ev.defaultPrevented) return;
    var back = ev.shiftKey, step = back ? -1 : 1, cur = document.activeElement, inner;
    if (frame) {                       // inside a pane: only its first or last control leaves it
      try { inner = tabbables(frame.contentDocument); if (!inner.length || frame.contentDocument.activeElement !== inner[back ? 0 : inner.length - 1]) return; } catch (x) { return; }
      cur = frame;
    }
    var dom = tabbables(document), seq = [], placed = false;
    var tiles = els.filter(function (e) { return e.tile && !e.tile.hidden; }).sort(function (a, b) { return (+a.tile.style.order || 0) - (+b.tile.style.order || 0); });
    dom.forEach(function (n) {
      if (!n.closest || !n.closest('.ws-tile')) { seq.push(n); return; }
      if (placed) return; placed = true;
      tiles.forEach(function (e) { dom.forEach(function (m) { if (e.tile.contains(m)) seq.push(m); }); });
    });
    var i = seq.indexOf(cur), next = i < 0 ? null : seq[i + step];
    if (i >= 0 && !next && !back && cur !== dom[dom.length - 1]) {
      // The last tile on the screen is the end of the page, yet another tile follows it in the page. Focus is put
      // on the page's own last control and the key is left alone: the browser's step from there leaves the page.
      var end = dom[dom.length - 1];
      if (end.tagName === 'IFRAME') { try { inner = tabbables(end.contentDocument); if (inner.length) end = inner[inner.length - 1]; } catch (x) {} }
      end.focus({ preventScroll: true }); return;
    }
    if (!next || next === dom[dom.indexOf(cur) + step]) return;
    var to = next;
    if (next.tagName === 'IFRAME') { try { inner = tabbables(next.contentDocument); if (inner.length) to = inner[back ? inner.length - 1 : 0]; } catch (x) {} }
    ev.preventDefault(); to.focus();
  }
  document.addEventListener('keydown', function (ev) { tabKey(ev); });

  // The right safe-area inset (style.css, --ccm-safe-r) is known to this page only: a pane is told it, so the
  // rows at its top keep clear of a status pill at the screen's edge.
  // A phone may report the inset a moment after the page has loaded, with no resize (William's phone, 12-18:
  // the article line, which is CSS, kept clear of the pill and the pane's Edit did not). So the measure is a
  // box that stays on the page, as wide as the inset, and every pane is told again whenever its width changes.
  var safeBox = null;
  function safeAll() { els.forEach(function (e) { if (e.frame) safeTo(e.frame); }); }
  function safeRight() {
    if (!safeBox && document.body) {
      safeBox = document.createElement('div'); safeBox.id = 'ws-safe-r'; safeBox.setAttribute('aria-hidden', 'true');
      safeBox.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;height:0;width:var(--ccm-safe-r,0px)';
      document.body.appendChild(safeBox);
      if (window.ResizeObserver) { try { new ResizeObserver(safeAll).observe(safeBox); } catch (x) {} }
    }
    return safeBox ? safeBox.offsetWidth : 0;
  }
  function safeTo(frame) { try { frame.contentDocument.documentElement.style.setProperty('--ccm-safe-r', safeRight() + 'px'); } catch (x) {} }
  ['resize', 'orientationchange', 'pageshow'].forEach(function (n) { window.addEventListener(n, safeAll); });
  document.addEventListener('visibilitychange', safeAll);

  function load(i) {              // (re)load a tile's page; an iframe is made only for a tile that is shown
    var e = els[i], t = state.tiles[i];
    e.sel.value = typeOf(t);
    // A row's chart gets a frame of its own each time: a frame sent to a new address adds a step to the
    // browser's history, and the phone's Back would then step the chart back instead of returning to the list.
    if (i === DET && e.frame) { e.frame.remove(); e.frame = null; }
    if (!e.frame) {
      e.frame = document.createElement('iframe'); e.frame.title = 'Chart ' + (i + 1) + ': ' + labelOf(t);
      e.frame.addEventListener('load', function () { if (i !== DET) { try { var markT = function () { tileActed[els.indexOf(e)] = true; }; e.frame.contentDocument.addEventListener('pointerdown', markT, true); e.frame.contentDocument.addEventListener('keydown', markT, true); } catch (x) {} }
        if (i === DET) { try { var mark = function () { detActed = true; }; e.frame.contentDocument.addEventListener('pointerdown', mark, true); e.frame.contentDocument.addEventListener('keydown', mark, true); } catch (x) {} }
        try { e.frame.contentDocument.addEventListener('pointerdown', act, true); e.frame.contentDocument.addEventListener('keydown', act, true); e.frame.contentDocument.addEventListener('keydown', function (ev) { tabKey(ev, e.frame); }); } catch (x) {} safeTo(e.frame); solo(e); measure(e); setTimeout(function () { measure(e); }, 700); try { swipes(e.frame.contentDocument, true); } catch (x) {} if (i === DET) tellLine(); });
      e.tile.appendChild(e.frame);
    }
    e.frame.title = 'Chart ' + (i + 1) + ': ' + labelOf(t);
    // another kind of page: its measures are not the last one's, so the menu waits for it to load (2026-12-23)
    var now = srcOf(t);
    if (e.loaded && e.loaded.split('?')[0] !== now.split('?')[0]) { e.meas.hidden = true; if (e.pills) e.pills.hidden = true; e.tile.classList.remove('ws-haspills'); }
    e.loaded = now; e.frame.src = e.loaded;
  }
  function show() {
    var one = narrow(), det = detMode();
    $('ws').classList.toggle('ws-rows', ROWS);
    if (ROWS && one) { state.n = 1; if (state.tiles[0].kind !== 'watch') state.tiles[0] = T('watch', ''); }
    else if (ROWS) fillGrid();
    if (det && !els[DET] && state.tiles[DET]) mkTile(DET);
    if (state.max >= state.n || one) state.max = -1;
    var alone = state.max >= 0;
    grid.setAttribute('data-n', String(alone || det ? 1 : state.n));
    // six or eight to a screen: three or four columns in two rows, whatever the count on this page, and the compact tile
    compact = ROWS && !one && !det && !alone && per() > 4 && gridRows.length > 4;
    if (compact) grid.setAttribute('data-per', String(per())); else grid.removeAttribute('data-per');
    $('ws').classList.toggle('ws-cmp', compact); lastPer = per();
    // the open tile: where the page has a place to spare, the way to add a chart (drawAdd, below)
    var room = ROWS && !one && !det && !alone && view === 'grid' && !!wlApi && !!wlApi.finder && gridRows.length - gp * per() < per();
    drawAdd(room);
    if (room && !compact) grid.setAttribute('data-n', gridRows.length - gp * per() <= 1 ? '2' : '4');
    $('ws').classList.toggle('ws-detailing', det);
    if (state.cur >= state.n) state.cur = 0;
    els.forEach(function (e, i) {
      var on = i === DET ? det && !!state.tiles[DET] : det ? false : one ? i === state.cur : alone ? i === state.max : i < state.n;
      e.grow.hidden = state.n < 2 || one; e.shut.hidden = state.n < 2; e.tile.classList.toggle('ws-nodots', state.n < 2); solo(e); menu(e);
      e.grow.classList.toggle('on', alone); e.grow.title = alone ? 'Show all ' + state.n + ' charts' : 'Show this chart alone'; e.grow.setAttribute('aria-label', e.grow.title);
      e.tile.hidden = !on; if (ROWS && !one) e.tile.style.order = String(i); else if (e.tile.style.order) e.tile.style.removeProperty('order');      // a row's tile is placed by order, never moved (seat)
      if (on && (!e.frame || ((i === DET || ROWS) && e.loaded !== srcOf(state.tiles[i])))) load(i);
    });
    drawDetail();
    $('ws-n').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.n === state.n)); });
    placeCopy(); drawTabs(); fitOne();
    if (drag && drag.on) rebase();
  }
  // A phone has no bar of its own: the link button sits at the end of the newest-issue line.
  function placeCopy() {
    var news = document.querySelector('.ws-news'), bar = document.querySelector('.ws-bar'), to = narrow() && news ? news : bar;
    if (copy.parentNode !== to) to.appendChild(copy);
    document.getElementById('ws').classList.toggle('ws-nonews', !news);
  }
  // A phone's one tile takes what is left of the first screen under the switcher, so the whole
  // chart is in view without a scroll (78% of the screen's height put its foot below the fold).
  // The phone's tab bar is fixed to the foot of the screen (the frame's #mobile-nav): what is
  // "on screen" ends where it starts. Measured, and counted only when it spans the width (held
  // sideways it runs down the left edge and takes no height).
  // What a phone shows of the page (2026-11-29). Safari's floating address bar lies over the foot
  // of the screen and the page's "100dvh" counted the part under it: the page came out taller
  // than what was in view, so it scrolled, the header slid under the status bar (where Safari
  // blurs it) and a blank band was left under the chart. The visible area is the smallest of the
  // three measures a browser gives; the page's own minimum height follows it (--ws-vh,
  // workspace.css) and so does the pane. Pinched in, the visual viewport is the zoomed part: not used.
  function seen() {
    var v = window.visualViewport, h = window.innerHeight, c = document.documentElement.clientHeight;
    if (v && v.height && Math.abs((v.scale || 1) - 1) < 0.01) h = Math.min(h, v.height);
    if (c > 200) h = Math.min(h, c);
    return Math.round(h);
  }
  // the header is pinned on a phone's Overview (workspace.css): its height is not the pane's
  function headH() {
    var h = document.getElementById('header'); if (!h || getComputedStyle(h).position !== 'sticky') return 0;
    return Math.round(h.getBoundingClientRect().height);
  }
  function barH() {
    var b = document.getElementById('mobile-nav'); if (!b) return 0;
    var r = b.getBoundingClientRect();
    return r.height > 0 && r.width >= window.innerWidth - 2 && r.height < window.innerHeight / 2 ? Math.round(r.height) : 0;
  }
  // The rows on this page of the Grid become the tiles: each tile draws its row's chart, in the view the row was
  // left in. Nothing is loaded here; show() loads a tile that is on the screen and whose address has changed.
  var wlApi = null;      // the list's word on a row's bell and threshold (watchlist.js)
  function paintBell(e, r) {
    var can = !!(wlApi && r && wlApi.canBell(r.key)); e.bell.hidden = !can; if (!can) return;
    var on = wlApi.bellOn(r.key); e.bell.classList.toggle('on', on); e.bell.setAttribute('aria-pressed', String(on));
    e.bell.setAttribute('aria-label', (on ? 'Email is on for ' : 'Get email about ') + r.title); e.bell.title = on ? 'Email is on \u00b7 change' : 'Get email about this';
  }
  // how many to a screen: the reader's choice, or the most that fit the window
  var perWant = 4, compact = false, lastPer = 4;
  try { var pw0 = +localStorage.getItem(PERKEY); if (PERS.indexOf(pw0) > -1) perWant = pw0; } catch (e) {}
  function fits(p) { var c = p / 2, w = grid.clientWidth || (window.innerWidth - 40); return p === 4 || w >= c * COL + (c + 1) * 10; }
  function per() { var p = perWant; while (p > 4 && !fits(p)) p -= 2; return p; }
  // A tile keeps its row: when the rows come in a new order (a tile dragged, a row moved in the list, an Undo), the
  // tile that already draws a row is given that row's place, so its chart is not loaded again. Everything that is
  // kept by place goes with it.
  function swap(a, b) {
    [els, state.tiles, tileRow, tileActed].forEach(function (arr) { var t = arr[a]; arr[a] = arr[b]; arr[b] = t; });
    if (state.max === a) state.max = b; else if (state.max === b) state.max = a;
  }
  function seat(slice) {
    for (var i = 0; i < slice.length; i++) {
      if (tileRow[i] && tileRow[i].key === slice[i].key) continue;
      for (var k = i + 1; k < SLOTS; k++) if (tileRow[k] && tileRow[k].key === slice[i].key) { closePanel(); swap(i, k); break; }
    }
  }
  function setPer(p) {
    if (PERS.indexOf(p) < 0 || p === per()) return;
    var first = gp * per(); perWant = p; try { localStorage.setItem(PERKEY, String(p)); } catch (e) {}
    gp = Math.floor(first / per()); closePanel(); state.max = -1; show();      // the first chart on the screen stays on it
  }
  function fillGrid() {
    var P = per(), pages = Math.max(1, Math.ceil(gridRows.length / P)); if (gp >= pages) gp = pages - 1; if (gp < 0) gp = 0;
    var slice = gridRows.slice(gp * P, gp * P + P), v = views();
    state.n = Math.max(1, slice.length); if (state.max >= state.n) state.max = -1;
    seat(slice);
    for (var i = 0; i < SLOTS; i++) {
      var r = slice[i] || null, was = tileRow[i]; tileRow[i] = r; if (!r || !els[i]) continue;
      var q = v[r.key] || r.pane.q, t = state.tiles[i];
      if (!was || was.key !== r.key || !t || t.kind !== r.pane.kind) { state.tiles[i] = T(r.pane.kind, q); tileActed[i] = false; }
      els[i].name.textContent = r.title; els[i].name.title = r.title; els[i].tile.setAttribute('aria-label', r.title);
      els[i].rm.setAttribute('aria-label', 'Remove ' + r.title + ' from your watchlist'); els[i].rm.title = 'Remove from your watchlist';
      els[i].grip.setAttribute('aria-label', 'Move ' + r.title + ': drag, or press the arrow keys'); els[i].grip.title = 'Drag to move this chart';
      paintBell(els[i], r);
    }
    $('ws').classList.toggle('ws-norows', !gridRows.length);
    var pg = $('ws-pg'), pr = $('ws-per');
    if (!pg) {
      pg = document.createElement('span'); pg.className = 'ws-pg'; pg.id = 'ws-pg';
      pg.innerHTML = '<button type="button" aria-label="The charts before these">‹</button><b></b><button type="button" aria-label="The next charts">›</button>';
      pg.firstChild.addEventListener('click', function () { if (gp > 0) { gp--; closePanel(); show(); } });
      pg.lastChild.addEventListener('click', function () { if ((gp + 1) * per() < gridRows.length) { gp++; closePanel(); show(); } });
      var copyB = $('ws-copy'); if (copyB && copyB.parentNode) copyB.parentNode.insertBefore(pg, copyB);
      // how many charts to a screen, beside the pager
      pr = document.createElement('span'); pr.className = 'ws-per'; pr.id = 'ws-per';
      pr.innerHTML = '<span class="ws-lab" id="ws-per-l">Charts</span><span class="ws-seg" role="group" aria-labelledby="ws-per-l">' + PERS.map(function (p) { return '<button type="button" data-p="' + p + '">' + p + '</button>'; }).join('') + '</span>';
      pr.addEventListener('click', function (ev) { var b = ev.target.closest ? ev.target.closest('button') : null; if (b && !b.disabled) setPer(+b.dataset.p); });
      pg.parentNode.insertBefore(pr, pg);
      var ab = document.createElement('button'); ab.type = 'button'; ab.className = 'ws-addb'; ab.id = 'ws-add'; ab.textContent = '+ Add'; ab.title = 'Add an issuer, deal, trust or series to your watchlist';
      ab.setAttribute('aria-haspopup', 'dialog'); ab.addEventListener('click', addPop);
      if (seg && seg.parentNode) seg.parentNode.insertBefore(ab, seg);
    }
    pg.hidden = view !== 'grid' || gridRows.length <= P;
    pg.querySelector('b').textContent = (gp * P + 1) + '–' + Math.min(gridRows.length, gp * P + P) + ' of ' + gridRows.length;
    pg.firstChild.disabled = gp === 0; pg.lastChild.disabled = (gp + 1) * P >= gridRows.length;
    pr.hidden = view !== 'grid' || gridRows.length <= 4;      // four rows or fewer: they are all on the screen already
    [].forEach.call(pr.querySelectorAll('button'), function (b) {
      var p = +b.dataset.p, ok = fits(p);
      b.disabled = !ok; b.setAttribute('aria-pressed', String(p === P)); b.title = ok ? p + ' charts to a screen' : 'A wider window has room for ' + p;
    });
  }
  function fitOne() {
    var root = document.documentElement;
    if (!narrow()) { grid.style.removeProperty('--one'); root.style.removeProperty('--ws-vh'); root.style.removeProperty('--ws-head'); return; }
    var sc = document.getElementById('main'), at = (sc && sc.scrollTop) || window.scrollY || 0, vh = seen();
    root.style.setProperty('--ws-vh', vh + 'px'); root.style.setProperty('--ws-head', headH() + 'px');
    // the switcher's row under the chart is part of the first screen
    grid.style.setProperty('--one', Math.max(360, Math.round(vh - barH() - (grid.getBoundingClientRect().top + at) - 10 - (tabs.classList.contains('ws-tabs-off') ? 0 : (tabs.offsetHeight || 40)))) + 'px');
  }
  function closeTile(i) {         // the chart leaves; those after it move up; its settings wait at the end for "Charts"
    if (state.n < 2) return;
    closePanel(); state.max = -1;
    state.tiles.push(state.tiles.splice(i, 1)[0]); state.n--;
    if (state.cur >= state.n) state.cur = state.n - 1;
    els.forEach(function (e, j) { if (j < MAX && e.frame && e.loaded !== srcOf(state.tiles[j])) load(j); });
    show(); writeAddress();
  }
  // A phone's switcher, under the chart (2026-11-29): an arrow each side of the pane's name and
  // its place, "‹  Macro · 2 of 4  ›", and a plus at the row's end while there is room for
  // another. It took the place of a row of dots, which said nothing of what was behind them
  // (and those of named pills that ran off the screen's right edge, 2026-11-28). The arrows go
  // round: past the last pane is the first. A sideways swipe on the row or the pane, or a flick
  // on its plot, does the same (swipes(), below). Removing a pane is in the pane's own menu.
  // On a phone the step is seen (2026-12-01; the panes used to blink off and on): the pane that is
  // leaving slides out the way the finger went and the next slides in after it. Both are on the
  // page for those 0.22 s, the leaving one laid over the grid at the other's place; a second step
  // in that time ends the first at once. A pane met for the first time slides in while it loads.
  var slide = null;
  function step(d) {
    if (state.n < 2 || detMode()) return;
    closePanel(); if (slide) slide();
    var from = els[state.cur].tile;
    state.cur = (state.cur + d + state.n) % state.n; show();
    var to = els[state.cur].tile, still = false;
    try { still = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (x) {}
    if (!narrow() || from === to || !from.animate || still) return;
    var top = to.offsetTop;            // measured before the leaving pane is back on the page and pushes it down
    from.style.cssText = 'position:absolute;left:0;right:0;top:' + top + 'px';
    from.hidden = false; grid.classList.add('ws-stepping');
    var how = { duration: 220, easing: 'cubic-bezier(.3,0,.2,1)' };
    var a = from.animate([{ transform: 'none' }, { transform: 'translateX(' + (-d * 100) + '%)' }], how);
    var b = to.animate([{ transform: 'translateX(' + (d * 100) + '%)' }, { transform: 'none' }], how);
    slide = function () {
      slide = null; a.onfinish = null; a.cancel(); b.cancel();
      from.style.cssText = ''; from.hidden = els[state.cur].tile !== from; grid.classList.remove('ws-stepping');
    };
    a.onfinish = slide;
  }
  // On a phone the pane's own menu (what it shows; Remove this pane) is here too (2026-11-30, the
  // owner's request): the pane's name in the row is the menu, the pane's top right corner having
  // gone to the page's picker button. The menu is the tile's own <select>, laid unseen over the
  // name, so a touch on the name opens the phone's own list; it goes back to its tile when the
  // row is redrawn or the window widens.
  function drawTabs() {
    els.forEach(function (e) { if (e.sel.parentNode !== e.head) e.head.insertBefore(e.sel, e.head.firstChild); });
    tabs.innerHTML = '';
    var listOnly = narrow() && ROWS;      // a phone's Watchlist is the list: nothing to step between
    tabs.classList.toggle('ws-tabs-off', listOnly); if (listOnly) return;
    var mk = function (cls, label, html, fn) {
      var b = document.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = html;
      b.setAttribute('aria-label', label); b.title = label; b.addEventListener('click', fn); tabs.appendChild(b); return b;
    };
    var arrow = function (d) { return '<svg viewBox="0 0 12 12" width="14" height="14" aria-hidden="true"><path d="' + (d < 0 ? 'M7.5 2.5L4 6l3.5 3.5' : 'M4.5 2.5L8 6l-3.5 3.5') + '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'; };
    var name = function (i) { return labelOf(state.tiles[(i + state.n) % state.n]); };
    if (state.n > 1) mk('ws-step ws-prev', 'Previous pane: ' + name(state.cur - 1), arrow(-1), function () { step(-1); });
    var where = document.createElement('span'); where.className = 'ws-where'; where.id = 'ws-where'; where.setAttribute('aria-live', 'polite');
    where.innerHTML = '<b></b>' + (state.n > 1 ? '<span> · ' + (state.cur + 1) + ' of ' + state.n + '</span>' : '');
    where.firstChild.textContent = name(state.cur); tabs.appendChild(where);
    if (narrow() && els[state.cur]) {
      where.classList.add('ws-where-menu');
      where.insertAdjacentHTML('beforeend', '<svg class="ws-caret" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2.5 4.5L6 8l3.500-3.500" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>');
      els[state.cur].sel.setAttribute('aria-label', 'This pane shows');
      where.appendChild(els[state.cur].sel);
    }
    if (state.n > 1) mk('ws-step ws-next', 'Next pane: ' + name(state.cur + 1), arrow(1), function () { step(1); });
    if (state.n < MAX) mk('ws-more', 'Add a pane', '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M6 2v8M2 6h8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
                          function () { closePanel(); state.n++; state.cur = state.n - 1; show(); writeAddress(); });
  }
  // A sideways swipe moves between a phone's panes. In the pane (its title, the space round the
  // chart, the deals list) and on the switcher's row, a mostly-level stroke of 50px or more,
  // done within 0.7s, is a step. On the plot a finger drawn across reads the line's values, so
  // there only a flick is a step (2026-11-30): 70px or more inside 0.3s, level. A slower stroke
  // is the chart's. A row of chips or a wide table that scrolls sideways, and a form control,
  // keep every stroke that starts on them.
  function taken(el) {            // 2: the stroke is the element's own; 1: the plot, where a flick steps; 0: free
    var plot = 0;
    for (; el && el.nodeType === 1; el = el.parentNode) {
      if (/^(input|select|textarea)$/i.test(el.tagName)) return 2;
      if (/^(svg|canvas)$/i.test(el.tagName) || (el.classList && el.classList.contains('vega-embed'))) plot = 1;
      if (el.scrollWidth > el.clientWidth + 1) { var o = (el.ownerDocument.defaultView || window).getComputedStyle(el).overflowX; if (o === 'auto' || o === 'scroll') return 2; }
    }
    return plot;
  }
  function swipes(node, inPane) {
    var x0 = 0, y0 = 0, t0 = 0, on = false, plot = false;
    node.addEventListener('touchstart', function (ev) {
      var k = inPane ? taken(ev.target) : 0;
      on = ev.touches.length === 1 && narrow() && state.n > 1 && openAt < 0 && k < 2; plot = k === 1;
      if (on) { x0 = ev.touches[0].clientX; y0 = ev.touches[0].clientY; t0 = Date.now(); }
    }, { passive: true });
    node.addEventListener('touchmove', function (ev) { if (ev.touches.length > 1) on = false; }, { passive: true });   // a pinch is no swipe
    node.addEventListener('touchend', function (ev) {
      if (!on) return; on = false;
      var t = ev.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0, dt = Date.now() - t0;
      var ok = plot ? Math.abs(dx) >= 70 && Math.abs(dx) > 2.5 * Math.abs(dy) && dt < 300
                    : Math.abs(dx) >= 50 && Math.abs(dx) > 2 * Math.abs(dy) && dt < 700;
      if (ok) step(dx < 0 ? 1 : -1);
    }, { passive: true });
    node.addEventListener('touchcancel', function () { on = false; }, { passive: true });
  }
  swipes(tabs, false);

  // ── a row's tile moved to a new place (Grid of rows, 2026-12-16). The tile is taken by its handle or its name and
  //    follows the pointer; the others step aside as it passes (their places are CSS order: a frame moved in the
  //    document would load again); let go, it is the list's new order (the list's reorder), with an Undo. Held over
  //    a pager arrow for a moment, the page turns and the tile comes along. The handle takes the arrow keys. ──
  var drag = null;
  var keysNow = function () { return gridRows.map(function (r) { return r.key; }); };
  function cells() {           // where each place on this page is, with nothing in motion
    var n = state.n, out = [], keep = [];
    for (var i = 0; i < n; i++) { keep[i] = els[i].tile.style.transform; els[i].tile.style.transition = 'none'; els[i].tile.style.transform = 'none'; }
    for (i = 0; i < n; i++) { var r = els[i].tile.getBoundingClientRect(); out[+els[i].tile.style.order] = { l: r.left, t: r.top, r: r.right, b: r.bottom }; }
    for (i = 0; i < n; i++) { els[i].tile.style.transform = keep[i]; els[i].tile.getBoundingClientRect(); els[i].tile.style.transition = ''; }
    return out;
  }
  function follow() {          // the dragged tile under the pointer, from wherever its place now is
    var c = drag.cells[drag.vis.indexOf(drag.rec)]; if (!c) return;
    drag.rec.tile.style.transform = 'translate(' + Math.round(drag.x - drag.ox - c.l) + 'px,' + Math.round(drag.y - drag.oy - c.t) + 'px)';
    // a dashed outline at the place it would take
    if (!drag.slot) { drag.slot = document.createElement('div'); drag.slot.className = 'ws-slot'; grid.appendChild(drag.slot); }
    var g = grid.getBoundingClientRect();
    drag.slot.style.cssText = 'left:' + Math.round(c.l - g.left + grid.scrollLeft) + 'px;top:' + Math.round(c.t - g.top + grid.scrollTop) + 'px;width:' + Math.round(c.r - c.l) + 'px;height:' + Math.round(c.b - c.t) + 'px';
  }
  function flip(change, skip) {          // the tiles slide from where they were to where the change puts them
    var ts = els.slice(0, SLOTS).filter(function (e) { return e !== skip && !e.tile.hidden; }), a = ts.map(function (e) { return e.tile.getBoundingClientRect(); });
    change();
    if (still()) return;
    ts.forEach(function (e, i) {
      if (e.tile.hidden) return;
      var t = e.tile; t.style.transition = 'none'; t.style.transform = 'none';
      var b = t.getBoundingClientRect(), dx = a[i].left - b.left, dy = a[i].top - b.top; if (!dx && !dy) { t.style.transition = ''; t.style.transform = ''; return; }
      t.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; t.getBoundingClientRect(); t.style.transition = ''; t.classList.add('ws-fl'); t.style.transform = '';
    });
  }
  function rebase() {          // the page was drawn again under a drag (a page turned): the places are new
    drag.vis = els.slice(0, state.n); if (drag.vis.indexOf(drag.rec) < 0) { endDrag(true); return; }
    drag.cells = cells(); follow();
  }
  function turn(d) {           // the page turns under the dragged tile, which takes the first place of the next page or the last of the one before
    var P = per(), keys = keysNow(), k = tileRow[els.indexOf(drag.rec)].key; hot(null);
    if (d > 0 ? (gp + 1) * P >= keys.length : gp === 0) return;
    commitVis(); keys = drag.keys || keys;
    keys.splice(keys.indexOf(k), 1); gp += d; keys.splice(d > 0 ? gp * P : Math.min(keys.length, gp * P + P - 1), 0, k);
    drag.keys = null; drag.turned = true; wlApi.reorder(keys);
  }
  function commitVis() {       // the order on the screen, as the rows' keys (kept until the drop)
    var P = per(), keys = keysNow(), page = drag.vis.map(function (e) { return tileRow[els.indexOf(e)].key; });
    drag.keys = keys.slice(0, gp * P).concat(page, keys.slice(gp * P + page.length));
  }
  function hot(b) { if (drag.hot === b) return; clearTimeout(drag.ht); if (drag.hot) drag.hot.classList.remove('ws-hot'); drag.hot = b; if (b) { b.classList.add('ws-hot'); var d = b === b.parentNode.firstChild ? -1 : 1; drag.ht = setTimeout(function () { if (drag) turn(d); }, 650); } }
  function endDrag(cancel) {
    var d = drag; if (!d) return; drag = null; clearTimeout(d.ht); if (d.hot) d.hot.classList.remove('ws-hot');
    try { d.src.releasePointerCapture(d.id); } catch (e) {}
    if (d.slot) d.slot.remove();
    if (!d.on) return;
    var t = d.rec.tile, done = function () { t.classList.remove('ws-drag', 'ws-settle'); t.style.transform = ''; grid.classList.remove('ws-dragging'); };
    t.classList.add('ws-settle'); t.style.transform = 'none'; if (still()) done(); else setTimeout(done, 200);
    var P = per(), keys = keysNow(), page = d.vis.map(function (e) { return tileRow[els.indexOf(e)].key; });
    keys = cancel ? d.before : keys.slice(0, gp * P).concat(page, keys.slice(gp * P + page.length));
    if (cancel) gp = d.gp0;
    if (keys.join('|') !== keysNow().join('|')) wlApi.reorder(keys);
    if (!cancel && keys.join('|') !== d.before.join('|')) { var b = d.before, g0 = d.gp0; note('Chart moved', function () { gp = g0; wlApi.reorder(b); }); }
  }
  grid.addEventListener('pointerdown', function (ev) {
    if (!ROWS || narrow() || detMode() || state.max >= 0 || state.n < 1 || gridRows.length < 2 || ev.button || !wlApi || !wlApi.reorder) return;
    var src = ev.target.closest ? ev.target.closest('.ws-grip, .ws-rowname') : null; if (!src) return;
    var rec = els.filter(function (e, i) { return i < SLOTS && e.tile.contains(src); })[0]; if (!rec) return;
    var r = rec.tile.getBoundingClientRect();
    drag = { rec: rec, src: src, id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, ox: ev.clientX - r.left, oy: ev.clientY - r.top, on: false, before: keysNow(), gp0: gp, hot: null, keys: null };
    try { src.setPointerCapture(ev.pointerId); } catch (e) {}
  });
  grid.addEventListener('pointermove', function (ev) {
    if (!drag || ev.pointerId !== drag.id) return;
    drag.x = ev.clientX; drag.y = ev.clientY;
    if (!drag.on) {
      if (Math.abs(drag.x - drag.x0) + Math.abs(drag.y - drag.y0) < 5) return;
      closePanel(); drag.on = true; drag.vis = els.slice(0, state.n).sort(function (a, b) { return a.tile.style.order - b.tile.style.order; }); drag.cells = cells();
      grid.classList.add('ws-dragging'); drag.rec.tile.classList.remove('ws-fl'); drag.rec.tile.classList.add('ws-drag');
    }
    ev.preventDefault(); follow();
    var pg = $('ws-pg'), over = null;
    if (pg && !pg.hidden) [pg.firstChild, pg.lastChild].forEach(function (b) { var r = b.getBoundingClientRect(); if (!b.disabled && drag.x > r.left - 6 && drag.x < r.right + 6 && drag.y > r.top - 8 && drag.y < r.bottom + 8) over = b; });
    hot(over); if (over) return;
    var me = drag.vis.indexOf(drag.rec), to = -1;
    drag.cells.forEach(function (c, i) { if (drag.x > c.l && drag.x < c.r && drag.y > c.t && drag.y < c.b) to = i; });
    if (to < 0 || to === me) return;
    flip(function () { drag.vis.splice(me, 1); drag.vis.splice(to, 0, drag.rec); drag.vis.forEach(function (e, i) { e.tile.style.order = String(i); }); }, drag.rec);
    follow();
  });
  grid.addEventListener('pointerup', function (ev) { if (drag && ev.pointerId === drag.id) endDrag(false); });
  grid.addEventListener('pointercancel', function (ev) { if (drag && ev.pointerId === drag.id) endDrag(true); });
  grid.addEventListener('transitionend', function (ev) { if (ev.target.classList && ev.target.classList.contains('ws-fl')) ev.target.classList.remove('ws-fl'); });
  grid.addEventListener('dragstart', function (ev) { if (drag) ev.preventDefault(); });
  // the handle and the arrows: left and right one place, up and down one row; past the screen's edge the page follows
  grid.addEventListener('keydown', function (ev) {
    var g = ev.target.closest ? ev.target.closest('.ws-grip') : null; if (!g || !ROWS || narrow() || detMode() || !wlApi || !wlApi.reorder) return;
    if (ev.key === 'Escape' && drag) { endDrag(true); return; }
    var P = per(), cols = grid.getAttribute('data-per') ? P / 2 : (state.n > 1 ? 2 : 1), d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[ev.key]; if (!d) return;
    ev.preventDefault();
    var rec = els.filter(function (e, i) { return i < SLOTS && e.tile.contains(g); })[0], row = rec && tileRow[els.indexOf(rec)]; if (!row) return;
    var keys = keysNow(), before = keys.slice(), g0 = gp, i = keys.indexOf(row.key), j = Math.max(0, Math.min(keys.length - 1, i + d)); if (i === j) return;
    keys.splice(i, 1); keys.splice(j, 0, row.key); closePanel(); state.max = -1;
    flip(function () { gp = Math.floor(j / P); wlApi.reorder(keys); }, null);
    try { rec.grip.focus(); } catch (e) {}
    note(row.title + ': place ' + (j + 1) + ' of ' + keys.length, function () { gp = g0; wlApi.reorder(before); });
  });
  // the window, or the rail hidden or shown, changes how many fit
  if (window.ResizeObserver) new ResizeObserver(function () { if (ROWS && !narrow() && !detMode() && per() !== lastPer) { closePanel(); show(); } }).observe(grid);

  // ── adding to the watchlist without leaving it (2026-12-16, approved from a mock). The Grid had no way to add: a
  //    reader went to List, or to a Markets page for its star. Now the first place to spare on a page is an open
  //    tile with the list's own search in it (CCMWatchlist's finder), three things to try, and three lines that say
  //    how the page works; "+ Add" in the bar opens the same search when the page is full, and in List it is the
  //    list's own field. What is added becomes a row, so the Grid turns to its page and marks its tile. ──
  var PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  var addEl = null, addPopEl = null;
  function added(key) {
    var i = keysNow().indexOf(key); if (i < 0) return;
    gp = Math.floor(i / per()); state.max = -1; if (addPopEl) addPopEl.hidden = true; show();
    els.forEach(function (x) { x.tile.classList.remove('ws-added'); });       // one mark: the row just added
    var e = els[i - gp * per()]; if (e) { e.tile.classList.add('ws-added'); setTimeout(function () { e.tile.classList.remove('ws-added'); }, 2400); }
  }
  // the results open under the field, or over it when there is more room above (the open tile is often on the lower row)
  function placeRes(find, res) {
    var r = find.getBoundingClientRect(), below = window.innerHeight - r.bottom - 14, above = r.top - 14, up = below < 230 && above > below;
    res.style.cssText = 'position:fixed;left:' + Math.round(r.left) + 'px;right:auto;width:' + Math.round(r.width) + 'px;max-height:' + Math.round(Math.min(440, up ? above : below)) + 'px;' +
      (up ? 'top:auto;bottom:' + Math.round(window.innerHeight - r.top + 4) + 'px' : 'top:' + Math.round(r.bottom + 4) + 'px');
  }
  var addOpts = { say: note, onAdd: added, place: placeRes };
  function tries(box) {          // up to three things that are not on the list yet, one press each
    var t = box.querySelector('.ws-try'), list = wlApi && wlApi.suggest ? wlApi.suggest(3) : [];
    t.hidden = !list.length; t.innerHTML = 'Try ';
    list.forEach(function (x) { var b = document.createElement('button'); b.type = 'button'; b.textContent = x.label; b.addEventListener('click', function () { wlApi.add(x.key, addOpts); }); t.appendChild(b); });
  }
  function drawAdd(on) {
    if (!on) { if (addEl) addEl.hidden = true; return; }
    if (!addEl) {
      addEl = document.createElement('section'); addEl.className = 'ws-add'; addEl.id = 'ws-addtile'; addEl.setAttribute('aria-label', 'Add a chart'); addEl.style.order = '99';
      addEl.innerHTML = '<button type="button" class="ws-bigplus" aria-label="Add a chart">' + PLUS + '</button><h2>Add a chart</h2><div class="ws-finder"></div><div class="ws-try"></div>' +
        '<ul class="ws-how"><li><b>Drag</b> a chart to move it</li><li><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px"><path d="M3 6h7M14.5 6H21M3 12h2.5M10 12h11M3 18h10M17.5 18H21"/><circle cx="12.25" cy="6" r="2.25"/><circle cx="7.75" cy="12" r="2.25"/><circle cx="15.25" cy="18" r="2.25"/></svg> <b>Controls</b> change what it shows</li><li>Point at a chart to <b>remove</b> it</li></ul>';
      var inp = wlApi.finder(addEl.querySelector('.ws-finder'), addOpts);
      addEl.querySelector('.ws-bigplus').addEventListener('click', function () { inp.focus(); });
      grid.appendChild(addEl);
    }
    if (addEl.parentNode !== grid) grid.appendChild(addEl);       // build() empties the grid
    addEl.hidden = false; tries(addEl);
  }
  function addPop(ev) {
    var b = ev.currentTarget;
    if (listMode()) { var q = document.getElementById('wl-q'); if (q) q.focus(); return; }      // List has the field on the page
    if (!wlApi || !wlApi.finder) return;
    if (!addPopEl) {
      addPopEl = document.createElement('div'); addPopEl.className = 'ws-addpop'; addPopEl.id = 'ws-addpop'; addPopEl.setAttribute('role', 'dialog'); addPopEl.setAttribute('aria-label', 'Add a chart'); addPopEl.hidden = true;
      addPopEl.innerHTML = '<h2>Add a chart</h2><div class="ws-finder"></div><div class="ws-try"></div>';
      addPopEl._q = wlApi.finder(addPopEl.querySelector('.ws-finder'), addOpts);
      document.body.appendChild(addPopEl);
      document.addEventListener('pointerdown', function (e) { if (!addPopEl.hidden && !addPopEl.contains(e.target) && e.target !== b) addPopEl.hidden = true; });
      addPopEl.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !addPopEl._q.value) { addPopEl.hidden = true; b.focus(); } });
    }
    if (!addPopEl.hidden) { addPopEl.hidden = true; return; }
    var r = b.getBoundingClientRect();
    addPopEl.style.left = Math.max(10, Math.min(r.left, window.innerWidth - 350)) + 'px'; addPopEl.style.top = Math.round(r.bottom + 8) + 'px';
    addPopEl.hidden = false; tries(addPopEl); addPopEl._q.focus();
  }

  // ── a tile's controls panel. A frame cannot draw outside itself, so the tile's frame is
  //    enlarged over its neighbour (rightward, and to the grid's height; a tile at the right
  //    edge keeps its frame and the chart gives the panel its right side) and
  //    the page inside is told where its chart sits in the larger frame (the kit's ccmTileBox).
  //    One panel at a time. It stays until the reader closes it (the gear, Done or Escape). ──
  var PANEL = 310, PAD = 10, openAt = -1, shade = null, letGo = null, letGoT = null;
  var SLIDE = 380, EASE = 'cubic-bezier(.2, .8, .2, 1)';      // the one curve of every panel that opens (2026-12-12)
  var still = function () { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; };
  function boxTo(i, box) { try { els[i].frame.contentWindow.ccmTileBox(box); } catch (e) {} }
  // The reader closing a panel (the gear, Done, Escape) sees it leave as it came: the page inside
  // plays its closing animation (the kit's ccmTileClosing says for how long) and the frame is
  // let go when it ends. Anything else that closes a panel (another opening, a change of layout)
  // does it at once, and finishes a closing still under way first.
  function closePanel(animate) {
    if (letGo) letGo();
    if (openAt < 0) return;
    var e = els[openAt], i = openAt, sh = shade, ms = 0; openAt = -1; shade = null;
    if (animate) { try { ms = e.frame.contentWindow.ccmTileClosing() || 0; } catch (x) {} }
    // a chart that stepped left for its panel slides back as the panel leaves (below, openPanel)
    if (ms && e.shift && !still()) {
      grid.classList.add('ws-sliding');
      e.frame.style.transition = 'transform ' + ms + 'ms ' + EASE; e.frame.style.transform = 'translateX(' + e.shift + 'px)';
      e.tile.style.removeProperty('--hs'); e.tile.style.removeProperty('--ds');
    }
    var done = function () {
      if (letGoT) clearTimeout(letGoT); letGo = letGoT = null; e.shift = 0; grid.classList.remove('ws-sliding');
      e.tile.classList.remove('ws-open'); e.tile.style.removeProperty('--hs'); e.tile.style.removeProperty('--ds'); e.frame.removeAttribute('style');
      if (sh) sh.remove();
      boxTo(i, null);
    };
    if (ms) { letGo = done; letGoT = setTimeout(done, ms); } else done();
  }
  function openPanel(i) {
    closePanel();
    var e = els[i], r = e.tile.getBoundingClientRect(), fr = e.frame.getBoundingClientRect(), w = e.frame.clientWidth, h = e.frame.clientHeight;
    if (narrow()) {
      // A phone (2026-11-29): the pane stays the size it is, all of it in view. The chart draws
      // itself again as a short live view at the pane's top and the sheet takes the rest, about
      // three fifths of the pane, so most of the controls show at once and the chart is seen to
      // change as they are used. (The frame used to grow downward by the sheet's height with the
      // chart left whole: the sheet's head showed above the tab bar and the rest was a scroll away.)
      var chartH = Math.round(Math.max(200, Math.min(h * 0.38, h - 260)));
      openAt = i; boxTo(i, { x: 0, y: 0, w: w, h: chartH, side: 'bottom', pw: w, ph: h - chartH, resized: true }); return;
    }
    var g = grid.getBoundingClientRect(), x0 = g.left + PAD, x1 = g.left + grid.clientWidth - PAD;
    var y0 = Math.min(r.top, g.top + PAD), y1 = Math.max(r.bottom, g.top + grid.clientHeight - PAD);
    // Always at the chart's right side. Beside a left tile the frame grows rightward over its
    // neighbour. A tile at the right edge has no room there: the chart steps left over its
    // neighbour, at its own size, and the panel takes the place it left. With no neighbour
    // either (one chart) the chart gives up the width and redraws.
    var ext = Math.round(Math.min(PANEL, Math.max(0, x1 - r.right))), need = PANEL - ext;
    var shift = Math.round(Math.min(need, Math.max(0, r.left - x0))), cw = w - (need - shift);
    if (cw < 220) { openAt = i; boxTo(i, { x: 0, y: 0, w: w, h: h, side: 'bottom', pw: w }); return; }
    shade = document.createElement('div'); shade.className = 'ws-shade'; grid.appendChild(shade);   // dims the rest; the panel is closed by its own button
    var top = Math.round(y0 - r.top), chartY = Math.round(fr.top - y0);   // the chart stays under the tile's top row
    e.tile.classList.add('ws-open');
    e.tile.style.setProperty('--hs', need + 'px');   // the tile's menu stays at the chart's corner
    e.tile.style.setProperty('--ds', shift + 'px');   // and so do its dots
    e.frame.style.cssText = 'left:' + (-shift) + 'px;top:' + top + 'px;width:' + (w + ext + shift) + 'px;height:' + Math.round(y1 - y0) + 'px';
    openAt = i;
    boxTo(i, { x: 0, y: chartY, w: cw, h: h, side: 'right', pw: PANEL, resized: need > shift });
    // A tile at the right edge: its chart steps left to make room. It used to jump there; now the
    // frame starts where the chart was and slides over with the panel coming in behind it.
    e.shift = shift;
    if (shift && !still()) {
      grid.classList.add('ws-sliding');
      e.frame.style.transition = 'none'; e.frame.style.transform = 'translateX(' + shift + 'px)';
      e.frame.getBoundingClientRect();                       // the start is laid out before the slide begins
      e.frame.style.transition = 'transform ' + SLIDE + 'ms ' + EASE; e.frame.style.transform = 'none';
      setTimeout(function () { if (openAt === i) grid.classList.remove('ws-sliding'); }, SLIDE + 40);
    }
  }
  window.ccmTilePanel = function (win, open) {       // called by the page inside a tile (same origin)
    for (var i = 0; i < els.length; i++) if (els[i].frame && els[i].frame.contentWindow === win) { if (open) openPanel(i); else closePanel(true); return; }
  };
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') closePanel(true); });
  // a press on this page puts away a pane's dropdown list (the pane cannot hear a press outside itself)
  document.addEventListener('pointerdown', function () {
    els.forEach(function (e) { try { if (e.frame && e.frame.contentWindow.ccmPickClose) e.frame.contentWindow.ccmPickClose(); } catch (x) {} });
  }, true);

  // ── a tile's settings changed: remember them and keep the address in step. A pane names itself
  //    by its address, and the site serves "/macro/tile.html" as "/macro/tile" and ".../index.html"
  //    as ".../": both spellings are one page (the macro pane's changes went unheard on the live
  //    site for a few hours on 2026-11-29, where only the short one is seen). ──
  var bare = function (p) { return String(p || '').replace(/(index)?\.html$/, ''); };
  // A pane asks to become another kind of pane: Deals chosen in a loan, lease or card pane while the
  // whole sector leads opens the Deals list set to that sector (the kit's sectorDeals).
  window.addEventListener('message', function (ev) {
    if (ev.origin !== location.origin || !ev.data || ev.data.type !== 'ccm-tile-open' || !KINDS[ev.data.kind]) return;
    for (var i = 0; i < els.length; i++) {
      if (els[i].frame && els[i].frame.contentWindow === ev.source) {
        closePanel(); state.tiles[i] = T(ev.data.kind, clean(ev.data.search).split(';').join('&'));
        els[i].sel.value = typeOf(state.tiles[i]); load(i); show(); writeAddress();
        return;
      }
    }
  });
  window.addEventListener('message', function (ev) {
    if (ev.origin !== location.origin || !ev.data || ev.data.type !== 'ccm-tile-state') return;
    for (var i = 0; i < els.length; i++) {
      if (els[i].frame && els[i].frame.contentWindow === ev.source) {
        measure(els[i]);
        var kind = Object.keys(KINDS).filter(function (k) { return bare(KINDS[k].path) === bare(ev.data.path); })[0];
        if (!kind) return;
        var q = clean(ev.data.search).split(';').join('&');
        if (state.tiles[i].kind === kind && clean(state.tiles[i].q) === clean(q)) return;   // the page restating what it was given: a bare address stays bare
        state.tiles[i] = T(kind, q);
        if (i === DET) {      // the row's own chart: not the reader's arrangement, not in the address. Kept with the row once the reader has touched it.
          els[i].loaded = srcOf(state.tiles[i]);
          if (detail && detActed && kind === detail.pane.kind) { keepView(detail.key, clean(q) === clean(detail.pane.q) ? null : q); drawDetail(); }
          return;
        }
        if (ROWS) {      // a row's chart in the Grid: its settings are the row's view, kept once the reader has touched it
          els[i].loaded = srcOf(state.tiles[i]); var tr = tileRow[i];
          if (tr && tileActed[i] && !narrow() && kind === tr.pane.kind) keepView(tr.key, clean(q) === clean(tr.pane.q) ? null : q);
          return;
        }
        els[i].sel.value = typeOf(state.tiles[i]);
        writeAddress(); drawTabs();
        return;
      }
    }
  });

  // ── controls ──
  $('ws-n').querySelectorAll('button').forEach(function (b) {
    b.addEventListener('click', function () { closePanel(); state.max = -1; state.n = +b.dataset.n; show(); writeAddress(); });
  });
  var copy = $('ws-copy');
  copy.addEventListener('click', function () {
    var label = $('ws-copy-t'), url = location.origin + address();
    var done = function (ok) {
      label.textContent = ok ? 'Copied' : 'Copy the address bar'; copy.classList.toggle('ok', ok);
      copy.setAttribute('aria-label', ok ? 'Link copied' : 'Copy the address bar');
      setTimeout(function () { label.textContent = 'Copy link'; copy.classList.remove('ok'); copy.setAttribute('aria-label', 'Copy a link to these charts'); }, 2200);
    };
    try { navigator.clipboard.writeText(url).then(function () { done(true); }, function () { done(false); }); } catch (e) { done(false); }
  });
  document.documentElement.classList.add('ws-page');     // the Overview, on its own page or the home page: its phone rules (workspace.css)
  // Safari's bars coming and going change what is in view without a change of width: the pane follows
  if (window.visualViewport) { var vz; window.visualViewport.addEventListener('resize', function () { clearTimeout(vz); vz = setTimeout(function () { if (narrow() && openAt < 0) fitOne(); }, 120); }); }
  var wasNarrow = narrow(), rz, lastW = window.innerWidth;
  window.addEventListener('resize', function () {
    // a phone's browser bar sliding away is a resize too: only a change of width is a new layout
    if (narrow() && wasNarrow && window.innerWidth === lastW) return;
    lastW = window.innerWidth; clearTimeout(rz); closePanel(); rz = setTimeout(function () { if (narrow() !== wasNarrow) { wasNarrow = narrow(); show(); } else fitOne(); }, 150); });

  // "Add to Overview" from a chart page (roadmap 3.8): /workspace/?add=<kind;k=v;...>, the same
  // form as a pane in the address. It joins the reader's own arrangement (remembered, else the
  // default): shown already, it is only brought forward; with room, it becomes the next pane;
  // with four, the reader is asked which pane it replaces (2026-12-02; it took the last pane's place
  // unasked) and Cancel leaves the Overview as it was. The arrangement is remembered and
  // the address goes back to the bare /workspace/, so a reload does not add it again.
  var ADD = (function () {
    var m = /(?:^|[?&])add=([^&]*)/.exec(location.search); if (!m) return null;
    var v; try { v = decodeURIComponent(m[1]); } catch (e) { return null; }
    var bits = v.split(';'), kind = bits.shift();
    return KINDS[kind] ? T(kind, bits.join('&')) : null;
  })();
  // "Add to Overview" adds a row now (2026-12-02): the chart's subject joins the watchlist with the chart as its view.
  // The list does it (it knows what the subject is), from a note left for it here; the address goes back to bare.
  if (ADD && ROWS) {
    try { sessionStorage.setItem('ccm.wl.add', ADD.kind + ';' + clean(ADD.q)); } catch (e) {}
    ADD = null; view = 'list';
    try { history.replaceState(null, '', HOME ? '/' : '/workspace/'); } catch (e) {}
  }
  var added = -1, addNote = '', addAsk = false;
  if (ADD) {
    var same = function (t) { return t && t.kind === ADD.kind && clean(t.q) === clean(ADD.q); };
    for (var j = 0; j < state.n; j++) if (same(state.tiles[j])) added = j;
    if (added >= 0) addNote = 'Already on your watchlist';
    else if (state.n < MAX) { state.tiles.splice(state.n, 0, ADD); state.tiles.length = MAX; added = state.n; state.n++; addNote = 'Added to your watchlist'; }
    else addAsk = true;
    if (added >= 0) state.cur = added;
  }
  function addDone() {
    try { localStorage.setItem(MEM, address().split('?')[1]); localStorage.setItem(MINE, '1'); } catch (e) {}
    var e0 = els[added];
    if (e0) { e0.tile.classList.add('ws-added'); setTimeout(function () { e0.tile.classList.remove('ws-added'); }, 2400);
              if (!narrow()) e0.tile.scrollIntoView({ block: 'nearest' }); }
    note(addNote); mine();
  }
  // Four panes already: which one gives way. A small sheet over the Overview, one button a pane.
  function askWhich() {
    var back = document.createElement('div'); back.className = 'ws-ask-back'; back.id = 'ws-ask';
    var box = document.createElement('div'); box.className = 'ws-ask'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'ws-ask-t');
    box.innerHTML = '<h2 id="ws-ask-t">Add this ' + labelOf(ADD) + ' chart to your watchlist</h2><p>The page has four panes. Which one should it replace?</p>';
    var list = document.createElement('div'); list.className = 'ws-ask-list';
    state.tiles.slice(0, MAX).forEach(function (t, i) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'ws-ask-pane';
      b.innerHTML = '<span class="n">' + (i + 1) + '</span><span class="l"></span>'; b.lastChild.textContent = labelOf(t);
      b.addEventListener('click', function () {
        addNote = 'Replaced ' + labelOf(state.tiles[i]); state.tiles[i] = ADD; added = i; state.cur = i;
        back.remove(); build(); show(); addDone();
      });
      list.appendChild(b);
    });
    box.appendChild(list);
    var no = document.createElement('button'); no.type = 'button'; no.className = 'ws-ask-no'; no.textContent = 'Cancel';
    var shut = function () { back.remove(); };
    no.addEventListener('click', shut); back.addEventListener('click', function (ev) { if (ev.target === back) shut(); });
    back.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') shut(); });
    box.appendChild(no); back.appendChild(box); document.body.appendChild(back);
    list.firstChild.focus();
  }
  if (ADD) view = 'grid';          // a chart just added is a pane: the panes are what the reader should see (this visit)
  build(); show();
  // ── a row's chart (stage 2) ──
  var EVENTS = null, detActed = false, WLIST = 'ccm.watchlist.v1';
  // A row's chart as the reader left it (stage 3): the measure, the basis, the bucket, the pools, the display.
  // Kept in the list's own store beside the rows (watchlist.js), for this browser; "Default view" forgets it.
  function views() { try { var j = JSON.parse(localStorage.getItem(WLIST) || 'null'); return (j && j.views) || {}; } catch (e) { return {}; } }
  function keepView(key, q) {
    try { var j = JSON.parse(localStorage.getItem(WLIST) || 'null') || { rows: null, starred: [], views: {} }; j.views = j.views || {};
          if (q) j.views[key] = q; else delete j.views[key]; localStorage.setItem(WLIST, JSON.stringify(j)); } catch (e) {}
  }
  function openRow(row, how) {       // how.auto: the list choosing its first row as it draws, not the reader
    if (!row || !row.pane || !KINDS[row.pane.kind]) return;
    // the list drawing again (a star pressed, a row added) names the row that is already open: its chart is left as it is
    if (how && how.auto && detail && detail.key === row.key && state.tiles[DET]) { detail = row; return; }
    var kept = views()[row.key];
    detail = row; detActed = false; state.tiles[DET] = T(row.pane.kind, (how && how.q) || kept || row.pane.q);
    if (!(how && how.auto) && wlApi && wlApi.pick) wlApi.pick(row.key);      // the list's choice too, or its next redraw opens its own (2026-12-23)
    if (how && how.auto && !listMode()) return;      // the list's own choice of a row while Grid is shown: remembered, not drawn
    if (narrow()) {
      // A phone (2026-12-04): the row opens its chart on the chart's own Markets page, set as the row sets it (the
      // issuer against its sector, the deal against its shelf), where every other view of it is a tap away. Back
      // (the browser's, the app's arrow, the edge swipe) returns to the list. It was a chart drawn here, in the
      // list's place, with a bar under it that led to that same page.
      if (how && how.auto) return;
      var k = row.pane.kind, q = (how && how.q) || kept || row.pane.q;
      location.href = k === 'macro' ? (row.url || '/macro/index.html') : KINDS[k].path + (q ? '?' + q : '');
      return;
    }
    if (!els[DET]) mkTile(DET);
    show();
  }
  window.addEventListener('message', function (ev) {       // the watchlist as a phone's pane says which row was touched
    if (ev.origin !== location.origin || !ev.data || ev.data.type !== 'ccm-wl-open' || !ev.data.row) return;
    openRow(ev.data.row);
  });
  // a desktop's heading over the chart (what the row is, and its own page) and what was filed lately under it
  function drawDetail() {
    var dh = $('wl-dh'), dev = $('wl-ev'); if (!dh || !dev) return;
    var on = listMode() && !!detail; dh.hidden = !on; drawThreshold(); if (!on) { dev.hidden = true; return; }
    dh.innerHTML = '<div class="wl-dn"><span class="wl-dk"></span><h2></h2></div><span class="ws-sp"></span>' +
      (views()[detail.key] ? '<button type="button" class="wl-dvr" id="wl-dvr" title="Go back to the chart this row starts with">Your view \u00b7 <b>Default view</b></button>' : '') +
      '<a class="wl-dgo" target="_top">Open its page \u203a</a>';
    var vr = $('wl-dvr'); if (vr) vr.addEventListener('click', function () { var row = detail; keepView(row.key, null); openRow(row); });
    dh.querySelector('.wl-dk').textContent = detail.kindLabel || ''; dh.querySelector('h2').textContent = detail.title;
    dh.querySelector('a').href = detail.url || '#';
    var key = detail.key, skey = detail.skey || detail.key, tick = detail.ticker, kind = detail.kind;
    if (kind === 'benchmark' || kind === 'macro') { dev.hidden = true; return; }
    var fill = function (ev) {
      if (!detail || detail.key !== key) return;
      var rows = (ev.events || []).filter(function (e) { return kind === 'issuer' ? e.ticker === tick : e.key === skey; }).slice(0, 6);
      dev.hidden = !rows.length; if (!rows.length) return;
      var MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
      dev.innerHTML = '<h3>Recent</h3><ul></ul>';
      rows.forEach(function (e) {
        var li = document.createElement('li'), d = document.createElement('span'), t = document.createElement('span');
        d.className = 'wl-ed'; d.textContent = MON[+e.date.slice(5, 7) - 1] + ' ' + (+e.date.slice(8, 10));
        t.className = 'wl-et'; t.innerHTML = '<b></b> <span></span><small></small>';
        t.querySelector('b').textContent = (e.ticker || '') + (e.series ? ' ' + e.series : ''); t.querySelector('span').textContent = e.title || ''; t.querySelector('small').textContent = e.detail || '';
        li.appendChild(d); li.appendChild(t); dev.querySelector('ul').appendChild(li);
      });
    };
    if (EVENTS) fill(EVENTS);
    else fetch('/abs/performance/data/events.json').then(function (r) { return r.ok ? r.json() : { events: [] }; }).then(function (j) { EVENTS = j; fill(j); }).catch(function () { dev.hidden = true; });
  }
  // ── a deal's threshold on its chart (stage 4). The row's rule is the star's store's (watch.js); here it is a strip
  //    over the chart, with the value to type, and a line the chart's own page draws at it, with a handle to drag
  //    (the kit's reference line: the page is told the rule, and says when the handle has been let go). ──
  var LONG = { dq30: '30+ day delinquency', dq60: '60+ day delinquency', cnl: 'cumulative net loss', factor: 'pool factor', gl: 'total gain/loss',
               anl: 'annualized net loss', repo: 'the repossession rate', co: 'the charge-off rate', pay: 'the payment rate', excess: 'excess spread', 'yield': 'yield' };
  var CHARTM = { cnl: 'cnl_ratio', dq60: 'dq_60plus_pct', dq30: 'dq_30plus_pct', repo: 'repo_rate' };
  var CARDCM = { co: 'charge_off_rate', dq30: 'dq_30plus', pay: 'payment_rate', 'yield': 'portfolio_yield', excess: 'excess_3mo' };      // a card chart's names (2026-12-05: a trust's level has its line)
  function chartOf(metric, row) { return ((row && row.pane && row.pane.kind === 'card') ? CARDCM : CHARTM)[metric]; }
  var thT = null;
  // a deal's threshold, and (when a row has a level of its own, migration 0007) an issuer's, a sector's or a trust's
  function ruleNow() { return listMode() && detail && wlApi && (detail.kind === 'deal' || (wlApi.levels && wlApi.levels())) ? wlApi.rule(detail.key) : null; }
  function tellLine() { var e = els[DET]; if (!e || !e.frame) return; try { e.frame.contentWindow.postMessage({ type: 'ccm-refline', rule: ruleNow(), kind: detail ? detail.kind : null }, location.origin); } catch (x) {} }
  function drawThreshold() {
    var dh = $('wl-dh'); if (!dh) return;
    var th = $('wl-th'), rule = ruleNow();
    if (!th) { th = document.createElement('div'); th.className = 'wl-th'; th.id = 'wl-th'; th.hidden = true; dh.parentNode.insertBefore(th, dh.nextSibling); }
    var was = !th.hidden; th.hidden = !rule;
    if (rule) {
      var key = detail.key, fac = rule.fmt === 'fac', it = wlApi.item(key), cur = it && it.m && it.m[rule.metric], now = cur && cur.v != null ? (fac ? (+cur.v).toFixed(3) : (cur.v * 100).toFixed(2) + '%') : '';
      var sig = key + '|' + rule.metric + '|' + rule.op + '|' + rule.value;
      if (th.dataset.sig !== sig && document.activeElement !== th.querySelector('input')) {
        th.dataset.sig = sig;
        th.innerHTML = '<i class="wl-thl" aria-hidden="true"></i><label for="wl-thv"><b>Threshold</b> \u00b7 email me when ' + (LONG[rule.metric] || rule.metric) + ' is ' + (rule.op === 'below' ? 'below' : 'above') + '</label>' +
          '<span class="wl-thf"><input id="wl-thv" type="number" step="any" inputmode="decimal"><span>' + (fac ? '' : '%') + '</span></span>' +
          (now ? '<em>Now ' + now + '</em>' : '') + (chartOf(rule.metric, detail) ? '' : '<em>Not drawn on a chart</em>') + '<span class="ws-sp"></span><button type="button" class="wl-thx">Remove</button>';
        var inp = th.querySelector('input'); inp.value = fac ? rule.value : (+rule.value).toFixed(2);
        var save = function () { clearTimeout(thT); var v = parseFloat(inp.value), r = wlApi.rule(key); if (isNaN(v) || !r || +r.value === v) return; th.dataset.sig = key + '|' + r.metric + '|' + r.op + '|' + v; wlApi.setRule(key, Object.assign({}, r, { value: v })); tellLine(); };
        inp.addEventListener('input', function () { clearTimeout(thT); thT = setTimeout(save, 700); }); inp.addEventListener('change', save);
        th.querySelector('.wl-thx').addEventListener('click', function () { wlApi.setRule(key, null); drawThreshold(); });
      }
    } else th.dataset.sig = '';
    if (was !== !th.hidden) { fitOne(); window.dispatchEvent(new Event('resize')); }
    tellLine();
  }
  // the chart's handle was let go at a value: that is the rule now
  window.addEventListener('message', function (ev) {
    if (ev.origin !== location.origin || !ev.data || ev.data.type !== 'ccm-refline-set' || !els[DET] || !els[DET].frame || els[DET].frame.contentWindow !== ev.source) return;
    var r = ruleNow(), v = +ev.data.value; if (!r || !isFinite(v)) return;
    wlApi.setRule(detail.key, Object.assign({}, r, { value: v })); drawThreshold();
  });
  // "Show it on the chart", from the row's sheet: the row opens on the deal's own curve of the figure the rule is on
  function showLine(key) {
    var row = gridRows.filter(function (r) { return r.key === key; })[0], r = wlApi && wlApi.rule(key); if (!row || !r) return;
    if (view !== 'list') setView('list', true);
    var q = row.pane.q, m = chartOf(r.metric, row);
    if (m) { var p = new URLSearchParams(q); p.set('m', m); if (row.kind === 'deal') p.set('view', 'vintage'); q = decodeURIComponent(p.toString()); }      // a deal's line is on its own curve by age
    openRow(row, { q: q });
  }
  function alertsChanged() { for (var i = 0; i < SLOTS; i++) if (els[i] && tileRow[i]) paintBell(els[i], tileRow[i]); drawThreshold(); }
  document.addEventListener('ccm-watch-change', alertsChanged); document.addEventListener('ccm-watch-session', alertsChanged);

  // the two views: the watchlist with a row's chart beside it, or the panes alone
  function setView(v, keep) {
    var was = listMode();
    view = v === 'grid' ? 'grid' : 'list';
    if (keep) { try { localStorage.setItem(VIEW, view); } catch (e) {} }
    var on = listMode();
    $('ws').classList.toggle('ws-listview', on);
    // the list is mounted whenever the rows are the Overview, shown or not: Grid draws from it
    if (wl) { wl.hidden = !on; if (ROWS && !narrow() && window.CCMWatchlist) wlApi = window.CCMWatchlist.mount(wl, { onOpen: openRow, select: true, onRows: function (rows) { gridRows = rows; if (!detMode()) show(); },
                                             onBells: alertsChanged, onLine: showLine }) || wlApi; }
    if (seg) seg.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === view)); });
    if (on !== was) { closePanel(); show(); }
    els.forEach(function (e) { if (e.frame) measure(e); });
  }
  if (seg) seg.addEventListener('click', function (ev) { var b = ev.target.closest ? ev.target.closest('button') : null; if (b) setView(b.dataset.v, true); });
  setView(view);
  window.addEventListener('resize', function () { setView(view); });
  document.addEventListener('pointerdown', act, true); document.addEventListener('keydown', act, true);
  if ($('ws-reset')) $('ws-reset').addEventListener('click', function () {
    try { localStorage.removeItem(MEM); localStorage.removeItem(MINE); } catch (e) {}
    location.replace(HOME ? '/' : '/workspace/');
  });
  mine(); setTimeout(hint, HOME ? 3200 : 1200);      // after the home page's opening has played
  if (ADD) {
    try { history.replaceState(null, '', HOME ? '/' : '/workspace/'); } catch (e) {}
    if (addAsk) askWhich(); else addDone();
  } else if (!BARE) writeAddress(true);   // tidy an address that came with gaps; a bare /workspace/ stays bare
  }
})();
