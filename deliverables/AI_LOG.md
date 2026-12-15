# AI Log

## Tools I used

- **Claude (claude.ai chat):** I designed the product, then used Claude to put my design into `SPEC.md`, a build spec written for Claude Code. The seed-data approach was my idea (a random generator plus a separate checker); Claude wrote the two Python scripts in `scripts/seed-tools/`.
- **Claude Code (Claude Opus 5.5) in VS Code:** built the app from `SPEC.md`, following its milestone order: schema, seed loader, rules and tests, screens, actions, demo clock, phone layout, CI. In a second session it reviewed the app against the spec, fixed the gap it found, and helped me set up Supabase and Vercel.

## Three prompts that mattered

1. **Turning my design into a spec (Claude chat).** I described how every part of the product should work: the stages, the stale limits, the alerts, the manager's views, the demo clock, and the layout. I asked Claude to write it up as one spec a coding agent could build from top to bottom, with every decision made in advance. That's why `SPEC.md` has exact rules, colors, and test cases instead of open questions.
2. **"Read the spec md file and build the project."** Claude Code read `SPEC.md` and `CLAUDE.md` and built the milestones in order, checking each one (tests, type check, screenshots) before starting the next.
3. **"Is the entire project good and working and is everything built according to the spec?"** This made Claude Code check the whole app against the spec instead of assuming it was done: lint, type check, tests, a production build, and every page loaded as Daniel, Alex, and Priya. It found one rule gap (below) and showed that nothing had been pushed or deployed yet.

## Where the AI was wrong

- **The report sentence.** Claude's first Day-End Report said "No deal activity for Alex." on a day when Alex had acknowledged a flag and been handed a deal. The summary only counted moves, closes, new deals, and finished steps. A scripted browser run caught it. The fix says "Alex had 2 updates and no stage moves," and a test now covers it.
- **It followed the spec too literally.** My spec listed snoozing, holding, and acknowledging as "not work," but not unsnoozing. Claude built exactly that, so snoozing a deal and then unsnoozing it reset the stale clock: a loophole for hiding a cold deal. The review caught it; unsnoozing no longer counts as work, and a test fails if that ever changes.
- **It exposed part of a password.** While setting up Supabase, Claude ran a database check that failed and printed part of my database password in the error message. I deleted that Supabase project and created a new one with a new password, and Claude switched to checks that can't print secrets even when they fail.
- **Framework assumptions.** It started with Next.js settings (`cacheComponents`) that broke every page reading cookies, and its first styling let the operating system's dark mode tint the buttons. Both showed up in the first screenshots and were fixed.

## How I verified the work

- **63 Vitest tests** on the pure rules: stage moves and gates, staleness per stage, every alert type, snooze and hold, Eastern-time day boundaries (8:59 vs. 9:00, midnight, daylight saving), the "most urgent" sort, money formatting, the Day-End Report, conversion and time in stage, and loading the seed. GitHub Actions runs them on every push.
- **The seed checker** (`scripts/seed-tools/check_seed.py`): no rule errors, every test case present.
- **A scripted browser run** of the core flow against a real Postgres database, with a page reload between steps, plus screenshots of every screen on a computer and at 390px wide.
- **The live site,** after deploying: every page loads for each role, Alex gets a 404 on Daniel's deal, the keep-alive route rejects calls without the secret, and the numbers match the spec: "26 open deals · $4.5M · 9 need attention", "Monday, Dec 14 · 5 follow-ups today, 3 overdue, 1 closing this week", and the stage counts after seeding (New Lead 2, Evaluating 5, Offer Sent 5, Negotiating 4, Under Contract 3, Due Diligence 4, Closing 3, Closed 2, Dead 2).

## What I did without AI

I designed the whole product myself: how every function works, how the demo is supposed to work, and how the layout should look. That includes the investor-buyer stages with only two backward moves, a different stale limit for each stage with no dismiss button, Priya's views (Team Overview, Day-End Report, flags, the end-of-day note), and the list of what to cut. The AI turned those decisions into a spec and then into code; it didn't make them.

What I wouldn't trust AI to do on a team without review: handle secrets, or decide product rules. It printed part of a password during setup, and it built my spec exactly as written, even where the literal rule left a loophole.

## Full history

- **Claude chat (spec and seed scripts):** (https://claude.ai/share/d2d3e0e6-e0f4-4f34-919e-b8d0e6233f5b)

