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

For the actual trip the API has to be somewhere everyone can reach. `pnpm build` bundles it into
`apps/api/dist/index.js`, and `pnpm --filter @repo/api start` runs that with plain Node. Deploy it,
then point the app at it:

```bash
EXPO_PUBLIC_API_URL=https://your-api.example.com pnpm dev:mobile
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
| `PUT /auth/me/avatar` | Change your avatar: shuffle to a different face, or switch man/woman |
| `GET /trips` | Trips you are in or have asked to join |
| `POST /trips` | Create a trip (you become its owner) |
| `POST /trips/join` | Ask to join with a code |
| `GET /trips/:tripId` | Trip, members, and (for the owner) pending requests |
| `POST /trips/:tripId/members/:userId` | Owner approves or rejects a request |
| `GET` / `POST /trips/:tripId/expenses` | List and add expenses. `payments` lists who paid how much; the amounts must add up to the total |
| `PUT` / `DELETE /trips/:tripId/expenses/:expenseId` | Change or remove one (whoever added it, anyone who paid towards it, or the owner) |
| `GET /trips/:tripId/balances` | Totals per person and who pays whom |

## Caching and offline

The app reads everything through TanStack Query. What it loads is cached, every write invalidates
the cached trip data, and open screens re-check every 15 seconds. The cache is also saved on the
phone, so the app opens onto the last data it saw and can be read without a connection; a strip at
the top says when what is shown may be out of date. Logging out wipes the saved copy.

If the shape of an API response changes, bump `SAVED_DATA_VERSION` in
`apps/mobile/src/lib/query-client.ts` so older saved data is discarded.

## Design

The app's look lives in `apps/mobile/src/constants/theme.ts`: a sand canvas with white surfaces,
deep green ink for text and the hero cards, and one mango-yellow accent kept for the main action
on each screen. People are shown as [DiceBear](https://www.dicebear.com) avatars (the Lorelei
style, CC0), drawn inside the app from a seed stored per person. Each person picks Man or Woman at sign-up
(Man by default) and can change that, or shuffle to a new face, from the account screen. Each person on a trip gets their own background tint.
Shared building blocks are in `apps/mobile/src/components`.

## Notes

- `.npmrc` pins the public npm registry for this project, whatever the machine-wide default is.
- `pnpm-workspace.yaml` sets `pmOnFail: ignore` so pnpm uses the installed version instead of
  downloading its own binaries through the machine-wide registry.
- Agent skills for Expo, React Native, mobile UI design and App Store screenshots are listed in
  `skills-lock.json`; `npx skills install` restores them into `.claude/skills` (not committed).
- `neon.ts` declares the Neon services this project uses (Postgres only).
