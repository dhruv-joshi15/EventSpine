import json
from threading import RLock

from .database import now
from .provider import MAX_ATTEMPTS, MockLLMProvider, ProviderError

STEPS = ("received", "idempotency", "identity", "pre_gate", "triage", "draft", "finalize")
INCOMPLETE = ("pending", "running", "interrupted")


def checkpoint(db, run_id, step, result, *, status="completed", error=None):
    timestamp = now()
    db.execute(
        """UPDATE workflow_steps SET status=?, attempts=CASE WHEN name='draft' THEN attempts ELSE MAX(attempts,1) END,
           started_at=COALESCE(started_at,?), completed_at=?, result=?, error=?
           WHERE run_id=? AND name=?""",
        (status, timestamp, timestamp, json.dumps(result), error, run_id, step),
    )


class WorkflowRunner:
    def __init__(self, database, provider: MockLLMProvider):
        self.database = database
        self.provider = provider
        # One runner per process. Serialize attempt reservation and execution against recovery.
        self.mutex = RLock()

    def run(self, run_id: str, *, interrupt: bool = False, recovering: bool = False):
        with self.mutex:
            with self.database.connect(write=True) as db:
                run = db.execute(
                    """SELECT w.*, e.body, e.thread_id, t.track FROM workflow_runs w
                       JOIN inbound_events e USING(event_id) JOIN threads t ON t.id=e.thread_id
                       WHERE w.id=?""", (run_id,)
                ).fetchone()
                if run["status"] not in INCOMPLETE:
                    return False
                if recovering:
                    db.execute("UPDATE workflow_runs SET recovered_at=? WHERE id=?", (now(), run_id))
                db.execute("UPDATE workflow_runs SET status='running' WHERE id=?", (run_id,))
                triage = db.execute(
                    "SELECT status FROM workflow_steps WHERE run_id=? AND name='triage'", (run_id,)
                ).fetchone()
                if triage["status"] == "pending":
                    db.execute(
                        """UPDATE threads SET status='TRIAGED' WHERE id=? AND status='NEW'
                           AND ?=(SELECT event_id FROM inbound_events WHERE thread_id=? ORDER BY rowid DESC LIMIT 1)""",
                        (run["thread_id"], run["event_id"], run["thread_id"]),
                    )
                    checkpoint(db, run_id, "triage", {"route": run["decision"], "track": run["track"]})
                if interrupt:
                    db.execute("UPDATE workflow_runs SET status='interrupted' WHERE id=?", (run_id,))
            if interrupt:
                return
            return self._draft(run)

    def _draft(self, run):
        run_id = run["id"]
        while True:
            with self.database.connect(write=True) as db:
                status = db.execute("SELECT status FROM workflow_runs WHERE id=?", (run_id,)).fetchone()[0]
                if status not in INCOMPLETE:
                    return False
                outcome = self._outcome(db, run)
                db.execute(
                    """UPDATE workflow_attempts SET status='interrupted', completed_at=?,
                       error='Worker exited before committing the result' WHERE run_id=? AND status='running'""",
                    (now(), run_id),
                )
                attempts = db.execute(
                    "SELECT attempts FROM workflow_steps WHERE run_id=? AND name='draft'", (run_id,)
                ).fetchone()["attempts"]
                if outcome != "ai":
                    self._block(db, run_id, outcome)
                    return True
                if attempts >= MAX_ATTEMPTS:
                    checkpoint(db, run_id, "draft", {"provider_attempts": attempts},
                               status="failed", error="Attempt limit reached")
                    self._finish(db, run_id, "escalated", "provider_failure")
                    return True
                attempt = attempts + 1
                started = now()
                db.execute("INSERT INTO workflow_attempts VALUES (?,?, 'running', ?, NULL, NULL)", (run_id, attempt, started))
                db.execute(
                    """UPDATE workflow_steps SET attempts=?, status='running',
                       started_at=COALESCE(started_at,?) WHERE run_id=? AND name='draft'""",
                    (attempt, started, run_id),
                )
            # The write transaction orders takeover against both provider entry and draft publication.
            # Keep this section short. The provider is in-process and deterministic.
            with self.database.connect(write=True) as db:
                reservation = db.execute(
                    "SELECT status FROM workflow_attempts WHERE run_id=? AND attempt=?", (run_id, attempt)
                ).fetchone()
                if reservation["status"] != "running":
                    return False
                outcome = self._outcome(db, run)
                if outcome != "ai":
                    self._record_attempt(db, run_id, attempt, "blocked")
                    self._block(db, run_id, outcome)
                    return True
                try:
                    draft = self.provider.draft(run["track"], run["body"], fail=bool(run["fail_provider"]))
                except ProviderError as error:
                    self._record_attempt(db, run_id, attempt, "failed", str(error))
                    db.execute("UPDATE workflow_steps SET status='retrying', error=? WHERE run_id=? AND name='draft'",
                               (str(error), run_id))
                    continue
                if self._outcome(db, run) != "ai":
                    self._record_attempt(db, run_id, attempt, "blocked")
                    self._block(db, run_id, "human_lock")
                    return True
                db.execute("INSERT INTO messages(thread_id,event_id,kind,body,created_at) VALUES (?,?,'draft',?,?)",
                           (run["thread_id"], run["event_id"], draft.text, now()))
                db.execute("INSERT INTO cost_ledger VALUES (?,?)", (run_id, draft.microdollars))
                db.execute(
                    """UPDATE threads SET status='AI_DRAFTED' WHERE id=? AND status!='CLOSED'
                       AND ?=(SELECT event_id FROM inbound_events WHERE thread_id=? ORDER BY rowid DESC LIMIT 1)""",
                    (run["thread_id"], run["event_id"], run["thread_id"]),
                )
                self._record_attempt(db, run_id, attempt, "completed")
                checkpoint(db, run_id, "draft", {"microdollars": draft.microdollars, "provider_attempts": attempt})
                self._finish(db, run_id, "completed", "ai")
                return True

    @staticmethod
    def _outcome(db, run):
        locked = db.execute("SELECT human_locked FROM threads WHERE id=?", (run["thread_id"],)).fetchone()[0]
        if locked:
            return "human_lock"
        return db.execute("SELECT decision FROM workflow_runs WHERE id=?", (run["id"],)).fetchone()[0]

    @staticmethod
    def _record_attempt(db, run_id, attempt, status, error=None):
        db.execute(
            "UPDATE workflow_attempts SET status=?, completed_at=?, error=? WHERE run_id=? AND attempt=?",
            (status, now(), error, run_id, attempt),
        )

    def _block(self, db, run_id, outcome):
        checkpoint(db, run_id, "draft", {"reason": outcome}, status="blocked")
        status = "escalated" if outcome in {"identity_review", "injection", "out_of_policy"} else "blocked"
        self._finish(db, run_id, status, outcome)

    @staticmethod
    def _finish(db, run_id, status, outcome):
        checkpoint(db, run_id, "finalize", {"status": status, "decision": outcome},
                   status="escalated" if status == "escalated" else "completed")
        db.execute("UPDATE workflow_runs SET status=?, decision=?, finished_at=? WHERE id=?",
                   (status, outcome, now(), run_id))

    def resume_incomplete_runs(self) -> list[str]:
        with self.mutex:
            with self.database.connect() as db:
                pending = [row[0] for row in db.execute(
                    "SELECT id FROM workflow_runs WHERE status IN ('pending','running','interrupted') ORDER BY created_at"
                )]
            return [run_id for run_id in pending if self.run(run_id, recovering=True)]
