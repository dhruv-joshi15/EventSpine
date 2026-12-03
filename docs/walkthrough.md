# EventSpine walkthrough

The [3:08 captioned recording](eventspine-walkthrough.webm) shows the live inbox, the restart test and the main architecture trade-offs. The outline below can be used for a live review.

| Time | Show | Explain |
| --- | --- | --- |
| 0:00–0:35 | Seeded inbox and Elena’s support and sales threads | What the operator manages, how the three tracks stay separate, and where canonical identity and ledger-backed telemetry appear. |
| 0:35–1:10 | Inbound event, duplicate delivery-key replay and Security | HTTP 200 duplicate response, the before/after database counts, and synthetic PII masking or injection routing. |
| 1:10–2:15 | Worker interruption, Workflow tab, Resume worker and restart test | Pause after TRIAGED. Show five committed checkpoints and no draft. Resume the same run, then run the restart test and point out the saved checkpoint comparison and single charge. |
| 2:15–2:55 | Human takeover and retry exhaustion | The locked follow-up is accepted at zero cost. A fresh event can draft after release. Show three attempt records and escalation. |
| 2:55–3:35 | Workflow and architecture trade-offs | SQLite orders writes in one process. A remote provider needs leases or orchestration and provider idempotency. Explain integer cost accounting and the limited scope of pattern-based redaction. |

```sh
.venv/bin/python -m pytest -q -k crash_checkpoint_recovery_across_app_instances
```
