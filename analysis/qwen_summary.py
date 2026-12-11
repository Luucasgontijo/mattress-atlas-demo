"""Summarise the independent Qwen pass into qwen.json for the dashboard.

    python3 analysis/qwen_summary.py

Each subject Qwen named is checked against the 23 theme rules. Subjects no theme matches
are counted (once per answer) and listed, so a reader can see what the list might miss."""
import json, os, re, sys, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from themes import THEMES
from textkit import compile_any

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
RX = {t["id"]: compile_any(tuple(t["patterns"])) for t in THEMES}
# Short words Qwen uses for a theme that the passage rules would only catch in a sentence.
ALIASES = {
    "position": r"position", "firmness": r"firm|soft|feel|bounce|responsive", "materials": r"material|foam|latex|coil|hybrid|spring|construction|layer|mattress type",
    "weight": r"weight|heavy|heavier|body type", "price": r"price|cost|budget|value|afford", "pain": r"pain|ache|health|medical", "pressure": r"pressure", "spine": r"spine|spinal|alignment|support",
    "heat": r"heat|cool|temperature|hot|breath", "partner": r"partner|couple|motion", "edge": r"edge", "lifespan": r"durab|lifespan|sag|replace|longevity|wear",
    "trial": r"trial|return|warrant|refund", "safety": r"certif|chemical|toxic|off-?gas|organic|fiberglass|flame", "size": r"size|dimension",
    "base": r"base|frame|foundation|box spring|slat", "breakin": r"break-?in|adjust", "toppers": r"topper|protector|cleaning|rotat|flip|care|maintenance",
    "trust": r"review|rating|test|trust|conflicts? of interest|financial|independen|disclos|editorial|bias|affiliate|sponsor|survey|feedback|satisfaction|ranking", "buying": r"store|online|shop|sale|deal|discount|buy|retail|purchas", "delivery": r"deliver|unbox|setup|set-up|shipping|expan",
    "age": r"age|senior|elder|older", "allergy": r"allerg|dust|mold|hygien|bed ?bug",
}
ARX = {k: re.compile(v, re.I) for k, v in ALIASES.items()}

def theme_of(subject):
    for t in THEMES:
        if RX[t["id"]].search(subject) or ARX[t["id"]].search(subject):
            return t["id"]
    return None

def main():
    path = os.path.join(ROOT, "analysis", "qwen_subjects.jsonl")
    seen = {}
    for line in open(path):
        d = json.loads(line)
        seen[(d["q"], d["e"])] = d["subjects"]
    mentions = covered = 0
    outside = collections.Counter()
    for subs in seen.values():
        per_answer = set()
        for s in subs:
            s = re.sub(r"\s+", " ", s.lower().strip(" .-"))
            if not s:
                continue
            mentions += 1
            if theme_of(s):
                covered += 1
            else:
                per_answer.add(s)
        outside.update(per_answer)
    out = {
        "answers": len(seen), "mentions": mentions, "covered": covered,
        "uncovered": outside.most_common(40),
    }
    out["summary"] = (f"Qwen 2.5 7B, run locally, named the buying subjects of {len(seen):,} answers without seeing the theme list. "
                      f"{round(100 * covered / max(1, mentions))}% of the {mentions:,} subjects it named fall under one of the 23 themes. "
                      "The most frequent subjects outside the list, with the number of answers:")
    json.dump(out, open(os.path.join(ROOT, "qwen.json"), "w"), indent=1, ensure_ascii=False)
    print(out["summary"])
    for s, n in out["uncovered"][:30]:
        print(f"  {n:4}  {s}")

if __name__ == "__main__":
    main()
