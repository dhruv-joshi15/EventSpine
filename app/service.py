import json

from .database import identifier, now, rows
from .models import Inbound
from .reconciliation import reconcile
from .security import decision, sanitize
from .workflow import STEPS, WorkflowRunner, checkpoint


class EventSpine:
    def __init__(self, database, provider, *, plus_aliases: bool = True):
        self.database = database
        self.runner = WorkflowRunner(database, provider)
        self.plus_aliases = plus_aliases

    def ingest(self, event: Inbound, *, interrupt: bool = False, fail: bool = False) -> dict:
        with self.database.connect(write=True) as db:
            duplicate = db.execute(
                """SELECT event_id,thread_id FROM inbound_events WHERE event_id=? OR idempotency_key=?
                   ORDER BY (event_id=?) DESC LIMIT 1""",
                (event.event_id, event.idempotency_key, event.event_id)
            ).fetchone()
            if duplicate:
                db.execute("INSERT INTO duplicate_receipts(event_id,matched,created_at) VALUES (?,?,?)",
                           (duplicate["event_id"], "event_id" if duplicate["event_id"] == event.event_id else "idempotency_key", now()))
                result = self._result(db, duplicate["event_id"], duplicate=True)
                return result

            timestamp = now()
            contact_id, audit, conflict = reconcile(db, event.identity, timestamp, self.plus_aliases)
            if not event.conversation_id and not any((event.identity.email, event.identity.phone, event.identity.crm_id)):
                conversation = f"event:{event.event_id}"
            else:
                conversation = f"explicit:{event.conversation_id}" if event.conversation_id else f"default:{event.channel}"
            thread_id = identifier("th")
            thread = db.execute(
                """INSERT INTO threads(id,contact_id,track,conversation,channel,updated_at,unread)
                   VALUES (?,?,?,?,?,?,1) ON CONFLICT(contact_id,track,conversation)
                   DO UPDATE SET channel=excluded.channel,updated_at=excluded.updated_at,unread=1,
                       status=CASE WHEN threads.status='CLOSED' THEN 'NEW' ELSE threads.status END
                   RETURNING id,human_locked""", (thread_id, contact_id, event.track, conversation, event.channel, timestamp)
            ).fetchone()
            thread_id = thread["id"]
            body, flags = sanitize(event.text)
            outcome = decision(flags, bool(thread["human_locked"]), conflict)
            db.execute("INSERT INTO inbound_events VALUES (?,?,?,?,?,?,?)",
                       (event.event_id, event.idempotency_key, thread_id, event.channel, body, json.dumps(flags), timestamp))
            db.executemany(
                """INSERT INTO reconciliation_audit(event_id,contact_id,kind,previous,proposed,reason,review,created_at)
                   VALUES (?,?,?,?,?,?,?,?)""",
                [(event.event_id, contact_id, *entry, timestamp) for entry in audit],
            )
            db.execute("INSERT INTO messages(thread_id,event_id,kind,body,created_at) VALUES (?,?,'inbound',?,?)",
                       (thread_id, event.event_id, body, timestamp))
            run_id = identifier("wf")
            db.execute(
                "INSERT INTO workflow_runs(id,event_id,status,decision,fail_provider,created_at) VALUES (?,?,'pending',?,?,?)",
                (run_id, event.event_id, outcome, int(fail), timestamp),
            )
            db.executemany("INSERT INTO workflow_steps(run_id,name,ordinal,status) VALUES (?,?,?,'pending')",
                           [(run_id, name, ordinal) for ordinal, name in enumerate(STEPS)])
            checkpoint(db, run_id, "received", {"event_id": event.event_id, "channel": event.channel})
            checkpoint(db, run_id, "idempotency", {"accepted": True})
            checkpoint(db, run_id, "identity", {"contact_id": contact_id, "audit_entries": len(audit), "review": conflict})
            checkpoint(db, run_id, "pre_gate", {**flags, "decision": outcome})
        self.runner.run(run_id, interrupt=interrupt)
        with self.database.connect() as db:
            return self._result(db, event.event_id)

    @staticmethod
    def _result(db, event_id, *, duplicate=False):
        result = dict(db.execute(
            """SELECT e.event_id, t.id AS thread_id,t.contact_id,w.id AS run_id,w.status,w.decision,
               COALESCE(c.microdollars,0)/1000000.0 AS cost_usd
               FROM inbound_events e JOIN threads t ON e.thread_id=t.id
               JOIN workflow_runs w USING(event_id) LEFT JOIN cost_ledger c ON c.run_id=w.id
               WHERE e.event_id=?""", (event_id,)
        ).fetchone())
        result.update(duplicate_ignored=duplicate, ai_blocked_human_lock=not duplicate and result["decision"] == "human_lock")
        if duplicate:
            result["cost_usd"] = 0.0
        return result

    def set_lock(self, thread_id: str, locked: bool):
        with self.database.connect(write=True) as db:
            if locked:
                updated = db.execute(
                    """UPDATE threads SET previous_status=status,status='HUMAN_LOCKED',human_locked=1
                       WHERE id=? AND human_locked=0 AND status!='CLOSED'""", (thread_id,)
                )
                if updated.rowcount:
                    # Latch takeover on queued events so a quick release cannot revive them.
                    db.execute(
                        """UPDATE workflow_runs SET decision='human_lock' WHERE status IN ('pending','running','interrupted')
                           AND event_id IN (SELECT event_id FROM inbound_events WHERE thread_id=?)""", (thread_id,)
                    )
            else:
                updated = db.execute(
                    """UPDATE threads SET status=COALESCE(previous_status,'TRIAGED'),previous_status=NULL,human_locked=0
                       WHERE id=? AND human_locked=1""", (thread_id,)
                )
            thread = db.execute("SELECT id,human_locked,status FROM threads WHERE id=?", (thread_id,)).fetchone()
            if not thread:
                raise KeyError(thread_id)
            if updated.rowcount:
                db.execute("INSERT INTO messages(thread_id,kind,body,created_at) VALUES (?,'control',?,?)",
                           (thread_id, "Human control enabled." if locked else "Human control released.", now()))
            return dict(thread)

    def close_thread(self, thread_id):
        with self.database.connect(write=True) as db:
            thread = db.execute("SELECT status FROM threads WHERE id=?", (thread_id,)).fetchone()
            if not thread:
                raise KeyError(thread_id)
            if thread["status"] != "CLOSED":
                db.execute(
                    """UPDATE threads SET status='CLOSED', human_locked=0, previous_status=NULL,
                       unread=0, updated_at=? WHERE id=?""", (now(), thread_id)
                )
                db.execute(
                    """UPDATE workflow_runs SET decision='thread_closed'
                       WHERE status IN ('pending','running','interrupted') AND decision='ai'
                       AND event_id IN (SELECT event_id FROM inbound_events WHERE thread_id=?)""", (thread_id,)
                )
                db.execute(
                    "INSERT INTO messages(thread_id,kind,body,created_at) VALUES (?,'control',?,?)",
                    (thread_id, "Conversation closed.", now()),
                )
            return {"id": thread_id, "status": "CLOSED", "human_locked": 0}

    def reply(self, thread_id, body):
        safe, _ = sanitize(body)
        with self.database.connect(write=True) as db:
            timestamp = now()
            if not db.execute("UPDATE threads SET updated_at=? WHERE id=?", (timestamp, thread_id)).rowcount:
                raise KeyError(thread_id)
            cursor = db.execute("INSERT INTO messages(thread_id,kind,body,created_at) VALUES (?,'operator',?,?)",
                                (thread_id, safe, timestamp))
            return dict(db.execute("SELECT * FROM messages WHERE id=?", (cursor.lastrowid,)).fetchone())

    def list_threads(self):
        with self.database.connect() as db:
            return rows(db, """SELECT t.*, c.name,
                        (SELECT body FROM messages m WHERE m.thread_id=t.id AND kind IN ('inbound','operator')
                         ORDER BY m.id DESC LIMIT 1) AS preview,
                        (SELECT w.status FROM workflow_runs w JOIN inbound_events e USING(event_id)
                         WHERE e.thread_id=t.id ORDER BY e.created_at DESC LIMIT 1) AS run_status
                        FROM threads t JOIN contacts c ON c.id=t.contact_id ORDER BY t.updated_at DESC""")

    def detail(self, thread_id):
        with self.database.connect() as db:
            db.execute("BEGIN")
            thread = db.execute(
                "SELECT t.*,c.name FROM threads t JOIN contacts c ON c.id=t.contact_id WHERE t.id=?", (thread_id,)
            ).fetchone()
            if not thread:
                raise KeyError(thread_id)
            contact_id = thread["contact_id"]
            runs = rows(db, """SELECT w.id,w.status,w.decision,w.created_at,w.finished_at,w.recovered_at,
                e.event_id,e.body,e.security,e.channel,COALESCE(c.microdollars,0)/1000000.0 AS cost_usd
                FROM workflow_runs w JOIN inbound_events e USING(event_id) LEFT JOIN cost_ledger c ON c.run_id=w.id
                WHERE e.thread_id=? ORDER BY e.created_at DESC""", (thread_id,))
            for run in runs:
                run["security"] = json.loads(run["security"])
                run["steps"] = rows(db, "SELECT * FROM workflow_steps WHERE run_id=? ORDER BY ordinal", (run["id"],))
                for step in run["steps"]:
                    step["result"] = json.loads(step["result"]) if step["result"] else None
                run["attempts"] = rows(db, "SELECT * FROM workflow_attempts WHERE run_id=? ORDER BY attempt", (run["id"],))
            return {
                "thread": dict(thread), "runs": runs,
                "messages": rows(db, "SELECT * FROM messages WHERE thread_id=? ORDER BY id", (thread_id,)),
                "aliases": rows(db, "SELECT kind,value FROM contact_aliases WHERE contact_id=? ORDER BY kind,value", (contact_id,)),
                "audit": rows(db, "SELECT * FROM reconciliation_audit WHERE contact_id=? ORDER BY id DESC", (contact_id,)),
                "associations": rows(db, """SELECT DISTINCT t.track,e.channel FROM threads t JOIN inbound_events e
                    ON t.id=e.thread_id WHERE t.contact_id=? ORDER BY t.track,e.channel""", (contact_id,)),
            }

    def mark_read(self, thread_id):
        with self.database.connect(write=True) as db:
            if not db.execute("UPDATE threads SET unread=0 WHERE id=?", (thread_id,)).rowcount:
                raise KeyError(thread_id)
        return {"unread": False}

    def events(self, limit):
        with self.database.connect() as db:
            events = rows(db, """SELECT e.event_id,e.idempotency_key,e.channel,e.security,e.created_at,
                t.id AS thread_id,t.contact_id,t.track,c.name AS contact,w.id AS run_id,w.status,w.decision,
                COALESCE(l.microdollars,0)/1000000.0 AS cost_usd
                FROM inbound_events e JOIN threads t ON t.id=e.thread_id JOIN contacts c ON c.id=t.contact_id
                JOIN workflow_runs w ON w.event_id=e.event_id LEFT JOIN cost_ledger l ON l.run_id=w.id
                ORDER BY e.rowid DESC LIMIT ?""", (limit,))
            for event in events:
                event["security"] = json.loads(event["security"])
            return events

    def telemetry(self):
        with self.database.connect() as db:
            db.execute("BEGIN")
            counts = dict(db.execute("""SELECT
                (SELECT COALESCE(SUM(microdollars),0)/1000000.0 FROM cost_ledger) AS cost_usd,
                (SELECT COUNT(*) FROM workflow_runs WHERE finished_at IS NOT NULL AND decision!='human_lock') AS l0_eligible,
                (SELECT COUNT(*) FROM workflow_runs WHERE decision IN ('opt_out','injection','out_of_policy')
                 AND finished_at IS NOT NULL) AS l0_count,
                (SELECT COUNT(*) FROM duplicate_receipts) AS duplicates,
                (SELECT COUNT(*) FROM threads WHERE human_locked=1) AS locked,
                (SELECT COUNT(*) FROM inbound_events) AS events,
                (SELECT COUNT(*) FROM messages) AS messages,
                (SELECT COUNT(*) FROM workflow_runs) AS runs,
                (SELECT COUNT(*) FROM contacts) AS contacts,
                (SELECT COUNT(*) FROM threads) AS threads,
                (SELECT COUNT(*) FROM cost_ledger) AS cost_entries""").fetchone())
            counts["track_cost"] = dict(db.execute("""SELECT t.track,SUM(l.microdollars) FROM cost_ledger l
                JOIN workflow_runs w ON w.id=l.run_id JOIN inbound_events e ON e.event_id=w.event_id
                JOIN threads t ON t.id=e.thread_id GROUP BY t.track""").fetchall())
            counts["l0_percent"] = 100 * counts["l0_count"] / counts["l0_eligible"] if counts["l0_eligible"] else 0
            return counts

    def insights(self):
        with self.database.connect() as db:
            db.execute("BEGIN")
            tracks = rows(db, """SELECT t.track, COUNT(*) AS events,
                SUM(COALESCE(c.microdollars, 0)) AS microdollars,
                SUM(CASE WHEN w.finished_at IS NOT NULL
                    AND w.decision IN ('opt_out','injection','out_of_policy') THEN 1 ELSE 0 END) AS l0
                FROM inbound_events e JOIN threads t ON t.id=e.thread_id
                LEFT JOIN workflow_runs w ON w.event_id=e.event_id
                LEFT JOIN cost_ledger c ON c.run_id=w.id GROUP BY t.track""")
            routes = rows(db, """SELECT decision, status, COUNT(*) AS events FROM workflow_runs
                GROUP BY decision, status""")
            reliability = dict(db.execute("""SELECT
                (SELECT COUNT(*) FROM workflow_runs WHERE status='completed') AS completed,
                (SELECT COUNT(*) FROM workflow_runs WHERE status='interrupted') AS interrupted,
                (SELECT COUNT(*) FROM workflow_runs WHERE recovered_at IS NOT NULL) AS recovered,
                (SELECT COUNT(*) FROM workflow_attempts WHERE attempt > 1) AS retries,
                (SELECT COUNT(*) FROM workflow_runs WHERE decision='provider_failure') AS exhausted,
                (SELECT COUNT(*) FROM contacts) AS contacts,
                (SELECT COUNT(*) FROM contact_aliases) AS aliases,
                (SELECT COUNT(*) FROM reconciliation_audit WHERE review=1) AS reviews
            """).fetchone())
            return {"tracks": tracks, "routes": routes, "reliability": reliability}
