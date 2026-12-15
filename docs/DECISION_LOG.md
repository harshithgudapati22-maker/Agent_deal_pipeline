# Decision Log

## The user and the problem, in my own words

Daniel is an agent who buys houses from homeowners for investors. He juggles about 30 deals in a spreadsheet, texts, and sticky notes, so follow-ups slip and deals go cold. His manager, Priya, has to ask him where things stand. Success means Daniel opens one screen each morning and knows exactly what to do, and Priya can see the whole pipeline (and what happened today) without a status meeting.

## Five decisions I made

1. **Decision (product):** The stages follow an investor buying a house: New Lead → Evaluating → Offer Sent → Negotiating → Under Contract → Due Diligence → Closing, then Closed or Dead. Only two backward moves are allowed, each with a reason. Moving to a stage asks for what that stage needs (an offer price, a contract price, a closing date).
   **Options:** a generic listing-agent pipeline; free movement between any stages.
   **Why:** the challenge is about an investor-side agent, and free movement makes the history and the conversion numbers meaningless.

2. **Decision (product):** "Stale" depends on the stage (2 days for a new lead, 7 for due diligence), and alerts can't be dismissed. They go away only when the deal is fixed, or when it is snoozed with a date and a reason. Snoozing or holding a deal doesn't count as work.
   **Options:** one stale limit for every stage; a dismiss button.
   **Why:** a dismiss button lets problems disappear quietly, which is exactly the failure Priya is worried about.

3. **Decision (technical):** History is append-only. Every change writes a `deal_events` row in the same database transaction, and nothing in history is ever edited or deleted. The Day-End Report, the conversion rates, and the time-in-stage numbers are all built from those events.
   **Options:** store only the current state; keep a separate audit table that the app could forget to write.
   **Why:** one source of truth. Priya can answer "what happened on this deal?" without asking Daniel.

4. **Decision (technical):** All business rules (stage moves, staleness, alerts, sorting, reports) are pure functions in `src/lib/rules/` that take "now" as an input. "Now" comes only from `getNow()`, which adds a demo-clock offset to the real time. Every "today" and "5 PM" decision uses Eastern Time.
   **Options:** read the system clock wherever it is needed.
   **Why:** the rules are easy to test at exact moments (8:59 vs. 9:00, midnight Eastern, a daylight-saving change), and the demo clock can move time forward without faking data.

5. **Decision (hosting):** Vercel and Supabase, both on free plans, using Supabase's pooled connection (`prepare: false`). A Vercel cron calls `/api/keep-alive` once a day; it checks `CRON_SECRET` and runs `select 1`.
   **Options:** a single VPS; a serverless database with a free tier that doesn't pause.
   **Why:** $0 a month and no servers to run. Free Supabase projects pause after 7 days without activity, and the daily ping stops that from happening before a reviewer clicks the link.

## Assumptions

1. Daniel works for investors and **buys** houses; he doesn't list them. *If wrong:* the stages and gates would need a listing flow.
2. Staleness uses calendar days, weekends included. End-of-day notes are only expected Monday to Friday. *If wrong:* the stale rule would need a business-day calendar.
3. Everyone works in Eastern Time. *If wrong:* each agent would need a time zone, and "today" and "5 PM" would follow it.
4. A deal's "value" is the contract price, else the offer price, else the asking price.
5. ARV, repair, and rent are estimates, and both roles can edit them (every edit is logged with old and new values).
6. There is one manager. Alex is a test agent with no deals, used to show reassignment.
7. Offers in the seed follow the investor "70% rule" (70% of ARV minus repairs), capped at 95% of the asking price.
8. There's no real authentication; the role picker is for the demo. The server still checks the role on every query and action, and an agent who opens another agent's deal gets a 404.
9. The demo clock is shared by everyone using the site.

## What I cut

Real login, notifications, dark mode, drag and drop, Undo, a calendar view, a seller contact list, per-visitor demo data, weekend rules for staleness, AI features, and more than one manager. Each is useful, but none is needed to show the core loop: Daniel sees what slipped, fixes it, and Priya sees that it was fixed. Every hour spent on them was an hour not spent making that loop correct and tested.

## What broke

- **Next.js 16 changes.** `middleware.ts` is now `proxy.ts`, and the starter's `cacheComponents` setting returned a 500 on every page that reads cookies. I turned `cacheComponents` off; every screen depends on the user and the demo clock anyway.
- **Dark mode leaked in.** The app is light only, but buttons looked beige on a computer set to dark mode, because the `dark:` styles were following the operating system. Fixed by keeping the class-based dark variant, which the app never turns on.
- **Chart labels** disappeared on bars with no alerts, then landed on the wrong rows. Fixed by labeling each bar from its stage instead of by position.
- **The report said "No deal activity"** for a day that only had updates (an acknowledged flag and a reassignment). Found during an end-to-end browser run; it now says "Alex had 2 updates and no stage moves," and there's a test for it.
- **A duplicate folder** (`node_modules/@types/node 2`, created by cloud file sync) broke the type check. I deleted it.

What I checked to be sure: 63 Vitest tests on the rules; the seed checker script; a scripted browser run of the core flow (note, done, reschedule, move, hold, flag, reassign, acknowledge, snooze, new deal with a duplicate warning, end-of-day note, demo clock, reset), with a page reload between steps; and a 390px phone pass on every screen.

## Hosting and cost

Vercel (free) for the app and Supabase (free) for Postgres: **$0 a month** at this scale. If 1,000 people used it tomorrow, two things would break first: (1) the **shared demo clock and Reset**, because everyone shares one dataset, so one visitor's "+1 day" or Reset changes the demo for everyone; and (2) the **free database connection limits**, because each serverless function opens its own connections. The fixes are per-visitor demo data and a paid pooler tier. Each page also loads all of an agent's deals, which is fine at 30 deals but would need paging at a few thousand.

## If I had one more week

1. **Real login** (Supabase Auth), because role checks are only as good as knowing who the user is. Everything else is safer once that exists.
2. **Per-visitor demo data,** so reviewers don't step on each other's demo clock and resets.
3. **A Playwright test of the core flow in CI,** because the scripted browser run caught a bug the unit tests didn't.

## Smaller calls (where the spec was silent, I chose the simplest option)

- The "Under contract" number on the Brief counts deals in the Under Contract stage only, not later stages.
- Moving a deal's stage clears its next step; the move popup offers to set a new one.
- Unsnoozing doesn't count as work either. The spec lists snooze, hold and acknowledge; without unsnooze on that list, snoozing and then unsnoozing a deal would reset its stale clock.
- Closed and Dead deals are locked for edits. "Reopen as new lead" makes a new deal and leaves the old one untouched.
- Opening a deal marks it viewed (for "From Priya") without writing a history event, since viewing isn't a change.
- The Day-End Report's alert counts are "alerts now," because history doesn't keep past alert states.
- Reset demo works without logging in, so it's available from the first page if the demo gets into a bad state.
- A day with updates but no moves gets the sentence "Alex had 2 updates and no stage moves" instead of "No deal activity."
