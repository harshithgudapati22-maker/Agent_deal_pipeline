"""Closer seed generator: random, rule-following deals from the 30 seed properties.

Nothing is scripted per deal. Every deal is drawn from the probabilities below.
The script tries random seeds in order and keeps the first one whose data passes
check_seed.coverage(), i.e. every agreed test case appears at least once.

Times are relative, so a reset rebuilds them from "today":
  {"day": -3, "time": "10:15"}   -> 3 calendar days ago, 10:15 Eastern
  {"day": 0, "minutes_ago": 45}  -> today, 45 minutes before the reset
Due dates and closing dates are {"day": N} (negative = past, 0 = today).

Usage: python3 generate_seed.py properties.json out.json
"""
import json, random, sys
from check_seed import coverage, NOW_MIN

ORDER = ["new_lead", "evaluating", "offer_sent", "negotiating", "under_contract",
         "due_diligence", "closing"]
LIMIT = {"new_lead": 2, "evaluating": 5, "offer_sent": 3, "negotiating": 3,
         "under_contract": 5, "due_diligence": 7, "closing": 3}

# ---- Probabilities (the only "design" in the data) ----
STAGE_WEIGHTS = {"new_lead": 5, "evaluating": 5, "offer_sent": 4, "negotiating": 3,
                 "under_contract": 4, "due_diligence": 3, "closing": 2, "closed": 2, "dead": 2}
P_BACK_NEGOTIATING = 0.15   # negotiating -> evaluating detour
P_BACK_DILIGENCE = 0.15     # due diligence -> negotiating detour
P_NO_NEXT_STEP = 0.08
P_PRIYA_ASSIGNS = 0.10
P_PRIYA_FLAG = 0.12
P_FLAG_ACKED = 0.5
P_PRIYA_NOTE = 0.10
P_PRIYA_EDIT = 0.07
P_HOLD = 0.06
P_SNOOZE_IF_IDLE = 0.3
P_RESCHEDULE = 0.10
P_NO_SOURCE = 0.10
P_EOD_NOTE = 0.8

NEXT_TEXT = {"new_lead": "Call seller to introduce and qualify",
             "evaluating": "Walkthrough and repair estimate",
             "offer_sent": "Follow up with seller on offer",
             "negotiating": "Respond to seller counter",
             "under_contract": "Confirm earnest money received",
             "due_diligence": "Review inspection report with investor",
             "closing": "Confirm settlement date with title"}
NOTES = ["Left voicemail for seller", "Seller still interested, wants to think",
         "Pulled comps, numbers look solid", "Seller asked about closing timeline",
         "Investor reviewed photos, likes it", "Texted seller, waiting on reply"]
DEAD_REASONS = {"early": ["No response", "Seller decided not to sell"],
                "offer": ["Price gap", "Seller took another offer"],
                "contract": ["Bad inspection", "Financing fell through", "Seller backed out"]}
HOLD_REASONS = ["Seller waiting on probate", "Seller traveling for a month",
                "Tenant lease ends next month"]
SNOOZE_REASONS = ["Seller traveling, back next week", "Waiting on investor decision"]
FLAG_NOTES = ["Investor wants an answer by Friday. Push this one.",
              "High value, give this priority.", "Seller called the office. Follow up today."]
PRIYA_NOTES = ["Seller called the office asking for you.", "Check the comps again before countering."]
EOD = ["Waiting on 2 sellers to reply.", "Sent two offers, title confirmed on one.",
       "Walked two properties in Fort Worth.", "Quiet day, caught up on follow-ups.",
       "Inspection moved to tomorrow."]
SELLERS = ["Rosa Delgado", "Marcus Bell", "Linh Nguyen", "Tom Whitaker", "Aisha Karim",
           "Gloria Vance", "Dev Patel", "Brenda Holt", "Samuel Ortiz", "Keisha Monroe",
           "Frank Lindqvist", "Nadia Haddad", "Curtis Boone", "Ellen Park", "Ray Castillo",
           "Joan Whitfield", "Omar Siddiqui", "Pat Kowalski", "Tanya Brooks", "Hector Ruiz",
           "Ivy Chen", "Walter Greene", "Maria Santos", "Leon Fischer", "Carla Mendes",
           "Bobby Tran", "Ruth Abernathy", "Andre Wallace", "Sun-Hee Kim", "George Pruitt"]


def stamp(t):
    """Absolute minutes (0 = today's midnight) -> relative time."""
    day = t // 1440
    if day >= 0:
        return {"day": 0, "minutes_ago": NOW_MIN - t}
    return {"day": day, "time": f"{(t % 1440) // 60:02d}:{t % 60:02d}"}


def work_hours(t, r):
    """Nudge a time into 8:00-19:59, moving forward only (keeps order)."""
    m = t % 1440
    if m < 8 * 60:
        return t - m + 9 * 60 + r.randint(0, 90)
    if m >= 20 * 60:
        return t - m + 1440 + 9 * 60 + r.randint(0, 90)
    return t


def offer_for(p, r):
    # Investor 70% rule, capped at 95% of asking, floored to $1,000.
    raw = min(0.7 * p["arv_estimate"] - p["repair_estimate"], 0.95 * p["list_price"])
    return int(raw * r.uniform(0.97, 1.0) // 1000 * 1000)


def make_deal(i, p, r):
    target = r.choices(list(STAGE_WEIGHTS), weights=STAGE_WEIGHTS.values())[0]
    died_from = r.choice(ORDER) if target == "dead" else None
    last_open = "closing" if target == "closed" else (died_from or target)
    path = ORDER[:ORDER.index(last_open) + 1]
    if "negotiating" in path[:-1] and r.random() < P_BACK_NEGOTIATING:
        k = path.index("negotiating")
        path = path[:k + 1] + ["evaluating", "offer_sent", "negotiating"] + path[k + 1:]
    if "due_diligence" in path[:-1] and r.random() < P_BACK_DILIGENCE:
        k = path.index("due_diligence")
        path = path[:k + 1] + ["negotiating", "under_contract", "due_diligence"] + path[k + 1:]
    if target in ("closed", "dead"):
        path.append(target)

    # Durations per stage (days); mostly within the limit, sometimes over.
    durs = [r.choice(range(0, LIMIT[s] + 3)) for s in path[:-1]]
    end_day = -r.randint(0, 9) if target not in ("closed", "dead") else -r.randint(0, 20)
    t = (end_day - sum(durs)) * 1440 + 9 * 60 + r.randint(0, 120)

    seller = SELLERS[i]
    first, last = seller.split(" ", 1)
    deal = {"id": f"D{i + 1:02d}", "property_id": p["id"], "agent": "daniel",
            "seller": {"name": seller, "phone": f"(555) 01{i:02d}-{r.randint(1000, 9999)}",
                       "email": f"{first.lower()}.{last.lower().replace(' ', '')}@example.com"},
            "lead_source": None if r.random() < P_NO_SOURCE else p["source"],
            "stage": target if target in ("closed", "dead") else path[-1],
            "offer_price": None, "contract_price": None, "expected_close": None,
            "next_step": None, "on_hold": None, "snooze": None, "priority_flag": None,
            "dead_reason": None, "property_overrides": {}}
    hist = []
    ev = lambda tt, typ, actor="daniel", **kw: hist.append(
        {"deal_id": deal["id"], "_t": tt, "actor": actor, "type": typ, **kw})

    ev(t, "created", body="Deal created", to="new_lead")
    for k, s in enumerate(path):
        if k > 0:
            t = work_hours(t + durs[k - 1] * 1440 + r.randint(30, 240), r)
            fields, reason = {}, None
            if s == "offer_sent" and not deal["offer_price"]:
                deal["offer_price"] = offer_for(p, r); fields["offer_price"] = deal["offer_price"]
            if s == "under_contract":
                base = deal["contract_price"] or (deal["offer_price"] + (p["list_price"] - deal["offer_price"]) * 0.3)
                if deal["contract_price"]:  # renegotiated after diligence
                    base *= r.uniform(0.95, 0.98)
                deal["contract_price"] = int(base // 1000 * 1000)
                deal["expected_close"] = t // 1440 + r.randint(20, 35)
                fields.update(contract_price=deal["contract_price"])
            if s in ORDER and path[k - 1] in ORDER and ORDER.index(s) < ORDER.index(path[k - 1]):
                reason = ("Seller disclosed new repairs; re-estimating" if s == "evaluating"
                          else "Inspection found issues; renegotiating price")
            if s == "dead":
                stage_group = ("early" if died_from in ("new_lead", "evaluating") else
                               "offer" if died_from in ("offer_sent", "negotiating") else "contract")
                reason = deal["dead_reason"] = r.choice(DEAD_REASONS[stage_group])
            ev(t, "stage_change", **{"from": path[k - 1], "to": s},
               **({"fields": fields} if fields else {}), **({"reason": reason} if reason else {}))
        if s in ("closed", "dead"):
            break
        if k < len(path) - 1 or target in ("closed", "dead"):
            t += r.randint(10, 60)
            ev(t, "next_step_set", body=NEXT_TEXT[s], due={"day": (t // 1440) + r.randint(1, 3)})
            if r.random() < 0.4:
                ev(t + r.randint(30, 300), "note", body=r.choice(NOTES))
            continue

        # ---- Current open stage ----
        entered_t = t
        t += r.randint(10, 60)
        days_in = -(entered_t // 1440)
        idle = min(days_in, r.choice(range(0, int(LIMIT[s] * 1.8) + 2)))
        work_t = max(t, -idle * 1440 + r.randint(9 * 60, 16 * 60) if idle else NOW_MIN - r.randint(10, 300))
        work_t = min(work_t, NOW_MIN - 5)
        if work_t > t + 60:
            ev(t, "next_step_set", body=NEXT_TEXT[s], due={"day": t // 1440 + 1})
            if r.random() < 0.5:
                ev(t + 30, "note", body=r.choice(NOTES))
        hold = r.random() < P_HOLD and s != "closing"
        if r.random() < P_NO_NEXT_STEP and not hold:
            ev(work_t, "next_step_done", body=NEXT_TEXT[s], skipped_next=True)
        else:
            due = (r.randint(3, 14) if hold else
                   r.choices([r.randint(-4, -1), 0, r.randint(1, 6)], weights=[2, 1.2, 6.8])[0])
            by = "priya" if r.random() < P_PRIYA_ASSIGNS else None
            set_day = (min(work_t + 600, NOW_MIN) if by else work_t) // 1440
            due = max(due, min(set_day, 0))  # a step can't be due before it was set
            if by:
                ev(work_t, "note", body=r.choice(NOTES))
                pt = min(work_t + r.randint(30, 600), NOW_MIN - 2)
                ev(pt, "next_step_set", actor="priya", body=NEXT_TEXT[s], due={"day": due},
                   assigned_by="priya")
            elif r.random() < P_RESCHEDULE:
                ev(work_t, "next_step_rescheduled", body=NEXT_TEXT[s], due={"day": due},
                   reason=r.choice(["Seller asked to push to next week", "Inspector rescheduled"]))
            else:
                ev(work_t, "next_step_set", body=NEXT_TEXT[s], due={"day": due})
            deal["next_step"] = {"text": NEXT_TEXT[s], "due": {"day": due}, "assigned_by": by}
        if hold:
            ht = min(entered_t + 1440, NOW_MIN - 3)
            deal["on_hold"] = {"reason": r.choice(HOLD_REASONS), "resume": {"day": deal["next_step"]["due"]["day"]}}
            ev(ht, "hold_on", body=deal["on_hold"]["reason"], resume=deal["on_hold"]["resume"])
        if not hold and idle > LIMIT[s] and r.random() < P_SNOOZE_IF_IDLE:
            st = min(work_t + 1440, NOW_MIN - 3)
            deal["snooze"] = {"until": {"day": r.randint(1, 4)}, "reason": r.choice(SNOOZE_REASONS)}
            ev(st, "alert_snoozed", body=deal["snooze"]["reason"], until=deal["snooze"]["until"])
        if r.random() < P_PRIYA_FLAG:
            ft = min(entered_t + r.randint(60, 3000), NOW_MIN - 1)
            acked = r.random() < P_FLAG_ACKED
            deal["priority_flag"] = {"note": r.choice(FLAG_NOTES), "flagged_at": None, "acknowledged": acked}
            ev(ft, "priority_flag", actor="priya", body=deal["priority_flag"]["note"])
            deal["_flag_t"] = ft
            if acked:
                ev(min(ft + r.randint(20, 600), NOW_MIN - 1), "flag_acknowledged")
        if r.random() < P_PRIYA_NOTE:
            ev(min(entered_t + r.randint(60, 2000), NOW_MIN - 1), "note", actor="priya",
               body=r.choice(PRIYA_NOTES), unread_by_agent=True)
        if r.random() < P_PRIYA_EDIT:
            new = int(p["arv_estimate"] * r.uniform(0.92, 0.97) // 1000 * 1000)
            ev(min(entered_t + r.randint(60, 2000), NOW_MIN - 1), "estimate_edit", actor="priya",
               field="arv_estimate", old=p["arv_estimate"], new=new)
            deal["property_overrides"]["arv_estimate"] = new
        # Closing dates relative to the current stage.
        if s == "under_contract": deal["expected_close"] = r.randint(3, 30)
        if s == "due_diligence": deal["expected_close"] = r.randint(2, 20)
        if s == "closing": deal["expected_close"] = r.randint(-2, 6)

    if target == "closed":
        deal["expected_close"] = t // 1440 if t >= 0 else t // 1440
    if isinstance(deal["expected_close"], int):
        deal["expected_close"] = {"day": min(deal["expected_close"], 0) if target == "closed"
                                  else deal["expected_close"]}

    # Shift the whole deal back if anything landed after "now" (keeps order intact).
    over = max(h["_t"] for h in hist) - (NOW_MIN - 1)
    if over > 0:
        days = over // 1440 + 1
        for h in hist:
            h["_t"] -= days * 1440
            for key in ("due", "resume", "until"):
                if key in h and h[key]["day"] and target in ("closed", "dead"):
                    h[key]["day"] -= days
    tidy(hist)
    if deal["priority_flag"]:
        deal["priority_flag"]["acknowledged"] = any(h["type"] == "flag_acknowledged" for h in hist)
    for h in hist:
        h["at"] = stamp(h.pop("_t"))
    if deal.get("_flag_t") is not None:
        deal["priority_flag"]["flagged_at"] = [h["at"] for h in hist if h["type"] == "priority_flag"][0]
        del deal["_flag_t"]
    return deal, hist


def tidy(hist):
    """Fix odd-looking timing without using any random numbers (keeps each seed's deals the same)."""
    for h in hist:
        m = h["_t"] % 1440
        if m < 8 * 60:                      # nobody works after midnight: move to 8:00 that morning
            h["_t"] += 8 * 60 - m + (m % 60)
        elif m >= 22 * 60:                  # late evening: pull back to 21:30
            h["_t"] -= m - (21 * 60 + 30)
    hist.sort(key=lambda h: h["_t"])
    flag = next((h for h in hist if h["type"] == "priority_flag"), None)
    ack = next((h for h in hist if h["type"] == "flag_acknowledged"), None)
    if flag and ack and ack["_t"] - flag["_t"] < 15:
        if (ack["_t"] - 45) % 1440 >= 8 * 60:
            flag["_t"] = ack["_t"] - 45      # the flag came 45 minutes before Daniel saw it
        elif flag["_t"] + 45 <= NOW_MIN - 1:
            ack["_t"] = flag["_t"] + 45      # or Daniel saw it 45 minutes later
        else:
            hist.remove(ack)                 # too recent to have been seen yet
    # Keep only the last next step an actor set on one day within one stage.
    stage, keep = "new_lead", {}
    for i, h in enumerate(sorted(hist, key=lambda h: h["_t"])):
        if h["type"] == "stage_change":
            stage = h["to"]
        if h["type"] == "next_step_set":
            keep[(h["actor"], h["_t"] // 1440, stage)] = id(h)
    stage, kept = "new_lead", []
    for h in sorted(hist, key=lambda h: h["_t"]):
        if h["type"] == "stage_change":
            stage = h["to"]
        if h["type"] == "next_step_set" and keep[(h["actor"], h["_t"] // 1440, stage)] != id(h):
            continue
        kept.append(h)
    hist[:] = kept


def generate(seed, props):
    r = random.Random(seed)
    deals, history = [], []
    for i, p in enumerate(props):
        deal, hist = make_deal(i, p, r)
        deals.append(deal); history.extend(hist)
    # One-off evening note so the "after hours" label shows (random deal, yesterday).
    eod = [{"agent": "daniel", "day": d, "at": {"day": d, "time": f"17:{r.randint(0, 40):02d}"},
            "body": r.choice(EOD)} for d in range(-5, 0) if r.random() < P_EOD_NOTE]
    for n, h in enumerate(history, 1):
        h["id"] = f"E{n:04d}"
    return {"_readme": __doc__.strip(), "random_seed": seed,
            "agents": [{"id": "daniel", "name": "Daniel", "role": "agent"},
                       {"id": "alex", "name": "Alex", "role": "agent", "label": "Alex (test agent)"},
                       {"id": "priya", "name": "Priya", "role": "manager"}],
            "stale_limits_days": LIMIT, "deals": deals, "history": history, "eod_notes": eod}


if __name__ == "__main__":
    props = json.load(open(sys.argv[1]))
    pmap = {p["id"]: p for p in props}
    for seed in range(1, 20000):
        data = generate(seed, props)
        if not coverage(data, pmap):
            json.dump(data, open(sys.argv[2], "w"), indent=2)
            print(f"Seed {seed} covers every test case ({seed - 1} earlier seeds did not).")
            break
    else:
        print("No seed found. Adjust probabilities.")
