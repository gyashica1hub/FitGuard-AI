"""Tests for real CSV brand & orders importer (data_source = 'user_upload')."""

import uuid

from fastapi.testclient import TestClient
from sqlalchemy import text

from app.db.session import SessionLocal


def _cleanup_test_upload(uid: str, brand_name: str) -> None:
    """Remove rows created by the unit test so the local dev DB stays clean."""
    order_prefix = f"UPT-{uid}-%"
    sku_prefix = f"TB-{uid}-%"
    with SessionLocal() as db:
        order_ids = [
            r[0]
            for r in db.execute(
                text("SELECT id FROM orders WHERE order_number LIKE :p"), {"p": order_prefix}
            ).all()
        ]
        if order_ids:
            placeholders = ", ".join(str(i) for i in order_ids)
            item_ids = [
                r[0]
                for r in db.execute(
                    text(f"SELECT id FROM order_items WHERE order_id IN ({placeholders})")
                ).all()
            ]
            if item_ids:
                ip = ", ".join(str(i) for i in item_ids)
                db.execute(text(f"DELETE FROM reviews WHERE order_item_id IN ({ip})"))
                db.execute(text(f"DELETE FROM returns WHERE order_item_id IN ({ip})"))
            db.execute(text(f"DELETE FROM shipments WHERE order_id IN ({placeholders})"))
            db.execute(text(f"DELETE FROM order_items WHERE order_id IN ({placeholders})"))
            db.execute(text(f"DELETE FROM orders WHERE id IN ({placeholders})"))

        db.execute(
            text("DELETE FROM customers WHERE customer_code LIKE :p"), {"p": f"UPC-UPT-{uid}-%"}
        )
        prod_ids = [
            r[0]
            for r in db.execute(
                text(
                    "SELECT p.id FROM products p "
                    "JOIN brands b ON b.id = p.brand_id WHERE b.name = :bn"
                ),
                {"bn": brand_name},
            ).all()
        ]
        db.execute(text("DELETE FROM product_variants WHERE sku LIKE :p"), {"p": sku_prefix})
        if prod_ids:
            pp = ", ".join(str(i) for i in prod_ids)
            db.execute(text(f"DELETE FROM size_charts WHERE product_id IN ({pp})"))
            db.execute(text(f"DELETE FROM products WHERE id IN ({pp})"))
        db.execute(text("DELETE FROM brands WHERE name = :bn"), {"bn": brand_name})
        db.commit()


def test_import_template_download(client: TestClient) -> None:
    res = client.get("/api/v1/import/template")
    assert res.status_code == 200
    assert "text/csv" in res.headers["content-type"]
    assert "order_number" in res.text
    assert "Atelier Nova" in res.text


def test_import_csv_validation_rejects_bad_files(client: TestClient, auth_headers_for) -> None:
    # Unauthenticated Demo Mode write must be rejected (401)
    assert (
        client.post(
            "/api/v1/import/orders-csv",
            files={"file": ("ok.csv", b"order_number\n1\n", "text/csv")},
        ).status_code
        == 401
    )

    headers = auth_headers_for("brand_manager")
    # Non-CSV extension
    r_txt = client.post(
        "/api/v1/import/orders-csv",
        headers=headers,
        files={"file": ("notes.txt", b"hello", "text/plain")},
    )
    assert r_txt.status_code == 400

    # Missing required columns
    r_missing = client.post(
        "/api/v1/import/orders-csv",
        headers=headers,
        files={"file": ("bad.csv", b"order_number,brand_name\n1,Test\n", "text/csv")},
    )
    assert r_missing.status_code == 400
    assert "Missing required" in r_missing.json()["detail"]


def test_import_csv_ingests_custom_brand_and_skips_duplicates(
    client: TestClient, auth_headers_for
) -> None:
    headers = auth_headers_for("brand_manager")
    uid = uuid.uuid4().hex[:6].upper()
    brand_name = f"TestBrand {uid}"
    csv_body = (
        "order_number,order_date,brand_name,category_name,product_name,sku,size,"
        "unit_price,payment_method,is_returned,return_reason,rating,review_text\n"
        f"UPT-{uid}-1,2026-12-26,{brand_name},Kurtas,Test Kurta,TB-{uid}-M,M,"
        "1999,COD,1,Size too small,2,Too tight around chest\n"
        f"UPT-{uid}-2,2026-12-27,{brand_name},Kurtas,Test Kurta,TB-{uid}-L,L,"
        "-50,UPI,0,,4,Invalid negative price row\n"
    ).encode()

    try:
        r1 = client.post(
            "/api/v1/import/orders-csv",
            headers=headers,
            files={"file": ("custom.csv", csv_body, "text/csv")},
        )
        assert r1.status_code == 200
        d1 = r1.json()
        assert d1["orders_created"] == 1
        assert d1["returns_created"] == 1
        assert d1["reviews_created"] == 1
        assert d1["error_count"] == 1
        assert brand_name in d1["new_brands_added"]

        # Re-uploading exact same CSV skips the duplicate order cleanly
        r2 = client.post(
            "/api/v1/import/orders-csv",
            headers=headers,
            files={"file": ("custom.csv", csv_body, "text/csv")},
        )
        assert r2.status_code == 200
        assert r2.json()["duplicates_skipped"] == 1
        assert r2.json()["orders_created"] == 0

        summary = client.get("/api/v1/import/summary").json()
        assert summary["orders_by_source"].get("user_upload", 0) >= 1
    finally:
        _cleanup_test_upload(uid, brand_name)


def test_import_csv_with_column_map_and_load_sample(client: TestClient, auth_headers_for) -> None:
    headers = auth_headers_for("business_analyst")
    # Unauthenticated load-sample rejected (401)
    assert client.post("/api/v1/import/load-sample").status_code == 401

    uid = uuid.uuid4().hex[:6].upper()
    brand_name = f"TestBrand {uid}"
    shopify_like_csv = (
        "Name,Created at,Vendor,Product Type,Title,Variant SKU,Size,Lineitem Price,Payment\n"
        f"UPT-{uid}-9,2026-12-28,{brand_name},Kurtas,Mapped Kurta,TB-{uid}-S,S,1499,UPI\n"
    ).encode()
    col_map = (
        '{"order_number":"Name","order_date":"Created at","brand_name":"Vendor",'
        '"category_name":"Product Type","product_name":"Title","sku":"Variant SKU",'
        '"size":"Size","unit_price":"Lineitem Price","payment_method":"Payment"}'
    )
    try:
        r = client.post(
            "/api/v1/import/orders-csv",
            headers=headers,
            files={"file": ("shopify.csv", shopify_like_csv, "text/csv")},
            data={"column_map": col_map},
        )
        assert r.status_code == 200
        body = r.json()
        assert body["orders_created"] == 1
        assert brand_name in body["new_brands_added"]
    finally:
        _cleanup_test_upload(uid, brand_name)

    # Bad JSON column_map rejected cleanly
    r_bad = client.post(
        "/api/v1/import/orders-csv",
        headers=headers,
        files={"file": ("shopify.csv", shopify_like_csv, "text/csv")},
        data={"column_map": "not-json"},
    )
    assert r_bad.status_code == 400
