/* ==========================================================================
   Try the upload page with no accounts and no real Drive.

     node upload-worker/dev.mjs        (leave it running)
     node serve.js                     (in a second terminal)

   then open http://localhost:8080/upload.html . The password is: test
   Everything lives in memory and is forgotten when you stop it.
   ========================================================================== */
import http from 'node:http';
import { handle } from './worker.mjs';
import { fakeDrive, ROOT } from './fake-drive.mjs';

const PORT = 8787, base = `http://localhost:${PORT}`;
const drive = fakeDrive(base);
const env = {
  UPLOAD_PASSWORD: 'test', GOOGLE_REFRESH_TOKEN: 'fake', ROOT_FOLDER_ID: ROOT,
  ALLOWED_ORIGINS: 'http://localhost:8080,http://127.0.0.1:8080',
  LOGIN_LIMIT: { limit: async () => ({ success: true }) },
};

const NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
for (let i = -14; i <= 7; i++) {
  const d = new Date(Date.now() + i * 864e5);
  if (![1, 3, 6].includes(d.getUTCDay())) continue;
  const id = drive.folder(`${d.toISOString().slice(0, 10)}-${NAMES[d.getUTCDay()]}`, ROOT);
  drive.folder('highlights', id);
  if (i < 0) for (let n = 1; n <= 5; n++) drive.add(`IMG_010${n}.jpg`, id, { size: String(n * 1e6) });
}
const big = drive.folder('Big photographer folder', 'elsewhere',
  { id: 'linked_folder_example', permissions: [{ type: 'anyone' }] });
for (let n = 1; n <= 12; n++) drive.add(`DSC_${n}.jpg`, big);

http.createServer(async (req, res) => {
  const chunks = [];
  try { for await (const c of req) chunks.push(c); } catch { return; }
  const data = Buffer.concat(chunks);
  if (req.url.startsWith('/__upload/')) {
    const cors = { 'access-control-allow-origin': req.headers.origin || '*',
      'access-control-allow-methods': 'PUT', 'access-control-allow-headers': 'content-type, content-range',
      'access-control-expose-headers': 'range' };
    if (req.method === 'OPTIONS') return res.writeHead(204, cors).end();
    const r = drive.put(req.url.split('/')[2], req.headers['content-range'], data);
    if (r.range) cors.range = r.range;
    return res.writeHead(r.status, { ...cors, 'content-type': 'application/json' }).end(r.body ? JSON.stringify(r.body) : '');
  }
  const out = await handle(new Request(base + req.url, {
    method: req.method, headers: req.headers, body: data.length ? data : undefined }), env, drive.fetcher);
  res.writeHead(out.status, Object.fromEntries(out.headers));
  res.end(Buffer.from(await out.arrayBuffer()));
}).listen(PORT, () => console.log(`
  Pretend Drive is running on ${base}
  Now run  node serve.js  and open  http://localhost:8080/upload.html
  Password: test

  To try linking a big folder, paste:
  https://drive.google.com/drive/folders/linked_folder_example
`));
