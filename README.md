# Lenslink

Book a photographer for a session, and manage those bookings in one place. Work in progress.

## Run locally

Requires Node.js 22.12 or newer. No database server or API keys.

```bash
npm install
npm run dev
```

Open http://localhost:5173. The first start creates `data/lenslink.db` and fills it with demo data.

## Demo accounts

All use the password `demo1234`.

| Role | Email |
|---|---|
| Client | `client@example.com`, `client2@example.com` |
| Photographer | `ana@example.com`, `marcus@example.com` |

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | API on port 3001 and web app on port 5173 |
| `npm run build` | Typecheck and build the web app |
| `npm test` | Run tests |
| `npm run db:reset` | Replace all data with fresh demo data |
| `npm run db:generate` | Create a migration after a schema change |

## Possible improvements

Deliberately left out of the MVP.

| Improvement | Current behaviour | What it would take |
|---|---|---|
| Login rate limiting | Password attempts are not limited | `express-rate-limit` on the auth routes |
| Hide registered emails at signup | Signup says when an email already has an account (login does not) | Email verification, with the same response for new and existing addresses |
| Automated UI tests | Only server and business rules are tested; screens are checked by hand | Browser tests for the booking and dashboard flows |
