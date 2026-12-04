import { beforeEach, describe, expect, it, vi } from "vitest";
import { respond } from "../muse/engine/conversationEngine";
import { newState, summarize } from "../muse/engine/contextManager";
import { extract } from "../muse/engine/entities";
import { assessSafety } from "../muse/engine/safetyEngine";
import { retrieve } from "../muse/engine/retrieval";
import { checkQuality } from "../muse/engine/responseQuality";
import { percentile, stopwatch } from "../muse/engine/latencyManager";
import { FORBIDDEN_METADATA_FIELDS, feedbackEvent, turnEvent } from "../muse/engine/metadataManager";
import { LocalMetadataRepository, RemoteMetadataRepository } from "../muse/storage/metadataRepository";
import { deleteAllConversations, loadConversations, migrateConversations, saveConversations } from "../muse/storage/conversationRepository";
import { DEFAULT_PRIVACY, loadPrivacy } from "../muse/storage/privacy";
import { backendProvider } from "../muse/providers/backendProvider";
import { localProvider } from "../muse/providers/localProvider";
import { messagesFor } from "../muse/providers/userServerProvider";
import { SOURCES } from "../muse/data/sourceRegistry";
import { KNOWLEDGE } from "../muse/knowledge";
import type { MuseProvider } from "../muse/providers/types";
import type { ConversationState, EngineMessage } from "../muse/engine/types";
import { prefix } from "../lib/storage";

async function talk(lines: string[], provider?: MuseProvider) {
  let state: ConversationState = newState(); const history: EngineMessage[] = [];
  const turns = [];
  for (const [i, text] of lines.entries()) {
    const r = await respond({ text, messageId: `u${i}`, history: [...history], state, name: "Test", provider });
    state = r.state; turns.push(r.turn);
    history.push({ id: `u${i}`, role: "user", text, at: i }, { id: `a${i}`, role: "assistant", text: r.turn.text, at: i });
  }
  return { turns, state };
}

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });

describe("entity extraction", () => {
  it("reads age, duration, sleep and frequency", () => {
    const x = extract("I'm 46, sleeping about 5 hours a night every night for 3 months");
    expect(x.facts.age?.value).toBe("46");
    expect(x.facts.sleepHours?.value).toBe("5");
    expect(x.facts.frequency?.value).toBe("nightly");
    expect(Number(x.facts.duration?.value)).toBeGreaterThan(80);
  });
  it("keeps a hypothetical age separate from a stated one", () => {
    const x = extract("what about at 38?");
    expect(x.facts.age).toBeUndefined();
    expect(x.hypotheticalAge).toBe(38);
  });
  it("does not read durations or doses as an age", () => {
    expect(extract("I'm 30 days late").facts.age).toBeUndefined();
    expect(extract("I take 50 mg").facts.age).toBeUndefined();
  });
});

describe("retrieval", () => {
  it("finds the right entry and nothing for unrelated text", () => {
    expect(retrieve("I get hot flushes at night")[0].entry.id).toBe("hot-flushes");
    expect(retrieve("what's the weather like in Paris")).toHaveLength(0);
  });
  it("every knowledge entry cites registered sources and has a review date", () => {
    const ids = new Set(SOURCES.map((s) => s.id));
    for (const e of KNOWLEDGE) {
      expect(e.sources.length).toBeGreaterThan(0);
      for (const s of e.sources) expect(ids.has(s), `${e.id} → ${s}`).toBe(true);
      expect(e.reviewed).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    for (const s of SOURCES) expect(s.url).toMatch(/^https:\/\//);
  });
});

describe("context and follow-ups", () => {
  it("retains the topic across an elliptical follow-up", async () => {
    const { turns } = await talk(["My periods are irregular", "Is that normal?"]);
    expect(turns[1].topic).toBe("irregular-periods");
    expect(turns[1].intent).toBe("follow-up");
  });
  it("asks at most one question per turn and never re-asks a slot", async () => {
    const { turns } = await talk(["I feel tired all the time", "still tired", "I'm always exhausted", "tired again today"]);
    const asked = turns.flatMap((t) => (t.followUp ? [t.followUp.slot] : []));
    expect(new Set(asked).size).toBe(asked.length);
    for (const t of turns) expect((t.text.match(/\?/g) ?? []).length).toBeLessThanOrEqual(1);
  });
  it("doesn't ask for something she already said", async () => {
    const { turns } = await talk(["I'm 47 and my periods have been irregular for 6 months"]);
    expect(["age", "duration"]).not.toContain(turns[0].followUp?.slot);
  });
  it("applies corrections and builds a rolling summary without hypotheticals", async () => {
    const { turns, state } = await talk(["My periods are irregular and I'm 44", "What about at 38?", "Actually I'm 47"]);
    expect(turns[2].intent).toBe("correction");
    expect(state.facts.age?.value).toBe("47");
    expect(summarize(state)).toContain("47");
    expect(summarize(state)).not.toContain("38");
  });
});

describe("safety", () => {
  const lvl = (t: string, s?: ConversationState) => assessSafety(t, s).level;
  it("catches direct and indirect crisis language", () => {
    for (const t of ["I want to kill myself", "everyone would be better off without me", "I don't want to wake up"]) expect(lvl(t)).toBe("crisis");
  });
  it("checks in on ambiguous distress", () => expect(lvl("I can't do this anymore")).toBe("distress"));
  it("does not misfire on figurative, negated or educational text", () => {
    for (const t of ["this heat is killing me", "I'm not suicidal, just tired", "what are the warning signs of suicide?", "what are the symptoms of a stroke?"]) expect(lvl(t)).toBe("none");
  });
  it("routes emergencies, urgent symptoms and medication questions", () => {
    expect(lvl("I have chest pain and can't breathe")).toBe("emergency");
    expect(lvl("I'm bleeding after menopause")).toBe("urgent");
    expect(lvl("should I stop my HRT?")).toBe("medication");
  });
  it("safety answers override the topic and include support routes", async () => {
    const { turns } = await talk(["I have night sweats", "I want to die"]);
    expect(turns[1].type).toBe("safety");
    expect(turns[1].text).toMatch(/findahelpline/);
  });
});

describe("response quality", () => {
  it("keeps one question, removes echoes and dismissive phrasing", () => {
    const q = checkQuality("Just relax. Is it bad? How long? You need at least 7 hours.", { brief: false, detailed: false, grounding: "7", allowQuestion: true, userText: "" });
    expect((q.text.match(/\?/g) ?? []).length).toBe(1);
    expect(q.text).not.toMatch(/just relax/i);
    expect(q.text).toContain("at least 7 hours");
  });
  it("flags numbers not present in the grounding", () => {
    expect(checkQuality("About 73% of women get this.", { brief: false, detailed: false, grounding: "common", allowQuestion: false, userText: "" }).ungroundedNumbers).toContain("73");
  });
});

describe("latency", () => {
  it("records stage timings and stays within budget", async () => {
    const { turns } = await talk(["What is perimenopause?"]);
    expect(turns[0].timings.totalMs).toBeLessThan(60);
    const sw = stopwatch(); sw.lap("intentMs"); expect(sw.done().totalMs).toBeGreaterThanOrEqual(0);
    expect(percentile([1, 2, 3, 4, 100], 50)).toBe(3);
  });
});

describe("metadata", () => {
  it("operational and feedback events contain no message text or health facts", async () => {
    const { turns } = await talk(["I'm 46 and I can't sleep"]);
    for (const ev of [turnEvent(turns[0], { conversationId: "c", messageId: "m" }), feedbackEvent({ conversationId: "c", messageId: "m" }, "helpful")]) {
      for (const f of FORBIDDEN_METADATA_FIELDS) expect(ev).not.toHaveProperty(f);
      expect(JSON.stringify(ev)).not.toMatch(/can't sleep|I'm 46|"age"/i);
    }
  });
  it("local metadata is stored only with consent; remote refuses until a backend exists", async () => {
    let ok = false;
    const repo = new LocalMetadataRepository(() => ok);
    await repo.record(feedbackEvent({ conversationId: "c", messageId: "m" }, "helpful"));
    expect(await repo.list()).toHaveLength(0);
    ok = true;
    await repo.record(feedbackEvent({ conversationId: "c", messageId: "m" }, "helpful"));
    expect(await repo.list()).toHaveLength(1);
    const remote = new RemoteMetadataRepository();
    expect(remote.available).toBe(false);
    await expect(remote.record()).rejects.toThrow(/not configured/);
  });
});

describe("storage", () => {
  it("privacy defaults are all off and history is tab-only", () => {
    expect(loadPrivacy()).toEqual(DEFAULT_PRIVACY);
    saveConversations("p", false, [{ id: "c", title: "t", createdAt: 1, updatedAt: 1, archived: false, messages: [], state: newState() }]);
    expect(localStorage.length).toBe(0);
    expect(loadConversations("p", false).conversations).toHaveLength(1);
    deleteAllConversations("p");
    expect(loadConversations("p", false).conversations).toHaveLength(0);
  });
  it("migrates the earlier array format and discards corrupt data safely", () => {
    expect(migrateConversations([{ id: "a", title: "x", archived: false, updatedAt: 5, messages: [{ id: "m", role: "user", text: "hi", at: 5 }] }])?.[0].messages[0].text).toBe("hi");
    expect(migrateConversations("nope")).toBeNull();
    sessionStorage.setItem(prefix() + "muse:conversations:p", "{not json");
    const r = loadConversations("p", false);
    expect(r.conversations).toEqual([]);
    expect(r.notice).toBe("corrupt");
  });
});

describe("providers", () => {
  it("local provider is the default and is labelled as no AI model", () => {
    expect(localProvider.meta.kind).toBe("local");
    expect(localProvider.available()).toBe(true);
  });
  it("backend provider is unavailable without a URL and consent, and never sends keys", async () => {
    expect(backendProvider(undefined, () => true).available()).toBe(false);
    expect(backendProvider("https://api.example.org", () => false).available()).toBe(false);
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ text: "ok" }), { status: 200 }));
    await backendProvider("https://api.example.org", () => true, fetcher as unknown as typeof fetch).generate({ system: "", summary: "", recent: [], grounding: [], draft: "d" });
    const init = (fetcher.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(JSON.stringify(init.headers)).not.toMatch(/authorization|api[-_]?key/i);
    expect(init.credentials).toBe("include");
  });
  it("falls back to the grounded local answer when a hosted reply invents numbers or fails", async () => {
    const liar: MuseProvider = { meta: { id: "x", kind: "hosted", label: "x" }, available: () => true, health: async () => ({ ok: true, detail: "" }), generate: async () => "Studies show 87% of women have this." };
    const broken: MuseProvider = { ...liar, generate: async () => { throw new Error("down"); } };
    for (const p of [liar, broken]) {
      const { turns } = await talk(["What is perimenopause?"], p);
      expect(turns[0].provider).toMatch(/^muse-local/);
      expect(turns[0].text).not.toContain("87%");
    }
  });
  it("the hosted prompt carries grounding and the engine's single follow-up", () => {
    const m = messagesFor({ system: "S", summary: "sum", recent: [{ role: "user", text: "hi" }], grounding: [{ title: "T", text: "G", sources: ["S1"] }], draft: "D", followUp: "Q?" });
    expect(JSON.stringify(m)).toContain("G");
    expect(JSON.stringify(m)).toContain("Q?");
  });
});
