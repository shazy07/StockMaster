"""
models.py — SQLAlchemy ORM models.

Tables:
  - locations   : Branch 1/2/3 + Warehouse
  - categories  : Product groupings (Pipes, Taps, Fittings, etc.)
  - products    : Master product list
  - inventory   : Stock level per (product, location) pair
  - transactions: Every IN/OUT movement for the daily ledger
"""

from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Float, DateTime, Enum as SAEnum,
    ForeignKey, UniqueConstraint, Text
)
from sqlalchemy.orm import relationship
import enum

from .database import Base


class LocationType(str, enum.Enum):
    branch = "branch"
    warehouse = "warehouse"


class TransactionType(str, enum.Enum):
    IN = "IN"
    OUT = "OUT"


# ─────────────────────────────────────────────────────────────────────────────
class Location(Base):
    """Represents a physical location: Branch 1/2/3 or the Warehouse."""
    __tablename__ = "locations"

    id          = Column(Integer, primary_key=True, index=True)
    name        = Column(String(100), unique=True, nullable=False)   # e.g. "Branch 1"
    type        = Column(SAEnum(LocationType), nullable=False, default=LocationType.branch)
    description = Column(String(255), nullable=True)
    color_hex   = Column(String(7), default="#6366f1")               # UI badge color

    inventory    = relationship("Inventory", back_populates="location", cascade="all, delete")
    transactions = relationship("Transaction", back_populates="location", cascade="all, delete")


# ─────────────────────────────────────────────────────────────────────────────
class Category(Base):
    """Product category (e.g. Pipes, Taps, Fittings, Basins)."""
    __tablename__ = "categories"

    id        = Column(Integer, primary_key=True, index=True)
    name      = Column(String(100), unique=True, nullable=False)
    icon      = Column(String(50), default="📦")        # emoji icon for UI
    color_hex = Column(String(7), default="#8b5cf6")    # UI badge color

    products = relationship("Product", back_populates="category")


# ─────────────────────────────────────────────────────────────────────────────
class Product(Base):
    """Master product / SKU record."""
    __tablename__ = "products"

    id              = Column(Integer, primary_key=True, index=True)
    name            = Column(String(200), nullable=False)
    sku             = Column(String(100), unique=True, nullable=False)
    category_id     = Column(Integer, ForeignKey("categories.id"), nullable=False)
    unit            = Column(String(50), default="pcs")  # pieces, meters, kg, etc.
    min_stock_level = Column(Integer, default=5)          # low-stock threshold per location
    description     = Column(Text, nullable=True)
    created_at      = Column(DateTime, default=datetime.utcnow)

    category     = relationship("Category", back_populates="products")
    inventory    = relationship("Inventory", back_populates="product", cascade="all, delete")
    transactions = relationship("Transaction", back_populates="product", cascade="all, delete")


# ─────────────────────────────────────────────────────────────────────────────
class Inventory(Base):
    """
    Current stock level for a specific (product, location) pair.
    Each combination is unique — updated on every transaction.
    """
    __tablename__ = "inventory"
    __table_args__ = (
        UniqueConstraint("product_id", "location_id", name="uq_product_location"),
    )

    id          = Column(Integer, primary_key=True, index=True)
    product_id  = Column(Integer, ForeignKey("products.id"), nullable=False)
    location_id = Column(Integer, ForeignKey("locations.id"), nullable=False)
    quantity    = Column(Float, default=0.0, nullable=False)
    updated_at  = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    product  = relationship("Product", back_populates="inventory")
    location = relationship("Location", back_populates="inventory")


# ─────────────────────────────────────────────────────────────────────────────
class Transaction(Base):
    """
    Every stock movement (IN = purchase/receipt, OUT = sale/transfer).
    Each transaction adjusts the corresponding Inventory row.
    """
    __tablename__ = "transactions"

    id          = Column(Integer, primary_key=True, index=True)
    product_id  = Column(Integer, ForeignKey("products.id"), nullable=False)
    location_id = Column(Integer, ForeignKey("locations.id"), nullable=False)
    type        = Column(SAEnum(TransactionType), nullable=False)   # IN or OUT
    quantity    = Column(Float, nullable=False)
    bill_ref    = Column(String(100), nullable=True)    # bill / invoice reference
    note        = Column(Text, nullable=True)
    created_at  = Column(DateTime, default=datetime.utcnow)

    product  = relationship("Product", back_populates="transactions")
    location = relationship("Location", back_populates="transactions")
