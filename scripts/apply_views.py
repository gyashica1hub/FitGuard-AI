"""Apply analytical SQL views and generate the FitGuard AI data quality report."""

from __future__ import annotations

import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = REPO_ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import text  # noqa: E402

from app.db.session import engine  # noqa: E402
from app.services.data_quality import run_data_quality_report  # noqa: E402


def apply_views() -> None:
    sql_path = REPO_ROOT / "database" / "views.sql"
    raw_sql = sql_path.read_text(encoding="utf-8")

    # Execute statements sequentially (compatible with both SQLite and PostgreSQL)
    statements = [stmt.strip() for stmt in raw_sql.split(";") if stmt.strip()]
    with engine.begin() as conn:
        for stmt in statements:
            # Skip pure comment blocks
            lines = [ln for ln in stmt.splitlines() if not ln.strip().startswith("--")]
            if not "\n".join(lines).strip():
                continue
            conn.execute(text(stmt))
    print(f"Applied {len(statements)} SQL statements from database/views.sql")


def main() -> None:
    apply_views()
    report = run_data_quality_report(engine, output_dir=REPO_ROOT / "reports")
    ds = report["dataset_summary"]
    print(
        f"Integrity passed: {report['all_integrity_checks_passed']} | "
        f"Orders: {ds['total_orders']:,} | Items: {ds['delivered_order_items']:,} | "
        f"Return rate: {ds['item_return_rate_pct']}%"
    )


if __name__ == "__main__":
    main()
