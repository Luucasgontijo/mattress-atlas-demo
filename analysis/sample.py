"""Draw a fresh validation sample (fixed seed) from atlas.json / evidence.json and the raw answers.

    python3 analysis/sample.py /path/to/casper-ai-answers-dataset <seed> <out folder> [answers to exclude.json]

Round 1 (seed 2026) was used to find and fix weak rules. Round 2 (seed 7) is a fresh draw,
after the fixes, and is the one reported on the site. Reviewers write *_verdicts.json / *_labels.json."""
import json, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from textkit import load, clean, strip_cards
from themes import THEMES

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
folder, seed, OUT = sys.argv[1], int(sys.argv[2]), sys.argv[3]
exclude = set(json.load(open(sys.argv[4]))) if len(sys.argv) > 4 else set()
os.makedirs(OUT, exist_ok=True)
atlas = json.load(open(os.path.join(ROOT, "atlas.json")))
ev = json.load(open(os.path.join(ROOT, "evidence.json")))
Q = atlas["questions"]
rows = atlas["rows"]
rng = random.Random(seed)

passages = []
for t in THEMES:
    have = [r for r in rows if t["id"] in r[2]]
    for r in rng.sample(have, min(20, len(have))):
        passages.append({"id": f"{t['id']}:{r[0]}:{r[1]}", "theme": t["name"], "definition": t["plain"],
                         "question": Q[r[0]][0], "passage": ev[r[0] + "|" + r[1]][t["id"]]})
asks = [{"id": f"ask:{r[0]}:{r[1]}", "question": Q[r[0]][0], "items": ev[r[0] + "|" + r[1]]["ask"]}
        for r in rng.sample([r for r in rows if r[6]], 40)]
casper = [{"id": f"casper:{r[0]}:{r[1]}", "question": Q[r[0]][0], "passage": ev[r[0] + "|" + r[1]]["b:Casper"]}
          for r in rng.sample([r for r in rows if "Casper" in r[4]], 20)]
third = len(passages) // 3
for i, part in enumerate([passages[:third], passages[third:2 * third], passages[2 * third:]], 1):
    extra = {"asks": asks, "casper": casper} if i == 3 else {}
    json.dump({"passages": part, **extra}, open(os.path.join(OUT, f"precision_part{i}.json"), "w"), indent=1, ensure_ascii=False)

text = {(a["question_id"], {"ChatGPT": "c", "Google AI Overview": "g"}[a["engine"]]): strip_cards(clean(a["answer_text"]))
        for a in load(folder, "answers.csv") if a["answer_present"] == "yes"}
pool = [r for r in rows if f"{r[0]}:{r[1]}" not in exclude]
gold = [{"id": f"{r[0]}:{r[1]}", "question": Q[r[0]][0], "engine": r[1], "answer": text[(r[0], r[1])][:9000]} for r in rng.sample(pool, 30)]
themes = [{"id": t["id"], "name": t["name"], "definition": t["plain"]} for t in THEMES]
for i, part in enumerate([gold[:15], gold[15:]], 1):
    json.dump({"themes": themes, "answers": part}, open(os.path.join(OUT, f"gold_part{i}.json"), "w"), indent=1, ensure_ascii=False)
print(len(passages), "passages,", len(asks), "asks,", len(casper), "casper,", len(gold), "answers")
