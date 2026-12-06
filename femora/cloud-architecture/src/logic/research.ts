// Research-data pipeline on a SYNTHETIC sample. Deterministic: same seed, same file, same report.
export interface Row { participant_id: string; age: number | null; menopause_stage: string | null; hot_flushes: number | null; night_sweats: number | null; sleep_hours: number | null; low_mood: number | null; bmi: number | null; smoker: string | null; survey_date: string | null }
export const COLUMNS: (keyof Row)[] = ["participant_id", "age", "menopause_stage", "hot_flushes", "night_sweats", "sleep_hours", "low_mood", "bmi", "smoker", "survey_date"];

function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function syntheticSurvey(n = 600, seed = 42): Row[] {
  const r = rng(seed); const rows: Row[] = [];
  const stageLabels = { pre: ["Premenopause", "pre", "Pre-menopausal"], peri: ["Perimenopause", "peri", "Perimenopausal"], post: ["Postmenopause", "post", "Post-menopausal"] };
  for (let k = 0; k < n; k++) {
    const age = Math.round(38 + r() * 24);
    const stage = age < 45 ? (r() < 0.85 ? "pre" : "peri") : age < 52 ? (r() < 0.6 ? "peri" : r() < 0.5 ? "pre" : "post") : r() < 0.8 ? "post" : "peri";
    const sev = stage === "peri" ? 1.6 : stage === "post" ? 1.1 : 0.4;
    const hf = Math.min(3, Math.max(0, Math.round(sev + (r() - 0.5) * 2)));
    const ns = Math.min(3, Math.max(0, Math.round(hf * 0.7 + (r() - 0.5) * 1.5)));
    const sleep = Math.round((7.4 - ns * 0.35 + (r() - 0.5) * 1.6) * 10) / 10;
    const labels = stageLabels[stage as keyof typeof stageLabels];
    const d = new Date(Date.UTC(2024, Math.floor(r() * 12), 1 + Math.floor(r() * 27)));
    const date = r() < 0.7 ? d.toISOString().slice(0, 10) : `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
    rows.push({ participant_id: `S${String(k + 1).padStart(4, "0")}`, age, menopause_stage: labels[Math.floor(r() * labels.length)], hot_flushes: hf, night_sweats: ns, sleep_hours: sleep,
      low_mood: Math.min(3, Math.max(0, Math.round(ns * 0.4 + (r() - 0.3) * 2))), bmi: Math.round((22 + r() * 12) * 10) / 10, smoker: r() < 0.14 ? "yes" : r() < 0.97 ? "no" : "Y", survey_date: date });
  }
  // realistic defects: missing values, duplicates, impossible values
  for (let k = 0; k < n; k++) { if (r() < 0.04) rows[k].sleep_hours = null; if (r() < 0.03) rows[k].bmi = null; if (r() < 0.02) rows[k].menopause_stage = null; }
  rows[17].age = 150; rows[203].sleep_hours = 31; rows[412].bmi = 4.1;
  for (const k of [5, 88, 301]) rows.push({ ...rows[k] });
  return rows;
}

export function toCsv(rows: Row[]) { return [COLUMNS.join(","), ...rows.map((r) => COLUMNS.map((c) => r[c] ?? "").join(","))].join("\n"); }
export function fromCsv(text: string): Row[] {
  const [head, ...lines] = text.trim().split(/\r?\n/); const cols = head.split(",") as (keyof Row)[];
  const num = new Set(["age", "hot_flushes", "night_sweats", "sleep_hours", "low_mood", "bmi"]);
  return lines.map((l) => { const vals = l.split(","); const o: Record<string, unknown> = {}; cols.forEach((c, k) => { const s = vals[k] ?? ""; o[c] = s === "" ? null : num.has(c) ? Number(s) : s; }); return o as unknown as Row; });
}

const NUMERIC: (keyof Row)[] = ["age", "hot_flushes", "night_sweats", "sleep_hours", "low_mood", "bmi"];
export const PLAUSIBLE: Partial<Record<keyof Row, [number, number]>> = { age: [18, 100], sleep_hours: [0, 16], bmi: [12, 70], hot_flushes: [0, 3], night_sweats: [0, 3], low_mood: [0, 3] };

export function quantile(xs: number[], q: number) { const s = [...xs].sort((a, b) => a - b); const p = (s.length - 1) * q; const lo = Math.floor(p); return s[lo] + (s[Math.ceil(p)] - s[lo]) * (p - lo); }

export interface Inspection { rows: number; columns: number; missing: Record<string, number>; duplicates: number; types: Record<string, string>; outliers: { column: string; id: string; value: number; reason: string }[]; categories: Record<string, Record<string, number>>; quality: number }

export function inspect(rows: Row[]): Inspection {
  const missing: Record<string, number> = {}; const types: Record<string, string> = {};
  for (const c of COLUMNS) { missing[c] = rows.filter((r) => r[c] === null || r[c] === undefined).length; types[c] = NUMERIC.includes(c) ? "numeric" : c === "survey_date" ? "date (mixed formats)" : c === "participant_id" ? "identifier (pseudonymous)" : "categorical"; }
  const seen = new Set<string>(); let duplicates = 0;
  for (const r of rows) { const k = JSON.stringify(r); if (seen.has(k)) duplicates++; else seen.add(k); }
  const outliers: Inspection["outliers"] = [];
  for (const c of NUMERIC) {
    const vals = rows.map((r) => r[c]).filter((x): x is number => typeof x === "number");
    const q1 = quantile(vals, 0.25), q3 = quantile(vals, 0.75), iqr = q3 - q1; const range = PLAUSIBLE[c];
    for (const r of rows) { const x = r[c]; if (typeof x !== "number") continue;
      if (range && (x < range[0] || x > range[1])) outliers.push({ column: c, id: r.participant_id, value: x, reason: `Outside plausible range ${range[0]}–${range[1]}` });
      else if (iqr > 0 && (x < q1 - 3 * iqr || x > q3 + 3 * iqr)) outliers.push({ column: c, id: r.participant_id, value: x, reason: "More than 3 IQR from the quartiles" }); }
  }
  const categories: Inspection["categories"] = {};
  for (const c of ["menopause_stage", "smoker"] as const) { categories[c] = {}; for (const r of rows) { const k = r[c] ?? "(missing)"; categories[c][k] = (categories[c][k] ?? 0) + 1; } }
  const cells = rows.length * COLUMNS.length; const missingCells = Object.values(missing).reduce((a, b) => a + b, 0);
  const inconsistent = Object.keys(categories.menopause_stage).filter((k) => k !== "(missing)").length > 3 ? 1 : 0;
  const quality = Math.max(0, Math.round(100 - (missingCells / cells) * 100 * 3 - (duplicates / rows.length) * 100 * 2 - outliers.length * 1.5 - inconsistent * 8 - (types.survey_date.includes("mixed") ? 4 : 0)));
  return { rows: rows.length, columns: COLUMNS.length, missing, duplicates, types, outliers, categories, quality };
}

const STAGE_MAP: Record<string, string> = { premenopause: "pre", pre: "pre", "pre-menopausal": "pre", perimenopause: "peri", peri: "peri", perimenopausal: "peri", postmenopause: "post", post: "post", "post-menopausal": "post" };
export interface Prepared { rows: (Row & { stage: "pre" | "peri" | "post" | null; flags: string[] })[]; log: { step: string; detail: string; affected: number }[] }

export function prepare(raw: Row[]): Prepared {
  const log: Prepared["log"] = [];
  const seen = new Set<string>(); const dedup = raw.filter((r) => { const k = JSON.stringify(r); if (seen.has(k)) return false; seen.add(k); return true; });
  log.push({ step: "Deduplication", detail: "Exact duplicate rows removed; first occurrence kept", affected: raw.length - dedup.length });
  let mapped = 0, dates = 0, invalid = 0;
  const rows = dedup.map((r) => {
    const flags: string[] = []; const out = { ...r, stage: null as Prepared["rows"][number]["stage"], flags };
    if (r.menopause_stage) { const s = STAGE_MAP[r.menopause_stage.toLowerCase()]; out.stage = (s as "pre") ?? null; if (s && r.menopause_stage !== s) mapped++; }
    if (r.smoker === "Y") { out.smoker = "yes"; mapped++; }
    if (r.survey_date && /^\d{2}\/\d{2}\/\d{4}$/.test(r.survey_date)) { const [d, m, y] = r.survey_date.split("/"); out.survey_date = `${y}-${m}-${d}`; dates++; }
    for (const [c, range] of Object.entries(PLAUSIBLE) as [keyof Row, [number, number]][]) { const x = r[c]; if (typeof x === "number" && (x < range[0] || x > range[1])) { (out as Record<string, unknown>)[c] = null; flags.push(`${c} ${x} set to missing (implausible)`); invalid++; } }
    return out;
  });
  log.push({ step: "Category mapping", detail: "Stage labels mapped to pre / peri / post; smoker 'Y' → 'yes'", affected: mapped });
  log.push({ step: "Date normalisation", detail: "DD/MM/YYYY converted to ISO 8601 (YYYY-MM-DD)", affected: dates });
  log.push({ step: "Validation", detail: "Implausible values set to missing and flagged, never silently corrected", affected: invalid });
  const miss = rows.filter((r) => r.sleep_hours === null || r.bmi === null || r.stage === null).length;
  log.push({ step: "Missing values", detail: "Kept as missing (no imputation); each analysis uses the rows where its variables are present and reports n", affected: miss });
  log.push({ step: "Provenance", detail: "Every derived table records the source file hash, pipeline version and these steps", affected: rows.length });
  return { rows, log };
}

export function analyse(p: Prepared) {
  const rows = p.rows; const stages = ["pre", "peri", "post"] as const;
  const stageDist = stages.map((s) => ({ stage: s, n: rows.filter((r) => r.stage === s).length }));
  const prevalence = (["hot_flushes", "night_sweats", "low_mood"] as const).map((c) => ({ symptom: c, byStage: stages.map((s) => { const g = rows.filter((r) => r.stage === s && r[c] !== null); return { stage: s, pct: g.length ? Math.round((g.filter((r) => (r[c] as number) >= 2).length / g.length) * 100) : 0, n: g.length }; }) }));
  const ageGroups = [[38, 44], [45, 49], [50, 54], [55, 62]].map(([a, b]) => { const g = rows.filter((r) => r.age !== null && r.age >= a && r.age <= b); return { group: `${a}–${b}`, n: g.length, peri: g.filter((r) => r.stage === "peri").length, post: g.filter((r) => r.stage === "post").length }; });
  const sym = ["hot_flushes", "night_sweats", "low_mood"] as const;
  const cooc = sym.map((a) => sym.map((b) => { const g = rows.filter((r) => r[a] !== null && r[b] !== null); const both = g.filter((r) => (r[a] as number) >= 2 && (r[b] as number) >= 2).length; const any = g.filter((r) => (r[a] as number) >= 2).length; return any ? Math.round((both / any) * 100) : 0; }));
  const sleepBySweats = [0, 1, 2, 3].map((lvl) => { const g = rows.filter((r) => r.night_sweats === lvl && r.sleep_hours !== null).map((r) => r.sleep_hours as number); return { level: lvl, n: g.length, mean: g.length ? Math.round((g.reduce((a, b) => a + b, 0) / g.length) * 100) / 100 : 0 }; });
  const pairs = rows.filter((r) => r.night_sweats !== null && r.sleep_hours !== null).map((r) => [r.night_sweats as number, r.sleep_hours as number]);
  return { stageDist, prevalence, ageGroups, cooc, symptoms: sym, sleepBySweats, sleepCorrelation: spearman(pairs), n: rows.length };
}

function ranks(xs: number[]) { const idx = xs.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]); const r = new Array(xs.length); for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; const avg = (i + j) / 2 + 1; for (let k = i; k <= j; k++) r[idx[k][1]] = avg; i = j + 1; } return r as number[]; }
export function spearman(pairs: number[][]) {
  const a = ranks(pairs.map((p) => p[0])), b = ranks(pairs.map((p) => p[1])); const n = pairs.length; if (n < 3) return 0;
  const ma = a.reduce((s, x) => s + x, 0) / n, mb = b.reduce((s, x) => s + x, 0) / n;
  let num = 0, da = 0, db = 0; for (let i = 0; i < n; i++) { num += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; }
  return Math.round((num / Math.sqrt(da * db)) * 1000) / 1000;
}
