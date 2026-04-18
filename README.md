# StockMaster — Sanitary Showroom Inventory Management System

> **Ultra-premium, multi-branch stock management with frictionless 2-second updates.**

---

## 🚀 Quick Start (3 Steps)

### Step 1 — Install Python Dependencies

Open a Command Prompt and run:

```cmd
cd d:\stock\backend
pip install -r requirements.txt
```

### Step 2 — Start the Backend

Double-click **`start_backend.bat`** (or run in terminal):

```cmd
d:\stock\start_backend.bat
```

You should see:
```
INFO: Uvicorn running on http://0.0.0.0:8000
```

The first run will:
- Create `backend/stock.db` (SQLite database)
- Seed **4 locations**: Branch 1, Branch 2, Branch 3, Warehouse
- Seed **7 categories**: Pipes, Taps & Valves, Fittings, Basins, Sanitary Ware, Tiles, Accessories

### Step 3 — Open the Frontend

Double-click **`open_frontend.bat`** (or open `frontend/index.html` in your browser).

> 🎉 The app is now running at `frontend/index.html` talking to `http://localhost:8000`

---

## 📁 Project Structure

```
d:\stock\
├── backend\
│   ├── app\
│   │   ├── main.py          ← FastAPI entry point (startup + CORS + routers)
│   │   ├── database.py      ← SQLAlchemy engine (SQLite default)
│   │   ├── models.py        ← ORM: Location, Category, Product, Inventory, Transaction
│   │   ├── schemas.py       ← Pydantic schemas
│   │   └── routers\
│   │       ├── locations.py ← GET/POST/PATCH/DELETE /api/v1/locations
│   │       ├── categories.py← GET/POST/PATCH/DELETE /api/v1/categories
│   │       ├── products.py  ← GET/POST/PATCH/DELETE /api/v1/products
│   │       ├── inventory.py ← GET /table, PATCH qty, POST adjust
│   │       ├── transactions.py← POST/GET transactions, today summary
│   │       └── upload.py    ← POST /preview (dry-run) + /commit
│   ├── .env                 ← USE_SQLITE=true (auto-created)
│   ├── .env.example
│   ├── requirements.txt
│   └── stock.db             ← SQLite file (auto-created on first run)
│
├── frontend\
│   ├── index.html           ← Entry point (open in browser)
│   ├── style.css            ← Full design system (dark/light mode)
│   └── app.js               ← React 18 app (all components)
│
├── sample_data.csv          ← 23 sample products for demo import
├── start_backend.bat        ← One-click backend launcher
└── open_frontend.bat        ← One-click frontend opener
```

---

## 🎨 UI Features

| Feature | How to Use |
|---|---|
| **Dark / Light Mode** | Click the toggle at the bottom of the sidebar |
| **Location Filter** | Click a location pill in the top bar |
| **Inline Stock Edit** | Click `+` or `−` on any qty cell, or **double-click** to type a number |
| **Log IN/OUT** | Click the **purple `+` FAB button** (bottom right) or "Log Transaction" |
| **Filter by Category** | Use the category tabs above the stock table |
| **Search Products** | Type in the search box |
| **Bulk Import** | Go to **Bulk Upload** → drag a CSV → review preview → click Import |

---

## 📊 API Endpoints

Full interactive docs: **http://localhost:8000/docs**

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/inventory/table` | Pivoted stock table (all locations) |
| POST | `/api/v1/inventory/adjust` | Inline +/- delta update |
| GET | `/api/v1/transactions` | Ledger with filters |
| POST | `/api/v1/transactions` | Log IN/OUT (auto-updates stock) |
| GET | `/api/v1/transactions/summary/today` | Dashboard KPIs |
| POST | `/api/v1/upload/preview` | CSV dry-run validation |
| POST | `/api/v1/upload/commit` | CSV commit to DB |

---

## 📄 CSV Import Format

Use `sample_data.csv` as a template:

```csv
product_name,sku,category,unit,location,quantity,min_stock_level
PVC Pipe 1 inch,PIPE-001,Pipes,pcs,Branch 1,50,10
Basin Mixer Tap,TAP-001,Taps & Valves,pcs,Warehouse,120,15
```

**Rules:**
- `category` must match exactly: `Pipes` | `Taps & Valves` | `Fittings` | `Basins` | `Sanitary Ware` | `Tiles` | `Accessories`
- `location` must match exactly: `Branch 1` | `Branch 2` | `Branch 3` | `Warehouse`
- `min_stock_level` is optional (defaults to 5 if omitted)

---

## 🗄️ Switching to PostgreSQL

1. Install PostgreSQL and create a database named `stock_db`
2. Edit `backend/.env`:
```env
USE_SQLITE=false
DATABASE_URL=postgresql://your_user:your_password@localhost/stock_db
```
3. Restart the backend — tables are created automatically.

---

## ⚙️ Requirements

- **Python 3.10+** — [python.org](https://python.org)
- **pip** — included with Python
- **Internet connection** on first open (to load React & Google Fonts from CDN)
- Any modern browser (Chrome, Edge, Firefox)

---

*Built with ❤️ — FastAPI + SQLAlchemy + React 18 + Vanilla CSS*
