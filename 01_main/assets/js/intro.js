/* ==========================================================================
   UTRC — session intro overlay. Loaded by index.html.

   Builds its own markup, so a page needs no extra <body> content. Drop two
   tags into <head> and it works:

     <link rel="stylesheet" href="assets/css/intro.css">
     <script src="assets/js/intro.js"></script>

   Plain <script>, not defer — it has to run while <head> is parsing so the
   ink shield is painted before the page is. It costs one attribute write at
   that point; the overlay itself is built once the body exists.

   Options go on the script tag:

     data-logo="assets/img/utrc-logo.svg"   where the mark lives
     data-once="session"                    session | always | ever
     data-skip="true"                       show the skip affordance
     data-key="utrc-intro-seen"             storage key
     data-auto="true"                       false = don't self-start, call
                                            UTRCIntro.play() yourself

   All timing lives in intro.css. This file reads the custom properties back
   rather than keeping a second copy of the numbers.
   ========================================================================== */

window.UTRCIntro = (function () {
  'use strict';

  var doc  = document;
  var root = doc.documentElement;
  var me   = doc.currentScript;

  /* --- Options ----------------------------------------------------------- */
  function opt (name, fallback) {
    var v = me && me.getAttribute('data-' + name);
    return (v === null || v === undefined || v === '') ? fallback : v;
  }

  var CFG = {
    logo: opt('logo', 'assets/img/utrc-logo.svg'),
    once: opt('once', 'session'),          /* session | always | ever */
    skip: opt('skip', 'true') !== 'false',
    key:  opt('key',  'utrc-intro-seen'),
    auto: opt('auto', 'true') !== 'false'
  };

  /* --- The swoosh --------------------------------------------------------
     Nike's own outline, copied out of the vector artwork they sent
     (reference/Run Swoosh, Pure Black EPS) with the word RUN left off.
     Inline, so it takes its colour from CSS and there is nothing extra to
     load. Coordinates are the EPS's own: do not nudge them by hand. main.js
     carries the same path. See _INTRO.md.                                 */
  var SWOOSH_VIEWBOX = '-0.3 69.6 393.32 140.45';
  var SWOOSH_PATH =
    'M392.72,71.2754L108.663,147.353C84.9571,153.778 65.7585,152.864 54.9201,144.838' +
    'C26.9107,123.983 48.3628,82.5029 55.8213,69.9034C42.2561,85.2469 28.4881,100.385 17.8748,117.1' +
    'C1.40304,143.008 -5.83035,171.637 5.45902,189.976C25.7843,222.973 74.3214,207.629 105.26,194.321Z';

  /* --- Small helpers ------------------------------------------------------ */

  /* Read a CSS time token off :root and return it in ms. Keeps intro.css
     the single source of truth for the timeline. */
  function ms (prop, fallback) {
    var raw = getComputedStyle(root).getPropertyValue(prop).trim();
    if (!raw) return fallback;
    var n = parseFloat(raw);
    if (isNaN(n)) return fallback;
    return /ms\s*$/.test(raw) ? n : n * 1000;   /* bare "0.6s" counts too */
  }

  function seen () {
    try {
      if (CFG.once === 'ever')    return localStorage.getItem(CFG.key) === '1';
      if (CFG.once === 'session') return sessionStorage.getItem(CFG.key) === '1';
    } catch (_) { /* private mode — just show it */ }
    return false;                                /* "always" never remembers */
  }

  function remember () {
    try {
      if (CFG.once === 'ever')    localStorage.setItem(CFG.key, '1');
      if (CFG.once === 'session') sessionStorage.setItem(CFG.key, '1');
    } catch (_) { /* nothing to do */ }
  }

  /* --- State ------------------------------------------------------------- */
  var overlay = null;
  var done    = false;
  var timers  = [];
  var api;

  function later (fn, delay) { timers.push(setTimeout(fn, delay)); }
  function clearTimers () { timers.forEach(clearTimeout); timers = []; }

  /* --- Build ------------------------------------------------------------- */
  function build () {
    var el = doc.createElement('div');
    el.className = 'uintro';

    /* The mark and the credit are real content — a screen reader should get
       "UTRC. Powered by Nike" and nothing else. The swoosh is decoration on
       top of a word that is already being read out, so it is hidden. */
    el.innerHTML =
      '<div class="uintro__stage">' +
        '<img class="uintro__logo" src="' + CFG.logo + '" alt="UTRC" ' +
             'width="1985" height="1997" decoding="sync">' +
        '<svg class="uintro__swoosh" viewBox="' + SWOOSH_VIEWBOX + '" ' +
             'role="presentation" aria-hidden="true" focusable="false">' +
          '<path d="' + SWOOSH_PATH + '"/>' +
        '</svg>' +
        '<p class="uintro__credit">Powered by <b>Nike</b></p>' +
      '</div>' +
      (CFG.skip ? '<button class="uintro__skip" type="button">Skip</button>' : '');

    return el;
  }

  /* --- Run --------------------------------------------------------------- */
  function start () {
    if (done || overlay) return;

    overlay = build();
    doc.body.insertBefore(overlay, doc.body.firstChild);

    /* The overlay now covers the page itself, so the shield can go. One
       frame before the animations are attached, so the browser has the
       start values on record and the first keyframe is honoured. */
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        root.setAttribute('data-utrc-intro', 'running');
        overlay.classList.add('uintro--go');
        scheduleExit();
      });
    });

    /* Anything the visitor does means "get on with it". */
    overlay.addEventListener('click', exit);
    doc.addEventListener('keydown', onKey, true);
    window.addEventListener('wheel', exit, { passive: true });
    window.addEventListener('touchmove', exit, { passive: true });
  }

  function onKey (e) {
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') exit();
  }

  /* The credit is the last thing to land, so its animationend is the real
     signal. The timer beside it is a backstop for the cases where the event
     never arrives — a background tab, a dropped frame on an inert element. */
  function scheduleExit () {
    var hold  = ms('--uintro-hold', 620);
    var start = ms('--uintro-t-credit', 1180) + ms('--uintro-d-credit', 560);
    var credit = overlay.querySelector('.uintro__credit');

    var fired = false;
    var once = function () {
      if (fired) return;
      fired = true;
      /* Nothing is being clipped any more, so stop clipping — see the note
         in section 6a of the stylesheet. */
      if (overlay) overlay.classList.add('uintro--settled');
      later(exit, hold);
    };

    if (credit) credit.addEventListener('animationend', once, { once: true });
    later(once, start + 150);
  }

  function exit () {
    if (done || !overlay) return;
    done = true;
    clearTimers();

    doc.removeEventListener('keydown', onKey, true);
    window.removeEventListener('wheel', exit);
    window.removeEventListener('touchmove', exit);

    remember();
    root.setAttribute('data-utrc-intro', 'exiting');

    var fired = false;
    var finish = function () {
      if (fired) return;
      fired = true;
      if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
      overlay = null;
      root.removeAttribute('data-utrc-intro');     /* releases the scroll lock */
      doc.dispatchEvent(new CustomEvent('utrc:intro-done'));
    };

    overlay.addEventListener('animationend', function (e) {
      if (e.target === overlay) finish();
    });
    setTimeout(finish, ms('--uintro-d-exit', 780) + 250);
  }

  /* --- Boot --------------------------------------------------------------
     The attribute goes on immediately, from inside <head>. That is the whole
     point of loading this file synchronously: it is what stops the page
     showing for a frame before the overlay arrives.                      */
  function arm () {
    root.setAttribute('data-utrc-intro', 'arming');
    if (doc.body) {
      guarded();
    } else {
      doc.addEventListener('DOMContentLoaded', guarded, { once: true });
    }
  }

  /* The shield and the scroll lock both hang off that attribute, so if the
     overlay ever fails to build, the visitor is left looking at a black
     screen they cannot scroll. Cheap insurance: drop the attribute and let
     them have the site. */
  function guarded () {
    whenFontReady(function () {
      try {
        start();
      } catch (err) {
        root.removeAttribute('data-utrc-intro');
        if (window.console) console.error('[utrc-intro]', err);
      }
    });
  }

  /* The credit is set in Space Mono, which arrives over the network. The
     intro is only on screen for three seconds, so if it starts painting
     before the font lands the visitor reads the whole thing in fallback
     Consolas and never sees the real face — which is what made the first
     cut look smudged rather than typeset.

     The ink shield is already covering the page by this point, so waiting
     costs nothing visible. The timeout is there so a slow or blocked font
     delays the intro by a beat instead of holding the site hostage. */
  var FONT = '700 1rem "Space Mono"';
  var FONT_WAIT = 700;

  function whenFontReady (next) {
    var went = false;
    var once = function () { if (!went) { went = true; next(); } };

    setTimeout(once, FONT_WAIT);

    if (!doc.fonts || typeof doc.fonts.load !== 'function') { once(); return; }
    try {
      /* Resolves immediately on a page that has no such face declared, so
         this costs nothing when the intro is dropped somewhere without it. */
      doc.fonts.load(FONT).then(once, once);
    } catch (_) {
      once();
    }
  }

  api = {
    /* Play it now, whatever the storage says. Used by the test page. */
    play: function () {
      done = false;
      arm();
    },
    skip: exit,
    /* Forget the visit, so the next load shows it again. */
    reset: function () {
      try { sessionStorage.removeItem(CFG.key); } catch (_) {}
      try { localStorage.removeItem(CFG.key); }   catch (_) {}
    },
    config: CFG
  };

  /* A page shown inside a frame never plays it on its own. The test page
     (_intro.html) frames index.html, which loads this script too, and
     without this check the intro would also play inside the frame, under
     the one being tested. play() still works when framed. */
  var framed;
  try { framed = window.self !== window.top; } catch (_) { framed = true; }

  /* gate.js (pre-launch password page) loads first and marks the page
     locked. The intro waits: unlocking reloads the page, and it plays then. */
  var gated = root.getAttribute('data-gate') === 'locked';

  if (CFG.auto && !framed && !gated && !seen()) arm();

  return api;
}());
