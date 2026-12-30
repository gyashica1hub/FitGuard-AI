"""Automated data quality profiler and planted-anomaly verification report generator."""

from __future__ import annotations

import json
import math
from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy import text
from sqlalchemy.engine import Engine


def _two_proportion_z_test(k1: int, n1: int, k2: int, n2: int) -> tuple[float, float]:
    """Return `(z_score, approx_two_sided_p)` comparing two independent proportions."""
    if n1 == 0 or n2 == 0:
        return 0.0, 1.0
    p_pool = (k1 + k2) / (n1 + n2)
    denom = math.sqrt(max(1e-12, p_pool * (1.0 - p_pool) * (1.0 / n1 + 1.0 / n2)))
    z = (k2 / n2 - k1 / n1) / denom
    # Normal survival approximation via erfc
    p_val = math.erfc(abs(z) / math.sqrt(2.0))
    return round(z, 3), round(p_val, 6)


def run_data_quality_report(engine: Engine, output_dir: Path | None = None) -> dict:
    """Compute row counts, null/integrity checks, accounting checks, and anomaly signals."""
    tables = [
        "users",
        "brands",
        "categories",
        "products",
        "product_variants",
        "size_charts",
        "customers",
        "customer_measurements",
        "warehouses",
        "orders",
        "order_items",
        "shipments",
        "return_reasons",
        "returns",
        "reviews",
        "cost_assumptions",
    ]

    with engine.connect() as conn:
        row_counts = {
            tbl: int(conn.execute(text(f"SELECT COUNT(*) FROM {tbl}")).scalar_one())
            for tbl in tables
        }

        checks = {
            "duplicate_order_numbers": int(
                conn.execute(
                    text("SELECT COUNT(*) - COUNT(DISTINCT order_number) FROM orders")
                ).scalar_one()
            ),
            "duplicate_skus": int(
                conn.execute(
                    text("SELECT COUNT(*) - COUNT(DISTINCT sku) FROM product_variants")
                ).scalar_one()
            ),
            "negative_order_amounts": int(
                conn.execute(
                    text(
                        "SELECT COUNT(*) FROM orders "
                        "WHERE gross_amount < 0 OR discount_amount < 0 OR net_amount < 0"
                    )
                ).scalar_one()
            ),
            "discount_exceeds_gross": int(
                conn.execute(
                    text("SELECT COUNT(*) FROM orders WHERE discount_amount > gross_amount + 0.01")
                ).scalar_one()
            ),
            "refund_exceeds_line_paid": int(
                conn.execute(
                    text(
                        "SELECT COUNT(*) FROM returns r "
                        "JOIN order_items oi ON oi.id = r.order_item_id "
                        "WHERE r.refund_amount > (oi.unit_price * oi.quantity) + 0.01"
                    )
                ).scalar_one()
            ),
            "return_before_delivery": int(
                conn.execute(
                    text(
                        "SELECT COUNT(*) FROM returns r "
                        "JOIN order_items oi ON oi.id = r.order_item_id "
                        "JOIN shipments s ON s.order_id = oi.order_id "
                        "WHERE s.delivered_date IS NULL OR r.return_date < s.delivered_date"
                    )
                ).scalar_one()
            ),
            "delivery_before_order": int(
                conn.execute(
                    text(
                        "SELECT COUNT(*) FROM shipments s "
                        "JOIN orders o ON o.id = s.order_id "
                        "WHERE s.delivered_date IS NOT NULL AND s.delivered_date < o.order_date"
                    )
                ).scalar_one()
            ),
            "synthetic_provenance_coverage_orders": int(
                conn.execute(
                    text("SELECT COUNT(*) FROM orders WHERE data_source = 'synthetic'")
                ).scalar_one()
            ),
        }

        summary_row = (
            conn.execute(
                text(
                    """
                SELECT
                    COUNT(DISTINCT o.id) AS total_orders,
                    SUM(CASE WHEN o.order_status = 'delivered' THEN 1 ELSE 0 END)
                        AS delivered_orders,
                    SUM(CASE WHEN o.order_status = 'cancelled' THEN 1 ELSE 0 END)
                        AS cancelled_orders,
                    MIN(o.order_date) AS min_order_date,
                    MAX(o.order_date) AS max_order_date
                FROM orders o
                """
                )
            )
            .mappings()
            .one()
        )

        item_return_row = (
            conn.execute(
                text(
                    """
                SELECT
                    COUNT(oi.id) AS total_items,
                    COUNT(r.id) AS returned_items,
                    SUM(CASE WHEN oi.cost_basis = 'actual_recorded' THEN 1 ELSE 0 END)
                        AS actual_cost_items,
                    SUM(oi.unit_price * oi.quantity) AS gross_line_revenue,
                    COALESCE(SUM(r.refund_amount), 0) AS total_refunds,
                    COALESCE(
                        SUM(r.reverse_shipping_cost + r.processing_cost + r.restocking_cost),
                        0
                    ) AS incremental_return_handling_cost,
                    COALESCE(SUM(r.recovery_value), 0) AS recovered_inventory_value
                FROM order_items oi
                JOIN orders o ON o.id = oi.order_id
                LEFT JOIN returns r ON r.order_item_id = oi.id
                WHERE o.order_status = 'delivered'
                """
                )
            )
            .mappings()
            .one()
        )

        # Verify planted anomalies via SQL + z-test
        sc01 = (
            conn.execute(
                text(
                    """
                SELECT
                    CASE WHEN o.order_date >= '2026-11-01' THEN 'post' ELSE 'pre' END AS win,
                    COUNT(*) AS n,
                    COUNT(r.id) AS k
                FROM order_items oi
                JOIN orders o ON o.id = oi.order_id
                JOIN product_variants pv ON pv.id = oi.variant_id
                JOIN products p ON p.id = pv.product_id
                JOIN brands b ON b.id = p.brand_id
                JOIN categories c ON c.id = p.category_id
                LEFT JOIN returns r ON r.order_item_id = oi.id
                WHERE o.order_status = 'delivered'
                  AND b.code = 'BR-URS'
                  AND c.code IN ('CAT-KRT', 'CAT-TRS')
                  AND p.fit_type = 'slim'
                  AND oi.selected_size IN ('M', 'L')
                GROUP BY win
                """
                )
            )
            .mappings()
            .all()
        )
        sc01_map = {row["win"]: (int(row["k"]), int(row["n"])) for row in sc01}
        k1, n1 = sc01_map.get("pre", (0, 0))
        k2, n2 = sc01_map.get("post", (0, 0))
        z1, p1 = _two_proportion_z_test(k1, n1, k2, n2)

        sc02 = (
            conn.execute(
                text(
                    """
                SELECT
                    CASE WHEN o.order_date >= '2026-10-15' THEN 'post' ELSE 'pre' END AS win,
                    COUNT(*) AS n,
                    COUNT(r.id) AS k,
                    AVG(s.delay_days) AS avg_delay
                FROM order_items oi
                JOIN orders o ON o.id = oi.order_id
                JOIN shipments s ON s.order_id = o.id
                JOIN warehouses w ON w.id = s.warehouse_id
                LEFT JOIN returns r ON r.order_item_id = oi.id
                WHERE o.order_status = 'delivered'
                  AND w.code = 'WH-MUM'
                  AND s.carrier_name = 'SwiftRoute Express'
                GROUP BY win
                """
                )
            )
            .mappings()
            .all()
        )
        sc02_map = {
            row["win"]: (int(row["k"]), int(row["n"]), round(float(row["avg_delay"] or 0), 2))
            for row in sc02
        }
        sk1, sn1, sd1 = sc02_map.get("pre", (0, 0, 0.0))
        sk2, sn2, sd2 = sc02_map.get("post", (0, 0, 0.0))
        z2, p2 = _two_proportion_z_test(sk1, sn1, sk2, sn2)

        sc05 = (
            conn.execute(
                text(
                    """
                SELECT
                    CASE WHEN o.order_date >= '2026-10-01' THEN 'post' ELSE 'pre' END AS win,
                    o.payment_method = 'COD' AS is_cod,
                    COUNT(*) AS n,
                    COUNT(r.id) AS k
                FROM order_items oi
                JOIN orders o ON o.id = oi.order_id
                JOIN product_variants pv ON pv.id = oi.variant_id
                JOIN products p ON p.id = pv.product_id
                JOIN brands b ON b.id = p.brand_id
                LEFT JOIN returns r ON r.order_item_id = oi.id
                WHERE o.order_status = 'delivered'
                  AND b.code = 'BR-MTC'
                GROUP BY win, is_cod
                """
                )
            )
            .mappings()
            .all()
        )

    total_items = int(item_return_row["total_items"])
    returned_items = int(item_return_row["returned_items"])
    actual_items = int(item_return_row["actual_cost_items"] or 0)

    report = {
        "generated_at": datetime.now(UTC).isoformat(),
        "data_source": "synthetic",
        "dialect": engine.dialect.name,
        "row_counts": row_counts,
        "integrity_checks": checks,
        "all_integrity_checks_passed": (
            checks["duplicate_order_numbers"] == 0
            and checks["duplicate_skus"] == 0
            and checks["negative_order_amounts"] == 0
            and checks["discount_exceeds_gross"] == 0
            and checks["refund_exceeds_line_paid"] == 0
            and checks["return_before_delivery"] == 0
            and checks["delivery_before_order"] == 0
        ),
        "dataset_summary": {
            "total_orders": int(summary_row["total_orders"]),
            "delivered_orders": int(summary_row["delivered_orders"] or 0),
            "cancelled_orders": int(summary_row["cancelled_orders"] or 0),
            "min_order_date": str(summary_row["min_order_date"]),
            "max_order_date": str(summary_row["max_order_date"]),
            "delivered_order_items": total_items,
            "returned_items": returned_items,
            "item_return_rate_pct": round((returned_items / max(1, total_items)) * 100.0, 2),
            "actual_cost_basis_pct": round((actual_items / max(1, total_items)) * 100.0, 2),
            "gross_line_revenue_inr": round(float(item_return_row["gross_line_revenue"] or 0), 2),
            "total_refunds_inr": round(float(item_return_row["total_refunds"] or 0), 2),
            "incremental_return_handling_cost_inr": round(
                float(item_return_row["incremental_return_handling_cost"] or 0), 2
            ),
            "recovered_inventory_value_inr": round(
                float(item_return_row["recovered_inventory_value"] or 0), 2
            ),
        },
        "planted_anomaly_verification": {
            "SC-01_urbansutra_slim_ml": {
                "baseline_rate_pct": round((k1 / max(1, n1)) * 100.0, 2),
                "baseline_n": n1,
                "post_rate_pct": round((k2 / max(1, n2)) * 100.0, 2),
                "post_n": n2,
                "z_score": z1,
                "p_value": p1,
            },
            "SC-02_wh_mum_swiftroute": {
                "baseline_rate_pct": round((sk1 / max(1, sn1)) * 100.0, 2),
                "baseline_avg_delay_days": sd1,
                "baseline_n": sn1,
                "post_rate_pct": round((sk2 / max(1, sn2)) * 100.0, 2),
                "post_avg_delay_days": sd2,
                "post_n": sn2,
                "z_score": z2,
                "p_value": p2,
            },
            "SC-05_mitti_cod_mix_shift_breakdown": [
                {
                    "window": r["win"],
                    "is_cod": bool(r["is_cod"]),
                    "items": int(r["n"]),
                    "returns": int(r["k"]),
                    "return_rate_pct": round((int(r["k"]) / max(1, int(r["n"]))) * 100.0, 2),
                }
                for r in sc05
            ],
        },
    }

    if output_dir is not None:
        output_dir.mkdir(parents=True, exist_ok=True)
        (output_dir / "data_quality_report.json").write_text(
            json.dumps(report, indent=2), encoding="utf-8"
        )
        ds = report["dataset_summary"]
        a1 = report["planted_anomaly_verification"]["SC-01_urbansutra_slim_ml"]
        a2 = report["planted_anomaly_verification"]["SC-02_wh_mum_swiftroute"]
        md = (
            f"""# FitGuard AI — Data Quality Report

> **Provenance:** Synthetic demonstration dataset (`data_source = 'synthetic'`, `seed = 42`).  
> **Dialect:** `{report["dialect"]}` · **Generated:** `{report["generated_at"]}`  
> **All Integrity Checks Passed:** `{report["all_integrity_checks_passed"]}`

## Dataset Summary
- Date span: `{ds["min_order_date"]}` → `{ds["max_order_date"]}`
- Total orders: **{ds["total_orders"]:,}** """
            f"(Delivered: {ds['delivered_orders']:,} · Cancelled: {ds['cancelled_orders']:,})\n"
            f"- Delivered order items: **{ds['delivered_order_items']:,}**\n"
            f"- Returned items: **{ds['returned_items']:,}** (**{ds['item_return_rate_pct']}%**)\n"
            f"- Actual-recorded cost basis share: **{ds['actual_cost_basis_pct']}%** "
            "(remainder marked `estimated_assumption`)\n"
            f"- Delivered line revenue: **₹{ds['gross_line_revenue_inr']:,.2f}**\n"
            f"- Total refunds: **₹{ds['total_refunds_inr']:,.2f}**\n"
            "- Incremental return handling cost: "
            f"**₹{ds['incremental_return_handling_cost_inr']:,.2f}**\n"
            f"- Recovered inventory value: **₹{ds['recovered_inventory_value_inr']:,.2f}**\n\n"
            "## Integrity Checks\n"
            "| Check | Count (Target = 0) |\n"
            "| :--- | ---: |\n"
            f"| Duplicate order numbers | {checks['duplicate_order_numbers']} |\n"
            f"| Duplicate SKUs | {checks['duplicate_skus']} |\n"
            f"| Negative order amounts | {checks['negative_order_amounts']} |\n"
            f"| Discount exceeds gross | {checks['discount_exceeds_gross']} |\n"
            f"| Refund exceeds line paid | {checks['refund_exceeds_line_paid']} |\n"
            f"| Return before delivery | {checks['return_before_delivery']} |\n"
            f"| Delivery before order | {checks['delivery_before_order']} |\n\n"
            "## Planted Anomaly Verification\n"
            f"- **SC-01 (UrbanSutra Slim M/L):** Baseline **{a1['baseline_rate_pct']}%** "
            f"(`n={a1['baseline_n']}`) → Post **{a1['post_rate_pct']}%** "
            f"(`n={a1['post_n']}`), `z={a1['z_score']}`, `p={a1['p_value']}`\n"
            f"- **SC-02 (WH-MUM + SwiftRoute):** Baseline **{a2['baseline_rate_pct']}%** "
            f"(avg delay `{a2['baseline_avg_delay_days']}d`) → Post **{a2['post_rate_pct']}%** "
            f"(avg delay `{a2['post_avg_delay_days']}d`), "
            f"`z={a2['z_score']}`, `p={a2['p_value']}`\n\n"
            "## Table Row Counts\n"
            "| Table | Rows |\n"
            "| :--- | ---: |\n"
            + "\n".join(f"| `{k}` | {v:,} |" for k, v in row_counts.items())
            + "\n"
        )
        (output_dir / "data_quality_report.md").write_text(md, encoding="utf-8")

    return report
