"""Pytest fixtures providing isolated SQLite test database and FastAPI TestClient."""

from pathlib import Path
from typing import Generator

from dotenv import load_dotenv
import pytest

load_dotenv()
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app import models  # noqa: F401
from app.database import Base, get_db
from app.main import app
from tests.ai_test_helpers import test_settings  # noqa: F401


@pytest.fixture()
def db_session(tmp_path: Path) -> Generator[Session, None, None]:
    """Provide an isolated SQLite database session per test."""
    db_file = tmp_path / "test_paywise.db"
    engine = create_engine(
        f"sqlite:///{db_file.as_posix()}",
        connect_args={"check_same_thread": False},
        future=True,
    )

    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, class_=Session)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


@pytest.fixture()
def client(db_session: Session, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Generator[TestClient, None, None]:
    """Provide a FastAPI TestClient wired to the isolated test DB and upload directory."""
    upload_dir = tmp_path / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)
    monkeypatch.setenv("UPLOAD_DIR", str(upload_dir))
    # Keep FastAPI TestClient unit tests isolated from developer .env credentials.
    monkeypatch.setenv("PAYWISE_API_KEY", "")
    monkeypatch.setenv("GROQ_API_KEY", "")
    monkeypatch.setenv("HINDSIGHT_ENABLED", "false")
    monkeypatch.setenv("HINDSIGHT_API_KEY", "")

    from app.config import get_settings

    # Avoid calling init_db() against the default backend/paywise.db during TestClient lifespan.
    monkeypatch.setattr("app.main.init_db", lambda: None)
    get_settings.cache_clear()

    def _override_get_db() -> Generator[Session, None, None]:
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    get_settings.cache_clear()
