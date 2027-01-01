"""Phase 8 Flagship: Return Root Cause Analysis & Kitagawa Mix-vs-Rate Decomposition Engine."""

from __future__ import annotations

import math
from datetime import date, timedelta
from typing import Any

from sqlalchemy import text
from sqlalchemy.engine import Connection

DIMENSION_SQL: dict[str, tuple[str, str]] = {
    "brand": ("v.brand_name", "v.brand_code"),
    "category": ("v.category_name", "v.category_code"),
    "size": ("v.selected_size", "v.selected_size"),
    "warehouse": ("v.warehouse_code", "v.warehouse_code"),
    "carrier": ("v.carrier_name", "v.carrier_name"),
    "region": ("v.region", "v.region"),
    "payment_method": ("v.payment_method", "v.payment_method"),
    "customer_segment": ("v.customer_segment", "v.customer_segment"),
    "fit_type": ("v.fit_type", "v.fit_type"),
    "style_code": ("v.style_code", "v.style_code"),
    "sku": ("v.sku", "v.sku"),
}

MIX_GROUP_SQL: dict[str, str] = {
    "payment_group": "CASE WHEN v.payment_method = 'COD' THEN 'COD' ELSE 'Prepaid' END",
    "category": "v.category_name",
    "warehouse": "v.warehouse_code",
    "fit_type": "v.fit_type",
    "customer_segment": "v.customer_segment",
}


def wilson_ci_95(successes: int, total: int) -> tuple[float, float]:
    """Compute 95% Wilson score confidence interval (returned as percentages)."""
    if total <= 0:
        return 0.0, 0.0
    z = 1.95996
    p = successes / total
    denom = 1.0 + (z * z) / total
    center = (p + (z * z) / (2.0 * total)) / denom
    margin = (z * math.sqrt((p * (1.0 - p) + (z * z) / (4.0 * total)) / total)) / denom
    return round(max(0.0, center - margin) * 100.0, 2), round(min(1.0, center + margin) * 100.0, 2)


def two_proportion_z_test(k1: int, n1: int, k2: int, n2: int) -> tuple[float, float]:
    """Return `(z_score, two_sided_p_value)` comparing baseline vs. current proportions."""
    if n1 <= 0 or n2 <= 0:
        return 0.0, 1.0
    p_pool = (k1 + k2) / (n1 + n2)
    denom = math.sqrt(max(1e-12, p_pool * (1.0 - p_pool) * (1.0 / n1 + 1.0 / n2)))
    z = (k2 / n2 - k1 / n1) / denom
    p_val = math.erfc(abs(z) / math.sqrt(2.0))
    return round(z, 3), round(p_val, 6)


def _build_maturity_clause(
    conn: Connection,
    as_of_date: date,
    params: dict[str, Any],
) -> tuple[str, str]:
    """Build portable SQL filter keeping only items past their category return window."""
    win_rows = (
        conn.execute(
            text("SELECT DISTINCT return_window_days FROM categories ORDER BY return_window_days")
        )
        .scalars()
        .all()
    )
    windows = [int(w) for w in win_rows if w is not None] or [14]
    parts = []
    for idx, w in enumerate(windows):
        cutoff_key = f"mat_cutoff_{idx}"
        win_key = f"mat_win_{idx}"
        params[cutoff_key] = (as_of_date - timedelta(days=w)).isoformat()
        params[win_key] = w
        parts.append(f"(cat.return_window_days = :{win_key} AND s.delivered_date <= :{cutoff_key})")
    clause = "AND s.delivered_date IS NOT NULL AND (" + " OR ".join(parts) + ")"
    joins = (
        "JOIN shipments s ON s.order_id = v.order_id "
        "JOIN categories cat ON cat.code = v.category_code"
    )
    return joins, clause


def analyze_root_causes(
    conn: Connection,
    *,
    baseline_start: date = date(2026, 7, 1),
    baseline_end: date = date(2026, 9, 30),
    current_start: date = date(2026, 10, 1),
    current_end: date = date(2026, 12, 28),
    dimension: str = "style_code",
    min_sample: int = 30,
    brand_code: str | None = None,
    mature_only: bool = False,
) -> dict[str, Any]:
    """Detect statistically significant deviations and rank excess return contributors.

    When ``mature_only=True``, excludes items whose category return window
    (``delivered_date + return_window_days``) has not elapsed by ``current_end``,
    preventing right-censoring bias from making fresh batches look artificially healthy.
    """
    if dimension not in DIMENSION_SQL:
        dimension = "style_code"
    label_expr, key_expr = DIMENSION_SQL[dimension]

    extra_filter = "AND v.brand_code = :brand_code" if brand_code else ""
    params: dict[str, Any] = {
        "b_start": baseline_start.isoformat(),
        "b_end": baseline_end.isoformat(),
        "c_start": current_start.isoformat(),
        "c_end": current_end.isoformat(),
    }
    if brand_code:
        params["brand_code"] = brand_code

    maturity_joins, maturity_filter = _build_maturity_clause(conn, current_end, params)

    # Always count how many recent items are still inside their return window so the UI can warn.
    immature_row = (
        conn.execute(
            text(
                f"""
                SELECT COUNT(*) AS total_curr,
                       SUM(CASE WHEN NOT (
                           s.delivered_date IS NOT NULL
                           AND s.delivered_date <= :max_check_cutoff
                       ) THEN 1 ELSE 0 END) AS rough_immature
                FROM vw_order_unit_economics v
                {maturity_joins}
                WHERE v.order_status = 'delivered'
                  AND v.order_date BETWEEN :c_start AND :c_end
                  {extra_filter}
                """
            ),
            {
                **params,
                "max_check_cutoff": (current_end - timedelta(days=14)).isoformat(),
            },
        )
        .mappings()
        .one()
    )
    mature_curr_count = (
        conn.execute(
            text(
                f"""
                SELECT COUNT(*) AS n
                FROM vw_order_unit_economics v
                {maturity_joins}
                WHERE v.order_status = 'delivered'
                  AND v.order_date BETWEEN :c_start AND :c_end
                  {extra_filter}
                  {maturity_filter}
                """
            ),
            params,
        ).scalar_one()
        or 0
    )
    total_curr_count = int(immature_row["total_curr"] or 0)
    immature_items_count = max(0, total_curr_count - int(mature_curr_count))

    active_joins = maturity_joins if mature_only else ""
    active_maturity_filter = maturity_filter if mature_only else ""

    overall_rows = (
        conn.execute(
            text(
                f"""
                SELECT
                    CASE
                        WHEN v.order_date BETWEEN :b_start AND :b_end THEN 'baseline'
                        WHEN v.order_date BETWEEN :c_start AND :c_end THEN 'current'
                    END AS win,
                    COUNT(*) AS n,
                    SUM(v.is_returned) AS k,
                    COALESCE(SUM(v.net_return_economic_loss), 0) AS total_loss
                FROM vw_order_unit_economics v
                {active_joins}
                WHERE v.order_status = 'delivered'
                  AND (
                    v.order_date BETWEEN :b_start AND :b_end
                    OR v.order_date BETWEEN :c_start AND :c_end
                  )
                  {extra_filter}
                  {active_maturity_filter}
                GROUP BY win
                """
            ),
            params,
        )
        .mappings()
        .all()
    )
    ov_map = {str(r["win"]): dict(r) for r in overall_rows if r["win"]}
    b_n = int(ov_map.get("baseline", {}).get("n") or 0)
    b_k = int(ov_map.get("baseline", {}).get("k") or 0)
    c_n = int(ov_map.get("current", {}).get("n") or 0)
    c_k = int(ov_map.get("current", {}).get("k") or 0)

    b_rate = (b_k / b_n) if b_n else 0.0
    c_rate = (c_k / c_n) if c_n else 0.0
    ov_z, ov_p = two_proportion_z_test(b_k, b_n, c_k, c_n)
    ov_excess = round(c_k - c_n * b_rate, 1)

    seg_rows = (
        conn.execute(
            text(
                f"""
                SELECT
                    {key_expr} AS seg_key,
                    {label_expr} AS seg_label,
                    CASE
                        WHEN v.order_date BETWEEN :b_start AND :b_end THEN 'baseline'
                        WHEN v.order_date BETWEEN :c_start AND :c_end THEN 'current'
                    END AS win,
                    COUNT(*) AS n,
                    SUM(v.is_returned) AS k,
                    COALESCE(SUM(v.net_return_economic_loss), 0) AS loss_inr,
                    AVG(v.delay_days) AS avg_delay
                FROM vw_order_unit_economics v
                {active_joins}
                WHERE v.order_status = 'delivered'
                  AND (
                    v.order_date BETWEEN :b_start AND :b_end
                    OR v.order_date BETWEEN :c_start AND :c_end
                  )
                  {extra_filter}
                  {active_maturity_filter}
                GROUP BY seg_key, seg_label, win
                """
            ),
            params,
        )
        .mappings()
        .all()
    )

    grouped: dict[str, dict[str, Any]] = {}
    for r in seg_rows:
        if not r["win"]:
            continue
        sk = str(r["seg_key"])
        entry = grouped.setdefault(sk, {"label": str(r["seg_label"])})
        entry[str(r["win"])] = {
            "n": int(r["n"]),
            "k": int(r["k"]),
            "loss": float(r["loss_inr"] or 0.0),
            "avg_delay": float(r["avg_delay"] or 0.0),
        }

    contributors: list[dict[str, Any]] = []
    skipped_low_volume = 0
    for sk, entry in grouped.items():
        b = entry.get("baseline", {"n": 0, "k": 0, "loss": 0.0, "avg_delay": 0.0})
        c = entry.get("current", {"n": 0, "k": 0, "loss": 0.0, "avg_delay": 0.0})
        if b["n"] < min_sample or c["n"] < min_sample:
            skipped_low_volume += 1
            continue

        rb = b["k"] / b["n"]
        rc = c["k"] / c["n"]
        delta_pp = round((rc - rb) * 100.0, 2)
        z, p_val = two_proportion_z_test(b["k"], b["n"], c["k"], c["n"])
        b_lo, b_hi = wilson_ci_95(b["k"], b["n"])
        c_lo, c_hi = wilson_ci_95(c["k"], c["n"])
        excess = c["k"] - c["n"] * rb
        avg_loss_per_ret = (c["loss"] / c["k"]) if c["k"] else 0.0
        excess_loss = round(excess * avg_loss_per_ret, 2)
        significant = p_val < 0.05 and abs(delta_pp) >= 1.5

        contributors.append(
            {
                "segment_key": sk,
                "segment_label": entry["label"],
                "baseline_n": b["n"],
                "baseline_returns": b["k"],
                "baseline_rate_pct": round(rb * 100.0, 2),
                "baseline_ci_low": b_lo,
                "baseline_ci_high": b_hi,
                "current_n": c["n"],
                "current_returns": c["k"],
                "current_rate_pct": round(rc * 100.0, 2),
                "current_ci_low": c_lo,
                "current_ci_high": c_hi,
                "delta_pp": delta_pp,
                "excess_returns": round(excess, 1),
                "excess_loss_inr": excess_loss,
                "avg_delay_baseline": round(b["avg_delay"], 2),
                "avg_delay_current": round(c["avg_delay"], 2),
                "z_score": z,
                "p_value": p_val,
                "statistically_significant": significant,
            }
        )

    contributors.sort(key=lambda r: r["excess_returns"], reverse=True)
    total_positive_excess = sum(max(0.0, r["excess_returns"]) for r in contributors)
    cumulative = 0.0
    for r in contributors:
        pos = max(0.0, r["excess_returns"])
        share = (pos / total_positive_excess * 100.0) if total_positive_excess > 0 else 0.0
        cumulative += share
        r["pareto_share_pct"] = round(share, 2)
        r["cumulative_pareto_pct"] = round(min(100.0, cumulative), 2)

    return {
        "dimension": dimension,
        "baseline_window": f"{baseline_start} → {baseline_end}",
        "current_window": f"{current_start} → {current_end}",
        "min_sample": min_sample,
        "mature_only": mature_only,
        "as_of_date": current_end.isoformat(),
        "immature_items_count": immature_items_count,
        "excluded_immature_items": immature_items_count if mature_only else 0,
        "skipped_low_volume_segments": skipped_low_volume,
        "overall": {
            "baseline_n": b_n,
            "baseline_returns": b_k,
            "baseline_rate_pct": round(b_rate * 100.0, 2),
            "current_n": c_n,
            "current_returns": c_k,
            "current_rate_pct": round(c_rate * 100.0, 2),
            "delta_pp": round((c_rate - b_rate) * 100.0, 2),
            "excess_returns": ov_excess,
            "z_score": ov_z,
            "p_value": ov_p,
        },
        "contributors": contributors[:25],
        "methodology_note": (
            "Quantifies observed statistical deviations using Wilson 95% confidence intervals, "
            "two-proportion z-tests, and minimum volume guardrails. Observed correlations do "
            "not alone prove causation; confirm via QA/ops inspection or controlled A/B tests."
        ),
    }


def compute_mix_rate_decomposition(
    conn: Connection,
    *,
    baseline_start: date = date(2026, 7, 1),
    baseline_end: date = date(2026, 9, 30),
    current_start: date = date(2026, 10, 1),
    current_end: date = date(2026, 12, 28),
    group_by: str = "payment_group",
    brand_code: str | None = "BR-MTC",
) -> dict[str, Any]:
    """Exact Kitagawa decomposition separating order-mix shift from within-group rate change."""
    group_expr = MIX_GROUP_SQL.get(group_by, MIX_GROUP_SQL["payment_group"])
    extra_filter = "AND v.brand_code = :brand_code" if brand_code else ""
    params: dict[str, Any] = {
        "b_start": baseline_start.isoformat(),
        "b_end": baseline_end.isoformat(),
        "c_start": current_start.isoformat(),
        "c_end": current_end.isoformat(),
    }
    if brand_code:
        params["brand_code"] = brand_code

    rows = (
        conn.execute(
            text(
                f"""
                SELECT
                    {group_expr} AS grp,
                    CASE
                        WHEN v.order_date BETWEEN :b_start AND :b_end THEN 'baseline'
                        WHEN v.order_date BETWEEN :c_start AND :c_end THEN 'current'
                    END AS win,
                    COUNT(*) AS n,
                    SUM(v.is_returned) AS k
                FROM vw_order_unit_economics v
                WHERE v.order_status = 'delivered'
                  AND (
                    v.order_date BETWEEN :b_start AND :b_end
                    OR v.order_date BETWEEN :c_start AND :c_end
                  )
                  {extra_filter}
                GROUP BY grp, win
                """
            ),
            params,
        )
        .mappings()
        .all()
    )

    by_grp: dict[str, dict[str, tuple[int, int]]] = {}
    tot_b = 0
    tot_c = 0
    ret_b = 0
    ret_c = 0
    for r in rows:
        if not r["win"]:
            continue
        g = str(r["grp"])
        w = str(r["win"])
        n, k = int(r["n"]), int(r["k"])
        by_grp.setdefault(g, {})[w] = (n, k)
        if w == "baseline":
            tot_b += n
            ret_b += k
        else:
            tot_c += n
            ret_c += k

    breakdown = []
    mix_sum = 0.0
    rate_sum = 0.0
    for g, vals in sorted(by_grp.items()):
        nb, kb = vals.get("baseline", (0, 0))
        nc, kc = vals.get("current", (0, 0))
        s0 = nb / tot_b if tot_b else 0.0
        s1 = nc / tot_c if tot_c else 0.0
        r0 = kb / nb if nb else 0.0
        r1 = kc / nc if nc else 0.0
        mix_eff = (s1 - s0) * ((r0 + r1) / 2.0) * 100.0
        rate_eff = (r1 - r0) * ((s0 + s1) / 2.0) * 100.0
        mix_sum += mix_eff
        rate_sum += rate_eff
        breakdown.append(
            {
                "group": g,
                "baseline_mix_pct": round(s0 * 100.0, 2),
                "current_mix_pct": round(s1 * 100.0, 2),
                "baseline_rate_pct": round(r0 * 100.0, 2),
                "current_rate_pct": round(r1 * 100.0, 2),
                "mix_effect_pp": round(mix_eff, 2),
                "rate_effect_pp": round(rate_eff, 2),
            }
        )

    base_total_pct = (ret_b / tot_b * 100.0) if tot_b else 0.0
    curr_total_pct = (ret_c / tot_c * 100.0) if tot_c else 0.0
    total_delta = curr_total_pct - base_total_pct

    if abs(mix_sum) > abs(rate_sum) * 1.4:
        interpretation = (
            f"Primarily an order-mix shift ({mix_sum:+.2f} pp composition vs. "
            f"{rate_sum:+.2f} pp within-group rate change). Review promotional/payment mix "
            "before attributing the spike to product defects."
        )
    elif abs(rate_sum) > abs(mix_sum) * 1.4:
        interpretation = (
            f"Primarily a within-segment rate change ({rate_sum:+.2f} pp rate vs. "
            f"{mix_sum:+.2f} pp mix shift). Prioritize product, sizing, or fulfillment QA."
        )
    else:
        interpretation = (
            f"Combined effect: {mix_sum:+.2f} pp order-mix shift and "
            f"{rate_sum:+.2f} pp within-segment rate change."
        )

    return {
        "brand_code": brand_code or "ALL",
        "group_by": group_by,
        "baseline_window": f"{baseline_start} → {baseline_end}",
        "current_window": f"{current_start} → {current_end}",
        "baseline_rate_pct": round(base_total_pct, 2),
        "current_rate_pct": round(curr_total_pct, 2),
        "total_delta_pp": round(total_delta, 2),
        "total_mix_effect_pp": round(mix_sum, 2),
        "total_rate_effect_pp": round(rate_sum, 2),
        "interpretation": interpretation,
        "groups": breakdown,
    }


def drilldown_segment_evidence(
    conn: Connection,
    *,
    dimension: str,
    segment_key: str,
    current_start: date = date(2026, 10, 1),
    current_end: date = date(2026, 12, 28),
) -> dict[str, Any]:
    """Return traceable return-reason breakdown and anonymized review evidence for a segment."""
    if dimension not in DIMENSION_SQL:
        dimension = "style_code"
    _, key_expr = DIMENSION_SQL[dimension]
    params = {
        "seg_key": segment_key,
        "c_start": current_start.isoformat(),
        "c_end": current_end.isoformat(),
    }

    reasons = (
        conn.execute(
            text(
                f"""
                SELECT
                    v.return_reason_name AS reason,
                    v.reason_group,
                    COUNT(*) AS count,
                    ROUND(SUM(v.net_return_economic_loss), 2) AS loss_inr
                FROM vw_order_unit_economics v
                WHERE v.order_status = 'delivered'
                  AND v.is_returned = 1
                  AND {key_expr} = :seg_key
                  AND v.order_date BETWEEN :c_start AND :c_end
                GROUP BY v.return_reason_name, v.reason_group
                ORDER BY count DESC
                LIMIT 6
                """
            ),
            params,
        )
        .mappings()
        .all()
    )

    reviews = (
        conn.execute(
            text(
                f"""
                SELECT
                    rv.rating,
                    rv.title,
                    rv.review_text,
                    rv.complaint_aspect,
                    rv.review_date
                FROM reviews rv
                JOIN vw_order_unit_economics v ON v.order_item_id = rv.order_item_id
                WHERE {key_expr} = :seg_key
                  AND v.order_date BETWEEN :c_start AND :c_end
                  AND rv.rating <= 3
                ORDER BY rv.review_date DESC
                LIMIT 5
                """
            ),
            params,
        )
        .mappings()
        .all()
    )

    return {
        "dimension": dimension,
        "segment_key": segment_key,
        "window": f"{current_start} → {current_end}",
        "top_reasons": [
            {
                "reason": str(r["reason"]),
                "group": str(r["reason_group"]),
                "count": int(r["count"]),
                "loss_inr": float(r["loss_inr"] or 0.0),
            }
            for r in reasons
        ],
        "sample_reviews": [
            {
                "rating": int(rv["rating"]),
                "title": str(rv["title"]),
                "text": str(rv["review_text"]),
                "aspect": str(rv["complaint_aspect"] or "general"),
                "date": str(rv["review_date"]),
            }
            for rv in reviews
        ],
    }


LAG_CHECKPOINTS = (1, 3, 5, 7, 10, 14)


def compute_return_lag_curve(
    conn: Connection,
    *,
    baseline_start: date = date(2026, 7, 1),
    baseline_end: date = date(2026, 9, 30),
    current_start: date = date(2026, 10, 1),
    current_end: date = date(2026, 12, 28),
    brand_code: str | None = None,
) -> dict[str, Any]:
    """Compare apples-to-apples cumulative return velocity at D+1, D+3, D+5, D+7, D+10, D+14.

    At each checkpoint ``d``, only delivered items with at least ``d`` elapsed days
    (``delivered_date <= current_end - d``) enter the denominator, eliminating
    right-censoring bias when evaluating recent batches early.
    """
    extra_filter = "AND v.brand_code = :brand_code" if brand_code else ""
    params: dict[str, Any] = {
        "b_start": baseline_start.isoformat(),
        "b_end": baseline_end.isoformat(),
        "c_start": current_start.isoformat(),
        "c_end": current_end.isoformat(),
    }
    if brand_code:
        params["brand_code"] = brand_code

    select_parts: list[str] = []
    for d in LAG_CHECKPOINTS:
        ck = f"lag_cutoff_{d}"
        params[ck] = (current_end - timedelta(days=d)).isoformat()
        select_parts.append(
            f"SUM(CASE WHEN s.delivered_date <= :{ck} THEN 1 ELSE 0 END) AS n_{d}, "
            f"SUM(CASE WHEN s.delivered_date <= :{ck} AND v.is_returned = 1 "
            f"AND v.days_after_delivery <= {d} THEN 1 ELSE 0 END) AS k_{d}"
        )

    rows = (
        conn.execute(
            text(
                f"""
                SELECT
                    CASE
                        WHEN v.order_date BETWEEN :b_start AND :b_end THEN 'baseline'
                        WHEN v.order_date BETWEEN :c_start AND :c_end THEN 'current'
                    END AS win,
                    COUNT(*) AS total_curr,
                    {", ".join(select_parts)}
                FROM vw_order_unit_economics v
                JOIN shipments s ON s.order_id = v.order_id
                WHERE v.order_status = 'delivered'
                  AND s.delivered_date IS NOT NULL
                  AND (
                    v.order_date BETWEEN :b_start AND :b_end
                    OR v.order_date BETWEEN :c_start AND :c_end
                  )
                  {extra_filter}
                GROUP BY win
                """
            ),
            params,
        )
        .mappings()
        .all()
    )
    by_win = {str(r["win"]): dict(r) for r in rows if r["win"]}
    b_row = by_win.get("baseline", {})
    c_row = by_win.get("current", {})

    points: list[dict[str, Any]] = []
    for d in LAG_CHECKPOINTS:
        bn = int(b_row.get(f"n_{d}") or 0)
        bk = int(b_row.get(f"k_{d}") or 0)
        cn = int(c_row.get(f"n_{d}") or 0)
        ck = int(c_row.get(f"k_{d}") or 0)
        br = (bk / bn * 100.0) if bn else 0.0
        cr = (ck / cn * 100.0) if cn else 0.0
        points.append(
            {
                "day": d,
                "label": f"D+{d}",
                "baseline_n": bn,
                "baseline_returns": bk,
                "baseline_rate_pct": round(br, 2),
                "current_n": cn,
                "current_returns": ck,
                "current_rate_pct": round(cr, 2),
                "delta_pp": round(cr - br, 2),
            }
        )

    total_current = int(c_row.get("total_curr") or 0)
    mature_14 = int(c_row.get("n_14") or 0)
    immature_14 = max(0, total_current - mature_14)

    d3 = next((p for p in points if p["day"] == 3), None)
    d7 = next((p for p in points if p["day"] == 7), None)
    if d3 and d7:
        if d3["delta_pp"] > 1.0 or d7["delta_pp"] > 1.0:
            summary = (
                f"Early warning confirmed: by Day 3 returns are already {d3['delta_pp']:+.2f} pts "
                f"vs normal, and {d7['delta_pp']:+.2f} pts by Day 7 — even before the full 14-day "
                "return window closes."
            )
        elif d3["delta_pp"] < -1.0 and d7["delta_pp"] < -1.0:
            summary = (
                f"Returns are trending lower early ({d3['delta_pp']:+.2f} pts by Day 3, "
                f"{d7['delta_pp']:+.2f} pts by Day 7) on matched-age orders."
            )
        else:
            summary = (
                f"Early return pace is close to normal ({d3['delta_pp']:+.2f} pts at Day 3, "
                f"{d7['delta_pp']:+.2f} pts at Day 7) on matched-age orders."
            )
    else:
        summary = "Insufficient delivered orders to compute early return velocity."

    return {
        "brand_code": brand_code or "ALL",
        "as_of_date": current_end.isoformat(),
        "baseline_window": f"{baseline_start} → {baseline_end}",
        "current_window": f"{current_start} → {current_end}",
        "immature_within_14d": immature_14,
        "points": points,
        "summary": summary,
    }
