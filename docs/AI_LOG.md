# AI Log

## Tools I used

- **Claude Code (Claude Opus 5.5) in VS Code:** built the app from `SPEC.md`, following its milestone order: schema, seed loader, rules and tests, screens, actions, demo clock, phone layout, CI. It also wrote and ran the browser scripts used to check the screens.
- _Add any other tools you used (for example, for writing the spec or the seed scripts)._

## Three prompts that mattered

1. **"Read the spec md file and build the project."** Claude Code read `SPEC.md` and `CLAUDE.md` and built the milestones in order, checking each one (tests, type check, screenshots) before starting the next.
2. _Your prompt that shaped the spec or the product (for example, how you decided the stages, the stale limits, or the alert rules)._
3. _Your prompt that shaped the demo data or the seed generator._

## Where the AI was wrong

- **The report sentence.** Claude's first Day-End Report said "No deal activity for Alex." on a day when Alex had acknowledged a flag and been handed a deal. The summary only counted moves, closes, new deals, and finished steps. A scripted browser run caught it. The fix says "Alex had 2 updates and no stage moves," and a test now covers it.
- **Its own test expectation.** In the same run, Claude expected Priya's flag to appear on Alex's report after the reassignment. The code was right and the test was wrong: the flag was set while the deal was still Daniel's, and the spec says events belong to the agent who had the deal *at the time*.
- **Framework assumptions.** It started with Next.js settings (`cacheComponents`) that broke every page reading cookies, and its first styling let the operating system's dark mode tint the buttons. Both showed up in the first screenshots and were fixed.

## How I verified the work

- **63 Vitest tests** on the pure rules: stage moves and gates, staleness per stage, every alert type, snooze and hold, Eastern-time day boundaries (8:59 vs. 9:00, 11:30 PM Eastern on the day before, daylight saving), the "most urgent" sort, money formatting, the Day-End Report, conversion and time in stage, and loading the seed (26 open deals, 9 needing attention, with the expected count of each alert).
- **The seed checker** (`scripts/seed-tools/check_seed.py`): no rule errors, every test case present.
- **A scripted browser run** of the core flow against a real Postgres database, with a page reload between steps: note, done, reschedule, stage move, hold on and off, Priya's flag and reassignment, Alex's acknowledgement, snooze, new deal (with the duplicate-address warning), end-of-day note, the demo clock, and Reset. It also checks that Daniel gets a 404 on a deal reassigned to Alex.
- **Screenshots** of every screen on a computer and at 390px wide, plus a script that checks no page scrolls sideways and that buttons on a phone are at least 44px tall.
- _Add the numbers you checked by hand (for example, the Brief subtitle and the conversion rates against the seed)._

## What I did without AI

_Your own words: which decisions in `SPEC.md` you made yourself, and what you would not trust AI to do on a team._

## Full history

_Link or path to your exported Claude Code history (for example, the session transcript `.jsonl` file)._
