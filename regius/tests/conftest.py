import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "entry"))
sys.path.insert(0, str(ROOT / "tests"))


@pytest.fixture(autouse=True)
def no_host_tmp_search(monkeypatch):
  """Inside a task container REGIUS looks in /tmp for working copies of archive members; on this host /tmp
  holds other tests' files, so tests search only the folders they name."""
  from test_entry_harness import serve
  monkeypatch.setattr(serve, "SEARCH_EXTRA", [])
