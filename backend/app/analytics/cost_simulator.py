"""Phase 10: Return Cost & Unit-Economics Engine + Transparent 3-Scenario What-If Simulator."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from sqlalchemy import select, text
from sqlalchemy.engine import Connection
from sqlalchemy.orm import Session

from app.models import CostAssumption

# Transparent lever parameters (reason targets, reduction ranges, fixed & per-item cost in INR).
LEVER_SPECS: dict[str, dict[str, Any]] = {
    "size_recommendation": {
        "label": "AI Size & Fit Recommendation Rollout",
        "target_reasons": ("SIZE_SMALL", "SIZE_LARGE"),
        "conservative_reduction": 0.08,
        "expected_reduction": 0.16,
        "optimistic_reduction": 0.24,
        "fixed_cost_inr": 180_000.0,
        "per_return_target_cost_inr": 4.0,
    },
    "size_chart_fix": {
        "label": "Brand-Specific Size Chart Correction",
        "target_reasons": ("SIZE_SMALL", "SIZE_LARGE"),
        "conservative_reduction": 0.06,
        "expected_reduction": 0.12,
        "optimistic_reduction": 0.18,
        "fixed_cost_inr": 95_000.0,
        "per_return_target_cost_inr": 1.5,
    },
    "listing_clarity": {
        "label": "Color-Accurate Imagery & Listing Copy",
        "target_reasons": ("APPEARANCE_MISMATCH",),
        "conservative_reduction": 0.10,
        "expected_reduction": 0.20,
        "optimistic_reduction": 0.30,
        "fixed_cost_inr": 120_000.0,
        "per_return_target_cost_inr": 2.0,
    },
    "delivery_sla": {
        "label": "Carrier Rebalancing & SLA Reduction",
        "target_reasons": ("DELIVERY_DELAY", "REFUND_ISSUE"),
        "conservative_reduction": 0.12,
        "expected_reduction": 0.24,
        "optimistic_reduction": 0.34,
        "fixed_cost_inr": 160_000.0,
        "per_return_target_cost_inr": 6.0,
    },
    "quality_inspection": {
        "label": "Pre-Dispatch Fabric & Stitching QC",
        "target_reasons": ("QUALITY_DEFECT",),
        "conservative_reduction": 0.12,
        "expected_reduction": 0.22,
        "optimistic_reduction": 0.32,
        "fixed_cost_inr": 140_000.0,
        "per_return_target_cost_inr": 5.0,
    },
    "packaging_upgrade": {
        "label": "Protective Packaging Upgrade",
        "target_reasons": ("DAMAGED_ITEM",),
        "conservative_reduction": 0.15,
        "expected_reduction": 0.28,
        "optimistic_reduction": 0.40,
        "fixed_cost_inr": 75_000.0,
        "per_return_target_cost_inr": 3.5,
    },
}


def get_active_assumption(session: Session) -> dict[str, Any]:
    """Return active cost assumption row (or create default if somehow absent)."""
    row = session.execute(
        select(CostAssumption).where(CostAssumption.is_active.is_(True)).limit(1)
    ).scalar_one_or_none()
    if row is None:
        raise ValueError("No active cost assumption configured.")
    return {
        "version": row.version,
        "name": row.name,
        "forward_shipping_inr": float(row.forward_shipping_inr),
        "reverse_shipping_inr": float(row.reverse_shipping_inr),
        "packaging_inr": float(row.packaging_inr),
        "processing_inr": float(row.processing_inr),
        "restocking_inr": float(row.restocking_inr),
        "resaleable_recovery_pct": float(row.resaleable_recovery_pct),
        "refurbish_recovery_pct": float(row.refurbish_recovery_pct),
        "damaged_recovery_pct": float(row.damaged_recovery_pct),
        "unsellable_recovery_pct": float(row.unsellable_recovery_pct),
        "updated_at": row.updated_at.isoformat(),
    }


def update_active_assumption(session: Session, updates: dict[str, float]) -> dict[str, Any]:
    """Persist editable cost assumptions cleanly."""
    row = session.execute(
        select(CostAssumption).where(CostAssumption.is_active.is_(True)).limit(1)
    ).scalar_one_or_none()
    if row is None:
        raise ValueError("No active cost assumption configured.")
    for field, val in updates.items():
        if hasattr(row, field):
            setattr(row, field, val)
    row.updated_at = datetime.now(UTC)
    session.commit()
    return get_active_assumption(session)


def _cost_breakdown_by(conn: Connection, group_expr: str, limit: int = 10) -> list[dict[str, Any]]:
    rows = (
        conn.execute(
            text(
                f"""
                SELECT
                    {group_expr} AS label,
                    COUNT(*) AS returned_items,
                    ROUND(SUM(v.refund_amount), 2) AS refunds_inr,
                    ROUND(SUM(v.line_cogs - v.recovery_value), 2) AS unrecovered_cogs_inr,
                    ROUND(SUM(v.forward_shipping_cost + v.packaging_cost), 2) AS fwd_pkg_sunk_inr,
                    ROUND(SUM(v.incremental_return_cost), 2) AS handling_inr,
                    ROUND(SUM(v.net_return_economic_loss), 2) AS net_economic_loss_inr
                FROM vw_order_unit_economics v
                WHERE v.order_status = 'delivered' AND v.is_returned = 1
                GROUP BY {group_expr}
                ORDER BY net_economic_loss_inr DESC
                LIMIT :lim
                """
            ),
            {"lim": limit},
        )
        .mappings()
        .all()
    )
    return [
        {
            "label": str(r["label"]),
            "returned_items": int(r["returned_items"]),
            "refunds_inr": float(r["refunds_inr"] or 0.0),
            "unrecovered_cogs_inr": float(r["unrecovered_cogs_inr"] or 0.0),
            "fwd_pkg_sunk_inr": float(r["fwd_pkg_sunk_inr"] or 0.0),
            "handling_inr": float(r["handling_inr"] or 0.0),
            "net_economic_loss_inr": float(r["net_economic_loss_inr"] or 0.0),
        }
        for r in rows
    ]


def get_cost_analytics(session: Session) -> dict[str, Any]:
    """Return non-double-counted return cost waterfall, basis split, and breakdowns."""
    conn = session.connection()
    assumptions = get_active_assumption(session)

    summary = (
        conn.execute(
            text(
                """
                SELECT
                    COUNT(*) AS returned_items,
                    ROUND(SUM(v.refund_amount), 2) AS refunds_inr,
                    ROUND(SUM(v.line_cogs), 2) AS total_cogs_inr,
                    ROUND(SUM(v.recovery_value), 2) AS recovery_value_inr,
                    ROUND(SUM(v.line_cogs - v.recovery_value), 2) AS unrecovered_cogs_inr,
                    ROUND(SUM(v.forward_shipping_cost), 2) AS forward_shipping_sunk_inr,
                    ROUND(SUM(v.packaging_cost), 2) AS packaging_sunk_inr,
                    ROUND(SUM(v.reverse_shipping_cost), 2) AS reverse_shipping_inr,
                    ROUND(SUM(v.processing_cost), 2) AS processing_inr,
                    ROUND(SUM(v.restocking_cost), 2) AS restocking_inr,
                    ROUND(SUM(v.incremental_return_cost), 2) AS incremental_handling_inr,
                    ROUND(SUM(v.net_return_economic_loss), 2) AS net_economic_loss_inr,
                    SUM(CASE WHEN v.order_cost_basis = 'actual_recorded' THEN 1 ELSE 0 END)
                        AS actual_cnt,
                    SUM(CASE WHEN v.order_cost_basis = 'estimated_assumption' THEN 1 ELSE 0 END)
                        AS estimated_cnt
                FROM vw_order_unit_economics v
                WHERE v.order_status = 'delivered' AND v.is_returned = 1
                """
            )
        )
        .mappings()
        .one()
    )

    ret_n = int(summary["returned_items"] or 0)
    unrec_cogs = float(summary["unrecovered_cogs_inr"] or 0.0)
    fwd_sunk = float(summary["forward_shipping_sunk_inr"] or 0.0)
    pkg_sunk = float(summary["packaging_sunk_inr"] or 0.0)
    rev_ship = float(summary["reverse_shipping_inr"] or 0.0)
    proc = float(summary["processing_inr"] or 0.0)
    restock = float(summary["restocking_inr"] or 0.0)
    net_loss = round(unrec_cogs + fwd_sunk + pkg_sunk + rev_ship + proc + restock, 2)
    actual_cnt = int(summary["actual_cnt"] or 0)
    est_cnt = int(summary["estimated_cnt"] or 0)

    # Compare against what current editable assumptions would estimate for the same return volume
    est_handling_under_assumptions = ret_n * (
        assumptions["reverse_shipping_inr"]
        + assumptions["processing_inr"]
        + assumptions["restocking_inr"]
    )
    est_fwd_pkg_under_assumptions = ret_n * (
        assumptions["forward_shipping_inr"] + assumptions["packaging_inr"]
    )

    return {
        "returned_items": ret_n,
        "refunds_cash_returned_inr": float(summary["refunds_inr"] or 0.0),
        "total_cogs_returned_inr": float(summary["total_cogs_inr"] or 0.0),
        "recovery_value_inr": float(summary["recovery_value_inr"] or 0.0),
        "unrecovered_cogs_inr": unrec_cogs,
        "forward_shipping_sunk_inr": fwd_sunk,
        "packaging_sunk_inr": pkg_sunk,
        "reverse_shipping_inr": rev_ship,
        "processing_inr": proc,
        "restocking_inr": restock,
        "incremental_handling_inr": float(summary["incremental_handling_inr"] or 0.0),
        "net_economic_loss_inr": net_loss,
        "avg_loss_per_return_inr": round(net_loss / max(1, ret_n), 2),
        "cost_basis_split": {
            "actual_recorded_returns": actual_cnt,
            "estimated_assumption_returns": est_cnt,
            "actual_share_pct": round(actual_cnt / max(1, ret_n) * 100.0, 2),
        },
        "assumption_benchmark": {
            "handling_under_assumptions_inr": round(est_handling_under_assumptions, 2),
            "fwd_pkg_under_assumptions_inr": round(est_fwd_pkg_under_assumptions, 2),
        },
        "waterfall_components": [
            {"component": "Unrecovered COGS", "amount_inr": round(unrec_cogs, 2)},
            {"component": "Reverse Shipping", "amount_inr": round(rev_ship, 2)},
            {"component": "Forward Shipping (Sunk)", "amount_inr": round(fwd_sunk, 2)},
            {"component": "Processing & QC", "amount_inr": round(proc, 2)},
            {"component": "Packaging (Sunk)", "amount_inr": round(pkg_sunk, 2)},
            {"component": "Restocking", "amount_inr": round(restock, 2)},
        ],
        "by_brand": _cost_breakdown_by(conn, "v.brand_name"),
        "by_warehouse": _cost_breakdown_by(conn, "v.warehouse_code"),
        "by_region": _cost_breakdown_by(conn, "v.region"),
        "by_customer_segment": _cost_breakdown_by(conn, "v.customer_segment"),
        "by_reason": _cost_breakdown_by(conn, "v.return_reason_name", limit=10),
        "by_qc_grade": _cost_breakdown_by(conn, "v.qc_grade"),
        "active_assumptions": assumptions,
        "accounting_note": (
            "Refunds are tracked strictly as a cash-revenue offset and are NOT added on top of "
            "unrecovered COGS (COGS - recovery_value), preventing double-counting."
        ),
    }


def simulate_scenarios(session: Session, lever_intensities: dict[str, float]) -> dict[str, Any]:
    """Compute Conservative, Expected, and Optimistic ROI projections from transparent math."""
    conn = session.connection()
    rows = (
        conn.execute(
            text(
                """
                SELECT
                    v.return_reason_code AS code,
                    COUNT(*) AS cnt,
                    AVG(v.net_return_economic_loss) AS avg_loss,
                    AVG(v.line_revenue) AS avg_rev
                FROM vw_order_unit_economics v
                WHERE v.order_status = 'delivered' AND v.is_returned = 1
                GROUP BY v.return_reason_code
                """
            )
        )
        .mappings()
        .all()
    )
    by_code = {str(r["code"]): dict(r) for r in rows}

    lever_summaries: list[dict[str, Any]] = []
    totals = {
        "conservative": {"avoided": 0.0, "savings": 0.0, "cost": 0.0},
        "expected": {"avoided": 0.0, "savings": 0.0, "cost": 0.0},
        "optimistic": {"avoided": 0.0, "savings": 0.0, "cost": 0.0},
    }

    # Combine reduction factors multiplicatively per reason code to avoid >100% double-counting
    for scenario_key, factor_field in [
        ("conservative", "conservative_reduction"),
        ("expected", "expected_reduction"),
        ("optimistic", "optimistic_reduction"),
    ]:
        remaining_factor: dict[str, float] = {code: 1.0 for code in by_code}
        total_intervention_cost = 0.0

        for lever_key, spec in LEVER_SPECS.items():
            intensity = max(0.0, min(1.0, float(lever_intensities.get(lever_key, 0.0)) / 100.0))
            if intensity <= 0:
                continue
            target_volume = sum(
                int(by_code.get(c, {}).get("cnt") or 0) for c in spec["target_reasons"]
            )
            total_intervention_cost += (
                spec["fixed_cost_inr"] * (0.4 + 0.6 * intensity)
                + target_volume * intensity * spec["per_return_target_cost_inr"]
            )
            red = float(spec[factor_field]) * intensity
            for code in spec["target_reasons"]:
                if code in remaining_factor:
                    remaining_factor[code] *= 1.0 - red

        avoided = 0.0
        savings = 0.0
        for code, info in by_code.items():
            cnt = int(info["cnt"])
            avg_loss = float(info["avg_loss"] or 0.0)
            reduced = cnt * (1.0 - remaining_factor[code])
            avoided += reduced
            savings += reduced * avg_loss

        totals[scenario_key] = {
            "avoided": avoided,
            "savings": savings,
            "cost": total_intervention_cost,
        }

    for lever_key, spec in LEVER_SPECS.items():
        intensity_pct = max(0.0, min(100.0, float(lever_intensities.get(lever_key, 0.0))))
        target_cnt = sum(int(by_code.get(c, {}).get("cnt") or 0) for c in spec["target_reasons"])
        avg_target_loss = sum(
            int(by_code.get(c, {}).get("cnt") or 0)
            * float(by_code.get(c, {}).get("avg_loss") or 0.0)
            for c in spec["target_reasons"]
        ) / max(1, target_cnt)
        est_avoided_exp = target_cnt * (intensity_pct / 100.0) * spec["expected_reduction"]
        lever_summaries.append(
            {
                "key": lever_key,
                "label": spec["label"],
                "intensity_pct": round(intensity_pct, 1),
                "target_returns": target_cnt,
                "expected_avoided_returns": round(est_avoided_exp, 1),
                "expected_gross_savings_inr": round(est_avoided_exp * avg_target_loss, 2),
                "conservative_reduction_pct": round(spec["conservative_reduction"] * 100.0, 1),
                "expected_reduction_pct": round(spec["expected_reduction"] * 100.0, 1),
                "optimistic_reduction_pct": round(spec["optimistic_reduction"] * 100.0, 1),
            }
        )

    scenarios = []
    for key, label in [
        ("conservative", "Conservative"),
        ("expected", "Expected"),
        ("optimistic", "Optimistic"),
    ]:
        t = totals[key]
        net = t["savings"] - t["cost"]
        roi = (net / t["cost"] * 100.0) if t["cost"] > 0 else 0.0
        scenarios.append(
            {
                "scenario": key,
                "label": label,
                "avoided_returns": round(t["avoided"], 1),
                "operational_savings_inr": round(t["savings"], 2),
                "intervention_cost_inr": round(t["cost"], 2),
                "net_benefit_inr": round(net, 2),
                "roi_pct": round(roi, 1),
            }
        )

    return {
        "scenarios": scenarios,
        "levers": lever_summaries,
        "disclaimer": (
            "Projections apply multiplicative reduction caps across target return reasons on "
            "synthetic 18-month historical volume. These are modeled scenario ranges, NOT "
            "guaranteed real-world business outcomes."
        ),
    }
