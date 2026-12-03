import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from .database import Database
from .demo import scenario, seed
from .models import Inbound, Reply, ScenarioInput
from .provider import MockLLMProvider
from .service import EventSpine

STATIC = Path(__file__).with_name("static")


def create_app(db_path: Path, *, seed_data=True, provider=None, plus_aliases=True):
    database = Database(db_path)
    service = EventSpine(database, provider or MockLLMProvider(), plus_aliases=plus_aliases)

    @asynccontextmanager
    async def lifespan(_app):
        database.initialize()
        if seed_data:
            seed(service)
        yield

    app = FastAPI(title="EventSpine", version="1.0.0", lifespan=lifespan, docs_url=None, redoc_url=None)
    app.state.service = service
    app.mount("/static", StaticFiles(directory=STATIC), name="static")

    @app.middleware("http")
    async def browser_boundary(request: Request, call_next):
        if request.method == "POST" and request.headers.get("sec-fetch-site") in {"cross-site", "same-site"}:
            return JSONResponse({"detail": "Open EventSpine directly to make changes."}, status_code=403)
        return await call_next(request)

    @app.exception_handler(RequestValidationError)
    async def validation_error(_request, error):
        return JSONResponse(status_code=422, content={"detail": [
            {"field": ".".join(str(part) for part in item["loc"]), "message": item["msg"]}
            for item in error.errors()
        ]})

    @app.exception_handler(KeyError)
    async def missing(_request, _error):
        return JSONResponse(status_code=404, content={"detail": "Thread or scenario not found."})

    @app.get("/", include_in_schema=False)
    def index():
        return FileResponse(STATIC / "index.html")

    @app.get("/docs", include_in_schema=False)
    def reference():
        return FileResponse(STATIC / "docs.html")

    @app.post("/webhooks/ingest")
    def ingest(event: Inbound):
        return service.ingest(event)

    @app.get("/threads")
    def threads():
        return service.list_threads()

    @app.get("/threads/{thread_id}")
    def detail(thread_id: str):
        return service.detail(thread_id)

    @app.post("/threads/{thread_id}/read")
    def mark_read(thread_id: str):
        return service.mark_read(thread_id)

    @app.post("/threads/{thread_id}/takeover")
    def takeover(thread_id: str):
        return service.set_lock(thread_id, True)

    @app.post("/threads/{thread_id}/release")
    def release(thread_id: str):
        return service.set_lock(thread_id, False)

    @app.post("/threads/{thread_id}/close")
    def close_thread(thread_id: str):
        return service.close_thread(thread_id)

    @app.post("/threads/{thread_id}/reply")
    def reply(thread_id: str, message: Reply):
        return service.reply(thread_id, message.text)

    @app.get("/events")
    def events(limit: int = Query(50, ge=1, le=200)):
        return service.events(limit)

    @app.get("/telemetry")
    def telemetry():
        return service.telemetry()

    @app.get("/insights")
    def insights():
        return service.insights()

    @app.post("/demo/resume")
    def resume():
        return {"resumed_run_ids": service.runner.resume_incomplete_runs()}

    @app.post("/demo/scenarios/{name}")
    def demo(name: str, options: ScenarioInput):
        try:
            return scenario(service, name, options)
        except ValueError as error:
            return JSONResponse(status_code=400, content={"detail": str(error)})

    return app


app = create_app(
    Path(os.environ.get("EVENTSPINE_DB", "data/eventspine.sqlite3")),
    seed_data=os.environ.get("EVENTSPINE_SEED", "1") != "0",
    plus_aliases=os.environ.get("EVENTSPINE_PLUS_ALIASES", "1") != "0",
)
