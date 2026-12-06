# Components

```
src/
  App.tsx                     Hash routing, lazy-loaded pages, motion context
  components/
    Navigation/Shell.tsx      Sidebar, mobile drawer, motion toggle, demo banner, prev/next, footer
    Architecture3D/scene.ts   Three.js scene: hub, clusters, particle streams, picking, expand mode
    Architecture3D/webgl.ts   WebGL detection (kept separate so three.js loads only when needed)
    Architecture3D/Architecture2D.tsx  SVG fallback with the same interactions
    IntegrationCards/         Ecosystem orbit and integration detail panel
    shared/ui.tsx             PageHeader, Card, Tabs, SidePanel, Notice, Sources, KV, Bullets, CountUp
  data/                       Integrations (with sources), synthetic patient, architecture, devices, FHIR examples, plan
  services/
    mockIntegrationService.ts Simulator state machine (no network)
    normalizationService.ts   Raw → canonical record with validation and verified codes only
    intelligenceService.ts    Baselines, cycle stats, forecast, pattern scenarios
    consentService.ts         Consent decisions, revocation, read checks
    costService.ts            Scenario totals, scale cost, revenue, break-even
  pages/                      One file per section (18)
  __tests__/                  Service and UI tests
```

## Conventions

- Pure logic lives in `services/` and is unit-tested; pages only render.
- Every animation respects the Motion setting (`useReduced()`), which defaults to the OS preference.
- Charts have `role="img"` and an `aria-label`; the 3D view has a 2D alternative.
- Synthetic data is always labelled as such.
