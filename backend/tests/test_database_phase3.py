"""Phase 3 tests: schema completeness, data integrity, views, and anomaly signals."""

from pathlib import Path

from sqlalchemy import inspect, text

from app.db.session import engine
from app.services.data_quality import run_data_quality_report


def test_all_20_tables_exist() -> None:
    inspector = inspect(engine)
    table_names = set(inspector.get_table_names())
    expected = {
        "users",
        "audit_logs",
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
        "predictions",
        "cost_assumptions",
        "business_alerts",
        "business_interventions",
    }
    assert expected.issubset(table_names)


def test_analytical_views_exist_and_reconcile() -> None:
    inspector = inspect(engine)
    views = set(inspector.get_view_names())
    assert {
        "vw_order_unit_economics",
        "vw_kpi_daily",
        "vw_sku_return_summary",
        "vw_copilot_orders",
    }.issubset(views)

    with engine.connect() as conn:
        raw_returns = conn.execute(text("SELECT COUNT(*) FROM returns")).scalar_one()
        daily_returns = conn.execute(
            text("SELECT SUM(returned_items) FROM vw_kpi_daily")
        ).scalar_one()
        sku_returns = conn.execute(
            text("SELECT SUM(returned_items) FROM vw_sku_return_summary")
        ).scalar_one()
        assert int(raw_returns) == int(daily_returns) == int(sku_returns)


def test_data_quality_and_planted_anomalies() -> None:
    report = run_data_quality_report(engine, output_dir=None)
    assert report["all_integrity_checks_passed"] is True
    assert report["dataset_summary"]["total_orders"] >= 60_000
    assert report["integrity_checks"]["synthetic_provenance_coverage_orders"] == 60_000

    # SC-01 UrbanSutra Slim M/L sizing spike must be strongly significant
    sc01 = report["planted_anomaly_verification"]["SC-01_urbansutra_slim_ml"]
    assert sc01["post_rate_pct"] > sc01["baseline_rate_pct"] + 10.0
    assert sc01["p_value"] < 0.001

    # SC-02 WH-MUM + SwiftRoute delay & return spike must be strongly significant
    sc02 = report["planted_anomaly_verification"]["SC-02_wh_mum_swiftroute"]
    assert sc02["post_avg_delay_days"] > sc02["baseline_avg_delay_days"] + 1.5
    assert sc02["post_rate_pct"] > sc02["baseline_rate_pct"] + 8.0
    assert sc02["p_value"] < 0.001

    # SC-05 Mitti & Co. within-group COD and Prepaid return rates remain stable
    sc05_rows = report["planted_anomaly_verification"]["SC-05_mitti_cod_mix_shift_breakdown"]
    by_key = {(r["window"], r["is_cod"]): r for r in sc05_rows}
    pre_cod_share = by_key[("pre", True)]["items"] / (
        by_key[("pre", True)]["items"] + by_key[("pre", False)]["items"]
    )
    post_cod_share = by_key[("post", True)]["items"] / (
        by_key[("post", True)]["items"] + by_key[("post", False)]["items"]
    )
    assert post_cod_share > pre_cod_share + 0.20


def test_advanced_sql_queries_execute_cleanly() -> None:
    sql_file = Path(__file__).resolve().parents[2] / "database" / "analytics_queries.sql"
    raw = sql_file.read_text(encoding="utf-8")
    statements = [s.strip() for s in raw.split(";") if s.strip()]
    with engine.connect() as conn:
        for stmt in statements:
            lines = [ln for ln in stmt.splitlines() if not ln.strip().startswith("--")]
            if not "\n".join(lines).strip():
                continue
            rows = conn.execute(text(stmt)).fetchall()
            assert len(rows) > 0
