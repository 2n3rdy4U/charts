/* ─────────────────────────────────────────────────────────────────
   The Subscribe page's form (roadmap 4.0a, mock docs/alerts-mockups/signup.html,
   approved 2026-12-10). One sign-up: the newsletter and the account together.

   The page (src/utils/site_pages.py: signup_html) draws the card's first state;
   this file is its other states, in the same card:

     form    email, first and last name            → the sign-in email is asked for
     check   "Check your email", the six-digit code → the code signs in here
     done    what just happened, and where to go next

   The link in the email comes back to this page (supabase/templates/confirm.html);
   watch.js verifies it, account.js hands the result here (CCMSignup.landed) in
   place of its toast. Every call to the project is watch.js's (window.CCMWatch).
   ───────────────────────────────────────────────────────────────── */
(function () {
  "use strict";
  var card = document.getElementById("su-card"); if (!card || window.CCMSignup) return;
  var SUB = "ccm.signup.pending", who = { email: "", first: "", last: "" }, timer = null, first = card.innerHTML;
  function W() { return window.CCMWatch; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function err(msg, fields) {
    var e = $("su-err"); if (!e) return; e.textContent = msg; e.hidden = !msg;
    Array.prototype.forEach.call(card.querySelectorAll("input"), function (i) { i.removeAttribute("aria-invalid"); });
    (fields || []).forEach(function (f, n) { if (f) { f.setAttribute("aria-invalid", "true"); if (!n) f.focus(); } });
  }
  // The next issue's day: the coming Monday in New York (today, on a Monday before 6:30 AM there).
  function nextIssue() {
    var ny = new Date(new Date().toLocaleString("en-US", { timeZone: "America/New_York" }));
    var add = (8 - ny.getDay()) % 7;
    if (add === 0 && (ny.getHours() > 6 || (ny.getHours() === 6 && ny.getMinutes() >= 30))) add = 7;
    ny.setDate(ny.getDate() + add);
    return ny.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  }

  // ── form ─────────────────────────────────────────────────────────
  function drawForm() {
    clearInterval(timer); card.innerHTML = first;
    $("su-email").value = who.email; $("su-first").value = who.first; $("su-last").value = who.last;
    charterLine(); wire();
  }
  function charterLine() {      // the line leaves the form by itself on the date
    var c = $("su-charter"); if (c && Date.now() >= Date.parse(c.getAttribute("data-until"))) c.hidden = true;
  }
  function wire() {
    var f = $("su-form"); if (f) f.addEventListener("submit", function (e) { e.preventDefault(); submit(); });
    var s = $("su-signin"); if (s) s.addEventListener("click", function (e) { if (window.CCMAccount) { e.preventDefault(); window.CCMAccount.open(); } });
  }
  function submit() {
    var w = W(), email = $("su-email"), fn = $("su-first"), ln = $("su-last"), btn = $("su-send");
    who = { email: email.value.trim(), first: fn.value.trim(), last: ln.value.trim() };
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(who.email)) { err("That doesn't look like an email address.", [email]); return; }
    if (!who.first || !who.last) { err("Please tell us your name.", [who.first ? null : fn, who.last ? null : ln].filter(Boolean)); return; }
    if (!w || !w.available) { err("This browser is not storing site data, so it cannot hold a sign-in. Try another browser, or email hello@consumercreditmatters.com and you will be added by hand."); return; }
    err(""); btn.disabled = true;
    try { localStorage.setItem(SUB, JSON.stringify({ at: Date.now() })); } catch (e) {}
    send(false).then(function (ok) { if (!ok) btn.disabled = false; });
  }
  function send(again) {
    var w = W();
    return w.signIn({ email: who.email, first_name: who.first, last_name: who.last }).then(function () { drawCheck(again); return true; }, function (e) {
      err(e.reason === "email" ? "That doesn't look like an email address." : e.reason === "rate" ? "We just sent a link to that address. Give it a minute, then try again."
          : "Couldn't send the link. Try again in a moment.", e.reason === "email" && $("su-email") ? [$("su-email")] : []);
      return false;
    });
  }

  // ── check your email ─────────────────────────────────────────────
  function drawCheck(again) {
    card.innerHTML = '<h2>Check your email</h2><p class="su-sub">We sent a link to <b class="su-addr">' + esc(who.email) + "</b>. Open it and you're subscribed.</p>" +
      '<form class="su-f" id="su-code-form" novalidate><label for="su-code">Or enter the 6-digit code from that email</label>' +
      '<input id="su-code" class="su-code" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="one-time-code" placeholder="······">' +
      '<p class="su-err" id="su-err" role="alert" hidden></p><button type="submit" class="su-btn" id="su-verify">Confirm</button></form>' +
      '<p class="su-fine" id="su-again">Nothing after a minute? Look in spam. You can send it again in <b id="su-secs">30</b> s. Wrong address? <button type="button" class="su-link" id="su-change">Change it</button>.</p>';
    $("su-code-form").addEventListener("submit", function (e) { e.preventDefault(); verify(); });
    $("su-code").addEventListener("input", function () { this.value = this.value.replace(/\D/g, "").slice(0, 6); if (this.value.length === 6) verify(); });
    $("su-change").addEventListener("click", drawForm);
    if (again && W().toast) W().toast("Sent again.");
    var n = 30; clearInterval(timer);
    timer = setInterval(function () {
      n--; var s = $("su-secs"), box = $("su-again"); if (!box) { clearInterval(timer); return; }
      if (n > 0) { if (s) s.textContent = n; return; }
      clearInterval(timer);
      box.innerHTML = 'Nothing after a minute? Look in spam, or <button type="button" class="su-link" id="su-resend">send it again</button>. Wrong address? <button type="button" class="su-link" id="su-change">Change it</button>.';
      $("su-resend").addEventListener("click", function () { this.disabled = true; send(true); });
      $("su-change").addEventListener("click", drawForm);
    }, 1000);
  }
  function verify() {
    var box = $("su-code"), btn = $("su-verify"), code = box.value;
    if (code.length < 6) { err("Type all six digits of the code.", [box]); return; }
    if (btn.disabled) return;
    btn.disabled = true;
    W().verify({ email: who.email, token: code }).then(function () {
      try { localStorage.removeItem(SUB); } catch (e) {}
      document.dispatchEvent(new CustomEvent("ccm-watch-change", { detail: { account: true } }));
      done({ asked: true });
    }, function (e) {
      btn.disabled = false; box.value = "";
      err(e.reason === "expired" ? "That code didn't match. Check the newest email; each request sends a new one." : "Couldn't check the code. Try again in a moment.", [box]);
    });
  }

  // ── done ─────────────────────────────────────────────────────────
  // Three cases (the mock's screen 5): a new subscriber; a reader who was on the list already (the
  // Beehiiv list, or an account whose newsletter is on); an account whose newsletter was off, turned on.
  function done(o) {
    var w = W(), a = w && w.account; if (!a) return;
    clearInterval(timer);
    var back = !a.newsletter;
    var turned = back ? w.setAccount({ newsletter: true }).then(function () { return true; }, function () { return false; }) : Promise.resolve(true);
    Promise.all([turned, back ? null : w.subscription()]).then(function (r) {
      var on = r[0], sub = r[1], since = sub && sub.newsletter_since ? Date.parse(sub.newsletter_since) : NaN;
      var already = !back && !isNaN(since) && Date.now() - since > 6e5;      // on the list more than ten minutes ago: not from this sign-up
      drawDone(a, !on ? "off" : back ? "back" : already ? "already" : "new", (o && o.note) || "");
    });
  }
  function drawDone(a, how, note) {
    var me = String(a.first_name || "").trim(), comma = me ? ", " + esc(me) : "", when = nextIssue();
    var head = how === "new" ? "You're subscribed" + comma : how === "already" ? "You were already subscribed" + comma : how === "back" ? "Welcome back" + comma : "You're signed in" + comma;
    var text = how === "new" ? "Your first issue of CCM Weekly arrives <b>" + esc(when) + ", at 6:30 AM ET</b>, from newsletter@mail.consumercreditmatters.com."
             : how === "already" ? "Nothing changes with the newsletter. Your account is ready, for a Watchlist and email alerts."
             : how === "back" ? "You're signed in, and CCM Weekly is on again. The next issue arrives " + esc(when) + ", at 6:30 AM ET."
             : "We couldn't turn CCM Weekly on just now. Open your account from the top of the page and try there.";
    var charter = a.tier === "founder" && how !== "back" && how !== "off"
      ? '<p class="su-charter"><span>Charter</span><span>You\'re a charter member: 10 email alerts instead of 3.</span></p>' : "";
    card.innerHTML = '<div class="su-tick" aria-hidden="true">✓</div><h2 tabindex="-1" id="su-done">' + head + '</h2><p class="su-sub">' + text + "</p>" +
      (note ? '<p class="su-sub">' + esc(note) + "</p>" : "") + charter +
      '<div class="su-next"><a class="su-btn" href="/">' + (how === "new" || how === "already" ? "Set up your Watchlist" : "Open your Watchlist") + ' →</a><a class="su-btn2" href="/newsletter/">Read this week\'s issue</a></div>';
    card.classList.add("su-done");
    try { $("su-done").focus(); } catch (e) {}
  }

  // A reader who arrives signed in: nothing to fill in.
  function drawSigned(a) {
    var me = String(a.first_name || "").trim(), comma = me ? ", " + esc(me) : "";
    if (a.newsletter) {
      card.innerHTML = '<div class="su-tick" aria-hidden="true">✓</div><h2>You\'re subscribed' + comma + '</h2><p class="su-sub">CCM Weekly goes to <b class="su-addr">' + esc(a.email) + "</b>. The next issue arrives " + esc(nextIssue()) + ", at 6:30 AM ET.</p>" +
        '<div class="su-next"><a class="su-btn" href="/">Open your Watchlist →</a><a class="su-btn2" href="/newsletter/">Read this week\'s issue</a></div>';
    } else {
      card.innerHTML = "<h2>Subscribe</h2><p class=\"su-sub\">You're signed in" + comma + ", and CCM Weekly is off for <b class=\"su-addr\">" + esc(a.email) + '</b>.</p><p class="su-err" id="su-err" role="alert" hidden></p>' +
        '<button type="button" class="su-btn" id="su-on">Turn CCM Weekly on</button><p class="su-fine">One email each Monday. Unsubscribe with one click.</p>';
      $("su-on").addEventListener("click", function () { this.disabled = true; done({ asked: true }); });
    }
    card.classList.add("su-done");
  }

  window.CCMSignup = { landed: function (o) { done(o || {}); } };
  function init() {
    var w = W(); charterLine(); wire();
    if (!w) return;
    w.config().then(function (cfg) {
      if (!cfg) return;
      if (w.landing) return;                       // the link has just come back: account.js calls landed()
      if (w.account) drawSigned(w.account);
    });
    document.addEventListener("ccm-watch-session", function (e) { if (e.detail && e.detail.signedIn === false) { card.classList.remove("su-done"); who = { email: "", first: "", last: "" }; drawForm(); } });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
