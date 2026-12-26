# REGIUS: benchmark reliability report (2026-12-26, zero cost)

No paid model or judge call was made. Every model call went to the local mock (`tools/mock_gemini.py`) behind the
gateway. A fake model scores 0 by design, so nothing here is a performance measure.

## Summary
| Item | Result |
|---|---|
| Deliverable classification | 29 / 29 tasks classified, 0 unspecified (matrix: `experiments/DELIVERABLE_MATRIX_29.csv`) |
| Verification strategy defined | 29 / 29 (100%) |
| Content of every deliverable inspectable by design | 22 / 29 (76%): 20 explicit/relative paths in supported formats, plus 2 output folders (when the saved files are in supported formats) |
| Partly inspectable | 2 (an IFC model alongside json/py: the IFC part is existence only) |
| Existence only | 1 (IFC model only) |
| Tool world | 4: documents inspected and named targets checked; app actions recorded but **unverifiable** |
| Sweep on frozen `cbd94db` | **15 started and completed, 14 not run (all infrastructure), 0 application failures**. This is not a 29-task pass |
| Unit and integration tests (`4bf1ccd` + uncommitted coverage change) | 105 passed |
| Official kit check (`4bf1ccd`, `--cancel-test`) | All stages pass (build, model, listen, smoke, mcp, cancel). Expected warnings: entry folder not yet its own repository; no artifacts yet |

## 1. Deliverable classes and verification strategy
| Class | Tasks | Strategy | Verified at 37b4a5a | at cbd94db | at 4bf1ccd |
|---|---|---|---|---|---|
| 1 Explicit file path | 20 | stat and inspect the named files; freshness, corrections, checkpoints, release review | yes | yes | yes |
| 2 Relative file path | 3 | resolve against the workspace, then as class 1 | no | yes | yes |
| 3 Output folder | 2 | files found in the folder become the deliverables; an empty folder counts as one missing deliverable | no | yes | yes |
| 4 Tool world | 4 | world snapshot before the first call, then the changed files (see §3) | no | no | partial |
| 5 Unspecified | 0 | none needed | | | |

12 tasks provide tool servers (an earlier message of mine said 14, which was wrong). Of those, 8 also name an
explicit path (class 1) and 4 do not (class 4).

Statuses used: **verified** (content inspected), **existence only** (format not supported, now flagged to the
model and counted), **unverifiable** (an app action REGIUS can see happened but cannot check), **failed**
(missing or defective), and **not applicable**.

## 2. Sweep on frozen `cbd94db` (`experiments/SWEEP_29_cbd94db.csv`)
| Status | Tasks | Category |
|---|---|---|
| Started, harness exited `done`, deliverable state reported | 14 | application: OK |
| Started, `done`, no harness report (IFC deliverable present, no defect found because the format is not inspected) | 1 | application: coverage gap, fixed after the sweep (flag plus coverage log) |
| Graded | 13 | |
| Grading: judge unavailable | 2 | grading infrastructure, by design: no paid judge |
| Not run: base image pinned by digest (the sandbox CA cannot be added without editing benchmark files) | 2 | infrastructure, sandbox only |
| Not run: tool-world image too large for this sandbox | 12 | infrastructure, sandbox only |

Details:
- **Image size.** One tool-world image was measured at 15.7 GB, after build peaks of 62–69 GB. Starting its
  environment ran the disk out, so one such task needs more than the ~70 GB allowance.
- **First tool-world attempt.** It had earlier failed on the sandbox CA missing for `wget`, since fixed.
- **No application failures** among the 15 tasks that started: every run ended with `done`, with 14–23 model
  requests.
- **Disk peaks per batch:** plain_00 21 GB, plain_01 19 GB, tool_00 69 GB (full).

Not covered by the sweep:
- the 12 tool-server tasks, including all 4 tool-world ones, which have only synthetic tests (§3);
- the tool-world code itself, which is newer than `cbd94db` and is exercised by tests and the kit check only.

## 3. Tool-world verification: the four designs
REGIUS uses only the container (bash), which the tool servers share (their filesystem root, `/filesystem`, is
`/app/files`). The public graders compare `/app/files` and `/.apps_data` with their state before the run.
| Task | Deliverable as stated | Verification |
|---|---|---|
| engineers-estimate-check | a memo saved through the tools under a given name | The snapshot is taken before the first call; a new or changed file in the workspace with that name means the target was found, and its content is inspected (docx). Any mail-storage change is reported as recorded but unverifiable |
| footing-settlement-verification | a memo from a template, saved under a given name | As above. Not yet checked: that the template's sections are kept |
| solar-supplemental-review | a review memo; no file name given | Any new or changed workspace document is inspected. Changes in the document store, project tool or database are reported as recorded actions (unverifiable). With no document and no action, the result is "missing", never passed |
| solar-witness-test-package | a docx filed in a document-store folder | As the previous row. If the file lands only in the document store's app storage, it shows as an app action (unverifiable) |

Next step for the unverifiable cases, not built: before the final message, call a read-only list tool of the
document-store server through the MCP interface REGIUS already has, and confirm the file exists.

## 4. Real-container check of the recovery policy (current code)
Never-writes fake model (loop mode) on one task:
- 4 corrections, with back-off to calls 47, 102, 207 and 412;
- stopped at the 250-call limit, after 251 model calls;
- final verification on disk: "deliverable does not exist".

Limitation: real prompts are far larger, so in a real run the 60%-of-budget condition triggers first. A model that
never writes therefore uses about 60% of its run budget. This is the cost of never cutting a slow but legitimate
build short (see the replay test).

## 5. Disk cleanup record (2026-12-25/26)
Space was not measured by directory before the first cleanup; that P0 step came after it. Only reproducible
items I had created were deleted. Git history, source, reports, experiment logs, earlier runs and checkpoints were
not touched.

| When | Trigger | Removed | Used before → after |
|---|---|---|---|
| ~23:16 | first "disk full" during the unbatched sweep | failed run `mock29b` (partial); Docker build cache; dangling images | ~36 GB (measured earlier that hour) → 15 GB |
| ~23:20 | cleanup | 6 superseded REGIUS serve images; 3 task images | Docker 2.9 → 1.7 GB |
| 23:27 | sweep stopped (mixed code versions) | the first batched run's directory, `m29`, holding 1 batch of mixed-version results | small |
| after each batch | routine | task and environment images, build cache, volumes | back to 15–17 GB |
| ~23:50 | 94% full (65 GB) | failed batch_01 (run directory and log), diagnostic image, task images, build cache, volumes | 65 → 15 GB |
| ~00:31 | Docker image store | daemon switched from the containerd snapshotter to overlay2 (`/etc/docker/daemon.json`); local images dropped; patched base images re-created | |
| ~01:00 | 62 GB, tool-world build | build cache 42.2 GB | 62 → 34 GB |
| ~01:15 | full (69 GB), tool-world environment start | task image (15.7 GB), environment image, build cache | 69 → 17 GB |

## 6. Open defects
1. Tool-world app actions are unverifiable (see the next step in §3). The template-section check is not built.
2. IFC deliverables: existence only. They are now flagged to the model, but REGIUS cannot validate them.
3. A model that never writes uses about 60% of its budget before the stop (§4).
4. 14 of 29 dev tasks cannot run in this sandbox (disk, digest-pinned bases). Exercising them needs a bigger
   machine, which would be billable infrastructure and needs the owner's approval.
5. The entry is still a subfolder of a public repository; the private entry repository needs the owner's go-ahead.
