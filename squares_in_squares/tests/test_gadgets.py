import math

import pytest

from sis.bank import Bank
from sis.constructions import structured_table
from sis.gadgets import gadget_table
from sis.geometry import container_side, min_gap
from sis.validate import make_certified

N = 200


@pytest.fixture(scope="module")
def table():
    return gadget_table(n_max=N)


def test_all_packings_valid_and_no_worse_than_closed_forms(table):
    S = structured_table(N)
    for n in range(1, N + 1):
        P = table.packs[n]
        assert len(P) == n and min_gap(P) > -1e-9
        assert container_side(P) == pytest.approx(table.side[n]) and table.side[n] <= S[n][0] + 1e-9


def test_every_level_is_realisable(table):
    """The DP's promise matches real coordinates (corner bookkeeping is right)."""
    for n, f in table.levels.items():
        P, _ = table.build(n, f)
        assert len(P) >= n and min_gap(P) > -1e-9, n
        assert container_side(P) <= math.isqrt(n - 1) + f + 1e-9


def test_certified(table):
    for n in (53, 101, 150, 198):
        assert make_certified(table.packs[n])[1] < 1e-8


def test_collisions_only_help(table):
    assert all(table.naive[n] <= f + 1e-12 for n, f in table.levels.items())
