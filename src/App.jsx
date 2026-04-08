import { useState, useEffect, useCallback, useRef } from "react";

const SHOPS = [
  { id: "shop1", name: "Shop 1", color: "#f4a261", glow: "#f4a26140" },
  { id: "shop2", name: "Shop 2", color: "#2ec4b6", glow: "#2ec4b640" },
  { id: "shop3", name: "Shop 3", color: "#e9c46a", glow: "#e9c46a40" },
  { id: "shop4", name: "Shop 4", color: "#74b0ff", glow: "#74b0ff40" },
  { id: "shop5", name: "Shop 5", color: "#c77dff", glow: "#c77dff40" },
];

const DB_KEY = "inv_products_v3";
const STOCK_KEY = "inv_stock_v3";

const load = (key, fb) => {
  try { const r = localStorage.getItem(key); return r ? JSON.parse(r) : fb; } catch { return fb; }
};
const persist = (key, val) => {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
};
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 });
const ts = () => new Date().toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

function useShared(key, init) {
  const [state, setState] = useState(() => load(key, init));
  const set = useCallback((val) => {
    setState(prev => {
      const next = typeof val === "function" ? val(prev) : val;
      persist(key, next);
      return next;
    });
  }, [key]);
  useEffect(() => {
    const h = (e) => { if (e.key === key) setState(load(key, init)); };
    window.addEventListener("storage", h);
    return () => window.removeEventListener("storage", h);
  }, [key]);
  return [state, set];
}

const emptyProd = () => ({ name: "", category: "", unit: "", purchasePrice: "", dpPrice: "", retailPrice: "" });

function CategoryInput({ value, onChange, categories }) {
  const [open, setOpen] = useState(false);
  const ref = useRef();
  const filtered = categories.filter(c => c.toLowerCase().includes(value.toLowerCase()) && c !== value);
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <input
        value={value}
        onChange={e => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        placeholder="Type or select category…"
        style={IS.input}
        autoComplete="off"
      />
      {open && filtered.length > 0 && (
        <div style={{
          position: "absolute", top: "calc(100% + 4px)", left: 0, right: 0, zIndex: 300,
          background: "#1a1a1a", border: "1px solid #2e2e2e", borderRadius: 10,
          maxHeight: 180, overflowY: "auto", boxShadow: "0 16px 40px #000c",
        }}>
          {filtered.map(c => (
            <div key={c} onMouseDown={() => { onChange(c); setOpen(false); }}
              style={{ padding: "10px 14px", fontSize: 13, cursor: "pointer", color: "#c8bfad" }}
              onMouseEnter={e => e.currentTarget.style.background = "#252525"}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}
            >{c}</div>
          ))}
        </div>
      )}
    </div>
  );
}

function Toast({ msg, type }) {
  return (
    <div style={{
      position: "fixed", bottom: 32, right: 32, zIndex: 9999,
      background: type === "error" ? "linear-gradient(135deg,#7f1d1d,#991b1b)" : "linear-gradient(135deg,#064e3b,#065f46)",
      color: "#fff", borderRadius: 12, padding: "14px 24px",
      fontSize: 13, fontWeight: 600, boxShadow: "0 8px 32px #0009",
      display: "flex", alignItems: "center", gap: 10,
      animation: "toastSlide .28s cubic-bezier(.16,1,.3,1)",
      border: `1px solid ${type === "error" ? "#dc262644" : "#10b98144"}`,
    }}>
      <span style={{ fontSize: 16 }}>{type === "error" ? "⚠" : "✓"}</span>
      {msg}
    </div>
  );
}

function Modal({ children, onClose, accent }) {
  return (
    <div style={{
      position: "fixed", inset: 0, background: "#000000e8",
      display: "flex", alignItems: "center", justifyContent: "center",
      zIndex: 500, backdropFilter: "blur(6px)",
      animation: "fadeIn .18s ease",
    }}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div style={{
        background: "linear-gradient(160deg, #1c1c1c 0%, #141414 100%)",
        border: `1px solid ${accent}30`,
        borderRadius: 18, padding: "32px 28px", width: "100%", maxWidth: 520,
        boxShadow: `0 0 80px ${accent}18, 0 32px 64px #0009`,
        animation: "modalPop .25s cubic-bezier(.16,1,.3,1)",
      }}>
        {children}
      </div>
    </div>
  );
}

export default function App() {
  const [products, setProducts] = useShared(DB_KEY, []);
  const [stockMap, setStockMap] = useShared(STOCK_KEY, {});
  const [activeShop, setActiveShop] = useState("shop1");
  const [view, setView] = useState("database");
  const [toast, setToast] = useState(null);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("All");
  const [showPF, setShowPF] = useState(false);
  const [editId, setEditId] = useState(null);
  const [pForm, setPForm] = useState(emptyProd());
  const [showSF, setShowSF] = useState(false);
  const [sfProd, setSfProd] = useState(null);
  const [sfQty, setSfQty] = useState("");
  const [sfEditKey, setSfEditKey] = useState(null);

  const shop = SHOPS.find(s => s.id === activeShop);
  const allCategories = [...new Set(products.map(p => p.category).filter(Boolean))].sort();
  const shopStock = stockMap[activeShop] || {};

  const flash = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 2800);
  };

  const openAddProd = () => { setPForm(emptyProd()); setEditId(null); setShowPF(true); };
  const openEditProd = (p) => {
    setPForm({ name: p.name, category: p.category, unit: p.unit, purchasePrice: p.purchasePrice, dpPrice: p.dpPrice, retailPrice: p.retailPrice });
    setEditId(p.id); setShowPF(true);
  };
  const saveProd = () => {
    const { name, purchasePrice, dpPrice, retailPrice } = pForm;
    if (!name.trim()) return flash("Product name is required.", "error");
    if (!purchasePrice || !dpPrice || !retailPrice) return flash("All three prices are required.", "error");
    if (editId) {
      setProducts(prev => prev.map(p => p.id === editId ? { ...p, ...pForm, updatedBy: shop.name, updatedAt: ts() } : p));
      flash(`Product updated by ${shop.name}`);
    } else {
      setProducts(prev => [{ id: uid(), ...pForm, addedBy: shop.name, updatedBy: shop.name, updatedAt: ts() }, ...prev]);
      flash(`Product added by ${shop.name}`);
    }
    setShowPF(false);
  };
  const deleteProd = (id) => {
    if (!window.confirm("Delete this product from the common database?")) return;
    setProducts(prev => prev.filter(p => p.id !== id));
    setStockMap(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(sid => { const s = { ...next[sid] }; delete s[id]; next[sid] = s; });
      return next;
    });
    flash("Product deleted.");
  };
  const openAddStock = (prod) => {
    setSfProd(prod);
    setSfQty(String(shopStock[prod.id]?.qty ?? ""));
    setSfEditKey(shopStock[prod.id] ? prod.id : null);
    setShowSF(true);
  };
  const saveStock = () => {
    if (sfQty === "" || isNaN(sfQty) || Number(sfQty) < 0) return flash("Enter a valid quantity.", "error");
    setStockMap(prev => ({
      ...prev,
      [activeShop]: { ...(prev[activeShop] || {}), [sfProd.id]: { qty: Number(sfQty), addedAt: ts() } },
    }));
    flash(`Stock ${sfEditKey ? "updated" : "added"} in ${shop.name}`);
    setShowSF(false);
  };
  const removeStock = (prodId) => {
    if (!window.confirm("Remove this product from your shop's stock?")) return;
    setStockMap(prev => { const s = { ...(prev[activeShop] || {}) }; delete s[prodId]; return { ...prev, [activeShop]: s }; });
    flash("Removed from stock.");
  };

  const applyFilters = (list) => list.filter(p => {
    const ms = p.name.toLowerCase().includes(search.toLowerCase()) || (p.category || "").toLowerCase().includes(search.toLowerCase());
    const mc = catFilter === "All" || p.category === catFilter;
    return ms && mc;
  });

  const dbFiltered = applyFilters(products);
  const stockProducts = products.filter(p => shopStock[p.id] !== undefined);
  const stockFiltered = applyFilters(stockProducts);
  const inStock = (id) => shopStock[id] !== undefined;

  return (
    <div style={{ fontFamily: "'DM Sans', 'Segoe UI', sans-serif", minHeight: "100vh", background: "#0c0c0c", color: "#e0d8cc" }}>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700&family=Playfair+Display:wght@600;700&display=swap');
        * { box-sizing: border-box; }
        @keyframes toastSlide { from { transform: translateX(20px) translateY(8px); opacity: 0; } to { transform: none; opacity: 1; } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes modalPop { from { transform: translateY(12px) scale(.97); opacity: 0; } to { transform: none; opacity: 1; } }
        @keyframes rowIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
        ::-webkit-scrollbar { width: 4px; height: 4px; }
        ::-webkit-scrollbar-track { background: #111; }
        ::-webkit-scrollbar-thumb { background: #2a2a2a; border-radius: 4px; }
        select option { background: #1a1a1a; }
        input[type=number]::-webkit-inner-spin-button { opacity: .3; }
        .shop-tab { transition: all .2s ease; }
        .shop-tab:hover { opacity: .9; }
        .row-item { animation: rowIn .2s ease both; }
        .action-btn { transition: all .15s ease; }
        .action-btn:hover { transform: translateY(-1px); filter: brightness(1.15); }
        .table-row { transition: background .1s; }
        .table-row:hover { background: #191919 !important; }
      `}</style>

      {/* ── HEADER ── */}
      <div style={{ background: "linear-gradient(180deg, #141414 0%, #111 100%)", borderBottom: "1px solid #1e1e1e", position: "sticky", top: 0, zIndex: 100 }}>
        <div style={{ maxWidth: 1280, margin: "0 auto", padding: "0 28px" }}>

          {/* Brand row */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 0 0" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{
                width: 40, height: 40, borderRadius: 10,
                background: `linear-gradient(135deg, ${shop.color}22, ${shop.color}44)`,
                border: `1px solid ${shop.color}55`,
                display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20,
              }}>🏪</div>
              <div>
                <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, fontWeight: 700, color: "#f0e8da", letterSpacing: .3 }}>
                  Central Inventory
                </div>
                <div style={{ fontSize: 10, color: "#444", letterSpacing: 2.5, textTransform: "uppercase", marginTop: 1 }}>
                  Multi-Shop Management
                </div>
              </div>
            </div>

            {/* Stats pill */}
            <div style={{ display: "flex", gap: 8 }}>
              <StatPill label="Products" value={products.length} color={shop.color} />
              <StatPill label="In Stock" value={Object.keys(shopStock).length} color={shop.color} />
            </div>
          </div>

          {/* Shop tabs */}
          <div style={{ display: "flex", gap: 2, marginTop: 16 }}>
            {SHOPS.map(s => (
              <button key={s.id} className="shop-tab" onClick={() => { setActiveShop(s.id); setSearch(""); setCatFilter("All"); }}
                style={{
                  padding: "10px 22px", border: "none", borderRadius: "8px 8px 0 0",
                  cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 600,
                  background: activeShop === s.id ? s.color + "20" : "transparent",
                  color: activeShop === s.id ? s.color : "#444",
                  borderBottom: activeShop === s.id ? `2px solid ${s.color}` : "2px solid transparent",
                  position: "relative",
                }}>
                <span style={{ marginRight: 6 }}>●</span>{s.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── SUB NAV ── */}
      <div style={{ background: "#0f0f0f", borderBottom: "1px solid #191919" }}>
        <div style={{ maxWidth: 1280, margin: "0 auto", padding: "0 28px", display: "flex", alignItems: "center", gap: 4 }}>
          {[["database", "📋 Common Database"], ["stock", "📦 My Stock"]].map(([v, label]) => (
            <button key={v} onClick={() => { setView(v); setSearch(""); setCatFilter("All"); }}
              style={{
                padding: "13px 20px", border: "none", background: "none", cursor: "pointer",
                fontFamily: "inherit", fontSize: 13, fontWeight: view === v ? 600 : 400,
                color: view === v ? shop.color : "#4a4a4a",
                borderBottom: view === v ? `2px solid ${shop.color}` : "2px solid transparent",
                transition: "all .15s",
              }}>
              {label}
              {v === "stock" && (
                <span style={{
                  marginLeft: 8, background: shop.color + "22", color: shop.color,
                  borderRadius: 20, padding: "2px 8px", fontSize: 11, fontWeight: 700,
                }}>
                  {Object.keys(shopStock).length}
                </span>
              )}
            </button>
          ))}
          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#3a3a3a" }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: shop.color, display: "inline-block" }} />
            <span style={{ color: shop.color, fontWeight: 600 }}>{shop.name}</span>
            <span>active</span>
          </div>
        </div>
      </div>

      {/* ── CONTENT ── */}
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "28px" }}>

        {/* Toolbar */}
        <div style={{ display: "flex", gap: 10, marginBottom: 24, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ position: "relative", flex: 1, minWidth: 200 }}>
            <span style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)", color: "#444", fontSize: 14 }}>🔍</span>
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search by name or category…"
              style={{ ...IS.input, paddingLeft: 36 }}
            />
          </div>

          <select value={catFilter} onChange={e => setCatFilter(e.target.value)}
            style={{ ...IS.input, width: "auto", minWidth: 160, cursor: "pointer" }}>
            <option>All</option>
            {allCategories.map(c => <option key={c}>{c}</option>)}
          </select>

          {view === "database" && (
            <button onClick={openAddProd} style={{
              background: `linear-gradient(135deg, ${shop.color}, ${shop.color}cc)`,
              color: "#0a0a0a", border: "none", borderRadius: 9,
              padding: "10px 22px", cursor: "pointer", fontFamily: "inherit",
              fontWeight: 700, fontSize: 13, whiteSpace: "nowrap",
              boxShadow: `0 4px 16px ${shop.glow}`,
              transition: "all .2s", display: "flex", alignItems: "center", gap: 7,
            }}>
              <span style={{ fontSize: 16 }}>+</span> Add Product
            </button>
          )}

          <span style={{ fontSize: 12, color: "#333", marginLeft: 4 }}>
            {(view === "database" ? dbFiltered.length : stockFiltered.length)} items
          </span>
        </div>

        {/* ── DATABASE VIEW ── */}
        {view === "database" && (
          dbFiltered.length === 0
            ? <EmptyState icon="📋" msg="No products yet" sub="Add your first product using the button above" color={shop.color} />
            : (
              <div style={{ overflowX: "auto", borderRadius: 14, border: "1px solid #1c1c1c", boxShadow: "0 4px 32px #0007" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: "#141414", borderBottom: "1px solid #1e1e1e" }}>
                      {["Product", "Category", "Unit", "Purchase ₹", "DP ₹", "Retail ₹", "Last Updated", "Actions"].map(h => (
                        <th key={h} style={{ padding: "14px 16px", textAlign: "left", fontSize: 10, fontWeight: 700, color: "#3a3a3a", textTransform: "uppercase", letterSpacing: 1.5, whiteSpace: "nowrap" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {dbFiltered.map((p, i) => {
                      const us = SHOPS.find(s => s.name === p.updatedBy);
                      return (
                        <tr key={p.id} className="table-row row-item"
                          style={{ borderBottom: "1px solid #161616", background: "#0e0e0e", animationDelay: `${i * 25}ms` }}>
                          <td style={TC}>
                            <div style={{ fontWeight: 600, color: "#ede0cc", fontSize: 13 }}>{p.name}</div>
                          </td>
                          <td style={TC}>
                            {p.category ? (
                              <span style={{ background: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: 6, padding: "3px 10px", fontSize: 11, color: "#9a8f7e" }}>{p.category}</span>
                            ) : <span style={{ color: "#333" }}>—</span>}
                          </td>
                          <td style={{ ...TC, color: "#555" }}>{p.unit || "—"}</td>
                          <td style={TC}>
                            <span style={{ color: "#f4a261", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{inr(p.purchasePrice)}</span>
                          </td>
                          <td style={TC}>
                            <span style={{ color: "#2ec4b6", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{inr(p.dpPrice)}</span>
                          </td>
                          <td style={TC}>
                            <span style={{ color: "#e9c46a", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{inr(p.retailPrice)}</span>
                          </td>
                          <td style={TC}>
                            <div style={{ fontSize: 11, color: us?.color || "#555", fontWeight: 600 }}>{p.updatedBy}</div>
                            <div style={{ fontSize: 10, color: "#383838", marginTop: 2 }}>{p.updatedAt}</div>
                          </td>
                          <td style={{ ...TC, whiteSpace: "nowrap" }}>
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                              <ActionBtn
                                color={inStock(p.id) ? shop.color : "#555"}
                                bg={inStock(p.id) ? shop.glow : "#55555520"}
                                onClick={() => openAddStock(p)}
                              >
                                {inStock(p.id) ? "✓ Stocked" : "+ Stock"}
                              </ActionBtn>
                              <ActionBtn color="#74b0ff" bg="#74b0ff18" onClick={() => openEditProd(p)}>Edit</ActionBtn>
                              <ActionBtn color="#f87171" bg="#f8717118" onClick={() => deleteProd(p.id)}>✕</ActionBtn>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
        )}

        {/* ── STOCK VIEW ── */}
        {view === "stock" && (
          <>
            <div style={{
              background: `linear-gradient(135deg, ${shop.color}0a, ${shop.color}05)`,
              border: `1px solid ${shop.color}22`,
              borderRadius: 12, padding: "14px 20px", marginBottom: 20,
              fontSize: 13, color: "#666", display: "flex", alignItems: "center", gap: 10,
            }}>
              <span style={{ fontSize: 18 }}>💡</span>
              <span>
                Showing <b style={{ color: shop.color }}>{shop.name}</b>'s private stock.
                Go to <span style={{ color: "#ede0cc", cursor: "pointer", textDecoration: "underline" }}
                  onClick={() => setView("database")}>Common Database</span> → click <b style={{ color: "#ede0cc" }}>"+ Stock"</b> to add products here.
              </span>
            </div>

            {stockFiltered.length === 0
              ? <EmptyState icon="📦" msg={`${shop.name} has no stock yet`} sub='Go to "Common Database" and add products to your stock' color={shop.color} />
              : (
                <div style={{ overflowX: "auto", borderRadius: 14, border: "1px solid #1c1c1c", boxShadow: "0 4px 32px #0007" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                    <thead>
                      <tr style={{ background: "#141414", borderBottom: "1px solid #1e1e1e" }}>
                        {["Product", "Category", "Unit", "Purchase ₹", "DP ₹", "Retail ₹", "Qty", "Added", "Actions"].map(h => (
                          <th key={h} style={{ padding: "14px 16px", textAlign: "left", fontSize: 10, fontWeight: 700, color: "#3a3a3a", textTransform: "uppercase", letterSpacing: 1.5, whiteSpace: "nowrap" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {stockFiltered.map((p, i) => {
                        const entry = shopStock[p.id];
                        const isLow = entry.qty > 0 && entry.qty <= 5;
                        const isOut = entry.qty === 0;
                        return (
                          <tr key={p.id} className="table-row row-item"
                            style={{ borderBottom: "1px solid #161616", background: "#0e0e0e", animationDelay: `${i * 25}ms` }}>
                            <td style={TC}>
                              <div style={{ fontWeight: 600, color: "#ede0cc", fontSize: 13 }}>{p.name}</div>
                            </td>
                            <td style={TC}>
                              {p.category ? (
                                <span style={{ background: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: 6, padding: "3px 10px", fontSize: 11, color: "#9a8f7e" }}>{p.category}</span>
                              ) : <span style={{ color: "#333" }}>—</span>}
                            </td>
                            <td style={{ ...TC, color: "#555" }}>{p.unit || "—"}</td>
                            <td style={TC}><span style={{ color: "#f4a261", fontWeight: 600 }}>{inr(p.purchasePrice)}</span></td>
                            <td style={TC}><span style={{ color: "#2ec4b6", fontWeight: 600 }}>{inr(p.dpPrice)}</span></td>
                            <td style={TC}><span style={{ color: "#e9c46a", fontWeight: 600 }}>{inr(p.retailPrice)}</span></td>
                            <td style={TC}>
                              <span style={{
                                background: isOut ? "#7f1d1d20" : isLow ? "#78350f20" : shop.color + "18",
                                color: isOut ? "#f87171" : isLow ? "#fbbf24" : shop.color,
                                border: `1px solid ${isOut ? "#f8717130" : isLow ? "#fbbf2430" : shop.color + "30"}`,
                                borderRadius: 7, padding: "4px 11px", fontWeight: 700, fontSize: 12,
                                whiteSpace: "nowrap",
                              }}>
                                {isOut ? "Out of stock" : `${entry.qty} ${p.unit || "pcs"}`}
                              </span>
                            </td>
                            <td style={{ ...TC, fontSize: 11, color: "#444" }}>{entry.addedAt}</td>
                            <td style={{ ...TC, whiteSpace: "nowrap" }}>
                              <div style={{ display: "flex", gap: 6 }}>
                                <ActionBtn color={shop.color} bg={shop.glow} onClick={() => openAddStock(p)}>Edit Qty</ActionBtn>
                                <ActionBtn color="#f87171" bg="#f8717118" onClick={() => removeStock(p.id)}>Remove</ActionBtn>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            }
          </>
        )}
      </div>

      {/* ── ADD/EDIT PRODUCT MODAL ── */}
      {showPF && (
        <Modal onClose={() => setShowPF(false)} accent={shop.color}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 24 }}>
            <div>
              <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 19, fontWeight: 700, color: "#f0e8da" }}>
                {editId ? "Edit Product" : "New Product"}
              </div>
              <div style={{ fontSize: 11, color: shop.color, marginTop: 4, fontWeight: 600 }}>via {shop.name}</div>
            </div>
            <button onClick={() => setShowPF(false)} style={{ background: "#1e1e1e", border: "1px solid #2a2a2a", color: "#666", cursor: "pointer", borderRadius: 8, width: 32, height: 32, fontSize: 16 }}>×</button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <Field label="Product Name *">
              <input value={pForm.name} onChange={e => setPForm({ ...pForm, name: e.target.value })}
                placeholder="e.g. Basmati Rice 5kg" style={IS.input} autoFocus />
            </Field>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <Field label="Category">
                <CategoryInput value={pForm.category} onChange={v => setPForm({ ...pForm, category: v })} categories={allCategories} />
              </Field>
              <Field label="Unit">
                <input value={pForm.unit} onChange={e => setPForm({ ...pForm, unit: e.target.value })}
                  placeholder="kg / pcs / ltr / box…" style={IS.input} />
              </Field>
            </div>

            <div style={{ background: "#0d0d0d", borderRadius: 10, padding: "16px", border: "1px solid #1e1e1e" }}>
              <div style={{ fontSize: 10, color: "#444", textTransform: "uppercase", letterSpacing: 2, marginBottom: 14, fontWeight: 700 }}>Pricing</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                <Field label="Purchase Price (₹) *">
                  <input type="number" min="0" value={pForm.purchasePrice}
                    onChange={e => setPForm({ ...pForm, purchasePrice: e.target.value })}
                    placeholder="0.00" style={{ ...IS.input, color: "#f4a261" }} />
                </Field>
                <Field label="DP Price (₹) *">
                  <input type="number" min="0" value={pForm.dpPrice}
                    onChange={e => setPForm({ ...pForm, dpPrice: e.target.value })}
                    placeholder="0.00" style={{ ...IS.input, color: "#2ec4b6" }} />
                </Field>
                <Field label="Retail Price (₹) *">
                  <input type="number" min="0" value={pForm.retailPrice}
                    onChange={e => setPForm({ ...pForm, retailPrice: e.target.value })}
                    placeholder="0.00" style={{ ...IS.input, color: "#e9c46a" }} />
                </Field>
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 24 }}>
            <button onClick={() => setShowPF(false)} style={{ background: "#1a1a1a", color: "#666", border: "1px solid #2a2a2a", borderRadius: 9, padding: "10px 20px", cursor: "pointer", fontFamily: "inherit", fontSize: 13 }}>
              Cancel
            </button>
            <button onClick={saveProd} style={{
              background: `linear-gradient(135deg, ${shop.color}, ${shop.color}cc)`,
              color: "#0a0a0a", border: "none", borderRadius: 9, padding: "10px 24px",
              cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 13,
              boxShadow: `0 4px 16px ${shop.glow}`,
            }}>
              {editId ? "Save Changes" : "Add Product"}
            </button>
          </div>
        </Modal>
      )}

      {/* ── STOCK MODAL ── */}
      {showSF && sfProd && (
        <Modal onClose={() => setShowSF(false)} accent={shop.color}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
            <div>
              <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 19, fontWeight: 700, color: "#f0e8da" }}>
                {sfEditKey ? "Update Quantity" : "Add to Stock"}
              </div>
              <div style={{ fontSize: 11, color: shop.color, marginTop: 4, fontWeight: 600 }}>{shop.name}</div>
            </div>
            <button onClick={() => setShowSF(false)} style={{ background: "#1e1e1e", border: "1px solid #2a2a2a", color: "#666", cursor: "pointer", borderRadius: 8, width: 32, height: 32, fontSize: 16 }}>×</button>
          </div>

          <div style={{ background: "#0d0d0d", borderRadius: 12, padding: "16px 18px", marginBottom: 18, border: "1px solid #1e1e1e" }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: "#ede0cc", marginBottom: 10 }}>{sfProd.name}</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
              {sfProd.category && <span style={{ background: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: 6, padding: "3px 10px", fontSize: 11, color: "#9a8f7e" }}>{sfProd.category}</span>}
              {sfProd.unit && <span style={{ background: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: 6, padding: "3px 10px", fontSize: 11, color: "#9a8f7e" }}>{sfProd.unit}</span>}
            </div>
            <div style={{ display: "flex", gap: 20 }}>
              {[["Purchase", inr(sfProd.purchasePrice), "#f4a261"], ["DP Price", inr(sfProd.dpPrice), "#2ec4b6"], ["Retail", inr(sfProd.retailPrice), "#e9c46a"]].map(([l, v, c]) => (
                <div key={l}>
                  <div style={{ fontSize: 10, color: "#444", textTransform: "uppercase", letterSpacing: 1, marginBottom: 3 }}>{l}</div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: c }}>{v}</div>
                </div>
              ))}
            </div>
          </div>

          <Field label={`Quantity (${sfProd.unit || "pcs"}) *`}>
            <input type="number" min="0" value={sfQty} onChange={e => setSfQty(e.target.value)}
              placeholder="Enter quantity…"
              style={{ ...IS.input, fontSize: 20, fontWeight: 700, textAlign: "center", letterSpacing: 2 }}
              autoFocus
            />
          </Field>

          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 22 }}>
            <button onClick={() => setShowSF(false)} style={{ background: "#1a1a1a", color: "#666", border: "1px solid #2a2a2a", borderRadius: 9, padding: "10px 20px", cursor: "pointer", fontFamily: "inherit", fontSize: 13 }}>
              Cancel
            </button>
            <button onClick={saveStock} style={{
              background: `linear-gradient(135deg, ${shop.color}, ${shop.color}cc)`,
              color: "#0a0a0a", border: "none", borderRadius: 9, padding: "10px 24px",
              cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 13,
              boxShadow: `0 4px 16px ${shop.glow}`,
            }}>
              {sfEditKey ? "Update Stock" : "Add to Stock"}
            </button>
          </div>
        </Modal>
      )}

      {toast && <Toast msg={toast.msg} type={toast.type} />}
    </div>
  );
}

// ── HELPERS ──

const IS = {
  input: {
    width: "100%", padding: "10px 13px", borderRadius: 8,
    border: "1px solid #252525", background: "#111",
    color: "#e0d8cc", fontFamily: "inherit", fontSize: 13,
    boxSizing: "border-box", outline: "none",
    transition: "border-color .15s",
  },
};

const TC = { padding: "13px 16px" };

function ActionBtn({ color, bg, onClick, children }) {
  return (
    <button onClick={onClick} className="action-btn" style={{
      background: bg, color, border: `1px solid ${color}35`,
      borderRadius: 7, padding: "5px 12px", cursor: "pointer",
      fontFamily: "inherit", fontSize: 11, fontWeight: 600, whiteSpace: "nowrap",
    }}>{children}</button>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label style={{ display: "block", fontSize: 10, color: "#4a4a4a", marginBottom: 6, letterSpacing: 1.5, textTransform: "uppercase", fontWeight: 700 }}>
        {label}
      </label>
      {children}
    </div>
  );
}

function StatPill({ label, value, color }) {
  return (
    <div style={{
      background: "#161616", border: "1px solid #222", borderRadius: 10,
      padding: "7px 16px", textAlign: "center",
    }}>
      <div style={{ fontSize: 18, fontWeight: 700, color, fontVariantNumeric: "tabular-nums" }}>{value}</div>
      <div style={{ fontSize: 10, color: "#444", letterSpacing: 1, textTransform: "uppercase" }}>{label}</div>
    </div>
  );
}

function EmptyState({ icon, msg, sub, color }) {
  return (
    <div style={{
      textAlign: "center", padding: "80px 0",
      background: "linear-gradient(180deg, #111 0%, #0e0e0e 100%)",
      borderRadius: 14, border: "1px solid #191919",
    }}>
      <div style={{ fontSize: 48, marginBottom: 16 }}>{icon}</div>
      <div style={{ fontSize: 16, color: "#666", fontWeight: 500 }}>{msg}</div>
      <div style={{ fontSize: 13, color: "#333", marginTop: 8 }}>{sub}</div>
    </div>
  );
}
