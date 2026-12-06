# Storage assumptions

Source of truth: `femora/config/scaling-assumptions.json`. These are planning assumptions, not measurements. Replace them with measured averages once real, consented usage exists.

| Profile | Symptoms/mo | Cycle/mo | Wearable events/day × bytes | Documents | Record bytes |
|---|---|---|---|---|---|
| A, lightweight | 20 | 2 | 6 × 300 B | 1 × 0.5 MB | 600 |
| B, normal wearable | 30 | 2 | 60 × 400 B | 4 × 1.5 MB | 800 |
| C, high-frequency | 40 | 2 | 2,880 × 250 B | 15 × 4 MB | 800 |

Overheads: indexes 35% of table data; backups 2× (DB + index); model artefacts 8 GB; research datasets 2 GB.

Profile C sends raw wearable events to **object storage** and keeps 6 daily summary rows per user in the database.

**Logical vs billable:** logical = bytes actually stored. Billable DB = provisioned capacity = max(10 GB, ceil((DB + index) × 1.3)). Managed databases bill provisioned disk, not used bytes, so the two are shown separately.
