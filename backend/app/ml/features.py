"""Leakage-free pre-purchase feature engineering for Return Risk Prediction."""

from __future__ import annotations

import pandas as pd
from sqlalchemy import text
from sqlalchemy.engine import Engine

# Strictly pre-purchase columns only — zero post-order information.
NUMERIC_FEATURES: list[str] = [
    "unit_price",
    "discount_pct",
    "quantity",
    "promised_delivery_days",
    "description_clarity_score",
    "avg_rating",
    "is_festival_sale",
    "order_month",
    "order_dayofweek",
    "customer_prior_items",
    "customer_prior_return_rate",
    "product_prior_items",
    "product_prior_return_rate",
]

CATEGORICAL_FEATURES: list[str] = [
    "brand_code",
    "category_code",
    "fit_type",
    "selected_size",
    "payment_method",
    "customer_segment",
    "region",
    "sales_channel",
]

ALL_MODEL_FEATURES: list[str] = NUMERIC_FEATURES + CATEGORICAL_FEATURES

# Explicitly forbidden post-order / audit-only fields (guarded by unit tests).
BANNED_LEAKAGE_COLUMNS: set[str] = {
    "return_date",
    "days_after_delivery",
    "resolution_days",
    "return_reason_code",
    "return_reason_name",
    "reason_group",
    "is_avoidable",
    "qc_grade",
    "fit_feedback",
    "refund_amount",
    "reverse_shipping_cost",
    "processing_cost",
    "restocking_cost",
    "recovery_value",
    "delivered_date",
    "delay_days",
    "delivery_status",
    "review_text",
    "sentiment_label",
    "complaint_aspect",
    "nominal_size_offset_cm",
    "is_returned",
}

TARGET_COL = "is_returned"
GLOBAL_PRIOR_RETURN_RATE = 0.27
CUSTOMER_PRIOR_WEIGHT = 3.0
PRODUCT_PRIOR_WEIGHT = 12.0


def load_item_training_frame(engine: Engine) -> pd.DataFrame:
    """Load delivered order items chronologically and engineer strictly past-only priors."""
    query = text(
        """
        SELECT
            oi.id AS order_item_id,
            o.order_date,
            CAST(oi.unit_price AS FLOAT) AS unit_price,
            CAST(oi.discount_pct AS FLOAT) AS discount_pct,
            oi.quantity,
            o.promised_delivery_days,
            CAST(p.description_clarity_score AS FLOAT) AS description_clarity_score,
            CAST(p.avg_rating AS FLOAT) AS avg_rating,
            CASE WHEN o.is_festival_sale THEN 1 ELSE 0 END AS is_festival_sale,
            b.code AS brand_code,
            cat.code AS category_code,
            p.id AS product_id,
            p.fit_type,
            oi.selected_size,
            o.payment_method,
            c.id AS customer_id,
            c.segment AS customer_segment,
            c.region,
            o.sales_channel,
            CASE WHEN r.id IS NOT NULL THEN 1 ELSE 0 END AS is_returned
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        JOIN customers c ON c.id = o.customer_id
        JOIN product_variants pv ON pv.id = oi.variant_id
        JOIN products p ON p.id = pv.product_id
        JOIN brands b ON b.id = p.brand_id
        JOIN categories cat ON cat.id = p.category_id
        LEFT JOIN returns r ON r.order_item_id = oi.id
        WHERE o.order_status = 'delivered'
        ORDER BY o.order_date ASC, o.id ASC, oi.id ASC
        """
    )

    df = pd.read_sql_query(query, engine)
    df["order_date"] = pd.to_datetime(df["order_date"])
    df["order_month"] = df["order_date"].dt.month.astype(int)
    df["order_dayofweek"] = df["order_date"].dt.dayofweek.astype(int)

    # Compute strictly day-lagged expanding priors (zero same-day or future target leakage).
    cust_items_hist: dict[int, int] = {}
    cust_ret_hist: dict[int, int] = {}
    prod_items_hist: dict[int, int] = {}
    prod_ret_hist: dict[int, int] = {}

    n = len(df)
    cust_prior_n = [0] * n
    cust_prior_rate = [GLOBAL_PRIOR_RETURN_RATE] * n
    prod_prior_n = [0] * n
    prod_prior_rate = [GLOBAL_PRIOR_RETURN_RATE] * n

    order_dates = df["order_date"].values
    customer_ids = df["customer_id"].values
    product_ids = df["product_id"].values
    targets = df[TARGET_COL].values

    # Flush updates only when the calendar date advances so same-day items never see each other.
    day_start = 0
    while day_start < n:
        current_day = order_dates[day_start]
        day_end = day_start
        while day_end < n and order_dates[day_end] == current_day:
            cid = int(customer_ids[day_end])
            pid = int(product_ids[day_end])
            cn = cust_items_hist.get(cid, 0)
            cr = cust_ret_hist.get(cid, 0)
            pn = prod_items_hist.get(pid, 0)
            pr = prod_ret_hist.get(pid, 0)

            cust_prior_n[day_end] = cn
            cust_prior_rate[day_end] = (cr + CUSTOMER_PRIOR_WEIGHT * GLOBAL_PRIOR_RETURN_RATE) / (
                cn + CUSTOMER_PRIOR_WEIGHT
            )
            prod_prior_n[day_end] = pn
            prod_prior_rate[day_end] = (pr + PRODUCT_PRIOR_WEIGHT * GLOBAL_PRIOR_RETURN_RATE) / (
                pn + PRODUCT_PRIOR_WEIGHT
            )
            day_end += 1

        # Commit today's outcomes only AFTER scoring all items from today
        for idx in range(day_start, day_end):
            cid = int(customer_ids[idx])
            pid = int(product_ids[idx])
            y = int(targets[idx])
            cust_items_hist[cid] = cust_items_hist.get(cid, 0) + 1
            cust_ret_hist[cid] = cust_ret_hist.get(cid, 0) + y
            prod_items_hist[pid] = prod_items_hist.get(pid, 0) + 1
            prod_ret_hist[pid] = prod_ret_hist.get(pid, 0) + y

        day_start = day_end

    df["customer_prior_items"] = cust_prior_n
    df["customer_prior_return_rate"] = cust_prior_rate
    df["product_prior_items"] = prod_prior_n
    df["product_prior_return_rate"] = prod_prior_rate
    return df


def chronological_split(
    df: pd.DataFrame,
    train_frac: float = 0.70,
    val_frac: float = 0.15,
) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Split DataFrame strictly by calendar date boundaries (no random shuffle)."""
    unique_dates = sorted(df["order_date"].unique())
    n_dates = len(unique_dates)
    train_cut_date = unique_dates[int(n_dates * train_frac) - 1]
    val_cut_date = unique_dates[int(n_dates * (train_frac + val_frac)) - 1]

    train_df = df[df["order_date"] <= train_cut_date].copy()
    val_df = df[(df["order_date"] > train_cut_date) & (df["order_date"] <= val_cut_date)].copy()
    test_df = df[df["order_date"] > val_cut_date].copy()
    return train_df, val_df, test_df
