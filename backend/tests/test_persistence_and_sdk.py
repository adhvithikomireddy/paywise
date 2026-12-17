"""Database persistence across restarts and RealHindsightAdapter SDK contract tests."""

from pathlib import Path
from types import SimpleNamespace

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app import models  # noqa: F401
from app.config import Settings
from app.database import Base
from app.integrations.hindsight_client import RealHindsightAdapter
from app.models.exception import InvoiceException
from app.models.invoice import Invoice
from app.models.resolution import Resolution
from app.models.vendor import Vendor


def test_sqlite_persistence_across_engine_restart(tmp_path: Path) -> None:
    db_file = tmp_path / "restart_persist.db"
    url = f"sqlite:///{db_file.as_posix()}"

    engine1 = create_engine(url, connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=engine1)
    Session1 = sessionmaker(bind=engine1, class_=Session)
    with Session1() as s1:
        v = Vendor(id="v-persist", vendor_name="Persist Corp", vendor_code="PRS-1")
        inv = Invoice(
            id="inv-persist",
            invoice_number="INV-P-1",
            vendor_id=v.id,
            vendor_name=v.vendor_name,
            total_amount=300.0,
            status="APPROVED",
        )
        exc = InvoiceException(
            id="exc-persist",
            invoice_id=inv.id,
            exception_category="PRICE_VARIANCE",
            exception_severity="LOW",
            exception_summary="Minor variance",
            status="RESOLVED",
        )
        res = Resolution(
            id="res-persist",
            exception_id=exc.id,
            decision="approved",
            resolution_notes="Confirmed",
            actual_cause="Tolerance",
            verification_status="Verified by Finance",
        )
        s1.add_all([v, inv, exc, res])
        s1.commit()
    engine1.dispose()

    # Simulate server restart with a brand-new engine & session
    engine2 = create_engine(url, connect_args={"check_same_thread": False})
    Session2 = sessionmaker(bind=engine2, class_=Session)
    with Session2() as s2:
        loaded_inv = s2.query(Invoice).filter(Invoice.id == "inv-persist").first()
        loaded_res = s2.query(Resolution).filter(Resolution.id == "res-persist").first()
        assert loaded_inv is not None
        assert loaded_inv.status == "APPROVED"
        assert loaded_res is not None
        assert loaded_res.decision == "approved"
    engine2.dispose()


def test_real_hindsight_adapter_uses_verified_sdk_parameters(monkeypatch) -> None:
    recorded_calls = []

    class _StubSDKClient:
        def __init__(self, **kwargs):
            recorded_calls.append(("init", kwargs))

        def retain(self, **kwargs):
            recorded_calls.append(("retain", kwargs))
            return SimpleNamespace(success=True)

        def recall(self, **kwargs):
            recorded_calls.append(("recall", kwargs))
            return SimpleNamespace(
                results=[
                    SimpleNamespace(
                        text="Approved variance for vendor",
                        document_id="doc-99",
                        metadata={"memory_category": "historical_approval_decisions"},
                    )
                ]
            )

    monkeypatch.setattr("app.integrations.hindsight_client.Hindsight", _StubSDKClient)
    adapter = RealHindsightAdapter(base_url="http://localhost:8888", api_key="test-key")

    retain_res = adapter.retain_memory(
        bank_id="paywise-vendor-v1",
        content="Verified resolution",
        document_id="paywise-resolution-1",
        context="AP resolution",
        metadata={"memory_category": "historical_approval_decisions"},
        tags=["paywise"],
    )
    assert retain_res.success is True
    assert retain_res.provider == "hindsight"
    assert retain_res.status == "RETAINED"

    recalled = adapter.recall_memories(bank_id="paywise-vendor-v1", query="variance")
    assert len(recalled) == 1
    assert recalled[0].source_provider == "hindsight"
    assert recalled[0].category == "historical_approval_decisions"
    assert any(call[0] == "recall" and call[1]["max_tokens"] == 2048 for call in recorded_calls)
