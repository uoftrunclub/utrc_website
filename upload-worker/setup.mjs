/* ==========================================================================
   Connect the upload Worker to the club's Google Drive.

     cd upload-worker
     node setup.mjs

   Asks for three things, opens Google's sign-in, checks the club account can
   edit the photos folder, then stores everything as Cloudflare secrets.
   Nothing is written to disk. Run it again to change the password or to
   renew an expired sign-in. README.md covers what to do first.
   ========================================================================== */
import http from 'node:http';
import fs from 'node:fs';
import { randomBytes, createHash } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const rl = createInterface({ input: process.stdin, output: process.stdout });
const ask = async q => (await rl.question(q)).trim().replace(/^"(.*)"$/, '$1');
const stop = msg => { console.error(`\n  ${msg}\n`); process.exit(1); };

console.log('\n  UTRC upload setup\n');

const file = await ask('  1. Path to the client_secret_....json you downloaded: ');
let client;
try { client = JSON.parse(fs.readFileSync(file, 'utf8')).installed; } catch (e) { stop(`Could not read that file (${e.message}).`); }
if (!client?.client_secret) stop('That is not a "Desktop app" OAuth client file. See step 3 in README.md.');

const link = await ask('  2. Link to the "UTRC Run Photos" folder on Drive: ');
const folder = (link.match(/\/folders\/([\w-]+)/) || link.match(/^([\w-]{10,})$/) || [])[1];
if (!folder) stop('That does not look like a Drive folder link.');

const password = await ask('  3. Upload password for the exec team (12+ characters): ');
if (password.length < 12) stop('Too short. A few random words works well.');
rl.close();

/* ---- Google sign-in, coming back to a one-off local address ------------- */
const state = randomBytes(16).toString('hex');
const verifier = randomBytes(32).toString('base64url');
const server = http.createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const redirect = `http://127.0.0.1:${server.address().port}`;
const authUrl = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
  client_id: client.client_id, redirect_uri: redirect, response_type: 'code', state,
  scope: 'https://www.googleapis.com/auth/drive', access_type: 'offline', prompt: 'consent select_account',
  code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
});
console.log(`\n  Open this in your browser and sign in as the CLUB account:\n\n${authUrl}\n\n  Waiting...`);

const code = await new Promise(done => server.on('request', (req, res) => {
  const p = new URL(req.url, redirect).searchParams;
  if (p.get('state') !== state) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': 'text/plain' }).end('Done. You can close this tab and go back to the terminal.');
  done(p.get('code'));
}));
server.close(); server.closeAllConnections();
if (!code) stop('Google sign-in was cancelled.');

const tok = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({
  grant_type: 'authorization_code', code, redirect_uri: redirect, code_verifier: verifier,
  client_id: client.client_id, client_secret: client.client_secret }) })).json();
if (!tok.refresh_token) stop(`Google did not return a sign-in (${tok.error_description || tok.error || 'no refresh token'}).`);

/* ---- is it the right account, with the right access? -------------------- */
const get = async path => (await fetch('https://www.googleapis.com/drive/v3/' + path,
  { headers: { authorization: `Bearer ${tok.access_token}` } })).json();
const me = await get('about?fields=user(emailAddress)');
if (me.error) stop(`Drive said no: ${me.error.message}`);
const f = await get(`files/${folder}?fields=name,mimeType,capabilities(canAddChildren)&supportsAllDrives=true`);
if (f.error) stop(`${me.user.emailAddress} cannot open that folder. Share it with that account as Editor, then run this again.`);
if (!f.capabilities?.canAddChildren) stop(`${me.user.emailAddress} can see "${f.name}" but not add to it. Change its access to Editor, then run this again.`);
console.log(`\n  Signed in as ${me.user.emailAddress}, which can add to "${f.name}".\n`);

/* ---- hand them to Cloudflare -------------------------------------------- */
const secrets = {
  GOOGLE_CLIENT_ID: client.client_id, GOOGLE_CLIENT_SECRET: client.client_secret,
  GOOGLE_REFRESH_TOKEN: tok.refresh_token, ROOT_FOLDER_ID: folder, UPLOAD_PASSWORD: password,
};
for (const [name, value] of Object.entries(secrets)) {
  const exit = await new Promise(done => {
    const p = spawn(`npx --yes wrangler@4 secret put ${name}`, { cwd: HERE, shell: true, stdio: ['pipe', 'inherit', 'inherit'] });
    p.on('close', done);
    p.stdin.end(value);
  });
  if (exit !== 0) stop(`Cloudflare did not accept ${name}. Have you run "npx wrangler login" and "npx wrangler deploy" first?`);
}
console.log('\n  All set. You can delete the client_secret file now.\n');
