"""Scoring, CSV export and parity with the official metric (if fetched)."""
import csv
import math
import pickle

import numpy as np
import pytest

from sis.bank import Bank
from sis.constructions import grid, realise, structured_table
from sis.score import default_score, grid_side, puzzle_score, total_score
from sis.search import Hybrid
from sis.submission import HEADER, load_official_metric, official_results, write_submission
from sis.validate import make_certified

metric = load_official_metric()
needs_metric = pytest.mark.skipif(metric is None, reason="run scripts/fetch_metric.py first")


def packings(ns):
    T = structured_table(max(ns))
    return {n: make_certified(realise(n, T[n][1]))[0] for n in ns}


def test_formula():
    assert puzzle_score(4, 2.0) == 0
    assert puzzle_score(5, 2.707) == pytest.approx(0.210607, abs=1e-6)
    assert [grid_side(n) for n in (1, 2, 4, 5, 961, 962, 1000)] == [1, 2, 2, 3, 31, 32, 32]
    assert total_score({}) == pytest.approx(28.937669916550586)
    assert default_score(2) == pytest.approx(math.sqrt(2) - 1)


def test_csv_schema_and_partial(tmp_path):
    f = tmp_path / "s.csv"
    total = write_submission(f, packings([5, 2, 11]))
    rows = list(csv.reader(open(f)))
    assert rows[0] == HEADER == ["id", "n", "square_id", "x", "y", "angle"]
    assert [int(r[0]) for r in rows[1:]] == list(range(18))
    assert [int(r[1]) for r in rows[1:]] == [2] * 2 + [5] * 5 + [11] * 11
    assert total < total_score({})


def test_export_refuses_bad_packings(tmp_path):
    bad = grid(4)
    bad[1, 0] -= 1e-9
    for p in ({4: bad}, {5: grid(4)}, {0: grid(1)}, {1001: grid(1001)}):
        with pytest.raises(ValueError):
            write_submission(tmp_path / "x.csv", p)


@needs_metric
def test_parity_with_official_metric(tmp_path):
    f = tmp_path / "s.csv"
    P = packings([1, 2, 5, 10, 11, 27, 28, 40, 65, 66, 83, 86, 89, 102, 104, 122, 331])
    ours = write_submission(f, P)
    theirs, res = official_results(f, metric)
    assert [res[n][2] for n in P] == ["ok"] * len(P)
    assert ours == pytest.approx(theirs, abs=1e-11)


@needs_metric
def test_validators_agree_near_contact(tmp_path):
    """Our certificate and the official one accept/reject the same shifts."""
    from sis.validate import certify, to_strings
    base = packings([5])[5]
    for e in (-1e-3, -1e-9, -1e-13, 1e-13, 1e-9):
        Q = base.copy()
        Q[:, :2] *= 1 + e
        rows = to_strings(Q)
        sq = [metric.Square(float(x), float(y), float(a), x, y, a) for x, y, a in rows]
        assert certify(rows)[0] == metric.verify_puzzle(sq)[0] == (e > 0)


def test_certificate_covers_pandas_rounding():
    """Regression: contacts valid as written were lost in pandas' float parser."""
    from sis.validate import as_kaggle_reads, certify, to_strings
    for P in packings([83, 86, 89, 102, 104]).values():
        rows = to_strings(P)
        assert certify(rows)[0] and certify(as_kaggle_reads(rows))[0]


def test_bank_keeps_only_improvements(tmp_path):
    b = Bank(tmp_path)
    assert b.offer(grid(5)) == 3.0
    good = packings([5])[5]
    assert b.offer(good) < 2.7072
    assert b.offer(grid(5)) is None and b.side(5) < 2.7072 and b.audit() == {}
    over = grid(3)
    over[0, 0] += 0.2
    assert b.offer(over) is None


def test_search_state_resumes_identically():
    a = Hybrid(11, seed=1)
    a._t0 = 0.0
    a.quench(a.random_packing())
    b = pickle.loads(pickle.dumps(a))
    (P, E), (Q, F) = a.quench(a.random_packing()), b.quench(b.random_packing())
    assert np.array_equal(P, Q) and E == F
