# Instructions for Claude Code

Read `SPEC.md` first. It is the full build spec, and every product decision in it is final unless the user changes it.

- Build in the order of SPEC.md Section 14, and check each milestone before starting the next.
- Keep code readable: short functions, plain names, nothing clever. Business rules go in `src/lib/rules/` as pure functions that take `now` as an input.
- Every deal change writes a `deal_events` row in the same transaction. Never update or delete history.
- The server checks roles on every query and action.
- Get "now" only from `getNow()`. Use Eastern Time for every "today" and "5 PM" decision.
- Load demo data from `data/closer-seed.json`. Do not hand-write deals. The Python scripts in `scripts/seed-tools/` regenerate and check it.
- Don't add features that aren't in the spec. If something is unclear, choose the simplest option and add a line to `deliverables/DECISION_LOG.md`.
- Never commit `.env` files or secrets.
