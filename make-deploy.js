/* ==========================================================================
   UTRC — build the publishable site

     node make-deploy.js              → public build (search engines welcome)
     node make-deploy.js --private    → adds noindex, for a team-only preview

   Rebuilds _deploy/ from 01_main. That folder IS the website root: its
   index.html is the homepage, so the domain lands straight on the club
   site — no picker in front of it.

   It leaves behind everything that should not be on a web host: new-run.ps1,
   the READMEs, .gitignore, and the whole 00_early_drafts archive.

   The GitHub Actions workflow runs this after syncing Drive and publishes the
   result to GitHub Pages, so pushing to main is all a release takes. Run it
   by hand to check a build locally.
   ========================================================================== */

const fs     = require('fs');
const path   = require('path');
const crypto = require('crypto');

const ROOT    = __dirname;
const SRC     = path.join(ROOT, '01_main');
const OUT     = path.join(ROOT, '_deploy');
const PRIVATE = process.argv.includes('--private');

/* Files that never reach the host. A leading underscore marks scratch work --
   test harnesses and the like -- so it is excluded by convention. */
const DEV_FILE = n =>
  /\.(ps1|md)$/i.test(n) || n === '.gitignore' || n === 'README.txt' || n.startsWith('_');

/* A Google service-account key dropped anywhere in 01_main would otherwise
   be published with the site. Whatever it is called, it never ships. */
const IS_KEY = f => f.endsWith('.json') && fs.statSync(f).size < 65536 &&
                    fs.readFileSync(f, 'utf8').includes('"private_key"');
const blocked = [];

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b);
    else if (IS_KEY(a)) blocked.push(path.relative(ROOT, a));
    else if (!DEV_FILE(e.name)) fs.copyFileSync(a, b);
  }
}

function eachHtml(dir, fn) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) eachHtml(full, fn);
    else if (e.name.endsWith('.html')) fn(full);
  }
}

/* ---- build ------------------------------------------------------------- */
if (!fs.existsSync(SRC)) {
  console.error('\n  01_main not found. Run this from the project folder.\n');
  process.exit(1);
}

/* Empty the folder's contents rather than removing the folder itself: on
   Windows a directory cannot be deleted while any process has it open, and
   _deploy is exactly the folder you will have open in Explorer. */
fs.mkdirSync(OUT, { recursive: true });
for (const e of fs.readdirSync(OUT)) {
  fs.rmSync(path.join(OUT, e), { recursive: true, force: true });
}

copyDir(SRC, OUT);

/* ---- cache-busting ------------------------------------------------------
   GitHub Pages lets browsers keep every file for ten minutes, each on its
   own clock, so a visitor can end up with a new main.js beside an old
   runs.js. Stamping each local script and stylesheet with a hash of its
   contents means a page only ever loads the versions it was built with. */
const hashes = {};
const stamp = ref => {
  const f = path.join(OUT, ref);
  if (!fs.existsSync(f)) return ref;
  hashes[ref] = hashes[ref] || crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex').slice(0, 10);
  return `${ref}?v=${hashes[ref]}`;
};
eachHtml(OUT, f => {
  const h = fs.readFileSync(f, 'utf8')
    .replace(/(<(?:script|link)\b[^>]*\s(?:src|href)=")([^":?#]+\.(?:js|css))(")/g,
             (m, a, ref, b) => a + stamp(ref) + b);
  fs.writeFileSync(f, h);
});

/* ---- indexing ---------------------------------------------------------- */
let tagged = 0;
if (PRIVATE) {
  eachHtml(OUT, f => {
    let h = fs.readFileSync(f, 'utf8');
    if (h.includes('name="robots"')) return;
    h = h.replace('<meta name="viewport"',
                  '<meta name="robots" content="noindex,nofollow">\n<meta name="viewport"');
    fs.writeFileSync(f, h);
    tagged++;
  });
  fs.writeFileSync(path.join(OUT, 'robots.txt'),
    '# Team preview - not for indexing.\nUser-agent: *\nDisallow: /\n');
} else {
  fs.writeFileSync(path.join(OUT, 'robots.txt'),
    'User-agent: *\nAllow: /\n');
}

/* ---- report ------------------------------------------------------------ */
let files = 0, bytes = 0;
(function tally(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const full = path.join(d, e.name);
    if (e.isDirectory()) tally(full);
    else { files++; bytes += fs.statSync(full).size; }
  }
})(OUT);

console.log('\n  _deploy rebuilt from 01_main');
for (const f of blocked) {
  console.log('  ! LEFT OUT ' + f + ' -- it is a credentials file. Move it out of the project.');
}
console.log('  ' + files + ' files, ' + (bytes / 1048576).toFixed(1) + ' MB');
console.log(PRIVATE
  ? '  PRIVATE build - ' + tagged + ' pages marked noindex, robots.txt disallows all'
  : '  PUBLIC build - indexable. Check the club email and Instagram link are real.');
console.log('\n  Push to main and GitHub Actions publishes it to GitHub Pages.\n');
