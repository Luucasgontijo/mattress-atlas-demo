"""Turn reviewer verdicts into validation.json for the dashboard.

    python3 analysis/score.py

Precision: for each theme, the share of sampled matches a reviewer confirmed, taken from the
latest check made after that theme's rule last changed. Recall: on 30 answers labelled by a
reviewer who never saw the rules' output (round 2 "gold"), the share of reviewer themes the
rules also found. Round 1 was used to tune the rules and is kept only as a record."""
import json, os, collections, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from themes import THEMES

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
V = os.path.join(ROOT, "analysis", "validation")
def j(*p): return json.load(open(os.path.join(V, *p)))

# where each theme's final precision comes from (the check made after its last rule change)
SOURCE = {"spine": "round3/precision", "lifespan": "round3/precision",
          "buying": "round3/precision_b", "delivery": "round3/precision_b", "base": "round3/precision_b",
          "size": "round3/precision_c", "weight": "round3/precision_c"}
verdicts = {}
for part in ("round2/precision_part1", "round2/precision_part2", "round2/precision_part3",
             "round3/precision", "round3/precision_b", "round3/precision_c"):
    if not os.path.exists(os.path.join(V, part + "_verdicts.json")):
        continue
    sample = {p["id"]: p for p in j(part + ".json")["passages"]}
    for pid, v in j(part + "_verdicts.json")["passages"].items():
        tid = pid.split(":")[0]
        target = SOURCE.get(tid)
        if (target is None and part.startswith("round2")) or target == part:
            verdicts.setdefault(tid, []).append((v["v"], v.get("why", ""), sample[pid]["passage"]))

atlas = json.load(open(os.path.join(ROOT, "atlas.json")))
rule = {f"{r[0]}:{r[1]}": set(r[2]) for r in atlas["rows"]}
gold = {**j("round2", "gold_part1_labels.json"), **j("round2", "gold_part2_labels.json")}
tp, fp, fn = collections.Counter(), collections.Counter(), collections.Counter()
for k, g in gold.items():
    r, g = rule[k], set(g)
    for t in r & g: tp[t] += 1
    for t in r - g: fp[t] += 1
    for t in g - r: fn[t] += 1

themes = []
for t in THEMES:
    v = verdicts.get(t["id"], [])
    yes = sum(1 for x in v if x[0] == "yes")
    themes.append({"id": t["id"], "judged": len(v), "yes": yes, "no": sum(1 for x in v if x[0] == "no"),
                   "unclear": sum(1 for x in v if x[0] == "unclear"), "precision": round(yes / len(v), 3) if v else None,
                   "round": SOURCE.get(t["id"], "round2").split("/")[0],
                   "misses": [{"why": x[1], "passage": x[2][:220]} for x in v if x[0] != "yes"][:3],
                   "gold_tp": tp[t["id"]], "gold_fp": fp[t["id"]], "gold_fn": fn[t["id"]]})

def block(path, key):
    d = j(path + "_verdicts.json")[key]
    return {"judged": len(d), "yes": sum(1 for x in d.values() if x["v"] == "yes")}

T, F, N = sum(tp.values()), sum(fp.values()), sum(fn.values())
J = sum(t["judged"] for t in themes); Y = sum(t["yes"] for t in themes)
out = {
    "themes": themes,
    "passages": {"judged": J, "yes": Y, "precision": round(Y / J, 3)},
    "gold": {"answers": len(gold), "reviewer_themes": T + N, "rule_themes": T + F, "both": T,
             "precision": round(T / (T + F), 3), "recall": round(T / (T + N), 3)},
    "asks": block("round3/precision_b", "asks"),
    "brands": {**block("round4/brands", "passages"),
               "count": len({p["brand"] for p in j("round4/brands.json")["passages"]})},
    "tuning": {"round1_passages": 460, "round1_gold_answers": 30},
}
json.dump(out, open(os.path.join(ROOT, "validation.json"), "w"), indent=1, ensure_ascii=False)
print(json.dumps({k: v for k, v in out.items() if k != "themes"}, indent=1))
for t in themes:
    print(f"{t['id']:9} {t['yes']:2}/{t['judged']:2} {t['round']}  gold tp {t['gold_tp']} fp {t['gold_fp']} fn {t['gold_fn']}")
