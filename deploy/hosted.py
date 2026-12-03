"""Access control for the isolated hosted demo entry point."""

import base64
import binascii
import os
import secrets
from pathlib import Path

from fastapi.responses import JSONResponse

from app.main import create_app


def create_hosted_app(db_path: Path, password: str):
    if not password or not password.isascii():
        raise ValueError("Set EVENTSPINE_DEMO_PASSWORD to a nonempty ASCII secret.")
    app = create_app(db_path, seed_data=True)
    expected = f"reviewer:{password}".encode()

    @app.middleware("http")
    async def demo_access(request, call_next):
        if request.method in {"GET", "HEAD"} and request.url.path == "/healthz":
            return JSONResponse({"status": "ok"})
        scheme, _, credentials = request.headers.get("authorization", "").partition(" ")
        try:
            supplied = base64.b64decode(credentials, validate=True) if scheme.lower() == "basic" else b""
        except (ValueError, binascii.Error):
            supplied = b""
        if not secrets.compare_digest(supplied, expected):
            return JSONResponse({"detail": "Reviewer credentials required."}, status_code=401,
                                headers={"WWW-Authenticate": 'Basic realm="EventSpine demo"'})
        response = await call_next(request)
        response.headers["Cache-Control"] = "private, no-store"
        return response

    return app


def create():
    return create_hosted_app(Path(os.environ["EVENTSPINE_DB"]), os.environ["EVENTSPINE_DEMO_PASSWORD"])
