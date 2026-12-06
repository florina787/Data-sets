// Storage planning model. Logical data size and billable storage are reported separately.
import { SCALING, type ProfileId } from "../data/config";

export interface StorageInputs {
  users: number; symptomRecordsPerMonth: number; cycleRecordsPerMonth: number; structuredRecordBytes: number;
  wearableEventsPerDay: number; wearableEventBytes: number; documentsPerUser: number; documentMb: number;
  retentionMonths: number; backupMultiplier: number; indexOverheadRatio: number; modelStorageGb: number; researchDatasetGb: number;
  /** Raw high-frequency wearable events go to object storage; the database keeps daily summaries. */
  rawWearableToObject: boolean;
}
export interface StorageResult {
  perUserMonthBytes: number; databaseGb: number; indexGb: number; objectGb: number; backupGb: number; modelGb: number; researchGb: number;
  logicalGb: number; billableDbGb: number; monthlyGrowthGb: number;
}
const GB = 1e9; const DAYS = 30.4;
const SUMMARY_ROWS_PER_DAY = 6; // daily summary rows kept in the database when raw events go to object storage

export function profileInputs(id: ProfileId, users = 1000): StorageInputs {
  const p = SCALING.profiles[id]; const o = SCALING.overheads;
  return { users, symptomRecordsPerMonth: p.symptomRecordsPerMonth, cycleRecordsPerMonth: p.cycleRecordsPerMonth, structuredRecordBytes: p.structuredRecordBytes,
    wearableEventsPerDay: p.wearableEventsPerDay, wearableEventBytes: p.wearableEventBytes, documentsPerUser: p.documentsPerUser, documentMb: p.documentMb,
    retentionMonths: 24, backupMultiplier: o.backupMultiplier.value, indexOverheadRatio: o.indexOverheadRatio.value, modelStorageGb: o.modelStorageGb.value,
    researchDatasetGb: o.researchDatasetGb.value, rawWearableToObject: id === "C" };
}

export function storage(i: StorageInputs): StorageResult {
  const structured = (i.symptomRecordsPerMonth + i.cycleRecordsPerMonth) * i.structuredRecordBytes;
  const wearableRaw = i.wearableEventsPerDay * DAYS * i.wearableEventBytes;
  const wearableDb = i.rawWearableToObject ? SUMMARY_ROWS_PER_DAY * DAYS * i.wearableEventBytes : wearableRaw;
  const dbPerUserMonth = structured + wearableDb;
  const objPerUserMonth = i.rawWearableToObject ? wearableRaw : 0;
  const months = Math.max(0, i.retentionMonths);
  const databaseGb = (i.users * dbPerUserMonth * months) / GB;
  const indexGb = databaseGb * i.indexOverheadRatio;
  const objectGb = (i.users * (objPerUserMonth * months + i.documentsPerUser * i.documentMb * 1e6)) / GB;
  const backupGb = (databaseGb + indexGb) * i.backupMultiplier;
  const logicalGb = databaseGb + indexGb + objectGb + backupGb + i.modelStorageGb + i.researchDatasetGb;
  // Managed databases bill provisioned capacity: headroom for growth and a provider minimum (estimate: 30%, 10 GB).
  const billableDbGb = Math.max(10, Math.ceil((databaseGb + indexGb) * 1.3));
  const monthlyGrowthGb = (i.users * (dbPerUserMonth * (1 + i.indexOverheadRatio) * (1 + i.backupMultiplier) + objPerUserMonth)) / GB;
  return { perUserMonthBytes: dbPerUserMonth + objPerUserMonth, databaseGb, indexGb, objectGb, backupGb, modelGb: i.modelStorageGb, researchGb: i.researchDatasetGb, logicalGb, billableDbGb, monthlyGrowthGb };
}

export function fmtBytes(gb: number) {
  if (gb >= 1000) return `${(gb / 1000).toFixed(2)} TB`;
  if (gb >= 1) return `${gb.toFixed(gb >= 100 ? 0 : 1)} GB`;
  return `${(gb * 1000).toFixed(gb * 1000 >= 10 ? 0 : 1)} MB`;
}
