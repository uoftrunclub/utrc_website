/* ==========================================================================
   UTRC — exec photo upload page.

   Talks to the Cloudflare Worker in upload-worker/, which checks the password
   and hands back a one-time address for each file. The browser then sends the
   file straight to Google Drive. tools/sync-drive.js does the rest.
   ========================================================================== */
(function () {
  'use strict';

  /* The Worker's address, printed by "npx wrangler deploy".
     Looks like https://utrc-photo-upload.SOMETHING.workers.dev */
  const LIVE = 'https://utrc-photo-upload.utrcupload.workers.dev';

  const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
  const API = LOCAL ? 'http://localhost:8787' : LIVE.replace(/\/$/, '');
  const KEY = 'utrc-upload-session';
  const AT_ONCE = 3, TRIES = 5, PAGE = 60, MAX_HIGHLIGHTS = 10;

  const el = id => document.getElementById(id);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  function say(id, text = '', tone = '') {
    el(id).textContent = text;
    el(id).className = 'up-msg' + (tone ? ' is-' + tone : '');
  }

  let session = null;
  try { session = localStorage.getItem(KEY); } catch (_) {}

  let runs = [], items = [], picked = [], saved = [], shown = PAGE;
  let loadNo = 0, busy = false, saving = false, failed = [];
  const local = new Map();          /* Drive ID -> small preview made here */

  /* ---- talking to the Worker ------------------------------------------- */
  async function api(method, path, body) {
    let res;
    try {
      res = await fetch(API + path, { method,
        headers: { ...(session ? { authorization: 'Bearer ' + session } : {}),
                   ...(body ? { 'content-type': 'application/json' } : {}) },
        body: body && JSON.stringify(body) });
    } catch (_) {
      throw new Error('Could not reach the upload server. Check your connection and try again.');
    }
    const out = await res.json().catch(() => ({}));
    if (res.ok) return out;
    if (res.status === 401 && path !== '/login') signOut('Please enter the password again.');
    throw Object.assign(new Error(out.error || 'Something went wrong. Try again.'), { status: res.status });
  }

  /* ---- signing in ------------------------------------------------------ */
  function signOut(message) {
    session = null;
    try { localStorage.removeItem(KEY); } catch (_) {}
    el('upApp').hidden = true;
    el('upLogin').hidden = false;
    say('upLoginMsg', message, 'bad');
  }

  mountPasswordEye(el('upPw'));      /* from main.js */
  el('upLogin').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = e.target.querySelector('[type="submit"]');
    btn.disabled = true;
    say('upLoginMsg', 'Checking…');
    try {
      session = (await api('POST', '/login', { password: el('upPw').value })).token;
      try { localStorage.setItem(KEY, session); } catch (_) {}
      el('upPw').value = '';
      await start();
    } catch (err) { say('upLoginMsg', err.message, 'bad'); }
    btn.disabled = false;
  });
  el('upOut').addEventListener('click', () => { if (!busy && okToLeave()) signOut(); });

  async function start() {
    runs = (await api('GET', '/runs')).runs;
    el('upLogin').hidden = true;
    el('upApp').hidden = false;
    const past = runs.find(r => r.date <= today());
    fillRuns((past || runs[runs.length - 1] || {}).id);
    await openRun();
  }

  /* ---- step 1: the run ------------------------------------------------- */
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(new Date());
  const run = () => runs.find(r => r.id === el('upRun').value);
  function label(r) {
    const day = new Date(r.date + 'T12:00:00').toLocaleDateString('en-CA',
      { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    const name = r.name.slice(11).replace(/-/g, ' ');
    return /^(mon|tues|wednes|thurs|fri|satur|sun)day$/i.test(name) || !name ? day : `${day}: ${name}`;
  }

  let current = '';
  function fillRuns(id) {
    const now = today(), sel = el('upRun');
    sel.textContent = '';
    const group = (title, list) => {
      if (!list.length) return;
      const g = document.createElement('optgroup');
      g.label = title;
      list.forEach(r => g.append(new Option(label(r), r.id)));
      sel.append(g);
    };
    group('Recent', runs.filter(r => r.date <= now));
    group('Coming up', runs.filter(r => r.date > now).reverse());
    if (id) sel.value = id;
    current = sel.value;
  }

  const unsaved = () => picked.join() !== saved.join();
  const okToLeave = () => !unsaved() || confirm('Your highlights aren’t saved. Leave them?');

  el('upRun').addEventListener('change', () => {
    if (!okToLeave()) { el('upRun').value = current; return; }
    current = el('upRun').value;
    openRun();
  });

  async function openRun() {
    const r = run();
    el('upFiles').disabled = !r;
    el('upProgress').hidden = true;
    failed = []; items = []; picked = []; saved = []; shown = PAGE;
    ['upLinkMsg', 'upSaveMsg', 'upRunMsg'].forEach(id => say(id));
    draw();
    if (!r) { say('upRunMsg', 'No runs yet. Add one below “The run isn’t listed”.'); return; }
    el('upRunLink').href = el('upRunLink2').href = r.url;
    el('upRunName').textContent = r.name;
    await loadMedia();
  }

  el('upNewForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (busy || !okToLeave()) return;
    const btn = e.target.querySelector('button');
    btn.disabled = true;
    try {
      const made = (await api('POST', '/runs', { date: el('upDate').value, name: el('upName').value })).run;
      if (!runs.some(r => r.id === made.id)) runs.push(made);
      runs.sort((a, b) => b.name.localeCompare(a.name));
      fillRuns(made.id);
      e.target.reset();
      el('upNew').open = false;
      await openRun();
      say('upRunMsg', `${label(made)} is selected.`, 'good');
    } catch (err) { say('upRunMsg', err.message, 'bad'); }
    btn.disabled = false;
  });

  /* ---- step 2: uploading ----------------------------------------------- */
  const drop = el('upDrop');
  el('upFiles').addEventListener('change', e => { const f = [...e.target.files]; e.target.value = ''; upload(f); });
  ['dragover', 'dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => {
    e.preventDefault();
    drop.classList.toggle('is-over', t === 'dragover');
    if (t === 'drop') upload([...e.dataTransfer.files]);
  }));
  el('upRetry').addEventListener('click', () => upload(failed.map(f => f.file)));

  /* While files are going up, the run they are going to cannot change. */
  function lock(on) {
    busy = on;
    ['upRun', 'upFiles', 'upOut'].forEach(id => { el(id).disabled = on; });
    el('upNewForm').querySelector('button').disabled = on;
    el('upLinkForm').querySelector('button').disabled = on;
  }

  async function upload(files) {
    const r = run();
    if (busy || !r || !files.length) return;
    lock(true);
    failed = [];
    el('upProgress').hidden = false;
    el('upRetry').hidden = true;
    el('upFailed').textContent = '';

    /* Same name and size already in this run: it is the same photo. */
    const have = new Set(items.filter(i => i.size).map(i => i.name + '|' + i.size));
    const todo = files.filter(f => {
      const k = f.name + '|' + f.size;
      return !have.has(k) && have.add(k);
    });
    const skipped = files.length - todo.length;
    const total = todo.reduce((n, f) => n + f.size, 0) || 1;
    const sent = new Map();
    let done = 0, next = 0, awake = null;
    try { awake = await navigator.wakeLock.request('screen'); } catch (_) {}

    const paint = () => {
      el('upBar').value = todo.length ? [...sent.values()].reduce((a, b) => a + b, 0) / total : 1;
      el('upStatus').textContent = `Uploading ${done} of ${todo.length}. Keep this page open.`;
    };
    paint();
    await Promise.all(Array.from({ length: Math.min(AT_ONCE, todo.length) }, async () => {
      while (next < todo.length) {
        const file = todo[next++];
        try {
          const made = await sendFile(r, file, n => { sent.set(file, n); paint(); });
          sent.set(file, file.size);
          done++;
          const small = await preview(file);
          if (small) local.set(made.id, small);
          items.push({ id: made.id, name: file.name, size: file.size, highlight: 0,
                       kind: /^video\//.test(file.type) || /\.(mp4|webm|mov|m4v)$/i.test(file.name) ? 'video' : 'image' });
          draw();
        } catch (err) { failed.push({ file, why: err.message }); }
        paint();
      }
    }));
    if (awake) awake.release().catch(() => {});
    lock(false);

    el('upStatus').textContent = [
      done ? `${plural(done, 'file')} uploaded. Now pick the highlights below.` : '',
      skipped ? `${plural(skipped, 'file')} skipped, already in this run.` : '',
      failed.length ? `${plural(failed.length, 'file')} failed:` : '',
    ].filter(Boolean).join(' ');
    failed.forEach(f => {
      const li = document.createElement('li');
      li.textContent = `${f.file.name}: ${f.why}`;
      el('upFailed').append(li);
    });
    el('upRetry').hidden = !failed.length;
    if (done && session) await loadMedia();
  }

  /* One file. If the connection drops, ask Google how much arrived and carry
     on from there. */
  async function sendFile(r, file, progress) {
    let target = null, from = 0;
    for (let attempt = 1; ; attempt++) {
      try {
        if (!target) {
          target = (await api('POST', `/runs/${r.id}/upload`,
            { name: file.name, type: file.type, size: file.size })).uploadUrl;
          from = 0;
        } else {
          const at = await put(target, null, `bytes */${file.size}`);
          if (at.done) return at.done;
          from = at.next;
        }
        const res = await put(target, file.slice(from),
          `bytes ${from}-${file.size - 1}/${file.size}`, n => progress(from + n));
        if (res.done) return res.done;
        throw new Error('The upload stopped part-way.');
      } catch (err) {
        if (err.gone) target = null;                 /* address expired: start over */
        const final = err.status && err.status < 500 && !err.gone;
        if (final || attempt >= TRIES) throw err;
        await wait(1000 * 2 ** (attempt - 1));
      }
    }
  }

  function put(url, blob, range, progress) {
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open('PUT', url);
      x.setRequestHeader('Content-Range', range);
      if (progress) x.upload.onprogress = e => progress(e.loaded);
      x.onload = () => {
        if (x.status === 200 || x.status === 201) {
          try { return resolve({ done: JSON.parse(x.responseText) }); } catch (_) {}
        }
        if (x.status === 308) {
          const m = (x.getResponseHeader('Range') || '').match(/-(\d+)$/);
          return resolve({ next: m ? +m[1] + 1 : 0 });
        }
        reject(Object.assign(new Error('Drive did not accept the file.'), { gone: x.status >= 400 && x.status < 500 }));
      };
      x.onerror = () => reject(new Error('The connection dropped.'));
      x.send(blob);
    });
  }

  /* A small copy for the grid, since Drive takes a while to make its own.
     Returns nothing for formats this browser can't draw. */
  async function preview(file) {
    if (/^video\//.test(file.type)) return null;
    try {
      const bmp = await createImageBitmap(file);
      const k = Math.min(1, 480 / Math.min(bmp.width, bmp.height));
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      bmp.close();
      return await new Promise(done => c.toBlob(b => done(b && URL.createObjectURL(b)), 'image/jpeg', .8));
    } catch (_) { return null; }
  }

  /* ---- linking a big folder -------------------------------------------- */
  el('upLinkForm').addEventListener('submit', async e => {
    e.preventDefault();
    const r = run();
    if (!r || busy) return;
    lock(true);
    say('upLinkMsg', 'Linking…');
    try {
      const out = await api('POST', `/runs/${r.id}/link`, { url: el('upLink').value.trim() });
      el('upLink').value = '';
      say('upLinkMsg', `Linked “${out.name}” with ${plural(out.count, 'file')}. You can pick highlights from it below.`, 'good');
      await loadMedia();
    } catch (err) { say('upLinkMsg', err.message, 'bad'); }
    lock(false);
  });

  /* ---- step 3: highlights ---------------------------------------------- */
  async function loadMedia() {
    const r = run(), no = ++loadNo;
    if (!items.length) say('upMediaMsg', 'Loading photos…');
    try {
      const got = (await api('GET', `/runs/${r.id}/media`)).items;
      if (no !== loadNo) return;                     /* another run was opened */
      const keep = unsaved() ? picked : null;        /* don't lose taps mid-upload */
      items = got;
      saved = got.filter(i => i.highlight).sort((a, b) => a.highlight - b.highlight).map(i => i.id);
      picked = keep ? keep.filter(id => got.some(i => i.id === id)) : [...saved];
      draw();
    } catch (err) { if (no === loadNo) say('upMediaMsg', err.message, 'bad'); }
  }

  function tile(i) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'up-pic';
    b.dataset.id = i.id;
    const name = document.createElement('small');
    name.textContent = i.name;
    b.append(name);
    const src = local.get(i.id) || (i.thumb && API + i.thumb);
    if (src) {
      const img = new Image();
      img.alt = '';
      img.loading = 'lazy';
      img.onerror = () => img.remove();              /* leaves the file name */
      img.src = src;
      b.append(img);
    }
    if (i.kind === 'video') b.append(Object.assign(document.createElement('em'), { textContent: 'Video' }));
    b.append(document.createElement('i'));
    return b;
  }

  /* Tiles are kept between draws so thumbnails don't reload on every tap. */
  const tiles = new Map();
  function draw() {
    const grid = el('upGrid');
    /* current highlights first, so they are never hidden behind "Show more" */
    const list = [...items].sort((a, b) => saved.includes(b.id) - saved.includes(a.id));
    const want = list.slice(0, shown).map(i => {
      const old = tiles.get(i.id);
      if (old && (old.querySelector('img') || !i.thumb || old.dataset.thumb)) return old;
      const t = tile(i);
      if (i.thumb) t.dataset.thumb = '1';
      tiles.set(i.id, t);
      return t;
    });
    if (want.length !== grid.children.length || want.some((t, n) => grid.children[n] !== t)) grid.replaceChildren(...want);
    want.forEach(t => {
      const n = picked.indexOf(t.dataset.id) + 1;
      t.setAttribute('aria-pressed', String(n > 0));
      t.setAttribute('aria-label', t.querySelector('small').textContent + (n ? `, highlight ${n}` : ''));
      t.querySelector('i').textContent = n || '';
    });
    el('upMore').hidden = items.length <= shown;
    el('upSave').hidden = !unsaved();
    say('upMediaMsg', items.length ? '' : 'No photos in this run yet.');
  }

  el('upGrid').addEventListener('click', e => {
    const t = e.target.closest('.up-pic');
    if (!t || saving) return;
    const id = t.dataset.id;
    if (picked.includes(id)) picked = picked.filter(p => p !== id);
    else if (picked.length >= MAX_HIGHLIGHTS) return say('upSaveMsg', `That’s the most you can pick (${MAX_HIGHLIGHTS}). Tap one to remove it first.`, 'bad');
    else picked = [...picked, id];
    say('upSaveMsg');
    draw();
  });
  el('upMore').addEventListener('click', () => { shown += PAGE; draw(); });
  el('upUndo').addEventListener('click', () => { if (!saving) { picked = [...saved]; say('upSaveMsg'); draw(); } });

  el('upSaveBtn').addEventListener('click', async () => {
    if (saving) return;
    const r = run(), ids = [...picked];
    saving = true;
    el('upSaveBtn').disabled = el('upRun').disabled = true;
    say('upSaveMsg', 'Saving…');
    try {
      await api('PUT', `/runs/${r.id}/highlights`, { ids });
      saved = ids;
      say('upSaveMsg', ids.length ? `${plural(ids.length, 'highlight')} saved.` : 'Highlights cleared.', 'good');
    } catch (err) { say('upSaveMsg', err.message, 'bad'); }
    saving = false;
    el('upSaveBtn').disabled = false;
    el('upRun').disabled = busy;
    draw();
  });

  addEventListener('beforeunload', e => { if (busy || saving || unsaved()) e.preventDefault(); });

  /* ---- go -------------------------------------------------------------- */
  if (!API) signOut('The uploader isn’t connected yet.');
  else if (session) start().catch(err => { if (session) { el('upLogin').hidden = false; say('upLoginMsg', err.message, 'bad'); } });
  else signOut();
}());
