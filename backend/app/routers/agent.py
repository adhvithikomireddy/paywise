"""AI Agent router exposing POST /api/agent/analyze."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.database import get_db
from app.schemas.agent import AgentAnalyzeResponse, AnalyzeRequest
from app.services.groq_service import GroqAgentService
from app.services.invoice_service import get_invoice_by_id
from app.utils.exceptions import NotFoundError

router = APIRouter(prefix="/api/agent", tags=["Agent"])


def get_agent_service(settings: Settings = Depends(get_settings)) -> GroqAgentService:
    """Dependency provider for GroqAgentService (overridable in tests)."""
    return GroqAgentService(settings=settings)


@router.post("/analyze", response_model=AgentAnalyzeResponse)
def analyze_invoice(
    payload: AnalyzeRequest,
    db: Session = Depends(get_db),
    agent_service: GroqAgentService = Depends(get_agent_service),
):
    """Run AI exception analysis on an invoice using deterministic findings, Hindsight, and Groq."""
    invoice = get_invoice_by_id(db, payload.invoice_id)
    if invoice is None:
        raise NotFoundError(f"Invoice '{payload.invoice_id}' was not found.")
    return agent_service.analyze_invoice(db, invoice)
