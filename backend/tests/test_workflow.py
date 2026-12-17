"""Full end-to-end AP exception lifecycle workflow test."""

import json

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.config import get_settings
from app.integrations.groq_client import GroqClientAdapter, GroqCompletionResult
from app.integrations.hindsight_client import MockHindsightAdapter
from app.models.purchase_order import PurchaseOrder
from app.models.vendor import Vendor
from app.routers.agent import get_agent_service
from app.routers.exceptions import get_hindsight_service
from app.routers.vendors import get_hindsight_service as get_vendor_hs_service
from app.services.groq_service import GroqAgentService
from app.services.hindsight_service import HindsightService
from tests.pdf_helpers import build_digital_pdf_bytes


class _WorkflowGroqClient(GroqClientAdapter):
    def generate_json(self, *, system_prompt: str, user_prompt: str) -> GroqCompletionResult:
        has_memory = "Previous" in user_prompt or "Verified AP resolution" in user_prompt
        return GroqCompletionResult(
            content=json.dumps(
                {
                    "recommendation": "NEEDS_REVIEW",
                    "risk_score": 78 if has_memory else 55,
                    "risk_level": "HIGH" if has_memory else "MEDIUM",
                    "explanation": "Invoice includes an unsupported rush surcharge not present on PO.",
                    "reasons": ["Unsupported rush fee detected", "Total exceeds PO amount"],
                    "memory_used": ["Verified AP resolution for vendor Global Cloud Corp"] if has_memory else [],
                    "memory_influenced": has_memory,
                    "influence_summary": "Past vendor resolution informed recommendation." if has_memory else "",
                }
            ),
            provider="groq",
            model="llama-3.3-70b-versatile",
        )


def test_complete_end_to_end_ap_workflow(client: TestClient, db_session: Session) -> None:
    vendor = Vendor(
        id="vnd-e2e-1",
        vendor_name="Global Cloud Corp",
        vendor_code="GCC-01",
        payment_terms="Net 30",
        bank_account_last4="4455",
    )
    po = PurchaseOrder(
        id="po-e2e-1",
        po_number="PO-E2E-2026",
        vendor_id=vendor.id,
        total_amount=2000.0,
        currency="USD",
        status="OPEN",
        expected_line_items=[
            {"description": "Enterprise Licenses", "quantity": 20.0, "unit_price": 100.0, "total": 2000.0}
        ],
    )
    db_session.add_all([vendor, po])
    db_session.commit()

    shared_mock_hindsight = MockHindsightAdapter()
    settings = get_settings()
    hs_service = HindsightService(settings=settings, adapter=shared_mock_hindsight)
    agent_service = GroqAgentService(
        settings=settings,
        groq_client=_WorkflowGroqClient(settings),
        hindsight_service=hs_service,
    )

    client.app.dependency_overrides[get_agent_service] = lambda: agent_service
    client.app.dependency_overrides[get_hindsight_service] = lambda: hs_service
    client.app.dependency_overrides[get_vendor_hs_service] = lambda: hs_service

    try:
        # 1. Upload PDF with unsupported charge
        pdf1 = build_digital_pdf_bytes(
            [
                "INVOICE",
                "Vendor: Global Cloud Corp",
                "Invoice Number: INV-E2E-001",
                "Invoice Date: 2026-12-01",
                "PO Number: PO-E2E-2026",
                "Bank Account Last 4: 4455",
                "Enterprise Licenses | 20 | $100.00 | $2000.00",
                "Rush Processing Surcharge | 1 | $250.00 | $250.00",
                "Subtotal: $2250.00",
                "Tax: $0.00",
                "Total Amount: $2250.00",
            ]
        )
        up_resp = client.post(
            "/api/invoices/upload",
            files={"file": ("inv_e2e_1.pdf", pdf1, "application/pdf")},
        )
        assert up_resp.status_code == 200
        inv1 = up_resp.json()
        assert inv1["status"] == "NEEDS_REVIEW"
        assert inv1["exceptionId"] is not None

        # 2. Run AI analysis on first invoice
        ai1_resp = client.post("/api/agent/analyze", json={"invoice_id": inv1["id"]})
        assert ai1_resp.status_code == 200
        assert ai1_resp.json()["memory_influenced"] is False

        # 3. Inspect exception detail
        exc_detail = client.get(f"/api/exceptions/{inv1['exceptionId']}")
        assert exc_detail.status_code == 200

        # 4. Human reviewer rejects the unsupported surcharge
        res_resp = client.post(
            f"/api/exceptions/{inv1['exceptionId']}/resolve",
            json={
                "decision": "rejected",
                "resolution_notes": "Unsupported rush surcharge rejected per MSA.",
                "actual_cause": "Unauthorized Additional Fee",
                "verification_status": "Verified by Finance",
            },
        )
        assert res_resp.status_code == 200
        assert res_resp.json()["hindsightRetained"] is True

        # 5. Upload a second invoice from same vendor and confirm Hindsight memory is retrieved
        pdf2 = build_digital_pdf_bytes(
            [
                "INVOICE",
                "Vendor: Global Cloud Corp",
                "Invoice Number: INV-E2E-002",
                "Invoice Date: 2026-12-10",
                "PO Number: PO-E2E-2026",
                "Bank Account Last 4: 4455",
                "Enterprise Licenses | 20 | $100.00 | $2000.00",
                "Rush Processing Surcharge | 1 | $150.00 | $150.00",
                "Subtotal: $2150.00",
                "Tax: $0.00",
                "Total Amount: $2150.00",
            ]
        )
        up2_resp = client.post(
            "/api/invoices/upload",
            files={"file": ("inv_e2e_2.pdf", pdf2, "application/pdf")},
        )
        assert up2_resp.status_code == 200
        inv2 = up2_resp.json()

        ai2_resp = client.post("/api/agent/analyze", json={"invoice_id": inv2["id"]})
        assert ai2_resp.status_code == 200
        ai2_body = ai2_resp.json()
        assert ai2_body["memory_influenced"] is True
        assert len(ai2_body["relevant_memories"]["previous_vendor_issues"]) == 1

        # 6. Check vendor history endpoint
        hist_resp = client.get(f"/api/vendors/{vendor.id}/history")
        assert hist_resp.status_code == 200
        hist = hist_resp.json()
        assert hist["riskInfo"]["totalInvoices"] == 2
        assert hist["riskInfo"]["rejectedResolutions"] == 1
        assert hist["memoryInfo"]["memoryCount"] == 1
    finally:
        client.app.dependency_overrides.clear()
