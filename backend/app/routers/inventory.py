"""
inventory.py — Stock level endpoints.

Key endpoints:
  GET  /inventory/table          — Pivoted view: one row per product, columns per location
  GET  /inventory                — Raw inventory rows with filters
  PATCH /inventory/{id}          — Set absolute quantity (for direct edits)
  POST /inventory/{id}/adjust    — Apply a +/- delta (for inline +/- buttons)
  POST /inventory/ensure         — Ensure inventory rows exist for all products/locations
"""

from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from typing import Optional, List

from ..database import get_db
from ..models import Inventory, Product, Location, Category
from ..schemas import InventoryUpdate, InventoryAdjust, InventoryResponse, InventoryRow

router = APIRouter(prefix="/inventory", tags=["Inventory"])


def _ensure_inventory(product_id: int, location_id: int, db: Session) -> Inventory:
    """Get or create an inventory record for a product-location pair."""
    record = db.query(Inventory).filter(
        Inventory.product_id == product_id,
        Inventory.location_id == location_id,
    ).first()
    if not record:
        record = Inventory(product_id=product_id, location_id=location_id, quantity=0)
        db.add(record)
        db.commit()
        db.refresh(record)
    return record


@router.get("/table", response_model=List[InventoryRow])
def get_stock_table(
    category_id: Optional[int] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
):
    """
    Returns a pivoted stock table: one row per product,
    with a `stock` dict keyed by location name.
    Used by the frontend StockTable component.
    """
    locations: List[Location] = db.query(Location).all()

    # Query products (with optional filters)
    q = db.query(Product).options(joinedload(Product.category))
    if category_id:
        q = q.filter(Product.category_id == category_id)
    if search:
        q = q.filter(Product.name.ilike(f"%{search}%"))
    products: List[Product] = q.all()

    # Ensure inventory rows exist for every product-location combo
    for p in products:
        for loc in locations:
            _ensure_inventory(p.id, loc.id, db)

    # Fetch all inventory records for these products
    product_ids = [p.id for p in products]
    inv_records: List[Inventory] = db.query(Inventory).filter(
        Inventory.product_id.in_(product_ids)
    ).all()

    # Build lookup: (product_id, location_id) -> quantity
    inv_map = {(r.product_id, r.location_id): r.quantity for r in inv_records}

    rows: List[InventoryRow] = []
    for p in products:
        stock = {}
        low_stock = []
        for loc in locations:
            qty = inv_map.get((p.id, loc.id), 0.0)
            stock[loc.name] = qty
            if qty < p.min_stock_level:
                low_stock.append(loc.name)

        rows.append(InventoryRow(
            product_id=p.id,
            product_name=p.name,
            sku=p.sku,
            category=p.category.name,
            category_icon=p.category.icon,
            unit=p.unit,
            min_stock_level=p.min_stock_level,
            stock=stock,
            low_stock_locations=low_stock,
        ))

    return rows


@router.get("/", response_model=List[InventoryResponse])
def list_inventory(
    location_id: Optional[int] = None,
    product_id: Optional[int] = None,
    db: Session = Depends(get_db),
):
    q = db.query(Inventory).options(
        joinedload(Inventory.product).joinedload(Product.category),
        joinedload(Inventory.location),
    )
    if location_id:
        q = q.filter(Inventory.location_id == location_id)
    if product_id:
        q = q.filter(Inventory.product_id == product_id)
    return q.all()


@router.patch("/{inventory_id}", response_model=InventoryResponse)
def set_quantity(inventory_id: int, payload: InventoryUpdate, db: Session = Depends(get_db)):
    """Directly set an absolute quantity value (double-click to edit)."""
    record = db.query(Inventory).options(
        joinedload(Inventory.product).joinedload(Product.category),
        joinedload(Inventory.location),
    ).filter(Inventory.id == inventory_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Inventory record not found")
    if payload.quantity < 0:
        raise HTTPException(status_code=400, detail="Quantity cannot be negative")
    record.quantity = payload.quantity
    record.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(record)
    return record


@router.post("/adjust", response_model=dict)
def adjust_by_product_location(
    product_id: int,
    location_id: int,
    payload: InventoryAdjust,
    db: Session = Depends(get_db),
):
    """
    Apply a signed delta (+/-) to a product-location quantity.
    Used by the inline + / - buttons in StockTable.
    Returns the new quantity.
    """
    record = _ensure_inventory(product_id, location_id, db)
    new_qty = record.quantity + payload.delta
    if new_qty < 0:
        raise HTTPException(status_code=400, detail="Stock cannot go below 0")
    record.quantity = new_qty
    record.updated_at = datetime.utcnow()
    db.commit()
    return {"product_id": product_id, "location_id": location_id, "new_quantity": new_qty}


@router.post("/ensure-all", status_code=200)
def ensure_all_inventory(db: Session = Depends(get_db)):
    """Create missing inventory records for all (product, location) pairs."""
    products = db.query(Product).all()
    locations = db.query(Location).all()
    created = 0
    for p in products:
        for loc in locations:
            existing = db.query(Inventory).filter(
                Inventory.product_id == p.id,
                Inventory.location_id == loc.id,
            ).first()
            if not existing:
                db.add(Inventory(product_id=p.id, location_id=loc.id, quantity=0))
                created += 1
    db.commit()
    return {"created": created, "message": f"Ensured {created} new inventory records"}
