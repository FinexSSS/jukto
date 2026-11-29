"""Build data/conjuncts.json: Bangla consonant clusters ranked by how often they occur.

Every maximal cluster of consonants joined by hasanta (্) is extracted from wordfreq's Bangla
vocabulary and weighted by word frequency, so a font's score answers: "what share of the conjuncts
in real Bangla text does this font render?" Reph (র্ + consonant) and ya/ra/ba-phala forms are
clusters too. wordfreq data is CC BY-SA 4.0; the derived file carries the same license.

Usage:  pip install wordfreq && python scripts/conjuncts.py
"""

from __future__ import annotations

import json
import re
import unicodedata
from collections import Counter
from pathlib import Path

from wordfreq import top_n_list, word_frequency

OUT = Path(__file__).resolve().parents[1] / "data" / "conjuncts.json"
CONSONANT = "[ক-হড়ঢ়য়]়?"
CLUSTER = re.compile(f"{CONSONANT}(?:্{CONSONANT})+")
MIN_WORDS = 3  # a cluster must appear in at least this many different words (filters typos)


def main() -> None:
    weights: Counter[str] = Counter()
    words: Counter[str] = Counter()
    for word in top_n_list("bn", 300_000):
        freq = word_frequency(word, "bn")
        # NFC writes য় ড় ঢ় as base + nukta, the form the regex expects.
        text = unicodedata.normalize("NFC", word)
        for cluster in set(CLUSTER.findall(text)):
            words[cluster] += 1
        for cluster in CLUSTER.findall(text):
            weights[cluster] += freq

    attested = {c: w for c, w in weights.items() if words[c] >= MIN_WORDS}
    total = sum(weights.values())
    kept = [
        {"text": c, "share": round(w / total, 7), "words": words[c]}
        for c, w in sorted(attested.items(), key=lambda item: -item[1])
    ]
    running = sum(attested.values()) / total

    OUT.parent.mkdir(exist_ok=True)
    payload = {
        "source": "wordfreq Bangla word frequencies (CC BY-SA 4.0), top 300,000 words",
        "min_words": MIN_WORDS,
        "coverage": round(running, 4),
        "conjuncts": kept,
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(kept)} clusters covering {running:.3%} of occurrences -> {OUT}")


if __name__ == "__main__":
    main()
