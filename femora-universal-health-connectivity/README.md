# FEMORA Universal Health Connectivity Hub

> **This repository is an architectural and product demonstration using synthetic data. It is not connected to live hospital systems and must not be used to process real patient health information.**

An interactive showcase of how FEMORA would connect the health data women already have (phones, wearables, hospitals, labs and women's-health apps) into one consented, explainable record, and what building it would take.

**Live site:** https://florina787.github.io/femora-universal-health-connectivity/

## What's inside

| Group | Sections |
|---|---|
| Story | Executive overview · Ecosystem landscape (verified integration matrix, competitive matrix) |
| Architecture | 3D connectivity architecture (Three.js, with a 2D fallback) · 16-stage end-to-end journey · Wearable integration studio (Apple, Samsung/Health Connect, Fitbit/Google Health API, Garmin, Oura, adapter interface) · Live data-flow simulator · Clinical data normalization (FHIR R4, LOINC, UCUM, provenance) |
| Intelligence | Women's health intelligence (baselines, cycle, hormonal, menopause, metabolic, thyroid, recovery) · Patterns & forecasting · FEMORA Muse (simulated, with evidence graph) · Product experience (dashboard, calendar, notifications, insights, monthly report, Apple Watch connection journey) |
| Trust | Security & privacy (14 controls, consent and revocation simulator, PIPEDA/PHIPA/GDPR/HIPAA, wellness vs medical device) · Deployment options |
| Business | Cost & financial model (CAD/USD, scenarios, development models, user-scale calculator, revenue and break-even) · Editable roadmap · Risk register · Executive summary · 14-slide leadership presentation |

## Honesty rules the code follows

- **Synthetic data only.** The patient "Sarah Thompson" is fictional and every record is generated from a fixed seed.
- **No invented codes.** LOINC codes were checked against the U.S. National Library of Medicine's Clinical Tables service on 6 December 2026. Anything not verified is shown as *unmapped* or *proposed*. SNOMED CT and drug terminologies are left unmapped because they need a licensed terminology service.
- **No invented prices.** Only fees checked against vendor pages are marked *verified* (Apple Developer Program USD 99/yr, Google Play USD 25 one-time). Everything else is an editable *assumption* or *contact vendor*.
- **No fake connectivity.** Nothing calls a hospital, wearable, or language-model API. Muse answers are assembled by deterministic rules from the synthetic record.
- **No secrets.** `npm run check:dist` scans the built bundle for API-key patterns and direct model endpoints and fails the build if it finds any.

## Run locally

```bash
npm ci
npm run dev        # http://localhost:5173/femora-universal-health-connectivity/
npm test           # unit + component tests (Vitest)
npm run build      # type-check, production build, 404.html for Pages
npm run check:dist # secret scan of dist/
```

Requires Node 20+.

### Configuration

| Variable | Default | Purpose |
|---|---|---|
| `BASE_PATH` | `/femora-universal-health-connectivity/` | Base path for the build (set `/` to serve from a root). |

There are no API keys to configure, on purpose.

## Deployment

`.github/workflows/deploy.yml` runs tests, builds, scans the bundle and publishes `dist/` to GitHub Pages on every push to `main`. In the repository's **Settings → Pages**, the source must be **GitHub Actions**.

## Technology

React 19, TypeScript (strict), Vite, Tailwind CSS 4, Three.js, Framer Motion, Recharts, Lucide icons, Vitest and Testing Library. Hash-based routing so deep links work on GitHub Pages. Sections are lazy-loaded; three.js loads only when the 3D view is opened.

## Accessibility

Keyboard-reachable controls, visible focus, ARIA labels on charts and the 3D view, a 2D alternative to the 3D scene, and a **Motion** toggle that follows the operating system's reduced-motion setting.

## Limitations

- GitHub Pages is a static host: no server, database, secrets or real health data. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for where each part runs in production.
- Vendor facts were checked on 6 December 2026 and can change; each integration lists its sources and check date.
- No clinical validation has been performed. Forecast and pattern outputs are illustrations computed from synthetic data.

## Documentation

[Architecture](docs/ARCHITECTURE.md) · [Integration strategy](docs/INTEGRATION_STRATEGY.md) · [API feasibility](docs/API_FEASIBILITY.md) · [Security](docs/SECURITY.md) · [Privacy](docs/PRIVACY.md) · [Cost model](docs/COST_MODEL.md) · [Implementation roadmap](docs/IMPLEMENTATION_ROADMAP.md) · [Components](docs/COMPONENTS.md)

---

Created by Florina Regius · florinaregius@yahoo.com
