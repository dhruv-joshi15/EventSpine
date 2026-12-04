# <img src="app/static/logo.svg" alt="" width="32"> EventSpine

[![Tests](https://github.com/dhruv-joshi15/EventSpine/actions/workflows/test.yml/badge.svg)](https://github.com/dhruv-joshi15/EventSpine/actions/workflows/test.yml)

**A durable event workspace for customer support, sales and talent operations.**

EventSpine is an offline-first event orchestration platform for customer support, sales and talent operations. It combines durable workflow execution, cross-channel identity reconciliation, deterministic AI routing and human-in-the-loop controls in a unified operator workspace.

![Operator Inbox with live telemetry, Elena Rossi’s billing conversation and her canonical contact record](docs/screenshots/operator-inbox.png)

| Execution Canvas | Identity Constellation |
| --- | --- |
| ![Persisted workflow graph and selected checkpoint](docs/screenshots/workflow-checkpoint.png) | ![Canonical contact and linked identifiers](docs/screenshots/identity-constellation.png) |
| **Intelligence** | **Demo Lab** |
| ![Database-backed track, routing and reliability charts](docs/screenshots/insights.png) | ![Demo Lab recovery evidence](docs/screenshots/demo-lab.png) |

[Event Explorer](docs/screenshots/event-explorer.png) · [Mobile workspace](docs/screenshots/mobile.png)

## Core capabilities

- **Reliable ingestion:** transactional deduplication across event IDs and delivery keys.
- **Identity resolution:** canonical contacts, cross-channel aliases and auditable conflict handling.
- **Durable execution:** persisted checkpoints, resumable workflows and bounded retries.
- **Human-in-the-loop control:** backend-enforced takeover, release and manual replies.
- **Privacy-aware routing:** PII masking, deterministic security gates and simulated cost accounting.
- **Operational visibility:** execution graphs, identity relationships, event exploration and live telemetry.

## Start locally

Use Python 3.11+ with SQLite 3.35+.

```sh
./run.sh
```

Open **http://127.0.0.1:8000**. The script creates `.venv`, installs dependencies on first use and starts one FastAPI process. Startup seeds eight synthetic deliveries across seven threads. Restarts preserve the database without adding seed duplicates to telemetry.

**Intelligence** charts accepted deliveries, routing, simulated cost, reliability and identity. Select a track in the Unified Event Spine to filter the inbox. **Execution Canvas** opens the selected conversation with a run picker and all seven persisted checkpoints. Inbound turns and AI drafts link directly to their run. **Event Explorer** shows the latest accepted deliveries and routing metadata with links back to the canvas. The **Contact** inspector links canonical identities to persisted aliases and conversations.


```sh
# Portable manual setup
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# Tests after bootstrap
.venv/bin/python -m pytest -q
```

The default database is `data/eventspine.sqlite3`. For a fresh seeded run at port 8001, use a new temporary database. Historical drafts remain as they were originally persisted.

```sh
EVENTSPINE_DB="$(mktemp -d)/eventspine.sqlite3" .venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8001
```

Set `EVENTSPINE_SEED=0` for an empty workspace or `EVENTSPINE_PLUS_ALIASES=0` to require exact email aliases after case normalization. The inbox, API reference and provider work offline after dependency setup.

### Demo Lab

| Try | What to inspect |
| --- | --- |
| Inbound event → Replay event ID → Replay delivery key | The real webhook returns HTTP 200 at $0 for either duplicate key. The Lab compares database-backed message and run counts before and after replay. |
| Cross-channel identity → Identity conflict | The first links Elena’s alias and CRM ID across support and sales threads. The second isolates conflicting aliases and exposes the proposed values in Audit. |
| PII masking → Injection pre-gate → Opt-out route | Inspect the actual sanitized input, recognized override flag and zero-cost routing. |
| Worker interruption → close Lab → Workflow → Resume worker | Five checkpoints survive the interruption. Resume generates one draft and one charge. Repeated resume does no additional work. |
| Human takeover → Release & send follow-up | The first follow-up appears at $0 under the hard lock. The later delivery can draft after release. |
| Retry exhaustion | Workflow lists three failed attempts and the run escalates for human review. |

Use **/** to focus search and **Ctrl/⌘ + Enter** to save a local operator reply. Use the arrow keys to move through inspector tabs. The timeline links each inbound turn to its persisted workflow. The default view uses operating-system fonts, an original SVG mark and motion that respects the reduced-motion setting.

## Architecture

Python, FastAPI, Pydantic, SQLite and pytest drive a dependency-free HTML/CSS/JavaScript client. A single SQLite database makes the platform easy to run, inspect and restart. WAL permits reader access while short write transactions serialize ingestion and control changes.

```mermaid
flowchart LR
    Channel[Normalized webhook] --> API[FastAPI]
    Operator[Operator Inbox and Demo Lab] <--> API
    API --> Service[Ingestion and operator service]
    Service <--> DB[(SQLite WAL)]
    Service --> Runner[Checkpoint runner]
    Runner <--> DB
    Runner --> Mock[Offline MockLLMProvider]
```

### Delivery and identity

```mermaid
sequenceDiagram
    participant C as Channel
    participant I as Ingestion
    participant D as SQLite
    participant R as Runner
    C->>I: POST /webhooks/ingest
    I->>D: BEGIN IMMEDIATE and check both keys
    alt Either key exists
        I->>D: Record duplicate receipt and commit
        I-->>C: HTTP 200, duplicate_ignored, zero cost
    else Unique delivery
        I->>D: Reconcile identity, check lock, sanitize and route
        I->>D: Commit inbound turn, run and initial checkpoints
        I->>R: Run from first unfinished checkpoint
        R->>D: Persist terminal result or leave resumable state
        I-->>C: HTTP 200 with IDs, decision and cost
    end
```

- **Idempotency.** Both `event_id` and `idempotency_key` are independently unique. SQLite serializes lookup and insert, and constraints protect the accepted record. Any replay keeps the original payload authoritative. If the two identifiers reference different accepted events, the event ID determines the returned record.
- **Canonical contacts.** Email is lowercased and plus tags are ignored by default. Dots are preserved. Phone matching strips formatting while retaining an explicit international prefix. CRM IDs are scoped by source. Names never establish identity.
- **Conflicts.** New aliases and name changes are audited. A conflicting proposed name leaves the stored name intact and sets a review flag. If identifiers resolve to multiple people, a review contact receives the event without claiming any of the conflicting aliases. That run escalates without invoking the provider.
- **Thread grouping.** A thread is keyed by canonical contact, track and explicit conversation ID. With no conversation ID, the channel is the fallback. With neither a usable alias nor a known contact, deliveries remain isolated.

### Thread and run state

```mermaid
stateDiagram-v2
    [*] --> NEW
    NEW --> TRIAGED: Triage checkpoint
    TRIAGED --> AI_DRAFTED: Draft committed
    AI_DRAFTED --> AI_DRAFTED: Later event
    NEW --> HUMAN_LOCKED: Takeover
    TRIAGED --> HUMAN_LOCKED: Takeover
    AI_DRAFTED --> HUMAN_LOCKED: Takeover
    HUMAN_LOCKED --> NEW: Release if previously new
    HUMAN_LOCKED --> TRIAGED: Release if previously triaged
    HUMAN_LOCKED --> AI_DRAFTED: Release if previously drafted
    NEW --> CLOSED: Close
    TRIAGED --> CLOSED: Close
    AI_DRAFTED --> CLOSED: Close
    HUMAN_LOCKED --> CLOSED: Close
    CLOSED --> NEW: New accepted delivery
```

Thread state describes the conversation. Run state describes a single inbound delivery and can be pending, running, interrupted, completed, blocked or escalated. An opt-out or a failed run can leave a usable triaged thread. Operators can also close a conversation through `POST /threads/{id}/close`. Closing clears the lock and unread indicator, records a control message once, and suppresses queued AI work. A new accepted delivery on the same conversation reopens it and routes normally. Replays leave closure intact.

```mermaid
erDiagram
    CONTACTS ||--o{ CONTACT_ALIASES : identifies
    CONTACTS ||--o{ RECONCILIATION_AUDIT : records
    CONTACTS ||--o{ THREADS : has
    THREADS ||--o{ INBOUND_EVENTS : receives
    THREADS ||--o{ MESSAGES : contains
    INBOUND_EVENTS |o--o{ MESSAGES : produces
    INBOUND_EVENTS ||--o{ RECONCILIATION_AUDIT : triggers
    INBOUND_EVENTS ||--o{ DUPLICATE_RECEIPTS : matches
    INBOUND_EVENTS ||--|| WORKFLOW_RUNS : starts
    WORKFLOW_RUNS ||--|{ WORKFLOW_STEPS : checkpoints
    WORKFLOW_RUNS ||--o{ WORKFLOW_ATTEMPTS : reserves
    WORKFLOW_RUNS ||--o| COST_LEDGER : charges
```

The schema enables foreign keys, UTC timestamps and exact integer microdollar accounting. Operator replies and control events have no inbound event ID. The cost ledger permits one charge per run. The message constraint permits one inbound item and one draft per event.

### Recovery and retry

```mermaid
sequenceDiagram
    participant W as Original worker
    participant D as SQLite
    participant N as Resumed worker
    W->>D: Commit acceptance and pre-gate checkpoints
    W->>D: Commit TRIAGED
    W--xD: Worker interruption
    N->>D: Find pending, running and interrupted runs
    D-->>N: Saved completed steps and attempt reservations
    N->>D: Reserve next attempt within budget
    N->>D: Commit draft, charge and final checkpoints atomically
```

`resume_incomplete_runs()` can run from a new process. Recovery leaves completed checkpoint contents and timestamps intact. The runner verifies its reservation in the provider transaction before making a call, so a superseded reservation cannot create a duplicate draft or charge. The supported topology is one Uvicorn worker per SQLite store. Concurrent independent workers can consume reservations when a recovery overtakes live work. A provider attempt reservation commits before invocation. If the worker dies in the attempt, recovery records it as interrupted and counts it against the three-attempt limit. An interrupted attempt may have been reserved without reaching the provider. Failed mock attempts carry zero simulated charge. Successful local side effects and completion records share one transaction. A live provider could charge during a crash window, so local exactly-once persistence cannot provide exactly-once external invocation.

### Human control

```mermaid
flowchart TD
    Takeover[Takeover write transaction] --> Latch[Set thread lock and latch incomplete runs]
    Inbound[Unique inbound delivery] --> Persist[Persist inbound turn and run]
    Persist --> Locked{Accepted under lock or latched?}
    Latch --> Locked
    Locked -->|Yes| Suppress[Block draft and leave cost at zero]
    Locked -->|No| Gate{Pre-gate allows AI?}
    Gate -->|No| NoAI[Deterministic resolution or review]
    Gate -->|Yes| Recheck[Acquire write transaction and check lock again]
    Recheck -->|Locked| Suppress
    Recheck -->|Unlocked| Publish[Call mock and commit draft and charge]
```

Takeover and release are idempotent. The lock is checked at acceptance, provider entry and publication. A provider call holding the SQLite write transaction completes before a competing takeover commits. Takeover also latches queued work, so release cannot revive a previously blocked turn. Release restores the prior thread state and permits processing of subsequent unique events.

### Pre-gate and metrics

The pre-gate masks recognizable email, phone and payment-card formats in stored message bodies. It detects known instruction override and prompt disclosure phrases, unsubscribe or stop-contact requests, and requests to process or store a card. Lock and identity review take precedence. MockLLMProvider receives the track and sanitized body, drafts a track-specific response and returns a deterministic charge based on sanitized text length. AI drafts and manual operator replies stay in the local timeline.

| Metric | Definition |
| --- | --- |
| Simulated LLM cost | Sum of committed cost-ledger rows, converted from integer microdollars |
| $0 L0 resolution | Finished opt-out, injection and out-of-policy runs divided by all finished unique runs excluding human-lock suppression. The denominator includes failed, identity-review and finished closure-suppressed runs. |
| Duplicates dropped | Number of duplicate receipts, with one receipt per dropped delivery |
| Human-locked threads | Count of currently locked threads |

Identity aliases and conflict audit fields retain matching values for investigation. Message bodies are stored after masking. Technical IDs are caller-provided and should contain opaque identifiers. Pattern rules cover common forms and leave other formats and obfuscations outside their detection coverage.

### API and local boundaries

| Method | Endpoint |
| --- | --- |
| POST | `/webhooks/ingest` |
| GET | `/threads`, `/threads/{id}`, `/events`, `/telemetry`, `/insights` |
| POST | `/threads/{id}/read`, `/threads/{id}/reply`, `/threads/{id}/takeover`, `/threads/{id}/release`, `/threads/{id}/close` |
| POST | `/demo/resume`, `/demo/scenarios/{name}` |
| GET | `/docs` offline API reference and `/openapi.json` generated FastAPI schema |

The app is designed for trusted local use and synthetic data. It has a single runner and uses serial SQLite writes for provider execution. A distributed version would use PostgreSQL transactions and worker leases or Temporal, plus provider idempotency keys and an outbox for delivery. Public deployment would require authenticated and signed webhooks, authorization, tenant separation, encryption, retention policy and privacy review. Opt-out handling is currently scoped to individual events. A production deployment would persist channel-specific contact consent.

An optional authenticated hosted mode serves FastAPI and the UI together, using SQLite on a mounted persistent disk.
