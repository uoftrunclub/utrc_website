/* ==========================================================================
   UTRC — pre-launch gate.

   Every public page loads this in <head>, right after style.css:

     <script src="assets/js/gate.js"></script>

   Until a visitor enters the admin password, the page is hidden and a
   holding message shows instead. Once unlocked, the browser remembers it
   (localStorage), so admins are not asked again on every page.

   TO LAUNCH THE SITE: set ENABLED to false below and push. Nothing else
   needs touching; the script tags can be removed later at leisure.

   TO CHANGE THE PASSWORD: put the SHA-256 of the new one in HASH, e.g.
     node -e "console.log(require('crypto').createHash('sha256').update('NEW').digest('hex'))"
   Changing it also locks out everyone who unlocked with the old one.

   This is a curtain, not a lock. The site is static, so the pages are
   still public files: anyone who turns JavaScript off or reads the source
   can get past it. It keeps casual visitors out, nothing more.
   ========================================================================== */

(function () {
  'use strict';

  var ENABLED = true;
  var HASH = '0def45044702541a70b1465702173c14fb58ce0474b51525f7be96f0e423fc64';
  var KEY = 'utrc-gate';

  /* Fallbacks only; the live values come from SITE in main.js. */
  var IG = 'https://www.instagram.com/uoftrunclub/';
  var WA = 'https://chat.whatsapp.com/DECg4MwAKVjFVyNDkwBKhw';

  var doc = document, root = doc.documentElement;

  function unlocked () {
    try { return localStorage.getItem(KEY) === HASH; } catch (_) { return false; }
  }

  if (!ENABLED || unlocked()) return;

  /* Locked. Hide the page before it paints. intro.js checks this attribute
     and stays quiet, so the intro plays after unlocking instead. */
  root.setAttribute('data-gate', 'locked');

  var css = doc.createElement('style');
  css.textContent =
    'html[data-gate="locked"],html[data-gate="locked"] body{overflow:hidden}' +
    'html[data-gate="locked"] body>*:not(.gate){display:none!important}' +
    '.gate{position:fixed;inset:0;z-index:2147483600;overflow-y:auto;display:grid;place-items:center;' +
      'padding:calc(24px + env(safe-area-inset-top)) 6vw calc(24px + env(safe-area-inset-bottom));' +
      'background:radial-gradient(120% 78% at 78% 8%,rgba(220,50,32,.30),transparent 62%),' +
      'radial-gradient(95% 65% at 4% 92%,rgba(40,78,145,.34),transparent 62%),#0B0B0C}' +
    '.gate__in{width:min(620px,100%)}' +
    '.gate__logo{width:64px;height:auto;display:block;margin-bottom:1.6rem}' +
    '.gate h1{margin:0 0 1.2rem}' +
    '.gate .lede{margin:0 0 1rem;color:var(--fg-soft)}' +
    '.gate .btn-row{margin:1.8rem 0 0}' +
    '.gate__admin{margin-top:clamp(40px,7vh,72px);padding-top:1.4rem;border-top:1px solid var(--line)}' +
    '.gate__admin label{display:block;margin-bottom:.7rem;font-family:var(--f-mono);font-size:.66rem;' +
      'font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:var(--fg-mute)}' +
    '.gate__row{display:flex;gap:10px;flex-wrap:wrap}' +
    '.gate__row input{flex:1 1 200px;min-width:0;padding:.8em 1em;font:inherit;color:var(--fg);' +
      'background:rgba(255,255,255,.05);border:1px solid var(--line-strong);border-radius:0}' +
    '.gate__row input:focus{outline:2px solid var(--red);outline-offset:1px}' +
    '.gate__err{min-height:1.4em;margin:.7rem 0 0;font-size:.85rem;color:var(--red-lift,#E24433)}';
  (doc.head || root).appendChild(css);

  function build () {
    var site = typeof SITE !== 'undefined' ? SITE : {};   /* from main.js */
    var ig = site.instagram || IG, wa = site.whatsapp || WA;

    var el = doc.createElement('div');
    el.className = 'gate on-dark';
    el.innerHTML =
      '<main class="gate__in">' +
        '<img class="gate__logo" src="assets/img/utrc-logo.png" alt="UTRC" width="64" height="64">' +
        '<h1 class="display h-xl">Oops!</h1>' +
        '<p class="lede">Looks like you’ve found our new page before it’s ready to be released…</p>' +
        '<p class="lede">Please check our <a class="tlink" href="' + ig + '" target="_blank" rel="noopener">Instagram</a> ' +
          'or <a class="tlink" href="' + wa + '" target="_blank" rel="noopener">WhatsApp</a> for more updates for now.</p>' +
        '<div class="btn-row">' +
          '<a class="btn" href="' + ig + '" target="_blank" rel="noopener">Instagram <span class="arrow">&rarr;</span></a>' +
          '<a class="btn btn--ghost" href="' + wa + '" target="_blank" rel="noopener">WhatsApp</a>' +
        '</div>' +
        '<form class="gate__admin" autocomplete="on">' +
          '<label for="gate-pw">Admin password</label>' +
          '<div class="gate__row">' +
            '<input id="gate-pw" type="password" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="current-password" required>' +
            '<button class="btn btn--ghost" type="submit">Enter</button>' +
          '</div>' +
          '<p class="gate__err" role="alert"></p>' +
        '</form>' +
      '</main>';
    doc.body.appendChild(el);

    var form = el.querySelector('form');
    var input = el.querySelector('input');
    var err = el.querySelector('.gate__err');
    if (typeof mountPasswordEye === 'function') mountPasswordEye(input);   /* from main.js */

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      sha256(input.value).then(function (h) {
        if (h === HASH) {
          try { localStorage.setItem(KEY, HASH); } catch (_) {}
          location.reload();          /* start the page clean, intro and all */
        } else {
          err.textContent = 'That password isn’t right.';
          input.select();
        }
      }, function () {
        err.textContent = 'This browser can’t check the password here. Open the site over https.';
      });
    });
  }

  function sha256 (text) {
    if (!window.crypto || !crypto.subtle) return Promise.reject();
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) {
        return ('0' + b.toString(16)).slice(-2);
      }).join('');
    });
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', build, { once: true });
  else build();
}());
