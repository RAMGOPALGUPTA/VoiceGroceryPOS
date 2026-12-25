import { useState } from "react";
import { api } from "../lib/api";
import { money } from "../lib/catalog";
import type { Register } from "../hooks/useRegister";

export function InventoryPage({
  page,
  inventory,
  setInventory,
  setError,
  stockMovements,
  archivedProducts,
  setArchivedProducts,
  refresh,
  openEditor,
  setDeleteCandidate,
}: Pick<
  Register,
  | "page"
  | "inventory"
  | "setInventory"
  | "setError"
  | "stockMovements"
  | "archivedProducts"
  | "setArchivedProducts"
  | "refresh"
  | "openEditor"
  | "setDeleteCandidate"
>) {
  const [showArchived, setShowArchived] = useState(false);
  if (!(page === "stock" && inventory)) return null;
  return (
    <>
      <div className="module-stats">
        <div>
          <small>ACTIVE PRODUCTS</small>
          <b>{inventory.product_count}</b>
        </div>
        <div>
          <small>LOW STOCK ITEMS</small>
          <b>{inventory.low_stock_count}</b>
        </div>
      </div>
      <div className="data-table">
        <div className="data-head stock-data-head">
          <span>PRODUCT</span>
          <span>SKU</span>
          <span>ON HAND</span>
          <span>SELL PRICE</span>
          <span>STATUS</span>
          <span>ACTIONS</span>
        </div>
        {inventory.products.map((p) => (
          <div className="data-row stock-data-row" key={p.id}>
            <div className="stock-product">
              <b>{p.name}</b>
              <small>{p.brand || "—"}</small>
            </div>
            <span>{p.sku}</span>
            <span>
              {p.stock_quantity} {p.stock_unit}
            </span>
            <span>{money(Number(p.selling_price))}</span>
            <span
              className={
                Number(p.stock_quantity) <= 0
                  ? "stock-status out"
                  : Number(p.stock_quantity) <= Number(p.reorder_level)
                    ? "stock-status low"
                    : "stock-status"
              }
            >
              {Number(p.stock_quantity) <= 0
                ? "Out of stock"
                : Number(p.stock_quantity) <= Number(p.reorder_level)
                  ? "Low stock"
                  : "In stock"}
            </span>
            <div className="stock-actions">
              <button
                className="table-action"
                onClick={() => {
                  openEditor(p, "edit");
                }}
              >
                Edit
              </button>
              <button
                className="table-action"
                onClick={() => {
                  openEditor(p, "adjust");
                }}
              >
                Adjust
              </button>
              <button
                className="table-action danger-action"
                onClick={() => setDeleteCandidate(p)}
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="inventory-lower">
        <section className="inventory-section">
          <div className="section-kicker">INVENTORY AUDIT TRAIL</div>
          <h3>Recent stock movements</h3>
          {stockMovements.length ? (
            <div className="stock-movement-list">
              {stockMovements.map((m) => (
                <div key={m.id}>
                  <b
                    className={
                      Number(m.quantity_delta) >= 0 ? "positive-movement" : "negative-movement"
                    }
                  >
                    {Number(m.quantity_delta) > 0 ? "+" : ""}
                    {m.quantity_delta} {m.stock_unit}
                  </b>
                  <span>{m.movement_type.replaceAll("_", " ")}</span>
                  <small>{m.note || "—"}</small>
                </div>
              ))}
            </div>
          ) : (
            <p className="form-hint">No stock movements recorded yet.</p>
          )}
        </section>
        <section className="inventory-section">
          <div className="section-kicker">ARCHIVED PRODUCTS</div>
          <h3>{archivedProducts.length} inactive products</h3>
          <button className="outline-action" onClick={() => setShowArchived((value) => !value)}>
            {showArchived ? "Hide archived products" : "Show archived products"}
          </button>
          {showArchived && (
            <div className="archived-list">
              {archivedProducts.map((p) => (
                <div key={p.id}>
                  <span>
                    {p.name} · {p.sku}
                  </span>
                  <button
                    className="table-action"
                    onClick={async () => {
                      try {
                        await api.updateProduct(p.id, {
                          is_active: true,
                        });
                        setArchivedProducts(await api.archivedProducts());
                        setInventory(await api.inventory());
                        await refresh();
                      } catch (e) {
                        setError(e instanceof Error ? e.message : "Could not restore product");
                      }
                    }}
                  >
                    Restore
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
