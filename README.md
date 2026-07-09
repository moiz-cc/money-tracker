# Money Tracker

A family money custody tracker. Someone trusts you with money earmarked for a
purpose (school fees, groceries, medicine...); you send it out to the people
who need it. Money Tracker tracks what's still in your keeping, overall and
per purpose, and flags any purpose you've overspent.

Each **purpose** works like an envelope: money received into it is its
budget, sending money spends from it.

## Tech stack

- **Mobile app** — `apps/mobile`: React Native + Expo (TypeScript), Expo Router
- **Backend** — `apps/api`: Node.js + Express (TypeScript) REST API
- **Database** — SQLite via Prisma ORM for local dev; PostgreSQL (e.g. Supabase) in production — see [DEPLOYMENT.md](DEPLOYMENT.md)
- **Auth** — email + password, JWT access tokens stored in Expo SecureStore, bcrypt password hashing

```
/apps/mobile    → Expo app (React Native + Expo Router)
/apps/api       → Express REST API (Prisma + SQLite)
README.md       → this file
```

## Prerequisites

- Node.js 20.19+ or 22.13+ (check with `node --version`)
- npm
- A phone with the [Expo Go](https://expo.dev/go) app installed, **or** an Android/iOS simulator
- Your phone and computer on the **same Wi-Fi network** (for Expo Go on a physical device)

## 1. Run the API

```bash
cd apps/api
npm install

# Copy the example env file (already has working local defaults)
cp .env.example .env

# Create the SQLite database and apply the schema
npm run prisma:migrate

# Seed a demo account with sample purposes & transactions
npm run seed

# Start the API (defaults to http://localhost:4000)
npm run dev
```

You should see `Money Tracker API listening on http://0.0.0.0:4000`.

**Demo login (from the seed script):**
- Email: `demo@moneytracker.app`
- Password: `password123`

### Run the API tests

```bash
cd apps/api
npm test
```

This runs auth, transaction, and cross-user data-isolation tests against a
separate `prisma/test.db` SQLite file (never your dev/seed data).

## 2. Run the mobile app

The mobile app talks to the API over HTTP using the `EXPO_PUBLIC_API_URL`
environment variable, set in `apps/mobile/.env`.

**If you're using Expo Go on a physical phone**, `localhost` refers to the
phone itself, not your computer — you must point the app at your computer's
LAN IP address instead:

1. Find your computer's local IP address:
   - **Windows**: `ipconfig` → look for "IPv4 Address" (e.g. `192.168.1.42`)
   - **Mac/Linux**: `ifconfig` or `ip addr` → look for your Wi-Fi adapter's `inet` address
2. Edit `apps/mobile/.env`:
   ```
   EXPO_PUBLIC_API_URL=http://192.168.1.42:4000
   ```
   (use your own IP, keep port `4000`)

If you're running an **iOS/Android simulator on the same machine as the API**,
`http://localhost:4000` works as-is (Android emulator: use `http://10.0.2.2:4000` instead).

Then:

```bash
cd apps/mobile
npm install
npx expo start
```

This prints a QR code in your terminal.

- **On your phone**: open the Expo Go app and scan the QR code (Android: in-app scanner; iOS: use the Camera app, it'll prompt to open in Expo Go).
- **On a simulator**: press `a` (Android) or `i` (iOS) in the terminal running `expo start`.

Make sure the API (`npm run dev` in `apps/api`) is still running in another
terminal — the app will show a "can't reach the server" retry screen if it
isn't reachable.

Log in with the demo account above, or register a new one from the app.

## Data model

- **User** — id, name, email (unique), passwordHash, currencySymbol (default `$`)
- **Purpose** — id, userId, name, color, isDefault (a non-deletable "General" purpose is auto-created per user on registration)
- **Transaction** — id, userId, purposeId, type (`IN` = received, `OUT` = sent), amount, note, recipient (the other party — who you received it from, or sent it to), date

Rules enforced by the API:
- Purpose balance = sum(`IN`) − sum(`OUT`) for that purpose; overspending is flagged (`isOverspent: true`).
- Deleting a non-default purpose reassigns its transactions to "General" — nothing is ever silently deleted.
- The "General" purpose itself can't be renamed or deleted.
- Every query is scoped to the authenticated user (enforced at the database-query level, verified by tests).

### Note on `Decimal` vs `Float`

Local dev (SQLite) has no native decimal type, so `Transaction.amount` is
stored as `Float` and rounded to 2 decimal places at the API boundary. The
production schema (`apps/api/prisma-postgres/schema.prisma`, used for
deployment — see [DEPLOYMENT.md](DEPLOYMENT.md)) keeps `Float` too, so the
generated Prisma Client types are identical between dev and prod. If exact
fixed-point precision matters more than that consistency, change it to
`Decimal(12, 2)` there — no other application code changes are needed
beyond that.

## API reference

All routes except `/auth/*` and `/health` require `Authorization: Bearer <token>`.

| Method | Route | Description |
|---|---|---|
| POST | `/auth/register` | Create an account (also creates a "General" purpose) |
| POST | `/auth/login` | Log in, returns `{ token, user }` |
| GET | `/me` | Current user |
| PATCH | `/me` | Update `name` and/or `currencySymbol` |
| GET | `/purposes` | List purposes, each with `received`, `sent`, `remaining`, `isOverspent` |
| POST | `/purposes` | Create a purpose (`name`, optional `color`) |
| PATCH | `/purposes/:id` | Rename / recolor a purpose |
| DELETE | `/purposes/:id` | Delete a purpose (reassigns its transactions to General) |
| GET | `/transactions?type=&purposeId=&month=` | List transactions, newest first (`month` is `YYYY-MM`) |
| POST | `/transactions` | Create a transaction |
| PATCH | `/transactions/:id` | Edit a transaction |
| DELETE | `/transactions/:id` | Delete a transaction |
| GET | `/summary` | Overall balance, totals, current-month totals, per-purpose breakdown |

Validation errors return `400` with `{ error, details: [{ path, message }] }`.
Auth failures return `401`. Ownership violations (e.g. touching another
user's purpose) return `404`, never leaking that the resource exists.

## Project structure

```
apps/api/
  prisma/
    schema.prisma       — data model
    seed.ts              — demo user + sample data
  src/
    routes/              — auth, me, purposes, transactions, summary
    middleware/           — JWT auth guard, centralized error handler
    validators/           — zod schemas for every input
    lib/                  — prisma client, jwt helpers, error types
  tests/                  — jest + supertest: auth, transactions, data isolation

apps/mobile/
  app/                    — Expo Router screens
    (auth)/               — login, register
    (app)/                — tab navigator: passbook, history, summary, settings
    purpose/[id].tsx       — purpose detail (rename/delete, its transactions)
    add-entry.tsx          — modal for logging a received/sent entry
  components/             — shared UI (cards, buttons, progress bar, states)
  context/AuthContext.tsx — session state, token persisted in SecureStore
  lib/                    — typed API client (axios) and formatting helpers
  theme/colors.ts          — the app's color palette
```

## Deploying (production API + installable APK)

See [DEPLOYMENT.md](DEPLOYMENT.md) for putting the API on Hostinger
(Node.js + Supabase Postgres) and building a real installable Android APK
with EAS Build — no Expo Go required once deployed.

## Troubleshooting

- **"Can't reach the server" in the app** — confirm the API is running and
  that `EXPO_PUBLIC_API_URL` in `apps/mobile/.env` points at a URL your phone
  can actually reach (not `localhost` for a physical device). Restart
  `expo start` after changing `.env`.
- **Login works on simulator but not on my phone** — this is almost always
  the `localhost` vs LAN-IP issue above; also check your phone and computer
  are on the same Wi-Fi network and that no firewall is blocking port 4000.
- **Prisma errors about a missing database** — run `npm run prisma:migrate`
  inside `apps/api` first.
- **Want to reset the demo data** — re-run `npm run seed` in `apps/api`; it
  wipes and recreates the demo account.
