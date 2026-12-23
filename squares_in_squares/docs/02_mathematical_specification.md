# Mathematical specification

A packing is (x_i, y_i, t_i), i = 1..n: centre and rotation of a unit square. The square has 90
degree symmetry, so t is reduced to [-pi/4, pi/4].

**Vertices.** c_i + R(t_i)(+-1/2, +-1/2).

**Extent.** A square turned by t has half-width h(t) = (|cos t| + |sin t|)/2 along both axes.

**Container.** L = max(max(x_i + h_i) - min(x_i - h_i), max(y_i + h_i) - min(y_i - h_i)).

**Non-overlap.** With d = c_j - c_i, the signed gap along a unit normal u of either square is
g_u = |d.u| - 1/2 - h(t_j - t_i). By the separating axis theorem two convex polygons have disjoint
interiors iff some edge normal separates them, so the pair is feasible iff max_u g_u >= 0 over the
4 normals. Touching (g = 0) is allowed. Centres more than sqrt(2) apart never overlap.

**Lower bound.** Area gives L >= sqrt(n), which is also the score's normaliser. Nothing here proves
optimality for a non-square n, and no result in this repository is claimed optimal.

**Score.** S = sum over n of L_n/sqrt(n) - 1.

## Certification (`sis/validate.py`)

The decimal strings of the CSV are converted to integers scaled by 2^240. Sums and products are
exact integers; only cos and sin are rounded, with an explicit error bound carried through the gap
formula. A pair passes only if its gap exceeds that bound. Angle 0 has exact cos and sin, so exactly
touching upright squares pass. The module shares no gap code with the optimiser. Tests compare it
with the float SAT, float SAT with polygon clipping (shapely), and it with the official metric.

## Optimisation

1. **Penalty quench.** At fixed L minimise E = sum of squared overlaps (pairs and walls) by L-BFGS.
   E = 0 iff the packing fits.
2. **SLP polish.** Minimise L subject to the linearised gap constraints within a trust radius.
   h is a maximum of smooth pieces, so all pieces that can be active are kept as constraints.
   Stretching centres by 1+v removes any violation v at a cost of about L v, so an elastic penalty
   slightly above L is exact. Solving in units of the trust radius gives sides good to about 1e-15.
3. **Closed forms.** A 45 degree band of w rows between two upright corner grids, with square or
   staircase pieces in the other two corners (Goebel's and similar published families), plus:
   *border*, n in side L gives n + 2 floor(L) + 1 in side L + 1; and
   *drop*, n + 1 gives n in the same side.
