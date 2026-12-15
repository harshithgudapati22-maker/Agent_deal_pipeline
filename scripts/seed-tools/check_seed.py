"""Closer seed checker: applies the agreed rules to seed data.

Independent of the generator, so the generator can't grade its own work.
"now" is assumed to be today 14:00 Eastern.

Rules:
  - Transitions: forward one step; back only negotiating->evaluating and
    due_diligence->negotiating; dead from any open stage; closed only from closing.
  - Stage gates: offer_sent+ needs offer price, ARV, repair; under_contract+ needs
    contract price and expected close date.
  - Staleness: calendar days since the deal's agent last worked on it > stage limit.
    Snoozing, holding and acknowledging a flag do not count as work. Paused on hold.
  - Alerts: overdue, due today, stale, no next step, closing date passed,
    unacknowledged manager flag. Snoozed alerts are hidden until the snooze ends.
"""
import json, sys, csv
from collections import Counter, defaultdict

NOW_MIN = 14 * 60
ORDER = ["new_lead", "evaluating", "offer_sent", "negotiating", "under_contract",
         "due_diligence", "closing"]
BACK_OK = {("negotiating", "evaluating"), ("due_diligence", "negotiating")}
NOT_WORK = {"alert_snoozed", "hold_on", "flag_acknowledged"}


def minutes(at):
    if at["day"] == 0:
        return NOW_MIN - at["minutes_ago"]
    h, m = map(int, at["time"].split(":"))
    return at["day"] * 1440 + h * 60 + m


def valid(frm, to):
    if to == "dead":
        return frm in ORDER
    if to == "closed":
        return frm == "closing"
    return (frm in ORDER and to in ORDER and
            (ORDER.index(to) == ORDER.index(frm) + 1 or (frm, to) in BACK_OK))


def analyze(d, props):
    limit = d["stale_limits_days"]
    errors, rows, tags_seen = [], [], Counter()
    hist = defaultdict(list)
    for h in d["history"]:
        hist[h["deal_id"]].append(h)
    for deal in d["deals"]:
        evs = hist[deal["id"]]
        times = [minutes(e["at"]) for e in evs]
        if times != sorted(times):
            errors.append(f"{deal['id']}: history not in time order")
        if max(times) > NOW_MIN:
            errors.append(f"{deal['id']}: event in the future")
        for e in evs:
            if e["type"] in ("next_step_set", "next_step_rescheduled") and e["due"]["day"] < e["at"]["day"]:
                errors.append(f"{deal['id']}: next step due before the day it was set")
        seen_steps = set()
        cur_stage = "new_lead"
        flag_t = None
        for e in evs:
            m = minutes(e["at"]) % 1440
            if not (8 * 60 <= m < 22 * 60):
                errors.append(f"{deal['id']}: event at night ({e['type']})")
            if e["type"] == "stage_change":
                cur_stage = e["to"]
            if e["type"] == "next_step_set":
                k = (e["actor"], e["at"]["day"], cur_stage)
                if k in seen_steps:
                    errors.append(f"{deal['id']}: next step set twice the same day")
                seen_steps.add(k)
            if e["type"] == "priority_flag":
                flag_t = minutes(e["at"])
            if e["type"] == "flag_acknowledged" and flag_t is not None and minutes(e["at"]) - flag_t < 15:
                errors.append(f"{deal['id']}: flag acknowledged too fast")
        if deal["priority_flag"] and deal["priority_flag"]["acknowledged"] != any(
                e["type"] == "flag_acknowledged" for e in evs):
            errors.append(f"{deal['id']}: flag acknowledged state does not match history")
        stage, entered, moved_back = None, None, False
        for e in evs:
            if e["type"] == "created":
                stage, entered = "new_lead", minutes(e["at"])
            if e["type"] == "stage_change":
                if e["from"] != stage:
                    errors.append(f"{deal['id']}: stage chain broken")
                if not valid(e["from"], e["to"]):
                    errors.append(f"{deal['id']}: invalid move {e['from']}->{e['to']}")
                if e["to"] == "dead" and not e.get("reason"):
                    errors.append(f"{deal['id']}: dead without reason")
                if e["to"] in ORDER and e["from"] in ORDER and ORDER.index(e["to"]) < ORDER.index(e["from"]):
                    moved_back = True
                stage, entered = e["to"], minutes(e["at"])
        if stage != deal["stage"]:
            errors.append(f"{deal['id']}: history ends in {stage}, deal says {deal['stage']}")
        p = props[deal["property_id"]]
        reached = {e["to"] for e in evs if e["type"] == "stage_change"}
        if reached & {"offer_sent", "negotiating", "under_contract", "due_diligence", "closing", "closed"}:
            if not (deal["offer_price"] and p["arv_estimate"] and p["repair_estimate"]):
                errors.append(f"{deal['id']}: offer gate fields missing")
        if reached & {"under_contract", "due_diligence", "closing", "closed"}:
            if not (deal["contract_price"] and deal["expected_close"]):
                errors.append(f"{deal['id']}: contract gate fields missing")

        tags, idle, in_stage = [], "", ""
        if deal["stage"] in ORDER:
            work = [e for e in evs if e["actor"] == deal["agent"] and e["type"] not in NOT_WORK]
            idle = -max(work, key=lambda e: minutes(e["at"]))["at"]["day"]
            in_stage = -min(0, entered // 1440)
            ns, hold, snz = deal["next_step"], deal["on_hold"], deal["snooze"]
            snoozed = snz and snz["until"]["day"] > 0
            if ns and ns["due"]["day"] < 0: tags.append("Overdue")
            if ns and ns["due"]["day"] == 0: tags.append("Due today")
            if not ns: tags.append("No next step")
            if not hold and idle > limit[deal["stage"]]: tags.append("Stale")
            if deal["expected_close"] and deal["expected_close"]["day"] < 0: tags.append("Closing date passed")
            if deal["priority_flag"] and not deal["priority_flag"]["acknowledged"]: tags.append("Manager flag")
            if snoozed:
                tags = [t + " (snoozed)" if t in ("Stale", "Overdue", "No next step") else t for t in tags]
            if hold: tags.append("On hold")
            if deal["expected_close"] and 0 <= deal["expected_close"]["day"] <= 7: tags.append("Closing this week")
            if ns and ns.get("assigned_by") == "priya": tags.append("Assigned by Priya")
            if deal["priority_flag"] and deal["priority_flag"]["acknowledged"]: tags.append("Flag acknowledged")
        if moved_back: tags.append("Moved back (history)")
        tags_seen.update(tags)
        value = deal["contract_price"] or deal["offer_price"] or int(p["list_price"])
        rows.append({"deal": deal["id"], "address": f"{p['address']}, {p['city']}",
                     "seller": deal["seller"]["name"], "stage": deal["stage"], "value": value,
                     "days_in_stage": in_stage, "days_since_work": idle,
                     "next_step": deal["next_step"]["text"] if deal["next_step"] else "",
                     "next_step_due_day": deal["next_step"]["due"]["day"] if deal["next_step"] else "",
                     "expected_close_day": deal["expected_close"]["day"] if deal["expected_close"] else "",
                     "dead_reason": deal["dead_reason"] or "",
                     "alert_tags": "; ".join(tags)})
    today = Counter()
    for h in d["history"]:
        if h["at"]["day"] == 0:
            today[h["type"] + ("->" + h["to"] if h.get("to") in ("closed", "dead") else "")] += 1
    return errors, rows, tags_seen, today


REQUIRED_TAGS = ["Overdue", "Due today", "No next step", "Stale", "Closing date passed",
                 "Manager flag", "On hold", "Closing this week", "Assigned by Priya",
                 "Flag acknowledged", "Moved back (history)"]
REQUIRED_TODAY = ["stage_change", "note", "next_step_done", "next_step_set"]


def coverage(d, props):
    """Return list of missing test cases (empty = full coverage)."""
    errors, rows, tags, today = analyze(d, props)
    missing = list(errors)
    stages = Counter(r["stage"] for r in rows)
    missing += [f"stage {s}" for s in ORDER + ["closed", "dead"] if not stages[s]]
    if stages["dead"] < 2: missing.append("fewer than 2 dead deals")
    missing += [f"tag {t}" for t in REQUIRED_TAGS if not tags[t]]
    if not any("(snoozed)" in t for t in tags): missing.append("tag snoozed")
    missing += [f"today {t}" for t in REQUIRED_TODAY if not today[t]]
    if not (today["stage_change->closed"] or today["stage_change->dead"]):
        missing.append("today closed or dead")
    if not any(h["type"] == "estimate_edit" and h["actor"] == "priya" for h in d["history"]):
        missing.append("priya estimate edit")
    if not any(h["type"] == "note" and h["actor"] == "priya" for h in d["history"]):
        missing.append("priya note")
    if not any(h["type"] == "next_step_rescheduled" for h in d["history"]):
        missing.append("rescheduled step")
    if len({n["day"] for n in d["eod_notes"]}) == 5:
        missing.append("a missing end-of-day note")
    if not any(minutes(h["at"]) % 1440 >= 17 * 60 for h in d["history"] if h["at"]["day"] != 0):
        missing.append("after-hours event")
    healthy = sum(1 for r in rows if r["stage"] in ORDER and not any(
        t in r["alert_tags"] for t in ("Overdue", "Stale", "No next step", "Closing date passed", "Due today")))
    if healthy < 8: missing.append(f"only {healthy} healthy open deals (want 8+)")
    problems = sum(1 for r in rows if "Overdue" in r["alert_tags"] or "Stale" in r["alert_tags"])
    if not 6 <= problems <= 14: missing.append(f"{problems} stale/overdue deals (want 6-14)")
    return missing


if __name__ == "__main__":
    d = json.load(open(sys.argv[1]))
    props = {p["id"]: p for p in json.load(open(sys.argv[2]))}
    errors, rows, tags, today = analyze(d, props)
    print("Rule errors:", errors or "none")
    print("Missing test cases:", coverage(d, props) or "none")
    print("Stages:", dict(Counter(r["stage"] for r in rows)))
    print("Tags:", dict(tags))
    print("Today:", dict(today))
    if len(sys.argv) > 3:
        with open(sys.argv[3], "w", newline="") as f:
            w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
            w.writeheader(); w.writerows(rows)
