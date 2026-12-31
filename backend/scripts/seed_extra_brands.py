"""Idempotent script to add 6 more fictional synthetic fashion brands to FitGuard AI.

Brings the demo catalog from 6 → 12 fictional synthetic brands (plus any user_upload brands)
without modifying the original 60,000 orders or SC-01..SC-05 planted anomalies.
"""

from __future__ import annotations

import random
import sys
from datetime import date, timedelta
from pathlib import Path

from sqlalchemy import func, select

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.db.session import SessionLocal  # noqa: E402
from app.models import (  # noqa: E402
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

EXTRA_BRANDS = [
    {
        "code": "BR-ARH",
        "name": "Aarohi Ethnic",
        "tier": "mid",
        "origin_region": "North",
        "offset": 0.2,
        "cat_codes": ["CAT-SAR", "CAT-KRT"],
        "product_prefix": "Aarohi",
        "base_price": 2850,
        "fit_type": "regular",
        "return_prob": 0.21,
        "primary_reason": "CHANGED_MIND",
        "channels": ["mobile_app", "web", "marketplace_hub"],
    },
    {
        "code": "BR-STP",
        "name": "StridePulse",
        "tier": "mid",
        "origin_region": "South",
        "offset": -1.4,
        "cat_codes": ["CAT-TSH", "CAT-TRS"],
        "product_prefix": "StridePulse",
        "base_price": 1599,
        "fit_type": "slim",
        "return_prob": 0.34,
        "primary_reason": "SIZE_SMALL",
        "channels": ["mobile_app", "marketplace_hub", "mweb"],
    },
    {
        "code": "BR-KRM",
        "name": "Kora Minimal",
        "tier": "premium",
        "origin_region": "West",
        "offset": 0.0,
        "cat_codes": ["CAT-SRT", "CAT-JKT"],
        "product_prefix": "Kora",
        "base_price": 3899,
        "fit_type": "regular",
        "return_prob": 0.16,
        "primary_reason": "SIZE_LARGE",
        "channels": ["web", "mobile_app"],
    },
    {
        "code": "BR-THC",
        "name": "ThreadCraft Co.",
        "tier": "mid",
        "origin_region": "West",
        "offset": 1.0,
        "cat_codes": ["CAT-TSH", "CAT-JKT"],
        "product_prefix": "ThreadCraft",
        "base_price": 1799,
        "fit_type": "oversized",
        "return_prob": 0.28,
        "primary_reason": "CHANGED_MIND",
        "channels": ["social_commerce", "mobile_app", "mweb"],
    },
    {
        "code": "BR-ZRL",
        "name": "Zari & Loom",
        "tier": "premium",
        "origin_region": "East",
        "offset": 0.1,
        "cat_codes": ["CAT-SAR", "CAT-ETP"],
        "product_prefix": "ZariLoom",
        "base_price": 4250,
        "fit_type": "regular",
        "return_prob": 0.32,
        "primary_reason": "APPEARANCE_MISMATCH",
        "channels": ["web", "marketplace_hub", "social_commerce"],
    },
    {
        "code": "BR-CTL",
        "name": "CottonLeaf",
        "tier": "value",
        "origin_region": "South",
        "offset": -0.5,
        "cat_codes": ["CAT-TSH", "CAT-KRT"],
        "product_prefix": "CottonLeaf",
        "base_price": 899,
        "fit_type": "regular",
        "return_prob": 0.37,
        "primary_reason": "QUALITY_DEFECT",
        "channels": ["marketplace_hub", "mweb", "mobile_app"],
    },
]

SIZES = ["XS", "S", "M", "L", "XL", "XXL"]
DEFAULT_SIZE_CM = {
    "XS": (82, 87, 66, 71, 88, 93, 66),
    "S": (88, 93, 72, 77, 94, 99, 68),
    "M": (94, 99, 78, 83, 100, 105, 70),
    "L": (100, 106, 84, 90, 106, 112, 72),
    "XL": (107, 113, 91, 97, 113, 119, 74),
    "XXL": (114, 121, 98, 105, 120, 127, 76),
}


def seed_extra_brands(orders_per_brand: int = 300) -> None:
    rng = random.Random(202612)
    with SessionLocal() as db:
        cats = {c.code: c for c in db.execute(select(Category)).scalars().all()}
        reasons = {r.code: r for r in db.execute(select(ReturnReason)).scalars().all()}
        warehouses = db.execute(select(Warehouse)).scalars().all()
        customers = (
            db.execute(select(Customer).where(Customer.data_source == "synthetic").limit(800))
            .scalars()
            .all()
        )

        brands_added = 0
        orders_added = 0

        for spec in EXTRA_BRANDS:
            exists = db.execute(
                select(Brand).where(Brand.code == spec["code"])
            ).scalar_one_or_none()
            if exists is not None:
                continue

            brand = Brand(
                code=spec["code"],
                name=spec["name"],
                tier=spec["tier"],
                origin_region=spec["origin_region"],
                nominal_size_offset_cm=spec["offset"],
                data_source="synthetic",
            )
            db.add(brand)
            db.flush()
            brands_added += 1

            brand_variants: list[tuple[Product, ProductVariant]] = []
            for idx, cat_code in enumerate(spec["cat_codes"], start=1):
                cat = cats.get(cat_code)
                if cat is None:
                    continue
                style_code = f"{spec['code'].replace('BR-', '')}-EXP-{idx}"
                base_price = float(spec["base_price"]) * (0.95 if idx == 1 else 1.12)
                product = Product(
                    style_code=style_code,
                    name=f"{spec['product_prefix']} {cat.name} Edit {idx}",
                    brand_id=brand.id,
                    category_id=cat.id,
                    fit_type=spec["fit_type"],
                    material="Cotton Blend",
                    mrp=round(base_price * 1.25, 2),
                    base_price=round(base_price, 2),
                    unit_cogs=round(base_price * 0.43, 2),
                    description_clarity_score=0.76,
                    avg_rating=round(rng.uniform(3.4, 4.5), 2),
                    batch_code="EXP-2026",
                    data_source="synthetic",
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
                    pv = ProductVariant(
                        sku=f"{style_code}-{sz}",
                        product_id=product.id,
                        size=sz,
                        color="Core",
                        stock_qty=180,
                    )
                    db.add(pv)
                    db.flush()
                    brand_variants.append((product, pv))

            start_dt = date(2026, 7, 1)
            span_days = 180
            brand_orders: list[tuple[Order, Product, ProductVariant, date, float, float, int]] = []
            for n in range(orders_per_brand):
                prod, pv = rng.choice(brand_variants)
                cust = rng.choice(customers)
                order_dt = start_dt + timedelta(days=rng.randint(0, span_days))
                payment = rng.choices(["COD", "UPI", "CARD", "WALLET"], weights=[42, 34, 16, 8])[0]
                channel = rng.choice(spec["channels"])
                disc_pct = rng.choice([0, 10, 15, 20, 30, 40])
                price = round(prod.base_price * (1.0 - disc_pct / 100.0), 2)
                disc_amt = round(prod.base_price - price, 2)

                order = Order(
                    order_number=f"EXP-{spec['code']}-{n + 1:04d}",
                    customer_id=cust.id,
                    order_date=order_dt,
                    payment_method=payment,
                    order_status="delivered",
                    gross_amount=prod.base_price,
                    discount_amount=disc_amt,
                    net_amount=price,
                    promised_delivery_days=4,
                    sales_channel=channel,
                    is_festival_sale=order_dt.month in (10, 11),
                    data_source="synthetic",
                )
                db.add(order)
                orders_added += 1
                brand_orders.append((order, prod, pv, order_dt, price, disc_amt, disc_pct))

            # Single flush for all orders in this brand (avoids 300 TLS round-trips!)
            db.flush()

            brand_items: list[tuple[OrderItem, Product, ProductVariant, date, str, float, int]] = []
            shipments_to_add: list[Shipment] = []
            for order, prod, pv, order_dt, price, disc_amt, disc_pct in brand_orders:
                wh = rng.choice(warehouses)
                oi = OrderItem(
                    order_id=order.id,
                    variant_id=pv.id,
                    quantity=1,
                    selected_size=pv.size,
                    unit_mrp=prod.mrp,
                    unit_price=price,
                    unit_discount=disc_amt,
                    discount_pct=float(disc_pct),
                    unit_cogs=prod.unit_cogs,
                    forward_shipping_cost=72.0,
                    packaging_cost=24.0,
                    cost_basis="estimated_assumption",
                )
                db.add(oi)
                delay = rng.choices([0, 1, 2, 3], weights=[72, 14, 9, 5])[0]
                deliv_dt = order_dt + timedelta(days=4 + delay)
                shipments_to_add.append(
                    Shipment(
                        order_id=order.id,
                        warehouse_id=wh.id,
                        carrier_name=rng.choice(
                            ["Delhivery Air", "BlueShip Logistics", "SwiftRoute Express"]
                        ),
                        dispatched_date=order_dt + timedelta(days=1),
                        promised_date=order_dt + timedelta(days=4),
                        delivered_date=deliv_dt,
                        delay_days=delay,
                        delivery_status="delayed" if delay > 0 else "delivered",
                    )
                )
                brand_items.append((oi, prod, pv, deliv_dt, order.payment_method, price, delay))

            db.add_all(shipments_to_add)
            # Single flush for all order items + shipments in this brand
            db.flush()

            returns_to_add: list[ReturnRecord] = []
            reviews_to_add: list[Review] = []
            for oi, prod, pv, deliv_dt, payment, price, delay in brand_items:
                cod_bump = 0.06 if payment == "COD" else 0.0
                ret_prob = min(0.65, spec["return_prob"] + cod_bump + (0.08 if delay >= 2 else 0.0))
                is_ret = rng.random() < ret_prob
                if is_ret:
                    r_code = (
                        spec["primary_reason"]
                        if rng.random() < 0.55
                        else rng.choice(list(reasons.keys()))
                    )
                    rr = reasons.get(r_code) or next(iter(reasons.values()))
                    qc = rng.choices(
                        ["resaleable", "refurbish", "damaged", "unsellable"],
                        weights=[66, 20, 10, 4],
                    )[0]
                    rec = {"resaleable": 0.90, "refurbish": 0.58, "damaged": 0.20, "unsellable": 0}[
                        qc
                    ]
                    returns_to_add.append(
                        ReturnRecord(
                            order_item_id=oi.id,
                            reason_id=rr.id,
                            return_date=deliv_dt + timedelta(days=rng.randint(1, 7)),
                            days_after_delivery=rng.randint(1, 7),
                            qc_grade=qc,
                            fit_feedback=(
                                "too_small"
                                if rr.code == "SIZE_SMALL"
                                else ("too_large" if rr.code == "SIZE_LARGE" else None)
                            ),
                            refund_amount=price,
                            reverse_shipping_cost=88.0,
                            processing_cost=34.0,
                            restocking_cost=22.0,
                            recovery_value=round(prod.unit_cogs * rec, 2),
                            resolution_days=rng.randint(2, 6),
                            cost_basis="estimated_assumption",
                            status="refunded",
                        )
                    )

                if rng.random() < 0.42:
                    rating = (
                        rng.choices([1, 2, 3], weights=[35, 42, 23])[0]
                        if is_ret
                        else rng.choices([4, 5, 3], weights=[48, 42, 10])[0]
                    )
                    sent = "negative" if rating <= 2 else ("positive" if rating >= 4 else "neutral")
                    aspect = (
                        "size_fit_small"
                        if is_ret and spec["primary_reason"] == "SIZE_SMALL"
                        else (
                            "product_appearance"
                            if is_ret and spec["primary_reason"] == "APPEARANCE_MISMATCH"
                            else "value_for_money"
                        )
                    )
                    reviews_to_add.append(
                        Review(
                            order_item_id=oi.id,
                            product_id=prod.id,
                            customer_id=rng.choice(customers).id,
                            rating=rating,
                            title="Sizing feedback" if rating <= 2 else "Satisfied purchase",
                            review_text=(
                                f"Fit felt off for {spec['name']} {pv.size} order."
                                if rating <= 2
                                else f"Nice fabric quality and value from {spec['name']}."
                            ),
                            sentiment_label=sent,
                            complaint_aspect=aspect,
                            review_date=deliv_dt + timedelta(days=5),
                            data_source="synthetic",
                        )
                    )

            db.add_all(returns_to_add)
            db.add_all(reviews_to_add)

        db.commit()
        total_brands = int(db.execute(select(func.count(Brand.id))).scalar_one())
        total_orders = int(db.execute(select(func.count(Order.id))).scalar_one())
        print(
            f"Added {brands_added} fictional brands and {orders_added} synthetic orders. "
            f"Totals: {total_brands} brands, {total_orders} orders."
        )


if __name__ == "__main__":
    seed_extra_brands()
