"""Transparent rule-based and empirical-feedback-adjusted Size & Fit recommendation engine.

Strictly avoids reading audit-only ground truth (`brands.nominal_size_offset_cm`).
Uses only observable size charts, customer inputs, and historical `returns.fit_feedback`.
"""

from __future__ import annotations

from typing import Any

from sqlalchemy import text
from sqlalchemy.engine import Engine

SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL"]
SIZE_INDEX = {s: idx for idx, s in enumerate(SIZE_ORDER)}
MIN_EMPIRICAL_SAMPLE = 20


def list_fit_catalog(engine: Engine) -> list[dict[str, Any]]:
    """Return products with size charts and observable historical fit-return signals."""
    with engine.connect() as conn:
        products = (
            conn.execute(
                text(
                    """
                    SELECT
                        p.id AS product_id,
                        p.style_code,
                        p.name,
                        p.fit_type,
                        b.code AS brand_code,
                        b.name AS brand_name,
                        c.code AS category_code,
                        c.name AS category_name,
                        CAST(p.mrp AS FLOAT) AS mrp,
                        CAST(p.base_price AS FLOAT) AS base_price
                    FROM products p
                    JOIN brands b ON b.id = p.brand_id
                    JOIN categories c ON c.id = p.category_id
                    ORDER BY b.name, p.style_code
                    """
                )
            )
            .mappings()
            .all()
        )

        # Observable empirical fit feedback per product (never reads hidden nominal bias)
        stats_rows = (
            conn.execute(
                text(
                    """
                    SELECT
                        pv.product_id,
                        COUNT(*) AS delivered_items,
                        SUM(CASE WHEN r.fit_feedback = 'too_small' THEN 1 ELSE 0 END)
                            AS too_small_cnt,
                        SUM(CASE WHEN r.fit_feedback = 'too_large' THEN 1 ELSE 0 END)
                            AS too_large_cnt
                    FROM order_items oi
                    JOIN orders o ON o.id = oi.order_id
                    JOIN product_variants pv ON pv.id = oi.variant_id
                    LEFT JOIN returns r ON r.order_item_id = oi.id
                    WHERE o.order_status = 'delivered'
                    GROUP BY pv.product_id
                    """
                )
            )
            .mappings()
            .all()
        )
        stats_by_prod = {int(r["product_id"]): dict(r) for r in stats_rows}

    out = []
    for p in products:
        pid = int(p["product_id"])
        st = stats_by_prod.get(pid, {})
        delivered = int(st.get("delivered_items") or 0)
        ts = int(st.get("too_small_cnt") or 0)
        tl = int(st.get("too_large_cnt") or 0)
        out.append(
            {
                "product_id": pid,
                "style_code": str(p["style_code"]),
                "name": str(p["name"]),
                "fit_type": str(p["fit_type"]),
                "brand_code": str(p["brand_code"]),
                "brand_name": str(p["brand_name"]),
                "category_code": str(p["category_code"]),
                "category_name": str(p["category_name"]),
                "mrp": float(p["mrp"]),
                "base_price": float(p["base_price"]),
                "delivered_items": delivered,
                "too_small_returns": ts,
                "too_large_returns": tl,
                "too_small_rate_pct": round((ts / delivered) * 100.0, 2) if delivered else 0.0,
                "too_large_rate_pct": round((tl / delivered) * 100.0, 2) if delivered else 0.0,
            }
        )
    return out


def _compute_size_chart_scores(
    charts: list[dict[str, Any]],
    *,
    chest_cm: float | None,
    waist_cm: float | None,
    hip_cm: float | None,
    garment_fit: str,
    preferred_fit: str,
) -> tuple[list[dict[str, Any]], int, bool]:
    """Score every size XS-XXL from body measurements + ease preference.

    Returns `(scored_sizes, best_index, used_measurements)`.
    """
    ordered = sorted(charts, key=lambda r: SIZE_INDEX.get(str(r["size"]), 99))
    provided = [
        ("chest", chest_cm, "chest_min_cm", "chest_max_cm", 0.45),
        ("waist", waist_cm, "waist_min_cm", "waist_max_cm", 0.35),
        ("hip", hip_cm, "hip_min_cm", "hip_max_cm", 0.20),
    ]
    active = [(k, val, mn, mx, w) for k, val, mn, mx, w in provided if val is not None]

    # Small directional ease preference offset in cm
    ease_pref = 0.0
    if preferred_fit == "oversized":
        ease_pref += 2.0
    elif preferred_fit == "slim":
        ease_pref -= 1.5
    if garment_fit == "slim" and preferred_fit != "slim":
        ease_pref += 1.5
    elif garment_fit == "oversized" and preferred_fit == "slim":
        ease_pref -= 1.5

    if not active:
        return [], -1, False

    total_w = sum(w for _, _, _, _, w in active)
    scores: list[dict[str, Any]] = []
    for row in ordered:
        dist = 0.0
        for _k, val, mn_col, mx_col, w in active:
            lo = float(row[mn_col])
            hi = float(row[mx_col]) if row[mx_col] is not None else lo + 5.0
            mid = (lo + hi) / 2.0
            half_span = max(2.0, (hi - lo) / 2.0)
            target = float(val) + ease_pref
            dist += (w / total_w) * (abs(target - mid) / half_span)
        fit_score = round(max(0.0, min(100.0, 100.0 * (1.0 - min(dist, 3.0) / 3.0))), 1)
        scores.append(
            {
                "size": str(row["size"]),
                "score": fit_score,
                "distance": round(dist, 3),
                "chest_mid_cm": round(
                    (float(row["chest_min_cm"]) + float(row["chest_max_cm"])) / 2.0, 1
                ),
                "waist_mid_cm": round(
                    (float(row["waist_min_cm"]) + float(row["waist_max_cm"])) / 2.0, 1
                ),
                "hip_mid_cm": round((float(row["hip_min_cm"]) + float(row["hip_max_cm"])) / 2.0, 1)
                if row["hip_min_cm"] is not None and row["hip_max_cm"] is not None
                else None,
            }
        )

    best_idx = min(range(len(scores)), key=lambda i: scores[i]["distance"])
    return scores, best_idx, True


def recommend_size(
    engine: Engine,
    *,
    product_id: int,
    chest_cm: float | None = None,
    waist_cm: float | None = None,
    hip_cm: float | None = None,
    usual_size: str | None = None,
    preferred_fit: str = "regular",
    use_empirical_adjustment: bool = True,
) -> dict[str, Any]:
    """Recommend primary & alternative clothing sizes with transparent explanation."""
    with engine.connect() as conn:
        prod = (
            conn.execute(
                text(
                    """
                    SELECT
                        p.id AS product_id,
                        p.style_code,
                        p.name,
                        p.fit_type,
                        b.name AS brand_name,
                        c.name AS category_name
                    FROM products p
                    JOIN brands b ON b.id = p.brand_id
                    JOIN categories c ON c.id = p.category_id
                    WHERE p.id = :pid
                    """
                ),
                {"pid": product_id},
            )
            .mappings()
            .first()
        )
        if prod is None:
            raise ValueError(f"Product {product_id} not found.")

        charts = [
            dict(r)
            for r in conn.execute(
                text("SELECT * FROM size_charts WHERE product_id = :pid"),
                {"pid": product_id},
            ).mappings()
        ]

        # Empirical observable size-return skew (strictly from returns.fit_feedback)
        fb = (
            conn.execute(
                text(
                    """
                    SELECT
                        COUNT(*) AS delivered_items,
                        SUM(CASE WHEN r.fit_feedback = 'too_small' THEN 1 ELSE 0 END)
                            AS too_small_cnt,
                        SUM(CASE WHEN r.fit_feedback = 'too_large' THEN 1 ELSE 0 END)
                            AS too_large_cnt
                    FROM order_items oi
                    JOIN orders o ON o.id = oi.order_id
                    JOIN product_variants pv ON pv.id = oi.variant_id
                    LEFT JOIN returns r ON r.order_item_id = oi.id
                    WHERE o.order_status = 'delivered' AND pv.product_id = :pid
                    """
                ),
                {"pid": product_id},
            )
            .mappings()
            .one()
        )

    delivered_n = int(fb["delivered_items"] or 0)
    ts_cnt = int(fb["too_small_cnt"] or 0)
    tl_cnt = int(fb["too_large_cnt"] or 0)
    ts_rate = ts_cnt / delivered_n if delivered_n else 0.0
    tl_rate = tl_cnt / delivered_n if delivered_n else 0.0
    net_small_skew = ts_rate - tl_rate

    scores, best_idx, used_meas = _compute_size_chart_scores(
        charts,
        chest_cm=chest_cm,
        waist_cm=waist_cm,
        hip_cm=hip_cm,
        garment_fit=str(prod["fit_type"]),
        preferred_fit=preferred_fit,
    )

    reasons: list[str] = []
    if used_meas:
        baseline_idx = best_idx
        meas_count = sum(v is not None for v in (chest_cm, waist_cm, hip_cm))
        confidence_score = 0.86 if meas_count == 3 else (0.72 if meas_count == 2 else 0.58)
        reasons.append(
            f"Matched {meas_count}/3 provided body measurements against "
            f"{prod['brand_name']}'s size chart ({prod['fit_type']} fit)."
        )
    elif usual_size and usual_size in SIZE_INDEX:
        baseline_idx = SIZE_INDEX[usual_size]
        confidence_score = 0.54
        reasons.append(
            f"No measurements provided; using stated usual size ({usual_size}) as baseline."
        )
        # Build flat proxy scores around usual size for UI continuity
        ordered_charts = sorted(charts, key=lambda r: SIZE_INDEX.get(str(r["size"]), 99))
        scores = [
            {
                "size": str(r["size"]),
                "score": round(max(15.0, 90.0 - abs(i - baseline_idx) * 28.0), 1),
                "distance": float(abs(i - baseline_idx)),
                "chest_mid_cm": round(
                    (float(r["chest_min_cm"]) + float(r["chest_max_cm"])) / 2.0, 1
                ),
                "waist_mid_cm": round(
                    (float(r["waist_min_cm"]) + float(r["waist_max_cm"])) / 2.0, 1
                ),
                "hip_mid_cm": round((float(r["hip_min_cm"]) + float(r["hip_max_cm"])) / 2.0, 1)
                if r["hip_min_cm"] is not None and r["hip_max_cm"] is not None
                else None,
            }
            for i, r in enumerate(ordered_charts)
        ]
    else:
        # Pure cold-start customer
        baseline_idx = SIZE_INDEX["M"]
        confidence_score = 0.28
        reasons.append(
            "Cold-start profile (no measurements or usual size). Suggesting modal size M — "
            "please add chest/waist measurements for a reliable match."
        )
        ordered_charts = sorted(charts, key=lambda r: SIZE_INDEX.get(str(r["size"]), 99))
        scores = [
            {
                "size": str(r["size"]),
                "score": 50.0 if r["size"] == "M" else 30.0,
                "distance": 1.0,
                "chest_mid_cm": round(
                    (float(r["chest_min_cm"]) + float(r["chest_max_cm"])) / 2.0, 1
                ),
                "waist_mid_cm": round(
                    (float(r["waist_min_cm"]) + float(r["waist_max_cm"])) / 2.0, 1
                ),
                "hip_mid_cm": round((float(r["hip_min_cm"]) + float(r["hip_max_cm"])) / 2.0, 1)
                if r["hip_min_cm"] is not None and r["hip_max_cm"] is not None
                else None,
            }
            for r in ordered_charts
        ]

    # Empirical feedback adjustment (transparent threshold when sample >= 20)
    final_idx = baseline_idx
    adjustment_applied = 0
    if use_empirical_adjustment and delivered_n >= MIN_EMPIRICAL_SAMPLE:
        if net_small_skew >= 0.055:
            final_idx = min(len(SIZE_ORDER) - 1, baseline_idx + 1)
            adjustment_applied = final_idx - baseline_idx
            if adjustment_applied > 0:
                reasons.append(
                    f"Adjusted +1 size up ({SIZE_ORDER[baseline_idx]} → {SIZE_ORDER[final_idx]}) "
                    f"because historical 'too small' returns ({ts_cnt}/{delivered_n}, "
                    f"{ts_rate * 100:.1f}%) materially exceed 'too large' returns "
                    f"({tl_cnt}/{delivered_n}, {tl_rate * 100:.1f}%)."
                )
        elif net_small_skew <= -0.055:
            final_idx = max(0, baseline_idx - 1)
            adjustment_applied = final_idx - baseline_idx
            if adjustment_applied < 0:
                reasons.append(
                    f"Adjusted -1 size down ({SIZE_ORDER[baseline_idx]} → {SIZE_ORDER[final_idx]}) "
                    f"because historical 'too large' returns ({tl_cnt}/{delivered_n}, "
                    f"{tl_rate * 100:.1f}%) exceed 'too small' returns ({ts_rate * 100:.1f}%)."
                )
        else:
            reasons.append(
                f"Historical fit feedback is balanced ({ts_rate * 100:.1f}% small vs "
                f"{tl_rate * 100:.1f}% large across n={delivered_n}); no skew shift needed."
            )

    recommended_size = SIZE_ORDER[final_idx]
    baseline_size = SIZE_ORDER[baseline_idx]
    # Alternative size: second-best neighbor
    alt_idx = (
        min(len(SIZE_ORDER) - 1, final_idx + 1)
        if final_idx < len(SIZE_ORDER) - 1
        else final_idx - 1
    )
    if net_small_skew < -0.02 and final_idx > 0:
        alt_idx = final_idx - 1
    alternative_size = SIZE_ORDER[alt_idx]

    if confidence_score >= 0.72:
        conf_level = "high"
    elif confidence_score >= 0.50:
        conf_level = "medium"
    else:
        conf_level = "low"

    # Build per-dimension fit zone readout vs chosen size chart for 3D Envelope
    chosen_chart = next((c for c in charts if str(c["size"]) == recommended_size), charts[0])
    fit_zones: list[dict[str, Any]] = []
    for label, user_val, mn_col, mx_col in [
        ("chest", chest_cm, "chest_min_cm", "chest_max_cm"),
        ("waist", waist_cm, "waist_min_cm", "waist_max_cm"),
        ("hip", hip_cm, "hip_min_cm", "hip_max_cm"),
    ]:
        lo = float(chosen_chart[mn_col]) if chosen_chart[mn_col] is not None else 0.0
        hi = float(chosen_chart[mx_col]) if chosen_chart[mx_col] is not None else lo + 5.0
        mid = (lo + hi) / 2.0
        if user_val is None:
            zone = "unknown"
            diff = 0.0
        elif user_val > hi:
            zone = "tight"
            diff = round(user_val - hi, 1)
        elif user_val < lo:
            zone = "relaxed"
            diff = round(user_val - lo, 1)
        else:
            zone = "ideal"
            diff = round(user_val - mid, 1)
        fit_zones.append(
            {
                "dimension": label,
                "user_cm": round(user_val, 1) if user_val is not None else None,
                "garment_min_cm": round(lo, 1),
                "garment_max_cm": round(hi, 1),
                "garment_mid_cm": round(mid, 1),
                "diff_cm": diff,
                "zone": zone,
            }
        )

    return {
        "product_id": int(prod["product_id"]),
        "style_code": str(prod["style_code"]),
        "product_name": str(prod["name"]),
        "brand_name": str(prod["brand_name"]),
        "category_name": str(prod["category_name"]),
        "garment_fit": str(prod["fit_type"]),
        "recommended_size": recommended_size,
        "alternative_size": alternative_size,
        "baseline_size": baseline_size,
        "empirical_shift_steps": adjustment_applied,
        "confidence_level": conf_level,
        "confidence_score": round(confidence_score, 2),
        "used_measurements": used_meas,
        "reasons": reasons,
        "fit_zones": fit_zones,
        "size_scores": scores,
        "empirical_signal": {
            "delivered_items": delivered_n,
            "too_small_returns": ts_cnt,
            "too_large_returns": tl_cnt,
            "too_small_rate_pct": round(ts_rate * 100.0, 2),
            "too_large_rate_pct": round(tl_rate * 100.0, 2),
            "sample_sufficient": delivered_n >= MIN_EMPIRICAL_SAMPLE,
        },
        "disclaimer": (
            "Recommendations combine transparent chart matching and historical return-feedback "
            "rates on synthetic data. Always verify garment stretch & personal comfort."
        ),
    }


def validate_fit_strategies(engine: Engine) -> dict[str, Any]:
    """Honest evaluation on real DB fit-return rows where customers provided measurements.

    Measures directional agreement: if a customer returned size S as `too_small`,
    a recommendation that is STRICTLY larger than S (> S) counts as directionally aligned.
    If returned as `too_large`, strictly smaller than S (< S) counts as aligned.
    """
    with engine.connect() as conn:
        rows = (
            conn.execute(
                text(
                    """
                    SELECT
                        pv.product_id,
                        oi.selected_size,
                        r.fit_feedback,
                        cm.chest_cm,
                        cm.waist_cm,
                        cm.hip_cm,
                        cm.preferred_fit,
                        p.fit_type
                    FROM returns r
                    JOIN order_items oi ON oi.id = r.order_item_id
                    JOIN orders o ON o.id = oi.order_id
                    JOIN product_variants pv ON pv.id = oi.variant_id
                    JOIN products p ON p.id = pv.product_id
                    JOIN customer_measurements cm ON cm.customer_id = o.customer_id
                    WHERE r.fit_feedback IN ('too_small', 'too_large')
                      AND cm.consent_granted = TRUE
                    LIMIT 1200
                    """
                )
            )
            .mappings()
            .all()
        )

        chart_rows = conn.execute(text("SELECT * FROM size_charts")).mappings().all()
        fb_rows = (
            conn.execute(
                text(
                    """
                    SELECT
                        pv.product_id,
                        COUNT(*) AS delivered_items,
                        SUM(CASE WHEN r.fit_feedback = 'too_small' THEN 1 ELSE 0 END) AS ts,
                        SUM(CASE WHEN r.fit_feedback = 'too_large' THEN 1 ELSE 0 END) AS tl
                    FROM order_items oi
                    JOIN orders o ON o.id = oi.order_id
                    JOIN product_variants pv ON pv.id = oi.variant_id
                    LEFT JOIN returns r ON r.order_item_id = oi.id
                    WHERE o.order_status = 'delivered'
                    GROUP BY pv.product_id
                    """
                )
            )
            .mappings()
            .all()
        )

    charts_by_prod: dict[int, list[dict[str, Any]]] = {}
    for cr in chart_rows:
        charts_by_prod.setdefault(int(cr["product_id"]), []).append(dict(cr))
    fb_by_prod = {int(r["product_id"]): dict(r) for r in fb_rows}

    base_hits = 0
    adj_hits = 0
    total = 0
    shifted_cases = 0

    for row in rows:
        pid = int(row["product_id"])
        sel = str(row["selected_size"])
        if sel not in SIZE_INDEX or pid not in charts_by_prod:
            continue
        sel_idx = SIZE_INDEX[sel]
        _, base_idx, ok = _compute_size_chart_scores(
            charts_by_prod[pid],
            chest_cm=float(row["chest_cm"]) if row["chest_cm"] is not None else None,
            waist_cm=float(row["waist_cm"]) if row["waist_cm"] is not None else None,
            hip_cm=float(row["hip_cm"]) if row["hip_cm"] is not None else None,
            garment_fit=str(row["fit_type"]),
            preferred_fit=str(row["preferred_fit"]),
        )
        if not ok:
            continue

        st = fb_by_prod.get(pid, {})
        dn = int(st.get("delivered_items") or 0)
        skew = (
            ((int(st.get("ts") or 0) - int(st.get("tl") or 0)) / dn)
            if dn >= MIN_EMPIRICAL_SAMPLE
            else 0.0
        )
        adj_idx = base_idx
        if skew >= 0.055:
            adj_idx = min(len(SIZE_ORDER) - 1, base_idx + 1)
        elif skew <= -0.055:
            adj_idx = max(0, base_idx - 1)
        if adj_idx != base_idx:
            shifted_cases += 1

        fb_type = str(row["fit_feedback"])
        if (fb_type == "too_small" and base_idx > sel_idx) or (
            fb_type == "too_large" and base_idx < sel_idx
        ):
            base_hits += 1
        if (fb_type == "too_small" and adj_idx > sel_idx) or (
            fb_type == "too_large" and adj_idx < sel_idx
        ):
            adj_hits += 1
        total += 1

    base_pct = round((base_hits / max(1, total)) * 100.0, 2)
    adj_pct = round((adj_hits / max(1, total)) * 100.0, 2)
    return {
        "evaluated_fit_returns": total,
        "shifted_recommendations": shifted_cases,
        "rule_baseline_alignment_pct": base_pct,
        "feedback_adjusted_alignment_pct": adj_pct,
        "delta_pp": round(adj_pct - base_pct, 2),
        "methodology_note": (
            "Measured only on consented measurement profiles with returned fit feedback "
            "(`too_small` / `too_large`). Directional alignment checks whether the engine "
            "recommends a larger size for `too_small` returns or smaller size for `too_large`."
        ),
        "limitations": [
            "Synthetic measurements do not replace real anthropometric wear-trial studies.",
            "In-sample historical fit skew is shown transparently; "
            "deploy A/B testing on live traffic.",
        ],
    }
