"""Freeze the gadget sources that matter into results/library.npz.

    python scripts/build_library.py

Searches take gadgets from every packing in the (git-ignored) pool. Exports use
only the bank and this file, so they can be reproduced from the repository.
"""
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).parents[1]
sys.path.insert(0, str(ROOT))
import numpy as np  # noqa: E402

from sis.bank import Bank  # noqa: E402
from sis.gadgets import gadget_table  # noqa: E402
from sis.score import total_score  # noqa: E402

bank = Bank(ROOT / "results" / "bank")
A = gadget_table(bank, pool=ROOT / "results" / "pool")
live = set(np.unique(A.G[:, 5].astype(int) // 8))
keep = {name.removesuffix(".npy"): A.src[i] for name, i in A.used.items() if i in live}
# Banked sources too: a running search may replace one by a packing that is better for
# its own n but lacks the corner gadget, before the export reads the bank.
named = set(A.used.values())
for i in live - named:
    P = np.ascontiguousarray(A.src[i])
    keep[f"n{len(P):04d}_live{hashlib.sha1(P.tobytes()).hexdigest()[:12]}"] = P
np.savez_compressed(ROOT / "results" / "library.npz", **keep)
seen = ROOT / "results" / "pool" / "seen.json"  # everything of value in these is now in the library
old = json.loads(seen.read_text()) if seen.exists() else []
seen.write_text(json.dumps(sorted(set(old) | {x for x in A.used if x.endswith(".npy")})))
print(f"total with pool {total_score(A.side):.6f}; kept {len(keep)} of {len(A.used)} sources", flush=True)
B = gadget_table(bank)
# With other sources the replacement of a rejected chain (gadgets._checked, a random
# search) can miss the packing found above. Bank those packings themselves.
lost = [n for n in sorted(A.side) if B.side[n] > A.side[n] + 1e-9]
saved = [n for n in lost if bank.offer(A.packs[n], algorithm="composition") is not None]
print(f"total from bank and library {total_score(B.side):.6f}; banked compositions {saved} of {lost}")
