// Response quality checks, applied to every reply (local or hosted) before it is shown.
import { DISMISSIVE } from "../../modules/conversation/persona";

export interface QualityResult { text: string; notes: string[]; ungroundedNumbers: string[] }
export const LENGTH_BUDGET = { brief: 480, normal: 1600, detailed: 2800 };

/** grounding: all text Muse was allowed to draw on (knowledge entries, facts, the user's own words). */
export function checkQuality(text: string, opts: { brief: boolean; detailed: boolean; grounding: string; allowQuestion: boolean; userText: string; recentAssistant?: string[] }): QualityResult {
  const notes: string[] = [];
  let out = text.trim();

  // 0. Don't repeat long sentences Muse said in its last few replies (keeps follow-ups moving forward).
  if (opts.recentAssistant?.length) {
    const said = new Set(opts.recentAssistant.join(" ").split(/(?<=[.!?])\s+|\n/).map((x) => x.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim()).filter((x) => x.length > 50));
    const filtered = out.split("\n").map((line) => line.split(/(?<=[.!?])\s+/).filter((sent) => !said.has(sent.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim()) || /\?\s*$/.test(sent)).join(" ")).join("\n").replace(/\n{3,}/g, "\n\n").trim();
    if (filtered !== out && filtered.replace(/[^a-z]/gi, "").length > 60) { out = filtered; notes.push("removed-repeated-sentence"); }
  }

  // 1. Duplicate sentences (can happen when personalisation repeats a detail).
  const seen = new Set<string>();
  out = out.split("\n").map((line) => line.split(/(?<=[.!?])\s+/).filter((sent) => { const k = sent.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim(); if (k.length > 20 && seen.has(k)) { notes.push("removed-duplicate-sentence"); return false; } seen.add(k); return true; }).join(" ")).join("\n").replace(/\n{3,}/g, "\n\n");

  // 2. Never echo the user's question back as an opener.
  const u = opts.userText.trim().toLowerCase();
  if (u.length > 12 && out.toLowerCase().startsWith(u)) { out = out.slice(u.length).trim(); notes.push("removed-echo"); }

  // 3. At most one question to the user.
  const lines = out.split("\n");
  const Q = /[^.!?\n]*\?/g;
  const isList = (l: string) => /^[-*]|^\*\*/.test(l.trim());
  const total = lines.reduce((n, l) => n + (isList(l) ? 0 : (l.match(Q) ?? []).length), 0);
  if (total > 1 || (!opts.allowQuestion && total === 1)) {
    let seen = 0; const keep = opts.allowQuestion ? total : 0;
    for (let i = 0; i < lines.length; i++) {
      if (isList(lines[i])) continue;
      lines[i] = lines[i].replace(Q, (m) => (++seen === keep ? m : "")).replace(/\s{2,}/g, " ").trim();
    }
    out = lines.filter((l, i) => l || i === 0).join("\n").replace(/\n{3,}/g, "\n\n").trim();
    notes.push("trimmed-extra-questions");
  }

  // 4. Dismissive phrasing is never allowed.
  //    "at least" is only dismissive when it isn't a quantity ("at least you..." vs "at least 7 hours").
  for (const d of DISMISSIVE) {
    const re = d.source === "\\bat least\\b" ? /\bat least (?!\d|\w+ (minutes|hours|days|weeks|times))/i : d;
    if (re.test(out)) { notes.push("dismissive-phrasing-found"); out = out.replace(re, ""); }
  }

  // 5. Length budget: drop trailing bullet points first, never the follow-up question.
  const budget = opts.brief ? LENGTH_BUDGET.brief : opts.detailed ? LENGTH_BUDGET.detailed : LENGTH_BUDGET.normal;
  while (out.length > budget) {
    const ls = out.split("\n"); const i = [...ls.keys()].reverse().find((k) => /^- /.test(ls[k]));
    if (i === undefined) break;
    ls.splice(i, 1); out = ls.join("\n"); notes.push("trimmed-length");
  }

  // 6. Groundedness: numbers in the reply must appear in the material Muse drew on.
  const ground = opts.grounding.toLowerCase();
  const nums = [...new Set(out.match(/\b\d+(?:[.,]\d+)?\b/g) ?? [])];
  const ungroundedNumbers = nums.filter((n) => !ground.includes(n.toLowerCase()) && !["1", "2", "3", "12"].includes(n));
  if (ungroundedNumbers.length) notes.push("ungrounded-numbers");
  return { text: out, notes, ungroundedNumbers };
}
