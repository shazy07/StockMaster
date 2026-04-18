"""
schemas.py — Pydantic v2 request/response schemas for every model.
"""

from __future__ import annotations
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, ConfigDict
from .models import LocationType, TransactionType


# ── Helpers ───────────────────────────────────────────────────────────────────
class OrmBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ── Location ──────────────────────────────────────────────────────────────────
class LocationCreate(BaseModel):
    name: str
    type: LocationType = LocationType.branch
    description: Optional[str] = None
    color_hex: str = "#6366f1"

class LocationUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    color_hex: Optional[str] = None

class LocationResponse(OrmBase):
    id: int
    name: str
    type: LocationType
    description: Optional[str]
    color_hex: str


# ── Category ──────────────────────────────────────────────────────────────────
class CategoryCreate(BaseModel):
    name: str
    icon: str = "📦"
    color_hex: str = "#8b5cf6"

class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    icon: Optional[str] = None
    color_hex: Optional[str] = None

class CategoryResponse(OrmBase):
    id: int
    name: str
    icon: str
    color_hex: str


# ── Product ───────────────────────────────────────────────────────────────────
class ProductCreate(BaseModel):
    name: str
    sku: str
    category_id: int
    unit: str = "pcs"
    min_stock_level: int = 5
    description: Optional[str] = None

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    sku: Optional[str] = None
    category_id: Optional[int] = None
    unit: Optional[str] = None
    min_stock_level: Optional[int] = None
    description: Optional[str] = None

class ProductResponse(OrmBase):
    id: int
    name: str
    sku: str
    category_id: int
    category: CategoryResponse
    unit: str
    min_stock_level: int
    description: Optional[str]
    created_at: datetime


# ── Inventory ─────────────────────────────────────────────────────────────────
class InventoryUpdate(BaseModel):
    quantity: float

class InventoryAdjust(BaseModel):
    """For inline +/- adjustments: delta can be negative (OUT) or positive (IN)."""
    delta: float

class InventoryResponse(OrmBase):
    id: int
    product_id: int
    location_id: int
    quantity: float
    updated_at: Optional[datetime]
    product: ProductResponse
    location: LocationResponse

class InventoryRow(OrmBase):
    """Flattened row for the stock table — one row per product."""
    product_id: int
    product_name: str
    sku: str
    category: str
    category_icon: str
    unit: str
    min_stock_level: int
    # quantity keyed by location name
    stock: dict  # e.g. {"Branch 1": 10, "Branch 2": 5, "Warehouse": 100}
    low_stock_locations: List[str]  # locations where qty < min_stock_level


# ── Transaction ───────────────────────────────────────────────────────────────
class TransactionCreate(BaseModel):
    product_id: int
    location_id: int
    type: TransactionType
    quantity: float
    bill_ref: Optional[str] = None
    note: Optional[str] = None

class TransactionResponse(OrmBase):
    id: int
    product_id: int
    location_id: int
    type: TransactionType
    quantity: float
    bill_ref: Optional[str]
    note: Optional[str]
    created_at: datetime
    product: ProductResponse
    location: LocationResponse


# ── CSV Upload ────────────────────────────────────────────────────────────────
class CsvRowPreview(BaseModel):
    row_index: int
    product_name: str
    sku: str
    category: str
    unit: str
    location: str
    quantity: float
    status: str         # "ok" | "error" | "warning"
    message: str = ""   # error/warning detail

class CsvUploadPreview(BaseModel):
    total_rows: int
    ok_count: int
    error_count: int
    warning_count: int
    rows: List[CsvRowPreview]

class CsvUploadResult(BaseModel):
    committed: int
    skipped: int
    errors: List[str]
