# Security and governance

The prototype and public demo use **synthetic data only**. Before any real, identifiable health information is stored, all of the following must be in place:

1. Identity & authentication (managed OIDC, MFA for staff; user ID derived from the verified token)
2. Authorisation (per-user access checks, least privilege)
3. Consent management (per data type and purpose, versioned, revocable)
4. Encryption in transit (TLS 1.2+)
5. Encryption at rest (CMEK at enterprise stage)
6. Secrets management (no secrets in code, frontend env vars, browser storage or Pages artefacts)
7. Audit logging (append-only; no health text in application logs)
8. Data minimisation (context assembly sends only what's needed)
9. Data separation (five data classes, separate stores)
10. Data residency (Canadian regions for identifiable data)
11. Retention & deletion (per class; user export/delete)
12. Backups & DR (encrypted, PITR, tested restores)
13. AI safety (deterministic rules first; labelled outputs; no diagnosis; escalation)
14. Vendor & model review (licence, DPA, residency)
15. Incident response (runbook, notification duties)

**Legal:** whether PHIPA, PIPEDA or other laws apply depends on how FEMORA operates and needs a legal assessment. This project doesn't claim compliance or clinical validation.

Never upload identifiable user data to public repositories or Hugging Face Spaces. Never train on identifiable patient information.
