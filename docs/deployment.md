# Hosted reviewer demo

Use a single FastAPI service with an attached persistent disk. It serves the browser UI and its API from the same origin and preserves SQLite, its WAL and shared-memory files on one volume. The default local entry point stays independent.

For example, Render supports this shape on a paid service. Creating the service and disk requires approval. A disk is attached to one instance and deploys can briefly interrupt traffic. [Render persistent disk documentation](https://render.com/docs/disks)

## Render setup

1. Create a **Web Service** from the GitHub repository, choose **Docker**, set Dockerfile Path to `./deploy/Dockerfile`, and disable automatic deploys to control when the demo changes.
2. Choose a plan that supports a disk. Attach a 1 GB disk mounted at `/var/data` before the initial deployment. Keep one instance and one Uvicorn worker.
3. Set `EVENTSPINE_DB=/var/data/eventspine.sqlite3`. Set `EVENTSPINE_DEMO_PASSWORD` to a generated ASCII secret kept in the service environment. Set the health check path to `/healthz`.
4. Deploy manually. Open the HTTPS URL and sign in as `reviewer` using the configured secret. Share the password privately. Verify that a signed-out browser receives HTTP 401 for both the UI and the API.
5. Send a synthetic event in Demo Lab. Restart the service and check that Event Explorer still shows the same event and workflow IDs.

The demo uses synthetic data and one shared reviewer credential. Everyone with that credential can ingest events, view the store and exercise operator controls. The authenticated entry point keeps the browser cross-site POST check and applies private, no-store caching to authenticated responses. There is no remote reset endpoint or per-reviewer tenancy. Create a new database path on the disk for an intentional fresh demo and retain the previous file until it can be archived.

A Vercel frontend is optional. SQLite belongs on the persistent backend volume because Vercel Functions provide temporary scratch space. A separate frontend would need a dedicated API origin, exact-origin CORS, and an explicit mutation authentication and CSRF design. Current browser middleware rejects cross-site and same-site cross-origin POSTs. The prepared same-origin service avoids that integration. [Vercel Functions runtime documentation](https://vercel.com/docs/functions/runtimes)
