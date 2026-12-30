"""Phase 8 Smart Alerts: compares Z-Score, IQR, and Isolation Forest anomaly detection."""

from __future__ import annotations

from datetime import UTC, date, datetime
from typing import Any

import numpy as np
from sklearn.ensemble import IsolationForest
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.analytics.rca_engine import analyze_root_causes
from app.models import BusinessAlert


def _detect_daily_anomalies(session: Session) -> dict[str, Any]:
    """Benchmark rolling Z-score vs IQR vs Isolation Forest on daily KPI rollups."""
    rows = (
        session.execute(
            text(
                """
                SELECT
                    order_date,
                    delivered_items,
                    returned_items,
                    CASE WHEN delivered_items > 0
                         THEN 100.0 * returned_items / delivered_items ELSE 0 END AS ret_rate,
                    delayed_item_share * 100.0 AS delayed_pct,
                    net_return_economic_loss AS loss_inr
                FROM vw_kpi_daily
                WHERE delivered_items >= 30
                ORDER BY order_date
                """
            )
        )
        .mappings()
        .all()
    )
    if len(rows) < 20:
        return {"days_evaluated": len(rows), "z_score_flags": 0, "iqr_flags": 0, "iforest_flags": 0}

    rates = np.array([float(r["ret_rate"]) for r in rows], dtype=float)
    delays = np.array([float(r["delayed_pct"] or 0) for r in rows], dtype=float)
    vols = np.array([float(r["delivered_items"]) for r in rows], dtype=float)
    losses = np.array([float(r["loss_inr"] or 0) for r in rows], dtype=float)

    # 1. Rolling 28-day Z-score
    z_flags = 0
    for i in range(28, len(rates)):
        win = rates[i - 28 : i]
        sd = float(np.std(win))
        if sd > 1e-6 and (rates[i] - float(np.mean(win))) / sd >= 2.5:
            z_flags += 1

    # 2. Global IQR upper fence
    q1, q3 = np.percentile(rates, [25, 75])
    iqr_fence = q3 + 1.5 * (q3 - q1)
    iqr_flags = int(np.sum(rates > iqr_fence))

    # 3. Unsupervised Isolation Forest
    X = np.column_stack([rates, delays, vols, losses])
    iso = IsolationForest(contamination=0.05, random_state=42)
    preds = iso.fit_predict(X)
    iforest_flags = int(np.sum(preds == -1))

    return {
        "days_evaluated": len(rows),
        "z_score_flags": z_flags,
        "iqr_flags": iqr_flags,
        "iqr_upper_fence_pct": round(float(iqr_fence), 2),
        "iforest_flags": iforest_flags,
    }


def _team_for_dimension(dim: str) -> str:
    return {
        "warehouse": "Supply Chain",
        "carrier": "Logistics Ops",
        "style_code": "Merchandising & QA",
        "brand": "Brand Management",
        "size": "Product & Sizing",
    }.get(dim, "Business Analytics")


def _action_for_dimension(dim: str, label: str, delta_pp: float) -> str:
    if dim in ("warehouse", "carrier"):
        return (
            f"Audit SLA delays and carrier routing for {label} "
            f"(+{delta_pp:.1f} pp return spike); rebalance lane capacity."
        )
    if dim == "style_code":
        return (
            f"Inspect batch measurements, fabric QC, and listing imagery for {label}; "
            "enable proactive FitGuard size guidance if fit-related."
        )
    return (
        f"Run Root Cause drill-down on {label} (+{delta_pp:.1f} pp) "
        "and confirm mix-shift vs. product rate change before intervening."
    )


def run_alert_scan(session: Session) -> dict[str, Any]:
    """Scan significant operational anomalies across dimensions and upsert into DB."""
    conn = session.connection()
    daily_bench = _detect_daily_anomalies(session)

    created_or_updated = 0
    dimensions = ["style_code", "warehouse", "carrier", "brand"]
    for dim in dimensions:
        analysis = analyze_root_causes(
            conn,
            baseline_start=date(2026, 7, 1),
            baseline_end=date(2026, 9, 30),
            current_start=date(2026, 10, 1),
            current_end=date(2026, 12, 28),
            dimension=dim,
            min_sample=30,
        )
        for c in analysis["contributors"][:5]:
            if not c["statistically_significant"] or c["delta_pp"] < 4.0:
                continue
            code = f"ALT-{dim[:3].upper()}-{c['segment_key']}".replace(" ", "_")[:40]
            if c["z_score"] >= 8.0 or c["excess_returns"] >= 120:
                sev = "critical"
            elif c["z_score"] >= 5.0 or c["excess_returns"] >= 60:
                sev = "high"
            elif c["delta_pp"] >= 6.0:
                sev = "medium"
            else:
                sev = "low"

            existing = session.execute(
                select(BusinessAlert).where(BusinessAlert.alert_code == code)
            ).scalar_one_or_none()
            evidence = {
                "baseline_n": c["baseline_n"],
                "current_n": c["current_n"],
                "delta_pp": c["delta_pp"],
                "excess_returns": c["excess_returns"],
                "excess_loss_inr": c["excess_loss_inr"],
                "p_value": c["p_value"],
                "avg_delay_baseline": c["avg_delay_baseline"],
                "avg_delay_current": c["avg_delay_current"],
                "window": analysis["current_window"],
            }
            if existing is None:
                session.add(
                    BusinessAlert(
                        alert_code=code,
                        severity=sev,
                        metric_name="return_rate_pct",
                        segment_type=dim,
                        segment_value=str(c["segment_label"]),
                        baseline_value=float(c["baseline_rate_pct"]),
                        current_value=float(c["current_rate_pct"]),
                        sample_size=int(c["current_n"]),
                        z_score=float(c["z_score"]),
                        status="open",
                        evidence_json=evidence,
                        recommended_action=_action_for_dimension(
                            dim, str(c["segment_label"]), float(c["delta_pp"])
                        ),
                        assigned_team=_team_for_dimension(dim),
                        detected_at=datetime.now(UTC),
                    )
                )
            else:
                existing.severity = sev
                existing.baseline_value = float(c["baseline_rate_pct"])
                existing.current_value = float(c["current_rate_pct"])
                existing.sample_size = int(c["current_n"])
                existing.z_score = float(c["z_score"])
                existing.evidence_json = evidence
            created_or_updated += 1

    session.commit()
    return {
        "alerts_synced": created_or_updated,
        "daily_detector_benchmark": daily_bench,
    }


def list_alerts(
    session: Session,
    *,
    severity: str | None = None,
    status: str | None = None,
) -> dict[str, Any]:
    """Return persisted smart alerts with optional filtering and detector comparison."""
    stmt = select(BusinessAlert).order_by(BusinessAlert.z_score.desc())
    if severity:
        stmt = stmt.where(BusinessAlert.severity == severity)
    if status:
        stmt = stmt.where(BusinessAlert.status == status)
    rows = session.execute(stmt).scalars().all()
    bench = _detect_daily_anomalies(session)

    return {
        "total": len(rows),
        "daily_detector_benchmark": bench,
        "alerts": [
            {
                "id": a.id,
                "alert_code": a.alert_code,
                "severity": a.severity,
                "metric_name": a.metric_name,
                "segment_type": a.segment_type,
                "segment_value": a.segment_value,
                "baseline_value": a.baseline_value,
                "current_value": a.current_value,
                "sample_size": a.sample_size,
                "z_score": a.z_score,
                "status": a.status,
                "evidence_json": a.evidence_json,
                "recommended_action": a.recommended_action,
                "assigned_team": a.assigned_team,
                "detected_at": a.detected_at.isoformat(),
            }
            for a in rows
        ],
    }
