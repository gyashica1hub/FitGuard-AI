"""Validated CSV importer letting any fashion retailer onboard custom brands & orders.

Strictly separates uploaded rows via `data_source = 'user_upload'`.
"""

from __future__ import annotations

import csv
import io
import re
from datetime import date, timedelta
from typing import Any

from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.models import (
    Brand,
    Category,
    Customer,
    Order,
    OrderItem,
    Product,
    ProductVariant,
    ReturnReason,
    ReturnRecord,
    Review,
    Shipment,
    SizeChart,
    Warehouse,
)

MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_ROWS = 10_000

REQUIRED_COLUMNS: tuple[str, ...] = (
    "order_number",
    "order_date",
    "brand_name",
    "category_name",
    "product_name",
    "sku",
    "size",
    "unit_price",
    "payment_method",
)

SAMPLE_CSV_CONTENT = (
    "order_number,order_date,brand_name,category_name,product_name,sku,size,unit_price,"
    "discount_pct,unit_cogs,payment_method,fit_type,region,city,warehouse_code,carrier_name,"
    "delay_days,is_returned,return_reason,qc_grade,rating,review_text\n"
    "CUSTOM-1001,2026-12-20,Atelier Nova,Kurtas,Nova Linen Kurta,NOV-KRT-M-BLK,M,1899,15,780,"
    "COD,slim,North,New Delhi,WH-DEL,Delhivery Air,0,1,Size too small / tight fit,resaleable,2,"
    "Slim fit ran tight around chest and shoulders.\n"
    "CUSTOM-1002,2026-12-21,Atelier Nova,Kurtas,Nova Linen Kurta,NOV-KRT-L-BLK,L,1899,10,780,"
    "UPI,slim,South,Bengaluru,WH-BLR,BlueShip Logistics,0,0,,,5,"
    "Great breathable linen fabric and accurate sizing.\n"
    "CUSTOM-1003,2026-12-22,Solace Denim,Trousers,Solace Wide Leg Jean,"
    "SOL-TRS-M-IND,M,2499,20,1020,"
    "CARD,regular,West,Mumbai,WH-MUM,SwiftRoute Express,3,1,Delivered too late / missed occasion,"
    "resaleable,2,Arrived 3 days late past promised date.\n"
    "CUSTOM-1004,2026-12-23,Solace Denim,Shirts,Solace Oxford Shirt,SOL-SRT-L-WHT,L,1699,5,690,"
    "UPI,regular,East,Kolkata,WH-KOL,EcomDirect,0,0,,,4,"
    "Crisp collar and clean stitching for the price.\n"
    "CUSTOM-1005,2026-12-24,Atelier Nova,Dresses,Nova Tiered Midi,NOV-DRS-S-ROS,S,2799,25,1120,"
    "COD,regular,West,Pune,WH-MUM,Delhivery Air,1,1,Color or appearance differs from photos,"
    "refurbish,3,Color looked slightly muted compared to photos.\n"
)

DEFAULT_SIZE_CM = {
    "XS": (82, 87, 66, 71, 88, 93, 66),
    "S": (88, 93, 72, 77, 94, 99, 68),
    "M": (94, 99, 78, 83, 100, 105, 70),
    "L": (100, 106, 84, 90, 106, 112, 72),
    "XL": (107, 113, 91, 97, 113, 119, 74),
    "XXL": (114, 121, 98, 105, 120, 127, 76),
}


def _slug_code(prefix: str, value: str, max_len: int = 28) -> str:
    clean = re.sub(r"[^A-Z0-9]+", "-", value.upper()).strip("-")
    if not clean:
        clean = "ITEM"
    return f"{prefix}-{clean}"[:max_len]


def _parse_bool(val: str | None) -> bool:
    return (val or "").strip().lower() in {"1", "true", "yes", "y", "returned"}


def _get_or_create_brand(db: Session, name: str) -> Brand:
    existing = db.execute(
        select(Brand).where(func.lower(Brand.name) == name.lower())
    ).scalar_one_or_none()
    if existing:
        return existing
    base = _slug_code("BR", name, 24)
    code = base
    n = 1
    while db.execute(select(Brand).where(Brand.code == code)).scalar_one_or_none():
        n += 1
        code = f"{base[:20]}-{n}"
    brand = Brand(
        code=code,
        name=name,
        tier="mid",
        origin_region="Custom",
        nominal_size_offset_cm=0.0,
        data_source="user_upload",
    )
    db.add(brand)
    db.flush()
    return brand


def _get_or_create_category(db: Session, name: str) -> Category:
    existing = db.execute(
        select(Category).where(func.lower(Category.name) == name.lower())
    ).scalar_one_or_none()
    if existing:
        return existing
    base = _slug_code("CAT", name, 24)
    code = base
    n = 1
    while db.execute(select(Category).where(Category.code == code)).scalar_one_or_none():
        n += 1
        code = f"{base[:20]}-{n}"
    cat = Category(
        code=code,
        name=name,
        department="Unisex",
        return_window_days=14,
        typical_fit_sensitivity=0.6,
    )
    db.add(cat)
    db.flush()
    return cat


def _get_or_create_product(
    db: Session,
    *,
    name: str,
    brand: Brand,
    category: Category,
    fit_type: str,
    unit_price: float,
    unit_cogs: float,
) -> Product:
    style_code = _slug_code("UP", f"{brand.code}-{name}", 36)
    existing = db.execute(
        select(Product).where(Product.style_code == style_code)
    ).scalar_one_or_none()
    if existing:
        return existing
    product = Product(
        style_code=style_code,
        name=name,
        brand_id=brand.id,
        category_id=category.id,
        fit_type=fit_type if fit_type in {"slim", "regular", "oversized"} else "regular",
        material="Custom Upload",
        mrp=round(unit_price * 1.15, 2),
        base_price=round(unit_price, 2),
        unit_cogs=round(unit_cogs, 2),
        description_clarity_score=0.78,
        avg_rating=4.0,
        batch_code="UPLOAD",
        data_source="user_upload",
    )
    db.add(product)
    db.flush()
    for sz, (cmin, cmax, wmin, wmax, hmin, hmax, ln) in DEFAULT_SIZE_CM.items():
        db.add(
            SizeChart(
                product_id=product.id,
                size=sz,
                chest_min_cm=cmin,
                chest_max_cm=cmax,
                waist_min_cm=wmin,
                waist_max_cm=wmax,
                hip_min_cm=hmin,
                hip_max_cm=hmax,
                length_cm=ln,
            )
        )
    db.flush()
    return product


def _get_or_create_variant(db: Session, product: Product, sku: str, size: str) -> ProductVariant:
    existing = db.execute(
        select(ProductVariant).where(ProductVariant.sku == sku)
    ).scalar_one_or_none()
    if existing:
        return existing
    existing_combo = db.execute(
        select(ProductVariant).where(
            ProductVariant.product_id == product.id,
            ProductVariant.size == size,
            ProductVariant.color == "Standard",
        )
    ).scalar_one_or_none()
    if existing_combo:
        return existing_combo
    variant = ProductVariant(
        sku=sku, product_id=product.id, size=size, color="Standard", stock_qty=100
    )
    db.add(variant)
    db.flush()
    return variant


def _get_or_create_warehouse(db: Session, code: str, region: str) -> Warehouse:
    wh_code = (code or "WH-DEL").strip().upper()
    existing = db.execute(select(Warehouse).where(Warehouse.code == wh_code)).scalar_one_or_none()
    if existing:
        return existing
    wh = Warehouse(
        code=wh_code,
        name=f"Uploaded Hub {wh_code}",
        city=region or "Custom",
        state=region or "Custom",
        region=region or "North",
        target_sla_days=3,
        daily_capacity=1000,
    )
    db.add(wh)
    db.flush()
    return wh


def _resolve_reason(db: Session, reason_text: str) -> ReturnReason:
    cleaned = (reason_text or "").strip().lower()
    all_reasons = db.execute(select(ReturnReason)).scalars().all()
    if cleaned:
        for rr in all_reasons:
            if cleaned == rr.code.lower() or cleaned in rr.name.lower():
                return rr
        if "small" in cleaned or "tight" in cleaned:
            match = next((r for r in all_reasons if r.code == "SIZE_SMALL"), None)
            if match:
                return match
        if "large" in cleaned or "loose" in cleaned or "big" in cleaned:
            match = next((r for r in all_reasons if r.code == "SIZE_LARGE"), None)
            if match:
                return match
        if "late" in cleaned or "delay" in cleaned:
            match = next((r for r in all_reasons if r.code == "DELIVERY_DELAY"), None)
            if match:
                return match
        if "color" in cleaned or "photo" in cleaned or "appear" in cleaned:
            match = next((r for r in all_reasons if r.code == "APPEARANCE_MISMATCH"), None)
            if match:
                return match
        if "quality" in cleaned or "fabric" in cleaned or "stitch" in cleaned:
            match = next((r for r in all_reasons if r.code == "QUALITY_DEFECT"), None)
            if match:
                return match
    return next((r for r in all_reasons if r.code == "CHANGED_MIND"), all_reasons[0])


ALLOWED_UPLOAD_CHANNELS: tuple[str, ...] = (
    "upload",
    "shopify",
    "myntra_export",
    "flipkart_export",
    "meesho_export",
    "amazon_export",
    "ajio_export",
    "nykaa_export",
    "d2c_web",
    "mobile_app",
    "social_commerce",
)


def import_orders_csv(
    db: Session,
    content_bytes: bytes,
    column_map: dict[str, str] | None = None,
    sales_channel: str | None = None,
) -> dict[str, Any]:
    """Validate and ingest a retailer CSV into FitGuard AI (`data_source = 'user_upload'`).

    Optional `column_map` maps FitGuard field names (e.g. `brand_name`) to source CSV headers
    (e.g. `Vendor`) so Shopify/Flipkart/generic exports work without manual renaming.
    """
    if len(content_bytes) > MAX_UPLOAD_BYTES:
        raise ValueError("CSV exceeds maximum allowed size of 5 MB.")
    try:
        decoded = content_bytes.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise ValueError("File must be valid UTF-8 CSV text.") from exc

    reader = csv.DictReader(io.StringIO(decoded))
    if not reader.fieldnames:
        raise ValueError("CSV file is empty or missing header row.")

    headers_norm = [h.strip().lower() for h in reader.fieldnames if h]
    norm_map: dict[str, str] = {}
    if column_map:
        for target_field, source_header in column_map.items():
            tf = target_field.strip().lower()
            sh = source_header.strip().lower()
            if tf and sh:
                norm_map[tf] = sh

    effective_headers = set(headers_norm)
    for target_field, source_header in norm_map.items():
        if source_header in effective_headers:
            effective_headers.add(target_field)

    missing = [col for col in REQUIRED_COLUMNS if col not in effective_headers]
    if missing:
        raise ValueError(f"Missing required column(s): {', '.join(missing)}.")

    rows = list(reader)
    if len(rows) > MAX_ROWS:
        raise ValueError(f"CSV exceeds max {MAX_ROWS:,} rows per upload.")

    orders_created = 0
    items_created = 0
    returns_created = 0
    reviews_created = 0
    duplicates_skipped = 0
    new_brands: set[str] = set()
    errors: list[dict[str, Any]] = []

    for idx, raw_row in enumerate(rows, start=2):
        row = {k.strip().lower(): (v or "").strip() for k, v in raw_row.items() if k}
        if norm_map:
            for target_field, source_header in norm_map.items():
                if source_header in row:
                    row[target_field] = row[source_header]
        order_num = row.get("order_number", "")
        if not order_num:
            errors.append({"row": idx, "error": "Blank order_number"})
            continue

        if db.execute(select(Order.id).where(Order.order_number == order_num)).first():
            duplicates_skipped += 1
            continue

        try:
            order_date = date.fromisoformat(row["order_date"])
            unit_price = float(row["unit_price"])
            if unit_price < 0:
                raise ValueError("unit_price must be non-negative.")
            discount_pct = float(row["discount_pct"]) if row.get("discount_pct") else 0.0
            if not (0.0 <= discount_pct <= 95.0):
                raise ValueError("discount_pct must be between 0 and 95.")
            unit_cogs = (
                float(row["unit_cogs"]) if row.get("unit_cogs") else round(unit_price * 0.44, 2)
            )
            if unit_cogs < 0:
                raise ValueError("unit_cogs must be non-negative.")
            delay_days = int(row["delay_days"]) if row.get("delay_days") else 0
        except Exception as exc:
            errors.append({"row": idx, "order_number": order_num, "error": str(exc)})
            continue

        brand_name = row["brand_name"]
        existed_brand = (
            db.execute(select(Brand.id).where(func.lower(Brand.name) == brand_name.lower())).first()
            is not None
        )
        brand = _get_or_create_brand(db, brand_name)
        if not existed_brand:
            new_brands.add(brand.name)

        cat = _get_or_create_category(db, row["category_name"])
        fit_type = row.get("fit_type", "regular").lower()
        product = _get_or_create_product(
            db,
            name=row["product_name"],
            brand=brand,
            category=cat,
            fit_type=fit_type,
            unit_price=unit_price,
            unit_cogs=unit_cogs,
        )
        size = row["size"].upper() or "M"
        variant = _get_or_create_variant(db, product, row["sku"], size)

        region = row.get("region") or "North"
        cust_code = _slug_code("UPC", f"{order_num}", 30)
        cust = Customer(
            customer_code=cust_code,
            segment=row.get("customer_segment") or "regular",
            city=row.get("city") or "Unknown",
            state=row.get("state") or region,
            region=region,
            pin_code=row.get("pin_code") or "000000",
            signup_date=order_date,
            is_demo=False,
            data_source="user_upload",
        )
        db.add(cust)
        db.flush()

        payment = (row.get("payment_method") or "UPI").upper()
        if payment not in {"COD", "UPI", "CARD", "WALLET"}:
            payment = "UPI"
        unit_mrp = round(unit_price / max(0.05, 1.0 - discount_pct / 100.0), 2)
        unit_disc = round(unit_mrp - unit_price, 2)

        default_channel = (
            sales_channel.strip().lower()
            if sales_channel and sales_channel.strip().lower() in ALLOWED_UPLOAD_CHANNELS
            else "upload"
        )
        row_channel = (row.get("sales_channel") or "").strip().lower()
        resolved_channel = (
            row_channel if row_channel in ALLOWED_UPLOAD_CHANNELS else default_channel
        )

        order = Order(
            order_number=order_num,
            customer_id=cust.id,
            order_date=order_date,
            payment_method=payment,
            order_status="delivered",
            gross_amount=unit_mrp,
            discount_amount=unit_disc,
            net_amount=unit_price,
            promised_delivery_days=4,
            sales_channel=resolved_channel,
            is_festival_sale=False,
            data_source="user_upload",
        )
        db.add(order)
        db.flush()
        orders_created += 1

        oi = OrderItem(
            order_id=order.id,
            variant_id=variant.id,
            quantity=1,
            selected_size=size,
            unit_mrp=unit_mrp,
            unit_price=unit_price,
            unit_discount=unit_disc,
            discount_pct=discount_pct,
            unit_cogs=unit_cogs,
            forward_shipping_cost=72.0,
            packaging_cost=24.0,
            cost_basis="estimated_assumption",
        )
        db.add(oi)
        db.flush()
        items_created += 1

        wh = _get_or_create_warehouse(db, row.get("warehouse_code", "WH-DEL"), region)
        delivered_dt = order_date + timedelta(days=max(1, 4 + delay_days))
        db.add(
            Shipment(
                order_id=order.id,
                warehouse_id=wh.id,
                carrier_name=row.get("carrier_name") or "Custom Carrier",
                dispatched_date=order_date + timedelta(days=1),
                promised_date=order_date + timedelta(days=4),
                delivered_date=delivered_dt,
                delay_days=max(0, delay_days),
                delivery_status="delayed" if delay_days > 0 else "delivered",
            )
        )

        if _parse_bool(row.get("is_returned")):
            reason = _resolve_reason(db, row.get("return_reason", ""))
            qc_grade = (row.get("qc_grade") or "resaleable").lower()
            if qc_grade not in {"resaleable", "refurbish", "damaged", "unsellable"}:
                qc_grade = "resaleable"
            rec_pct = {
                "resaleable": 0.90,
                "refurbish": 0.58,
                "damaged": 0.20,
                "unsellable": 0.0,
            }[qc_grade]
            db.add(
                ReturnRecord(
                    order_item_id=oi.id,
                    reason_id=reason.id,
                    return_date=delivered_dt + timedelta(days=3),
                    days_after_delivery=3,
                    qc_grade=qc_grade,
                    fit_feedback=(
                        "too_small"
                        if reason.code == "SIZE_SMALL"
                        else ("too_large" if reason.code == "SIZE_LARGE" else None)
                    ),
                    refund_amount=unit_price,
                    reverse_shipping_cost=88.0,
                    processing_cost=34.0,
                    restocking_cost=22.0,
                    recovery_value=round(unit_cogs * rec_pct, 2),
                    resolution_days=4,
                    cost_basis="estimated_assumption",
                    status="refunded",
                )
            )
            returns_created += 1

        if row.get("review_text"):
            rating = int(row["rating"]) if row.get("rating", "").isdigit() else 3
            rating = max(1, min(5, rating))
            sent = "positive" if rating >= 4 else ("negative" if rating <= 2 else "neutral")
            db.add(
                Review(
                    order_item_id=oi.id,
                    product_id=product.id,
                    customer_id=cust.id,
                    rating=rating,
                    title="Uploaded Customer Review",
                    review_text=row["review_text"],
                    sentiment_label=sent,
                    complaint_aspect="value_for_money",
                    review_date=delivered_dt + timedelta(days=4),
                    data_source="user_upload",
                )
            )
            reviews_created += 1

    db.commit()
    return {
        "rows_processed": len(rows),
        "orders_created": orders_created,
        "items_created": items_created,
        "returns_created": returns_created,
        "reviews_created": reviews_created,
        "duplicates_skipped": duplicates_skipped,
        "new_brands_added": sorted(new_brands),
        "error_count": len(errors),
        "errors": errors[:20],
    }


def get_data_source_summary(db: Session) -> dict[str, Any]:
    """Return live order & brand counts grouped by provenance (`synthetic` vs `user_upload`)."""
    order_rows = (
        db.execute(text("SELECT data_source, COUNT(*) AS orders FROM orders GROUP BY data_source"))
        .mappings()
        .all()
    )
    brand_rows = (
        db.execute(text("SELECT name, data_source FROM brands ORDER BY data_source DESC, name ASC"))
        .mappings()
        .all()
    )
    return {
        "orders_by_source": {str(r["data_source"]): int(r["orders"]) for r in order_rows},
        "total_brands": len(brand_rows),
        "brands": [
            {"name": str(r["name"]), "data_source": str(r["data_source"])} for r in brand_rows
        ],
    }
