import { useEffect, useMemo, useState, useRef } from "react";
import {
  Barcode,
  Boxes,
  ChartNoAxesCombined,
  CircleAlert,
  ClipboardList,
  CloudOff,
  Mic,
  PackagePlus,
  Plus,
  Search,
  ShoppingCart,
  Store,
  Trash2,
  X,
  Minus,
  ReceiptText,
  CircleHelp,
  Command,
  Moon,
  Sun,
} from "lucide-react";
import {
  api,
  type Product,
  type ImportPreview,
  type Sale,
  type StockSummary,
  type StockMovement,
  type ReportSummary,
  type DailySales,
} from "./lib/api";

type CartLine = { product: Product; quantity: number };
const categories = [
  "All items",
  "Staples",
  "Dairy",
  "Snacks",
  "Beverages",
  "Personal care",
  "Household",
];
function categoryFor(product: Product) {
  const value = product.name.toLowerCase();
  if (/milk|curd|paneer|butter|cheese|ghee|yogurt/.test(value)) return "Dairy";
  if (/biscuit|chips|namkeen|chocolate|wafer|snack/.test(value))
    return "Snacks";
  if (/juice|water|cola|drink|tea|coffee/.test(value)) return "Beverages";
  if (/soap|shampoo|toothpaste|brush|cream/.test(value)) return "Personal care";
  if (/clean|detergent|phenyl|dishwash|floor/.test(value)) return "Household";
  return "Staples";
}
const saleProfit = (sale: Sale): number | null => {
  if (sale.status !== "completed") return null;
  if (sale.items.some(item => item.line_cost_snapshot == null)) return null;
  return Number(sale.subtotal) - Number(sale.discount_total) -
    sale.items.reduce((sum,item)=>sum+Number(item.line_cost_snapshot),0);
};
const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);

export default function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [page, setPage] = useState<"sale" | "stock" | "sales" | "reports">(
    "sale",
  );
  const [sales, setSales] = useState<Sale[]>([]);
  const [inventory, setInventory] = useState<StockSummary | null>(null);
  const [reports, setReports] = useState<ReportSummary | null>(null);
  const [dailySales, setDailySales] = useState<DailySales[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<
    "cash" | "upi" | "card" | "other"
  >("cash");
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceReady, setVoiceReady] = useState(false);
  const [voiceEditable, setVoiceEditable] = useState("");
  const [voiceHelp, setVoiceHelp] = useState("");
  const [voiceMatchBusy, setVoiceMatchBusy] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const audioChunks = useRef<Blob[]>([]);
  const [voiceResult, setVoiceResult] = useState<{
    transcript: string;
    unmatched_text?: string;
    items: {
      product_id: number;
      name: string;
      quantity: string;
      unit: string;
      selling_price: string;
      confidence: number;
    }[];
  } | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All items");
  const [health, setHealth] = useState("Checking");
  const [error, setError] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [stockMode, setStockMode] = useState<"replace" | "add">("replace");
  const [importBusy, setImportBusy] = useState(false);
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [productAction, setProductAction] = useState<"edit" | "adjust" | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [editName, setEditName] = useState("");
  const [editSellingPrice, setEditSellingPrice] = useState("");
  const [editCostPrice, setEditCostPrice] = useState("");
  const [stockDelta, setStockDelta] = useState("");
  const [stockNote, setStockNote] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);
  const [archivedProducts, setArchivedProducts] = useState<Product[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [deleteCandidate, setDeleteCandidate] = useState<Product | null>(null);
  const [darkMode, setDarkMode] = useState(() => window.localStorage.getItem("voicepos-theme") === "dark");
  const [hasDraft, setHasDraft] = useState(() => Boolean(window.localStorage.getItem("voicepos-draft")));
  const [showHelp, setShowHelp] = useState(false);
  const [showConfirmCheckout, setShowConfirmCheckout] = useState(false);
  const [refundCandidate, setRefundCandidate] = useState<Sale | null>(null);
  const [refundReason, setRefundReason] = useState("");
  const [refundBusy, setRefundBusy] = useState(false);
  const [newCost, setNewCost] = useState("");
  const [newUnit, setNewUnit] = useState("piece");
  const searchRef = useRef<HTMLInputElement | null>(null);
  const checkoutKeyRef = useRef(crypto.randomUUID());

  async function refresh() {
    try {
      const [productList, status] = await Promise.all([api.products(), api.health()]);
      setProducts(productList);
      setHealth(status.database === "connected" ? "Connected" : "Degraded");
      setError("");
      void api.voiceStatus().then(value => setVoiceReady(value.enabled)).catch(() => setVoiceReady(false));
    } catch (e) {
      setHealth("Offline");
      setVoiceReady(false);
      setError(
        e instanceof Error
          ? e.message
          : "Could not connect to the local service",
      );
    }
  }
  useEffect(() => {
    void refresh();
  }, []);
  useEffect(() => {
    window.localStorage.setItem("voicepos-theme", darkMode ? "dark" : "light");
  }, [darkMode]);
  useEffect(() => {
    const hotkey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPage("sale");
        requestAnimationFrame(() => searchRef.current?.focus());
      }
    };
    window.addEventListener("keydown", hotkey);
    return () => window.removeEventListener("keydown", hotkey);
  }, []);
  useEffect(() => {
    if (page === "stock")
      void api
        .inventory()
        .then(setInventory)
        .catch((e) => setError(e.message));
    if (page === "stock") void api.stockMovements(12).then(setStockMovements).catch(e=>setError(e.message));
    if (page === "stock") void api.archivedProducts().then(setArchivedProducts).catch(e=>setError(e.message));
    if (page === "sales")
      void api
        .sales()
        .then(setSales)
        .catch((e) => setError(e.message));
    if (page === "reports")
      void api
        .reports()
        .then(setReports)
        .catch((e) => setError(e.message));
    if (page === "reports") void api.dailyReports(14).then(setDailySales).catch(e=>setError(e.message));
  }, [page]);
  const filtered = useMemo(
    () =>
      products.filter((product) => {
        const matches = (
          product.name +
          " " +
          product.sku +
          " " +
          (product.barcode || "") +
          " " +
          (product.brand || "")
        )
          .toLowerCase()
          .includes(search.toLowerCase());
        return (
          matches &&
          (category === "All items" || categoryFor(product) === category)
        );
      }),
    [products, search, category],
  );
  const subtotal = cart.reduce(
    (sum, line) => sum + Number(line.product.selling_price) * line.quantity,
    0,
  );
  const itemCount = cart.reduce((sum, line) => sum + line.quantity, 0);
  const taxTotal = cart.reduce(
    (sum, line) =>
      sum +
      (Number(line.product.selling_price) *
        line.quantity *
        Number(line.product.tax_rate || 0)) /
        100,
    0,
  );
  const amountDue = subtotal + taxTotal;

  function add(product: Product) {
    if (Number(product.stock_quantity) <= 0) {
      setError(product.name + " is out of stock");
      return;
    }
    setCart((current) => {
      const found = current.find((line) => line.product.id === product.id);
      return found
        ? current.map((line) =>
            line.product.id === product.id
              ? { ...line, quantity: line.quantity + 1 }
              : line,
          )
        : [...current, { product, quantity: 1 }];
    });
  }
  function changeQty(id: number, delta: number) {
    setCart((current) =>
      current
        .map((line) =>
          line.product.id === id
            ? { ...line, quantity: line.quantity + delta }
            : line,
        )
        .filter((line) => line.quantity > 0),
    );
  }
  async function saveProduct(event: React.FormEvent) {
    event.preventDefault();
    try {
      await api.createProduct({
        sku,
        name,
        selling_price: price,
        cost_price: newCost.trim() ? newCost : null,
        stock_quantity: stock,
        stock_unit: newUnit,
        sale_unit: newUnit,
      });
      setShowAdd(false);
      setName("");
      setSku("");
      setPrice("");
      setStock("");
      setNewCost("");
      setNewUnit("piece");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save product");
    }
  }

  const dailyChartMax = Math.max(1, ...dailySales.map(d => Number(d.net_sales_ex_tax)));
  return (
    <div className={"pos-app" + (darkMode ? " dark-theme" : "")}>
      <aside className="rail">
        <div className="rail-brand">
          <span className="brand-symbol">
            <Store size={19} />
          </span>
          <span>SV</span>
        </div>
        <div className="rail-rule" />
        <button
          className={page === "sale" ? "rail-link selected" : "rail-link"}
          title="Point of sale"
          onClick={() => setPage("sale")}
        >
          <ShoppingCart size={19} />
          <small>Sale</small>
        </button>
        <button
          className={page === "stock" ? "rail-link selected" : "rail-link"}
          title="Inventory"
          onClick={() => setPage("stock")}
        >
          <Boxes size={19} />
          <small>Stock</small>
        </button>
        <button
          className={page === "sales" ? "rail-link selected" : "rail-link"}
          title="Sales history"
          onClick={() => setPage("sales")}
        >
          <ClipboardList size={19} />
          <small>Sales</small>
        </button>
        <button
          className={page === "reports" ? "rail-link selected" : "rail-link"}
          title="Reports"
          onClick={() => setPage("reports")}
        >
          <ChartNoAxesCombined size={19} />
          <small>Reports</small>
        </button>
        <div className="rail-spacer" />
        <button className="rail-link" title="Help and setup" onClick={() => setShowHelp(true)}>
          <CircleHelp size={18} />
          <small>Help</small>
        </button>
        <div className="rail-user">RG</div>
      </aside>
      <main className="pos-main">
        <header className="store-header">
          <div className="store-heading">
            <div className="store-overline">SMARTVOICE / RETAIL</div>
            <h1>
              Counter <span>01</span>
            </h1>
          </div>
          <div className="header-right">
            <button className="theme-switch" onClick={() => setDarkMode(current => !current)} title={darkMode ? "Switch to light mode" : "Switch to dark mode"} aria-label="Toggle dark mode">
              {darkMode ? <Sun size={16} /> : <Moon size={16} />} <span>{darkMode ? "Light mode" : "Dark mode"}</span>
            </button>
            <div
              className={
                "service-state " +
                (health === "Connected" ? "is-online" : "is-warn")
              }
            >
              <i />{" "}
              {health === "Connected"
                ? "Local system ready"
                : health === "Checking"
                  ? "Connecting…"
                  : health}
            </div>
            <div className="date-stamp">REGISTER · MAIN STORE</div>
          </div>
        </header>
        {error && (
          <div className="error-strip">
            <CircleAlert size={15} />
            {error}
            <button onClick={() => void refresh()}>Try again</button>
          </div>
        )}
        <div
          className="pos-layout"
          style={{ display: page === "sale" ? "grid" : "none" }}
        >
          <section className="browse-area">
            <div className="section-heading">
              <div>
                <div className="section-kicker">PRODUCTS</div>
                <h2>What are we selling?</h2>
              </div>
              <div className="heading-actions">
                <button
                  className="outline-action"
                  onClick={() => {
                    setPreview(null);
                    setShowImport(true);
                  }}
                >
                  <Boxes size={15} /> Import sheet
                </button>
                <button
                  className="outline-action"
                  onClick={() => setShowAdd(true)}
                >
                  <PackagePlus size={16} /> New item
                </button>
              </div>
            </div>
            <div className="search-row">
              <Search size={18} />
              <input
                ref={searchRef}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={event => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    const exact = products.find(p => p.sku.toLowerCase() === search.trim().toLowerCase() || p.barcode === search.trim());
                    if (exact) {add(exact);setSearch("");} else if (filtered.length === 1) {add(filtered[0]);setSearch("");}
                  }
                }}
                placeholder="Scan barcode or search product name…"
              />
              <kbd>
                <Command size={11} /> K
              </kbd>
            </div>
            <div className="category-strip">
              {categories.map((item) => (
                <button
                  key={item}
                  className={
                    category === item ? "category-tab active" : "category-tab"
                  }
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>
            <div className="catalog-meta">
              <span>{filtered.length} ITEMS FOUND</span>
              <span>SELECT AN ITEM TO ADD TO BILL</span>
            </div>
            <div className="product-grid">
              {filtered.map((product, index) => (
                <button
                  className="product-tile"
                  key={product.id}
                  onClick={() => add(product)}
                >
                  <span className={"tile-mark mark-" + (index % 5)}>
                    <Barcode size={21} />
                  </span>
                  <span className="tile-copy">
                    <b>{product.name}</b>
                    <small>
                      {product.sku} · {product.stock_quantity}{" "}
                      {product.stock_unit}
                    </small>
                  </span>
                  <span className="tile-bottom">
                    <strong>{money(Number(product.selling_price))}</strong>
                    <i>
                      <Plus size={15} />
                    </i>
                  </span>
                </button>
              ))}
              {filtered.length === 0 && (
                <div className="catalog-empty">
                  <div className="empty-mark">
                    <Boxes size={23} />
                  </div>
                  <b>
                    {products.length === 0
                      ? "Your product shelf is empty"
                      : "No matching products"}
                  </b>
                  <span>
                    {products.length === 0
                      ? "Add your first item or import your stock list."
                      : "Try another search or category."}
                  </span>
                  {products.length === 0 && (
                    <button onClick={() => setShowAdd(true)}>
                      Add first product
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="catalog-footer">
              <span>
                <span className="key-dot" /> LOCAL CATALOGUE
              </span>
              <span>PRICES IN INR</span>
            </div>
          </section>
          <aside className="bill-panel">
            <div className="bill-topline">
              <div>
                <div className="section-kicker">CURRENT TRANSACTION</div>
                <h2>New sale</h2>
              </div>
              <span className="bill-status">DRAFT</span>
            </div>
            <div className="bill-reference">
              <span>RECEIPT NO.</span>
              <b>NEW · AUTO ASSIGNED</b>
              <span className="bill-clock">COUNTER 01</span>
            </div>
            <div className="bill-column-head">
              <span>ITEM / DESCRIPTION</span>
              <span>QTY</span>
              <span>AMOUNT</span>
            </div>
            <div className="bill-items">
              {cart.map((line) => (
                <div className="bill-line" key={line.product.id}>
                  <div className="bill-item-name">
                    <b>{line.product.name}</b>
                    <small>
                      {money(Number(line.product.selling_price))} /{" "}
                      {line.product.sale_unit}
                    </small>
                  </div>
                  <div className="bill-qty">
                    <button
                      onClick={() => changeQty(line.product.id, -1)}
                      aria-label="Decrease quantity"
                    >
                      <Minus size={12} />
                    </button>
                    <span>{line.quantity}</span>
                    <button
                      onClick={() => changeQty(line.product.id, 1)}
                      aria-label="Increase quantity"
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                  <strong>
                    {money(Number(line.product.selling_price) * line.quantity)}
                  </strong>
                </div>
              ))}
              {cart.length === 0 && (
                <div className="bill-empty">
                  <ReceiptText size={25} />
                  <b>No items yet</b>
                  <span>Choose products from the list to build this bill.</span>
                </div>
              )}
            </div>
            <div className="bill-calculation">
              <div>
                <span>Items</span>
                <b>{itemCount}</b>
              </div>
              <div>
                <span>Subtotal</span>
                <b>{money(subtotal)}</b>
              </div>
              <div>
                <span>Tax</span>
                <b>{money(taxTotal)}</b>
              </div>
              <div className="bill-total">
                <span>Amount due</span>
                <strong>{money(amountDue)}</strong>
              </div>
            </div>
            <button
              className="charge-button"
              disabled={
                cart.length === 0 || checkoutBusy || health !== "Connected"
              }
              onClick={() => setShowConfirmCheckout(true)}
            >
              <span>{checkoutBusy ? "Processing…" : "Take payment"}</span>
              <b>{money(amountDue)}</b>
            </button>
            <div className="payment-method">
              <label>
                Payment
                <select
                  value={paymentMethod}
                  onChange={(event) =>
                    setPaymentMethod(
                      event.target.value as "cash" | "upi" | "card" | "other",
                    )
                  }
                >
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                  <option value="other">Other</option>
                </select>
              </label>
            </div>
            <div className="bill-actions">
              <button onClick={() => {setCart([]);checkoutKeyRef.current=crypto.randomUUID();}} disabled={cart.length === 0}>
                <Trash2 size={14} /> Clear bill
              </button>
              <button
                disabled={cart.length===0}
                onClick={() => {
                  window.localStorage.setItem("voicepos-draft",JSON.stringify(cart.map(line=>({product_id:line.product.id,quantity:line.quantity}))));
                  setHasDraft(true);
                  setCart([]);
                  checkoutKeyRef.current=crypto.randomUUID();
                }}
              ><ReceiptText size={14}/> Save draft</button>
            </div>
            {hasDraft && <button className="draft-restore" onClick={()=>{
              try{
                const saved=JSON.parse(window.localStorage.getItem("voicepos-draft")||"[]") as {product_id:number;quantity:number}[];
                const found=saved.map(line=>({product:products.find(p=>p.id===line.product_id),quantity:line.quantity})).filter((x):x is CartLine=>Boolean(x.product)&&x.quantity>0);
                setCart(found);
                window.localStorage.removeItem("voicepos-draft");setHasDraft(false);
                checkoutKeyRef.current=crypto.randomUUID();
              }catch(e){setError("Saved draft is invalid and cannot be restored.");}
            }}>Restore previously saved bill</button>}
            <div className="bill-footnote">
              <CloudOff size={13} /> Local checkout · validates stock and prices before payment. Printing uses the Windows print dialog.
            </div>
          </aside>
        </div>

        {page !== "sale" && (
          <section className="module-page">
            <div className="section-kicker">
              {page === "stock"
                ? "INVENTORY CONTROL"
                : page === "sales"
                  ? "TRANSACTION LEDGER"
                  : "STORE PERFORMANCE"}
            </div>
            <h2>
              {page === "stock"
                ? "Stock on hand"
                : page === "sales"
                  ? "Sales history"
                  : "Reports overview"}
            </h2>
            {page === "stock" && inventory && (
              <>
                <div className="module-stats">
                  <div><small>ACTIVE PRODUCTS</small><b>{inventory.product_count}</b></div>
                  <div><small>LOW STOCK ITEMS</small><b>{inventory.low_stock_count}</b></div>
                </div>
                <div className="data-table">
                  <div className="data-head stock-data-head">
                    <span>PRODUCT</span><span>SKU</span><span>ON HAND</span><span>SELL PRICE</span><span>STATUS</span><span>ACTIONS</span>
                  </div>
                  {inventory.products.map((p) => (
                    <div className="data-row stock-data-row" key={p.id}>
                      <div className="stock-product"><b>{p.name}</b><small>{p.brand || "—"}</small></div>
                      <span>{p.sku}</span>
                      <span>{p.stock_quantity} {p.stock_unit}</span>
                      <span>{money(Number(p.selling_price))}</span>
                      <span className={Number(p.stock_quantity) <= 0 ? "stock-status out" : Number(p.stock_quantity) <= Number(p.reorder_level) ? "stock-status low" : "stock-status"}>{Number(p.stock_quantity) <= 0 ? "Out of stock" : Number(p.stock_quantity) <= Number(p.reorder_level) ? "Low stock" : "In stock"}</span>
                      <div className="stock-actions">
                        <button className="table-action" onClick={() => { setSelectedProduct(p); setEditName(p.name); setEditSellingPrice(String(p.selling_price)); setEditCostPrice(p.cost_price == null ? "" : String(p.cost_price)); setProductAction("edit"); }}>Edit</button>
                        <button className="table-action" onClick={() => { setSelectedProduct(p); setStockDelta(""); setStockNote("Manual stock adjustment"); setProductAction("adjust"); }}>Adjust</button>
                        <button className="table-action danger-action" onClick={()=>setDeleteCandidate(p)}>Delete</button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="inventory-lower">
                  <section className="inventory-section">
                    <div className="section-kicker">INVENTORY AUDIT TRAIL</div>
                    <h3>Recent stock movements</h3>
                    {stockMovements.length ? <div className="stock-movement-list">{stockMovements.map(m=>(
                      <div key={m.id}><b className={Number(m.quantity_delta)>=0 ? "positive-movement" : "negative-movement"}>{Number(m.quantity_delta)>0?"+":""}{m.quantity_delta} {m.stock_unit}</b><span>{m.movement_type.replaceAll("_"," ")}</span><small>{m.note || "—"}</small></div>
                    ))}</div> : <p className="form-hint">No stock movements recorded yet.</p>}
                  </section>
                  <section className="inventory-section">
                    <div className="section-kicker">ARCHIVED PRODUCTS</div>
                    <h3>{archivedProducts.length} inactive products</h3>
                    <button className="outline-action" onClick={()=>setShowArchived(value=>!value)}>{showArchived?"Hide archived products":"Show archived products"}</button>
                    {showArchived && <div className="archived-list">{archivedProducts.map(p=>(
                      <div key={p.id}><span>{p.name} · {p.sku}</span><button className="table-action" onClick={async()=>{
                        try {await api.updateProduct(p.id,{is_active:true});setArchivedProducts(await api.archivedProducts());setInventory(await api.inventory());await refresh();}
                        catch(e){setError(e instanceof Error?e.message:"Could not restore product");}
                      }}>Restore</button></div>
                    ))}</div>}
                  </section>
                </div>
              </>
            )}
            {page === "sales" && (
              <div className="data-table">
                <div className="data-head sales-data-head">
                  <span>RECEIPT</span>
                  <span>DATE</span>
                  <span>PAYMENT</span>
                  <span>SALES</span>
                  <span>GROSS PROFIT</span>
                  <span>STATUS</span>
                  <span>ACTION</span>
                </div>
                {sales.map((sale) => (
                  <div
                    className="data-row clickable-row sales-data-row"
                    key={sale.id}
                    onClick={() => setLastSale(sale)}
                    title="Open receipt details"
                  >
                    <b>{sale.receipt_number}</b>
                    <span>{new Date(sale.created_at).toLocaleString()}</span>
                    <span>{sale.payment_method.toUpperCase()}</span>
                    <b>{money(Number(sale.grand_total))}</b>
                    <b className={saleProfit(sale)!==null && saleProfit(sale)! < 0 ? "loss-figure" : "profit-figure"}>{sale.status === "refunded" ? "Reversed" : saleProfit(sale) === null ? "Cost missing" : money(saleProfit(sale)!)}</b>
                    <span className={sale.status === "completed" ? "stock-status" : "stock-status low"}>{sale.status}</span>
                    <button
                      className="table-action"
                      onClick={(event) => {
                        event.stopPropagation();
                        setRefundCandidate(sale);
                        setRefundReason("");
                      }}
                      disabled={sale.status !== "completed"}
                    >
                      Refund
                    </button>
                  </div>
                ))}
                {sales.length === 0 && (
                  <p className="module-empty">No completed sales yet.</p>
                )}
              </div>
            )}
            {page === "reports" && reports && (
              <>
                <div className="module-stats financial-grid">
                  <div><small>TODAY'S RECEIPTS (INCLUDING TAX)</small><b>{money(Number(reports.today_revenue))}</b><span>{reports.today_sales_count} completed transactions</span></div>
                  <div><small>TODAY'S GROSS PROFIT</small><b>{reports.today_financials.gross_profit === null ? "Incomplete" : money(Number(reports.today_financials.gross_profit))}</b><span>{reports.today_financials.gross_margin_percent === null ? "Cost data needed" : reports.today_financials.gross_margin_percent + "% margin"}</span></div>
                  <div><small>ALL-TIME GROSS PROFIT</small><b>{reports.all_time_financials.gross_profit === null ? "Incomplete" : money(Number(reports.all_time_financials.gross_profit))}</b><span>{reports.all_time_financials.uncosted_lines} sales lines without cost</span></div>
                  <div><small>COST OF GOODS SOLD</small><b>{money(Number(reports.all_time_financials.cogs_recorded))}</b><span>Recorded known purchase costs</span></div>
                  <div><small>NET SALES EXCLUDING TAX</small><b>{money(Number(reports.all_time_financials.net_sales_ex_tax))}</b><span>{reports.all_time_sales_count} completed sales</span></div>
                  <div><small>INVENTORY PURCHASE VALUE</small><b>{money(Number(reports.inventory_cost_value))}</b><span>{reports.products_missing_cost} products missing purchase cost</span></div>
                  <div><small>LOW STOCK</small><b>{reports.low_stock_count}</b></div>
                  <div><small>STOCK UNITS (MIXED)</small><b>{reports.inventory_units}</b><span>Combined units shown for reference only</span></div>
                </div>
                <section className="daily-chart">
                  <div className="section-kicker">SALES TREND · LAST 14 DAYS</div>
                  <h3>Daily net sales and gross profit</h3>
                  <div className="daily-chart-grid">{dailySales.map(day=>(
                    <div className="daily-chart-col" key={day.date} title={day.date + ": " + money(Number(day.net_sales_ex_tax))}>
                      <div className="daily-bar-track">
                        <div className="daily-bar" style={{height: (Math.max(0,Number(day.net_sales_ex_tax))/dailyChartMax)*100+"%"}}/>
                      </div>
                      <small>{day.date.slice(5)}</small>
                      <b>{day.gross_profit === null ? "N/A" : money(Number(day.gross_profit))}</b>
                    </div>
                  ))}</div>
                  <p className="form-hint">Bars show sales before tax. Labels show gross profit; N/A means purchase costs are unavailable for that date.</p>
                </section>
                <p className="form-hint report-note">{reports.note}</p>
                {!reports.all_time_financials.profit_complete && <p className="form-hint report-caution">Some purchase costs are missing. Gross profit is intentionally not displayed as an accurate total until all sales lines have cost snapshots.</p>}
              </>
            )}
          </section>
        )}
        <footer className="work-footer">
          <div>
            <span className="footer-live" /> LOCAL MODE{" "}
            <span className="footer-divider">/</span> INVENTORY SYNCED FROM THIS
            DEVICE
          </div>
          <div>
            SMARTVOICE POS <b>0.1.0</b>
          </div>
        </footer>
      </main>
      {recording && <div className="voice-listening-banner"><span className="voice-live-dot" /> Listening… Speak your items now, then press “Stop recording”. <small>Offline transcription starts after recording stops.</small></div>}
      {voiceBusy && <div className="voice-listening-banner"><span className="voice-live-dot processing-dot" /> Converting speech to text and matching products…</div>}
      <button
        className={
          "voice-button" +
          (recording ? " is-recording" : "") +
          (voiceBusy ? " is-processing" : "")
        }
        disabled={voiceBusy || health !== "Connected"}
        onClick={async () => {
          if (!recording && !voiceReady) {
            setVoiceResult({transcript:"",items:[],unmatched_text:""});
            setVoiceEditable("");
            setVoiceHelp("Offline speech is not installed or not ready on this device. Voice requires the local multilingual model. You can still test the text-to-bill parser below.");
            return;
          }
          if (recording) {
            recorderRef.current?.stop();
            setRecording(false);
            return;
          }
          try {
            setError("");
            if (
              !navigator.mediaDevices?.getUserMedia ||
              typeof MediaRecorder === "undefined"
            ) {
              throw new Error(
                "This desktop runtime does not support microphone recording. Restart the Electron app and check microphone permissions.",
              );
            }
            const stream = await navigator.mediaDevices.getUserMedia({
              audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
              },
            });
            const mimeType = MediaRecorder.isTypeSupported(
              "audio/webm;codecs=opus",
            )
              ? "audio/webm;codecs=opus"
              : "audio/webm";
            const recorder = new MediaRecorder(stream, { mimeType });
            recorderRef.current = recorder;
            audioChunks.current = [];
            recorder.ondataavailable = (event) => {
              if (event.data.size > 0) audioChunks.current.push(event.data);
            };
            recorder.onerror = () => {
              stream.getTracks().forEach((track) => track.stop());
              setRecording(false);
              setError(
                "Microphone recording failed. Check that no other application is using the microphone.",
              );
            };
            recorder.onstop = async () => {
              stream.getTracks().forEach((track) => track.stop());
              setRecording(false);
              const audio = new Blob(audioChunks.current, {
                type: recorder.mimeType || "audio/webm",
              });
              if (!audio.size) {
                setError(
                  "No audio was captured. Hold the microphone button while speaking, then release it.",
                );
                return;
              }
              setVoiceBusy(true);
              try {
                const result = await api.transcribe(audio);
                setVoiceResult(result);
                setVoiceEditable(result.transcript);
                setVoiceHelp(result.transcript ? "Speech converted locally. Check the recognised text and suggested quantities before adding to the bill." : "No voice was detected. Try speaking closer to the microphone or enter the transcript manually.");
                if (!result.transcript.trim())
                  setError(
                    "No speech was detected. Try speaking closer to the microphone.",
                  );
              } catch (error) {
                setError(error instanceof Error ? error.message : "Voice processing failed");
                setVoiceResult({transcript:"",items:[],unmatched_text:""});
                setVoiceEditable("");
                setVoiceHelp("Local transcription failed. " + (error instanceof Error ? error.message : "Check the microphone and model installation.") + " You can still enter a spoken phrase manually below.");
              } finally {
                setVoiceBusy(false);
              }
            };
            recorder.start();
            setRecording(true);
          } catch (error) {
            setError(
              error instanceof Error
                ? error.message
                : "Microphone permission unavailable",
            );
          }
        }}
        title={
          recording
            ? "Click to stop recording"
            : "Click to start recording, speak, then click again to transcribe"
        }
        aria-label={
          recording ? "Stop voice recording" : "Start voice recording"
        }
      >
        <Mic size={18} />
        <span>
          {recording
            ? "Stop recording"
            : voiceBusy
              ? "Transcribing…"
              : "Voice entry"}
        </span>
        <small>
          {recording
            ? "LIVE"
            : voiceBusy
              ? "WAIT"
              : voiceReady
                ? "LOCAL"
                : "SETUP"}
        </small>
      </button>

      {showConfirmCheckout && (
        <div className="modal-backdrop" onClick={() => !checkoutBusy && setShowConfirmCheckout(false)}>
          <section className="modal receipt-modal checkout-confirm" onClick={event=>event.stopPropagation()} role="dialog" aria-modal="true" aria-label="Confirm payment">
            <div className="modal-heading">
              <div><div className="section-kicker">CHECKOUT · FINAL REVIEW</div><h3>Confirm customer payment</h3></div>
              <button className="modal-close" disabled={checkoutBusy} onClick={()=>setShowConfirmCheckout(false)}><X size={18}/></button>
            </div>
            <p className="form-hint">This action records a completed sale and deducts stock. Check item quantities and the actual payment before confirming.</p>
            <div className="receipt-lines">{cart.map(line=><div key={line.product.id}><span>{line.product.name} × {line.quantity}</span><b>{money(Number(line.product.selling_price)*line.quantity)}</b></div>)}</div>
            <div className="receipt-total"><span>Amount to collect ({paymentMethod.toUpperCase()})</span><b>{money(amountDue)}</b></div>
            <div className="import-actions">
              <button className="outline-action" disabled={checkoutBusy} onClick={()=>setShowConfirmCheckout(false)}>Cancel</button>
              <button className="save-product" disabled={checkoutBusy || !cart.length || health!=="Connected"} onClick={async()=>{
                setCheckoutBusy(true);
                try{
                  const sale=await api.checkout({
                    idempotency_key:checkoutKeyRef.current,
                    payment_method:paymentMethod,
                    discount:"0",
                    items:cart.map(line=>({product_id:line.product.id,quantity:line.quantity}))
                  });
                  setLastSale(sale);setCart([]);setShowConfirmCheckout(false);
                  checkoutKeyRef.current=crypto.randomUUID();
                  await refresh();
                }catch(e){setError(e instanceof Error ? e.message : "Checkout failed. Retry safely without double billing.");}
                finally{setCheckoutBusy(false);}
              }}>{checkoutBusy?"Processing payment…":"Confirm and record payment"}</button>
            </div>
          </section>
        </div>
      )}
      {refundCandidate && (
        <div className="modal-backdrop" onClick={() => !refundBusy && setRefundCandidate(null)}>
          <form className="modal receipt-modal" onClick={event=>event.stopPropagation()} onSubmit={async event=>{
            event.preventDefault();setRefundBusy(true);
            try{
              await api.refund(refundCandidate.id,refundReason.trim());
              setSales(await api.sales());setRefundCandidate(null);
              await refresh();
            }catch(e){setError(e instanceof Error ? e.message : "Refund could not be recorded");}
            finally{setRefundBusy(false);}
          }}>
            <div className="modal-heading"><div><div className="section-kicker">REFUND · FULL SALE</div><h3>{refundCandidate.receipt_number}</h3></div><button type="button" className="modal-close" disabled={refundBusy} onClick={()=>setRefundCandidate(null)}><X size={18}/></button></div>
            <p className="form-hint">This reverses the entire sale in reports and restores its stock. Return money to the customer separately; the app does not initiate bank or UPI refunds.</p>
            <div className="receipt-total"><span>Refund amount</span><b>{money(Number(refundCandidate.grand_total))}</b></div>
            <label>Reason for refund<input required minLength={3} maxLength={300} value={refundReason} onChange={e=>setRefundReason(e.target.value)} placeholder="e.g. Returned items"/></label>
            <button type="submit" disabled={refundBusy||refundReason.trim().length<3} className="save-product">Confirm full refund and stock restore</button>
          </form>
        </div>
      )}
      {showHelp && (
        <div className="modal-backdrop" onClick={()=>setShowHelp(false)}>
          <section className="modal help-modal" onClick={event=>event.stopPropagation()} role="dialog" aria-modal="true" aria-label="Help and voice setup">
            <div className="modal-heading"><div><div className="section-kicker">QUICK START</div><h3>SmartVoice counter guide</h3></div><button className="modal-close" onClick={()=>setShowHelp(false)}><X size={18}/></button></div>
            <div className="help-grid">
              <p><b>Sale:</b> search products, scan a barcode or click tiles. Press Ctrl+K to focus search. Confirm the customer's actual payment at checkout.</p>
              <p><b>Inventory:</b> use Edit for prices, Adjust for signed stock movements, or Delete to deactivate while keeping transaction history.</p>
              <p><b>Voice:</b> click Voice Entry, speak, then Stop Recording. Edit the transcript if needed, match product names and explicitly approve items before billing.</p>
              <p><b>Offline speech setup:</b> in the backend Python environment run <code>pip install -r requirements-voice.txt</code>, then <code>python -m scripts.setup_voice_model</code>. Downloading the model needs an internet connection once. Normal operation stays local.</p>
              <p><b>Profit:</b> enter the cost price for each product. The app snapshots cost when a sale is made. Unknown historical costs keep gross-profit totals incomplete rather than presenting misleading numbers.</p>
            </div>
            <button className="save-product" onClick={()=>setShowHelp(false)}>Close guide</button>
          </section>
        </div>
      )}
      {lastSale && (
        <div className="modal-backdrop">
          <section className="modal receipt-modal">
            <div className="modal-heading">
              <div>
                <div className="section-kicker">PAYMENT COMPLETE</div>
                <h3>{lastSale.receipt_number}</h3>
              </div>
              <button className="modal-close" onClick={() => setLastSale(null)}>
                <X size={18} />
              </button>
            </div>
            <p>
              {lastSale.status === "refunded"
                ? "This sale has been refunded."
                : "Sale saved. Stock was deducted and payment recorded."}
            </p>
            <div className="receipt-lines">
              {lastSale.items.map((item, index) => (
                <div key={index}>
                  <span>
                    {item.name_snapshot} × {item.quantity}
                  </span>
                  <b>{money(Number(item.line_total))}</b>
                </div>
              ))}
            </div>
            <div className="receipt-total">
              <span>Total paid</span>
              <b>{money(Number(lastSale.grand_total))}</b>
            </div>
            <button className="save-product" onClick={() => window.print()}>
              Print receipt
            </button>
          </section>
        </div>
      )}
      {voiceResult && (
        <div className="modal-backdrop">
          <section className="modal receipt-modal voice-review-modal" role="dialog" aria-modal="true" aria-label="Review voice order">
            <div className="modal-heading">
              <div><div className="section-kicker">VOICE TO BILL · OPERATOR REVIEW</div><h3>Review the spoken order</h3></div>
              <button className="modal-close" onClick={() => {setVoiceResult(null);setVoiceHelp("");}} aria-label="Close voice order"><X size={18}/></button>
            </div>
            <div className="voice-steps">
              <span>01 · RECORD</span><span>02 · CORRECT TEXT</span><span>03 · CONFIRM CART</span>
            </div>
            {voiceHelp && <div className="voice-help-text">{voiceHelp}</div>}
            <label className="voice-transcript-label" htmlFor="voice-transcript-input">WHAT THE SYSTEM HEARD · EDIT IF NEEDED</label>
            <textarea
              id="voice-transcript-input"
              className="voice-transcript-input"
              rows={3}
              value={voiceEditable}
              onChange={event=>setVoiceEditable(event.target.value)}
              placeholder="Example: do kilo chawal, ek packet namak, teen sabun"
            />
            <button className="outline-action voice-match-action" disabled={voiceMatchBusy || !voiceEditable.trim()} onClick={async()=>{
              setVoiceMatchBusy(true);
              try {const match=await api.interpretText(voiceEditable.trim());setVoiceResult(match);setVoiceHelp(match.items.length ? "Check names and quantities below. Nothing is added until you confirm." : "No match found. Check spelling, quantities or product aliases.");setError("");}
              catch(e){setVoiceHelp(e instanceof Error ? e.message : "Cannot match transcript");}
              finally {setVoiceMatchBusy(false);}
            }}>{voiceMatchBusy ? "Matching products…" : "Match transcript with inventory"}</button>
            <div className="voice-transcript-label">MATCHED PRODUCTS · {voiceResult.items.length} FOUND</div>
            {voiceResult.items.length ? (
              <div className="receipt-lines">
                {voiceResult.items.map((item,index) => (
                  <div key={item.product_id+"-"+index}>
                    <span><b>{item.name}</b><small>{item.quantity} {item.unit} · {money(Number(item.selling_price))} per {item.unit}</small></span>
                    <b>{money(Number(item.selling_price)*Number(item.quantity))}</b>
                    <button className="outline-action" onClick={()=>{
                      const p=products.find(x=>x.id===item.product_id);
                      if(!p)return;
                      setCart(current=>{const found=current.find(line=>line.product.id===p.id);return found?current.map(line=>line.product.id===p.id?{...line,quantity:line.quantity+Number(item.quantity)}:line):[...current,{product:p,quantity:Number(item.quantity)}];});
                      setVoiceResult(current=>current?{...current,items:current.items.filter((_,position)=>position!==index)}:current);
                    }}>Add</button>
                  </div>
                ))}
              </div>
            ) : <p className="form-hint">No recognised product lines yet. Edit or enter a sentence above and select “Match transcript”.</p>}
            {voiceResult.unmatched_text && <p className="form-hint">Unresolved speech: {voiceResult.unmatched_text}. Confirm manually; never charge for uncertain products.</p>}
            <div className="import-actions">
              <button className="outline-action" onClick={()=>{setVoiceResult(null);setVoiceHelp("");}}>Close</button>
              <button className="save-product" disabled={!voiceResult.items.length} onClick={()=>{
                setCart(current=>{
                  const next=current.map(line=>({...line}));
                  for(const item of voiceResult.items){
                    const p=products.find(product=>product.id===item.product_id);
                    if(!p)continue;
                    const found=next.find(line=>line.product.id===p.id);
                    if(found)found.quantity+=Number(item.quantity);
                    else next.push({product:p,quantity:Number(item.quantity)});
                  }
                  return next;
                });
                setVoiceResult(null);setVoiceHelp("");setPage("sale");
              }}>Add all reviewed items to bill</button>
            </div>
          </section>
        </div>
      )}
      {showImport && (
        <div
          className="modal-backdrop"
          onClick={() => {
            if (!importBusy) setShowImport(false);
          }}
        >
          <section
            className="modal import-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <div className="section-kicker">STOCK MANAGEMENT</div>
                <h3>Import inventory</h3>
              </div>
              <button
                className="modal-close"
                onClick={() => setShowImport(false)}
                disabled={importBusy}
              >
                <X size={18} />
              </button>
            </div>
            {!preview ? (
              <div className="upload-area">
                <Boxes size={25} />
                <b>Choose your stock spreadsheet</b>
                <span>CSV or Excel (.xlsx). Up to 10 MB.</span>
                <label className="file-pick">
                  Choose file
                  <input
                    type="file"
                    accept=".csv,.xlsx,.xlsm"
                    onChange={async (event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      setImportBusy(true);
                      try {
                        setPreview(await api.previewImport(file));
                        setError("");
                      } catch (e) {
                        setError(
                          e instanceof Error
                            ? e.message
                            : "Import preview failed",
                        );
                      } finally {
                        setImportBusy(false);
                        event.target.value = "";
                      }
                    }}
                  />
                </label>
                <small>
                  Required columns: SKU, product name, selling price.
                </small>
              </div>
            ) : (
              <>
                <div className="import-summary">
                  <b>{preview.filename}</b>
                  <span>
                    {preview.row_count} rows · {preview.valid_count} valid ·{" "}
                    {preview.error_count} errors
                  </span>
                </div>
                <label className="mode-label">
                  How should stock quantities be applied?
                  <select
                    value={stockMode}
                    onChange={(event) =>
                      setStockMode(event.target.value as "replace" | "add")
                    }
                  >
                    <option value="replace">
                      Replace current stock with spreadsheet quantity
                    </option>
                    <option value="add">
                      Add spreadsheet quantity to current stock
                    </option>
                  </select>
                </label>
                <div className="preview-table">
                  <div className="preview-head">
                    <span>ROW / SKU</span>
                    <span>PRODUCT</span>
                    <span>ACTION</span>
                    <span>VALIDATION</span>
                  </div>
                  {preview.rows.slice(0, 80).map((row) => (
                    <div className="preview-row" key={row.row_number}>
                      <span>
                        #{row.row_number} · {row.sku || "—"}
                      </span>
                      <b>{row.name || "Unnamed"}</b>
                      <span>{row.action}</span>
                      <span
                        className={row.errors.length ? "row-error" : "row-ok"}
                      >
                        {row.errors.join(", ") || "Ready"}
                      </span>
                    </div>
                  ))}
                </div>
                {preview.rows.length > 80 && (
                  <small>Showing first 80 rows.</small>
                )}
                <div className="import-actions">
                  <button
                    className="outline-action"
                    disabled={importBusy}
                    onClick={() => setPreview(null)}
                  >
                    Choose another file
                  </button>
                  <button
                    className="save-product"
                    disabled={importBusy || preview.error_count > 0}
                    onClick={async () => {
                      setImportBusy(true);
                      try {
                        await api.commitImport(preview.import_id, stockMode);
                        setShowImport(false);
                        setPreview(null);
                        await refresh();
                      } catch (e) {
                        setError(
                          e instanceof Error
                            ? e.message
                            : "Import could not be committed",
                        );
                      } finally {
                        setImportBusy(false);
                      }
                    }}
                  >
                    {importBusy ? "Importing…" : "Commit import"}
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
      {deleteCandidate && (
        <div className="modal-backdrop" onClick={()=>setDeleteCandidate(null)}>
          <section className="modal receipt-modal" onClick={e=>e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Delete product">
            <div className="modal-heading"><div><div className="section-kicker">INVENTORY · DEACTIVATE</div><h3>{deleteCandidate.name}</h3></div><button className="modal-close" onClick={()=>setDeleteCandidate(null)}><X size={18}/></button></div>
            <p className="form-hint">The product will disappear from billing and active inventory. Historical sales and stock movements remain available. It can be restored from Archived Products.</p>
            <div className="import-actions"><button className="outline-action" onClick={()=>setDeleteCandidate(null)}>Cancel</button><button className="save-product" onClick={async()=>{
              try {await api.deactivateProduct(deleteCandidate.id);setDeleteCandidate(null);setInventory(await api.inventory());setArchivedProducts(await api.archivedProducts());await refresh();}
              catch(e){setError(e instanceof Error ? e.message : "Product could not be archived");}
            }}>Deactivate product</button></div>
          </section>
        </div>
      )}
      {productAction && selectedProduct && (
        <div className="modal-backdrop" onClick={() => !actionBusy && setProductAction(null)}>
          <form className="modal product-action-modal" onSubmit={async (event) => {
            event.preventDefault();
            setActionBusy(true);
            try {
              if (productAction === "edit") {
                const selling = Number(editSellingPrice);
                const cost = editCostPrice.trim() === "" ? null : Number(editCostPrice);
                if (!editName.trim() || !Number.isFinite(selling) || selling < 0 || (cost !== null && (!Number.isFinite(cost) || cost < 0))) throw new Error("Enter valid product details and non-negative prices.");
                await api.updateProduct(selectedProduct.id, {name:editName.trim(),selling_price:editSellingPrice,cost_price:cost});
              } else {
                const delta = Number(stockDelta);
                if (!Number.isFinite(delta) || delta === 0) throw new Error("Enter a non-zero quantity change.");
                await api.adjustStock(selectedProduct.id,stockDelta,stockNote.trim() || "Manual stock adjustment");
              }
              setProductAction(null);
              setSelectedProduct(null);
              setInventory(await api.inventory());
              setStockMovements(await api.stockMovements(12));
              await refresh();
            } catch(e) {setError(e instanceof Error ? e.message : "Inventory operation failed");} finally {setActionBusy(false);}
          }} onClick={event => event.stopPropagation()}>
            <div className="modal-heading">
              <div><div className="section-kicker">INVENTORY MANAGEMENT</div><h3>{productAction === "edit" ? "Edit product" : "Adjust stock"} · {selectedProduct.name}</h3></div>
              <button type="button" className="modal-close" onClick={()=>setProductAction(null)} disabled={actionBusy}><X size={18}/></button>
            </div>
            {productAction === "edit" ? (
              <>
                <label>Product name<input required value={editName} onChange={e=>setEditName(e.target.value)}/></label>
                <div className="form-grid">
                  <label>Selling price (₹)<input required min="0" type="number" step="0.01" value={editSellingPrice} onChange={e=>setEditSellingPrice(e.target.value)}/></label>
                  <label>Cost price (₹)<input min="0" type="number" step="0.01" value={editCostPrice} onChange={e=>setEditCostPrice(e.target.value)} placeholder="Unknown"/></label>
                </div>
                <p className="form-hint">Cost price is required for accurate gross-profit reporting. Empty means unknown.</p>
              </>
            ) : (
              <>
                <p className="form-hint">Current on hand: {selectedProduct.stock_quantity} {selectedProduct.stock_unit}. Positive quantity adds stock; negative quantity removes stock.</p>
                <label>Stock change<input required type="number" step="0.001" value={stockDelta} onChange={e=>setStockDelta(e.target.value)} placeholder="e.g. 10 or -2"/></label>
                <label>Adjustment reason<input required value={stockNote} onChange={e=>setStockNote(e.target.value)}/></label>
              </>
            )}
            <div className="import-actions">
              <button type="button" className="outline-action" onClick={()=>setProductAction(null)} disabled={actionBusy}>Cancel</button>
              <button className="save-product" type="submit" disabled={actionBusy}>{actionBusy ? "Saving…" : productAction === "edit" ? "Save product" : "Apply stock adjustment"}</button>
            </div>
          </form>
        </div>
      )}
      {showAdd && (
        <div className="modal-backdrop" onClick={() => setShowAdd(false)}>
          <form
            className="modal"
            onSubmit={saveProduct}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <div className="section-kicker">PRODUCT CATALOGUE</div>
                <h3>Add a product</h3>
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={() => setShowAdd(false)}
              >
                <X size={18} />
              </button>
            </div>
            <label>
              Product name
              <input
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Aashirvaad Atta 5kg"
              />
            </label>
            <label>
              SKU / item code
              <input
                required
                value={sku}
                onChange={(event) => setSku(event.target.value)}
                placeholder="e.g. ATT-005"
              />
            </label>
            <div className="form-grid">
              <label>
                Selling price (₹)
                <input
                  required
                  min="0"
                  step="0.01"
                  type="number"
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                />
              </label>
              <label>
                Opening stock
                <input
                  required
                  min="0"
                  step="0.001"
                  type="number"
                  value={stock}
                  onChange={(event) => setStock(event.target.value)}
                />
              </label>
            </div>
            <div className="form-grid">
              <label>Purchase / cost price (₹)
                <input type="number" min="0" step="0.01" value={newCost} onChange={event=>setNewCost(event.target.value)} placeholder="Needed for profit reporting"/>
              </label>
              <label>Stock and sale unit
                <select className="form-select" value={newUnit} onChange={event=>setNewUnit(event.target.value)}>
                  <option value="piece">Piece</option>
                  <option value="packet">Packet</option>
                  <option value="kg">Kilogram</option>
                  <option value="g">Gram</option>
                  <option value="litre">Litre</option>
                  <option value="ml">Millilitre</option>
                </select>
              </label>
            </div>
            <p className="form-hint">Set the cost price per stock unit. The system snapshots this figure when items are sold.</p>
            <button className="save-product" type="submit">
              <Plus size={16} /> Save product
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
