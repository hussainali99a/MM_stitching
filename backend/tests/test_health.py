from sqlalchemy.exc import OperationalError

from app.db.session import get_db
from app.main import app


def test_application_starts_and_health_is_available(client):
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_database_health_executes_query(client, override_db):
    response = client.get("/health/db")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "connected"}


def test_database_unavailable_returns_service_unavailable(client, caplog):
    class UnavailableSession:
        def execute(self, statement):
            raise OperationalError(
                "SELECT 1",
                {},
                Exception("connection password must not be exposed"),
            )

        def close(self):
            pass

    def unavailable_database():
        yield UnavailableSession()

    app.dependency_overrides[get_db] = unavailable_database
    try:
        response = client.get("/health/db")
    finally:
        app.dependency_overrides.pop(get_db, None)

    assert response.status_code == 503
    assert response.json() == {"detail": "Database unavailable"}
    assert "password must not be exposed" not in caplog.text
