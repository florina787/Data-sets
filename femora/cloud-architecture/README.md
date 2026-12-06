# FEMORA Cloud Architecture

An interactive, animated site that shows how FEMORA can grow from a $0 local prototype to an enterprise-scale health intelligence platform on Google Cloud, AWS, a hybrid setup or local hardware.

**This is a demonstration.** It uses synthetic data only, has no live backend, and deploys no cloud resources. Costs are estimates unless they're marked verified (checked against official pricing pages on 2026-12-06).

## Sections
1. Executive Overview · 2. System Architecture · 3. Five Stages (with a 1 → 1,000,000-user growth simulator) · 4. Data Ingestion & Lineage · 5. Survey Intelligence (synthetic research pipeline) · 6. LLM Selection & Training · 7. Context Engineering · 8. Wearables · 9. Model Routing · 10. Google Cloud · 11. AWS · 12. GCP vs AWS · 13. Storage Calculator · 14. Cost Estimator · 15. Security & Governance · 16. Migration Roadmap · 17. Glossary

## Run locally
```bash
cd femora/cloud-architecture
npm ci
npm run dev        # http://localhost:5173
npm test           # unit + navigation tests
npm run build      # typecheck + production build into dist/
```

## Configuration
Prices and assumptions are not hard-coded in components. They come from:
- `femora/config/cloud-pricing.json`: unit prices and free allowances. Each has a `status` (`verified` or `estimate`) and a `source`.
- `femora/config/scaling-assumptions.json`: stages, usage profiles A/B/C and overheads.

To update prices, edit the JSON, then rebuild. Always confirm with the official calculators before you spend money.

## Deployment
The site is built with `base: "./"` and hash routing, so it works from any sub-path. The FEMORA Pages workflow builds it and copies `dist/` to `femora/web/dist/cloud-architecture/`. That serves it at `/<repo>/cloud-architecture/` next to the existing app, without changing any existing route.

## Structure
- `src/data/`: components, stages, content and the config loader
- `src/logic/`: storage, cost, routing, research, models, growth and wearables (pure functions, unit-tested)
- `src/components/`: shell, diagrams and the provider page
- `src/pages/`: one file per section

See `femora/docs/cloud-scaling-roadmap.md` and the related documents for the reasoning behind each choice.

Created by Florina Regius · florinaregius@yahoo.com
