# Closer

A deal pipeline for a real estate agent who buys houses for investors, and for his manager. It keeps the agent's 30 live deals from slipping, and lets the manager see the whole pipeline without a status meeting.

**Live URL:** https://agent-deal-pipeline.vercel.app
**Track:** 2, Agent Deal Pipeline
**Video walkthrough:** https://drive.google.com/file/d/18oAVggtBte4DwUiVml7nMOhLSSUofauG/view?usp=sharing
**Demo login:** none needed. Pick **Agent → Daniel** or **Manager → Priya** on the first page.

---

## The problem

Daniel works with investors. Homeowner leads come in, he evaluates the house, makes an offer, negotiates, gets it under contract, and closes it, or it falls apart. He tracks about 30 of these at once in a spreadsheet, texts, and sticky notes, so follow-ups get missed and deals go cold. His manager, Priya, has to ask him where everything stands.

## What I built

**As Daniel (Agent):**
1. Open the app and choose **Agent → Daniel**.
2. The **Daily Brief** shows what Priya asked for, what's due today, what needs attention, what's closing this week, and a few numbers.
3. **Action Queue** lists every deal that has slipped, grouped by problem: overdue, stale, no next step, closing date passed, or a manager flag. Each row has the button most likely to fix it.
4. **My Deals** shows every deal by stage as a board, or as a list with filters. Problem deals are red (urgent) or slate (gone cold).
5. Open any deal to move its stage, add a note, set the next step with a date, or edit the estimates. Every change is saved and shows up in the deal's history.

**As Priya (Manager):**
1. **Team Overview** shows counts and value by stage, stuck deals, her own requests and whether they were done, and conversion rates and average days per stage.
2. **Day-End Report** shows everything that happened on an agent's deals on any day, plus the agent's end-of-day note.
3. **Team Deals** lets her flag a deal, assign a next step, reassign a deal to another agent, or add a new deal for someone.

**Demo controls:** the **Demo** bubble (top-right on a computer, in the tab bar on a phone) moves the clock forward by an hour or a day, or jumps to 5 PM, so you can watch deals go stale and the workday end. **Reset demo** puts the data back to the start.

## Key decisions

The full list is in [deliverables/DECISION_LOG.md](deliverables/DECISION_LOG.md). The top three:

1. **The stages follow an investor buying a house,** not a listing agent selling one: New Lead → Evaluating → Offer Sent → Negotiating → Under Contract → Due Diligence → Closing, then Closed or Dead. Only two backward moves are allowed, and each needs a reason.
2. **"Stale" depends on the stage.** A new lead goes cold after 2 days without work; due diligence gets 7. Snoozing or holding a deal doesn't count as work, and alerts can't be dismissed, only fixed or snoozed with a reason.
3. **History is append-only.** Every change is written as an event that can't be edited, so Priya can answer "what happened on this deal?" without asking Daniel.

## How a deal goes stale

A deal is **stale** (shown gray, with a snowflake) when its agent hasn't worked on it for more than a set number of days. The limit depends on the stage, because some stages naturally move faster than others:

| Stage | Stale after more than | Why |
|---|---|---|
| New Lead | 2 days | A fresh lead cools fast; the seller should hear back quickly. |
| Evaluating | 5 days | Visiting the house and estimating repairs takes a few days. |
| Offer Sent | 3 days | A seller usually answers an offer within days; silence means follow up. |
| Negotiating | 3 days | Counteroffers lose momentum if nobody replies. |
| Under Contract | 5 days | Earnest money and paperwork need steady attention. |
| Due Diligence | 7 days | Inspection, title, and financing take about a week. |
| Closing | 3 days | The closing date is set; nothing should sit idle. |

**What counts as work:** anything the deal's own agent does on it, like a note, a stage move, a next step set or finished, or an edit. Snoozing, putting on hold, unsnoozing, and acknowledging a flag don't count, and neither does anything Priya does, so the clock can't be reset without real work.

**How days are counted:** calendar days in Eastern Time, weekends included, from the agent's last work. If the agent hasn't worked on the deal yet, the count starts from when it was created or reassigned to them. A deal on hold never goes stale, and Closed and Dead deals never do.

The rule is in [src/lib/rules/alerts.ts](src/lib/rules/alerts.ts), and its tests are in [tests/rules/alerts.test.ts](tests/rules/alerts.test.ts).

## Architecture

| Part | Choice | Why |
|---|---|---|
| App | Next.js (App Router) + TypeScript | One project for the screens and the server code. |
| UI | Tailwind CSS, shadcn/ui, Lucide icons, Source Sans 3 | Easy to give it our own look, and works well on a phone. |
| Database | Supabase Postgres + Drizzle ORM | Real persistence, simple typed queries. |
| Time | date-fns + @date-fns/tz | All "today" and "5 PM" logic runs in Eastern Time. |
| Tests | Vitest, run by GitHub Actions on every push | The rules are pure functions, so they're easy to test. |
| Hosting | Vercel (free) + Supabase (free) | **$0 a month** at this scale. A daily cron keeps the free database from pausing. |

All business rules (stage moves, staleness, alerts, sorting, reports) live in `src/lib/rules/` as pure functions that take "now" as an input. The full build spec is in [SPEC.md](SPEC.md).

## How the code is organized

Every file starts with a one-line comment saying what it does and which section of [SPEC.md](SPEC.md) it implements, so the spec doubles as a table of contents.

```
src/
  app/                    one folder per screen (Next.js routes)
    page.tsx                landing page (role picker)
    (agent)/                Daily Brief, Action Queue, My Deals
    (manager)/              Team Overview, Day-End Report, Team Deals
    deals/[id]/             the Deal page, shared by both roles
    api/keep-alive/         daily cron ping for the database
  components/
    layout/                 sidebar, phone tab bar, demo controls, page header
    deal/                   pieces used for ONE deal anywhere: stage badge, alert tags,
                            the ⋯ menu, and every action popup (actions/)
    deals/                  the My Deals / Team Deals screen: board, list, filters
    deal-page/              the Deal page only: header buttons, history, side panels
    brief/, overview/,      pieces used by one screen each
    report/, new-deal/
    ui/                     shadcn/ui building blocks (generated, not hand-written)
  lib/
    rules/                  the business rules. Pure functions, no database. Start here.
    screens/                gathers data for one screen: loads deals, applies the rules
    actions/                every change a user can make (Next.js Server Actions)
    db/                     database tables (schema.ts), connection, read queries
    seed/                   loads data/closer-seed.json for `db:seed` and Reset demo
    auth.ts                 who is signed in, and what they may see
    now.ts                  getNow(): the only clock (real time + demo offset)
    validation.ts           Zod schemas shared by the forms and the server
  proxy.ts                sends anyone without a login cookie to the landing page
tests/rules/              one test file per rule file
```

**How a change flows through it.** Say Daniel clicks **Done** on a next step:
1. A popup in `components/deal/actions/` calls `completeNextStep` in `lib/actions/deals.ts`.
2. The action checks who he is (`lib/auth.ts`), validates the input (`lib/validation.ts`), and gets the time from `getNow()`.
3. In one database transaction it updates the deal and appends a `deal_events` history row (`lib/actions/run.ts` holds this shared plumbing).
4. The pages refresh. Each page loads its data through `lib/screens/`, which runs the pure rules in `lib/rules/` (alerts, staleness, sorting) for the current time.

Agents only ever get their own deals: the filter is applied in the database query (`lib/db/queries.ts`), not by hiding things on screen.

## Running locally

You need Node.js 20 or newer and a Postgres database. A free Supabase project works.

```bash
git clone https://github.com/harshithgudapati22-maker/Agent_deal_pipeline.git
cd Agent_deal_pipeline
npm install
cp .env.example .env.local      # then fill in the values
npm run db:migrate              # create the tables
npm run db:seed                 # load the demo data
npm run dev                     # open http://localhost:3000
```

**Environment variables** (names only; values go in `.env.local` and in Vercel):
- `DATABASE_URL`: Supabase pooled connection string (port 6543)
- `DIRECT_URL`: Supabase direct connection string, used for migrations
- `CRON_SECRET`: any long random string; protects the daily keep-alive route

## Deploying

1. Create a free Supabase project. Copy its pooled (port 6543) and direct connection strings.
2. Put them in `.env.local` as `DATABASE_URL` and `DIRECT_URL`, then run `npm run db:migrate` and `npm run db:seed` once against Supabase.
3. Import the repo into Vercel. Add `DATABASE_URL`, `DIRECT_URL`, and `CRON_SECRET` as environment variables, then deploy.
4. `vercel.json` adds a daily cron that calls `/api/keep-alive`, so the free database doesn't pause. Vercel sends `CRON_SECRET` with the call automatically.

## Tests

```bash
npm test            # all rule tests (Vitest)
npm run typecheck   # TypeScript check
```

The tests cover stage moves and gates, staleness and alerts (including Eastern-time day boundaries, snooze, and hold), the "most urgent" sort, the demo clock, the day-end report, conversion rates, money and percent formatting, and loading the seed data.

## Demo data

- `data/properties.json`: the 30 synthetic properties from the challenge.
- `data/closer-seed.json`: Daniel's 30 deals with weeks of history, made by a **random** generator (no deal was written by hand). The script tried random seeds until a separate checker confirmed that every test case appears and no rule is broken. It kept seed 979.
- Times in the seed are relative ("3 days ago at 10:15"), so every reset rebuilds the dates from today and the demo never goes stale.

To regenerate (needs Python 3, no extra packages):

```bash
python3 scripts/seed-tools/generate_seed.py data/properties.json data/closer-seed.json
python3 scripts/seed-tools/check_seed.py data/closer-seed.json data/properties.json
```

## AI usage

See [deliverables/AI_LOG.md](deliverables/AI_LOG.md) and the exported AI interaction history linked there.

## Known limitations

- There's no real login. The role picker is for the demo, though the server still enforces what each role can see and do.
- The demo clock and Reset are shared by everyone using the site at the same time.
- Staleness counts weekends as normal days.
- Alex is a test agent with no deals of his own.
- _Add anything unfinished or fragile here before submitting._
