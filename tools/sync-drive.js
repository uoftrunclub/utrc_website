/* ==========================================================================
   UTRC — sync run photos from the club Google Drive

     node tools/sync-drive.js
     node tools/sync-drive.js --from "_drive-upload/UTRC Run Photos"

   Reads the "UTRC Run Photos" folder on Drive, one subfolder per run, and
   rebuilds gallery/runs.js from it. This is what the GitHub Actions workflow
   runs every couple of hours; it replaces new-run.ps1 for the live site.

   For each run folder it:
     - downloads any photo or video it has not seen before
     - resizes photos to 1800px on the long edge, applies the EXIF rotation,
       and writes a JPEG with no metadata at all (so no GPS)
     - re-encodes videos to 1280px H.264 MP4 with metadata removed, plus a
       poster frame (needs ffmpeg; videos are skipped with a warning without it)
     - puts the contents of its `highlights` subfolder first, marked as the
       feature tile, then its own photos, then those in any other subfolder
       (one level down, not further)
     - drops anything that has been deleted from Drive

   Drive shortcuts are followed wherever a folder or photo could be. A
   shortcut in a run folder adds the photos in the folder it points to; a
   shortcut at the top level named like a run folder IS that run. The target
   must be shared with the service account, or "anyone with the link" -- one
   that is not is skipped with a warning.

   Processed files go to 01_main/gallery/drive/, named by Drive file ID, with
   _manifest.json beside them recording what each one was made from. Keep that
   folder between runs (the workflow caches it) and only new or changed files
   are downloaded.

   An optional info.txt in a run folder overrides the guesses:

       title = Halloween Night Run
       where = Queen's Park
       type  = special

   Credentials come from the environment:

     GDRIVE_SA_KEY     the service account's JSON key: the JSON itself, or a
                       path to the .json file when running locally
     GDRIVE_FOLDER_ID  the ID of "UTRC Run Photos", from its Drive URL

   --from <dir> reads a local folder tree laid out the same way instead of
   Drive. Useful for previewing a batch before it goes up.
   ========================================================================== */

const fs     = require('fs');
const os     = require('os');
const path   = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const { promisify } = require('util');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');

const sharp       = require('sharp');
const heicConvert = require('heic-convert');

const run = promisify(execFile);

const ROOT     = path.join(__dirname, '..');
const GALLERY  = path.join(ROOT, '01_main', 'gallery');
const OUT_DIR  = path.join(GALLERY, 'drive');
const MANIFEST = path.join(OUT_DIR, '_manifest.json');
const RUNS_JS  = path.join(GALLERY, 'runs.js');

/* Bump PROCESS_VERSION after changing any of these and every file is
   re-made from the original on the next sync. */
const PROCESS_VERSION   = 1;
const PHOTO_LONG_EDGE   = 1800;
const PHOTO_QUALITY     = 80;
const VIDEO_LONG_EDGE   = 1280;
const MAX_VIDEO_SECONDS = 60;
const WORKERS           = 3;

/* GitHub Pages refuses sites over 1 GB. Warn well before that. */
const SIZE_WARNING_MB = 800;

const DOW = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const DEFAULT_TITLE = { 1: 'Monday 5K', 3: 'Wednesday 5K', 6: 'Saturday Café Run' };
const RUN_TYPE      = { 1: 'monday', 3: 'wednesday', 6: 'saturday' };

const IMAGE_EXT = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.heic', '.heif', '.tif', '.tiff'];
const VIDEO_EXT = ['.mp4', '.webm', '.mov', '.m4v'];
const FOLDER_RE = /^(\d{4})-(\d{2})-(\d{2})(?:-(.+))?$/;

const IN_ACTIONS = !!process.env.GITHUB_ACTIONS;
const step = msg => console.log('  ' + msg);
const warn = msg => console.log(IN_ACTIONS ? `::warning::${msg}` : `  ! ${msg}`);
const fail = msg => {
  console.error(IN_ACTIONS ? `::error::${msg}` : `\n  ${msg}\n`);
  process.exit(1);
};
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---- sources ------------------------------------------------------------
   Both expose the same four calls, and both describe an entry as
   { id, name, folder, mime, version }. `version` changes whenever the file's
   contents do, which is what decides whether it is downloaded again. list()
   takes an entry (or { id } for the root), so a folder reached through a
   shortcut keeps the resource key it needs. */

const DRIVE_API     = 'https://www.googleapis.com/drive/v3';
const FOLDER_MIME   = 'application/vnd.google-apps.folder';
const SHORTCUT_MIME = 'application/vnd.google-apps.shortcut';
const FILE_FIELDS   = 'id,name,mimeType,md5Checksum,modifiedTime,resourceKey';

function driveSource(key, rootId) {
  let token = null, expires = 0;

  /* Service-account sign-in: a JWT signed with the account's private key,
     traded for an hour-long access token. Read-only scope. */
  async function auth() {
    if (token && Date.now() < expires - 5 * 60e3) return token;
    const now = Math.floor(Date.now() / 1000);
    const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
    const unsigned = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({
      iss:   key.client_email,
      scope: 'https://www.googleapis.com/auth/drive.readonly',
      aud:   'https://oauth2.googleapis.com/token',
      iat:   now,
      exp:   now + 3600,
    });
    const sig = crypto.sign('RSA-SHA256', Buffer.from(unsigned), key.private_key).toString('base64url');
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion:  unsigned + '.' + sig,
      }),
    });
    if (!res.ok) throw new Error(`Google sign-in failed (${res.status}): ${await res.text()}`);
    const j = await res.json();
    token = j.access_token;
    expires = Date.now() + j.expires_in * 1000;
    return token;
  }

  /* Retries rate limits and Google's own hiccups; anything else is fatal,
     because a half-read Drive would otherwise look like deleted photos.
     Older link-shared files also need their resource key sent alongside. */
  async function get(url, entry = {}) {
    for (let attempt = 1; ; attempt++) {
      const headers = { authorization: `Bearer ${await auth()}` };
      if (entry.resourceKey) headers['x-goog-drive-resource-keys'] = `${entry.id}/${entry.resourceKey}`;
      const res = await fetch(url, { headers });
      if (res.ok) return res;
      if ((res.status === 429 || res.status >= 500) && attempt < 5) {
        await sleep(attempt * 2000);
        continue;
      }
      const err = new Error(`Drive request failed (${res.status}) ${url.split('?')[0]}\n${await res.text()}`);
      err.status = res.status;
      throw err;
    }
  }

  const entryOf = (f, name = f.name) => ({
    id: f.id, name, mime: f.mimeType, resourceKey: f.resourceKey,
    folder: f.mimeType === FOLDER_MIME,
    version: f.md5Checksum || f.modifiedTime,
  });

  /* A shortcut becomes the thing it points to, under the shortcut's own name
     (that is what people see, and rename, in the run folder). Looking the
     target up also proves the service account can read it. A target that
     can't be read is left out rather than failing the whole sync -- its
     photos come down from the site, which is right if sharing was revoked. */
  async function follow(s) {
    const d = s.shortcutDetails || {};
    const q = new URLSearchParams({ fields: FILE_FIELDS + ',trashed', supportsAllDrives: 'true' });
    try {
      const res = await get(`${DRIVE_API}/files/${d.targetId}?${q}`,
                            { id: d.targetId, resourceKey: d.targetResourceKey });
      const f = await res.json();
      if (f.trashed) return null;   /* deleted, but still in the trash */
      return entryOf(f, s.name);
    } catch (e) {
      if (e.status !== 403 && e.status !== 404) throw e;
      warn(`Skipping shortcut "${s.name}": the service account can't open what it points to. ` +
           `Share the target with ${key.client_email}, or set it to "Anyone with the link".`);
      return null;
    }
  }

  return {
    rootId,
    label: 'Google Drive',

    /* Where a visitor can browse and bulk-download a run. Only works while
       the folder is shared "Anyone with the link". */
    linkFor(folder) {
      return `https://drive.google.com/drive/folders/${folder.id}` +
             (folder.resourceKey ? `?resourcekey=${folder.resourceKey}` : '');
    },

    async check() {
      const q = new URLSearchParams({ fields: 'id,name,mimeType', supportsAllDrives: 'true' });
      const res = await fetch(`${DRIVE_API}/files/${rootId}?${q}`,
        { headers: { authorization: `Bearer ${await auth()}` } });
      if (res.status === 404) {
        throw new Error(`Drive folder ${rootId} not found. Check GDRIVE_FOLDER_ID, and that the ` +
                        `folder is shared with ${key.client_email}.`);
      }
      if (!res.ok) throw new Error(`Drive request failed (${res.status})\n${await res.text()}`);
      const f = await res.json();
      if (f.mimeType !== FOLDER_MIME) throw new Error(`"${f.name}" is a file, not a folder.`);
      return f.name;
    },

    async list(folder) {
      const out = [];
      let pageToken = '';
      do {
        const q = new URLSearchParams({
          q: `'${folder.id}' in parents and trashed = false`,
          fields: `nextPageToken,files(${FILE_FIELDS},shortcutDetails)`,
          pageSize: '1000',
          supportsAllDrives: 'true',
          includeItemsFromAllDrives: 'true',
        });
        if (pageToken) q.set('pageToken', pageToken);
        const j = await (await get(`${DRIVE_API}/files?${q}`, folder)).json();
        for (const f of j.files) {
          const e = f.mimeType === SHORTCUT_MIME ? await follow(f) : entryOf(f);
          if (e) out.push(e);
        }
        pageToken = j.nextPageToken;
      } while (pageToken);
      return out;
    },

    async download(file, dest) {
      const res = await get(`${DRIVE_API}/files/${file.id}?alt=media&supportsAllDrives=true`, file);
      await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(dest));
    },

    async readText(file) {
      const res = await get(`${DRIVE_API}/files/${file.id}?alt=media&supportsAllDrives=true`, file);
      return res.text();
    },
  };
}

function localSource(dir) {
  return {
    rootId: dir,
    label: dir,
    linkFor() { return ''; },
    async check() {
      if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) throw new Error(`No folder at ${dir}`);
      return path.basename(dir);
    },
    async list(folder) {
      return fs.readdirSync(folder.id, { withFileTypes: true }).map(e => {
        const full = path.join(folder.id, e.name);
        const st = fs.statSync(full);
        return { id: full, name: e.name, folder: e.isDirectory(), version: `${st.size}-${st.mtimeMs}` };
      });
    },
    async download(file, dest) { fs.copyFileSync(file.id, dest); },
    async readText(file) { return fs.readFileSync(file.id, 'utf8'); },
  };
}

/* ---- naming ------------------------------------------------------------ */
function parseLocal(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/* Words typed with capitals keep them (UTRC, McGill), and a lone x stays
   lower-case as in "UTRC x UTOC". Everything else gets an initial capital. */
function titleCase(slug) {
  return slug.split('-').filter(Boolean)
    .map(w => /^\d+k$/i.test(w) ? w.toUpperCase()
            : /[A-Z]/.test(w) || w === 'x' ? w
            : w[0].toUpperCase() + w.slice(1))
    .join(' ');
}

function readInfo(text) {
  const info = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z]+)\s*=\s*(.+?)\s*$/);
    if (m) info[m[1].toLowerCase()] = m[2];
  }
  return info;
}

function kindOf(f) {
  const ext = path.extname(f.name).toLowerCase();
  if (IMAGE_EXT.includes(ext)) return 'image';
  if (VIDEO_EXT.includes(ext)) return 'video';
  if (f.mime && f.mime.startsWith('image/') && f.mime !== 'image/svg+xml') return 'image';
  if (f.mime && f.mime.startsWith('video/')) return 'video';
  return null;
}

/* Output files are named after the source's ID. Drive IDs are already
   filename-safe; local paths, and anything starting with the underscore that
   make-deploy.js treats as private, are hashed instead. */
const safeName = id => /^[A-Za-z0-9][\w-]*$/.test(id)
  ? id
  : crypto.createHash('sha1').update(id).digest('hex').slice(0, 20);

const byName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });

/* ---- processing -------------------------------------------------------- */
let ffmpegReady = null;
async function hasFfmpeg() {
  if (ffmpegReady === null) {
    try { await run('ffmpeg', ['-version']); await run('ffprobe', ['-version']); ffmpegReady = true; }
    catch { ffmpegReady = false; }
  }
  return ffmpegReady;
}

async function makePhoto(src, out, file) {
  const ext = path.extname(file.name).toLowerCase();
  let input = src;
  /* sharp's bundled libvips reads AVIF but not iPhone HEIC, so decode that first. */
  if (ext === '.heic' || ext === '.heif' || /image\/hei[cf]/.test(file.mime || '')) {
    input = Buffer.from(await heicConvert({
      buffer: fs.readFileSync(src), format: 'JPEG', quality: 0.95,
    }));
  }
  /* sharp writes no metadata unless asked to, so EXIF and GPS go with it. */
  const info = await sharp(input, { failOn: 'none' })
    .rotate()
    .resize({ width: PHOTO_LONG_EDGE, height: PHOTO_LONG_EDGE, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: PHOTO_QUALITY, mozjpeg: true })
    .toFile(out);
  return { w: info.width, h: info.height };
}

async function makeVideo(src, out, poster) {
  const L = VIDEO_LONG_EDGE;
  const fit = `scale='if(gt(iw,ih),trunc(min(${L},iw)/2)*2,-2)':'if(gt(iw,ih),-2,trunc(min(${L},ih)/2)*2)'`;
  const { stdout: dur } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration',
                                                '-of', 'csv=p=0', src]);
  if (parseFloat(dur) > MAX_VIDEO_SECONDS) {
    warn(`Video longer than ${MAX_VIDEO_SECONDS}s, keeping the first ${MAX_VIDEO_SECONDS}s.`);
  }
  await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', src,
    '-t', String(MAX_VIDEO_SECONDS),
    '-map', '0:v:0', '-map', '0:a:0?',
    '-map_metadata', '-1', '-map_metadata:s:v', '-1', '-map_metadata:s:a', '-1', '-map_chapters', '-1',
    '-vf', fit,
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '96k',
    '-movflags', '+faststart', out], { maxBuffer: 16 << 20 });

  for (const at of ['0.5', '0']) {
    try {
      await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-ss', at, '-i', out,
                           '-frames:v', '1', '-q:v', '4', poster]);
      if (fs.existsSync(poster)) break;
    } catch { /* clip shorter than half a second: try the first frame */ }
  }

  const { stdout } = await run('ffprobe', ['-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', out]);
  const [w, h] = stdout.trim().split('x').map(Number);
  return { w, h };
}

/* Runs fn over items, a few at a time. */
async function pool(items, n, fn) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (next < items.length) await fn(items[next++]);
  }));
}

/* ---- runs.js ----------------------------------------------------------- */
function writeRunsJs(posts) {
  const s = JSON.stringify;
  const lines = [
    '/* ===========================================================================',
    '   GENERATED FILE - do not edit by hand.',
    '   Rebuilt by tools/sync-drive.js from the club Google Drive.',
    `   Last build: ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`,
    '   =========================================================================== */',
    'window.UTRC_RUNS = {',
    `  generated: ${s(new Date().toISOString().slice(0, 19))},`,
    '  posts: [',
  ];
  posts.forEach((p, i) => {
    lines.push('    {',
      `      id: ${s(p.id)},`,
      `      date: ${s(p.date)},`,
      `      title: ${s(p.title)},`,
      `      type: ${s(p.type)},`,
      `      where: ${s(p.where)},`,
      ...(p.drive ? [`      drive: ${s(p.drive)},`] : []),
      '      media: [');
    p.media.forEach((m, j) => {
      const extra = (m.poster ? `, poster: ${s(m.poster)}` : '') + (m.feature ? ', feature: true' : '');
      lines.push(`        { src: ${s(m.src)}, type: ${s(m.type)}, w: ${m.w}, h: ${m.h}${extra} }` +
                 (j < p.media.length - 1 ? ',' : ''));
    });
    lines.push('      ]', i < posts.length - 1 ? '    },' : '    }');
  });
  lines.push('  ]', '};', '');
  fs.writeFileSync(RUNS_JS, lines.join('\n'));
}

/* ---- main -------------------------------------------------------------- */
async function main() {
  const args = process.argv.slice(2);
  const fromIdx = args.indexOf('--from');

  let source;
  if (fromIdx >= 0) {
    if (!args[fromIdx + 1]) fail('--from needs a folder, e.g.  --from "_drive-upload/UTRC Run Photos"');
    source = localSource(path.resolve(args[fromIdx + 1]));
  } else {
    const rawKey = (process.env.GDRIVE_SA_KEY || '').trim();
    const folderId = (process.env.GDRIVE_FOLDER_ID || '').trim();
    if (!rawKey || !folderId) {
      fail('GDRIVE_SA_KEY and GDRIVE_FOLDER_ID must both be set. On GitHub they are repository ' +
           'secrets (Settings > Secrets and variables > Actions). To try it without Drive, use ' +
           '--from <folder>.');
    }
    let key;
    try { key = JSON.parse(rawKey.startsWith('{') ? rawKey : fs.readFileSync(rawKey, 'utf8')); }
    catch (e) { fail(`GDRIVE_SA_KEY is not valid service-account JSON (${e.message}).`); }
    if (!key.client_email || !key.private_key) fail('GDRIVE_SA_KEY is missing client_email or private_key.');
    source = driveSource(key, folderId);
  }

  console.log('\n  UTRC Drive sync');
  console.log('  ---------------');
  step(`Reading "${await source.check()}" from ${source.label}`);

  fs.mkdirSync(OUT_DIR, { recursive: true });
  let manifest = { files: {} };
  try { manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8')); } catch { /* first run */ }
  const prevFiles = manifest.files || {};
  const nextFiles = {};

  /* 1. Walk the tree. Everything is read before anything is written, so a
        failure part-way leaves the last good build untouched. */
  const runs = [];
  let empty = 0;
  for (const dir of (await source.list({ id: source.rootId })).filter(e => e.folder).sort(byName).reverse()) {
    const m = dir.name.match(FOLDER_RE);
    if (!m) { warn(`Skipping folder "${dir.name}" (name must start with a date, YYYY-MM-DD).`); continue; }

    const iso = `${m[1]}-${m[2]}-${m[3]}`;
    const d = parseLocal(iso);
    if (isNaN(d) || d.getMonth() !== +m[2] - 1) { warn(`Skipping "${dir.name}" (not a real date).`); continue; }

    const entries = await source.list(dir);
    const media = list => list.filter(e => !e.folder && kindOf(e)).sort(byName);
    const subs = entries.filter(e => e.folder).sort(byName);
    const hl = subs.find(e => e.name.toLowerCase() === 'highlights');
    const highlights = hl ? media(await source.list(hl)) : [];
    const rest = media(entries);
    for (const sub of subs) if (sub !== hl) rest.push(...media(await source.list(sub)));

    if (!highlights.length && !rest.length) { empty++; continue; }

    const infoFile = entries.find(e => !e.folder && e.name.toLowerCase() === 'info.txt');
    const info = infoFile ? readInfo(await source.readText(infoFile)) : {};

    /* A slug that is only a weekday name is the scaffold's placeholder, not a
       title. If it names the wrong weekday, the date wins. */
    let slug = m[4] || '';
    const lower = slug.toLowerCase();
    const named = DOW.indexOf(lower.split('-')[0]);
    if (named >= 0 && named !== d.getDay()) {
      warn(`"${dir.name}" says ${DOW[named]} but ${iso} is a ${DOW[d.getDay()]}. Using the date.`);
      if (lower === DOW[named]) slug = '';
    }
    if (lower === DOW[d.getDay()]) slug = '';

    runs.push({
      id:    dir.name,
      date:  iso,
      title: info.title || (slug ? titleCase(slug) : DEFAULT_TITLE[d.getDay()] || `${titleCase(DOW[d.getDay()])} Run`),
      type:  (info.type || RUN_TYPE[d.getDay()] || 'special').toLowerCase(),
      where: info.where || '',
      drive: source.linkFor(dir),
      /* the same photo reached twice (a shortcut beside its original) posts once */
      items: [...highlights.map(f => ({ f, feature: true })), ...rest.map(f => ({ f, feature: false }))]
        .filter((it, i, all) => all.findIndex(o => o.f.id === it.f.id) === i),
    });
  }

  /* 2. Make whatever is new. Unchanged files are reused from the cache. */
  const all = runs.flatMap(r => r.items);
  const todo = [];
  for (const it of all) {
    const k = it.f.id;
    const version = `${PROCESS_VERSION}:${it.f.version}`;
    const prev = prevFiles[k];
    if (prev && prev.version === version && fs.existsSync(path.join(OUT_DIR, prev.file))) {
      nextFiles[k] = prev;
    } else if (!nextFiles[k]) {
      nextFiles[k] = { version, pending: true };
      todo.push(it);
    }
  }

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'utrc-sync-'));
  let made = 0, failed = 0, noVideo = 0;
  try {
    await pool(todo, WORKERS, async ({ f }) => {
      const kind = kindOf(f);
      const base = safeName(f.id);
      if (kind === 'video' && !(await hasFfmpeg())) { noVideo++; delete nextFiles[f.id]; return; }

      const src = path.join(tmp, base + path.extname(f.name).toLowerCase());
      try {
        await source.download(f, src);
        let rec;
        if (kind === 'image') {
          rec = { file: base + '.jpg', ...(await makePhoto(src, path.join(OUT_DIR, base + '.jpg'), f)) };
        } else {
          const poster = base + '.poster.jpg';
          rec = { file: base + '.mp4', ...(await makeVideo(src, path.join(OUT_DIR, base + '.mp4'),
                                                           path.join(OUT_DIR, poster))) };
          if (fs.existsSync(path.join(OUT_DIR, poster))) rec.poster = poster;
        }
        nextFiles[f.id] = { version: nextFiles[f.id].version, kind, name: f.name, ...rec };
        made++;
        step(`+ ${f.name}`);
      } catch (e) {
        warn(`Could not process "${f.name}": ${e.message.split('\n')[0]}`);
        delete nextFiles[f.id];
        failed++;
      } finally {
        fs.rmSync(src, { force: true });
      }
    });
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  if (noVideo) warn(`${noVideo} video(s) skipped: ffmpeg is not installed.`);

  /* 3. Anything on disk that Drive no longer has is removed. */
  const keep = new Set(['_manifest.json']);
  for (const r of Object.values(nextFiles)) { keep.add(r.file); if (r.poster) keep.add(r.poster); }
  let removed = 0;
  for (const name of fs.readdirSync(OUT_DIR)) {
    if (!keep.has(name)) { fs.rmSync(path.join(OUT_DIR, name), { force: true }); removed++; }
  }

  /* 4. Write the posts. */
  const posts = [];
  for (const r of runs) {
    const media = r.items.map(({ f, feature }) => {
      const rec = nextFiles[f.id];
      if (!rec) return null;
      const m = { src: `gallery/drive/${rec.file}`, type: rec.kind, w: rec.w, h: rec.h };
      if (rec.poster) m.poster = `gallery/drive/${rec.poster}`;
      if (feature) m.feature = true;
      return m;
    }).filter(Boolean);
    if (!media.length) continue;
    posts.push({ id: r.id, date: r.date, title: r.title, type: r.type, where: r.where, drive: r.drive, media });
    step(`${r.date}  ${r.title.padEnd(28)} ${String(media.length).padStart(3)} item(s)`);
  }

  const postsHash = crypto.createHash('sha1').update(JSON.stringify(posts)).digest('hex');
  const changed = made > 0 || removed > 0 || postsHash !== manifest.postsHash;

  writeRunsJs(posts);
  fs.writeFileSync(MANIFEST, JSON.stringify({ postsHash, files: nextFiles }, null, 1));

  /* ---- report ---------------------------------------------------------- */
  let bytes = 0;
  for (const name of fs.readdirSync(OUT_DIR)) bytes += fs.statSync(path.join(OUT_DIR, name)).size;
  const mb = bytes / 1048576;

  console.log('');
  step(`${posts.length} run(s), ${all.length} item(s). ${made} new, ${removed} removed` +
       (failed ? `, ${failed} failed` : '') + (empty ? `. ${empty} empty folder(s) ignored.` : '.'));
  step(`gallery/drive is ${mb.toFixed(1)} MB.`);
  if (mb > SIZE_WARNING_MB) {
    warn(`Photos are at ${mb.toFixed(0)} MB. GitHub Pages stops publishing at 1 GB, so older ` +
         `terms will need archiving soon.`);
  }
  step(changed ? 'Changes found.' : 'Nothing changed since the last sync.');
  console.log('');

  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
}

main().catch(e => fail(e.message));
