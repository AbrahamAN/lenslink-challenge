# Assumptions

Where the PRD was unclear or contradicted itself, this records the problem, the decision and the reason.

All decisions were proposed with AI help and approved by me on 27 Nov 2026. Most were approved before
implementation. C16–C24, C33–C35 and the share-link part of C29 were written into the code first and
approved afterwards.

## Contradictions

### C1. Instant confirmation vs. accept/decline
- **Problem:** §4 says bookings are confirmed instantly. §5 says the photographer accepts or declines each request.
- **Decision:** a booking is `confirmed` immediately and holds the slot. *Accept* records `accepted_at`. *Decline* is allowed before the session, refunds the deposit in full and notifies the client (refined by C25).
- **Why:** it satisfies both sections ("accepted bookings *stay* on the calendar"). The alternative, a `pending` state, breaks §4 and needs an expiry rule.
- **Trade-off:** a confirmation can still be revoked by the photographer.

### C2. Public share link vs. privacy
- **Problem:** §7 shows the address, time and client phone number without login, and gives `/booking/1234` as the example. Sequential IDs can be enumerated.
- **Decision:** the link is `/booking/<random 128-bit token>`, read-only and `noindex`. The phone number is masked: only its last 4 digits are shown.
- **Why:** it still meets "anyone with the link" without exposing every booking to anyone who counts upwards. Links get forwarded to venues and planners, so a full phone number would spread beyond the client's control.
- **Trade-off:** this departs from §7, which asks for the client's phone number. A venue cannot call the client from this page.

### C3. "Everything is required" vs. the time box
- **Problem:** §8 requires everything (plus calendar sync, SMS and reviews) while §1 prefers a smaller scope done well.
- **Decision:** build and test the booking, payment-rule and dashboard flows first. Card payments, email and SMS use real logic behind fake providers. Calendar sync (`.ics` feed) and reviews only if time remained.
- **Why:** the core flows prove the product goal; third-party integrations cost the most time for the least evidence.
- **Outcome:** time remained, so calendar sync and reviews were built.

### C4. Deployment
- **Problem:** the submission steps ask for a "link to app", but another line says deployment is optional.
- **Decision:** treat it as optional and build local-first.
- **Why:** "anyone should be able to run it locally from your README" is stated unambiguously.

### C5. Time box
- **Problem:** the challenge suggests about 4 hours.
- **Decision:** I set myself 180 minutes for code and documents, with the video and transcript export on top.
- **Why:** a fixed limit forced priorities to be decided up front.

## Gaps filled

| ID | Gap in the PRD | Decision | Why |
|---|---|---|---|
| C6 | Share page and SMS need a phone number that nothing collects; signup omits the name | Name collected at signup, phone required on the booking form | Collects each value where it is first needed |
| C7 | No payment provider, currency or total price | Mock gateway with test cards, USD, total = hourly rate × duration, stored on the booking in cents. Card numbers are never stored | No keys or setup for reviewers; later rate changes don't alter old bookings |
| C8 | 48-hour rule edge cases | Full refund with 48h or more remaining. Later cancellation is allowed but forfeits the deposit. No cancellation after the start. Bookings made under 48h ahead warn that the deposit is non-refundable | Literal reading of "up to 48 hours before", made explicit to the client |
| C9 | Photographer cancellation appears only in §6 | Allowed before the start, always with a full refund | Matches §6 |
| C10 | No time zone | Each photographer has an IANA time zone; times are stored in UTC and shown in that zone | Sessions happen on location, in local time |
| C11 | Slot rules undefined | One window per weekday, 30-minute start steps, no travel buffer, 24h minimum notice, 60-day horizon. Blocking a date does not cancel existing bookings | Smallest rule set that avoids surprising bookings |
| C12 | "Changed" and "completed" undefined | No rescheduling; "changed" means a status change. "Completed" is derived once the end time has passed | No rescheduling flow is described; a derived status needs no background job |
| C13 | "Session lengths offered" has no allowed values | Photographers tick any of 30, 60, 90, 120, 180 or 240 minutes | No odd durations, and all fit the 30-minute start steps |
| C14 | Unclear whether browsing needs an account | Only logged-in clients can browse photographers and availability | Follows the role table; only the share link is described as working without login |
| C15 | Weekly hours change while bookings exist | Existing bookings are kept; the photographer can decline or cancel them with a full refund | Same rule as blocked dates (C11); a confirmed booking is never changed silently |
| C16 | Where 30-minute start steps begin | Counted from the window start: a 09:15 window offers 09:15, 09:45, … | Honours any opening time the photographer sets |
| C17 | A local time that happens twice when clocks go back | Offered once, at its first occurrence | Avoids two identical-looking options |
| C18 | How to enter a window ending at midnight | An end time of `00:00` means the end of the day | Time inputs cannot express 24:00 |
| C19 | No limits for profile and availability input | Bio 1,000 characters, city 80, hourly rate up to $10,000, 366 blocked dates | Bounds untrusted input well above realistic use |
| C20 | When a photographer becomes visible | Only after saving a profile | A listing without a rate or session length cannot be booked |
| C21 | The rate changes between viewing and paying | Nothing is charged; the client is asked to reload | A client is never charged a price they did not see |
| C22 | Which cards the mock gateway accepts | Only the two test cards; anything else is refused | Real card numbers are never accepted by a demo |
| C23 | A deposit that rounds to zero | At least 1 cent | A card charge cannot be zero |
| C24 | A client with two bookings at the same time | Allowed, with different photographers | The PRD sets no limit ("can have several bookings") |
| C25 | Photographer backing out after accepting | *Decline* applies to unreviewed bookings (`declined`); once accepted only *Cancel* is offered (`cancelled`). Both refund in full | Each status says what actually happened |
| C26 | Whether accepting sends email | Both parties are emailed | The client wants to know their booking was accepted |
| C27 | What "booking details" means on the public page | Status, date, start and end time (so the length), address, both names and the masked phone. Not the note, prices or emails | Enough for a venue or planner, without private or financial data |
| C28 | Where mocked messages can be read | A *Messages* page per user, plus the server console | Reviewers can check notifications without a mail provider |
| C29 | How cancelled and declined bookings appear | Removed from the dashboard calendar and synced calendars, kept in history. Share links still open and show the new status | A venue holding the link learns the session is off |
| C30 | What calendar "sync" means and shares | One-way: a secret `.ics` feed URL per photographer, plus file download. Events carry the client name, location, note and a booking link, never the phone | Works with both calendars without OAuth setup; keeps the phone number out of third-party servers |
| C31 | Review rules | One per completed booking, 1–5 stars and up to 500 characters, final | Smallest rule set that prevents repeat or rewritten reviews |
| C32 | Who sees reviews | Clients see each photographer's average and reviews, signed with the reviewer's first name | Helps choosing without publishing full names |
| C33 | Password and login rules | Passwords of 8 characters to 72 bytes; a login lasts 7 days | bcrypt ignores bytes past 72; a week avoids constant re-login |
| C34 | No limits for account and booking input | Name 80 characters, location 200, note 500, phone 7–15 digits | Bounds untrusted input; 15 digits is the international maximum |
| C35 | Scope of the calendar views | The feed includes past confirmed bookings; only photographers get a calendar view | Synced calendars keep their history; §5 asks for the view on the photographer dashboard |

## Left out or simplified

| What | Instead | Why |
|---|---|---|
| Real card payments | Mock gateway behind an interface | Needs provider keys and account setup, which would stop reviewers running it |
| Real email and SMS | Outbox shown on a Messages page | Same reason; the triggers and content are real and tested |
| Two-way Google or Apple sync | One-way `.ics` feed and download | OAuth setup and review cost far more than the MVP learns from it |
| Deployment | Runs locally | Optional (C4), and SQLite would need persistent storage |
| Rescheduling | Cancel and book again | Not described in the PRD (C12) |
| Password reset, email verification, account editing (including the name) | None | Not in the PRD |
| Login rate limiting | None | Left out of the MVP; listed in the README improvements |
| Collecting the remaining 70% | The amount due is shown | §6: settled directly between client and photographer |
| Editing or moderating reviews | Reviews are final (C31) | No admin role in the MVP |
| Automated UI tests | Server and business rules are tested; screens checked by hand | Best use of the time available |
| Admin tools, chat, teams, galleries | None | Out of scope in §8 |

## Questions I would ask the client
1. Should a booking be binding immediately, or only after the photographer accepts it (C1)? If the latter, how long may a request wait?
2. Does the public link really need the client's phone number, and should the client be able to revoke the link (C2)?
3. Which payment provider and currency should be used, and are there taxes or fees on the deposit?
4. Should clients be able to book less than 48 hours ahead, knowing the deposit is then non-refundable?
5. Is rescheduling expected, and does it affect the deposit?
6. Do photographers need travel time between sessions, or more than one working window per day?
7. Must calendar sync also block times that are busy in the photographer's own calendar?
8. May a photographer reply to a review, and who handles abusive ones without an admin role?
