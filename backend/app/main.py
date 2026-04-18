"""
main.py — FastAPI application entry point.

Startup:
  - Creates all DB tables on first run
  - Seeds default locations (Branch 1/2/3, Warehouse) and categories if empty
  - Mounts all routers under /api/v1
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import engine, SessionLocal, Base
from .models import Location, Category, LocationType
from .routers import locations, categories, products, inventory, transactions, upload

# ── App ────────────────────────────────────────────────────────────────────────
app = FastAPI(
    title="Stock & Inventory Management API",
    description="Sanitary Showroom — 3 Branches + 1 Warehouse",
    version="1.0.0",
)

# ── CORS (allow the Next.js dev server) ───────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routers ────────────────────────────────────────────────────────────────────
PREFIX = "/api/v1"
app.include_router(locations.router, prefix=PREFIX)
app.include_router(categories.router, prefix=PREFIX)
app.include_router(products.router, prefix=PREFIX)
app.include_router(inventory.router, prefix=PREFIX)
app.include_router(transactions.router, prefix=PREFIX)
app.include_router(upload.router, prefix=PREFIX)


# ── Seed Data (runs on import to avoid WSGI lifespan deadlocks) ───────────────
DEFAULT_LOCATIONS = [
    {"name": "Branch 1",  "type": LocationType.branch,    "color_hex": "#6366f1"},
    {"name": "Branch 2",  "type": LocationType.branch,    "color_hex": "#06b6d4"},
    {"name": "Branch 3",  "type": LocationType.branch,    "color_hex": "#10b981"},
    {"name": "Warehouse", "type": LocationType.warehouse, "color_hex": "#f59e0b"},
]

DEFAULT_CATEGORIES = [
    {"name": "Pipes",         "icon": "🔧", "color_hex": "#ef4444"},
    {"name": "Taps & Valves", "icon": "🚿", "color_hex": "#3b82f6"},
    {"name": "Fittings",      "icon": "⚙️",  "color_hex": "#8b5cf6"},
    {"name": "Basins",        "icon": "🪣", "color_hex": "#06b6d4"},
    {"name": "Sanitary Ware", "icon": "🚽", "color_hex": "#f97316"},
    {"name": "Tiles",         "icon": "🔲", "color_hex": "#10b981"},
    {"name": "Accessories",   "icon": "🛁", "color_hex": "#ec4899"},
]

# Create tables and seed defaults instantly during server boot (fixes PythonAnywhere Harakiri)
try:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    # Seed locations
    if db.query(Location).count() == 0:
        for data in DEFAULT_LOCATIONS:
            db.add(Location(**data))
        db.commit()

    # Seed categories
    if db.query(Category).count() == 0:
        for data in DEFAULT_CATEGORIES:
            db.add(Category(**data))
        db.commit()
    db.close()
except Exception as e:
    print("Database init skipped or failed:", e)


@app.get("/")
def root():
    return {"message": "Stock & Inventory API is running 🚀", "docs": "/docs"}


@app.get("/health")
def health():
    return {"status": "ok"}
