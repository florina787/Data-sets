"""Download the official metric notebook source to external/metric.py (git-ignored)."""
import json
import urllib.request
from pathlib import Path

URL = "https://www.kaggle.com/api/v1/kernels/pull?userName=metric&kernelSlug=squares-in-squares"
out = Path(__file__).parents[1] / "external"
out.mkdir(exist_ok=True)
j = json.load(urllib.request.urlopen(URL, timeout=60))
src = j["blob"]["source"]
try:
    src = "\n\n".join("".join(c["source"]) for c in json.loads(src)["cells"] if c["cell_type"] == "code")
except ValueError:
    pass
(out / "metric.py").write_text(src)
print("metric version", j["metadata"].get("currentVersionNumber"), "->", out / "metric.py")
