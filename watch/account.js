/* ─────────────────────────────────────────────────────────────────
   The account, from any page (docs/watchlist-design.md, stage 4, 2026-12-02).
   Until then these lived on the My Portfolio page. Three sheets, one element:

     CCMAccount.signIn({pending})   the sign-in form, "check your email", the code
     CCMAccount.alerts({...})       one row's emails: a bell opens it
     CCMAccount.open()              the account: its alerts, how often, sign out

   and the header's button ("Sign in" / "Account"), drawn when accounts are on
   (/watch/alerts.json). The store and every call to the project are watch.js's
   (window.CCMWatch); this file is the screens. A phone draws each sheet from the
   foot of the screen; a desktop draws the bell's beside the bell, the account's
   under the header button and the sign-in in the middle.

   The alerts are the three the sender knows (docs/alerts-design.md):
     New filings   a deal or card trust reports (items.email_on)
     Threshold     a figure crosses a value, judged on each filing (items.rule)
     New deals     an issuer files a deal (items.email_on on the issuer's row)
   The table has one email switch per row, so a threshold is sent with the row's
   filings on: the sheet says so and offers Threshold only then.
   ───────────────────────────────────────────────────────────────── */
(function () {
  "use strict";
  if (window.CCMAccount) return;
  var FEED = "/abs/performance/data/watch.json", PEND = "ccm.alert.pending", FLASH = "ccm.account.flash";
  // The one sign-up (roadmap 4.0a): /watch/alerts.json says "signup": "open" from the cutover. The sheet is then
  // open to everyone and a new address that uses it is a newsletter subscriber too (watch.js: W.signIn). SUB is
  // the Subscribe page's note that the reader asked for the newsletter there (signup.js), read where a link lands.
  var signup = false, SUB = "ccm.signup.pending";
  var RULE = { loan: ["dq30", "dq60", "cnl", "factor"], lease: ["dq30", "dq60", "gl", "factor"], card: ["dq30", "co", "pay", "excess"] };
  // the figures' names in the sheet, short as the list's rows say them (2026-12-05: "30+ DQ", not "30+ day delinquency")
  var LONG = { dq30: "30+ DQ", dq60: "60+ DQ", cnl: "CNL", factor: "Pool factor", anl: "Ann. net loss",
               repo: "Repos", gl: "Gain/loss", co: "Charge-offs", pay: "Payment rate", excess: "Excess spread", "yield": "Yield" };
  var INVITED = "Sign-in is by invitation for now. Email hello@consumercreditmatters.com if you'd like one.";
  var BELL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="b" d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15z"/><path d="M10 21h4"/></svg>';
  var PERSON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.500" r="3.700"/><path d="M4.500 20c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500"/></svg>';
  function W() { return window.CCMWatch; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function phone() { return window.innerWidth < 900; }
  function toast(m) { var w = W(); if (w && w.toast) w.toast(m); }
  function nameOf(it) { return it.kind === "deal" && it.series ? it.ticker + " " + it.series : it.kind === "trust" ? it.ticker : it.name || it.key; }
  function groupOf(it) { return it.kind === "trust" ? "card" : it.ac || "loan"; }
  function fmtDate(iso) { var d = new Date(String(iso).slice(0, 10) + "T12:00:00"); return isNaN(d) ? "" : d.toLocaleDateString("en-US", { month: "short", year: "numeric" }); }

  // ── the feed: what a figure is called and where it stands (one fetch a visit) ──
  var feedP = null;
  function feed() {
    if (!feedP) feedP = fetch(FEED + "?t=" + Math.floor(Date.now() / 36e5)).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (f) { var by = {}; (f.items || []).forEach(function (it) { by[it.key] = it; }); return { metrics: f.metrics || {}, by: by }; })
      .catch(function () { feedP = null; return { metrics: {}, by: {} }; });
    return feedP;
  }
  function ruleText(rule, metrics) {
    var m = metrics[rule.metric] || {}, fac = (rule.fmt || m.fmt) === "fac";
    var n = LONG[rule.metric] || m.label || rule.metric;
    return (/[A-Z]{2}/.test(n) ? n : n.toLowerCase()) + " " + rule.op + " " + (fac ? rule.value : (+rule.value).toFixed(2) + "%");
  }

  // ── the one sheet ────────────────────────────────────────────────
  var el = null, scrim = null, opener = null, onClose = null, mode = "";
  function build() {
    if (el) return;
    scrim = document.createElement("div"); scrim.className = "ac-scrim"; scrim.hidden = true;
    el = document.createElement("div"); el.className = "ac-sheet"; el.id = "ccm-ac"; el.hidden = true; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.tabIndex = -1;
    document.body.appendChild(scrim); document.body.appendChild(el);
    scrim.addEventListener("click", function () { close(); });
    el.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.stopPropagation(); close(); return; }
      if (e.key !== "Tab") return;
      var f = el.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled])'); if (!f.length) return;
      var a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    });
    el.addEventListener("click", clicked); el.addEventListener("submit", submitted); el.addEventListener("change", changedInput); el.addEventListener("input", typed);
    window.addEventListener("resize", function () { if (el && !el.hidden) place(); });
  }
  var anchor = null;
  // A phone's keyboard covers the foot of the screen without moving it: the layout viewport stays, the visual one
  // shrinks. The sheet rides above the keyboard and is no taller than what is left, and the field in hand is in view.
  function inApp() { try { return window.navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches; } catch (e) { return false; } }
  function lift() {
    if (!el) return;
    var vv = window.visualViewport;
    if (el.hidden || !phone() || !vv) { el.style.bottom = el.style.maxHeight = ""; return; }
    var gap = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
    el.style.bottom = gap ? gap + "px" : "";
    el.style.maxHeight = gap ? Math.max(180, Math.round(vv.height - 10)) + "px" : "";
    var f = document.activeElement;
    if (gap && f && el.contains(f) && f.scrollIntoView && /^(INPUT|SELECT|TEXTAREA)$/.test(f.tagName)) try { f.scrollIntoView({ block: "nearest" }); } catch (e) {}
  }
  if (window.visualViewport) { window.visualViewport.addEventListener("resize", lift); window.visualViewport.addEventListener("scroll", lift); }
  function place() {
    el.classList.toggle("ac-foot", phone()); lift();
    el.style.left = el.style.top = el.style.right = ""; el.classList.remove("ac-side", "ac-under", "ac-mid");
    if (phone()) return;
    var w = el.offsetWidth, h = el.offsetHeight;
    if (mode === "side" && anchor) {
      var top = Math.max(70, Math.min(window.innerHeight - h - 16, anchor.top - 18)), left = anchor.right + 12;
      if (left + w > window.innerWidth - 12) left = Math.max(12, anchor.left - w - 12);
      el.classList.add("ac-side"); el.style.left = left + "px"; el.style.top = top + "px"; el.style.setProperty("--ar", Math.max(14, Math.min(h - 26, anchor.top + anchor.height / 2 - top - 6)) + "px");
      el.classList.toggle("ac-flip", left < anchor.left);
    } else if (mode === "under" && anchor) {
      el.classList.add("ac-under"); el.style.left = Math.max(12, Math.min(window.innerWidth - w - 12, anchor.right - w + 14)) + "px"; el.style.top = (anchor.bottom + 12) + "px";
    } else { el.classList.add("ac-mid"); el.style.left = Math.max(12, (window.innerWidth - w) / 2) + "px"; el.style.top = Math.max(70, (window.innerHeight - h) / 2 - 20) + "px"; }
  }
  function show(html, opts) {
    build(); opts = opts || {};
    if (el.hidden) opener = document.activeElement;
    mode = opts.mode || "mid"; anchor = opts.rect || null; onClose = opts.onClose || onClose;
    el.setAttribute("aria-label", opts.label || "Account");
    el.innerHTML = html; el.hidden = false; scrim.hidden = false; scrim.classList.toggle("ac-clear", !phone() && mode !== "mid");
    document.documentElement.classList.add("ac-open"); place();
    var f = opts.focus && el.querySelector(opts.focus); (f || el).focus({ preventScroll: true });
  }
  function close() {
    if (!el || el.hidden) return;
    flushRule();
    el.hidden = scrim.hidden = true; el.innerHTML = ""; document.documentElement.classList.remove("ac-open"); clearInterval(auth.again); view = null; resumed = false;
    lift();
    // the focus goes back where it came from: the caller says where (a bell the list has since redrawn), else what held it
    var done = onClose; onClose = null; if (done) try { done(); } catch (e) {}
    else if (opener && opener.focus && document.contains(opener)) try { opener.focus({ preventScroll: true }); } catch (e) {}
    opener = null;
  }
  var HEAD = function (title, sub) { return '<div class="ac-h"><h2>' + title + (sub ? "<small>" + sub + "</small>" : "") + '</h2><button type="button" class="ac-x" data-ac="close" aria-label="Close">×</button></div>'; };
  var SW = function (name, on, label, off) { return '<button type="button" class="ac-sw' + (on ? " on" : "") + '" role="switch" aria-checked="' + (on ? "true" : "false") + '" data-sw="' + name + '" aria-label="' + esc(label) + '"' + (off ? " disabled" : "") + "></button>"; };

  // ── a row's emails ───────────────────────────────────────────────
  // ctx: {W: the store the list reads (a phone's list is a pane with its own), item: what to add
  // when the row is not on the account yet, it: the feed's row, metrics, onLine: show the threshold on the chart}
  var view = null, ctx = null, draft = null, saveT = null;
  function state() {
    var w = ctx.W, k = ctx.item.key, rule = w.rule(k), on = w.has(k) && w.emailOn(k);
    return { on: on, rule: on || ctx.free ? rule : null, kept: rule };      // free: the threshold is the row's own, with or without its bell (0007)
  }
  function ensureOn() {      // the row is on the account with its email on; false when the account is full
    var w = ctx.W, k = ctx.item.key;
    if (!w.has(k)) {
      if (!w.add(ctx.item, { email: true })) { capNote(); return false; }
      announce(); return true;
    }
    if (!w.emailOn(k)) { w.setEmail(k, true); announce(); }
    return true;
  }
  function capNote() {
    var w = ctx.W, lim = w.limits, iss = ctx.item.kind === "issuer";
    toast(iss ? "Your account follows " + lim.issuers + " issuers. Remove one from your watchlist to add this one."
              : "Your account holds " + lim.deals + " deals and trusts. Remove one from your watchlist to add this one.");
  }
  function announce() { if (ctx && ctx.onChange) try { ctx.onChange(); } catch (e) {} }
  function drawAlerts(focus) {
    var it = ctx.it || ctx.item, st = state(), iss = ctx.item.kind === "issuer";
    var title = "Email me about " + esc(nameOf(ctx.item)), sub = iss ? "Issuer · " + (ctx.item.ac === "lease" ? "auto lease" : "auto loan") : esc(ctx.item.kind === "deal" ? ctx.item.name || "" : "Card trust");
    var html = HEAD(title, sub);
    // the row's one switch (none on a row that cannot have a bell: a sector's line), then its threshold where it can have one
    var showRule = ctx.free ? !!ctx.opts : !(ctx.copy && ctx.copy.only) && !iss;
    // first, a switch the list asks for (an issuer's row: its new deals, which are the issuer's New deals row; watchlist.js)
    // (a shortcut, not a switch: once made, the New deals row's own bell turns that email on and off; 2026-12-06)
    if (ctx.extra) {
      var xs = ctx.extra.state();
      html += xs === "none"
        ? '<div class="ac-row ac-deals"><div><b>New deals</b><small>Email with PSR when filed. Adds its own row.</small></div><button type="button" class="ac-btn ac-add" data-ac="deals">+ Add</button></div>'
        : '<div class="ac-row ac-deals ac-kept' + (xs === "on" ? "" : " ac-kept-off") + '"><div><b>New deals</b><small>' + (xs === "on" ? "On, in its own row on your list." : "In its own row on your list. Its bell turns the email on.") + "</small></div></div>";
    }
    if (ctx.nobell) { /* a threshold alone */ }
    else if (ctx.copy && ctx.copy.only) {
      html += '<div class="ac-row"><div><b>' + esc(ctx.copy.b) + "</b><small>" + esc(ctx.copy.small) + "</small></div>" + SW("on", st.on, ctx.copy.b) + "</div>";
    } else if (iss) {
      html += '<div class="ac-row"><div><b>New deals</b><small>Email with PSR when filed</small></div>' + SW("on", st.on, "New deals") + "</div>";
    } else {
      html += '<div class="ac-row"><div><b>New filings</b><small>Email upon filing</small></div>' + SW("on", st.on, "New filings") + "</div>";
    }
    if (showRule) {
      var opts = (ctx.opts && ctx.opts.length ? ctx.opts : null) || RULE[groupOf(ctx.item)] || RULE.loan, have = (ctx.it && ctx.it.m) || {}, waiting = !Object.keys(have).length;
      if (!waiting) opts = opts.filter(function (k) { return have[k]; });
      var r = draft || st.kept || { metric: opts[0], op: "above", value: "" }, m = ctx.metrics[r.metric] || {}, fac = m.fmt === "fac";
      var open = !!draft || !!st.rule;
      html += '<div class="ac-row' + ((ctx.free || st.on) ? "" : " ac-off") + '"><div><b>Threshold</b>';
      if (!(ctx.free || st.on)) html += "<small>Email when a figure crosses your level; turn New filings on first.</small>";
      else if (!open) html += "<small>Email when a figure crosses your level.</small>";
      else {
        var cur = have[r.metric], now = cur && cur.v != null ? (fac ? (+cur.v).toFixed(3) : (cur.v * 100).toFixed(2) + "%") : "";
        html += '<small id="ac-when">An email when</small><form class="ac-rule" id="ac-rule" novalidate aria-labelledby="ac-when">' +
          '<select name="metric" aria-label="Figure">' + opts.map(function (k) { return '<option value="' + k + '"' + (k === r.metric ? " selected" : "") + ">" + esc(LONG[k] || (ctx.metrics[k] || {}).label || k) + "</option>"; }).join("") + "</select>" +
          '<select name="op" aria-label="Direction"><option value="above"' + (r.op === "above" ? " selected" : "") + '>is above</option><option value="below"' + (r.op === "below" ? " selected" : "") + ">is below</option></select>" +
          '<span class="ac-val"><input name="value" type="number" step="any" inputmode="decimal" aria-label="Value" value="' + esc(r.value === "" || fac || draft ? r.value : (+r.value).toFixed(2)) + '" required><i data-unit>' + (fac ? "" : "%") + "</i></span></form>" +
          '<p class="ac-hint">Checked on each new filing.' + (now ? " Now " + now + (cur.d ? " (" + esc(fmtDate(cur.d)) + ")" : "") + "." : waiting ? " It applies from the deal's first report." : "") +
          ' <span class="ac-saved" id="ac-saved" role="status">' + (st.rule && !draft ? "Saved." : "") + "</span>" +
          (ctx.onLine && st.rule ? '<br><button type="button" class="ac-link" data-ac="line">Show it on the chart ›</button>' : "") + "</p>";
      }
      html += "</div>" + SW("rule", open && (ctx.free || st.on), "Threshold", !(ctx.free || st.on)) + "</div>";
    }
    html += '<div class="ac-f"><span>Only when it happens. Never more than one email a day</span><button type="button" class="ac-btn ac-btn-quiet" data-ac="close">Done</button></div>';
    show(html, { mode: "side", rect: ctx.rect, label: "Email alerts for " + nameOf(ctx.item), focus: focus || ".ac-sw", onClose: ctx.onClose });
    view = "alerts";
  }
  function readRule() {
    var f = el && el.querySelector("#ac-rule"); if (!f) return null;
    var v = parseFloat(f.value.value), metric = f.metric.value;
    return { metric: metric, op: f.op.value, value: isNaN(v) ? "" : v, fmt: (ctx.metrics[metric] || {}).fmt || "pct" };
  }
  function flushRule() {      // a typed value is the rule: saved as it settles, and on the way out
    clearTimeout(saveT); saveT = null;
    if (view !== "alerts" || !ctx) return;
    var r = readRule(); if (!r || r.value === "") return;
    var was = ctx.W.rule(ctx.item.key);
    if (was && was.metric === r.metric && was.op === r.op && +was.value === +r.value) { draft = null; return; }
    if (!ctx.free && !ensureOn()) return;          // the item's rule goes with its filings; a row's own level does not
    ctx.W.setRule(ctx.item.key, r); draft = null; announce();
    var s = el.querySelector("#ac-saved"); if (s) s.textContent = "Saved.";
    var hint = el.querySelector(".ac-hint");      // a threshold just made can be seen on the chart: the way there appears with it
    if (hint && ctx.onLine && !hint.querySelector("[data-ac=line]")) { hint.insertAdjacentHTML("beforeend", '<br><button type="button" class="ac-link" data-ac="line">Show it on the chart ›</button>'); place(); }
  }
  function alerts(o) {
    var w = o.W || W(); if (!w) return;
    if (!w.account) { signIn({ pending: { item: o.item } }); return; }
    feed().then(function (f) {
      ctx = { extra: o.extra || null, copy: o.copy || null, free: !!o.free, opts: o.opts || null, nobell: !!o.nobell, W: w, item: o.item, it: o.it || f.by[o.item.key] || null, metrics: f.metrics, rect: o.rect || null, onLine: o.onLine || null, onChange: o.onChange || null, onClose: o.onClose || null };
      draft = null;
      if (o.turnOn && !ctx.nobell) ensureOn();          // an empty bell's first tap: the row's own email goes on, and the sheet opens to add to it
      drawAlerts();
    });
  }

  // ── sign-in: the form, check your email, the code, an expired link ──
  var auth = { email: "", first: "", last: "", again: null, pending: null };
  function pendingLine() {
    var p = auth.pending;
    if (p && p.level) return '<div class="ac-kept">' + BELL + "<span>Once you're in, set a level on <b>" + esc(p.level.name || "this row") + "</b> and get an email when it is crossed.</span></div>";
    if (!p || !p.item) return "";
    var what = p.item.kind === "issuer" ? "New deals" : "New filings";
    return '<div class="ac-kept">' + BELL + "<span><b>" + what + "</b> from <b>" + esc(nameOf(p.item)) + "</b> is switched on as soon as you're in.</span></div>";
  }
  function drawAuth(stateName) {
    var html;
    if (stateName === "form") {
      var bell = !!auth.pending;
      html = (!signup ? HEAD("Sign in to get email alerts", "By invitation for now, open to everyone soon. Invited? Sign in below.")
              : bell ? HEAD("Sign in to get email alerts", "New here? The same form subscribes you. No password.")
                     : HEAD("Sign in or subscribe", "One form for both. No password: we email you a link.")) + pendingLine() +
        '<form class="ac-form" id="ac-form" novalidate>' +
        '<div class="full"><label for="ac-email">Email</label><input id="ac-email" name="email" type="email" autocomplete="email" inputmode="email" placeholder="you@example.com" required value="' + esc(auth.email) + '"></div>' +
        '<div><label for="ac-first">First name</label><input id="ac-first" name="first" type="text" autocomplete="given-name" required value="' + esc(auth.first) + '"></div>' +
        '<div><label for="ac-last">Last name</label><input id="ac-last" name="last" type="text" autocomplete="family-name" required value="' + esc(auth.last) + '"></div>' +
        '<p class="ac-err full" id="ac-err" role="alert" hidden></p>' +
        '<div class="full"><button type="submit" class="ac-btn ac-btn-primary ac-wide" id="ac-send">' + (signup ? "Email me a link" : "Email me a sign-in link") + "</button></div></form>" +
        '<p class="ac-small">' + (!signup ? "One message a day at most. Your alerts are kept on the account, so they follow you to any device. We hold your name and email address, nothing else."
                                  : bell ? "One alert email a day at most. New here? This also subscribes you to CCM Weekly, one email each Monday; unsubscribe with one click."
                                         : "New here? This also subscribes you to CCM Weekly, one email each Monday; unsubscribe with one click. We hold your name and email address, nothing else.") +
        ' <a class="ac-link" href="/privacy/">Privacy ›</a></p>';
      show(html, { mode: "mid", label: "Sign in", focus: "#ac-email" });
    } else if (stateName === "check") {
      // One email, two ways in, both always offered (2026-12-03): the link, or the six-digit code typed here. The code
      // was behind a line about "another device", which a reader in the home-screen app (same phone, its own storage:
      // the link opens the phone's browser and signs THAT in, never the app) had no reason to tap. In the app the
      // code is the only way, so it is said first and its first box has the focus.
      var app = inApp();
      html = HEAD("Check your email") +
        '<p class="ac-p">We sent a sign-in email to <b class="ac-addr">' + esc(auth.email) + "</b>. " +
        (app ? "<b>Type the six-digit code from it here.</b> The link in that email opens your browser, not this app.</p>"
             : "<b>Open the link in it and you're in</b>, or type its six-digit code here.</p>") +
        '<form class="ac-form" id="ac-code-form" novalidate><div class="full"><label for="ac-c1">The six-digit code from the email</label><div class="ac-code" id="ac-codebox">' +
        [1, 2, 3, 4, 5, 6].map(function (i) { return '<input id="ac-c' + i + '" inputmode="numeric" pattern="[0-9]*" maxlength="1" autocomplete="' + (i === 1 ? "one-time-code" : "off") + '" aria-label="Digit ' + i + '">'; }).join("") + "</div></div>" +
        '<div class="full"><button type="submit" class="ac-btn ac-btn-primary" id="ac-verify">Sign in with the code</button></div></form>' +
        '<p class="ac-err ac-p" id="ac-err" role="alert" hidden></p>' +
        '<p class="ac-p ac-wait" id="ac-again">Didn\'t get it? Check your spam folder. You can send again in <b id="ac-secs">30</b>s.</p>' +
        '<p class="ac-small">The link and the code work once, for 15 minutes. <button type="button" class="ac-link" data-ac="form">Wrong address? Start over.</button></p>';
      show(html, { mode: "mid", label: "Check your email", focus: app ? "#ac-c1" : ".ac-x" });
      var n = 30; clearInterval(auth.again);
      auth.again = setInterval(function () {
        n--; var s = document.getElementById("ac-secs"), box = document.getElementById("ac-again"); if (!box) { clearInterval(auth.again); return; }
        if (n <= 0) { clearInterval(auth.again); box.innerHTML = 'Didn\'t get it? Check your spam folder, or <button type="button" class="ac-link" data-ac="again">send again</button>.'; } else if (s) s.textContent = n;
      }, 1000);
    } else {
      html = HEAD("That sign-in link has expired") + '<p class="ac-p">Links work once, for 15 minutes.</p>' +
        '<div class="ac-form"><div class="full"><button type="button" class="ac-btn ac-btn-primary" data-ac="form">Send me a new link</button></div></div>';
      show(html, { mode: "mid", label: "Sign-in link expired", focus: "[data-ac=form]" });
    }
    view = "auth:" + stateName;
  }
  function authError(msg, field) {
    var e = document.getElementById("ac-err"); if (!e) return; e.textContent = msg; e.hidden = !msg;
    if (field) { field.setAttribute("aria-invalid", "true"); field.focus(); }
    place();
  }
  function sendLink(again) {
    var w = W(), btn = document.getElementById("ac-send") || document.getElementById("ac-verify"); if (btn) btn.disabled = true;
    try { if (auth.pending && auth.pending.item) localStorage.setItem(PEND, JSON.stringify({ item: auth.pending.item, at: Date.now() })); else localStorage.removeItem(PEND); } catch (e) {}
    return (again ? Promise.resolve(true) : w.canRegister(auth.email)).then(function (may) {
      if (!may) { if (btn) btn.disabled = false; authError(INVITED, document.getElementById("ac-email")); return; }
      return w.signIn({ email: auth.email, first_name: auth.first, last_name: auth.last }).then(function () {
        drawAuth("check"); if (again) toast("Sent again.");
      }, function (e) {
        if (btn) btn.disabled = false;
        if (again) { authError(e.reason === "rate" ? "We just sent a link to that address. Give it a minute, then try again." : "Couldn't send the link. Try again in a moment."); return; }
        authError(e.reason === "email" ? "That doesn't look like an email address." : e.reason === "rate" ? "We just sent a link to that address. Give it a minute, then try again."
                  : e.reason === "invited" ? INVITED : "Couldn't send the link. Try again in a moment.", e.reason === "email" || e.reason === "invited" ? document.getElementById("ac-email") : null);
      });
    });
  }
  function verifyCode() {
    var boxes = el.querySelectorAll("#ac-codebox input"), code = Array.prototype.map.call(boxes, function (i) { return i.value; }).join("");
    if (code.length < 6) { authError("Type all six digits of the code.", boxes[0]); return; }
    var btn = document.getElementById("ac-verify"); btn.disabled = true;
    W().verify({ email: auth.email, token: code }).then(function (res) { close(); landed(res); }, function (e) {
      btn.disabled = false; Array.prototype.forEach.call(boxes, function (i) { i.value = ""; });
      authError(e.reason === "expired" ? "That code didn't match. Check the newest email; each request sends a new one." : "Couldn't check the code. Try again in a moment.", boxes[0]);
    });
  }
  function signIn(o) {
    var w = W(); if (!w || !w.available) { toast("This browser is not storing site data, so it cannot hold a sign-in."); return; }
    auth.pending = (o && o.pending) || null;
    drawAuth((o && o.state) || "form");
  }
  // Signed in: what the browser held is on the account, and the alert the reader asked for is on.
  function landed(res) {
    var w = W(), p = null, said = "", me = w.account && String(w.account.first_name || "").trim(), hi = "You're signed in" + (me ? ", " + me : "") + ".";
    try { p = JSON.parse(localStorage.getItem(PEND) || "null"); localStorage.removeItem(PEND); } catch (e) {}
    if (p && p.item && Date.now() - (p.at || 0) < 864e5) {
      var ok = w.has(p.item.key) ? (w.setEmail(p.item.key, true), true) : w.add(p.item, { email: true });
      said = ok ? hi + " Email is on for " + nameOf(p.item) + "." : hi + " Your account is full, so " + nameOf(p.item) + " was not added.";
    }
    var l = (res && res.left) || {}, left = (l.deals || 0) + (l.issuers || 0);
    // asked for on the Subscribe page, the link opened elsewhere (a returning reader's sign-in email lands on the
    // home page): an account whose newsletter was off has it on again
    var sub = null; try { sub = JSON.parse(localStorage.getItem(SUB) || "null"); localStorage.removeItem(SUB); } catch (e) {}
    var page = window.CCMSignup && window.CCMSignup.landed ? window.CCMSignup : null;
    if (!page && signup && sub && Date.now() - (sub.at || 0) < 864e5 && w.account && !w.account.newsletter) {
      w.setAccount({ newsletter: true }).catch(function () {});
      if (!said) said = hi + " CCM Weekly is on again; the next issue arrives Monday morning.";
    }
    var note = said ? said.slice(hi.length + 1) : "";
    if (!said) said = hi + " Tap a bell on your watchlist to get email.";
    if (left) { var over = left + " from this browser didn't fit on the account and " + (left === 1 ? "is" : "are") + " still saved here."; said += " " + over; note += (note ? " " : "") + over; }
    // the Subscribe page says it in its own card (signup.js); everywhere else it is the toast
    if (page) page.landed({ note: note, asked: !!sub }); else toast(said);
    paintButton();
    document.dispatchEvent(new CustomEvent("ccm-watch-change", { detail: { account: true } }));
  }

  // ── the account ──────────────────────────────────────────────────
  var editing = "", emailSent = "", resumed = false;   // resumed: the alerts were just turned back on (said until the sheet closes)
  function drawAccount(focus) {
    var w = W(), a = w.account; if (!a) return;
    feed().then(function (f) {
      if (!w.account) return;
      var rows = w.list().filter(function (x) { return w.emailOn(x.key); }).map(function (x) {
        var it = Object.assign({}, f.by[x.key] || {}, x, f.by[x.key] ? { name: f.by[x.key].name, ticker: f.by[x.key].ticker, series: f.by[x.key].series, kind: f.by[x.key].kind } : {});
        var rule = w.rule(x.key), what = it.kind === "issuer" ? "New deals" : "New filings" + (rule ? " · Threshold: " + ruleText(rule, f.metrics) : "");
        return '<li><div><b>' + esc(it.kind === "issuer" ? it.name || nameOf(it) : nameOf(it)) + "</b><small>" + esc(what) + '</small></div><button type="button" class="ac-bell on" data-off="' + esc(x.key) + '" aria-label="Turn off email for ' + esc(nameOf(it)) + '" title="Turn off">' + BELL + "</button></li>";
      });
      var paused = a.status === "unsubscribed";          // the unsubscribe link in an alert email: nothing is sent, the alerts are kept
      var html = HEAD("Account", esc(a.label || "")) +
        '<div class="ac-sec">' +
        (editing === "name" ? '<form class="ac-edit" id="ac-name"><input name="first" aria-label="First name" value="' + esc(a.first_name) + '" required><input name="last" aria-label="Last name" value="' + esc(a.last_name) + '" required><button type="submit" class="ac-btn">Save</button><button type="button" class="ac-btn ac-btn-quiet" data-ac="edit-cancel">Cancel</button></form>'
                            : '<div class="ac-field"><span>' + esc((a.first_name || "") + " " + (a.last_name || "")) + '</span><button type="button" class="ac-link" data-ac="edit-name">Edit</button></div>') +
        (editing === "email" ? '<form class="ac-edit" id="ac-newmail"><input name="email" type="email" inputmode="email" autocomplete="email" aria-label="New email address" placeholder="new@example.com" required><button type="submit" class="ac-btn">Send the link</button><button type="button" class="ac-btn ac-btn-quiet" data-ac="edit-cancel">Cancel</button></form>'
                             : '<div class="ac-field"><span>' + esc(a.email) + (emailSent ? "<small>We sent a link to " + esc(emailSent) + " and one to this address. The change takes effect when both are opened.</small>" : "") + '</span><button type="button" class="ac-link" data-ac="edit-email">Change</button></div>') +
        "</div>" +
        '<h3 class="ac-h3">Your alerts<span>' + (rows.length ? rows.length + (paused ? " paused" : " on") : "") + "</span></h3>" +
        (paused ? '<div class="ac-paused"><b>Alert emails are off</b><span>You unsubscribed from all alerts, so nothing is being sent. Your watchlist and the alerts below are kept.</span>' +
                  '<button type="button" class="ac-btn ac-btn-primary" data-ac="resume">Turn alert emails back on</button></div>'
                : resumed ? '<div class="ac-kept ac-resumed" role="status"><span><b>Alert emails are back on.</b> You\'ll hear from us the next time something on your watchlist changes.</span></div>' : "") +
        (rows.length ? '<ul class="ac-list' + (paused ? " ac-dim" : "") + '">' + rows.join("") + "</ul>" : '<p class="ac-p ac-none">None yet. Tap a bell on your watchlist to get an email about a deal, a card trust or an issuer.</p>') +
        '<h3 class="ac-h3">How often</h3>' +
        '<label class="ac-radio"><input type="radio" name="cad" value="daily"' + (a.cadence === "daily" ? " checked" : "") + "><span><b>As it happens</b><small>One message a day at most, after the day's filings are published.</small></span></label>" +
        '<label class="ac-radio"><input type="radio" name="cad" value="monthly"' + (a.cadence === "monthly" ? " checked" : "") + "><span><b>Monthly digest</b><small>One message at the start of each month, with the month before.</small></span></label>" +
        '<div class="ac-f"><button type="button" class="ac-link" data-ac="signout">Sign out</button><button type="button" class="ac-link ac-danger" data-ac="delete">Delete my account…</button></div>';
      show(html, { mode: "under", rect: buttonRect(), label: "Account", focus: focus || ".ac-x" });
      view = "account";
    });
  }
  function drawDelete() {
    var w = W(), all = w.list(), n = all.length, mail = all.filter(function (x) { return w.emailOn(x.key); }).length;
    show(HEAD("Delete your account?") +
      '<p class="ac-p">This removes your email address and name, the ' + n + " " + (n === 1 ? "row" : "rows") + " of your watchlist held on the account, your " + mail + " " + (mail === 1 ? "alert" : "alerts") +
      ", and the record of what we sent you. No more email from us. It can't be undone, but you can sign up again any time.</p>" +
      '<p class="ac-small">The watchlist saved in this browser stays as it was before you signed in.</p>' +
      '<div class="ac-f"><button type="button" class="ac-btn" data-ac="keep">Keep my account</button><button type="button" class="ac-btn ac-btn-danger" data-ac="delete-confirm">Delete my account</button></div>',
      { mode: "under", rect: buttonRect(), label: "Delete your account?", focus: "[data-ac=keep]" });
    view = "delete";
  }
  function open() { var w = W(); if (!w) return; if (!w.account) { signIn({}); return; } editing = ""; w.reload && w.reload(); drawAccount(); }
  function saved(p) { return p.then(function () { toast("Saved."); }, function () { toast("Couldn't save that change. Try again in a moment."); }); }

  // ── what the sheet's controls do ─────────────────────────────────
  function clicked(e) {
    var sw = e.target.closest("[data-sw]"), b = e.target.closest("[data-ac]"), off = e.target.closest("[data-off]"), w = W();
    if (off) { w.setEmail(off.dataset.off, false); document.dispatchEvent(new CustomEvent("ccm-watch-change", { detail: { key: off.dataset.off } })); drawAccount(".ac-x"); return; }
    if (sw && view === "alerts") {
      var k = ctx.item.key, st = state(), cw = ctx.W;
      if (sw.dataset.sw === "on") {
        clearTimeout(saveT); draft = null;
        if (st.on) { cw.setEmail(k, false); announce(); } else if (!ensureOn()) return;
        drawAlerts('[data-sw="on"]');
      } else {
        if (st.rule || draft) { clearTimeout(saveT); draft = null; if (st.rule) { cw.setRule(k, null); announce(); } drawAlerts('[data-sw="rule"]'); }
        else { draft = cw.rule(k) || { metric: (ctx.opts || RULE[groupOf(ctx.item)] || RULE.loan).filter(function (m) { return !ctx.it || !ctx.it.m || !Object.keys(ctx.it.m).length || ctx.it.m[m]; })[0], op: "above", value: "" }; drawAlerts('#ac-rule input[name="value"]'); }
      }
      return;
    }
    if (!b) return;
    var what = b.dataset.ac;
    if (what === "close") close();
    else if (what === "deals" && ctx && ctx.extra) { ctx.extra.add(); drawAlerts(".ac-f [data-ac=close]"); }
    else if (what === "line") { flushRule(); var go = ctx.onLine; onClose = null; close(); if (go) go(); }
    else if (what === "form") drawAuth("form");
    else if (what === "again") sendLink(true);
    else if (what === "code") { document.getElementById("ac-c1").focus(); }
    else if (what === "edit-name") { editing = "name"; drawAccount('#ac-name input'); }
    else if (what === "edit-email") { editing = "email"; drawAccount('#ac-newmail input'); }
    else if (what === "edit-cancel") { editing = ""; drawAccount(".ac-x"); }
    else if (what === "signout") { close(); w.signOut(); toast("Signed out. Your watchlist in this browser is as it was."); paintButton(); }
    else if (what === "resume") {
      b.disabled = true;
      w.resumeAlerts().then(function () { resumed = true; drawAccount(".ac-x"); },
                            function () { b.disabled = false; toast("Couldn't turn your alert emails back on. Try again in a moment."); });
    }
    else if (what === "delete") drawDelete();
    else if (what === "keep") drawAccount("[data-ac=delete]");
    else if (what === "delete-confirm") {
      b.disabled = true;
      w.deleteAccount().then(function () { close(); paintButton(); toast("Your account is deleted. The watchlist saved in this browser is as it was before you signed in."); },
                             function () { b.disabled = false; toast("Couldn't delete the account. Try again in a moment."); });
    }
  }
  function submitted(e) {
    var f = e.target, w = W(); e.preventDefault();
    if (f.id === "ac-form") {
      auth.email = f.email.value.trim(); auth.first = f.first.value.trim(); auth.last = f.last.value.trim();
      ["ac-email", "ac-first", "ac-last"].forEach(function (id) { document.getElementById(id).removeAttribute("aria-invalid"); });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(auth.email)) { authError("That doesn't look like an email address.", f.email); return; }
      if (!auth.first) { authError("Please tell us your name.", f.first); return; }
      if (!auth.last) { authError("Please tell us your name.", f.last); return; }
      authError(""); sendLink(false);
    } else if (f.id === "ac-code-form") verifyCode();
    else if (f.id === "ac-rule") { flushRule(); drawAlerts('#ac-rule input[name="value"]'); }
    else if (f.id === "ac-name") {
      var first = f.first.value.trim(), last = f.last.value.trim();
      if (!first || !last) { toast("Please tell us your name."); return; }
      saved(w.setAccount({ first_name: first, last_name: last })).then(function () { editing = ""; drawAccount(".ac-x"); });
    } else if (f.id === "ac-newmail") {
      var addr = f.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) { toast("That doesn't look like an email address."); return; }
      if (addr.toLowerCase() === (w.account.email || "").toLowerCase()) { toast("That is already your address."); return; }
      f.querySelector("button[type=submit]").disabled = true;
      w.changeEmail(addr).then(function () { emailSent = addr; editing = ""; drawAccount(".ac-x"); },
                               function (err) { toast(err.status === 429 ? "We just sent a link to that address. Give it a minute, then try again." : "Couldn't send the link. Try again in a moment."); editing = ""; drawAccount(".ac-x"); });
    }
  }
  function changedInput(e) {
    var t = e.target;
    if (t.name === "cad") { saved(W().setAccount({ cadence: t.value })); return; }
    if (t.form && t.form.id === "ac-rule") {
      if (t.name === "metric") { var u = t.form.querySelector("[data-unit]"); if (u) u.textContent = (ctx.metrics[t.value] || {}).fmt === "fac" ? "" : "%"; }
      draft = readRule(); flushRule(); if (t.name !== "value") drawAlerts('#ac-rule select[name="' + t.name + '"]');
    }
  }
  function typed(e) {
    var i = e.target;
    if (i.form && i.form.id === "ac-rule" && i.name === "value") {
      draft = readRule(); var s = el.querySelector("#ac-saved"); if (s) s.textContent = "";
      clearTimeout(saveT); saveT = setTimeout(flushRule, 900); return;
    }
    if (!i.closest || !i.closest("#ac-codebox")) return;
    var v = i.value.replace(/\D/g, ""), boxes = el.querySelectorAll("#ac-codebox input"), at = Array.prototype.indexOf.call(boxes, i);
    if (v.length > 1) { v.split("").forEach(function (d, j) { if (boxes[at + j]) boxes[at + j].value = d; }); boxes[Math.min(at + v.length, 5)].focus(); if (at + v.length >= 6) verifyCode(); return; }
    i.value = v;
    if (v && boxes[at + 1]) boxes[at + 1].focus(); else if (v && at === 5) verifyCode();
  }
  document.addEventListener("keydown", function (e) {
    var i = e.target; if (e.key !== "Backspace" || !i.closest || !i.closest("#ac-codebox") || i.value) return;
    var p = i.previousElementSibling; if (p) p.focus();
  });

  // ── the header's button ──────────────────────────────────────────
  var btn = null, accounts = false;
  function buttonRect() { var r = btn && btn.getBoundingClientRect(); return r && r.width ? r : { top: 56, bottom: 56, left: window.innerWidth - 60, right: window.innerWidth - 16, width: 44, height: 0 }; }
  function paintButton() {
    btn = document.getElementById("ccm-acct"); var w = W(); if (!btn) return;
    btn.hidden = !accounts || !w || !w.available;
    var a = w && w.account, lab = btn.querySelector("span");
    if (!btn.firstChild || !btn.querySelector("svg")) btn.innerHTML = PERSON + "<span></span>", lab = btn.querySelector("span");
    // signed in, the button is the reader's own: the first name beside the figure, and on a phone (no room for a
    // word) the initial in a filled disc where the bare figure was
    var first = a ? String(a.first_name || "").trim() : "";
    lab.textContent = a ? first || "Account" : "Sign in";
    if (first) btn.setAttribute("data-ini", first.charAt(0).toUpperCase()); else btn.removeAttribute("data-ini");
    btn.setAttribute("aria-label", a ? "Your account" + (first ? ", " + first : "") : "Sign in for email alerts");
    btn.classList.toggle("in", !!a);
    // a reader who has just signed in is known from here on: the header's Subscribe goes now, not at the next page (the frame's early script marks later loads)
    if (a) document.documentElement.classList.add("ccm-subscriber");
  }
  function flash() { try { var m = sessionStorage.getItem(FLASH); if (m) { sessionStorage.removeItem(FLASH); toast(m); } } catch (e) {} }
  function init() {
    var w = W(); if (!w) return;
    // Only the page itself reads the account at load. A chart tile or the list's pane is a document of its own
    // over the same stored copy; when each of them fetched the account too, one whose answer was already on its
    // way when the reader turned a bell on wrote the older state over the newer (2026-12-04: in Grid the row
    // was dropped and came back at the foot of the list, its bell off, about one time in three).
    var isTop = function () { try { return window === window.top; } catch (e) { return false; } };
    btn = document.getElementById("ccm-acct");
    if (btn) btn.addEventListener("click", function () { if (el && !el.hidden && (view === "account" || view === "delete")) close(); else open(); });
    w.config().then(function (cfg) {
      accounts = !!cfg; signup = !!(cfg && cfg.signup); paintButton(); flash();
      if (!accounts) return;
      if (w.landing && w.landingType === "email_change") {
        w.landing.then(function (res) { emailSent = ""; toast(res.pending ? "One more step: open the link we sent to the other address and the change takes effect." : "Your email address is now " + (w.account ? w.account.email : res.changed) + ". Alerts go there from now on."); paintButton(); },
                       function (e) { toast(e.reason === "expired" ? "That link has expired. Links work once, for 15 minutes; ask for the change again in your account." : "Couldn't confirm the address. Try the link again in a moment."); });
      } else if (w.landing) {
        w.landing.then(function (res) { landed(res); }, function (e) { if (e.reason === "expired") signIn({ state: "expired" }); else toast("Couldn't sign you in. Try the link again in a moment, or ask for a new one."); });
      } else if (w.account && isTop()) w.sync().then(function () {       // a tile or a pane reads the page's copy: see isTop
        // the account, already open on the browser's copy ("#settings"), is drawn again from the tables: an
        // unsubscribe made from an email is news to this browser. Not over a field being edited.
        if (el && !el.hidden && view === "account" && !editing) drawAccount(".ac-x");
      }).catch(function () {});
      if ((location.hash === "#account" || location.hash === "#settings") && !w.landing) {
        try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
        if (w.account) open(); else signIn({});
      }
    });
    document.addEventListener("ccm-watch-session", function (e) {
      var d = e.detail || {}; paintButton();
      if (!d.signedIn && d.why === "expired") toast("Your session ended. Sign in again to keep getting email alerts; your watchlist is still here.");
      if (!d.signedIn && el && !el.hidden && view !== null && String(view).indexOf("auth") !== 0) close();
    });
  }
  window.CCMAccount = { signIn: signIn, alerts: alerts, open: open, close: close, ruleText: ruleText, feed: feed, BELL: BELL,
                        get isOpen() { return !!el && !el.hidden; } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
