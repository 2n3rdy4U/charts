/* Consumer Credit Matters — site frame behaviour (src/utils/site_frame.py
 * stamps the frame into every page; this is the little that needs a script).
 * Plain, no build step. */
(function () {
  var rail = document.getElementById('rail');
  var hamburger = document.getElementById('hamburger');
  var backdrop = document.getElementById('nav-backdrop');

  // ── Phone drawer (the rail slides in from the hamburger) ──
  function openDrawer() {
    rail.classList.add('open'); backdrop.classList.add('visible');
    hamburger.classList.add('open'); hamburger.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
  }
  function closeDrawer() {
    rail.classList.remove('open'); backdrop.classList.remove('visible');
    hamburger.classList.remove('open'); hamburger.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }
  if (hamburger && rail && backdrop) {
    hamburger.addEventListener('click', function () { rail.classList.contains('open') ? closeDrawer() : openDrawer(); });
    backdrop.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', function (e) {   // Escape closes the drawer; focus returns to the button
      if (e.key === 'Escape' && rail.classList.contains('open')) { closeDrawer(); hamburger.focus(); }
    });
  }

  // ── Embed mode: this page is a tile of /workspace/ (?embed=1). The frame's chrome is
  //    hidden by style.css; a link out of the tile opens in the whole window, not inside it. ──
  if (/[?&]embed=1(&|$)/.test(location.search)) document.documentElement.classList.add('ccm-embed');
  if (document.documentElement.classList.contains('ccm-embed')) {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (a && !a.target && !/^(#|javascript:)/.test(a.getAttribute('href'))) a.target = '_top';
    }, true);
  }

  // ── Desktop: the rail hides (2026-11-26). The button is made here, not stamped
  //    into each page, so every framed page has it from the publish that carries
  //    this file; a page rendered since also sets the class before it paints
  //    (site_frame._RAIL_EARLY). The choice is this browser's, one key, and the
  //    page works the same when storage is refused. The phone has no rail: its
  //    stylesheet hides the button. A chart page redraws on a window resize, so
  //    one is announced when the content area changes width. ──
  var RAIL_KEY = 'ccm.rail.v1', root = document.documentElement, header = document.getElementById('header');
  if (rail && header) {
    var wasHidden = false;
    try { wasHidden = window.localStorage.getItem(RAIL_KEY) === 'hidden'; } catch (e) {}
    root.classList.toggle('rail-hidden', wasHidden);
    var railBtn = document.createElement('button');
    railBtn.id = 'rail-toggle'; railBtn.type = 'button'; railBtn.setAttribute('aria-controls', 'rail');
    railBtn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M9.5 4.5v15"/></svg>';
    var railLabel = function () {
      var hidden = root.classList.contains('rail-hidden'), text = hidden ? 'Show menu' : 'Hide menu';
      railBtn.setAttribute('aria-expanded', String(!hidden)); railBtn.setAttribute('aria-label', text); railBtn.title = text;
    };
    railBtn.addEventListener('click', function () {
      var hidden = root.classList.toggle('rail-hidden');
      try { if (hidden) window.localStorage.setItem(RAIL_KEY, 'hidden'); else window.localStorage.removeItem(RAIL_KEY); } catch (e) {}
      railLabel();
      window.dispatchEvent(new Event('resize'));
      setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 540);   // and again once the rail has finished sliding
    });
    railLabel();
    header.insertBefore(railBtn, header.querySelector('.brand') || header.firstChild);
  }

  // ── Rail accordion ──
  document.querySelectorAll('#rail .nav-section-header[data-section]').forEach(function (h) {
    h.addEventListener('click', function () {
      var open = !h.classList.contains('open');
      h.classList.toggle('open', open); h.setAttribute('aria-expanded', String(open));
      var items = h.nextElementSibling; if (items) items.classList.toggle('open', open);
    });
  });

  // ── The phone's tab bar: the Markets tab opens a sheet of its pages over the page. It
  //    closes on the tab again, a press outside it, Escape (focus goes back to the tab), or a
  //    choice. The sheet is hidden by visibility, so nothing in it takes the focus while shut;
  //    the classes do the sliding (style.css), this only says open or shut. ──
  // A page stamped before the tab bar existed carries the two rows of pills in its markup, and
  // only the pages a run renders are stamped afresh. Such a page is given the bar here, built
  // from its own pills (the same entries, links and current page), so every page has the bar
  // from the publish that carries this file. style.css keeps the old rows out of sight meanwhile.
  (function () {
    var nav = document.getElementById('mobile-nav');
    if (!nav || document.getElementById('mobile-nav-tabs') || !nav.querySelector('.mobile-nav-pill')) return;
    var ICON = {
      'workspace': '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M4 4.5h7v6.5H4V4.5zm9 0h7v6.5h-7V4.5zM4 13h7v6.5H4V13zm9 0h7v6.5h-7V13z"/>',
      'abs-data': '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M3 13.5h3v4.5H3v-4.5zm4.5-4.5h3v9h-3V9zm4.5-3h3v12h-3V6zm4.5-3h3v15h-3V3z"/>',
      'abs-my-portfolio': '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M12 3.2l2.7 5.6 6.2.8-4.5 4.3 1.2 6.1L12 17.1 6.4 20l1.2-6.1L3.1 9.6l6.2-.8z"/>',
      'newsletter': '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z"/><polyline stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" points="14,2 14,8 20,8"/><line x1="8" y1="13" x2="16" y2="13" stroke-linecap="round" stroke-width="1.8"/><line x1="8" y1="17" x2="16" y2="17" stroke-linecap="round" stroke-width="1.8"/>'
    };
    var ORDER = ['workspace', 'abs-data', 'abs-my-portfolio', 'newsletter'], SHORT = { newsletter: 'Weekly', 'abs-my-portfolio': 'My Portfolio' };
    var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var svg = function (cls, inner) { return '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">' + inner + '</svg>'; };
    var MARKS = svg('mnav-mark mnav-tick', '<polyline stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4" points="5,12.5 10,17.5 19,7.5"/>') + svg('mnav-mark mnav-go', '<polyline stroke-linecap="round" stroke-linejoin="round" stroke-width="2" points="9,18 15,12 9,6"/>');
    var pills = {}, rest = [];
    nav.querySelectorAll('.mobile-nav-pill').forEach(function (p) {
      var id = p.dataset.sectionId, short = p.querySelector('.pill-label-short'), full = p.querySelector('.pill-label-full');
      var e = { id: id, href: p.getAttribute('href'), on: p.classList.contains('active'),
                label: SHORT[id] || (short || full || p).textContent.trim(), name: (full || p).textContent.trim(), group: p.tagName === 'BUTTON' };
      pills[id] = e; if (ORDER.indexOf(id) < 0) rest.push(e);
    });
    var line = function (attr, id, href, label, on) {
      return '<a class="mobile-nav-sub' + (on ? ' active' : '') + '" ' + attr + '="' + esc(id) + '" href="' + esc(href) + '"' + (on ? ' aria-current="page"' : '')
        + '><span>' + esc(label) + '</span>' + MARKS + '</a>';
    };
    var rows = '', tabs = '', sheet = '';
    nav.querySelectorAll('.mobile-nav-sub').forEach(function (a) { rows += line('data-item-id', a.dataset.itemId, a.getAttribute('href'), a.textContent.trim(), a.classList.contains('active')); });
    if (rest.length) rows += '<div class="mnav-sheet-label">Insights</div>';
    rest.forEach(function (e) { if (e.href) rows += line('data-section-id', e.id, e.href, e.name, e.on); });
    ORDER.forEach(function (id) {
      var e = pills[id]; if (!e) return;
      var inner = svg('mnav-icon', ICON[id] || '') + '<span class="mnav-label">' + esc(e.label) + '</span>';
      if (e.group) {
        tabs += '<button type="button" class="mnav-tab' + (e.on ? ' active' : '') + '" data-section-id="' + esc(id) + '" aria-expanded="false" aria-controls="mobile-nav-sheet"'
          + (e.on ? ' aria-current="true"' : '') + '>' + inner + '</button>';
        sheet = '<div class="mnav-shade" id="mobile-nav-shade" aria-hidden="true"></div><div class="mnav-sheet" id="mobile-nav-sheet" role="dialog" aria-label="' + esc(e.name)
          + '" data-section-id="' + esc(id) + '" aria-hidden="true"><div class="mnav-sheet-head">' + esc(e.name) + '</div>' + rows + '</div>';
      } else tabs += '<a class="mnav-tab' + (e.on ? ' active' : '') + '" data-section-id="' + esc(id) + '" href="' + esc(e.href) + '"' + (e.on ? ' aria-current="page"' : '') + '>' + inner + '</a>';
    });
    nav.innerHTML = sheet + '<div id="mobile-nav-tabs">' + tabs + '</div>';
    nav.setAttribute('aria-label', 'Site sections');
  })();
  // ── The rail's foot and the sheet's line (2026-12-23): About, Contact, Disclaimer, Privacy. A page
  //    stamped before then has neither; it takes them here (site_frame.FOOT_LINKS: keep the two alike). ──
  (function () {
    var FOOT_LINKS = [['About', '/about/'], ['Contact', '/contact/'], ['Disclaimer', '/disclaimer/'], ['Privacy', '/privacy/']];
    var links = FOOT_LINKS.map(function (l) { return '<a href="' + l[1] + '">' + l[0] + '</a>'; }).join(' &middot; ');
    var r = document.getElementById('rail');
    if (r && !r.querySelector('.rail-foot')) {
      var menu = document.createElement('div'); menu.className = 'rail-menu';   // the menu in a block of its own, as site_frame stamps it
      while (r.firstChild) menu.appendChild(r.firstChild);
      r.appendChild(menu);
      r.insertAdjacentHTML('beforeend', '<div class="rail-foot"><div class="rail-foot-links">' + links + '</div><div class="rail-foot-pub">&copy; Black Analytics LLC</div></div>');
    }
    var legal = document.querySelector('#mobile-nav-sheet .mnav-sheet-legal');
    if (legal && !legal.querySelector('.mnav-sheet-links')) {
      legal.innerHTML = '<span class="mnav-sheet-links">' + links + '</span>&copy; Black Analytics LLC &middot; For informational purposes only, not investment advice.';
    }
  })();

  // ── Markets by source (2026-12-19). A page rendered before then carries the old Markets
  //    accordion in its markup, and only the pages a run renders are stamped afresh. Such a page
  //    takes the groups from /nav_config.json here (the same config site_frame draws them from),
  //    so the whole site shows one menu from the publish that carries this file. ──
  (function () {
    var head = document.querySelector('#rail .nav-section-header[data-section="abs-data"]');
    var sheet = document.querySelector('#mobile-nav-sheet[data-section-id="abs-data"]');
    var oldSheet = sheet && sheet.querySelector('.mobile-nav-sub[data-item-id]') && !sheet.querySelector('.mnav-src');
    if (!head && !oldSheet) return;
    var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var href = function (u) { return /^(https?:)?\//.test(u) ? u : '/' + u; };
    var BANK = '<svg class="nav-item-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M3 9.5 12 4l9 5.5M4.5 10v8M9.5 10v8M14.5 10v8M19.5 10v8M3 20.5h18"/></svg>';
    fetch('/nav_config.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (cfg) {
      var sec = cfg && (cfg.sections || []).filter(function (x) { return x.id === 'abs-data'; })[0];
      if (!sec || !sec.groups) return;
      var groups = sec.groups.map(function (g) { return { g: g, items: sec.items.filter(function (it) { return it.group === g.id; }) }; })
                             .filter(function (x) { return x.items.length; });
      var label = function (g, cls, sub) {
        return '<div class="' + cls + '"><i class="src-dot src-dot-' + esc(g.id) + '"></i>' + esc(g.label) + ' <span class="' + sub + '">' + esc(g.sub) + '</span></div>';
      };
      if (head) {
        var icons = {}, active = null;
        document.querySelectorAll('#rail .nav-item[data-id]').forEach(function (a) {
          var svg = a.querySelector('svg'); if (svg) icons[a.dataset.id] = svg.outerHTML;
          if (a.classList.contains('active')) active = a.dataset.id;
        });
        var out = '';
        groups.forEach(function (x) {
          out += label(x.g, 'rail-heading rail-src', 'rail-sub') + '<div class="nav-items open grp">';
          x.items.forEach(function (it) {
            var on = it.id === active;
            out += '<a class="nav-item' + (on ? ' active' : '') + '" data-id="' + esc(it.id) + '" href="' + esc(href(it.url)) + '"' + (on ? ' aria-current="page"' : '')
              + '>' + (icons[it.id] || (it.icon === 'bank' ? BANK : '')) + '<span>' + esc(it.label) + '</span></a>';
          });
          out += '</div>';
        });
        var box = head.parentNode, div = document.createElement('div');
        div.className = 'nav-section nav-grouped'; div.dataset.grouped = 'abs-data'; div.innerHTML = out;
        box.parentNode.replaceChild(div, box);
        var now = sec.items.filter(function (it) { return it.id === active; })[0], crumb = document.getElementById('panel-title');
        if (now && crumb) crumb.textContent = now.label;                 // the breadcrumb takes the entry's new name too
      }
      if (oldSheet) {
        var rows = sheet.querySelectorAll('.mobile-nav-sub[data-item-id]'), first = rows[0], on = null;
        var marks = Array.prototype.map.call(first.querySelectorAll('svg'), function (v) { return v.outerHTML; }).join('');
        rows.forEach(function (a) { if (a.classList.contains('active')) on = a.dataset.itemId; });
        var html = '';
        groups.forEach(function (x) {
          html += label(x.g, 'mnav-sheet-label mnav-src', 'mnav-sub');
          x.items.forEach(function (it) {
            var cur = it.id === on;
            html += '<a class="mobile-nav-sub' + (cur ? ' active' : '') + '" data-item-id="' + esc(it.id) + '" href="' + esc(href(it.url)) + '"'
              + (cur ? ' aria-current="page"' : '') + '><span>' + esc(it.label) + '</span>' + marks + '</a>';
          });
        });
        first.insertAdjacentHTML('beforebegin', html);
        rows.forEach(function (a) { a.parentNode.removeChild(a); });
      }
    }).catch(function () {});
  })();
  var mnav = document.getElementById('mobile-nav'), msheet = document.getElementById('mobile-nav-sheet');
  var mtab = mnav && mnav.querySelector('button.mnav-tab'), mshade = document.getElementById('mobile-nav-shade');
  function sheetOpen() { return !!(mnav && mnav.classList.contains('open')); }
  function setSheet(open, refocus) {
    if (!mnav || !msheet || !mtab || open === sheetOpen()) return;
    mnav.classList.toggle('open', open);
    mtab.setAttribute('aria-expanded', String(open));
    msheet.setAttribute('aria-hidden', String(!open));
    if (open) { var cur = msheet.querySelector('.mobile-nav-sub.active') || msheet.querySelector('.mobile-nav-sub'); if (cur) { try { cur.focus({ preventScroll: true }); } catch (e) { cur.focus(); } } }
    else if (refocus) mtab.focus();
  }
  if (mnav && msheet && mtab) {
    mtab.addEventListener('click', function () { setSheet(!sheetOpen(), true); });
    if (mshade) mshade.addEventListener('click', function () { setSheet(false); });
    msheet.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a[href]')) setSheet(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sheetOpen()) setSheet(false, true); });
    // a page restored from the back-forward cache comes back with the sheet as it was left
    window.addEventListener('pageshow', function (e) { if (e.persisted) setSheet(false); });
  }

  // ── Current page, for a page that changes what it shows without leaving
  //    (Build B's Loans | Leases toggle): move the highlight and breadcrumb. ──
  window.ccmFrame = {
    setActive: function (id) {
      var label = '', section = '';
      document.querySelectorAll('#rail [data-id]').forEach(function (a) {
        var on = a.dataset.id === id;
        a.classList.toggle('active', on);
        if (on) { a.setAttribute('aria-current', 'page'); label = a.textContent.trim();
                  var h = a.closest('.nav-section') && a.closest('.nav-section').querySelector('.nav-section-label');
                  section = h ? h.textContent.trim() : ''; }
        else a.removeAttribute('aria-current');
      });
      // the phone's bar: the page's line in the Markets sheet, and the tab that holds it
      var inSheet = false;
      document.querySelectorAll('#mobile-nav .mobile-nav-sub').forEach(function (a) {
        var on = (a.dataset.itemId || a.dataset.sectionId) === id;
        a.classList.toggle('active', on); if (on) { a.setAttribute('aria-current', 'page'); inSheet = inSheet || !!a.dataset.itemId; } else a.removeAttribute('aria-current');
      });
      document.querySelectorAll('#mobile-nav .mnav-tab').forEach(function (t) {
        var on = t.tagName === 'BUTTON' ? inSheet : t.dataset.sectionId === id;
        t.classList.toggle('active', on);
        if (on) t.setAttribute('aria-current', t.tagName === 'BUTTON' ? 'true' : 'page'); else t.removeAttribute('aria-current');
      });
      var t = document.getElementById('panel-title'), s = document.getElementById('panel-section-label');
      if (t && label) t.textContent = label;
      if (s && section) s.textContent = section;
    }
  };

  // ── Welcome page: year in the legal line ──
  var y = document.getElementById('ccm-year'); if (y) y.textContent = String(new Date().getFullYear());

  // The home page's logo assembles once a visit: the mark is set once it has been seen.
  if (document.getElementById('welcome')) { try { sessionStorage.setItem('ccm.intro.v1', '1'); } catch (e) {} }

  // ── The home page's intro on a desktop window (2026-11-28; html.intro-play is set by the
  //    frame's early script, so the cover is there from the first paint). The mark assembles
  //    large on the brand's own colour, the name and the line rise under it, and after a few
  //    seconds the mark shrinks into the header's logo, where the brand always is, as the cover
  //    clears from the page that loaded behind it. A click or a key ends it at once. ──
  (function () {
    var root = document.documentElement; if (!root.classList.contains('intro-play')) return;
    var src = document.querySelector('#welcome .welcome-mark'), logo = document.querySelector('#header .brand-logo');
    if (!src || !logo) { root.classList.remove('intro-play'); return; }
    var o = document.createElement('div'); o.id = 'ccm-intro'; o.setAttribute('aria-hidden', 'true');
    var mark = src.cloneNode(true), words = document.createElement('div');
    words.className = 'ci-words';
    words.innerHTML = '<div class="ci-name">Consumer Credit Matters</div><div class="ci-line">Independent data and analysis.</div>';
    o.appendChild(mark); o.appendChild(words); document.body.appendChild(o);
    root.classList.add('intro-on'); root.classList.remove('intro-play');
    var done = false, timer;
    function land() {
      if (done) return; done = true; clearTimeout(timer); document.removeEventListener('keydown', land);
      // Where the mark sits inside the header's logo image (measured on logo-horizontal-white.png,
      // 4096x1328: the mark is x 404-1564, y 136-1190). The cloned mark is a square box whose
      // drawing (viewBox 1187.3x1080) fills its width and is centred in its height.
      var m = mark.getBoundingClientRect(), l = logo.getBoundingClientRect();
      var s = (l.width * 1160 / 4096) / m.width;
      var x = l.left + l.width * 404 / 4096, y = l.top + l.height * 136 / 1328 - s * m.height * (1 - 1080 / 1187.3) / 2;
      mark.style.transform = 'translate(' + (x - m.left) + 'px,' + (y - m.top) + 'px) scale(' + s + ')';
      o.classList.add('ci-out');
      setTimeout(function () { root.classList.remove('intro-on'); setTimeout(function () { o.remove(); }, 320); }, 740);
    }
    timer = setTimeout(land, 2300);          // 1.3s to assemble, the words by 1.5s, under a second to read, 0.7s to land: about 3s in all
    o.addEventListener('click', land); document.addEventListener('keydown', land);
  })();

  // ── A phone's browser: one tip, on the second visit, that the site can sit on the home screen
  //    (2026-11-29). Opened from there it has the whole screen, with none of the browser's bars
  //    over it, which the site cannot move. Shown once, on the first page of the second visit
  //    (a visit is a browser session), and never again whether it is closed or left: a reader
  //    who wants it has seen how, and one who does not is not asked twice. Not in the home-screen
  //    app itself, not inside a pane, not to a reader who dismissed My Portfolio's own line
  //    (web/js/my_portfolio.js, the same advice, key ccm.a2hs.v1), and not on that page. ──
  (function () {
    if (window.self !== window.top || document.documentElement.classList.contains('ccm-embed')) return;
    var ua = navigator.userAgent || '', phone = /iPhone|iPad|iPod/.test(ua) ? 'ios' : /Android/.test(ua) ? 'android' : null;
    if (!phone || /^\/abs\/my-portfolio\//.test(location.pathname)) return;
    if (window.navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)) return;
    var visits = 0, first = false;
    try {
      visits = parseInt(localStorage.getItem('ccm.visits.v1') || '0', 10) || 0;
      if (!sessionStorage.getItem('ccm.visit.v1')) { sessionStorage.setItem('ccm.visit.v1', '1'); visits++; first = true; localStorage.setItem('ccm.visits.v1', String(visits)); }
      if (visits < 2 || !first || localStorage.getItem('ccm.a2hs.tip.v1') || localStorage.getItem('ccm.a2hs.v1') === '1') return;
      localStorage.setItem('ccm.a2hs.tip.v1', '1');
    } catch (e) { return; }                 // no storage (a private window): it could not be shown once only, so it is not shown
    var show = function () {
      var t = document.createElement('div'); t.id = 'ccm-a2hs'; t.setAttribute('role', 'status');
      t.innerHTML = '<span><b>Use it as an app.</b> ' + (phone === 'ios' ? 'Tap <b>Share</b>, then <b>Add to Home Screen</b>' : 'Open the browser menu, then <b>Add to Home screen</b>')
                  + ': the site opens full screen, without the browser’s bars.</span><button type="button" aria-label="Close this tip">×</button>';
      t.querySelector('button').addEventListener('click', function () { t.remove(); });
      document.body.appendChild(t);
    };
    if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
  })();

  // ── A page that comes back to the foreground checks for a newer site (2026-11-28) ──
  // A phone's home-screen app resumes the screen it held, and a mobile browser restores a tab
  // from a snapshot: neither asks the server, so after a publish they went on showing the old
  // pages. Each publish that changes anything writes /version.json (site_assets.py). The page
  // notes the value when it loads; when it is shown again and the value has moved on, it
  // reloads itself, once for that version. It never reloads under a reader's hands: not while
  // a field holds text or has the focus, not with a controls sheet open, not on My Portfolio
  // (a reader fetching a sign-in code from Mail comes back to the same screen), and never
  // inside a tile (the page around it reloads). At most one check a minute. Only on the live
  // site (https): a page served from a folder, as the page tests and the publish gates serve
  // them, has no version file, and the request for one would be a 404 in their logs.
  (function () {
    if (window.self !== window.top || !window.fetch) return;
    if (location.protocol !== 'https:' && !window.ccmVersionCheck) return;
    var seen = null, last = 0, KEY = 'ccm.reloaded.v1';
    function read() {
      return fetch('/version.json?t=' + Date.now(), { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { return d && d.v ? String(d.v) : null; })
        .catch(function () { return null; });
    }
    function busy() {
      if (/^\/abs\/my-portfolio\//.test(location.pathname) || document.documentElement.classList.contains('ctl-open')) return true;
      var a = document.activeElement;
      if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return true;
      var f = document.querySelectorAll('input[type="text"], input[type="search"], input[type="email"], input:not([type]), textarea');
      for (var i = 0; i < f.length; i++) if (f[i].value) return true;
      return false;
    }
    function check() {
      if (document.visibilityState !== 'visible' || Date.now() - last < 60000) return;
      last = Date.now();
      read().then(function (v) {
        if (!v) return;
        if (seen === null) { seen = v; return; }
        if (v === seen || busy()) return;
        try { if (sessionStorage.getItem(KEY) === v) return; sessionStorage.setItem(KEY, v); } catch (e) {}
        location.reload();
      });
    }
    read().then(function (v) { seen = v; });
    document.addEventListener('visibilitychange', check);
    window.addEventListener('pageshow', function (ev) { if (ev.persisted) { last = 0; check(); } });
  })();

  // ── Back, in the home-screen app (2026-12-03) ──
  // A browser has a back button; the home-screen app has none, so a reader two pages in had only
  // the tab bar. In the app, on any page but the home page, the header starts with a back arrow
  // that goes where the browser's would. Not drawn in a browser (it has its own), on the home
  // page, in a tile, or when there is nowhere to go back to.
  (function () {
    var app = false; try { app = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches; } catch (e) {}
    var top = false; try { top = window === window.top; } catch (e) {}
    var home = /^\/(index\.html|workspace\/(index\.html)?)?$/.test(location.pathname);
    var header = document.getElementById('header'), brand = header && header.querySelector('.brand');
    if (!app || !top || home || !brand || window.history.length < 2 || document.getElementById('ccm-back')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'ccm-back'; b.setAttribute('aria-label', 'Back');
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15,5 8,12 15,19"/></svg>';
    b.addEventListener('click', function () { window.history.back(); });
    header.insertBefore(b, brand);
  })();
})();
