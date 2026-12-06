# Integration strategy

## Principle: connect, don't rebuild

FEMORA doesn't build hardware. It reads data that already exists, with the user's permission, and normalizes it.

## Order of work

| Priority | Integration | Why first | Route |
|---|---|---|---|
| P1 | Apple Health (HealthKit) | Largest single source on iPhone; aggregates many third-party devices | Native iOS app |
| P1 | Android Health Connect | Same role on Android, including Samsung Galaxy Watch data | Native Android app |
| P1 | Samsung Health | Via Health Connect at no partnership cost; direct SDK later if needed | Health Connect, then Samsung Health Data SDK (partnership) |
| P2 | Oura | Public OAuth API, strong sleep and temperature data | Server-side OAuth 2.0 |
| P2 | Google Health API (Fitbit data) | Replaces the retired Fitbit Web API | Server-side Google OAuth 2.0 |
| P2 | Epic (SMART on FHIR) | Patient-facing FHIR R4 apps documented publicly | SMART on FHIR app registration |
| P3 | Garmin | Strong women's-health API but needs programme approval | Garmin Connect Developer Program |
| P3 | WHOOP | Public OAuth API and webhooks | Server-side OAuth 2.0 |
| P3 | Clinical aggregators (e.g. Guava) | Breadth of US provider coverage | Commercial contract |

## Adapter pattern

Every source implements the same interface (see the *Wearable Integration Studio* section for code):

```python
class WearableAdapter(Protocol):
    source: str                      # "apple_health", "health_connect", "oura", ...
    data_types: set[str]             # metrics this adapter can provide

    async def connect(self, user_id: str) -> "ConnectResult": ...      # OAuth or app-side permission
    async def fetch_since(self, user_id: str, cursor: str | None) -> tuple[list[dict], str]: ...
    def normalize(self, raw: dict) -> "CanonicalRecord": ...           # units, codes, provenance
    async def revoke(self, user_id: str) -> None: ...                  # delete tokens, stop sync
```

Adding a new device means writing one adapter; the intelligence layer doesn't change.

## Rules

- Different measures stay different: Apple's HRV is SDNN, Health Connect's is RMSSD. They are never merged.
- Wrist temperature during sleep is a device estimate, not body temperature.
- A numeric result without a unit is quarantined, not guessed.
- Each integration lists its verified sources and the date they were checked.
