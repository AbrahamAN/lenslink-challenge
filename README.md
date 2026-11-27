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

## Demo payments and email

No real money or messages are involved.

| Card number | Result |
|---|---|
| `4242 4242 4242 4242` | Deposit paid |
| `4000 0000 0000 0002` | Card declined |

Use any future expiry and any 3-digit CVC. Other card numbers are refused.

Emails and SMS are not sent. Each user reads theirs on the **Messages** page, and the server also logs them.
Reminders are checked every minute. The demo data includes a booking within 24 hours (client
`client2@example.com`, photographer `marcus@example.com`), so reminders appear on the first start.

## Calendar sync and reviews

- **Calendar sync** (photographer, **Bookings → Calendar**): a private `.ics` feed address plus a file
  download. Apple Calendar on the same computer can subscribe to it. Google Calendar can only subscribe
  to a public address, so on a local install import the downloaded file.
- **Reviews** (client): open a completed booking. In the demo data, `client@example.com` has one waiting.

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
| Payment recovery | A crash between charging and saving would leave a charge without a booking; a failed refund is not retried | The provider's idempotency keys and webhooks, or authorise first and capture after saving |
| Background jobs | Reminders run on a timer inside the single API process | A shared job queue, needed once there are several servers |
| Calendar sync | One-way: Lenslink to the calendar. The feed address cannot be reset | OAuth for two-way sync that also blocks busy times, and a "new address" button |
| Automated UI tests | Only server and business rules are tested; screens are checked by hand | Browser tests for the booking and dashboard flows |
