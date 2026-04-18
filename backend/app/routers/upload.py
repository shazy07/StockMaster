"""
upload.py — CSV / Excel bulk stock upload endpoint.

Two-phase flow:
  1. POST /upload/preview  (dry_run=True)  → validate + return preview rows
  2. POST /upload/commit   (dry_run=False) → actually write to DB

Expected CSV columns (case-insensitive):
  product_name, sku, category, unit, location, quantity
"""

import io
from typing import List
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Category, Location, Product, Inventory
from ..schemas import CsvRowPreview, CsvUploadPreview, CsvUploadResult

router = APIRouter(prefix="/upload", tags=["Upload"])

REQUIRED_COLUMNS = {"product_name", "sku", "category", "unit", "location", "quantity"}


def _parse_csv(file_bytes: bytes) -> list[dict]:
    """Parse CSV or Excel bytes into a list of row dicts (normalised lowercase keys)."""
    try:
        import pandas as pd
        # Try CSV first
        try:
            df = pd.read_csv(io.BytesIO(file_bytes), dtype=str)
        except Exception:
            df = pd.read_excel(io.BytesIO(file_bytes), dtype=str)
        df.columns = [c.strip().lower().replace(" ", "_") for c in df.columns]
        return df.to_dict("records")
    except ImportError:
        raise HTTPException(status_code=500, detail="pandas not installed on server")


def _validate_rows(
    rows: list[dict],
    db: Session,
) -> tuple[list[CsvRowPreview], list[dict]]:
    """
    Validate each row against the DB.
    Returns (preview_rows, valid_rows_for_commit).
    """
    categories: dict[str, Category] = {c.name.lower(): c for c in db.query(Category).all()}
    locations: dict[str, Location] = {l.name.lower(): l for l in db.query(Location).all()}

    preview_rows: list[CsvRowPreview] = []
    valid_rows: list[dict] = []

    for i, row in enumerate(rows):
        # Check required columns exist
        missing = REQUIRED_COLUMNS - set(row.keys())
        if missing:
            preview_rows.append(CsvRowPreview(
                row_index=i + 1,
                product_name=row.get("product_name", ""),
                sku=row.get("sku", ""),
                category=row.get("category", ""),
                unit=row.get("unit", ""),
                location=row.get("location", ""),
                quantity=0,
                status="error",
                message=f"Missing columns: {missing}",
            ))
            continue

        # Parse quantity
        try:
            qty = float(str(row["quantity"]).strip())
            if qty < 0:
                raise ValueError()
        except ValueError:
            preview_rows.append(CsvRowPreview(
                row_index=i + 1,
                product_name=row.get("product_name", ""),
                sku=str(row.get("sku", "")),
                category=row.get("category", ""),
                unit=row.get("unit", ""),
                location=row.get("location", ""),
                quantity=0,
                status="error",
                message="Quantity must be a non-negative number",
            ))
            continue

        cat_key = str(row["category"]).strip().lower()
        loc_key = str(row["location"]).strip().lower()
        status = "ok"
        messages = []

        if cat_key not in categories:
            status = "error"
            messages.append(f"Unknown category '{row['category']}' (will be created)")
        if loc_key not in locations:
            status = "error"
            messages.append(f"Unknown location '{row['location']}'")

        preview_rows.append(CsvRowPreview(
            row_index=i + 1,
            product_name=str(row["product_name"]).strip(),
            sku=str(row["sku"]).strip(),
            category=str(row["category"]).strip(),
            unit=str(row["unit"]).strip(),
            location=str(row["location"]).strip(),
            quantity=qty,
            status=status,
            message="; ".join(messages) if messages else "Ready to import",
        ))

        if status == "ok":
            valid_rows.append({
                "product_name": str(row["product_name"]).strip(),
                "sku": str(row["sku"]).strip(),
                "category_obj": categories[cat_key],
                "location_obj": locations[loc_key],
                "unit": str(row["unit"]).strip(),
                "quantity": qty,
                "min_stock_level": int(float(str(row.get("min_stock_level", 5)).strip() or 5)),
            })

    return preview_rows, valid_rows


def _commit_rows(valid_rows: list[dict], db: Session) -> tuple[int, int, list[str]]:
    """Upsert products and set inventory quantities."""
    committed = 0
    skipped = 0
    errors: list[str] = []

    for row in valid_rows:
        try:
            cat: Category = row["category_obj"]
            loc: Location = row["location_obj"]

            # Upsert product by SKU
            product = db.query(Product).filter(Product.sku == row["sku"]).first()
            if not product:
                product = Product(
                    name=row["product_name"],
                    sku=row["sku"],
                    category_id=cat.id,
                    unit=row["unit"],
                    min_stock_level=row["min_stock_level"],
                )
                db.add(product)
                db.flush()
            else:
                # Update name/category if changed
                product.name = row["product_name"]
                product.category_id = cat.id

            # Upsert inventory
            inv = db.query(Inventory).filter(
                Inventory.product_id == product.id,
                Inventory.location_id == loc.id,
            ).first()
            if inv:
                inv.quantity = row["quantity"]
            else:
                db.add(Inventory(
                    product_id=product.id,
                    location_id=loc.id,
                    quantity=row["quantity"],
                ))
            committed += 1
        except Exception as e:
            db.rollback()
            errors.append(f"Row (sku={row['sku']}): {str(e)}")
            skipped += 1

    db.commit()
    return committed, skipped, errors


@router.post("/preview", response_model=CsvUploadPreview)
async def preview_upload(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    """Phase 1: Parse and validate the CSV. Returns a preview — nothing is saved."""
    contents = await file.read()
    raw_rows = _parse_csv(contents)
    preview_rows, _ = _validate_rows(raw_rows, db)

    return CsvUploadPreview(
        total_rows=len(preview_rows),
        ok_count=sum(1 for r in preview_rows if r.status == "ok"),
        error_count=sum(1 for r in preview_rows if r.status == "error"),
        warning_count=sum(1 for r in preview_rows if r.status == "warning"),
        rows=preview_rows,
    )


@router.post("/commit", response_model=CsvUploadResult)
async def commit_upload(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    """Phase 2: Re-parse, validate, and commit all valid rows to the database."""
    contents = await file.read()
    raw_rows = _parse_csv(contents)
    _, valid_rows = _validate_rows(raw_rows, db)
    committed, skipped, errors = _commit_rows(valid_rows, db)
    return CsvUploadResult(committed=committed, skipped=skipped, errors=errors)
