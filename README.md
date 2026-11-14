# UTRC — University of Toronto Run Club website

The live site is **`01_main/`**. Everything else here is history or tooling.

```
01_main/            the website
00_early_drafts/    the five directions we did not take
_deploy/            generated — what you upload
reference/          source material (logo, partnership deck, style refs)
serve.js            local preview
make-deploy.js      builds _deploy from 01_main
tools/              Drive photo sync, Drive folder scaffold
.github/workflows/  sync + publish to GitHub Pages
```

## Preview it locally

```
node serve.js
```

Then open <http://localhost:8080/>. That serves `01_main` as the root, exactly
the way the live host will — the domain lands straight on the homepage, with no
picker in front of it.

To look at an old draft:

```
node serve.js 8080 00_early_drafts
```

## Publish it

**Push to `main`.** The workflow in `.github/workflows/deploy.yml` pulls the run
photos from Google Drive, runs `make-deploy.js`, and publishes `_deploy/` to
GitHub Pages. It also runs every two hours on its own to pick up new photos,
and can be started by hand from the repo's **Actions** tab → *Sync photos and
deploy* → **Run workflow**.

`make-deploy.js` rebuilds `_deploy/` from `01_main`, leaving out the things that
should not sit on a web host — `new-run.ps1`, the READMEs, `.gitignore`.
**`_deploy` is the site root.** Run it locally to check a build:

```
node make-deploy.js
```

## Posting run photos

Drop them into that run's folder in **UTRC Run Photos** on the club Google
Drive. That's it — the next sync (within two hours) resizes them, strips their
location data and posts them. The full rules for whoever is uploading live in
the `README.txt` at the top of that Drive folder.

`tools/make-run-folders.js` builds the dated folder tree for a term; drag its
output from `_drive-upload/` onto Drive.

Photos already in someone else's Drive folder don't need copying: add a
**shortcut** to it inside a run folder, or at the top level renamed like a run
folder (`2026-11-20-cheer-run`). The sync follows it, as long as the target is
shared "Anyone with the link" (or with the service account). One it can't open
is skipped with a warning in the Actions log.

To preview photos before they go up, lay them out the same way on disk and run:

```
npm install
node tools/sync-drive.js --from "_drive-upload/UTRC Run Photos"
node serve.js
```

That overwrites `01_main/gallery/runs.js` locally. Don't commit it — the live
site rebuilds its own — or `git checkout 01_main/gallery/runs.js` to put it back.

## One-time setup: Drive → GitHub Pages

1. **Google Cloud.** At <https://console.cloud.google.com>, create a project,
   then *APIs & Services → Library →* enable **Google Drive API**.
2. **Service account.** *IAM & Admin → Service Accounts → Create.* No roles
   needed. Open it → *Keys → Add key → JSON*. A `.json` file downloads. Keep it
   out of this folder (it is gitignored, but still).
3. **Share the folder.** On Drive, share **UTRC Run Photos** with the service
   account's email (`…@….iam.gserviceaccount.com`) as **Viewer**.
4. **Folder ID.** Open the folder; the ID is the end of the URL,
   `drive.google.com/drive/folders/<this part>`.
5. **GitHub secrets.** In the repo, *Settings → Secrets and variables →
   Actions → New repository secret*:
   - `GDRIVE_SA_KEY` — the entire contents of the `.json` file
   - `GDRIVE_FOLDER_ID` — the ID from step 4
6. **Pages.** *Settings → Pages → Source:* **GitHub Actions**. For a custom
   domain, set it on the same page and add the DNS records it lists.
7. **First run.** *Actions → Sync photos and deploy → Run workflow.* The log
   lists every run it posted and warns about anything it skipped.

Worth knowing:

- **Size.** GitHub Pages stops publishing past 1 GB. At 1800px a photo is
  roughly 300 KB, so that is a few thousand photos — around a school year at
  a busy pace. The sync warns at 800 MB. When it does, move a past term's
  folders out of **UTRC Run Photos** into an archive folder.
- **Videos** are re-encoded to 1280px MP4 and capped at 60 seconds. Short clips
  are best.
- **Scheduled runs pause after 60 days** without a commit to the repo (GitHub's
  rule for public repos). Over a long break, push anything or press *Run
  workflow* to wake it up.
- **Changing photo settings.** Sizes and quality are at the top of
  `tools/sync-drive.js`. Bump `PROCESS_VERSION` there and the next sync
  re-makes every photo from the Drive originals.

## Before the domain goes live

These are still placeholders or unverified — all flagged in `01_main/README.md`
and in `VERIFY` comments in the HTML:

- **Exec roster** — the 2026/27 roster is in the `SITE.team` block at the top
  of `01_main/assets/js/main.js`, transcribed from the club's own Instagram
  post. Seventeen run leaders are claimed in the copy; ten are pictured.
- **FAQ answers** — drafted from the deck and Instagram. Confirm the fee,
  eligibility and cancellation lines.
- **Gallery photos** — the four sample runs in `01_main/gallery/` are local
  only, pulled from the partnership deck. The live site never sees them: it
  builds the run log from Drive alone, so it is empty until real photos go up.

`races.html` and `merch.html` are finished pages that are currently hidden from
the nav. They still deploy, so they are reachable by direct URL. To bring them
back, un-comment the two entries in the `nav` array in
`01_main/assets/js/main.js`.

## The archive

`00_early_drafts/` holds the five directions that were not chosen, plus the
picker page that used to compare them. Open `00_early_drafts/index.html` to see
them side by side; its links still work. Nothing in there is published.

| Folder | Direction |
|---|---|
| `01_main_draft/` | Street-poster red — black ground, brand red, oversized skewed caps |
| `02_night_run_neon/` | Night-run neon — near-black, cinematic, everything glows |
| `03_editorial_white/` | Clean editorial white — the original one-page style study |
| `04_retro_race_bib/` | Retro race-bib — aged paper, slab type, bib maker, pace chart |
| `06_editorial_full/` | Clean editorial — the full build of draft 03 |
