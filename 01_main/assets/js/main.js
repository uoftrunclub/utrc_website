/* ==========================================================================
   UTRC — site engine
   Single config block below drives the nav, footer, schedule and countdown
   on every page. Change it once, it changes everywhere.
   ========================================================================== */

const SITE = {
  /* ---- CONFIRM THESE BEFORE YOU GO LIVE -------------------------------- */
  email:     'universityoftorontorunclub@gmail.com',
  instagram: 'https://www.instagram.com/uoftrunclub/',
  whatsapp:  'https://chat.whatsapp.com/DECg4MwAKVjFVyNDkwBKhw',
  strava:    '',                           // ← optional club Strava URL
  /* ---------------------------------------------------------------------- */

  tz: 'America/Toronto',
  year: '2026 / 27',

  nav: [
    { href: 'index.html',    label: 'Home'  },
    { href: 'runs.html',     label: 'Runs'  },
    { href: 'join.html',     label: 'Join'  },
    /* Parked — put these two back to restore Races and Kit in the nav.
    { href: 'races.html',    label: 'Races' },
    { href: 'merch.html',    label: 'Kit'   }, */
    { href: 'partners.html', label: 'Partner' }
  ],

  /* Weekly schedule. dow: 0=Sun … 6=Sat. mins = how long the run lasts,
     used so the countdown says "RUNNING NOW" instead of jumping ahead.   */
  schedule: [
    { dow: 1, hour: 19, min: 0, mins: 75, day: 'Monday',
      label: 'Monday 5K',  dist: '5K',
      where: 'UC Steps · Front Campus',
      note:  'Different 5K routes every 2 weeks.' },
    { dow: 3, hour: 19, min: 0, mins: 75, day: 'Wednesday',
      label: 'Wednesday 5K', dist: '5K',
      where: 'UC Steps · Front Campus',
      note:  'Different 5K routes every 2 weeks.' },
    { dow: 6, hour: 10, min: 0, mins: 120, day: 'Saturday',
      label: 'Saturday Café Run', dist: '5K & 8K',
      where: 'UC Steps · Front Campus',
      note:  'Choose between 5K and 8K distances. Stay to socialize at a partner café after the run.' }
  ],

  /* ---- 2026/27 roster --------------------------------------------------
     Transcribed from the club's "Introducing UTRC's 26-27 Team" Instagram
     post. To update next year, edit this block — the team section on the
     home page is rendered from it.

     photo: a file in assets/img/leaders/. Leave it out and the card falls
     back to the person's initials.
     pos:   optional object-position, for when a face sits off-centre in the
            crop, e.g. '50% 20%'.                                          */
  team: {
    exec: [
      { name: 'Sarasa Najima', role: 'President',
        photo: 'sarasa-najima.jpg',
        study: 'MHSc, Medical Physiology',
        route: 'Rosedale', food: 'Fika' },
      { name: 'Andrea Batac', role: 'Marketing Director',
        photo: 'andrea-batac.jpg',
        study: '4th year, Global Affairs & Psychology',
        route: 'Straight up Yonge', food: 'Heytea mango' },
      { name: 'Alec Chen', role: 'Partnership Director',
        photo: 'alec-chen.jpg',
        study: 'PEY year, Mechanical Engineering',
        route: 'High Park', food: 'Chipotle' },
      { name: 'Nicholas Carlsen Purba', role: 'Partnership Director',
        photo: 'nicholas-carlsen-purba.jpg',
        study: '2nd year, Mechanical Engineering',
        route: 'Riverdale East', food: 'Juicy Dumpling' },
      { name: 'Esther Meade', role: 'Internal Operations Director',
        photo: 'esther-meade.jpg',
        study: '3rd year, Chemistry & Global Health',
        route: 'Tommy Thompson Park', food: 'Chipotle' },
      { name: 'Linda Gao', role: 'Outreach Director',
        photo: 'linda-gao.jpg',
        study: '3rd year, Electrical Engineering',
        route: 'Harbourfront', food: 'Five Guys' },
      { name: 'Jonathan Liu', role: 'Events Director',
        photo: 'jonathan-liu.jpg',
        study: '2nd year, Cell Biology & Applied Genetics',
        route: 'Spadina Ave towards Casa Loma', food: 'McDonald’s' }
    ],
    leaders: [
      { name: 'Nikita Khesin', photo: 'nikita-khesin.jpg',
        study: '2nd year, Mechanical Engineering',
        route: 'Wherever, so long as it’s raining', food: 'My protein tub' },
      { name: 'Savannah Byrne', photo: 'savannah-byrne.jpg',
        study: '1st year MASc, Materials Science & Engineering',
        route: 'Evergreen Brick Works', food: 'Le Gourmand' },
      { name: 'Tony Chen', photo: 'tony-chen.jpg',
        study: '3rd year, Economics & Public Policy',
        route: 'Harbourfront', food: 'Fiftylan' },
      { name: 'Alyssa Yih', photo: 'alyssa-yih.jpg',
        study: '3rd year, Global Health',
        route: 'Rosedale Valley and the Beaches', food: 'Dark Horse Espresso Bar' },
      { name: 'Silje Jensen', photo: 'silje-jensen.jpg',
        study: '3rd year, Physiology & Nutritional Science, Philosophy minor',
        route: 'Ramsden Park down to the Don Valley', food: 'A big sandwich' },
      { name: 'Ayaan Faruqui', photo: 'ayaan-faruqui.jpg',
        study: '2nd year, Physiology & Molecular Genetics',
        route: 'No route — getting lost in the city', food: 'Shawarma, Shelby’s or Osmow’s' },
      { name: 'Claudia Tome', photo: 'claudia-tome.jpg',
        study: '4th year, Political Science and Book & Media Studies',
        route: 'Old Mill Humber Trail', food: 'Nutbar' },
      { name: 'Juliette Bhogal', photo: 'juliette-bhogal.jpg',
        study: '2nd year, Bachelor of Music',
        route: 'The Harbourfront', food: 'Milkshakes at Cafe Landwer' },
      { name: 'John Heraghty', photo: 'john-heraghty.jpg',
        study: '1st year, PhD Chemistry',
        route: 'Don Valley Rail Trail', food: 'Dairy Queen' },
      { name: 'Bella Galbraith', photo: 'bella-galbraith.jpg',
        study: '1st year, Social Science',
        route: 'Lakeshore to Trillium Park', food: 'Moretti Cafe and Neo Coffee Bar' }
    ]
  }
};

/* ==========================================================================
   1. Small helpers
   ========================================================================== */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => String(s).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ==========================================================================
   1b. Theme
   The theme is CHOSEN by the small script in each page's <head> — it has to
   run before anything paints, or a returning dark-mode visitor gets a white
   flash first. That script is also where the PREFERS flag lives.

   Everything here just reads the result and keeps the button in step.
   ========================================================================== */
const THEME_KEY = 'utrc-theme';

function readTheme() {
  const t = document.documentElement.dataset.theme;
  return t === 'dark' ? 'dark' : 'light';
}

function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.content = t === 'dark' ? '#0B0B0C' : '#F7F5F0';
  $$('.tog').forEach(b => {
    b.setAttribute('aria-pressed', String(t === 'dark'));
    b.setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  });
}

function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem(THEME_KEY, next); } catch (_) { /* nothing to do */ }
  applyTheme(next);
}

/* ==========================================================================
   2. Header + footer  (injected so there is one source of truth)
   ========================================================================== */
/* Sun and moon are one circle plus a mask that slides across it. */
const ICON_THEME = `
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <mask id="togmask">
      <rect width="24" height="24" fill="#fff"/>
      <circle class="tog__bite" cx="12" cy="9" r="6"/>
    </mask>
    <circle class="tog__orb" cx="12" cy="12" r="5.2" mask="url(#togmask)"/>
    <g class="tog__rays" fill="none">
      <path d="M12 2.6v2M12 19.4v2M2.6 12h2M19.4 12h2M5.4 5.4l1.4 1.4M17.2 17.2l1.4 1.4M18.6 5.4l-1.4 1.4M6.8 17.2l-1.4 1.4"/>
    </g>
  </svg>`;

const ICON = {
  ig: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none"/></svg>',
  mail: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 7 10 7 10-7"/></svg>',
  wa: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9z"/><path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1"/></svg>',
  eye: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/></svg>',
  check: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4.5 12.5 5 5 10-11"/></svg>',
  strava: '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9.6 2 4 13.2h3.3L9.6 8.6l2.3 4.6h3.3zm4.9 11.2-1.7 3.4-1.7-3.4H8.6L12.8 22l4.2-8.8z"/></svg>'
};

/* Nike swoosh: the outline from the artwork Nike sent, the same path intro.js
   draws (see _INTRO.md). It is filled with currentColor, so it takes the
   surrounding ink: black or white, never club red or blue. The nav, the
   footer and every [data-swoosh] slot use this one. */
const SWOOSH = '<svg class="swoosh" viewBox="-0.3 69.6 393.32 140.45" fill="currentColor" role="img" aria-label="Nike" focusable="false"><path d="' +
  'M392.72,71.2754L108.663,147.353C84.9571,153.778 65.7585,152.864 54.9201,144.838' +
  'C26.9107,123.983 48.3628,82.5029 55.8213,69.9034C42.2561,85.2469 28.4881,100.385 17.8748,117.1' +
  'C1.40304,143.008 -5.83035,171.637 5.45902,189.976C25.7843,222.973 74.3214,207.629 105.26,194.321Z"/></svg>';

function buildHeader() {
  const host = $('#nav');
  if (!host) return;
  const here = (location.pathname.split('/').pop() || 'index.html').toLowerCase();

  host.className = 'nav';
  host.innerHTML = `
    <div class="nav__in">
      <div class="nav__lockup">
        <a class="nav__brand" href="index.html" aria-label="UTRC home">
          <img src="assets/img/utrc-logo.png" alt="" width="34" height="34">
          <b>UTRC</b>
        </a>
        <span class="nav__partner"><span class="sr-only">Official club partner:</span>${SWOOSH}</span>
      </div>
      <button class="tog" type="button" aria-pressed="false" aria-label="Switch to dark mode">${ICON_THEME}</button>
      <button class="nav__burger" aria-expanded="false" aria-controls="navlinks" aria-label="Menu"><span></span></button>
      <nav id="navlinks" class="nav__links" aria-label="Main">
        ${SITE.nav.map(l => `<a href="${l.href}"${l.href.toLowerCase() === here ? ' aria-current="page"' : ''}>${l.label}</a>`).join('')}
        <a class="btn" href="join.html">Run with us <span class="arrow">&rarr;</span></a>
      </nav>
      <a class="btn" href="join.html">Run with us <span class="arrow">&rarr;</span></a>
    </div>
    <div class="nav__bar" aria-hidden="true"></div>`;

  const burger = $('.nav__burger', host);
  const links  = $('.nav__links', host);
  burger.addEventListener('click', () => {
    const open = burger.getAttribute('aria-expanded') === 'true';
    burger.setAttribute('aria-expanded', String(!open));
    links.classList.toggle('is-open', !open);
    document.body.style.overflow = !open ? 'hidden' : '';
  });
  links.addEventListener('click', e => {
    if (e.target.closest('a') && links.classList.contains('is-open')) burger.click();
  });
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && links.classList.contains('is-open')) burger.click();
  });

  $('.tog', host).addEventListener('click', toggleTheme);

  /* The bar wears dark dress while it sits over the dark hero, then changes
     into the page's own colours the moment you scroll past it. */
  const dark = $('.hero, .phead');
  const bar = $('.nav__bar', host);
  const onScroll = () => {
    const y = scrollY;
    const edge = dark ? dark.offsetTop + dark.offsetHeight - parseInt(getComputedStyle(host).height, 10) : 40;
    host.classList.toggle('is-scrolled', y > 40);
    host.classList.toggle('is-stuck', y > Math.max(40, edge));
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty('--p', max > 0 ? (y / max).toFixed(4) : 0);
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  onScroll();
}

function buildFooter() {
  const host = $('#foot');
  if (!host) return;
  host.className = 'foot on-dark';
  const social = [
    ['Instagram', SITE.instagram, ICON.ig],
    SITE.whatsapp ? ['WhatsApp', SITE.whatsapp, ICON.wa] : null,
    ['Email', 'mailto:' + SITE.email, ICON.mail, ' data-copy-mail title="Copy club email"'],
    SITE.strava ? ['Strava', SITE.strava, ICON.strava] : null
  ].filter(Boolean);

  host.innerHTML = `
    <div class="shell">
      <div class="foot__top">
        <div class="foot__brand">
          <img src="assets/img/utrc-logo.png" alt="UTRC" width="58" height="58">
          <p>University of Toronto Run Club. Social, drop&#8209;in, student&#8209;led. Founded 2017.</p>
          <p class="foot__partner">Powered by ${SWOOSH}</p>
          <div class="socials">
            ${social.map(([n, h, i, extra = '']) => `<a href="${h}" aria-label="${n}"${extra}${h.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${i}</a>`).join('')}
          </div>
        </div>
        <div>
          <h4>The Club</h4>
          <ul>
            <li><a href="index.html#about">About us</a></li>
            <li><a href="index.html#schedule">Run schedule</a></li>
            <li><a href="index.html#team">Meet the team</a></li>
            <li><a href="runs.html">Run log</a></li>
            <li><a href="upload.html">Upload</a></li>
            <li><a href="privacy.html">Privacy</a></li>
          </ul>
        </div>
        <div>
          <h4>Get Involved</h4>
          <ul>
            <li><a href="join.html">New runner guide</a></li>
            <li><a href="join.html#faq">FAQ</a></li>
            ${SITE.whatsapp ? `<li><a href="${SITE.whatsapp}" target="_blank" rel="noopener">WhatsApp updates</a></li>` : ''}
            <!-- Parked: Race board / Kit &amp; merch -->
          </ul>
        </div>
        <div>
          <h4>Work With Us</h4>
          <ul>
            <li><a href="partners.html">Partner with UTRC</a></li>
            <li><a href="partners.html#opportunities">Sponsorship options</a></li>
            <li><a href="mailto:${SITE.email}">${SITE.email}</a></li>
            <!-- Parked: Contact the exec (index.html#contact) -->
          </ul>
        </div>
      </div>
      <div class="foot__base">
        <span>&copy; ${new Date().getFullYear()} University of Toronto Run Club</span>
        <span>No one left behind</span>
        <span class="right">Toronto, ON &middot; ${SITE.year}</span>
      </div>
    </div>`;
}

/* ==========================================================================
   3. Toronto-time countdown to the next run
   ========================================================================== */
function tzParts(ts) {
  const f = new Intl.DateTimeFormat('en-US', {
    timeZone: SITE.tz, hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short'
  });
  const p = {};
  for (const { type, value } of f.formatToParts(new Date(ts))) p[type] = value;
  return {
    y: +p.year, m: +p.month, d: +p.day,
    hh: p.hour === '24' ? 0 : +p.hour, mm: +p.minute, ss: +p.second,
    dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday)
  };
}

/* Wall-clock in Toronto -> absolute timestamp (two passes handles DST). */
function fromTz(y, m, d, hh, mm) {
  const naive = Date.UTC(y, m - 1, d, hh, mm, 0);
  let ts = naive;
  for (let i = 0; i < 2; i++) {
    const p = tzParts(ts);
    const seen = Date.UTC(p.y, p.m - 1, p.d, p.hh, p.mm, p.ss);
    ts = naive - (seen - ts);
  }
  return ts;
}

function nextRun(nowTs = Date.now()) {
  let best = null;
  for (const s of SITE.schedule) {
    for (let k = 0; k < 8; k++) {
      const probe = tzParts(nowTs + k * 864e5);
      if (probe.dow !== s.dow) continue;
      const at = fromTz(probe.y, probe.m, probe.d, s.hour, s.min);
      if (nowTs < at + s.mins * 6e4) {
        if (!best || at < best.at) best = { ...s, at };
        break;
      }
    }
  }
  return best;
}

function mountCountdown(el) {
  if (!el) return;
  const pad = n => String(n).padStart(2, '0');
  const units = [['days', 'Days'], ['hours', 'Hrs'], ['mins', 'Min'], ['secs', 'Sec']];

  el.innerHTML = `
    <div>
      <div class="next__label" data-k="label">Next run</div>
      <div class="next__what" data-k="what">&mdash;</div>
    </div>
    <div>
      <div class="next__where" data-k="where"></div>
      <div class="next__where mono" data-k="when" style="margin-top:.3rem"></div>
    </div>
    <div class="next__clock">
      ${units.map(([k, l]) => `<div class="next__unit" data-u="${k}"><b>00</b><i>${l}</i></div>`).join('')}
    </div>`;

  const out = Object.fromEntries(units.map(([k]) => [k, $(`[data-u="${k}"] b`, el)]));
  const prev = {};
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: SITE.tz, weekday: 'long', month: 'short', day: 'numeric',
    hour: 'numeric', minute: '2-digit'
  });

  function tick() {
    const run = nextRun();
    if (!run) return;
    const now = Date.now();
    const live = now >= run.at;

    el.classList.toggle('next--live', live);
    $('[data-k="label"]', el).textContent = live ? 'Happening now' : 'Next run';
    $('[data-k="what"]', el).textContent  = run.label;
    $('[data-k="where"]', el).textContent = run.where;
    $('[data-k="when"]', el).textContent  = fmt.format(new Date(run.at)) + ' ET';

    let s = Math.max(0, Math.floor((run.at - now) / 1000));
    const v = {
      days: Math.floor(s / 86400),
      hours: Math.floor(s / 3600) % 24,
      mins: Math.floor(s / 60) % 60,
      secs: s % 60
    };
    for (const k in v) {
      const txt = pad(v[k]);
      if (prev[k] === txt) continue;
      prev[k] = txt;
      out[k].textContent = txt;
      if (!REDUCED) {
        const u = out[k].parentElement;
        u.classList.remove('tick'); void u.offsetWidth; u.classList.add('tick');
      }
    }
  }
  tick();
  setInterval(tick, 1000);
}

/* ==========================================================================
   4. Schedule table
   ========================================================================== */
function mountSchedule(el) {
  if (!el) return;
  const up = nextRun();
  el.className = 'sched';
  el.innerHTML = SITE.schedule.map((s, i) => `
    <div class="run" data-reveal style="--d:${i * 70}ms">
      <div class="run__day">${s.day}</div>
      <div class="run__body">
        <div class="run__where">${esc(s.where)}</div>
        <div class="run__meta">${esc(s.note)}</div>
      </div>
      <div class="run__time">${s.hour % 12 || 12}:${String(s.min).padStart(2, '0')} ${s.hour < 12 ? 'AM' : 'PM'}</div>
      <div class="run__dist">${esc(s.dist)}${up && up.dow === s.dow ? ' &middot; NEXT' : ''}</div>
    </div>`).join('');
}

/* ==========================================================================
   5. Gallery — reads window.UTRC_RUNS (generated by tools/sync-drive.js,
      or new-run.ps1 for a local preview)
   ========================================================================== */
const TAGS = { monday: 'Monday', wednesday: 'Wednesday', saturday: 'Saturday', special: 'Special' };

function parseDay(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function dateLabel(iso) {
  const d = parseDay(iso);
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
  const mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
  return `${wd} &middot; ${mo} ${d.getDate()} ${d.getFullYear()}`;
}
function plainDate(iso) {
  return parseDay(iso).toLocaleDateString('en-CA',
    { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}
function monthKey(iso) { return iso.slice(0, 7); }
function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  return ['January', 'February', 'March', 'April', 'May', 'June', 'July',
          'August', 'September', 'October', 'November', 'December'][m - 1] + ' ' + y;
}

function tileClass(mi, idx, total) {
  const r = (mi.w && mi.h) ? mi.w / mi.h : 1;
  /* a photo from the run's highlights folder always takes the feature tile */
  if (idx === 0 && (mi.feature || (total >= 5 && r > .8 && r < 1.3))) return 'tile--big';
  if (r >= 1.45) return 'tile--wide';
  if (r <= 0.74) return 'tile--tall';
  return '';
}

/* A big event can bring hundreds of photos. Each post shows this many, and
   one with more ends on a strip linking to the run's Drive folder, where
   every photo can be browsed or downloaded as a zip. */
const PER_POST = 8;

/* The strip spans the whole row. A single tile would be pulled back into an
   earlier gap by the grid's dense packing; a full row can only go last. */
function allPhotosStrip(p, extra) {
  if (!extra) return '';
  const total = p.media.length;
  const behind = p.media.slice(PER_POST).find(m => m.type !== 'video');
  const bg = behind ? `<img src="${esc(behind.src)}" alt="" loading="lazy" decoding="async">` : '';
  const inner = `${bg}
      <span class="gal__all-count">+${extra}<small>more photo${extra === 1 ? '' : 's'}</small></span>
      ${p.drive ? `<span class="gal__all-go">All ${total} on Google Drive
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg></span>` : ''}`;
  return p.drive
    ? `<a class="gal__all" href="${esc(p.drive)}" target="_blank" rel="noopener"
          aria-label="All ${total} photos from ${esc(plainDate(p.date))}, on Google Drive (opens in a new tab)">${inner}</a>`
    : `<div class="gal__all">${inner}</div>`;
}

function renderPost(p, flat) {
  const shown = p.media.slice(0, PER_POST);
  const extra = p.media.length - shown.length;
  const n = shown.length;
  const base = flat.length;
  shown.forEach(mi => flat.push({ ...mi, post: p }));

  const html = shown.map((mi, k) => {
    const i = base + k;
    const cls = tileClass(mi, k, n);
    const alt = esc(mi.alt || `${p.title} — ${plainDate(p.date)}`);
    const inner = mi.type === 'video'
      ? `<video src="${esc(mi.src)}" muted loop playsinline preload="metadata"${mi.poster ? ` poster="${esc(mi.poster)}"` : ''}></video>
         <span class="tile__play"><svg width="11" height="13" viewBox="0 0 11 13" fill="currentColor" aria-hidden="true"><path d="M0 0v13l11-6.5z"/></svg></span>`
      : `<img src="${esc(mi.src)}" alt="${alt}" loading="lazy" decoding="async"${mi.w ? ` width="${mi.w}" height="${mi.h}"` : ''}>`;
    return `<button class="tile ${cls}" data-i="${i}" aria-label="Open ${alt}">${inner}</button>`;
  }).join('') + allPhotosStrip(p, extra);

  return `
    <article class="post" data-type="${esc(p.type)}" data-month="${monthKey(p.date)}" id="${esc(p.id)}">
      <header class="post__head">
        <h3 class="post__date">${dateLabel(p.date)}</h3>
        <span class="post__tag post__tag--${esc(p.type)}">${esc(TAGS[p.type] || p.type)}</span>
        ${p.where ? `<span class="post__where">${esc(p.where)}</span>` : ''}
        ${p.drive ? `
        <a class="post__drive" href="${esc(p.drive)}" target="_blank" rel="noopener"
           aria-label="All photos from ${esc(plainDate(p.date))}, on Google Drive (opens in a new tab)">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M12 3v12M6 10l6 6 6-6M4 21h16"/></svg>
          All photos
        </a>` : ''}
      </header>
      <div class="gal">${html}</div>
    </article>`;
}

function mountGallery(el, opts = {}) {
  if (!el) return;
  const data = (window.UTRC_RUNS && window.UTRC_RUNS.posts) || [];
  const posts = [...data].sort((a, b) => b.date.localeCompare(a.date))
                         .slice(0, opts.limit || Infinity);

  if (!posts.length) {
    el.innerHTML = `
      <div class="empty">
        <p class="display h-md" style="margin-bottom:.7rem">No runs posted yet</p>
        <p class="muted" style="max-width:52ch;margin:0 auto">
          Drop photos into that run's folder in the club Google Drive
          and this page fills itself in within a few hours.
        </p>
      </div>`;
    return;
  }

  const flat = [];
  el.innerHTML = posts.map(p => renderPost(p, flat)).join('');

  /* filters */
  const chips = $$('[data-filter]');
  if (chips.length) {
    const kinds = new Set(posts.map(p => p.type));
    chips.forEach(c => {
      const f = c.dataset.filter;
      if (f !== 'all' && !kinds.has(f)) c.style.display = 'none';
      c.addEventListener('click', () => {
        chips.forEach(x => x.setAttribute('aria-pressed', String(x === c)));
        $$('.post', el).forEach(p => {
          p.hidden = !(f === 'all' || p.dataset.type === f);
        });
      });
    });
  }

  /* month jump */
  const mNav = $('#monthNav');
  if (mNav) {
    const first = new Map();                       // month -> id of its newest post
    posts.forEach(p => { if (!first.has(monthKey(p.date))) first.set(monthKey(p.date), p.id); });
    mNav.innerHTML = [...first].map(([m, id]) =>
      `<a class="chip" href="#${esc(id)}">${monthLabel(m)}</a>`).join('');
  }

  dropBrokenTiles(el, flat);
  mountLightbox(el, flat);
  observeReveal(el);
}

/* A photo deleted from Drive is gone from the server after the next sync,
   but a browser can hold an older runs.js for a few minutes yet. Rather than
   show a broken tile, take it out -- and its post, if nothing is left. */
function dropBrokenTiles(el, flat) {
  const drop = tile => {
    const k = +tile.dataset.i;
    const post = tile.closest('.post');
    flat.splice(k, 1);
    tile.remove();
    $$('.tile[data-i]', el).forEach(t => { if (+t.dataset.i > k) t.dataset.i = +t.dataset.i - 1; });
    if (post && !$('.tile[data-i]', post)) post.remove();
  };
  $$('.tile[data-i]', el).forEach(tile => {
    const m = $('img,video', tile);
    if (!m) return;
    if (m.tagName === 'IMG' && m.complete && !m.naturalWidth) drop(tile);
    else m.addEventListener('error', () => drop(tile), { once: true });
  });
}

/* ==========================================================================
   6. Lightbox
   ========================================================================== */
function mountLightbox(scope, flat) {
  let box = $('.lb');
  if (!box) {
    box = document.createElement('div');
    box.className = 'lb';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Photo viewer');
    box.innerHTML = `
      <div class="lb__stage"></div>
      <button class="lb__btn lb__close" aria-label="Close">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 5 19 19M19 5 5 19"/></svg></button>
      <button class="lb__btn lb__prev" aria-label="Previous">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M15 4 7 12l8 8"/></svg></button>
      <button class="lb__btn lb__next" aria-label="Next">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m9 4 8 8-8 8"/></svg></button>
      <div class="lb__bar"><b></b><span></span><span class="lb__count"></span></div>`;
    document.body.appendChild(box);
  }

  const stage = $('.lb__stage', box);
  const bTitle = $('.lb__bar b', box);
  const bMeta = $('.lb__bar span', box);
  const bCount = $('.lb__count', box);
  let i = 0, opener = null;

  function show(n) {
    const list = flat;
    i = (n + list.length) % list.length;
    const it = list[i];
    stage.innerHTML = it.type === 'video'
      ? `<video src="${esc(it.src)}" controls autoplay loop playsinline></video>`
      : `<img src="${esc(it.src)}" alt="${esc(it.alt || it.post.title)}">`;
    bTitle.innerHTML = dateLabel(it.post.date);
    bMeta.textContent = [it.post.title, it.post.where].filter(Boolean).join(' · ');
    bCount.textContent = `${i + 1} / ${list.length}`;
  }
  function open(n, from) {
    opener = from;
    show(n);
    box.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    $('.lb__close', box).focus();
  }
  function close() {
    box.classList.remove('is-open');
    stage.innerHTML = '';
    document.body.style.overflow = '';
    if (opener) opener.focus();
  }

  scope.addEventListener('click', e => {
    const t = e.target.closest('.tile[data-i]');
    if (t) open(+t.dataset.i, t);
  });
  $('.lb__close', box).onclick = close;
  $('.lb__prev', box).onclick = () => show(i - 1);
  $('.lb__next', box).onclick = () => show(i + 1);
  box.addEventListener('click', e => { if (e.target === box) close(); });
  addEventListener('keydown', e => {
    if (!box.classList.contains('is-open')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') show(i - 1);
    if (e.key === 'ArrowRight') show(i + 1);
  });

  /* swipe */
  let x0 = null;
  box.addEventListener('touchstart', e => { x0 = e.changedTouches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 55) show(i + (dx < 0 ? 1 : -1));
    x0 = null;
  }, { passive: true });
}

/* ==========================================================================
   7. Motion: reveals, counters, marquees, cursor, footprint trail
   ========================================================================== */
function observeReveal(root = document) {
  const items = $$('[data-reveal]', root).filter(n => !n.dataset.seen);
  if (!items.length) return;
  if (REDUCED || !('IntersectionObserver' in window)) {
    items.forEach(n => { n.dataset.seen = 1; n.classList.add('is-in'); });
    return;
  }
  const io = new IntersectionObserver((es, o) => {
    es.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      o.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -60px 0px', threshold: 0 });
  items.forEach(n => { n.dataset.seen = 1; io.observe(n); });
}

function mountCounters() {
  const nodes = $$('[data-count]');
  if (!nodes.length) return;
  const run = el => {
    const target = +el.dataset.count;
    const suffix = el.dataset.suffix || '';
    if (REDUCED) { el.textContent = target.toLocaleString() + suffix; return; }
    const dur = 1500, t0 = performance.now();
    const step = t => {
      const k = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(target * e).toLocaleString() + suffix;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if (!('IntersectionObserver' in window)) { nodes.forEach(run); return; }
  const io = new IntersectionObserver((es, o) => es.forEach(e => {
    if (e.isIntersecting) { run(e.target); o.unobserve(e.target); }
  }), { threshold: .4 });
  nodes.forEach(n => io.observe(n));
}

function mountMarquees() {
  $$('.marquee').forEach(m => {
    const track = $('.marquee__track', m);
    if (!track) return;
    const clone = track.cloneNode(true);
    clone.setAttribute('aria-hidden', 'true');
    m.appendChild(clone);
  });
}

function mountCardGlow() {
  $$('.card').forEach(c => {
    if (!$('.card__glow', c)) {
      const g = document.createElement('span');
      g.className = 'card__glow';
      g.setAttribute('aria-hidden', 'true');
      c.prepend(g);
    }
    c.addEventListener('pointermove', e => {
      const r = c.getBoundingClientRect();
      c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      c.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
  });
}

function mountCursor() {
  if (REDUCED || matchMedia('(pointer:coarse)').matches) return;
  const dot = document.createElement('div');
  dot.className = 'cursor';
  dot.setAttribute('aria-hidden', 'true');
  document.body.appendChild(dot);
  let x = innerWidth / 2, y = innerHeight / 2, cx = x, cy = y;
  addEventListener('pointermove', e => {
    x = e.clientX; y = e.clientY;
    dot.classList.add('is-on');
    dot.classList.toggle('is-big', !!e.target.closest('a,button,.tile,.run,.card,.person'));
  }, { passive: true });
  addEventListener('pointerleave', () => dot.classList.remove('is-on'));
  (function loop() {
    cx += (x - cx) * .18; cy += (y - cy) * .18;
    dot.style.transform = `translate3d(${cx}px,${cy}px,0)`;
    requestAnimationFrame(loop);
  })();
}

/* Footprints tracking across the hero as you move. */
function mountTrail() {
  const cv = $('#trail');
  if (!cv || REDUCED || matchMedia('(pointer:coarse)').matches) return;
  const ctx = cv.getContext('2d');
  const hero = cv.parentElement;
  let W = 0, H = 0, dpr = Math.min(devicePixelRatio || 1, 2);
  const steps = [];
  let last = null, side = 1;

  const size = () => {
    const r = hero.getBoundingClientRect();
    W = r.width; H = r.height;
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  size();
  addEventListener('resize', size);

  hero.addEventListener('pointermove', e => {
    const r = hero.getBoundingClientRect();
    const p = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (!last) { last = p; return; }
    const dx = p.x - last.x, dy = p.y - last.y;
    const d = Math.hypot(dx, dy);
    if (d < 46) return;
    const a = Math.atan2(dy, dx);
    const off = 11 * side;
    steps.push({
      x: p.x - Math.sin(a) * off,
      y: p.y + Math.cos(a) * off,
      a, t: performance.now(), side
    });
    side *= -1;
    last = p;
    if (steps.length > 26) steps.shift();
  }, { passive: true });

  const foot = (s, alpha) => {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.a + Math.PI / 2);
    ctx.scale(1, s.side);
    ctx.fillStyle = `rgba(220,50,32,${alpha})`;
    ctx.beginPath(); ctx.ellipse(0, -4, 4.6, 7.4, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(.6, 6.4, 3.4, 4.2, 0, 0, 7); ctx.fill();
    ctx.restore();
  };

  (function draw() {
    ctx.clearRect(0, 0, W, H);
    const now = performance.now();
    for (let i = steps.length - 1; i >= 0; i--) {
      const age = (now - steps[i].t) / 2600;
      if (age > 1) { steps.splice(i, 1); continue; }
      foot(steps[i], (1 - age) * .5);
    }
    requestAnimationFrame(draw);
  })();
}

/* Hero headline: lines rise out of their masks. */
function mountHeroTitle() {
  const t = $('.hero__title');
  if (!t) return;
  const lines = $$('.line > span', t);
  lines.forEach((l, i) => {
    if (REDUCED) return;
    l.style.transform = 'translateY(105%)';
    l.style.transition = `transform 1s cubic-bezier(.22,1,.36,1) ${120 + i * 110}ms`;
  });
  const rise = () => requestAnimationFrame(() => requestAnimationFrame(() => {
    lines.forEach(l => { l.style.transform = 'translateY(0)'; });
  }));

  /* While the session intro (intro.js) covers the page, the lines wait, and
     rise as it starts to wipe off rather than unseen behind it. If the intro
     fails it drops the attribute, which also lets them go. */
  const root = document.documentElement;
  const covered = () => /^(arming|running)$/.test(root.getAttribute('data-utrc-intro') || '');
  if (!covered()) return rise();
  const watch = new MutationObserver(() => {
    if (covered()) return;
    watch.disconnect();
    rise();
  });
  watch.observe(root, { attributes: true, attributeFilter: ['data-utrc-intro'] });
}

/* Subtle parallax on anything with data-para="0.15" */
function mountParallax() {
  const nodes = $$('[data-para]');
  if (!nodes.length || REDUCED) return;
  let ticking = false;
  const upd = () => {
    const vh = innerHeight;
    nodes.forEach(n => {
      const r = n.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      const k = (r.top + r.height / 2 - vh / 2) / vh;
      n.style.transform = `translate3d(0,${(k * +n.dataset.para * 100).toFixed(2)}px,0)`;
    });
    ticking = false;
  };
  addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(upd); }
  }, { passive: true });
  upd();
}

function mountMagnetic() {
  if (REDUCED || matchMedia('(pointer:coarse)').matches) return;
  $$('[data-magnetic]').forEach(b => {
    b.addEventListener('pointermove', e => {
      const r = b.getBoundingClientRect();
      const dx = (e.clientX - r.left - r.width / 2) * .22;
      const dy = (e.clientY - r.top - r.height / 2) * .3;
      b.style.transform = `translate(${dx}px,${dy}px)`;
    });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });
}

/* ==========================================================================
   8. Accordion + route maps
   ========================================================================== */
function mountAccordion() {
  $$('.acc__btn').forEach(btn => {
    const panel = btn.nextElementSibling;
    btn.setAttribute('aria-expanded', 'false');
    panel.dataset.open = 'false';
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open));
      panel.dataset.open = String(!open);
    });
  });
}

function mountRoutes() {
  $$('.route__map').forEach(svg => {
    const line = $('.line', svg);
    if (line && line.getTotalLength) line.style.setProperty('--len', Math.ceil(line.getTotalLength()));
    if (REDUCED || !('IntersectionObserver' in window)) { svg.classList.add('is-in'); return; }
    new IntersectionObserver((es, o) => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); o.unobserve(e.target); }
    }), { threshold: .3 }).observe(svg);
  });
}

/* ==========================================================================
   9. Boot
   ========================================================================== */
/* Team cards, rendered from SITE.team so next year's roster is a data edit. */
function personCard(p, i) {
  const initials = p.name.split(/\s+/).map(w => w[0]).slice(0, 2).join('');
  const shot = p.photo
    ? `<img src="assets/img/leaders/${esc(p.photo)}" alt="${esc(p.name)}"
            loading="lazy" decoding="async"
            ${p.pos ? `style="object-position:${esc(p.pos)}"` : ''}>`
    : `<span class="person__initials" aria-hidden="true">${esc(initials)}</span>`;

  return `
    <article class="person" data-reveal style="--d:${(i % 4) * 70}ms">
      <div class="person__photo${p.photo ? '' : ' person__photo--none'}">${shot}</div>
      ${p.role ? `<div class="person__role">${esc(p.role)}</div>` : ''}
      <div class="person__name">${esc(p.name)}</div>
      <p class="person__note">${esc(p.study)}</p>
      <dl class="person__meta">
        <div><dt>Favourite route</dt> <dd>${esc(p.route)}</dd></div>
        <div><dt>Ideal post-run meal</dt> <dd>${esc(p.food)}</dd></div>
      </dl>
    </article>`;
}

function mountTeam() {
  const ex = $('#team-exec'), ld = $('#team-leaders');
  if (ex) ex.innerHTML = SITE.team.exec.map(personCard).join('');
  if (ld) ld.innerHTML = SITE.team.leaders.map(personCard).join('');
}

function boot() {
  buildHeader();
  applyTheme(readTheme());
  buildFooter();
  mountTeam();
  mountMarquees();
  mountSchedule($('#schedule-list'));
  mountCountdown($('#next-run'));
  const gal = $('#gallery');
  mountGallery(gal, { limit: gal ? +gal.dataset.limit || Infinity : Infinity });
  mountCounters();
  mountCardGlow();
  mountAccordion();
  mountRoutes();
  mountHeroTitle();
  mountParallax();
  mountMagnetic();
  /* mountCursor(); — trailing cursor ring removed by request. The function and
     its .cursor styles are left in place so it can be switched back on here. */
  mountTrail();
  observeReveal();

  /* email + social links marked with data-mail / data-ig / data-wa */
  $$('[data-mail]').forEach(a => { a.href = 'mailto:' + SITE.email; if (!a.textContent.trim()) a.textContent = SITE.email; });
  /* every copy-the-email button wears the envelope, as the ig/wa buttons do */
  $$('a.btn[data-mail]').forEach(a => a.insertAdjacentHTML('afterbegin', ICON.mail));
  /* data-ig="icon" puts the Instagram glyph in front of the label, as data-wa does */
  $$('[data-ig]').forEach(a => {
    a.href = SITE.instagram;
    if (a.dataset.ig === 'icon') a.insertAdjacentHTML('afterbegin', ICON.ig);
  });
  /* data-swoosh slots hold the word "Nike" as a no-JS fallback; swap in the mark */
  $$('[data-swoosh]').forEach(el => { el.innerHTML = SWOOSH; });
  /* data-wa="icon" asks for the WhatsApp glyph in front of the label.
     With no channel URL in the config the button takes itself off the page. */
  $$('[data-wa]').forEach(a => {
    if (!SITE.whatsapp) { a.remove(); return; }
    a.href = SITE.whatsapp;
    if (a.dataset.wa === 'icon') a.insertAdjacentHTML('afterbegin', ICON.wa);
  });
  mountCopyEmail();
}

/* Clipboard, with a fallback for browsers that refuse navigator.clipboard
   outside a secure context — opening the site over file:// hits this. */
async function copyText(text) {
  try {
    if (navigator.clipboard && isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (_) { /* fall through to the old way */ }

  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (_) {
    return false;
  }
}

/* The email buttons copy the address rather than firing up a mail client.
   The mailto: href stays on the element, so middle-click, right-click and
   a no-JS visitor all still get the normal behaviour. */
/* The eye button in a password box: press to show what was typed, press again
   to hide it. Used by upload.js and by the pre-launch page in gate.js. */
function mountPasswordEye(input) {
  const wrap = document.createElement('span');
  wrap.className = 'pw';
  input.replaceWith(wrap);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'pw__eye';
  btn.setAttribute('aria-label', 'Show password');
  wrap.append(input, btn);

  const show = on => {
    input.type = on ? 'text' : 'password';
    btn.setAttribute('aria-pressed', on);
    btn.innerHTML = on ? ICON.eyeOff : ICON.eye;
  };
  show(false);
  btn.addEventListener('click', () => show(input.type === 'password'));
  if (input.form) input.form.addEventListener('submit', () => show(false));
}

function mountCopyEmail() {
  $$('a.btn[data-mail]').forEach(btn => {
    const original = btn.innerHTML;
    let timer = null;

    btn.setAttribute('aria-live', 'polite');

    btn.addEventListener('click', async e => {
      e.preventDefault();
      const ok = await copyText(SITE.email);

      if (!ok) {                       /* clipboard blocked — do the old thing */
        location.href = 'mailto:' + SITE.email;
        return;
      }

      clearTimeout(timer);
      btn.classList.add('is-copied');
      btn.innerHTML = ICON.check + 'Club email copied!';

      timer = setTimeout(() => {
        btn.classList.remove('is-copied');
        btn.innerHTML = original;
      }, 2600);
    });
  });

  /* The footer's mail square does the same thing in icon form: the envelope
     swaps for a tick and the tile goes green for a couple of seconds. */
  $$('a[data-copy-mail]').forEach(a => {
    const envelope = a.innerHTML;
    const label = a.getAttribute('aria-label') || 'Email';
    let timer = null;

    a.addEventListener('click', async e => {
      e.preventDefault();
      const ok = await copyText(SITE.email);

      if (!ok) {                       /* clipboard blocked — do the old thing */
        location.href = 'mailto:' + SITE.email;
        return;
      }

      clearTimeout(timer);
      a.classList.add('is-copied');
      a.innerHTML = ICON.check;
      a.setAttribute('aria-label', 'Club email copied');

      timer = setTimeout(() => {
        a.classList.remove('is-copied');
        a.innerHTML = envelope;
        a.setAttribute('aria-label', label);
      }, 2600);
    });
  });
}

document.readyState === 'loading'
  ? document.addEventListener('DOMContentLoaded', boot)
  : boot();
