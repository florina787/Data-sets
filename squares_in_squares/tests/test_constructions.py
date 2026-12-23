import math

import pytest

from sis.constructions import add_border, grid, realise, structured_table
from sis.geometry import container_side, min_gap
from sis.score import grid_side
from sis.validate import make_certified

T = structured_table(1000)


def test_gobel_family_is_reproduced():
    """Goebel: a^2 + a + 3 + floor((a-1) sqrt 2) squares in side a + 1 + sqrt(2)/2."""
    for a in range(1, 28):
        n = a * a + a + 3 + math.floor((a - 1) * math.sqrt(2))
        if n <= 1000:
            assert T[n][0] <= a + 1 + math.sqrt(0.5) + 1e-9, (a, n)


@pytest.mark.parametrize("ns", [range(1, 150), range(150, 1001, 37)], ids=["small", "large"])
def test_every_recipe_is_a_valid_packing(ns):
    for n in ns:
        P = realise(n, T[n][1])
        assert len(P) == n
        assert min_gap(P) > -1e-9, n
        assert container_side(P) <= T[n][0] + 1e-9, n


def test_table_is_monotone_and_never_worse_than_grid():
    for n in range(1, 1000):
        assert T[n][0] <= T[n + 1][0] + 1e-9 and math.sqrt(n) - 1e-9 <= T[n][0] <= grid_side(n)


def test_border():
    P = add_border(grid(4))
    assert len(P) == 9 and make_certified(P)[1] < 1e-12 and container_side(P) == pytest.approx(3)
