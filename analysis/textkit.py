"""Reading and cleaning the four CSV files. Standard library only."""
import csv, os, re
from functools import lru_cache

csv.field_size_limit(10**9)

def load(folder, name):
    with open(os.path.join(folder, name), encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))

IMAGE = re.compile(r"!\[([^\]]*)\]\(((?:[^()\s]|\([^)]*\))*)\)")    # ![product title](image url)
GOOGLE_CITE = re.compile(r"\[\[\d+\]\]\([^)]*\)")                      # [[1]](https://google.com/goto?...)
LINK = re.compile(r"\[([^\]]*)\]\(((?:[^()\s]|\([^)]*\))*)\)")          # [text](url)
DOMAINISH = re.compile(r"^\s*(?:https?://)?(?:www\.)?[\w-]+(?:\.[\w-]+)+(?:/\S*)?\s*$|^\s*\+\d+\s*$")
ESCAPE = re.compile(r"\\([\\`*_{}\[\]()#+\-.!:$>|~\"'])")

def images(text):
    """Alt text of images in the answer. In ChatGPT these are shopping cards that show a product."""
    return [ESCAPE.sub(r"\1", m.group(1)).strip() for m in IMAGE.finditer(text) if m.group(1).strip()]

def clean(text):
    """Remove images, citation chips and link targets, keep readable link text, undo markdown escapes."""
    t = IMAGE.sub("", text)
    t = GOOGLE_CITE.sub("", t)
    t = LINK.sub(lambda m: "" if DOMAINISH.match(m.group(1) or "") else m.group(1), t)
    t = ESCAPE.sub(r"\1", t)
    t = "\n".join(line for line in t.split("\n") if not line.lstrip().startswith("!"))
    t = re.sub(r"[ \t]+\n", "\n", t)
    return t

PRICE_LINE = re.compile(r"^\s*#{0,6}\s*(?:from |starting at )?\$\s?[\d,]+(?:\.\d\d)?(?:\s*[-–]\s*\$?[\d,]+(?:\.\d\d)?)?\s*$", re.I)
CARD_LINE = re.compile(r"\d(?:\.\d)?/5 \([\d,.]+k? reviews?\)|^\s*(?:see|view|shop|buy) (?:mattress|product|deal|price|it|now|at)\b|^\s*advertised (?:starting )?price|^\s*retailer rating", re.I)

def strip_cards(text):
    """Drop ChatGPT shopping-card lines (product title, price, store rating, 'See mattress').
    Card text is a product listing, not advice, so it must not count toward themes."""
    lines = text.split("\n")
    drop = set()
    for i, line in enumerate(lines):
        if PRICE_LINE.match(line) or CARD_LINE.search(line):
            drop.add(i)
            if PRICE_LINE.match(line):                      # the bold product title just above the price
                j = i - 1
                while j >= 0 and not lines[j].strip():
                    j -= 1
                if j >= 0 and re.match(r"^\s*\*\*[^*]+\*\*\s*$", lines[j]):
                    drop.add(j)
    return "\n".join(l for i, l in enumerate(lines) if i not in drop)

HEADING = re.compile(r"^\s{0,3}#{1,6}\s*(.+?)\s*#*\s*$", re.M)
BOLD = re.compile(r"\*\*([^*\n]{2,90}?)\*\*")
LEAD = re.compile(r"^\s*(?:[-*•]|\d+[.)])?\s*(?:\*\*)?([A-Za-z][^:\n*]{1,60}?)(?:\*\*)?\s*:\s", re.M)

def label_norm(s):
    s = s.lower().strip()
    s = re.sub(r"^[\d.)\s]+", "", s)
    s = re.sub(r"[*_`\"“”]", "", s)
    s = re.sub(r"\s+", " ", s).strip(" :.-–—?!,;()")
    return s

def labels(text):
    """Section labels the answer gives itself: headings, short bold spans and 'Label:' lead-ins."""
    out = set()
    for m in HEADING.finditer(text):
        out.add(label_norm(m.group(1)))
    for rx in (BOLD, LEAD):
        for m in rx.finditer(text):
            s = label_norm(m.group(1))
            if 1 <= len(s.split()) <= 6:
                out.add(s)
    return {s for s in out if len(s) > 2}

def strip_md(line):
    line = re.sub(r"^\s*(?:#{1,6}|[-*•>]|\d+[.)])\s*", "", line)
    line = line.replace("**", "").replace("__", "")
    line = re.sub(r"\s+", " ", line)
    return line.strip(" |")

SENT = re.compile(r"(?<=[.!?])\s+(?=[A-Z“\"(])")

def passages(text):
    """Split cleaned answer text into readable passages (lines, then sentences)."""
    out = []
    for raw in text.split("\n"):
        line = strip_md(raw)
        if not line or set(line) <= set("-|: "):
            continue
        for s in SENT.split(line):
            s = s.strip()
            if len(s.split()) >= 4:
                out.append(s)
    return out

@lru_cache(maxsize=None)
def compile_any(patterns):
    return re.compile(r"(?<![\w-])(?:" + "|".join(patterns) + r")(?![\w])", re.I)
