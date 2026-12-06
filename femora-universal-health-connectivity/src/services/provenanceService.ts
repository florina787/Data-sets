import type { Provenance } from "../types/clinical";

export interface ProvenanceRecord { recordId: string; source: string; sourceRecordId: string; retrievedAt: string; transformedBy: string; kind: Provenance; consentScope: string }

export const provenanceFor = (recordId: string, source: string, sourceRecordId: string, kind: Provenance, scope: string, at = "2026-12-05T14:41:07Z"): ProvenanceRecord =>
  ({ recordId, source, sourceRecordId, retrievedAt: at, transformedBy: "normalizationService v1.0.0 (demonstration)", kind, consentScope: scope });
