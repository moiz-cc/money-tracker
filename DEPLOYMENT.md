# Deploying Money Tracker

Two independent parts: put the API online on Hostinger, then build an
installable Android APK that points at it.

Do the API first — the APK build needs its live URL.

## Part 1 — API on Hostinger (Node.js + Supabase Postgres)

Hostinger's Node.js "Deployments" panel runs a managed build pipeline
(`npm install` → `npm run build` → `npm start`) in its own environment —
it does **not** have network access to your account's classic MySQL
databases via `localhost`. Its own "Connect a database" flow only offers
Supabase or MongoDB Atlas, which confirms this is the intended pairing, so
that's what this guide uses.

### 1. Create a Supabase project

From the Node.js app's **Dashboard → Essentials → Database → Connect**,
choose **Supabase** and follow Hostinger's guided flow (or just go directly
to [supabase.com](https://supabase.com), sign up free, and create a new
project — either way you end up with the same thing).

Once created, click the green **Connect** button in the Supabase dashboard
→ **ORM** tab → **Prisma**. It gives you two connection strings, both
needed (Prisma's schema is already set up for this exact pattern):
- `DATABASE_URL` — the transaction-mode pooler, used for normal app queries
- `DIRECT_URL` — the session-mode pooler, required for `prisma db push` /
  migrations (the transaction pooler doesn't support the prepared
  statements those need)

Replace `[YOUR-PASSWORD]` in both with your actual database password.

### 2. Upload the code

In the Node.js app's **Deployments** tab, upload a zip of `apps/api`.
Build it yourself from the repo root:
```powershell
# excludes node_modules, dist, .env, and any *.db files
robocopy apps\api deploy\staging\api /E /XD node_modules dist /XF *.db *.db-journal .env
Compress-Archive -Path deploy\staging\api\* -DestinationPath deploy\money-tracker-api.zip -Force
```

**After every upload**, if the deployment shows "Build failed" with a
diagnosis about an "Entry File" / Express framework mismatch, click
**"Fix and redeploy"** — this setting seems to reset on each new zip
upload and needs re-clearing each time. Ignore any *other* suggested
"fix" from that analysis panel (it sometimes suggests unrelated or
outright wrong changes, e.g. reverting to the dev SQLite schema — don't
apply those, only use it for the specific Entry File issue).

### 3. Configure environment variables

Find **Environment variables** in the Deployments panel and set:

```
DATABASE_URL=<transaction-mode pooler URL from step 1>
DIRECT_URL=<session-mode pooler URL from step 1>
JWT_SECRET=<a long random string — generate one, don't reuse the dev secret>
```

**Important**: if your database password contains any of `@ : / ? # &`, it
must be percent-encoded in the URL (e.g. `@` → `%40`), or the connection
string will parse incorrectly.

Generate a JWT secret locally if you need one:
```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

`PORT` is set automatically by Hostinger — don't override it.

Set these **before** deploying — `npm run build` needs both `DATABASE_URL`
and `DIRECT_URL` present (even if the database isn't reachable yet from the
build step) to generate the Prisma client successfully.

### 4. Deploy

With env vars set, trigger a (re)deploy. The pipeline runs:
- `npm install`
- `npm run build` — generates the Postgres Prisma client, then compiles TypeScript
- `npm start` — launches `dist/index.js`, which:
  1. **Binds to the port and starts listening first** — this always
     happens regardless of database status, so `/health` is reachable
     even if step 2 below fails, and the deployment won't be marked
     failed just because the database isn't ready yet
  2. Then detects it's pointed at Postgres (`DATABASE_URL` starts with
     `postgresql://` or `postgres://`) and runs `prisma db push` to
     create/update the tables, logging success or failure either way

Watch the **Build logs** and **Runtime logs** tabs for errors.

### 5. Verify it's live

```bash
curl https://api.yourdomain.com/health
```
should return `{"ok":true}`. Then check **Runtime logs** for a line
starting with `Syncing production (Postgres) schema...` — if it's followed
by `Schema sync complete.`, the tables exist and you're fully live. If it's
followed by an error instead, that error is the real thing to fix (almost
always: wrong `DATABASE_URL` credentials, an un-encoded special character
in the password, or a Supabase project that's paused/still provisioning).

Once schema sync succeeds, register a real account from the app once you've
built the APK in Part 2 — no need to seed demo data into your real
production database (that's only useful for local dev testing).

## Part 2 — Installable Android APK (EAS Build)

Run this from `apps/mobile` on your own machine.

### 1. Point the build at your live API

Edit `apps/mobile/eas.json` and replace both
`https://REPLACE_WITH_YOUR_DEPLOYED_API_URL` placeholders with your real API
URL from Part 1 (e.g. `https://api.yourdomain.com`).

### 2. Install EAS CLI and log in

```bash
npm install -g eas-cli
eas login
```
This opens a browser / prompts for your Expo account (free — sign up at
expo.dev if you don't have one).

### 3. Link the project (first time only)

```bash
cd apps/mobile
eas build:configure
```
This registers the app with your Expo account and writes a project ID into
`app.json`.

### 4. Build the APK

```bash
eas build --platform android --profile preview
```
This uploads your project to Expo's cloud build servers and compiles a real
Android app — takes roughly 10–20 minutes. When it finishes, EAS prints a
download link (and it's also visible at expo.dev under your project's
Builds tab).

### 5. Install it on your phone

Open the download link on your phone (or scan the QR code EAS shows in the
terminal) and download the `.apk`. Android will warn about installing from
an unknown source the first time — allow it for this file. Once installed,
it's a normal app icon, no Expo Go required.

### Updating the app later

Any time you change the mobile code, repeat step 4 (`eas build ...`) and
reinstall the new APK. If you only change the API, no rebuild is needed —
the app will just start hitting the updated backend.
