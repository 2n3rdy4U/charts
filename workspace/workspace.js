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
  // On the home page the Overview is the desktop's view only: a phone keeps the simple home and
  // loads no chart. The charts are built once, when a window wide enough first shows them.
  var HOME = !!document.getElementById('welcome');
  var narrowQ = '(max-width: 900px), (orientation: landscape) and (max-height: 500px)';
  if (HOME && window.matchMedia(narrowQ).matches) {
    var later = function () { if (!window.matchMedia(narrowQ).matches) { window.removeEventListener('resize', later); boot(); } };
    window.addEventListener('resize', later); return;
  }
  boot();
  function boot() {
  var KINDS = {
    perf: { path: '/abs/performance/index.html' },
    card: { path: '/abs/credit-card/index.html' },
    macro: { path: '/macro/tile.html' },      // the pane's page: the catalogue inline, each series fetched as drawn (2026-11-29)
    deals: { path: '/workspace/deals.html' }      // a list, not a chart: the newest deals and their presale reports
  };
  // What the tile's menu offers; each starts from a view worth opening.
  var TYPES = [
    { id: 'loan',  label: 'Auto Loan',   kind: 'perf', q: 'ac=loan&sel=ALL,SDART,TAOT,CAOT&m=dq_60plus_pct&view=calendar' },
    { id: 'lease', label: 'Auto Lease',  kind: 'perf', q: 'ac=lease&sel=ALL-LEASE,NALT,GMALT&m=dq_60plus_pct&view=calendar' },
    { id: 'card',  label: 'Credit Card', kind: 'card', q: 'sel=ALL,CHAIT,COMET,SYNIT' },
    { id: 'macro', label: 'Macro',       kind: 'macro', q: 'cat=Labor+Market&series=UNRATE' },
    { id: 'deals', label: 'New deals',   kind: 'deals', q: '' }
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
    state.tiles.forEach(function (t, i) { if (t) parts.push('t' + (i + 1) + '=' + t.kind + (t.q ? ';' + clean(t.q) : '')); });
    return '/workspace/?' + parts.join('&');     // the Overview's own address, wherever it is shown
  }
  // The browser remembers the reader's last arrangement (2026-11-28) and a bare address opens on
  // it. An address that names its charts (a shared link) shows the sender's and is not
  // remembered: the reader's own arrangement is still there at the bare address.
  var MEM = 'ccm.overview.v1';
  // a short line at the foot of the screen, for what "Add to Overview" did
  function note(text) {
    var t = document.getElementById('ws-note');
    if (!t) { t = document.createElement('div'); t.id = 'ws-note'; t.className = 'ws-note'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); document.body.appendChild(t); }
    t.textContent = text; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('show'); }, 3600);
  }
  function recall() { try { return parse(localStorage.getItem(MEM) || ''); } catch (e) { return { n: 0, tiles: [] }; } }
  function writeAddress(tidy) {
    var a = address();
    if (!HOME) { try { history.replaceState(null, '', a); } catch (e) {} }     // the home page's address stays "/"
    if (!tidy && BARE) { try { localStorage.setItem(MEM, a.split('?')[1]); } catch (e) {} }
  }

  // ── state: what the address says, else the four-chart set (two abreast on a small window; a phone
  //    shows one at a time, so its switcher carries all four) ──
  var given = parse(location.search), BARE = !given.n && !given.tiles.length;
  if (BARE) given = recall();
  var state = { n: given.n || (!narrow() && window.innerWidth < 1100 ? 2 : 4), tiles: [], cur: 0, max: -1 };
  for (var i = 0; i < MAX; i++) state.tiles[i] = given.tiles[i] || DEFAULT[i];

  var typeOf = function (t) { return t.kind === 'macro' ? 'macro' : t.kind === 'deals' ? 'deals' : t.kind === 'card' ? 'card' : (/(^|&)ac=lease(&|$)/.test(t.q) ? 'lease' : 'loan'); };
  var labelOf = function (t) { return TYPES.filter(function (x) { return x.id === typeOf(t); })[0].label; };
  var srcOf = function (t) { return KINDS[t.kind].path + '?' + (t.q ? t.q + '&' : '') + 'embed=1'; };

  // ── tiles ──
  var els = [];
  function build() {
    grid.innerHTML = ''; els = [];
    for (var i = 0; i < MAX; i++) (function (i) {
      var tile = document.createElement('section'); tile.className = 'ws-tile'; tile.setAttribute('aria-label', 'Chart ' + (i + 1));
      var head = document.createElement('div'); head.className = 'ws-tile-head';
      var sel = document.createElement('select'); sel.className = 'ws-sel'; sel.setAttribute('aria-label', 'Chart ' + (i + 1) + ' shows');
      TYPES.forEach(function (x) { var o = document.createElement('option'); o.value = x.id; o.textContent = x.label; sel.appendChild(o); });
      sel.addEventListener('change', function () {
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
      var shut = dot('ws-shut', 'Close this chart', X, function () { closeTile(i); });
      var grow = dot('ws-grow', 'Show this chart alone', OUT, function () { closePanel(); state.max = state.max === i ? -1 : i; show(); });
      var dots = document.createElement('div'); dots.className = 'ws-dots'; dots.appendChild(shut); dots.appendChild(grow);
      // The tile's own top row (2026-11-28): the dots at its left, the menu at its right, the page
      // under it. They used to lie over the page's title, which was indented to clear them; now
      // every tile's title starts at the tile's left edge and the tiles' plots line up. With no
      // dots to show (one chart, or a phone) there is no row: the menu lies over the title's
      // right end, as before (workspace.css, .ws-nodots and the narrow rules).
      var top = document.createElement('div'); top.className = 'ws-tile-top';
      head.appendChild(sel); top.appendChild(dots); top.appendChild(head); tile.appendChild(top);
      grid.appendChild(tile);
      els.push({ tile: tile, sel: sel, grow: grow, shut: shut, frame: null, loaded: '' });
    })(i);
  }
  function solo(e) { try { e.frame.contentDocument.documentElement.classList.toggle('ws-solo', state.n < 2 || narrow()); } catch (x) {} }   // no dots: the title takes the corner
  function load(i) {              // (re)load a tile's page; an iframe is made only for a tile that is shown
    var e = els[i], t = state.tiles[i];
    e.sel.value = typeOf(t);
    if (!e.frame) {
      e.frame = document.createElement('iframe'); e.frame.title = 'Chart ' + (i + 1) + ': ' + labelOf(t);
      e.frame.addEventListener('load', function () { solo(e); });
      e.tile.appendChild(e.frame);
    }
    e.frame.title = 'Chart ' + (i + 1) + ': ' + labelOf(t);
    e.loaded = srcOf(t); e.frame.src = e.loaded;
  }
  function show() {
    var one = narrow();
    if (state.max >= state.n || one) state.max = -1;
    var alone = state.max >= 0;
    grid.setAttribute('data-n', String(alone ? 1 : state.n));
    if (state.cur >= state.n) state.cur = 0;
    els.forEach(function (e, i) {
      var on = one ? i === state.cur : alone ? i === state.max : i < state.n;
      e.grow.hidden = state.n < 2 || one; e.shut.hidden = state.n < 2; e.tile.classList.toggle('ws-nodots', state.n < 2); solo(e);
      e.grow.classList.toggle('on', alone); e.grow.title = alone ? 'Show all ' + state.n + ' charts' : 'Show this chart alone'; e.grow.setAttribute('aria-label', e.grow.title);
      e.tile.hidden = !on;
      if (on && !e.frame) load(i);
    });
    $('ws-n').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.n === state.n)); });
    placeCopy(); drawTabs(); fitOne();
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
  function barH() {
    var b = document.getElementById('mobile-nav'); if (!b) return 0;
    var r = b.getBoundingClientRect();
    return r.height > 0 && r.width >= window.innerWidth - 2 && r.height < window.innerHeight / 2 ? Math.round(r.height) : 0;
  }
  function fitOne() {
    if (!narrow()) { grid.style.removeProperty('--one'); return; }
    var sc = document.getElementById('main'), at = (sc && sc.scrollTop) || window.scrollY || 0;
    // the row of dots under the chart is part of the first screen
    grid.style.setProperty('--one', Math.max(360, Math.round(window.innerHeight - barH() - (grid.getBoundingClientRect().top + at) - 10 - (tabs.offsetHeight || 40))) + 'px');
  }
  function closeTile(i) {         // the chart leaves; those after it move up; its settings wait at the end for "Charts"
    if (state.n < 2) return;
    closePanel(); state.max = -1;
    state.tiles.push(state.tiles.splice(i, 1)[0]); state.n--;
    if (state.cur >= state.n) state.cur = state.n - 1;
    els.forEach(function (e, j) { if (e.frame && e.loaded !== srcOf(state.tiles[j])) load(j); });
    show(); writeAddress();
  }
  // A phone's switcher, under the chart: a dot per chart (the chart's own title and menu say what
  // it is), a plus while there is room for another, and Remove for the one on screen. The dots
  // took the place of a row of named pills that ran off the screen's right edge (2026-11-28).
  function drawTabs() {
    tabs.innerHTML = '';
    var mk = function (cls, label, html, fn) {
      var b = document.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = html;
      b.setAttribute('aria-label', label); b.title = label; b.addEventListener('click', fn); tabs.appendChild(b); return b;
    };
    for (var i = 0; i < state.n; i++) (function (i) {
      mk('ws-pip', 'Chart ' + (i + 1) + ' of ' + state.n + ': ' + labelOf(state.tiles[i]), '<i></i>',
         function () { closePanel(); state.cur = i; show(); }).setAttribute('aria-pressed', String(i === state.cur));
    })(i);
    if (state.n < MAX) mk('ws-pip ws-more', 'Add a chart', '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M6 2v8M2 6h8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
                          function () { closePanel(); state.n++; state.cur = state.n - 1; show(); writeAddress(); });
    if (state.n > 1) mk('ws-drop', 'Remove this chart', 'Remove', function () { closeTile(state.cur); });
  }

  // ── a tile's controls panel. A frame cannot draw outside itself, so the tile's frame is
  //    enlarged over its neighbour (rightward, and to the grid's height; a tile at the right
  //    edge keeps its frame and the chart gives the panel its right side) and
  //    the page inside is told where its chart sits in the larger frame (the kit's ccmTileBox).
  //    One panel at a time. It stays until the reader closes it (the gear, Done or Escape). ──
  var PANEL = 310, PAD = 10, openAt = -1, shade = null, letGo = null, letGoT = null;
  var SLIDE = 380, EASE = 'cubic-bezier(.4, 0, .2, 1)';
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
      // A phone: the frame grows downward by the sheet's height and the tile is brought to the top
      // of the screen, so the chart stays whole above its controls (it used to lose its lower half).
      var screenH = window.innerHeight - barH();          // the sheet is inside the tile's frame, so it ends above the tab bar
      var sheet = Math.round(Math.max(screenH * 0.4, screenH - h - 4));
      e.frame.style.height = (h + sheet) + 'px';
      e.tile.scrollIntoView({ block: 'start' });
      openAt = i; boxTo(i, { x: 0, y: 0, w: w, h: h, side: 'bottom', pw: w, ph: sheet }); return;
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

  // ── a tile's settings changed: remember them and keep the address in step ──
  window.addEventListener('message', function (ev) {
    if (ev.origin !== location.origin || !ev.data || ev.data.type !== 'ccm-tile-state') return;
    for (var i = 0; i < els.length; i++) {
      if (els[i].frame && els[i].frame.contentWindow === ev.source) {
        var kind = Object.keys(KINDS).filter(function (k) { return KINDS[k].path.replace(/index\.html$/, '') === String(ev.data.path || '').replace(/index\.html$/, ''); })[0];
        if (!kind) return;
        var q = clean(ev.data.search).split(';').join('&');
        if (state.tiles[i].kind === kind && clean(state.tiles[i].q) === clean(q)) return;   // the page restating what it was given: a bare address stays bare
        state.tiles[i] = T(kind, q);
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
  var wasNarrow = narrow(), rz, lastW = window.innerWidth;
  window.addEventListener('resize', function () {
    // a phone's browser bar sliding away is a resize too: only a change of width is a new layout
    if (narrow() && wasNarrow && window.innerWidth === lastW) return;
    lastW = window.innerWidth; clearTimeout(rz); closePanel(); rz = setTimeout(function () { if (narrow() !== wasNarrow) { wasNarrow = narrow(); show(); } else fitOne(); }, 150); });

  // "Add to Overview" from a chart page (roadmap 3.8): /workspace/?add=<kind;k=v;...>, the same
  // form as a pane in the address. It joins the reader's own arrangement (remembered, else the
  // default): shown already, it is only brought forward; with room, it becomes the next pane;
  // with four, it takes the last pane's place and says which. The arrangement is remembered and
  // the address goes back to the bare /workspace/, so a reload does not add it again.
  var ADD = (function () {
    var m = /(?:^|[?&])add=([^&]*)/.exec(location.search); if (!m) return null;
    var v; try { v = decodeURIComponent(m[1]); } catch (e) { return null; }
    var bits = v.split(';'), kind = bits.shift();
    return KINDS[kind] ? T(kind, bits.join('&')) : null;
  })();
  var added = -1, addNote = '';
  if (ADD) {
    var same = function (t) { return t && t.kind === ADD.kind && clean(t.q) === clean(ADD.q); };
    for (var j = 0; j < state.n; j++) if (same(state.tiles[j])) added = j;
    if (added >= 0) addNote = 'Already on the Overview';
    else if (state.n < MAX) { state.tiles.splice(state.n, 0, ADD); state.tiles.length = MAX; added = state.n; state.n++; addNote = 'Added to the Overview'; }
    else { added = MAX - 1; addNote = 'Replaced ' + labelOf(state.tiles[added]); state.tiles[added] = ADD; }
    state.cur = added;
  }
  build(); show();
  if (ADD) {
    try { localStorage.setItem(MEM, address().split('?')[1]); } catch (e) {}
    try { history.replaceState(null, '', HOME ? '/' : '/workspace/'); } catch (e) {}
    var e0 = els[added];
    if (e0) { e0.tile.classList.add('ws-added'); setTimeout(function () { e0.tile.classList.remove('ws-added'); }, 2400);
              if (!narrow()) e0.tile.scrollIntoView({ block: 'nearest' }); }
    note(addNote);
  } else if (!BARE) writeAddress(true);   // tidy an address that came with gaps; a bare /workspace/ stays bare
  }
})();
