"""
transactions.py — End-of-Day ledger: log IN/OUT movements.

Each transaction automatically adjusts the corresponding inventory row.
"""

from datetime import datetime, date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from typing import Optional, List

from ..database import get_db
from ..models import Transaction, Inventory, Product
from ..schemas import TransactionCreate, TransactionResponse
from ..models import TransactionType

router = APIRouter(prefix="/transactions", tags=["Transactions"])


def _get_or_create_inventory(product_id: int, location_id: int, db: Session) -> Inventory:
    record = db.query(Inventory).filter(
        Inventory.product_id == product_id,
        Inventory.location_id == location_id,
    ).first()
    if not record:
        record = Inventory(product_id=product_id, location_id=location_id, quantity=0)
        db.add(record)
        db.flush()
    return record


@router.get("/", response_model=List[TransactionResponse])
def list_transactions(
    location_id: Optional[int] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    transaction_type: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
):
    """Retrieve transactions with optional filters for the daily ledger view."""
    q = db.query(Transaction).options(
        joinedload(Transaction.product).joinedload(Product.category),
        joinedload(Transaction.location),
    )
    if location_id:
        q = q.filter(Transaction.location_id == location_id)
    if transaction_type:
        q = q.filter(Transaction.type == transaction_type.upper())
    if date_from:
        q = q.filter(Transaction.created_at >= datetime.combine(date_from, datetime.min.time()))
    if date_to:
        q = q.filter(Transaction.created_at <= datetime.combine(date_to, datetime.max.time()))
    return q.order_by(Transaction.created_at.desc()).offset(skip).limit(limit).all()


@router.post("/", response_model=TransactionResponse, status_code=201)
def create_transaction(payload: TransactionCreate, db: Session = Depends(get_db)):
    """
    Log a stock movement and automatically update inventory.
    - IN : increases stock
    - OUT: decreases stock (validates that sufficient stock exists)
    """
    # Validate product and location exist
    product = db.query(Product).filter(Product.id == payload.product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    inventory = _get_or_create_inventory(payload.product_id, payload.location_id, db)

    if payload.type == TransactionType.OUT:
        if inventory.quantity < payload.quantity:
            raise HTTPException(
                status_code=400,
                detail=f"Insufficient stock. Available: {inventory.quantity}, Requested: {payload.quantity}"
            )
        inventory.quantity -= payload.quantity
    else:  # IN
        inventory.quantity += payload.quantity

    inventory.updated_at = datetime.utcnow()

    txn = Transaction(**payload.model_dump())
    db.add(txn)
    db.commit()
    db.refresh(txn)

    return db.query(Transaction).options(
        joinedload(Transaction.product).joinedload(Product.category),
        joinedload(Transaction.location),
    ).filter(Transaction.id == txn.id).first()


@router.get("/summary/today", response_model=dict)
def today_summary(db: Session = Depends(get_db)):
    """KPI: total IN and OUT quantities logged today."""
    today_start = datetime.combine(date.today(), datetime.min.time())
    today_end = datetime.combine(date.today(), datetime.max.time())

    txns = db.query(Transaction).filter(
        Transaction.created_at.between(today_start, today_end)
    ).all()

    total_in = sum(t.quantity for t in txns if t.type == TransactionType.IN)
    total_out = sum(t.quantity for t in txns if t.type == TransactionType.OUT)

    return {
        "date": str(date.today()),
        "total_in": total_in,
        "total_out": total_out,
        "transaction_count": len(txns),
    }


@router.delete("/{txn_id}", status_code=204)
def delete_transaction(txn_id: int, db: Session = Depends(get_db)):
    """Delete a transaction (does NOT reverse inventory — use with care)."""
    txn = db.query(Transaction).filter(Transaction.id == txn_id).first()
    if not txn:
        raise HTTPException(status_code=404, detail="Transaction not found")
    db.delete(txn)
    db.commit()
