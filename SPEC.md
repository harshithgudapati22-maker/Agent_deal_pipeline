# Closer: Build Spec

This is the full build spec for **Closer**, a deal pipeline app for a real estate agent who works with investors, and for his manager. It is written for Claude Code (or any developer) to build from, top to bottom.

Every product decision here was made on purpose. If something is not in this spec, do not add it. If something in this spec is unclear, pick the simplest reading, write the choice in `deliverables/DECISION_LOG.md`, and move on.

- Challenge: Track 2, Agent Deal Pipeline (`kudithipudi/intern-build-challenge`)
- Visual reference: the Closer mockup canvas (10 screens). Match its layout and colors.
- Seed data: `data/closer-seed.json` (already generated and checked)

---

## 0. Rules for whoever builds this

1. **Readable over clever.** Short functions, plain names, no abstractions "for later". A junior developer should follow any file in one read.
2. **All business rules are pure functions** in `src/lib/rules/`. They take plain data and a `now` value, and return plain data. No database calls, no `Date.now()` inside them. This is what makes them testable.
3. **One source of time.** The app gets "now" from `getNow()` only (Section 5.4). Never call `new Date()` for business logic anywhere else.
4. **Every change writes history.** Any action that changes a deal also inserts a `deal_events` row, in the same database transaction.
5. **History is append-only.** Never update or delete a `deal_events` row.
6. **The server checks permissions,** not the screen. Every query and action calls `getCurrentUser()` and checks the role.
7. **Build in the order of Section 14,** and deploy early (milestone 1), so hosting problems show up on day one, not at the end.
8. **Tests first for rules.** Write the Section 12 tests next to each rule as it is built.
9. Keep each file under about 250 lines. Split by screen or by rule, not by layer type.

---

## 1. The product in one page

**Users**
- **Daniel (Agent):** a real estate agent who finds homeowners who might sell, checks the house, and makes offers on behalf of investors. He has about 30 live deals. Today he tracks them in spreadsheets, texts, and sticky notes, and deals slip.
- **Priya (Manager):** Daniel's manager. She can't see where anything stands without asking him.
- **Alex (test agent):** a second agent with **no deals and no history**. He exists so reassigning deals can be shown working. On the landing page he is labeled "Alex (test agent)".

**Goal**
- Daniel opens Closer with coffee and knows his day in 30 seconds. Nothing slips quietly.
- Priya stops asking for status updates because the product already answers.

**Core flow (must work end to end)**
1. Daniel opens the Daily Brief and sees what's due, what's overdue, and what Priya asked for.
2. He opens a deal, moves it forward, adds a note, and sets the next step with a date. It persists.
3. Deals that need attention look different (red or slate cards) and show up in the Action Queue.
4. Priya opens Team Overview and sees counts and value by stage, and where deals are stuck.
5. Priya opens any deal and sees its full history without asking Daniel.

---

## 2. Roles and permissions

There is no password login. The landing page has two buttons, **Agent** and **Manager**.
- Agent asks which one: **Daniel** or **Alex (test agent)**.
- Manager goes straight to **Priya**.

The chosen user id is stored in an httpOnly cookie named `closer_user`. Middleware sends anyone without the cookie to the landing page.

| Can do | Agent (Daniel, Alex) | Manager (Priya) |
|---|---|---|
| See deals | Only deals assigned to them | All deals |
| Create a deal | Yes, always assigned to themselves | Yes, must pick **Assign to** (Daniel or Alex) |
| Move stage, add note, set or finish next step, hold, snooze, mark dead, edit estimates and numbers | On their own deals | On any deal |
| Flag a deal as priority | No | Yes |
| Acknowledge a flag | Yes, on their own deals | No |
| Reassign a deal | No | Yes (to Daniel or Alex) |
| Write the end-of-day note | Yes (their own) | No |
| Read the Day-End Report | No | Yes, for any agent and any date |
| Demo panel (time controls, reset) | Yes | Yes |

**Server rule:** every query for an agent adds `where deals.agent_id = currentUser.id`. A deal reassigned away from Daniel disappears from his views because the server stops returning it, not because the screen hides it. Requests for a deal the user may not see return 404.

**Log out**
- **Agent:** opens the end-of-day note popup with **Save note and log out** and **Log out without note**. Both clear the cookie and return to the landing page.
- **Manager:** clears the cookie and returns to the landing page.

---

## 3. Deal stages

### 3.1 The stages

| # | Stage (code value) | Label | Meaning |
|---|---|---|---|
| 1 | `new_lead` | New Lead | A homeowner might sell. Not contacted yet. |
| 2 | `evaluating` | Evaluating | Daniel is visiting the house, estimating repairs and ARV. |
| 3 | `offer_sent` | Offer Sent | Offer made, waiting for the seller's reply. |
| 4 | `negotiating` | Negotiating | Seller countered. Going back and forth. |
| 5 | `under_contract` | Under Contract | Both signed. Earnest money due. |
| 6 | `due_diligence` | Due Diligence | Inspection, title, financing. |
| 7 | `closing` | Closing | Cleared, closing date set. |
| ✓ | `closed` | Closed | Won. Final. |
| ✕ | `dead` | Dead | Fell apart. Final. Needs a reason. |

"Open" means any of stages 1 to 7.

### 3.2 Allowed moves (`canMove(from, to)`)

1. **Forward** one step at a time: `new_lead → evaluating → offer_sent → negotiating → under_contract → due_diligence → closing`.
2. **Back**, only these two moves, and a short reason is required:
   - `negotiating → evaluating` (new information about the house)
   - `due_diligence → negotiating` (inspection found problems, so the price is renegotiated)
3. **To Dead** from any open stage. A reason is required, chosen from this list: No response, Seller decided not to sell, Price gap, Seller took another offer, Bad inspection, Financing fell through, Seller backed out, Other (with text).
4. **To Closed** only from `closing`.
5. **Closed and Dead are final.** No moves out of them.
6. **Reopen as new lead** (Dead deals only): creates a **new** deal for the same property in `new_lead`, with `reopened_from_deal_id` set. The old deal and its history stay untouched.

The "Move stage" control only offers the moves allowed for the current stage.

### 3.3 Stage gates (`missingForMove(deal, property, to)`)

A move cannot be saved until these fields are filled. The Move popup asks for whatever is missing instead of showing a bare error.

| Moving to | Required |
|---|---|
| `offer_sent` | Offer price, ARV estimate, repair estimate |
| `under_contract` | Contract price, expected closing date |

When a deal goes `due_diligence → negotiating → under_contract` again, the popup asks for the **new** contract price (prefilled with the old one).

### 3.4 Stage badge

Each stage has a color (cool colors only) and progress dots. The badge appears on board columns, list rows, the Deal page, and the Daily Brief.

| Stage | Badge background | Badge text | Dots |
|---|---|---|---|
| New Lead | `#E3EEF9` | `#1F4E79` | ●○○○○○○ |
| Evaluating | `#D6E6F7` | `#164C80` | ●●○○○○○ |
| Offer Sent | `#D8F0EA` | `#0F5C4B` | ●●●○○○○ |
| Negotiating | `#E1E3F8` | `#2F3685` | ●●●●○○○ |
| Under Contract | `#ECE3F7` | `#56308A` | ●●●●●○○ |
| Due Diligence | `#EFE0F5` | `#6B2C80` | ●●●●●●○ |
| Closing | `#3E2A66` | `#FFFFFF` | ●●●●●●● |
| Closed | green, with ✓ | | |
| Dead | gray, with ✕, row faded | | |

**Never use red, orange, yellow, or mustard for stages.** Red and slate mean alerts, and mustard is the app accent.

---

## 4. Deal fields and "value"

### 4.1 Property fields (from `data/properties.json`)

Kept: `id, address, city, state, zip, property_type, beds, baths, sqft, year_built, lot_sqft, list_price, arv_estimate, repair_estimate, rent_estimate_monthly`.

Dropped on purpose:
- `status`: a market listing status that would confuse users next to the pipeline stage.
- `days_listed`: goes stale the day after it's entered.

The JSON's `source` becomes the deal's optional **lead source**.

- `list_price` is shown as **"Asking price (if known)"**.
- ARV, repair cost, and rent are **estimates**. Always show an "est." label, and let users edit them. Every edit writes history with the old and new value.

### 4.2 Deal value (`dealValue`)

`contract_price` if set, else `offer_price` if set, else `list_price` (labeled as asking price). Used for column totals, tiles, sort, and Priya's numbers.

---

## 5. Time rules

### 5.1 Time zone and days
- The business runs on **Eastern Time** (`America/New_York`). "Today," "overdue," and "5 PM" are all decided in Eastern.
- Store every timestamp as UTC (`timestamptz`). Store due dates, closing dates, hold resume dates, and snooze dates as plain `date` values (an Eastern calendar date).
- **All day counts are calendar days**, weekends included. "Days idle" = today's Eastern date minus the Eastern date of the last work event.
- Use `date-fns` and `@date-fns/tz` for every conversion. Put the helpers in `src/lib/rules/time.ts` (`todayET(now)`, `toDateET(ts)`, `daysBetween(a, b)`, `isAfterHours(ts)`, `workdayEnd(dateET)`).

### 5.2 Workday
- The workday is **9:00 AM to 5:00 PM Eastern.**
- The Day-End Report covers the **whole calendar day** (midnight to midnight), so nothing is lost.
- **5:00 PM is the deadline:** the report becomes "final" and the end-of-day note is due.
- Any event before 9:00 AM or after 5:00 PM gets an **"after hours"** label in the history and the report.

### 5.3 End-of-day note
- Agents write one note per workday (Monday to Friday) in the `eod_notes` table, unique per `(agent_id, work_date)`.
- **Soft gate:** Log out asks for it (Section 2).
- **Backstop:** after 5:00 PM on a workday with no note, the agent gets an **"End-of-day note missing"** alert at the top of the Action Queue. The next morning, the Daily Brief asks for yesterday's note first.
- In Priya's report the note has three states:
  1. **Written:** shown as a quote with its time.
  2. **Before 5 PM today:** "Note due at 5:00 PM" (gray).
  3. **After 5 PM, no note:** "Note missing" (red).

### 5.4 Demo clock
The reviewer needs to see deals go stale and the day end without waiting days.

- `getNow()` = real time + `demo_offset_minutes` (stored in the `app_settings` table, default 0). Every page and action reads "now" from `getNow()` once per request and passes it into the rules.
- Demo panel buttons: **+1 hour**, **+1 day**, **Jump to 5 PM** (today 5:00 PM Eastern; does nothing if already past it), and **Reset demo**.
- **Forward only.** There is no backward button, because going back would create history dated "in the future".
- Actions done while the clock is shifted are saved with the shifted time.
- When the offset is above 0, a thin **blue/gray** banner shows at the top of every page: "Demo time: Tue Dec 16, 5:10 PM · Reset". It is never red, orange, or yellow.
- The offset is shared by every visitor. That's an accepted trade-off; write it in the decision log. Reset fixes any mess.

---

## 6. Alerts and staleness

### 6.1 Stale limits (calendar days without work)

| Stage | Stale after more than |
|---|---|
| New Lead | 2 days |
| Evaluating | 5 days |
| Offer Sent | 3 days |
| Negotiating | 3 days |
| Under Contract | 5 days |
| Due Diligence | 7 days |
| Closing | 3 days |
| Closed, Dead, On Hold | never |

### 6.2 What counts as "work" (`lastWorkAt`)

- Work = any `deal_events` row by the **deal's assigned agent**, except `alert_snoozed`, `hold_on`, `hold_off`, and `flag_acknowledged`. (Snoozing or holding a deal is not working on it.)
- Priya's actions never reset the agent's stale clock.
- If the agent has no work events on the deal yet (Priya created it, or it was just reassigned), count from when the deal was **created** or **reassigned to this agent**, whichever is later.

### 6.3 The alerts (`getAlerts(deal, now)`)

Only open deals get alerts.

| Alert | Condition | Look |
|---|---|---|
| **Manager flag** | Priya flagged it and the agent hasn't acknowledged it | Mustard-tinted card |
| **Overdue** | Next step due date is before today | Red |
| **Closing date passed** | Expected closing date is before today and the deal isn't closed | Red |
| **Stale** | Not on hold, and days since work > stage limit | Slate |
| **No next step** | Open deal with no next step | Slate |

**Due today** (next step due today) and **Closing this week** (closing date within the next 7 days) are **tags**, not alerts. They have no card color.

**End-of-day note missing** is an agent-level alert (Section 5.3), not tied to a deal.

### 6.4 Snooze and hold
- **Snooze** (date and reason required) hides **Overdue, Stale, and No next step** on that deal until the snooze date. It never hides Manager flag or Closing date passed. Snoozed deals are listed in the "Snoozed" section of the Action Queue, with an **Unsnooze** button.
- **On hold** (reason and resume date required) pauses the stale clock entirely. The deal's next step is set to "Resume" on the resume date. **Take off hold** clears it.

### 6.5 No plain dismiss
An alert only goes away when the deal is fixed (a note, a next step, a stage move, a new closing date, an acknowledgement) or when it is snoozed with a reason. There is no dismiss button.

### 6.6 Worst alert and card color (`worstAlert`)

Order, worst first: **Manager flag, Overdue, Closing date passed, Stale, No next step.**

- The card or row color follows the deal's worst **unsnoozed** alert:
  - Red: `#FBE3E1` background, `#E8B4AE` border, `#8E2A21` text.
  - Slate: `#E6E9ED` background, **dashed** `#8C96A3` border, `#3E4752` text, snowflake icon.
  - Mustard tint: `#FBF4DE` background, `#E6D293` border, `#6E5410` text.
- Healthy cards are white.
- **Color is never the only signal.** Every colored card also has a text tag.

### 6.7 "Most urgent" sort (`sortMostUrgent`)

Order: 1) manager-flagged, 2) overdue (most days first), 3) due today, 4) closing within 7 days (soonest first), 5) stale (most days past the limit first), 6) everything else. Ties are broken by deal value, highest first.

---

## 7. Data model (Postgres via Drizzle)

Keep it this small. Column names are snake_case.

**agents**: `id text pk` ('daniel', 'alex', 'priya'), `name`, `role` ('agent' | 'manager'), `label` (nullable, e.g. "Alex (test agent)").

**properties**: `id text pk`, `address`, `city`, `state`, `zip`, `property_type`, `beds int null`, `baths numeric null`, `sqft int null`, `year_built int null`, `lot_sqft int null`, `list_price int null`, `arv_estimate int null`, `repair_estimate int null`, `rent_estimate_monthly int null`, `created_at`. New deals create new property rows with ids `P031`, `P032`, and so on.

**deals**:
- `id text pk` ('D01'…, new ones 'D31'…), `property_id fk`, `agent_id fk`
- `seller_name`, `seller_phone null`, `seller_email null` (at least one of phone or email), `lead_source null`
- `stage`, `stage_entered_at`, `offer_price null`, `contract_price null`, `expected_close_date date null`
- `next_step_text null`, `next_step_due date null`, `next_step_assigned_by null` (agent id when Priya assigned it)
- `on_hold bool`, `hold_reason null`, `hold_resume date null`
- `snooze_until date null`, `snooze_reason null`
- `flag_note null`, `flag_at null`, `flag_acknowledged_at null`
- `dead_reason null`, `reopened_from_deal_id null`
- `agent_assigned_at`, `agent_last_viewed_at null` (drives "From Priya")
- `created_at`, `created_by`

**deal_events** (append-only history): `id serial pk`, `deal_id fk`, `actor_id fk`, `type`, `at timestamptz`, `from_stage null`, `to_stage null`, `body null`, `reason null`, `field null`, `old_value null`, `new_value null`, `due_date date null`.

Event types: `created`, `stage_change`, `note`, `next_step_set`, `next_step_done`, `next_step_rescheduled`, `estimate_edit`, `field_edit`, `hold_on`, `hold_off`, `alert_snoozed`, `alert_unsnoozed`, `priority_flag`, `flag_acknowledged`, `reassigned`.

**eod_notes**: `id serial`, `agent_id`, `work_date date`, `body`, `created_at`, unique `(agent_id, work_date)`.

**app_settings**: `key text pk`, `value text`. Holds `demo_offset_minutes`.

---

## 8. Actions (Next.js Server Actions)

Every action does the same five things:
1. Get the user with `getCurrentUser()` and check permission.
2. Validate input with Zod. The same Zod schema is used in the form.
3. Run the rule check (`canMove`, `missingForMove`, and so on).
4. In one transaction, update the deal **and** insert the `deal_events` row(s), using `getNow()` for times.
5. Revalidate the affected pages.

| Action | Notes |
|---|---|
| `createDeal` | Creates the property and deal in `new_lead`. Requires address, city, state, 5-digit zip, property type, seller name, phone or email, and the first next step with a date. If an open deal already has the same address and zip, return a warning ("This address already has a deal. Open it instead?") unless `confirmDuplicate` is true. The manager must send `assignTo`. Events: `created` plus `next_step_set` (with `assigned_by` when Priya creates it). |
| `moveStage` | Checks `canMove` and the gates. A back move needs a reason; Dead needs a dead reason. It may include the next step (optional; skipping leaves "No next step"). Sets `stage_entered_at`. |
| `addNote` | Any text, 1 to 2,000 characters. |
| `setNextStep` | Text and date. The date can't be before today. Priya setting it marks it `assigned_by = 'priya'`. |
| `completeNextStep` | "Done". Then asks "What's next?": **Save next step** or **Skip for now** (which leaves "No next step"). |
| `rescheduleNextStep` | New date plus a required reason. |
| `editEstimate` / `editDealField` | ARV, repair, rent, asking price, offer price, contract price, closing date, seller contact. History keeps the old and new values. |
| `putOnHold` / `takeOffHold` | The reason and resume date are required to hold. |
| `snoozeAlerts` / `unsnooze` | Date (after today) plus a reason. |
| `flagDeal` (manager) | Note required. Replaces any existing flag. |
| `acknowledgeFlag` (agent) | Sets `flag_acknowledged_at`. |
| `reassignDeal` (manager) | Agent plus an optional reason. Sets `agent_assigned_at`. History: "Reassigned from Daniel to Alex by Priya." |
| `reopenAsNewLead` | Dead deals only (Section 3.2). |
| `writeEodNote` | For today (or yesterday if it's missing). |
| `markDealViewed` | Sets `agent_last_viewed_at` when the assigned agent opens the Deal page. |
| `login` / `logout` | Sets or clears the cookie. |
| `demoAdvance(minutes)` / `demoJumpTo5pm` / `demoReset` | Section 5.4 and Section 11. |

---

## 9. Screens

**Everywhere**
- A page title plus one short line under it on every page.
- Every row and card opens the Deal page when clicked.
- Every action happens in a small popup. A popup closes on success with a toast such as "Cleared: 2765 Walnut Dr". There is no Undo (history is the record).

### 9.1 Layout frame

**Computer**
- **Left sidebar**, charcoal `#2C2C2C`. From top to bottom:
  1. "Closer" in mustard `#D4AE33` and a collapse button
  2. Three tabs with Lucide icons and labels. The selected tab has a `#3D3D3D` background and a mustard left edge.
  3. Empty space
  4. Profile area: a blank profile picture, name, role. Clicking it opens a menu with **Log out**.
- The sidebar can be **resized** by dragging (200 to 320px) and **collapses to a 64px icon rail.** In the rail, the Action Queue count stays as a red dot with the number, and hovering an icon shows its name. Width and collapsed state are saved in `localStorage` (wrapped in try/catch).
- Reading pages (Daily Brief, Action Queue, Day-End Report) are centered and at most 900px wide. The Deal page and Team Overview are at most 1100px wide. Board and list pages (My Deals, Team Deals) use the full width, and the board scrolls sideways.
- **Demo bubble:** a translucent pill in the **top-right corner** that becomes solid on hover and focus. Page headers leave space on the right so the bubble never covers a control.
- **New Deal button:** a floating mustard button in the **bottom-right corner,** on deal pages only (My Deals, Team Deals).

**Phone (under 768px)**
- **Bottom tab bar** (charcoal) with three icons and labels, plus a gray **Demo** item behind a thin divider. Demo opens a bottom sheet.
- A small profile picture in the **top-right** opens the name and Log out.
- A round floating **+** button above the tab bar, on deal pages only.
- Popups fill almost the whole screen. Their header and footer stay fixed, and the middle scrolls.

**Tabs**

| Agent | Icon | Manager | Icon |
|---|---|---|---|
| Daily Brief (opens first) | Sun | Team Overview (opens first) | Bar chart |
| Action Queue (red count) | Bell | Day-End Report | File text |
| My Deals | Briefcase | Team Deals | Briefcase |

### 9.2 Landing page

1. "Closer" and one line: "Keeps every deal moving, and lets the manager see the pipeline without a status meeting."
2. Two cards:
   - **Agent:** Daniel, then Alex (test agent).
   - **Manager:** Priya.
3. A footer line: "Demo app. All data is synthetic. · Reset demo".

### 9.3 Daily Brief (agent home)

One column. Sections, in this order:

1. **Subtitle summary:** "Monday, Dec 14 · 5 follow-ups today, 3 overdue, 1 closing this week".
2. **From Priya:** hidden when empty. Shows Priya's flags, notes, assigned next steps, deals she created for this agent, and changes she made to this agent's deals, since `agent_last_viewed_at` for that deal (if the agent has never opened the deal, only the last 2 days). Flags stay until acknowledged. Buttons: **Acknowledge** (flags) or **Open** (everything else). If yesterday's end-of-day note is missing, a row for it comes first.
3. **Due today:** every next step due today. Each row shows the address, city, stage badge, the step, and the seller, with **Done** and **Reschedule** buttons (under the text on a phone).
4. **Needs attention:** clickable counts per alert type (each opens the Action Queue filtered to that type), the top 3 deals by Most urgent, and an "Open Action Queue →" link.
5. **Closing this week:** address, badge, and date with days left ("Sat, Dec 19 · in 5 days").
6. **Numbers:** four tiles (2×2 on a phone): Open deals, Pipeline value, Under contract (count and value), Closed this month (count and value).
7. **My pipeline chart:** one horizontal bar per open stage, split into healthy (`#B9B2A5`) and needs attention (`#C8554A`), with a label such as "4 · 2 need you". Clicking a bar opens My Deals filtered to that stage. Built with the shadcn/ui Chart (Recharts).

Empty sections show a short line ("Nothing due today", with a link to stale deals). From Priya is the only section that hides when empty.

### 9.4 Action Queue (agent)

- Title "Action Queue", subtitle "9 deals need you".
- Filter chips with counts: All, Manager flag, Overdue, Closing date passed, Stale, No next step.
- **Each deal appears once,** in the group of its worst alert, with its other tags listed on the row. Fixing the deal clears all of its tags.
- Groups, top to bottom:
  1. End-of-day note missing
  2. Manager flag
  3. Overdue
  4. Closing date passed
  5. Stale
  6. No next step
  7. **Snoozed (n)**: folded, with **Unsnooze** on each row
- Within a group: most days overdue or idle first, then highest value.
- Each row shows the address, city, stage badge, other tags, the reason in plain words, and buttons for its alert type:

| Alert | Buttons |
|---|---|
| Manager flag | Acknowledge, Open |
| Overdue | Done, Reschedule, Snooze |
| Closing date passed | Update closing date, Mark closed, Open |
| Stale | Add note, Set next step, Snooze |
| No next step | Set next step |
| End-of-day note missing | Write note |

  Plus the ⋯ quick-actions menu on every row.
- Reason text examples:
  - "“Respond to seller counter” was due Dec 12. 2 days overdue."
  - "No work for 6 days. Limit for Closing is 3."
  - "Closing date was Sat, Dec 12. Not closed yet."
- Empty state: "All clear. Nothing needs you right now." with a link to the Daily Brief.

### 9.5 My Deals (agent) and Team Deals (manager)

**Header:** title, then "26 open deals · $4.5M", and a **Board | List** toggle on the right. The app remembers the last view.

**Filter bar** (filters are kept in the URL query, so they're shared by both views and survive Back):
- Always visible:
  1. Search (address or seller)
  2. **Status:** Open (default), Closed, Dead, All
  3. **Alerts** (multi-select)
  4. **Sort:** Most urgent (default), Highest value, Longest in stage, Newest
- Under **More filters:** Stage, City, Property type, Value range (min and max).
- Active filters show as removable chips, plus **Clear all.**

**Board**
- One column per stage, each 252px wide. Closed and Dead columns appear only when Status includes them.
- Column header: the stage color square, the name, then "count · value" ("Offer Sent · 5 · $953k").
- A **card** has 5 lines:
  1. Address and alert tag
  2. City and seller
  3. Price and days in stage
  4. The next step and when it's due ("Follow up · due today", "1 day overdue")
  5. The ⋯ menu, top-right. On a computer it shows on hover; on a phone it's always visible.
- The card color follows Section 6.6. An empty column says "No deals".
- **Quick actions (⋯):**
  1. Add note
  2. Set next step
  3. Move stage (allowed moves only)
  4. Mark as dead (asks for a reason)
  5. Put on hold
  6. Snooze alert (only shown when the deal has an alert)
  7. Open deal

  Manager also gets **Reassign…** and **Flag as priority.**
- No drag and drop.
- Phone: a row of stage chips with counts; tap a chip to show that stage's cards.

**List**
- A table with a sticky header row and the same row colors as the cards. Click a header to sort; click a row to open the deal.
- Default columns:
  1. Stage badge
  2. Address and city
  3. Seller
  4. Price (deal value)
  5. Days in stage
  6. Alert tags
  7. Next step and due date
- Optional columns, under a **Columns** button: Property type, Beds/Baths, Sqft, Year built, ARV (est.), Repair (est.), Rent per month (est.).
- Phone: each row becomes a small card.

**Team Deals differences**
- The subtitle adds "· 2 agents".
- The **Agent** filter (All agents, Daniel, Alex) is in the always-visible filters.
- Cards show the agent's initial in the bottom-right corner, and the List has an **Agent** column by default.
- Quick actions include Reassign and Flag.
- The floating **+ New Deal** button opens the New Deal popup with **Assign to** as its first, required field.

### 9.6 Deal page (shared by both roles; route `/deals/[id]`)

- **Back link:** "← Back to My Deals" (or Team Deals). It returns with the same filters.
- **Header**, full width:
  - Address (h1), "City, ST zip", the stage badge with dots, alert tags, and the value ("$178,000 contract").
  - Buttons: **Move stage** (mustard, the main button), **Add note**, **Set next step**, and a ⋯ menu with Put on hold, Mark as dead, Snooze alert, plus Flag and Reassign for the manager.
- **Computer, two columns:**
  - **Left (wide):**
    1. **Next step box.** Red when overdue. Shows the step, the due date in plain words, and **Done** and **Reschedule**.
    2. **From Priya.** Only when the deal is flagged. Shows the note and **Acknowledge** (agent).
    3. **History.** A note box at the top; filter chips All, Notes, Stage changes; then events newest first. Each event has an initial circle (D, A, or P). Priya's circle is mustard-tinted. Each shows what happened, any detail, the time ("Today, 10:15 AM", "Dec 11, 7:40 PM · after hours"), and for edits, the old and new values.
  - **Right (narrow):**
    1. **Seller:** name, a tappable phone link, a tappable email link, and the lead source.
    2. **Deal numbers:** asking price, offer price, contract price, expected closing, then ARV, repair cost, and rent, each marked "est." with a pencil icon that edits it inline (Save or Cancel).
    3. **Stage progress:** a vertical list of the 7 stages. Finished stages show a ✓, the date, and the days spent there ("Evaluating · Dec 3 · 4 days"). The current stage is highlighted in mustard. Future stages are gray.
    4. **Property details:** folded by default. Type, beds, baths, sqft, year built, lot size.
- **Phone:** one column in this order: header, next step, From Priya, Seller, Deal numbers, Stage progress, Property details, History. The action buttons are fixed to the bottom of the screen.
- **Closed and Dead deals:** only **Add note** remains. Dead deals also show **Reopen as new lead.**
- Opening the page as the assigned agent calls `markDealViewed`.

### 9.7 New Deal popup

- A centered popup about 560px wide; on a phone it is near full screen. The header and footer stay fixed; the middle scrolls once the popup reaches about 85% of the screen height.
- Sections:
  0. **Assign to** (manager only, required)
  1. **Property:** address; city, state (dropdown, defaults to the last one used), and zip on one row; property type.
  2. **Seller:** name; phone and email side by side (at least one is required); lead source (optional, free text with suggestions from values already used).
  3. **First next step:** prefilled with "Call seller to introduce and qualify", due **tomorrow**.
  4. **Property details (optional),** folded: beds, baths, sqft, year built, lot size, asking price, ARV, repair cost, rent.
- **Checking input:**
  - Errors show when the user leaves a field or presses Save.
  - **Save is always clickable.** If something is missing, pressing it jumps to the first error.
  - The duplicate-address warning appears as soon as the address and zip are filled in.
  - Closing with unsaved input asks "Discard this deal?" (**Discard** or **Keep editing**).
- **After saving:** the popup closes, the new card is briefly highlighted, and a toast says "Deal created · Open".

### 9.8 Team Overview (manager home, max 1100px)

1. **Subtitle:** "26 open deals · $4.5M · 9 need attention".
2. **Stage tiles:** a row of 7, each with a stage-colored top border, the count, the value, a thin bar showing its share of total value, and "22% of value". Clicking a tile opens Team Deals filtered to that stage.
3. **Stuck deals:** a deal is stuck if it's stale or overdue (snoozed ones included, marked "snoozed by Daniel"), sorted by days past the limit. Columns: Deal, Agent, Stage, Why, Past limit. Shows the top 10, with **View all.**
4. Two boxes side by side, stacked on a phone:
   - **Your requests:** Priya's flags (Not acknowledged or Acknowledged) and her assigned steps (On time, Due today, n days overdue, or Done).
   - **Closing this week.**
5. **By agent:** a table with Agent, Open deals, Value, Need attention, and Today's end-of-day note (✓, Due at 5:00 PM, or Missing). Alex is included even with 0 deals.
6. **Deal flow**, with a time range of Last 30 days, Last 90 days, or All time (default):
   - **Conversion,** per step: "Offer Sent → Negotiating: 17 of 22 (77%) · 5 still in Offer Sent".
   - **Average days in stage,** next to the stale limit, highlighted when the average is over the limit (a bottleneck).

### 9.9 Day-End Report (manager)

- **Header:** "Day-End Report", then "Daniel · Monday, Dec 14 · Today so far (final at 5:00 PM)".
- **Controls:** an agent dropdown, ‹ date › arrows (clicking the date opens a calendar), and a **Today** button.
- **End-of-day note box:** one of the three states in Section 5.3.
- **Summary sentence:** "Daniel moved 3 deals forward, closed 1 ($101,000), added 1 new deal, and completed 1 next step. 5 steps are still due today."
- **Six number cards** (3×2 on a computer, 2×3 on a phone): New deals, Moved forward, Moved back, Closed (count and value), Died, Next steps (done vs. missed; before 5 PM say "still due").
- **Sections:**
  1. Stage moves
  2. Closed today
  3. Died today (with the stage it died in and the reason)
  4. Updates (notes, next steps set or rescheduled with reasons, estimate edits, holds, snoozes)
  5. Still open (next steps due that day and not done, and alert counts at the end of the day)
  6. Priya's flags (whether each was acknowledged)
- **Each row:** time, actor initial, deal (a link), what happened, and the "after hours" tag when it applies.
- Empty sections collapse to one line ("Died today · none"). Long sections show 5 rows plus "Show all 14".
- The report shows **everyone's** actions on the agent's deals, with who did each one.
- It is built from `deal_events` for the chosen agent's deals (by the deal's agent **at the time of the event**; reassignment events say where the deal went) between Eastern midnight and midnight.

---

## 10. Look and feel

| Token | Value |
|---|---|
| Page background | `#FBF8F1` (light beige) |
| Sidebar and phone tab bar | `#2C2C2C` (charcoal) |
| Selected tab | `#3D3D3D` background with a mustard left edge |
| Sidebar text | `#EDE8DE`; inactive `#BDB7AC` |
| Cards and panels | `#FFFFFF`, border `#E2DCCF`, 10–12px radius, no heavy shadows |
| Main text | `#2E2A24` (dark brown) |
| Secondary text | `#6B6255` |
| Accent (main buttons, selected tab, logo) | `#C9A227` mustard, with dark text on it; logo on charcoal `#D4AE33` |
| Secondary buttons | white with a `#A39A8A` border |
| Urgent (red) | Section 6.6 |
| Gone cold (slate) | Section 6.6 |
| Action Queue count | `#C0392B` with white text |
| Font | **Source Sans 3** via `next/font/google` |
| Sizes | Page title 28–30px, section title 16–17px, body 15px (16px on a phone) |
| Icons | **Lucide** |

- **Light mode only.**
- Comfortable spacing on the Brief, Queue, and Deal page; compact spacing in tables.
- Text contrast must be at least 4.5:1. Touch targets are at least 44px on a phone.
- Use one mustard (main) button per area at most.

### 10.1 Formatting (`src/lib/rules/format.ts`)

- **Exact money:** `$156,000` (Deal page, report sentences).
- **Short money:** `$156k`, `$4.5M`. **Cut, never round up:** 4,590,000 → `$4.5M`; 999,999 → `$999k`; 1,999,999 → `$1.9M`.
- **Percentages:** rounded **down** to whole numbers: 28/30 → 93%. Always shown with counts: "28 of 30 (93%)".
- **Times:** "Today, 10:15 AM", "Yesterday, 4:40 PM", "Mon, Dec 14" for older dates. Always Eastern.
- **Due dates:** "due today", "in 2 days", "tomorrow", "1 day overdue", "3 days overdue".

---

## 11. Seed data and Reset

Files:
- `data/properties.json`: the 30 properties from the challenge repo.
- `data/closer-seed.json`: the deals, history, and end-of-day notes. **The app loads this file.** It was made by `scripts/seed-tools/generate_seed.py` (random, seed **979**) and checked by `scripts/seed-tools/check_seed.py`. Nothing in it is scripted per deal.

**Relative times.** The seed stores times relative to "now", so the demo never goes stale:
- `{"day": -3, "time": "10:15"}` = 3 calendar days ago, 10:15 Eastern.
- `{"day": 0, "minutes_ago": 45}` = 45 minutes before the reset.
- `{"day": N}` on due, resume, snooze, and closing dates = today plus N days (Eastern date).

**Loader** (`src/lib/seed/load-seed.ts`), used by `npm run db:seed` and by **Reset demo**:
1. In one transaction, delete all deals, events, end-of-day notes, and properties; set `demo_offset_minutes = 0`.
2. Insert the agents (from `agents`) and the 30 properties. Apply each deal's `property_overrides` (for example, an ARV that Priya edited).
3. Insert the deals, turning relative dates into real ones using the **real** time now.
4. Insert the history events with their real times. Event `type` values match Section 7. Map the seed fields like this:
   - `actor` → `actor_id`; `at` → `at`
   - `from` / `to` → `from_stage` / `to_stage`
   - `body`, `reason` → same names
   - `due` → `due_date`
   - `field` / `old` / `new` → `field` / `old_value` / `new_value`
   - `fields` (on a stage change, e.g. `offer_price`, `contract_price`) → `body` as a short line ("Offer $176,000")
   - `resume`, `until` → `due_date`
   - `assigned_by: "priya"` → set `deals.next_step_assigned_by` when it's the deal's current step
   - `unread_by_agent` and `skipped_next` are hints only; ignore them. "From Priya" works from `agent_last_viewed_at` (leave it empty after a reset, so Priya's recent items show).

   Set `stage_entered_at` to the time of the deal's last stage change (or its creation), and `agent_assigned_at` to the time it was created.
5. Insert the end-of-day notes.

**What seed 979 contains** (Daniel's 30 deals; Alex has none):
- Stages: New Lead 2, Evaluating 5, Offer Sent 5, Negotiating 4, Under Contract 3, Due Diligence 4, Closing 3, Closed 2, Dead 2.
- Every alert type, snoozed and on-hold deals, flags both acknowledged and not, steps assigned by Priya, estimate edits, back moves, after-hours events, one missing end-of-day note, and activity "today" for the report.

**To regenerate** (only if the rules change), run from the repo root:
```bash
python3 scripts/seed-tools/generate_seed.py data/properties.json data/closer-seed.json
python3 scripts/seed-tools/check_seed.py data/closer-seed.json data/properties.json
```
The generator tries seeds in order and keeps the first one where the checker finds every test case and no rule errors.

---

## 12. Tests (Vitest), required

Every rule gets a test file in `tests/rules/`. Fix "now" in every test. Do not depend on the real clock.

**Stages (`stages.test.ts`)**
- Forward one step: allowed. Skipping a stage (`new_lead → offer_sent`): refused.
- `negotiating → evaluating` and `due_diligence → negotiating`: allowed. Any other back move: refused.
- Dead from every open stage: allowed. Dead without a reason: refused.
- Closed only from `closing`. Nothing moves out of Closed or Dead.
- Gates: `→ offer_sent` without an offer price, ARV, or repair estimate lists exactly the missing fields. `→ under_contract` without a contract price or closing date does the same.

**Staleness and alerts (`alerts.test.ts`)**
- New Lead, last work 2 days ago: not stale. 3 days ago: stale (limit 2, calendar days).
- Last work yesterday at 11:59 PM Eastern and now today at 12:01 AM: 1 day, not 0 (calendar days in Eastern, not 24-hour periods).
- Priya's note yesterday does not reset Daniel's stale clock.
- Snoozing, holding, or acknowledging doesn't count as work.
- On hold for 12 days: not stale.
- A deal Priya created 3 days ago that Daniel never touched: stale (counted from creation).
- Snoozed: Overdue, Stale, and No next step are hidden; Manager flag and Closing date passed are not. On the snooze date itself, alerts return.
- Next step due yesterday: Overdue. Due today: a "Due today" tag, not Overdue.
- Closing date yesterday and not closed: Closing date passed. A closed deal: no alerts.
- `worstAlert` order, and the card color picked from it.

**Sort and value (`priority.test.ts`)**
- `sortMostUrgent` order with ties broken by value. `dealValue` picks contract, then offer, then list price.

**Time and the demo clock (`time.test.ts`)**
- `todayET` around midnight Eastern, including a daylight-saving change.
- `isAfterHours` at 8:59, 9:00, 16:59, 17:00.
- `getNow` adds the offset. The offset can't go down. Jump to 5 PM after 5 PM does nothing.

**Report and flow (`report.test.ts`, `flow.test.ts`)**
- The report puts events into the right Eastern day and counts forward and back moves, closes, deaths, and steps done vs. missed.
- The end-of-day note state is "due" before 5 PM, "missing" after 5 PM, and "written" when a note exists.
- Conversion counts a deal once even if it went back and forth, counts Dead as not converted, and lists "still in stage" separately.
- Average days in stage adds up repeat visits, with days rounded down.

**Formatting (`format.test.ts`)**
- The money truncation cases above. Percent rounding down. Relative due text.

**Seed (`seed.test.ts`)**
- Loading `data/closer-seed.json` at a fixed "now" gives: 26 open deals, 9 deals needing attention, and Overdue 3 · Closing date passed 2 · Stale 2 · No next step 1 · Manager flag 1.

**Optional stretch: Playwright**
- One end-to-end test against the deployed URL: log in as Daniel, open a deal, add a note, set a next step, reload, and check that both are still there.

Commands: `npm test` runs Vitest. **GitHub Actions** runs `npm run typecheck && npm test` on every push.

---

## 13. Tech stack and project structure

| Need | Choice |
|---|---|
| Framework | Next.js (App Router) + TypeScript (strict) |
| Styling | Tailwind CSS |
| UI parts | shadcn/ui (Dialog, Sheet, DropdownMenu, Popover, Calendar, ToggleGroup, Table, Sonner toasts, Tooltip, Chart) |
| Icons | lucide-react |
| Font | Source Sans 3 via `next/font/google` |
| Forms | React Hook Form + Zod |
| Database | Supabase Postgres |
| Database access | Drizzle ORM + `postgres` driver; migrations with drizzle-kit |
| Time | date-fns + @date-fns/tz |
| Charts | shadcn/ui Chart (Recharts), Daily Brief only |
| Tests | Vitest (+ Playwright as a stretch goal) |
| Hosting | Vercel (Hobby, free) |
| CI | GitHub Actions |

```
src/
  app/
    page.tsx                      landing
    (agent)/brief/page.tsx
    (agent)/queue/page.tsx
    (agent)/deals/page.tsx        My Deals (board/list via ?view=)
    (manager)/overview/page.tsx
    (manager)/report/page.tsx
    (manager)/team-deals/page.tsx
    deals/[id]/page.tsx           Deal page (both roles)
    api/keep-alive/route.ts       daily cron ping
  components/                     layout (Sidebar, TabBar, DemoBubble), deal (DealCard, StageBadge, AlertTag, popups), ui (shadcn)
  lib/
    rules/                        stages.ts, alerts.ts, priority.ts, time.ts, format.ts, report.ts, flow.ts   (pure)
    db/                           schema.ts, client.ts, queries.ts
    actions/                      session.ts, deals.ts, manager.ts, eod.ts, demo.ts
    seed/load-seed.ts
  middleware.ts                   cookie check
tests/rules/*.test.ts
data/properties.json, data/closer-seed.json
scripts/seed-tools/generate_seed.py, check_seed.py
deliverables/AI_LOG.md, deliverables/DECISION_LOG.md
```

**package.json scripts:** `dev`, `build`, `start`, `lint`, `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `db:generate`, `db:migrate`, `db:seed` (`tsx src/lib/seed/run.ts`).

---

## 14. Build order (milestones)

Check each milestone before starting the next.

1. **Deploy a skeleton.** Next.js app on Vercel and the Supabase project created, environment variables set, a page that reads one row from the database. *Check: the live URL works.*
2. **Schema and seed.** Drizzle schema, migration, the seed loader, `npm run db:seed`. *Check: 30 deals and their history in the database.*
3. **Rules and tests.** All of `src/lib/rules/` with the Section 12 tests passing.
4. **Session and roles.** Landing page, cookie, middleware, `getCurrentUser`, the permission filter. *Check: Alex sees no deals, and Daniel can't open Alex's deal URL.*
5. **Layout frame.** Sidebar (resizable and collapsible), phone tab bar, Demo bubble, page header.
6. **Agent screens.** Daily Brief, Action Queue, My Deals (Board, then List), with the popups and quick actions.
7. **Deal page and every action** in Section 8. *Check: the core flow survives a page refresh.*
8. **New Deal popup.**
9. **Manager screens.** Team Overview, Day-End Report, Team Deals, flag, reassign, assign on create.
10. **Demo clock, end-of-day note,** log-out popup, the "End-of-day note missing" alert.
11. **Phone pass:** every screen at 390px wide.
12. **Finish:** GitHub Actions, the Vercel daily cron for keep-alive, README, AI log, decision log, video.
13. **Stretch:** the Playwright test.

---

## 15. Hosting and environment

- **Vercel** for the app and **Supabase** for Postgres, both on free plans. Cost at this scale: **$0 a month.**
- **Environment variables (names only, never commit values):**
  - `DATABASE_URL`: Supabase's **pooled** connection (port 6543), with `prepare: false` in the `postgres` client. Used by the app.
  - `DIRECT_URL`: the direct connection, used only by drizzle-kit migrations.
  - `CRON_SECRET`: protects `/api/keep-alive`.
- **Keep-alive:** free Supabase projects pause after 7 days without activity. Add a Vercel cron in `vercel.json` that calls `/api/keep-alive` **once a day**. The route checks `CRON_SECRET` and runs `select 1`. Write this in the decision log.
- **What breaks first at 1,000 users:** the shared demo clock and Reset (everyone shares one dataset) and the free database connection limits. Mention both in the decision log.

---

## 16. Out of scope (do not build)

Real login and passwords, email or push notifications, dark mode, drag and drop, custom tags, the long-term performance report, AI-drafted messages or an AI assistant, a "Shuffle demo data" button, Undo, a calendar view, a separate client/seller list, per-visitor demo data, weekend rules for staleness, more than one manager.

---

## 17. Assumptions (copy into the decision log)

1. Daniel works for investors and **buys** (makes offers to homeowners). He doesn't list houses for sale.
2. Staleness uses calendar days, weekends included. End-of-day notes are only expected Monday to Friday.
3. Everyone works in Eastern Time.
4. "Value" = contract price, else offer price, else asking price.
5. ARV, repair, and rent are estimates and can be edited by both roles.
6. One manager. Alex is a test agent with no deals.
7. Offers in the seed follow the investor "70% rule" (70% of ARV minus repairs), capped at 95% of the asking price.
8. No real authentication; the role picker is for the demo. The server still enforces roles.
9. The demo clock is shared by everyone.

---

## 18. Submission checklist (from the challenge repo)

**The floor**
- [ ] A deployed URL that works when clicked (no login wall; the role picker is open).
- [ ] The core flow works end to end (Section 1).
- [ ] Real persistence: data survives a refresh and a redeploy.
- [ ] A usable mobile layout.
- [ ] Tests for the stage-transition and staleness rules.
- [ ] A public repo with a README a stranger can follow.
- [ ] AI interaction history, plus `deliverables/AI_LOG.md` (one page).
- [ ] `deliverables/DECISION_LOG.md` (one page: five decisions, including product, technical, and hosting decisions).
- [ ] A 3 to 5 minute video.

**Send in one message:** name, email, resume or LinkedIn; Track 2 Agent Deal Pipeline; deployed URL; repo URL; video URL; AI history exports; start and end time of the 24 hours (with time zone) and hours actually worked.

**Video outline**
1. The user and the problem (30 seconds).
2. The core flow live: Daniel's Daily Brief, then fix an alert, then Priya's Team Overview, then the Deal history.
3. A demo moment: Priya reassigns a deal to Alex; log in as Alex and it's there, with the history line.
4. Advance the clock to 5 PM, and show the stale alert and the end-of-day note going missing.
5. One decision you're proud of, one thing you cut.
6. One place the AI was wrong (for example, the seed checker found off-by-one stale days, snoozing that reset the stale clock, and a step due before it was set).
7. What you'd build next.
