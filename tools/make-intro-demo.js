/* ==========================================================================
   UTRC — build the intro demo

     node tools/make-intro-demo.js

   Rebuilds 02_intro_demo/ from 01_main: a self-contained folder to drag onto
   Netlify to show off the session intro over the real site.

   The intro test page becomes the root index.html, so the bare URL plays it.
   The real home page moves to home.html, and every link to index.html in the
   copied site is pointed at home.html instead -- otherwise clicking "Home"
   inside the frame would load the intro inside itself.

   Same exclusions as make-deploy.js (dev files, underscore files, credential
   keys), and every page is marked noindex: the swoosh and "Powered by Nike"
   are Nike marks, so this is not for search engines.
   ========================================================================== */

const fs   = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC  = path.join(ROOT, '01_main');
const OUT  = path.join(ROOT, '02_intro_demo');

const DEV_FILE = n =>
  /\.(ps1|md)$/i.test(n) || n === '.gitignore' || n === 'README.txt' || n.startsWith('_');

const IS_KEY = f => f.endsWith('.json') && fs.statSync(f).size < 65536 &&
                    fs.readFileSync(f, 'utf8').includes('"private_key"');
const blocked = [];

/* The intro's own files. They start with "_", so copyDir skips them and
   they are brought across by name. */
const INTRO = [
  'assets/css/_intro.css',
  'assets/js/_intro.js',
  'assets/img/_utrc-logo.svg',
];

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b);
    else if (IS_KEY(a)) blocked.push(path.relative(ROOT, a));
    else if (!DEV_FILE(e.name)) fs.copyFileSync(a, b);
  }
}

function eachFile(dir, test, fn) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) eachFile(full, test, fn);
    else if (test(e.name)) fn(full);
  }
}

function edit(f, fn) {
  fs.writeFileSync(f, fn(fs.readFileSync(f, 'utf8')));
}

/* ---- build ------------------------------------------------------------- */
if (!fs.existsSync(SRC)) {
  console.error('\n  01_main not found.\n');
  process.exit(1);
}

/* Empty rather than remove -- see make-deploy.js. */
fs.mkdirSync(OUT, { recursive: true });
for (const e of fs.readdirSync(OUT)) {
  fs.rmSync(path.join(OUT, e), { recursive: true, force: true });
}

copyDir(SRC, OUT);
for (const f of INTRO) fs.copyFileSync(path.join(SRC, f), path.join(OUT, f));

/* The site's home page steps aside for the intro. */
fs.renameSync(path.join(OUT, 'index.html'), path.join(OUT, 'home.html'));
eachFile(OUT, n => /\.(html|js)$/.test(n), f =>
  edit(f, s => s.replace(/index\.html/g, 'home.html')));

/* The intro page, framing home.html. Its own index.html links are copied in
   after the rewrite above, so only the iframe needs pointing. */
fs.copyFileSync(path.join(SRC, '_intro.html'), path.join(OUT, 'index.html'));
edit(path.join(OUT, 'index.html'), s => s
  .replace('<title>Intro — test page</title>', '<title>UTRC — Intro</title>')
  .replace('src="index.html"', 'src="home.html"'));

/* ---- indexing ---------------------------------------------------------- */
eachFile(OUT, n => n.endsWith('.html'), f => edit(f, h =>
  h.includes('name="robots"') ? h :
  h.replace('<meta name="viewport"',
            '<meta name="robots" content="noindex,nofollow">\n<meta name="viewport"')));
fs.writeFileSync(path.join(OUT, 'robots.txt'),
  '# Intro demo - not for indexing.\nUser-agent: *\nDisallow: /\n');

/* ---- report ------------------------------------------------------------ */
let files = 0, bytes = 0;
eachFile(OUT, () => true, f => { files++; bytes += fs.statSync(f).size; });

console.log('\n  02_intro_demo rebuilt from 01_main');
for (const f of blocked) {
  console.log('  ! LEFT OUT ' + f + ' -- it is a credentials file.');
}
console.log('  ' + files + ' files, ' + (bytes / 1048576).toFixed(1) + ' MB');
console.log('  Drag the folder onto app.netlify.com/drop\n');
