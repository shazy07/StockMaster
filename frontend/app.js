/**
 * app.js — Full Stock & Inventory Management App
 * React 18 via CDN, no build step required.
 *
 * Architecture:
 *   - API_BASE: points to the FastAPI backend at :8000
 *   - All state managed with useState/useEffect hooks
 *   - Pages: Dashboard | Inventory | Transactions | Upload
 *   - Components: Sidebar, Topbar, StatsCard, StockTable,
 *                 TransactionModal, CsvUploader, ToastContainer
 */

const { useState, useEffect, useRef, useCallback } = React;

// ─────────────────────────────────────────────────────────────────────────────
// CONFIG
// ─────────────────────────────────────────────────────────────────────────────
const API_BASE = "http://localhost:8000/api/v1";

// ─────────────────────────────────────────────────────────────────────────────
// API CLIENT
// ─────────────────────────────────────────────────────────────────────────────
const api = {
  get:    (url)       => fetch(API_BASE + url).then(r => r.json()),
  post:   (url, body) => fetch(API_BASE + url, { method:'POST',   headers:{'Content-Type':'application/json'}, body: JSON.stringify(body) }).then(r => r.json()),
  patch:  (url, body) => fetch(API_BASE + url, { method:'PATCH',  headers:{'Content-Type':'application/json'}, body: JSON.stringify(body) }).then(r => r.json()),
  delete: (url)       => fetch(API_BASE + url, { method:'DELETE' }),
  upload: (url, formData) => fetch(API_BASE + url, { method:'POST', body: formData }).then(r => r.json()),
};

// ─────────────────────────────────────────────────────────────────────────────
// TOAST HOOK
// ─────────────────────────────────────────────────────────────────────────────
function useToast() {
  const [toasts, setToasts] = useState([]);
  const show = useCallback((msg, type='success') => {
    const id = Date.now();
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 2600);
  }, []);
  return { toasts, show };
}

// ─────────────────────────────────────────────────────────────────────────────
// TOAST CONTAINER
// ─────────────────────────────────────────────────────────────────────────────
function ToastContainer({ toasts }) {
  return React.createElement('div', { className: 'toast-container' },
    toasts.map(t =>
      React.createElement('div', { key: t.id, className: `toast toast-${t.type}` },
        React.createElement('span', null, t.type === 'success' ? '✅' : t.type === 'error' ? '❌' : 'ℹ️'),
        t.msg
      )
    )
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SIDEBAR
// ─────────────────────────────────────────────────────────────────────────────
const NAV = [
  { id:'dashboard',    icon:'📊', label:'Dashboard'  },
  { id:'inventory',    icon:'📦', label:'Inventory'  },
  { id:'transactions', icon:'📋', label:'Ledger'     },
  { id:'upload',       icon:'⬆️',  label:'Bulk Upload'},
];

function Sidebar({ page, setPage, theme, toggleTheme, lowStockCount }) {
  return React.createElement('aside', { className: 'sidebar' },
    // Logo
    React.createElement('div', { className: 'sidebar-logo' },
      React.createElement('div', { className: 'logo-icon' }, '🏷️'),
      React.createElement('div', null,
        React.createElement('div', { className: 'logo-text' }, 'StockMaster'),
        React.createElement('div', { className: 'logo-sub' }, 'Sanitary Showroom'),
      )
    ),

    // Nav
    React.createElement('div', { className: 'nav-section' },
      React.createElement('div', { className: 'nav-label' }, 'Main Menu'),
      NAV.map(n =>
        React.createElement('div', {
          key: n.id,
          className: `nav-item${page===n.id?' active':''}`,
          onClick: () => setPage(n.id),
        },
          React.createElement('span', { className: 'nav-icon' }, n.icon),
          n.label,
          n.id==='inventory' && lowStockCount > 0 &&
            React.createElement('span', { className: 'nav-badge' }, lowStockCount)
        )
      )
    ),

    // Footer / theme toggle
    React.createElement('div', { className: 'sidebar-footer' },
      React.createElement('div', { className: 'theme-toggle' },
        React.createElement('span', null, theme==='dark' ? '🌙 Dark Mode' : '☀️ Light Mode'),
        React.createElement('div', {
          className: `toggle-switch${theme==='light'?' on':''}`,
          onClick: toggleTheme,
        },
          React.createElement('div', { className: 'toggle-knob' })
        )
      )
    )
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TOPBAR
// ─────────────────────────────────────────────────────────────────────────────
const PAGE_META = {
  dashboard:    { title: 'Dashboard',     sub: 'Overview of all locations' },
  inventory:    { title: 'Inventory',     sub: 'Live stock levels across all branches' },
  transactions: { title: 'Daily Ledger',  sub: 'Log IN/OUT transactions' },
  upload:       { title: 'Bulk Upload',   sub: 'Import stock via CSV or Excel' },
};

function Topbar({ page, locations, activeLocation, setActiveLocation }) {
  const meta = PAGE_META[page] || {};
  return React.createElement('header', { className: 'topbar' },
    React.createElement('div', null,
      React.createElement('div', { className: 'topbar-title' }, meta.title),
      React.createElement('div', { className: 'topbar-subtitle' }, meta.sub),
    ),
    React.createElement('div', { style:{ display:'flex', gap:8, alignItems:'center' } },
      React.createElement('div', {
        className: `location-pill${activeLocation===null?' active':''}`,
        onClick: () => setActiveLocation(null),
      },
        React.createElement('span', { className: 'location-dot', style:{ background:'#6366f1' } }),
        'All'
      ),
      locations.map(loc =>
        React.createElement('div', {
          key: loc.id,
          className: `location-pill${activeLocation===loc.id?' active':''}`,
          onClick: () => setActiveLocation(loc.id),
        },
          React.createElement('span', { className: 'location-dot', style:{ background: loc.color_hex } }),
          loc.name
        )
      )
    )
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// STAT CARD
// ─────────────────────────────────────────────────────────────────────────────
function StatCard({ label, value, color, icon, sub }) {
  return React.createElement('div', { className: `stat-card ${color}` },
    React.createElement('div', { className: 'stat-icon' }, icon),
    React.createElement('div', { className: 'stat-label' }, label),
    React.createElement('div', { className: `stat-value ${color}` }, value),
    React.createElement('div', { className: 'stat-delta' }, sub),
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// DASHBOARD PAGE
// ─────────────────────────────────────────────────────────────────────────────
function DashboardPage({ locations, showToast }) {
  const [summary, setSummary]         = useState({ total_in:0, total_out:0, transaction_count:0 });
  const [lowStock, setLowStock]       = useState([]);
  const [recentTxns, setRecentTxns]   = useState([]);
  const [products, setProducts]       = useState([]);
  const [loading, setLoading]         = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/transactions/summary/today'),
      api.get('/inventory/table'),
      api.get('/transactions?limit=8'),
      api.get('/products'),
    ]).then(([summ, tbl, txns, prods]) => {
      setSummary(summ);
      const low = tbl.filter(r => r.low_stock_locations.length > 0);
      setLowStock(low);
      setRecentTxns(txns);
      setProducts(prods);
      setLoading(false);
    });
  }, []);

  if (loading)
    return React.createElement('div', { className: 'page-content empty-state' },
      React.createElement('div', { className: 'empty-icon' }, '⏳'),
      React.createElement('h3', null, 'Loading dashboard…')
    );

  return React.createElement('div', { className: 'page-content' },
    React.createElement('div', { className: 'page-header' },
      React.createElement('h1', null, 'Dashboard'),
      React.createElement('p', null, `Welcome back — ${new Date().toLocaleDateString('en-PK', { weekday:'long', year:'numeric', month:'long', day:'numeric' })}`)
    ),

    // Stats
    React.createElement('div', { className: 'stats-grid' },
      React.createElement(StatCard, { label:'Total Products', value: products.length,          color:'indigo', icon:'📦', sub:'in master catalog' }),
      React.createElement(StatCard, { label:'Today IN',       value: summary.total_in,         color:'green',  icon:'⬆️',  sub:'units received today' }),
      React.createElement(StatCard, { label:'Today OUT',      value: summary.total_out,        color:'cyan',   icon:'⬇️',  sub:'units dispatched today' }),
      React.createElement(StatCard, { label:'Low Stock',      value: lowStock.length,          color:'red',    icon:'⚠️',  sub:'products need restocking' }),
    ),

    // Two columns: low stock + recent txns
    React.createElement('div', { className: 'grid-2' },
      // Low stock
      React.createElement('div', { className: 'card' },
        React.createElement('div', { className: 'card-header' },
          React.createElement('div', null,
            React.createElement('div', { className: 'card-title' }, '⚠️ Low Stock Alerts'),
            React.createElement('div', { className: 'card-subtitle' }, `${lowStock.length} products below threshold`),
          )
        ),
        lowStock.length === 0
          ? React.createElement('div', { className: 'empty-state', style:{ padding:'24px' } },
              React.createElement('div', { className: 'empty-icon' }, '✅'),
              React.createElement('h3', null, 'All stock levels healthy!')
            )
          : React.createElement('div', { className: 'alert-list' },
              lowStock.slice(0,8).map(item =>
                React.createElement('div', { key: item.product_id, className: 'alert-item' },
                  React.createElement('div', { className: 'alert-dot' }),
                  React.createElement('div', { style:{ flex:1 } },
                    React.createElement('div', { className: 'alert-product' }, item.product_name),
                    React.createElement('div', { className: 'alert-locs' }, `Low at: ${item.low_stock_locations.join(', ')}`),
                  ),
                  React.createElement('span', { className: 'badge badge-low' }, '🔴 Low'),
                )
              )
            )
      ),

      // Recent transactions
      React.createElement('div', { className: 'card' },
        React.createElement('div', { className: 'card-header' },
          React.createElement('div', null,
            React.createElement('div', { className: 'card-title' }, '📋 Recent Transactions'),
            React.createElement('div', { className: 'card-subtitle' }, `${summary.transaction_count} transactions today`)
          )
        ),
        recentTxns.length === 0
          ? React.createElement('div', { className: 'empty-state', style:{ padding:'24px' } },
              React.createElement('div', { className: 'empty-icon' }, '📭'),
              React.createElement('h3', null, 'No transactions yet today')
            )
          : React.createElement('div', null,
              recentTxns.map(txn =>
                React.createElement('div', { key: txn.id, className: 'txn-item' },
                  React.createElement('span', { className: `txn-type-badge txn-${txn.type.toLowerCase()}` }, txn.type),
                  React.createElement('div', { style:{ flex:1 } },
                    React.createElement('div', { className: 'txn-product' }, txn.product?.name || '—'),
                    React.createElement('div', { className: 'txn-meta' },
                      `${txn.location?.name} • ${txn.bill_ref || 'No bill ref'} • ${new Date(txn.created_at).toLocaleTimeString()}`
                    ),
                  ),
                  React.createElement('div', { className: 'txn-qty', style:{ color: txn.type==='IN'?'var(--success)':'var(--danger)' } },
                    `${txn.type==='IN'?'+':'−'}${txn.quantity}`
                  )
                )
              )
            )
      )
    )
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// QUANTITY CELL (inline editable)
// ─────────────────────────────────────────────────────────────────────────────
function QtyCell({ productId, locationId, locationName, qty, minLevel, onUpdate }) {
  const [editing, setEditing]     = useState(false);
  const [value,   setValue]       = useState(qty);
  const [loading, setLoading]     = useState(false);
  const debounceRef               = useRef(null);
  const inputRef                  = useRef(null);

  useEffect(() => { setValue(qty); }, [qty]);

  const applyDelta = async (delta) => {
    const newQty = value + delta;
    if (newQty < 0) return;
    setValue(newQty);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.post(`/inventory/adjust?product_id=${productId}&location_id=${locationId}`, { delta });
        if (res.new_quantity !== undefined) onUpdate(productId, locationId, res.new_quantity);
      } finally { setLoading(false); }
    }, 500);
  };

  const commitEdit = async () => {
    setEditing(false);
    const numVal = parseFloat(value);
    if (isNaN(numVal) || numVal < 0) { setValue(qty); return; }
    setLoading(true);
    try {
      // Find inventory id via the adjust endpoint
      const res = await api.post(`/inventory/adjust?product_id=${productId}&location_id=${locationId}`, { delta: numVal - qty });
      if (res.new_quantity !== undefined) onUpdate(productId, locationId, res.new_quantity);
    } finally { setLoading(false); }
  };

  const isLow = value < minLevel;

  return React.createElement('div', { className: 'qty-cell' },
    React.createElement('button', {
      className: 'qty-btn',
      onClick: () => applyDelta(-1),
      disabled: value <= 0 || loading,
      title: 'Decrease by 1',
    }, '−'),

    editing
      ? React.createElement('input', {
          ref: inputRef,
          className: 'qty-input',
          type: 'number', min: 0,
          value: value,
          onChange: e => setValue(e.target.value),
          onBlur: commitEdit,
          onKeyDown: e => { if (e.key === 'Enter') commitEdit(); if (e.key === 'Escape') { setEditing(false); setValue(qty); } },
          autoFocus: true,
        })
      : React.createElement('span', {
          className: `qty-display ${isLow ? 'qty-low' : 'qty-ok'}`,
          title: 'Double-click to edit',
          onDoubleClick: () => { setEditing(true); },
        },
          loading
            ? React.createElement('span', { className: 'spinner' })
            : value
        ),

    React.createElement('button', {
      className: 'qty-btn',
      onClick: () => applyDelta(1),
      disabled: loading,
      title: 'Increase by 1',
    }, '+')
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// INVENTORY (STOCK TABLE) PAGE
// ─────────────────────────────────────────────────────────────────────────────
function InventoryPage({ locations, showToast }) {
  const [rows,       setRows]       = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeCat,  setActiveCat]  = useState(null);
  const [search,     setSearch]     = useState('');
  const [loading,    setLoading]    = useState(true);
  const searchRef                   = useRef(null);

  const fetchTable = useCallback(async () => {
    setLoading(true);
    let url = '/inventory/table?';
    if (activeCat) url += `category_id=${activeCat}&`;
    if (search)    url += `search=${encodeURIComponent(search)}&`;
    const data = await api.get(url);
    setRows(Array.isArray(data) ? data : []);
    setLoading(false);
  }, [activeCat, search]);

  useEffect(() => {
    api.get('/categories').then(setCategories);
  }, []);

  useEffect(() => {
    const timer = setTimeout(fetchTable, 300);
    return () => clearTimeout(timer);
  }, [fetchTable]);

  const handleUpdate = useCallback((productId, locationId, newQty) => {
    setRows(prev => prev.map(row => {
      if (row.product_id !== productId) return row;
      const locName = locations.find(l => l.id === locationId)?.name;
      if (!locName) return row;
      return { ...row, stock: { ...row.stock, [locName]: newQty } };
    }));
    showToast(`Stock updated ✓`, 'success');
  }, [locations, showToast]);

  const lowCount = rows.filter(r => r.low_stock_locations.length > 0).length;

  return React.createElement('div', { className: 'page-content' },
    React.createElement('div', { className: 'page-header' },
      React.createElement('h1', null, '📦 Inventory'),
      React.createElement('p', null, loading ? 'Loading…' : `${rows.length} products • ${lowCount} low stock`)
    ),
    React.createElement('div', { className: 'card' },
      // Toolbar
      React.createElement('div', { className: 'table-toolbar' },
        React.createElement('div', { className: 'search-wrap' },
          React.createElement('span', { className: 'search-icon' }, '🔍'),
          React.createElement('input', {
            ref: searchRef,
            className: 'search-input',
            placeholder: 'Search products, SKU…',
            value: search,
            onChange: e => setSearch(e.target.value),
          })
        ),
        React.createElement('div', { className: 'category-tabs' },
          React.createElement('div', {
            className: `cat-tab${activeCat===null?' active':''}`,
            onClick: () => setActiveCat(null),
          }, 'All'),
          categories.map(c =>
            React.createElement('div', {
              key: c.id,
              className: `cat-tab${activeCat===c.id?' active':''}`,
              onClick: () => setActiveCat(c.id),
            }, `${c.icon} ${c.name}`)
          )
        )
      ),

      // Table
      React.createElement('div', { className: 'table-wrap' },
        React.createElement('table', null,
          React.createElement('thead', null,
            React.createElement('tr', null,
              React.createElement('th', null, 'Product'),
              React.createElement('th', null, 'SKU'),
              React.createElement('th', null, 'Category'),
              React.createElement('th', null, 'Unit'),
              ...locations.map(loc =>
                React.createElement('th', { key: loc.id, style:{ textAlign:'center', color: loc.color_hex } },
                  loc.name
                )
              ),
              React.createElement('th', null, 'Status'),
            )
          ),
          React.createElement('tbody', null,
            loading
              ? React.createElement('tr', null,
                  React.createElement('td', { colSpan: 6 + locations.length, style:{ textAlign:'center', padding:'40px', color:'var(--text-muted)' } }, '⏳ Loading…')
                )
              : rows.length === 0
              ? React.createElement('tr', null,
                  React.createElement('td', { colSpan: 6 + locations.length },
                    React.createElement('div', { className: 'empty-state' },
                      React.createElement('div', { className: 'empty-icon' }, '📭'),
                      React.createElement('h3', null, 'No products found'),
                      React.createElement('p', null, 'Try adjusting your search or category filter.'),
                    )
                  )
                )
              : rows.map(row =>
                  React.createElement('tr', { key: row.product_id },
                    React.createElement('td', null,
                      React.createElement('span', { style:{ fontWeight:600 } }, row.product_name)
                    ),
                    React.createElement('td', null,
                      React.createElement('code', { style:{ fontSize:11, color:'var(--text-muted)' } }, row.sku)
                    ),
                    React.createElement('td', null,
                      React.createElement('span', { className: 'badge-cat' }, `${row.category_icon} ${row.category}`)
                    ),
                    React.createElement('td', null,
                      React.createElement('span', { style:{ color:'var(--text-muted)', fontSize:12 } }, row.unit)
                    ),
                    ...locations.map(loc =>
                      React.createElement('td', { key: loc.id },
                        React.createElement(QtyCell, {
                          productId:    row.product_id,
                          locationId:   loc.id,
                          locationName: loc.name,
                          qty:          row.stock[loc.name] ?? 0,
                          minLevel:     row.min_stock_level,
                          onUpdate:     handleUpdate,
                        })
                      )
                    ),
                    React.createElement('td', null,
                      row.low_stock_locations.length > 0
                        ? React.createElement('span', { className: 'badge badge-low' }, '🔴 Low Stock')
                        : React.createElement('span', { className: 'badge badge-ok' }, '✅ Good')
                    ),
                  )
                )
          )
        )
      )
    )
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TRANSACTION MODAL (End-of-Day 3-step flow)
// ─────────────────────────────────────────────────────────────────────────────
function TransactionModal({ locations, onClose, onSaved, showToast }) {
  const [step,      setStep]      = useState(1);   // 1: location, 2: details, 3: confirm
  const [selLoc,    setSelLoc]    = useState(null);
  const [products,  setProducts]  = useState([]);
  const [form,      setForm]      = useState({ product_id:'', type:'IN', quantity:'', bill_ref:'', note:'' });
  const [saving,    setSaving]    = useState(false);

  useEffect(() => {
    api.get('/products').then(setProducts);
  }, []);

  const LOC_ICONS = { 'Branch 1':'🏪', 'Branch 2':'🏬', 'Branch 3':'🏢', 'Warehouse':'🏭' };

  const handleSave = async () => {
    if (!selLoc || !form.product_id || !form.quantity) return;
    setSaving(true);
    try {
      await api.post('/transactions', {
        product_id:  parseInt(form.product_id),
        location_id: selLoc.id,
        type:        form.type,
        quantity:    parseFloat(form.quantity),
        bill_ref:    form.bill_ref || null,
        note:        form.note || null,
      });
      showToast(`Transaction logged: ${form.type} ${form.quantity} units ✓`, 'success');
      onSaved();
      onClose();
    } catch (err) {
      showToast('Error saving transaction', 'error');
    } finally {
      setSaving(false);
    }
  };

  const selProduct = products.find(p => p.id === parseInt(form.product_id));

  return React.createElement('div', { className: 'modal-overlay', onClick: e => { if (e.target.className==='modal-overlay') onClose(); } },
    React.createElement('div', { className: 'modal' },
      // Header
      React.createElement('div', { className: 'modal-header' },
        React.createElement('div', { className: 'modal-title' },
          step===1 ? '📍 Select Location' : step===2 ? '📝 Transaction Details' : '✅ Confirm Transaction'
        ),
        React.createElement('button', { className: 'modal-close', onClick: onClose }, '×')
      ),

      // Step indicator
      React.createElement('div', { className: 'step-indicator' },
        [1,2,3].map(s =>
          React.createElement('div', { key:s, className: `step-dot${s<step?' done':s===step?' active':''}` })
        )
      ),

      // Step 1: Location
      step === 1 && React.createElement('div', null,
        React.createElement('div', { className: 'location-cards' },
          locations.map(loc =>
            React.createElement('div', {
              key: loc.id,
              className: `location-card${selLoc?.id===loc.id?' selected':''}`,
              onClick: () => { setSelLoc(loc); setStep(2); },
              style: selLoc?.id===loc.id ? { borderColor: loc.color_hex } : {},
            },
              React.createElement('div', { className: 'loc-icon' }, LOC_ICONS[loc.name] || '🏪'),
              loc.name
            )
          )
        )
      ),

      // Step 2: Details
      step === 2 && React.createElement('div', null,
        React.createElement('div', { style:{ marginBottom:16, padding:'10px 14px', background:'var(--bg-hover)', borderRadius:'var(--radius-sm)', fontSize:13 } },
          `📍 Location: `, React.createElement('strong', null, selLoc?.name)
        ),

        // IN / OUT toggle
        React.createElement('div', { className: 'form-group' },
          React.createElement('label', { className: 'form-label' }, 'Transaction Type'),
          React.createElement('div', { className: 'type-toggle' },
            React.createElement('button', {
              className: `type-btn in${form.type==='IN'?' selected':''}`,
              onClick: () => setForm(f=>({...f, type:'IN'})),
            }, '⬆️ Stock IN'),
            React.createElement('button', {
              className: `type-btn out${form.type==='OUT'?' selected':''}`,
              onClick: () => setForm(f=>({...f, type:'OUT'})),
            }, '⬇️ Stock OUT'),
          )
        ),

        React.createElement('div', { className: 'form-group' },
          React.createElement('label', { className: 'form-label' }, 'Product'),
          React.createElement('select', {
            className: 'form-select',
            value: form.product_id,
            onChange: e => setForm(f=>({...f, product_id: e.target.value})),
          },
            React.createElement('option', { value:'' }, '— Select a product —'),
            products.map(p =>
              React.createElement('option', { key:p.id, value:p.id }, `${p.name} (${p.sku})`)
            )
          )
        ),

        React.createElement('div', { className: 'form-group' },
          React.createElement('label', { className: 'form-label' }, 'Quantity'),
          React.createElement('input', {
            className: 'form-input', type:'number', min:1, placeholder:'0',
            value: form.quantity,
            onChange: e => setForm(f=>({...f, quantity: e.target.value})),
          })
        ),

        React.createElement('div', { className: 'form-group' },
          React.createElement('label', { className: 'form-label' }, 'Bill / Invoice Reference (optional)'),
          React.createElement('input', {
            className: 'form-input', placeholder:'e.g. INV-2024-001',
            value: form.bill_ref,
            onChange: e => setForm(f=>({...f, bill_ref: e.target.value})),
          })
        ),

        React.createElement('div', { className: 'form-group' },
          React.createElement('label', { className: 'form-label' }, 'Note (optional)'),
          React.createElement('input', {
            className: 'form-input', placeholder:'Any remarks…',
            value: form.note,
            onChange: e => setForm(f=>({...f, note: e.target.value})),
          })
        ),

        React.createElement('div', { style:{ display:'flex', gap:8, justifyContent:'flex-end' } },
          React.createElement('button', { className: 'btn btn-outline', onClick: () => setStep(1) }, '← Back'),
          React.createElement('button', {
            className: 'btn btn-primary',
            disabled: !form.product_id || !form.quantity,
            onClick: () => setStep(3),
          }, 'Review →'),
        )
      ),

      // Step 3: Confirm
      step === 3 && React.createElement('div', null,
        React.createElement('div', { style:{ background:'var(--bg-hover)', borderRadius:'var(--radius-sm)', padding:'16px', marginBottom:20 } },
          React.createElement('div', { style:{ display:'flex', flexDirection:'column', gap:10, fontSize:14 } },
            [
              ['Location', selLoc?.name],
              ['Type', form.type === 'IN' ? '⬆️ Stock IN (Purchase)' : '⬇️ Stock OUT (Sale)'],
              ['Product', selProduct?.name || '—'],
              ['Quantity', `${form.quantity} ${selProduct?.unit || 'pcs'}`],
              ['Bill Ref', form.bill_ref || '—'],
              ['Note', form.note || '—'],
            ].map(([label, val]) =>
              React.createElement('div', { key:label, style:{ display:'flex', justifyContent:'space-between' } },
                React.createElement('span', { style:{ color:'var(--text-muted)' } }, label),
                React.createElement('span', { style:{ fontWeight:600 } }, val),
              )
            )
          )
        ),
        React.createElement('div', { style:{ display:'flex', gap:8, justifyContent:'flex-end' } },
          React.createElement('button', { className: 'btn btn-outline', onClick: () => setStep(2), disabled: saving }, '← Edit'),
          React.createElement('button', {
            className: `btn btn-${form.type==='IN'?'success':'danger'}`,
            onClick: handleSave,
            disabled: saving,
          },
            saving ? React.createElement('span', { className: 'spinner' }) : null,
            saving ? ' Saving…' : `Confirm ${form.type}`
          ),
        )
      )
    )
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TRANSACTIONS PAGE
// ─────────────────────────────────────────────────────────────────────────────
function TransactionsPage({ locations, showToast, onOpenModal }) {
  const [txns,     setTxns]     = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [filterLoc, setFilterLoc] = useState('');
  const [filterType, setFilterType] = useState('');

  const fetchTxns = useCallback(async () => {
    setLoading(true);
    let url = '/transactions?limit=50';
    if (filterLoc)  url += `&location_id=${filterLoc}`;
    if (filterType) url += `&transaction_type=${filterType}`;
    const data = await api.get(url);
    setTxns(Array.isArray(data) ? data : []);
    setLoading(false);
  }, [filterLoc, filterType]);

  useEffect(() => { fetchTxns(); }, [fetchTxns]);

  return React.createElement('div', { className: 'page-content' },
    React.createElement('div', { className: 'page-header' },
      React.createElement('h1', null, '📋 Daily Ledger'),
      React.createElement('p', null, 'All stock IN/OUT movements')
    ),
    React.createElement('div', { className: 'card' },
      React.createElement('div', { className: 'table-toolbar' },
        React.createElement('select', {
          className: 'form-select', style:{ maxWidth:180 },
          value: filterLoc,
          onChange: e => setFilterLoc(e.target.value),
        },
          React.createElement('option', { value:'' }, 'All Locations'),
          locations.map(l => React.createElement('option', { key:l.id, value:l.id }, l.name))
        ),
        React.createElement('select', {
          className: 'form-select', style:{ maxWidth:140 },
          value: filterType,
          onChange: e => setFilterType(e.target.value),
        },
          React.createElement('option', { value:'' }, 'All Types'),
          React.createElement('option', { value:'IN' }, '⬆️ IN'),
          React.createElement('option', { value:'OUT' }, '⬇️ OUT'),
        ),
        React.createElement('button', { className: 'btn btn-outline btn-sm', onClick: fetchTxns }, '🔄 Refresh'),
        React.createElement('div', { style:{ flex:1 } }),
        React.createElement('button', {
          className: 'btn btn-primary', onClick: onOpenModal,
        }, '+ Log Transaction')
      ),
      React.createElement('div', { className: 'table-wrap' },
        React.createElement('table', null,
          React.createElement('thead', null,
            React.createElement('tr', null,
              ['#','Date & Time','Type','Product','SKU','Location','Qty','Bill Ref','Note'].map(h =>
                React.createElement('th', { key:h }, h)
              )
            )
          ),
          React.createElement('tbody', null,
            loading
              ? React.createElement('tr', null, React.createElement('td', { colSpan:9, style:{ textAlign:'center', padding:'40px', color:'var(--text-muted)' } }, '⏳ Loading…'))
              : txns.length === 0
              ? React.createElement('tr', null,
                  React.createElement('td', { colSpan:9 },
                    React.createElement('div', { className:'empty-state' },
                      React.createElement('div', { className:'empty-icon' }, '📭'),
                      React.createElement('h3', null, 'No transactions found')
                    )
                  )
                )
              : txns.map((t,i) =>
                  React.createElement('tr', { key:t.id },
                    React.createElement('td', { style:{color:'var(--text-muted)', fontSize:11} }, t.id),
                    React.createElement('td', { style:{whiteSpace:'nowrap', fontSize:12} },
                      new Date(t.created_at).toLocaleString()
                    ),
                    React.createElement('td', null,
                      React.createElement('span', { className:`txn-type-badge txn-${t.type.toLowerCase()}` }, t.type)
                    ),
                    React.createElement('td', { style:{fontWeight:600} }, t.product?.name || '—'),
                    React.createElement('td', null, React.createElement('code', { style:{fontSize:11, color:'var(--text-muted)'} }, t.product?.sku)),
                    React.createElement('td', null,
                      React.createElement('span', { style:{color: t.location?.color_hex, fontWeight:600} }, t.location?.name || '—')
                    ),
                    React.createElement('td', { style:{fontWeight:700, textAlign:'center', color: t.type==='IN'?'var(--success)':'var(--danger)'} },
                      `${t.type==='IN'?'+':'−'}${t.quantity}`
                    ),
                    React.createElement('td', { style:{fontSize:12, color:'var(--text-muted)'} }, t.bill_ref || '—'),
                    React.createElement('td', { style:{fontSize:12, color:'var(--text-muted)', maxWidth:160, overflow:'hidden', textOverflow:'ellipsis'} }, t.note || '—'),
                  )
                )
          )
        )
      )
    )
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// CSV UPLOADER PAGE
// ─────────────────────────────────────────────────────────────────────────────
function UploadPage({ showToast }) {
  const [dragOver,   setDragOver]   = useState(false);
  const [file,       setFile]       = useState(null);
  const [preview,    setPreview]    = useState(null);
  const [progress,   setProgress]   = useState(0);
  const [uploading,  setUploading]  = useState(false);
  const [committing, setCommitting] = useState(false);
  const fileInputRef                = useRef(null);

  const handleFile = async (f) => {
    if (!f) return;
    setFile(f);
    setPreview(null);
    setProgress(0);
    setUploading(true);

    // Animate progress bar
    let p = 0;
    const interval = setInterval(() => {
      p += 25;
      setProgress(Math.min(p, 85));
      if (p >= 85) clearInterval(interval);
    }, 200);

    const formData = new FormData();
    formData.append('file', f);
    try {
      const result = await api.upload('/upload/preview', formData);
      setProgress(100);
      setPreview(result);
      showToast(`Parsed ${result.total_rows} rows — ${result.ok_count} ready, ${result.error_count} errors`, 'info');
    } catch (err) {
      showToast('Failed to parse file. Is the backend running?', 'error');
    } finally {
      clearInterval(interval);
      setUploading(false);
    }
  };

  const handleCommit = async () => {
    if (!file || !preview) return;
    setCommitting(true);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const result = await api.upload('/upload/commit', formData);
      showToast(`✅ Committed ${result.committed} rows, skipped ${result.skipped}`, 'success');
      setFile(null);
      setPreview(null);
      setProgress(0);
    } catch (err) {
      showToast('Commit failed', 'error');
    } finally {
      setCommitting(false);
    }
  };

  return React.createElement('div', { className: 'page-content' },
    React.createElement('div', { className: 'page-header' },
      React.createElement('h1', null, '⬆️ Bulk Upload'),
      React.createElement('p', null, 'Import products and stock levels from CSV or Excel')
    ),

    // Format guide card
    React.createElement('div', { className: 'card', style:{ marginBottom:20 } },
      React.createElement('div', { className: 'card-header' },
        React.createElement('div', { className: 'card-title' }, '📄 Required CSV Format'),
      ),
      React.createElement('div', { style:{ overflowX:'auto' } },
        React.createElement('table', null,
          React.createElement('thead', null,
            React.createElement('tr', null,
              ['product_name','sku','category','unit','location','quantity','min_stock_level'].map(h =>
                React.createElement('th', { key:h }, h)
              )
            )
          ),
          React.createElement('tbody', null,
            [
              ['PVC Pipe 1 inch', 'PIPE-001', 'Pipes', 'pcs', 'Branch 1', 50, 10],
              ['Basin Mixer Tap', 'TAP-020',  'Taps & Valves', 'pcs', 'Warehouse', 120, 15],
              ['CPVC Fitting 3/4"', 'FIT-005', 'Fittings', 'pcs', 'Branch 2', 35, 5],
            ].map((row, i) =>
              React.createElement('tr', { key:i },
                row.map((cell, j) => React.createElement('td', { key:j, style:{fontSize:12} }, cell))
              )
            )
          )
        )
      ),
      React.createElement('p', { style:{ fontSize:12, color:'var(--text-muted)', marginTop:12 } },
        '⚠️ Category and Location must match existing names in the system. Use the exact names shown in the sidebar.'
      )
    ),

    // Drop zone
    React.createElement('div', { className: 'card', style:{ marginBottom:20 } },
      React.createElement('div', {
        className: `upload-zone${dragOver?' drag-over':''}`,
        onDragOver: e => { e.preventDefault(); setDragOver(true); },
        onDragLeave: () => setDragOver(false),
        onDrop: e => {
          e.preventDefault(); setDragOver(false);
          const f = e.dataTransfer.files[0];
          if (f) handleFile(f);
        },
        onClick: () => fileInputRef.current?.click(),
      },
        React.createElement('input', {
          ref: fileInputRef,
          type: 'file',
          accept: '.csv,.xlsx,.xls',
          style: { display:'none' },
          onChange: e => handleFile(e.target.files[0]),
        }),
        React.createElement('div', { className: 'upload-icon' }, dragOver ? '📂' : '📁'),
        React.createElement('h3', null, dragOver ? 'Drop it!' : 'Drag & Drop your CSV or Excel file here'),
        React.createElement('p', null, 'or click to browse — supports .csv, .xlsx, .xls'),
        file && React.createElement('div', { style:{ marginTop:12, padding:'8px 16px', background:'var(--bg-hover)', borderRadius:'var(--radius-sm)', fontSize:13, color:'var(--accent-light)' } },
          `📎 ${file.name} (${(file.size/1024).toFixed(1)} KB)`
        )
      ),

      // Progress
      (uploading || progress > 0) && React.createElement('div', { style:{ padding:'0 4px' } },
        React.createElement('div', { className: 'progress-bar-wrap' },
          React.createElement('div', { className: 'progress-bar', style:{ width: `${progress}%` } })
        ),
        React.createElement('div', { style:{ fontSize:12, color:'var(--text-muted)', textAlign:'center' } },
          uploading ? `Analyzing file… ${progress}%` : '✅ Analysis complete'
        )
      )
    ),

    // Preview
    preview && React.createElement('div', { className: 'card' },
      React.createElement('div', { className: 'card-header' },
        React.createElement('div', null,
          React.createElement('div', { className: 'card-title' }, '🔍 Preview — Review before importing'),
          React.createElement('div', { className: 'card-subtitle' },
            `${preview.ok_count} ready · ${preview.error_count} errors · ${preview.warning_count} warnings`
          )
        ),
        preview.ok_count > 0 && React.createElement('button', {
          className: 'btn btn-success',
          onClick: handleCommit,
          disabled: committing,
        },
          committing ? React.createElement('span', { className:'spinner' }) : null,
          committing ? ' Importing…' : `✅ Import ${preview.ok_count} Rows`
        )
      ),

      React.createElement('div', { className: 'table-wrap' },
        React.createElement('table', null,
          React.createElement('thead', null,
            React.createElement('tr', null,
              ['Row','Product','SKU','Category','Unit','Location','Qty','Status','Message'].map(h =>
                React.createElement('th', { key:h }, h)
              )
            )
          ),
          React.createElement('tbody', null,
            preview.rows.map(row =>
              React.createElement('tr', { key:row.row_index, className:`preview-row-${row.status}` },
                React.createElement('td', null, row.row_index),
                React.createElement('td', { style:{fontWeight:600} }, row.product_name),
                React.createElement('td', null, React.createElement('code', { style:{fontSize:11} }, row.sku)),
                React.createElement('td', null, row.category),
                React.createElement('td', null, row.unit),
                React.createElement('td', null, row.location),
                React.createElement('td', { style:{textAlign:'center', fontWeight:700} }, row.quantity),
                React.createElement('td', null,
                  React.createElement('span', { className:`preview-badge-${row.status}` },
                    row.status === 'ok' ? '✅ Ready' : row.status === 'error' ? '❌ Error' : '⚠️ Warn'
                  )
                ),
                React.createElement('td', { style:{fontSize:12, color:'var(--text-muted)'} }, row.message),
              )
            )
          )
        )
      )
    )
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ROOT APP
// ─────────────────────────────────────────────────────────────────────────────
function App() {
  const [theme,           setTheme]          = useState('dark');
  const [page,            setPage]           = useState('dashboard');
  const [locations,       setLocations]      = useState([]);
  const [activeLocation,  setActiveLocation] = useState(null);
  const [showModal,       setShowModal]      = useState(false);
  const [lowStockCount,   setLowStockCount]  = useState(0);
  const [txnRefresh,      setTxnRefresh]     = useState(0);
  const { toasts, show: showToast }          = useToast();

  // Apply theme
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Load locations
  useEffect(() => {
    api.get('/locations').then(setLocations);
    // Count low stock
    api.get('/inventory/table').then(rows => {
      if (Array.isArray(rows))
        setLowStockCount(rows.filter(r => r.low_stock_locations.length > 0).length);
    });
  }, [txnRefresh]);

  const toggleTheme = () => setTheme(t => t==='dark'?'light':'dark');

  const renderPage = () => {
    switch (page) {
      case 'dashboard':    return React.createElement(DashboardPage,    { locations, showToast });
      case 'inventory':    return React.createElement(InventoryPage,    { locations, showToast });
      case 'transactions': return React.createElement(TransactionsPage, { locations, showToast, onOpenModal: () => setShowModal(true) });
      case 'upload':       return React.createElement(UploadPage,       { showToast });
      default:             return null;
    }
  };

  return React.createElement('div', { className: 'app-shell' },
    React.createElement(Sidebar, {
      page, setPage, theme, toggleTheme, lowStockCount
    }),
    React.createElement('div', { className: 'main-content' },
      React.createElement(Topbar, {
        page, locations, activeLocation, setActiveLocation
      }),
      renderPage()
    ),

    // FAB — Log Transaction
    React.createElement('button', {
      className: 'fab',
      onClick: () => setShowModal(true),
      title: 'Log Transaction (IN/OUT)',
    }, '+'),

    // Transaction Modal
    showModal && React.createElement(TransactionModal, {
      locations,
      onClose: () => setShowModal(false),
      onSaved: () => setTxnRefresh(n => n+1),
      showToast,
    }),

    // Toast notifications
    React.createElement(ToastContainer, { toasts })
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// RENDER
// ─────────────────────────────────────────────────────────────────────────────
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(React.createElement(App));
