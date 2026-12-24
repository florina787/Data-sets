"""Search strategies. Each is a resumable object: ``step()`` does a small unit
of work, all state (including the RNG) pickles, and any packing found is
polished by SLP and must pass a feasibility check before it becomes ``best``.
"""
import math
import time

import numpy as np

from . import engine
from .bands import band_seed
from .constructions import grid, structured_table, realise
from .geometry import collision_count, container_side, min_gap, to_origin
from .polish import polish


def _dihedral(P, L, k):
    """One of the 8 symmetries of the box [0, L]^2."""
    Q = P.copy()
    if k & 4:
        Q[:, 0], Q[:, 2] = L - Q[:, 0], -Q[:, 2]
    for _ in range(k & 3):
        x = Q[:, 0].copy()
        Q[:, 0], Q[:, 1], Q[:, 2] = L - Q[:, 1], x, Q[:, 2] + math.pi / 2
    return Q


class Search:
    name = "base"

    def __init__(self, n, seed=0, init=None):
        self.n, self.seed = n, seed
        self.rng = np.random.default_rng([seed, n, sum(map(ord, self.name))])
        self.best = grid(n) if init is None else to_origin(init)
        self.best_L = container_side(self.best)
        self.elapsed = 0.0
        self.iterations = 0
        self.history = [(0.0, self.best_L)]
        self.t_polish = 0.0
        self.e_cut = 1e-3
        self.quenches = self.hits = 0
        self.last_gain = 0.0
        self.retarget()

    # -- shared machinery ---------------------------------------------------
    def retarget(self):
        """Search in a box slightly smaller than the incumbent."""
        self.L = max(math.sqrt(self.n) + 1e-3, self.best_L * (1 - 10 ** self.rng.uniform(-3, -1.7)))
        self.on_retarget()

    def on_retarget(self):
        pass

    def random_packing(self):
        L = self.L
        P = self.rng.uniform(0, 1, (self.n, 3))
        P[:, :2] = 0.5 + P[:, :2] * (L - 1)
        P[:, 2] *= math.pi / 2
        if self.rng.random() < 0.5:  # mostly upright starts help at larger n
            up = self.rng.random(self.n) < 0.7
            P[up, 2] = 0
        return P

    def quench(self, P, iters=1500):
        X = np.ascontiguousarray(P, dtype=float).ravel().copy()
        E, it = engine.quench(X, self.n, self.L, iters, 1e-22)
        self.iterations += it
        self.quenches += 1
        return X.reshape(self.n, 3), E

    def consider(self, P, E):
        """Polish promising states, keeping polishing to about 1/3 of the time."""
        self.e_cut *= 0.9 if self.t_polish > 0.35 * (self.elapsed + time.time() - self._t0 + 1e-9) else 1.02
        self.e_cut = min(max(self.e_cut, 1e-9), 0.02)
        if E > self.e_cut:
            return False
        self.hits += 1
        t = time.time()
        Q, L, viol = polish(P, max_iter=60, time_limit=20, give_up_above=self.best_L)
        self.t_polish += time.time() - t
        if viol > 1e-11:
            Q[:, :2] *= 1 + 1.01 * viol
            L = container_side(Q)
        if L < self.best_L - 1e-10 and min_gap(Q) > -1e-10:
            self.last_gain = self.elapsed + time.time() - self._t0
            self.best, self.best_L = Q, L
            self.history.append((self.last_gain, L))
            self.retarget()
            return True
        return False

    def run(self, budget, target=None, checkpoint=None, every=30.0):
        """Run until ``elapsed`` reaches ``budget`` seconds."""
        last = time.time()
        while self.elapsed < budget and (target is None or self.best_L > target):
            self._t0 = time.time()
            self.step()
            now = time.time()
            self.elapsed += now - self._t0
            self._t0 = now
            if checkpoint and now - last > every:
                checkpoint(self)
                last = now
        return self

    def features(self):
        return dict(n=self.n, density=self.n / self.best_L ** 2,
                    collisions=collision_count(self.best),
                    hit_rate=self.hits / max(1, self.quenches),
                    stagnation=self.elapsed - self.last_gain)

    def step(self):
        raise NotImplementedError


class Grid(Search):
    name = "grid"

    def step(self):
        self.elapsed = math.inf


class Structured(Search):
    """Closed-form families plus one SLP polish."""
    name = "structured"

    def step(self):
        L, recipe = structured_table(max(self.n, 60))[self.n]
        self.L = L
        self.consider(realise(self.n, recipe), 0.0)
        self.elapsed = math.inf


class MultiStart(Search):
    name = "multistart"

    def step(self):
        P, E = self.quench(self.random_packing())
        if not self.consider(P, E):
            if self.rng.random() < 0.01:
                self.retarget()


class Annealing(Search):
    name = "sa_geometric"
    adaptive = False

    def step(self):
        X = self.random_packing().ravel().copy()
        T0 = 10 ** self.rng.uniform(-2.3, -1.3)
        engine.anneal(X, self.n, self.L, T0, 1e-5, 1500, self.adaptive, int(self.rng.integers(2 ** 31)))
        self.iterations += 1500 * self.n
        P, E = self.quench(X.reshape(self.n, 3))
        if not self.consider(P, E) and self.rng.random() < 0.05:
            self.retarget()


class AdaptiveAnnealing(Annealing):
    name = "sa_adaptive"
    adaptive = True


class Hybrid(Search):
    """Basin hopping: perturb, quench, Metropolis on the quenched energy."""
    name = "hybrid"
    patience = 400

    def on_retarget(self):
        self.cur = None

    def start(self):
        return self.random_packing()

    def perturb(self, P):
        rng, n, L = self.rng, self.n, self.L
        Q = P.copy()
        u = rng.random()
        if u < 0.45:  # move one stressed (or random) square elsewhere
            e = engine.square_stress(P.ravel(), n, L)
            k = int(np.argmax(e * rng.random(n))) if e.max() > 0 and rng.random() < 0.7 else rng.integers(n)
            Q[k] = [*rng.uniform(.5, L - .5, 2), rng.uniform(0, math.pi / 2)]
        elif u < 0.75:  # shake a neighbourhood
            c = rng.uniform(0, L, 2)
            near = ((Q[:, :2] - c) ** 2).sum(axis=1) < rng.uniform(1, 2.5) ** 2
            s = rng.uniform(0.05, 0.6)
            Q[near] += rng.normal(0, s, (int(near.sum()), 3))
        elif u < 0.9:  # rotate a neighbourhood rigidly
            c = rng.uniform(.5, L - .5, 2)
            near = ((Q[:, :2] - c) ** 2).sum(axis=1) < rng.uniform(1, 2) ** 2
            a = rng.uniform(-.8, .8)
            d = Q[near, :2] - c
            Q[near, 0] = c[0] + math.cos(a) * d[:, 0] - math.sin(a) * d[:, 1]
            Q[near, 1] = c[1] + math.sin(a) * d[:, 0] + math.cos(a) * d[:, 1]
            Q[near, 2] += a
        else:
            Q += rng.normal(0, rng.uniform(0.02, 0.2), Q.shape)
        Q[:, :2] = np.clip(Q[:, :2], .5, L - .5)
        return Q

    def step(self):
        if self.cur is None:
            self.cur, self.E = self.quench(self.start())
            self.low, self.idle = self.E, 0
            if self.consider(self.cur, self.E):
                return
        Q, E = self.quench(self.perturb(self.cur))
        if E < self.E or self.rng.random() < math.exp(-(E - self.E) / (0.08 * self.E + 1e-9)):
            fresh = abs(E - self.E) > 1e-9
            self.cur, self.E = Q, E
            if fresh and self.consider(Q, E):
                return
        if E < self.low * (1 - 1e-6):
            self.low, self.idle = E, 0
        else:
            self.idle += 1
            if self.idle > self.patience:
                self.retarget()


class WarmStart(Hybrid):
    """Hybrid started from donor packings (other n) or the incumbent."""
    name = "warm"

    def __init__(self, n, seed=0, init=None, donors=()):
        self.donors = [np.asarray(d) for d in donors]
        super().__init__(n, seed, init)

    def start(self):
        pool = self.donors + [self.best]
        D = to_origin(pool[self.rng.integers(len(pool))])
        D[:, :2] *= self.L / container_side(D)
        while len(D) > self.n:
            D = np.delete(D, self.rng.integers(len(D)), axis=0)
        while len(D) < self.n:
            D = np.vstack([D, [*self.rng.uniform(.5, self.L - .5, 2), self.rng.uniform(0, 1.5)]])
        return D


class Symmetric(Hybrid):
    """Hybrid restricted to packings symmetric about a diagonal or by a half turn.

    The energy is invariant under both maps, so quenching keeps the symmetry;
    we only symmetrise starts and perturbations.
    """
    name = "symmetric"

    def _image(self, P):
        Q = P.copy()
        if self.mode == 0:  # reflection in y = x
            Q[:, 0], Q[:, 1], Q[:, 2] = P[:, 1], P[:, 0], -P[:, 2]
        else:               # half turn
            Q[:, 0], Q[:, 1] = self.L - P[:, 0], self.L - P[:, 1]
        return Q

    def _symmetrise(self, P):
        """Rows 0..h-1 are free, h..2h-1 their images, the rest self-symmetric."""
        h, f = self.h, 2 * self.h
        P[h:f] = self._image(P[:h])
        if self.mode == 0:
            m = P[f:, :2].mean(axis=1)
            P[f:, 0] = P[f:, 1] = m
            P[f:, 2] = math.pi / 4 * (np.round(P[f:, 2] * 4 / math.pi) % 2)
        else:
            P[f:, :2] = self.L / 2
        return P

    def start(self):
        self.mode = int(self.rng.random() < 0.4)
        if self.mode == 0:
            fix = int(self.rng.integers(0, int(self.L) + 1))
            fix += (self.n - fix) % 2
        else:
            fix = self.n % 2
        self.h = (self.n - min(fix, self.n)) // 2
        return self._symmetrise(self.random_packing())

    def perturb(self, P):
        return self._symmetrise(super().perturb(P))


class Bands(Hybrid):
    """Evolves tilted-band seeds: each parameter set is turned into a slightly
    overfull packing, quenched, and ranked by the energy left. Good states are
    then improved by local moves around the tilted region.
    """
    name = "bands"
    size = 24

    def __init__(self, n, seed=0, init=None):
        self.genes = []
        super().__init__(n, seed, init)

    def on_retarget(self):
        self.pop = []  # (E, packing, gene)
        self.idle = 0

    def gene(self):
        rng, L = self.rng, self.L
        old = [g for _, _, g in self.pop if g is not None] or self.genes
        if old and rng.random() < 0.6:
            th, u, v, split, t, tol, side = old[rng.integers(len(old))]
            w = 10 ** rng.uniform(-2, -0.3)
            return (th + rng.normal(0, 0.15 * w), u + rng.normal(0, w), v + rng.normal(0, w), split + rng.normal(0, 3 * w),
                    max(0, t + int(rng.integers(-1, 2))), abs(tol + rng.normal(0, 0.03)), int(rng.integers(2)))
        th = math.pi / 4 + rng.normal(0, 0.08) if rng.random() < 0.6 else rng.uniform(0.1, math.pi / 4)
        return (th, rng.random(), rng.random(), rng.uniform(0.6, 1.4) * L, int(rng.integers(0, max(2, L / 2))),
                rng.uniform(0, 0.2), int(rng.integers(2)))

    def seed_packing(self, g):
        P = band_seed(self.L, *g)
        extra = len(P) - self.n
        if extra < 0 or extra > 3:
            return None
        for _ in range(extra):
            P = np.delete(P, int(np.argmax(engine.square_stress(P.ravel().copy(), len(P), self.L))), axis=0)
        return P

    def local_move(self, P):
        rng, n, L = self.rng, self.n, self.L
        Q = P.copy()
        tilted = np.flatnonzero(np.abs(np.sin(2 * P[:, 2])) > 0.02)
        k = tilted[rng.integers(len(tilted))] if len(tilted) else rng.integers(n)
        near = ((Q[:, :2] - Q[k, :2]) ** 2).sum(axis=1) < rng.uniform(0.9, 3) ** 2
        u = rng.random()
        if u < 0.25:
            e = engine.square_stress(P.ravel(), n, L)
            j = int(np.argmax(e * rng.random(n)))
            Q[j] = [*(Q[k, :2] + rng.normal(0, 1, 2)), rng.uniform(0, math.pi / 2)]
        elif u < 0.7:
            Q[near] += rng.normal(0, rng.uniform(0.05, 0.5), (int(near.sum()), 3))
        elif u < 0.85:
            Q[near, :2] += rng.normal(0, 0.4, 2)
        else:
            Q[near, 2] += rng.normal(0, 0.4)
        Q[:, :2] = np.clip(Q[:, :2], .5, L - .5)
        return Q

    def step(self):
        g = None
        if len(self.pop) < self.size // 2 or self.rng.random() < 0.35:
            P0 = None
            for _ in range(30):
                g = self.gene()
                P0 = self.seed_packing(g)
                if P0 is not None:
                    break
            if P0 is None:
                if self.pop:
                    return
                P0, g = self._fallback(), None
            parent = None
        else:
            r = int(len(self.pop) * self.rng.random() ** 2)  # favour the best
            parent = self.pop[r]
            P0, g = self.local_move(parent[1]), parent[2]
        P, E = self.quench(P0, 800)
        if any(abs(E - e) < 1e-7 + 1e-3 * e for e, _, _ in self.pop):
            self.idle += 1
            return
        if parent is not None and E < parent[0]:
            self.pop = [q for q in self.pop if q is not parent]
        if len(self.pop) < self.size or E < self.pop[-1][0]:
            self.pop.append((E, P, g))
            self.pop.sort(key=lambda q: q[0])
            del self.pop[self.size:]
            self.idle = 0
            if E <= self.pop[0][0]:
                keep = [q[2] for q in self.pop if q[2] is not None][:8]
                if self.consider(P, E):
                    self.genes = keep
        else:
            self.idle += 1
        if self.idle > 150:
            self.genes = [q[2] for q in self.pop if q[2] is not None][:8]
            self.retarget()

    def _fallback(self):
        P = self.best.copy()
        P[:, :2] *= self.L / self.best_L
        return P


class Joins(Bands):
    """Seeds are gadget chains in which one corner collision is allowed (see
    gadgets.py); quenching and local moves then relax the collision."""
    name = "joins"

    def __init__(self, n, seed=0, init=None, gadgets=None):
        self.A = gadgets
        self.k = math.isqrt(n - 1)
        super().__init__(n, seed, init)

    def __getstate__(self):  # the gadget table is large and can be rebuilt
        return {**self.__dict__, "A": None}

    def retarget(self):
        """Aim between the incumbent and the side with collision-free joints."""
        ideal = self.k + self.A.naive.get(self.n, 1.0)
        room = max(self.best_L - ideal, 0.004)
        self.L = max(math.sqrt(self.n) + 1e-3, self.best_L - room * self.rng.uniform(0.05, 1.1))
        self.on_retarget()

    def gene(self):
        return self.rng.choice([0.0, 0.2, 0.5, 0.8]), self.rng.uniform(0, 0.02)

    def seed_packing(self, g):
        rng, L = self.rng, self.L
        got = self.A.build(self.n, L - self.k + g[1], 1, rng, g[0])
        if got is None:
            return None
        P = got[0]
        while len(P) > self.n:
            e = engine.square_stress(P.ravel().copy(), len(P), L)
            P = np.delete(P, int(np.argmax(e + 1e-9 * rng.random(len(P)))), axis=0)
        P = np.ascontiguousarray(P)
        e = engine.square_stress(P.ravel().copy(), self.n, L)
        near = ((P[:, :2] - P[int(np.argmax(e)), :2]) ** 2).sum(axis=1) < rng.uniform(0.8, 3) ** 2
        P[near] += rng.normal(0, rng.uniform(0.02, 0.4), (int(near.sum()), 3))
        return P


class Evolution(Search):
    """Steady-state genetic algorithm with cut-and-splice crossover."""
    name = "evolution"
    size = 20

    def on_retarget(self):
        self.pop = []

    def child(self):
        rng, n, L = self.rng, self.n, self.L
        pick = lambda: min(rng.choice(len(self.pop), 3, replace=False), key=lambda k: self.pop[k][0])
        A = _dihedral(self.pop[pick()][1], L, rng.integers(8))
        B = _dihedral(self.pop[pick()][1], L, rng.integers(8))
        a = rng.uniform(0, 2 * math.pi)
        u = np.array([math.cos(a), math.sin(a)])
        pa, pb = A[:, :2] @ u, B[:, :2] @ u
        k = int(rng.integers(1, n))
        C = np.vstack([A[np.argsort(pa)[:k]], B[np.argsort(-pb)[:n - k]]])
        if rng.random() < 0.3:
            C[rng.integers(n)] = [*rng.uniform(.5, L - .5, 2), rng.uniform(0, 1.5)]
        return C + rng.normal(0, 0.02, C.shape)

    def step(self):
        if len(self.pop) < self.size:
            P, E = self.quench(self.random_packing())
            self.pop.append((E, P))
            self.idle = 0
            self.consider(P, E)
            return
        P, E = self.quench(self.child())
        if any(abs(E - e) < 1e-8 + 1e-5 * e for e, _ in self.pop):
            self.idle += 1
        else:
            w = max(range(len(self.pop)), key=lambda k: self.pop[k][0])
            if E < self.pop[w][0]:
                self.pop[w] = (E, P)
                self.idle = 0
                if self.consider(P, E):
                    return
            else:
                self.idle += 1
        if self.idle > 300:
            self.retarget()


class Adaptive(Search):
    """Bandit over the strategies above, all sharing one incumbent.

    Arms get time slices. The reward of a slice is the relative improvement of
    the incumbent per second, plus a small credit for approaching feasibility
    (quench hit rate). Priors depend on n: random starts work only for small n,
    structured/warm starts are favoured for large n.
    """
    name = "adaptive"
    slice_s = 1.0

    def __init__(self, n, seed=0, init=None, donors=()):
        super().__init__(n, seed, init)
        donors = list(donors)
        S = Structured(n, seed)
        S.run(1)
        if S.best_L < self.best_L:
            self.best, self.best_L = S.best, S.best_L
            self.history.append((0.0, S.best_L))
        donors.append(S.best)
        self.arms = [Hybrid(n, seed), Symmetric(n, seed), Evolution(n, seed), WarmStart(n, seed, donors=donors)]
        if n <= 14:
            self.arms.append(MultiStart(n, seed))
        big = n > 50
        self.score = {a.name: (2.0 if a.name == "warm" else 0.5) if big else 1.0 for a in self.arms}
        self.used = {a.name: 1e-3 for a in self.arms}
        self._share()

    def _share(self):
        for a in self.arms:
            if a.best_L > self.best_L + 1e-10:
                a.best, a.best_L = self.best, self.best_L
                a.retarget()

    def step(self):
        tot = sum(self.used.values())
        ucb = {a.name: self.score[a.name] + 0.7 * math.sqrt(math.log(1 + tot) / (self.used[a.name] + 1))
               for a in self.arms}
        arm = max(self.arms, key=lambda a: ucb[a.name])
        t, q, it, h, tp = arm.elapsed, arm.quenches, arm.iterations, arm.hits, arm.t_polish
        arm.run(t + self.slice_s)
        dt = arm.elapsed - t
        self.used[arm.name] += dt
        self.quenches += arm.quenches - q
        self.iterations += arm.iterations - it
        self.hits += arm.hits - h
        self.t_polish += arm.t_polish - tp
        gain = max(0.0, (self.best_L - arm.best_L) / self.best_L)
        reward = min(3.0, 300 * gain) + arm.hits / max(1, arm.quenches)
        self.score[arm.name] += 0.3 * (reward - self.score[arm.name])
        if gain > 0:
            self.best, self.best_L = arm.best, arm.best_L
            self.last_gain = self.elapsed + time.time() - self._t0
            self.history.append((self.last_gain, self.best_L))
            self._share()


STRATEGIES = {c.name: c for c in (Grid, Structured, MultiStart, Annealing, AdaptiveAnnealing,
                                  Hybrid, Symmetric, Bands, Joins, Evolution, WarmStart, Adaptive)}
