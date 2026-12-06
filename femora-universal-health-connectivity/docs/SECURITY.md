# Security

This is a design for production. The demonstration site holds no real data and no secrets.

## Controls

| # | Control | Detail |
|---|---|---|
| 1 | OAuth 2.0 / OIDC with PKCE | Vendor sign-in on the vendor's page; FEMORA never sees vendor passwords |
| 2 | Granular consent | Separate scopes for wearables, cycle, hospital records, labs, Muse, research |
| 3 | Revocation | Stops future reads immediately and starts deletion of data obtained under the scope |
| 4 | Encryption in transit | TLS 1.2+ everywhere |
| 5 | Encryption at rest | Database, backups and object storage, keys in a managed key service |
| 6 | Server-side token storage | Refresh tokens encrypted, rotated, never in the browser |
| 7 | Secrets management | All keys in a secrets manager; none in front-end code or Pages artifacts |
| 8 | Least privilege | Role-based, time-bound staff access |
| 9 | Audit logging | Append-only record of reads, writes, consent changes, admin actions |
| 10 | Data minimisation | Only data types needed for a stated feature |
| 11 | Provenance | Source, time, transformation and consent scope on each value |
| 12 | Retention and deletion | Defined per data type; documented deletion period |
| 13 | Canadian data residency | Canadian cloud region; sub-processors disclosed |
| 14 | Incident response | Documented plan including breach-notification duties |

## Model calls

- Language-model calls happen only on FEMORA's server, never from the browser.
- Numbers in answers come from the analytics layer; the model explains them.
- Prompts include only the data the user has consented to share with Muse.

## Repository safeguards

- `npm run check:dist` fails the build if the bundle contains API-key patterns, private keys, OAuth client secrets or direct model endpoints.
- A Content-Security-Policy meta tag restricts scripts to the site's own origin.
- No environment variables carry secrets; `BASE_PATH` is the only build variable.

## Before launch

Penetration test, privacy impact assessment, threat model review, and dependency scanning in CI. These require external providers and quotes.
