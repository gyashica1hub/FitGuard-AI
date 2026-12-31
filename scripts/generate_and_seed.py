"""Deterministic synthetic fashion e-commerce generator & DB seeder for FitGuard AI.

Generates 60,000 orders (~75,000 order items) across 18 months (2025-07-01 to 2026-12-28)
with 5 documented ground-truth operational anomalies (see docs/SYNTHETIC_SCENARIOS.md).

All rows are explicitly tagged `data_source = 'synthetic'`.
Run from repository root:
    backend\\.venv\\Scripts\\python.exe scripts\\generate_and_seed.py --reset
"""

from __future__ import annotations

import argparse
import csv
import math
import random
import sys
import time
from datetime import date, timedelta
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = REPO_ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import func, insert, select, text  # noqa: E402

from app.db.session import SessionLocal, engine  # noqa: E402
from app.models import (  # noqa: E402
    Brand,
    Category,
    CostAssumption,
    Customer,
    CustomerMeasurement,
    Order,
    OrderItem,
    Product,
    ProductVariant,
    ReturnReason,
    ReturnRecord,
    Review,
    Shipment,
    SizeChart,
    User,
    Warehouse,
)

SEED = 42
START_DATE = date(2025, 7, 1)
END_DATE = date(2026, 12, 28)
TOTAL_DAYS = (END_DATE - START_DATE).days + 1
TARGET_CUSTOMERS = 12_000
TARGET_ORDERS = 60_000

SYNTHETIC_DIR = REPO_ROOT / "data" / "synthetic"

CITIES_BY_REGION: dict[str, list[tuple[str, str, str]]] = {
    "North": [
        ("New Delhi", "Delhi", "110"),
        ("Gurugram", "Haryana", "122"),
        ("Noida", "Uttar Pradesh", "201"),
        ("Jaipur", "Rajasthan", "302"),
        ("Lucknow", "Uttar Pradesh", "226"),
        ("Chandigarh", "Chandigarh", "160"),
    ],
    "West": [
        ("Mumbai", "Maharashtra", "400"),
        ("Pune", "Maharashtra", "411"),
        ("Ahmedabad", "Gujarat", "380"),
        ("Surat", "Gujarat", "395"),
        ("Indore", "Madhya Pradesh", "452"),
        ("Nagpur", "Maharashtra", "440"),
    ],
    "South": [
        ("Bengaluru", "Karnataka", "560"),
        ("Hyderabad", "Telangana", "500"),
        ("Chennai", "Tamil Nadu", "600"),
        ("Kochi", "Kerala", "682"),
        ("Coimbatore", "Tamil Nadu", "641"),
    ],
    "East": [
        ("Kolkata", "West Bengal", "700"),
        ("Bhubaneswar", "Odisha", "751"),
        ("Patna", "Bihar", "800"),
        ("Guwahati", "Assam", "781"),
    ],
}

BRANDS_SPEC = [
    ("BR-VSL", "Vastra Loom", "mid", "North", 0.0),
    ("BR-KYT", "Kaya Thread", "premium", "South", -0.5),
    ("BR-URS", "UrbanSutra", "mid", "North", -2.0),
    ("BR-DCD", "Deccan Drape", "premium", "South", 0.5),
    ("BR-NRW", "NoirWeave", "premium", "West", 1.0),
    ("BR-MTC", "Mitti & Co.", "value", "West", 0.0),
]

CATEGORIES_SPEC = [
    ("CAT-KRT", "Kurtas", "Women", 14, 0.72),
    ("CAT-DRS", "Dresses", "Women", 14, 0.85),
    ("CAT-TRS", "Trousers", "Men", 14, 0.78),
    ("CAT-SRT", "Shirts", "Men", 14, 0.65),
    ("CAT-SAR", "Sarees", "Women", 10, 0.30),
    ("CAT-ETP", "Ethnic Tops", "Women", 14, 0.70),
    ("CAT-JKT", "Jackets", "Unisex", 14, 0.68),
    ("CAT-TSH", "T-Shirts", "Unisex", 14, 0.48),
]

RETURN_REASONS_SPEC = [
    ("SIZE_SMALL", "Size too small / tight fit", "size_fit", True),
    ("SIZE_LARGE", "Size too large / loose fit", "size_fit", True),
    ("QUALITY_DEFECT", "Fabric or stitching quality issue", "quality", True),
    ("APPEARANCE_MISMATCH", "Color or appearance differs from photos", "expectation", True),
    ("WRONG_ITEM", "Wrong product or size delivered", "fulfillment", True),
    ("DAMAGED_ITEM", "Item arrived damaged or stained", "fulfillment", True),
    ("DELIVERY_DELAY", "Delivered too late / missed occasion", "logistics", True),
    ("PRICE_DROP", "Found better price elsewhere", "commercial", False),
    ("CHANGED_MIND", "No longer needed / changed mind", "commercial", False),
    ("REFUND_ISSUE", "Unpleasant return / COD refusal", "logistics", True),
]

WAREHOUSES_SPEC = [
    ("WH-DEL", "NCR North Hub", "Gurugram", "Haryana", "North", 3, 2200),
    ("WH-MUM", "Bhiwandi West Hub", "Mumbai", "Maharashtra", "West", 3, 2400),
    ("WH-BLR", "Bengaluru South Hub", "Bengaluru", "Karnataka", "South", 3, 2000),
    ("WH-KOL", "Howrah East Hub", "Kolkata", "West Bengal", "East", 4, 1400),
]

CARRIERS = ["Delhivery Air", "BlueShip Logistics", "SwiftRoute Express", "EcomDirect"]
COLORS = ["Obsidian Black", "Ivory", "Forest Green", "Terracotta", "Charcoal", "Sand"]
SIZES = ["XS", "S", "M", "L", "XL", "XXL"]
MATERIALS = [
    "100% Cotton",
    "Linen Blend",
    "Chanderi Silk",
    "Rayon Viscose",
    "Twill Stretch",
    "Organic Jersey",
]

SIZE_SPEC_CM = {
    "XS": (82, 87, 66, 71, 88, 93, 66),
    "S": (88, 93, 72, 77, 94, 99, 68),
    "M": (94, 99, 78, 83, 100, 105, 70),
    "L": (100, 106, 84, 90, 106, 112, 72),
    "XL": (107, 113, 91, 97, 113, 119, 74),
    "XXL": (114, 121, 98, 105, 120, 127, 76),
}

REVIEW_TEMPLATES: dict[str, list[tuple[str, str]]] = {
    "size_fit_small": [
        ("Runs very tight", "Ordered my usual size but chest and shoulders feel one size smaller."),
        ("Size chart inaccurate", "Too snug around waist even though I checked the brand chart."),
        ("Had to return — small fit", "Lovely style, but slim fit cut is way tighter than expected."),
    ],
    "size_fit_large": [
        ("Too loose", "Length and shoulders run noticeably oversized compared to standard chart."),
        ("Bigger than expected", "Quality is okay but fitting is baggy; returning for smaller size."),
    ],
    "fabric_quality": [
        ("Poor stitching quality", "Seam came loose after one gentle try-on and fabric feels thin."),
        ("Fabric shrank / rough", "Material felt much cheaper than photos and threads were unraveling."),
        ("Defect in batch", "Noticeable pilling and uneven hem stitching straight out of the bag."),
    ],
    "product_appearance": [
        ("Color looks very different", "Shade is much duller in person than the bright studio listing."),
        ("Not as pictured", "Print and finish differ noticeably from the catalog photographs."),
    ],
    "incorrect_item": [
        ("Wrong size sent", "Package tag said one size on the invoice but garment inside was different."),
        ("Received incorrect piece", "Sent a completely different color from what I ordered."),
    ],
    "damaged_item": [
        ("Arrived damaged", "Outer polybag was torn and there was a stain on the front panel."),
        ("Crushed packaging", "Garment arrived crumpled with a broken clasp."),
    ],
    "delivery_experience": [
        ("Delayed way past promise", "Needed it for an event, arrived 4 days late so returning it."),
        ("Slow courier hub", "Shipment stayed stuck in transit for days before delivery attempt."),
    ],
    "refund_experience": [
        ("Late delivery refusal", "Delayed dispatch and pickup reschedule made the experience frustrating."),
    ],
    "value_for_money": [
        ("Decent value", "Fair price during sale, meets expectations for casual wear."),
        ("Great everyday pick", "Good finish for the money and arrived neatly packed."),
    ],
    "positive_fit": [
        ("True to size & crisp finish", "Size chart was spot on and fabric feels breathable and premium."),
        ("Loved the fit!", "Very comfortable silhouette, fast delivery, zero issues."),
        ("Exceeded expectations", "Color matches photos closely and stitching looks durable."),
    ],
}


def clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def sigmoid(x: float) -> float:
    return 1.0 / (1.0 + math.exp(-x))


def build_products(rng: random.Random, brand_map: dict[str, int], cat_map: dict[str, int]):
    """Create 40 realistic fashion products covering all brands and categories."""
    specs = [
        # UrbanSutra — includes SC-01 slim-fit Kurtas & Trousers
        ("URS-KRT-SLM1", "UrbanSutra Tailored Cotton Kurta", "BR-URS", "CAT-KRT", "slim", 2199, 0.78, "B-2026-Q4"),
        ("URS-KRT-SLM2", "UrbanSutra Textured Festive Kurta", "BR-URS", "CAT-KRT", "slim", 2499, 0.75, "B-2026-Q4"),
        ("URS-TRS-SLM1", "UrbanSutra Tapered Chino Trousers", "BR-URS", "CAT-TRS", "slim", 2299, 0.76, "B-2026-Q4"),
        ("URS-TRS-SLM2", "UrbanSutra Stretch Pleat Trousers", "BR-URS", "CAT-TRS", "slim", 2599, 0.74, "B-2026-Q4"),
        ("URS-SRT-REG1", "UrbanSutra Crisp Poplin Shirt", "BR-URS", "CAT-SRT", "regular", 1899, 0.86, "B-2025-Q3"),
        ("URS-TSH-OVS1", "UrbanSutra Heavyweight Crew Tee", "BR-URS", "CAT-TSH", "oversized", 1199, 0.88, "B-2025-Q3"),
        ("URS-JKT-REG1", "UrbanSutra Utility Overshirt Jacket", "BR-URS", "CAT-JKT", "regular", 3499, 0.84, "B-2025-Q4"),
        # Kaya Thread — includes SC-03 defective Dresses batch B-2026-Q3
        ("KYT-DRS-DEF1", "Kaya Thread Pleated Midi Dress", "BR-KYT", "CAT-DRS", "regular", 3299, 0.82, "B-2026-Q3"),
        ("KYT-DRS-DEF2", "Kaya Thread Linen Wrap Dress", "BR-KYT", "CAT-DRS", "slim", 3599, 0.80, "B-2026-Q3"),
        ("KYT-DRS-DEF3", "Kaya Thread Tiered Day Dress", "BR-KYT", "CAT-DRS", "regular", 2999, 0.83, "B-2026-Q3"),
        ("KYT-KRT-REG1", "Kaya Thread Handloom Straight Kurta", "BR-KYT", "CAT-KRT", "regular", 2699, 0.88, "B-2025-Q3"),
        ("KYT-ETP-REG1", "Kaya Thread Embroidered Tunic Top", "BR-KYT", "CAT-ETP", "regular", 1799, 0.85, "B-2025-Q3"),
        ("KYT-SAR-REG1", "Kaya Thread Woven Mul Saree", "BR-KYT", "CAT-SAR", "regular", 4499, 0.87, "B-2025-Q4"),
        # Deccan Drape — includes SC-04 low description clarity Sarees & Ethnic Tops
        ("DCD-SAR-MIS1", "Deccan Drape Zari Festive Saree", "BR-DCD", "CAT-SAR", "regular", 5499, 0.41, "B-2026-Q3"),
        ("DCD-SAR-MIS2", "Deccan Drape Tissue Organza Saree", "BR-DCD", "CAT-SAR", "regular", 4899, 0.38, "B-2026-Q3"),
        ("DCD-ETP-MIS1", "Deccan Drape Mirrorwork Ethnic Top", "BR-DCD", "CAT-ETP", "regular", 2199, 0.44, "B-2026-Q3"),
        ("DCD-ETP-MIS2", "Deccan Drape Brocade Peplum Top", "BR-DCD", "CAT-ETP", "slim", 2399, 0.42, "B-2026-Q3"),
        ("DCD-KRT-REG1", "Deccan Drape Anarkali Festive Kurta", "BR-DCD", "CAT-KRT", "regular", 3699, 0.84, "B-2025-Q3"),
        ("DCD-DRS-REG1", "Deccan Drape Silk Blend Evening Dress", "BR-DCD", "CAT-DRS", "regular", 4199, 0.86, "B-2025-Q4"),
        # Vastra Loom — clean baseline control brand
        ("VSL-KRT-REG1", "Vastra Loom Everyday Cotton Kurta", "BR-VSL", "CAT-KRT", "regular", 1599, 0.90, "B-2025-Q3"),
        ("VSL-SRT-REG1", "Vastra Loom Oxford Button-Down", "BR-VSL", "CAT-SRT", "regular", 1799, 0.89, "B-2025-Q3"),
        ("VSL-TRS-REG1", "Vastra Loom Relaxed Cotton Trousers", "BR-VSL", "CAT-TRS", "regular", 1999, 0.87, "B-2025-Q3"),
        ("VSL-ETP-REG1", "Vastra Loom Block-Print Top", "BR-VSL", "CAT-ETP", "regular", 1399, 0.88, "B-2025-Q3"),
        ("VSL-TSH-REG1", "Vastra Loom Pima Essential Tee", "BR-VSL", "CAT-TSH", "regular", 899, 0.92, "B-2025-Q3"),
        ("VSL-JKT-OVS1", "Vastra Loom Quilted Nehru Jacket", "BR-VSL", "CAT-JKT", "regular", 2799, 0.86, "B-2025-Q4"),
        ("VSL-SAR-REG1", "Vastra Loom Everyday Linen Saree", "BR-VSL", "CAT-SAR", "regular", 3299, 0.89, "B-2025-Q3"),
        # NoirWeave — premium modern apparel
        ("NRW-JKT-SLM1", "NoirWeave Structured Bomber Jacket", "BR-NRW", "CAT-JKT", "slim", 4999, 0.88, "B-2025-Q4"),
        ("NRW-SRT-SLM1", "NoirWeave Satin Collar Shirt", "BR-NRW", "CAT-SRT", "slim", 2899, 0.85, "B-2025-Q3"),
        ("NRW-DRS-SLM1", "NoirWeave Knit Column Dress", "BR-NRW", "CAT-DRS", "slim", 3999, 0.84, "B-2025-Q4"),
        ("NRW-TRS-REG1", "NoirWeave Tailored Wool-Blend Trouser", "BR-NRW", "CAT-TRS", "regular", 3499, 0.87, "B-2025-Q3"),
        ("NRW-TSH-OVS1", "NoirWeave Boxy Supima Tee", "BR-NRW", "CAT-TSH", "oversized", 1499, 0.91, "B-2025-Q3"),
        ("NRW-ETP-REG1", "NoirWeave Minimalist Draped Top", "BR-NRW", "CAT-ETP", "regular", 2299, 0.86, "B-2025-Q3"),
        # Mitti & Co. — includes SC-05 COD & high-discount mix-shift scenario
        ("MTC-KRT-REG1", "Mitti & Co. Casual Slub Kurta", "BR-MTC", "CAT-KRT", "regular", 1199, 0.82, "B-2025-Q3"),
        ("MTC-TSH-REG1", "Mitti & Co. Combed Cotton Tee", "BR-MTC", "CAT-TSH", "regular", 699, 0.86, "B-2025-Q3"),
        ("MTC-SRT-REG1", "Mitti & Co. Checks Everyday Shirt", "BR-MTC", "CAT-SRT", "regular", 1299, 0.83, "B-2025-Q3"),
        ("MTC-TRS-REG1", "Mitti & Co. Drawstring Lounge Pant", "BR-MTC", "CAT-TRS", "oversized", 1099, 0.85, "B-2025-Q3"),
        ("MTC-ETP-REG1", "Mitti & Co. Peasant Cotton Top", "BR-MTC", "CAT-ETP", "regular", 999, 0.81, "B-2025-Q3"),
        ("MTC-DRS-REG1", "Mitti & Co. Breezy Boho Dress", "BR-MTC", "CAT-DRS", "regular", 1699, 0.80, "B-2025-Q3"),
        ("MTC-SAR-REG1", "Mitti & Co. Soft Cotton Daily Saree", "BR-MTC", "CAT-SAR", "regular", 1899, 0.84, "B-2025-Q3"),
        ("MTC-JKT-OVS1", "Mitti & Co. Corduroy Everyday Shacket", "BR-MTC", "CAT-JKT", "oversized", 2199, 0.82, "B-2025-Q4"),
    ]

    product_rows = []
    for style_code, name, b_code, c_code, fit_type, mrp, clarity, batch_code in specs:
        base_price = round(mrp * rng.uniform(0.84, 0.96), 2)
        unit_cogs = round(base_price * rng.uniform(0.36, 0.48), 2)
        avg_rating = round(clamp(rng.uniform(3.8, 4.6) - (0.5 if clarity < 0.5 else 0.0), 3.1, 4.8), 2)
        product_rows.append(
            {
                "style_code": style_code,
                "name": name,
                "brand_id": brand_map[b_code],
                "category_id": cat_map[c_code],
                "fit_type": fit_type,
                "material": rng.choice(MATERIALS),
                "mrp": mrp,
                "base_price": base_price,
                "unit_cogs": unit_cogs,
                "description_clarity_score": clarity,
                "avg_rating": avg_rating,
                "batch_code": batch_code,
                "data_source": "synthetic",
            }
        )
    return product_rows


def export_csv(filename: str, rows: list[dict], fieldnames: list[str]) -> None:
    SYNTHETIC_DIR.mkdir(parents=True, exist_ok=True)
    path = SYNTHETIC_DIR / filename
    with path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)


TABLES_IN_ORDER = [
    "audit_logs",
    "business_interventions",
    "business_alerts",
    "predictions",
    "reviews",
    "returns",
    "shipments",
    "order_items",
    "orders",
    "customer_measurements",
    "customers",
    "size_charts",
    "product_variants",
    "products",
    "return_reasons",
    "warehouses",
    "categories",
    "brands",
    "cost_assumptions",
    "users",
]


def _bulk_insert_rows(session, table_name: str, model, rows: list[dict], chunk_size: int = 5000) -> None:
    """Fast bulk loader: psycopg3 COPY FROM STDIN on PostgreSQL, chunked INSERT on SQLite."""
    if not rows:
        return
    if session.bind is not None and session.bind.dialect.name == "postgresql":
        cols = list(rows[0].keys())
        col_list = ", ".join(cols)
        driver_conn = session.connection().connection.driver_connection
        with driver_conn.cursor() as cur:
            with cur.copy(f"COPY {table_name} ({col_list}) FROM STDIN") as copy:
                for row in rows:
                    copy.write_row(tuple(row.get(c) for c in cols))
        return
    for i in range(0, len(rows), chunk_size):
        session.execute(insert(model), rows[i : i + chunk_size])


def _sync_pg_sequences(session, tables: list[str]) -> None:
    """Advance PostgreSQL SERIAL sequences past MAX(id) after explicit-ID bulk loads."""
    if session.bind is None or session.bind.dialect.name != "postgresql":
        return
    for tbl in tables:
        session.execute(
            text(
                f"SELECT setval(pg_get_serial_sequence('{tbl}', 'id'), "
                f"COALESCE((SELECT MAX(id) FROM {tbl}), 1), true)"
            )
        )


def reset_tables(session) -> None:
    if session.bind is not None and session.bind.dialect.name == "postgresql":
        # RESTART IDENTITY guarantees SERIAL sequences start at 1 (PostgreSQL
        # sequences do not roll back after a failed/aborted earlier transaction).
        joined = ", ".join(TABLES_IN_ORDER)
        session.execute(text(f"TRUNCATE TABLE {joined} RESTART IDENTITY CASCADE"))
    else:
        for tbl in TABLES_IN_ORDER:
            session.execute(text(f"DELETE FROM {tbl}"))
    session.commit()


def generate_and_seed(reset: bool = False, export_csvs: bool = True) -> None:
    t0 = time.perf_counter()
    rng = random.Random(SEED)

    with SessionLocal() as session:
        existing_orders = session.execute(select(func.count(Order.id))).scalar_one()
        if existing_orders > 0 and not reset:
            print(f"Database already has {existing_orders:,} orders. Use --reset to re-seed.")
            return
        if reset:
            print("Clearing existing rows (--reset)...")
            reset_tables(session)
        elif session.bind is not None and session.bind.dialect.name == "postgresql":
            # Ensure SERIAL sequences start at 1 even if an earlier seed rolled back.
            print("Resetting empty PostgreSQL tables and sequences before fresh seed...")
            reset_tables(session)

        # 1. Users (6 RBAC roles, passwordless until Phase 13 auth)
        users_rows = [
            {"email": "analyst@fitguard.demo", "full_name": "Aarav Mehta", "role": "business_analyst", "is_active": True},
            {"email": "cx@fitguard.demo", "full_name": "Priya Nair", "role": "cx_manager", "is_active": True},
            {"email": "product@fitguard.demo", "full_name": "Rohan Kapoor", "role": "product_manager", "is_active": True},
            {"email": "supply@fitguard.demo", "full_name": "Vikram Rao", "role": "supply_chain_manager", "is_active": True},
            {"email": "brand@fitguard.demo", "full_name": "Meera Kulkarni", "role": "brand_manager", "is_active": True},
            {"email": "admin@fitguard.demo", "full_name": "FitGuard Admin", "role": "admin", "is_active": True},
        ]
        session.execute(insert(User), users_rows)

        # 2. Cost assumptions
        session.execute(
            insert(CostAssumption),
            [
                {
                    "version": "v1.0-in-2026",
                    "name": "India Fashion Retail Baseline (INR)",
                    "forward_shipping_inr": 72.00,
                    "reverse_shipping_inr": 88.00,
                    "packaging_inr": 24.00,
                    "processing_inr": 34.00,
                    "restocking_inr": 22.00,
                    "resaleable_recovery_pct": 0.90,
                    "refurbish_recovery_pct": 0.58,
                    "damaged_recovery_pct": 0.20,
                    "unsellable_recovery_pct": 0.00,
                    "is_active": True,
                }
            ],
        )

        # 3. Master tables
        session.execute(
            insert(Brand),
            [
                {
                    "code": c,
                    "name": n,
                    "tier": t,
                    "origin_region": r,
                    "nominal_size_offset_cm": o,
                    "data_source": "synthetic",
                }
                for c, n, t, r, o in BRANDS_SPEC
            ],
        )
        session.execute(
            insert(Category),
            [
                {
                    "code": c,
                    "name": n,
                    "department": d,
                    "return_window_days": w,
                    "typical_fit_sensitivity": s,
                }
                for c, n, d, w, s in CATEGORIES_SPEC
            ],
        )
        session.execute(
            insert(Warehouse),
            [
                {
                    "code": c,
                    "name": n,
                    "city": city,
                    "state": st,
                    "region": reg,
                    "target_sla_days": sla,
                    "daily_capacity": cap,
                }
                for c, n, city, st, reg, sla, cap in WAREHOUSES_SPEC
            ],
        )
        session.execute(
            insert(ReturnReason),
            [
                {"code": c, "name": n, "reason_group": g, "is_avoidable": a}
                for c, n, g, a in RETURN_REASONS_SPEC
            ],
        )
        session.flush()

        brand_map = dict(session.execute(select(Brand.code, Brand.id)).all())
        cat_map = dict(session.execute(select(Category.code, Category.id)).all())
        wh_rows = session.execute(select(Warehouse.id, Warehouse.code, Warehouse.region)).all()
        wh_by_region = {r: (wid, wcode) for wid, wcode, r in wh_rows}
        reason_map = dict(session.execute(select(ReturnReason.code, ReturnReason.id)).all())

        # 4. Products, Variants & Size Charts
        product_rows = build_products(rng, brand_map, cat_map)
        session.execute(insert(Product), product_rows)
        session.flush()

        products_db = session.execute(
            select(
                Product.id,
                Product.style_code,
                Product.brand_id,
                Product.category_id,
                Product.fit_type,
                Product.mrp,
                Product.base_price,
                Product.unit_cogs,
                Product.description_clarity_score,
                Product.avg_rating,
                Product.batch_code,
            )
        ).all()

        brand_id_to_code = {v: k for k, v in brand_map.items()}
        cat_id_to_code = {v: k for k, v in cat_map.items()}
        cat_fit_sens = {cat_map[c]: s for c, _n, _d, _w, s in CATEGORIES_SPEC}

        size_chart_rows = []
        variant_rows = []
        for p in products_db:
            b_offset = next(o for c, _n, _t, _r, o in BRANDS_SPEC if brand_map[c] == p.brand_id)
            color_choices = rng.sample(COLORS, k=2)
            for size in SIZES:
                cmin, cmax, wmin, wmax, hmin, hmax, length = SIZE_SPEC_CM[size]
                # Shift nominal size charts subtly by brand offset
                size_chart_rows.append(
                    {
                        "product_id": p.id,
                        "size": size,
                        "chest_min_cm": cmin + b_offset,
                        "chest_max_cm": cmax + b_offset,
                        "waist_min_cm": wmin + b_offset,
                        "waist_max_cm": wmax + b_offset,
                        "hip_min_cm": hmin + b_offset,
                        "hip_max_cm": hmax + b_offset,
                        "length_cm": length,
                    }
                )
                for color in color_choices:
                    col_code = color.split()[0][:3].upper()
                    variant_rows.append(
                        {
                            "sku": f"{p.style_code}-{size}-{col_code}",
                            "product_id": p.id,
                            "size": size,
                            "color": color,
                            "stock_qty": rng.randint(25, 280),
                        }
                    )
        session.execute(insert(SizeChart), size_chart_rows)
        session.execute(insert(ProductVariant), variant_rows)
        session.flush()

        # Index variants by product_id -> size -> list[variant_id]
        variants_by_product: dict[int, dict[str, list[int]]] = {}
        for vid, pid, sz in session.execute(
            select(ProductVariant.id, ProductVariant.product_id, ProductVariant.size)
        ).all():
            variants_by_product.setdefault(pid, {}).setdefault(sz, []).append(vid)

        # 5. Customers & optional consented measurements (~45% coverage)
        regions = ["North", "West", "South", "East"]
        region_weights = [0.30, 0.31, 0.26, 0.13]
        segments = ["new", "regular", "loyal", "value_hunter"]
        segment_weights = [0.28, 0.37, 0.17, 0.18]
        size_weights = [0.06, 0.17, 0.29, 0.26, 0.15, 0.07]

        customer_rows = []
        cust_meta = []  # local tuple for fast order generation
        for i in range(1, TARGET_CUSTOMERS + 1):
            region = rng.choices(regions, weights=region_weights, k=1)[0]
            city, state, pin_prefix = rng.choice(CITIES_BY_REGION[region])
            pin_code = f"{pin_prefix}{rng.randint(0, 999):03d}"
            seg = rng.choices(segments, weights=segment_weights, k=1)[0]
            signup_offset = rng.randint(0, TOTAL_DAYS - 1)
            signup_date = START_DATE + timedelta(days=signup_offset)
            usual_size = rng.choices(SIZES, weights=size_weights, k=1)[0]
            # Customer-level return propensity (latent behavioral heterogeneity)
            base_prop = {"new": 0.12, "regular": -0.05, "loyal": -0.25, "value_hunter": 0.38}[seg]
            propensity = rng.gauss(base_prop, 0.32)

            customer_rows.append(
                {
                    "customer_code": f"CUST-{i:06d}",
                    "segment": seg,
                    "city": city,
                    "state": state,
                    "region": region,
                    "pin_code": pin_code,
                    "signup_date": signup_date,
                    "is_demo": True,
                    "data_source": "synthetic",
                }
            )
            cust_meta.append((i, region, seg, signup_date, usual_size, propensity))

        _bulk_insert_rows(session, "customers", Customer, customer_rows)
        session.flush()

        meas_rows = []
        for cid, _reg, _seg, sdate, usual_size, _prop in cust_meta:
            if rng.random() < 0.45:
                cmin, cmax, wmin, wmax, hmin, hmax, _len = SIZE_SPEC_CM[usual_size]
                meas_rows.append(
                    {
                        "customer_id": cid,
                        "height_cm": round(rng.uniform(154, 186), 1),
                        "weight_kg": round(rng.uniform(48, 96), 1),
                        "chest_cm": round(rng.uniform(cmin - 1.5, cmax + 1.5), 1),
                        "waist_cm": round(rng.uniform(wmin - 1.5, wmax + 1.5), 1),
                        "hip_cm": round(rng.uniform(hmin - 1.5, hmax + 1.5), 1),
                        "preferred_fit": rng.choices(
                            ["slim", "regular", "oversized"], weights=[0.24, 0.58, 0.18], k=1
                        )[0],
                        "usual_size": usual_size,
                        "consent_granted": True,
                        "updated_at": sdate,
                    }
                )
        _bulk_insert_rows(session, "customer_measurements", CustomerMeasurement, meas_rows)
        session.flush()

        # Pre-calculate seasonal daily order weights (Jun EOSS + Oct–Nov Festive peaks)
        day_dates = [START_DATE + timedelta(days=d) for d in range(TOTAL_DAYS)]
        day_weights = []
        for d in day_dates:
            w = 1.0
            if d.month in (10, 11):
                w *= 1.48  # Festive sale surge
            elif d.month == 6:
                w *= 1.25  # EOSS
            elif d.weekday() >= 5:
                w *= 1.15
            day_weights.append(w)

        # Product lookup splits for SC-05 Mitti & Co.
        products_miti = [p for p in products_db if brand_id_to_code[p.brand_id] == "BR-MTC"]
        products_other = [p for p in products_db if brand_id_to_code[p.brand_id] != "BR-MTC"]

        orders_batch = []
        items_batch = []
        shipments_batch = []
        returns_batch = []
        reviews_batch = []

        order_id_seq = 0
        item_id_seq = 0

        sc01_start = date(2026, 11, 1)
        sc02_start = date(2026, 10, 15)
        sc03_start, sc03_end = date(2026, 9, 15), date(2026, 11, 30)
        sc04_start = date(2026, 10, 1)
        sc05_start = date(2026, 10, 1)

        chosen_days = rng.choices(day_dates, weights=day_weights, k=TARGET_ORDERS)
        chosen_days.sort()

        for order_date in chosen_days:
            order_id_seq += 1
            cid, region, seg, signup_date, usual_size, cust_prop = rng.choice(cust_meta)
            # Keep signup_date <= order_date logically by clamping
            if order_date < signup_date:
                order_date = signup_date

            is_festival = (order_date.month in (10, 11)) or (
                order_date.month == 6 and order_date.day >= 10
            )
            num_items = rng.choices([1, 2, 3], weights=[0.74, 0.21, 0.05], k=1)[0]

            # Choose primary product (Mitti & Co. share ramps slightly in Q4 2026 for SC-05 promo)
            miti_share = 0.22 if order_date >= sc05_start else 0.14
            if rng.random() < miti_share:
                first_prod = rng.choice(products_miti)
            else:
                first_prod = rng.choice(products_other)
            chosen_prods = [first_prod]
            for _ in range(num_items - 1):
                chosen_prods.append(rng.choice(products_db))

            first_brand_code = brand_id_to_code[first_prod.brand_id]
            is_sc05_promo = first_brand_code == "BR-MTC" and order_date >= sc05_start

            # Payment mix (SC-05 intentionally shifts mix toward COD without altering within-COD rate!)
            if is_sc05_promo:
                payment = rng.choices(
                    ["COD", "UPI", "CARD", "WALLET"], weights=[0.66, 0.20, 0.10, 0.04], k=1
                )[0]
            else:
                payment = rng.choices(
                    ["COD", "UPI", "CARD", "WALLET"], weights=[0.28, 0.42, 0.22, 0.08], k=1
                )[0]

            promised_days = rng.choices([3, 4, 5, 6], weights=[0.30, 0.36, 0.24, 0.10], k=1)[0]
            wh_id, wh_code = wh_by_region[region]
            carrier = rng.choices(CARRIERS, weights=[0.32, 0.24, 0.26, 0.18], k=1)[0]

            # Cancellation rate (~4.2%)
            is_cancelled = rng.random() < (0.060 if payment == "COD" else 0.032)

            # Build line items
            gross_total = 0.0
            discount_total = 0.0
            order_item_records = []

            for prod in chosen_prods:
                item_id_seq += 1
                b_code = brand_id_to_code[prod.brand_id]
                c_code = cat_id_to_code[prod.category_id]
                qty = 1 if rng.random() < 0.94 else 2
                size = usual_size if rng.random() < 0.72 else rng.choice(SIZES)
                variant_id = rng.choice(variants_by_product[prod.id][size])

                # Discount logic (higher during festival or SC-05 Mitti promo)
                if is_sc05_promo:
                    disc_pct = round(rng.uniform(38.0, 56.0), 2)
                elif is_festival:
                    disc_pct = round(rng.uniform(18.0, 48.0), 2)
                else:
                    disc_pct = round(rng.uniform(0.0, 30.0), 2)

                unit_mrp = float(prod.mrp)
                unit_disc = round(unit_mrp * (disc_pct / 100.0), 2)
                unit_price = round(unit_mrp - unit_disc, 2)
                unit_cogs = float(prod.unit_cogs)
                fwd_ship = round(rng.uniform(55, 92) + (12 if payment == "COD" else 0), 2)
                pkg_cost = round(rng.uniform(18, 34), 2)
                cost_basis = "actual_recorded" if rng.random() < 0.65 else "estimated_assumption"

                gross_total += unit_mrp * qty
                discount_total += unit_disc * qty

                order_item_records.append(
                    (
                        item_id_seq,
                        prod,
                        b_code,
                        c_code,
                        variant_id,
                        size,
                        qty,
                        unit_mrp,
                        unit_price,
                        unit_disc,
                        disc_pct,
                        unit_cogs,
                        fwd_ship,
                        pkg_cost,
                        cost_basis,
                    )
                )

            net_total = round(gross_total - discount_total, 2)

            # Shipment & delay logic (SC-02 WH-MUM + SwiftRoute Express Oct–Dec 2026)
            dispatch_lag = rng.choices([0, 1, 2], weights=[0.42, 0.44, 0.14], k=1)[0]
            dispatched_date = order_date + timedelta(days=dispatch_lag)
            promised_date = order_date + timedelta(days=promised_days)

            is_sc02 = (
                wh_code == "WH-MUM"
                and carrier == "SwiftRoute Express"
                and order_date >= sc02_start
            )
            if is_cancelled:
                delay_days = 0
                delivered_date = None
                delivery_status = "cancelled"
                order_status = "cancelled"
            else:
                if is_sc02:
                    delay_days = rng.randint(2, 5)
                else:
                    delay_days = rng.choices(
                        [-1, 0, 1, 2, 3], weights=[0.18, 0.56, 0.16, 0.07, 0.03], k=1
                    )[0]
                actual_days = max(1, promised_days + delay_days)
                delivered_date = order_date + timedelta(days=actual_days)
                if delay_days < 0:
                    delay_days = 0
                delivery_status = "delayed" if delay_days > 0 else "delivered"
                order_status = "delivered"

            orders_batch.append(
                {
                    "id": order_id_seq,
                    "order_number": f"ORD-{order_id_seq:07d}",
                    "customer_id": cid,
                    "order_date": order_date,
                    "payment_method": payment,
                    "order_status": order_status,
                    "gross_amount": round(gross_total, 2),
                    "discount_amount": round(discount_total, 2),
                    "net_amount": net_total,
                    "promised_delivery_days": promised_days,
                    "sales_channel": rng.choices(
                        ["mobile_app", "web", "mweb"], weights=[0.66, 0.22, 0.12], k=1
                    )[0],
                    "is_festival_sale": is_festival,
                    "data_source": "synthetic",
                }
            )
            shipments_batch.append(
                {
                    "order_id": order_id_seq,
                    "warehouse_id": wh_id,
                    "carrier_name": carrier,
                    "dispatched_date": dispatched_date,
                    "promised_date": promised_date,
                    "delivered_date": delivered_date,
                    "delay_days": delay_days,
                    "delivery_status": delivery_status,
                }
            )

            # Evaluate item-level returns & reviews
            for rec in order_item_records:
                (
                    iid,
                    prod,
                    b_code,
                    c_code,
                    variant_id,
                    size,
                    qty,
                    unit_mrp,
                    unit_price,
                    unit_disc,
                    disc_pct,
                    unit_cogs,
                    fwd_ship,
                    pkg_cost,
                    cost_basis,
                ) = rec

                items_batch.append(
                    {
                        "id": iid,
                        "order_id": order_id_seq,
                        "variant_id": variant_id,
                        "quantity": qty,
                        "selected_size": size,
                        "unit_mrp": unit_mrp,
                        "unit_price": unit_price,
                        "unit_discount": unit_disc,
                        "discount_pct": disc_pct,
                        "unit_cogs": unit_cogs,
                        "forward_shipping_cost": fwd_ship,
                        "packaging_cost": pkg_cost,
                        "cost_basis": cost_basis,
                    }
                )

                if is_cancelled or delivered_date is None:
                    continue

                # Pre-purchase return logit (realistic domain effects — learnable, non-trivial AUC)
                logit = -2.05 + cust_prop
                logit += {"COD": 0.72, "UPI": -0.10, "CARD": -0.16, "WALLET": 0.05}[payment]
                logit += 0.42 * cat_fit_sens[prod.category_id]
                logit += 0.28 if prod.fit_type == "slim" else (-0.12 if prod.fit_type == "oversized" else 0.0)
                logit += 0.012 * disc_pct
                logit += 0.16 if unit_price >= 2800 else 0.0
                logit += 0.22 * (1.0 - float(prod.description_clarity_score))
                logit += 0.12 if is_festival else 0.0

                # Planted anomalies
                is_sc01 = (
                    b_code == "BR-URS"
                    and c_code in ("CAT-KRT", "CAT-TRS")
                    and prod.fit_type == "slim"
                    and size in ("M", "L")
                    and order_date >= sc01_start
                )
                is_sc03 = (
                    b_code == "BR-KYT"
                    and c_code == "CAT-DRS"
                    and prod.batch_code == "B-2026-Q3"
                    and sc03_start <= order_date <= sc03_end
                )
                is_sc04 = (
                    b_code == "BR-DCD"
                    and c_code in ("CAT-SAR", "CAT-ETP")
                    and order_date >= sc04_start
                )

                base_prob = sigmoid(logit)
                extra_prob = 0.0
                dominant_reason: str | None = None

                if is_sc01:
                    extra_prob += 0.22
                    dominant_reason = "SIZE_SMALL"
                if is_sc02:
                    extra_prob += 0.17
                    dominant_reason = dominant_reason or "DELIVERY_DELAY"
                elif delay_days >= 2:
                    extra_prob += 0.08
                if is_sc03:
                    extra_prob += 0.20
                    dominant_reason = dominant_reason or "QUALITY_DEFECT"
                if is_sc04:
                    extra_prob += 0.15
                    dominant_reason = dominant_reason or "APPEARANCE_MISMATCH"

                return_prob = clamp(base_prob + extra_prob, 0.02, 0.72)
                is_returned = rng.random() < return_prob

                if is_returned:
                    if dominant_reason and rng.random() < 0.72:
                        r_code = dominant_reason
                    else:
                        r_code = rng.choices(
                            [
                                "SIZE_SMALL",
                                "SIZE_LARGE",
                                "QUALITY_DEFECT",
                                "APPEARANCE_MISMATCH",
                                "WRONG_ITEM",
                                "DAMAGED_ITEM",
                                "DELIVERY_DELAY",
                                "PRICE_DROP",
                                "CHANGED_MIND",
                                "REFUND_ISSUE",
                            ],
                            weights=[24, 15, 11, 10, 5, 5, 8, 7, 10, 5],
                            k=1,
                        )[0]

                    days_after = rng.randint(1, 12)
                    return_date = delivered_date + timedelta(days=days_after)

                    if r_code == "QUALITY_DEFECT" or r_code == "DAMAGED_ITEM":
                        qc_grade = rng.choices(
                            ["resaleable", "refurbish", "damaged", "unsellable"],
                            weights=[0.12, 0.36, 0.38, 0.14],
                            k=1,
                        )[0]
                    else:
                        qc_grade = rng.choices(
                            ["resaleable", "refurbish", "damaged", "unsellable"],
                            weights=[0.74, 0.18, 0.06, 0.02],
                            k=1,
                        )[0]

                    rec_pct = {
                        "resaleable": rng.uniform(0.86, 0.94),
                        "refurbish": rng.uniform(0.50, 0.65),
                        "damaged": rng.uniform(0.15, 0.25),
                        "unsellable": 0.0,
                    }[qc_grade]

                    line_paid = round(unit_price * qty, 2)
                    line_cogs = round(unit_cogs * qty, 2)
                    recovery_val = round(line_cogs * rec_pct, 2)
                    rev_ship = round(rng.uniform(70, 118), 2)
                    proc_cost = round(rng.uniform(25, 45), 2)
                    restock_cost = round(rng.uniform(15, 30), 2)
                    fit_fb = (
                        "too_small"
                        if r_code == "SIZE_SMALL"
                        else ("too_large" if r_code == "SIZE_LARGE" else None)
                    )
                    res_days = rng.randint(2, 9)

                    returns_batch.append(
                        {
                            "order_item_id": iid,
                            "reason_id": reason_map[r_code],
                            "return_date": return_date,
                            "days_after_delivery": days_after,
                            "qc_grade": qc_grade,
                            "fit_feedback": fit_fb,
                            "refund_amount": line_paid,
                            "reverse_shipping_cost": rev_ship,
                            "processing_cost": proc_cost,
                            "restocking_cost": restock_cost,
                            "recovery_value": recovery_val,
                            "resolution_days": res_days,
                            "cost_basis": cost_basis,
                            "status": "refunded",
                            "return_comment": None,
                        }
                    )

                    # Higher review probability on returned items (~62%)
                    if rng.random() < 0.62:
                        aspect_map = {
                            "SIZE_SMALL": ("size_fit_small", 2, "negative"),
                            "SIZE_LARGE": ("size_fit_large", 3, "negative"),
                            "QUALITY_DEFECT": ("fabric_quality", 1, "negative"),
                            "APPEARANCE_MISMATCH": ("product_appearance", 2, "negative"),
                            "WRONG_ITEM": ("incorrect_item", 1, "negative"),
                            "DAMAGED_ITEM": ("damaged_item", 1, "negative"),
                            "DELIVERY_DELAY": ("delivery_experience", 2, "negative"),
                            "REFUND_ISSUE": ("refund_experience", 2, "negative"),
                        }
                        aspect, base_rat, sent = aspect_map.get(
                            r_code, ("value_for_money", 3, "neutral")
                        )
                        title, body = rng.choice(REVIEW_TEMPLATES[aspect])
                        rating = int(clamp(base_rat + rng.choice([0, 0, 1]), 1, 5))
                        reviews_batch.append(
                            {
                                "order_item_id": iid,
                                "product_id": prod.id,
                                "customer_id": cid,
                                "rating": rating,
                                "title": title,
                                "review_text": body,
                                "sentiment_label": sent,
                                "complaint_aspect": aspect,
                                "review_date": return_date,
                                "data_source": "synthetic",
                            }
                        )
                elif rng.random() < 0.28:
                    # Kept item review (mostly positive/neutral)
                    aspect = "positive_fit" if rng.random() < 0.72 else "value_for_money"
                    title, body = rng.choice(REVIEW_TEMPLATES[aspect])
                    rating = rng.choices([3, 4, 5], weights=[0.10, 0.34, 0.56], k=1)[0]
                    reviews_batch.append(
                        {
                            "order_item_id": iid,
                            "product_id": prod.id,
                            "customer_id": cid,
                            "rating": rating,
                            "title": title,
                            "review_text": body,
                            "sentiment_label": "positive" if rating >= 4 else "neutral",
                            "complaint_aspect": aspect,
                            "review_date": delivered_date + timedelta(days=rng.randint(1, 10)),
                            "data_source": "synthetic",
                        }
                    )

        # Bulk insert (PostgreSQL COPY FROM STDIN = ~100x faster over cloud TLS)
        for label, model, rows in [
            ("orders", Order, orders_batch),
            ("order_items", OrderItem, items_batch),
            ("shipments", Shipment, shipments_batch),
            ("returns", ReturnRecord, returns_batch),
            ("reviews", Review, reviews_batch),
        ]:
            t_step = time.perf_counter()
            print(f"Inserting {len(rows):,} rows into {label}...", flush=True)
            _bulk_insert_rows(session, label, model, rows)
            session.flush()
            print(f"  -> {label} done in {time.perf_counter() - t_step:.1f}s", flush=True)

        _sync_pg_sequences(session, ["customers", "orders", "order_items"])
        session.commit()

        if export_csvs:
            print("Exporting synthetic CSV snapshots to data/synthetic/ for BI case study...")
            export_csv(
                "orders.csv",
                orders_batch,
                [
                    "id",
                    "order_number",
                    "customer_id",
                    "order_date",
                    "payment_method",
                    "order_status",
                    "gross_amount",
                    "discount_amount",
                    "net_amount",
                    "promised_delivery_days",
                    "sales_channel",
                    "is_festival_sale",
                    "data_source",
                ],
            )
            export_csv(
                "order_items.csv",
                items_batch,
                [
                    "id",
                    "order_id",
                    "variant_id",
                    "quantity",
                    "selected_size",
                    "unit_mrp",
                    "unit_price",
                    "unit_discount",
                    "discount_pct",
                    "unit_cogs",
                    "forward_shipping_cost",
                    "packaging_cost",
                    "cost_basis",
                ],
            )
            export_csv(
                "returns.csv",
                returns_batch,
                [
                    "order_item_id",
                    "reason_id",
                    "return_date",
                    "days_after_delivery",
                    "qc_grade",
                    "fit_feedback",
                    "refund_amount",
                    "reverse_shipping_cost",
                    "processing_cost",
                    "restocking_cost",
                    "recovery_value",
                    "resolution_days",
                    "cost_basis",
                    "status",
                    "return_comment",
                ],
            )
            export_csv(
                "reviews.csv",
                reviews_batch,
                [
                    "order_item_id",
                    "product_id",
                    "customer_id",
                    "rating",
                    "title",
                    "review_text",
                    "sentiment_label",
                    "complaint_aspect",
                    "review_date",
                    "data_source",
                ],
            )

        elapsed = time.perf_counter() - t0
        ret_rate = (len(returns_batch) / max(1, len(items_batch))) * 100
        print(
            f"Done in {elapsed:.1f}s | Orders: {len(orders_batch):,} | "
            f"Items: {len(items_batch):,} | Returns: {len(returns_batch):,} ({ret_rate:.2f}%) | "
            f"Reviews: {len(reviews_batch):,} | DB: {engine.url}"
        )


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate & seed FitGuard AI synthetic dataset.")
    parser.add_argument("--reset", action="store_true", help="Clear existing rows before seeding.")
    parser.add_argument("--no-csv", action="store_true", help="Skip CSV exports.")
    args = parser.parse_args()
    generate_and_seed(reset=args.reset, export_csvs=not args.no_csv)


if __name__ == "__main__":
    main()
