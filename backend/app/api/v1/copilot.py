"""FastAPI endpoints for Phase 12 AI Business Analyst Copilot & Read-Only SQL Sandbox."""

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.agents.copilot_service import answer_business_question, execute_safe_sql
from app.agents.sql_guard import SqlGuardError
from app.db.session import get_db

router = APIRouter(prefix="/copilot", tags=["AI Analyst Copilot"])


class CopilotAskRequest(BaseModel):
    question: str = Field(..., min_length=3, max_length=600)


class SqlPreviewRequest(BaseModel):
    sql: str = Field(..., min_length=6, max_length=2000)


@router.post("/ask", summary="Ask a grounded, DB-backed business analytics question")
def copilot_ask(payload: CopilotAskRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    return answer_business_question(db, payload.question)


@router.post("/sql-preview", summary="Validate and execute a read-only SQL query")
def copilot_sql_preview(
    payload: SqlPreviewRequest, db: Session = Depends(get_db)
) -> dict[str, Any]:
    try:
        return execute_safe_sql(db, payload.sql)
    except SqlGuardError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
