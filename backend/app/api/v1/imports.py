"""FastAPI endpoints for real CSV brand & orders data onboarding."""

import json
from typing import Any

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.services.csv_importer import (
    SAMPLE_CSV_CONTENT,
    get_data_source_summary,
    import_orders_csv,
)

router = APIRouter(prefix="/import", tags=["CSV Data Importer"])


@router.get("/template", response_class=PlainTextResponse, summary="Download sample CSV template")
def download_template() -> PlainTextResponse:
    return PlainTextResponse(
        content=SAMPLE_CSV_CONTENT,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="fitguard_orders_template.csv"'},
    )


@router.get("/summary", summary="Order and brand counts grouped by data_source")
def import_summary(db: Session = Depends(get_db)) -> dict[str, Any]:
    return get_data_source_summary(db)


@router.post("/load-sample", summary="Load built-in sample custom brands in one click")
def load_sample_brands(db: Session = Depends(get_db)) -> dict[str, Any]:
    return import_orders_csv(db, SAMPLE_CSV_CONTENT.encode())


@router.post("/orders-csv", summary="Upload custom brands, orders, returns, and reviews CSV")
async def upload_orders_csv(
    file: UploadFile = File(...),
    column_map: str | None = Form(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please upload a .csv file.",
        )
    parsed_map: dict[str, str] | None = None
    if column_map:
        try:
            raw = json.loads(column_map)
        except json.JSONDecodeError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid column_map JSON payload.",
            ) from exc
        if not isinstance(raw, dict):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="column_map must be a JSON object.",
            )
        parsed_map = {str(k): str(v) for k, v in raw.items() if v}

    content = await file.read()
    try:
        return import_orders_csv(db, content, column_map=parsed_map)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
