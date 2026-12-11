"""Independent AI pass: local Qwen 2.5 7B (Ollama) names the buying subjects of every kept answer.

    python3 analysis/qwen_subjects.py /path/to/casper-ai-answers-dataset analysis/qwen_subjects.jsonl

Resumable: answers already in the output file are skipped. The model never sees the
theme list, so its subjects are a cross-check on what the theme list may have missed."""
import json, os, sys, time, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from textkit import load, clean

PROMPT = """You read one AI answer to a mattress shopper's question. List the buying subjects the answer explains or asks the shopper about (for example "sleeping position", "edge support", "return policy"). Use short general noun phrases of 1-4 words, lower case. No brand or product names. At most 8 subjects, most important first.
Reply as JSON: {"subjects": ["...", "..."]}

Question: %s

Answer:
%s"""
ENGINE = {"ChatGPT": "c", "Google AI Overview": "g"}

def main(folder, out):
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
    kept = {(r[0], r[1]) for r in json.load(open(os.path.join(root, "atlas.json")))["rows"]}
    done = set()
    if os.path.exists(out):
        for line in open(out):
            d = json.loads(line); done.add((d["q"], d["e"]))
    todo = [a for a in load(folder, "answers.csv") if a["answer_present"] == "yes" and (a["question_id"], ENGINE[a["engine"]]) in kept and (a["question_id"], ENGINE[a["engine"]]) not in done]
    print(f"{len(done)} done, {len(todo)} to go", flush=True)
    with open(out, "a") as f:
        for i, a in enumerate(todo):
            req = {"model": "qwen2.5:7b", "prompt": PROMPT % (a["question"], clean(a["answer_text"])[:12000]), "format": "json", "stream": False,
                   "options": {"temperature": 0, "num_ctx": 8192, "num_predict": 160}}
            for attempt in range(3):
                try:
                    r = json.load(urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:11434/api/generate", data=json.dumps(req).encode(), headers={"Content-Type": "application/json"}), timeout=600))
                    subjects = json.loads(r["response"]).get("subjects", [])
                    break
                except Exception as e:
                    print("retry", a["question_id"], e, flush=True); time.sleep(5); subjects = None
            if subjects is None:
                continue
            f.write(json.dumps({"q": a["question_id"], "e": ENGINE[a["engine"]], "subjects": [str(s).lower().strip() for s in subjects][:8]}) + "\n"); f.flush()
            if i % 50 == 0:
                print(time.strftime("%H:%M:%S"), i, flush=True)

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
