"""
database.py — SQLAlchemy engine, session factory, and Base.

Supports both SQLite (default, zero-setup) and PostgreSQL.
Set USE_SQLITE=false and DATABASE_URL=postgresql://... in your .env
to switch to PostgreSQL.
"""

import os
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from dotenv import load_dotenv

load_dotenv()

USE_SQLITE = os.getenv("USE_SQLITE", "true").lower() == "true"

if USE_SQLITE:
    # SQLite: stored in the backend folder, zero configuration required
    DATABASE_URL = "sqlite:///./stock.db"
    engine = create_engine(
        DATABASE_URL, connect_args={"check_same_thread": False}
    )
else:
    DATABASE_URL = os.getenv(
        "DATABASE_URL", "postgresql://user:password@localhost/stock_db"
    )
    engine = create_engine(DATABASE_URL)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    """FastAPI dependency: yields a DB session and closes it after use."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
