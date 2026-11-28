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

  // ── Phone pills: an accordion pill shows or hides its row of items ──
  document.querySelectorAll('#mobile-nav button.mobile-nav-pill').forEach(function (p) {
    p.addEventListener('click', function () {
      var row = document.querySelector('.mobile-nav-items[data-section-id="' + p.dataset.sectionId + '"]');
      if (!row) return;
      var show = row.hidden; row.hidden = !show; p.setAttribute('aria-expanded', String(show));
    });
  });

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
      document.querySelectorAll('#mobile-nav .mobile-nav-sub').forEach(function (a) { a.classList.toggle('active', a.dataset.itemId === id); });
      var t = document.getElementById('panel-title'), s = document.getElementById('panel-section-label');
      if (t && label) t.textContent = label;
      if (s && section) s.textContent = section;
    }
  };

  // ── Welcome page: year in the legal line ──
  var y = document.getElementById('ccm-year'); if (y) y.textContent = String(new Date().getFullYear());

  // ── Welcome page: the My Portfolio row says what this browser or account holds.
  //    watch.js (deferred, after this file) defines CCMWatch before DOMContentLoaded. ──
  var note = document.getElementById('home-portfolio-note');
  function portfolioNote() {
    var W = window.CCMWatch; if (!note || !W || !W.available) return;
    var d = 0, i = 0;
    W.list().forEach(function (w) { if (w.kind === 'issuer') i++; else d++; });
    if (!d && !i) { note.textContent = W.account ? 'Signed in · nothing watched yet' : 'The deals you watch and the issuers you follow'; return; }
    var parts = [];
    if (d) parts.push(d + (d === 1 ? ' deal' : ' deals'));
    if (i) parts.push(i + (i === 1 ? ' issuer' : ' issuers'));
    note.textContent = (W.account ? 'Signed in · ' : '') + parts.join(', ');
  }
  // The header's star is drawn for a reader who has a portfolio (the frame's early script sets
  // html.ccm-has-portfolio from storage before the first paint; this keeps it in step).
  function hasPortfolio() {
    var W = window.CCMWatch; if (!W || !W.available) return;
    document.documentElement.classList.toggle('ccm-has-portfolio', !!(W.account || W.list().length));
  }
  document.addEventListener('DOMContentLoaded', hasPortfolio);
  document.addEventListener('ccm-watch-change', hasPortfolio);
  document.addEventListener('ccm-watch-session', hasPortfolio);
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
  if (note) {
    document.addEventListener('DOMContentLoaded', portfolioNote);
    document.addEventListener('ccm-watch-change', portfolioNote);
    document.addEventListener('ccm-watch-session', portfolioNote);
  }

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
})();
