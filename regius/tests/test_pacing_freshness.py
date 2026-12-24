"""Regression tests for the changes made after pilot 2 (2026-12-24), all offline and zero cost.

Pilot 2 (mv-conveyance-study) ended at the gateway's cost cap with the minute-0 skeleton still on disk and
the release review never run. These tests cover:
- the gateway advertising the run's remaining budget, and the harness pacing itself on it
  (the official runner does not pass REGIUS_BUDGET_USD into the serve container);
- the in-run freshness check that asks for a rebuild when deliverables go stale;
- collapse hysteresis (no collapse on every call above the threshold: $2.01 of cache misses in pilot 2);
- authority ranking in the evidence index.
"""

import csv
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "entry"))
sys.path.insert(0, str(ROOT / "tools"))

from test_entry_harness import FakeSession, call, reply, run, script, serve  # noqa: E402
from test_gateway_offline import post, settled, stack, REQ  # noqa: E402,F401  (stack is a fixture)
import inspect_tool as it  # noqa: E402


def test_gateway_advertises_remaining_budget(stack):
  url, ledger, _ = stack
  import urllib.request, json
  req = urllib.request.Request(url + "/v1beta/models/gemini-4-hydrogen:generateContent",
                               json.dumps(REQ).encode(), {"Content-Type": "application/json"})
  with urllib.request.urlopen(req, timeout=10) as r:
    left = float(r.headers["X-Regius-Budget-Remaining-Usd"])
    r.read()
  assert settled(ledger)
  assert 0 < left < 1.0  # limit 1.0 less this call's reservation
  assert ledger.remaining() <= 1.0 - ledger.spent + 1e-9


def budget_reply(*parts, remaining):
  r = reply(*parts)
  r["_regius_budget_remaining"] = remaining
  return r


def test_harness_paces_on_gateway_budget(monkeypatch):
  monkeypatch.delenv("REGIUS_BUDGET_USD", raising=False)
  s = FakeSession("Produce /out/r.csv", files={"/out/r.csv": "x"})
  seen = []
  replies = [budget_reply(call("bash", command="ls"), remaining=r) for r in (10.0, 7.0, 3.5)]
  replies += [budget_reply({"text": "summary"}, remaining=1.0)]
  script(monkeypatch, replies, seen)
  run(s)
  assert any("PROTECT mode: 65%" in line for line in s.logs)  # 1 - 3.5/10
  # past WRAP_BUDGET_AT the next request is sent without tools: the model must summarise
  text = str(seen[-1])
  assert "PROTECT" in text


def test_wrap_up_on_gateway_budget(monkeypatch):
  monkeypatch.delenv("REGIUS_BUDGET_USD", raising=False)
  s = FakeSession("Produce /out/r.csv", files={"/out/r.csv": "x"})
  seen = []
  replies = [budget_reply(call("bash", command="ls"), remaining=r) for r in (10.0, 1.0)]
  replies += [budget_reply({"text": "summary"}, remaining=0.5)]
  script(monkeypatch, replies, seen)
  run(s)
  assert seen[-1]["toolConfig"]["functionCallingConfig"]["mode"] == "NONE"  # 90% used: summary turn, no tools
  assert any("PROTECT mode: 90%" in line for line in s.logs)


class StatSession(FakeSession):
  """Answers the harness's `stat` freshness probe with controllable modification times."""

  def __init__(self, *a, **k):
    super().__init__(*a, **k)
    self.mtime = 1000

  async def exec(self, command, timeout_sec=120):
    if command.startswith("stat "):
      return {"exit_code": 0, "output": f"{self.mtime} /out/r.csv"}
    if command.startswith("touch"):
      self.mtime += 1
      return {"exit_code": 0, "output": ""}
    return await super().exec(command, timeout_sec)


def test_stale_deliverable_gets_a_rebuild_request(monkeypatch):
  monkeypatch.setattr(serve, "STALE_CALLS", 20)
  s = StatSession("Produce /out/r.csv", files={"/out/r.csv": "x"})
  seen = []
  replies = [reply(call("bash", command="analyse")) for _ in range(45)] + [reply({"text": "done"})]
  script(monkeypatch, replies, seen)
  run(s)
  nags = [l for l in s.logs if "] freshness:" in l]
  assert len(nags) == 1 and "not rewritten for 20 calls" in nags[0]  # call 30: unchanged since call 10
  assert "REGIUS freshness check" in str(seen[30])


def test_fresh_deliverable_is_left_alone(monkeypatch):
  monkeypatch.setattr(serve, "STALE_CALLS", 20)
  s = StatSession("Produce /out/r.csv", files={"/out/r.csv": "x"})
  replies = [reply(call("bash", command="touch /out/r.csv")) for _ in range(45)] + [reply({"text": "done"})]
  script(monkeypatch, replies)
  run(s)
  assert not [l for l in s.logs if "] freshness:" in l]


def test_collapse_has_hysteresis(monkeypatch):
  s = FakeSession("Produce /out/r.csv", files={"/out/r.csv": "x"})

  async def fake_exec(command, timeout_sec=120):
    return {"exit_code": 0, "output": "" if command.startswith(("for d in", "for p in")) else "B" * 5000}

  monkeypatch.setattr(s, "exec", fake_exec)
  from test_entry_harness import usage_reply
  big = serve.MASK_AT_TOKENS + 10_000
  # the prompt keeps growing slowly above the threshold, as in pilot 2
  replies = [usage_reply(call("bash", command="cat"), prompt=big + 2_000 * i) for i in range(20)]
  script(monkeypatch, replies + [reply({"text": "ok"})])
  run(s)
  collapses = [l for l in s.logs if "collapsed" in l]
  assert len(collapses) == 1  # pilot 2's rule collapsed on all 15 calls above the threshold


def test_index_ranks_named_documents_first_and_labels_superseded(tmp_path):
  root = tmp_path / "proj"
  (root / "criteria").mkdir(parents=True)
  (root / "reference").mkdir()
  (root / "old").mkdir()
  (root / "criteria" / "DC-02_Design_Criteria.txt").write_text("The approach shall not exceed 7 F.\n")
  (root / "criteria" / "SPEC_23_65_00.txt").write_text("Fans shall be VFD driven.\nSee DC-02.\n")
  (root / "reference" / "BIG_Manual.txt").write_text("".join(f"Item {i} shall be clean.\n" for i in range(50)))
  (root / "old" / "Weather_Rev1_SUPERSEDED.txt").write_text("Design temperature shall be 90 F.\n")
  instr = tmp_path / "instruction.md"
  instr.write_text("Use the governing criteria memorandum DC-02.\n")
  s = it.mine(str(root), str(tmp_path / "out"), str(instr))
  docs = list(csv.DictReader(open(tmp_path / "out" / "requirement_documents.tsv"), delimiter="\t"))
  assert docs[0]["document"] == "criteria/DC-02_Design_Criteria.txt" and docs[0]["named_in_instruction"] == "yes"
  hints = {d["document"]: d["authority_hint"] for d in docs}
  assert hints["old/Weather_Rev1_SUPERSEDED.txt"] == "superseded-or-cancelled?"
  assert hints["reference/BIG_Manual.txt"] == "reference?"
  assert docs[-1]["authority_hint"]  # labelled documents go last
  rows = list(csv.DictReader(open(tmp_path / "out" / "requirement_candidates.tsv"), delimiter="\t"))
  assert rows[0]["document"] == "criteria/DC-02_Design_Criteria.txt"
  assert s["statements_in_unlabelled_documents"] == 2
  # the register check does not ask for superseded or reference-only documents to be cited
  z = tmp_path / "reg.csv"
  z.write_text("id,document,clause,requirement\nR1,DC-02,3.1,approach\n")
  rep = it.inspect(str(z), str(tmp_path / "out" / "requirement_candidates.tsv"))
  reg = next(p["register"] for p in rep["parts"] if "register" in p)
  assert [d for d, _ in reg["documents_with_requirements_never_cited"]] == ["criteria/SPEC_23_65_00.txt"]
