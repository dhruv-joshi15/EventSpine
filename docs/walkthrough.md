# EventSpine recording plan

Aim for 4 minutes 10 seconds. Run the fresh seeded database command in the README and open the Operator Inbox at a desktop viewport. Record the application and narrate what each persisted result demonstrates.

| Time | Show | Narration |
| --- | --- | --- |
| 0:00–0:35 | Operator Inbox, architecture and Elena’s latest invoice draft | The three business tracks enter the same event store. The four metrics are computed from SQLite and every cost is simulated. The latest draft acknowledges an invoice reference. |
| 0:35–1:05 | Demo Lab → Inbound event → Replay delivery key → Event Explorer | A replay returns HTTP 200 and a duplicate flag. Compare messages, runs and cost entries. In Event Explorer, show the delivery key and link to the exact workflow. |
| 1:05–1:40 | Cross-channel identity → Inspect identity → Identity conflict → Audit | Email aliases and CRM identifiers converge on a canonical contact. The conflict case records a review and keeps the existing owners separate. |
| 1:40–2:40 | Worker interruption → Inspect workflow → Resume worker → Inspect workflow | Show TRIAGED as the last committed checkpoint, then the before-and-after counts and the comparison of five prior checkpoints. One draft and one charge appear on the same run. |
| 2:40–3:20 | Injection pre-gate, then Human takeover → Release & send follow-up | A known injection is held at zero cost. A locked follow-up still appears in the timeline. After release, the next accepted delivery can draft. |
| 3:20–4:10 | Intelligence and GitHub Actions | Explain the L0 denominator, distinguish currently interrupted runs from recovered runs and retry attempts, and show the pytest job. Describe the offline setup and single-worker SQLite trade-off. |

For a persisted-state check on camera, run:

```sh
.venv/bin/python -m pytest -q -k 'crash_checkpoint_recovery or rechecks_attempt_ownership'
```

The existing WebM predates the current interface. Record and share a new Loom for this version.
