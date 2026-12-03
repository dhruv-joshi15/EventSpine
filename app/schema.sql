CREATE TABLE IF NOT EXISTS contacts (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS contact_aliases (
 contact_id TEXT NOT NULL REFERENCES contacts(id), kind TEXT NOT NULL,
 value TEXT NOT NULL, match_key TEXT NOT NULL, PRIMARY KEY(kind,value)
);
CREATE INDEX IF NOT EXISTS aliases_match ON contact_aliases(kind,match_key);
CREATE INDEX IF NOT EXISTS aliases_contact ON contact_aliases(contact_id);
CREATE TABLE IF NOT EXISTS threads (
 id TEXT PRIMARY KEY, contact_id TEXT NOT NULL REFERENCES contacts(id),
 track TEXT NOT NULL, conversation TEXT NOT NULL,
 channel TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'NEW',
 previous_status TEXT, human_locked INTEGER NOT NULL DEFAULT 0,
 unread INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL,
 UNIQUE(contact_id,track,conversation)
);
CREATE TABLE IF NOT EXISTS inbound_events (
 event_id TEXT PRIMARY KEY, idempotency_key TEXT NOT NULL UNIQUE,
 thread_id TEXT NOT NULL REFERENCES threads(id), channel TEXT NOT NULL,
 body TEXT NOT NULL, security TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS reconciliation_audit (
 id INTEGER PRIMARY KEY, event_id TEXT NOT NULL REFERENCES inbound_events(event_id),
 contact_id TEXT NOT NULL REFERENCES contacts(id), kind TEXT NOT NULL,
 previous TEXT, proposed TEXT, reason TEXT NOT NULL, review INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
 id INTEGER PRIMARY KEY, thread_id TEXT NOT NULL REFERENCES threads(id),
 event_id TEXT REFERENCES inbound_events(event_id), kind TEXT NOT NULL,
 body TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(event_id,kind)
);
CREATE TABLE IF NOT EXISTS workflow_runs (
 id TEXT PRIMARY KEY, event_id TEXT NOT NULL UNIQUE REFERENCES inbound_events(event_id),
 status TEXT NOT NULL, decision TEXT NOT NULL, fail_provider INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL, finished_at TEXT, recovered_at TEXT
);
CREATE TABLE IF NOT EXISTS workflow_steps (
 run_id TEXT NOT NULL REFERENCES workflow_runs(id), name TEXT NOT NULL,
 ordinal INTEGER NOT NULL, status TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
 started_at TEXT, completed_at TEXT, result TEXT, error TEXT, PRIMARY KEY(run_id,name)
);
CREATE TABLE IF NOT EXISTS workflow_attempts (
 run_id TEXT NOT NULL REFERENCES workflow_runs(id), attempt INTEGER NOT NULL,
 status TEXT NOT NULL, started_at TEXT NOT NULL, completed_at TEXT, error TEXT,
 PRIMARY KEY(run_id,attempt)
);
CREATE TABLE IF NOT EXISTS cost_ledger (
 run_id TEXT PRIMARY KEY REFERENCES workflow_runs(id), microdollars INTEGER NOT NULL CHECK(microdollars >= 0)
);
CREATE TABLE IF NOT EXISTS duplicate_receipts (
 id INTEGER PRIMARY KEY, event_id TEXT NOT NULL REFERENCES inbound_events(event_id),
 matched TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS messages_thread ON messages(thread_id,id);
CREATE INDEX IF NOT EXISTS events_thread ON inbound_events(thread_id,created_at);
CREATE INDEX IF NOT EXISTS audit_contact ON reconciliation_audit(contact_id,id);
