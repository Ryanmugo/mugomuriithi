from __future__ import annotations

import json
import uuid
from pathlib import Path
from typing import Any

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.dependencies.auth import get_current_user, get_db
from app.constants import ChatRole
from app.models.chat_message import ChatMessage
from app.models.chat_session import ChatSession
from app.models.forecast import Forecast
from app.models.upload import Upload
from app.models.user import User
from app.services.gemini_service import GeminiService

router = APIRouter(prefix="/chat", tags=["AI Analyst"])


class AskRequest(BaseModel):
    upload_id: int
    question: str = Field(..., min_length=2, max_length=2000)
    session_id: int | None = None


class AskResponse(BaseModel):
    session_id: int
    answer: str
    dataset_name: str
    context_note: str


def _read_dataset(upload: Upload) -> pd.DataFrame:
    path = Path(upload.storage_path)
    if not path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="The stored dataset file is not available. Please upload it again.",
        )

    extension = path.suffix.lower()
    try:
        if extension == ".csv":
            return pd.read_csv(path, nrows=20000, low_memory=False)
        if extension in {".xlsx", ".xls"}:
            return pd.read_excel(
                path,
                sheet_name=upload.sheet_name or 0,
                nrows=20000,
            )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Could not read this dataset for analysis: {exc}",
        ) from exc

    raise HTTPException(
        status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
        detail="AI Analyst currently supports CSV and Excel datasets.",
    )


def _dataset_context(frame: pd.DataFrame, upload: Upload) -> tuple[dict[str, Any], str]:
    sampled = len(frame) < (upload.rows or len(frame))
    numeric: dict[str, Any] = {}
    for column in frame.select_dtypes(include="number").columns[:15]:
        values = pd.to_numeric(frame[column], errors="coerce").dropna()
        if values.empty:
            continue
        numeric[str(column)] = {
            "count": int(values.count()),
            "sum": round(float(values.sum()), 3),
            "mean": round(float(values.mean()), 3),
            "min": round(float(values.min()), 3),
            "max": round(float(values.max()), 3),
            "median": round(float(values.median()), 3),
        }

    categories: dict[str, Any] = {}
    safe_category_terms = ("product", "category", "item", "region", "branch", "channel", "store")
    for column in frame.select_dtypes(exclude="number").columns:
        normalized = str(column).lower()
        if any(term in normalized for term in ("email", "phone", "address", "customer", "contact", "password")):
            continue
        if any(term in normalized for term in safe_category_terms):
            top = frame[column].dropna().astype(str).value_counts().head(8)
            if not top.empty:
                categories[str(column)] = [
                    {"value": str(key)[:100], "rows": int(value)}
                    for key, value in top.items()
                ]

    date_info = {}
    date_column = upload.date_column
    if date_column and date_column in frame.columns:
        dates = pd.to_datetime(frame[date_column], errors="coerce").dropna()
        if not dates.empty:
            date_info = {
                "column": date_column,
                "earliest": str(dates.min()),
                "latest": str(dates.max()),
            }

    category_metrics: dict[str, Any] = {}
    target_column = upload.target_column
    if target_column and target_column in frame.columns:
        target_values = pd.to_numeric(frame[target_column], errors="coerce")
        for column in frame.columns:
            normalized = str(column).lower()
            if not any(term in normalized for term in safe_category_terms):
                continue
            if any(term in normalized for term in ("email", "phone", "address", "customer", "contact")):
                continue
            grouped = pd.DataFrame({
                "category": frame[column].astype("string"),
                "metric": target_values,
            }).dropna()
            if grouped.empty:
                continue
            totals = (
                grouped.groupby("category")["metric"]
                .agg(["sum", "mean", "count"])
                .sort_values("sum", ascending=False)
                .head(10)
            )
            category_metrics[str(column)] = [
                {
                    "category": str(index)[:100],
                    "total": round(float(row["sum"]), 3),
                    "average": round(float(row["mean"]), 3),
                    "records": int(row["count"]),
                }
                for index, row in totals.iterrows()
            ]

    monthly_trend: list[dict[str, Any]] = []
    if date_column and date_column in frame.columns and target_column and target_column in frame.columns:
        trend_frame = pd.DataFrame({
            "date": pd.to_datetime(frame[date_column], errors="coerce"),
            "metric": pd.to_numeric(frame[target_column], errors="coerce"),
        }).dropna()
        if not trend_frame.empty:
            monthly = (
                trend_frame.set_index("date")["metric"]
                .resample("MS")
                .sum()
                .dropna()
                .tail(24)
            )
            monthly_trend = [
                {"month": index.strftime("%Y-%m"), "total": round(float(value), 3)}
                for index, value in monthly.items()
            ]

    profile = {
        "dataset_name": upload.dataset_name,
        "rows_in_file": upload.rows,
        "rows_in_analysis_sample": int(len(frame)),
        "sampled_for_analysis": sampled,
        "columns": [str(c) for c in frame.columns[:40]],
        "target_column": target_column,
        "date_column": date_column,
        "date_range": date_info,
        "missing_values": {
            str(k): int(v)
            for k, v in frame.isna().sum().items()
            if int(v) > 0
        },
        "numeric_summary": numeric,
        "top_category_values": categories,
        "category_metrics_for_target": category_metrics,
        "monthly_target_totals": monthly_trend,
    }
    note = (
        "Analysis uses the first 20,000 rows read from this file; "
        "figures may differ from calculations over the entire dataset."
        if sampled else
        "Analysis used all rows read from this dataset."
    )
    return profile, note


@router.post("/ask", response_model=AskResponse)
def ask_dataset_question(
    payload: AskRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    upload = (
        db.query(Upload)
        .filter(
            Upload.id == payload.upload_id,
            Upload.company_id == current_user.company_id,
            Upload.deleted_at.is_(None),
        )
        .first()
    )
    if not upload:
        raise HTTPException(status_code=404, detail="Dataset not found for your company.")
    if not upload.storage_path:
        raise HTTPException(status_code=404, detail="Dataset file is not available.")

    session = None
    if payload.session_id is not None:
        session = (
            db.query(ChatSession)
            .filter(
                ChatSession.id == payload.session_id,
                ChatSession.company_id == current_user.company_id,
                ChatSession.user_id == current_user.id,
                ChatSession.upload_id == upload.id,
                ChatSession.is_active.is_(True),
                ChatSession.is_archived.is_(False),
                ChatSession.deleted_at.is_(None),
            )
            .first()
        )
        if not session:
            raise HTTPException(status_code=404, detail="Chat session not found.")

    if session is None:
        session = ChatSession(
            company_id=current_user.company_id,
            user_id=current_user.id,
            upload_id=upload.id,
            title=f"Questions about {upload.dataset_name}"[:255],
            session_key=uuid.uuid4().hex,
            description="Dataset-specific MUGONEXT AI Analyst conversation",
            rag_enabled=False,
            retrieval_enabled=False,
        )
        db.add(session)
        db.flush()

    try:
        frame = _read_dataset(upload)
        profile, context_note = _dataset_context(frame, upload)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Dataset analysis failed: {exc}") from exc

    history_rows = (
        db.query(ChatMessage)
        .filter(
            ChatMessage.chat_session_id == session.id,
            ChatMessage.company_id == current_user.company_id,
            ChatMessage.is_deleted.is_(False),
        )
        .order_by(ChatMessage.sequence_number.desc())
        .limit(8)
        .all()
    )
    history = [
        {"role": str(row.role.value if hasattr(row.role, "value") else row.role), "content": row.content}
        for row in reversed(history_rows)
    ]

    latest_forecast = (
        db.query(Forecast)
        .filter(
            Forecast.upload_id == upload.id,
            Forecast.company_id == current_user.company_id,
            Forecast.deleted_at.is_(None),
            Forecast.is_archived.is_(False),
            Forecast.is_active.is_(True),
        )
        .order_by(Forecast.created_at.desc())
        .first()
    )
    forecast_context = None
    if latest_forecast:
        forecast_context = {
            "name": latest_forecast.name,
            "target_column": latest_forecast.target_column,
            "frequency": latest_forecast.frequency,
            "forecast_periods": latest_forecast.forecast_periods,
            "predictions": (latest_forecast.predictions or [])[:30],
            "accuracy_score": latest_forecast.accuracy_score,
            "confidence_score": latest_forecast.confidence_score,
            "quality_score": latest_forecast.quality_score,
            "ai_explanation": latest_forecast.ai_explanation,
        }

    try:
        answer = GeminiService().answer_dataset_question(
            question=payload.question.strip(),
            dataset_profile=profile,
            conversation_history=history,
            forecast_context=forecast_context,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail="The AI Analyst is temporarily unavailable. Check the Gemini API configuration and try again.",
        ) from exc

    next_sequence = session.message_count
    db.add(
        ChatMessage(
            company_id=current_user.company_id,
            user_id=current_user.id,
            chat_session_id=session.id,
            role=ChatRole.USER,
            content=payload.question.strip(),
            sequence_number=next_sequence,
        )
    )
    db.add(
        ChatMessage(
            company_id=current_user.company_id,
            user_id=current_user.id,
            chat_session_id=session.id,
            role=ChatRole.ASSISTANT,
            content=answer,
            sequence_number=next_sequence + 1,
            ai_provider="google",
            model_name=GeminiService.MODEL,
            rag_used=False,
            retrieved_context={"dataset_profile": profile, "forecast_attached": bool(forecast_context)},
        )
    )
    session.message_count = next_sequence + 2
    session.last_message_at = pd.Timestamp.now(tz="UTC").to_pydatetime()
    session.context = {"upload_id": upload.id, "dataset_name": upload.dataset_name}
    db.commit()

    return AskResponse(
        session_id=session.id,
        answer=answer,
        dataset_name=upload.dataset_name,
        context_note=context_note,
    )
