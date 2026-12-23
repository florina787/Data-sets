"""Competition scoring: sum over n = 1..1000 of L_n / sqrt(n) - 1 (lower is better)."""
import math

N_MAX = 1000


def lower_bound(n):
    """Area lower bound on the container side."""
    return math.sqrt(n)


def grid_side(n):
    """ceil(sqrt(n)), exact for integers."""
    return math.isqrt(n - 1) + 1


def puzzle_score(n, L):
    return max(0.0, L / math.sqrt(n) - 1.0)


def default_score(n):
    """Charged for a missing or rejected puzzle."""
    return grid_side(n) / math.sqrt(n) - 1.0


def total_score(sides, n_max=N_MAX):
    """sides: {n: L} of accepted packings; absent puzzles get the default."""
    return sum(puzzle_score(n, sides[n]) if n in sides else default_score(n)
               for n in range(1, n_max + 1))
