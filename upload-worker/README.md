# Photo upload

`01_main/upload.html` lets the exec team add run photos to Drive with a shared
password. This folder is the small Cloudflare Worker behind it. The Worker
checks the password and holds the club's Google sign-in; the photos go straight
from the browser to Drive, and the normal Drive sync posts them.

## Try it without any accounts

In two terminals, from the project folder:

```
node upload-worker/dev.mjs
node serve.js
```

Open <http://localhost:8080/upload.html>. The password is `test`. It uses a
pretend Drive that is forgotten when you stop it.

Tests: `node --test upload-worker/test.mjs`

## Setup

**1. Share the folder.** In Drive, share **UTRC Run Photos** with the club
account as **Editor**.

**2. Set up Google sign-in.** At <https://console.cloud.google.com>, open the
project the photo sync already uses (it has the Drive API turned on).

- Open **Google Auth Platform**. If it asks, choose **Get started**, name the
  app `UTRC Upload`, and pick **External**.
- Under **Audience**, choose **Publish app**. If it is left in *Testing*, the
  sign-in stops working after 7 days.

**3. Make a client.** Under **Clients**, choose **Create client**, type
**Desktop app**, then download the JSON. Leave it in Downloads, outside this
project.

**4. Put the Worker online.** Make a free account at
<https://dash.cloudflare.com/sign-up>, then in PowerShell:

```
cd "e:\01 Home\01 Creative Endevours\03 UTRC Website\upload-worker"
npx.cmd wrangler@4 login
npx.cmd wrangler@4 deploy
```

If it asks you to register a `workers.dev` name, pick anything. Copy the
address it prints, like `https://utrc-photo-upload.NAME.workers.dev`.

**5. Connect it to Drive.** In the same terminal:

```
node setup.mjs
```

It asks for the JSON file, the Drive folder link and a password, then gives you
a Google link. Sign in there as the **club** account. Google will say it hasn't
verified the app; that is expected, since it is your own. Choose **Advanced**,
then continue.

**6. Tell the page where the Worker is.** Put the address from step 4 in `LIVE`
at the top of `01_main/assets/js/upload.js`, then push to `main`. The page is
then at <https://uoftrunclub.ca/upload.html>. Nothing links to it.

## Later on

- **Change the password:** `npx.cmd wrangler@4 secret put UPLOAD_PASSWORD`.
  Everyone has to enter the new one.
- **"Google sign-in has expired":** run `node setup.mjs` again. Changing the
  club account's Google password causes this.
- **Cut off access completely:** remove *UTRC Upload* at
  <https://myaccount.google.com/connections>, signed in as the club.
- **After editing `worker.mjs`:** `npx.cmd wrangler@4 deploy`.

## Highlights

The page adds numbered *shortcuts* to the run's `highlights` folder and leaves
the photos where they are. Photos moved in there by hand still work; if someone
then changes the highlights on the page, those photos go back to the run folder
and shortcuts take their place.
