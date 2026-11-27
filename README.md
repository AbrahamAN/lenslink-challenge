# Lenslink

Clients book a photographer for a session; photographers manage those bookings in one place.
Payments, email and SMS are simulated. Decisions about the PRD are in [ASSUMPTIONS.md](ASSUMPTIONS.md).

## Run locally

Requires **Node.js 22.22 or newer** (developed on 24.21). No database server, API keys or `.env` file.

```bash
npm install
npm run dev
```

Open http://localhost:5173. The first start creates `data/lenslink.db` and fills it with demo data.
Ports 5173 and 3001 must be free.

`.npmrc` turns install scripts off on purpose: the native packages (`better-sqlite3`, `bcrypt`) ship
prebuilt binaries, and no C++ compiler is needed. The fresh install was verified on Windows x64 only.

## Try both roles

All demo accounts use the password `demo1234`. You can also sign up with new ones.

| Role | Email | Has in the demo data |
|---|---|---|
| Client | `client@example.com` | A completed session to review, one inside 48 hours, one awaiting the photographer |
| Client | `client2@example.com` | A session within 24 hours (reminder), one to be accepted or declined |
| Photographer | `marcus@example.com` | Upcoming, completed and cancelled bookings, and a review |
| Photographer | `ana@example.com` | An unreviewed booking and a blocked date |

Use a private window to be logged in as both roles at once.

1. **Client:** open *Photographers*, choose a date and time, fill in the form and pay with a test card.
2. **Photographer:** open *Bookings*, then accept or decline it. Switch to *Calendar* for the month view.
3. **Photographer:** change hours or block a date under *Availability*.
4. **Client:** cancel a booking and compare the refund inside and outside 48 hours.
5. **Anyone:** open a booking's share link while logged out.

Dates are relative to the day the data was created. `npm run db:reset` refreshes them.

### Test cards

| Card number | Result |
|---|---|
| `4242 4242 4242 4242` | Deposit paid |
| `4000 0000 0000 0002` | Card declined |

Use any future expiry and any 3-digit CVC. Other card numbers are refused, and no money moves.

### Messages and calendar sync

- Emails and SMS are not sent. Each user reads theirs on the **Messages** page; the server also logs them.
  Reminders are checked every minute, and one is due on the first start.
- **Calendar sync** (photographer, *Bookings → Calendar*) gives a private `.ics` feed address and a file
  download. Apple Calendar on the same computer can subscribe to the address. Google Calendar can only
  subscribe to a public address, so on a local install import the downloaded file.

## Stack and why

| Choice | Why | Alternative considered |
|---|---|---|
| TypeScript (strict) everywhere | One language; types shared between browser and server | — |
| React + Vite, React Router | Fast setup for a small interactive app | Next.js: one process, but server/client component and caching rules add little here |
| Express 5 | Small, explicit API; forwards async errors itself | Hono or Fastify, no deciding advantage |
| SQLite + Drizzle + better-sqlite3 | Zero setup for reviewers; typed, SQL-like queries | PostgreSQL: better for production, needs a server |
| Zod | One schema validates the form and the API | Separate rules that drift apart |
| bcrypt and sessions in the database | Logout really revokes access | JWT: no lookup, but hard to revoke |
| Luxon | Reliable time zone and daylight saving arithmetic | Native `Date`, error-prone for this |
| Tailwind CSS | Responsive styling without a component library | — |
| Vitest | Tests run against a real server and an in-memory database | — |

## How it is organised

```text
src/shared   Zod schemas, types and rules used by both sides (lifecycle, pricing)
src/server   routes (HTTP) -> services (business rules) -> db (Drizzle schema, seed)
             domain: pure logic (slots, calendar file); payments: gateway interface
src/client   React pages and components
tests        Business rules and API behaviour
drizzle      SQL migrations, applied automatically at startup
```

Worth reading: [slot rules](src/server/domain/slots.ts), [booking service](src/server/services/bookings.ts)
and [lifecycle rules](src/shared/lifecycle.ts).

- **No double booking:** the slot is checked before charging and again in the transaction that saves the
  booking. If it was taken in between, the charge is refunded.
- **Time:** weekly hours are local to the photographer; bookings are stored as UTC instants.
- **Access:** the API enforces every permission. Strangers asking for a booking get "not found".

## What works

| PRD | Feature | Status |
|---|---|---|
| §3 | Email and password signup, two roles, photographer profile | Works |
| §3, §4 | Browse, availability calendar, four-step booking, instant confirmation | Works |
| §5 | Upcoming list, calendar view, history, accept and decline, weekly hours, blocked dates | Works |
| §6 | 30% deposit, 48-hour refund rule, full refund on photographer cancel or decline | Rules work; **card gateway simulated** |
| §7 | Share link without login | Works, **with a random token and masked phone** |
| §7 | Emails on create, change and cancel; 24-hour reminder | Triggers work; **delivery simulated** |
| §8 | SMS reminders | **Simulated** |
| §8 | Google and Apple Calendar sync | **Partial:** one-way `.ics` feed and download |
| §8 | Star rating and review | Works |
| §8 | Fast, works on any device | Responsive layout; see the limits below |

## What doesn't, or is limited

- No real payments, email or SMS.
- The calendar file is checked by tests, but **was not imported into real Google or Apple Calendar**.
- Not deployed, and there is no production server: `npm run build` only checks and bundles the web app.
- Layout checked at phone and desktop widths in one Chromium-based browser; not on real devices, Safari
  or Firefox. Speed was not measured (the web bundle is about 140 kB gzipped, in one file).
- A new photographer is not prompted to create a profile, and is invisible to clients until they do
  (*Availability* in the menu).
- A name cannot be changed after signup, and there is no password reset.
- If a session expires while a page is open, requests ask you to log in but the page needs a reload.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | API on port 3001 and web app on port 5173 |
| `npm test` | Run the tests |
| `npm run build` | Typecheck and build the web app |
| `npm run db:reset` | Replace all data with fresh demo data |
| `npm run db:generate` | Create a migration after a schema change |

## Possible improvements

Deliberately left out of the MVP.

| Improvement | Current behaviour | What it would take |
|---|---|---|
| Login rate limiting | Password attempts are not limited | `express-rate-limit` on the auth routes |
| Hide registered emails at signup | Signup says when an email already has an account (login does not) | Email verification, with the same response for new and existing addresses |
| Payment recovery | A crash between charging and saving would leave a charge without a booking; a failed refund is not retried | The provider's idempotency keys and webhooks, or authorise first and capture after saving |
| Background jobs | Reminders run on a timer inside the single API process | A shared job queue, needed once there are several servers |
| Calendar sync | One-way: Lenslink to the calendar. The feed address cannot be reset | OAuth for two-way sync that also blocks busy times, and a "new address" button |
| Automated UI tests | Only server and business rules are tested; screens are checked by hand | Browser tests for the booking and dashboard flows |

`npm audit` reports 4 moderate advisories in an old `esbuild` used by `drizzle-kit`, a development-only
tool whose affected dev server is never run.
