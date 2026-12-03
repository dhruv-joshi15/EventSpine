from fastapi.testclient import TestClient

from deploy.hosted import create_hosted_app

def test_hosted_demo_requires_access_for_reads_and_writes(tmp_path):
    delivery = {
        "event_id": "hosted", "idempotency_key": "hosted", "track": "contact_center",
        "channel": "email", "identity": {"email": "reviewer@example.test"}, "text": "Invoice request",
    }
    with TestClient(create_hosted_app(tmp_path / "hosted.sqlite", "test-secret")) as client:
        assert client.get("/healthz").status_code == 200
        assert client.get("/").status_code == 401
        assert client.get("/events").status_code == 401
        assert client.post("/webhooks/ingest", json=delivery).status_code == 401
        auth = ("reviewer", "test-secret")
        assert client.get("/", auth=auth).headers["Cache-Control"] == "private, no-store"
        response = client.post("/webhooks/ingest", json=delivery, auth=auth, headers={"sec-fetch-site": "cross-site"})
        assert response.status_code == 403
        assert client.post("/webhooks/ingest", json=delivery, auth=auth).status_code == 200
