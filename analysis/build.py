"""Build the Mattress Atlas dashboard data from the four exercise CSVs.

    python3 analysis/build.py /path/to/casper-ai-answers-dataset

Writes atlas.json (everything the dashboard draws) and evidence.json (the quote
behind every theme and brand count, keyed by question id and engine).
Standard library only. Same input, same output.
"""
import collections, json, os, re, sys
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from textkit import load, clean, strip_cards, images, labels, passages, compile_any, strip_md
from themes import THEMES, BRANDS, RETAILERS, CONTEXT, BRAND_SITES, CASE_SENSITIVE, SUBJECT_ALIASES

ENGINES = {"ChatGPT": "c", "Google AI Overview": "g"}
CONTEXT_RX = re.compile(r"\b(?:" + CONTEXT + r")\b", re.I)
MIN_CONTEXT_WORDS = 5
THEME_RX = {t["id"]: compile_any(tuple(t["patterns"])) for t in THEMES}
BRAND_RX = {name: (re.compile(r"(?<![\w-])(?:" + rx + r")(?![\w])") if name in CASE_SENSITIVE else compile_any((rx,))) for name, rx in BRANDS}
RETAIL_RX = {name: compile_any((rx,)) for name, rx in RETAILERS}
ANY_BRAND_RX = compile_any(tuple(rx for _, rx in BRANDS + RETAILERS))
REDDIT_ID = re.compile(r"reddit\.com/(?:r/[^/]+/)?comments/([a-z0-9]+)", re.I)
ASK_TRIGGER = re.compile(
    r"let me know|tell me|if you(?:'d| would) like|one (?:important |quick )?question|(?:a few|two|three|quick|some) questions|"
    r"narrow (?:it|this|things|your options) down|help me (?:recommend|narrow|find|choose|give|suggest)|"
    r"answer (?:these|this|the following)|share (?:your|a few|more|these)|to (?:help )?(?:recommend|personali[sz]e|tailor)", re.I)
OFFER = re.compile(r"^(?:would you like|do you want me to|want me to|should i|i can (?:also )?|if you want,? i|happy to)", re.I)
STORE_QS = re.compile(r"questions? (?:to ask|you should ask|worth asking)", re.I)
YOU = re.compile(r"\byou(?:r|'re|'d)?\b", re.I)
SNIP = 260
TRACE_QUESTION = "q_e3c71616e684fef499ea38fc"   # "What firmness level are most hotel mattresses?", the worked example on the site


def snippet(p, m=None):
    """A quote no longer than SNIP characters, centred on the match."""
    if len(p) <= SNIP:
        return p
    if m is None:
        return p[:SNIP - 1].rstrip() + "…"
    start = max(0, min(m.start() - 90, len(p) - SNIP))
    out = p[start:start + SNIP].strip()
    return ("…" if start else "") + out + ("…" if start + SNIP < len(p) else "")


def first_match(rx, ps):
    """The passage to quote as evidence: the first readable sentence that matches
    (8+ words, not a table row), else the first match of any kind."""
    first = None
    for i, p in enumerate(ps):
        m = rx.search(p)
        if m:
            if len(p.split()) >= 8 and "|" not in p:
                return i, p, m
            first = first or (i, p, m)
    return first


def ask_block(text, ps):
    """The questions an answer puts back to the shopper ("What is your sleeping position?").

    An ask starts at a trigger phrase in the second half of the answer ("let me know",
    "one question", "to narrow it down") and runs through the short items or questions after
    it. Questions to the reader in the last third that are not section headings count too.
    Returns the question items only, never the surrounding advice."""
    lines = [l for l in text.split("\n") if l.strip()]
    heads = {strip_md(l) for l in lines if re.match(r"^\s{0,3}#{1,6}\s", l) or re.match(r"^\s*\*\*[^*]+\*\*\s*$", l)}
    n = len(ps)
    items = []
    for i, p in enumerate(ps):
        if i >= n * 0.5 and ASK_TRIGGER.search(p):
            if p.endswith("?"):
                items.append(p)
            for q in ps[i + 1:i + 10]:
                if q.endswith("?") or len(q.split()) <= 12:
                    items.append(q)
            break
    items = [p for p in items if not OFFER.match(p)]
    if any(STORE_QS.search(p) for p in ps[int(n * 0.5):]):
        items = [p for p in items if YOU.search(p) and not re.match(r"^(?:do|does|can|will|is|are) (?:you|the|this|it) (?:offer|have|include|charge|cover)", p, re.I)]
    for i, p in enumerate(ps):
        if i >= n * 0.66 and p.endswith("?") and YOU.search(p) and p not in heads and p not in items and not OFFER.match(p):
            items.append(p)
    # Keep the block only if it really turns to the shopper: an item about "you/your" that is a question or a short prompt.
    to_shopper = any(YOU.search(p) and (p.endswith("?") or len(p.split()) <= 12) for p in items)
    return items if to_shopper else []


def main(folder, out_dir):
    questions = load(folder, "questions.csv")
    answers = load(folder, "answers.csv")
    links = load(folder, "answer_links.csv")
    threads = {t["thread_id"]: t for t in load(folder, "reddit_threads.csv")}

    Q = {q["question_id"]: q for q in questions}
    q_theme = {k: [t["id"] for t in THEMES if THEME_RX[t["id"]].search(q["question"])] for k, q in Q.items()}
    q_brand = {k: any(r.search(q["question"]) for r in list(BRAND_RX.values()) + list(RETAIL_RX.values())) for k, q in Q.items()}

    sites = collections.defaultdict(set)
    reddit = collections.defaultdict(set)
    own_pages = collections.defaultdict(lambda: collections.defaultdict(set))   # brand -> page title -> answers
    own_cited = collections.defaultdict(set)                                    # brand -> answers citing its site
    for l in links:
        key = (l["question_id"], l["engine"])
        if l["site"]:
            site = l["site"].lower().removeprefix("www.")
            sites[key].add(site)
            for brand, domain in BRAND_SITES.items():
                if site == domain or site.endswith("." + domain):
                    own_cited[brand].add(key)
                    title = re.sub(r"\s*[|–-]\s*(?:Casper(?: Blog| mattress)?|Saatva|Helix|Nectar|Purple|Tempur-Pedic)\s*$", "", (l["link_title"] or "").strip())
                    own_pages[brand][title or re.sub(r"[?#].*", "", l["url"])].add(key)
        m = REDDIT_ID.search(l["url"] or "")
        if m:
            reddit[key].add(m.group(1))

    status = collections.Counter()
    rows, evidence = [], {}
    label_answers = collections.defaultdict(set)
    label_engine = collections.defaultdict(collections.Counter)
    asked_topics = collections.Counter()
    ask_examples = {}
    trace = {}

    for a in answers:
        key = (a["question_id"], a["engine"])
        if a["answer_present"] != "yes" or not a["answer_text"].strip():
            status["no answer"] += 1
            continue
        text = clean(a["answer_text"])
        if len(CONTEXT_RX.findall(text)) < MIN_CONTEXT_WORDS:
            status["off topic"] += 1
            continue
        status["kept"] += 1
        full_ps = passages(text)          # everything readable, shopping cards included (for brands)
        text = strip_cards(text)          # advice only (for themes, labels and asks)
        ps = passages(text)
        labs = labels(text)
        for lab in labs:
            label_answers[lab].add(key)
            label_engine[lab][a["engine"]] += 1
        ev = {}
        themes, featured = [], []
        for t in THEMES:
            hit = first_match(THEME_RX[t["id"]], ps)
            if hit:
                themes.append(t["id"])
                ev[t["id"]] = snippet(hit[1], hit[2])
                if any(THEME_RX[t["id"]].search(l) for l in labs):
                    featured.append(t["id"])
        alts = images(a["answer_text"])
        brands, shown = [], []
        for name, _ in BRANDS:
            hit = first_match(BRAND_RX[name], full_ps)
            in_img = any(BRAND_RX[name].search(x) for x in alts)
            if hit or in_img:
                brands.append(name)
                ev["b:" + name] = snippet(hit[1], hit[2]) if hit else "Product image: " + next(x for x in alts if BRAND_RX[name].search(x))[:SNIP]
                if in_img or any(BRAND_RX[name].search(l) for l in labs):
                    shown.append(name)
        retail = [name for name, _ in RETAILERS if any(RETAIL_RX[name].search(p) for p in full_ps)]
        block = ask_block(text, ps)
        ask_themes = sorted({t["id"] for t in THEMES for p in block if THEME_RX[t["id"]].search(p)}, key=[t["id"] for t in THEMES].index)
        if block:
            asked_topics.update(ask_themes)
            ev["ask"] = " / ".join(snippet(p) for p in block[:4])
            for tid in ask_themes:
                ask_examples.setdefault(tid, (a["question_id"], a["engine"], next(p for p in block if THEME_RX[tid].search(p))))
        cited_threads = sorted(reddit[key])
        rows.append({
            "q": a["question_id"], "e": ENGINES[a["engine"]], "t": themes, "f": featured,
            "b": brands, "s": shown, "r": retail, "ask": bool(block), "at": ask_themes,
            "img": len(alts), "sites": sorted(sites[key]), "rd": cited_threads,
        })
        evidence[a["question_id"] + "|" + ENGINES[a["engine"]]] = ev
        if a["question_id"] == TRACE_QUESTION:
            trace[ENGINES[a["engine"]]] = {"raw": a["answer_text"], "clean": text,
                                           "hits": {tid: [m.group(0) for m in THEME_RX[tid].finditer(text)][:6] for tid in themes}}

    # ---- aggregates -------------------------------------------------------
    kept = rows
    def share(n, d):
        return round(100 * n / d, 1) if d else None
    by_e = {e: [r for r in kept if r["e"] == e] for e in ("c", "g")}

    theme_out = []
    for t in THEMES:
        tid = t["id"]
        have = [r for r in kept if tid in r["t"]]
        base = [r for r in kept if tid not in q_theme[r["q"]]]
        intro = [r for r in base if tid in r["t"]]
        labs = [(lab, len(keys)) for lab, keys in label_answers.items() if THEME_RX[tid].search(lab) and len(keys) >= 5]
        labs.sort(key=lambda x: -x[1])
        theme_out.append({
            "id": tid, "name": t["name"], "plain": t["plain"], "patterns": t["patterns"], "aliases": SUBJECT_ALIASES[tid],
            "answers": len(have), "share": share(len(have), len(kept)),
            "featured": sum(1 for r in kept if tid in r["f"]),
            "c": [len([r for r in by_e["c"] if tid in r["t"]]), len(by_e["c"])],
            "g": [len([r for r in by_e["g"] if tid in r["t"]]), len(by_e["g"])],
            "asked_q": sum(1 for k in Q if tid in q_theme[k]),
            "introduced": [len(intro), len(base)],
            "asked_back": asked_topics[tid],
            "labels": labs[:12], "label_count": len(labs),
        })

    unbranded = [r for r in kept if not q_brand[r["q"]]]
    brand_out = []
    for name, _ in BRANDS:
        brand_out.append({
            "name": name,
            "answers": sum(1 for r in unbranded if name in r["b"]),
            "shown": sum(1 for r in unbranded if name in r["s"]),
            "c": sum(1 for r in unbranded if name in r["b"] and r["e"] == "c"),
            "g": sum(1 for r in unbranded if name in r["b"] and r["e"] == "g"),
            "all": sum(1 for r in kept if name in r["b"]),
        })
    brand_out.sort(key=lambda b: -b["answers"])

    site_count = collections.Counter(s for r in kept for s in r["sites"])
    site_e = {e: collections.Counter(s for r in by_e[e] for s in r["sites"]) for e in by_e}
    top_sites = [{"site": s, "answers": n, "c": site_e["c"][s], "g": site_e["g"][s]} for s, n in site_count.most_common(25)]

    cited = collections.Counter(t for r in kept for t in r["rd"])
    thread_out = []
    for tid, n in cited.most_common():
        th = threads.get(tid)
        body = (th["title"] + "\n" + th["post_and_comments_text"]) if th else ""
        thread_out.append({
            "id": tid, "cited": n, "title": th["title"] if th else None, "sub": th["subreddit"] if th else None,
            "url": th["url"] if th else None, "comments": int(th["num_comments"] or 0) if th else None,
            "brands": [name for name, _ in BRANDS if BRAND_RX[name].search(body)] if th else None,
        })

    discovered = sorted(((lab, len(keys), label_engine[lab]["ChatGPT"], label_engine[lab]["Google AI Overview"]) for lab, keys in label_answers.items()), key=lambda x: -x[1])
    def label_kind(lab):
        tids = [t["id"] for t in THEMES if THEME_RX[t["id"]].search(lab)]
        if tids:
            return tids[0]
        if ANY_BRAND_RX.search(lab):
            return "brand"
        return None

    kept_keys = {(r["q"], {"c": "ChatGPT", "g": "Google AI Overview"}[r["e"]]): r for r in kept}
    own_out = []
    for brand, domain in BRAND_SITES.items():
        cited_rows = [kept_keys[k] for k in own_cited[brand] if k in kept_keys]
        if len(cited_rows) < 20:
            continue
        silent = [r for r in cited_rows if brand not in r["b"]]
        instead = collections.Counter(b for r in silent for b in r["b"])
        own_out.append({
            "brand": brand, "site": domain, "cited": len(cited_rows), "named": len(cited_rows) - len(silent),
            "c": sum(1 for r in cited_rows if r["e"] == "c"), "g": sum(1 for r in cited_rows if r["e"] == "g"),
            "instead": instead.most_common(6),
            "pages": sorted(((t, len([k for k in ks if k in kept_keys])) for t, ks in own_pages[brand].items()), key=lambda x: -x[1])[:12],
            "silent_ids": [[r["q"], r["e"]] for r in silent],
        })
    own_out.sort(key=lambda x: -x["cited"])

    meta = {
        "capture": "8–9 Nov 2026, US", "built": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ"),
        "questions": len(Q), "human_questions": sum(1 for q in Q.values() if q["asked_by_a_real_person"] == "yes"),
        "answer_records": len(answers), "status": dict(status), "links": len(links), "threads": len(threads),
        "min_context_words": MIN_CONTEXT_WORDS,
        "engines": {"c": len(by_e["c"]), "g": len(by_e["g"])},
        "labels": len(label_answers),
    }
    atlas = {
        "meta": meta,
        "themes": theme_out,
        "brands": brand_out,
        "retail": {name: sum(1 for r in unbranded if name in r["r"]) for name, _ in RETAILERS},
        "unbranded_answers": len(unbranded),
        "sites": top_sites,
        "own_sites": own_out,
        "threads": thread_out,
        "asks": {"examples": {tid: list(v) for tid, v in ask_examples.items()}},
        "discovery": [[lab, n, c, g, label_kind(lab)] for lab, n, c, g in discovered[:300]],
        "questions": {k: [q["question"], q["asked_by_a_real_person"] == "yes", q_theme[k], q["where_it_came_from"], q["reddit_thread_url"], q_brand[k]] for k, q in Q.items()},
        "trace": {"q": TRACE_QUESTION, **trace},
        "rows": [[r["q"], r["e"], r["t"], r["f"], r["b"], r["s"], int(r["ask"]), r["at"], r["img"], r["sites"], r["rd"]] for r in kept],
    }
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, "atlas.json"), "w", encoding="utf-8") as f:
        json.dump(atlas, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(out_dir, "evidence.json"), "w", encoding="utf-8") as f:
        json.dump(evidence, f, ensure_ascii=False, separators=(",", ":"))
    return atlas


if __name__ == "__main__":
    folder = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("ATLAS_DATA", "data/casper-ai-answers-dataset")
    out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
    atlas = main(folder, out)
    m = atlas["meta"]
    print(f"{m['answer_records']} answer records: {m['status']}")
    for t in sorted(atlas["themes"], key=lambda t: -t["answers"]):
        print(f"{t['share']:5}%  {t['answers']:5}  feat {t['featured']:4}  askedQ {t['asked_q']:4}  back {t['asked_back']:4}  {t['name']}")
