# Chip In

Track who paid for what on a trip with friends, and see who owes whom at the end.

- Everyone registers and logs in.
- One person creates a trip and shares its 6-character code.
- Friends join with the code; the creator approves or declines each request.
- Whoever pays for something adds it: what, how much, who paid, and who it was for.
  If two people paid for the same bill (one had ₹600, the other covered the rest), tick both and
  enter the amounts; one can be left blank to take whatever remains.
  It is split equally between the people picked (everyone by default; untick anyone who was not part of it).
- The trip shows the total, each person's paid/share/balance, and the fewest payments that settle everything.

## What is in here

```
apps/api         Express + TypeScript API, Prisma, Postgres
apps/mobile      Expo (SDK 58) app, Expo Router, React Query
packages/shared  Types, validation and the split/settle maths used by both
```

Money is stored in paise (whole numbers), so splits never lose or invent a paisa.

## First-time setup

Needs Node 22+ and pnpm. The database is [Neon](https://neon.com) Postgres.

```bash
pnpm install
```

```bash
cp apps/api/.env.example apps/api/.env
```

Put a long random string in `JWT_SECRET` inside `apps/api/.env` (`openssl rand -hex 32` makes one).

```bash
npx neon@latest env pull
```

That writes the Neon connection strings into `.env.local` at the repo root. On a fresh checkout,
sign in and link the folder to the Neon project first: `npx neon@latest login`, then
`npx neon@latest link`.

```bash
pnpm db:deploy
```

`db:deploy` creates any tables the database does not have yet.

### How the database is wired

- The running API connects through Neon's pooled URL (`DATABASE_URL`).
- Prisma migrations use the direct URL (`DATABASE_URL_UNPOOLED`); see `apps/api/prisma.config.ts`.
- A `DATABASE_URL` set in `apps/api/.env`, or in the environment, takes priority — that is how
  you would point the API at a different Postgres.

## Running it

In one terminal, the API (http://localhost:4100):

```bash
pnpm dev:api
```

In another, the app:

```bash
pnpm dev:mobile
```

Scan the QR code with Expo Go, or press `w` for the web version.

### On your phones

In development the app looks for the API on port 4100 of the computer running `pnpm dev:mobile`,
so a phone on the same Wi-Fi works with no extra setup.

### The hosted API

The API runs on Railway (project `chip-in`, service `api`, Southeast Asia region, next to the
database) at `https://api-production-95eef996.up.railway.app`. Builds and updates of the app made
with EAS use that address: `EXPO_PUBLIC_API_URL` is set as an EAS environment variable for the
`preview` and `production` environments (expo.dev → project → Environment variables).

To deploy a new version, from the repo root:

```bash
npx @railway/cli@latest up --service api
```

Railway builds the `Dockerfile`, which on start applies any new database migrations and then
serves requests. Its settings (`DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `JWT_SECRET`) live in
Railway, not in the repo. To try the app in development against the hosted API instead of a local one:

```bash
EXPO_PUBLIC_API_URL=https://api-production-95eef996.up.railway.app pnpm dev:mobile
```

## Everyday commands

| Command | What it does |
| --- | --- |
| `pnpm build` | Bundle the API for deployment |
| `pnpm typecheck` | Type-check everything |
| `pnpm test` | Unit tests for the split maths, end-to-end tests for the API (see "Tests") |
| `pnpm db:migrate` | After changing `apps/api/prisma/schema.prisma`: create and apply a migration |
| `pnpm db:studio` | Browse the database in Prisma Studio |

### Tests

The API tests wipe every table, so they never run against real data. They use a throwaway
database, `expense_tracker_test`, on a separate `test` branch of the Neon project, and refuse to
start unless the database name ends in `_test`.

To set that up on a new machine, copy `apps/api/.env.test.example` to `apps/api/.env.test` and
fill in the connection string as the file describes.

## API

All routes except register and login need `Authorization: Bearer <token>`.

| Route | Purpose |
| --- | --- |
| `POST /auth/register`, `POST /auth/login`, `GET /auth/me` | Accounts |
| `PUT /auth/me/avatar` | Change your avatar: shuffle to a different face, or switch male/female |
| `GET /trips` | Trips you are in or have asked to join |
| `POST /trips` | Create a trip (you become its owner) |
| `POST /trips/join` | Ask to join with a code |
| `GET /trips/:tripId` | Trip, members, and (for the owner) pending requests |
| `POST /trips/:tripId/members/:userId` | Owner approves or rejects a request |
| `GET` / `POST /trips/:tripId/expenses` | List and add expenses. `payments` lists who paid how much; the amounts must add up to the total |
| `PUT` / `DELETE /trips/:tripId/expenses/:expenseId` | Change or remove one (whoever added it, anyone who paid towards it, or the owner) |
| `GET /trips/:tripId/balances` | Totals per person and who pays whom |
| `PUT` / `DELETE /trips/:tripId/photo` | Set or remove the trip's cover photo (its creator only) |
| `POST` / `DELETE /push-tokens` | Start / stop sending your notifications to a phone |

## Caching and offline

The app reads everything through TanStack Query. What it loads is cached, every write invalidates
the cached trip data, and open screens re-check every 15 seconds. The cache is also saved on the
phone, so the app opens onto the last data it saw and can be read without a connection; a strip at
the top says when what is shown may be out of date. Logging out wipes the saved copy.

If the shape of an API response changes, bump `SAVED_DATA_VERSION` in
`apps/mobile/src/lib/query-client.ts` so older saved data is discarded.

## Trip photos

The person who created a trip can give it a cover photo (Trip → "Add a cover photo", or Edit on
the photo). The app crops it to 16:9, shrinks it, and uploads it to the API, which stores it in the
Neon Object Storage bucket `trip-photos` (declared in `neon.ts`) and saves its key in
`trips.photo_key`. The bucket is public to read: each photo has a random address, so it can't be
guessed, and phones cache it. The API needs `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`,
`AWS_ENDPOINT_URL_S3` and `AWS_REGION` (written to `.env.local` by `npx neon@latest deploy`, and set
on Railway); without them photo uploads are turned off.

## Push notifications

When someone adds an expense, everyone else on the trip gets a notification; tapping it opens
the trip. When someone asks to join, the trip's creator gets one that opens the People screen to
approve them, and the person is notified when they are let in. The API keeps each phone's push token (`push_tokens`) and sends through Expo's push
service; the app registers the phone after login and removes it on log out.

Notifications only arrive in a real build of the app, not in Expo Go on Android and not in the web
version. The app is linked to the Expo project `@shreeram312/chip-in`, with the Android package
name `com.shreeram312.chipin` and build profiles in `apps/mobile/eas.json`. What is still needed
before a build can receive notifications, all run from `apps/mobile`:

1. Firebase (Android) is set up: `apps/mobile/google-services.json` is in the repo and the Firebase
   service account key is uploaded to the Expo project. That key file is a secret and is ignored
   by git.
2. Build an installable APK to share with the group:
   `npx eas-cli@latest build --profile preview --platform android`
3. iPhone later: needs a paid Apple Developer account and an `ios.bundleIdentifier` in `app.json`;
   `eas build` then offers to set up the push key.

## Updating the app without a new build (EAS Update)

Builds made with the `preview` profile listen on the `preview` channel. A change to the app's code,
styles or images can be sent to everyone who has that build installed, without a new APK. From
`apps/mobile`:

```bash
npx eas-cli@latest update --channel preview --environment preview --platform android --message "What changed"
```

Phones pick it up on their next launches: one launch downloads it, the following launch runs it.

A new build is still needed when the change adds a native package or changes native settings in
`app.json`. Before that build, raise `version` in `app.json` (for example to `1.0.1`): updates only
go to builds with the same version (`runtimeVersion` policy `appVersion`), so this keeps updates
for the new build from reaching older APKs that could not run them.

## Design

The app's look lives in `apps/mobile/src/constants/theme.ts`: a sand canvas with white surfaces,
deep green ink for text and the hero cards, and one mango-yellow accent kept for the main action
on each screen. People are shown as [DiceBear](https://www.dicebear.com) avatars (the Lorelei
style, CC0), drawn inside the app from a seed stored per person. Each person picks Male or Female at sign-up
(Male by default) and can change that, or shuffle to a new face, from the account screen. Each person on a trip gets their own background tint.
Shared building blocks are in `apps/mobile/src/components`.

## Notes

- `.npmrc` pins the public npm registry for this project, whatever the machine-wide default is.
- `pnpm-workspace.yaml` sets `pmOnFail: ignore` so pnpm uses the installed version instead of
  downloading its own binaries through the machine-wide registry.
- Agent skills for Expo, React Native, mobile UI design and App Store screenshots are listed in
  `skills-lock.json`; `npx skills install` restores them into `.claude/skills` (not committed).
- `neon.ts` declares the Neon services this project uses (Postgres only).
