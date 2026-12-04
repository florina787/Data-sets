#!/usr/bin/env python3
"""Build Muse's general health library from the MedlinePlus health topics XML.

Source: U.S. National Library of Medicine, MedlinePlus health topic XML (https://medlineplus.gov/xml.html).
MedlinePlus states that summaries on health topic pages are in the public domain
(https://medlineplus.gov/about/using/usingcontent/). Only those summaries, titles, synonyms, group names and
page URLs are used. Copyrighted linked content (encyclopedia articles, images) is NOT copied.

Usage:  python3 -I scripts/build_health_library.py path/to/mplus_topics_YYYY-MM-DD.xml
Writes: src/muse/library/healthTopics.json
"""
import html, json, math, re, sys
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path

STOP = set("""a about above after again against all also am an and any are as at be because been before being below between
both but by can could did do does doing down during each few for from further had has have having he her here hers herself him
himself his how i if in into is it its itself just may me might more most must my myself no nor not now of off on once only or
other our ours out over own same she should so some such than that the their theirs them themselves then there these they this
those through to too under until up very was we were what when where which while who whom why will with would you your yours
called common commonly include includes including many often people person problem problems type types usually help helps
health medical condition conditions disease diseases disorder disorders body cause causes caused treatment treatments treat
symptoms symptom sign signs nih medlineplus provider providers doctor make makes one two get gets used use using also however
part parts different kind kinds affect affects affected may might""".split())

def text_of(el):
    raw = html.unescape(el.text or "") if el is not None else ""   # the summary is HTML stored as text
    raw = re.sub(r"<h\d[^>]*>.*?</h\d>", " ", raw, flags=re.S)       # drop sub-headings ("What is ...?")
    raw = re.sub(r"</li>\s*", "; ", raw)
    raw = re.sub(r"</ul>|</ol>", ". ", raw)
    raw = re.sub(r"<[^>]+>", " ", raw)
    raw = re.sub(r"\s+", " ", raw)
    raw = re.sub(r"\s*;\s*\.", ".", raw).replace(":;", ":").replace(" ;", ";")
    raw = re.sub(r"\s+([,.;:)])", r"\1", raw)
    return re.sub(r"\.\s*\.", ".", raw).strip()

def words(s):
    return [w for w in re.findall(r"[a-z][a-z'-]+", s.lower()) if w not in STOP and len(w) > 2]

def sentences(s):
    return [x.strip() for x in re.split(r"(?<=[.!?])\s+(?=[A-Z•])", s) if x.strip()]

def clip(sents, limit):
    out, n = [], 0
    for s in sents:
        if s.startswith("•") or s.endswith("?"):
            continue          # bullet fragments read badly out of context
        if n + len(s) > limit and out:
            break
        out.append(s); n += len(s) + 1
    return " ".join(out)

def main(path):
    root = ET.parse(path).getroot()
    date = root.get("date-generated", "")
    topics = [t for t in root.findall("health-topic") if t.get("language") == "English"]
    docs, rows = [], []
    for t in topics:
        title = t.get("title")
        aka = sorted({(a.text or "").strip() for a in t.findall("also-called")} | {(a.text or "").strip() for a in t.findall("see-reference")} - {"", title}, key=str.lower)
        summary = text_of(t.find("full-summary"))
        sents = sentences(summary)
        short = clip(sents, 420) or (t.get("meta-desc") or "").strip()   # a few summaries are only lists
        used = sum(1 for x in sents if x in short and not x.startswith("•"))
        rest = [x for x in sents[used:]]
        rows.append({
            "id": t.get("id"), "t": title, "u": t.get("url"), "a": aka,
            "g": [g.text for g in t.findall("group")],
            "r": [r.get("id") for r in t.findall("related-topic")][:6],
            "s": short,
            "m": clip(rest, 520),
        })
        docs.append(words(summary))
    # Top distinctive summary words per topic (tf-idf), used as training features for the classifier.
    df = Counter(w for d in docs for w in set(d))
    N = len(docs)
    for row, d in zip(rows, docs):
        tf = Counter(d)
        # Skip words that appear in more than 5% of topics: they don't distinguish one topic from another.
        scored = sorted((w for w in tf if df[w] <= N * 0.05 and not w.isdigit()), key=lambda w: -(tf[w] * math.log(N / df[w])))
        row["k"] = scored[:30]
    out = {"source": "MedlinePlus health topics (U.S. National Library of Medicine), public-domain summaries",
           "sourceUrl": "https://medlineplus.gov/xml.html", "generated": date, "count": len(rows), "topics": rows}
    dest = Path(__file__).resolve().parent.parent / "src/muse/library/healthTopics.json"
    dest.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    print(f"{len(rows)} topics -> {dest} ({dest.stat().st_size // 1024} KB)")

if __name__ == "__main__":
    main(sys.argv[1])
