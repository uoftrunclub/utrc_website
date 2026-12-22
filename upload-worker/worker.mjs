/* ==========================================================================
   UTRC — photo upload Worker (Cloudflare)

   The only thing that holds the club's Drive sign-in. upload.html talks to
   this; this talks to Google Drive. Photos themselves do not pass through:
   the Worker asks Drive for a one-time upload address and the browser sends
   the file straight there.

   Secrets, all stored in Cloudflare by setup.mjs:
     UPLOAD_PASSWORD        what the exec team types in
     GOOGLE_CLIENT_ID       )
     GOOGLE_CLIENT_SECRET   ) the club account's Drive sign-in
     GOOGLE_REFRESH_TOKEN   )
     ROOT_FOLDER_ID         the "UTRC Run Photos" folder

   Every request names a run, and the run is looked up inside ROOT_FOLDER_ID
   first, so a caller cannot point this at the rest of the club's Drive.

   Highlights are SHORTCUTS in the run's `highlights` folder, numbered in the
   order they were picked. tools/sync-drive.js follows them, posts each photo
   once, and gives the first by name the big tile.
   ========================================================================== */

const API    = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const FOLDER   = 'application/vnd.google-apps.folder';
const SHORTCUT = 'application/vnd.google-apps.shortcut';
const FIELDS = 'id,name,mimeType,size,resourceKey,shortcutDetails,capabilities(canTrash)';

const SESSION_DAYS   = 30;
const MAX_BYTES      = 2 * 1024 ** 3;
const MAX_HIGHLIGHTS = 10;

/* Keep these in step with tools/sync-drive.js. */
const IMAGE_EXT = /\.(jpe?g|png|webp|gif|avif|hei[cf]|tiff?)$/i;
const VIDEO_EXT = /\.(mp4|webm|mov|m4v)$/i;
const RUN_RE    = /^(\d{4})-(\d{2})-(\d{2})(?:-(.+))?$/;
const DOW = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

class Oops extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export default { fetch: (request, env) => handle(request, env) };

/* fetcher is swapped for a pretend Drive by dev.mjs and test.mjs. */
export async function handle(request, env, fetcher = (...a) => fetch(...a)) {
  const origin = request.headers.get('origin') || '';
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const headers = { vary: 'origin', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
  if (allowed.includes(origin)) headers['access-control-allow-origin'] = origin;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { ...headers,
      'access-control-allow-methods': 'GET, POST, PUT',
      'access-control-allow-headers': 'authorization, content-type',
      'access-control-max-age': '86400' } });
  }

  try {
    const out = await route(request, env, fetcher, origin, allowed);
    if (out instanceof Response) return out;
    return Response.json(out, { headers });
  } catch (e) {
    if (!(e instanceof Oops)) console.error(e);
    return Response.json(
      { error: e instanceof Oops ? e.message : 'Something went wrong on the server. Try again in a minute.' },
      { status: e.status || 500, headers });
  }
}

async function route(request, env, fetcher, origin, allowed) {
  const url = new URL(request.url);
  const parts = url.pathname.split('/').filter(Boolean);
  const at = `${request.method} /${parts[0] || ''}`;
  const drive = driveClient(env, fetcher);

  /* <img> tags cannot send a password, so thumbnail addresses are signed. */
  if (at === 'GET /thumb') return thumb(parts[1], url.searchParams, env, drive);

  if (!allowed.includes(origin)) throw new Oops(403, 'Open this from the club website.');
  if (at === 'POST /login') return login(request, env);
  if (!(await validSession(request, env))) throw new Oops(401, 'Please enter the password again.');

  if (parts[0] !== 'runs') throw new Oops(404, 'Not found.');
  if (parts.length === 1) {
    if (request.method === 'GET')  return { runs: await listRuns(env, drive) };
    if (request.method === 'POST') return createRun(await body(request), env, drive);
  }
  if (parts.length === 3) {
    const run = (await listRuns(env, drive)).find(r => r.id === parts[1]);
    if (!run) throw new Oops(404, 'That run folder is no longer in Drive. Reload the page.');
    const what = `${request.method} ${parts[2]}`;
    if (what === 'GET media')      return media(run, env, drive);
    if (what === 'POST upload')    return startUpload(run, await body(request), drive, origin);
    if (what === 'PUT highlights') return setHighlights(run, await body(request), env, drive);
    if (what === 'POST link')      return linkFolder(run, await body(request), env, drive);
  }
  throw new Oops(404, 'Not found.');
}

async function body(request) {
  try {
    const b = await request.json();
    if (b && typeof b === 'object') return b;
  } catch { /* falls through */ }
  throw new Oops(400, 'That request was not readable.');
}

/* ---- password ---------------------------------------------------------- */
const enc = new TextEncoder();

async function hmac(env, text) {
  /* Keyed on the password too: changing it signs everybody out. */
  const key = await crypto.subtle.importKey('raw',
    enc.encode(`${env.GOOGLE_REFRESH_TOKEN}\n${env.UPLOAD_PASSWORD}`),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
  return [...sig].map(b => b.toString(16).padStart(2, '0')).join('');
}

function same(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function login(request, env) {
  if (!env.UPLOAD_PASSWORD || !env.GOOGLE_REFRESH_TOKEN) {
    throw new Oops(503, 'The uploader has not been set up yet. Run setup.mjs.');
  }
  const { success } = await env.LOGIN_LIMIT.limit({ key: request.headers.get('cf-connecting-ip') || 'unknown' });
  if (!success) throw new Oops(429, 'Too many tries. Wait a minute, then try again.');

  const { password } = await body(request);
  /* Compare signatures, not the passwords, so timing gives nothing away. */
  const [a, b] = await Promise.all([hmac(env, 'pw:' + String(password || '')), hmac(env, 'pw:' + env.UPLOAD_PASSWORD)]);
  if (!same(a, b)) throw new Oops(401, 'That password isn’t right.');

  const exp = Date.now() + SESSION_DAYS * 864e5;
  return { token: `${exp}.${await hmac(env, 'session:' + exp)}` };
}

async function validSession(request, env) {
  const m = (request.headers.get('authorization') || '').match(/^Bearer (\d+)\.([0-9a-f]{64})$/);
  if (!m || !env.UPLOAD_PASSWORD || !env.GOOGLE_REFRESH_TOKEN) return false;
  return same(m[2], await hmac(env, 'session:' + m[1])) && +m[1] > Date.now();
}

/* ---- Drive ------------------------------------------------------------- */
let cached = { key: '', token: '', expires: 0 };

function driveClient(env, fetcher) {
  async function token() {
    if (cached.key === env.GOOGLE_REFRESH_TOKEN && Date.now() < cached.expires) return cached.token;
    const res = await fetcher('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'refresh_token', refresh_token: env.GOOGLE_REFRESH_TOKEN,
        client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
      }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error('Google sign-in failed', res.status, j.error);
      throw new Oops(502, j.error === 'invalid_grant'
        ? 'The club’s Google sign-in has expired. Someone needs to run setup.mjs again.'
        : 'Could not sign in to Google Drive. Try again in a minute.');
    }
    cached = { key: env.GOOGLE_REFRESH_TOKEN, token: j.access_token,
               expires: Date.now() + (j.expires_in - 300) * 1000 };
    return cached.token;
  }

  async function call(url, { method = 'GET', json, headers = {}, resourceKey } = {}) {
    const h = { authorization: `Bearer ${await token()}`, ...headers };
    if (json) h['content-type'] = 'application/json; charset=UTF-8';
    if (resourceKey) h['x-goog-drive-resource-keys'] = resourceKey;
    const res = await fetcher(url, { method, headers: h, body: json ? JSON.stringify(json) : undefined });
    if (res.ok) return res;

    const text = await res.text();
    console.error('Drive', method, res.status, text.slice(0, 500));
    if (/storageQuotaExceeded/.test(text)) throw new Oops(507, 'The club’s Google Drive is full.');
    if (res.status === 429 || /rateLimitExceeded/i.test(text)) throw new Oops(503, 'Drive is busy. Try again in a minute.');
    if (res.status === 403) throw new Oops(403, 'Drive won’t let the club account change that. It needs Editor access to the folder.');
    if (res.status === 404) throw new Oops(404, 'Drive can’t find that, or it isn’t shared with the club account.');
    throw new Oops(502, 'Drive had a problem. Try again in a minute.');
  }

  const q = o => '?' + new URLSearchParams({ supportsAllDrives: 'true', ...o });

  return {
    call,
    async list(id, resourceKey) {
      const out = [];
      let pageToken = '';
      do {
        const j = await (await call(API + q({
          q: `'${id}' in parents and trashed = false`,
          fields: `nextPageToken,files(${FIELDS})`, pageSize: '1000', includeItemsFromAllDrives: 'true',
          ...(pageToken ? { pageToken } : {}),
        }), { resourceKey: resourceKey && `${id}/${resourceKey}` })).json();
        out.push(...j.files);
        pageToken = j.nextPageToken;
      } while (pageToken);
      return out.sort(byName);
    },
    get: async (id, fields, resourceKey) =>
      (await call(`${API}/${id}${q({ fields })}`, { resourceKey: resourceKey && `${id}/${resourceKey}` })).json(),
    create: async json => (await call(API + q({ fields: 'id,name' }), { method: 'POST', json })).json(),
    rename: (id, name) => call(`${API}/${id}${q({ fields: 'id' })}`, { method: 'PATCH', json: { name } }),
    trash:  id => call(`${API}/${id}${q({ fields: 'id' })}`, { method: 'PATCH', json: { trashed: true } }),
    move: (id, from, to) => call(`${API}/${id}${q({ addParents: to, removeParents: from, fields: 'id' })}`,
                                 { method: 'PATCH', json: {} }),
  };
}

const byName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });

/* A file or folder as the sync sees it: shortcuts stand for their target. */
function resolve(f) {
  const s = f.mimeType === SHORTCUT ? f.shortcutDetails || {} : null;
  const mime = s ? s.targetMimeType || '' : f.mimeType;
  return {
    id: s ? s.targetId : f.id, resourceKey: s ? s.targetResourceKey : f.resourceKey,
    entryId: f.id, shortcut: !!s, name: f.name, mime, size: s ? null : +f.size || 0,
    folder: mime === FOLDER, canTrash: !!f.capabilities?.canTrash,
  };
}

function kindOf(name, mime = '') {
  if (IMAGE_EXT.test(name)) return 'image';
  if (VIDEO_EXT.test(name)) return 'video';
  if (mime.startsWith('image/') && mime !== 'image/svg+xml') return 'image';
  return mime.startsWith('video/') ? 'video' : null;
}

/* ---- runs -------------------------------------------------------------- */
function realDate(iso) {
  const d = new Date(iso + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === iso ? d : null;
}

const describe = f => ({
  id: f.entryId, folderId: f.id, resourceKey: f.resourceKey, name: f.name, date: f.name.slice(0, 10),
  url: `https://drive.google.com/drive/folders/${f.id}` +
       (f.resourceKey ? `?resourcekey=${encodeURIComponent(f.resourceKey)}` : ''),
});

async function listRuns(env, drive) {
  return (await drive.list(env.ROOT_FOLDER_ID)).map(resolve)
    .filter(f => f.folder && RUN_RE.test(f.name) && realDate(f.name.slice(0, 10)))
    .map(describe).reverse();
}

async function createRun({ date, name }, env, drive) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(date || '') && realDate(date);
  if (!d) throw new Oops(400, 'Pick a date for the run.');
  const slug = String(name || '').normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || DOW[d.getUTCDay()];
  const full = `${date}-${slug}`;

  const existing = (await listRuns(env, drive)).find(r => r.name.toLowerCase() === full.toLowerCase());
  if (existing) return { run: existing };
  const f = await drive.create({ name: full, mimeType: FOLDER, parents: [env.ROOT_FOLDER_ID] });
  return { run: describe({ entryId: f.id, id: f.id, name: full }) };
}

/* Reads a run the way sync-drive.js does: its own files, then one level of
   subfolders, with `highlights` kept apart. */
async function readRun(run, drive) {
  const top = (await drive.list(run.folderId, run.resourceKey)).map(resolve);
  const subs = top.filter(f => f.folder);
  const hl = subs.find(f => f.name.toLowerCase() === 'highlights');
  const isMedia = f => !f.folder && kindOf(f.name, f.mime);
  const rest = top.filter(isMedia);
  for (const s of subs) if (s !== hl) rest.push(...(await drive.list(s.id, s.resourceKey)).map(resolve).filter(isMedia));
  const picked = hl ? (await drive.list(hl.id, hl.resourceKey)).map(resolve).filter(isMedia) : [];
  return { top, hl, rest, picked };
}

async function media(run, env, drive) {
  const { rest, picked } = await readRun(run, drive);
  const order = [...new Set(picked.map(f => f.id))];
  const seen = new Map();
  /* rest first, so a highlighted photo shows its real name and size */
  for (const f of [...rest, ...picked]) if (!seen.has(f.id)) seen.set(f.id, f);
  const exp = Date.now() + 6 * 3600e3;
  return { items: await Promise.all([...seen.values()].map(async f => ({
    id: f.id, name: f.name, size: f.size, kind: kindOf(f.name, f.mime),
    highlight: order.indexOf(f.id) + 1,          /* 0 = not one */
    thumb: `/thumb/${f.id}?e=${exp}&s=${await hmac(env, `thumb:${f.id}:${exp}`)}`,
  }))) };
}

async function thumb(id, params, env, drive) {
  const exp = params.get('e') || '';
  if (!/^[\w-]+$/.test(id || '') || !(+exp > Date.now()) ||
      !same(params.get('s') || '', await hmac(env, `thumb:${id}:${exp}`))) {
    return new Response(null, { status: 403 });
  }
  const f = await drive.get(id, 'thumbnailLink');
  if (!f.thumbnailLink) return new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });
  const res = await drive.call(f.thumbnailLink.replace(/=s\d+$/, '=s480'));
  return new Response(res.body, { headers: {
    'content-type': res.headers.get('content-type') || 'image/jpeg',
    'cache-control': 'private, max-age=21600', 'x-content-type-options': 'nosniff',
  } });
}

/* ---- uploading --------------------------------------------------------- */
async function startUpload(run, { name, type, size }, drive, origin) {
  name = String(name || '').replace(/[\u0000-\u001f\\/]/g, '_').slice(0, 200);
  type = /^[\w.+-]+\/[\w.+-]+$/.test(type || '') ? type : 'application/octet-stream';
  if (!kindOf(name, type)) throw new Oops(415, 'Only photos and videos can go up.');
  if (!Number.isSafeInteger(size) || size <= 0) throw new Oops(400, 'That file is empty.');
  if (size > MAX_BYTES) throw new Oops(413, 'That file is over 2 GB. Trim it first.');

  /* Google only accepts the browser's upload if this first call names the
     page it will come from, hence the origin header. */
  const res = await drive.call(
    `${UPLOAD}?uploadType=resumable&supportsAllDrives=true&fields=id,name`, {
      method: 'POST', json: { name, parents: [run.folderId] },
      headers: { origin, 'x-upload-content-type': type, 'x-upload-content-length': String(size) },
      resourceKey: run.resourceKey && `${run.folderId}/${run.resourceKey}`,
    });
  return { uploadUrl: res.headers.get('location') };
}

/* ---- highlights -------------------------------------------------------- */
async function setHighlights(run, { ids }, env, drive) {
  if (!Array.isArray(ids) || new Set(ids).size !== ids.length) throw new Oops(400, 'That request was not readable.');
  if (ids.length > MAX_HIGHLIGHTS) throw new Oops(400, `Pick ${MAX_HIGHLIGHTS} highlights at most.`);

  let { hl, rest, picked } = await readRun(run, drive);
  const known = new Map([...picked, ...rest].map(f => [f.id, f]));
  if (ids.some(id => !known.has(id))) throw new Oops(409, 'One of those photos is no longer in the run. Reload the page.');
  if (ids.join() === [...new Set(picked.map(f => f.id))].join()) return { ok: true };

  if (!hl) hl = await drive.create({ name: 'highlights', mimeType: FOLDER, parents: [run.folderId] });
  const elsewhere = new Set(rest.map(f => f.id));

  /* Photos someone moved in by hand go back to the run folder and get a
     shortcut like the rest, so originals are never renamed. */
  for (const f of picked.filter(f => !f.shortcut)) {
    await drive.move(f.entryId, hl.id, run.folderId);
    elsewhere.add(f.id);
  }

  /* Add and rename before removing, so a failure part-way loses nothing. */
  const spare = picked.filter(f => f.shortcut);
  for (const [i, id] of ids.entries()) {
    const f = known.get(id);
    const base = elsewhere.has(id) ? f.name : f.name.replace(/^\d\d /, '');
    const name = `${String(i + 1).padStart(2, '0')} ${base}`;
    const at = spare.findIndex(s => s.id === id);
    if (at >= 0) {
      const [s] = spare.splice(at, 1);
      if (s.name !== name) await drive.rename(s.entryId, name);
    } else {
      await drive.create({ name, mimeType: SHORTCUT, parents: [hl.id], shortcutDetails: { targetId: id } });
    }
  }
  for (const s of spare) {
    /* A shortcut that is the only route to a photo moves out, not away. */
    if (!elsewhere.has(s.id) && !ids.includes(s.id)) {
      await drive.move(s.entryId, hl.id, run.folderId);
      elsewhere.add(s.id);
    } else if (s.canTrash) await drive.trash(s.entryId);
    else throw new Oops(403, `“${s.name}” was added to highlights by someone else. Remove it in Drive.`);
  }
  return { ok: true };
}

/* ---- linking a folder that is already on Drive -------------------------- */
async function linkFolder(run, { url }, env, drive) {
  const m = String(url || '').match(/^https:\/\/drive\.google\.com\/(?:.*\/folders\/|open\?(?:.*&)?id=)([\w-]{10,})/);
  if (!m) throw new Oops(400, 'That isn’t a Drive folder link. It should start with https://drive.google.com/drive/folders/');
  const id = m[1];
  const key = (String(url).match(/[?&]resourcekey=([\w-]+)/) || [])[1];

  let f;
  try { f = await drive.get(id, 'id,name,mimeType,trashed,permissions(type)', key); }
  catch (e) {
    if (e.status === 403 || e.status === 404) {
      throw new Oops(404, 'The club account can’t open that folder. In Drive, set it to “Anyone with the link”, then try again.');
    }
    throw e;
  }
  if (f.mimeType !== FOLDER || f.trashed) throw new Oops(400, 'That link isn’t to a folder.');
  /* Drive only lists permissions to people who can edit the folder. */
  if (f.permissions && !f.permissions.some(p => p.type === 'anyone')) {
    throw new Oops(400, 'That folder is private. In Drive, set it to “Anyone with the link”, then try again.');
  }
  if (id === env.ROOT_FOLDER_ID || (await listRuns(env, drive)).some(r => r.folderId === id)) {
    throw new Oops(400, 'That is already one of the club’s run folders.');
  }

  const top = (await drive.list(run.folderId, run.resourceKey)).map(resolve);
  if (top.some(t => t.id === id)) throw new Oops(409, 'That folder is already part of this run.');
  const count = (await drive.list(id, key)).map(resolve).filter(x => !x.folder && kindOf(x.name, x.mime)).length;
  if (!count) {
    throw new Oops(400, 'No photos sit directly in that folder. If they are in folders inside it, link those one at a time.');
  }
  /* A linked folder called "highlights" would be read as the highlights. */
  const name = f.name.toLowerCase() === 'highlights' ? `${f.name} (linked)` : f.name;
  await drive.call(`${API}?supportsAllDrives=true&fields=id`, {
    method: 'POST', resourceKey: key && `${id}/${key}`,
    json: { name, mimeType: SHORTCUT, parents: [run.folderId], shortcutDetails: { targetId: id } },
  });
  return { name: f.name, count };
}
