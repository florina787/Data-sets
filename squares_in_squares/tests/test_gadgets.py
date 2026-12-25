import math

import numpy as np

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


def test_replaced_packing_is_kept_as_gadget_source(tmp_path):
    """A stored packing that is beaten later must still feed the gadget table."""
    import numpy as np

    from sis.bank import Bank
    from sis.gadgets import gadget_table
    from sis.geometry import min_gap
    (tmp_path / "pool").mkdir()
    bank = Bank(tmp_path / "bank")
    T = gadget_table(n_max=60)
    P = T.packs[53]
    assert bank.offer(P * [1.001, 1.001, 1]) and bank.offer(P)
    old = list((tmp_path / "pool").glob("n0053_old*.npy"))
    assert len(old) == 1 and min_gap(np.load(old[0])) > -1e-9
    A = gadget_table(bank, n_max=60, pool=tmp_path / "pool")
    assert old[0].name in A.used
    np.savez(tmp_path / "library.npz", a=np.load(old[0]))
    B = gadget_table(bank, n_max=60)
    assert set(B.used) == {"a"}
    assert all(B.side[n] <= T.side[n] + 1e-9 and min_gap(B.packs[n]) > -1e-8 for n in B.side)


def test_rejected_chain_is_replaced():
    """An invalid chain must not hide valid ones at the same or a slightly higher level."""
    from types import SimpleNamespace

    from sis.constructions import grid
    from sis.gadgets import _checked

    good, bad = grid(4), grid(4)
    bad[1, 0] -= .3
    calls = []

    def build(n, f, rng=None, dropout=0.0):
        calls.append(f)
        return (good if f > .1 else bad), []

    A = SimpleNamespace(G=np.array([[1, 1, 1, 0, .1, 0], [1, 1, 1, 0, .2, 0]]), side={4: 2.5}, build=build)
    P = _checked(A, 4, .1, tries=3)
    assert P is not None and calls == [.1, .1, .1, calls[-1]] and calls[-1] > .1
    A.side[4] = 1.9
    assert _checked(A, 4, .1, tries=3) is None
