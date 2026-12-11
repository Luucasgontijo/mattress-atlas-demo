"""Draw a brand-name check: 2 random answers for each of the 20 brands named most, with the
passage where the brand appears. A reviewer marks whether each is really the mattress brand.

    python3 analysis/sample_brands.py <seed> <out file>"""
import json, os, random, sys, collections
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
seed, out = int(sys.argv[1]), sys.argv[2]
atlas = json.load(open(os.path.join(ROOT, "atlas.json")))
ev = json.load(open(os.path.join(ROOT, "evidence.json")))
Q, rows = atlas["questions"], atlas["rows"]
rng = random.Random(seed)
named = collections.Counter(b for r in rows for b in r[4])
items = []
for brand, _ in sorted(named.items(), key=lambda x: (-x[1], x[0]))[:20]:
    have = [r for r in rows if brand in r[4] and ev.get(r[0] + "|" + r[1], {}).get("b:" + brand)]
    for r in rng.sample(have, 2):
        items.append({"id": f"brand:{brand}:{r[0]}:{r[1]}", "brand": brand, "question": Q[r[0]][0],
                      "passage": ev[r[0] + "|" + r[1]]["b:" + brand]})
os.makedirs(os.path.dirname(out), exist_ok=True)
json.dump({"passages": items}, open(out, "w"), indent=1, ensure_ascii=False)
print(len(items), "brand passages from", len({i["brand"] for i in items}), "brands")
