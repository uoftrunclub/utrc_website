/* A pretend Google Drive, in memory, for dev.mjs and test.mjs. It answers
   only the calls worker.mjs makes, and never touches the network. */
import { randomBytes } from 'node:crypto';

const FOLDER = 'application/vnd.google-apps.folder', SHORTCUT = 'application/vnd.google-apps.shortcut';
export const ROOT = 'root_folder_id';

export function fakeDrive(base = 'http://fake') {
  const files = new Map(), sessions = new Map();
  const add = (name, parent, extra = {}) => {
    const id = extra.id || 'f_' + randomBytes(9).toString('hex');
    files.set(id, { id, name, mimeType: 'image/jpeg', parents: [parent], trashed: false,
                    capabilities: { canTrash: true }, ...extra });
    return id;
  };
  const folder = (name, parent, extra) => add(name, parent, { mimeType: FOLDER, ...extra });
  folder('UTRC Run Photos', null, { id: ROOT });

  const json = (o, status = 200, headers) => Response.json(o, { status, headers });
  const missing = () => json({ error: { code: 404 } }, 404);
  const view = f => f && f.mimeType === SHORTCUT ? { ...f, shortcutDetails: { ...f.shortcutDetails,
    targetMimeType: files.get(f.shortcutDetails.targetId)?.mimeType } } : f;

  async function fetcher(input, init = {}) {
    const url = new URL(input), method = init.method || 'GET';
    if (url.host === 'oauth2.googleapis.com') return json({ access_token: 'fake', expires_in: 3600 });
    if (url.pathname.startsWith('/__thumb/')) {
      const f = files.get(url.pathname.split('/')[2].split('=')[0]);
      if (f.bytes) return new Response(f.bytes, { headers: { 'content-type': f.mimeType } });
      const hue = [...f.id].reduce((n, c) => n * 31 + c.charCodeAt(0) >>> 0, 7) % 360;
      return new Response(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><rect width="480" height="360" fill="hsl(${hue} 35% 45%)"/><text x="240" y="190" fill="#fff" font-size="28" text-anchor="middle" font-family="sans-serif">${f.name.replace(/[<&]/g, '')}</text></svg>`,
        { headers: { 'content-type': 'image/svg+xml' } });
    }
    if (url.pathname.startsWith('/upload/')) {
      const sid = randomBytes(8).toString('hex');
      sessions.set(sid, { ...JSON.parse(init.body), origin: init.headers.origin,
        type: init.headers['x-upload-content-type'], size: +init.headers['x-upload-content-length'], got: Buffer.alloc(0) });
      return json({}, 200, { location: `${base}/__upload/${sid}` });
    }
    const id = url.pathname.split('/')[4];
    if (method === 'GET' && !id) {
      const parent = url.searchParams.get('q').match(/^'([^']+)'/)[1];
      if (!files.has(parent)) return missing();
      return json({ files: [...files.values()].filter(f => !f.trashed && f.parents.includes(parent)).map(view) });
    }
    if (method === 'POST') {
      const b = JSON.parse(init.body);
      const nid = add(b.name, b.parents[0], b);
      return json({ id: nid, name: b.name });
    }
    const f = files.get(id);
    if (!f || f.private) return missing();
    if (method === 'GET') return json({ ...view(f), thumbnailLink: f.mimeType === FOLDER ? undefined : `${base}/__thumb/${id}=s220` });
    if (method === 'PATCH') {
      Object.assign(f, JSON.parse(init.body));
      const to = url.searchParams.get('addParents'), from = url.searchParams.get('removeParents');
      if (to) f.parents = f.parents.filter(p => p !== from).concat(to);
      return json({ id });
    }
    throw new Error(`fake Drive: ${method} ${input}`);
  }

  /* The address a browser PUTs to. Follows Google's resumable protocol. */
  function put(sid, range, chunk) {
    const s = sessions.get(sid);
    if (!s) return { status: 404 };
    const m = (range || '').match(/^bytes (?:\*|(\d+)-\d+)\/(\d+)$/);
    if (chunk.length && +(m?.[1] || 0) === s.got.length) s.got = Buffer.concat([s.got, chunk]);
    if (s.got.length < s.size) return { status: 308, range: s.got.length ? `bytes=0-${s.got.length - 1}` : null };
    s.id ||= add(s.name, s.parents[0], { mimeType: s.type, size: String(s.size), bytes: s.got });
    return { status: 200, body: { id: s.id, name: s.name } };
  }
  return { files, sessions, add, folder, fetcher, put };
}
