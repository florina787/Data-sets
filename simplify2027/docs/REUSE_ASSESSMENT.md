# Reuse assessment: "Foodcare Copilot"

The master directive asked to extend an existing "Foodcare Copilot" (Qwen) application.

**Finding:**
- No such repository exists in this workspace.
- None is reachable from this session: the GitHub repository listing returned only `florina787/Data-sets`, and that repository had no application code.

**Decision:** build a new, isolated module `simplify2027/` inside `Data-sets`. It has no dependency on other folders.

**What was reused instead:** standard open-source components only.

| Library | Used for |
|---|---|
| scipy (HiGHS MILP/LP) | Optimisation |
| networkx | Graph checks |
| scikit-learn / LightGBM | ML |
| FastAPI | API |
| Plotly | Charts |
| Three.js | 3D twin |

The LLM provider interface (`llm.py`) follows the Ollama chat API. A Qwen model served by Ollama (for example from an existing Foodcare deployment) can be plugged in by setting:
- `OLLAMA_HOST`
- `SIMPLIFY_QWEN_MODEL`

**If the Foodcare app is later made available:** what carries over is its Qwen runtime and serving configuration. Its domain logic does not.
