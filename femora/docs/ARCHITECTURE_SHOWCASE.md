# Architecture showcase

Two public pages present the FEMORA platform to leadership:

- **`/architecture`**: *FEMORA — Connected Women's Health Intelligence*. It has 14 sections: executive overview, vision, an isometric 3D architecture with 13 layers, the wearable ecosystem, Clinical Lens, global data access, the menopause evidence engine, Muse intelligence, the personal health timeline, privacy and governance, cost and alternatives, the roadmap, leadership decisions, and references.
- **`/architecture/wearables`**: the wearable ecosystem, in 16 sections. It includes an interactive map (zoom, pan, select and highlight paths, built-today vs planned, low-cost / balanced / enterprise tiers, reset), the FEMORA Universal Wearable Data Layer, adapters, the canonical schema, a metric matrix, Options A–D, a cost calculator, a priority matrix, phases 0–6, privacy, and the vendor capability registry.

Both pages have an **Executive / Technical** view switch, a full-screen **Present** mode (arrow keys, **N** for speaker notes, **Esc** to exit), **Print / PDF** with a print stylesheet, and a status legend that stays visible.

## Rules the content follows

- **Statuses.** Every layer, phase and region carries one of six statuses: Implemented, Demonstration, Backend required, Native app required, External approval required, or Research required (`src/architecture/data/status.ts`).
- **Vendor facts.** Every vendor fact comes from that vendor's own developer documentation, read on 2026-12-04. Each entry has a source URL, a verification date and an access status (`data/vendors.ts`). Anything not found is marked *not verified*, which does not mean unsupported. No vendor pricing is listed, because none was verified.
- **Cost calculator.** The calculator starts at zero. The team enters its own quotes or loads round *illustrative inputs* that are labelled as not quotes (`logic/cost.ts`).
- **Clinical Lens.** Clinical Lens uses a synthetic report that is labelled as such. Extraction and validation really run in the browser. A number without a unit is never interpreted and a missing value is never filled in. Only results she confirms become FHIR-shaped `Observation`s, and they stay `preliminary` (`logic/labReport.ts`). LOINC codes are shown to illustrate the shape and must be verified before production.
- **Muse demos.** The Muse demos run the real local engine (`ui/museBridge.ts`), with no model and no network.
- **Record access.** Record access is described only through legitimate, authorised routes. FEMORA never scrapes portals, bypasses MFA, stores portal passwords or impersonates a patient.
- **Research data.** Research datasets are cited as population context. Restricted datasets (the SWAN NIA Biobank route, WHI via BioLINCC) are not used commercially or as training data.
- **Hosting.** GitHub Pages hosts only this public demonstration. GitHub states that Pages is not intended for commercial SaaS. The secure backend (FastAPI, PostgreSQL, OAuth secrets) is designed and not deployed.

## Tests

`src/__tests__/architecture.test.ts` checks:

- the cost formulas, including break-even and scenarios, and that no prices are built in;
- extraction against its source spans, the unit-required and no-filling rules, and that FHIR output is preliminary and synthetic;
- that every registry entry has a source and a date, that no vendor entry claims a diagnosis, that there are 13 layers, and that the roadmap runs from phase 0 to phase 6.

Both pages pass automated WCAG 2 A/AA checks (axe-core).
